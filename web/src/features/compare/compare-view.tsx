"use client";

import { BookOpenText, Refrigerator } from "lucide-react";
import { useState } from "react";

import { EmptyState } from "@/components/feedback/empty-state";
import { CookingTimeLimit, CalorieLimit, ProteinMinimum } from "@/components/forms/common-limits";
import { IngredientPicker } from "@/components/forms/ingredient-picker";
import { type PickedRecipe, RecipePicker } from "@/components/forms/recipe-picker";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { COMPARE_COPY } from "@/content/compare";
import { type ComparisonColumn, ComparisonGrid, type RankedRecipe } from "@/features/compare/comparison-grid";
import { useFridgeSettings } from "@/features/fridge/fridge-store";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useConstraintComparison, usePantryComparison, useSimilarComparison } from "@/lib/api/queries";

const RESULT_COUNT = 10;
const EXAMPLE_INGREDIENTS = ["chicken", "broccoli", "garlic", "rice"];
const SETTINGS_DEBOUNCE_MS = 300;

type CompareMode = "pantry" | "similar" | "limits";

const DEFAULT_ALGORITHMS: Record<CompareMode, string[]> = {
  pantry: ["content_based", "content_tfidf", "top_rated"],
  similar: ["content_based", "hybrid", "top_rated"],
  limits: ["knowledge_based", "top_rated", "random"],
};

interface QueryState<T> {
  data: T | undefined;
  error: Error | null;
  isFetching: boolean;
  refetch: () => unknown;
}

interface ComparisonProps {
  algorithms: string[];
  onAlgorithmsChange: (next: string[]) => void;
}

interface Limits {
  maxDurationMinutes: number | null;
  maxKcal: number | null;
  minProtein: number | null;
}

function columnsFrom<T extends { items: RankedRecipe[] }>(
  algorithms: string[],
  results: QueryState<T>[],
): ComparisonColumn[] {
  return algorithms.map((algorithm, index) => {
    const result = results[index];
    return {
      algorithm,
      items: result?.data?.items,
      error: result?.error ?? null,
      isFetching: result?.isFetching ?? false,
      refetch: () => {
        result?.refetch();
      },
    };
  });
}

function replaceAt(values: string[], index: number, value: string): string[] {
  return values.map((current, position) => (position === index ? value : current));
}

function PantryComparison({
  ingredients,
  algorithms,
  onAlgorithmsChange,
}: ComparisonProps & { ingredients: string[] }) {
  const results = usePantryComparison(algorithms.map((algorithm) => ({ ingredients, algorithm, k: RESULT_COUNT })));
  return (
    <ComparisonGrid
      useCase="pantry"
      columns={columnsFrom(algorithms, results)}
      onAlgorithmChange={(index, algorithm) => onAlgorithmsChange(replaceAt(algorithms, index, algorithm))}
    />
  );
}

function SimilarComparison({ seedId, algorithms, onAlgorithmsChange }: ComparisonProps & { seedId: number }) {
  const results = useSimilarComparison(
    seedId,
    algorithms.map((algorithm) => ({ algorithm, k: RESULT_COUNT })),
  );
  return (
    <ComparisonGrid
      useCase="similar"
      columns={columnsFrom(algorithms, results)}
      onAlgorithmChange={(index, algorithm) => onAlgorithmsChange(replaceAt(algorithms, index, algorithm))}
    />
  );
}

function LimitsComparison({ limits, algorithms, onAlgorithmsChange }: ComparisonProps & { limits: Limits }) {
  const results = useConstraintComparison(
    algorithms.map((algorithm) => ({
      algorithm,
      k: RESULT_COUNT,
      constraints: {
        maxDurationMinutes: limits.maxDurationMinutes,
        kcal: { maximum: limits.maxKcal },
        protein: { minimum: limits.minProtein },
      },
    })),
  );
  return (
    <ComparisonGrid
      useCase="constraints"
      columns={columnsFrom(algorithms, results)}
      onAlgorithmChange={(index, algorithm) => onAlgorithmsChange(replaceAt(algorithms, index, algorithm))}
    />
  );
}

function LimitsQuery({ limits, onChange }: { limits: Limits; onChange: (next: Limits) => void }) {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      <CookingTimeLimit
        value={limits.maxDurationMinutes}
        onChange={(maxDurationMinutes) => onChange({ ...limits, maxDurationMinutes })}
      />
      <CalorieLimit value={limits.maxKcal} onChange={(maxKcal) => onChange({ ...limits, maxKcal })} />
      <ProteinMinimum value={limits.minProtein} onChange={(minProtein) => onChange({ ...limits, minProtein })} />
    </div>
  );
}

function startingIngredients(fridgeIngredients: string[]): string[] {
  if (fridgeIngredients.length > 0) {
    return fridgeIngredients;
  }
  return EXAMPLE_INGREDIENTS;
}

export function CompareView() {
  const [algorithms, setAlgorithms] = useState(DEFAULT_ALGORITHMS);
  const [fridge] = useFridgeSettings();
  const [chosenIngredients, setIngredients] = useState<string[] | null>(null);
  const ingredients = chosenIngredients ?? startingIngredients(fridge.ingredients);
  const [seed, setSeed] = useState<PickedRecipe | null>({ id: 135599, name: "Lasagna" });
  const [limits, setLimits] = useState<Limits>({ maxDurationMinutes: 30, maxKcal: 700, minProtein: 30 });
  const debouncedLimits = useDebouncedValue(limits, SETTINGS_DEBOUNCE_MS);

  function algorithmProps(mode: CompareMode): ComparisonProps {
    return {
      algorithms: algorithms[mode],
      onAlgorithmsChange: (next) => setAlgorithms({ ...algorithms, [mode]: next }),
    };
  }

  return (
    <Tabs defaultValue="pantry" className="gap-4">
      <TabsList className="w-full group-data-horizontal/tabs:h-auto sm:w-fit">
        <TabsTrigger value="pantry" className="h-auto min-h-10 whitespace-normal">
          {COMPARE_COPY.tabs.pantry}
        </TabsTrigger>
        <TabsTrigger value="similar" className="h-auto min-h-10 whitespace-normal">
          {COMPARE_COPY.tabs.similar}
        </TabsTrigger>
        <TabsTrigger value="limits" className="h-auto min-h-10 whitespace-normal">
          {COMPARE_COPY.tabs.limits}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="pantry" className="flex flex-col gap-4">
        <Card>
          <CardContent>
            <IngredientPicker label={COMPARE_COPY.have} value={ingredients} onChange={setIngredients} />
          </CardContent>
        </Card>
        {ingredients.length > 0 ? (
          <PantryComparison ingredients={ingredients} {...algorithmProps("pantry")} />
        ) : (
          <EmptyState icon={Refrigerator} title={COMPARE_COPY.addIngredient} />
        )}
      </TabsContent>
      <TabsContent value="similar" className="flex flex-col gap-4">
        <Card>
          <CardContent className="flex flex-col gap-2">
            <span className="text-control font-medium">{COMPARE_COPY.startingRecipe}</span>
            <RecipePicker label={COMPARE_COPY.startingRecipe} value={seed} onChange={setSeed} />
          </CardContent>
        </Card>
        {seed ? (
          <SimilarComparison seedId={seed.id} {...algorithmProps("similar")} />
        ) : (
          <EmptyState icon={BookOpenText} title={COMPARE_COPY.pickRecipe} />
        )}
      </TabsContent>
      <TabsContent value="limits" className="flex flex-col gap-4">
        <Card>
          <CardContent>
            <LimitsQuery limits={limits} onChange={setLimits} />
          </CardContent>
        </Card>
        <LimitsComparison limits={debouncedLimits} {...algorithmProps("limits")} />
      </TabsContent>
    </Tabs>
  );
}
