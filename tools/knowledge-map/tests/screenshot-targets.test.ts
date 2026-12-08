import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { KNOWLEDGE_MAP } from "../knowledge-map.ts";
import { SCREENSHOT_TARGETS } from "../screenshots/screenshot-targets.ts";

const SCREEN_KINDS = new Set(["page", "component"]);

describe("screenshot targets", () => {
  it("cover every page and component that has a route", () => {
    const targeted = new Set(SCREENSHOT_TARGETS.map((target) => target.feature));
    const missing = KNOWLEDGE_MAP.features
      .filter((feature) => SCREEN_KINDS.has(feature.kind) && feature.route !== undefined)
      .map((feature) => feature.id)
      .filter((id) => !targeted.has(id));
    assert.deepEqual(missing, []);
  });

  it("name only features that are in the map", () => {
    const known = new Set(KNOWLEDGE_MAP.features.map((feature) => feature.id));
    const unknown = SCREENSHOT_TARGETS.map((target) => target.feature).filter((id) => !known.has(id));
    assert.deepEqual(unknown, []);
  });

  it("open each feature on its own page", () => {
    const routes = new Map(KNOWLEDGE_MAP.features.map((feature) => [feature.id, feature.route?.split("#")[0]]));
    const mismatched = SCREENSHOT_TARGETS.filter((target) => routes.get(target.feature) !== target.route).map(
      (target) => `${target.feature}: ${target.route} vs ${routes.get(target.feature)}`,
    );
    assert.deepEqual(mismatched, []);
  });
});
