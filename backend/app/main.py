import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.rasters import router as rasters_router
from app.api.render import router as render_router
from app.api.vectors import router as vectors_router
from app.config import get_settings
from app.errors import AppError
from app.frontend import mount_frontend

logger = logging.getLogger("app")

app = FastAPI(title="Raster Viewer")
app.include_router(rasters_router)
app.include_router(render_router)
app.include_router(vectors_router)


def _error(status: int, code: str, detail: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"detail": detail, "code": code})


@app.exception_handler(AppError)
async def handle_app_error(_: Request, exc: AppError) -> JSONResponse:
    return _error(exc.http_status, exc.code, exc.detail)


@app.exception_handler(RequestValidationError)
async def handle_validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
    parts = [f"{'.'.join(str(p) for p in e['loc'])}: {e['msg']}" for e in exc.errors()]
    return _error(422, "INVALID_REQUEST", "Invalid request. " + "; ".join(parts))


@app.exception_handler(StarletteHTTPException)
async def handle_http_exception(_: Request, exc: StarletteHTTPException) -> JSONResponse:
    if exc.status_code == 404:
        return _error(404, "NOT_FOUND", "Not Found")
    if exc.status_code == 405:
        return _error(405, "METHOD_NOT_ALLOWED", "Method Not Allowed")
    code = "INTERNAL_ERROR" if exc.status_code >= 500 else "INVALID_REQUEST"
    return _error(exc.status_code, code, str(exc.detail))


@app.exception_handler(Exception)
async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return _error(500, "INTERNAL_ERROR", "Internal server error.")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


# Last: the catch-all route of the frontend must come after every API route.
_dist_dir = get_settings().frontend_dist_dir
if _dist_dir is not None:
    if (_dist_dir / "index.html").is_file():
        mount_frontend(app, _dist_dir)
    else:
        logger.warning("FRONTEND_DIST_DIR is set but %s has no index.html: the frontend is not served.", _dist_dir)
