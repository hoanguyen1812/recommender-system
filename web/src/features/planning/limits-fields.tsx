"use client";

import { CalorieLimit, CookingTimeLimit, ProteinMinimum } from "@/components/forms/common-limits";
import { IngredientPicker } from "@/components/forms/ingredient-picker";
import { LimitSlider, ValueSlider } from "@/components/forms/limit-slider";
import { LIMIT_COPY } from "@/content/forms";
import type { Limits } from "@/features/planning/limits";
import { formatGrams } from "@/lib/format";

interface LimitsFieldsProps {
  limits: Limits;
  onChange: (next: Limits) => void;
}

export function BasicLimitFields({ limits, onChange }: LimitsFieldsProps) {
  return (
    <>
      <CookingTimeLimit
        value={limits.maxDurationMinutes}
        onChange={(maxDurationMinutes) => onChange({ ...limits, maxDurationMinutes })}
      />
      <IngredientPicker
        label={LIMIT_COPY.neverInclude}
        value={limits.excludedIngredients}
        onChange={(excludedIngredients) => onChange({ ...limits, excludedIngredients })}
        placeholder={LIMIT_COPY.neverIncludePlaceholder}
      />
    </>
  );
}

export function NutritionLimitFields({ limits, onChange }: LimitsFieldsProps) {
  return (
    <>
      <CalorieLimit value={limits.maxKcal} onChange={(maxKcal) => onChange({ ...limits, maxKcal })} />
      <ProteinMinimum value={limits.minProtein} onChange={(minProtein) => onChange({ ...limits, minProtein })} />
      <LimitSlider
        label={LIMIT_COPY.carbs}
        value={limits.maxCarbohydrates}
        onChange={(maxCarbohydrates) => onChange({ ...limits, maxCarbohydrates })}
        min={10}
        max={150}
        step={5}
        format={formatGrams}
        noLimitLabel={LIMIT_COPY.noLimit}
      />
      <LimitSlider
        label={LIMIT_COPY.fat}
        value={limits.maxFat}
        onChange={(maxFat) => onChange({ ...limits, maxFat })}
        min={5}
        max={80}
        step={5}
        format={formatGrams}
        noLimitLabel={LIMIT_COPY.noLimit}
      />
    </>
  );
}

export function PortionField({ limits, onChange }: LimitsFieldsProps) {
  return (
    <ValueSlider
      label={LIMIT_COPY.portion}
      value={limits.portionGrams}
      onChange={(portionGrams) => onChange({ ...limits, portionGrams })}
      min={100}
      max={600}
      step={25}
      format={formatGrams}
      hint={LIMIT_COPY.portionHint}
    />
  );
}
