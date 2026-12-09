from pathlib import Path

import pytest

from recipe_cleaning.dictionary import MATCH_STRENGTH
from recipe_cleaning.ingredient_rules import singular_name
from recipe_cleaning.paths import RULES_FOLDER

RULE_FILES = sorted(path for path in RULES_FOLDER.iterdir() if path.is_file())


@pytest.mark.parametrize("path", RULE_FILES, ids=lambda path: path.name)
def test_rule_files_use_utf8_and_unix_line_endings(path: Path):
    content = path.read_bytes()
    content.decode("utf-8")
    assert b"\r\n" not in content
    assert content.endswith(b"\n")


def test_bad_form_repairs_are_not_bad_forms_themselves(rules):
    assert set(rules.bad_forms.values()).isdisjoint(rules.bad_forms)


def test_dictionary_rows_are_well_formed(rules):
    for row in rules.aliases:
        assert row.raw_name != row.canonical_name, row
        assert row.match_type in MATCH_STRENGTH, row
        assert 0 <= row.confidence <= 1, row
        assert row.approved in ("yes", "no", ""), row


def test_dictionary_rows_never_join_false_friends(rules):
    friends = {frozenset((pair.name_a, pair.name_b)) for pair in rules.false_friends}
    for row in rules.approved_aliases:
        assert frozenset((row.raw_name, row.canonical_name)) not in friends, row


def test_synonym_seeds_never_join_false_friends(rules):
    friends = {frozenset((pair.name_a, pair.name_b)) for pair in rules.false_friends}
    for seed in rules.synonym_candidates:
        assert frozenset((seed.raw_name, seed.canonical_name)) not in friends, seed


def test_uncountable_words_are_left_alone_by_the_plural_rule(rules):
    for word in rules.uncountable:
        assert singular_name(word, rules.uncountable) is None


def test_strip_exceptions_keep_their_words(rules):
    for name in rules.strip_exceptions:
        assert name not in rules.strip_words
