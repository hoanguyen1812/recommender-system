from hypothesis import given, settings
from hypothesis import strategies as st

from recipe_cleaning.ingredient_rules import fix_name_text
from recipe_cleaning.rules_files import load_rules
from recipe_cleaning.text_rules import NUMBER, TextCleaner, TextLog, visible_text

CLEANER = TextCleaner(load_rules())
RECIPE_PIECES = st.sampled_from(
    [
        "Bake",
        "at",
        "350",
        "degrees",
        "F",
        "the",
        "the",
        "sugar",
        " ,",
        ",",
        ".",
        " .",
        ". . .",
        "&amp;",
        "&#38;",
        "SPLENDA",
        "®",
        "u00ae",
        "'",
        '"',
        "  ",
        " ",
        "very",
        "1/2",
        "cup",
        ":-)",
        "?",
        "paleo.There",
        "bowl,stir",
        chr(0xA0),
    ]
)
RECIPE_TEXT = st.lists(RECIPE_PIECES, max_size=25).map(" ".join)


@settings(max_examples=300, deadline=None)
@given(RECIPE_TEXT)
def test_cleaning_a_description_twice_changes_nothing(text: str):
    once = CLEANER.clean_description(text, TextLog())
    assert CLEANER.clean_description(once, TextLog()) == once


@settings(max_examples=300, deadline=None)
@given(RECIPE_TEXT)
def test_cleaning_never_changes_the_numbers(text: str):
    cleaned = CLEANER.clean_description(text, TextLog())
    assert NUMBER.findall(cleaned) == NUMBER.findall(visible_text(text))


@settings(max_examples=300, deadline=None)
@given(st.text(max_size=40))
def test_fixing_an_ingredient_name_twice_changes_nothing(name: str):
    once = fix_name_text(name)
    assert fix_name_text(once) == once
