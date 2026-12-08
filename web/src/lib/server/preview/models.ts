import type { RecipeDetail, UseCase } from "@/lib/api/schemas";

import { INGREDIENT_VOCABULARY, nonStapleIngredients, perPortion, PREVIEW_ALGORITHMS, ratingQuality } from "./catalog";
import { countLimits, NUTRIENT_UNITS, type Constraints, type NutrientName } from "./constraints";
import { unprocessable } from "./errors";
import {
  cosine,
  descriptionVector,
  euclideanDistance,
  INGREDIENT_WEIGHTS,
  ingredientVector,
  nutritionProfile,
  weightedVector,
} from "./features";
import type { Targets, UtilityWeights } from "./requests";
import { countOf, formatQuantity, isStaple, listed, wholeWordPattern } from "./text";

export const DEFAULT_RATING_WEIGHT = 0.1;
const COVERAGE_TIE_BREAK = 1e-3;
const MAX_NUTRITION_DISTANCE = 2;
const SIMILAR_NUTRITION_THRESHOLD = 0.9;
const SIMILARITY_WEIGHTS = { ingredients: 0.5, description: 0.2, category: 0.1, nutrition: 0.2 };
const DURATION_REFERENCE_MINUTES = 120;
const UNKNOWN_DURATION_UTILITY = 0.5;
const MAX_KNOWLEDGE_REASONS = 3;
const MAX_CONTENT_REASONS = 2;
const UNRATED_SCORE = -1;

export type Breakdown = Record<string, number>;

export interface Scored {
  total: number;
  parts: Breakdown;
}

export interface Model {
  score: (recipe: RecipeDetail) => Scored;
  reasons: (recipe: RecipeDetail, breakdown: Breakdown) => string[];
}

export interface Ranked {
  recipe: RecipeDetail;
  score: number;
  breakdown: Breakdown;
  reasons: string[];
}

export interface UtilityQuery {
  constraints: Constraints;
  targets: Targets;
  weights: UtilityWeights;
}

export function requireAlgorithm(algorithmId: string, useCase: UseCase): void {
  const algorithm = PREVIEW_ALGORITHMS.find((candidate) => candidate.id === algorithmId);
  if (!algorithm) {
    const known = PREVIEW_ALGORITHMS.filter((candidate) => candidate.useCases.includes(useCase))
      .map((candidate) => candidate.id)
      .join(", ");
    throw unprocessable("unknown_algorithm", `Unknown algorithm '${algorithmId}'; choose one of ${known}`);
  }
  if (!algorithm.useCases.includes(useCase)) {
    throw unprocessable("unsupported_use_case", `${algorithm.name} does not support the ${useCase} use case`);
  }
}

export function rankTopK(candidates: readonly RecipeDetail[], model: Model, k: number): Ranked[] {
  const scored = candidates.map((recipe) => ({ recipe, ...model.score(recipe) }));
  scored.sort((first, second) => second.total - first.total || first.recipe.id - second.recipe.id);
  return scored.slice(0, k).map(({ recipe, total, parts }) => ({
    recipe,
    score: total,
    breakdown: parts,
    reasons: model.reasons(recipe, parts),
  }));
}

function hashText(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function randomModel(fingerprint: string): Model {
  return {
    score: (recipe) => ({ total: hashText(`${fingerprint}:${recipe.id}`) / 2 ** 32, parts: {} }),
    reasons: () => ["Random pick (baseline)"],
  };
}

function ratingReason(recipe: RecipeDetail): string {
  return recipe.rating === null ? "Not rated yet" : `Rated ${recipe.rating.toFixed(1)} out of 5`;
}

export const TOP_RATED_MODEL: Model = {
  score: (recipe) => ({ total: recipe.rating ?? UNRATED_SCORE, parts: {} }),
  reasons: (recipe) => [ratingReason(recipe)],
};

function withRating(content: Model, ratingWeight: number): Model {
  return {
    score: (recipe) => {
      const scored = content.score(recipe);
      const quality = ratingQuality(recipe);
      const total = (1 - ratingWeight) * scored.total + ratingWeight * quality;
      return { total, parts: { ...scored.parts, content: scored.total, rating: quality } };
    },
    reasons: (recipe, breakdown) => [
      ...content.reasons(recipe, breakdown).slice(0, MAX_CONTENT_REASONS),
      ratingReason(recipe),
    ],
  };
}

export function resolveIngredients(terms: readonly string[]): string[] {
  const resolved = new Set<string>();
  for (const term of terms) {
    const cleaned = term.trim().toLowerCase();
    const pattern = wholeWordPattern(cleaned);
    const matches = INGREDIENT_VOCABULARY.has(cleaned)
      ? [cleaned]
      : [...INGREDIENT_VOCABULARY].filter((name) => pattern.test(name));
    matches.filter((name) => !isStaple(name)).forEach((name) => resolved.add(name));
  }
  return [...resolved];
}

type PantryScoring = "dice" | "coverage" | "tfidf";

function pantryContentModel(pantry: readonly string[], scoring: PantryScoring): Model {
  const pantrySet = new Set(pantry);
  const pantryVector = weightedVector(pantry, INGREDIENT_WEIGHTS);
  return {
    score: (recipe) => {
      const ingredients = new Set(nonStapleIngredients(recipe));
      const overlap = [...ingredients].filter((name) => pantrySet.has(name)).length;
      const pantryShare = pantrySet.size > 0 ? overlap / pantrySet.size : 0;
      const recipeShare = ingredients.size > 0 ? overlap / ingredients.size : 0;
      const sizes = ingredients.size + pantrySet.size;
      const dice = sizes > 0 ? (2 * overlap) / sizes : 0;
      const parts: Breakdown = { pantry_share: pantryShare, recipe_share: recipeShare, dice };
      if (scoring === "tfidf") {
        parts.tfidf = cosine(pantryVector, ingredientVector(recipe));
        return { total: parts.tfidf, parts };
      }
      if (scoring === "coverage") {
        return { total: recipeShare + COVERAGE_TIE_BREAK * dice, parts };
      }
      return { total: dice, parts };
    },
    reasons: (recipe) => pantryReasons(recipe, pantrySet),
  };
}

function pantryReasons(recipe: RecipeDetail, pantry: ReadonlySet<string>): string[] {
  const ingredients = nonStapleIngredients(recipe);
  const have = ingredients.filter((name) => pantry.has(name));
  const missing = ingredients.filter((name) => !pantry.has(name));
  if (have.length === 0) {
    return ["Uses none of your ingredients"];
  }
  const reasons = [`Uses ${have.length} of your ${countOf(pantry.size, "ingredient")}: ${listed(have)}`];
  if (missing.length > 0) {
    reasons.push(`You still need ${missing.length}: ${listed(missing)}`);
  } else {
    reasons.push("You have every ingredient apart from staples");
  }
  return reasons;
}

export function pantryModel(algorithmId: string, pantry: readonly string[]): Model {
  switch (algorithmId) {
    case "content_coverage":
      return pantryContentModel(pantry, "coverage");
    case "content_tfidf":
      return pantryContentModel(pantry, "tfidf");
    case "hybrid":
      return withRating(pantryContentModel(pantry, "dice"), DEFAULT_RATING_WEIGHT);
    case "random":
      return randomModel(`pantry:${[...pantry].sort().join("|")}`);
    case "top_rated":
      return TOP_RATED_MODEL;
    default:
      return pantryContentModel(pantry, "dice");
  }
}

function similarityParts(seed: RecipeDetail, recipe: RecipeDetail): Breakdown {
  const distance = euclideanDistance(nutritionProfile(seed), nutritionProfile(recipe));
  return {
    ingredients: cosine(ingredientVector(seed), ingredientVector(recipe)),
    description: cosine(descriptionVector(seed), descriptionVector(recipe)),
    category: seed.category === recipe.category ? 1 : 0,
    nutrition: 1 - distance / MAX_NUTRITION_DISTANCE,
  };
}

function similarityReasons(seed: RecipeDetail, recipe: RecipeDetail, breakdown: Breakdown): string[] {
  const seedIngredients = new Set(nonStapleIngredients(seed));
  const shared = nonStapleIngredients(recipe).filter((name) => seedIngredients.has(name));
  const reasons: string[] = [];
  if (shared.length > 0) {
    reasons.push(`Shares ${countOf(shared.length, "ingredient")} with ${seed.name}: ${listed(shared)}`);
  }
  if (breakdown.category === 1) {
    reasons.push(`Also in ${recipe.category}`);
  }
  if ((breakdown.nutrition ?? 0) >= SIMILAR_NUTRITION_THRESHOLD) {
    reasons.push("Similar nutrition per 100 g");
  }
  return reasons.length > 0 ? reasons : ["Similar description"];
}

export function similarityModel(seed: RecipeDetail): Model {
  return {
    score: (recipe) => {
      const parts = similarityParts(seed, recipe);
      const total =
        SIMILARITY_WEIGHTS.ingredients * parts.ingredients +
        SIMILARITY_WEIGHTS.description * parts.description +
        SIMILARITY_WEIGHTS.category * parts.category +
        SIMILARITY_WEIGHTS.nutrition * parts.nutrition;
      return { total, parts };
    },
    reasons: (recipe, breakdown) => similarityReasons(seed, recipe, breakdown),
  };
}

export function similarModel(algorithmId: string, seed: RecipeDetail): Model {
  switch (algorithmId) {
    case "hybrid":
      return withRating(similarityModel(seed), DEFAULT_RATING_WEIGHT);
    case "random":
      return randomModel(`similar:${seed.id}`);
    case "top_rated":
      return TOP_RATED_MODEL;
    default:
      return similarityModel(seed);
  }
}

function nearerIsBetter(value: number, target: number): number {
  const tolerance = Math.max(target, 1);
  return Math.min(Math.max(1 - Math.abs(value - target) / tolerance, 0), 1);
}

function lessIsBetter(value: number | null, reference: number): number {
  if (value === null) {
    return UNKNOWN_DURATION_UTILITY;
  }
  return Math.min(Math.max(1 - value / reference, 0), 1);
}

export function activeTargets(targets: Targets): [NutrientName, number][] {
  const names: NutrientName[] = ["kcal", "protein", "carbohydrates", "fat"];
  return names.flatMap((name) => {
    const target = targets[name];
    return target == null ? [] : [[name, target] as [NutrientName, number]];
  });
}

function utilityParts(query: UtilityQuery, recipe: RecipeDetail): Breakdown {
  const portion = perPortion(recipe, query.constraints.portionGrams);
  const parts: Breakdown = {};
  for (const [nutrient, target] of activeTargets(query.targets)) {
    parts[nutrient] = nearerIsBetter(portion[nutrient], target);
  }
  const reference = query.constraints.maxDurationMinutes ?? DURATION_REFERENCE_MINUTES;
  parts.duration = lessIsBetter(recipe.durationMinutes, reference);
  return parts;
}

function weightedTotal(parts: Breakdown, weights: UtilityWeights): number {
  const entries = Object.entries(parts) as [keyof UtilityWeights, number][];
  const totalWeight = entries.reduce((total, [name]) => total + weights[name], 0);
  if (totalWeight <= 0) {
    return 0;
  }
  return entries.reduce((total, [name, value]) => total + weights[name] * value, 0) / totalWeight;
}

function limitReason(constraints: Constraints): string[] {
  const limitCount = countLimits(constraints);
  if (limitCount === 1) {
    return ["Meets your limit"];
  }
  return limitCount > 1 ? [`Meets all ${limitCount} of your limits`] : [];
}

function targetReasons(query: UtilityQuery, recipe: RecipeDetail): string[] {
  const portion = perPortion(recipe, query.constraints.portionGrams);
  return activeTargets(query.targets).map(
    ([nutrient, target]) =>
      `${formatQuantity(portion[nutrient])} ${NUTRIENT_UNITS[nutrient]} per portion (target ${formatQuantity(target)})`,
  );
}

function durationReason(query: UtilityQuery, recipe: RecipeDetail): string {
  if (recipe.durationMinutes === null) {
    return "Cooking time not given";
  }
  const limit = query.constraints.maxDurationMinutes;
  const suffix = limit === null ? "" : ` (limit ${formatQuantity(limit)})`;
  return `Ready in ${formatQuantity(recipe.durationMinutes)} min${suffix}`;
}

export function knowledgeReasons(query: UtilityQuery, recipe: RecipeDetail): string[] {
  return [...limitReason(query.constraints), ...targetReasons(query, recipe), durationReason(query, recipe)].slice(
    0,
    MAX_KNOWLEDGE_REASONS,
  );
}

export function knowledgeModel(query: UtilityQuery): Model {
  return {
    score: (recipe) => {
      const parts = utilityParts(query, recipe);
      return { total: weightedTotal(parts, query.weights), parts };
    },
    reasons: (recipe) => knowledgeReasons(query, recipe),
  };
}

export function constraintModel(algorithmId: string, query: UtilityQuery): Model {
  switch (algorithmId) {
    case "random":
      return randomModel(`constraints:${JSON.stringify(query)}`);
    case "top_rated":
      return TOP_RATED_MODEL;
    default:
      return knowledgeModel(query);
  }
}
