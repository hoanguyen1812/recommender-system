# Roles and saved data

Status: **built.** Since 2026-12-04 the data lives in SQLite on the server (`data/app.db`, D56). Sections 1–7 describe the first, browser-only version; §8 describes the move.

Goal: let a person reuse their **Cook from your fridge** searches (with the recipes they opened) and their **weekly plans**. No passwords, no personalised ranking. (The first version also said "no ratings"; since 2026-12-14 Admin and User can rate recipes, see §10 and D70.)

## 1. What changed from the first plan

The first version of this plan proposed password-free named profiles stored in a server-side SQLite file (Drizzle + libSQL). The student simplified it on 2026-12-04:

- **Three fixed roles** — Admin, User and Guest — chosen with a switcher in the header, instead of named profiles and a picker page (D52).
- **Browser storage for now** — data stays in `localStorage` behind a `UserDataStore` interface, so the SQLite store can replace it later without touching the pages (D51).

The SQLite packages were installed for the first version and then removed again; the web app has no new dependencies.

## 2. Roles

| Role | Saves searches and plans | Notes |
|---|---|---|
| Guest (default) | No | Sees a gentle prompt that offers to switch to User |
| User | Yes, in its own space | |
| Admin | Yes, in its own space | Same as User (decided 2026-12-04); it is a second, separate space. It can also open the read-only Stored data page (D59) |

The current role is stored under `recipe-recommender:role:v1`. The switcher says plainly that these are demo roles with no password.

## 3. Data model (per role)

Each saving role has one JSON document under `recipe-recommender:user-data:v1:<role>`, validated with Zod (`web/src/lib/user-data/schemas.ts`). Unreadable data counts as empty; a full or blocked storage gives a friendly error.

| Part | Fields | Rules |
|---|---|---|
| Search | `id`, `ingredients`, `useStaples`, `staples`, `filters` (avoid, diet, max time, dish types, missing allowed, sort), `resultCount`, `createdAt`, `updatedAt`, `opened[]` | The same search (ingredients and filters, ignoring order, case and sort) moves to the top instead of adding a copy. The last 50 are kept |
| Opened recipe | `recipeId`, `recipeName`, `bucket` (cook now / almost there / shopping needed), `rank` within the bucket, `openCount`, `lastOpenedAt` | Records what the user saw when they clicked |
| Plan | `id`, `name` (1–60), `weekStart` (a Monday), `settings` (the planner settings), `items[]`, `createdAt`, `updatedAt` | Saving the same name for the same week updates the plan |
| Plan item | `day` (0 = Monday … 6), `position`, `recipeId`, `recipeName` | A day can hold more than one meal |

**Meals to days.** On saving, planner meal *i* goes to day *i* of the chosen week (5 meals = Monday to Friday). In My kitchen you can move a meal to another day or remove it.

**When a search is saved.** The fridge re-ranks while you type, so not every change is a search. A search is saved after its results have shown for 3 seconds, or right away when you open a recipe from them.

## 4. Code

```
web/src/lib/user-data/
  schemas.ts      Zod schemas and types (the contract a server store must keep)
  store.ts        UserDataStore interface + UserDataError codes
  local-store.ts  LocalUserDataStore over localStorage (the only implementation today)
  role-store.ts   current role (useSyncExternalStore)
  queries.ts      TanStack Query hooks; mutations refresh ["user-data", role]
  plan-names.ts   default names ("Week of 7 Dec") and renaming on duplicate
```

Every store method takes the role first and returns a Promise, so a store that calls an API has the same shape.

## 5. UI

- **Header:** the role switcher (Admin, User, Guest).
- **My kitchen (`/kitchen`)**, in the Start group of the navigation:
  - *Recent searches:* ingredients, filters in words, when, and the recipes opened. **Search again** fills the fridge and opens `/pantry`; **Delete**.
  - *My weekly plans:* name, week, the days with their meals. **Open in planner**, **Edit** (name, week, move or remove meals), **Duplicate to next week**, **Delete** (confirmed).
  - *Your data:* **Download my data** (JSON) and **Delete saved data** (confirmed).
  - Guest view: why nothing is saved, with **Switch to User** and **Switch to Admin**.
  - Loading, empty and error states on every list.
- **Cook from your fridge:** up to 5 recent searches as chips under the fridge input. A guest who opens a recipe sees a dismissible prompt.
- **Plan your week:** day labels on the meals and **Save plan** (name and week). After the first save, **Save changes** updates the same plan. Guests get the prompt instead.

All copy is in `web/src/content/roles.ts` and `kitchen.ts`.

## 6. Knowledge Map

- New concept `implicit-feedback` (supporting, inferred): ws_2026_2 p. 31 and ws_2026_7 p. 10. The decks give examples (clicks) but no definition.
- New features: `page-kitchen`, `component-role-switcher`, `component-recent-searches`, `component-save-plan`, `component-guest-save-prompt`, `provider-user-data-store`.
- Mappings: `implicit-feedback` → `provider-user-data-store` (implements) and `page-kitchen` (visualises); `requirement-elicitation` → `component-recent-searches` (implements, inferred from ws_2026_4 pp. 21–24: propose default answers).
- Deliberately not mapped: `mean-tfidf-user-profile`, `feedback-loops` and `online-kpis`. Nothing here builds a user profile, learns from the data or measures a KPI.

## 7. Tests

- Store (Vitest): search upsert and limit, opened counts, validation, role isolation, plan upsert, day order, name clash, duplicate with "(copy)" and default-name rename, export, corrupt data, full storage.
- Components: My kitchen (guest switch, lists, delete, Search again, clear), the planner (guest prompt, save), search saving helpers.
- Playwright: User role search → My kitchen → Search again → save a weekly plan; Guest saves nothing and sees the prompt. axe on `/kitchen` in light and dark, desktop and mobile.

## 8. Move to SQLite (2026-12-04)

| What | Where |
|---|---|
| Tables | `app_users`, `app_saved_searches`, `app_search_opened_recipes`, `app_meal_plans`, `app_meal_plan_items`, `app_user_preferences`, `app_interaction_events` (`web/src/lib/server/data/app-schema.ts`) |
| Server store | `SqliteUserDataStore` (`web/src/lib/server/user-data/sqlite-store.ts`), same `UserDataStore` interface |
| Routes | `/api/me/searches`, `/searches/{id}`, `/searches/{id}/opened`, `/plans`, `/plans/{id}`, `/plans/{id}/duplicate`, `/export`, `/data`, `/preferences/fridge`, `/interactions`; the role goes in the `x-demo-role` header (D57) |
| Browser | `ApiUserDataStore`, returned by `userDataStore()`; `FridgePreferencesSync` mirrors the fridge settings |
| Tests | `store-contract.ts` runs the same 17 tests against the browser, SQLite and HTTP stores; `sqlite-store.test.ts` covers the log, preferences and cascades; `me-routes.test.ts` covers the status codes |

The role key `recipe-recommender:role:v1` and the fridge key stay in `localStorage`. Old `recipe-recommender:user-data:v1:*` entries are no longer read.

## 9. Stored data page for Admin (2026-12-04)

| What | Where |
|---|---|
| Page | `/admin` (`web/src/app/admin/page.tsx`, `web/src/features/admin/`); in the sidebar and command menu only for Admin |
| Routes | `GET /api/admin/overview`, `/interactions?user=&type=&limit=&offset=`, `/preferences`, `/saved-data`, `/recipes?q=&preview=&limit=&offset=`, `/knowledge-base`; 403 `admin_only` unless `x-demo-role: admin` |
| Server | `AdminRepository` (`web/src/lib/server/admin/admin-repository.ts`), read only |
| Tests | `admin-routes.test.ts` (status codes, paging, filters, data), `admin-data.test.tsx`, `e2e/admin.spec.ts` (every tab with axe, light/dark, desktop/mobile) |

## 10. Ratings (2026-12-14)

Admin and User can give a recipe 1 to 5 whole stars in the recipe drawer on **Cook from your fridge** and, since 2026-12-16, on the recipe page (D72), under the dataset's average rating (D70, plan in `docs/USER_RATINGS_PLAN.md`). Nothing ranks differently yet; Phase 2 builds a content-based profile from the stars (`docs/PHASE2_PLAN.md` §7).

| What | Where |
|---|---|
| Table | `app_recipe_ratings`: primary key (`user_id`, `recipe_id`), `recipe_name`, `stars` (CHECK 1–5), `created_at`, `updated_at`, `recency`; index on `recipe_id`; migration `web/drizzle/app/0001_recipe_ratings.sql` |
| Store | `listRatings`, `rateRecipe`, `removeRating` on `UserDataStore`, in all three stores. Rating again replaces the stars and keeps `created_at`; removing a missing rating answers `not_found`; the SQLite store refuses recipe ids that are not in `dataset_recipes` |
| Log | `recipe_rated` (recipe name, stars, previous stars) and `rating_removed` in `app_interaction_events`, in the same transaction |
| Routes | `GET /api/me/ratings`, `PUT /api/me/ratings/{recipeId}` (body `{ recipeName, stars }`), `DELETE /api/me/ratings/{recipeId}`; 403 Guest, 404 missing rating, 422 bad id, bad stars or unknown recipe |
| UI | `web/src/features/recipes/recipe-rating.tsx`, copy in `web/src/content/ratings.ts`. Five native radio stars (44 px), hover preview, **Clear**, an `aria-live` line. A click saves at once; arrow keys save after a 600 ms pause. A failed save goes back to the saved stars. Guest sees **Switch to User** instead. The drawer header and the recipe page say **Average** before the dataset rating |
| Export and delete | **Download my data** includes `ratings`; **Delete saved data** removes them |
| Admin | **Stored data** lists each role's ratings and labels "Recipe rated" and "Rating removed" |
| Import safety | `app_recipe_ratings.recipe_id` is in `RECIPE_REFERENCES`, so `data:rebuild` stops before it would orphan a rating |
| Tests | 6 new contract tests (25 in all) for the three stores, SQLite log/CHECK/cascade tests, route status codes, 6 component tests, `e2e/ratings.spec.ts` (rate, reload, axe light and dark; Guest prompt) |
