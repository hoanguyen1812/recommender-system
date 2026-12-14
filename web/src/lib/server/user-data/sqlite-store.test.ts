// @vitest-environment node
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { beforeEach, describe, expect, it } from "vitest";

import { type AppDatabase, IN_MEMORY_DATABASE, openAppDatabase } from "@/lib/server/data/app-db";
import {
  describeUserDataStoreContract,
  planRequest,
  rating,
  searchRequest,
  testStoreOptions,
} from "@/lib/user-data/store-contract";

import { datasetRecipeChecker } from "./server-store";
import { SqliteUserDataStore } from "./sqlite-store";

describeUserDataStoreContract(
  "SqliteUserDataStore",
  (options) => new SqliteUserDataStore(openAppDatabase(IN_MEMORY_DATABASE), options),
);

function countRows(database: AppDatabase, table: string): number {
  return database.$client.prepare(`select count(*) from ${table}`).pluck().get() as number;
}

describe("SqliteUserDataStore interaction log", () => {
  let database: AppDatabase;
  let store: SqliteUserDataStore;

  beforeEach(() => {
    database = openAppDatabase(IN_MEMORY_DATABASE);
    store = new SqliteUserDataStore(database, testStoreOptions());
  });

  it("logs each save, open, update and delete with the item it touched", async () => {
    const searchId = await store.saveSearch("user", searchRequest(["egg"]));
    await store.recordOpened("user", searchId, { recipeId: 42, recipeName: "Omelette", bucket: "cook_now", rank: 1 });
    const planId = await store.savePlan("user", planRequest("Busy week"));
    await store.updatePlan("user", planId, { name: "Calm week" });
    const copy = await store.duplicatePlanToNextWeek("user", planId);
    await store.deletePlan("user", copy.id);
    await store.deleteSearch("user", searchId);

    const events = await store.listInteractions("user");
    expect(events.map((event) => event.eventType)).toEqual([
      "search_saved",
      "recipe_opened",
      "plan_saved",
      "plan_updated",
      "plan_duplicated",
      "plan_deleted",
      "search_deleted",
    ]);
    expect(events[1]).toMatchObject({ recipeId: 42, searchId, details: { bucket: "cook_now", rank: 1 } });
    expect(events[2].details).toMatchObject({ recipeIds: [1001, 135599] });
  });

  it("logs nothing when a change is refused", async () => {
    await expect(store.saveSearch("user", searchRequest([]))).rejects.toMatchObject({ code: "validation_error" });
    await expect(store.deletePlan("user", "missing")).rejects.toMatchObject({ code: "not_found" });
    expect(await store.listInteractions("user")).toEqual([]);
  });

  it("keeps a role's log apart and removes it with Delete all", async () => {
    await store.saveSearch("admin", searchRequest(["egg"]));
    await store.saveSearch("user", searchRequest(["rice"]));
    await store.clearData("user");
    expect(await store.listInteractions("user")).toEqual([]);
    expect(await store.listInteractions("admin")).toHaveLength(1);
  });
});

describe("SqliteUserDataStore preferences", () => {
  it("stores one value per role and key, replacing the previous one", async () => {
    const store = new SqliteUserDataStore(openAppDatabase(IN_MEMORY_DATABASE), testStoreOptions());
    expect(await store.getPreference("user", "fridge")).toBeNull();
    await store.savePreference("user", "fridge", { ingredients: ["egg"] });
    await store.savePreference("user", "fridge", { ingredients: ["rice"] });
    expect(await store.getPreference("user", "fridge")).toEqual({ ingredients: ["rice"] });
    expect(await store.getPreference("admin", "fridge")).toBeNull();
  });
});

describe("SqliteUserDataStore tables", () => {
  it("removes a deleted search's opened recipes and a deleted plan's meals", async () => {
    const database = openAppDatabase(IN_MEMORY_DATABASE);
    const store = new SqliteUserDataStore(database, testStoreOptions());
    const searchId = await store.saveSearch("user", searchRequest(["egg"]));
    await store.recordOpened("user", searchId, { recipeId: 1, recipeName: "Omelette", bucket: "cook_now", rank: 1 });
    const planId = await store.savePlan("user", planRequest("Busy week"));

    await store.deleteSearch("user", searchId);
    await store.deletePlan("user", planId);

    expect(countRows(database, "app_search_opened_recipes")).toBe(0);
    expect(countRows(database, "app_meal_plan_items")).toBe(0);
    expect(database.$client.prepare("pragma foreign_key_check").all()).toEqual([]);
  });

  it("opens an existing database file again without losing data", async () => {
    const file = path.join(mkdtempSync(path.join(tmpdir(), "recsys-app-")), "app.db");
    const first = openAppDatabase(file);
    await new SqliteUserDataStore(first, testStoreOptions()).saveSearch("user", searchRequest(["egg"]));
    first.$client.close();

    const reopened = openAppDatabase(file);
    expect(countRows(reopened, "app_users")).toBe(2);
    expect(countRows(reopened, "app_saved_searches")).toBe(1);
    reopened.$client.close();
  });
});

describe("SqliteUserDataStore ratings", () => {
  let database: AppDatabase;
  let store: SqliteUserDataStore;

  beforeEach(() => {
    database = openAppDatabase(IN_MEMORY_DATABASE);
    store = new SqliteUserDataStore(database, testStoreOptions());
  });

  it("logs each rating with the previous stars, and each removal", async () => {
    await store.rateRecipe("user", rating(42, 3));
    await store.rateRecipe("user", rating(42, 5));
    await store.removeRating("user", 42);

    const events = await store.listInteractions("user");
    expect(events.map((event) => [event.eventType, event.recipeId, event.details])).toEqual([
      ["recipe_rated", 42, { recipeName: "Omelette 42", stars: 3, previousStars: null }],
      ["recipe_rated", 42, { recipeName: "Omelette 42", stars: 5, previousStars: 3 }],
      ["rating_removed", 42, { recipeName: "Omelette 42", previousStars: 5 }],
    ]);
  });

  it("logs nothing when a rating is refused", async () => {
    await expect(store.rateRecipe("user", rating(42, 9))).rejects.toMatchObject({ code: "validation_error" });
    await expect(store.removeRating("user", 42)).rejects.toMatchObject({ code: "not_found" });
    expect(await store.listInteractions("user")).toEqual([]);
  });

  it.each([0, 6])("refuses %s stars in the table itself", (stars) => {
    const insert = database.$client.prepare(
      "insert into app_recipe_ratings (user_id, recipe_id, recipe_name, stars, created_at, updated_at, recency) " +
        "values ('user', 1, 'Omelette', ?, '2026-12-14', '2026-12-14', 1)",
    );
    expect(() => insert.run(stars)).toThrow(/CHECK constraint failed/);
  });

  it("refuses a recipe that is not in the data set", async () => {
    const checked = new SqliteUserDataStore(database, { ...testStoreOptions(), recipeExists: (id) => id === 1 });
    await checked.rateRecipe("user", rating(1, 4));
    await expect(checked.rateRecipe("user", rating(2, 4))).rejects.toMatchObject({ code: "validation_error" });
    expect(countRows(database, "app_recipe_ratings")).toBe(1);
  });

  it("removes a role's ratings when its user row is deleted", async () => {
    await store.rateRecipe("user", rating(1, 4));
    database.$client.prepare("delete from app_users where id = 'user'").run();
    expect(countRows(database, "app_recipe_ratings")).toBe(0);
  });
});

describe("datasetRecipeChecker", () => {
  it("accepts any id before the data set is imported, then only the imported ids", () => {
    const database = openAppDatabase(IN_MEMORY_DATABASE);
    const recipeExists = datasetRecipeChecker(database);
    expect(recipeExists(7)).toBe(true);

    database.$client.exec(
      "create table dataset_recipes (id integer primary key); insert into dataset_recipes values (7);",
    );
    expect([recipeExists(7), recipeExists(8)]).toEqual([true, false]);
  });
});
