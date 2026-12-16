from source_rows import recipe_row

from recipe_cleaning.read_csv import read_source


def test_good_rows_are_read_and_every_bad_row_is_listed_with_line_and_reason(source_csv):
    rows = [
        recipe_row(1),
        recipe_row(7),
        recipe_row(9, kcal="abc"),
        recipe_row(10, ingredients_list="['egg'"),
        recipe_row(1, recipe_id="http://example.test/other"),
    ]
    source = read_source(source_csv(rows))
    assert source.rows_read == 5
    assert [recipe.raw.id for recipe in source.recipes] == [1, 7]
    assert [(rejection.line, rejection.recipe_id) for rejection in source.rejections] == [
        (4, "9"),
        (5, "10"),
        (6, "1"),
    ]
    assert source.rejections[0].reasons == ["kcal: is not a number"]
    assert source.rejections[1].reasons[0].startswith("ingredients_list:")
    assert source.rejections[2].reasons == ["index column: id 1 appears on an earlier line"]


def test_empty_values_become_missing(source_csv):
    source = read_source(source_csv([recipe_row(1, duration="", avg_rating="", cook_id="")]))
    raw = source.recipes[0].raw
    assert (raw.duration, raw.avg_rating, raw.author_url) == (None, None, None)


def test_ingredient_list_is_read_as_a_python_literal(source_csv):
    row = recipe_row(1, ingredients_list="['butter', \"baker's chocolate\"]", ingredients="2")
    source = read_source(source_csv([row]))
    assert source.recipes[0].ingredient_entries == ["butter", "baker's chocolate"]


def test_recipe_without_ingredient_names_is_rejected_by_the_pipeline(clean):
    result = clean([recipe_row(1, ingredients_list="['', ' ']", ingredients="2"), recipe_row(2)])
    assert [recipe.id for recipe in result.recipes] == [2]
    assert result.rejections[0].reasons == ["ingredients_list: has no ingredient names"]
