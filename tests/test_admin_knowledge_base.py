import sqlite3
from pathlib import Path

import pytest

from recipe_app.engine import fridge_config, ingredient_rules
from recipe_app.user_data.knowledge_base import knowledge_base_from_file, read_knowledge_base, seed_knowledge_base
from tests.user_data_support import open_prepared_database


@pytest.fixture
def connection(tmp_path: Path) -> sqlite3.Connection:
    return open_prepared_database(tmp_path)


def test_holds_exactly_the_ingredient_and_diet_rules_the_recommender_uses(connection: sqlite3.Connection) -> None:
    assert read_knowledge_base(connection) == knowledge_base_from_file()


def test_is_rebuilt_not_doubled_when_seeded_again(connection: sqlite3.Connection) -> None:
    seed_knowledge_base(connection)
    assert read_knowledge_base(connection) == knowledge_base_from_file()


def test_lets_a_recipe_word_be_looked_up_by_its_synonym_group(connection: sqlite3.Connection) -> None:
    rows = connection.execute(
        """SELECT other.term FROM kb_ingredient_groups term
           JOIN kb_ingredient_groups other
             ON other.group_kind = term.group_kind AND other.group_number = term.group_number
           WHERE term.group_kind = 'synonym' AND term.term = 'courgette'
           ORDER BY other.position"""
    ).fetchall()
    assert [row[0] for row in rows] == ["zucchini", "courgette"]


def test_lists_the_word_lists_and_mappings_the_admin_page_shows(connection: sqlite3.Connection) -> None:
    knowledge = read_knowledge_base(connection)
    assert set(knowledge["wordLists"]) == {
        "unit_words",
        "preparation_words",
        "words_ending_in_s",
        "default_pantry_staples",
        "not_vegetarian_words",
        "not_vegan_words",
        "plant_based_exceptions",
    }
    assert set(knowledge["wordMappings"]) == {"encoding_fixes", "irregular_plurals"}
    assert list(knowledge["ingredientGroups"]) == ["synonym", "family"]


def test_matches_the_rules_the_recommender_engine_uses() -> None:
    knowledge = knowledge_base_from_file()
    word_lists = knowledge["wordLists"]
    assert set(word_lists["unit_words"]) == ingredient_rules.UNIT_WORDS
    assert set(word_lists["preparation_words"]) == ingredient_rules.PREPARATION_WORDS
    assert set(word_lists["words_ending_in_s"]) == ingredient_rules.WORDS_ENDING_IN_S
    assert word_lists["default_pantry_staples"] == list(ingredient_rules.DEFAULT_PANTRY_STAPLES)
    assert word_lists["not_vegetarian_words"] == list(fridge_config.NOT_VEGETARIAN_WORDS)
    assert word_lists["not_vegan_words"] == list(fridge_config.NOT_VEGAN_WORDS)
    assert word_lists["plant_based_exceptions"] == list(fridge_config.PLANT_BASED_EXCEPTIONS)
    assert knowledge["wordMappings"]["encoding_fixes"] == [list(pair) for pair in ingredient_rules.ENCODING_FIXES]
    assert knowledge["wordMappings"]["irregular_plurals"] == [
        list(pair) for pair in ingredient_rules.IRREGULAR_PLURALS.items()
    ]
    assert knowledge["ingredientGroups"]["synonym"] == [list(group) for group in ingredient_rules.SYNONYM_GROUPS]
    assert knowledge["ingredientGroups"]["family"] == [list(group) for group in ingredient_rules.INGREDIENT_FAMILIES]
