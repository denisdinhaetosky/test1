"""Band statistics and color ramps (CR-07, BE-09)."""

import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient
from rasterio.enums import ColorInterp

from app.services import stats as stats_module
from app.services.ramps import RAMPS, ramp_ids, ramp_lut
from app.services.storage import Storage
from tests.conftest import _write
from tests.test_api_rasters import assert_error, upload
from tests.test_map_tile import upload_id

UNKNOWN_ID = "00000000-0000-4000-8000-000000000000"


@pytest.fixture(scope="session")
def stats_ramp_tif(fixture_dir: Path) -> Path:
    """1 band float32, 100 x 10, the value of every pixel is its column: 0..99, each value 10 times."""
    data = np.tile(np.arange(100, dtype=np.float32), (10, 1))
    return _write(fixture_dir / "stats_ramp.tif", data[np.newaxis])


@pytest.fixture(scope="session")
def stats_three_band_tif(fixture_dir: Path) -> Path:
    """3 bands uint16, 64 x 64; band n holds col + base_n with bases 100, 1000, 5000 (not declared as RGB)."""
    col = np.tile(np.arange(64, dtype=np.uint16), (64, 1))
    data = np.stack([col + 100, col + 1000, col + 5000])
    return _write(fixture_dir / "stats_three_band.tif", data, photometric="MINISBLACK",
                  colorinterp=[ColorInterp.undefined] * 3)


@pytest.fixture(scope="session")
def stats_nodata_tif(fixture_dir: Path) -> Path:
    """uint16 64 x 64, values col + 500 (500..563), NoData = 0 in a 16 x 16 block."""
    data = np.tile(np.arange(64, dtype=np.uint16) + 500, (64, 1))
    data[8:24, 8:24] = 0
    return _write(fixture_dir / "stats_nodata.tif", data[np.newaxis], nodata=0)


@pytest.fixture(scope="session")
def stats_all_nodata_tif(fixture_dir: Path) -> Path:
    return _write(fixture_dir / "stats_all_nodata.tif", np.zeros((1, 64, 64), dtype=np.uint16), nodata=0)


@pytest.fixture(scope="session")
def stats_constant_tif(fixture_dir: Path) -> Path:
    return _write(fixture_dir / "stats_constant.tif", np.full((1, 64, 64), 7, dtype=np.uint8))


def get_stats(client: TestClient, raster_id: str, bands: str):
    return client.get(f"/api/rasters/{raster_id}/stats", params={"bands": bands})


def stats_of(client: TestClient, path: Path, bands: str) -> dict:
    response = get_stats(client, upload_id(client, path), bands)
    assert response.status_code == 200, response.text
    return response.json()


# TC-BE09-01
def test_pooled_statistics_on_known_values(client: TestClient, stats_ramp_tif: Path) -> None:
    body = stats_of(client, stats_ramp_tif, "1")
    values = np.tile(np.arange(100, dtype=np.float64), 10)
    p2, p98 = np.percentile(values, [2, 98])
    assert body["bands"] == [1]
    assert body["dtype"] == "float32"
    assert body["estimated"] is True
    assert body["validCount"] == 1000
    assert (body["min"], body["max"]) == (0.0, 99.0)
    assert body["mean"] == pytest.approx(49.5)
    assert body["std"] == pytest.approx(values.std())
    assert body["presets"]["minmax"] == {"min": 0.0, "max": 99.0}
    assert body["presets"]["p2_98"] == {"min": pytest.approx(p2), "max": pytest.approx(p98)}
    assert body["presets"]["mean_std2"] == {
        "min": pytest.approx(max(0.0, 49.5 - 2 * values.std())), "max": pytest.approx(min(99.0, 49.5 + 2 * values.std())),
    }
    histogram = body["histogram"]
    assert (histogram["min"], histogram["max"]) == (0.0, 99.0)
    assert len(histogram["counts"]) == 128
    assert sum(histogram["counts"]) == body["validCount"]


# TC-BE09-02
def test_bands_are_pooled(client: TestClient, stats_three_band_tif: Path) -> None:
    raster_id = upload_id(client, stats_three_band_tif)
    pooled = get_stats(client, raster_id, "1,2,3").json()
    single = get_stats(client, raster_id, "2").json()
    assert (pooled["min"], pooled["max"]) == (100.0, 5063.0)
    assert pooled["validCount"] == 3 * 64 * 64
    assert (single["min"], single["max"]) == (1000.0, 1063.0)
    assert single["validCount"] == 64 * 64
    assert pooled["presets"]["p2_98"] != single["presets"]["p2_98"]
    # The order and repeats of the request do not matter: values are pooled once per band.
    repeated = get_stats(client, raster_id, "3,1,1").json()
    assert repeated["bands"] == [1, 3]
    assert (repeated["min"], repeated["max"]) == (100.0, 5063.0)
    assert repeated["validCount"] == 2 * 64 * 64


# TC-BE09-03
def test_nodata_and_nan_are_excluded(client: TestClient, float_nan_nodata_tif: Path, stats_nodata_tif: Path) -> None:
    nan_body = stats_of(client, float_nan_nodata_tif, "1")
    assert nan_body["validCount"] == 200 * 100 - 20 * 20
    assert (nan_body["min"], nan_body["max"]) == (0.0, 1.0)
    assert all(np.isfinite(v) for v in (nan_body["mean"], nan_body["std"]))
    body = stats_of(client, stats_nodata_tif, "1")
    assert body["validCount"] == 64 * 64 - 16 * 16
    assert (body["min"], body["max"]) == (500.0, 563.0)  # the 0 of the NoData block is not a value


# TC-BE09-04
def test_edge_cases_no_valid_pixel_and_constant(client: TestClient, stats_all_nodata_tif: Path,
                                                stats_constant_tif: Path) -> None:
    empty = stats_of(client, stats_all_nodata_tif, "1")
    assert empty["validCount"] == 0
    assert empty["presets"] == {name: {"min": 0.0, "max": 1.0} for name in ("minmax", "p2_98", "mean_std2")}
    assert empty["histogram"]["counts"] == [0] * 128
    constant = stats_of(client, stats_constant_tif, "1")
    assert constant["validCount"] == 64 * 64
    assert (constant["min"], constant["max"]) == (7.0, 8.0)
    assert constant["presets"]["p2_98"] == {"min": 7.0, "max": 8.0}
    assert sum(constant["histogram"]["counts"]) == 64 * 64


# TC-BE09-05
@pytest.mark.parametrize("bands", ["", "0", "4", "1,2,3,1", "a", "1,", ",1", "1,,2", "-1", " 1", "1.5", "01", "99999999"])
def test_invalid_bands(client: TestClient, stats_three_band_tif: Path, bands: str) -> None:
    raster_id = upload_id(client, stats_three_band_tif)
    assert_error(get_stats(client, raster_id, bands), 422, "INVALID_RENDER_PARAMS")


def test_missing_bands_parameter(client: TestClient, stats_three_band_tif: Path) -> None:
    raster_id = upload_id(client, stats_three_band_tif)
    assert_error(client.get(f"/api/rasters/{raster_id}/stats"), 422, "INVALID_RENDER_PARAMS")


def test_unknown_raster(client: TestClient) -> None:
    assert_error(get_stats(client, UNKNOWN_ID, "1"), 404, "RASTER_NOT_FOUND")
    assert_error(get_stats(client, "not-a-uuid", "1"), 404, "RASTER_NOT_FOUND")


# TC-BE09-06
def test_second_request_comes_from_cache(client: TestClient, stats_ramp_tif: Path, monkeypatch: pytest.MonkeyPatch,
                                         storage: Storage) -> None:
    calls = []
    real = stats_module.compute_stats
    monkeypatch.setattr(stats_module, "compute_stats", lambda *a, **k: calls.append(a) or real(*a, **k))
    raster_id = upload_id(client, stats_ramp_tif)
    first = get_stats(client, raster_id, "1")
    second = get_stats(client, raster_id, "1")
    assert first.status_code == second.status_code == 200
    assert first.json() == second.json()
    assert len(calls) == 1
    assert first.headers["cache-control"] == "no-cache"
    assert first.headers["content-type"] == "application/json"
    assert (storage.raster_dir(raster_id) / "cache" / "stats" / "s1" / "1.json").is_file()
    revalidated = client.get(f"/api/rasters/{raster_id}/stats", params={"bands": "1"},
                             headers={"If-None-Match": first.headers["etag"]})
    assert revalidated.status_code == 304


def test_concurrent_requests_compute_once(client: TestClient, stats_three_band_tif: Path,
                                          monkeypatch: pytest.MonkeyPatch) -> None:
    calls = []
    real = stats_module.compute_stats
    monkeypatch.setattr(stats_module, "compute_stats", lambda *a, **k: calls.append(a) or real(*a, **k))
    raster_id = upload_id(client, stats_three_band_tif)
    barrier = threading.Barrier(8)

    def fetch(_: int) -> int:
        barrier.wait()
        return get_stats(client, raster_id, "1,2,3").status_code

    with ThreadPoolExecutor(max_workers=8) as pool:
        assert list(pool.map(fetch, range(8))) == [200] * 8
    assert len(calls) == 1


# TC-BE09-08
def test_has_colormap(client: TestClient, palette_tif: Path, small_tif: Path, rgb_nocrs_tif: Path) -> None:
    assert stats_of(client, palette_tif, "1")["hasColormap"] is True
    assert stats_of(client, small_tif, "1")["hasColormap"] is False
    assert stats_of(client, rgb_nocrs_tif, "1,2,3")["hasColormap"] is False


# TC-BE09-07
def test_ramps_endpoint(client: TestClient) -> None:
    response = client.get("/api/render/ramps")
    assert response.status_code == 200
    assert response.headers["cache-control"] == "public, max-age=3600"
    items = response.json()["items"]
    assert [item["id"] for item in items] == ["viridis", "inferno", "terrain", "spectral", "rdylgn"]
    assert [item["name"] for item in items] == ["Viridis", "Inferno", "Terrain", "Spectral", "RdYlGn"]
    for item in items:
        positions = [stop[0] for stop in item["stops"]]
        assert positions[0] == 0 and positions[-1] == 1 and positions == sorted(positions)
        assert all(stop[1].startswith("#") and len(stop[1]) == 7 for stop in item["stops"])
    assert items[0]["stops"][0] == [0, "#440154"] and items[0]["stops"][-1] == [1, "#fde725"]


def test_ramp_lut() -> None:
    assert ramp_ids() == [ramp.id for ramp in RAMPS]
    for ramp_id in ramp_ids():
        lut = ramp_lut(ramp_id)
        assert lut.shape == (256, 3) and lut.dtype == np.uint8
    viridis = ramp_lut("viridis")
    assert tuple(viridis[0]) == (0x44, 0x01, 0x54) and tuple(viridis[255]) == (0xFD, 0xE7, 0x25)
    spectral = ramp_lut("spectral")  # minimum is red, maximum is blue
    assert tuple(spectral[0]) == (0x9E, 0x01, 0x42) and tuple(spectral[255]) == (0x5E, 0x4F, 0xA2)
    terrain = ramp_lut("terrain")  # the stop at 0.5 (#ffff99) sits between rows 127 and 128
    assert abs(int(terrain[127][0]) - 255) <= 2 and abs(int(terrain[128][2]) - 153) <= 2


def test_stats_path_rejects_unsafe_band_lists(storage: Storage) -> None:
    raster_id = "3f2b6a0e-8d3c-4a57-9b1e-1c2d3e4f5a6b"
    path = storage.stats_path(raster_id, 1, [1, 2, 3])
    assert path == storage.root / raster_id / "cache" / "stats" / "s1" / "1-2-3.json"
    for bad in ([], [1, 2, 3, 4], [0], [-1], ["../1"]):  # type: ignore[list-item]
        with pytest.raises(ValueError):
            storage.stats_path(raster_id, 1, bad)
    with pytest.raises(ValueError):
        storage.stats_path("../etc", 1, [1])
