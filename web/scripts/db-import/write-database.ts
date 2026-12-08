import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import Database from "better-sqlite3";

import { DATASET_TABLE_PREFIX } from "../../src/lib/server/data/schema.ts";
import type { CleanRecipe } from "./read-csv.ts";

const MIGRATIONS_FOLDER = path.join(import.meta.dirname, "..", "..", "drizzle", "dataset");
const STATEMENT_BREAKPOINT = "--> statement-breakpoint";
const IMPORT_RUNS_TABLE = "dataset_import_runs";

export interface ImportRunRecord {
  startedAt: string;
  finishedAt: string;
  sourcePath: string;
  sourceSha256: string;
  rowsRead: number;
  rowsImported: number;
  rowsRejected: number;
  mergedIngredientEntries: number;
  report: string;
}

export interface WriteSummary {
  tableCounts: Record<string, number>;
  foreignKeyProblems: number;
}

function migrationStatements(): string[] {
  const files = readdirSync(MIGRATIONS_FOLDER)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  return files.flatMap((file) =>
    readFileSync(path.join(MIGRATIONS_FOLDER, file), "utf8")
      .split(STATEMENT_BREAKPOINT)
      .map((statement) => statement.trim())
      .filter((statement) => statement.length > 0),
  );
}

function datasetTableNames(database: Database.Database): string[] {
  const rows = database
    .prepare("select name from sqlite_master where type = 'table' and substr(name, 1, length(?)) = ?")
    .all(DATASET_TABLE_PREFIX, DATASET_TABLE_PREFIX) as { name: string }[];
  return rows.map((row) => row.name);
}

function dropDatasetTables(database: Database.Database): void {
  for (const table of datasetTableNames(database)) {
    database.exec(`drop table "${table}"`);
  }
}

export function nameSortRanks(recipes: readonly CleanRecipe[]): Map<number, number> {
  const sorted = [...recipes].sort(
    (first, second) => first.nameLower.localeCompare(second.nameLower) || first.id - second.id,
  );
  return new Map(sorted.map((recipe, index) => [recipe.id, index]));
}

function ingredientIds(recipes: readonly CleanRecipe[]): Map<string, number> {
  const names = [...new Set(recipes.flatMap((recipe) => recipe.ingredients))].sort((first, second) =>
    first < second ? -1 : 1,
  );
  return new Map(names.map((name, index) => [name, index + 1]));
}

function insertRecipes(database: Database.Database, recipes: readonly CleanRecipe[]): void {
  const sortRanks = nameSortRanks(recipes);
  const ingredientIdByName = ingredientIds(recipes);
  const insertIngredient = database.prepare("insert into dataset_ingredients (id, name) values (?, ?)");
  for (const [name, id] of ingredientIdByName) {
    insertIngredient.run(id, name);
  }
  const insertRecipe = database.prepare(`insert into dataset_recipes (
      id, url, name, name_raw, name_lower, name_sort_rank, description, description_raw, directions_raw,
      ingredients_list_raw, category, source_category, author_url, kcal, protein, carbohydrates, fat,
      duration_minutes, duration_minutes_raw, preparation_steps, servings, ingredient_count, ingredient_count_raw,
      avg_rating
    ) values (
      @id, @url, @name, @nameRaw, @nameLower, @nameSortRank, @description, @descriptionRaw, @directionsRaw,
      @ingredientsListRaw, @category, @sourceCategory, @authorUrl, @kcal, @protein, @carbohydrates, @fat,
      @durationMinutes, @durationMinutesRaw, @preparationSteps, @servings, @ingredientCount, @ingredientCountRaw,
      @avgRating
    )`);
  const insertLink = database.prepare(
    "insert into dataset_recipe_ingredients (recipe_id, position, ingredient_id, raw_name) values (?, ?, ?, ?)",
  );
  const insertDirection = database.prepare(
    "insert into dataset_recipe_directions (recipe_id, step_number, text) values (?, ?, ?)",
  );
  for (const recipe of recipes) {
    insertRecipe.run({
      id: recipe.id,
      url: recipe.url,
      name: recipe.name,
      nameRaw: recipe.nameRaw,
      nameLower: recipe.nameLower,
      nameSortRank: sortRanks.get(recipe.id),
      description: recipe.description,
      descriptionRaw: recipe.descriptionRaw,
      directionsRaw: recipe.directionsRaw,
      ingredientsListRaw: recipe.ingredientsListRaw,
      category: recipe.category,
      sourceCategory: recipe.sourceCategory,
      authorUrl: recipe.authorUrl,
      kcal: recipe.kcal,
      protein: recipe.protein,
      carbohydrates: recipe.carbohydrates,
      fat: recipe.fat,
      durationMinutes: recipe.durationMinutes,
      durationMinutesRaw: recipe.durationMinutesRaw,
      preparationSteps: recipe.preparationSteps,
      servings: recipe.servings,
      ingredientCount: recipe.ingredients.length,
      ingredientCountRaw: recipe.ingredientCountRaw,
      avgRating: recipe.avgRating,
    });
    recipe.ingredients.forEach((name, position) => {
      insertLink.run(recipe.id, position, ingredientIdByName.get(name), recipe.ingredientRawNames[position]);
    });
    recipe.directions.forEach((step, index) => {
      insertDirection.run(recipe.id, index + 1, step);
    });
  }
}

function insertPreviewSample(database: Database.Database, sampleIds: readonly number[]): void {
  const insert = database.prepare("insert into dataset_preview_sample (recipe_id) values (?)");
  for (const id of sampleIds) {
    insert.run(id);
  }
}

function insertImportRun(database: Database.Database, run: ImportRunRecord): void {
  database
    .prepare(
      `insert into dataset_import_runs (
        started_at, finished_at, source_path, source_sha256, rows_read, rows_imported, rows_rejected,
        merged_ingredient_entries, report
      ) values (
        @startedAt, @finishedAt, @sourcePath, @sourceSha256, @rowsRead, @rowsImported, @rowsRejected,
        @mergedIngredientEntries, @report
      )`,
    )
    .run(run);
}

function countTables(database: Database.Database): Record<string, number> {
  const counts: Record<string, number> = {};
  const dataTables = datasetTableNames(database).filter((table) => table !== IMPORT_RUNS_TABLE);
  for (const table of dataTables.sort()) {
    const row = database.prepare(`select count(*) as total from "${table}"`).get() as { total: number };
    counts[table] = row.total;
  }
  return counts;
}

function countForeignKeyProblems(database: Database.Database): number {
  return database.prepare("pragma foreign_key_check").all().length;
}

export interface DatasetWrite {
  recipes: readonly CleanRecipe[];
  sampleIds: readonly number[];
  importRun: (summary: WriteSummary) => ImportRunRecord;
}

export function rebuildDatasetTables(databasePath: string, write: DatasetWrite): WriteSummary {
  mkdirSync(path.dirname(databasePath), { recursive: true });
  const database = new Database(databasePath);
  try {
    database.pragma("foreign_keys = OFF");
    database.exec("begin immediate");
    try {
      dropDatasetTables(database);
      for (const statement of migrationStatements()) {
        database.exec(statement);
      }
      insertRecipes(database, write.recipes);
      insertPreviewSample(database, write.sampleIds);
      database.exec("analyze");
      const summary = { tableCounts: countTables(database), foreignKeyProblems: countForeignKeyProblems(database) };
      if (summary.foreignKeyProblems > 0) {
        throw new Error(`${summary.foreignKeyProblems} foreign key problems; nothing was changed`);
      }
      insertImportRun(database, write.importRun(summary));
      database.exec("commit");
      return summary;
    } catch (error) {
      database.exec("rollback");
      throw error;
    }
  } finally {
    database.close();
  }
}
