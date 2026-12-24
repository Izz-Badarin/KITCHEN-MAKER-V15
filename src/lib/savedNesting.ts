import type { NestGroup } from "./nesting";
import { idbGet, idbRemove, idbSet } from "./storage";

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
const idbHydrationInFlight = new Map<string, Promise<SavedNestingSnapshot | null>>();

function storageKey(scope: string): string {
  return `${STORAGE_PREFIX}${scope || "default"}`;
}

function normalizeSnapshot(raw: unknown): SavedNestingSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const parsed = raw as Partial<SavedNestingSnapshot>;
  if (!Array.isArray(parsed.groups) || parsed.groups.length === 0) return null;
  return {
    groups: parsed.groups as NestGroup[],
    partsSig: typeof parsed.partsSig === "string" ? parsed.partsSig : "",
    settingsSig: typeof parsed.settingsSig === "string" ? parsed.settingsSig : "",
    matKey: typeof parsed.matKey === "string" ? parsed.matKey : "all",
    savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : Date.now(),
    ...(typeof parsed.skipNestSig === "string" ? { skipNestSig: parsed.skipNestSig } : {}),
  };
}

/**
 * Synchronous read from memory cache or legacy localStorage.
 * For large 700+ part snapshots persisted in IndexedDB, call hydrateSavedNesting(scope).
 */
export function getSavedNesting(scope = "default"): SavedNestingSnapshot | null {
  const key = scope || "default";
  const inMem = memoryCache.get(key);
  if (inMem) return inMem;
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(storageKey(key));
    if (!raw) return null;
    const snap = normalizeSnapshot(JSON.parse(raw));
    if (!snap) return null;
    memoryCache.set(key, snap);
    return snap;
  } catch (err) {
    console.warn("[savedNesting] failed reading localStorage snapshot", err);
    return null;
  }
}

/**
 * Async hydration from IndexedDB (primary store for large 700+ part nestings).
 * Migrates legacy localStorage snapshots into IndexedDB on first read.
 */
export function hydrateSavedNesting(scope = "default"): Promise<SavedNestingSnapshot | null> {
  const key = scope || "default";
  const inMem = memoryCache.get(key);
  if (inMem) return Promise.resolve(inMem);
  const existing = idbHydrationInFlight.get(key);
  if (existing) return existing;

  const task = (async () => {
    try {
      if (typeof indexedDB !== "undefined") {
        const raw = await idbGet(storageKey(key));
        if (raw) {
          const snap = normalizeSnapshot(JSON.parse(raw));
          if (snap) {
            memoryCache.set(key, snap);
            return snap;
          }
        }
      }
      // Fallback: check legacy localStorage and migrate once into IndexedDB
      const legacy = getSavedNesting(key);
      if (legacy && typeof indexedDB !== "undefined") {
        void idbSet(storageKey(key), JSON.stringify(legacy));
      }
      return legacy;
    } catch (err) {
      console.warn("[savedNesting] failed hydrating IndexedDB snapshot", err);
      return getSavedNesting(key);
    } finally {
      idbHydrationInFlight.delete(key);
    }
  })();

  idbHydrationInFlight.set(key, task);
  return task;
}

export interface SaveNestingResult {
  persisted: boolean;
  bytes: number;
  storage?: "localStorage" | "indexedDB" | "memory";
  reason?: string;
}

export function saveNestingSnapshot(scope: string, snapshot: SavedNestingSnapshot): SaveNestingResult {
  const key = scope || "default";
  memoryCache.set(key, snapshot);

  let serialized = "";
  try {
    serialized = JSON.stringify(snapshot);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to serialize nesting snapshot";
    console.warn("[savedNesting] serialize failed", err);
    return { persisted: false, bytes: 0, storage: "memory", reason: msg };
  }

  // Always mirror large & small snapshots into IndexedDB asynchronously (handles 50+ MB jobs cleanly)
  const hasIdb = typeof indexedDB !== "undefined";
  if (hasIdb) {
    void idbSet(storageKey(key), serialized).then((ok) => {
      if (!ok) console.warn("[savedNesting] IndexedDB write returned false for scope", key);
    });
  }

  // Fast synchronous path in localStorage only when under ~2 MB to avoid quota stalls
  if (typeof window !== "undefined" && window.localStorage && serialized.length <= 2_000_000) {
    try {
      window.localStorage.setItem(storageKey(key), serialized);
      return { persisted: true, bytes: serialized.length, storage: "localStorage" };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Storage quota exceeded";
      if (hasIdb) {
        return { persisted: true, bytes: serialized.length, storage: "indexedDB", reason: msg };
      }
      return { persisted: false, bytes: serialized.length, storage: "memory", reason: msg };
    }
  }

  if (hasIdb) {
    // Clear stale smaller localStorage entry so future sync reads don't show outdated sheets
    try {
      window.localStorage?.removeItem(storageKey(key));
    } catch {
      // ignore cleanup error
    }
    return { persisted: true, bytes: serialized.length, storage: "indexedDB" };
  }

  return {
    persisted: false,
    bytes: serialized.length,
    storage: "memory",
    reason: "Snapshot too large for localStorage and IndexedDB is unavailable",
  };
}

export function clearSavedNesting(scope = "default"): void {
  const key = scope || "default";
  memoryCache.delete(key);
  if (typeof indexedDB !== "undefined") {
    void idbRemove(storageKey(key));
  }
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.removeItem(storageKey(key));
  } catch (err) {
    console.warn("[savedNesting] failed clearing localStorage snapshot", err);
  }
}
