import sqlite3
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path

RECIPE_INGREDIENTS = (
    "select recipe.recipe_id, ingredient.name from dataset_recipe_ingredients recipe "
    "join dataset_ingredients ingredient on ingredient.id = recipe.ingredient_id"
)
ALIAS_TARGETS = (
    "select alias.alias_name, ingredient.name, alias.rule from dataset_ingredient_aliases alias "
    "join dataset_ingredients ingredient on ingredient.id = alias.ingredient_id"
)
RECIPE_ALIASES = (
    "select recipe_id, alias_name from dataset_recipe_ingredient_sources "
    "where alias_name is not null"
)
PREVIEW_INGREDIENT_COUNT = (
    "select count(distinct ingredient_id) from dataset_recipe_ingredients "
    "where recipe_id in (select recipe_id from dataset_preview_sample)"
)


@dataclass(frozen=True)
class AliasTarget:
    canonical: str
    rule: str


@dataclass(frozen=True)
class DatasetChanges:
    changed_recipes: frozenset[int]
    recipe_rules: dict[int, frozenset[str]]
    recounted_names: frozenset[str]
    name_rules: dict[str, frozenset[str]]
    preview_ingredients_removed: int

    def rules_for_recipes(self, recipe_ids: set[int]) -> tuple[str, ...]:
        rules = {rule for recipe_id in recipe_ids for rule in self.recipe_rules.get(recipe_id, ())}
        return tuple(sorted(rules))

    def rules_for_names(self, names: set[str]) -> tuple[str, ...]:
        rules = {rule for name in names for rule in self.name_rules.get(name, ())}
        return tuple(sorted(rules))


def open_read_only(path: Path) -> sqlite3.Connection:
    return sqlite3.connect(f"file:{path.as_posix()}?mode=ro", uri=True)


def ingredients_by_recipe(database: sqlite3.Connection) -> dict[int, frozenset[str]]:
    names: dict[int, set[str]] = defaultdict(set)
    for recipe_id, name in database.execute(RECIPE_INGREDIENTS):
        names[recipe_id].add(name)
    return {recipe_id: frozenset(found) for recipe_id, found in names.items()}


def alias_targets(database: sqlite3.Connection) -> dict[str, AliasTarget]:
    rows = database.execute(ALIAS_TARGETS)
    return {alias: AliasTarget(canonical, rule) for alias, canonical, rule in rows}


def recipe_counts(by_recipe: dict[int, frozenset[str]]) -> Counter[str]:
    return Counter(name for names in by_recipe.values() for name in names)


def split_rules(rule: str) -> set[str]:
    return set(rule.split("+"))


def redirected_aliases(
    before: dict[str, AliasTarget], after: dict[str, AliasTarget]
) -> dict[str, tuple[str | None, AliasTarget]]:
    redirected = {}
    for alias, target in after.items():
        old_target = before.get(alias)
        old_canonical = old_target.canonical if old_target else None
        if old_canonical != target.canonical:
            redirected[alias] = (old_canonical, target)
    return redirected


def rules_by_name(
    redirected: dict[str, tuple[str | None, AliasTarget]],
) -> dict[str, frozenset[str]]:
    rules: dict[str, set[str]] = defaultdict(set)
    for old_canonical, target in redirected.values():
        rules[target.canonical] |= split_rules(target.rule)
        if old_canonical is not None:
            rules[old_canonical] |= split_rules(target.rule)
    return {name: frozenset(found) for name, found in rules.items()}


def rules_by_recipe(
    database: sqlite3.Connection, redirected: dict[str, tuple[str | None, AliasTarget]]
) -> dict[int, frozenset[str]]:
    rules: dict[int, set[str]] = defaultdict(set)
    for recipe_id, alias in database.execute(RECIPE_ALIASES):
        if alias in redirected:
            rules[recipe_id] |= split_rules(redirected[alias][1].rule)
    return {recipe_id: frozenset(found) for recipe_id, found in rules.items()}


def read_dataset_changes(before_path: Path, after_path: Path) -> DatasetChanges:
    before, after = open_read_only(before_path), open_read_only(after_path)
    try:
        old_ingredients, new_ingredients = (
            ingredients_by_recipe(before),
            ingredients_by_recipe(after),
        )
        redirected = redirected_aliases(alias_targets(before), alias_targets(after))
        recipe_rules = rules_by_recipe(after, redirected)
        preview_removed = (
            before.execute(PREVIEW_INGREDIENT_COUNT).fetchone()[0]
            - after.execute(PREVIEW_INGREDIENT_COUNT).fetchone()[0]
        )
    finally:
        before.close()
        after.close()
    changed = {
        recipe_id
        for recipe_id in old_ingredients.keys() | new_ingredients.keys()
        if old_ingredients.get(recipe_id) != new_ingredients.get(recipe_id)
    }
    old_counts, new_counts = recipe_counts(old_ingredients), recipe_counts(new_ingredients)
    recounted = {name for name in old_counts | new_counts if old_counts[name] != new_counts[name]}
    return DatasetChanges(
        frozenset(changed),
        recipe_rules,
        frozenset(recounted),
        rules_by_name(redirected),
        preview_removed,
    )
