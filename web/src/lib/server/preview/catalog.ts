import { recipeDetailSchema, type RecipeDetail, type RecipeSummary } from "@/lib/api/schemas";
import type { StoredRecipe } from "@/lib/server/data/recipe-repository";
import { datasetAccess, type DatasetRepositories } from "@/lib/server/data/repositories";

import { PREVIEW_ALGORITHMS } from "./algorithms";
import { PreviewError } from "./errors";
import { isStaple, withoutStaples } from "./text";

const LOWEST_RATING = 1;
const HIGHEST_RATING = 5;
export const DEFAULT_PORTION_GRAMS = 300;
export const MEAL_CATEGORIES = ["Main", "Soup & Stew", "Salad"];
export const DATA_NOT_LOADED_MESSAGE =
  "The recipe data is not loaded. Run npm run data:rebuild, then restart npm run dev.";

export { PREVIEW_ALGORITHMS };

const DATASET = datasetAccess();

if (!DATASET.repositories) {
  console.warn(`${DATA_NOT_LOADED_MESSAGE} (database status: ${DATASET.status})`);
}

export function datasetRepositories(): DatasetRepositories {
  if (!DATASET.repositories) {
    throw new PreviewError(503, "data_not_loaded", DATA_NOT_LOADED_MESSAGE);
  }
  return DATASET.repositories;
}

export function perPortion(
  recipe: Pick<RecipeDetail, "perHundredGrams">,
  portionGrams: number,
): RecipeSummary["perPortion"] {
  const factor = portionGrams / 100;
  return {
    kcal: recipe.perHundredGrams.kcal * factor,
    protein: recipe.perHundredGrams.protein * factor,
    carbohydrates: recipe.perHundredGrams.carbohydrates * factor,
    fat: recipe.perHundredGrams.fat * factor,
  };
}

export function toRecipeDetail(stored: StoredRecipe): RecipeDetail {
  return recipeDetailSchema.parse({
    ...stored,
    portionGrams: DEFAULT_PORTION_GRAMS,
    perPortion: perPortion(stored, DEFAULT_PORTION_GRAMS),
  });
}

function loadPreviewRecipes(): RecipeDetail[] {
  const stored = DATASET.repositories?.recipes.previewRecipes() ?? [];
  return stored.map(toRecipeDetail);
}

export const PREVIEW_RECIPES: readonly RecipeDetail[] = loadPreviewRecipes();

const recipesById = new Map(PREVIEW_RECIPES.map((recipe) => [recipe.id, recipe]));
const nonStapleById = new Map(PREVIEW_RECIPES.map((recipe) => [recipe.id, withoutStaples(recipe.ingredients)]));

export function findRecipe(id: number): RecipeDetail | undefined {
  return recipesById.get(id);
}

export function nonStapleIngredients(recipe: RecipeDetail): string[] {
  return nonStapleById.get(recipe.id) ?? withoutStaples(recipe.ingredients);
}

export function recipeSummary(recipe: RecipeDetail, portionGrams: number): RecipeSummary {
  return {
    id: recipe.id,
    name: recipe.name,
    category: recipe.category,
    rating: recipe.rating,
    durationMinutes: recipe.durationMinutes,
    servings: recipe.servings,
    ingredientCount: recipe.ingredientCount,
    portionGrams,
    perPortion: perPortion(recipe, portionGrams),
  };
}

export function recipeDetail(recipe: RecipeDetail, portionGrams: number): RecipeDetail {
  return { ...recipe, ...recipeSummary(recipe, portionGrams) };
}

function averageRating(): number {
  const ratings = PREVIEW_RECIPES.flatMap((recipe) => (recipe.rating === null ? [] : [recipe.rating]));
  return ratings.reduce((total, rating) => total + rating, 0) / Math.max(ratings.length, 1);
}

const MEAN_RATING = averageRating();

export function ratingQuality(recipe: RecipeDetail): number {
  const rating = recipe.rating ?? MEAN_RATING;
  return (rating - LOWEST_RATING) / (HIGHEST_RATING - LOWEST_RATING);
}

export interface IngredientUsage {
  name: string;
  recipeCount: number;
}

function countIngredientUsage(): IngredientUsage[] {
  const firstSeenOrder = DATASET.repositories?.ingredients.previewUsageInFirstSeenOrder() ?? [];
  return [...firstSeenOrder].sort(
    (first, second) => second.recipeCount - first.recipeCount || first.name.localeCompare(second.name),
  );
}

const ALL_INGREDIENT_USAGE = countIngredientUsage();

export const INGREDIENT_USAGE: readonly IngredientUsage[] = ALL_INGREDIENT_USAGE.filter(
  (usage) => !isStaple(usage.name),
);

export const INGREDIENT_VOCABULARY: ReadonlySet<string> = new Set(ALL_INGREDIENT_USAGE.map((usage) => usage.name));
