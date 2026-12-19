export interface ShotBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ShotLocator {
  first(): ShotLocator;
  last(): ShotLocator;
  locator(selector: string): ShotLocator;
  getByRole(role: string, options?: NameFilter): ShotLocator;
  click(): Promise<void>;
  focus(): Promise<void>;
  press(key: string): Promise<void>;
  waitFor(options?: { state?: "attached" | "detached" | "visible" | "hidden"; timeout?: number }): Promise<void>;
  scrollIntoViewIfNeeded(): Promise<void>;
  boundingBox(): Promise<ShotBox | null>;
}

interface LocatorFilter {
  has?: ShotLocator;
  hasText?: string | RegExp;
}

interface NameFilter {
  name?: string | RegExp;
  exact?: boolean;
}

export interface ShotPage {
  locator(selector: string, options?: LocatorFilter): ShotLocator;
  getByRole(role: string, options?: NameFilter): ShotLocator;
  getByText(text: string | RegExp, options?: { exact?: boolean }): ShotLocator;
  waitForTimeout(milliseconds: number): Promise<void>;
}

export type FridgeSeed = Record<string, unknown>;
export type StorageSeed = Record<string, string>;

export interface SavedDataSeed {
  searches: readonly unknown[];
  plans: readonly ({ id: string } & Record<string, unknown>)[];
  ratings?: readonly unknown[];
}

export const NO_SAVED_DATA: SavedDataSeed = { searches: [], plans: [] };

export interface ScreenshotTarget {
  feature: string;
  route: string;
  fridge?: FridgeSeed;
  storage?: StorageSeed;
  savedData?: SavedDataSeed;
  prepare?: (page: ShotPage) => Promise<void>;
  element?: (page: ShotPage) => ShotLocator;
}

const CHICKEN_FRIDGE: FridgeSeed = {
  ingredients: ["chicken", "rice", "onion", "garlic", "carrot", "soy sauce", "green onion", "broccoli"],
};

const EMPTY_FRIDGE_RESULTS: FridgeSeed = {
  ...CHICKEN_FRIDGE,
  diet: "vegan",
  maxMissing: 0,
  maxDurationMinutes: 15,
};

const ROLE_KEY = "recipe-recommender:role:v1";
const SAVED_AT = "2026-12-04T09:00:00.000Z";

const SAVED_PLAN_SETTINGS = {
  limits: {
    portionGrams: 300,
    maxDurationMinutes: 45,
    maxKcal: null,
    minProtein: 25,
    maxCarbohydrates: null,
    maxFat: null,
    excludedIngredients: [],
  },
  kcalTarget: null,
  proteinTarget: null,
  meals: 3,
  overlapWeight: 0.3,
};

const SAVED_USER_DATA: SavedDataSeed = {
  searches: [
    {
      id: "search-chicken",
      ingredients: ["chicken", "rice", "broccoli", "garlic"],
      useStaples: true,
      staples: ["olive oil", "butter", "flour"],
      filters: {
        exclude: [],
        diet: null,
        maxDurationMinutes: 45,
        maxMissing: null,
        sort: "best",
      },
      resultCount: 42,
      createdAt: SAVED_AT,
      updatedAt: SAVED_AT,
      opened: [
        {
          recipeId: 135599,
          recipeName: "Lasagna",
          bucket: "cook_now",
          rank: 1,
          openCount: 2,
          lastOpenedAt: SAVED_AT,
        },
      ],
    },
    {
      id: "search-eggs",
      ingredients: ["egg", "spinach", "cheese"],
      useStaples: false,
      staples: [],
      filters: {
        exclude: ["nuts"],
        diet: "vegetarian",
        maxDurationMinutes: null,
        maxMissing: 1,
        sort: "best",
      },
      resultCount: 18,
      createdAt: "2026-12-03T18:30:00.000Z",
      updatedAt: "2026-12-03T18:30:00.000Z",
      opened: [],
    },
  ],
  plans: [
    {
      id: "plan-busy-week",
      name: "Busy week",
      weekStart: "2026-12-07",
      settings: SAVED_PLAN_SETTINGS,
      items: [
        { day: 0, position: 0, recipeId: 135599, recipeName: "Lasagna" },
        {
          day: 2,
          position: 0,
          recipeId: 199132,
          recipeName: "Salmon Lentil Salad",
        },
        {
          day: 4,
          position: 0,
          recipeId: 199312,
          recipeName: "Salmon Teriyaki Bake",
        },
      ],
      createdAt: SAVED_AT,
      updatedAt: SAVED_AT,
    },
  ],
};

const USER_ROLE: StorageSeed = { [ROLE_KEY]: "user" };

const RATED_RECIPE = {
  recipeId: 102740,
  recipeName: "Garlic, Lemon and Rosemary Crusted Chicken",
  stars: 4,
  createdAt: SAVED_AT,
  updatedAt: SAVED_AT,
};

const RATED_LASAGNA = { ...RATED_RECIPE, recipeId: 135599, recipeName: "Lasagna" };

const ADMIN_ROLE: StorageSeed = { [ROLE_KEY]: "admin" };

function cardWith(page: ShotPage, inner: ShotLocator): ShotLocator {
  return page.locator("[data-slot=card]", { has: inner }).first();
}

function disclosureWithHeading(page: ShotPage, heading: string): ShotLocator {
  return page.locator("details", { has: page.getByRole("heading", { name: heading }) }).first();
}

async function openDisclosure(page: ShotPage, heading: string): Promise<void> {
  await disclosureWithHeading(page, heading).locator("summary").click();
}

async function makePlannerImpossible(page: ShotPage): Promise<void> {
  const cookingTime = page.getByRole("slider", { name: /Cooking time/ }).first();
  await cookingTime.focus();
  await cookingTime.press("Home");
  await page.getByText("Nutrition goals and limits").first().click();
  const proteinMinimum = page.getByRole("slider", { name: /Protein per portion, at least/ }).first();
  await proteinMinimum.focus();
  await proteinMinimum.press("End");
}

export const SCREENSHOT_TARGETS: readonly ScreenshotTarget[] = [
  { feature: "page-home", route: "/" },
  { feature: "page-recipes", route: "/recipes" },
  {
    feature: "page-recipe-detail",
    route: "/recipes/view?id=135599",
    storage: USER_ROLE,
    savedData: { ...SAVED_USER_DATA, ratings: [RATED_LASAGNA] },
    prepare: async (page) => {
      await page.getByRole("button", { name: "Clear", exact: true }).waitFor();
    },
  },
  { feature: "page-planner", route: "/planner" },
  { feature: "page-pantry", route: "/pantry", fridge: CHICKEN_FRIDGE },
  { feature: "page-group", route: "/group" },
  { feature: "page-compare", route: "/compare" },
  { feature: "page-about", route: "/about" },
  {
    feature: "component-method-select",
    route: "/compare",
    element: (page) => page.locator("[data-slot=card-header]", { has: page.getByRole("combobox") }).first(),
  },
  {
    feature: "component-limits",
    route: "/planner",
    element: (page) => cardWith(page, page.getByText("Cooking time, no more than")),
  },
  {
    feature: "component-ingredient-picker",
    route: "/pantry",
    fridge: CHICKEN_FRIDGE,
    element: (page) => page.locator("div:has(> [data-slot=command])").first(),
  },
  {
    feature: "component-recommendation-card",
    route: "/planner",
    element: (page) => page.getByRole("list", { name: "Planned meals" }).locator("[data-slot=card]").first(),
  },
  {
    feature: "component-why-it-matches",
    route: "/recipes/view?id=135599",
    prepare: async (page) => {
      await page.getByText("Why it matches", { exact: true }).first().click();
    },
    element: (page) => cardWith(page, page.locator("details[open]")),
  },
  {
    feature: "component-match-score",
    route: "/compare",
    element: (page) => page.locator("main ol").first(),
  },
  {
    feature: "component-applied-limits",
    route: "/planner",
    element: (page) => page.getByRole("list", { name: "Your limits" }).first(),
  },
  {
    feature: "component-relaxation-panel",
    route: "/planner",
    prepare: makePlannerImpossible,
    element: (page) =>
      page
        .locator("[data-slot=alert]", {
          has: page.getByRole("button", { name: "Apply" }),
        })
        .first(),
  },
  {
    feature: "component-shopping-list",
    route: "/planner",
    element: (page) => cardWith(page, page.getByText("Shopping list", { exact: true })),
  },
  {
    feature: "component-member-rows",
    route: "/group",
    element: (page) => page.getByRole("list", { name: "People" }).first(),
  },
  {
    feature: "component-comparison-grid",
    route: "/compare",
    element: (page) =>
      page
        .locator("div:has(> [data-slot=card])", {
          has: page.getByRole("combobox"),
        })
        .first(),
  },
  {
    feature: "component-catalog-charts",
    route: "/",
    element: (page) =>
      page
        .locator("div:has(> [data-slot=card])", {
          has: page.getByText("Most used ingredients"),
        })
        .first(),
  },
  {
    feature: "component-algorithm-cards",
    route: "/about",
    element: (page) => page.locator("section[aria-labelledby=methods]"),
  },
  {
    feature: "component-glossary",
    route: "/about",
    element: (page) => page.locator("section[aria-labelledby=glossary]"),
  },
  {
    feature: "component-data-limitations",
    route: "/about",
    element: (page) => page.locator("ul", { hasText: "category column" }).first(),
  },
  {
    feature: "component-fridge-input",
    route: "/pantry",
    fridge: CHICKEN_FRIDGE,
    element: (page) => cardWith(page, page.getByRole("heading", { name: "My fridge" })),
  },
  {
    feature: "component-fridge-filters",
    route: "/pantry",
    fridge: { ...CHICKEN_FRIDGE, diet: "vegetarian", maxDurationMinutes: 45 },
    prepare: (page) => openDisclosure(page, "Filters"),
    element: (page) => disclosureWithHeading(page, "Filters"),
  },
  {
    feature: "component-fridge-results",
    route: "/pantry",
    fridge: CHICKEN_FRIDGE,
    element: (page) => page.getByRole("region", { name: "Recipes for your fridge" }),
  },
  {
    feature: "component-how-we-picked",
    route: "/pantry",
    fridge: CHICKEN_FRIDGE,
    prepare: (page) => openDisclosure(page, "How we picked these"),
    element: (page) => disclosureWithHeading(page, "How we picked these"),
  },
  {
    feature: "component-fridge-no-results",
    route: "/pantry",
    fridge: EMPTY_FRIDGE_RESULTS,
    element: (page) => page.locator("[data-slot=card]", { hasText: "No recipes match" }).first(),
  },
  {
    feature: "component-fridge-recipe-drawer",
    route: "/pantry",
    fridge: CHICKEN_FRIDGE,
    prepare: async (page) => {
      await page
        .getByRole("button", { name: /^Show details for / })
        .first()
        .click();
      await page.getByRole("dialog").getByRole("heading", { name: "Steps" }).waitFor();
      await page.waitForTimeout(800);
    },
    element: (page) => page.getByRole("dialog"),
  },
  {
    feature: "component-recipe-rating",
    route: "/pantry",
    fridge: CHICKEN_FRIDGE,
    storage: USER_ROLE,
    savedData: { ...SAVED_USER_DATA, ratings: [RATED_RECIPE] },
    prepare: async (page) => {
      await page.getByRole("button", { name: `Show details for ${RATED_RECIPE.recipeName}` }).click();
      await page.getByRole("dialog").getByRole("radio", { name: "4 stars" }).waitFor({ state: "attached" });
      await page.waitForTimeout(800);
    },
    element: (page) => page.getByRole("dialog").locator("[data-slot=sheet-header]"),
  },
  { feature: "page-kitchen", route: "/kitchen", storage: USER_ROLE, savedData: SAVED_USER_DATA },
  { feature: "page-admin", route: "/admin", storage: ADMIN_ROLE },
  {
    feature: "component-role-switcher",
    route: "/kitchen",
    storage: USER_ROLE,
    savedData: SAVED_USER_DATA,
    prepare: async (page) => {
      await page
        .getByRole("combobox", { name: /^Role: / })
        .first()
        .click();
      await page.getByRole("listbox").waitFor();
    },
    element: (page) => page.getByRole("listbox"),
  },
  {
    feature: "component-recent-searches",
    route: "/pantry",
    fridge: CHICKEN_FRIDGE,
    storage: USER_ROLE,
    savedData: SAVED_USER_DATA,
    element: (page) => page.getByRole("region", { name: "Recent searches" }),
  },
  {
    feature: "component-save-plan",
    route: "/planner",
    storage: USER_ROLE,
    prepare: async (page) => {
      await page.getByRole("button", { name: "Save plan" }).first().click();
      await page.getByRole("dialog").waitFor();
      await page.waitForTimeout(400);
    },
    element: (page) => page.getByRole("dialog"),
  },
  {
    feature: "component-guest-save-prompt",
    route: "/planner",
    prepare: (page) => page.getByRole("button", { name: "Save plan" }).first().click(),
    element: (page) => page.getByRole("region", { name: "Save your plan? Pick a name" }),
  },
];
