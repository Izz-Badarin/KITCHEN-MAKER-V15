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
import type { MachineToolProfile, MachineToolSlot, NewUserSetupParams, Settings, User } from "../types";
import { DEFAULT_SETTINGS, migrateSettings, uid } from "./defaults";
import { applyMethodWorkshopSettings, IZZAT_METHOD_ID, QARNAWI_METHOD_ID } from "./polyboard";
import {
  BUILTIN_MACHINE_PRESETS,
  createIzzat12ToolPreset,
  CUSTOM_CNC_TOOL_LIBRARY_ID,
  IZZAT_MACHINE_PROFILE_ID,
  QARNAWI_MACHINE_PROFILE_ID,
} from "./atcTools";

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

export const SHARED_SYNTEC_STANDARD = {
  controller: "syntec-atc" as const,
  postDialectId: "syntec-e60-atc",
  safeZ: 25,
  parkZ: 120,
  homeX: 0,
  homeY: 3050,
  materialZZero: "bottom" as const,
};

function cloneSettings(s: Settings): Settings {
  return JSON.parse(JSON.stringify(s)) as Settings;
}

function ensureWorkshopSyntecProfiles(profilesIn: MachineToolProfile[] | undefined): MachineToolProfile[] {
  const profiles = Array.isArray(profilesIn) ? cloneSettings({ ...DEFAULT_SETTINGS, machineProfiles: profilesIn }).machineProfiles : [];
  for (const preset of BUILTIN_MACHINE_PRESETS) {
    if ((preset.id === IZZAT_MACHINE_PROFILE_ID || preset.id === QARNAWI_MACHINE_PROFILE_ID) && !profiles.some((p) => p.id === preset.id)) {
      profiles.push(preset.factory());
    }
  }
  return profiles;
}

/**
 * Enforce the shared Syntec E60 ATC post-processor and Z heights (Safe Z25 / Park Z120 / Home X0 Y3050 / Bottom Z0)
 * while allowing each operator to select any ATC cut tool slot.
 */
export function applySharedSyntecToMachineProfile(
  profileIn: MachineToolProfile,
  cutToolNumber?: number,
): MachineToolProfile {
  const profile: MachineToolProfile = JSON.parse(JSON.stringify(profileIn)) as MachineToolProfile;
  const maxSlot = Math.max(profile.toolChangerSlots || 12, profile.tools?.length || 12);
  const slotNum =
    typeof cutToolNumber === "number" && Number.isInteger(cutToolNumber) && cutToolNumber >= 1 && cutToolNumber <= maxSlot
      ? cutToolNumber
      : profile.activeCutToolNumber;

  const tools: MachineToolSlot[] = Array.isArray(profile.tools) ? [...profile.tools] : [];
  let chosenTool = tools.find((t) => t.toolNumber === slotNum);
  if (!chosenTool && slotNum >= 1) {
    chosenTool = {
      toolNumber: slotNum,
      toolId: `SYN-T${slotNum}-CUT`,
      name: `T${slotNum} - 4 mm End Mill`,
      kind: "router",
      toolShape: "slot-drill",
      enabled: true,
      diameter: 4,
      cuttingLength: 22,
      overallLength: 60,
      rotationDir: "CW",
      compatibleMaterials: ["plywood", "mdf", "back"],
      maxStepDown: 9.5,
      stepOverPercent: 40,
      spindleSpeed: 15000,
      feedRate: 3600,
      plungeRate: 2400,
    };
    tools.push(chosenTool);
    tools.sort((a, b) => a.toolNumber - b.toolNumber);
  } else if (chosenTool) {
    chosenTool = {
      ...chosenTool,
      enabled: true,
      kind: chosenTool.kind === "drill" ? "router" : chosenTool.kind,
      diameter: chosenTool.diameter > 0 ? chosenTool.diameter : 4,
      spindleSpeed: chosenTool.spindleSpeed > 0 ? chosenTool.spindleSpeed : 15000,
      feedRate: chosenTool.feedRate > 0 ? chosenTool.feedRate : 3600,
      plungeRate: chosenTool.plungeRate > 0 ? chosenTool.plungeRate : 2400,
    };
    const idx = tools.findIndex((t) => t.toolNumber === slotNum);
    if (idx >= 0) tools[idx] = chosenTool;
  }

  return {
    ...profile,
    customConfigured: true,
    toolLibraryId: CUSTOM_CNC_TOOL_LIBRARY_ID,
    controller: SHARED_SYNTEC_STANDARD.controller,
    postDialectId: SHARED_SYNTEC_STANDARD.postDialectId,
    homeX: SHARED_SYNTEC_STANDARD.homeX,
    homeY: SHARED_SYNTEC_STANDARD.homeY,
    parkZ: SHARED_SYNTEC_STANDARD.parkZ,
    defaultSafeZ: SHARED_SYNTEC_STANDARD.safeZ,
    tools,
    activeCutToolNumber: slotNum,
    toolDiameter: chosenTool?.diameter ?? profile.toolDiameter,
    spindleSpeed: chosenTool?.spindleSpeed ?? profile.spindleSpeed,
    spindleSpeedConfigured: (chosenTool?.spindleSpeed ?? profile.spindleSpeed) > 0,
    maxStepDown: chosenTool?.maxStepDown ?? profile.maxStepDown,
    feedRate: chosenTool?.feedRate ?? profile.feedRate,
    plungeRate: chosenTool?.plungeRate ?? profile.plungeRate,
  };
}

/**
 * Resolve a deep-cloned Settings snapshot for a template choice ("clean" or an existing user id).
 * Never mutates the source user's live or stored settings.
 */
export function readUserTemplateSettings(
  templateUserId: string | undefined,
  version: number,
  users: User[],
  activeSettings?: Settings,
  activeUserId?: string | null,
): Settings {
  let base: Settings | null = null;
  const tplId = templateUserId && templateUserId !== "clean" ? templateUserId : undefined;

  if (tplId) {
    if (activeUserId && tplId === activeUserId && activeSettings) {
      base = cloneSettings(activeSettings);
    } else {
      try {
        const raw = localStorage.getItem(userStorageKey(tplId, version));
        if (raw) {
          const parsed = JSON.parse(raw) as { settings?: Partial<Settings> };
          if (parsed && typeof parsed === "object" && parsed.settings) {
            base = migrateSettings(parsed.settings);
          }
        }
      } catch {}
    }

    if (!base) {
      const tplUser = users.find((u) => u.id === tplId);
      let seeded = cloneSettings(DEFAULT_SETTINGS);
      if (tplUser?.defaultMethodId) {
        const m = (seeded.manufacturingMethods ?? []).find((x) => x.id === tplUser.defaultMethodId);
        if (m) seeded = applyMethodWorkshopSettings({ ...seeded, activeMethodId: m.id }, m);
      }
      if (tplUser?.defaultMachineProfileId) {
        seeded.activeMachineProfileId = tplUser.defaultMachineProfileId;
      }
      base = seeded;
    }
  } else {
    base = cloneSettings(DEFAULT_SETTINGS);
  }

  const profiles = ensureWorkshopSyntecProfiles(base.machineProfiles);
  return {
    ...base,
    machineProfiles: profiles,
  };
}

/**
 * Build an initialized Settings object for a newly created user from the guided setup parameters.
 */
export function buildNewUserSettings(
  params: NewUserSetupParams,
  version: number,
  users: User[],
  activeSettings?: Settings,
  activeUserId?: string | null,
): { settings: Settings; resolvedMethodId?: string; resolvedMachineProfileId: string } {
  const isCleanTemplate = !params.templateUserId || params.templateUserId === "clean";
  let next = readUserTemplateSettings(params.templateUserId, version, users, activeSettings, activeUserId);

  const requestedMethodId = params.defaultMethodId?.trim() || undefined;
  const resolvedMethodId = requestedMethodId ?? next.activeMethodId;
  if (resolvedMethodId) {
    const methodObj = (next.manufacturingMethods ?? []).find((m) => m.id === resolvedMethodId);
    if (methodObj && (isCleanTemplate || (requestedMethodId !== undefined && requestedMethodId !== next.activeMethodId))) {
      next = applyMethodWorkshopSettings({ ...next, activeMethodId: methodObj.id }, methodObj);
    } else if (methodObj) {
      next = { ...next, activeMethodId: methodObj.id };
    }
  }

  // Apply explicit stock sheet dimensions after method/template loading so user choices always take precedence
  const baseSheetW = next.materialSheets?.plywood?.w ?? next.sheetW;
  const baseSheetH = next.materialSheets?.plywood?.h ?? next.sheetH;
  const nextSheetW = typeof params.sheetW === "number" && Number.isFinite(params.sheetW) && params.sheetW >= 200
    ? Math.round(params.sheetW * 10) / 10
    : baseSheetW;
  const nextSheetH = typeof params.sheetH === "number" && Number.isFinite(params.sheetH) && params.sheetH >= 200
    ? Math.round(params.sheetH * 10) / 10
    : baseSheetH;
  const hasExplicitSheet =
    (typeof params.sheetW === "number" && Number.isFinite(params.sheetW) && params.sheetW >= 200) ||
    (typeof params.sheetH === "number" && Number.isFinite(params.sheetH) && params.sheetH >= 200);

  if (hasExplicitSheet) {
    next = {
      ...next,
      sheetW: nextSheetW,
      sheetH: nextSheetH,
      mdfSheet: nextSheetW === 1220 && nextSheetH === 3050 ? "1220x3050" : next.mdfSheet,
      materialSheets: {
        plywood: { w: nextSheetW, h: nextSheetH },
        back: { w: nextSheetW, h: nextSheetH },
        mdf: isCleanTemplate
          ? { w: nextSheetW, h: nextSheetH }
          : (next.materialSheets?.mdf ?? { w: nextSheetW, h: nextSheetH }),
      },
    };
  }

  // Apply explicit board thicknesses
  const validThk = (v: number | undefined, fallback: number) =>
    typeof v === "number" && Number.isFinite(v) && v >= 1 && v <= 80 ? Math.round(v * 10) / 10 : fallback;
  next = {
    ...next,
    bodyThk: validThk(params.bodyThk, next.bodyThk),
    mdfThk: validThk(params.mdfThk, next.mdfThk),
    backThk: validThk(params.backThk, next.backThk),
  };

  // Resolve machine profile + enforce shared Syntec Z25/Z120 Bottom Z0 + apply chosen cut tool slot
  const profiles = ensureWorkshopSyntecProfiles(next.machineProfiles);
  const preferredProfileId = params.machineProfileId?.trim() || next.activeMachineProfileId || IZZAT_MACHINE_PROFILE_ID;
  let targetProfile = profiles.find((p) => p.id === preferredProfileId);
  if (!targetProfile) {
    const preset = BUILTIN_MACHINE_PRESETS.find((p) => p.id === preferredProfileId);
    targetProfile = preset ? preset.factory() : createIzzat12ToolPreset(IZZAT_MACHINE_PROFILE_ID);
    profiles.push(targetProfile);
  }

  const resolvedProfile = applySharedSyntecToMachineProfile(targetProfile, params.activeCutToolNumber);
  const updatedProfiles = profiles.map((p) => (p.id === resolvedProfile.id ? resolvedProfile : p));

  next = {
    ...next,
    machineProfiles: updatedProfiles,
    activeMachineProfileId: resolvedProfile.id,
    cncSimulation: {
      ...next.cncSimulation,
      controller: SHARED_SYNTEC_STANDARD.controller,
      workOffset: resolvedProfile.defaultWorkOffset ?? next.cncSimulation.workOffset ?? "G54",
      machineHomeX: SHARED_SYNTEC_STANDARD.homeX,
      machineHomeY: SHARED_SYNTEC_STANDARD.homeY,
      machineParkZ: SHARED_SYNTEC_STANDARD.parkZ,
      safeZ: SHARED_SYNTEC_STANDARD.safeZ,
      materialZZero: SHARED_SYNTEC_STANDARD.materialZZero,
    },
  };

  return {
    settings: next,
    resolvedMethodId: next.activeMethodId || resolvedMethodId,
    resolvedMachineProfileId: resolvedProfile.id,
  };
}