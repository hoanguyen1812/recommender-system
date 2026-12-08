"use client";

import { UsersRound } from "lucide-react";
import { useId, useState } from "react";

import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { LoadingList } from "@/components/feedback/loading-list";
import { StatTile } from "@/components/feedback/stat-tile";
import { CookingTimeLimit } from "@/components/forms/common-limits";
import { ValueSlider } from "@/components/forms/limit-slider";
import { matchingPresetLabel, PresetButtons } from "@/components/forms/preset-buttons";
import { InfoTip } from "@/components/help/info-tip";
import { AppliedLimits } from "@/components/recipes/applied-limits";
import { RecommendationCard } from "@/components/recipes/recommendation-card";
import { RelaxationPanel } from "@/components/recipes/relaxation-panel";
import { ShoppingList } from "@/components/recipes/shopping-list";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { fillTemplate } from "@/content/copy";
import { GROUP_COPY } from "@/content/forms";
import { friendlyReason } from "@/content/limits";
import {
  DEFAULT_GROUP_SETTINGS,
  GROUP_PRESETS,
  type GroupSettings,
  groupRequestFrom,
  hasFavourites,
  INITIAL_GROUP_SETTINGS,
  memberIssues,
} from "@/features/group/group-settings";
import { MemberRows } from "@/features/group/member-rows";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useGroupPlan } from "@/lib/api/queries";
import type { GroupAggregation } from "@/lib/api/requests";
import type { ConstraintValues, GroupPlanResponse } from "@/lib/api/schemas";
import { formatInteger, formatShare } from "@/lib/format";

const SETTINGS_DEBOUNCE_MS = 400;
const WEEKEND_LONGEST_MINUTES = 360;

const AGGREGATIONS = GROUP_COPY.balance.options;
const SERVINGS_REASON_PATTERN = /^Serves \d+: make it x\d+/;

function dishReasons(dish: GroupPlanResponse["dishes"][number], plan: GroupPlanResponse): string[] {
  return dish.reasons
    .filter((reason) => !SERVINGS_REASON_PATTERN.test(reason))
    .map((reason) => friendlyReason(reason, plan.applied.values, dish.recipe.category));
}

function isAggregation(value: string): value is GroupAggregation {
  return AGGREGATIONS.some((aggregation) => aggregation.value === value);
}

function GroupOptions({ settings, onChange }: { settings: GroupSettings; onChange: (next: GroupSettings) => void }) {
  const balanceLabelId = useId();
  const selected = AGGREGATIONS.find((aggregation) => aggregation.value === settings.aggregation);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{GROUP_COPY.mealTitle}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-2 md:gap-x-8">
        <ValueSlider
          label={GROUP_COPY.people}
          value={Math.max(settings.groupSize, settings.members.length)}
          onChange={(groupSize) => onChange({ ...settings, groupSize })}
          min={settings.members.length}
          max={30}
          step={1}
          format={formatInteger}
        />
        <ValueSlider
          label={GROUP_COPY.dishes}
          value={settings.dishes}
          onChange={(dishes) => onChange({ ...settings, dishes })}
          min={1}
          max={7}
          step={1}
          format={formatInteger}
        />
        <CookingTimeLimit
          value={settings.maxDurationMinutes}
          onChange={(maxDurationMinutes) => onChange({ ...settings, maxDurationMinutes })}
          longestMinutes={WEEKEND_LONGEST_MINUTES}
        />
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1">
            <Label id={balanceLabelId}>{GROUP_COPY.balance.label}</Label>
            <InfoTip id="keep-everyone-happy" />
          </div>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            aria-labelledby={balanceLabelId}
            value={settings.aggregation}
            onValueChange={(value) => {
              if (isAggregation(value)) {
                onChange({ ...settings, aggregation: value });
              }
            }}
            className="justify-start"
          >
            {AGGREGATIONS.map((aggregation) => (
              <ToggleGroupItem key={aggregation.value} value={aggregation.value}>
                {aggregation.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {selected ? <p className="text-helper text-muted-foreground">{selected.hint}</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}

function MemberFit({ scores }: { scores: Record<string, number> }) {
  const entries = Object.entries(scores);
  if (entries.length === 0) {
    return null;
  }
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4" aria-label={GROUP_COPY.fitLabel}>
      {entries.map(([name, score]) => (
        <div key={name} className="flex flex-col gap-1">
          <dt className="flex justify-between gap-2 text-helper text-muted-foreground">
            <span className="truncate">{name}</span>
            <span className="tabular-nums">{formatShare(score)}</span>
          </dt>
          <dd>
            <Progress value={score * 100} aria-label={fillTemplate(GROUP_COPY.fitFor, { name })} className="h-1.5" />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function GroupResults({
  plan,
  wanted,
  withFavourites,
  onApplyRelaxation,
}: {
  plan: GroupPlanResponse;
  wanted: number;
  withFavourites: boolean;
  onApplyRelaxation: (values: ConstraintValues) => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <AppliedLimits values={plan.applied.values} />
      <div className="grid gap-3 sm:grid-cols-2">
        <StatTile label={GROUP_COPY.tiles.fitting} value={formatInteger(plan.feasibleCount)} />
        <StatTile
          label={GROUP_COPY.tiles.avoided}
          value={formatInteger(plan.combinedExclusions.length)}
          hint={GROUP_COPY.tiles.avoidedHint}
        />
      </div>
      {plan.dishes.length < wanted ? (
        <RelaxationPanel
          found={plan.feasibleCount}
          returned={plan.dishes.length}
          wanted={wanted}
          relaxations={plan.relaxations}
          current={plan.applied.values}
          onApply={onApplyRelaxation}
        />
      ) : null}
      {withFavourites ? null : <p className="text-body text-muted-foreground">{GROUP_COPY.noFavourites}</p>}
      <ol className="flex flex-col gap-4" aria-label={GROUP_COPY.menuLabel}>
        {plan.dishes.map((dish, index) => (
          <li key={dish.recipe.id}>
            <RecommendationCard
              recipe={dish.recipe}
              rank={index + 1}
              reasons={dishReasons(dish, plan)}
              aside={
                dish.servingsScale > 1 ? (
                  <Badge variant="outline">
                    {fillTemplate(GROUP_COPY.makeMore, { scale: String(dish.servingsScale) })}
                  </Badge>
                ) : null
              }
            >
              <MemberFit scores={dish.memberScores} />
            </RecommendationCard>
          </li>
        ))}
      </ol>
      {plan.shoppingList.length > 0 ? <ShoppingList items={plan.shoppingList} dish="dish" dishes="dishes" /> : null}
    </div>
  );
}

export function GroupPlanner() {
  const [settings, setSettings] = useState(INITIAL_GROUP_SETTINGS);
  const debouncedSettings = useDebouncedValue(settings, SETTINGS_DEBOUNCE_MS);
  const issues = memberIssues(settings.members);
  const hasIssues = issues.length > 0;
  const request = hasIssues ? null : groupRequestFrom(debouncedSettings);
  const { data, error, isFetching, refetch } = useGroupPlan(request);

  function applyRelaxation(values: ConstraintValues) {
    setSettings({
      ...settings,
      maxDurationMinutes: values.maxDurationMinutes ?? null,
      categories: values.categories ?? settings.categories,
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <PresetButtons
        presets={GROUP_PRESETS}
        activeLabel={matchingPresetLabel(GROUP_PRESETS, settings)}
        onSelect={(preset) => setSettings(preset.settings)}
        onReset={() => setSettings(DEFAULT_GROUP_SETTINGS)}
      />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="flex flex-col gap-4">
          <MemberRows members={settings.members} onChange={(members) => setSettings({ ...settings, members })} />
          {issues.length > 0 ? (
            <Alert variant="destructive">
              <AlertDescription>{issues.join(" ")}</AlertDescription>
            </Alert>
          ) : null}
          <GroupOptions settings={settings} onChange={setSettings} />
        </div>
        <section aria-label={GROUP_COPY.resultsLabel} aria-busy={isFetching} className="flex flex-col gap-5">
          {request === null ? (
            <EmptyState icon={UsersRound} title={GROUP_COPY.start.title}>
              {GROUP_COPY.start.body}
            </EmptyState>
          ) : null}
          {request !== null && !data && !error ? <LoadingList count={3} /> : null}
          {error ? <ErrorState error={error} onRetry={() => refetch()} /> : null}
          {request !== null && data ? (
            <GroupResults
              plan={data}
              wanted={request.dishes ?? data.dishes.length}
              withFavourites={hasFavourites(debouncedSettings.members)}
              onApplyRelaxation={applyRelaxation}
            />
          ) : null}
        </section>
      </div>
    </div>
  );
}
