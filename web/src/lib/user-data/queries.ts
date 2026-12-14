import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiUserDataStore } from "./api-store";
import { useSavingRole } from "./role-store";
import type {
  OpenedRecipeRequest,
  RateRecipeRequest,
  RecipeRating,
  SaveMealPlanRequest,
  SaveSearchRequest,
  SavingRole,
  UpdateMealPlanRequest,
} from "./schemas";
import { type UserDataStore } from "./store";

let apiStore: ApiUserDataStore | undefined;
let storeOverride: UserDataStore | undefined;

export function userDataApi(): ApiUserDataStore {
  apiStore ??= new ApiUserDataStore();
  return apiStore;
}

export function userDataStore(): UserDataStore {
  return storeOverride ?? userDataApi();
}

export function replaceUserDataStore(store: UserDataStore | undefined): void {
  storeOverride = store;
}

export const userDataKeys = {
  all: (role: SavingRole | null) => ["user-data", role] as const,
  searches: (role: SavingRole | null, limit: number) => ["user-data", role, "searches", limit] as const,
  plans: (role: SavingRole | null) => ["user-data", role, "plans"] as const,
  plan: (role: SavingRole | null, id: string | null) => ["user-data", role, "plan", id] as const,
  ratings: (role: SavingRole | null) => ["user-data", role, "ratings"] as const,
};

function requireRole(role: SavingRole | null): SavingRole {
  if (role === null) {
    throw new Error("Guests do not save data.");
  }
  return role;
}

export function useSavedSearches(limit: number) {
  const role = useSavingRole();
  return useQuery({
    queryKey: userDataKeys.searches(role, limit),
    queryFn: () => userDataStore().listSearches(requireRole(role), limit),
    enabled: role !== null,
    staleTime: 0,
  });
}

export function useMealPlans() {
  const role = useSavingRole();
  return useQuery({
    queryKey: userDataKeys.plans(role),
    queryFn: () => userDataStore().listPlans(requireRole(role)),
    enabled: role !== null,
    staleTime: 0,
  });
}

export function useMealPlan(id: string | null) {
  const role = useSavingRole();
  return useQuery({
    queryKey: userDataKeys.plan(role, id),
    queryFn: () => userDataStore().getPlan(requireRole(role), id ?? ""),
    enabled: role !== null && id !== null,
    staleTime: 0,
    retry: false,
  });
}

function useUserDataMutation<Input, Output>(
  run: (store: UserDataStore, role: SavingRole, input: Input) => Promise<Output>,
) {
  const role = useSavingRole();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) => run(userDataStore(), requireRole(role), input),
    onSettled: () => queryClient.invalidateQueries({ queryKey: userDataKeys.all(role) }),
  });
}

export function useSaveSearch() {
  return useUserDataMutation((store, role, search: SaveSearchRequest) => store.saveSearch(role, search));
}

export function useRecordOpened() {
  return useUserDataMutation((store, role, input: { searchId: string; opened: OpenedRecipeRequest }) =>
    store.recordOpened(role, input.searchId, input.opened),
  );
}

export function useDeleteSearch() {
  return useUserDataMutation((store, role, searchId: string) => store.deleteSearch(role, searchId));
}

export function useSavePlan() {
  return useUserDataMutation((store, role, plan: SaveMealPlanRequest) => store.savePlan(role, plan));
}

export function useUpdatePlan() {
  return useUserDataMutation((store, role, input: { planId: string; changes: UpdateMealPlanRequest }) =>
    store.updatePlan(role, input.planId, input.changes),
  );
}

export function useDuplicatePlan() {
  return useUserDataMutation((store, role, planId: string) => store.duplicatePlanToNextWeek(role, planId));
}

export function useDeletePlan() {
  return useUserDataMutation((store, role, planId: string) => store.deletePlan(role, planId));
}

export function useRatings() {
  const role = useSavingRole();
  return useQuery({
    queryKey: userDataKeys.ratings(role),
    queryFn: () => userDataStore().listRatings(requireRole(role)),
    enabled: role !== null,
    staleTime: 0,
  });
}

function withRating(ratings: readonly RecipeRating[], change: RateRecipeRequest, now: string): RecipeRating[] {
  const previous = ratings.find((rating) => rating.recipeId === change.recipeId);
  const updated = { ...change, createdAt: previous?.createdAt ?? now, updatedAt: now };
  return [updated, ...withoutRating(ratings, change.recipeId)];
}

function withoutRating(ratings: readonly RecipeRating[], recipeId: number): RecipeRating[] {
  return ratings.filter((rating) => rating.recipeId !== recipeId);
}

function useOptimisticRatingMutation<Input>(
  run: (store: UserDataStore, role: SavingRole, input: Input) => Promise<unknown>,
  applyChange: (ratings: readonly RecipeRating[], input: Input) => RecipeRating[],
) {
  const role = useSavingRole();
  const queryClient = useQueryClient();
  const key = userDataKeys.ratings(role);
  return useMutation({
    mutationFn: (input: Input) => run(userDataStore(), requireRole(role), input),
    onMutate: async (input: Input) => {
      await queryClient.cancelQueries({ queryKey: key });
      const saved = queryClient.getQueryData<RecipeRating[]>(key);
      queryClient.setQueryData<RecipeRating[]>(key, applyChange(saved ?? [], input));
      return { saved };
    },
    onError: (_error, _input, context) => {
      queryClient.setQueryData(key, context?.saved);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: userDataKeys.all(role) }),
  });
}

export function useRateRecipe() {
  return useOptimisticRatingMutation(
    (store, role, rating: RateRecipeRequest) => store.rateRecipe(role, rating),
    (ratings, rating) => withRating(ratings, rating, new Date().toISOString()),
  );
}

export function useRemoveRating() {
  return useOptimisticRatingMutation(
    (store, role, recipeId: number) => store.removeRating(role, recipeId),
    withoutRating,
  );
}

export function useClearUserData() {
  return useUserDataMutation<void, void>((store, role) => store.clearData(role));
}
