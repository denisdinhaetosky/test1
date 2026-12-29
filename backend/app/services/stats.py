"""Band statistics for the stretch controls of the map viewer (CR-07, spec §6.1).

Computed on demand from a reduced read of the requested bands (long side ``THUMBNAIL_MAX_SIZE``, resampling
``average``, external overviews used by GDAL when present), pooled over all requested bands, and cached as JSON.
The values are estimates: averaging smooths extremes, so the real minimum and maximum can lie outside the result.
"""

import json
import re
import warnings
from pathlib import Path
from typing import Any

import numpy as np
import rasterio
from rasterio.errors import NotGeoreferencedWarning

from app.config import Settings
from app.errors import AppError
from app.services.raster import RenderSpec, has_colormap
from app.services.render import fit_size, read_data
from app.services.storage import Storage, cached_file

STATS_VERSION = 1  # part of the cache path; bump when the numbers or their layout change
HISTOGRAM_BINS = 128
MAX_BANDS = 3


def invalid_params(detail: str) -> AppError:
    return AppError("INVALID_RENDER_PARAMS", 422, detail)


def parse_bands(raw: str, band_count: int) -> list[int]:
    """Band numbers from ``"1,2,3"``: 1 to 3 integers in 1..band_count, repeats allowed.

    Returns them sorted without repeats: statistics pool the values of every band once, so ``1,1,2`` and
    ``1,2`` give the same result and share one cache file.
    """
    parts = raw.split(",") if raw else []
    if not 1 <= len(parts) <= MAX_BANDS or not all(re.fullmatch(r"[1-9][0-9]{0,6}", p) for p in parts):
        raise invalid_params(f"bands must be 1 to {MAX_BANDS} comma-separated band numbers, for example 1,2,3.")
    bands = sorted({int(p) for p in parts})
    if bands[-1] > band_count:
        raise invalid_params(f"bands must be between 1 and {band_count} (the raster has {band_count} bands).")
    return bands


def _preset(low: float, high: float) -> dict[str, float]:
    if high <= low:
        high = low + 1
    return {"min": float(low), "max": float(high)}


def compute_stats(original: Path, bands: list[int], max_size: int) -> dict[str, Any]:
    """Pooled statistics of ``bands`` (already validated). Opens its own reader: GDAL datasets are per thread."""
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", NotGeoreferencedWarning)
        src = rasterio.open(original)
    with src:
        size = fit_size(src.width, src.height, max_size)
        data, valid = read_data(src, RenderSpec("gray", bands), size)
        dtype = src.dtypes[bands[0] - 1]
        colormap = src.dtypes[0] in ("uint8", "uint16") and has_colormap(src)
    values = np.concatenate([band[valid] for band in data])
    if np.issubdtype(values.dtype, np.floating):
        values = values[np.isfinite(values)]
    result: dict[str, Any] = {
        "bands": bands, "dtype": dtype, "hasColormap": bool(colormap), "estimated": True, "validCount": int(values.size),
    }
    if values.size == 0:
        empty = {"min": 0.0, "max": 1.0}
        result.update(
            min=0.0, max=1.0, mean=0.0, std=0.0,
            presets={"minmax": empty, "p2_98": empty, "mean_std2": empty},
            histogram={"min": 0.0, "max": 1.0, "counts": [0] * HISTOGRAM_BINS},
        )
        return result
    values = values.astype(np.float64)
    low, high = float(values.min()), float(values.max())
    if high <= low:
        high = low + 1
    mean, std = float(values.mean()), float(values.std())
    p2, p98 = (float(v) for v in np.percentile(values, [2, 98]))
    counts, _ = np.histogram(values, bins=HISTOGRAM_BINS, range=(low, high))
    result.update(
        min=low, max=high, mean=mean, std=std,
        presets={
            "minmax": _preset(low, high),
            "p2_98": _preset(p2, p98),
            "mean_std2": _preset(max(low, mean - 2 * std), min(high, mean + 2 * std)),
        },
        histogram={"min": low, "max": high, "counts": [int(c) for c in counts]},
    )
    return result


def get_stats_path(storage: Storage, metadata: dict[str, Any], raw_bands: str, settings: Settings) -> Path:
    """Path of the cached statistics JSON for the requested bands, computed and cached on a miss."""
    return _stats_file(storage, metadata, parse_bands(raw_bands, metadata["bandCount"]), settings)


def load_stats(storage: Storage, metadata: dict[str, Any], bands: list[int], settings: Settings) -> dict[str, Any]:
    """Statistics of already validated, sorted and distinct ``bands`` (cached like the endpoint does)."""
    return json.loads(_stats_file(storage, metadata, bands, settings).read_text(encoding="utf-8"))


def _stats_file(storage: Storage, metadata: dict[str, Any], bands: list[int], settings: Settings) -> Path:
    raster_id = metadata["id"]
    path = storage.stats_path(raster_id, STATS_VERSION, bands)

    def render() -> bytes:
        stats = compute_stats(storage.original_path(raster_id), bands, settings.thumbnail_max_size)
        return json.dumps(stats, allow_nan=False).encode("utf-8")

    cached = cached_file(path, render)
    if cached is None:  # cannot happen: render always returns bytes
        raise RuntimeError("Statistics render returned no data.")
    return cached
