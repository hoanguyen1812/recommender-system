# Role and goal

You are a senior frontend engineer and product designer. Help me, a Master of Computer Science student, build **Phase 1** of a local demo website for a recommender system.

**Phase 1 scope (this task):** deliver the complete **UI/UX** and a **placeholder backend**. The backend serves realistic sample data through the API contract we will keep for good.
**Out of scope:** the real ML backend, meaning the Python models, training and evaluation. That comes in **Phase 2**. Do not build it now. Design everything so that Phase 2 can replace the placeholder **without changing the UI or the API contract**.

Repository context:
- `Requirements/` holds the assignment documents and is the source of truth for *which* methods, metrics and features the UI must show.
- The dataset is one or more **CSV files** (look in `Requirements/`, `data/` or the project root).
- I develop on **Windows**, so all commands must be cross-platform: use npm scripts and no bash-only scripts.

---

# Phase 0: Understand before building (no code yet)

1. Read every file in `Requirements/`. List the recommendation methods, evaluation metrics, pages and features that the UI has to present.
2. Take a quick look at the CSV files: columns, number of rows, and which fields work well as display names (titles, names, genres, images).
3. Write `docs/PHASE1_PLAN.md` containing:
   - the requirements checklist, with each item marked **Phase 1 (UI + placeholder)** or **Phase 2 (real ML)**
   - the page list and the user flow
   - the **API contract**: endpoints, request/response types, error shape
   - the folder structure
   - open questions
4. **Stop and show me the plan.** Wait for my approval.

---

# Architecture: Next.js only for this phase

A single Next.js project: App Router, TypeScript strict, Tailwind CSS, shadcn/ui, lucide-react, TanStack Query, Zod, Recharts (or similar) and `cmdk`. Check the current stable versions; don't rely on memory.

```
/
├─ Requirements/                 # provided, read-only
├─ data/raw/                     # CSVs, never modified
├─ src/
│  ├─ app/                       # pages
│  │  └─ api/*/route.ts          # thin route handlers: validate → call service → respond
│  ├─ server/
│  │  ├─ contracts/              # Zod schemas + TS types = the API contract (shared with UI)
│  │  ├─ providers/
│  │  │  ├─ RecommenderProvider.ts   # interface: the seam for Phase 2
│  │  │  ├─ mock/MockProvider.ts     # Phase 1 placeholder implementation
│  │  │  └─ index.ts                 # picks the provider from env (RECSYS_PROVIDER=mock)
│  │  ├─ services/               # business logic, depends only on the interface
│  │  └─ data/                   # CSV loading + caching (server-only)
│  ├─ features/                  # UI by feature: users, items, recommend, compare, evaluation
│  ├─ components/ui/             # shadcn primitives + shared components
│  ├─ content/                   # all user-facing copy + glossary (single source)
│  └─ lib/                       # api client, formatting, utils
├─ tests/                        # vitest + one Playwright smoke test
└─ docs/
```

**The placeholder backend:**
- `RecommenderProvider` is an interface that covers everything the UI needs, for example `getStats()`, `listUsers()`, `getUser()`, `listItems()`, `getItem()`, `listMethods()`, `recommend(userId, method, count)`, `similarItems(itemId, method, count)`, `compare(userId, methods, count)` and `getEvaluation()`.
- `MockProvider` reads the **real CSV files** (server-side, parsed once and cached) so that the real user and item names appear in the UI. Recommendations, scores, explanations and evaluation metrics are **generated deterministically**: the same input always gives the same output, using seeded randomness or simple rules such as most-popular-in-a-liked-genre, so the demo looks believable and stays repeatable. It never recommends items the user has already rated.
- Methods and metrics shown in the UI are the ones named in `Requirements/`, defined as fixtures in one place.
- Add a small configurable latency (for example 200–600 ms) so that you can see and test the loading states.
- When the mock provider is active, the UI shows a subtle **"Preview data"** badge. It disappears when Phase 2's real provider is configured.
- **Phase 2 readiness:** Phase 2 will add a `PythonProvider` that calls a FastAPI service and implements the same interface. Switching to it must only require an env change, with no edits to pages, components, routes or contracts. Document this in `docs/PHASE2_HANDOFF.md`: the interface, the expected response shapes, and where the Python service plugs in.

Clean-code rules: routes contain no logic; services depend on the interface, not on `MockProvider`; every request and response is validated with Zod; there is one error shape (`{ error: { code, message } }`) and errors in the UI are friendly; no `any`; ESLint + Prettier.

---

# UI/UX: modern, friendly and easy to understand

**Audience:** mainly everyday users with no machine-learning background, and also my professor and classmates, who should reach the technical details in one click.

**Visual style:** a clean SaaS look in the style of Linear, Vercel and Raycast. A neutral palette with one accent colour, generous whitespace, a bento-grid overview, rounded-xl cards with subtle borders, Geist or Inter, dark/light mode, skeleton loaders, and subtle motion that respects `prefers-reduced-motion`. Use consistent spacing, type and colour tokens, and one primary action per screen.

**Pages** (adjust them to the Requirements):
1. **Home / Overview**: a one- or two-sentence explanation of what the demo does, a clear first action ("Pick a person to see their suggestions"), dataset highlights and the most popular items.
2. **Get recommendations**: clear steps (choose a person → choose a method → choose how many). Show "What they liked" next to "What we suggest", with a match score and a human explanation for each suggestion.
3. **Compare methods**: the same person under 2–3 methods side by side, with shared items highlighted and a one-line summary of the differences.
4. **Explore items**: search, an item detail page and similar items.
5. **How well it works**: a plain-language summary first, then charts, then the full metrics table in a "Details" section, with the best value marked.
6. **How it works**: short plain descriptions of each method, a simple architecture diagram, and a **Glossary**.

**Language rules (apply them from the start):**
- Write in plain, friendly, active language and address the user as "you". Name features by what they do for the user: "Similar taste", not "User-based CF"; "Similar items", not "Item-based CF"; "Most popular", not "Popularity baseline"; "Number of suggestions", not "K"; "Match score", not "similarity".
- Use **progressive disclosure:** show the plain label first and put the technical term (NDCG@K, RMSE, collaborative filtering, cold start, sparsity…) in an ⓘ tooltip, in the "How it works" page or in the Glossary. For example, NDCG@10 appears as **"Ranking quality"**, with the note *"How well the best matches are placed at the top (higher is better)."*
- Write human explanations such as "Because you liked *X* and *Y*", not raw numbers. Show scores as percentages or as High, Medium and Low, and always say whether higher or lower is better.
- Empty states say what to do next. Errors explain the problem in plain words. Buttons use verbs.
- Keep **all copy in `src/content/`** (i18n-ready) and give each concept exactly one name everywhere.

**Accessibility and responsiveness:** WCAG 2.2 AA contrast in both themes; information never shown by colour alone; full keyboard navigation with visible focus; ARIA on the combobox, slider and tabs; tap targets of at least 44 px; every page usable at 390 px width.

---

# How to work

1. Phase 0 plan → wait for my approval.
2. Build the foundation: contracts, the provider interface, `MockProvider` with its CSV loading, API routes, the copy/glossary files, design tokens and the layout and navigation.
3. Build **one page at a time**. After each page, run it and check it in the browser (desktop + mobile, light + dark, loading, empty and error states). Then run lint, typecheck and tests, and fix anything that fails before you move on.
4. Finish with a consistency pass: search for leftover jargon on the main screens.

---

# Definition of done

- `npm install` → `npm run dev` brings up the full demo at `http://localhost:3000` with no Python required.
- Every Phase 1 item in the checklist works using the placeholder data, and every page has loading, empty and error states.
- No unexplained technical term appears on the main screens, and the Glossary covers every term.
- Unit tests cover the services and the `MockProvider` (deterministic output, no already-rated items, correct counts) and the route handlers. One Playwright smoke test covers the "Get recommendations" flow. Lint, typecheck and tests all pass, and Lighthouse accessibility scores ≥ 95.
- The docs are in place: a `README.md` (setup, scripts, structure, a Mermaid architecture diagram), `docs/PHASE2_HANDOFF.md` and `docs/DEMO_SCRIPT.md` (a 5–7 minute walkthrough).

Start with Phase 0 now.
