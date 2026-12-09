# Role and goal

You are a senior data engineer working in this recipe recommender demo (Next.js App Router, TypeScript, Zod, Drizzle ORM + `better-sqlite3`, database in `data/app.db`). The dataset comes from one file, `Requirements/all_recipe.csv` (58,424 recipes). `npm run db:import` (`web/scripts/db-import/`) loads it into the `dataset_*` tables. The current cleaning in `cleaning.ts` only trims, lower-cases, decodes HTML entities and merges exact duplicate ingredients. The data is still not clean.

**Goal:** design and build a proper **cleaning pipeline that runs before the import**, then **re-import the dataset from scratch** into SQLite from the cleaned output.

**This prompt covers Step 1 only: the plan and the document. Do not write or change any code until I approve the document.**

**Strict scope:**
- The CSV file `Requirements/all_recipe.csv` is the source of truth. Never edit it. All cleaning happens in code, and every change can be traced back to the raw value.
- Rebuild **only** the `dataset_*` tables. Do not touch the `app_*` tables (user data) or the `kb_*` tables (knowledge base) unless the plan says so and I approve it.
- Do not change scoring or recommendation logic in `web/src/lib/server/preview/` (weights, rules, matching behaviour). Only the data it reads changes.
- Follow the existing architecture, the decision log (`docs/DECISIONS.md`, next number is D60) and the Knowledge Map rule in `CLAUDE.md`.

---

# Problems already seen in the data

Use these as a starting point. Profile the full file to find the rest, and give counts for each.

1. **Bad singular forms** made by naive de-pluralisation: `potatoe`, `tomatoe`, `chily`, `dried chily`, `green chily`, `diced tomatoes with green chily`.
2. **Plural/singular pairs** that are both present: `kiwi`/`kiwis`, `pepperoncini`/`pepperoncinis`.
3. **Punctuation and spelling variants** of one name: `confectioners sugar` / `confectioners' sugar`; hyphen and space variants (`semi sweet` / `semi-sweet`).
4. **Same meaning, different words (synonyms):** `green onion` / `scallion` / `spring onion`, `powdered sugar` / `icing sugar` / `confectioners' sugar`, and regional names. Watch for **false friends**: `cilantro` (the leaf) and `coriander seed` / `ground coriander` (the spice) are **not** the same ingredient, even though `kb_ingredient_groups` currently groups `cilantro` and `coriander` together.
5. **Descriptive and preparation words** inside ingredient names: `fresh`, `chopped`, `large`, `dried`, `ground`, percentages such as `85% lean ground beef`. Decide which change identity (`dried apricot` ≠ `apricot`, `ground beef` ≠ `beef`) and which are only preparation (`chopped`).
6. **Duplicate ingredients inside one recipe** (15,464 entries in 9,643 recipes, e.g. `'water', 'water'`). Today they are silently merged.
7. **Text quality in names, descriptions and directions:** wrapping quotes, encoding leftovers (`u00ae`, `u2122`, `u00e9`), spelling mistakes, doubled words, broken spacing around punctuation, inconsistent capitalisation, trademark shouting (`COOL WHIP`), and empty or one-word steps.
8. **Numeric and structural problems:** missing durations (18,094) and ratings (11,687), durations over 24 h (27), servings up to 832, 0-kcal recipes, 1,287 recipe names used by more than one recipe, and the misspelt source column `preperation_steps`.

---

# Step 1: Analyse and plan (no code yet)

1. **Profile the full CSV again.** Use a throw-away script outside `web/src` and don't commit it. Cover every column: nulls, outliers, encoding problems, duplicates (exact and near-duplicate recipes: same name plus same ingredients, or near-identical URLs) and the full ingredient vocabulary with its frequencies.
2. **Read the current pipeline and its consumers:** `web/scripts/db-import/*`, `web/src/lib/server/data/*` (repositories, `knowledge-base.ts`, `integrity.test.ts`), the `kb_*` tables and how `ingredient-matching.ts` uses synonyms, and the golden parity tests in `web/src/test/golden/`.
3. **Write `docs/DATA_CLEANING_PLAN.md`** with the sections below, then **stop and show me a short summary**.

## Required sections in `docs/DATA_CLEANING_PLAN.md`

**1. Summary.** What is wrong, what the pipeline will do, and what will change for users (in plain words).

**2. Data profile.** A table per issue category: count, share of rows, 3–5 real examples (raw → proposed clean value).

**3. Pipeline architecture.** A Mermaid diagram of: raw CSV → parse → clean text → normalise ingredients → resolve synonyms → deduplicate → validate (Zod) → cleaned artefact → import into SQLite. For each stage give the input, the output, the module or file, and whether it is automatic or needs human review. Say where the cleaned intermediate file lives (for example `data/clean/recipes.clean.jsonl`), and confirm that it is deterministic, idempotent and works on Windows.

**4. Text cleaning rules.** Every rule as a numbered row: field, rule, example before/after, and whether it can change meaning. Order matters, so state the order.

**5. Grammar and spelling checks.**
- Which tool to use. It must work **offline** and in CI, for example `nspell`/Hunspell dictionaries or `retext` plugins; network APIs such as LanguageTool's public server are not allowed. Compare 2–3 options briefly and recommend one.
- A **food-domain allow-list** so real cooking words (`roux`, `gochujang`, `chiffonade`, brand names) are not "corrected".
- Strict split: **auto-fix** only for safe, mechanical fixes (spacing, doubled words, encoding, known misspellings from a reviewed list). Everything else is **flagged, not changed**, and goes into a review file. Recipe directions must never be reworded. Quantities, temperatures and times must never change.
- What gets reported per field, and the expected size of the review queue.

**6. Ingredient normalisation and duplicate meanings.** This is the core of the work.
- Proposed rules for singular/plural (using a tested library such as `pluralize` plus an exceptions list, not suffix chopping), punctuation, and descriptive words. Give the full list of words to strip and words to keep.
- A **canonical ingredient dictionary**: `raw name → canonical name`, with a `match_type` (exact, plural, spelling, synonym, modifier) and a `confidence`. Show how candidate pairs are found (string similarity, shared head noun, the existing `kb_ingredient_groups`) and which pairs are accepted automatically and which go to a human review CSV (for example `data/review/ingredient-aliases.review.csv`, with an `approved` column I can fill in).
- A rule for **false friends** and for "related but different" pairs (`cilantro` vs `coriander seed`, `baking soda` vs `baking powder`, `dried X` vs `X`) so they are never merged.
- **One source of truth for synonyms.** Explain how this dictionary relates to `kb_ingredient_groups` and the matching in `ingredient-matching.ts`, so synonyms are not applied twice or disagree. Propose whether the kb synonym groups move into the dataset dictionary or stay separate.
- Within one recipe: when two raw entries become the same canonical ingredient, merge them and count it. Keep the raw entries for traceability.
- The expected vocabulary size before and after (currently 3,322 distinct names).

**7. Recipe-level duplicates.** How exact and near-duplicate recipes are detected, and what happens to them (keep all, mark them, or drop them). Original recipe IDs must never change, because URLs and saved user data depend on them.

**8. Schema changes.** New or changed tables and columns: for example `dataset_ingredient_aliases`, `canonical_ingredient_id`, `raw_name` kept next to the clean name, `quality_flags` per recipe, and a `cleaning_version` in `dataset_import_runs`. Include a Mermaid ER diagram and the Drizzle migration plan.

**9. Re-import from scratch.**
- Back up `data/app.db` first. Then drop and rebuild all `dataset_*` tables, run the pipeline, import, and run the integrity checks.
- Prove that the `app_*` and `kb_*` tables survive unchanged, including foreign keys from user data to recipe IDs.
- All 728 recipes in `dataset_preview_sample` must still exist.
- New scripts, for example `npm run data:clean`, `npm run data:review`, and `npm run db:import` reading the cleaned artefact, plus one command that does everything.

**10. Reports.** Write a new report, `data/cleaning-report.json`. It lists how many values each rule changed, with examples; every rejected row with its row number and reason (never drop data silently); the vocabulary size before and after; and the size of the review queue. Extend `data/import-report.json` to match.

**11. Impact on results and parity.** Cleaning **will** change some outputs (fridge matches, autocomplete, stats), so the old "identical output" parity no longer holds. Propose how to handle this:
- Before changing anything, capture fresh golden snapshots from the current build.
- After cleaning, produce a **diff report** (which responses changed, and why, linked to a cleaning rule).
- I approve the diff, and only then the snapshots are updated. Never update snapshots just to make the tests pass.
- Scoring code stays unchanged.

**12. Testing.** Unit tests for every cleaning rule (table-driven, including the false-friend cases above), property tests (cleaning is idempotent: `clean(clean(x)) == clean(x)`), integrity tests (row counts, no orphans, every alias points to an existing canonical ingredient), and a re-import test that shows user data survives.

**13. Risks and open questions.** Things I need to decide, for example: drop near-duplicate recipes or only flag them, how aggressive spelling auto-fix should be, and whether to change the scope of the 728-recipe preview sample.

**14. Work plan.** Ordered steps with a rough size estimate, and the decisions to add to `docs/DECISIONS.md` (D60 onwards).

---

# How to work

- Use real numbers from the profile, not guesses. Every example in the document must be a real value from the CSV.
- Keep the document readable for a student: short sentences, tables for rules, and a diagram for the flow.
- When you finish, reply with: a 5-line summary, the top 10 synonym or duplicate-meaning groups you found, the open questions from section 13, and the size of the human review queue.

# Definition of done for Step 1

- The document `docs/DATA_CLEANING_PLAN.md` exists, with all 14 sections filled in from the real data.
- No source code, schema, database or CSV has been changed.
- You have stopped and are waiting for my approval before Step 2 (build the pipeline) and Step 3 (re-import and parity diff).

Start with Step 1 now.
