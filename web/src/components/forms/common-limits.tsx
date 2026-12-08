import { LimitSlider } from "@/components/forms/limit-slider";
import { LIMIT_COPY } from "@/content/forms";
import { formatGrams, formatKcal, formatMinutes } from "@/lib/format";

interface LimitProps {
  value: number | null;
  onChange: (next: number | null) => void;
}

export function CookingTimeLimit({ value, onChange, longestMinutes = 180 }: LimitProps & { longestMinutes?: number }) {
  return (
    <LimitSlider
      label={LIMIT_COPY.cookingTime}
      value={value}
      onChange={onChange}
      min={10}
      max={longestMinutes}
      step={5}
      format={formatMinutes}
      noLimitLabel={LIMIT_COPY.noLimit}
    />
  );
}

export function CalorieLimit({ value, onChange }: LimitProps) {
  return (
    <LimitSlider
      label={LIMIT_COPY.calories}
      value={value}
      onChange={onChange}
      min={200}
      max={1200}
      step={50}
      format={formatKcal}
      noLimitLabel={LIMIT_COPY.noLimit}
    />
  );
}

export function ProteinMinimum({ value, onChange }: LimitProps) {
  return (
    <LimitSlider
      label={LIMIT_COPY.protein}
      value={value}
      onChange={onChange}
      min={0}
      max={60}
      step={5}
      format={formatGrams}
      noLimitAt="min"
      noLimitLabel={LIMIT_COPY.noLimit}
    />
  );
}
