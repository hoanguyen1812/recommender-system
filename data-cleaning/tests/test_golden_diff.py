import pytest

from recipe_cleaning.golden_diff import (
    DERIVED,
    INGREDIENT,
    TEXT,
    UNEXPLAINED,
    Alias,
    Change,
    ChangeExplainer,
    ItemDiff,
    collect_changes,
    explain_item,
)
from recipe_cleaning.text_rules import TextCleaner

ALIASES = {
    "non-fat milk": Alias("nonfat milk", "I4"),
    "molass": Alias("molasses", "I5"),
    "jell-ou00ae mix": Alias("jell-o mix", "I2"),
}


@pytest.fixture
def explainer(cleaner: TextCleaner) -> ChangeExplainer:
    return ChangeExplainer(cleaner, ALIASES)


def changes_between(before: object, after: object) -> list[Change]:
    changes: list[Change] = []
    collect_changes(before, after, "", changes)
    return changes


def test_lists_only_the_values_that_changed() -> None:
    before = {"total": 2, "items": [{"name": "a"}, {"name": "b"}], "tags": ["x", "y"]}
    after = {"total": 1, "items": [{"name": "a"}], "tags": ["x", "y"]}

    paths = [change.path for change in changes_between(before, after)]

    assert paths == [".items.length", ".total"]


def test_explains_a_recipe_name_by_its_text_rule(explainer: ChangeExplainer) -> None:
    explanation = explainer.explain(Change(".name", "Boursin® Cheese", "Boursin Cheese"))

    assert explanation is not None
    assert (explanation.kind, explanation.rules) == (TEXT, ("T4",))


def test_explains_an_ingredient_name_by_its_alias_rule(explainer: ChangeExplainer) -> None:
    explanation = explainer.explain(Change(".missing", ["jell-ou00ae mix"], ["jell-o mix"]))

    assert explanation is not None
    assert (explanation.kind, explanation.rules) == (INGREDIENT, ("I2",))


def test_explains_an_ingredient_name_inside_a_sentence(explainer: ChangeExplainer) -> None:
    before = "You need 2 more ingredients: molass, onion."
    after = "You need 2 more ingredients: molasses, onion."

    explanation = explainer.explain(Change(".reason", before, after))

    assert explanation is not None
    assert explanation.rules == ("I5",)


def test_explains_two_entries_that_merge_into_one(explainer: ChangeExplainer) -> None:
    change = Change(
        ".ingredients", ["milk", "non-fat milk", "nonfat milk"], ["milk", "nonfat milk"]
    )

    explanation = explainer.explain(change)

    assert explanation is not None
    assert explanation.rules == ("I1", "I4")


def test_leaves_an_unrelated_text_change_unexplained(explainer: ChangeExplainer) -> None:
    item = ItemDiff("recipe", [Change(".name", "Apple Pie", "Pear Pie")])

    explain_item(explainer, item, None)

    assert item.changes[0].explanation.kind == UNEXPLAINED


def test_a_count_follows_from_explained_changes_in_the_same_item(
    explainer: ChangeExplainer,
) -> None:
    item = ItemDiff(
        "recipe",
        [
            Change(".ingredients", ["molass", "molasses"], ["molasses"]),
            Change(".ingredientCount", 2, 1),
        ],
    )

    explain_item(explainer, item, None)

    count = item.changes[1].explanation
    assert (count.kind, count.rules) == (DERIVED, ("I1", "I5"))
