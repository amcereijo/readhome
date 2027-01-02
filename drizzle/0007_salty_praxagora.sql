CREATE TABLE `book_club_books` (
	`id` text PRIMARY KEY NOT NULL,
	`club_id` text NOT NULL,
	`title` text NOT NULL,
	`author` text,
	`metadata_json` text DEFAULT '{}' NOT NULL,
	`status` text NOT NULL,
	`proposed_by_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`club_id`) REFERENCES `book_clubs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`proposed_by_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `book_club_comments` (
	`id` text PRIMARY KEY NOT NULL,
	`club_id` text NOT NULL,
	`book_id` text NOT NULL,
	`chapter_label` text,
	`body` text NOT NULL,
	`user_id` text,
	`external_nickname` text,
	`created_at` text NOT NULL,
	`edited_at` text,
	FOREIGN KEY (`club_id`) REFERENCES `book_clubs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`book_id`) REFERENCES `book_club_books`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `book_club_members` (
	`id` text PRIMARY KEY NOT NULL,
	`club_id` text NOT NULL,
	`user_id` text NOT NULL,
	`role` text NOT NULL,
	`status` text NOT NULL,
	`invited_by_id` text,
	`created_at` text NOT NULL,
	`responded_at` text,
	FOREIGN KEY (`club_id`) REFERENCES `book_clubs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`invited_by_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `book_club_members_club_user` ON `book_club_members` (`club_id`,`user_id`);--> statement-breakpoint
CREATE TABLE `book_clubs` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`owner_id` text NOT NULL,
	`public_token` text,
	`public_view_enabled` text DEFAULT '0' NOT NULL,
	`external_comment_enabled` text DEFAULT '0' NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `book_clubs_public_token` ON `book_clubs` (`public_token`);