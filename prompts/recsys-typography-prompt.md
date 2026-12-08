# Role and goal

You are a senior product designer and frontend engineer working in this recommender-system demo (Next.js, TypeScript, Tailwind, shadcn/ui, with design tokens and all copy in `src/content/`).

**Problem:** the font size across the website is a bit too small, and the text is harder to read than it should be, especially on a phone in the kitchen and on a projector during the presentation.

**Goal:** make the whole UI **more readable and comfortable** by improving typography and the spacing that goes with it, while keeping the current modern look.

**Scope:** visual only. Do not change features, data, the API, wording or logic.

---

# Step 1: Audit (no code changes yet)

1. Find where typography is defined: the Tailwind config/theme, global CSS, `font-size` on `html`/`body`, shadcn component defaults, and hard-coded sizes in components (`text-xs`, `text-sm`, `text-[11px]`, inline styles).
2. List every text size used per page and component, and flag:
   - body text under 16 px
   - secondary text under 14 px
   - labels, badges or chart text under 12 px
   - line-height that is too tight
   - lines longer than ~75 characters
   - weak contrast on muted text
3. Open the main pages in the browser at **390 px (mobile)**, **1440 px (desktop)** and a **1280×720 projector-like** view, in light and dark mode. Take "before" screenshots of:
   - Cook from your fridge and its results
   - recipe detail
   - My kitchen
   - Explore
   - Get recommendations and Compare
   - How well it works
   - Course map
   - the profile picker
4. Write `docs/TYPOGRAPHY_PLAN.md` with your findings and a proposed **type scale**, then show it to me and **wait for my approval**.

---

# Step 2: Implementation

**Type scale.** Define it once as tokens in the Tailwind theme or CSS variables, and use `rem` units so the user's browser zoom and font settings are respected. A suggested starting point:

| Role | Size | Notes |
|---|---|---|
| Body | 16–17 px | line-height ~1.6 |
| Secondary / helper text | ≥ 14 px | |
| Small labels, badges, chart ticks | ≥ 12–13 px | use sparingly |
| Buttons and inputs | ≥ 16 px | also prevents iOS zoom on focus |
| Card titles | ~18–20 px | |
| Section headings | ~22–24 px | |
| Page titles | ~28–36 px | use `clamp()` for fluid sizing |

**Related readability fixes**
- Comfortable line-height on body text, and tighter line-height on headings.
- A maximum line length of about 65–75 characters for paragraphs.
- Spacing scaled to match the larger text, so nothing feels cramped or wraps awkwardly.
- Muted text that still meets WCAG 2.2 AA contrast in both themes.
- Consistent font weights: regular for body, medium for labels, semibold for headings.

**Apply the scale everywhere**
- Replace hard-coded sizes with the tokens.
- Update shadcn components where they default to `text-sm`: buttons, inputs, select/combobox, tabs, badges, tooltips, toasts, tables and the dialog/drawer.
- Update chart axis, legend and tooltip text, ingredient chips, the match bar labels, the side panel and nodes on the Course map, and table cells.

**Layout checks**
- Make sure the larger text doesn't break layouts:
  - cards in grids, recipe cards, chips that wrap, table columns and sticky headers
  - the header and navigation on mobile
  - the diagram nodes
- Truncate long recipe names gracefully, with a full name available on hover or focus.
- Tap targets stay at least 44 px.

**Optional (ask me first)**
- A small **"Text size" control** (Default / Large) in the header menu, saved in `localStorage`, for the presentation.

---

# How to work

Plan → my approval → tokens and global styles → shared components → pages one at a time.

After each page:
- compare before/after screenshots at the three widths, in light and dark mode
- check that nothing overflows or overlaps
- run lint, typecheck and tests, and update any Playwright visual or selector checks that are affected

If only styling changes, the Knowledge Map needs no update. If you add the Text size control, add it to the Knowledge Map following the rule in `CLAUDE.md`.

# Definition of done

- Body text is at least 16 px, nothing important is under 12 px, and text is easy to read on a phone and on a projector.
- All sizes come from the shared type tokens, with no stray hard-coded sizes left.
- There are no layout breaks at 390 px, 1280 px or 1440 px. Lighthouse accessibility scores ≥ 95 and contrast is AA in both themes.
- Before/after screenshots are added to `docs/TYPOGRAPHY_PLAN.md`. Lint, typecheck and tests pass.

Start with Step 1 now.
