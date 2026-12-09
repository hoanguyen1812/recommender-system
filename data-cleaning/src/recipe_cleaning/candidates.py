from dataclasses import dataclass

from rapidfuzz import process
from rapidfuzz.distance import DamerauLevenshtein
from spellchecker import SpellChecker

from recipe_cleaning.dictionary import FalseFriendGuard, Resolution
from recipe_cleaning.ingredient_rules import strip_fresh, strip_preparation_words
from recipe_cleaning.rules_files import Rules

MERGE = "merge"
KEEP_SEPARATE = "keep_separate"
UNCLEAR = "unclear"
MAX_EDIT_DISTANCE = 2
MIN_SIMILARITY_LENGTH = 5
KEEP_SEPARATE_CONFIDENCE = 0.5
SUGGESTION_ORDER = {MERGE: 0, UNCLEAR: 1, KEEP_SEPARATE: 2}
DEFAULT_CONFIDENCE = {"synonym": 0.9, "spelling": 0.9, "plural": 0.9, "modifier": 0.8, "exact": 1.0}


@dataclass(frozen=True)
class Candidate:
    raw_name: str
    suggested_canonical: str
    match_type: str
    rule: str
    evidence: str
    suggestion: str

    @property
    def confidence(self) -> float:
        if self.suggestion != MERGE:
            return KEEP_SEPARATE_CONFIDENCE
        return DEFAULT_CONFIDENCE.get(self.match_type, KEEP_SEPARATE_CONFIDENCE)


def differing_words(first: str, second: str) -> tuple[str, str] | None:
    first_words, second_words = first.split(" "), second.split(" ")
    if len(first_words) != len(second_words):
        return None
    pairs = [(a, b) for a, b in zip(first_words, second_words, strict=True) if a != b]
    if len(pairs) != 1:
        return None
    return pairs[0]


class CandidateFinder:
    def __init__(self, rules: Rules, resolution: Resolution, recipes: dict[str, set[int]]) -> None:
        self.rules = rules
        self.resolution = resolution
        self.recipes = recipes
        self.guard = FalseFriendGuard(rules.false_friends)
        self.decided = {(row.raw_name, row.canonical_name) for row in rules.aliases}
        self.speller = SpellChecker(distance=1)

    def uses(self, name: str) -> int:
        return len(self.recipes.get(name, set()))

    def together(self, first: str, second: str) -> int:
        return len(self.recipes.get(first, set()) & self.recipes.get(second, set()))

    def is_open(self, raw_name: str, canonical: str) -> bool:
        if raw_name == canonical or (raw_name, canonical) in self.decided:
            return False
        return raw_name in self.recipes

    def with_evidence(self, raw_name: str, canonical: str, evidence: str) -> str:
        parts = [evidence]
        together = self.together(raw_name, canonical)
        if together:
            parts.append(f"listed together in {together} recipes")
        return "; ".join(part for part in parts if part)

    def from_blocked_merges(self) -> list[Candidate]:
        candidates = []
        for blocked in self.resolution.blocked:
            if blocked.reason.startswith(("false friends", "rejected")):
                continue
            candidates.append(
                Candidate(
                    blocked.alias_name,
                    blocked.canonical_name,
                    "spelling",
                    blocked.rule,
                    f"automatic {blocked.rule} merge held back: {blocked.reason}",
                    MERGE,
                )
            )
        return candidates

    def from_seed_list(self) -> list[Candidate]:
        candidates = []
        for seed in self.rules.synonym_candidates:
            raw_name = self.current_name(seed.raw_name)
            canonical = self.current_name(seed.canonical_name)
            if self.is_open(raw_name, canonical):
                evidence = self.with_evidence(raw_name, canonical, seed.evidence)
                candidates.append(
                    Candidate(raw_name, canonical, seed.match_type, "I9", evidence, MERGE)
                )
        return candidates

    def current_name(self, name: str) -> str:
        alias = self.resolution.aliases.get(name)
        return alias.canonical_name if alias else name

    def from_preparation_words(self) -> list[Candidate]:
        candidates = []
        for name in sorted(self.recipes):
            stripped = strip_preparation_words(
                name, self.rules.strip_words, self.rules.strip_exceptions
            )
            without_fresh = strip_fresh(stripped, self.rules.fresh_herbs)
            if (
                without_fresh != name
                and without_fresh in self.recipes
                and self.is_open(name, without_fresh)
            ):
                if self.guard.reason(name, without_fresh):
                    continue
                evidence = self.with_evidence(name, without_fresh, "preparation word only")
                candidates.append(Candidate(name, without_fresh, "modifier", "I8", evidence, MERGE))
        return candidates

    def similarity_suggestion(self, rare: str, common: str) -> str:
        words = differing_words(rare, common)
        if words is None:
            return KEEP_SEPARATE
        rare_word, common_word = words
        rare_is_unknown = bool(self.speller.unknown([rare_word]))
        common_is_known = not self.speller.unknown([common_word])
        if rare_is_unknown and common_is_known and rare_word[0] == common_word[0]:
            return MERGE
        return KEEP_SEPARATE

    def from_similar_spelling(self) -> list[Candidate]:
        names = sorted(name for name in self.recipes if len(name) >= MIN_SIMILARITY_LENGTH)
        candidates = []
        seen: set[frozenset[str]] = set()
        for name in names:
            matches = process.extract(
                name,
                names,
                scorer=DamerauLevenshtein.distance,
                score_cutoff=MAX_EDIT_DISTANCE,
                limit=None,
            )
            for other, distance, _ in matches:
                pair = frozenset((name, other))
                if other == name or pair in seen or self.guard.reason(name, other):
                    continue
                seen.add(pair)
                rare, common = sorted((name, other), key=lambda item: (self.uses(item), item))
                if not self.is_open(rare, common):
                    continue
                evidence = self.with_evidence(rare, common, f"edit distance {distance}")
                suggestion = self.similarity_suggestion(rare, common)
                candidates.append(Candidate(rare, common, "spelling", "I7", evidence, suggestion))
        return candidates

    def from_unclear_names(self) -> list[Candidate]:
        return [
            Candidate(
                name,
                "",
                "spelling",
                "review",
                "broken or unclear name; fill in what it means",
                UNCLEAR,
            )
            for name in sorted(self.rules.unclear_names)
            if name in self.recipes and (name, "") not in self.decided
        ]

    def find(self) -> list[Candidate]:
        found: dict[tuple[str, str], Candidate] = {}
        for source in (
            self.from_blocked_merges(),
            self.from_seed_list(),
            self.from_preparation_words(),
            self.from_similar_spelling(),
            self.from_unclear_names(),
        ):
            for candidate in source:
                found.setdefault((candidate.raw_name, candidate.suggested_canonical), candidate)
        return sorted(found.values(), key=self.review_order)

    def review_order(self, candidate: Candidate) -> tuple[int, int, str]:
        uses = self.uses(candidate.raw_name)
        return SUGGESTION_ORDER[candidate.suggestion], -uses, candidate.raw_name
