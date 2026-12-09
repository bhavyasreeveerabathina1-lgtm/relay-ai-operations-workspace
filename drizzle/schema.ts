import { double, int, longtext, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const profilerBatches = mysqlTable("profiler_batches", {
  id: int("id").autoincrement().primaryKey(),
  kind: mysqlEnum("kind", ["otlp", "llvm"]).notNull(),
  receivedAt: timestamp("received_at").notNull(),
  source: varchar("source", { length: 255 }),
  bytes: int("bytes").notNull(),
  payload: longtext("payload").notNull(),
});

export const profilerSamples = mysqlTable("profiler_samples", {
  id: int("id").autoincrement().primaryKey(),
  batchId: int("batch_id").notNull(),
  sampleTimestamp: varchar("sample_timestamp", { length: 40 }).notNull(),
  service: varchar("service", { length: 255 }).notNull(),
  functionName: varchar("function_name", { length: 255 }).notNull(),
  metric: varchar("metric", { length: 255 }).notNull(),
  unit: varchar("unit", { length: 64 }).notNull(),
  value: double("value").notNull(),
  energyJoules: double("energy_joules").notNull(),
  requestCount: double("request_count").notNull(),
  sampleCount: double("sample_count").notNull(),
});

export const profilerSnapshots = mysqlTable("profiler_snapshots", {
  id: int("id").autoincrement().primaryKey(),
  snapshotKey: varchar("snapshot_key", { length: 32 }).notNull().unique(),
  receivedAt: timestamp("received_at").notNull(),
  batchCount: int("batch_count").notNull(),
  metricCount: int("metric_count").notNull(),
  snapshotJson: longtext("snapshot_json").notNull(),
});

export const opsTickets = mysqlTable("ops_tickets", {
  id: int("id").autoincrement().primaryKey(),
  customerName: varchar("customer_name", { length: 160 }).notNull(),
  customerEmail: varchar("customer_email", { length: 320 }),
  channel: varchar("channel", { length: 64 }).notNull(),
  subject: varchar("subject", { length: 255 }).notNull(),
  message: longtext("message").notNull(),
  status: mysqlEnum("status", ["new", "in_progress", "waiting", "resolved"]).notNull(),
  priority: mysqlEnum("priority", ["low", "normal", "high", "urgent"]).notNull(),
  category: varchar("category", { length: 80 }).notNull(),
  sentiment: varchar("sentiment", { length: 40 }).notNull(),
  aiSummary: text("ai_summary"),
  aiReply: longtext("ai_reply"),
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
});

export const opsLeads = mysqlTable("ops_leads", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  company: varchar("company", { length: 180 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  context: longtext("context").notNull(),
  stage: mysqlEnum("stage", ["new", "contacted", "qualified", "won", "lost"]).notNull(),
  nextAction: varchar("next_action", { length: 255 }).notNull(),
  aiDraft: longtext("ai_draft").notNull(),
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
});

export const opsRecords = mysqlTable("ops_records", {
  id: int("id").autoincrement().primaryKey(),
  recordType: varchar("record_type", { length: 80 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  sourceText: longtext("source_text").notNull(),
  fieldsJson: longtext("fields_json").notNull(),
  status: mysqlEnum("status", ["ready", "needs_review"]).notNull(),
  createdAt: timestamp("created_at").notNull(),
});
