export interface PageCopy {
  navLabel: string;
  title: string;
  intro: string;
  hint: string;
}

export const SITE_COPY = {
  name: "Recipe Recommender",
  tagline: "Preview with sample recipes",
  metaDescription:
    "Find recipes that fit your week, your fridge and your guests, and see how the suggestions are made.",
  searchButton: "Search recipes and pages…",
  searchPlaceholder: "Type a page or recipe name…",
  searchTitle: "Search",
  searchDescription: "Jump to a page, open a recipe or change the theme",
  searchLabel: "Search pages, recipes and themes",
  searchEmpty: "Nothing matches. Try a shorter word.",
  searching: "Searching…",
  searchUnavailable: "Recipe search isn't available right now.",
} as const;

export const PAGES = {
  home: {
    navLabel: "Home",
    title: "Find recipes that fit your life",
    intro:
      "Tell us your limits, what's in your fridge or who's coming to eat. We suggest real Allrecipes recipes and explain every choice.",
    hint: "Start here",
  },
  recipes: {
    navLabel: "Browse recipes",
    title: "Browse recipes",
    intro: "Search the collection, then open a recipe to see more like it.",
    hint: "Search and open any recipe",
  },
  planner: {
    navLabel: "Plan your week",
    title: "Plan your week",
    intro: "Set your limits and goals. Every meal fits them, meals reuse ingredients, and you get one shopping list.",
    hint: "Meals that fit your limits, one shopping list",
  },
  kitchen: {
    navLabel: "My kitchen",
    title: "My kitchen",
    intro: "Your recent fridge searches and saved weekly plans, ready to reuse.",
    hint: "Saved searches and plans",
  },
  pantry: {
    navLabel: "Cook from your fridge",
    title: "Cook from your fridge",
    intro:
      "List what you have. We sort recipes into ones you can cook now, ones that need one or two things, and the rest.",
    hint: "What can I cook right now?",
  },
  group: {
    navLabel: "Cook for a group",
    title: "Cook for a group",
    intro:
      "Add everyone who's eating, what they can't eat and what they like. Every dish avoids what anyone can't eat.",
    hint: "One shared menu for different needs",
  },
  compare: {
    navLabel: "Compare methods",
    title: "Compare methods",
    intro: "See how three methods answer the same question. Recipes picked by more than one are highlighted.",
    hint: "The same question, three methods side by side",
  },
  about: {
    navLabel: "How it works",
    title: "How it works",
    intro: "How the suggestions are made, what the words mean, and what the data can't tell us.",
    hint: "Methods, glossary and limits",
  },
  admin: {
    navLabel: "Stored data",
    title: "Stored data",
    intro:
      "What the database holds: activity, preferences, saved searches and plans, recipe features and the knowledge base.",
    hint: "Admin view of the database",
  },
} satisfies Record<string, PageCopy>;

export const NAV_GROUPS = {
  start: "Start",
  suggestions: "Get suggestions",
  understand: "Understand",
  admin: "Admin",
} as const;

export const OVERVIEW_COPY = {
  tasksHeading: "Other ways to find recipes",
  tasks: [
    { href: "/planner", cta: "Plan meals" },
    { href: "/group", cta: "Build a menu" },
    { href: "/recipes", cta: "Browse" },
  ],
  collectionHeading: "About the recipes",
  kpis: {
    recipes: { label: "Recipes", hint: "From Allrecipes, cleaned up" },
    ingredients: { label: "Different ingredients", hint: "Across all recipes" },
    rating: { label: "Average rating", hint: "{share} of recipes have a rating" },
    time: { label: "Typical cooking time", hint: "{share} of recipes list a time" },
    calories: { label: "Typical calories", hint: "Per 100 g of food" },
    dishTypes: { label: "Dish types", hint: "Main, Dessert, Salad and more" },
  },
  charts: {
    countLabel: "Recipes",
    dishTypes: { title: "Recipes by dish type", description: "Most recipes are mains, desserts or baked goods." },
    ingredients: { title: "Most used ingredients", description: "Basics like salt and water are left out." },
    rating: { title: "Ratings", description: "{unrated} recipes have no rating (grey). Most ratings are high." },
    time: {
      title: "Cooking time",
      description: "About a third of recipes don't list a time. They are skipped when you set a time limit.",
    },
    calories: { title: "Calories per 100 g", description: "We scale these to your portion size." },
  },
} as const;

export function fillTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, key: string) => values[key] ?? placeholder);
}
