/**
 * Persistent ATC tool wear & spindle-hour tracker (local-first).
 * Tracks cumulative linear cutting distance (m) and spindle runtime (min) per
 * machine profile + tool number against a configurable resharpen threshold.
 */

export interface ToolWearRecord {
  cutMeters: number;
  runtimeMin: number;
  serviceThresholdMeters: number;
  lastServicedAt: number;
}

const WEAR_KEY = "cnc-tool-wear-v1";
const DEFAULT_THRESHOLD_M = 250;

function readAll(): Record<string, ToolWearRecord> {
  try {
    const raw = localStorage.getItem(WEAR_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, ToolWearRecord>) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(map: Record<string, ToolWearRecord>): void {
  try {
    localStorage.setItem(WEAR_KEY, JSON.stringify(map));
  } catch (err) {
    console.warn("[toolWear] failed persisting wear log", err);
  }
}

export function toolWearKey(profileId: string, toolNumber: number): string {
  return `${profileId}:T${toolNumber}`;
}

export function getToolWear(profileId: string, toolNumber: number): ToolWearRecord {
  const rec = readAll()[toolWearKey(profileId, toolNumber)];
  if (!rec) {
    return {
      cutMeters: 0,
      runtimeMin: 0,
      serviceThresholdMeters: DEFAULT_THRESHOLD_M,
      lastServicedAt: Date.now(),
    };
  }
  return {
    cutMeters: Math.max(0, Number(rec.cutMeters) || 0),
    runtimeMin: Math.max(0, Number(rec.runtimeMin) || 0),
    serviceThresholdMeters: Math.max(10, Number(rec.serviceThresholdMeters) || DEFAULT_THRESHOLD_M),
    lastServicedAt: Number(rec.lastServicedAt) || Date.now(),
  };
}

export function recordToolWear(
  profileId: string,
  toolNumber: number,
  addCutMeters: number,
  addRuntimeMin: number,
): ToolWearRecord {
  const all = readAll();
  const key = toolWearKey(profileId, toolNumber);
  const current = getToolWear(profileId, toolNumber);
  const next: ToolWearRecord = {
    ...current,
    cutMeters: Math.round((current.cutMeters + Math.max(0, addCutMeters)) * 10) / 10,
    runtimeMin: Math.round((current.runtimeMin + Math.max(0, addRuntimeMin)) * 10) / 10,
  };
  all[key] = next;
  writeAll(all);
  return next;
}

export function setToolServiceThreshold(profileId: string, toolNumber: number, meters: number): ToolWearRecord {
  const all = readAll();
  const key = toolWearKey(profileId, toolNumber);
  const current = getToolWear(profileId, toolNumber);
  const next: ToolWearRecord = {
    ...current,
    serviceThresholdMeters: Math.max(10, Math.round(meters) || DEFAULT_THRESHOLD_M),
  };
  all[key] = next;
  writeAll(all);
  return next;
}

export function resetToolWearAfterService(profileId: string, toolNumber: number): ToolWearRecord {
  const all = readAll();
  const key = toolWearKey(profileId, toolNumber);
  const current = getToolWear(profileId, toolNumber);
  const next: ToolWearRecord = {
    cutMeters: 0,
    runtimeMin: 0,
    serviceThresholdMeters: current.serviceThresholdMeters,
    lastServicedAt: Date.now(),
  };
  all[key] = next;
  writeAll(all);
  return next;
}

export function toolWearPercent(record: ToolWearRecord): number {
  return Math.min(100, Math.round((record.cutMeters / Math.max(1, record.serviceThresholdMeters)) * 100));
}
