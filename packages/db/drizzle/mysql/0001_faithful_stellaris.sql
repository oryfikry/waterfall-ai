CREATE TABLE `prd_sections` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`prd_id` bigint unsigned NOT NULL,
	`title` varchar(200) NOT NULL,
	`content_md` mediumtext NOT NULL,
	`sort_order` int unsigned NOT NULL,
	`status` enum('draft','approved') NOT NULL DEFAULT 'draft',
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `prd_sections_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_prd_section_order` UNIQUE(`prd_id`,`sort_order`)
);
--> statement-breakpoint
ALTER TABLE `prd_clarifications` ADD `sort_order` int unsigned DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `prd_sections` ADD CONSTRAINT `prd_sections_prd_id_prds_id_fk` FOREIGN KEY (`prd_id`) REFERENCES `prds`(`id`) ON DELETE cascade ON UPDATE no action;