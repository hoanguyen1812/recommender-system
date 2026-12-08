import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { apiGet, toQueryString } from "@/lib/api/client";
import { ROLE_HEADER } from "@/lib/user-data/api-contract";
import { useRole } from "@/lib/user-data/role-store";

import {
  adminOverviewSchema,
  adminPreferenceSchema,
  interactionPageSchema,
  knowledgeBaseSchema,
  recipeFeaturePageSchema,
  userSavedDataSchema,
} from "./schemas";

const ADMIN_HEADERS = { [ROLE_HEADER]: "admin" };

export interface InteractionFilters {
  user: "admin" | "user" | null;
  type: string | null;
  offset: number;
}

export interface RecipeFeatureFilters {
  q: string;
  previewOnly: boolean;
  offset: number;
}

export const adminKeys = {
  all: ["admin"] as const,
  overview: ["admin", "overview"] as const,
  interactions: (filters: InteractionFilters) => ["admin", "interactions", filters] as const,
  preferences: ["admin", "preferences"] as const,
  savedData: ["admin", "saved-data"] as const,
  recipes: (filters: RecipeFeatureFilters) => ["admin", "recipes", filters] as const,
  knowledgeBase: ["admin", "knowledge-base"] as const,
};

function adminGet<T>(path: string, schema: z.ZodType<T>, signal: AbortSignal): Promise<T> {
  return apiGet(`/admin${path}`, schema, signal, ADMIN_HEADERS);
}

function useIsAdmin(): boolean {
  return useRole() === "admin";
}

export function useAdminOverview() {
  return useQuery({
    queryKey: adminKeys.overview,
    queryFn: ({ signal }) => adminGet("/overview", adminOverviewSchema, signal),
    enabled: useIsAdmin(),
    staleTime: 0,
  });
}

export function useAdminInteractions(filters: InteractionFilters) {
  const query = toQueryString({ user: filters.user, type: filters.type, offset: filters.offset });
  return useQuery({
    queryKey: adminKeys.interactions(filters),
    queryFn: ({ signal }) => adminGet(`/interactions${query}`, interactionPageSchema, signal),
    enabled: useIsAdmin(),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}

export function useAdminPreferences() {
  return useQuery({
    queryKey: adminKeys.preferences,
    queryFn: ({ signal }) => adminGet("/preferences", z.array(adminPreferenceSchema), signal),
    enabled: useIsAdmin(),
    staleTime: 0,
  });
}

export function useAdminSavedData() {
  return useQuery({
    queryKey: adminKeys.savedData,
    queryFn: ({ signal }) => adminGet("/saved-data", z.array(userSavedDataSchema), signal),
    enabled: useIsAdmin(),
    staleTime: 0,
  });
}

export function useAdminRecipeFeatures(filters: RecipeFeatureFilters) {
  const query = toQueryString({ q: filters.q, preview: filters.previewOnly, offset: filters.offset });
  return useQuery({
    queryKey: adminKeys.recipes(filters),
    queryFn: ({ signal }) => adminGet(`/recipes${query}`, recipeFeaturePageSchema, signal),
    enabled: useIsAdmin(),
    placeholderData: keepPreviousData,
  });
}

export function useAdminKnowledgeBase() {
  return useQuery({
    queryKey: adminKeys.knowledgeBase,
    queryFn: ({ signal }) => adminGet("/knowledge-base", knowledgeBaseSchema, signal),
    enabled: useIsAdmin(),
  });
}
