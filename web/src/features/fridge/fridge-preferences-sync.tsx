"use client";

import { useEffect, useState } from "react";

import { userDataApi } from "@/lib/user-data/queries";
import { useSavingRole } from "@/lib/user-data/role-store";
import type { SavingRole } from "@/lib/user-data/schemas";

import { useFridgeSettings } from "./fridge-store";

const SAVE_DELAY_MS = 1000;

interface SyncedSnapshot {
  role: SavingRole;
  json: string;
}

export function FridgePreferencesSync() {
  const role = useSavingRole();
  const [settings] = useFridgeSettings();
  const [synced, setSynced] = useState<SyncedSnapshot | null>(null);

  useEffect(() => {
    if (role === null) {
      return;
    }
    let cancelled = false;
    userDataApi()
      .getFridgePreference(role)
      .then((saved) => {
        if (!cancelled) {
          setSynced({ role, json: JSON.stringify(saved) });
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [role]);

  useEffect(() => {
    if (role === null || synced?.role !== role) {
      return;
    }
    const json = JSON.stringify(settings);
    if (json === synced.json) {
      return;
    }
    const timer = window.setTimeout(() => {
      userDataApi()
        .saveFridgePreference(role, settings)
        .then(() => setSynced({ role, json }))
        .catch(() => undefined);
    }, SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [role, settings, synced]);

  return null;
}
