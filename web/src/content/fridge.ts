import type { Diet, FridgeBucket, FridgeSort, FridgeWeights } from "@/lib/api/schemas";

export interface ExampleFridge {
  id: string;
  label: string;
  ingredients: string[];
}

export interface QuickAddGroup {
  label: string;
  ingredients: string[];
}

export interface CourseTerm {
  term: string;
  plain: string;
  source: string;
}

export const EXAMPLE_FRIDGES: ExampleFridge[] = [
  {
    id: "breakfast",
    label: "Breakfast basics",
    ingredients: ["egg", "milk", "bread", "cheddar cheese", "bacon", "banana"],
  },
  {
    id: "chicken",
    label: "Leftover chicken",
    ingredients: ["chicken", "rice", "onion", "garlic", "carrot", "soy sauce", "green onion", "broccoli"],
  },
  {
    id: "vegetarian",
    label: "Vegetarian staples",
    ingredients: [
      "tomato",
      "onion",
      "garlic",
      "pasta",
      "parmesan cheese",
      "bell pepper",
      "zucchini",
      "black bean",
      "lemon",
      "basil",
    ],
  },
];

export const QUICK_ADD_GROUPS: QuickAddGroup[] = [
  {
    label: "Dairy & eggs",
    ingredients: ["egg", "milk", "cheddar cheese", "cream cheese", "sour cream", "parmesan cheese"],
  },
  {
    label: "Vegetables",
    ingredients: ["onion", "garlic", "tomato", "carrot", "potato", "bell pepper", "broccoli", "spinach"],
  },
  { label: "Meat & fish", ingredients: ["chicken", "ground beef", "bacon", "salmon", "shrimp"] },
  { label: "Grains & pasta", ingredients: ["rice", "pasta", "bread", "flour tortilla"] },
  {
    label: "Tins & jars",
    ingredients: ["tomato sauce", "black bean", "chicken broth", "soy sauce", "coconut milk", "peanut butter"],
  },
];

export const FRIDGE_COPY = {
  hero: {
    title: "What's in your fridge?",
    subtitle: "Find recipes you can cook right now.",
    inputLabel: "Ingredients you have",
    placeholder: "Type or paste, e.g. eggs, milk, spinach",
    submit: "Find recipes",
    examplesLabel: "Or try an example fridge",
  },
  compareLink: "Compare methods on the same fridge",
  stickyBar: {
    label: "My fridge ({count})",
    empty: "My fridge is empty",
    edit: "Edit",
  },
  input: {
    title: "My fridge",
    label: "What you have",
    placeholder: "Type or paste: eggs, milk, 2 tomatoes",
    hint: "Paste a list with commas to add several at once.",
    unknown: "We couldn't find {list}. Try another name.",
    dismissUnknown: "Hide this message",
    clear: "Clear fridge",
    quickAdd: "Quick add",
    quickAddItem: "Add {name}",
    staples: {
      label: "I always have the basics",
      hint: "These never count as missing: {list}.",
      off: "Basics count as missing, like any other ingredient.",
      edit: "Change basics",
      pickerLabel: "Basics you always have",
      pickerPlaceholder: "e.g. olive oil",
      alwaysIgnored: "Salt, pepper and water never count.",
    },
  },
  filters: {
    title: "Filters",
    activeCount: "{count} on",
    avoid: "Avoid (allergies or dislikes)",
    avoidPlaceholder: "e.g. peanut, shrimp",
    avoidHint: "Recipes with these are never shown.",
    diet: "Diet",
    dietHint: "Worked out from the ingredients, so it is approximate.",
    category: "Dish type",
    anyCategory: "Any dish type",
    missing: "Missing ingredients allowed",
    missingHint: "How many things you are willing to buy.",
    clear: "Clear filters",
  },
  dietOptions: [
    { value: "any", label: "Any" },
    { value: "vegetarian", label: "Vegetarian" },
    { value: "vegan", label: "Vegan" },
  ] satisfies { value: Diet | "any"; label: string }[],
  missingOptions: [
    { value: "0", label: "0" },
    { value: "1", label: "1" },
    { value: "2", label: "2" },
    { value: "any", label: "3+" },
  ],
  results: {
    label: "Recipes for your fridge",
    tabsLabel: "Group results by what you still need",
    sort: "Sort by",
    showing: "Showing {shown} of {total}",
    matchBar: "You have {have} of {need} ingredients",
    have: "You have",
    toBuy: "To buy",
    via: "{name} (your {via})",
    more: "+{count} more",
    haveList: "Ingredients you have",
    missingList: "Ingredients to buy",
    open: "Show details for {name}",
    emptyTab: "Nothing here yet.",
    emptyTabHint: "Try another tab, allow more missing ingredients or add a few more things.",
    updating: "Updating results…",
  },
  buckets: {
    cook_now: { label: "Cook now", hint: "Nothing missing" },
    almost_there: { label: "Almost there", hint: "1–2 missing" },
    shopping_needed: { label: "Shopping needed", hint: "3 or more missing" },
  } satisfies Record<FridgeBucket, { label: string; hint: string }>,
  sortOptions: {
    best: "Best match",
    fewest_missing: "Fewest missing",
    quickest: "Quickest",
    top_rated: "Highest rated",
  } satisfies Record<FridgeSort, string>,
  empty: {
    title: "Your fridge is empty",
    body: "Add a few ingredients, or try an example fridge.",
  },
  noResults: {
    title: "No recipes match",
    withSuggestions: "One of these changes would bring recipes back:",
    withoutSuggestions: "Add a few more ingredients or clear the filters.",
    resultCount: "{count} recipes",
    clearFilters: "Clear filters",
  },
  drawer: {
    description: "What you have, what to buy and how to make it.",
    ingredients: "Ingredients",
    basics: "Basics you have: {list}",
    missingTitle: "Missing items",
    nothingMissing: "Nothing missing. You can cook this now.",
    fits: "Fits your filters: {list}.",
    copy: "Copy list",
    copied: "Copied the list.",
    copyFailed: "Couldn't copy. Select the list and copy it by hand.",
    steps: "Steps",
    similar: "More like this",
    similarEmpty: "No similar recipes found.",
    openFull: "Open the full recipe page",
    loading: "Loading the recipe…",
  },
  howWePicked: {
    title: "How we picked these",
    intro:
      "We first remove recipes that break your filters. Then we score the rest on four things. You can see each recipe's numbers in its details.",
    filtersStep:
      "Recipes with anything you avoid, the wrong diet, too long a cooking time or too many missing items are removed first.",
    weight: "{percent} of the score",
    courseTermsTitle: "Course ideas behind this",
    source: "Course: {source}",
    phase2: "This is preview scoring. Phase 2 replaces it with the course's own methods, without changing this page.",
  },
} as const;

export const FRIDGE_FACTORS: { key: keyof FridgeWeights; label: string; body: string }[] = [
  {
    key: "coverage",
    label: "How much of the recipe you have",
    body: "A recipe that needs 5 things, of which you have 4, scores higher than one where you have 4 of 10.",
  },
  {
    key: "fridgeShare",
    label: "How much of your fridge it uses",
    body: "Recipes that use more of what you have come first, so less goes to waste.",
  },
  {
    key: "fewMissing",
    label: "How little you need to buy",
    body: "Each missing ingredient lowers the score, up to 5.",
  },
  {
    key: "quality",
    label: "How people rated it",
    body: "A small nudge for well-rated recipes. Unrated recipes count as average.",
  },
];

export const FRIDGE_COURSE_TERMS: CourseTerm[] = [
  {
    term: "Content-based recommendation",
    plain: "Recipes are compared by what is in them, not by what other people did.",
    source: "ws_2026_3, p. 7–8",
  },
  {
    term: "Constraint-based filtering",
    plain: "Your filters are hard rules. A recipe that breaks one is removed before scoring.",
    source: "ws_2026_4, p. 9–11",
  },
  {
    term: "Cascade hybrid",
    plain: "Rules first, then a similarity score, then a small rating nudge.",
    source: "ws_2026_5, p. 11–13",
  },
  {
    term: "Dice coefficient",
    plain: "The course's measure of how much two ingredient lists overlap. Our coverage is its one-sided version.",
    source: "ws_2026_3, p. 18",
  },
  {
    term: "Cold start",
    plain: "This works for someone brand new: only today's fridge is needed, no history.",
    source: "ws_2026_3, p. 19–24; ws_2026_4, p. 7",
  },
  {
    term: "When to use knowledge-based recommenders",
    plain: "A good fit when you are new, your needs change every time you open the fridge, and you want to know why.",
    source: "ws_2026_4, p. 7",
  },
  {
    term: "Strengths of knowledge-based systems",
    plain: "Results change at once when your fridge changes, and strict rules such as allergies are always kept.",
    source: "ws_2026_4, p. 28",
  },
  {
    term: "Goals of explanations",
    plain: "The reasons on each card aim at transparency and saving you time.",
    source: "ws_2026_6, p. 8–14",
  },
];

export const CATEGORY_LABEL_FALLBACK = "Recipe";
