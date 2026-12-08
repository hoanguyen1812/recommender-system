import type { KnowledgeMap } from "../knowledge-map.ts";
import {
  CONCEPT_TYPE_COPY,
  CONCEPT_TYPE_ORDER,
  COURSE_MAP_COPY,
  fillTemplate,
  IMPORTANCE_COPY,
  RELATION_COPY,
  RELATION_ORDER,
  STATUS_COPY,
  STATUS_ORDER,
} from "./copy.ts";
import { type Child, el, icon, iconSprite, type SafeHtml } from "./html.ts";
import {
  ALL,
  coverageByDocument,
  coverageSummary,
  DEFAULT_FILTERS,
  DIAGRAM_MODES,
  diagramFilters,
  fileName,
  filterMap,
  findGaps,
  percent,
} from "../core/model.ts";
import { diagramMarkup } from "./render-diagram.ts";
import { matrixMarkup } from "./render-matrix.ts";
import {
  documentLabel,
  documentNumber,
  legend,
  openButton,
  relationChip,
  sourceText,
  statusChip,
} from "./render-parts.ts";

export const SECTION_IDS = ["overview", "diagram", "matrix", "gaps", "documents"] as const;
export const DEFAULT_DIAGRAM_MODE = "shown";

const copy = COURSE_MAP_COPY;

function sectionHead(id: string, title: string, description: string, ...extra: Child[]): SafeHtml {
  return el(
    "div",
    { class: "section-head" },
    el("h2", { id: `${id}-title` }, title),
    el("p", { class: "muted" }, description),
    extra,
  );
}

function pageSection(id: string, ...children: Child[]): SafeHtml {
  return el("section", { id, class: "page-section", "aria-labelledby": `${id}-title` }, children);
}

function kpi(label: string, value: string | number, hint: string, variant = ""): SafeHtml {
  return el(
    "li",
    { class: `kpi ${variant}`.trim() },
    el("span", { class: "kpi-label" }, label),
    el("span", { class: "kpi-value" }, value),
    el("span", { class: "kpi-hint" }, hint),
  );
}

function header(map: KnowledgeMap, generatedOn: string): SafeHtml {
  const summary = coverageSummary(map);
  const gaps = findGaps(map);
  const kpis = copy.kpis;
  return el(
    "header",
    { class: "page-header" },
    el(
      "div",
      { class: "title-row" },
      el(
        "div",
        {},
        el("p", { class: "eyebrow" }, copy.eyebrow),
        el("h1", {}, copy.title),
        el("p", { class: "lead" }, copy.lead),
        el("p", { class: "generated" }, icon("calendar-clock", "icon icon-sm"), fillTemplate(copy.generated, { date: generatedOn })),
      ),
      el(
        "button",
        { type: "button", class: "button", id: "theme-toggle", "data-needs-js": true },
        icon("moon"),
        el("span", {}, copy.theme.toDark),
      ),
    ),
    el(
      "ul",
      { class: "kpis", "aria-label": kpis.label },
      kpi(
        kpis.corePercent.label,
        `${summary.corePercent}%`,
        fillTemplate(kpis.corePercent.hint, { covered: summary.coreCovered, total: summary.coreTotal }),
        "primary",
      ),
      kpi(
        kpis.concepts.label,
        summary.conceptsCovered,
        fillTemplate(kpis.concepts.hint, { covered: summary.conceptsCovered, total: summary.conceptsTotal }),
      ),
      kpi(
        kpis.features.label,
        summary.featuresMapped,
        fillTemplate(kpis.features.hint, { mapped: summary.featuresMapped, total: summary.featuresTotal }),
      ),
      kpi(
        kpis.gaps.label,
        summary.openGaps,
        fillTemplate(kpis.gaps.hint, { concepts: gaps.concepts.length, features: gaps.features.length }),
        "warning",
      ),
    ),
  );
}

function navigation(): SafeHtml {
  return el(
    "nav",
    { class: "site-nav", "aria-label": copy.nav.label },
    el(
      "ul",
      {},
      SECTION_IDS.map((id) => el("li", {}, el("a", { href: `#${id}`, class: "nav-link", "data-section": id }, copy.nav[id]))),
    ),
  );
}

function meter(value: number, total: number, label: string): SafeHtml {
  return el(
    "div",
    { class: "bar", role: "img", "aria-label": label },
    el("span", { style: `width: ${percent(value, total)}%` }),
  );
}

function overviewSection(map: KnowledgeMap): SafeHtml {
  const overview = copy.overview;
  const documentRows = coverageByDocument(map).map((row) =>
    el(
      "li",
      { class: "doc-row" },
      el(
        "div",
        { class: "doc-row-top" },
        openButton("document", row.document.id, "link-button", documentLabel(map, row.document)),
        el("span", { class: "small muted nowrap" }, fillTemplate(overview.core, { covered: row.coreCovered, total: row.coreTotal })),
      ),
      meter(
        row.coreCovered,
        row.coreTotal,
        fillTemplate(overview.progressLabel, { title: row.document.title, covered: row.coreCovered, total: row.coreTotal }),
      ),
    ),
  );
  const statusRows = STATUS_ORDER.map((status) => {
    const count = map.features.filter((feature) => feature.status === status).length;
    return el(
      "li",
      { class: "count-row" },
      statusChip(status),
      el("span", { class: "count" }, fillTemplate(overview.statusCount, { count })),
      meter(count, map.features.length, `${STATUS_COPY[status].label}: ${count}`),
    );
  });
  const relationRows = RELATION_ORDER.map((relation) => {
    const count = map.mappings.filter((mapping) => mapping.relation === relation).length;
    return el(
      "li",
      { class: "count-row" },
      relationChip(relation),
      el("span", { class: "count" }, fillTemplate(overview.relationCount, { count })),
      meter(count, map.mappings.length, `${RELATION_COPY[relation].label}: ${count}`),
    );
  });
  return pageSection(
    "overview",
    sectionHead("overview", overview.title, overview.description),
    el(
      "div",
      { class: "overview-grid" },
      el("div", { class: "card" }, el("h3", {}, overview.perDocument), el("ol", { class: "doc-list" }, documentRows)),
      el(
        "div",
        { class: "stack" },
        el("div", { class: "card" }, el("h3", {}, overview.statusTitle), el("ul", { class: "count-list" }, statusRows)),
        el("div", { class: "card" }, el("h3", {}, overview.relationTitle), el("ul", { class: "count-list" }, relationRows)),
      ),
    ),
  );
}

interface Option {
  value: string;
  label: string;
}

function selectField(id: string, label: string, options: Option[], selected: string): SafeHtml {
  return el(
    "div",
    { class: "field" },
    el("label", { for: id }, label),
    el(
      "select",
      { id },
      options.map((option) => el("option", { value: option.value, selected: option.value === selected }, option.label)),
    ),
  );
}

function documentOptions(map: KnowledgeMap, allLabel: string): Option[] {
  return [
    { value: ALL, label: allLabel },
    ...map.documents.map((document) => ({ value: document.id, label: documentLabel(map, document) })),
  ];
}

function toolButton(id: string, label: string, iconName: Parameters<typeof icon>[0], showLabel: boolean): SafeHtml {
  return el(
    "button",
    { type: "button", class: showLabel ? "button" : "button icon-only", id, "aria-label": showLabel ? null : label, title: label },
    icon(iconName),
    showLabel ? el("span", {}, label) : null,
  );
}

function downloadButton(id: string, format: string): SafeHtml {
  return el(
    "button",
    {
      type: "button",
      class: "button",
      id,
      "aria-label": fillTemplate(copy.diagram.downloadLabel, { format }),
    },
    icon("download"),
    el("span", {}, format),
  );
}

function diagramSection(map: KnowledgeMap): SafeHtml {
  const diagram = copy.diagram;
  const view = filterMap(map, diagramFilters(DEFAULT_DIAGRAM_MODE, ALL));
  const rendered = diagramMarkup(map, view);
  const toolbar = el(
    "div",
    { class: "toolbar", "data-needs-js": true },
    el(
      "div",
      { class: "toolbar-group grow" },
      selectField(
        "diagram-mode",
        diagram.show,
        DIAGRAM_MODES.map((mode) => ({ value: mode, label: diagram.showOptions[mode] })),
        DEFAULT_DIAGRAM_MODE,
      ),
      selectField("diagram-document", diagram.document, documentOptions(map, diagram.allDocuments), ALL),
    ),
    el(
      "div",
      { class: "toolbar-group", role: "group", "aria-label": `${diagram.zoomIn}, ${diagram.zoomOut}` },
      toolButton("diagram-zoom-out", diagram.zoomOut, "zoom-out", false),
      toolButton("diagram-zoom-in", diagram.zoomIn, "zoom-in", false),
      toolButton("diagram-fit-width", diagram.fitWidth, "move-horizontal", true),
      toolButton("diagram-fit", diagram.fit, "scan", true),
    ),
    el(
      "div",
      { class: "toolbar-group", role: "group", "aria-label": diagram.downloads },
      el("span", { class: "toolbar-label" }, diagram.downloads),
      downloadButton("diagram-download-svg", diagram.downloadSvg),
      downloadButton("diagram-download-png", diagram.downloadPng),
      downloadButton("diagram-download-mermaid", diagram.downloadMermaid),
    ),
  );
  return pageSection(
    "diagram",
    sectionHead("diagram", diagram.title, diagram.description),
    toolbar,
    el(
      "div",
      { class: "toolbar-foot" },
      el(
        "p",
        { class: "small muted", id: "diagram-counts", "aria-live": "polite" },
        fillTemplate(diagram.counts, {
          documents: view.documents.length,
          concepts: view.concepts.length,
          features: view.features.length,
        }),
      ),
      el("p", { class: "small muted", "data-needs-js": true }, diagram.hint),
      el("p", { class: "alert", id: "diagram-status", role: "status" }),
    ),
    el("a", { class: "skip-inline", href: "#matrix" }, diagram.skip),
    el(
      "div",
      { class: "diagram-frame", id: "diagram-frame", tabindex: 0, role: "region", "aria-label": diagram.region },
      rendered.markup,
    ),
    legend({ relations: true }),
  );
}

function matrixFilters(map: KnowledgeMap): SafeHtml {
  const filters = copy.filters;
  return el(
    "div",
    { class: "card filters", role: "search", "aria-label": filters.title, "data-needs-js": true },
    el(
      "div",
      { class: "filter-grid" },
      el(
        "div",
        { class: "field search-field" },
        el("label", { for: "filter-search" }, filters.search),
        el("input", { id: "filter-search", type: "search", placeholder: filters.searchPlaceholder, autocomplete: "off" }),
      ),
      selectField("filter-document", filters.document, documentOptions(map, filters.allDocuments), ALL),
      selectField(
        "filter-type",
        filters.type,
        [{ value: ALL, label: filters.allTypes }, ...CONCEPT_TYPE_ORDER.map((type) => ({ value: type, label: CONCEPT_TYPE_COPY[type].label }))],
        ALL,
      ),
      selectField(
        "filter-importance",
        filters.importance,
        [
          { value: ALL, label: filters.allImportance },
          { value: "core", label: IMPORTANCE_COPY.core.label },
          { value: "supporting", label: IMPORTANCE_COPY.supporting.label },
        ],
        ALL,
      ),
      selectField(
        "filter-status",
        filters.status,
        [{ value: ALL, label: filters.allStatuses }, ...STATUS_ORDER.map((status) => ({ value: status, label: STATUS_COPY[status].label }))],
        ALL,
      ),
      selectField(
        "filter-coverage",
        filters.coverage,
        (["all", "shown", "missing"] as const).map((coverage) => ({ value: coverage, label: filters.coverageOptions[coverage] })),
        ALL,
      ),
      selectField(
        "filter-group",
        filters.groupBy,
        (["document", "type"] as const).map((groupBy) => ({ value: groupBy, label: filters.groupOptions[groupBy] })),
        "document",
      ),
    ),
    el(
      "div",
      { class: "filters-foot" },
      el("p", { class: "small muted", id: "matrix-counts", "aria-live": "polite" }),
      el("button", { type: "button", class: "button", id: "filter-clear", hidden: true }, icon("x"), el("span", {}, filters.clear)),
    ),
  );
}

function printLinks(map: KnowledgeMap): SafeHtml {
  const matrix = copy.matrix;
  const rows = map.mappings.map((mapping) => {
    const concept = map.concepts.find((candidate) => candidate.id === mapping.concept);
    const feature = map.features.find((candidate) => candidate.id === mapping.feature);
    return el(
      "tr",
      {},
      el("td", {}, concept?.name ?? mapping.concept),
      el("td", {}, RELATION_COPY[mapping.relation].label),
      el("td", {}, feature?.name ?? mapping.feature),
      el("td", {}, mapping.note),
    );
  });
  return el(
    "div",
    { class: "print-only" },
    el("h3", {}, matrix.printTitle),
    el(
      "table",
      { class: "data-table" },
      el(
        "thead",
        {},
        el(
          "tr",
          {},
          el("th", { scope: "col" }, matrix.printConcept),
          el("th", { scope: "col" }, matrix.printRelation),
          el("th", { scope: "col" }, matrix.printFeature),
          el("th", { scope: "col" }, matrix.printNote),
        ),
      ),
      el("tbody", {}, rows),
    ),
  );
}

function matrixSection(map: KnowledgeMap): SafeHtml {
  const matrix = copy.matrix;
  return pageSection(
    "matrix",
    sectionHead("matrix", matrix.title, matrix.description),
    matrixFilters(map),
    el(
      "div",
      { class: "matrix-scroll screen-only", id: "matrix-scroll", role: "region", "aria-label": matrix.region, tabindex: 0 },
      matrixMarkup(map, filterMap(map, DEFAULT_FILTERS), "document"),
    ),
    el(
      "div",
      { class: "empty", id: "matrix-empty", hidden: true },
      icon("search"),
      el("strong", {}, copy.empty.title),
      el("p", { class: "muted" }, copy.empty.body),
    ),
    printLinks(map),
  );
}

function gapsSection(map: KnowledgeMap): SafeHtml {
  const gapsCopy = copy.gaps;
  const gaps = findGaps(map);
  const conceptItems = gaps.concepts.map((concept) =>
    el(
      "li",
      {},
      openButton("concept", concept.id, "gap-item", el("strong", {}, concept.name)),
      el(
        "span",
        { class: "gap-source" },
        icon("file-text", "icon icon-sm"),
        concept.sources.map((source) => sourceText(map, source.document, source.pages)).join("; "),
      ),
    ),
  );
  const featureItems = gaps.features.map((feature) =>
    el(
      "li",
      {},
      openButton("feature", feature.id, "gap-item", el("strong", {}, feature.name)),
      el(
        "span",
        { class: "gap-source" },
        icon("route", "icon icon-sm"),
        el("span", { class: "mono" }, feature.route ?? feature.path ?? ""),
        statusChip(feature.status),
      ),
    ),
  );
  const gapCard = (title: string, hint: string, items: SafeHtml[]) =>
    el(
      "div",
      { class: "card gap-card" },
      el("h3", { class: "gap-title" }, icon("triangle-alert"), `${title} (${items.length})`),
      el("p", { class: "small muted" }, hint),
      items.length === 0 ? el("p", { class: "muted" }, gapsCopy.none) : el("ul", { class: "gap-list" }, items),
    );
  return pageSection(
    "gaps",
    sectionHead("gaps", gapsCopy.title, gapsCopy.description),
    el(
      "div",
      { class: "gaps" },
      gapCard(gapsCopy.concepts, gapsCopy.conceptsHint, conceptItems),
      gapCard(gapsCopy.features, gapsCopy.featuresHint, featureItems),
    ),
  );
}

function documentsSection(map: KnowledgeMap): SafeHtml {
  const documents = copy.documents;
  const rows = coverageByDocument(map).map((row) =>
    el(
      "tr",
      {},
      el("td", { class: "num" }, documentNumber(map, row.document)),
      el(
        "td",
        {},
        openButton("document", row.document.id, "link-button", row.document.title),
        row.document.topic ? el("span", { class: "small muted block" }, row.document.topic) : null,
      ),
      el("td", { class: "mono" }, fileName(row.document.file)),
      el("td", { class: "num" }, row.document.pageCount),
      el(
        "td",
        {},
        el("span", { class: "nowrap" }, `${row.coreCovered} / ${row.coreTotal}`),
        meter(
          row.coreCovered,
          row.coreTotal,
          fillTemplate(copy.overview.progressLabel, { title: row.document.title, covered: row.coreCovered, total: row.coreTotal }),
        ),
      ),
      el("td", { class: "nowrap" }, `${row.covered} / ${row.total}`),
    ),
  );
  return pageSection(
    "documents",
    sectionHead("documents", documents.title, documents.description),
    el(
      "div",
      { class: "table-scroll", role: "region", "aria-label": documents.caption, tabindex: 0 },
      el(
        "table",
        { class: "data-table documents-table" },
        el("caption", { class: "sr-only" }, documents.caption),
        el(
          "thead",
          {},
          el(
            "tr",
            {},
            el("th", { scope: "col", class: "num" }, documents.number),
            el("th", { scope: "col" }, documents.document),
            el("th", { scope: "col" }, documents.file),
            el("th", { scope: "col", class: "num" }, documents.pages),
            el("th", { scope: "col" }, documents.core),
            el("th", { scope: "col" }, documents.all),
          ),
        ),
        el("tbody", {}, rows),
      ),
    ),
  );
}

function dialogs(): SafeHtml {
  const viewer = copy.viewer;
  return el(
    "div",
    {},
    el("dialog", { id: "details", class: "drawer", "aria-labelledby": "details-title" }),
    el(
      "dialog",
      { id: "viewer", class: "viewer", "aria-label": viewer.label },
      el(
        "div",
        { class: "viewer-bar" },
        el("p", { class: "viewer-title", id: "viewer-title" }),
        el("p", { class: "viewer-position small", id: "viewer-position", "aria-live": "polite" }),
        el(
          "div",
          { class: "viewer-actions" },
          toolButton("viewer-previous", viewer.previous, "chevron-left", false),
          toolButton("viewer-next", viewer.next, "chevron-right", false),
          toolButton("viewer-zoom", viewer.actualSize, "zoom-in", true),
          toolButton("viewer-close", viewer.close, "x", false),
        ),
      ),
      el("div", { class: "viewer-stage", id: "viewer-stage", tabindex: 0 }, el("img", { id: "viewer-image", alt: "" })),
      el("p", { class: "viewer-help small" }, viewer.help),
    ),
  );
}

export function pageBody(map: KnowledgeMap, generatedOn: string): SafeHtml {
  return el(
    "div",
    { class: "shell" },
    iconSprite(),
    el("a", { class: "skip", href: "#content" }, copy.skip),
    header(map, generatedOn),
    navigation(),
    el("noscript", {}, el("p", { class: "notice" }, copy.noScript)),
    el(
      "main",
      { id: "content", tabindex: -1 },
      overviewSection(map),
      diagramSection(map),
      matrixSection(map),
      gapsSection(map),
      documentsSection(map),
    ),
    el("footer", { class: "page-footer small muted" }, fillTemplate(copy.generated, { date: generatedOn }), ". ", copy.rebuild),
    dialogs(),
  );
}
