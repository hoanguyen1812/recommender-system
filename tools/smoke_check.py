import os
import sys
import tempfile
from pathlib import Path

URL_PREFIX = "/group98"
BASE_URL = f"http://localhost{URL_PREFIX}"
BASE_PATH_PLACEHOLDER = b"__recsys_base__"
PAGES = ["/", "/pantry", "/planner", "/group", "/compare", "/kitchen", "/recipes", "/recipes/view", "/about", "/admin"]
API_CALLS = ["/api/health", "/api/stats", "/api/recipes?limit=3"]
FRIDGE_REQUEST = {"ingredients": ["egg", "tomato", "onion"]}


def load_app(deploy_folder: Path):
    sys.path.insert(0, str(deploy_folder))
    from app import app

    return app


def check_get(client, path: str) -> bytes:
    response = client.get(path, base_url=BASE_URL)
    if response.status_code != 200:
        raise SystemExit(f"GET {URL_PREFIX}{path} answered {response.status_code}")
    if BASE_PATH_PLACEHOLDER in response.data:
        raise SystemExit(f"GET {URL_PREFIX}{path} still has the base-path placeholder")
    return response.data


def check_assets_use_prefix(home_page: bytes) -> None:
    if f"{URL_PREFIX}/_next/".encode() not in home_page:
        raise SystemExit(f"The home page does not load its assets from {URL_PREFIX}/_next/")


def check_fridge_search(client) -> None:
    response = client.post("/api/fridge/recommendations", json=FRIDGE_REQUEST, base_url=BASE_URL)
    if response.status_code != 200:
        raise SystemExit(f"The fridge search answered {response.status_code}")


def main() -> None:
    deploy_folder = Path(sys.argv[1]).resolve()
    os.environ.setdefault("RECSYS_DATA_DIR", tempfile.mkdtemp(prefix="recsys-data-"))
    app = load_app(deploy_folder)
    if app.debug:
        raise SystemExit("Debug mode is on")
    client = app.test_client()
    home_page = check_get(client, "/")
    check_assets_use_prefix(home_page)
    for path in PAGES + API_CALLS:
        check_get(client, path)
    check_fridge_search(client)
    print(f"Smoke check passed: {len(PAGES)} pages, {len(API_CALLS)} API calls and a fridge search under {URL_PREFIX}")


if __name__ == "__main__":
    main()
