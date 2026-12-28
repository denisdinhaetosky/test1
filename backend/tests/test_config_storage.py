import json
from pathlib import Path

import pytest
from rasterio.enums import ColorInterp

from app.config import get_settings
from app.services.storage import Storage, is_valid_id, new_id, write_bytes_atomic
from tests.conftest import PALETTE, open_raster


# TC-BE01-01
def test_settings_defaults_and_env_override(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in ["STORAGE_DIR", "TILE_SIZE", "THUMBNAIL_MAX_SIZE", "TILE_OUTPUT_SIZES",
                 "MAX_UPLOAD_BYTES", "MAX_RASTER_DIMENSION", "MAP_MAX_ZOOM", "MAX_VECTOR_BYTES",
                 "MAX_VECTOR_FEATURES", "MAX_VECTOR_POSITIONS", "FRONTEND_DIST_DIR"]:
        monkeypatch.delenv(name, raising=False)
    s = get_settings()
    assert s.storage_dir == Path("./storage")
    assert s.tile_size == 512
    assert s.thumbnail_max_size == 512
    assert s.tile_output_sizes == [128, 512]
    assert s.max_upload_bytes == 5368709120  # 5 GB (CR-04)
    assert s.max_raster_dimension == 0  # 0 = no limit (CR-04)
    assert s.map_max_zoom == 22
    assert (s.max_vector_bytes, s.max_vector_features, s.max_vector_positions) == (52428800, 100_000, 1_000_000)
    assert s.frontend_dist_dir is None

    monkeypatch.setenv("TILE_OUTPUT_SIZES", "64,256")
    assert get_settings().tile_output_sizes == [64, 256]


# TC-BE01-02
def test_invalid_id_is_rejected(storage: Storage, tmp_path: Path) -> None:
    (tmp_path / "etc").mkdir()
    (tmp_path / "etc" / "metadata.json").write_text('{"secret": true}')
    assert is_valid_id("../etc") is False
    assert is_valid_id(new_id()) is True
    assert storage.load_metadata("../etc") is None
    with pytest.raises(ValueError):
        storage.raster_dir("../etc")
    with pytest.raises(ValueError):
        storage.save_metadata("../etc", {})
    assert not (tmp_path / "metadata.json").exists()


# TC-BE01-03
def test_write_bytes_atomic_leaves_no_temp_file(tmp_path: Path) -> None:
    target = tmp_path / "sub" / "file.bin"
    write_bytes_atomic(target, b"abc")
    write_bytes_atomic(target, b"abcd")
    assert target.read_bytes() == b"abcd"
    assert [p.name for p in target.parent.iterdir()] == ["file.bin"]


# TC-BE01-04
def test_list_metadata_sorted_and_skips_broken(storage: Storage) -> None:
    ids = []
    for created in ["2026-12-25T08:00:00Z", "2026-12-25T10:00:00Z", "2026-12-25T09:00:00Z"]:
        raster_id = new_id()
        ids.append(raster_id)
        storage.save_metadata(raster_id, {"id": raster_id, "createdAt": created})
    broken = storage.raster_dir(new_id())
    broken.mkdir(parents=True)
    (broken / "metadata.json").write_text("{not json")
    storage.raster_dir(new_id()).mkdir()  # folder without metadata

    items = storage.list_metadata()
    assert [m["id"] for m in items] == [ids[1], ids[2], ids[0]]
    assert storage.load_metadata(ids[0]) == {"id": ids[0], "createdAt": "2026-12-25T08:00:00Z"}
    assert json.loads(storage.metadata_path(ids[0]).read_text())["id"] == ids[0]


def test_list_metadata_without_storage_dir(storage: Storage) -> None:
    assert storage.list_metadata() == []


def test_delete_raster_removes_folder(storage: Storage) -> None:
    raster_id = new_id()
    write_bytes_atomic(storage.thumbnail_path(raster_id), b"png")
    storage.delete_raster(raster_id)
    assert not storage.raster_dir(raster_id).exists()


# TC-BE01-06
def test_tile_path_layout(storage: Storage) -> None:
    raster_id = new_id()
    path = storage.tile_path(raster_id, 1, 3, 2, 128)
    assert path == storage.root / raster_id / "cache" / "tiles" / "v1" / "3_2" / "128.png"


# TC-BE01-05
@pytest.mark.parametrize(
    ("fixture", "width", "height", "count", "dtype", "colorinterp"),
    [
        ("rgb_nocrs_tif", 1000, 700, 3, "uint8", [ColorInterp.red, ColorInterp.green, ColorInterp.blue]),
        ("geotiff_rgb_tif", 1024, 1024, 3, "uint8", [ColorInterp.red, ColorInterp.green, ColorInterp.blue]),
        ("gray_uint16_nodata_tif", 1000, 700, 1, "uint16", [ColorInterp.gray]),
        ("multiband_undefined_tif", 64, 64, 4, "uint16", [ColorInterp.gray] + [ColorInterp.undefined] * 3),
        ("rgba_tif", 200, 100, 4, "uint8",
         [ColorInterp.red, ColorInterp.green, ColorInterp.blue, ColorInterp.alpha]),
        ("palette_tif", 64, 64, 1, "uint8", [ColorInterp.palette]),
        ("small_tif", 300, 200, 1, "uint8", [ColorInterp.gray]),
        ("complex_tif", 16, 16, 1, "complex64", None),
    ],
)
def test_fixtures_open_with_expected_properties(
    request: pytest.FixtureRequest, fixture: str, width: int, height: int, count: int, dtype: str,
    colorinterp: list[ColorInterp] | None,
) -> None:
    with open_raster(request.getfixturevalue(fixture)) as src:
        assert src.driver == "GTiff"
        assert (src.width, src.height, src.count) == (width, height, count)
        assert set(src.dtypes) == {dtype}
        if colorinterp is not None:
            assert list(src.colorinterp) == colorinterp


def test_fixture_details(geotiff_rgb_tif: Path, gray_uint16_nodata_tif: Path, rgb_nocrs_tif: Path,
                         palette_tif: Path) -> None:
    with open_raster(geotiff_rgb_tif) as src:
        assert src.crs.to_string() == "EPSG:4326"
        assert src.overviews(1) == [2, 4]
        assert src.block_shapes == [(256, 256)] * 3
    with open_raster(gray_uint16_nodata_tif) as src:
        assert src.nodata == 0
    with open_raster(rgb_nocrs_tif) as src:
        assert src.crs is None
    with open_raster(palette_tif) as src:
        colormap = src.colormap(1)
        assert all(colormap[k] == v for k, v in PALETTE.items())


def test_save_metadata_refuses_non_json_numbers(storage: Storage) -> None:
    raster_id = new_id()
    with pytest.raises(ValueError):
        storage.save_metadata(raster_id, {"id": raster_id, "nodata": float("nan")})
    assert not storage.metadata_path(raster_id).exists()
