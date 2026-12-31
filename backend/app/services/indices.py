"""Spectral indices that can be computed in a region (CR-09, spec §4.1). Only NDVI for now."""

from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class IndexDefinition:
    id: str
    name: str
    roles: tuple[str, ...]  # band roles the index needs, in the order `compute` takes them
    formula: str
    value_range: tuple[float, float]  # theoretical range; values outside it point to a wrong scale or offset
    zone_step: float  # width of one value band of the result layer (CR-10, spec §4.1)


def ndvi(red: np.ndarray, nir: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """`(NIR - Red) / (NIR + Red)` of physical values, and the mask of pixels whose denominator is zero.

    Those pixels are NaN in the result: the division is only done where the denominator is not zero.
    """
    total = nir + red
    zero = total == 0
    result = np.full(total.shape, np.nan)
    np.divide(nir - red, total, out=result, where=~zero)
    return result, zero


INDICES: dict[str, IndexDefinition] = {
    "ndvi": IndexDefinition("ndvi", "NDVI", ("red", "nir"), "(NIR − Red) / (NIR + Red)", (-1.0, 1.0), 0.1),
}
COMPUTE = {"ndvi": ndvi}


# Tolerance, in bands, for float32 values that sit on a band edge: float32(-0.2) is -0.2000000030, so
# (v + 1) / 0.1 is 7.9999999 and would fall one band low (CR-10 spec §4.1).
ZONE_TOLERANCE = 1e-5


def zone_count(index: IndexDefinition) -> int:
    low, high = index.value_range
    return round((high - low) / index.zone_step)


def zone_bounds(index: IndexDefinition, zone: int) -> tuple[float, float]:
    """`(min, max)` of a band; the last band includes its max."""
    low, _ = index.value_range
    return round(low + zone * index.zone_step, 10), round(low + (zone + 1) * index.zone_step, 10)


def zone_of(values: np.ndarray, index: IndexDefinition) -> np.ndarray:
    """Band number of each value (`uint8`, 0..count-1). The single place that cuts values into bands: the polygons and
    the value of one pixel must agree. Values outside the range go to the first or last band."""
    low, _ = index.value_range
    steps = (values.astype(np.float32).astype(np.float64) - low) / index.zone_step
    return np.clip(np.floor(steps + ZONE_TOLERANCE), 0, zone_count(index) - 1).astype(np.uint8)
