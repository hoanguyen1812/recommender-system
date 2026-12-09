from collections import defaultdict
from collections.abc import Callable
from dataclasses import dataclass, field

from recipe_cleaning.ingredient_rules import (
    fix_name_text,
    punctuation_key,
    singular_name,
    spacing_key,
)
from recipe_cleaning.rules_files import FalseFriend, Rules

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
    listed_together: int


@dataclass
class Resolution:
    aliases: dict[str, Alias]
    blocked: list[BlockedMerge]
    unused_approved_rows: list[str] = field(default_factory=list)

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

    def apply_approved_rows(self) -> list[str]:
        current_names = {self.follow(alias)[0] for alias in self.recipes_by_alias}
        unused = []
        for row in self.rules.approved_aliases:
            if row.raw_name not in current_names:
                unused.append(row.raw_name)
                continue
            step = Step(row.rule, row.match_type, row.confidence, DICTIONARY_SOURCE)
            self.add_redirect(row.raw_name, row.canonical_name, step)
        return unused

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
            self.hold_back(BlockedMerge(member, canonical, step.rule, reason, together))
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
        unused = self.apply_approved_rows()
        self.merge_variants(punctuation_key, I3_STEP)
        self.merge_variants(spacing_key, I4_STEP)
        self.merge_plurals()
        aliases = {}
        for alias in sorted(self.recipes_by_alias):
            canonical, steps = self.follow(alias)
            aliases[alias] = alias_from_steps(alias, canonical, steps)
        self.check_false_friends(aliases)
        return Resolution(aliases, self.blocked, unused)
