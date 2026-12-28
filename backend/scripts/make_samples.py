"""Generate synthetic sample rasters for manual testing and acceptance.

Run inside the backend container (output lands in ./storage/samples on the host):

    docker compose run --rm backend python scripts/make_samples.py

Every tile of 512 px gets its own colour, a gradient and a dark border, so a tile
preview can be compared with the detail page by eye. Files are written one row of
tiles at a time to keep memory low.
"""

import os
import sys
import warnings
from pathlib import Path

import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.errors import NotGeoreferencedWarning
from rasterio.transform import from_origin
from rasterio.windows import Window

TILE = 512


def tile_pixels(tx: int, ty: int, width: int, height: int) -> np.ndarray:
    """RGB uint8 array (3, height, width) for application tile (tx, ty)."""
    base = np.array([(tx * 70 + 60) % 256, (ty * 90 + 60) % 256, ((tx + ty) * 50 + 80) % 256], dtype=np.float32)
    lx = (np.arange(width, dtype=np.float32) / TILE)[None, :]
    ly = (np.arange(height, dtype=np.float32) / TILE)[:, None]
    shade = 0.55 + 0.3 * lx + 0.15 * ly
    out = np.clip(base[:, None, None] * shade[None], 0, 255).astype(np.uint8)
    out[:, :3, :] = 0  # top and left borders mark the tile edge
    out[:, :, :3] = 0
    return out


def write_rgb(path: Path, width: int, height: int, overviews: list[int] | None = None, **profile) -> None:
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", NotGeoreferencedWarning)
        with rasterio.open(path, "w", driver="GTiff", width=width, height=height, count=3, dtype="uint8",
                           photometric="RGB", **profile) as dst:
            for ty in range((height + TILE - 1) // TILE):
                row_h = min(TILE, height - ty * TILE)
                row = np.concatenate(
                    [tile_pixels(tx, ty, min(TILE, width - tx * TILE), row_h)
                     for tx in range((width + TILE - 1) // TILE)],
                    axis=2,
                )
                dst.write(row, window=Window(0, ty * TILE, width, row_h))
            if overviews:
                dst.build_overviews(overviews, Resampling.average)


def write_uint16_nodata(path: Path, width: int, height: int) -> None:
    data = np.tile(np.linspace(1000, 5000, width).astype(np.uint16), (height, 1))
    data[300:700, 400:900] = 0  # NoData block
    with rasterio.open(path, "w", driver="GTiff", width=width, height=height, count=1, dtype="uint16",
                       nodata=0, crs="EPSG:32648", transform=from_origin(500000, 1500000, 10, 10)) as dst:
        dst.write(data[np.newaxis])


def main() -> None:
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(os.environ.get("STORAGE_DIR", "storage")) / "samples"
    out.mkdir(parents=True, exist_ok=True)

    write_rgb(out / "rgb_1000x700.tif", 1000, 700)
    write_rgb(out / "rgb_4096x4096.tif", 4096, 4096, tiled=True, blockxsize=256, blockysize=256, compress="deflate")
    write_rgb(out / "geotiff_rgb_2048_overviews.tif", 2048, 2048, overviews=[2, 4, 8], crs="EPSG:4326",
              transform=from_origin(103.6, 1.47, 0.0001, 0.0001), tiled=True, blockxsize=256, blockysize=256)
    write_uint16_nodata(out / "geotiff_uint16_nodata_2048x1536.tif", 2048, 1536)
    write_rgb(out / "large_rgb_6000x6000_about_100MB.tif", 6000, 6000)  # striped, no overviews, uncompressed

    (out / "corrupt.tif").write_bytes(np.random.default_rng(0).bytes(4096))
    (out / "not_a_tiff.png").write_bytes(
        bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478"
                      "9c6360f8cfc0f01f0005000201a5f645400000000049454e44ae426082")
    )
    for path in sorted(out.iterdir()):
        print(f"{path.name:45s} {path.stat().st_size / 1_000_000:8.1f} MB")


if __name__ == "__main__":
    main()
