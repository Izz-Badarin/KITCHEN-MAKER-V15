import assert from "node:assert/strict";
import {
  adaptImportedCabinetsForActiveUser,
  applyUserLinkedMethod,
  buildNewUserSettings,
  createUser,
  enforceIzzatCabinetRule,
  ensureActiveUser,
  getActiveUserId,
  isIzzatConstructionLocked,
  IZZAT_USER_NAME,
  listUsers,
  QARNAWI_USER_NAME,
  readUserTemplateSettings,
  resolveImportedProjectNotice,
  setActiveUserId,
  SHARED_SYNTEC_STANDARD,
  userStorageKey,
} from "../src/lib/users";
import { DEFAULT_SETTINGS, makeCabinet, migrateSettings } from "../src/lib/defaults";
import { IZZAT_MACHINE_PROFILE_ID, QARNAWI_MACHINE_PROFILE_ID, SYNTEC_E60_VERIFIED_MACHINE_ID } from "../src/lib/atcTools";
import { cabinetConstructionBadge, DEFAULT_KITCHEN_SLIDE_PATTERN, defaultManufacturingMethods, IZZAT_KITCHEN_SLIDE_PATTERN, IZZAT_METHOD_ID, migrateManufacturingMethods, QARNAWI_METHOD_ID, resolveCabinetMethod, resolveCabinetShelfSettings } from "../src/lib/polyboard";
import { resolveSlidePatternX } from "../src/lib/model";
import { defaultCornerSpec } from "../src/lib/cornerGeometry";
import { projectJson, readProjectFile } from "../src/lib/export";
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

// Verify Izzat's method keeps saved overpass (H-33) or underpass (W-33) freely after migration
const tamperedMethods = defaultManufacturingMethods().map((m) =>
  m.id === IZZAT_METHOD_ID
    ? { ...m, structure: { ...m.structure, topPriority: "overpass" as const, bottomPriority: "overpass" as const } }
    : m,
);
const migratedMethods = migrateManufacturingMethods(tamperedMethods);
const izzatMethodAfter = migratedMethods.find((m) => m.id === IZZAT_METHOD_ID)!;
assert.equal(izzatMethodAfter.structure.topPriority, "overpass", "Izzat method preserves H-33 (overpass) topPriority after migration");
assert.equal(izzatMethodAfter.structure.bottomPriority, "overpass", "Izzat method preserves H-33 (overpass) bottomPriority after migration");

// Default built-in Izzat method still starts as W-33 (underpass/underpass)
const izzatDefaultMethod = defaultManufacturingMethods().find((m) => m.id === IZZAT_METHOD_ID)!;
assert.equal(izzatDefaultMethod.structure.topPriority, "underpass", "Izzat default topPriority starts at underpass (W-33)");
assert.equal(izzatDefaultMethod.structure.bottomPriority, "underpass", "Izzat default bottomPriority starts at underpass (W-33)");

// Verify Izzat and Mohammad BOTH have full W-33 / H-33 flexibility across all cabinet types
assert.equal(isIzzatConstructionLocked(izzat, DEFAULT_SETTINGS), false);
assert.equal(isIzzatConstructionLocked(qarnawi, DEFAULT_SETTINGS), false);

const mohammadBox = {
  ...makeCabinet("base", 600, 720, 560, "Base-H33"),
  methodId: QARNAWI_METHOD_ID,
  boxType: "bottom" as const,
  structureOverride: { topPriority: "overpass" as const, bottomPriority: "overpass" as const },
  panelOverrides: {
    top: { priority: "overpass" as const, customColor: "#ff0000" },
    bottom: { priority: "overpass" as const },
  },
};
const mohammadCorner = {
  ...makeCabinet("cornerBase", 900, 720, 900, "Corner-W33"),
  methodId: QARNAWI_METHOD_ID,
  cornerSpec: { ...defaultCornerSpec("diagonal"), constructionMethod: "w-minus-33" as const },
};
const mohammadBlind = {
  ...makeCabinet("cornerBase", 1000, 720, 560, "Blind-H33"),
  methodId: QARNAWI_METHOD_ID,
  boxType: "bottom" as const,
  structureOverride: { topPriority: "overpass" as const, bottomPriority: "overpass" as const },
  cornerSpec: { ...defaultCornerSpec("blindBase"), constructionMethod: "w-minus-33" as const },
};

const izzatDefaultMethods = defaultManufacturingMethods();
const izzatSettings: typeof DEFAULT_SETTINGS = { ...DEFAULT_SETTINGS, activeMethodId: IZZAT_METHOD_ID, manufacturingMethods: izzatDefaultMethods };
const qarnawiSettings: typeof DEFAULT_SETTINGS = { ...DEFAULT_SETTINGS, activeMethodId: QARNAWI_METHOD_ID, manufacturingMethods: izzatDefaultMethods };

const adaptedForIzzat = adaptImportedCabinetsForActiveUser([mohammadBox, mohammadCorner, mohammadBlind], izzat, izzatSettings);
assert.equal(adaptedForIzzat[0].methodId, undefined, "imported box clears source methodId");
assert.equal(adaptedForIzzat[0].width, 600, "physical cabinet width preserved");
assert.equal(adaptedForIzzat[0].boxType, "bottom", "Izzat keeps H-33 bottom preset on standard boxes");
assert.equal(adaptedForIzzat[0].panelOverrides?.top?.customColor, "#ff0000", "non-priority panel override preserved");
assert.equal(adaptedForIzzat[0].panelOverrides?.top?.priority, "overpass", "top panel priority override preserved for Izzat");
assert.equal(adaptedForIzzat[0].panelOverrides?.bottom?.priority, "overpass", "bottom panel priority override preserved for Izzat");
const izzatBoxMethod = resolveCabinetMethod(adaptedForIzzat[0], izzatSettings);
assert.equal(izzatBoxMethod.structure.topPriority, "overpass", "Izzat box resolves to H-33 top when chosen");
assert.equal(izzatBoxMethod.structure.bottomPriority, "overpass", "Izzat box resolves to H-33 bottom when chosen");

assert.equal(adaptedForIzzat[1].methodId, undefined, "imported corner clears source methodId");
assert.equal(adaptedForIzzat[1].cornerSpec?.constructionMethod, "w-minus-33", "Izzat polygon corner keeps W-33 when chosen");

assert.equal(adaptedForIzzat[2].methodId, undefined, "imported blind corner clears source methodId");
assert.equal(adaptedForIzzat[2].boxType, "bottom", "Izzat blind corner box keeps H-33 when chosen");
const izzatBlindMethod = resolveCabinetMethod(adaptedForIzzat[2], izzatSettings);
assert.equal(izzatBlindMethod.structure.topPriority, "overpass");
assert.equal(izzatBlindMethod.structure.bottomPriority, "overpass");

const adaptedForMohammad = adaptImportedCabinetsForActiveUser([mohammadBox, mohammadCorner], qarnawi, qarnawiSettings);
assert.equal(adaptedForMohammad[0].methodId, undefined, "Mohammad import clears source methodId");
assert.equal(adaptedForMohammad[0].structureOverride?.topPriority, "overpass", "Mohammad keeps W-33/H-33 override flexibility");
assert.equal(adaptedForMohammad[1].cornerSpec?.constructionMethod, "w-minus-33", "Mohammad keeps corner W-33/H-33 flexibility");

// Direct enforceIzzatCabinetRule check preserves W-33 / H-33 choices while still clearing foreign methodId
const legacyCorner = {
  ...makeCabinet("cornerBase", 900, 720, 900, "LegacyCorner"),
  cornerSpec: { ...defaultCornerSpec("lazySusan"), constructionMethod: "w-minus-33" as const },
};
assert.equal(enforceIzzatCabinetRule(legacyCorner).cornerSpec?.constructionMethod, "w-minus-33");

// Shared badge helper + resolveCabinetMethod honors both H-33 and W-33 overrides under IZZAT_METHOD_ID
const rawIzzatH33Box = {
  ...makeCabinet("base", 600, 720, 560, "IzzatH33Box"),
  methodId: IZZAT_METHOD_ID,
  structureOverride: { topPriority: "overpass" as const, bottomPriority: "overpass" as const },
  panelOverrides: {
    top: { priority: "overpass" as const },
    bottom: { priority: "overpass" as const },
  },
};
const rawIzzatW33Box = {
  ...makeCabinet("base", 600, 720, 560, "IzzatW33Box"),
  methodId: IZZAT_METHOD_ID,
  structureOverride: { topPriority: "underpass" as const, bottomPriority: "underpass" as const },
};
const resolvedIzzatH33 = resolveCabinetMethod(rawIzzatH33Box, izzatSettings);
assert.equal(resolvedIzzatH33.structure.topPriority, "overpass", "resolveCabinetMethod honors H-33 top for IZZAT_METHOD_ID");
assert.equal(resolvedIzzatH33.structure.bottomPriority, "overpass", "resolveCabinetMethod honors H-33 bottom for IZZAT_METHOD_ID");
assert.equal(cabinetConstructionBadge(rawIzzatH33Box, izzatSettings), "H−33", "badge shows H−33 for Izzat H-33 standard box");
assert.equal(cabinetConstructionBadge(rawIzzatW33Box, izzatSettings), "W−33", "badge shows W−33 for Izzat W-33 standard box");
assert.equal(cabinetConstructionBadge(adaptedForIzzat[2], izzatSettings), "H−33", "badge shows H−33 for Izzat H-33 blind corner");
assert.equal(cabinetConstructionBadge(adaptedForIzzat[1], izzatSettings), "W−33", "badge shows W−33 for Izzat W-33 polygon corner");
assert.equal(cabinetConstructionBadge(adaptedForMohammad[0], qarnawiSettings), "H−33", "badge shows H−33 for Mohammad H-33 box");
assert.equal(cabinetConstructionBadge(adaptedForMohammad[1], qarnawiSettings), "W−33", "badge shows W−33 for Mohammad W-33 polygon corner");

// User-switch method enforcement: persisted Izzat blob stuck on Mohammad's method heals immediately
const izzatStuckOnMohammad = applyUserLinkedMethod(
  { ...qarnawiSettings, activeMethodId: QARNAWI_METHOD_ID },
  izzat,
);
assert.equal(izzatStuckOnMohammad.changed, true, "switching to Izzat detects stale Mohammad activeMethodId");
assert.equal(izzatStuckOnMohammad.settings.activeMethodId, IZZAT_METHOD_ID, "Izzat activeMethodId forced back to IZZAT_METHOD_ID");

// Mohammad stuck on Izzat's method heals back to Mohammad's method
const mohammadStuckOnIzzat = applyUserLinkedMethod(
  { ...izzatSettings, activeMethodId: IZZAT_METHOD_ID },
  qarnawi,
);
assert.equal(mohammadStuckOnIzzat.changed, true, "switching to Mohammad detects stale Izzat activeMethodId");
assert.equal(mohammadStuckOnIzzat.settings.activeMethodId, QARNAWI_METHOD_ID, "Mohammad activeMethodId restored to QARNAWI_METHOD_ID");

// Stale cab.methodId pointing to Mohammad is cleared by enforceIzzatCabinetRule, while resolveCabinetMethod honors explicit cab.methodId / H-33 overrides
const enforcedIzzatCab = enforceIzzatCabinetRule({ ...mohammadBox });
assert.equal(enforcedIzzatCab.methodId, undefined, "enforceIzzatCabinetRule clears foreign methodId from Izzat cabinets");
assert.equal(resolveCabinetMethod(mohammadBox, izzatSettings).id, QARNAWI_METHOD_ID, "resolveCabinetMethod honors explicit cab.methodId");
assert.equal(resolveCabinetMethod(mohammadBox, izzatSettings).structure.topPriority, "overpass");
assert.equal(cabinetConstructionBadge(mohammadBox, izzatSettings), "H−33", "badge shows H−33 when cab has overpass overrides");
assert.equal(resolveCabinetShelfSettings(mohammadBox, izzatSettings).shelfHoleCenter, izzatSettings.shelfHoleCenter, "shelf settings ignore stale Mohammad cab.methodId when project is Izzat");

// Izzat kitchen drawer slide-hole X pattern: [36.5, 69.5, 252.5, 293.5] for 45cm & 50cm; Mohammad stays [38, 61, 261.5, 294.5]
assert.deepEqual(izzatMethodAfter.workshopSettings?.kitchenSlideHolePattern, [36.5, 69.5, 252.5, 293.5]);
assert.deepEqual(izzatStuckOnMohammad.settings.slideHolePatterns.kitchen, [...IZZAT_KITCHEN_SLIDE_PATTERN]);
assert.deepEqual(mohammadStuckOnIzzat.settings.slideHolePatterns.kitchen, [...DEFAULT_KITCHEN_SLIDE_PATTERN]);
const alreadyIzzatStalePattern = applyUserLinkedMethod(
  {
    ...izzatSettings,
    slideHolePatterns: { ...izzatSettings.slideHolePatterns, kitchen: [...DEFAULT_KITCHEN_SLIDE_PATTERN] },
  },
  izzat,
);
assert.equal(alreadyIzzatStalePattern.changed, true, "existing Izzat workspace upgrades stale default kitchen X pattern");
assert.deepEqual(alreadyIzzatStalePattern.settings.slideHolePatterns.kitchen, [36.5, 69.5, 252.5, 293.5]);
assert.deepEqual(
  resolveSlidePatternX({ slideDepthCm: 45 }, true, izzatSettings, adaptedForIzzat[0]),
  [36.5, 69.5, 252.5, 293.5],
  "Izzat 45cm kitchen drawer resolves to [36.5, 69.5, 252.5, 293.5]",
);
assert.deepEqual(
  resolveSlidePatternX({ slideDepthCm: 50 }, true, izzatSettings, adaptedForIzzat[0]),
  [36.5, 69.5, 252.5, 293.5],
  "Izzat 50cm kitchen drawer resolves to [36.5, 69.5, 252.5, 293.5]",
);
assert.deepEqual(
  resolveSlidePatternX({ slideDepthCm: 50 }, true, qarnawiSettings, adaptedForMohammad[0]),
  [38, 61, 261.5, 294.5],
  "Mohammad 50cm kitchen drawer stays [38, 61, 261.5, 294.5]",
);
const migratedIzzatSettings = migrateSettings({
  ...DEFAULT_SETTINGS,
  activeMethodId: IZZAT_METHOD_ID,
  slideHolePatterns: { ...DEFAULT_SETTINGS.slideHolePatterns, kitchen: [...DEFAULT_KITCHEN_SLIDE_PATTERN] },
});
assert.deepEqual(migratedIzzatSettings.slideHolePatterns.kitchen, [36.5, 69.5, 252.5, 293.5]);

// Export stamps author metadata and readProjectFile round-trips it cleanly
const jsonText = projectJson(
  [mohammadBox],
  qarnawiSettings,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  { id: qarnawi.id, name: qarnawi.name },
);
const fakeFile = { text: async () => jsonText } as File;
void readProjectFile(fakeFile).then((parsed) => {
  assert.equal(parsed.savedByUserId, qarnawi.id, "readProjectFile preserves savedByUserId");
  assert.equal(parsed.savedByUserName, qarnawi.name, "readProjectFile preserves savedByUserName");

  // Toast notice wording checks
  assert.equal(
    resolveImportedProjectNotice("job.json", qarnawi, qarnawi.id, qarnawi.name, false),
    "Loaded job.json",
  );
  assert.match(
    resolveImportedProjectNotice("job.json", izzat, qarnawi.id, qarnawi.name, true),
    /عزات ابو رياش.*Dual W-33 \/ H-33.*محمد القرناوي/,
  );
  assert.match(
    resolveImportedProjectNotice("legacy.json", izzat, undefined, undefined, true),
    /عزات ابو رياش.*Dual W-33 \/ H-33/,
  );
  assert.match(
    resolveImportedProjectNotice("job.json", qarnawi, izzat.id, izzat.name, false),
    /محمد القرناوي.*عزات ابو رياش/,
  );

  console.log("PASS users: creation ordering, isolated storage keys, template cloning, Syntec setup, per-user JSON import, and Izzat dual W-33/H-33 support");
});
