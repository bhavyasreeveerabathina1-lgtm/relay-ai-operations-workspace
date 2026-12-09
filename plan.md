# AI operations workspace

## Product direction

Turn the existing profiler shell into a focused operations app for small and mid-sized companies that want to use AI without learning AI tooling. The first release covers three concrete jobs: customer support triage and reply drafting, unstructured data capture into structured records, and sales follow-up drafting.

The app will not seed demo rows. A company can paste a real customer message, lead note, invoice, order, or meeting note into the workspace, or send the same data through JSON API routes. AI acts on those records and the managed MySQL database stores the source text, extracted fields, classifications, and drafts.

## Implementation

- `server/ops-storage.ts` owns idempotent table creation and CRUD for tickets, leads, and captured records.
- `server/ops-ai.ts` calls the built-in low-cost `gemini-3.5-flash-lite` model for structured triage, extraction, and follow-up drafting. Every call has a deterministic fallback so record creation still returns a useful result if the model is unavailable.
- `server/ops.ts` exposes `GET /api/ops/overview`, `POST /api/ops/tickets`, `POST /api/ops/leads`, and `POST /api/ops/records`.
- `server/_core/index.ts` registers the operations routes before the static/Vite handler.
- `drizzle/schema.ts` records the persistent table shapes for the managed MySQL database.
- `client/src/pages/Home.tsx` becomes a single responsive workspace with navigation between command center, support inbox, data capture, and follow-ups. It polls the overview endpoint and submits real form data to the server.
- `client/src/index.css` replaces the compiler dashboard palette with a warm paper-and-ink operations interface.
- `client/public/manus-routes.json` keeps the root route title aligned with the new app.

## Design

Three possible styles were considered: **quiet service desk** (0.08), **warm back-office studio** (0.06), and **bright CRM utility** (0.07). The chosen direction is **warm back-office studio**.

- **Design movement:** editorial service tooling with a calm dark-green rail and paper-colored work surface.
- **Core principles:** show the next action first; keep source text beside AI output; make empty states useful; separate automation from approval.
- **Color philosophy:** deep green signals trust and control; paper surfaces keep dense operations work easy to scan; coral and amber call attention to human decisions rather than decoration.
- **Layout paradigm:** a persistent left rail anchors navigation while the main canvas uses a lead task panel, short metric strip, and split source/output views.
- **Signature elements:** numbered work queues, small status capsules, and a vertical “AI did / you decide” activity line.
- **Interaction philosophy:** every AI action produces an editable draft or field set. The user can copy, edit, or ignore it.
- **Animation:** restrained slide-in for panels and a short pulse on live workspace status; no looping decoration.
- **Typography system:** a humanist sans for reading and a compact mono face for labels, statuses, and record IDs.
- **Brand essence:** Relay is the AI workbench for teams that need work moved forward, not another AI playground. Personality: calm, practical, accountable.
- **Brand voice:** “Give Relay the raw message. Get a clear next step.” and “AI prepares the work. Your team approves the outcome.”
- **Wordmark & logo:** a compact R-shaped relay mark made from two offset rounded bars beside the word `relay`.
- **Signature brand color:** deep bottle green `#173a33`.
