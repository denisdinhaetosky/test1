"""Shared response helpers for static files (PNG thumbnails and tiles, GeoJSON)."""

from pathlib import Path

from fastapi import Request, Response
from fastapi.responses import FileResponse

CACHE_CONTROL = "public, max-age=86400"


def _not_modified(etag: str, request: Request) -> bool:
    candidates = [t.strip().removeprefix("W/") for t in request.headers.get("if-none-match", "").split(",")]
    return etag in candidates or "*" in candidates


def file_response(path: Path, request: Request, media_type: str, cache_control: str = CACHE_CONTROL) -> Response:
    """Serve a file with Cache-Control and ETag; answer 304 when If-None-Match matches."""
    stat = path.stat()
    etag = f'"{stat.st_mtime_ns:x}-{stat.st_size:x}"'
    headers = {"Cache-Control": cache_control, "ETag": etag}
    if _not_modified(etag, request):
        return Response(status_code=304, headers=headers)
    return FileResponse(path, media_type=media_type, headers=headers)


def png_file_response(path: Path, request: Request, cache_control: str = CACHE_CONTROL) -> Response:
    return file_response(path, request, "image/png", cache_control)


def png_bytes_response(data: bytes, etag: str, request: Request, cache_control: str = CACHE_CONTROL) -> Response:
    """Serve in-memory PNG bytes (for example the shared transparent tile) with a fixed ETag."""
    headers = {"Cache-Control": cache_control, "ETag": etag}
    if _not_modified(etag, request):
        return Response(status_code=304, headers=headers)
    return Response(content=data, media_type="image/png", headers=headers)
