// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { EXPECTED_HEADER } from "./csv-row.ts";
import { readRecipesCsv } from "./read-csv.ts";
import { rebuildDatasetTables } from "./write-database.ts";

const GOOD_ROWS = [
  `1,http://example.test/a,'A hot dish.',,97,3.1,6.3,6.9,25.0,3,6,2,5.0,Cheddar Broccoli Casserole,Mix.<br>Bake.,Recipes,"['Broccoli', 'cheddar cheese']"`,
  `7,http://example.test/b,Sweet,http://example.test/cook/1,227,2.5,33.9,9.0,,2,12,3,,Cherry Poke Cake,Stir.,Recipes,"['cake', 'Cake', 'cherry']"`,
];
const BAD_ROWS = [
  `9,http://example.test/c,Bad,,abc,1,1,1,10,1,1,1,4.0,Bad Number,Do.,Recipes,"['egg']"`,
  `10,http://example.test/d,Bad,,1,1,1,1,10,1,1,1,4.0,Bad List,Do.,Recipes,"['egg'"`,
  `1,http://example.test/e,Dupe,,1,1,1,1,10,1,1,1,4.0,Duplicate Id,Do.,Recipes,"['egg']"`,
];

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), "db-import-"));
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

function writeCsv(rows: readonly string[]): string {
  const csvPath = path.join(folder, "recipes.csv");
  writeFileSync(csvPath, [EXPECTED_HEADER.join(","), ...rows].join("\n"));
  return csvPath;
}

function importRun() {
  return {
    startedAt: "2026-12-04T00:00:00.000Z",
    finishedAt: "2026-12-04T00:00:01.000Z",
    sourcePath: "recipes.csv",
    sourceSha256: "test",
    rowsRead: 0,
    rowsImported: 0,
    rowsRejected: 0,
    mergedIngredientEntries: 0,
    report: "{}",
  };
}

describe("readRecipesCsv", () => {
  it("imports good rows and lists every rejected row with its line and reasons", async () => {
    const result = await readRecipesCsv(writeCsv([...GOOD_ROWS, ...BAD_ROWS]));
    expect(result.rowsRead).toBe(5);
    expect(result.recipes.map((recipe) => recipe.id)).toEqual([1, 7]);
    expect(result.rejections).toEqual([
      { line: 4, recipeId: "9", reasons: ["kcal: is not a number"] },
      { line: 5, recipeId: "10", reasons: [expect.stringContaining("ingredients_list:")] },
      { line: 6, recipeId: "1", reasons: ["index column: id 1 appears on an earlier line"] },
    ]);
  });

  it("cleans a row the way the archived pipeline did", async () => {
    const [casserole, cake] = (await readRecipesCsv(writeCsv(GOOD_ROWS))).recipes;
    expect(casserole).toMatchObject({
      description: "A hot dish.",
      directions: ["Mix.", "Bake."],
      ingredients: ["broccoli", "cheddar cheese"],
      category: "Main",
      authorUrl: null,
      durationMinutes: 25,
      avgRating: 5,
    });
    expect(cake).toMatchObject({ ingredients: ["cake", "cherry"], mergedIngredientEntries: 1, avgRating: null });
  });
});

describe("rebuildDatasetTables", () => {
  it("rebuilds only the dataset tables and keeps app data across repeated imports", async () => {
    const databasePath = path.join(folder, "app.db");
    const appDatabase = new Database(databasePath);
    appDatabase.exec(
      "create table profiles (id integer primary key, name text); insert into profiles values (1, 'Ana')",
    );
    appDatabase.close();
    const { recipes } = await readRecipesCsv(writeCsv(GOOD_ROWS));

    for (let run = 0; run < 2; run += 1) {
      const summary = rebuildDatasetTables(databasePath, { recipes, sampleIds: [7], importRun });
      expect(summary.tableCounts).toEqual({
        dataset_ingredients: 4,
        dataset_preview_sample: 1,
        dataset_recipe_directions: 3,
        dataset_recipe_ingredients: 4,
        dataset_recipes: 2,
      });
    }

    const database = new Database(databasePath, { readonly: true });
    expect(database.prepare("select name from profiles").all()).toEqual([{ name: "Ana" }]);
    expect(database.prepare("select count(*) as runs from dataset_import_runs").get()).toEqual({ runs: 1 });
    database.close();
  });

  it("leaves the previous dataset in place when the rebuild fails", async () => {
    const databasePath = path.join(folder, "app.db");
    const { recipes } = await readRecipesCsv(writeCsv(GOOD_ROWS));
    rebuildDatasetTables(databasePath, { recipes, sampleIds: [7], importRun });

    expect(() => rebuildDatasetTables(databasePath, { recipes, sampleIds: [999], importRun })).toThrow(/foreign key/);

    const database = new Database(databasePath, { readonly: true });
    expect(database.prepare("select recipe_id from dataset_preview_sample").all()).toEqual([{ recipe_id: 7 }]);
    database.close();
  });
});
