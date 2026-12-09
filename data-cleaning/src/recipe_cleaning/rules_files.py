import csv
from dataclasses import dataclass
from pathlib import Path

from recipe_cleaning.paths import RULES_FOLDER


@dataclass(frozen=True)
class AliasRow:
    raw_name: str
    canonical_name: str
    match_type: str
    confidence: float
    rule: str
    evidence: str
    approved: str
    note: str


@dataclass(frozen=True)
class CandidateRow:
    raw_name: str
    canonical_name: str
    match_type: str
    evidence: str


@dataclass(frozen=True)
class FalseFriend:
    name_a: str
    name_b: str
    reason: str


@dataclass(frozen=True)
class Rules:
    bad_forms: dict[str, str]
    aliases: list[AliasRow]
    synonym_candidates: list[CandidateRow]
    false_friends: list[FalseFriend]
    uncountable: frozenset[str]
    unclear_names: frozenset[str]
    strip_words: tuple[str, ...]
    strip_exceptions: frozenset[str]
    keep_words: frozenset[str]
    fresh_herbs: frozenset[str]
    doubled_words: frozenset[str]
    emphasis_words: frozenset[str]
    brands: dict[str, str]
    text_misspellings: dict[str, str]
    food_words: frozenset[str]

    @property
    def approved_aliases(self) -> list[AliasRow]:
        return [row for row in self.aliases if row.approved == "yes"]

    @property
    def rejected_pairs(self) -> set[tuple[str, str]]:
        return {(row.raw_name, row.canonical_name) for row in self.aliases if row.approved == "no"}


def read_rows(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8", newline="") as file:
        return list(csv.DictReader(file))


def read_words(path: Path) -> list[str]:
    lines = path.read_text(encoding="utf-8").splitlines()
    return [line.strip() for line in lines if line.strip()]


def longest_first(words: list[str]) -> tuple[str, ...]:
    return tuple(sorted(words, key=lambda word: (-len(word), word)))


def load_rules(folder: Path = RULES_FOLDER) -> Rules:
    return Rules(
        bad_forms={
            row["raw_name"]: row["clean_name"] for row in read_rows(folder / "bad-forms.csv")
        },
        aliases=[
            AliasRow(
                raw_name=row["raw_name"],
                canonical_name=row["canonical_name"],
                match_type=row["match_type"],
                confidence=float(row["confidence"]),
                rule=row["rule"],
                evidence=row["evidence"],
                approved=row["approved"].strip().lower(),
                note=row["note"],
            )
            for row in read_rows(folder / "ingredient-aliases.csv")
        ],
        synonym_candidates=[
            CandidateRow(row["raw_name"], row["canonical_name"], row["match_type"], row["evidence"])
            for row in read_rows(folder / "synonym-candidates.csv")
        ],
        false_friends=[
            FalseFriend(row["name_a"], row["name_b"], row["reason"])
            for row in read_rows(folder / "false-friends.csv")
        ],
        uncountable=frozenset(read_words(folder / "uncountable.txt")),
        unclear_names=frozenset(read_words(folder / "unclear-names.txt")),
        strip_words=longest_first(read_words(folder / "strip-words.txt")),
        strip_exceptions=frozenset(read_words(folder / "strip-exceptions.txt")),
        keep_words=frozenset(read_words(folder / "keep-words.txt")),
        fresh_herbs=frozenset(read_words(folder / "fresh-herbs.txt")),
        doubled_words=frozenset(read_words(folder / "doubled-words.txt")),
        emphasis_words=frozenset(read_words(folder / "emphasis-words.txt")),
        brands={row["phrase"]: row["brand_spelling"] for row in read_rows(folder / "brands.csv")},
        text_misspellings={
            row["word"]: row["correction"] for row in read_rows(folder / "misspellings.csv")
        },
        food_words=frozenset(read_words(folder / "food-words.txt")),
    )
