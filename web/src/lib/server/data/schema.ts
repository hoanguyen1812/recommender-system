import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const DATASET_TABLE_PREFIX = "dataset_";

export const datasetRecipes = sqliteTable(
  "dataset_recipes",
  {
    id: integer("id").primaryKey(),
    url: text("url").notNull().unique(),
    name: text("name").notNull(),
    nameRaw: text("name_raw").notNull(),
    nameLower: text("name_lower").notNull(),
    nameSortRank: integer("name_sort_rank").notNull(),
    description: text("description").notNull(),
    descriptionRaw: text("description_raw").notNull(),
    directionsRaw: text("directions_raw").notNull(),
    ingredientsListRaw: text("ingredients_list_raw").notNull(),
    category: text("category").notNull(),
    sourceCategory: text("source_category").notNull(),
    authorUrl: text("author_url"),
    kcal: real("kcal").notNull(),
    protein: real("protein").notNull(),
    carbohydrates: real("carbohydrates").notNull(),
    fat: real("fat").notNull(),
    durationMinutes: real("duration_minutes"),
    durationMinutesRaw: real("duration_minutes_raw"),
    preparationSteps: integer("preparation_steps").notNull(),
    servings: integer("servings").notNull(),
    ingredientCount: integer("ingredient_count").notNull(),
    ingredientCountRaw: integer("ingredient_count_raw").notNull(),
    avgRating: real("avg_rating"),
  },
  (table) => [
    index("dataset_recipes_category_rating").on(table.category, table.avgRating, table.id),
    index("dataset_recipes_rating").on(table.avgRating, table.id),
    index("dataset_recipes_duration").on(table.durationMinutes, table.id),
    uniqueIndex("dataset_recipes_name_sort_rank").on(table.nameSortRank),
    check("dataset_recipes_rating_range", sql`${table.avgRating} is null or ${table.avgRating} between 1 and 5`),
  ],
);

export const datasetIngredients = sqliteTable("dataset_ingredients", {
  id: integer("id").primaryKey(),
  name: text("name").notNull().unique(),
});

export const datasetRecipeIngredients = sqliteTable(
  "dataset_recipe_ingredients",
  {
    recipeId: integer("recipe_id")
      .notNull()
      .references(() => datasetRecipes.id),
    position: integer("position").notNull(),
    ingredientId: integer("ingredient_id")
      .notNull()
      .references(() => datasetIngredients.id),
    rawName: text("raw_name").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.recipeId, table.position] }),
    uniqueIndex("dataset_recipe_ingredients_recipe_ingredient").on(table.recipeId, table.ingredientId),
    index("dataset_recipe_ingredients_ingredient").on(table.ingredientId),
  ],
);

export const datasetRecipeDirections = sqliteTable(
  "dataset_recipe_directions",
  {
    recipeId: integer("recipe_id")
      .notNull()
      .references(() => datasetRecipes.id),
    stepNumber: integer("step_number").notNull(),
    text: text("text").notNull(),
  },
  (table) => [primaryKey({ columns: [table.recipeId, table.stepNumber] })],
);

export const datasetPreviewSample = sqliteTable("dataset_preview_sample", {
  recipeId: integer("recipe_id")
    .primaryKey()
    .references(() => datasetRecipes.id),
});

export const datasetImportRuns = sqliteTable("dataset_import_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  startedAt: text("started_at").notNull(),
  finishedAt: text("finished_at").notNull(),
  sourcePath: text("source_path").notNull(),
  sourceSha256: text("source_sha256").notNull(),
  rowsRead: integer("rows_read").notNull(),
  rowsImported: integer("rows_imported").notNull(),
  rowsRejected: integer("rows_rejected").notNull(),
  mergedIngredientEntries: integer("merged_ingredient_entries").notNull(),
  report: text("report").notNull(),
});
