CREATE TABLE `custom_records` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`date` varchar(10) NOT NULL,
	`recordType` varchar(64) NOT NULL,
	`title` varchar(256) NOT NULL,
	`value` float,
	`unit` varchar(32),
	`tags` text,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `custom_records_id` PRIMARY KEY(`id`)
);
