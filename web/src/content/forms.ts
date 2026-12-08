export const LIMIT_COPY = {
  noLimit: "Any",
  cookingTime: "Cooking time, no more than",
  calories: "Calories per portion, no more than",
  protein: "Protein per portion, at least",
  carbs: "Carbs per portion, no more than",
  fat: "Fat per portion, no more than",
  portion: "Portion size",
  portionHint: "Nutrition is listed per 100 g. We scale it to this portion.",
  neverInclude: "Never include",
  neverIncludePlaceholder: "e.g. peanut, mushroom",
  dishType: "Dish type",
  anyDishType: "Any dish type.",
  someDishTypes: "Only the dish types you picked.",
} as const;

export const PLANNER_COPY = {
  settingsTitle: "Your week",
  meals: "Meals",
  reuse: {
    label: "Reuse ingredients",
    hint: "Meals that share ingredients mean a shorter shopping list.",
    options: [
      { value: 0, label: "Off" },
      { value: 0.3, label: "A little" },
      { value: 0.6, label: "A lot" },
    ],
  },
  nutritionToggle: "Nutrition goals and limits",
  goals: {
    title: "Goals",
    hint: "We prefer meals close to these. A meal can be a little above or below.",
    calories: "Calories per portion, aim for",
    protein: "Protein per portion, aim for",
    none: "No goal",
  },
  limits: {
    title: "Limits",
    hint: "Every meal must stay within these.",
  },
  editSettings: "Change your week",
  hideSettings: "Hide settings",
  summary: {
    fitting: "Recipes that fit your limits",
    shared: "Ingredients used in more than one meal",
    toBuy: "{count} items to buy",
    average: "Average per portion",
    protein: "{grams} g protein",
  },
  noMeals: {
    title: "No meals fit these limits",
    body: "Loosen a limit or allow more dish types.",
  },
  resultsLabel: "Your plan",
  mealsLabel: "Planned meals",
} as const;

export const PRESET_COPY = {
  names: {
    busyWeekday: "Busy weekday, high protein",
    lightAndQuick: "Light and quick",
    weekendForFour: "Weekend for 4, nut and dairy free",
  },
  groupLabel: "Starting points",
  reset: "Clear all",
} as const;

export const PICKER_COPY = {
  add: "Add “{name}”",
  remove: "Remove {name}",
  recipeCount: "{count} recipes",
  withAlias: "{name} ({alias})",
} as const;

export const GROUP_COPY = {
  errors: {
    missingName: "Give everyone a name.",
    duplicateName: "Names must be different.",
  },
  mealTitle: "The meal",
  people: "People eating",
  dishes: "Dishes",
  balance: {
    label: "How to balance tastes",
    options: [
      {
        value: "least_misery",
        label: "Keep everyone happy",
        hint: "Picks dishes that even the least keen person likes.",
      },
      {
        value: "average",
        label: "Best on average",
        hint: "Picks dishes with the best average match. One person may like them less.",
      },
    ],
  },
  member: {
    name: "Name",
    cantEat: "Can't eat",
    cantEatPlaceholder: "e.g. peanut, milk",
    favouriteIngredient: "Favourite ingredient",
    favouriteRecipe: "Favourite recipe",
    favouriteRecipeLabel: "Favourite recipe of {name}",
    optional: "Optional",
    thisPerson: "this person",
    remove: "Remove {name}",
    add: "Add a person",
    peopleLabel: "People",
  },
  tiles: {
    fitting: "Recipes everyone can eat",
    avoided: "Ingredients avoided",
    avoidedHint: "From everyone's “Can't eat”",
  },
  noFavourites:
    "Nobody has a favourite yet, so these are quick dishes everyone can eat. Add a favourite to tailor the menu.",
  makeMore: "Make ×{scale}",
  fitLabel: "How well it fits each person",
  fitFor: "Fit for {name}",
  start: {
    title: "Who's coming?",
    body: "Give everyone a different name to see a menu they can all eat.",
  },
  menuLabel: "Shared menu",
  resultsLabel: "Group menu",
} as const;

export const SHOPPING_COPY = {
  title: "Shopping list",
  count: "{count} ingredients.",
  shared: "{count} used in more than one {dish}.",
  basics: "Basics like salt and water are left out.",
  inMany: "in {count} {dishes}",
} as const;
