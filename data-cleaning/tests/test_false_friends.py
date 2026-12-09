from dataclasses import replace

import pytest

from recipe_cleaning.dictionary import FalseFriendError, FalseFriendGuard, VocabularyResolver
from recipe_cleaning.rules_files import AliasRow, load_rules

FALSE_FRIENDS = load_rules().false_friends


@pytest.mark.parametrize("pair", FALSE_FRIENDS, ids=lambda pair: f"{pair.name_a}|{pair.name_b}")
def test_false_friends_never_merge(rules, pair):
    recipes_by_alias = {pair.name_a: {1, 2}, pair.name_b: {3}}
    resolution = VocabularyResolver(rules, recipes_by_alias).resolve()
    assert resolution.canonical(pair.name_a) != resolution.canonical(pair.name_b)


@pytest.mark.parametrize(
    ("dried", "fresh"), [("dried apricot", "apricot"), ("dried cranberry", "cranberry")]
)
def test_dried_x_is_not_x(dried: str, fresh: str):
    assert FalseFriendGuard([]).reason(dried, fresh) == "false friends: dried X is not X"


def test_an_approved_row_that_joins_false_friends_stops_the_run(rules):
    bad_row = AliasRow(
        raw_name="coriander",
        canonical_name="cilantro",
        match_type="synonym",
        confidence=0.9,
        rule="I9",
        evidence="test",
        approved="yes",
        note="",
    )
    broken_rules = replace(rules, aliases=[*rules.aliases, bad_row])
    with pytest.raises(FalseFriendError, match="coriander"):
        VocabularyResolver(broken_rules, {"coriander": {1}, "cilantro": {2}}).resolve()
