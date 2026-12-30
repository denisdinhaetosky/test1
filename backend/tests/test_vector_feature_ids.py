"""CR-09 / BE-11: permanent feature ids (`fid`), numbering of old datasets, polygon feature list."""

import hashlib
import json
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.errors import AppError
from app.services.storage import VectorStorage
from app.services.vector import load_feature
from tests.test_api_rasters import assert_error
from tests.test_vector import HOLE, SQUARE, collection, feature, post

POINT = {"type": "Point", "coordinates": [105.0, 21.0]}
POLYGON = {"type": "Polygon", "coordinates": [SQUARE, HOLE]}
SQUARE_BBOX = [105.0, 20.0, 105.5, 20.5]
MULTI = {"type": "MultiPolygon", "coordinates": [[SQUARE], [[[106.0, 23.0], [106.5, 23.0], [106.5, 23.5], [106.0, 23.0]]]]}


def with_id(item: dict, value) -> dict:
    return {**item, "id": value}


def vector_files(settings: Settings, vector_id: str) -> tuple[Path, Path]:
    folder = settings.storage_dir / "vectors" / vector_id
    return folder / "data.geojson", folder / "metadata.json"


def make_old_dataset(settings: Settings, vector_id: str) -> None:
    """Turn a dataset into the shape stored before CR-09: original `id`, no marker, no `featureIds` in metadata."""
    data_path, metadata_path = vector_files(settings, vector_id)
    data = json.loads(data_path.read_text(encoding="utf-8"))
    features = []
    for item in data["features"]:
        old = {key: value for key, value in item.items() if key not in ("id", "sourceId")}
        if "sourceId" in item:
            old["id"] = item["sourceId"]
        features.append(old)
    data_path.write_text(json.dumps({"type": "FeatureCollection", "features": features}), encoding="utf-8")
    metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
    del metadata["featureIds"]
    metadata_path.write_text(json.dumps(metadata), encoding="utf-8")


def count_writes(monkeypatch: pytest.MonkeyPatch) -> list[Path]:
    """Record every data file written by the numbering of old datasets."""
    from app.services import vector as vector_module

    written: list[Path] = []
    real = vector_module.write_bytes_atomic

    def spy(path: Path, data: bytes) -> None:
        written.append(path)
        real(path, data)

    monkeypatch.setattr(vector_module, "write_bytes_atomic", spy)
    return written


# TC-BE11-01
def test_upload_numbers_features_and_keeps_the_original_id(client: TestClient, settings: Settings) -> None:
    document = collection(
        feature(POINT, name="p"), feature(POLYGON, name="q"), feature(MULTI),
    )
    document["features"][0]["id"] = "a"
    document["features"][1]["id"] = 7
    body = post(client, document).json()
    assert body["featureIds"] == "fid-v1"

    data = client.get(body["dataUrl"]).json()
    assert data["featureIds"] == "fid-v1"
    assert [f["id"] for f in data["features"]] == [0, 1, 2]
    assert [f.get("sourceId", "absent") for f in data["features"]] == ["a", 7, "absent"]
    for stored, sent in zip(data["features"], document["features"]):
        assert stored["properties"] == sent["properties"]
        assert stored["geometry"] == sent["geometry"]


# TC-BE11-03
def test_odd_ids_still_give_unique_fids(client: TestClient) -> None:
    ids = ["x", "x", 1, 1, 1.5, 2**62, True, None, "0"]
    document = collection(*[with_id(feature(POINT), value) for value in ids])
    body = post(client, document).json()
    features = client.get(body["dataUrl"]).json()["features"]
    assert [f["id"] for f in features] == list(range(len(ids)))
    assert [f["sourceId"] for f in features] == ids
    assert [type(f["sourceId"]) for f in features] == [type(value) for value in ids]


def test_single_feature_and_bare_geometry_are_numbered(client: TestClient) -> None:
    for document in (with_id(feature(POINT, name="a"), "k"), POLYGON):
        data = client.get(post(client, document).json()["dataUrl"]).json()
        assert [f["id"] for f in data["features"]] == [0]
    assert client.get(post(client, with_id(feature(POINT), "k")).json()["dataUrl"]).json()["features"][0]["sourceId"] == "k"


# TC-BE11-02
def test_old_dataset_is_numbered_once(client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch) -> None:
    document = collection(with_id(feature(POINT), "a"), with_id(feature(POLYGON), 7), feature(MULTI))
    body = post(client, document).json()
    data_path, metadata_path = vector_files(settings, body["id"])
    original = next(data_path.parent.glob("original.*"))
    original_hash = hashlib.sha256(original.read_bytes()).hexdigest()
    make_old_dataset(settings, body["id"])
    old_data = json.loads(data_path.read_text(encoding="utf-8"))
    assert "featureIds" not in json.loads(metadata_path.read_text(encoding="utf-8"))
    written = count_writes(monkeypatch)

    first = client.get(f"/api/vectors/{body['id']}")
    assert first.json() == body
    assert written == [data_path]
    assert json.loads(metadata_path.read_text(encoding="utf-8"))["featureIds"] == "fid-v1"

    numbered = json.loads(data_path.read_text(encoding="utf-8"))
    assert [f["id"] for f in numbered["features"]] == [0, 1, 2]
    assert [f.get("sourceId", "absent") for f in numbered["features"]] == ["a", 7, "absent"]
    for new, old in zip(numbered["features"], old_data["features"]):
        assert new["properties"] == old["properties"] and new["geometry"] == old["geometry"]

    mtime = data_path.stat().st_mtime_ns
    assert client.get(f"/api/vectors/{body['id']}").json() == body
    assert client.get("/api/vectors").json()["items"] == [body]
    assert client.get(body["dataUrl"]).status_code == 200
    assert written == [data_path] and data_path.stat().st_mtime_ns == mtime
    assert hashlib.sha256(original.read_bytes()).hexdigest() == original_hash


def test_numbering_changes_the_etag_of_the_data(client: TestClient, settings: Settings) -> None:
    body = post(client, collection(with_id(feature(POINT), "a"))).json()
    data_path, _ = vector_files(settings, body["id"])
    before = client.get(body["dataUrl"]).headers["etag"]
    make_old_dataset(settings, body["id"])
    after = client.get(body["dataUrl"])
    assert after.headers["etag"] != before
    assert after.json()["features"][0]["id"] == 0
    assert client.get(body["dataUrl"], headers={"If-None-Match": before}).status_code == 200
    assert data_path.is_file()


def test_every_read_endpoint_numbers_an_old_dataset(client: TestClient, settings: Settings) -> None:
    for read in (
        lambda body: client.get("/api/vectors"),
        lambda body: client.get(f"/api/vectors/{body['id']}"),
        lambda body: client.get(body["dataUrl"]),
        lambda body: client.get(f"/api/vectors/{body['id']}/features?geometry=polygon"),
    ):
        body = post(client, collection(with_id(feature(POLYGON), "a"))).json()
        make_old_dataset(settings, body["id"])
        assert read(body).status_code == 200
        data_path, metadata_path = vector_files(settings, body["id"])
        assert json.loads(data_path.read_text(encoding="utf-8"))["features"][0]["id"] == 0
        assert json.loads(metadata_path.read_text(encoding="utf-8"))["featureIds"] == "fid-v1"


def test_a_stop_between_data_and_metadata_does_not_number_twice(client: TestClient, settings: Settings) -> None:
    body = post(client, collection(with_id(feature(POINT), "a"), with_id(feature(POINT), "b"))).json()
    data_path, metadata_path = vector_files(settings, body["id"])
    before = json.loads(data_path.read_text(encoding="utf-8"))
    metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
    del metadata["featureIds"]  # the data file was replaced, the metadata was not
    metadata_path.write_text(json.dumps(metadata), encoding="utf-8")

    assert client.get(f"/api/vectors/{body['id']}").json()["featureIds"] == "fid-v1"
    assert json.loads(data_path.read_text(encoding="utf-8")) == before


def test_a_failed_write_is_not_remembered(client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch) -> None:
    body = post(client, collection(with_id(feature(POLYGON), "a"))).json()
    data_path, metadata_path = vector_files(settings, body["id"])
    make_old_dataset(settings, body["id"])
    old_data, old_metadata = data_path.read_bytes(), metadata_path.read_bytes()

    def boom(path: Path, data: bytes) -> None:
        raise OSError("disk full")

    with monkeypatch.context() as patch:
        patch.setattr("app.services.vector.write_bytes_atomic", boom)
        response = client.get(f"/api/vectors/{body['id']}")
        assert response.status_code == 200 and "featureIds" not in response.json()
        assert data_path.read_bytes() == old_data and metadata_path.read_bytes() == old_metadata
        assert_error(client.get(f"/api/vectors/{body['id']}/features"), 500, "INTERNAL_ERROR")

    assert client.get(f"/api/vectors/{body['id']}").json()["featureIds"] == "fid-v1"


# TC-BE11-05
def test_concurrent_requests_number_an_old_dataset_once(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    body = post(client, collection(*[with_id(feature(POLYGON), f"id{i}") for i in range(50)])).json()
    data_path, _ = vector_files(settings, body["id"])
    make_old_dataset(settings, body["id"])
    written = count_writes(monkeypatch)
    count = 8
    barrier = threading.Barrier(count)

    def get(_: int) -> tuple[int, bytes]:
        barrier.wait()
        response = client.get(body["dataUrl"])
        return response.status_code, response.content

    with ThreadPoolExecutor(count) as pool:
        results = list(pool.map(get, range(count)))
    assert {status for status, _ in results} == {200}
    assert len({content for _, content in results}) == 1
    assert written == [data_path]
    features = json.loads(results[0][1])["features"]
    assert [f["id"] for f in features] == list(range(50))
    assert [f["sourceId"] for f in features] == [f"id{i}" for i in range(50)]


# TC-BE11-04
def test_features_lists_only_polygons_with_labels(client: TestClient) -> None:
    document = collection(
        feature(POINT, name="point"),
        feature(POLYGON, name="Field A", NAME="ignored"),
        feature(MULTI, NAME="Field B"),
        feature(POLYGON, name=12, Name="  ", ten="Thửa 3"),
        feature(POLYGON, title="Title only"),
        feature(POLYGON, name=None, other="x"),
        feature(None, name="no geometry"),
        feature({"type": "LineString", "coordinates": [[1, 2], [3, 4]]}, name="line"),
    )
    body = post(client, document).json()
    response = client.get(f"/api/vectors/{body['id']}/features?geometry=polygon")
    assert response.status_code == 200
    assert response.json() == {
        "items": [
            {"fid": 1, "label": "Field A", "geometryType": "Polygon", "bbox": SQUARE_BBOX},
            {"fid": 2, "label": "Field B", "geometryType": "MultiPolygon", "bbox": [105.0, 20.0, 106.5, 23.5]},
            {"fid": 3, "label": "Thửa 3", "geometryType": "Polygon", "bbox": SQUARE_BBOX},
            {"fid": 4, "label": "Title only", "geometryType": "Polygon", "bbox": SQUARE_BBOX},
            {"fid": 5, "label": None, "geometryType": "Polygon", "bbox": SQUARE_BBOX},
        ]
    }
    assert client.get(f"/api/vectors/{body['id']}/features").json() == response.json()


# TC-BE14-01: the bbox covers every part of a MultiPolygon, ignores the height of 3D positions and is in lon/lat.
def test_features_bbox_of_multipolygon_and_3d_positions(client: TestClient) -> None:
    three_d = {"type": "Polygon", "coordinates": [[[100.0, -5.0, 12.0], [101.0, -5.0, 9.0], [101.0, -4.0, 30.0], [100.0, -5.0, 12.0]]]}
    far = {"type": "MultiPolygon", "coordinates": [[[[-10.0, 50.0], [-9.0, 50.0], [-9.0, 51.0], [-10.0, 50.0]]], [[[20.0, -30.0], [21.0, -30.0], [21.0, -29.0], [20.0, -30.0]]]]}
    body = post(client, collection(feature(three_d), feature(far))).json()
    items = client.get(f"/api/vectors/{body['id']}/features").json()["items"]
    assert [item["bbox"] for item in items] == [[100.0, -5.0, 101.0, -4.0], [-10.0, -30.0, 21.0, 51.0]]


def test_features_of_a_dataset_without_polygons_is_empty(client: TestClient) -> None:
    body = post(client, collection(feature(POINT))).json()
    assert client.get(f"/api/vectors/{body['id']}/features").json() == {"items": []}


def test_features_errors(client: TestClient) -> None:
    body = post(client, collection(feature(POLYGON))).json()
    assert_error(client.get(f"/api/vectors/{body['id']}/features?geometry=line"), 422, "INVALID_REQUEST")
    assert_error(client.get(f"/api/vectors/{body['id']}/features?geometry="), 422, "INVALID_REQUEST")
    for vector_id in ("0f8f3f3e-2a2e-4a49-9d6f-000000000000", "abc"):
        assert_error(client.get(f"/api/vectors/{vector_id}/features"), 404, "VECTOR_NOT_FOUND")


def test_load_feature(client: TestClient, settings: Settings) -> None:
    body = post(client, collection(with_id(feature(POINT), "a"), with_id(feature(POLYGON, name="q"), "b"))).json()
    storage = VectorStorage(settings.storage_dir)
    found = load_feature(storage, body["id"], 1)
    assert found["id"] == 1 and found["sourceId"] == "b" and found["geometry"] == POLYGON
    assert found["properties"] == {"name": "q"}
    for missing in (2, -1, 99):
        with pytest.raises(AppError) as error:
            load_feature(storage, body["id"], missing)
        assert (error.value.http_status, error.value.code) == (404, "FEATURE_NOT_FOUND")
    with pytest.raises(AppError) as error:
        load_feature(storage, "0f8f3f3e-2a2e-4a49-9d6f-000000000000", 0)
    assert error.value.code == "VECTOR_NOT_FOUND"


def test_load_feature_numbers_an_old_dataset_and_ignores_order_changes(client: TestClient, settings: Settings) -> None:
    body = post(client, collection(with_id(feature(POINT), 1), with_id(feature(POLYGON, name="q"), 0))).json()
    make_old_dataset(settings, body["id"])
    storage = VectorStorage(settings.storage_dir)
    # The file ids 1 and 0 are the sources, not the fids: fid 0 is the first feature of the file.
    assert load_feature(storage, body["id"], 0)["geometry"] == POINT
    assert load_feature(storage, body["id"], 1)["sourceId"] == 0
