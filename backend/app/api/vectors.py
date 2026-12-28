"""Vector endpoints: upload GeoJSON, list, get metadata, get normalised data."""

from typing import Any

from fastapi import APIRouter, Depends, File, Request, Response, UploadFile

from app.api.responses import file_response
from app.config import Settings, get_settings
from app.errors import AppError
from app.services.storage import VectorStorage
from app.services.vector import process_vector_upload

router = APIRouter(prefix="/api/vectors")


def get_vector_storage(settings: Settings = Depends(get_settings)) -> VectorStorage:
    return VectorStorage(settings.storage_dir)


def _not_found(vector_id: str) -> AppError:
    return AppError("VECTOR_NOT_FOUND", 404, f"Vector '{vector_id}' was not found.")


# Handlers are sync (`def`) so reading and parsing run in FastAPI's threadpool.
@router.post("", status_code=201)
def upload_vector(
    file: UploadFile = File(...),
    storage: VectorStorage = Depends(get_vector_storage),
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    return process_vector_upload(file.file, file.filename, storage, settings)


@router.get("")
def list_vectors(storage: VectorStorage = Depends(get_vector_storage)) -> dict[str, Any]:
    return {"items": storage.list_metadata()}


@router.get("/{vector_id}")
def get_vector(vector_id: str, storage: VectorStorage = Depends(get_vector_storage)) -> dict[str, Any]:
    metadata = storage.load_metadata(vector_id)
    if metadata is None:
        raise _not_found(vector_id)
    return metadata


@router.get("/{vector_id}/data.geojson")
def get_vector_data(
    vector_id: str, request: Request, storage: VectorStorage = Depends(get_vector_storage)
) -> Response:
    if storage.load_metadata(vector_id) is None:
        raise _not_found(vector_id)
    path = storage.data_path(vector_id)
    if not path.is_file():
        raise _not_found(vector_id)
    return file_response(path, request, "application/geo+json")
