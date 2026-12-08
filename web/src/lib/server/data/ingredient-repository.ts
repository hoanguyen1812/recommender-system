import { asc, countDistinct, eq, sql } from "drizzle-orm";

import type { DatasetDatabase } from "./db";
import { datasetIngredients, datasetPreviewSample, datasetRecipeIngredients } from "./schema";

export interface IngredientUsageCount {
  name: string;
  recipeCount: number;
}

export interface IngredientRepository {
  previewUsageInFirstSeenOrder(): IngredientUsageCount[];
}

const POSITIONS_PER_RECIPE = 1000;

export class SqliteIngredientRepository implements IngredientRepository {
  constructor(private readonly database: DatasetDatabase) {}

  previewUsageInFirstSeenOrder(): IngredientUsageCount[] {
    const firstSeen = sql`min(${datasetRecipeIngredients.recipeId} * ${POSITIONS_PER_RECIPE} + ${datasetRecipeIngredients.position})`;
    return this.database
      .select({ name: datasetIngredients.name, recipeCount: countDistinct(datasetRecipeIngredients.recipeId) })
      .from(datasetRecipeIngredients)
      .innerJoin(datasetPreviewSample, eq(datasetPreviewSample.recipeId, datasetRecipeIngredients.recipeId))
      .innerJoin(datasetIngredients, eq(datasetIngredients.id, datasetRecipeIngredients.ingredientId))
      .groupBy(datasetIngredients.id)
      .orderBy(asc(firstSeen))
      .all();
  }
}
