import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, formatCncSheetFilename, formatCncSheetLabel, gapForCutBit, makeCabinet, migrateSettings, validateSettings } from "../src/lib/defaults";
import { applyRoomPreset, arrangeCabinetsForPreset } from "../src/lib/polyboard";
import {
  computeEqualStepDownDepths,
  estimatePartToolpath,
  generateToolpaths,
  relativeDifferencePercent,
  toolpathGeometrySignature,
  validateToolpathSetup,
  type ToolpathSetup,
} from "../src/lib/toolpath";
import type { Part, ToolpathValidationRecord } from "../src/types";

const profile = {
  ...DEFAULT_SETTINGS.machineProfiles[0],
  customConfigured: false,
  controller: "grbl" as const,
  toolLibraryId: undefined,
  operationToolingId: undefined,
  activeCutToolNumber: 1,
  activeDrillToolNumber: 2,
  toolDiameter: 4,
  maxStepDown: 6,
  feedRate: 1000,
  plungeRate: 300,
  rapidRate: 3000,
  tools: DEFAULT_SETTINGS.machineProfiles[0].tools.map((tool) => tool.toolNumber === 1
    ? { ...tool, enabled: true, diameter: 4, maxStepDown: 6, feedRate: 1000, plungeRate: 300 }
    : tool.toolNumber === 2
      ? { ...tool, kind: "drill" as const, enabled: true, diameter: 4.9, maxStepDown: 3, feedRate: 1200, plungeRate: 400 }
      : { ...tool, enabled: false }),
};

function fixture(overrides: Partial<Part> = {}): Part {
  return {
    cabId: "validation",
    cabName: "Validation fixtures",
    name: "Panel",
    w: 100,
    h: 50,
    qty: 1,
    material: "plywood",
    thickness: 12,
    band: {},
    holes: [],
    grooves: [],
    cutouts: [],
    shape: "rect",
    outline: [],
    grain: false,
    note: "",
    ...overrides,
  };
}

const plainPanel = fixture();
const plainPaths = generateToolpaths(plainPanel, profile.toolDiameter);
assert.equal(plainPaths.length, 1, "plain rectangular panel generates one profile path");
assert.deepEqual(plainPaths[0].points, [[-2, -2], [102, -2], [102, 52], [-2, 52]], "rectangular perimeter includes outside tool radius");
assert.equal(estimatePartToolpath(plainPanel, profile).cuttingDistanceMm, 632, "estimated path length is perimeter times depth passes");

const opsPanel = fixture({
  holes: [{ x: 20, y: 20, dia: 12, depth: 8, kind: "shelf" }],
  grooves: [{ x1: 20, y1: 35, x2: 80, y2: 35, width: 8, kind: "slot" }],
  cutouts: [
    { id: "round", shape: "circle", x: 70, y: 20, diameter: 20 },
    { id: "square", shape: "rect", x: 40, y: 10, width: 20, height: 15 },
  ],
});
const opPaths = generateToolpaths(opsPanel, profile.toolDiameter);
assert.deepEqual(
  opPaths.map((path) => path.kind),
  ["profile", "cutout", "cutout", "hole", "hole", "hole", "hole", "hole", "groove", "groove", "groove"],
  "area-clear holes and wide grooves receive ArtCAM 2018 inside-out offset area-clearance passes",
);
assert.equal(opPaths.find((path) => path.id === "cutout-round")?.radius, 8, "round cutout centerline radius is compensated");
assert.deepEqual(opPaths.find((path) => path.id === "cutout-square")?.points?.[0], [42, 12], "rectangular cutout path offsets inward");
assert.ok(
  opPaths.filter((path) => path.id.startsWith("hole-0-ring-")).map((path) => path.radius)
    .every((radius, index) => radius != null && Math.abs(radius - [0.4, 1.6, 2.8, 4][index]) < 1e-8),
  "concentric pocket lanes are spaced by 30% of the cutter diameter inside-out",
);
assert.ok(
  opPaths.findIndex((path) => path.id === "hole-0-center") < opPaths.findIndex((path) => path.id === "hole-0-ring-1"),
  "router-bored holes clear the center core before stepping outward to concentric rings",
);
assert.ok(opPaths.some((path) => path.id === "hole-0-center" && path.radius === 0), "router-bored holes clear the center instead of leaving a plug");
const groovePaths = opPaths.filter((path) => path.kind === "groove");
assert.ok(groovePaths.length >= 2, "wide grooves generate multi-ring offset area clearance");
const outerGroove = groovePaths[groovePaths.length - 1]!;
assert.equal(outerGroove.closed, true, "final ArtCAM area-clearance pass closes cleanly on the exact pocket boundary");
assert.deepEqual(
  outerGroove.points,
  [[22, 33], [78, 33], [78, 37], [22, 37]],
  "outer groove finish ring follows the radius-compensated pocket perimeter",
);
assert.ok(
  groovePaths[0]!.closed === true
    ? Math.min(...groovePaths[0]!.points!.map((p) => p[0])) >= 22
    : groovePaths[0]!.points![0][0] >= 22,
  "innermost groove clearing pass stays inside the pocket perimeter",
);
assert.ok(
  groovePaths.every((gp) => (gp.points ?? []).every(([x, y]) => x >= 22 - 1e-6 && x <= 78 + 1e-6 && y >= 33 - 1e-6 && y <= 37 + 1e-6)),
  "all area-clearance groove passes stay strictly within the compensated pocket boundary",
);
const assignedPaths = generateToolpaths(opsPanel, profile);
assert.ok(assignedPaths.filter((path) => path.kind !== "hole").every((path) => path.toolNumber === 1), "router operations use the active T1 cutter");
assert.ok(assignedPaths.filter((path) => path.kind === "hole").every((path) => path.toolNumber === 1), "oversized holes are pocketed with the router tool instead of the smaller drill");
assert.ok(assignedPaths.some((path) => path.id === "hole-0-center"), "router pocket includes a center-clearing pass");
const shelfPinPaths = generateToolpaths(fixture({ holes: [{ x: 20, y: 20, dia: 4.9, depth: 8, kind: "shelf" }] }), profile);
assert.equal(shelfPinPaths.find((path) => path.kind === "hole")?.toolNumber, 2, "matching shelf-pin hole uses the active T2 drill");
assert.equal(shelfPinPaths.find((path) => path.kind === "hole")?.toolDiameter, 4.9, "drill paths carry the configured drill diameter");
assert.equal(shelfPinPaths.find((path) => path.kind === "hole")?.radius, 0, "drill paths represent a plunge point rather than a cutter-center circle");

const shapedPart = fixture({
  shape: "poly",
  outline: [[0, 0], [100, 0], [100, 40], [40, 40], [40, 80], [0, 80]],
  w: 100,
  h: 80,
});
const shapedProfile = generateToolpaths(shapedPart, profile.toolDiameter).find((path) => path.kind === "profile");
assert.deepEqual(shapedProfile?.points, [[-2, -2], [102, -2], [102, 42], [42, 42], [42, 82], [-2, 82]], "concave shaped perimeter offsets around inside corners");

const setup: ToolpathSetup = {
  stockWidth: 110,
  stockHeight: 60,
  stockThickness: 12,
  safeZ: 10,
  origin: "bottom-left",
  clamps: [],
};
assert.ok(!validateToolpathSetup(plainPanel, profile, setup, plainPaths).some((issue) => issue.message.includes("clamp")), "vacuum hold-down does not require or warn about modeled clamps");
const profileWithNoAssignedDrill = { ...profile, activeDrillToolNumber: 0 };
assert.ok(
  !validateToolpathSetup(plainPanel, profileWithNoAssignedDrill, setup, plainPaths).some((issue) => issue.message.includes("drill step-down")),
  "a profile with no assigned drill does not report a duplicate drill step-down requirement",
);
const cutterWithMissingStepDown = {
  ...profile,
  tools: profile.tools.map((tool) => tool.toolNumber === 1 ? { ...tool, maxStepDown: 0 } : tool),
};
const cutterStepDownIssues = validateToolpathSetup(plainPanel, cutterWithMissingStepDown, setup, plainPaths);
assert.ok(
  cutterStepDownIssues.some((issue) => issue.message === "T1 maximum step-down must be a finite value greater than zero."),
  "the cutter's missing step-down is reported once with an actionable field name",
);
assert.ok(
  !cutterStepDownIssues.some((issue) => issue.message.startsWith("T1 must have positive finite")),
  "tool-path validation avoids a duplicate generic message for cutter values already listed individually",
);
const drillWithMissingStepDown = {
  ...profile,
  tools: profile.tools.map((tool) => tool.toolNumber === 2 ? { ...tool, maxStepDown: 0 } : tool),
};
const drillStepDownIssues = validateToolpathSetup(
  fixture({ holes: [{ x: 20, y: 20, dia: 4.9, depth: 8, kind: "shelf" }] }),
  drillWithMissingStepDown,
  setup,
);
assert.ok(
  drillStepDownIssues.some((issue) => issue.message === "T2 drill step-down must be a finite value greater than zero."),
  "an assigned drill used by a hole operation still requires a valid step-down",
);
assert.ok(
  !drillStepDownIssues.some((issue) => issue.message.startsWith("T2 must have positive finite")),
  "an assigned drill's missing step-down is not reported a second time with a generic message",
);
assert.ok(
  validateToolpathSetup(plainPanel, profile, { ...setup, clamps: [{ id: "edge", x: 99, y: 20, width: 5, height: 10 }] }, plainPaths)
    .some((issue) => issue.level === "error" && issue.message.includes('hit clamp "edge"')),
  "cutter sweep detects a clamp in its path",
);
assert.ok(
  !validateToolpathSetup(plainPanel, profile, { ...setup, clamps: [{ id: "clear", x: 45, y: 20, width: 10, height: 10 }] }, plainPaths)
    .some((issue) => issue.message.includes('hit clamp "clear"')),
  "path bounds do not falsely flag a clamp that is inside the panel and clear of the actual edge path",
);
assert.ok(
  validateToolpathSetup(plainPanel, profile, { ...setup, stockWidth: 103 }, plainPaths)
    .some((issue) => issue.level === "error" && issue.message.includes("overhangs the configured stock") && issue.message.includes("Right")),
  "tool radius is included in stock-edge clearance",
);
const importedRoundoverProfile = {
  ...profile,
  tools: profile.tools.map((tool) => tool.toolNumber === 1
    ? { ...tool, toolShape: "roundover" as const, sourceRecordType: "tpmDB_RoundoverTool" }
    : tool),
};
assert.ok(
  validateToolpathSetup(plainPanel, importedRoundoverProfile, setup, plainPaths)
    .some((issue) => issue.level === "error" && issue.message.includes("only supports")),
  "production validation blocks imported cutter shapes not modeled by the 2D toolpath",
);

const signature = toolpathGeometrySignature(opsPanel);
assert.equal(signature, toolpathGeometrySignature({ ...opsPanel, cabName: "Renamed job", cabId: "another-cab" }), "geometry signature ignores cabinet identity and labels");
assert.notEqual(signature, toolpathGeometrySignature({ ...opsPanel, w: opsPanel.w + 1 }), "geometry signature changes when machining dimensions change");
assert.equal(relativeDifferencePercent(110, 100), 10, "CAM comparison reports percent deviation from reference");
assert.equal(relativeDifferencePercent(90, 100), -10, "CAM comparison reports negative deviation from reference");
assert.equal(relativeDifferencePercent(100, 0), null, "CAM comparison handles invalid zero reference");

const record: ToolpathValidationRecord = {
  id: "real-cam-sample",
  jobName: "Imported trusted CAM sample",
  partKey: "validation|Validation fixtures|Panel",
  geometrySignature: signature,
  profileId: profile.id,
  appCutDistanceMm: 1000,
  appEstimatedSeconds: 100,
  referenceCutDistanceMm: 950,
  referenceSeconds: 120,
  recordedAt: "2026-11-04T00:00:00.000Z",
};
const migrated = migrateSettings({ toolpathValidationRecords: [record] });
assert.deepEqual(migrated.toolpathValidationRecords, [record], "trusted CAM comparison records survive settings migration");
assert.deepEqual(migrateSettings({ bodyThk: 18 }).toolpathValidationRecords, [], "legacy projects receive an empty comparison history");
assert.equal(migrated.machineProfiles[0].tools.length, 12, "default profile provides all twelve numbered tool slots");
assert.equal(migrated.machineProfiles[0].controller, "syntec-atc", "the default CNC post is Syntec ATC only");
assert.equal(migrated.machineProfiles[0].tools[2].name, "T3 End Mill 12.7 mm", "T3 name comes from the supplied ATC TDB");
assert.equal(migrated.machineProfiles[0].tools[1].kind, "router", "unassigned T2 is not fabricated as a drill");
assert.equal(migrated.machineProfiles[0].tools[2].diameter, 12.7, "T3 diameter comes from the ATC TDB");
assert.equal(migrated.machineProfiles[0].tools[4].kind, "router", "the ATC TDB's T5 end mill remains a router");
assert.equal(migrated.machineProfiles[0].activeDrillToolNumber, 0, "no clamp drill is assumed until a matching physical Ø10mm drill is configured");
assert.equal(migrated.machineProfiles[0].spindleSpeed, 15000, "default Syntec profile adopts the spindle speed in the tool-edit reference");
assert.equal(migrated.machineProfiles[0].spindleSpeedConfigured, true, "reference spindle RPM is available for the Syntec preset");
const legacyProfile = {
  id: "legacy-machine",
  name: "Legacy machine",
  toolDiameter: 6,
  maxStepDown: 2,
  feedRate: 1800,
  plungeRate: 450,
  rapidRate: 5000,
} as typeof DEFAULT_SETTINGS.machineProfiles[number];
const migratedLegacyProfile = migrateSettings({ machineProfiles: [legacyProfile] }).machineProfiles[0];
assert.deepEqual(
  [migratedLegacyProfile.tools[2].diameter, migratedLegacyProfile.tools[2].maxStepDown, migratedLegacyProfile.tools[2].feedRate, migratedLegacyProfile.tools[2].plungeRate],
  [12.7, 0, 9000, 9000],
  "legacy profile values are replaced with source TDB geometry and updated process rates without inventing step-down",
);
assert.equal(migratedLegacyProfile.controller, "syntec-atc", "legacy profiles migrate to the only supported output format");
assert.equal(migratedLegacyProfile.toolLibraryId, "atc-tools-tdb-v2", "migrated profiles use the corrected ATC TDB tool library");
const legacyRpmProfile = { ...legacyProfile, spindleSpeed: 18000 } as typeof DEFAULT_SETTINGS.machineProfiles[number];
const migratedUnverifiedRpm = migrateSettings({ machineProfiles: [legacyRpmProfile] }).machineProfiles[0];
assert.equal(migratedUnverifiedRpm.spindleSpeed, 15000, "legacy estimated RPM is replaced by the spindle speed in the Syntec reference");
const tdbBaseProfile = DEFAULT_SETTINGS.machineProfiles.find((item) => !item.customConfigured) ?? DEFAULT_SETTINGS.machineProfiles[0];
const profileWithoutDrill = {
  ...tdbBaseProfile,
  tools: tdbBaseProfile.tools.map((tool) => tool.toolNumber === 5 ? { ...tool, kind: "router" as const } : tool),
};
const repairedProfileSettings = migrateSettings({
  ...DEFAULT_SETTINGS,
  machineProfiles: [profileWithoutDrill],
  activeMachineProfileId: profileWithoutDrill.id,
});
assert.equal(repairedProfileSettings.machineProfiles[0].tools[4].kind, "router", "migration keeps the T5 end mill in its correct router role");
assert.equal(repairedProfileSettings.machineProfiles[0].tools[2].name, "T3 End Mill 12.7 mm", "saved custom tool names are replaced by the TDB definition");
assert.equal(repairedProfileSettings.machineProfiles[0].activeDrillToolNumber, 0, "the default profile has no assumed clamp drill");
assert.ok(
  !validateSettings(repairedProfileSettings).some((issue) => issue.message.includes("active drill tool must be enabled")),
  "migrated profiles retain their valid cutter setup without fabricating a drill",
);
assert.equal(
  validateSettings(DEFAULT_SETTINGS).filter((issue) => issue.level === "error").length,
  0,
  "default settings with 12-tool عزات and 20-tool محمد profiles pass settings validation cleanly",
);

assert.deepEqual(computeEqualStepDownDepths(16.5, 10), [8.25, 16.5], "16.5mm cut with 10mm max step-down splits into two equal 8.25mm passes");
assert.deepEqual(computeEqualStepDownDepths(18, 10), [9, 18], "18mm cut with 10mm max step-down splits into two equal 9mm passes");
assert.equal(gapForCutBit(6), 6.01, "6mm cut bit auto-sets part gap to 6.01mm");
assert.equal(gapForCutBit(4), 4.01, "4mm cut bit auto-sets part gap to 4.01mm");
assert.equal(
  formatCncSheetLabel(DEFAULT_SETTINGS, { material: "back", matId: null, thickness: 5 }, 0),
  "Back (veneer) 5mm — Sheet 1",
  "CNC sheet UI label includes material name beside sheet number",
);
assert.equal(
  formatCncSheetFilename(DEFAULT_SETTINGS, { material: "back", matId: null, thickness: 5, index: 0 }, "syntec-atc", ".TXT"),
  "V1__Sheet_1 Back_veneer_Sheet_1_5mm.TXT",
  "CNC export filename uses shop V1__Sheet_1 Back_veneer_Sheet_1_5mm.TXT format",
);
const testCabs = [
  makeCabinet("base", 600, 720, 560, "C1"),
  makeCabinet("base", 600, 720, 560, "C2"),
  makeCabinet("base", 600, 720, 560, "C3"),
  makeCabinet("base", 600, 720, 560, "C4"),
];
const lRoom = applyRoomPreset("l-shape");
const lArranged = arrangeCabinetsForPreset(testCabs, lRoom);
assert.ok(lArranged.some((c) => c.plan?.rotDeg === 90), "L-shape preset rotates trailing cabinets onto the east wall");
const uRoom = applyRoomPreset("u-shape");
const uArranged = arrangeCabinetsForPreset(testCabs, uRoom);
assert.ok(uArranged.some((c) => c.plan?.rotDeg === 270) && uArranged.some((c) => c.plan?.rotDeg === 90), "U-shape preset distributes cabinets across west, north, and east walls");
const gRoom = applyRoomPreset("galley");
const gArranged = arrangeCabinetsForPreset(testCabs, gRoom);
assert.ok(gArranged.some((c) => c.plan?.rotDeg === 0) && gArranged.some((c) => c.plan?.rotDeg === 180), "Galley preset splits cabinets across north and south walls");

// Verify ATC toolpath generation preserves 1mm depth for hanging rail holes (kind: "rail")
// while shelf pin holes (kind: "shelf") continue using the 12mm ATC depth rule.
const railAndShelfPart: Part = {
  id: "rail-depth-part",
  cabId: "c-rail",
  cabName: "Rail Wardrobe",
  name: "Side panel L",
  material: "plywood",
  thickness: 16.5,
  w: 560,
  h: 2400,
  qty: 1,
  band: {},
  grain: true,
  noRotate: false,
  holes: [
    { x: 280, y: 2330, dia: 4, depth: 1, kind: "rail" },
    { x: 280, y: 2298, dia: 4, depth: 1, kind: "rail" },
    { x: 39, y: 1200, dia: 4.9, depth: 12, kind: "shelf" },
  ],
  grooves: [],
};
const atcProfile = DEFAULT_SETTINGS.machineProfiles.find((p) => p.controller === "syntec-atc") ?? DEFAULT_SETTINGS.machineProfiles[0];
const railPaths = generateToolpaths(railAndShelfPart, atcProfile).filter((tp) => tp.kind === "hole");
assert.equal(railPaths.length, 3, "expected 2 rail holes + 1 shelf hole toolpath");
assert.equal(railPaths[0].depth, 1, "ATC must preserve 1mm depth for first hanging rail hole");
assert.equal(railPaths[1].depth, 1, "ATC must preserve 1mm depth for second hanging rail hole");
assert.equal(railPaths[2].depth, 12, "ATC must preserve 12mm depth for shelf pin hole");

console.log("PASS toolpath validation fixtures: rectangle, concave profile, cutouts, holes, grooves, stock/clamp clearance, CAM comparison, migration, equal step-down, cut bit gap, sheet naming, room presets, rail 1mm depth preservation");
