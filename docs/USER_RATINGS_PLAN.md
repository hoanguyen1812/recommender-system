# Recipe ratings per role

Status: **built** (approved and built 2026-12-14). Decision: D70. D69 was already taken by the data pipeline decision, so this plan uses the next free number. Since 2026-12-16 the recipe page has **Your rating** too, and the component moved to `web/src/features/recipes/recipe-rating.tsx` (D72); the rest of this plan describes the first version.

Goal: Admin and User can give a recipe **1 to 5 whole stars** in the recipe drawer on **Cook from your fridge**. The stars are stored per role in `data/app.db`, so the Phase 2 Python service can build a content-based user profile from them. This step only **collects** ratings; nothing ranks differently, and the 559 golden API responses stay identical.

Not in this step: a "For you" page, personalised ranking in the preview engine, collaborative filtering, new users or accounts, ratings anywhere other than the fridge drawer.

## 1. Data

New table in `web/src/lib/server/data/app-schema.ts`, migration generated with `npm run db:generate` into `web/drizzle/app/` (`0001_…sql`). The server applies it on first open, as for the other `app_` tables (D56).

| Column | Type | Rule |
|---|---|---|
| `user_id` | text, FK → `app_users.id`, on delete cascade | `admin` or `user` |
| `recipe_id` | integer | A `dataset_recipes.id`. No FK: `dataset_*` tables are rebuilt by the import (same as the other `app_` recipe references) |
| `recipe_name` | text | Name at the time of rating, so the export and the Stored data page read without a join |
| `stars` | integer | `CHECK (stars between 1 and 5)` |
| `created_at` | text (ISO) | Set on the first rating, kept when the rating changes |
| `updated_at` | text (ISO) | Set on every change |
| `recency` | integer | Same monotonic counter as the other tables, so "newest first" never ties |

- Primary key (`user_id`, `recipe_id`): one rating per role and recipe.
- Index `app_recipe_ratings_recipe_idx` on `recipe_id`.
- `data-cleaning/src/recipe_cleaning/database_safety.py`: add `("app_recipe_ratings", "recipe_id")` to `RECIPE_REFERENCES`, so `data:rebuild` stops before a re-import orphans a rating. New pytest case: a rating for a recipe id that the new data no longer has is reported as missing.
- `dataset_*` tables, the CSV and the cleaning are not touched.

## 2. Store and API

### Interface (`web/src/lib/user-data/store.ts`)

```ts
listRatings(role: SavingRole): Promise<RecipeRating[]>;            // newest first
rateRecipe(role: SavingRole, rating: RateRecipeRequest): Promise<RecipeRating>;
removeRating(role: SavingRole, recipeId: number): Promise<void>;   // not_found if missing
```

Zod in `schemas.ts`:
- `rateRecipeRequestSchema = { recipeId: positive int, recipeName: 1–200 chars, stars: int 1–5 }`
- `recipeRatingSchema = rateRecipeRequestSchema + { createdAt, updatedAt }`
- `userDataExportSchema` gains `ratings: RecipeRating[]`; `storedUserDataSchema` (browser store) gains `ratings` with `.default([])`, so existing browser documents still parse.

Rules, the same in all three stores:
- Rating again replaces `stars`, `recipe_name` and `updated_at`, keeps `created_at`, and moves the rating to the top.
- Stars that are not a whole number from 1 to 5 → `validation_error`.
- Removing a rating that does not exist → `not_found`.
- `clearData(role)` removes the role's ratings; `exportData(role)` includes them.

### Implementations

| Store | Change |
|---|---|
| `SqliteUserDataStore` | Upsert in one transaction with a `recipe_rated` event; delete with a `rating_removed` event. The SQLite store also checks that `recipe_id` exists in `dataset_recipes` (unknown id → `validation_error`) |
| `LocalUserDataStore` | Ratings array in the role's JSON document |
| `ApiUserDataStore` | `fetch` to the routes below |

Events in `app_interaction_events` (with `recipe_id` set):

| Event | `details_json` |
|---|---|
| `recipe_rated` | `{ recipeName, stars, previousStars }` (`previousStars` is `null` on the first rating) |
| `rating_removed` | `{ recipeName, previousStars }` |

### Routes (`web/src/app/api/me/ratings/`)

| Route | Body | Answers |
|---|---|---|
| `GET /api/me/ratings` | | 200 `{ ratings: RecipeRating[] }` |
| `PUT /api/me/ratings/{recipeId}` | `{ recipeName, stars }` | 200 with the saved rating; 422 bad id, bad stars or unknown recipe |
| `DELETE /api/me/ratings/{recipeId}` | | 204; 404 `not_found`; 422 bad id |

All three: role from the `x-demo-role` header (D57); Guest or missing → 403 `guest_role`. Same `{ error: { code, message } }` shape and helpers as the other `/api/me/*` routes (`lib/server/user-data/http.ts`, `params.ts`).

### Other places that change

- **Download my data** (`/api/me/export`) includes `ratings`. **Delete saved data** (`/api/me/data`) removes them (the cascade and the explicit delete in `clearData`).
- **Stored data** (`/admin`): the saved-data tab gets a "Ratings" list per role (recipe, stars, when); the activity log labels `recipe_rated` "Recipe rated" and `rating_removed` "Rating removed"; the overview's row counts include the new table. `GET /api/admin/saved-data` returns the ratings.
- TanStack Query: `useRatings(role)` (key `["user-data", role, "ratings"]`), `useRateRecipe(role)` and `useRemoveRating(role)` with optimistic updates and rollback.

## 3. Drawer UI

File: new `web/src/features/fridge/recipe-rating.tsx`, placed in `fridge-recipe-drawer.tsx` inside `SheetHeader`, directly below the duration · average rating · dish type line. All copy in new `web/src/content/ratings.ts`.

### Telling the two ratings apart

| | Dataset average (exists) | Your rating (new) |
|---|---|---|
| Label | Visible "Average" before the number, in the drawer header only (today it is a filled star and "4.3" with "out of 5" for screen readers) | Visible heading "Your rating" |
| Look | One small filled star + decimal | Five larger outlined stars, filled up to your choice, inside a bordered box |
| Number | One decimal (4.3) | Whole stars, read out as "4 of 5 stars" |

`RatingLabel` itself is not changed, so the other pages and the golden responses stay as they are.

### States

Guest:
```
Chicken fajitas
Recipe details from your fridge search.
⏱ 25 min · ★ Average 4.3 · Main
┌──────────────────────────────────────────────┐
│ Your rating                                  │
│ Switch to User to rate recipes.              │
│ [ Switch to User ]                           │
└──────────────────────────────────────────────┘
```

Admin or User, not rated:
```
⏱ 25 min · ★ Average 4.3 · Main
┌──────────────────────────────────────────────┐
│ Your rating                                  │
│ ☆ ☆ ☆ ☆ ☆        (hover ★★★☆☆ previews 3)    │
│ Saved for your role. Later versions use your │
│ stars to suggest recipes you'll like.        │
└──────────────────────────────────────────────┘
```

Rated (after saving, or opened with a saved rating):
```
┌──────────────────────────────────────────────┐
│ Your rating                                  │
│ ★ ★ ★ ★ ☆   [ Clear ]                        │
│ Saved: 4 of 5 stars.          ← aria-live    │
│ Saved for your role. Later versions use your │
│ stars to suggest recipes you'll like.        │
└──────────────────────────────────────────────┘
```

Saving failed (shown at once, then rolled back):
```
│ ★ ★ ★ ☆ ☆   [ Clear ]       ← back to the saved 3 │
│ ⚠ We couldn't save your rating. Try again.          │
```

Loading the saved rating: the five stars render disabled with a skeleton for the helper line, so the box does not jump.

### Behaviour and accessibility

- A `fieldset` with the legend "Your rating" and five native `<input type="radio">` with visible star labels; each label is a 44 × 44 px target. Accessible names "1 star" … "5 stars"; the group reads as "Your rating, 4 stars, radio, 4 of 5".
- Pointer: hovering previews the stars up to that point; clicking saves at once.
- Keyboard: Tab enters the group, arrow keys move the choice (native radio behaviour), focus ring on the focused star. Because native radios select on every arrow press, a keyboard change is saved after a 600 ms pause (so going from 1 to 5 sends one save, not four). A click saves without delay.
- Optimistic: the choice shows at once; if the save fails, the stars go back to the saved value and the friendly error from `content/errors.ts` shows under them.
- `aria-live="polite"` line: "Saved: 4 of 5 stars." / "Rating cleared." / the error.
- **Clear** appears once rated; it removes the rating and moves focus back to the group.
- Guest: the stars are replaced by the prompt and a **Switch to User** button (`role-store`); after switching, the stars appear in place without closing the drawer.
- Colours from the theme tokens (`warning` for filled stars, `muted-foreground` outlines with ≥ 3:1 contrast for non-text UI), checked in light and dark, desktop and mobile (WCAG 2.2 AA, axe 0 violations).

## 4. Phase 2: personalisation from ratings (document only)

Added to `docs/PHASE2_PLAN.md` in step 2 as a section "Personalisation from ratings":

- **Input.** The Python service opens `data/app.db` read-only and reads `app_recipe_ratings` (`user_id`, `recipe_id`, `stars`) next to the ingredient TF-IDF matrix it already builds (`train`).
- **Profile** (ws_2026_3 pp. 29–31, rating-weighted): for role *u* with ratings r_ui and mean r̄_u,
  p(u) = Σ_i (r_ui − r̄_u) · tfidf(i) / Σ_i |r_ui − r̄_u|.
  Recipes rated above the role's mean pull the profile towards their ingredients, those below push it away. The deck's version averages the liked recipes only (p(u) = 1/|I_u+| · Σ tfidf(x)); centring on the mean is our extension so dislikes count too.
- **Cold start** (ws_2026_3 pp. 19–24): fewer than 3 ratings, or all ratings equal (the denominator is 0) → no profile; the service ranks exactly as today.
- **Use.** Either a small extra term in the hybrid score, cosine(p(u), tfidf(recipe)) with a weight like D18's rating weight, or a separate "For you" list. The cascade runs first, so a profile can never bring back a recipe that breaks the user's filters.
- **Evaluation.** Leave-one-out on each role's ratings: hide one rated recipe, rank the rest of the candidates, NDCG@10 on the hidden recipe's stars; plus a weight sweep (0–0.3) like the existing rating-weight sweep. With two demo roles this is a smoke test, not a study; that is stated next to the numbers.
- **Endpoint sketch.** `GET /recommendations/for-user?role=user&k=10`, behind the same `x-demo-role` header, answering the existing recipe list shape with a `reason` that names the shared ingredients.

## 5. Tests

| Level | Cases |
|---|---|
| Store contract (`store-contract.ts`, all three stores) | newest first; replace keeps `createdAt` and updates `updatedAt`; only whole stars 1–5; remove then `not_found`; roles kept apart; cleared with the role's data; included in the export |
| SQLite (`sqlite-store.test.ts`) | `recipe_rated` with `previousStars`, `rating_removed`; the CHECK constraint rejects 0 and 6 in raw SQL; unknown recipe id rejected; cascade from `app_users` |
| Routes (`me-routes.test.ts`) | 200 GET/PUT, 204 DELETE, 403 Guest, 404 missing rating, 422 bad id / bad stars / unknown recipe |
| Admin (`admin-routes.test.ts`, `admin-data.test.tsx`) | ratings in saved data; event labels |
| Component (`recipe-rating.test.tsx`) | guest prompt and switch; rate; clear; existing rating shown; rollback on a failed save; live text; keyboard change saves once |
| Python (`test_database_safety.py`) | orphaned rating reported |
| Playwright (`e2e/ratings.spec.ts`) | User role → fridge search → open a recipe → rate 4 stars → reload → still 4 stars; axe 0 violations on the open drawer, light and dark |
| Unchanged | the 559 golden responses, the dataset integrity tests |

All of `npm test`, `npm run lint`, `npm run test:cleaning`, `npm run lint:cleaning` and `npm run e2e` must pass.

## 6. Docs

- `README.md`: `app_recipe_ratings` in the ER diagram; a row "Explicit ratings (1–5 stars per role)" in the "Need → Stored in" table; one line in the My kitchen paragraph.
- `docs/USER_DATA_PLAN.md`: a new §10 "Ratings (2026-12-14)" that replaces the "no ratings" line in the goal.
- `docs/DECISIONS.md`: D70 final.
- `docs/DEMO_SCRIPT.md`: one line in the fridge walkthrough ("switch to User, open a recipe, give it 4 stars").
- `docs/PHASE2_PLAN.md`: the section in §4.

## 7. Knowledge Map changes (planned)

Features:
- `component-recipe-rating` "Your rating (1–5 stars) in the recipe drawer", component, done, `web/src/features/fridge/recipe-rating.tsx`, route `/pantry`. Screenshot target: User role, chicken fridge, drawer open with 4 stars set (stored rating seeded like `SAVED_USER_DATA`).
- `provider-user-data-store`: name gains "and ratings".
- `provider-ratings-user-profile` "Personalisation from ratings (Phase 2)", provider, **planned**, no path.

Mappings:
- `user-item-rating-matrix` → `component-recipe-rating`, implements, `inferred: true` (ws_2026_1 pp. 14–20): each star is one r_ui; with two roles the matrix has two rows.
- `user-item-rating-matrix` → `provider-user-data-store`, implements, `inferred: true`: `app_recipe_ratings` stores the matrix as (user, item, rating) rows.
- `mean-tfidf-user-profile` → `provider-ratings-user-profile`, implements, `inferred: true` (ws_2026_3 pp. 29–31): the planned profile is a rating-weighted, mean-centred version of the deck's average of liked recipes.
- `cold-start` → `provider-ratings-user-profile`, implements, `inferred: true` (ws_2026_3 pp. 19–24): fewer than 3 ratings falls back to today's ranking.
- The existing `user-item-rating-matrix` → `component-data-limitations` ("there is no user-item matrix") stays correct for the data set; its note gains "the app now collects one per demo role".

Not mapped: `user-based-cf`, `item-based-cf` and other CF concepts (D1 stands), `feedback-loops` and `online-kpis` (nothing learns from the ratings yet). No new concept: the decks contrast implicit feedback with ratings but the map already has `user-item-rating-matrix` for explicit stars.

Commands: `npm run check:knowledge-map`, `npm run screenshots:knowledge-map` (dev server running), `npm run docs:knowledge-map`.

## 8. Open points for approval

1. **Decision number:** D70, because D69 already exists.
2. **Keyboard saving:** arrow keys save after a 600 ms pause; clicks save at once. The alternative is saving on every change (one event per arrow press).
3. **Unknown recipe id:** the SQLite store rejects ids that are not in `dataset_recipes` with 422. The browser store cannot check this.
4. **"Average" label:** the drawer header shows the word "Average" before the dataset rating; no other page changes.
