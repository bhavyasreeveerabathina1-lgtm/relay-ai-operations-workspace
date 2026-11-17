# Live ingestion boundary

The dashboard remains in simulation mode by default. AWS, GCP, Azure, and Electricity Maps values are not fetched until the application is explicitly switched to live provider adapters with `PROFILER_DATA_MODE=live`. This prevents placeholder credentials from being interpreted as production data.

## OTLP metrics

Send OTLP/HTTP JSON to `POST /v1/metrics` with an `Authorization: Bearer <EBPF_OTLP_TOKEN>` header. The payload must contain the standard `resourceMetrics` array. The server returns `202 Accepted` with the received batch size, resource-group count, metric count, and an in-memory buffer count.

Example shape:

```json
{
  "resourceMetrics": [
    {
      "resource": { "attributes": [{ "key": "service.name", "value": { "stringValue": "checkout-core" } }] },
      "scopeMetrics": [
        {
          "scope": { "name": "ebpf-profiler" },
          "metrics": [{ "name": "cpu.residency", "sum": { "dataPoints": [] } }]
        }
      ]
    }
  ]
}
```

Each accepted OTLP batch is normalized immediately. Joule/kWh metrics are used directly; CPU-time metrics are converted with `PROFILER_CPU_WATTS` (50 W by default). Carbon is derived from `CARBON_INTENSITY_G_PER_KWH` (400 gCO₂e/kWh by default). `service.name`, `code.function`, `function.name`, `function`, and `span.name` attributes populate service and function aggregates. The raw payload is stored in `profiler_batches`, each normalized point is stored in `profiler_samples`, and the latest aggregate is stored as JSON in `profiler_snapshots`. Startup hydrates the latest snapshot and all normalized samples before the server begins listening, so later batches extend the durable totals rather than replacing them.

## LLVM reports

Send one report object or an array of report objects to `POST /api/llvm/ingest` with an `Authorization: Bearer <LLVM_INGEST_TOKEN>` header. Reports are accepted as JSON and buffered with a `202 Accepted` response. The endpoint intentionally leaves report-specific fields open so a custom LLVM pass can evolve its schema without changing the transport boundary.

## Reset

`POST /api/metrics/reset` uses the same `Authorization: Bearer <EBPF_OTLP_TOKEN>` header as OTLP ingestion. It clears raw profiler batches, normalized samples, and aggregate snapshots from the managed database and resets the in-process live state. The endpoint is intentionally not called during deployment or testing; invoke it only when you explicitly want a clean recording window.

## Status

`GET /api/ingest/status` is unauthenticated and returns the current mode and readiness of the two ingestion tokens. It never returns secret values. The UI polls `GET /api/metrics/live` every three seconds and labels the header `live sources` as soon as an authenticated OTLP batch has been accepted. Before the first batch, it stays in simulation fallback mode. The live snapshot drives the energy, carbon, service, trend, and function-profiler charts.

The project uses the managed MySQL database through Drizzle because published containers have ephemeral filesystems; a local SQLite file would not survive instance replacement or be shared across concurrent instances. If storage is unavailable, ingestion returns `503` instead of reporting a batch as durably accepted.

## Provider adapters

The project stores read-only configuration for Electricity Maps, AWS CloudWatch, Google Cloud Monitoring, and Azure Monitor. Their provider APIs require separate account scopes and metric mappings, so the dashboard keeps those adapters disabled until real non-placeholder credentials and the target resource/metric identifiers are confirmed. This avoids silently presenting unrelated provider metrics as profiler measurements.
