import path from "node:path";

const DEFAULT_DATABASE_PATH = path.join("..", "data", "app.db");

export function datasetDatabasePath(): string {
  return path.resolve(process.cwd(), process.env.RECSYS_DB_PATH ?? DEFAULT_DATABASE_PATH);
}
