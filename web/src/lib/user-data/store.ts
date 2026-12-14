import type {
  MealPlan,
  OpenedRecipeRequest,
  RateRecipeRequest,
  RecipeRating,
  SavedSearch,
  SaveMealPlanRequest,
  SaveSearchRequest,
  SavingRole,
  UpdateMealPlanRequest,
  UserDataExport,
} from "./schemas";

export type UserDataErrorCode = "not_found" | "plan_exists" | "validation_error" | "storage_unavailable";

export class UserDataError extends Error {
  readonly code: UserDataErrorCode;

  constructor(code: UserDataErrorCode, message: string) {
    super(message);
    this.name = "UserDataError";
    this.code = code;
  }
}

export interface UserDataStore {
  listSearches(role: SavingRole, limit: number): Promise<SavedSearch[]>;
  saveSearch(role: SavingRole, search: SaveSearchRequest): Promise<string>;
  recordOpened(role: SavingRole, searchId: string, opened: OpenedRecipeRequest): Promise<void>;
  deleteSearch(role: SavingRole, searchId: string): Promise<void>;
  listPlans(role: SavingRole): Promise<MealPlan[]>;
  getPlan(role: SavingRole, planId: string): Promise<MealPlan>;
  savePlan(role: SavingRole, plan: SaveMealPlanRequest): Promise<string>;
  updatePlan(role: SavingRole, planId: string, changes: UpdateMealPlanRequest): Promise<void>;
  duplicatePlanToNextWeek(role: SavingRole, planId: string): Promise<MealPlan>;
  deletePlan(role: SavingRole, planId: string): Promise<void>;
  listRatings(role: SavingRole): Promise<RecipeRating[]>;
  rateRecipe(role: SavingRole, rating: RateRecipeRequest): Promise<RecipeRating>;
  removeRating(role: SavingRole, recipeId: number): Promise<void>;
  exportData(role: SavingRole): Promise<UserDataExport>;
  clearData(role: SavingRole): Promise<void>;
}
