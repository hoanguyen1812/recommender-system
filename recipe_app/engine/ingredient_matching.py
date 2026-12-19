from collections.abc import Callable
from dataclasses import dataclass

from recipe_app.engine.catalog import Catalog, Recipe
from recipe_app.engine.ingredient_rules import INGREDIENT_FAMILIES, SYNONYM_GROUPS
from recipe_app.engine.js_compat import locale_sort_key
from recipe_app.engine.normalise import clean_ingredient_text, ingredient_candidates
from recipe_app.engine.text import is_staple, whole_word_pattern

FRESH_PREFIX = "fresh "


@dataclass(frozen=True)
class ResolvedTerm:
    input: str
    canonical: str

    def as_dict(self) -> dict[str, str]:
        return {"input": self.input, "canonical": self.canonical}


@dataclass
class TermResolution:
    resolved: list[ResolvedTerm]
    unknown: list[str]

    def as_dict(self) -> dict[str, object]:
        return {"resolved": [term.as_dict() for term in self.resolved], "unknown": self.unknown}


@dataclass(frozen=True)
class CanonicalSuggestion:
    name: str
    recipe_count: int
    alias: str | None = None

    def as_dict(self) -> dict[str, object]:
        suggestion: dict[str, object] = {"name": self.name, "recipeCount": self.recipe_count}
        if self.alias is not None:
            suggestion["alias"] = self.alias
        return suggestion


def build_alias_map() -> dict[str, str]:
    aliases: dict[str, str] = {}
    for canonical, *others in SYNONYM_GROUPS:
        for alias in others:
            aliases[alias] = canonical
    return aliases


ALIAS_TO_CANONICAL = build_alias_map()


def with_alias(name: str) -> str:
    return ALIAS_TO_CANONICAL.get(name, name)


def build_family_index() -> dict[str, str]:
    family_of: dict[str, str] = {}
    for members in INGREDIENT_FAMILIES:
        family_name = members[0]
        for member in members:
            family_of[with_alias(member)] = family_name
    return family_of


FAMILY_OF = build_family_index()


def family_of(name: str) -> str | None:
    return FAMILY_OF.get(name)


def covers(available: str, needed: str) -> bool:
    if available == needed:
        return True
    family = FAMILY_OF.get(available)
    return family is not None and family == FAMILY_OF.get(needed)


def covering_item(available: list[str], needed: str) -> str | None:
    if needed in available:
        return needed
    for item in available:
        if covers(item, needed):
            return item
    return None


class IngredientMatcher:
    def __init__(self, catalog: Catalog):
        self.raw_names = {clean_ingredient_text(name) for recipe in catalog.recipes for name in recipe.ingredients}
        self.canonical_by_recipe = {recipe.id: self.unique_canonical_names(recipe) for recipe in catalog.recipes}
        self.canonical_usage = self.count_canonical_usage()
        self.suggestion_pool = self.build_suggestion_pool()
        self.recipe_count_by_name = {suggestion.name: suggestion.recipe_count for suggestion in self.suggestion_pool}

    def canonical_catalog_name(self, raw: str) -> str:
        cleaned = with_alias(clean_ingredient_text(raw))
        if cleaned.startswith(FRESH_PREFIX):
            plain = cleaned[len(FRESH_PREFIX) :]
            if plain in self.raw_names or plain in ALIAS_TO_CANONICAL:
                return with_alias(plain)
        return cleaned

    def unique_canonical_names(self, recipe: Recipe) -> tuple[str, ...]:
        return tuple(dict.fromkeys(self.canonical_catalog_name(name) for name in recipe.ingredients))

    def canonical_ingredients(self, recipe: Recipe) -> tuple[str, ...]:
        known = self.canonical_by_recipe.get(recipe.id)
        if known is not None:
            return known
        return self.unique_canonical_names(recipe)

    def count_canonical_usage(self) -> dict[str, int]:
        counts: dict[str, int] = {}
        for names in self.canonical_by_recipe.values():
            for name in names:
                counts[name] = counts.get(name, 0) + 1
        return counts

    def family_recipe_count(self, family_name: str) -> int:
        count = 0
        for names in self.canonical_by_recipe.values():
            if any(FAMILY_OF.get(name) == family_name for name in names):
                count += 1
        return count

    def build_suggestion_pool(self) -> list[CanonicalSuggestion]:
        pool = [
            CanonicalSuggestion(name, recipe_count)
            for name, recipe_count in self.canonical_usage.items()
            if not is_staple(name)
        ]
        for family_name in dict.fromkeys(FAMILY_OF.values()):
            if family_name not in self.canonical_usage:
                pool.append(CanonicalSuggestion(family_name, self.family_recipe_count(family_name)))
        used = [suggestion for suggestion in pool if suggestion.recipe_count > 0]
        return sorted(used, key=lambda suggestion: (-suggestion.recipe_count, locale_sort_key(suggestion.name)))

    def is_known_ingredient(self, name: str) -> bool:
        return name in self.canonical_usage or name in FAMILY_OF

    def resolve_term(self, term: str) -> str | None:
        for candidate in ingredient_candidates(term):
            canonical = self.canonical_catalog_name(candidate)
            if self.is_known_ingredient(canonical):
                return canonical
            fresh = f"{FRESH_PREFIX}{canonical}"
            if fresh in self.canonical_usage:
                return fresh
        return None

    def resolve_terms(self, terms: list[str]) -> TermResolution:
        resolution = TermResolution(resolved=[], unknown=[])
        seen: set[str] = set()
        for term in terms:
            entered = clean_ingredient_text(term)
            canonical = self.resolve_term(term)
            if canonical is None:
                if entered and entered not in resolution.unknown:
                    resolution.unknown.append(entered)
                continue
            if canonical not in seen:
                seen.add(canonical)
                resolution.resolved.append(ResolvedTerm(input=entered, canonical=canonical))
        return resolution

    def mention_test(self, term: str) -> Callable[[Recipe], bool]:
        canonical = self.resolve_term(term)
        pattern = whole_word_pattern(clean_ingredient_text(term))

        def mentions(recipe: Recipe) -> bool:
            if canonical is not None:
                if any(covers(canonical, name) for name in self.canonical_ingredients(recipe)):
                    return True
            return any(pattern.search(ingredient) for ingredient in recipe.ingredients)

        return mentions

    def recipe_mentions(self, recipe: Recipe, term: str) -> bool:
        return self.mention_test(term)(recipe)

    def alias_matches(self, term: str) -> list[CanonicalSuggestion]:
        matches: list[CanonicalSuggestion] = []
        for alias, canonical in ALIAS_TO_CANONICAL.items():
            recipe_count = self.recipe_count_by_name.get(canonical)
            if alias.startswith(term) and recipe_count is not None:
                matches.append(CanonicalSuggestion(canonical, recipe_count, alias))
        return matches

    def suggest(self, search: str, limit: int) -> list[CanonicalSuggestion]:
        term = clean_ingredient_text(search)
        if not term:
            return self.suggestion_pool[:limit]
        starts = [suggestion for suggestion in self.suggestion_pool if suggestion.name.startswith(term)]
        contains = [
            suggestion
            for suggestion in self.suggestion_pool
            if term in suggestion.name and not suggestion.name.startswith(term)
        ]
        merged: list[CanonicalSuggestion] = []
        seen_names: set[str] = set()
        for suggestion in [*starts, *self.alias_matches(term), *contains]:
            if suggestion.name not in seen_names:
                seen_names.add(suggestion.name)
                merged.append(suggestion)
        return merged[:limit]
