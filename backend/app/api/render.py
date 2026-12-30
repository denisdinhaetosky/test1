"""Render helpers for the map viewer: the list of color ramps (CR-07)."""

from typing import Any

from fastapi import APIRouter, Response

from app.services.ramps import ramps_payload

router = APIRouter(prefix="/api/render")


@router.get("/ramps")
def list_ramps(response: Response) -> dict[str, Any]:
    response.headers["Cache-Control"] = "public, max-age=3600"
    return ramps_payload()
