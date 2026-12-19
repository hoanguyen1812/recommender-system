import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AdminOverview, InteractionPage } from "@/lib/admin/schemas";
import { ROLE_HEADER } from "@/lib/user-data/api-contract";
import { ROLE_STORAGE_KEY } from "@/lib/user-data/role-store";
import { jsonResponse } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";

import { AdminData } from "./admin-data";
import { describeDetails } from "./interaction-log";

const OVERVIEW: AdminOverview = {
  tables: [
    { name: "app_interaction_events", group: "app", rows: 3 },
    { name: "dataset_recipes", group: "dataset", rows: 58_424 },
    { name: "kb_word_lists", group: "knowledge", rows: 7 },
  ],
  importRun: null,
  eventCounts: [{ eventType: "recipe_opened", count: 3 }],
  mostOpenedRecipes: [{ recipeId: 43911, recipeName: "Cheesy Chicken", opens: 3, users: 2 }],
};

const INTERACTIONS: InteractionPage = {
  total: 1,
  events: [
    {
      id: 1,
      userId: "user",
      eventType: "recipe_opened",
      recipeId: 43911,
      searchId: "s1",
      planId: null,
      details: { recipeName: "Cheesy Chicken", bucket: "cook_now", rank: 1 },
      occurredAt: "2026-12-04T09:00:00.000Z",
    },
  ],
};

function adminApi(url: string): Response {
  if (url.includes("/admin/overview")) {
    return jsonResponse(OVERVIEW);
  }
  if (url.includes("/admin/interactions")) {
    return jsonResponse(INTERACTIONS);
  }
  return jsonResponse({ error: { code: "not_found", message: url } }, { status: 404 });
}

afterEach(() => {
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

describe("AdminData", () => {
  it("asks other roles to switch to Admin", async () => {
    window.localStorage.setItem(ROLE_STORAGE_KEY, "user");
    const user = userEvent.setup();
    renderWithProviders(<AdminData />);
    expect(screen.getByText("Only the Admin role can see this page")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Switch to Admin" }));
    expect(window.localStorage.getItem(ROLE_STORAGE_KEY)).toBe("admin");
    expect(await screen.findByRole("tab", { name: "Overview" })).toBeInTheDocument();
  });

  it("shows the overview and the activity log to Admin", async () => {
    window.localStorage.setItem(ROLE_STORAGE_KEY, "admin");
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => adminApi(String(input)));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderWithProviders(<AdminData />);

    expect(await screen.findAllByText("58,424")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Cheesy Chicken" })).toHaveAttribute("href", "/recipes/view?id=43911");
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(new Headers(init.headers).get(ROLE_HEADER)).toBe("admin");

    await user.click(screen.getByRole("tab", { name: "Activity log" }));
    const table = await screen.findByRole("table", { name: "Activity log" });
    expect(within(table).getByText("Recipe opened")).toBeInTheDocument();
    expect(within(table).getByText("bucket: cook_now · rank: 1")).toBeInTheDocument();
  });
});

describe("describeDetails", () => {
  it("flattens nested filters and skips empty values", () => {
    const details = {
      ingredients: ["chicken", "rice"],
      filters: { exclude: [], diet: null, sort: "best" },
      resultCount: 115,
    };
    expect(describeDetails(details)).toBe("ingredients: chicken, rice · sort: best · resultCount: 115");
  });
});
