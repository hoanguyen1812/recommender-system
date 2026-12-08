import { describe, expect, it } from "vitest";

import { formatNutrient } from "@/features/recipes/recipe-detail";
import {
  effectiveSort,
  explorerSearchParams,
  explorerStateFrom,
  kcalPerHundredGrams,
  sortOptionsFor,
} from "@/features/recipes/recipe-explorer";
import { similarRequestFor } from "@/features/recipes/similar-recipes";
import { recipeDetailFixture, recipeSummaryFixture } from "@/test/fixtures";

describe("explorer URL state", () => {
  it("reads defaults for missing or invalid values", () => {
    expect(explorerStateFrom(new URLSearchParams("sort=bogus&page=-2"))).toEqual({
      search: "",
      category: null,
      sort: "relevance",
      page: 1,
    });
  });

  it("writes only non-default values and reads them back", () => {
    const state = { search: "lasagna", category: "Main", sort: "rating" as const, page: 3 };
    const query = explorerSearchParams(state);
    expect(query).toBe("q=lasagna&category=Main&sort=rating&page=3");
    expect(explorerStateFrom(new URLSearchParams(query))).toEqual(state);
    expect(explorerSearchParams({ search: "", category: null, sort: "relevance", page: 1 })).toBe("");
  });
});

describe("similarRequestFor", () => {
  it("adds the seed's time and energy as limits only when asked", () => {
    expect(similarRequestFor(recipeDetailFixture, "hybrid", false)).toEqual({ algorithm: "hybrid", k: 6 });
    expect(similarRequestFor(recipeDetailFixture, "hybrid", true)).toEqual({
      algorithm: "hybrid",
      k: 6,
      maxKcal: 420,
      maxDurationMinutes: 30,
    });
  });

  it("leaves out the time limit when the seed has no time", () => {
    const seed = { ...recipeDetailFixture, durationMinutes: null };
    expect(similarRequestFor(seed, "content_based", true)).not.toHaveProperty("maxDurationMinutes");
  });
});

describe("explorer sorting", () => {
  const state = { search: "", category: null, sort: "relevance" as const, page: 1 };

  it("sorts by rating and hides Best match when there is no search", () => {
    expect(effectiveSort(state)).toBe("rating");
    expect(sortOptionsFor("").map((option) => option.label)).not.toContain("Best match");
  });

  it("keeps Best match for a search", () => {
    expect(effectiveSort({ ...state, search: "curry" })).toBe("relevance");
    expect(sortOptionsFor("curry").map((option) => option.label)).toContain("Best match");
  });
});

describe("recipe numbers", () => {
  it("shows calories per 100 g in the list", () => {
    const recipe = {
      ...recipeSummaryFixture,
      portionGrams: 300,
      perPortion: { ...recipeSummaryFixture.perPortion, kcal: 600 },
    };
    expect(kcalPerHundredGrams(recipe)).toBe(200);
  });

  it("rounds calories to whole numbers", () => {
    expect(formatNutrient("kcal", 124.04)).toBe("124");
    expect(formatNutrient("protein", 12.34)).toBe("12.3");
  });
});
