import io
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.config import Settings
from app.services.tile import tile_window
from tests.conftest import tile_color
from tests.test_api_rasters import assert_error, upload


def tile(client: TestClient, raster_id: str, x: int, y: int, size: int | None = 512):
    suffix = "" if size is None else f"?size={size}"
    return client.get(f"/api/rasters/{raster_id}/tiles/{x}/{y}.png{suffix}")


def pixels(response) -> np.ndarray:
    assert response.status_code == 200
    return np.array(Image.open(io.BytesIO(response.content)))


@pytest.fixture
def rgb_id(client: TestClient, rgb_nocrs_tif: Path) -> str:
    return upload(client, rgb_nocrs_tif).json()["id"]


def assert_solid(array: np.ndarray, x: int, y: int) -> None:
    r, g, b = tile_color(x, y)
    assert (array[..., 0] == r).all() and (array[..., 1] == g).all() and (array[..., 2] == b).all()
    assert (array[..., 3] == 255).all()


# Window maths (spec §4.4)
def test_tile_window_crops_at_edges() -> None:
    w = tile_window(1, 1, 512, 1000, 700)
    assert (w.col_off, w.row_off, w.width, w.height) == (512, 512, 488, 188)
    w = tile_window(0, 0, 512, 300, 200)
    assert (w.width, w.height) == (300, 200)
    w = tile_window(4, 2, 512, 4096, 4096)
    assert (w.col_off, w.row_off, w.width, w.height) == (2048, 1024, 512, 512)


# TC-BE04-01
def test_full_tile_at_both_sizes(client: TestClient, rgb_id: str) -> None:
    big, small = pixels(tile(client, rgb_id, 0, 0, 512)), pixels(tile(client, rgb_id, 0, 0, 128))
    assert big.shape == (512, 512, 4) and small.shape == (128, 128, 4)
    assert_solid(big, 0, 0)
    assert_solid(small, 0, 0)


# TC-BE04-02
@pytest.mark.parametrize(("x", "y", "shape"), [(1, 0, (512, 488)), (0, 1, (188, 512)), (1, 1, (188, 488))])
def test_edge_tiles_keep_real_size(client: TestClient, rgb_id: str, x: int, y: int,
                                   shape: tuple[int, int]) -> None:
    array = pixels(tile(client, rgb_id, x, y, 512))
    assert array.shape[:2] == shape
    assert_solid(array, x, y)


# TC-BE04-03
def test_edge_tile_downscaled_keeps_ratio(client: TestClient, rgb_id: str) -> None:
    array = pixels(tile(client, rgb_id, 1, 1, 128))
    assert array.shape[:2] == (49, 128)
    assert_solid(array, 1, 1)


# TC-BE04-04
def test_tile_of_raster_with_overviews(client: TestClient, geotiff_rgb_tif: Path) -> None:
    raster_id = upload(client, geotiff_rgb_tif).json()["id"]
    assert pixels(tile(client, raster_id, 1, 1, 128)).shape == (128, 128, 4)


# TC-BE04-05
def test_second_request_uses_cache(client: TestClient, settings: Settings, rgb_id: str,
                                   monkeypatch: pytest.MonkeyPatch) -> None:
    import app.services.tile as tile_module

    calls = []
    original = tile_module.render_tile_png

    def spy(*args, **kwargs):
        calls.append(args[1:])
        return original(*args, **kwargs)

    monkeypatch.setattr(tile_module, "render_tile_png", spy)
    first, second = tile(client, rgb_id, 0, 0, 128), tile(client, rgb_id, 0, 0, 128)
    assert len(calls) == 1
    assert first.content == second.content
    cached = settings.storage_dir / rgb_id / "cache" / "tiles" / "v1" / "0_0" / "128.png"
    assert cached.is_file() and cached.read_bytes() == first.content
    assert tile(client, rgb_id, 0, 0, 512).status_code == 200 and len(calls) == 2  # other size = other key


def test_cache_hit_does_not_need_the_original(client: TestClient, settings: Settings, rgb_id: str) -> None:
    first = tile(client, rgb_id, 1, 0, 128)
    (settings.storage_dir / rgb_id / "original.tif").unlink()
    assert tile(client, rgb_id, 1, 0, 128).content == first.content


# TC-BE04-06
@pytest.mark.parametrize(("x", "y"), [(2, 0), (0, 2), (-1, 0), (0, -1)])
def test_out_of_range_tile(client: TestClient, rgb_id: str, x: int, y: int) -> None:
    assert_error(tile(client, rgb_id, x, y, 128), 404, "TILE_OUT_OF_RANGE")


# TC-BE04-07
def test_unsupported_and_missing_size(client: TestClient, rgb_id: str) -> None:
    assert_error(tile(client, rgb_id, 0, 0, 256), 422, "UNSUPPORTED_SIZE")
    assert_error(tile(client, rgb_id, 0, 0, None), 422, "INVALID_REQUEST")
    assert_error(client.get(f"/api/rasters/{rgb_id}/tiles/0/0.png?size=abc"), 422, "INVALID_REQUEST")


def test_non_numeric_coordinates(client: TestClient, rgb_id: str) -> None:
    assert_error(client.get(f"/api/rasters/{rgb_id}/tiles/a/0.png?size=128"), 422, "INVALID_REQUEST")


# TC-BE04-08
@pytest.mark.parametrize("raster_id", ["3f2b8c1e-5a4d-4e8b-9c7a-1d2e3f4a5b6c", "abc"])
def test_tile_of_unknown_raster(client: TestClient, raster_id: str) -> None:
    assert_error(tile(client, raster_id, 0, 0, 128), 404, "RASTER_NOT_FOUND")


# TC-BE04-09
def test_tile_headers_and_304(client: TestClient, rgb_id: str) -> None:
    response = tile(client, rgb_id, 0, 0, 128)
    assert response.headers["content-type"] == "image/png"
    assert response.headers["cache-control"] == "public, max-age=86400"
    etag = response.headers["etag"]
    url = f"/api/rasters/{rgb_id}/tiles/0/0.png?size=128"
    again = client.get(url, headers={"If-None-Match": etag})
    assert again.status_code == 304 and again.content == b""


# TC-BE04-10
def test_small_raster_has_a_single_tile(client: TestClient, small_tif: Path) -> None:
    raster_id = upload(client, small_tif).json()["id"]
    assert pixels(tile(client, raster_id, 0, 0, 512)).shape[:2] == (200, 300)
    assert_error(tile(client, raster_id, 1, 0, 512), 404, "TILE_OUT_OF_RANGE")


def test_tile_uses_stored_render_settings_and_mask(client: TestClient, gray_uint16_nodata_tif: Path) -> None:
    meta = upload(client, gray_uint16_nodata_tif).json()
    image = Image.open(io.BytesIO(tile(client, meta["id"], 0, 0, 512).content))
    assert image.mode == "LA"
    array = np.array(image)
    assert (array[100:200, 100:200, 1] == 0).all()  # NoData square is transparent
    assert (array[:100, :, 1] == 255).all()
    # Same pixel value (a column) must map to the same grey as in the stored-stretch thumbnail rule.
    low, high = meta["render"]["stretch"][0]["min"], meta["render"]["stretch"][0]["max"]
    column = 300
    value = 1000 + (5000 - 1000) * column / 999
    expected = np.clip((value - low) / (high - low) * 255, 0, 255)
    assert abs(int(array[300, column, 0]) - expected) <= 2


def test_palette_tile_uses_colormap(client: TestClient, palette_tif: Path) -> None:
    meta = upload(client, palette_tif).json()
    assert meta["render"]["mode"] == "palette"
    array = pixels(tile(client, meta["id"], 0, 0, 512))
    assert tuple(array[10, 10]) == (255, 0, 0, 255) and tuple(array[50, 50]) == (255, 255, 0, 255)
