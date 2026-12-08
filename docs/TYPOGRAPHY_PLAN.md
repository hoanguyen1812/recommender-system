# Typography plan

Status: **Implemented.** The scale was approved, then rebalanced after review (see section 10). Sections 1–9 are the original audit and proposal; section 10 is what shipped.

Goal: make the whole UI easier to read on a phone in the kitchen and on a projector, keeping the current look. Visual only: no changes to features, data, API, wording or logic.

---

## 1. Where typography lives today

| Place | What it sets |
|---|---|
| `web/src/app/globals.css` | Tailwind v4 `@theme inline`. Fonts (Geist Sans/Mono) and colours only. **No type scale tokens.** `body` has no font size, so it falls back to the browser's 16 px. |
| `web/src/components/ui/*` (shadcn) | Most components default to `text-sm` (14 px). `Card` sets `text-sm` on its root, so **almost all text inside cards is 14 px**. Badge, tooltip, kbd, chart, select label and command shortcuts are `text-xs` (12 px). Small buttons and toggles use `text-[0.8rem]` (12.8 px). |
| Feature and page components | About 200 hard-coded sizes: `text-sm` ×100, `text-xs` ×56, `text-base` ×20, `text-lg` ×7, `text-xl` ×4, `text-2xl`/`3xl`/`4xl` ×7, `text-[0.8rem]` ×2. No inline `style` font sizes. |
| Charts (`components/ui/chart.tsx`) | Ticks, legend and tooltip inherit `text-xs` (12 px) from `ChartContainer`. |
| Course map (`tools/knowledge-map/styles.ts`) | Separate static page. Body 15 px; chips, labels, table and small text 12 px; diagram nodes 12 px, sub-labels and edge labels 11 px. |

Line-height comes only from Tailwind's per-size defaults (12 px → 1.33, 14 px → 1.43). Paragraph width is only limited in a few places (`max-w-2xl` on page descriptions).

## 2. Measured sizes per page

Count of visible text elements per rendered font size, measured in Chrome at 1440 px (390 px is nearly identical).

| Page | 12–12.8 px | 14 px | 16 px | ≥ 18 px |
|---|---|---|---|---|
| Home + fridge results | **152** | 159 | 24 | 13 |
| Cook from your fridge (`/pantry`) | **56** | 136 | 15 | 4 |
| Recipe detail | **88** | 110 | 12 | 2 |
| My kitchen | 6 | 15 | 3 | 1 |
| Browse recipes (Explore) | 26 | 120 | 3 | 1 |
| Plan your week | **56** | 90 | 10 | 4 |
| Cook for a group | **57** | 89 | 16 | 3 |
| Compare methods | **125** | 56 | 3 | 1 |
| How it works | **75** | 74 | 32 | 7 |
| Course map | **132** | 33 | 96 (15 px) | 5 |

**Takeaway:** body text is effectively 14 px and a large share of the UI is 12 px. 16 px is the exception.

## 3. Findings

### Body text under 16 px
- Everything inside `Card`, `Dialog`, `Sheet`, `Popover`, `Alert` and `Table` is 14 px because the component root sets `text-sm`.
- Recipe steps and ingredients (recipe detail and the fridge drawer), "Uses your …" lines on result cards, the glossary, method descriptions and data limitations on How it works are all 14 px body copy.

### Secondary text under 14 px
- Helper text under fields ("Paste a list with commas…", "These never count as missing…"), method descriptions on Compare, "Per 300 g portion…" nutrition lines, "Used for…" lines on How it works: all 12 px.
- Muted meta on result cards (time, rating, dish type) is 14 px; fine as secondary.

### Labels, badges, chart text under 12 px
- Nothing in the web app is under 12 px. Badges, ingredient chips, match labels, chart ticks/legends/tooltips and the sidebar group labels sit exactly at 12 px, which is hard to read on a projector.
- Course map: diagram sub-labels and edge labels are **11 px** (and shrink further when the diagram scales down on mobile).

### Line-height too tight
- Multi-line 12 px text uses 1.33 line-height (e.g. "These never count as missing…", Compare method descriptions, every "Per 300 g portion…" line, most How it works paragraphs).
- `leading-none` on `Label`, dialog titles and chart tooltip rows; fine for one line, cramped if they wrap.

### Lines longer than ~75 characters
- How it works: up to **164 characters** per line ("Collaborative filtering learns…"), plus 106, 96, 90 and 83 ch paragraphs.
- Recipe detail steps: ~89 ch at 1440 px.
- Page descriptions are capped (`max-w-2xl`) at about 80 ch; slightly long.

### Contrast
Computed from the theme's OKLCH values (WCAG ratio):

| Pair | Light | Dark |
|---|---|---|
| Muted text on background | 5.85 | 7.71 |
| Muted text on card | 6.02 | 7.15 |
| Muted text on muted surface | 5.36 | 6.46 |
| Primary link on card | 5.67 | 8.13 |
| Destructive on card | 4.83 | 6.09 |
| **Inactive tab text (`text-foreground/60`) on tab list** | **4.48 (fails AA)** | 5.86 |

Only the inactive tab label fails, in light mode. Muted colours are otherwise fine, so no palette change is needed.

### Other things seen in the screenshots
- **Pre-existing layout bug:** at 390 px every page is **532 px wide**. The header's right-hand group (profile picker, "Preview data" badge, theme toggle) does not fit and overflows; the badge also wraps onto two lines. Larger text would make this worse, so it must be fixed as part of this work (layout only, no wording change).
- Controls are 36 px high on desktop (`h-9`); touch devices already get 44 px through the `pointer: coarse` rule in `globals.css`.
- Font weights are mixed: card titles are `font-medium`, section headings `font-semibold`, the "What you have" heading in the fridge has no weight set.

## 4. Proposed type scale

Defined once as Tailwind v4 theme tokens in `globals.css` (`--text-*` with matching `--line-height` and weight), in `rem` so browser zoom and font settings still work. Each token becomes a utility (`text-body`, `text-label`, …).

| Token | Role | Size | Line-height | Weight | Replaces |
|---|---|---|---|---|---|
| `text-label` | Badges, chips, chart ticks/legend, kbd, eyebrows, sidebar group labels | 0.8125rem (13 px) | 1.4 | 500 | `text-xs`, `text-[0.8rem]` |
| `text-helper` | Helper text, meta lines, captions, tooltips, table captions | 0.9375rem (15 px) | 1.5 | 400 | most `text-xs` / muted `text-sm` |
| `text-body` | Paragraphs, card content, list items, steps, table cells | 1.0625rem (17 px) | 1.6 | 400 | `text-sm` / `text-base` body |
| `text-control` | Buttons, inputs, select, tabs, toggles, menu items | 1rem (16 px) | 1.5 | 500 (buttons) / 400 (inputs) | `text-sm` on controls |
| `text-card-title` | Card, dialog and drawer titles, recipe names in cards | 1.1875rem (19 px) | 1.35 | 600 | `text-base`/`text-lg` titles |
| `text-section` | Section headings (h2) | 1.4375rem (23 px) | 1.3 | 600 | `text-lg`/`text-xl` |
| `text-stat` | KPI and stat-tile numbers | 1.75rem (28 px) | 1.2 | 600 | `text-xl`/`text-2xl` |
| `text-page` | Page titles (h1) | `clamp(1.75rem, 1.35rem + 1.6vw, 2.25rem)` (28 → 36 px) | 1.15 | 600 | `text-2xl md:text-3xl` |
| `text-display` | Home hero title only | `clamp(2rem, 1.4rem + 2.4vw, 2.75rem)` (32 → 44 px) | 1.1 | 600 | `text-3xl sm:text-4xl` |

Notes:
- Body at 17 px is the top of the requested 16–17 px range; it is what makes the projector view readable. Controls stay at 16 px so they don't feel oversized and iOS doesn't zoom on focus.
- `body` gets `text-body` in `@layer base`, so anything without a token inherits the readable size.
- Paragraph width: a `max-w-prose` (≈ 65 ch) on long-form text (page descriptions, How it works, recipe steps, glossary).

## 5. Related changes

- **Spacing:** card padding 16 → 20 px from `md` up; control heights 36 → 40 px (`h-10`) on desktop, keeping 44 px on touch; badge height 20 → 24 px; chip and list gaps one step larger where text now wraps.
- **Contrast:** inactive tab label from `text-foreground/60` to `text-muted-foreground` (5.36 in light mode).
- **Weights:** 400 body, 500 labels and controls, 600 headings and titles, applied through the tokens.
- **Header on mobile:** fix the 532 px overflow (e.g. profile picker and badge collapse to icon-plus-short-label or move into the mobile menu at < 640 px; no wording change). I'd like your preference here, see question 3.
- **Long recipe names:** clamp to two lines in cards and lists, with the full name in a `title`/tooltip and always on the detail page.
- **Charts:** ticks, legend and tooltip move to `text-label` / `text-helper`; chart heights checked so ticks don't collide.
- **Course map (`tools/knowledge-map/styles.ts`):** same scale as CSS variables: body 15 → 17 px, small/chips/table 12 → 13 px, diagram nodes 12 → 14 px, sub and edge labels 11 → 13 px, drawer headings scaled to match. Diagram node boxes resized in `graph-layout.ts` if labels no longer fit.

## 6. Enforcing "no stray sizes"

Add a small check (a Vitest test or ESLint `no-restricted-syntax` rule) that fails if `text-xs`, `text-sm`, `text-base`, `text-lg`, `text-xl`, `text-[n]xl` or `text-[…px|rem]` appear in `web/src`. That keeps future work on the tokens.

## 7. Implementation order (after approval)

1. Tokens and base styles in `globals.css`; header overflow fix.
2. shadcn components: button, input, textarea, select, tabs, toggle, badge, tooltip, kbd, label, card, dialog, sheet, popover, alert, table, command, chart.
3. Shared feature components (recipe cards, match score, chips, stat tiles, page header, sidebar).
4. Pages one at a time: Cook from your fridge → recipe detail → My kitchen → Browse recipes → Plan your week / Cook for a group → Compare → How it works → Course map.
5. After each page: before/after at 390, 1280×720 and 1440 px in light and dark, overflow check, `npm run lint`, `npm run typecheck`, `npm test`, `npm run e2e` (Playwright selectors and the axe accessibility spec).
6. Final Lighthouse accessibility run (target ≥ 95) and after screenshots added below.

No Knowledge Map update is needed for styling alone. If you want the optional Text size control, it gets added to `knowledge-map.ts` and the screenshot targets per `CLAUDE.md`.

## 8. Questions for you

1. **Approve the scale?** In particular body at **17 px** (vs 16 px) and helper text at **15 px** (vs 14 px).
2. **Text size control:** add the optional Default / Large switch in the header menu (saved in `localStorage`)? With the scale above I don't think the presentation needs it, but it's cheap: "Large" would scale the root font size by 1.125.
3. **Mobile header fix:** move the profile picker and "Preview data" badge into the mobile menu below 640 px, or keep them in the header as icon-only buttons?

## 9. Screenshots

"Before" screenshots are in `docs/typography/before/`, named `<page>-<mobile|projector|desktop>-<light|dark>.jpg` (390×844, 1280×720, 1440×900). Pages: `fridge-results`, `fridge-drawer`, `pantry`, `recipe-detail`, `kitchen`, `explore`, `planner`, `group`, `compare`, `about`, `profile-picker`, `course-map`. 72 files in total.

Examples:
- [Fridge results, projector, light](typography/before/fridge-results-projector-light.jpg)
- [Compare, mobile, dark](typography/before/compare-mobile-dark.jpg)
- [How it works, desktop, light](typography/before/about-desktop-light.jpg)
- [Course map, projector, light](typography/before/course-map-projector-light.jpg)

"After" screenshots will go in `docs/typography/after/` with the same names.

---

## 10. What shipped

### Final type scale

After the first pass, the text felt large next to components that had not grown (icons, nav items, sidebar width). The scale was brought down one step and the components were scaled up to meet it.

| Token | Size | Line-height | Weight | Used for |
|---|---|---|---|---|
| `text-label` | 13 px (0.8125rem) | 1.4 | 500 | Badges, chart ticks, kbd, sidebar group labels, eyebrows |
| `text-helper` | 14 px (0.875rem) | 1.5 | 400 | Helper text, meta lines, chips, tooltips, captions |
| `text-control` | 16 px (1rem) | 1.5 | inherits | Buttons, inputs, selects, tabs, nav items, field labels |
| `text-body` | 16 px (1rem) | 1.6 | 400 | Paragraphs, card content, lists, recipe steps, tables (default on `body`) |
| `text-title` | 18 px (1.125rem) | 1.35 | 600 | Card, dialog and drawer titles, recipe names in cards |
| `text-section` | 22 px (1.375rem) | 1.3 | 600 | Section headings |
| `text-stat` | 26 px (1.625rem) | 1.2 | 600 | KPI and stat-tile numbers |
| `text-page` | 28 → 34 px (`clamp`) | 1.15 | 600 | Page titles |
| `text-display` | 32 → 40 px (`clamp`) | 1.1 | 600 | Home hero title |

Defined once in `web/src/app/globals.css` (`@theme`), in `rem`.

### Components scaled to match
- Icons one step larger everywhere (16 → 18 px in controls and text, 20 px in the sidebar).
- Sidebar 256 → 288 px; nav items taller (`py-2.5`); mobile menu 288 → 320 px.
- Controls 36 → 40 px high (44 px on touch, unchanged); badges 20 → 24 px; card padding 16 → 20 px from `md`; table cells and headers roomier.
- Long recipe names clamp to two lines in result cards, recommendation cards and the Compare lists, with the full name in `title`.
- Paragraphs capped at `max-w-prose` (65 ch): page descriptions, How it works, glossary, recipe steps, empty states.

### Fixes found on the way
- **Mobile header overflow** (pages were 532 px wide at 390 px): the search label truncates, the profile picker shows its icon only and the "Preview data" badge shows its icon only below 640 px. Both keep their accessible names.
- **Inactive tab contrast**: `text-foreground/60` (4.48:1) → `text-muted-foreground` (5.36:1).
- **Class merging**: `cn()` did not know the new size names and dropped either the size or the colour when both were passed (e.g. the pressed preset button lost its white text). `cn` is now created with the type scale registered (`web/src/lib/utils.ts`), and every shadcn component imports it from `@/lib/utils`.
- **Compare tabs** wrap on phones instead of overflowing; **fridge result tabs** stack the count under the label below `xl`.
- **Charts**: axis widths increased for the 13 px ticks.

### Guard rails
`web/src/test/typography.test.ts` fails if a hard-coded size (`text-xs` … `text-9xl`, `text-[…px|rem]`) appears in `web/src`, if a token is missing from the theme, if a size and a colour no longer merge correctly, or if a component imports `cn` directly from the package.

### Course map
`tools/knowledge-map/styles.ts` and `diagram.ts`: body 15 → 17 px, chips/labels/table/cells 11–12 → 13–14 px, diagram nodes 12 → 13 px, sub and edge labels 11 → 12 px, character width and line spacing in the diagram adjusted so labels still fit, overview grid columns set to `minmax(0, 1fr)` so cards can shrink on phones. Another session was rewriting the Course map generator at the same time, so `docs/course-map.html` was last rebuilt **before** the `minmax` fix and still overflows by 62 px at 390 px until it is rebuilt with `npm run docs:knowledge-map`.

### Checks
- `npm run lint` (my files), `npm test`: 779 passed. `npm run e2e`: 46 passed, including the axe accessibility checks on every page in light and dark mode, desktop and mobile.
- No horizontal overflow on any web page at 390, 1280 and 1440 px; no visible text under 12 px.
- Lighthouse was not run (it would need downloading). The axe checks cover the same contrast rules.

### Screenshots
After screenshots are in `docs/typography/after/`, same names as `before/`. Examples:

| Before | After |
|---|---|
| [Fridge results, projector](typography/before/fridge-results-projector-light.jpg) | [Fridge results, projector](typography/after/fridge-results-projector-light.jpg) |
| [Compare, mobile, dark](typography/before/compare-mobile-dark.jpg) | [Compare, mobile, dark](typography/after/compare-mobile-dark.jpg) |
| [Recipe detail, desktop](typography/before/recipe-detail-desktop-light.jpg) | [Recipe detail, desktop](typography/after/recipe-detail-desktop-light.jpg) |
| [How it works, desktop](typography/before/about-desktop-light.jpg) | [How it works, desktop](typography/after/about-desktop-light.jpg) |
