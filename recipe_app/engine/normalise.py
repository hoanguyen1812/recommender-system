import re

from recipe_app.engine.ingredient_rules import (
    ENCODING_FIXES,
    IRREGULAR_PLURALS,
    PREPARATION_WORDS,
    UNIT_WORDS,
    WORDS_ENDING_IN_S,
)
from recipe_app.engine.js_compat import collapse_whitespace, js_trim

LIST_SEPARATOR = re.compile(r"[,;\n\r]+")
QUANTITY_WORD = re.compile(r"[0-9]+(?:[./][0-9]+)?|[½¼¾⅓⅔⅛]|[0-9]+[½¼¾⅓⅔⅛]")
DROPPED_CHARACTERS = re.compile(r"[^a-z0-9 '%-]")
SHORT_WORD_LENGTH = 3
SIBILANT_PLURAL_ENDINGS = ("ches", "shes", "xes", "sses")
SINGULAR_S_ENDINGS = ("ss", "us", "is")


def lower_case_and_trim(text: str) -> str:
    return js_trim(collapse_whitespace(text.lower()))


def fix_encoding(text: str) -> str:
    fixed = text
    for broken, replacement in ENCODING_FIXES:
        fixed = fixed.replace(broken, replacement)
    return fixed


def clean_ingredient_text(text: str) -> str:
    cleaned = DROPPED_CHARACTERS.sub(" ", fix_encoding(lower_case_and_trim(text)))
    return lower_case_and_trim(cleaned)


def is_quantity_or_preparation(word: str) -> bool:
    return bool(QUANTITY_WORD.fullmatch(word)) or word in UNIT_WORDS or word in PREPARATION_WORDS


def without_quantities(text: str) -> str:
    words = clean_ingredient_text(text).split(" ")
    kept = [word for word in words if not is_quantity_or_preparation(word)]
    return " ".join(kept) if kept else " ".join(words)


def singular_word(word: str) -> str:
    irregular = IRREGULAR_PLURALS.get(word)
    if irregular:
        return irregular
    if word in WORDS_ENDING_IN_S or len(word) <= SHORT_WORD_LENGTH:
        return word
    if word.endswith("ies"):
        return f"{word[:-3]}y"
    if word.endswith("oes"):
        return word[:-2]
    if word.endswith(SIBILANT_PLURAL_ENDINGS):
        return word[:-2]
    if word.endswith("s") and not word.endswith(SINGULAR_S_ENDINGS):
        return word[:-1]
    return word


def singularise(text: str) -> str:
    words = text.split(" ")
    last = words.pop()
    return " ".join([*words, singular_word(last)])


def normalise_ingredient(text: str) -> str:
    return singularise(without_quantities(text))


def unique_in_order(values: list[str]) -> list[str]:
    return list(dict.fromkeys(values))


def ingredient_candidates(text: str) -> list[str]:
    lowered = clean_ingredient_text(text)
    stripped = without_quantities(text)
    candidates = unique_in_order([lowered, singularise(lowered), stripped, singularise(stripped)])
    return [candidate for candidate in candidates if candidate]


def split_ingredient_list(text: str) -> list[str]:
    parts = [lower_case_and_trim(part) for part in LIST_SEPARATOR.split(text)]
    return unique_in_order([part for part in parts if part])


def looks_like_list(text: str) -> bool:
    return LIST_SEPARATOR.search(text) is not None
