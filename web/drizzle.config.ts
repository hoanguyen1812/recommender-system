import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/lib/server/data/schema.ts",
  out: "./drizzle/dataset",
});
