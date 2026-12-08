# Role and goal

You are a senior full-stack engineer working in this recommender-system demo (Next.js, TypeScript, Tailwind, shadcn/ui). I've put my course documents in `Requirements/knowledge/` (`ws_2026_1.pdf` … `ws_2026_8.pdf`). I want to **trace every feature of the website back to the course knowledge it demonstrates**, and see the gaps: course concepts that no feature covers, and features that no concept supports.

Build me a **Knowledge Map**: one data file that serves as the source of truth, plus an in-app page with a matrix view, a diagram and a coverage overview, so I can manage the mapping and show it in my presentation.

Follow the existing architecture, conventions, copy rules (plain language, all copy in `src/content/`) and design tokens of this project. Do not change the recommendation features themselves.

---

# Step 1: Extract the knowledge (no UI yet)

1. Read **all eight PDFs** completely. For each one, record its title/topic, and for each **concept** in it record:
   - `id` (a stable slug, e.g. `item-based-cf`), `name`, a one-line plain-language summary, and the technical term
   - `source`: document file + page number(s), so I can find the passage again
   - `type`: one of `method` (algorithm), `metric`, `data` (preprocessing, splitting, sparsity…), `concept` (cold start, explainability, diversity…), or `other`
   - `importance`: `core` if the course emphasises it or it is likely to be graded, otherwise `supporting`
2. Merge duplicate concepts across documents into one concept with several sources.
3. **Inventory the website's features:** pages, key UI components (method selector, explanation text, compare view, metric charts…), API endpoints, and provider methods. For each, record `id`, `name`, `kind` (`page`, `component`, `api`, `provider`), the `route`/file path, and its status: `done`, `placeholder` (Phase 1 sample data) or `planned` (Phase 2).
4. Propose the **mappings** from concept to feature. For each mapping, give the relation (`implements`, `visualises`, `explains`, `evaluates`) and a one-line note explaining *how* the feature demonstrates the concept.
5. Save everything to `src/content/knowledge-map.ts`: typed, validated with Zod, as a single source of truth with no duplicated data anywhere else.
6. **Stop and show me:** the list of concepts by document, the proposed mappings, and a gap list (core concepts with no feature, and features with no concept). Mark anything you inferred rather than read, and wait for my corrections before building the page.

---

# Step 2: Build the Knowledge Map page

Add the route `/knowledge-map` and link it from the "How it works" page and the main navigation (label: **"Course map"**). The page has a header summary followed by three tabs:

1. **Overview**
   - Coverage KPIs: % of core concepts covered, concepts covered, features mapped, open gaps.
   - Coverage per document (`ws_2026_1` … `ws_2026_8`) as a compact bar or progress list.
   - A **Gaps** card with two lists, "Concepts not shown yet" and "Features without a concept". Each entry links to its detail.

2. **Matrix**
   - Concepts as rows (grouped by document or by type) and features as columns. Each cell shows the relation as an icon plus a label, never colour alone.
   - Sticky headers, search, and filters (document, concept type, importance, feature status), with horizontal scrolling on small screens.
   - Clicking a row or cell opens a side panel showing the concept summary, its sources (file + page), the mapped features with notes and links to the live page, and the status.

3. **Diagram**
   - An interactive graph with three columns, **Documents → Concepts → Features**. Use React Flow (`@xyflow/react`) or a similarly light library; tell me first if you want a different one.
   - Node style shows feature status (done / placeholder / planned) and concept importance. Unmapped nodes are visibly highlighted.
   - The diagram supports pan and zoom, fit-to-view, and the same filters as the Matrix. Hovering or selecting a node highlights its connected path. Clicking a node opens the same side panel.
   - Add an **"Export"** button that downloads the current view as PNG and the mapping as Mermaid text, so I can put it into my report and slides.

Requirements for every tab: plain-language labels with technical terms in tooltips, empty and loading states, dark/light mode, keyboard access, WCAG 2.2 AA, and usable at 390 px.

---

# Step 3: Keep it maintainable

- **The page is read-only.** I manage the map by editing `knowledge-map.ts`. Add a short "How to update this map" section to `docs/KNOWLEDGE_MAP.md` with an example of adding a concept and a mapping.
- Add a **validation script and test** (`npm run check:knowledge-map`) that fails when:
  - a mapping references a concept or feature that doesn't exist
  - a feature's route or file path doesn't exist in the codebase
  - a concept has no source
  - IDs are duplicated
  Also print a coverage report to the console.
- Generate `docs/knowledge-map.md` from the data file: a Mermaid diagram plus a concept → feature table, which I can paste into my report. Use a script, not hand-written content.
- Add a line to `CLAUDE.md`: *"When you add or change a feature, update `src/content/knowledge-map.ts` and run `npm run check:knowledge-map`."*

---

# Definition of done

- Every concept in the eight PDFs is in the map with a page-level source. Nothing is invented. Inferred items are marked and have been confirmed by me.
- All three tabs work on real map data, the side panel links to the live features, and the exports work.
- `npm run check:knowledge-map`, lint, typecheck and tests pass. The page has been checked in the browser on desktop and mobile, in light and dark mode.
- `docs/KNOWLEDGE_MAP.md` and the generated `docs/knowledge-map.md` are in place.

Start with Step 1 now.
