import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { SYNONYM_GROUPS } from "./rules";

const FALSE_FRIENDS_FILE = path.join(
  import.meta.dirname,
  "..",
  "..",
  "..",
  "..",
  "data-cleaning",
  "rules",
  "false-friends.csv",
);

function falseFriendPairs(): [string, string][] {
  const [, ...rows] = readFileSync(FALSE_FRIENDS_FILE, "utf8").trim().split(/\r?\n/);
  return rows.map((row) => {
    const [first, second] = row.split(",");
    return [first, second];
  });
}

function groupsJoining(first: string, second: string): string[][] {
  return SYNONYM_GROUPS.filter((group) => group.includes(first) && group.includes(second)).map((group) => [...group]);
}

describe("knowledge base synonym groups", () => {
  it.each(falseFriendPairs())("never join %s and %s, which the data cleaning keeps apart", (first, second) => {
    expect(groupsJoining(first, second)).toEqual([]);
  });
});
