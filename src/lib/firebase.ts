import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, type Auth, type User as FirebaseUser } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Firestore,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";
import type { Cabinet, ManualSheetPlacementMap, ProjectInfo, ProjectStatus, Settings } from "../types";
import type {
  CutListOverrides,
  GrainOverrides,
  RotationOverrides,
  SizeOverrides,
  SkipNestOverrides,
} from "./model";

export const isCloudSupported = (): boolean =>
  typeof window !== "undefined" && window.location.protocol !== "file:";

let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let providerInstance: GoogleAuthProvider | null = null;

if (isCloudSupported()) {
  try {
    const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
    dbInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    authInstance = getAuth(app);
    providerInstance = new GoogleAuthProvider();
  } catch (err) {
    console.warn("[CNC-PRO] Firebase disabled in offline/restricted environment:", err);
  }
}

export const db = dbInstance;
export const auth = authInstance;
export const googleProvider = providerInstance;

export const signInWithGoogle = () => {
  if (!auth || !googleProvider) {
    return Promise.reject(new Error("Cloud sign-in is unavailable in file:// or restricted offline mode."));
  }
  return signInWithPopup(auth, googleProvider);
};

export const signOutFirebase = () => {
  if (!auth) return Promise.resolve();
  return signOut(auth);
};

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{ providerId?: string | null; email?: string | null }>;
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error:", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (!db || !isCloudSupported()) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.warn("[CNC-PRO] Firestore offline — local storage active.");
    }
  }
}
void testConnection();

/** Recursively strip undefined properties so Firestore never rejects optional map fields */
function cleanFirestoreValue<T>(val: T): T {
  if (val === null || typeof val !== "object") return val;
  if (Array.isArray(val)) {
    return val.map((v) => (v === undefined ? null : cleanFirestoreValue(v))) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (v !== undefined) {
      out[k] = cleanFirestoreValue(v);
    }
  }
  return out as T;
}

const sanitizeId = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120) || "item";

const MAX_CLOUD_CABINETS = 500;
const FIRESTORE_PAGE_SIZE = 200;
const FIRESTORE_BATCH_LIMIT = 400;

async function fetchAllDocsPaginated(
  colRef: ReturnType<typeof collection>,
  extraConstraints: QueryConstraint[] = [],
  maxDocs = 2000,
): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  const all: QueryDocumentSnapshot<DocumentData>[] = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
  while (all.length < maxDocs) {
    const pageLimit = Math.min(FIRESTORE_PAGE_SIZE, maxDocs - all.length);
    const constraints: QueryConstraint[] = [
      ...extraConstraints,
      orderBy(documentId()),
      ...(cursor ? [startAfter(cursor)] : []),
      limit(pageLimit),
    ];
    const snap = await getDocs(query(colRef, ...constraints));
    all.push(...snap.docs);
    if (snap.docs.length < pageLimit) break;
    cursor = snap.docs[snap.docs.length - 1];
  }
  return all;
}

const VALID_PROJECT_STATUSES: ProjectStatus[] = ["draft", "quoted", "production", "done"];
function normalizeCloudStatus(raw: unknown): ProjectStatus {
  if (raw === "released" || raw === "manufacturing") return "production";
  if (typeof raw === "string" && (VALID_PROJECT_STATUSES as string[]).includes(raw)) {
    return raw as ProjectStatus;
  }
  return "draft";
}

export async function ensureUserProfileDoc(user: FirebaseUser): Promise<void> {
  if (!db) return;
  const path = `users/${user.uid}`;
  const ref = doc(db, "users", user.uid);
  try {
    const snap = await getDoc(ref);
    const displayName = (user.displayName || user.email?.split("@")[0] || "Designer").slice(0, 80);
    const email = user.email ? user.email.slice(0, 160) : undefined;
    if (!snap.exists()) {
      const createPayload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (email) createPayload.email = email;
      await setDoc(ref, createPayload);
    } else {
      const existingData = snap.data();
      if (existingData.displayName === displayName && (email ?? existingData.email) === existingData.email) {
        return;
      }
      const updatePayload: Record<string, unknown> = {
        displayName,
        updatedAt: serverTimestamp(),
      };
      if (email) updatePayload.email = email;
      await updateDoc(ref, updatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface CloudProjectSummary {
  id: string;
  name: string;
  status: ProjectStatus;
  clientName?: string;
  cabinetCount: number;
}

export interface CloudProjectOverrides {
  grain?: GrainOverrides;
  rotation?: RotationOverrides;
  skipNest?: SkipNestOverrides;
  sizeOverride?: SizeOverrides;
  cutListOverrides?: CutListOverrides;
  manualSheetPlacements?: ManualSheetPlacementMap;
}

export async function saveProjectToCloud(
  user: FirebaseUser,
  projectIdRaw: string,
  project: ProjectInfo,
  cabinets: Cabinet[],
  settings: Settings,
  overrides?: CloudProjectOverrides,
): Promise<string> {
  if (!db) throw new Error("Cloud sync is unavailable offline.");
  const projectId = sanitizeId(projectIdRaw);
  const projectPath = `users/${user.uid}/projects/${projectId}`;
  try {
    await ensureUserProfileDoc(user);
    const projectRef = doc(db, "users", user.uid, "projects", projectId);
    const projSnap = await getDoc(projectRef);

    const mutableProjectFields: Record<string, unknown> = {
      name: (project.name || "Untitled Project").slice(0, 120),
      status: normalizeCloudStatus(project.status),
      notes: (project.notes || "").slice(0, 2000),
      cabinetCount: Math.min(MAX_CLOUD_CABINETS, cabinets.length),
      settings: cleanFirestoreValue(settings),
      panels: cleanFirestoreValue((project.panels ?? []).slice(0, 200)),
      bomCurrency: (project.bomCurrency || "USD").slice(0, 16),
      bomUnitCosts: cleanFirestoreValue(project.bomUnitCosts ?? {}),
      updatedAt: serverTimestamp(),
    };
    if (project.customerId) {
      mutableProjectFields.customerId = project.customerId.slice(0, 128);
    }
    if (project.room) {
      mutableProjectFields.room = cleanFirestoreValue(project.room);
    }
    if (overrides) {
      mutableProjectFields.overrides = cleanFirestoreValue({
        grain: overrides.grain ?? {},
        rotation: overrides.rotation ?? {},
        skipNest: overrides.skipNest ?? {},
        sizeOverride: overrides.sizeOverride ?? {},
        cutListOverrides: overrides.cutListOverrides ?? {},
        manualSheetPlacements: overrides.manualSheetPlacements ?? {},
      });
    }

    if (!projSnap.exists()) {
      await setDoc(projectRef, {
        ...mutableProjectFields,
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(projectRef, mutableProjectFields);
    }

    const cabColRef = collection(db, "users", user.uid, "projects", projectId, "cabinets");
    const existingDocs = await fetchAllDocsPaginated(cabColRef, [], 2000);
    const existingIds = new Set(existingDocs.map((d) => d.id));
    if (cabinets.length > MAX_CLOUD_CABINETS) {
      console.warn(`[CNC-PRO] Project has ${cabinets.length} cabinets; cloud sync saves up to ${MAX_CLOUD_CABINETS}.`);
    }
    const targetCabs = cabinets.slice(0, MAX_CLOUD_CABINETS);
    const nextIds = new Set(targetCabs.map((c) => sanitizeId(c.id)));

    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    for (const existingDoc of existingDocs) {
      if (!nextIds.has(existingDoc.id)) {
        ops.push((b) => b.delete(existingDoc.ref));
      }
    }

    for (const cab of targetCabs) {
      const cabId = sanitizeId(cab.id);
      const cabRef = doc(db, "users", user.uid, "projects", projectId, "cabinets", cabId);
      const mutableCabFields = {
        name: (cab.name || "Cabinet").slice(0, 80),
        type: (cab.type || "base").slice(0, 40),
        width: Math.max(50, Math.min(10000, Number(cab.width) || 600)),
        height: Math.max(50, Math.min(10000, Number(cab.height) || 720)),
        depth: Math.max(50, Math.min(10000, Number(cab.depth) || 560)),
        qty: Math.max(1, Math.min(500, Math.round(Number(cab.qty) || 1))),
        spec: cleanFirestoreValue(cab),
        updatedAt: serverTimestamp(),
      };
      if (existingIds.has(cabId)) {
        ops.push((b) => b.update(cabRef, mutableCabFields));
      } else {
        ops.push((b) =>
          b.set(cabRef, {
            ...mutableCabFields,
            ownerUid: user.uid,
            projectId,
            createdAt: serverTimestamp(),
          }),
        );
      }
    }
    for (let i = 0; i < ops.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = writeBatch(db);
      for (const apply of ops.slice(i, i + FIRESTORE_BATCH_LIMIT)) apply(batch);
      await batch.commit();
    }
    return projectId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, projectPath);
  }
}

export async function listCloudProjects(user: FirebaseUser): Promise<CloudProjectSummary[]> {
  if (!db) return [];
  const path = `users/${user.uid}/projects`;
  try {
    const q = query(collection(db, "users", user.uid, "projects"), orderBy("updatedAt", "desc"), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || "Untitled"),
        status: normalizeCloudStatus(data.status),
        clientName: typeof data.clientName === "string" ? data.clientName : undefined,
        cabinetCount: Number(data.cabinetCount || 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadProjectFromCloud(
  user: FirebaseUser,
  projectId: string,
): Promise<{
  project: Partial<ProjectInfo>;
  settings: Partial<Settings>;
  cabinets: Cabinet[];
  overrides: CloudProjectOverrides;
} | null> {
  if (!db) return null;
  const path = `users/${user.uid}/projects/${projectId}`;
  try {
    const projSnap = await getDocFromServer(doc(db, "users", user.uid, "projects", projectId));
    if (!projSnap.exists()) return null;
    const data = projSnap.data();
    const cabDocs = await fetchAllDocsPaginated(
      collection(db, "users", user.uid, "projects", projectId, "cabinets"),
      [],
      MAX_CLOUD_CABINETS,
    );
    const cabinets = cabDocs.map((d) => d.data().spec as Cabinet).filter(Boolean);
    const rawOverrides = (data.overrides && typeof data.overrides === "object" ? data.overrides : {}) as CloudProjectOverrides;
    return {
      project: {
        name: String(data.name || "Untitled Project"),
        status: normalizeCloudStatus(data.status),
        customerId: typeof data.customerId === "string" ? data.customerId : null,
        notes: typeof data.notes === "string" ? data.notes : "",
        panels: Array.isArray(data.panels) ? (data.panels as ProjectInfo["panels"]) : [],
        bomCurrency: typeof data.bomCurrency === "string" ? (data.bomCurrency as ProjectInfo["bomCurrency"]) : "USD",
        bomUnitCosts: (data.bomUnitCosts as ProjectInfo["bomUnitCosts"]) ?? {},
        room: data.room as ProjectInfo["room"] | undefined,
      },
      settings: (data.settings as Partial<Settings>) ?? {},
      cabinets,
      overrides: {
        grain: rawOverrides.grain ?? {},
        rotation: rawOverrides.rotation ?? {},
        skipNest: rawOverrides.skipNest ?? {},
        sizeOverride: rawOverrides.sizeOverride ?? {},
        cutListOverrides: rawOverrides.cutListOverrides ?? {},
        manualSheetPlacements: rawOverrides.manualSheetPlacements ?? {},
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function deleteCloudProject(user: FirebaseUser, projectIdRaw: string): Promise<void> {
  if (!db) throw new Error("Cloud sync is unavailable offline.");
  const projectId = sanitizeId(projectIdRaw);
  const path = `users/${user.uid}/projects/${projectId}`;
  try {
    const cabDocs = await fetchAllDocsPaginated(collection(db, "users", user.uid, "projects", projectId, "cabinets"), [], 2000);
    const labelDocs = await fetchAllDocsPaginated(collection(db, "users", user.uid, "projects", projectId, "shopLabels"), [], 5000);
    const allRefs = [...cabDocs, ...labelDocs].map((d) => d.ref);
    for (let i = 0; i < allRefs.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = writeBatch(db);
      for (const ref of allRefs.slice(i, i + FIRESTORE_BATCH_LIMIT)) batch.delete(ref);
      await batch.commit();
    }
    await deleteDoc(doc(db, "users", user.uid, "projects", projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export type ShopLabelStage = "pending" | "cut" | "banded" | "drilled" | "assembled";

export interface ShopParentProjectCtx {
  name?: string;
  status?: ProjectStatus;
  cabinetCount?: number;
  settings?: Settings;
}

const ensuredParentProjects = new Set<string>();

/**
 * Ensures /users/{uid} and /users/{uid}/projects/{projectId} exist before writing
 * shopLabels subcollection documents (required by Firestore security rules).
 * Memoized per user+projectId for the session to avoid extra read units.
 */
export async function ensureCloudProjectExists(
  user: FirebaseUser,
  projectIdRaw: string,
  ctx?: ShopParentProjectCtx,
): Promise<string> {
  if (!db) throw new Error("Cloud sync is unavailable offline.");
  const projectId = sanitizeId(projectIdRaw);
  const memoKey = `${user.uid}::${projectId}`;
  if (ensuredParentProjects.has(memoKey)) return projectId;
  const projectPath = `users/${user.uid}/projects/${projectId}`;
  try {
    await ensureUserProfileDoc(user);
    const projectRef = doc(db, "users", user.uid, "projects", projectId);
    const snap = await getDoc(projectRef);
    if (!snap.exists()) {
      await setDoc(projectRef, {
        ownerUid: user.uid,
        name: (ctx?.name || projectIdRaw || "Untitled Project").slice(0, 120),
        status: normalizeCloudStatus(ctx?.status ?? "production"),
        cabinetCount: Math.max(0, Math.min(500, Math.round(Number(ctx?.cabinetCount ?? 0)))),
        settings: cleanFirestoreValue(ctx?.settings ?? {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    ensuredParentProjects.add(memoKey);
    return projectId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, projectPath);
  }
}

export async function saveShopLabelStage(
  user: FirebaseUser,
  projectIdRaw: string,
  partKey: string,
  stage: ShopLabelStage,
  parentCtx?: ShopParentProjectCtx,
): Promise<void> {
  if (!db) return;
  const projectId = parentCtx
    ? await ensureCloudProjectExists(user, projectIdRaw, parentCtx)
    : sanitizeId(projectIdRaw);
  const labelId = sanitizeId(partKey);
  const path = `users/${user.uid}/projects/${projectId}/shopLabels/${labelId}`;
  try {
    await setDoc(
      doc(db, "users", user.uid, "projects", projectId, "shopLabels", labelId),
      {
        ownerUid: user.uid,
        projectId,
        partKey: partKey.slice(0, 160),
        stage,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveShopLabelStagesBatch(
  user: FirebaseUser,
  projectIdRaw: string,
  updates: Record<string, ShopLabelStage>,
  parentCtx?: ShopParentProjectCtx,
): Promise<void> {
  if (!db) return;
  const entries = Object.entries(updates).filter(([partKey, stage]) =>
    Boolean(partKey) && (stage === "pending" || stage === "cut" || stage === "banded" || stage === "drilled" || stage === "assembled"),
  );
  if (entries.length === 0) return;
  const projectId = parentCtx
    ? await ensureCloudProjectExists(user, projectIdRaw, parentCtx)
    : sanitizeId(projectIdRaw);
  const path = `users/${user.uid}/projects/${projectId}/shopLabels`;
  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
      const slice = entries.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const [partKey, stage] of slice) {
        const labelId = sanitizeId(partKey);
        const ref = doc(db, "users", user.uid, "projects", projectId, "shopLabels", labelId);
        batch.set(
          ref,
          {
            ownerUid: user.uid,
            projectId,
            partKey: partKey.slice(0, 160),
            stage,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeShopLabelStages(
  user: FirebaseUser,
  projectIdRaw: string,
  onUpdate: (stages: Record<string, ShopLabelStage>) => void,
  onError?: (err: unknown) => void,
): () => void {
  if (!db) return () => {};
  const projectId = sanitizeId(projectIdRaw);
  const path = `users/${user.uid}/projects/${projectId}/shopLabels`;
  const q = query(
    collection(db, "users", user.uid, "projects", projectId, "shopLabels"),
    where("ownerUid", "==", user.uid),
    limit(1000),
  );
  return onSnapshot(
    q,
    (snap) => {
      if (snap.docs.length >= 1000) {
        console.warn("[CNC-PRO] Shop label listener reached 1,000-part limit; older labels may not stream live.");
      }
      const out: Record<string, ShopLabelStage> = {};
      snap.docs.forEach((d) => {
        const data = d.data();
        if (typeof data.partKey === "string" && typeof data.stage === "string") {
          out[data.partKey] = data.stage as ShopLabelStage;
        }
      });
      onUpdate(out);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    },
  );
}

export async function listShopLabelStages(
  user: FirebaseUser,
  projectIdRaw: string,
): Promise<Record<string, ShopLabelStage>> {
  if (!db) return {};
  const projectId = sanitizeId(projectIdRaw);
  const path = `users/${user.uid}/projects/${projectId}/shopLabels`;
  try {
    const labelDocs = await fetchAllDocsPaginated(
      collection(db, "users", user.uid, "projects", projectId, "shopLabels"),
      [where("ownerUid", "==", user.uid)],
      5000,
    );
    const out: Record<string, ShopLabelStage> = {};
    labelDocs.forEach((d) => {
      const data = d.data();
      if (typeof data.partKey === "string" && typeof data.stage === "string") {
        out[data.partKey] = data.stage as ShopLabelStage;
      }
    });
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface QuoteApprovalSummaryItem {
  label: string;
  size?: string;
  qty: number;
}

export type QuoteApprovalStatus = "pending" | "approved" | "changes_requested" | "revoked";

export interface QuoteApprovalDoc {
  token: string;
  ownerUid: string;
  projectName: string;
  revisionLabel: string;
  clientName?: string;
  currency: string;
  subtotal?: number;
  taxAmount?: number;
  grandTotal: number;
  summaryItems: QuoteApprovalSummaryItem[];
  notes?: string;
  status: QuoteApprovalStatus;
  clientResponseName?: string;
  clientResponseNote?: string;
  expiresAtMs: number;
}

function generateQuoteToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function createQuoteApprovalLink(
  user: FirebaseUser,
  input: {
    projectName: string;
    revisionLabel: string;
    clientName?: string;
    currency: string;
    subtotal?: number;
    taxAmount?: number;
    grandTotal: number;
    summaryItems: QuoteApprovalSummaryItem[];
    notes?: string;
    validDays?: number;
  },
): Promise<{ token: string; url: string; expiresAtMs: number }> {
  if (!db) throw new Error("Cloud quote links require an online connection.");
  const token = generateQuoteToken();
  const path = `quoteApprovals/${token}`;
  const validDays = Math.max(1, Math.min(90, input.validDays ?? 14));
  const expiresAtDate = new Date(Date.now() + validDays * 86_400_000);
  const { Timestamp } = await import("firebase/firestore");
  const payload: Record<string, unknown> = {
    token,
    ownerUid: user.uid,
    projectName: (input.projectName || "Untitled Project").slice(0, 120),
    revisionLabel: (input.revisionLabel || "Rev 1").slice(0, 40),
    currency: (input.currency || "USD").slice(0, 16),
    grandTotal: Math.max(0, Math.min(100_000_000, Number(input.grandTotal) || 0)),
    summaryItems: input.summaryItems.slice(0, 100).map((it) => ({
      label: String(it.label || "Item").slice(0, 120),
      size: it.size ? String(it.size).slice(0, 60) : "",
      qty: Math.max(1, Math.min(999, Math.round(Number(it.qty) || 1))),
    })),
    status: "pending",
    expiresAt: Timestamp.fromDate(expiresAtDate),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.clientName?.trim()) payload.clientName = input.clientName.trim().slice(0, 120);
  if (input.subtotal !== undefined && Number.isFinite(input.subtotal)) {
    payload.subtotal = Math.max(0, Math.min(100_000_000, Number(input.subtotal)));
  }
  if (input.taxAmount !== undefined && Number.isFinite(input.taxAmount)) {
    payload.taxAmount = Math.max(0, Math.min(100_000_000, Number(input.taxAmount)));
  }
  if (input.notes?.trim()) payload.notes = input.notes.trim().slice(0, 1000);

  try {
    await setDoc(doc(db, "quoteApprovals", token), payload);
    const origin = typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : "";
    return {
      token,
      url: `${origin}?quote=${encodeURIComponent(token)}`,
      expiresAtMs: expiresAtDate.getTime(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function getQuoteApprovalByToken(tokenRaw: string): Promise<QuoteApprovalDoc | null> {
  if (!db) return null;
  const token = tokenRaw.trim();
  if (!/^[a-zA-Z0-9_-]{20,128}$/.test(token)) return null;
  const path = `quoteApprovals/${token}`;
  try {
    const snap = await getDoc(doc(db, "quoteApprovals", token));
    if (!snap.exists()) return null;
    const d = snap.data();
    const exp = d.expiresAt as { toMillis?: () => number } | undefined;
    return {
      token: String(d.token || token),
      ownerUid: String(d.ownerUid || ""),
      projectName: String(d.projectName || "Quote"),
      revisionLabel: String(d.revisionLabel || "Rev 1"),
      clientName: typeof d.clientName === "string" ? d.clientName : undefined,
      currency: String(d.currency || "USD"),
      subtotal: typeof d.subtotal === "number" ? d.subtotal : undefined,
      taxAmount: typeof d.taxAmount === "number" ? d.taxAmount : undefined,
      grandTotal: Number(d.grandTotal || 0),
      summaryItems: Array.isArray(d.summaryItems) ? (d.summaryItems as QuoteApprovalSummaryItem[]) : [],
      notes: typeof d.notes === "string" ? d.notes : undefined,
      status: (d.status as QuoteApprovalStatus) || "pending",
      clientResponseName: typeof d.clientResponseName === "string" ? d.clientResponseName : undefined,
      clientResponseNote: typeof d.clientResponseNote === "string" ? d.clientResponseNote : undefined,
      expiresAtMs: exp && typeof exp.toMillis === "function" ? exp.toMillis() : 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function respondToQuoteApproval(
  tokenRaw: string,
  decision: "approved" | "changes_requested",
  clientResponseName: string,
  clientResponseNote?: string,
): Promise<void> {
  if (!db) throw new Error("Online connection required to submit approval.");
  const token = tokenRaw.trim();
  const path = `quoteApprovals/${token}`;
  try {
    await updateDoc(doc(db, "quoteApprovals", token), {
      status: decision,
      clientResponseName: clientResponseName.trim().slice(0, 120),
      clientResponseNote: (clientResponseNote ?? "").trim().slice(0, 1000),
      respondedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function revokeQuoteApproval(tokenRaw: string): Promise<void> {
  if (!db) throw new Error("Online connection required.");
  const token = tokenRaw.trim();
  const path = `quoteApprovals/${token}`;
  try {
    await updateDoc(doc(db, "quoteApprovals", token), {
      status: "revoked",
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
