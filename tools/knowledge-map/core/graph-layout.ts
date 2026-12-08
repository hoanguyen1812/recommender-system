import type { Concept, Mapping } from "../knowledge-map.ts";
import type { MapView } from "./model.ts";

export type GraphNodeKind = "document" | "concept" | "feature";

export interface GraphNode {
  id: string;
  kind: GraphNodeKind;
  entityId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  linked: boolean;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relation: Mapping["relation"] | null;
}

export interface GraphLayout {
  nodes: GraphNode[];
  edges: GraphEdge[];
  width: number;
  height: number;
}

interface ColumnSpec {
  x: number;
  width: number;
  height: number;
  spacing: number;
}

export const GRAPH_COLUMNS: Record<GraphNodeKind, ColumnSpec> = {
  document: { x: 0, width: 230, height: 72, spacing: 92 },
  concept: { x: 320, width: 270, height: 40, spacing: 50 },
  feature: { x: 700, width: 250, height: 60, spacing: 70 },
};

export function graphNodeId(kind: GraphNodeKind, entityId: string): string {
  return `${kind}:${entityId}`;
}

function centre(node: Pick<GraphNode, "y" | "height">): number {
  return node.y + node.height / 2;
}

function average(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function anchorDocumentIndex(concept: Concept, documentOrder: Map<string, number>): number {
  const indexes = concept.sources
    .map((source) => documentOrder.get(source.document))
    .filter((index): index is number => index !== undefined);
  return indexes.length > 0 ? indexes[0] : documentOrder.size;
}

interface Placement {
  entityId: string;
  desiredCentre: number;
}

function stackColumn(placements: readonly Placement[], column: ColumnSpec): Map<string, number> {
  const sorted = [...placements].sort((first, second) => first.desiredCentre - second.desiredCentre);
  const positions = new Map<string, number>();
  let previousTop = Number.NEGATIVE_INFINITY;
  for (const placement of sorted) {
    const desiredTop = Number.isFinite(placement.desiredCentre)
      ? placement.desiredCentre - column.height / 2
      : previousTop + column.spacing;
    const top = Math.max(desiredTop, previousTop + column.spacing, 0);
    positions.set(placement.entityId, top);
    previousTop = top;
  }
  return positions;
}

interface ConceptOrder {
  concept: Concept;
  index: number;
  anchor: number;
  featureRank: number;
}

function initialConceptOrder(view: MapView, documentOrder: Map<string, number>): ConceptOrder[] {
  return view.concepts
    .map((concept, index) => ({
      concept,
      index,
      anchor: anchorDocumentIndex(concept, documentOrder),
      featureRank: Number.POSITIVE_INFINITY,
    }))
    .sort((first, second) => first.anchor - second.anchor || first.index - second.index);
}

function featureRanks(view: MapView, conceptRows: ReadonlyMap<string, number>): Map<string, number> {
  const desired = view.features.map((feature, index) => {
    const rows = view.mappings
      .filter((mapping) => mapping.feature === feature.id)
      .map((mapping) => conceptRows.get(mapping.concept))
      .filter((row): row is number => row !== undefined);
    return { id: feature.id, index, row: rows.length > 0 ? average(rows) : Number.POSITIVE_INFINITY };
  });
  desired.sort((first, second) => first.row - second.row || first.index - second.index);
  return new Map(desired.map((entry, rank) => [entry.id, rank]));
}

function compareWithinDocument(first: ConceptOrder, second: ConceptOrder): number {
  if (first.anchor !== second.anchor) {
    return first.anchor - second.anchor;
  }
  const firstLinked = Number.isFinite(first.featureRank);
  const secondLinked = Number.isFinite(second.featureRank);
  if (firstLinked && secondLinked && first.featureRank !== second.featureRank) {
    return first.featureRank - second.featureRank;
  }
  if (firstLinked !== secondLinked) {
    return firstLinked ? -1 : 1;
  }
  return first.index - second.index;
}

// One barycentre pass: order each document's concepts by the features they link to, so links cross less.
function orderConcepts(view: MapView, documentOrder: Map<string, number>): Concept[] {
  const initial = initialConceptOrder(view, documentOrder);
  const initialRows = new Map(initial.map((entry, row) => [entry.concept.id, row]));
  const ranks = featureRanks(view, initialRows);
  const withRanks = initial.map((entry) => {
    const linkedRanks = view.mappings
      .filter((mapping) => mapping.concept === entry.concept.id)
      .map((mapping) => ranks.get(mapping.feature))
      .filter((rank): rank is number => rank !== undefined);
    return { ...entry, featureRank: linkedRanks.length > 0 ? average(linkedRanks) : Number.POSITIVE_INFINITY };
  });
  return withRanks.sort(compareWithinDocument).map((entry) => entry.concept);
}

function layoutConcepts(view: MapView, documentOrder: Map<string, number>, linked: Set<string>): GraphNode[] {
  const column = GRAPH_COLUMNS.concept;
  return orderConcepts(view, documentOrder).map((concept, row) => ({
    id: graphNodeId("concept", concept.id),
    kind: "concept",
    entityId: concept.id,
    x: column.x,
    y: row * column.spacing,
    width: column.width,
    height: column.height,
    linked: linked.has(concept.id),
  }));
}

function layoutDocuments(view: MapView, conceptNodes: readonly GraphNode[]): GraphNode[] {
  const column = GRAPH_COLUMNS.document;
  const conceptCentre = new Map(conceptNodes.map((node) => [node.entityId, centre(node)]));
  const placements = view.documents.map((document) => {
    const centres = view.concepts
      .filter((concept) => concept.sources.some((source) => source.document === document.id))
      .map((concept) => conceptCentre.get(concept.id))
      .filter((value): value is number => value !== undefined);
    return {
      entityId: document.id,
      desiredCentre: centres.length > 0 ? average(centres) : Number.POSITIVE_INFINITY,
    };
  });
  const tops = stackColumn(placements, column);
  return view.documents.map((document) => ({
    id: graphNodeId("document", document.id),
    kind: "document",
    entityId: document.id,
    x: column.x,
    y: tops.get(document.id) ?? 0,
    width: column.width,
    height: column.height,
    linked: true,
  }));
}

function layoutFeatures(view: MapView, conceptNodes: readonly GraphNode[]): GraphNode[] {
  const column = GRAPH_COLUMNS.feature;
  const conceptCentre = new Map(conceptNodes.map((node) => [node.entityId, centre(node)]));
  const placements = view.features.map((feature) => {
    const centres = view.mappings
      .filter((mapping) => mapping.feature === feature.id)
      .map((mapping) => conceptCentre.get(mapping.concept))
      .filter((value): value is number => value !== undefined);
    return {
      entityId: feature.id,
      desiredCentre: centres.length > 0 ? average(centres) : Number.POSITIVE_INFINITY,
    };
  });
  const tops = stackColumn(placements, column);
  const linkedFeatures = new Set(view.mappings.map((mapping) => mapping.feature));
  return view.features.map((feature) => ({
    id: graphNodeId("feature", feature.id),
    kind: "feature",
    entityId: feature.id,
    x: column.x,
    y: tops.get(feature.id) ?? 0,
    width: column.width,
    height: column.height,
    linked: linkedFeatures.has(feature.id),
  }));
}

function layoutEdges(view: MapView): GraphEdge[] {
  const visibleDocuments = new Set(view.documents.map((document) => document.id));
  const sourceEdges = view.concepts.flatMap((concept) =>
    concept.sources
      .filter((source) => visibleDocuments.has(source.document))
      .map((source) => ({
        id: `${graphNodeId("document", source.document)}->${graphNodeId("concept", concept.id)}`,
        source: graphNodeId("document", source.document),
        target: graphNodeId("concept", concept.id),
        relation: null,
      })),
  );
  const mappingEdges = view.mappings.map((mapping) => ({
    id: `${graphNodeId("concept", mapping.concept)}->${graphNodeId("feature", mapping.feature)}`,
    source: graphNodeId("concept", mapping.concept),
    target: graphNodeId("feature", mapping.feature),
    relation: mapping.relation,
  }));
  return [...sourceEdges, ...mappingEdges];
}

export function layoutGraph(view: MapView): GraphLayout {
  const documentOrder = new Map(view.documents.map((document, index) => [document.id, index]));
  const linkedConcepts = new Set(view.mappings.map((mapping) => mapping.concept));
  const concepts = layoutConcepts(view, documentOrder, linkedConcepts);
  const documents = layoutDocuments(view, concepts);
  const features = layoutFeatures(view, concepts);
  const nodes = [...documents, ...concepts, ...features];
  const bottoms = nodes.map((node) => node.y + node.height);
  return {
    nodes,
    edges: layoutEdges(view),
    width: GRAPH_COLUMNS.feature.x + GRAPH_COLUMNS.feature.width,
    height: bottoms.length > 0 ? Math.max(...bottoms) : 0,
  };
}

function neighbours(edges: readonly GraphEdge[], nodeId: string, direction: "in" | "out"): string[] {
  if (direction === "out") {
    return edges.filter((edge) => edge.source === nodeId).map((edge) => edge.target);
  }
  return edges.filter((edge) => edge.target === nodeId).map((edge) => edge.source);
}

export function connectedNodeIds(layout: GraphLayout, nodeId: string): Set<string> {
  const node = layout.nodes.find((candidate) => candidate.id === nodeId);
  if (!node) {
    return new Set();
  }
  const connected = new Set([nodeId]);
  if (node.kind === "document") {
    for (const concept of neighbours(layout.edges, nodeId, "out")) {
      connected.add(concept);
      neighbours(layout.edges, concept, "out").forEach((feature) => connected.add(feature));
    }
  }
  if (node.kind === "concept") {
    neighbours(layout.edges, nodeId, "in").forEach((document) => connected.add(document));
    neighbours(layout.edges, nodeId, "out").forEach((feature) => connected.add(feature));
  }
  if (node.kind === "feature") {
    for (const concept of neighbours(layout.edges, nodeId, "in")) {
      connected.add(concept);
      neighbours(layout.edges, concept, "in").forEach((document) => connected.add(document));
    }
  }
  return connected;
}

export function isEdgeHighlighted(edge: GraphEdge, connected: ReadonlySet<string>): boolean {
  return connected.has(edge.source) && connected.has(edge.target);
}
