ALTER TABLE `journal_entries` ADD `energy_level` text;--> statement-breakpoint
ALTER TABLE `journal_entries` ADD `emotions_json` text DEFAULT '[]' NOT NULL;
