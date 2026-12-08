import type { Feature, KnowledgeDocument, KnowledgeMap, Mapping } from "../knowledge-map.ts";
import {
  CONCEPT_TYPE_COPY,
  COURSE_MAP_COPY,
  FEATURE_KIND_COPY,
  IMPORTANCE_COPY,
  RELATION_COPY,
  RELATION_ORDER,
  STATUS_COPY,
  STATUS_ORDER,
  type TermCopy,
} from "./copy.ts";
import { type Child, el, icon, type SafeHtml } from "./html.ts";
import type { IconName } from "./icons.ts";
import { type ConceptType, type FeatureStatus, fileName, formatPages, type Importance } from "../core/model.ts";

type Relation = Mapping["relation"];
type FeatureKind = Feature["kind"];
export type SelectionKind = "document" | "concept" | "feature";

export const RELATION_ICONS: Record<Relation, IconName> = {
  implements: "wrench",
  visualises: "eye",
  explains: "message-square-text",
  evaluates: "gauge",
};

export const STATUS_ICONS: Record<FeatureStatus, IconName> = {
  done: "circle-check",
  placeholder: "flask-conical",
  planned: "calendar-clock",
};

export const IMPORTANCE_ICONS: Record<Importance, IconName> = {
  core: "star",
  supporting: "circle",
};

export const CONCEPT_TYPE_ICONS: Record<ConceptType, IconName> = {
  method: "workflow",
  metric: "ruler",
  data: "database",
  concept: "lightbulb",
  other: "shapes",
};

export const FEATURE_KIND_ICONS: Record<FeatureKind, IconName> = {
  page: "panels-top-left",
  component: "component",
  api: "cable",
  provider: "cog",
};

export function openTarget(kind: SelectionKind, id: string): string {
  return `${kind}:${id}`;
}

export function chip(iconName: IconName, label: string, variant = "", title?: string): SafeHtml {
  return el("span", { class: `chip ${variant}`.trim(), title }, icon(iconName, "icon icon-sm"), label);
}

export function relationChip(relation: Relation): SafeHtml {
  return chip(RELATION_ICONS[relation], RELATION_COPY[relation].label, "relation", RELATION_COPY[relation].description);
}

export function statusChip(status: FeatureStatus): SafeHtml {
  return chip(STATUS_ICONS[status], STATUS_COPY[status].label, status, STATUS_COPY[status].description);
}

export function importanceChip(importance: Importance): SafeHtml {
  return chip(
    IMPORTANCE_ICONS[importance],
    IMPORTANCE_COPY[importance].label,
    importance,
    IMPORTANCE_COPY[importance].description,
  );
}

export function conceptTypeChip(type: ConceptType): SafeHtml {
  return chip(CONCEPT_TYPE_ICONS[type], CONCEPT_TYPE_COPY[type].label, "", CONCEPT_TYPE_COPY[type].description);
}

export function featureKindChip(kind: FeatureKind): SafeHtml {
  return chip(FEATURE_KIND_ICONS[kind], FEATURE_KIND_COPY[kind]);
}

export function notLinkedChip(label: string): SafeHtml {
  return chip("triangle-alert", label, "unlinked", COURSE_MAP_COPY.legend.notLinkedDescription);
}

export function shownChip(label: string): SafeHtml {
  return chip("circle-check", label, "shown");
}

export function documentNumber(map: Pick<KnowledgeMap, "documents">, document: KnowledgeDocument): number {
  return map.documents.indexOf(document) + 1;
}

export function documentLabel(map: Pick<KnowledgeMap, "documents">, document: KnowledgeDocument): string {
  return `${documentNumber(map, document)}. ${document.title}`;
}

export function sourceText(map: Pick<KnowledgeMap, "documents">, documentId: string, pages: readonly number[]): string {
  const document = map.documents.find((candidate) => candidate.id === documentId);
  const file = document ? fileName(document.file) : documentId;
  return `${file} · p. ${formatPages(pages)}`;
}

export function openButton(kind: SelectionKind, id: string, className: string, ...children: Child[]): SafeHtml {
  return el("button", { type: "button", class: className, "data-open": openTarget(kind, id) }, ...children);
}

function legendItem(chipMarkup: SafeHtml, term: TermCopy, sample: SafeHtml | null = null): SafeHtml {
  return el("li", {}, sample, chipMarkup, el("span", { class: "legend-text" }, term.description));
}

function lineSample(relation: Relation): SafeHtml {
  return el(
    "svg",
    { class: "line-sample diagram-svg", width: 36, height: 10, viewBox: "0 0 36 10", "aria-hidden": "true" },
    el("path", { class: `edge mapping ${relation}`, d: "M 1 5 H 35" }),
  );
}

function legendGroup(title: string, items: SafeHtml[]): SafeHtml {
  return el("div", { class: "legend-group" }, el("h3", {}, title), el("ul", {}, items));
}

export function legend(options: { relations: boolean }): SafeHtml {
  const copy = COURSE_MAP_COPY.legend;
  const groups: SafeHtml[] = [
    legendGroup(
      copy.status,
      [
        ...STATUS_ORDER.map((status) => legendItem(statusChip(status), STATUS_COPY[status])),
        legendItem(notLinkedChip(copy.notLinked), { label: copy.notLinked, description: copy.notLinkedDescription }),
      ],
    ),
    legendGroup(
      copy.importance,
      (["core", "supporting"] as const).map((importance) =>
        legendItem(importanceChip(importance), IMPORTANCE_COPY[importance]),
      ),
    ),
  ];
  if (options.relations) {
    groups.push(
      legendGroup(
        copy.relations,
        RELATION_ORDER.map((relation) =>
          legendItem(relationChip(relation), RELATION_COPY[relation], lineSample(relation)),
        ),
      ),
    );
  }
  return el("div", { class: "legend", role: "group", "aria-label": copy.title }, groups);
}
