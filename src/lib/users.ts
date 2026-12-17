/**
 * CNC-PRO — offline multi-user profiles.
 *
 * Each user owns a separate project blob in localStorage:
 *   cnc-cabinet-designer-pro-v{ver}-u-{id}
 * Shared registry keys:
 *   cnc-users-v{ver}        — the user list
 *   cnc-active-user-v{ver}  — id of the active user
 * Fully offline (localStorage only). Linked shop users automatically seed their
 * relative manufacturing method on first launch while preserving legacy saves.
 */
import type { User } from "../types";
import { uid } from "./defaults";
import { IZZAT_METHOD_ID, QARNAWI_METHOD_ID } from "./polyboard";
import { IZZAT_MACHINE_PROFILE_ID, QARNAWI_MACHINE_PROFILE_ID } from "./atcTools";

export const IZZAT_USER_NAME = "عزات ابو رياش";
export const QARNAWI_USER_NAME = "محمد القرناوي";

export const DEFAULT_WORKSHOP_USERS: {
  name: string;
  defaultMethodId: string;
  defaultMachineProfileId: string;
}[] = [
  { name: IZZAT_USER_NAME, defaultMethodId: IZZAT_METHOD_ID, defaultMachineProfileId: IZZAT_MACHINE_PROFILE_ID },
  { name: QARNAWI_USER_NAME, defaultMethodId: QARNAWI_METHOD_ID, defaultMachineProfileId: QARNAWI_MACHINE_PROFILE_ID },
];

const usersKey = (version: number) => `cnc-users-v${version}`;
const activeUserKey = (version: number) => `cnc-active-user-v${version}`;

/** the localStorage key holding ONE user's full project blob */
export const userStorageKey = (id: string, version: number) => `cnc-cabinet-designer-pro-v${version}-u-${id}`;

function readUsers(version: number): User[] {
  try {
    const raw = localStorage.getItem(usersKey(version));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((u: unknown): u is User => Boolean(u && typeof u === "object" && typeof (u as User).id === "string" && typeof (u as User).name === "string"))
      : [];
  } catch {
    return [];
  }
}

/** all users, most-recently-used first */
export function listUsers(version: number): User[] {
  return readUsers(version).sort((a, b) => (b.lastActive ?? 0) - (a.lastActive ?? 0));
}

function saveUsers(users: User[], version: number) {
  try {
    localStorage.setItem(usersKey(version), JSON.stringify(users));
  } catch {}
}

export function getActiveUserId(version: number): string | null {
  try {
    return localStorage.getItem(activeUserKey(version));
  } catch {
    return null;
  }
}

/** mark a user active + bump its lastActive (MRU order in the picker) */
export function setActiveUserId(id: string, version: number) {
  try {
    localStorage.setItem(activeUserKey(version), id);
  } catch {}
  const users = readUsers(version);
  const u = users.find((x) => x.id === id);
  if (u) {
    u.lastActive = Date.now();
    saveUsers(users, version);
  }
}

/** create a user record; the app activates it only after saving the current user */
export function createUser(
  name: string,
  version: number,
  defaultMethodId?: string,
  defaultMachineProfileId?: string,
): User {
  const trimmedMethodId = defaultMethodId?.trim();
  const trimmedMachineId = defaultMachineProfileId?.trim();
  const user: User = {
    id: uid(),
    name: name.trim() || "User",
    createdAt: Date.now(),
    lastActive: Date.now(),
    ...(trimmedMethodId ? { defaultMethodId: trimmedMethodId } : {}),
    ...(trimmedMachineId ? { defaultMachineProfileId: trimmedMachineId } : {}),
  };
  const users = readUsers(version);
  users.push(user);
  saveUsers(users, version);
  return user;
}

export function renameUser(id: string, name: string, version: number) {
  const users = readUsers(version);
  const u = users.find((x) => x.id === id);
  if (!u) return;
  u.name = name.trim() || u.name;
  saveUsers(users, version);
}

/** delete a user AND their whole saved project blob */
export function deleteUser(id: string, version: number) {
  saveUsers(
    readUsers(version).filter((u) => u.id !== id),
    version,
  );
  try {
    localStorage.removeItem(userStorageKey(id, version));
  } catch {}
  if (getActiveUserId(version) === id) {
    try {
      localStorage.removeItem(activeUserKey(version));
    } catch {}
  }
}

/**
 * Make sure linked workshop users exist and an active user is selected. Migration paths:
 *  · no registry + legacy blob exists → create "Default" to adopt it AND seed the two linked shop users
 *  · no registry + nothing stored     → seed "عزات ابو رياش" + "محمد القرناوي" and activate the first
 *  · registry exists, missing linked  → append missing linked shop users without touching existing users
 */
export function ensureActiveUser(
  version: number,
  legacyDataExists: boolean,
): { user: User; users: User[]; migratedFromLegacy: boolean } {
  const rawUsers = readUsers(version);
  let activeId = getActiveUserId(version);
  let migratedFromLegacy = false;
  const now = Date.now();

  if (!rawUsers.length) {
    const seeded: User[] = DEFAULT_WORKSHOP_USERS.map((preset, idx) => ({
      id: uid(),
      name: preset.name,
      defaultMethodId: preset.defaultMethodId,
      defaultMachineProfileId: preset.defaultMachineProfileId,
      createdAt: now,
      lastActive: now - (legacyDataExists ? idx + 1 : idx),
    }));
    if (legacyDataExists) {
      const legacyUser: User = { id: uid(), name: "Default", createdAt: now, lastActive: now };
      seeded.unshift(legacyUser);
      activeId = legacyUser.id;
      migratedFromLegacy = true;
    } else {
      activeId = seeded[0]!.id;
    }
    saveUsers(seeded, version);
    try {
      localStorage.setItem(activeUserKey(version), activeId);
    } catch {}
  } else {
    let changed = false;
    DEFAULT_WORKSHOP_USERS.forEach((preset, idx) => {
      const existing = rawUsers.find((u) => u.name.trim() === preset.name);
      if (existing) {
        if (!existing.defaultMethodId) {
          existing.defaultMethodId = preset.defaultMethodId;
          changed = true;
        }
        if (!existing.defaultMachineProfileId) {
          existing.defaultMachineProfileId = preset.defaultMachineProfileId;
          changed = true;
        }
      } else {
        rawUsers.push({
          id: uid(),
          name: preset.name,
          defaultMethodId: preset.defaultMethodId,
          defaultMachineProfileId: preset.defaultMachineProfileId,
          createdAt: now,
          lastActive: Math.max(0, Math.min(...rawUsers.map((u) => u.lastActive ?? now)) - (idx + 1)),
        });
        changed = true;
      }
    });
    if (changed) saveUsers(rawUsers, version);
  }

  const users = listUsers(version);
  if (!activeId || !users.some((u) => u.id === activeId)) {
    activeId = users[0].id;
    try {
      localStorage.setItem(activeUserKey(version), activeId);
    } catch {}
  }

  const user = users.find((u) => u.id === activeId) ?? users[0];
  return { user, users, migratedFromLegacy };
}