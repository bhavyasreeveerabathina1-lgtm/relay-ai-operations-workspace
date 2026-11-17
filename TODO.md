# Carbon & Energy Profiler — Delivery Outcomes

## 1. Engineering overview dashboard

- [x] Provide a demo-data overview dashboard summarizing total estimated energy use, carbon emissions, workload activity, and optimization potential.
- [x] Show a time-series energy/carbon trend and recent profiling run context.
- [x] Make the selected time range, environment, and baseline run visible in the command bar.

## 2. Microservice inventory and detail context

- [x] Provide a microservice inventory with service-level energy, carbon, utilization, efficiency, and trend indicators.
- [x] Support sorting the service inventory by name, energy, carbon, utilization, and efficiency.
- [x] Let an engineer select a service and inspect workload metrics, hot paths, and contribution to system totals.

## 3. Distributed topology

- [x] Provide a system topology view that communicates service relationships.
- [x] Highlight energy- or carbon-intensive paths across the distributed workload.
- [x] Identify the selected service and show route-level context in the topology legend.

## 4. Compiler-level findings

- [x] Show optimization findings linked to affected services or code regions.
- [x] Include estimated impact, severity, engineering rationale, and an actionable trace affordance.
- [x] Include a summary of the highest-impact optimization opportunity.

## 5. Comparative analysis

- [x] Provide a comparison workspace for evaluating baseline and optimized runs side by side.
- [x] Show projected energy, carbon, and latency deltas with readable before/after values.
- [x] Explain the compiler or runtime change behind the projected result.

## 6. Methodology and provenance

- [x] Explain estimation assumptions, carbon-intensity inputs, metric definitions, and demo-data status.
- [x] Make the data-source boundary explicit for a future custom static-analysis tool or eBPF-based telemetry collector.
- [x] Keep the current slice safe and inspectable without implying that demo values are live production measurements.

## 7. Project delivery hygiene

- [x] Serve a route manifest for the complete current page route set.
- [x] Keep the interface responsive and keyboard-friendly for common controls.
- [x] Keep AWS, GCP, Azure, and Electricity Maps in simulation fallback mode by default when provider credentials are placeholders.
- [x] Expose authenticated `POST /v1/metrics` for OTLP/eBPF JSON batches using `EBPF_OTLP_TOKEN`.
- [x] Expose authenticated `POST /api/llvm/ingest` for LLVM/static-analysis JSON reports using `LLVM_INGEST_TOKEN`.
- [x] Expose `GET /api/ingest/status` without secret values so the dashboard can show simulation versus live mode.
- [x] Normalize accepted OTLP/eBPF metric points into Joules, kWh, gCO₂e, service aggregates, function hotspots, and time-series buckets.
- [x] Expose `GET /api/metrics/live` and switch the dashboard from simulation fallback to live mode after the first accepted OTLP batch.
- [x] Drive dashboard energy, carbon, service, trend, and function-level profiler charts from the normalized live snapshot.
- [x] Persist raw OTLP/eBPF batches, normalized samples, and latest service/function aggregate snapshots in the managed database.
- [x] Hydrate `GET /api/metrics/live` from durable storage before the server accepts traffic, and extend existing totals when new batches arrive after restart.
- [x] Add authenticated `POST /api/metrics/reset` using `EBPF_OTLP_TOKEN` to clear raw batches, normalized samples, aggregate snapshots, and in-memory live state.
- [ ] Connect provider-specific metric adapters after target AWS, GCP, Azure, and Electricity Maps resource identifiers are confirmed.
