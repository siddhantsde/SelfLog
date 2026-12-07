ALTER TABLE `journal_entries` ADD `is_favorite` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
CREATE TABLE `bucket_list_items` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`title` text NOT NULL,
	`category` text DEFAULT 'experience' NOT NULL,
	`emoji` text DEFAULT '✨' NOT NULL,
	`is_completed` integer DEFAULT 0 NOT NULL,
	`completed_date` text,
	`note` text,
	`photo_r2_key` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_bucket_user` ON `bucket_list_items` (`user_id`);
