// @vitest-environment node
import { describe, expect, it } from "vitest";

import { canonicalCatalogName } from "./ingredient-matching";

describe("coriander and cilantro", () => {
  it.each([
    ["coriander", "coriander"],
    ["ground coriander", "ground coriander"],
    ["fresh coriander", "cilantro"],
    ["coriander leaf", "cilantro"],
    ["fresh cilantro", "cilantro"],
  ])("reads %s as %s", (typed, canonical) => {
    expect(canonicalCatalogName(typed)).toBe(canonical);
  });
});
