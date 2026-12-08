"use client";

import type { ReactNode } from "react";

import { ErrorState } from "@/components/feedback/error-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { fillTemplate, OVERVIEW_COPY } from "@/content/copy";
import { useCatalogStats } from "@/lib/api/queries";
import type { CatalogStats } from "@/lib/api/schemas";
import { formatDecimal, formatInteger, formatMinutes, formatShare } from "@/lib/format";

interface Kpi {
  label: string;
  value: string;
  hint: string;
}

export function kpisFrom(stats: CatalogStats): Kpi[] {
  const { kpis } = stats;
  const labels = OVERVIEW_COPY.kpis;
  return [
    { ...labels.recipes, value: formatInteger(kpis.recipes) },
    { ...labels.ingredients, value: formatInteger(kpis.ingredients) },
    {
      label: labels.rating.label,
      value: `${formatDecimal(kpis.meanRating)} / 5`,
      hint: fillTemplate(labels.rating.hint, { share: formatShare(kpis.ratedShare) }),
    },
    {
      label: labels.time.label,
      value: formatMinutes(kpis.medianDurationMinutes),
      hint: fillTemplate(labels.time.hint, { share: formatShare(kpis.durationKnownShare) }),
    },
    { ...labels.calories, value: `${formatInteger(kpis.medianKcalPerHundredGrams)} kcal` },
    { ...labels.dishTypes, value: formatInteger(kpis.categories) },
  ];
}

const KPI_COUNT = 6;

function KpiGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">{children}</div>;
}

function KpiSkeletons() {
  return (
    <KpiGrid>
      {Array.from({ length: KPI_COUNT }, (_, index) => (
        <Skeleton key={index} className="h-28 rounded-xl" />
      ))}
    </KpiGrid>
  );
}

export function CatalogKpis() {
  const { data, error, isPending, refetch } = useCatalogStats();
  if (isPending) {
    return <KpiSkeletons />;
  }
  if (error) {
    return <ErrorState error={error} onRetry={() => refetch()} />;
  }
  return (
    <KpiGrid>
      {kpisFrom(data).map((kpi) => (
        <Card key={kpi.label} className="gap-1">
          <CardHeader>
            <CardDescription>{kpi.label}</CardDescription>
            <CardTitle className="text-stat tabular-nums">{kpi.value}</CardTitle>
          </CardHeader>
          <CardContent className="text-helper text-muted-foreground">{kpi.hint}</CardContent>
        </Card>
      ))}
    </KpiGrid>
  );
}
