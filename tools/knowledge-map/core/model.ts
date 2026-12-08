import type {
  Concept,
  Feature,
  KnowledgeDocument,
  KnowledgeMap,
  Mapping,
  conceptTypeSchema,
  featureStatusSchema,
  importanceSchema,
} from "../knowledge-map.ts";
import type { z } from "zod";

export type ConceptType = z.infer<typeof conceptTypeSchema>;
export type Importance = z.infer<typeof importanceSchema>;
export type FeatureStatus = z.infer<typeof featureStatusSchema>;
export type CoverageFilter = "all" | "shown" | "missing";

export const ALL = "all";

export interface MapFilters {
  query: string;
  document: string;
  type: ConceptType | typeof ALL;
  importance: Importance | typeof ALL;
  status: FeatureStatus | typeof ALL;
  coverage: CoverageFilter;
}

export const DEFAULT_FILTERS: MapFilters = {
  query: "",
  document: ALL,
  type: ALL,
  importance: ALL,
  status: ALL,
  coverage: ALL,
};

export interface MapView {
  documents: KnowledgeDocument[];
  concepts: Concept[];
  features: Feature[];
  mappings: Mapping[];
}

export interface CoverageSummary {
  coreTotal: number;
  coreCovered: number;
  corePercent: number;
  conceptsTotal: number;
  conceptsCovered: number;
  featuresTotal: number;
  featuresMapped: number;
  openGaps: number;
}

export interface DocumentCoverage {
  document: KnowledgeDocument;
  total: number;
  covered: number;
  coreTotal: number;
  coreCovered: number;
}

export interface Gaps {
  concepts: Concept[];
  features: Feature[];
}

export function coveredConceptIds(map: Pick<KnowledgeMap, "mappings">): Set<string> {
  return new Set(map.mappings.map((mapping) => mapping.concept));
}

export function mappedFeatureIds(map: Pick<KnowledgeMap, "mappings">): Set<string> {
  return new Set(map.mappings.map((mapping) => mapping.feature));
}

export function percent(part: number, total: number): number {
  if (total === 0) {
    return 0;
  }
  return Math.round((part / total) * 100);
}

export function primaryDocument(concept: Concept): string {
  return concept.sources[0].document;
}

export function conceptIsInDocument(concept: Concept, documentId: string): boolean {
  return concept.sources.some((source) => source.document === documentId);
}

export function findGaps(map: KnowledgeMap): Gaps {
  const covered = coveredConceptIds(map);
  const mapped = mappedFeatureIds(map);
  return {
    concepts: map.concepts.filter((concept) => concept.importance === "core" && !covered.has(concept.id)),
    features: map.features.filter((feature) => !mapped.has(feature.id)),
  };
}

export function coverageSummary(map: KnowledgeMap): CoverageSummary {
  const covered = coveredConceptIds(map);
  const mapped = mappedFeatureIds(map);
  const core = map.concepts.filter((concept) => concept.importance === "core");
  const coreCovered = core.filter((concept) => covered.has(concept.id)).length;
  const gaps = findGaps(map);
  return {
    coreTotal: core.length,
    coreCovered,
    corePercent: percent(coreCovered, core.length),
    conceptsTotal: map.concepts.length,
    conceptsCovered: map.concepts.filter((concept) => covered.has(concept.id)).length,
    featuresTotal: map.features.length,
    featuresMapped: map.features.filter((feature) => mapped.has(feature.id)).length,
    openGaps: gaps.concepts.length + gaps.features.length,
  };
}

export function coverageByDocument(map: KnowledgeMap): DocumentCoverage[] {
  const covered = coveredConceptIds(map);
  return map.documents.map((document) => {
    const concepts = map.concepts.filter((concept) => conceptIsInDocument(concept, document.id));
    const core = concepts.filter((concept) => concept.importance === "core");
    return {
      document,
      total: concepts.length,
      covered: concepts.filter((concept) => covered.has(concept.id)).length,
      coreTotal: core.length,
      coreCovered: core.filter((concept) => covered.has(concept.id)).length,
    };
  });
}

function normalise(text: string): string {
  return text.toLowerCase().trim();
}

function conceptMatchesQuery(concept: Concept, query: string): boolean {
  const haystack = [concept.id, concept.name, concept.technical, concept.summary].join(" ").toLowerCase();
  return haystack.includes(query);
}

function featureMatchesQuery(feature: Feature, query: string): boolean {
  return [feature.id, feature.name, feature.route ?? "", feature.path ?? ""].join(" ").toLowerCase().includes(query);
}

function conceptPassesFilters(concept: Concept, filters: MapFilters, covered: Set<string>): boolean {
  if (filters.document !== ALL && !conceptIsInDocument(concept, filters.document)) {
    return false;
  }
  if (filters.type !== ALL && concept.type !== filters.type) {
    return false;
  }
  if (filters.importance !== ALL && concept.importance !== filters.importance) {
    return false;
  }
  if (filters.coverage === "shown" && !covered.has(concept.id)) {
    return false;
  }
  if (filters.coverage === "missing" && covered.has(concept.id)) {
    return false;
  }
  return true;
}

function featurePassesFilters(feature: Feature, filters: MapFilters, mapped: Set<string>): boolean {
  if (filters.status !== ALL && feature.status !== filters.status) {
    return false;
  }
  if (filters.coverage === "shown" && !mapped.has(feature.id)) {
    return false;
  }
  if (filters.coverage === "missing" && mapped.has(feature.id)) {
    return false;
  }
  return true;
}

function featureFiltersAreActive(filters: MapFilters): boolean {
  return filters.status !== ALL;
}

function conceptFiltersAreActive(filters: MapFilters): boolean {
  return filters.document !== ALL || filters.type !== ALL || filters.importance !== ALL;
}

export function filtersAreActive(filters: MapFilters): boolean {
  return (
    normalise(filters.query) !== "" ||
    conceptFiltersAreActive(filters) ||
    featureFiltersAreActive(filters) ||
    filters.coverage !== ALL
  );
}

function applyQuery(view: MapView, query: string): MapView {
  if (query === "") {
    return view;
  }
  const conceptHits = new Set(
    view.concepts.filter((concept) => conceptMatchesQuery(concept, query)).map((concept) => concept.id),
  );
  const featureHits = new Set(
    view.features.filter((feature) => featureMatchesQuery(feature, query)).map((feature) => feature.id),
  );
  const linkedToHits = view.mappings.filter(
    (mapping) => conceptHits.has(mapping.concept) || featureHits.has(mapping.feature),
  );
  const conceptIds = new Set([...conceptHits, ...linkedToHits.map((mapping) => mapping.concept)]);
  const featureIds = new Set([...featureHits, ...linkedToHits.map((mapping) => mapping.feature)]);
  return {
    documents: view.documents,
    concepts: view.concepts.filter((concept) => conceptIds.has(concept.id)),
    features: view.features.filter((feature) => featureIds.has(feature.id)),
    mappings: view.mappings,
  };
}

function keepLinkedFeatures(features: Feature[], mappings: Mapping[], keepUnmapped: boolean): Feature[] {
  const linked = new Set(mappings.map((mapping) => mapping.feature));
  return features.filter((feature) => linked.has(feature.id) || keepUnmapped);
}

function keepLinkedConcepts(concepts: Concept[], mappings: Mapping[], keepUnmapped: boolean): Concept[] {
  const linked = new Set(mappings.map((mapping) => mapping.concept));
  return concepts.filter((concept) => linked.has(concept.id) || keepUnmapped);
}

export function filterMap(map: KnowledgeMap, filters: MapFilters): MapView {
  const covered = coveredConceptIds(map);
  const mapped = mappedFeatureIds(map);
  const query = normalise(filters.query);
  const filtered: MapView = {
    documents: map.documents.filter((document) => filters.document === ALL || document.id === filters.document),
    concepts: map.concepts.filter((concept) => conceptPassesFilters(concept, filters, covered)),
    features: map.features.filter((feature) => featurePassesFilters(feature, filters, mapped)),
    mappings: map.mappings,
  };
  const searched = applyQuery(filtered, query);
  const conceptIds = new Set(searched.concepts.map((concept) => concept.id));
  const featureIds = new Set(searched.features.map((feature) => feature.id));
  const mappings = searched.mappings.filter(
    (mapping) => conceptIds.has(mapping.concept) && featureIds.has(mapping.feature),
  );
  const onlyLinkedFeatures = conceptFiltersAreActive(filters) && filters.coverage !== "missing";
  const onlyLinkedConcepts = featureFiltersAreActive(filters) && filters.coverage !== "missing";
  const concepts = keepLinkedConcepts(searched.concepts, mappings, !onlyLinkedConcepts);
  const documentIds = new Set(concepts.flatMap((concept) => concept.sources.map((source) => source.document)));
  return {
    documents: searched.documents.filter((document) => documentIds.has(document.id)),
    concepts,
    features: keepLinkedFeatures(searched.features, mappings, !onlyLinkedFeatures),
    mappings,
  };
}

export function mappingsForConcept(map: Pick<KnowledgeMap, "mappings">, conceptId: string): Mapping[] {
  return map.mappings.filter((mapping) => mapping.concept === conceptId);
}

export function mappingsForFeature(map: Pick<KnowledgeMap, "mappings">, featureId: string): Mapping[] {
  return map.mappings.filter((mapping) => mapping.feature === featureId);
}

export function groupConceptsByDocument(view: MapView): { document: KnowledgeDocument; concepts: Concept[] }[] {
  return view.documents
    .map((document) => ({
      document,
      concepts: view.concepts.filter((concept) => primaryDocument(concept) === document.id),
    }))
    .filter((group) => group.concepts.length > 0);
}

export function groupConceptsByType(
  view: MapView,
  types: readonly ConceptType[],
): { type: ConceptType; concepts: Concept[] }[] {
  return types
    .map((type) => ({
      type,
      concepts: view.concepts.filter((concept) => concept.type === type),
    }))
    .filter((group) => group.concepts.length > 0);
}

export function mappingKey(conceptId: string, featureId: string): string {
  return `${conceptId}→${featureId}`;
}

export function mappingIndex(mappings: readonly Mapping[]): Map<string, Mapping> {
  return new Map(mappings.map((mapping) => [mappingKey(mapping.concept, mapping.feature), mapping]));
}

export function formatPages(pages: readonly number[]): string {
  const sorted = [...new Set(pages)].sort((first, second) => first - second);
  const ranges: string[] = [];
  let start = sorted[0];
  let previous = sorted[0];
  for (const page of sorted.slice(1)) {
    if (page === previous + 1) {
      previous = page;
      continue;
    }
    ranges.push(start === previous ? `${start}` : `${start}–${previous}`);
    start = page;
    previous = page;
  }
  if (start !== undefined) {
    ranges.push(start === previous ? `${start}` : `${start}–${previous}`);
  }
  return ranges.join(", ");
}

export function fileName(path: string): string {
  return path.split("/").pop() ?? path;
}

export type DiagramMode = "shown" | "core" | "all";

export const DIAGRAM_MODES: readonly DiagramMode[] = ["shown", "core", "all"];

export function diagramFilters(mode: DiagramMode, documentId: string): MapFilters {
  return {
    ...DEFAULT_FILTERS,
    document: documentId,
    coverage: mode === "shown" ? "shown" : ALL,
    importance: mode === "core" ? "core" : ALL,
  };
}
