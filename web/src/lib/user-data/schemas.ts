import { z } from "zod";

import { dietSchema, fridgeBucketSchema, fridgeSortSchema } from "@/lib/api/schemas";
import { DAYS_IN_WEEK, isMonday } from "@/lib/week";

export const PLAN_NAME_MAX = 60;
export const MAX_PLAN_ITEMS = 21;
export const SEARCH_HISTORY_LIMIT = 50;
export const MIN_STARS = 1;
export const MAX_STARS = 5;

const ingredientName = z.string().trim().min(1).max(60);
const isoTimestamp = z.string();

export const weekStartSchema = z.string().refine(isMonday, { message: "must be a Monday in YYYY-MM-DD form" });

export const ROLES = ["admin", "user", "guest"] as const;
export const SAVING_ROLES = ["admin", "user"] as const;
export const roleSchema = z.enum(ROLES);
export const savingRoleSchema = z.enum(SAVING_ROLES);

export const searchFiltersSchema = z.object({
  exclude: z.array(ingredientName).max(30),
  diet: dietSchema.nullable(),
  maxDurationMinutes: z.number().min(5).max(1440).nullable(),
  categories: z.array(z.string().trim().min(1).max(40)).max(20),
  maxMissing: z.number().int().min(0).max(2).nullable(),
  sort: fridgeSortSchema,
});

export const saveSearchRequestSchema = z.object({
  ingredients: z.array(ingredientName).min(1).max(40),
  useStaples: z.boolean(),
  staples: z.array(ingredientName).max(40),
  filters: searchFiltersSchema,
  resultCount: z.number().int().min(0).max(100_000),
});

export const openedRecipeRequestSchema = z.object({
  recipeId: z.number().int().min(0),
  recipeName: z.string().trim().min(1).max(200),
  bucket: fridgeBucketSchema,
  rank: z.number().int().min(1).max(500),
});

export const openedRecipeSchema = openedRecipeRequestSchema.extend({
  openCount: z.number().int(),
  lastOpenedAt: isoTimestamp,
});

export const savedSearchSchema = saveSearchRequestSchema.extend({
  id: z.string(),
  createdAt: isoTimestamp,
  updatedAt: isoTimestamp,
  opened: z.array(openedRecipeSchema),
});

export const limitsSnapshotSchema = z.object({
  portionGrams: z.number().min(50).max(2000),
  maxDurationMinutes: z.number().min(0).max(1440).nullable(),
  maxKcal: z.number().min(0).max(5000).nullable(),
  minProtein: z.number().min(0).max(500).nullable(),
  maxCarbohydrates: z.number().min(0).max(1000).nullable(),
  maxFat: z.number().min(0).max(1000).nullable(),
  categories: z.array(z.string().trim().min(1).max(40)).max(20),
  excludedIngredients: z.array(ingredientName).max(30),
});

export const plannerSettingsSnapshotSchema = z.object({
  limits: limitsSnapshotSchema,
  kcalTarget: z.number().min(0).max(5000).nullable(),
  proteinTarget: z.number().min(0).max(500).nullable(),
  meals: z.number().int().min(1).max(DAYS_IN_WEEK),
  overlapWeight: z.number().min(0).max(2),
});

export const mealPlanItemSchema = z.object({
  day: z
    .number()
    .int()
    .min(0)
    .max(DAYS_IN_WEEK - 1),
  position: z.number().int().min(0).max(MAX_PLAN_ITEMS),
  recipeId: z.number().int().min(0),
  recipeName: z.string().trim().min(1).max(200),
});

const planNameSchema = z.string().trim().min(1).max(PLAN_NAME_MAX);

function hasUniqueSlots(items: readonly MealPlanItem[]): boolean {
  const slots = new Set(items.map((item) => `${item.day}:${item.position}`));
  return slots.size === items.length;
}

const planItemsSchema = z
  .array(mealPlanItemSchema)
  .max(MAX_PLAN_ITEMS)
  .refine(hasUniqueSlots, { message: "two meals share the same day and position" });

export const saveMealPlanRequestSchema = z.object({
  name: planNameSchema,
  weekStart: weekStartSchema,
  settings: plannerSettingsSnapshotSchema,
  items: planItemsSchema.min(1),
});

export const updateMealPlanRequestSchema = z
  .object({
    name: planNameSchema.optional(),
    weekStart: weekStartSchema.optional(),
    items: planItemsSchema.optional(),
  })
  .refine((update) => Object.values(update).some((value) => value !== undefined), {
    message: "send at least one of name, weekStart or items",
  });

export const mealPlanSchema = z.object({
  id: z.string(),
  name: z.string(),
  weekStart: z.string(),
  settings: plannerSettingsSnapshotSchema,
  items: z.array(mealPlanItemSchema),
  createdAt: isoTimestamp,
  updatedAt: isoTimestamp,
});

export const recipeIdSchema = z.number().int().min(0);
export const starsSchema = z.number().int().min(MIN_STARS).max(MAX_STARS);

export const rateRecipeRequestSchema = z.object({
  recipeId: recipeIdSchema,
  recipeName: z.string().trim().min(1).max(200),
  stars: starsSchema,
});

export const ratingBodySchema = rateRecipeRequestSchema.omit({ recipeId: true });

export const recipeRatingSchema = rateRecipeRequestSchema.extend({
  createdAt: isoTimestamp,
  updatedAt: isoTimestamp,
});

export const storedUserDataSchema = z.object({
  version: z.literal(1),
  searches: z.array(savedSearchSchema),
  plans: z.array(mealPlanSchema),
  ratings: z.array(recipeRatingSchema).default([]),
});

export const userDataExportSchema = z.object({
  exportedAt: isoTimestamp,
  role: savingRoleSchema,
  searches: z.array(savedSearchSchema),
  plans: z.array(mealPlanSchema),
  ratings: z.array(recipeRatingSchema),
});

export type Role = z.infer<typeof roleSchema>;
export type SavingRole = z.infer<typeof savingRoleSchema>;
export type SearchFilters = z.infer<typeof searchFiltersSchema>;
export type SaveSearchRequest = z.infer<typeof saveSearchRequestSchema>;
export type OpenedRecipeRequest = z.infer<typeof openedRecipeRequestSchema>;
export type OpenedRecipe = z.infer<typeof openedRecipeSchema>;
export type SavedSearch = z.infer<typeof savedSearchSchema>;
export type PlannerSettingsSnapshot = z.infer<typeof plannerSettingsSnapshotSchema>;
export type MealPlanItem = z.infer<typeof mealPlanItemSchema>;
export type SaveMealPlanRequest = z.infer<typeof saveMealPlanRequestSchema>;
export type UpdateMealPlanRequest = z.infer<typeof updateMealPlanRequestSchema>;
export type MealPlan = z.infer<typeof mealPlanSchema>;
export type RateRecipeRequest = z.infer<typeof rateRecipeRequestSchema>;
export type RecipeRating = z.infer<typeof recipeRatingSchema>;
export type StoredUserData = z.infer<typeof storedUserDataSchema>;
export type UserDataExport = z.infer<typeof userDataExportSchema>;
