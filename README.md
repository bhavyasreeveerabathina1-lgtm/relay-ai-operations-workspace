# Relay AI operations workspace

Relay helps non-technical teams turn real customer messages, business documents, and sales notes into reviewable work. It provides support triage and reply drafting, data capture from messy text or local files, and sales follow-up drafting. The workspace starts empty and does not rely on seeded demo rows.

- `pnpm dev`: start the development server on port 3000.
- `pnpm build`: build the React client and bundled Express server.
- `pnpm start`: serve the production build.
- `pnpm check`: run TypeScript validation.
- `pnpm test`: run application tests.
- `pnpm db:migrate` / `pnpm db:push`: manage Drizzle schema changes when needed.

The Relay operations API is available at:

- `GET /api/ops/overview`
- `POST /api/ops/tickets`
- `POST /api/ops/records`
- `POST /api/ops/leads`

Operations data is stored in managed MySQL tables created idempotently at server startup. Existing compiler and eBPF profiler tables are preserved. The server uses the built-in `gemini-3.5-flash-lite` model for triage, extraction, and drafting, with deterministic fallbacks when an AI request is unavailable. The browser never receives model or provider credentials.

See [docs/RELAY_OPERATIONS.md](docs/RELAY_OPERATIONS.md) for payloads, review behavior, and storage details. The original OTLP/eBPF and LLVM ingestion boundary remains documented in [docs/INGESTION.md](docs/INGESTION.md).

Platform login, storage, payments, and service contracts live in the shared Webdev references. `server/_core/publicConfig.ts` exposes only named public runtime values, while private keys stay server-side.
