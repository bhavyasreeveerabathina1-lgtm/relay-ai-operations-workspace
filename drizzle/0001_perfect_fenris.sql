CREATE TABLE `profiler_batches` (
	`id` int AUTO_INCREMENT NOT NULL,
	`kind` enum('otlp','llvm') NOT NULL,
	`received_at` timestamp NOT NULL,
	`source` varchar(255),
	`bytes` int NOT NULL,
	`payload` longtext NOT NULL,
	CONSTRAINT `profiler_batches_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `profiler_samples` (
	`id` int AUTO_INCREMENT NOT NULL,
	`batch_id` int NOT NULL,
	`sample_timestamp` varchar(40) NOT NULL,
	`service` varchar(255) NOT NULL,
	`function_name` varchar(255) NOT NULL,
	`metric` varchar(255) NOT NULL,
	`unit` varchar(64) NOT NULL,
	`value` double NOT NULL,
	`energy_joules` double NOT NULL,
	`request_count` double NOT NULL,
	`sample_count` double NOT NULL,
	CONSTRAINT `profiler_samples_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `profiler_snapshots` (
	`id` int AUTO_INCREMENT NOT NULL,
	`snapshot_key` varchar(32) NOT NULL,
	`received_at` timestamp NOT NULL,
	`batch_count` int NOT NULL,
	`metric_count` int NOT NULL,
	`snapshot_json` longtext NOT NULL,
	CONSTRAINT `profiler_snapshots_id` PRIMARY KEY(`id`),
	CONSTRAINT `profiler_snapshots_snapshot_key_unique` UNIQUE(`snapshot_key`)
);
