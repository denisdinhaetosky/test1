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


BLOCK_PX = 100
PIXEL_M = 10.0
NDVI_ORIGIN = (500000.0, 2300000.0)
# (red, nir) raw values per block, row by row; None for the NoData blocks written as 0.
KNOWN_BLOCKS = [
    [(1000, 3000), (2000, 2000), (3000, 2000), (1000, 9000)],
    [(0, 0), (0, 3000), (1000, 3000), (1000, 9000)],
]
SCALED_BLOCKS = [
    [(2000, 4000), (3000, 3000), (4000, 3000), (1500, 5500)],
    [(0, 0), (0, 4000), (2000, 4000), (1500, 5500)],
]


def write_4band(path: Path, blocks: list[list[tuple[int, int]]], names: bool = True,
                scale: float | None = None, offset: float | None = None) -> None:
    height, width = len(blocks) * BLOCK_PX, len(blocks[0]) * BLOCK_PX
    red = np.zeros((height, width), dtype=np.uint16)
    nir = np.zeros_like(red)
    for row, line in enumerate(blocks):
        for col, (r, n) in enumerate(line):
            window = (slice(row * BLOCK_PX, (row + 1) * BLOCK_PX), slice(col * BLOCK_PX, (col + 1) * BLOCK_PX))
            red[window], nir[window] = r, n
    other = np.full_like(red, 500)
    with rasterio.open(path, "w", driver="GTiff", width=width, height=height, count=4, dtype="uint16", nodata=0,
                       crs="EPSG:32648", transform=from_origin(*NDVI_ORIGIN, PIXEL_M, PIXEL_M)) as dst:
        for number, data in enumerate([other, other, red, nir], start=1):
            dst.write(data, number)
            if names:
                dst.set_band_description(number, ["Blue", "Green", "Red", "NIR"][number - 1])
        if scale is not None:
            dst.scales = [scale] * 4
            dst.offsets = [offset] * 4


def write_4band_gradient(path: Path) -> None:
    """400 x 200 pixels (same place as geotiff_4band_ndvi_known.tif) whose NDVI rises smoothly from -0.3 (top left) to
    0.9 (bottom right): many 0.1 value bands inside one region (CR-10). Red is 1000; a 40 x 40 pixel patch at columns
    150-189, rows 80-119 is NoData (red = NIR = 0). NDVI = -0.3 + 1.2 * (0.7 * col / 399 + 0.3 * row / 199)."""
    height, width = 2 * BLOCK_PX, 4 * BLOCK_PX
    cols, rows = np.meshgrid(np.arange(width), np.arange(height))
    ndvi = -0.3 + 1.2 * (0.7 * cols / (width - 1) + 0.3 * rows / (height - 1))
    red = np.full((height, width), 1000, dtype=np.uint16)
    nir = np.round(1000 * (1 + ndvi) / (1 - ndvi)).astype(np.uint16)
    red[80:120, 150:190] = 0
    nir[80:120, 150:190] = 0
    other = np.full_like(red, 500)
    with rasterio.open(path, "w", driver="GTiff", width=width, height=height, count=4, dtype="uint16", nodata=0,
                       crs="EPSG:32648", transform=from_origin(*NDVI_ORIGIN, PIXEL_M, PIXEL_M)) as dst:
        for number, data in enumerate([other, other, red, nir], start=1):
            dst.write(data, number)
            dst.set_band_description(number, ["Blue", "Green", "Red", "NIR"][number - 1])


def write_region_vector(out: Path) -> None:
    """Polygons over the blocks of the CR-09 rasters (WGS84), for picking a feature by fid.

    Source `id` values are kept by the backend as `sourceId`; the permanent `fid` (0, 1, 2 ... in file
    order) is assigned on upload. Expected NDVI over geotiff_4band_ndvi_known.tif (also over _scaled.tif):
    * fid 0 (id 1, "Khối A"): block A, mean 0.5, 10 000 pixels
    * fid 1 (id 1 again, "Khối B và C"): blocks B and C, duplicate id, mean -0.1, 20 000 pixels
    * fid 2 (id "vung-d", "Khối D"): block D, mean 0.8
    * fid 3 (no id, "Khối G có lỗ"): block G with a hole inside, mean 0.5, 7 500 pixels (hole excluded)
    * fid 4 (id 7, "A và H"): MultiPolygon of blocks A and H, mean 0.65, 20 000 pixels
    * fid 5 (id 8, no name): strip over the lower half of block D and the upper half of block H, mean 0.8
    * fid 6 (id 9, "Khối E (NoData)"): block E, every pixel is NoData: NO_VALID_PIXELS (422)
    """
    import json

    from pyproj import Transformer

    to_wgs84 = Transformer.from_crs("EPSG:32648", "EPSG:4326", always_xy=True)
    side = BLOCK_PX * PIXEL_M

    def rect(c0: float, r0: float, c1: float, r1: float) -> list[list[float]]:
        """Closed ring from block coordinates (column, row), row growing downwards."""
        x0, x1 = NDVI_ORIGIN[0] + c0 * side, NDVI_ORIGIN[0] + c1 * side
        y0, y1 = NDVI_ORIGIN[1] - r1 * side, NDVI_ORIGIN[1] - r0 * side
        return [list(to_wgs84.transform(x, y)) for x, y in [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]]

    def feature(props: dict, geometry: dict, **ident) -> dict:
        return {"type": "Feature", **ident, "properties": props, "geometry": geometry}

    inset = 0.25
    data = _fc(
        feature({"name": "Khối A"}, {"type": "Polygon", "coordinates": [rect(0, 0, 1, 1)]}, id=1),
        feature({"name": "Khối B và C"}, {"type": "Polygon", "coordinates": [rect(1, 0, 3, 1)]}, id=1),
        feature({"name": "Khối D"}, {"type": "Polygon", "coordinates": [rect(3, 0, 4, 1)]}, id="vung-d"),
        feature({"name": "Khối G có lỗ"}, {"type": "Polygon", "coordinates": [
            rect(2, 1, 3, 2), rect(2 + inset, 1 + inset, 3 - inset, 2 - inset)[::-1]]}),
        feature({"name": "A và H"}, {"type": "MultiPolygon", "coordinates": [
            [rect(0, 0, 1, 1)], [rect(3, 1, 4, 2)]]}, id=7),
        feature({}, {"type": "Polygon", "coordinates": [rect(3, 0.5, 4, 1.5)]}, id=8),
        feature({"name": "Khối E (NoData)"}, {"type": "Polygon", "coordinates": [rect(0, 1, 1, 2)]}, id=9),
    )
    (out / "vector_fields_polygons.geojson").write_text(json.dumps(data), encoding="utf-8")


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

    write_4band(out / "geotiff_4band_ndvi_known.tif", KNOWN_BLOCKS)
    write_4band(out / "geotiff_4band_scaled.tif", SCALED_BLOCKS, scale=0.0001, offset=-0.1)
    write_4band(out / "geotiff_4band_no_names.tif", KNOWN_BLOCKS, names=False)
    write_4band_gradient(out / "geotiff_4band_ndvi_gradient.tif")
    write_region_vector(out)

    (out / "corrupt.tif").write_bytes(np.random.default_rng(0).bytes(4096))
    (out / "not_a_tiff.png").write_bytes(
        bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478"
                      "9c6360f8cfc0f01f0005000201a5f645400000000049454e44ae426082")
    )
    for path in sorted(out.iterdir()):
        print(f"{path.name:45s} {path.stat().st_size / 1_000_000:8.1f} MB")


if __name__ == "__main__":
    main()
