import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  buildK4GoldenIntermediateProgram,
  compileSyntecPostProgram,
  K4_GOLDEN_REFERENCE,
  SYNTEC_CAPABILITY_MATRIX,
  toSyntecCrlf,
} from "../src/lib/syntecPostProcessor";
import {
  createIzzat12ToolPreset,
  createQarnawi20ToolPreset,
  createSyntecE60VerifiedPreset,
  IZZAT_MACHINE_PROFILE_ID,
  optimizeAtcOperationSequence,
  QARNAWI_MACHINE_PROFILE_ID,
  recommendAtcToolForOperation,
  SYNTEC_E60_VERIFIED_MACHINE_ID,
} from "../src/lib/atcTools";
import {
  generateOperationToolpaths,
  generatePointToPointProgram,
  partCanonicalKey,
  recognizePartOperations,
} from "../src/lib/camEngine";
import { runCncValidation } from "../src/lib/cncValidation";
import { DEFAULT_SETTINGS, migrateSettings } from "../src/lib/defaults";
import {
  cncSheetDefaultStartNodes,
  cncSheetPartOrder,
  generateCncProgram,
  generateCncSheetProgram,
} from "../src/lib/gcode";
import { generateToolpaths } from "../src/lib/toolpath";
import { buildSheetMachiningIR, postProcessorRegistry } from "../src/lib/postProcessors";
import type { Sheet } from "../src/lib/nesting";
import type { CncOperationSpec, Part } from "../src/types";

// 1. Exact character-for-character & line-by-line Golden Test against real Syntec E60 file K4_0c078492.TXT
const k4Path = path.resolve(process.cwd(), "public/assets/aistudio/K4_0c078492.TXT");
const realK4Text = readFileSync(k4Path, "utf8");
const compiledK4 = compileSyntecPostProgram(buildK4GoldenIntermediateProgram(), {
  lineEnding: "\r\n",
  trailingNewline: true,
  preserveModalSlotSpacing: true,
});

assert.equal(realK4Text.includes("\r\n"), true, "reference K4.TXT uses CRLF line endings");
assert.equal(compiledK4, realK4Text, "compiled Syntec K4 output matches public/assets/aistudio/K4_0c078492.TXT byte-for-byte");
assert.equal(K4_GOLDEN_REFERENCE, realK4Text, "exported K4_GOLDEN_REFERENCE matches real K4.TXT verbatim");
assert.equal(compiledK4.split("\r\n").length, 35, "golden K4 program contains exact 35 CRLF split lines");

// Also verify capability matrix preserves honest reference status separation
assert.equal(
  SYNTEC_CAPABILITY_MATRIX.find((c) => c.id === "multitool-atc-sequence")?.status,
  "configured",
  "multi-tool ATC TOOLCHANGE sequence is honestly classified as configured (untested in K4.TXT)",
);
assert.equal(
  SYNTEC_CAPABILITY_MATRIX.find((c) => c.id === "machine-travel-and-magazine")?.status,
  "unverified",
  "physical machine travel & ATC magazine size are marked unverified until measured",
);

// 2. Multi-tool ATC TOOLCHANGE, G3 CCW arc, G55 WCS, and toSyntecCrlf
const multiToolProgram = compileSyntecPostProgram(
  {
    programName: "SYNTEC_MULTI_TEST",
    stock: { x: 2440, y: 1220, z: 18 },
    workOffset: "G55",
    homeX: 0,
    homeY: 3060,
    parkZ: 100,
    segments: [
      {
        toolNumber: 4,
        toolDescription: "4.000 mm dia. slot drill",
        spindleRpm: 15000,
        motions: [
          { kind: "rapid", x: 100, y: 100, z: 100, forceFirst: true },
          { kind: "line", z: 9, f: 2400, forceFirst: true },
          { kind: "ccw_arc", x: 120, y: 120, i: 0, j: 20, f: 3600 },
        ],
      },
      {
        toolNumber: 5,
        toolDescription: "T5 - 35 mm Hinge Boring Tool",
        spindleRpm: 4500,
        motions: [
          { kind: "rapid", x: 250, y: 250, z: 100, forceFirst: true },
          { kind: "line", z: 5, f: 1500, forceFirst: true },
        ],
      },
    ],
  },
  { lineEnding: "\n", trailingNewline: false, preserveModalSlotSpacing: false },
);

assert.ok(multiToolProgram.startsWith("(SYNTEC_MULTI_TEST)\n(STOCK) (X=2440.000, Y=1220.000, Z=18.000)\nG90 G80 G55\n"), "supports G55 WCS and Syntec stock header");
assert.ok(multiToolProgram.includes("G3 X120.0000 Y120.0000 I0.0000 J20.0000 F3600"), "formats G3 CCW arc with 4-decimal incremental I/J");
assert.ok(
  multiToolProgram.includes("G0 Z100.0000\nM5\nG49\nT5\nG43 H5\nG0 X0.0000 Y3060.0000\n(TOOL NUMBER:5) (T5 - 35 mm Hinge Boring Tool)\nM3 S4500"),
  "emits configured multi-tool ATC sequence without M6",
);
assert.equal(multiToolProgram.includes("M6"), false, "Syntec ATC output never emits M6");
assert.equal(multiToolProgram.includes("G21"), false, "Syntec output omits G21");
assert.equal(multiToolProgram.includes("%"), false, "Syntec output omits % wrapper");
assert.ok(
  toSyntecCrlf("G90 G80 G54\nM30").endsWith("\r\n") && toSyntecCrlf("G90 G80 G54\nM30") === "G90 G80 G54\r\nM30\r\n",
  "toSyntecCrlf normalizes exports to CRLF with trailing newline",
);

// 3. Verified Syntec E60 Preset, Auto Tool Recommendation & ATC Optimization Plan
const verifiedPreset = createSyntecE60VerifiedPreset();
assert.equal(verifiedPreset.id, SYNTEC_E60_VERIFIED_MACHINE_ID);
assert.equal(verifiedPreset.homeX, 0);
assert.equal(verifiedPreset.homeY, 3060);
assert.equal(verifiedPreset.parkZ, 100);
assert.equal(verifiedPreset.defaultSafeZ, 100);
assert.equal(verifiedPreset.verificationMap?.controllerFormat, "confirmed");
assert.equal(verifiedPreset.verificationMap?.multiToolSequence, "configured");
assert.equal(verifiedPreset.verificationMap?.workAreaTravel, "unverified");

assert.equal(recommendAtcToolForOperation("drill-hinge", 35, verifiedPreset)?.toolNumber, 5, "hinge cup recommends 35mm hinge boring tool T5");
assert.equal(recommendAtcToolForOperation("drill-shelf", 5, verifiedPreset)?.toolNumber, 3, "5mm shelf pin recommends 5mm drill T3");
assert.equal(recommendAtcToolForOperation("groove", 6, verifiedPreset)?.toolNumber, 6, "6mm groove recommends 6mm groove cutter T6");
assert.equal(recommendAtcToolForOperation("profile", 4, verifiedPreset)?.toolNumber, 4, "profile defaults to active cut tool T4");

const sampleOps: CncOperationSpec[] = [
  {
    id: "op-profile",
    featureId: "profile",
    partKey: "p1",
    partName: "Side",
    cabId: "c1",
    cabName: "Cab",
    label: "Profile",
    type: "profile",
    face: "top",
    toolNumber: 4,
    diameter: 4,
    depth: 18,
    stepDown: 6,
    stepOverPercent: 40,
    feedRate: 3600,
    plungeRate: 2400,
    spindleRpm: 15000,
    entryStrategy: "plunge",
    exitStrategy: "retract",
    cutDirection: "conventional",
    compensation: "outside",
    enabled: true,
    locked: false,
    sourceOrigin: "auto",
  },
  {
    id: "op-drill-1",
    featureId: "h1",
    partKey: "p1",
    partName: "Side",
    cabId: "c1",
    cabName: "Cab",
    label: "Shelf 1",
    type: "drill-shelf",
    face: "top",
    toolNumber: 3,
    diameter: 5,
    depth: 12,
    stepDown: 12,
    stepOverPercent: 100,
    feedRate: 2400,
    plungeRate: 2400,
    spindleRpm: 6000,
    entryStrategy: "plunge",
    exitStrategy: "retract",
    cutDirection: "conventional",
    compensation: "center",
    enabled: true,
    locked: false,
    sourceOrigin: "auto",
  },
  {
    id: "op-groove",
    featureId: "g1",
    partKey: "p1",
    partName: "Side",
    cabId: "c1",
    cabName: "Cab",
    label: "Back Groove",
    type: "groove",
    face: "top",
    toolNumber: 6,
    diameter: 6,
    grooveWidth: 6,
    depth: 8,
    stepDown: 6,
    stepOverPercent: 45,
    feedRate: 3600,
    plungeRate: 2400,
    spindleRpm: 15000,
    entryStrategy: "ramp",
    exitStrategy: "retract",
    cutDirection: "conventional",
    compensation: "center",
    enabled: true,
    locked: false,
    sourceOrigin: "auto",
  },
  {
    id: "op-drill-2",
    featureId: "h2",
    partKey: "p1",
    partName: "Side",
    cabId: "c1",
    cabName: "Cab",
    label: "Shelf 2",
    type: "drill-shelf",
    face: "top",
    toolNumber: 3,
    diameter: 5,
    depth: 12,
    stepDown: 12,
    stepOverPercent: 100,
    feedRate: 2400,
    plungeRate: 2400,
    spindleRpm: 6000,
    entryStrategy: "plunge",
    exitStrategy: "retract",
    cutDirection: "conventional",
    compensation: "center",
    enabled: true,
    locked: false,
    sourceOrigin: "auto",
  },
];

const plan = optimizeAtcOperationSequence(sampleOps, verifiedPreset);
assert.equal(plan.orderedOperations.at(-1)?.type, "profile", "outer perimeter profile always runs last after bores and grooves");
assert.deepEqual(
  plan.orderedOperations.map((o) => o.id),
  ["op-drill-1", "op-drill-2", "op-groove", "op-profile"],
  "same-tool shelf bores are grouped together to save ATC cycles",
);
assert.equal(plan.unoptimizedToolChangeCount, 3);
assert.equal(plan.toolChangeCount, 2);
assert.equal(plan.savedToolChanges, 1);

// 4. Point-to-Point Syntec Program Format
const testPart: Part = {
  cabId: "cab-syn",
  cabName: "Base Unit",
  name: "Left Side",
  w: 560,
  h: 720,
  qty: 1,
  material: "plywood",
  thickness: 18,
  band: {},
  holes: [
    { x: 37, y: 128, dia: 5, depth: 12, kind: "shelf" },
    { x: 37, y: 160, dia: 35, depth: 12.5, kind: "hinge" },
  ],
  grooves: [{ x1: 18, y1: 10, x2: 18, y2: 710, width: 6, kind: "back-groove" }],
  cutouts: [],
  shape: "rect",
  outline: [],
  grain: false,
  note: "",
};

const recognizedOps = recognizePartOperations(testPart, verifiedPreset, DEFAULT_SETTINGS);
const ptp = generatePointToPointProgram(
  testPart,
  recognizedOps,
  verifiedPreset,
  { safeZ: 100, origin: "bottom-left" },
  { workOffset: "G54", machineHomeX: 0, machineHomeY: 3060, machineParkZ: 100 },
);

assert.equal(ptp.extension, ".TXT", "Point-to-Point Syntec output uses .TXT extension");
assert.equal(ptp.issues.length, 0);
assert.ok(ptp.program.includes("(STOCK) (X=560.000, Y=720.000, Z=18.000)"), "PTP Syntec includes stock header");
assert.ok(ptp.program.includes("G90 G80 G54"), "PTP Syntec emits G90 G80 G54");
assert.equal(ptp.program.includes("G21"), false, "PTP Syntec omits G21");
assert.equal(ptp.program.includes("M6"), false, "PTP Syntec omits M6");
assert.ok(ptp.program.includes("Z100.0000"), "PTP Syntec formats safe/park Z to 4 decimals");
assert.ok(ptp.program.includes("Z0.0000"), "PTP Syntec cuts profile bottom-referenced to Z0.0000");
assert.ok(ptp.program.endsWith("G0 Z100.0000\nG0 X0.0000 Y3060.0000\nM5\nM30"), "PTP Syntec parks at X0 Y3060 Z100 and ends with M5/M30");

// 5. PostProcessorRegistry Syntec dialect emission
const sheet: Sheet = {
  index: 0,
  key: "plywood@18@def",
  material: "plywood",
  matId: null,
  thickness: 18,
  sheetW: 2440,
  sheetH: 1220,
  placed: [{ part: { ...testPart, holes: [], grooves: [] }, x: 25, y: 20, w: testPart.w, h: testPart.h, rotated: false }],
  offcuts: [],
  util: 0.14,
  usedArea: 403200,
  strategy: "test",
};
const ir = buildSheetMachiningIR(sheet, {
  ...DEFAULT_SETTINGS,
  machineProfiles: [verifiedPreset],
  activeMachineProfileId: verifiedPreset.id,
});
const emitted = postProcessorRegistry.emit(ir, "syntec-industrial-atc-syntec-6ma-atc");
assert.equal(emitted.profile.fileExtension, ".TXT");
assert.equal(emitted.profile.axisMap.zDatum, "spoilerboard");
assert.ok(emitted.content.includes("G90 G80 G54"), "registry Syntec emitter outputs G90 G80 G54");
assert.ok(emitted.content.includes("Z0.0000"), "registry Syntec emitter outputs bottom-referenced 4-decimal Z0.0000");
assert.equal(emitted.content.includes("%"), false, "registry Syntec emitter omits %");
assert.equal(emitted.content.includes("G21"), false, "registry Syntec emitter omits G21");
assert.equal(emitted.content.includes("M6"), false, "registry Syntec emitter omits M6");

// 6. Safety Validation & Truth Labeling
const opsMap = new Map([[partCanonicalKey(testPart), recognizedOps]]);
const validationReport = runCncValidation({
  mode: "point-to-point",
  profile: verifiedPreset,
  controller: "syntec-atc",
  parts: [testPart],
  selectedPartKeys: new Set([partCanonicalKey(testPart)]),
  operationsByPart: opsMap,
  activeSheet: null,
  unplacedCount: 0,
  safeZ: 100,
  machineHomeX: 0,
  machineHomeY: 3060,
  machineParkZ: 100,
  hasGeneratedToolpaths: true,
  hasSimulated: true,
});

assert.equal(validationReport.canExport, true, "valid multi-tool Syntec setup allows export with honest warnings");
assert.ok(
  validationReport.warnings.some((w) => w.code === "SYNTEC_MULTITOOL_UNVERIFIED"),
  "validation emits SYNTEC_MULTITOOL_UNVERIFIED warning when >1 ATC tool is active",
);
assert.ok(
  validationReport.infos.some((i) => i.code === "SYNTEC_SPECS_UNVERIFIED"),
  "validation emits SYNTEC_SPECS_UNVERIFIED info when hardware specs remain unverified",
);

// 7. Workshop Material Defaults: 16.5 mm Plywood, 19 mm MDF, 5 mm Veneer + Bottom of Material Z Zero

assert.equal(DEFAULT_SETTINGS.bodyThk, 16.5, "default plywood thickness matches 16.5 mm setup");
assert.equal(DEFAULT_SETTINGS.mdfThk, 19, "default MDF thickness matches 19 mm setup");
assert.equal(DEFAULT_SETTINGS.backThk, 5, "default veneer back thickness matches 5 mm setup");
assert.equal(DEFAULT_SETTINGS.cncSimulation.materialZZero, "bottom", "default Material Z Zero uses Bottom of Material");

const topZPart: Part = {
  ...testPart,
  thickness: 16.5,
  holes: [{ x: 37, y: 128, dia: 5, depth: 12, kind: "shelf" }],
  grooves: [{ x1: 18, y1: 10, x2: 18, y2: 710, width: 6, kind: "back-groove" }],
};
const configuredTopProfile = {
  ...verifiedPreset,
  rapidRate: 6000,
  tools: verifiedPreset.tools.map((tool) => (tool.enabled ? { ...tool, maxStepDown: 6 } : tool)),
};

const topZSingle = generateCncProgram(
  topZPart,
  configuredTopProfile,
  { stockWidth: 600, stockHeight: 800, stockThickness: 16.5, safeZ: 50, origin: "bottom-left", clamps: [] },
  { grooveDepth: 8, tabCount: 4, tabWidth: 8, tabThickness: 2, materialZZero: "top", machineHomeX: 0, machineHomeY: 3060, machineParkZ: 100 },
);
assert.deepEqual(topZSingle.issues, [], "Top-of-Material Syntec part program generates with zero issues");
assert.ok(topZSingle.program.includes("(STOCK) (X=600.000, Y=800.000, Z=16.500)"), "Top-of-Material stock header reports 16.500 mm thickness");
assert.ok(topZSingle.program.includes("G90 G80 G54"), "Top-of-Material Syntec header includes G90 G80 G54");
assert.ok(topZSingle.program.includes("Z-16.5000"), "Top-of-Material Z0 cuts down to negative full thickness Z-16.5000");
assert.ok(topZSingle.program.includes("G0 Z50.0000"), "Top-of-Material Z0 uses positive safe Z above top face");
assert.ok(topZSingle.program.includes("G0 Z100.0000\nG0 X0.0000 Y3060.0000\nM5\nM30"), "Top-of-Material Syntec ends with G0 [ZH], G0 [XH] [YH], M5, M30");

const topZSheet: Sheet = {
  index: 0,
  key: "plywood@16.5@def",
  material: "plywood",
  matId: null,
  thickness: 16.5,
  sheetW: 2440,
  sheetH: 1220,
  placed: [{ part: { ...topZPart, holes: [], grooves: [] }, x: 25, y: 20, w: topZPart.w, h: topZPart.h, rotated: false }],
  offcuts: [],
  util: 0.14,
  usedArea: 403200,
  strategy: "test",
};
const topZSheetOut = generateCncSheetProgram(
  topZSheet,
  configuredTopProfile,
  { stockWidth: 2440, stockHeight: 1220, stockThickness: 16.5, safeZ: 50, origin: "bottom-left", clamps: [] },
  { grooveDepth: 8, tabCount: 4, tabWidth: 8, tabThickness: 2, sheetMargin: 10, materialZZero: "top", machineHomeX: 0, machineHomeY: 3060, machineParkZ: 100 },
);
assert.deepEqual(topZSheetOut.issues, [], "Top-of-Material Syntec nested sheet program generates with zero issues");
assert.ok(topZSheetOut.program.includes("(STOCK) (X=2440.000, Y=1220.000, Z=16.500)") && topZSheetOut.program.includes("Z-16.5000"), "Nested Top-of-Material sheet program emits Z-16.5000 cut depth");

const topZOps = recognizePartOperations(topZPart, configuredTopProfile, DEFAULT_SETTINGS);
const topZPtp = generatePointToPointProgram(
  topZPart,
  topZOps,
  configuredTopProfile,
  { safeZ: 50, origin: "bottom-left" },
  { workOffset: "G54", materialZZero: "top", machineHomeX: 0, machineHomeY: 3060, machineParkZ: 100 },
);
assert.deepEqual(topZPtp.issues, [], "Point-to-Point Top-of-Material Syntec export produces zero issues");
assert.ok(topZPtp.program.includes("Z-16.5000"), "Point-to-Point Top-of-Material emits negative Z-16.5000");

const topZValidReport = runCncValidation({
  mode: "point-to-point",
  profile: configuredTopProfile,
  controller: "syntec-atc",
  parts: [topZPart],
  selectedPartKeys: new Set([partCanonicalKey(topZPart)]),
  operationsByPart: new Map([[partCanonicalKey(topZPart), topZOps]]),
  activeSheet: null,
  unplacedCount: 0,
  safeZ: 50,
  materialZZero: "top",
  machineHomeX: 0,
  machineHomeY: 3060,
  machineParkZ: 50,
  hasGeneratedToolpaths: true,
  hasSimulated: true,
});
assert.equal(topZValidReport.canExport, true, "validation allows positive safeZ & parkZ above top face when Material Z Zero is top");

const topZInvalidReport = runCncValidation({
  mode: "point-to-point",
  profile: configuredTopProfile,
  controller: "syntec-atc",
  parts: [topZPart],
  selectedPartKeys: new Set([partCanonicalKey(topZPart)]),
  operationsByPart: new Map([[partCanonicalKey(topZPart), topZOps]]),
  activeSheet: null,
  unplacedCount: 0,
  safeZ: 0,
  materialZZero: "top",
  machineHomeX: 0,
  machineHomeY: 3060,
  machineParkZ: 0,
  hasGeneratedToolpaths: true,
  hasSimulated: true,
});
assert.equal(topZInvalidReport.canExport, false, "validation blocks non-positive safeZ/parkZ in Top-of-Material mode");
assert.ok(
  topZInvalidReport.errors.some((e) => e.code === "SAFE_Z_COLLISION") &&
    topZInvalidReport.errors.some((e) => e.code === "SYNTEC_PARK_Z_LOW"),
  "validation emits SAFE_Z_COLLISION and SYNTEC_PARK_Z_LOW when safeZ <= 0 or parkZ <= 0",
);

// 8. Linked User Profiles (عزات 12-Tool / محمد 20-Tool), T2=4mm All Holes & Cuts, Bottom Z0 Materials, Conventional Lock & Custom Syntec Order
const izzatProfile = createIzzat12ToolPreset();
const qarnawiProfile = createQarnawi20ToolPreset();
assert.equal(izzatProfile.id, IZZAT_MACHINE_PROFILE_ID);
assert.equal(izzatProfile.tools.length, 12, "عزات profile has 12 ATC slots");
assert.equal(izzatProfile.activeCutToolNumber, 4, "عزات defaults to T4 4mm main cutter");
assert.equal(izzatProfile.activeDrillToolNumber, 0, "عزات routes holes with active cutter by default");
assert.equal(qarnawiProfile.id, QARNAWI_MACHINE_PROFILE_ID);
assert.equal(qarnawiProfile.tools.length, 20, "محمد profile has 20 ATC slots");
assert.equal(qarnawiProfile.activeCutToolNumber, 2, "محمد defaults to T2 4mm main cutter");
assert.equal(qarnawiProfile.activeDrillToolNumber, 0, "محمد routes holes with active cutter by default");
assert.ok(
  qarnawiProfile.tools.every((t) =>
    t.compatibleMaterials?.includes("plywood") &&
    t.compatibleMaterials?.includes("mdf") &&
    t.compatibleMaterials?.includes("back"),
  ),
  "any tool in محمد's 20-tool rack can be used on Plywood, MDF, and Veneer",
);

// T2=4mm circular-mills 4.9mm shelf hole with single G3 arc sweep and no extra center plunge
const shelfPart: Part = {
  ...testPart,
  thickness: 16.5,
  holes: [{ x: 40, y: 80, dia: 4.9, depth: 12, kind: "shelf" }],
  grooves: [],
};
const shelfPaths = generateToolpaths(shelfPart, qarnawiProfile);
const holePaths = shelfPaths.filter((p) => p.kind === "hole");
assert.equal(holePaths.length, 1, "4mm cutter on Ø4.9mm shelf hole emits a single circular sweep without redundant center plunge");
assert.equal(holePaths[0].toolNumber, 2, "shelf hole defaults to محمد's T2 4mm cutter");
assert.ok((holePaths[0].radius ?? 0) > 0, "circular pocket path uses positive arc radius");

// Bottom Z0 works cleanly across Plywood 16.5mm, MDF 19mm, and Veneer 5mm
for (const [mat, thk] of [["plywood", 16.5], ["mdf", 19], ["back", 5]] as const) {
  const matPart: Part = {
    ...shelfPart,
    material: mat,
    thickness: thk,
    holes: shelfPart.holes.map((h) => ({ ...h, depth: Math.min(h.depth, thk) })),
  };
  const matSheet: Sheet = {
    index: 0,
    key: `${mat}@${thk}@def`,
    material: mat,
    matId: null,
    thickness: thk,
    sheetW: mat === "mdf" ? 3050 : 2440,
    sheetH: 1220,
    placed: [{ part: matPart, x: 25, y: 20, w: matPart.w, h: matPart.h, rotated: false }],
    offcuts: [],
    util: 0.14,
    usedArea: 403200,
    strategy: "test",
  };
  const out = generateCncSheetProgram(
    matSheet,
    qarnawiProfile,
    { stockWidth: matSheet.sheetW, stockHeight: matSheet.sheetH, stockThickness: thk, safeZ: 50, origin: "bottom-left", clamps: [] },
    { grooveDepth: 6, tabCount: 4, tabWidth: 8, tabThickness: 2, sheetMargin: 4.1, materialZZero: "bottom", machineHomeX: 0, machineHomeY: 3050, machineParkZ: 120 },
  );
  assert.deepEqual(out.issues, [], `${mat} ${thk}mm bottom-Z0 Syntec program builds cleanly`);
  assert.ok(out.program.includes("Z0.0000"), `${mat} ${thk}mm bottom-Z0 cuts down to spoilerboard Z0.0000`);
  assert.ok(out.program.includes("T2\n") && out.program.includes("G2 ") && out.program.includes("G0 Z120.0000"), `${mat} uses T2, clockwise G2 internal arc, and Z120 park`);
  assert.ok(!out.program.includes("Z2.0000"), `${mat} final through-cut runs continuously at Z0.0000 with zero bridges`);
}

// Climb cutDirection is always forced back to conventional in CAM engine
const opsWithClimbOverride = recognizePartOperations(shelfPart, qarnawiProfile, DEFAULT_SETTINGS, {
  workflowMode: "nesting",
  basicMode: true,
  selectedPartKeys: [],
  operationOverrides: {
    [`${partCanonicalKey(shelfPart)}::profile`]: { cutDirection: "climb" },
  },
  customOperations: {},
  partGeometrySignatures: {},
  lockedPlacements: {},
});
const profileOp = opsWithClimbOverride.find((o) => o.type === "profile")!;
assert.equal(profileOp.cutDirection, "conventional", "CAM engine locks cutDirection to conventional even if override asks for climb");
assert.ok(generateOperationToolpaths(profileOp, shelfPart, qarnawiProfile).length > 0);

// Top-Right -> Bottom-Left default order & custom click-order override on Syntec sheet
const multiPartSheet: Sheet = {
  index: 0,
  key: "plywood@16.5@def",
  material: "plywood",
  matId: null,
  thickness: 16.5,
  sheetW: 2440,
  sheetH: 1220,
  placed: [
    { part: { ...shelfPart, name: "BottomLeft", w: 300, h: 300, holes: [] }, x: 50, y: 50, w: 300, h: 300, rotated: false },
    { part: { ...shelfPart, name: "TopRight", w: 300, h: 300, holes: [] }, x: 1800, y: 800, w: 300, h: 300, rotated: false },
  ],
  offcuts: [],
  util: 0.1,
  usedArea: 180000,
  strategy: "test",
};
const trblOrder = cncSheetPartOrder(multiPartSheet, [], 4.1);
assert.deepEqual(trblOrder, [1, 0], "unnumbered sheet parts default to Top-Right -> Bottom-Left cut order");
const defaultNodes = cncSheetDefaultStartNodes(multiPartSheet, qarnawiProfile, 4.1, trblOrder);
assert.equal(defaultNodes[0], 7, "short-side (1220mm) edge midpoint node is chosen by default");
assert.equal(defaultNodes[1], 7, "short-side (1220mm) edge midpoint node is chosen for top-right part");
const defaultSyntecOrder = generateCncSheetProgram(
  multiPartSheet,
  qarnawiProfile,
  { stockWidth: 2440, stockHeight: 1220, stockThickness: 16.5, safeZ: 50, origin: "bottom-left", clamps: [] },
  { grooveDepth: 6, tabCount: 4, tabWidth: 8, tabThickness: 2, sheetMargin: 4.1, partOrder: trblOrder, materialZZero: "bottom", machineHomeX: 0, machineHomeY: 3050, machineParkZ: 120 },
);
assert.deepEqual(defaultSyntecOrder.issues, [], "default TR->BL Syntec sheet builds with zero issues");
const defaultTopRightIdx = defaultSyntecOrder.moves.findIndex((m) => m.operationId === "part-2-part-profile");
const defaultBottomLeftIdx = defaultSyntecOrder.moves.findIndex((m) => m.operationId === "part-1-part-profile");
assert.ok(
  defaultTopRightIdx >= 0 && defaultBottomLeftIdx > defaultTopRightIdx,
  "Syntec output cuts Top-Right part before Bottom-Left part by default",
);
const customSyntecOrder = generateCncSheetProgram(
  multiPartSheet,
  qarnawiProfile,
  { stockWidth: 2440, stockHeight: 1220, stockThickness: 16.5, safeZ: 50, origin: "bottom-left", clamps: [] },
  { grooveDepth: 6, tabCount: 4, tabWidth: 8, tabThickness: 2, sheetMargin: 4.1, partOrder: [0, 1], materialZZero: "bottom", machineHomeX: 0, machineHomeY: 3050, machineParkZ: 120 },
);
assert.deepEqual(customSyntecOrder.issues, [], "custom sequence Syntec sheet builds with zero issues");
const customFirstIdx = customSyntecOrder.moves.findIndex((m) => m.operationId === "part-1-part-profile");
const customSecondIdx = customSyntecOrder.moves.findIndex((m) => m.operationId === "part-2-part-profile");
assert.ok(
  customFirstIdx >= 0 && customSecondIdx > customFirstIdx,
  "Syntec output honors custom operator part sequence [0, 1]",
);

// 9. Unified Post-Processor, Safe Z 70, Park Z 120, Home X0 Y3050 & Locked Bottom Z0 (Z0.0000, never negative) for both users
assert.equal(izzatProfile.controller, "syntec-atc");
assert.equal(qarnawiProfile.controller, "syntec-atc");
assert.equal(izzatProfile.postDialectId, "syntec-e60-atc");
assert.equal(qarnawiProfile.postDialectId, "syntec-e60-atc");
assert.equal(izzatProfile.defaultSafeZ, 70, "عزات Safe Z is unified at 70 mm");
assert.equal(qarnawiProfile.defaultSafeZ, 70, "محمد Safe Z is unified at 70 mm");
assert.equal(izzatProfile.parkZ, 120, "عزات Park Z is unified at 120 mm");
assert.equal(qarnawiProfile.parkZ, 120, "محمد Park Z is unified at 120 mm");
assert.equal(izzatProfile.homeX, 0);
assert.equal(qarnawiProfile.homeX, 0);
assert.equal(izzatProfile.homeY, 3050, "عزات Home Y is unified at 3050 mm");
assert.equal(qarnawiProfile.homeY, 3050, "محمد Home Y is unified at 3050 mm");

for (const [label, userProfile, expectedTool] of [
  ["عزات (T4)", izzatProfile, 4],
  ["محمد (T2)", qarnawiProfile, 2],
] as const) {
  const userSheet: Sheet = {
    index: 0,
    key: "plywood@16.5@def",
    material: "plywood",
    matId: null,
    thickness: 16.5,
    sheetW: 2440,
    sheetH: 1220,
    placed: [{ part: { ...shelfPart, holes: [{ x: 40, y: 80, dia: 4.9, depth: 12, kind: "shelf" }], grooves: [] }, x: 25, y: 20, w: shelfPart.w, h: shelfPart.h, rotated: false }],
    offcuts: [],
    util: 0.14,
    usedArea: 403200,
    strategy: "test",
  };
  // Default holdDownMode ('none') leaves no holding-tab bridges (no Z2.0000 lift on final Z0.0000 pass)
  const sheetOut = generateCncSheetProgram(
    userSheet,
    userProfile,
    { stockWidth: 2440, stockHeight: 1220, stockThickness: 16.5, safeZ: userProfile.defaultSafeZ ?? 70, origin: "bottom-left", clamps: [] },
    { grooveDepth: 6, holdDownMode: DEFAULT_SETTINGS.cncSimulation.holdDownMode, tabCount: 4, tabWidth: 8, tabThickness: 2, sheetMargin: 4.1, materialZZero: "top" },
  );
  assert.deepEqual(sheetOut.issues, [], `${label} unified sheet program generates without issues`);
  assert.ok(sheetOut.program.includes(`T${expectedTool}\n`), `${label} keeps its ATC slot T${expectedTool}`);
  assert.ok(sheetOut.program.includes("G0 Z70.0000"), `${label} sheet program retracts to Safe Z70.0000`);
  assert.ok(sheetOut.program.includes("Z0.0000"), `${label} sheet final through-cut lands at Z0.0000`);
  assert.equal(sheetOut.program.includes("Z2.0000"), false, `${label} sheet final pass has zero bridge/tab lifts`);
  assert.ok(sheetOut.program.endsWith("G0 Z120.0000\nG0 X0.0000 Y3050.0000\nM5\nM30"), `${label} sheet ends at Z120 / X0 Y3050`);
  assert.equal(/Z-\d/.test(sheetOut.program), false, `${label} sheet program never outputs negative Z`);

  const userOps = recognizePartOperations(shelfPart, userProfile, DEFAULT_SETTINGS).map((op) =>
    op.type === "profile" ? { ...op, depth: shelfPart.thickness + 5 } : op,
  );
  const ptpOut = generatePointToPointProgram(
    shelfPart,
    userOps,
    userProfile,
    { safeZ: userProfile.defaultSafeZ ?? 70, origin: "bottom-left" },
    { workOffset: "G54", materialZZero: "top" },
  );
  assert.deepEqual(ptpOut.issues, [], `${label} unified PTP program generates cleanly`);
  assert.ok(ptpOut.program.includes("G0 Z70.0000"), `${label} PTP preserves Safe Z70.0000`);
  assert.ok(ptpOut.program.includes("Z0.0000"), `${label} PTP clamps final through-cut to Z0.0000 instead of Z-5.0000`);
  assert.ok(ptpOut.program.endsWith("G0 Z120.0000\nG0 X0.0000 Y3050.0000\nM5\nM30"), `${label} PTP ends at Z120 / X0 Y3050`);
  assert.equal(/Z-\d/.test(ptpOut.program), false, `${label} PTP never outputs negative Z even with oversized depth`);

  // Verify outer profile moves CCW in sheet coordinates for conventional milling
  const profileMoves = sheetOut.moves.filter((m) => m.operationId.endsWith("-part-profile") && m.kind === "cut" && m.passNumber === m.totalPasses);
  const signedProfileArea = profileMoves.reduce((acc, m) => acc + (m.from[0] * m.to[1] - m.to[0] * m.from[1]), 0) / 2;
  assert.ok(signedProfileArea > 0, `${label} outer profile final pass travels CCW (true conventional)`);
}

// Legacy saved settings for workshop users migrate cleanly to unified Z70 / Z120 / X0 Y3050 / Bottom Z0
const migratedIzzat = migrateSettings({
  ...DEFAULT_SETTINGS,
  activeMachineProfileId: IZZAT_MACHINE_PROFILE_ID,
  machineProfiles: [{ ...izzatProfile, parkZ: 100, defaultSafeZ: 50, homeY: 3060 }],
  cncSimulation: { ...DEFAULT_SETTINGS.cncSimulation, safeZ: 50, machineParkZ: 100, machineHomeY: 3060, materialZZero: "top" },
});
assert.equal(migratedIzzat.cncSimulation.safeZ, 70);
assert.equal(migratedIzzat.cncSimulation.machineParkZ, 120);
assert.equal(migratedIzzat.cncSimulation.machineHomeY, 3050);
assert.equal(migratedIzzat.cncSimulation.materialZZero, "bottom");
assert.equal(migratedIzzat.machineProfiles[0].defaultSafeZ, 70);
assert.equal(migratedIzzat.machineProfiles[0].parkZ, 120);
assert.equal(migratedIzzat.machineProfiles[0].homeY, 3050);
assert.equal(migratedIzzat.machineProfiles[0].activeCutToolNumber, 4);
assert.equal(migratedIzzat.cncSimulation.exactStopG61, false, "migrated Syntec settings default G61 off");
assert.equal(migratedIzzat.cncSimulation.exactStopMigratedV1, true);
assert.equal(emitted.content.includes("G61"), false, "registry Syntec emitter outputs G90 G80 G54 without G61");
assert.equal(ptp.program.includes("G61"), false, "PTP Syntec output omits G61 by default");

const legacyWithG61 = migrateSettings({
  ...DEFAULT_SETTINGS,
  cncSimulation: { ...DEFAULT_SETTINGS.cncSimulation, exactStopG61: true, exactStopMigratedV1: undefined },
});
assert.equal(legacyWithG61.cncSimulation.exactStopG61, false, "legacy saved exactStopG61: true migrates off for Syntec E60 G54");

const explicitG61 = migrateSettings({
  ...DEFAULT_SETTINGS,
  cncSimulation: { ...DEFAULT_SETTINGS.cncSimulation, exactStopG61: true, exactStopMigratedV1: true },
});
assert.equal(explicitG61.cncSimulation.exactStopG61, true, "explicit opt-in exactStopG61: true is preserved after migration");

console.log("syntecPost.regression.test.ts: ALL PASSED");

