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

The current release accepts and bounds the stream in memory so the transport can be validated safely. Persisted profiling runs and metric-to-service normalization are the next data-plane step.

## LLVM reports

Send one report object or an array of report objects to `POST /api/llvm/ingest` with an `Authorization: Bearer <LLVM_INGEST_TOKEN>` header. Reports are accepted as JSON and buffered with a `202 Accepted` response. The endpoint intentionally leaves report-specific fields open so a custom LLVM pass can evolve its schema without changing the transport boundary.

## Status

`GET /api/ingest/status` is unauthenticated and returns the current mode and readiness of the two ingestion tokens. It never returns secret values. The UI reads this endpoint and labels the header `simulation fallback` unless `PROFILER_DATA_MODE=live` is set.

## Provider adapters

The project stores read-only configuration for Electricity Maps, AWS CloudWatch, Google Cloud Monitoring, and Azure Monitor. Their provider APIs require separate account scopes and metric mappings, so the dashboard keeps those adapters disabled until real non-placeholder credentials and the target resource/metric identifiers are confirmed. This avoids silently presenting unrelated provider metrics as profiler measurements.
