ALTER TABLE `users` ADD COLUMN `pairing_code` text;
--> statement-breakpoint
CREATE UNIQUE INDEX `users_pairing_code_unique` ON `users` (`pairing_code`);
--> statement-breakpoint
CREATE TABLE `patient_links` (
	`id` text PRIMARY KEY NOT NULL,
	`caregiver_id` text NOT NULL,
	`patient_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`caregiver_id`) REFERENCES `users` (`id`),
	FOREIGN KEY (`patient_id`) REFERENCES `users` (`id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `caregiver_patient_unique` ON `patient_links` (`caregiver_id`, `patient_id`);
--> statement-breakpoint
CREATE TABLE `test_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`taken_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
);
