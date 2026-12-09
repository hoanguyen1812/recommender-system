CREATE TABLE `dataset_ingredient_aliases` (
	`alias_name` text PRIMARY KEY NOT NULL,
	`ingredient_id` integer NOT NULL,
	`match_type` text NOT NULL,
	`confidence` real NOT NULL,
	`rule` text NOT NULL,
	`source` text NOT NULL,
	`recipe_uses` integer NOT NULL,
	FOREIGN KEY (`ingredient_id`) REFERENCES `dataset_ingredients`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `dataset_ingredient_aliases_ingredient` ON `dataset_ingredient_aliases` (`ingredient_id`);--> statement-breakpoint
CREATE TABLE `dataset_recipe_ingredient_sources` (
	`recipe_id` integer NOT NULL,
	`source_position` integer NOT NULL,
	`raw_name` text NOT NULL,
	`alias_name` text,
	`position` integer,
	`merge_rule` text,
	PRIMARY KEY(`recipe_id`, `source_position`),
	FOREIGN KEY (`recipe_id`) REFERENCES `dataset_recipes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`alias_name`) REFERENCES `dataset_ingredient_aliases`(`alias_name`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `dataset_recipe_ingredient_sources_alias` ON `dataset_recipe_ingredient_sources` (`alias_name`);--> statement-breakpoint
CREATE TABLE `dataset_recipe_quality_flags` (
	`recipe_id` integer NOT NULL,
	`flag` text NOT NULL,
	`field` text NOT NULL,
	`detail` text NOT NULL,
	PRIMARY KEY(`recipe_id`, `flag`, `field`),
	FOREIGN KEY (`recipe_id`) REFERENCES `dataset_recipes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `dataset_recipe_quality_flags_flag` ON `dataset_recipe_quality_flags` (`flag`);--> statement-breakpoint
ALTER TABLE `dataset_import_runs` ADD `cleaning_version` text;--> statement-breakpoint
ALTER TABLE `dataset_import_runs` ADD `clean_artifact_sha256` text;--> statement-breakpoint
ALTER TABLE `dataset_import_runs` ADD `dictionary_sha256` text;--> statement-breakpoint
ALTER TABLE `dataset_import_runs` ADD `review_pending` integer;--> statement-breakpoint
ALTER TABLE `dataset_recipes` ADD `duplicate_group_id` integer;--> statement-breakpoint
ALTER TABLE `dataset_recipes` ADD `duplicate_of` integer REFERENCES dataset_recipes(id);--> statement-breakpoint
CREATE INDEX `dataset_recipes_duplicate_group` ON `dataset_recipes` (`duplicate_group_id`);