# Knowledge map

The knowledge map shows which ideas from the eight course documents (`Requirements/knowledge/ws_2026_1.pdf` … `ws_2026_8.pdf`) the demo site shows, and where. It also lists the gaps: core concepts that no feature shows yet, and features that no concept supports.

It is an internal tool. It is not part of the website in `web/`.

## Where it lives

| Path | What it is |
|---|---|
| `tools/knowledge-map/knowledge-map.ts` | **The single source of truth.** Documents, concepts, features and mappings, typed and validated with Zod. Edit only this file. |
| `tools/knowledge-map/` | The code. `cli/` holds the scripts the npm commands run. `core/` holds the model, validation, coverage, layout and Mermaid export. `page/` builds `course-map.html`; its `render-*.ts` files run both at build time and in the browser. `browser/` runs only in the page (zoom, filters, details, image viewer). `screenshots/` holds the screenshot targets and the code that embeds the images. `tests/` holds the unit tests. |
| `docs/course-map/course-map.html` | **Generated.** The Course map: one page with Overview, Diagram, Matrix, Gaps and Documents sections. It is a single self-contained file (about 2 MB): the data, scripts, styles, diagram and screenshots are all inside it. Open it from disk, email it or copy it anywhere; it needs no server, no internet and no other files. It also reads without JavaScript and prints to PDF. |
| `docs/course-map/screenshots/` | **Generated.** The full-size screenshots, one per page and page part. The build shrinks them and embeds them in `course-map.html`, so the HTML file no longer needs this folder. |
| `tools/knowledge-map/screenshots/screenshot-targets.ts` | Where each screenshot is taken: the route, any setup (for example a filled fridge or an open panel) and the part of the page to crop. |
| `docs/course-map/knowledge-map.md` | **Generated.** Coverage per document, a Mermaid diagram and a concept → feature table, ready to paste into the report. |
| `docs/course-map/KNOWLEDGE_MAP_REVIEW.md` | The one-off review from when the map was first extracted. |
| `docs/course-map/COURSE_MAP_HTML_PLAN.md` | The plan and results of the self-contained HTML rework, with before and after screenshots in `course-map-html-plan/`. |

Do not edit the generated files by hand. The next build overwrites them. Features with a screenshot show it instead of their code path; API endpoints and engine parts have no screen, so they still show the file.

## Commands

Run these from the repo root in PowerShell. Run `npm install` once first; it also installs the tools' own packages (`zod`, `typescript` and `@types/node`) into `tools/knowledge-map/node_modules/`. Each command runs the matching script in `tools/knowledge-map/package.json`.

| Command | What it does |
|---|---|
| `npm run check:knowledge-map` | Validates the map and prints the coverage report. Exits with code 1 if anything is wrong. |
| `npm run docs:knowledge-map` | Rebuilds `docs/course-map/course-map.html` and `docs/course-map/knowledge-map.md`. Uses `sharp` from `web/node_modules` to shrink the screenshots. |
| `npm run export:course-map` | The same as `docs:knowledge-map`. |
| `npm run test:knowledge-map` | Runs the unit tests for the validator, coverage, filters, layout and exports. Fails if `course-map.html` refers to anything outside itself (a web address, `localhost` or a relative file) or is missing the data or the diagram. |
| `npm run screenshots:knowledge-map` | Takes the screenshots in Microsoft Edge from the running site (`npm run dev` first). Pass feature ids to retake only those. |
| `npm run typecheck:knowledge-map` | Type-checks the data file and the tools in strict mode. |

`check:knowledge-map` fails on any of these:

- a duplicate document, concept, feature or mapping
- a mapping that points to a concept or feature that does not exist
- a concept with no source, a source that names an unknown document, or a page number beyond the end of the PDF
- a document whose PDF is missing
- a feature that is not `planned` but has no `path`
- a `path` that does not exist, or a `route` that `web/src/app` does not serve

## Terms

- **Document.** One course PDF. `pageCount` is used to check the page numbers.
- **Concept.** One idea from the course. `importance` is `core` (the course puts weight on it) or `supporting`. `type` is `method`, `metric`, `data`, `concept` or `other`. Every concept needs at least one source (a document and its 1-based PDF page numbers).
- **Feature.** One page, part of a page, API endpoint or recommendation engine on the site.
  - `status` is `done`, `placeholder` (works now on preview data) or `planned` (Phase 2, not built yet).
  - `path` is the file, relative to the repo root, for example `web/src/app/pantry/page.tsx`.
  - `route` is the address on the site, for example `/pantry`, `/about#glossary` or `/api/recipes/135599/similar`. Dynamic folders such as `[id]` match any value.
- **Mapping.** A link from a concept to a feature. `relation` is one of these:
  - `implements`: the feature runs the method.
  - `visualises`: the feature shows the idea on screen.
  - `explains`: the feature explains it in words.
  - `evaluates`: the feature measures it.
- **`inferred: true`.** Marks a concept or mapping that was read from context rather than stated on a slide.

## How to update this map

Follow these steps whenever you add or change a feature, or when you find a course idea that the map is missing.

1. Edit `tools/knowledge-map/knowledge-map.ts`.
2. Run `npm run check:knowledge-map` and fix anything it reports.
3. For a new or changed page or page part, add or update its entry in `tools/knowledge-map/screenshots/screenshot-targets.ts` (`npm run test:knowledge-map` fails if one is missing). With `npm run dev` running, run `npm run screenshots:knowledge-map`.
4. Run `npm run docs:knowledge-map` to rebuild the HTML page and the Markdown export.
5. Open `docs/course-map/course-map.html` and check the change in the Matrix or the Diagram.

### Example: add a concept and link it to a feature

Suppose ws_2026_3 explains Jaccard similarity on page 16, and the Cook from your fridge page uses it to break ties. (This is an example only; the map does not contain this concept.)

**Add the concept** to the `concepts` array:

```ts
{
  id: "jaccard-similarity",
  name: "Jaccard similarity on ingredient sets",
  summary: "How much two ingredient lists overlap: the shared ingredients divided by all ingredients in either list.",
  technical: "Jaccard(A, B) = |A ∩ B| / |A ∪ B|",
  type: "method",
  importance: "core",
  sources: [{ document: "ws_2026_3", pages: [16] }],
},
```

**Add the mapping** to the `mappings` array. The feature `page-pantry` already exists:

```ts
{
  concept: "jaccard-similarity",
  feature: "page-pantry",
  relation: "implements",
  note: "Breaks ties between recipes that cover the same share of your ingredients.",
},
```

**If the feature is new,** add it to the `features` array as well. A `placeholder` or `done` feature needs a `path` that exists:

```ts
{
  id: "component-pantry-coverage-bar",
  name: "Ingredient coverage bar",
  kind: "component",
  status: "placeholder",
  path: "web/src/features/pantry/coverage-bar.tsx",
  route: "/pantry",
},
```

Then run:

```powershell
npm run check:knowledge-map
```

```powershell
npm run docs:knowledge-map
```

Use the same id in every place, written as kebab-case. If the check says `Mapping to page-pantry uses unknown concept: jacard-similarity`, the id in the mapping has a typo.

### Remove or rename

- **To remove a feature,** delete its entry and every mapping that uses its id. The check lists the mappings you missed.
- **To rename an id,** search the file for the old id and replace every match.
