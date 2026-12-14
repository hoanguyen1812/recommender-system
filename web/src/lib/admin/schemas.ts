import { z } from "zod";

import { mealPlanSchema, recipeRatingSchema, savedSearchSchema, savingRoleSchema } from "@/lib/user-data/schemas";

export const ADMIN_PAGE_SIZE = 25;
export const ADMIN_MAX_PAGE_SIZE = 100;
export const TOP_RECIPES_LIMIT = 10;

export const TABLE_GROUPS = ["dataset", "app", "knowledge"] as const;
export const tableGroupSchema = z.enum(TABLE_GROUPS);

export const tableSizeSchema = z.object({
  name: z.string(),
  group: tableGroupSchema,
  rows: z.number().int(),
});

export const importRunSchema = z.object({
  finishedAt: z.string(),
  sourcePath: z.string(),
  rowsRead: z.number().int(),
  rowsImported: z.number().int(),
  rowsRejected: z.number().int(),
});

export const eventCountSchema = z.object({ eventType: z.string(), count: z.number().int() });

export const recipeOpenCountSchema = z.object({
  recipeId: z.number().int(),
  recipeName: z.string(),
  opens: z.number().int(),
  users: z.number().int(),
});

export const adminOverviewSchema = z.object({
  tables: z.array(tableSizeSchema),
  importRun: importRunSchema.nullable(),
  eventCounts: z.array(eventCountSchema),
  mostOpenedRecipes: z.array(recipeOpenCountSchema),
});

export const adminInteractionSchema = z.object({
  id: z.number().int(),
  userId: z.string(),
  eventType: z.string(),
  recipeId: z.number().int().nullable(),
  searchId: z.string().nullable(),
  planId: z.string().nullable(),
  details: z.record(z.string(), z.unknown()),
  occurredAt: z.string(),
});

export const interactionPageSchema = z.object({
  total: z.number().int(),
  events: z.array(adminInteractionSchema),
});

export const adminPreferenceSchema = z.object({
  userId: z.string(),
  preferenceKey: z.string(),
  value: z.unknown(),
  updatedAt: z.string(),
});

export const userSavedDataSchema = z.object({
  userId: savingRoleSchema,
  searches: z.array(savedSearchSchema),
  plans: z.array(mealPlanSchema),
  ratings: z.array(recipeRatingSchema),
});

export const recipeFeaturesSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  category: z.string(),
  kcal: z.number(),
  protein: z.number(),
  carbohydrates: z.number(),
  fat: z.number(),
  durationMinutes: z.number().nullable(),
  avgRating: z.number().nullable(),
  servings: z.number().int(),
  ingredientCount: z.number().int(),
  inPreview: z.boolean(),
  ingredients: z.array(z.string()),
});

export const recipeFeaturePageSchema = z.object({
  total: z.number().int(),
  recipes: z.array(recipeFeaturesSchema),
});

export const knowledgeBaseSchema = z.object({
  wordLists: z.record(z.string(), z.array(z.string())),
  wordMappings: z.record(z.string(), z.array(z.tuple([z.string(), z.string()]))),
  ingredientGroups: z.object({ synonym: z.array(z.array(z.string())), family: z.array(z.array(z.string())) }),
});

const pageParams = {
  limit: z.coerce.number().int().min(1).max(ADMIN_MAX_PAGE_SIZE).default(ADMIN_PAGE_SIZE),
  offset: z.coerce.number().int().min(0).default(0),
};

export const interactionQuerySchema = z.object({
  user: savingRoleSchema.optional(),
  type: z.string().trim().min(1).max(40).optional(),
  ...pageParams,
});

export const recipeFeatureQuerySchema = z.object({
  q: z.string().trim().max(80).default(""),
  preview: z.enum(["true", "false"]).default("false"),
  ...pageParams,
});

export type TableGroup = z.infer<typeof tableGroupSchema>;
export type TableSize = z.infer<typeof tableSizeSchema>;
export type AdminOverview = z.infer<typeof adminOverviewSchema>;
export type AdminInteraction = z.infer<typeof adminInteractionSchema>;
export type InteractionPage = z.infer<typeof interactionPageSchema>;
export type AdminPreference = z.infer<typeof adminPreferenceSchema>;
export type UserSavedData = z.infer<typeof userSavedDataSchema>;
export type RecipeFeatures = z.infer<typeof recipeFeaturesSchema>;
export type RecipeFeaturePage = z.infer<typeof recipeFeaturePageSchema>;
export type InteractionQuery = z.infer<typeof interactionQuerySchema>;
export type RecipeFeatureQuery = z.infer<typeof recipeFeatureQuerySchema>;
export type KnowledgeBase = z.infer<typeof knowledgeBaseSchema>;
