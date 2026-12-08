# Cook from your fridge: plan (Step 1)

Status: **approved on 2026-12-04 with the recommended answers (D48). Step 2 is built.**

Goal: make "Cook from your fridge" the main feature. You say what you have; we rank recipes you can cook now or almost now, and explain each one. Every other page stays and keeps working, but moves down in the navigation and on the homepage. This is still Phase 1: UI plus the preview backend.

## 0. Where the prompt and this project differ

| The prompt assumes | In this project | Plan |
|---|---|---|
| `src/content/knowledge-map.ts` and a Course map page in the site | The map is `knowledge-map.ts` at the repo root. The Course map is the internal static page `docs/course-map/course-map.html`, kept out of the site by your decision. | Update the root map. Do not add a Course map item to the site navigation. See question Q6 about links. |
| A `RecommenderProvider` with a `MockProvider` | Route handlers call the preview modules in `web/src/lib/server/preview/` directly. Phase 2 replaces those modules behind the same routes (`docs/PHASE2_PLAN.md`). | Add the fridge as two new preview modules behind a new route, using the same pattern. No new provider abstraction. |
| `docs/PHASE2_HANDOFF.md` | It is now `docs/PHASE2_PLAN.md` | Record the contract and the real-model behaviour there. |
| Users, likes and "See who else liked this" | There are no users or per-user ratings; only an average rating per recipe. | Drop that link. Link to "More like this" (similar recipes) and to Compare instead. |
| Nav labels such as "Get recommendations" and "Explore" | The labels are Home, Browse recipes, Plan your week, Cook from your fridge, Cook for a group, Compare methods and How it works. | Keep the current labels; only the order changes. |
| A new feature | `/pantry` ("Cook from your fridge") and `POST /api/recommendations/pantry` already exist. They show the top 10 recipes by overlap, with a choice of method. | Rebuild `/pantry` as the full fridge flow. Keep the old endpoint, because Compare uses it. |
| `docs/KNOWLEDGE_ALIGNMENT.md` | It does not exist yet; it comes from the queued revise-by-knowledge task. | Update it in Step 3 if it exists by then; otherwise skip it and say so. |

## 1. Data check (`Requirements/all_recipe.csv`, 58,424 recipes)

| Need | In the data? | Detail and consequence |
|---|---|---|
| Recipe name | Yes | `recipe_name` |
| Ingredient list | **Yes** | `ingredients_list` holds a Python-style list string, e.g. `['green tomato', 'chicken broth', 'black bean']`. No list is empty. On average there are 9.0 names per recipe and about 3,300 distinct names. The names are already lower case and almost all singular; only 2 singular/plural pairs exist (kiwi/kiwis, pepperoncini/pepperoncinis). |
| Quantities and units | **No** | The list holds names only, and `ingredients` is just a count. "You have 7 of 9" counts ingredients, not amounts. The missing-items list has no quantities. |
| Cooking time | Partly | `duration` is missing for 31% of recipes and has outliers. As elsewhere on the site, a recipe with an unknown time is left out when a time limit is set, and shown as "time unknown" otherwise. |
| Cuisine | **No** | There is no cuisine column. Offer the derived category instead (11 categories, built from keyword rules on the name, as on the other pages). |
| Category | Derived | `recipe_category_name` is always "Recipes". |
| Diet tags | **No** | Vegetarian and vegan can only be derived from ingredient keywords. See Q3. |
| Ratings | Partly | `avg_rating` is missing for 20% of recipes and has no rating counts. It is used only as a small tie-break, with the average filled in for unrated recipes, which are shown as "unrated". |
| Images | **No** | Use a placeholder icon for each category. |
| Steps | Yes | `recipe_directions`, split on `<br>`. None are empty. |

**Preview catalogue.** The site runs on a 728-recipe sample with 978 ingredient names. I tested example fridges against it. Staples counted as "always have" were salt, pepper, water, oils, butter, sugar, flour, baking powder and soda, garlic and onion.

| Example fridge | Cook now | Almost there (1–2 missing) |
|---|---|---|
| Breakfast basics | 34 | 74 |
| Vegetarian staples | 7 | 41 |
| Leftover chicken | 3 | 27 |

That is enough to demo, but thin for some fridges (see Q5).

**Data noise to clean.** A few extracted names are wrong or broken:
- `up` comes from "7 Up".
- `chees` and `cheese)` are truncated or carry stray punctuation.
- `jell-ou00ae mix` has a broken encoding.
- `h2o` means water.
- One recipe lists `fig spread` for a "Double Cheddar Sauce".

The cleanup map handles the names. A wrong extraction like the last one can't be fixed by rules, so it stays.

### Ingredient normalisation

One shared, deterministic function (`web/src/lib/ingredients/normalise.ts`) handles both user input and catalogue names, so they meet in the same form. It runs these steps in order:

1. **Clean.** Lower-case, trim and collapse spaces. Fix known broken encodings. Strip stray punctuation, but keep `'`, `-` and `%` (for example `confectioners' sugar` and `90% lean ground beef`).
2. **Strip quantities, units and preparation words.** This affects user input; catalogue names are already clean.
   - Leading numbers and fractions: `2`, `1/2`, `½`.
   - Units: g, kg, ml, l, cup, tbsp, tsp, oz, lb, pound, can, package, clove(s) of, pinch.
   - Preparation words: chopped, diced, minced, sliced, cooked, leftover, large, small.
   - Example: "2 cups chopped Tomatoes" becomes `tomato`.
3. **Singularise** with simple rules (`-ies` → `-y`, `-oes` → `-o`, `-es`/`-s` → nothing). An exceptions list leaves words such as asparagus, hummus, couscous, molasses, swiss, octopus and kecap manis alone.
4. **Merge synonyms into one canonical name.** The canonical name is the more common catalogue name. The other names stay searchable as aliases.
   - scallion, spring onion → `green onion`
   - coriander, fresh cilantro → `cilantro`
   - chickpea → `garbanzo bean`
   - courgette → `zucchini`
   - aubergine → `eggplant`
   - capsicum → `bell pepper`
   - icing sugar, powdered sugar, confectioners sugar → `confectioners' sugar`
   - all purpose flour → `flour`
   - garlic clove → `garlic`
   - h2o → `water`
   - "fresh X" → `X`, but only where the plain `X` exists in the catalogue (for example fresh parsley → parsley).
5. **Group interchangeable variants into families** (a curated list of about 40). Any member of a family covers any other member, and the reason names the swap.
   - **onion family:** onion, yellow onion, white onion, red onion and sweet onion. Green onion is not included.
   - **rice family:** rice, white rice, long grain rice and cooked rice.
   - **bell pepper family:** bell pepper, green bell pepper and red bell pepper.
   - **chicken family:** chicken, chicken breast, chicken thigh and cooked chicken.
   - **milk family:** milk, whole milk and skim milk.
   - **tomato family:** tomato, roma tomato and cherry tomato.

   Example reason: "Your red onion works for onion."

This replaces today's whole-word match, which wrongly lets `rice` match `rice vinegar` and `rice noodle`.

**Two levels of staples:**
- **Always ignored:** salt, pepper, water and ice. This is today's list.
- **"I always have":** oils, butter, white sugar, flour, baking powder and baking soda. The user can switch this group on or off and edit it. While it is on, these items never count as missing. See Q2.

## 2. Knowledge check: concepts this feature demonstrates

All of these are already in `knowledge-map.ts` with sources checked during the map review. Page numbers are 1-based PDF pages.

| Concept (★ = core) | What the fridge feature does with it | Source |
|---|---|---|
| ★ Content-based recommendation | Ranks recipes by their own features (ingredients), not by other users | ws_2026_3 p. 7–8, 26–27 |
| ★ Item features instead of ratings | A recipe is represented by its normalised ingredient set | ws_2026_3 p. 4–6 |
| ★ Dice coefficient | Shown in the breakdown next to coverage. Coverage is our one-sided version: how much of the recipe your fridge covers. | ws_2026_3 p. 18, 28 |
| ★ TF-IDF on ingredient lists | Not used in the placeholder. Named as the Phase 2 upgrade in "How we picked these". | ws_2026_3 p. 17, 29–31 |
| ★ Cold start | Works for a brand-new user with no history; only today's fridge is needed | ws_2026_3 p. 19–24; ws_2026_4 p. 7 |
| ★ Constraint-based recommender | Hard filters: things to avoid, diet, time, category and missing ingredients allowed | ws_2026_4 p. 9–11 |
| ★ User needs and domain knowledge | Staples, synonyms and ingredient families are domain knowledge; the filters capture the user's needs | ws_2026_4 p. 4–6 |
| ★ When to use knowledge-based recommenders | Explained: new users, needs that change every time you open the fridge, and decisions that must be explained | ws_2026_4 p. 7 |
| ★ Strengths of knowledge-based systems | Explained: no cold start, results react instantly to a changed fridge, and strict rules such as allergies | ws_2026_4 p. 28 |
| ★ Conflict diagnosis and relaxation | When nothing matches, suggests the smallest change, such as "Allow 1 more missing ingredient" or "Remove the 20-minute limit" | ws_2026_4 p. 12–15 |
| ★ Cascade hybrid | Knowledge-based filters first, then content-based scoring | ws_2026_5 p. 6, 11–13 |
| ★ Weighted hybrid | Overlap score plus a small weight on rating | ws_2026_5 p. 6, 9 |
| ★ Creating a top-N list | Ranked list, grouped into Cook now, Almost there and Shopping needed | ws_2026_1 p. 24 |
| ★ Explanations and Transparency | One-line reason per card; the "How we picked these" panel | ws_2026_4 p. 25–26; ws_2026_6 p. 8–14 |
| ★ Goals of explanations | The panel aims at transparency and efficiency, so you can decide fast | ws_2026_6 p. 8–14 |
| Causal explanation | "Uses your chicken, rice and garlic" | ws_2026_6 p. 4 |
| Functional explanation | "Fits: under 30 min ✓, vegetarian ✓" | ws_2026_6 p. 4 |
| ★ Explaining unsatisfiable requests | The no-results state names the filter that blocks results | ws_2026_6 p. 19–20 |
| Requirement elicitation | The "My fridge" input and filters ask only for what the ranking needs | ws_2026_4 p. 21–24 |
| Efficiency (explanation goal) | One-line reasons and the match bar cut the time it takes to decide | ws_2026_6 p. 8 |
| Case-based recommender | "More like this" in the recipe drawer reuses the existing similar-recipes feature | ws_2026_4 p. 16–20 |

Not claimed: collaborative filtering, user profiles and embeddings. There is no user history, so none of them apply.

## 3. User flow

1. **Home.** The headline reads "What's in your fridge? Find recipes you can cook right now." Below it are the ingredient input and three example fridges: Breakfast basics, Leftover chicken and Vegetarian staples.
   - Adding ingredients or picking an example saves the fridge and opens `/pantry` with results.
2. **`/pantry` → My fridge.**
   - Add ingredients by typing (with autocomplete, chips, Enter to add, Backspace to remove) or by pasting "eggs, milk, 2 tomatoes".
   - Quick-add groups: Dairy & eggs, Vegetables, Meat & fish, Grains & pasta, Tins & jars.
   - The "I always have" toggle covers salt, pepper, oil and the rest of that group.
   - Unknown words show as a short note: "We couldn't find 'quark'. Try another name."
3. **Filters (optional, collapsed on mobile).**
   - Avoid or allergies (chips)
   - Diet
   - Max cooking time
   - Category
   - Missing ingredients allowed: 0 / 1 / 2 / 3+
4. **Results.** The view updates as you edit (debounced).
   - Tabs: **Cook now (n)**, **Almost there (n)**, **Shopping needed (n)**.
   - Sort by best match, fewest missing, quickest or highest rated.
   - Each card shows the match bar, the chips you have and the missing items, plus a one-line reason.
5. **Recipe drawer** (a side sheet on desktop, full height on mobile).
   - The full ingredient list, split into have and missing.
   - The steps.
   - A **"Missing items" list with a Copy button**.
   - **More like this**.
   - A link to the full recipe page.
6. **"How we picked these"** is an expandable panel. It explains the 4 scoring factors in plain words; the course terms appear in tooltips with document and page.
7. **States:**
   - Empty fridge: examples plus a hint.
   - Loading: skeleton cards.
   - No results: names the blocking filter and offers one-tap relaxations.
   - Error: a friendly message and a Retry button.
   - The fridge is remembered in `localStorage` (wrapped in try/catch), and a **Clear fridge** button removes it.

## 4. Wireframes

### Mobile (390 px)

```
┌──────────────────────────────┐
│ ☰  Recipe Recommender     ◐  │
├──────────────────────────────┤
│ My fridge (5)        [Edit ▾]│  ← sticky; tap opens the input sheet
├──────────────────────────────┤
│ [Cook now 4][Almost 12][Shop]│  ← segmented control, 44 px targets
│ Sort: Best match ▾           │
│ ┌──────────────────────────┐ │
│ │ [🍳] Garlic Chicken Rice  │ │
│ │ 25 min · ★4.6            │ │
│ │ ████████░░ 4 of 5        │ │
│ │ ✓chicken ✓rice ✓garlic   │ │
│ │ ✗ soy sauce              │ │
│ │ Uses your chicken, rice… │ │
│ └──────────────────────────┘ │
│ … more cards                  │
│ ▸ How we picked these         │
└──────────────────────────────┘
```

**Input sheet (opens from the top):**

```
┌──────────────────────────────┐
│ Search or paste ingredients  │
│ [chicken ✕][rice ✕][egg ✕]   │
│ Quick add: Dairy · Veg · …   │
│ ☑ I always have: salt, oil…  │
│ ▸ Filters (2 on)             │
│ [Clear fridge]      [Done]   │
└──────────────────────────────┘
```

### Desktop (≥ 1024 px)

```
┌ sidebar ┬──────────────────────────────────────────────┐
│ Cook    │ Cook from your fridge                        │
│ from    │ ┌ My fridge ──────────────┐ ┌ Results ─────┐ │
│ fridge  │ │ input + chips           │ │ tabs · sort  │ │
│ Home    │ │ quick add               │ │ card grid    │ │
│ …       │ │ I always have ☑         │ │ (2 columns)  │ │
│         │ │ Filters                 │ │              │ │
│         │ │ [Clear fridge]          │ │ How we picked│ │
│         │ └─────────────────────────┘ └──────────────┘ │
└─────────┴──────────────────────────────────────────────┘
```

The fridge column (about 360 px) stays sticky while the results scroll. The recipe drawer opens from the right.

### Home

```
What's in your fridge? Find recipes you can cook right now.
[ input ……………………………… ] [Find recipes]
Try: (Breakfast basics) (Leftover chicken) (Vegetarian staples)
── Other ways to find recipes: Plan your week · Cook for a group · Browse recipes
── About the recipe collection (the current KPIs and charts, moved down)
```

## 5. API contract additions

All bodies are validated with Zod. Errors use the existing `{ error: { code, message, details? } }` shape. The types are added to `web/src/lib/api/schemas.ts` and `requests.ts`.

### `POST /api/fridge/recommendations` (new)

Request:

```ts
{
  ingredients: string[];          // 1–40 items, free text, normalised on the server
  pantryStaples: string[];        // 0–40; default: the "I always have" list
  exclude: string[];              // 0–30; a recipe with any matching ingredient is dropped
  filters: {
    diet: "vegetarian" | "vegan" | null;      // see Q3
    maxDurationMinutes: number | null;        // 5–1440
    categories: string[];                     // derived categories; empty means all
  };
  maxMissing: 0 | 1 | 2 | null;   // null means "3+", no limit
  sort: "best" | "fewest_missing" | "quickest" | "top_rated";  // default "best"
  count: number;                  // per bucket, 1–50, default 20
}
```

Response:

```ts
{
  fridge: {
    resolved: { input: string; canonical: string }[];
    unknown: string[];
    staples: string[];
  };
  counts: { cookNow: number; almostThere: number; shoppingNeeded: number };  // before `count` cuts the lists
  buckets: { cookNow: FridgeItem[]; almostThere: FridgeItem[]; shoppingNeeded: FridgeItem[] };
  applied: AppliedConstraint[];   // the existing shape, for the limits chips
  suggestions: { kind: "allow_more_missing" | "remove_filter" | "remove_exclusion"; label: string; patch: object; resultCount: number }[];  // only when every bucket is empty
  scoring: { weights: FridgeWeights };  // for "How we picked these"
}

FridgeItem = {
  recipe: RecipeSummary;          // the existing shape
  matched: { name: string; via: string | null }[];  // via = your fridge item when a family swap was used
  missing: string[];
  staplesUsed: string[];
  have: number;
  need: number;
  matchRatio: number;             // have / need, 0–1
  score: number;                  // 0–1
  breakdown: { coverage: number; fridgeShare: number; fewMissing: number; quality: number };
  reasons: string[];              // the first one is shown on the card
}
```

Errors:
- `422 validation_error`
- `422 unknown_ingredients`, when no ingredient can be recognised. The message names the unknown words.

### `GET /api/ingredients?search=&limit=` (exists, extended)

- Returns canonical names only.
- Searching by an alias ("scallion") finds the canonical name ("green onion").
- Each item adds an optional `alias` field showing which alias matched.
- The response stays backward compatible: `{ name, recipeCount }` plus the optional `alias`.

### `POST /api/ingredients/resolve` (new, small)

- Request: `{ terms: string[] }` (1–40).
- Response: `{ resolved: { input, canonical }[], unknown: string[] }`.
- Pasting a list into the input uses this endpoint, so unknown words show up immediately.

### Unchanged

`GET /api/recipes/{id}`, `GET /api/recipes/{id}/similar` (used by the drawer), and `POST /api/recommendations/pantry` (used by Compare).

## 6. Placeholder ranking logic (deterministic)

The new modules are `web/src/lib/server/preview/fridge.ts` and `ingredient-matching.ts`. Every weight and list lives in one config, `fridge-config.ts`. Steps 2–5 form a cascade hybrid: knowledge-based filters, then a content-based score with a small quality weight.

1. **Normalise** the fridge, the staples and the exclusions (section 1).
2. **Hard filters** (constraint-based):
   - Drop a recipe if any ingredient matches an exclusion, including its family and synonyms.
   - Drop it if it fails the diet.
   - Drop it if it is over the time limit, or its time is unknown while a limit is set.
   - Drop it if its category is not selected.
3. **Match.**
   - `need` = the recipe's ingredients minus the always-ignored items and the user's staples.
   - `have` = the items in `need` that the fridge covers, directly or by family.
   - `missing` = `need − have`.
   - Skip recipes where `have = 0` or `need = 0`.
4. **Bucket and limit.**
   - 0 missing → Cook now.
   - 1–2 missing → Almost there.
   - 3 or more → Shopping needed.
   - Apply `maxMissing`.
5. **Score**, which always lands between 0 and 1. Default weights:

   ```
   coverage    = have / need                     0.60
   fridgeShare = have / |fridge|                 0.20   (rewards using more of what you have)
   fewMissing  = 1 − min(missing, 5) / 5         0.15
   quality     = (rating − 1) / 4, average if unrated   0.05   (small, as in the proposal)
   score       = Σ weight × factor
   ```

6. **Sort.**
   - **Best match:** score, then fewer missing, then higher rating, then shorter time, then id.
   - The other sorts use their own key first and then fall back to the same order.
   - Unknown times and unrated recipes go last.
7. **Reasons**, at most 3, written as plain copy templates in `web/src/content/`:
   - "Uses your chicken, rice and garlic."
   - "You only need to buy soy sauce."
   - "Ready in 25 minutes."
   - "Your red onion works for onion."
8. **No results → relaxation.** Try one change at a time:
   - allow more missing ingredients
   - drop the time limit
   - drop the diet
   - drop the categories
   - drop one exclusion

   Return the changes that give results, smallest change first, each with its result count. Exclusions are suggested last and marked "check this is safe for you", because they may be allergies.

**Phase 2** keeps the same contract and swaps the score: a TF-IDF-weighted overlap, cosine on ingredient vectors (ws_2026_3 p. 15, 17) and a learned hybrid weight. This goes into `docs/PHASE2_PLAN.md`.

## 7. Planned Knowledge Map changes

### New features

`status` follows the existing convention: finished UI parts are `done`; anything that runs on preview data is `placeholder`.

| Feature id | Name | Kind · status · path / route | Concept → relation | Source |
|---|---|---|---|---|
| `component-fridge-input` | My fridge input | component · done · `web/src/features/fridge/fridge-input.tsx` · `/pantry` | requirement-elicitation → implements; item-feature-representation → visualises | ws4 p. 21–24; ws3 p. 4–6 |
| `component-fridge-filters` | Fridge filters | component · done · `…/fridge/fridge-filters.tsx` · `/pantry` | constraint-based-recommender → implements; user-needs-and-domain-knowledge → implements | ws4 p. 9–11; ws4 p. 4–6 |
| `component-fridge-results` | Cook now / Almost there / Shopping needed | component · done · `…/fridge/fridge-results.tsx` · `/pantry` | top-n-recommendation → visualises; dice-coefficient → visualises; causal-explanation → implements; efficiency → implements | ws1 p. 24; ws3 p. 18; ws6 p. 4; ws6 p. 8 |
| `component-how-we-picked` | How we picked these | component · done · `…/fridge/how-we-picked.tsx` · `/pantry` | explanation-goals → implements; transparency → implements; knowledge-based-use-cases → explains; knowledge-based-strengths → explains; cascade-hybrid → explains | ws6 p. 8–14; ws4 p. 7, 28; ws5 p. 11 |
| `component-fridge-no-results` | No-results relaxation | component · done · `…/fridge/fridge-no-results.tsx` · `/pantry` | constraint-relaxation → implements; explaining-unsatisfiable-requests → implements | ws4 p. 12–15; ws6 p. 19–20 |
| `component-fridge-recipe-drawer` | Recipe drawer with missing items | component · done · `…/fridge/fridge-recipe-drawer.tsx` · `/pantry` | case-based-recommender → implements (More like this); functional-explanation → implements | ws4 p. 16–20; ws6 p. 4 |
| `api-fridge` | POST /api/fridge/recommendations | api · placeholder · `web/src/app/api/fridge/recommendations/route.ts` | top-n-recommendation → implements | ws1 p. 24 |
| `api-ingredients` | GET /api/ingredients | api · placeholder · `web/src/app/api/ingredients/route.ts` · `/api/ingredients?search=egg` | item-feature-representation → implements | ws3 p. 4–6 |
| `api-ingredients-resolve` | POST /api/ingredients/resolve | api · placeholder · `web/src/app/api/ingredients/resolve/route.ts` | user-needs-and-domain-knowledge → implements | ws4 p. 4–6 |
| `provider-ingredient-matching` | Ingredient normalisation and families | provider · placeholder · `web/src/lib/server/preview/ingredient-matching.ts` | user-needs-and-domain-knowledge → implements; item-feature-representation → implements | ws4 p. 4–6; ws3 p. 4–6 |
| `provider-fridge-scoring` | Fridge scoring (cascade) | provider · placeholder · `web/src/lib/server/preview/fridge.ts` | cascade-hybrid → implements; weighted-hybrid → implements; constraint-based-recommender → implements; content-based-recommendation → implements; dice-coefficient → implements | ws5 p. 11–13; ws5 p. 9; ws4 p. 9–11; ws3 p. 7–8; ws3 p. 18 |

`api-ingredients` already exists in the code but was never mapped; it is added here.

### Changed features

| Feature | Change |
|---|---|
| `page-pantry` | Same route and name. Its `path` stays. Keep its mappings to content-based-recommendation, top-n and cold-start, and update the notes. Add knowledge-based-recommendation → implements (ws4 p. 4–7). |
| `page-home` | It now leads with the fridge. Add cold-start → implements ("works with no history", ws3 p. 19–24) and requirement-elicitation → implements. Keep its existing mappings. |
| `component-ingredient-picker` | Gains paste support and alias search. Its mappings are unchanged. |
| `component-why-it-matches`, `component-match-score` | If the fridge cards no longer use them, change their `route` from `/pantry` to `/compare` and check their notes. |
| `api-pantry` | No change. Compare still uses it. |
| Navigation | It is not a mapped feature, so the map does not change. |

### Coverage

- **Core concepts:** 48 / 112 (43%) before, **51 / 112 (46%)** after. The new ones are knowledge-based-use-cases, knowledge-based-strengths and explanation-goals.
- **Features linked:** 21 / 40 before, about 32 / 51 after.

No new concepts are needed. Every concept above already has a source.

## 8. Files (Step 2)

**New:**
- `web/src/lib/ingredients/normalise.ts` and its tests
- `web/src/lib/server/preview/ingredient-matching.ts`, `fridge.ts` and `fridge-config.ts`, and their tests
- `web/src/app/api/fridge/recommendations/route.ts`
- `web/src/app/api/ingredients/resolve/route.ts`
- `web/src/features/fridge/*`
- `web/src/content/fridge.ts` (all copy)
- `web/e2e/fridge.spec.ts`

**Changed:**
- `web/src/app/page.tsx` (home hero)
- `web/src/app/pantry/page.tsx`
- `web/src/lib/navigation.ts` (order)
- `web/src/lib/api/schemas.ts`, `requests.ts`, `queries.ts` and `openapi.json`
- `web/src/components/forms/ingredient-picker.tsx` (paste and aliases)
- `knowledge-map.ts`
- `docs/PHASE2_PLAN.md`, `README.md` and `docs/DEMO_SCRIPT.md`

The old `features/pantry/*` is removed once nothing uses it; Compare keeps its own pantry form.

## 9. Tests

**Unit:**
- Normalisation: case, plurals and their exceptions, units and quantities, synonyms, families, the encoding fixes.
- Scoring:
  - deterministic order
  - exclusions respected, including through synonyms
  - staples never counted as missing
  - `maxMissing` respected
  - buckets correct
  - relaxation suggestions only when the result is empty

**Route handlers:** valid request, validation error, unknown ingredients, alias search.

**Playwright:** add 3 ingredients → see results → open a recipe. This is added to the existing axe pass: light and dark, desktop and mobile.

## 10. Open questions

Each question has my recommendation first.

1. **Q1: Where do results show?**
   - **Recommended:** Home has the hero, the input and the example fridges; submitting opens `/pantry` with the results. That way one page owns the results, filters and drawer.
   - Alternative: show the results inline on Home and turn `/pantry` into a redirect.
2. **Q2: What is in "I always have" by default?**
   - **Recommended:** oils, butter, white sugar, flour, baking powder and baking soda, switched on.
   - Garlic and onion stay off by default. They help the "Cook now" counts a lot, but many people don't always have them.
3. **Q3: Diet filter.** The data has no diet tags.
   - **Recommended:** offer Vegetarian and Vegan, derived from ingredient keywords (meat, fish, gelatin; for vegan also dairy, egg and honey), labelled "approximate".
   - Alternative: leave diet out and rely on "Avoid".
4. **Q4: Method picker on the fridge page.**
   - **Recommended:** remove it. The fridge page uses one scoring; a "Compare methods for this fridge" link opens Compare prefilled.
5. **Q5: Preview catalogue size.** With 728 recipes, some fridges get only 3–7 "Cook now" results.
   - **Recommended:** keep 728 for now and choose example fridges that give good results.
   - Alternative: regenerate a larger sample (about 3,000 recipes, roughly 3.7 MB of JSON). This needs a small generator script in `web/scripts/`.
6. **Q6: Links to the Course map.** The Course map is a local file outside the site, and browsers block `file://` links from `localhost`.
   - **Recommended:** the "How we picked these" tooltips cite the course document and page (for example "ws_2026_3, p. 18") with no link.
   - Alternative: copy `course-map.html` into `web/public/` so it can be linked. This would put it into the site, which you ruled out.
7. **Q7: Navigation.**
   - **Recommended:** "Cook from your fridge" first, then Home, Browse recipes, Plan your week, Cook for a group, Compare methods and How it works.
   - The group headings stay.
