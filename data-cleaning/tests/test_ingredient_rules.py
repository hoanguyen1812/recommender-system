import pytest
from source_rows import recipe_row

from recipe_cleaning.dictionary import VocabularyResolver
from recipe_cleaning.ingredient_rules import (
    fix_name_text,
    normalise_name,
    punctuation_key,
    singular_name,
    spacing_key,
    strip_fresh,
    strip_preparation_words,
)


def resolve(rules, recipes_by_alias: dict[str, set[int]]):
    return VocabularyResolver(rules, recipes_by_alias).resolve()


def test_normalise_lower_cases_trims_and_collapses_spaces():
    assert normalise_name("  Cheddar   Cheese ") == "cheddar cheese"


def test_encoding_leftovers_and_symbols_are_removed():
    assert fix_name_text("jell-ou00ae mix") == "jell-o mix"


@pytest.mark.parametrize(
    ("first", "second"),
    [("sea-salt", "sea salt"), ("confectioners sugar", "confectioners' sugar")],
)
def test_punctuation_variants_share_a_key(first: str, second: str):
    assert punctuation_key(first) == punctuation_key(second)


def test_spacing_variants_share_a_key():
    assert spacing_key("corn starch") == spacing_key("cornstarch")


@pytest.mark.parametrize(
    ("plural", "singular"),
    [("kiwis", "kiwi"), ("roma tomatoes", "roma tomato"), ("anchovies", "anchovy")],
)
def test_plural_names_become_singular(rules, plural: str, singular: str):
    assert singular_name(plural, rules.uncountable) == singular


@pytest.mark.parametrize(
    "name", ["molasses", "couscous", "grits", "hummus", "dark molasses", "egg"]
)
def test_uncountable_and_singular_names_are_kept(rules, name: str):
    assert singular_name(name, rules.uncountable) is None


def test_plural_step_never_produces_a_known_bad_form(rules):
    repaired_names = set(rules.bad_forms.values())
    produced = {singular_name(name, rules.uncountable) for name in repaired_names}
    assert produced.isdisjoint(rules.bad_forms)


def test_preparation_words_are_stripped_except_for_products(rules):
    assert (
        strip_preparation_words(
            "shredded mozzarella cheese", rules.strip_words, rules.strip_exceptions
        )
        == "mozzarella cheese"
    )
    assert (
        strip_preparation_words("shredded coconut", rules.strip_words, rules.strip_exceptions)
        == "shredded coconut"
    )


@pytest.mark.parametrize(
    ("name", "result"),
    [
        ("fresh mushroom", "mushroom"),
        ("fresh basil", "fresh basil"),
        ("fresh ginger root", "fresh ginger root"),
        ("mushroom", "mushroom"),
    ],
)
def test_fresh_is_kept_for_herbs_only(rules, name: str, result: str):
    assert strip_fresh(name, rules.fresh_herbs) == result


def test_bad_forms_are_repaired(rules):
    resolution = resolve(rules, {"molass": {1}, "masa hari": {2}})
    assert resolution.canonical("molass") == "molasses"
    assert resolution.canonical("masa hari") == "masa harina"
    assert resolution.aliases["molass"].rule == "I5"


def test_variants_merge_into_the_most_used_spelling(rules):
    resolution = resolve(rules, {"sea salt": {1, 2, 3}, "sea-salt": {4}})
    assert resolution.canonical("sea-salt") == "sea salt"
    assert resolution.aliases["sea-salt"].match_type == "spelling"


def test_approved_dictionary_rows_are_used(rules):
    resolution = resolve(rules, {"parsely": {1}, "parsley": {2}})
    alias = resolution.aliases["parsely"]
    assert (alias.canonical_name, alias.rule, alias.source) == ("parsley", "I7", "dictionary")


def test_names_listed_together_in_a_recipe_are_held_back(unreviewed_rules):
    resolution = resolve(unreviewed_rules, {"sea salt": {1, 2}, "sea-salt": {1}})
    assert resolution.canonical("sea-salt") == "sea-salt"
    assert [blocked.reason for blocked in resolution.blocked] == ["listed together in 1 recipes"]


def test_unknown_names_stay_their_own_ingredient(rules):
    resolution = resolve(rules, {"pepper": {1}})
    alias = resolution.aliases["pepper"]
    assert (alias.canonical_name, alias.match_type, alias.rule) == ("pepper", "exact", "I1")


def test_repeated_and_blank_entries_are_merged_keeping_the_first(clean):
    result = clean(
        [recipe_row(1, ingredients_list="['Egg', ' egg ', '', 'Milk']", ingredients="4")]
    )
    recipe = result.recipes[0]
    assert [(item.name, item.raw_name) for item in recipe.ingredients] == [
        ("egg", "Egg"),
        ("milk", "Milk"),
    ]
    assert recipe.merged_ingredient_entries == 2
    assert [source.merge_rule for source in recipe.ingredient_sources] == [
        None,
        "I1 repeated entry",
        "blank entry",
        None,
    ]


def test_entries_that_become_the_same_ingredient_merge_with_their_rule(clean):
    result = clean([recipe_row(1, ingredients_list="['parsley', 'parsely']", ingredients="2")])
    recipe = result.recipes[0]
    assert [item.name for item in recipe.ingredients] == ["parsley"]
    assert recipe.ingredient_sources[1].merge_rule == "I7"
    assert recipe.ingredient_sources[1].position == 0
