"""External overviews (`original.tif.ovr`) so low map zooms do not read the whole file.

GDAL writes them next to the original when the dataset is opened read-only, so the
uploaded file stays byte-for-byte identical.
"""

import logging
import warnings
from pathlib import Path

import rasterio
from rasterio.enums import Resampling
from rasterio.errors import NotGeoreferencedWarning

logger = logging.getLogger("app")

OVERVIEW_MIN_SIDE = 1024  # build only when the longer side is larger than this
OVERVIEW_TARGET_SIDE = 256  # stop at the first level whose longer side is below this (one map tile)


def overview_factors(width: int, height: int) -> list[int]:
    """[2, 4, 8, ...] until the longer side divided by the factor is below 256 px; [] for small rasters."""
    longest = max(width, height)
    if longest <= OVERVIEW_MIN_SIDE:
        return []
    factors: list[int] = []
    factor = 2
    while True:
        factors.append(factor)
        if longest / factor < OVERVIEW_TARGET_SIDE:
            return factors
        factor *= 2


def ensure_external_overviews(path: Path, render_mode: str) -> bool:
    """Create ``<path>.ovr`` when the file has no overviews and is large enough.

    Returns True when the file was created. A failure is logged and leaves no partial
    ``.ovr``; the upload continues without overviews.
    """
    ovr_path = path.with_name(path.name + ".ovr")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", NotGeoreferencedWarning)
            # "r+" is needed for build_overviews; TIFF_USE_OVR=YES sends them to <path>.ovr
            # instead of inside the file, so the original stays byte-for-byte identical.
            with rasterio.Env(TIFF_USE_OVR="YES"):
                src = rasterio.open(path, "r+")
        with src:
            if src.overviews(1):
                return False
            factors = overview_factors(src.width, src.height)
            if not factors:
                return False
            # Palette values are class indexes, so they must not be averaged.
            resampling = Resampling.nearest if render_mode == "palette" else Resampling.average
            with rasterio.Env(TIFF_USE_OVR="YES", COMPRESS_OVERVIEW="DEFLATE", BIGTIFF_OVERVIEW="IF_SAFER",
                              GDAL_TIFF_OVR_BLOCKSIZE="512"):
                src.build_overviews(factors, resampling)
        return ovr_path.exists()
    except Exception:
        logger.warning("Could not build external overviews; continuing without them", exc_info=True)
        ovr_path.unlink(missing_ok=True)
        return False
