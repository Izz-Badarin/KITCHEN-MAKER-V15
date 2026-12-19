import assert from "node:assert/strict";
import {
  buildNewUserSettings,
  createUser,
  ensureActiveUser,
  getActiveUserId,
  IZZAT_USER_NAME,
  listUsers,
  QARNAWI_USER_NAME,
  readUserTemplateSettings,
  setActiveUserId,
  SHARED_SYNTEC_STANDARD,
  userStorageKey,
} from "../src/lib/users";
import { DEFAULT_SETTINGS, migrateSettings } from "../src/lib/defaults";
import { IZZAT_MACHINE_PROFILE_ID, QARNAWI_MACHINE_PROFILE_ID, SYNTEC_E60_VERIFIED_MACHINE_ID } from "../src/lib/atcTools";
import { IZZAT_METHOD_ID, QARNAWI_METHOD_ID } from "../src/lib/polyboard";
import { listBackups, rotateBackups } from "../src/lib/storage";

const values = new Map<string, string>();
const storage = {
  get length() { return values.size; },
  clear() { values.clear(); },
  getItem(key: string) { return values.get(key) ?? null; },
  key(index: number) { return [...values.keys()][index] ?? null; },
  removeItem(key: string) { values.delete(key); },
  setItem(key: string, value: string) { values.set(key, String(value)); },
} satisfies Storage;
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });

const version = 99;
const first = createUser("Existing user", version);
setActiveUserId(first.id, version);
const second = createUser("New user", version);

assert.notEqual(first.id, second.id, "new user receives its own ID");
assert.equal(getActiveUserId(version), first.id, "creating a user does not activate it before the app saves the current user");
assert.deepEqual(listUsers(version).map((user) => user.id).sort(), [first.id, second.id].sort(), "new user is saved in the registry");
assert.notEqual(userStorageKey(first.id, version), userStorageKey(second.id, version), "each user has a separate settings/project storage key");

setActiveUserId(second.id, version);
assert.equal(getActiveUserId(version), second.id, "new user activates after the app completes its switch");

rotateBackups(version, "first-user-backup", first.id);
rotateBackups(version, "second-user-backup", second.id);
assert.equal(listBackups(version, first.id).length, 1, "first user lists only its own backup");
assert.equal(listBackups(version, second.id).length, 1, "second user lists only its own backup");
assert.match(storage.getItem(listBackups(version, first.id)[0].key) ?? "", /first-user-backup/);
assert.match(storage.getItem(listBackups(version, second.id)[0].key) ?? "", /second-user-backup/);

// Fresh launch seeds the two linked workshop users bound to their relative methods & CNC profiles
const ensured = ensureActiveUser(100, false);
const izzat = ensured.users.find((u) => u.name === IZZAT_USER_NAME);
const qarnawi = ensured.users.find((u) => u.name === QARNAWI_USER_NAME);
assert.ok(izzat && qarnawi, "linked users عزات ابو رياش and محمد القرناوي are seeded");
assert.equal(izzat.defaultMethodId, IZZAT_METHOD_ID, "عزات ابو رياش user is bound to عزات ابو رياش method");
assert.equal(qarnawi.defaultMethodId, QARNAWI_METHOD_ID, "محمد القرناوي user is bound to محمد القرناوي method");
assert.equal(izzat.defaultMachineProfileId, IZZAT_MACHINE_PROFILE_ID, "عزات ابو رياش user is bound to 12-Tool Syntec CNC profile");
assert.equal(qarnawi.defaultMachineProfileId, QARNAWI_MACHINE_PROFILE_ID, "محمد القرناوي user is bound to 20-Tool Syntec CNC profile");

// Guided New User Setup: clean defaults with custom sheet, thicknesses, Syntec Z25/Z120 Bottom Z0, and chosen T-slot
const cleanBuild = buildNewUserSettings(
  {
    name: "Operator 3",
    templateUserId: "clean",
    machineProfileId: QARNAWI_MACHINE_PROFILE_ID,
    activeCutToolNumber: 6,
    sheetW: 1220,
    sheetH: 3050,
    bodyThk: 19,
    mdfThk: 20,
    backThk: 8,
    defaultMethodId: IZZAT_METHOD_ID,
  },
  100,
  ensured.users,
);

assert.equal(cleanBuild.resolvedMethodId, IZZAT_METHOD_ID);
assert.equal(cleanBuild.resolvedMachineProfileId, QARNAWI_MACHINE_PROFILE_ID);
assert.equal(cleanBuild.settings.bodyThk, 19, "custom body thickness overrides method default");
assert.equal(cleanBuild.settings.mdfThk, 20, "custom MDF/door thickness overrides method default");
assert.equal(cleanBuild.settings.backThk, 8, "custom back thickness overrides method default");
assert.deepEqual(cleanBuild.settings.materialSheets.plywood, { w: 1220, h: 3050 });
assert.deepEqual(cleanBuild.settings.materialSheets.back, { w: 1220, h: 3050 });
assert.equal(cleanBuild.settings.cncSimulation.controller, SHARED_SYNTEC_STANDARD.controller);
assert.equal(cleanBuild.settings.cncSimulation.safeZ, 70);
assert.equal(cleanBuild.settings.cncSimulation.machineParkZ, 120);
assert.equal(cleanBuild.settings.cncSimulation.machineHomeX, 0);
assert.equal(cleanBuild.settings.cncSimulation.machineHomeY, 3050);
assert.equal(cleanBuild.settings.cncSimulation.materialZZero, "bottom");

const cleanProfile = cleanBuild.settings.machineProfiles.find((p) => p.id === cleanBuild.resolvedMachineProfileId);
assert.ok(cleanProfile);
assert.equal(cleanProfile.activeCutToolNumber, 6);
assert.equal(cleanProfile.postDialectId, "syntec-e60-atc");
assert.equal(cleanProfile.defaultSafeZ, 70);
assert.equal(cleanProfile.parkZ, 120);
assert.equal(cleanProfile.homeX, 0);
assert.equal(cleanProfile.homeY, 3050);
const slot6 = cleanProfile.tools.find((t) => t.toolNumber === 6);
assert.equal(slot6?.enabled, true, "chosen cut tool slot is enabled");

// Verify migrateSettings roundtrip preserves chosen T-slot even for non-linked machine presets
const verifiedPresetBuild = buildNewUserSettings(
  {
    name: "Operator Verified",
    templateUserId: "clean",
    machineProfileId: SYNTEC_E60_VERIFIED_MACHINE_ID,
    activeCutToolNumber: 7,
    sheetW: 1220,
    sheetH: 3050,
    bodyThk: 18,
    mdfThk: 18,
    backThk: 6,
  },
  100,
  ensured.users,
);
const roundtripped = migrateSettings(JSON.parse(JSON.stringify(verifiedPresetBuild.settings)));
const roundtrippedProf = roundtripped.machineProfiles.find((p) => p.id === SYNTEC_E60_VERIFIED_MACHINE_ID);
assert.equal(roundtrippedProf?.activeCutToolNumber, 7, "migrateSettings preserves chosen cut slot across reloads");
assert.deepEqual(roundtripped.materialSheets.plywood, { w: 1220, h: 3050 }, "migrateSettings preserves custom plywood sheet dimensions");

// Guided New User Setup: cloning an existing user keeps custom template settings without mutating the source user
const sourceSnapshot = {
  ...DEFAULT_SETTINGS,
  sheetMargin: 12,
  bodyThk: 18.5,
  mdfThk: 19.5,
  backThk: 5,
  materialSheets: {
    plywood: { w: 1220, h: 3050 },
    back: { w: 1220, h: 2440 },
    mdf: { w: 1220, h: 3050 },
  },
};
storage.setItem(userStorageKey(izzat.id, 100), JSON.stringify({ settings: sourceSnapshot }));

const readTemplate = readUserTemplateSettings(izzat.id, 100, ensured.users);
assert.equal(readTemplate.sheetMargin, 12);
assert.deepEqual(readTemplate.materialSheets.plywood, { w: 1220, h: 3050 });

const clonedBuild = buildNewUserSettings(
  {
    name: "Cloned Operator",
    templateUserId: izzat.id,
    machineProfileId: IZZAT_MACHINE_PROFILE_ID,
    activeCutToolNumber: 2,
    sheetW: 1220,
    sheetH: 2440,
    bodyThk: 16,
    mdfThk: 18,
    backThk: 6,
  },
  100,
  ensured.users,
);
assert.equal(clonedBuild.settings.sheetMargin, 12, "cloned user inherits non-overridden settings from source user");
assert.equal(clonedBuild.settings.bodyThk, 16, "cloned user accepts new body thickness override");
assert.deepEqual(clonedBuild.settings.materialSheets.plywood, { w: 1220, h: 2440 }, "cloned user accepts new sheet override");
assert.equal(
  JSON.parse(storage.getItem(userStorageKey(izzat.id, 100)) ?? "{}").settings.bodyThk,
  18.5,
  "source user's stored settings remain untouched after cloning",
);

console.log("PASS users: creation ordering, isolated storage keys, template cloning, and Syntec new-user setup");

