"""Style parameters on the map tile URL (CR-07, BE-10)."""

import hashlib
import io
from pathlib import Path
from urllib.parse import urlencode

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image
from rasterio.enums import ColorInterp
from rio_tiler.io import Reader

from app.config import Settings
from app.services.map_tile import EMPTY_ETAG, EMPTY_PNG
from app.services.ramps import ramp_lut
from app.services.render import to_png
from app.services.storage import Storage
from tests.conftest import _geo_profile, _write
from tests.test_api_rasters import assert_error
from tests.test_map_tile import V, geo_pixel, meta, tile_and_pixel, tile_url, upload_id

UNKNOWN_ID = "00000000-0000-4000-8000-000000000000"
ALL_STYLE_PARAMS = ("mode", "bands", "min", "max", "ramp")


@pytest.fixture(scope="session")
def geo_two_level_tif(fixture_dir: Path) -> Path:
    """uint16 256 x 256: 1000 in the left half, 5000 in the right half, NoData (0) in the 32 x 32 north-west corner."""
    data = np.full((256, 256), 1000, dtype=np.uint16)
    data[:, 128:] = 5000
    data[:32, :32] = 0
    return _write(fixture_dir / "geo_two_level.tif", data[np.newaxis], nodata=0, **_geo_profile())


@pytest.fixture(scope="session")
def geo_three_band_tif(fixture_dir: Path) -> Path:
    """3 bands uint16 (not declared as RGB) 256 x 256; band n holds col + 100, col + 1000, col + 5000."""
    col = np.tile(np.arange(256, dtype=np.uint16), (256, 1))
    return _write(fixture_dir / "geo_three_band.tif", np.stack([col + 100, col + 1000, col + 5000]),
                  photometric="MINISBLACK", colorinterp=[ColorInterp.undefined] * 3, **_geo_profile())


@pytest.fixture(scope="session")
def geo_two_band_tif(fixture_dir: Path) -> Path:
    """2 bands uint16 (no colour information, so fallback-gray) 256 x 256; band n holds col + 100, col + 1000."""
    col = np.tile(np.arange(256, dtype=np.uint16), (256, 1))
    return _write(fixture_dir / "geo_two_band.tif", np.stack([col + 100, col + 1000]),
                  photometric="MINISBLACK", colorinterp=[ColorInterp.undefined] * 2, **_geo_profile())


def styled_url(raster_id: str, z: int, x: int, y: int, v: str | None = V, **params: str) -> str:
    query = {**({"v": v} if v else {}), **params}
    return f"/api/rasters/{raster_id}/map-tiles/{z}/{x}/{y}.png?{urlencode(query)}"


def styled_pixel(client: TestClient, raster_id: str, col: float, row: float, **params: str) -> tuple[int, ...]:
    """RGBA of the tile pixel that shows source pixel (col, row) of an EPSG:4326 fixture, at the raster's max zoom."""
    z = meta(client, raster_id)["map"]["maxZoom"]
    z, x, y, px, py = tile_and_pixel(*geo_pixel(col, row), z)
    response = client.get(styled_url(raster_id, z, x, y, **params))
    assert response.status_code == 200, response.text
    return Image.open(io.BytesIO(response.content)).convert("RGBA").getpixel((px, py))


def near(actual: tuple[int, ...], expected: tuple[int, ...], tolerance: int = 2) -> bool:
    return all(abs(a - e) <= tolerance for a, e in zip(actual, expected))


def center_tile(client: TestClient, raster_id: str) -> tuple[int, int, int]:
    info = meta(client, raster_id)
    west, south, east, north = info["map"]["bounds"]
    z, x, y, _, _ = tile_and_pixel((west + east) / 2, (south + north) / 2, info["map"]["maxZoom"])
    return z, x, y


# TC-BE10-01: no style parameter -> exactly what the default path rendered before CR-07
@pytest.mark.parametrize("fixture", ["geo_uint16_nodata_tif", "geo_palette_tif", "geo_rgba_tif", "geo_three_band_tif"])
def test_default_tile_is_byte_identical_to_the_stored_render(
    request: pytest.FixtureRequest, client: TestClient, storage: Storage, fixture: str
) -> None:
    path = request.getfixturevalue(fixture)
    raster_id = upload_id(client, path)
    z, x, y = center_tile(client, raster_id)
    render = meta(client, raster_id)["render"]
    palette = render["mode"] == "palette"
    with Reader(str(storage.original_path(raster_id))) as src:  # the pre-CR-07 recipe, written out independently
        image = src.tile(x, y, z, tilesize=256, indexes=tuple(render["bands"]),
                         resampling_method="nearest" if palette else "average",
                         reproject_method="nearest" if palette else "bilinear")
        colormap = src.dataset.colormap(1) if palette else None
    data = np.asarray(image.data)
    valid = np.asarray(image.mask) > 0
    if np.issubdtype(data.dtype, np.floating):
        valid &= ~np.isnan(data).any(axis=0)
    expected = to_png(data, valid, render["mode"], render["stretch"], colormap)
    for url in (tile_url(raster_id, z, x, y), tile_url(raster_id, z, x, y, v=None)):
        response = client.get(url)
        assert response.status_code == 200
        assert response.content == expected
    assert client.get(tile_url(raster_id, z, x, y)).headers["cache-control"] == "public, max-age=31536000, immutable"
    assert client.get(tile_url(raster_id, z, x, y, v=None)).headers["cache-control"] == "no-cache"
    assert (storage.raster_dir(raster_id) / "cache" / "map-tiles" / V / str(z) / str(x) / f"{y}.png").is_file()


def test_unrelated_query_parameters_do_not_make_a_styled_tile(client: TestClient, storage: Storage,
                                                              geo_uint16_nodata_tif: Path) -> None:
    raster_id = upload_id(client, geo_uint16_nodata_tif)
    z, x, y = center_tile(client, raster_id)
    plain = client.get(tile_url(raster_id, z, x, y))
    other = client.get(tile_url(raster_id, z, x, y) + "&foo=bar&size=9")
    assert other.status_code == 200 and other.content == plain.content


# TC-BE10-02
def test_gray_and_inverted_follow_min_max(client: TestClient, geo_two_level_tif: Path) -> None:
    raster_id = upload_id(client, geo_two_level_tif)
    low, high = (60, 128), (200, 128)  # (col, row) in the 1000 half and in the 5000 half
    gray = {"mode": "gray", "bands": "1", "min": "1000", "max": "5000"}
    assert styled_pixel(client, raster_id, *low, **gray) == (0, 0, 0, 255)
    assert styled_pixel(client, raster_id, *high, **gray) == (255, 255, 255, 255)
    inverted = {**gray, "mode": "gray-inverted"}
    assert styled_pixel(client, raster_id, *low, **inverted) == (255, 255, 255, 255)
    assert styled_pixel(client, raster_id, *high, **inverted) == (0, 0, 0, 255)
    middle = {**gray, "min": "0", "max": "10000"}  # 1000 -> 25, 5000 -> 127
    assert near(styled_pixel(client, raster_id, *low, **middle), (25, 25, 25, 255), 1)
    assert near(styled_pixel(client, raster_id, *high, **middle), (127, 127, 127, 255), 1)


# TC-BE10-03
def test_rgb_uses_one_shared_range_for_the_three_bands(client: TestClient, geo_three_band_tif: Path) -> None:
    raster_id = upload_id(client, geo_three_band_tif)
    col = 100  # the three bands hold 200, 1100 and 5100 here
    shared = {"mode": "rgb", "min": "0", "max": "10000"}
    assert near(styled_pixel(client, raster_id, col, 128, bands="1,2,3", **shared), (5, 28, 130, 255))
    assert near(styled_pixel(client, raster_id, col, 128, bands="3,2,1", **shared), (130, 28, 5, 255))
    assert near(styled_pixel(client, raster_id, col, 128, bands="2,2,2", **shared), (28, 28, 28, 255))


# TC-BE10-04
def test_ramp_ends_match_the_first_and_last_color(client: TestClient, geo_two_level_tif: Path) -> None:
    raster_id = upload_id(client, geo_two_level_tif)
    for ramp_id in ("viridis", "spectral"):
        lut = ramp_lut(ramp_id)
        params = {"mode": "ramp", "bands": "1", "min": "1000", "max": "5000", "ramp": ramp_id}
        assert styled_pixel(client, raster_id, 60, 128, **params) == (*map(int, lut[0]), 255)
        assert styled_pixel(client, raster_id, 200, 128, **params) == (*map(int, lut[255]), 255)
    halfway = styled_pixel(client, raster_id, 200, 128, mode="ramp", bands="1", min="1000", max="9000", ramp="viridis")
    assert near(halfway[:3], tuple(int(c) for c in ramp_lut("viridis")[127]), 2)  # 5000 is halfway in 1000..9000


# TC-BE10-05: every mode works on every kind of raster
def test_any_mode_on_any_raster(client: TestClient, geo_two_level_tif: Path, geotiff_rgb_tif: Path,
                                geo_palette_tif: Path) -> None:
    one_band = upload_id(client, geo_two_level_tif)
    assert styled_pixel(client, one_band, 200, 128, mode="rgb", bands="1,1,1", min="1000", max="5000") == (255, 255, 255, 255)
    rgb = upload_id(client, geotiff_rgb_tif)
    pixel = styled_pixel(client, rgb, 300, 300, mode="ramp", bands="2", min="0", max="255", ramp="inferno")
    assert pixel[3] == 255 and pixel[:3] in {tuple(int(c) for c in row) for row in ramp_lut("inferno")}
    palette = upload_id(client, geo_palette_tif)  # class index 0 at (8, 8) and 1 at (40, 8)
    gray = {"mode": "gray", "bands": "1", "min": "0", "max": "3"}
    assert near(styled_pixel(client, palette, 8, 8, **gray), (0, 0, 0, 255), 1)
    assert near(styled_pixel(client, palette, 40, 8, **gray), (85, 85, 85, 255), 1)
    # and palette itself, which needs no other parameter
    assert styled_pixel(client, palette, 8, 8, mode="palette") == (255, 0, 0, 255)
    assert styled_pixel(client, palette, 40, 8, mode="palette") == (0, 255, 0, 255)


# TC-BE10-06
def test_default_stretch_when_min_max_are_absent(client: TestClient, storage: Storage, geo_two_band_tif: Path) -> None:
    raster_id = upload_id(client, geo_two_band_tif)
    assert meta(client, raster_id)["render"]["mode"] == "fallback-gray"
    metadata = storage.load_metadata(raster_id)
    metadata["render"]["stretch"] = [{"min": 0.0, "max": 1000.0}]  # distinguishable from any P2-98
    storage.save_metadata(raster_id, metadata)
    # mode and band are the upload's (gray, band 1): the stretch stored at upload is used -> value 200 maps to 51
    assert near(styled_pixel(client, raster_id, 100, 128, mode="gray", bands="1"), (51, 51, 51, 255), 2)
    # another band: P2-98 of that band (about 1005..1250 for band 2) -> value 1100 maps to about 99
    assert near(styled_pixel(client, raster_id, 100, 128, mode="gray", bands="2"), (99, 99, 99, 255), 8)
    # same band but another mode: also P2-98 of band 1 (about 105..350) -> value 200 maps to about 99
    assert near(styled_pixel(client, raster_id, 100, 128, mode="gray-inverted", bands="1"), (156, 156, 156, 255), 8)
    assert styled_pixel(client, raster_id, 2, 128, mode="gray", bands="2")[:3] == (0, 0, 0)  # below P2: clipped


# TC-BE10-07
@pytest.mark.parametrize("params", [
    {"mode": "xyz", "bands": "1"},
    {"bands": "1"},  # style parameters without a mode
    {"min": "0", "max": "9"},
    {"mode": "gray"},  # bands missing
    {"mode": "gray", "bands": "9"},
    {"mode": "gray", "bands": "0"},
    {"mode": "gray", "bands": "1,2,3"},
    {"mode": "gray", "bands": "a"},
    {"mode": "gray", "bands": "01"},
    {"mode": "rgb", "bands": "1,2"},
    {"mode": "rgb", "bands": "1,2,4"},
    {"mode": "gray", "bands": "1", "min": "5", "max": "5"},
    {"mode": "gray", "bands": "1", "min": "9", "max": "3"},
    {"mode": "gray", "bands": "1", "min": "nan", "max": "1"},
    {"mode": "gray", "bands": "1", "min": "0", "max": "inf"},
    {"mode": "gray", "bands": "1", "min": "1e39", "max": "1e40"},
    {"mode": "gray", "bands": "1", "min": "0x1", "max": "9"},
    {"mode": "gray", "bands": "1", "min": "1_0", "max": "99"},
    {"mode": "gray", "bands": "1", "min": "0"},  # max missing
    {"mode": "gray", "bands": "1", "max": "9"},  # min missing
    {"mode": "ramp", "bands": "1"},  # ramp missing
    {"mode": "ramp", "bands": "1", "ramp": "foo"},
    {"mode": "gray", "bands": "1", "ramp": "viridis"},  # ramp only with mode=ramp
    {"mode": "palette", "bands": "1"},
    {"mode": "palette", "min": "0", "max": "9"},
    {"mode": "palette", "ramp": "viridis"},
    {"mode": "palette"},  # this raster has no colormap
])
def test_invalid_style_parameters(client: TestClient, geo_three_band_tif: Path, params: dict[str, str]) -> None:
    raster_id = upload_id(client, geo_three_band_tif)
    z, x, y = center_tile(client, raster_id)
    response = client.get(styled_url(raster_id, z, x, y, **params))
    assert_error(response, 422, "INVALID_RENDER_PARAMS")
    detail = response.json()["detail"]
    assert "/app" not in detail and "Traceback" not in detail and "storage" not in detail


def test_checks_run_in_the_order_of_the_default_path(client: TestClient, rgb_nocrs_tif: Path,
                                                    geo_three_band_tif: Path) -> None:
    bad = {"mode": "xyz"}
    assert_error(client.get(styled_url(UNKNOWN_ID, 0, 0, 0, **bad)), 404, "RASTER_NOT_FOUND")
    no_crs = upload_id(client, rgb_nocrs_tif)  # not displayable on the map
    assert_error(client.get(styled_url(no_crs, 0, 0, 0, **bad)), 422, "RASTER_NOT_MAP_DISPLAYABLE")
    raster_id = upload_id(client, geo_three_band_tif)
    assert_error(client.get(styled_url(raster_id, 1, 5, 0, **bad)), 404, "TILE_OUT_OF_RANGE")
    z, x, y = center_tile(client, raster_id)
    assert_error(client.get(styled_url(raster_id, z, x, y, **bad)), 422, "INVALID_RENDER_PARAMS")
    far = tile_and_pixel(-76.0, -1.4, 5)[:3]  # outside the raster, but a bad style is still refused
    assert_error(client.get(styled_url(raster_id, *far, **bad)), 422, "INVALID_RENDER_PARAMS")


# TC-BE10-08
def test_styled_tiles_are_not_cached_on_disk(client: TestClient, storage: Storage, geo_two_level_tif: Path) -> None:
    raster_id = upload_id(client, geo_two_level_tif)
    z, x, y = center_tile(client, raster_id)
    params = {"mode": "gray", "bands": "1", "min": "1000", "max": "5000"}
    first = client.get(styled_url(raster_id, z, x, y, **params))
    assert first.status_code == 200
    assert not (storage.raster_dir(raster_id) / "cache" / "map-tiles").exists()
    assert client.get(tile_url(raster_id, z, x, y)).status_code == 200  # the default tile is still cached
    assert (storage.raster_dir(raster_id) / "cache" / "map-tiles" / V / str(z) / str(x) / f"{y}.png").is_file()
    cached_files = [p for p in (storage.raster_dir(raster_id) / "cache" / "map-tiles").rglob("*") if p.is_file()]
    assert len(cached_files) == 1
    assert first.headers["cache-control"] == "public, max-age=31536000, immutable"
    assert client.get(styled_url(raster_id, z, x, y, v="r1-m0", **params)).headers["cache-control"] == "no-cache"
    assert client.get(styled_url(raster_id, z, x, y, v=None, **params)).headers["cache-control"] == "no-cache"
    expected_etag = f'"{hashlib.sha256(first.content).hexdigest()[:32]}"'
    assert first.headers["etag"] == expected_etag
    again = client.get(styled_url(raster_id, z, x, y, **params), headers={"If-None-Match": expected_etag})
    assert again.status_code == 304
    other = client.get(styled_url(raster_id, z, x, y, **{**params, "mode": "gray-inverted"}))
    assert other.headers["etag"] != first.headers["etag"]


# TC-BE10-09
@pytest.mark.parametrize("params", [
    {"mode": "gray", "bands": "1", "min": "1000", "max": "5000"},
    {"mode": "gray-inverted", "bands": "1"},
    {"mode": "rgb", "bands": "1,1,1", "min": "0", "max": "9000"},
    {"mode": "ramp", "bands": "1", "ramp": "terrain"},
])
def test_nodata_is_transparent_in_every_mode(client: TestClient, geo_two_level_tif: Path, params: dict[str, str]) -> None:
    raster_id = upload_id(client, geo_two_level_tif)
    assert styled_pixel(client, raster_id, 10, 10, **params)[3] == 0  # the NoData corner
    assert styled_pixel(client, raster_id, 200, 200, **params)[3] == 255


def test_tile_outside_the_raster_is_the_shared_empty_tile(client: TestClient, geo_two_level_tif: Path) -> None:
    raster_id = upload_id(client, geo_two_level_tif)
    z, x, y, _, _ = tile_and_pixel(-76.0, -1.4, 5)
    response = client.get(styled_url(raster_id, z, x, y, mode="gray", bands="1", min="0", max="9"))
    assert response.status_code == 200
    assert response.content == EMPTY_PNG and response.headers["etag"] == EMPTY_ETAG


def test_styled_tile_is_a_256_px_png(client: TestClient, geo_two_level_tif: Path, settings: Settings) -> None:
    raster_id = upload_id(client, geo_two_level_tif)
    z, x, y = center_tile(client, raster_id)
    response = client.get(styled_url(raster_id, z, x, y, mode="ramp", bands="1", ramp="viridis"))
    image = Image.open(io.BytesIO(response.content))
    assert response.headers["content-type"] == "image/png" and image.size == (256, 256) and image.mode == "RGBA"


# TC-BE18-01: one number is the same as the same number for every band (byte for byte)
def test_one_value_equals_the_same_value_per_band(client: TestClient, geo_three_band_tif: Path) -> None:
    raster_id = upload_id(client, geo_three_band_tif)
    z, x, y = center_tile(client, raster_id)
    shared = client.get(styled_url(raster_id, z, x, y, mode="rgb", bands="1,2,3", min="0", max="10000"))
    each = client.get(styled_url(raster_id, z, x, y, mode="rgb", bands="1,2,3", min="0,0,0", max="10000,10000,10000"))
    assert shared.status_code == each.status_code == 200
    assert shared.content == each.content


# TC-BE18-02: every band gets its own range, in the order of `bands`
def test_rgb_with_a_range_per_band(client: TestClient, geo_three_band_tif: Path) -> None:
    raster_id = upload_id(client, geo_three_band_tif)
    col = 100  # the three bands hold 200, 1100 and 5100 here
    ranges = {"mode": "rgb", "min": "0,1000,5000", "max": "1000,2000,6000"}
    assert near(styled_pixel(client, raster_id, col, 128, bands="1,2,3", **ranges), (51, 26, 26, 255))
    swapped = {"mode": "rgb", "min": "5000,1000,0", "max": "6000,2000,1000"}  # same ranges, bands reversed
    assert near(styled_pixel(client, raster_id, col, 128, bands="3,2,1", **swapped), (26, 26, 51, 255))
    below = {"mode": "rgb", "min": "300,0,0", "max": "400,10000,10000"}  # band 1 (200) is under its own minimum
    assert styled_pixel(client, raster_id, col, 128, bands="1,2,3", **below)[0] == 0


# TC-BE18-03
@pytest.mark.parametrize("params", [
    {"mode": "rgb", "bands": "1,2,3", "min": "0,0", "max": "9,9"},  # two values for three bands
    {"mode": "rgb", "bands": "1,2,3", "min": "0,0,0,0", "max": "9,9,9,9"},
    {"mode": "gray", "bands": "1", "min": "0,0,0", "max": "9,9,9"},  # three values for one band
    {"mode": "gray", "bands": "1", "min": "0,0", "max": "9,9"},
    {"mode": "rgb", "bands": "1,2,3", "min": "0", "max": "9,9,9"},  # min and max differ in length
    {"mode": "rgb", "bands": "1,2,3", "min": "0,0,0", "max": "9"},
    {"mode": "rgb", "bands": "1,2,3", "min": "0,5,0", "max": "9,5,9"},  # one pair with min == max
    {"mode": "rgb", "bands": "1,2,3", "min": "0,9,0", "max": "9,3,9"},  # one pair with min > max
    {"mode": "rgb", "bands": "1,2,3", "min": "0,,0", "max": "9,9,9"},  # empty item
    {"mode": "rgb", "bands": "1,2,3", "min": "0,a,0", "max": "9,9,9"},
    {"mode": "rgb", "bands": "1,2,3", "min": "0,0,0,", "max": "9,9,9"},
    {"mode": "rgb", "bands": "1,2,3", "min": "0,0,0", "max": "9,9,1e39"},
])
def test_invalid_per_band_ranges(client: TestClient, geo_three_band_tif: Path, params: dict[str, str]) -> None:
    raster_id = upload_id(client, geo_three_band_tif)
    z, x, y = center_tile(client, raster_id)
    response = client.get(styled_url(raster_id, z, x, y, **params))
    assert_error(response, 422, "INVALID_RENDER_PARAMS")
    detail = response.json()["detail"]
    assert ("min" in detail or "max" in detail) and "/app" not in detail and "Traceback" not in detail


# TC-BE18-04: without min/max a combination other than the upload's is stretched band by band
def test_fallback_stretch_is_p2_98_of_each_band(client: TestClient, storage: Storage, geo_three_band_tif: Path,
                                                geotiff_rgb_tif: Path) -> None:
    raster_id = upload_id(client, geo_three_band_tif)
    col = 100
    values = (5100, 1100, 200)  # bands 3, 2, 1 at this column
    expected = []
    for band, value in zip((3, 2, 1), values):
        p = client.get(f"/api/rasters/{raster_id}/stats", params={"bands": str(band)}).json()["presets"]["p2_98"]
        expected.append(round(min(max((value - p["min"]) / (p["max"] - p["min"]), 0), 1) * 255))
    pixel = styled_pixel(client, raster_id, col, 128, mode="rgb", bands="3,2,1")
    assert near(pixel, (*expected, 255), 3)
    # the three ranges differ, so a pooled range would give other colours
    assert len({tuple(client.get(f"/api/rasters/{raster_id}/stats", params={"bands": str(b)}).json()["presets"]["p2_98"].values())
                for b in (1, 2, 3)}) == 3
    # the combination of the upload (rgb, bands 1,2,3) keeps the stretch stored at upload
    rgb_id = upload_id(client, geotiff_rgb_tif)
    assert meta(client, rgb_id)["render"]["mode"] == "rgb"
    metadata = storage.load_metadata(rgb_id)
    bands = metadata["render"]["bands"]
    metadata["render"]["stretch"] = [{"min": 0.0, "max": 510.0}] * 3  # not a P2-98 of anything
    storage.save_metadata(rgb_id, metadata)
    stored = styled_pixel(client, rgb_id, 300, 300, mode="rgb", bands=",".join(map(str, bands)))
    plain = styled_pixel(client, rgb_id, 300, 300, mode="rgb", bands=",".join(map(str, bands)), min="0", max="510")
    assert stored == plain
