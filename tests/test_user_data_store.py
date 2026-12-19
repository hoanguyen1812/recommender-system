import sqlite3
from pathlib import Path

import pytest

from recipe_app.database import open_app_connection
from recipe_app.user_data.errors import UserDataError
from recipe_app.user_data.startup import prepare_app_database
from recipe_app.user_data.store import UserDataStore
from tests.user_data_support import (
    OMELETTE,
    count_rows,
    deterministic_store_options,
    open_prepared_database,
    plan_request,
    rating,
    search_request,
)


@pytest.fixture
def connection(tmp_path: Path) -> sqlite3.Connection:
    return open_prepared_database(tmp_path)


@pytest.fixture
def store(connection: sqlite3.Connection) -> UserDataStore:
    return UserDataStore(connection, deterministic_store_options())


class TestInteractionLog:
    def test_logs_each_save_open_update_and_delete_with_the_item_it_touched(self, store: UserDataStore) -> None:
        search_id = store.save_search("user", search_request(["egg"]))
        store.record_opened("user", search_id, {**OMELETTE, "recipeId": 42, "rank": 1})
        plan_id = store.save_plan("user", plan_request("Busy week"))
        store.update_plan("user", plan_id, {"name": "Calm week"})
        copy = store.duplicate_plan_to_next_week("user", plan_id)
        store.delete_plan("user", copy["id"])
        store.delete_search("user", search_id)

        events = store.list_interactions("user")
        assert [event["eventType"] for event in events] == [
            "search_saved",
            "recipe_opened",
            "plan_saved",
            "plan_updated",
            "plan_duplicated",
            "plan_deleted",
            "search_deleted",
        ]
        assert events[1]["recipeId"] == 42
        assert events[1]["searchId"] == search_id
        assert events[1]["details"] == {"recipeName": "Omelette", "bucket": "cook_now", "rank": 1}
        assert events[2]["details"]["recipeIds"] == [1001, 135599]
        assert events[3]["details"] == {"weekStart": "2026-12-07"}

    def test_logs_nothing_when_a_change_is_refused(self, store: UserDataStore) -> None:
        with pytest.raises(UserDataError) as invalid:
            store.save_search("user", search_request([]))
        with pytest.raises(UserDataError) as missing:
            store.delete_plan("user", "missing")
        assert [invalid.value.code, missing.value.code] == ["validation_error", "not_found"]
        assert store.list_interactions("user") == []

    def test_keeps_a_roles_log_apart_and_removes_it_with_delete_all(self, store: UserDataStore) -> None:
        store.save_search("admin", search_request(["egg"]))
        store.save_search("user", search_request(["rice"]))
        store.clear_data("user")
        assert store.list_interactions("user") == []
        assert len(store.list_interactions("admin")) == 1

    def test_writes_timestamps_like_javascript(self, store: UserDataStore) -> None:
        store.save_search("user", search_request(["egg"]))
        [search] = store.list_searches("user", 10)
        [event] = store.list_interactions("user")
        assert [search["createdAt"], event["occurredAt"]] == ["2026-12-04T09:00:01.000Z", "2026-12-04T09:00:02.000Z"]


class TestPreferences:
    def test_stores_one_value_per_role_and_key_replacing_the_previous_one(self, store: UserDataStore) -> None:
        assert store.get_preference("user", "fridge") is None
        store.save_preference("user", "fridge", {"ingredients": ["egg"]})
        store.save_preference("user", "fridge", {"ingredients": ["rice"]})
        assert store.get_preference("user", "fridge") == {"ingredients": ["rice"]}
        assert store.get_preference("admin", "fridge") is None


class TestTables:
    def test_removes_a_deleted_searchs_opened_recipes_and_a_deleted_plans_meals(
        self, connection: sqlite3.Connection, store: UserDataStore
    ) -> None:
        search_id = store.save_search("user", search_request(["egg"]))
        store.record_opened("user", search_id, {**OMELETTE, "rank": 1})
        plan_id = store.save_plan("user", plan_request("Busy week"))

        store.delete_search("user", search_id)
        store.delete_plan("user", plan_id)

        assert count_rows(connection, "app_search_opened_recipes") == 0
        assert count_rows(connection, "app_meal_plan_items") == 0
        assert connection.execute("PRAGMA foreign_key_check").fetchall() == []

    def test_opens_an_existing_database_file_again_without_losing_data(self, tmp_path: Path) -> None:
        first = open_prepared_database(tmp_path)
        UserDataStore(first, deterministic_store_options()).save_search("user", search_request(["egg"]))
        first.close()

        reopened = open_app_connection(tmp_path / "user-data.db")
        prepare_app_database(reopened)
        assert count_rows(reopened, "app_users") == 2
        assert count_rows(reopened, "app_saved_searches") == 1
        assert reopened.execute('SELECT count(*) FROM "__drizzle_migrations"').fetchone()[0] == 2
        reopened.close()

    def test_uses_write_ahead_logging(self, connection: sqlite3.Connection) -> None:
        assert connection.execute("PRAGMA journal_mode").fetchone()[0] == "wal"

    def test_stores_the_search_dedupe_key_in_the_same_form_as_before(
        self, connection: sqlite3.Connection, store: UserDataStore
    ) -> None:
        store.save_search("user", search_request([" Milk", "egg"], filters={
            "exclude": ["Nuts"], "diet": "vegan", "maxDurationMinutes": 30.0, "maxMissing": 1, "sort": "quickest"
        }))
        stored = connection.execute("SELECT query_key, filters_json FROM app_saved_searches").fetchone()
        assert stored["query_key"] == (
            '{"ingredients":["egg","milk"],"staples":["salt","water"],"exclude":["nuts"],'
            '"diet":"vegan","maxDurationMinutes":30,"maxMissing":1}'
        )
        assert stored["filters_json"] == (
            '{"exclude":["Nuts"],"diet":"vegan","maxDurationMinutes":30,"maxMissing":1,"sort":"quickest"}'
        )


class TestRatings:
    def test_logs_each_rating_with_the_previous_stars_and_each_removal(self, store: UserDataStore) -> None:
        store.rate_recipe("user", rating(42, 3))
        store.rate_recipe("user", rating(42, 5))
        store.remove_rating("user", 42)

        events = store.list_interactions("user")
        assert [[event["eventType"], event["recipeId"], event["details"]] for event in events] == [
            ["recipe_rated", 42, {"recipeName": "Omelette 42", "stars": 3, "previousStars": None}],
            ["recipe_rated", 42, {"recipeName": "Omelette 42", "stars": 5, "previousStars": 3}],
            ["rating_removed", 42, {"recipeName": "Omelette 42", "previousStars": 5}],
        ]

    def test_logs_nothing_when_a_rating_is_refused(self, store: UserDataStore) -> None:
        with pytest.raises(UserDataError) as invalid:
            store.rate_recipe("user", rating(42, 9))
        with pytest.raises(UserDataError) as missing:
            store.remove_rating("user", 42)
        assert [invalid.value.code, missing.value.code] == ["validation_error", "not_found"]
        assert store.list_interactions("user") == []

    @pytest.mark.parametrize("stars", [0, 6])
    def test_refuses_out_of_range_stars_in_the_table_itself(self, connection: sqlite3.Connection, stars: int) -> None:
        with pytest.raises(sqlite3.IntegrityError, match="CHECK constraint failed"):
            connection.execute(
                "INSERT INTO app_recipe_ratings "
                "(user_id, recipe_id, recipe_name, stars, created_at, updated_at, recency) "
                "VALUES ('user', 1, 'Omelette', ?, '2026-12-14', '2026-12-14', 1)",
                (stars,),
            )

    def test_refuses_a_recipe_that_is_not_in_the_data_set(self, connection: sqlite3.Connection) -> None:
        only_recipe_one = UserDataStore(
            connection, deterministic_store_options(), recipe_exists=lambda recipe_id: recipe_id == 1
        )
        only_recipe_one.rate_recipe("user", rating(1, 4))
        with pytest.raises(UserDataError) as error:
            only_recipe_one.rate_recipe("user", rating(2, 4))
        assert error.value.code == "validation_error"
        assert count_rows(connection, "app_recipe_ratings") == 1

    def test_removes_a_roles_ratings_when_its_user_row_is_deleted(
        self, connection: sqlite3.Connection, store: UserDataStore
    ) -> None:
        store.rate_recipe("user", rating(1, 4))
        connection.execute("DELETE FROM app_users WHERE id = 'user'")
        assert count_rows(connection, "app_recipe_ratings") == 0
