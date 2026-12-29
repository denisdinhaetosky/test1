"""Tile requests: validate coordinates, compute the pixel window, render, cache on disk."""

import warnings
from pathlib import Path
from typing import Any

import rasterio
from rasterio.errors import NotGeoreferencedWarning
from rasterio.windows import Window

from app.errors import AppError
from app.services.raster import RenderSpec
from app.services.render import fit_size, read_data, to_png
from app.services.storage import Storage, cached_file


def validate_tile_request(metadata: dict[str, Any], x: int, y: int, size: int) -> None:
    """Check size first, then the tile grid (raster existence is checked by the caller)."""
    if size not in metadata["outputSizes"]:
        raise AppError(
            "UNSUPPORTED_SIZE", 422, f"Unsupported size {size}. Supported sizes: {metadata['outputSizes']}."
        )
    columns, rows = metadata["tileColumns"], metadata["tileRows"]
    if not (0 <= x < columns and 0 <= y < rows):
        raise AppError(
            "TILE_OUT_OF_RANGE", 404, f"Tile ({x}, {y}) is outside the raster grid ({columns} x {rows})."
        )


def tile_window(x: int, y: int, tile_size: int, raster_width: int, raster_height: int) -> Window:
    """Pixel window of application tile (x, y), cropped at the raster edge (spec §4.4)."""
    col_off = x * tile_size
    row_off = y * tile_size
    return Window(
        col_off,
        row_off,
        min(tile_size, raster_width - col_off),
        min(tile_size, raster_height - row_off),
    )


def render_tile_png(original: Path, metadata: dict[str, Any], x: int, y: int, size: int) -> bytes:
    """Read the tile window and render it with the render settings stored in metadata.

    Each call opens its own dataset: GDAL datasets are not shared between threads.
    """
    render = metadata["render"]
    spec = RenderSpec(render["mode"], render["bands"])
    window = tile_window(x, y, metadata["tileSize"], metadata["width"], metadata["height"])
    out_size = fit_size(int(window.width), int(window.height), size)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", NotGeoreferencedWarning)
        src = rasterio.open(original)
    with src:
        data, valid = read_data(src, spec, out_size, window)
        colormap = src.colormap(1) if spec.mode == "palette" else None
    return to_png(data, valid, spec.mode, render["stretch"], colormap)


def get_tile_path(storage: Storage, metadata: dict[str, Any], x: int, y: int, size: int) -> Path:
    """Return the cached tile PNG path, rendering and caching it first on a miss."""
    validate_tile_request(metadata, x, y, size)
    raster_id = metadata["id"]
    path = storage.tile_path(raster_id, metadata["render"]["version"], x, y, size)
    cached = cached_file(path, lambda: render_tile_png(storage.original_path(raster_id), metadata, x, y, size))
    if cached is None:  # cannot happen: render_tile_png always returns a PNG
        raise RuntimeError("Tile render returned no data.")
    return cached
