"""Concurrent cache misses on one tile (found in the CR-05 acceptance run).

On a Docker Desktop bind mount from a Windows drive, ``os.replace`` over an existing file is not atomic: the
target briefly does not exist. Every request that missed the cache rendered the tile and replaced the same file,
so a request that had just seen the file could fail with 500 before it was sent. These tests simulate that
filesystem, because the suite normally runs on a Linux tmp dir where the race cannot show.
"""

import os
import itertools
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.services import map_tile as map_tile_module
from app.services import storage as storage_module
from app.services import tile as tile_module
from app.services.storage import write_bytes_if_absent
from tests.test_api_rasters import upload
from tests.test_map_tile import V, geo_pixel, tile_and_pixel, tile_url, upload_id

REQUESTS = 24


@pytest.fixture
def non_atomic_replace(monkeypatch: pytest.MonkeyPatch) -> None:
    """``os.replace`` as seen on the Windows bind mount: the target is gone for a moment before the new file."""
    real_rename = os.rename

    def replace(src: str | Path, dst: str | Path) -> None:
        Path(dst).unlink(missing_ok=True)
        time.sleep(0.02)
        real_rename(src, dst)

    monkeypatch.setattr(storage_module.os, "replace", replace)


@pytest.fixture
def staggered_render(monkeypatch: pytest.MonkeyPatch) -> None:
    """Renders finish at different times, as under real load, so later requests meet the replace gap."""
    counter = itertools.count()

    def stagger(real):
        def render(*args, **kwargs):
            time.sleep(next(counter) * 0.004)
            return real(*args, **kwargs)

        return render

    monkeypatch.setattr(map_tile_module, "render_map_tile_png", stagger(map_tile_module.render_map_tile_png))
    monkeypatch.setattr(tile_module, "render_tile_png", stagger(tile_module.render_tile_png))


def hammer(client: TestClient, url: str) -> list[int]:
    barrier = threading.Barrier(REQUESTS)

    def get(_: int) -> tuple[int, bytes]:
        barrier.wait()
        response = client.get(url)
        return response.status_code, response.content

    with ThreadPoolExecutor(REQUESTS) as pool:
        results = list(pool.map(get, range(REQUESTS)))
    assert len({body for _, body in results}) == 1, "every request must return the same image"
    return [status for status, _ in results]


def test_map_tile_misses_all_succeed_on_a_non_atomic_filesystem(
    client: TestClient, geotiff_rgb_tif: Path, non_atomic_replace: None, staggered_render: None
) -> None:
    raster_id = upload_id(client, geotiff_rgb_tif)
    z, x, y, _, _ = tile_and_pixel(*geo_pixel(500, 500), 12)
    assert hammer(client, tile_url(raster_id, z, x, y, V)) == [200] * REQUESTS


def test_legacy_tile_misses_all_succeed_on_a_non_atomic_filesystem(
    client: TestClient, rgb_nocrs_tif: Path, non_atomic_replace: None, staggered_render: None
) -> None:
    raster_id = upload(client, rgb_nocrs_tif).json()["id"]
    assert hammer(client, f"/api/rasters/{raster_id}/tiles/0/0.png?size=512") == [200] * REQUESTS


def test_a_cached_tile_is_never_rewritten(client: TestClient, settings: Settings, geotiff_rgb_tif: Path) -> None:
    raster_id = upload_id(client, geotiff_rgb_tif)
    z, x, y, _, _ = tile_and_pixel(*geo_pixel(500, 500), 12)
    assert client.get(tile_url(raster_id, z, x, y, V)).status_code == 200
    cached = settings.storage_dir / raster_id / "cache" / "map-tiles" / V / str(z) / str(x) / f"{y}.png"
    before = cached.stat().st_mtime_ns
    assert all(client.get(tile_url(raster_id, z, x, y, V)).status_code == 200 for _ in range(5))
    assert cached.stat().st_mtime_ns == before


def test_write_bytes_if_absent_keeps_the_existing_file(tmp_path: Path) -> None:
    target = tmp_path / "a" / "tile.png"
    write_bytes_if_absent(target, b"first")
    write_bytes_if_absent(target, b"second")  # a concurrent writer already produced the same content
    assert target.read_bytes() == b"first"
    assert [p.name for p in target.parent.iterdir()] == ["tile.png"]  # no temp file left behind
