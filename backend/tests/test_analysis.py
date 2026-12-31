"""CR-09 / BE-13: NDVI statistics in a region, computed from the values of the original file."""

import json
import math
import threading
import warnings
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import pytest
import rasterio
from affine import Affine
from fastapi.testclient import TestClient
from pyproj import Geod, Transformer
from rasterio.transform import from_origin

from app.config import Settings
from tests.test_api_rasters import assert_error, upload
from tests.test_vector import collection, feature, post
from tests.test_vector_feature_ids import make_old_dataset

PIXEL = 10.0
BLOCK = 20  # pixels per block side; 4 x 2 blocks
ORIGIN = (500000.0, 2300000.0)  # EPSG:32648 (UTM 48N): lon 105 at x = 500000
TO_WGS84 = Transformer.from_crs("EPSG:32648", "EPSG:4326", always_xy=True)
GEOD = Geod(ellps="WGS84")

# (red, nir) of each block, row by row. NDVI: A 0.5, B 0, C -0.2, D 0.8 / E nodata, F nodata (red only), G 0.5, H 0.8
BLOCKS = [
    [(1000, 3000), (2000, 2000), (3000, 2000), (1000, 9000)],
    [(0, 0), (0, 3000), (1000, 3000), (1000, 9000)],
]
A, B, C, D = (0, 0), (1, 0), (2, 0), (3, 0)
E, F, G, H = (0, 1), (1, 1), (2, 1), (3, 1)
NDVI = {A: 0.5, B: 0.0, C: -0.2, D: 0.8, G: 0.5, H: 0.8}
NAMES = ["Blue", "Green", "Red", "NIR"]


def block_arrays() -> tuple[np.ndarray, np.ndarray]:
    red = np.zeros((2 * BLOCK, 4 * BLOCK))
    nir = np.zeros_like(red)
    for row, line in enumerate(BLOCKS):
        for col, (r, n) in enumerate(line):
            red[row * BLOCK:(row + 1) * BLOCK, col * BLOCK:(col + 1) * BLOCK] = r
            nir[row * BLOCK:(row + 1) * BLOCK, col * BLOCK:(col + 1) * BLOCK] = n
    return red, nir


def write_raster(path: Path, bands: list[np.ndarray], dtype: str, crs: str = "EPSG:32648", transform=None,
                 scales=None, offsets=None, nodata=None, names=NAMES) -> Path:
    profile = {"driver": "GTiff", "width": bands[0].shape[1], "height": bands[0].shape[0], "count": len(bands),
               "dtype": dtype, "crs": crs, "transform": transform or from_origin(*ORIGIN, PIXEL, PIXEL), "nodata": nodata}
    with rasterio.open(path, "w", **profile) as dst:
        for number, data in enumerate(bands, start=1):
            dst.write(data.astype(dtype), number)
            if names:
                dst.set_band_description(number, names[number - 1])
        if scales:
            dst.scales = scales
        if offsets:
            dst.offsets = offsets
    return path


@pytest.fixture(scope="session")
def geotiff_4band_ndvi_known_tif(tmp_path_factory: pytest.TempPathFactory) -> Path:
    red, nir = block_arrays()
    other = np.full_like(red, 500)
    path = tmp_path_factory.mktemp("analysis") / "geotiff_4band_ndvi_known.tif"
    return write_raster(path, [other, other, red, nir], "uint16", nodata=0)


@pytest.fixture
def raster_id(client: TestClient, geotiff_4band_ndvi_known_tif: Path) -> str:
    return upload(client, geotiff_4band_ndvi_known_tif).json()["id"]


def utm_polygon(x0: float, x1: float, y0: float, y1: float, holes: list | None = None) -> dict:
    """A WGS84 Polygon of a rectangle given in EPSG:32648 metres."""
    def ring(a, b, c, d):
        corners = [(a, c), (b, c), (b, d), (a, d), (a, c)]
        return [list(TO_WGS84.transform(x, y)) for x, y in corners]

    rings = [ring(x0, x1, y0, y1)] + [ring(*hole) for hole in holes or []]
    return {"type": "Polygon", "coordinates": rings}


def block_rect(block: tuple[int, int], last: tuple[int, int] | None = None) -> tuple[float, float, float, float]:
    """`(x0, x1, y0, y1)` of a block, or of all blocks from `block` to `last`."""
    last = last or block
    side = BLOCK * PIXEL
    return (ORIGIN[0] + side * block[0], ORIGIN[0] + side * (last[0] + 1),
            ORIGIN[1] - side * (last[1] + 1), ORIGIN[1] - side * block[1])


def block_polygon(block, last=None) -> dict:
    return utm_polygon(*block_rect(block, last))


def analyse(client: TestClient, raster: str, region: dict, **extra):
    body = {"index": "ndvi", "bands": {"red": 3, "nir": 4}, "region": {"type": "geometry", "geometry": region}, **extra}
    return client.post(f"/api/rasters/{raster}/analysis/index", json=body)


def ok(client: TestClient, raster: str, region: dict, **extra) -> dict:
    response = analyse(client, raster, region, **extra)
    assert response.status_code == 200, response.text
    return response.json()


# TC-BE13-01
@pytest.mark.parametrize("block", [A, B, C, D, G, H])
def test_ndvi_of_each_block(client: TestClient, raster_id: str, block: tuple[int, int]) -> None:
    body = ok(client, raster_id, block_polygon(block))
    stats = body["stats"]
    assert stats["mean"] == pytest.approx(NDVI[block], abs=1e-6)
    assert stats["min"] == pytest.approx(NDVI[block], abs=1e-6) and stats["max"] == pytest.approx(NDVI[block], abs=1e-6)
    assert stats["std"] == pytest.approx(0, abs=1e-6)
    assert stats["median"] == pytest.approx(NDVI[block], abs=1e-6)
    assert body["pixels"] == {"inRegion": 400, "valid": 400, "nodata": 0, "zeroDenominator": 0}
    assert body["outOfRange"] == 0


def test_response_shape(client: TestClient, raster_id: str) -> None:
    body = ok(client, raster_id, block_polygon(A, D))
    assert body["index"] == "ndvi" and body["rasterId"] == raster_id and body["bands"] == {"red": 3, "nir": 4}
    assert body["scaling"] == {"red": {"scale": 1.0, "offset": 0.0, "source": "file"},
                               "nir": {"scale": 1.0, "offset": 0.0, "source": "file"}}
    assert body["region"].keys() == {"type", "geometry", "regionAreaM2", "validAreaM2", "coverage"}
    assert body["resolution"] == {"pixelSizeX": 10.0, "pixelSizeY": 10.0, "unit": "metre", "decimation": 1, "estimated": False}
    histogram = body["histogram"]
    assert histogram["min"] == -1 and histogram["max"] == 1 and len(histogram["counts"]) == 100
    assert sum(histogram["counts"]) == body["pixels"]["valid"]
    assert sum(c["count"] for c in body["classes"]) == body["pixels"]["valid"]
    assert sum(c["percent"] for c in body["classes"]) == pytest.approx(100)
    assert [c["id"] for c in body["classes"]] == ["water", "bare", "sparse", "dense"]
    assert json.dumps(body, allow_nan=False)  # every number is finite


# TC-BE13-02
def test_region_over_several_blocks_is_weighted_by_pixels(client: TestClient, raster_id: str) -> None:
    whole_row = ok(client, raster_id, block_polygon(A, D))
    assert whole_row["stats"]["mean"] == pytest.approx((0.5 + 0.0 - 0.2 + 0.8) / 4, abs=1e-6)
    assert whole_row["stats"]["min"] == pytest.approx(-0.2) and whole_row["stats"]["max"] == pytest.approx(0.8)
    assert whole_row["pixels"]["valid"] == 1600
    # all of A and 10 of the 20 columns of B: 400 pixels of 0.5 and 200 of 0.0
    x0, _, y0, y1 = block_rect(A)
    partial = ok(client, raster_id, utm_polygon(x0, x0 + 300, y0, y1))
    assert partial["pixels"]["inRegion"] == 600
    assert partial["stats"]["mean"] == pytest.approx(0.5 * 400 / 600, abs=1e-6)
    assert partial["stats"]["median"] == pytest.approx(0.5) and partial["stats"]["p10"] == pytest.approx(0.0, abs=1e-6)


def test_percentiles_and_classes(client: TestClient, raster_id: str) -> None:
    body = ok(client, raster_id, block_polygon(A, D))  # 400 pixels each of 0.5, 0, -0.2, 0.8
    by_id = {c["id"]: c for c in body["classes"]}
    assert (by_id["water"]["count"], by_id["bare"]["count"], by_id["sparse"]["count"], by_id["dense"]["count"]) == (400, 400, 0, 800)
    assert by_id["water"]["percent"] == pytest.approx(25) and by_id["dense"]["percent"] == pytest.approx(50)
    assert (by_id["water"]["min"], by_id["water"]["max"], by_id["dense"]["min"], by_id["dense"]["max"]) == (None, 0.0, 0.5, None)
    values = np.array([0.5] * 400 + [0.0] * 400 + [-0.2] * 400 + [0.8] * 400)
    assert body["stats"]["p10"] == pytest.approx(np.percentile(values, 10), abs=1e-6)
    assert body["stats"]["p90"] == pytest.approx(np.percentile(values, 90), abs=1e-6)
    assert body["stats"]["std"] == pytest.approx(values.std(), abs=1e-6)
    counts = body["histogram"]["counts"]
    assert sum(counts[39:41]) == 400 and counts[50] == 400 and counts[75] == 400 and sum(counts[89:91]) == 400


# TC-BE13-03
def test_nodata_pixels_are_counted_and_left_out(client: TestClient, raster_id: str) -> None:
    assert_error(analyse(client, raster_id, block_polygon(E, F)), 422, "NO_VALID_PIXELS")
    body = ok(client, raster_id, block_polygon(E, G))  # E: both bands NoData, F: red NoData, G: 0.5
    assert body["pixels"] == {"inRegion": 1200, "valid": 400, "nodata": 800, "zeroDenominator": 0}
    assert body["stats"]["mean"] == pytest.approx(0.5, abs=1e-6)


def test_zero_denominator_is_counted_separately(client: TestClient, raster_id: str) -> None:
    scaling = {"red": {"scale": 1, "offset": -2000}, "nir": {"scale": 1, "offset": -2000}}
    # B: red = nir = 0 after the offset (0/0), C: red = 1000, nir = 0 (NDVI -1)
    body = ok(client, raster_id, block_polygon(B, C), scaling=scaling)
    assert body["pixels"] == {"inRegion": 800, "valid": 400, "nodata": 0, "zeroDenominator": 400}
    assert body["stats"]["mean"] == pytest.approx(-1.0, abs=1e-6)
    assert body["outOfRange"] == 0
    assert_error(analyse(client, raster_id, block_polygon(B), scaling=scaling), 422, "NO_VALID_PIXELS")


def test_nan_and_nodata_in_float_data(client: TestClient, tmp_path: Path) -> None:
    red = np.full((40, 80), 0.1, dtype="float32")
    nir = np.full((40, 80), 0.3, dtype="float32")
    red[:, 20:40] = np.nan  # a NaN must be left out even when it is not the declared NoData value
    nir[:, 40:60] = -9999   # the declared NoData value
    path = write_raster(tmp_path / "float.tif", [red, red, red, nir], "float32", nodata=-9999)
    raster = upload(client, path).json()["id"]
    body = ok(client, raster, block_polygon(A, D))
    assert body["pixels"] == {"inRegion": 1600, "valid": 800, "nodata": 800, "zeroDenominator": 0}
    assert body["stats"]["mean"] == pytest.approx(0.5, abs=1e-6)
    assert body["scaling"]["red"] == {"scale": 1.0, "offset": 0.0, "source": "file"}  # reflectance kept as it is


def test_out_of_range_values_are_counted(client: TestClient, raster_id: str) -> None:
    # A with an offset on red only: red = -1000, nir = 3000: NDVI (3000 + 1000) / (3000 - 1000) = 2
    body = ok(client, raster_id, block_polygon(A), scaling={"red": {"scale": 1, "offset": -2000}})
    assert body["stats"]["mean"] == pytest.approx(2.0, abs=1e-6)
    assert body["outOfRange"] == 400
    assert body["histogram"]["counts"][-1] == 400  # values outside [-1, 1] go to the last bin


# TC-BE13-04 / AC3
def test_scale_and_offset_from_the_file_and_overrides(client: TestClient, tmp_path: Path) -> None:
    raw_red, raw_nir = round((0.1 + 0.1) / 0.0001), round((0.3 + 0.1) / 0.0001)  # reflectance 0.1 and 0.3: NDVI 0.5
    bands = [np.full((40, 80), v) for v in (500, 500, raw_red, raw_nir)]
    path = write_raster(tmp_path / "scaled.tif", bands, "uint16", nodata=0, scales=[1, 1, 0.0001, 0.0001],
                        offsets=[0, 0, -0.1, -0.1])
    raster = upload(client, path).json()["id"]
    region = block_polygon(A, D)

    from_file = ok(client, raster, region)
    assert from_file["stats"]["mean"] == pytest.approx(0.5, abs=1e-6)
    assert from_file["scaling"]["red"] == {"scale": 0.0001, "offset": -0.1, "source": "file"}

    # The override replaces the values of the file, it does not add to them: here raw values only
    raw_only = ok(client, raster, region, scaling={"red": {"scale": 1, "offset": 0}, "nir": {"scale": 1, "offset": 0}})
    assert raw_only["stats"]["mean"] == pytest.approx((raw_nir - raw_red) / (raw_nir + raw_red), abs=1e-6)
    assert raw_only["scaling"]["red"] == {"scale": 1.0, "offset": 0.0, "source": "override"}

    # Only NIR overridden: red still comes from the file; each value is applied exactly once
    mixed = ok(client, raster, region, scaling={"nir": {"scale": 0.0002, "offset": -0.3}})
    nir, red = raw_nir * 0.0002 - 0.3, raw_red * 0.0001 - 0.1
    assert mixed["stats"]["mean"] == pytest.approx((nir - red) / (nir + red), abs=1e-6)
    assert (mixed["scaling"]["red"]["source"], mixed["scaling"]["nir"]["source"]) == ("file", "override")


def test_file_scale_of_zero_asks_for_an_override(client: TestClient, tmp_path: Path) -> None:
    bands = [np.full((40, 80), 1000)] * 4
    path = write_raster(tmp_path / "zero.tif", bands, "uint16", scales=[1, 1, 0, 1], offsets=[0, 0, 0, 0])
    raster = upload(client, path).json()["id"]
    assert_error(analyse(client, raster, block_polygon(A)), 422, "INVALID_ANALYSIS_PARAMS")
    assert analyse(client, raster, block_polygon(A), scaling={"red": {"scale": 1, "offset": 0}}).status_code == 200


# TC-BE13-05
def test_holes_are_left_out(client: TestClient, raster_id: str) -> None:
    x0, x1, y0, y1 = block_rect(A)
    hole = (x0 + 50, x0 + 150, y0 + 50, y0 + 150)  # 10 x 10 pixels
    body = ok(client, raster_id, utm_polygon(x0, x1, y0, y1, holes=[hole]))
    assert body["pixels"]["inRegion"] == 300
    assert body["region"]["regionAreaM2"] == pytest.approx(200 * 200 - 100 * 100, rel=0.01)


def test_multipolygon(client: TestClient, raster_id: str) -> None:
    geometry = {"type": "MultiPolygon", "coordinates": [block_polygon(A)["coordinates"], block_polygon(D)["coordinates"]]}
    body = ok(client, raster_id, geometry)
    assert body["pixels"]["inRegion"] == 800
    assert body["stats"]["mean"] == pytest.approx(0.65, abs=1e-6)


# TC-BE13-06
def test_region_partly_outside_the_raster(client: TestClient, raster_id: str) -> None:
    x0, _, y0, y1 = block_rect(A)
    body = ok(client, raster_id, utm_polygon(x0 - 400, x0 + 400, y0, y1))  # the west half is outside
    assert body["pixels"]["inRegion"] == 800
    assert body["region"]["coverage"] == pytest.approx(0.5, abs=0.01)
    assert body["stats"]["mean"] == pytest.approx(0.25, abs=1e-6)  # A (0.5) and B (0.0)


def test_region_fully_inside_has_full_coverage(client: TestClient, raster_id: str) -> None:
    body = ok(client, raster_id, block_polygon(A, D))
    assert body["region"]["coverage"] == pytest.approx(1.0, abs=0.005)
    assert body["region"]["validAreaM2"] == pytest.approx(body["region"]["regionAreaM2"], rel=0.005)


def test_valid_area_counts_only_valid_pixels(client: TestClient, raster_id: str) -> None:
    body = ok(client, raster_id, block_polygon(E, G))
    assert body["region"]["validAreaM2"] == pytest.approx(400 * 100.0)
    assert body["region"]["coverage"] == pytest.approx(1.0, abs=0.005)


# TC-BE13-07
def test_region_from_a_vector_feature(client: TestClient, settings: Settings, raster_id: str) -> None:
    document = collection(
        feature({"type": "Point", "coordinates": [105.0, 20.8]}, name="point"),
        {**feature(block_polygon(D), name="D"), "id": "field-d"},
        {**feature(block_polygon(A), name="A"), "id": "field-a"},
    )
    vector = post(client, document).json()
    make_old_dataset(settings, vector["id"])  # stored as before CR-09: numbered on first use
    request = {"index": "ndvi", "bands": BANDS,
               "region": {"type": "vectorFeature", "vectorId": vector["id"], "fid": 2}}
    response = client.post(f"/api/rasters/{raster_id}/analysis/index", json=request)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["region"]["type"] == "vectorFeature" and body["region"]["fid"] == 2 and body["region"]["vectorId"] == vector["id"]
    assert body["stats"]["mean"] == pytest.approx(0.5, abs=1e-6)  # A, not D (fid 1)
    by_geometry = ok(client, raster_id, block_polygon(A))
    assert body["pixels"] == by_geometry["pixels"] and body["stats"] == by_geometry["stats"]
    request["region"]["fid"] = 1
    again = client.post(f"/api/rasters/{raster_id}/analysis/index", json=request).json()
    assert again["stats"]["mean"] == pytest.approx(0.8, abs=1e-6)


def with_height(geometry: dict, height: float = 12.5) -> dict:
    """The same geometry with a third coordinate on every position."""
    def lift(node):
        return [*node, height] if node and isinstance(node[0], (int, float)) else [lift(child) for child in node]

    return {"type": geometry["type"], "coordinates": lift(geometry["coordinates"])}


def flat(geometry: dict) -> dict:
    def drop(node):
        return node[:2] if node and isinstance(node[0], (int, float)) else [drop(child) for child in node]

    return {"type": geometry["type"], "coordinates": drop(geometry["coordinates"])}


# TC-BE15-01 (CR-10)
def test_region_geometry_is_echoed_for_a_drawn_region(client: TestClient, raster_id: str) -> None:
    flat_polygon = utm_polygon(*block_rect(A, D), holes=[block_rect(B)])
    body = ok(client, raster_id, with_height(flat_polygon))
    assert body["region"]["geometry"] == flat_polygon  # same type, same vertices in the same order, 2D, hole kept
    assert len(body["region"]["geometry"]["coordinates"]) == 2
    multi = {"type": "MultiPolygon", "coordinates": [block_polygon(A)["coordinates"], block_polygon(D)["coordinates"]]}
    assert ok(client, raster_id, multi)["region"]["geometry"] == multi


# TC-BE15-02 (CR-10)
def test_region_geometry_of_a_vector_feature_is_the_stored_one(client: TestClient, settings: Settings, raster_id: str) -> None:
    holed = with_height(utm_polygon(*block_rect(A, D), holes=[block_rect(B)]))
    multi = {"type": "MultiPolygon", "coordinates": [block_polygon(A)["coordinates"], block_polygon(D)["coordinates"]]}
    vector = post(client, collection(feature(holed, name="holed"), feature(with_height(multi), name="multi"))).json()
    stored = json.loads((settings.storage_dir / "vectors" / vector["id"] / "data.geojson").read_text(encoding="utf-8"))
    for item in stored["features"]:
        request = {"index": "ndvi", "bands": BANDS, "region": {"type": "vectorFeature", "vectorId": vector["id"], "fid": item["id"]}}
        response = client.post(f"/api/rasters/{raster_id}/analysis/index", json=request)
        assert response.status_code == 200, response.text
        geometry = response.json()["region"]["geometry"]
        assert geometry == flat(item["geometry"])
        count = lambda g: sum(len(ring) for part in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]) for ring in part)
        assert count(geometry) == count(item["geometry"])  # not densified


# TC-BE13-08
def test_large_regions_are_read_reduced(client: TestClient, raster_id: str, monkeypatch: pytest.MonkeyPatch) -> None:
    region = utm_polygon(*block_rect(A, H)[:2], ORIGIN[1] - 2 * BLOCK * PIXEL, ORIGIN[1])
    exact = ok(client, raster_id, region)
    assert exact["resolution"]["estimated"] is False and exact["pixels"]["inRegion"] == 3200
    monkeypatch.setenv("MAX_ANALYSIS_PIXELS", "400")
    reduced = ok(client, raster_id, region)
    assert reduced["resolution"]["estimated"] is True and reduced["resolution"]["decimation"] == 3
    assert reduced["resolution"]["pixelSizeX"] == 10.0  # pixel size of the file, not of the reduced read
    assert reduced["pixels"]["inRegion"] < 800
    assert reduced["stats"]["mean"] == pytest.approx(exact["stats"]["mean"], abs=0.05)
    assert reduced["region"]["coverage"] == pytest.approx(1.0, abs=0.05)
    assert reduced["region"]["validAreaM2"] == pytest.approx(exact["region"]["validAreaM2"], rel=0.1)


# TC-BE13-10 / AC7
@pytest.fixture
def lat48_raster(client: TestClient, tmp_path: Path) -> str:
    x, y = Transformer.from_crs("EPSG:4326", "EPSG:32633", always_xy=True).transform(13.405, 48.255)
    red, nir = np.full((200, 200), 1000), np.full((200, 200), 3000)
    transform = from_origin(round(x) - 1000, round(y) + 1000, 10, 10)
    path = write_raster(tmp_path / "lat48.tif", [red, red, red, nir], "uint16", crs="EPSG:32633", transform=transform, nodata=0)
    return upload(client, path).json()["id"]


def test_area_of_a_square_at_latitude_48(client: TestClient, lat48_raster: str) -> None:
    lons, lats = [13.40, 13.41, 13.41, 13.40, 13.40], [48.25, 48.25, 48.26, 48.26, 48.25]
    body = ok(client, lat48_raster, {"type": "Polygon", "coordinates": [[[a, b] for a, b in zip(lons, lats)]]})
    expected = abs(GEOD.polygon_area_perimeter(lons, lats)[0])
    assert body["region"]["regionAreaM2"] == pytest.approx(expected, rel=1e-9)
    sphere = 6371008.8 ** 2 * math.radians(0.01) * (math.sin(math.radians(48.26)) - math.sin(math.radians(48.25)))
    assert abs(body["region"]["regionAreaM2"] - sphere) / sphere < 0.005
    assert body["region"]["validAreaM2"] == pytest.approx(expected, rel=0.02)
    assert body["region"]["coverage"] == pytest.approx(1.0, abs=0.02)
    assert body["stats"]["mean"] == pytest.approx(0.5, abs=1e-6)


def test_raster_in_geographic_crs(client: TestClient, tmp_path: Path) -> None:
    red, nir = np.full((100, 100), 1000), np.full((100, 100), 3000)
    path = write_raster(tmp_path / "geo.tif", [red, red, red, nir], "uint16", crs="EPSG:4326",
                        transform=from_origin(13.40, 48.30, 0.001, 0.001), nodata=0)
    raster = upload(client, path).json()["id"]
    lons, lats = [13.42, 13.46, 13.46, 13.42, 13.42], [48.22, 48.22, 48.27, 48.27, 48.22]
    body = ok(client, raster, {"type": "Polygon", "coordinates": [[[a, b] for a, b in zip(lons, lats)]]})
    assert body["resolution"]["unit"] == "degree" and body["resolution"]["pixelSizeX"] == pytest.approx(0.001)
    assert body["pixels"]["inRegion"] == 40 * 50
    expected = abs(GEOD.polygon_area_perimeter(lons, lats)[0])
    assert body["region"]["validAreaM2"] == pytest.approx(expected, rel=0.01)
    assert body["region"]["coverage"] == pytest.approx(1.0, abs=0.01)


def test_many_requests_at_once_agree(client: TestClient, raster_id: str) -> None:
    region = block_polygon(A, D)
    barrier = threading.Barrier(8)

    def run(_: int) -> dict:
        barrier.wait()
        return ok(client, raster_id, region)

    with ThreadPoolExecutor(8) as pool:
        results = list(pool.map(run, range(8)))
    assert all(result == results[0] for result in results)


def storage_state(settings: Settings) -> list:
    return sorted((str(p.relative_to(settings.storage_dir)), p.stat().st_mtime_ns) for p in settings.storage_dir.rglob("*") if p.is_file())


def test_analysis_does_not_write_to_the_storage(client: TestClient, settings: Settings, raster_id: str) -> None:
    before = storage_state(settings)
    ok(client, raster_id, block_polygon(A))
    assert storage_state(settings) == before


# TC-BE13-09 / AC6
BANDS = {"red": 3, "nir": 4}


def request_with(client: TestClient, raster: str, **changes):
    body = {"index": "ndvi", "bands": BANDS, "region": {"type": "geometry", "geometry": block_polygon(A)}, **changes}
    body = {key: value for key, value in body.items() if value is not ...}
    content = json.dumps(body).encode()  # json.dumps writes NaN and Infinity, which the client would refuse to send
    return client.post(f"/api/rasters/{raster}/analysis/index", content=content, headers={"content-type": "application/json"})


@pytest.mark.parametrize(
    "changes",
    [
        {"index": "evi"}, {"index": None}, {"index": 3}, {"index": ...},
        {"bands": ...}, {"bands": [3, 4]}, {"bands": {"red": 3}}, {"bands": {"red": 3, "nir": 4, "green": 2}},
        {"bands": {"red": 3, "nir": 3}}, {"bands": {"red": 0, "nir": 4}}, {"bands": {"red": 3, "nir": 5}},
        {"bands": {"red": True, "nir": 4}}, {"bands": {"red": "3", "nir": 4}}, {"bands": {"red": 3.0, "nir": 4}},
        {"scaling": []}, {"scaling": {"green": {"scale": 1, "offset": 0}}}, {"scaling": {"red": {"scale": 1}}},
        {"scaling": {"red": {"scale": 0, "offset": 0}}}, {"scaling": {"red": {"scale": "1", "offset": 0}}},
        {"scaling": {"red": {"scale": 1, "offset": None}}}, {"scaling": {"red": {"scale": True, "offset": 0}}},
        {"scaling": {"red": {"scale": float("nan"), "offset": 0}}}, {"scaling": {"red": {"scale": 1, "offset": float("inf")}}},
        {"region": ...}, {"region": "x"}, {"region": {"type": "circle"}}, {"region": {"type": "vectorFeature"}},
        {"region": {"type": "vectorFeature", "vectorId": 5, "fid": 0}},
        {"region": {"type": "vectorFeature", "vectorId": "x", "fid": -1}},
        {"region": {"type": "vectorFeature", "vectorId": "x", "fid": True}},
        {"region": {"type": "vectorFeature", "vectorId": "x", "fid": "0"}},
    ],
)
def test_invalid_params(client: TestClient, raster_id: str, changes: dict) -> None:
    assert_error(request_with(client, raster_id, **changes), 422, "INVALID_ANALYSIS_PARAMS")


@pytest.mark.parametrize("content", [b"", b"not json", b"[1, 2]", b"3", b"null", b'"text"', b"\xff\xfe"])
def test_body_must_be_a_json_object(client: TestClient, raster_id: str, content: bytes) -> None:
    response = client.post(f"/api/rasters/{raster_id}/analysis/index", content=content, headers={"content-type": "application/json"})
    assert_error(response, 422, "INVALID_ANALYSIS_PARAMS")


RING = [[105.0, 20.8], [105.001, 20.8], [105.001, 20.801], [105.0, 20.8]]


@pytest.mark.parametrize(
    "geometry",
    [
        None, "x", {"type": "Point", "coordinates": [105, 20.8]}, {"type": "LineString", "coordinates": RING},
        {"type": "Polygon"}, {"type": "Polygon", "coordinates": []}, {"type": "Polygon", "coordinates": [[]]},
        {"type": "Polygon", "coordinates": [RING[:3]]}, {"type": "Polygon", "coordinates": [RING[:3] + [[105.0, 20.9]]]},
        {"type": "Polygon", "coordinates": [[[200, 20.8], [201, 20.8], [201, 20.9], [200, 20.8]]]},
        {"type": "Polygon", "coordinates": [[[105, 95], [106, 95], [106, 96], [105, 95]]]},
        {"type": "Polygon", "coordinates": [[[105, 20], [106, "x"], [106, 21], [105, 20]]]},
        {"type": "Polygon", "coordinates": [[[105, 20], [106, 20, 1, 2], [106, 21], [105, 20]]]},
        {"type": "Polygon", "coordinates": [[[105, 20], [106, 20], [106, 21], [105, 20]], "x"]},
        {"type": "MultiPolygon", "coordinates": []}, {"type": "MultiPolygon", "coordinates": [[]]},
        {"type": "Polygon", "coordinates": [[[179, 10], [-179, 10], [-179, 11], [179, 10]]]},
        {"type": "GeometryCollection", "geometries": []},
    ],
)
def test_invalid_region(client: TestClient, raster_id: str, geometry) -> None:
    assert_error(request_with(client, raster_id, region={"type": "geometry", "geometry": geometry}), 422, "INVALID_REGION")


def test_too_many_vertices(client: TestClient, raster_id: str, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MAX_ANALYSIS_VERTICES", "5")
    region = {"type": "geometry", "geometry": block_polygon(A)}  # 5 positions: allowed
    assert request_with(client, raster_id, region=region).status_code == 200
    two_rings = {"type": "geometry", "geometry": utm_polygon(*block_rect(A), holes=[(*block_rect(A)[:2], *block_rect(A)[2:])])}
    assert_error(request_with(client, raster_id, region=two_rings), 422, "INVALID_REGION")


def test_not_found_errors(client: TestClient, raster_id: str) -> None:
    missing = "0f8f3f3e-2a2e-4a49-9d6f-000000000000"
    assert_error(request_with(client, missing), 404, "RASTER_NOT_FOUND")
    assert_error(request_with(client, "abc"), 404, "RASTER_NOT_FOUND")
    region = {"type": "vectorFeature", "vectorId": missing, "fid": 0}
    assert_error(request_with(client, raster_id, region=region), 404, "VECTOR_NOT_FOUND")
    region["vectorId"] = "../etc"
    assert_error(request_with(client, raster_id, region=region), 404, "VECTOR_NOT_FOUND")
    vector = post(client, collection(feature({"type": "Point", "coordinates": [105.0, 20.8]}), feature(block_polygon(A)))).json()
    region = {"type": "vectorFeature", "vectorId": vector["id"], "fid": 9}
    assert_error(request_with(client, raster_id, region=region), 404, "FEATURE_NOT_FOUND")
    region["fid"] = 0
    assert_error(request_with(client, raster_id, region=region), 422, "FEATURE_NOT_POLYGON")
    region["fid"] = 1
    assert request_with(client, raster_id, region=region).status_code == 200


def test_feature_without_geometry_is_not_a_polygon(client: TestClient, raster_id: str) -> None:
    vector = post(client, collection(feature(block_polygon(A)), feature(None, name="x"))).json()
    region = {"type": "vectorFeature", "vectorId": vector["id"], "fid": 1}
    assert_error(request_with(client, raster_id, region=region), 422, "FEATURE_NOT_POLYGON")


def test_raster_without_georeference(client: TestClient, rgb_nocrs_tif: Path) -> None:
    raster = upload(client, rgb_nocrs_tif).json()["id"]
    body = {"index": "ndvi", "bands": {"red": 1, "nir": 2}, "region": {"type": "geometry", "geometry": block_polygon(A)}}
    assert_error(client.post(f"/api/rasters/{raster}/analysis/index", json=body), 422, "RASTER_NOT_GEOREFERENCED")


def test_rotated_raster_is_not_supported(client: TestClient, tmp_path: Path) -> None:
    red, nir = np.full((40, 80), 1000), np.full((40, 80), 3000)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        path = write_raster(tmp_path / "rot.tif", [red, red, red, nir], "uint16",
                            transform=Affine.rotation(10) * from_origin(*ORIGIN, PIXEL, PIXEL))
    raster = upload(client, path).json()["id"]
    assert_error(analyse(client, raster, block_polygon(A)), 422, "RASTER_NOT_GEOREFERENCED")


def test_region_outside_the_raster(client: TestClient, raster_id: str) -> None:
    far = {"type": "Polygon", "coordinates": [[[100.0, 10.0], [100.1, 10.0], [100.1, 10.1], [100.0, 10.0]]]}
    assert_error(analyse(client, raster_id, far), 422, "REGION_OUTSIDE_RASTER")
    east = utm_polygon(ORIGIN[0] + 2000, ORIGIN[0] + 2100, ORIGIN[1] - 100, ORIGIN[1])
    assert_error(analyse(client, raster_id, east), 422, "REGION_OUTSIDE_RASTER")


def test_region_smaller_than_a_pixel_centre(client: TestClient, raster_id: str) -> None:
    x0, _, _, y1 = block_rect(A)
    tiny = utm_polygon(x0 + 1, x0 + 4, y1 - 4, y1 - 1)  # inside one pixel, away from its centre
    assert_error(analyse(client, raster_id, tiny), 422, "NO_VALID_PIXELS")


def test_body_over_the_limit(client: TestClient, raster_id: str) -> None:
    content = ("{}" + " " * (10 * 1024 * 1024 + 1)).encode()
    response = client.post(f"/api/rasters/{raster_id}/analysis/index", content=content, headers={"content-type": "application/json"})
    assert_error(response, 413, "FILE_TOO_LARGE")


def test_errors_do_not_leak_paths(client: TestClient, raster_id: str, settings: Settings) -> None:
    (settings.storage_dir / raster_id / "original.tif").unlink()
    response = analyse(client, raster_id, block_polygon(A))
    assert response.status_code == 500 and str(settings.storage_dir) not in response.text
