import json
from pathlib import Path

import pytest
import rasterio
from fastapi.testclient import TestClient
from rasterio.warp import transform_bounds

from app.config import Settings
from tests.conftest import open_raster
from tests.test_api_rasters import upload


def upload_ok(client: TestClient, path: Path) -> dict:
    response = upload(client, path)
    assert response.status_code == 201, response.text
    return response.json()


def independent_bounds(path: Path) -> list[float]:
    with open_raster(path) as src:
        return list(transform_bounds(src.crs, "EPSG:4326", *src.bounds, densify_pts=21))


def assert_close(actual: list[float], expected: list[float], tol: float = 1e-4) -> None:
    assert len(actual) == len(expected)
    assert all(abs(a - e) < tol for a, e in zip(actual, expected)), (actual, expected)


# TC-BE06-01
def test_geotiff_4326_is_map_displayable(client: TestClient, geotiff_rgb_tif: Path) -> None:
    body = upload_ok(client, geotiff_rgb_tif)
    assert body["mapDisplayable"] is True
    assert body["mapReason"] is None
    assert_close(body["geographicBounds"], [103.6, 1.47 - 0.1024, 103.6 + 0.1024, 1.47])
    assert set(body["map"]) == {"bounds", "tileMatrixSet", "scheme", "tileSize", "minZoom", "maxZoom",
                                "renderVersion", "tileUrlTemplate"}
    assert body["map"]["tileUrlTemplate"] == f"/api/rasters/{body['id']}/map-tiles/{{z}}/{{x}}/{{y}}.png?v=r1-m1"
    assert (body["map"]["tileMatrixSet"], body["map"]["scheme"], body["map"]["tileSize"]) == ("WebMercatorQuad", "xyz", 256)
    assert body["map"]["minZoom"] == 0
    assert body["map"]["renderVersion"] == "r1-m1"
    assert body["scales"] == [1.0, 1.0, 1.0]
    assert body["offsets"] == [0.0, 0.0, 0.0]
    assert body["maskFlags"] == [["all_valid"]] * 3
    assert_close(body["sourceBounds"], [103.6, 1.47 - 0.1024, 103.6 + 0.1024, 1.47])


# TC-BE06-02
@pytest.mark.parametrize(("fixture", "lon", "lat"), [("geotiff_3857_tif", 105.7, 21.15), ("geotiff_utm_tif", 105.0, 13.5)])
def test_projected_rasters_have_correct_wgs84_bounds(
    request: pytest.FixtureRequest, client: TestClient, fixture: str, lon: float, lat: float
) -> None:
    path = request.getfixturevalue(fixture)
    body = upload_ok(client, path)
    assert body["mapDisplayable"] is True
    assert_close(body["geographicBounds"], independent_bounds(path))
    west, south, east, north = body["map"]["bounds"]
    assert abs(west - lon) < 0.2 and abs(south - lat) < 0.2
    assert west < east and south < north


# TC-BE06-03
def test_raster_without_crs_is_not_map_displayable(client: TestClient, rgb_nocrs_tif: Path) -> None:
    body = upload_ok(client, rgb_nocrs_tif)
    assert body["mapDisplayable"] is False
    assert body["mapReason"]["code"] == "NO_CRS"
    assert body["map"] is None
    assert body["geographicBounds"] is None
    # Still usable in the legacy viewer.
    assert client.get(f"/api/rasters/{body['id']}/tiles/0/0.png?size=128").status_code == 200


# TC-BE06-04
@pytest.mark.parametrize(
    ("fixture", "code"),
    [
        ("gcps_only_tif", "GCPS_NOT_SUPPORTED"),
        ("crs_identity_transform_tif", "NO_GEOTRANSFORM"),
        ("antimeridian_tif", "CROSSES_ANTIMERIDIAN"),
        ("polar_tif", "OUTSIDE_WEB_MERCATOR"),
    ],
)
def test_reasons_a_raster_cannot_be_shown(
    request: pytest.FixtureRequest, client: TestClient, fixture: str, code: str
) -> None:
    body = upload_ok(client, request.getfixturevalue(fixture))
    assert body["mapDisplayable"] is False
    assert body["mapReason"]["code"] == code
    assert body["mapReason"]["detail"]
    assert body["map"] is None
    assert "/" not in body["mapReason"]["detail"].replace("180th", "")  # no internal paths


# TC-BE06-05
def test_global_raster_is_clipped_to_web_mercator(client: TestClient, global_4326_tif: Path) -> None:
    body = upload_ok(client, global_4326_tif)
    assert body["mapDisplayable"] is True
    assert body["map"]["bounds"] == [-180.0, -85.051129, 180.0, 85.051129]
    assert body["geographicBounds"][1] == -90.0 and body["geographicBounds"][3] == 90.0


# TC-BE06-06
def test_max_zoom_follows_resolution(client: TestClient, geotiff_4326_10m_tif: Path, geotiff_4326_1m_tif: Path) -> None:
    coarse = upload_ok(client, geotiff_4326_10m_tif)["map"]["maxZoom"]
    fine = upload_ok(client, geotiff_4326_1m_tif)["map"]["maxZoom"]
    assert 3 <= fine - coarse <= 4  # 10x finer pixels are about 3.3 levels deeper
    assert fine <= 22


# TC-BE06-07
def test_max_zoom_is_capped_by_config(client: TestClient, geotiff_4326_1m_tif: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MAP_MAX_ZOOM", "10")
    assert upload_ok(client, geotiff_4326_1m_tif)["map"]["maxZoom"] == 10


def strip_map_fields(settings: Settings, raster_id: str) -> Path:
    """Make metadata.json look like one written before CR-04."""
    path = settings.storage_dir / raster_id / "metadata.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    for key in ["sourceBounds", "geographicBounds", "scales", "offsets", "maskFlags", "overviewsExternal",
                "mapDisplayable", "mapReason", "map"]:
        data.pop(key)
    path.write_text(json.dumps(data), encoding="utf-8")
    return path


# TC-BE06-08
def test_old_metadata_is_backfilled_once(client: TestClient, settings: Settings, geotiff_3857_tif: Path,
                                          monkeypatch: pytest.MonkeyPatch) -> None:
    raster_id = upload_ok(client, geotiff_3857_tif)["id"]
    path = strip_map_fields(settings, raster_id)

    opened: list[object] = []
    real_open = rasterio.open
    monkeypatch.setattr("app.services.geo.rasterio.open", lambda *a, **k: (opened.append(a), real_open(*a, **k))[1])

    first = client.get(f"/api/rasters/{raster_id}").json()
    assert first["mapDisplayable"] is True and first["map"]["renderVersion"] == "r1-m1"
    assert first["overviewsExternal"] is False
    assert json.loads(path.read_text(encoding="utf-8"))["mapDisplayable"] is True  # saved to disk
    after_first = len(opened)
    assert after_first >= 1

    assert client.get(f"/api/rasters/{raster_id}").json() == first
    assert len(opened) == after_first  # second GET did not open the original again


# TC-BE06-09
def test_list_backfills_every_item(client: TestClient, settings: Settings, geotiff_3857_tif: Path, rgb_nocrs_tif: Path) -> None:
    ids = [upload_ok(client, geotiff_3857_tif)["id"], upload_ok(client, rgb_nocrs_tif)["id"]]
    for raster_id in ids:
        strip_map_fields(settings, raster_id)
    items = {item["id"]: item for item in client.get("/api/rasters").json()["items"]}
    assert items[ids[0]]["mapDisplayable"] is True
    assert items[ids[1]]["mapReason"]["code"] == "NO_CRS"
    assert all("sourceBounds" in item and "maskFlags" in item for item in items.values())


# TC-BE06-10
def test_map_render_version_change_recomputes_map(client: TestClient, geotiff_3857_tif: Path,
                                                   monkeypatch: pytest.MonkeyPatch) -> None:
    raster_id = upload_ok(client, geotiff_3857_tif)["id"]
    monkeypatch.setattr("app.services.geo.MAP_RENDER_VERSION", 2)
    body = client.get(f"/api/rasters/{raster_id}").json()
    assert body["map"]["renderVersion"] == "r1-m2"
    assert body["map"]["tileUrlTemplate"].endswith("?v=r1-m2")


# TC-BE06-11
def test_backfill_with_missing_original(client: TestClient, settings: Settings, geotiff_3857_tif: Path) -> None:
    raster_id = upload_ok(client, geotiff_3857_tif)["id"]
    strip_map_fields(settings, raster_id)
    (settings.storage_dir / raster_id / "original.tif").unlink()
    response = client.get(f"/api/rasters/{raster_id}")
    assert response.status_code == 200
    body = response.json()
    assert body["mapDisplayable"] is False
    assert body["mapReason"]["code"] == "REPROJECTION_FAILED"
    assert str(settings.storage_dir) not in response.text and "Traceback" not in response.text


# AC10 / TC-BE06-13 (automated part): metadata is read back from disk
def test_map_metadata_survives_reading_from_disk(client: TestClient, settings: Settings, geotiff_utm_tif: Path) -> None:
    body = upload_ok(client, geotiff_utm_tif)
    on_disk = json.loads((settings.storage_dir / body["id"] / "metadata.json").read_text(encoding="utf-8"))
    assert on_disk == body


# Review follow-up: only a missing or corrupt file is stored as REPROJECTION_FAILED; a transient failure is retried.
def test_transient_read_failure_is_not_stored(client: TestClient, settings: Settings, geotiff_3857_tif: Path,
                                               monkeypatch: pytest.MonkeyPatch) -> None:
    raster_id = upload_ok(client, geotiff_3857_tif)["id"]
    path = strip_map_fields(settings, raster_id)

    def locked(*args, **kwargs):
        raise rasterio.errors.RasterioIOError("Too many open files")

    with monkeypatch.context() as patch:
        patch.setattr("app.services.geo.rasterio.open", locked)
        body = client.get(f"/api/rasters/{raster_id}").json()
    assert body["mapDisplayable"] is False and body["mapReason"]["code"] == "REPROJECTION_FAILED"
    assert "mapDisplayable" not in json.loads(path.read_text(encoding="utf-8"))  # nothing was stored

    again = client.get(f"/api/rasters/{raster_id}").json()  # the file can be read again: computed and stored now
    assert again["mapDisplayable"] is True and again["map"]["bounds"]
    assert json.loads(path.read_text(encoding="utf-8"))["mapDisplayable"] is True


def test_missing_original_is_stored_and_not_retried(client: TestClient, settings: Settings, geotiff_3857_tif: Path,
                                                     monkeypatch: pytest.MonkeyPatch) -> None:
    raster_id = upload_ok(client, geotiff_3857_tif)["id"]
    path = strip_map_fields(settings, raster_id)
    (settings.storage_dir / raster_id / "original.tif").unlink()
    assert client.get(f"/api/rasters/{raster_id}").json()["mapReason"]["code"] == "REPROJECTION_FAILED"
    assert json.loads(path.read_text(encoding="utf-8"))["mapDisplayable"] is False

    monkeypatch.setattr("app.services.geo.rasterio.open", lambda *a, **k: pytest.fail("the file was read again"))
    assert client.get(f"/api/rasters/{raster_id}").json()["mapReason"]["code"] == "REPROJECTION_FAILED"


def test_corrupt_original_is_stored_and_not_retried(client: TestClient, settings: Settings, geotiff_3857_tif: Path,
                                                     monkeypatch: pytest.MonkeyPatch) -> None:
    raster_id = upload_ok(client, geotiff_3857_tif)["id"]
    path = strip_map_fields(settings, raster_id)
    (settings.storage_dir / raster_id / "original.tif").write_bytes(b"this is not a tiff at all" * 100)
    assert client.get(f"/api/rasters/{raster_id}").json()["mapReason"]["code"] == "REPROJECTION_FAILED"
    assert json.loads(path.read_text(encoding="utf-8"))["mapDisplayable"] is False

    monkeypatch.setattr("app.services.geo.rasterio.open", lambda *a, **k: pytest.fail("the file was read again"))
    assert client.get(f"/api/rasters/{raster_id}").json()["mapReason"]["code"] == "REPROJECTION_FAILED"
