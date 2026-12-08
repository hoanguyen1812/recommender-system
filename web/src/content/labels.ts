import type { Algorithm } from "@/lib/api/schemas";

export interface MethodLabel {
  name: string;
  summary: string;
  glossaryId: GlossaryId;
}

export type GlossaryId =
  | "fits-your-limits"
  | "closest-match"
  | "uses-most-of-what-you-have"
  | "similar-ingredient-mix"
  | "closest-match-ratings"
  | "highest-rated"
  | "random-pick"
  | "yardstick"
  | "match-score"
  | "try-this-change"
  | "keep-everyone-happy"
  | "reuse-ingredients"
  | "goals-and-limits"
  | "per-100-g"
  | "basics"
  | "dish-type"
  | "people-like-you";

const METHOD_LABELS: Record<string, MethodLabel> = {
  knowledge_based: {
    name: "Fits your limits",
    summary: "Keeps only recipes that meet every limit you set, then puts those closest to your goals first.",
    glossaryId: "fits-your-limits",
  },
  content_based: {
    name: "Closest match",
    summary: "Finds the recipes closest to what you give it: your ingredients or a recipe you like.",
    glossaryId: "closest-match",
  },
  content_coverage: {
    name: "Uses most of what you have",
    summary: "Ranks recipes by how much of each recipe you already have.",
    glossaryId: "uses-most-of-what-you-have",
  },
  content_tfidf: {
    name: "Similar ingredient mix",
    summary: "Shared rare ingredients count more than common ones like butter or flour.",
    glossaryId: "similar-ingredient-mix",
  },
  hybrid: {
    name: "Closest match + ratings",
    summary: "Closest match, nudged slightly toward recipes that cooks rated highly.",
    glossaryId: "closest-match-ratings",
  },
  top_rated: {
    name: "Highest rated",
    summary: "Best average rating first, ignoring what you asked for. Used as a yardstick.",
    glossaryId: "highest-rated",
  },
  random: {
    name: "Random pick",
    summary: "Recipes picked at random: the yardstick every method should beat.",
    glossaryId: "random-pick",
  },
};

export const RECOMMENDED_METHOD = "content_based";

export function methodLabel(algorithmId: string, fallbackName = algorithmId): MethodLabel {
  return METHOD_LABELS[algorithmId] ?? { name: fallbackName, summary: "", glossaryId: "closest-match" };
}

export function methodName(algorithmId: string): string {
  return methodLabel(algorithmId).name;
}

export function isYardstick(algorithm: Pick<Algorithm, "family">): boolean {
  return algorithm.family === "baseline";
}

const BREAKDOWN_LABELS: Record<string, string> = {
  ingredients: "Ingredients",
  description: "Description",
  category: "Dish type",
  nutrition: "Nutrition",
  content: "Overall match",
  rating: "Rating",
  pantry_share: "Your ingredients used",
  recipe_share: "Recipe you already have",
  dice: "Balance of both",
  tfidf: "Shared ingredients",
  coverage: "Recipe you already have",
};

export function breakdownLabel(key: string): string {
  return BREAKDOWN_LABELS[key] ?? key.replaceAll("_", " ");
}

export type MatchLevel = "High" | "Medium" | "Low";

const HIGH_MATCH = 0.5;
const MEDIUM_MATCH = 0.25;

export function matchLevel(score: number): MatchLevel {
  if (score >= HIGH_MATCH) {
    return "High";
  }
  if (score >= MEDIUM_MATCH) {
    return "Medium";
  }
  return "Low";
}
