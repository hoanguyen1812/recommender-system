"use client";

import { UserRound } from "lucide-react";
import { type ReactNode, useId } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { fillTemplate } from "@/content/copy";
import { KITCHEN_COPY } from "@/content/kitchen";
import { ROLE_NAMES } from "@/content/roles";
import { switchRole } from "@/features/roles/role-switcher";
import { useSavingRole } from "@/lib/user-data/role-store";

import { MealPlanList } from "./meal-plan-list";
import { SavedSearchList } from "./saved-search-list";
import { YourData } from "./your-data";

function KitchenSection({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={headingId} className="text-section font-semibold">
          {title}
        </h2>
        {intro ? <p className="text-body text-muted-foreground">{intro}</p> : null}
      </div>
      {children}
    </section>
  );
}

function GuestKitchen() {
  const copy = KITCHEN_COPY.guest;
  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
        <UserRound className="size-8 text-muted-foreground" aria-hidden />
        <p className="font-medium">{copy.title}</p>
        <p className="max-w-prose text-body text-pretty text-muted-foreground">{copy.body}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={() => switchRole("user")}>{copy.asUser}</Button>
          <Button variant="outline" onClick={() => switchRole("admin")}>
            {copy.asAdmin}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function MyKitchen() {
  const role = useSavingRole();
  if (role === null) {
    return <GuestKitchen />;
  }
  return (
    <div className="flex flex-col gap-10">
      <p className="text-helper text-muted-foreground">
        {fillTemplate(KITCHEN_COPY.savedFor, { role: ROLE_NAMES[role] })}
      </p>
      <KitchenSection title={KITCHEN_COPY.searches.title} intro={KITCHEN_COPY.searches.intro}>
        <SavedSearchList />
      </KitchenSection>
      <KitchenSection title={KITCHEN_COPY.plans.title} intro={KITCHEN_COPY.plans.intro}>
        <MealPlanList />
      </KitchenSection>
      <KitchenSection title={KITCHEN_COPY.data.title}>
        <YourData role={role} />
      </KitchenSection>
    </div>
  );
}
