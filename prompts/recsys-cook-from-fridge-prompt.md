# Role and goal

You are a senior full-stack engineer, product designer and recommender-systems specialist working in this demo (Next.js, TypeScript, Tailwind, shadcn/ui, placeholder backend behind `RecommenderProvider`, Knowledge Map in `src/content/knowledge-map.ts`, course documents in `Requirements/knowledge/`).

**New focus:** **"Cook from your fridge"** becomes the **main feature** of the website. The user tells us which ingredients they have, and we recommend recipes they can cook now or almost now, each with a clear explanation. All other existing features stay and keep working, but they become secondary in navigation and on the homepage.

Scope: this is still **Phase 1**, meaning UI/UX plus the placeholder backend. The real ML comes in Phase 2. Follow the existing architecture, copy rules (plain language, all copy in `src/content/`), design tokens, accessibility and Knowledge Map conventions.

---

# Knowledge Map rule (applies to every step)

The Knowledge Map (`src/content/knowledge-map.ts`, shown on the Course map page) must always match the website. **Any time you add, change, rename, move or remove a feature** (a page, component, API endpoint, provider method or mock behaviour), update the Knowledge Map **in the same step**, before you move on:

1. **New feature:** add it with `id`, `name`, `kind`, route/file path and status (`done` / `placeholder` / `planned`), and map it to the concepts it demonstrates. Each mapping needs a relation (`implements` / `visualises` / `explains` / `evaluates`), a one-line note on *how* it demonstrates the concept, and the source (file + page).
2. **Changed feature:** check its existing mappings. Update the relations, notes, status and paths, add mappings for any newly covered concepts, and remove mappings that no longer hold.
3. **Removed or merged feature:** delete it from the map, or point it at the feature it merged into, so that no mapping is left orphaned.
4. **New concept needed:** add it only if it appears in `Requirements/knowledge/`, with its source. If you cannot find a source, ask me instead of inventing one.
5. Run `npm run check:knowledge-map` and fix every error. Regenerate `docs/knowledge-map.md`.
6. In your step report, include a short **"Knowledge Map changes"** list: features added, changed or removed, mappings added or removed, and the core-concept coverage before → after.

A step is **not finished** until its Knowledge Map changes are done and the check passes.

---

# Step 1: Check and plan (no code changes yet)

1. **Data check:** inspect the CSV files for what this feature needs: recipe names, ingredient lists (and their format: list, string or separate table), quantities, cooking time, cuisine/category, diet tags, ratings, images and steps.
   - Write down how ingredients must be normalised (case, plurals, synonyms such as "scallion" = "green onion", quantities and units removed).
   - If the data has no ingredient information, **stop and tell me** before going further.
2. **Knowledge check:** find which concepts in the course documents this feature should demonstrate. Likely candidates are content-based / knowledge-based recommendation, item feature representation (e.g. ingredient vectors, TF-IDF), similarity measures, cold start (a user with no history), constraint-based filtering, hybrid ranking and explanations. Use only what the documents actually contain, and cite file + page.
3. Write `docs/COOK_FROM_FRIDGE_PLAN.md` containing the user flow, wireframe-level layout, API contract additions, ranking logic for the placeholder, mapped concepts, and open questions. Include a **planned Knowledge Map changes** table listing each new or changed feature, the concepts it will map to, the relation and the source page, plus any existing features whose mappings will change (for example the homepage and navigation).
4. **Stop and show me the plan.** Wait for my approval.

---

# Step 2: The feature

**Positioning**
- The homepage leads with this feature: a short headline ("What's in your fridge? Find recipes you can cook right now."), the ingredient input front and centre, and a few example fridges ("Breakfast basics", "Leftover chicken", "Vegetarian staples") so that a first-time user can try it in one click.
- Navigation: **Cook from your fridge** is the first item. The other pages (Get recommendations, Compare methods, Explore, How well it works, How it works, Course map) follow unchanged.

**Input: "My fridge"**
- An ingredient search with autocomplete built from the normalised ingredient vocabulary in the dataset. Selected ingredients show as removable chips, and pasting a comma-separated list should work.
- Quick-add groups of common ingredients, plus an **"I always have"** pantry toggle for staples (salt, pepper, oil, water…) that don't count as missing.
- Optional filters: avoid ingredients or allergies, diet, maximum cooking time, cuisine/category, and **"Missing ingredients allowed: 0 / 1 / 2 / 3+"**.
- Remember the fridge between visits with `localStorage`, wrapped in try/catch, and provide a "Clear fridge" button.

**Results**
- Ranked recipe cards showing the image (or a placeholder), name, time, a **match bar ("You have 7 of 9 ingredients")**, the ingredients you have as ticked chips, the missing ingredients highlighted, and a one-line reason ("Uses your chicken, rice and garlic").
- Tabs or a segmented control: **"Cook now"** (nothing missing), **"Almost there"** (1–2 missing) and **"Shopping needed"**.
- Sorting by best match, fewest missing ingredients, quickest, or highest rated.
- A recipe detail drawer or page with the full ingredients (have / missing), steps if the data has them, a **"Missing items" list to copy**, and **similar recipes** (reusing the existing similar-items feature).
- An expandable **"How we picked these"** panel. In plain language with the course terms in tooltips, it shows the scoring factors and links to the matching concepts in the Course map.
- States: an empty fridge, no results (suggest removing a filter or allowing one more missing ingredient), loading skeletons and friendly errors.

**Placeholder backend**
- Add to the contract, for example `POST /api/fridge/recommendations` with `{ ingredients, pantryStaples, exclude, filters, maxMissing, count }`, returning ranked recipes together with `matched`, `missing`, `matchRatio`, `score` and `reasons`. Also add `GET /api/ingredients?search=` for autocomplete. Validate everything with Zod and add matching methods to `RecommenderProvider`.
- The `MockProvider` implementation is deterministic and **simple but sensible**: normalised ingredient overlap (e.g. the share of a recipe's ingredients the user has, adjusted for pantry staples and the number of missing items), hard filters for exclusions, diet and time, and a small tiebreak by rating or popularity. Keep the scoring weights in one config.
- Record the contract and the intended real-model behaviour in `docs/PHASE2_HANDOFF.md`. Phase 2 may replace this scoring with the course's method (for example TF-IDF/embedding similarity or a hybrid) without UI changes.

**Quality**
- Mobile-first: people will use this in the kitchen on a phone. Every flow must work at 390 px with one hand, with large tap targets and the input reachable at the top.
- WCAG 2.2 AA, keyboard navigation for the autocomplete and chips (ARIA combobox pattern), and dark/light mode.
- Tests:
  - unit tests for ingredient normalisation and the mock scoring (deterministic output, exclusions respected, pantry staples not counted as missing, `maxMissing` respected)
  - route-handler tests
  - one Playwright smoke test: add 3 ingredients → see results → open a recipe

---

# Step 3: Keep everything else consistent

- Do a final Knowledge Map review across the **whole site**, not only the new feature. Make sure every feature added or changed in this task (Cook from your fridge and its components, endpoints and provider methods, plus the homepage, navigation and any cross-links) is mapped correctly, and that no mapping points to something that no longer exists. Run `npm run check:knowledge-map`, regenerate `docs/knowledge-map.md`, and check the Course map page in the browser.
- Check that the other pages still work and that their links and navigation make sense with the new homepage. Where it helps, link between the features, for example from a recipe card to "See who else liked this" in Get recommendations.
- Update `README.md`, `docs/DEMO_SCRIPT.md` (open the demo with Cook from your fridge, using 2–3 example fridges that give good results) and `docs/KNOWLEDGE_ALIGNMENT.md`.

---

# How to work

Plan → my approval → contract, provider and normalisation → input UI → results UI → detail and similar recipes → homepage and navigation → final Knowledge Map review and docs. After each step, **update the Knowledge Map (see the rule above)**, run the app and check it in the browser (mobile + desktop, light + dark), then run lint, typecheck, tests and `check:knowledge-map` before you move on.

# Definition of done

- From the homepage, a new user can add ingredients and see sensible, explained recipe results within seconds, on a phone and on desktop.
- All other features still work, and all tests, lint, typecheck and `check:knowledge-map` pass.
- The Knowledge Map matches the website: every new or changed feature is mapped with sources, nothing is left orphaned, and the Course map page shows the updated coverage.
- The plan, handoff, demo script and generated `docs/knowledge-map.md` are updated.
- `CLAUDE.md` contains the Knowledge Map rule, so future tasks follow it automatically. Add the rule if it isn't already there.

Start with Step 1 now.
