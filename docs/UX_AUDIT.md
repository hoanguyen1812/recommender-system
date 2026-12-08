# UX audit

Source prompt: `recsys-ux-copy-prompt.md`. Status: **approved 2026-12-04 and carried out.** See [What changed](#what-changed-2026-12-04) at the end for the results, the checks and before/after screenshots.

**Later the same day (D47):** the Evaluation page ("How well it works") and the Python service were moved to the Phase 2 archive, and a **Preview data** badge was added to the header. The audit below is kept as a record; the Evaluation findings return in Phase 2 (`docs/PHASE2_PLAN.md`).

**Scope rule from the prompt:** this pass changes wording, presentation and frontend UX only. The algorithms, evaluation numbers, Python service and API contract stay as they are. Strings that the API sends (algorithm names, reasons, limit labels, relaxations, errors) are mapped to display text **in the frontend**, keyed by ids, codes or structured values.

## How the audit was done

- **Screenshots:** `npm run screenshots -- before` in `web/` (Playwright with the installed Edge) captured 57 full-page screenshots into `docs/screenshots/before/`:
  - 9 pages × desktop (1440 px) and mobile (390 px) × light and dark
  - a loading state and an error state for every page (API requests held or answered with the real 503 body)
  - 3 empty states
- **Copy inventory:** about 420 user-facing strings, collected from `web/src` and the strings the API sends.
- **Real-browser checks:**
  - tap-target sizes on `/planner`
  - colour contrast of the theme tokens in both themes
  - chart rendering (bars draw correctly; an early empty-chart capture was a headless-scrolling artifact, since fixed in the script)

**What is already good:**
- Skeletons match the final layout.
- Every page has loading, empty and error states.
- The error state keeps the controls usable.
- Recipes are named, not numbered.
- Explanations are human ("Uses 3 of your 4 ingredients", "Ready in 25 min").
- Shared items in Compare use colour **and** a badge.
- Text contrast passes AA in both themes: muted text is 5.9:1 in light and 7.7:1 in dark; primary is 5.7:1 and 8.1:1.
- No page scrolls horizontally at 390 px.

## Terminology

Proposed plain labels. Each concept gets one name everywhere. The technical name stays reachable through an ⓘ tooltip, the "For researchers" details or the Glossary.

### Methods (API `algorithm.id` → display label, mapped in the frontend)

| Technical term | Where it appears | Plain label | Helper text (one sentence) |
|---|---|---|---|
| Knowledge-based | Overview cards, Compare (Limits), About, Evaluation | **Fits your limits** | Keeps only recipes that meet every limit you set, then puts those closest to your goals first. |
| Content-based | Pantry and recipe-detail pickers, Compare, About, Evaluation | **Closest match** | Finds the recipes closest to what you give it: your ingredients or a recipe you like. |
| Content-based (coverage) | Pantry picker, Compare, Evaluation | **Uses most of what you have** | Ranks recipes by how much of each recipe you already have. |
| Content-based (TF-IDF) | Pantry picker, Compare, Evaluation | **Similar ingredient mix** | Shared rare ingredients count more than common ones like butter or flour. |
| Hybrid (content + rating) | Pickers, Compare, About, Evaluation | **Closest match + ratings** | Closest match, nudged slightly toward recipes that cooks rated highly. |
| Top rated | Compare, About, Evaluation | **Highest rated** | Best average rating first, ignoring your input. Used as a yardstick. |
| Random | Compare, About, Evaluation | **Random pick** | Recipes picked at random: the yardstick every method should beat. |
| Baseline | About badges, the "Random pick (baseline)" reason | **Yardstick** | A simple method used only to show how much better the real methods do. |
| Algorithm, "Choose an algorithm", "Algorithm A/B/C" | Pantry, recipe detail, Compare | **Method**, "Method 1/2/3" | How the suggestions are chosen. |
| Hybrid / cascade / weighted, MAUT / multi-attribute utility, TF-IDF, cosine, Dice | About cards, score breakdown, Evaluation | Glossary only | Main screens use the plain labels above. |

### Scores and explanations

| Technical term | Where | Plain label | Helper text |
|---|---|---|---|
| `score 0.571` (raw, three decimals) | Compare rows | **Match 57%** with High/Medium/Low; Highest rated shows its ★ rating instead | How closely this recipe matches what you asked for (higher is better). |
| Ingredients / Description / Category / Nutrition % bars | "More like this" cards | **Match score 87% · High**, with "Why it matches" folded below | The bars show how much each part (ingredients, description, dish type, nutrition) agrees. |
| Content match / Your list used / Recipe covered / Dice overlap / raw `tfidf` | Pantry score breakdown | **Overall match / Your ingredients used / Recipe you already have / Balance of both / Shared ingredients** | How much of your list the recipe uses, and how much of the recipe you already have. |
| Similarity | Recipe detail intro | **Match score** | (as above) |
| Least misery / Average; "Combine preferences by" | Group | **Keep everyone happy / Best on average**; "How to balance tastes" | Keep everyone happy: a dish is only as good as it is for the person who likes it least. |
| Ingredient sharing `0.3` (raw 0–2) | Planner | **Reuse ingredients: Off · A little · A lot** | Picks meals that share ingredients, so your shopping list is shorter. |
| Relaxation, "smallest relaxation" | Relaxation panel, About | **Try this change** | The smallest change to your limits that finds recipes. Apply it with one click. |
| Feasible, "Recipes that meet every limit" | Stat tiles, descriptions | "Recipes that fit" | Recipes that meet every limit you set. |
| `category is Main, Soup & Stew, Salad` (API label) | Applied-limit chips | **Dish type: Main, Soup & Stew, Salad** | (built in the frontend from `applied.values`) |
| `Remove the kcal maximum` (raw nutrient key) | Relaxation suggestions | **Remove the calorie limit** | (built in the frontend from the relaxation's `constraints`) |
| Energy, kcal | Planner sliders, tiles, charts | **Calories** (unit kcal) | Energy in food. Nutrition is listed per 100 g and scaled to your portion. |
| Target vs limit ("Energy target per portion" next to "Energy per portion, at most") | Planner | **Goals:** "Aim for … calories" / **Limits:** "No more than … calories" | Goals rank meals; limits remove meals. |
| Use case 1–4, UC1–UC4 | Page intros, Overview cards, Evaluation headings | Plain task names: **Plan your week · Cook from your fridge · Find similar recipes · Cook for a group** | (UC numbers kept in About for the professor) |
| Seed recipe | Compare | **Starting recipe** | The recipe you want more like. |
| Staples, non-staple | Shopping list, Evaluation | **Basics (salt, pepper, water)** | Basics are left off the shopping list. |
| "after cleaning", "removed during cleaning" | Overview tile, recipe not-found | "after removing duplicates and broken entries" / "This recipe isn't in the collection." | — |
| Mean rating, Median time, Median energy | Overview tiles | **Average rating, Typical cooking time, Typical calories (per 100 g)** | Typical = half of the recipes are above, half below. |
| Distinct normalised ingredients | Overview tile | **Different ingredients** | — |

### Evaluation

| Technical term | Plain label | Helper text |
|---|---|---|
| NDCG@10 (primary) | **Ranking quality** | How well the right recipe is placed near the top of the 10 suggestions (0–100%, higher is better). |
| Hit rate@10 | **Found in top 10** | How often the right recipe appears anywhere in the 10 suggestions (higher is better). |
| MRR@10 | **How close to first place** | Higher when the right recipe sits closer to position 1. |
| Recall@10 | **Matches found** | Of all the right recipes, the share that made the top 10 (higher is better). |
| Catalog coverage@10 | **Range of recipes shown** | How much of the collection appears across all suggestions. Higher means less repetition. |
| Diversity@10 | **Variety within a list** | How different the 10 suggestions are from each other (higher means more varied). |
| Mean rating / Unrated | **Average rating of suggestions / Without a rating** | — |
| K, "Cut-offs (K)" | **Number of suggestions (5, 10, 20)** | — |
| Primary metric, fixed in advance | **Main measure, chosen before testing** | Picking it first stops us from choosing whichever number looks best. |
| Seeds | **Test repeats** | The pantry test was repeated 3 times on different random samples. |
| ± 95% confidence interval | **± margin** | The true value is very likely inside this range. |
| Significance, p-value, Wilcoxon signed-rank | **Real difference?** → "Yes" / "Could be chance" | "Yes" means a difference this large is very unlikely to be luck (p < 5%). |
| Segment, "by number of ingredients / cooking time" | **Results by recipe size / cooking time** | — |
| Ablation, "by feature set", "ingredients only…" | **What each part of the match adds** | Scores when only one part of the recipe is compared. |
| Utility, Mean utility | **Fit to your goals** | How close the meals are to your calorie and protein goals (higher is better). |
| Proxy task, query, sample, offline | **Test question; tested on the recipe data, with no real users** | — |
| Collaborative filtering, user–item interactions, matrix factorisation, RMSE/MAE | About and Glossary only | Explained in "Why no 'people like you' suggestions". |

### Error messages (mapped by `error.code` in the frontend; API unchanged)

| Shown today | Problem | Proposed |
|---|---|---|
| "The recommendation service is not reachable. Start it with \`npm run dev\` and try again." | Developer instruction with backticks | "We can't reach the recipe service right now. Try again in a moment." (the `npm run dev` hint moves to the README and the browser console) |
| "No evaluation results yet. Run \`npm run evaluate\`…" | Developer instruction | "Test results aren't ready yet." plus a "For researchers" note with the command |
| "The server answered with status {status}." / "…failed with status {status}." | HTTP code | "Something went wrong on our side. Try again." |
| "…sent data in an unexpected shape." | Internal | "We got an answer we couldn't read. Try again." |
| "{field.path}: {pydantic message}", "Unknown algorithm '{id}'…", "Recipe {id} does not exist" | Raw ids, validator text | Field-specific friendly text, or "That recipe isn't in the collection." |
| "The request was cancelled." | Shown for user-cancelled requests | Never shown (cancellation is silent) |

## UX issues by page

Severity: **H** high, **M** medium, **L** low. Heuristics: N1 visibility of status, N2 match with the real world, N4 consistency, N5 error prevention, N6 recognition over recall, N8 minimalist design, N9 error recovery.

### Global

| # | Issue | Severity | Fix |
|---|---|---|---|
| G1 | Method names ("Content-based (TF-IDF)", "Knowledge-based"…) and an "Algorithm" picker on main task pages (N2, N8) | H | Plain labels; the picker moves under a "Method" disclosure with a recommended default |
| G2 | **Tap targets:** all 41 interactive elements on `/planner` are under 44 px. Slider thumbs are 12 px, which **fails WCAG 2.2 AA 2.5.8 (24 px minimum)**; buttons are 28 px, nav links 36 px, the select 20 px | H | Size tokens: 44 px controls on touch (`pointer: coarse`) and ≥ 36 px on desktop; slider thumb 20 px with a 44 px hit area |
| G3 | Input borders and empty slider tracks are 1.4:1 in light mode (**WCAG 1.4.11 needs 3:1**) | M | Darken the `--input` token and the track colour in the light theme |
| G4 | Chart bar animation and the skeleton pulse ignore `prefers-reduced-motion` | M | `isAnimationActive` off when reduced motion is on; `motion-safe:animate-pulse` |
| G5 | Developer-facing error text (npm commands, HTTP codes, raw ids) (N9) | M | Map by `error.code`, as in the error table |
| G6 | No glossary; technical terms are unexplained wherever they appear (N6) | M | `<GlossaryTerm>` + `<InfoTip>` from one `glossary.ts`; a Glossary section on "How it works" |
| G7 | "(use case N)" and UC1–UC4 on main screens (N2) | M | Remove them from main screens; keep them in About for the professor |
| G8 | Charts have no axis titles or units, and none say whether higher is better | M | Titled axes ("Recipes", "Calories per 100 g") and a "higher is better" note on metric charts |
| G9 | Copy is spread across ~40 files; the same concept has several names ("Never include" / "Cannot eat" / "exclusions") (N4) | M | `web/src/content/{copy,glossary,labels}.ts`; one name per concept (people "Can't eat", lists "Never include") |
| G10 | Nav names "Evaluation" and "About" are inward-facing | L | "How well it works", "How it works"; group order Explore → Get suggestions → Compare → How well → How it works |
| G11 | Applied-limit chip "category is …" reads like code | L | Build the chips in the frontend: "Dish type: …", "Ready in 30 min or less" |

### Overview `/`

| # | Issue | Sev | Fix |
|---|---|---|---|
| O1 | No hero and no first action. The intro sentence is jargon: "Four cooking use cases served by knowledge-based, content-based and hybrid recommenders" (N2, N8) | H | Two plain sentences plus one primary button, "Plan your week"; the three other tasks as secondary cards |
| O2 | Stat tiles use statistics and pipeline words ("Median", "Distinct normalised", "after cleaning", "Derived from recipe names") | M | Plain tile labels; detail in ⓘ |
| O3 | Use-case cards show method names and UC badges | L | Task name + one benefit line; the method goes in a tooltip |
| O4 | Chart subtitles explain the data pipeline ("the source column holds a single value") | L | Move it to ⓘ / About "Data limitations" |

### Weekly planner `/planner`

| # | Issue | Sev | Fix |
|---|---|---|---|
| P1 | 12 controls come before any result. At 390 px the first meal starts ~1,700 px down, about two screens of scrolling (N8) | H | Show the basics (meals, time, never include, dish type) first; fold "Nutrition goals and limits" behind a disclosure. On mobile, a summary bar plus "Edit limits" opens the controls in a sheet, so results come first |
| P2 | Two calorie and two protein controls (target vs limit) look like duplicates (N4, N5) | H | Split into **Goals** ("Aim for") and **Limits** ("No more than / At least"), each with a helper sentence |
| P3 | "Ingredient sharing 0.3" is a bare weight | M | Off / A little / A lot (same values as now) |
| P4 | With no preset, the default plan is 3–10-minute breakfast sandwiches at ~1,000 kcal per portion, a weak first impression (the algorithm is right: no goals, so the fastest wins) | M | Start the page on the "Busy weekday, high protein" preset, or show "Pick a starting point" before planning (frontend default only) |
| P5 | Reason "Meets your limit" is vague when only the dish type applies | L | Frontend override for that case: "Is a main dish, soup or salad" |

### Pantry `/pantry`

| # | Issue | Sev | Fix |
|---|---|---|---|
| PA1 | "Algorithm: Content-based" picker is the second control on the page | H | Default "Closest match (recommended)"; the picker moves into a "Method" disclosure with plain labels |
| PA2 | Score breakdown uses "Dice overlap" and can show raw keys such as `tfidf` | M | Plain labels as in the terminology table |
| PA3 | The intro says "(use case 2)" and "top 10" | L | "List what you have. We'll find 10 recipes that use the most of it." |

### Weekend group `/group`

| # | Issue | Sev | Fix |
|---|---|---|---|
| GR1 | "Combine preferences by: Least misery / Average" | M | "How to balance tastes: Keep everyone happy / Best on average" |
| GR2 | Tile "Ingredients left out for everyone: 0" is unclear | M | "Ingredients avoided (from everyone's 'Can't eat')" |
| GR3 | With no favourites, the only reason shown is "Serves 1: make it x4 for 4", which duplicates the "Make ×4" badge. Defaults give 3-minute sandwiches for a weekend | M | When nobody has a favourite, say so ("No favourites yet, so these are quick dishes everyone can eat"). Start on the preset as in P4 |
| GR4 | Shopping list says "0 used in more than one dish" | L | Drop that clause when the count is 0 |

### Recipes `/recipes` and recipe detail

| # | Issue | Sev | Fix |
|---|---|---|---|
| R1 | Default sort "Best match" with no search lists "1-2-3 Pie Crust", "100% Fruit 'Cake'"… (alphabetical among 5.0 ratings), which looks broken | M | When there is no search, label the sort truthfully ("Highest rated") and break ties by name; keep "Best match" for searches |
| R2 | List kcal has no "per 100 g"; it is easy to confuse with per-portion values elsewhere | M | "291 kcal / 100 g" |
| D1 | "More like this" shows four % bars and no overall match. The "Algorithm" picker is shown (N8) | H | One "Match 87% · High" + reasons; bars under "Why it matches"; the picker under "Method" |
| D2 | Reason "Also in Main" is cryptic (API string) | M | Frontend override: "Also a main dish" (dish type mapped by value) |
| D3 | Nutrition table shows "124.0 kcal" | L | Whole numbers for calories |
| D4 | "Keep this recipe's limits" is unclear | L | "Only as quick and light as this one" |
| D5 | Not-found text "removed during cleaning. Browse all recipes." The action is plain text | L | "This recipe isn't in the collection." + a "Browse recipes" button |

### Compare `/compare`

| # | Issue | Sev | Fix |
|---|---|---|---|
| C1 | Raw "score 0.571". "Highest rated" shows "score 5.000", which is a rating, not comparable across columns (N2) | H | Hide raw scores; show the rank + Match label; ★ rating for Highest rated; raw values under "For researchers" |
| C2 | Intro "Send one query to three algorithms…" | M | "See how three methods answer the same question. Recipes picked by more than one are highlighted." |
| C3 | No one-line summary of *how* the lists differ, only the shared count | M | One sentence per mode, e.g. "Highest rated ignores your ingredients, so it shares nothing with the other two." |
| C4 | Highlight has no legend | L | A small legend: "In 2 lists" badge + tint |

### How well it works `/evaluation`

| # | Issue | Sev | Fix |
|---|---|---|---|
| E1 | Opens with "Primary metric NDCG@10", "Cut-offs (K)", seeds; no plain conclusion (N2, N8) | H | Lead with a plain summary, e.g. "For 'Cook from your fridge', Closest match puts the right recipe in its top 10 98% of the time; Random and Highest rated never do." Then charts, then a collapsible **Details** section with every table |
| E2 | Seven tables of metric abbreviations | H | Plain column names + ⓘ with the technical name; best value per column marked by **bold + a ✓ icon** (not colour alone) |
| E3 | Wide tables are cut off at 390 px with no cue that they scroll | M | Scroll shadow + "Swipe to see more"; the main view shows K = 10 only |
| E4 | "Mean utility", "Ingredient sharing weight 0 / 0.3", "rating-weight sweep" | L | Plain labels as in the terminology table |

### How it works `/about`

| # | Issue | Sev | Fix |
|---|---|---|---|
| A1 | The page opens with implementation details (TanStack Query, zod, `:3000`, routers → services → repositories) | M | Order: plain "How suggestions are made" → Glossary → "For researchers" (architecture, algorithms, why no CF, data limitations) |
| A2 | Algorithm descriptions come from the API in technical language | M | Plain one-liner per method from `labels.ts`; the API description shown under "Technical detail" |
| A3 | No glossary | M | A Glossary section with anchors; `<GlossaryTerm>` links point here |

### States

| # | Issue | Sev | Fix |
|---|---|---|---|
| S1 | Error state text (see G5) | M | Friendly mapped copy |
| S2 | Loading and empty states are good. The empty pantry and recipe search already say what to do next | — | Keep; only reword them for the new terms |

## Top 10 improvements (most help per effort first)

1. **Plain method names everywhere.** Move the "Algorithm" pickers behind a "Method" disclosure with a recommended default. (G1, PA1, D1, C2) *High value, low effort.*
2. **Friendly errors** mapped by `error.code`, with no npm or HTTP text. (G5, S1) *Medium value, very low effort.*
3. **Overview hero** + one primary action "Plan your week"; plain stat tiles; no UC badges. (O1–O3, G7) *High, low.*
4. **Match scores as %, High/Medium/Low** instead of raw decimals; one overall match on "More like this". (C1, D1, PA2) *High, low.*
5. **Evaluation: plain summary first,** charts next, every table in a collapsible Details section, plain column names with ⓘ. (E1, E2, E4) *High, medium.*
6. **Content foundation:** `content/copy.ts`, `glossary.ts`, `labels.ts`, plus `<InfoTip>`, `<GlossaryTerm>`, `<MetricCard>`; a Glossary on "How it works". (G6, G9, A3) *Enables 1–5. Medium, medium.*
7. **Planner: Goals vs Limits,** nutrition folded, "Reuse ingredients" steps, results first on mobile. (P1–P3) *High, medium.*
8. **Touch and contrast fixes:** 44 px targets on touch, 20 px slider thumbs, 3:1 input borders, reduced-motion for charts and skeletons. (G2–G4) *High (accessibility), medium.*
9. **Group wording:** "How to balance tastes", a clear stats tile, a reason when there are no favourites. (GR1–GR4) *Medium, low.*
10. **Start the use-case pages on a preset** and fix the recipe list's default sort label. (P4, GR3, R1) *Medium, low.*

These run after the 10: axis titles (G8), nav renames (G10), limit chips (G11), and the low-severity items.

## Decisions needed before changes

1. **Terminology.** Approve the plain labels above, especially the method names: *Fits your limits, Closest match, Uses most of what you have, Similar ingredient mix, Closest match + ratings, Highest rated, Random pick*.
2. **Priorities.** Approve the top 10 and its order.
3. **Accessibility check tool.** The definition of done needs axe or Lighthouse ≥ 95. Proposal: add the dev-only `@axe-core/playwright` and run it in the Playwright suite against every page. The prompt asks me to check with you before adding a library.
4. **Preset defaults (P4, GR3).** Opening the planner and the group page on a preset changes what a first-time visitor sees, though not any algorithm. OK?

## What changed (2026-12-04)

The audit was approved as written: the plain labels, the top 10 in that order, `@axe-core/playwright` (pinned to 4.14.0, released 2026-10-15) and opening the planner and group pages on a starting point. No algorithm, evaluation number, Python file or API field changed. Every API string is mapped in the frontend.

### By issue

| Area | Issues | What changed |
|---|---|---|
| Words | G1, G6, G7, G9, G10 | All visible text lives in `web/src/content/` (`copy`, `labels`, `glossary`, `forms`, `limits`, `recipes`, `compare`, `evaluation`, `about`, `errors`, `ui`). Methods have plain names everywhere. ⓘ tips open a short definition with the technical name and link to the glossary. "Use case N" appears only in the researchers' section of How it works. Nav: Home, Browse recipes · Plan your week, Cook from your fridge, Cook for a group · Compare methods, How well it works, How it works. |
| Accessibility | G2, G3, G4, E3 | 44 px touch targets, 20 px slider thumbs, 3:1 borders, and charts and skeletons that respect reduced motion. Toggle buttons show their on state in dark mode. Wide tables get keyboard focus only when they actually scroll, and a mobile "Swipe sideways" hint. |
| Errors | G5, S1 | Friendly messages keyed by `error.code`. Technical detail sits in a closed "Technical details" disclosure. |
| Charts | G8, O4 | Each chart says what the bars show and whether higher is better. Every chart has a table view. Data-pipeline notes moved to ⓘ and the glossary. |
| Limits | G11, P5, D2 | Limit chips and reasons are built from structured values: "Ready in 30 min or less", "Dish type: Main, Salad", "One of your dish types (Main)", "Same dish type (Main)". |
| Home | O1–O3 | A hero with one main action (Plan your week), three task cards and plain stat tiles ("4.3 / 5" average rating). |
| Plan your week | P1–P4 | Starts on "Busy weekday, high protein". Nutrition sits in a "Nutrition goals and limits" disclosure split into Goals and Limits. Reuse is Off / A little / A lot. On mobile the plan comes first and the settings open with "Change your week" (first meal moved from ~1,700 px to ~520 px down). |
| Cook from your fridge | PA1–PA3 | The method sits behind "How suggestions are chosen" (default Closest match). Match is shown as a % with High/Medium/Low and a "Why it matches" breakdown in plain words. |
| Cook for a group | GR1–GR4 | "How to balance tastes: Keep everyone happy / Best on average". Clear stat tiles. A note when nobody has a favourite. The "0 used in more than one dish" clause is dropped. |
| Recipes | R1, R2, D1–D5 | With no search the list sorts by rating, and "Best match" appears only once you search. List calories say "kcal / 100 g". "More like this" shows one overall match. Whole-number calories. "Only as quick and light as this one". The not-found page has a "Browse recipes" button. |
| Compare | C1–C4 | Match % for real methods, ratings for the yardsticks, a legend for "Picked by more than one method", and one line per column on how many are shared. |
| How well it works | E1, E2, E4 | Opens with "What we found": five plain findings computed from `evaluation.json`. One chart per task, with ⓘ. Every table, the methodology and the extra charts are in a closed "Details for researchers" section, with plain column names, technical names underneath and the best value marked ✓ (not colour alone). |
| How it works | A1–A3 | Order: How suggestions are made (plain cards, "Technical detail" disclosure), Glossary (29 terms, anchored `#glossary-{id}`), For researchers (architecture, the proposal's UC1–UC4, why there are no "people like you" suggestions, data limitations). |

### Found and fixed during the checks

- **Typing an ingredient and pressing Enter did nothing.** No suggestion was highlighted, so cmdk ignored Enter. Enter now adds what you typed unless you arrowed to a suggestion. A unit test and the Playwright smoke test cover it.
- **The ingredient box pointed `aria-controls` at a list that was not in the page** (axe `aria-valid-attr-value`, critical). The suggestion list now stays mounted and is hidden when empty.
- **Wide tables could not be scrolled from the keyboard** (axe `scrollable-region-focusable`). Fixed as described under Accessibility.
- **The yardstick sentence said "at most 0%".** Random pick finds the right recipe 1 time in 3,000. It now says "almost never".

### Checks

| Check | Result |
|---|---|
| axe (WCAG 2.0/2.1/2.2 A and AA), 9 pages × light/dark × desktop/mobile, all disclosures open | **0 violations** (36 runs) |
| Playwright smoke: type 3 ingredients → 10 suggestions → open one; planner → plan + shopping list | Pass, desktop and mobile |
| Vitest | 98 tests pass |
| ESLint + Prettier, `tsc --noEmit` | Clean |
| No horizontal scroll at 375 px | Checked on every page |

Lighthouse was not run: it is a separate library and the prompt asks first. Lighthouse's accessibility score is built from axe rules, so zero axe violations should give a score of 100 or close to it.

Run them with `npm run e2e` (the dev server must be running, or Playwright starts `npm run dev`). The tests use the installed Microsoft Edge, so no browser download is needed.

### Before and after

Full sets: `docs/screenshots/before/` and `docs/screenshots/after/` (57 each: every page at 1440 and 390 px in light and dark, plus loading, error and empty states).

| Page | Before | After |
|---|---|---|
| Home | ![](screenshots/before/overview-desktop-light.jpg) | ![](screenshots/after/overview-desktop-light.jpg) |
| Plan your week | ![](screenshots/before/planner-desktop-light.jpg) | ![](screenshots/after/planner-desktop-light.jpg) |
| Plan your week, mobile | ![](screenshots/before/planner-mobile-light.jpg) | ![](screenshots/after/planner-mobile-light.jpg) |
| Cook from your fridge | ![](screenshots/before/pantry-desktop-light.jpg) | ![](screenshots/after/pantry-desktop-light.jpg) |
| Cook for a group | ![](screenshots/before/group-desktop-dark.jpg) | ![](screenshots/after/group-desktop-dark.jpg) |
| Recipe | ![](screenshots/before/recipe-detail-desktop-light.jpg) | ![](screenshots/after/recipe-detail-desktop-light.jpg) |
| Compare methods | ![](screenshots/before/compare-desktop-light.jpg) | ![](screenshots/after/compare-desktop-light.jpg) |
| How well it works | ![](screenshots/before/evaluation-desktop-light.jpg) | ![](screenshots/after/evaluation-desktop-light.jpg) |
| How it works | ![](screenshots/before/about-desktop-light.jpg) | ![](screenshots/after/about-desktop-light.jpg) |
| Error state | ![](screenshots/before/planner-error.jpg) | ![](screenshots/after/planner-error.jpg) |

### Left as is

- `web/src/components/forms/algorithm-select.tsx`, replaced by `method-select.tsx`, was deleted on 2026-12-04 after confirmation.
- The backend-for-frontend's own error messages (timeout, cancelled, bad JSON) were already plain and stay in `web/src/lib/server/`.
- Recipe names, ingredient names and dish types come from the data and are shown as they are.
