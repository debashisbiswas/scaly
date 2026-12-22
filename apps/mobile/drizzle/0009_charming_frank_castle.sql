CREATE TABLE `practice_ratings` (
	`id` text PRIMARY KEY NOT NULL,
	`key` text NOT NULL,
	`mode` text NOT NULL,
	`start_octave` integer NOT NULL,
	`octaves` integer NOT NULL,
	`bpm` integer NOT NULL,
	`flow_id` text,
	`rating` text NOT NULL,
	`rated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `practice_ratings_exercise_idx` ON `practice_ratings` (`key`,`mode`,`start_octave`,`octaves`);--> statement-breakpoint
CREATE INDEX `practice_ratings_rated_at_idx` ON `practice_ratings` (`rated_at`);