import { existsSync } from "node:fs";

import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import { datasetDatabasePath } from "./paths";
import * as schema from "./schema";

export type DatasetDatabase = BetterSQLite3Database<typeof schema>;

export type DatasetStatus = "ready" | "missing_file" | "not_imported";

export interface DatasetConnection {
  status: DatasetStatus;
  database: DatasetDatabase | null;
}

const IMPORT_RUNS_TABLE = "dataset_import_runs";
const BUSY_TIMEOUT_MS = 5000;

// Next.js dev reloads modules on every edit; keeping one handle on globalThis avoids leaking open files.
const connectionCache = globalThis as typeof globalThis & { datasetConnection?: DatasetConnection };

function hasFinishedImport(sqlite: Database.Database): boolean {
  const table = sqlite.prepare("select 1 from sqlite_master where type = 'table' and name = ?").get(IMPORT_RUNS_TABLE);
  if (!table) {
    return false;
  }
  return sqlite.prepare(`select 1 from ${IMPORT_RUNS_TABLE} limit 1`).get() !== undefined;
}

function openDatasetConnection(): DatasetConnection {
  const file = datasetDatabasePath();
  if (!existsSync(file)) {
    return { status: "missing_file", database: null };
  }
  const sqlite = new Database(file, { readonly: true, fileMustExist: true });
  sqlite.pragma(`busy_timeout = ${BUSY_TIMEOUT_MS}`);
  sqlite.pragma("foreign_keys = ON");
  if (!hasFinishedImport(sqlite)) {
    sqlite.close();
    return { status: "not_imported", database: null };
  }
  return { status: "ready", database: drizzle(sqlite, { schema }) };
}

export function datasetConnection(): DatasetConnection {
  connectionCache.datasetConnection ??= openDatasetConnection();
  return connectionCache.datasetConnection;
}
