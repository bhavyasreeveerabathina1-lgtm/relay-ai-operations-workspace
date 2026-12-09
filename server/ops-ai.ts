import { invokeLLM } from "./_core/llm";

const MODEL = "gemini-3.5-flash-lite";

function responseText(result: Awaited<ReturnType<typeof invokeLLM>>) {
  const content = result.choices[0]?.message?.content;
  if (typeof content === "string") return content;
  return content?.map(part => part.type === "text" ? part.text : "").join("\n") || "";
}

function parseJson(text: string): Record<string, unknown> | null {
  const unfenced = text.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  const start = unfenced.indexOf("{");
  const end = unfenced.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(unfenced.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function askJson(system: string, user: string, fallback: Record<string, unknown>) {
  try {
    const result = await invokeLLM({
      model: MODEL,
      maxTokens: 700,
      messages: [
        { role: "system", content: `${system}\nReturn JSON only. Do not include markdown fences.` },
        { role: "user", content: user },
      ],
    });
    return parseJson(responseText(result)) ?? fallback;
  } catch (error) {
    console.warn("[OpsAI] Falling back after AI request failed:", error instanceof Error ? error.message : "unknown error");
    return fallback;
  }
}

export async function triageTicket(input: { subject: string; message: string }) {
  const text = `${input.subject} ${input.message}`.toLowerCase();
  const fallback = {
    priority: /refund|charged|down|urgent|cancel|security/.test(text) ? "high" : "normal",
    category: /refund|charged|invoice|payment|billing/.test(text) ? "billing" : /bug|error|broken|cannot|can't|failed/.test(text) ? "technical" : /delivery|shipping|order/.test(text) ? "order" : "general",
    sentiment: /angry|frustrated|terrible|unacceptable|upset/.test(text) ? "frustrated" : /thank|great|love/.test(text) ? "positive" : "neutral",
    summary: input.message.slice(0, 180),
    reply: "Thanks for reaching out. I’ve logged this for the team and will follow up with the next step shortly.",
  };
  const result = await askJson(
    "You triage customer support messages for a small business. Classify the request, identify the customer emotion, summarize the issue in one sentence, and draft a short reply that does not promise an outcome the company has not confirmed.",
    `Subject: ${input.subject}\nMessage: ${input.message}\nUse priority low, normal, high, or urgent. Use a short category such as billing, technical, order, account, or general.`,
    fallback,
  );
  return {
    priority: ["low", "normal", "high", "urgent"].includes(String(result.priority)) ? String(result.priority) as "low" | "normal" | "high" | "urgent" : fallback.priority as "low" | "normal" | "high" | "urgent",
    category: String(result.category || fallback.category),
    sentiment: String(result.sentiment || fallback.sentiment),
    summary: String(result.summary || fallback.summary).slice(0, 500),
    reply: String(result.reply || fallback.reply).slice(0, 2000),
  };
}

export async function draftFollowUp(input: { name: string; company: string; context: string }) {
  const fallback = {
    nextAction: "Send a useful follow-up with one clear question",
    draft: `Hi ${input.name},\n\nThanks for the conversation about ${input.company}. I wanted to follow up on the points you shared and see whether this is still a priority for your team. Would a short call this week be useful?\n\nBest,\nYour team`,
  };
  const result = await askJson(
    "You help a small business follow up with sales leads. Write a warm, specific email based only on the supplied context. Keep it under 120 words and include one clear next step.",
    `Lead: ${input.name}\nCompany: ${input.company}\nContext: ${input.context}`,
    fallback,
  );
  return {
    nextAction: String(result.nextAction || fallback.nextAction).slice(0, 255),
    draft: String(result.draft || fallback.draft).slice(0, 2000),
  };
}

export async function extractRecord(input: { recordType: string; title: string; sourceText: string }) {
  const fallbackFields = input.sourceText.split(/\r?\n|,(?!\d{3}(?:\.\d{2})?\b)/).map(part => part.trim()).filter(Boolean).slice(0, 8).map((value, index) => ({ label: `field_${index + 1}`, value, confidence: 0.45 }));
  const fallback = {
    fields: fallbackFields,
    suggestedAction: "Review the extracted fields before saving them to your system.",
  };
  const result = await askJson(
    "You extract business data from messy text. Return a short list of useful field/value pairs for the requested record type. Preserve exact names, amounts, dates, IDs, and contact details when present. Do not invent missing values.",
    `Record type: ${input.recordType}\nTitle: ${input.title}\nSource text:\n${input.sourceText}`,
    fallback,
  );
  const fields = Array.isArray(result.fields) ? result.fields.filter(item => item && typeof item === "object").slice(0, 20).map(item => {
    const row = item as Record<string, unknown>;
    return { label: String(row.label || "field"), value: String(row.value || ""), confidence: Math.max(0, Math.min(1, Number(row.confidence) || 0.5)) };
  }) : fallback.fields;
  return { fields, suggestedAction: String(result.suggestedAction || fallback.suggestedAction).slice(0, 500) };
}
