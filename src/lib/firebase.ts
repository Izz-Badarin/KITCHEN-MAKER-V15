import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, type Auth, type User as FirebaseUser } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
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
  updateDoc,
  where,
  writeBatch,
  type Firestore,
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
      cabinetCount: cabinets.length,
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
    const existingSnap = await getDocs(query(cabColRef, limit(200)));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const targetCabs = cabinets.slice(0, 100);
    const nextIds = new Set(targetCabs.map((c) => sanitizeId(c.id)));

    const batch = writeBatch(db);
    for (const existingDoc of existingSnap.docs) {
      if (!nextIds.has(existingDoc.id)) {
        batch.delete(existingDoc.ref);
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
        batch.update(cabRef, mutableCabFields);
      } else {
        batch.set(cabRef, {
          ...mutableCabFields,
          ownerUid: user.uid,
          projectId,
          createdAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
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
    const cabSnap = await getDocs(
      query(collection(db, "users", user.uid, "projects", projectId, "cabinets"), limit(200)),
    );
    const cabinets = cabSnap.docs.map((d) => d.data().spec as Cabinet).filter(Boolean);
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
    const cabSnap = await getDocs(query(collection(db, "users", user.uid, "projects", projectId, "cabinets"), limit(200)));
    const labelSnap = await getDocs(query(collection(db, "users", user.uid, "projects", projectId, "shopLabels"), limit(200)));
    const batch = writeBatch(db);
    cabSnap.docs.forEach((d) => batch.delete(d.ref));
    labelSnap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    await deleteDoc(doc(db, "users", user.uid, "projects", projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export type ShopLabelStage = "pending" | "cut" | "banded" | "drilled" | "assembled";

export async function saveShopLabelStage(
  user: FirebaseUser,
  projectIdRaw: string,
  partKey: string,
  stage: ShopLabelStage,
): Promise<void> {
  if (!db) return;
  const projectId = sanitizeId(projectIdRaw);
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
): Promise<void> {
  if (!db) return;
  const entries = Object.entries(updates).filter(([partKey, stage]) =>
    Boolean(partKey) && (stage === "pending" || stage === "cut" || stage === "banded" || stage === "drilled" || stage === "assembled"),
  );
  if (entries.length === 0) return;
  const projectId = sanitizeId(projectIdRaw);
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
    limit(200),
  );
  return onSnapshot(
    q,
    (snap) => {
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
    const snap = await getDocs(
      query(
        collection(db, "users", user.uid, "projects", projectId, "shopLabels"),
        where("ownerUid", "==", user.uid),
        limit(200),
      ),
    );
    const out: Record<string, ShopLabelStage> = {};
    snap.docs.forEach((d) => {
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
