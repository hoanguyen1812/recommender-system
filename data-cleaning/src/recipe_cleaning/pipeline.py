from collections import Counter, defaultdict
from dataclasses import dataclass, field

from pydantic import ValidationError

from recipe_cleaning.candidates import Candidate, CandidateFinder
from recipe_cleaning.dictionary import Resolution, VocabularyResolver
from recipe_cleaning.duplicates import DuplicateMarks, RecipeShape, find_duplicates
from recipe_cleaning.ingredient_rules import normalise_name
from recipe_cleaning.models import (
    CleanRecipe,
    IngredientSource,
    QualityFlag,
    RawRecipe,
    RecipeIngredient,
)
from recipe_cleaning.parse import Rejection, SourceFile, SourceRecipe
from recipe_cleaning.rules_files import Rules
from recipe_cleaning.spelling import SpellingCheck, UnknownWord
from recipe_cleaning.text_rules import DESCRIPTION, DIRECTIONS, NAME, TextCleaner, TextLog

MAX_PLAUSIBLE_DURATION_MINUTES = 1440
MAX_PLAUSIBLE_SERVINGS = 100
BLANK_ENTRY = "blank entry"
REPEATED_ENTRY = "I1 repeated entry"
TEST_WORD = "test"


@dataclass
class PreparedRecipe:
    source: SourceRecipe
    name: str
    description: str
    directions: list[str]
    log: TextLog
    alias_names: list[str]


@dataclass
class MergedIngredients:
    ingredients: list[RecipeIngredient]
    sources: list[IngredientSource]
    merges_by_rule: Counter[str]

    @property
    def merged_entries(self) -> int:
        return len(self.sources) - len(self.ingredients)


@dataclass
class PipelineResult:
    rows_read: int
    recipes: list[CleanRecipe]
    rejections: list[Rejection]
    prepared: list[PreparedRecipe]
    resolution: Resolution
    alias_uses: dict[str, int]
    candidates: list[Candidate]
    unknown_words: list[UnknownWord]
    duplicates: DuplicateMarks
    merges_by_rule: Counter[str] = field(default_factory=Counter)
    recipes_with_new_merges: int = 0


def prepare_recipe(source: SourceRecipe, cleaner: TextCleaner) -> PreparedRecipe:
    log = TextLog()
    raw = source.raw
    return PreparedRecipe(
        source=source,
        name=cleaner.clean_name(raw.name, log),
        description=cleaner.clean_description(raw.description, log),
        directions=cleaner.clean_directions(raw.directions, log),
        log=log,
        alias_names=[normalise_name(entry) for entry in source.ingredient_entries],
    )


def recipes_by_alias(prepared: list[PreparedRecipe]) -> dict[str, set[int]]:
    recipes: dict[str, set[int]] = defaultdict(set)
    for recipe in prepared:
        for alias in recipe.alias_names:
            if alias:
                recipes[alias].add(recipe.source.raw.id)
    return recipes


def merge_ingredients(recipe: PreparedRecipe, resolution: Resolution) -> MergedIngredients:
    ingredients: list[RecipeIngredient] = []
    sources: list[IngredientSource] = []
    merges: Counter[str] = Counter()
    position_by_canonical: dict[str, int] = {}
    first_alias_by_canonical: dict[str, str] = {}
    entries = zip(recipe.source.ingredient_entries, recipe.alias_names, strict=True)
    for source_position, (raw_entry, alias_name) in enumerate(entries):
        if not alias_name:
            sources.append(
                IngredientSource(
                    source_position=source_position,
                    raw_name=raw_entry,
                    alias_name=None,
                    position=None,
                    merge_rule=BLANK_ENTRY,
                )
            )
            merges[BLANK_ENTRY] += 1
            continue
        canonical = resolution.canonical(alias_name)
        merge_rule = None
        if canonical in position_by_canonical:
            first_alias = first_alias_by_canonical[canonical]
            if first_alias == alias_name:
                merge_rule = REPEATED_ENTRY
            else:
                merge_rule = resolution.aliases[alias_name].rule
                if merge_rule == "I1":
                    merge_rule = resolution.aliases[first_alias].rule
            merges[merge_rule] += 1
        else:
            position_by_canonical[canonical] = len(ingredients)
            first_alias_by_canonical[canonical] = alias_name
            ingredients.append(RecipeIngredient(name=canonical, raw_name=raw_entry))
        sources.append(
            IngredientSource(
                source_position=source_position,
                raw_name=raw_entry,
                alias_name=alias_name,
                position=position_by_canonical[canonical],
                merge_rule=merge_rule,
            )
        )
    return MergedIngredients(ingredients, sources, merges)


def clean_duration(raw_minutes: float | None) -> float | None:
    if raw_minutes is None or raw_minutes > MAX_PLAUSIBLE_DURATION_MINUTES:
        return None
    return raw_minutes


def number_flags(raw: RawRecipe) -> list[QualityFlag]:
    flags = []
    if raw.duration is not None and raw.duration > MAX_PLAUSIBLE_DURATION_MINUTES:
        detail = f"{raw.duration:g} minutes; treated as unknown"
        flags.append(QualityFlag(flag="duration_over_24h", field="duration", detail=detail))
    if raw.servings > MAX_PLAUSIBLE_SERVINGS:
        flags.append(
            QualityFlag(
                flag="servings_over_100", field="servings", detail=f"{raw.servings} servings"
            )
        )
    if raw.kcal == 0:
        flags.append(QualityFlag(flag="zero_kcal", field="kcal", detail="0 kcal per serving"))
    return flags


def is_test_record(recipe: PreparedRecipe) -> bool:
    words = [recipe.name, recipe.description, *recipe.directions]
    return all(word.strip(".!").lower() == TEST_WORD for word in words)


def text_flags(recipe: PreparedRecipe) -> list[QualityFlag]:
    flags = [
        QualityFlag(flag=flag.flag, field=flag.field, detail=f"{flag.rule}: {flag.detail}")
        for flag in recipe.log.flags
    ]
    if recipe.source.raw.description.strip() and not recipe.description:
        flags.append(
            QualityFlag(flag="empty_description", field=DESCRIPTION, detail="T17: no letters")
        )
    if is_test_record(recipe):
        flags.append(
            QualityFlag(
                flag="test_record",
                field="recipe",
                detail="T16: name, description and steps say test",
            )
        )
    return flags


def combine_flags(flags: list[QualityFlag]) -> list[QualityFlag]:
    details: dict[tuple[str, str], list[str]] = defaultdict(list)
    for flag in flags:
        known = details[(flag.flag, flag.field)]
        if flag.detail not in known:
            known.append(flag.detail)
    return [
        QualityFlag(flag=flag, field=field_name, detail="; ".join(texts))
        for (flag, field_name), texts in sorted(details.items())
    ]


def recipe_shape(recipe: PreparedRecipe, merged: MergedIngredients) -> RecipeShape:
    return RecipeShape(
        id=recipe.source.raw.id,
        name=recipe.name,
        ingredients=frozenset(ingredient.name for ingredient in merged.ingredients),
        directions=tuple(recipe.directions),
    )


def build_clean_recipe(
    recipe: PreparedRecipe,
    merged: MergedIngredients,
    flags: list[QualityFlag],
    marks: DuplicateMarks,
) -> CleanRecipe:
    raw = recipe.source.raw
    return CleanRecipe(
        id=raw.id,
        line=recipe.source.line,
        url=raw.url,
        name=recipe.name,
        name_raw=raw.name,
        description=recipe.description,
        description_raw=raw.description,
        directions=recipe.directions,
        directions_raw=raw.directions,
        ingredients=merged.ingredients,
        ingredient_sources=merged.sources,
        ingredients_list_raw=raw.ingredients_list,
        merged_ingredient_entries=merged.merged_entries,
        source_category=raw.category_name,
        author_url=raw.author_url,
        kcal=raw.kcal,
        protein=raw.protein,
        carbohydrates=raw.carbohydrates,
        fat=raw.fat,
        duration_minutes=clean_duration(raw.duration),
        duration_minutes_raw=raw.duration,
        preparation_steps=raw.preparation_steps,
        servings=raw.servings,
        ingredient_count_raw=raw.ingredient_count,
        avg_rating=raw.avg_rating,
        duplicate_group_id=marks.group_of.get(raw.id),
        duplicate_of=marks.duplicate_of.get(raw.id),
        quality_flags=combine_flags([*flags, *marks.flags.get(raw.id, [])]),
    )


def cleaning_problems(recipe: PreparedRecipe, merged: MergedIngredients) -> list[str]:
    problems = []
    if not merged.ingredients:
        problems.append("ingredients_list: has no ingredient names")
    if not recipe.name:
        problems.append("recipe_name: is empty after cleaning")
    return problems


def check_spelling(
    rules: Rules, prepared: list[PreparedRecipe], resolution: Resolution
) -> SpellingCheck:
    spelling = SpellingCheck(rules, resolution.canonical_names)
    for recipe in prepared:
        recipe_id = recipe.source.raw.id
        spelling.add(recipe_id, NAME, recipe.name)
        spelling.add(recipe_id, DESCRIPTION, recipe.description)
        for step in recipe.directions:
            spelling.add(recipe_id, DIRECTIONS, step)
    return spelling


def spelling_flags(words: list[str]) -> QualityFlag:
    return QualityFlag(flag="spelling", field="text", detail="T14: " + ", ".join(words))


def uses_in_kept_recipes(
    alias_recipes: dict[str, set[int]], kept: list[PreparedRecipe]
) -> dict[str, int]:
    kept_ids = {recipe.source.raw.id for recipe in kept}
    uses = {alias: len(recipe_ids & kept_ids) for alias, recipe_ids in alias_recipes.items()}
    return {alias: count for alias, count in uses.items() if count}


def run_pipeline(source_file: SourceFile, rules: Rules) -> PipelineResult:
    cleaner = TextCleaner(rules)
    prepared = [prepare_recipe(source, cleaner) for source in source_file.recipes]
    alias_recipes = recipes_by_alias(prepared)
    resolution = VocabularyResolver(rules, alias_recipes).resolve()

    merged_by_id: dict[int, MergedIngredients] = {}
    rejections = list(source_file.rejections)
    kept: list[PreparedRecipe] = []
    for recipe in prepared:
        merged = merge_ingredients(recipe, resolution)
        problems = cleaning_problems(recipe, merged)
        if problems:
            rejections.append(Rejection(recipe.source.line, str(recipe.source.raw.id), problems))
            continue
        merged_by_id[recipe.source.raw.id] = merged
        kept.append(recipe)

    canonical_recipes: dict[str, set[int]] = defaultdict(set)
    for recipe_id, merged in merged_by_id.items():
        for ingredient in merged.ingredients:
            canonical_recipes[ingredient.name].add(recipe_id)
    candidates = CandidateFinder(rules, resolution, canonical_recipes).find()

    spelling = check_spelling(rules, kept, resolution)
    unknown_words = spelling.unknown_words()
    rare_words_by_recipe = spelling.rare_unknown_by_recipe(unknown_words)

    marks = find_duplicates(
        [recipe_shape(recipe, merged_by_id[recipe.source.raw.id]) for recipe in kept]
    )

    recipes = []
    merges_by_rule: Counter[str] = Counter()
    recipes_with_new_merges = 0
    for recipe in kept:
        recipe_id = recipe.source.raw.id
        merged = merged_by_id[recipe_id]
        merges_by_rule.update(merged.merges_by_rule)
        new_merges = set(merged.merges_by_rule) - {BLANK_ENTRY, REPEATED_ENTRY}
        recipes_with_new_merges += bool(new_merges)
        flags = [*number_flags(recipe.source.raw), *text_flags(recipe)]
        if recipe_id in rare_words_by_recipe:
            flags.append(spelling_flags(rare_words_by_recipe[recipe_id]))
        try:
            recipes.append(build_clean_recipe(recipe, merged, flags, marks))
        except ValidationError as error:
            rejections.append(Rejection(recipe.source.line, str(recipe_id), [str(error)]))

    recipes.sort(key=lambda recipe: recipe.id)
    rejections.sort(key=lambda rejection: rejection.line)
    alias_uses = uses_in_kept_recipes(alias_recipes, kept)
    return PipelineResult(
        rows_read=source_file.rows_read,
        recipes=recipes,
        rejections=rejections,
        prepared=kept,
        resolution=resolution,
        alias_uses=alias_uses,
        candidates=candidates,
        unknown_words=unknown_words,
        duplicates=marks,
        merges_by_rule=merges_by_rule,
        recipes_with_new_merges=recipes_with_new_merges,
    )
