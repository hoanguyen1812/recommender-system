import math
from datetime import UTC, datetime

import pytest

from recipe_app.user_data.js_compat import iso_timestamp, js_number, json_text, parse_json_text
from recipe_app.user_data.rules import copy_name, first_free_plan_name, name_for_week, search_query_key
from recipe_app.user_data.schemas import SAVE_SEARCH
from tests.user_data_support import search_request


def query_key(ingredients: list[str], **overrides: object) -> str:
    return search_query_key(SAVE_SEARCH.validate_python(search_request(ingredients, **overrides)))


class TestSearchQueryKey:
    def test_ignores_ingredient_order_case_and_the_sort_order(self) -> None:
        first = search_request(["Egg", "milk"])
        quickest = {**first["filters"], "sort": "quickest"}
        assert query_key(["Egg", "milk"]) == query_key(["milk", "egg"], filters=quickest)

    def test_ignores_the_staples_list_when_staples_are_switched_off(self) -> None:
        off = query_key(["egg"], useStaples=False, staples=["salt"])
        assert off == query_key(["egg"], useStaples=False, staples=[])
        assert off != query_key(["egg"])


class TestPlanNames:
    def test_keeps_a_free_name(self) -> None:
        assert first_free_plan_name("Busy week", lambda _name: False) == "Busy week"

    def test_numbers_the_copies_after_the_first(self) -> None:
        taken = {"Busy week", "Busy week (copy)", "Busy week (copy 2)"}
        assert first_free_plan_name("Busy week", lambda name: name in taken) == "Busy week (copy 3)"

    def test_shortens_a_long_name_to_fit_the_copy_suffix(self) -> None:
        assert copy_name("A" * 60, 1) == "A" * 53 + " (copy)"

    def test_renames_only_default_names_for_the_new_week(self) -> None:
        assert name_for_week("Week of 31 Aug", "2026-08-31", "2026-09-07") == "Week of 7 Sept"
        assert name_for_week("Busy week", "2026-08-31", "2026-09-07") == "Busy week"


class TestJavaScriptCompatibility:
    @pytest.mark.parametrize(
        ("text", "number"),
        [("", 0), (" 12 ", 12), ("2.0", 2), ("2.5", 2.5), ("1e2", 100), ("0x10", 16), ("-Infinity", -math.inf)],
    )
    def test_reads_numbers_like_javascript(self, text: str, number: float) -> None:
        assert js_number(text) == number

    @pytest.mark.parametrize("text", ["abc", "1_000", "nan", "inf", "12px"])
    def test_reads_other_text_as_not_a_number(self, text: str) -> None:
        assert math.isnan(js_number(text))

    def test_writes_json_like_javascript(self) -> None:
        assert json_text({"a": 30.0, "b": [1.5, "é"], "c": None}) == '{"a":30,"b":[1.5,"é"],"c":null}'

    @pytest.mark.parametrize("text", ["NaN", "Infinity", "{nope"])
    def test_refuses_json_that_javascript_refuses(self, text: str) -> None:
        with pytest.raises(ValueError):
            parse_json_text(text)

    def test_writes_timestamps_like_to_iso_string(self) -> None:
        moment = datetime(2026, 12, 4, 9, 0, 1, 123456, tzinfo=UTC)
        assert iso_timestamp(moment) == "2026-12-04T09:00:01.123Z"
