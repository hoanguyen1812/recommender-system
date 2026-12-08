// @vitest-environment node
import { describe, expect, it } from "vitest";

import { deriveCategory } from "./categories.ts";
import { cleanDuration, cleanIngredients, splitDirections, stripWrappingQuotes, unescapeHtml } from "./cleaning.ts";
import { parsePythonStringList } from "./python-literals.ts";

describe("parsePythonStringList", () => {
  it("reads single- and double-quoted entries with escapes", () => {
    expect(parsePythonStringList(`['fig spread', "baker's chocolate", 'a\\'b', 'caf\\xe9']`)).toEqual([
      "fig spread",
      "baker's chocolate",
      "a'b",
      "café",
    ]);
  });

  it("reads an empty list and a trailing comma", () => {
    expect(parsePythonStringList("[]")).toEqual([]);
    expect(parsePythonStringList("['egg',]")).toEqual(["egg"]);
  });

  it("rejects text that is not a list of strings", () => {
    expect(() => parsePythonStringList("['egg'")).toThrow();
    expect(() => parsePythonStringList("[1, 2]")).toThrow(/quoted string/);
    expect(() => parsePythonStringList("['egg'] extra")).toThrow(/after the list/);
  });
});

describe("cleaning", () => {
  it("strips one pair of wrapping quotes from descriptions", () => {
    expect(stripWrappingQuotes("'Serve this hot.'")).toBe("Serve this hot.");
    expect(stripWrappingQuotes(`"Quoted"`)).toBe("Quoted");
    expect(stripWrappingQuotes("'Mismatched\"")).toBe("'Mismatched\"");
  });

  it("splits directions on <br> and drops empty steps", () => {
    expect(splitDirections("Preheat oven.<br> Mix.<br><br>")).toEqual(["Preheat oven.", "Mix."]);
  });

  it("lower-cases, trims and merges duplicate or blank ingredient entries, keeping the first", () => {
    expect(cleanIngredients("['Egg', ' egg ', '', 'Milk']")).toEqual({
      names: ["egg", "milk"],
      rawNames: ["Egg", "Milk"],
      mergedEntries: 2,
    });
  });

  it("treats durations over 24 hours as unknown", () => {
    expect(cleanDuration(1440)).toBe(1440);
    expect(cleanDuration(1441)).toBeNull();
    expect(cleanDuration(null)).toBeNull();
  });

  it("decodes HTML entities", () => {
    expect(unescapeHtml("Mac &amp; Cheese &#38; more &#x27;yum&#x27;")).toBe("Mac & Cheese & more 'yum'");
  });
});

describe("deriveCategory", () => {
  it.each([
    ["1-2-3 Cheddar Broccoli Casserole", "Main"],
    ["Pumpkin Bread Pudding", "Dessert"],
    ["Chicken Soup with Rice", "Soup & Stew"],
    ["Garlic Mashed Potatoes", "Side"],
    ["Chicken and Potatoes", "Main"],
    ["Strawberry Smoothie", "Drink"],
    ["Frosted Strawberries", "Other"],
  ])("puts %s under %s", (name, category) => {
    expect(deriveCategory(name)).toBe(category);
  });
});
