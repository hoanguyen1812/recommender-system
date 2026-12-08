import type { z } from "zod";

import type { Algorithm, CatalogStats, Health, RecipeDetail, RecipePage, RecipeSummary } from "@/lib/api/schemas";

import {
  datasetRepositories,
  DEFAULT_PORTION_GRAMS,
  findRecipe,
  INGREDIENT_USAGE,
  PREVIEW_ALGORITHMS,
  recipeDetail,
  recipeSummary,
  toRecipeDetail,
} from "./catalog";
import { suggestCanonicalIngredients } from "./ingredient-matching";
import { notFound } from "./errors";
import type { ingredientParamsSchema, recipeListParamsSchema } from "./requests";

const TOP_INGREDIENTS = 15;
const UNKNOWN_LABEL = "Not given";
const RATING_EDGES = [1.5, 2, 2.5, 3, 3.5, 4, 4.5];
const RATING_LABELS = ["1-1.5", "1.5-2", "2-2.5", "2.5-3", "3-3.5", "3.5-4", "4-4.5", "4.5-5"];
const KCAL_EDGES = [50, 100, 150, 200, 250, 300, 400, 500];
const KCAL_LABELS = [
  "up to 50",
  "50-100",
  "100-150",
  "150-200",
  "200-250",
  "250-300",
  "300-400",
  "400-500",
  "over 500",
];
const DURATION_EDGES = [15, 30, 45, 60, 90, 120, 240];
const DURATION_LABELS = [
  "up to 15 min",
  "15-30 min",
  "30-45 min",
  "45-60 min",
  "1-1.5 h",
  "1.5-2 h",
  "2-4 h",
  "over 4 h",
];

type Bucket = CatalogStats["categories"][number];

export function healthCheck(): Health {
  return {
    status: "ok",
    recipes: datasetRepositories().stats.previewRecipeCount(),
    algorithms: PREVIEW_ALGORITHMS.length,
    evaluationAvailable: false,
  };
}

export function listAlgorithms(useCase: string | undefined): Algorithm[] {
  if (!useCase) {
    return PREVIEW_ALGORITHMS;
  }
  return PREVIEW_ALGORITHMS.filter((algorithm) => algorithm.useCases.some((candidate) => candidate === useCase));
}

function bucketIndex(value: number, upperEdges: readonly number[]): number {
  const index = upperEdges.findIndex((edge) => value <= edge);
  return index === -1 ? upperEdges.length : index;
}

export function bucketCounts(
  values: readonly (number | null)[],
  upperEdges: readonly number[],
  labels: readonly string[],
): Bucket[] {
  const counts = labels.map(() => 0);
  let unknown = 0;
  for (const value of values) {
    if (value === null) {
      unknown += 1;
    } else {
      counts[bucketIndex(value, upperEdges)] += 1;
    }
  }
  const buckets = labels.map((label, index) => ({ label, count: counts[index] }));
  return unknown > 0 ? [...buckets, { label: UNKNOWN_LABEL, count: unknown }] : buckets;
}

function median(values: readonly number[]): number {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((first, second) => first - second);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

function mean(values: readonly number[]): number {
  return values.length === 0 ? 0 : values.reduce((total, value) => total + value, 0) / values.length;
}

function categoryBuckets(): Bucket[] {
  return datasetRepositories()
    .stats.previewCategoryCounts()
    .sort((first, second) => second.count - first.count || first.label.localeCompare(second.label));
}

function knownValues(values: readonly (number | null)[]): number[] {
  return values.filter((value): value is number => value !== null);
}

export function catalogStats(): CatalogStats {
  const { ratings, durations, kcalPerHundredGrams: kcal } = datasetRepositories().stats.previewColumnsInIdOrder();
  const categories = categoryBuckets();
  const total = kcal.length;
  return {
    kpis: {
      recipes: total,
      ingredients: INGREDIENT_USAGE.length,
      ratedShare: knownValues(ratings).length / total,
      meanRating: mean(knownValues(ratings)),
      durationKnownShare: knownValues(durations).length / total,
      medianDurationMinutes: median(knownValues(durations)),
      medianKcalPerHundredGrams: median(kcal),
      categories: categories.length,
    },
    categories,
    ratings: bucketCounts(ratings, RATING_EDGES, RATING_LABELS),
    kcalPerHundredGrams: bucketCounts(kcal, KCAL_EDGES, KCAL_LABELS),
    durations: bucketCounts(durations, DURATION_EDGES, DURATION_LABELS),
    topIngredients: INGREDIENT_USAGE.slice(0, TOP_INGREDIENTS).map((usage) => ({
      label: usage.name,
      count: usage.recipeCount,
    })),
  };
}

export function suggestIngredients(params: z.infer<typeof ingredientParamsSchema>) {
  return suggestCanonicalIngredients(params.search, params.limit);
}

function previewSummary(recipeId: number, portionGrams: number): RecipeSummary {
  const recipe = findRecipe(recipeId);
  if (!recipe) {
    throw notFound(`Recipe ${recipeId} does not exist`);
  }
  return recipeSummary(recipe, portionGrams);
}

export function listRecipes(params: z.infer<typeof recipeListParamsSchema>): RecipePage {
  const words = params.search.toLowerCase().split(/\s+/).filter(Boolean);
  const page = datasetRepositories().recipes.findPreviewPage({
    words,
    phrase: words.join(" "),
    category: params.category,
    sort: params.sort,
    offset: (params.page - 1) * params.pageSize,
    limit: params.pageSize,
  });
  const portionGrams = params.portionGrams ?? DEFAULT_PORTION_GRAMS;
  return {
    items: page.ids.map((recipeId) => previewSummary(recipeId, portionGrams)),
    total: page.total,
    page: params.page,
    pageSize: params.pageSize,
  };
}

export function getRecipe(recipeId: number, portionGrams: number | undefined): RecipeDetail {
  const stored = datasetRepositories().recipes.findPreviewRecipe(recipeId);
  if (!stored) {
    throw notFound(`Recipe ${recipeId} does not exist`);
  }
  return recipeDetail(toRecipeDetail(stored), portionGrams ?? DEFAULT_PORTION_GRAMS);
}
