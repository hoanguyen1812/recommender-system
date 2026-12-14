import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { savedDataResponse } from "../screenshots/saved-data-mock.ts";
import { NO_SAVED_DATA, SCREENSHOT_TARGETS } from "../screenshots/screenshot-targets.ts";

const BASE = "http://localhost:3000/api/me";
const SEED = {
  searches: [{ id: "a" }, { id: "b" }],
  plans: [{ id: "plan-1" }],
};

describe("saved-data mock for screenshots", () => {
  it("serves the seeded searches up to the requested limit and the seeded plans", () => {
    assert.deepEqual(savedDataResponse(SEED, "GET", `${BASE}/searches?limit=1`), { status: 200, body: [{ id: "a" }] });
    assert.deepEqual(savedDataResponse(SEED, "GET", `${BASE}/plans`), { status: 200, body: SEED.plans });
    assert.deepEqual(savedDataResponse(SEED, "GET", `${BASE}/plans/plan-1`), { status: 200, body: { id: "plan-1" } });
    assert.equal(savedDataResponse(SEED, "GET", `${BASE}/plans/missing`).status, 404);
  });

  it("serves the seeded ratings, or none", () => {
    const rating = { recipeId: 1, recipeName: "Omelette", stars: 4 };
    assert.deepEqual(savedDataResponse({ ...SEED, ratings: [rating] }, "GET", `${BASE}/ratings`), {
      status: 200,
      body: { ratings: [rating] },
    });
    assert.deepEqual(savedDataResponse(SEED, "GET", `${BASE}/ratings`), { status: 200, body: { ratings: [] } });
  });

  it("has no saved fridge preference", () => {
    assert.deepEqual(savedDataResponse(SEED, "GET", `${BASE}/preferences/fridge`), {
      status: 200,
      body: { value: null },
    });
  });

  it("accepts writes without storing them", () => {
    assert.deepEqual(savedDataResponse(SEED, "POST", `${BASE}/searches`), { status: 200, body: { id: "screenshot" } });
    assert.deepEqual(savedDataResponse(SEED, "PUT", `${BASE}/preferences/fridge`), { status: 204 });
    assert.deepEqual(savedDataResponse(NO_SAVED_DATA, "GET", `${BASE}/searches`), { status: 200, body: [] });
  });

  it("gives every saved-data screenshot plans and searches to show", () => {
    const seeded = SCREENSHOT_TARGETS.filter((target) => target.savedData !== undefined);
    assert.ok(seeded.length >= 3);
    for (const target of seeded) {
      assert.ok((target.savedData?.searches.length ?? 0) > 0, target.feature);
      assert.ok((target.savedData?.plans.length ?? 0) > 0, target.feature);
    }
  });
});
