-- What was the profile's one conversation has a prompt that says so. A folder text it can't have
-- makes its next message build the prompt again, as when a folder changes (withCurrentContext).
UPDATE `conversation` SET `folder_context` = 'was the one conversation' WHERE `main` = 1;--> statement-breakpoint
DROP INDEX `conversation_main_idx`;--> statement-breakpoint
ALTER TABLE `conversation` DROP COLUMN `main`;--> statement-breakpoint
ALTER TABLE `conversation` DROP COLUMN `read_only`;