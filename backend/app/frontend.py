"""Serve the built frontend (SPA) from FastAPI, for the single-image demo.

Call ``mount_frontend`` after every API route is registered: the catch-all route
must be the last one so it never shadows ``/api/...``.
"""

from pathlib import Path

from fastapi import FastAPI, Response
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles


def mount_frontend(application: FastAPI, dist_dir: Path) -> None:
    root = dist_dir.resolve()
    index = root / "index.html"

    if (root / "assets").is_dir():
        application.mount("/assets", StaticFiles(directory=root / "assets"), name="assets")

    @application.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str) -> Response:
        # Unknown API paths must stay JSON errors, not the HTML page.
        if full_path == "api" or full_path.startswith("api/"):
            return JSONResponse(status_code=404, content={"detail": "Not Found", "code": "NOT_FOUND"})
        # A real file of the build (e.g. favicon) is returned as is. The resolved path must stay
        # inside the build folder, so "..%2f" tricks cannot read other files.
        if full_path:
            candidate = (root / full_path).resolve()
            if candidate.is_file() and candidate.is_relative_to(root):
                return FileResponse(candidate)
        # Every other path is a client-side route: the router in the browser takes over.
        return FileResponse(index)
