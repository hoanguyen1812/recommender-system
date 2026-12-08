"use client";

import { type BarDatum, BarChartCard } from "@/components/charts/bar-chart-card";
import { ErrorState } from "@/components/feedback/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { fillTemplate, OVERVIEW_COPY } from "@/content/copy";
import { useCatalogStats } from "@/lib/api/queries";
import type { CatalogStats } from "@/lib/api/schemas";
import { formatCompact, formatInteger } from "@/lib/format";
import { UI_COPY } from "@/content/ui";

const MISSING_BUCKET = UI_COPY.notGiven;

type CountBucket = CatalogStats["categories"][number];

export function bucketsToBars(buckets: CountBucket[]): BarDatum[] {
  return buckets.map((bucket) => ({
    label: bucket.label,
    value: bucket.count,
    emphasis: bucket.label === MISSING_BUCKET ? "muted" : undefined,
  }));
}

export function CatalogCharts() {
  const { data, error, isPending, refetch } = useCatalogStats();
  if (isPending) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-80 rounded-xl" />
        ))}
      </div>
    );
  }
  if (error) {
    return <ErrorState error={error} onRetry={() => refetch()} />;
  }
  const copy = OVERVIEW_COPY.charts;
  const common = { valueLabel: copy.countLabel, formatValue: formatCompact };
  const unratedCount = data.ratings.find((bucket) => bucket.label === MISSING_BUCKET)?.count ?? 0;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <BarChartCard
        {...common}
        {...copy.dishTypes}
        titleInfo="dish-type"
        data={bucketsToBars(data.categories)}
        orientation="bars"
        categoryWidth={140}
      />
      <BarChartCard
        {...common}
        {...copy.ingredients}
        titleInfo="basics"
        data={bucketsToBars(data.topIngredients)}
        orientation="bars"
        categoryWidth={140}
      />
      <BarChartCard
        {...common}
        title={copy.rating.title}
        description={fillTemplate(copy.rating.description, { unrated: formatInteger(unratedCount) })}
        data={bucketsToBars(data.ratings)}
        orientation="bars"
        categoryWidth={88}
      />
      <BarChartCard
        {...common}
        {...copy.time}
        data={bucketsToBars(data.durations)}
        orientation="bars"
        categoryWidth={104}
      />
      <BarChartCard
        {...common}
        {...copy.calories}
        titleInfo="per-100-g"
        data={bucketsToBars(data.kcalPerHundredGrams)}
        className="lg:col-span-2"
      />
    </div>
  );
}
