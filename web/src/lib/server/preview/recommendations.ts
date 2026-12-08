import type { z } from "zod";

import type { ConstraintSearchResponse, PantryResponse, SimilarResponse } from "@/lib/api/schemas";

import { findRecipe, nonStapleIngredients, recipeSummary } from "./catalog";
import {
  ALLOW_EVERY_RECIPE,
  allowAllExcept,
  appliedConstraints,
  candidateRecipes,
  resolveConstraints,
  type Constraints,
} from "./constraints";
import { notFound, unprocessable } from "./errors";
import {
  constraintModel,
  pantryModel,
  rankTopK,
  requireAlgorithm,
  resolveIngredients,
  similarModel,
  type Ranked,
} from "./models";
import { findRelaxations } from "./relaxation";
import type { constraintSearchRequestSchema, pantryRequestSchema, similarParamsSchema } from "./requests";
import { isStaple } from "./text";

interface PantryTerms {
  resolved: string[];
  unknown: string[];
  ignoredStaples: string[];
}

function splitPantryTerms(terms: readonly string[]): PantryTerms {
  const split: PantryTerms = { resolved: [], unknown: [], ignoredStaples: [] };
  for (const term of terms) {
    const lowered = term.toLowerCase();
    if (isStaple(lowered)) {
      split.ignoredStaples.push(lowered);
      continue;
    }
    const matches = resolveIngredients([lowered]);
    if (matches.length === 0) {
      split.unknown.push(lowered);
    }
    for (const name of matches) {
      if (!split.resolved.includes(name)) {
        split.resolved.push(name);
      }
    }
  }
  return split;
}

function noIngredientsMessage(terms: PantryTerms): string {
  if (terms.unknown.length > 0) {
    return `None of these ingredients are in the catalog: ${terms.unknown.join(", ")}`;
  }
  return "Add at least one ingredient other than salt, pepper or water";
}

function recommendationItem(ranked: Ranked, constraints: Constraints) {
  return {
    recipe: recipeSummary(ranked.recipe, constraints.portionGrams),
    score: ranked.score,
    reasons: ranked.reasons,
    breakdown: ranked.breakdown,
  };
}

export function pantryRecommendations(request: z.infer<typeof pantryRequestSchema>): PantryResponse {
  requireAlgorithm(request.algorithm, "pantry");
  const terms = splitPantryTerms(request.ingredients);
  if (terms.resolved.length === 0) {
    throw unprocessable("unknown_ingredients", noIngredientsMessage(terms));
  }
  const constraints = resolveConstraints(request.constraints);
  const candidates = candidateRecipes(constraints, ALLOW_EVERY_RECIPE);
  const ranked = rankTopK(candidates, pantryModel(request.algorithm, terms.resolved), request.k);
  const pantry = new Set(terms.resolved);
  return {
    algorithm: request.algorithm,
    resolvedIngredients: terms.resolved,
    unknownIngredients: terms.unknown,
    ignoredStaples: terms.ignoredStaples,
    applied: appliedConstraints(constraints),
    items: ranked.map((entry) => {
      const needed = nonStapleIngredients(entry.recipe);
      return {
        ...recommendationItem(entry, constraints),
        matchedIngredients: needed.filter((name) => pantry.has(name)),
        missingIngredients: needed.filter((name) => !pantry.has(name)),
      };
    }),
  };
}

export function similarRecipes(recipeId: number, params: z.infer<typeof similarParamsSchema>): SimilarResponse {
  const seed = findRecipe(recipeId);
  if (!seed) {
    throw notFound(`Recipe ${recipeId} does not exist`);
  }
  requireAlgorithm(params.algorithm, "similar");
  const constraints = resolveConstraints({
    portionGrams: params.portionGrams,
    maxDurationMinutes: params.maxDurationMinutes,
    kcal: { maximum: params.maxKcal },
    protein: { minimum: params.minProtein },
    excludedIngredients: params.exclude,
    categories: params.categories,
  });
  const candidates = candidateRecipes(constraints, allowAllExcept(seed.id));
  const ranked = rankTopK(candidates, similarModel(params.algorithm, seed), params.k);
  const seedIngredients = new Set(nonStapleIngredients(seed));
  return {
    algorithm: params.algorithm,
    seed: recipeSummary(seed, constraints.portionGrams),
    applied: appliedConstraints(constraints),
    items: ranked.map((entry) => ({
      ...recommendationItem(entry, constraints),
      sharedIngredients: nonStapleIngredients(entry.recipe).filter((name) => seedIngredients.has(name)),
    })),
  };
}

export function constraintSearch(request: z.infer<typeof constraintSearchRequestSchema>): ConstraintSearchResponse {
  requireAlgorithm(request.algorithm, "constraints");
  const constraints = resolveConstraints(request.constraints);
  const query = { constraints, targets: request.targets, weights: request.weights };
  const candidates = candidateRecipes(constraints, ALLOW_EVERY_RECIPE);
  const ranked = rankTopK(candidates, constraintModel(request.algorithm, query), request.k);
  const relaxations = ranked.length < request.k ? findRelaxations(constraints, ALLOW_EVERY_RECIPE, request.k) : [];
  return {
    algorithm: request.algorithm,
    feasibleCount: candidates.length,
    applied: appliedConstraints(constraints),
    items: ranked.map((entry) => recommendationItem(entry, constraints)),
    relaxations,
  };
}
