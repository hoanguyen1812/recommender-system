import { z } from "zod";

export const errorBodySchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.object({ field: z.string(), message: z.string() })).optional(),
  }),
});

export const nutritionSchema = z.object({
  kcal: z.number(),
  protein: z.number(),
  carbohydrates: z.number(),
  fat: z.number(),
});

export const useCaseSchema = z.enum(["weekly_plan", "pantry", "similar", "group", "constraints"]);
export const algorithmFamilySchema = z.enum(["baseline", "knowledge_based", "content_based", "hybrid"]);
export const recipeSortSchema = z.enum(["relevance", "rating", "name", "duration"]);
export const groupAggregationSchema = z.enum(["least_misery", "average"]);

export const healthSchema = z.object({
  status: z.literal("ok"),
  recipes: z.number(),
  algorithms: z.number(),
  evaluationAvailable: z.boolean(),
});

export const countBucketSchema = z.object({ label: z.string(), count: z.number() });

export const catalogStatsSchema = z.object({
  kpis: z.object({
    recipes: z.number(),
    ingredients: z.number(),
    ratedShare: z.number(),
    meanRating: z.number(),
    durationKnownShare: z.number(),
    medianDurationMinutes: z.number(),
    medianKcalPerHundredGrams: z.number(),
    categories: z.number(),
  }),
  categories: z.array(countBucketSchema),
  ratings: z.array(countBucketSchema),
  kcalPerHundredGrams: z.array(countBucketSchema),
  durations: z.array(countBucketSchema),
  topIngredients: z.array(countBucketSchema),
});

export const ingredientSuggestionsSchema = z.array(
  z.object({ name: z.string(), recipeCount: z.number(), alias: z.string().optional() }),
);

export const resolvedTermSchema = z.object({ input: z.string(), canonical: z.string() });

export const ingredientResolutionSchema = z.object({
  resolved: z.array(resolvedTermSchema),
  unknown: z.array(z.string()),
});

export const algorithmSchema = z.object({
  id: z.string(),
  name: z.string(),
  family: algorithmFamilySchema,
  description: z.string(),
  useCases: z.array(useCaseSchema),
});

export const algorithmsSchema = z.array(algorithmSchema);

export const recipeSummarySchema = z.object({
  id: z.number(),
  name: z.string(),
  category: z.string(),
  rating: z.number().nullable(),
  durationMinutes: z.number().nullable(),
  servings: z.number(),
  ingredientCount: z.number(),
  portionGrams: z.number(),
  perPortion: nutritionSchema,
});

export const recipePageSchema = z.object({
  items: z.array(recipeSummarySchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

export const recipeDetailSchema = recipeSummarySchema.extend({
  description: z.string(),
  directions: z.array(z.string()),
  ingredients: z.array(z.string()),
  preparationSteps: z.number(),
  url: z.string(),
  perHundredGrams: nutritionSchema,
});

const rangeSchema = z.object({
  minimum: z.number().nullish(),
  maximum: z.number().nullish(),
});

export const constraintsSchema = z.object({
  portionGrams: z.number().nullish(),
  maxDurationMinutes: z.number().nullish(),
  kcal: rangeSchema,
  protein: rangeSchema,
  carbohydrates: rangeSchema,
  fat: rangeSchema,
  excludedIngredients: z.array(z.string()).optional(),
  categories: z.array(z.string()).nullish(),
  minServings: z.number().nullish(),
});

export const appliedConstraintsSchema = z.object({
  values: constraintsSchema,
  labels: z.array(z.string()),
});

export const relaxationSchema = z.object({
  changes: z.array(z.string()),
  resultCount: z.number(),
  constraints: constraintsSchema,
});

export const shoppingItemSchema = z.object({
  ingredient: z.string(),
  recipeIds: z.array(z.number()),
});

export const recommendationItemSchema = z.object({
  recipe: recipeSummarySchema,
  score: z.number(),
  reasons: z.array(z.string()),
  breakdown: z.record(z.string(), z.number()),
});

export const pantryItemSchema = recommendationItemSchema.extend({
  matchedIngredients: z.array(z.string()),
  missingIngredients: z.array(z.string()),
});

export const pantryResponseSchema = z.object({
  algorithm: z.string(),
  resolvedIngredients: z.array(z.string()),
  unknownIngredients: z.array(z.string()),
  ignoredStaples: z.array(z.string()),
  applied: appliedConstraintsSchema,
  items: z.array(pantryItemSchema),
});

export const similarItemSchema = recommendationItemSchema.extend({
  sharedIngredients: z.array(z.string()),
});

export const similarResponseSchema = z.object({
  algorithm: z.string(),
  seed: recipeSummarySchema,
  applied: appliedConstraintsSchema,
  items: z.array(similarItemSchema),
});

export const constraintSearchResponseSchema = z.object({
  algorithm: z.string(),
  feasibleCount: z.number(),
  applied: appliedConstraintsSchema,
  items: z.array(recommendationItemSchema),
  relaxations: z.array(relaxationSchema),
});

export const plannedMealSchema = z.object({
  recipe: recipeSummarySchema,
  score: z.number(),
  utility: z.number(),
  sharedIngredients: z.array(z.string()),
  reasons: z.array(z.string()),
});

export const weeklyPlanResponseSchema = z.object({
  meals: z.array(plannedMealSchema),
  shoppingList: z.array(shoppingItemSchema),
  sharedIngredientRatio: z.number(),
  feasibleCount: z.number(),
  averagePerPortion: nutritionSchema.nullable(),
  applied: appliedConstraintsSchema,
  relaxations: z.array(relaxationSchema),
});

export const groupDishSchema = z.object({
  recipe: recipeSummarySchema,
  score: z.number(),
  memberScores: z.record(z.string(), z.number()),
  servingsScale: z.number(),
  reasons: z.array(z.string()),
});

export const groupPlanResponseSchema = z.object({
  dishes: z.array(groupDishSchema),
  combinedExclusions: z.array(z.string()),
  shoppingList: z.array(shoppingItemSchema),
  feasibleCount: z.number(),
  applied: appliedConstraintsSchema,
  relaxations: z.array(relaxationSchema),
});

export const dietSchema = z.enum(["vegetarian", "vegan"]);
export const fridgeSortSchema = z.enum(["best", "fewest_missing", "quickest", "top_rated"]);
export const fridgeBucketSchema = z.enum(["cook_now", "almost_there", "shopping_needed"]);
export const fridgeSuggestionKindSchema = z.enum(["allow_more_missing", "remove_filter", "remove_exclusion"]);

export const fridgeWeightsSchema = z.object({
  coverage: z.number(),
  fridgeShare: z.number(),
  fewMissing: z.number(),
  quality: z.number(),
});

export const fridgeItemSchema = z.object({
  recipe: recipeSummarySchema,
  bucket: fridgeBucketSchema,
  matched: z.array(z.object({ name: z.string(), via: z.string().nullable() })),
  missing: z.array(z.string()),
  staplesUsed: z.array(z.string()),
  have: z.number(),
  need: z.number(),
  matchRatio: z.number(),
  score: z.number(),
  breakdown: fridgeWeightsSchema,
  reasons: z.array(z.string()),
});

export const fridgePatchSchema = z.object({
  maxMissing: z.number().nullish(),
  maxDurationMinutes: z.number().nullish(),
  diet: dietSchema.nullish(),
  categories: z.array(z.string()).optional(),
  exclude: z.array(z.string()).optional(),
});

export const fridgeSuggestionSchema = z.object({
  kind: fridgeSuggestionKindSchema,
  label: z.string(),
  resultCount: z.number(),
  patch: fridgePatchSchema,
});

export const fridgeResponseSchema = z.object({
  fridge: z.object({
    resolved: z.array(resolvedTermSchema),
    unknown: z.array(z.string()),
    staples: z.array(z.string()),
  }),
  counts: z.object({ cookNow: z.number(), almostThere: z.number(), shoppingNeeded: z.number() }),
  buckets: z.object({
    cookNow: z.array(fridgeItemSchema),
    almostThere: z.array(fridgeItemSchema),
    shoppingNeeded: z.array(fridgeItemSchema),
  }),
  applied: appliedConstraintsSchema,
  suggestions: z.array(fridgeSuggestionSchema),
  scoring: z.object({ weights: fridgeWeightsSchema }),
});

export type ErrorBody = z.infer<typeof errorBodySchema>;
export type Health = z.infer<typeof healthSchema>;
export type CatalogStats = z.infer<typeof catalogStatsSchema>;
export type IngredientSuggestion = z.infer<typeof ingredientSuggestionsSchema>[number];
export type Algorithm = z.infer<typeof algorithmSchema>;
export type RecipeSummary = z.infer<typeof recipeSummarySchema>;
export type RecipePage = z.infer<typeof recipePageSchema>;
export type RecipeDetail = z.infer<typeof recipeDetailSchema>;
export type PantryResponse = z.infer<typeof pantryResponseSchema>;
export type SimilarResponse = z.infer<typeof similarResponseSchema>;
export type ConstraintSearchResponse = z.infer<typeof constraintSearchResponseSchema>;
export type WeeklyPlanResponse = z.infer<typeof weeklyPlanResponseSchema>;
export type GroupPlanResponse = z.infer<typeof groupPlanResponseSchema>;
export type ConstraintValues = z.infer<typeof constraintsSchema>;
export type Relaxation = z.infer<typeof relaxationSchema>;
export type ShoppingItem = z.infer<typeof shoppingItemSchema>;
export type Nutrition = z.infer<typeof nutritionSchema>;
export type RecommendationItem = z.infer<typeof recommendationItemSchema>;
export type UseCase = z.infer<typeof useCaseSchema>;
export type IngredientResolution = z.infer<typeof ingredientResolutionSchema>;
export type Diet = z.infer<typeof dietSchema>;
export type FridgeSort = z.infer<typeof fridgeSortSchema>;
export type FridgeBucket = z.infer<typeof fridgeBucketSchema>;
export type FridgeWeights = z.infer<typeof fridgeWeightsSchema>;
export type FridgeItem = z.infer<typeof fridgeItemSchema>;
export type FridgePatch = z.infer<typeof fridgePatchSchema>;
export type FridgeSuggestion = z.infer<typeof fridgeSuggestionSchema>;
export type FridgeResponse = z.infer<typeof fridgeResponseSchema>;
