import { describe, expect, it } from "vitest";
import type { z } from "zod";

import type { components } from "@/lib/api/schema";
import {
  type Algorithm,
  type CatalogStats,
  type ConstraintSearchResponse,
  type FridgeResponse,
  type IngredientResolution,
  catalogStatsSchema,
  constraintSearchResponseSchema,
  type GroupPlanResponse,
  type Health,
  type IngredientSuggestion,
  type PantryResponse,
  type RecipeDetail,
  type RecipePage,
  recipeDetailSchema,
  recipeSortSchema,
  type RecipeSummary,
  recipeSummarySchema,
  type SimilarResponse,
  type WeeklyPlanResponse,
  weeklyPlanResponseSchema,
} from "@/lib/api/schemas";
import { catalogStatsFixture, recipeDetailFixture, recipeSummaryFixture } from "@/test/fixtures";

type Backend = components["schemas"];
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Expect<T extends true> = T;

export type ContractChecks = [
  Expect<Same<Health, Backend["Health"]>>,
  Expect<Same<CatalogStats, Backend["CatalogStats"]>>,
  Expect<Same<IngredientSuggestion, Backend["IngredientSuggestion"]>>,
  Expect<Same<Algorithm, Backend["AlgorithmSchema"]>>,
  Expect<Same<RecipeSummary, Backend["RecipeSummary"]>>,
  Expect<Same<RecipePage, Backend["RecipePage"]>>,
  Expect<Same<RecipeDetail, Backend["RecipeDetail"]>>,
  Expect<Same<PantryResponse, Backend["PantryResponse"]>>,
  Expect<Same<SimilarResponse, Backend["SimilarResponse"]>>,
  Expect<Same<ConstraintSearchResponse, Backend["ConstraintSearchResponse"]>>,
  Expect<Same<WeeklyPlanResponse, Backend["WeeklyPlanResponse"]>>,
  Expect<Same<GroupPlanResponse, Backend["GroupPlanResponse"]>>,
  Expect<Same<z.infer<typeof recipeSortSchema>, Backend["RecipeSort"]>>,
  Expect<Same<FridgeResponse, Backend["FridgeResponse"]>>,
  Expect<Same<IngredientResolution, Backend["IngredientResolution"]>>,
];

describe("response schemas", () => {
  it("accept a recipe summary with unknown rating and duration", () => {
    const unrated = { ...recipeSummaryFixture, rating: null, durationMinutes: null };
    expect(recipeSummarySchema.parse(unrated)).toEqual(unrated);
  });

  it("accept a recipe detail and catalog stats", () => {
    expect(recipeDetailSchema.parse(recipeDetailFixture)).toEqual(recipeDetailFixture);
    expect(catalogStatsSchema.parse(catalogStatsFixture)).toEqual(catalogStatsFixture);
  });

  it("reject a recipe summary with a missing field", () => {
    const incomplete: Partial<RecipeSummary> = { ...recipeSummaryFixture };
    delete incomplete.perPortion;
    expect(recipeSummarySchema.safeParse(incomplete).success).toBe(false);
  });

  it("accept a weekly plan whose constraints leave optional limits empty", () => {
    const plan = {
      meals: [],
      shoppingList: [],
      sharedIngredientRatio: 0,
      feasibleCount: 0,
      averagePerPortion: null,
      applied: {
        values: { kcal: {}, protein: {}, carbohydrates: {}, fat: {}, categories: null },
        labels: [],
      },
      relaxations: [],
    };
    expect(weeklyPlanResponseSchema.safeParse(plan).success).toBe(true);
  });

  it("reject a constraint search item with a non-numeric score", () => {
    const response = {
      algorithm: "knowledge_based",
      feasibleCount: 1,
      applied: { values: { kcal: {}, protein: {}, carbohydrates: {}, fat: {} }, labels: [] },
      items: [{ recipe: recipeSummaryFixture, score: "high", reasons: [], breakdown: {} }],
      relaxations: [],
    };
    expect(constraintSearchResponseSchema.safeParse(response).success).toBe(false);
  });
});
