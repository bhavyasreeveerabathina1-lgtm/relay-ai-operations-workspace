# Relay operations workspace

Relay is the customer-facing application layer for non-technical teams. It turns real support messages, business documents, and sales notes into reviewable work. The app does not seed demo rows. The workspace starts empty and is populated through the forms or API routes.

## Workflows

### Support triage

Use the Support inbox to paste a real customer message. Relay stores the original message and asks the server-side AI helper for a category, priority, sentiment, one-line summary, and reply draft. The draft is editable in the workflow: the app only copies it to the clipboard and does not send messages automatically.

`POST /api/ops/tickets`

```json
{
  "customerName": "Asha Rao",
  "customerEmail": "asha@company.com",
  "channel": "email",
  "subject": "Invoice shows the wrong amount",
  "message": "The amount on our latest invoice does not match the quote. Can you check it?"
}
```

### Data capture

Use Data capture for invoices, orders, customer intake notes, meeting notes, or other text. You can paste text or load a local `.txt`, `.csv`, `.md`, or `.json` file in the browser. Relay stores the original source text and extracted field/value pairs with `needs_review` status so a person can confirm the result before it moves into another system.

`POST /api/ops/records`

```json
{
  "recordType": "invoice",
  "title": "March office supply invoice",
  "sourceText": "Invoice #1048\nVendor: Northline Office\nDue: 2026-12-18\nTotal: $1,240.00"
}
```

### Sales follow-ups

Use Follow-ups for a real lead and the context already captured in a call, referral, or email. Relay drafts a short message with one next step. The draft is stored with the lead and can be copied for review in the team's existing email system.

`POST /api/ops/leads`

```json
{
  "name": "Rohan Mehta",
  "company": "Northstar Foods",
  "email": "rohan@northstar.com",
  "context": "They asked about onboarding time and said their operations lead will join the next call."
}
```

The lead endpoint also accepts `contactName`, `contactEmail`, and `notes` as aliases for integrations that already use those field names.

## AI behavior

The server calls the built-in `gemini-3.5-flash-lite` model through `invokeLLM`. Prompts tell the model to use only the submitted text and to avoid promising an unconfirmed support outcome. If the model request or response is unavailable, the server uses a deterministic fallback so the operation remains inspectable instead of failing silently.

## Storage

The operations tables are created idempotently when the server registers the routes:

- `ops_tickets` stores the source message, triage labels, and draft reply.
- `ops_leads` stores lead context, pipeline stage, next action, and draft.
- `ops_records` stores source text, extracted fields, and review status.

The tables use the managed MySQL connection already used by the project. Existing profiler tables and data are not dropped or rewritten. `GET /api/ops/overview` returns the latest 50 rows from each operations table and drives the command center, inbox, capture, and follow-up views.

## Running and validating

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm build
pnpm dev
```

The server health check is `GET /api/health`. The operations read endpoint is `GET /api/ops/overview`. The three write routes return `201` with the stored row, or an error response when the managed database is unavailable.

The original telemetry endpoints remain available for the compiler and eBPF profiler work. Their transport and token behavior is documented in [INGESTION.md](./INGESTION.md).
