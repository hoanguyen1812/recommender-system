import { useState } from "react";

import { resolveIngredients } from "@/lib/api/queries";

import { withIngredients } from "./fridge-settings";
import { updateFridgeSettings } from "./fridge-store";

export function useAddIngredients() {
  const [unknown, setUnknown] = useState<string[]>([]);

  async function addTerms(terms: string[]): Promise<void> {
    try {
      const resolution = await resolveIngredients(terms);
      const names = resolution.resolved.map((term) => term.canonical);
      updateFridgeSettings((current) => ({ ...current, ingredients: withIngredients(current.ingredients, names) }));
      setUnknown(resolution.unknown);
    } catch {
      updateFridgeSettings((current) => ({ ...current, ingredients: withIngredients(current.ingredients, terms) }));
    }
  }

  return { unknown, addTerms, dismissUnknown: () => setUnknown([]) };
}
