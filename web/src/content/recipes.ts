export const EXPLORER_COPY = {
  searchLabel: "Search by name",
  searchPlaceholder: "e.g. lasagna, chicken curry",
  dishType: "Dish type",
  allDishTypes: "All dish types",
  sortLabel: "Sort by",
  sorts: {
    relevance: "Best match",
    rating: "Highest rated",
    duration: "Quickest",
    name: "Name",
  },
  kcalPerHundredGrams: "{kcal} kcal / 100 g",
  count: "{count} recipes",
  updating: " · updating…",
  noResults: { title: "No recipes match", body: "Try fewer words or another dish type." },
  pagesLabel: "Pages",
  previous: "Previous",
  next: "Next",
  pageOf: "Page {page} of {count}",
} as const;

export const DETAIL_COPY = {
  back: "All recipes",
  ingredientCount: "{count} ingredients",
  viewSource: "View on Allrecipes",
  ingredients: "Ingredients",
  nutrition: "Nutrition",
  directions: "Directions",
  nutrient: "Nutrient",
  perHundredGrams: "Per 100 g",
  perPortion: "Per {grams} g portion",
  nutrients: { kcal: "Calories", protein: "Protein", carbohydrates: "Carbs", fat: "Fat" },
  notFound: {
    title: "This recipe isn't in the collection",
    body: "It may have been left out when the data was cleaned.",
    action: "Browse recipes",
  },
  pageTitle: "Recipe",
} as const;

export const SIMILAR_COPY = {
  title: "More like this",
  intro: "Recipes with similar ingredients, description, dish type and nutrition. The name is never used.",
  keepLimits: "Only as quick and light as this one",
  keepLimitsHint: "Hide recipes that take longer or have more calories per portion.",
  whyItMatches: "Why it matches",
  noResults: "No similar recipe is as quick and light as this one. Turn the switch off to see more.",
} as const;
