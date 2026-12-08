# Role and goal

You are a senior full-stack engineer working in this recommender-system demo (Next.js App Router, TypeScript, Zod, Drizzle ORM + SQLite in `data/app.db`, placeholder backend behind `RecommenderProvider`, Knowledge Map in `src/content/knowledge-map.ts`). The website currently reads the dataset straight from the **CSV files**.

**Goal:** migrate the **CSV dataset into SQLite** and have the website read and display the data from SQLite instead of from the CSV files.

**Strict scope:**
- Migrate **only the CSV data**: recipes, ingredients, users, ratings and anything else in the CSVs.
- **Do not change anything ML-related:**
  - do not touch the Python/ML code or Phase 2 plans
  - do not change the recommendation or scoring logic in the `MockProvider` (weights, rules, normalisation behaviour)
  - do not change the API contract or the results users see

  The **only** thing that changes is *where the data is read from*. Recommendations, search results and stats must come out **exactly the same** as before.
- Do not change the UI, apart from what is needed to show the data from the database, such as server-side pagination.
- The original CSV files stay untouched in `data/raw/` as the source of truth for the import.

Follow the existing architecture and conventions, and the Knowledge Map rule in `CLAUDE.md`.

---

# Step 1: Analyse and plan (no code yet)

1. **Profile every CSV:** columns, types, row counts, primary keys, how the files relate to each other, nulls, duplicates, malformed rows, and how multi-value fields are encoded (e.g. ingredient lists or tags stored as strings).
2. **Find every place the app reads the CSVs:** the loader/cache in `src/server/data/`, the `MockProvider`, autocomplete, stats, explore, the dataset-user lookups, tests and scripts.
3. Write `docs/CSV_TO_SQLITE_PLAN.md` containing:
   - **The schema:** normalised tables (for example `recipes`, `ingredients`, `recipe_ingredients`, `tags`/`recipe_tags`, `dataset_users`, `ratings`; adapt this to the real data) with types, primary and foreign keys, and indexes for the queries the app actually runs.
     - Keep the **original IDs** from the CSVs.
     - Keep the dataset tables clearly separate from the app tables (`profiles`, `searches`, `meal_plans`…).
   - **The column mapping:** CSV column → table.column, plus the transformation applied.
   - **Ingredient normalisation:** store both the raw and the normalised value, using the **existing** normalisation function unchanged so that results stay identical.
   - **The parity strategy:** how you will prove the output has not changed (see Step 3).
   - Whether to use SQLite FTS5 for search and autocomplete. If it would change result order, say so and keep the current behaviour.
4. **Stop and show me the plan.** Wait for my approval.

---

# Step 2: Build the import

- Add the Drizzle schema and migration for the dataset tables.
- Write the import script `npm run db:import` with these properties:
  - It is **idempotent**: it rebuilds only the dataset tables and **never touches user data** (profiles, searches, meal plans).
  - It streams the CSVs (for example with `csv-parse`), validates each row with Zod, and inserts in batched transactions so the import is fast.
  - It writes an **import report** to `data/import-report.json` and prints a summary: rows read, imported and rejected per file, with the reasons for rejections.
  - It never silently drops data. Rejected rows are listed with their row number.
  - It works on Windows.
- If the dataset tables are empty when the app starts, either run the import automatically or show a clear message telling the developer to run `npm run db:import`.
- Update the setup to `npm install` → `npm run db:import` → `npm run dev`.

---

# Step 3: Switch the app to SQLite

- Add **repositories** behind interfaces, for example `RecipeRepository`, `IngredientRepository`, `DatasetUserRepository` and `RatingRepository`. They provide the queries the app needs: get by ID, search with pagination, filter (time, cuisine, diet), autocomplete, stats aggregates, a user's ratings, and popularity.
- Point the `MockProvider` and services at these repositories instead of the CSV loader. **The scoring code itself does not change.** Only its data inputs come from the repositories. If the mock scoring needs data in memory, load it once from SQLite at startup in the same shape the CSV loader produced.
- Move listing pages (Explore, user lists) to **server-side pagination, search and filtering** where they currently load everything. The visible behaviour and results stay the same.
- Remove the CSV loader from the runtime code path, and keep CSV parsing only in the import script.
- Database access stays server-only. Don't put SQL in route handlers or components.

**Parity: proof that nothing changed**
- **Before switching**, capture **golden snapshots** from the current CSV-based implementation:
  - dataset stats
  - autocomplete for a set of queries
  - item and user lookups
  - Explore results for a few filters
  - Cook from your fridge results for 5–10 example fridges (including filters and maxMissing)
  - recommendations for several dataset users and methods
  - the existing compare and evaluation outputs
- **After switching**, add parity tests that run the same calls against the SQLite implementation and require **identical results**: same items, same order, same scores. If anything differs, find the cause and fix it. Do not update the snapshots to make the tests pass.
- Add data-integrity tests: the row counts match the import report, foreign keys are valid, and there are no orphaned links.

**Performance:** typical API calls should respond in under ~200 ms locally. Add indexes where the queries need them, and report the timings before and after the migration.

---

# Knowledge Map rule

Update `src/content/knowledge-map.ts` in the same step for any feature whose implementation or file paths change: new repositories, a removed CSV loader, changed routes. Fix the paths and keep the existing concept mappings, since behaviour hasn't changed. Run `npm run check:knowledge-map`, regenerate `docs/knowledge-map.md`, and end each step report with a short **"Knowledge Map changes"** list.

---

# How to work

Plan → my approval → golden snapshots from the CSV version → schema and migration → import script and report → repositories → switch the services and provider → parity and integrity tests → pagination → clean-up of the CSV runtime code → docs.

After each step:
- run lint, typecheck, tests and `check:knowledge-map`
- check the main pages in the browser: Cook from your fridge, Explore, Get recommendations, Compare, How well it works and My kitchen

---

# Definition of done

- `npm install` → `npm run db:import` → `npm run dev` works on a fresh Windows machine, and the website reads all dataset data from SQLite.
- The import report shows every CSV row as either imported or rejected with a reason, and no user data is lost when the import is run again.
- The parity tests pass: recommendations, fridge results, search and stats are identical to the CSV version. No ML or scoring logic and no API contract was changed.
- All tests, lint, typecheck and `check:knowledge-map` pass.
- `README.md` (setup, `db:import`, the schema overview as a Mermaid ER diagram), `docs/CSV_TO_SQLITE_PLAN.md` (final state) and `docs/PHASE2_HANDOFF.md` (note that the dataset now lives in SQLite, plus the table names, so Phase 2 can read from there) are updated.

Start with Step 1 now.
