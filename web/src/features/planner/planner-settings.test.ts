import { describe, expect, it } from "vitest";

import { PLANNER_PRESETS, weeklyPlanRequestFrom } from "@/features/planner/planner-settings";

describe("weekly planner settings", () => {
  it("sends the busy weekday preset as limits plus a protein target", () => {
    const request = weeklyPlanRequestFrom(PLANNER_PRESETS[0].settings);
    expect(request.constraints?.maxDurationMinutes).toBe(30);
    expect(request.constraints?.kcal).toEqual({ maximum: 700 });
    expect(request.constraints?.protein).toEqual({ minimum: 30 });
    expect(request.targets).toEqual({ kcal: null, protein: 40 });
    expect(request.meals).toBe(5);
  });
});
