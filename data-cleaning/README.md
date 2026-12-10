# Recipe data tools (Python)

This folder holds every data tool of the project, in one Python program: it cleans `Requirements/all_recipe.csv`, imports the result into SQLite (`data/app.db`), and checks how the app's answers changed. Cleaning and import meet in one file you can open, `data/clean/recipes.clean.jsonl`. The CSV is never changed.

The full design, with every rule and the reasons, is in [`docs/DATA_CLEANING_PLAN.md`](../docs/DATA_CLEANING_PLAN.md).

## Run it

From the repo root, in PowerShell:

```powershell
npm run data:rebuild
```

```powershell
npm run test:cleaning
```

`uv` downloads Python 3.12 and the pinned packages (`uv.lock`) on first use. `data:rebuild` cleans all 58,424 recipes (about one minute), backs up the database and imports (about 30 s). Each part also runs on its own:

| Command | Python | What it does |
|---|---|---|
| `npm run data:clean` | `python -m recipe_cleaning clean` | Clean the CSV into `data/clean/` |
| `npm run db:backup` | `python -m recipe_cleaning backup` | Copy `data/app.db` to `data/backups/` |
| `npm run db:import` | `python -m recipe_cleaning import` | Back up, then load `data/clean/` into the `dataset_*` tables |
| `npm run data:rebuild` | `python -m recipe_cleaning rebuild` | `clean`, then `import` |
| `npm run data:review` | `python -m recipe_cleaning review` | Rebuild the review lists (see "The review loop") |
| `npm run golden:diff` | `python -m recipe_cleaning golden-diff` | Explain how the app's answers changed (see "Golden diff") |

| Output | What is in it |
|---|---|
| `data/clean/recipes.clean.jsonl` | One cleaned recipe per line, with the raw values kept next to the clean ones |
| `data/clean/ingredients.clean.json` | Every raw ingredient name, the canonical name it maps to, and the rule that did it |
| `data/clean/manifest.json` | SHA-256 of the CSV, the rule files and both outputs. The import refuses a file that does not match |
| `data/cleaning-report.json` | How many values each rule changed, with examples; vocabulary before and after; duplicates; flags |
| `data/review/*.csv` | Things a person should decide (see "The review loop") |
| `data/app.db` | The `dataset_*` tables, written by `import` |
| `data/import-report.json` | Rows per table, the data profile and the fingerprints of the untouched `app_*` and `kb_*` tables |

## The pipeline in seven steps

```mermaid
flowchart LR
  csv[["all_recipe.csv"]] --> parse["1 Parse and validate<br/>parse.py, models.py"]
  parse --> text["2 Clean text<br/>text_rules.py"]
  text --> vocab["3 One name per ingredient<br/>dictionary.py, ingredient_rules.py"]
  vocab --> merge["4 Merge entries inside a recipe<br/>pipeline.py"]
  merge --> dupes["5 Find duplicate recipes<br/>duplicates.py"]
  dupes --> out["6 Write file, report, review lists<br/>artefact.py, report.py, review.py"]
  out --> db[("7 Import into SQLite<br/>importer.py, database.py")]
  rules[("rules/*.csv, *.txt")] --> text
  rules --> vocab
```

| Step | File | What it does |
|---|---|---|
| 1 | `parse.py`, `models.py` | Reads the CSV, checks every row with Pydantic (numbers, ratings 1–5, the ingredient list), and lists bad rows with their line number. |
| 2 | `text_rules.py` | Runs rules T1–T17 on names, descriptions and directions. Each rule is one small function in a table, so the report can say which rule changed what. |
| 3 | `dictionary.py`, `ingredient_rules.py`, `candidates.py` | Gives every raw ingredient name one canonical name (I1–I11) and lists the doubtful ones for review. |
| 4 | `pipeline.py` | When two entries of one recipe now have the same name, keeps one ingredient row and remembers both raw entries. |
| 5 | `duplicates.py` | Marks exact copies (D1), renamed copies (D2) and near copies (D3). Nothing is deleted. |
| 6 | `artefact.py`, `report.py`, `review.py` | Writes the outputs above. |
| 7 | `importer.py`, `database.py`, `clean_files.py`, `database_safety.py`, `categories.py` | Reads the files back and writes the database (see below). |

### Main cleaning libraries

| Library | Step | Function | What it does in the cleaning |
|---|---|---|---|
| pydantic 2.14.4 | 1 | `RawRecipe` (`models.py`), `read_source` (`parse.py`) | Checks every row and turns text into numbers. A bad value, such as a negative calorie count or a rating outside 1–5, rejects the row with its line number. |
| pyspellchecker 0.9.1 | 2, 3 | `SpellingCheck.unknown_words` (`spelling.py`), `CandidateFinder.similarity_suggestion` (`candidates.py`) | Finds words that are not in its English word list (food words, brands and ingredient names are added to the list first) and suggests a fix for rare ones (`cinamon` → `cinnamon`). It only flags; nothing changes until you approve it in the review list. |
| inflect 7.6.0 | 3 | `singular_name` (`ingredient_rules.py`), used by `merge_plurals` | Turns plurals into singulars so they merge (`kiwis` → `kiwi`, rule I6). Words on the uncountable list (`molasses`, `hummus`) are skipped, because inflect would break them. |
| rapidfuzz 3.14.7 | 3 | `CandidateFinder.from_similar_spelling` (`candidates.py`) | Finds ingredient names that differ by at most 2 typing edits (`parsely` / `parsley`) and sends them to review. |

All four are pinned in `pyproject.toml` and `uv.lock`.

`__main__.py` is the command line.

## Import into SQLite

`import` never trusts the files blindly. In order, it:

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

Then copy your answers into the rule files and clean again:

```powershell
npm run data:review -- --apply
```

```powershell
npm run data:clean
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
