import csv
from pathlib import Path

import pytest

from recipe_app.engine.ingredient_rules import SYNONYM_GROUPS
from recipe_app.engine.normalise import (
    clean_ingredient_text,
    ingredient_candidates,
    normalise_ingredient,
    singularise,
    split_ingredient_list,
    without_quantities,
)

FALSE_FRIENDS_FILE = Path(__file__).resolve().parent.parent / "data-cleaning" / "rules" / "false-friends.csv"


def false_friend_pairs() -> list[tuple[str, str]]:
    with FALSE_FRIENDS_FILE.open(encoding="utf-8", newline="") as handle:
        return [(row["name_a"], row["name_b"]) for row in csv.DictReader(handle)]


def test_clean_ingredient_text_lower_cases_trims_and_collapses_spaces() -> None:
    assert clean_ingredient_text("  Green   ONION ") == "green onion"


def test_clean_ingredient_text_keeps_apostrophes_hyphens_and_percent_signs() -> None:
    assert clean_ingredient_text("Confectioners' Sugar!") == "confectioners' sugar"
    assert clean_ingredient_text("90% lean ground-beef") == "90% lean ground-beef"
    assert clean_ingredient_text("cheese)") == "cheese"


def test_clean_ingredient_text_repairs_the_broken_encodings_found_in_the_data() -> None:
    assert clean_ingredient_text("jell-ou00ae mix") == "jell-o mix"


def test_without_quantities_removes_numbers_fractions_units_and_preparation_words() -> None:
    assert without_quantities("2 cups chopped Tomatoes") == "tomatoes"
    assert without_quantities("1/2 tsp ground cinnamon") == "ground cinnamon"
    assert without_quantities("½ can of black beans") == "black beans"


def test_without_quantities_keeps_the_text_when_nothing_else_would_remain() -> None:
    assert without_quantities("large") == "large"


@pytest.mark.parametrize(
    ("plural", "singular"),
    [
        ("eggs", "egg"),
        ("tomatoes", "tomato"),
        ("berries", "berry"),
        ("peaches", "peach"),
        ("black beans", "black bean"),
        ("bay leaves", "bay leaf"),
        ("cookies", "cookie"),
    ],
)
def test_singularise_turns_plurals_into_singulars(plural: str, singular: str) -> None:
    assert singularise(plural) == singular


@pytest.mark.parametrize("word", ["asparagus", "hummus", "couscous", "molasses", "swiss", "egg", "rice"])
def test_singularise_leaves_singular_words_alone(word: str) -> None:
    assert singularise(word) == word


def test_normalise_ingredient_combines_cleaning_quantity_removal_and_singular_form() -> None:
    assert normalise_ingredient("3 Large EGGS") == "egg"


def test_ingredient_candidates_offer_the_literal_text_before_the_stripped_forms() -> None:
    assert ingredient_candidates("Cooked Rice") == ["cooked rice", "rice"]


def test_split_ingredient_list_splits_on_commas_semicolons_and_new_lines_without_duplicates() -> None:
    assert split_ingredient_list("Eggs, milk;\n2 tomatoes,, eggs") == ["eggs", "milk", "2 tomatoes"]


@pytest.mark.parametrize(("first", "second"), false_friend_pairs())
def test_synonym_groups_never_join_names_the_data_cleaning_keeps_apart(first: str, second: str) -> None:
    joining = [group for group in SYNONYM_GROUPS if first in group and second in group]
    assert joining == []
