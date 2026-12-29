"""Web Map tiles (XYZ, WebMercatorQuad, 256 px) for a georeferenced raster.

rio-tiler only reads and reprojects the tile area. Colours come from the same
``render.to_png`` and stored ``metadata.render`` as the thumbnail and legacy tiles, so
there is no per-tile stretch and no seam between neighbouring tiles. These tiles and
their cache are independent of the legacy pixel-grid tiles.
"""

import io
import warnings
from pathlib import Path
from typing import Any

import numpy as np
from morecantile import tms
from PIL import Image
from rio_tiler.errors import TileOutsideBounds
from rio_tiler.io import Reader

from app.config import Settings
from app.errors import AppError
from app.services.render import to_png
from app.services.storage import Storage, write_bytes_atomic

TILE_SIZE = 256
WEB_MERCATOR = tms.get("WebMercatorQuad")

# render mode -> (resampling when reading/downscaling, reprojection method)
RESAMPLING = {
    "palette": ("nearest", "nearest"),
    "rgb": ("average", "bilinear"),
    "rgba": ("average", "bilinear"),
    "gray": ("average", "bilinear"),
    "fallback-gray": ("average", "bilinear"),
}

EMPTY_ETAG = '"empty-256"'

# A raster that is already in Web Mercator is read without a warp, and GDAL then averages every source pixel of the
# window, including the empty area around a small raster. The cost grows four-fold per zoom level below the native
# one: 0.15 s at 5 levels, 2 s at 7, 40 s at 9 and hours at zoom 0 (measured on a 1024 px raster). Rasters in other
# CRSs go through a warp and stay fast. Beyond this many levels nearest is read instead (the external overviews of
# large rasters keep it smooth).
MAX_AVERAGED_LEVELS = 5


def _empty_png() -> bytes:
    buffer = io.BytesIO()
    Image.fromarray(np.zeros((TILE_SIZE, TILE_SIZE, 4), dtype=np.uint8)).save(buffer, format="PNG")
    return buffer.getvalue()


EMPTY_PNG = _empty_png()  # fully transparent tile for requests that do not touch the raster


def validate_map_tile_request(metadata: dict[str, Any], z: int, x: int, y: int, settings: Settings) -> None:
    """The raster must be displayable on the map and z/x/y must be inside the tile grid."""
    if not metadata.get("mapDisplayable"):
        code = (metadata.get("mapReason") or {}).get("code", "UNKNOWN")
        raise AppError("RASTER_NOT_MAP_DISPLAYABLE", 422, f"The raster cannot be shown on the map ({code}).")
    if not (0 <= z <= settings.map_max_zoom and 0 <= x < 2**z and 0 <= y < 2**z):
        raise AppError(
            "TILE_OUT_OF_RANGE", 404,
            f"Tile ({z}, {x}, {y}) is outside the tile grid (zoom 0 to {settings.map_max_zoom}).",
        )


def _intersects_raster(metadata: dict[str, Any], z: int, x: int, y: int) -> bool:
    west, south, east, north = WEB_MERCATOR.bounds(x, y, z)  # lon/lat
    r_west, r_south, r_east, r_north = metadata["map"]["bounds"]
    return west < r_east and east > r_west and south < r_north and north > r_south


def render_map_tile_png(original: Path, metadata: dict[str, Any], z: int, x: int, y: int) -> bytes | None:
    """PNG of tile (z, x, y), or None when the tile does not overlap the raster data.

    Each call opens its own reader: GDAL datasets are not shared between threads.
    """
    render = metadata["render"]
    resampling, reproject = RESAMPLING[render["mode"]]
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")  # NoOverviewWarning
            with Reader(str(original)) as src:
                if (
                    resampling == "average"
                    and src.dataset.crs == src.tms.rasterio_crs
                    and src.maxzoom - z > MAX_AVERAGED_LEVELS
                ):
                    resampling = "nearest"
                image = src.tile(
                    x, y, z,
                    tilesize=TILE_SIZE,
                    indexes=tuple(render["bands"]),
                    resampling_method=resampling,
                    reproject_method=reproject,
                )
                colormap = src.dataset.colormap(1) if render["mode"] == "palette" else None
    except TileOutsideBounds:
        return None
    data = np.asarray(image.data)
    valid = np.asarray(image.mask) > 0
    if np.issubdtype(data.dtype, np.floating):
        valid &= ~np.isnan(data).any(axis=0)
    return to_png(data, valid, render["mode"], render["stretch"], colormap)


def get_map_tile_path(
    storage: Storage, metadata: dict[str, Any], z: int, x: int, y: int, settings: Settings
) -> Path | None:
    """Path of the cached tile PNG (rendered and cached on a miss), or None for an empty tile."""
    validate_map_tile_request(metadata, z, x, y, settings)
    if not _intersects_raster(metadata, z, x, y):
        return None
    raster_id = metadata["id"]
    path = storage.map_tile_path(raster_id, metadata["map"]["renderVersion"], z, x, y)
    if path.is_file():
        return path
    png = render_map_tile_png(storage.original_path(raster_id), metadata, z, x, y)
    if png is None:
        return None
    write_bytes_atomic(path, png)
    return path
