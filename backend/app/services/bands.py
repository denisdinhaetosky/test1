"""Band information and the Red/NIR suggestion for index analysis (CR-09, spec §4.2, §6.2).

The suggestion only repeats what the file says (colour interpretation, band description, central
wavelength). It never guesses from band codes such as "B4" or from band positions: the same code means
different things on different sensors.
"""

import logging
import math
import warnings
from typing import Any

import rasterio
from rasterio.enums import ColorInterp
from rasterio.errors import NotGeoreferencedWarning

from app.services.geo import is_permanent_read_failure
from app.services.storage import Storage

logger = logging.getLogger("app")

RED_WAVELENGTH_UM = (0.62, 0.69)
NIR_WAVELENGTH_UM = (0.76, 0.90)
GREEN_WAVELENGTH_UM = (0.52, 0.60)  # CR-12: only used to pick the default R/G/B, not for the index suggestion
BLUE_WAVELENGTH_UM = (0.45, 0.52)
DESCRIPTIONS = {
    "red": ("red",), "green": ("green",), "blue": ("blue",), "nir": ("nir", "near infrared", "near-infrared"),
}
SOURCES = ("colorInterp", "description", "wavelength")
ROLES = ("red", "nir")
RGB_ROLES = ("red", "green", "blue")
COLOR_INTERP = {
    "red": ColorInterp.red, "green": ColorInterp.green, "blue": ColorInterp.blue, "nir": ColorInterp.nir,
}
WAVELENGTH_RANGES = {
    "red": RED_WAVELENGTH_UM, "green": GREEN_WAVELENGTH_UM, "blue": BLUE_WAVELENGTH_UM, "nir": NIR_WAVELENGTH_UM,
}


def _wavelength_um(src: rasterio.DatasetReader, band: int) -> float | None:
    """`CENTRAL_WAVELENGTH_UM` of the band (metadata domain `IMAGERY`, GDAL 3.10+), or None."""
    raw = src.tags(band, ns="IMAGERY").get("CENTRAL_WAVELENGTH_UM")
    try:
        value = float(raw) if raw is not None else None
    except ValueError:
        return None
    return value if value is not None and math.isfinite(value) else None


def extract_band_info(src: rasterio.DatasetReader) -> list[dict[str, Any]]:
    """One entry per band: description, colour interpretation, central wavelength, scale and offset."""
    info = []
    for index in range(src.count):
        band = index + 1
        description = src.descriptions[index]
        info.append({
            "band": band,
            "description": description if description and description.strip() else None,
            "colorInterp": src.colorinterp[index].name.lower(),
            "wavelengthUm": _wavelength_um(src, band),
            "scale": float(src.scales[index]),
            "offset": float(src.offsets[index]),
        })
    return info


def _matches(role: str, source: str, entry: dict[str, Any]) -> bool:
    if source == "colorInterp":
        return entry["colorInterp"] == COLOR_INTERP[role].name.lower()
    if source == "description":
        text = entry["description"]
        return text is not None and " ".join(text.lower().split()) in DESCRIPTIONS[role]
    low, high = WAVELENGTH_RANGES[role]
    wavelength = entry["wavelengthUm"]
    return wavelength is not None and low <= wavelength <= high


def suggest_index_bands(band_info: list[dict[str, Any]]) -> dict[str, Any]:
    """`{red, nir, source}`: each role takes the first source that names a band for it, and only if that is one band.

    A role whose first matching source names several bands is `null` (the user picks); later sources are not
    tried, because a file that says "Red" twice is not made clearer by its wavelengths.
    """
    suggestion: dict[str, Any] = {"red": None, "nir": None, "source": {"red": None, "nir": None}}
    for role in ROLES:
        for source in SOURCES:
            bands = [entry["band"] for entry in band_info if _matches(role, source, entry)]
            if not bands:
                continue
            if len(bands) == 1:
                suggestion[role] = bands[0]
                suggestion["source"][role] = source
            break
    return suggestion


def choose_rgb_bands(band_info: list[dict[str, Any]]) -> tuple[str, list[int], str] | None:
    """`(mode, [red, green, blue], source)` for a multi-band raster, or None when it has fewer than 3 colour bands.

    Spec CR-12 §4.1. The sources are tried in order (colour interpretation, band description, central wavelength,
    band order). A source is used only when it names exactly one band for each colour and the three bands differ;
    otherwise the next source is tried, and results of two sources are never mixed. Alpha bands are never a colour.
    The mode is `rgba` when the file has an alpha band, `rgb` otherwise.
    """
    colour = [entry for entry in band_info if entry["colorInterp"] != "alpha"]
    if len(colour) < 3:
        return None
    mode = "rgba" if len(colour) != len(band_info) else "rgb"
    for source in SOURCES:
        picked = []
        for role in RGB_ROLES:
            bands = [entry["band"] for entry in colour if _matches(role, source, entry)]
            if len(bands) != 1:
                break
            picked.append(bands[0])
        else:
            if len(set(picked)) == 3:
                return mode, picked, source
    return mode, [entry["band"] for entry in colour[:3]], "bandOrder"


def band_fields(src: rasterio.DatasetReader) -> dict[str, Any]:
    """The metadata fields `bandInfo` and `indexBandSuggestion` of an open raster."""
    band_info = extract_band_info(src)
    return {"bandInfo": band_info, "indexBandSuggestion": suggest_index_bands(band_info)}


def ensure_band_info(storage: Storage, metadata: dict[str, Any]) -> dict[str, Any]:
    """Fill in the band fields of a raster uploaded before CR-09; reads only the header and saves the result once.

    Handled like `ensure_map_metadata`: a file that is missing or not a TIFF is stored with no bands so it is
    not retried on every request; any other read failure is reported for this request only.
    """
    if "bandInfo" in metadata:
        return metadata
    raster_id = metadata["id"]
    original = storage.original_path(raster_id)
    permanent = True
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", NotGeoreferencedWarning)
            with rasterio.open(original) as src:
                fields = band_fields(src)
    except Exception as error:
        logger.warning("Could not read raster %s to compute band information", raster_id, exc_info=True)
        permanent = is_permanent_read_failure(original, error)
        fields = {"bandInfo": [], "indexBandSuggestion": suggest_index_bands([])}
    updated = {**metadata, **fields}
    if not permanent:
        return updated
    try:
        storage.save_metadata(raster_id, updated)
    except OSError:
        logger.warning("Could not save band information of raster %s", raster_id, exc_info=True)
    return updated
