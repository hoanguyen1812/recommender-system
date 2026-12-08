import type {
  CatalogStats,
  ConstraintValues,
  GroupPlanResponse,
  PantryResponse,
  RecipeDetail,
  RecipePage,
  RecipeSummary,
  Relaxation,
  WeeklyPlanResponse,
} from "@/lib/api/schemas";

export const recipeSummaryFixture: RecipeSummary = {
  id: 42,
  name: "Garlic Chicken Stir Fry",
  category: "Main",
  rating: 4.6,
  durationMinutes: 30,
  servings: 4,
  ingredientCount: 9,
  portionGrams: 300,
  perPortion: { kcal: 420, protein: 31.5, carbohydrates: 28.2, fat: 18.9 },
};

export const recipeDetailFixture: RecipeDetail = {
  ...recipeSummaryFixture,
  description: "A quick weeknight stir fry.",
  directions: ["Slice the chicken.", "Stir fry with garlic."],
  ingredients: ["chicken breast", "garlic", "soy sauce"],
  preparationSteps: 2,
  url: "https://www.allrecipes.com/recipe/42/garlic-chicken-stir-fry/",
  perHundredGrams: { kcal: 140, protein: 10.5, carbohydrates: 9.4, fat: 6.3 },
};

export const recipePageFixture: RecipePage = {
  items: [recipeSummaryFixture],
  total: 1,
  page: 1,
  pageSize: 8,
};

export const catalogStatsFixture: CatalogStats = {
  kpis: {
    recipes: 58424,
    ingredients: 4636,
    ratedShare: 0.8,
    meanRating: 4.31,
    durationKnownShare: 0.69,
    medianDurationMinutes: 45,
    medianKcalPerHundredGrams: 174,
    categories: 8,
  },
  categories: [{ label: "Main", count: 20000 }],
  ratings: [{ label: "4-5", count: 30000 }],
  kcalPerHundredGrams: [{ label: "100-200", count: 25000 }],
  durations: [{ label: "30-60", count: 15000 }],
  topIngredients: [{ label: "butter", count: 18000 }],
};

export function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
  });
}

export const noLimits: ConstraintValues = { kcal: {}, protein: {}, carbohydrates: {}, fat: {} };

export const pantryResponseFixture: PantryResponse = {
  algorithm: "content_based",
  resolvedIngredients: ["chicken", "garlic"],
  unknownIngredients: ["unicornium"],
  ignoredStaples: ["salt"],
  applied: { values: noLimits, labels: [] },
  items: [
    {
      recipe: recipeSummaryFixture,
      score: 0.8,
      reasons: ["Uses 2 of your 2 ingredients: chicken, garlic", "You still need 1: soy sauce"],
      breakdown: { pantry_share: 1, recipe_share: 0.67, dice: 0.8 },
      matchedIngredients: ["chicken", "garlic"],
      missingIngredients: ["soy sauce"],
    },
  ],
};

export const relaxationFixture: Relaxation = {
  changes: ["Allow up to 45 min (was 15)"],
  resultCount: 12,
  constraints: { ...noLimits, maxDurationMinutes: 45 },
};

export const emptyWeeklyPlanFixture: WeeklyPlanResponse = {
  meals: [],
  shoppingList: [],
  sharedIngredientRatio: 0,
  feasibleCount: 0,
  averagePerPortion: null,
  applied: { values: noLimits, labels: ["ready in 15 min or less"] },
  relaxations: [relaxationFixture],
};

export const weeklyPlanFixture: WeeklyPlanResponse = {
  meals: [
    {
      recipe: recipeSummaryFixture,
      score: 0.9,
      utility: 0.85,
      sharedIngredients: [],
      reasons: ["Meets all 1 of your limits"],
    },
  ],
  shoppingList: [{ ingredient: "chicken breast", recipeIds: [42] }],
  sharedIngredientRatio: 0,
  feasibleCount: 12,
  averagePerPortion: recipeSummaryFixture.perPortion,
  applied: { values: noLimits, labels: ["ready in 45 min or less"] },
  relaxations: [],
};

export function recipeNamed(id: number, name: string): RecipeSummary {
  return { ...recipeSummaryFixture, id, name };
}

export const groupPlanFixture: GroupPlanResponse = {
  dishes: [
    {
      recipe: recipeSummaryFixture,
      score: 0.7,
      memberScores: { Alex: 0.7 },
      servingsScale: 1,
      reasons: ["Free of everyone's exclusions (0)"],
    },
  ],
  combinedExclusions: [],
  shoppingList: [{ ingredient: "chicken breast", recipeIds: [42] }],
  feasibleCount: 300,
  applied: { values: noLimits, labels: [] },
  relaxations: [],
};

export const shortGroupPlanFixture: GroupPlanResponse = {
  ...groupPlanFixture,
  dishes: [],
  shoppingList: [],
  feasibleCount: 0,
  relaxations: [{ changes: ["Allow any category"], resultCount: 9, constraints: { ...noLimits, categories: [] } }],
};
