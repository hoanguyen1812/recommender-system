"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

export const PLAN_PARAM = "plan";

function PlanIdReader({ onPlanId }: { onPlanId: (planId: string | null) => void }) {
  const planId = useSearchParams().get(PLAN_PARAM);
  useEffect(() => {
    onPlanId(planId);
  }, [planId, onPlanId]);
  return null;
}

export function PlanIdParam({ onPlanId }: { onPlanId: (planId: string | null) => void }) {
  return (
    <Suspense fallback={null}>
      <PlanIdReader onPlanId={onPlanId} />
    </Suspense>
  );
}
