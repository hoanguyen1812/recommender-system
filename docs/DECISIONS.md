# Decisions

Each entry records the decision, the alternatives considered and why this one was chosen. Newest entries go at the bottom.

## D1 No collaborative filtering (2026-12-03)
- **Decision:** implement knowledge-based, content-based and hybrid recommenders. CF is out of scope.
- **Alternatives:** (a) CF on simulated user profiles; (b) treat `cook_id` (authors) as users.
- **Why:** the dataset has no user–item interactions, only one `avg_rating` per recipe. The proposal states that the system recommends "not from the behavior of other users". Simulated users would mean inventing data. Authors publish recipes, they don't rate them, so authorship isn't a preference signal. The student confirmed this choice.

## D2 Evaluation by proxy ground truth plus beyond-accuracy metrics (2026-12-03)
- **Decision:**
  - UC2 uses ingredient masking (HitRate, MRR, NDCG at K = 5, 10, 20; 3 seeds).
  - UC3 uses same-name recipe groups as relevance (Recall, NDCG, HitRate).
  - UC1/UC4 use seeded constraint scenarios (satisfaction rate, relaxation rate, shared-ingredient ratio).
  - All algorithms also get catalog coverage, intra-list diversity, mean rating and the % unrated.
  - A Wilcoxon signed-rank test compares hybrid with CB.
- **Alternatives:** beyond-accuracy metrics only; a user study.
- **Why:** there is no record of what users liked, so standard offline accuracy can't be computed. The proxies come from the data itself, not from invented labels, and they test what each use case promises. ws2 asks for NDCG, beyond-accuracy metrics, several seeds and significance tests. A user study isn't feasible for a local demo. The student confirmed this choice.

## D3 Primary metric NDCG@10 (2026-12-03)
- **Decision:** NDCG@10 is the primary metric, fixed before any experiment. K = 5 and 20 are also reported.
- **Why:** ws2 p10 says to report at a cutoff that matches the UI, and the proposal's UC2 output is a top 10. ws2 p14 calls NDCG "the Most Important Metric".

## D4 Nutrition is per 100 g; meal values use a user-set portion (2026-12-03)
- **Decision:** meal nutrition = value per 100 g × portion grams / 100, default 300 g.
- **Alternatives:** apply targets directly to the per-100 g values; assume the values are per serving.
- **Why:** kcal max 877 and fat max 99 g only make sense per 100 g, and ws4 p5 uses per-100 g values with a 300 g portion example. A visible portion setting makes the assumption explicit in the demo. The student confirmed this choice.

## D5 Derived categories from recipe names (2026-12-03)
- **Decision:** keyword rules on the recipe name map each recipe to one of eight coarse categories.
- **Alternatives:** drop category; cluster recipes (k-means on TF-IDF).
- **Why:** the proposal relies on category (UC3 similarity, KB rules), but `recipe_category_name` has one value for all 58,424 rows. Keyword rules are transparent and easy to explain in the defence. Clusters would need hand labels to be meaningful.

## D6 Baselines: random and top-rated (2026-12-03)
- **Decision:** a seeded random baseline and a top-rated baseline. Both respect the hard constraints.
- **Alternatives:** most-popular, item-kNN, MF (ws2 p22).
- **Why:** those baselines need interaction data. Top-rated is the closest "popularity" signal the data has.

## D7 Python environment: Python 3.12 + uv with exact pins (2026-12-03)
- **Decision:** install Python 3.12 and uv with winget. Dependencies are pinned exactly (`uv add --bounds exact`) and locked in `uv.lock`.
- **Alternatives:** venv + pip with `requirements.txt`.
- **Why:** uv resolves and installs quickly, works the same on any Windows machine, and one lock file makes the setup reproducible. Python 3.12 has wide wheel support for the scientific stack.

## D8 Query-based model interface (2026-12-03)
- **Decision:** `recommend(query, k)` takes a query object (ingredients, seed recipe, constraints, exclusions), not a `user_id`. Models are registered in a Strategy + Registry and declare which use cases they support.
- **Alternatives:** the prompt's `recommend(user_id, k)`.
- **Why:** there are no users. Each use case is a query: a pantry, a seed recipe or a set of constraints.

## D9 Category rule: last dish keyword wins (2026-12-03)
- **Decision:** the category is the one whose keyword appears last in the dish head, which is the name before "with / in / on / over". Longer phrases win ties. A side dish that names a main protein becomes Main. Eleven categories, including Other.
- **Alternatives:** first keyword wins; a fixed priority order of categories.
- **Why:** English dish names put the head noun last ("Pumpkin Bread Pudding" is a pudding, "Salad Dressing" is a dressing). A fixed priority got these wrong in spot checks. About 12.7% of recipes stay Other, which is reported honestly. Separate Drink and Sauce & Condiment categories let the planner keep non-meals out of a meal plan.

## D10 Excluded ingredients match whole words (2026-12-03)
- **Decision:** an excluded term matches every vocabulary ingredient that contains it as a whole word, plurals included.
- **Alternatives:** exact name match; plain substring match.
- **Why:** an exact match misses variants ("peanut" must also exclude "peanut butter"). A substring match causes false exclusions ("nut" would remove nutmeg). Whole-word matching is the safer middle ground for dietary exclusions.

## D11 Top-rated ties break by recipe id (2026-12-03)
- **Decision:** when ratings tie, the lower recipe id ranks first. Every ranking in the project uses this tie-break.
- **Alternatives:** a Bayesian-shrunk rating; a random tie-break.
- **Why:** many recipes have exactly 5.0, and the data has no rating counts, so shrinkage toward the mean isn't possible. A fixed tie-break keeps results deterministic and reproducible. This is a known limitation of the top-rated baseline and is stated on the Evaluation page.

## D12 Settings resolve relative paths against the repository root (2026-12-03)
- **Decision:** `pydantic-settings` reads `RECSYS_*` variables from `.env`, and relative paths in it are resolved against the repository root.
- **Why:** npm scripts run Python from `ml/` (`uv run --directory ml`), so a relative path in `.env` would otherwise point inside `ml/`.

## D13 One source for the default portion (2026-12-03)
- **Decision:** `DEFAULT_PORTION_GRAMS` (300 g) is defined once in `config.py`. `Settings.default_portion_grams` and the `Constraints` dataclass both default to it. The API layer always builds `Constraints` with `settings.default_portion_grams` when the request has no portion, so a `.env` override reaches the models.
- **Alternatives:** keep a literal in both places; drop the dataclass default.
- **Why:** two literals could silently drift apart. Keeping a dataclass default lets tests and scripts build constraints without loading settings.

## D14 The planner's meal categories leave out "Other" (2026-12-03)
- **Decision:** the default meal categories are Main, Soup & Stew and Salad.
- **Alternatives:** include Other, since many uncategorised recipes are mains.
- **Why:** a sample of Other included "Frosted Strawberries" and "Chocolate Raspberry Thumbprints". Leaving Other out keeps desserts out of a weekday meal plan, and Main alone has about 15,700 recipes to choose from. The user can still add Other in the planner.

## D15 Pantry scoring: Dice by default, coverage and TF-IDF as variants (2026-12-03)
- **Decision:** `content_based` ranks pantry matches by the Dice coefficient between the user's non-staple ingredients and the recipe's. `content_coverage` ranks by the share of the recipe the user already has (with Dice as a tie-break), and `content_tfidf` ranks by ingredient TF-IDF cosine.
- **Alternatives:** coverage only, as the proposal's wording suggests.
- **Why:** Dice is the harmonic mean of two shares: how much of the user's pantry the recipe uses and how much of the recipe the user has. Pure coverage favours tiny recipes that use one pantry item. Keeping all three lets the Evaluation page compare them (open question 5).

## D16 Nutrition similarity uses Euclidean distance on scaled values (2026-12-03)
- **Decision:** nutrition similarity is `1 − distance / 2` on the four nutrients, each min-max scaled to [0, 1] after clipping at the 99th percentile.
- **Alternatives:** cosine similarity, as in ws_2026_3.
- **Why:** cosine only compares the proportions of nutrients, so a 100 kcal salad and an 800 kcal casserole with the same macro balance would look identical. Euclidean distance also compares amounts. Clipping at p99 stops a few extreme recipes (fat ≈ 99 g per 100 g) from squeezing everything else into a narrow band.

## D17 "More like this" weights: ingredients 0.5, description 0.2, category 0.1, nutrition 0.2 (2026-12-03)
- **Decision:** UC3 similarity is a weighted sum of ingredient TF-IDF cosine, description TF-IDF cosine, category match and nutrition similarity. Recipe names are not a feature.
- **Alternatives:** equal weights; learned weights.
- **Why:** ingredients carry most of what makes two recipes alike. Names are left out because the evaluation treats recipes with the same name as relevant, and using names as a feature would leak the answer. The Evaluation page shows an ablation that drops each feature in turn.

## D18 Hybrid is a cascade plus a weighted rating term (2026-12-03)
- **Decision:** the hard constraints filter candidates first (cascade). The remaining recipes are then ranked by `(1 − w) · content + w · rating_quality`, where `rating_quality = (avg_rating − 1) / 4` and unrated recipes get the mean rating.
- **Alternatives:** switching between the two models; mixing ranked lists.
- **Why:** the proposal asks for content matching with the rating as a quality signal "with a small weight". A weighted sum is the simplest form of that. The cascade guarantees that rating can never bring back a recipe that breaks a limit.

## D19 Relaxations keep exclusions whenever possible (2026-12-03)
- **Decision:** when no recipe fits, the smallest sets of constraints to change are searched first (one constraint, then two, …). Numeric limits are loosened only far enough to reach the requested number of results. Exclusions and categories can only be dropped. Suggestions are ordered by fewest dropped exclusions, then by how far the limits move, then by most results.
- **Alternatives:** QuickXPlain's single minimal conflict set; dropping constraints only.
- **Why:** exclusions are often allergies or diets, so the system should first suggest a longer cooking time over "allow peanuts". Loosening a number to the nearest workable value gives concrete, small suggestions ("Allow up to 45 min (was 30)"), as ws_2026_4 and ws_2026_6 recommend.

## D20 Group planner: least misery by default (2026-12-03)
- **Decision:** each member's preference is scored separately (similarity to their liked recipe and/or whether a recipe has their liked ingredient). The group score is the minimum across members (least misery), with the average available as a toggle. Without any preferences the planner falls back to knowledge-based utility.
- **Alternatives:** average only; most pleasure.
- **Why:** least misery protects the member who would like a dish least, which suits a shared weekend meal. All exclusions are combined into one hard filter, so nobody's exclusion is ever traded away.

## D21 Unknown cooking time scores 0.5 in the utility (2026-12-03)
- **Decision:** in the knowledge-based utility, a recipe with no duration gets 0.5 for the "less time is better" attribute. With a time limit set, such recipes are filtered out (A2).
- **Alternatives:** score 0 (penalise); score 1 (ignore).
- **Why:** 31% of recipes have no duration. A score of 0 would bury a third of the catalog, and a score of 1 would reward missing data. A neutral 0.5 sits in the middle and the UI shows "Cooking time not given".

## D22 Weekly planner: greedy pick with an ingredient-overlap bonus (2026-12-03)
- **Decision:** the planner takes the 300 highest-scoring feasible recipes and then picks meals one at a time, scoring each as `base + λ · (share of its ingredients already on the list)` with λ = 0.3 by default. A diversity guard rejects a repeated name or ingredient Jaccard ≥ 0.8.
- **Alternatives:** an exact integer program; random sampling.
- **Why:** greedy selection is fast (well under the 300 ms budget), easy to explain and gives meals that share ingredients, so the combined shopping list gets shorter (UC1). The Evaluation page compares λ = 0 with λ = 0.3.

## D23 API layering and startup (2026-12-03)
- **Decision:** FastAPI routers → services → repositories. Routers only parse and validate. Services hold the use-case logic and turn domain objects into response schemas. Repositories read the processed catalog and `evaluation.json`. Everything is built once at startup from the trained artifacts (`create_app` with `uvicorn --factory`), and tests inject services built from a small fixture catalog.
- **Alternatives:** module-level globals; loading artifacts on every request.
- **Why:** loading takes about 0.7 s, so it happens once. Injecting services keeps the API tests fast and independent of `npm run train`.

## D24 JSON field names are camelCase; identifiers stay as written (2026-12-03)
- **Decision:** request and response fields are camelCase (`maxDurationMinutes`, `perPortion`). Values that are identifiers stay unchanged, even when they are used as keys: algorithm ids (`content_based`), score breakdown keys (`pantry_share`) and the evaluation report, which `/evaluation` returns exactly as `npm run evaluate` wrote it.
- **Alternatives:** snake_case everywhere; camelising every key.
- **Why:** camelCase is natural in the TypeScript UI. Camelising identifiers would break the links between algorithm ids, metric names and report sections.

## D25 Error shape and status codes (2026-12-03)
- **Decision:** every error is `{"error": {"code", "message", "details"?}}`. A missing resource in the path is 404 (`not_found`). A bad value in the request is 422: `validation_error` (with one entry per field in `details`), `unknown_algorithm`, `unsupported_use_case`, `unknown_ingredients`, `unknown_recipe`. Missing evaluation results are 404 `evaluation_unavailable`. Unexpected errors are 500 `internal_error`, logged on the server and never shown to the client.
- **Why:** the UI can show `message` directly and branch on `code` (for example, to suggest running the evaluation).

## D26 Endpoint defaults (2026-12-03)
- **Decision:**
  - The weekly and group planners use the meal categories (D14) when `categories` is missing. An empty list means any category.
  - Pantry terms that are staples are ignored and listed in `ignoredStaples`, and unknown words are listed in `unknownIngredients`. The request fails only when nothing usable is left.
  - Constraint search offers relaxations whenever it finds fewer than `k` recipes. Each relaxation carries the full relaxed constraints, so the UI can resend it as is.
  - Requests without `portionGrams` use `RECSYS_DEFAULT_PORTION_GRAMS` (D13).
- **Why:** a typo or "salt" in the pantry should not fail the whole request, and a one-click "apply this relaxation" needs the complete constraints.

## D27 Latency budget is checked, not assumed (2026-12-03)
- **Decision:** every response carries an `X-Response-Time-Ms` header, and requests over 300 ms are logged as warnings. `npm run latency` times every endpoint in-process on the full catalog (10 runs after a warm-up) and fails if the worst run is over 300 ms.
- **Why:** the quality bar asks for recommendations under 300 ms. The check found that knowledge-based explanations rebuilt every constraint mask just to count the user's limits. Counting them directly (`count_limits`) cut constraint search from about 110 ms to about 30 ms.

## D28 Web toolchain: Node 24 LTS and pinned versions (2026-12-04)
- **Decision:** the web app needs Node 22 or later and is developed on Node 24 LTS. Versions are pinned exactly: Next.js 16.5, React 19.3, Tailwind 4.3, TanStack Query 5, zod 4, Vitest 5. `experimental.agentUpgrade` is off, so upgrade reminders cannot stop `next dev` or `next build`.
- **Why:** Vitest 5, jsdom 31 and concurrently 10 do not support Node 20. Pinned versions keep a clean clone reproducible for the presentation.

## D29 Corporate proxy: trust its CA, keep TLS checks on (2026-12-04)
- **Decision:** on networks that inspect HTTPS, point `NODE_EXTRA_CA_CERTS` at a PEM export of the proxy's root certificate. `strict-ssl` is never turned off.
- **Why:** npm fails with `SELF_SIGNED_CERT_IN_CHAIN` behind the proxy. Trusting one extra CA fixes this without disabling certificate checks for every host.

## D30 UI kit: shadcn/ui (Radix, "nova" style) with Geist from the `geist` package (2026-12-04)
- **Decision:** components are generated by shadcn into `src/components/ui`, use the `cn` package for class merging and oklch design tokens in `globals.css` (basil-green primary, five chart colours). Fonts come from the `geist` npm package, not `next/font/google`.
- **Why:** shadcn components are plain source we own and can adjust. Local fonts mean the build and the demo work offline, with no call to Google Fonts.

## D31 Browser to BFF to FastAPI, validated at the boundary (2026-12-04)
- **Decision:** the browser only calls the Next.js route handlers under `/api/*`. They forward to FastAPI (`BACKEND_URL`, default `http://127.0.0.1:8000`) without caching, validate every success response with zod and pass backend errors through unchanged. The BFF adds its own codes: `invalid_json` (400), `contract_mismatch` and `backend_error` (502), `backend_unavailable` (503, with a hint to run `npm run dev`) and `backend_timeout` (504, after 15 s) and `request_cancelled` (499) when the browser cancels. Cancellation is passed on to FastAPI. A non-numeric recipe id is a 404 before any backend call. FastAPI's `X-Response-Time-Ms` is passed on as `X-Backend-Time-Ms`.
- **Why:** the backend stays private, a drifted contract fails loudly in one place, and the UI can show a useful message when the API is not running.

## D32 Types are generated, schemas are hand-written and checked against them (2026-12-04)
- **Decision:** `npm run api:types` exports the OpenAPI document and generates `schema.d.ts` with openapi-typescript. The zod schemas in `src/lib/api/schemas.ts` are written by hand. A type-level test requires each zod output type and the generated type to be mutually assignable, so `npm run lint` fails when they drift.
- **Why:** generated types alone cannot validate data at runtime, and generated zod would add another code generator. The compile-time check gives both runtime validation and a single source of truth.

## D33 Rendering with Cache Components (2026-12-04)
- **Decision:** `cacheComponents` is on. Pages are static shells. Data loads in client components through TanStack Query, which shows skeletons while loading and an inline error otherwise. Route handlers call `connection()` so they always run per request. Dynamic route params are read inside a `<Suspense>` boundary, so `/recipes/[id]` is partially prerendered.
- **Why:** pages paint instantly and the API is only called for data the user asks for. Following Cache Components' rules keeps `next build` free of prerender errors.

## D34 Recipe search ranks by relevance first (2026-12-04)
- **Decision:** `GET /recipes` sorts by `relevance` by default. Matches are ranked by tier: the exact name, then names starting with the search text, then names with a word starting with it, then any other name containing every word. Within a tier, shorter names come first, then higher ratings. Without search text, `relevance` falls back to rating order. The palette keeps the server's order and does its own filtering of pages and themes.
- **Why:** many recipes are rated 5.0 and the data has no rating counts, so sorting by rating alone listed "Canadian Moose Lasagna" before plain lasagna recipes. A shorter name that contains the search text is usually the closer match.

## D35 `npm run dev` runs the API without auto-reload (2026-12-04)
- **Decision:** `npm run dev` starts FastAPI with `serve:api` (no `--reload`) next to `next dev`. `npm run dev:api` keeps auto-reload for backend-only work in its own terminal.
- **Why:** on Windows, uvicorn's reloader restarts its worker by sending Ctrl+C to the whole console group. Under `concurrently` that also stopped `next dev`, and the reloader process outlived the shutdown and kept port 8000. Without the reloader there is one process per server, and stopping the stack frees both ports.

## D36 Chart colours are validated, with a table view for every chart (2026-12-04)
- **Decision:** the five chart tokens in `globals.css` have their own light and dark values, ordered so neighbouring colours pass the dataviz validator for colour-vision deficiency. Single-series charts use one colour, and the best result is highlighted against a muted grey instead of getting a colour per bar. Every chart has a toggle that shows the same data as a table. The rating-weight sweep is two charts (NDCG@10 and mean rating), never one chart with two axes.
- **Why:** amber on the light surface gives a contrast warning, so the values must also be readable as text. One emphasised bar answers "which is best?" without asking the audience to decode a legend.

## D37 No motion or diagram library (2026-12-04)
- **Decision:** the planned `motion` and Mermaid dependencies were left out. The architecture diagram on the About page is HTML and CSS; transitions use Tailwind classes.
- **Why:** neither added anything the demo needs, and each would be a dependency to install, load and keep up to date.

## D38 Page state lives in the URL only where it is worth sharing (2026-12-04)
- **Decision:** the recipe explorer keeps search, category, sort and page in the URL. The use-case pages keep their settings in React state, start from presets, and send requests after a short debounce. Plans and pantry results are queries keyed by the request, so going back to an earlier setting is served from cache.
- **Why:** a search link is useful to share; a half-edited weekly plan is not, and putting nested limits in the URL would make the links long and fragile.

## D39 Request types come from the generated OpenAPI types (2026-12-04)
- **Decision:** `src/lib/api/requests.ts` builds request types from `schema.d.ts`. Only the nutrient ranges are made optional, because the API has defaults for them.
- **Why:** the requests stay in step with FastAPI without a second hand-written copy, and a renamed field fails `npm run typecheck`.

## D40 Algorithm descriptions only on the About page (2026-12-04)
- **Decision:** algorithm pickers show only names. Descriptions come from `GET /algorithms` and are shown as cards on the About page. Compare has a third mode, Limits, which runs the knowledge-based model against the two baselines.
- **Why:** long descriptions under every picker crowded the use-case pages. The About page is where the method is explained in the demo, and Limits mode shows the knowledge-based model next to its baselines like the other two modes do.

## D41 No mock provider; the real backend stays the default (2026-12-04, superseded by D47)
- **Decision:** `recsys-phase1-prompt.md` asks for a Next-only mock provider with a "Preview data" badge. It is not built. `web/src/lib/server/backend.ts` stays the only seam, and it talks to FastAPI.
- **Why:** the real ML service was already built and runs offline. A TypeScript mock of all 11 endpoints would duplicate the filtering, similarity, planner and relaxation logic and drift from it. The prompt's users-and-ratings flow does not fit the data (no interactions), so the use-case pages stay. Approved by the student on 2026-12-04. See `docs/PHASE1_PLAN.md`.

## D42 Prettier formats the web code (2026-12-04)
- **Decision:** Prettier 3.10.1 with `printWidth: 120` and trailing commas. `npm run lint` in `web/` also runs `prettier --check`, and `npm run format` rewrites. There is no `eslint-config-prettier` and no Tailwind class-sort plugin.
- **Why:** the prompts ask for ESLint + Prettier. The Next ESLint presets contain no formatting rules, so there is nothing to switch off, and sorting classes would churn every component for no reader benefit. 120 columns matches the code as it was written, which kept the one-time reformat small.

## D43 SQLite as the recipe store, planned for Phase 2 (2026-12-04)
- **Decision:** `npm run train` will also write `data/processed/recipes.sqlite` (recipes, recipe ingredients, ingredients and an FTS5 search table). The API will read recipes and run search through a `SqliteRecipeRepository` with the same methods as today's in-memory repository. The feature matrices for the models stay in memory. Approved by the student on 2026-12-04; it runs after the UX work. The plan is in `docs/PHASE1_PLAN.md`.
- **Why:** a real database layer with better full-text search, and a place for saved favourites, plans and groups later, using Python's built-in `sqlite3` (no new dependency). Recommendations stay in memory because they are one vectorised pass over all recipes; reading them row by row from SQLite would break the 300 ms target.

## D44 Accessibility is checked with axe in Playwright, in Microsoft Edge (2026-12-04)
- **Decision:** `@axe-core/playwright` 4.14.0 (dev only, released 2026-10-15) runs WCAG 2.0/2.1/2.2 A and AA rules on every page, in light and dark, at desktop and phone size, with every disclosure open. The test fails on any violation. Playwright uses the installed Edge (`channel: "msedge"`), so no browser is downloaded. Lighthouse is not added.
- **Why:** the UX prompt asks for axe or Lighthouse ≥ 95. Lighthouse's accessibility score is built from axe rules, so zero axe violations meets the bar without another tool. The student approved the library in the audit. Edge is already on every Windows machine.

## D45 All visible text lives in `web/src/content/`; evaluation findings are computed in the frontend (2026-12-04)
- **Decision:** components hold no user-facing strings. Sentences with numbers are templates filled with `fillTemplate`. The "What we found" sentences on How well it works are built from `evaluation.json` by `features/evaluation/findings.ts`, so they follow the numbers after every `npm run evaluate`.
- **Why:** one place to review the wording before the stakeholder review, one name per concept, and no hand-copied numbers that go stale. The API and the evaluation output stay as they are.

## D46 Enter in an ingredient box adds what was typed (2026-12-04)
- **Decision:** if no suggestion is highlighted, Enter adds the typed text; if you arrowed to a suggestion, Enter adds that suggestion.
- **Why:** the Playwright smoke test found that Enter did nothing, because cmdk highlights nothing until you press an arrow key. Typing "chicken" then Enter is what people expect. Unknown words are still reported on the pantry page ("We don't know these…").

## D47 Phase 1 ships as a UI preview; all ML work moves to Phase 2 (2026-12-04)
- **Decision:** the Python service (`ml/`), the data (`data/`), `.env.example`, the ML scripts and the Evaluation page are moved unchanged to `D:\Projects\recommender-system-phase2-archive\`. The Next.js route handlers now answer `/api/*` from `web/src/lib/server/preview/`: a fixed sample of 728 real recipes (taken from the running service before archiving) and simplified TypeScript versions of the methods, planners and relaxations that give the same reasons and change suggestions. A **Preview data** badge in the header explains this. The API contract (`openapi.json`) is unchanged. The evaluation method and its results become the Phase 2 targets in `docs/PHASE2_PLAN.md`. This reverses D41; D45's evaluation part is archived with the page.
- **Why:** the student asked to remove everything ML-related from Phase 1 and develop it in Phase 2, keeping the details only in the plan. A preview keeps every page usable for the stakeholder review without Python, and moving (not deleting) keeps Phase 2's starting point intact.

## D48 Cook from your fridge is the main feature (2026-12-04)
- **Decision:** the approved plan in `docs/COOK_FROM_FRIDGE_PLAN.md`, with the recommended answers to Q1–Q7. Home leads with "What's in your fridge?" and three example fridges; submitting opens `/pantry`, which owns the results, filters and recipe drawer. "I always have the basics" is on by default with oils, butter, white sugar, flour, baking powder and baking soda (garlic and onion are off). Vegetarian and Vegan are derived from ingredient keywords and labelled approximate. The fridge page has no method picker; a link opens Compare, which now starts from the saved fridge. The preview keeps its 728 recipes, and the example fridges were chosen to give useful results. The Course map is not linked; the "How we picked these" notes cite the lecture deck and page. The navigation lists Home first, then Cook from your fridge (changed from the plan at the student's request); the group headings stay.
- **Why:** the student approved these answers on 2026-12-04. One page owning the results keeps the home page light and the URL shareable.

## D49 The fridge has its own endpoint, behind the same preview seam (2026-12-04)
- **Decision:** `POST /api/fridge/recommendations` and `POST /api/ingredients/resolve` are new; `GET /api/ingredients` now also returns an `alias` and family names such as "chicken". They follow the existing pattern: route handlers call `web/src/lib/server/preview/`, the contract is in `openapi.json`, and the Zod schemas are checked against the generated types. There is no `RecommenderProvider` abstraction. `POST /api/recommendations/pantry` is unchanged because Compare uses it.
- **Why:** the prompt asks for a provider interface, but this project already has one seam (the route handlers), and Phase 2 swaps the preview modules behind it (`docs/PHASE2_PLAN.md`). A second abstraction would be unused code.

## D50 Fridge scoring: a cascade with three buckets (2026-12-04)
- **Decision:** hard filters run first (avoid, diet, cooking time, dish type, missing allowed). Then each recipe ingredient is matched against the basics and the fridge, using synonyms (scallion = green onion) and ingredient families (your chicken covers "roast chicken"). Recipes are grouped by missing count: Cook now (0), Almost there (1–2) and Shopping needed (3+). Within a bucket the score is 0.6 coverage + 0.2 share of your fridge used + 0.15 few missing (capped at 5) + 0.05 rating. When every bucket is empty, the response suggests the smallest changes that bring recipes back, each with a count. Weights and lists are in `fridge-config.ts` and `lib/ingredients/rules.ts`.
- **Why:** coverage answers "can I cook this?", which Dice does not: Dice penalises a recipe for not using your whole fridge. The fridge-share term still favours recipes that use more of what you have, and the rating weight is small, as in D18. Synonyms and families are domain knowledge (ws_2026_4 p. 4–6), written as rules so they are easy to review.

## D51 Saved user data lives in the browser for now, behind `UserDataStore` (2026-12-04, superseded by D56)
- **Decision:** searches and weekly plans are saved in `localStorage`, one JSON document per role, validated with Zod. Pages reach it only through TanStack Query hooks and the `UserDataStore` interface (`web/src/lib/user-data/store.ts`), whose methods are async and take the role first. Phase 2 adds an SQLite-backed store behind the same interface (`docs/PHASE2_PLAN.md` §6). The Drizzle and libSQL packages tried first were removed.
- **Why:** the student asked for a temporary browser store with a later move to SQLite. An async interface means the move changes one function, not the pages.

## D52 Three fixed roles; Guest saves nothing (2026-12-04)
- **Decision:** Admin, User and Guest, switched in the header with no password. Guest is the default and saves nothing; Admin and User each have their own saved data. Admin has the same powers as User, by the student's choice on 2026-12-04. Searches are saved after the results have shown for 3 seconds or when a recipe is opened; the opened recipe is stored with its rank and bucket.
- **Why:** the student simplified the named-profile plan to three roles. Saving only settled searches keeps half-typed fridges out of the history. The rank and bucket record implicit feedback for later study without changing any ranking.

## D53 The whole data set moves into SQLite; the app keeps showing the preview sample (2026-12-04)
- **Decision:** `npm run db:import` imports every row of `Requirements/all_recipe.csv` (58,424 recipes) into `data/app.db`, in tables that start with `dataset_`. The 728 recipes that were in `catalog.json` are listed in `dataset_preview_sample`, and the app reads only those, through repositories in `web/src/lib/server/data/`. `catalog.json` is gone; the algorithm descriptions moved to `preview/algorithms.ts`. The cleaning rules of the archived Python pipeline are ported to TypeScript (`web/scripts/db-import/`) and checked against the archived `recipes.parquet` (all rows, all fields equal). Approved by the student on 2026-12-04 (option A in `docs/CSV_TO_SQLITE_PLAN.md`).
- **Why:** the brief asked for all CSV data in SQLite and identical results. Results come from the 728-recipe sample, so serving all 58,424 recipes would change every list, score and chart; it stays a Phase 2 step. Parity is proved by 559 golden API responses captured before the switch.

## D54 better-sqlite3 and Drizzle for the data set (2026-12-04)
- **Decision:** `better-sqlite3` 13 (synchronous, prebuilt Windows binaries inside the package, no download at install) with `drizzle-orm` for the schema and queries and `drizzle-kit` for the migration in `web/drizzle/dataset/`. The import applies that migration itself when it rebuilds the dataset tables, then runs `ANALYZE`. Node.js 22 or later is now required.
- **Why:** the preview engine is synchronous, so a synchronous driver keeps its code unchanged. Without `ANALYZE`, SQLite scanned all 58,424 recipes instead of the 728-row sample (Explore search took 190 ms; with it, about 1 ms).

## D55 No FTS5 for search or autocomplete (2026-12-04)
- **Decision:** Explore keeps substring search (`instr` on a lower-cased name column computed in JavaScript) and the "name" sort uses a rank computed with `localeCompare` at import. Autocomplete keeps its in-memory index.
- **Why:** FTS5 matches whole tokens or prefixes, so "icken" would no longer find "Chicken" and the order would change. The sample is small enough that a scan is fast. This replaces the FTS5 part of D43 for the web app; Phase 2 can still add it when results are allowed to change.

## D56 Saved data, preferences and an interaction log live in SQLite (2026-12-04)
- **Decision:** searches, opened recipes, weekly plans, fridge settings and an interaction log are stored in `data/app.db`, in tables that start with `app_` (`web/src/lib/server/data/app-schema.ts`, migration in `web/drizzle/app/`). The server applies the migration when it first opens the file. `SqliteUserDataStore` implements the same `UserDataStore` interface as the browser store, and the pages reach it through `/api/me/*` and `ApiUserDataStore`. Every change writes one row to `app_interaction_events` in the same transaction (`search_saved`, `recipe_opened`, `plan_saved` and so on, with the recipe id where there is one). "Delete saved data" removes the role's searches, plans, preferences and log. The fridge settings stay in the browser as the working copy and are mirrored to `app_user_preferences` for Admin and User; they are not loaded back into the page, so switching role never replaces a fridge that is being filled. Browser data from before the move is not imported.
- **Why:** the course asked for a database backbone that stores user–item interactions, user preferences, item features and knowledge bases, starting with what the interface lets people enter. One contract test suite runs against the browser store, the SQLite store and the HTTP store, so the move did not change behaviour. `db:import` rebuilds only `dataset_*` tables, so saved data survives a re-import.

## D57 The demo role travels in a request header (2026-12-04)
- **Decision:** `ApiUserDataStore` sends the role in an `x-demo-role` header; the routes accept only `admin` or `user` and answer 403 `guest_role` otherwise. The role is never read from the body. This replaces the cookie planned in `docs/PHASE2_PLAN.md` §6.
- **Why:** the role is chosen in the browser with no password (D52), so a cookie adds no safety. A header keeps the store testable without a DOM and cannot go stale when the role changes in another tab. Real accounts would replace it with a session.

## D58 The knowledge base is stored in SQLite; the engine still reads the code (2026-12-04)
- **Decision:** the ingredient synonyms and families, unit and preparation words, irregular plurals, default staples and the diet word lists are written to `kb_word_lists`, `kb_word_mappings` and `kb_ingredient_groups` from the constants in `web/src/lib/ingredients/rules.ts` and `preview/fridge-config.ts` each time the server opens the database. A test checks that the tables hold exactly those constants. The preview engine keeps reading the constants.
- **Why:** the browser also uses these rules (ingredient matching), and reading them from the database in the engine would put the 559 golden responses at risk for no gain today. Seeding from the code keeps one source of truth; Phase 2 can switch the engine to the tables and then edit the rules there.

## D59 Admin gets a read-only Stored data page (2026-12-04)
- **Decision:** `/admin` ("Stored data") shows what `data/app.db` holds, in six tabs: an overview (rows per table, last import, activity by type, most opened recipes), the activity log (filter by role and activity, 25 rows a page), each role's fridge preferences, each role's saved searches and plans, recipe features (name search, preview-sample switch, ingredients) and the knowledge base. Only the Admin role sees it in the sidebar and command menu; other roles who open the address see a card that offers to switch. The data comes from `GET /api/admin/*`, which answers 403 `admin_only` unless the `x-demo-role` header is `admin`. Nothing on the page writes. This narrows D52: Admin still saves like User, and can also read everyone's data.
- **Why:** the course asked to see the logs of user–item interactions, preferences, item features and the knowledge base. A read-only page shows them without a database tool. The role has no password (D52, D57), so the page is a teaching view, not access control; real accounts would need a session check on these routes.

## D60 Cleaning is a separate Python step before the import (2026-12-09)
- **Update:** the import moved to Python the same day (D67). The cleaned file, its SHA-256 checks and the review loop are unchanged.
- **Decision:** `npm run data:clean` runs a Python 3.12 program in `data-cleaning/` (managed by `uv`, versions locked in `uv.lock`). It reads `Requirements/all_recipe.csv` and writes a deterministic cleaned file, `data/clean/recipes.clean.jsonl`, plus `data/cleaning-report.json` and review files in `data/review/`. The TypeScript `npm run db:import` backs up `data/app.db` first, then reads only the cleaned file, checks every line with Zod and refuses to run when the file was made from a different CSV or rules (SHA-256 check). Python never writes the database. The CSV is never edited, and every clean value is stored next to its raw value. The plan is `docs/DATA_CLEANING_PLAN.md`.
- **Alternatives:** clean inside the TypeScript import, as before; write the pipeline in TypeScript; let Python write SQLite too; edit the CSV.
- **Why:** a separate artefact can be inspected, diffed and tested on its own, and the import stays a plain loader. Python makes each rule a short, readable function the student can present in class, and `ast.literal_eval` reads the ingredient lists exactly as the TypeScript parser does (all 58,424 rows identical). The database stays with TypeScript because the Drizzle schema and migrations live in the web app. The student approved the plan on 2026-12-09 and then chose Python for the cleaning.

## D61 Ingredient names map to canonical ingredients through a committed dictionary (2026-12-09)
- **Decision:** `data-cleaning/rules/` holds the approved aliases, bad-form repairs, misspellings, false friends and keep/strip word lists. Every mapping has a match type (`exact`, `plural`, `spelling`, `synonym`, `modifier`), a confidence and a rule. The default is "keep separate": a name merges only through a mechanical rule or an approved review row. A false-friend list (`cilantro` ≠ `coriander`, `baking soda` ≠ `baking powder`, `dried X` ≠ `X`) and a co-occurrence guard (two names listed together in one recipe) block merges. Bare herbs and `fresh` herbs stay separate; `sweet potato` and `yam` stay separate; `salt and pepper` stays one ingredient.
- **Why:** a wrong merge silently changes fridge results, a missed merge only loses a match. Review rows that are not answered yet never block the import.

## D62 Bad singular forms are repaired from a reviewed table (2026-12-09)
- **Decision:** the 44 names such as `molass`, `cooky`, `chily` and `couscou` are repaired from `rules/bad-forms.csv`. The Python library `inflect` 7.6.0 is used only to detect plural pairs, and only after `rules/uncountable.txt` (molasses, couscous, hummus, asparagus, schnapps, …); a test fails if the plural step produces a form from the bad-form table.
- **Why:** the source names were made singular by the JavaScript `pluralize` 8.0.0 (its output matches every bad form), so the original plurals are lost. `inflect` fixes some of those cases (`cookies` → `cookie`) but still breaks words ending in "s" (`molasses` → `molass`, `hummus` → `hummu`), so it needs the list.

## D63 The dataset dictionary is the source of truth for data synonyms (2026-12-09)
- **Decision:** the data uses canonical names after the import. `SYNONYM_GROUPS` in `lib/ingredients/rules.ts` stays the list of what users may type, and a test checks that it agrees with the dataset dictionary and never joins a false-friend pair. The `cilantro` group no longer contains `coriander` (the spice); it gains `fresh coriander`. Scoring code is unchanged; this data change gets its own parity diff.
- **Why:** two synonym lists that disagree give answers nobody can explain. Moving `SYNONYM_GROUPS` into the dictionary would touch the preview engine, so it waits for Phase 2.

## D64 Text cleaning fixes only mechanical faults; spelling is flagged offline (2026-12-09)
- **Decision:** auto-fixes are limited to entities, escape leftovers, ®/™/©, wrapping quotes, spacing around punctuation, spaced ellipses and doubled small words. A change that alters the sequence of numbers in the text is undone and flagged. Steps are never reworded, merged or reordered. Brand names in capitals change only when they are on a reviewed brand list; emphasis words (`NOT`, `HIGH`, `COLD`) never change. Spelling uses `pyspellchecker` 0.9.1 and a food allow-list, offline; it only flags, except for words on a reviewed misspelling list.
- **Why:** recipe text is the author's; the demo should fix typing faults, not opinions.

## D65 Copied recipes are kept and marked; numeric outliers are flagged (2026-12-09)
- **Decision:** exact and renamed copies get `duplicate_group_id` and `duplicate_of` (the lowest ID in the group) and a quality flag; near copies are only flagged. No recipe is dropped and no ID changes, including the test record 234747. Durations over 24 hours, servings over 100 and 0 kcal are kept and flagged. The preview sample keeps the same 728 IDs.
- **Why:** 322 of the 348 exact-copy groups have their own ratings or nutrition, and saved user data refers to recipe IDs.

## D66 Parity becomes an approved diff (2026-12-09)
- **Decision:** before the cleaned data is imported, the golden responses are checked against the current build. After the import, a diff report lists every changed response with the cleaning rule that explains it. The snapshots are replaced only after the student approves that report, in a commit of their own.
- **Why:** cleaning changes results on purpose, so "identical output" can no longer be the test; "every change is explained and approved" can.
- **Outcome:** 114 of 559 answers and 85 of 728 preview recipes changed (292 values), all explained by a rule; approved by the student on 2026-12-09 and kept in `docs/PARITY_DIFF_2026-12-09.md`.

## D67 All data tools are Python; the schema stays with the web app (2026-12-09)
- **Decision:** cleaning, backup, import, golden diff and the review loop all run from one Python program in `data-cleaning/` (`python -m recipe_cleaning clean | review | backup | import | rebuild | golden-diff`, wired to `npm run data:clean`, `data:review`, `db:backup`, `db:import`, `data:rebuild` and `golden:diff`). The import reads the cleaned files back with the same pydantic models that wrote them, refuses files made from another CSV or other rules, and rebuilds only the `dataset_*` tables in one transaction with Python's `sqlite3`. It creates those tables by running the Drizzle migrations in `web/drizzle/dataset/`, so the schema is still defined once, in `web/src/lib/server/data/schema.ts`. Recipe names are ranked with `pyuca` (the Unicode Collation Algorithm), which gives the same order as JavaScript's `localeCompare` for all 58,424 names. The TypeScript import in `web/scripts/db-import/` is retired.
- **Alternatives:** keep the TypeScript import next to the Python cleaning (D60); move the schema to Python too.
- **Why:** the student asked for every data tool in one language, readable enough to present in class. A dry run proved the port: on the same cleaned file, the Python import wrote the same schema and identical rows in every `dataset_*` table as the TypeScript import. The web app still reads the tables with Drizzle, so the schema stays where the app needs it.

- **Update 2026-12-14 (D69):** the separate `clean`, `backup` and `import` commands are gone; `rebuild` runs all of them.

## D68 Review answers: merge clear synonyms and spelling variants, keep doubtful pairs apart (2026-12-10)
- **Decision:** every row of `ingredient-aliases.review.csv` has an answer with a one-line reason in its note (`D68 (<group>): <reason>`), checked against the recipes that use each name. 52 clear synonyms merge (`scallion` → `green onion`), 79 spelling variants merge, 211 pairs stay separate, and 8 unsure rows were decided by their recipes: `shredded chicken` → `cooked chicken`, `shredded pork` → `pulled pork`, `chees` → `lychee`, `marg` → `margarita mix` and `craisin` → `dried cranberry` merge; `butter bean`/`lima bean`, `peeled tomato`/`tomato` and `buttery spread`/`butter spread` stay separate. Four rows that appeared after the first rebuild were answered the same way (`semi-sweet chocolate`, `kiwifruit`, `chili-garlic sauce` merge; `chicken`/`chickpea` stays separate), and three reversed rows were added (`half n half cream`, `macaroni n cheese`, `castor sugar`). `tarragon`, `marjoram` and `bay leaf` join the fresh herbs. Brands: 156 spellings that change only the letter case (`SPLENDA` → `Splenda`), 863 capitalised phrases that are not brands; FRITA, ALLSTAR and JELLYKO stay open. Spelling: of the words used 5 or more times, 835 are allowed and 6 are fixed (`sautee`, `foccacia`, `rueben`, `shitake`, `sucrolose`, `strufoli`); `saut` and `entr` stay open, and rarer words stay flagged. The 280 text flags are not answered yet.
- **Alternatives:** accept every suggested merge; review only the most used names.
- **Why:** a wrong merge silently changes fridge results, so a pair merges only when the recipes show the same food; when they do not, the default "keep separate" (D61) stands. A brand fix that changes only the case can never change a word.
- **Outcome:** 3,322 raw names → 3,055 ingredients (3,190 before). No false-friend pair merged and `SYNONYM_GROUPS` still agrees with the dictionary. All 58,424 recipe IDs, the 728 preview recipes and the 10 `app_*`/`kb_*` tables are unchanged. 130 of 559 answers and 100 of 728 preview recipes changed; every value is explained by a rule or follows from the merges. Approved by the student on 2026-12-10 and kept in `docs/PARITY_DIFF_2026-12-10.md`.

## D69 One command and one story file for the data pipeline (2026-12-14)
- **Decision:** `npm run data:rebuild` is the only command that cleans and imports. `data-cleaning/src/recipe_cleaning/clean_and_import.py` holds the whole pipeline as eight short step functions, called in order by `clean_and_import` (steps 1, 7 and 8) and `clean_recipes` (steps 2–6): read and check the CSV, clean the text, give every ingredient one name, merge repeated ingredients inside a recipe, mark duplicate recipes, flag doubtful values and build the clean recipes, write the clean files, back up and import. The rules stay in their own files, one per topic. The `data:clean`, `db:backup` and `db:import` npm scripts, and the `clean`, `backup` and `import` subcommands, are removed; `data:review` and `golden:diff` stay for the later checks. The web app's "data not loaded" messages now say `npm run data:rebuild`.
- **Alternatives:** one file per step (moves most of the code and every test import); all code in one 4,300-line file.
- **Why:** the student presents the pipeline in class; one command and one file that reads like the steps are easier to show than six commands and 22 files. The detail stays one click away.
- **Outcome:** on the real CSV, the new code writes byte-identical clean files, manifest, cleaning report and review lists, except the spelling suggestions for rare words: pyspellchecker picks among equally likely corrections in a different order on every run, with the old code too.
- **Update 2026-12-14:** fixed. `best_correction` in `spelling.py` takes the most common suggestion and breaks ties alphabetically, so `spelling.review.csv` is the same on every run (`test_spelling.py` checks three hash seeds).

## D70 Admin and User can rate recipes; ratings are collected now and used in Phase 2 (2026-12-14)
- **Decision:** Admin and User can give a recipe 1 to 5 whole stars in the recipe drawer on Cook from your fridge. The stars are stored per role in `app_recipe_ratings` in `data/app.db`, behind the same `UserDataStore` interface and `/api/me/*` routes as the other saved data, with a `recipe_rated` or `rating_removed` row in `app_interaction_events` for every change. Guest saves nothing (D52) and sees a prompt to switch to User. Nothing uses the ratings yet: the preview engine, the fridge ranking and the 559 golden responses are unchanged. Phase 2 builds a content-based user profile from them (rating-weighted TF-IDF, ws_2026_3 pp. 29–31), with no profile below 3 ratings.
- **Relation to D1:** D1 still stands. These ratings are not the user–item data that CF needs: two fixed demo roles are two rows, far too few neighbours for user-based or item-based CF, and the 58,424 dataset ratings are still one average per recipe with no users. A content-based profile needs only one user's own ratings and the recipe features, so it works per role. CF is not planned.
- **Relation to `docs/USER_DATA_PLAN.md`:** its goal said "no ratings, no personalised ranking". This decision lifts "no ratings" for explicit stars on a recipe; "no personalised ranking" still holds until Phase 2.
- **Alternatives:** (a) thumbs up/down (simpler, but a different scale from `dataset_recipes.avg_rating`, so it could not be compared with it or centred the same way); (b) half stars (the data set uses whole-star averages and the course examples use whole stars); (c) use only implicit feedback such as opened recipes (D52) for the profile (cheap to fake, ws_2026_7 p. 10, and says nothing about dislikes); (d) build the profile now in the preview engine (would change rankings and the golden responses before Phase 2 can evaluate it).
- **Why:** the course asks for a database that stores user–item interactions and for content-based user profiles; explicit stars are the signal the decks use for both (ws_2026_1 pp. 14–20, ws_2026_3 pp. 29–31). Collecting them now, with the same store contract and tests as the other saved data, gives Phase 2 real input without touching today's results.
- **Details approved with the plan (2026-12-14):** a click saves at once, arrow keys save after a 600 ms pause (one log row instead of one per key press); the SQLite store refuses recipe ids that are not in `dataset_recipes` (422); the drawer header writes **Average** before the dataset rating, and no other page changes. The number is D70 because D69 was already taken.
- **Outcome:** built as planned (`docs/USER_DATA_PLAN.md` §10). The 559 golden responses are unchanged; the Phase 2 design is in `docs/PHASE2_PLAN.md` §7.

## D71 The course notes leave the fridge page (2026-12-16)
- **Decision:** the "How we picked these" panel no longer shows "Course ideas behind this", the list of course terms with their lecture deck and page. The rules, the four scoring factors and their weights stay. This reverses the part of D48 that cites the lectures on the site; the Course map keeps the sources. Its links from this panel to "When to use knowledge-based recommenders" and "Strengths of knowledge-based systems" are removed, because only those notes explained them.
- **Why:** the student asked to remove it from the website.

## D72 The recipe page has "Your rating" too (2026-12-16)
- **Decision:** the recipe page (`/recipes/[id]`) shows the same **Your rating** stars as the fridge drawer, under the facts line, and writes **Average** before the dataset rating. This extends D70, which kept ratings to the drawer. The component moves to `web/src/features/recipes/recipe-rating.tsx` because both screens use it. Recipe cards and lists still show only the average.
- **Why:** the student asked for the rating on every screen with recipe details. Those are the drawer and the recipe page, which every other list links to.
- **Outcome:** same store, routes and log events as D70; no ranking changes.

## D73 Dish type is removed (2026-12-16)
- **Decision:** the app no longer has a dish type (Main, Dessert, Salad and so on). The filters, badges, fridge card icons, chart, glossary entry, API fields, the planners' default dish types and the `category` column of `dataset_recipes` are gone. The source's own column stays as `source_category`.
- **Why:** it was not in the data set. `recipe_category_name` is `Recipes` for all 58,424 rows, so the import guessed a dish type from words in the recipe name; 7,253 recipes ended up as Other and some in the wrong type. In the Phase 2 ablation, dish type on its own scored 0.000 NDCG@10.
- **The proposal still asks for a category:** it names category for "More recipes like this" (R3) and as a filter of the knowledge-based recommender (R5). The recommender in Phase 2 will work it out itself, inside the `ml/` service (`docs/PHASE2_PLAN.md` §2). It is never saved to the cleaned files or to the `dataset_*` tables, so the data holds only what the source gives. This replaces D5, D9 and D14 for the data and the preview.
- **Similarity:** the 0.1 weight of dish type is shared out in proportion, so ingredients, description and nutrition now weigh 5/9, 2/9 and 2/9 (before 0.5, 0.2 and 0.2).
- **Cost:** the weekly and group planners used to allow only Main, Soup & Stew and Salad. Now they can pick breakfasts, desserts and drinks: **Light and quick** includes a milkshake. Until Phase 2, the limits are the only way to steer them.
- **Saved data:** older saved searches and plans still open; their dish types are ignored. Running an old search again can list it a second time, because the key that finds repeats no longer contains dish types.
- **Migration:** `0002_remove_dish_type.sql` drops the column on the next `npm run data:rebuild`. The app also runs on a database that still has it.
- **Outcome:** the golden snapshots were recorded again: 339 cases instead of 559, because the 220 searches by dish type are gone. Only answers that used dish type changed.

## D74 The data-cleaning scripts are smaller (2026-12-16)
- **Decision:** the golden diff is removed (`golden_diff.py`, `dataset_changes.py`, their tests and `npm run golden:diff`), along with unused code and the unused word list `rules/keep-words.txt`. Nothing new is added.
- **Why:** the golden diff was about 860 lines to explain one large data change (D60 to D68), which is done and approved. The parity test in `web/src/test/golden/` still fails on any changed answer, and git shows the difference.
- **Kept:** the eight steps, every cleaning rule, the import's safety checks and the review loop with its answers.
- **Outcome:** `recipes.clean.jsonl` and `ingredients.clean.json` are byte for byte the same as before. Only the rules fingerprint in `manifest.json` changed, because a rule file is gone.

## D75 The data-cleaning code is nine files named after the steps (2026-12-16)
- **Decision:** the 19 Python files in `data-cleaning/src/recipe_cleaning/` become nine: `clean_and_import.py` (the story, D69), `read_csv.py` (step 1), `clean_text.py` (step 2), `ingredients.py` (step 3), `recipes.py` (steps 4–6), `write_files.py` (step 7), `import_database.py` (step 8), `rules.py` (the rule lists and folders) and `__main__.py` (the command line). Older entries and plans keep the old file names; `data-cleaning/README.md` lists the new ones.
- **Alternatives:** keep the small files and sort them into folders (still 19 files); one file of 3,300 lines.
- **Why:** the student found the source folder too complicated to present. With one file per step, the folder listing is the pipeline.
- **Cost:** the files are longer; the longest, `import_database.py`, is about 700 lines.
- **Outcome:** no logic changed. All 327 functions, classes and constants are the same as before (one class, `SourceFile` in the manifest, is now `SourceFingerprint`, because two classes had that name). On the real CSV, the clean files, report, review lists and every row of the recipe tables are identical.

## D76 The app runs on Flask with all 58,424 recipes (2026-12-19)
- **Decision:** the TypeScript route handlers and preview engine are ported to Python and removed. `app.py` and `recipe_app/` (Flask, pydantic) answer every `/api/*` call and serve the pages, which are a static export of `web/` copied to `frontend/`. The app reads every recipe, not only the 728-recipe preview sample (this replaces the data part of D47 and D53). The methods are still the simplified Phase 1 versions.
- **Why:** the course server runs Apache2 + mod_wsgi with Python 3.14 and no Node, at a URL prefix (`/group98`), and deploys from the repo's `main` branch. The student asked to ship the whole data set, because Phase 2 needs it on the server.
- **Data set:** `npm run data:export` writes the tables and columns the app reads from `data/app.db` to `dataset/recipes.sqlite.gz` (24 MB, under GitHub's 100 MB limit) with a manifest of row counts and the SHA-256. The app unpacks it into `RECSYS_DATA_DIR` on the first start and opens it read-only. The raw ingredient entries, the quality flags and `source_category` stay out. 390 recipes are marked as copies (`duplicate_of`); they stay in, as before.
- **URL prefix:** the pages are built with the placeholder `/__recsys_base__`, which Flask replaces with the request's `SCRIPT_NAME`, so the same files work at `/` and at `/group98`. A recipe's page moves from `/recipes/<id>` to `/recipes/view?id=<id>`, because a static export has no page per recipe.
- **Saved data:** moves from `data/app.db` to `user-data.db` in `RECSYS_DATA_DIR`, with the same tables. Rows in an older `data/app.db` are not copied.
- **Parity:** 340 API calls on the preview sample answer exactly as the TypeScript version did (`tests/golden/`, recorded before it was removed); about 5,000 generated requests matched too. The Python port of V8's `Math.log` keeps the scores identical to the last digit.
- **Cost:** a fridge search over all recipes takes about 1 s and the process about 325 MB of memory. `npm run dev` now needs Python as well as Node.
