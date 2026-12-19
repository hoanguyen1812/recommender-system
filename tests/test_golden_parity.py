import json
from pathlib import Path
from typing import Any

import pytest
from flask.testing import FlaskClient

from recipe_app.settings import RECIPE_SCOPE_PREVIEW
from tests.conftest import make_app

GOLDEN_FOLDER = Path(__file__).resolve().parent / "golden"
GOLDEN_CASES = json.loads((GOLDEN_FOLDER / "cases.json").read_text("utf-8"))
GOLDEN_RESPONSES = json.loads((GOLDEN_FOLDER / "responses.json").read_text("utf-8"))


@pytest.fixture(scope="module")
def golden_client(tmp_path_factory: pytest.TempPathFactory) -> FlaskClient:
    app = make_app(tmp_path_factory.mktemp("golden"), RECIPE_SCOPE_PREVIEW)
    return app.test_client()


def same_json(actual: Any, expected: Any, where: str = "$") -> str | None:
    if isinstance(expected, bool) or isinstance(actual, bool):
        return None if actual is expected else f"{where}: {actual!r} != {expected!r}"
    if isinstance(expected, (int, float)) and isinstance(actual, (int, float)):
        return None if actual == expected else f"{where}: {actual!r} != {expected!r}"
    if isinstance(expected, dict) and isinstance(actual, dict):
        if actual.keys() != expected.keys():
            return f"{where}: keys {sorted(actual)} != {sorted(expected)}"
        for key, value in expected.items():
            problem = same_json(actual[key], value, f"{where}.{key}")
            if problem:
                return problem
        return None
    if isinstance(expected, list) and isinstance(actual, list):
        if len(actual) != len(expected):
            return f"{where}: length {len(actual)} != {len(expected)}"
        for index, (actual_item, expected_item) in enumerate(zip(actual, expected, strict=True)):
            problem = same_json(actual_item, expected_item, f"{where}[{index}]")
            if problem:
                return problem
        return None
    return None if actual == expected and type(actual) is type(expected) else f"{where}: {actual!r} != {expected!r}"


def call_case(client: FlaskClient, case: dict[str, Any]):
    url = f"/api/{case['path']}"
    if "body" in case:
        return client.post(url, data=json.dumps(case["body"]), content_type="application/json")
    return client.get(url)


def test_every_case_has_a_recorded_response() -> None:
    assert sorted(case["name"] for case in GOLDEN_CASES) == sorted(GOLDEN_RESPONSES)


@pytest.mark.parametrize("case", GOLDEN_CASES, ids=[case["name"] for case in GOLDEN_CASES])
def test_answers_exactly_as_the_typescript_backend(golden_client: FlaskClient, case: dict[str, Any]) -> None:
    expected = GOLDEN_RESPONSES[case["name"]]
    response = call_case(golden_client, case)
    assert response.status_code == expected["status"]
    problem = same_json(response.get_json(), expected["body"])
    assert problem is None, problem
