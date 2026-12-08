ALTER TABLE `user_settings` ADD `avatar_r2_key` text;
--> statement-breakpoint
ALTER TABLE `user_settings` ADD `avatar_color` text DEFAULT '#2D533E' NOT NULL;
--> statement-breakpoint
ALTER TABLE `user_settings` ADD `birthday` text;
--> statement-breakpoint
ALTER TABLE `user_settings` ADD `focus_goals_json` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
ALTER TABLE `user_settings` ADD `journaling_rhythm` text DEFAULT 'anytime' NOT NULL;
