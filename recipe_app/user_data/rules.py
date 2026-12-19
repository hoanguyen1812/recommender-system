from collections.abc import Callable, Iterable

from recipe_app.user_data.errors import plan_exists
from recipe_app.user_data.js_compat import js_sorted, js_trim, json_text, utf16_length, utf16_prefix
from recipe_app.user_data.schemas import PLAN_NAME_MAX, MealPlanItem, SaveSearchRequest
from recipe_app.user_data.weeks import format_day_month

MAX_COPY_ATTEMPTS = 50
COPY_SUFFIX = "(copy)"
NUMBERED_COPY_SUFFIX = "(copy {n})"
DEFAULT_PLAN_NAME = "Week of {date}"


def sorted_unique(values: Iterable[str]) -> list[str]:
    return js_sorted({js_trim(value).lower() for value in values})


def search_query_key(search: SaveSearchRequest) -> str:
    filters = search.filters
    staples = sorted_unique(search.staples) if search.use_staples else []
    return json_text(
        {
            "ingredients": sorted_unique(search.ingredients),
            "staples": staples,
            "exclude": sorted_unique(filters.exclude),
            "diet": filters.diet,
            "maxDurationMinutes": filters.max_duration_minutes,
            "maxMissing": filters.max_missing,
        }
    )


def plan_name_key(name: str) -> str:
    return js_trim(name).lower()


def sorted_items(items: Iterable[MealPlanItem]) -> list[MealPlanItem]:
    return sorted(items, key=lambda item: (item.day, item.position))


def default_plan_name(week_start: str) -> str:
    return DEFAULT_PLAN_NAME.format(date=format_day_month(week_start))


def name_for_week(name: str, from_week: str, to_week: str) -> str:
    if name == default_plan_name(from_week):
        return default_plan_name(to_week)
    return name


def copy_suffix(attempt: int) -> str:
    if attempt == 1:
        return COPY_SUFFIX
    return NUMBERED_COPY_SUFFIX.format(n=attempt)


def copy_name(name: str, attempt: int) -> str:
    suffix = copy_suffix(attempt)
    room_for_name = PLAN_NAME_MAX - utf16_length(suffix) - 1
    return f"{utf16_prefix(name, room_for_name)} {suffix}"


def first_free_plan_name(name: str, is_taken: Callable[[str], bool]) -> str:
    if not is_taken(name):
        return name
    for attempt in range(1, MAX_COPY_ATTEMPTS + 1):
        candidate = copy_name(name, attempt)
        if not is_taken(candidate):
            return candidate
    raise plan_exists()
