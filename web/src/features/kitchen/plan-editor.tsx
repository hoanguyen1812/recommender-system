"use client";

import { Trash2 } from "lucide-react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fillTemplate } from "@/content/copy";
import { friendlyErrorMessage } from "@/content/errors";
import { DAY_NAMES, KITCHEN_COPY } from "@/content/kitchen";
import { useUpdatePlan } from "@/lib/user-data/queries";
import { type MealPlan, type MealPlanItem, PLAN_NAME_MAX } from "@/lib/user-data/schemas";
import { formatDayMonth, isIsoDate, mondayOf } from "@/lib/week";

const copy = KITCHEN_COPY.plans.editor;

interface DraftMeal {
  key: string;
  day: number;
  recipeId: number;
  recipeName: string;
}

export function itemsFromDraft(meals: readonly DraftMeal[]): MealPlanItem[] {
  const positions = new Map<number, number>();
  return [...meals]
    .sort((first, second) => first.day - second.day)
    .map((meal) => {
      const position = positions.get(meal.day) ?? 0;
      positions.set(meal.day, position + 1);
      return { day: meal.day, position, recipeId: meal.recipeId, recipeName: meal.recipeName };
    });
}

function draftFrom(plan: MealPlan): DraftMeal[] {
  return plan.items.map((item) => ({
    key: `${item.day}-${item.position}-${item.recipeId}`,
    day: item.day,
    recipeId: item.recipeId,
    recipeName: item.recipeName,
  }));
}

function MealRow({
  meal,
  onDayChange,
  onRemove,
}: {
  meal: DraftMeal;
  onDayChange: (day: number) => void;
  onRemove: () => void;
}) {
  return (
    <li className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center">
      <p className="flex-1 text-body font-medium text-pretty">{meal.recipeName}</p>
      <div className="flex items-center gap-2">
        <Select value={String(meal.day)} onValueChange={(value) => onDayChange(Number(value))}>
          <SelectTrigger className="min-w-36" aria-label={fillTemplate(copy.day, { recipe: meal.recipeName })}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DAY_NAMES.map((name, day) => (
              <SelectItem key={name} value={String(day)}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onRemove}
          aria-label={fillTemplate(copy.remove, { recipe: meal.recipeName })}
        >
          <Trash2 aria-hidden />
        </Button>
      </div>
    </li>
  );
}

export function PlanEditor({ plan, onClose }: { plan: MealPlan; onClose: () => void }) {
  const nameId = useId();
  const weekId = useId();
  const weekHintId = useId();
  const updatePlan = useUpdatePlan();
  const [name, setName] = useState(plan.name);
  const [weekDate, setWeekDate] = useState(plan.weekStart);
  const [meals, setMeals] = useState(() => draftFrom(plan));
  const weekStart = isIsoDate(weekDate) ? mondayOf(weekDate) : plan.weekStart;

  function moveMeal(key: string, day: number) {
    setMeals((current) => current.map((meal) => (meal.key === key ? { ...meal, day } : meal)));
  }

  function removeMeal(key: string) {
    setMeals((current) => current.filter((meal) => meal.key !== key));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await updatePlan.mutateAsync({
        planId: plan.id,
        changes: { name, weekStart, items: itemsFromDraft(meals) },
      });
      showToast(KITCHEN_COPY.plans.updated);
      onClose();
    } catch (error) {
      showToast(friendlyErrorMessage(error));
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <form onSubmit={submit} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>{copy.title}</DialogTitle>
            <DialogDescription>{copy.description}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor={nameId}>{copy.name}</Label>
            <Input
              id={nameId}
              value={name}
              required
              maxLength={PLAN_NAME_MAX}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={weekId}>{copy.week}</Label>
            <Input
              id={weekId}
              type="date"
              value={weekDate}
              required
              aria-describedby={weekHintId}
              onChange={(event) => setWeekDate(event.target.value)}
            />
            <p id={weekHintId} className="text-helper text-muted-foreground">
              {fillTemplate(copy.weekHint, { date: formatDayMonth(weekStart) })}
            </p>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-control font-medium">{copy.meals}</legend>
            {meals.length === 0 ? <p className="text-body text-muted-foreground">{copy.noMeals}</p> : null}
            <ul className="flex flex-col gap-2">
              {meals.map((meal) => (
                <MealRow
                  key={meal.key}
                  meal={meal}
                  onDayChange={(day) => moveMeal(meal.key, day)}
                  onRemove={() => removeMeal(meal.key)}
                />
              ))}
            </ul>
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {copy.cancel}
            </Button>
            <Button type="submit" disabled={updatePlan.isPending || name.trim().length === 0}>
              {copy.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
