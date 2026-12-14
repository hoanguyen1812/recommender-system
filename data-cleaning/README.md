# Recipe data tools (Python)

This folder holds every data tool of the project, in one Python program: it cleans `Requirements/all_recipe.csv`, imports the result into SQLite (`data/app.db`), and checks how the app's answers changed. Cleaning and import meet in one file you can open, `data/clean/recipes.clean.jsonl`. The CSV is never changed.

The full design, with every rule and the reasons, is in [`docs/DATA_CLEANING_PLAN.md`](../docs/DATA_CLEANING_PLAN.md).

## Run it

One command does everything: it cleans the CSV, backs up the database and imports the clean data.

### Before the first run

You need two tools, installed once:

| Tool | Check it | Install it |
|---|---|---|
| Node.js 22 or later | `node --version` | <https://nodejs.org> |
| uv (runs the Python code) | `uv --version` | `winget install astral-sh.uv` |

You do not install Python yourself: on the first run, `uv` downloads Python 3.12 and the exact package versions in `uv.lock`. Run `npm install` once in the repo root, as the main [README](../README.md) says.

### Where to run it

Open PowerShell (the Terminal panel in your editor, or a PowerShell window) and go to the **repo root**, the folder that holds `package.json`. The commands also work from `data-cleaning/`, because npm looks for `package.json` in the parent folders, but not from `web/`, which has its own `package.json` without them.

```powershell
cd D:\Projects\recommender-system
```

Use your own path if the repo is somewhere else.

### Run the pipeline

1. Stop the web app if it is running (`Ctrl+C` in the window that runs `npm run dev`). It holds the database open, and it only reads the new data after a restart.
2. Run the pipeline:

   ```powershell
   npm run data:rebuild
   ```

3. Start the web app again:

   ```powershell
   npm run dev
   ```

The run takes about 90 seconds: one minute to clean all 58,424 recipes and 30 seconds to import them. It prints one line per step, so you can follow it live:

```text
Step 1: reading and checking ...\Requirements\all_recipe.csv
Step 2: cleaning names, descriptions and directions
Step 3: giving every ingredient one name
Step 4: merging repeated ingredients inside each recipe
Step 5: marking duplicate recipes
Step 6: flagging doubtful values and building the clean recipes
  read 58424 rows; cleaned 58424, rejected 0
Step 7: writing the clean files, the report and the review lists
  review queue: 0 ingredient names, 280 text flags, 5914 spelling words, 3 brand phrases
Step 8: backing up data/app.db and importing the clean files
Imported 58424 cleaned recipes (cleaning 1.0.0)
Preview sample: 728 of 728 recipes found
```

If a row is rejected, the run stops before step 7 and lists each rejected row with its line number and the reason. Nothing is written and the database is not touched. Fix the row's cause, or run `npm run data:rebuild -- --allow-rejects` to go on without it.

You can run it as often as you like. Each run backs up `data/app.db` to `data/backups/` first and rebuilds only the `dataset_*` tables, so your saved plans and searches stay.

### Other commands

Three more commands are for later, after the first run. Run them from the repo root too:

| Command | When you use it |
|---|---|
| `npm run data:review` | To work through the review lists (see "The review loop") |
| `npm run golden:diff` | To check how the app's answers changed after a rebuild (see "Golden diff") |
| `npm run test:cleaning` | To run the tests |

| Output | What is in it |
|---|---|
| `data/clean/recipes.clean.jsonl` | One cleaned recipe per line, with the raw values kept next to the clean ones |
| `data/clean/ingredients.clean.json` | Every raw ingredient name, the canonical name it maps to, and the rule that did it |
| `data/clean/manifest.json` | SHA-256 of the CSV, the rule files and both outputs. The import refuses a file that does not match |
| `data/cleaning-report.json` | How many values each rule changed, with examples; vocabulary before and after; duplicates; flags |
| `data/review/*.csv` | Things a person should decide (see "The review loop") |
| `data/app.db` | The `dataset_*` tables, written in step 8 |
| `data/import-report.json` | Rows per table, the data profile and the fingerprints of the untouched `app_*` and `kb_*` tables |

## The whole pipeline in one file

[`src/recipe_cleaning/clean_and_import.py`](src/recipe_cleaning/clean_and_import.py) tells the whole story. Its first two functions are the eight steps, in order:

```python
def clean_and_import(allow_rejects: bool = False) -> int:
    source_path = source_csv_path()
    source = step_1_read_and_check_csv(source_path)
    result = clean_recipes(source, load_rules())
    print_result(result)
    if result.rejections and not allow_rejects:
        print(f"Stopped: fix the rejected rows or run again with {ALLOW_REJECTS}.", file=sys.stderr)
        return 1
    step_7_write_clean_files(result, source_path)
    step_8_back_up_and_import(source_path)
    return 0


def clean_recipes(source: SourceFile, rules: Rules) -> PipelineResult:
    recipes = step_2_clean_text(source, rules)
    names = step_3_one_name_per_ingredient(recipes, rules)
    kept = step_4_merge_repeated_ingredients(recipes, names, source.rejections)
    duplicates = step_5_mark_duplicate_recipes(kept)
    return step_6_flag_and_build_clean_recipes(source, rules, names, kept, duplicates)
```

Steps 2 to 6 sit in their own function, `clean_recipes`, because the tests and the review lists use them without writing files or touching the database. Each step is a short function further down the same file. The detailed rules live in the other files in `src/recipe_cleaning/`, one file per topic, and the rule lists in `rules/`.

```mermaid
flowchart LR
  csv[["all_recipe.csv"]] --> s1["1 Read and check"]
  s1 --> s2["2 Clean text"]
  s2 --> s3["3 One name per ingredient"]
  s3 --> s4["4 Merge repeats in a recipe"]
  s4 --> s5["5 Mark duplicates"]
  s5 --> s6["6 Flag and build"]
  s6 --> s7["7 Write files"]
  s7 --> s8[("8 Back up and import<br/>data/app.db")]
  rules[("rules/*.csv, *.txt")] --> s2
  rules --> s3
  rules --> s6
```

### The functions, step by step

| Step | Function | Takes → gives | What it does | Rules live in |
|---|---|---|---|---|
| 1 | `step_1_read_and_check_csv` | CSV path → `SourceFile` | Reads every row and checks it with Pydantic: numbers, ratings 1–5, the ingredient list. A bad row is set aside with its line number and the reason. | `parse.py`, `models.py` |
| 2 | `step_2_clean_text` | rows → `PreparedRecipe`s | Runs the text rules T1–T17 on names, descriptions and directions, and logs every change with the rule that made it. | `text_rules.py` |
| 3 | `step_3_one_name_per_ingredient` | recipes → `Resolution` | Gives every raw ingredient name one canonical name (I1–I11), for example `corn starch` → `cornstarch`. Stops if a rule would join false friends, such as cilantro and coriander. | `dictionary.py`, `ingredient_rules.py` |
| 4 | `step_4_merge_repeated_ingredients` | recipes + names → `KeptRecipes` | Renames each recipe's ingredients. When two entries of one recipe now share a name, keeps one row and remembers both raw entries. Sets aside a recipe left with no name or no ingredients. | `pipeline.py` |
| 5 | `step_5_mark_duplicate_recipes` | kept recipes → `DuplicateMarks` | Marks exact copies (D1), renamed copies (D2) and near copies (D3). Nothing is deleted. | `duplicates.py` |
| 6 | `step_6_flag_and_build_clean_recipes` | everything above → `PipelineResult` | Flags doubtful values (odd numbers, rare spellings), finds ingredient names a person should check, and builds each clean recipe. | `pipeline.py`, `spelling.py`, `candidates.py` |
| 7 | `step_7_write_clean_files` | result → files | Writes the clean files, their SHA-256 manifest, the cleaning report and the review lists. | `artefact.py`, `report.py`, `review.py` |
| 8 | `step_8_back_up_and_import` | clean files → `data/app.db` | Backs up the database, reads the clean files back, checks them and rebuilds the `dataset_*` tables in one transaction (see "Step 8 in detail"). | `importer.py`, `database.py` |

The small helpers at the bottom of the file each do one thing:

| Helper | What it does |
|---|---|
| `quality_flags` | Collects one recipe's flags: numbers out of range, text problems, rare spellings |
| `has_new_merges` | Tells whether a recipe had ingredients merged by a dictionary rule, not just blank or repeated entries |
| `ingredient_name_candidates` | Lists pairs of ingredient names that may be the same thing, for the review list |
| `print_result` | Prints how many rows were read, cleaned and rejected, with the first rejected rows |
| `display_path` | Shows a file path relative to the repo, for the report |

`__main__.py` is the command line: `rebuild` runs `clean_and_import`, and `review` and `golden-diff` run the two later tools.

### Main cleaning libraries

| Library | Step | Function | What it does in the cleaning |
|---|---|---|---|
| pydantic 2.14.4 | 1 | `RawRecipe` (`models.py`), `read_source` (`parse.py`) | Checks every row and turns text into numbers. A bad value, such as a negative calorie count or a rating outside 1–5, rejects the row with its line number. |
| inflect 7.6.0 | 3 | `singular_name` (`ingredient_rules.py`), used by `merge_plurals` | Turns plurals into singulars so they merge (`kiwis` → `kiwi`, rule I6). Words on the uncountable list (`molasses`, `hummus`) are skipped, because inflect would break them. |
| pyspellchecker 0.9.1 | 6 | `SpellingCheck.unknown_words`, `best_correction` (`spelling.py`), `CandidateFinder.similarity_suggestion` (`candidates.py`) | Finds words that are not in its English word list (food words, brands and ingredient names are added to the list first) and suggests a fix for rare ones (`cinamon` → `cinnamon`). It only flags; nothing changes until you approve it in the review list. `best_correction` picks the most common suggestion and breaks ties alphabetically, so the list is the same on every run; the library's own `correction` breaks ties in a random order. |
| rapidfuzz 3.14.7 | 6 | `CandidateFinder.from_similar_spelling` (`candidates.py`) | Finds ingredient names that differ by at most 2 typing edits (`parsely` / `parsley`) and sends them to review. |

All four are pinned in `pyproject.toml` and `uv.lock`.

## Step 8 in detail: import into SQLite

The import never trusts the files blindly. In order, it:

1. Backs up `data/app.db` to `data/backups/` with SQLite's own backup (`database_safety.py`).
2. Checks the SHA-256 fingerprints in `data/clean/manifest.json`: the CSV and the rule files must be the ones that were cleaned, and the cleaned files must not have been edited since (`clean_files.py`).
3. Reads every line back with the same pydantic models that wrote it. An unknown or missing field stops the import with its line number.
4. Derives the dish type from the name (`categories.py`, keywords in `reference/category-keywords.json`) and ranks the names for sorting with `pyuca`, which gives the same order as JavaScript's `localeCompare` in the app.
5. In one transaction (`database.py`): drops and recreates only the `dataset_*` tables, using the migrations in `web/drizzle/dataset/`, so the web app and the import share one schema. Then it inserts the rows.
6. Before it commits, it checks that there are no broken foreign keys, that every `app_*` and `kb_*` table is unchanged (row-by-row fingerprints), and that no saved plan or search points to a recipe that no longer exists. Any problem rolls everything back.

The 728 recipes the app shows are listed in `reference/preview-sample-ids.json`. The import stops if one of them is missing.

## Text rules, with real examples

| Rule | Before | After |
|---|---|---|
| T1 HTML entities | `Mac &amp; Cheese` | `Mac & Cheese` |
| T4 ® and ™ | `SPLENDA® Granulated` | `SPLENDA Granulated` |
| T5 wrapping quotes | `'Serve this hot.'` | `Serve this hot.` |
| T7 space before punctuation | `Add sugar , flour` | `Add sugar, flour` |
| T8 missing space | `paleo.There are` | `paleo. There are` |
| T9 spaced ellipsis | `holidays . . . Keep` | `holidays ... Keep` |
| T10 doubled small word | `into the the potato` | `into the potato` |

Safety checks (invariants) run after every rule. If a rule would change a number (N1) or a unit (N2), or a spacing rule would change a letter (N4), the change is thrown away and the value is flagged. Spelling and grammar are only **flagged**, never changed, except for words on the reviewed list `rules/misspellings.csv`.

## Ingredient names

The source names were made singular by a JavaScript library that broke some words: `molasses` became `molass`, `cookies` became `cooky`. So one ingredient can appear under several names.

| Rule | Example | Automatic? |
|---|---|---|
| I2 encoding leftovers | `jell-ou00ae mix` → `jell-o mix` | Yes |
| I3 punctuation | `confectioners sugar` → `confectioners' sugar` | Yes |
| I4 spacing | `corn starch` → `cornstarch` | Yes |
| I5 bad forms (`rules/bad-forms.csv`) | `molass` → `molasses` | Yes |
| I6 plurals | `pepperoncinis` → `pepperoncini` | Yes |
| I7 reviewed misspellings | `parsely` → `parsley` | Yes (approved list) |
| I8 preparation words | `shredded mozzarella cheese` → `mozzarella cheese` | Review |
| I9 synonyms | `scallion` → `green onion` | Review |

Two guards stop wrong merges:
- **False friends** (`rules/false-friends.csv`): `cilantro` is not `coriander`, `baking soda` is not `baking powder`, `dried X` is not `X`. If an approved row would join them, the run stops.
- **Listed together**: if two names appear in the same recipe (`sea salt` and `sea-salt` in 7 recipes), they are probably different there, so the merge goes to review.

The default is "keep separate". Result today, with the review answers of 2026-12-10 (D68): 3,322 raw names become 3,055 ingredients (3,190 before the answers).

## The review loop

```powershell
npm run data:review
```

This writes four lists to `data/review/`. Your answers are kept when the lists are rebuilt.

| File | You fill in |
|---|---|
| `ingredient-aliases.review.csv` | `approved` = `yes` or `no`; change `canonical_name` if needed |
| `spelling.review.csv` | `action` = `allow` (a real word) or `fix` plus a `correction` |
| `brands.review.csv` | `brand_spelling` (for example `Splenda`) or `not_a_brand` = `yes` |
| `text.review.csv` | Notes only |

Then copy your answers into the rule files and rebuild:

```powershell
npm run data:review -- --apply
```

```powershell
npm run data:rebuild
```

Rule files are committed, so every answer is visible in the git history.

## Tests

| File | What it proves |
|---|---|
| `test_text_rules.py` | Each text rule on a real example, the invariants, and text that must stay as it is |
| `test_ingredient_rules.py` | Keys, plurals, bad forms, the dictionary, merges inside a recipe |
| `test_false_friends.py` | No pair in `false-friends.csv` is ever merged |
| `test_idempotence.py` | Cleaning twice gives the same result as cleaning once (Hypothesis) |
| `test_rules_files.py` | The rule files are valid and agree with each other |
| `test_duplicates.py` | D1–D3 and the number flags |
| `test_parse.py` | Bad rows are listed with their line and reason |
| `test_spelling.py` | Spelling suggestions break ties alphabetically and are the same in every run, even with a different hash seed |
| `test_review.py` | Answers survive a rebuild and `--apply` turns them into merges |
| `test_artefact.py` | The output matches `tests/fixtures/`, which the import tests read |
| `test_clean_files.py` | The import refuses a missing manifest, another CSV, changed rules, a hand-edited file and unknown fields |
| `test_import.py` | Only `dataset_*` tables change, twice in a row; a failed import leaves the old data; an import that would orphan a saved plan is refused; the report and backup are written |
| `test_categories.py` | Dish types from recipe names |
| `test_golden_diff.py` | Each kind of change is traced to its rule or to a merge in the same answer, and an unrelated change stays unexplained |
| `test_dataset_changes.py` | Comparing two databases finds the recipes and names a new merge touched |

If you change a rule on purpose and `test_artefact.py` fails, look at the difference, then refresh the shared fixture:

```powershell
uv run --directory data-cleaning python tests/make_fixtures.py
```

## Golden diff

The web app has 559 recorded API answers and the 728 preview recipes (`web/src/test/golden/`). Cleaning changes some of them on purpose, so after a re-import you check that every change has a reason:

```powershell
$env:CAPTURE_GOLDEN = "1"; $env:GOLDEN_OUTPUT_FOLDER = "../data/parity/after"; npm test --prefix web -- src/test/golden/capture.test.ts; Remove-Item Env:CAPTURE_GOLDEN, Env:GOLDEN_OUTPUT_FOLDER
```

```powershell
npm run golden:diff -- --before-database data/backups/<the backup the import made>.db
```

`golden_diff.py` compares the two captures value by value. For each change it tries, in order: the ingredient dictionary (`non-fat milk` → `nonfat milk` is I4), the text rules (`Boursin®` → `Boursin` is T4), both together, and "follows from other changes" for counts in an answer that already has an explained change. With `--before-database` it also compares the `dataset_*` tables of the backup with the new database: a value "follows from the merges" only if its answer involves a recipe whose ingredients merged, or an ingredient name whose recipe count changed (a ranking that moved, a count, an entry pushed down a list). Those values are counted apart from the rules. Anything left is listed first in `data/parity-diff.md` as a possible bug. The recorded answers are replaced only after a person approves that report.
