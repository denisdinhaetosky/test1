import io
import json
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient
from morecantile import tms
from PIL import Image

from app.config import Settings
from tests.conftest import GEO_ORIGIN, GEO_RES, PALETTE
from tests.test_api_rasters import assert_error, upload

TMS = tms.get("WebMercatorQuad")
V = "r2-m1"


def upload_id(client: TestClient, path: Path) -> str:
    response = upload(client, path)
    assert response.status_code == 201, response.text
    return response.json()["id"]


def tile_url(raster_id: str, z: int, x: int, y: int, v: str | None = V) -> str:
    return f"/api/rasters/{raster_id}/map-tiles/{z}/{x}/{y}.png" + (f"?v={v}" if v else "")


def fetch(client: TestClient, raster_id: str, z: int, x: int, y: int) -> Image.Image:
    response = client.get(tile_url(raster_id, z, x, y))
    assert response.status_code == 200, response.text
    assert response.headers["content-type"] == "image/png"
    return Image.open(io.BytesIO(response.content))


def tile_and_pixel(lon: float, lat: float, z: int) -> tuple[int, int, int, int, int]:
    """(z, x, y, px, py): the tile containing lon/lat and the pixel position inside it."""
    tile = TMS.tile(lon, lat, z)
    xmin, ymin, xmax, ymax = TMS.xy_bounds(tile)
    mx, my = TMS.xy(lon, lat)
    px = int((mx - xmin) / (xmax - xmin) * 256)
    py = int((ymax - my) / (ymax - ymin) * 256)
    return z, tile.x, tile.y, min(px, 255), min(py, 255)


def pixel_at(client: TestClient, raster_id: str, lon: float, lat: float, z: int) -> tuple[int, ...]:
    z, x, y, px, py = tile_and_pixel(lon, lat, z)
    return fetch(client, raster_id, z, x, y).convert("RGBA").getpixel((px, py))


def geo_pixel(col: float, row: float) -> tuple[float, float]:
    """lon/lat of the pixel centre (col, row) of the 4326 fixtures."""
    return GEO_ORIGIN[0] + (col + 0.5) * GEO_RES, GEO_ORIGIN[1] - (row + 0.5) * GEO_RES


def meta(client: TestClient, raster_id: str) -> dict:
    return client.get(f"/api/rasters/{raster_id}").json()


# TC-BE07-01
def test_tile_covering_the_whole_raster(client: TestClient, geotiff_rgb_tif: Path) -> None:
    raster_id = upload_id(client, geotiff_rgb_tif)
    west, south, east, north = meta(client, raster_id)["map"]["bounds"]
    z, x, y, _, _ = tile_and_pixel((west + east) / 2, (south + north) / 2, 8)
    image = fetch(client, raster_id, z, x, y)
    assert image.size == (256, 256) and image.mode == "RGBA"
    assert image.getextrema()[3][1] == 255  # some pixels carry data


# TC-BE07-02 / 03: tile at the raster's north-west corner, three CRSs
@pytest.mark.parametrize("fixture", ["geotiff_rgb_tif", "geotiff_3857_tif", "geotiff_utm_tif"])
def test_corner_tile_is_positioned_and_transparent_outside(
    request: pytest.FixtureRequest, client: TestClient, fixture: str
) -> None:
    raster_id = upload_id(client, request.getfixturevalue(fixture))
    info = meta(client, raster_id)
    west, south, east, north = info["geographicBounds"]
    z = info["map"]["maxZoom"]
    inset = 1e-5  # degrees, to stay inside the corner pixel
    z, x, y, px, py = tile_and_pixel(west + inset, north - inset, z)
    image = fetch(client, raster_id, z, x, y)
    assert image.size == (256, 256)
    pixels = image.convert("RGBA")
    assert 3 <= px <= 252 and 3 <= py <= 252, "corner too close to the tile edge to test"
    assert pixels.getpixel((px + 3, py + 3))[3] == 255  # inside the raster
    assert pixels.getpixel((px - 3, py - 3))[3] == 0  # outside, north-west of the corner
    assert pixels.getpixel((px - 3, py + 3))[3] == 0  # outside, west of the raster
    assert pixels.getpixel((px + 3, py - 3))[3] == 0  # outside, north of the raster


# TC-BE07-04
def test_nodata_is_transparent(client: TestClient, geo_uint16_nodata_tif: Path) -> None:
    raster_id = upload_id(client, geo_uint16_nodata_tif)
    z = meta(client, raster_id)["map"]["maxZoom"]
    assert pixel_at(client, raster_id, *geo_pixel(96, 96), z)[3] == 0
    assert pixel_at(client, raster_id, *geo_pixel(200, 200), z)[3] == 255


def test_nan_is_transparent(client: TestClient, geo_float_nan_tif: Path) -> None:
    raster_id = upload_id(client, geo_float_nan_tif)
    z = meta(client, raster_id)["map"]["maxZoom"]
    assert pixel_at(client, raster_id, *geo_pixel(96, 96), z)[3] == 0
    assert pixel_at(client, raster_id, *geo_pixel(200, 200), z)[3] == 255


def test_alpha_band_is_transparent(client: TestClient, geo_rgba_tif: Path) -> None:
    raster_id = upload_id(client, geo_rgba_tif)
    z = meta(client, raster_id)["map"]["maxZoom"]
    assert pixel_at(client, raster_id, *geo_pixel(40, 128), z)[3] == 0
    assert pixel_at(client, raster_id, *geo_pixel(215, 128), z)[3] == 255


# TC-BE07-05
def test_tile_not_touching_the_raster_is_empty_and_cheap(
    client: TestClient, settings: Settings, geotiff_rgb_tif: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    raster_id = upload_id(client, geotiff_rgb_tif)

    def forbidden(*args, **kwargs):
        raise AssertionError("the raster must not be opened for an empty tile")

    monkeypatch.setattr("app.services.map_tile.Reader", forbidden)
    z, x, y, _, _ = tile_and_pixel(-76.0, -1.4, 5)  # other side of the globe
    response = client.get(tile_url(raster_id, z, x, y))
    assert response.status_code == 200
    image = Image.open(io.BytesIO(response.content))
    assert image.size == (256, 256) and image.convert("RGBA").getextrema()[3] == (0, 0)
    assert not (settings.storage_dir / raster_id / "cache" / "map-tiles").exists()


# TC-BE07-06
def test_neighbouring_tiles_share_the_same_stretch(client: TestClient, geo_gradient_uint16_tif: Path) -> None:
    raster_id = upload_id(client, geo_gradient_uint16_tif)
    z = meta(client, raster_id)["map"]["maxZoom"]
    # Two horizontally adjacent tiles near the middle of the raster.
    lon, lat = geo_pixel(512, 128)
    _, x, y, px, _ = tile_and_pixel(lon, lat, z)
    left = np.asarray(fetch(client, raster_id, z, x, y).convert("LA"))
    right = np.asarray(fetch(client, raster_id, z, x + 1, y).convert("LA"))
    _, _, _, _, py = tile_and_pixel(lon, lat, z)
    assert left[py, 255, 1] == 255 and right[py, 0, 1] == 255
    assert abs(int(left[py, 255, 0]) - int(right[py, 0, 0])) <= 2


# TC-BE07-07
def test_palette_colours_come_from_the_colormap(client: TestClient, geo_palette_tif: Path) -> None:
    raster_id = upload_id(client, geo_palette_tif)
    z = meta(client, raster_id)["map"]["maxZoom"]
    west, south, east, north = meta(client, raster_id)["map"]["bounds"]
    z, x, y, _, _ = tile_and_pixel((west + east) / 2, (south + north) / 2, z)
    pixels = np.asarray(fetch(client, raster_id, z, x, y).convert("RGBA")).reshape(-1, 4)
    colours = {tuple(p) for p in pixels[pixels[:, 3] > 0].tolist()}
    assert colours and colours <= set(PALETTE.values())


# TC-BE07-08
def test_single_band_tile_is_gray_with_alpha(client: TestClient, geo_uint16_nodata_tif: Path) -> None:
    raster_id = upload_id(client, geo_uint16_nodata_tif)
    z = meta(client, raster_id)["map"]["maxZoom"]
    z, x, y, _, _ = tile_and_pixel(*geo_pixel(200, 200), z)
    assert fetch(client, raster_id, z, x, y).mode == "LA"


# TC-BE07-09
def test_cache_hit_does_not_open_the_raster(
    client: TestClient, settings: Settings, geotiff_rgb_tif: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    raster_id = upload_id(client, geotiff_rgb_tif)
    z, x, y, _, _ = tile_and_pixel(*geo_pixel(500, 500), 12)
    calls: list[int] = []
    real = __import__("app.services.map_tile", fromlist=["render_map_tile_png"]).render_map_tile_png
    monkeypatch.setattr("app.services.map_tile.render_map_tile_png", lambda *a, **k: (calls.append(1), real(*a, **k))[1])

    first = client.get(tile_url(raster_id, z, x, y))
    second = client.get(tile_url(raster_id, z, x, y))
    (settings.storage_dir / raster_id / "original.tif").unlink()
    third = client.get(tile_url(raster_id, z, x, y))
    assert (first.status_code, second.status_code, third.status_code) == (200, 200, 200)
    assert first.content == second.content == third.content
    assert len(calls) == 1
    folder = settings.storage_dir / raster_id / "cache"
    assert (folder / "map-tiles" / V / str(z) / str(x) / f"{y}.png").is_file()
    assert not (folder / "tiles").exists()  # legacy cache is separate


# TC-BE07-10
def test_error_cases(client: TestClient, geotiff_rgb_tif: Path, rgb_nocrs_tif: Path) -> None:
    raster_id = upload_id(client, geotiff_rgb_tif)
    assert_error(client.get(tile_url("0f8f3f3e-2a2e-4a49-9d6f-000000000000", 0, 0, 0)), 404, "RASTER_NOT_FOUND")
    assert_error(client.get(tile_url("not-a-uuid", 0, 0, 0)), 404, "RASTER_NOT_FOUND")
    no_crs = upload_id(client, rgb_nocrs_tif)
    response = client.get(tile_url(no_crs, 0, 0, 0))
    assert_error(response, 422, "RASTER_NOT_MAP_DISPLAYABLE")
    assert "NO_CRS" in response.json()["detail"]
    assert_error(client.get(tile_url(raster_id, 23, 0, 0)), 404, "TILE_OUT_OF_RANGE")
    assert_error(client.get(tile_url(raster_id, 2, 4, 0)), 404, "TILE_OUT_OF_RANGE")
    assert_error(client.get(tile_url(raster_id, 2, -1, 0)), 404, "TILE_OUT_OF_RANGE")
    assert_error(client.get(tile_url(raster_id, 2, 0, 4)), 404, "TILE_OUT_OF_RANGE")
    assert_error(client.get(f"/api/rasters/{raster_id}/map-tiles/abc/0/0.png"), 422, "INVALID_REQUEST")


def test_max_zoom_setting_limits_z(client: TestClient, geotiff_rgb_tif: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    raster_id = upload_id(client, geotiff_rgb_tif)
    monkeypatch.setenv("MAP_MAX_ZOOM", "6")
    assert client.get(tile_url(raster_id, 6, 0, 0)).status_code == 200
    assert_error(client.get(tile_url(raster_id, 7, 0, 0)), 404, "TILE_OUT_OF_RANGE")


# TC-BE07-11
def test_http_cache_headers_and_etag(client: TestClient, geotiff_rgb_tif: Path) -> None:
    raster_id = upload_id(client, geotiff_rgb_tif)
    z, x, y, _, _ = tile_and_pixel(*geo_pixel(500, 500), 12)
    ok = client.get(tile_url(raster_id, z, x, y, V))
    assert ok.headers["cache-control"] == "public, max-age=31536000, immutable"
    assert client.get(tile_url(raster_id, z, x, y, None)).headers["cache-control"] == "no-cache"
    stale = client.get(tile_url(raster_id, z, x, y, "r0-m0"))
    assert stale.status_code == 200 and stale.headers["cache-control"] == "no-cache"
    assert stale.content == ok.content  # still the current version
    etag = ok.headers["etag"]
    assert client.get(tile_url(raster_id, z, x, y, V), headers={"If-None-Match": etag}).status_code == 304
    # Legacy headers are untouched.
    legacy = client.get(f"/api/rasters/{raster_id}/tiles/0/0.png?size=128")
    assert legacy.headers["cache-control"] == "public, max-age=86400"


def test_empty_tile_headers(client: TestClient, geotiff_rgb_tif: Path) -> None:
    raster_id = upload_id(client, geotiff_rgb_tif)
    z, x, y, _, _ = tile_and_pixel(-76.0, -1.4, 5)
    response = client.get(tile_url(raster_id, z, x, y))
    assert response.headers["etag"] == '"empty-256"'
    assert client.get(tile_url(raster_id, z, x, y), headers={"If-None-Match": '"empty-256"'}).status_code == 304


# TC-BE07-12
def test_concurrent_requests_leave_a_valid_cache_file(client: TestClient, settings: Settings, geotiff_rgb_tif: Path) -> None:
    raster_id = upload_id(client, geotiff_rgb_tif)
    z, x, y, _, _ = tile_and_pixel(*geo_pixel(500, 500), 12)
    barrier = threading.Barrier(8)

    def get() -> bytes:
        barrier.wait()
        response = client.get(tile_url(raster_id, z, x, y))
        assert response.status_code == 200
        return response.content

    with ThreadPoolExecutor(8) as pool:
        bodies = list(pool.map(lambda _: get(), range(8)))
    assert len(set(bodies)) == 1
    folder = settings.storage_dir / raster_id / "cache" / "map-tiles" / V / str(z) / str(x)
    assert Image.open(folder / f"{y}.png").size == (256, 256)
    assert [p.name for p in folder.iterdir()] == [f"{y}.png"]  # no leftover temp files


# TC-BE07-13
def test_overzoom_returns_a_tile(client: TestClient, geotiff_rgb_tif: Path) -> None:
    raster_id = upload_id(client, geotiff_rgb_tif)
    z = meta(client, raster_id)["map"]["maxZoom"] + 2
    assert pixel_at(client, raster_id, *geo_pixel(500, 500), z)[3] == 255


# Low zoom reads the external overviews (.ovr) that the upload builds for large rasters.
def _low_zoom_tile(client: TestClient, raster_id: str) -> np.ndarray:
    info = meta(client, raster_id)
    assert info["overviewsExternal"] is True, "the premise of this test: the upload built an .ovr"
    assert info["map"]["maxZoom"] >= 12
    z = 9  # a 2048 px raster spans about 74 tile pixels here, far fewer than its own pixels
    z, x, y, _, _ = tile_and_pixel(*geo_pixel(1024, 1024), z)
    return np.asarray(fetch(client, raster_id, z, x, y).convert("RGBA"))


# TC-INT02 (review follow-up b): palette + NoData through the external overviews
def test_low_zoom_palette_tile_through_external_overviews(client: TestClient, geo_palette_large_nodata_tif: Path) -> None:
    raster_id = upload_id(client, geo_palette_large_nodata_tif)
    pixels = _low_zoom_tile(client, raster_id).reshape(-1, 4)
    opaque = pixels[pixels[:, 3] > 0]
    assert len(opaque) > 0 and len(opaque) < len(pixels)
    assert {tuple(p) for p in opaque.tolist()} <= set(PALETTE.values())  # nearest: classes are never blended
    z = 9
    assert pixel_at(client, raster_id, *geo_pixel(1024, 1024), z)[3] == 0  # NoData block is transparent
    assert pixel_at(client, raster_id, *geo_pixel(100, 100), z)[3] == 255


def test_low_zoom_gray_tile_through_external_overviews(client: TestClient, geo_uint16_large_nodata_tif: Path) -> None:
    raster_id = upload_id(client, geo_uint16_large_nodata_tif)
    assert _low_zoom_tile(client, raster_id)[..., 3].max() == 255
    z = 9
    assert pixel_at(client, raster_id, *geo_pixel(1024, 1024), z)[3] == 0
    left, right = pixel_at(client, raster_id, *geo_pixel(100, 100), z), pixel_at(client, raster_id, *geo_pixel(1900, 100), z)
    assert left[3] == 255 and right[3] == 255 and right[0] > left[0]  # the gradient survives the overview


# TC-INT02 (review follow-up c): a global raster whose bounds are clipped to the Web Mercator limits
def test_global_raster_tiles_are_fully_covered(client: TestClient, global_4326_tif: Path) -> None:
    raster_id = upload_id(client, global_4326_tif)
    assert meta(client, raster_id)["map"]["bounds"] == [-180.0, -85.051129, 180.0, 85.051129]
    world = fetch(client, raster_id, 0, 0, 0).convert("RGBA")
    assert world.size == (256, 256)
    assert world.getextrema()[3] == (255, 255)  # every pixel of the world tile carries data, edges included
    # Tiles on the clipped north and south edges of a deeper level are covered too, with no seam to the next tile.
    north, south = fetch(client, raster_id, 2, 1, 0).convert("RGBA"), fetch(client, raster_id, 2, 2, 3).convert("RGBA")
    assert north.getextrema()[3] == (255, 255) and south.getextrema()[3] == (255, 255)


# Review finding (INT-02): averaging a huge window of a Web Mercator raster took minutes at low zoom.
@pytest.mark.parametrize("fixture", ["geotiff_3857_tif", "geotiff_utm_tif", "geotiff_rgb_tif"])
def test_low_zoom_tiles_are_fast_in_every_crs(request: pytest.FixtureRequest, client: TestClient, fixture: str) -> None:
    import time

    raster_id = upload_id(client, request.getfixturevalue(fixture))
    info = meta(client, raster_id)
    west, south, east, north = info["map"]["bounds"]
    for z in (0, 1, 2, 3, 4, 6):
        _, x, y, _, _ = tile_and_pixel((west + east) / 2, (south + north) / 2, z)
        started = time.monotonic()
        image = fetch(client, raster_id, z, x, y)
        assert time.monotonic() - started < 3, f"z={z} took too long"
        assert image.size == (256, 256)


def test_raster_still_visible_just_beyond_the_averaged_levels(client: TestClient, geotiff_3857_tif: Path) -> None:
    raster_id = upload_id(client, geotiff_3857_tif)
    native = meta(client, raster_id)["map"]["maxZoom"]
    west, south, east, north = meta(client, raster_id)["map"]["bounds"]
    for z in (native - 5, native - 6, native - 7):  # averaged, nearest, nearest
        _, x, y, px, py = tile_and_pixel((west + east) / 2, (south + north) / 2, z)
        pixels = np.asarray(fetch(client, raster_id, z, x, y).convert("RGBA"))
        assert pixels[..., 3].max() == 255, f"the raster is not visible at z={z}"
