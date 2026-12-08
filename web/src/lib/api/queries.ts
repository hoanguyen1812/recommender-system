import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";

import { apiGet, apiPost, toQueryString } from "@/lib/api/client";
import type {
  ConstraintSearchRequest,
  FridgeRequest,
  GroupPlanRequest,
  PantryRequest,
  RecipeListRequest,
  SimilarRequest,
  WeeklyPlanRequest,
} from "@/lib/api/requests";
import {
  algorithmsSchema,
  catalogStatsSchema,
  constraintSearchResponseSchema,
  fridgeResponseSchema,
  groupPlanResponseSchema,
  ingredientResolutionSchema,
  ingredientSuggestionsSchema,
  pantryResponseSchema,
  recipeDetailSchema,
  recipePageSchema,
  similarResponseSchema,
  weeklyPlanResponseSchema,
} from "@/lib/api/schemas";

export const RECIPE_SEARCH_MIN_LENGTH = 2;
const PALETTE_RESULT_COUNT = 8;
const INGREDIENT_SUGGESTION_COUNT = 8;
const STATIC_DATA_STALE_MS = Number.POSITIVE_INFINITY;

export const queryKeys = {
  stats: ["stats"] as const,
  algorithms: ["algorithms"] as const,
  ingredients: (search: string) => ["ingredients", search] as const,
  recipeSearch: (search: string) => ["recipes", "search", search] as const,
  recipePage: (request: RecipeListRequest) => ["recipes", "page", request] as const,
  recipe: (id: number) => ["recipes", "detail", id] as const,
  similar: (id: number, request: SimilarRequest) => ["recipes", "similar", id, request] as const,
  pantry: (request: PantryRequest | null) => ["recommendations", "pantry", request] as const,
  fridge: (request: FridgeRequest | null) => ["recommendations", "fridge", request] as const,
  constraints: (request: ConstraintSearchRequest) => ["recommendations", "constraints", request] as const,
  weeklyPlan: (request: WeeklyPlanRequest | null) => ["plans", "weekly", request] as const,
  groupPlan: (request: GroupPlanRequest | null) => ["plans", "group", request] as const,
};

export function useCatalogStats() {
  return useQuery({
    queryKey: queryKeys.stats,
    queryFn: ({ signal }) => apiGet("/stats", catalogStatsSchema, signal),
    staleTime: STATIC_DATA_STALE_MS,
  });
}

export function useAlgorithms() {
  return useQuery({
    queryKey: queryKeys.algorithms,
    queryFn: ({ signal }) => apiGet("/algorithms", algorithmsSchema, signal),
    staleTime: STATIC_DATA_STALE_MS,
  });
}

export function useIngredientSuggestions(search: string) {
  const term = search.trim();
  return useQuery({
    queryKey: queryKeys.ingredients(term),
    queryFn: ({ signal }) =>
      apiGet(
        `/ingredients${toQueryString({ search: term, limit: INGREDIENT_SUGGESTION_COUNT })}`,
        ingredientSuggestionsSchema,
        signal,
      ),
    enabled: term.length > 0,
    placeholderData: keepPreviousData,
    staleTime: STATIC_DATA_STALE_MS,
  });
}

export function useRecipeSearch(search: string) {
  const term = search.trim();
  return useQuery({
    queryKey: queryKeys.recipeSearch(term),
    queryFn: ({ signal }) =>
      apiGet(`/recipes${toQueryString({ search: term, pageSize: PALETTE_RESULT_COUNT })}`, recipePageSchema, signal),
    enabled: term.length >= RECIPE_SEARCH_MIN_LENGTH,
    placeholderData: keepPreviousData,
  });
}

export function useRecipePage(request: RecipeListRequest) {
  return useQuery({
    queryKey: queryKeys.recipePage(request),
    queryFn: ({ signal }) => apiGet(`/recipes${toQueryString({ ...request })}`, recipePageSchema, signal),
    placeholderData: keepPreviousData,
  });
}

export function useRecipe(id: number) {
  return useQuery({
    queryKey: queryKeys.recipe(id),
    queryFn: ({ signal }) => apiGet(`/recipes/${id}`, recipeDetailSchema, signal),
  });
}

export function useSimilarRecipes(id: number, request: SimilarRequest) {
  return useQuery(similarQuery(id, request));
}

function pantryQuery(request: PantryRequest | null) {
  return {
    queryKey: queryKeys.pantry(request),
    queryFn: () => apiPost("/recommendations/pantry", request, pantryResponseSchema),
    enabled: request !== null,
    placeholderData: keepPreviousData,
  };
}

function similarQuery(id: number, request: SimilarRequest) {
  return {
    queryKey: queryKeys.similar(id, request),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      apiGet(`/recipes/${id}/similar${toQueryString({ ...request })}`, similarResponseSchema, signal),
    placeholderData: keepPreviousData,
  };
}

export function usePantryComparison(requests: PantryRequest[]) {
  return useQueries({ queries: requests.map(pantryQuery) });
}

export function useSimilarComparison(id: number, requests: SimilarRequest[]) {
  return useQueries({ queries: requests.map((request) => similarQuery(id, request)) });
}

export function useConstraintComparison(requests: ConstraintSearchRequest[]) {
  return useQueries({
    queries: requests.map((request) => ({
      queryKey: queryKeys.constraints(request),
      queryFn: () => apiPost("/recommendations/constraints", request, constraintSearchResponseSchema),
      placeholderData: keepPreviousData,
    })),
  });
}

export function usePantryRecommendations(request: PantryRequest | null) {
  return useQuery(pantryQuery(request));
}

export function useFridgeRecommendations(request: FridgeRequest | null) {
  return useQuery({
    queryKey: queryKeys.fridge(request),
    queryFn: () => apiPost("/fridge/recommendations", request, fridgeResponseSchema),
    enabled: request !== null,
    placeholderData: keepPreviousData,
  });
}

export function resolveIngredients(terms: string[]) {
  return apiPost("/ingredients/resolve", { terms }, ingredientResolutionSchema);
}

export function useWeeklyPlan(request: WeeklyPlanRequest | null) {
  return useQuery({
    queryKey: queryKeys.weeklyPlan(request),
    queryFn: () => apiPost("/plans/weekly", request, weeklyPlanResponseSchema),
    enabled: request !== null,
    placeholderData: keepPreviousData,
  });
}

export function useGroupPlan(request: GroupPlanRequest | null) {
  return useQuery({
    queryKey: queryKeys.groupPlan(request),
    queryFn: () => apiPost("/plans/group", request, groupPlanResponseSchema),
    enabled: request !== null,
    placeholderData: keepPreviousData,
  });
}
