# Role and goal

You are a senior data engineer working in this recipe recommender project. The data cleaning plan in `docs/DATA_CLEANING_PLAN.md` was approved and built on 2026-12-09 (decisions D60–D67). All data tools now run in Python from `data-cleaning/`, through `npm run data:clean`, `data:review`, `db:backup`, `db:import`, `data:rebuild` and `golden:diff`. The database in `data/app.db` was re-imported from the cleaned file, and the golden diff was approved.

**Goal:** finish the parts of the cleaning that are still open, so the dataset is fully clean and the work is safely committed.

Follow `CLAUDE.md`, the plan, and decisions D60–D67. Do not change scoring or recommendation logic in `web/src/lib/server/preview/`.

---

# What is still open

1. **Ingredient names that mean the same thing are not merged yet.** Only mechanical fixes were applied (encoding, punctuation, spacing and bad singular forms, rules I2–I5). The approved dictionary `data-cleaning/rules/ingredient-aliases.csv` has only 8 rows. All 350 rows in `data/review/ingredient-aliases.review.csv` have an empty `approved` column. As a result, `scallion`, `powdered sugar`, `garbanzo bean`, `prawn` and `half n half` are still separate ingredients in the database.
2. **The other review files have no answers:** `spelling.review.csv` (6,747 rows), `brands.review.csv` (1,022 rows) and `text.review.csv` (280 rows).
3. **Nothing is committed.** The whole cleaning work is uncommitted in git, including the new `data-cleaning/` folder, the deleted `web/scripts/db-import/` files and the updated golden snapshots. D66 says the snapshots must be updated in a commit of their own.
4. **Parts of the documents are out of date.** Sections 7 and 9 of `docs/DATA_CLEANING_PLAN.md` still describe the TypeScript import. `docs/CSV_TO_SQLITE_PLAN.md` still points to files in `web/scripts/db-import/`.

---

# Step 1: Commit what is already done (before any new change)

Make small commits in this order, so each one can be reviewed on its own:
1. The Python project in `data-cleaning/` and the removal of the TypeScript import.
2. The schema migration, the `package.json` scripts and the changes to `rules.ts` (including the `cilantro`/`coriander` fix).
3. The golden snapshots (`responses.json`, `preview-catalog.json`) and `docs/PARITY_DIFF_2026-12-09.md`, in a commit of their own.
4. The documents, the decision log and the Knowledge Map.

Check first that no cache or generated files are included (`.hypothesis/`, `.ruff_cache/`, `.venv/`, anything in `data/`). Run all tests, lint, typecheck and `npm run check:knowledge-map` before you commit, and show me the list of commits.

# Step 2: Prepare the ingredient review for me

I cannot review 350 rows one by one, so make it easy:
1. Group the rows in `ingredient-aliases.review.csv` into: **clear synonyms** (for example `scallion` → `green onion`, `prawn` → `shrimp`), **spelling variants** (for example `half n half` → `half and half`), **unsure**, and **should stay separate** (false friends or "related but different").
2. Fill in your recommendation for every row, with a one-line reason. Use the evidence: recipe counts, the kb groups, the false-friend list, and whether the two names are used together in one recipe.
3. Show me a short summary: how many rows are in each group, the 20 most-used rows in each group, and every row you marked "unsure". Then **stop and wait for my answers.**

Do the same for the brand list. For spelling, show only words used 5 times or more, plus your recommendation. Everything below that stays flagged and is not changed.

# Step 3: Apply, rebuild and diff (after my answers)

1. Apply my answers with `npm run data:review -- --apply`.
2. Run `npm run data:rebuild`. It must back up the database first, keep all `app_*` and `kb_*` tables unchanged, and keep every recipe ID and the 728 preview recipes.
3. Run `npm run golden:diff`. Show me the changes grouped by rule, and confirm there are no unexplained changes.
4. Check that `SYNONYM_GROUPS` in `rules.ts` still agrees with the dictionary (the existing consistency test), and that no false-friend pair was merged.
5. **Stop and wait for my approval of the diff.** Only then update the snapshots, in a commit of their own.

# Step 4: Finish the documents

- Rewrite sections 7 and 9 of `docs/DATA_CLEANING_PLAN.md` for the Python import, and update the status line and the vocabulary numbers (currently 3,322 raw names → 3,190 ingredients).
- Mark the `web/scripts/db-import/` paths in `docs/CSV_TO_SQLITE_PLAN.md` as historical.
- Add a decision to `docs/DECISIONS.md` (D68) for the review answers, and update the Knowledge Map as `CLAUDE.md` says.

---

# Definition of done

- All the work is committed in small commits, with the snapshots in commits of their own.
- Every row in the ingredient review file has an answer, and the approved synonyms are merged in the database.
- The golden diff has no unexplained changes and I have approved it.
- All tests, lint, typecheck and `check:knowledge-map` pass.
- The documents describe the project as it is now.

Start with Step 1 now.
