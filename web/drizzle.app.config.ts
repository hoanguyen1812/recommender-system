import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/lib/server/data/app-schema.ts",
  out: "./drizzle/app",
});
