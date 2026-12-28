"""Filesystem layout, atomic writes and metadata persistence for rasters.

Every function that takes a raster ID validates it as a UUID before building a
path, so IDs such as ``../etc`` can never reach outside the storage directory.
"""

import json
import os
import re
import shutil
import tempfile
import uuid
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
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(dir=path.parent, prefix=f".{path.name}.", suffix=".tmp")
    tmp_path = Path(tmp_name)
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(data)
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
