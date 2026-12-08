# Phase 1 plan (gap analysis)

**Status: approved 2026-12-04.** No mock provider (D41). Prettier is added (D42). SQLite storage is planned for Phase 2 (D43, see [`PHASE2_PLAN.md`](PHASE2_PLAN.md)). The copy and accessibility gaps go through the UX audit (`recsys-ux-copy-prompt.md`, `docs/UX_AUDIT.md`), followed by the Playwright smoke test, README, DEMO_SCRIPT and the handoff notes. **Phase 1 finished 2026-12-04.**

**Update 2026-12-04 (D47):** all ML work moved to Phase 2. The Python service, the data and the Evaluation page are archived in `D:\Projects\recommender-system-phase2-archive\`, and the app now runs as a preview with a sample of recipes and a **Preview data** badge (this reverses D41 and Q1 below). Everything about the ML service, the evaluation and SQLite is in [`docs/PHASE2_PLAN.md`](PHASE2_PLAN.md). The rest of this file is the plan as approved and is kept as a record.

Source prompt: `recsys-phase1-prompt.md`. Source of truth: `Requirements/` (see `REQUIREMENTS_SUMMARY.md`).

## Where the project already is

The prompt assumes nothing has been built yet: Phase 1 is the UI plus a mock backend, and Phase 2 is the real ML. That is not the case here. `recsys-demo-prompt.md` (M1–M6) has already delivered both phases:

- **Real ML (the prompt's Phase 2):** `ml/` (Python, FastAPI on :8000). It contains the knowledge-based, content-based and hybrid models, baselines, the planners, the evaluation runner and `evaluation.json`. There are 127 pytest tests.
- **UI (the prompt's Phase 1):** `web/` (Next.js 16.5, BFF routes under `/api/*`). It has nine pages with loading, empty and error states, dark mode, ⌘K and 390 px layouts. There are 74 Vitest tests.

So this plan lists only what the phase-1 prompt asks for that is **not built yet**, and where the prompt **conflicts** with the Requirements or the data.

## Conflicts (the Requirements and the data win)

| # | Prompt says | Reality | Resolution |
|---|---|---|---|
| C1 | Build a Next-only mock now; real ML later | The real ML is built and wired up | Keep the real backend as the default. The mock provider is optional (see Q1) |
| C2 | Users, rating history, "pick a person", "never recommend already-rated items", "Similar taste" (CF) | The dataset has **no users or interactions**: one `avg_rating` per recipe, and `cook_id` is the author. CF is out of scope (decided 2026-12-03) | Keep the use-case pages with presets instead of people. The "What they liked → What we suggest" layout becomes "What you have / your limits → What we suggest" |
| C3 | A single Next project at the root with `src/server/providers/*` | The project is `web/` (Next) + `ml/` (Python), and `web/src/lib/server/backend.ts` is the seam to FastAPI | Keep the layout. If we build the mock, the provider seam goes into `web/src/lib/server/` |
| C4 | Methods: CF, popularity, … | The methods are those in `methods.txt` and the proposal: knowledge-based, content-based, hybrid, plus random and top-rated baselines | No change |
| C5 | Metrics including RMSE | There are no per-user ratings, so RMSE/MAE are out of scope | The Glossary explains why |

## Requirements checklist

"Done" = built and tested in M1–M6. "Gap" = still to do.

| Item | Phase | Status |
|---|---|---|
| UC1–UC4 pages, KB/CB/hybrid, relaxations, explanations (R1–R11) | Phase 2 (real ML) + Phase 1 (UI) | Done |
| Evaluation: NDCG@10, HitRate, MRR, Recall, coverage, diversity, seeds, Wilcoxon, segments (R12–R15) | Phase 2 | Done |
| Pages: Overview, use cases, Explore + detail + similar, Compare, Evaluation, About (R16) | Phase 1 | Done (copy gaps below) |
| One API contract, Zod-validated BFF, one error shape (R17) | Phase 1 | Done |
| Plain-language copy kept in `src/content/`, one name per concept | Phase 1 | **Gap** |
| Glossary covering every technical term, plus ⓘ tooltips (progressive disclosure) | Phase 1 | **Gap** |
| Overview hero (1–2 sentences) + one clear first action | Phase 1 | **Gap** |
| Evaluation: plain summary first, then charts, then a collapsible "Details" table with the best value marked | Phase 1 | **Partial**: the best value is marked, but there is no plain summary or collapsed details |
| Tap targets ≥ 44 px, Lighthouse accessibility ≥ 95 on every page | Phase 1 | **Gap**: not measured; shadcn `sm` controls are 32 px |
| Subtle motion that respects `prefers-reduced-motion` | Phase 1 | **Gap**: CSS transitions only, no motion library (D37) |
| ESLint + **Prettier** | Phase 1 | **Gap**: Prettier is not set up |
| Mock provider + "Preview data" badge; `npm run dev` works with no Python | Phase 1 | **Gap**: see Q1 |
| One Playwright smoke test ("Get recommendations" flow) | Phase 1 | **Gap** (it was already planned for M7) |
| `README.md` (Mermaid), `docs/DEMO_SCRIPT.md`, `docs/PHASE2_HANDOFF.md` | Phase 1 | **Gap** (README and DEMO_SCRIPT were already planned for M7) |

## Pages and user flow (existing pages, gaps in bold)

1. **Overview `/`**: KPIs, charts and top-rated recipes. **Add a hero and one primary action: "Plan your week".**
2. **Get recommendations**: `/planner` (UC1, the hero page), `/pantry` (UC2) and `/group` (UC4). Each one already has presets, steps and explanations. **Relabel the steps in plain words.**
3. **Compare `/compare`**: 2–3 algorithms side by side, with shared items highlighted and a one-line summary. Done.
4. **Explore `/recipes`, `/recipes/[id]`**: search, filters, detail and "More like this". Done.
5. **How well it works `/evaluation`**: **add a plain summary first, then charts, then the Details table.**
6. **How it works `/about`**: method cards and the "why no CF" note. **Add the Glossary and a simple architecture diagram.**

Flow: Overview → Plan your week (or Pantry or Group) → open a recipe → More like this → Compare → How well it works → How it works.

## API contract

There is no change: it is the one in `DECISIONS.md` and `web/src/lib/api/schema.d.ts`, generated from FastAPI's OpenAPI.

- **Endpoints:** `/stats`, `/recipes`, `/recipes/{id}`, `/recipes/{id}/similar`, `/ingredients`, `/algorithms`, `/recommendations/pantry`, `/recommendations/constraints`, `/plans/weekly`, `/plans/group`, `/evaluation`.
- **Errors:** `{ error: { code, message } }`.

A mock provider, if we build one, would implement the same contract.

## Folder changes

```
web/src/content/        copy.ts (all page copy), glossary.ts (one definition per term), labels.ts (algorithm/metric display names)
web/src/components/     info-tip.tsx, glossary-term.tsx, metric-card.tsx
web/src/lib/server/     provider.ts (interface) + python-provider.ts (today's backend.ts) + mock-provider.ts   ← only if Q1 = build
web/e2e/                smoke.spec.ts (Playwright)
docs/                   PHASE1_PLAN.md, PHASE2_HANDOFF.md (or an "Architecture" README section), DEMO_SCRIPT.md
```

## Overlap with `recsys-ux-copy-prompt.md`

You queued that prompt next. It asks for the same copy file, glossary, ⓘ tooltips, plain labels, 44 px targets and Lighthouse ≥ 95, preceded by a full audit (`docs/UX_AUDIT.md`). **Proposal:** do the copy and accessibility gaps above **once**, through that prompt's audit, rather than twice. That leaves these items as phase-1-only work: the mock provider (Q1), Prettier, the Playwright smoke test, the README, DEMO_SCRIPT and the handoff doc.

## Phase 2

Moved to [`docs/PHASE2_PLAN.md`](PHASE2_PLAN.md), which now holds the SQLite plan, the ML service and the evaluation.

## Open questions

1. **Mock provider.** `npm run dev` currently needs `uv` and Python. A TypeScript mock that answers all 11 endpoints means re-implementing the filtering, coverage, similarity, the greedy planner and relaxations: a second implementation to keep in step with the real one. **Recommendation: skip it.** The real backend runs offline, and the prompt's reason for the mock (no ML yet) no longer applies.
2. **Prettier.** Adding it reformats every web file once. Is that OK?
3. **Order.** UX audit first (it covers most of the gaps), then Playwright, README, DEMO_SCRIPT and the handoff doc?
