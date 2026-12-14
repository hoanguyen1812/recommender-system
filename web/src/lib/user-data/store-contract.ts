import { beforeEach, describe, expect, it } from "vitest";

import type { PlannerSettingsSnapshot, RateRecipeRequest, SaveMealPlanRequest, SaveSearchRequest } from "./schemas";
import { UserDataError, type UserDataStore } from "./store";

export interface ContractStoreOptions {
  clock: () => Date;
  createId: () => string;
  historyLimit: number;
}

export type ContractStoreFactory = (options: ContractStoreOptions) => UserDataStore | Promise<UserDataStore>;

const SETTINGS: PlannerSettingsSnapshot = {
  limits: {
    portionGrams: 300,
    maxDurationMinutes: 30,
    maxKcal: 700,
    minProtein: 30,
    maxCarbohydrates: null,
    maxFat: null,
    categories: ["Main"],
    excludedIngredients: [],
  },
  kcalTarget: null,
  proteinTarget: 40,
  meals: 3,
  overlapWeight: 0.3,
};

export function searchRequest(ingredients: string[], overrides: Partial<SaveSearchRequest> = {}): SaveSearchRequest {
  return {
    ingredients,
    useStaples: true,
    staples: ["salt", "water"],
    filters: { exclude: [], diet: null, maxDurationMinutes: null, categories: [], maxMissing: null, sort: "best" },
    resultCount: 12,
    ...overrides,
  };
}

export function planRequest(name: string, weekStart = "2026-12-07"): SaveMealPlanRequest {
  return {
    name,
    weekStart,
    settings: SETTINGS,
    items: [
      { day: 1, position: 0, recipeId: 1001, recipeName: "Lentil soup" },
      { day: 0, position: 0, recipeId: 135599, recipeName: "Chicken stir fry" },
    ],
  };
}

export function testStoreOptions(): ContractStoreOptions {
  let tick = 0;
  let id = 0;
  return {
    clock: () => new Date(Date.UTC(2026, 11, 4, 9, 0, (tick += 1))),
    createId: () => `id-${(id += 1)}`,
    historyLimit: 3,
  };
}

const omelette = { recipeId: 1, recipeName: "Omelette", bucket: "cook_now" as const, rank: 2 };

export function rating(recipeId: number, stars: number): RateRecipeRequest {
  return { recipeId, recipeName: `Omelette ${recipeId}`, stars };
}

export function describeUserDataStoreContract(storeName: string, createStore: ContractStoreFactory): void {
  describe(`${storeName} follows the user-data store contract`, () => {
    let store: UserDataStore;

    beforeEach(async () => {
      store = await createStore(testStoreOptions());
    });

    describe("searches", () => {
      it("moves a repeated search to the top instead of adding a copy", async () => {
        const first = await store.saveSearch("user", searchRequest(["egg", "milk"]));
        await store.saveSearch("user", searchRequest(["rice"]));
        const again = await store.saveSearch("user", searchRequest(["milk", "egg"]));

        const listed = await store.listSearches("user", 10);
        expect(again).toBe(first);
        expect(listed.map((search) => search.ingredients)).toEqual([["milk", "egg"], ["rice"]]);
      });

      it("keeps only the newest searches", async () => {
        for (const ingredient of ["a", "b", "c", "d"]) {
          await store.saveSearch("user", searchRequest([ingredient]));
        }
        const listed = await store.listSearches("user", 10);
        expect(listed.map((search) => search.ingredients[0])).toEqual(["d", "c", "b"]);
      });

      it("counts the recipes opened from a search, latest first", async () => {
        const id = await store.saveSearch("user", searchRequest(["egg"]));
        await store.recordOpened("user", id, omelette);
        await store.recordOpened("user", id, { recipeId: 2, recipeName: "Frittata", bucket: "almost_there", rank: 5 });
        await store.recordOpened("user", id, { ...omelette, rank: 1 });

        const [search] = await store.listSearches("user", 10);
        expect(search.opened.map((recipe) => [recipe.recipeName, recipe.openCount, recipe.rank])).toEqual([
          ["Omelette", 2, 1],
          ["Frittata", 1, 5],
        ]);
      });

      it("keeps the opened recipes when the search is repeated", async () => {
        const id = await store.saveSearch("user", searchRequest(["egg"]));
        await store.recordOpened("user", id, omelette);
        await store.saveSearch("user", searchRequest(["EGG"], { resultCount: 4 }));

        const [search] = await store.listSearches("user", 10);
        expect([search.ingredients, search.resultCount, search.opened.length]).toEqual([["EGG"], 4, 1]);
      });

      it("deletes a search once and then reports it missing", async () => {
        const id = await store.saveSearch("user", searchRequest(["egg"]));
        await store.deleteSearch("user", id);
        expect(await store.listSearches("user", 10)).toEqual([]);
        await expect(store.deleteSearch("user", id)).rejects.toMatchObject({ code: "not_found" });
      });

      it("rejects invalid input with a validation error", async () => {
        await expect(store.saveSearch("user", searchRequest([]))).rejects.toMatchObject({ code: "validation_error" });
      });
    });

    describe("roles", () => {
      it("keeps each role's data apart", async () => {
        const id = await store.saveSearch("admin", searchRequest(["egg"]));
        await store.savePlan("admin", planRequest("Busy week"));

        expect(await store.listSearches("user", 10)).toEqual([]);
        expect(await store.listPlans("user")).toEqual([]);
        await expect(store.recordOpened("user", id, omelette)).rejects.toMatchObject({ code: "not_found" });
        await expect(store.deleteSearch("user", id)).rejects.toBeInstanceOf(UserDataError);
      });

      it("clears only the chosen role", async () => {
        await store.saveSearch("admin", searchRequest(["egg"]));
        await store.saveSearch("user", searchRequest(["rice"]));
        await store.clearData("admin");
        expect(await store.listSearches("admin", 10)).toEqual([]);
        expect(await store.listSearches("user", 10)).toHaveLength(1);
      });
    });

    describe("plans", () => {
      it("updates a plan saved again with the same name and week", async () => {
        const first = await store.savePlan("user", planRequest("Busy week"));
        const changed = { ...planRequest("busy week"), items: [planRequest("x").items[0]] };
        const second = await store.savePlan("user", changed);

        const plans = await store.listPlans("user");
        expect(second).toBe(first);
        expect(plans).toHaveLength(1);
        expect(plans[0].items).toHaveLength(1);
        expect(plans[0].name).toBe("busy week");
      });

      it("stores the meals in day order", async () => {
        const id = await store.savePlan("user", planRequest("Busy week"));
        expect((await store.getPlan("user", id)).items.map((item) => item.day)).toEqual([0, 1]);
      });

      it("lists plans by week, newest week first", async () => {
        await store.savePlan("user", planRequest("Early", "2026-11-30"));
        await store.savePlan("user", planRequest("Late", "2026-12-14"));
        await store.savePlan("user", planRequest("Middle", "2026-12-07"));
        expect((await store.listPlans("user")).map((plan) => plan.name)).toEqual(["Late", "Middle", "Early"]);
      });

      it("refuses to rename a plan onto another plan of the same week", async () => {
        await store.savePlan("user", planRequest("Busy week"));
        const other = await store.savePlan("user", planRequest("Quiet week"));
        await expect(store.updatePlan("user", other, { name: "Busy week" })).rejects.toMatchObject({
          code: "plan_exists",
        });
      });

      it("renames and moves a plan to another week", async () => {
        const id = await store.savePlan("user", planRequest("Busy week"));
        await store.updatePlan("user", id, { name: "  Calm week ", weekStart: "2026-12-21" });
        const plan = await store.getPlan("user", id);
        expect([plan.name, plan.weekStart, plan.items.length]).toEqual(["Calm week", "2026-12-21", 2]);
      });

      it("moves meals between days on update", async () => {
        const id = await store.savePlan("user", planRequest("Busy week"));
        await store.updatePlan("user", id, { items: [{ day: 4, position: 0, recipeId: 7, recipeName: "Pizza" }] });
        expect((await store.getPlan("user", id)).items).toEqual([
          { day: 4, position: 0, recipeId: 7, recipeName: "Pizza" },
        ]);
      });

      it("duplicates to the next week and adds (copy) when that week has the name", async () => {
        const id = await store.savePlan("user", planRequest("Busy week"));
        const first = await store.duplicatePlanToNextWeek("user", id);
        const second = await store.duplicatePlanToNextWeek("user", id);

        expect([first.weekStart, first.name]).toEqual(["2026-12-14", "Busy week"]);
        expect([second.weekStart, second.name]).toEqual(["2026-12-14", "Busy week (copy)"]);
        expect(second.items).toEqual(first.items);
        expect(await store.getPlan("user", second.id)).toEqual(second);
      });

      it("renames a default-named plan for the new week when duplicating", async () => {
        const id = await store.savePlan("user", planRequest("Week of 7 Dec"));
        const copy = await store.duplicatePlanToNextWeek("user", id);
        expect([copy.weekStart, copy.name]).toEqual(["2026-12-14", "Week of 14 Dec"]);
      });

      it("deletes a plan once and then reports it missing", async () => {
        const id = await store.savePlan("user", planRequest("Busy week"));
        await store.deletePlan("user", id);
        await expect(store.deletePlan("user", id)).rejects.toMatchObject({ code: "not_found" });
        await expect(store.getPlan("user", id)).rejects.toMatchObject({ code: "not_found" });
      });

      it("refuses a week that does not start on Monday", async () => {
        await expect(store.savePlan("user", planRequest("Busy week", "2026-12-08"))).rejects.toMatchObject({
          code: "validation_error",
        });
      });
    });

    describe("ratings", () => {
      it("lists ratings newest first", async () => {
        await store.rateRecipe("user", rating(1, 4));
        await store.rateRecipe("user", rating(2, 2));
        await store.rateRecipe("user", rating(3, 5));

        const listed = await store.listRatings("user");
        expect(listed.map((saved) => [saved.recipeId, saved.stars])).toEqual([
          [3, 5],
          [2, 2],
          [1, 4],
        ]);
      });

      it("replaces the stars of a rated recipe, keeps when it was first rated and moves it to the top", async () => {
        const first = await store.rateRecipe("user", rating(1, 2));
        await store.rateRecipe("user", rating(2, 3));
        const again = await store.rateRecipe("user", rating(1, 5));

        const listed = await store.listRatings("user");
        expect(listed.map((saved) => [saved.recipeId, saved.stars])).toEqual([
          [1, 5],
          [2, 3],
        ]);
        expect(again.createdAt).toBe(first.createdAt);
        expect(again.updatedAt > first.updatedAt).toBe(true);
        expect(listed[0]).toEqual(again);
      });

      it.each([0, 6, 3.5, -1])("accepts only whole stars from 1 to 5 (%s is refused)", async (stars) => {
        await expect(store.rateRecipe("user", rating(1, stars))).rejects.toMatchObject({ code: "validation_error" });
        expect(await store.listRatings("user")).toEqual([]);
      });

      it("removes a rating once and then reports it missing", async () => {
        await store.rateRecipe("user", rating(1, 4));
        await store.removeRating("user", 1);
        expect(await store.listRatings("user")).toEqual([]);
        await expect(store.removeRating("user", 1)).rejects.toMatchObject({ code: "not_found" });
      });

      it("keeps each role's ratings apart", async () => {
        await store.rateRecipe("admin", rating(1, 4));
        expect(await store.listRatings("user")).toEqual([]);
        await expect(store.removeRating("user", 1)).rejects.toMatchObject({ code: "not_found" });
        expect(await store.listRatings("admin")).toHaveLength(1);
      });

      it("clears the ratings with the role's data", async () => {
        await store.rateRecipe("admin", rating(1, 4));
        await store.rateRecipe("user", rating(1, 2));
        await store.clearData("admin");
        expect(await store.listRatings("admin")).toEqual([]);
        expect(await store.listRatings("user")).toHaveLength(1);
      });
    });

    describe("export", () => {
      it("exports one role's searches, plans and ratings", async () => {
        await store.saveSearch("user", searchRequest(["egg"]));
        await store.savePlan("user", planRequest("Busy week"));
        await store.rateRecipe("user", rating(1, 4));
        await store.saveSearch("admin", searchRequest(["rice"]));
        await store.rateRecipe("admin", rating(2, 1));

        const exported = await store.exportData("user");
        expect(exported.role).toBe("user");
        expect(exported.searches.map((search) => search.ingredients)).toEqual([["egg"]]);
        expect(exported.plans.map((plan) => plan.name)).toEqual(["Busy week"]);
        expect(exported.ratings.map((saved) => [saved.recipeName, saved.stars])).toEqual([["Omelette 1", 4]]);
      });
    });
  });
}
