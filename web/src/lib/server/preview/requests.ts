import { z } from "zod";

import { dietSchema, fridgeSortSchema, groupAggregationSchema, recipeSortSchema } from "@/lib/api/schemas";
import { DEFAULT_PANTRY_STAPLES } from "@/lib/ingredients/rules";

const MAX_RESULTS = 50;

const ingredientTerm = z.string().trim().min(1).max(60);

const rangeInput = z.object({
  minimum: z.number().min(0).nullish(),
  maximum: z.number().min(0).nullish(),
});

export const constraintsInputSchema = z.object({
  portionGrams: z.number().min(50).max(1000).nullish(),
  maxDurationMinutes: z.number().positive().max(1440).nullish(),
  kcal: rangeInput.optional(),
  protein: rangeInput.optional(),
  carbohydrates: rangeInput.optional(),
  fat: rangeInput.optional(),
  excludedIngredients: z.array(ingredientTerm).max(30).optional(),
  categories: z.array(z.string()).nullish(),
  minServings: z.number().int().min(1).max(100).nullish(),
});

export type ConstraintsInput = z.infer<typeof constraintsInputSchema>;

const targetsSchema = z.object({
  kcal: z.number().min(0).nullish(),
  protein: z.number().min(0).nullish(),
  carbohydrates: z.number().min(0).nullish(),
  fat: z.number().min(0).nullish(),
});

export type Targets = z.infer<typeof targetsSchema>;

const weight = z.number().min(0).max(10).default(1);

const weightsSchema = z.object({
  kcal: weight,
  protein: weight,
  carbohydrates: weight,
  fat: weight,
  duration: weight,
});

export type UtilityWeights = z.infer<typeof weightsSchema>;

const DEFAULT_WEIGHTS: UtilityWeights = { kcal: 1, protein: 1, carbohydrates: 1, fat: 1, duration: 1 };

export const pantryRequestSchema = z.object({
  ingredients: z.array(ingredientTerm).min(1).max(30),
  k: z.number().int().min(1).max(MAX_RESULTS).default(10),
  algorithm: z.string().default("content_based"),
  constraints: constraintsInputSchema.optional(),
});

export const fridgeRequestSchema = z.object({
  ingredients: z.array(ingredientTerm).min(1).max(40),
  pantryStaples: z
    .array(ingredientTerm)
    .max(40)
    .default([...DEFAULT_PANTRY_STAPLES]),
  exclude: z.array(ingredientTerm).max(30).default([]),
  filters: z
    .object({
      diet: dietSchema.nullish(),
      maxDurationMinutes: z.number().min(5).max(1440).nullish(),
      categories: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    })
    .prefault({}),
  maxMissing: z.number().int().min(0).max(2).nullable().default(null),
  sort: fridgeSortSchema.default("best"),
  count: z.number().int().min(1).max(MAX_RESULTS).default(20),
});

export type FridgeRequest = z.infer<typeof fridgeRequestSchema>;

export const ingredientResolveRequestSchema = z.object({
  terms: z.array(ingredientTerm).min(1).max(40),
});

export const constraintSearchRequestSchema = z.object({
  constraints: constraintsInputSchema.optional(),
  targets: targetsSchema.default({}),
  weights: weightsSchema.default(DEFAULT_WEIGHTS),
  k: z.number().int().min(1).max(MAX_RESULTS).default(10),
  algorithm: z.string().default("knowledge_based"),
});

export const weeklyPlanRequestSchema = z.object({
  constraints: constraintsInputSchema.optional(),
  targets: targetsSchema.default({}),
  weights: weightsSchema.default(DEFAULT_WEIGHTS),
  meals: z.number().int().min(1).max(7).default(5),
  overlapWeight: z.number().min(0).max(2).default(0.3),
  ratingWeight: z.number().min(0).max(1).nullish(),
});

const groupMemberSchema = z.object({
  name: z.string().trim().min(1).max(40),
  excludedIngredients: z.array(ingredientTerm).max(20).default([]),
  likedRecipeId: z.number().int().nullish(),
  likedIngredient: z.string().trim().max(60).nullish(),
});

export type GroupMemberInput = z.infer<typeof groupMemberSchema>;

export const groupPlanRequestSchema = z.object({
  members: z.array(groupMemberSchema).min(1).max(8),
  groupSize: z.number().int().min(1).max(30),
  constraints: constraintsInputSchema.optional(),
  dishes: z.number().int().min(1).max(7).default(3),
  aggregation: groupAggregationSchema.default("least_misery"),
  ratingWeight: z.number().min(0).max(1).nullish(),
});

const queryNumber = z.coerce.number();

export const recipeListParamsSchema = z.object({
  search: z.string().max(100).default(""),
  category: z.string().optional(),
  sort: recipeSortSchema.default("relevance"),
  page: queryNumber.int().min(1).default(1),
  pageSize: queryNumber.int().min(1).max(100).default(20),
  portionGrams: queryNumber.min(50).max(1000).optional(),
});

export const similarParamsSchema = z.object({
  algorithm: z.string().default("content_based"),
  k: queryNumber.int().min(1).max(MAX_RESULTS).default(10),
  portionGrams: queryNumber.min(50).max(1000).optional(),
  maxDurationMinutes: queryNumber.positive().max(1440).optional(),
  maxKcal: queryNumber.min(0).optional(),
  minProtein: queryNumber.min(0).optional(),
  exclude: z.array(ingredientTerm).max(30).default([]),
  categories: z.array(z.string()).optional(),
});

export const portionParamsSchema = z.object({
  portionGrams: queryNumber.min(50).max(1000).optional(),
});

export const ingredientParamsSchema = z.object({
  search: z.string().max(60).default(""),
  limit: queryNumber.int().min(1).max(50).default(10),
});

export const algorithmParamsSchema = z.object({
  useCase: z.string().optional(),
});

const ARRAY_PARAMS = new Set(["exclude", "categories"]);

export function paramsToObject(params: URLSearchParams): Record<string, string | string[]> {
  const result: Record<string, string | string[]> = {};
  for (const key of new Set(params.keys())) {
    result[key] = ARRAY_PARAMS.has(key) ? params.getAll(key) : (params.get(key) ?? "");
  }
  return result;
}
