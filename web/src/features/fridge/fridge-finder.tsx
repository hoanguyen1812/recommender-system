"use client";

import { ArrowRight, Pencil, Refrigerator } from "lucide-react";
import Link from "next/link";
import { useId, useMemo, useState } from "react";

import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
import { fillTemplate } from "@/content/copy";
import { FRIDGE_COPY } from "@/content/fridge";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useFridgeRecommendations } from "@/lib/api/queries";
import type { FridgeItem } from "@/lib/api/schemas";
import { GuestSavePrompt, isSavePromptDismissed } from "@/features/roles/guest-save-prompt";
import { useRole } from "@/lib/user-data/role-store";

import { ExampleFridges } from "./example-fridges";
import { FridgeFilters } from "./fridge-filters";
import { FridgeInput } from "./fridge-input";
import { FridgeRecipeDrawer } from "./fridge-recipe-drawer";
import { FridgeResults } from "./fridge-results";
import { type FridgeSettings, fridgeRequestFrom, withExampleFridge, withSavedSearch } from "./fridge-settings";
import { useFridgeSettings } from "./fridge-store";
import { HowWePicked } from "./how-we-picked";
import { RecentSearchChips } from "./recent-search-chips";
import { useSearchSaving } from "./use-search-saving";

const REQUEST_DEBOUNCE_MS = 300;

interface DrawerState {
  item: FridgeItem | null;
  open: boolean;
}

function focusInput(inputId: string) {
  const input = document.getElementById(inputId);
  input?.scrollIntoView({ block: "center" });
  input?.focus({ preventScroll: true });
}

function MobileFridgeBar({ count, inputId }: { count: number; inputId: string }) {
  const copy = FRIDGE_COPY.stickyBar;
  const label = count > 0 ? fillTemplate(copy.label, { count: String(count) }) : copy.empty;
  return (
    <div className="sticky top-14 z-10 -mx-4 flex items-center justify-between gap-3 border-b bg-background/95 px-4 py-2 backdrop-blur md:-mx-8 md:px-8 lg:hidden">
      <p className="flex items-center gap-2 text-control font-medium">
        <Refrigerator className="size-4.5 text-muted-foreground" aria-hidden />
        {label}
      </p>
      <Button variant="outline" size="sm" onClick={() => focusInput(inputId)}>
        <Pencil aria-hidden />
        {copy.edit}
      </Button>
    </div>
  );
}

function EmptyFridge({ onChange, settings }: { settings: FridgeSettings; onChange: (next: FridgeSettings) => void }) {
  return (
    <EmptyState icon={Refrigerator} title={FRIDGE_COPY.empty.title}>
      <div className="flex flex-col items-center gap-4">
        <p>{FRIDGE_COPY.empty.body}</p>
        <ExampleFridges onPick={(example) => onChange(withExampleFridge(settings, example.ingredients))} />
      </div>
    </EmptyState>
  );
}

export function FridgeFinder() {
  const [settings, setSettings] = useFridgeSettings();
  const inputId = useId();
  const [drawer, setDrawer] = useState<DrawerState>({ item: null, open: false });
  const debouncedSettings = useDebouncedValue(settings, REQUEST_DEBOUNCE_MS);
  const request = useMemo(() => fridgeRequestFrom(debouncedSettings), [debouncedSettings]);
  const { data, error, isPending, isFetching, refetch } = useFridgeRecommendations(request);
  const hasIngredients = settings.ingredients.length > 0;
  const role = useRole();
  const [showSavePrompt, setShowSavePrompt] = useState(false);
  const resultsMatchSettings = data !== undefined && !isFetching && debouncedSettings === settings;
  const { recordOpened } = useSearchSaving(debouncedSettings, data, resultsMatchSettings);

  function openRecipe(item: FridgeItem) {
    setDrawer({ item, open: true });
    recordOpened(item);
    if (role === "guest" && !isSavePromptDismissed()) {
      setShowSavePrompt(true);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <MobileFridgeBar count={settings.ingredients.length} inputId={inputId} />
      <div className="grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-4">
          <FridgeInput settings={settings} onChange={setSettings} inputId={inputId} />
          <RecentSearchChips onPick={(search) => setSettings(withSavedSearch(settings, search))} />
          <FridgeFilters settings={settings} onChange={setSettings} />
          <Link
            href="/compare"
            className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-md text-control font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            {FRIDGE_COPY.compareLink}
            <ArrowRight className="size-4.5" aria-hidden />
          </Link>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          {showSavePrompt && role === "guest" ? <GuestSavePrompt onClose={() => setShowSavePrompt(false)} /> : null}
          {hasIngredients ? (
            <FridgeResults
              response={data}
              isPending={isPending}
              isFetching={isFetching}
              error={error}
              onRetry={() => void refetch()}
              settings={settings}
              onChange={setSettings}
              onOpen={openRecipe}
            />
          ) : (
            <EmptyFridge settings={settings} onChange={setSettings} />
          )}
          {hasIngredients && data ? <HowWePicked weights={data.scoring.weights} /> : null}
        </div>
      </div>
      <FridgeRecipeDrawer
        item={drawer.item}
        fits={data?.applied.labels ?? []}
        open={drawer.open}
        onOpenChange={(open) => setDrawer((current) => ({ ...current, open }))}
      />
    </div>
  );
}
