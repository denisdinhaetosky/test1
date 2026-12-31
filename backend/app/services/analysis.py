"""Index statistics in a region of a raster (CR-09, spec §4 and §6.1).

The values come from the original file, not from the rendered tiles: scale and offset are applied once, in
`to_physical`, right after reading. Nothing here is cached or written.
"""

import json
import math
import warnings
from typing import Any

import numpy as np
import rasterio
from pyproj import Geod
from rasterio.enums import Resampling
from rasterio.errors import NotGeoreferencedWarning
from rasterio.transform import Affine
from rasterio.windows import Window
from rasterio.features import bounds as geometry_bounds, rasterize
from rasterio.warp import transform_geom

from app.config import Settings
from app.errors import AppError
from app.services.indices import COMPUTE, INDICES, IndexDefinition, zone_bounds, zone_of
from app.services.storage import Storage, VectorStorage
from app.services.vector import load_feature
from app.services.zones import NO_ZONE, build_zones

HISTOGRAM_BINS = 100
MAX_DENSIFY_ADDED_VERTICES = 10_000
ROW_CHUNK_PIXELS = 2_000_000
GEOD = Geod(ellps="WGS84")
# id, lower bound (inclusive, None = no bound), upper bound (exclusive, None = no bound). Reference thresholds.
CLASSES = (("water", None, 0.0), ("bare", 0.0, 0.2), ("sparse", 0.2, 0.5), ("dense", 0.5, None))


def _params(detail: str) -> AppError:
    return AppError("INVALID_ANALYSIS_PARAMS", 422, detail)


def _region(detail: str) -> AppError:
    return AppError("INVALID_REGION", 422, detail)


def _is_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _is_finite(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


# ---------------------------------------------------------------------------------------------- request

def _parse_bands(body: dict[str, Any], index: IndexDefinition, band_count: int) -> dict[str, int]:
    bands = body.get("bands")
    if not isinstance(bands, dict) or set(bands) != set(index.roles):
        raise _params(f"bands must be an object with exactly {', '.join(index.roles)}.")
    for role, band in bands.items():
        if not _is_int(band) or not 1 <= band <= band_count:
            raise _params(f"bands.{role} must be an integer from 1 to {band_count}.")
    if len(set(bands.values())) != len(bands):
        raise _params("Each role needs a different band.")
    return {role: bands[role] for role in index.roles}


def _parse_scaling(body: dict[str, Any], index: IndexDefinition) -> dict[str, tuple[float, float]]:
    scaling = body.get("scaling")
    if scaling is None:
        return {}
    if not isinstance(scaling, dict) or not set(scaling) <= set(index.roles):
        raise _params(f"scaling must be an object with keys from {', '.join(index.roles)}.")
    overrides = {}
    for role, item in scaling.items():
        if not isinstance(item, dict) or "scale" not in item or "offset" not in item:
            raise _params(f"scaling.{role} needs both scale and offset.")
        scale, offset = item["scale"], item["offset"]
        if not _is_finite(scale) or scale == 0 or not _is_finite(offset):
            raise _params(f"scaling.{role}: scale must be a finite number other than 0 and offset a finite number.")
        overrides[role] = (float(scale), float(offset))
    return overrides


def _validate_geometry(geometry: Any, max_vertices: int) -> list[list[list[list[float]]]]:
    """Polygons as `[polygon][ring][position] = [lon, lat]` of a WGS84 Polygon or MultiPolygon, validated."""
    if not isinstance(geometry, dict) or geometry.get("type") not in ("Polygon", "MultiPolygon"):
        raise _region("The region must be a Polygon or MultiPolygon.")
    coordinates = geometry.get("coordinates")
    polygons = [coordinates] if geometry["type"] == "Polygon" else coordinates
    if not isinstance(polygons, list) or not polygons:
        raise _region("The region has no coordinates.")
    vertices = 0
    result = []
    for polygon in polygons:
        if not isinstance(polygon, list) or not polygon:
            raise _region("A polygon needs at least one ring.")
        rings = []
        for ring in polygon:
            if not isinstance(ring, list) or len(ring) < 4:
                raise _region("A ring needs at least 4 positions.")
            vertices += len(ring)
            if vertices > max_vertices:
                raise _region(f"The region has more than {max_vertices} vertices.")
            positions = []
            for position in ring:
                if not isinstance(position, list) or len(position) not in (2, 3) or not all(_is_finite(v) for v in position):
                    raise _region("A position must be an array of 2 or 3 finite numbers.")
                lon, lat = float(position[0]), float(position[1])
                if not (-180 <= lon <= 180 and -90 <= lat <= 90):
                    raise _region("Coordinates must be longitude and latitude in degrees (WGS84).")
                positions.append([lon, lat])
            if positions[0] != positions[-1]:
                raise _region("A ring must be closed.")
            if any(abs(a[0] - b[0]) > 180 for a, b in zip(positions, positions[1:])):
                raise _region("The region crosses the 180th meridian, which is not supported.")
            rings.append(positions)
        result.append(rings)
    return result


def _echo_geometry(source: dict[str, Any], polygons: list) -> dict[str, Any]:
    """The validated region as GeoJSON of the same type as `source` (2D, not densified, CR-10)."""
    if source["type"] == "Polygon":
        return {"type": "Polygon", "coordinates": polygons[0]}
    return {"type": "MultiPolygon", "coordinates": polygons}


def _read_region(body: dict[str, Any], vectors: VectorStorage, settings: Settings) -> tuple[dict[str, Any], list]:
    """The region as echoed in the response and its validated polygons."""
    region = body.get("region")
    if not isinstance(region, dict):
        raise _params("region must be an object.")
    if region.get("type") == "geometry":
        polygons = _validate_geometry(region.get("geometry"), settings.max_analysis_vertices)
        return {"type": "geometry", "geometry": _echo_geometry(region["geometry"], polygons)}, polygons
    if region.get("type") == "vectorFeature":
        vector_id, fid = region.get("vectorId"), region.get("fid")
        if not isinstance(vector_id, str) or not _is_int(fid) or fid < 0:
            raise _params("region needs a vectorId (string) and a fid (integer, 0 or more).")
        feature = load_feature(vectors, vector_id, fid)
        geometry = feature.get("geometry")
        if not isinstance(geometry, dict) or geometry.get("type") not in ("Polygon", "MultiPolygon"):
            raise AppError("FEATURE_NOT_POLYGON", 422, f"Feature {fid} is not a Polygon or MultiPolygon.")
        polygons = _validate_geometry(geometry, settings.max_analysis_vertices)
        return {
            "type": "vectorFeature", "vectorId": vector_id, "fid": fid, "geometry": _echo_geometry(geometry, polygons),
        }, polygons
    raise _params('region.type must be "geometry" or "vectorFeature".')


# -------------------------------------------------------------------------------------------- geometry

def _densify(polygons: list) -> list:
    """Add vertices along the edges so a straight edge stays close to its curved image in another CRS.

    Each edge is cut into pieces of at most 1/100 of the long side of the region's bounding box (in degrees);
    at most `MAX_DENSIFY_ADDED_VERTICES` are added in total, the piece length grows if that would be exceeded.
    """
    lons = [p[0] for polygon in polygons for ring in polygon for p in ring]
    lats = [p[1] for polygon in polygons for ring in polygon for p in ring]
    side = max(max(lons) - min(lons), max(lats) - min(lats))
    if side == 0:
        return polygons
    step = side / 100
    edges = [
        math.hypot(b[0] - a[0], b[1] - a[1])
        for polygon in polygons for ring in polygon for a, b in zip(ring, ring[1:])
    ]
    added = sum(max(0, math.ceil(length / step) - 1) for length in edges)
    if added > MAX_DENSIFY_ADDED_VERTICES:
        step *= added / MAX_DENSIFY_ADDED_VERTICES
    result = []
    for polygon in polygons:
        rings = []
        for ring in polygon:
            dense = [ring[0]]
            for a, b in zip(ring, ring[1:]):
                pieces = max(1, math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / step))
                dense.extend(
                    [a[0] + (b[0] - a[0]) * k / pieces, a[1] + (b[1] - a[1]) * k / pieces] for k in range(1, pieces)
                )
                dense.append(b)
            rings.append(dense)
        result.append(rings)
    return result


def _to_raster_crs(polygons: list, crs: Any) -> dict[str, Any]:
    """The densified region as a GeoJSON MultiPolygon in the CRS of the raster."""
    geometry = {"type": "MultiPolygon", "coordinates": _densify(polygons)}
    try:
        projected = transform_geom("EPSG:4326", crs, geometry)
        flat = [v for polygon in projected["coordinates"] for ring in polygon for position in ring for v in position[:2]]
        if not all(math.isfinite(v) for v in flat):
            raise ValueError("non-finite coordinate")
    except Exception:
        raise AppError(
            "REGION_OUTSIDE_RASTER", 422, "The region cannot be projected into the coordinate system of the raster."
        ) from None
    return projected


def _region_area_m2(polygons: list) -> float:
    """Geodesic area on the WGS84 ellipsoid: outer rings minus holes."""
    area = 0.0
    for rings in polygons:
        for number, ring in enumerate(rings):
            ring_area = abs(GEOD.polygon_area_perimeter([p[0] for p in ring], [p[1] for p in ring])[0])
            area += ring_area if number == 0 else -ring_area
    return max(area, 0.0)


# ---------------------------------------------------------------------------------------------- values

def to_physical(raw: np.ndarray, scale: float, offset: float) -> np.ndarray:
    """Physical value = raw value x scale + offset. The only place scale and offset are applied (spec §4.2)."""
    return raw.astype(np.float64) * scale + offset


def _band_scaling(
    src: rasterio.DatasetReader, bands: dict[str, int], overrides: dict[str, tuple[float, float]]
) -> dict[str, dict[str, Any]]:
    """Scale, offset and where they come from, per role: the override replaces the value of the file."""
    scaling = {}
    for role, band in bands.items():
        if role in overrides:
            scale, offset = overrides[role]
            scaling[role] = {"scale": scale, "offset": offset, "source": "override"}
            continue
        scale, offset = float(src.scales[band - 1]), float(src.offsets[band - 1])
        if not math.isfinite(scale) or scale == 0 or not math.isfinite(offset):
            raise _params(f"The file declares scale {scale} and offset {offset} for band {band}. Provide scaling.{role}.")
        scaling[role] = {"scale": scale, "offset": offset, "source": "file"}
    return scaling


def _open_original(storage: Storage, raster_id: str) -> rasterio.DatasetReader:
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", NotGeoreferencedWarning)
        try:
            return rasterio.open(storage.original_path(raster_id))
        except Exception:
            raise AppError("INTERNAL_ERROR", 500, "The raster file could not be read.") from None


def _require_georeferenced(src: rasterio.DatasetReader) -> None:
    if src.crs is None or src.transform.is_identity:
        raise AppError("RASTER_NOT_GEOREFERENCED", 422, "The raster has no coordinate reference system or geotransform.")


def _require_north_up(src: rasterio.DatasetReader) -> None:
    transform = src.transform
    if not transform.is_rectilinear or transform.a <= 0 or transform.e >= 0:
        raise AppError(
            "RASTER_NOT_GEOREFERENCED", 422,
            "The raster is rotated, sheared or stored bottom-up, which is not supported for analysis.",
        )


def _pixel_window(polygon_bounds: tuple[float, float, float, float], src: rasterio.DatasetReader) -> tuple[int, int, int, int]:
    """`(col0, row0, width, height)` of the pixels that cover the region bounds, inside the raster."""
    _require_north_up(src)
    transform = src.transform
    left, bottom, right, top = polygon_bounds
    cmin, cmax = (left - transform.c) / transform.a, (right - transform.c) / transform.a
    rmin, rmax = (top - transform.f) / transform.e, (bottom - transform.f) / transform.e
    if cmax < 0 or cmin > src.width or rmax < 0 or rmin > src.height:
        raise AppError("REGION_OUTSIDE_RASTER", 422, "The region does not overlap the raster.")
    col0 = min(max(0, math.floor(cmin)), src.width - 1)
    row0 = min(max(0, math.floor(rmin)), src.height - 1)
    col1 = min(src.width, max(math.ceil(cmax), col0 + 1))
    row1 = min(src.height, max(math.ceil(rmax), row0 + 1))
    return col0, row0, col1 - col0, row1 - row0


def _row_area_m2(src: rasterio.DatasetReader, transform: Affine, rows: int, cols: int) -> np.ndarray:
    """Area in m² of one pixel of each row of the read window (shape `(rows,)`)."""
    if src.crs.is_geographic:
        areas = np.empty(rows)
        for row in range(rows):
            top = transform.f + transform.e * row
            bottom = top + transform.e
            lons = [transform.c, transform.c + transform.a, transform.c + transform.a, transform.c]
            areas[row] = abs(GEOD.polygon_area_perimeter(lons, [top, top, bottom, bottom])[0])
        return areas
    factor = src.crs.linear_units_factor[1]
    return np.full(rows, abs(transform.a * transform.e) * factor * factor)


def _statistics(values: np.ndarray, index: IndexDefinition) -> dict[str, Any]:
    low, high = index.value_range
    p10, median, p90 = (float(v) for v in np.percentile(values, [10, 50, 90]))
    counts, _ = np.histogram(np.clip(values, low, high), bins=HISTOGRAM_BINS, range=(low, high))
    total = values.size
    classes = []
    for class_id, lower, upper in CLASSES:
        selected = np.ones(total, dtype=bool)
        if lower is not None:
            selected &= values >= lower
        if upper is not None:
            selected &= values < upper
        count = int(selected.sum())
        classes.append({"id": class_id, "min": lower, "max": upper, "count": count, "percent": count / total * 100})
    return {
        "stats": {
            "min": float(values.min()), "max": float(values.max()), "mean": float(values.mean(dtype=np.float64)),
            "median": median, "std": float(values.std(dtype=np.float64)), "p10": p10, "p90": p90,
        },
        "outOfRange": int(((values < low) | (values > high)).sum()),
        "histogram": {"min": low, "max": high, "counts": [int(c) for c in counts]},
        "classes": classes,
    }


# -------------------------------------------------------------------------------------------- the analysis

def analyse_index(
    storage: Storage, vectors: VectorStorage, metadata: dict[str, Any], body: Any, settings: Settings
) -> dict[str, Any]:
    """The response of `POST /api/rasters/{id}/analysis/index` for a raster whose metadata is `metadata`."""
    if not isinstance(body, dict):
        raise _params("The request body must be a JSON object.")
    index_id = body.get("index")
    if not isinstance(index_id, str) or index_id not in INDICES:
        raise _params(f"index must be one of: {', '.join(INDICES)}.")
    index = INDICES[index_id]
    bands = _parse_bands(body, index, metadata["bandCount"])
    overrides = _parse_scaling(body, index)
    region_info, polygons = _read_region(body, vectors, settings)

    raster_id = metadata["id"]
    with _open_original(storage, raster_id) as src:
        _require_georeferenced(src)
        scaling = _band_scaling(src, bands, overrides)
        projected = _to_raster_crs(polygons, src.crs)
        bounds = geometry_bounds(projected)
        col0, row0, width, height = _pixel_window(bounds, src)

        decimation = 1
        if width * height > settings.max_analysis_pixels:
            decimation = math.ceil(math.sqrt(width * height / settings.max_analysis_pixels))
        out_width, out_height = max(1, math.ceil(width / decimation)), max(1, math.ceil(height / decimation))
        window = Window(col0, row0, width, height)
        indexes = [bands[role] for role in index.roles]
        shape = (len(indexes), out_height, out_width)
        raw = src.read(indexes, window=window, out_shape=shape, resampling=Resampling.nearest)
        valid_data = src.read_masks(indexes, window=window, out_shape=shape, resampling=Resampling.nearest) > 0
        window_transform = src.window_transform(window) @ Affine.scale(width / out_width, height / out_height)
        in_region = rasterize(
            [(projected, 1)], out_shape=(out_height, out_width), transform=window_transform, fill=0,
            all_touched=False, dtype="uint8",
        ).astype(bool)
        row_area = _row_area_m2(src, window_transform, out_height, out_width)
        resolution = {
            "pixelSizeX": abs(src.transform.a), "pixelSizeY": abs(src.transform.e),
            "unit": "degree" if src.crs.is_geographic else str(src.crs.linear_units),
            "decimation": decimation, "estimated": decimation > 1,
        }
        raster_crs = src.crs

    pixels_in_region = int(in_region.sum())
    values = np.empty(pixels_in_region, dtype=np.float32)
    filled = nodata = zero_denominator = 0
    zone_grid = np.full((out_height, out_width), NO_ZONE, dtype=np.uint8)
    valid_rows = np.zeros(out_height)
    rows_per_chunk = max(1, ROW_CHUNK_PIXELS // out_width)
    for start in range(0, out_height, rows_per_chunk):
        rows = slice(start, start + rows_per_chunk)
        inside = in_region[rows]
        if not inside.any():
            continue
        physical = [to_physical(raw[i, rows], scaling[role]["scale"], scaling[role]["offset"]) for i, role in enumerate(index.roles)]
        usable = inside & valid_data[:, rows].all(axis=0)
        nodata += int((inside & ~usable).sum())
        result, zero = COMPUTE[index.id](*physical)
        zero &= usable
        zero_denominator += int(zero.sum())
        good = usable & ~zero & np.isfinite(result)
        # NaN in float data (or an overflow with a huge override scale) gives a non-finite index: no data.
        nodata += int((usable & ~zero & ~good).sum())
        chunk = result[good]
        zone_grid[rows][good] = zone_of(chunk, index)
        values[filled:filled + chunk.size] = chunk
        filled += chunk.size
        valid_rows[rows] = good.sum(axis=1)
    values = values[:filled]
    if filled == 0:
        raise AppError("NO_VALID_PIXELS", 422, "The region has no valid pixels: all are NoData, or it is smaller than a pixel.")

    zones = build_zones(zone_grid, window_transform, raster_crs, index, decimation, settings)
    region_area = _region_area_m2(polygons)
    in_region_area = float((in_region.sum(axis=1) * row_area).sum())
    return {
        "index": index.id,
        "rasterId": raster_id,
        "bands": bands,
        "scaling": scaling,
        "region": {
            **region_info,
            "regionAreaM2": region_area,
            "validAreaM2": float((valid_rows * row_area).sum()),
            "coverage": min(1.0, in_region_area / region_area) if region_area > 0 else 0.0,
        },
        "pixels": {"inRegion": pixels_in_region, "valid": int(filled), "nodata": nodata, "zeroDenominator": zero_denominator},
        "resolution": resolution,
        "zones": zones,
        **_statistics(values, index),
    }


# ---------------------------------------------------------------------------------------------- one pixel (CR-10, spec §5)

def _parse_point(body: dict[str, Any]) -> tuple[float, float]:
    point = body.get("point")
    if not isinstance(point, dict) or set(point) != {"lon", "lat"}:
        raise _params("point must be an object with lon and lat.")
    lon, lat = point["lon"], point["lat"]
    if not _is_finite(lon) or not -180 <= lon <= 180 or not _is_finite(lat) or not -90 <= lat <= 90:
        raise _params("point.lon must be a number from -180 to 180 and point.lat a number from -90 to 90.")
    return float(lon), float(lat)


def _pixel_response(index: IndexDefinition, status: str, **extra: Any) -> dict[str, Any]:
    return {"index": index.id, "status": status, "value": None, "zone": None, "outOfRange": False, **extra}


def analyse_pixel(storage: Storage, metadata: dict[str, Any], body: Any) -> dict[str, Any]:
    """The response of `POST /api/rasters/{id}/analysis/index/pixel`: the index value of the one pixel under a point."""
    if not isinstance(body, dict):
        raise _params("The request body must be a JSON object.")
    index_id = body.get("index")
    if not isinstance(index_id, str) or index_id not in INDICES:
        raise _params(f"index must be one of: {', '.join(INDICES)}.")
    index = INDICES[index_id]
    bands = _parse_bands(body, index, metadata["bandCount"])
    overrides = _parse_scaling(body, index)
    lon, lat = _parse_point(body)

    with _open_original(storage, metadata["id"]) as src:
        _require_georeferenced(src)
        _require_north_up(src)
        scaling = _band_scaling(src, bands, overrides)
        try:
            projected = transform_geom("EPSG:4326", src.crs, {"type": "Point", "coordinates": [lon, lat]})
            x, y = projected["coordinates"][:2]
            if not (math.isfinite(x) and math.isfinite(y)):
                raise ValueError("non-finite coordinate")
        except Exception:
            return _pixel_response(index, "outsideRaster")
        transform = src.transform
        # A point on the edge between two pixels belongs to the one below and to the right (floor).
        col, row = math.floor((x - transform.c) / transform.a), math.floor((y - transform.f) / transform.e)
        if not (0 <= col < src.width and 0 <= row < src.height):
            return _pixel_response(index, "outsideRaster")
        window = Window(col, row, 1, 1)
        indexes = [bands[role] for role in index.roles]
        raw = src.read(indexes, window=window)
        valid_data = src.read_masks(indexes, window=window) > 0

    pixel = {"col": col, "row": row}
    if not valid_data.all():
        return _pixel_response(index, "nodata", pixel=pixel)
    physical = [to_physical(raw[i], scaling[role]["scale"], scaling[role]["offset"]) for i, role in enumerate(index.roles)]
    result, zero = COMPUTE[index.id](*physical)
    if zero.any():
        return _pixel_response(index, "zeroDenominator", pixel=pixel)
    if not np.isfinite(result).all():
        return _pixel_response(index, "nodata", pixel=pixel)
    value = result.astype(np.float32)  # as in the region computation, so the numbers agree
    zone = int(zone_of(value, index)[0, 0])
    low, high = zone_bounds(index, zone)
    return _pixel_response(
        index, "ok", pixel=pixel, value=float(value[0, 0]),
        zone={"zone": zone, "min": low, "max": high, "mid": round((low + high) / 2, 10)},
        outOfRange=bool(not index.value_range[0] <= value[0, 0] <= index.value_range[1]),
    )
