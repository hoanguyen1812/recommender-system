// @vitest-environment node
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { beforeEach, describe, expect, it } from "vitest";

import { type AppDatabase, IN_MEMORY_DATABASE, openAppDatabase } from "@/lib/server/data/app-db";
import {
  describeUserDataStoreContract,
  planRequest,
  searchRequest,
  testStoreOptions,
} from "@/lib/user-data/store-contract";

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
