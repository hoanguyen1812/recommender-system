import type { KnowledgeMap } from "../knowledge-map.ts";
import { COURSE_MAP_COPY, fillTemplate, IMPORTANCE_COPY, RELATION_COPY, STATUS_COPY } from "./copy.ts";
import { type Child, el, raw, type SafeHtml } from "./html.ts";
import { ICONS, type IconName } from "./icons.ts";
import { type GraphEdge, type GraphLayout, type GraphNode, GRAPH_COLUMNS, layoutGraph } from "../core/graph-layout.ts";
import { fileName, type MapView } from "../core/model.ts";
import { CONCEPT_TYPE_ICONS, FEATURE_KIND_ICONS, openTarget, STATUS_ICONS } from "./render-parts.ts";

const copy = COURSE_MAP_COPY.diagram;
const PADDING = 24;
const LABEL_SPACE = 52;
const CHARACTER_WIDTH = 6.9;
const LINE_HEIGHT = 15;
const ICON_SIZE = 14;
const EDGE_LABEL_HEIGHT = 20;

export interface DiagramBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DiagramRender {
  markup: SafeHtml;
  layout: GraphLayout;
  box: DiagramBox;
}

export function diagramBox(layout: GraphLayout): DiagramBox {
  return {
    x: -PADDING,
    y: -LABEL_SPACE - PADDING,
    width: layout.width + PADDING * 2,
    height: layout.height + LABEL_SPACE + PADDING * 2,
  };
}

function breakLongWord(word: string, maxCharacters: number): string[] {
  const pieces: string[] = [];
  for (let start = 0; start < word.length; start += maxCharacters) {
    pieces.push(word.slice(start, start + maxCharacters));
  }
  return pieces;
}

export function wrapText(text: string, maxCharacters: number, maxLines: number): string[] {
  const words = text.split(/\s+/).flatMap((word) => breakLongWord(word, maxCharacters));
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current === "" ? word : `${current} ${word}`;
    if (candidate.length <= maxCharacters || current === "") {
      current = candidate;
      continue;
    }
    lines.push(current);
    current = word;
  }
  if (current !== "") {
    lines.push(current);
  }
  if (lines.length <= maxLines) {
    return lines;
  }
  const kept = lines.slice(0, maxLines);
  const last = kept[maxLines - 1];
  kept[maxLines - 1] = `${last.slice(0, Math.max(1, maxCharacters - 1)).trimEnd()}…`;
  return kept;
}

function svgIcon(name: IconName, x: number, y: number, className: string): SafeHtml {
  return raw(
    `<svg class="${className}" x="${x}" y="${y}" width="${ICON_SIZE}" height="${ICON_SIZE}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`,
  );
}

function textLines(lines: readonly string[], x: number, centreY: number, className: string | null = null): SafeHtml {
  const firstBaseline = centreY - ((lines.length - 1) * LINE_HEIGHT) / 2 + 4.5;
  return el(
    "text",
    { x, y: firstBaseline, class: className },
    lines.map((line, index) => el("tspan", { x, dy: index === 0 ? 0 : LINE_HEIGHT }, line)),
  );
}

interface NodeParts {
  classes: string[];
  label: string;
  tooltip: string;
  title: string;
  subtitle: string | null;
  leading: SafeHtml | null;
  trailing: IconName[];
  open: string;
}

function documentParts(node: GraphNode, map: KnowledgeMap): NodeParts {
  const index = map.documents.findIndex((document) => document.id === node.entityId);
  const document = map.documents[index];
  const number = index + 1;
  const title = document?.title ?? node.entityId;
  return {
    classes: ["node-document"],
    label: fillTemplate(copy.nodeDocument, { number, title }),
    tooltip: document ? `${number}. ${title}\n${fileName(document.file)}` : title,
    title,
    subtitle: document ? fileName(document.file) : null,
    leading: el(
      "g",
      { class: "number", "aria-hidden": "true" },
      el("circle", { cx: 20, cy: node.height / 2, r: 11 }),
      el("text", { x: 20, y: node.height / 2 + 4.5, "text-anchor": "middle" }, number),
    ),
    trailing: [],
    open: openTarget("document", node.entityId),
  };
}

function conceptParts(node: GraphNode, map: KnowledgeMap): NodeParts {
  const concept = map.concepts.find((candidate) => candidate.id === node.entityId);
  const importance = concept?.importance ?? "supporting";
  const name = concept?.name ?? node.entityId;
  const trailing: IconName[] = [];
  if (importance === "core") {
    trailing.push("star");
  }
  return {
    classes: ["node-concept", importance],
    label: fillTemplate(copy.nodeConcept, {
      name,
      importance: IMPORTANCE_COPY[importance].label,
      linked: node.linked ? "" : copy.notLinkedSuffix,
    }),
    tooltip: concept ? `${name}\n${concept.technical}` : name,
    title: name,
    subtitle: null,
    leading: concept ? svgIcon(CONCEPT_TYPE_ICONS[concept.type], 9, (node.height - ICON_SIZE) / 2, "icon-svg") : null,
    trailing,
    open: openTarget("concept", node.entityId),
  };
}

function featureParts(node: GraphNode, map: KnowledgeMap): NodeParts {
  const feature = map.features.find((candidate) => candidate.id === node.entityId);
  const status = feature?.status ?? "planned";
  const name = feature?.name ?? node.entityId;
  return {
    classes: ["node-feature", status],
    label: fillTemplate(copy.nodeFeature, {
      name,
      status: STATUS_COPY[status].label,
      linked: node.linked ? "" : copy.notLinkedSuffix,
    }),
    tooltip: feature?.route ? `${name}\n${feature.route}` : name,
    title: name,
    subtitle: STATUS_COPY[status].label,
    leading: feature ? svgIcon(FEATURE_KIND_ICONS[feature.kind], 9, 10, "icon-svg") : null,
    trailing: [STATUS_ICONS[status]],
    open: openTarget("feature", node.entityId),
  };
}

function partsFor(node: GraphNode, map: KnowledgeMap): NodeParts {
  if (node.kind === "document") {
    return documentParts(node, map);
  }
  if (node.kind === "concept") {
    return conceptParts(node, map);
  }
  return featureParts(node, map);
}

function trailingIcons(node: GraphNode, parts: NodeParts): { markup: SafeHtml[]; width: number } {
  const names: { name: IconName; className: string }[] = parts.trailing.map((name) => ({
    name,
    className: name === "star" ? "star" : "status-icon",
  }));
  if (!node.linked) {
    names.push({ name: "triangle-alert", className: "warn" });
  }
  const top = node.kind === "feature" ? 10 : (node.height - ICON_SIZE) / 2;
  const markup = names.map((entry, index) =>
    svgIcon(entry.name, node.width - 22 - index * 19, top, entry.className),
  );
  return { markup, width: names.length * 19 };
}

function nodeMarkup(node: GraphNode, map: KnowledgeMap): SafeHtml {
  const parts = partsFor(node, map);
  const textX = node.kind === "document" ? 40 : 29;
  const trailing = trailingIcons(node, parts);
  const maxCharacters = Math.floor((node.width - textX - trailing.width - 8) / CHARACTER_WIDTH);
  const content: Child[] = [
    el("title", {}, parts.tooltip),
    el("rect", { class: "box", width: node.width, height: node.height, rx: 8 }),
    parts.leading,
  ];
  if (parts.subtitle) {
    const titleLines = wrapText(parts.title, maxCharacters, 2);
    const blockHeight = (titleLines.length + 1) * LINE_HEIGHT;
    const top = (node.height - blockHeight) / 2;
    content.push(textLines(titleLines, textX, top + (titleLines.length * LINE_HEIGHT) / 2));
    content.push(textLines([parts.subtitle], textX, top + titleLines.length * LINE_HEIGHT + LINE_HEIGHT / 2, "sub"));
  } else {
    content.push(textLines(wrapText(parts.title, maxCharacters, 2), textX, node.height / 2));
  }
  content.push(trailing.markup);
  return el(
    "g",
    {
      class: ["node", ...parts.classes, node.linked ? "linked" : "unlinked"].join(" "),
      transform: `translate(${node.x} ${node.y})`,
      tabindex: 0,
      role: "button",
      "aria-label": parts.label,
      "data-id": node.id,
      "data-open": parts.open,
    },
    content,
  );
}

function edgePath(edge: GraphEdge, nodes: ReadonlyMap<string, GraphNode>): string {
  const source = nodes.get(edge.source);
  const target = nodes.get(edge.target);
  if (!source || !target) {
    return "";
  }
  const startX = source.x + source.width;
  const startY = source.y + source.height / 2;
  const endX = target.x;
  const endY = target.y + target.height / 2;
  const bend = (endX - startX) / 2;
  return `M ${startX} ${startY} C ${startX + bend} ${startY}, ${endX - bend} ${endY}, ${endX} ${endY}`;
}

function edgeMarkup(edge: GraphEdge, nodes: ReadonlyMap<string, GraphNode>): SafeHtml {
  return el("path", {
    class: edge.relation ? `edge mapping ${edge.relation}` : "edge source",
    d: edgePath(edge, nodes),
    "data-edge": edge.id,
  });
}

function edgeLabelMarkup(edge: GraphEdge, nodes: ReadonlyMap<string, GraphNode>): SafeHtml | null {
  const source = nodes.get(edge.source);
  const target = nodes.get(edge.target);
  if (!source || !target || !edge.relation) {
    return null;
  }
  const text = RELATION_COPY[edge.relation].label;
  const width = text.length * 6.8 + 14;
  const x = (source.x + source.width + target.x) / 2 - width / 2;
  const y = (source.y + source.height / 2 + target.y + target.height / 2) / 2 - EDGE_LABEL_HEIGHT / 2;
  return el(
    "g",
    { class: "edge-label", transform: `translate(${x} ${y})`, "data-edge": edge.id, "aria-hidden": "true" },
    el("rect", { width, height: EDGE_LABEL_HEIGHT, rx: 4 }),
    el("text", { x: width / 2, y: 14, "text-anchor": "middle" }, text),
  );
}

function columnLabels(): SafeHtml[] {
  return (["document", "concept", "feature"] as const).map((kind) =>
    el(
      "text",
      { class: "column-label", x: GRAPH_COLUMNS[kind].x, y: -LABEL_SPACE / 2 },
      copy.columns[`${kind}s`],
    ),
  );
}

export function diagramMarkup(map: KnowledgeMap, view: MapView): DiagramRender {
  const layout = layoutGraph(view);
  const box = diagramBox(layout);
  const nodes = new Map(layout.nodes.map((node) => [node.id, node]));
  const markup = el(
    "svg",
    {
      class: "diagram-svg",
      viewBox: `${box.x} ${box.y} ${box.width} ${box.height}`,
      width: box.width,
      height: box.height,
      role: "group",
      "aria-label": copy.region,
      "data-width": box.width,
      "data-height": box.height,
    },
    el("g", { class: "column-labels", "aria-hidden": "true" }, columnLabels()),
    el(
      "g",
      { class: "edges", "aria-hidden": "true" },
      layout.edges.map((edge) => edgeMarkup(edge, nodes)),
    ),
    el(
      "g",
      { class: "nodes" },
      layout.nodes.map((node) => nodeMarkup(node, map)),
    ),
    el(
      "g",
      { class: "edge-labels" },
      layout.edges.map((edge) => edgeLabelMarkup(edge, nodes)),
    ),
  );
  return { markup, layout, box };
}
