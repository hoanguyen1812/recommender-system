import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const APP_TABLE_PREFIX = "app_";
export const KNOWLEDGE_TABLE_PREFIX = "kb_";

export const appUsers = sqliteTable(
  "app_users",
  {
    id: text("id").primaryKey(),
    role: text("role").notNull(),
    displayName: text("display_name").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [check("app_users_role_check", sql`${table.role} in ('admin', 'user')`)],
);

export const appSavedSearches = sqliteTable(
  "app_saved_searches",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => appUsers.id, { onDelete: "cascade" }),
    queryKey: text("query_key").notNull(),
    ingredientsJson: text("ingredients_json").notNull(),
    useStaples: integer("use_staples", { mode: "boolean" }).notNull(),
    staplesJson: text("staples_json").notNull(),
    filtersJson: text("filters_json").notNull(),
    resultCount: integer("result_count").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    recency: integer("recency").notNull(),
  },
  (table) => [
    uniqueIndex("app_saved_searches_user_query_idx").on(table.userId, table.queryKey),
    index("app_saved_searches_user_updated_idx").on(table.userId, table.updatedAt),
  ],
);

export const appSearchOpenedRecipes = sqliteTable(
  "app_search_opened_recipes",
  {
    searchId: text("search_id")
      .notNull()
      .references(() => appSavedSearches.id, { onDelete: "cascade" }),
    recipeId: integer("recipe_id").notNull(),
    recipeName: text("recipe_name").notNull(),
    bucket: text("bucket").notNull(),
    rank: integer("rank").notNull(),
    openCount: integer("open_count").notNull(),
    lastOpenedAt: text("last_opened_at").notNull(),
    recency: integer("recency").notNull(),
  },
  (table) => [primaryKey({ columns: [table.searchId, table.recipeId] })],
);

export const appMealPlans = sqliteTable(
  "app_meal_plans",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => appUsers.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    nameKey: text("name_key").notNull(),
    weekStart: text("week_start").notNull(),
    settingsJson: text("settings_json").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    recency: integer("recency").notNull(),
  },
  (table) => [uniqueIndex("app_meal_plans_user_week_name_idx").on(table.userId, table.weekStart, table.nameKey)],
);

export const appMealPlanItems = sqliteTable(
  "app_meal_plan_items",
  {
    planId: text("plan_id")
      .notNull()
      .references(() => appMealPlans.id, { onDelete: "cascade" }),
    day: integer("day").notNull(),
    position: integer("position").notNull(),
    recipeId: integer("recipe_id").notNull(),
    recipeName: text("recipe_name").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.planId, table.day, table.position] }),
    check("app_meal_plan_items_day_check", sql`${table.day} between 0 and 6`),
  ],
);

export const appUserPreferences = sqliteTable(
  "app_user_preferences",
  {
    userId: text("user_id")
      .notNull()
      .references(() => appUsers.id, { onDelete: "cascade" }),
    preferenceKey: text("preference_key").notNull(),
    valueJson: text("value_json").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.preferenceKey] })],
);

export const appRecipeRatings = sqliteTable(
  "app_recipe_ratings",
  {
    userId: text("user_id")
      .notNull()
      .references(() => appUsers.id, { onDelete: "cascade" }),
    recipeId: integer("recipe_id").notNull(),
    recipeName: text("recipe_name").notNull(),
    stars: integer("stars").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    recency: integer("recency").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.recipeId] }),
    check("app_recipe_ratings_stars_check", sql`${table.stars} between 1 and 5`),
    index("app_recipe_ratings_recipe_idx").on(table.recipeId),
  ],
);

export const appInteractionEvents = sqliteTable(
  "app_interaction_events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id")
      .notNull()
      .references(() => appUsers.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull(),
    recipeId: integer("recipe_id"),
    searchId: text("search_id"),
    planId: text("plan_id"),
    detailsJson: text("details_json").notNull(),
    occurredAt: text("occurred_at").notNull(),
  },
  (table) => [
    index("app_interaction_events_user_time_idx").on(table.userId, table.occurredAt),
    index("app_interaction_events_recipe_idx").on(table.recipeId),
  ],
);

export const kbWordLists = sqliteTable(
  "kb_word_lists",
  {
    listName: text("list_name").notNull(),
    position: integer("position").notNull(),
    word: text("word").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.listName, table.position] }),
    uniqueIndex("kb_word_lists_list_word_idx").on(table.listName, table.word),
  ],
);

export const kbWordMappings = sqliteTable(
  "kb_word_mappings",
  {
    mappingName: text("mapping_name").notNull(),
    position: integer("position").notNull(),
    fromText: text("from_text").notNull(),
    toText: text("to_text").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.mappingName, table.position] }),
    uniqueIndex("kb_word_mappings_name_from_idx").on(table.mappingName, table.fromText),
  ],
);

export const kbIngredientGroups = sqliteTable(
  "kb_ingredient_groups",
  {
    groupKind: text("group_kind").notNull(),
    groupNumber: integer("group_number").notNull(),
    position: integer("position").notNull(),
    term: text("term").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.groupKind, table.groupNumber, table.position] }),
    check("kb_ingredient_groups_kind_check", sql`${table.groupKind} in ('synonym', 'family')`),
    index("kb_ingredient_groups_term_idx").on(table.term),
  ],
);
