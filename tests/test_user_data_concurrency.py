import json
from concurrent.futures import ThreadPoolExecutor

from flask import Flask

from recipe_app.database import open_app_connection
from tests.user_data_support import ROLE_HEADER, count_rows, plan_request, search_request

THREADS = 5
REQUESTS_PER_THREAD = 12


def save_searches(app: Flask, thread_number: int) -> list[int]:
    client = app.test_client()
    statuses = []
    for request_number in range(REQUESTS_PER_THREAD):
        response = client.post(
            "/api/me/searches",
            headers={ROLE_HEADER: "user"},
            data=json.dumps(search_request([f"item-{thread_number}-{request_number}"])),
        )
        statuses.append(response.status_code)
        rating = client.put(
            "/api/me/ratings/9", headers={ROLE_HEADER: "user"}, data=json.dumps({"recipeName": "Omelette", "stars": 3})
        )
        statuses.append(rating.status_code)
    return statuses


def save_the_same_plan(app: Flask) -> int:
    response = app.test_client().post(
        "/api/me/plans", headers={ROLE_HEADER: "admin"}, data=json.dumps(plan_request("Busy week"))
    )
    return response.status_code


def test_concurrent_writes_all_succeed_and_keep_the_counters_unique(preview_app: Flask) -> None:
    with ThreadPoolExecutor(max_workers=THREADS) as pool:
        results = list(pool.map(lambda number: save_searches(preview_app, number), range(THREADS)))

    assert {status for statuses in results for status in statuses} == {200}
    connection = open_app_connection(preview_app.config["APP_DATABASE_PATH"])
    saved_requests = THREADS * REQUESTS_PER_THREAD
    assert count_rows(connection, "app_saved_searches") == 50
    assert count_rows(connection, "app_recipe_ratings") == 1
    assert count_rows(connection, "app_interaction_events") == 2 * saved_requests
    recencies = [row[0] for row in connection.execute("SELECT recency FROM app_saved_searches")]
    assert len(set(recencies)) == len(recencies)


def test_concurrent_saves_of_the_same_plan_keep_one_plan(preview_app: Flask) -> None:
    with ThreadPoolExecutor(max_workers=THREADS) as pool:
        statuses = list(pool.map(lambda _number: save_the_same_plan(preview_app), range(THREADS * 2)))

    assert set(statuses) == {200}
    connection = open_app_connection(preview_app.config["APP_DATABASE_PATH"])
    assert count_rows(connection, "app_meal_plans") == 1
    assert count_rows(connection, "app_meal_plan_items") == 2
