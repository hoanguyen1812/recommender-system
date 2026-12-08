import { NextRequest } from "next/server";

import { GET as getAlgorithms } from "@/app/api/algorithms/route";
import { POST as postFridge } from "@/app/api/fridge/recommendations/route";
import { GET as getHealth } from "@/app/api/health/route";
import { POST as postResolve } from "@/app/api/ingredients/resolve/route";
import { GET as getIngredients } from "@/app/api/ingredients/route";
import { POST as postGroupPlan } from "@/app/api/plans/group/route";
import { POST as postWeeklyPlan } from "@/app/api/plans/weekly/route";
import { GET as getRecipe } from "@/app/api/recipes/[id]/route";
import { GET as getSimilar } from "@/app/api/recipes/[id]/similar/route";
import { GET as getRecipes } from "@/app/api/recipes/route";
import { GET as getStats } from "@/app/api/stats/route";
import { POST as postConstraints } from "@/app/api/recommendations/constraints/route";
import { POST as postPantry } from "@/app/api/recommendations/pantry/route";
import { EXAMPLE_FRIDGES } from "@/content/fridge";

export interface GoldenCase {
  name: string;
  path: string;
  body?: unknown;
}

export interface GoldenResponse {
  status: number;
  body: unknown;
}

const BASE_URL = "http://localhost/api/";
const RECIPE_PATH = /^recipes\/(\w+)(\/similar)?$/;

type RouteHandler = (request: NextRequest) => Promise<Response>;

const GET_HANDLERS: Record<string, RouteHandler> = {
  health: getHealth,
  stats: getStats,
  algorithms: getAlgorithms,
  ingredients: getIngredients,
  recipes: getRecipes,
};

const POST_HANDLERS: Record<string, RouteHandler> = {
  "fridge/recommendations": postFridge,
  "ingredients/resolve": postResolve,
  "plans/group": postGroupPlan,
  "plans/weekly": postWeeklyPlan,
  "recommendations/constraints": postConstraints,
  "recommendations/pantry": postPantry,
};

function routeName(path: string): string {
  return path.split("?")[0];
}

function recipeContext(id: string) {
  return { params: Promise.resolve({ id }) };
}

async function callRecipeRoute(request: NextRequest, id: string, similar: boolean): Promise<Response> {
  if (similar) {
    return getSimilar(request, recipeContext(id));
  }
  return getRecipe(request, recipeContext(id));
}

async function callRoute(goldenCase: GoldenCase): Promise<Response> {
  const url = `${BASE_URL}${goldenCase.path}`;
  const name = routeName(goldenCase.path);
  if (goldenCase.body !== undefined) {
    const request = new NextRequest(url, { method: "POST", body: JSON.stringify(goldenCase.body) });
    return POST_HANDLERS[name](request);
  }
  const request = new NextRequest(url);
  const recipeMatch = RECIPE_PATH.exec(name);
  if (recipeMatch) {
    return callRecipeRoute(request, recipeMatch[1], recipeMatch[2] !== undefined);
  }
  return GET_HANDLERS[name](request);
}

export async function runGoldenCase(goldenCase: GoldenCase): Promise<GoldenResponse> {
  const response = await callRoute(goldenCase);
  return { status: response.status, body: await response.json() };
}

const INGREDIENT_QUERIES = [
  "",
  "egg",
  "eggs",
  "chick",
  "icken",
  "tomato",
  "tomatoes",
  "fresh basil",
  "basil",
  "scallion",
  "green onion",
  "cheese",
  "ched",
  "garlic",
  "salt",
  "pepper",
  "beef",
  "ground beef",
  "zzz",
  "crème",
];

const RECIPE_IDS = [
  "1",
  "3",
  "11",
  "19",
  "278",
  "287",
  "523",
  "1277",
  "2072",
  "3821",
  "11919",
  "12936",
  "33845",
  "61693",
  "79036",
  "135599",
  "254999",
  "2",
  "999999999",
  "abc",
];

const RECIPE_SEARCHES = ["", "soup", "chicken", "Chicken Soup", "chick", "icken", "pie", "lasagna", "3", "zzz", "®"];
const RECIPE_SORTS = ["relevance", "rating", "name", "duration"];
const RECIPE_CATEGORIES = ["", "Main", "Dessert", "Drink", "Soup & Stew", "Nope"];

const ALGORITHM_USE_CASES = ["", "pantry", "similar", "constraints", "weekly_plan", "group", "unknown"];

const PANTRY_ALGORITHMS = ["random", "top_rated", "content_based", "content_coverage", "content_tfidf", "hybrid"];
const SIMILAR_ALGORITHMS = ["random", "top_rated", "content_based", "hybrid"];
const CONSTRAINT_ALGORITHMS = ["random", "top_rated", "knowledge_based"];
const PLAN_RATING_WEIGHTS = [null, 0, 0.5];

const EXTRA_FRIDGES = [
  ["chicken", "potato", "onion"],
  ["salmon", "lemon", "dill", "butter"],
  ["flour", "sugar", "butter", "egg", "milk"],
  ["tofu", "soy sauce", "ginger", "rice"],
  ["ground beef", "tortilla", "cheddar cheese", "salsa", "black beans"],
  ["eggs", "scallions", "fresh basil", "tomatoes"],
];

const FRIDGE_VARIANTS: { name: string; extra: Record<string, unknown> }[] = [
  { name: "defaults", extra: {} },
  { name: "max-missing-0", extra: { maxMissing: 0 } },
  { name: "max-missing-1", extra: { maxMissing: 1 } },
  { name: "max-missing-2", extra: { maxMissing: 2 } },
  { name: "vegetarian-30min", extra: { filters: { diet: "vegetarian", maxDurationMinutes: 30 } } },
  { name: "vegan", extra: { filters: { diet: "vegan" }, maxMissing: 2 } },
  { name: "main-only-quickest", extra: { filters: { categories: ["Main"] }, sort: "quickest" } },
  { name: "fewest-missing", extra: { sort: "fewest_missing", count: 50 } },
  { name: "top-rated-exclude", extra: { sort: "top_rated", exclude: ["garlic", "onion"] } },
  { name: "no-staples", extra: { pantryStaples: [], maxMissing: 1 } },
];

const LIMIT_SETS: { name: string; constraints?: unknown; targets?: unknown }[] = [
  { name: "none" },
  { name: "quick-light", constraints: { maxDurationMinutes: 30, kcal: { maximum: 600 } } },
  {
    name: "protein-mains",
    constraints: { categories: ["Main"], protein: { minimum: 25 }, excludedIngredients: ["mushroom"] },
    targets: { kcal: 600, protein: 35 },
  },
  { name: "impossible", constraints: { maxDurationMinutes: 5, kcal: { minimum: 900 }, minServings: 50 } },
  { name: "portion-200", constraints: { portionGrams: 200, fat: { maximum: 20 } } },
];

function ingredientCases(): GoldenCase[] {
  const suggestions = INGREDIENT_QUERIES.flatMap((query) =>
    [10, 50].map((limit) => ({
      name: `ingredients:${query}:${limit}`,
      path: `ingredients?search=${encodeURIComponent(query)}&limit=${limit}`,
    })),
  );
  const resolutions = [
    ["egg", "Eggs", "2 cups flour", "fresh basil", "scallions", "unobtainium"],
    ["chicken breast", "tomatoes", "cheddar", "zzz"],
  ].map((terms, index) => ({ name: `resolve:${index}`, path: "ingredients/resolve", body: { terms } }));
  return [...suggestions, ...resolutions];
}

function recipeCases(): GoldenCase[] {
  const details = RECIPE_IDS.flatMap((id) => [
    { name: `recipe:${id}`, path: `recipes/${id}` },
    { name: `recipe:${id}:250g`, path: `recipes/${id}?portionGrams=250` },
  ]);
  const pages = RECIPE_SEARCHES.flatMap((search) =>
    RECIPE_SORTS.flatMap((sort) =>
      RECIPE_CATEGORIES.map((category) => {
        const query = new URLSearchParams({ search, sort, pageSize: "50" });
        if (category) {
          query.set("category", category);
        }
        return { name: `recipes:${search}:${sort}:${category}`, path: `recipes?${query.toString()}` };
      }),
    ),
  );
  const paging = [1, 2, 8, 15, 16].map((page) => ({
    name: `recipes:paging:${page}`,
    path: `recipes?sort=name&pageSize=50&page=${page}&portionGrams=400`,
  }));
  return [...details, ...pages, ...paging];
}

function catalogCases(): GoldenCase[] {
  const algorithms = ALGORITHM_USE_CASES.map((useCase) => ({
    name: `algorithms:${useCase}`,
    path: useCase ? `algorithms?useCase=${useCase}` : "algorithms",
  }));
  return [{ name: "health", path: "health" }, { name: "stats", path: "stats" }, ...algorithms];
}

function fridgeCases(): GoldenCase[] {
  const fridges = [...EXAMPLE_FRIDGES.map((fridge) => fridge.ingredients), ...EXTRA_FRIDGES];
  return fridges.flatMap((ingredients, index) =>
    FRIDGE_VARIANTS.map((variant) => ({
      name: `fridge:${index}:${variant.name}`,
      path: "fridge/recommendations",
      body: { ingredients, ...variant.extra },
    })),
  );
}

function recommendationCases(): GoldenCase[] {
  const pantry = PANTRY_ALGORITHMS.flatMap((algorithm) =>
    [EXAMPLE_FRIDGES[1].ingredients, ["egg", "spinach", "feta"]].flatMap((ingredients, index) =>
      LIMIT_SETS.slice(0, 3).map((limits) => ({
        name: `pantry:${algorithm}:${index}:${limits.name}`,
        path: "recommendations/pantry",
        body: { ingredients, algorithm, k: 15, constraints: limits.constraints },
      })),
    ),
  );
  const similar = SIMILAR_ALGORITHMS.flatMap((algorithm) =>
    ["3821", "1277", "135599", "11"].flatMap((id) => [
      { name: `similar:${algorithm}:${id}`, path: `recipes/${id}/similar?algorithm=${algorithm}&k=12` },
      {
        name: `similar:${algorithm}:${id}:limited`,
        path: `recipes/${id}/similar?algorithm=${algorithm}&maxDurationMinutes=45&maxKcal=700&exclude=garlic&categories=Main&categories=Salad`,
      },
    ]),
  );
  const constraints = CONSTRAINT_ALGORITHMS.flatMap((algorithm) =>
    LIMIT_SETS.map((limits) => ({
      name: `constraints:${algorithm}:${limits.name}`,
      path: "recommendations/constraints",
      body: { algorithm, k: 20, constraints: limits.constraints, targets: limits.targets },
    })),
  );
  const unknownAlgorithm = {
    name: "pantry:unknown-algorithm",
    path: "recommendations/pantry",
    body: { ingredients: ["egg"], algorithm: "nope" },
  };
  return [...pantry, ...similar, ...constraints, unknownAlgorithm];
}

function planCases(): GoldenCase[] {
  const weekly = LIMIT_SETS.flatMap((limits) =>
    PLAN_RATING_WEIGHTS.map((ratingWeight) => ({
      name: `weekly:${limits.name}:${ratingWeight}`,
      path: "plans/weekly",
      body: { constraints: limits.constraints, targets: limits.targets, meals: 5, ratingWeight },
    })),
  );
  const members = [
    { name: "Ana", excludedIngredients: ["peanut"], likedIngredient: "chicken" },
    { name: "Ben", excludedIngredients: ["mushroom", "olive"], likedRecipeId: 3821 },
    { name: "Cai", likedIngredient: "tomato" },
  ];
  const group = LIMIT_SETS.flatMap((limits) =>
    ["least_misery", "average"].map((aggregation) => ({
      name: `group:${limits.name}:${aggregation}`,
      path: "plans/group",
      body: { members, groupSize: 6, dishes: 3, aggregation, constraints: limits.constraints },
    })),
  );
  return [...weekly, ...group];
}

export const GOLDEN_CASES: GoldenCase[] = [
  ...catalogCases(),
  ...ingredientCases(),
  ...recipeCases(),
  ...fridgeCases(),
  ...recommendationCases(),
  ...planCases(),
];
