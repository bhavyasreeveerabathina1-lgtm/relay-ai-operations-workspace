# Relay public demo walkthrough

This walkthrough uses fabricated data only. It demonstrates the three operations workflows without sending email, contacting a customer, or uploading a real document.

## 1. Start Relay

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open the local app at `http://localhost:3000`. The API examples below use `http://localhost:3000`.

## 2. Create a support ticket

```bash
curl -sS -X POST http://localhost:3000/api/ops/tickets \
  -H 'content-type: application/json' \
  -d '{
    "customerName": "Demo Customer",
    "customerEmail": "demo@example.test",
    "channel": "email",
    "subject": "Invoice shows the wrong amount",
    "message": "The amount on our latest invoice does not match the quote. Can you check it?"
  }'
```

Expected behavior: Relay returns a stored ticket with a priority, category, sentiment, summary, and draft reply. Review the draft before copying it anywhere.

## 3. Extract fields from business text

```bash
curl -sS -X POST http://localhost:3000/api/ops/records \
  -H 'content-type: application/json' \
  -d '{
    "recordType": "invoice",
    "title": "Demo office supply invoice",
    "sourceText": "Invoice #1048\nVendor: Northline Office\nDue: 2026-12-18\nTotal: $1,240.00"
  }'
```

Expected behavior: Relay returns suggested field/value pairs with confidence scores and stores the record with `needs_review` status.

## 4. Draft a sales follow-up

```bash
curl -sS -X POST http://localhost:3000/api/ops/leads \
  -H 'content-type: application/json' \
  -d '{
    "name": "Demo Lead",
    "company": "Northstar Foods",
    "email": "lead@example.test",
    "context": "They asked about onboarding time and said their operations lead will join the next call."
  }'
```

Expected behavior: Relay stores the lead, suggests a next action, and drafts a short follow-up with one clear question.

## 5. View the command-center summary

```bash
curl -sS http://localhost:3000/api/ops/overview
```

The response contains the latest tickets, records, and leads. The application UI uses the same endpoint to populate the operations workspace.

## Safety notes

- Use `.test` addresses and fabricated content for demos.
- AI output is a suggestion, not an automatically sent message.
- Extracted fields remain in review until a person verifies them.
- Do not commit `.env` files, API keys, customer messages, uploaded documents, or generated database dumps.
