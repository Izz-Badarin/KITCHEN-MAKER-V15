import type { NestGroup } from "./nesting";

export interface SavedNestingSnapshot {
  groups: NestGroup[];
  partsSig: string;
  settingsSig: string;
  matKey: string;
  savedAt: number;
  skipNestSig?: string;
}

const STORAGE_PREFIX = "ccd_saved_nesting_v1::";
const memoryCache = new Map<string, SavedNestingSnapshot>();

function storageKey(scope: string): string {
  return `${STORAGE_PREFIX}${scope || "default"}`;
}

export function getSavedNesting(scope = "default"): SavedNestingSnapshot | null {
  const key = scope || "default";
  const inMem = memoryCache.get(key);
  if (inMem) return inMem;
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(storageKey(key));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedNestingSnapshot>;
    if (!parsed || !Array.isArray(parsed.groups) || parsed.groups.length === 0) return null;
    const snap: SavedNestingSnapshot = {
      groups: parsed.groups as NestGroup[],
      partsSig: typeof parsed.partsSig === "string" ? parsed.partsSig : "",
      settingsSig: typeof parsed.settingsSig === "string" ? parsed.settingsSig : "",
      matKey: typeof parsed.matKey === "string" ? parsed.matKey : "all",
      savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : Date.now(),
      ...(typeof parsed.skipNestSig === "string" ? { skipNestSig: parsed.skipNestSig } : {}),
    };
    memoryCache.set(key, snap);
    return snap;
  } catch {
    return null;
  }
}

export interface SaveNestingResult {
  persisted: boolean;
  bytes: number;
  reason?: string;
}

export function saveNestingSnapshot(scope: string, snapshot: SavedNestingSnapshot): SaveNestingResult {
  const key = scope || "default";
  memoryCache.set(key, snapshot);
  if (typeof window === "undefined" || !window.localStorage) {
    return { persisted: false, bytes: 0, reason: "Browser storage unavailable" };
  }
  let serialized = "";
  try {
    serialized = JSON.stringify(snapshot);
    window.localStorage.setItem(storageKey(key), serialized);
    return { persisted: true, bytes: serialized.length };
  } catch (err) {
    // Quota exceeded or storage disabled — keep snapshot safely in memory for the session
    // and report failure so the UI warns the user instead of silently reverting on reload.
    const msg = err instanceof Error ? err.message : "Storage quota exceeded";
    return { persisted: false, bytes: serialized.length, reason: msg };
  }
}

export function clearSavedNesting(scope = "default"): void {
  const key = scope || "default";
  memoryCache.delete(key);
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.removeItem(storageKey(key));
  } catch {
    // ignore storage failures
  }
}
