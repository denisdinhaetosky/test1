"""Filesystem layout, atomic writes and metadata persistence for rasters.

Every function that takes a raster ID validates it as a UUID before building a
path, so IDs such as ``../etc`` can never reach outside the storage directory.
"""

import json
import os
import re
import shutil
import tempfile
import threading
import uuid
from collections.abc import Callable, Iterator
from contextlib import AbstractContextManager, contextmanager
from pathlib import Path
from typing import Any


def new_id() -> str:
    return str(uuid.uuid4())


def is_valid_id(raster_id: str) -> bool:
    try:
        return str(uuid.UUID(raster_id)) == raster_id
    except (ValueError, TypeError, AttributeError):
        return False


def write_bytes_atomic(path: Path, data: bytes) -> None:
    """Write to a temp file in the same directory, then rename it over ``path``."""
    _write_via_temp(path, data, keep_existing=False)


def write_bytes_if_absent(path: Path, data: bytes) -> None:
    """Like ``write_bytes_atomic``, but a file that already exists is left alone.

    For cache files, whose content depends only on their path. Replacing an existing file is not atomic on every
    filesystem (a Docker Desktop bind mount from Windows removes the target first), and a reader that has just
    seen the file would then fail.
    """
    _write_via_temp(path, data, keep_existing=True)


def _write_via_temp(path: Path, data: bytes, keep_existing: bool) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(dir=path.parent, prefix=f".{path.name}.", suffix=".tmp")
    tmp_path = Path(tmp_name)
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(data)
        if keep_existing and path.exists():
            tmp_path.unlink(missing_ok=True)
            return
        try:
            os.replace(tmp_path, path)
        except PermissionError:
            # Windows cannot replace a file another process has open. A concurrent
            # writer already produced the same content, so keep the existing file.
            if not path.exists():
                raise
            tmp_path.unlink(missing_ok=True)
    except BaseException:
        tmp_path.unlink(missing_ok=True)
        raise


_render_locks: dict[Path, list[Any]] = {}  # path -> [lock, number of threads using it]
_render_locks_guard = threading.Lock()


@contextmanager
def _render_lock(path: Path) -> Iterator[None]:
    with _render_locks_guard:
        entry = _render_locks.setdefault(path, [threading.Lock(), 0])
        entry[1] += 1
    try:
        with entry[0]:
            yield
    finally:
        with _render_locks_guard:
            entry[1] -= 1
            if entry[1] == 0:
                del _render_locks[path]


def path_lock(path: Path) -> AbstractContextManager[None]:
    """Mutual exclusion between threads of this process that work on the same file (see ``cached_file``)."""
    return _render_lock(path)


def cached_file(path: Path, render: Callable[[], bytes | None]) -> Path | None:
    """Path of the cache file, rendering it on a miss; None when ``render`` has nothing to cache.

    Requests for the same missing file wait for the first one instead of rendering the tile again, and an
    existing cache file is never rewritten (see ``write_bytes_if_absent``). The lock is per process; with
    several worker processes the second writer finds the file and keeps it.
    """
    if path.is_file():
        return path
    with _render_lock(path):
        if path.is_file():
            return path
        data = render()
        if data is None:
            return None
        write_bytes_if_absent(path, data)
        return path


class Storage:
    def __init__(self, root: Path) -> None:
        self.root = Path(root)

    def _checked_id(self, raster_id: str) -> str:
        if not is_valid_id(raster_id):
            raise ValueError("Invalid raster ID.")
        return raster_id

    def raster_dir(self, raster_id: str) -> Path:
        return self.root / self._checked_id(raster_id)

    def original_path(self, raster_id: str) -> Path:
        return self.raster_dir(raster_id) / "original.tif"

    def metadata_path(self, raster_id: str) -> Path:
        return self.raster_dir(raster_id) / "metadata.json"

    def thumbnail_path(self, raster_id: str) -> Path:
        return self.raster_dir(raster_id) / "thumbnail.png"

    def tile_path(self, raster_id: str, render_version: int, x: int, y: int, size: int) -> Path:
        return (
            self.raster_dir(raster_id)
            / "cache"
            / "tiles"
            / f"v{int(render_version)}"
            / f"{int(x)}_{int(y)}"
            / f"{int(size)}.png"
        )

    def map_tile_path(self, raster_id: str, map_render_version: str, z: int, x: int, y: int) -> Path:
        if not re.fullmatch(r"r\d+-m\d+", map_render_version):
            raise ValueError("Invalid map render version.")
        return (
            self.raster_dir(raster_id)
            / "cache"
            / "map-tiles"
            / map_render_version
            / str(int(z))
            / str(int(x))
            / f"{int(y)}.png"
        )

    def stats_path(self, raster_id: str, stats_version: int, bands: list[int]) -> Path:
        """``cache/stats/s{version}/1-2-3.json``; the name is built from 1 to 3 positive integers only."""
        if not 1 <= len(bands) <= 3 or any(not isinstance(b, int) or b < 1 for b in bands):
            raise ValueError("Invalid band list.")
        name = "-".join(str(int(b)) for b in bands)
        return self.raster_dir(raster_id) / "cache" / "stats" / f"s{int(stats_version)}" / f"{name}.json"

    def save_metadata(self, raster_id: str, metadata: dict[str, Any]) -> None:
        # allow_nan=False: NaN/Infinity are not valid JSON, so fail loudly instead of writing a broken file.
        data = json.dumps(metadata, ensure_ascii=False, indent=2, allow_nan=False).encode("utf-8")
        write_bytes_atomic(self.metadata_path(raster_id), data)

    def load_metadata(self, raster_id: str) -> dict[str, Any] | None:
        if not is_valid_id(raster_id):
            return None
        return self._read_metadata_file(self.metadata_path(raster_id))

    def list_metadata(self) -> list[dict[str, Any]]:
        if not self.root.is_dir():
            return []
        items = []
        for child in self.root.iterdir():
            if not child.is_dir() or not is_valid_id(child.name):
                continue
            metadata = self._read_metadata_file(child / "metadata.json")
            if metadata is not None:
                items.append(metadata)
        items.sort(key=lambda m: str(m.get("createdAt", "")), reverse=True)
        return items

    def delete_raster(self, raster_id: str) -> None:
        shutil.rmtree(self.raster_dir(raster_id), ignore_errors=True)

    @staticmethod
    def _read_metadata_file(path: Path) -> dict[str, Any] | None:
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return None
        return data if isinstance(data, dict) else None


class VectorStorage:
    """``<storage>/vectors/<uuid>/``: original upload, normalised ``data.geojson`` and ``metadata.json``."""

    def __init__(self, storage_root: Path) -> None:
        self.root = Path(storage_root) / "vectors"

    def vector_dir(self, vector_id: str) -> Path:
        if not is_valid_id(vector_id):
            raise ValueError("Invalid vector ID.")
        return self.root / vector_id

    def original_path(self, vector_id: str, extension: str) -> Path:
        return self.vector_dir(vector_id) / f"original.{extension}"

    def data_path(self, vector_id: str) -> Path:
        return self.vector_dir(vector_id) / "data.geojson"

    def metadata_path(self, vector_id: str) -> Path:
        return self.vector_dir(vector_id) / "metadata.json"

    def save_metadata(self, vector_id: str, metadata: dict[str, Any]) -> None:
        data = json.dumps(metadata, ensure_ascii=False, indent=2, allow_nan=False).encode("utf-8")
        write_bytes_atomic(self.metadata_path(vector_id), data)

    def load_metadata(self, vector_id: str) -> dict[str, Any] | None:
        if not is_valid_id(vector_id):
            return None
        return Storage._read_metadata_file(self.metadata_path(vector_id))

    def list_metadata(self) -> list[dict[str, Any]]:
        if not self.root.is_dir():
            return []
        items = []
        for child in self.root.iterdir():
            if not child.is_dir() or not is_valid_id(child.name):
                continue
            metadata = Storage._read_metadata_file(child / "metadata.json")
            if metadata is not None:
                items.append(metadata)
        items.sort(key=lambda m: str(m.get("createdAt", "")), reverse=True)
        return items

    def delete_vector(self, vector_id: str) -> None:
        shutil.rmtree(self.vector_dir(vector_id), ignore_errors=True)
