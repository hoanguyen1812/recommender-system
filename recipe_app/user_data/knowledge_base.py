import json
import sqlite3
from functools import cache
from pathlib import Path
from typing import Any

from recipe_app.user_data.transactions import write_transaction

KNOWLEDGE_BASE_FILE = Path(__file__).resolve().parent / "knowledge_base.json"
GROUP_KINDS = ("synonym", "family")

KnowledgeBase = dict[str, Any]


@cache
def knowledge_base_text() -> str:
    return KNOWLEDGE_BASE_FILE.read_text("utf-8")


def knowledge_base_from_file() -> KnowledgeBase:
    return json.loads(knowledge_base_text())


def word_list_rows(knowledge: KnowledgeBase) -> list[tuple[str, int, str]]:
    return [
        (list_name, position, word)
        for list_name, words in knowledge["wordLists"].items()
        for position, word in enumerate(words)
    ]


def word_mapping_rows(knowledge: KnowledgeBase) -> list[tuple[str, int, str, str]]:
    return [
        (mapping_name, position, from_text, to_text)
        for mapping_name, pairs in knowledge["wordMappings"].items()
        for position, (from_text, to_text) in enumerate(pairs)
    ]


def ingredient_group_rows(knowledge: KnowledgeBase) -> list[tuple[str, int, int, str]]:
    return [
        (group_kind, group_number, position, term)
        for group_kind, groups in knowledge["ingredientGroups"].items()
        for group_number, terms in enumerate(groups)
        for position, term in enumerate(terms)
    ]


def seed_knowledge_base(connection: sqlite3.Connection, knowledge: KnowledgeBase | None = None) -> None:
    knowledge = knowledge or knowledge_base_from_file()
    with write_transaction(connection):
        connection.execute("DELETE FROM kb_word_lists")
        connection.execute("DELETE FROM kb_word_mappings")
        connection.execute("DELETE FROM kb_ingredient_groups")
        connection.executemany(
            "INSERT INTO kb_word_lists (list_name, position, word) VALUES (?, ?, ?)",
            word_list_rows(knowledge),
        )
        connection.executemany(
            "INSERT INTO kb_word_mappings (mapping_name, position, from_text, to_text) VALUES (?, ?, ?, ?)",
            word_mapping_rows(knowledge),
        )
        connection.executemany(
            "INSERT INTO kb_ingredient_groups (group_kind, group_number, position, term) VALUES (?, ?, ?, ?)",
            ingredient_group_rows(knowledge),
        )


def read_word_lists(connection: sqlite3.Connection) -> dict[str, list[str]]:
    word_lists: dict[str, list[str]] = {}
    rows = connection.execute("SELECT list_name, word FROM kb_word_lists ORDER BY list_name, position")
    for row in rows:
        word_lists.setdefault(row["list_name"], []).append(row["word"])
    return word_lists


def read_word_mappings(connection: sqlite3.Connection) -> dict[str, list[list[str]]]:
    word_mappings: dict[str, list[list[str]]] = {}
    rows = connection.execute(
        "SELECT mapping_name, from_text, to_text FROM kb_word_mappings ORDER BY mapping_name, position"
    )
    for row in rows:
        word_mappings.setdefault(row["mapping_name"], []).append([row["from_text"], row["to_text"]])
    return word_mappings


def read_ingredient_groups(connection: sqlite3.Connection) -> dict[str, list[list[str]]]:
    groups_by_kind: dict[str, dict[int, list[str]]] = {kind: {} for kind in GROUP_KINDS}
    rows = connection.execute(
        "SELECT group_kind, group_number, term FROM kb_ingredient_groups ORDER BY group_kind, group_number, position"
    )
    for row in rows:
        groups_by_kind[row["group_kind"]].setdefault(row["group_number"], []).append(row["term"])
    return {kind: list(groups.values()) for kind, groups in groups_by_kind.items()}


def read_knowledge_base(connection: sqlite3.Connection) -> KnowledgeBase:
    return {
        "wordLists": read_word_lists(connection),
        "wordMappings": read_word_mappings(connection),
        "ingredientGroups": read_ingredient_groups(connection),
    }
