import type { components } from "@/lib/api/schema";

type Schemas = components["schemas"];
type WithOptional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type NutrientName = "kcal" | "protein" | "carbohydrates" | "fat";
export type Range = Schemas["RangeSchema"];
export type Constraints = WithOptional<Schemas["ConstraintsSchema"], NutrientName>;
export type Targets = Schemas["TargetsSchema"];
export type Weights = Schemas["WeightsSchema"];
export type GroupAggregation = Schemas["GroupAggregation"];
export type GroupMember = Schemas["GroupMemberSchema"];

export interface PantryRequest {
  ingredients: string[];
  k?: number;
  algorithm?: string;
  constraints?: Constraints;
}

export type FridgeRequest = WithOptional<Schemas["FridgeRequest"], "exclude" | "sort" | "count">;
export type FridgeFilters = Schemas["FridgeFilters"];

export interface IngredientResolveRequest {
  terms: string[];
}

export interface ConstraintSearchRequest {
  constraints?: Constraints;
  targets?: Targets;
  weights?: Weights;
  k?: number;
  algorithm?: string;
}

export interface WeeklyPlanRequest {
  constraints?: Constraints;
  targets?: Targets;
  weights?: Weights;
  meals?: number;
  overlapWeight?: number;
  ratingWeight?: number | null;
}

export interface GroupPlanRequest {
  members: GroupMember[];
  groupSize: number;
  constraints?: Constraints;
  dishes?: number;
  aggregation?: GroupAggregation;
  ratingWeight?: number | null;
}

export interface SimilarRequest {
  algorithm?: string;
  k?: number;
  portionGrams?: number;
  maxDurationMinutes?: number;
  maxKcal?: number;
  minProtein?: number;
  exclude?: string[];
}

export interface RecipeListRequest {
  search?: string;
  category?: string;
  sort?: Schemas["RecipeSort"];
  page?: number;
  pageSize?: number;
}
