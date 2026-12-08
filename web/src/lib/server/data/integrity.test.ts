// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";

import Database from "better-sqlite3";
import { afterAll, describe, expect, it } from "vitest";

import type { RecipeDetail } from "@/lib/api/schemas";

import { datasetDatabasePath } from "./paths";
import { SqliteRecipeRepository } from "./recipe-repository";
import { datasetConnection } from "./db";

const databasePath = datasetDatabasePath();
const reportPath = path.join(path.dirname(databasePath), "import-report.json");
const fixturePath = path.join(import.meta.dirname, "..", "..", "..", "test", "golden", "preview-catalog.json");

const database = new Database(databasePath, { readonly: true, fileMustExist: true });
database.pragma("busy_timeout = 5000");
const report = JSON.parse(readFileSync(reportPath, "utf8")) as {
  files: { rowsRead: number; rowsImported: number; rowsRejected: number }[];
  profile: { mergedIngredientEntries: number; recipesWithoutDirections: number };
  tableCounts: Record<string, number>;
};

afterAll(() => {
  database.close();
});

function single<T>(query: string): T {
  return database.prepare(query).pluck().get() as T;
}

describe("imported dataset", () => {
  it("matches the import report row for row", () => {
    const [file] = report.files;
    expect(file.rowsRead).toBe(file.rowsImported + file.rowsRejected);
    for (const [table, expected] of Object.entries(report.tableCounts)) {
      expect(single<number>(`select count(*) from "${table}"`), table).toBe(expected);
    }
    expect(single<number>("select count(*) from dataset_recipes")).toBe(file.rowsImported);
  });

  it("records the latest import run with the same totals", () => {
    const run = database
      .prepare("select rows_read, rows_imported, rows_rejected, merged_ingredient_entries from dataset_import_runs")
      .get() as Record<string, number>;
    const [file] = report.files;
    expect(run).toEqual({
      rows_read: file.rowsRead,
      rows_imported: file.rowsImported,
      rows_rejected: file.rowsRejected,
      merged_ingredient_entries: report.profile.mergedIngredientEntries,
    });
  });

  it("has no broken foreign keys", () => {
    expect(database.prepare("pragma foreign_key_check").all()).toEqual([]);
  });

  it("has no orphaned links or unused ingredients", () => {
    expect(
      single<number>(
        "select count(*) from dataset_recipe_ingredients l left join dataset_recipes r on r.id = l.recipe_id where r.id is null",
      ),
    ).toBe(0);
    expect(
      single<number>(
        "select count(*) from dataset_ingredients i where not exists (select 1 from dataset_recipe_ingredients l where l.ingredient_id = i.id)",
      ),
    ).toBe(0);
  });

  it("gives every recipe its ingredients, and accounts for every merged entry", () => {
    expect(
      single<number>(
        `select count(*) from dataset_recipes r
         where r.ingredient_count <> (select count(*) from dataset_recipe_ingredients l where l.recipe_id = r.id)`,
      ),
    ).toBe(0);
    expect(single<number>("select count(*) from dataset_recipes where ingredient_count = 0")).toBe(0);
    expect(single<number>("select sum(ingredient_count_raw - ingredient_count) from dataset_recipes")).toBe(
      report.profile.mergedIngredientEntries,
    );
  });

  it("counts recipes without directions as the report says", () => {
    expect(
      single<number>(
        "select count(*) from dataset_recipes r where not exists (select 1 from dataset_recipe_directions d where d.recipe_id = r.id)",
      ),
    ).toBe(report.profile.recipesWithoutDirections);
  });

  it("numbers ingredient positions and direction steps without gaps", () => {
    expect(
      single<number>(
        "select count(*) from (select recipe_id from dataset_recipe_ingredients group by recipe_id having max(position) <> count(*) - 1)",
      ),
    ).toBe(0);
    expect(
      single<number>(
        "select count(*) from (select recipe_id from dataset_recipe_directions group by recipe_id having min(step_number) <> 1 or max(step_number) <> count(*))",
      ),
    ).toBe(0);
  });

  it("gives each recipe a distinct name sort position", () => {
    expect(single<number>("select count(distinct name_sort_rank) from dataset_recipes")).toBe(
      single<number>("select count(*) from dataset_recipes"),
    );
  });

  it("has names whose SQL length equals the JavaScript length, so relevance order matches", () => {
    const names = database.prepare("select name_lower, length(name_lower) as length from dataset_recipes").all() as {
      name_lower: string;
      length: number;
    }[];
    expect(names.filter((row) => row.name_lower.length !== row.length)).toEqual([]);
  });
});

function withoutPortionFields(recipe: RecipeDetail): Omit<RecipeDetail, "portionGrams" | "perPortion"> {
  const stored: Partial<RecipeDetail> = { ...recipe };
  delete stored.portionGrams;
  delete stored.perPortion;
  return stored as Omit<RecipeDetail, "portionGrams" | "perPortion">;
}

describe("preview sample", () => {
  const fixture = JSON.parse(readFileSync(fixturePath, "utf8")) as RecipeDetail[];

  it("holds exactly the recipes of the former catalog.json, field for field", () => {
    const { database: orm } = datasetConnection();
    expect(orm).not.toBeNull();
    const stored = new SqliteRecipeRepository(orm!).previewRecipes();
    const expected = fixture.map(withoutPortionFields);
    expect(stored).toStrictEqual(expected);
  });
});
