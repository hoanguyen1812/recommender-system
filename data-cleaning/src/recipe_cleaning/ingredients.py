import re
from collections import defaultdict
from collections.abc import Callable
from dataclasses import dataclass

import inflect
from rapidfuzz import process
from rapidfuzz.distance import DamerauLevenshtein
from spellchecker import SpellChecker

from recipe_cleaning.clean_text import remove_trademark_symbols, replace_escape_leftovers
from recipe_cleaning.rules import FalseFriend, Rules

SPACES = re.compile(r"\s+")
APOSTROPHES = re.compile("['" + chr(0x2019) + "]")
HYPHENS = re.compile(r"\s*-\s*")

plural_engine = inflect.engine()


def normalise_name(raw_entry: str) -> str:
    return SPACES.sub(" ", raw_entry.strip().lower())


def fix_name_text(name: str) -> str:
    return normalise_name(remove_trademark_symbols(replace_escape_leftovers(name)))


def punctuation_key(name: str) -> str:
    without_apostrophes = APOSTROPHES.sub("", name)
    return normalise_name(HYPHENS.sub(" ", without_apostrophes))


def spacing_key(name: str) -> str:
    return punctuation_key(name).replace(" ", "")


def singular_name(name: str, uncountable: frozenset[str]) -> str | None:
    *first_words, last_word = name.split(" ")
    if last_word in uncountable or not last_word.isalpha():
        return None
    singular = plural_engine.singular_noun(last_word)
    if not singular or singular == last_word:
        return None
    return " ".join([*first_words, singular])


def remove_words(name: str, words: tuple[str, ...]) -> str:
    result = f" {name} "
    for word in words:
        result = result.replace(f" {word} ", " ")
    return normalise_name(result)


def strip_preparation_words(
    name: str, strip_words: tuple[str, ...], exceptions: frozenset[str]
) -> str:
    if name in exceptions:
        return name
    return remove_words(name, strip_words)


def strip_fresh(name: str, fresh_herbs: frozenset[str]) -> str:
    if not name.startswith("fresh "):
        return name
    rest = name.removeprefix("fresh ")
    if any(word in fresh_herbs for word in rest.split(" ")):
        return name
    return rest


MATCH_STRENGTH = {"exact": 0, "spelling": 1, "plural": 2, "modifier": 3, "synonym": 4}
RULE_SOURCE = "rule"
DICTIONARY_SOURCE = "dictionary"


@dataclass(frozen=True)
class Step:
    rule: str
    match_type: str
    confidence: float
    source: str


I2_STEP = Step("I2", "spelling", 1.0, RULE_SOURCE)
I3_STEP = Step("I3", "spelling", 0.98, RULE_SOURCE)
I4_STEP = Step("I4", "spelling", 0.95, RULE_SOURCE)
I5_STEP = Step("I5", "plural", 0.95, RULE_SOURCE)
I6_STEP = Step("I6", "plural", 0.95, RULE_SOURCE)


@dataclass(frozen=True)
class Alias:
    alias_name: str
    canonical_name: str
    match_type: str
    confidence: float
    rule: str
    source: str


@dataclass(frozen=True)
class BlockedMerge:
    alias_name: str
    canonical_name: str
    rule: str
    reason: str


@dataclass
class Resolution:
    aliases: dict[str, Alias]
    blocked: list[BlockedMerge]

    def canonical(self, alias_name: str) -> str:
        return self.aliases[alias_name].canonical_name

    @property
    def canonical_names(self) -> set[str]:
        return {alias.canonical_name for alias in self.aliases.values()}


class FalseFriendError(ValueError):
    pass


class FalseFriendGuard:
    def __init__(self, false_friends: list[FalseFriend]) -> None:
        self.reasons = {
            frozenset((friend.name_a, friend.name_b)): friend.reason for friend in false_friends
        }

    def reason(self, first: str, second: str) -> str | None:
        listed = self.reasons.get(frozenset((first, second)))
        if listed:
            return f"false friends: {listed}"
        if first == f"dried {second}" or second == f"dried {first}":
            return "false friends: dried X is not X"
        return None

    def pairs(self) -> list[tuple[str, str]]:
        return [tuple(sorted(pair)) for pair in self.reasons]


def strongest_step(steps: list[Step]) -> Step:
    return max(steps, key=lambda step: MATCH_STRENGTH[step.match_type])


def alias_from_steps(alias_name: str, canonical_name: str, steps: list[Step]) -> Alias:
    if not steps:
        return Alias(alias_name, alias_name, "exact", 1.0, "I1", RULE_SOURCE)
    has_dictionary_step = any(step.source == DICTIONARY_SOURCE for step in steps)
    return Alias(
        alias_name=alias_name,
        canonical_name=canonical_name,
        match_type=strongest_step(steps).match_type,
        confidence=min(step.confidence for step in steps),
        rule="+".join(step.rule for step in steps),
        source=DICTIONARY_SOURCE if has_dictionary_step else RULE_SOURCE,
    )


class VocabularyResolver:
    def __init__(self, rules: Rules, recipes_by_alias: dict[str, set[int]]) -> None:
        self.rules = rules
        self.recipes_by_alias = recipes_by_alias
        self.guard = FalseFriendGuard(rules.false_friends)
        self.redirect: dict[str, tuple[str, Step]] = {}
        self.blocked: list[BlockedMerge] = []

    def follow(self, name: str) -> tuple[str, list[Step]]:
        steps: list[Step] = []
        seen = {name}
        while name in self.redirect:
            name, step = self.redirect[name]
            if name in seen:
                raise ValueError(f"ingredient rules form a loop at {name!r}")
            seen.add(name)
            steps.append(step)
        return name, steps

    def add_redirect(self, source: str, target: str, step: Step) -> None:
        if source != target and source not in self.redirect:
            self.redirect[source] = (target, step)

    def apply_name_fixes(self) -> None:
        for alias in self.recipes_by_alias:
            fixed = fix_name_text(alias)
            self.add_redirect(alias, fixed, I2_STEP)
            repaired = self.rules.bad_forms.get(fixed)
            if repaired:
                self.add_redirect(fixed, repaired, I5_STEP)

    def apply_approved_rows(self) -> None:
        current_names = {self.follow(alias)[0] for alias in self.recipes_by_alias}
        for row in self.rules.approved_aliases:
            if row.raw_name not in current_names:
                continue
            step = Step(row.rule, row.match_type, row.confidence, DICTIONARY_SOURCE)
            self.add_redirect(row.raw_name, row.canonical_name, step)

    def recipes_by_name(self) -> dict[str, set[int]]:
        grouped: dict[str, set[int]] = defaultdict(set)
        for alias, recipe_ids in self.recipes_by_alias.items():
            grouped[self.follow(alias)[0]] |= recipe_ids
        return grouped

    def hold_back(self, blocked: BlockedMerge) -> None:
        pair = (blocked.alias_name, blocked.canonical_name)
        already_held = {(held.alias_name, held.canonical_name) for held in self.blocked}
        if pair not in already_held:
            self.blocked.append(blocked)

    def try_merge(
        self, member: str, canonical: str, step: Step, recipes: dict[str, set[int]]
    ) -> None:
        reason = self.guard.reason(member, canonical)
        if reason is None and (member, canonical) in self.rules.rejected_pairs:
            reason = "rejected in review"
        together = len(recipes[member] & recipes[canonical])
        if reason is None and together:
            reason = f"listed together in {together} recipes"
        if reason:
            self.hold_back(BlockedMerge(member, canonical, step.rule, reason))
            return
        self.add_redirect(member, canonical, step)
        recipes[canonical] |= recipes.pop(member)

    def merge_variants(self, key: Callable[[str], str], step: Step) -> None:
        recipes = self.recipes_by_name()
        groups: dict[str, list[str]] = defaultdict(list)
        for name in recipes:
            groups[key(name)].append(name)
        for members in groups.values():
            if len(members) < 2:
                continue
            canonical = min(members, key=lambda name: (-len(recipes[name]), name))
            for member in sorted(members):
                if member != canonical:
                    self.try_merge(member, canonical, step, recipes)

    def merge_plurals(self) -> None:
        recipes = self.recipes_by_name()
        for name in sorted(recipes):
            singular = singular_name(name, self.rules.uncountable)
            if singular and singular in recipes and name in recipes:
                self.try_merge(name, singular, I6_STEP, recipes)

    def check_false_friends(self, aliases: dict[str, Alias]) -> None:
        canonical_of = {name: alias.canonical_name for name, alias in aliases.items()}
        problems = []
        for first, second in self.guard.pairs():
            first_canonical = canonical_of.get(first, first)
            second_canonical = canonical_of.get(second, second)
            if first in canonical_of and first_canonical == second_canonical:
                problems.append(f"{first!r} and {second!r} both became {first_canonical!r}")
        if problems:
            raise FalseFriendError("; ".join(problems))

    def resolve(self) -> Resolution:
        self.apply_name_fixes()
        self.apply_approved_rows()
        self.merge_variants(punctuation_key, I3_STEP)
        self.merge_variants(spacing_key, I4_STEP)
        self.merge_plurals()
        aliases = {}
        for alias in sorted(self.recipes_by_alias):
            canonical, steps = self.follow(alias)
            aliases[alias] = alias_from_steps(alias, canonical, steps)
        self.check_false_friends(aliases)
        return Resolution(aliases, self.blocked)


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
