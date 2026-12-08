CREATE TABLE `app_interaction_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`event_type` text NOT NULL,
	`recipe_id` integer,
	`search_id` text,
	`plan_id` text,
	`details_json` text NOT NULL,
	`occurred_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `app_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `app_interaction_events_user_time_idx` ON `app_interaction_events` (`user_id`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `app_interaction_events_recipe_idx` ON `app_interaction_events` (`recipe_id`);--> statement-breakpoint
CREATE TABLE `app_meal_plan_items` (
	`plan_id` text NOT NULL,
	`day` integer NOT NULL,
	`position` integer NOT NULL,
	`recipe_id` integer NOT NULL,
	`recipe_name` text NOT NULL,
	PRIMARY KEY(`plan_id`, `day`, `position`),
	FOREIGN KEY (`plan_id`) REFERENCES `app_meal_plans`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "app_meal_plan_items_day_check" CHECK("app_meal_plan_items"."day" between 0 and 6)
);
--> statement-breakpoint
CREATE TABLE `app_meal_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`week_start` text NOT NULL,
	`settings_json` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`recency` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `app_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `app_meal_plans_user_week_name_idx` ON `app_meal_plans` (`user_id`,`week_start`,`name_key`);--> statement-breakpoint
CREATE TABLE `app_saved_searches` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`query_key` text NOT NULL,
	`ingredients_json` text NOT NULL,
	`use_staples` integer NOT NULL,
	`staples_json` text NOT NULL,
	`filters_json` text NOT NULL,
	`result_count` integer NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`recency` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `app_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `app_saved_searches_user_query_idx` ON `app_saved_searches` (`user_id`,`query_key`);--> statement-breakpoint
CREATE INDEX `app_saved_searches_user_updated_idx` ON `app_saved_searches` (`user_id`,`updated_at`);--> statement-breakpoint
CREATE TABLE `app_search_opened_recipes` (
	`search_id` text NOT NULL,
	`recipe_id` integer NOT NULL,
	`recipe_name` text NOT NULL,
	`bucket` text NOT NULL,
	`rank` integer NOT NULL,
	`open_count` integer NOT NULL,
	`last_opened_at` text NOT NULL,
	`recency` integer NOT NULL,
	PRIMARY KEY(`search_id`, `recipe_id`),
	FOREIGN KEY (`search_id`) REFERENCES `app_saved_searches`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `app_user_preferences` (
	`user_id` text NOT NULL,
	`preference_key` text NOT NULL,
	`value_json` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `preference_key`),
	FOREIGN KEY (`user_id`) REFERENCES `app_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `app_users` (
	`id` text PRIMARY KEY NOT NULL,
	`role` text NOT NULL,
	`display_name` text NOT NULL,
	`created_at` text NOT NULL,
	CONSTRAINT "app_users_role_check" CHECK("app_users"."role" in ('admin', 'user'))
);
--> statement-breakpoint
CREATE TABLE `kb_ingredient_groups` (
	`group_kind` text NOT NULL,
	`group_number` integer NOT NULL,
	`position` integer NOT NULL,
	`term` text NOT NULL,
	PRIMARY KEY(`group_kind`, `group_number`, `position`),
	CONSTRAINT "kb_ingredient_groups_kind_check" CHECK("kb_ingredient_groups"."group_kind" in ('synonym', 'family'))
);
--> statement-breakpoint
CREATE INDEX `kb_ingredient_groups_term_idx` ON `kb_ingredient_groups` (`term`);--> statement-breakpoint
CREATE TABLE `kb_word_lists` (
	`list_name` text NOT NULL,
	`position` integer NOT NULL,
	`word` text NOT NULL,
	PRIMARY KEY(`list_name`, `position`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `kb_word_lists_list_word_idx` ON `kb_word_lists` (`list_name`,`word`);--> statement-breakpoint
CREATE TABLE `kb_word_mappings` (
	`mapping_name` text NOT NULL,
	`position` integer NOT NULL,
	`from_text` text NOT NULL,
	`to_text` text NOT NULL,
	PRIMARY KEY(`mapping_name`, `position`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `kb_word_mappings_name_from_idx` ON `kb_word_mappings` (`mapping_name`,`from_text`);