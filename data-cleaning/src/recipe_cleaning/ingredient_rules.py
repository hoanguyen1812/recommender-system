import re

import inflect

from recipe_cleaning.text_rules import remove_trademark_symbols, replace_escape_leftovers

SPACES = re.compile(r"\s+")
APOSTROPHES = re.compile("['" + chr(0x2019) + "]")
HYPHENS = re.compile(r"\s*-\s*")
PERCENTAGE = re.compile(r"\b\d+(?:\.\d+)?%")

plural_engine = inflect.engine()


def normalise_name(raw_entry: str) -> str:
    return SPACES.sub(" ", raw_entry.strip().lower())


def fix_name_text(name: str) -> str:
    return normalise_name(remove_trademark_symbols(replace_escape_leftovers(name)))


def punctuation_key(name: str) -> str:
    without_apostrophes = APOSTROPHES.sub("", name)
    return normalise_name(HYPHENS.sub(" ", without_apostrophes))


def spacing_key(name: str) -> str:
    return punctuation_key(name).replace(" ", "")


def singular_name(name: str, uncountable: frozenset[str]) -> str | None:
    *first_words, last_word = name.split(" ")
    if last_word in uncountable or not last_word.isalpha():
        return None
    singular = plural_engine.singular_noun(last_word)
    if not singular or singular == last_word:
        return None
    return " ".join([*first_words, singular])


def remove_words(name: str, words: tuple[str, ...]) -> str:
    result = f" {name} "
    for word in words:
        result = result.replace(f" {word} ", " ")
    return normalise_name(result)


def strip_preparation_words(
    name: str, strip_words: tuple[str, ...], exceptions: frozenset[str]
) -> str:
    if name in exceptions:
        return name
    return remove_words(name, strip_words)


def strip_fresh(name: str, fresh_herbs: frozenset[str]) -> str:
    if not name.startswith("fresh "):
        return name
    rest = name.removeprefix("fresh ")
    if any(word in fresh_herbs for word in rest.split(" ")):
        return name
    return rest


def has_percentage(name: str) -> bool:
    return PERCENTAGE.search(name) is not None
