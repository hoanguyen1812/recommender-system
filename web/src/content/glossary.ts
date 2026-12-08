import type { GlossaryId } from "@/content/labels";

export interface GlossaryEntry {
  id: GlossaryId;
  term: string;
  technical: string;
  definition: string;
  section: GlossarySection;
}

export type GlossarySection = "Methods" | "Results and scores" | "Your settings";

export const GLOSSARY_COPY = {
  trigger: "What does “{term}” mean?",
  technical: "Technical name:",
  open: "Open the glossary",
} as const;

export const GLOSSARY_SECTIONS: GlossarySection[] = ["Methods", "Results and scores", "Your settings"];

export const GLOSSARY: GlossaryEntry[] = [
  {
    id: "fits-your-limits",
    term: "Fits your limits",
    technical: "Knowledge-based recommender (constraint filter + multi-attribute utility, MAUT)",
    definition:
      "Uses rules you set, such as a time limit or a calorie cap. Recipes that break a rule are removed; the rest are ranked by how close they come to your goals, with quicker recipes first when there are no goals.",
    section: "Methods",
  },
  {
    id: "closest-match",
    term: "Closest match",
    technical:
      "Content-based recommender (Dice overlap for ingredients; TF-IDF, category and nutrition similarity for recipes)",
    definition:
      "Compares recipes by what is in them. For your ingredients it balances how much of your list a recipe uses with how much of the recipe you already have. For a recipe you like it compares ingredients, description, dish type and nutrition.",
    section: "Methods",
  },
  {
    id: "uses-most-of-what-you-have",
    term: "Uses most of what you have",
    technical: "Content-based, recipe-side coverage (ties broken by Dice)",
    definition:
      "Ranks recipes by the share of their ingredients you already have, so you need to buy as little as possible.",
    section: "Methods",
  },
  {
    id: "similar-ingredient-mix",
    term: "Similar ingredient mix",
    technical: "Content-based, cosine similarity of TF-IDF ingredient vectors",
    definition:
      "Like Closest match, but rare ingredients you share count for more than everyday ones such as butter, flour or eggs.",
    section: "Methods",
  },
  {
    id: "closest-match-ratings",
    term: "Closest match + ratings",
    technical: "Hybrid recommender (cascade: limits filter, then weighted: 0.9 × content score + 0.1 × rating)",
    definition:
      "Starts from Closest match and gives a small bonus to recipes with good star ratings. Unrated recipes count as average.",
    section: "Methods",
  },
  {
    id: "highest-rated",
    term: "Highest rated",
    technical: "Top-rated baseline",
    definition:
      "Recipes with the best average star rating, ignoring what you asked for. It shows how far popularity alone gets you.",
    section: "Methods",
  },
  {
    id: "random-pick",
    term: "Random pick",
    technical: "Random baseline (fixed seed)",
    definition:
      "Recipes chosen at random from those that fit your limits. Every real method should do better than this.",
    section: "Methods",
  },
  {
    id: "yardstick",
    term: "Yardstick",
    technical: "Baseline",
    definition: "A deliberately simple method, used only to show how much better the real methods do.",
    section: "Methods",
  },
  {
    id: "people-like-you",
    term: "“People like you also liked”",
    technical: "Collaborative filtering (user-based, item-based, matrix factorisation; rating error RMSE/MAE)",
    definition:
      "Suggestions learned from what many people chose. This demo cannot do that: the recipe data has one average rating per recipe and nothing about who rated what.",
    section: "Methods",
  },
  {
    id: "match-score",
    term: "Match score",
    technical: "Recommendation score in [0, 1]",
    definition:
      "How closely a recipe matches what you asked for, shown as a percentage with High (50% or more), Medium (25–49%) or Low. Higher is better. Scores from different methods are not comparable.",
    section: "Results and scores",
  },
  {
    id: "try-this-change",
    term: "Try this change",
    technical: "Constraint relaxation (minimal relaxation, QuickXPlain-style search)",
    definition:
      "When nothing fits all your limits, the app finds the smallest changes that would give you recipes and lets you apply one with a click.",
    section: "Results and scores",
  },
  {
    id: "keep-everyone-happy",
    term: "Keep everyone happy",
    technical: "Least-misery group aggregation (the alternative is average aggregation)",
    definition:
      "A dish counts only as good as it is for the person who likes it least, so nobody gets stuck with something they dislike. “Best on average” averages everyone instead.",
    section: "Your settings",
  },
  {
    id: "reuse-ingredients",
    term: "Reuse ingredients",
    technical: "Ingredient-overlap weight λ in the greedy weekly planner",
    definition: "Prefers meals that share ingredients, so your shopping list is shorter.",
    section: "Your settings",
  },
  {
    id: "goals-and-limits",
    term: "Goals and limits",
    technical: "Soft targets (utility) vs hard constraints (filter)",
    definition:
      "A limit removes recipes that break it, such as “no more than 700 calories”. A goal only changes the order: recipes closer to “aim for 500 calories” come first.",
    section: "Your settings",
  },
  {
    id: "per-100-g",
    term: "Per 100 g",
    technical: "Nutrition values normalised per 100 g of food",
    definition:
      "The recipe data lists nutrition per 100 g. The app multiplies it by your portion size (300 g unless you change it).",
    section: "Your settings",
  },
  {
    id: "basics",
    term: "Basics",
    technical: "Pantry staples",
    definition:
      "Salt, pepper, water and similar items most kitchens have. They are left off shopping lists and do not count when matching your ingredients.",
    section: "Your settings",
  },
  {
    id: "dish-type",
    term: "Dish type",
    technical: "Derived category (keyword rules on the recipe name)",
    definition:
      "Main, Dessert, Salad and so on. The source data has no usable type, so it is worked out from words in the recipe name, and a few recipes land in the wrong one.",
    section: "Your settings",
  },
];

export function glossaryEntry(id: GlossaryId): GlossaryEntry {
  const entry = GLOSSARY.find((candidate) => candidate.id === id);
  if (!entry) {
    throw new Error(`Missing glossary entry: ${id}`);
  }
  return entry;
}

export function glossaryAnchor(id: GlossaryId): string {
  return `/about#glossary-${id}`;
}
