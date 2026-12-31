"""CR-12 / BE-20: script that moves rasters uploaded before CR-12 to render version 2."""

import hashlib
import io
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from rasterio.enums import ColorInterp

import scripts.rerender_defaults as script
from app.config import Settings
from app.services.storage import Storage
from scripts.rerender_defaults import run
from tests.test_bands import make_tif
from tests.test_map_tile import tile_url, upload_id
from tests.test_map_tile_style import center_tile


def snapshot(root: Path) -> dict[str, str]:
    files = sorted(p for p in root.rglob("*") if p.is_file())
    return {p.relative_to(root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}


def make_v1(storage: Storage, raster_id: str, mode: str, bands: list[int]) -> None:
    """Rewrite a fresh upload the way CR-11 and earlier stored it: version 1, no source, a grey thumbnail."""
    metadata = storage.load_metadata(raster_id)
    stretch = metadata["render"]["stretch"]
    if mode == "fallback-gray" and stretch:
        stretch = stretch[:1]  # one band was stretched
    metadata["render"] = {"version": 1, "mode": mode, "bands": bands, "stretch": stretch}
    metadata["thumbnailUrl"] = f"/api/rasters/{raster_id}/thumbnail.png"
    if metadata.get("map"):
        metadata["map"]["renderVersion"] = "r1-m1"
        metadata["map"]["tileUrlTemplate"] = metadata["map"]["tileUrlTemplate"].replace("r2-m1", "r1-m1")
    storage.save_metadata(raster_id, metadata)
    buffer = io.BytesIO()
    Image.new("LA", (4, 4), (100, 255)).save(buffer, format="PNG")
    storage.thumbnail_path(raster_id).write_bytes(buffer.getvalue())


@pytest.fixture
def old_storage(client: TestClient, storage: Storage, tmp_path: Path, geotiff_rgb_tif: Path) -> dict[str, str]:
    """Three rasters stored as before CR-12: a named 4-band image, an unnamed 4-band image and an RGB image."""
    named = upload_id(client, make_tif(tmp_path / "named.tif", descriptions=["Blue", "Green", "Red", "NIR"]))
    plain = upload_id(client, make_tif(tmp_path / "plain.tif", colorinterp=[ColorInterp.undefined] * 4))
    rgb = upload_id(client, geotiff_rgb_tif)
    make_v1(storage, named, "fallback-gray", [1])
    make_v1(storage, plain, "fallback-gray", [1])
    make_v1(storage, rgb, "rgb", [1, 2, 3])
    return {"named": named, "plain": plain, "rgb": rgb}


def thumbnail_mode(client: TestClient, raster_id: str) -> str:
    response = client.get(f"/api/rasters/{raster_id}/thumbnail.png")
    assert response.status_code == 200
    return Image.open(io.BytesIO(response.content)).mode


# TC-BE20-01
def test_dry_run_writes_nothing(storage: Storage, settings: Settings, old_storage: dict[str, str],
                                capsys: pytest.CaptureFixture[str]) -> None:
    before = snapshot(storage.root)
    summary = run(storage, settings)
    assert snapshot(storage.root) == before
    assert (summary.updated, summary.skipped, summary.failed) == (3, 0, [])
    out = capsys.readouterr().out
    for raster_id in old_storage.values():
        assert raster_id in out
    assert "fallback-gray 1 -> rgb 3,2,1 (description)" in out
    assert "fallback-gray 1 -> rgb 1,2,3 (bandOrder)" in out
    assert "SAME" in out and "Nothing was written" in out


# TC-BE20-02
def test_apply_recomputes_and_backs_up(client: TestClient, storage: Storage, settings: Settings,
                                       old_storage: dict[str, str]) -> None:
    old_metadata = {name: storage.load_metadata(raster_id) for name, raster_id in old_storage.items()}
    old_thumbnail = {name: storage.thumbnail_path(raster_id).read_bytes() for name, raster_id in old_storage.items()}
    summary = run(storage, settings, apply=True)
    assert (summary.updated, summary.failed) == (3, [])
    named = client.get(f"/api/rasters/{old_storage['named']}").json()
    assert named["render"]["version"] == 2 and named["render"]["mode"] == "rgb"
    assert (named["render"]["bands"], named["render"]["source"]) == ([3, 2, 1], "description")
    assert len(named["render"]["stretch"]) == 3
    assert named["thumbnailUrl"] == f"/api/rasters/{named['id']}/thumbnail.png?v=2"
    assert named["map"]["renderVersion"] == "r2-m1" and named["map"]["tileUrlTemplate"].endswith("?v=r2-m1")
    assert thumbnail_mode(client, named["id"]) == "RGBA"
    plain = client.get(f"/api/rasters/{old_storage['plain']}").json()
    assert (plain["render"]["bands"], plain["render"]["source"]) == ([1, 2, 3], "bandOrder")
    rgb = client.get(f"/api/rasters/{old_storage['rgb']}").json()
    assert (rgb["render"]["mode"], rgb["render"]["source"], rgb["render"]["version"]) == ("rgb", "colorInterp", 2)
    for name, raster_id in old_storage.items():
        folder = storage.raster_dir(raster_id)
        assert storage.load_metadata(raster_id)["render"]["version"] == 2
        backup_metadata = Storage(storage.root)._read_metadata_file(folder / "metadata.v1.json")
        assert backup_metadata == old_metadata[name]
        assert (folder / "thumbnail.v1.png").read_bytes() == old_thumbnail[name]
    # a map tile of the new version is served and cached under the new folder
    z, x, y = center_tile(client, named["id"])
    assert client.get(tile_url(named["id"], z, x, y, v="r2-m1")).status_code == 200
    assert (storage.raster_dir(named["id"]) / "cache" / "map-tiles" / "r2-m1" / str(z) / str(x) / f"{y}.png").is_file()
    # the legacy tile cache is under v2 now
    assert client.get(f"/api/rasters/{named['id']}/tiles/0/0.png?size=128").status_code == 200
    assert (storage.raster_dir(named["id"]) / "cache" / "tiles" / "v2" / "0_0" / "128.png").is_file()


# TC-BE20-03
def test_second_apply_changes_nothing(client: TestClient, storage: Storage, settings: Settings,
                                      old_storage: dict[str, str], tmp_path: Path) -> None:
    run(storage, settings, apply=True)
    fresh = upload_id(client, make_tif(tmp_path / "fresh.tif", descriptions=["Blue", "Green", "Red", "NIR"]))
    after_first = snapshot(storage.root)
    summary = run(storage, settings, apply=True)
    assert (summary.updated, summary.skipped, summary.failed) == (0, 4, [])  # the new upload is version 2 already
    assert snapshot(storage.root) == after_first
    assert any(path.startswith(f"{fresh}/") for path in after_first)


def test_existing_backup_is_kept(storage: Storage, settings: Settings, old_storage: dict[str, str]) -> None:
    folder = storage.raster_dir(old_storage["named"])
    (folder / "metadata.v1.json").write_text("original backup", encoding="utf-8")
    run(storage, settings, apply=True)
    assert (folder / "metadata.v1.json").read_text(encoding="utf-8") == "original backup"


# TC-BE20-04
def test_one_broken_raster_does_not_stop_the_others(storage: Storage, settings: Settings, old_storage: dict[str, str],
                                                    capsys: pytest.CaptureFixture[str],
                                                    monkeypatch: pytest.MonkeyPatch) -> None:
    broken = old_storage["plain"]
    storage.original_path(broken).unlink()
    before_broken = snapshot(storage.raster_dir(broken))
    summary = run(storage, settings, apply=True)
    assert (summary.updated, summary.failed) == (2, [broken])
    assert storage.load_metadata(old_storage["named"])["render"]["version"] == 2
    assert storage.load_metadata(old_storage["rgb"])["render"]["version"] == 2
    assert snapshot(storage.raster_dir(broken)) == before_broken  # nothing written for it, not even a backup
    out = capsys.readouterr().out
    assert f"ERROR  {broken}" in out and "failed 1" in out and "/app" not in out.split("ERROR")[1].splitlines()[0]
    monkeypatch.setattr(script, "get_settings", lambda: settings)
    assert script.main(["--apply"]) == 1  # the broken raster is still there
    assert script.main([]) == 1


def test_main_exit_code_without_errors(storage: Storage, settings: Settings, old_storage: dict[str, str],
                                       monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(script, "get_settings", lambda: settings)
    before = snapshot(storage.root)
    assert script.main([]) == 0
    assert snapshot(storage.root) == before  # the default is a dry run
    assert script.main(["--apply"]) == 0
    assert script.main(["--apply"]) == 0


# TC-BE20-05 (automated): copying the backups back restores the old display and the old cache is used again
def test_rollback_restores_the_old_state(client: TestClient, storage: Storage, settings: Settings,
                                         old_storage: dict[str, str]) -> None:
    raster_id = old_storage["named"]
    old_json = client.get(f"/api/rasters/{raster_id}").json()
    old_png = client.get(f"/api/rasters/{raster_id}/thumbnail.png").content
    z, x, y = center_tile(client, raster_id)
    assert client.get(tile_url(raster_id, z, x, y, v="r1-m1")).status_code == 200  # fills the r1 cache
    run(storage, settings, apply=True)
    assert client.get(f"/api/rasters/{raster_id}").json() != old_json
    folder = storage.raster_dir(raster_id)
    (folder / "metadata.json").write_bytes((folder / "metadata.v1.json").read_bytes())
    (folder / "thumbnail.png").write_bytes((folder / "thumbnail.v1.png").read_bytes())
    assert client.get(f"/api/rasters/{raster_id}").json() == old_json
    assert client.get(f"/api/rasters/{raster_id}/thumbnail.png").content == old_png
    assert (folder / "cache" / "map-tiles" / "r1-m1" / str(z) / str(x) / f"{y}.png").is_file()  # old cache still there
