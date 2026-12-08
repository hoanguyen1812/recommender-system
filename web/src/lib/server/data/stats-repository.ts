import { asc, count, eq } from "drizzle-orm";

import type { DatasetDatabase } from "./db";
import { datasetPreviewSample, datasetRecipes } from "./schema";

export interface CategoryCount {
  label: string;
  count: number;
}

export interface StatsColumns {
  ratings: (number | null)[];
  durations: (number | null)[];
  kcalPerHundredGrams: number[];
}

export interface StatsRepository {
  previewRecipeCount(): number;
  previewCategoryCounts(): CategoryCount[];
  previewColumnsInIdOrder(): StatsColumns;
}

export class SqliteStatsRepository implements StatsRepository {
  constructor(private readonly database: DatasetDatabase) {}

  previewRecipeCount(): number {
    const row = this.database.select({ total: count() }).from(datasetPreviewSample).get();
    return row?.total ?? 0;
  }

  previewCategoryCounts(): CategoryCount[] {
    return this.database
      .select({ label: datasetRecipes.category, count: count() })
      .from(datasetRecipes)
      .innerJoin(datasetPreviewSample, eq(datasetPreviewSample.recipeId, datasetRecipes.id))
      .groupBy(datasetRecipes.category)
      .all();
  }

  previewColumnsInIdOrder(): StatsColumns {
    const rows = this.database
      .select({
        rating: datasetRecipes.avgRating,
        duration: datasetRecipes.durationMinutes,
        kcal: datasetRecipes.kcal,
      })
      .from(datasetRecipes)
      .innerJoin(datasetPreviewSample, eq(datasetPreviewSample.recipeId, datasetRecipes.id))
      .orderBy(asc(datasetRecipes.id))
      .all();
    return {
      ratings: rows.map((row) => row.rating),
      durations: rows.map((row) => row.duration),
      kcalPerHundredGrams: rows.map((row) => row.kcal),
    };
  }
}
