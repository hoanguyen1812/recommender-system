# CSV → SQLite plan

**Status: built (2026-12-04); the import was rewritten in Python on 2026-12-09 (D67, `data-cleaning/`), so paths under `web/scripts/db-import/` below are historical.** Option A approved by the student; driver `better-sqlite3` with Drizzle; the Phase 2 note is in `PHASE2_PLAN.md`. Decisions D53–D55.

## Outcome

| Check | Result |
|---|---|
| Import | 58,424 rows read, 58,424 imported, 0 rejected, about 11–15 s on Windows. 15,464 duplicate or blank ingredient entries merged in 9,643 recipes and counted in the report |
| Cleaning port | Equal to the archived `recipes.parquet` on every field of all 58,424 recipes (one-off check with the archive's Python), and to all 728 `catalog.json` recipes (`integrity.test.ts`) |
| Parity | 559 golden API responses captured from the `catalog.json` build; all identical after the switch (`web/src/test/golden/parity.test.ts`) |
| Integrity | Row counts equal the report, no foreign key problems, no orphans or unused ingredients, merged entries accounted for (`web/src/lib/server/data/integrity.test.ts`) |
| Re-import | Rebuilds only `dataset_*` tables; an app table survives two imports; a failed import leaves the previous data (historical: `web/scripts/db-import/import.test.ts`; now `data-cleaning/tests/test_import.py`) |
| Speed | Every timed call under 2 ms in process (§12) |
| Pages | Playwright: 46 tests pass against the SQLite build (fridge, planner, saved data, axe on every page, desktop and mobile) |

The sections below are the plan as approved, updated where the build differs.

## 1. What the code base actually looks like

The brief assumes a layout that this repository no longer has. The plan below follows the real code, so these differences matter:

| The brief says | What is here | Effect on the plan |
|---|---|---|
| The website reads the **CSV files** through a loader in `src/server/data/` | The website reads **`web/src/lib/server/preview/catalog.json`**: 728 recipes already cleaned by the archived Python pipeline, plus the 7 algorithm descriptions (D47). Nothing at runtime reads a CSV. | The import builds SQLite from the CSV; the runtime swap replaces `catalog.json`, not a CSV loader. |
| Several CSVs in `data/raw/` (recipes, ingredients, users, ratings) | **One** CSV: `Requirements/all_recipe.csv` (61.8 MB). There is no `data/` folder in this project. | One source file. The import reads it in place and never writes to it. |
| Dataset users and ratings | **None.** Each recipe has one average rating and no rating counts. `cook_id` is the recipe author's profile URL, not a rater. | No `dataset_users` or `ratings` tables. The author URL is kept as a recipe column. "Recommendations for dataset users" become the per-use-case calls the app really makes. |
| Drizzle + SQLite in `data/app.db`, app tables `profiles`, `searches`, `meal_plans` | No database. Drizzle and libSQL were tried and removed (D51). Saved searches and plans live in the browser (`localStorage`, `UserDataStore`). | The database is new. There is no server-side user data yet, so the import cannot touch any; the rebuild is still written so that future app tables are safe. |
| `RecommenderProvider` / `MockProvider` | The preview engine in `web/src/lib/server/preview/` (`fridge.ts`, `models.ts`, `planners.ts`, `constraints.ts`, `relaxation.ts`, `features.ts`, `ingredient-matching.ts`). | "Scoring does not change" means these files keep their logic; only `catalog.ts` changes where its data comes from. |
| Knowledge Map in `src/content/knowledge-map.ts` | `knowledge-map.ts` at the repo root, as `CLAUDE.md` says | Use the real path. |
| Evaluation outputs | The Evaluation page and `evaluation.json` are archived (D47); `/api/health` reports `evaluationAvailable: false`. | Nothing to snapshot beyond Compare. |
| Explore needs server-side pagination | `/api/recipes` already pages, searches and filters on the server (`listRecipes`). | Explore keeps its contract; only the query moves into SQL. |

## 2. The decision that shapes everything: which recipes the app shows

The brief asks for two things that cannot both hold:

- migrate **all** CSV data, and
- recommendations, search and stats **identical** to today.

Today's results come from the 728-recipe sample. If the app read all 58,424 recipes, every list, score, count and chart would change. Even ingredient matching would change, because `canonicalCatalogName` folds "fresh X" into "X" only when "X" occurs in the active recipe set.

**Recommended (option A):** import **every** CSV row into SQLite, and record the 728 preview recipes in a `dataset_preview_sample` table. The app reads the sample from SQLite, so its output stays identical and parity can be proved. Showing the whole data set later is a change to one repository query plus the site copy, and belongs to Phase 2, where the results are meant to change.

Option B (the app reads all 58,424 recipes) drops the parity goal and is a product change, so it is not planned here.

The rest of this plan assumes option A.

## 3. CSV profile (`Requirements/all_recipe.csv`)

| Measure | Value |
|---|---|
| Rows | 58,424 (plus header). Every row has 17 fields; no embedded newlines; no malformed rows |
| Primary key | The unnamed first column: unique integers 1–256,385 (gaps). It is the `id` the app and its URLs use today |
| `recipe_id` | The allrecipes.com URL, unique (0 duplicates); an alternate key |
| `recipe_name` | 1,287 names are shared by more than one recipe. They are different recipes (different URLs), so all are kept |
| Nulls | `cook_id` 20,685 · `duration` 18,094 · `avg_rating` 11,687. All other columns are always filled |
| Numbers | All numeric columns parse. kcal 0–877, protein 0–46.6, carbs 0–270.5, fat 0–99.1 (all per 100 g); preparation steps 1–27; servings 1–832; avg rating 1–5 |
| `duration` | 2–42,635 min. 27 rows are over 1,440 min (24 h) and the cleaning treats them as unknown |
| `recipe_category_name` | Always `Recipes`. The dish type the app shows is derived from the recipe name |
| `cook_id` | 25,125 distinct author URLs (one URL covers 784 recipes, a brand page covers 630) |
| `ingredients_list` | A Python list literal, e.g. `['fig spread', 'broccoli floret']`. 526,922 entries, 1–35 per recipe, 3,322 distinct names after trim + lower-case. In 9,643 recipes, 15,464 entries are duplicates or blanks once trimmed and lower-cased; the cleaning merges them |
| `ingredients` | Always equals the length of the raw `ingredients_list` |
| `recipe_directions` | Steps joined with `<br>` |
| `recipe_description` | Often wrapped in single quotes, which the cleaning removes |
| Text | No HTML entities. 4,397 rows contain non-ASCII characters |
| The preview sample | All 728 ids in `catalog.json` exist in the CSV |

**Cleaning parity, already checked.** Applying the archived cleaning rules (`recommender-system-phase2-archive/ml/src/recsys/data/cleaning.py` and `categories.py`) to the CSV reproduces all 728 `catalog.json` recipes exactly: names, URLs, descriptions, directions, ingredient lists and order, categories, ratings, durations, servings, steps and nutrients, with zero mismatches.

## 4. Where the app reads recipe data today

Everything goes through `web/src/lib/server/preview/catalog.ts`, which parses `catalog.json` once at module load:

| Export | Used by |
|---|---|
| `PREVIEW_RECIPES` (array, sorted by id) | `catalog-queries.ts` (health, stats, `/api/recipes`), `constraints.ts`, `features.ts` (TF-IDF style vectors, nutrient scaling), `fridge.ts`, `ingredient-matching.ts` (vocabulary, canonical names), `relaxation.ts` |
| `findRecipe(id)` | `catalog-queries.ts` (`/api/recipes/{id}`), `planners.ts`, `recommendations.ts`, tests |
| `INGREDIENT_USAGE`, `INGREDIENT_VOCABULARY` | stats (top ingredients, ingredient count), autocomplete (via `ingredient-matching.ts`), `models.ts` |
| `ratingQuality`, `nonStapleIngredients`, `perPortion`, `recipeSummary`, `recipeDetail` | the models, planners and fridge (pure functions of a recipe) |
| `PREVIEW_ALGORITHMS` | `/api/algorithms`, `models.ts`, health |

Tests that read it: `preview.test.ts`, `fridge.test.ts`, `app/api/routes.test.ts`. Scripts: none.

The engine does whole-catalogue passes on every call (vectors, feasibility filters, relaxation counts), so it needs the recipes in memory.

## 5. Schema

One file, `data/app.db` at the repo root (git-ignored). Every dataset table starts with `dataset_`; app tables (none yet) never do. The import only ever drops and recreates `dataset_*` tables.

```mermaid
erDiagram
  dataset_recipes ||--o{ dataset_recipe_ingredients : has
  dataset_ingredients ||--o{ dataset_recipe_ingredients : "used in"
  dataset_recipes ||--o{ dataset_recipe_directions : has
  dataset_recipes ||--o| dataset_preview_sample : "in preview"
  dataset_recipes {
    integer id PK "CSV index column"
    text url UK "CSV recipe_id"
    text name
    text name_lower
    text category "derived from name"
    real avg_rating "nullable"
    real duration_minutes "nullable, cleaned"
    integer servings
    integer preparation_steps
    real kcal_per_100g
  }
  dataset_ingredients {
    integer id PK
    text name UK "trimmed, lower-case"
  }
  dataset_recipe_ingredients {
    integer recipe_id PK,FK
    integer position PK
    integer ingredient_id FK
  }
  dataset_recipe_directions {
    integer recipe_id PK,FK
    integer step_number PK
    text text
  }
  dataset_preview_sample {
    integer recipe_id PK,FK
  }
  dataset_import_runs {
    integer id PK
    text source_sha256
    integer rows_read
    integer rows_imported
    integer rows_rejected
  }
```

**`dataset_recipes`**

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PRIMARY KEY | The CSV index column, unchanged |
| `url` | TEXT NOT NULL UNIQUE | CSV `recipe_id` |
| `name` | TEXT NOT NULL | Cleaned name |
| `name_lower` | TEXT NOT NULL | `name.toLowerCase()` computed in JavaScript, so search matches the current `includes` exactly, including non-ASCII letters |
| `name_sort_rank` | INTEGER NOT NULL | Position when sorted by `name_lower.localeCompare` then id, computed at import. Lets SQL reproduce the current "name" sort, which SQLite collation cannot |
| `description` | TEXT NOT NULL | Cleaned (wrapping quotes removed) |
| `description_raw` | TEXT NOT NULL | As in the CSV |
| `directions_raw` | TEXT NOT NULL | As in the CSV, `<br>`-joined |
| `ingredients_list_raw` | TEXT NOT NULL | The Python list literal, as in the CSV (keeps the merged duplicates) |
| `category` | TEXT NOT NULL | Dish type derived from the name (§7) |
| `source_category` | TEXT NOT NULL | CSV `recipe_category_name` (always `Recipes`) |
| `author_url` | TEXT NULL | CSV `cook_id` |
| `kcal`, `protein`, `carbohydrates`, `fat` | REAL NOT NULL | Per 100 g, as in the CSV |
| `duration_minutes` | REAL NULL | Cleaned: null when missing or over 1,440 |
| `duration_minutes_raw` | REAL NULL | As in the CSV |
| `preparation_steps` | INTEGER NOT NULL | CSV `preperation_steps` |
| `servings` | INTEGER NOT NULL | |
| `ingredient_count` | INTEGER NOT NULL | Number of ingredients after merging duplicates (what the app shows) |
| `ingredient_count_raw` | INTEGER NOT NULL | CSV `ingredients` |
| `avg_rating` | REAL NULL | |

Indexes: `(category, avg_rating DESC, id)`, `(avg_rating DESC, id)`, `(duration_minutes, id)`, `(name_sort_rank)`. Name search uses `instr(name_lower, ?)`; at 728 rows (or 58,424) a scan is well inside the time budget, so no extra text index (§10).

**`dataset_ingredients`**: `id` INTEGER PRIMARY KEY, `name` TEXT NOT NULL UNIQUE (trimmed, lower-case: the same form `catalog.json` uses today).

**`dataset_recipe_ingredients`**: `recipe_id` → `dataset_recipes.id`, `position` (0-based order in the cleaned list), `ingredient_id` → `dataset_ingredients.id`, `raw_name` TEXT (the list entry exactly as in the CSV, before trim and lower-case). Primary key `(recipe_id, position)`, unique `(recipe_id, ingredient_id)`, index `(ingredient_id)`.

**`dataset_recipe_directions`**: `recipe_id`, `step_number` (1-based), `text`. Primary key `(recipe_id, step_number)`.

**`dataset_preview_sample`**: `recipe_id` PRIMARY KEY → `dataset_recipes.id`. Filled from a committed list of the 728 ids (historical: `web/scripts/db-import/preview-sample-ids.json`; now `data-cleaning/reference/preview-sample-ids.json`, extracted once from `catalog.json`).

**`dataset_import_runs`**: one row per import: start and finish time, source path, SHA-256 of the CSV, rows read / imported / rejected, merged ingredient entries, and the report JSON.

Foreign keys are declared and `PRAGMA foreign_keys = ON` is set on every connection.

**Not in the database:** the 7 algorithm descriptions. They are app configuration, not CSV data, so they move from `catalog.json` to `web/src/lib/server/preview/algorithms.ts` unchanged.

## 6. Column mapping

| CSV column | Table.column | Transformation |
|---|---|---|
| *(unnamed index)* | `dataset_recipes.id` | integer |
| `recipe_id` | `dataset_recipes.url` | none |
| `recipe_name` | `name`, `name_lower`, `name_sort_rank`, `category` | HTML-unescape + trim; lower-case; sort rank; dish type |
| `recipe_description` | `description`, `description_raw` | unescape, trim, strip one pair of wrapping quotes |
| `cook_id` | `author_url` | empty → null |
| `kcal`, `protein`, `carbohydrates`, `fat` | same names | float |
| `duration` | `duration_minutes`, `duration_minutes_raw` | float; cleaned value null if over 1,440 |
| `preperation_steps` | `preparation_steps` | integer |
| `servings` | `servings` | integer |
| `ingredients` | `ingredient_count_raw` | integer |
| `avg_rating` | `avg_rating` | float, empty → null |
| `recipe_directions` | `dataset_recipe_directions`, `directions_raw` | unescape, split on `<br>`, trim, drop empty steps |
| `recipe_category_name` | `source_category` | none |
| `ingredients_list` | `dataset_ingredients`, `dataset_recipe_ingredients`, `ingredients_list_raw`, `ingredient_count` | parse the Python list literal; trim + lower-case; drop blanks; keep the first of each duplicate, in order |

## 7. Cleaning and ingredient normalisation

The cleaning that produced `catalog.json` lives only in the archived Python code. The import ports it to TypeScript, line for line, in `web/scripts/db-import/cleaning.ts`, `python-literals.ts` (the ingredient list literal) and `categories.ts` (historical; since D67 the cleaning and `derive_category` live in `data-cleaning/src/recipe_cleaning/`, see `docs/DATA_CLEANING_PLAN.md`): quote stripping, direction splitting, the ingredient list rules and `derive_category` (head-noun rule, tie-break by last match then longest keyword). The keyword lists were exported unchanged from the archived `categories.py` into `category-keywords.json`. The Python code is not touched.

**Ingredient normalisation.** The stored `name` is trim + lower-case, exactly what `catalog.json` holds today. The app's own `normaliseIngredient` (`web/src/lib/ingredients/normalise.ts`) is **not** applied at import, because the catalogue never had it applied: the engine calls `cleanIngredientText` and `canonicalCatalogName` on these names at runtime, and that code stays as it is. Applying it at import would change matches and results. The raw entry is kept in `raw_name`.

**Proving the port.** The import checks itself against two references and fails on any difference:
1. every one of the 728 sample recipes must equal its `catalog.json` record, field by field (run once, before `catalog.json` is deleted, and kept as a test fixture afterwards);
2. a one-off check against the archived `recipes.parquet` (all 58,424 cleaned rows, read with the archive's own Python environment) for categories, ingredient lists and durations. This is a verification run, not a dependency.

## 8. The import: `npm run db:import`

- Historical (replaced by `python -m recipe_cleaning import` in `data-cleaning/`, D67): `web/scripts/db-import/import.ts`, run with Node type stripping (no build step), wired as `db:import` in `web/package.json` and the root `package.json`. Reads `Requirements/all_recipe.csv` (path overridable with `RECSYS_SOURCE_CSV`), writes `data/app.db` (`RECSYS_DB_PATH`, relative to `web/`).
- Streams the file with `csv-parse`, validates each row with a Zod schema (`csv-row.ts`: types, required fields, list literal parses, rating 1–5, positive servings, duplicate ids and URLs), cleans it, and inserts everything with prepared statements in one transaction. One transaction is both the fastest option in SQLite and what makes the rebuild atomic. It then runs `ANALYZE`, so queries start from the 728-row sample (D54).
- **Idempotent:** one transaction drops and recreates only the `dataset_*` tables, then inserts. A failed import rolls back and leaves the previous dataset in place. Tables without the `dataset_` prefix are never touched; an integration test seeds a dummy app table and checks it survives two imports.
- **Never drops data silently:** a rejected row is listed with its CSV line number, recipe id (when readable) and the reasons. Merged duplicate ingredient entries are counted per recipe in the report. The import exits non-zero if any row is rejected, unless `--allow-rejects` is passed.
- **Report:** `data/import-report.json` and a console summary: rows read, imported and rejected, merged ingredient entries, ingredient and link counts, the sample check, duration.
- **Windows:** paths through `node:path`, no shell tools, the database opened with a file path (no `file:` URLs), tested from PowerShell.
- **Empty database at startup:** the connection checks that `dataset_import_runs` has a finished run. If not, the server logs a warning and every API call answers 503 `data_not_loaded` with `"The recipe data is not loaded. Run npm run db:import, then restart npm run dev."` (`routes.ts`); the pages show their error state.
- **Setup:** `npm install` (its `postinstall` installs `web/`) → `npm run db:import` → `npm run dev`.

## 9. Runtime: repositories

New folder `web/src/lib/server/data/` (server-only, `import "server-only"`):

| File | Contents |
|---|---|
| `db.ts` | Opens `data/app.db` read-only, once per process; foreign keys on; reports `ready`, `missing_file` or `not_imported` |
| `paths.ts` | The database path, shared with the import |
| `schema.ts` | The Drizzle schema for §5 (shared with the import) |
| `repositories.ts` | Builds the three repositories from the connection |
| `recipe-repository.ts` | `RecipeRepository` interface + SQLite version: `previewRecipes()` (the 728 in id order), `findPreviewRecipe(id)`, `findPreviewPage({ words, phrase, category, sort, offset, limit })` returning `{ ids, total }` |
| `ingredient-repository.ts` | `IngredientRepository`: `previewUsageInFirstSeenOrder()` (name + recipe count over the preview set, in first-seen order; `catalog.ts` applies the existing sort, so ties break as before) |
| `stats-repository.ts` | `StatsRepository`: category counts and the rating, duration and kcal columns; the existing bucket, mean and median functions in `catalog-queries.ts` compute the KPIs, so floating-point results match bit for bit |

No `DatasetUserRepository` or `RatingRepository`: the data has neither. When the data set is missing, `catalog.ts` holds empty lists instead of failing at import time, so the routes can answer 503.

**How the engine gets its data.** `catalog.ts` keeps its exports and signatures but fills them from `RecipeRepository.loadPreviewRecipes()` once, at first use, instead of from `catalog.json`. The models, planners, fridge, constraints, relaxation and feature code are not edited, so the scoring cannot change. `catalog.json` is deleted.

**Explore** (`/api/recipes`): filtering, sorting and paging move into SQL (`WHERE` on sample membership, category and `instr(name_lower, word)` for each word; `ORDER BY` reproducing each current comparator, including `name_sort_rank` for "name" and the match-tier / name-length / rating order for "relevance"). `/api/recipes/{id}` reads one row. The response shape and the page do not change.

No SQL in route handlers or components: routes call `catalog-queries.ts`, which calls the repositories.

## 10. FTS5

Not used. Today's search is a substring match (`"chick"` finds "Chickpea" and "Chicken"; `"icken"` finds "Chicken"), and autocomplete ranks exact, starts-with, alias, then contains. FTS5 matches whole tokens or prefixes, so it would drop infix matches and reorder results. `instr` on `name_lower` keeps the current behaviour, and the data is small enough that it is fast (§12). Autocomplete keeps its in-memory index built from the same SQLite data.

## 11. Parity: proving nothing changed

1. **Golden snapshots first**, from the `catalog.json` build: `web/src/test/golden/cases.ts` lists the 559 calls, and `capture.test.ts` (with `CAPTURE_GOLDEN=1`) wrote `responses.json` before any switch. They are never re-captured:
   - `/api/health`, `/api/stats`, `/api/algorithms` (with and without a use case)
   - `/api/ingredients` for ~20 queries (exact, prefix, infix, alias, "fresh …", unknown, empty)
   - `/api/ingredients/resolve` for typed lists
   - `/api/recipes/{id}` for ~25 ids (incl. null rating, null duration, the over-24 h case if sampled, non-ASCII names) and a missing id
   - `/api/recipes` for every sort × several searches × categories × pages, including the last page and an empty result
   - `/api/fridge/recommendations` for the app's example fridges plus ~6 more, with filters and `maxMissing` 0–3
   - `/api/recommendations/pantry`, `/constraints` and `/api/recipes/{id}/similar` for every algorithm and a few seeds and limit sets (this covers Compare)
   - `/api/plans/weekly` and `/api/plans/group` with and without limits, including a case that needs relaxations
2. **After the switch**, a Vitest parity suite runs the same calls against the SQLite build and requires deep equality: same items, same order, same numbers to the last bit. A difference is investigated and fixed in the data layer; the snapshots are never regenerated to make a test pass.
3. **Integrity tests** on a freshly imported database: row counts equal `import-report.json`; `PRAGMA foreign_key_check` is empty; every recipe has at least one ingredient and one direction; no unused ingredients; `ingredient_count` equals the link count; all 728 sample ids exist; the sample recipes equal the `catalog.json` fixture.
4. Existing unit, route and e2e tests run unchanged against the SQLite build.

## 12. Performance

Measured in process with `timings.test.ts` (`MEASURE_TIMINGS=before` or `after`): 20 warm calls per case through the real route handlers. Raw numbers are in `web/src/test/golden/timings-before.json` and `timings-after.json`.

| Call | p50 before | p50 after | p95 before | p95 after |
|---|---|---|---|---|
| `GET /api/health` | 0.15 ms | 0.29 ms | 0.40 ms | 0.54 ms |
| `GET /api/stats` | 0.61 ms | 1.69 ms | 0.90 ms | 1.99 ms |
| `GET /api/ingredients?search=chick` | 0.14 ms | 0.14 ms | 0.23 ms | 0.27 ms |
| `GET /api/recipes/3821` | 0.10 ms | 0.70 ms | 0.17 ms | 0.82 ms |
| `GET /api/recipes?search=soup` | 0.32 ms | 0.98 ms | 0.39 ms | 1.11 ms |
| `GET /api/recipes?sort=name` | 0.49 ms | 0.96 ms | 0.60 ms | 1.25 ms |
| `POST /api/fridge/recommendations` | 2.16 ms | 2.18 ms | 3.38 ms | 3.20 ms |
| `POST /api/recommendations/pantry` (hybrid) | 0.85 ms | 0.78 ms | 1.21 ms | 1.14 ms |
| `GET /api/recipes/3821/similar` | 1.25 ms | 1.14 ms | 2.51 ms | 1.51 ms |
| `POST /api/recommendations/constraints` | 3.85 ms | 3.48 ms | 4.93 ms | 4.57 ms |
| `POST /api/plans/weekly` | 2.46 ms | 2.30 ms | 5.44 ms | 2.73 ms |
| `POST /api/plans/group` | 1.24 ms | 1.08 ms | 1.60 ms | 1.98 ms |

Before `ANALYZE` was added, `/api/stats` took 78 ms and the Explore search 193 ms, because SQLite scanned all 58,424 recipes. Over HTTP against `next dev`, including first, uncompiled calls, every call checked stayed under 120 ms.

## 13. Tooling choice

- **Driver:** `better-sqlite3` 13 (synchronous, so the engine's synchronous functions stay as they are). Version 13 ships its Windows binaries inside the npm package, so nothing is downloaded at install, but it needs Node.js 22 or later; the README now says so.
- **ORM:** `drizzle-orm` for the schema and typed queries, `drizzle-kit` for the migration files, as the brief asks. (D51 removed Drizzle only because user data moved to the browser.)
- **CSV:** `csv-parse`, used by the import only.
- New decision records in `docs/DECISIONS.md` for option A, the driver and "no FTS5".

## 14. Documents and Knowledge Map

- `README.md`: setup with `db:import`, the data section, the Mermaid ER diagram, and the architecture diagram's data store.
- `docs/PHASE2_PLAN.md`: a short note that the data set now lives in `data/app.db` (`dataset_*` tables) and Phase 2 can read it instead of rebuilding it. The brief names `docs/PHASE2_HANDOFF.md`, which does not exist; the note goes in `PHASE2_PLAN.md` unless you want a separate file. Nothing else in the Phase 2 plan changes.
- `knowledge-map.ts`: today it points at 7 engine files, which keep their paths. Add the data layer (`web/src/lib/server/data/*`) and the import (historical: `tools/db-import/*`; now `data-cleaning/`) to the features that read recipes, then `npm run check:knowledge-map` and `npm run docs:knowledge-map`. No screenshot changes, because no page changes.

## 15. Order of work after approval

1. Golden snapshots and "before" timings from the `catalog.json` build.
2. Drizzle schema and migration.
3. Import script, cleaning port, report, and the two cleaning checks.
4. Repositories; `catalog.ts` reads from them; `algorithms.ts`.
5. Parity and integrity tests.
6. Explore query in SQL.
7. Delete `catalog.json` from the runtime; clean up.
8. Docs, decisions and Knowledge Map; lint, typecheck, tests, e2e, page checks in the browser.

## 16. Answers

1. **Option A:** approved 2026-12-04.
2. **Driver:** `better-sqlite3` with Drizzle (the default; no objection raised).
3. **Phase 2 note:** in `PHASE2_PLAN.md` §4.

## 17. Not done here

- Showing all 58,424 recipes in the app. That is a Phase 2 change, because it changes every result.
- Screenshots in the in-app browser: another session's `next dev` held this folder, so pages were checked with Playwright and over HTTP instead.
