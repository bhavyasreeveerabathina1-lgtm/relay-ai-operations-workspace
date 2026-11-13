import { timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";

type JsonRecord = Record<string, unknown>;

type StoredBatch = {
  receivedAt: string;
  kind: "otlp" | "llvm";
  payload: unknown;
  bytes: number;
};

const MAX_BATCHES = 250;
const batches: StoredBatch[] = [];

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

function countOtlpMetrics(payload: JsonRecord) {
  const resourceMetrics = payload.resourceMetrics;
  if (!Array.isArray(resourceMetrics)) return 0;
  return resourceMetrics.reduce((total, resourceMetric) => {
    if (!isObject(resourceMetric) || !Array.isArray(resourceMetric.scopeMetrics)) return total;
    return total + resourceMetric.scopeMetrics.reduce((scopeTotal, scopeMetric) => {
      if (!isObject(scopeMetric) || !Array.isArray(scopeMetric.metrics)) return scopeTotal;
      return scopeTotal + scopeMetric.metrics.length;
    }, 0);
  }, 0);
}

function saveBatch(kind: StoredBatch["kind"], payload: unknown, request: Request) {
  const bytes = Buffer.byteLength(JSON.stringify(payload));
  batches.push({ kind, payload, bytes, receivedAt: new Date().toISOString() });
  if (batches.length > MAX_BATCHES) batches.splice(0, batches.length - MAX_BATCHES);
  return {
    accepted: true,
    kind,
    receivedAt: batches[batches.length - 1].receivedAt,
    bytes,
    source: request.ip,
    bufferedBatches: batches.length,
  };
}

export function registerIngestionRoutes(app: { post: Function; get: Function }) {
  app.post("/v1/metrics", (request: Request, response: Response) => {
    if (!requireToken(request, response, process.env.EBPF_OTLP_TOKEN, "EBPF_OTLP_TOKEN")) return;
    const payload = request.body as unknown;
    if (!isObject(payload) || !Array.isArray(payload.resourceMetrics)) {
      response.status(400).json({ error: "Expected an OTLP JSON payload with resourceMetrics[]" });
      return;
    }
    const result = saveBatch("otlp", payload, request);
    response.status(202).json({ ...result, metricGroups: payload.resourceMetrics.length, metrics: countOtlpMetrics(payload) });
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
    response.status(202).json({ ...result, reports: reports.length });
  });

  app.get("/api/ingest/status", (_request: Request, response: Response) => {
    response.json({
      mode: process.env.PROFILER_DATA_MODE === "live" ? "live" : "simulation",
      simulationFallback: process.env.PROFILER_DATA_MODE !== "live",
      sources: {
        aws: "simulation",
        gcp: "simulation",
        azure: "simulation",
        carbonIntensity: "simulation",
        ebpfOtlp: process.env.EBPF_OTLP_TOKEN ? "ready" : "not_configured",
        llvm: process.env.LLVM_INGEST_TOKEN ? "ready" : "not_configured",
      },
      bufferedBatches: batches.length,
      maxBufferedBatches: MAX_BATCHES,
      note: "Cloud and carbon connectors remain in simulation mode until explicitly switched to live provider adapters.",
    });
  });
}

export function getBufferedIngestionBatches() {
  return batches.slice();
}
