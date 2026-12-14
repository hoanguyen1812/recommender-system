# Role and goal

You are a senior full-stack engineer working in this recommender-system demo (Next.js 16 App Router, TypeScript strict, Tailwind v4, shadcn/ui, Zod, TanStack Query, SQLite `data/app.db` through Drizzle and better-sqlite3, Python data tools in `data-cleaning/`, the Phase 2 ML service archived in `D:\Projects\recommender-system-phase2-archive\`). The main feature is **Cook from your fridge**. Read `README.md`, `docs/USER_DATA_PLAN.md`, `docs/PHASE2_PLAN.md` and `docs/DECISIONS.md` (D1, D18, D50–D59) first.

**Goal:** let a saving role (Admin or User) **rate a recipe from 1 to 5 stars**, store the rating per role in SQLite, and make the ratings ready for the **Python recommender in Phase 2** to build a **personalised, content-based user profile** and suggest recipes to that user.

**Where it appears:** in the **side panel (recipe drawer) that opens when you click a recipe on the Cook from your fridge page**, directly **below the dataset's average rating** in the panel header. Nowhere else in this step.

**Keep it simple. Do NOT build:** a "For you" page, personalised ranking in the preview engine, collaborative filtering, new users or accounts, or any change to how recipes are ranked today. The 559 golden API responses must stay identical. This step **collects** ratings; Phase 2 **uses** them.

---

# Decisions already made (do not reopen)

| Question | Answer |
|---|---|
| Scale | Whole stars, 1–5 (the same scale as `dataset_recipes.avg_rating`) |
| ML now or later | Collect now; the Python model is Phase 2 |
| Method for Phase 2 | Content-based user profile from rated recipes (rating-weighted TF-IDF, ws_2026_3 pp. 29–31). CF stays out (D1): two demo roles are not enough users |
| Who can rate | Admin and User. Guest saves nothing (D52) and sees a prompt to switch to User |

---

# Knowledge Map rule (applies to every step)

Follow `CLAUDE.md`: update `tools/knowledge-map/knowledge-map.ts` and `tools/knowledge-map/screenshots/screenshot-targets.ts`, run `npm run check:knowledge-map`, `npm run screenshots:knowledge-map` (dev server running) and `npm run docs:knowledge-map`. Map only to concepts the course documents support (for example `user-item-rating-matrix`, ws_2026_1 pp. 14–20; `mean-tfidf-user-profile`, ws_2026_3 pp. 29–31), and mark interpretations `inferred: true`. End each step report with a short **"Knowledge Map changes"** list.

---

# Step 1: Plan (no code yet)

1. Write `docs/USER_RATINGS_PLAN.md`: the table, the store and API additions, the drawer UI (with a sketch of each state), the Phase 2 ML design and the planned Knowledge Map changes.
2. Add a draft decision **D69** to `docs/DECISIONS.md` that explains how ratings relate to D1 (no CF) and to the "no ratings" line in `docs/USER_DATA_PLAN.md`.
3. Stop and show me the plan, then wait for my approval.

---

# Step 2: Build it

**Data (SQLite, `app_` tables only)**
- New table `app_recipe_ratings`: `user_id` FK → `app_users` (cascade), `recipe_id`, `recipe_name`, `stars` (CHECK 1–5), `created_at`, `updated_at`, `recency`; primary key (`user_id`, `recipe_id`); index on `recipe_id`.
- Add it in `web/src/lib/server/data/app-schema.ts` and generate the migration with `npm run db:generate` (drizzle-kit, `web/drizzle/app/`). Never edit `dataset_*` tables or the CSV.
- Add `("app_recipe_ratings", "recipe_id")` to `RECIPE_REFERENCES` in `data-cleaning/src/recipe_cleaning/database_safety.py`, so a re-import cannot orphan a rating, with a pytest case.

**Store and API**
- Extend the `UserDataStore` interface with `listRatings(role)`, `rateRecipe(role, { recipeId, recipeName, stars })` and `removeRating(role, recipeId)`. Implement them in `SqliteUserDataStore`, `LocalUserDataStore` and `ApiUserDataStore`.
- Rating again replaces the stars and keeps `created_at`. Removing a missing rating answers `not_found`.
- Every change writes one row to `app_interaction_events` in the same transaction: `recipe_rated` (details: recipe name, stars, previous stars) and `rating_removed`.
- Routes: `GET /api/me/ratings`, `PUT /api/me/ratings/{recipeId}` (body `{ recipeName, stars }`), `DELETE /api/me/ratings/{recipeId}`. The role comes from the `x-demo-role` header (D57). Bad id or stars → 422; Guest → 403.
- Include `ratings` in **Download my data** (`/api/me/export`) and remove them with **Delete saved data**.
- Admin **Stored data** page: show each role's ratings in the saved-data tab and label the two new activity types.

**UI: the recipe drawer** (`web/src/features/fridge/fridge-recipe-drawer.tsx`)
- Below the existing duration · average rating · dish type line, add **"Your rating"**: five star buttons built as a native radio group (keyboard and screen reader friendly, 44 px targets), hover preview, and a **Clear** button once rated.
- Save on click. Show the choice at once; if saving fails, go back to the saved value and show the friendly error. Announce "Saved: 4 of 5 stars." in an `aria-live` line.
- One helper line, honest about Phase 2: "Saved for your role. Later versions use your stars to suggest recipes you'll like."
- Guest: show "Switch to User to rate recipes." with a **Switch to User** button instead of the stars.
- Make sure nobody can confuse it with the dataset's average rating. All copy goes in `web/src/content/ratings.ts`. Light and dark mode, mobile and desktop, WCAG 2.2 AA.

**Phase 2 handoff (document, do not build)**
Add a "Personalisation from ratings" section to `docs/PHASE2_PLAN.md`:
- The Python service reads `app_recipe_ratings` from `data/app.db` (read-only) together with the TF-IDF ingredient matrix.
- Profile: p(u) = Σ (r_ui − r̄_u) · tfidf(i) / Σ |r_ui − r̄_u| over the role's rated recipes (recipes the role liked pull the profile towards them; disliked ones push it away). With fewer than 3 ratings, or all ratings equal, there is no profile (cold start): fall back to today's ranking.
- Use: a small extra term in the hybrid score (like D18's rating weight) or a "For you" list; never let it break the user's own filters (cascade first).
- Evaluation: leave-one-out on each role's ratings (NDCG@10) plus a weight sweep, as in the existing rating-weight sweep.
- New endpoint sketch, for example `GET /recommendations/for-user?role=…`, behind the same `x-demo-role` header.

**Tests**
- The shared store contract (`store-contract.ts`) runs against all three stores: newest first, replace keeps `created_at`, only whole stars 1–5, remove then `not_found`, roles kept apart, cleared with the role's data, included in the export.
- SQLite: the log events and the CHECK constraint. Routes: status codes 204, 403, 404 and 422.
- Component tests for the drawer rating: guest prompt, rate, clear, existing rating shown.
- Playwright: User role → fridge search → open a recipe → rate 4 stars → reload → still 4 stars; axe has 0 violations on the open drawer in light and dark.
- `npm test`, `npm run lint`, `npm run test:cleaning`, `npm run lint:cleaning` and `npm run e2e` pass, and the golden parity tests are unchanged.

**Docs**
Update `README.md` (the ER diagram and the "Need → Stored in" table), `docs/USER_DATA_PLAN.md` (a new section), `docs/DECISIONS.md` (D69, final) and `docs/DEMO_SCRIPT.md` (one line in the fridge walkthrough).

---

# Step 3: Report

List what changed, the test results, screenshots of the drawer (guest, unrated, rated; light and dark) and the Knowledge Map changes. Stop and wait for my review.
