# Data cleaning plan

**Status: done.** Approved on 2026-12-09 with the recommended answers to Q1–Q14 (D60–D66). The same day, at your request, every data tool became Python (D67): cleaning, backup, import and the golden diff live in `data-cleaning/`, and the TypeScript import in `web/scripts/db-import/` is retired; §3, §8, §9 and §12 describe the Python import. On 2026-12-10 the ingredient, brand and spelling reviews were answered and applied (D68): 356 ingredient answers, 156 brand spellings, 863 capitalised phrases that are not brands, 835 allowed words and 6 misspelling fixes. `data/app.db` was backed up and re-imported: 58,424 recipes, 3,322 raw ingredient names → 3,055 ingredients (3,190 before the review answers), 526,922 raw entries kept, 0 rejected, all 728 preview recipes present, all 10 `app_*`/`kb_*` tables unchanged. Golden diff (§11): after the first re-import 114 answers and 85 preview recipes changed (292 values), every one explained by a rule, approved on 2026-12-09 (`docs/PARITY_DIFF_2026-12-09.md`). After the review answers 130 answers and 100 preview recipes changed (6,265 values): 3,855 follow from the merges (a recipe whose ingredients merged moves in a ranking, a merged name's recipe count changes), every other one is explained by a rule, 0 unexplained; approved on 2026-12-10 (`docs/PARITY_DIFF_2026-12-10.md`). Both times `responses.json` and `preview-catalog.json` were replaced from the approved capture, in a commit of their own. Q4: `coriander` left the kb cilantro group and `fresh coriander` joined it; its own diff is empty because no recorded case or preview recipe uses bare coriander. Still open: 280 text flags, 3 brand phrases and the spelling words used fewer than 5 times stay in `data/review/` for later. Other differences from the text below: `dictionarySha256` is the fingerprint of the whole `rules/` folder; T9 also collapses longer runs of spaced dots so it is idempotent; `review --apply` also takes answers for spelling and brand spellings; the kb–dictionary test checks that every kb term the dictionary knows maps inside its own group.

Every number and example in this document comes from a full profile of `Requirements/all_recipe.csv` (58,424 rows, SHA-256 `1fe3cd68…2f39`), made on 2026-12-09 with throw-away scripts outside the repository. Where a number is an estimate for a step that is not built yet, it says so and says how it was estimated.

---

## 1. Summary

**What is wrong.** The recipe file is mostly well-formed: every row parses, every recipe has a URL, ingredients and directions, and the counts in the `ingredients` and `preperation_steps` columns always match the lists. The problems are in the *meaning* of the text:

- **Ingredient names were singularised by a tool that got it wrong.** `molasses` became `molass` (605 recipe uses), `cookies` became `cooky` (279), `chilies` became `chily` (203), `couscous` became `couscou` (140). These outputs match the `pluralize` 8.0.0 library exactly (§6.1), so the source was made with it.
- **One ingredient has many names.** `green onion` / `scallion` / `spring onion`; `confectioners' sugar` / `powdered sugar` / `icing sugar` / `confectioners sugar`; `sea salt` / `sea-salt`; `cornstarch` / `corn starch`. 46 groups differ only by punctuation and 69 only by spacing.
- **Some different ingredients are grouped together today.** The knowledge base puts `coriander` in the `cilantro` group. In this data, bare `coriander` is the ground spice (used with cumin and cardamom in all 10 recipes), while `fresh coriander` (8 recipes) is the leaf.
- **Text has small mechanical faults.** Trademark symbols in 4,194 recipes, doubled words such as "the the" in 206, a space before punctuation in 384, and a dash lost as " ? " in 46.
- **Some recipes are copies.** 348 groups (701 recipes) have the same name, ingredients and directions, but 322 of those groups have different ratings or nutrition, so they are separate pages.

**What the pipeline will do.** A new Python program in `data-cleaning/`, run with `npm run data:clean`, reads the CSV and writes a cleaned file `data/clean/recipes.clean.jsonl`. It fixes only what is safe and mechanical, maps every raw ingredient name to a canonical ingredient through a reviewed dictionary, never merges two names unless a rule or a human said so, flags everything else for review, and keeps every raw value next to its clean value. `npm run db:import`, part of the same Python program, then backs up the database, reads only the cleaned files and rebuilds the `dataset_*` tables. User data (`app_*`) and the knowledge base (`kb_*`) are not touched. Python is used for the cleaning because each rule becomes a short, readable function that is easy to explain in class (§3.1).

**What changes for users.**
- Ingredient names in recipes and in autocomplete look right (`molasses`, not `molass`).
- Typing one name finds recipes that use another name for the same thing, because the data itself now uses one name.
- Some fridge results, autocomplete lists and counts change. Every change is listed in a diff report and linked to the rule that caused it (§11). Scoring code does not change.
- Recipe IDs and URLs stay the same, so saved searches and meal plans keep working.

---

## 2. Data profile

### 2.1 Columns

| Column | Empty | Range or values | Notes |
|---|---:|---|---|
| index (`""`) | 0 | 1 – 256,385, all distinct | This is the recipe ID. Never changes. |
| `recipe_id` (URL) | 0 | all `http://allrecipes.com/recipe/<slug>/detail.aspx` | All distinct, also case-insensitive |
| `recipe_description` | 0 | — | All 58,424 wrapped in single quotes |
| `cook_id` | 20,685 (35.4%) | 25,125 distinct authors | Missing is not an error |
| `kcal` | 0 | 0 – 877 (median 174) | Per 100 g: the top values are oils (877 *Far East Spiced Olive Oil*) |
| `protein`, `carbohydrates`, `fat` | 0 | 0 – 46.6, 0 – 270.5, 0 – 99.1 | Per 100 g |
| `duration` (minutes) | 18,094 (31.0%) | 2 – 42,635 (median 45) | 27 rows over 24 h |
| `preperation_steps` | 0 | 1 – 27 | Misspelt column name; always equals the number of `<br>` steps |
| `servings` | 0 | 1 – 832 (median 8) | 141 rows over 100 |
| `ingredients` | 0 | 1 – 35 | Always equals the list length |
| `avg_rating` | 11,687 (20.0%) | 1 – 5 | 16,298 whole numbers, 30,439 fractions |
| `recipe_name` | 0 | 3 – 115 characters | 1,287 names used by more than one recipe |
| `recipe_directions` | 0 | 190,968 steps | Steps separated by `<br>`, always ends with `<br>` |
| `recipe_category_name` | 0 | `Recipes` for all 58,424 rows | No information; the category is derived from the name today |
| `ingredients_list` | 0 | 526,922 entries, 3,322 distinct names | Python list literal; names are already lower-case and stripped |

### 2.2 Ingredient names

| Issue | Count | Share | Real examples (raw → proposed clean) |
|---|---:|---:|---|
| Bad singular forms made by `pluralize` | 44 names, 1,409 recipe uses | 1.3% of names | `molass` (530) → `molasses`; `chocolate sandwich cooky` (80) → `chocolate sandwich cookie`; `green chily` (138) → `green chile`; `couscou` (109) → `couscous`; `peach schnapp` (32) → `peach schnapps`; `masa hari` (30) → `masa harina`; `potatoe` (16) → `potato` |
| Plural and singular both present | 2 pairs | — | `kiwis` (40) → `kiwi` (42); `pepperoncinis` (1) → `pepperoncini` (22) |
| Punctuation and hyphen variants | 46 groups, 94 names | — | `confectioners sugar` (4) → `confectioners' sugar` (2,521); `sea-salt` (109) → `sea salt` (631); `extra-virgin olive oil` (57) → `extra virgin olive oil` (539); `bakers white chocolate` (6) → `baker's white chocolate` (20) |
| Spacing variants (joined or split) | 69 groups | — | `corn starch` (17) → `cornstarch` (1,859); `semi sweet chocolate chip` (321) → `semisweet chocolate chip` (1,231); `breadcrumb` (12) → `bread crumb` (576); `pinenut` (4) → `pine nut` (320) |
| Same meaning, different words | see §6, top groups below | — | `scallion` (137), `spring onion` (13) → `green onion` (3,253); `powdered sugar` (306), `icing sugar` (16) → `confectioners' sugar`; `garbanzo bean` (344) → `chickpea` (104); `prawn` (27) → `shrimp` (1,068); `aubergine` (7) → `eggplant` (336) |
| Misspellings, rare | 8 names, 25 uses | — | `parsely` (2), `parlsey` (1) → `parsley`; `chedder` (2) → `cheddar cheese`; `buter` (3) → `butter`; `cummin` (5) → `cumin`; `calamata olive` (5) → `kalamata olive`; `haas avocado` (5) → `hass avocado`; `ground tumeric` (2) → `ground turmeric` |
| Misspellings or informal spellings, common | 4 names, 837 uses | — | `half n half` (464) → `half and half` (37); `barbeque sauce` (349) → `barbecue sauce` (164); `process american cheese` (18) → `processed american cheese` (362); `soya sauce` (6) → `soy sauce`. Here the wrong spelling is sometimes the most used one, so "keep the most used" is not enough: these go through review. |
| Encoding leftover | 1 name, 63 recipes | — | `jell-ou00ae mix` → `jell-o mix`. This is the only `uXXXX` leftover in the whole file. |
| Broken or unclear names (parse leftovers) | 8 names, 28 uses | — | `cheese)` (2), `chees` (6, in lychee recipes), `bailey'` (3, in walleye recipes), `ange` (2, in tangelo recipes), `alo drink` (10), `basel` (2), `parley` (2), `marg` (1). These go to review; we do not guess. |
| Descriptive words inside names | `ground` 70 names (28,349 uses), `fresh` 48 (11,276), `dried` 57 (8,511), `whole` 36, `dry` 14, `shredded` 16, `cooked` 39, `canned` 38 | — | `fresh parsley` (2,222) vs `parsley` (374) vs `dried parsley` (790); `shredded mozzarella cheese` (1,204) vs `mozzarella cheese` (222) |
| Percentages | 4 names, 13 uses | — | `85% lean ground beef` (7), `90% lean ground beef` (2), `93% lean ground turkey meat` (3), `0% fat greek yogurt` (1) |
| Two ingredients in one name | 16 names with "and" or "&", 5,014 uses | — | `salt and pepper` (4,719), `peas and carrot` (41), `tomato & basil sauce` (40), `m&m` (83, a brand, not two things) |
| Duplicate entries inside one recipe | 15,464 entries in 9,643 recipes | 2.9% of entries, 16.5% of recipes | `water, water` (recipe 3, *1-2-3 Cherry Poke Cake*); `white sugar` repeated in 1,771 recipes, `butter` in 1,642, `water` in 1,086. 645 recipes list the same name three times or more (recipe 1044 lists `salt and pepper` three times). |
| Rare names | 198 names used once, 804 used ≤ 5 times | 24% of names | Rare names are where most spelling errors are |

### 2.3 Text in names, descriptions and directions

| Issue | Name | Description | Directions | Real examples (raw → proposed clean) |
|---|---:|---:|---:|---|
| Wrapping quotes | 1 | 58,424 (100%) | 0 | `'Nuts and Berries'` → `Nuts and Berries` (recipe 161212). Names with a quote only at one edge (133, e.g. `'Angry' Italian Bean Spread`) stay. |
| Trademark symbols ® ™ | 1,480 (2.5%) | 1,770 (3.0%) | 1,827 (3.1%) | `5-Minute Microwave Nutella® Cake` → `5-Minute Microwave Nutella Cake`; `SPLENDA® Granulated Sweetener` → `SPLENDA Granulated Sweetener`. 4,194 recipes in total. |
| `uXXXX` escape leftovers, mojibake, HTML entities | 0 | 0 | 0 | None in these fields; the existing entity decoder stays as a guard |
| Doubled word | 149 | 180 | 220 | Mistakes: `Stir in the the ground almonds` (recipe 2811), `beat until until batter is smooth` (4311). Real names: `Bahamian Mahi Mahi`, `Banana Banana Bread`, `Absolutely Sinful Chocolate Chocolate Chip Cookies` |
| — of which a doubled small word (the, and, to, until …) | 206 recipes | | | auto-fixed |
| — of which a doubled content word not on the allow-list | 171 recipes, 112 distinct | | | `very very` (17), `great great` (7), `chicken chicken` (5): flagged only |
| Space before punctuation | — | 162 | 226 | `vanilla , butter and baking mix` → `vanilla, butter and baking mix` (3361); `Heat oven to 325 .` → `Heat oven to 325.` (8027). 384 recipes in total. |
| Missing space after punctuation | — | 20 | 34 | `heat.Cook the chicken` → `heat. Cook the chicken` (50600); `cheese,and bread` → `cheese, and bread` (27847) |
| Lost dash shown as " ? " | — | 46 recipes (both fields) | | `NOT sweetened coconut ? it's unsweetened` (532): flagged with a suggested `—` |
| Spaced ellipsis `. . .` | — | 76 recipes | | `find something to dip them in . . .` → `…in...` |
| ALL CAPS words (≥ 3 letters) | 733 (1.3%) | 1,669 (2.9%) | 2,362 (4.0%) | Brands: `COOL WHIP` (117), `SPLENDA` (787), `RICE KRISPIES` (198), `EAGLE BRAND` (134). Emphasis or settings that must stay: `NOT` (93), `HIGH` (439), `LOW` (124), `COLD` oven. 972 distinct phrases. |
| Very short descriptions | — | 390 with ≤ 3 words | — | `'.'` (recipe 2649, *Almond Mocha Ice Coffee*) → empty and flagged; `'Good rolled cookies.'` stays |
| One-word steps | — | — | 4 | `Enjoy.`, `Enjoy!`, `Chill.`, `test`. No empty steps (0). 276 steps of 2–3 words are real (`Preheat broiler.`). |
| Test record | 1 | 1 | 1 | Recipe 234747 *Test*: description `'test'`, directions `test`. Kept and flagged. |
| Capitalisation of names | 2 all lower-case, 2 all upper-case | | | `7 and 7`, `BLT`, `USMC SOS`: left as they are |
| Roman numeral versions | 3,963 names | | | `Albondigas Soup I`, `II`, `III`: part of the title, kept |
| Numbers and temperatures in directions | | | 25,843 recipes mention degrees | Must never change (§4, invariant N1) |

### 2.4 Numbers and structure

| Issue | Count | Share | Real examples | Proposed handling |
|---|---:|---:|---|---|
| Missing duration | 18,094 | 31.0% | — | Keep null |
| Duration over 24 h | 27 | 0.05% | *Focaccia Alla Genovese* 42,635 min (29.6 days); *Chef Filip's Sourbread* 14,445; *Eggless Fruitcake* 9,598 | Keep raw, treat as unknown (as today), flag `duration_over_24h` |
| Missing rating | 11,687 | 20.0% | — | Keep null |
| Servings over 100 | 141 | 0.24% | *Jamaican Jerk Dry Rub* 832; *Dry Ranch Mix* 300; *School Cafeteria Peanut Butter Cookies* 300 | Keep, flag `servings_over_100` |
| 0 kcal | 14 (11 with all macros 0) | 0.02% | *Ice for Cocktails*, *Chia Gel*, *Homemade Herb Salt*, *Chocolate Lovers Fondue* | Keep, flag `zero_kcal` (fondue is wrong, ice is right) |
| Missing author | 20,685 | 35.4% | — | Keep null |
| One source category for all rows | 58,424 | 100% | `Recipes` | Keep the derived category as today |
| Misspelt column `preperation_steps` | 1 column | — | — | Read by its real name; the cleaned file calls it `preparationSteps` (already so in SQLite) |

### 2.5 Recipe duplicates

| Level | Groups | Recipes | Real example |
|---|---:|---:|---|
| Same name (exact text) | 1,287 names | 2,665 | *Easy Chicken Enchiladas* × 5 — different recipes |
| Same name, ignoring case | 1,295 names | — | — |
| Same name + same ingredient set | 425 | 858 | 2732 / 2737 *Almond Rhubarb Coffee Cake* |
| Same name + ingredients + directions (exact copy) | 348 | 701 | 7644 / 8006 *Apricot and Peach Fried Pies* (ratings 4.3 and 4.5) |
| — of which numbers differ (rating, kcal, servings or duration) | 322 of 348 | — | 7719 rated 5.0 / 197259 not rated, both *Apricot Cheese Loaf* |
| Same ingredients + directions, different name | 381 (33 more than above) | 767 | 358 *5-Layer Mexican Dip* / 203194 *Scrumptious 5-Layer Mexican Dip*; 15215 *Baked Pineapple I* / 15227 *Baked Pineapple* |
| URL slug differs only by `-2` or a roman numeral | 1,935 | 4,829 | `albondigas-soup-ii` / `albondigas-soup-iii` — mostly different recipes, so not used as a signal on its own |
| Exact copies inside the 728-recipe preview sample | 3 recipes (7719, 49149, 76902); 1 group has 2 members in the sample | — | — |

---

## 3. Pipeline architecture

```mermaid
flowchart LR
  A["Requirements/all_recipe.csv<br/>(never edited)"] --> B["1 Parse<br/>csv + ast.literal_eval + pydantic"]
  B --> C["2 Clean text<br/>name, description, directions"]
  C --> D["3 Normalise ingredients<br/>spelling, bad forms, plurals, modifiers"]
  D --> E["4 Resolve synonyms<br/>reviewed dictionary + guards"]
  E --> F["5 Deduplicate<br/>inside recipes, then mark copied recipes"]
  F --> G["6 Validate<br/>pydantic clean-recipe model + invariants"]
  G --> H["data/clean/recipes.clean.jsonl<br/>+ ingredients.clean.json"]
  H --> I["7 Import<br/>backup, pydantic check, npm run db:import"]
  I --> J[("data/app.db<br/>dataset_* only")]
  D -. candidates .-> R["data/review/*.review.csv"]
  E -. candidates .-> R
  C -. flags .-> R
  R -. approved rows .-> K["data-cleaning/rules/<br/>(committed)"]
  K --> D
  K --> E
  G --> L["data/cleaning-report.json"]
```

All seven modules are Python files in `data-cleaning/src/recipe_cleaning/`. (Update 2026-12-16, D75: the file names in this plan are the original ones; the code is now nine files named after the steps, listed in `data-cleaning/README.md`.)

| Stage | Input | Output | Module (new unless noted) | Automatic or review |
|---|---|---|---|---|
| 1 Parse | CSV file | Typed raw rows, rejections with line numbers | `parse.py`, `models.py` (pydantic `RawRecipe`) | Automatic |
| 2 Clean text | Raw name, description, directions | Clean text, per-field change log, flags | `text_rules.py` (one function per T-rule), `spelling.py` | Auto for rules marked "auto" in §4; flags go to `text.review.csv` |
| 3 Normalise ingredients | Raw ingredient names | Normalised name per raw entry + rule id | `ingredient_rules.py` (one function per I-rule) | Auto for spelling, bad-form and plural rules; modifier merges need review |
| 4 Resolve synonyms | Normalised names | Canonical ingredient per raw entry, `match_type`, `confidence` | `dictionary.py`, `candidates.py` | Only dictionary rows with `approved = yes` or a rule confidence ≥ 0.9 merge; everything else stays separate and is listed in `ingredient-aliases.review.csv` |
| 5 Deduplicate | Recipes with canonical ingredients | Merged ingredient lists with source positions; duplicate-recipe groups | `duplicates.py` | Automatic (marks only, never drops) |
| 6 Validate | Clean recipes | Same, or rejections | `models.py` (pydantic `CleanRecipe`), the invariants N1–N4 in `text_rules.py`, then `artefact.py`, `report.py` and `review.py` write the files | Automatic; a rejected row is reported, never dropped silently |
| 7 Import | Cleaned files and their manifest | `dataset_*` tables, `data/import-report.json` | `importer.py`, `clean_files.py` (reads the files back with the same pydantic models), `database.py`, `database_safety.py`, `categories.py` | Automatic |

**Where the files live.**

| File | In git? | Content |
|---|---|---|
| `data/clean/recipes.clean.jsonl` | No (`data/` is ignored) | One recipe per line, sorted by ID, every clean field next to its raw field |
| `data/clean/ingredients.clean.json` | No | Canonical ingredients and every alias with `match_type`, `confidence`, rule id |
| `data/clean/manifest.json` | No | SHA-256 of the CSV, of the `rules/` folder and of both cleaned files; the import checks them |
| `data/cleaning-report.json` | No | §10 |
| `data/review/ingredient-aliases.review.csv`, `data/review/text.review.csv`, `data/review/spelling.review.csv`, `data/review/brands.review.csv` | No | Candidates with empty answer columns for you to fill in |
| `data-cleaning/rules/*.csv`, `*.txt` | **Yes** | Approved aliases, bad-form repairs, misspellings, false friends, keep and strip words, uncountable words, food allow-list, brand list |

**Properties.**
- **Deterministic.** Input is the CSV plus the committed dictionary. Recipes are written in ID order, keys in a fixed order, ties broken alphabetically. The cleaned file has no timestamps; only the report does. The report stores the SHA-256 of the CSV, of the dictionary and of the cleaned file.
- **Idempotent.** Running `data:clean` twice gives byte-identical files. Every text and ingredient rule satisfies `clean(clean(x)) = clean(x)` (tested, §12).
- **Windows.** Python 3.12 through `uv`, which installs the exact versions in `uv.lock`; paths built with `pathlib`; files written as UTF-8 without BOM and with `\n` line endings (`newline="\n"`); no shell commands, no native build (every package has a Windows wheel), no network at run time.

### 3.1 Python for the data, TypeScript for the app

- **Python cleans and imports the data.** Python reads almost like plain English, so each rule is a short function you can show in class. It also reads the source ingredient column natively: that column is a Python list literal, and the standard `ast.literal_eval` parses it. Measured on the full file: `ast.literal_eval` gives exactly the same list as the TypeScript parser that the old import used (`python-literals.ts`, now removed) for all 58,424 rows (58,424 identical, 0 different, 0 errors).
- **The web app owns the schema.** The Drizzle schema (`web/src/lib/server/data/schema.ts`) and its migrations stay with the web app, which reads the tables with Drizzle. The Python import creates the tables by running the migration SQL files in `web/drizzle/dataset/`, so the schema is defined once (D67).
- **The contract** is the cleaned files and their manifest in `data/clean/`. Each recipe line has a `schemaVersion`. pydantic checks a line when the pipeline writes it and again when the import reads it back; the import refuses files made from another CSV or other rules, files edited by hand, and fields it does not know. A shared fixture file tests both directions (§12).

---

## 4. Text cleaning rules

Rules run in this order, per field. "Can change meaning" means a human could disagree with the result; those rules only flag.

| # | Field | Rule | Before → after (real) | Auto? | Can change meaning? |
|---|---|---|---|---|---|
| T1 | all | Decode HTML entities (existing `unescapeHtml`) | none found today; guard only | Auto | No |
| T2 | all | Unicode NFC; non-breaking space → space | — | Auto | No |
| T3 | all | Replace literal `uXXXX` escape leftovers with the character | `jell-ou00ae mix` → `jell-o® mix`, then T4 | Auto | No |
| T4 | all | Remove ®, ™ and © | `7-Up® Biscuits` → `7-Up Biscuits` | Auto | No |
| T5 | name, description | Strip quotes that wrap the whole value (existing for descriptions) | `'Nuts and Berries'` → `Nuts and Berries` | Auto | No |
| T6 | all | Trim; collapse runs of spaces | (no runs found today) | Auto | No |
| T7 | description, directions | Remove a space before `, . ; : !` (not before `?`, not inside `. . .`) | `in a large bowl , combine` → `in a large bowl, combine` | Auto | No |
| T8 | description, directions | Add a space after `, . ; ! ?` between two letters (`a,b`, `a.B`) | `medium-high heat.Cook` → `medium-high heat. Cook` | Auto | No |
| T9 | description, directions | `. . .` → `...` | `dip them in . . .` → `dip them in ...` | Auto | No |
| T10 | all | Remove a doubled small word (the, a, an, and, or, to, of, in, on, at, into, over, with, until, for, from, is, it, be, then) | `beat until until batter is smooth` → `beat until batter is smooth` | Auto | No |
| T11 | all | Doubled content word not on the allow-list (`mahi mahi`, `yum yum`, `peri peri`, `walla walla`, `chocolate chocolate`, …) | `very very` | Flag only | Yes |
| T12 | description, directions | ` ? ` between two words (a lost dash) | `NOT sweetened coconut ? it's unsweetened` | Flag with suggestion `—` | Yes |
| T13 | description, directions | ALL CAPS phrase that is on the approved brand list → brand spelling | `1/3 cup COOL WHIP` → `1/3 cup Cool Whip` (only after the brand list is approved) | Auto after approval; other caps are flagged | No for brands; emphasis like `NOT`, `HIGH`, `COLD` is never changed |
| T14 | all | Spelling: word not in the `pyspellchecker` English word list nor the food allow-list | `zinfindel`, `parlsey` | Flag only, unless on the reviewed misspelling list | Yes |
| T15 | directions | Split on `<br>`, trim steps, drop empty steps (existing) | 0 empty steps today | Auto | No |
| T16 | directions | Step of one word, or a recipe whose name and steps are `test` | `Enjoy.`; recipe 234747 | Flag only | — |
| T17 | description | Description with no letters | `'.'` → empty, flagged | Auto | No |

**Invariants checked on every change (a change that breaks one is undone and flagged):**
- **N1** The sequence of numbers in the text (`350`, `1/2`, `1-1/2`, `175`) is identical before and after.
- **N2** Units and temperature words (`degrees`, `F`, `C`, `cup`, `minutes`) are not added or removed.
- **N3** Steps are never reordered, merged or reworded; the number of non-empty steps stays the same.
- **N4** `T5`–`T10` remove or add only spaces, quotes, symbols or one repeated word.

---

## 5. Grammar and spelling checks

### 5.1 Tool

| Option | Offline and CI | What it gives | Cost | Verdict |
|---|---|---|---|---|
| `pyspellchecker` 0.9.1 | Yes; pure Python, word list inside the package | `unknown(words)`, `correction(word)`, and `word_frequency.load_words()` to add our allow-list | Small; no native build; three lines of code to use | **Recommended** |
| `spylls` + a LibreOffice `en_US` Hunspell dictionary | Yes; pure-Python Hunspell | Real Hunspell rules for prefixes and suffixes | Slow; the dictionary files must be downloaded and committed separately | Good alternative if the word list turns out too loose |
| `pyhunspell` / `cyhunspell` | Yes | Fast Hunspell through C bindings | Needs a C compiler or a matching wheel; often fails to install on Windows | Not recommended |

Network services (LanguageTool's public server, cloud APIs) are not allowed and not needed. The package version is pinned in `uv.lock`, so results are repeatable.

**Tried on real words.** `pyspellchecker` 0.9.1 knows `roux`, `julienne`, `tahini`, `scallion`, `cilantro`, `streaked` and `crossways`, and flags the real typos `parlsey` and `zinfindel`. It also flags the real cooking words `gochujang`, `chiffonade`, `sottocenere`, `pastina`, `masa`, `harina`, `lacinato`, `pepita`, `grissini` and `sriracha`; these go on the allow-list. It accepts `barbeque`, so the common misspellings in §2.2 are handled by the reviewed list (I7), not by the speller.

### 5.2 Food-domain allow-list

`data-cleaning/rules/food-words.txt`, built in three parts:
1. Every token of every canonical ingredient name (1,543 distinct tokens in today's raw names; repaired forms replace the bad ones).
2. Cooking words the speller lacks, found by the first run and approved: `roux`, `gochujang`, `chiffonade`, `sottocenere`, `pastina`, `masa`, `harina`, `nopales`, `lacinato`, `pepita`, `grissini`, …
3. Brand names from the caps review (`SPLENDA`, `KELLOGG'S`, `VELVEETA`, `BACARDI`, `NUTELLA`, …).

A word on the allow-list is never flagged and never changed.

### 5.3 Auto-fix versus flag

- **Auto-fix:** T1–T10, T15, T17, and words on `rules/misspellings.csv` (a reviewed list, empty at first).
- **Flag only:** everything else, including all spelling suggestions. Flags go to `data/review/spelling.review.csv` (one row per distinct word, with count, fields and three example recipe IDs) and `data/review/text.review.csv` (one row per flagged value).
- **Never:** reword directions, change a number, quantity, temperature or time (invariant N1), or "correct" a word on the allow-list.

### 5.4 What is reported, and the expected queue

Per field (name, description, directions): values changed per rule, words flagged, distinct flagged words, recipes with at least one flag.

| Review file | Rows | How the number was found |
|---|---:|---|
| `text.review.csv` | about 223 | 171 doubled content words + 46 lost dashes + 4 one-word steps + 1 test record + 1 empty description (measured) |
| Brand caps list | 972 distinct phrases | Measured. Optional: until approved, caps are left as they are. Sorted by count, so the first rows matter most (`SPLENDA` 787, `RICE KRISPIES` 198, `COOL WHIP` 117). |
| `spelling.review.csv` | at most 11,759 distinct words | Measured upper bound: words that appear ≤ 2 times in all text. Most are real words (`streaked`, `crossways`); The speller plus the allow-list will remove most of them. The exact number is known after the first run. Optional: unreviewed words are only flagged. |

---

## 6. Ingredient normalisation and duplicate meanings

### 6.1 A finding that shapes the rules

The prompt suggests a tested library such as `pluralize`. The profile shows that the source names were **made by** that JavaScript library, `pluralize` 8.0.0. Running its `singular()` on real plurals gives exactly the bad forms in the CSV:

| Plural | `pluralize.singular` | In the CSV |
|---|---|---|
| chilies | chily | `green chily` (138) |
| molasses | molass | `molass` (530) |
| cookies | cooky | `vanilla wafer cooky` (78) |
| schnapps, calvados, nopales | schnapp, calvado, nopale | `peach schnapp` (32), `calvado` (3), `nopale` (5) |
| brussels, veggies, brownies, pastis | brussel, veggy, browny, pasti | `brussel sprout`, `mixed veggy`, `mix of browny`, `pasti` (which is really *pastina*) |

So the names are already singular, the original plurals are lost, and no library can repair them. The pipeline uses the Python library `inflect` 7.6.0 instead. Tried on real words, it gets some of these right and still breaks others:

| Right | Still wrong |
|---|---|
| `chilies` → `chili`, `cookies` → `cookie`, `brownies` → `brownie`, `veggies` → `veggie`, `kiwis` → `kiwi`, `potatoes` → `potato`, `leaves` → `leaf`, `anchovies` → `anchovy` | `molasses` → `molass`, `couscous` → `couscou`, `hummus` → `hummu`, `asparagus` → `asparagu`, `schnapps` → `schnapp`, `calvados` → `calvado`, `nopales` → `nopale`, `cassis` → `cassi`, `pastis` → `pasti`, `grits` → `grit` |

The plan is:
- **Repair** with an explicit, reviewed table (`rules/bad-forms.csv`, §6.3, 44 names).
- **Detect** plural pairs with `inflect` *plus* `rules/uncountable.txt`, a list of words that are already singular (molasses, couscous, hummus, asparagus, schnapps, calvados, nopales, cassis, pastis, grits, brussels, swiss, bass, watercress, manis). The list is checked before `inflect`. A test fails if the plural step ever returns a form from the bad-form table.
- No suffix chopping (the existing `singularWord` in `lib/ingredients/normalise.ts` stays for user input only and is not used by the pipeline).

### 6.2 Rule order

| # | Rule | Example (real) | match_type | Confidence | Auto? |
|---|---|---|---|---|---|
| I1 | Lower-case, trim, collapse spaces (existing) | — | exact | 1.0 | Auto |
| I2 | Encoding leftovers and ®™ (T3, T4) | `jell-ou00ae mix` → `jell-o mix` | spelling | 1.0 | Auto |
| I3 | Punctuation variants: group by "no apostrophes, hyphen = space"; keep the most used spelling (ties: alphabetical) | `sea-salt` → `sea salt`; `confectioners sugar` → `confectioners' sugar` | spelling | 0.98 | Auto (46 groups) |
| I4 | Spacing variants: group by "no spaces, hyphens, apostrophes"; keep the most used spelling | `corn starch` → `cornstarch`; `semi sweet chocolate chip` → `semisweet chocolate chip` | spelling | 0.95 | Auto unless the pair is on the false-friend list (69 groups) |
| I5 | Bad-form repair table (§6.3) | `molass` → `molasses`; `masa hari` → `masa harina` | plural | 0.95 | Auto (approved with this document) |
| I6 | Plural pairs (`inflect` + `uncountable.txt`) | `kiwis` → `kiwi` | plural | 0.95 | Auto |
| I7 | Reviewed misspellings: the 8 rare ones in §2.2 | `parsely` → `parsley`; `calamata olive` → `kalamata olive` | spelling | 0.9 | Auto (approved with this document). The 4 common ones (`half n half`, `barbeque sauce`, …) go to review |
| I8 | Strip preparation words (§6.4) | `shredded mozzarella cheese` → `mozzarella cheese` | modifier | 0.7 | Review |
| I9 | Synonym dictionary (§6.5) | `scallion` → `green onion` | synonym | from the dictionary | Approved rows only |
| I10 | False-friend guard (§6.6) | `coriander` ≠ `cilantro` | — | — | Always on; blocks I4, I8, I9 |
| I11 | Co-occurrence guard: if two names that would merge appear together in the same recipe, the merge needs review | `black pepper` + `ground pepper` together in 32 recipes | — | — | Always on |
| I12 | Anything else | `pepper` (914) | exact | 1.0 | Stays its own ingredient |

**Default is "keep separate".** A name merges only through I3–I7 or an approved dictionary row. A review that is not done yet never blocks the import; it only means fewer merges.

### 6.3 Bad-form repair table (approved with this document)

| Raw (recipe uses) | Clean |
|---|---|
| `molass` (530), `dark molass` (47), `unsulfured molass` (18), `pomegranate molass` (10) | `molasses`, `dark molasses`, `unsulfured molasses`, `pomegranate molasses` |
| `couscou` (109), `dry couscou` (11), `whole wheat couscou` (9), `whole-wheat couscou` (4), +2 | `couscous`, … (the `couscous` token everywhere) |
| `green chily` (138), `chily` (29), `diced tomatoes with green chily` (20), `red chily` (8), `chipotle chily` (5), `dried chily` (3) | `green chile`, `chile`, `diced tomatoes with green chile`, `red chile`, `chipotle chile`, `dried chile` |
| 12 names with `cooky` (279), e.g. `chocolate sandwich cooky` (80), `vanilla wafer cooky` (78), `gingersnap cooky` (31), `oreo cooky` (16) | `… cookie` |
| `peach schnapp` (32), `schnapp` (26) | `peach schnapps`, `schnapps` |
| `masa hari` (30), `semoli` (11), `fari` (3), `pasti` (2) | `masa harina`, `semolina`, `farina`, `pastina` (checked against each recipe's directions) |
| `grit` (25), `quick cooking grit` (22) | `grits`, `quick cooking grits` |
| `potatoe` (16), `tomatoe` (3), `nopale` (5), `calvado` (3) | `potato`, `tomato`, `nopales`, `calvados` |
| `brussel sprout`, `bread loave`, `mixed veggy`, `mix of browny` (1 each) | `brussels sprout`, `bread loaf`, `mixed vegetable`, `brownie mix` |

Total: 44 names, 1,409 recipe uses.

### 6.4 Descriptive words

| Words | Treatment | Why | Real example |
|---|---|---|---|
| **Strip** (preparation only): `chopped`, `diced`, `minced`, `sliced`, `grated`, `shredded`, `cubed`, `peeled`, `halved`, `softened`, `melted`, `beaten`, `thinly sliced`, `finely chopped` | Removed, as a *review* merge (I8) | How you cut it is not what it is | `shredded mozzarella cheese` (1,204) → `mozzarella cheese`; `diced ham` (177) → `ham`; `peeled tomato` (9) → `tomato` |
| Exceptions to strip (product names) | Kept whole | The word names a product | `shredded coconut`, `shredded wheat cereal`, `diced tomato` / `canned diced tomato`, `crushed red pepper` (→ `red pepper flake`), `sliced almond`, `crushed pineapple` |
| **Keep** (changes identity): `dried`, `dry`, `ground`, `powder`, `seed`, `leaf`, `smoked`, `sweetened`, `unsweetened`, `light`, `dark`, `low fat`, `reduced fat`, `fat free`, `nonfat`, `lean`, `extra lean`, `instant`, `quick cooking`, `whole`, `baby`, `raw`, `roasted`, `toasted`, `canned`, `frozen`, `cooked`, `boneless`, `skinless`, `salted`, `unsalted`, `seasoned`, `plain`, `granulated`, `powdered`, `coarse`, `cracked`, `imitation`, `refrigerated`, `sharp`, `mild`, `miniature`, colours | Kept | `dried apricot` (143) ≠ `apricot` (92); `ground beef` ≠ `beef`; `garlic powder` (3,088) ≠ `garlic` (11,180); `unsalted butter` ≠ `salted butter` | — |
| **`fresh`** | Kept for herbs and spices that are also sold dried (`basil`, `parsley`, `dill`, `mint`, `chive`, `rosemary`, `sage`, `thyme`, `oregano`, `ginger`, `cilantro`); stripped as a review merge for produce (`fresh mushroom` → `mushroom`, `fresh pea` → `pea`) | In US recipes bare `basil` or `ginger` often means dried or ground: `basil` + `fresh basil` appear together in 8 recipes, `ginger` + `fresh ginger` in 2. The matcher already treats `fresh X` as `X` for fridge input, so the data does not need to. | — |
| Size: `large`, `extra large`, `jumbo`, `small` | Kept, except reviewed rows (`extra large egg` → `egg`, `jumbo shrimp` → `shrimp`) | `miniature marshmallow` and `jumbo pasta shell` are different products | — |
| Percentages | Review: `85% lean ground beef`, `90% lean ground beef` → `lean ground beef`; `93% lean ground turkey meat` → `lean ground turkey`; `0% fat greek yogurt` → `nonfat greek yogurt` | The number is a fat level, like `lean` | 4 names, 13 uses |
| Unknown first words | Kept separate (no merge) | 1,016 names are "<word> X" where X is also a name and the word is on neither list (`deli`, `candied`, `pickled`, `vegan`, `serrano`, …). Safe default; listed in the report, not in the review queue. | — |

### 6.5 Canonical ingredient dictionary

`rules/ingredient-aliases.csv` (committed), one row per raw name that maps to something other than itself:

| Column | Meaning |
|---|---|
| `raw_name` | Name after I1–I2 |
| `canonical_name` | The ingredient it means |
| `match_type` | `exact`, `plural`, `spelling`, `synonym`, `modifier` |
| `confidence` | 0–1 (rule default, or the reviewer's) |
| `rule` | Rule id (`I3`, `I5`, …) or `review` |
| `evidence` | Similarity, shared head noun, kb group, co-occurrence count |
| `approved` | `yes`, `no` or empty |
| `note` | Reviewer's note |

**How candidates are found** (all counts measured on the current data):

| Source | Candidates |
|---|---:|
| Punctuation and spacing keys (I3, I4) | 46 + 69 groups (auto) |
| `inflect` singular key (I6) | 2 pairs (auto) |
| String similarity (Damerau-Levenshtein ≤ 2, names ≥ 5 letters, after I1–I7) | 274 pairs |
| Shared head noun with a strip word (I8) | 57 pairs |
| Existing `kb_ingredient_groups` synonym groups (19 groups, 57 terms) and a seed list of regional names (US/UK/AU) | about 45 alias names present in the data |
| Broken or unclear names (§2.2) | 8 names |

**Auto-accepted:** I3–I7 rows (confidence ≥ 0.9, from a rule or a list approved in this document) that pass the false-friend and co-occurrence guards.
**To review:** everything else, in `data/review/ingredient-aliases.review.csv`, with a pre-filled `suggestion` (`merge` or `keep_separate`) and an empty `approved` column. Most similarity pairs are pre-marked `keep_separate`, because the guard sees different head words (`butter` ~ `bitter`, `tomato` ~ `potato`, `mustard` ~ `custard`). True variants found this way: `soy sauce` ~ `soya sauce`, `ground turmeric` ~ `ground tumeric`, `half n half` ~ `half and half`, `barbeque sauce` ~ `barbecue sauce`, `process american cheese` ~ `processed american cheese`.

**Top 10 groups of names that mean the same thing** (counts are recipes):

| # | Canonical | Other names in the data | Recipes renamed |
|---|---|---|---:|
| 1 | `molasses` | `molass` (530); also `dark molass` (47), `unsulfured molass` (18), `pomegranate molass` (10) → `… molasses` | 605 |
| 2 | `half and half` (37) | `half n half` (464) | 464 |
| 3 | `semisweet chocolate chip` (1,231) | `semi sweet chocolate chip` (321); same pattern: `semisweet chocolate` (257) ← `semi sweet chocolate` (75), `semi-sweet chocolate` (36) | 432 |
| 4 | `chickpea` (104) | `garbanzo bean` (344), `chick pea` (7), `garbanzo` (2) | 353 |
| 5 | `barbecue sauce` (164) | `barbeque sauce` (349) | 349 |
| 6 | `confectioners' sugar` (2,521) | `powdered sugar` (306), `icing sugar` (16), `confectioners sugar` (4) | 326 |
| 7 | `red pepper flake` (1,425) | `crushed red pepper` (218), `chili flake` (21), `red chili flake` (3) | 242 |
| 8 | `green onion` (3,253) | `scallion` (137), `spring onion` (13) | 150 |
| 9 | `green chile` (193) | `green chily` (138); review: `green chile pepper` (385) | 138 (+385) |
| 10 | `sea salt` (631) | `sea-salt` (109) | 109 |

Also found, smaller: `shrimp` ← `prawn` (27); `cornstarch` ← `corn starch` (17); `eggplant` ← `aubergine` (7); `zucchini` ← `courgette` (1); `arugula` ← `rocket` (2); `ketchup` ← `catsup` (4), `tomato ketchup` (20); `kiwi` ← `kiwis` (40), `kiwi fruit` (28), `kiwifruit` (12); `bread crumb` ← `breadcrumb` (12); `extra virgin olive oil` ← `extra-virgin olive oil` (57); `long-grain rice` ← `long grain rice` (184); `lemon zest` ← `lemon peel` (162), `lemon rind` (21) (review).

### 6.6 False friends and "related but different"

These pairs are written to `rules/false-friends.csv`. The guard (I10) refuses any merge between them, from any rule, and a test checks every pair.

| Pair (recipes) | Why they differ |
|---|---|
| `cilantro` (550), `fresh cilantro` (1,582), `fresh coriander` (8) ≠ `coriander` (10), `ground coriander` (398), `coriander seed` (66), `ground coriander seed` (37) | Leaf versus seed spice. In all 10 recipes bare `coriander` is used with cumin and other dry spices. `fresh coriander` **is** cilantro (synonym). |
| `baking soda` (4,265) ≠ `baking powder` (4,585) | Different leaveners |
| `chili powder` (1,617) ≠ `chile powder` (69) | Spice blend versus ground chiles (similarity 1) |
| `garlic` ≠ `garlic powder`, `garlic salt`, `granulated garlic`; `onion` ≠ `onion powder`; `ginger` ≠ `ground ginger` (1,380) | Fresh versus dried or seasoned product |
| `dried X` ≠ `X` for any X | `dried apricot` (143) ≠ `apricot` (92), `dried cranberry` (367) ≠ `cranberry` |
| `basil` ≠ `fresh basil`, `ginger` ≠ `fresh ginger` (data only) | Bare name is often dried; both appear in the same recipe |
| `cornstarch` ≠ `corn flour` (22) ≠ `cornmeal` (357) | US corn flour is ground corn; UK cornflour is cornstarch |
| `sweet potato` (633) ≠ `yam` (59) | Different plants, even though US shops mix the names (open question Q8) |
| `unsalted butter` ≠ `salted butter`; `butter` ≠ `bitter` | Similarity only |
| `tomato` ≠ `potato`; `mustard` ≠ `custard`; `mustard powder` ≠ `custard powder`; `pasta` ≠ `pastina`; `broccoli` ≠ `broccolini`; `shallot` ≠ `scallion`, `scallop`; `chive` ≠ `chile` | Similarity only |
| `mustard` (648) ≠ `dry mustard` (399) ≠ `mustard seed` (170) | Prepared condiment, powder, seed |
| `evaporated milk` (901) ≠ `sweetened condensed milk` (680) ≠ `milk` | Different products |
| `lima bean` (62) vs `butter bean` (38) | Often the same, but listed together in 7 recipes → review, not auto |

### 6.7 One source of truth for synonyms

Today there are two layers:
1. **Data names** in `dataset_ingredients` (3,322 raw names before the cleaning; 3,055 canonical names now, with every raw name kept in `dataset_ingredient_aliases`).
2. **`SYNONYM_GROUPS` and `INGREDIENT_FAMILIES`** in `web/src/lib/ingredients/rules.ts`, copied into `kb_ingredient_groups` at server start (D58). `ingredient-matching.ts` applies them at run time to both user input and data names (`canonicalCatalogName`, plus its own "fresh X → X" step).

**Proposal.**
- The **dataset dictionary** (`data-cleaning/rules/`) becomes the only place that says which *data* names mean the same thing. After the import, the data uses canonical names, so most kb synonyms become no-ops on data (`scallion` no longer occurs in recipes).
- `SYNONYM_GROUPS` stays the place for what **users type** (`aubergine`, `capsicum`, `courgette`), so `ingredient-matching.ts` keeps working unchanged. Families stay in the kb; families are "covers", not "same".
- A new consistency test makes the two agree: every kb synonym term, mapped through the dataset dictionary, must land on the same canonical as its group head; and no kb group may join two names on the false-friend list. Applying both layers is then safe: the second is idempotent on canonical data.
- The current kb group `cilantro | coriander | …` fails that test. Fixing it means moving `coriander` out of the group in `rules.ts` and adding `fresh coriander`. That changes matching data (not scoring code), so it needs your approval (Q4).
- Later (Phase 2), `SYNONYM_GROUPS` can be generated from the dictionary so there is one file. Not now, because it touches `preview/` behaviour.

### 6.8 Merges inside one recipe

When two raw entries of a recipe get the same canonical ingredient, they become one ingredient row (as today), and every raw entry is kept in a new table `dataset_recipe_ingredient_sources` with its original position, raw name and the rule that merged it. The count is reported per rule.

| | Today | After (estimate) |
|---|---:|---:|
| Merged entries | 15,464 (exact repeats) | 15,464 + about 196 new |
| Recipes with a merge | 9,643 | + about 195 |

The extra merges were measured with a prototype of rules I3–I9 (§6.9). Real examples: recipe 301 `lima bean` + `butter bean`; recipe 546 `cayenne pepper` + `ground cayenne pepper`; recipe 2246 `all purpose flour` + `flour`. The guard I11 sends pairs like these to review first.

### 6.9 Vocabulary before and after

| | Distinct names |
|---|---:|
| Today | 3,322 |
| After automatic rules only (I1–I7) | about 3,180 |
| After automatic rules and the likely approved reviews | about 3,090 – 3,130 |

How estimated: a prototype of I1–I7 gave 3,182 names. A prototype of I1–I9 with a seed synonym list gave 3,089 names, remapping 273 names that are used 21,783 times; keeping `fresh` herbs separate (§6.4) adds back about 25–40.

**Measured.** The first re-import (2026-12-09, automatic rules and the rows approved with this plan) gave **3,190** ingredients. After the review answers (2026-12-10, D68) there are **3,055**: 3,022 names map to themselves, 202 are spelling variants, 45 plurals, 26 modifier merges and 27 synonyms (`data/cleaning-report.json`, `vocabulary`).

---

## 7. Recipe-level duplicates

| Level | Detection | Groups / recipes today | Action |
|---|---|---|---|
| D1 Exact copy | Same name (case-insensitive, after text cleaning) + same canonical ingredient set + same directions | 348 / 701 | Mark: `duplicate_group_id`, `duplicate_of` = lowest ID in the group, flag `duplicate_exact` |
| D2 Renamed copy | Same canonical ingredients + same directions, different name | 33 / 66 (381 − 348 groups) | Mark, flag `duplicate_renamed` |
| D3 Near copy | Same name + same ingredient set, different directions | 77 (425 − 348) | Flag `near_duplicate` only |
| D4 Same name only | Same name | 1,287 names / 2,665 | Nothing: different recipes |
| URL slug suffix | `-2`, `-ii` | 1,935 / 4,829 | Not a signal; reported only |

**Rules.**
- **IDs never change** and **no recipe is dropped**. `app_*` tables hold recipe IDs without a foreign key (saved searches, opened recipes, meal-plan items, interaction log), and URLs are built from IDs.
- Numbers are never merged. In 322 of 348 exact groups the copies have different ratings, nutrition, servings or duration.
- Groups are found after ingredient cleaning, so D1/D2 can grow slightly (two copies that differed only by `scallion`/`green onion` now match). The report gives before and after counts.
- What the app does with marked copies (hide them from lists, show "also published as") is a Phase 2 product decision. This plan only stores the marks.
- The preview sample keeps all 728 recipes. 3 of them are in D1 groups (7719, 49149, 76902); one group has two sample members. Nothing changes for them except the marks.

**Measured** (cleaning report of 2026-12-10, after the review answers): D1 349 groups (354 copies marked), D2 36 groups (36 copies marked), D3 82 groups (167 recipes flagged). As expected, the merges joined one more pair: 211368 and 211373 (*Slow Cooker Stuffing*) now have the same ingredients and became an exact copy.

---

## 8. Schema changes

```mermaid
erDiagram
  dataset_recipes ||--o{ dataset_recipe_ingredients : has
  dataset_recipes ||--o{ dataset_recipe_ingredient_sources : "raw entries"
  dataset_recipes ||--o{ dataset_recipe_directions : has
  dataset_recipes ||--o{ dataset_recipe_quality_flags : flagged
  dataset_recipes |o--o{ dataset_recipes : "duplicate_of"
  dataset_ingredients ||--o{ dataset_recipe_ingredients : "canonical"
  dataset_ingredients ||--o{ dataset_ingredient_aliases : "known as"
  dataset_ingredient_aliases ||--o{ dataset_recipe_ingredient_sources : "raw name"
  dataset_recipes ||--o| dataset_preview_sample : "in sample"

  dataset_recipes {
    int id PK "unchanged CSV index"
    text name "clean"
    text name_raw "unchanged"
    text description "clean"
    text description_raw
    text directions_raw
    int duplicate_group_id "new, nullable"
    int duplicate_of "new, nullable FK"
  }
  dataset_ingredients {
    int id PK
    text name "canonical, unique"
  }
  dataset_ingredient_aliases {
    text alias_name PK "new: every distinct raw name"
    int ingredient_id FK
    text match_type "exact|plural|spelling|synonym|modifier"
    real confidence
    text rule
    text source "rule|dictionary|review"
  }
  dataset_recipe_ingredients {
    int recipe_id PK
    int position PK
    int ingredient_id FK
    text raw_name "first raw entry, as today"
  }
  dataset_recipe_ingredient_sources {
    int recipe_id PK "new"
    int source_position PK "index in the raw list"
    text raw_name
    text alias_name FK
    int position "merged row it belongs to"
    text merge_rule "null if not merged"
  }
  dataset_recipe_quality_flags {
    int recipe_id PK "new"
    text flag PK
    text field PK
    text detail
  }
  dataset_import_runs {
    int id PK
    text cleaning_version "new"
    text clean_artifact_sha256 "new"
    text dictionary_sha256 "new"
    int review_pending "new"
  }
```

| Change | Why |
|---|---|
| New `dataset_ingredient_aliases` (3,322 rows today: one per distinct raw name, including identity rows) | Every raw name is traceable to its canonical ingredient, with the rule and confidence |
| New `dataset_recipe_ingredient_sources` (526,922 rows: one per raw entry) | Merged entries are no longer lost; `raw_name` on `dataset_recipe_ingredients` stays for compatibility |
| New `dataset_recipe_quality_flags` | Flags such as `duplicate_exact`, `duration_over_24h`, `servings_over_100`, `zero_kcal`, `test_record`, `spelling`, `lost_dash` in a queryable form (Admin can show them later) |
| `dataset_recipes.duplicate_group_id`, `duplicate_of` | §7 |
| `dataset_import_runs.cleaning_version`, `clean_artifact_sha256`, `dictionary_sha256`, `review_pending` | Every import says which cleaning produced it |
| `dataset_recipe_ingredients.ingredient_id` | Now points to the **canonical** ingredient (this is the `canonical_ingredient_id` of the prompt); `raw_name` stays next to it |
| Unchanged | All existing columns and indexes; `dataset_ingredients.name` now holds canonical names |

**Migration plan (Drizzle).**
1. Edit `web/src/lib/server/data/schema.ts`.
2. `npm run db:generate` writes `web/drizzle/dataset/0001_cleaning.sql` (additive; `0000` stays for history).
3. The Python import (`data-cleaning/src/recipe_cleaning/database.py`) drops every `dataset_*` table and replays all migration files of `web/drizzle/dataset/` in order inside one transaction, so a re-import builds the new tables. No migration touches `app_*` or `kb_*`.

---

## 9. Re-import from scratch

### 9.1 Steps

`npm run data:rebuild` runs the cleaning, then the import. The import always starts with a backup, so no import can run without one, and nothing is dropped before the backup succeeds. Every step is Python (`python -m recipe_cleaning`, in `data-cleaning/src/recipe_cleaning/`), except the integrity tests of the web app.

| # | Step | Command | Module | Stops on failure? |
|---|---|---|---|---|
| 1 | Run the pipeline. It reads only the CSV and the `rules/` files, never the database, and writes `data/clean/` with its manifest | `npm run data:clean` | `pipeline.py`, `artefact.py`, `report.py`, `review.py` | Yes, if any row is rejected without `--allow-rejects` |
| 2 | Back up `data/app.db` with SQLite's online backup (`sqlite3.Connection.backup`) to `data/backups/app-<UTC timestamp>.db` | `npm run db:backup` (also the first thing `db:import` does) | `database_safety.py` | Yes |
| 3 | Read the cleaned files back with the pydantic models and check the manifest: the SHA-256 of the CSV, of the `rules/` folder and of both files. Any mismatch stops with "run npm run data:clean" | part of `db:import` | `clean_files.py` | Yes |
| 4 | All 728 IDs of `data-cleaning/reference/preview-sample-ids.json` are in the cleaned file | part of `db:import` | `importer.py` | Yes, before anything is written |
| 5 | Fingerprint `app_*` and `kb_*`: row count and SHA-256 of all rows in primary-key order, per table | part of `db:import` | `database_safety.py` | — |
| 6 | In one transaction (`begin immediate`): drop all `dataset_*` tables, and only those, replay the migrations of `web/drizzle/dataset/`, then write recipes, ingredients, aliases, raw sources, directions, quality flags and the preview sample | part of `db:import` | `database.py` | Yes; a failure rolls back and the old data stays. If the dev server is writing at that moment, the transaction cannot start and nothing changes |
| 7 | Inside the same transaction: no foreign-key problems; the fingerprints of step 5 are unchanged; every recipe ID used in `app_search_opened_recipes`, `app_meal_plan_items` and `app_interaction_events` exists in `dataset_recipes` | part of `db:import` | `database.py`, `database_safety.py` | Yes; the transaction rolls back |
| 8 | Record the run in `dataset_import_runs` and write `data/import-report.json` | part of `db:import` | `importer.py` | — |
| 9 | Integrity tests of the web app | `npm test` (`integrity.test.ts`) | TypeScript | Run by hand |

### 9.2 Proof that user data and the knowledge base survive

- The fingerprints of steps 5 and 7 are written into the import report (`protectedTables`), and the import prints `Unchanged: 10 app_* and kb_* tables`. Contents on 2026-12-10: 2 users, 2 preference rows, 7 saved searches, 3 opened recipes, 1 meal plan with 5 items, 73 interaction events; 199 kb ingredient-group rows, 177 word-list rows and 14 word mappings. All 3 opened recipe IDs are in the preview sample.
- `kb_*` is reseeded from `rules.ts` at server start (D58). It changed once on purpose, for Q4 (`coriander`), with its own diff.
- `data-cleaning/tests/test_import.py` builds small databases and proves that a rebuild changes only the `dataset_*` tables, that a failed rebuild leaves the previous data set in place, that an import which would orphan a saved meal plan is refused, that the import backs up first and writes a report, and that it stops when the preview sample needs a missing recipe.

### 9.3 Scripts (in the root `package.json`)

Every data script runs `uv run --project data-cleaning python -m recipe_cleaning <command>`.

> **Update 2026-12-14 (D69):** `data:clean`, `db:backup` and `db:import` are now one command, `npm run data:rebuild`; the steps are in `data-cleaning/src/recipe_cleaning/clean_and_import.py`. The table below is the original design.

| Script | Command | Does |
|---|---|---|
| `npm run data:clean` | `clean` | Stages 1–6 of §3; writes `data/clean/*`, `data/cleaning-report.json`, `data/review/*` |
| `npm run data:review` | `review` | Rebuilds the review CSVs, keeping answers already filled in. `npm run data:review -- --apply` copies the answers into `data-cleaning/rules/`: ingredient rows with `approved = yes/no`, brand spellings, phrases that are not brands, and spelling words to allow or fix |
| `npm run db:backup` | `backup` | Step 2 of §9.1 |
| `npm run db:import` | `import` | Steps 2–8 of §9.1. Reads the cleaned files only |
| `npm run data:rebuild` | `rebuild` | `clean`, then `import` |
| `npm run golden:diff` | `golden-diff` | §11. `npm run golden:diff -- --before-database <backup>` also explains rankings that moved because of the merges |
| `npm run test:cleaning` | `uv run --directory data-cleaning pytest` | The Python tests (§12) |
| `npm run lint:cleaning` | `uv run --directory data-cleaning ruff check src tests` | ruff |

`uv` is the only new tool to install (`winget install astral-sh.uv`; version 0.13.12 is on this laptop). On first run it downloads Python 3.12 and the exact package versions in `data-cleaning/uv.lock`. All scripts work in PowerShell and in CI.

---

## 10. Reports

A new report, `data/cleaning-report.json`, is written on every `data:clean` run. It lists:

| What | Where in the file |
|---|---|
| How many values each rule changed, with up to 10 examples (raw → clean, recipe ID) | `textRules`, `ingredientRules`, `inRecipeMerges`, `duplicates`, `flags` |
| Every rejected row, with its CSV line number, recipe ID and reason. Nothing is dropped silently | `rows.rejections` |
| Vocabulary size before and after, and how many names per match type | `vocabulary` |
| Size of the review queue, per review file | `review` |

Shape:

```json
{
  "cleaningVersion": "1.0.0",
  "source": { "file": "Requirements/all_recipe.csv", "sha256": "1fe3cd68…", "rowsRead": 58424 },
  "dictionarySha256": "…",
  "artifactSha256": "…",
  "rows": { "cleaned": 58424, "rejected": 0, "rejections": [{ "line": 0, "recipeId": "…", "reasons": ["…"] }] },
  "textRules": {
    "T4": { "field": "all", "valuesChanged": 0, "recipes": 0, "examples": [{ "recipeId": 389, "before": "…", "after": "…" }] }
  },
  "ingredientRules": {
    "I5": { "namesChanged": 44, "recipeUses": 1409, "examples": [{ "raw": "molass", "clean": "molasses" }] }
  },
  "vocabulary": { "before": 3322, "after": 0, "byMatchType": { "exact": 0, "plural": 0, "spelling": 0, "synonym": 0, "modifier": 0 } },
  "inRecipeMerges": { "exactRepeats": 15464, "byRule": { "I3": 0, "I9": 0 }, "recipes": 0 },
  "duplicates": { "D1": { "groups": 0, "recipes": 0 }, "D2": {}, "D3": {} },
  "flags": { "duration_over_24h": 27, "servings_over_100": 141, "zero_kcal": 14, "test_record": 1 },
  "review": { "ingredientAliasesPending": 0, "textPending": 0, "spellingWords": 0 }
}
```

`data/import-report.json` (existing) is extended to match. It gains: `cleaningVersion`, `cleanArtifactSha256`, `dictionarySha256`, `reviewPending`, the `app_*`/`kb_*` fingerprints before and after, the recipe-ID check, and the new table counts.

---

## 11. Impact on results and parity

The current golden test (`web/src/test/golden/parity.test.ts`, 559 responses) and the "preview sample field for field" test (`integrity.test.ts` against `preview-catalog.json`) prove that nothing changed. Cleaning changes things on purpose, so they will fail. The prototype shows that **163 of the 728 sample recipes** have at least one ingredient whose name changes, so fridge matches, autocomplete, ingredient counts and stats will move.

Process:
1. **Before any change**, capture fresh golden responses and a fresh `preview-catalog.json` from the current build (`CAPTURE_GOLDEN=1`), and commit them as the baseline. (The existing files were captured on 2026-12-04; recapturing confirms they still match.)
2. **After cleaning**, capture again into a separate folder and run a new `npm run golden:diff`. It writes `data/parity-diff.md` and `.json`: for each of the 559 cases, changed or not; for each change, the JSON path, old and new value, and the cleaning rule that caused it (found by tracing each changed ingredient name back through `dataset_ingredient_aliases`). Changes that no rule explains are listed first, as possible bugs. With `-- --before-database <backup>` it also compares the `dataset_*` tables of that backup with the new database, and marks a value as following from the merges only when the answer involves a recipe or an ingredient name the merges changed (a ranking that moved, a recipe count, a list entry pushed down by a merged name). Those values are counted apart from the rule changes.
3. **You approve the diff.** Only then are `responses.json` and `preview-catalog.json` replaced, in their own commit that names the diff report.
4. Snapshots are never updated just to make tests pass.
5. Scoring code in `web/src/lib/server/preview/` is not changed. `rules.ts` changes only if Q4 is approved, and that change gets its own diff.

---

## 12. Testing

Python tests run with `npm run test:cleaning` (pytest). Table-driven tests use `@pytest.mark.parametrize`, so each real before/after row is one line of the test. TypeScript tests run with `npm test` as today.

| Test | Where | What it proves |
|---|---|---|
| Text rules, table-driven | `data-cleaning/tests/test_text_rules.py` | Each T-rule with real before/after rows from §4, plus cases where it must **not** fire (`Mahi Mahi`, `HIGH`, `1-1/2`, a lost-dash `?` that is a real question) |
| Number invariant | same | N1 holds for every rule on 25,843 recipes with temperatures (run on the full cleaned file in CI-light mode: a fixed 2,000-row slice) |
| Ingredient rules, table-driven | `data-cleaning/tests/test_ingredient_rules.py` | Each I-rule with the real examples in §6, including the bad-form table and the `inflect` exceptions |
| False friends | `data-cleaning/tests/test_false_friends.py` | Every pair in `false-friends.csv` stays separate through the whole pipeline: `cilantro`/`coriander`, `fresh coriander` → `cilantro`, `coriander` → itself, `baking soda`/`baking powder`, `chili powder`/`chile powder`, `dried apricot`/`apricot`, `garlic`/`garlic powder` |
| Idempotence (property) | `data-cleaning/tests/test_idempotence.py` (`hypothesis`) | `clean(clean(x)) = clean(x)` for every rule and for the whole pipeline, on generated strings and on 2,000 real rows; running `data:clean` twice gives the same SHA-256 |
| Dictionary integrity | `data-cleaning/tests/test_rules_files.py` | Every alias points to an existing canonical name; no cycles; no alias is also a canonical of another group; every approved row has a rule and confidence |
| Contract | `data-cleaning/tests/test_artefact.py` and `test_clean_files.py` | The pipeline still writes the shared fixture (`data-cleaning/tests/fixtures/recipes.clean.jsonl`) byte for byte; the import reads it back and refuses a missing manifest, another CSV, changed rules, a file edited by hand and fields it does not know |
| Parse parity | `data-cleaning/tests/test_parse.py` | The Python parser reads the same rows, IDs and ingredient lists as today's import (checked once on the full file, kept as a test on a slice) |
| kb consistency | `lib/server/data/knowledge-base.test.ts` (extended; reads `data-cleaning/rules/` files) | §6.7: kb synonym groups agree with the dataset dictionary and never join a false-friend pair |
| Integrity (extended) | `lib/server/data/integrity.test.ts` | Row counts equal the report; no orphans; every recipe ingredient's sources add up to `ingredient_count_raw`; every alias points to an existing ingredient; every `duplicate_of` points to an existing recipe with a lower ID; 728 sample recipes present |
| Re-import keeps user data | `data-cleaning/tests/test_import.py` | §9.2: a database with saved searches, plans and interactions keeps identical `app_*` and `kb_*` fingerprints after an import, every referenced recipe ID still exists, and a failed or refused import changes nothing |
| Parity diff | `test/golden/`, `data-cleaning/tests/test_golden_diff.py`, `test_dataset_changes.py` | §11; the diff explains a change only by a rule or by a merge that touches the same answer |

---

## 13. Risks and open questions

### Open questions (your decision)

| # | Question | Options | Recommendation |
|---|---|---|---|
| Q1 | Near-duplicate and copied recipes (701 exact copies) | Keep and mark / drop copies | **Keep and mark.** IDs and user data stay valid; ratings differ in 322 of 348 groups |
| Q2 | How aggressive should spelling auto-fix be? | Only a reviewed list / apply the speller's first suggestion | **Only the reviewed list.** Everything else is flagged |
| Q3 | Scope of the 728-recipe preview sample | Keep the same IDs / re-pick after cleaning | **Keep the same IDs.** Results change only through cleaning, which keeps the diff explainable |
| Q4 | Fix the kb group that joins `cilantro` and `coriander` (in `rules.ts`) | Fix now with its own diff / leave until Phase 2 | **Fix now.** It is wrong for 10 recipes today and contradicts the new dictionary |
| Q5 | What recipe pages show as ingredient names | Canonical names (`green onion`) / cleaned original names (`scallion`) | **Canonical names.** One list serves display and matching today; raw names stay in the database |
| Q6 | `salt and pepper` (4,719 recipes) | Keep as one ingredient / split into `salt` + `ground pepper` | **Keep as one.** Splitting changes ingredient counts in 8% of recipes for little gain |
| Q7 | Bare herb versus `fresh` herb | Keep separate / merge | **Keep separate** in the data; the matcher already joins them for fridge input |
| Q8 | `sweet potato` and `yam` | Keep separate / synonym | **Keep separate** |
| Q9 | Trademark symbols ® ™ | Remove everywhere / names only / keep | **Remove everywhere** (4,194 recipes; no meaning change) |
| Q10 | Brand names in ALL CAPS (`COOL WHIP`) | Brand spelling from a reviewed list / leave | **Reviewed brand list**; emphasis words (`NOT`, `HIGH`, `COLD`) never change |
| Q11 | Numeric outliers (servings 832, duration 42,635 min, 0 kcal) | Keep raw and flag / set to null | **Keep and flag**; duration over 24 h stays "unknown" as today |
| Q12 | Recipe 234747 *Test* | Keep and flag / reject (reported) | **Keep and flag** `test_record`, like every other recipe (§7: no recipe is dropped). It is not in the sample, so users do not see it today |
| Q13 | Plural library | `inflect` with an exception list / own small rules | **`inflect` 7.6.0 + `uncountable.txt`**, with a test against the bad-form table (approved as "pinned library + exceptions"; the library is now the Python one) |
| Q14 | Broken names (`chees`, `bailey'`, `ange`, `alo drink`, …) | Review each / leave | **Review each** (8 names) |

### Risks

| Risk | Mitigation |
|---|---|
| A wrong merge changes results quietly | Default "keep separate"; false-friend and co-occurrence guards; every merge has a rule id; parity diff explains each change |
| Review fatigue (about 390 ingredient rows) | Rows sorted by recipe count; suggestions pre-filled; unreviewed rows never block and never merge |
| Spelling noise | Flag only; allow-list; review by distinct word, not by row |
| A text rule changes a quantity | Invariant N1 on every change; tests on real rows |
| Database locked on Windows during import | `db:backup` checks the lock first and asks you to stop `npm run dev`; the import is one transaction |
| Two languages drift apart | The schema is defined once, in the web app, and the Python import runs its migrations (D67); the cleaned files carry a `schemaVersion` and are checked by the same pydantic models when written and when read |
| Python is not set up on a machine | `uv` installs Python 3.12 and the locked packages on first run; the web app and `npm test` do not need Python, only `data:clean` does |
| Dictionary drifts from kb synonyms | Consistency test (§6.7) |
| Cleaned file out of date | `db:import` checks the SHA-256 of CSV and dictionary |

---

## 14. Work plan

| # | Step | Size |
|---|---|---|
| 1 | Back up `data/app.db`; recapture golden responses and `preview-catalog.json` from the current build; commit as baseline | S |
| 2 | Create the Python project `data-cleaning/` (uv, pinned packages, ruff, pytest). Port today's cleaning from `cleaning.ts` to Python with no new rules; write the cleaned file. Change `db:import` to back up first and read the cleaned file (Zod contract). Prove the rebuilt database is identical to today's (old parity still passes) | M |
| 3 | Text rules T1–T17 with invariants and tests | M |
| 4 | Spelling flags with `pyspellchecker`, food allow-list, `spelling.review.csv` | S–M |
| 5 | Ingredient rules I1–I12, dictionary files, candidate generation, `ingredient-aliases.review.csv`, false-friend and idempotence tests | L |
| 6 | **You review** `ingredient-aliases.review.csv` (about 390 rows) and optionally the text and brand lists; `data:review -- --apply` | your time |
| 7 | Duplicate detection D1–D3 and quality flags | S |
| 8 | Schema migration `0001`, import changes, cleaning and import reports | M |
| 9 | `data:rebuild`: re-import, fingerprints, recipe-ID check, integrity tests | S |
| 10 | Golden diff report; **you approve**; update snapshots in their own commit | M |
| 11 | If Q4 is approved: kb `cilantro`/`coriander` fix with its own diff | S |
| 12 | Knowledge Map (`knowledge-map.ts`, `npm run check:knowledge-map`, `npm run docs:knowledge-map`), `README`, `data-cleaning/README.md` (a walk-through for the class), `docs/DECISIONS.md` | S |

Sizes: S ≈ up to half a day, M ≈ about a day, L ≈ two days or more.

**Decisions to add to `docs/DECISIONS.md`** (as proposed on 2026-12-09; D67 later moved the import to Python, and D68 records the review answers):

| # | Decision |
|---|---|
| D60 | Cleaning is a separate step before the import, written in Python (`data-cleaning/`, uv, Python 3.12) because it is easy to read and present. `data:clean` writes a deterministic cleaned file; the TypeScript `db:import` backs up first, reads only that file, checks it with Zod and checks its SHA-256. Python never writes the database. The CSV is never edited. |
| D61 | Ingredient names map to canonical ingredients through a committed dictionary. Every mapping has a match type, confidence and rule. The default is "keep separate"; false-friend and co-occurrence guards block merges. |
| D62 | Bad singular forms are repaired from a reviewed table, because the source was singularised by the JavaScript `pluralize` 8.0.0. The Python `inflect` is used only with an uncountable-words list and only to detect pairs. |
| D63 | The dataset dictionary is the source of truth for data synonyms; kb `SYNONYM_GROUPS` stay for user input and are checked against it (and the `cilantro`/`coriander` decision from Q4). |
| D64 | Text cleaning auto-fixes only mechanical faults; numbers, temperatures and step order never change; everything else is flagged. Spelling uses `pyspellchecker` offline, plus a food allow-list. |
| D65 | Copied recipes are kept and marked; recipe IDs never change. |
| D66 | Parity becomes "approved diff": snapshots are updated only after the diff report is approved. |
