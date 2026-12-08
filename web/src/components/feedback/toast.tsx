"use client";

import { X } from "lucide-react";
import { useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { UI_COPY } from "@/content/ui";

interface ToastMessage {
  id: number;
  text: string;
}

const TOAST_DURATION_MS = 6000;
const NO_TOASTS: ToastMessage[] = [];

let toasts: ToastMessage[] = NO_TOASTS;
let nextId = 1;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function dismissToast(id: number): void {
  toasts = toasts.filter((toast) => toast.id !== id);
  emit();
}

export function showToast(text: string): void {
  const id = nextId;
  nextId += 1;
  toasts = [...toasts.filter((toast) => toast.text !== text), { id, text }];
  emit();
  setTimeout(() => dismissToast(id), TOAST_DURATION_MS);
}

export function Toaster() {
  const current = useSyncExternalStore(
    subscribe,
    () => toasts,
    () => NO_TOASTS,
  );
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:items-end"
    >
      {current.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-lg border bg-popover py-2 pr-2 pl-4 text-body text-popover-foreground shadow-lg"
        >
          <p className="flex-1 text-pretty">{toast.text}</p>
          <Button variant="ghost" size="icon" aria-label={UI_COPY.dismissToast} onClick={() => dismissToast(toast.id)}>
            <X aria-hidden />
          </Button>
        </div>
      ))}
    </div>
  );
}
