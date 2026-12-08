# Role and goal

You are a senior UX writer and product designer who also writes production-quality Next.js/Tailwind code. The recommender-system demo in this repository works, but it reads like an engineering tool. Several pages use technical terms that ordinary users don't know, and the overall UI/UX needs to be more polished and easier to follow.

Your job is to make the website **easy to understand for someone with no machine-learning background**, while keeping the technical depth available for my professor and classmates. **Do not change** the algorithms, the evaluation numbers, the Python service or the API contract. This task covers wording, presentation and frontend UX only.

Who uses the demo:
- **Primary:** an everyday user who wants to see "what would this system suggest for me, and why?"
- **Secondary:** my professor and classmates, who want to see the methods and metrics. They should reach the details in one click, but the details should not crowd the main screens.

---

# Phase 1: Audit (no code changes yet)

1. Run the app (`npm run dev`), then open **every page and every state** in the browser: loading, empty, error, dark/light mode, and mobile width (~390 px) as well as desktop. Take screenshots.
2. Gather **all user-facing text**: headings, labels, buttons, tooltips, placeholders, chart axes and legends, table headers, toasts, error messages, empty states, page titles and metadata. Include text that the API sends and the UI displays, for example algorithm names and explanation strings.
3. Write `docs/UX_AUDIT.md` containing:
   - **A terminology table** listing each jargon term or unclear phrase, where it appears, the proposed plain-language label, and a short one-sentence helper text. Examples of what to look for: *collaborative filtering, content-based, matrix factorization, SVD, cold start, sparsity, interactions, top-K / K, NDCG, Precision@K, Recall@K, RMSE/MAE, coverage, diversity, score, similarity, user ID / item ID, train/test split, baseline.*
     - Example row: `NDCG@10` → main label **"Ranking quality"**, helper text *"How well the best matches are placed at the top of the list (higher is better)."* The technical name stays visible in a tooltip or the details view.
   - **UX issues by page**, judged against Nielsen's heuristics, visual hierarchy, consistency, feedback, error prevention, accessibility (WCAG 2.2 AA) and responsiveness. Rate each issue's severity (high, medium or low) and propose a fix.
   - **Top 10 improvements**, ordered by how much they help for the effort they take.
4. **Stop and show me the audit.** Wait for my approval of the terminology and the priorities before you change anything.

---

# Language guidelines

- Write in **plain, friendly, active language**. Talk to the user as "you". Aim for about an 8th-grade reading level on the main screens.
- **Name things by what they do for the user, not by how they are built.** For example: "Similar taste" (people like you also liked…) instead of "User-based CF". "Similar items" instead of "Item-based CF". "Most popular" instead of "Popularity baseline". "Number of suggestions" instead of "K". "Match score" instead of "score/similarity". Use names (user name or title) where the data has them, and show IDs only as secondary text.
- **Use progressive disclosure.** Show the plain label first. Put the technical term, its formula or the method detail in a tooltip, an "ⓘ" popover, or a collapsible "How it works" / "For researchers" section. Add a **Glossary** page (or drawer) that defines every technical term once and links to the place where it is used.
- **Make the explanations human.** For example: "Recommended because you rated *Inception* and *Interstellar* highly." Avoid explanations like "score 0.873".
- **Format numbers for people.** Show 0.873 as 87%, or as a label such as High, Medium or Low where that helps. Round sensibly. Always say whether higher or lower is better. Charts need titled axes with units.
- **Make every message useful.** Empty states say what to do next. Errors say what went wrong and how to fix it, with no stack traces or HTTP codes. Buttons use verbs ("Get recommendations", "Compare methods").
- **Keep terms consistent:** each concept gets one name everywhere, as listed in the terminology table. Keep all copy in a central place (for example `src/content/copy.ts` or a messages file, i18n-ready) instead of scattered string literals. Keep the glossary definitions in a single source.

---

# UI/UX improvements (refine them in the audit)

- **First-time experience:** a short welcome or hero on the Overview page that explains in one or two sentences what the demo does, followed by a clear first action ("Pick a user to see their recommendations"). Optionally add a dismissible 3-step guided tour.
- **Navigation and information architecture:** clear page names in plain language, an active state, breadcrumbs or page titles, and a logical order (Explore → Get recommendations → Compare → How well it works → How it works).
- **The Recommend flow:** a clear step order (choose a person → choose a method → choose how many). Each method selector shows a one-line description, and controls have sensible defaults. Put the user's history ("What they liked") clearly next to the suggestions ("What we suggest"), and highlight items that connect the two.
- **Compare page:** align the columns. Highlight items that appear in more than one method with a legend, and add a one-line summary of the differences.
- **Evaluation page:** open with a plain-language summary ("Method X gives the most relevant suggestions overall"). Charts come next, and the full metrics table goes in a "Details" section. Mark the best value in each row.
- **Visual polish:** one consistent spacing scale, type scale and colour tokens. Use clear visual hierarchy (one primary action per screen), cards with images or placeholders where the data allows, and subtle motion that respects `prefers-reduced-motion`. Use skeletons that match the final layout.
- **Accessibility:** colour contrast of at least AA in both themes; information never shown by colour alone; full keyboard navigation with visible focus; labels and ARIA on custom controls (combobox, slider, tabs); alt text; tap targets of at least 44 px.
- **Responsiveness:** every page usable at 390 px, with no horizontal scrolling except inside tables, and tables that scroll or stack properly.
- **Performance feel:** optimistic or instant UI where possible, no layout shift, and keep the previous results visible while new ones load.

---

# Constraints

- Keep the existing stack: Next.js, TypeScript, Tailwind, shadcn/ui. Prefer extending the existing components over adding new libraries. If you think a library is really needed, ask me first.
- Do not change any computed values. Only how they are presented and labelled.
- If the backend returns technical strings (for example algorithm IDs), map them to display labels in the frontend and leave the API unchanged.
- Keep the code clean: reusable components such as `<InfoTip>`, `<MetricCard>`, `<EmptyState>` and `<GlossaryTerm>`, and no duplicated copy.

---

# How to work

1. Audit → wait for my approval (see Phase 1).
2. Build the foundation first: the copy file, the glossary data, the shared components and the design tokens.
3. Then improve **one page at a time**. After each page, check it in the browser (desktop + mobile, light + dark), take before/after screenshots, and run lint, typecheck and tests.
4. Finish with a consistency pass over the whole site. Search the codebase for any leftover jargon from the terminology table.

---

# Definition of done

- No unexplained technical term appears on any main screen. Every technical term has a plain label and is reachable in the glossary or a tooltip.
- Every page has proper loading, empty and error states written in plain language.
- The site passes WCAG 2.2 AA checks: run axe or Lighthouse accessibility and aim for ≥ 95 on every page.
- Lint, typecheck and all existing tests pass. Update any Playwright selectors that depended on the old wording.
- `docs/UX_AUDIT.md` is updated with what changed, plus before/after screenshots. `docs/DEMO_SCRIPT.md` is updated to use the new wording.

Start with Phase 1 now.
