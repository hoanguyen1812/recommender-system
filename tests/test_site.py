from pathlib import Path

import pytest
from flask.testing import FlaskClient

from recipe_app.settings import RECIPE_SCOPE_PREVIEW
from recipe_app.site import SiteFiles
from tests.conftest import make_app

PREFIX = "/group98"


def write(file: Path, text: str) -> None:
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(text, "utf-8")


@pytest.fixture
def frontend(tmp_path: Path) -> Path:
    root = tmp_path / "frontend"
    write(root / "index.html", '<link href="/__recsys_base__/_next/static/app.css">home')
    write(root / "pantry.html", "<a href=\"/__recsys_base__/recipes\">pantry</a>")
    write(root / "404.html", "missing page")
    write(root / "_next" / "static" / "app.js", 'const basePath="/__recsys_base__";')
    write(root / "pantry" / "__next.pantry" / "__PAGE__.txt", "segment /__recsys_base__/pantry")
    write(tmp_path / "secret.txt", "outside")
    return root


@pytest.fixture
def client(tmp_path: Path, frontend: Path) -> FlaskClient:
    app = make_app(tmp_path / "data", RECIPE_SCOPE_PREVIEW)
    app.extensions["site_files"] = SiteFiles(frontend)
    return app.test_client()


def test_pages_get_the_prefix_the_server_mounts_them_under(client: FlaskClient) -> None:
    response = client.get("/", base_url=f"http://localhost{PREFIX}")
    assert response.status_code == 200
    assert response.mimetype == "text/html"
    assert response.get_data(as_text=True) == '<link href="/group98/_next/static/app.css">home'


def test_pages_at_the_root_drop_the_placeholder(client: FlaskClient) -> None:
    assert client.get("/pantry").get_data(as_text=True) == '<a href="/recipes">pantry</a>'


def test_scripts_are_rewritten_and_cached_for_a_year(client: FlaskClient) -> None:
    response = client.get("/_next/static/app.js", base_url=f"http://localhost{PREFIX}")
    assert response.get_data(as_text=True) == 'const basePath="/group98";'
    assert "immutable" in response.headers["Cache-Control"]


def test_segment_requests_map_dots_to_folders(client: FlaskClient) -> None:
    response = client.get("/pantry/__next.pantry.__PAGE__.txt")
    assert response.status_code == 200
    assert response.mimetype == "text/x-component"
    assert response.get_data(as_text=True) == "segment /pantry"


def test_unknown_pages_show_the_exported_404_page(client: FlaskClient) -> None:
    response = client.get("/no-such-page")
    assert response.status_code == 404
    assert response.get_data(as_text=True) == "missing page"


def test_unknown_api_paths_answer_json(client: FlaskClient) -> None:
    response = client.get("/api/no-such-route")
    assert response.status_code == 404
    assert response.get_json()["error"]["code"] == "not_found"


def test_files_outside_the_frontend_folder_are_not_served(client: FlaskClient) -> None:
    assert client.get("/../secret.txt").status_code == 404
    assert client.get("/%2e%2e/secret.txt").status_code == 404


def test_oversized_request_bodies_are_refused(client: FlaskClient) -> None:
    response = client.post("/api/fridge/recommendations", data=b"x" * (1024 * 1024 + 1), content_type="application/json")
    assert response.status_code == 413
    assert response.get_json()["error"]["code"] == "http_error"
