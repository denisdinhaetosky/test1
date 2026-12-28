"""Shared response helpers for PNG files (thumbnail and tiles)."""

from pathlib import Path

from fastapi import Request, Response
from fastapi.responses import FileResponse

CACHE_CONTROL = "public, max-age=86400"


def png_file_response(path: Path, request: Request) -> Response:
    """Serve a PNG with Cache-Control and ETag; answer 304 when If-None-Match matches."""
    stat = path.stat()
    etag = f'"{stat.st_mtime_ns:x}-{stat.st_size:x}"'
    headers = {"Cache-Control": CACHE_CONTROL, "ETag": etag}
    candidates = [t.strip().removeprefix("W/") for t in request.headers.get("if-none-match", "").split(",")]
    if etag in candidates or "*" in candidates:
        return Response(status_code=304, headers=headers)
    return FileResponse(path, media_type="image/png", headers=headers)
