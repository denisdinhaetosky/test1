from pathlib import Path

import pytest

from app.config import Settings, get_settings
from app.errors import AppError
from app.services.raster import RenderSpec, choose_render, extract_metadata, open_raster


# TC-BE02-01
def test_metadata_plain_tiff(rgb_nocrs_tif: Path, settings: Settings) -> None:
    with open_raster(rgb_nocrs_tif, settings) as src:
        meta = extract_metadata(src)
    assert (meta["width"], meta["height"], meta["bandCount"]) == (1000, 700, 3)
    assert meta["crs"] is None
    assert meta["transform"] is None
    assert meta["colorInterp"] == ["red", "green", "blue"]


# TC-BE02-02
def test_metadata_geotiff(geotiff_rgb_tif: Path, settings: Settings) -> None:
    with open_raster(geotiff_rgb_tif, settings) as src:
        meta = extract_metadata(src)
    assert meta["crs"] == "EPSG:4326"
    assert meta["transform"] == pytest.approx([0.0001, 0, 103.6, 0, -0.0001, 1.47])
    assert meta["overviews"] == [2, 4]
    assert meta["blockShapes"] == [[256, 256]] * 3


# TC-BE02-03 (mode part), TC-BE02-05, TC-BE02-06 (mode part), TC-BE02-07 (mode part)
@pytest.mark.parametrize(
    ("fixture", "expected"),
    [
        ("rgb_nocrs_tif", RenderSpec("rgb", [1, 2, 3], "colorInterp")),
        ("rgba_tif", RenderSpec("rgba", [1, 2, 3], "colorInterp")),
        ("palette_tif", RenderSpec("palette", [1])),
        ("gray_uint16_nodata_tif", RenderSpec("gray", [1])),
        ("small_tif", RenderSpec("gray", [1])),
        ("multiband_undefined_tif", RenderSpec("rgb", [1, 2, 3], "bandOrder")),  # CR-12: 4 bands, no information
        ("two_band_tif", RenderSpec("fallback-gray", [1])),
    ],
)
def test_choose_render(request: pytest.FixtureRequest, settings: Settings, fixture: str,
                       expected: RenderSpec) -> None:
    with open_raster(request.getfixturevalue(fixture), settings) as src:
        assert choose_render(src) == expected


# TC-BE02-08
def test_complex_is_unsupported(complex_tif: Path, settings: Settings) -> None:
    with pytest.raises(AppError) as exc:
        open_raster(complex_tif, settings)
    assert (exc.value.code, exc.value.http_status) == ("UNSUPPORTED_RASTER", 422)


# TC-BE02-09
@pytest.mark.parametrize("fixture", ["corrupt_tif", "png_as_tif"])
def test_invalid_files(request: pytest.FixtureRequest, settings: Settings, fixture: str) -> None:
    with pytest.raises(AppError) as exc:
        open_raster(request.getfixturevalue(fixture), settings)
    assert (exc.value.code, exc.value.http_status) == ("INVALID_RASTER", 400)


# TC-BE02-10
def test_raster_too_large(rgb_nocrs_tif: Path, settings: Settings, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MAX_RASTER_DIMENSION", "500")
    with pytest.raises(AppError) as exc:
        open_raster(rgb_nocrs_tif, get_settings())
    assert (exc.value.code, exc.value.http_status) == ("RASTER_TOO_LARGE", 413)


def test_nan_nodata_is_reported_as_a_string(float_nan_nodata_tif: Path, settings: Settings) -> None:
    with open_raster(float_nan_nodata_tif, settings) as src:
        meta = extract_metadata(src)
    assert meta["nodata"] == "nan"
    assert meta["dtypes"] == ["float32"]
