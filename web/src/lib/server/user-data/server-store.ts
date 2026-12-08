import { appDatabase } from "@/lib/server/data/app-db";

import { SqliteUserDataStore } from "./sqlite-store";

const storeCache = globalThis as typeof globalThis & { serverUserDataStore?: SqliteUserDataStore };

export function serverUserDataStore(): SqliteUserDataStore {
  storeCache.serverUserDataStore ??= new SqliteUserDataStore(appDatabase());
  return storeCache.serverUserDataStore;
}

export function replaceServerUserDataStore(store: SqliteUserDataStore | undefined): void {
  storeCache.serverUserDataStore = store;
}
