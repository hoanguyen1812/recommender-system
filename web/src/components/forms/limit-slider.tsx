"use client";

import { useId } from "react";

import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";

interface LimitSliderProps {
  label: string;
  value: number | null;
  onChange: (next: number | null) => void;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  noLimitAt?: "min" | "max";
  noLimitLabel?: string;
}

export function sliderPosition(value: number | null, min: number, max: number, noLimitAt: "min" | "max"): number {
  if (value === null) {
    return noLimitAt === "max" ? max : min;
  }
  return Math.min(Math.max(value, min), max);
}

export function limitFromPosition(position: number, min: number, max: number, noLimitAt: "min" | "max"): number | null {
  const atNoLimitEnd = noLimitAt === "max" ? position >= max : position <= min;
  return atNoLimitEnd ? null : position;
}

export function LimitSlider({
  label,
  value,
  onChange,
  min,
  max,
  step,
  format,
  noLimitAt = "max",
  noLimitLabel = "Any",
}: LimitSliderProps) {
  const id = useId();
  const position = sliderPosition(value, min, max, noLimitAt);
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label id={id}>{label}</Label>
        <span className="text-control font-medium tabular-nums">{value === null ? noLimitLabel : format(value)}</span>
      </div>
      <Slider
        aria-labelledby={id}
        thumbLabel={label}
        min={min}
        max={max}
        step={step}
        value={[position]}
        onValueChange={([next]) => onChange(limitFromPosition(next, min, max, noLimitAt))}
      />
    </div>
  );
}

interface ValueSliderProps {
  label: string;
  value: number;
  onChange: (next: number) => void;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  hint?: string;
}

export function ValueSlider({ label, value, onChange, min, max, step, format, hint }: ValueSliderProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label id={id}>{label}</Label>
        <span className="text-control font-medium tabular-nums">{format(value)}</span>
      </div>
      <Slider
        aria-labelledby={id}
        thumbLabel={label}
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([next]) => onChange(next)}
      />
      {hint ? <p className="text-helper text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
