import { Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PRESET_COPY } from "@/content/forms";

export function matchingPresetLabel<S>(presets: { label: string; settings: S }[], settings: S): string | undefined {
  const serialized = JSON.stringify(settings);
  return presets.find((preset) => JSON.stringify(preset.settings) === serialized)?.label;
}

interface PresetButtonsProps<T extends { label: string }> {
  presets: T[];
  activeLabel?: string;
  onSelect: (preset: T) => void;
  onReset: () => void;
}

export function PresetButtons<T extends { label: string }>({
  presets,
  activeLabel,
  onSelect,
  onReset,
}: PresetButtonsProps<T>) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={PRESET_COPY.groupLabel}>
      <span className="text-helper text-muted-foreground">{PRESET_COPY.groupLabel}:</span>
      {presets.map((preset) => {
        const isActive = preset.label === activeLabel;
        return (
          <Button
            key={preset.label}
            size="sm"
            variant={isActive ? "default" : "outline"}
            aria-pressed={isActive}
            onClick={() => onSelect(preset)}
          >
            <Sparkles aria-hidden />
            {preset.label}
          </Button>
        );
      })}
      <Button size="sm" variant="ghost" onClick={onReset}>
        {PRESET_COPY.reset}
      </Button>
    </div>
  );
}
