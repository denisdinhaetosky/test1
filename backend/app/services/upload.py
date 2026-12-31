"""Upload flow: save original -> validate -> metadata -> thumbnail -> persist metadata last."""

import math
import os
from datetime import datetime, timezone
from pathlib import PureWindowsPath
from typing import Any, BinaryIO

from app.config import Settings
from app.errors import AppError
from app.services.bands import band_fields
from app.services.geo import compute_map_info
from app.services.overview import ensure_external_overviews
from app.services.raster import choose_render, extract_metadata, open_raster
from app.services.render import RENDER_VERSION
from app.services.storage import Storage, new_id, write_bytes_atomic
from app.services.thumbnail import build_thumbnail

CHUNK_SIZE = 1024 * 1024  # 1 MiB
ALLOWED_EXTENSIONS = (".tif", ".tiff")


def _basename(filename: str | None) -> str:
    # PureWindowsPath splits on both "/" and "\", so client-side path prefixes are dropped.
    return PureWindowsPath(filename or "").name


def _save_original(source: BinaryIO, storage: Storage, raster_id: str, max_bytes: int) -> int:
    part_path = storage.original_path(raster_id).with_name("original.tif.part")
    part_path.parent.mkdir(parents=True, exist_ok=True)
    size = 0
    with open(part_path, "wb") as out:
        while chunk := source.read(CHUNK_SIZE):
            size += len(chunk)
            if size > max_bytes:
                raise AppError("FILE_TOO_LARGE", 413, f"The file exceeds the limit of {max_bytes} bytes.")
            out.write(chunk)
    os.replace(part_path, storage.original_path(raster_id))
    return size


def process_upload(
    source: BinaryIO, filename: str | None, storage: Storage, settings: Settings
) -> dict[str, Any]:
    name = _basename(filename)
    if not name.lower().endswith(ALLOWED_EXTENSIONS):
        raise AppError("INVALID_FILE_TYPE", 400, "Only .tif or .tiff files are supported.")

    raster_id = new_id()
    try:
        size_bytes = _save_original(source, storage, raster_id, settings.max_upload_bytes)
        original = storage.original_path(raster_id)
        with open_raster(original, settings) as probe:  # validates driver, dtype and (optional) size
            spec = choose_render(probe)
        overviews_external = ensure_external_overviews(original, spec.mode)

        src = open_raster(original, settings)  # reopened so the new .ovr is picked up
        with src:
            raster_info = extract_metadata(src)
            map_info = compute_map_info(src, original, raster_id, RENDER_VERSION, settings)
            bands = band_fields(src)
            try:
                thumbnail = build_thumbnail(src, spec, settings)
            except AppError:
                raise
            except Exception:
                # Opens fine but cannot be read/rendered (e.g. truncated data): no gallery entry.
                raise AppError("UNSUPPORTED_RASTER", 422, "The raster data could not be rendered.") from None

        write_bytes_atomic(storage.thumbnail_path(raster_id), thumbnail.png)
        metadata: dict[str, Any] = {
            "id": raster_id,
            "filename": name,
            "sizeBytes": size_bytes,
            "createdAt": datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
            **raster_info,
            "overviewsExternal": overviews_external,
            **map_info,
            **bands,
            "tileSize": settings.tile_size,
            "tileColumns": math.ceil(raster_info["width"] / settings.tile_size),
            "tileRows": math.ceil(raster_info["height"] / settings.tile_size),
            "outputSizes": settings.tile_output_sizes,
            "render": {
                "version": RENDER_VERSION,
                "mode": spec.mode,
                "bands": spec.bands,
                "source": spec.source,
                "stretch": thumbnail.stretch,
            },
            "thumbnailUrl": f"/api/rasters/{raster_id}/thumbnail.png?v={RENDER_VERSION}",
            "thumbnailWidth": thumbnail.width,
            "thumbnailHeight": thumbnail.height,
        }
        storage.save_metadata(raster_id, metadata)  # last: a raster exists only once this is written
        return metadata
    except BaseException:
        storage.delete_raster(raster_id)
        raise
