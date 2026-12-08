"use client";

import { Command as CommandPrimitive } from "cmdk";
import { Plus, X } from "lucide-react";
import { type ClipboardEvent, type KeyboardEvent, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Command, CommandGroup, CommandItem, CommandList, CommandShortcut } from "@/components/ui/command";
import { fillTemplate } from "@/content/copy";
import { PICKER_COPY } from "@/content/forms";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { looksLikeList, splitIngredientList } from "@/lib/ingredients/normalise";
import { cn } from "@/lib/utils";
import { useIngredientSuggestions } from "@/lib/api/queries";
import { formatInteger } from "@/lib/format";

const SUGGESTION_DEBOUNCE_MS = 150;

interface IngredientPickerProps {
  label: string;
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  maxItems?: number;
  inputId?: string;
  onAddTerms?: (terms: string[]) => void;
}

export function normaliseIngredient(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

export function IngredientPicker({
  label,
  value,
  onChange,
  placeholder,
  maxItems = 30,
  inputId,
  onAddTerms,
}: IngredientPickerProps) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [highlighted, setHighlighted] = useState("");
  const debouncedQuery = useDebouncedValue(query, SUGGESTION_DEBOUNCE_MS);
  const { data: suggestions = [] } = useIngredientSuggestions(debouncedQuery);
  const typed = normaliseIngredient(query);
  const full = value.length >= maxItems;
  const options = suggestions.filter((suggestion) => !value.includes(suggestion.name));
  const offerTyped = typed.length > 0 && !value.includes(typed) && !options.some((option) => option.name === typed);
  const showList = focused && typed.length > 0;
  const typedItemValue = `add-${typed}`;
  const typedRowHighlighted = offerTyped && highlighted === typedItemValue;
  const hasHighlight = typedRowHighlighted || options.some((option) => option.name === highlighted);

  function add(ingredient: string) {
    const name = normaliseIngredient(ingredient);
    if (name.length > 0 && !value.includes(name) && !full) {
      onChange([...value, name]);
    }
    setQuery("");
  }

  function addTyped(terms: string[]) {
    const fresh = terms.map(normaliseIngredient).filter((term) => term.length > 0 && !value.includes(term));
    setQuery("");
    if (fresh.length === 0 || full) {
      return;
    }
    if (onAddTerms) {
      onAddTerms(fresh);
      return;
    }
    onChange([...value, ...fresh].slice(0, maxItems));
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text");
    if (looksLikeList(text)) {
      event.preventDefault();
      addTyped(splitIngredientList(text));
    }
  }

  function remove(ingredient: string) {
    onChange(value.filter((item) => item !== ingredient));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && query.length === 0 && value.length > 0) {
      remove(value[value.length - 1]);
    }
    if (event.key === "Enter" && !hasHighlight && typed.length > 0) {
      event.preventDefault();
      addTyped([typed]);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <span aria-hidden className="text-control font-medium">
        {label}
      </span>
      <Command
        shouldFilter={false}
        label={label}
        value={highlighted}
        onValueChange={setHighlighted}
        className="relative overflow-visible bg-transparent p-0"
      >
        <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border bg-background px-2 py-1.5 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30">
          {value.map((ingredient) => (
            <Badge key={ingredient} variant="secondary" className="gap-1 pr-1">
              {ingredient}
              <button
                type="button"
                onClick={() => remove(ingredient)}
                className="rounded-full p-0.5 hover:bg-foreground/10"
                aria-label={fillTemplate(PICKER_COPY.remove, { name: ingredient })}
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </Badge>
          ))}
          {full ? null : (
            <CommandPrimitive.Input
              value={query}
              onValueChange={setQuery}
              id={inputId}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder={placeholder}
              className="min-w-28 flex-1 bg-transparent text-control outline-none placeholder:text-muted-foreground"
            />
          )}
        </div>
        <CommandList
          className={cn(
            "absolute top-full z-20 mt-1 w-full rounded-lg border bg-popover p-1 shadow-md",
            !showList && "hidden",
          )}
        >
          <CommandGroup>
            {options.map((option) => (
              <CommandItem
                key={option.name}
                value={option.name}
                onMouseDown={(event) => event.preventDefault()}
                onSelect={() => add(option.name)}
              >
                {option.alias
                  ? fillTemplate(PICKER_COPY.withAlias, { name: option.name, alias: option.alias })
                  : option.name}
                <CommandShortcut className="tracking-normal tabular-nums">
                  {fillTemplate(PICKER_COPY.recipeCount, { count: formatInteger(option.recipeCount) })}
                </CommandShortcut>
              </CommandItem>
            ))}
            {offerTyped ? (
              <CommandItem
                value={typedItemValue}
                onMouseDown={(event) => event.preventDefault()}
                onSelect={() => addTyped([typed])}
              >
                <Plus aria-hidden />
                {fillTemplate(PICKER_COPY.add, { name: typed })}
              </CommandItem>
            ) : null}
          </CommandGroup>
        </CommandList>
      </Command>
    </div>
  );
}
