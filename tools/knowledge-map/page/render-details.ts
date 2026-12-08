import type { Concept, Feature, KnowledgeDocument, KnowledgeMap } from "../knowledge-map.ts";
import { COURSE_MAP_COPY, fillTemplate } from "./copy.ts";
import { type Child, el, icon, type SafeHtml } from "./html.ts";
import {
  conceptIsInDocument,
  coveredConceptIds,
  fileName,
  formatPages,
  mappedFeatureIds,
  mappingsForConcept,
  mappingsForFeature,
} from "../core/model.ts";
import {
  conceptTypeChip,
  documentLabel,
  featureKindChip,
  importanceChip,
  notLinkedChip,
  openButton,
  relationChip,
  type SelectionKind,
  shownChip,
  statusChip,
} from "./render-parts.ts";

export type Screenshots = Record<string, string>;

export interface Selection {
  kind: SelectionKind;
  id: string;
}

export interface Details {
  eyebrow: string;
  title: string;
  summary: string;
  body: SafeHtml;
}

const panel = COURSE_MAP_COPY.panel;

function section(title: string, ...children: Child[]): SafeHtml {
  return el("section", {}, el("h3", {}, title), children);
}

export function screenshotButton(feature: Feature, screenshots: Screenshots, size: "full" | "thumb"): SafeHtml | null {
  const source = screenshots[feature.id];
  if (!source) {
    return null;
  }
  return el(
    "button",
    {
      type: "button",
      class: size === "thumb" ? "shot thumb" : "shot",
      "data-view-image": feature.id,
      "aria-label": fillTemplate(COURSE_MAP_COPY.viewer.open, { name: feature.name }),
    },
    el("img", { src: source, alt: fillTemplate(panel.screenshotAlt, { name: feature.name }), loading: "lazy", decoding: "async" }),
    el("span", { class: "shot-hint", "aria-hidden": "true" }, icon("zoom-in", "icon icon-sm"), COURSE_MAP_COPY.viewer.hint),
  );
}

function siteLocation(feature: Feature): SafeHtml | null {
  if (!feature.route && !feature.path) {
    return null;
  }
  return section(
    panel.onSite,
    el(
      "dl",
      { class: "facts" },
      feature.route ? [el("dt", {}, panel.route), el("dd", { class: "mono" }, feature.route)] : null,
      feature.path ? [el("dt", {}, panel.code), el("dd", { class: "mono" }, feature.path)] : null,
    ),
  );
}

function conceptDetails(map: KnowledgeMap, concept: Concept, screenshots: Screenshots): SafeHtml {
  const covered = coveredConceptIds(map).has(concept.id);
  const sources = el(
    "ul",
    { class: "sources" },
    concept.sources.map((source) => {
      const document = map.documents.find((candidate) => candidate.id === source.document);
      return el(
        "li",
        {},
        icon("file-text"),
        el(
          "span",
          {},
          el("strong", {}, document ? fileName(document.file) : source.document),
          " ",
          el("span", { class: "muted" }, fillTemplate(panel.pages, { pages: formatPages(source.pages) })),
          document ? el("span", { class: "small muted block" }, documentLabel(map, document)) : null,
        ),
      );
    }),
  );
  const links = mappingsForConcept(map, concept.id).map((mapping) => {
    const feature = map.features.find((candidate) => candidate.id === mapping.feature);
    if (!feature) {
      return null;
    }
    return el(
      "li",
      { class: "link-card" },
      openButton("feature", feature.id, "link-button", feature.name),
      el("div", { class: "chips" }, relationChip(mapping.relation), statusChip(feature.status)),
      el("p", {}, mapping.note),
      screenshotButton(feature, screenshots, "thumb"),
    );
  });
  return el(
    "div",
    { class: "details-body" },
    el(
      "div",
      { class: "chips" },
      conceptTypeChip(concept.type),
      importanceChip(concept.importance),
      covered ? shownChip(panel.shown) : notLinkedChip(panel.notShown),
    ),
    section(panel.technical, el("p", { class: "mono" }, concept.technical)),
    section(panel.sources, sources, concept.inferred ? el("p", { class: "small muted" }, panel.inferred) : null),
    section(
      panel.linkedFeatures,
      links.length === 0 ? el("p", { class: "muted" }, panel.noFeatures) : el("ul", { class: "link-list" }, links),
    ),
  );
}

function featureDetails(map: KnowledgeMap, feature: Feature, screenshots: Screenshots): SafeHtml {
  const linked = mappedFeatureIds(map).has(feature.id);
  const links = mappingsForFeature(map, feature.id).map((mapping) => {
    const concept = map.concepts.find((candidate) => candidate.id === mapping.concept);
    if (!concept) {
      return null;
    }
    return el(
      "li",
      { class: "link-card" },
      openButton("concept", concept.id, "link-button", concept.name),
      el("div", { class: "chips" }, relationChip(mapping.relation), importanceChip(concept.importance)),
      el("p", {}, mapping.note),
    );
  });
  const shot = screenshotButton(feature, screenshots, "full");
  return el(
    "div",
    { class: "details-body" },
    el(
      "div",
      { class: "chips" },
      featureKindChip(feature.kind),
      statusChip(feature.status),
      linked ? null : notLinkedChip(COURSE_MAP_COPY.legend.notLinked),
    ),
    shot ? section(panel.screenshot, shot) : null,
    siteLocation(feature),
    section(
      panel.linkedConcepts,
      links.length === 0 ? el("p", { class: "muted" }, panel.noConcepts) : el("ul", { class: "link-list" }, links),
    ),
  );
}

function documentDetails(map: KnowledgeMap, document: KnowledgeDocument): SafeHtml {
  const covered = coveredConceptIds(map);
  const concepts = map.concepts.filter((concept) => conceptIsInDocument(concept, document.id));
  return el(
    "div",
    { class: "details-body" },
    el(
      "p",
      { class: "small muted" },
      `${fileName(document.file)} · ${fillTemplate(panel.pageCount, { count: document.pageCount })}`,
    ),
    section(
      panel.concepts,
      el(
        "ul",
        { class: "concept-list" },
        concepts.map((concept) =>
          el(
            "li",
            {},
            openButton("concept", concept.id, "link-button", concept.name),
            el(
              "span",
              { class: "chips" },
              concept.importance === "core" ? importanceChip("core") : null,
              covered.has(concept.id) ? null : notLinkedChip(panel.notShown),
            ),
          ),
        ),
      ),
    ),
  );
}

export function detailsFor(map: KnowledgeMap, selection: Selection, screenshots: Screenshots): Details | null {
  if (selection.kind === "concept") {
    const concept = map.concepts.find((candidate) => candidate.id === selection.id);
    return concept
      ? { eyebrow: panel.concept, title: concept.name, summary: concept.summary, body: conceptDetails(map, concept, screenshots) }
      : null;
  }
  if (selection.kind === "feature") {
    const feature = map.features.find((candidate) => candidate.id === selection.id);
    return feature
      ? { eyebrow: panel.feature, title: feature.name, summary: "", body: featureDetails(map, feature, screenshots) }
      : null;
  }
  const document = map.documents.find((candidate) => candidate.id === selection.id);
  return document
    ? {
        eyebrow: panel.document,
        title: documentLabel(map, document),
        summary: document.topic,
        body: documentDetails(map, document),
      }
    : null;
}
