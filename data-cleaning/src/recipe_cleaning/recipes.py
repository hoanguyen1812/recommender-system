from collections import Counter, defaultdict
from dataclasses import dataclass, field

from recipe_cleaning.clean_text import (
    DESCRIPTION,
    DIRECTIONS,
    NAME,
    SpellingCheck,
    TextCleaner,
    TextLog,
    UnknownWord,
)
from recipe_cleaning.ingredients import Candidate, Resolution, normalise_name
from recipe_cleaning.read_csv import (
    CleanRecipe,
    IngredientSource,
    QualityFlag,
    RawRecipe,
    RecipeIngredient,
    Rejection,
    SourceRecipe,
)
from recipe_cleaning.rules import Rules


@dataclass(frozen=True)
class RecipeShape:
    id: int
    name: str
    ingredients: frozenset[str]
    directions: tuple[str, ...]


@dataclass
class DuplicateMarks:
    group_of: dict[int, int] = field(default_factory=dict)
    duplicate_of: dict[int, int] = field(default_factory=dict)
    flags: dict[int, list[QualityFlag]] = field(default_factory=lambda: defaultdict(list))
    exact_groups: int = 0
    renamed_groups: int = 0
    near_groups: int = 0


def groups_by(shapes: list[RecipeShape], key) -> list[list[RecipeShape]]:
    grouped: dict[object, list[RecipeShape]] = defaultdict(list)
    for shape in shapes:
        grouped[key(shape)].append(shape)
    return [
        sorted(members, key=lambda shape: shape.id)
        for members in grouped.values()
        if len(members) > 1
    ]


def mark_copies(shapes: list[RecipeShape], marks: DuplicateMarks) -> None:
    for members in groups_by(shapes, lambda shape: (shape.ingredients, shape.directions)):
        original = members[0]
        names = {shape.name.lower() for shape in members}
        if len(names) == 1:
            marks.exact_groups += 1
        else:
            marks.renamed_groups += 1
        for shape in members:
            marks.group_of[shape.id] = original.id
            if shape.id == original.id:
                continue
            marks.duplicate_of[shape.id] = original.id
            same_name = shape.name.lower() == original.name.lower()
            flag = "duplicate_exact" if same_name else "duplicate_renamed"
            rule = "D1" if same_name else "D2"
            detail = f"{rule}: same ingredients and directions as recipe {original.id}"
            marks.flags[shape.id].append(QualityFlag(flag=flag, field="recipe", detail=detail))


def mark_near_copies(shapes: list[RecipeShape], marks: DuplicateMarks) -> None:
    for members in groups_by(shapes, lambda shape: (shape.name.lower(), shape.ingredients)):
        directions = {shape.directions for shape in members}
        if len(directions) == 1:
            continue
        marks.near_groups += 1
        ids = [shape.id for shape in members]
        for shape in members:
            others = ", ".join(str(other) for other in ids if other != shape.id)
            detail = f"D3: same name and ingredients, other directions, as recipe {others}"
            marks.flags[shape.id].append(
                QualityFlag(flag="near_duplicate", field="recipe", detail=detail)
            )


def find_duplicates(shapes: list[RecipeShape]) -> DuplicateMarks:
    marks = DuplicateMarks()
    mark_copies(shapes, marks)
    mark_near_copies(shapes, marks)
    return marks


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
