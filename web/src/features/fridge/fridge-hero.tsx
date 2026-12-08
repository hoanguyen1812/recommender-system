"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";

import { IngredientPicker } from "@/components/forms/ingredient-picker";
import { Button } from "@/components/ui/button";
import { FRIDGE_COPY } from "@/content/fridge";

import { ExampleFridges } from "./example-fridges";
import { UnknownIngredientsNote } from "./fridge-input";
import { MAX_FRIDGE_ITEMS, withExampleFridge } from "./fridge-settings";
import { useFridgeSettings } from "./fridge-store";
import { useAddIngredients } from "./use-add-ingredients";

const copy = FRIDGE_COPY.hero;
const FRIDGE_PATH = "/pantry";

export function FridgeHero() {
  const router = useRouter();
  const [settings, setSettings] = useFridgeSettings();
  const { unknown, addTerms, dismissUnknown } = useAddIngredients();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(FRIDGE_PATH);
  }

  return (
    <section aria-labelledby="fridge-hero-title" className="flex flex-col gap-6 rounded-2xl border bg-card p-5 sm:p-8">
      <div className="flex flex-col gap-2">
        <h1 id="fridge-hero-title" className="text-display tracking-tight text-balance">
          {copy.title}
        </h1>
        <p className="max-w-prose text-title font-normal text-pretty text-muted-foreground">{copy.subtitle}</p>
      </div>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <IngredientPicker
          label={copy.inputLabel}
          value={settings.ingredients}
          onChange={(ingredients) => setSettings({ ...settings, ingredients })}
          onAddTerms={(terms) => void addTerms(terms)}
          placeholder={copy.placeholder}
          maxItems={MAX_FRIDGE_ITEMS}
        />
        <UnknownIngredientsNote unknown={unknown} onDismiss={dismissUnknown} />
        <Button type="submit" size="lg" className="self-start" disabled={settings.ingredients.length === 0}>
          <Search aria-hidden />
          {copy.submit}
        </Button>
      </form>
      <ExampleFridges
        onPick={(example) => {
          setSettings(withExampleFridge(settings, example.ingredients));
          router.push(FRIDGE_PATH);
        }}
      />
    </section>
  );
}
