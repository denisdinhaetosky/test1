import io
from pathlib import Path

import numpy as np
import pytest
from PIL import Image
from rasterio.windows import Window

from app.config import Settings
from app.services.raster import choose_render, open_raster
from app.services.render import RENDER_VERSION, compute_stretch, fit_size, read_data, to_png


def test_render_version_is_two() -> None:  # CR-12: the default band choice changed
    assert RENDER_VERSION == 2


# TC-BE02-13
@pytest.mark.parametrize(
    ("args", "expected"),
    [((1000, 700, 512), (512, 358)), ((512, 100, 128), (128, 25)), ((300, 200, 512), (300, 200)),
     ((5000, 1, 512), (512, 1))],
)
def test_fit_size(args: tuple[int, int, int], expected: tuple[int, int]) -> None:
    assert fit_size(*args) == expected


# TC-BE02-03 (stretch part)
def test_uint16_stretch_excludes_nodata(gray_uint16_nodata_tif: Path, settings: Settings) -> None:
    with open_raster(gray_uint16_nodata_tif, settings) as src:
        spec = choose_render(src)
        data, valid = read_data(src, spec, fit_size(src.width, src.height, 512))
        full = src.read(1)
    stretch = compute_stretch(data, valid, spec.mode)
    assert stretch is not None and len(stretch) == 1
    expected_low, expected_high = np.percentile(full[full != 0], [2, 98])
    assert stretch[0]["min"] > 0
    assert stretch[0]["min"] == pytest.approx(expected_low, rel=0.02)
    assert stretch[0]["max"] == pytest.approx(expected_high, rel=0.02)


def test_read_data_marks_nodata_invalid(gray_uint16_nodata_tif: Path, settings: Settings) -> None:
    # Window 1:1 covering the NoData square at rows/cols 100..199.
    with open_raster(gray_uint16_nodata_tif, settings) as src:
        data, valid = read_data(src, choose_render(src), (300, 300), Window(0, 0, 300, 300))
    assert data.shape == (1, 300, 300)
    assert not valid[100:200, 100:200].any()
    assert valid[:100, :].all() and valid[200:, :].all()


def test_read_data_uses_alpha_as_mask(rgba_tif: Path, settings: Settings) -> None:
    with open_raster(rgba_tif, settings) as src:
        spec = choose_render(src)
        data, valid = read_data(src, spec, (src.width, src.height))
    assert data.shape == (3, 100, 200)
    assert not valid[:, :100].any()
    assert valid[:, 100:].all()


@pytest.mark.parametrize("fixture", ["rgb_nocrs_tif", "palette_tif"])
def test_no_stretch_for_uint8_and_palette(request: pytest.FixtureRequest, settings: Settings,
                                          fixture: str) -> None:
    with open_raster(request.getfixturevalue(fixture), settings) as src:
        spec = choose_render(src)
        data, valid = read_data(src, spec, fit_size(src.width, src.height, 512))
    assert compute_stretch(data, valid, spec.mode) is None


def test_stretch_edge_cases() -> None:
    data = np.full((1, 4, 4), 7, dtype=np.uint16)
    assert compute_stretch(data, np.zeros((4, 4), dtype=bool), "gray") == [{"min": 0.0, "max": 1.0}]
    assert compute_stretch(data, np.ones((4, 4), dtype=bool), "gray") == [{"min": 7.0, "max": 8.0}]
    floats = np.array([[[np.nan, 1.0], [2.0, 3.0]]], dtype=np.float32)
    result = compute_stretch(floats, np.ones((2, 2), dtype=bool), "gray")
    assert result is not None and 1.0 <= result[0]["min"] < result[0]["max"] <= 3.0


# --- to_png ---

def _png(png: bytes) -> Image.Image:
    return Image.open(io.BytesIO(png))


def _render(src, window: Window | None, out_size: tuple[int, int], stretch=None, use_stretch=False):
    """Render a window the way BE-03/BE-04 will: stretch from the thumbnail, then to_png."""
    spec = choose_render(src)
    if use_stretch and stretch is None:
        thumb, thumb_valid = read_data(src, spec, fit_size(src.width, src.height, 512))
        stretch = compute_stretch(thumb, thumb_valid, spec.mode)
    data, valid = read_data(src, spec, out_size, window)
    colormap = src.colormap(1) if spec.mode == "palette" else None
    return to_png(data, valid, spec.mode, stretch, colormap), stretch


# TC-BE02-04
def test_nodata_is_transparent_in_png(gray_uint16_nodata_tif: Path, settings: Settings) -> None:
    with open_raster(gray_uint16_nodata_tif, settings) as src:
        png, stretch = _render(src, Window(0, 0, 300, 300), (300, 300), use_stretch=True)
    assert stretch is not None
    image = _png(png)
    assert image.mode == "LA" and image.size == (300, 300)
    alpha = np.array(image)[..., 1]
    assert (alpha[100:200, 100:200] == 0).all()
    assert (alpha[:100] == 255).all() and (alpha[200:] == 255).all()


# TC-BE02-06 (render part)
def test_palette_colors_match_colormap(palette_tif: Path, settings: Settings) -> None:
    with open_raster(palette_tif, settings) as src:
        png, stretch = _render(src, None, (src.width, src.height))
        colormap = src.colormap(1)
    assert stretch is None
    image = _png(png)
    assert image.mode == "RGBA"
    pixels = np.array(image)
    for (row, col), index in {(10, 10): 0, (10, 50): 1, (50, 10): 2, (50, 50): 3}.items():
        assert tuple(pixels[row, col]) == tuple(colormap[index])


def test_palette_index_outside_colormap_is_transparent() -> None:
    data = np.array([[[0, 9]]], dtype=np.uint8)
    png = to_png(data, np.ones((1, 2), dtype=bool), "palette", None, {0: (255, 0, 0, 255)})
    pixels = np.array(_png(png))
    assert tuple(pixels[0, 0]) == (255, 0, 0, 255)
    assert pixels[0, 1, 3] == 0


# TC-BE02-07 (render part)
def test_alpha_band_makes_left_half_transparent(rgba_tif: Path, settings: Settings) -> None:
    with open_raster(rgba_tif, settings) as src:
        png, _ = _render(src, None, (src.width, src.height))
    image = _png(png)
    assert image.mode == "RGBA"
    alpha = np.array(image)[..., 3]
    assert (alpha[:, :100] == 0).all() and (alpha[:, 100:] == 255).all()


# TC-BE02-11
def test_same_source_value_gives_same_color_in_different_windows(
        gray_uint16_nodata_tif: Path, settings: Settings) -> None:
    # The gradient depends on the column only. Column 150 is x=150 in window A
    # (offset 0) and x=50 in window B (offset 100); both outputs must be equal.
    with open_raster(gray_uint16_nodata_tif, settings) as src:
        png_a, stretch = _render(src, Window(0, 300, 300, 300), (300, 300), use_stretch=True)
        png_b, _ = _render(src, Window(100, 300, 300, 300), (300, 300), stretch=stretch)
    a, b = np.array(_png(png_a)), np.array(_png(png_b))
    assert tuple(a[10, 150]) == tuple(b[10, 50])
    assert a[10, 150, 0] not in (0, 255)  # a mid-range value, so the check is meaningful


# TC-BE02-12
def test_uint8_rgb_keeps_pixel_values(rgb_nocrs_tif: Path, settings: Settings) -> None:
    window = Window(0, 0, 512, 512)
    with open_raster(rgb_nocrs_tif, settings) as src:
        png, stretch = _render(src, window, (512, 512))
        expected = src.read(window=window)
    assert stretch is None
    pixels = np.array(_png(png))
    assert np.array_equal(pixels[..., :3], np.moveaxis(expected, 0, -1))
    assert (pixels[..., 3] == 255).all()


def test_fallback_gray_png_is_la(two_band_tif: Path, settings: Settings) -> None:
    with open_raster(two_band_tif, settings) as src:
        png, stretch = _render(src, None, (src.width, src.height), use_stretch=True)
    assert stretch is not None and len(stretch) == 1
    assert _png(png).mode == "LA"


# --- Large integer and float64 values (acceptance review finding) -------------------------


@pytest.mark.filterwarnings("error")
def test_int32_values_keep_their_precision_in_the_stretch() -> None:
    # 2**24 + 1 and 2**24 + 3 are 2 apart; float32 would turn them into the same or a 4-step pair.
    base = 2**24
    data = np.array([[[base + 1, base + 2, base + 3]]], dtype=np.int32)
    valid = np.ones((1, 3), dtype=bool)
    png = to_png(data, valid, "gray", [{"min": float(base + 1), "max": float(base + 3)}])
    la = np.asarray(Image.open(io.BytesIO(png)))
    assert la[0, :, 0].tolist() == [0, 127, 255]


@pytest.mark.filterwarnings("error")
def test_float64_beyond_float32_range_renders_without_warnings() -> None:
    data = np.array([[[-1e300, 0.0, 1e300, 5e307]]], dtype=np.float64)
    valid = np.ones((1, 4), dtype=bool)
    stretch = compute_stretch(data, valid, "gray")
    assert stretch is not None
    png = to_png(data, valid, "gray", stretch)
    la = np.asarray(Image.open(io.BytesIO(png)))
    assert la.shape == (1, 4, 2)
    assert (la[..., 1] == 255).all()  # every pixel is valid, so opaque


@pytest.mark.filterwarnings("error")
def test_float64_extreme_range_does_not_overflow() -> None:
    # max - min itself exceeds the float64 range.
    data = np.array([[[-1.7e308, 1.7e308]]], dtype=np.float64)
    valid = np.ones((1, 2), dtype=bool)
    png = to_png(data, valid, "gray", [{"min": -1.7e308, "max": 1.7e308}])
    assert Image.open(io.BytesIO(png)).size == (2, 1)
