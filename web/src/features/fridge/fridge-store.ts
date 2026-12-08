import { useSyncExternalStore } from "react";

import { DEFAULT_FRIDGE_SETTINGS, type FridgeSettings, fridgeSettingsSchema } from "./fridge-settings";

const STORAGE_KEY = "recipe-recommender:fridge:v1";

let cachedSettings: FridgeSettings | null = null;
const listeners = new Set<() => void>();

function readStoredSettings(): FridgeSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      return DEFAULT_FRIDGE_SETTINGS;
    }
    const parsed = fridgeSettingsSchema.safeParse({ ...DEFAULT_FRIDGE_SETTINGS, ...JSON.parse(raw) });
    return parsed.success ? parsed.data : DEFAULT_FRIDGE_SETTINGS;
  } catch {
    return DEFAULT_FRIDGE_SETTINGS;
  }
}

function writeStoredSettings(settings: FridgeSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    return;
  }
}

function notifyListeners(): void {
  listeners.forEach((listener) => listener());
}

export function getFridgeSettings(): FridgeSettings {
  if (cachedSettings === null) {
    cachedSettings = readStoredSettings();
  }
  return cachedSettings;
}

function getServerSettings(): FridgeSettings {
  return DEFAULT_FRIDGE_SETTINGS;
}

export function setFridgeSettings(next: FridgeSettings): void {
  cachedSettings = next;
  writeStoredSettings(next);
  notifyListeners();
}

export function updateFridgeSettings(update: (current: FridgeSettings) => FridgeSettings): void {
  setFridgeSettings(update(getFridgeSettings()));
}

function handleStorageEvent(event: StorageEvent): void {
  if (event.key === STORAGE_KEY) {
    cachedSettings = null;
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

export function useFridgeSettings(): [FridgeSettings, (next: FridgeSettings) => void] {
  const settings = useSyncExternalStore(subscribe, getFridgeSettings, getServerSettings);
  return [settings, setFridgeSettings];
}
