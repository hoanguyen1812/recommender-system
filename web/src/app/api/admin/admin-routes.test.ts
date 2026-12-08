// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getInteractions } from "@/app/api/admin/interactions/route";
import { GET as getKnowledgeBase } from "@/app/api/admin/knowledge-base/route";
import { GET as getOverview } from "@/app/api/admin/overview/route";
import { GET as getPreferences } from "@/app/api/admin/preferences/route";
import { GET as getRecipes } from "@/app/api/admin/recipes/route";
import { GET as getSavedData } from "@/app/api/admin/saved-data/route";
import { DEFAULT_FRIDGE_SETTINGS } from "@/features/fridge/fridge-settings";
import {
  adminOverviewSchema,
  interactionPageSchema,
  knowledgeBaseSchema,
  recipeFeaturePageSchema,
  userSavedDataSchema,
} from "@/lib/admin/schemas";
import { type AppDatabase, IN_MEMORY_DATABASE, openAppDatabase } from "@/lib/server/data/app-db";
import { replaceServerUserDataStore } from "@/lib/server/user-data/server-store";
import { SqliteUserDataStore } from "@/lib/server/user-data/sqlite-store";
import { ROLE_HEADER } from "@/lib/user-data/api-contract";
import { planRequest, searchRequest, testStoreOptions } from "@/lib/user-data/store-contract";

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, connection: async () => undefined };
});

const testApp = vi.hoisted(() => ({ database: null as unknown }));

vi.mock("@/lib/server/data/app-db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/data/app-db")>();
  return { ...actual, appDatabase: () => testApp.database };
});

type AdminRoute = (request: NextRequest) => Promise<Response>;

const ROUTES: Record<string, AdminRoute> = {
  overview: getOverview,
  interactions: getInteractions,
  preferences: getPreferences,
  "saved-data": getSavedData,
  recipes: getRecipes,
  "knowledge-base": getKnowledgeBase,
};

let store: SqliteUserDataStore;

beforeEach(() => {
  const database: AppDatabase = openAppDatabase(IN_MEMORY_DATABASE);
  testApp.database = database;
  store = new SqliteUserDataStore(database, testStoreOptions());
  replaceServerUserDataStore(store);
});

afterEach(() => replaceServerUserDataStore(undefined));

async function adminRequest(name: string, query = "", role: string | null = "admin"): Promise<Response> {
  const headers = new Headers();
  if (role) {
    headers.set(ROLE_HEADER, role);
  }
  const request = new NextRequest(new URL(`/api/admin/${name}${query}`, "http://localhost"), { headers });
  return ROUTES[name](request);
}

async function recordSomeActivity(): Promise<void> {
  const searchId = await store.saveSearch("user", searchRequest(["chicken", "rice"]));
  await store.recordOpened("user", searchId, {
    recipeId: 43911,
    recipeName: "Cheesy Chicken",
    bucket: "cook_now",
    rank: 1,
  });
  await store.recordOpened("user", searchId, {
    recipeId: 43911,
    recipeName: "Cheesy Chicken",
    bucket: "cook_now",
    rank: 1,
  });
  await store.savePlan("admin", planRequest("Admin week"));
  await store.savePreference("user", "fridge", { ...DEFAULT_FRIDGE_SETTINGS, ingredients: ["egg"] });
}

describe("/api/admin routes", () => {
  it("refuses every role except Admin", async () => {
    for (const name of Object.keys(ROUTES)) {
      for (const role of [null, "guest", "user"]) {
        const response = await adminRequest(name, "", role);
        expect(response.status, `${name} as ${role}`).toBe(403);
        expect((await response.json()).error.code).toBe("admin_only");
      }
    }
  });

  it("answers 422 for bad paging or filters", async () => {
    for (const [name, query] of [
      ["interactions", "?limit=0"],
      ["interactions", "?user=guest"],
      ["recipes", "?offset=-1"],
      ["recipes", "?preview=yes"],
    ]) {
      const response = await adminRequest(name, query);
      expect(response.status, `${name}${query}`).toBe(422);
      expect((await response.json()).error.code).toBe("validation_error");
    }
  });

  it("counts tables, activity and the most opened recipes", async () => {
    await recordSomeActivity();
    const overview = adminOverviewSchema.parse(await (await adminRequest("overview")).json());
    const eventsTable = overview.tables.find((table) => table.name === "app_interaction_events");
    expect(eventsTable).toEqual({ name: "app_interaction_events", group: "app", rows: 5 });
    expect(overview.tables.some((table) => table.group === "knowledge" && table.rows > 0)).toBe(true);
    expect(overview.eventCounts[0]).toEqual({ eventType: "recipe_opened", count: 2 });
    expect(overview.mostOpenedRecipes).toEqual([{ recipeId: 43911, recipeName: "Cheesy Chicken", opens: 2, users: 1 }]);
  });

  it("pages and filters the activity log newest first", async () => {
    await recordSomeActivity();
    const all = interactionPageSchema.parse(await (await adminRequest("interactions", "?limit=2")).json());
    expect(all.total).toBe(5);
    expect(all.events.map((event) => event.eventType)).toEqual(["preference_saved", "plan_saved"]);

    const opens = interactionPageSchema.parse(
      await (await adminRequest("interactions", "?user=user&type=recipe_opened&offset=1")).json(),
    );
    expect(opens.total).toBe(2);
    expect(opens.events).toHaveLength(1);
    expect(opens.events[0]).toMatchObject({ userId: "user", recipeId: 43911, details: { rank: 1 } });
  });

  it("lists preferences and each role's saved data", async () => {
    await recordSomeActivity();
    const preferences = (await (await adminRequest("preferences")).json()) as { userId: string; value: unknown }[];
    expect(preferences).toHaveLength(1);
    expect(preferences[0]).toMatchObject({ userId: "user", value: { ingredients: ["egg"] } });

    const saved = userSavedDataSchema.array().parse(await (await adminRequest("saved-data")).json());
    expect(saved.map((data) => [data.userId, data.searches.length, data.plans.length])).toEqual([
      ["admin", 0, 1],
      ["user", 1, 0],
    ]);
  });

  it("searches recipe features and limits them to the preview sample", async () => {
    const page = recipeFeaturePageSchema.parse(
      await (await adminRequest("recipes", "?q=Casserole&preview=true&limit=5")).json(),
    );
    expect(page.total).toBeGreaterThan(0);
    expect(page.recipes.length).toBeLessThanOrEqual(5);
    for (const recipe of page.recipes) {
      expect(recipe.name.toLowerCase()).toContain("casserole");
      expect(recipe.inPreview).toBe(true);
      expect(recipe.ingredients).toHaveLength(recipe.ingredientCount);
    }
  });

  it("returns the knowledge base stored in the kb tables", async () => {
    const knowledge = knowledgeBaseSchema.parse(await (await adminRequest("knowledge-base")).json());
    expect(knowledge.wordLists.default_pantry_staples).toContain("olive oil");
    expect(knowledge.ingredientGroups.synonym.some((group) => group.includes("scallion"))).toBe(true);
  });
});
