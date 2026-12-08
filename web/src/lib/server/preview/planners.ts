import type { z } from "zod";

import type { GroupPlanResponse, Nutrition, RecipeDetail, ShoppingItem, WeeklyPlanResponse } from "@/lib/api/schemas";

import { findRecipe, MEAL_CATEGORIES, nonStapleIngredients, perPortion, ratingQuality, recipeSummary } from "./catalog";
import {
  ALLOW_EVERY_RECIPE,
  appliedConstraints,
  candidateRecipes,
  NUTRIENT_NAMES,
  resolveConstraints,
  type Constraints,
} from "./constraints";
import { unprocessable } from "./errors";
import {
  DEFAULT_RATING_WEIGHT,
  knowledgeModel,
  knowledgeReasons,
  resolveIngredients,
  similarityModel,
  type UtilityQuery,
} from "./models";
import { findRelaxations } from "./relaxation";
import type { GroupMemberInput, groupPlanRequestSchema, weeklyPlanRequestSchema } from "./requests";
import { countOf, formatPercent, listed, uniqueInOrder } from "./text";

const NEAR_DUPLICATE_JACCARD = 0.8;
const MAX_UTILITY_REASONS = 2;
const WEEKLY_SHORTLIST_SIZE = 300;
const GROUP_SHORTLIST_SIZE = 200;
const DEFAULT_WEIGHTS = { kcal: 1, protein: 1, carbohydrates: 1, fat: 1, duration: 1 };

interface Candidate {
  recipe: RecipeDetail;
  name: string;
  ingredients: ReadonlySet<string>;
  base: number;
}

function jaccard(first: ReadonlySet<string>, second: ReadonlySet<string>): number {
  const union = new Set([...first, ...second]);
  if (union.size === 0) {
    return 0;
  }
  const shared = [...first].filter((name) => second.has(name)).length;
  return shared / union.size;
}

class DiversityGuard {
  private readonly chosen: Candidate[] = [];

  accepts(candidate: Candidate): boolean {
    return this.chosen.every(
      (other) =>
        candidate.name !== other.name && jaccard(candidate.ingredients, other.ingredients) < NEAR_DUPLICATE_JACCARD,
    );
  }

  add(candidate: Candidate): void {
    this.chosen.push(candidate);
  }
}

function shortlist(
  recipes: readonly RecipeDetail[],
  scoreOf: (recipe: RecipeDetail) => number,
  size: number,
): Candidate[] {
  return recipes
    .map((recipe) => ({
      recipe,
      name: recipe.name.trim().toLowerCase(),
      ingredients: new Set(nonStapleIngredients(recipe)),
      base: scoreOf(recipe),
    }))
    .sort((first, second) => second.base - first.base || first.recipe.id - second.recipe.id)
    .slice(0, size);
}

function blendWithRating(value: number, recipe: RecipeDetail, ratingWeight: number): number {
  return (1 - ratingWeight) * value + ratingWeight * ratingQuality(recipe);
}

export function buildShoppingList(recipes: readonly RecipeDetail[]): ShoppingItem[] {
  const usage = new Map<string, number[]>();
  for (const recipe of recipes) {
    for (const ingredient of nonStapleIngredients(recipe)) {
      usage.set(ingredient, [...(usage.get(ingredient) ?? []), recipe.id]);
    }
  }
  return [...usage.entries()]
    .map(([ingredient, recipeIds]) => ({ ingredient, recipeIds }))
    .sort(
      (first, second) =>
        second.recipeIds.length - first.recipeIds.length || first.ingredient.localeCompare(second.ingredient),
    );
}

export function sharedIngredientRatio(recipes: readonly RecipeDetail[]): number {
  const mentions = recipes.flatMap((recipe) => nonStapleIngredients(recipe));
  if (mentions.length === 0) {
    return 0;
  }
  return 1 - new Set(mentions).size / mentions.length;
}

function averagePerPortion(recipes: readonly RecipeDetail[], portionGrams: number): Nutrition | null {
  if (recipes.length === 0) {
    return null;
  }
  const portions = recipes.map((recipe) => perPortion(recipe, portionGrams));
  const average = (nutrient: keyof Nutrition) =>
    portions.reduce((total, portion) => total + portion[nutrient], 0) / portions.length;
  return Object.fromEntries(NUTRIENT_NAMES.map((nutrient) => [nutrient, average(nutrient)])) as Nutrition;
}

interface Selection {
  candidate: Candidate;
  score: number;
}

function overlapShare(candidate: Candidate, covered: ReadonlySet<string>): number {
  if (candidate.ingredients.size === 0) {
    return 0;
  }
  return [...candidate.ingredients].filter((name) => covered.has(name)).length / candidate.ingredients.size;
}

function selectMeals(candidates: readonly Candidate[], meals: number, overlapWeight: number): Selection[] {
  const guard = new DiversityGuard();
  const covered = new Set<string>();
  const selected: Selection[] = [];
  const remaining = [...candidates];
  while (selected.length < meals) {
    let best: Selection | null = null;
    for (const candidate of remaining) {
      if (!guard.accepts(candidate)) {
        continue;
      }
      const score = candidate.base + overlapWeight * overlapShare(candidate, covered);
      if (best === null || score > best.score) {
        best = { candidate, score };
      }
    }
    if (best === null) {
      break;
    }
    selected.push(best);
    guard.add(best.candidate);
    best.candidate.ingredients.forEach((name) => covered.add(name));
    remaining.splice(remaining.indexOf(best.candidate), 1);
  }
  return selected;
}

function describeMeal(selection: Selection, selected: readonly Selection[], query: UtilityQuery) {
  const others = new Set(
    selected.filter((other) => other !== selection).flatMap((other) => [...other.candidate.ingredients]),
  );
  const shared = [...selection.candidate.ingredients].filter((name) => others.has(name)).sort();
  const reasons = knowledgeReasons(query, selection.candidate.recipe).slice(0, MAX_UTILITY_REASONS);
  if (shared.length > 0) {
    reasons.push(`Shares ${countOf(shared.length, "ingredient")} with other meals: ${listed(shared)}`);
  }
  const recipe = selection.candidate.recipe;
  return {
    recipe: recipeSummary(recipe, query.constraints.portionGrams),
    score: selection.score,
    utility: knowledgeModel(query).score(recipe).total,
    sharedIngredients: shared,
    reasons,
  };
}

export function weeklyPlan(request: z.infer<typeof weeklyPlanRequestSchema>): WeeklyPlanResponse {
  const constraints = resolveConstraints(request.constraints, MEAL_CATEGORIES);
  const query: UtilityQuery = { constraints, targets: request.targets, weights: request.weights };
  const utility = knowledgeModel(query);
  const ratingWeight = request.ratingWeight ?? DEFAULT_RATING_WEIGHT;
  const candidates = candidateRecipes(constraints, ALLOW_EVERY_RECIPE);
  const scoreOf = (recipe: RecipeDetail) => blendWithRating(utility.score(recipe).total, recipe, ratingWeight);
  const selected = selectMeals(
    shortlist(candidates, scoreOf, WEEKLY_SHORTLIST_SIZE),
    request.meals,
    request.overlapWeight,
  );
  const recipes = selected.map((selection) => selection.candidate.recipe);
  const relaxations =
    selected.length < request.meals ? findRelaxations(constraints, ALLOW_EVERY_RECIPE, request.meals) : [];
  return {
    meals: selected.map((selection) => describeMeal(selection, selected, query)),
    shoppingList: buildShoppingList(recipes),
    sharedIngredientRatio: sharedIngredientRatio(recipes),
    feasibleCount: candidates.length,
    averagePerPortion: averagePerPortion(recipes, constraints.portionGrams),
    applied: appliedConstraints(constraints),
    relaxations,
  };
}

function combinedExclusions(request: z.infer<typeof groupPlanRequestSchema>): string[] {
  const shared = request.constraints?.excludedIngredients ?? [];
  const personal = request.members.flatMap((member) => member.excludedIngredients);
  return uniqueInOrder([...shared, ...personal].map((term) => term.trim().toLowerCase()).filter(Boolean));
}

type PreferenceScore = (recipe: RecipeDetail) => number;

function likedRecipeScore(recipeId: number): PreferenceScore {
  const liked = findRecipe(recipeId);
  if (!liked) {
    throw unprocessable("unknown_recipe", `Recipe ${recipeId} is not in the catalog`);
  }
  const model = similarityModel(liked);
  return (recipe) => model.score(recipe).total;
}

function likedIngredientScore(term: string): PreferenceScore {
  const resolved = new Set(resolveIngredients([term]));
  return (recipe) => (nonStapleIngredients(recipe).some((name) => resolved.has(name)) ? 1 : 0);
}

function memberPreference(member: GroupMemberInput): PreferenceScore | null {
  const signals: PreferenceScore[] = [];
  if (member.likedRecipeId != null) {
    signals.push(likedRecipeScore(member.likedRecipeId));
  }
  if (member.likedIngredient) {
    signals.push(likedIngredientScore(member.likedIngredient));
  }
  if (signals.length === 0) {
    return null;
  }
  return (recipe) => signals.reduce((total, signal) => total + signal(recipe), 0) / signals.length;
}

function chooseDishes(candidates: readonly Candidate[], dishes: number): Candidate[] {
  const guard = new DiversityGuard();
  const chosen: Candidate[] = [];
  for (const candidate of candidates) {
    if (chosen.length === dishes) {
      break;
    }
    if (guard.accepts(candidate)) {
      guard.add(candidate);
      chosen.push(candidate);
    }
  }
  return chosen;
}

function aggregate(scores: readonly number[], aggregation: "least_misery" | "average"): number {
  if (aggregation === "least_misery") {
    return Math.min(...scores);
  }
  return scores.reduce((total, score) => total + score, 0) / scores.length;
}

function dishReasons(
  exclusionCount: number,
  memberScores: Record<string, number>,
  servings: number,
  groupSize: number,
  scale: number,
): string[] {
  const reasons: string[] = [];
  if (exclusionCount > 0) {
    reasons.push(`Free of everyone's exclusions (${exclusionCount})`);
  }
  const scores = Object.values(memberScores);
  if (scores.length > 0) {
    reasons.push(`Fits every member: lowest match ${formatPercent(Math.min(...scores))}`);
  }
  reasons.push(
    scale === 1
      ? `Serves ${servings}, enough for ${groupSize}`
      : `Serves ${servings}: make it x${scale} for ${groupSize}`,
  );
  return reasons;
}

export function groupPlan(request: z.infer<typeof groupPlanRequestSchema>): GroupPlanResponse {
  const exclusions = combinedExclusions(request);
  const constraints: Constraints = resolveConstraints(
    { ...request.constraints, excludedIngredients: exclusions },
    MEAL_CATEGORIES,
  );
  const preferences = request.members.flatMap((member) => {
    const preference = memberPreference(member);
    return preference === null ? [] : [{ name: member.name, preference }];
  });
  const fallback = knowledgeModel({ constraints, targets: {}, weights: DEFAULT_WEIGHTS });
  const preferenceOf = (recipe: RecipeDetail) =>
    preferences.length === 0
      ? fallback.score(recipe).total
      : aggregate(
          preferences.map(({ preference }) => preference(recipe)),
          request.aggregation,
        );
  const ratingWeight = request.ratingWeight ?? DEFAULT_RATING_WEIGHT;
  const candidates = candidateRecipes(constraints, ALLOW_EVERY_RECIPE);
  const scoreOf = (recipe: RecipeDetail) => blendWithRating(preferenceOf(recipe), recipe, ratingWeight);
  const chosen = chooseDishes(shortlist(candidates, scoreOf, GROUP_SHORTLIST_SIZE), request.dishes);
  const relaxations =
    chosen.length < request.dishes ? findRelaxations(constraints, ALLOW_EVERY_RECIPE, request.dishes) : [];
  return {
    dishes: chosen.map(({ recipe, base }) => {
      const scale = Math.max(1, Math.ceil(request.groupSize / recipe.servings));
      const memberScores = Object.fromEntries(preferences.map(({ name, preference }) => [name, preference(recipe)]));
      return {
        recipe: recipeSummary(recipe, constraints.portionGrams),
        score: base,
        memberScores,
        servingsScale: scale,
        reasons: dishReasons(exclusions.length, memberScores, recipe.servings, request.groupSize, scale),
      };
    }),
    combinedExclusions: exclusions,
    shoppingList: buildShoppingList(chosen.map((candidate) => candidate.recipe)),
    feasibleCount: candidates.length,
    applied: appliedConstraints(constraints),
    relaxations,
  };
}
