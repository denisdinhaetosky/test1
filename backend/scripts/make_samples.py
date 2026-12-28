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


def _fc(*features: dict, **extra) -> dict:
    return {"type": "FeatureCollection", **extra, "features": list(features)}


def _feature(geometry: dict | None, **props) -> dict:
    return {"type": "Feature", "properties": props, "geometry": geometry}


def write_vector_samples(out: Path) -> None:
    """GeoJSON samples. Valid ones sit on top of the georeferenced sample rasters
    (Singapore, Cambodia, Hanoi); the others must be rejected by the vector service."""
    import json

    def dump(name: str, data: dict) -> None:
        (out / name).write_text(json.dumps(data), encoding="utf-8")

    mixed = _fc(
        # Singapore (geotiff_rgb_2048_overviews.tif, EPSG:4326)
        _feature({"type": "Point", "coordinates": [103.7, 1.37]}, name="point"),
        _feature({"type": "MultiPoint", "coordinates": [[103.62, 1.45], [103.78, 1.45]]}, name="multipoint"),
        _feature({"type": "LineString", "coordinates": [[103.6, 1.36], [103.7, 1.4], [103.8, 1.36]]}, name="line"),
        _feature({"type": "MultiLineString", "coordinates": [[[103.62, 1.38], [103.7, 1.43]],
                                                              [[103.7, 1.43], [103.78, 1.38]]]}, name="multiline"),
        _feature({"type": "Polygon", "coordinates": [
            [[103.64, 1.40], [103.76, 1.40], [103.76, 1.46], [103.64, 1.46], [103.64, 1.40]],
            [[103.68, 1.42], [103.72, 1.42], [103.72, 1.44], [103.68, 1.44], [103.68, 1.42]],  # hole
        ]}, name="polygon with hole"),
        # Cambodia (geotiff_uint16_nodata_2048x1536.tif, EPSG:32648)
        _feature({"type": "MultiPolygon", "coordinates": [
            [[[104.99, 13.45], [105.05, 13.45], [105.05, 13.50], [104.99, 13.50], [104.99, 13.45]]],
            [[[105.08, 13.50], [105.15, 13.50], [105.15, 13.54], [105.08, 13.54], [105.08, 13.50]]],
        ]}, name="multipolygon"),
        # Hanoi (geotiff_rgb_3857_1024.tif, EPSG:3857)
        _feature({"type": "Polygon", "coordinates": [
            [[105.60, 21.10], [105.80, 21.10], [105.80, 21.30], [105.60, 21.30], [105.60, 21.10]]]}, name="hanoi"),
        _feature(None, name="null geometry"),
    )
    dump("vector_mixed.geojson", mixed)

    dump("vector_polygon_legacy_crs84.geojson", _fc(
        _feature({"type": "Polygon", "coordinates": [
            [[103.55, 1.30], [103.85, 1.30], [103.85, 1.50], [103.55, 1.50], [103.55, 1.30]]]}, name="around singapore"),
        crs={"type": "name", "properties": {"name": "urn:ogc:def:crs:OGC:1.3:CRS84"}},
    ))

    # Rejected samples.
    (out / "vector_invalid_json.geojson").write_text(json.dumps(mixed)[:400], encoding="utf-8")  # cut mid-way
    dump("vector_epsg3857_crs.geojson", _fc(
        _feature({"type": "Point", "coordinates": [11_760_000, 2_420_000]}, name="metres"),
        crs={"type": "name", "properties": {"name": "urn:ogc:def:crs:EPSG::3857"}},
    ))
    dump("vector_utm_no_crs.geojson", _fc(
        _feature({"type": "Point", "coordinates": [500000, 1500000]}, name="utm without crs"),
    ))
    dump("vector_geometry_collection.geojson", _fc(
        _feature({"type": "GeometryCollection", "geometries": [
            {"type": "Point", "coordinates": [103.7, 1.4]},
            {"type": "LineString", "coordinates": [[103.6, 1.4], [103.8, 1.4]]},
        ]}, name="collection"),
    ))
    dump("vector_empty.geojson", _fc())


def main() -> None:
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(os.environ.get("STORAGE_DIR", "storage")) / "samples"
    out.mkdir(parents=True, exist_ok=True)

    write_rgb(out / "rgb_1000x700.tif", 1000, 700)
    write_rgb(out / "rgb_4096x4096.tif", 4096, 4096, tiled=True, blockxsize=256, blockysize=256, compress="deflate")
    write_rgb(out / "geotiff_rgb_2048_overviews.tif", 2048, 2048, overviews=[2, 4, 8], crs="EPSG:4326",
              transform=from_origin(103.6, 1.47, 0.0001, 0.0001), tiled=True, blockxsize=256, blockysize=256)
    # Web Mercator metres, around Hanoi (about 105.64 E, 21.23 N); 1024 px * 20 m = 20.48 km square.
    write_rgb(out / "geotiff_rgb_3857_1024.tif", 1024, 1024, crs="EPSG:3857",
              transform=from_origin(11_760_000, 2_420_000, 20, 20), tiled=True, blockxsize=256, blockysize=256)
    write_uint16_nodata(out / "geotiff_uint16_nodata_2048x1536.tif", 2048, 1536)
    write_rgb(out / "large_rgb_6000x6000_about_100MB.tif", 6000, 6000)  # striped, no overviews, uncompressed

    write_vector_samples(out)

    (out / "corrupt.tif").write_bytes(np.random.default_rng(0).bytes(4096))
    (out / "not_a_tiff.png").write_bytes(
        bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478"
                      "9c6360f8cfc0f01f0005000201a5f645400000000049454e44ae426082")
    )
    for path in sorted(out.iterdir()):
        print(f"{path.name:45s} {path.stat().st_size / 1_000_000:8.1f} MB")


if __name__ == "__main__":
    main()
