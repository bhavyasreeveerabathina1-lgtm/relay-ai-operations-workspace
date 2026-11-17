import { eq, sql } from "drizzle-orm";
import { getDb } from "./db";
import { profilerBatches, profilerSamples, profilerSnapshots } from "../drizzle/schema";
import type { LiveSnapshot, NormalizedSample } from "./ingestion";

let initialized = false;
let initializing: Promise<boolean> | null = null;

const createTables = async () => {
  const db = await getDb();
  if (!db) return false;
  await db.execute(sql.raw(`CREATE TABLE IF NOT EXISTS profiler_batches (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kind ENUM('otlp', 'llvm') NOT NULL,
    received_at DATETIME(3) NOT NULL,
    source VARCHAR(255) NULL,
    bytes INT NOT NULL,
    payload LONGTEXT NOT NULL,
    INDEX profiler_batches_received_at_idx (received_at)
  )`));
  await db.execute(sql.raw(`CREATE TABLE IF NOT EXISTS profiler_samples (
    id INT AUTO_INCREMENT PRIMARY KEY,
    batch_id INT NOT NULL,
    sample_timestamp VARCHAR(40) NOT NULL,
    service VARCHAR(255) NOT NULL,
    function_name VARCHAR(255) NOT NULL,
    metric VARCHAR(255) NOT NULL,
    unit VARCHAR(64) NOT NULL,
    value DOUBLE NOT NULL,
    energy_joules DOUBLE NOT NULL,
    request_count DOUBLE NOT NULL,
    sample_count DOUBLE NOT NULL,
    INDEX profiler_samples_batch_id_idx (batch_id),
    INDEX profiler_samples_service_idx (service),
    INDEX profiler_samples_function_idx (function_name)
  )`));
  await db.execute(sql.raw(`CREATE TABLE IF NOT EXISTS profiler_snapshots (
    id INT AUTO_INCREMENT PRIMARY KEY,
    snapshot_key VARCHAR(32) NOT NULL UNIQUE,
    received_at DATETIME(3) NOT NULL,
    batch_count INT NOT NULL,
    metric_count INT NOT NULL,
    snapshot_json LONGTEXT NOT NULL
  )`));
  return true;
};

export async function ensureProfilerStorage() {
  if (initialized) return true;
  if (!initializing) {
    initializing = createTables()
      .then(result => {
        initialized = result;
        return result;
      })
      .catch(error => {
        console.error("[ProfilerStorage] Initialization failed:", error);
        return false;
      });
  }
  return initializing;
}

export async function persistOtlpBatch(input: {
  payload: unknown;
  receivedAt: string;
  source: string;
  bytes: number;
  samples: NormalizedSample[];
  snapshot: LiveSnapshot;
}) {
  if (!await ensureProfilerStorage()) return false;
  const db = await getDb();
  if (!db) return false;
  try {
    await db.transaction(async tx => {
      const inserted = await tx.insert(profilerBatches).values({
        kind: "otlp",
        receivedAt: new Date(input.receivedAt),
        source: input.source,
        bytes: input.bytes,
        payload: JSON.stringify(input.payload),
      }).$returningId();
      const batchId = Number(inserted[0]?.id);
      if (!Number.isFinite(batchId)) throw new Error("Profiler batch insert did not return an id");
      if (input.samples.length) {
        await tx.insert(profilerSamples).values(input.samples.map(sample => ({
          batchId,
          sampleTimestamp: sample.timestamp,
          service: sample.service,
          functionName: sample.functionName,
          metric: sample.metric,
          unit: sample.unit,
          value: sample.value,
          energyJoules: sample.energyJoules,
          requestCount: sample.requestCount,
          sampleCount: sample.sampleCount,
        })));
      }
      await tx.insert(profilerSnapshots).values({
        snapshotKey: "latest",
        receivedAt: new Date(input.receivedAt),
        batchCount: input.snapshot.batchCount,
        metricCount: input.snapshot.metricCount,
        snapshotJson: JSON.stringify(input.snapshot),
      }).onDuplicateKeyUpdate({
        set: {
          receivedAt: new Date(input.receivedAt),
          batchCount: input.snapshot.batchCount,
          metricCount: input.snapshot.metricCount,
          snapshotJson: JSON.stringify(input.snapshot),
        },
      });
    });
    return true;
  } catch (error) {
    console.error("[ProfilerStorage] Failed to persist OTLP batch:", error);
    return false;
  }
}

export async function persistLlvmBatch(input: { payload: unknown; receivedAt: string; source: string; bytes: number }) {
  if (!await ensureProfilerStorage()) return false;
  const db = await getDb();
  if (!db) return false;
  try {
    await db.insert(profilerBatches).values({
      kind: "llvm",
      receivedAt: new Date(input.receivedAt),
      source: input.source,
      bytes: input.bytes,
      payload: JSON.stringify(input.payload),
    });
    return true;
  } catch (error) {
    console.error("[ProfilerStorage] Failed to persist LLVM batch:", error);
    return false;
  }
}

export async function loadLatestProfilerSnapshot() {
  if (!await ensureProfilerStorage()) return null;
  const db = await getDb();
  if (!db) return null;
  try {
    const rows = await db.select().from(profilerSnapshots).where(eq(profilerSnapshots.snapshotKey, "latest")).limit(1);
    if (!rows[0]?.snapshotJson) return null;
    return JSON.parse(rows[0].snapshotJson) as LiveSnapshot;
  } catch (error) {
    console.error("[ProfilerStorage] Failed to load latest snapshot:", error);
    return null;
  }
}

export async function loadProfilerSamples(): Promise<NormalizedSample[]> {
  if (!await ensureProfilerStorage()) return [];
  const db = await getDb();
  if (!db) return [];
  try {
    const rows = await db.select().from(profilerSamples);
    return rows.map(row => ({
      timestamp: row.sampleTimestamp,
      service: row.service,
      functionName: row.functionName,
      metric: row.metric,
      unit: row.unit,
      value: row.value,
      energyJoules: row.energyJoules,
      requestCount: row.requestCount,
      sampleCount: row.sampleCount,
    }));
  } catch (error) {
    console.error("[ProfilerStorage] Failed to load normalized samples:", error);
    return [];
  }
}

export async function resetProfilerStorage() {
  if (!await ensureProfilerStorage()) return null;
  const db = await getDb();
  if (!db) return null;
  try {
    await db.transaction(async tx => {
      await tx.delete(profilerSamples);
      await tx.delete(profilerSnapshots);
      await tx.delete(profilerBatches);
    });
    return { cleared: true, backend: "managed-mysql" } as const;
  } catch (error) {
    console.error("[ProfilerStorage] Failed to reset profiler storage:", error);
    return null;
  }
}

export async function getProfilerStorageStatus() {
  const available = await ensureProfilerStorage();
  return { available, backend: available ? "managed-mysql" : "unavailable" } as const;
}
