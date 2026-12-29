"""Geospatial metadata for the map viewer: WGS84 bounds, eligibility, zoom range.

Nothing here imports FastAPI. A raster goes on the map only when it has both a CRS and
an affine transform and its bounds can be reprojected to WGS84 (spec §6.1, §16 #8).
"""

import logging
import math
import warnings
from pathlib import Path
from typing import Any

import rasterio
from rasterio.errors import NotGeoreferencedWarning, RasterioIOError
from rasterio.warp import transform_bounds
from rio_tiler.io import Reader

from app.config import Settings
from app.services.storage import Storage

logger = logging.getLogger("app")

MAP_RENDER_VERSION = 1  # bump when the map tile pipeline changes (not the legacy render rules)
MERCATOR_MAX_LAT = 85.051129
MAP_TILE_SIZE = 256
_EPS = 1e-6


def map_render_version(render_version: int) -> str:
    """`r{render.version}-m{MAP_RENDER_VERSION}`, the value of the `v` query of map tile URLs."""
    return f"r{render_version}-m{MAP_RENDER_VERSION}"


def _reason(code: str, detail: str) -> dict[str, str]:
    return {"code": code, "detail": detail}


def _round(bounds: list[float]) -> list[float]:
    return [round(v, 7) for v in bounds]


def _geographic_bounds(src: rasterio.DatasetReader) -> list[float]:
    # Same call rio-tiler's Reader.get_geographic_bounds() makes. It is used directly here
    # because the Reader cannot always be created for rasters that are off the tile grid
    # (polar, global), and those need a precise reason rather than an error.
    west, south, east, north = transform_bounds(src.crs, "EPSG:4326", *src.bounds, densify_pts=21)
    return [west, south, east, north]


def _max_zoom(path: Path, settings: Settings) -> int:
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")  # NoOverviewWarning
        with Reader(str(path)) as reader:
            zoom = reader.maxzoom
    return max(0, min(int(zoom), settings.map_max_zoom))


def compute_map_info(
    src: rasterio.DatasetReader, path: Path, raster_id: str, render_version: int, settings: Settings
) -> dict[str, Any]:
    """The map-related metadata fields of a raster that is open as `src`."""
    georeferenced = src.crs is not None and not src.transform.is_identity
    info: dict[str, Any] = {
        "sourceBounds": [float(v) for v in src.bounds] if georeferenced else None,
        "geographicBounds": None,
        "scales": [float(v) for v in src.scales],
        "offsets": [float(v) for v in src.offsets],
        "maskFlags": [[flag.name for flag in flags] for flags in src.mask_flag_enums],
        "mapDisplayable": False,
        "mapReason": None,
        "map": None,
    }

    if src.crs is None and src.gcps[0]:
        info["mapReason"] = _reason("GCPS_NOT_SUPPORTED", "The raster is georeferenced with GCPs only, which is not supported.")
        return info
    if src.crs is None:
        info["mapReason"] = _reason("NO_CRS", "The raster has no coordinate reference system.")
        return info
    if src.transform.is_identity:
        info["mapReason"] = _reason("NO_GEOTRANSFORM", "The raster has a CRS but no geotransform.")
        return info

    try:
        bounds = _geographic_bounds(src)
        if not all(math.isfinite(v) for v in bounds):
            raise ValueError("non-finite bounds")
    except Exception:
        info["mapReason"] = _reason("REPROJECTION_FAILED", "The raster bounds could not be converted to WGS84.")
        return info
    info["geographicBounds"] = _round(bounds)

    west, south, east, north = bounds
    if west > east or west < -180 - _EPS or east > 180 + _EPS:
        info["mapReason"] = _reason("CROSSES_ANTIMERIDIAN", "The raster crosses the 180th meridian, which is not supported.")
        return info

    clipped = _round([
        max(west, -180.0), max(south, -MERCATOR_MAX_LAT), min(east, 180.0), min(north, MERCATOR_MAX_LAT),
    ])
    if clipped[1] >= clipped[3] or clipped[0] >= clipped[2]:
        info["mapReason"] = _reason("OUTSIDE_WEB_MERCATOR", "The raster lies outside the Web Mercator latitude range.")
        return info

    try:
        max_zoom = _max_zoom(path, settings)
    except Exception:
        info["mapReason"] = _reason("REPROJECTION_FAILED", "The raster zoom range could not be determined.")
        return info

    version = map_render_version(render_version)
    info["mapDisplayable"] = True
    info["map"] = {
        "bounds": clipped,
        "tileMatrixSet": "WebMercatorQuad",
        "scheme": "xyz",
        "tileSize": MAP_TILE_SIZE,
        "minZoom": 0,
        "maxZoom": max_zoom,
        "renderVersion": version,
        "tileUrlTemplate": f"/api/rasters/{raster_id}/map-tiles/{{z}}/{{x}}/{{y}}.png?v={version}",
    }
    return info


def _needs_map_info(metadata: dict[str, Any]) -> bool:
    if "mapDisplayable" not in metadata:
        return True
    current = map_render_version(metadata["render"]["version"])
    return metadata.get("map") is not None and metadata["map"].get("renderVersion") != current


def _is_permanent_read_failure(path: Path, error: Exception) -> bool:
    """True when the original file can never be read: it is gone, or GDAL does not recognise its format.

    Any other failure (a locked file, no free file handles) may pass, so it must not be stored.
    """
    if not path.is_file():
        return True
    return isinstance(error, RasterioIOError) and "supported file format" in str(error)


def ensure_map_metadata(storage: Storage, metadata: dict[str, Any], settings: Settings) -> dict[str, Any]:
    """Fill in map fields of a raster uploaded before CR-04, or refresh them after a map render version bump.

    Reads only the header of the original file and saves the result so it is computed once.
    A file that is missing or corrupt is stored as not displayable, so it is not retried on every request.
    Any other read failure is reported for this request only and is tried again on the next one.
    """
    if not _needs_map_info(metadata):
        return metadata
    raster_id = metadata["id"]
    original = storage.original_path(raster_id)
    permanent = True
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", NotGeoreferencedWarning)
            with rasterio.open(original) as src:
                info = compute_map_info(src, original, raster_id, metadata["render"]["version"], settings)
    except Exception as error:
        logger.warning("Could not read raster %s to compute map metadata", raster_id, exc_info=True)
        permanent = _is_permanent_read_failure(original, error)
        info = {
            "sourceBounds": None, "geographicBounds": None, "scales": [], "offsets": [], "maskFlags": [],
            "mapDisplayable": False,
            "mapReason": _reason("REPROJECTION_FAILED", "The raster file could not be read to compute map metadata."),
            "map": None,
        }
    updated = {**metadata, **info}
    updated.setdefault("overviewsExternal", original.with_name(original.name + ".ovr").is_file())
    if not permanent:
        return updated
    try:
        storage.save_metadata(raster_id, updated)
    except OSError:
        logger.warning("Could not save map metadata of raster %s", raster_id, exc_info=True)
    return updated
