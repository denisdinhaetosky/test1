"""Raster endpoints: upload, list, get metadata, thumbnail, tiles."""

import hashlib
import json
from typing import Any

from fastapi import APIRouter, Depends, File, Query, Request, Response, UploadFile

from app.api.responses import file_response, png_bytes_response, png_file_response
from app.config import Settings, get_settings
from app.errors import AppError
from app.services.analysis import analyse_index, analyse_pixel
from app.services.bands import ensure_band_info
from app.services.geo import ensure_map_metadata
from app.services.map_tile import EMPTY_ETAG, EMPTY_PNG, get_map_tile_path, get_styled_map_tile
from app.services.stats import get_stats_path
from app.services.storage import Storage, VectorStorage
from app.services.tile import get_tile_path
from app.services.upload import process_upload

router = APIRouter(prefix="/api/rasters")


def get_storage(settings: Settings = Depends(get_settings)) -> Storage:
    return Storage(settings.storage_dir)


def _not_found(raster_id: str) -> AppError:
    return AppError("RASTER_NOT_FOUND", 404, f"Raster '{raster_id}' was not found.")


# Handlers are sync (`def`) so FastAPI runs the blocking raster work in its threadpool.
def _complete(storage: Storage, metadata: dict[str, Any], settings: Settings) -> dict[str, Any]:
    """Metadata as returned to clients: fields added after a raster was uploaded are filled in once (CR-04, CR-09)."""
    return ensure_band_info(storage, ensure_map_metadata(storage, metadata, settings))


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
    return {"items": [_complete(storage, item, settings) for item in storage.list_metadata()]}


@router.get("/{raster_id}")
def get_raster(
    raster_id: str, storage: Storage = Depends(get_storage), settings: Settings = Depends(get_settings)
) -> dict[str, Any]:
    metadata = storage.load_metadata(raster_id)
    if metadata is None:
        raise _not_found(raster_id)
    return _complete(storage, metadata, settings)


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


MAP_TILE_IMMUTABLE = "public, max-age=31536000, immutable"
MAP_TILE_REVALIDATE = "no-cache"


def _map_tile_cache_control(metadata: dict[str, Any], v: str | None) -> str:
    """A URL that carries the current map render version never changes content; otherwise revalidate."""
    return MAP_TILE_IMMUTABLE if v == metadata["map"]["renderVersion"] else MAP_TILE_REVALIDATE


@router.get("/{raster_id}/map-tiles/{z}/{x}/{y}.png")
def get_map_tile(
    raster_id: str,
    z: int,
    x: int,
    y: int,
    request: Request,
    v: str | None = Query(None),
    mode: str | None = Query(None),
    bands: str | None = Query(None),
    min_: str | None = Query(None, alias="min"),
    max_: str | None = Query(None, alias="max"),
    ramp: str | None = Query(None),
    storage: Storage = Depends(get_storage),
    settings: Settings = Depends(get_settings),
) -> Response:
    metadata = storage.load_metadata(raster_id)
    if metadata is None:
        raise _not_found(raster_id)
    metadata = ensure_map_metadata(storage, metadata, settings)
    raw_style = {"mode": mode, "bands": bands, "min": min_, "max": max_, "ramp": ramp}
    if any(value is not None for value in raw_style.values()):  # CR-07: styled tile, never cached on disk
        png = get_styled_map_tile(storage, metadata, z, x, y, raw_style, settings)
        cache_control = _map_tile_cache_control(metadata, v)
        if png is None:
            return png_bytes_response(EMPTY_PNG, EMPTY_ETAG, request, cache_control)
        etag = f'"{hashlib.sha256(png).hexdigest()[:32]}"'
        return png_bytes_response(png, etag, request, cache_control)
    path = get_map_tile_path(storage, metadata, z, x, y, settings)  # raises first for a raster that is not displayable
    cache_control = _map_tile_cache_control(metadata, v)
    if path is None:
        return png_bytes_response(EMPTY_PNG, EMPTY_ETAG, request, cache_control)
    return png_file_response(path, request, cache_control)


MAX_ANALYSIS_BODY_BYTES = 10 * 1024 * 1024  # a region may carry a large geometry


async def read_analysis_body(request: Request) -> Any:
    """The JSON body of an analysis request, read with a size limit (413) and parsed (422 when it is not JSON)."""
    too_large = AppError("FILE_TOO_LARGE", 413, f"The request body exceeds the limit of {MAX_ANALYSIS_BODY_BYTES} bytes.")
    declared = request.headers.get("content-length", "")
    if declared.isdigit() and int(declared) > MAX_ANALYSIS_BODY_BYTES:
        raise too_large
    chunks: list[bytes] = []
    size = 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > MAX_ANALYSIS_BODY_BYTES:
            raise too_large
        chunks.append(chunk)
    try:
        return json.loads(b"".join(chunks).decode("utf-8"))
    except (ValueError, RecursionError):
        raise AppError("INVALID_ANALYSIS_PARAMS", 422, "The request body is not valid JSON.") from None


@router.post("/{raster_id}/analysis/index")
def analyse_raster_index(
    raster_id: str,
    body: Any = Depends(read_analysis_body),
    storage: Storage = Depends(get_storage),
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    metadata = storage.load_metadata(raster_id)
    if metadata is None:
        raise _not_found(raster_id)
    return analyse_index(storage, VectorStorage(settings.storage_dir), metadata, body, settings)


@router.post("/{raster_id}/analysis/index/pixel")
def analyse_raster_index_pixel(
    raster_id: str,
    body: Any = Depends(read_analysis_body),
    storage: Storage = Depends(get_storage),
) -> dict[str, Any]:
    metadata = storage.load_metadata(raster_id)
    if metadata is None:
        raise _not_found(raster_id)
    return analyse_pixel(storage, metadata, body)


@router.get("/{raster_id}/stats")
def get_stats(
    raster_id: str,
    request: Request,
    bands: str = Query(""),
    storage: Storage = Depends(get_storage),
    settings: Settings = Depends(get_settings),
) -> Response:
    metadata = storage.load_metadata(raster_id)
    if metadata is None:
        raise _not_found(raster_id)
    path = get_stats_path(storage, metadata, bands, settings)
    return file_response(path, request, "application/json", "no-cache")
