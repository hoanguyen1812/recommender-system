"use client";

import Link from "next/link";
import { useId, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ADMIN_COPY } from "@/content/admin";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useAdminRecipeFeatures } from "@/lib/admin/queries";
import { ADMIN_PAGE_SIZE, type RecipeFeatures } from "@/lib/admin/schemas";
import { formatDecimal, formatInteger, formatMinutes } from "@/lib/format";

import { Pager, QueryView } from "./admin-parts";

const copy = ADMIN_COPY.recipes;
const SEARCH_DEBOUNCE_MS = 250;

function optional(value: number | null, format: (value: number) => string): string {
  return value === null ? copy.unknown : format(value);
}

function RecipeRow({ recipe }: { recipe: RecipeFeatures }) {
  return (
    <TableRow>
      <TableCell className="tabular-nums">{recipe.id}</TableCell>
      <TableCell className="min-w-48">
        <div className="flex flex-col items-start gap-1">
          <Link href={`/recipes/${recipe.id}`} className="underline-offset-4 hover:underline">
            {recipe.name}
          </Link>
          {recipe.inPreview ? <Badge variant="secondary">{copy.inPreview}</Badge> : null}
        </div>
      </TableCell>
      <TableCell>{recipe.category}</TableCell>
      <TableCell className="text-right tabular-nums">{formatInteger(recipe.kcal)}</TableCell>
      <TableCell className="text-right tabular-nums">{formatDecimal(recipe.protein)}</TableCell>
      <TableCell className="text-right tabular-nums">{formatDecimal(recipe.carbohydrates)}</TableCell>
      <TableCell className="text-right tabular-nums">{formatDecimal(recipe.fat)}</TableCell>
      <TableCell className="whitespace-nowrap">{optional(recipe.durationMinutes, formatMinutes)}</TableCell>
      <TableCell className="text-right tabular-nums">{optional(recipe.avgRating, formatDecimal)}</TableCell>
      <TableCell className="min-w-64 whitespace-normal text-helper">{recipe.ingredients.join(", ")}</TableCell>
    </TableRow>
  );
}

function RecipeTable({ recipes }: { recipes: RecipeFeatures[] }) {
  const columns = copy.columns;
  return (
    <Table>
      <TableCaption className="sr-only">{ADMIN_COPY.tabs.recipes}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{columns.id}</TableHead>
          <TableHead>{columns.name}</TableHead>
          <TableHead>{columns.category}</TableHead>
          <TableHead className="text-right">{columns.kcal}</TableHead>
          <TableHead className="text-right">{columns.protein}</TableHead>
          <TableHead className="text-right">{columns.carbohydrates}</TableHead>
          <TableHead className="text-right">{columns.fat}</TableHead>
          <TableHead>{columns.duration}</TableHead>
          <TableHead className="text-right">{columns.rating}</TableHead>
          <TableHead>{columns.ingredients}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {recipes.map((recipe) => (
          <RecipeRow key={recipe.id} recipe={recipe} />
        ))}
      </TableBody>
    </Table>
  );
}

export function RecipeFeaturesPanel() {
  const searchId = useId();
  const switchId = useId();
  const [search, setSearch] = useState("");
  const [previewOnly, setPreviewOnly] = useState(false);
  const [offset, setOffset] = useState(0);
  const debouncedSearch = useDebouncedValue(search.trim(), SEARCH_DEBOUNCE_MS);
  const query = useAdminRecipeFeatures({ q: debouncedSearch, previewOnly, offset });

  function changeSearch(next: string) {
    setSearch(next);
    setOffset(0);
  }

  function changePreviewOnly(next: boolean) {
    setPreviewOnly(next);
    setOffset(0);
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-muted-foreground">{copy.intro}</p>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-2 sm:w-72">
          <Label htmlFor={searchId}>{copy.searchLabel}</Label>
          <Input
            id={searchId}
            type="search"
            value={search}
            maxLength={80}
            onChange={(event) => changeSearch(event.target.value)}
          />
        </div>
        <div className="flex items-center gap-3 sm:pb-2">
          <Switch id={switchId} checked={previewOnly} onCheckedChange={changePreviewOnly} />
          <Label htmlFor={switchId}>{copy.previewOnly}</Label>
        </div>
      </div>
      <QueryView query={query}>
        {(page) =>
          page.total === 0 ? (
            <p className="text-body text-muted-foreground">{copy.empty}</p>
          ) : (
            <>
              <RecipeTable recipes={page.recipes} />
              <Pager offset={offset} pageSize={ADMIN_PAGE_SIZE} total={page.total} onChange={setOffset} />
            </>
          )
        }
      </QueryView>
    </div>
  );
}
