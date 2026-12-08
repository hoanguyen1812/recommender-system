import type { Concept, Feature, KnowledgeDocument } from "../knowledge-map.ts";
import type { MapView } from "./model.ts";

const CLASS_DEFINITIONS = [
  "classDef document fill:#eef2ff,stroke:#4f46e5,color:#1e1b4b",
  "classDef core stroke:#166534,stroke-width:3px",
  "classDef supporting stroke:#78716c,stroke-dasharray:4 3",
  "classDef done fill:#dcfce7,stroke:#166534,color:#052e16",
  "classDef placeholder fill:#fef3c7,stroke:#92400e,color:#451a03",
  "classDef planned fill:#f5f5f4,stroke:#57534e,stroke-dasharray:4 3,color:#1c1917",
  "classDef unmapped stroke:#b91c1c,stroke-width:3px",
];

function nodeId(prefix: string, id: string): string {
  return `${prefix}_${id.replace(/[^a-zA-Z0-9]/g, "_")}`;
}

export function documentNodeId(document: KnowledgeDocument): string {
  return nodeId("d", document.id);
}

export function conceptNodeId(concept: Concept): string {
  return nodeId("c", concept.id);
}

export function featureNodeId(feature: Feature): string {
  return nodeId("f", feature.id);
}

function label(text: string): string {
  return `["${text.replace(/"/g, "#quot;")}"]`;
}

function classLine(className: string, ids: readonly string[]): string[] {
  if (ids.length === 0) {
    return [];
  }
  return [`  class ${ids.join(",")} ${className}`];
}

export function toMermaid(view: MapView): string {
  const linkedConcepts = new Set(view.mappings.map((mapping) => mapping.concept));
  const linkedFeatures = new Set(view.mappings.map((mapping) => mapping.feature));
  const visibleDocuments = new Set(view.documents.map((document) => document.id));
  const lines = ["flowchart LR"];

  for (const document of view.documents) {
    lines.push(`  ${documentNodeId(document)}${label(`${document.id}: ${document.title}`)}`);
  }
  for (const concept of view.concepts) {
    const marker = concept.importance === "core" ? "★ " : "";
    lines.push(`  ${conceptNodeId(concept)}${label(`${marker}${concept.name}`)}`);
  }
  for (const feature of view.features) {
    lines.push(`  ${featureNodeId(feature)}${label(`${feature.name} (${feature.status})`)}`);
  }

  for (const concept of view.concepts) {
    for (const source of concept.sources) {
      if (visibleDocuments.has(source.document)) {
        lines.push(`  ${nodeId("d", source.document)} --> ${conceptNodeId(concept)}`);
      }
    }
  }
  for (const mapping of view.mappings) {
    lines.push(`  ${nodeId("c", mapping.concept)} -->|${mapping.relation}| ${nodeId("f", mapping.feature)}`);
  }

  lines.push(...CLASS_DEFINITIONS.map((definition) => `  ${definition}`));
  lines.push(...classLine("document", view.documents.map(documentNodeId)));
  for (const importance of ["core", "supporting"] as const) {
    const ids = view.concepts.filter((concept) => concept.importance === importance).map(conceptNodeId);
    lines.push(...classLine(importance, ids));
  }
  for (const status of ["done", "placeholder", "planned"] as const) {
    const ids = view.features.filter((feature) => feature.status === status).map(featureNodeId);
    lines.push(...classLine(status, ids));
  }
  const unmapped = [
    ...view.concepts.filter((concept) => !linkedConcepts.has(concept.id)).map(conceptNodeId),
    ...view.features.filter((feature) => !linkedFeatures.has(feature.id)).map(featureNodeId),
  ];
  lines.push(...classLine("unmapped", unmapped));
  return `${lines.join("\n")}\n`;
}
