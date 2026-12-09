import { desc, eq, sql } from "drizzle-orm";
import { getDb } from "./db";
import { opsLeads, opsRecords, opsTickets } from "../drizzle/schema";

export type TicketCreate = {
  customerName: string;
  customerEmail?: string;
  channel?: string;
  subject: string;
  message: string;
  priority: "low" | "normal" | "high" | "urgent";
  category: string;
  sentiment: string;
  aiSummary: string;
  aiReply: string;
};

export type LeadCreate = {
  name: string;
  company: string;
  email: string;
  context: string;
  stage: "new" | "contacted" | "qualified" | "won" | "lost";
  nextAction: string;
  aiDraft: string;
};

export type RecordCreate = {
  recordType: string;
  title: string;
  sourceText: string;
  fieldsJson: string;
  status: "ready" | "needs_review";
};

let initialized = false;
let initializing: Promise<boolean> | null = null;

async function createTables() {
  const db = await getDb();
  if (!db) return false;
  await db.execute(sql.raw(`CREATE TABLE IF NOT EXISTS ops_tickets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_name VARCHAR(160) NOT NULL,
    customer_email VARCHAR(320) NULL,
    channel VARCHAR(64) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    message LONGTEXT NOT NULL,
    status ENUM('new', 'in_progress', 'waiting', 'resolved') NOT NULL DEFAULT 'new',
    priority ENUM('low', 'normal', 'high', 'urgent') NOT NULL DEFAULT 'normal',
    category VARCHAR(80) NOT NULL,
    sentiment VARCHAR(40) NOT NULL,
    ai_summary TEXT NULL,
    ai_reply LONGTEXT NULL,
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    INDEX ops_tickets_created_at_idx (created_at),
    INDEX ops_tickets_status_idx (status)
  )`));
  await db.execute(sql.raw(`CREATE TABLE IF NOT EXISTS ops_leads (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    company VARCHAR(180) NOT NULL,
    email VARCHAR(320) NOT NULL,
    context LONGTEXT NOT NULL,
    stage ENUM('new', 'contacted', 'qualified', 'won', 'lost') NOT NULL DEFAULT 'new',
    next_action VARCHAR(255) NOT NULL,
    ai_draft LONGTEXT NOT NULL,
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    INDEX ops_leads_created_at_idx (created_at),
    INDEX ops_leads_stage_idx (stage)
  )`));
  await db.execute(sql.raw(`CREATE TABLE IF NOT EXISTS ops_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    record_type VARCHAR(80) NOT NULL,
    title VARCHAR(255) NOT NULL,
    source_text LONGTEXT NOT NULL,
    fields_json LONGTEXT NOT NULL,
    status ENUM('ready', 'needs_review') NOT NULL DEFAULT 'needs_review',
    created_at DATETIME(3) NOT NULL,
    INDEX ops_records_created_at_idx (created_at),
    INDEX ops_records_type_idx (record_type)
  )`));
  return true;
}

export async function ensureOpsStorage() {
  if (initialized) return true;
  if (!initializing) {
    initializing = createTables().then(result => {
      initialized = result;
      return result;
    }).catch(error => {
      console.error("[OpsStorage] Initialization failed:", error);
      return false;
    });
  }
  return initializing;
}

export async function getOpsOverview() {
  if (!await ensureOpsStorage()) return null;
  const db = await getDb();
  if (!db) return null;
  try {
    const [tickets, leads, records] = await Promise.all([
      db.select().from(opsTickets).orderBy(desc(opsTickets.createdAt)).limit(50),
      db.select().from(opsLeads).orderBy(desc(opsLeads.createdAt)).limit(50),
      db.select().from(opsRecords).orderBy(desc(opsRecords.createdAt)).limit(50),
    ]);
    return {
      counts: {
        openTickets: tickets.filter(ticket => ticket.status !== "resolved").length,
        urgentTickets: tickets.filter(ticket => ticket.priority === "urgent" || ticket.priority === "high").length,
        followUps: leads.filter(lead => lead.stage !== "won" && lead.stage !== "lost").length,
        records: records.length,
        reviewRecords: records.filter(record => record.status === "needs_review").length,
      },
      tickets,
      leads,
      records: records.map(record => ({
        ...record,
        fields: safeJson(record.fieldsJson),
      })),
    };
  } catch (error) {
    console.error("[OpsStorage] Failed to load overview:", error);
    return null;
  }
}

function safeJson(value: string) {
  try {
    return JSON.parse(value);
  } catch {
    return [];
  }
}

export async function createOpsTicket(input: TicketCreate) {
  const db = await getDb();
  if (!db) return null;
  const now = new Date();
  const inserted = await db.insert(opsTickets).values({
    ...input,
    channel: input.channel || "manual",
    status: "new",
    createdAt: now,
    updatedAt: now,
  }).$returningId();
  const id = Number(inserted[0]?.id);
  if (!Number.isFinite(id)) throw new Error("Ticket insert did not return an id");
  const rows = await db.select().from(opsTickets).where(eq(opsTickets.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createOpsLead(input: LeadCreate) {
  const db = await getDb();
  if (!db) return null;
  const now = new Date();
  const inserted = await db.insert(opsLeads).values({ ...input, createdAt: now, updatedAt: now }).$returningId();
  const id = Number(inserted[0]?.id);
  if (!Number.isFinite(id)) throw new Error("Lead insert did not return an id");
  const rows = await db.select().from(opsLeads).where(eq(opsLeads.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createOpsRecord(input: RecordCreate) {
  const db = await getDb();
  if (!db) return null;
  const inserted = await db.insert(opsRecords).values({ ...input, createdAt: new Date() }).$returningId();
  const id = Number(inserted[0]?.id);
  if (!Number.isFinite(id)) throw new Error("Record insert did not return an id");
  const rows = await db.select().from(opsRecords).where(eq(opsRecords.id, id)).limit(1);
  const row = rows[0];
  return row ? { ...row, fields: safeJson(row.fieldsJson) } : null;
}
