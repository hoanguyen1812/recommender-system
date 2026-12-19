# Recipe Recommender

A local demo of a food-recipe recommender, built for a Master's project. It covers four tasks from the project proposal:

| Task in the app | Proposal | What it does | Method |
|---|---|---|---|
| **Plan your week** | UC1 | Meals that meet every limit, share ingredients and come with one shopping list | Knowledge-based (filter + utility), greedy planner |
| **Cook from your fridge** (the main feature) | UC2 | Recipes you can cook now, ones missing one or two things, and the rest, each with a reason | Cascade: knowledge-based filters, then content-based ingredient overlap with a small rating weight |
| **More like this** | UC3 | Similar recipes, optionally just as quick and light | Content-based (ingredients, description, nutrition) |
| **Cook for a group** | UC4 | One menu that respects everyone's exclusions | Knowledge-based filter + content-based profiles, least-misery aggregation |

A hybrid (content + a small rating weight) and two yardsticks (random, highest rated) run alongside. There is no collaborative filtering: the data has no users (see *How it works → For researchers* in the app).

**My kitchen** keeps your recent fridge searches (with the recipes you opened) and your saved weekly plans. Pick a role in the header: **User** or **Admin** saves, **Guest** (the default) saves nothing. There is no password; the server keeps the data in SQLite (D51, D52, [`docs/USER_DATA_PLAN.md`](docs/USER_DATA_PLAN.md)). User and Admin can also rate a recipe from 1 to 5 stars in the fridge recipe drawer and on the recipe page; the stars are stored per role for the Phase 2 personalisation and change no ranking today (D70, [`docs/USER_RATINGS_PLAN.md`](docs/USER_RATINGS_PLAN.md)).

**The app runs on Flask (D76).** A Python package, `recipe_app/`, answers every `/api/*` call and serves the pages, which are a static export of the Next.js site in `frontend/`. It uses all 58,424 recipes, with the simplified Phase 1 versions of the methods (D47). The full recommendation service and the evaluation are Phase 2: see [`docs/PHASE2_PLAN.md`](docs/PHASE2_PLAN.md). The course server runs it at <https://recsys.uni-regensburg.de/group98> (university network or VPN).

## Quick start (Windows, PowerShell)

Needs Python 3.14 (`py -3.14`), Node.js 22 or later and [uv](https://docs.astral.sh/uv/) (`winget install astral-sh.uv`). uv downloads Python 3.12 and the cleaning packages on first use.

```powershell
npm install
```

```powershell
npm run setup:python
```

```powershell
npm run dev
```

Then open <http://localhost:3000>. `npm install` installs the web dependencies and the knowledge map tools in `tools/knowledge-map/`. `setup:python` makes `.venv` with Flask, pydantic and pytest. `dev` starts Flask on :5000 and the Next.js dev server on :3000, which passes `/api/*` on to Flask (`FLASK_DEV_URL` in `web/.env.example`).

The data set and the pages are in git, so the app runs without rebuilding them. Rebuild them only after a change:

| After you change | Run |
|---|---|
| the CSV or the cleaning rules | `npm run data:rebuild`, then `npm run data:export` |
| anything in `web/` | `npm run build:frontend` |

`data:rebuild` cleans `Requirements/all_recipe.csv` with the Python pipeline in `data-cleaning/` (about 1 minute) and imports it into `data/app.db` (about 30 s). `data:export` copies the columns the app reads into `dataset/recipes.sqlite.gz` and writes `dataset/manifest.json`. `build:frontend` builds the static site and copies it to `frontend/`.

To run the app the way the server does, under a URL prefix and without Node:

```powershell
$env:RECSYS_URL_PREFIX = "/group98"; .venv\Scripts\python.exe app.py
```

Then open <http://127.0.0.1:5000/group98/>. Without `RECSYS_URL_PREFIX` the app is at <http://127.0.0.1:5000/>.

Behind a corporate proxy, point Node at your CA bundle with `$env:NODE_EXTRA_CA_CERTS = "C:\path\to\ca.pem"`. Leave HTTPS verification on.

## Deployment

The course server (Apache2 + mod_wsgi, Python 3.14, one process with a few threads) installs `requirements.txt`, imports `app` from `app.py` and serves it under `/group98`, and redeploys on every push to its branch (see *Automatic deploys* below). The template's checklist, item by item:

| Checklist item | How this repo meets it |
|---|---|
| `app.py` at the root exposes `app` | `app = create_app()`; `app.run()` only under `if __name__ == "__main__"` |
| `requirements.txt` installs on Python 3.14 | `Flask`, `pydantic`, `pyuca`, pinned; every one has a Python 3.14 Linux wheel |
| `.gitignore` | ignores `.venv/`, `data/`, caches and `.env` |
| No hard-coded URL prefix | the pages are built with the placeholder `/__recsys_base__`, which Flask replaces with the request's `SCRIPT_NAME`; API calls and links use it too |
| Paths from `__file__` | `recipe_app/settings.py` finds `frontend/`, `dataset/` and the migrations from the package folder |
| Persistent data in `RECSYS_DATA_DIR` | `user-data.db` (saved searches, plans, ratings, log) and the unpacked data set; defaults to `data/` |
| SQLite tables created by the app | the `app_*` and `kb_*` tables are created on start by the migrations in `recipe_app/user_data/migrations/` |
| No external calls or downloads | the data set ships in the repo; the pages load no fonts or scripts from other sites |
| No extra servers or ports, debug off | one WSGI app; `debug` is never on outside `npm run dev` |
| Logging | the `logging` module, to the server's error log |

On the first start the app unpacks `dataset/recipes.sqlite.gz` (24 MB) into `RECSYS_DATA_DIR/dataset/` after checking its SHA-256 against the manifest, then opens it read-only. That takes about 5 s; later starts reuse the file. The process uses about 325 MB of memory.

### Automatic deploys

The repo is for both development and deployment. The workflow `.github/workflows/ci.yml` runs on every push and pull request:

1. **Python tests:** pytest on Python 3.14.
2. **Web checks and build:** ESLint, Prettier, TypeScript and Vitest, then the static export of `web/` into `frontend/`.
3. **Build and deploy:** after both pass, `tools/build-deploy-repo.mjs` copies only what the server needs into a folder: `app.py`, `requirements.txt`, `recipe_app/`, the freshly built `frontend/`, `dataset/`, and from `tools/deploy-repo/` a README, `.gitignore`, `.gitattributes` and `scripts/smoke_check.py`. It also writes `BUILD_INFO.json` with the source commit. Then it installs that folder's `requirements.txt` in a fresh venv and runs the smoke check, which loads every page, the API and a fridge search under `/group98`. **On a push to `main` only**, it commits the folder to the `deploy` branch, unless nothing changed.

The `deploy` branch holds only those files, and nobody edits it by hand. Point the server at `recommender-system`, branch `deploy`. Until the course team has switched, the server deploys `main`, which also holds every file it needs, so rebuild and commit `frontend/` (`npm run build:frontend`) with any change to `web/`. Once the server uses `deploy`, `frontend/` can leave `main`.

To look at a build locally, `npm run deploy:prepare` writes the same folder to `../recommender-system-deploy` (or the folder you pass after `--`); `.venv\Scripts\python.exe tools/deploy-repo/smoke_check.py ../recommender-system-deploy` checks it.

## Architecture

```mermaid
flowchart LR
  browser["Browser<br/>static pages, TanStack Query"] -->|"pages and /api/*, same origin"| flask["Flask app.py<br/>recipe_app/: pydantic validation, error shape"]
  flask -->|"pages"| frontend[["frontend/<br/>static export of web/"]]
  flask --> engine["Engine recipe_app/engine/<br/>simplified knowledge-based, content-based,<br/>hybrid, yardsticks, planners, relaxations"]
  engine --> dataset[("dataset/recipes.sqlite.gz<br/>58,424 recipes, read-only")]
  flask -->|"/api/me/*, /api/admin/*"| userdata["recipe_app/user_data/"]
  userdata --> userdb[("RECSYS_DATA_DIR/user-data.db<br/>saved data, interaction log, knowledge base")]
  csv[["Requirements/all_recipe.csv"]] -->|"npm run data:rebuild"| appdb[("data/app.db<br/>all cleaned tables")]
  appdb -->|"npm run data:export"| dataset
  flask -.->|"Phase 2"| api["Recommendation service"]
```

- `app.py` and `recipe_app/`: the Flask app. `engine/` holds the methods and the queries on the data set, `api/` the routes, `user_data/` the saved data and the Admin pages, `site.py` serves the static pages. It follows the API contract in `web/src/lib/api/openapi.json`.
- `web/`: Next.js 16 (App Router, TypeScript strict), Tailwind v4, shadcn/ui, Recharts, built as a static export (`output: "export"`). The browser only talks to `/api/*` on the same origin. All visible text lives in `web/src/content/`. A recipe's page is `/recipes/view?id=<id>`, because a static export cannot have a page per recipe.
- `frontend/`: the built pages (`npm run build:frontend`). The server has no Node, so CI builds them for the `deploy` branch; `main` keeps a copy until the server deploys from `deploy`.
- `dataset/`: the data set the app reads, in git: the tables and columns the app uses, gzipped, with a manifest of row counts and the SHA-256.
- `data-cleaning/`: all data tools, in Python: cleaning, backup and import in one command (`npm run data:rebuild`, steps in `clean_and_import.py`), the export for the app (`npm run data:export`, `export_dataset.py`) and the review loop, with the rule files in `data-cleaning/rules/` and the migrations of the `dataset_*` tables in `data-cleaning/migrations/`; see [`data-cleaning/README.md`](data-cleaning/README.md).

## Data in SQLite

One command, `npm run data:rebuild`, runs the whole pipeline in Python (`data-cleaning/`, D60, D67 and D69; [`docs/DATA_CLEANING_PLAN.md`](docs/DATA_CLEANING_PLAN.md)). Its eight steps are in one file, [`data-cleaning/src/recipe_cleaning/clean_and_import.py`](data-cleaning/src/recipe_cleaning/clean_and_import.py), and fall into two parts:

1. **Clean (steps 1–7)** reads the CSV and the rule files in `data-cleaning/rules/`, cleans the text, gives every ingredient one canonical name, marks duplicate recipes and flags doubtful values. It writes `data/clean/` (the cleaned recipes, the ingredient names and a manifest with SHA-256 fingerprints), `data/cleaning-report.json` and the review lists in `data/review/`. It never touches the database. Rejected rows are listed with their line numbers and reasons; today there are none.
2. **Back up and import (step 8)** backs up `data/app.db` to `data/backups/`, reads the cleaned files back with the same pydantic models, and writes everything in one transaction. It refuses to run if the cleaned files were made from another CSV or other rules, or were edited by hand (SHA-256 checks). A failed import leaves the previous data in place, and the import stops if it would change any `app_*` or `kb_*` table or orphan a saved recipe. Names are ranked with the Unicode Collation Algorithm, the same order as the app's `localeCompare`.

Lossy cleaning keeps the raw value next to the clean one, and every raw ingredient entry is kept in `dataset_recipe_ingredient_sources`.

`npm run data:export` then writes the part the app reads to `dataset/recipes.sqlite.gz`: every recipe and ingredient, without the raw ingredient entries, the quality flags and `source_category`. The file is the same, byte for byte, each time it is made from the same `data/app.db`.

```mermaid
erDiagram
  dataset_recipes ||--o{ dataset_recipe_ingredients : has
  dataset_ingredients ||--o{ dataset_recipe_ingredients : "used in"
  dataset_recipes ||--o{ dataset_recipe_directions : has
  dataset_recipes ||--o| dataset_preview_sample : "in preview"
  dataset_ingredients ||--o{ dataset_ingredient_aliases : "known as"
  dataset_recipes ||--o{ dataset_recipe_ingredient_sources : "raw entries"
  dataset_recipes ||--o{ dataset_recipe_quality_flags : flagged
  dataset_recipes {
    integer id PK "CSV index column"
    text url UK "CSV recipe_id"
    text name
    real avg_rating "null when unrated"
    real duration_minutes "null when unknown"
    real kcal "per 100 g, also protein, carbohydrates, fat"
    integer duplicate_of "lowest ID of an exact or renamed copy"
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
  dataset_ingredient_aliases {
    text alias_name PK "every raw name"
    integer ingredient_id FK "canonical ingredient"
    text rule "I1 to I9"
  }
  dataset_recipe_ingredient_sources {
    integer recipe_id PK, FK
    integer source_position PK
    text raw_name
    text merge_rule
  }
  dataset_recipe_quality_flags {
    integer recipe_id PK, FK
    text flag PK
    text field PK
    text detail
  }
  dataset_import_runs {
    integer id PK
    text source_sha256
    text cleaning_version
    integer rows_imported
    integer rows_rejected
  }
```

Rows after a fresh `data:rebuild` (cleaning 1.0.0, with the review answers of 2026-12-10, D68):

| Table | Rows |
|---|---|
| `dataset_recipes` | 58,424 |
| `dataset_ingredients` | 3,055 (3,322 raw names) |
| `dataset_ingredient_aliases` | 3,322 |
| `dataset_recipe_ingredients` | 511,394 |
| `dataset_recipe_ingredient_sources` | 526,922 |
| `dataset_recipe_directions` | 190,968 |
| `dataset_recipe_quality_flags` | 5,866 |
| `dataset_preview_sample` | 728 |

Every dataset table starts with `dataset_`; the other tables never do, so the import never touches them. The full schema, column mapping and checks are in [`docs/CSV_TO_SQLITE_PLAN.md`](docs/CSV_TO_SQLITE_PLAN.md).

## Saved data, interaction log and knowledge base

What people enter in the app is kept in `user-data.db` in `RECSYS_DATA_DIR` (`data/` on your machine). The app creates these tables when it starts (migrations in `recipe_app/user_data/migrations/`), so there is no extra setup step. Saved data in an older `data/app.db` is not copied over. Guests save nothing; Admin and User each have their own rows.

```mermaid
erDiagram
  app_users ||--o{ app_saved_searches : saves
  app_saved_searches ||--o{ app_search_opened_recipes : "opened from"
  app_users ||--o{ app_meal_plans : saves
  app_meal_plans ||--o{ app_meal_plan_items : contains
  app_users ||--o{ app_user_preferences : has
  app_users ||--o{ app_interaction_events : logs
  app_users ||--o{ app_recipe_ratings : rates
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
  app_recipe_ratings {
    text user_id PK, FK
    integer recipe_id PK
    text recipe_name
    integer stars "1 to 5"
    text created_at
    text updated_at
  }
  app_interaction_events {
    integer id PK
    text user_id FK
    text event_type "search_saved, recipe_opened, recipe_rated, ..."
    integer recipe_id "the item, when there is one"
    text details_json
    text occurred_at
  }
```

| Need | Stored in |
|---|---|
| Interactions of users with items | `app_interaction_events` (every save, open, update and delete, with the recipe id) and `app_search_opened_recipes` (rank, bucket and open count per recipe) |
| Explicit ratings (1–5 stars per role) | `app_recipe_ratings`, one row per role and recipe, set in the fridge recipe drawer or on the recipe page; collected now, used by the Phase 2 content-based profile (D70) |
| User preferences | `app_user_preferences` (the fridge: ingredients, staples, exclusions, diet, time) and the settings saved with each plan |
| Item features | the `dataset_` tables above |
| Knowledge base | `kb_word_lists`, `kb_word_mappings`, `kb_ingredient_groups`: ingredient synonyms and families, staples, diet words; written from the code rules each start (D58) |

`GET /api/me/interactions` with the header `x-demo-role: user` returns the log.

### Stored data page (Admin)

Switch the role to **Admin** and open **Stored data** (`/admin`) in the sidebar. Its tabs show the table sizes and most opened recipes, the activity log (filter by role and activity), each role's fridge preferences, saved searches and plans, the recipe features (search by name, optionally only the recipes the pages use) and the knowledge base. It only reads. The data comes from `GET /api/admin/*`, which answers 403 unless the header is `x-demo-role: admin`.

Decisions: D56–D59 in [`docs/DECISIONS.md`](docs/DECISIONS.md).

## Tests and checks

| Command | What it runs |
|---|---|
| `npm test` | Vitest: components, copy, the API client and the browser store of saved data |
| `npm run test:api` | pytest for the Flask app: every route, the methods, the saved-data contract (ratings included) and the `/api/admin` routes, the knowledge-base tables against the code rules, the data set (counts, no orphans, numbering), serving the pages under a URL prefix, and parity: 340 API calls on the 728-recipe preview sample answer exactly as the approved snapshots in `tests/golden/`, recorded from the TypeScript version before it was removed (D76) |
| `npm run lint` | ESLint, Prettier and TypeScript |
| `npm run test:cleaning` | pytest for the Python data tools: the import (user tables untouched, rollback on failure, the preview sample), reading the cleaned files back, every text and ingredient rule on real examples, the false-friend guard, idempotence (Hypothesis), the rule files, duplicates, the review files and the contract with the import |
| `npm run lint:cleaning` | Ruff for the Python code |
| `npm run e2e` | Playwright in Microsoft Edge: the fridge smoke test (add 3 ingredients, see results, open a recipe), the planner smoke test, the saved-data flow (User and Guest roles), rating a recipe in the drawer and on its own page (rate, reload, still rated; Guest prompt in the drawer), the Admin Stored data page (every tab) and an axe accessibility check of every page (light/dark, desktop/mobile) |

## Documents

- `docs/REQUIREMENTS_SUMMARY.md`: requirements checklist, data profile, assumptions
- `docs/DECISIONS.md`: every design decision, with the reason
- `docs/DATA_CLEANING_PLAN.md`: the cleaning rules, the review process and the re-import plan
- `docs/PARITY_DIFF_2026-12-09.md`: the approved golden diff after the cleaned re-import
- `docs/PARITY_DIFF_2026-12-10.md`: the approved golden diff after the review answers (D68)
- `docs/UX_AUDIT.md`: the plain-language and accessibility pass, with before/after screenshots
- `docs/DEMO_SCRIPT.md`: a 5-minute walkthrough
- `docs/PHASE1_PLAN.md`: what Phase 1 covered
- `docs/COOK_FROM_FRIDGE_PLAN.md`: the approved plan for the fridge feature (flow, contract, scoring, knowledge mapping)
- `docs/CSV_TO_SQLITE_PLAN.md`: the move of the data set into SQLite: schema, mapping, parity and timings
- `docs/USER_DATA_PLAN.md`: roles, saved searches and plans, and how they move to SQLite
- `docs/USER_RATINGS_PLAN.md`: recipe ratings per role (table, API, drawer UI) and the Phase 2 profile built from them
- `docs/course-map/KNOWLEDGE_MAP.md`: the internal Course map (`docs/course-map/course-map.html`), which links course concepts to site features, and how to update it
- `docs/PHASE2_PLAN.md`: the recommendation service, the evaluation and its target results, SQLite storage, and where the archived Phase 2 code is

The project's source material is in `Requirements/` (the proposal, `methods.txt`, the data set) and `Requirements/knowledge/` (the lecture decks `ws_2026_1–8.pdf`).

## Data limitations

58,424 recipes with one average rating each and no rating counts or users. 20% are unrated and 31% have no cooking time. The source's category column is constant, so the data and the app have no dish type, and meal plans can contain desserts or drinks. The proposal asks for a category; the Phase 2 recommender will work it out itself, without saving it to the data (D73, [`docs/PHASE2_PLAN.md`](docs/PHASE2_PLAN.md)). Nutrition is per 100 g; portions default to 300 g.
