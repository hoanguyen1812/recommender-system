import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { KNOWLEDGE_MAP, type KnowledgeMap } from "../knowledge-map.ts";
import { createCodebaseProbe } from "../core/codebase-probe.ts";
import { REPO_ROOT } from "../core/paths.ts";
import { coverageReport, validateKnowledgeMap, type CodebaseProbe } from "../core/validate.ts";

const EVERYTHING_EXISTS: CodebaseProbe = {
  fileExists: () => true,
  routeExists: () => true,
};

function smallMap(): KnowledgeMap {
  return {
    documents: [
      {
        id: "ws_2026_1",
        file: "Requirements/knowledge/ws_2026_1.pdf",
        title: "Intro",
        topic: "",
        pageCount: 10,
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
        sources: [{ document: "ws_2026_1", pages: [3] }],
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
    ],
    mappings: [
      {
        concept: "tf-idf",
        feature: "page-pantry",
        relation: "implements",
        note: "Scores ingredients.",
      },
    ],
  };
}

describe("validateKnowledgeMap", () => {
  it("accepts a consistent map", () => {
    assert.deepEqual(validateKnowledgeMap(smallMap(), EVERYTHING_EXISTS), []);
  });

  it("reports mappings to unknown concepts and features", () => {
    const map = smallMap();
    map.mappings.push({
      concept: "missing-concept",
      feature: "missing-feature",
      relation: "explains",
      note: "",
    });
    assert.deepEqual(validateKnowledgeMap(map, EVERYTHING_EXISTS), [
      "Mapping to missing-feature uses unknown concept: missing-concept",
      "Mapping from missing-concept uses unknown feature: missing-feature",
    ]);
  });

  it("reports duplicate ids", () => {
    const map = smallMap();
    map.concepts.push({ ...map.concepts[0] });
    map.features.push({ ...map.features[0] });
    assert.deepEqual(validateKnowledgeMap(map, EVERYTHING_EXISTS), [
      "Duplicate concept id: tf-idf",
      "Duplicate feature id: page-pantry",
    ]);
  });

  it("reports a concept without a source and pages beyond the document", () => {
    const map = smallMap();
    map.concepts.push({ ...map.concepts[0], id: "orphan", sources: [] });
    map.concepts.push({
      ...map.concepts[0],
      id: "too-far",
      sources: [{ document: "ws_2026_1", pages: [11] }],
    });
    assert.deepEqual(validateKnowledgeMap(map, EVERYTHING_EXISTS), [
      "Concept has no source: orphan",
      "Concept too-far cites ws_2026_1 pages beyond 10: 11",
    ]);
  });

  it("reports paths and routes that do not exist", () => {
    const map = smallMap();
    map.features[0].route = "/nowhere";
    map.features.push({
      id: "page-unbuilt",
      name: "Unbuilt",
      kind: "page",
      status: "placeholder",
    });
    const probe: CodebaseProbe = {
      fileExists: (path) => path.startsWith("Requirements/"),
      routeExists: () => false,
    };
    assert.deepEqual(validateKnowledgeMap(map, probe), [
      "Feature page-pantry path not found: web/src/app/pantry/page.tsx",
      "Feature page-pantry route not found: /nowhere",
      "Feature page-unbuilt is placeholder but has no file path",
    ]);
  });
});

describe("the real knowledge map", () => {
  const probe = createCodebaseProbe(REPO_ROOT);

  it("passes every check against this codebase", () => {
    assert.deepEqual(validateKnowledgeMap(KNOWLEDGE_MAP, probe), []);
  });

  it("resolves static, dynamic and hash routes", () => {
    assert.equal(probe.routeExists("/"), true);
    assert.equal(probe.routeExists("/recipes/view?id=42"), true);
    assert.equal(probe.routeExists("/about#glossary"), true);
    assert.equal(probe.routeExists("/api/recipes/42/similar"), true);
    assert.equal(probe.routeExists("/no-such-page"), false);
  });

  it("prints a coverage report", () => {
    const report = coverageReport(KNOWLEDGE_MAP).join("\n");
    assert.match(report, /Core concepts shown on the site:/);
    assert.match(report, /ws_2026_8/);
  });
});
