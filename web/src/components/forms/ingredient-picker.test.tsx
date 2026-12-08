import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { IngredientPicker, normaliseIngredient } from "@/components/forms/ingredient-picker";
import { stubApi } from "@/test/api-stub";
import { jsonResponse } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";

function ControlledPicker() {
  const [value, setValue] = useState(["salt"]);
  return <IngredientPicker label="In your kitchen" value={value} onChange={setValue} />;
}

describe("normaliseIngredient", () => {
  it("lower-cases, trims and collapses spaces", () => {
    expect(normaliseIngredient("  Olive   OIL ")).toBe("olive oil");
  });
});

describe("IngredientPicker", () => {
  it("adds a suggestion, adds typed text and removes the last chip with Backspace", async () => {
    stubApi(() => jsonResponse([{ name: "garlic", recipeCount: 1200 }]));
    const user = userEvent.setup();
    renderWithProviders(<ControlledPicker />);
    const input = screen.getByRole("combobox", { name: "In your kitchen" });

    await user.type(input, "gar");
    await user.click(await screen.findByRole("option", { name: /garlic/ }));
    expect(screen.getByText("garlic")).toBeInTheDocument();

    await user.type(input, "Wild Garlic");
    await user.click(await screen.findByRole("option", { name: "Add “wild garlic”" }));
    expect(screen.getByText("wild garlic")).toBeInTheDocument();

    await user.type(input, "Lemon{Enter}");
    expect(screen.getByRole("button", { name: "Remove lemon" })).toBeInTheDocument();

    await user.type(input, "{Backspace}");
    expect(screen.queryByRole("button", { name: "Remove lemon" })).not.toBeInTheDocument();
    await user.type(input, "{Backspace}");
    expect(screen.queryByText("wild garlic")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove salt" })).toBeInTheDocument();
  });
});
