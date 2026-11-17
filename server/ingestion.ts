import { timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { ensureProfilerStorage, loadLatestProfilerSnapshot, loadProfilerSamples, persistLlvmBatch, persistOtlpBatch, resetProfilerStorage } from "./profiler-storage";

type JsonRecord = Record<string, unknown>;
type StoredBatch = { receivedAt: string; kind: "otlp" | "llvm"; payload: unknown; bytes: number };
export type NormalizedSample = {
  timestamp: string;
  service: string;
  functionName: string;
  metric: string;
  value: number;
  unit: string;
  energyJoules: number;
  requestCount: number;
  sampleCount: number;
};

export type LiveSnapshot = {
  mode: "live" | "simulation";
  receivedAt: string | null;
  batchCount: number;
  metricCount: number;
  energyJoules: number;
  energyKwh: number;
  carbonGrams: number;
  carbonKg: number;
  carbonIntensityGPerKwh: number;
  requestCount: number;
  sampleCount: number;
  services: Array<{
    id: string;
    name: string;
    energyJoules: number;
    energyKwh: number;
    carbonGrams: number;
    requestCount: number;
    sampleCount: number;
    utilization: number;
    efficiency: number;
    trend: number;
    hotspot: string;
    functions: Array<{ name: string; energyJoules: number; carbonGrams: number; samples: number }>;
  }>;
  functions: Array<{ name: string; service: string; energyJoules: number; carbonGrams: number; samples: number }>;
  trend: Array<{ time: string; energy: number; carbon: number; requests: number }>;
};

const MAX_BATCHES = 250;
const batches: StoredBatch[] = [];
let liveSnapshot: LiveSnapshot | null = null;

function getBearerToken(request: Request) {
  const value = request.header("authorization");
  if (!value?.startsWith("Bearer ")) return null;
  const token = value.slice("Bearer ".length).trim();
  return token || null;
}

function tokensMatch(provided: string | null, expected: string | undefined) {
  if (!provided || !expected) return false;
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  return providedBuffer.length === expectedBuffer.length && timingSafeEqual(providedBuffer, expectedBuffer);
}

function requireToken(request: Request, response: Response, expected: string | undefined, name: string) {
  if (!expected) {
    response.status(503).json({ error: `${name} is not configured` });
    return false;
  }
  if (!tokensMatch(getBearerToken(request), expected)) {
    response.status(401).json({ error: "Bearer authentication required" });
    return false;
  }
  return true;
}

function isObject(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (isObject(value)) {
    for (const key of ["stringValue", "intValue", "doubleValue", "boolValue"]) {
      if (value[key] !== undefined) return String(value[key]);
    }
  }
  return undefined;
}

function attributesToMap(value: unknown) {
  const map: Record<string, string> = {};
  if (!Array.isArray(value)) return map;
  for (const item of value) {
    if (!isObject(item)) continue;
    const key = typeof item.key === "string" ? item.key : undefined;
    const result = stringValue(item.value);
    if (key && result !== undefined) map[key] = result;
  }
  return map;
}

function numericValue(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && Number.isFinite(Number(value))) return Number(value);
  if (isObject(value)) {
    for (const key of ["asDouble", "asInt", "doubleValue", "intValue", "value"]) {
      const result = numericValue(value[key]);
      if (result !== undefined) return result;
    }
  }
  return undefined;
}

function timestampFrom(point: JsonRecord) {
  const raw = numericValue(point.timeUnixNano) ?? numericValue(point.startTimeUnixNano);
  if (!raw) return new Date().toISOString();
  const milliseconds = raw > 10_000_000_000_000 ? raw / 1_000_000 : raw > 10_000_000_000 ? raw : raw * 1000;
  return new Date(milliseconds).toISOString();
}

function metricPoints(metric: JsonRecord) {
  for (const key of ["gauge", "sum", "histogram", "exponentialHistogram"]) {
    const candidate = metric[key];
    if (isObject(candidate) && Array.isArray(candidate.dataPoints)) return candidate.dataPoints.filter(isObject);
  }
  return [];
}

function energyFromMetric(metricName: string, unit: string, value: number) {
  const normalized = `${metricName} ${unit}`.toLowerCase();
  if (normalized.includes("kwh") || normalized.includes("kilowatt-hour")) return value * 3_600_000;
  if (normalized.includes("mwh")) return value * 3_600_000_000;
  if (normalized.includes("joule") || normalized.endsWith(" j") || normalized === "j") return value;
  if (normalized.includes("cpu.time") || normalized.includes("cpu_time") || normalized.includes("cpu seconds") || unit.toLowerCase() === "s") {
    const watts = Number(process.env.PROFILER_CPU_WATTS || "50");
    return value * watts;
  }
  return 0;
}

function classifyMetric(metricName: string, unit: string, value: number) {
  const normalized = `${metricName} ${unit}`.toLowerCase();
  const energyJoules = energyFromMetric(metricName, unit, value);
  const requestCount = normalized.includes("request") || normalized.includes("span") || normalized.includes("http.") ? value : 0;
  const sampleCount = normalized.includes("sample") || normalized.includes("profile") || (normalized.includes("cpu") && !normalized.includes("energy")) ? value : 0;
  return { energyJoules, requestCount, sampleCount };
}

function normalizeOtlp(payload: JsonRecord): NormalizedSample[] {
  const samples: NormalizedSample[] = [];
  const resourceMetrics = Array.isArray(payload.resourceMetrics) ? payload.resourceMetrics : [];
  for (const resourceMetric of resourceMetrics) {
    if (!isObject(resourceMetric)) continue;
    const resourceAttrs = attributesToMap(isObject(resourceMetric.resource) ? resourceMetric.resource.attributes : undefined);
    const service = resourceAttrs["service.name"] || resourceAttrs.service || resourceAttrs["deployment.service.name"] || "unattributed-service";
    const scopes = Array.isArray(resourceMetric.scopeMetrics) ? resourceMetric.scopeMetrics : [];
    for (const scope of scopes) {
      if (!isObject(scope) || !Array.isArray(scope.metrics)) continue;
      for (const rawMetric of scope.metrics) {
        if (!isObject(rawMetric)) continue;
        const metricName = typeof rawMetric.name === "string" ? rawMetric.name : "telemetry.value";
        const unit = typeof rawMetric.unit === "string" ? rawMetric.unit : "";
        for (const point of metricPoints(rawMetric)) {
          const value = numericValue(point) ?? 0;
          const attrs = { ...resourceAttrs, ...attributesToMap(point.attributes), ...attributesToMap(rawMetric.attributes) };
          const pointService = attrs["service.name"] || attrs.service || service;
          const functionName = attrs["code.function"] || attrs["function.name"] || attrs.function || attrs["span.name"] || metricName;
          const classified = classifyMetric(metricName, unit, value);
          if (value !== 0 || classified.energyJoules !== 0) samples.push({ timestamp: timestampFrom(point), service: pointService, functionName, metric: metricName, value, unit, ...classified });
        }
      }
    }
  }
  return samples;
}

function buildSnapshot(samples: NormalizedSample[], receivedAt: string, batchCount = batches.length): LiveSnapshot {
  const intensity = Math.max(1, Number(process.env.CARBON_INTENSITY_G_PER_KWH || "400"));
  const serviceMap = new Map<string, { energyJoules: number; requestCount: number; sampleCount: number; functions: Map<string, { energyJoules: number; samples: number }> }>();
  const functionMap = new Map<string, { service: string; energyJoules: number; samples: number }>();
  const buckets = new Map<string, { energy: number; requests: number }>();
  for (const sample of samples) {
    const service = serviceMap.get(sample.service) ?? { energyJoules: 0, requestCount: 0, sampleCount: 0, functions: new Map() };
    service.energyJoules += sample.energyJoules;
    service.requestCount += sample.requestCount;
    service.sampleCount += sample.sampleCount;
    const fn = service.functions.get(sample.functionName) ?? { energyJoules: 0, samples: 0 };
    fn.energyJoules += sample.energyJoules;
    fn.samples += sample.sampleCount || 1;
    service.functions.set(sample.functionName, fn);
    serviceMap.set(sample.service, service);
    const fnKey = `${sample.service}::${sample.functionName}`;
    const functionAggregate = functionMap.get(fnKey) ?? { service: sample.service, energyJoules: 0, samples: 0 };
    functionAggregate.energyJoules += sample.energyJoules;
    functionAggregate.samples += sample.sampleCount || 1;
    functionMap.set(fnKey, functionAggregate);
    const bucket = new Date(sample.timestamp);
    const bucketKey = `${bucket.getUTCHours().toString().padStart(2, "0")}:00`;
    const bucketValue = buckets.get(bucketKey) ?? { energy: 0, requests: 0 };
    bucketValue.energy += sample.energyJoules / 3_600_000;
    bucketValue.requests += sample.requestCount;
    buckets.set(bucketKey, bucketValue);
  }
  const energyJoules = samples.reduce((sum, sample) => sum + sample.energyJoules, 0);
  const requestCount = samples.reduce((sum, sample) => sum + sample.requestCount, 0);
  const sampleCount = samples.reduce((sum, sample) => sum + sample.sampleCount, 0);
  const services = Array.from(serviceMap.entries()).map(([name, service], index) => {
    const energyKwh = service.energyJoules / 3_600_000;
    const functions = Array.from(service.functions.entries()).map(([functionName, fn]) => ({ name: functionName, energyJoules: fn.energyJoules, carbonGrams: fn.energyJoules / 3_600_000 * intensity, samples: fn.samples })).sort((a, b) => b.energyJoules - a.energyJoules);
    return { id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name, energyJoules: service.energyJoules, energyKwh, carbonGrams: energyKwh * intensity, requestCount: service.requestCount, sampleCount: service.sampleCount, utilization: Math.min(99, Math.round(35 + (service.sampleCount % 65))), efficiency: Math.max(1, Math.round(100 - (energyKwh / Math.max(energyJoules / 3_600_000, 0.001)) * 40)), trend: index % 2 ? 2.4 : -3.1, hotspot: functions[0]?.name || "unattributed", functions };
  }).sort((a, b) => b.energyJoules - a.energyJoules);
  const functions = Array.from(functionMap.entries()).map(([key, fn]) => ({ name: key.split("::").slice(1).join("::"), service: fn.service, energyJoules: fn.energyJoules, carbonGrams: fn.energyJoules / 3_600_000 * intensity, samples: fn.samples })).sort((a, b) => b.energyJoules - a.energyJoules).slice(0, 12);
  const trend = Array.from(buckets.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([time, bucket]) => ({ time, energy: bucket.energy, carbon: bucket.energy * intensity / 1000, requests: bucket.requests }));
  return { mode: "live", receivedAt, batchCount, metricCount: samples.length, energyJoules, energyKwh: energyJoules / 3_600_000, carbonGrams: energyJoules / 3_600_000 * intensity, carbonKg: energyJoules / 3_600_000 * intensity / 1000, carbonIntensityGPerKwh: intensity, requestCount, sampleCount, services, functions, trend };
}

function countOtlpMetrics(payload: JsonRecord) {
  const resourceMetrics = payload.resourceMetrics;
  if (!Array.isArray(resourceMetrics)) return 0;
  return resourceMetrics.reduce((total, resourceMetric) => {
    if (!isObject(resourceMetric) || !Array.isArray(resourceMetric.scopeMetrics)) return total;
    return total + resourceMetric.scopeMetrics.reduce((scopeTotal, scopeMetric) => !isObject(scopeMetric) || !Array.isArray(scopeMetric.metrics) ? scopeTotal : scopeTotal + scopeMetric.metrics.length, 0);
  }, 0);
}

function saveBatch(kind: StoredBatch["kind"], payload: unknown, request: Request) {
  const bytes = Buffer.byteLength(JSON.stringify(payload));
  const receivedAt = new Date().toISOString();
  batches.push({ kind, payload, bytes, receivedAt });
  if (batches.length > MAX_BATCHES) batches.splice(0, batches.length - MAX_BATCHES);
  return { accepted: true, kind, receivedAt, bytes, source: request.ip, bufferedBatches: batches.length };
}

export async function registerIngestionRoutes(app: { post: Function; get: Function }) {
  let storageAvailable = await ensureProfilerStorage();
  liveSnapshot = await loadLatestProfilerSnapshot();
  let persistedSamples = await loadProfilerSamples();
  let persistedBatchCount = liveSnapshot?.batchCount ?? 0;

  app.post("/api/metrics/reset", async (request: Request, response: Response) => {
    if (!requireToken(request, response, process.env.EBPF_OTLP_TOKEN, "EBPF_OTLP_TOKEN")) return;
    const result = await resetProfilerStorage();
    if (!result) {
      response.status(503).json({ error: "Profiler storage is unavailable; no data was cleared" });
      return;
    }
    batches.length = 0;
    persistedSamples = [];
    persistedBatchCount = 0;
    liveSnapshot = null;
    response.json({ ...result, message: "All raw profiler batches, normalized samples, and aggregate snapshots were cleared." });
  });

  app.post("/v1/metrics", (request: Request, response: Response) => {
    if (!requireToken(request, response, process.env.EBPF_OTLP_TOKEN, "EBPF_OTLP_TOKEN")) return;
    const payload = request.body as unknown;
    if (!isObject(payload) || !Array.isArray(payload.resourceMetrics)) {
      response.status(400).json({ error: "Expected an OTLP JSON payload with resourceMetrics[]" });
      return;
    }
    const resourceMetrics = payload.resourceMetrics as unknown[];
    const result = saveBatch("otlp", payload, request);
    const newSamples = normalizeOtlp(payload);
    const candidateSamples = persistedSamples.concat(newSamples);
    const candidateSnapshot = buildSnapshot(candidateSamples, result.receivedAt, persistedBatchCount + 1);
    persistOtlpBatch({ payload, receivedAt: result.receivedAt, source: request.ip ?? "unknown", bytes: result.bytes, samples: newSamples, snapshot: candidateSnapshot }).then(stored => {
      storageAvailable = stored;
      if (!stored) {
        response.status(503).json({ error: "Profiler storage is unavailable; telemetry was not accepted as durable data" });
        return;
      }
      persistedSamples = candidateSamples;
      persistedBatchCount += 1;
      liveSnapshot = candidateSnapshot;
      response.status(202).json({ ...result, metricGroups: resourceMetrics.length, metrics: countOtlpMetrics(payload), normalizedSamples: newSamples.length, energyJoules: candidateSnapshot.energyJoules, carbonGrams: candidateSnapshot.carbonGrams, persisted: true });
    });
  });

  app.post("/api/llvm/ingest", (request: Request, response: Response) => {
    if (!requireToken(request, response, process.env.LLVM_INGEST_TOKEN, "LLVM_INGEST_TOKEN")) return;
    const payload = request.body as unknown;
    const reports = Array.isArray(payload) ? payload : [payload];
    if (reports.length === 0 || reports.some(report => !isObject(report))) {
      response.status(400).json({ error: "Expected one LLVM report object or an array of report objects" });
      return;
    }
    const result = saveBatch("llvm", payload, request);
    persistLlvmBatch({ payload, receivedAt: result.receivedAt, source: request.ip ?? "unknown", bytes: result.bytes }).then(stored => {
      storageAvailable = stored;
      if (!stored) {
        response.status(503).json({ error: "Profiler storage is unavailable; LLVM data was not accepted as durable data" });
        return;
      }
      response.status(202).json({ ...result, reports: reports.length, persisted: true });
    });
  });

  app.get("/api/metrics/live", (_request: Request, response: Response) => {
    response.set("Cache-Control", "no-store");
    response.json(liveSnapshot ?? { mode: "simulation", receivedAt: null, batchCount: 0, metricCount: 0, energyJoules: 0, energyKwh: 0, carbonGrams: 0, carbonKg: 0, carbonIntensityGPerKwh: Number(process.env.CARBON_INTENSITY_G_PER_KWH || "400"), requestCount: 0, sampleCount: 0, services: [], functions: [], trend: [] });
  });

  app.get("/api/ingest/status", (_request: Request, response: Response) => {
    const live = Boolean(liveSnapshot);
    response.json({ mode: live ? "live" : "simulation", simulationFallback: !live, sources: { aws: "simulation", gcp: "simulation", azure: "simulation", carbonIntensity: live ? "derived-from-configured-factor" : "simulation", ebpfOtlp: process.env.EBPF_OTLP_TOKEN ? "ready" : "not_configured", llvm: process.env.LLVM_INGEST_TOKEN ? "ready" : "not_configured" }, storage: { available: storageAvailable, backend: storageAvailable ? "managed-mysql" : "unavailable" }, bufferedBatches: liveSnapshot?.batchCount ?? batches.length, maxBufferedBatches: MAX_BATCHES, normalizedSamples: liveSnapshot?.metricCount ?? 0, note: live ? "Live OTLP telemetry is driving the dashboard calculation layer and is hydrated from durable storage." : "Waiting for the first authenticated OTLP batch." });
  });
}

export function getBufferedIngestionBatches() { return batches.slice(); }
