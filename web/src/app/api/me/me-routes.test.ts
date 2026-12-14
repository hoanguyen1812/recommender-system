// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DELETE as deleteData } from "@/app/api/me/data/route";
import { GET as getExport } from "@/app/api/me/export/route";
import { GET as getInteractions } from "@/app/api/me/interactions/route";
import { DELETE as deletePlan, GET as getPlan, PATCH as patchPlan } from "@/app/api/me/plans/[id]/route";
import { POST as postDuplicate } from "@/app/api/me/plans/[id]/duplicate/route";
import { GET as getPlans, POST as postPlan } from "@/app/api/me/plans/route";
import { GET as getPreference, PUT as putPreference } from "@/app/api/me/preferences/[key]/route";
import { DELETE as deleteRating, PUT as putRating } from "@/app/api/me/ratings/[recipeId]/route";
import { GET as getRatings } from "@/app/api/me/ratings/route";
import { POST as postOpened } from "@/app/api/me/searches/[id]/opened/route";
import { DELETE as deleteSearch } from "@/app/api/me/searches/[id]/route";
import { GET as getSearches, POST as postSearch } from "@/app/api/me/searches/route";
import { DEFAULT_FRIDGE_SETTINGS } from "@/features/fridge/fridge-settings";
import { IN_MEMORY_DATABASE, openAppDatabase } from "@/lib/server/data/app-db";
import { replaceServerUserDataStore } from "@/lib/server/user-data/server-store";
import { SqliteUserDataStore } from "@/lib/server/user-data/sqlite-store";
import { ROLE_HEADER } from "@/lib/user-data/api-contract";
import { ApiUserDataStore } from "@/lib/user-data/api-store";
import { describeUserDataStoreContract, searchRequest, testStoreOptions } from "@/lib/user-data/store-contract";

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, connection: async () => undefined };
});

type RouteHandler = (request: NextRequest, context: { params: Promise<Record<string, string>> }) => Promise<Response>;

interface Route {
  pattern: RegExp;
  methods: Record<string, RouteHandler>;
  param?: string;
}

const ROUTES: Route[] = [
  { pattern: /^\/api\/me\/searches$/, methods: { GET: getSearches, POST: postSearch } },
  { pattern: /^\/api\/me\/searches\/([^/]+)$/, methods: { DELETE: deleteSearch }, param: "id" },
  { pattern: /^\/api\/me\/searches\/([^/]+)\/opened$/, methods: { POST: postOpened }, param: "id" },
  { pattern: /^\/api\/me\/plans$/, methods: { GET: getPlans, POST: postPlan } },
  {
    pattern: /^\/api\/me\/plans\/([^/]+)$/,
    methods: { GET: getPlan, PATCH: patchPlan, DELETE: deletePlan },
    param: "id",
  },
  { pattern: /^\/api\/me\/plans\/([^/]+)\/duplicate$/, methods: { POST: postDuplicate }, param: "id" },
  { pattern: /^\/api\/me\/export$/, methods: { GET: getExport } },
  { pattern: /^\/api\/me\/data$/, methods: { DELETE: deleteData } },
  { pattern: /^\/api\/me\/interactions$/, methods: { GET: getInteractions } },
  { pattern: /^\/api\/me\/preferences\/([^/]+)$/, methods: { GET: getPreference, PUT: putPreference }, param: "key" },
  { pattern: /^\/api\/me\/ratings$/, methods: { GET: getRatings } },
  { pattern: /^\/api\/me\/ratings\/([^/]+)$/, methods: { PUT: putRating, DELETE: deleteRating }, param: "recipeId" },
] as unknown as Route[];

async function callRoute(url: string, init: RequestInit): Promise<Response> {
  const request = new NextRequest(
    new URL(url, "http://localhost"),
    init as ConstructorParameters<typeof NextRequest>[1],
  );
  for (const route of ROUTES) {
    const match = route.pattern.exec(request.nextUrl.pathname);
    const handler = match ? route.methods[request.method] : undefined;
    if (match && handler) {
      const params = route.param ? { [route.param]: decodeURIComponent(match[1]) } : {};
      return handler(request, { params: Promise.resolve(params) });
    }
  }
  return new Response(null, { status: 405 });
}

function installServerStore(): SqliteUserDataStore {
  const store = new SqliteUserDataStore(openAppDatabase(IN_MEMORY_DATABASE), testStoreOptions());
  replaceServerUserDataStore(store);
  return store;
}

afterEach(() => replaceServerUserDataStore(undefined));

describeUserDataStoreContract("ApiUserDataStore over the /api/me routes", (options) => {
  replaceServerUserDataStore(new SqliteUserDataStore(openAppDatabase(IN_MEMORY_DATABASE), options));
  return new ApiUserDataStore(callRoute);
});

function meRequest(path: string, init: RequestInit & { role?: string } = {}) {
  const headers = new Headers(init.headers);
  if (init.role) {
    headers.set(ROLE_HEADER, init.role);
  }
  return callRoute(`/api/me${path}`, { ...init, headers });
}

describe("/api/me routes", () => {
  it("refuses the guest role and requests without a role", async () => {
    installServerStore();
    for (const role of [undefined, "guest", "root"]) {
      const response = await meRequest("/searches", { role });
      expect(response.status).toBe(403);
      expect((await response.json()).error.code).toBe("guest_role");
    }
  });

  it("answers 400 for a body that is not JSON", async () => {
    installServerStore();
    const response = await meRequest("/searches", { role: "user", method: "POST", body: "{nope" });
    expect(response.status).toBe(400);
  });

  it("answers 422 with the validation message for a bad search", async () => {
    installServerStore();
    const response = await meRequest("/searches", {
      role: "user",
      method: "POST",
      body: JSON.stringify(searchRequest([])),
    });
    expect(response.status).toBe(422);
    expect((await response.json()).error.code).toBe("validation_error");
  });

  it("answers 422 for a search limit that is not a positive number", async () => {
    installServerStore();
    const response = await meRequest("/searches?limit=0", { role: "user" });
    expect(response.status).toBe(422);
  });

  it("stores the fridge preference and rejects unknown keys and bad values", async () => {
    installServerStore();
    const api = new ApiUserDataStore(callRoute);
    expect(await api.getFridgePreference("user")).toBeNull();
    await api.saveFridgePreference("user", { ...DEFAULT_FRIDGE_SETTINGS, ingredients: ["egg"] });
    expect((await api.getFridgePreference("user"))?.ingredients).toEqual(["egg"]);

    expect((await meRequest("/preferences/theme", { role: "user" })).status).toBe(404);
    const bad = await meRequest("/preferences/fridge", { role: "user", method: "PUT", body: '{"sort":"x"}' });
    expect(bad.status).toBe(422);
  });

  it("lists the interaction log for the role", async () => {
    installServerStore();
    const api = new ApiUserDataStore(callRoute);
    const id = await api.saveSearch("user", searchRequest(["egg"]));
    await api.recordOpened("user", id, { recipeId: 9, recipeName: "Omelette", bucket: "cook_now", rank: 1 });

    const response = await meRequest("/interactions", { role: "user" });
    const events = (await response.json()) as { eventType: string; recipeId: number | null }[];
    expect(events.map((event) => [event.eventType, event.recipeId])).toEqual([
      ["search_saved", null],
      ["recipe_opened", 9],
    ]);
  });

  describe("ratings", () => {
    const fourStars = JSON.stringify({ recipeName: "Omelette", stars: 4 });

    it("saves, lists and removes a rating with 200, 200 and 204", async () => {
      installServerStore();
      const saved = await meRequest("/ratings/9", { role: "user", method: "PUT", body: fourStars });
      expect(saved.status).toBe(200);
      expect(await saved.json()).toMatchObject({ recipeId: 9, recipeName: "Omelette", stars: 4 });

      const listed = await meRequest("/ratings", { role: "user" });
      expect(listed.status).toBe(200);
      expect((await listed.json()).ratings).toHaveLength(1);

      expect((await meRequest("/ratings/9", { role: "user", method: "DELETE" })).status).toBe(204);
    });

    it("refuses the guest role with 403", async () => {
      installServerStore();
      for (const method of ["GET", "PUT", "DELETE"]) {
        const path = method === "GET" ? "/ratings" : "/ratings/9";
        const response = await meRequest(path, {
          role: "guest",
          method,
          body: method === "PUT" ? fourStars : undefined,
        });
        expect(response.status).toBe(403);
      }
    });

    it("answers 404 when the rating to remove does not exist", async () => {
      installServerStore();
      const response = await meRequest("/ratings/9", { role: "user", method: "DELETE" });
      expect(response.status).toBe(404);
      expect((await response.json()).error.code).toBe("not_found");
    });

    it.each(["abc", "1.5", "-3", "9999999999"])("answers 422 for the recipe id %s", async (recipeId) => {
      installServerStore();
      const put = await meRequest(`/ratings/${recipeId}`, { role: "user", method: "PUT", body: fourStars });
      const remove = await meRequest(`/ratings/${recipeId}`, { role: "user", method: "DELETE" });
      expect([put.status, remove.status]).toEqual([422, 422]);
    });

    it.each([0, 6, 2.5, "4", null])("answers 422 for the stars %s", async (stars) => {
      installServerStore();
      const body = JSON.stringify({ recipeName: "Omelette", stars });
      const response = await meRequest("/ratings/9", { role: "user", method: "PUT", body });
      expect(response.status).toBe(422);
      expect((await response.json()).error.code).toBe("validation_error");
    });

    it("answers 422 for a recipe that is not in the data set", async () => {
      replaceServerUserDataStore(
        new SqliteUserDataStore(openAppDatabase(IN_MEMORY_DATABASE), {
          ...testStoreOptions(),
          recipeExists: (recipeId) => recipeId === 9,
        }),
      );
      const known = await meRequest("/ratings/9", { role: "user", method: "PUT", body: fourStars });
      const unknown = await meRequest("/ratings/10", { role: "user", method: "PUT", body: fourStars });
      expect([known.status, unknown.status]).toEqual([200, 422]);
    });
  });

  it("turns an unreachable server into a storage_unavailable error", async () => {
    const api = new ApiUserDataStore(async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(api.listPlans("user")).rejects.toMatchObject({ code: "storage_unavailable" });
  });
});
