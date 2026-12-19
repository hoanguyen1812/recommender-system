import { z } from "zod";

import type { FridgeSettings } from "@/features/fridge/fridge-settings";
import { BASE_PATH } from "@/lib/base-path";

import {
  errorBodySchema,
  PREFERENCE_SCHEMAS,
  ROLE_HEADER,
  savedIdSchema,
  USER_DATA_API_BASE,
  USER_DATA_ERROR_CODES,
} from "./api-contract";
import {
  type MealPlan,
  mealPlanSchema,
  type OpenedRecipeRequest,
  type RateRecipeRequest,
  type RecipeRating,
  recipeRatingSchema,
  type SavedSearch,
  savedSearchSchema,
  type SaveMealPlanRequest,
  type SaveSearchRequest,
  type SavingRole,
  type UpdateMealPlanRequest,
  type UserDataExport,
  userDataExportSchema,
} from "./schemas";
import { UserDataError, type UserDataErrorCode, type UserDataStore } from "./store";

const ratingListSchema = z.object({ ratings: z.array(recipeRatingSchema) });

export type FetchFunction = (url: string, init: RequestInit) => Promise<Response>;

function browserFetch(url: string, init: RequestInit): Promise<Response> {
  return fetch(url, init);
}

function isKnownCode(code: string): code is UserDataErrorCode {
  return (USER_DATA_ERROR_CODES as string[]).includes(code);
}

async function errorFrom(response: Response): Promise<UserDataError> {
  const parsed = errorBodySchema.safeParse(await response.json().catch(() => null));
  if (parsed.success && isKnownCode(parsed.data.error.code)) {
    return new UserDataError(parsed.data.error.code, parsed.data.error.message);
  }
  const message = parsed.success ? parsed.data.error.message : `The server answered ${response.status}.`;
  return new UserDataError("storage_unavailable", message);
}

function idPath(id: string): string {
  return encodeURIComponent(id);
}

export class ApiUserDataStore implements UserDataStore {
  private readonly send: FetchFunction;
  private readonly baseUrl: string;

  constructor(send: FetchFunction = browserFetch, baseUrl = BASE_PATH) {
    this.send = send;
    this.baseUrl = baseUrl;
  }

  listSearches(role: SavingRole, limit: number): Promise<SavedSearch[]> {
    return this.read(role, `/searches?limit=${limit}`, z.array(savedSearchSchema));
  }

  async saveSearch(role: SavingRole, search: SaveSearchRequest): Promise<string> {
    const saved = await this.write(role, "POST", "/searches", search, savedIdSchema);
    return saved.id;
  }

  async recordOpened(role: SavingRole, searchId: string, opened: OpenedRecipeRequest): Promise<void> {
    await this.request(role, "POST", `/searches/${idPath(searchId)}/opened`, opened);
  }

  async deleteSearch(role: SavingRole, searchId: string): Promise<void> {
    await this.request(role, "DELETE", `/searches/${idPath(searchId)}`);
  }

  listPlans(role: SavingRole): Promise<MealPlan[]> {
    return this.read(role, "/plans", z.array(mealPlanSchema));
  }

  getPlan(role: SavingRole, planId: string): Promise<MealPlan> {
    return this.read(role, `/plans/${idPath(planId)}`, mealPlanSchema);
  }

  async savePlan(role: SavingRole, plan: SaveMealPlanRequest): Promise<string> {
    const saved = await this.write(role, "POST", "/plans", plan, savedIdSchema);
    return saved.id;
  }

  async updatePlan(role: SavingRole, planId: string, changes: UpdateMealPlanRequest): Promise<void> {
    await this.request(role, "PATCH", `/plans/${idPath(planId)}`, changes);
  }

  duplicatePlanToNextWeek(role: SavingRole, planId: string): Promise<MealPlan> {
    return this.write(role, "POST", `/plans/${idPath(planId)}/duplicate`, {}, mealPlanSchema);
  }

  async deletePlan(role: SavingRole, planId: string): Promise<void> {
    await this.request(role, "DELETE", `/plans/${idPath(planId)}`);
  }

  async listRatings(role: SavingRole): Promise<RecipeRating[]> {
    const { ratings } = await this.read(role, "/ratings", ratingListSchema);
    return ratings;
  }

  rateRecipe(role: SavingRole, rating: RateRecipeRequest): Promise<RecipeRating> {
    const { recipeId, ...body } = rating;
    return this.write(role, "PUT", `/ratings/${recipeId}`, body, recipeRatingSchema);
  }

  async removeRating(role: SavingRole, recipeId: number): Promise<void> {
    await this.request(role, "DELETE", `/ratings/${recipeId}`);
  }

  exportData(role: SavingRole): Promise<UserDataExport> {
    return this.read(role, "/export", userDataExportSchema);
  }

  async clearData(role: SavingRole): Promise<void> {
    await this.request(role, "DELETE", "/data");
  }

  async getFridgePreference(role: SavingRole): Promise<FridgeSettings | null> {
    const schema = z.object({ value: PREFERENCE_SCHEMAS.fridge.nullable() });
    const { value } = await this.read(role, "/preferences/fridge", schema);
    return value;
  }

  async saveFridgePreference(role: SavingRole, settings: FridgeSettings): Promise<void> {
    await this.request(role, "PUT", "/preferences/fridge", settings);
  }

  private async read<T>(role: SavingRole, path: string, schema: z.ZodType<T>): Promise<T> {
    return this.parse(await this.request(role, "GET", path), schema);
  }

  private async write<T>(
    role: SavingRole,
    method: string,
    path: string,
    body: unknown,
    schema: z.ZodType<T>,
  ): Promise<T> {
    return this.parse(await this.request(role, method, path, body), schema);
  }

  private async parse<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
    const parsed = schema.safeParse(await response.json());
    if (!parsed.success) {
      throw new UserDataError("storage_unavailable", "The server sent saved data in an unexpected shape.");
    }
    return parsed.data;
  }

  private async request(role: SavingRole, method: string, path: string, body?: unknown): Promise<Response> {
    const headers: Record<string, string> = { [ROLE_HEADER]: role };
    if (body !== undefined) {
      headers["content-type"] = "application/json";
    }
    let response: Response;
    try {
      response = await this.send(`${this.baseUrl}${USER_DATA_API_BASE}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
        keepalive: method !== "GET",
      });
    } catch {
      throw new UserDataError("storage_unavailable", "The app's server could not be reached.");
    }
    if (!response.ok) {
      throw await errorFrom(response);
    }
    return response;
  }
}
