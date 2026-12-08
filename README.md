# Recipe Recommender

A local demo of a food-recipe recommender, built for a Master's project. It covers four tasks from the project proposal:

| Task in the app | Proposal | What it does | Method |
|---|---|---|---|
| **Plan your week** | UC1 | Meals that meet every limit, share ingredients and come with one shopping list | Knowledge-based (filter + utility), greedy planner |
| **Cook from your fridge** (the main feature) | UC2 | Recipes you can cook now, ones missing one or two things, and the rest, each with a reason | Cascade: knowledge-based filters, then content-based ingredient overlap with a small rating weight |
| **More like this** | UC3 | Similar recipes, optionally just as quick and light | Content-based (ingredients, description, dish type, nutrition) |
| **Cook for a group** | UC4 | One menu that respects everyone's exclusions | Knowledge-based filter + content-based profiles, least-misery aggregation |

A hybrid (content + a small rating weight) and two yardsticks (random, highest rated) run alongside. There is no collaborative filtering: the data has no users (see *How it works → For researchers* in the app).

**My kitchen** keeps your recent fridge searches (with the recipes you opened) and your saved weekly plans. Pick a role in the header: **User** or **Admin** saves, **Guest** (the default) saves nothing. There is no password, and the data stays in this browser for now; Phase 2 moves it to SQLite (D51, D52, [`docs/USER_DATA_PLAN.md`](docs/USER_DATA_PLAN.md)).

**This is the Phase 1 preview (D47).** The app answers every request itself, from a fixed sample of 728 real recipes and simplified versions of the methods, and every page shows a **Preview data** badge. The whole data set is imported into SQLite (`data/app.db`); the app reads the 728 preview recipes from there (D53). The full recommendation service, the whole data set (58,424 recipes) and the evaluation are Phase 2: see [`docs/PHASE2_PLAN.md`](docs/PHASE2_PLAN.md).

## Quick start (Windows, PowerShell)

Needs Node.js 22 or later. No Python is needed.

```powershell
npm install
```

```powershell
npm run db:import
```

```powershell
npm run dev
```

Then open <http://localhost:3000>. `npm install` installs the web dependencies and the knowledge map tools in `tools/knowledge-map/`. `db:import` reads `Requirements/all_recipe.csv` into `data/app.db` (about 15 s) and writes `data/import-report.json`. `dev` starts the Next.js app on :3000. Run `db:import` again whenever you want a fresh copy of the data set; it rebuilds only the `dataset_*` tables. If the import has not run, every API call answers 503 with a message that says to run it.

Behind a corporate proxy, point Node at your CA bundle with `$env:NODE_EXTRA_CA_CERTS = "C:\path\to\ca.pem"`. Leave HTTPS verification on.

## Architecture

```mermaid
flowchart LR
  browser["Browser<br/>Next.js pages, TanStack Query"] -->|"/api/* same origin"| bff["Route handlers :3000<br/>zod request validation, error shape"]
  bff --> engine["Preview engine<br/>simplified knowledge-based, content-based,<br/>hybrid, yardsticks, planners, relaxations"]
  engine --> repos["Repositories<br/>web/src/lib/server/data/"]
  repos --> sqlite[("SQLite data/app.db<br/>58,424 recipes; app reads the 728-recipe preview sample<br/>saved data, interaction log, knowledge base")]
  bff -->|"/api/me/*"| userstore["SqliteUserDataStore<br/>web/src/lib/server/user-data/"]
  userstore --> sqlite
  csv[["Requirements/all_recipe.csv"]] -->|"npm run db:import"| sqlite
  bff -.->|"Phase 2"| api["Recommendation service<br/>FastAPI + SQLite"]
```

- `web/`: Next.js 16 (App Router, TypeScript strict), Tailwind v4, shadcn/ui, Recharts. The browser only talks to `/api/*` on the same origin. All visible text lives in `web/src/content/`.
- `web/src/lib/user-data/`: the `UserDataStore` interface for saved searches and plans per role, and `ApiUserDataStore`, which calls `/api/me/*`. `web/src/lib/server/user-data/`: `SqliteUserDataStore`, which keeps them in SQLite with an interaction log.
- `web/src/lib/server/data/`: the Drizzle schema and the repositories that read the data set from SQLite (server-only; no SQL in routes or components). `web/scripts/db-import/`: the import.
- `web/src/lib/server/preview/`: the preview engine. It follows the API contract in `web/src/lib/api/openapi.json` and gives the same reasons and change suggestions as the full service, so Phase 2 can swap it out without touching the pages.

## Data in SQLite

`npm run db:import` streams the CSV, checks every row with Zod, cleans it with the same rules as the archived Python pipeline (wrapping quotes, `<br>` steps, ingredient lists, durations over 24 h treated as unknown, the dish type derived from the name) and writes everything in one transaction. A failed import leaves the previous data in place. Rejected rows are listed in `data/import-report.json` with their line numbers and reasons; today there are none. Lossy cleaning keeps the raw value next to the clean one.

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
    text category "derived from the name"
    real avg_rating "null when unrated"
    real duration_minutes "null when unknown"
    real kcal "per 100 g, also protein, carbohydrates, fat"
  }
  dataset_ingredients {
    integer id PK
    text name UK
  }
  dataset_recipe_ingredients {
    integer recipe_id PK, FK
    integer position PK
    integer ingredient_id FK
    text raw_name
  }
  dataset_recipe_directions {
    integer recipe_id PK, FK
    integer step_number PK
    text text
  }
  dataset_preview_sample {
    integer recipe_id PK, FK
  }
  dataset_import_runs {
    integer id PK
    text source_sha256
    integer rows_imported
    integer rows_rejected
  }
```

| Table | Rows |
|---|---|
| `dataset_recipes` | 58,424 |
| `dataset_ingredients` | 3,322 |
| `dataset_recipe_ingredients` | 511,458 |
| `dataset_recipe_directions` | 190,968 |
| `dataset_preview_sample` | 728 |

Every dataset table starts with `dataset_`; the other tables never do, so `db:import` never touches them. The full schema, column mapping and checks are in [`docs/CSV_TO_SQLITE_PLAN.md`](docs/CSV_TO_SQLITE_PLAN.md).

## Saved data, interaction log and knowledge base

The same file holds what people enter in the app. The server creates these tables the first time it opens `data/app.db` (migration in `web/drizzle/app/`), so there is no extra setup step. Guests save nothing; Admin and User each have their own rows.

```mermaid
erDiagram
  app_users ||--o{ app_saved_searches : saves
  app_saved_searches ||--o{ app_search_opened_recipes : "opened from"
  app_users ||--o{ app_meal_plans : saves
  app_meal_plans ||--o{ app_meal_plan_items : contains
  app_users ||--o{ app_user_preferences : has
  app_users ||--o{ app_interaction_events : logs
  app_users {
    text id PK "admin or user"
    text role
  }
  app_saved_searches {
    text id PK
    text user_id FK
    text query_key "unique per user"
    text ingredients_json
    text filters_json
  }
  app_search_opened_recipes {
    text search_id PK, FK
    integer recipe_id PK
    text bucket
    integer rank
    integer open_count
  }
  app_meal_plans {
    text id PK
    text user_id FK
    text week_start "a Monday"
    text name
    text settings_json
  }
  app_meal_plan_items {
    text plan_id PK, FK
    integer day PK
    integer position PK
    integer recipe_id
  }
  app_user_preferences {
    text user_id PK, FK
    text preference_key PK "fridge"
    text value_json
  }
  app_interaction_events {
    integer id PK
    text user_id FK
    text event_type "search_saved, recipe_opened, plan_saved, ..."
    integer recipe_id "the item, when there is one"
    text details_json
    text occurred_at
  }
```

| Need | Stored in |
|---|---|
| Interactions of users with items | `app_interaction_events` (every save, open, update and delete, with the recipe id) and `app_search_opened_recipes` (rank, bucket and open count per recipe) |
| User preferences | `app_user_preferences` (the fridge: ingredients, staples, exclusions, diet, time, dish types) and the settings saved with each plan |
| Item features | the `dataset_` tables above |
| Knowledge base | `kb_word_lists`, `kb_word_mappings`, `kb_ingredient_groups`: ingredient synonyms and families, staples, diet words; written from the code rules each start (D58) |

`GET /api/me/interactions` with the header `x-demo-role: user` returns the log.

### Stored data page (Admin)

Switch the role to **Admin** and open **Stored data** (`/admin`) in the sidebar. Its tabs show the table sizes and most opened recipes, the activity log (filter by role and activity), each role's fridge preferences, saved searches and plans, the recipe features (search by name, preview sample only) and the knowledge base. It only reads. The data comes from `GET /api/admin/*`, which answers 403 unless the header is `x-demo-role: admin`.

Decisions: D56–D59 in [`docs/DECISIONS.md`](docs/DECISIONS.md).

## Tests and checks

| Command | What it runs |
|---|---|
| `npm test` | Vitest: components, copy, the preview engine, the API routes, the import, and data checks on `data/app.db` (run `npm run db:import` first): integrity (counts, foreign keys, no orphans) and parity (559 API calls answer exactly as they did before the move to SQLite). The saved-data contract (17 tests) runs against the browser store, the SQLite store and the `/api/me` routes; the `/api/admin` routes are checked for status codes, paging and filters; the knowledge-base tables are checked against the code rules |
| `npm run lint` | ESLint, Prettier and TypeScript |
| `npm run e2e` | Playwright in Microsoft Edge: the fridge smoke test (add 3 ingredients, see results, open a recipe), the planner smoke test, the saved-data flow (User and Guest roles), the Admin Stored data page (every tab) and an axe accessibility check of every page (light/dark, desktop/mobile) |

## Documents

- `docs/REQUIREMENTS_SUMMARY.md`: requirements checklist, data profile, assumptions
- `docs/DECISIONS.md`: every design decision, with the reason
- `docs/UX_AUDIT.md`: the plain-language and accessibility pass, with before/after screenshots
- `docs/DEMO_SCRIPT.md`: a 5-minute walkthrough
- `docs/PHASE1_PLAN.md`: what Phase 1 covered
- `docs/COOK_FROM_FRIDGE_PLAN.md`: the approved plan for the fridge feature (flow, contract, scoring, knowledge mapping)
- `docs/CSV_TO_SQLITE_PLAN.md`: the move of the data set into SQLite: schema, mapping, parity and timings
- `docs/USER_DATA_PLAN.md`: roles, saved searches and plans, and how they move to SQLite
- `docs/course-map/KNOWLEDGE_MAP.md`: the internal Course map (`docs/course-map/course-map.html`), which links course concepts to site features, and how to update it
- `docs/PHASE2_PLAN.md`: the recommendation service, the evaluation and its target results, SQLite storage, and where the archived Phase 2 code is

The project's source material is in `Requirements/` (the proposal, `methods.txt`, the data set) and `Requirements/knowledge/` (the lecture decks `ws_2026_1–8.pdf`).

## Data limitations

58,424 recipes with one average rating each and no rating counts or users. 20% are unrated and 31% have no cooking time. The source's category column is constant, so dish types are derived from recipe names. Nutrition is per 100 g; portions default to 300 g.
