"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { RecipeDetail } from "@/features/recipes/recipe-detail";

function RecipeFromSearchParams() {
  const id = useSearchParams().get("id") ?? "";
  return <RecipeDetail key={id} id={id} />;
}

export default function RecipePage() {
  return (
    <Suspense fallback={<Skeleton className="h-28 w-full max-w-2xl" />}>
      <RecipeFromSearchParams />
    </Suspense>
  );
}
