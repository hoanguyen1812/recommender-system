import { and, asc, count, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import type { z } from "zod";

import type { recipeSortSchema } from "@/lib/api/schemas";

import type { DatasetDatabase } from "./db";
import {
  datasetIngredients,
  datasetPreviewSample,
  datasetRecipeDirections,
  datasetRecipeIngredients,
  datasetRecipes,
} from "./schema";

export interface StoredRecipe {
  id: number;
  name: string;
  category: string;
  rating: number | null;
  durationMinutes: number | null;
  servings: number;
  ingredientCount: number;
  description: string;
  directions: string[];
  ingredients: string[];
  preparationSteps: number;
  url: string;
  perHundredGrams: { kcal: number; protein: number; carbohydrates: number; fat: number };
}

type RecipeSort = z.infer<typeof recipeSortSchema>;

export interface RecipePageQuery {
  words: readonly string[];
  phrase: string;
  category: string | undefined;
  sort: RecipeSort;
  offset: number;
  limit: number;
}

export interface RecipeIdPage {
  ids: number[];
  total: number;
}

export interface RecipeRepository {
  previewRecipes(): StoredRecipe[];
  findPreviewRecipe(id: number): StoredRecipe | undefined;
  findPreviewPage(query: RecipePageQuery): RecipeIdPage;
}

type RecipeRow = typeof datasetRecipes.$inferSelect;

const UNKNOWN_RATING = -1;

function groupByRecipe<T extends { recipeId: number }>(rows: readonly T[]): Map<number, T[]> {
  return Map.groupBy(rows, (row) => row.recipeId);
}

function storedRecipe(row: RecipeRow, ingredients: readonly string[], directions: readonly string[]): StoredRecipe {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    rating: row.avgRating,
    durationMinutes: row.durationMinutes,
    servings: row.servings,
    ingredientCount: row.ingredientCount,
    description: row.description,
    directions: [...directions],
    ingredients: [...ingredients],
    preparationSteps: row.preparationSteps,
    url: row.url,
    perHundredGrams: { kcal: row.kcal, protein: row.protein, carbohydrates: row.carbohydrates, fat: row.fat },
  };
}

function ratingOrder(): SQL[] {
  return [desc(sql`coalesce(${datasetRecipes.avgRating}, ${UNKNOWN_RATING})`), asc(datasetRecipes.id)];
}

function matchTier(phrase: string): SQL {
  return sql`case
    when ${datasetRecipes.nameLower} = ${phrase} then 0
    when substr(${datasetRecipes.nameLower}, 1, length(${phrase})) = ${phrase} then 1
    else 2
  end`;
}

function pageOrder(sort: RecipeSort, phrase: string): SQL[] {
  if (sort === "name") {
    return [asc(datasetRecipes.nameSortRank)];
  }
  if (sort === "duration") {
    return [
      asc(sql`${datasetRecipes.durationMinutes} is null`),
      asc(datasetRecipes.durationMinutes),
      asc(datasetRecipes.id),
    ];
  }
  if (sort === "relevance" && phrase) {
    return [asc(matchTier(phrase)), asc(sql`length(${datasetRecipes.nameLower})`), ...ratingOrder()];
  }
  return ratingOrder();
}

function pageFilter(query: RecipePageQuery): SQL | undefined {
  const conditions = query.words.map((word) => sql`instr(${datasetRecipes.nameLower}, ${word}) > 0`);
  if (query.category) {
    conditions.push(eq(datasetRecipes.category, query.category));
  }
  return and(...conditions);
}

export class SqliteRecipeRepository implements RecipeRepository {
  constructor(private readonly database: DatasetDatabase) {}

  previewRecipes(): StoredRecipe[] {
    const rows = this.database
      .select({ recipe: datasetRecipes })
      .from(datasetRecipes)
      .innerJoin(datasetPreviewSample, eq(datasetPreviewSample.recipeId, datasetRecipes.id))
      .orderBy(asc(datasetRecipes.id))
      .all();
    return this.withDetails(rows.map((row) => row.recipe));
  }

  findPreviewRecipe(id: number): StoredRecipe | undefined {
    const row = this.database
      .select({ recipe: datasetRecipes })
      .from(datasetRecipes)
      .innerJoin(datasetPreviewSample, eq(datasetPreviewSample.recipeId, datasetRecipes.id))
      .where(eq(datasetRecipes.id, id))
      .get();
    return row ? this.withDetails([row.recipe])[0] : undefined;
  }

  findPreviewPage(query: RecipePageQuery): RecipeIdPage {
    const filter = pageFilter(query);
    const total = this.database
      .select({ total: count() })
      .from(datasetRecipes)
      .innerJoin(datasetPreviewSample, eq(datasetPreviewSample.recipeId, datasetRecipes.id))
      .where(filter)
      .get();
    const rows = this.database
      .select({ id: datasetRecipes.id })
      .from(datasetRecipes)
      .innerJoin(datasetPreviewSample, eq(datasetPreviewSample.recipeId, datasetRecipes.id))
      .where(filter)
      .orderBy(...pageOrder(query.sort, query.phrase))
      .limit(query.limit)
      .offset(query.offset)
      .all();
    return { ids: rows.map((row) => row.id), total: total?.total ?? 0 };
  }

  private withDetails(recipes: readonly RecipeRow[]): StoredRecipe[] {
    const ids = recipes.map((recipe) => recipe.id);
    const ingredientsByRecipe = groupByRecipe(this.ingredientRows(ids));
    const directionsByRecipe = groupByRecipe(this.directionRows(ids));
    return recipes.map((recipe) =>
      storedRecipe(
        recipe,
        (ingredientsByRecipe.get(recipe.id) ?? []).map((row) => row.name),
        (directionsByRecipe.get(recipe.id) ?? []).map((row) => row.text),
      ),
    );
  }

  private ingredientRows(ids: readonly number[]) {
    return this.database
      .select({ recipeId: datasetRecipeIngredients.recipeId, name: datasetIngredients.name })
      .from(datasetRecipeIngredients)
      .innerJoin(datasetIngredients, eq(datasetIngredients.id, datasetRecipeIngredients.ingredientId))
      .where(inArray(datasetRecipeIngredients.recipeId, [...ids]))
      .orderBy(asc(datasetRecipeIngredients.recipeId), asc(datasetRecipeIngredients.position))
      .all();
  }

  private directionRows(ids: readonly number[]) {
    return this.database
      .select({ recipeId: datasetRecipeDirections.recipeId, text: datasetRecipeDirections.text })
      .from(datasetRecipeDirections)
      .where(inArray(datasetRecipeDirections.recipeId, [...ids]))
      .orderBy(asc(datasetRecipeDirections.recipeId), asc(datasetRecipeDirections.stepNumber))
      .all();
  }
}
