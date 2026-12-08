"use client";

import { Check, Plus, Trash2, X } from "lucide-react";
import { useId } from "react";

import { IngredientPicker } from "@/components/forms/ingredient-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { fillTemplate } from "@/content/copy";
import { FRIDGE_COPY, QUICK_ADD_GROUPS } from "@/content/fridge";
import { cn } from "@/lib/utils";

import { DEFAULT_FRIDGE_SETTINGS, type FridgeSettings, toggledIngredient } from "./fridge-settings";
import { useAddIngredients } from "./use-add-ingredients";

const copy = FRIDGE_COPY.input;

interface FridgeInputProps {
  settings: FridgeSettings;
  onChange: (next: FridgeSettings) => void;
  inputId: string;
}

export function UnknownIngredientsNote({ unknown, onDismiss }: { unknown: string[]; onDismiss: () => void }) {
  if (unknown.length === 0) {
    return null;
  }
  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-2 text-body"
    >
      <p className="flex-1">{fillTemplate(copy.unknown, { list: unknown.map((word) => `“${word}”`).join(", ") })}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={copy.dismissUnknown}
        className="relative rounded-full p-1 text-muted-foreground after:absolute after:-inset-2 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <X className="size-4.5" aria-hidden />
      </button>
    </div>
  );
}

function QuickAdd({ ingredients, onToggle }: { ingredients: string[]; onToggle: (name: string) => void }) {
  return (
    <details className="group rounded-lg border">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3 text-control font-medium">
        <Plus className="size-4.5 transition-transform group-open:rotate-45" aria-hidden />
        {copy.quickAdd}
      </summary>
      <div className="flex flex-col gap-3 border-t p-3">
        {QUICK_ADD_GROUPS.map((group) => (
          <div key={group.label} className="flex flex-col gap-1.5">
            <p className="text-label text-muted-foreground">{group.label}</p>
            <ul className="flex flex-wrap gap-1.5">
              {group.ingredients.map((name) => {
                const selected = ingredients.includes(name);
                return (
                  <li key={name}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onToggle(name)}
                      className={cn(
                        "inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-helper transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                        selected ? "border-primary bg-primary/10 text-foreground" : "hover:bg-muted",
                      )}
                    >
                      {selected ? <Check className="size-4 text-primary" aria-hidden /> : null}
                      {name}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}

function StaplesSetting({
  settings,
  onChange,
}: {
  settings: FridgeSettings;
  onChange: (next: FridgeSettings) => void;
}) {
  const switchId = useId();
  const hintId = useId();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-3">
        <Switch
          id={switchId}
          aria-describedby={hintId}
          checked={settings.useStaples}
          onCheckedChange={(useStaples) => onChange({ ...settings, useStaples })}
        />
        <div className="flex flex-col gap-1">
          <Label htmlFor={switchId}>{copy.staples.label}</Label>
          <p id={hintId} className="text-helper text-muted-foreground">
            {settings.useStaples
              ? fillTemplate(copy.staples.hint, { list: settings.staples.join(", ") })
              : copy.staples.off}{" "}
            {copy.staples.alwaysIgnored}
          </p>
        </div>
      </div>
      {settings.useStaples ? (
        <details className="rounded-lg border">
          <summary className="flex min-h-11 cursor-pointer items-center px-3 text-control font-medium">
            {copy.staples.edit}
          </summary>
          <div className="border-t p-3">
            <IngredientPicker
              label={copy.staples.pickerLabel}
              value={settings.staples}
              onChange={(staples) => onChange({ ...settings, staples })}
              placeholder={copy.staples.pickerPlaceholder}
            />
          </div>
        </details>
      ) : null}
    </div>
  );
}

export function FridgeInput({ settings, onChange, inputId }: FridgeInputProps) {
  const { unknown, addTerms, dismissUnknown } = useAddIngredients();
  const hasIngredients = settings.ingredients.length > 0;

  function clearFridge() {
    onChange({ ...settings, ingredients: DEFAULT_FRIDGE_SETTINGS.ingredients });
    dismissUnknown();
  }

  return (
    <Card className="gap-4">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>
          <h2 className="text-title">{copy.title}</h2>
        </CardTitle>
        {hasIngredients ? (
          <Button variant="ghost" size="sm" onClick={clearFridge}>
            <Trash2 aria-hidden />
            {copy.clear}
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <IngredientPicker
            label={copy.label}
            value={settings.ingredients}
            onChange={(ingredients) => onChange({ ...settings, ingredients })}
            onAddTerms={(terms) => void addTerms(terms)}
            placeholder={copy.placeholder}
            inputId={inputId}
            maxItems={40}
          />
          <p className="text-helper text-muted-foreground">{copy.hint}</p>
        </div>
        <UnknownIngredientsNote unknown={unknown} onDismiss={dismissUnknown} />
        <QuickAdd
          ingredients={settings.ingredients}
          onToggle={(name) => onChange({ ...settings, ingredients: toggledIngredient(settings.ingredients, name) })}
        />
        <StaplesSetting settings={settings} onChange={onChange} />
      </CardContent>
    </Card>
  );
}
