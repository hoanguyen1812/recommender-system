import { and, asc, desc, eq, inArray, max, ne } from "drizzle-orm";

import {
  appInteractionEvents,
  appMealPlanItems,
  appMealPlans,
  appRecipeRatings,
  appSavedSearches,
  appSearchOpenedRecipes,
  appUserPreferences,
} from "@/lib/server/data/app-schema";
import type { AppDatabase } from "@/lib/server/data/app-db";
import { nameForWeek } from "@/lib/user-data/plan-names";
import {
  type MealPlan,
  type MealPlanItem,
  type OpenedRecipe,
  type OpenedRecipeRequest,
  openedRecipeRequestSchema,
  type PlannerSettingsSnapshot,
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
  type SearchFilters,
  type UpdateMealPlanRequest,
  updateMealPlanRequestSchema,
  type UserDataExport,
} from "@/lib/user-data/schemas";
import { UserDataError, type UserDataStore } from "@/lib/user-data/store";
import {
  firstFreePlanName,
  notFound,
  planExists,
  planNameKey,
  searchQueryKey,
  sortedItems,
  validated,
} from "@/lib/user-data/store-rules";
import { addDays, DAYS_IN_WEEK } from "@/lib/week";

export interface SqliteStoreOptions {
  clock?: () => Date;
  createId?: () => string;
  historyLimit?: number;
  recipeExists?: (recipeId: number) => boolean;
}

export const INTERACTION_TYPES = [
  "search_saved",
  "search_deleted",
  "recipe_opened",
  "plan_saved",
  "plan_updated",
  "plan_duplicated",
  "plan_deleted",
  "preference_saved",
  "recipe_rated",
  "rating_removed",
] as const;

export type InteractionType = (typeof INTERACTION_TYPES)[number];

export interface InteractionEvent {
  id: number;
  eventType: InteractionType;
  recipeId: number | null;
  searchId: string | null;
  planId: string | null;
  details: Record<string, unknown>;
  occurredAt: string;
}

interface NewInteraction {
  eventType: InteractionType;
  recipeId?: number;
  searchId?: string;
  planId?: string;
  details?: Record<string, unknown>;
}

type Transaction = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];
type Executor = AppDatabase | Transaction;
type SearchRow = typeof appSavedSearches.$inferSelect;
type PlanRow = typeof appMealPlans.$inferSelect;
type RatingRow = typeof appRecipeRatings.$inferSelect;
type RecencyTable =
  typeof appSavedSearches | typeof appSearchOpenedRecipes | typeof appMealPlans | typeof appRecipeRatings;

function nextRecency(executor: Executor, table: RecencyTable): number {
  const [row] = executor
    .select({ latest: max(table.recency) })
    .from(table)
    .all();
  return (row?.latest ?? 0) + 1;
}

function toRecipeRating(row: RatingRow): RecipeRating {
  return {
    recipeId: row.recipeId,
    recipeName: row.recipeName,
    stars: row.stars,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function recipeIdsOf(items: readonly MealPlanItem[]): number[] {
  return items.map((item) => item.recipeId);
}

export class SqliteUserDataStore implements UserDataStore {
  private readonly database: AppDatabase;
  private readonly clock: () => Date;
  private readonly createId: () => string;
  private readonly historyLimit: number;
  private readonly recipeExists: (recipeId: number) => boolean;

  constructor(database: AppDatabase, options: SqliteStoreOptions = {}) {
    this.database = database;
    this.clock = options.clock ?? (() => new Date());
    this.createId = options.createId ?? (() => crypto.randomUUID());
    this.historyLimit = options.historyLimit ?? SEARCH_HISTORY_LIMIT;
    this.recipeExists = options.recipeExists ?? (() => true);
  }

  async listSearches(role: SavingRole, limit: number): Promise<SavedSearch[]> {
    return this.searchesOf(this.database, role, limit);
  }

  async saveSearch(role: SavingRole, search: SaveSearchRequest): Promise<string> {
    const input = validated(saveSearchRequestSchema, search);
    const now = this.now();
    const queryKey = searchQueryKey(input);
    return this.database.transaction((transaction) => {
      const existing = transaction
        .select({ id: appSavedSearches.id })
        .from(appSavedSearches)
        .where(and(eq(appSavedSearches.userId, role), eq(appSavedSearches.queryKey, queryKey)))
        .get();
      const columns = {
        ingredientsJson: JSON.stringify(input.ingredients),
        useStaples: input.useStaples,
        staplesJson: JSON.stringify(input.staples),
        filtersJson: JSON.stringify(input.filters),
        resultCount: input.resultCount,
        updatedAt: now,
        recency: nextRecency(transaction, appSavedSearches),
      };
      const id = existing?.id ?? this.createId();
      if (existing) {
        transaction.update(appSavedSearches).set(columns).where(eq(appSavedSearches.id, id)).run();
      } else {
        transaction
          .insert(appSavedSearches)
          .values({ id, userId: role, queryKey, createdAt: now, ...columns })
          .run();
      }
      this.trimSearchHistory(transaction, role);
      this.log(transaction, role, {
        eventType: "search_saved",
        searchId: id,
        details: { ingredients: input.ingredients, filters: input.filters, resultCount: input.resultCount },
      });
      return id;
    });
  }

  async recordOpened(role: SavingRole, searchId: string, opened: OpenedRecipeRequest): Promise<void> {
    const input = validated(openedRecipeRequestSchema, opened);
    const now = this.now();
    this.database.transaction((transaction) => {
      this.requireSearch(transaction, role, searchId);
      const previous = transaction
        .select({ openCount: appSearchOpenedRecipes.openCount })
        .from(appSearchOpenedRecipes)
        .where(and(eq(appSearchOpenedRecipes.searchId, searchId), eq(appSearchOpenedRecipes.recipeId, input.recipeId)))
        .get();
      const row = {
        searchId,
        ...input,
        openCount: (previous?.openCount ?? 0) + 1,
        lastOpenedAt: now,
        recency: nextRecency(transaction, appSearchOpenedRecipes),
      };
      transaction
        .insert(appSearchOpenedRecipes)
        .values(row)
        .onConflictDoUpdate({ target: [appSearchOpenedRecipes.searchId, appSearchOpenedRecipes.recipeId], set: row })
        .run();
      this.log(transaction, role, {
        eventType: "recipe_opened",
        recipeId: input.recipeId,
        searchId,
        details: { recipeName: input.recipeName, bucket: input.bucket, rank: input.rank },
      });
    });
  }

  async deleteSearch(role: SavingRole, searchId: string): Promise<void> {
    this.database.transaction((transaction) => {
      this.requireSearch(transaction, role, searchId);
      transaction.delete(appSavedSearches).where(eq(appSavedSearches.id, searchId)).run();
      this.log(transaction, role, { eventType: "search_deleted", searchId });
    });
  }

  async listPlans(role: SavingRole): Promise<MealPlan[]> {
    return this.plansOf(this.database, role);
  }

  async getPlan(role: SavingRole, planId: string): Promise<MealPlan> {
    return this.toMealPlan(this.database, this.requirePlan(this.database, role, planId));
  }

  async savePlan(role: SavingRole, plan: SaveMealPlanRequest): Promise<string> {
    const input = validated(saveMealPlanRequestSchema, plan);
    const now = this.now();
    return this.database.transaction((transaction) => {
      const existing = this.findPlanByWeekAndName(transaction, role, input.weekStart, input.name);
      const columns = {
        name: input.name,
        nameKey: planNameKey(input.name),
        settingsJson: JSON.stringify(input.settings),
        updatedAt: now,
        recency: nextRecency(transaction, appMealPlans),
      };
      const id = existing?.id ?? this.createId();
      if (existing) {
        transaction.update(appMealPlans).set(columns).where(eq(appMealPlans.id, id)).run();
      } else {
        transaction
          .insert(appMealPlans)
          .values({ id, userId: role, weekStart: input.weekStart, createdAt: now, ...columns })
          .run();
      }
      this.replaceItems(transaction, id, input.items);
      this.log(transaction, role, {
        eventType: "plan_saved",
        planId: id,
        details: { weekStart: input.weekStart, recipeIds: recipeIdsOf(input.items) },
      });
      return id;
    });
  }

  async updatePlan(role: SavingRole, planId: string, changes: UpdateMealPlanRequest): Promise<void> {
    const input = validated(updateMealPlanRequestSchema, changes);
    const now = this.now();
    this.database.transaction((transaction) => {
      const plan = this.requirePlan(transaction, role, planId);
      const name = (input.name ?? plan.name).trim();
      const weekStart = input.weekStart ?? plan.weekStart;
      const clash = this.findPlanByWeekAndName(transaction, role, weekStart, name, planId);
      if (clash) {
        throw planExists();
      }
      transaction
        .update(appMealPlans)
        .set({ name, nameKey: planNameKey(name), weekStart, updatedAt: now })
        .where(eq(appMealPlans.id, planId))
        .run();
      if (input.items) {
        this.replaceItems(transaction, planId, input.items);
      }
      this.log(transaction, role, {
        eventType: "plan_updated",
        planId,
        details: { weekStart, recipeIds: input.items ? recipeIdsOf(input.items) : undefined },
      });
    });
  }

  async duplicatePlanToNextWeek(role: SavingRole, planId: string): Promise<MealPlan> {
    const now = this.now();
    return this.database.transaction((transaction) => {
      const plan = this.toMealPlan(transaction, this.requirePlan(transaction, role, planId));
      const weekStart = addDays(plan.weekStart, DAYS_IN_WEEK);
      const wantedName = nameForWeek(plan.name, plan.weekStart, weekStart);
      const name = firstFreePlanName(
        wantedName,
        (candidate) => this.findPlanByWeekAndName(transaction, role, weekStart, candidate) !== undefined,
      );
      const id = this.createId();
      transaction
        .insert(appMealPlans)
        .values({
          id,
          userId: role,
          name,
          nameKey: planNameKey(name),
          weekStart,
          settingsJson: JSON.stringify(plan.settings),
          createdAt: now,
          updatedAt: now,
          recency: nextRecency(transaction, appMealPlans),
        })
        .run();
      this.replaceItems(transaction, id, plan.items);
      this.log(transaction, role, {
        eventType: "plan_duplicated",
        planId: id,
        details: { fromPlanId: planId, weekStart, recipeIds: recipeIdsOf(plan.items) },
      });
      return { ...plan, id, name, weekStart, createdAt: now, updatedAt: now };
    });
  }

  async deletePlan(role: SavingRole, planId: string): Promise<void> {
    this.database.transaction((transaction) => {
      this.requirePlan(transaction, role, planId);
      transaction.delete(appMealPlans).where(eq(appMealPlans.id, planId)).run();
      this.log(transaction, role, { eventType: "plan_deleted", planId });
    });
  }

  async listRatings(role: SavingRole): Promise<RecipeRating[]> {
    return this.ratingsOf(this.database, role);
  }

  async rateRecipe(role: SavingRole, rating: RateRecipeRequest): Promise<RecipeRating> {
    const input = validated(rateRecipeRequestSchema, rating);
    if (!this.recipeExists(input.recipeId)) {
      throw new UserDataError("validation_error", `There is no recipe with the id ${input.recipeId}.`);
    }
    const now = this.now();
    return this.database.transaction((transaction) => {
      const previous = this.findRating(transaction, role, input.recipeId);
      const row: RatingRow = {
        userId: role,
        ...input,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
        recency: nextRecency(transaction, appRecipeRatings),
      };
      transaction
        .insert(appRecipeRatings)
        .values(row)
        .onConflictDoUpdate({ target: [appRecipeRatings.userId, appRecipeRatings.recipeId], set: row })
        .run();
      this.log(transaction, role, {
        eventType: "recipe_rated",
        recipeId: input.recipeId,
        details: { recipeName: input.recipeName, stars: input.stars, previousStars: previous?.stars ?? null },
      });
      return toRecipeRating(row);
    });
  }

  async removeRating(role: SavingRole, recipeId: number): Promise<void> {
    const id = validated(recipeIdSchema, recipeId);
    this.database.transaction((transaction) => {
      const previous = this.findRating(transaction, role, id);
      if (!previous) {
        throw notFound("That rating");
      }
      transaction
        .delete(appRecipeRatings)
        .where(and(eq(appRecipeRatings.userId, role), eq(appRecipeRatings.recipeId, id)))
        .run();
      this.log(transaction, role, {
        eventType: "rating_removed",
        recipeId: id,
        details: { recipeName: previous.recipeName, previousStars: previous.stars },
      });
    });
  }

  async exportData(role: SavingRole): Promise<UserDataExport> {
    return {
      exportedAt: this.now(),
      role,
      searches: this.searchesOf(this.database, role, Number.MAX_SAFE_INTEGER),
      plans: this.plansOf(this.database, role),
      ratings: this.ratingsOf(this.database, role),
    };
  }

  async clearData(role: SavingRole): Promise<void> {
    this.database.transaction((transaction) => {
      transaction.delete(appSavedSearches).where(eq(appSavedSearches.userId, role)).run();
      transaction.delete(appMealPlans).where(eq(appMealPlans.userId, role)).run();
      transaction.delete(appRecipeRatings).where(eq(appRecipeRatings.userId, role)).run();
      transaction.delete(appUserPreferences).where(eq(appUserPreferences.userId, role)).run();
      transaction.delete(appInteractionEvents).where(eq(appInteractionEvents.userId, role)).run();
    });
  }

  async getPreference(role: SavingRole, preferenceKey: string): Promise<unknown> {
    const row = this.database
      .select({ valueJson: appUserPreferences.valueJson })
      .from(appUserPreferences)
      .where(and(eq(appUserPreferences.userId, role), eq(appUserPreferences.preferenceKey, preferenceKey)))
      .get();
    return row ? JSON.parse(row.valueJson) : null;
  }

  async savePreference(role: SavingRole, preferenceKey: string, value: unknown): Promise<void> {
    const row = { userId: role, preferenceKey, valueJson: JSON.stringify(value), updatedAt: this.now() };
    this.database.transaction((transaction) => {
      transaction
        .insert(appUserPreferences)
        .values(row)
        .onConflictDoUpdate({ target: [appUserPreferences.userId, appUserPreferences.preferenceKey], set: row })
        .run();
      this.log(transaction, role, { eventType: "preference_saved", details: { preferenceKey } });
    });
  }

  async listInteractions(role: SavingRole): Promise<InteractionEvent[]> {
    const rows = this.database
      .select()
      .from(appInteractionEvents)
      .where(eq(appInteractionEvents.userId, role))
      .orderBy(asc(appInteractionEvents.id))
      .all();
    return rows.map((row) => ({
      id: row.id,
      eventType: row.eventType as InteractionType,
      recipeId: row.recipeId,
      searchId: row.searchId,
      planId: row.planId,
      details: JSON.parse(row.detailsJson) as Record<string, unknown>,
      occurredAt: row.occurredAt,
    }));
  }

  private now(): string {
    return this.clock().toISOString();
  }

  private log(executor: Executor, role: SavingRole, interaction: NewInteraction): void {
    executor
      .insert(appInteractionEvents)
      .values({
        userId: role,
        eventType: interaction.eventType,
        recipeId: interaction.recipeId ?? null,
        searchId: interaction.searchId ?? null,
        planId: interaction.planId ?? null,
        detailsJson: JSON.stringify(interaction.details ?? {}),
        occurredAt: this.now(),
      })
      .run();
  }

  private requireSearch(executor: Executor, role: SavingRole, searchId: string): void {
    const search = executor
      .select({ id: appSavedSearches.id })
      .from(appSavedSearches)
      .where(and(eq(appSavedSearches.id, searchId), eq(appSavedSearches.userId, role)))
      .get();
    if (!search) {
      throw notFound("That search");
    }
  }

  private requirePlan(executor: Executor, role: SavingRole, planId: string): PlanRow {
    const plan = executor
      .select()
      .from(appMealPlans)
      .where(and(eq(appMealPlans.id, planId), eq(appMealPlans.userId, role)))
      .get();
    if (!plan) {
      throw notFound("That plan");
    }
    return plan;
  }

  private findRating(executor: Executor, role: SavingRole, recipeId: number): RatingRow | undefined {
    return executor
      .select()
      .from(appRecipeRatings)
      .where(and(eq(appRecipeRatings.userId, role), eq(appRecipeRatings.recipeId, recipeId)))
      .get();
  }

  private ratingsOf(executor: Executor, role: SavingRole): RecipeRating[] {
    const rows = executor
      .select()
      .from(appRecipeRatings)
      .where(eq(appRecipeRatings.userId, role))
      .orderBy(desc(appRecipeRatings.updatedAt), desc(appRecipeRatings.recency))
      .all();
    return rows.map(toRecipeRating);
  }

  private findPlanByWeekAndName(
    executor: Executor,
    role: SavingRole,
    weekStart: string,
    name: string,
    excludedPlanId?: string,
  ): PlanRow | undefined {
    const conditions = [
      eq(appMealPlans.userId, role),
      eq(appMealPlans.weekStart, weekStart),
      eq(appMealPlans.nameKey, planNameKey(name)),
    ];
    if (excludedPlanId !== undefined) {
      conditions.push(ne(appMealPlans.id, excludedPlanId));
    }
    return executor
      .select()
      .from(appMealPlans)
      .where(and(...conditions))
      .get();
  }

  private trimSearchHistory(executor: Executor, role: SavingRole): void {
    const newestFirst = executor
      .select({ id: appSavedSearches.id })
      .from(appSavedSearches)
      .where(eq(appSavedSearches.userId, role))
      .orderBy(desc(appSavedSearches.updatedAt), desc(appSavedSearches.recency))
      .all();
    const surplusIds = newestFirst.slice(this.historyLimit).map((row) => row.id);
    if (surplusIds.length > 0) {
      executor.delete(appSavedSearches).where(inArray(appSavedSearches.id, surplusIds)).run();
    }
  }

  private replaceItems(executor: Executor, planId: string, items: readonly MealPlanItem[]): void {
    executor.delete(appMealPlanItems).where(eq(appMealPlanItems.planId, planId)).run();
    if (items.length > 0) {
      executor
        .insert(appMealPlanItems)
        .values(sortedItems([...items]).map((item) => ({ planId, ...item })))
        .run();
    }
  }

  private searchesOf(executor: Executor, role: SavingRole, limit: number): SavedSearch[] {
    const rows = executor
      .select()
      .from(appSavedSearches)
      .where(eq(appSavedSearches.userId, role))
      .orderBy(desc(appSavedSearches.updatedAt), desc(appSavedSearches.recency))
      .limit(limit)
      .all();
    const opened = this.openedBySearch(
      executor,
      rows.map((row) => row.id),
    );
    return rows.map((row) => this.toSavedSearch(row, opened.get(row.id) ?? []));
  }

  private openedBySearch(executor: Executor, searchIds: string[]): Map<string, OpenedRecipe[]> {
    const bySearch = new Map<string, OpenedRecipe[]>();
    if (searchIds.length === 0) {
      return bySearch;
    }
    const rows = executor
      .select()
      .from(appSearchOpenedRecipes)
      .where(inArray(appSearchOpenedRecipes.searchId, searchIds))
      .orderBy(desc(appSearchOpenedRecipes.recency))
      .all();
    for (const row of rows) {
      const recipes = bySearch.get(row.searchId) ?? [];
      recipes.push({
        recipeId: row.recipeId,
        recipeName: row.recipeName,
        bucket: row.bucket as OpenedRecipe["bucket"],
        rank: row.rank,
        openCount: row.openCount,
        lastOpenedAt: row.lastOpenedAt,
      });
      bySearch.set(row.searchId, recipes);
    }
    return bySearch;
  }

  private toSavedSearch(row: SearchRow, opened: OpenedRecipe[]): SavedSearch {
    return {
      id: row.id,
      ingredients: JSON.parse(row.ingredientsJson) as string[],
      useStaples: row.useStaples,
      staples: JSON.parse(row.staplesJson) as string[],
      filters: JSON.parse(row.filtersJson) as SearchFilters,
      resultCount: row.resultCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      opened,
    };
  }

  private plansOf(executor: Executor, role: SavingRole): MealPlan[] {
    const rows = executor
      .select()
      .from(appMealPlans)
      .where(eq(appMealPlans.userId, role))
      .orderBy(desc(appMealPlans.weekStart), desc(appMealPlans.updatedAt), desc(appMealPlans.recency))
      .all();
    return rows.map((row) => this.toMealPlan(executor, row));
  }

  private toMealPlan(executor: Executor, row: PlanRow): MealPlan {
    const items = executor
      .select({
        day: appMealPlanItems.day,
        position: appMealPlanItems.position,
        recipeId: appMealPlanItems.recipeId,
        recipeName: appMealPlanItems.recipeName,
      })
      .from(appMealPlanItems)
      .where(eq(appMealPlanItems.planId, row.id))
      .orderBy(asc(appMealPlanItems.day), asc(appMealPlanItems.position))
      .all();
    return {
      id: row.id,
      name: row.name,
      weekStart: row.weekStart,
      settings: JSON.parse(row.settingsJson) as PlannerSettingsSnapshot,
      items,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
