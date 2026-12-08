import type { Concept, Feature, KnowledgeMap } from "../knowledge-map.ts";
import { CONCEPT_TYPE_COPY, CONCEPT_TYPE_ORDER, COURSE_MAP_COPY, fillTemplate, IMPORTANCE_COPY, RELATION_COPY, STATUS_COPY } from "./copy.ts";
import { el, icon, type SafeHtml } from "./html.ts";
import {
  coveredConceptIds,
  groupConceptsByDocument,
  groupConceptsByType,
  mappedFeatureIds,
  mappingIndex,
  mappingKey,
  type MapView,
} from "../core/model.ts";
import { documentLabel, openTarget, RELATION_ICONS, STATUS_ICONS } from "./render-parts.ts";

export type GroupBy = "document" | "type";

interface RowGroup {
  key: string;
  label: string;
  concepts: Concept[];
}

function rowGroups(map: KnowledgeMap, view: MapView, groupBy: GroupBy): RowGroup[] {
  if (groupBy === "type") {
    return groupConceptsByType(view, CONCEPT_TYPE_ORDER).map((group) => ({
      key: group.type,
      label: CONCEPT_TYPE_COPY[group.type].label,
      concepts: group.concepts,
    }));
  }
  return groupConceptsByDocument(view).map((group) => ({
    key: group.document.id,
    label: documentLabel(map, group.document),
    concepts: group.concepts,
  }));
}

function featureHeader(feature: Feature, linked: boolean): SafeHtml {
  const status = STATUS_COPY[feature.status].label;
  return el(
    "th",
    { scope: "col" },
    el(
      "button",
      {
        type: "button",
        class: linked ? "feature-head" : "feature-head unlinked",
        "data-open": openTarget("feature", feature.id),
        title: `${feature.name} (${status})`,
      },
      el("span", { class: "vertical" }, feature.name),
      icon(STATUS_ICONS[feature.status], `icon icon-sm status-${feature.status}`),
      el("span", { class: "sr-only" }, `, ${status}`),
      linked ? null : icon("triangle-alert", "icon icon-sm warn"),
      linked ? null : el("span", { class: "sr-only" }, `, ${COURSE_MAP_COPY.legend.notLinked}`),
    ),
  );
}

function conceptHeader(concept: Concept, shown: boolean): SafeHtml {
  const importance = IMPORTANCE_COPY[concept.importance].label;
  return el(
    "th",
    { scope: "row" },
    el(
      "button",
      {
        type: "button",
        class: shown ? "concept-head" : "concept-head unlinked",
        "data-open": openTarget("concept", concept.id),
        title: `${concept.name} (${concept.technical})`,
      },
      concept.importance === "core"
        ? icon("star", "icon icon-sm star")
        : el("span", { class: "spacer", "aria-hidden": "true" }),
      el("span", { class: "name" }, concept.name),
      shown ? null : icon("triangle-alert", "icon icon-sm warn"),
      el("span", { class: "sr-only" }, `, ${importance}${shown ? "" : `, ${COURSE_MAP_COPY.panel.notShown}`}`),
    ),
  );
}

export function matrixMarkup(map: KnowledgeMap, view: MapView, groupBy: GroupBy): SafeHtml {
  const copy = COURSE_MAP_COPY.matrix;
  const covered = coveredConceptIds(map);
  const mapped = mappedFeatureIds(map);
  const index = mappingIndex(view.mappings);
  const head = el(
    "tr",
    {},
    el("th", { scope: "col", class: "corner" }, copy.conceptColumn),
    view.features.map((feature) => featureHeader(feature, mapped.has(feature.id))),
  );
  const rows: SafeHtml[] = [];
  for (const group of rowGroups(map, view, groupBy)) {
    rows.push(
      el(
        "tr",
        { class: "group-row" },
        el("th", { scope: "colgroup", colspan: view.features.length + 1 }, el("span", {}, `${group.label} (${group.concepts.length})`)),
      ),
    );
    for (const concept of group.concepts) {
      const cells = view.features.map((feature) => {
        const mapping = index.get(mappingKey(concept.id, feature.id));
        if (!mapping) {
          return el("td");
        }
        const relation = RELATION_COPY[mapping.relation].label;
        return el(
          "td",
          {},
          el(
            "button",
            {
              type: "button",
              class: `cell ${mapping.relation}`,
              "data-open": openTarget("concept", concept.id),
              "aria-label": fillTemplate(copy.cell, { concept: concept.name, relation, feature: feature.name }),
              title: mapping.note,
            },
            icon(RELATION_ICONS[mapping.relation], "icon icon-sm"),
            el("span", {}, relation),
          ),
        );
      });
      rows.push(el("tr", {}, conceptHeader(concept, covered.has(concept.id)), cells));
    }
  }
  return el(
    "table",
    { class: "matrix" },
    el("caption", { class: "sr-only" }, copy.caption),
    el("thead", {}, head),
    el("tbody", {}, rows),
  );
}
