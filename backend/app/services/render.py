"""Read raster pixels (whole image downsampled, or one window) and prepare them for display.

Thumbnail and tiles share these rules so colours stay consistent across a raster.
Bump RENDER_VERSION whenever band selection, stretch, mask or palette handling changes;
it is part of the tile cache path (see tasks/README.md §3.1).
"""

import io
from typing import Any

import numpy as np
import rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.windows import Window

from app.services.raster import RenderSpec

RENDER_VERSION = 1


def fit_size(width: int, height: int, max_size: int) -> tuple[int, int]:
    """Scale (width, height) to fit max_size on the longest side, keeping aspect ratio. Never upscale."""
    scale = min(1.0, max_size / max(width, height))
    return max(1, round(width * scale)), max(1, round(height * scale))


def read_data(
    src: rasterio.DatasetReader,
    spec: RenderSpec,
    out_size: tuple[int, int],
    window: Window | None = None,
) -> tuple[np.ndarray, np.ndarray]:
    """Return (data, valid) for the window (or whole raster) resampled to out_size = (width, height).

    data has shape (bands, height, width); valid is a bool array (height, width) that is False
    where the dataset mask (NoData, internal mask, alpha band) or a NaN marks the pixel invalid.
    """
    out_w, out_h = out_size
    resampling = Resampling.nearest if spec.mode == "palette" else Resampling.average
    data = src.read(
        indexes=spec.bands,
        window=window,
        out_shape=(len(spec.bands), out_h, out_w),
        resampling=resampling,
    )
    mask = src.dataset_mask(window=window, out_shape=(out_h, out_w), resampling=Resampling.nearest)
    valid = mask > 0
    if np.issubdtype(data.dtype, np.floating):
        valid &= ~np.isnan(data).any(axis=0)
    return data, valid


def compute_stretch(data: np.ndarray, valid: np.ndarray, mode: str) -> list[dict[str, Any]] | None:
    """Per-band P2–P98 over valid pixels. None for uint8 data and palette mode (no stretch).

    Called once at upload on the thumbnail array; tiles reuse the stored result.
    """
    if mode == "palette" or data.dtype == np.uint8:
        return None
    stretch = []
    for band in data:
        values = band[valid]
        if np.issubdtype(values.dtype, np.floating):
            values = values[np.isfinite(values)]
        if values.size == 0:
            low, high = 0.0, 1.0
        else:
            low, high = (float(v) for v in np.percentile(values, [2, 98]))
        if high <= low:
            high = low + 1
        stretch.append({"min": low, "max": high})
    return stretch


def _to_uint8(data: np.ndarray, stretch: list[dict[str, Any]] | None) -> np.ndarray:
    """Apply the stored per-band stretch; without one, clip values to the 0–255 range."""
    if stretch is None:
        return np.clip(np.nan_to_num(data), 0, 255).astype(np.uint8)
    out = np.empty(data.shape, dtype=np.uint8)
    for i, (band, s) in enumerate(zip(data, stretch)):
        # float64: float32 cannot hold every int32 exactly, and float64 data can exceed its range.
        # Values beyond the float range overflow to +-inf; they are clipped to 0 or 255 below.
        with np.errstate(over="ignore", invalid="ignore"):
            span = float(s["max"]) - float(s["min"])
            scaled = (band.astype(np.float64) - float(s["min"])) / span * 255
        out[i] = np.clip(np.nan_to_num(scaled), 0, 255).astype(np.uint8)
    return out


def _palette_to_rgba(indexes: np.ndarray, colormap: dict[int, tuple[int, int, int, int]]) -> np.ndarray:
    """Look up colours; indexes missing from the colormap become fully transparent."""
    lut = np.zeros((max(colormap) + 1, 4), dtype=np.uint8)
    for index, color in colormap.items():
        lut[index] = color
    in_table = indexes < len(lut)
    rgba = lut[np.minimum(indexes, len(lut) - 1)]
    rgba[~in_table] = 0
    return rgba


def to_png(
    data: np.ndarray,
    valid: np.ndarray,
    mode: str,
    stretch: list[dict[str, Any]] | None,
    colormap: dict[int, tuple[int, int, int, int]] | None = None,
    ramp_lut: np.ndarray | None = None,
) -> bytes:
    """Encode data as PNG: RGBA for rgb/rgba/palette/ramp, LA for gray/fallback-gray/gray-inverted.

    Pixels where ``valid`` is False are fully transparent. The source TIFF is never modified.
    ``gray-inverted`` and ``ramp`` (``ramp_lut``: 256 x 3 uint8) only occur in styled map tiles (CR-07); the stored
    render modes behave exactly as before.
    """
    if mode == "palette":
        if colormap is None:
            raise ValueError("palette mode needs a colormap")
        pixels = _palette_to_rgba(data[0], colormap)
        pixels[..., 3] = np.where(valid, pixels[..., 3], 0)
    else:
        scaled = _to_uint8(data, stretch)
        alpha = np.where(valid, 255, 0).astype(np.uint8)
        if mode in ("rgb", "rgba"):
            pixels = np.dstack([scaled[0], scaled[1], scaled[2], alpha])
        elif mode in ("gray", "fallback-gray"):
            pixels = np.dstack([scaled[0], alpha])
        elif mode == "gray-inverted":
            pixels = np.dstack([255 - scaled[0], alpha])
        elif mode == "ramp":
            if ramp_lut is None:
                raise ValueError("ramp mode needs a ramp table")
            pixels = np.dstack([ramp_lut[scaled[0]], alpha])
        else:
            raise ValueError(f"unknown render mode: {mode}")
    buffer = io.BytesIO()
    Image.fromarray(pixels).save(buffer, format="PNG")
    return buffer.getvalue()
