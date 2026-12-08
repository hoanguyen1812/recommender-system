"use client";

import { Bookmark } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ROLE_COPY } from "@/content/roles";

import { switchRole } from "./role-switcher";

export const SAVE_PROMPT_DISMISSED_KEY = "recipe-recommender:save-prompt-dismissed:v1";

export function isSavePromptDismissed(): boolean {
  try {
    return window.localStorage.getItem(SAVE_PROMPT_DISMISSED_KEY) === "true";
  } catch {
    return false;
  }
}

function rememberDismissal(): void {
  try {
    window.localStorage.setItem(SAVE_PROMPT_DISMISSED_KEY, "true");
  } catch {
    return;
  }
}

interface GuestSavePromptProps {
  title?: string;
  onClose: () => void;
}

export function GuestSavePrompt({ title = ROLE_COPY.prompt.title, onClose }: GuestSavePromptProps) {
  const copy = ROLE_COPY.prompt;
  return (
    <Card role="region" aria-label={title} className="border-primary/40 bg-primary/5">
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Bookmark className="size-5 shrink-0 text-primary" aria-hidden />
        <div className="flex flex-1 flex-col gap-0.5">
          <p className="font-medium">{title}</p>
          <p className="text-body text-pretty text-muted-foreground">{copy.body}</p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => {
              switchRole("user");
              onClose();
            }}
          >
            {copy.action}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              rememberDismissal();
              onClose();
            }}
          >
            {copy.dismiss}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
