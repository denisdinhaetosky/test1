import hashlib
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from tests.test_api_rasters import assert_error, upload

SQUARE = [[105.0, 20.0], [105.5, 20.0], [105.5, 20.5], [105.0, 20.5], [105.0, 20.0]]
HOLE = [[105.1, 20.1], [105.2, 20.1], [105.2, 20.2], [105.1, 20.2], [105.1, 20.1]]


def feature(geometry, **props) -> dict:
    return {"type": "Feature", "properties": props, "geometry": geometry}


def collection(*features: dict, **extra) -> dict:
    return {"type": "FeatureCollection", **extra, "features": list(features)}


def post(client: TestClient, content, name: str = "data.geojson"):
    raw = content if isinstance(content, bytes) else json.dumps(content).encode("utf-8")
    return client.post("/api/vectors", files={"file": (name, raw, "application/geo+json")})


def vectors_dir(settings: Settings) -> Path:
    return settings.storage_dir / "vectors"


def vector_folders(settings: Settings) -> list[Path]:
    root = vectors_dir(settings)
    return list(root.iterdir()) if root.exists() else []


MIXED = collection(
    feature({"type": "Point", "coordinates": [105.0, 21.0]}),
    feature({"type": "MultiPoint", "coordinates": [[105.1, 21.1], [105.2, 21.2]]}),
    feature({"type": "LineString", "coordinates": [[104.0, 20.0], [104.5, 20.5]]}),
    feature({"type": "MultiLineString", "coordinates": [[[104.0, 22.0], [104.2, 22.2]], [[104.4, 22.4], [104.6, 22.6, 5]]]}),
    feature({"type": "Polygon", "coordinates": [SQUARE, HOLE]}),
    feature({"type": "MultiPolygon", "coordinates": [[SQUARE], [[[106.0, 23.0], [106.5, 23.0], [106.5, 23.5], [106.0, 23.0]]]]}),
    feature(None),
)


# TC-BE08-01
def test_upload_mixed_geometries(client: TestClient) -> None:
    response = post(client, MIXED)
    assert response.status_code == 201, response.text
    body = response.json()
    assert set(body) == {
        "id", "filename", "sizeBytes", "createdAt", "geometryTypes", "featureCount", "bounds", "featureIds", "dataUrl",
    }
    assert body["featureIds"] == "fid-v1"
    assert body["geometryTypes"] == sorted(["Point", "MultiPoint", "LineString", "MultiLineString", "Polygon", "MultiPolygon"])
    assert body["featureCount"] == 7
    assert body["bounds"] == [104.0, 20.0, 106.5, 23.5]  # altitude (3rd number) is ignored
    assert body["dataUrl"] == f"/api/vectors/{body['id']}/data.geojson"
    assert body["filename"] == "data.geojson"


# TC-BE08-02
@pytest.mark.parametrize(
    "document",
    [feature({"type": "Point", "coordinates": [105, 21]}, name="a"), {"type": "Polygon", "coordinates": [SQUARE]}],
)
def test_single_feature_or_geometry_is_wrapped(client: TestClient, document: dict) -> None:
    body = post(client, document).json()
    data = client.get(body["dataUrl"]).json()
    assert data["type"] == "FeatureCollection" and len(data["features"]) == 1
    assert data["features"][0]["type"] == "Feature"


# TC-BE08-03
@pytest.mark.parametrize(
    "crs",
    [
        None,
        "urn:ogc:def:crs:OGC:1.3:CRS84",
        "EPSG:4326",
        "epsg:4326",
        "urn:ogc:def:crs:EPSG::4326",
    ],
)
def test_wgs84_crs_is_accepted_and_dropped(client: TestClient, crs: str | None) -> None:
    extra = {"crs": {"type": "name", "properties": {"name": crs}}} if crs else {}
    response = post(client, collection(feature({"type": "Point", "coordinates": [105, 21]}), **extra))
    assert response.status_code == 201, response.text
    assert "crs" not in client.get(response.json()["dataUrl"]).json()


def test_null_crs_is_accepted(client: TestClient) -> None:
    assert post(client, collection(feature({"type": "Point", "coordinates": [1, 2]}), crs=None)).status_code == 201


# TC-BE08-04
@pytest.mark.parametrize(
    "crs",
    [
        {"type": "name", "properties": {"name": "urn:ogc:def:crs:EPSG::3857"}},
        {"type": "link", "properties": {"href": "http://example.com/crs", "type": "proj4"}},
        {"type": "name", "properties": {"name": "something strange"}},
        "EPSG:4326",
    ],
)
def test_other_crs_is_rejected(client: TestClient, settings: Settings, crs) -> None:
    response = post(client, collection(feature({"type": "Point", "coordinates": [105, 21]}), crs=crs))
    assert_error(response, 422, "UNSUPPORTED_GEOJSON")
    assert "CRS" in response.json()["detail"]
    assert vector_folders(settings) == []


# TC-BE08-05 / TC-BE08-09
INVALID_DOCUMENTS = {
    "cut json": json.dumps(MIXED).encode()[:200],
    "latin1": b'{"type":"FeatureCollection","features":[{"type":"Feature","properties":{"n":"\xe9"},"geometry":null}]}',
    "nan": b'{"type":"FeatureCollection","features":[{"type":"Feature","properties":{"n":NaN},"geometry":null}]}',
    "unknown type": {"type": "Foo"},
    "root is array": [1, 2],
    "features not array": {"type": "FeatureCollection", "features": {}},
    "open ring": collection(feature({"type": "Polygon", "coordinates": [[[0, 0], [1, 0], [1, 1], [0.5, 0.5]]]})),
    "ring too short": collection(feature({"type": "Polygon", "coordinates": [[[0, 0], [1, 0], [0, 0]]]})),
    "one-point line": collection(feature({"type": "LineString", "coordinates": [[0, 0]]})),
    "position of one": collection(feature({"type": "Point", "coordinates": [1]})),
    "bool in position": collection(feature({"type": "Point", "coordinates": [True, 1]})),
    "infinite number": b'{"type":"Point","coordinates":[1e999, 1]}',
    "feature without geometry key": collection({"type": "Feature", "properties": {}}),
    "properties not object": collection({"type": "Feature", "properties": 5, "geometry": None}),
    "unknown geometry type": collection(feature({"type": "Circle", "coordinates": [0, 0]})),
    "polygon without ring": collection(feature({"type": "Polygon", "coordinates": []})),
}


@pytest.mark.parametrize("name", list(INVALID_DOCUMENTS))
def test_invalid_geojson(client: TestClient, settings: Settings, name: str) -> None:
    response = post(client, INVALID_DOCUMENTS[name])
    assert_error(response, 400, "INVALID_GEOJSON")
    assert vector_folders(settings) == []


def test_error_detail_points_to_the_location(client: TestClient) -> None:
    document = collection(
        feature({"type": "Point", "coordinates": [1, 2]}),
        feature({"type": "Polygon", "coordinates": [[[0, 0], [1, 0], [1, 1], [0.5, 0.5]]]}),
    )
    detail = post(client, document).json()["detail"]
    assert detail.startswith("features[1].geometry.coordinates[0]") and "closed" in detail


def test_deeply_nested_json_is_rejected_cleanly(client: TestClient) -> None:
    assert_error(post(client, b"[" * 100_000 + b"]" * 100_000), 400, "INVALID_GEOJSON")


# TC-BE08-06
def test_coordinates_outside_lon_lat_range(client: TestClient, settings: Settings) -> None:
    response = post(client, collection(feature({"type": "Point", "coordinates": [500000, 1500000]})))
    assert_error(response, 422, "UNSUPPORTED_GEOJSON")
    assert "projected" in response.json()["detail"]
    assert_error(post(client, collection(feature({"type": "Point", "coordinates": [10, 95]}))), 422, "UNSUPPORTED_GEOJSON")
    collection_geometry = collection(feature({"type": "GeometryCollection", "geometries": []}))
    assert_error(post(client, collection_geometry), 422, "UNSUPPORTED_GEOJSON")
    assert_error(post(client, {"type": "GeometryCollection", "geometries": []}), 422, "UNSUPPORTED_GEOJSON")
    assert vector_folders(settings) == []


# TC-BE08-07
@pytest.mark.parametrize(
    "document",
    [collection(), collection(feature(None), feature(None)), collection(feature({"type": "MultiPoint", "coordinates": []}))],
)
def test_empty_dataset(client: TestClient, document: dict) -> None:
    assert_error(post(client, document), 422, "EMPTY_GEOJSON")


# TC-BE08-08
def test_limits(client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch) -> None:
    big = collection(*[feature({"type": "Point", "coordinates": [1, 2]}, text="x" * 100) for _ in range(20)])
    monkeypatch.setenv("MAX_VECTOR_BYTES", "1000")
    assert_error(post(client, big), 413, "FILE_TOO_LARGE")
    monkeypatch.delenv("MAX_VECTOR_BYTES")

    three = collection(*[feature({"type": "Point", "coordinates": [1, 2]}) for _ in range(3)])
    monkeypatch.setenv("MAX_VECTOR_FEATURES", "2")
    assert_error(post(client, three), 413, "GEOJSON_TOO_COMPLEX")
    monkeypatch.delenv("MAX_VECTOR_FEATURES")

    eleven = collection(feature({"type": "LineString", "coordinates": [[i, i] for i in range(11)]}))
    monkeypatch.setenv("MAX_VECTOR_POSITIONS", "10")
    assert_error(post(client, eleven), 413, "GEOJSON_TOO_COMPLEX")
    monkeypatch.setenv("MAX_VECTOR_POSITIONS", "11")
    assert post(client, eleven).status_code == 201  # exactly at the limit
    assert len(vector_folders(settings)) == 1


# TC-BE08-10
def test_list_get_and_data(client: TestClient) -> None:
    first = post(client, MIXED, "first.geojson").json()
    second = post(client, collection(feature({"type": "Point", "coordinates": [1, 2]})), "second.json").json()
    assert [item["id"] for item in client.get("/api/vectors").json()["items"]] == [second["id"], first["id"]]
    assert client.get(f"/api/vectors/{first['id']}").json() == first

    data = client.get(first["dataUrl"])
    assert data.status_code == 200
    assert data.headers["content-type"].startswith("application/geo+json")
    assert data.headers["cache-control"] == "public, max-age=86400"
    assert len(data.json()["features"]) == 7
    assert client.get(first["dataUrl"], headers={"If-None-Match": data.headers["etag"]}).status_code == 304


# TC-BE08-11
@pytest.mark.parametrize(
    "path",
    ["/api/vectors/0f8f3f3e-2a2e-4a49-9d6f-000000000000", "/api/vectors/abc", "/api/vectors/abc/data.geojson",
     "/api/vectors/0f8f3f3e-2a2e-4a49-9d6f-000000000000/data.geojson"],
)
def test_unknown_vector_is_404(client: TestClient, path: str) -> None:
    assert_error(client.get(path), 404, "VECTOR_NOT_FOUND")


# TC-BE08-12
def test_original_is_kept_and_data_survives_a_new_client(client: TestClient, settings: Settings) -> None:
    raw = json.dumps(MIXED, indent=2).encode("utf-8")
    body = post(client, raw, "mixed.GeoJSON").json()
    original = settings.storage_dir / "vectors" / body["id"] / "original.geojson"
    assert hashlib.sha256(original.read_bytes()).hexdigest() == hashlib.sha256(raw).hexdigest()

    from app.main import app

    fresh = TestClient(app)
    assert fresh.get(f"/api/vectors/{body['id']}").json() == body
    assert len(fresh.get(body["dataUrl"]).json()["features"]) == 7


# TC-BE08-13
def test_vectors_are_not_listed_as_rasters(client: TestClient, rgb_nocrs_tif: Path) -> None:
    raster_id = upload(client, rgb_nocrs_tif).json()["id"]
    post(client, MIXED)
    assert [item["id"] for item in client.get("/api/rasters").json()["items"]] == [raster_id]


# TC-BE08-14
def test_filename_and_extensions(client: TestClient) -> None:
    point = collection(feature({"type": "Point", "coordinates": [1, 2]}))
    assert post(client, point, "C:\\fakepath\\a.GEOJSON").json()["filename"] == "a.GEOJSON"
    assert post(client, point, "b.json").status_code == 201
    assert_error(post(client, point, "c.txt"), 400, "INVALID_FILE_TYPE")


def test_bom_is_accepted(client: TestClient) -> None:
    raw = b"\xef\xbb\xbf" + json.dumps(collection(feature({"type": "Point", "coordinates": [1, 2]}))).encode()
    assert post(client, raw).status_code == 201


def test_missing_file_field(client: TestClient) -> None:
    assert_error(client.post("/api/vectors"), 422, "INVALID_REQUEST")


# Error locations of a root-level geometry or feature have no stray ":" or "." prefix.
@pytest.mark.parametrize(
    ("document", "status", "code", "expected"),
    [
        ({"type": "GeometryCollection", "geometries": []}, 422, "UNSUPPORTED_GEOJSON", "GeometryCollection is not supported."),
        ({"type": "Point", "coordinates": [1]}, 400, "INVALID_GEOJSON", "coordinates: a position must be an array of 2 or 3 numbers"),
        ({"type": "LineString", "coordinates": [[0, 0]]}, 400, "INVALID_GEOJSON", "coordinates: must be an array of at least 2 positions"),
        (feature({"type": "LineString", "coordinates": [[0, 0]]}), 400, "INVALID_GEOJSON", "geometry.coordinates: must be an array of at least 2 positions"),
    ],
)
def test_root_level_error_has_clean_location(client: TestClient, document: dict, status: int, code: str, expected: str) -> None:
    response = post(client, document)
    assert_error(response, status, code)
    assert response.json()["detail"] == expected


def test_root_level_out_of_range_location(client: TestClient) -> None:
    detail = post(client, {"type": "Point", "coordinates": [500000, 1500000]}).json()["detail"]
    assert detail.startswith("coordinates: coordinates [500000, 1500000] are outside")
    detail = post(client, {"type": "Point", "coordinates": [10, 95]}).json()["detail"]
    assert not detail.startswith((".", ":"))


# Inputs that parse as JSON but must produce a clean 4xx, never a 500.
def test_huge_integer_coordinate_is_invalid(client: TestClient, settings: Settings) -> None:
    raw = ('{"type":"Point","coordinates":[1' + "0" * 400 + ", 0]}").encode()
    assert_error(post(client, raw), 400, "INVALID_GEOJSON")
    assert vector_folders(settings) == []


@pytest.mark.parametrize(
    "raw",
    [
        b'{"type":"Feature","properties":{"name":"\\ud800"},"geometry":{"type":"Point","coordinates":[1,2]}}',
        b'{"type":"Feature","id":"\\udc00","properties":null,"geometry":{"type":"Point","coordinates":[1,2]}}',
    ],
)
def test_lone_surrogate_is_invalid(client: TestClient, settings: Settings, raw: bytes) -> None:
    assert_error(post(client, raw), 400, "INVALID_GEOJSON")
    assert vector_folders(settings) == []


def test_lone_surrogate_in_crs_gives_a_clean_422(client: TestClient) -> None:
    raw = b'{"type":"FeatureCollection","crs":{"type":"name","properties":{"name":"\\ud800"}},"features":[]}'
    assert_error(post(client, raw), 422, "UNSUPPORTED_GEOJSON")


def test_failed_save_leaves_no_dataset(settings: Settings, monkeypatch: pytest.MonkeyPatch) -> None:
    from app.main import app

    client = TestClient(app, raise_server_exceptions=False)
    def boom(self, *args, **kwargs):
        raise OSError("disk full")

    monkeypatch.setattr("app.services.vector.VectorStorage.save_metadata", boom)
    point = collection(feature({"type": "Point", "coordinates": [1, 2]}))
    assert post(client, point).status_code == 500
    assert vector_folders(settings) == []
