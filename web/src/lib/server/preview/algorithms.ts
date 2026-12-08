import { algorithmsSchema, type Algorithm } from "@/lib/api/schemas";

export const PREVIEW_ALGORITHMS: Algorithm[] = algorithmsSchema.parse([
  {
    id: "random",
    name: "Random",
    family: "baseline",
    description: "Uniformly random feasible recipes. The lower bound every model must beat.",
    useCases: ["weekly_plan", "pantry", "similar", "group", "constraints"],
  },
  {
    id: "top_rated",
    name: "Top rated",
    family: "baseline",
    description:
      "Feasible recipes ordered by average rating, unrated last. The closest thing to a popularity baseline this dataset allows.",
    useCases: ["weekly_plan", "pantry", "similar", "group", "constraints"],
  },
  {
    id: "knowledge_based",
    name: "Knowledge-based",
    family: "knowledge_based",
    description:
      "Keeps only recipes that meet every stated limit, then ranks them with a multi-attribute utility: nutrients nearer your targets and shorter cooking times score higher. Suggests the smallest relaxation when nothing fits.",
    useCases: ["constraints", "weekly_plan", "group"],
  },
  {
    id: "content_based",
    name: "Content-based",
    family: "content_based",
    description:
      "Pantry: Dice overlap between your ingredients and each recipe's, which balances how much of your list a recipe uses with how much of the recipe you already have. Similar recipes: a weighted mix of ingredient TF-IDF, description TF-IDF, category and nutrition similarity.",
    useCases: ["pantry", "similar", "group"],
  },
  {
    id: "content_coverage",
    name: "Content-based (coverage)",
    family: "content_based",
    description: "Share of each recipe's ingredients you already have, ties broken by Dice.",
    useCases: ["pantry"],
  },
  {
    id: "content_tfidf",
    name: "Content-based (TF-IDF)",
    family: "content_based",
    description: "Cosine similarity between TF-IDF vectors of your pantry and each recipe.",
    useCases: ["pantry"],
  },
  {
    id: "hybrid",
    name: "Hybrid (content + rating)",
    family: "hybrid",
    description:
      "Cascade then weighted: your limits filter the catalog, the content-based score ranks what is left, and the average rating is blended in with a small weight.",
    useCases: ["pantry", "similar"],
  },
]);
