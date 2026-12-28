"""Serve the built frontend (SPA) from FastAPI, for the single-image demo.

Call ``mount_frontend`` after every API route is registered: the catch-all routes
must be the last ones so they never shadow ``/api/...``.
"""

from pathlib import Path

from fastapi import FastAPI, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.convertors import Convertor, register_url_convertor


class SpaPathConvertor(Convertor[str]):
    """Any path except `api` and `api/...`: those never reach the SPA route, so unknown API
    paths get the normal 404 (and known API paths with a wrong method the normal 405),
    exactly as when the frontend is not served."""

    regex = r"(?!api(?:/|$)).*"

    def convert(self, value: str) -> str:
        return value

    def to_string(self, value: str) -> str:
        return value


register_url_convertor("spa", SpaPathConvertor())

# index.html names the hashed asset files of one build: the browser must revalidate it on every
# visit, otherwise after a rebuild it may keep an old copy that points to assets that are gone.
INDEX_HEADERS = {"Cache-Control": "no-cache"}


def mount_frontend(application: FastAPI, dist_dir: Path) -> None:
    root = dist_dir.resolve()
    index = root / "index.html"

    if (root / "assets").is_dir():
        application.mount("/assets", StaticFiles(directory=root / "assets"), name="assets")

    @application.api_route("/{full_path:spa}", methods=["GET", "HEAD"], include_in_schema=False)
    def serve_spa(full_path: str) -> Response:
        # A real file of the build (e.g. favicon) is returned as is. The resolved path must stay
        # inside the build folder, so "..%2f" tricks cannot read other files.
        if full_path:
            candidate = (root / full_path).resolve()
            if candidate.is_file() and candidate.is_relative_to(root):
                if candidate == index:
                    return FileResponse(candidate, headers=INDEX_HEADERS)
                return FileResponse(candidate)
        # Every other path is a client-side route: the router in the browser takes over.
        return FileResponse(index, headers=INDEX_HEADERS)
