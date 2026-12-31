"""Open and validate rasters, extract metadata and choose how to render them."""

import math
import warnings
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import rasterio
from rasterio.enums import ColorInterp
from rasterio.errors import NotGeoreferencedWarning, RasterioIOError

from app.config import Settings
from app.errors import AppError
from app.services.bands import choose_rgb_bands, extract_band_info

COMPLEX_DTYPES = {"complex64", "complex128", "complex_int16"}


@dataclass(frozen=True)
class RenderSpec:
    mode: str  # rgb | rgba | gray | fallback-gray | palette
    bands: list[int]
    source: str | None = None  # rgb/rgba only: colorInterp | description | wavelength | bandOrder (CR-12)


def open_raster(path: Path, settings: Settings) -> rasterio.DatasetReader:
    """Open a GeoTIFF/TIFF and reject files the viewer cannot handle."""
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", NotGeoreferencedWarning)
            src = rasterio.open(path)
    except (RasterioIOError, OSError):
        raise AppError("INVALID_RASTER", 400, "The file is not a valid TIFF/GeoTIFF.") from None
    try:
        if src.driver != "GTiff":
            raise AppError("INVALID_RASTER", 400, "The file is not a valid TIFF/GeoTIFF.")
        limit = settings.max_raster_dimension
        if limit > 0 and (src.width > limit or src.height > limit):  # 0 = no limit
            raise AppError(
                "RASTER_TOO_LARGE", 413,
                f"Raster size {src.width} x {src.height} exceeds the limit of {limit} px per side.",
            )
        if COMPLEX_DTYPES.intersection(src.dtypes):
            raise AppError("UNSUPPORTED_RASTER", 422, "Complex pixel data types are not supported.")
    except AppError:
        src.close()
        raise
    return src


def _json_nodata(value: float | None) -> float | str | None:
    """NaN/inf are not valid JSON numbers, so non-finite NoData is stored as "nan"/"inf"/"-inf"."""
    if value is None or math.isfinite(value):
        return value
    return "nan" if math.isnan(value) else ("inf" if value > 0 else "-inf")


def extract_metadata(src: rasterio.DatasetReader) -> dict[str, Any]:
    georeferenced = src.crs is not None or not src.transform.is_identity
    return {
        "width": src.width,
        "height": src.height,
        "bandCount": src.count,
        "dtypes": list(src.dtypes),
        "crs": src.crs.to_string() if src.crs else None,
        "transform": list(src.transform)[:6] if georeferenced else None,
        "nodata": _json_nodata(src.nodata),
        "colorInterp": [ci.name.lower() for ci in src.colorinterp],
        "blockShapes": [list(shape) for shape in src.block_shapes],
        "overviews": src.overviews(1),
    }


def choose_render(src: rasterio.DatasetReader) -> RenderSpec:
    """Default way to show the raster (CR-12: multi-band rasters are RGB when 3 bands can be told apart as colours)."""
    chosen = choose_rgb_bands(extract_band_info(src))
    if chosen:
        mode, bands, source = chosen
        return RenderSpec(mode, bands, source)
    interp = list(src.colorinterp)
    if src.count == 1:
        if interp[0] == ColorInterp.palette and src.dtypes[0] in ("uint8", "uint16") and has_colormap(src):
            return RenderSpec("palette", [1])
        return RenderSpec("gray", [1])
    return RenderSpec("fallback-gray", [1])


def has_colormap(src: rasterio.DatasetReader) -> bool:
    try:
        return bool(src.colormap(1))
    except ValueError:
        return False
