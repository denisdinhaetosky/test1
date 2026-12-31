"""The region cut into polygons by value band (CR-10, spec §4). Nothing is cached or written."""

import math
from typing import Any

import numpy as np
from pyproj import Transformer
from rasterio.features import shapes
from rasterio.transform import Affine

from app.config import Settings
from app.services.indices import IndexDefinition, zone_bounds, zone_count

NO_ZONE = 255  # a pixel outside the region, NoData, or without a finite value
COORDINATE_DIGITS = 7


def _polygons(grid: np.ndarray, transform: Affine) -> dict[int, list[list[list[tuple[float, float]]]]]:
    """`{zone: [polygon: [ring: [(x, y)]]]}` in the CRS of the raster, adjacent pixels of one band joined (4-connected)."""
    result: dict[int, list] = {}
    for geometry, value in shapes(grid, mask=grid != NO_ZONE, transform=transform, connectivity=4):
        result.setdefault(int(value), []).append([[tuple(p) for p in ring] for ring in geometry["coordinates"]])
    return result


def _vertex_estimate(grid: np.ndarray) -> int:
    """Number of polygon vertices `_polygons` would produce (never fewer), counted without building the polygons.

    A vertex is a corner of the pixel grid where the four pixels around it are not all in one band and do not form a
    straight split in two. Each band that meets at such a corner has a vertex there, so the corner counts once per
    change of band around it (pixels outside the region count as a band of their own: this can only overcount).
    Building polygons of a noisy 1 000 000-pixel grid takes seconds; this takes milliseconds.
    """
    padded = np.pad(grid, 1, constant_values=NO_ZONE)
    a, b, c, d = padded[:-1, :-1], padded[:-1, 1:], padded[1:, :-1], padded[1:, 1:]
    changes = (a != b).astype(np.int8) + (b != d) + (d != c) + (c != a)
    straight = ((a == b) & (c == d)) | ((a == c) & (b == d))
    return int(changes[~straight].sum())


def _vertex_count(polygons: dict[int, list]) -> int:
    return sum(len(ring) for zone in polygons.values() for polygon in zone for ring in polygon)


def _to_wgs84(polygons: dict[int, list], crs: Any) -> dict[int, list]:
    """The same structure with `[lon, lat]` positions, all vertices converted in one call."""
    flat = [position for zone in polygons.values() for polygon in zone for ring in polygon for position in ring]
    if not flat:
        return {}
    transformer = Transformer.from_crs(crs, "EPSG:4326", always_xy=True)
    xs, ys = transformer.transform(np.array([p[0] for p in flat]), np.array([p[1] for p in flat]))
    lonlat = np.round(np.column_stack([xs, ys]), COORDINATE_DIGITS).tolist()
    cursor = 0
    result: dict[int, list] = {}
    for zone, zone_polygons in polygons.items():
        out_polygons = []
        for polygon in zone_polygons:
            rings = []
            for ring in polygon:
                rings.append(lonlat[cursor:cursor + len(ring)])
                cursor += len(ring)
            out_polygons.append(rings)
        result[zone] = out_polygons
    return result


def build_zones(
    grid: np.ndarray, transform: Affine, crs: Any, index: IndexDefinition, base_decimation: int, settings: Settings
) -> dict[str, Any]:
    """The `zones` member of the response.

    `grid` is the band number of every pixel of the read window (`NO_ZONE` where there is no value) and `transform`
    places it. The grid is made coarser (every `step`-th pixel, `nearest`) while it has more than `max_zone_pixels`
    pixels, and again by a factor of two while the polygons would have more than `max_zone_vertices` vertices (spec §4.3).
    `base_decimation` is the factor by which `grid` is already coarser than the file.
    """
    height, width = grid.shape
    step = 1
    if height * width > settings.max_zone_pixels:
        step = math.ceil(math.sqrt(height * width / settings.max_zone_pixels))
    while True:
        offset = step // 2
        coarse = np.ascontiguousarray(grid[offset::step, offset::step]) if step > 1 else grid
        if _vertex_estimate(coarse) <= settings.max_zone_vertices or coarse.size <= 1:
            polygons = _polygons(coarse, transform @ Affine.scale(step, step))
            if _vertex_count(polygons) <= settings.max_zone_vertices or coarse.size <= 1:
                break
        step *= 2
    low, high = index.value_range
    counts = np.bincount(coarse[coarse != NO_ZONE], minlength=zone_count(index))
    features = []
    for zone, multi in sorted(_to_wgs84(polygons, crs).items()):
        zone_min, zone_max = zone_bounds(index, zone)
        features.append({
            "type": "Feature",
            "id": zone,
            "geometry": {"type": "MultiPolygon", "coordinates": multi},
            "properties": {
                "zone": zone, "min": zone_min, "max": zone_max, "mid": round((zone_min + zone_max) / 2, 10),
                "pixels": int(counts[zone]),
            },
        })
    decimation = base_decimation * step
    return {
        "min": low, "max": high, "step": index.zone_step,
        "decimation": decimation, "estimated": decimation > 1,
        "geojson": {"type": "FeatureCollection", "features": features},
    }
