/**
 * CNC-PRO — Robust offline storage layer
 * Handles: localStorage quota, version migration, IndexedDB fallback, backup rotation
 * Fully offline, no network.
 */

const PREFIX = "cnc-cabinet-designer-pro-v";
const BACKUP_PREFIX = "cnc-backup-v";
const LEGACY_KEYS = [
  "cnc-cabinet-designer",
  "cnc-cabinet-designer-pro",
  "cnc-cabinet-designer-pro-v",
];

function allLocalKeys(): string[] {
  try {
    const out: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k) out.push(k);
    }
    return out;
  } catch {
    return [];
  }
}

/** Find newest persisted state across all versioned keys */
export function findLatestPersistedKey(currentVersion: number): string | null {
  const keys = allLocalKeys().filter((k) => k.startsWith(PREFIX) || LEGACY_KEYS.some((lg) => k.startsWith(lg)));
  if (keys.length === 0) return null;
  // sort by version number descending, then by recency if possible
  const parsed = keys
    .map((k) => {
      const m = k.match(/-v(\d+)$/);
      const v = m ? parseInt(m[1], 10) : 0;
      return { k, v };
    })
    .sort((a, b) => b.v - a.v);
  // prefer current version if exists, else highest version
  const currentKey = `${PREFIX}${currentVersion}`;
  if (parsed.some((p) => p.k === currentKey)) return currentKey;
  return parsed[0]?.k ?? null;
}

export function loadRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function saveRaw(key: string, value: string): { ok: boolean; quota: boolean; error?: string } {
  try {
    localStorage.setItem(key, value);
    return { ok: true, quota: false };
  } catch (e: any) {
    const msg = String(e?.message || e);
    const quota = msg.includes("QuotaExceeded") || msg.includes("quota") || msg.includes("storage");
    return { ok: false, quota, error: msg };
  }
}

export function removeRaw(key: string) {
  try {
    localStorage.removeItem(key);
  } catch (err) {
    console.warn("[storage] removeRaw failed for", key, err);
  }
}

/* ---------- IndexedDB fallback (tiny wrapper, no external dep) ---------- */

const IDB_DB = "cnc-pro-db";
const IDB_STORE = "kv";
const IDB_VERSION = 1;

let cachedDbPromise: Promise<IDBDatabase> | null = null;

function openIDB(): Promise<IDBDatabase> {
  if (cachedDbPromise) return cachedDbPromise;
  cachedDbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    try {
      const req = indexedDB.open(IDB_DB, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          cachedDbPromise = null;
        };
        db.onclose = () => {
          cachedDbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        cachedDbPromise = null;
        reject(req.error);
      };
      req.onblocked = () => {
        cachedDbPromise = null;
      };
    } catch (e) {
      cachedDbPromise = null;
      reject(e);
    }
  });
  return cachedDbPromise;
}

export async function idbSet(key: string, value: string): Promise<boolean> {
  try {
    const db = await openIDB();
    return new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

export async function idbGet(key: string): Promise<string | null> {
  try {
    const db = await openIDB();
    return new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        const v = req.result;
        resolve(typeof v === "string" ? v : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch (err) {
    console.warn("[storage] idbGet failed for", key, err);
    return null;
  }
}

export async function idbRemove(key: string): Promise<boolean> {
  try {
    const db = await openIDB();
    return new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (err) {
    console.warn("[storage] idbRemove failed for", key, err);
    return false;
  }
}

/* ---------- Backup rotation (keep last 5 per scope) ---------- */

/** Backup keys are scoped PER USER when a userId is given — one user's
 *  rotation can no longer trim another user's recovery history. Legacy
 *  (pre-user) installs keep the version-only shared scope. */
const backupScope = (currentVersion: number, userId?: string | null) =>
  `${BACKUP_PREFIX}${currentVersion}${userId ? `-u-${userId}` : ""}-`;

const IDB_BACKUP_INDEX_PREFIX = "cnc-idb-backup-idx-";
const IDB_BACKUP_KEEP = 15;

export interface IdbBackupEntry {
  key: string;
  date: string;
  size: number;
}

async function rotateIdbBackup(currentVersion: number, currentData: string, userId?: string | null): Promise<void> {
  try {
    const scope = backupScope(currentVersion, userId);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    const entryKey = `${scope}${stamp}`;
    const saved = await idbSet(entryKey, currentData);
    if (!saved) return;
    const idxKey = `${IDB_BACKUP_INDEX_PREFIX}${scope}`;
    const existing = safeParse<IdbBackupEntry[]>(await idbGet(idxKey)) ?? [];
    const deduped = existing.filter((e) => e.key !== entryKey);
    const next = [{ key: entryKey, date: stamp, size: currentData.length }, ...deduped];
    const kept = next.slice(0, IDB_BACKUP_KEEP);
    const dropped = next.slice(IDB_BACKUP_KEEP);
    await idbSet(idxKey, JSON.stringify(kept));
    for (const d of dropped) {
      await idbRemove(d.key);
    }
  } catch (err) {
    console.warn("[storage] IndexedDB backup rotation failed:", err);
  }
}

export async function listIdbBackups(currentVersion: number, userId?: string | null): Promise<IdbBackupEntry[]> {
  const scope = backupScope(currentVersion, userId);
  const idxKey = `${IDB_BACKUP_INDEX_PREFIX}${scope}`;
  const entries = safeParse<IdbBackupEntry[]>(await idbGet(idxKey));
  return Array.isArray(entries) ? entries : [];
}

export async function loadIdbBackup(backupKey: string): Promise<string | null> {
  return idbGet(backupKey);
}

export async function clearIdbBackups(currentVersion: number, userId?: string | null): Promise<number> {
  const scope = backupScope(currentVersion, userId);
  const idxKey = `${IDB_BACKUP_INDEX_PREFIX}${scope}`;
  const entries = safeParse<IdbBackupEntry[]>(await idbGet(idxKey)) ?? [];
  for (const e of entries) {
    await idbRemove(e.key);
  }
  await idbRemove(idxKey);
  return entries.length;
}

export function rotateBackups(currentVersion: number, currentData: string, userId?: string | null) {
  // Always mirror into IndexedDB asynchronously (much higher quota than localStorage)
  void rotateIdbBackup(currentVersion, currentData, userId);
  // Skip duplicate localStorage backups for large payloads or tight storage to keep main saves fast & safe
  if (currentData.length > 512_000 || storageInfo().percent >= 65) return;
  try {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    localStorage.setItem(`${backupScope(currentVersion, userId)}${stamp}`, currentData);
    // keep only 5 newest backups in tight localStorage
    const all = allLocalKeys()
      .filter((k) => k.startsWith(backupScope(currentVersion, userId)))
      .sort()
      .reverse();
    all.slice(5).forEach((k) => {
      try {
        localStorage.removeItem(k);
      } catch (err) {
        console.warn("[storage] backup prune failed for", k, err);
      }
    });
  } catch {
    // quota — IndexedDB mirror handles larger projects
  }
}

export function listBackups(currentVersion: number, userId?: string | null): { key: string; date: string; size: number }[] {
  const scope = backupScope(currentVersion, userId);
  let keys = allLocalKeys().filter((k) => k.startsWith(scope));
  // fall back to the legacy shared scope when this user has no scoped backups yet
  if (!keys.length && userId) keys = allLocalKeys().filter((k) => k.startsWith(`${BACKUP_PREFIX}${currentVersion}-`));
  return keys
    .map((k) => {
      const raw = loadRaw(k);
      return { key: k, date: (k.match(/(\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2})$/) ?? [""])[0], size: raw ? raw.length : 0 };
    })
    .sort((a, b) => (a.key < b.key ? 1 : -1));
}

/* ---------- Storage quota info ---------- */

export function storageInfo(): { used: number; quota: number; percent: number; count: number } {
  let used = 0;
  let count = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      const v = localStorage.getItem(k);
      if (v) {
        used += k.length + v.length;
        count++;
      }
    }
  } catch {}
  // localStorage quota is typically ~5MB UTF-16 code units; prefer estimateStorageQuota() when async is allowed
  const quota = 5 * 1024 * 1024;
  const percent = Math.min(100, Math.round((used / quota) * 100));
  return { used, quota, percent, count };
}

export async function estimateStorageQuota(): Promise<{ usageBytes: number; quotaBytes: number; percent: number } | null> {
  try {
    if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      const usageBytes = est.usage ?? 0;
      const quotaBytes = est.quota ?? 0;
      if (quotaBytes > 0) {
        return { usageBytes, quotaBytes, percent: Math.min(100, Math.round((usageBytes / quotaBytes) * 100)) };
      }
    }
  } catch {
    // estimate() unavailable in restricted contexts
  }
  return null;
}

/* ---------- Safe JSON parse with migration ---------- */

export function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}
