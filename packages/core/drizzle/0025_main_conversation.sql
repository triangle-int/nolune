ALTER TABLE `conversation` ADD `main` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `conversation` ADD `read_only` integer DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `conversation_main_idx` ON `conversation` (`profile_id`) WHERE "conversation"."main" = 1;