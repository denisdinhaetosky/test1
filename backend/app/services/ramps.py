"""Color ramps for the "Color ramp" render mode (CR-07, spec §4.3).

Each ramp is a list of ``(position, "#rrggbb")`` stops with positions from 0 (data minimum) to 1 (data maximum).
``ramp_lut`` interpolates linearly between the stops into a 256-entry table; the frontend draws its preview strip from
the same stops (``GET /api/render/ramps``), so the two never drift apart. No plotting library is used.

Sources and licences (also listed in the README):
- viridis, inferno: matplotlib colormaps (CC0), sampled at 10 evenly spaced points.
- terrain: matplotlib ``terrain`` (matplotlib licence), the six control points of its definition.
- spectral, rdylgn: ColorBrewer 11-class diverging schemes (Apache 2.0). Order: minimum first, so Spectral runs
  from red (minimum) to blue (maximum) and RdYlGn from red to green.
"""

from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class Ramp:
    id: str
    name: str
    stops: tuple[tuple[float, str], ...]


def _even(colors: list[str]) -> tuple[tuple[float, str], ...]:
    last = len(colors) - 1
    return tuple((i / last, color) for i, color in enumerate(colors))


# The first entry is the default of the Color ramp mode.
RAMPS: tuple[Ramp, ...] = (
    Ramp("viridis", "Viridis", _even([
        "#440154", "#482878", "#3e4a89", "#31688e", "#26828e", "#1f9e89", "#35b779", "#6dcd59", "#b4de2c", "#fde725",
    ])),
    Ramp("inferno", "Inferno", _even([
        "#000004", "#1b0c42", "#4b0c6b", "#781c6d", "#a52c60", "#cf4446", "#ed6925", "#fb9a06", "#f7d03c", "#fcffa4",
    ])),
    Ramp("terrain", "Terrain", (
        (0.0, "#333399"), (0.15, "#0099ff"), (0.25, "#00cc66"), (0.5, "#ffff99"), (0.75, "#805c54"), (1.0, "#ffffff"),
    )),
    Ramp("spectral", "Spectral", _even([
        "#9e0142", "#d53e4f", "#f46d43", "#fdae61", "#fee08b", "#ffffbf",
        "#e6f598", "#abdda4", "#66c2a5", "#3288bd", "#5e4fa2",
    ])),
    Ramp("rdylgn", "RdYlGn", _even([
        "#a50026", "#d73027", "#f46d43", "#fdae61", "#fee08b", "#ffffbf",
        "#d9ef8b", "#a6d96a", "#66bd63", "#1a9850", "#006837",
    ])),
)
DEFAULT_RAMP_ID = RAMPS[0].id
_BY_ID = {ramp.id: ramp for ramp in RAMPS}


def ramp_ids() -> list[str]:
    return [ramp.id for ramp in RAMPS]


def is_ramp_id(ramp_id: str) -> bool:
    return ramp_id in _BY_ID


def ramps_payload() -> dict[str, list[dict[str, object]]]:
    """Body of ``GET /api/render/ramps``."""
    return {
        "items": [
            {"id": r.id, "name": r.name, "stops": [[position, color] for position, color in r.stops]} for r in RAMPS
        ]
    }


def _rgb(color: str) -> tuple[int, int, int]:
    return int(color[1:3], 16), int(color[3:5], 16), int(color[5:7], 16)


def ramp_lut(ramp_id: str) -> np.ndarray:
    """256 x 3 uint8 table: row 0 is the first stop, row 255 the last, linear in between."""
    ramp = _BY_ID[ramp_id]
    positions = np.array([position for position, _ in ramp.stops])
    colors = np.array([_rgb(color) for _, color in ramp.stops], dtype=np.float64)
    grid = np.linspace(0.0, 1.0, 256)
    channels = [np.interp(grid, positions, colors[:, c]) for c in range(3)]
    return np.rint(np.stack(channels, axis=1)).astype(np.uint8)
