ALTER TABLE `flows` ADD `position` text;--> statement-breakpoint
-- Re-push every flow so the server gets its position (set by the app on
-- the next launch, from the old stored order).
UPDATE `flows` SET `synced_at` = NULL;