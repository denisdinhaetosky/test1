"""Shared fixtures: settings/storage on tmp_path and synthetic TIFF files.

TIFFs are generated with rasterio at test time; no binary files are committed.
"""

import random
import warnings
from pathlib import Path

import numpy as np
import pytest
import rasterio
from PIL import Image
from rasterio.enums import ColorInterp, Resampling
from rasterio.errors import NotGeoreferencedWarning
from rasterio.transform import from_origin

from app.config import Settings, get_settings
from app.services.storage import Storage

TILE = 512


def tile_color(x: int, y: int) -> tuple[int, int, int]:
    """Distinct, deterministic RGB colour of application tile (x, y) in ``rgb_nocrs_tif``."""
    return (40 + 100 * x, 40 + 100 * y, 220 - 60 * (x + y))


def open_raster(path: Path) -> rasterio.DatasetReader:
    """Open a fixture without the NotGeoreferencedWarning that plain TIFFs trigger."""
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", NotGeoreferencedWarning)
        return rasterio.open(path)


def _write(path: Path, data: np.ndarray, **profile) -> Path:
    count = data.shape[0]
    base = {"driver": "GTiff", "width": data.shape[2], "height": data.shape[1], "count": count, "dtype": data.dtype}
    colorinterp = profile.pop("colorinterp", None)
    colormap = profile.pop("colormap", None)
    overviews = profile.pop("overviews", None)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", NotGeoreferencedWarning)
        with rasterio.open(path, "w", **base, **profile) as dst:
            dst.write(data)
            if colorinterp is not None:
                dst.colorinterp = colorinterp
            if colormap is not None:
                dst.write_colormap(1, colormap)
            if overviews:
                dst.build_overviews(overviews, Resampling.average)
    return path


@pytest.fixture
def settings(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Settings:
    monkeypatch.setenv("STORAGE_DIR", str(tmp_path / "storage"))
    return get_settings()


@pytest.fixture
def storage(settings: Settings) -> Storage:
    return Storage(settings.storage_dir)


@pytest.fixture(scope="session")
def fixture_dir(tmp_path_factory: pytest.TempPathFactory) -> Path:
    return tmp_path_factory.mktemp("rasters")


@pytest.fixture(scope="session")
def rgb_nocrs_tif(fixture_dir: Path) -> Path:
    width, height = 1000, 700
    data = np.zeros((3, height, width), dtype=np.uint8)
    for ty in range((height + TILE - 1) // TILE):
        for tx in range((width + TILE - 1) // TILE):
            for band, value in enumerate(tile_color(tx, ty)):
                data[band, ty * TILE : (ty + 1) * TILE, tx * TILE : (tx + 1) * TILE] = value
    return _write(fixture_dir / "rgb_nocrs.tif", data, photometric="RGB")


@pytest.fixture(scope="session")
def geotiff_rgb_tif(fixture_dir: Path) -> Path:
    size = 1024
    yy, xx = np.mgrid[0:size, 0:size]
    data = np.stack([xx % 256, yy % 256, (xx + yy) % 256]).astype(np.uint8)
    return _write(
        fixture_dir / "geotiff_rgb.tif",
        data,
        photometric="RGB",
        crs="EPSG:4326",
        transform=from_origin(103.6, 1.47, 0.0001, 0.0001),
        tiled=True,
        blockxsize=256,
        blockysize=256,
        overviews=[2, 4],
    )


@pytest.fixture(scope="session")
def gray_uint16_nodata_tif(fixture_dir: Path) -> Path:
    width, height = 1000, 700
    row = np.linspace(1000, 5000, width).astype(np.uint16)
    data = np.tile(row, (height, 1))
    data[100:200, 100:200] = 0
    return _write(fixture_dir / "gray_uint16_nodata.tif", data[np.newaxis], nodata=0)


@pytest.fixture(scope="session")
def float_nan_nodata_tif(fixture_dir: Path) -> Path:
    data = np.tile(np.linspace(0, 1, 200, dtype=np.float32), (100, 1))
    data[20:40, 20:40] = np.nan
    return _write(fixture_dir / "float_nan_nodata.tif", data[np.newaxis], nodata=float("nan"))


@pytest.fixture(scope="session")
def multiband_undefined_tif(fixture_dir: Path) -> Path:
    # GDAL always reports band 1 of a MINISBLACK GTiff as gray; bands 2-4 stay undefined.
    # The point of this fixture is "multi-band without R/G/B", which still holds.
    data = np.arange(4 * 64 * 64, dtype=np.uint16).reshape(4, 64, 64)
    return _write(
        fixture_dir / "multiband_undefined.tif",
        data,
        photometric="MINISBLACK",
        colorinterp=[ColorInterp.undefined] * 4,
    )


@pytest.fixture(scope="session")
def two_band_tif(fixture_dir: Path) -> Path:
    """2 bands without colour information: too few for an RGB composite, so it stays fallback-gray (CR-12)."""
    data = np.arange(2 * 64 * 64, dtype=np.uint16).reshape(2, 64, 64)
    return _write(fixture_dir / "two_band.tif", data, photometric="MINISBLACK", colorinterp=[ColorInterp.undefined] * 2)


@pytest.fixture(scope="session")
def rgba_tif(fixture_dir: Path) -> Path:
    width, height = 200, 100
    data = np.full((4, height, width), 180, dtype=np.uint8)
    data[3, :, : width // 2] = 0
    data[3, :, width // 2 :] = 255
    return _write(
        fixture_dir / "rgba.tif",
        data,
        photometric="RGB",
        alpha="YES",
        colorinterp=[ColorInterp.red, ColorInterp.green, ColorInterp.blue, ColorInterp.alpha],
    )


PALETTE = {
    0: (255, 0, 0, 255),
    1: (0, 255, 0, 255),
    2: (0, 0, 255, 255),
    3: (255, 255, 0, 255),
}


@pytest.fixture(scope="session")
def palette_tif(fixture_dir: Path) -> Path:
    data = np.zeros((64, 64), dtype=np.uint8)
    data[:32, 32:] = 1
    data[32:, :32] = 2
    data[32:, 32:] = 3
    return _write(fixture_dir / "palette.tif", data[np.newaxis], photometric="PALETTE", colormap=PALETTE)


@pytest.fixture(scope="session")
def small_tif(fixture_dir: Path) -> Path:
    data = (np.arange(300 * 200) % 256).astype(np.uint8).reshape(1, 200, 300)
    return _write(fixture_dir / "small.tif", data)


@pytest.fixture(scope="session")
def complex_tif(fixture_dir: Path) -> Path:
    data = (np.ones((1, 16, 16)) * (1 + 2j)).astype(np.complex64)
    return _write(fixture_dir / "complex.tif", data)


@pytest.fixture(scope="session")
def corrupt_tif(fixture_dir: Path) -> Path:
    path = fixture_dir / "corrupt.tif"
    path.write_bytes(random.Random(0).randbytes(4096))
    return path


@pytest.fixture(scope="session")
def png_as_tif(fixture_dir: Path) -> Path:
    path = fixture_dir / "png_as.tif"
    Image.new("RGB", (32, 32), (10, 20, 30)).save(path, format="PNG")
    return path


@pytest.fixture
def client(settings: Settings):
    """TestClient on a fresh tmp storage dir (settings fixture sets STORAGE_DIR)."""
    from fastapi.testclient import TestClient

    from app.main import app

    return TestClient(app)


@pytest.fixture(scope="session")
def striped_2048_tif(fixture_dir: Path) -> Path:
    """RGB, 2048 x 2048, striped, no overviews: large enough to get external overviews."""
    yy, xx = np.mgrid[0:2048, 0:2048]
    data = np.stack([xx % 256, yy % 256, (xx + yy) % 256]).astype(np.uint8)
    return _write(fixture_dir / "striped_2048.tif", data, photometric="RGB")


@pytest.fixture(scope="session")
def palette_large_tif(fixture_dir: Path) -> Path:
    """Palette raster, 2048 x 2048, no overviews. Class indexes 0..3 only."""
    yy, xx = np.mgrid[0:2048, 0:2048]
    data = (((xx // 64) + (yy // 64)) % 4).astype(np.uint8)
    return _write(fixture_dir / "palette_large.tif", data[np.newaxis], photometric="PALETTE", colormap=PALETTE)


# --- Georeferenced fixtures for the map viewer (CR-04) ---


def _rgb_geotiff(path: Path, size: int, *, count: int = 3, **profile) -> Path:
    data = np.full((count, size, size), 120, dtype=np.uint8)
    return _write(path, data, photometric="RGB" if count == 3 else "MINISBLACK", **profile)


@pytest.fixture(scope="session")
def geotiff_3857_tif(fixture_dir: Path) -> Path:
    """512 x 512, 20 m pixels, EPSG:3857, around Hanoi (same origin as the SH-02 sample)."""
    return _rgb_geotiff(fixture_dir / "geotiff_3857.tif", 512, crs="EPSG:3857",
                        transform=from_origin(11_760_000, 2_420_000, 20, 20))


@pytest.fixture(scope="session")
def geotiff_utm_tif(fixture_dir: Path) -> Path:
    """256 x 256, 10 m pixels, EPSG:32648 (UTM 48N), Cambodia."""
    return _rgb_geotiff(fixture_dir / "geotiff_utm.tif", 256, crs="EPSG:32648",
                        transform=from_origin(500000, 1500000, 10, 10))


@pytest.fixture(scope="session")
def geotiff_4326_10m_tif(fixture_dir: Path) -> Path:
    """Around Singapore, about 10 m pixels (0.0001 deg is about 11 m)."""
    return _rgb_geotiff(fixture_dir / "geotiff_4326_10m.tif", 256, crs="EPSG:4326",
                        transform=from_origin(103.6, 1.47, 0.0001, 0.0001))


@pytest.fixture(scope="session")
def geotiff_4326_1m_tif(fixture_dir: Path) -> Path:
    """Same area as ``geotiff_4326_10m_tif`` but about 1 m pixels."""
    return _rgb_geotiff(fixture_dir / "geotiff_4326_1m.tif", 256, crs="EPSG:4326",
                        transform=from_origin(103.6, 1.47, 0.00001, 0.00001))


@pytest.fixture(scope="session")
def gcps_only_tif(fixture_dir: Path) -> Path:
    from rasterio.control import GroundControlPoint

    data = np.full((3, 64, 64), 120, dtype=np.uint8)
    gcps = [GroundControlPoint(row=r, col=c, x=103.6 + c * 0.001, y=1.47 - r * 0.001)
            for r, c in [(0, 0), (0, 63), (63, 0), (63, 63)]]
    path = fixture_dir / "gcps_only.tif"
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        with rasterio.open(path, "w", driver="GTiff", width=64, height=64, count=3, dtype="uint8",
                           photometric="RGB") as dst:
            dst.write(data)
            dst.gcps = (gcps, rasterio.crs.CRS.from_epsg(4326))
    return path


@pytest.fixture(scope="session")
def crs_identity_transform_tif(fixture_dir: Path) -> Path:
    return _rgb_geotiff(fixture_dir / "crs_identity.tif", 64, crs="EPSG:4326")


@pytest.fixture(scope="session")
def antimeridian_tif(fixture_dir: Path) -> Path:
    """EPSG:4326 from lon 179.5 to 180.5."""
    return _rgb_geotiff(fixture_dir / "antimeridian.tif", 100, crs="EPSG:4326",
                        transform=from_origin(179.5, 1.0, 0.01, 0.01))


@pytest.fixture(scope="session")
def polar_tif(fixture_dir: Path) -> Path:
    """EPSG:4326, lat 86 to 89: entirely beyond the Web Mercator limit."""
    return _rgb_geotiff(fixture_dir / "polar.tif", 100, crs="EPSG:4326",
                        transform=from_origin(10.0, 89.0, 0.01, 0.03))


@pytest.fixture(scope="session")
def global_4326_tif(fixture_dir: Path) -> Path:
    """EPSG:4326 covering lon -180..180 and lat -90..90."""
    data = np.full((3, 90, 180), 120, dtype=np.uint8)
    return _write(fixture_dir / "global_4326.tif", data, photometric="RGB", crs="EPSG:4326",
                  transform=from_origin(-180, 90, 2, 2))


# --- Georeferenced fixtures for map tiles (CR-04, BE-07): EPSG:4326, 256 x 256 px, 0.0001 deg pixels ---

GEO_ORIGIN = (103.6, 1.47)
GEO_RES = 0.0001


def _geo_profile(**extra) -> dict:
    return {"crs": "EPSG:4326", "transform": from_origin(*GEO_ORIGIN, GEO_RES, GEO_RES), **extra}


@pytest.fixture(scope="session")
def geo_uint16_nodata_tif(fixture_dir: Path) -> Path:
    """1 band uint16, NoData = 0 in rows/cols 64..127; elsewhere values 1000..5000 (gray)."""
    data = np.tile(np.linspace(1000, 5000, 256).astype(np.uint16), (256, 1))
    data[64:128, 64:128] = 0
    return _write(fixture_dir / "geo_uint16_nodata.tif", data[np.newaxis], nodata=0, **_geo_profile())


@pytest.fixture(scope="session")
def geo_float_nan_tif(fixture_dir: Path) -> Path:
    data = np.tile(np.linspace(0, 1, 256, dtype=np.float32), (256, 1))
    data[64:128, 64:128] = np.nan
    return _write(fixture_dir / "geo_float_nan.tif", data[np.newaxis], nodata=float("nan"), **_geo_profile())


@pytest.fixture(scope="session")
def geo_rgba_tif(fixture_dir: Path) -> Path:
    """Alpha 0 on the left half (cols 0..127), 255 on the right half."""
    data = np.full((4, 256, 256), 180, dtype=np.uint8)
    data[3, :, :128] = 0
    data[3, :, 128:] = 255
    return _write(
        fixture_dir / "geo_rgba.tif", data, photometric="RGB", alpha="YES",
        colorinterp=[ColorInterp.red, ColorInterp.green, ColorInterp.blue, ColorInterp.alpha], **_geo_profile(),
    )


@pytest.fixture(scope="session")
def geo_palette_tif(fixture_dir: Path) -> Path:
    data = (((np.arange(256)[None, :] // 32) + (np.arange(256)[:, None] // 32)) % 4).astype(np.uint8)
    return _write(fixture_dir / "geo_palette.tif", data[np.newaxis], photometric="PALETTE", colormap=PALETTE,
                  **_geo_profile())


@pytest.fixture(scope="session")
def geo_gradient_uint16_tif(fixture_dir: Path) -> Path:
    """1024 x 256 uint16, value rises left to right from 1000 to 5000; used to compare neighbouring tiles."""
    data = np.tile(np.linspace(1000, 5000, 1024).astype(np.uint16), (256, 1))
    return _write(fixture_dir / "geo_gradient.tif", data[np.newaxis], **_geo_profile())


# --- Large georeferenced fixtures: the upload builds an external .ovr, so low-zoom tiles read it (CR-04, INT-02) ---


@pytest.fixture(scope="session")
def geo_palette_large_nodata_tif(fixture_dir: Path) -> Path:
    """Palette, 2048 x 2048, EPSG:4326, classes 0..3. NoData (255) fills rows/cols 512..1535."""
    yy, xx = np.mgrid[0:2048, 0:2048]
    data = (((xx // 64) + (yy // 64)) % 4).astype(np.uint8)
    data[512:1536, 512:1536] = 255
    return _write(fixture_dir / "geo_palette_large_nodata.tif", data[np.newaxis], photometric="PALETTE",
                  colormap=PALETTE, nodata=255, **_geo_profile())


@pytest.fixture(scope="session")
def geo_uint16_large_nodata_tif(fixture_dir: Path) -> Path:
    """1 band uint16, 2048 x 2048, EPSG:4326, values 1000..5000 left to right. NoData (0) fills rows/cols 512..1535."""
    data = np.tile(np.linspace(1000, 5000, 2048).astype(np.uint16), (2048, 1))
    data[512:1536, 512:1536] = 0
    return _write(fixture_dir / "geo_uint16_large_nodata.tif", data[np.newaxis], nodata=0, **_geo_profile())
