"use client";

import { Star } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { fillTemplate } from "@/content/copy";
import { friendlyErrorMessage } from "@/content/errors";
import { RATINGS_COPY } from "@/content/ratings";
import { switchRole } from "@/features/roles/role-switcher";
import { useRatings, useRateRecipe, useRemoveRating } from "@/lib/user-data/queries";
import { useRole } from "@/lib/user-data/role-store";
import { MAX_STARS } from "@/lib/user-data/schemas";
import { cn } from "@/lib/utils";

const copy = RATINGS_COPY;

export const KEYBOARD_SAVE_DELAY_MS = 600;

const STAR_VALUES = Array.from({ length: MAX_STARS }, (_, index) => index + 1);

type RatingStatus =
  { kind: "idle" } | { kind: "saved"; stars: number } | { kind: "cleared" } | { kind: "failed"; message: string };

function starLabel(stars: number): string {
  if (stars === 1) {
    return copy.oneStar;
  }
  return fillTemplate(copy.manyStars, { stars: String(stars) });
}

function statusMessage(status: RatingStatus): string {
  switch (status.kind) {
    case "saved":
      return fillTemplate(copy.saved, { stars: String(status.stars) });
    case "cleared":
      return copy.cleared;
    case "failed":
      return status.message;
    default:
      return "";
  }
}

interface RecipeRatingProps {
  recipeId: number;
  recipeName: string;
}

function GuestRating() {
  const titleId = useId();
  return (
    <div role="group" aria-labelledby={titleId} className="flex flex-col gap-2 rounded-lg border bg-card p-3">
      <p id={titleId} className="font-medium text-foreground">
        {copy.title}
      </p>
      <p className="text-muted-foreground">{copy.guest.body}</p>
      <Button className="self-start" onClick={() => switchRole("user")}>
        {copy.guest.action}
      </Button>
    </div>
  );
}

interface StarChoiceProps {
  value: number;
  groupName: string;
  checked: boolean;
  filled: boolean;
  inputRef?: React.Ref<HTMLInputElement>;
  onPointerChoice: () => void;
  onHover: (stars: number) => void;
  onChoose: (stars: number) => void;
}

function StarChoice({
  value,
  groupName,
  checked,
  filled,
  inputRef,
  onPointerChoice,
  onHover,
  onChoose,
}: StarChoiceProps) {
  return (
    <label
      className="inline-flex size-11 cursor-pointer items-center justify-center rounded-md hover:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring/50 has-disabled:cursor-not-allowed has-disabled:opacity-60"
      onPointerDown={onPointerChoice}
      onMouseEnter={() => onHover(value)}
    >
      <input
        ref={inputRef}
        type="radio"
        name={groupName}
        value={value}
        checked={checked}
        onChange={() => onChoose(value)}
        className="sr-only"
      />
      <Star
        aria-hidden
        className={cn("size-7", filled ? "fill-warning text-warning" : "fill-transparent text-muted-foreground")}
      />
      <span className="sr-only">{starLabel(value)}</span>
    </label>
  );
}

function useChosenStars(recipeId: number) {
  const ratings = useRatings();
  const rate = useRateRecipe();
  const remove = useRemoveRating();
  const savedStars = ratings.data?.find((rating) => rating.recipeId === recipeId)?.stars ?? null;

  function optimisticStars(): number | null {
    if (remove.isPending) {
      return null;
    }
    if (rate.isPending && rate.variables.recipeId === recipeId) {
      return rate.variables.stars;
    }
    return savedStars;
  }

  return { ratings, rate, remove, savedStars, optimisticStars: optimisticStars() };
}

function SavingRoleRating({ recipeId, recipeName }: RecipeRatingProps) {
  const groupName = useId();
  const helperId = useId();
  const { ratings, rate, remove, savedStars, optimisticStars } = useChosenStars(recipeId);
  const [pendingStars, setPendingStars] = useState<number | null>(null);
  const [hoverStars, setHoverStars] = useState<number | null>(null);
  const [status, setStatus] = useState<RatingStatus>({ kind: "idle" });
  const changedByPointer = useRef(false);
  const pendingRef = useRef<number | null>(null);
  const keyboardTimer = useRef<number | undefined>(undefined);
  const firstStar = useRef<HTMLInputElement>(null);
  const { mutate: mutateRating } = rate;

  useEffect(() => {
    return () => {
      window.clearTimeout(keyboardTimer.current);
      const stars = pendingRef.current;
      if (stars !== null) {
        pendingRef.current = null;
        mutateRating({ recipeId, recipeName, stars });
      }
    };
  }, [mutateRating, recipeId, recipeName]);

  const chosenStars = pendingStars ?? optimisticStars;
  const shownStars = hoverStars ?? chosenStars;

  function rememberPending(stars: number | null) {
    pendingRef.current = stars;
    setPendingStars(stars);
  }

  function cancelKeyboardSave() {
    window.clearTimeout(keyboardTimer.current);
    rememberPending(null);
  }

  function save(stars: number) {
    rememberPending(null);
    rate.mutate(
      { recipeId, recipeName, stars },
      {
        onSuccess: () => setStatus({ kind: "saved", stars }),
        onError: (error) => setStatus({ kind: "failed", message: friendlyErrorMessage(error) }),
      },
    );
  }

  function choose(stars: number) {
    window.clearTimeout(keyboardTimer.current);
    if (changedByPointer.current) {
      changedByPointer.current = false;
      save(stars);
      return;
    }
    rememberPending(stars);
    keyboardTimer.current = window.setTimeout(() => save(stars), KEYBOARD_SAVE_DELAY_MS);
  }

  function clear() {
    cancelKeyboardSave();
    firstStar.current?.focus();
    if (savedStars === null && !rate.isPending) {
      return;
    }
    remove.mutate(recipeId, {
      onSuccess: () => setStatus({ kind: "cleared" }),
      onError: (error) => setStatus({ kind: "failed", message: friendlyErrorMessage(error) }),
    });
  }

  const loadError = status.kind === "idle" && ratings.error ? friendlyErrorMessage(ratings.error) : "";
  const message = statusMessage(status) || loadError;
  const failed = status.kind === "failed" || loadError !== "";

  return (
    <div className="flex flex-col gap-1 rounded-lg border bg-card p-3">
      <fieldset disabled={ratings.isPending} aria-busy={ratings.isPending} aria-describedby={helperId}>
        <legend className="mb-1 font-medium text-foreground">{copy.title}</legend>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <div className="flex items-center" onMouseLeave={() => setHoverStars(null)}>
            {STAR_VALUES.map((value) => (
              <StarChoice
                key={value}
                value={value}
                groupName={groupName}
                checked={chosenStars === value}
                filled={shownStars !== null && value <= shownStars}
                inputRef={value === 1 ? firstStar : undefined}
                onPointerChoice={() => {
                  changedByPointer.current = true;
                }}
                onHover={setHoverStars}
                onChoose={choose}
              />
            ))}
          </div>
          {chosenStars !== null ? (
            <Button variant="outline" className="min-h-11" onClick={clear}>
              {copy.clear}
            </Button>
          ) : null}
        </div>
      </fieldset>
      <p aria-live="polite" className={cn("text-helper", failed ? "text-destructive" : "text-muted-foreground")}>
        {message}
      </p>
      <p id={helperId} className="text-helper text-pretty text-muted-foreground">
        {copy.helper}
      </p>
    </div>
  );
}

export function RecipeRating({ recipeId, recipeName }: RecipeRatingProps) {
  const role = useRole();
  if (role === "guest") {
    return <GuestRating />;
  }
  return <SavingRoleRating key={`${role}:${recipeId}`} recipeId={recipeId} recipeName={recipeName} />;
}
