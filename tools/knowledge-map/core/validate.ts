import type { KnowledgeMap } from "../knowledge-map.ts";
import { coverageByDocument, coverageSummary, findGaps } from "./model.ts";

export interface CodebaseProbe {
  fileExists: (pathFromRepoRoot: string) => boolean;
  routeExists: (route: string) => boolean;
}

function duplicates(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) {
      repeated.add(id);
    }
    seen.add(id);
  }
  return [...repeated];
}

function duplicateIdIssues(map: KnowledgeMap): string[] {
  const groups: [string, string[]][] = [
    ["document", map.documents.map((document) => document.id)],
    ["concept", map.concepts.map((concept) => concept.id)],
    ["feature", map.features.map((feature) => feature.id)],
    ["mapping", map.mappings.map((mapping) => `${mapping.concept} → ${mapping.feature}`)],
  ];
  return groups.flatMap(([kind, ids]) => duplicates(ids).map((id) => `Duplicate ${kind} id: ${id}`));
}

function mappingReferenceIssues(map: KnowledgeMap): string[] {
  const conceptIds = new Set(map.concepts.map((concept) => concept.id));
  const featureIds = new Set(map.features.map((feature) => feature.id));
  const issues: string[] = [];
  for (const mapping of map.mappings) {
    if (!conceptIds.has(mapping.concept)) {
      issues.push(`Mapping to ${mapping.feature} uses unknown concept: ${mapping.concept}`);
    }
    if (!featureIds.has(mapping.feature)) {
      issues.push(`Mapping from ${mapping.concept} uses unknown feature: ${mapping.feature}`);
    }
  }
  return issues;
}

function sourceIssues(map: KnowledgeMap): string[] {
  const pageCounts = new Map(map.documents.map((document) => [document.id, document.pageCount]));
  const issues: string[] = [];
  for (const concept of map.concepts) {
    if (concept.sources.length === 0) {
      issues.push(`Concept has no source: ${concept.id}`);
    }
    for (const source of concept.sources) {
      const pageCount = pageCounts.get(source.document);
      if (pageCount === undefined) {
        issues.push(`Concept ${concept.id} cites unknown document: ${source.document}`);
        continue;
      }
      if (source.pages.length === 0) {
        issues.push(`Concept ${concept.id} cites ${source.document} without a page`);
      }
      const outOfRange = source.pages.filter((page) => page < 1 || page > pageCount);
      if (outOfRange.length > 0) {
        issues.push(
          `Concept ${concept.id} cites ${source.document} pages beyond ${pageCount}: ${outOfRange.join(", ")}`,
        );
      }
    }
  }
  return issues;
}

function documentFileIssues(map: KnowledgeMap, probe: CodebaseProbe): string[] {
  return map.documents
    .filter((document) => !probe.fileExists(document.file))
    .map((document) => `Document file not found: ${document.file}`);
}

function featureLocationIssues(map: KnowledgeMap, probe: CodebaseProbe): string[] {
  const issues: string[] = [];
  for (const feature of map.features) {
    if (feature.status !== "planned" && !feature.path) {
      issues.push(`Feature ${feature.id} is ${feature.status} but has no file path`);
    }
    if (feature.path && !probe.fileExists(feature.path)) {
      issues.push(`Feature ${feature.id} path not found: ${feature.path}`);
    }
    if (feature.route && !probe.routeExists(feature.route)) {
      issues.push(`Feature ${feature.id} route not found: ${feature.route}`);
    }
  }
  return issues;
}

export function validateKnowledgeMap(map: KnowledgeMap, probe: CodebaseProbe): string[] {
  return [
    ...duplicateIdIssues(map),
    ...mappingReferenceIssues(map),
    ...sourceIssues(map),
    ...documentFileIssues(map, probe),
    ...featureLocationIssues(map, probe),
  ];
}

export function coverageReport(map: KnowledgeMap): string[] {
  const summary = coverageSummary(map);
  const gaps = findGaps(map);
  const lines = [
    "Knowledge map coverage",
    `  Core concepts shown on the site: ${summary.coreCovered}/${summary.coreTotal} (${summary.corePercent}%)`,
    `  All concepts shown: ${summary.conceptsCovered}/${summary.conceptsTotal}`,
    `  Features linked to a concept: ${summary.featuresMapped}/${summary.featuresTotal}`,
    `  Mappings: ${map.mappings.length}`,
    "",
    "Per document (core shown / core, all shown / all)",
  ];
  for (const row of coverageByDocument(map)) {
    lines.push(
      `  ${row.document.id}  ${row.coreCovered}/${row.coreTotal} core, ${row.covered}/${row.total} all  ${row.document.title}`,
    );
  }
  lines.push("", `Core concepts not shown yet (${gaps.concepts.length})`);
  lines.push(...gaps.concepts.map((concept) => `  ${concept.id}`));
  lines.push("", `Features without a concept (${gaps.features.length})`);
  lines.push(...gaps.features.map((feature) => `  ${feature.id}`));
  return lines;
}
