import type { Feature, Mapping } from "../knowledge-map.ts";
import type { ConceptType, FeatureStatus, Importance } from "../core/model.ts";

export interface TermCopy {
  label: string;
  description: string;
}

type Relation = Mapping["relation"];
type FeatureKind = Feature["kind"];

export const RELATION_COPY: Record<Relation, TermCopy> = {
  implements: {
    label: "Implements",
    description: "The feature runs this method or rule when it makes suggestions.",
  },
  visualises: {
    label: "Shows",
    description: "The feature makes this idea visible on screen.",
  },
  explains: {
    label: "Explains",
    description: "The feature explains this idea in words, for example on How it works.",
  },
  evaluates: {
    label: "Measures",
    description: "The feature measures how well the methods do with this measure.",
  },
};

export const RELATION_ORDER: readonly Relation[] = ["implements", "visualises", "explains", "evaluates"];

export const CONCEPT_TYPE_COPY: Record<ConceptType, TermCopy> = {
  method: {
    label: "Method",
    description: "An algorithm or scoring rule (technical: method).",
  },
  metric: {
    label: "Measure",
    description: "A way to score how good recommendations are (technical: metric).",
  },
  data: {
    label: "Data",
    description: "How data is prepared, split or represented (technical: data).",
  },
  concept: {
    label: "Idea",
    description: "A general idea such as cold start or explainability (technical: concept).",
  },
  other: {
    label: "Other",
    description: "Anything else the course covers, such as a study or a process.",
  },
};

export const CONCEPT_TYPE_ORDER: readonly ConceptType[] = ["method", "metric", "data", "concept", "other"];

export const IMPORTANCE_COPY: Record<Importance, TermCopy> = {
  core: {
    label: "Core",
    description: "The course puts weight on it, so it is likely to be assessed.",
  },
  supporting: {
    label: "Supporting",
    description: "Background or detail that supports a core idea.",
  },
};

export const STATUS_COPY: Record<FeatureStatus, TermCopy> = {
  done: { label: "Done", description: "Finished in this version." },
  placeholder: {
    label: "Preview data",
    description: "Works now on sample recipes. The real models replace it in Phase 2.",
  },
  planned: {
    label: "Phase 2",
    description: "Planned for Phase 2. Not built yet.",
  },
};

export const STATUS_ORDER: readonly FeatureStatus[] = ["done", "placeholder", "planned"];

export const FEATURE_KIND_COPY: Record<FeatureKind, string> = {
  page: "Page",
  component: "Part of a page",
  api: "API endpoint",
  provider: "Recommendation engine",
};

export const COURSE_MAP_COPY = {
  eyebrow: "Internal · Recipe Recommender",
  title: "Course map",
  lead: "Which ideas from the eight course documents the demo site shows, and where it shows them.",
  generated: "Generated {date} from knowledge-map.ts",
  rebuild: "Edit knowledge-map.ts, then run npm run export:course-map to rebuild this file.",
  noScript:
    "JavaScript is off, so zoom, filters and the details panel are not available. The diagram, matrix, gaps and documents below are complete.",
  theme: { toDark: "Dark mode", toLight: "Light mode" },
  skip: "Skip to the content",
  nav: {
    label: "Sections",
    overview: "Overview",
    diagram: "Diagram",
    matrix: "Matrix",
    gaps: "Gaps",
    documents: "Documents",
  },
  kpis: {
    label: "Coverage at a glance",
    corePercent: {
      label: "Core concepts shown",
      hint: "{covered} of {total} core concepts",
    },
    concepts: {
      label: "Concepts shown",
      hint: "{covered} of {total}, core and supporting",
    },
    features: {
      label: "Features linked",
      hint: "{mapped} of {total} features show a concept",
    },
    gaps: {
      label: "Open gaps",
      hint: "{concepts} concepts not shown, {features} features without a concept",
    },
  },
  overview: {
    title: "Overview",
    description: "How much of each course document the site shows, and how far the features are built.",
    perDocument: "Core concepts shown per document",
    core: "{covered} of {total} core",
    all: "{covered} of {total} concepts in total",
    progressLabel: "{title}: {covered} of {total} core concepts shown",
    statusTitle: "Features by status",
    statusCount: "{count} features",
    relationTitle: "Links by type",
    relationCount: "{count} links",
  },
  legend: {
    title: "Legend",
    relations: "Link types",
    importance: "Concept importance",
    status: "Feature status",
    notLinked: "Not linked yet",
    notLinkedDescription: "No link to the other side yet. These are the gaps.",
  },
  diagram: {
    title: "Diagram",
    description: "Course documents on the left, the concepts they teach in the middle, and the site features that show them on the right.",
    hint: "Hover or focus a box to light up its links. Select it to see details. Drag to move, Ctrl + scroll to zoom.",
    skip: "Skip past the diagram",
    region: "Diagram of course documents, concepts and features",
    show: "Show",
    showOptions: {
      shown: "Concepts shown on the site",
      core: "Core concepts",
      all: "All concepts",
    },
    document: "Document",
    allDocuments: "All documents",
    columns: {
      documents: "Course documents",
      concepts: "Concepts",
      features: "Site features",
    },
    counts: "{documents} documents · {concepts} concepts · {features} features",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    fitWidth: "Fit width",
    fit: "Fit to view",
    downloadSvg: "SVG",
    downloadPng: "PNG",
    downloadMermaid: "Mermaid",
    downloadLabel: "Download the diagram as {format}",
    downloads: "Download",
    exportFailed: "The image could not be created. Try SVG, or a smaller view.",
    nodeDocument: "{number}. {title}, course document",
    nodeConcept: "{name}, concept, {importance}{linked}",
    nodeFeature: "{name}, feature, {status}{linked}",
    notLinkedSuffix: ", not linked yet",
    fileStem: "course-map",
    empty: "Nothing to show for this document with this choice.",
  },
  matrix: {
    title: "Matrix",
    description: "Course concepts (rows) against site features (columns). Each filled cell is a link. Select a name to see details.",
    region: "Concept and feature matrix. Scroll sideways to see every feature.",
    caption: "Course concepts against site features",
    conceptColumn: "Course concept",
    cell: "{concept}: {relation} by {feature}",
    printTitle: "Links between concepts and features",
    printConcept: "Concept",
    printRelation: "Link",
    printFeature: "Feature",
    printNote: "Note",
  },
  filters: {
    title: "Filters",
    search: "Search",
    searchPlaceholder: "e.g. TF-IDF or pantry",
    document: "Course document",
    allDocuments: "All documents",
    type: "Concept type",
    allTypes: "All types",
    importance: "Importance",
    allImportance: "Core and supporting",
    status: "Feature status",
    allStatuses: "Any status",
    coverage: "Shown on the site",
    coverageOptions: {
      all: "Shown or not",
      shown: "Shown",
      missing: "Not shown yet",
    },
    groupBy: "Group rows by",
    groupOptions: { document: "Document", type: "Concept type" },
    clear: "Clear filters",
    counts: "{concepts} concepts · {features} features · {links} links",
  },
  empty: {
    title: "Nothing matches these filters",
    body: "Try a shorter search or clear the filters.",
  },
  gaps: {
    title: "Gaps",
    description: "What is still missing on either side of the map.",
    concepts: "Concepts not shown yet",
    conceptsHint: "Core concepts that no feature demonstrates. Source: the course document and page.",
    features: "Features without a concept",
    featuresHint: "Site features that no course concept supports yet. Source: the route or file.",
    none: "None. Everything here is linked.",
  },
  documents: {
    title: "Documents",
    description: "The eight course PDFs the concepts come from.",
    caption: "Course documents and how many of their concepts the site shows",
    number: "No.",
    document: "Document",
    file: "File",
    pages: "Pages",
    core: "Core shown",
    all: "All shown",
  },
  panel: {
    concept: "Course concept",
    feature: "Site feature",
    document: "Course document",
    technical: "Course term",
    sources: "Where it is in the course",
    pages: "p. {pages}",
    pageCount: "{count} pages",
    linkedFeatures: "Shown by",
    linkedConcepts: "Demonstrates",
    concepts: "Concepts in this document",
    noFeatures: "No feature shows this yet.",
    noConcepts: "Not linked to a course concept yet.",
    shown: "Shown on the site",
    notShown: "Not shown yet",
    onSite: "On the site",
    route: "Route",
    code: "Code",
    screenshot: "Screenshot",
    screenshotAlt: "Screenshot of {name} on the demo site",
    inferred: "Read from context rather than stated on a slide. Confirmed during review.",
    close: "Close details",
  },
  viewer: {
    label: "Screenshot viewer",
    open: "Open the screenshot of {name} in the image viewer",
    hint: "Enlarge",
    close: "Close the image viewer",
    previous: "Previous screenshot",
    next: "Next screenshot",
    actualSize: "Actual size",
    fit: "Fit to screen",
    position: "{index} of {total}",
    help: "Arrow keys: previous or next. Esc: close.",
  },
} as const;

export function fillTemplate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, key: string) => {
    const value = values[key];
    return value === undefined ? placeholder : String(value);
  });
}
