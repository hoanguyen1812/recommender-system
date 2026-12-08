"use client";

import { ChevronsUpDown, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { RECIPE_SEARCH_MIN_LENGTH, useRecipeSearch } from "@/lib/api/queries";
import { fillTemplate } from "@/content/copy";
import { UI_COPY } from "@/content/ui";

const SEARCH_DEBOUNCE_MS = 200;

export interface PickedRecipe {
  id: number;
  name: string;
}

interface RecipePickerProps {
  label: string;
  value: PickedRecipe | null;
  onChange: (next: PickedRecipe | null) => void;
}

function emptyMessage(term: string, isFetching: boolean): string {
  if (term.trim().length < RECIPE_SEARCH_MIN_LENGTH) {
    return UI_COPY.recipePicker.tooShort;
  }
  return isFetching ? UI_COPY.recipePicker.searching : UI_COPY.recipePicker.noneFound;
}

export function RecipePicker({ label, value, onChange }: RecipePickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const { data, isFetching } = useRecipeSearch(open ? term : "");
  const results = term.trim().length >= RECIPE_SEARCH_MIN_LENGTH ? (data?.items ?? []) : [];

  function pick(recipe: PickedRecipe) {
    onChange(recipe);
    setOpen(false);
    setSearch("");
  }

  return (
    <div className="flex items-center gap-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-label={label}
            className="min-w-0 flex-1 justify-between font-normal"
          >
            <span className={value ? "truncate" : "truncate text-muted-foreground"}>
              {value ? value.name : UI_COPY.recipePicker.placeholder}
            </span>
            <ChevronsUpDown className="opacity-50" aria-hidden />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-(--radix-popover-trigger-width) min-w-64 p-0" align="start">
          <Command shouldFilter={false} label={label}>
            <CommandInput
              value={search}
              onValueChange={setSearch}
              placeholder={UI_COPY.recipePicker.inputPlaceholder}
            />
            <CommandList>
              <CommandEmpty>{emptyMessage(term, isFetching)}</CommandEmpty>
              {results.map((recipe) => (
                <CommandItem
                  key={recipe.id}
                  value={String(recipe.id)}
                  onSelect={() => pick({ id: recipe.id, name: recipe.name })}
                >
                  <span className="truncate">{recipe.name}</span>
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {value ? (
        <Button
          variant="ghost"
          size="icon"
          aria-label={fillTemplate(UI_COPY.recipePicker.clear, { label: label.toLowerCase() })}
          onClick={() => onChange(null)}
        >
          <X aria-hidden />
        </Button>
      ) : null}
    </div>
  );
}
