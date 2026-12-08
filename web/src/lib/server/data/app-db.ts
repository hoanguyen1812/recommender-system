import { mkdirSync } from "node:fs";
import path from "node:path";

import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import * as appSchema from "./app-schema";
import { appUsers } from "./app-schema";
import { seedKnowledgeBase } from "./knowledge-base";
import { datasetDatabasePath } from "./paths";

export type AppDatabase = BetterSQLite3Database<typeof appSchema> & { $client: Database.Database };

export const IN_MEMORY_DATABASE = ":memory:";
const BUSY_TIMEOUT_MS = 5000;

const DEMO_USERS = [
  { id: "admin", role: "admin", displayName: "Admin" },
  { id: "user", role: "user", displayName: "User" },
] as const;

export function appMigrationsFolder(): string {
  return path.resolve(process.cwd(), "drizzle", "app");
}

function seedDemoUsers(database: AppDatabase, now: string): void {
  database
    .insert(appUsers)
    .values(DEMO_USERS.map((user) => ({ ...user, createdAt: now })))
    .onConflictDoNothing()
    .run();
}

export function openAppDatabase(file: string): AppDatabase {
  if (file !== IN_MEMORY_DATABASE) {
    mkdirSync(path.dirname(file), { recursive: true });
  }
  const sqlite = new Database(file);
  sqlite.pragma(`busy_timeout = ${BUSY_TIMEOUT_MS}`);
  sqlite.pragma("foreign_keys = ON");
  const database = drizzle(sqlite, { schema: appSchema });
  migrate(database, { migrationsFolder: appMigrationsFolder() });
  seedDemoUsers(database, new Date().toISOString());
  seedKnowledgeBase(database);
  return database;
}

// Next.js dev reloads modules on every edit; keeping one handle on globalThis avoids leaking open files.
const connectionCache = globalThis as typeof globalThis & { appDatabase?: AppDatabase };

export function appDatabase(): AppDatabase {
  connectionCache.appDatabase ??= openAppDatabase(datasetDatabasePath());
  return connectionCache.appDatabase;
}
