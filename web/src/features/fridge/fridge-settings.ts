import { z } from "zod";

import type { FridgeRequest } from "@/lib/api/requests";
import { dietSchema, type FridgePatch, fridgeSortSchema } from "@/lib/api/schemas";
import { DEFAULT_PANTRY_STAPLES } from "@/lib/ingredients/rules";
import type { SaveSearchRequest } from "@/lib/user-data/schemas";

export const FRIDGE_RESULT_COUNT = 24;
export const MAX_FRIDGE_ITEMS = 40;

export const fridgeSettingsSchema = z.object({
  ingredients: z.array(z.string()).max(MAX_FRIDGE_ITEMS),
  useStaples: z.boolean(),
  staples: z.array(z.string()).max(MAX_FRIDGE_ITEMS),
  exclude: z.array(z.string()).max(30),
  diet: dietSchema.nullable(),
  maxDurationMinutes: z.number().nullable(),
  categories: z.array(z.string()),
  maxMissing: z.number().int().min(0).max(2).nullable(),
  sort: fridgeSortSchema,
});

export type FridgeSettings = z.infer<typeof fridgeSettingsSchema>;

export const DEFAULT_FRIDGE_SETTINGS: FridgeSettings = {
  ingredients: [],
  useStaples: true,
  staples: [...DEFAULT_PANTRY_STAPLES],
  exclude: [],
  diet: null,
  maxDurationMinutes: null,
  categories: [],
  maxMissing: null,
  sort: "best",
};

export function fridgeRequestFrom(settings: FridgeSettings): FridgeRequest | null {
  if (settings.ingredients.length === 0) {
    return null;
  }
  return {
    ingredients: settings.ingredients,
    pantryStaples: settings.useStaples ? settings.staples : [],
    exclude: settings.exclude,
    filters: {
      diet: settings.diet,
      maxDurationMinutes: settings.maxDurationMinutes,
      categories: settings.categories,
    },
    maxMissing: settings.maxMissing,
    sort: settings.sort,
    count: FRIDGE_RESULT_COUNT,
  };
}

export function activeFilterCount(settings: FridgeSettings): number {
  const active = [
    settings.exclude.length > 0,
    settings.diet !== null,
    settings.maxDurationMinutes !== null,
    settings.categories.length > 0,
    settings.maxMissing !== null,
  ];
  return active.filter(Boolean).length;
}

export function withoutFilters(settings: FridgeSettings): FridgeSettings {
  return {
    ...settings,
    exclude: [],
    diet: null,
    maxDurationMinutes: null,
    categories: [],
    maxMissing: null,
  };
}

export function withExampleFridge(settings: FridgeSettings, ingredients: readonly string[]): FridgeSettings {
  return { ...withoutFilters(settings), ingredients: [...ingredients] };
}

export function withPatch(settings: FridgeSettings, patch: FridgePatch): FridgeSettings {
  return {
    ...settings,
    maxMissing: patch.maxMissing === undefined ? settings.maxMissing : patch.maxMissing,
    maxDurationMinutes: patch.maxDurationMinutes === undefined ? settings.maxDurationMinutes : patch.maxDurationMinutes,
    diet: patch.diet === undefined ? settings.diet : patch.diet,
    categories: patch.categories ?? settings.categories,
    exclude: patch.exclude ?? settings.exclude,
  };
}

export function withIngredients(current: readonly string[], additions: readonly string[]): string[] {
  const merged = [...current];
  for (const addition of additions) {
    const name = addition.trim().toLowerCase();
    if (name && !merged.includes(name) && merged.length < MAX_FRIDGE_ITEMS) {
      merged.push(name);
    }
  }
  return merged;
}

export function toggledIngredient(current: readonly string[], ingredient: string): string[] {
  if (current.includes(ingredient)) {
    return current.filter((item) => item !== ingredient);
  }
  return withIngredients(current, [ingredient]);
}

export function withSavedSearch(settings: FridgeSettings, search: SaveSearchRequest): FridgeSettings {
  return {
    ...settings,
    ingredients: [...search.ingredients],
    useStaples: search.useStaples,
    staples: [...search.staples],
    exclude: [...search.filters.exclude],
    diet: search.filters.diet,
    maxDurationMinutes: search.filters.maxDurationMinutes,
    categories: [...search.filters.categories],
    maxMissing: search.filters.maxMissing,
    sort: search.filters.sort,
  };
}
