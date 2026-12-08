"use client";

import { useId } from "react";

import { CalorieLimit, CookingTimeLimit, ProteinMinimum } from "@/components/forms/common-limits";
import { IngredientPicker } from "@/components/forms/ingredient-picker";
import { LimitSlider, ValueSlider } from "@/components/forms/limit-slider";
import { InfoTip } from "@/components/help/info-tip";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { LIMIT_COPY } from "@/content/forms";
import type { Limits } from "@/features/planning/limits";
import { useCatalogStats } from "@/lib/api/queries";
import { formatGrams } from "@/lib/format";

interface LimitsFieldsProps {
  limits: Limits;
  onChange: (next: Limits) => void;
}

function DishTypeField({ limits, onChange }: LimitsFieldsProps) {
  const labelId = useId();
  const { data: stats } = useCatalogStats();
  const dishTypes = stats?.categories.map((bucket) => bucket.label) ?? limits.categories;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <Label id={labelId}>{LIMIT_COPY.dishType}</Label>
        <InfoTip id="dish-type" />
      </div>
      <ToggleGroup
        type="multiple"
        variant="outline"
        size="sm"
        aria-labelledby={labelId}
        value={limits.categories}
        onValueChange={(categories) => onChange({ ...limits, categories })}
        className="flex flex-wrap justify-start"
      >
        {dishTypes.map((dishType) => (
          <ToggleGroupItem key={dishType} value={dishType}>
            {dishType}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p className="text-helper text-muted-foreground">
        {limits.categories.length === 0 ? LIMIT_COPY.anyDishType : LIMIT_COPY.someDishTypes}
      </p>
    </div>
  );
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
      <DishTypeField limits={limits} onChange={onChange} />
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
