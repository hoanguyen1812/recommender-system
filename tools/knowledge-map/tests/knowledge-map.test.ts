import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { KNOWLEDGE_MAP, type KnowledgeMap } from "../knowledge-map.ts";
import { connectedNodeIds, graphNodeId, isEdgeHighlighted, layoutGraph } from "../core/graph-layout.ts";
import { toMermaid } from "../core/mermaid.ts";
import { coverageByDocument, coverageSummary, DEFAULT_FILTERS, filterMap, findGaps, formatPages } from "../core/model.ts";
import { fillTemplate } from "../page/copy.ts";
import { knowledgeMapMarkdown } from "../core/report.ts";

const TINY_MAP: KnowledgeMap = {
  documents: [
    {
      id: "ws_2026_1",
      file: "Requirements/knowledge/ws_2026_1.pdf",
      title: "Intro",
      topic: "",
      pageCount: 20,
    },
    {
      id: "ws_2026_2",
      file: "Requirements/knowledge/ws_2026_2.pdf",
      title: "Evaluation",
      topic: "",
      pageCount: 20,
    },
  ],
  concepts: [
    {
      id: "tf-idf",
      name: "Word weighting",
      summary: "Rare words count more.",
      technical: "TF-IDF",
      type: "method",
      importance: "core",
      sources: [{ document: "ws_2026_1", pages: [3, 4] }],
    },
    {
      id: "ndcg",
      name: "Ranking quality",
      summary: "Good items near the top score higher.",
      technical: "NDCG@K",
      type: "metric",
      importance: "core",
      sources: [{ document: "ws_2026_2", pages: [10] }],
    },
    {
      id: "sparsity",
      name: "Sparse data",
      summary: "Most ratings are missing.",
      technical: "Data sparsity",
      type: "data",
      importance: "supporting",
      sources: [
        { document: "ws_2026_1", pages: [8] },
        { document: "ws_2026_2", pages: [12] },
      ],
    },
  ],
  features: [
    {
      id: "page-pantry",
      name: "Pantry",
      kind: "page",
      status: "done",
      path: "web/src/app/pantry/page.tsx",
    },
    {
      id: "page-home",
      name: "Home",
      kind: "page",
      status: "placeholder",
      path: "web/src/app/page.tsx",
    },
    {
      id: "page-evaluation",
      name: "Evaluation",
      kind: "page",
      status: "planned",
    },
  ],
  mappings: [
    {
      concept: "tf-idf",
      feature: "page-pantry",
      relation: "implements",
      note: "Scores ingredients.",
    },
    {
      concept: "sparsity",
      feature: "page-evaluation",
      relation: "explains",
      note: "Explains sparsity.",
    },
  ],
};

describe("coverage", () => {
  it("summarises core coverage and gaps", () => {
    assert.deepEqual(coverageSummary(TINY_MAP), {
      coreTotal: 2,
      coreCovered: 1,
      corePercent: 50,
      conceptsTotal: 3,
      conceptsCovered: 2,
      featuresTotal: 3,
      featuresMapped: 2,
      openGaps: 2,
    });
    const gaps = findGaps(TINY_MAP);
    assert.deepEqual(
      gaps.concepts.map((concept) => concept.id),
      ["ndcg"],
    );
    assert.deepEqual(
      gaps.features.map((feature) => feature.id),
      ["page-home"],
    );
  });

  it("counts a concept in every document it cites", () => {
    assert.deepEqual(
      coverageByDocument(TINY_MAP).map((row) => [row.document.id, row.covered, row.total]),
      [
        ["ws_2026_1", 2, 2],
        ["ws_2026_2", 1, 2],
      ],
    );
  });

  it("formats page lists as ranges", () => {
    assert.equal(formatPages([7, 3, 4, 5, 10]), "3–5, 7, 10");
  });
});

describe("filterMap", () => {
  it("keeps everything with the default filters", () => {
    const view = filterMap(TINY_MAP, DEFAULT_FILTERS);
    assert.equal(view.concepts.length, 3);
    assert.equal(view.features.length, 3);
    assert.equal(view.mappings.length, 2);
  });

  it("searches concepts and keeps the features they link to", () => {
    const view = filterMap(TINY_MAP, { ...DEFAULT_FILTERS, query: "tf-idf" });
    assert.deepEqual(
      view.concepts.map((concept) => concept.id),
      ["tf-idf"],
    );
    assert.deepEqual(
      view.features.map((feature) => feature.id),
      ["page-pantry"],
    );
    assert.deepEqual(
      view.documents.map((document) => document.id),
      ["ws_2026_1"],
    );
  });

  it("shows only gaps when asked for what is missing", () => {
    const view = filterMap(TINY_MAP, {
      ...DEFAULT_FILTERS,
      coverage: "missing",
    });
    assert.deepEqual(
      view.concepts.map((concept) => concept.id),
      ["ndcg"],
    );
    assert.deepEqual(
      view.features.map((feature) => feature.id),
      ["page-home"],
    );
    assert.deepEqual(view.mappings, []);
  });

  it("narrows features to those linked when a concept filter is on", () => {
    const view = filterMap(TINY_MAP, { ...DEFAULT_FILTERS, type: "method" });
    assert.deepEqual(
      view.concepts.map((concept) => concept.id),
      ["tf-idf"],
    );
    assert.deepEqual(
      view.features.map((feature) => feature.id),
      ["page-pantry"],
    );
  });

  it("narrows concepts to those linked when a status filter is on", () => {
    const view = filterMap(TINY_MAP, { ...DEFAULT_FILTERS, status: "planned" });
    assert.deepEqual(
      view.features.map((feature) => feature.id),
      ["page-evaluation"],
    );
    assert.deepEqual(
      view.concepts.map((concept) => concept.id),
      ["sparsity"],
    );
  });
});

describe("layoutGraph", () => {
  const layout = layoutGraph(filterMap(TINY_MAP, DEFAULT_FILTERS));

  it("places documents, concepts and features in three columns without overlaps", () => {
    const columns = new Set(layout.nodes.map((node) => `${node.kind}:${node.x}`));
    assert.equal(columns.size, 3);
    for (const kind of ["document", "concept", "feature"] as const) {
      const tops = layout.nodes.filter((node) => node.kind === kind).map((node) => node.y);
      const sorted = [...tops].sort((first, second) => first - second);
      sorted.slice(1).forEach((top, index) => assert.ok(top > sorted[index]));
    }
  });

  it("links every cited document and every mapping", () => {
    assert.equal(layout.edges.length, 4 + 2);
    assert.equal(layout.nodes.find((node) => node.entityId === "page-home")?.linked, false);
  });

  it("highlights the path through a selected concept", () => {
    const connected = connectedNodeIds(layout, graphNodeId("concept", "sparsity"));
    assert.deepEqual([...connected].sort(), [
      "concept:sparsity",
      "document:ws_2026_1",
      "document:ws_2026_2",
      "feature:page-evaluation",
    ]);
    const highlighted = layout.edges.filter((edge) => isEdgeHighlighted(edge, connected));
    assert.equal(highlighted.length, 3);
  });

  it("follows a feature back to its documents", () => {
    const connected = connectedNodeIds(layout, graphNodeId("feature", "page-pantry"));
    assert.deepEqual([...connected].sort(), ["concept:tf-idf", "document:ws_2026_1", "feature:page-pantry"]);
  });

  it("lays out the real map", () => {
    const real = layoutGraph(filterMap(KNOWLEDGE_MAP, DEFAULT_FILTERS));
    assert.equal(
      real.nodes.length,
      KNOWLEDGE_MAP.documents.length + KNOWLEDGE_MAP.concepts.length + KNOWLEDGE_MAP.features.length,
    );
  });
});

describe("exports", () => {
  it("writes Mermaid with marked core concepts, statuses and unlinked nodes", () => {
    const mermaid = toMermaid(filterMap(TINY_MAP, DEFAULT_FILTERS));
    assert.equal(mermaid.startsWith("flowchart LR\n"), true);
    assert.ok(mermaid.includes('c_tf_idf["★ Word weighting"]'));
    assert.ok(mermaid.includes("c_tf_idf -->|implements| f_page_pantry"));
    assert.ok(mermaid.includes("d_ws_2026_2 --> c_sparsity"));
    assert.ok(mermaid.includes("class c_ndcg,f_page_home unmapped"));
  });

  it("writes the report with a diagram and a concept to feature table", () => {
    const markdown = knowledgeMapMarkdown(TINY_MAP);
    assert.ok(markdown.includes("```mermaid"));
    assert.ok(
      markdown.includes(
        "| Word weighting | TF-IDF | ws_2026_1 p. 3–4 | implements | Pantry | done | Scores ingredients. |",
      ),
    );
    assert.ok(markdown.includes("### Core concepts not shown yet (1)"));
  });
});

describe("fillTemplate", () => {
  it("fills named placeholders and leaves unknown ones", () => {
    assert.equal(fillTemplate("{a} of {b} ({c})", { a: 3, b: "9" }), "3 of 9 ({c})");
  });
});
