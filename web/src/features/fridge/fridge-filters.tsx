"use client";

import { SlidersHorizontal } from "lucide-react";
import { useId } from "react";

import { CookingTimeLimit } from "@/components/forms/common-limits";
import { IngredientPicker } from "@/components/forms/ingredient-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { fillTemplate } from "@/content/copy";
import { FRIDGE_COPY } from "@/content/fridge";
import { useCatalogStats } from "@/lib/api/queries";
import { type Diet, dietSchema } from "@/lib/api/schemas";

import { activeFilterCount, type FridgeSettings, withoutFilters } from "./fridge-settings";

const copy = FRIDGE_COPY.filters;
const ANY = "any";

interface FridgeFiltersProps {
  settings: FridgeSettings;
  onChange: (next: FridgeSettings) => void;
}

function dietFrom(value: string): Diet | null {
  const parsed = dietSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function missingFrom(value: string): number | null {
  return value === ANY ? null : Number(value);
}

function missingValue(maxMissing: number | null): string {
  return maxMissing === null ? ANY : String(maxMissing);
}

function DietChoice({ settings, onChange }: FridgeFiltersProps) {
  const labelId = useId();
  const hintId = useId();
  return (
    <div className="flex flex-col gap-2">
      <Label id={labelId}>{copy.diet}</Label>
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        aria-labelledby={labelId}
        aria-describedby={hintId}
        value={settings.diet ?? ANY}
        onValueChange={(value) => {
          if (value) {
            onChange({ ...settings, diet: dietFrom(value) });
          }
        }}
        className="justify-start"
      >
        {FRIDGE_COPY.dietOptions.map((option) => (
          <ToggleGroupItem key={option.value} value={option.value} className="min-h-9 px-3">
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p id={hintId} className="text-helper text-muted-foreground">
        {copy.dietHint}
      </p>
    </div>
  );
}

function MissingChoice({ settings, onChange }: FridgeFiltersProps) {
  const labelId = useId();
  const hintId = useId();
  return (
    <div className="flex flex-col gap-2">
      <Label id={labelId}>{copy.missing}</Label>
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        aria-labelledby={labelId}
        aria-describedby={hintId}
        value={missingValue(settings.maxMissing)}
        onValueChange={(value) => {
          if (value) {
            onChange({ ...settings, maxMissing: missingFrom(value) });
          }
        }}
        className="justify-start"
      >
        {FRIDGE_COPY.missingOptions.map((option) => (
          <ToggleGroupItem key={option.value} value={option.value} className="min-h-9 min-w-11">
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p id={hintId} className="text-helper text-muted-foreground">
        {copy.missingHint}
      </p>
    </div>
  );
}

function DishTypeChoice({ settings, onChange }: FridgeFiltersProps) {
  const selectId = useId();
  const { data: stats } = useCatalogStats();
  const categories = stats?.categories ?? [];
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={selectId}>{copy.category}</Label>
      <Select
        value={settings.categories[0] ?? ANY}
        onValueChange={(value) => onChange({ ...settings, categories: value === ANY ? [] : [value] })}
      >
        <SelectTrigger id={selectId} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>{copy.anyCategory}</SelectItem>
          {categories.map((bucket) => (
            <SelectItem key={bucket.label} value={bucket.label}>
              {bucket.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function FridgeFilters({ settings, onChange }: FridgeFiltersProps) {
  const activeCount = activeFilterCount(settings);
  return (
    <details className="group rounded-xl border bg-card text-card-foreground">
      <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-4 font-medium">
        <SlidersHorizontal className="size-4.5" aria-hidden />
        <h2 className="text-title">{copy.title}</h2>
        {activeCount > 0 ? (
          <Badge variant="secondary">{fillTemplate(copy.activeCount, { count: String(activeCount) })}</Badge>
        ) : null}
      </summary>
      <div className="flex flex-col gap-5 border-t p-4">
        <div className="flex flex-col gap-1.5">
          <IngredientPicker
            label={copy.avoid}
            value={settings.exclude}
            onChange={(exclude) => onChange({ ...settings, exclude })}
            placeholder={copy.avoidPlaceholder}
          />
          <p className="text-helper text-muted-foreground">{copy.avoidHint}</p>
        </div>
        <DietChoice settings={settings} onChange={onChange} />
        <CookingTimeLimit
          value={settings.maxDurationMinutes}
          onChange={(maxDurationMinutes) => onChange({ ...settings, maxDurationMinutes })}
        />
        <DishTypeChoice settings={settings} onChange={onChange} />
        <MissingChoice settings={settings} onChange={onChange} />
        {activeCount > 0 ? (
          <Button variant="outline" className="self-start" onClick={() => onChange(withoutFilters(settings))}>
            {copy.clear}
          </Button>
        ) : null}
      </div>
    </details>
  );
}
