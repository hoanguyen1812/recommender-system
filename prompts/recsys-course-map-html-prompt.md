# Role and goal

You are a senior frontend engineer and information designer working in this recommender-system demo (Next.js, TypeScript, Tailwind, shadcn/ui, design tokens, Knowledge Map data in `src/content/knowledge-map.ts`, Course map page at `/knowledge-map`, generated docs in `docs/`).

There is a **Course map HTML file**: the exported or generated standalone version of the Course map that I open and share outside the running app. It has two problems:
1. **The image preview is not available.** The diagram picture doesn't show when I open the file.
2. **The UI/UX is weak.** It is hard to read, navigate and present.

**Goal:** make the Course map HTML file **work reliably anywhere** (double-clicked from disk, attached to an email, opened on another computer with no internet) and make it **clear, attractive and easy to use**.

**Scope:** only the Course map HTML file and the script that generates it. The Knowledge Map data, other pages, the API and the ML stay unchanged.

---

# Step 1: Reproduce and diagnose (no fixes yet)

1. Find the HTML file and **how it is produced**: the export button on the Course map page, a generation script (for example `docs/knowledge-map.html` from `npm run check:knowledge-map` or a generator), or a hand-written file.
2. Open it the way I would:
   - **double-clicked from disk** (`file://`)
   - in Chrome and Edge on Windows
   - **with the network turned off**
   - with the dev server stopped

   Read the console and network errors and take screenshots.
3. Find the exact cause of the missing image preview. Common causes:
   - image or script paths relative to the wrong folder, or absolute `/` paths that only work on the dev server
   - links to `localhost`
   - a PNG that was never generated, or was generated to a different location
   - Mermaid or React Flow loaded from a CDN, which fails offline
   - `fetch()` of a JSON file, which is blocked on `file://`
   - Mermaid syntax errors that stop the render
   - SVG with external fonts or styles
   - `<img>` pointing to a blob URL that has expired
4. Write a short `docs/COURSE_MAP_HTML_PLAN.md` with:
   - the root cause or causes, with evidence
   - the fix approach
   - the proposed UI/UX improvements, as a sketch of the layout
5. **Show me the diagnosis and plan, and wait for my approval.** If "image preview" could mean something other than the diagram (for example thumbnails of the PDF source pages), ask me which one I mean.

---

# Step 2: Fix the preview so it always works

- **The file is fully self-contained:** a single HTML file with no external requests.
  - Inline the CSS and JS.
  - Embed the data as a JSON `<script type="application/json">` block, not a `fetch` call.
  - Embed images as inline **SVG**, or as base64 data URIs if they must be raster.
  - Bundle or inline any diagram library, or better, **pre-render the diagram to SVG at generation time** so nothing needs to render in the browser just to show the picture.
  - Use system fonts or embed the font.
- **Provide a fallback:** if the interactive part fails, the static SVG diagram and the tables still show. Add a `<noscript>` message as well.
- **Generate it from the data** with one script, for example `npm run export:course-map` → `docs/course-map.html`. Make the in-app **"Export HTML"** button use the same generator, so the two can never drift apart. No hand-edited HTML.

---

# Step 3: Improve the UI/UX

Match the app's visual style (design tokens, type scale ≥ 16 px body, dark/light mode following `prefers-color-scheme` plus a toggle) and keep it readable on a laptop, a projector and a phone.

- **Header:** the title, a one-line explanation of what the map shows, the date it was generated, and coverage KPIs (core concepts covered %, concepts, features, open gaps).
- **Sticky navigation:** Overview · Diagram · Matrix · Gaps · Documents, with smooth scrolling and the active section highlighted.
- **Diagram:**
  - a clean left-to-right **Documents → Concepts → Features** layout without crossing clutter
  - a clear legend (feature status: done / placeholder / planned; concept importance; relation type)
  - zoom and pan with a fit-to-view button, and a **"Download PNG/SVG"** button
  - hovering or focusing a node highlights its links
  - long labels wrap or truncate with the full text on hover
- **Matrix:**
  - sticky row and column headers, and icon + label cells (never colour alone)
  - filters by document, concept type, importance and feature status, plus a search box
  - horizontal scrolling on small screens
- **Gaps:** two clear lists, "Concepts not shown yet" and "Features without a concept", each with its source.
- **Detail view:** clicking a concept or feature opens a panel with its plain-language summary, the course term, sources (file + page), the mapped items with notes, and the status.
- **Print-friendly:** a print stylesheet so I can save the page as a PDF for my report, with the diagram on its own page and readable tables.
- **Accessibility:** WCAG 2.2 AA contrast, keyboard navigation, visible focus, ARIA labels on the controls, and a text alternative for the diagram (the Matrix and Gaps sections serve as one).

Keep the file reasonably small. If it goes over ~2 MB, tell me why.

---

# How to work

Diagnose → my approval → self-contained generator and fallback → layout and styling → diagram → matrix and filters → gaps and detail panel → print styles.

After each step:
- open the generated file **from disk with the network off** in Chrome and Edge, at 390 px, 1280 px and 1440 px, in light and dark mode
- take screenshots and check that the console has no errors
- run lint, typecheck and tests

Add a test that fails if the generated HTML contains any `http(s)://`, `localhost` or relative asset references, or if it is missing the embedded data and the diagram SVG.

Knowledge Map rule: if you add or change files or features (the generator script, the export button), update `src/content/knowledge-map.ts` and run `npm run check:knowledge-map`, as described in `CLAUDE.md`.

# Definition of done

- Double-clicking `docs/course-map.html` with no internet and no dev server shows the full diagram and all sections, in Chrome and Edge.
- The in-app export and the npm script produce the same file, generated from the Knowledge Map data.
- The page is readable and easy to navigate on a laptop, a projector and a phone. It prints cleanly to PDF and has no console errors.
- The plan document includes the root cause and before/after screenshots. Lint, typecheck, tests and `check:knowledge-map` pass.

Start with Step 1 now.
