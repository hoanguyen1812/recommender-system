"use client";

import { CalendarX, ChevronRight, SlidersHorizontal } from "lucide-react";
import { type ReactNode, useId, useState } from "react";

import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { LoadingList } from "@/components/feedback/loading-list";
import { StatTile } from "@/components/feedback/stat-tile";
import { LimitSlider, ValueSlider } from "@/components/forms/limit-slider";
import { matchingPresetLabel, PresetButtons } from "@/components/forms/preset-buttons";
import { InfoTip } from "@/components/help/info-tip";
import { AppliedLimits } from "@/components/recipes/applied-limits";
import { RecommendationCard } from "@/components/recipes/recommendation-card";
import { RelaxationPanel } from "@/components/recipes/relaxation-panel";
import { ShoppingList } from "@/components/recipes/shopping-list";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { fillTemplate } from "@/content/copy";
import { DAY_NAMES, KITCHEN_COPY } from "@/content/kitchen";
import { PLANNER_COPY } from "@/content/forms";
import { friendlyReason } from "@/content/limits";
import {
  DEFAULT_PLANNER_SETTINGS,
  INITIAL_PLANNER_SETTINGS,
  PLANNER_PRESETS,
  type PlannerSettings,
  weeklyPlanRequestFrom,
} from "@/features/planner/planner-settings";
import { limitsFrom } from "@/features/planning/limits";
import { BasicLimitFields, NutritionLimitFields, PortionField } from "@/features/planning/limits-fields";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useWeeklyPlan } from "@/lib/api/queries";
import type { ConstraintValues, WeeklyPlanResponse } from "@/lib/api/schemas";
import { formatGrams, formatInteger, formatKcal, formatShare } from "@/lib/format";
import { useMealPlan } from "@/lib/user-data/queries";
import { useSavingRole } from "@/lib/user-data/role-store";
import type { SavingRole } from "@/lib/user-data/schemas";
import { cn } from "@/lib/utils";

import { PlanIdParam } from "./plan-id-param";
import { SavePlan, type SavedPlanRef } from "./save-plan";

const SETTINGS_DEBOUNCE_MS = 300;

interface SettingsProps {
  settings: PlannerSettings;
  onChange: (next: PlannerSettings) => void;
}

function ReuseField({ settings, onChange }: SettingsProps) {
  const labelId = useId();
  const { reuse } = PLANNER_COPY;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <Label id={labelId}>{reuse.label}</Label>
        <InfoTip id="reuse-ingredients" />
      </div>
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        aria-labelledby={labelId}
        value={String(settings.overlapWeight)}
        onValueChange={(value) => {
          if (value) {
            onChange({ ...settings, overlapWeight: Number(value) });
          }
        }}
        className="justify-start"
      >
        {reuse.options.map((option) => (
          <ToggleGroupItem key={option.value} value={String(option.value)}>
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p className="text-helper text-muted-foreground">{reuse.hint}</p>
    </div>
  );
}

function FieldGroup({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-5">
      <legend className="mb-1 flex flex-col gap-0.5">
        <span className="flex items-center gap-1 text-control font-semibold">
          {title}
          <InfoTip id="goals-and-limits" />
        </span>
        <span className="text-helper text-muted-foreground">{hint}</span>
      </legend>
      {children}
    </fieldset>
  );
}

function NutritionSettings({ settings, onChange }: SettingsProps) {
  const { goals, limits } = PLANNER_COPY;
  const setLimits = (next: PlannerSettings["limits"]) => onChange({ ...settings, limits: next });
  return (
    <details className="group rounded-lg border md:col-span-2 xl:col-span-1">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-control font-medium [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-4.5 transition-transform group-open:rotate-90" aria-hidden />
        {PLANNER_COPY.nutritionToggle}
      </summary>
      <div className="flex flex-col gap-6 border-t px-3 pt-4 pb-4">
        <FieldGroup title={goals.title} hint={goals.hint}>
          <LimitSlider
            label={goals.calories}
            value={settings.kcalTarget}
            onChange={(kcalTarget) => onChange({ ...settings, kcalTarget })}
            min={250}
            max={1000}
            step={50}
            format={formatKcal}
            noLimitAt="min"
            noLimitLabel={goals.none}
          />
          <LimitSlider
            label={goals.protein}
            value={settings.proteinTarget}
            onChange={(proteinTarget) => onChange({ ...settings, proteinTarget })}
            min={0}
            max={60}
            step={5}
            format={formatGrams}
            noLimitAt="min"
            noLimitLabel={goals.none}
          />
        </FieldGroup>
        <FieldGroup title={limits.title} hint={limits.hint}>
          <NutritionLimitFields limits={settings.limits} onChange={setLimits} />
        </FieldGroup>
        <PortionField limits={settings.limits} onChange={setLimits} />
      </div>
    </details>
  );
}

function PlanControls({ id, className, settings, onChange }: SettingsProps & { id: string; className?: string }) {
  return (
    <Card id={id} className={className}>
      <CardHeader>
        <CardTitle>{PLANNER_COPY.settingsTitle}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-2 md:gap-x-8 xl:grid-cols-1">
        <ValueSlider
          label={PLANNER_COPY.meals}
          value={settings.meals}
          onChange={(meals) => onChange({ ...settings, meals })}
          min={1}
          max={7}
          step={1}
          format={formatInteger}
        />
        <ReuseField settings={settings} onChange={onChange} />
        <BasicLimitFields limits={settings.limits} onChange={(limits) => onChange({ ...settings, limits })} />
        <NutritionSettings settings={settings} onChange={onChange} />
      </CardContent>
    </Card>
  );
}

function PlanSummary({ plan }: { plan: WeeklyPlanResponse }) {
  const { summary } = PLANNER_COPY;
  const average = plan.averagePerPortion;
  return (
    <div className="order-last grid gap-3 sm:order-none sm:grid-cols-3">
      <StatTile label={summary.fitting} value={formatInteger(plan.feasibleCount)} />
      <StatTile
        label={summary.shared}
        value={formatShare(plan.sharedIngredientRatio)}
        hint={fillTemplate(summary.toBuy, { count: formatInteger(plan.shoppingList.length) })}
      />
      <StatTile
        label={summary.average}
        value={average ? formatKcal(average.kcal) : "–"}
        hint={average ? fillTemplate(summary.protein, { grams: formatInteger(average.protein) }) : undefined}
      />
    </div>
  );
}

function PlannedMeals({ plan }: { plan: WeeklyPlanResponse }) {
  return (
    <ol className="flex flex-col gap-4" aria-label={PLANNER_COPY.mealsLabel}>
      {plan.meals.map((meal, index) => (
        <li key={meal.recipe.id} className="flex flex-col gap-1.5">
          <p className="text-helper font-medium text-muted-foreground">{DAY_NAMES[index]}</p>
          <RecommendationCard
            recipe={meal.recipe}
            rank={index + 1}
            reasons={meal.reasons.map((reason) => friendlyReason(reason, plan.applied.values, meal.recipe.category))}
          />
        </li>
      ))}
    </ol>
  );
}

function PlanResults({
  plan,
  wanted,
  onApplyRelaxation,
  saveControl,
}: {
  plan: WeeklyPlanResponse;
  wanted: number;
  onApplyRelaxation: (values: ConstraintValues) => void;
  saveControl: ReactNode;
}) {
  const isShort = plan.meals.length < wanted;
  const { noMeals } = PLANNER_COPY;
  return (
    <div className="flex flex-col gap-5">
      <AppliedLimits values={plan.applied.values} />
      <PlanSummary plan={plan} />
      {isShort ? (
        <RelaxationPanel
          found={plan.feasibleCount}
          returned={plan.meals.length}
          wanted={wanted}
          relaxations={plan.relaxations}
          current={plan.applied.values}
          onApply={onApplyRelaxation}
        />
      ) : null}
      {plan.meals.length === 0 && plan.relaxations.length === 0 ? (
        <EmptyState icon={CalendarX} title={noMeals.title}>
          {noMeals.body}
        </EmptyState>
      ) : null}
      {saveControl}
      <PlannedMeals plan={plan} />
      {plan.shoppingList.length > 0 ? <ShoppingList items={plan.shoppingList} dish="meal" dishes="meals" /> : null}
    </div>
  );
}

interface SavedPlanState {
  role: SavingRole;
  plan: SavedPlanRef;
}

export function WeeklyPlanner() {
  const settingsId = useId();
  const role = useSavingRole();
  const [settings, setSettings] = useState(INITIAL_PLANNER_SETTINGS);
  const [planId, setPlanId] = useState<string | null>(null);
  const [appliedPlanId, setAppliedPlanId] = useState<string | null>(null);
  const [savedPlan, setSavedPlan] = useState<SavedPlanState | null>(null);
  const loadedPlan = useMealPlan(planId);
  const openPlan = savedPlan && savedPlan.role === role ? savedPlan.plan : null;

  if (loadedPlan.data && role && appliedPlanId !== loadedPlan.data.id) {
    const { id, name, weekStart } = loadedPlan.data;
    setAppliedPlanId(id);
    setSettings(loadedPlan.data.settings);
    setSavedPlan({ role, plan: { id, name, weekStart } });
  }
  const [showSettings, setShowSettings] = useState(false);
  const debouncedSettings = useDebouncedValue(settings, SETTINGS_DEBOUNCE_MS);
  const { data, error, isPending, isFetching, refetch } = useWeeklyPlan(weeklyPlanRequestFrom(debouncedSettings));

  function applyRelaxation(values: ConstraintValues) {
    setSettings({ ...settings, limits: limitsFrom(values, settings.limits) });
  }

  return (
    <div className="flex flex-col gap-6">
      <PlanIdParam onPlanId={setPlanId} />
      <PresetButtons
        presets={PLANNER_PRESETS}
        activeLabel={matchingPresetLabel(PLANNER_PRESETS, settings)}
        onSelect={(preset) => setSettings(preset.settings)}
        onReset={() => setSettings(DEFAULT_PLANNER_SETTINGS)}
      />
      <Button
        variant="outline"
        className="self-start xl:hidden"
        aria-expanded={showSettings}
        aria-controls={settingsId}
        onClick={() => setShowSettings(!showSettings)}
      >
        <SlidersHorizontal aria-hidden />
        {showSettings ? PLANNER_COPY.hideSettings : PLANNER_COPY.editSettings}
      </Button>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <PlanControls
          id={settingsId}
          className={cn(!showSettings && "hidden xl:flex")}
          settings={settings}
          onChange={setSettings}
        />
        <section aria-label={PLANNER_COPY.resultsLabel} aria-busy={isFetching} className="flex flex-col gap-5">
          {isPending ? <LoadingList count={4} /> : null}
          {error ? <ErrorState error={error} onRetry={() => refetch()} /> : null}
          {loadedPlan.isError ? (
            <p role="status" className="text-helper text-muted-foreground">
              {KITCHEN_COPY.savePlan.loadFailed}
            </p>
          ) : null}
          {data ? (
            <PlanResults
              plan={data}
              wanted={debouncedSettings.meals}
              onApplyRelaxation={applyRelaxation}
              saveControl={
                <SavePlan
                  plan={data}
                  settings={debouncedSettings}
                  savedPlan={openPlan}
                  onSaved={(plan) => role && setSavedPlan({ role, plan })}
                />
              }
            />
          ) : null}
        </section>
      </div>
    </div>
  );
}
