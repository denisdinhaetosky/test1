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
    "ndvi": IndexDefinition("ndvi", "NDVI", ("red", "nir"), "(NIR − Red) / (NIR + Red)", (-1.0, 1.0)),
}
COMPUTE = {"ndvi": ndvi}
