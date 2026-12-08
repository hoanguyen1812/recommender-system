"use client";

import { ArrowDownWideNarrow, LoaderCircle, PackageOpen } from "lucide-react";
import { useId, useState } from "react";

import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { LoadingList } from "@/components/feedback/loading-list";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fillTemplate } from "@/content/copy";
import { FRIDGE_COPY } from "@/content/fridge";
import {
  type FridgeBucket,
  fridgeBucketSchema,
  type FridgeItem,
  type FridgeResponse,
  fridgeSortSchema,
} from "@/lib/api/schemas";
import { formatInteger } from "@/lib/format";

import { FridgeNoResults } from "./fridge-no-results";
import { FridgeResultCard } from "./fridge-result-card";
import type { FridgeSettings } from "./fridge-settings";

const copy = FRIDGE_COPY.results;

const BUCKET_ORDER: FridgeBucket[] = ["cook_now", "almost_there", "shopping_needed"];

const RESPONSE_KEY = {
  cook_now: "cookNow",
  almost_there: "almostThere",
  shopping_needed: "shoppingNeeded",
} as const satisfies Record<FridgeBucket, keyof FridgeResponse["buckets"]>;

interface FridgeResultsProps {
  response: FridgeResponse | undefined;
  isPending: boolean;
  isFetching: boolean;
  error: unknown;
  onRetry: () => void;
  settings: FridgeSettings;
  onChange: (next: FridgeSettings) => void;
  onOpen: (item: FridgeItem) => void;
}

function bucketCount(response: FridgeResponse, bucket: FridgeBucket): number {
  return response.counts[RESPONSE_KEY[bucket]];
}

function totalCount(response: FridgeResponse): number {
  return BUCKET_ORDER.reduce((sum, bucket) => sum + bucketCount(response, bucket), 0);
}

function firstFilledBucket(response: FridgeResponse): FridgeBucket {
  return BUCKET_ORDER.find((bucket) => bucketCount(response, bucket) > 0) ?? "cook_now";
}

function SortChoice({ settings, onChange }: { settings: FridgeSettings; onChange: (next: FridgeSettings) => void }) {
  const selectId = useId();
  return (
    <div className="flex items-center gap-2">
      <ArrowDownWideNarrow className="size-4.5 text-muted-foreground" aria-hidden />
      <Label htmlFor={selectId} className="sr-only">
        {copy.sort}
      </Label>
      <Select
        value={settings.sort}
        onValueChange={(value) => {
          const parsed = fridgeSortSchema.safeParse(value);
          if (parsed.success) {
            onChange({ ...settings, sort: parsed.data });
          }
        }}
      >
        <SelectTrigger id={selectId} className="min-w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {fridgeSortSchema.options.map((sort) => (
            <SelectItem key={sort} value={sort}>
              {FRIDGE_COPY.sortOptions[sort]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function BucketList({ items, onOpen }: { items: FridgeItem[]; onOpen: (item: FridgeItem) => void }) {
  if (items.length === 0) {
    return (
      <EmptyState icon={PackageOpen} title={copy.emptyTab}>
        {copy.emptyTabHint}
      </EmptyState>
    );
  }
  return (
    <ul className="grid gap-4 xl:grid-cols-2">
      {items.map((item) => (
        <li key={item.recipe.id} className="flex">
          <FridgeResultCard item={item} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  );
}

function BucketTabs({ response, onOpen }: { response: FridgeResponse; onOpen: (item: FridgeItem) => void }) {
  const [picked, setPicked] = useState<FridgeBucket | null>(null);
  const active = picked ?? firstFilledBucket(response);
  return (
    <Tabs
      value={active}
      onValueChange={(value) => {
        const parsed = fridgeBucketSchema.safeParse(value);
        if (parsed.success) {
          setPicked(parsed.data);
        }
      }}
    >
      <TabsList aria-label={copy.tabsLabel} className="w-full group-data-horizontal/tabs:h-auto">
        {BUCKET_ORDER.map((bucket) => (
          <TabsTrigger
            key={bucket}
            value={bucket}
            className="h-auto min-h-11 flex-col gap-0 py-1 whitespace-normal xl:flex-row xl:gap-1.5"
          >
            <span>{FRIDGE_COPY.buckets[bucket].label}</span>
            <span className="text-helper text-muted-foreground tabular-nums">
              {formatInteger(bucketCount(response, bucket))}
            </span>
          </TabsTrigger>
        ))}
      </TabsList>
      {BUCKET_ORDER.map((bucket) => (
        <TabsContent key={bucket} value={bucket} className="flex flex-col gap-3 pt-2">
          <p className="text-helper text-muted-foreground">{FRIDGE_COPY.buckets[bucket].hint}</p>
          <BucketList items={response.buckets[RESPONSE_KEY[bucket]]} onOpen={onOpen} />
        </TabsContent>
      ))}
    </Tabs>
  );
}

function ResultsBody({ response, isPending, error, onRetry, settings, onChange, onOpen }: FridgeResultsProps) {
  if (response === undefined) {
    if (isPending && !error) {
      return <LoadingList count={3} />;
    }
    return <ErrorState error={error} onRetry={onRetry} />;
  }
  if (totalCount(response) === 0) {
    return <FridgeNoResults response={response} settings={settings} onChange={onChange} />;
  }
  return <BucketTabs response={response} onOpen={onOpen} />;
}

export function FridgeResults(props: FridgeResultsProps) {
  const { response, isFetching, settings, onChange } = props;
  const isUpdating = isFetching && response !== undefined;
  return (
    <section aria-labelledby="fridge-results-title" className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="fridge-results-title" className="text-section font-semibold">
          {copy.label}
        </h2>
        <SortChoice settings={settings} onChange={onChange} />
      </div>
      <p aria-live="polite" className="flex min-h-6 items-center gap-1.5 text-helper text-muted-foreground">
        {isUpdating ? (
          <>
            <LoaderCircle className="size-4.5 animate-spin motion-reduce:animate-none" aria-hidden />
            {copy.updating}
          </>
        ) : null}
      </p>
      {response && response.fridge.unknown.length > 0 ? (
        <p role="status" className="rounded-lg border border-warning/40 bg-warning/10 p-2 text-body">
          {fillTemplate(FRIDGE_COPY.input.unknown, {
            list: response.fridge.unknown.map((word) => `“${word}”`).join(", "),
          })}
        </p>
      ) : null}
      <ResultsBody {...props} />
    </section>
  );
}
