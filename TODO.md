# AI operations workspace

Current prototype checklist (updated 2026-12-23):

- [x] Replace the carbon profiler home screen with a warm back-office workspace for support, capture, and sales follow-ups.
- [x] Persist real customer-support tickets, including source message, AI category, priority, sentiment, summary, and editable reply draft.
- [x] Persist real leads and follow-up context, with an AI-generated next-step draft.
- [x] Persist real unstructured records and AI-extracted fields from pasted or uploaded text.
- [x] Expose server routes for overview reads and ticket, lead, and record creation (`/api/ops/overview`, `/api/ops/tickets`, `/api/ops/leads`, `/api/ops/records`).
- [x] Use the built-in low-cost AI model for triage, extraction, and drafting with deterministic fallbacks when AI is unavailable.
- [x] Keep the app free of seeded demo rows and make empty states explain how to add real company data.
- [x] Verify TypeScript (`pnpm check`), automated tests (`pnpm test`), and production build (`pnpm build`) in GitHub Actions CI.
- [x] Update the project documentation (`README.md`, `docs/DEMO.md`, `docs/RELAY_OPERATIONS.md`, `SECURITY.md`) and publish on `main`.
