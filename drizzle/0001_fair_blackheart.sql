CREATE TABLE `habit_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`habit_id` text NOT NULL,
	`log_date` text NOT NULL,
	`is_completed` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`habit_id`) REFERENCES `habits`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_habit_logs_unique` ON `habit_logs` (`user_id`,`habit_id`,`log_date`);--> statement-breakpoint
CREATE TABLE `habits` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`emoji` text DEFAULT '✨' NOT NULL,
	`color_tint` text DEFAULT '#C5E3D3' NOT NULL,
	`frequency_type` text DEFAULT 'daily' NOT NULL,
	`custom_days_json` text DEFAULT '[1,2,3,4,5,6,7]' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`is_archived` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_habits_user` ON `habits` (`user_id`);--> statement-breakpoint
CREATE TABLE `user_achievements` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`badge_key` text NOT NULL,
	`unlocked_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_achievements_unique` ON `user_achievements` (`user_id`,`badge_key`);--> statement-breakpoint
ALTER TABLE `journal_entries` ADD `day_score` integer;--> statement-breakpoint
ALTER TABLE `journal_entries` ADD `sleep_hours` real;--> statement-breakpoint
ALTER TABLE `journal_entries` ADD `screen_time_min` integer;--> statement-breakpoint
ALTER TABLE `journal_entries` ADD `selfie_r2_key` text;--> statement-breakpoint
ALTER TABLE `journal_entries` ADD `photo_keys_json` text DEFAULT '[]';--> statement-breakpoint
ALTER TABLE `user_settings` ADD `journal_setup_done` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `user_settings` ADD `journal_modules_json` text DEFAULT '["mood","day_score","sleep","screen_time","selfie","voice","story","photos","habits"]' NOT NULL;--> statement-breakpoint
ALTER TABLE `user_settings` ADD `streak_freezes_available` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `user_settings` ADD `last_freeze_used_date` text;