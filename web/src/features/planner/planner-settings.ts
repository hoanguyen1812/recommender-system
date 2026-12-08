import { constraintsFrom, type Limits, NO_LIMITS } from "@/features/planning/limits";
import type { WeeklyPlanRequest } from "@/lib/api/requests";
import { PRESET_COPY } from "@/content/forms";

export interface PlannerSettings {
  limits: Limits;
  kcalTarget: number | null;
  proteinTarget: number | null;
  meals: number;
  overlapWeight: number;
}

export interface PlannerPreset {
  label: string;
  settings: PlannerSettings;
}

export const DEFAULT_PLANNER_SETTINGS: PlannerSettings = {
  limits: NO_LIMITS,
  kcalTarget: null,
  proteinTarget: null,
  meals: 5,
  overlapWeight: 0.3,
};

export const PLANNER_PRESETS: PlannerPreset[] = [
  {
    label: PRESET_COPY.names.busyWeekday,
    settings: {
      ...DEFAULT_PLANNER_SETTINGS,
      limits: { ...NO_LIMITS, maxDurationMinutes: 30, maxKcal: 700, minProtein: 30 },
      proteinTarget: 40,
    },
  },
  {
    label: PRESET_COPY.names.lightAndQuick,
    settings: {
      ...DEFAULT_PLANNER_SETTINGS,
      limits: { ...NO_LIMITS, maxDurationMinutes: 45, maxKcal: 500, maxFat: 20 },
      kcalTarget: 450,
    },
  },
];

export const INITIAL_PLANNER_SETTINGS: PlannerSettings = PLANNER_PRESETS[0].settings;

export function weeklyPlanRequestFrom(settings: PlannerSettings): WeeklyPlanRequest {
  return {
    constraints: constraintsFrom(settings.limits),
    targets: { kcal: settings.kcalTarget, protein: settings.proteinTarget },
    meals: settings.meals,
    overlapWeight: settings.overlapWeight,
  };
}
