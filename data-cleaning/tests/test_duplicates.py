from source_rows import recipe_row

STEPS = "Chop eggs.<br>Mix with mayonnaise."
EGG_SALAD = "['egg', 'mayonnaise']"


def flags_by_recipe(result) -> dict[int, list[str]]:
    return {recipe.id: [flag.flag for flag in recipe.quality_flags] for recipe in result.recipes}


def test_exact_copies_point_to_the_lowest_id(clean):
    result = clean(
        [
            recipe_row(
                4, recipe_name="Egg Salad", recipe_directions=STEPS, ingredients_list=EGG_SALAD
            ),
            recipe_row(
                2, recipe_name="egg salad", recipe_directions=STEPS, ingredients_list=EGG_SALAD
            ),
        ]
    )
    by_id = {recipe.id: recipe for recipe in result.recipes}
    assert (by_id[2].duplicate_group_id, by_id[2].duplicate_of) == (2, None)
    assert (by_id[4].duplicate_group_id, by_id[4].duplicate_of) == (2, 2)
    assert flags_by_recipe(result) == {2: [], 4: ["duplicate_exact"]}


def test_renamed_copies_are_marked(clean):
    result = clean(
        [
            recipe_row(
                1, recipe_name="Egg Salad", recipe_directions=STEPS, ingredients_list=EGG_SALAD
            ),
            recipe_row(
                2, recipe_name="Best Egg Salad", recipe_directions=STEPS, ingredients_list=EGG_SALAD
            ),
        ]
    )
    assert flags_by_recipe(result)[2] == ["duplicate_renamed"]
    assert result.duplicates.renamed_groups == 1


def test_near_copies_are_flagged_but_not_linked(clean):
    result = clean(
        [
            recipe_row(
                1, recipe_name="Egg Salad", recipe_directions=STEPS, ingredients_list=EGG_SALAD
            ),
            recipe_row(
                2,
                recipe_name="Egg Salad",
                recipe_directions="Stir it all.",
                ingredients_list=EGG_SALAD,
            ),
        ]
    )
    assert flags_by_recipe(result) == {1: ["near_duplicate"], 2: ["near_duplicate"]}
    assert all(recipe.duplicate_of is None for recipe in result.recipes)


def test_same_name_only_is_not_a_duplicate(clean):
    result = clean(
        [
            recipe_row(1, recipe_name="Egg Salad", ingredients_list=EGG_SALAD),
            recipe_row(2, recipe_name="Egg Salad", ingredients_list="['egg']", ingredients="1"),
        ]
    )
    assert flags_by_recipe(result) == {1: [], 2: []}


def test_number_flags(clean):
    result = clean([recipe_row(1, duration="2000.0", servings="120", kcal="0")])
    recipe = result.recipes[0]
    assert recipe.duration_minutes is None
    assert recipe.duration_minutes_raw == 2000
    assert [flag.flag for flag in recipe.quality_flags] == [
        "duration_over_24h",
        "servings_over_100",
        "zero_kcal",
    ]
