"""CR-10 / BE-17: the index value of the one pixel under a point."""

import json
import warnings
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import pytest
from affine import Affine
from fastapi.testclient import TestClient
from rasterio.transform import from_origin

from app.config import Settings
from tests.test_analysis import (  # noqa: F401  (fixtures used by name)
    A, B, BANDS, BLOCK, C, D, E, F, G, H, NDVI, ORIGIN, PIXEL, TO_WGS84, block_polygon,
    geotiff_4band_ndvi_known_tif, ok, raster_id, storage_state, utm_polygon, write_raster,
)
from tests.test_api_rasters import assert_error, upload
from tests.test_zones import zones_of

URL = "/api/rasters/{}/analysis/index/pixel"


def at_utm(x: float, y: float) -> dict:
    lon, lat = TO_WGS84.transform(x, y)
    return {"lon": lon, "lat": lat}


def centre_of(block: tuple[int, int]) -> dict:
    """The centre of the pixel (BLOCK / 2, BLOCK / 2) of a block: the centre of a block itself lies on a pixel edge."""
    return at_utm(ORIGIN[0] + (block[0] * BLOCK + BLOCK // 2 + 0.5) * PIXEL, ORIGIN[1] - (block[1] * BLOCK + BLOCK // 2 + 0.5) * PIXEL)


def pixel_request(client: TestClient, raster: str, point, **changes):
    body = {"index": "ndvi", "bands": BANDS, "point": point, **changes}
    body = {key: value for key, value in body.items() if value is not ...}
    content = json.dumps(body).encode()  # writes NaN and Infinity, which the client would refuse to send
    return client.post(URL.format(raster), content=content, headers={"content-type": "application/json"})


def pixel(client: TestClient, raster: str, point, **changes) -> dict:
    response = pixel_request(client, raster, point, **changes)
    assert response.status_code == 200, response.text
    return response.json()


# TC-BE17-01 / AC1
@pytest.mark.parametrize("block", [A, B, C, D, G, H])
def test_value_zone_and_pixel_at_the_centre_of_each_block(client: TestClient, raster_id: str, block: tuple[int, int]) -> None:
    body = pixel(client, raster_id, centre_of(block))
    assert body["status"] == "ok" and body["index"] == "ndvi"
    assert body["value"] == pytest.approx(NDVI[block], abs=1e-6)
    assert body["pixel"] == {"col": block[0] * BLOCK + BLOCK // 2, "row": block[1] * BLOCK + BLOCK // 2}
    assert body["outOfRange"] is False
    # The band of the pixel is the band of the polygon that the region computation gives for the same block
    zones = zones_of(ok(client, raster_id, block_polygon(block)))
    assert list(zones) == [body["zone"]["zone"]]
    assert body["zone"] == {key: zones[body["zone"]["zone"]]["properties"][key] for key in ("zone", "min", "max", "mid")}


def test_expected_bands(client: TestClient, raster_id: str) -> None:
    expected = {A: 15, B: 10, C: 8, D: 18}
    for block, zone in expected.items():
        assert pixel(client, raster_id, centre_of(block))["zone"]["zone"] == zone
    assert pixel(client, raster_id, centre_of(C))["zone"] == {"zone": 8, "min": -0.2, "max": -0.1, "mid": -0.15}


# AC1 / spec §3 #6: a point on the edge belongs to the pixel below and to the right
def test_a_point_on_a_pixel_edge_takes_the_pixel_below_and_to_the_right(client: TestClient, raster_id: str) -> None:
    edge_x, edge_y = ORIGIN[0] + BLOCK * PIXEL, ORIGIN[1] - 5 * PIXEL  # between columns 19 and 20, row 5
    assert pixel(client, raster_id, at_utm(edge_x + 0.01, edge_y + 0.01))["pixel"] == {"col": 20, "row": 4}
    assert pixel(client, raster_id, at_utm(edge_x - 0.01, edge_y - 0.01))["pixel"] == {"col": 19, "row": 5}


def test_corners_of_the_raster(client: TestClient, raster_id: str) -> None:
    width, height = 4 * BLOCK * PIXEL, 2 * BLOCK * PIXEL
    first = pixel(client, raster_id, at_utm(ORIGIN[0] + 0.01, ORIGIN[1] - 0.01))
    last = pixel(client, raster_id, at_utm(ORIGIN[0] + width - 0.01, ORIGIN[1] - height + 0.01))
    assert (first["pixel"], first["status"]) == ({"col": 0, "row": 0}, "ok")
    assert (last["pixel"], last["status"]) == ({"col": 4 * BLOCK - 1, "row": 2 * BLOCK - 1}, "ok")


# TC-BE17-02 / AC2
def test_scale_and_offset_apply_once_and_agree_with_a_one_pixel_region(client: TestClient, tmp_path: Path) -> None:
    raw_red, raw_nir = round((0.1 + 0.1) / 0.0001), round((0.3 + 0.1) / 0.0001)  # reflectance 0.1 and 0.3: NDVI 0.5
    bands = [np.full((40, 80), v) for v in (500, 500, raw_red, raw_nir)]
    path = write_raster(tmp_path / "scaled.tif", bands, "uint16", nodata=0, scales=[1, 1, 0.0001, 0.0001],
                        offsets=[0, 0, -0.1, -0.1])
    raster = upload(client, path).json()["id"]
    x, y = ORIGIN[0] + 10 * PIXEL + PIXEL / 2, ORIGIN[1] - 10 * PIXEL - PIXEL / 2  # centre of pixel (10, 10)
    one_pixel = utm_polygon(x - 3, x + 3, y - 3, y + 3)
    assert pixel(client, raster, at_utm(x, y))["pixel"] == {"col": 10, "row": 10}

    def region_mean(**extra) -> float:
        body = {"index": "ndvi", "bands": BANDS, "region": {"type": "geometry", "geometry": one_pixel}, **extra}
        response = client.post(f"/api/rasters/{raster}/analysis/index", json=body)
        assert response.status_code == 200, response.text
        return response.json()["stats"]["mean"]

    cases = [
        ({}, 0.5),  # scale and offset of the file
        ({"scaling": {"red": {"scale": 1, "offset": 0}, "nir": {"scale": 1, "offset": 0}}},
         (raw_nir - raw_red) / (raw_nir + raw_red)),  # replaces the file values, it does not add to them
        ({"scaling": {"nir": {"scale": 0.0002, "offset": -0.3}}},
         ((raw_nir * 0.0002 - 0.3) - (raw_red * 0.0001 - 0.1)) / ((raw_nir * 0.0002 - 0.3) + (raw_red * 0.0001 - 0.1))),
    ]
    for extra, expected in cases:
        value = pixel(client, raster, at_utm(x, y), **extra)["value"]
        assert value == pytest.approx(expected, abs=1e-6)
        assert value == pytest.approx(region_mean(**extra), abs=1e-7)


def test_the_value_is_the_float32_value_of_the_region_computation(client: TestClient, raster_id: str) -> None:
    value = pixel(client, raster_id, centre_of(C))["value"]
    assert value == float(np.float32(-0.2))


# TC-BE17-03 / AC3
@pytest.mark.parametrize("block", [E, F])
def test_nodata_pixels(client: TestClient, raster_id: str, block: tuple[int, int]) -> None:
    body = pixel(client, raster_id, centre_of(block))  # E: both bands NoData, F: red NoData
    assert body == {"index": "ndvi", "status": "nodata", "value": None, "zone": None, "outOfRange": False,
                    "pixel": {"col": block[0] * BLOCK + BLOCK // 2, "row": block[1] * BLOCK + BLOCK // 2}}


def test_zero_denominator(client: TestClient, raster_id: str) -> None:
    scaling = {"red": {"scale": 1, "offset": -2000}, "nir": {"scale": 1, "offset": -2000}}
    body = pixel(client, raster_id, centre_of(B), scaling=scaling)  # red = nir = 0 after the offset
    assert (body["status"], body["value"], body["zone"]) == ("zeroDenominator", None, None)
    assert body["pixel"] == {"col": 30, "row": 10}
    assert pixel(client, raster_id, centre_of(C), scaling=scaling)["value"] == pytest.approx(-1.0, abs=1e-6)  # still fine


def test_values_outside_the_range(client: TestClient, raster_id: str) -> None:
    # A with an offset on red only: red = -1000, nir = 3000: NDVI 2
    body = pixel(client, raster_id, centre_of(A), scaling={"red": {"scale": 1, "offset": -2000}})
    assert body["status"] == "ok" and body["value"] == pytest.approx(2.0, abs=1e-6)
    assert body["outOfRange"] is True and body["zone"]["zone"] == 19


def test_nan_in_float_data_is_nodata(client: TestClient, tmp_path: Path) -> None:
    red = np.full((40, 80), 0.1, dtype="float32")
    nir = np.full((40, 80), 0.3, dtype="float32")
    red[:, 20:40] = np.nan
    path = write_raster(tmp_path / "float.tif", [red, red, red, nir], "float32", nodata=-9999)
    raster = upload(client, path).json()["id"]
    assert pixel(client, raster, centre_of(B))["status"] == "nodata"
    assert pixel(client, raster, centre_of(A))["value"] == pytest.approx(0.5, abs=1e-6)


def test_points_outside_the_raster(client: TestClient, raster_id: str) -> None:
    width, height = 4 * BLOCK * PIXEL, 2 * BLOCK * PIXEL
    outside = [
        at_utm(ORIGIN[0] - 1, ORIGIN[1] - 5), at_utm(ORIGIN[0] + width + 1, ORIGIN[1] - 5),
        at_utm(ORIGIN[0] + 5, ORIGIN[1] + 1), at_utm(ORIGIN[0] + 5, ORIGIN[1] - height - 1),
        {"lon": 100.0, "lat": 10.0}, {"lon": -179.9, "lat": 0.0}, {"lon": 180.0, "lat": 90.0}, {"lon": 0.0, "lat": -90.0},
    ]
    for point in outside:
        body = pixel(client, raster_id, point)
        assert body == {"index": "ndvi", "status": "outsideRaster", "value": None, "zone": None, "outOfRange": False}, point


def test_geographic_raster(client: TestClient, tmp_path: Path) -> None:
    red, nir = np.full((40, 80), 1000), np.full((40, 80), 3000)
    transform = from_origin(105.0, 21.0, 0.0001, 0.0001)
    path = write_raster(tmp_path / "geo.tif", [red, red, red, nir], "uint16", crs="EPSG:4326", transform=transform)
    raster = upload(client, path).json()["id"]
    body = pixel(client, raster, {"lon": 105.00255, "lat": 20.99905})  # column 25, row 9
    assert (body["status"], body["pixel"]) == ("ok", {"col": 25, "row": 9})
    assert body["value"] == pytest.approx(0.5, abs=1e-6)


# TC-BE17-04 / AC4
@pytest.mark.parametrize(
    "changes",
    [
        {"index": "evi"}, {"index": None}, {"index": 3}, {"index": ...},
        {"bands": ...}, {"bands": [3, 4]}, {"bands": {"red": 3}}, {"bands": {"red": 3, "nir": 3}},
        {"bands": {"red": 0, "nir": 4}}, {"bands": {"red": 3, "nir": 5}}, {"bands": {"red": True, "nir": 4}},
        {"scaling": []}, {"scaling": {"red": {"scale": 1}}}, {"scaling": {"red": {"scale": 0, "offset": 0}}},
        {"scaling": {"red": {"scale": float("nan"), "offset": 0}}},
        {"point": ...}, {"point": None}, {"point": [105.0, 20.8]}, {"point": "105,20.8"}, {"point": {}},
        {"point": {"lon": 105.0}}, {"point": {"lat": 20.8}}, {"point": {"lon": 105.0, "lat": 20.8, "z": 1}},
        {"point": {"lon": "105", "lat": 20.8}}, {"point": {"lon": 105.0, "lat": None}},
        {"point": {"lon": True, "lat": 20.8}}, {"point": {"lon": 105.0, "lat": False}},
        {"point": {"lon": float("nan"), "lat": 20.8}}, {"point": {"lon": 105.0, "lat": float("inf")}},
        {"point": {"lon": -float("inf"), "lat": 20.8}},
        {"point": {"lon": 180.001, "lat": 20.8}}, {"point": {"lon": -181, "lat": 20.8}},
        {"point": {"lon": 105.0, "lat": 90.001}}, {"point": {"lon": 105.0, "lat": -91}},
    ],
)
def test_invalid_params(client: TestClient, raster_id: str, changes: dict) -> None:
    point = changes.get("point", centre_of(A))
    rest = {key: value for key, value in changes.items() if key != "point"}
    if point is ...:
        body = {"index": "ndvi", "bands": BANDS, **rest}
        body = {key: value for key, value in body.items() if value is not ...}
        response = client.post(URL.format(raster_id), content=json.dumps(body).encode(), headers={"content-type": "application/json"})
    else:
        response = pixel_request(client, raster_id, point, **rest)
    assert_error(response, 422, "INVALID_ANALYSIS_PARAMS")


@pytest.mark.parametrize("content", [b"", b"not json", b"[1, 2]", b"3", b"null", b'"text"', b"\xff\xfe"])
def test_body_must_be_a_json_object(client: TestClient, raster_id: str, content: bytes) -> None:
    response = client.post(URL.format(raster_id), content=content, headers={"content-type": "application/json"})
    assert_error(response, 422, "INVALID_ANALYSIS_PARAMS")


def test_longitude_and_latitude_limits_are_inclusive(client: TestClient, raster_id: str) -> None:
    for point in ({"lon": 180, "lat": 0}, {"lon": -180, "lat": 0}, {"lon": 0, "lat": 90}, {"lon": 0, "lat": -90}):
        assert pixel(client, raster_id, point)["status"] == "outsideRaster"


def test_scale_of_zero_in_the_file_asks_for_an_override(client: TestClient, tmp_path: Path) -> None:
    bands = [np.full((40, 80), 1000)] * 4
    path = write_raster(tmp_path / "zero.tif", bands, "uint16", scales=[1, 1, 0, 1], offsets=[0, 0, 0, 0])
    raster = upload(client, path).json()["id"]
    assert_error(pixel_request(client, raster, centre_of(A)), 422, "INVALID_ANALYSIS_PARAMS")
    scaling = {"red": {"scale": 1, "offset": 0}}
    assert pixel_request(client, raster, centre_of(A), scaling=scaling).status_code == 200


def test_not_found(client: TestClient, raster_id: str) -> None:
    missing = "0f8f3f3e-2a2e-4a49-9d6f-000000000000"
    assert_error(pixel_request(client, missing, centre_of(A)), 404, "RASTER_NOT_FOUND")
    assert_error(pixel_request(client, "abc", centre_of(A)), 404, "RASTER_NOT_FOUND")


def test_raster_without_georeference(client: TestClient, rgb_nocrs_tif: Path) -> None:
    raster = upload(client, rgb_nocrs_tif).json()["id"]
    response = pixel_request(client, raster, centre_of(A), bands={"red": 1, "nir": 2})
    assert_error(response, 422, "RASTER_NOT_GEOREFERENCED")


def test_rotated_raster_is_not_supported(client: TestClient, tmp_path: Path) -> None:
    red, nir = np.full((40, 80), 1000), np.full((40, 80), 3000)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        path = write_raster(tmp_path / "rot.tif", [red, red, red, nir], "uint16",
                            transform=Affine.rotation(10) * from_origin(*ORIGIN, PIXEL, PIXEL))
    raster = upload(client, path).json()["id"]
    assert_error(pixel_request(client, raster, centre_of(A)), 422, "RASTER_NOT_GEOREFERENCED")


def test_body_over_the_limit(client: TestClient, raster_id: str) -> None:
    content = ("{}" + " " * (10 * 1024 * 1024 + 1)).encode()
    response = client.post(URL.format(raster_id), content=content, headers={"content-type": "application/json"})
    assert_error(response, 413, "FILE_TOO_LARGE")


def test_errors_do_not_leak_paths(client: TestClient, raster_id: str, settings: Settings) -> None:
    (settings.storage_dir / raster_id / "original.tif").unlink()
    response = pixel_request(client, raster_id, centre_of(A))
    assert response.status_code == 500 and str(settings.storage_dir) not in response.text


def test_does_not_write_to_the_storage_and_runs_concurrently(client: TestClient, settings: Settings, raster_id: str) -> None:
    before = storage_state(settings)
    points = [centre_of(block) for block in (A, B, C, D, E, G, H)] * 4

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(lambda point: pixel_request(client, raster_id, point).json(), points))
    assert results == [pixel(client, raster_id, point) for point in points]
    assert storage_state(settings) == before
