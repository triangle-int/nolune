ALTER TABLE `notification` ADD `kind` text DEFAULT 'update' NOT NULL;--> statement-breakpoint
ALTER TABLE `notification` ADD `subagent_id` text REFERENCES subagent(id) ON UPDATE no action ON DELETE set null;--> statement-breakpoint
ALTER TABLE `notification` ADD `handled_at` integer;--> statement-breakpoint
ALTER TABLE `notification` ADD `handled_by` text;--> statement-breakpoint
ALTER TABLE `subagent` ADD `report` integer DEFAULT false NOT NULL;