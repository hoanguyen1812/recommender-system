import type { RecipeDetail } from "@/lib/api/schemas";

import { nonStapleIngredients, PREVIEW_RECIPES } from "./catalog";
import { NUTRIENT_NAMES } from "./constraints";

export type SparseVector = ReadonlyMap<string, number>;

const MIN_WORD_LENGTH = 3;

const STOP_WORDS = new Set(
  "the and for with this that you your are was but not have has from its it's all can will make made into than then they them our out one two use uses using just also very more most like".split(
    " ",
  ),
);

function documentFrequencies(documents: readonly string[][]): Map<string, number> {
  const frequencies = new Map<string, number>();
  for (const terms of documents) {
    for (const term of new Set(terms)) {
      frequencies.set(term, (frequencies.get(term) ?? 0) + 1);
    }
  }
  return frequencies;
}

function smoothInverseFrequencies(documents: readonly string[][]): Map<string, number> {
  const total = documents.length;
  const weights = new Map<string, number>();
  for (const [term, frequency] of documentFrequencies(documents)) {
    weights.set(term, Math.log((1 + total) / (1 + frequency)) + 1);
  }
  return weights;
}

function normalised(vector: Map<string, number>): SparseVector {
  const length = Math.sqrt([...vector.values()].reduce((total, value) => total + value * value, 0));
  if (length === 0) {
    return vector;
  }
  return new Map([...vector.entries()].map(([term, value]) => [term, value / length]));
}

export function weightedVector(
  terms: readonly string[],
  inverseFrequencies: ReadonlyMap<string, number>,
): SparseVector {
  const counts = new Map<string, number>();
  for (const term of terms) {
    const weight = inverseFrequencies.get(term);
    if (weight !== undefined) {
      counts.set(term, (counts.get(term) ?? 0) + weight);
    }
  }
  return normalised(counts);
}

export function cosine(first: SparseVector, second: SparseVector): number {
  const [smaller, larger] = first.size <= second.size ? [first, second] : [second, first];
  let total = 0;
  for (const [term, value] of smaller) {
    total += value * (larger.get(term) ?? 0);
  }
  return total;
}

function descriptionWords(description: string): string[] {
  const words = description.toLowerCase().match(/[a-z]+/g) ?? [];
  return words.filter((word) => word.length >= MIN_WORD_LENGTH && !STOP_WORDS.has(word));
}

const ingredientDocuments = PREVIEW_RECIPES.map((recipe) => [...new Set(nonStapleIngredients(recipe))]);
const descriptionDocuments = PREVIEW_RECIPES.map((recipe) => descriptionWords(recipe.description));

export const INGREDIENT_WEIGHTS = smoothInverseFrequencies(ingredientDocuments);
const DESCRIPTION_WEIGHTS = smoothInverseFrequencies(descriptionDocuments);

const ingredientVectors = new Map(
  PREVIEW_RECIPES.map((recipe, index) => [recipe.id, weightedVector(ingredientDocuments[index], INGREDIENT_WEIGHTS)]),
);
const descriptionVectors = new Map(
  PREVIEW_RECIPES.map((recipe, index) => [recipe.id, weightedVector(descriptionDocuments[index], DESCRIPTION_WEIGHTS)]),
);

const EMPTY_VECTOR: SparseVector = new Map();

export function ingredientVector(recipe: RecipeDetail): SparseVector {
  return ingredientVectors.get(recipe.id) ?? EMPTY_VECTOR;
}

export function descriptionVector(recipe: RecipeDetail): SparseVector {
  return descriptionVectors.get(recipe.id) ?? EMPTY_VECTOR;
}

function nutrientBounds() {
  return NUTRIENT_NAMES.map((nutrient) => {
    const values = PREVIEW_RECIPES.map((recipe) => recipe.perHundredGrams[nutrient]);
    return { nutrient, lowest: Math.min(...values), highest: Math.max(...values) };
  });
}

const NUTRIENT_BOUNDS = nutrientBounds();

export function nutritionProfile(recipe: RecipeDetail): number[] {
  return NUTRIENT_BOUNDS.map(({ nutrient, lowest, highest }) => {
    const spread = highest - lowest || 1;
    return (recipe.perHundredGrams[nutrient] - lowest) / spread;
  });
}

export function euclideanDistance(first: readonly number[], second: readonly number[]): number {
  return Math.sqrt(first.reduce((total, value, index) => total + (value - second[index]) ** 2, 0));
}
