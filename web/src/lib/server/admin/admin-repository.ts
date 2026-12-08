import { and, asc, count, countDistinct, desc, eq, exists, inArray, sql, type SQL } from "drizzle-orm";

import type {
  AdminInteraction,
  AdminOverview,
  AdminPreference,
  InteractionPage,
  InteractionQuery,
  RecipeFeaturePage,
  RecipeFeatureQuery,
  TableGroup,
  TableSize,
} from "@/lib/admin/schemas";
import { TOP_RECIPES_LIMIT } from "@/lib/admin/schemas";
import type { AppDatabase } from "@/lib/server/data/app-db";
import { appInteractionEvents, appUserPreferences } from "@/lib/server/data/app-schema";
import type { DatasetDatabase } from "@/lib/server/data/db";
import {
  datasetImportRuns,
  datasetIngredients,
  datasetPreviewSample,
  datasetRecipeIngredients,
  datasetRecipes,
} from "@/lib/server/data/schema";

const TABLE_GROUP_PREFIXES: [string, TableGroup][] = [
  ["dataset_", "dataset"],
  ["app_", "app"],
  ["kb_", "knowledge"],
];

const RECIPE_OPENED = "recipe_opened";

function groupOf(table: string): TableGroup | null {
  const match = TABLE_GROUP_PREFIXES.find(([prefix]) => table.startsWith(prefix));
  return match ? match[1] : null;
}

function parseDetails(detailsJson: string): Record<string, unknown> {
  return JSON.parse(detailsJson) as Record<string, unknown>;
}

export class AdminRepository {
  private readonly app: AppDatabase;
  private readonly dataset: DatasetDatabase | null;

  constructor(app: AppDatabase, dataset: DatasetDatabase | null) {
    this.app = app;
    this.dataset = dataset;
  }

  overview(): AdminOverview {
    return {
      tables: this.tableSizes(),
      importRun: this.latestImportRun(),
      eventCounts: this.eventCounts(),
      mostOpenedRecipes: this.mostOpenedRecipes(),
    };
  }

  interactions(query: InteractionQuery): InteractionPage {
    const conditions: SQL[] = [];
    if (query.user) {
      conditions.push(eq(appInteractionEvents.userId, query.user));
    }
    if (query.type) {
      conditions.push(eq(appInteractionEvents.eventType, query.type));
    }
    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const [{ total }] = this.app.select({ total: count() }).from(appInteractionEvents).where(where).all();
    const rows = this.app
      .select()
      .from(appInteractionEvents)
      .where(where)
      .orderBy(desc(appInteractionEvents.id))
      .limit(query.limit)
      .offset(query.offset)
      .all();
    const events: AdminInteraction[] = rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      eventType: row.eventType,
      recipeId: row.recipeId,
      searchId: row.searchId,
      planId: row.planId,
      details: parseDetails(row.detailsJson),
      occurredAt: row.occurredAt,
    }));
    return { total, events };
  }

  preferences(): AdminPreference[] {
    const rows = this.app
      .select()
      .from(appUserPreferences)
      .orderBy(asc(appUserPreferences.userId), asc(appUserPreferences.preferenceKey))
      .all();
    return rows.map((row) => ({
      userId: row.userId,
      preferenceKey: row.preferenceKey,
      value: JSON.parse(row.valueJson) as unknown,
      updatedAt: row.updatedAt,
    }));
  }

  recipeFeatures(dataset: DatasetDatabase, query: RecipeFeatureQuery): RecipeFeaturePage {
    const inPreview = exists(
      dataset
        .select({ one: sql`1` })
        .from(datasetPreviewSample)
        .where(eq(datasetPreviewSample.recipeId, datasetRecipes.id)),
    );
    const conditions: SQL[] = [];
    if (query.q !== "") {
      conditions.push(sql`instr(${datasetRecipes.nameLower}, ${query.q.toLowerCase()}) > 0`);
    }
    if (query.preview === "true") {
      conditions.push(inPreview);
    }
    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const [{ total }] = dataset.select({ total: count() }).from(datasetRecipes).where(where).all();
    const rows = dataset
      .select({
        id: datasetRecipes.id,
        name: datasetRecipes.name,
        category: datasetRecipes.category,
        kcal: datasetRecipes.kcal,
        protein: datasetRecipes.protein,
        carbohydrates: datasetRecipes.carbohydrates,
        fat: datasetRecipes.fat,
        durationMinutes: datasetRecipes.durationMinutes,
        avgRating: datasetRecipes.avgRating,
        servings: datasetRecipes.servings,
        ingredientCount: datasetRecipes.ingredientCount,
        inPreview: sql<number>`${inPreview}`,
      })
      .from(datasetRecipes)
      .where(where)
      .orderBy(asc(datasetRecipes.id))
      .limit(query.limit)
      .offset(query.offset)
      .all();
    const ingredients = this.ingredientsOf(
      dataset,
      rows.map((row) => row.id),
    );
    const recipes = rows.map((row) => ({
      ...row,
      inPreview: row.inPreview === 1,
      ingredients: ingredients.get(row.id) ?? [],
    }));
    return { total, recipes };
  }

  private ingredientsOf(dataset: DatasetDatabase, recipeIds: number[]): Map<number, string[]> {
    const byRecipe = new Map<number, string[]>();
    if (recipeIds.length === 0) {
      return byRecipe;
    }
    const rows = dataset
      .select({ recipeId: datasetRecipeIngredients.recipeId, name: datasetIngredients.name })
      .from(datasetRecipeIngredients)
      .innerJoin(datasetIngredients, eq(datasetIngredients.id, datasetRecipeIngredients.ingredientId))
      .where(inArray(datasetRecipeIngredients.recipeId, recipeIds))
      .orderBy(asc(datasetRecipeIngredients.recipeId), asc(datasetRecipeIngredients.position))
      .all();
    for (const row of rows) {
      const names = byRecipe.get(row.recipeId) ?? [];
      names.push(row.name);
      byRecipe.set(row.recipeId, names);
    }
    return byRecipe;
  }

  private tableSizes(): TableSize[] {
    const client = this.app.$client;
    const names = client
      .prepare("select name from sqlite_master where type = 'table' order by name")
      .pluck()
      .all() as string[];
    const sizes: TableSize[] = [];
    for (const name of names) {
      const group = groupOf(name);
      if (group) {
        const rows = client.prepare(`select count(*) from "${name}"`).pluck().get() as number;
        sizes.push({ name, group, rows });
      }
    }
    return sizes;
  }

  private latestImportRun(): AdminOverview["importRun"] {
    if (!this.dataset) {
      return null;
    }
    const run = this.dataset
      .select({
        finishedAt: datasetImportRuns.finishedAt,
        sourcePath: datasetImportRuns.sourcePath,
        rowsRead: datasetImportRuns.rowsRead,
        rowsImported: datasetImportRuns.rowsImported,
        rowsRejected: datasetImportRuns.rowsRejected,
      })
      .from(datasetImportRuns)
      .orderBy(desc(datasetImportRuns.finishedAt))
      .get();
    return run ?? null;
  }

  private eventCounts(): AdminOverview["eventCounts"] {
    return this.app
      .select({ eventType: appInteractionEvents.eventType, count: count() })
      .from(appInteractionEvents)
      .groupBy(appInteractionEvents.eventType)
      .orderBy(desc(count()), asc(appInteractionEvents.eventType))
      .all();
  }

  private mostOpenedRecipes(): AdminOverview["mostOpenedRecipes"] {
    const recipeName = sql<string>`max(json_extract(${appInteractionEvents.detailsJson}, '$.recipeName'))`;
    const rows = this.app
      .select({
        recipeId: appInteractionEvents.recipeId,
        recipeName,
        opens: count(),
        users: countDistinct(appInteractionEvents.userId),
      })
      .from(appInteractionEvents)
      .where(eq(appInteractionEvents.eventType, RECIPE_OPENED))
      .groupBy(appInteractionEvents.recipeId)
      .orderBy(desc(count()), asc(appInteractionEvents.recipeId))
      .limit(TOP_RECIPES_LIMIT)
      .all();
    return rows
      .filter((row) => row.recipeId !== null)
      .map((row) => ({ ...row, recipeId: row.recipeId as number, recipeName: row.recipeName ?? "" }));
  }
}
