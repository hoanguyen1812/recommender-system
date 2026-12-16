# Requirements summary

Source of truth: `Requirements/` (the lecture decks `ws_2026_*.pdf` are in `Requirements/knowledge/`). When `recsys-demo-prompt.md` conflicts with it, the Requirements win (see [Conflicts](#conflicts)).

## Documents read

| File | What it is | Constrains the project? |
|---|---|---|
| `Ho_HuynhNga_FoodRecipesRecommenderProposal.pdf` | Project proposal: idea, 4 use cases, recommender types | **Yes, the main product spec** |
| `methods.txt` | "Recommend: Collaborative Filtering, Content-based, Knowledge-based, Hybrid" (the course's method menu) | Yes, the methods to choose from |
| `knowledge/ws_2026_1.pdf` | Lecture: what makes up a recommender (user/item matrix, user- and item-based CF) | Background only |
| `knowledge/ws_2026_2.pdf` | Lecture: evaluation (offline/online/user studies, metrics, splits, best-practice checklist) | **Yes, evaluation method** |
| `knowledge/ws_2026_3.pdf` | Lecture: content-based recommendation, using this recipe dataset as its running example | **Yes, CB features and similarities** |
| `knowledge/ws_2026_4.pdf` | Lecture: knowledge-based recommendation (constraints, MAUT, relaxation, case-based, critiquing) | **Yes, KB design** |
| `knowledge/ws_2026_5.pdf` | Lecture: hybrid recommenders (Burke's seven types) | **Yes, hybrid design** |
| `knowledge/ws_2026_6.pdf` | Lecture: explanations | **Yes, explanation design** |
| `knowledge/ws_2026_7.pdf` | Lecture: attacks on recommenders | Background (limitation note only) |
| `knowledge/ws_2026_8.pdf` | Lecture: latent factors / SVD for CF | Background only (needs a user-item matrix) |
| `all_recipe.csv` | The dataset | Yes |

None of the lecture decks contain a rubric, deliverable list, deadline or presentation rules. The grading criteria are unknown (see [Open questions](#open-questions)).

## Requirements checklist

Status values: ☐ to do, ☑ done, ✗ out of scope (with a reason).

| # | Requirement | Source | Status |
|---|---|---|---|
| R1 | **UC1 weekday planner (main use case).** Inputs: max duration per meal; targets for kcal, protein, carbohydrates and fat; number of meals; optional excluded ingredients. Output: recipes that meet **every** limit and share ingredients where possible, plus **one combined shopping list** | Proposal p1 | ☐ |
| R2 | **UC2 "What can I cook with this?"** Input: ingredients on hand or planned. Output: **top 10** recipes ranked by how much of the user's ingredient list is covered | Proposal p1 | ☐ |
| R3 | **UC3 "More recipes like this".** Input: one recipe, optionally with the same time and nutrition limits. Output: the most similar recipes by **ingredients, description, category and nutrition** | Proposal p1 | ☐ |
| R4 | **UC4 weekend cooking for a group.** Inputs: group size, each person's excluded ingredients, a longer time limit, optionally one liked recipe or ingredient per person. Output: one shared list that respects everyone's exclusions and fits the number of servings | Proposal p1–2 | ☐ |
| R5 | **Knowledge-based recommender.** Filter by rules on kcal, protein, duration, category and excluded ingredients | Proposal p2; ws4 p9 | ☐ |
| R6 | **Content-based recommender.** Recommend recipes whose features match the user's input or a liked recipe | Proposal p2; ws3 | ☐ |
| R7 | **Hybrid (optional in the proposal, planned).** Content or ingredient score combined with the average rating as a quality signal, **with a small weight** | Proposal p2; ws5 p9; ws4 p31 | ☐ |
| R8 | When no recipe satisfies the request, name the conflicting requirements and suggest the smallest relaxation | ws4 p12; ws6 p19–20 | ☐ |
| R9 | Explanations: functional for KB (which requirements a recipe meets); causal for CB (which ingredients or features it shares). Don't show the raw algorithm and avoid information overload | ws6 p4, p16–21 | ☐ |
| R10 | Content features as taught: nutrition normalised to [0, 1] per dimension with cosine similarity; TF-IDF over ingredient lists; Dice coefficient on ingredient sets; duration and step-count similarity | ws3 p13–18 | ☐ |
| R11 | KB ranking by a utility function (MAUT) with per-dimension weights; "nearer is better" and "less is better" attribute similarities | ws4 p9, p16–17 | ☐ |
| R12 | Evaluation: choose the primary metric and cutoff **before** the experiments; report at a K that matches the UI (K = 10) | ws2 p10, p32 | ☐ |
| R13 | Evaluation: NDCG@K as the primary ranking metric, plus HitRate/MRR/Recall@K where they fit | ws2 p13–14 | ☐ |
| R14 | Evaluation: beyond-accuracy metrics next to accuracy (catalog coverage, intra-list diversity) | ws2 p18, p32 | ☐ |
| R15 | Evaluation: baselines tuned equally; several seeds; significance test; results broken down by segment; metric implementation and library versions documented | ws2 p22, p32 | ☐ |
| R16 | Local demo website: Overview, use-case pages, Compare, Evaluation, About/Method pages; modern UI with dark/light mode; empty and error states | Prompt | ☐ |
| R17 | Python ML layer + FastAPI; Next.js BFF; one API contract; consistent error shape; `.env` config; fixed seeds | Prompt | ☐ |
| R18 | Quality bar: TS strict, ESLint/Prettier, ruff, unit tests for metrics, models and API; Vitest; one Playwright smoke test; recommendations < ~300 ms | Prompt | ☐ |
| R19 | Windows-friendly `npm run setup` → `npm run train` → `npm run dev` | Prompt | ☐ |
| R20 | `README.md` (Mermaid architecture, setup, algorithms, results table, structure), `docs/DEMO_SCRIPT.md` (5–7 min), `docs/DECISIONS.md` | Prompt | ☐ |

**Phase split (D47, 2026-12-04):** R5–R15, R17 (the Python service) and the Python half of R18–R19 are Phase 2 deliverables, described in `docs/PHASE2_PLAN.md`. Phase 1 is the UI preview with a sample of recipes.

### Out of scope

| Item | Source | Reason |
|---|---|---|
| Collaborative filtering (user-based, item-based on ratings), matrix factorisation, SVD | methods.txt; ws1; ws8 | The dataset has no user–item interactions (one `avg_rating` per recipe, and `cook_id` is the author, not a rater). The proposal says it recommends "not from the behavior of other users". Confirmed with the student on 2026-12-03. The About page explains this. |
| RMSE / MAE rating prediction | ws2 p9 | There are no per-user ratings to predict. |
| Temporal split | ws2 p20 | There are no timestamps. Seeded random sampling is used instead. |
| Most-popular, item-kNN and MF baselines | ws2 p22 | All need interaction data. Random and top-rated baselines are used instead. |
| Novelty (−log₂ p(i)), popularity bias (ARP, APLT), serendipity vs most-popular | ws2 p18 | These need item popularity from interactions, which doesn't exist. |
| Shilling-attack detection | ws7 | Needs rating profiles. It is mentioned as a limitation, because `avg_rating` is a crowd signal that could be manipulated. |
| User studies, online A/B testing | ws2 p5, p25–28 | Not feasible for a local demo. Mentioned as future work. |

## Dataset profile

Reproduce it with `uv run python scripts/profile_data.py` from `ml/`.

- **File:** `Requirements/all_recipe.csv`, 61.8 MB, **58,424 recipes × 16 columns** plus an unnamed integer index.
- **Keys:** the unnamed index is unique and becomes the app's `recipe_id`. The `recipe_id` column is the Allrecipes URL (also unique). There is one file, so there are no joins.
- **Users / interactions:** none. Sparsity and user counts don't apply.

| Column | dtype | Missing | Notes |
|---|---|---|---|
| `recipe_id` | str | 0 | Allrecipes URL |
| `recipe_description` | str | 0 | wrapped in single quotes |
| `cook_id` | str | 20,685 (35.4%) | 25,125 authors; the author, not a rater |
| `kcal` | int | 0 | 0–877, median 174 |
| `protein` / `carbohydrates` / `fat` | float | 0 | grams; medians 5.3 / 15.1 / 8.3 |
| `duration` | float | 18,094 (31.0%) | minutes; median 45, p99 510, max 42,635; 27 rows above 1,440 |
| `preperation_steps` | int | 0 | 1–27, median 3 (column name misspelt in the source) |
| `servings` | int | 0 | 1–832, median 8 |
| `ingredients` | int | 0 | count; always equals the list length |
| `avg_rating` | float | 11,687 (20.0%) | 1–5, median 4.43; skewed toward 4–5; **no rating counts** |
| `recipe_name` | str | 0 | 1,378 duplicate names |
| `recipe_directions` | str | 0 | steps separated by `<br>` |
| `recipe_category_name` | str | 0 | **a single constant value, "Recipes"** |
| `ingredients_list` | str | 0 | Python-list string of normalised ingredient names |

**Rating distribution** (rounded to 0.5):

| 1.0 | 1.5 | 2.0 | 2.5 | 3.0 | 3.5 | 4.0 | 4.5 | 5.0 | missing |
|---|---|---|---|---|---|---|---|---|---|
| 382 | 57 | 516 | 389 | 2,187 | 2,600 | 11,944 | 17,697 | 10,965 | 11,687 |

**Ingredients:**
- 3,322 distinct names; 9.0 per recipe on average (median 9); 195 appear in only one recipe.
- Top: salt (19,813), butter (17,124), white sugar (14,907), egg (14,891), flour (13,143), water (12,903), onion, garlic, ground pepper, olive oil.

**Name groups:** 1,295 groups of recipes that share a case-insensitive name, covering 2,681 recipes. These are used as relevance ground truth for "more like this".

**Nutrition units:** the values look like **per 100 g**: kcal max 877 (close to pure fat), fat max 99 g, and ws4 p5 describes nutrition "per 100 g".

## Conflicts

The prompt and the Requirements disagree in these places. The Requirements win.

1. **Users, histories, CF and RMSE (prompt) vs content and constraints only (proposal and data).** The prompt's Recommend and Compare pages pick a user and show their history. Here they become use-case pages with scenario presets, and Compare runs the same query (ingredients or seed recipe) under several algorithms.
2. **Category (proposal R3, R5) vs a constant column.** Categories are derived from the recipe name with transparent keyword rules (see Assumptions). Since D73 this happens only in the Phase 2 recommender; the data and the preview have no category.
3. **ws2 baselines (most-popular, item-kNN, MF) vs no interactions.** The baselines are random (seeded) and top-rated.
4. **Comments.** The prompt says comments explain *why*, and the global coding rule says no comments. These are compatible: there are no "what" comments, and rare "why" comments appear only for non-obvious business rules.

## Assumptions

Each one is also logged in `DECISIONS.md`.

- **A1 Portion:** meal nutrition = per-100 g value × portion grams / 100. The user sets the portion, default **300 g** (the ws4 p5 example).
- **A2 Missing duration:** treated as unknown. When a time limit is set, these recipes are excluded (strict) and the UI says how many were excluded. Durations above 1,440 min are treated as unknown.
- **A3 Missing rating:** shown as "unrated". Imputed with the global mean only for the hybrid's quality term.
- **A4 Derived categories:** keyword rules on the recipe name (`ml/src/recsys/data/categories.py`).
  - The category comes from the **last** dish keyword before "with / in / on / over" ("Pumpkin Bread Pudding" → Dessert; "Pork in Brown Sauce" → Main).
  - Ties go to the longer phrase ("Crab Cakes" → Main).
  - A side dish that names a main protein becomes Main ("Chicken and Rice").
  - Result over 58,424 recipes: Main 15,809 · Dessert 11,921 · Other 7,262 · Soup & Stew 3,872 · Salad 3,685 · Side 3,564 · Bread & Baking 3,161 · Appetizer & Snack 3,049 · Sauce & Condiment 2,900 · Drink 1,704 · Breakfast 1,497.
  - The weekly planner defaults to the meal categories Main, Soup & Stew and Salad, so it never plans a jam, a cocktail or an uncategorised dessert as a meal (D14). The user can add other categories.
- **A8 Excluded ingredients:** each excluded term matches ingredient names on whole words, plurals included. "peanut" excludes "peanut butter" and "dry roasted peanut"; "butter" excludes "peanut butter"; "nut" does not exclude "nutmeg" or "walnut".
- **A5 Pantry staples:** salt, water, ground pepper, salt and pepper and similar basics are ignored for UC2 coverage and left off shopping lists. The list is configurable.
- **A6 Group servings (UC4):** a recipe fits if `servings ≥ group size`. Otherwise it is shown with a "scale ×n" note.
- **A7 Evaluation ground truth:** (a) UC2: hide a recipe, query with 60% of its non-staple ingredients; the hidden recipe is the one relevant item. (b) UC3: recipes with the same name are relevant to each other, and names are excluded from the similarity features. (c) UC1/UC4: seeded constraint scenarios; constraint satisfaction must be 100%.

## Open questions

1. **Grading criteria.** No rubric was found in `Requirements/`. Does the professor expect a written report, slides or specific metrics? If there is a rubric, add it to `Requirements/` and this checklist will be updated.
2. **Nutrition units.** Is "per 100 g" right? The course slides imply it. If the course data card says "per serving", the portion setting (A1) becomes "servings eaten" instead.
3. **Hybrid weight.** The proposal says "a small weight". The default is w = 0.1, and the Evaluation page shows a sweep over w ∈ {0, 0.05, 0.1, 0.2, 0.3}. Is that acceptable?
4. **Group aggregation (UC4).** Least misery is the default, with average as a toggle. Is another strategy from the course expected?
5. **"Coverage" in UC2.** The proposal ranks recipes "by how much of the user's ingredient list is covered". That could mean the share of the user's ingredients a recipe uses, or the share of the recipe the user already has. The default is Dice, which balances both shares. Pure recipe-side coverage (`content_coverage`) and TF-IDF cosine (`content_tfidf`) are kept as variants and compared on the Evaluation page. Which reading did the proposal intend?
