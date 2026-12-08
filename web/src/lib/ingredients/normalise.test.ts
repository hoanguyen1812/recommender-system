import { describe, expect, it } from "vitest";

import {
  cleanIngredientText,
  ingredientCandidates,
  normaliseIngredient,
  singularise,
  splitIngredientList,
  withoutQuantities,
} from "./normalise";

describe("cleanIngredientText", () => {
  it("lower-cases, trims and collapses spaces", () => {
    expect(cleanIngredientText("  Green   ONION ")).toBe("green onion");
  });

  it("keeps apostrophes, hyphens and percent signs but drops other punctuation", () => {
    expect(cleanIngredientText("Confectioners' Sugar!")).toBe("confectioners' sugar");
    expect(cleanIngredientText("90% lean ground-beef")).toBe("90% lean ground-beef");
    expect(cleanIngredientText("cheese)")).toBe("cheese");
  });

  it("repairs the broken encodings found in the data", () => {
    expect(cleanIngredientText("jell-ou00ae mix")).toBe("jell-o mix");
  });
});

describe("withoutQuantities", () => {
  it("removes numbers, fractions, units and preparation words", () => {
    expect(withoutQuantities("2 cups chopped Tomatoes")).toBe("tomatoes");
    expect(withoutQuantities("1/2 tsp ground cinnamon")).toBe("ground cinnamon");
    expect(withoutQuantities("½ can of black beans")).toBe("black beans");
  });

  it("keeps the text when nothing else would remain", () => {
    expect(withoutQuantities("large")).toBe("large");
  });
});

describe("singularise", () => {
  it.each([
    ["eggs", "egg"],
    ["tomatoes", "tomato"],
    ["berries", "berry"],
    ["peaches", "peach"],
    ["black beans", "black bean"],
    ["bay leaves", "bay leaf"],
    ["cookies", "cookie"],
  ])("turns %s into %s", (plural, singular) => {
    expect(singularise(plural)).toBe(singular);
  });

  it.each(["asparagus", "hummus", "couscous", "molasses", "swiss", "egg", "rice"])("leaves %s alone", (word) => {
    expect(singularise(word)).toBe(word);
  });
});

describe("normaliseIngredient and candidates", () => {
  it("combines cleaning, quantity removal and singular form", () => {
    expect(normaliseIngredient("3 Large EGGS")).toBe("egg");
  });

  it("offers the literal text before the stripped forms", () => {
    expect(ingredientCandidates("Cooked Rice")).toEqual(["cooked rice", "rice"]);
  });
});

describe("splitIngredientList", () => {
  it("splits pasted lists on commas, semicolons and new lines, without duplicates", () => {
    expect(splitIngredientList("Eggs, milk;\n2 tomatoes,, eggs")).toEqual(["eggs", "milk", "2 tomatoes"]);
  });
});
