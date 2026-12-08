import type { FridgeWeights } from "@/lib/api/schemas";

export const FRIDGE_WEIGHTS: FridgeWeights = {
  coverage: 0.6,
  fridgeShare: 0.2,
  fewMissing: 0.15,
  quality: 0.05,
};

export const MISSING_CAP = 5;
export const ALMOST_THERE_MAX_MISSING = 2;
export const MAX_REASONS = 3;
export const MAX_SUGGESTIONS = 4;
export const QUICK_RECIPE_MINUTES = 30;

export const NOT_VEGETARIAN_WORDS: readonly string[] = [
  "chicken",
  "beef",
  "pork",
  "bacon",
  "ham",
  "sausage",
  "turkey",
  "lamb",
  "veal",
  "duck",
  "venison",
  "meat",
  "steak",
  "pepperoni",
  "salami",
  "prosciutto",
  "chorizo",
  "hot dog",
  "lard",
  "gelatin",
  "fish",
  "salmon",
  "tuna",
  "cod",
  "tilapia",
  "halibut",
  "sardine",
  "anchovy",
  "shrimp",
  "prawn",
  "crab",
  "lobster",
  "clam",
  "mussel",
  "oyster",
  "scallop",
  "seafood",
  "worcestershire sauce",
];

export const NOT_VEGAN_WORDS: readonly string[] = [
  ...NOT_VEGETARIAN_WORDS,
  "milk",
  "butter",
  "buttermilk",
  "cheese",
  "cream",
  "yogurt",
  "egg",
  "honey",
  "mayonnaise",
  "ghee",
  "whey",
  "custard",
];

export const PLANT_BASED_EXCEPTIONS: readonly string[] = [
  "peanut butter",
  "almond butter",
  "apple butter",
  "cocoa butter",
  "coconut milk",
  "coconut cream",
  "almond milk",
  "soy milk",
  "rice milk",
  "oat milk",
  "cream of tartar",
  "vegan",
  "dairy-free",
  "egg-free",
];
