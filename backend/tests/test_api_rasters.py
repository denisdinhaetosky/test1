import hashlib
import io
import json
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.config import Settings

CONTRACT_KEYS = {
    "id", "filename", "sizeBytes", "createdAt", "width", "height", "bandCount", "dtypes", "crs",
    "transform", "nodata", "colorInterp", "blockShapes", "overviews", "tileSize", "tileColumns",
    "tileRows", "outputSizes", "render", "thumbnailUrl", "thumbnailWidth", "thumbnailHeight",
    "overviewsExternal", "sourceBounds", "geographicBounds", "scales", "offsets", "maskFlags",
    "mapDisplayable", "mapReason", "map", "bandInfo", "indexBandSuggestion",
}


def upload(client: TestClient, path: Path, filename: str | None = None):
    name = filename or path.name
    return client.post("/api/rasters", files={"file": (name, path.read_bytes(), "image/tiff")})


def assert_storage_empty(settings: Settings) -> None:
    root = settings.storage_dir
    assert not root.exists() or list(root.iterdir()) == []


def assert_error(response, status: int, code: str) -> None:
    assert response.status_code == status
    body = response.json()
    assert set(body) == {"detail", "code"}
    assert body["code"] == code


# TC-BE03-01
def test_upload_rgb_without_crs(client: TestClient, rgb_nocrs_tif: Path) -> None:
    response = upload(client, rgb_nocrs_tif)
    assert response.status_code == 201
    meta = response.json()
    assert set(meta) == CONTRACT_KEYS
    assert meta["crs"] is None and meta["transform"] is None
    assert (meta["tileSize"], meta["tileColumns"], meta["tileRows"]) == (512, 2, 2)
    assert meta["outputSizes"] == [128, 512]
    assert meta["render"] == {
        "version": 2, "mode": "rgb", "bands": [1, 2, 3], "source": "colorInterp", "stretch": None,
    }
    assert meta["filename"] == "rgb_nocrs.tif"
    assert meta["sizeBytes"] == rgb_nocrs_tif.stat().st_size
    assert meta["thumbnailUrl"] == f"/api/rasters/{meta['id']}/thumbnail.png?v=2"
    assert meta["createdAt"].endswith("Z")


# TC-BE03-02
def test_upload_geotiff(client: TestClient, geotiff_rgb_tif: Path) -> None:
    response = upload(client, geotiff_rgb_tif)
    assert response.status_code == 201
    meta = response.json()
    assert meta["crs"] == "EPSG:4326"
    assert len(meta["transform"]) == 6
    assert (meta["tileColumns"], meta["tileRows"]) == (2, 2)
    assert meta["overviews"] == [2, 4]


# TC-BE03-03
def test_original_is_kept_byte_for_byte(client: TestClient, settings: Settings, rgb_nocrs_tif: Path) -> None:
    raster_id = upload(client, rgb_nocrs_tif).json()["id"]
    folder = settings.storage_dir / raster_id
    original = folder / "original.tif"
    assert hashlib.sha256(original.read_bytes()).hexdigest() == hashlib.sha256(rgb_nocrs_tif.read_bytes()).hexdigest()
    assert (folder / "metadata.json").is_file() and (folder / "thumbnail.png").is_file()
    assert not list(folder.glob("*.part"))


# TC-BE03-04
def test_wrong_extension_rejected(client: TestClient, settings: Settings) -> None:
    response = client.post("/api/rasters", files={"file": ("a.png", b"\x89PNG", "image/png")})
    assert_error(response, 400, "INVALID_FILE_TYPE")
    assert_storage_empty(settings)


# TC-BE03-05
@pytest.mark.parametrize("fixture", ["corrupt_tif", "png_as_tif"])
def test_invalid_raster_rejected(request: pytest.FixtureRequest, client: TestClient, settings: Settings,
                                 fixture: str) -> None:
    assert_error(upload(client, request.getfixturevalue(fixture)), 400, "INVALID_RASTER")
    assert_storage_empty(settings)


# TC-BE03-06
def test_file_too_large(client: TestClient, settings: Settings, rgb_nocrs_tif: Path,
                        monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MAX_UPLOAD_BYTES", "1000")
    assert_error(upload(client, rgb_nocrs_tif), 413, "FILE_TOO_LARGE")
    assert_storage_empty(settings)


def test_file_exactly_at_the_limit_is_accepted(client: TestClient, settings: Settings, rgb_nocrs_tif: Path,
                                               monkeypatch: pytest.MonkeyPatch) -> None:
    size = rgb_nocrs_tif.stat().st_size
    monkeypatch.setenv("MAX_UPLOAD_BYTES", str(size))
    assert upload(client, rgb_nocrs_tif).status_code == 201
    monkeypatch.setenv("MAX_UPLOAD_BYTES", str(size - 1))
    assert_error(upload(client, rgb_nocrs_tif), 413, "FILE_TOO_LARGE")


def test_raster_dimension_too_large(client: TestClient, settings: Settings, rgb_nocrs_tif: Path,
                                    monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MAX_RASTER_DIMENSION", "500")
    assert_error(upload(client, rgb_nocrs_tif), 413, "RASTER_TOO_LARGE")
    assert_storage_empty(settings)


# TC-BE03-07
def test_unsupported_raster_and_missing_field(client: TestClient, settings: Settings, complex_tif: Path) -> None:
    assert_error(upload(client, complex_tif), 422, "UNSUPPORTED_RASTER")
    assert_error(client.post("/api/rasters"), 422, "INVALID_REQUEST")
    assert_storage_empty(settings)


def test_render_failure_removes_raster(client: TestClient, settings: Settings, rgb_nocrs_tif: Path,
                                       monkeypatch: pytest.MonkeyPatch) -> None:
    def boom(*args, **kwargs):
        raise RuntimeError("cannot render")

    monkeypatch.setattr("app.services.upload.build_thumbnail", boom)
    assert_error(upload(client, rgb_nocrs_tif), 422, "UNSUPPORTED_RASTER")
    assert_storage_empty(settings)


def test_filename_is_basename_and_extension_case_insensitive(client: TestClient, rgb_nocrs_tif: Path) -> None:
    response = upload(client, rgb_nocrs_tif, filename="C:\\fakepath\\..\\scene.TIF")
    assert response.status_code == 201
    assert response.json()["filename"] == "scene.TIF"


# TC-BE03-08
def test_thumbnail_size_keeps_ratio_and_never_upscales(client: TestClient, rgb_nocrs_tif: Path,
                                                       small_tif: Path) -> None:
    for path, expected in [(rgb_nocrs_tif, (512, 358)), (small_tif, (300, 200))]:
        meta = upload(client, path).json()
        assert (meta["thumbnailWidth"], meta["thumbnailHeight"]) == expected
        image = Image.open(io.BytesIO(client.get(meta["thumbnailUrl"]).content))
        assert image.size == expected


def test_uint16_upload_stores_stretch(client: TestClient, gray_uint16_nodata_tif: Path) -> None:
    render = upload(client, gray_uint16_nodata_tif).json()["render"]
    assert render["mode"] == "gray" and render["bands"] == [1]
    assert len(render["stretch"]) == 1 and 0 < render["stretch"][0]["min"] < render["stretch"][0]["max"]


# TC-BE03-09
def test_list_newest_first(client: TestClient, rgb_nocrs_tif: Path, small_tif: Path) -> None:
    first = upload(client, rgb_nocrs_tif).json()["id"]
    second = upload(client, small_tif).json()["id"]
    items = client.get("/api/rasters").json()["items"]
    assert [i["id"] for i in items] == [second, first]
    assert client.get(f"/api/rasters/{first}").json()["id"] == first


def test_list_empty(client: TestClient) -> None:
    assert client.get("/api/rasters").json() == {"items": []}


# TC-BE03-10
@pytest.mark.parametrize("raster_id", ["3f2b8c1e-5a4d-4e8b-9c7a-1d2e3f4a5b6c", "abc", "%2e%2e"])
def test_unknown_raster_is_404(client: TestClient, raster_id: str) -> None:
    assert_error(client.get(f"/api/rasters/{raster_id}"), 404, "RASTER_NOT_FOUND")
    assert_error(client.get(f"/api/rasters/{raster_id}/thumbnail.png"), 404, "RASTER_NOT_FOUND")


# TC-BE03-11
def test_thumbnail_headers_and_304(client: TestClient, rgb_nocrs_tif: Path) -> None:
    meta = upload(client, rgb_nocrs_tif).json()
    response = client.get(meta["thumbnailUrl"])
    assert response.status_code == 200
    assert response.headers["content-type"] == "image/png"
    assert response.headers["cache-control"] == "public, max-age=86400"
    etag = response.headers["etag"]
    assert etag
    again = client.get(meta["thumbnailUrl"], headers={"If-None-Match": etag})
    assert again.status_code == 304 and again.content == b""
    assert client.get(meta["thumbnailUrl"], headers={"If-None-Match": '"other"'}).status_code == 200


# Error format for non-business errors
def test_unknown_api_path_and_wrong_method(client: TestClient) -> None:
    assert_error(client.get("/api/does-not-exist"), 404, "NOT_FOUND")
    assert_error(client.delete("/api/rasters"), 405, "METHOD_NOT_ALLOWED")


def test_unexpected_error_hides_details(settings: Settings, monkeypatch: pytest.MonkeyPatch) -> None:
    from app.main import app
    from app.services.storage import Storage

    def boom(self):
        raise RuntimeError("secret /internal/path")

    monkeypatch.setattr(Storage, "list_metadata", boom)
    response = TestClient(app, raise_server_exceptions=False).get("/api/rasters")
    assert_error(response, 500, "INTERNAL_ERROR")
    assert "secret" not in response.text and "Traceback" not in response.text


def test_path_traversal_attempt_never_matches_a_raster(client: TestClient) -> None:
    # Encoded slashes become real path separators, so no raster route matches at all.
    assert_error(client.get("/api/rasters/..%2F..%2Fetc"), 404, "NOT_FOUND")
    assert_error(client.get("/api/rasters/..%2F..%2Fetc/thumbnail.png"), 404, "NOT_FOUND")


def test_float_raster_with_nan_nodata(client: TestClient, settings: Settings, float_nan_nodata_tif: Path) -> None:
    def reject_constant(name: str):
        raise AssertionError(f"metadata.json contains the non-JSON constant {name}")

    response = upload(client, float_nan_nodata_tif)
    assert response.status_code == 201
    meta = response.json()
    assert meta["nodata"] == "nan"
    assert meta["render"]["mode"] == "gray" and meta["render"]["stretch"] is not None

    text = (settings.storage_dir / meta["id"] / "metadata.json").read_text(encoding="utf-8")
    assert json.loads(text, parse_constant=reject_constant)["nodata"] == "nan"  # strict parse

    tile = client.get(f"/api/rasters/{meta['id']}/tiles/0/0.png?size=512")
    alpha = np.array(Image.open(io.BytesIO(tile.content)))[..., 1]
    assert (alpha[20:40, 20:40] == 0).all() and alpha[50, 50] == 255  # NaN pixels are transparent
