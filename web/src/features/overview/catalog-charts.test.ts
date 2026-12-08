import { describe, expect, it } from "vitest";

import { bucketsToBars } from "@/features/overview/catalog-charts";

describe("bucketsToBars", () => {
  it("mutes the missing-value bucket", () => {
    expect(
      bucketsToBars([
        { label: "0-30", count: 5 },
        { label: "Not given", count: 2 },
      ]),
    ).toEqual([
      { label: "0-30", value: 5, emphasis: undefined },
      { label: "Not given", value: 2, emphasis: "muted" },
    ]);
  });
});
