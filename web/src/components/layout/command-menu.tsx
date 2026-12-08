"use client";

import { Laptop, Moon, Search, Sun, UtensilsCrossed } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { RECIPE_SEARCH_MIN_LENGTH, useRecipeSearch } from "@/lib/api/queries";
import { SITE_COPY } from "@/content/copy";
import { navigationItemsFor } from "@/lib/navigation";
import { matchesSearch } from "@/lib/search";
import { UI_COPY } from "@/content/ui";
import { useRole } from "@/lib/user-data/role-store";

const SEARCH_DEBOUNCE_MS = 200;

const THEME_OPTIONS = [
  { value: "light", label: UI_COPY.commandMenu.light, icon: Sun },
  { value: "dark", label: UI_COPY.commandMenu.dark, icon: Moon },
  { value: "system", label: UI_COPY.commandMenu.system, icon: Laptop },
] as const;

function isPaletteShortcut(event: KeyboardEvent): boolean {
  return event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey);
}

function RecipeResults({ search, onSelect }: { search: string; onSelect: (href: string) => void }) {
  const { data, isFetching, isError } = useRecipeSearch(search);
  if (search.trim().length < RECIPE_SEARCH_MIN_LENGTH) {
    return null;
  }
  return (
    <CommandGroup heading={UI_COPY.commandMenu.recipes}>
      {isFetching && !data ? <CommandItem disabled>{SITE_COPY.searching}</CommandItem> : null}
      {isError ? <CommandItem disabled>{SITE_COPY.searchUnavailable}</CommandItem> : null}
      {data?.items.map((recipe) => (
        <CommandItem key={recipe.id} value={`recipe-${recipe.id}`} onSelect={() => onSelect(`/recipes/${recipe.id}`)}>
          <UtensilsCrossed aria-hidden />
          <span className="truncate">{recipe.name}</span>
          <CommandShortcut className="shrink-0 tracking-normal">{recipe.category}</CommandShortcut>
        </CommandItem>
      ))}
    </CommandGroup>
  );
}

function PageResults({ search, onSelect }: { search: string; onSelect: (href: string) => void }) {
  const pages = navigationItemsFor(useRole()).filter((item) =>
    matchesSearch(`${item.label} ${item.description}`, search),
  );
  if (pages.length === 0) {
    return null;
  }
  return (
    <CommandGroup heading={UI_COPY.commandMenu.pages}>
      {pages.map((item) => (
        <CommandItem key={item.href} value={`page-${item.href}`} onSelect={() => onSelect(item.href)}>
          <item.icon aria-hidden />
          {item.label}
          <CommandShortcut className="truncate tracking-normal">{item.description}</CommandShortcut>
        </CommandItem>
      ))}
    </CommandGroup>
  );
}

function ThemeResults({ search, onSelect }: { search: string; onSelect: (theme: string) => void }) {
  const themes = THEME_OPTIONS.filter((option) => matchesSearch(option.label, search));
  if (themes.length === 0) {
    return null;
  }
  return (
    <>
      <CommandSeparator />
      <CommandGroup heading={UI_COPY.commandMenu.theme}>
        {themes.map((option) => (
          <CommandItem key={option.value} value={`theme-${option.value}`} onSelect={() => onSelect(option.value)}>
            <option.icon aria-hidden />
            {option.label}
          </CommandItem>
        ))}
      </CommandGroup>
    </>
  );
}

export function CommandMenu() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const router = useRouter();
  const { setTheme } = useTheme();

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (isPaletteShortcut(event)) {
        event.preventDefault();
        setOpen((current) => !current);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) {
      setSearch("");
    }
  }

  function navigateTo(href: string) {
    changeOpen(false);
    router.push(href);
  }

  function applyTheme(theme: string) {
    changeOpen(false);
    setTheme(theme);
  }

  return (
    <>
      <Button
        variant="outline"
        className="w-full justify-start gap-2 font-normal text-muted-foreground sm:w-72"
        onClick={() => setOpen(true)}
      >
        <Search className="size-4.5" aria-hidden />
        <span className="flex-1 truncate text-left">{SITE_COPY.searchButton}</span>
        <KbdGroup className="hidden sm:inline-flex">
          <Kbd>Ctrl</Kbd>
          <Kbd>K</Kbd>
        </KbdGroup>
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={changeOpen}
        title={SITE_COPY.searchTitle}
        description={SITE_COPY.searchDescription}
      >
        <Command shouldFilter={false} label={SITE_COPY.searchLabel}>
          <CommandInput placeholder={SITE_COPY.searchPlaceholder} value={search} onValueChange={setSearch} />
          <CommandList>
            <CommandEmpty>{SITE_COPY.searchEmpty}</CommandEmpty>
            {open ? <RecipeResults search={debouncedSearch} onSelect={navigateTo} /> : null}
            <PageResults search={search} onSelect={navigateTo} />
            <ThemeResults search={search} onSelect={applyTheme} />
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
