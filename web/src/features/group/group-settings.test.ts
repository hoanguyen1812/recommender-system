import { describe, expect, it } from "vitest";

import {
  DEFAULT_GROUP_SETTINGS,
  GROUP_PRESETS,
  groupRequestFrom,
  memberIssues,
  newMember,
  nextMemberId,
} from "@/features/group/group-settings";

describe("group settings", () => {
  it("flags blank and repeated names, ignoring case and spaces", () => {
    expect(memberIssues([newMember(1, "Alex"), newMember(2, " alex ")])).toEqual(["Names must be different."]);
    expect(memberIssues([newMember(1, " "), newMember(2, "Sam")])).toEqual(["Give everyone a name."]);
    expect(memberIssues(DEFAULT_GROUP_SETTINGS.members)).toEqual([]);
  });

  it("sends nothing while a name is invalid", () => {
    const settings = { ...DEFAULT_GROUP_SETTINGS, members: [newMember(1, "Alex"), newMember(2, "ALEX")] };
    expect(groupRequestFrom(settings)).toBeNull();
  });

  it("sends liked recipes by id and never fewer people than members", () => {
    const preset = GROUP_PRESETS[0].settings;
    const request = groupRequestFrom({ ...preset, groupSize: 2 });
    expect(request?.groupSize).toBe(4);
    expect(request?.members[3]).toEqual({
      name: "Lee",
      excludedIngredients: [],
      likedIngredient: null,
      likedRecipeId: 135599,
    });
    expect(request?.constraints).toEqual({ maxDurationMinutes: 120, categories: null });
  });

  it("numbers new members after the highest id", () => {
    expect(nextMemberId([newMember(3, "A"), newMember(7, "B")])).toBe(8);
    expect(nextMemberId([])).toBe(1);
  });
});
