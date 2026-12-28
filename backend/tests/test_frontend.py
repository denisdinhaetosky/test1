"""Serving the built frontend: SPA fallback, API 404/405s, caching and path safety (TC-INT01-06)."""

from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.frontend import mount_frontend
from app.main import app as real_app

INDEX_HTML = "<!doctype html><title>SPA</title>"
SECRET = "do-not-leak"
NOT_FOUND = {"detail": "Not Found", "code": "NOT_FOUND"}


@pytest.fixture
def client(tmp_path: Path) -> TestClient:
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text(INDEX_HTML)
    (dist / "favicon.svg").write_text("<svg/>")
    (dist / "assets" / "app.js").write_text("console.log(1)")
    (tmp_path / "secret.txt").write_text(SECRET)  # next to dist, not inside it

    application = FastAPI()
    application.exception_handlers.update(real_app.exception_handlers)  # same JSON errors as app.main

    @application.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    mount_frontend(application, dist)  # after the API routes, like app.main does
    return TestClient(application)


def test_client_side_route_returns_index_html(client: TestClient) -> None:
    for path in ("/", "/rasters/x/tiles/0/0", "/apiary"):
        response = client.get(path)
        assert response.status_code == 200
        assert response.text == INDEX_HTML
        assert response.headers["content-type"].startswith("text/html")


def test_index_html_is_revalidated_on_every_visit(client: TestClient) -> None:
    for path in ("/", "/rasters/x/tiles/0/0", "/index.html"):
        assert client.get(path).headers["cache-control"] == "no-cache"


def test_head_on_client_side_route_is_allowed(client: TestClient) -> None:
    response = client.head("/rasters/x/tiles/0/0")
    assert response.status_code == 200
    assert response.content == b""


@pytest.mark.parametrize("method", ["GET", "POST", "PUT", "PATCH", "DELETE"])
def test_unknown_api_path_is_a_json_404_for_every_method(client: TestClient, method: str) -> None:
    for path in ("/api/khong-ton-tai", "/api/rasters/x/unknown", "/api"):
        response = client.request(method, path)
        assert response.status_code == 404
        assert response.json() == NOT_FOUND


@pytest.mark.parametrize("method", ["POST", "DELETE"])
def test_known_api_path_with_wrong_method_stays_405_as_without_frontend(client: TestClient, method: str) -> None:
    without_frontend = TestClient(real_app).request(method, "/api/health")
    response = client.request(method, "/api/health")
    assert without_frontend.status_code == response.status_code == 405
    assert response.json() == without_frontend.json()


def test_real_api_routes_are_not_shadowed(client: TestClient) -> None:
    assert client.get("/api/health").json() == {"status": "ok"}


def test_files_of_the_build_are_served(client: TestClient) -> None:
    assert client.get("/favicon.svg").text == "<svg/>"
    assert client.get("/assets/app.js").text == "console.log(1)"


def test_missing_asset_is_a_json_404_not_index_html(client: TestClient) -> None:
    response = client.get("/assets/missing.js")
    assert response.status_code == 404
    assert response.json() == NOT_FOUND


@pytest.mark.parametrize(
    "path",
    ["/../secret.txt", "/..%2fsecret.txt", "/%2e%2e/secret.txt", "/assets/..%2f..%2fsecret.txt", "/../../etc/passwd"],
)
def test_path_traversal_does_not_leak_files_outside_dist(client: TestClient, path: str) -> None:
    response = client.get(path)
    assert SECRET not in response.text
    assert "root:" not in response.text
    assert response.text == INDEX_HTML or response.status_code == 404
