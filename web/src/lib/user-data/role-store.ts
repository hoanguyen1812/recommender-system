import { useSyncExternalStore } from "react";

import { type Role, roleSchema, type SavingRole } from "./schemas";

export const ROLE_STORAGE_KEY = "recipe-recommender:role:v1";
const DEFAULT_ROLE: Role = "guest";

const listeners = new Set<() => void>();

function readRole(): Role {
  try {
    const parsed = roleSchema.safeParse(window.localStorage.getItem(ROLE_STORAGE_KEY));
    return parsed.success ? parsed.data : DEFAULT_ROLE;
  } catch {
    return DEFAULT_ROLE;
  }
}

function serverRole(): Role {
  return DEFAULT_ROLE;
}

function notifyListeners(): void {
  listeners.forEach((listener) => listener());
}

export function setRole(role: Role): void {
  try {
    window.localStorage.setItem(ROLE_STORAGE_KEY, role);
  } catch {
    return;
  }
  notifyListeners();
}

function handleStorageEvent(event: StorageEvent): void {
  if (event.key === ROLE_STORAGE_KEY) {
    notifyListeners();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    window.addEventListener("storage", handleStorageEvent);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", handleStorageEvent);
    }
  };
}

export function useRole(): Role {
  return useSyncExternalStore(subscribe, readRole, serverRole);
}

export function savingRoleOf(role: Role): SavingRole | null {
  return role === "guest" ? null : role;
}

export function useSavingRole(): SavingRole | null {
  return savingRoleOf(useRole());
}
