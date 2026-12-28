"""Raster endpoints: upload, list, get metadata, thumbnail, tiles."""

from typing import Any

from fastapi import APIRouter, Depends, File, Query, Request, Response, UploadFile

from app.api.responses import png_file_response
from app.config import Settings, get_settings
from app.errors import AppError
from app.services.geo import ensure_map_metadata
from app.services.storage import Storage
from app.services.tile import get_tile_path
from app.services.upload import process_upload

router = APIRouter(prefix="/api/rasters")


def get_storage(settings: Settings = Depends(get_settings)) -> Storage:
    return Storage(settings.storage_dir)


def _not_found(raster_id: str) -> AppError:
    return AppError("RASTER_NOT_FOUND", 404, f"Raster '{raster_id}' was not found.")


# Handlers are sync (`def`) so FastAPI runs the blocking raster work in its threadpool.
@router.post("", status_code=201)
def upload_raster(
    file: UploadFile = File(...),
    storage: Storage = Depends(get_storage),
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    return process_upload(file.file, file.filename, storage, settings)


@router.get("")
def list_rasters(
    storage: Storage = Depends(get_storage), settings: Settings = Depends(get_settings)
) -> dict[str, Any]:
    return {"items": [ensure_map_metadata(storage, item, settings) for item in storage.list_metadata()]}


@router.get("/{raster_id}")
def get_raster(
    raster_id: str, storage: Storage = Depends(get_storage), settings: Settings = Depends(get_settings)
) -> dict[str, Any]:
    metadata = storage.load_metadata(raster_id)
    if metadata is None:
        raise _not_found(raster_id)
    return ensure_map_metadata(storage, metadata, settings)


@router.get("/{raster_id}/thumbnail.png")
def get_thumbnail(raster_id: str, request: Request, storage: Storage = Depends(get_storage)) -> Response:
    if storage.load_metadata(raster_id) is None:
        raise _not_found(raster_id)
    path = storage.thumbnail_path(raster_id)
    if not path.is_file():
        raise _not_found(raster_id)
    return png_file_response(path, request)


@router.get("/{raster_id}/tiles/{x}/{y}.png")
def get_tile(
    raster_id: str,
    x: int,
    y: int,
    request: Request,
    size: int = Query(...),
    storage: Storage = Depends(get_storage),
) -> Response:
    metadata = storage.load_metadata(raster_id)
    if metadata is None:
        raise _not_found(raster_id)
    return png_file_response(get_tile_path(storage, metadata, x, y, size), request)
