"use client";

import { CalendarDays, CalendarPlus, Copy, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { LoadingList } from "@/components/feedback/loading-list";
import { showToast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { fillTemplate } from "@/content/copy";
import { friendlyErrorMessage } from "@/content/errors";
import { DAY_NAMES, KITCHEN_COPY } from "@/content/kitchen";
import { formatInteger } from "@/lib/format";
import { useDeletePlan, useDuplicatePlan, useMealPlans } from "@/lib/user-data/queries";
import type { MealPlan, MealPlanItem } from "@/lib/user-data/schemas";
import { formatDayMonth } from "@/lib/week";

import { PlanEditor } from "./plan-editor";
import { recipeHref } from "@/lib/recipe-links";

const copy = KITCHEN_COPY.plans;

interface PlanDay {
  day: number;
  items: MealPlanItem[];
}

export function daysWithMeals(plan: MealPlan): PlanDay[] {
  return DAY_NAMES.map((_, day) => ({ day, items: plan.items.filter((item) => item.day === day) })).filter(
    (planDay) => planDay.items.length > 0,
  );
}

function ConfirmDelete({ plan, onClose }: { plan: MealPlan; onClose: () => void }) {
  const deletePlan = useDeletePlan();
  function confirm() {
    deletePlan.mutate(plan.id, {
      onSuccess: () => {
        showToast(copy.deleted);
        onClose();
      },
      onError: (error) => showToast(friendlyErrorMessage(error)),
    });
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{copy.deleteTitle}</DialogTitle>
          <DialogDescription>{fillTemplate(copy.deleteBody, { name: plan.name })}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {copy.cancel}
          </Button>
          <Button variant="destructive" onClick={confirm} disabled={deletePlan.isPending}>
            {copy.confirmDelete}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type OpenDialog = "edit" | "delete" | null;

function MealPlanCard({ plan }: { plan: MealPlan }) {
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const duplicatePlan = useDuplicatePlan();

  function duplicate() {
    duplicatePlan.mutate(plan.id, {
      onSuccess: (copyOfPlan) =>
        showToast(fillTemplate(copy.duplicated, { date: formatDayMonth(copyOfPlan.weekStart) })),
      onError: (error) => showToast(friendlyErrorMessage(error)),
    });
  }

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>{plan.name}</CardTitle>
        <p className="text-helper text-muted-foreground">
          {fillTemplate(copy.weekOf, { date: formatDayMonth(plan.weekStart) })}
          {" · "}
          {fillTemplate(copy.mealCount, { count: formatInteger(plan.items.length) })}
        </p>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <dl className="grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1.5 text-body">
          {daysWithMeals(plan).map((planDay) => (
            <div key={planDay.day} className="contents">
              <dt className="text-muted-foreground">{DAY_NAMES[planDay.day]}</dt>
              <dd className="flex flex-col gap-0.5">
                {planDay.items.map((item) => (
                  <Link
                    key={`${item.position}-${item.recipeId}`}
                    href={recipeHref(item.recipeId)}
                    className="text-primary underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    {item.recipeName}
                  </Link>
                ))}
              </dd>
            </div>
          ))}
        </dl>
        <div
          className="mt-auto flex flex-wrap gap-2"
          role="group"
          aria-label={fillTemplate(copy.actionsLabel, { name: plan.name })}
        >
          <Button asChild>
            <Link href={`/planner?plan=${encodeURIComponent(plan.id)}`}>
              <CalendarDays aria-hidden />
              {copy.open}
            </Link>
          </Button>
          <Button variant="outline" onClick={() => setDialog("edit")}>
            <Pencil aria-hidden />
            {copy.edit}
          </Button>
          <Button variant="outline" onClick={duplicate} disabled={duplicatePlan.isPending}>
            <Copy aria-hidden />
            {copy.duplicate}
          </Button>
          <Button variant="outline" onClick={() => setDialog("delete")}>
            <Trash2 aria-hidden />
            {copy.delete}
          </Button>
        </div>
      </CardContent>
      {dialog === "edit" ? <PlanEditor plan={plan} onClose={() => setDialog(null)} /> : null}
      {dialog === "delete" ? <ConfirmDelete plan={plan} onClose={() => setDialog(null)} /> : null}
    </Card>
  );
}

export function MealPlanList() {
  const { data, error, isPending, refetch } = useMealPlans();
  if (isPending) {
    return <LoadingList count={2} />;
  }
  if (error) {
    return <ErrorState error={error} onRetry={() => void refetch()} />;
  }
  if (data.length === 0) {
    return (
      <EmptyState
        icon={CalendarPlus}
        title={copy.empty}
        action={
          <Button asChild variant="outline">
            <Link href="/planner">{copy.emptyAction}</Link>
          </Button>
        }
      />
    );
  }
  return (
    <ul className="grid gap-4 lg:grid-cols-2">
      {data.map((plan) => (
        <li key={plan.id}>
          <MealPlanCard plan={plan} />
        </li>
      ))}
    </ul>
  );
}
