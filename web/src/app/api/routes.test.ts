import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

import { POST as postFridge } from "@/app/api/fridge/recommendations/route";
import { POST as postResolve } from "@/app/api/ingredients/resolve/route";
import { GET as getIngredients } from "@/app/api/ingredients/route";
import { POST as postPantry } from "@/app/api/recommendations/pantry/route";
import { GET as getRecipe } from "@/app/api/recipes/[id]/route";
import { GET as getRecipes } from "@/app/api/recipes/route";
import {
  fridgeResponseSchema,
  ingredientResolutionSchema,
  ingredientSuggestionsSchema,
  pantryResponseSchema,
  recipeDetailSchema,
  recipePageSchema,
} from "@/lib/api/schemas";

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, connection: async () => undefined };
});

function recipeContext(id: string) {
  return { params: Promise.resolve({ id }) };
}

function pantryRequest(body: string) {
  return new NextRequest("http://localhost/api/recommendations/pantry", { method: "POST", body });
}

function postTo(path: string, body: string) {
  return new NextRequest(`http://localhost/api/${path}`, { method: "POST", body });
}

describe("GET /api/recipes/[id]", () => {
  it("answers 404 for a non-numeric id", async () => {
    const response = await getRecipe(new NextRequest("http://localhost/api/recipes/abc"), recipeContext("abc"));
    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe("not_found");
  });

  it("answers 404 for a recipe outside the sample", async () => {
    const response = await getRecipe(
      new NextRequest("http://localhost/api/recipes/999999999"),
      recipeContext("999999999"),
    );
    expect(response.status).toBe(404);
  });

  it("returns a recipe in the contract shape, scaled to the portion", async () => {
    const request = new NextRequest("http://localhost/api/recipes/135599?portionGrams=250");
    const response = await getRecipe(request, recipeContext("135599"));
    expect(response.status).toBe(200);
    const recipe = recipeDetailSchema.parse(await response.json());
    expect(recipe.portionGrams).toBe(250);
  });
});

describe("GET /api/recipes", () => {
  it("answers 422 for a page size that is too large", async () => {
    const response = await getRecipes(new NextRequest("http://localhost/api/recipes?pageSize=500"));
    expect(response.status).toBe(422);
    expect((await response.json()).error.code).toBe("validation_error");
  });

  it("returns a page in the contract shape", async () => {
    const response = await getRecipes(new NextRequest("http://localhost/api/recipes?search=soup&pageSize=5"));
    const page = recipePageSchema.parse(await response.json());
    expect(page.items.length).toBeLessThanOrEqual(5);
  });
});

describe("POST /api/recommendations/pantry", () => {
  it("answers 400 for a body that is not JSON", async () => {
    const response = await postPantry(pantryRequest("{not json"));
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("invalid_json");
  });

  it("answers 422 with field details when ingredients are missing", async () => {
    const response = await postPantry(pantryRequest(JSON.stringify({ k: 10 })));
    expect(response.status).toBe(422);
    const body = await response.json();
    expect(body.error.code).toBe("validation_error");
    expect(body.error.details[0].field).toBe("ingredients");
  });

  it("answers 422 when no ingredient is known", async () => {
    const response = await postPantry(pantryRequest(JSON.stringify({ ingredients: ["zzz"] })));
    expect(response.status).toBe(422);
    expect((await response.json()).error.code).toBe("unknown_ingredients");
  });

  it("returns suggestions in the contract shape", async () => {
    const response = await postPantry(pantryRequest(JSON.stringify({ ingredients: ["egg", "milk"], k: 4 })));
    const body = pantryResponseSchema.parse(await response.json());
    expect(body.items).toHaveLength(4);
  });
});

describe("POST /api/fridge/recommendations", () => {
  it("answers 422 with field details for an empty fridge", async () => {
    const response = await postFridge(postTo("fridge/recommendations", JSON.stringify({ ingredients: [] })));
    expect(response.status).toBe(422);
    const body = await response.json();
    expect(body.error.code).toBe("validation_error");
    expect(body.error.details[0].field).toBe("ingredients");
  });

  it("answers 422 for a missing-ingredient limit outside 0 to 2", async () => {
    const body = JSON.stringify({ ingredients: ["egg"], maxMissing: 5 });
    const response = await postFridge(postTo("fridge/recommendations", body));
    expect(response.status).toBe(422);
  });

  it("answers 422 and names the unknown words when nothing is recognised", async () => {
    const response = await postFridge(postTo("fridge/recommendations", JSON.stringify({ ingredients: ["quark"] })));
    expect(response.status).toBe(422);
    const body = await response.json();
    expect(body.error.code).toBe("unknown_ingredients");
    expect(body.error.message).toContain("quark");
  });

  it("returns ranked buckets in the contract shape", async () => {
    const body = JSON.stringify({ ingredients: ["Eggs", "milk", "bread"], count: 3, sort: "quickest" });
    const response = await postFridge(postTo("fridge/recommendations", body));
    expect(response.status).toBe(200);
    const result = fridgeResponseSchema.parse(await response.json());
    expect(result.fridge.resolved[0]).toEqual({ input: "eggs", canonical: "egg" });
    expect(result.buckets.cookNow.length).toBeLessThanOrEqual(3);
    expect(result.counts.cookNow).toBeGreaterThan(0);
  });
});

describe("POST /api/ingredients/resolve", () => {
  it("returns canonical names and the words it could not find", async () => {
    const body = JSON.stringify({ terms: ["scallions", "2 tomatoes", "quark"] });
    const response = await postResolve(postTo("ingredients/resolve", body));
    const result = ingredientResolutionSchema.parse(await response.json());
    expect(result.resolved.map((term) => term.canonical)).toEqual(["green onion", "tomato"]);
    expect(result.unknown).toEqual(["quark"]);
  });
});

describe("GET /api/ingredients", () => {
  it("finds an ingredient by its alias", async () => {
    const response = await getIngredients(new NextRequest("http://localhost/api/ingredients?search=scallion&limit=3"));
    const suggestions = ingredientSuggestionsSchema.parse(await response.json());
    expect(suggestions[0]).toMatchObject({ name: "green onion", alias: "scallion" });
  });
});
