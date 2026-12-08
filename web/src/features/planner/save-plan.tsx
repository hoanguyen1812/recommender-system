"use client";

import { Save } from "lucide-react";
import { type FormEvent, useId, useState } from "react";

import { showToast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { fillTemplate } from "@/content/copy";
import { friendlyErrorMessage } from "@/content/errors";
import { KITCHEN_COPY } from "@/content/kitchen";
import { GuestSavePrompt } from "@/features/roles/guest-save-prompt";
import type { WeeklyPlanResponse } from "@/lib/api/schemas";
import { defaultPlanName } from "@/lib/user-data/plan-names";
import { useSavePlan } from "@/lib/user-data/queries";
import { useSavingRole } from "@/lib/user-data/role-store";
import { type MealPlanItem, PLAN_NAME_MAX, type PlannerSettingsSnapshot } from "@/lib/user-data/schemas";
import { formatDayMonth, nextMonday, thisMonday } from "@/lib/week";

import type { PlannerSettings } from "./planner-settings";

const copy = KITCHEN_COPY.savePlan;

export interface SavedPlanRef {
  id: string;
  name: string;
  weekStart: string;
}

export function planItemsFrom(plan: WeeklyPlanResponse): MealPlanItem[] {
  return plan.meals.map((meal, index) => ({
    day: index,
    position: 0,
    recipeId: meal.recipe.id,
    recipeName: meal.recipe.name,
  }));
}

function snapshotOf(settings: PlannerSettings): PlannerSettingsSnapshot {
  return {
    ...settings,
    limits: {
      ...settings.limits,
      categories: [...settings.limits.categories],
      excludedIngredients: [...settings.limits.excludedIngredients],
    },
  };
}

interface SavePlanProps {
  plan: WeeklyPlanResponse;
  settings: PlannerSettings;
  savedPlan: SavedPlanRef | null;
  onSaved: (saved: SavedPlanRef) => void;
}

function useSaveAction(plan: WeeklyPlanResponse, settings: PlannerSettings, onSaved: SavePlanProps["onSaved"]) {
  const savePlan = useSavePlan();
  async function save(name: string, weekStart: string): Promise<boolean> {
    try {
      const id = await savePlan.mutateAsync({
        name,
        weekStart,
        settings: snapshotOf(settings),
        items: planItemsFrom(plan),
      });
      onSaved({ id, name: name.trim(), weekStart });
      showToast(fillTemplate(copy.saved, { name: name.trim() }));
      return true;
    } catch (error) {
      showToast(friendlyErrorMessage(error));
      return false;
    }
  }
  return { save, isSaving: savePlan.isPending };
}

function SavePlanDialog({
  open,
  onOpenChange,
  onSave,
  isSaving,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (name: string, weekStart: string) => Promise<boolean>;
  isSaving: boolean;
}) {
  const nameId = useId();
  const weekLabelId = useId();
  const weeks = [
    { value: thisMonday(), label: copy.thisWeek },
    { value: nextMonday(), label: copy.nextWeek },
  ];
  const [weekStart, setWeekStart] = useState(weeks[1].value);
  const [name, setName] = useState(defaultPlanName(weeks[1].value));
  const [nameEdited, setNameEdited] = useState(false);

  function chooseWeek(value: string) {
    if (!value) {
      return;
    }
    setWeekStart(value);
    if (!nameEdited) {
      setName(defaultPlanName(value));
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await onSave(name, weekStart)) {
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>{copy.title}</DialogTitle>
            <DialogDescription>{copy.description}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor={nameId}>{copy.nameLabel}</Label>
            <Input
              id={nameId}
              value={name}
              required
              maxLength={PLAN_NAME_MAX}
              onChange={(event) => {
                setName(event.target.value);
                setNameEdited(true);
              }}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label id={weekLabelId}>{copy.weekLabel}</Label>
            <ToggleGroup
              type="single"
              variant="outline"
              aria-labelledby={weekLabelId}
              value={weekStart}
              onValueChange={chooseWeek}
              className="flex-wrap justify-start"
            >
              {weeks.map((week) => (
                <ToggleGroupItem key={week.value} value={week.value}>
                  {fillTemplate(week.label, { date: formatDayMonth(week.value) })}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {copy.cancel}
            </Button>
            <Button type="submit" disabled={isSaving || name.trim().length === 0}>
              {copy.submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function SavePlan({ plan, settings, savedPlan, onSaved }: SavePlanProps) {
  const role = useSavingRole();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [showGuestPrompt, setShowGuestPrompt] = useState(false);
  const { save, isSaving } = useSaveAction(plan, settings, onSaved);
  const canSave = plan.meals.length > 0;

  if (role === null) {
    return (
      <div className="flex flex-col gap-3">
        <Button variant="outline" className="self-start" disabled={!canSave} onClick={() => setShowGuestPrompt(true)}>
          <Save aria-hidden />
          {copy.button}
        </Button>
        {showGuestPrompt ? <GuestSavePrompt title={copy.guestTitle} onClose={() => setShowGuestPrompt(false)} /> : null}
      </div>
    );
  }

  if (savedPlan) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-body text-pretty text-muted-foreground">
          {fillTemplate(copy.editing, { name: savedPlan.name })}
        </p>
        <Button
          className="self-start"
          disabled={!canSave || isSaving}
          onClick={() => void save(savedPlan.name, savedPlan.weekStart)}
        >
          <Save aria-hidden />
          {copy.saveAgain}
        </Button>
      </div>
    );
  }

  return (
    <>
      <Button className="self-start" disabled={!canSave} onClick={() => setDialogOpen(true)}>
        <Save aria-hidden />
        {copy.button}
      </Button>
      {dialogOpen ? (
        <SavePlanDialog open={dialogOpen} onOpenChange={setDialogOpen} onSave={save} isSaving={isSaving} />
      ) : null}
    </>
  );
}
