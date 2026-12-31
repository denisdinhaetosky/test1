"""Application settings read from environment variables, with defaults."""

import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    storage_dir: Path
    tile_size: int
    thumbnail_max_size: int
    tile_output_sizes: list[int]
    max_upload_bytes: int
    max_raster_dimension: int
    map_max_zoom: int
    max_vector_bytes: int
    max_vector_features: int
    max_vector_positions: int
    max_analysis_pixels: int
    max_analysis_vertices: int
    max_zone_pixels: int
    max_zone_vertices: int
    frontend_dist_dir: Path | None


def _int_env(name: str, default: int) -> int:
    value = os.environ.get(name, "").strip()
    return int(value) if value else default


def _int_list_env(name: str, default: list[int]) -> list[int]:
    value = os.environ.get(name, "").strip()
    if not value:
        return list(default)
    return [int(part) for part in value.split(",") if part.strip()]


def get_settings() -> Settings:
    """Read settings from the environment on each call so tests can override env vars."""
    frontend_dist = os.environ.get("FRONTEND_DIST_DIR", "").strip()
    return Settings(
        storage_dir=Path(os.environ.get("STORAGE_DIR", "").strip() or "./storage"),
        tile_size=_int_env("TILE_SIZE", 512),
        thumbnail_max_size=_int_env("THUMBNAIL_MAX_SIZE", 512),
        tile_output_sizes=_int_list_env("TILE_OUTPUT_SIZES", [128, 512]),
        max_upload_bytes=_int_env("MAX_UPLOAD_BYTES", 5 * 1024 * 1024 * 1024),
        max_raster_dimension=_int_env("MAX_RASTER_DIMENSION", 0),  # 0 = no limit
        map_max_zoom=_int_env("MAP_MAX_ZOOM", 22),
        max_vector_bytes=_int_env("MAX_VECTOR_BYTES", 50 * 1024 * 1024),
        max_vector_features=_int_env("MAX_VECTOR_FEATURES", 100_000),
        max_vector_positions=_int_env("MAX_VECTOR_POSITIONS", 1_000_000),
        max_analysis_pixels=_int_env("MAX_ANALYSIS_PIXELS", 25_000_000),
        max_analysis_vertices=_int_env("MAX_ANALYSIS_VERTICES", 100_000),
        max_zone_pixels=_int_env("MAX_ZONE_PIXELS", 1_000_000),
        max_zone_vertices=_int_env("MAX_ZONE_VERTICES", 150_000),
        frontend_dist_dir=Path(frontend_dist) if frontend_dist else None,
    )
