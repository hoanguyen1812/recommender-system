CREATE TABLE `app_recipe_ratings` (
	`user_id` text NOT NULL,
	`recipe_id` integer NOT NULL,
	`recipe_name` text NOT NULL,
	`stars` integer NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`recency` integer NOT NULL,
	PRIMARY KEY(`user_id`, `recipe_id`),
	FOREIGN KEY (`user_id`) REFERENCES `app_users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "app_recipe_ratings_stars_check" CHECK("app_recipe_ratings"."stars" between 1 and 5)
);
--> statement-breakpoint
CREATE INDEX `app_recipe_ratings_recipe_idx` ON `app_recipe_ratings` (`recipe_id`);