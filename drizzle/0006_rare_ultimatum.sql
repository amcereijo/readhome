ALTER TABLE `users` ADD `public_recap_token` text;--> statement-breakpoint
ALTER TABLE `users` ADD `public_recap_enabled` text DEFAULT '0' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `users_public_recap_token` ON `users` (`public_recap_token`);