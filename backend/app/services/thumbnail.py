"""Generate the whole-raster thumbnail and the render settings derived from it."""

from dataclasses import dataclass
from typing import Any

import rasterio

from app.config import Settings
from app.services.raster import RenderSpec
from app.services.render import compute_stretch, fit_size, read_data, to_png


@dataclass(frozen=True)
class Thumbnail:
    png: bytes
    width: int
    height: int
    stretch: list[dict[str, Any]] | None


def build_thumbnail(src: rasterio.DatasetReader, spec: RenderSpec, settings: Settings) -> Thumbnail:
    """Read the whole raster at reduced size, compute the per-raster stretch once, encode PNG.

    The stretch is returned so the caller stores it in metadata; tiles reuse it instead of
    recomputing per tile.
    """
    width, height = fit_size(src.width, src.height, settings.thumbnail_max_size)
    data, valid = read_data(src, spec, (width, height))
    stretch = compute_stretch(data, valid, spec.mode)
    colormap = src.colormap(1) if spec.mode == "palette" else None
    return Thumbnail(to_png(data, valid, spec.mode, stretch, colormap), width, height, stretch)
