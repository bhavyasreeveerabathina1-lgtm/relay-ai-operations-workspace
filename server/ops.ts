import type { Request, Response } from "express";
import { createOpsLead, createOpsRecord, createOpsTicket, ensureOpsStorage, getOpsOverview } from "./ops-storage";
import { draftFollowUp, extractRecord, triageTicket } from "./ops-ai";

type JsonRecord = Record<string, unknown>;

function isObject(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, fallback = "") {
  return typeof value === "string" ? value.trim() : fallback;
}

export async function registerOpsRoutes(app: { get: Function; post: Function }) {
  await ensureOpsStorage();

  app.get("/api/ops/overview", async (_request: Request, response: Response) => {
    const overview = await getOpsOverview();
    if (!overview) {
      response.status(503).json({ error: "Operations storage is unavailable" });
      return;
    }
    response.set("Cache-Control", "no-store").json(overview);
  });

  app.post("/api/ops/tickets", async (request: Request, response: Response) => {
    const payload = request.body as unknown;
    if (!isObject(payload)) {
      response.status(400).json({ error: "Expected a JSON ticket object" });
      return;
    }
    const customerName = text(payload.customerName);
    const subject = text(payload.subject);
    const message = text(payload.message);
    if (!customerName || !subject || !message) {
      response.status(400).json({ error: "customerName, subject, and message are required" });
      return;
    }
    const ai = await triageTicket({ subject, message });
    const ticket = await createOpsTicket({
      customerName,
      customerEmail: text(payload.customerEmail) || undefined,
      channel: text(payload.channel, "manual"),
      subject,
      message,
      priority: ai.priority,
      category: ai.category,
      sentiment: ai.sentiment,
      aiSummary: ai.summary,
      aiReply: ai.reply,
    });
    if (!ticket) {
      response.status(503).json({ error: "Operations storage is unavailable" });
      return;
    }
    response.status(201).json(ticket);
  });

  app.post("/api/ops/leads", async (request: Request, response: Response) => {
    const payload = request.body as unknown;
    if (!isObject(payload)) {
      response.status(400).json({ error: "Expected a JSON lead object" });
      return;
    }
    const name = text(payload.name, text(payload.contactName));
    const company = text(payload.company);
    const email = text(payload.email, text(payload.contactEmail));
    const context = text(payload.context, text(payload.notes));
    if (!name || !company || !email || !context) {
      response.status(400).json({ error: "name, company, email, and context are required" });
      return;
    }
    const ai = await draftFollowUp({ name, company, context });
    const stage = ["new", "contacted", "qualified", "won", "lost"].includes(text(payload.stage)) ? text(payload.stage) as "new" | "contacted" | "qualified" | "won" | "lost" : "new";
    const lead = await createOpsLead({ name, company, email, context, stage, nextAction: ai.nextAction, aiDraft: ai.draft });
    if (!lead) {
      response.status(503).json({ error: "Operations storage is unavailable" });
      return;
    }
    response.status(201).json(lead);
  });

  app.post("/api/ops/records", async (request: Request, response: Response) => {
    const payload = request.body as unknown;
    if (!isObject(payload)) {
      response.status(400).json({ error: "Expected a JSON record object" });
      return;
    }
    const recordType = text(payload.recordType, "business record");
    const title = text(payload.title, `${recordType} capture`);
    const sourceText = text(payload.sourceText);
    if (!sourceText) {
      response.status(400).json({ error: "sourceText is required" });
      return;
    }
    const ai = await extractRecord({ recordType, title, sourceText });
    const record = await createOpsRecord({ recordType, title, sourceText, fieldsJson: JSON.stringify(ai.fields), status: "needs_review" });
    if (!record) {
      response.status(503).json({ error: "Operations storage is unavailable" });
      return;
    }
    response.status(201).json({ ...record, suggestedAction: ai.suggestedAction });
  });
}
