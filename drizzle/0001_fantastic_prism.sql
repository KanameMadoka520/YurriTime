CREATE TABLE `contests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`date` varchar(10) NOT NULL,
	`platform` varchar(32) NOT NULL,
	`type` varchar(64) NOT NULL,
	`solved` int NOT NULL DEFAULT 0,
	`ratingBefore` int NOT NULL DEFAULT 0,
	`ratingAfter` int NOT NULL DEFAULT 0,
	`ratingChange` int NOT NULL DEFAULT 0,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `contests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `daily_goals` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`date` varchar(10) NOT NULL,
	`targetProblems` int NOT NULL DEFAULT 3,
	`completedProblems` int NOT NULL DEFAULT 0,
	CONSTRAINT `daily_goals_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pomodoro_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`date` varchar(10) NOT NULL,
	`startTime` varchar(8) NOT NULL,
	`duration` int NOT NULL,
	`category` varchar(32) NOT NULL,
	`taskNote` text,
	`completed` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `pomodoro_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `problems` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`date` varchar(10) NOT NULL,
	`title` varchar(256) NOT NULL,
	`link` text,
	`difficulty` int NOT NULL DEFAULT 800,
	`tags` text,
	`status` varchar(8) NOT NULL DEFAULT 'AC',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `problems_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `schedule_blocks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(256) NOT NULL,
	`category` varchar(32) NOT NULL,
	`dayOfWeek` int NOT NULL,
	`startHour` int NOT NULL,
	`startMinute` int NOT NULL,
	`endHour` int NOT NULL,
	`endMinute` int NOT NULL,
	`color` varchar(16) NOT NULL DEFAULT '#4f46e5',
	CONSTRAINT `schedule_blocks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sleep_records` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`date` varchar(10) NOT NULL,
	`bedTime` varchar(8) NOT NULL,
	`wakeTime` varchar(8) NOT NULL,
	`napMinutes` int NOT NULL DEFAULT 0,
	`quality` int NOT NULL DEFAULT 3,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sleep_records_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_files` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`filename` varchar(512) NOT NULL,
	`fileKey` varchar(512) NOT NULL,
	`url` text NOT NULL,
	`mimeType` varchar(128),
	`size` int NOT NULL DEFAULT 0,
	`category` varchar(64),
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `user_files_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`settingKey` varchar(128) NOT NULL,
	`settingValue` text,
	CONSTRAINT `user_settings_id` PRIMARY KEY(`id`)
);
