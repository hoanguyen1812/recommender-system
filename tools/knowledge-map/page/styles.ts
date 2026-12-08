const LIGHT_TOKENS = `
  --background: oklch(0.99 0.004 95);
  --foreground: oklch(0.21 0.015 60);
  --card: oklch(1 0 0);
  --primary: oklch(0.5 0.12 152);
  --primary-foreground: oklch(0.985 0.01 152);
  --secondary: oklch(0.96 0.012 95);
  --muted: oklch(0.96 0.01 95);
  --muted-foreground: oklch(0.5 0.02 70);
  --destructive: oklch(0.577 0.215 27);
  --destructive-soft: oklch(0.96 0.03 27);
  --success: oklch(0.55 0.13 152);
  --success-soft: oklch(0.95 0.04 152);
  --placeholder-border: oklch(0.8 0.14 80);
  --placeholder-soft: oklch(0.97 0.04 90);
  --placeholder-strong: oklch(0.52 0.11 70);
  --border: oklch(0.91 0.012 90);
  --input: oklch(0.64 0.015 80);
  --ring: oklch(0.6 0.11 152);
  --nav: oklch(0.99 0.004 95 / 92%);
  --shadow: 0 10px 30px oklch(0.2 0.02 60 / 18%);
  color-scheme: light;
`;

const DARK_TOKENS = `
  --background: oklch(0.17 0.008 70);
  --foreground: oklch(0.95 0.008 90);
  --card: oklch(0.21 0.01 70);
  --primary: oklch(0.74 0.14 152);
  --primary-foreground: oklch(0.2 0.04 152);
  --secondary: oklch(0.26 0.01 70);
  --muted: oklch(0.25 0.01 70);
  --muted-foreground: oklch(0.72 0.015 85);
  --destructive: oklch(0.7 0.19 22);
  --destructive-soft: oklch(0.27 0.06 25);
  --success: oklch(0.72 0.14 152);
  --success-soft: oklch(0.27 0.05 152);
  --placeholder-border: oklch(0.6 0.12 75);
  --placeholder-soft: oklch(0.28 0.05 75);
  --placeholder-strong: oklch(0.8 0.12 80);
  --border: oklch(0.34 0.01 70);
  --input: oklch(0.55 0.01 70);
  --ring: oklch(0.6 0.11 152);
  --nav: oklch(0.17 0.008 70 / 92%);
  --shadow: 0 10px 30px oklch(0 0 0 / 50%);
  color-scheme: dark;
`;

const FONT_STACK = `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`;
const MONO_STACK = `ui-monospace, "Cascadia Mono", Consolas, "SFMono-Regular", Menlo, monospace`;

export const DIAGRAM_CSS = `
.diagram-svg { font-family: ${FONT_STACK}; font-size: 13px; }
.diagram-svg .edge { fill: none; stroke: var(--muted-foreground); stroke-width: 1.2; opacity: 0.5; }
.diagram-svg .edge.source { opacity: 0.3; }
.diagram-svg .edge.visualises { stroke-dasharray: 7 4; }
.diagram-svg .edge.explains { stroke-dasharray: 2 3; }
.diagram-svg .edge.evaluates { stroke-dasharray: 9 3 2 3; }
.diagram-svg .node rect.box { fill: var(--card); stroke: var(--muted-foreground); stroke-width: 1; }
.diagram-svg .node text { fill: var(--foreground); }
.diagram-svg .node .sub { fill: var(--muted-foreground); font-size: 12px; }
.diagram-svg .node .icon-svg { color: var(--muted-foreground); }
.diagram-svg .node-document rect.box { fill: var(--secondary); stroke: var(--foreground); stroke-width: 2; }
.diagram-svg .node-document text { font-weight: 600; }
.diagram-svg .node-document .sub { font-weight: 400; }
.diagram-svg .number circle { fill: var(--foreground); }
.diagram-svg .number text { fill: var(--background); font-weight: 700; }
.diagram-svg .node-concept.core rect.box { stroke: var(--primary); stroke-width: 2; }
.diagram-svg .node-concept.supporting rect.box { stroke-dasharray: 4 3; }
.diagram-svg .node-concept .star { color: var(--primary); fill: var(--primary); }
.diagram-svg .node-feature.done rect.box { fill: var(--success-soft); stroke: var(--success); stroke-width: 1.5; }
.diagram-svg .node-feature.placeholder rect.box { fill: var(--placeholder-soft); stroke: var(--placeholder-border); stroke-width: 1.5; }
.diagram-svg .node-feature.planned rect.box { fill: var(--muted); stroke-dasharray: 4 3; }
.diagram-svg .node-feature.done .status-icon { color: var(--success); }
.diagram-svg .node-feature.placeholder .status-icon { color: var(--placeholder-strong); }
.diagram-svg .node-feature.planned .status-icon { color: var(--muted-foreground); }
.diagram-svg .node.unlinked rect.box { stroke: var(--destructive); stroke-width: 2.5; }
.diagram-svg .node.unlinked .warn { color: var(--destructive); }
.diagram-svg .column-label { fill: var(--muted-foreground); font-size: 16px; font-weight: 600; }
.diagram-svg .edge-label { display: none; }
.diagram-svg .edge-label.on { display: inline; }
.diagram-svg .edge-label rect { fill: var(--card); stroke: var(--primary); }
.diagram-svg .edge-label text { fill: var(--foreground); font-size: 12px; font-weight: 600; }
.diagram-svg.has-active .node:not(.on) { opacity: 0.22; }
.diagram-svg.has-active .edge { opacity: 0.08; }
.diagram-svg.has-active .edge.on { opacity: 1; stroke: var(--primary); stroke-width: 2.2; }
.diagram-svg .node.on rect.box { stroke: var(--ring); stroke-width: 3; }
`;

export const PAGE_CSS = `
:root { ${LIGHT_TOKENS} }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { ${DARK_TOKENS} } }
:root[data-theme="dark"] { ${DARK_TOKENS} }
*, *::before, *::after { box-sizing: border-box; }
[hidden] { display: none !important; }
html { -webkit-text-size-adjust: 100%; }
@media (prefers-reduced-motion: no-preference) { html { scroll-behavior: smooth; } }
html:not(.enhanced) [data-needs-js] { display: none !important; }
body { margin: 0; background: var(--background); color: var(--foreground); font: 17px/1.6 ${FONT_STACK}; }
h1, h2, h3 { text-wrap: balance; }
p { margin: 0; }
a { color: var(--primary); text-underline-offset: 3px; }
button, input, select { font: inherit; color: inherit; }
:focus-visible { outline: 3px solid var(--ring); outline-offset: 2px; }
.icon { width: 16px; height: 16px; flex-shrink: 0; vertical-align: -3px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.icon-sm { width: 14px; height: 14px; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.small { font-size: 15px; line-height: 1.5; }
.muted { color: var(--muted-foreground); }
.block { display: block; }
.nowrap { white-space: nowrap; }
.mono { font-family: ${MONO_STACK}; font-size: 14px; overflow-wrap: anywhere; }
.print-only { display: none; }
.icon-sprite { position: absolute; width: 0; height: 0; overflow: hidden; }
.icon.star, .chip.core .icon { fill: currentColor; }
.skip { position: absolute; left: 16px; top: -64px; z-index: 60; padding: 8px 14px; border-radius: 8px; background: var(--card); box-shadow: var(--shadow); }
.skip:focus { top: 8px; }
.skip-inline { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
.skip-inline:focus { position: static; width: auto; height: auto; clip: auto; align-self: flex-start; }

.shell { max-width: 1320px; margin: 0 auto; padding: 24px 16px 48px; }
@media (min-width: 768px) { .shell { padding: 32px 32px 64px; } }

.page-header { display: flex; flex-direction: column; gap: 20px; }
.title-row { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; justify-content: space-between; }
.title-row > div { flex: 1 1 20rem; min-width: 0; }
.eyebrow { margin-bottom: 4px; font-size: 13px; font-weight: 600; color: var(--muted-foreground); text-transform: uppercase; letter-spacing: 0.06em; }
.page-header h1 { margin: 0; font-size: clamp(30px, 24px + 1.6vw, 40px); line-height: 1.15; letter-spacing: -0.015em; }
.lead { margin-top: 8px; max-width: 60ch; font-size: 19px; line-height: 1.5; color: var(--muted-foreground); }
.generated { display: flex; align-items: center; gap: 6px; margin-top: 8px; font-size: 15px; color: var(--muted-foreground); }
.kpis { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
@media (min-width: 900px) { .kpis { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.kpi { display: flex; flex-direction: column; gap: 2px; min-width: 0; padding: 16px 18px; border: 1px solid var(--border); border-radius: 14px; background: var(--card); }
.kpi-label { font-size: 15px; font-weight: 600; }
.kpi-value { font-size: clamp(28px, 22px + 1.2vw, 34px); line-height: 1.2; font-weight: 650; font-variant-numeric: tabular-nums; }
.kpi.primary .kpi-value { color: var(--primary); }
.kpi.warning .kpi-value { color: var(--destructive); }
.kpi-hint { font-size: 15px; line-height: 1.45; color: var(--muted-foreground); }

.site-nav { position: sticky; top: 0; z-index: 30; margin: 20px -16px 0; padding: 8px 16px; background: var(--nav); backdrop-filter: blur(8px); border-bottom: 1px solid var(--border); }
@media (min-width: 768px) { .site-nav { margin: 24px -32px 0; padding: 8px 32px; } }
.site-nav ul { list-style: none; margin: 0; padding: 0; display: flex; gap: 4px; overflow-x: auto; scrollbar-width: none; }
.site-nav ul::-webkit-scrollbar { display: none; }
.nav-link { display: inline-flex; align-items: center; min-height: 40px; padding: 6px 16px; border: 1px solid transparent; border-radius: 999px; color: var(--muted-foreground); font-size: 16px; font-weight: 600; text-decoration: none; white-space: nowrap; }
.nav-link:hover { color: var(--foreground); background: var(--muted); }
.nav-link.active { color: var(--foreground); background: var(--card); border-color: var(--border); box-shadow: 0 1px 2px oklch(0 0 0 / 8%); }
.notice { margin-top: 16px; padding: 12px 16px; border: 1px solid var(--placeholder-border); border-radius: 12px; background: var(--placeholder-soft); }

main { display: flex; flex-direction: column; gap: 56px; padding-top: 32px; }
main:focus { outline: none; }
.page-section { display: flex; flex-direction: column; gap: 16px; min-width: 0; scroll-margin-top: 72px; }
.section-head h2 { margin: 0; font-size: clamp(24px, 21px + 0.6vw, 28px); line-height: 1.25; }
.section-head p { margin-top: 4px; max-width: 75ch; }
.page-footer { margin-top: 56px; padding-top: 16px; border-top: 1px solid var(--border); }

.card { min-width: 0; padding: 20px; border: 1px solid var(--border); border-radius: 14px; background: var(--card); }
.card h3 { margin: 0 0 14px; font-size: 19px; line-height: 1.35; }
.stack { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 40px; padding: 8px 14px; border: 1px solid var(--border); border-radius: 8px; background: var(--card); cursor: pointer; font-size: 16px; font-weight: 500; white-space: nowrap; }
.button:hover { background: var(--muted); }
.button[disabled] { opacity: 0.6; cursor: progress; }
.button.icon-only { width: 40px; padding: 0; }
.link-button { padding: 0; border: 0; background: none; color: var(--primary); font-weight: 600; text-align: left; cursor: pointer; text-decoration: underline; text-decoration-color: transparent; text-underline-offset: 3px; }
.link-button:hover { text-decoration-color: currentColor; }

.overview-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
@media (min-width: 1024px) { .overview-grid { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); } }
.doc-list, .count-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 14px; }
.doc-row { display: flex; flex-direction: column; gap: 6px; }
.doc-row-top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 12px; align-items: baseline; }
.count-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 6px 12px; }
.count-row .bar { grid-column: 1 / -1; }
.count-row .chip { justify-self: start; }
.count { font-size: 15px; color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
.bar { height: 8px; border-radius: 999px; background: var(--muted); overflow: hidden; }
.bar > span { display: block; height: 100%; border-radius: 999px; background: var(--primary); }

.chip { display: inline-flex; align-items: center; gap: 5px; min-height: 28px; padding: 2px 10px; border: 1px solid var(--border); border-radius: 999px; background: var(--card); font-size: 14px; font-weight: 500; line-height: 1.3; white-space: nowrap; }
.chip.core { border-color: var(--primary); }
.chip.core .icon { color: var(--primary); fill: var(--primary); }
.chip.supporting { border-style: dashed; }
.chip.done, .chip.shown { border-color: var(--success); background: var(--success-soft); }
.chip.placeholder { border-color: var(--placeholder-border); background: var(--placeholder-soft); }
.chip.planned { border-style: dashed; background: var(--muted); }
.chip.unlinked { border-color: var(--destructive); background: var(--destructive-soft); }
.chip.unlinked .icon { color: var(--destructive); }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }

.legend { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px 32px; padding: 16px 20px; border: 1px solid var(--border); border-radius: 14px; background: var(--card); }
@media (min-width: 900px) { .legend { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.legend h3 { margin: 0 0 8px; font-size: 15px; font-weight: 600; }
.legend ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.legend li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; }
.legend-text { flex: 1 1 12rem; font-size: 14px; line-height: 1.45; color: var(--muted-foreground); }
.line-sample { flex-shrink: 0; overflow: visible; }
.line-sample .edge { opacity: 1; stroke: var(--foreground); stroke-width: 2; }

.field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.field label { font-size: 15px; font-weight: 600; }
.field input, .field select { width: 100%; min-width: 0; min-height: 44px; padding: 8px 12px; border: 1px solid var(--input); border-radius: 8px; background: var(--card); font-size: 16px; }
.toolbar { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px 20px; }
.toolbar-group { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 8px; }
.toolbar-group.grow { flex: 1 1 30rem; display: grid; grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr)); gap: 12px; }
.toolbar-label { align-self: center; font-size: 15px; font-weight: 600; color: var(--muted-foreground); }
.toolbar-foot { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 16px; }
.alert { color: var(--destructive); font-size: 15px; }
.alert:empty { display: none; }

.diagram-frame { position: relative; overflow: auto; border: 1px solid var(--border); border-radius: 14px; background: var(--background); overscroll-behavior: contain; }
.diagram-frame svg.diagram-svg { display: block; }
html:not(.enhanced) .diagram-frame svg.diagram-svg { width: 100%; height: auto; }
html.enhanced .diagram-frame { height: min(78vh, 960px); min-height: 360px; cursor: grab; }
html.enhanced .diagram-frame.panning { cursor: grabbing; user-select: none; }
.diagram-svg .node { cursor: pointer; }
.diagram-svg .node:focus { outline: none; }
.diagram-svg .node:focus-visible rect.box { stroke: var(--ring); stroke-width: 4; }
.empty-note { padding: 32px 16px; text-align: center; color: var(--muted-foreground); }

.filters { display: flex; flex-direction: column; gap: 12px; }
.filter-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: 12px; }
.search-field { grid-column: 1 / -1; }
@media (min-width: 1100px) { .search-field { grid-column: span 2; } }
.filters-foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; min-height: 40px; }
.empty { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 32px 16px; text-align: center; border: 1px dashed var(--border); border-radius: 14px; }

.matrix-scroll { max-height: 78vh; overflow: auto; border: 1px solid var(--border); border-radius: 14px; background: var(--card); overscroll-behavior: contain; }
.matrix { border-collapse: separate; border-spacing: 0; font-size: 15px; }
.matrix th, .matrix td { border-bottom: 1px solid var(--border); }
.matrix td, .matrix thead th + th { border-left: 1px solid var(--border); }
.matrix thead th { position: sticky; top: 0; z-index: 2; background: var(--card); vertical-align: bottom; }
.matrix thead th.corner { left: 0; z-index: 3; padding: 10px; text-align: left; font-size: 15px; min-width: 13rem; max-width: 13rem; }
.matrix .feature-head { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 6px; width: 100%; height: 188px; padding: 8px 4px; border: 0; background: none; cursor: pointer; }
.matrix .feature-head:hover { background: var(--muted); }
.matrix .feature-head.unlinked { background: var(--destructive-soft); }
.matrix .feature-head .status-done { color: var(--success); }
.matrix .feature-head .status-placeholder { color: var(--placeholder-strong); }
.matrix .feature-head .status-planned { color: var(--muted-foreground); }
.matrix .feature-head .warn { color: var(--destructive); }
.matrix .vertical { writing-mode: vertical-rl; transform: rotate(180deg); max-height: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; font-weight: 500; line-height: 1.25; }
.matrix tbody th { position: sticky; left: 0; z-index: 1; padding: 0; background: var(--card); text-align: left; font-weight: 400; min-width: 13rem; max-width: 13rem; }
@media (min-width: 640px) { .matrix tbody th, .matrix thead th.corner { min-width: 19rem; max-width: 19rem; } }
.matrix .group-row th { padding: 0; background: var(--muted); font-weight: 600; max-width: none; }
.matrix .group-row span { position: sticky; left: 0; display: inline-block; padding: 8px 10px; }
.matrix .concept-head { display: flex; align-items: flex-start; gap: 6px; width: 100%; padding: 8px 10px; border: 0; background: none; text-align: left; cursor: pointer; font-weight: 500; line-height: 1.35; }
.matrix .concept-head:hover, .matrix tbody tr:hover td { background: var(--muted); }
.matrix .concept-head.unlinked { background: var(--destructive-soft); }
.matrix .concept-head .star { margin-top: 3px; color: var(--primary); fill: var(--primary); }
.matrix .concept-head .spacer { width: 14px; flex-shrink: 0; }
.matrix .concept-head .warn { margin-top: 3px; color: var(--destructive); }
.matrix .concept-head .name { flex: 1; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.matrix td { padding: 0; min-width: 40px; }
.matrix .cell { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; width: 100%; min-height: 44px; padding: 4px; border: 0; background: color-mix(in oklch, var(--primary) 14%, var(--card)); cursor: pointer; font-size: 13px; font-weight: 600; line-height: 1.1; }
.matrix .cell:hover { background: color-mix(in oklch, var(--primary) 28%, var(--card)); }

.gaps { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
@media (min-width: 900px) { .gaps { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.gap-card { display: flex; flex-direction: column; gap: 4px; }
.gap-card .gap-title { display: flex; align-items: center; gap: 8px; margin: 0; }
.gap-title .icon { color: var(--destructive); }
.gap-list { list-style: none; margin: 10px 0 0; padding: 0; max-height: 34rem; overflow-y: auto; border-top: 1px solid var(--border); }
.gap-list li { display: flex; flex-direction: column; gap: 4px; padding: 10px 2px; border-bottom: 1px solid var(--border); }
.gap-item { padding: 0; border: 0; background: none; color: var(--foreground); text-align: left; cursor: pointer; font-size: 16px; }
.gap-item:hover strong { color: var(--primary); text-decoration: underline; text-underline-offset: 3px; }
.gap-source { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; font-size: 15px; color: var(--muted-foreground); }

.table-scroll { overflow-x: auto; border: 1px solid var(--border); border-radius: 14px; background: var(--card); }
.data-table { width: 100%; border-collapse: collapse; font-size: 16px; }
.data-table th, .data-table td { padding: 12px 14px; border-bottom: 1px solid var(--border); text-align: left; vertical-align: top; }
.data-table thead th { font-size: 15px; font-weight: 600; color: var(--muted-foreground); background: var(--muted); }
.data-table tbody tr:last-child td { border-bottom: 0; }
.data-table .num { text-align: right; font-variant-numeric: tabular-nums; }
.documents-table td .bar { margin-top: 6px; min-width: 6rem; }

dialog.drawer { margin: 0 0 0 auto; width: min(30rem, 100vw); max-width: 100vw; height: 100dvh; max-height: 100dvh; padding: 0; border: 0; border-left: 1px solid var(--border); background: var(--card); color: var(--foreground); box-shadow: var(--shadow); overscroll-behavior: contain; }
dialog.drawer::backdrop { background: oklch(0 0 0 / 35%); }
.drawer-inner { display: flex; flex-direction: column; gap: 20px; padding: 20px 20px 40px; }
.drawer-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
.drawer-head h2 { margin: 2px 0 6px; font-size: 24px; line-height: 1.3; }
.summary { font-size: 17px; line-height: 1.55; }
.details-body { display: flex; flex-direction: column; gap: 20px; }
.details-body section h3 { margin: 0 0 8px; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted-foreground); }
.details-body ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.sources li { display: flex; gap: 8px; }
.sources .icon { margin-top: 4px; color: var(--muted-foreground); }
.facts { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 6px 12px; margin: 0; }
.facts dt { font-size: 15px; font-weight: 600; color: var(--muted-foreground); }
.facts dd { margin: 0; }
.link-card { display: flex; flex-direction: column; gap: 8px; padding: 14px; border: 1px solid var(--border); border-radius: 12px; }
.concept-list li { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 6px 12px; }

.shot { position: relative; display: block; width: 100%; padding: 0; border: 1px solid var(--border); border-radius: 10px; overflow: hidden; background: var(--background); cursor: zoom-in; }
.shot img { display: block; width: 100%; height: auto; max-height: 360px; object-fit: cover; object-position: top left; }
.shot.thumb img { max-height: 150px; }
.shot-hint { position: absolute; right: 8px; bottom: 8px; display: inline-flex; align-items: center; gap: 4px; padding: 3px 10px; border-radius: 999px; background: oklch(0.2 0.01 70 / 82%); color: oklch(0.98 0 0); font-size: 13px; font-weight: 600; }
.shot:hover .shot-hint, .shot:focus-visible .shot-hint { background: oklch(0.2 0.01 70); }

dialog.viewer { width: 100vw; max-width: 100vw; height: 100dvh; max-height: 100dvh; margin: 0; padding: 0; border: 0; background: oklch(0.14 0.005 70 / 97%); color: oklch(0.97 0 0); }
dialog.viewer[open] { display: flex; flex-direction: column; }
dialog.viewer::backdrop { background: oklch(0 0 0 / 60%); }
.viewer-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; padding: 10px 16px; border-bottom: 1px solid oklch(1 0 0 / 14%); }
.viewer-title { flex: 1 1 12rem; min-width: 0; font-size: 18px; font-weight: 600; }
.viewer-position { color: oklch(0.85 0 0); }
.viewer-actions { display: flex; gap: 8px; }
.viewer .button { border-color: oklch(1 0 0 / 22%); background: oklch(1 0 0 / 8%); color: inherit; }
.viewer .button:hover { background: oklch(1 0 0 / 18%); }
.viewer-stage { flex: 1; min-height: 0; display: grid; place-items: center; padding: 16px; overflow: auto; }
.viewer-stage img { max-width: 100%; max-height: 100%; object-fit: contain; border-radius: 6px; box-shadow: 0 8px 40px oklch(0 0 0 / 50%); cursor: zoom-in; }
.viewer-stage.actual { place-items: start; }
.viewer-stage.actual img { max-width: none; max-height: none; cursor: zoom-out; }
.viewer-help { padding: 6px 16px 12px; text-align: center; color: oklch(0.85 0 0); }
@media (max-width: 640px) { .viewer-help { display: none; } }

${DIAGRAM_CSS}

@media print {
  :root:not([data-print]) { ${LIGHT_TOKENS} }
  @page { size: A4; margin: 12mm; }
  body { font-size: 11pt; line-height: 1.45; background: #fff; }
  .shell { max-width: none; padding: 0; }
  .site-nav, .skip, .skip-inline, .toolbar, [data-needs-js], dialog, .screen-only, #theme-toggle, noscript { display: none !important; }
  .print-only { display: block; }
  main { gap: 10mm; padding-top: 6mm; }
  .page-section { gap: 4mm; }
  .card, .kpi, .legend, .link-card, .data-table tr { break-inside: avoid; }
  .kpis { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .overview-grid { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); }
  .gaps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  #diagram { break-before: page; break-after: page; }
  .diagram-frame { height: auto !important; overflow: visible; border: 0; }
  .diagram-frame svg.diagram-svg { width: 100% !important; height: 205mm !important; }
  .legend { grid-template-columns: repeat(3, minmax(0, 1fr)); padding: 3mm; font-size: 9pt; }
  .gap-list { max-height: none; overflow: visible; }
  .table-scroll { overflow: visible; border: 0; }
  .data-table { font-size: 9.5pt; }
  .data-table th, .data-table td { padding: 1.5mm 2mm; }
  .data-table thead { display: table-header-group; }
  .print-only h3 { margin: 0 0 3mm; font-size: 13pt; }
  a, .link-button, .gap-item { color: inherit; text-decoration: none; }
  .page-footer { margin-top: 8mm; }
}
`;
