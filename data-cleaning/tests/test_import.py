import json
import sqlite3
from pathlib import Path

import pytest
from clean_files_fixture import write_fixture_clean_files

from recipe_cleaning.clean_files import CleanFiles, read_clean_files
from recipe_cleaning.database import (
    DatasetImportError,
    DatasetWrite,
    ImportRun,
    WriteSummary,
    rebuild_dataset_tables,
    to_import_recipe,
)
from recipe_cleaning.importer import MissingSampleError, import_settings, run_import
from recipe_cleaning.paths import OutputPaths

FIXTURE_TABLE_COUNTS = {
    "dataset_ingredient_aliases": 10,
    "dataset_ingredients": 9,
    "dataset_preview_sample": 1,
    "dataset_recipe_directions": 12,
    "dataset_recipe_ingredient_sources": 15,
    "dataset_recipe_ingredients": 13,
    "dataset_recipe_quality_flags": 7,
    "dataset_recipes": 6,
}


@pytest.fixture
def clean_files(tmp_path: Path) -> CleanFiles:
    return read_clean_files(write_fixture_clean_files(tmp_path))


@pytest.fixture
def database_path(tmp_path: Path) -> Path:
    return tmp_path / "app.db"


def fixed_run(clean_files: CleanFiles) -> ImportRun:
    manifest = clean_files.manifest
    return ImportRun(
        started_at="2026-12-09T00:00:00.000Z",
        finished_at="2026-12-09T00:00:01.000Z",
        source_path="recipes.csv",
        source_sha256=manifest.source.sha256,
        rows_read=manifest.rows_read,
        rows_imported=len(clean_files.recipes),
        rows_rejected=0,
        merged_ingredient_entries=0,
        cleaning_version=manifest.cleaning_version,
        clean_artifact_sha256=manifest.recipes_sha256,
        dictionary_sha256=manifest.rules_sha256,
        review_pending=manifest.review_pending,
        report="{}",
    )


def dataset_write(clean_files: CleanFiles, sample_ids: list[int]) -> DatasetWrite:
    def record_run(_summary: WriteSummary) -> ImportRun:
        return fixed_run(clean_files)

    recipes = [to_import_recipe(recipe) for recipe in clean_files.recipes]
    return DatasetWrite(recipes, clean_files.aliases, sample_ids, record_run)


def create_user_data(database_path: Path, recipe_id: int) -> None:
    database = sqlite3.connect(database_path)
    database.executescript(f"""
        create table app_users (id integer primary key, name text);
        insert into app_users values (1, 'Ana');
        create table app_meal_plan_items (id integer primary key, recipe_id integer);
        insert into app_meal_plan_items values (1, {recipe_id});
        create table kb_facts (id integer primary key, text text);
        insert into kb_facts values (1, 'cilantro is a leaf');
    """)
    database.close()


def query(database_path: Path, sql: str) -> list[tuple]:
    database = sqlite3.connect(database_path)
    try:
        return database.execute(sql).fetchall()
    finally:
        database.close()


def test_rebuilds_only_the_dataset_tables_and_keeps_user_data(
    clean_files: CleanFiles, database_path: Path
) -> None:
    create_user_data(database_path, 8)

    for _ in range(2):
        summary = rebuild_dataset_tables(database_path, dataset_write(clean_files, [8]))
        assert summary.table_counts == FIXTURE_TABLE_COUNTS
        assert sorted(summary.protected_tables) == ["app_meal_plan_items", "app_users", "kb_facts"]

    assert query(database_path, "select name from app_users") == [("Ana",)]
    assert query(database_path, "select text from kb_facts") == [("cilantro is a leaf",)]
    assert query(database_path, "select cleaning_version from dataset_import_runs") == [("1.0.0",)]


def test_links_raw_names_to_canonical_ingredients_and_copies_to_their_original(
    clean_files: CleanFiles, database_path: Path
) -> None:
    rebuild_dataset_tables(database_path, dataset_write(clean_files, [8]))

    assert query(
        database_path,
        "select alias.alias_name, ingredient.name, alias.rule "
        "from dataset_ingredient_aliases alias "
        "join dataset_ingredients ingredient on ingredient.id = alias.ingredient_id "
        "where alias.alias_name in ('molass', 'parsely') order by alias.alias_name",
    ) == [("molass", "molasses", "I5"), ("parsely", "parsley", "I7")]
    assert query(
        database_path,
        "select source_position, raw_name, position, merge_rule "
        "from dataset_recipe_ingredient_sources where recipe_id = 3",
    ) == [
        (0, "cake", 0, None),
        (1, "molass", 1, None),
        (2, "parsely", 2, None),
        (3, "parsley", 2, "I7"),
    ]
    assert query(
        database_path,
        "select id, duplicate_group_id, duplicate_of from dataset_recipes "
        "where id in (8, 9) order by id",
    ) == [(8, 8, None), (9, 8, 8)]
    assert query(
        database_path,
        "select flag from dataset_recipe_quality_flags where recipe_id = 5 order by flag",
    ) == [("duration_over_24h",), ("servings_over_100",), ("zero_kcal",)]


def test_leaves_the_previous_dataset_in_place_when_the_rebuild_fails(
    clean_files: CleanFiles, database_path: Path
) -> None:
    rebuild_dataset_tables(database_path, dataset_write(clean_files, [8]))

    with pytest.raises(DatasetImportError, match="foreign key"):
        rebuild_dataset_tables(database_path, dataset_write(clean_files, [999]))

    assert query(database_path, "select recipe_id from dataset_preview_sample") == [(8,)]


def test_refuses_an_import_that_would_orphan_a_saved_meal_plan(
    clean_files: CleanFiles, database_path: Path
) -> None:
    create_user_data(database_path, 999)

    with pytest.raises(DatasetImportError, match="user data refers to 1 recipes"):
        rebuild_dataset_tables(database_path, dataset_write(clean_files, [8]))

    assert (
        query(database_path, "select name from sqlite_master where name = 'dataset_recipes'") == []
    )


def test_refuses_an_import_that_would_orphan_a_recipe_rating(
    clean_files: CleanFiles, database_path: Path
) -> None:
    database = sqlite3.connect(database_path)
    database.executescript("""
        create table app_recipe_ratings (user_id text, recipe_id integer, stars integer);
        insert into app_recipe_ratings values ('user', 8, 5);
        insert into app_recipe_ratings values ('user', 999, 4);
    """)
    database.close()

    with pytest.raises(DatasetImportError, match=r"1 recipes .*\(app_recipe_ratings 999\)"):
        rebuild_dataset_tables(database_path, dataset_write(clean_files, [8]))

    assert query(database_path, "select recipe_id from app_recipe_ratings order by 1") == [
        (8,),
        (999,),
    ]


def import_folder(tmp_path: Path, sample_ids: list[int]) -> tuple[OutputPaths, Path, Path]:
    location = write_fixture_clean_files(tmp_path)
    sample_file = tmp_path / "sample.json"
    sample_file.write_text(json.dumps(sample_ids), encoding="utf-8")
    return OutputPaths(tmp_path), location.source_csv, sample_file


def test_import_backs_up_the_database_and_writes_a_report(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("RECSYS_DB_PATH", raising=False)
    paths, source_csv, sample_file = import_folder(tmp_path, [8])
    settings = import_settings(source_csv, paths)
    create_user_data(settings.database, 8)

    report = run_import(settings, tmp_path / "rules", sample_file)

    assert report["committed"] is True
    assert report["tableCounts"] == FIXTURE_TABLE_COUNTS
    assert report["files"][0]["rowsImported"] == 6
    assert len(list(paths.backup_folder.glob("app-*.db"))) == 1
    saved = json.loads(paths.import_report_file.read_text(encoding="utf-8"))
    assert saved["previewSample"] == {"expected": 1, "found": 1, "missing": []}


def test_import_stops_when_the_preview_sample_needs_missing_recipes(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("RECSYS_DB_PATH", raising=False)
    paths, source_csv, sample_file = import_folder(tmp_path, [8, 4242])
    settings = import_settings(source_csv, paths)

    with pytest.raises(MissingSampleError, match="4242"):
        run_import(settings, tmp_path / "rules", sample_file)

    assert not settings.database.exists()
