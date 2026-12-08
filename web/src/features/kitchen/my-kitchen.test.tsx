import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { shortIngredientList } from "@/features/fridge/recent-search-chips";
import { LocalUserDataStore } from "@/lib/user-data/local-store";
import { ROLE_STORAGE_KEY } from "@/lib/user-data/role-store";
import type { PlannerSettingsSnapshot, SavedSearch } from "@/lib/user-data/schemas";
import { renderWithProviders } from "@/test/render";

import { daysWithMeals } from "./meal-plan-list";
import { MyKitchen } from "./my-kitchen";
import { itemsFromDraft } from "./plan-editor";
import { filterLabels } from "./saved-search-list";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

afterEach(() => window.localStorage.clear());

const SETTINGS: PlannerSettingsSnapshot = {
  limits: {
    portionGrams: 300,
    maxDurationMinutes: null,
    maxKcal: null,
    minProtein: null,
    maxCarbohydrates: null,
    maxFat: null,
    categories: ["Main"],
    excludedIngredients: [],
  },
  kcalTarget: null,
  proteinTarget: null,
  meals: 2,
  overlapWeight: 0.3,
};

async function seedUserData() {
  window.localStorage.setItem(ROLE_STORAGE_KEY, "user");
  const store = new LocalUserDataStore(window.localStorage);
  const searchId = await store.saveSearch("user", {
    ingredients: ["chicken", "rice"],
    useStaples: true,
    staples: ["salt"],
    filters: { exclude: ["peanut"], diet: null, maxDurationMinutes: 30, categories: [], maxMissing: 0, sort: "best" },
    resultCount: 7,
  });
  await store.recordOpened("user", searchId, {
    recipeId: 5,
    recipeName: "Chicken fried rice",
    bucket: "cook_now",
    rank: 1,
  });
  await store.savePlan("user", {
    name: "Busy week",
    weekStart: "2026-12-07",
    settings: SETTINGS,
    items: [
      { day: 0, position: 0, recipeId: 5, recipeName: "Chicken fried rice" },
      { day: 2, position: 0, recipeId: 6, recipeName: "Lentil soup" },
    ],
  });
}

describe("MyKitchen", () => {
  it("asks a guest to switch role and then shows empty lists", async () => {
    const user = userEvent.setup();
    renderWithProviders(<MyKitchen />);

    expect(screen.getByText("Guests don't save anything")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Switch to User" }));

    expect(window.localStorage.getItem(ROLE_STORAGE_KEY)).toBe("user");
    expect(await screen.findByText("No searches yet — try Cook from your fridge")).toBeInTheDocument();
    expect(screen.getByText("No plans yet — try Plan your week")).toBeInTheDocument();
  });

  it("lists the role's searches and plans", async () => {
    await seedUserData();
    renderWithProviders(<MyKitchen />);

    expect(await screen.findByText("chicken, rice")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Chicken fried rice" })).toHaveLength(2);
    expect(screen.getByText("Busy week")).toBeInTheDocument();
    expect(screen.getByText("Wednesday")).toBeInTheDocument();
  });

  it("deletes a search", async () => {
    await seedUserData();
    const user = userEvent.setup();
    renderWithProviders(<MyKitchen />);

    await user.click(await screen.findByRole("button", { name: "Delete the search with chicken, rice" }));
    expect(await screen.findByText("No searches yet — try Cook from your fridge")).toBeInTheDocument();
  });

  it("fills the fridge and opens it on Search again", async () => {
    await seedUserData();
    const user = userEvent.setup();
    renderWithProviders(<MyKitchen />);

    await user.click(await screen.findByRole("button", { name: "Search again with chicken, rice" }));
    const fridge = JSON.parse(window.localStorage.getItem("recipe-recommender:fridge:v1") ?? "{}");
    expect(fridge.ingredients).toEqual(["chicken", "rice"]);
    expect(fridge.exclude).toEqual(["peanut"]);
    expect(push).toHaveBeenCalledWith("/pantry");
  });

  it("deletes all saved data for the role after confirming", async () => {
    await seedUserData();
    const user = userEvent.setup();
    renderWithProviders(<MyKitchen />);

    await user.click(await screen.findByRole("button", { name: "Delete saved data" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete saved data" }));

    await waitFor(() => expect(screen.getByText("No plans yet — try Plan your week")).toBeInTheDocument());
    expect(window.localStorage.getItem("recipe-recommender:user-data:v1:user")).toBeNull();
  });
});

describe("kitchen helpers", () => {
  it("describes a saved search's filters in words", () => {
    const search = {
      useStaples: false,
      filters: { exclude: ["nuts"], diet: "vegan", maxDurationMinutes: 20, categories: ["Soup & Stew"], maxMissing: 1 },
    } as SavedSearch;
    expect(filterLabels(search)).toEqual([
      "Pantry staples not counted",
      "Vegan",
      "Up to 20 min",
      "Up to 1 missing",
      "Soup & Stew",
      "Avoiding nuts",
    ]);
  });

  it("numbers meals that share a day", () => {
    const items = itemsFromDraft([
      { key: "a", day: 3, recipeId: 1, recipeName: "A" },
      { key: "b", day: 0, recipeId: 2, recipeName: "B" },
      { key: "c", day: 3, recipeId: 3, recipeName: "C" },
    ]);
    expect(items.map((item) => [item.day, item.position, item.recipeId])).toEqual([
      [0, 0, 2],
      [3, 0, 1],
      [3, 1, 3],
    ]);
  });

  it("groups a plan by the days that have meals", () => {
    const plan = {
      items: [
        { day: 4, position: 0, recipeId: 1, recipeName: "A" },
        { day: 4, position: 1, recipeId: 2, recipeName: "B" },
      ],
    } as Parameters<typeof daysWithMeals>[0];
    expect(daysWithMeals(plan).map((day) => [day.day, day.items.length])).toEqual([[4, 2]]);
  });

  it("shortens long ingredient lists on the chips", () => {
    expect(shortIngredientList(["egg", "milk"])).toBe("egg, milk");
    expect(shortIngredientList(["a", "b", "c", "d", "e"])).toBe("a, b, c +2");
  });
});
