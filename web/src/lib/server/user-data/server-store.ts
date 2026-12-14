import { type AppDatabase, appDatabase } from "@/lib/server/data/app-db";

import { SqliteUserDataStore } from "./sqlite-store";

const storeCache = globalThis as typeof globalThis & { serverUserDataStore?: SqliteUserDataStore };

export function datasetRecipeChecker(database: AppDatabase): (recipeId: number) => boolean {
  const sqlite = database.$client;
  return (recipeId) => {
    const datasetTable = sqlite
      .prepare("select 1 from sqlite_master where type = 'table' and name = 'dataset_recipes'")
      .get();
    // Before the first import there is nothing to check against, and the recipe pages answer 503 anyway.
    if (!datasetTable) {
      return true;
    }
    return sqlite.prepare("select 1 from dataset_recipes where id = ?").get(recipeId) !== undefined;
  };
}

export function serverUserDataStore(): SqliteUserDataStore {
  if (!storeCache.serverUserDataStore) {
    const database = appDatabase();
    storeCache.serverUserDataStore = new SqliteUserDataStore(database, {
      recipeExists: datasetRecipeChecker(database),
    });
  }
  return storeCache.serverUserDataStore;
}

export function replaceServerUserDataStore(store: SqliteUserDataStore | undefined): void {
  storeCache.serverUserDataStore = store;
}
