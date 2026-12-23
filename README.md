# Relay AI Operations Workspace

> Workflow automation, text extraction, and ticket triage for small teams.

[![CI](https://github.com/bhavyasreeveerabathina1-lgtm/relay-ai-operations-workspace/actions/workflows/ci.yml/badge.svg)](https://github.com/bhavyasreeveerabathina1-lgtm/relay-ai-operations-workspace/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9%2B-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

Relay turns unstructured customer messages, business documents, and sales notes into reviewable work. It combines AI-assisted classification and drafting with deterministic fallbacks, human review checkpoints, and a small operations command center.

This is a working full-stack prototype for demonstrating practical AI operations workflows. It does not send customer messages automatically or silently write extracted data into an external system.

## What it demonstrates

### 1. Support ticket triage

Paste a customer message and Relay classifies priority, category, and sentiment, creates a concise summary, and drafts a reply for review. The draft is editable and only copied to the clipboard; sending remains a human decision.

### 2. Text and document extraction

Paste text or load a local `.txt`, `.csv`, `.md`, or `.json` file. Relay extracts field/value pairs, preserves the original source, and marks the result `needs_review` before it can move into another workflow.

### 3. Sales follow-up automation

Capture a lead and conversation context. Relay drafts a short, context-aware follow-up with one clear next step and keeps the lead in a simple pipeline.

## Measurable results

The current repository snapshot was validated on 2026-12-15:

- **3** end-to-end operations workflows: ticket triage, data capture, and sales follow-up.
- **4** operations API routes: one overview route plus three write routes.
- **6/6** automated tests passing across **2** test files.
- **0** TypeScript errors from `pnpm check`.
- **1** production client/server build completed successfully with `pnpm build`.
- **20** maximum extracted fields per record, with confidence scores clamped to `0–1`.
- **50** latest rows returned per operations resource by the overview endpoint.

These are implementation and validation metrics, not claims about production throughput, model accuracy, or customer ROI. Run the commands below to reproduce the checks.

## Public demo

The repository is public so the implementation, API contract, and demo flow can be reviewed directly on GitHub:

**[Open Relay AI Operations Workspace on GitHub](https://github.com/bhavyasreeveerabathina1-lgtm/relay-ai-operations-workspace)**

For a guided walkthrough with copy-paste requests and synthetic examples, see [`docs/DEMO.md`](./docs/DEMO.md). The demo uses fabricated data and is designed for local review; it never requires real customer records.

## Quick start

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm build
pnpm dev
```

The server health check is `GET /api/health`. The operations read endpoint is `GET /api/ops/overview`.

## Operations API

- `GET /api/ops/overview` — latest tickets, records, and leads for the command center.
- `POST /api/ops/tickets` — classify a support message and draft a reply.
- `POST /api/ops/records` — extract fields from business text and mark them for review.
- `POST /api/ops/leads` — draft a sales follow-up and store the next action.

See [`docs/RELAY_OPERATIONS.md`](./docs/RELAY_OPERATIONS.md) for request payloads, review behavior, storage details, and route semantics.

## Design principles

- **Human review first:** AI suggestions are stored as drafts or `needs_review` records.
- **Inspectable failure modes:** if the AI request is unavailable, deterministic fallbacks keep the workflow testable instead of failing silently.
- **Server-side credentials:** model and provider credentials never reach the browser.
- **Privacy by default:** use synthetic examples for demos; do not commit secrets, customer data, or uploaded files.
- **Small-team fit:** the workspace focuses on useful operational handoffs instead of pretending to replace a CRM, help desk, or email provider.

## Tech stack

TypeScript, React, Vite, Express, tRPC, Drizzle ORM, MySQL, Vitest, and server-side AI helpers.

## Validation commands

```bash
pnpm check      # TypeScript validation
pnpm test       # automated tests
pnpm build      # production client and server build
```

The original OTLP/eBPF and LLVM ingestion boundary remains documented in [`docs/INGESTION.md`](./docs/INGESTION.md).

## Security & License

- **CI verification:** [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) runs `pnpm check`, `pnpm test`, and `pnpm build` on every push and pull request to `main`.
- **Security policy:** see [`SECURITY.md`](./SECURITY.md) for prototype boundaries and reporting guidelines.
- **License:** [MIT License](./LICENSE).
