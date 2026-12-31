"""CR-10 / BE-16: the region cut into polygons by value band."""

import json
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient
from rasterio.transform import from_origin

from app.services.indices import INDICES, zone_bounds, zone_of
from tests.test_analysis import (  # noqa: F401  (fixtures used by name)
    A, B, BANDS, BLOCK, C, D, E, G, H, ORIGIN, PIXEL, TO_WGS84, analyse, block_polygon, block_rect,
    geotiff_4band_ndvi_known_tif, ok, raster_id, utm_polygon, write_raster,
)
from tests.test_api_rasters import assert_error, upload

NDVI = INDICES["ndvi"]


def zones_of(body: dict) -> dict[int, dict]:
    """`{zone: feature}` of the response."""
    collection = body["zones"]["geojson"]
    assert collection["type"] == "FeatureCollection"
    return {feature["properties"]["zone"]: feature for feature in collection["features"]}


def positions(geometry: dict):
    def walk(node):
        if node and isinstance(node[0], (int, float)):
            yield node
        else:
            for child in node:
                yield from walk(child)

    return list(walk(geometry["coordinates"]))


def ring_counts(feature: dict) -> list[int]:
    """Number of rings of each polygon of a MultiPolygon feature."""
    return [len(polygon) for polygon in feature["geometry"]["coordinates"]]


# TC-BE16-03 (unit part)
def test_zone_of_puts_float32_edge_values_in_the_band_above() -> None:
    values = np.array([-0.2, 0.7, -0.6, 0.5, 0.0, 0.3, 1.0, 1.5, -2.0, -1.0], dtype=np.float32)
    assert zone_of(values, NDVI).tolist() == [8, 17, 4, 15, 10, 13, 19, 19, 0, 0]
    assert zone_of(values.astype(np.float64), NDVI).tolist() == [8, 17, 4, 15, 10, 13, 19, 19, 0, 0]


def test_zone_bounds_are_clean_numbers() -> None:
    assert zone_bounds(NDVI, 0) == (-1.0, -0.9)
    assert zone_bounds(NDVI, 8) == (-0.2, -0.1)
    assert zone_bounds(NDVI, 15) == (0.5, 0.6)
    assert zone_bounds(NDVI, 19) == (0.9, 1.0)


def test_zones_member_shape(client: TestClient, raster_id: str) -> None:
    body = ok(client, raster_id, block_polygon(A))
    zones = body["zones"]
    assert zones.keys() == {"min", "max", "step", "decimation", "estimated", "geojson"}
    assert (zones["min"], zones["max"], zones["step"]) == (-1, 1, 0.1)
    assert zones["decimation"] == 1 and zones["estimated"] is False
    assert json.dumps(body, allow_nan=False)


# TC-BE16-01
@pytest.mark.parametrize("block, zone", [(A, 15), (B, 10), (C, 8), (D, 18), (G, 15), (H, 18)])
def test_one_block_is_one_zone(client: TestClient, raster_id: str, block: tuple[int, int], zone: int) -> None:
    body = ok(client, raster_id, block_polygon(block))
    zones = zones_of(body)
    assert list(zones) == [zone]
    feature = zones[zone]
    assert feature["id"] == zone and feature["geometry"]["type"] == "MultiPolygon"
    low, high = zone_bounds(NDVI, zone)
    assert feature["properties"] == {"zone": zone, "min": low, "max": high, "mid": pytest.approx((low + high) / 2), "pixels": 400}
    assert ring_counts(feature) == [1]


def test_zones_of_several_blocks_are_sorted_and_count_every_valid_pixel(client: TestClient, raster_id: str) -> None:
    body = ok(client, raster_id, block_polygon(A, D))
    zones = zones_of(body)
    assert list(zones) == [8, 10, 15, 18]  # C, B, A, D
    assert [zones[z]["properties"]["pixels"] for z in zones] == [400] * 4
    assert sum(f["properties"]["pixels"] for f in zones.values()) == body["pixels"]["valid"] == 1600
    assert [f["id"] for f in body["zones"]["geojson"]["features"]] == [8, 10, 15, 18]


def test_nodata_pixels_get_no_polygon(client: TestClient, raster_id: str) -> None:
    body = ok(client, raster_id, block_polygon(A, (0, 1)))  # A above E (NoData)
    zones = zones_of(body)
    assert list(zones) == [15] and zones[15]["properties"]["pixels"] == 400
    assert body["pixels"]["valid"] == 400 and body["pixels"]["nodata"] == 400
    all_nodata = analyse(client, raster_id, block_polygon(E))
    assert_error(all_nodata, 422, "NO_VALID_PIXELS")
    assert "zones" not in all_nodata.text


# TC-BE16-02
def test_polygons_sit_where_the_pixels_are(client: TestClient, raster_id: str) -> None:
    x0, x1, y0, y1 = block_rect(B)
    feature = zones_of(ok(client, raster_id, block_polygon(B)))[10]
    lons = [p[0] for p in positions(feature["geometry"])]
    lats = [p[1] for p in positions(feature["geometry"])]
    west, south = TO_WGS84.transform(x0, y0)
    east, north = TO_WGS84.transform(x1, y1)
    assert (min(lons), min(lats)) == pytest.approx((west, south), abs=2e-6)
    assert (max(lons), max(lats)) == pytest.approx((east, north), abs=2e-6)
    assert all(len(str(abs(v)).split(".")[1]) <= 7 for p in positions(feature["geometry"]) for v in p)


def test_a_hole_of_the_region_is_a_hole_of_the_polygon(client: TestClient, raster_id: str) -> None:
    x0, x1, y0, y1 = block_rect(A)
    hole = (x0 + 50, x0 + 150, y0 + 50, y0 + 150)
    body = ok(client, raster_id, utm_polygon(x0, x1, y0, y1, holes=[hole]))
    feature = zones_of(body)[15]
    assert feature["properties"]["pixels"] == 300
    assert ring_counts(feature) == [2]  # outer ring and the hole


def test_two_separate_parts_of_a_band_are_one_multipolygon(client: TestClient, raster_id: str) -> None:
    region = {"type": "MultiPolygon", "coordinates": [block_polygon(A)["coordinates"], block_polygon(G)["coordinates"]]}
    body = ok(client, raster_id, region)
    feature = zones_of(body)[15]
    assert feature["properties"]["pixels"] == 800 and ring_counts(feature) == [1, 1]


def test_adjacent_pixels_of_a_band_are_joined(client: TestClient, raster_id: str) -> None:
    body = ok(client, raster_id, block_polygon(D, H))  # D above H: both 0.8
    feature = zones_of(body)[18]
    assert feature["properties"]["pixels"] == 800 and ring_counts(feature) == [1]


# TC-BE16-03: values on the edge of a band, written as float data
def edge_raster(tmp_path: Path) -> tuple[Path, list[float]]:
    expected = [0.5, -0.2, 0.7, -0.6, 1.0, 0.0]
    pairs = [(1000, 3000), (3000, 2000), (3000, 17000), (4000, 1000), (0, 1000), (1000, 1000)]
    red = np.zeros((4, 4 * len(pairs)))
    nir = np.zeros_like(red)
    for number, (r, n) in enumerate(pairs):
        red[:, number * 4:(number + 1) * 4], nir[:, number * 4:(number + 1) * 4] = r, n
    return write_raster(tmp_path / "edges.tif", [red, red, red, nir], "float32"), expected


def test_values_on_a_band_edge_go_to_the_band_above(client: TestClient, tmp_path: Path) -> None:
    path, expected = edge_raster(tmp_path)
    raster = upload(client, path).json()["id"]
    zone_for = {0.5: 15, -0.2: 8, 0.7: 17, -0.6: 4, 1.0: 19, 0.0: 10}
    for number, value in enumerate(expected):
        x0 = ORIGIN[0] + number * 4 * PIXEL
        body = ok(client, raster, utm_polygon(x0, x0 + 4 * PIXEL, ORIGIN[1] - 4 * PIXEL, ORIGIN[1]))
        assert body["stats"]["mean"] == pytest.approx(value, abs=1e-6)
        assert list(zones_of(body)) == [zone_for[value]], value


def test_values_outside_the_range_go_to_the_first_and_last_band(client: TestClient, raster_id: str) -> None:
    region = block_polygon(A)
    low = ok(client, raster_id, region, scaling={"red": {"scale": 1, "offset": -5000}, "nir": {"scale": 1, "offset": 0}})
    assert low["outOfRange"] == 400 and list(zones_of(low)) == [0]  # NDVI = -7
    high = ok(client, raster_id, region, scaling={"red": {"scale": 1, "offset": 0}, "nir": {"scale": 1, "offset": -5000}})
    assert high["outOfRange"] == 400 and list(zones_of(high)) == [19]  # NDVI = 3


# the gradient sample (as scripts/make_samples.py writes it): many bands in one region, a NoData patch
GRADIENT_COLS, GRADIENT_ROWS = 400, 200
@pytest.fixture
def gradient_id(client: TestClient, tmp_path: Path) -> str:
    height, width = GRADIENT_ROWS, GRADIENT_COLS
    cols, rows = np.meshgrid(np.arange(width), np.arange(height))
    ndvi = -0.3 + 1.2 * (0.7 * cols / (width - 1) + 0.3 * rows / (height - 1))
    red = np.full((height, width), 1000.0)
    nir = np.round(1000 * (1 + ndvi) / (1 - ndvi))
    red[80:120, 150:190] = nir[80:120, 150:190] = 0
    path = write_raster(tmp_path / "gradient.tif", [red, red, red, nir], "uint16", nodata=0)
    return upload(client, path).json()["id"]


def whole_gradient(client: TestClient, raster: str, **extra) -> dict:
    whole = (ORIGIN[0], ORIGIN[0] + GRADIENT_COLS * PIXEL, ORIGIN[1] - GRADIENT_ROWS * PIXEL, ORIGIN[1])
    return ok(client, raster, utm_polygon(*whole), **extra)


def test_a_gradient_gives_many_bands_and_leaves_the_nodata_patch_out(client: TestClient, gradient_id: str) -> None:
    body = whole_gradient(client, gradient_id)
    zones = zones_of(body)
    assert list(zones) == list(range(min(zones), max(zones) + 1)) and len(zones) >= 10
    assert sum(f["properties"]["pixels"] for f in zones.values()) == body["pixels"]["valid"] == 80000 - 1600
    assert body["pixels"]["nodata"] == 1600


# TC-BE16-04
def test_a_coarser_grid_when_there_are_too_many_pixels(client: TestClient, gradient_id: str, monkeypatch: pytest.MonkeyPatch) -> None:
    exact = whole_gradient(client, gradient_id)
    monkeypatch.setenv("MAX_ZONE_PIXELS", "20000")
    coarse = whole_gradient(client, gradient_id)
    assert coarse["zones"]["decimation"] == 2 and coarse["zones"]["estimated"] is True  # 80000 px -> every 2nd
    assert sum(f["properties"]["pixels"] for f in zones_of(coarse).values()) < coarse["pixels"]["valid"]
    for key in ("pixels", "stats", "histogram", "classes", "resolution", "region", "outOfRange"):
        assert coarse[key] == exact[key], key  # CR-09 figures do not depend on the zone grid


def test_a_coarser_grid_when_there_are_too_many_vertices(client: TestClient, gradient_id: str, monkeypatch: pytest.MonkeyPatch) -> None:
    exact = whole_gradient(client, gradient_id)
    count = lambda body: sum(len(p) for f in zones_of(body).values() for polygon in f["geometry"]["coordinates"] for p in polygon)  # noqa: E731
    monkeypatch.setenv("MAX_ZONE_VERTICES", str(count(exact) // 3))
    coarse = whole_gradient(client, gradient_id)
    assert coarse["zones"]["decimation"] >= 2 and coarse["zones"]["estimated"] is True
    assert count(coarse) <= count(exact) // 3
    assert coarse["stats"] == exact["stats"] and coarse["pixels"] == exact["pixels"]


def test_zone_decimation_is_relative_to_the_file(client: TestClient, gradient_id: str, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MAX_ANALYSIS_PIXELS", "20000")  # the read is already every 2nd pixel
    body = whole_gradient(client, gradient_id)
    assert body["resolution"]["decimation"] == 2 and body["zones"]["decimation"] == 2
    monkeypatch.setenv("MAX_ZONE_PIXELS", "5000")
    assert whole_gradient(client, gradient_id)["zones"]["decimation"] == 4


def test_the_smallest_possible_grid_still_answers(client: TestClient, raster_id: str, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MAX_ZONE_PIXELS", "1")
    monkeypatch.setenv("MAX_ZONE_VERTICES", "1")
    body = ok(client, raster_id, block_polygon(A))
    assert body["zones"]["estimated"] is True and body["stats"]["mean"] == pytest.approx(0.5, abs=1e-6)


def test_the_vertex_estimate_is_never_below_the_real_count() -> None:
    from app.services.zones import NO_ZONE, _polygons, _vertex_count, _vertex_estimate
    from rasterio.transform import Affine

    rectangle = np.full((6, 9), NO_ZONE, dtype=np.uint8)
    rectangle[1:5, 2:8] = 3
    assert _vertex_count(_polygons(rectangle, Affine.identity())) == 5 <= _vertex_estimate(rectangle) <= 8  # closed ring; corners count both sides
    rng = np.random.default_rng(7)
    for levels in (2, 3, 20):
        grid = rng.integers(0, levels, (30, 40)).astype(np.uint8)
        grid[rng.random(grid.shape) < 0.2] = NO_ZONE
        real = _vertex_count(_polygons(grid, Affine.identity()))
        assert real <= _vertex_estimate(grid) <= 2 * real, levels
