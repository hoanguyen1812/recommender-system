# Phase 2 plan: the recommendation service

**Status (2026-12-04):** not started. Phase 2 starts only after the student's review and then the stakeholders' review of Phase 1 (D43).

Phase 1 is now a **UI-only preview** (D47). The Next.js app answers every `/api/*` call itself, from a fixed sample of 728 real recipes and simplified TypeScript versions of the methods, and every page shows a **Preview data** badge. All ML work, the full data set and the evaluation are Phase 2 and are described here.

## Starting point: the archive

The Python service and everything that depends on it were moved out of the project, unchanged, to **`D:\Projects\recommender-system-phase2-archive\`**:

| In the archive | What it is | Restore to |
|---|---|---|
| `ml/` | Python 3.12 package `recsys` (FastAPI, numpy/scipy/scikit-learn), scripts and 127 pytest tests | `ml/` |
| `data/raw/all_recipe.csv`, `data/processed/` | The copied data set; `recipes.parquet`, TF-IDF and nutrition matrices, `evaluation.json` from the last run | `data/` (or rebuild with `train`) |
| `.env.example` | `RECSYS_*` settings (source CSV, seed 42, portion 300 g, hybrid rating weight 0.1) | project root |
| `package.json` | Root scripts: `setup`, `train`, `evaluate`, `dev` (API + web with `concurrently`), `latency`, `api:types`, `test:ml`, `lint:ml` | merge into the root `package.json` |
| `web/src/lib/server/backend.ts`, `backend.test.ts`, `routes.ts` | The proxy from the Next.js route handlers to FastAPI (timeout 15 s, cancellation, zod check of every response, error mapping) | `web/src/lib/server/` |
| `web/src/app/evaluation/`, `web/src/features/evaluation/`, `web/src/content/evaluation.ts`, `web/src/app/api/evaluation/` | The "How well it works" page, with its findings, charts, tables and tests | same paths |
| `web/src/lib/api/schemas.ts`, `queries.ts`, `web/src/test/fixtures.ts`, `web/src/content/{copy,labels,glossary,errors}.ts`, `web/src/lib/navigation.ts` | Copies taken before the evaluation pieces were removed: the evaluation schema, `useEvaluationReport`, metric labels, the "How we test" glossary terms and the nav entry | merge the evaluation parts back |
| `web/src/app/api/routes.test.ts` | Route tests written against the proxy | replace the preview version |

The API contract did not change: `web/src/lib/api/openapi.json` and the generated `schema.d.ts` are still the contract, and the preview engine follows it.

## What Phase 2 delivers

### 1. The recommendation service (restore and reconnect)

- Restore `ml/` and the root scripts, run `npm run setup`, `npm run train` and `npm run evaluate`.
- Swap the preview engine for the proxy: each route in `web/src/app/api/**/route.ts` goes back to `forwardGet` / `forwardPost` / `forwardRecipeGet`. Then delete `web/src/lib/server/preview/` and the **Preview data** badge (`components/layout/preview-badge.tsx`, `content/preview.ts`), and put back the site copy that names 58,000 recipes.
- Restore the Evaluation page, its nav entry, its e2e page entry and screenshots entry, and the "How we test" glossary section.

### 2. The methods (as built in the archive)

**Category (dish type) belongs to the recommender, not to the data (D73, 2026-12-16).** The source's category column is `Recipes` for every row, so the cleaned files, the `dataset_*` tables and the preview have no category. The proposal still asks for one (R3, R5), so in Phase 2:

- The `ml/` service works out the category from the recipe's own content when it trains, as a model feature next to TF-IDF. The archive does this with keyword rules on the recipe name (`ml/src/recsys/data/categories.py`).
- It stays in the service's own trained files. Nothing writes it to `data/clean/` or to SQLite.
- The methods below use it as they describe: the filter, the 0.1 similarity weight and the planner's default dish types. Until then the preview uses 5/9, 2/9 and 2/9 for ingredients, description and nutrition, and its planners can suggest desserts and drinks.
- Showing it in the app again needs the API contract to bring it back (`category` on recipes, `categories` in the limits).
- Check that it helps: on its own it scored 0.000 in the ablation (§3), and about 12% of recipes fell into Other.

| Method (id) | Plain name | How it works |
|---|---|---|
| `knowledge_based` | Fits your limits | Hard filter on time, per-portion kcal/protein/carbs/fat, exclusions (whole-word match), dish type and servings. Ranked by MAUT: nutrients nearer the goal score higher (tolerance = the target), shorter time scores higher (reference: the limit or 120 min; unknown = 0.5). User weights 0–10, default 1 |
| `content_based` | Closest match | Pantry: Dice overlap of your non-staple ingredients with the recipe's. Similar: 0.5 ingredient TF-IDF + 0.2 description TF-IDF + 0.1 same dish type + 0.2 nutrition (1 − distance/2 on [0,1]-scaled per-100 g values) |
| `content_coverage` | Uses most of what you have | Share of the recipe's ingredients you have, Dice as a 0.001 tie-break |
| `content_tfidf` | Similar ingredient mix | Cosine of TF-IDF vectors of your pantry and each recipe |
| `hybrid` | Closest match + ratings | Cascade then weighted: limits filter, then 0.9 × content score + 0.1 × rating (unrated = the mean rating) |
| `top_rated`, `random` | Yardsticks | Highest average rating first; seeded random pick (seed 42 + query fingerprint). Both respect the limits |

- **Relaxation (no result):** try loosening 1, then 2, … limits (at most 2,000 combinations per size). Numbers are loosened only as far as the closest recipes need, rounded outward (5 min, 10 kcal, 1 serving, otherwise 1 unit). Exclusions are dropped only when nothing else works. Ranked by exclusions dropped, then total violation, then result count. Top 3.
- **Weekly planner (UC1):** shortlist the top 300 by 0.9 × utility + 0.1 × rating, then pick meals greedily by score + overlap weight × the share of the meal's ingredients already on the list. A diversity guard rejects a repeated name or ingredient Jaccard ≥ 0.8. Default dish types: Main, Soup & Stew, Salad. One shopping list without staples.
- **Group planner (UC4):** union of everyone's exclusions; each member with a liked recipe (similarity) or liked ingredient (has it or not) gets a score; least misery (minimum) by default, average as the alternative; shortlist 200; servings scale = ⌈group size / servings⌉.
- **Staples** ignored everywhere: salt, sea salt, kosher salt, water, ice, ice cube, pepper, black pepper, ground pepper, salt and pepper.
- **Performance:** everything is precomputed by `train` and loaded once, so a recommendation is one sparse product over 58,424 recipes. Every endpoint must answer in **under 300 ms** (`npm run latency`; Phase 1 measured under 82 ms).

### 3. Evaluation (what Phase 2 must deliver)

The protocol is fixed in advance. The primary metric is **NDCG@10**; K = 5, 10 and 20 are reported; 3 seeds (42, 43, 44) give a mean and a 95% interval.

| Test | Setup | Metrics |
|---|---|---|
| Pantry (UC2) | 1,000 recipes per seed with ≥ 5 non-staple ingredients; the query is a random 60% of them; the hidden recipe is the one right answer | HitRate@K, MRR, NDCG@K, Recall@K |
| More like this (UC3) | Recipes that share a normalised name (2,681 queries in 1,295 name groups); the others in the group are the right answers; the query recipe is excluded | Recall@K, NDCG@K, HitRate@K |
| Limits (UC1/UC4) | 50 seeded limit sets | Share of results meeting every limit (must be 100% for every method), how often a relaxation is offered, mean rating |
| Weekly planner | Overlap weight 0 vs 0.3 | Shopping-list size, shared-ingredient ratio, complete-plan rate |
| Beyond accuracy, every method | | Catalogue coverage@10, intra-list diversity@10 (1 − ingredient cosine), mean rating, share unrated |
| Statistics | Wilcoxon signed-rank, 5% level: hybrid vs content-based, content-based vs top-rated | Mean difference, p-value |
| Extras | Segments by ingredient count and duration; ablation of the similarity features; rating-weight sweep 0–0.3 | NDCG@10 |

Metrics are hand-written and unit-tested against hand-computed examples.

**Targets.** These are the results of the Phase 1 prototype run (`evaluation.json`, 225 s). A Phase 2 run must reproduce them within the 95% interval unless a change is decided and recorded in `DECISIONS.md`:

| Pantry (3 × 1,000) | NDCG@10 | HitRate@10 | MRR | Coverage@10 | Diversity@10 | Mean rating |
|---|---|---|---|---|---|---|
| Closest match (content-based) | **0.917** | **0.975** | 0.898 | 0.143 | 0.631 | 4.28 |
| Closest match + ratings (hybrid) | 0.913 | 0.973 | 0.894 | 0.142 | 0.631 | **4.47** |
| Similar ingredient mix (TF-IDF) | 0.896 | 0.962 | 0.874 | 0.147 | 0.579 | 4.29 |
| Uses most of what you have (coverage) | 0.416 | 0.663 | 0.339 | 0.079 | 0.622 | 4.33 |
| Random pick / Highest rated | 0.000 | 0.000 | 0.000 | 0.157 / 0.000 | 0.975 / 0.990 | 4.29 / 5.00 |

| More like this (2,681 queries) | NDCG@10 | HitRate@10 | Recall@10 | Mean rating |
|---|---|---|---|---|
| Closest match | **0.505** | **0.590** | 0.572 | 4.33 |
| Closest match + ratings | 0.504 | 0.586 | 0.567 | **4.51** |
| Random pick / Highest rated | 0.000 | 0.000 | 0.000 | 4.29 / 5.00 |

- **Significance:** the hybrid ranks slightly below content-based in the pantry test (−0.004, p = 0.035) and the same in the similar test (−0.002, p = 0.071). Content-based beats the yardsticks with p < 0.001.
- **Limits:** every method met every limit in all 50 limit sets (100%).
- **Planner:** reusing ingredients (weight 0.3) cut the shopping list from 24.0 to 16.4 items per plan and raised shared ingredients from 10% to 35%; every plan was complete.
- **Ablation (similar, NDCG@10):** ingredients only 0.452, description only 0.371, nutrition only 0.320, dish type only 0.000, all features 0.505.
- **Rating-weight sweep (pantry):** 0 → 0.913 / 4.28★, 0.05 → 0.911 / 4.42★, 0.1 → 0.910 / 4.47★, 0.2 → 0.896 / 4.58★, 0.3 → 0.868 / 4.68★. The default 0.1 keeps ranking quality within 0.003 of the best.

### 4. SQLite as the recipe store (D43)

> **Update 2026-12-04 (D53–D55):** the data set already lives in SQLite. `npm run db:import` writes all 58,424 cleaned recipes to `data/app.db` in the tables `dataset_recipes`, `dataset_ingredients`, `dataset_recipe_ingredients`, `dataset_recipe_directions`, `dataset_preview_sample` and `dataset_import_runs` (schema: `web/src/lib/server/data/schema.ts`; details: `docs/CSV_TO_SQLITE_PLAN.md`). The cleaning matches the archived pipeline field for field, so Phase 2 can read these tables instead of building `recipes.sqlite`. The plan below is unchanged and kept as written.

A SQLite file becomes the store behind the API. The UI and the API contract do not change.

| Part | Plan |
|---|---|
| File | `data/processed/recipes.sqlite`, written by `npm run train` next to the feature matrices, opened read-only at startup (`file:…?mode=ro`) |
| Tables | `recipes` (id PK, name, description, category, kcal, protein, carbohydrates, fat, duration_minutes, steps, servings, avg_rating, url, directions) · `recipe_ingredients` (recipe_id, ingredient; indexed both ways) · `ingredients` (name PK, recipe_count) |
| Search | FTS5 table `recipes_fts` (name, description) for `/recipes?search=` and ⌘K: word forms, prefixes, ranking. Exact and prefix name matches still come first |
| Code | `ml/src/recsys/data/sqlite_store.py` (build + schema) and `SqliteRecipeRepository` with the same public methods as `RecipeRepository` (`exists`, `get`, `get_many`, `search`, `ingredient_usage`, `suggest_ingredients`). `config.py` gets a `recipes_db` path; a setting chooses the repository, so it can be switched back |
| Stays in memory | The TF-IDF and nutrition matrices and the arrays the models filter on (one vectorised pass keeps the 300 ms target) |
| Dependencies | None new: Python's built-in `sqlite3` |

User data does not go in this read-only file; it gets its own database (section 6).

### 5. Cook from your fridge (contract added in Phase 1)

The fridge page (D48–D50) runs on the preview engine. Phase 2 serves the same contract from the service:

| Endpoint | Phase 1 (preview) | Phase 2 (service) |
|---|---|---|
| `POST /api/fridge/recommendations` | `lib/server/preview/fridge.ts` over 728 recipes | A FastAPI route on all 58,424 recipes. Hard filters as a boolean mask, then the D50 score as one vectorised pass over the ingredient matrix. Same buckets, reasons and suggestions. |
| `POST /api/ingredients/resolve` | `ingredient-matching.ts` rules | The same synonym and family rules, ported to `ml/src/recsys/data/`, so the web and the service agree. |
| `GET /api/ingredients` | Starts-with, alias, then contains | The same order, from SQLite FTS (D43). |

Notes for the port:
- Keep the response shape: `fridge`, `counts` (before `count` cuts the lists), `buckets`, `applied`, `suggestions` (only when every bucket is empty) and `scoring.weights`.
- Diet stays approximate unless the data gains diet tags. The keyword lists are in `fridge-config.ts`.
- Evaluate it with the pantry protocol above, plus a bucket check: a held-out recipe whose ingredients are all in the query must land in Cook now.
- Optional: TF-IDF on ingredient lists (ws_2026_3 p. 17, 29–31) as a tie-break. "How we picked these" already names it as the upgrade.

### 6. Saved user data (D51, D52)

> **Update 2026-12-04: built** (D56–D58). The tables are prefixed `app_` and keyed by `user_id` (`app_users` holds the two demo roles), the role travels in an `x-demo-role` header instead of a cookie, the data shares `data/app.db` with the data set, and an interaction log, fridge preferences and the knowledge base were added. The contract tests in `web/src/lib/user-data/store-contract.ts` run against all three stores. The plan below is kept as written.

Phase 1 saves searches and weekly plans per role (Admin, User; Guest saves nothing) in the browser's `localStorage`, behind the `UserDataStore` interface in `web/src/lib/user-data/store.ts`. See `docs/USER_DATA_PLAN.md`. Phase 2 moves it to SQLite without changing the pages:

| Table | Columns | Notes |
|---|---|---|
| `roles` | `id` PK (`admin`, `user`) · `created_at` | Seeded. Guest has no row. Becomes `profiles` if real accounts are ever added |
| `searches` | `id` PK · `role_id` FK (cascade) · `ingredients` JSON · `use_staples` · `staples` JSON · `filters` JSON · `query_key` · `result_count` · `created_at` · `updated_at` | Unique on (`role_id`, `query_key`); `query_key` = `searchQueryKey()` in `local-store.ts`. Keep the last 50 per role |
| `search_opened_recipes` | `search_id` FK (cascade) · `recipe_id` · `recipe_name` · `bucket` · `rank` · `open_count` · `last_opened_at` | PK (`search_id`, `recipe_id`) |
| `meal_plans` | `id` PK · `role_id` FK (cascade) · `name` · `week_start` (a Monday) · `settings` JSON · `created_at` · `updated_at` | Unique on (`role_id`, `week_start`, lower(`name`)) |
| `meal_plan_items` | `plan_id` FK (cascade) · `day` (0–6) · `position` · `recipe_id` · `recipe_name` | Unique on (`plan_id`, `day`, `position`) |

The swap:
1. Write `data/app.db` (gitignored), separate from the read-only `recipes.sqlite`.
2. Add `/api/me/*` routes (searches, opened recipes, plans, duplicate, export, clear) that take the role from a cookie set by the switcher, never from the body. Same `{error: {code, message}}` shape; the `UserDataError` codes (`not_found`, `plan_exists`, `validation_error`) map to 404, 409 and 422.
3. Add an `ApiUserDataStore` that implements `UserDataStore` with `fetch`, and return it from `userDataStore()` in `queries.ts`. The hooks and pages stay as they are.
4. Run `local-store.test.ts` against the new store as a parity test. Optionally offer a one-time import of the browser data.

**Implicit feedback.** Each saved search records which recipes were opened, with their rank and bucket. That is implicit feedback (ws_2026_2 p. 31, ws_2026_7 p. 10). Phase 1 stores it but does not use it. Possible later uses, none of them promised: click-through by rank as an online signal, a profile built from opened recipes (mean TF-IDF, ws_2026_3 p. 29) as a tie-break, and a check for feedback loops (ws_2026_2 p. 7). Clicks are cheap to fake (ws_2026_7 p. 10), so they should never outweigh the user's own filters.

### 7. Personalisation from ratings (D70)

Since 2026-12-14 Admin and User can rate a recipe from 1 to 5 whole stars in the fridge drawer, and since 2026-12-16 also on the recipe page (`docs/USER_RATINGS_PLAN.md`, D72). Phase 1 only stores them; Phase 2 uses them for a content-based user profile. Collaborative filtering stays out (D1): two demo roles are two rows of a user–item matrix, far too few neighbours.

| Part | Plan |
|---|---|
| Input | The Python service opens `data/app.db` read-only (`file:…?mode=ro`) and reads `app_recipe_ratings` (`user_id`, `recipe_id`, `stars`, `updated_at`) next to the ingredient TF-IDF matrix that `train` already builds. Ratings for recipe ids the matrix does not have are skipped and counted in the log |
| Profile | For role *u* with ratings r_ui and their mean r̄_u: **p(u) = Σ_i (r_ui − r̄_u) · tfidf(i) / Σ_i \|r_ui − r̄_u\|**. Recipes rated above the role's mean pull the profile towards their ingredients; those below push it away. This extends the deck's average of liked recipes, p(u) = 1/\|I_u+\| · Σ tf-idf(x) (ws_2026_3 pp. 29–31), so dislikes count too |
| Cold start | Fewer than 3 ratings, or all ratings equal (the denominator is 0): no profile, and the service ranks exactly as today (ws_2026_3 pp. 19–24) |
| Use | Either a small extra term in the hybrid score, `w_profile · cosine(p(u), tfidf(recipe))` with `w_profile` in the range of D18's rating weight, or a separate "For you" list. The cascade runs first, so a profile can never bring back a recipe that breaks the user's own filters, and the fridge buckets (D50) stay as they are |
| Evaluation | Leave-one-out on each role's ratings: hide one rated recipe, build the profile from the rest, rank the candidates, and score NDCG@10 with the hidden recipe's stars as its gain. Plus a weight sweep 0–0.3 like the rating-weight sweep above. With two demo roles this is a smoke test, not a study; report it with the number of ratings next to it |
| Endpoint sketch | `GET /recommendations/for-user?role=user&k=10`, behind the same `x-demo-role` header (D57); answers the existing recipe list shape, with a reason that names the ingredients the profile weights most |
| Tests | Profile maths on a hand-computed example (two liked, one disliked recipe); cold start at 0, 2 and 3 ratings and with equal ratings; the cascade still filters; latency stays under 300 ms |

## Definition of done

- [ ] Archive restored; `npm run setup`, `train`, `evaluate` and `dev` work from a clean clone on Windows.
- [ ] The fridge endpoints run on the service with the same contract and pass the bucket check.
- [ ] Every `/api/*` route proxies to the service again; `web/src/lib/server/preview/` and the Preview data badge are gone.
- [ ] Evaluation page back, with findings computed from `evaluation.json` (D45); results within the targets above.
- [ ] Saved user data in `data/app.db` behind `UserDataStore`, passing the same store tests as the browser version.
- [ ] Optional: the ratings profile (§7) with its cold-start fallback, leave-one-out result and weight sweep.
- [ ] SQLite store with a parity test (same records, filters, sort orders and pages as the in-memory repository) and FTS ranking tests.
- [ ] `npm test` (pytest + Vitest), `npm run lint`, `npm run e2e` (axe: 0 violations) and `npm run latency` (< 300 ms) pass.
- [ ] README (architecture and results), DEMO_SCRIPT ("How well it works" section), DECISIONS and this file updated.

## Open items carried over from Phase 1

- Lighthouse was not run (an extra library). axe reports 0 violations on every page.
- The lecture decks (`ws_2026_*.pdf`) are now in `Requirements/knowledge/`.

## How to pick it up

1. Read this file, D41–D47 in `docs/DECISIONS.md` and `docs/REQUIREMENTS_SUMMARY.md`.
2. Copy the archive back (table above), then run `npm run setup`, `npm run train`, `npm run dev`. Confirm `npm test` passes before changing anything.
3. Reconnect the routes, restore the Evaluation page, then write the SQLite parity test against the current repository before adding the SQLite repository.
