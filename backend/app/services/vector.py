"""GeoJSON upload: read, validate, normalise and describe a vector dataset.

Plain Python, no shapely. Only RFC 7946 data is accepted (WGS84, lon/lat order); the map
library projects it, so nothing is reprojected here. See spec §8 and §16 #12-#14.
"""

import json
import math
from datetime import datetime, timezone
from pathlib import PureWindowsPath
from typing import Any, BinaryIO

from app.config import Settings
from app.errors import AppError
from app.services.storage import VectorStorage, new_id, write_bytes_atomic

CHUNK_SIZE = 1024 * 1024
ALLOWED_EXTENSIONS = (".geojson", ".json")
GEOMETRY_TYPES = ("Point", "MultiPoint", "LineString", "MultiLineString", "Polygon", "MultiPolygon")
WGS84_NAMES = {
    "urn:ogc:def:crs:ogc:1.3:crs84", "urn:ogc:def:crs:ogc::crs84", "crs84", "epsg:4326",
    "urn:ogc:def:crs:epsg::4326", "urn:ogc:def:crs:epsg:4326", "wgs84",
}


def _at(path: str, message: str) -> str:
    """Prefix `message` with its location; paths of a root-level geometry start with "." and may be empty."""
    location = path.lstrip(".")
    return f"{location}: {message}" if location else message


def _invalid(path: str, message: str) -> AppError:
    return AppError("INVALID_GEOJSON", 400, _at(path, message))


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _is_finite_number(value: Any) -> bool:
    """True for a finite int/float (not bool). Integers too big for a float count as not finite."""
    if not _is_number(value):
        return False
    try:
        return math.isfinite(value)
    except OverflowError:
        return False


class _Scan:
    """Walks the document once: validates it, counts against the limits and collects bounds and types."""

    def __init__(self, settings: Settings) -> None:
        self.max_features = settings.max_vector_features
        self.max_positions = settings.max_vector_positions
        self.features = 0
        self.positions = 0
        self.types: set[str] = set()
        self.bounds: list[float] | None = None

    def position(self, value: Any, path: str) -> None:
        if not isinstance(value, list) or len(value) not in (2, 3):
            raise _invalid(path, "a position must be an array of 2 or 3 numbers")
        if not all(_is_finite_number(v) for v in value):
            raise _invalid(path, "a position must contain only finite numbers")
        lon, lat = value[0], value[1]
        if not (-180 <= lon <= 180 and -90 <= lat <= 90):
            raise AppError(
                "UNSUPPORTED_GEOJSON", 422,
                _at(
                    path,
                    f"coordinates [{lon}, {lat}] are outside the lon/lat range. "
                    "The file may use projected coordinates (for example UTM) or have longitude and latitude swapped.",
                ),
            )
        self.positions += 1
        if self.positions > self.max_positions:
            raise AppError("GEOJSON_TOO_COMPLEX", 413, f"The file has more than {self.max_positions} coordinates.")
        if self.bounds is None:
            self.bounds = [lon, lat, lon, lat]
        else:
            self.bounds = [min(self.bounds[0], lon), min(self.bounds[1], lat),
                           max(self.bounds[2], lon), max(self.bounds[3], lat)]

    def line(self, value: Any, path: str, minimum: int = 2) -> None:
        if not isinstance(value, list) or len(value) < minimum:
            raise _invalid(path, f"must be an array of at least {minimum} positions")
        for i, position in enumerate(value):
            self.position(position, f"{path}[{i}]")

    def ring(self, value: Any, path: str) -> None:
        self.line(value, path, minimum=4)
        if value[0][:2] != value[-1][:2]:
            raise _invalid(path, "ring must be closed")

    def polygon(self, value: Any, path: str) -> None:
        if not isinstance(value, list) or not value:
            raise _invalid(path, "a polygon needs at least one ring")
        for i, ring in enumerate(value):
            self.ring(ring, f"{path}[{i}]")

    def geometry(self, value: Any, path: str) -> None:
        if not isinstance(value, dict):
            raise _invalid(path, "geometry must be an object or null")
        kind = value.get("type")
        if kind == "GeometryCollection":
            raise AppError("UNSUPPORTED_GEOJSON", 422, _at(path, "GeometryCollection is not supported."))
        if kind not in GEOMETRY_TYPES:
            raise _invalid(path, f"unknown geometry type {kind!r}")
        coords = value.get("coordinates")
        before = self.positions
        at = f"{path}.coordinates"
        if kind == "Point":
            self.position(coords, at)
        elif kind == "MultiPoint":
            self._each(coords, at, self.position)
        elif kind == "LineString":
            self.line(coords, at)
        elif kind == "MultiLineString":
            self._each(coords, at, self.line)
        elif kind == "Polygon":
            self.polygon(coords, at)
        else:
            self._each(coords, at, self.polygon)
        if self.positions > before:
            self.types.add(kind)

    @staticmethod
    def _each(value: Any, path: str, check) -> None:
        if not isinstance(value, list):
            raise _invalid(path, "must be an array")
        for i, item in enumerate(value):
            check(item, f"{path}[{i}]")

    def feature(self, value: Any, path: str) -> dict[str, Any]:
        if not isinstance(value, dict) or value.get("type") != "Feature":
            raise _invalid(path, 'must be an object with "type": "Feature"')
        if "geometry" not in value:
            raise _invalid(path, 'missing "geometry" (use null for a feature without geometry)')
        properties = value.get("properties")
        if properties is not None and not isinstance(properties, dict):
            raise _invalid(f"{path}.properties", "must be an object or null")
        self.features += 1
        if self.features > self.max_features:
            raise AppError("GEOJSON_TOO_COMPLEX", 413, f"The file has more than {self.max_features} features.")
        if value["geometry"] is not None:
            self.geometry(value["geometry"], f"{path}.geometry")
        feature = {"type": "Feature", "properties": properties, "geometry": value["geometry"]}
        if "id" in value:
            feature["id"] = value["id"]
        return feature


def _check_crs(document: dict[str, Any]) -> None:
    crs = document.get("crs")
    if crs is None:
        return
    name = None
    if isinstance(crs, dict) and crs.get("type") == "name" and isinstance(crs.get("properties"), dict):
        name = crs["properties"].get("name")
    if not (isinstance(name, str) and name.strip().lower() in WGS84_NAMES):
        declared = json.dumps(crs)[:200]  # ASCII-escaped: the text goes into a JSON error response
        raise AppError(
            "UNSUPPORTED_GEOJSON", 422,
            f"Unsupported CRS {declared}. Only WGS84 (EPSG:4326 / CRS84) longitude/latitude is supported.",
        )


def parse_geojson(raw: bytes, settings: Settings) -> tuple[dict[str, Any], dict[str, Any]]:
    """Validate `raw`; return (normalised FeatureCollection, metadata fields: geometryTypes, featureCount, bounds)."""
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise _invalid("", "The file is not valid UTF-8 text.") from None

    def reject_constant(name: str) -> None:
        raise ValueError(f"{name} is not valid JSON")

    try:
        document = json.loads(text, parse_constant=reject_constant)
    except (ValueError, RecursionError) as exc:
        raise _invalid("", f"The file is not valid JSON ({exc.__class__.__name__}).") from None
    if not isinstance(document, dict):
        raise _invalid("", "The root must be a GeoJSON object.")

    _check_crs(document)
    scan = _Scan(settings)
    kind = document.get("type")
    if kind == "FeatureCollection":
        items = document.get("features")
        if not isinstance(items, list):
            raise _invalid("features", "must be an array")
        features = [scan.feature(item, f"features[{i}]") for i, item in enumerate(items)]
    elif kind == "Feature":
        features = [scan.feature(document, "")]
    elif kind in GEOMETRY_TYPES or kind == "GeometryCollection":
        scan.geometry(document, "")
        features = [{"type": "Feature", "properties": {}, "geometry": {"type": kind, "coordinates": document["coordinates"]}}]
    else:
        raise _invalid("type", f"unknown GeoJSON type {kind!r}")

    if scan.bounds is None:
        raise AppError("EMPTY_GEOJSON", 422, "The file has no geometry to show.")
    collection = {"type": "FeatureCollection", "features": features}
    return collection, {
        "geometryTypes": sorted(scan.types),
        "featureCount": len(features),
        "bounds": scan.bounds,
    }


def _basename(filename: str | None) -> str:
    return PureWindowsPath(filename or "").name


def _read_limited(source: BinaryIO, max_bytes: int) -> bytes:
    chunks: list[bytes] = []
    size = 0
    while chunk := source.read(CHUNK_SIZE):
        size += len(chunk)
        if size > max_bytes:
            raise AppError("FILE_TOO_LARGE", 413, f"The file exceeds the limit of {max_bytes} bytes.")
        chunks.append(chunk)
    return b"".join(chunks)


def process_vector_upload(
    source: BinaryIO, filename: str | None, storage: VectorStorage, settings: Settings
) -> dict[str, Any]:
    name = _basename(filename)
    if not name.lower().endswith(ALLOWED_EXTENSIONS):
        raise AppError("INVALID_FILE_TYPE", 400, "Only .geojson or .json files are supported.")
    raw = _read_limited(source, settings.max_vector_bytes)
    collection, info = parse_geojson(raw, settings)
    try:
        data = json.dumps(collection, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    except UnicodeEncodeError:
        # JSON allows a lone surrogate escape such as "\ud800", but it cannot be stored as UTF-8.
        raise _invalid("", "The file contains a text escape that is not valid Unicode (a lone surrogate).") from None

    vector_id = new_id()
    try:
        extension = name.rsplit(".", 1)[1].lower()
        write_bytes_atomic(storage.original_path(vector_id, extension), raw)
        write_bytes_atomic(storage.data_path(vector_id), data)
        metadata: dict[str, Any] = {
            "id": vector_id,
            "filename": name,
            "sizeBytes": len(raw),
            "createdAt": datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
            **info,
            "dataUrl": f"/api/vectors/{vector_id}/data.geojson",
        }
        storage.save_metadata(vector_id, metadata)  # last: a dataset exists only once this is written
        return metadata
    except BaseException:
        storage.delete_vector(vector_id)
        raise
