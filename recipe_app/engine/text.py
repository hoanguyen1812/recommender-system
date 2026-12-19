import re
from collections.abc import Iterable
from functools import lru_cache

from recipe_app.engine.js_compat import js_round, js_string, js_trim, to_locale_string

STAPLE_INGREDIENTS = frozenset(
    {
        "salt",
        "sea salt",
        "kosher salt",
        "water",
        "ice",
        "ice cube",
        "pepper",
        "black pepper",
        "ground pepper",
        "salt and pepper",
    }
)

MAX_LISTED_NAMES = 3
WHOLE_NUMBER_FROM = 100


def is_staple(ingredient: str) -> bool:
    return ingredient in STAPLE_INGREDIENTS


def without_staples(ingredients: Iterable[str]) -> list[str]:
    return [ingredient for ingredient in ingredients if not is_staple(ingredient)]


@lru_cache(maxsize=4096)
def whole_word_pattern(term: str) -> re.Pattern[str]:
    cleaned = re.escape(js_trim(term).lower())
    return re.compile(f"(?<![a-z]){cleaned}(?:s|es)?(?![a-z])")


def any_whole_word_pattern(terms: Iterable[str]) -> re.Pattern[str]:
    alternatives = "|".join(re.escape(js_trim(term).lower()) for term in terms)
    return re.compile(f"(?<![a-z])(?:{alternatives})(?:s|es)?(?![a-z])")


def count_of(count: int, noun: str) -> str:
    if count == 1:
        return f"{js_string(count)} {noun}"
    return f"{js_string(count)} {noun}s"


def listed(names: list[str]) -> str:
    shown = ", ".join(names[:MAX_LISTED_NAMES])
    hidden = len(names) - MAX_LISTED_NAMES
    if hidden > 0:
        return f"{shown} and {hidden} more"
    return shown


def is_whole_number(value: float) -> bool:
    return float(value).is_integer() or abs(value) >= WHOLE_NUMBER_FROM


def format_quantity(value: float) -> str:
    fraction_digits = 0 if is_whole_number(value) else 1
    return to_locale_string(value, fraction_digits)


def format_percent(share: float) -> str:
    return f"{js_string(js_round(share * 100))}%"


def unique_in_order(values: Iterable[str]) -> list[str]:
    return list(dict.fromkeys(values))
