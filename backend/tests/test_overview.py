import hashlib
import logging
from pathlib import Path

import pytest
import rasterio
from fastapi.testclient import TestClient

from app.config import Settings
from app.services.overview import ensure_external_overviews, overview_factors
from tests.conftest import PALETTE, open_raster
from tests.test_api_rasters import assert_error, assert_storage_empty, upload


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def raster_dir(settings: Settings, raster_id: str) -> Path:
    return settings.storage_dir / raster_id


# TC-BE05-09
@pytest.mark.parametrize(
    ("size", "expected"),
    [
        ((6000, 6000), [2, 4, 8, 16, 32]),
        ((1024, 1024), []),
        ((1025, 300), [2, 4, 8]),
        ((2048, 2048), [2, 4, 8, 16]),
    ],
)
def test_overview_factors(size: tuple[int, int], expected: list[int]) -> None:
    assert overview_factors(*size) == expected


# TC-BE05-04
def test_upload_builds_external_overviews_and_keeps_original(
    client: TestClient, settings: Settings, striped_2048_tif: Path
) -> None:
    response = upload(client, striped_2048_tif)
    assert response.status_code == 201
    body = response.json()
    assert body["overviews"] == [2, 4, 8, 16]
    assert body["overviewsExternal"] is True
    folder = raster_dir(settings, body["id"])
    assert (folder / "original.tif.ovr").is_file()
    assert sha256(folder / "original.tif") == sha256(striped_2048_tif)
    # The metadata on disk matches the response.
    assert client.get(f"/api/rasters/{body['id']}").json()["overviewsExternal"] is True


# TC-BE05-05
@pytest.mark.parametrize("fixture", ["geotiff_rgb_tif", "small_tif"])
def test_no_external_overviews_when_not_needed(
    request: pytest.FixtureRequest, client: TestClient, settings: Settings, fixture: str
) -> None:
    body = upload(client, request.getfixturevalue(fixture)).json()
    assert body["overviewsExternal"] is False
    assert not (raster_dir(settings, body["id"]) / "original.tif.ovr").exists()


# TC-BE05-06
def test_palette_overviews_use_nearest(palette_large_tif: Path, tmp_path: Path) -> None:
    path = tmp_path / "original.tif"
    path.write_bytes(palette_large_tif.read_bytes())
    assert ensure_external_overviews(path, "palette") is True
    with open_raster(path) as src:
        assert src.overviews(1) == [2, 4, 8, 16]
        level_one = src.read(1, out_shape=(src.height // 2, src.width // 2))
    assert set(level_one.flatten().tolist()) <= set(PALETTE)


def test_existing_internal_overviews_are_kept(geotiff_rgb_tif: Path, tmp_path: Path) -> None:
    path = tmp_path / "original.tif"
    path.write_bytes(geotiff_rgb_tif.read_bytes())
    assert ensure_external_overviews(path, "rgb") is False
    assert not (tmp_path / "original.tif.ovr").exists()


# TC-BE05-07
def test_overview_failure_does_not_fail_the_upload(
    client: TestClient, settings: Settings, striped_2048_tif: Path,
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture,
) -> None:
    def boom(self, *args, **kwargs):
        # Leave a partial file behind, as a failed GDAL run could.
        Path(self.name + ".ovr").write_bytes(b"partial")
        raise RuntimeError("no space left")

    monkeypatch.setattr(rasterio.io.DatasetWriter, "build_overviews", boom)
    with caplog.at_level(logging.WARNING, logger="app"):
        response = upload(client, striped_2048_tif)
    assert response.status_code == 201
    body = response.json()
    assert body["overviewsExternal"] is False
    assert body["overviews"] == []
    assert not (raster_dir(settings, body["id"]) / "original.tif.ovr").exists()
    assert sha256(raster_dir(settings, body["id"]) / "original.tif") == sha256(striped_2048_tif)  # original untouched
    assert any("external overviews" in record.message for record in caplog.records)
    assert "no space left" not in response.text


# TC-BE05-08
def test_failure_after_overviews_removes_everything(
    client: TestClient, settings: Settings, striped_2048_tif: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    def boom(*args, **kwargs):
        raise RuntimeError("cannot render")

    monkeypatch.setattr("app.services.upload.build_thumbnail", boom)
    assert_error(upload(client, striped_2048_tif), 422, "UNSUPPORTED_RASTER")
    assert_storage_empty(settings)


# TC-BE05-03
def test_no_pixel_limit_by_default(client: TestClient, rgb_nocrs_tif: Path) -> None:
    assert upload(client, rgb_nocrs_tif).status_code == 201
