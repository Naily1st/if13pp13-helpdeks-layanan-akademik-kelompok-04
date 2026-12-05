CREATE TABLE `service_categories` (
	`id` text PRIMARY KEY NOT NULL,
	`nama` text NOT NULL,
	`slug` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `service_categories_nama_unique` ON `service_categories` (`nama`);--> statement-breakpoint
CREATE UNIQUE INDEX `service_categories_slug_unique` ON `service_categories` (`slug`);--> statement-breakpoint
CREATE TABLE `service_requirements` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`service_id` text NOT NULL,
	`deskripsi` text NOT NULL,
	`urutan` integer NOT NULL,
	FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `service_requirements_service_id_idx` ON `service_requirements` (`service_id`);--> statement-breakpoint
CREATE TABLE `services` (
	`id` text PRIMARY KEY NOT NULL,
	`nama` text NOT NULL,
	`category_id` text NOT NULL,
	`target_unit_id` text NOT NULL,
	`deskripsi` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `service_categories`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`target_unit_id`) REFERENCES `target_units`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `services_category_id_idx` ON `services` (`category_id`);--> statement-breakpoint
CREATE INDEX `services_target_unit_id_idx` ON `services` (`target_unit_id`);--> statement-breakpoint
CREATE INDEX `services_is_active_idx` ON `services` (`is_active`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`token_hash` text NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sessions_token_hash_unique` ON `sessions` (`token_hash`);--> statement-breakpoint
CREATE INDEX `sessions_user_id_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE TABLE `target_units` (
	`id` text PRIMARY KEY NOT NULL,
	`nama` text NOT NULL,
	`kode` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `target_units_nama_unique` ON `target_units` (`nama`);--> statement-breakpoint
CREATE UNIQUE INDEX `target_units_kode_unique` ON `target_units` (`kode`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`nama` text NOT NULL,
	`nim` text,
	`prodi` text,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`password_salt` text NOT NULL,
	`role` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_nim_unique` ON `users` (`nim`);--> statement-breakpoint
CREATE INDEX `users_role_idx` ON `users` (`role`);