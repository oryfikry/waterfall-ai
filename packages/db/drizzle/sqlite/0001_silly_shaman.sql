CREATE TABLE `prd_sections` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`prd_id` integer NOT NULL,
	`title` text NOT NULL,
	`content_md` text NOT NULL,
	`sort_order` integer NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`prd_id`) REFERENCES `prds`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `prd_clarifications` ADD `sort_order` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `uq_prd_section_order` ON `prd_sections` (`prd_id`,`sort_order`);