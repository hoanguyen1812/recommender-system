CREATE TABLE `dataset_import_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`started_at` text NOT NULL,
	`finished_at` text NOT NULL,
	`source_path` text NOT NULL,
	`source_sha256` text NOT NULL,
	`rows_read` integer NOT NULL,
	`rows_imported` integer NOT NULL,
	`rows_rejected` integer NOT NULL,
	`merged_ingredient_entries` integer NOT NULL,
	`report` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `dataset_ingredients` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `dataset_ingredients_name_unique` ON `dataset_ingredients` (`name`);--> statement-breakpoint
CREATE TABLE `dataset_preview_sample` (
	`recipe_id` integer PRIMARY KEY NOT NULL,
	FOREIGN KEY (`recipe_id`) REFERENCES `dataset_recipes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `dataset_recipe_directions` (
	`recipe_id` integer NOT NULL,
	`step_number` integer NOT NULL,
	`text` text NOT NULL,
	PRIMARY KEY(`recipe_id`, `step_number`),
	FOREIGN KEY (`recipe_id`) REFERENCES `dataset_recipes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `dataset_recipe_ingredients` (
	`recipe_id` integer NOT NULL,
	`position` integer NOT NULL,
	`ingredient_id` integer NOT NULL,
	`raw_name` text NOT NULL,
	PRIMARY KEY(`recipe_id`, `position`),
	FOREIGN KEY (`recipe_id`) REFERENCES `dataset_recipes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`ingredient_id`) REFERENCES `dataset_ingredients`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `dataset_recipe_ingredients_recipe_ingredient` ON `dataset_recipe_ingredients` (`recipe_id`,`ingredient_id`);--> statement-breakpoint
CREATE INDEX `dataset_recipe_ingredients_ingredient` ON `dataset_recipe_ingredients` (`ingredient_id`);--> statement-breakpoint
CREATE TABLE `dataset_recipes` (
	`id` integer PRIMARY KEY NOT NULL,
	`url` text NOT NULL,
	`name` text NOT NULL,
	`name_raw` text NOT NULL,
	`name_lower` text NOT NULL,
	`name_sort_rank` integer NOT NULL,
	`description` text NOT NULL,
	`description_raw` text NOT NULL,
	`directions_raw` text NOT NULL,
	`ingredients_list_raw` text NOT NULL,
	`category` text NOT NULL,
	`source_category` text NOT NULL,
	`author_url` text,
	`kcal` real NOT NULL,
	`protein` real NOT NULL,
	`carbohydrates` real NOT NULL,
	`fat` real NOT NULL,
	`duration_minutes` real,
	`duration_minutes_raw` real,
	`preparation_steps` integer NOT NULL,
	`servings` integer NOT NULL,
	`ingredient_count` integer NOT NULL,
	`ingredient_count_raw` integer NOT NULL,
	`avg_rating` real,
	CONSTRAINT "dataset_recipes_rating_range" CHECK("dataset_recipes"."avg_rating" is null or "dataset_recipes"."avg_rating" between 1 and 5)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `dataset_recipes_url_unique` ON `dataset_recipes` (`url`);--> statement-breakpoint
CREATE INDEX `dataset_recipes_category_rating` ON `dataset_recipes` (`category`,`avg_rating`,`id`);--> statement-breakpoint
CREATE INDEX `dataset_recipes_rating` ON `dataset_recipes` (`avg_rating`,`id`);--> statement-breakpoint
CREATE INDEX `dataset_recipes_duration` ON `dataset_recipes` (`duration_minutes`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `dataset_recipes_name_sort_rank` ON `dataset_recipes` (`name_sort_rank`);