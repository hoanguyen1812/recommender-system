import pytest

from recipe_cleaning.dataset_changes import DatasetChanges
from recipe_cleaning.golden_diff import (
    DERIVED,
    INGREDIENT,
    MERGE_EFFECT,
    TEXT,
    UNEXPLAINED,
    Alias,
    Change,
    ChangeExplainer,
    ItemDiff,
    collect_changes,
    explain_item,
    explain_merge_effects,
    merge_context,
    rule_counts,
    rule_sort_key,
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


def test_rules_sort_by_number_and_named_rules_come_last() -> None:
    rules = ["review", "T13", "I10", "I9", "T4"]
    assert sorted(rules, key=rule_sort_key) == ["I9", "I10", "T4", "T13", "review"]


SCALLION_MERGE = DatasetChanges(
    changed_recipes=frozenset({2}),
    recipe_rules={2: frozenset({"I9"})},
    recounted_names=frozenset({"scallion", "green onion"}),
    name_rules={"scallion": frozenset({"I9"}), "green onion": frozenset({"I9"})},
    preview_ingredients_removed=1,
)


def merge_effects_between(before: object, after: object) -> ItemDiff:
    item = ItemDiff("case", changes_between(before, after))
    explain_merge_effects(merge_context(SCALLION_MERGE, item, before, after), item)
    return item


def explanations(item: ItemDiff) -> dict[str, tuple[str, tuple[str, ...]]]:
    return {
        change.path: (change.explanation.kind, change.explanation.rules) for change in item.changes
    }


def test_a_ranking_that_moved_because_a_recipe_merged_follows_from_the_merge() -> None:
    before = {"items": [{"recipe": {"id": 1, "name": "Fried Rice"}, "score": 0.5}]}
    after = {"items": [{"recipe": {"id": 2, "name": "Onion Rice"}, "score": 0.6}]}

    item = merge_effects_between(before, after)

    assert set(explanations(item).values()) == {(MERGE_EFFECT, ("I9",))}


def test_a_renamed_recipe_that_did_not_move_stays_unexplained() -> None:
    before = {"items": [{"id": 1, "name": "Apple Pie"}, {"id": 2, "score": 0.1}]}
    after = {"items": [{"id": 1, "name": "Pear Pie"}, {"id": 2, "score": 0.2}]}

    item = merge_effects_between(before, after)

    assert explanations(item) == {
        ".items[0].name": (UNEXPLAINED, ()),
        ".items[1].score": (MERGE_EFFECT, ("I9",)),
    }


def test_entries_pushed_down_a_list_by_a_merged_name_follow_from_the_merge() -> None:
    before = {"list": [{"ingredient": "egg"}, {"ingredient": "rice"}]}
    after = {"list": [{"ingredient": "green onion"}, {"ingredient": "egg"}, {"ingredient": "rice"}]}

    item = merge_effects_between(before, after)

    assert {kind for kind, _ in explanations(item).values()} == {MERGE_EFFECT}


def test_merge_effects_are_not_counted_as_rule_changes() -> None:
    before = {"items": [{"recipe": {"id": 1}, "score": 0.5}]}
    after = {"items": [{"recipe": {"id": 2}, "score": 0.6}]}

    assert rule_counts([merge_effects_between(before, after)]) == {}
