import type { UseCase } from "@/lib/api/schemas";

export const ABOUT_COPY = {
  methods: {
    title: "How suggestions are made",
    intro:
      "Each task uses one of these methods. You can switch method under “Method” on each page, or compare them side by side.",
    usedFor: "Used for: {tasks}",
    yardstick: "Yardstick",
    recommended: "Recommended",
    technical: "Technical detail",
    technicalName: "In the code: {name}",
  },
  explanations: {
    title: "Why each suggestion is shown",
    points: [
      "Every suggestion lists its reasons: the limits it meets, such as “Ready in 30 min or less”, or what it shares with what you gave, such as the ingredients you already have.",
      "When nothing meets every limit, you get the smallest changes that would find recipes, and you can apply one with a click.",
    ],
  },
  glossary: {
    title: "Glossary",
    intro: "What the words in the app mean, with the technical name used in the code.",
  },
  researchers: {
    title: "For researchers",
    intro: "How this preview is built, how the tasks map to the project proposal, and what the data cannot tell us.",
    architecture: "Architecture",
    architectureLabel: "Request path, from browser to preview data",
    useCases: "Tasks and the proposal's use cases",
    noPeopleLikeYou: "Why there are no “people like you” suggestions",
    noPeopleLikeYouPoints: [
      "Collaborative filtering learns from what many users rated or chose. This data set has no users: each recipe has one average rating and nothing about who gave it. With no user–item interactions there is nothing to learn from, so matrix factorisation, item-to-item neighbours on ratings and rating error (RMSE, MAE) do not apply.",
      "The project instead uses what the data does have: limits on nutrition and time (knowledge-based), ingredients, descriptions and nutrition (content-based) and the average rating as a small quality signal (hybrid).",
    ],
    limitations: "Data limitations",
    limitationPoints: {
      users:
        "The full data set has 58,424 recipes but no users, ratings by person or orders: only an average rating per recipe and no count of how many people rated it. This preview uses a sample of them.",
      ratings:
        "Only 80% of recipes have a rating. Unrated recipes are shown as unrated; Closest match + ratings treats them as average.",
      times: "Only 69% of recipes give a cooking time. When you set a time limit, recipes without a time are left out.",
      dishTypes:
        "The source's category column has one value for every recipe, so dish types are worked out from recipe names with keyword rules. Some recipes get the wrong dish type.",
      nutrition:
        "Nutrition is stored per 100 g. Per-portion values use the portion size you choose (300 g by default), not the recipe's own servings.",
    },
  },
  useCaseRows: [
    { code: "UC1", task: "Plan your week", detail: "Weekly planner with limits, goals and one shopping list" },
    { code: "UC2", task: "Cook from your fridge", detail: "Recipes you can cook now or almost now, with what to buy" },
    { code: "UC3", task: "More like this", detail: "Similar recipes, optionally with the same limits" },
    { code: "UC4", task: "Cook for a group", detail: "One shared list that respects everyone's exclusions" },
  ],
  useCaseColumns: { code: "Proposal", task: "In the app", detail: "What it does" },
  taskNames: {
    weekly_plan: "Plan your week",
    pantry: "Cook from your fridge",
    similar: "More like this",
    group: "Cook for a group",
    constraints: "Compare: your limits",
  } satisfies Record<UseCase, string>,
} as const;

export const ARCHITECTURE_LAYERS = [
  {
    title: "Browser",
    where: "Next.js pages, React, TanStack Query",
    points: ["Task pages and starting points", "Talks only to /api on the same origin"],
  },
  {
    title: "Backend for frontend",
    where: "Next.js route handlers, :3000",
    points: ["Validates every request with zod", "Same API contract the recommendation service will use"],
  },
  {
    title: "Preview engine",
    where: "Inside the route handlers",
    points: ["Simplified methods and planners", "Same reasons and change suggestions as the full version"],
  },
  {
    title: "Database",
    where: "A SQLite database on the server",
    points: [
      "Real recipes with derived dish types; the pages use a sample of them until the next phase",
      "Saved searches, weekly plans, fridge settings and an activity log for each role",
    ],
  },
];
