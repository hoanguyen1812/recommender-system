import { addDays, DAYS_IN_WEEK } from "@/lib/week";

import { nameForWeek } from "./plan-names";
import {
  type MealPlan,
  type OpenedRecipeRequest,
  openedRecipeRequestSchema,
  type RateRecipeRequest,
  rateRecipeRequestSchema,
  type RecipeRating,
  recipeIdSchema,
  SEARCH_HISTORY_LIMIT,
  type SavedSearch,
  type SaveMealPlanRequest,
  saveMealPlanRequestSchema,
  type SaveSearchRequest,
  saveSearchRequestSchema,
  type SavingRole,
  type StoredUserData,
  storedUserDataSchema,
  type UpdateMealPlanRequest,
  updateMealPlanRequestSchema,
  type UserDataExport,
} from "./schemas";
import { UserDataError, type UserDataStore } from "./store";
import {
  firstFreePlanName,
  newestFirst,
  notFound,
  planExists,
  plansInDisplayOrder,
  samePlanName,
  searchQueryKey,
  sortedItems,
  validated,
} from "./store-rules";

export { searchQueryKey } from "./store-rules";

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface LocalStoreOptions {
  clock?: () => Date;
  createId?: () => string;
  historyLimit?: number;
}

export const USER_DATA_KEY_PREFIX = "recipe-recommender:user-data:v1:";

const EMPTY_DATA: StoredUserData = { version: 1, searches: [], plans: [], ratings: [] };

function storageKey(role: SavingRole): string {
  return `${USER_DATA_KEY_PREFIX}${role}`;
}

export class LocalUserDataStore implements UserDataStore {
  private readonly clock: () => Date;
  private readonly createId: () => string;
  private readonly historyLimit: number;

  constructor(
    private readonly storage: KeyValueStorage,
    options: LocalStoreOptions = {},
  ) {
    this.clock = options.clock ?? (() => new Date());
    this.createId = options.createId ?? (() => crypto.randomUUID());
    this.historyLimit = options.historyLimit ?? SEARCH_HISTORY_LIMIT;
  }

  async listSearches(role: SavingRole, limit: number): Promise<SavedSearch[]> {
    return newestFirst(this.read(role).searches).slice(0, limit);
  }

  async saveSearch(role: SavingRole, search: SaveSearchRequest): Promise<string> {
    const input = validated(saveSearchRequestSchema, search);
    const data = this.read(role);
    const now = this.now();
    const key = searchQueryKey(input);
    const existing = data.searches.find((saved) => searchQueryKey(saved) === key);
    const saved: SavedSearch = existing
      ? { ...existing, ...input, updatedAt: now }
      : { id: this.createId(), ...input, createdAt: now, updatedAt: now, opened: [] };
    const others = data.searches.filter((item) => item.id !== saved.id);
    const searches = newestFirst([saved, ...others]).slice(0, this.historyLimit);
    this.write(role, { ...data, searches });
    return saved.id;
  }

  async recordOpened(role: SavingRole, searchId: string, opened: OpenedRecipeRequest): Promise<void> {
    const input = validated(openedRecipeRequestSchema, opened);
    const data = this.read(role);
    const search = data.searches.find((item) => item.id === searchId);
    if (!search) {
      throw notFound("That search");
    }
    const now = this.now();
    const previous = search.opened.find((recipe) => recipe.recipeId === input.recipeId);
    const openedRecipe = { ...input, openCount: (previous?.openCount ?? 0) + 1, lastOpenedAt: now };
    const otherRecipes = search.opened.filter((recipe) => recipe.recipeId !== input.recipeId);
    const updated = { ...search, opened: [openedRecipe, ...otherRecipes] };
    this.write(role, { ...data, searches: data.searches.map((item) => (item.id === searchId ? updated : item)) });
  }

  async deleteSearch(role: SavingRole, searchId: string): Promise<void> {
    const data = this.read(role);
    if (!data.searches.some((item) => item.id === searchId)) {
      throw notFound("That search");
    }
    this.write(role, { ...data, searches: data.searches.filter((item) => item.id !== searchId) });
  }

  async listPlans(role: SavingRole): Promise<MealPlan[]> {
    return plansInDisplayOrder(this.read(role).plans);
  }

  async getPlan(role: SavingRole, planId: string): Promise<MealPlan> {
    const plan = this.read(role).plans.find((item) => item.id === planId);
    if (!plan) {
      throw notFound("That plan");
    }
    return plan;
  }

  async savePlan(role: SavingRole, plan: SaveMealPlanRequest): Promise<string> {
    const input = validated(saveMealPlanRequestSchema, plan);
    const data = this.read(role);
    const now = this.now();
    const existing = this.findByWeekAndName(data, input.weekStart, input.name);
    const items = sortedItems(input.items);
    const saved: MealPlan = existing
      ? { ...existing, ...input, items, updatedAt: now }
      : { id: this.createId(), ...input, items, createdAt: now, updatedAt: now };
    const others = data.plans.filter((item) => item.id !== saved.id);
    this.write(role, { ...data, plans: [saved, ...others] });
    return saved.id;
  }

  async updatePlan(role: SavingRole, planId: string, changes: UpdateMealPlanRequest): Promise<void> {
    const input = validated(updateMealPlanRequestSchema, changes);
    const data = this.read(role);
    const plan = await this.getPlan(role, planId);
    const name = input.name ?? plan.name;
    const weekStart = input.weekStart ?? plan.weekStart;
    const clash = this.findByWeekAndName(data, weekStart, name);
    if (clash && clash.id !== planId) {
      throw planExists();
    }
    const updated: MealPlan = {
      ...plan,
      name: name.trim(),
      weekStart,
      items: input.items ? sortedItems(input.items) : plan.items,
      updatedAt: this.now(),
    };
    this.write(role, { ...data, plans: data.plans.map((item) => (item.id === planId ? updated : item)) });
  }

  async duplicatePlanToNextWeek(role: SavingRole, planId: string): Promise<MealPlan> {
    const data = this.read(role);
    const plan = await this.getPlan(role, planId);
    const weekStart = addDays(plan.weekStart, DAYS_IN_WEEK);
    const now = this.now();
    const copy: MealPlan = {
      ...plan,
      id: this.createId(),
      name: this.freeName(data, weekStart, nameForWeek(plan.name, plan.weekStart, weekStart)),
      weekStart,
      createdAt: now,
      updatedAt: now,
    };
    this.write(role, { ...data, plans: [copy, ...data.plans] });
    return copy;
  }

  async deletePlan(role: SavingRole, planId: string): Promise<void> {
    const data = this.read(role);
    if (!data.plans.some((item) => item.id === planId)) {
      throw notFound("That plan");
    }
    this.write(role, { ...data, plans: data.plans.filter((item) => item.id !== planId) });
  }

  async listRatings(role: SavingRole): Promise<RecipeRating[]> {
    return newestFirst(this.read(role).ratings);
  }

  async rateRecipe(role: SavingRole, rating: RateRecipeRequest): Promise<RecipeRating> {
    const input = validated(rateRecipeRequestSchema, rating);
    const data = this.read(role);
    const now = this.now();
    const previous = data.ratings.find((saved) => saved.recipeId === input.recipeId);
    const saved: RecipeRating = { ...input, createdAt: previous?.createdAt ?? now, updatedAt: now };
    const others = data.ratings.filter((item) => item.recipeId !== input.recipeId);
    this.write(role, { ...data, ratings: [saved, ...others] });
    return saved;
  }

  async removeRating(role: SavingRole, recipeId: number): Promise<void> {
    const id = validated(recipeIdSchema, recipeId);
    const data = this.read(role);
    if (!data.ratings.some((item) => item.recipeId === id)) {
      throw notFound("That rating");
    }
    this.write(role, { ...data, ratings: data.ratings.filter((item) => item.recipeId !== id) });
  }

  async exportData(role: SavingRole): Promise<UserDataExport> {
    const data = this.read(role);
    return {
      exportedAt: this.now(),
      role,
      searches: newestFirst(data.searches),
      plans: plansInDisplayOrder(data.plans),
      ratings: newestFirst(data.ratings),
    };
  }

  async clearData(role: SavingRole): Promise<void> {
    try {
      this.storage.removeItem(storageKey(role));
    } catch {
      throw new UserDataError("storage_unavailable", "This browser blocked access to saved data.");
    }
  }

  private now(): string {
    return this.clock().toISOString();
  }

  private findByWeekAndName(data: StoredUserData, weekStart: string, name: string): MealPlan | undefined {
    return data.plans.find((plan) => plan.weekStart === weekStart && samePlanName(plan.name, name));
  }

  private freeName(data: StoredUserData, weekStart: string, name: string): string {
    return firstFreePlanName(name, (candidate) => this.findByWeekAndName(data, weekStart, candidate) !== undefined);
  }

  private read(role: SavingRole): StoredUserData {
    let raw: string | null;
    try {
      raw = this.storage.getItem(storageKey(role));
    } catch {
      throw new UserDataError("storage_unavailable", "This browser blocked access to saved data.");
    }
    if (raw === null) {
      return EMPTY_DATA;
    }
    try {
      const parsed = storedUserDataSchema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : EMPTY_DATA;
    } catch {
      return EMPTY_DATA;
    }
  }

  private write(role: SavingRole, data: StoredUserData): void {
    try {
      this.storage.setItem(storageKey(role), JSON.stringify(data));
    } catch {
      throw new UserDataError(
        "storage_unavailable",
        "This browser could not save the data. It may be full or blocked.",
      );
    }
  }
}
