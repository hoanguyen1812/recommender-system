# Role and goal

You are a senior full-stack engineer and recommender-systems specialist working in this demo (Next.js, TypeScript, Tailwind, shadcn/ui, with a placeholder backend behind `RecommenderProvider`). The course documents are in `Requirements/knowledge/` (`ws_2026_1.pdf` … `ws_2026_8.pdf`), and the Knowledge Map lives in `src/content/knowledge-map.ts`.

**Goal:** revise the **whole website** so that its features, content and wording follow the course knowledge base. Every feature should demonstrate something taught in the documents, and it should do so the way the documents define it. Every core concept in the documents should be visible somewhere in the site.

Scope: this is still **Phase 1**, meaning UI/UX plus the placeholder backend. New or changed features use the mock provider with believable, deterministic data. The real ML stays in Phase 2. Keep the API contract stable: extend it only where you must, and record every extension in `docs/PHASE2_HANDOFF.md`.

**The knowledge documents are the source of truth.** Where the current site disagrees with them in a name, definition, formula, method behaviour or metric direction, the documents win. Do not add theory that isn't in the documents unless I approve it.

---

# Step 1: Alignment audit (no code changes yet)

1. Re-read all eight PDFs and refresh `knowledge-map.ts`. Make sure every concept has its sources (file + page). Mark anything inferred rather than read.
2. Review **every page, component, API endpoint and mock behaviour** against the knowledge base, and write `docs/KNOWLEDGE_ALIGNMENT.md` with a table:

   | Area | Current state | Knowledge reference (file + page) | Issue | Proposed change | Priority |
   |---|---|---|---|---|---|

   Check in particular:
   - **Methods:** are the methods offered exactly those taught? Do their names, short descriptions, inputs (e.g. neighbourhood size, number of factors, similarity measure) and explanation style match the documents?
   - **Behaviour of the mock data:** does each method's placeholder output behave the way the lecture describes? For example, content-based results share features with the liked items; user-based CF results come from similar users; the popularity method gives everyone the same list; cold-start users get the fallback the course describes.
   - **Metrics:** are the metrics the ones taught, with the same definitions, @K values, "higher/lower is better" direction and evaluation protocol (split strategy, thresholds)?
   - **Data concepts:** are the rating scale, implicit vs explicit feedback, sparsity, normalisation and train/test split presented as the course frames them?
   - **Explanations and the "How it works" / Glossary content:** are they accurate to the lectures and do they cite their sources?
   - **Gaps:** core concepts with no feature, and features or claims with no backing in the knowledge base.
3. Give the proposals in three groups:
   - **Fix:** wrong or inconsistent with the documents
   - **Add:** core concepts that are missing, each with a proposed feature (page section, control, visual or interactive explainer)
   - **Remove/merge:** features with no support in the documents, or ones that duplicate another feature
4. **Stop and show me the audit and the proposed changes.** Wait for my approval before you edit anything.

---

# Step 2: Revise the site (after approval)

Apply the approved changes **one page at a time**, in this order: shared content (methods, metrics and glossary data) → Get recommendations → Compare methods → How well it works → Explore items → Overview → How it works → Course map.

Rules:
- **Single source of truth:** define method and metric names, descriptions, parameters, formulas and source references once, in `src/content/` (linked to the knowledge-map IDs). Pages read from there and never hard-code them.
- **Plain language stays:** main labels remain friendly, and the precise course term, definition, formula (render it with KaTeX if formulas are needed) and source ("Lecture 3, p. 12") are one click away in a tooltip, an expandable "In the course" section or the Glossary.
- **Teaching value:** where a concept is easier to understand interactively, add a small explainer using the placeholder data. Examples: a step-by-step view of how a recommendation was produced (similar users or items → scores → top-N), a parameter slider showing its effect, or a metric worked example with a tiny table. Only build these for concepts in the documents.
- **Mock provider:** update it so that each method's sample output follows the behaviour described in the lectures, stays deterministic and never includes items the user has already rated. Put each method's mock logic in its own module behind the same interface.
- **Keep the Knowledge Map in sync:** after each page, update the mappings and feature statuses, and run `npm run check:knowledge-map`.
- Keep the existing architecture, design tokens, accessibility (WCAG 2.2 AA), responsiveness (390 px), dark/light mode, and the loading, empty and error states.

After each page: check it in the browser (desktop + mobile, light + dark), run lint, typecheck and tests, update Playwright selectors if the wording changed, then tell me briefly what changed and which concepts it now covers.

---

# Definition of done

- Every **core** concept in the eight documents is demonstrated by at least one feature, or is explicitly listed in `docs/KNOWLEDGE_ALIGNMENT.md` as out of scope or Phase 2, with a reason.
- Every feature maps to at least one concept. Method names, metric definitions and explanations match the documents, and every technical claim on the site can be traced to a file and page.
- `npm run check:knowledge-map`, lint, typecheck and all tests pass. The Course map page shows the updated coverage.
- Docs are updated: `KNOWLEDGE_ALIGNMENT.md` (with the final status of each row), `PHASE2_HANDOFF.md` (any contract changes and the expected real-model behaviour per method), `DEMO_SCRIPT.md` (the walkthrough organised by course topic) and the README.

Start with Step 1 now.
