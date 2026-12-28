"""Serving the built frontend: SPA fallback, API 404s and path safety (TC-INT01-06)."""

from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.frontend import mount_frontend

INDEX_HTML = "<!doctype html><title>SPA</title>"
SECRET = "do-not-leak"


@pytest.fixture
def client(tmp_path: Path) -> TestClient:
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text(INDEX_HTML)
    (dist / "favicon.svg").write_text("<svg/>")
    (dist / "assets" / "app.js").write_text("console.log(1)")
    (tmp_path / "secret.txt").write_text(SECRET)  # next to dist, not inside it

    application = FastAPI()

    @application.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    mount_frontend(application, dist)  # after the API routes, like app.main does
    return TestClient(application)


def test_client_side_route_returns_index_html(client: TestClient) -> None:
    for path in ("/", "/rasters/x/tiles/0/0"):
        response = client.get(path)
        assert response.status_code == 200
        assert response.text == INDEX_HTML
        assert response.headers["content-type"].startswith("text/html")


def test_unknown_api_path_is_a_json_404_not_index_html(client: TestClient) -> None:
    for path in ("/api/khong-ton-tai", "/api/rasters/x/unknown", "/api"):
        response = client.get(path)
        assert response.status_code == 404
        assert response.json() == {"detail": "Not Found", "code": "NOT_FOUND"}


def test_real_api_routes_are_not_shadowed(client: TestClient) -> None:
    assert client.get("/api/health").json() == {"status": "ok"}


def test_files_of_the_build_are_served(client: TestClient) -> None:
    assert client.get("/favicon.svg").text == "<svg/>"
    assert client.get("/assets/app.js").text == "console.log(1)"


def test_missing_asset_is_a_404_not_index_html(client: TestClient) -> None:
    assert client.get("/assets/missing.js").status_code == 404


@pytest.mark.parametrize(
    "path",
    ["/../secret.txt", "/..%2fsecret.txt", "/%2e%2e/secret.txt", "/assets/..%2f..%2fsecret.txt", "/../../etc/passwd"],
)
def test_path_traversal_does_not_leak_files_outside_dist(client: TestClient, path: str) -> None:
    response = client.get(path)
    assert SECRET not in response.text
    assert "root:" not in response.text
    assert response.text == INDEX_HTML or response.status_code == 404
