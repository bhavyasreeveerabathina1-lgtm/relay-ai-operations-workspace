# Carbon & Energy Profiler — Implementation Plan

## Scope

Build the first release of an engineering-focused web dashboard for a compiler-level carbon and energy profiler for cloud microservices. The app will use representative demo data in the browser and present a clear boundary for future static-analysis and eBPF ingestion. The Blueprint is the approved plan and includes overview, service inventory, service detail, topology, compiler findings, filters, baseline-vs-optimized comparison, methodology/provenance, and extensible ingestion boundaries.

## Product shape

The app is a single-page analysis workspace with persistent left navigation and a compact command bar. The primary route is `/`, with view state switching between Overview, Services, Topology, Findings, Compare, and Methodology. Demo data is modeled in typed constants so a future API or collector can replace it without redesigning the UI. The current implementation is intentionally read-only and safe to explore: filters and run selectors update the visualized view; findings and service rows open detail context; compare mode shows projected deltas; methodology explains assumptions and provenance.

## Implementation approach

- React + TypeScript in the existing web-db-user starter.
- `Home.tsx` owns the demo domain model and interaction state to keep the first slice easy to extend into tRPC-backed queries.
- Recharts renders energy/carbon trend visuals; Lucide supplies interface icons.
- Tailwind utility classes plus custom CSS in `index.css` create the distinctive dark graphite / signal-lime visual system.
- No new image assets are needed: this is an internal engineering tool, so information density and diagrams are more useful than decorative artwork.
- `server:true` remains enabled for the supplied health endpoint and future ingestion API boundaries; no database-backed persistence is required for the demo slice.
- `public/manus-routes.json` declares the single page route for preview and publication tooling.
- `app.config.ts` carries a durable quoted logo URL placeholder using a data URI-free external mark is not available; the app itself uses a CSS/SVG wordmark and does not depend on a platform logo for runtime.

## Design direction

### Alternatives considered

1. **Terminal Observatory** — an editorial, dark-mode operations console with fluorescent telemetry accents. Probability: 0.07.
2. **Carbon Ledger** — a light, finance-like sustainability reporting suite with restrained charts. Probability: 0.06.
3. **Compiler Field Manual** — a dark graphite engineering notebook with bright signal markers, monospace metadata, and diagrammatic panels. Probability: 0.05.

### Chosen: Compiler Field Manual

- **Design Movement:** Swiss International Style interpreted through terminal observability tooling and systems-programming documentation.
- **Core Principles:** evidence before decoration; energy and carbon are first-class metrics; every insight is traceable to a service or code region; dense information is separated by generous rhythm and strong alignment.
- **Color Philosophy:** graphite and ink create a quiet lab surface; acid chartreuse is the ownable “signal” color for efficiency wins; amber and coral flag risk without turning the screen into a warning dashboard; cool blue is reserved for infrastructure context.
- **Layout Paradigm:** a fixed rail anchors the tool taxonomy while the main canvas uses asymmetric editorial bands: a lead metric strip, a wide trend field, and stacked evidence panels rather than uniform cards.
- **Signature Elements:** a vertical “LIVE TRACE” rail label, tiny telemetry ticks around key metrics, and diagonal route connectors in the topology view.
- **Interaction Philosophy:** controls behave like analysis instruments, not marketing CTAs. Selection is explicit, state changes are immediate, and every metric includes a small contextual label or delta.
- **Animation:** use brief 150–220ms opacity/translate transitions for view changes and hover reveals; chart pulses should be subtle and never distract from numeric reading.
- **Typography System:** IBM Plex Sans for operational copy and IBM Plex Mono for values, labels, IDs, and code-region references. Strong uppercase micro-labels carry the “field manual” tone.
- **Brand Essence:** a compiler-aware lens for measuring cloud efficiency before it becomes infrastructure spend; precise, grounded, actionable. Personality: forensic, candid, catalytic.
- **Brand Voice:** headlines name the engineering question (“Where does the watt go?”); microcopy is direct and evidence-led (“Estimate from 12.4M samples” / “Trace the hot path”).
- **Wordmark & Logo:** a compact `C→` glyph made from a bracket, arrow, and pulse line beside the wordmark `carbonprof`.
- **Signature Brand Color:** signal lime `#c8f169`, used for positive deltas, active state, and the profiler mark.

## Project structure

- `client/src/pages/Home.tsx`: complete dashboard shell, demo domain data, filters, charts, topology, findings, comparisons, and methodology views.
- `client/src/index.css`: global palette, typography, panel treatments, responsive behavior, and signature field-manual motifs.
- `client/src/App.tsx`: route composition and theme provider.
- `client/public/manus-routes.json`: current page route manifest.
- `server/_core/index.ts`: existing health endpoint and future API host.
- `drizzle/schema.ts` / `server/db.ts`: existing persistence seams, untouched in the demo slice.

## Delivery shape

The dev server runs on port 3000 using the existing `pnpm dev` command. Validation consists of TypeScript diagnostics, `pnpm check`, `pnpm build`, a route-manifest HTTP check, and a local health check after startup. The release is a polished demo-ready analysis workspace rather than a fake connected collector; its provenance panel explicitly marks the data as representative.
