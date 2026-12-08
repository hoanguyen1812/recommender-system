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

  it("turns an unreachable server into a storage_unavailable error", async () => {
    const api = new ApiUserDataStore(async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(api.listPlans("user")).rejects.toMatchObject({ code: "storage_unavailable" });
  });
});
