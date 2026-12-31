"""Render style carried by the map tile URL (CR-07, spec §4.1, §4.2, §6.3).

``parse_tile_style`` validates the query parameters at the trust boundary and returns a ``TileStyle`` (or None when the
URL has no style parameter, which keeps the default render path untouched). ``resolve_stretch`` turns the style into
the per-band stretch the existing ``render.to_png`` expects.
"""

import math
import re
from dataclasses import dataclass
from typing import Any

from app.config import Settings
from app.services.ramps import is_ramp_id, ramp_ids
from app.services.stats import invalid_params, load_stats
from app.services.storage import Storage

STYLE_MODES = ("rgb", "gray", "gray-inverted", "palette", "ramp")
MAX_ABS_VALUE = 1e38
_NUMBER = re.compile(r"-?[0-9]+(\.[0-9]+)?([eE][+-]?[0-9]+)?")
_BAND = re.compile(r"[1-9][0-9]{0,6}")


@dataclass(frozen=True)
class TileStyle:
    mode: str
    bands: list[int]  # as requested, in order, repeats allowed (rgb: red, green, blue)
    min: list[float] | None = None  # one value per band of `bands` (a single URL value is expanded)
    max: list[float] | None = None
    ramp: str | None = None


def _number(name: str, raw: str) -> float:
    if not _NUMBER.fullmatch(raw):
        raise invalid_params(f"{name} must be a finite number.")
    value = float(raw)
    if not math.isfinite(value) or abs(value) > MAX_ABS_VALUE:
        raise invalid_params(f"{name} must be a finite number with an absolute value of at most 1e38.")
    return value


def _numbers(name: str, raw: str, band_count: int, mode: str) -> list[float]:
    """One number (applies to every band) or exactly one per band, as given in the URL."""
    values = [_number(name, part) for part in raw.split(",")]
    if len(values) not in (1, band_count):
        expected = "1 value" if band_count == 1 else f"1 or {band_count} values"
        raise invalid_params(f"{name} must have {expected} with mode={mode}.")
    return values


def parse_tile_style(
    mode: str | None, bands: str | None, min_: str | None, max_: str | None, ramp: str | None, band_count: int
) -> TileStyle | None:
    """The validated style, or None when no style parameter is present. Anything invalid is 422."""
    if mode is None and bands is None and min_ is None and max_ is None and ramp is None:
        return None
    if mode is None:
        raise invalid_params("mode is required when any style parameter is present.")
    if mode not in STYLE_MODES:
        raise invalid_params(f"mode must be one of: {', '.join(STYLE_MODES)}.")
    if (ramp is not None) != (mode == "ramp"):
        raise invalid_params("ramp is required with mode=ramp and not allowed with other modes.")
    if mode == "ramp" and not is_ramp_id(ramp or ""):
        raise invalid_params(f"ramp must be one of: {', '.join(ramp_ids())}.")
    if mode == "palette":
        if bands is not None or min_ is not None or max_ is not None:
            raise invalid_params("mode=palette takes no bands, min or max (it always uses band 1).")
        return TileStyle("palette", [1])
    if bands is None:
        raise invalid_params(f"bands is required with mode={mode}.")
    expected = 3 if mode == "rgb" else 1
    parts = bands.split(",")
    if len(parts) != expected or not all(_BAND.fullmatch(p) for p in parts):
        raise invalid_params(f"bands must be {expected} comma-separated band number(s) with mode={mode}.")
    band_list = [int(p) for p in parts]
    if max(band_list) > band_count:
        raise invalid_params(f"bands must be between 1 and {band_count} (the raster has {band_count} bands).")
    if (min_ is None) != (max_ is None):
        raise invalid_params("min and max must be given together.")
    if min_ is None or max_ is None:
        return TileStyle(mode, band_list, ramp=ramp)
    lows, highs = _numbers("min", min_, len(band_list), mode), _numbers("max", max_, len(band_list), mode)
    if len(lows) != len(highs):
        raise invalid_params("min and max must have the same number of values.")
    if len(lows) == 1:  # one value for every band
        lows, highs = lows * len(band_list), highs * len(band_list)
    if any(low >= high for low, high in zip(lows, highs)):
        raise invalid_params("min must be less than max for every band.")
    return TileStyle(mode, band_list, lows, highs, ramp)


def _matches_upload(style: TileStyle, render: dict[str, Any]) -> bool:
    """True when mode and bands are what the upload chose (rgb/rgba -> rgb, gray/fallback-gray -> gray)."""
    upload_mode = {"rgb": "rgb", "rgba": "rgb", "gray": "gray", "fallback-gray": "gray"}.get(render["mode"])
    return style.mode == upload_mode and style.bands == render["bands"]


def resolve_stretch(
    style: TileStyle, metadata: dict[str, Any], storage: Storage, settings: Settings
) -> list[dict[str, float]] | None:
    """Per-band stretch for ``to_png``; None means clip values to 0–255 (uint8 data stretched at upload).

    Explicit min/max win: one pair per band, in the order of ``bands`` (CR-11). Without them: the stretch stored at
    upload when mode and bands are the upload's, otherwise the P2–98 of each requested band on its own (statistics of
    BE-09, one band per call so every band keeps its cache).
    """
    if style.min is not None and style.max is not None:
        return [{"min": low, "max": high} for low, high in zip(style.min, style.max)]
    if _matches_upload(style, metadata["render"]):
        return metadata["render"]["stretch"]
    presets = {
        band: load_stats(storage, metadata, [band], settings)["presets"]["p2_98"] for band in sorted(set(style.bands))
    }
    return [{"min": presets[band]["min"], "max": presets[band]["max"]} for band in style.bands]
