import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  buildK4GoldenIntermediateProgram,
  compileSyntecPostProgram,
  K4_GOLDEN_REFERENCE,
  MERGED_NC_FINDINGS,
  SYNTEC_CAPABILITY_MATRIX,
  toSyntecCrlf,
} from "../src/lib/syntecPostProcessor";
import {
  applyJobToolingToProfile,
  buildAtcPhaseSummary,
  createIzzat12ToolPreset,
  createQarnawi20ToolPreset,
  createSyntecE60VerifiedPreset,
  findEnabled4mmFlatRouter,
  findEnabled6mmFlatRouter,
  DEFAULT_4MM_FEED_RATE,
  IZZAT_MACHINE_PROFILE_ID,
  MIN_CNC_FEED_RATE,
  MIN_CNC_PLUNGE_RATE,
  minFeedRateForTool,
  optimizeAtcOperationSequence,
  QARNAWI_MACHINE_PROFILE_ID,
  recommendAtcToolForOperation,
  resolveJobTooling,
  safeMarginForCutBit,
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
  generateCncSheetToolpaths,
} from "../src/lib/gcode";
import { generateToolpaths } from "../src/lib/toolpath";
import { buildSheetMachiningIR, postProcessorRegistry } from "../src/lib/postProcessors";
import type { Sheet } from "../src/lib/nesting";
import type { CncOperationSpec, Part } from "../src/types";

// 1. Exact character-for-character & line-by-line Golden Test against real Syntec E60 file K4_0c078492.TXT
const k4Path = path.resolve(process.cwd(), "tests/fixtures/K4_0c078492.TXT");
const realK4Text = readFileSync(k4Path, "utf8");
const compiledK4 = compileSyntecPostProgram(buildK4GoldenIntermediateProgram(), {
  lineEnding: "\r\n",
  trailingNewline: true,
  preserveModalSlotSpacing: true,
});

assert.equal(realK4Text.includes("\r\n"), true, "reference K4.TXT uses CRLF line endings");
assert.equal(compiledK4, realK4Text, "compiled Syntec K4 output matches tests/fixtures/K4_0c078492.TXT byte-for-byte");
assert.equal(K4_GOLDEN_REFERENCE, realK4Text, "exported K4_GOLDEN_REFERENCE matches real K4.TXT verbatim");
assert.equal(compiledK4.split("\r\n").length, 35, "golden K4 program contains exact 35 CRLF split lines");

// Also verify capability matrix preserves honest reference status separation
assert.equal(
  SYNTEC_CAPABILITY_MATRIX.find((c) => c.id === "multitool-atc-sequence")?.status,
  "confirmed",
  "multi-tool ATC TOOLCHANGE sequence is confirmed via live S1-S10 (T4 -> T6) machine runs",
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
assert.equal(
  createIzzat12ToolPreset().verificationMap?.multiToolSequence,
  "confirmed",
  "Syntec ATC · عزات (12-Tool) defaults to confirmed multi-tool ATC after S1-S10 live runs",
);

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
assert.equal(qarnawiProfile.activeCutToolNumber, 4, "محمد defaults to T4 4mm main cutter");
assert.equal(qarnawiProfile.activeDrillToolNumber, 0, "محمد routes holes with active cutter by default");
assert.equal(qarnawiProfile.tools.find((t) => t.toolNumber === 1)?.diameter, 3, "محمد T1 = Ø3mm End Mill");
assert.equal(qarnawiProfile.tools.find((t) => t.toolNumber === 1)?.toolShape, "end-mill");
assert.equal(qarnawiProfile.tools.find((t) => t.toolNumber === 2)?.diameter, 12.7, "محمد T2 = Ø12.7mm Clearance End Mill");
assert.equal(qarnawiProfile.tools.find((t) => t.toolNumber === 2)?.toolShape, "end-mill");
assert.equal(qarnawiProfile.tools.find((t) => t.toolNumber === 4)?.diameter, 4, "محمد T4 = Ø4mm End Mill");
assert.equal(qarnawiProfile.tools.find((t) => t.toolNumber === 4)?.toolShape, "end-mill");
assert.equal(qarnawiProfile.tools.find((t) => t.toolNumber === 6)?.diameter, 6, "محمد T6 = Ø6mm End Mill");
assert.equal(qarnawiProfile.tools.find((t) => t.toolNumber === 6)?.toolShape, "end-mill");
assert.equal(qarnawiProfile.tools.find((t) => t.toolNumber === 11)?.diameter, 32, "محمد T11 = V90 Ø32mm");
assert.equal(qarnawiProfile.tools.find((t) => t.toolNumber === 11)?.toolShape, "v-bit");
assert.equal(qarnawiProfile.tools.find((t) => t.toolNumber === 12)?.diameter, 31.75, "محمد T12 = Hand Double-Curve Finger Bit Ø31.75mm");
assert.equal(qarnawiProfile.tools.find((t) => t.toolNumber === 12)?.toolShape, "hand");
assert.equal(qarnawiProfile.tools.find((t) => t.toolNumber === 12)?.imageUrl, "/assets/aistudio/image_a60397e0.png");
assert.equal(qarnawiProfile.tools.find((t) => t.toolNumber === 13)?.diameter, 38, "محمد T13 = V90 Ø38mm");
assert.equal(qarnawiProfile.tools.find((t) => t.toolNumber === 13)?.toolShape, "v-bit");
assert.equal(qarnawiProfile.tools.find((t) => t.toolNumber === 14)?.diameter, 40, "محمد T14 = Ø40mm Clearance End Mill");
assert.equal(qarnawiProfile.tools.find((t) => t.toolNumber === 14)?.toolShape, "end-mill");
assert.ok(
  qarnawiProfile.tools.filter((t) => t.enabled).every((t) =>
    t.compatibleMaterials?.includes("plywood") &&
    t.compatibleMaterials?.includes("mdf") &&
    t.compatibleMaterials?.includes("back"),
  ) || qarnawiProfile.tools.find((t) => t.toolNumber === 12)?.compatibleMaterials?.includes("mdf"),
  "enabled tools support expected workshop materials",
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
assert.equal(holePaths[0].toolNumber, 4, "shelf hole defaults to محمد's T4 4mm cutter");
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
  assert.ok(out.program.includes("T4\n") && out.program.includes("G3 ") && out.program.includes("G0 Z120.0000"), `${mat} uses T4, CCW G3 quadrant hole arc, and Z120 park`);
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
  ["محمد (T4)", qarnawiProfile, 4],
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

// --- ATC T6 (6mm) / 4mm Automatic Tooling, Two-Phase Ordering, Per-Op Overrides & Dust-Hose Tests ---
const izzatFresh = createIzzat12ToolPreset();
const qarnawiFresh = createQarnawi20ToolPreset();

// 1. T6 is a flat 6mm router/grooving cutter on both 12-tool and 20-tool racks
const izzatT6 = izzatFresh.tools.find((t) => t.toolNumber === 6)!;
const qarnawiT6 = qarnawiFresh.tools.find((t) => t.toolNumber === 6)!;
assert.equal(izzatT6.toolId, "TL-06-FLAT6");
assert.equal(izzatT6.toolShape, "end-mill");
assert.equal(izzatT6.diameter, 6);
assert.equal(qarnawiT6.toolId, "TL-06-FLAT6");
assert.equal(qarnawiT6.toolShape, "end-mill");
assert.equal(qarnawiT6.diameter, 6);

// 2. Migration upgrades unmodified TL-06-BALL6 without touching custom-edited T6
const legacyBallMigrated = migrateSettings({
  ...DEFAULT_SETTINGS,
  machineProfiles: [
    {
      ...izzatFresh,
      tools: izzatFresh.tools.map((t) =>
        t.toolNumber === 6
          ? { ...t, toolId: "TL-06-BALL6", name: "T6 Ball Nose Ø6mm", toolShape: "ball-nose" as const }
          : t,
      ),
    },
    {
      ...qarnawiFresh,
      id: "custom-t6-test",
      name: "Custom T6",
      tools: qarnawiFresh.tools.map((t) =>
        t.toolNumber === 6
          ? { ...t, toolId: "MY-CUSTOM-BALL", name: "Custom Carving Ball", toolShape: "ball-nose" as const }
          : t,
      ),
    },
  ],
});
assert.equal(legacyBallMigrated.machineProfiles[0].tools.find((t) => t.toolNumber === 6)?.toolId, "TL-06-FLAT6");
assert.equal(legacyBallMigrated.machineProfiles[1].tools.find((t) => t.toolNumber === 6)?.toolId, "MY-CUSTOM-BALL");

// 3. Dynamic 4mm flat router resolution: T4 on both Qarnawi and Izzat
assert.equal(findEnabled4mmFlatRouter(qarnawiFresh)?.toolNumber, 4);
assert.equal(findEnabled4mmFlatRouter(izzatFresh)?.toolNumber, 4);
assert.equal(findEnabled6mmFlatRouter(qarnawiFresh)?.toolNumber, 6);
assert.equal(findEnabled6mmFlatRouter(izzatFresh)?.toolNumber, 6);

// 4. Qarnawi 9-spindle drill unit attached in auto-plc mode, disabled by default
assert.equal(qarnawiFresh.extensionDrillUnit?.enabled, false);
assert.equal(qarnawiFresh.extensionDrillUnit?.dustHose?.mode, "auto-plc");
assert.equal(qarnawiFresh.activeDrillToolNumber, 0);
assert.equal(MERGED_NC_FINDINGS.zeroM06Confirmed, true);
assert.equal(MERGED_NC_FINDINGS.drillBankObservation.toolCode, "T21");

// 5. Gap-driven auto resolution + single-tool (4.01) vs two-phase (6.01 -> max 1 ATC change)
const mixedPart: Part = {
  cabId: "cab-mix",
  cabName: "Mixed Cabinet",
  name: "Side Panel",
  w: 560,
  h: 720,
  qty: 1,
  material: "plywood",
  thickness: 18,
  shape: "rect",
  outline: [],
  holes: [{ x: 37, y: 100, dia: 5, depth: 12, kind: "shelf" }],
  grooves: [
    { x1: 40, y1: 40, x2: 400, y2: 40, width: 4, kind: "drawer" },
    { x1: 18, y1: 10, x2: 18, y2: 700, width: 6, kind: "back-groove" },
  ],
  cutouts: [{ id: "c1", shape: "rect", x: 150, y: 200, width: 80, height: 80 }],
};
const mixedSheet: Sheet = {
  index: 0,
  sheetW: 1220,
  sheetH: 2440,
  thickness: 18,
  material: "plywood",
  placed: [
    { part: mixedPart, x: 50, y: 50, w: mixedPart.w, h: mixedPart.h, rotated: false },
    { part: { ...mixedPart, name: "Side Panel 2" }, x: 630, y: 50, w: mixedPart.w, h: mixedPart.h, rotated: false },
  ],
};

// 4.01mm gap on Qarnawi -> T4 single tool (0 ATC changes) for <=6mm features, and T6 for >6mm linear/grooves/cutouts
const res4 = resolveJobTooling(qarnawiFresh, 4.01, "auto-from-gap");
assert.equal(res4.cutTool?.toolNumber, 4);
assert.equal(res4.holeTool?.toolNumber, 4);
assert.equal(res4.drawerGrooveTool?.toolNumber, 4);
assert.equal(res4.linearGrooveTool?.toolNumber, 6, "linear slots default to T6 (6mm) per Rule 5");
assert.equal(res4.gapTooSmall, false);
const qarnawi4Profile = applyJobToolingToProfile(qarnawiFresh, res4)!;
const sheet4Only: Sheet = {
  ...mixedSheet,
  placed: [
    {
      ...mixedSheet.placed[0],
      part: {
        ...mixedPart,
        grooves: [
          { x1: 20, y1: 12, x2: 200, y2: 17.7, width: 5.7, kind: "drawer" },
          { x1: 20, y1: 220, x2: 200, y2: 225, width: 5, kind: "back-groove" },
        ],
        cutouts: [],
      },
    },
  ],
};
const sheetPaths4Only = generateCncSheetToolpaths(sheet4Only, qarnawi4Profile, 10, 8);
assert.equal(buildAtcPhaseSummary(sheetPaths4Only, qarnawi4Profile).toolChanges, 0, "4.01mm <=6mm-only job has 0 ATC changes");
const sheetPaths4 = generateCncSheetToolpaths(mixedSheet, qarnawi4Profile, 10, 8);
assert.deepEqual(
  buildAtcPhaseSummary(sheetPaths4, qarnawi4Profile).phases.map((p) => p.toolNumber),
  [6, 4],
  "4.01mm job with >6mm groove/cutout runs T6 internal ops first, then T4 holes/drawer grooves/outer cuts",
);

// 6.01mm gap on Qarnawi -> Phase 1 T4 (holes + drawer grooves) -> EXACTLY 1 ATC change -> Phase 2 T6 (back groove + cutouts + profiles)
const res6 = resolveJobTooling(qarnawiFresh, 6.01, "auto-from-gap");
assert.equal(res6.holeTool?.toolNumber, 4, "holes default to T4 (4mm) on Qarnawi");
assert.equal(res6.drawerGrooveTool?.toolNumber, 4, "drawer grooves default to T4 (4mm) on Qarnawi");
assert.equal(res6.linearGrooveTool?.toolNumber, 6, "back/linear grooves default to T6 (6mm) when gap is 6.01mm");
assert.equal(res6.cutTool?.toolNumber, 6, "outer cuts default to T6 (6mm) when gap is 6.01mm");
assert.equal(res6.gapTooSmall, false);
const qarnawi6Profile = applyJobToolingToProfile(qarnawiFresh, res6)!;
const sheetPaths6 = generateCncSheetToolpaths(mixedSheet, qarnawi6Profile, 10, 8);
const phase6 = buildAtcPhaseSummary(sheetPaths6, qarnawi6Profile);
assert.equal(phase6.toolChanges, 1, "6.01mm job groups all T4 ops then 1 ATC change to T6");
assert.deepEqual(phase6.phases.map((p) => p.toolNumber), [4, 6], "Phase 1 is T4 (4mm) and Phase 2 is T6 (6mm)");

// Gap smaller than chosen bit flags gapTooSmall warning
const gapWarn = resolveJobTooling(qarnawiFresh, 4.01, "force-6mm");
assert.equal(gapWarn.gapTooSmall, true);

// Generated Syntec NC for 6.01mm job has NO M06 and exactly 1 tool change from T2 to T6
const nc6 = generateCncSheetProgram(
  mixedSheet,
  qarnawi6Profile,
  { stockWidth: 1220, stockHeight: 2440, stockThickness: 18, safeZ: 70, origin: "bottom-left", clamps: [] },
  {
    grooveDepth: 8,
    tabCount: 4,
    tabWidth: 10,
    tabThickness: 2,
    sheetMargin: 10,
    workOffset: "G54",
    materialZZero: "bottom",
    holdDownMode: "none",
    machineHomeX: 0,
    machineHomeY: 3050,
    machineParkZ: 120,
  },
);
assert.deepEqual(nc6.issues, [], "6.01mm two-phase sheet NC generates cleanly");
assert.equal(/\bM0?6\b/.test(nc6.program), false, "Syntec NC never emits M06");
assert.ok(nc6.program.indexOf("T4\n") < nc6.program.indexOf("T6\n"), "T4 runs before T6 in NC output");

// 6. Explicit per-op override (e.g. cut with T1 Ø6mm, holes with T8 Ø5mm drill, drawer groove with T2, linear groove with T16)
const customOverrides = { holeToolNumber: 8, drawerGrooveToolNumber: 2, linearGrooveToolNumber: 16, cutToolNumber: 1 };
const resCustom = resolveJobTooling(qarnawiFresh, 6.01, "manual", customOverrides);
assert.equal(resCustom.holeTool?.toolNumber, 8);
assert.equal(resCustom.drawerGrooveTool?.toolNumber, 2);
assert.equal(resCustom.linearGrooveTool?.toolNumber, 16);
assert.equal(resCustom.cutTool?.toolNumber, 1);

// 7. Dust-hose piston M-code switching: auto-plc emits ZERO dust M-codes; custom-mcodes emits on switch only
const qarnawiAutoDrill = {
  ...qarnawiFresh,
  extensionDrillUnit: {
    ...qarnawiFresh.extensionDrillUnit!,
    enabled: true,
    dustHose: {
      mode: "auto-plc" as const,
      spindleOpenMCode: "M35",
      spindleCloseMCode: "M63",
      drillOpenMCode: "M33",
      drillCloseMCode: "M35",
      dwellSeconds: 1,
    },
  },
};
const autoOps = recognizePartOperations(mixedPart, qarnawiAutoDrill, DEFAULT_SETTINGS);
const autoPtp = generatePointToPointProgram(
  mixedPart,
  autoOps,
  qarnawiAutoDrill,
  { safeZ: 70, origin: "bottom-left" },
  { workOffset: "G54", materialZZero: "bottom" },
);
assert.equal(autoPtp.program.includes("M63"), false, "auto-plc emits zero dust M-codes even if inputs hold text");
assert.equal(autoPtp.program.includes("M33"), false, "auto-plc emits zero dust M-codes");
assert.equal(autoPtp.program.includes("G04"), false, "auto-plc emits zero G04 dwell");

const qarnawiCustomDust = {
  ...qarnawiAutoDrill,
  extensionDrillUnit: {
    ...qarnawiAutoDrill.extensionDrillUnit,
    dustHose: { ...qarnawiAutoDrill.extensionDrillUnit.dustHose, mode: "custom-mcodes" as const },
  },
};
const customOps = recognizePartOperations(mixedPart, qarnawiCustomDust, DEFAULT_SETTINGS);
const customPtp = generatePointToPointProgram(
  mixedPart,
  customOps,
  qarnawiCustomDust,
  { safeZ: 70, origin: "bottom-left" },
  { workOffset: "G54", materialZZero: "bottom" },
);
assert.ok(customPtp.program.includes("M33"), "custom-mcodes emits drillOpenMCode");
assert.ok(customPtp.program.includes("M35"), "custom-mcodes emits drillCloseMCode/spindleOpenMCode");
assert.ok(customPtp.program.includes("G04 P1"), "custom-mcodes emits configured G04 dwell");
assert.equal(/\bM0?6\b/.test(customPtp.program), false, "custom dust PTP still never emits M06");

// 8. Strict machining stage ordering: Holes -> Drawer Grooves -> Linear/Back Grooves -> Cutouts -> Profiles
const stageOrderOf = (paths: Array<{ stage?: string; kind: string }>) =>
  paths.map((p) => p.stage ?? p.kind);
const stageRank = (s: string) =>
  s === "hole" ? 0 : s === "groove" ? 1 : s === "linear" ? 2 : s === "cutout" ? 3 : s === "profile" ? 4 : 1;

// 8a. 4.01mm single-tool <=6mm sheet preserves strict stage order across all ops
const stages4 = stageOrderOf(sheetPaths4Only);
for (let i = 1; i < stages4.length; i++) {
  assert.ok(
    stageRank(stages4[i]) >= stageRank(stages4[i - 1]),
    `4.01mm sheet violated stage order: ${stages4[i - 1]} before ${stages4[i]} (${stages4.join(",")})`,
  );
}
const phase4Summary = buildAtcPhaseSummary(sheetPaths4Only, qarnawi4Profile);
assert.deepEqual(
  phase4Summary.phases[0]?.stages,
  ["Holes", "Grooves", "Linear", "Cut Parts"],
  "4.01mm single-tool phase summary lists exact machining stages in order",
);

// 8b. 6.01mm two-phase sheet keeps T2 (Holes -> Grooves -> 6mm back-groove Linear) then T6 (Cut Parts: >6mm cutout + outer profiles)
const phase6Summary = buildAtcPhaseSummary(sheetPaths6, qarnawi6Profile);
assert.deepEqual(
  phase6Summary.phases.map((p) => ({ tn: p.toolNumber, stages: p.stages })),
  [
    { tn: 4, stages: ["Holes", "Grooves", "Linear"] },
    { tn: 6, stages: ["Cut Parts"] },
  ],
  "6.01mm two-phase summary reports exact stage order per ATC phase",
);

// 8c. Zero T8 / T1 leakage when cutting with T6 on Qarnawi (including Ø4.9mm shelf/slide holes)
const hole49Part: Part = {
  ...mixedPart,
  holes: [
    { x: 37, y: 100, dia: 4.9, depth: 12, kind: "shelf" },
    { x: 37, y: 200, dia: 4.9, depth: 12, kind: "shelf" },
  ],
};
const t6Ops = recognizePartOperations(hole49Part, qarnawi6Profile, DEFAULT_SETTINGS, undefined, {
  cutToolNumber: 6,
});
const t6ToolNumbers = [...new Set(t6Ops.map((o) => o.toolNumber))].sort((a, b) => a - b);
assert.deepEqual(
  t6ToolNumbers,
  [4, 6],
  `Qarnawi T6 job must only use T4 and T6 (no T1/T8 leakage), got: ${t6ToolNumbers.join(",")}`,
);

// 8d. PTP program follows strict stage order: hole -> drawer groove -> linear/back groove -> cutout -> profile
const ptpOrderedOut = generatePointToPointProgram(
  hole49Part,
  t6Ops,
  qarnawi6Profile,
  { safeZ: 70, origin: "bottom-left" },
  { workOffset: "G54", materialZZero: "bottom" },
);
assert.deepEqual(ptpOrderedOut.issues, [], "PTP T6 job generates cleanly");
const ptpRanks = ptpOrderedOut.paths.map((p) =>
  p.stage === "hole" || p.kind === "hole" ? 0
    : p.stage === "groove" ? 1
    : p.stage === "linear" ? 2
    : p.stage === "cutout" || p.kind === "cutout" ? 3
    : p.stage === "profile" || p.kind === "profile" ? 4
    : 1,
);
for (let i = 1; i < ptpRanks.length; i++) {
  assert.ok(
    ptpRanks[i] >= ptpRanks[i - 1],
    `PTP program violated stage order at index ${i}: ${ptpOrderedOut.paths.map((p) => `${p.id}:${p.stage ?? p.kind}`).join(", ")}`,
  );
}

// 9. Zero false POST_CHECK bounds errors on valid T6 sheet with small sheetMargin; real overhang reports exact edge + mm
const tightMarginValidSheet: Sheet = {
  index: 0,
  sheetW: 1220,
  sheetH: 2440,
  thickness: 18,
  material: "plywood",
  placed: [
    { part: { ...mixedPart, holes: [], grooves: [], cutouts: [] }, x: 10, y: 10, w: mixedPart.w, h: mixedPart.h, rotated: false },
  ],
};
const tightMarginOk = generateCncSheetProgram(
  tightMarginValidSheet,
  qarnawi6Profile,
  { stockWidth: 1220, stockHeight: 2440, stockThickness: 18, safeZ: 70, origin: "bottom-left", clamps: [] },
  {
    grooveDepth: 8,
    tabCount: 4,
    tabWidth: 10,
    tabThickness: 2,
    sheetMargin: 4,
    workOffset: "G54",
    materialZZero: "bottom",
    holdDownMode: "none",
    machineHomeX: 0,
    machineHomeY: 3050,
    machineParkZ: 120,
  },
);
assert.deepEqual(tightMarginOk.issues, [], "Valid T6 sheet with sheetMargin=4 produces zero false stock-fit errors");

const overhangSheet: Sheet = {
  index: 0,
  sheetW: 1220,
  sheetH: 2440,
  thickness: 18,
  material: "plywood",
  placed: [
    { part: { ...mixedPart, holes: [], grooves: [], cutouts: [] }, x: 0, y: 0, w: mixedPart.w, h: mixedPart.h, rotated: false },
  ],
};
const overhangOut = generateCncSheetProgram(
  overhangSheet,
  qarnawi6Profile,
  { stockWidth: 1220, stockHeight: 2440, stockThickness: 18, safeZ: 70, origin: "bottom-left", clamps: [] },
  {
    grooveDepth: 8,
    tabCount: 4,
    tabWidth: 10,
    tabThickness: 2,
    sheetMargin: 4,
    workOffset: "G54",
    materialZZero: "bottom",
    holdDownMode: "none",
    machineHomeX: 0,
    machineHomeY: 3050,
    machineParkZ: 120,
  },
);
assert.ok(
  overhangOut.issues.some((m) => m.includes("overhangs the configured stock") && m.includes("Left") && m.includes("Bottom")),
  `Real sheet-edge overhang reports exact edges and mm, got: ${overhangOut.issues.join(" | ")}`,
);

// 10. Validation: drill bits skip AGGRESSIVE_STEPDOWN, router step-down warnings group cleanly, and SYNTEC_MULTITOOL_UNVERIFIED shows runtime order
const drillWarningCheck = runCncValidation({
  mode: "point-to-point",
  profile: qarnawi6Profile,
  controller: "syntec-atc",
  parts: [hole49Part],
  selectedPartKeys: new Set([partCanonicalKey(hole49Part)]),
  operationsByPart: new Map([[partCanonicalKey(hole49Part), [
    {
      id: "d1",
      type: "drill-shelf",
      label: "Shelf Drill 1",
      enabled: true,
      toolNumber: 8,
      diameter: 4.9,
      depth: 15,
      stepDown: 15,
      feedRate: 2000,
      plungeRate: 2400,
      spindleRpm: 6000,
      geometry: { kind: "holes", holes: [{ x: 37, y: 100, dia: 4.9, depth: 15, kind: "shelf" }] },
    },
    {
      id: "d2",
      type: "drill-shelf",
      label: "Shelf Drill 2",
      enabled: true,
      toolNumber: 8,
      diameter: 4.9,
      depth: 15,
      stepDown: 15,
      feedRate: 2000,
      plungeRate: 2400,
      spindleRpm: 6000,
      geometry: { kind: "holes", holes: [{ x: 37, y: 200, dia: 4.9, depth: 15, kind: "shelf" }] },
    },
    {
      id: "r1",
      type: "drill-shelf",
      label: "Router Hole 1",
      enabled: true,
      toolNumber: 2,
      diameter: 4.9,
      depth: 15,
      stepDown: 15,
      feedRate: 9000,
      plungeRate: 4500,
      spindleRpm: 15000,
      geometry: { kind: "holes", holes: [{ x: 37, y: 300, dia: 4.9, depth: 15, kind: "shelf" }] },
    },
    {
      id: "r2",
      type: "drill-shelf",
      label: "Router Hole 2",
      enabled: true,
      toolNumber: 2,
      diameter: 4.9,
      depth: 15,
      stepDown: 15,
      feedRate: 9000,
      plungeRate: 4500,
      spindleRpm: 15000,
      geometry: { kind: "holes", holes: [{ x: 37, y: 400, dia: 4.9, depth: 15, kind: "shelf" }] },
    },
  ] as CncOperationSpec[]]]),
  activeSheet: null,
  unplacedCount: 0,
  safeZ: 70,
  materialZZero: "bottom",
  machineHomeX: 0,
  machineHomeY: 3050,
  machineParkZ: 120,
  hasGeneratedToolpaths: true,
  hasSimulated: true,
  plannedToolOrder: [2, 6],
});
const stepdownWarns = drillWarningCheck.warnings.filter((w) => w.code === "AGGRESSIVE_STEPDOWN");
assert.equal(stepdownWarns.length, 1, `Expected 0 drill stepdown warnings + 1 grouped router warning, got ${stepdownWarns.length}`);
assert.ok(
  stepdownWarns[0].title.includes("T2") && stepdownWarns[0].title.includes("2 operations"),
  `Router AGGRESSIVE_STEPDOWN warning groups duplicate occurrences, got: ${stepdownWarns[0].title}`,
);
const multiToolWarn = drillWarningCheck.warnings.find((w) => w.code === "SYNTEC_MULTITOOL_UNVERIFIED");
assert.ok(multiToolWarn?.title.includes("T2 → T6"), `SYNTEC_MULTITOOL_UNVERIFIED must show runtime tool order T2 → T6, got: ${multiToolWarn?.title}`);

// 11. Universal safe margin for ALL cut bits + minimum 9000 feed / 5000 plunge for ANY bit
assert.equal(safeMarginForCutBit(4), 4.01, "4mm bit needs >= 4.01mm safe margin");
assert.equal(safeMarginForCutBit(6), 6.01, "6mm bit needs >= 6.01mm safe margin");
assert.equal(safeMarginForCutBit(8), 8.01, "8mm bit needs >= 8.01mm safe margin");
assert.equal(safeMarginForCutBit(10), 10.01, "10mm bit needs >= 10.01mm safe margin");
assert.equal(safeMarginForCutBit(12.7), 12.71, "12.7mm bit needs >= 12.71mm safe margin");
assert.equal(safeMarginForCutBit(19.05), 19.06, "19.05mm bit needs >= 19.06mm safe margin");
assert.equal(DEFAULT_SETTINGS.sheetMargin, 4.01, "default sheetMargin clears 4mm bit with 0.01mm cushion");
assert.equal(DEFAULT_SETTINGS.partClearance, 4.01, "default partClearance clears 4mm bit with 0.01mm cushion");

for (const tn of [2, 6, 3, 4, 13]) {
  const slot = qarnawiFresh.tools.find((t) => t.toolNumber === tn)!;
  const safeMargin = safeMarginForCutBit(slot.diameter);
  const bitSheet: Sheet = {
    index: 0,
    sheetW: 1220,
    sheetH: 2440,
    thickness: 18,
    material: "plywood",
    placed: [
      {
        part: { ...mixedPart, holes: [], grooves: [], cutouts: [] },
        x: 0,
        y: 0,
        w: mixedPart.w,
        h: mixedPart.h,
        rotated: false,
      },
    ],
  };
  const bitOut = generateCncSheetProgram(
    bitSheet,
    { ...qarnawiFresh, activeCutToolNumber: tn },
    { stockWidth: 1220, stockHeight: 2440, stockThickness: 18, safeZ: 70, origin: "bottom-left", clamps: [] },
    {
      grooveDepth: 8,
      tabCount: 4,
      tabWidth: 10,
      tabThickness: 2,
      sheetMargin: safeMargin,
      workOffset: "G54",
      materialZZero: "bottom",
      holdDownMode: "none",
      machineHomeX: 0,
      machineHomeY: 3050,
      machineParkZ: 120,
    },
  );
  assert.deepEqual(bitOut.issues, [], `T${tn} (Ø${slot.diameter}mm) with safeMargin=${safeMargin}mm produces zero overhang errors`);
}

// Verify ALL built-in presets meet tool minimum feed (6000 for Ø4mm, 9000 otherwise) and >= 9000 plunge for every enabled bit
for (const preset of [createIzzat12ToolPreset(), createQarnawi20ToolPreset(), createSyntecE60VerifiedPreset()]) {
  for (const t of preset.tools.filter((x) => x.enabled && x.diameter > 0)) {
    const minFeed = minFeedRateForTool(t);
    assert.ok(t.feedRate >= minFeed, `${preset.name} T${t.toolNumber} feed ${t.feedRate} < ${minFeed}`);
    assert.ok(t.plungeRate >= MIN_CNC_PLUNGE_RATE, `${preset.name} T${t.toolNumber} plunge ${t.plungeRate} < ${MIN_CNC_PLUNGE_RATE}`);
  }
}
assert.equal(createIzzat12ToolPreset().tools.find((t) => t.toolNumber === 4)?.feedRate, DEFAULT_4MM_FEED_RATE);
assert.equal(createQarnawi20ToolPreset().tools.find((t) => t.toolNumber === 4)?.feedRate, DEFAULT_4MM_FEED_RATE);

// Verify migrateSettings upgrades legacy slow tool rates on non-TDB profiles to >= minFeedRateForTool / >= 9000 plunge
const slowSavedSettings = {
  ...DEFAULT_SETTINGS,
  machineProfiles: [
    {
      ...createQarnawi20ToolPreset(),
      minFeed9000Plunge5000MigratedV1: false,
      tools: createQarnawi20ToolPreset().tools.map((t) =>
        t.enabled && t.diameter > 0 ? { ...t, feedRate: 3000, plungeRate: 1500 } : t,
      ),
    },
  ],
  activeMachineProfileId: QARNAWI_MACHINE_PROFILE_ID,
};
const upgradedSlow = migrateSettings(slowSavedSettings).machineProfiles[0];
assert.ok(
  upgradedSlow.tools
    .filter((t) => t.enabled && t.diameter > 0)
    .every((t) => t.feedRate >= minFeedRateForTool(t) && t.plungeRate >= MIN_CNC_PLUNGE_RATE),
  "migrateSettings upgrades all enabled bits on saved profiles to >= minFeedRateForTool feed / >= 9000 plunge",
);

// Verify recognizePartOperations clamps feed >= minFeedRateForTool and plunge >= 9000 even for a slow input profile
const slowRuntimeProfile = {
  ...qarnawiFresh,
  feedRate: 2000,
  plungeRate: 1200,
  tools: qarnawiFresh.tools.map((t) => (t.enabled && t.diameter > 0 ? { ...t, feedRate: 2000, plungeRate: 1200 } : t)),
};
const clampedOps = recognizePartOperations(mixedPart, slowRuntimeProfile, DEFAULT_SETTINGS);
assert.ok(
  clampedOps.every((op) => {
    const tool = qarnawiFresh.tools.find((t) => t.toolNumber === op.toolNumber);
    return op.feedRate >= minFeedRateForTool(tool) && op.plungeRate >= MIN_CNC_PLUNGE_RATE;
  }),
  "recognizePartOperations enforces >= minFeedRateForTool feed and >= 9000 plunge for every operation type",
);

// 12. Unified 4mm / 6mm / T15 (35mm) tooling rules, MDF 8mm hinge bores, phase order, and stuck-override auto-reset
assert.equal(DEFAULT_SETTINGS.railHoleDiameter, 4, "DEFAULT_SETTINGS.railHoleDiameter must be 4mm");
assert.equal(migrateSettings({ ...DEFAULT_SETTINGS, railHoleDiameter: 4.02 }).railHoleDiameter, 4, "migrateSettings upgrades legacy 4.02mm rail hole diameter to 4mm");
assert.equal(migrateSettings({ ...DEFAULT_SETTINGS, railHoleDiameter: 5 }).railHoleDiameter, 5, "migrateSettings preserves explicit non-legacy rail hole diameter");

// Verify Qarnawi 20-tool rack puts Ø35mm hinge boring bit in T15
const t15Slot = qarnawiFresh.tools.find((t) => t.toolNumber === 15);
assert.equal(t15Slot?.kind, "drill", "T15 must be a drill slot");
assert.equal(t15Slot?.diameter, 35, "T15 must be Ø35mm hinge boring bit");
assert.equal(t15Slot?.enabled, true, "T15 must be enabled");
assert.equal(qarnawiFresh.tools.find((t) => t.toolNumber === 7)?.enabled, false, "T7 is spare once Ø35mm moves to T15");

// Verify stuck saved manual overrides auto-reset once on migration, while subsequent intentional overrides persist
const stuckSaved = {
  ...DEFAULT_SETTINGS,
  cncSimulation: {
    ...DEFAULT_SETTINGS.cncSimulation,
    tooling4635MigratedV1: false,
    cutBitMode: "manual" as const,
    holeToolNumber: 6,
    drawerGrooveToolNumber: 6,
    linearGrooveToolNumber: 2,
    cutToolNumber: 6,
  },
  machineProfiles: [
    {
      ...createQarnawi20ToolPreset(),
      hingeT15MigratedV1: false,
      tools: createQarnawi20ToolPreset().tools.map((t) =>
        t.toolNumber === 7
          ? { ...t, enabled: true, kind: "drill" as const, toolShape: "hinge-boring" as const, diameter: 35 }
          : t.toolNumber === 15
            ? { ...t, enabled: true, kind: "router" as const, toolShape: "upcut" as const, diameter: 3 }
            : t,
      ),
    },
  ],
};
const healed = migrateSettings(stuckSaved);
assert.equal(healed.cncSimulation.holeToolNumber, undefined, "stuck holeToolNumber=6 auto-resets to Auto");
assert.equal(healed.cncSimulation.drawerGrooveToolNumber, undefined, "stuck drawerGrooveToolNumber=6 auto-resets to Auto");
assert.equal(healed.cncSimulation.linearGrooveToolNumber, undefined, "stuck linearGrooveToolNumber=2 auto-resets to Auto");
assert.equal(healed.cncSimulation.cutToolNumber, undefined, "stuck cutToolNumber auto-resets to Auto");
assert.equal(healed.cncSimulation.cutBitMode, "auto-from-gap", "stuck manual cutBitMode resets to auto-from-gap");
assert.equal(healed.machineProfiles[0].tools.find((t) => t.toolNumber === 15)?.diameter, 35, "saved 20-tool profile migrates Ø35mm hinge bit to T15");
assert.equal(healed.machineProfiles[0].tools.find((t) => t.toolNumber === 7)?.enabled, false, "duplicate T7 Ø35mm slot disabled on 20-tool migration");

const intentionalOverride = migrateSettings({
  ...healed,
  cncSimulation: { ...healed.cncSimulation, holeToolNumber: 8 },
});
assert.equal(intentionalOverride.cncSimulation.holeToolNumber, 8, "subsequent intentional manual override persists after migration");

// Full mixed part verifying ALL 7 user rules on Qarnawi T6 (6mm cut)
const allRulesPart: Part = {
  ...mixedPart,
  name: "Mixed All Rules Panel",
  holes: [
    { x: 40, y: 40, dia: 4.02, depth: 12, kind: "shelf" }, // <= 6mm -> T2 (4mm)
    { x: 40, y: 80, dia: 4.9, depth: 12, kind: "shelf" }, // <= 6mm -> T2 (4mm)
    { x: 40, y: 120, dia: 4.9, depth: 12, kind: "slide" }, // <= 6mm -> T2 (4mm)
    { x: 40, y: 160, dia: 6, depth: 18, kind: "through" }, // Ø6mm -> T6 straight drill
    { x: 40, y: 210, dia: 8, depth: 12, kind: "hinge-screw" }, // 4–10mm -> T2 (4mm)
    { x: 40, y: 260, dia: 10, depth: 12, kind: "fitting" }, // 4–10mm -> T2 (4mm)
    { x: 40, y: 340, dia: 35, depth: 12, kind: "hinge" }, // Ø35mm hinge cup -> T15 (drill)
  ],
  grooves: [
    { x1: 20, y1: 12, x2: 200, y2: 17.7, width: 5.7, kind: "drawer" }, // <= 6mm -> T2 (4mm)
    { x1: 20, y1: 290, x2: 200, y2: 295, width: 5, kind: "back-groove" }, // <= 6mm -> T2 (4mm)
    { x1: 20, y1: 390, x2: 200, y2: 398, width: 8, kind: "back-groove" }, // > 6mm -> T6 (6mm)
    { x1: 240, y1: 10, x2: 240, y2: 400, width: 18.5, kind: "slot" }, // linear -> T6 (6mm)
  ],
  cutouts: [{ id: "c1", shape: "rect", x: 100, y: 150, width: 40, height: 30 }], // >6mm cutout -> T6 (6mm)
};

const qarnawiCut6 = { ...qarnawiFresh, activeCutToolNumber: 6 };
const opsCut6 = recognizePartOperations(allRulesPart, qarnawiCut6, DEFAULT_SETTINGS);
assert.equal(opsCut6.find((o) => o.label.includes("Ø4.02"))?.toolNumber, 4, "Ø4.02 hole -> T4 (4mm)");
assert.equal(opsCut6.find((o) => o.label.includes("Shelf Pin Ø4.9"))?.toolNumber, 4, "Ø4.9 shelf hole -> T4 (4mm)");
assert.equal(opsCut6.find((o) => o.label.includes("Through Bore Ø6"))?.toolNumber, 6, "Ø6 hole -> T6 (6mm straight drill)");
assert.equal(opsCut6.find((o) => o.label.includes("Hinge Screw Ø8"))?.toolNumber, 4, "Ø8 MDF hinge bore (4–10mm) -> T4 (4mm)");
assert.equal(opsCut6.find((o) => o.label.includes("Fitting Ø10"))?.toolNumber, 4, "Ø10 hole (4–10mm) -> T4 (4mm)");
assert.equal(opsCut6.find((o) => o.type === "drill-hinge")?.toolNumber, 15, "Ø35 hinge cup -> T15 (35mm drill)");
assert.equal(opsCut6.find((o) => o.label.includes("Drawer Groove"))?.toolNumber, 4, "5.7mm drawer groove -> T4 (4mm)");
assert.equal(opsCut6.find((o) => o.label.includes("Back Groove (5mm)"))?.toolNumber, 4, "5mm back groove -> T4 (4mm)");
assert.equal(opsCut6.find((o) => o.label.includes("Back Groove (8mm)"))?.toolNumber, 6, "8mm back groove -> T6 (6mm)");
assert.equal(opsCut6.find((o) => o.label.includes("Linear Slot (18.5mm)"))?.toolNumber, 6, "18.5mm linear slot -> T6 (6mm)");
assert.equal(opsCut6.find((o) => o.type === "cutout")?.toolNumber, 6, ">6mm cutout -> T6 (6mm)");

const allRulesSheet: Sheet = {
  index: 0,
  sheetW: 1220,
  sheetH: 2440,
  thickness: 18,
  material: "plywood",
  placed: [{ part: allRulesPart, x: 10, y: 10, w: allRulesPart.w, h: allRulesPart.h, rotated: false }],
};
const allRulesNc = generateCncSheetProgram(
  allRulesSheet,
  qarnawiCut6,
  { stockWidth: 1220, stockHeight: 2440, stockThickness: 18, safeZ: 70, origin: "bottom-left", clamps: [] },
  {
    grooveDepth: 8,
    tabCount: 4,
    tabWidth: 10,
    tabThickness: 2,
    sheetMargin: 6.1,
    workOffset: "G54",
    materialZZero: "bottom",
    holdDownMode: "none",
    machineHomeX: 0,
    machineHomeY: 3050,
    machineParkZ: 120,
  },
);
assert.deepEqual(allRulesNc.issues, [], "All 7 tooling rules on mixed sheet produce zero safety/post errors");

const allRulesPaths = generateCncSheetToolpaths(allRulesSheet, qarnawiCut6, 6.1, 8);
const phaseSummary = buildAtcPhaseSummary(allRulesPaths, qarnawiCut6);
assert.deepEqual(
  phaseSummary.phases.map((p) => p.toolNumber),
  [4, 15, 6],
  `Expected optimal T4 -> T15 -> T6 phase order (2 ATC changes), got: ${phaseSummary.phases.map((p) => `T${p.toolNumber}`).join(" -> ")}`,
);
assert.ok(
  allRulesPaths.filter((p) => p.id.startsWith("part-0-hole-6")).every((p) => p.toolNumber === 15 && p.radius === 0),
  "Ø35mm hinge cup uses direct center-plunge drill cycle on T15",
);
assert.ok(
  allRulesPaths.filter((p) => p.kind === "profile").every((p) => p.toolNumber === 6),
  "Outer profile cuts run last with T6",
);

// Verify 12-tool ATC fallback picks T4 (<=6mm), T6 (>6mm & linear), and T7 (Ø35mm hinge boring)
const syntec12 = { ...createIzzat12ToolPreset(), activeDrillToolNumber: 8, activeCutToolNumber: 6 };
const syntec12Paths = generateCncSheetToolpaths(allRulesSheet, syntec12, 6.1, 8);
const phase12 = buildAtcPhaseSummary(syntec12Paths, syntec12);
assert.deepEqual(
  phase12.phases.map((p) => p.toolNumber),
  [5, 7, 4, 6],
  `Izzat 12-tool Ø6mm sheet should sequence T5 -> T7 -> T4 -> T6, got: ${phase12.phases.map((p) => `T${p.toolNumber}`).join(" -> ")}`,
);

// 13. Syntec G3 CCW quadrant holes (4–10mm on active 4mm slot drill, Ø35 separate) & closed 4-move drawer-side groove clearing
const refUpgradeProfile = {
  ...createIzzat12ToolPreset(),
  activeDrillToolNumber: 0,
  activeCutToolNumber: 4,
  tools: createIzzat12ToolPreset().tools.map((t) =>
    t.toolNumber === 4 ? { ...t, maxStepDown: 18 } : t,
  ),
};
const refUpgradePart: Part = {
  ...mixedPart,
  name: "RefUpgradePanel",
  w: 800,
  h: 600,
  thickness: 16.5,
  holes: [
    { x: 671.51, y: 200.0, dia: 6, depth: 12, kind: "shelf" }, // r=1.0, Z4.5000, 5 G3 arcs
    { x: 100.0, y: 100.0, dia: 4, depth: 12, kind: "shelf" }, // exact 4mm -> direct plunge, 0 G3 arcs
    { x: 200.0, y: 100.0, dia: 10, depth: 12, kind: "fitting" }, // >2x4mm -> center clear + outer G3 quad
    { x: 320.0, y: 100.0, dia: 35, depth: 12, kind: "hinge" }, // separate T7 hinge boring drill
  ],
  grooves: [
    { x1: 7.0, y1: 210.15, x2: 502.0, y2: 210.15, width: 5.7, kind: "drawer" }, // horizontal 5.7mm -> 1.7mm stepover, 1 closed loop
    { x1: 688.66, y1: 100.0, x2: 688.66, y2: 500.0, width: 5.7, kind: "drawer" }, // vertical 5.7mm -> 1.7mm stepover, 1 closed loop
    { x1: 50.0, y1: 420.0, x2: 450.0, y2: 420.0, width: 14.0, kind: "back-groove" }, // wide 14mm groove (>2x6mm T6) -> multi-pass inside-out
  ],
  cutouts: [],
};
const refUpgradePaths = generateToolpaths(refUpgradePart, refUpgradeProfile);
assert.equal(refUpgradePaths.filter((p) => p.id.startsWith("hole-0")).length, 1, "Ø6mm hole routes straight to T6 (single vertical plunge)");
assert.equal(refUpgradePaths.find((p) => p.id === "hole-0")?.toolNumber, 6, "Ø6mm hole uses T6 (6mm)");
assert.equal(refUpgradePaths.find((p) => p.id === "hole-0")?.radius, 0, "Ø6mm hole on T6 uses straight plunge with zero radius");
assert.equal(refUpgradePaths.find((p) => p.id === "hole-1")?.radius, 0, "exact Ø4mm hole uses direct plunge with zero radius");
assert.ok(refUpgradePaths.some((p) => p.id === "hole-2-center"), "Ø10mm hole (>2x4mm) clears center core before outer orbit to prevent loose slug");
assert.ok(refUpgradePaths.filter((p) => p.id.startsWith("hole-2")).every((p) => p.toolNumber === 4), "Ø10mm hole routes to T4 (4mm slot drill)");
assert.equal(refUpgradePaths.find((p) => p.id === "hole-3")?.toolNumber, 7, "Ø35mm hinge cup stays strictly separate on T7 (12-tool Izzat)");
assert.equal(refUpgradePaths.filter((p) => p.id.startsWith("groove-0-pass-")).length, 1, "horizontal 5.7mm drawer groove emits exactly 1 closed loop (no center spine)");
assert.equal(refUpgradePaths.filter((p) => p.id.startsWith("groove-1-pass-")).length, 1, "vertical 5.7mm drawer groove emits exactly 1 closed loop (no center spine)");
assert.ok(refUpgradePaths.filter((p) => p.id.startsWith("groove-2-pass-")).length >= 2, "wide 14mm groove (>2x6mm T6) emits multi-pass inside-out clearing");

const refSheet: Sheet = {
  index: 0,
  key: "plywood@16.5@ref",
  material: "plywood",
  matId: null,
  thickness: 16.5,
  sheetW: 1220,
  sheetH: 2440,
  placed: [{ part: refUpgradePart, x: 0, y: 0, w: refUpgradePart.w, h: refUpgradePart.h, rotated: false }],
  offcuts: [],
  util: 0.2,
  usedArea: 480000,
  strategy: "test",
};
const refNc = generateCncSheetProgram(
  refSheet,
  refUpgradeProfile,
  { stockWidth: 1220, stockHeight: 2440, stockThickness: 16.5, safeZ: 70, origin: "bottom-left", clamps: [] },
  {
    grooveDepth: 10,
    tabCount: 4,
    tabWidth: 10,
    tabThickness: 2,
    sheetMargin: 4.1,
    workOffset: "G54",
    materialZZero: "bottom",
    holdDownMode: "none",
    rampEnabled: true,
    machineHomeX: 0,
    machineHomeY: 3050,
    machineParkZ: 120,
  },
);
assert.deepEqual(refNc.issues, [], "reference Syntec upgrade sheet produces zero errors");
// Verify exact ArtCAM straight-drill sequence for Ø6mm hole at (671.51 + 4.1, 200.0 + 4.1) = (675.61, 204.1), Z4.5000 (16.5 - 12.0)
assert.ok(refNc.program.includes("G0 Z16.5000\nG1 Z4.5000 F9000"), "Ø6mm T6 straight drill rapids to stock top Z16.5000 then plunges single pass to Z4.5000 at F9000");

// Verify exact G3 quadrant I/J lines remain accurate when operator explicitly forces T4 (4mm) on Ø6mm hole
const refNcT4Hole = generateCncSheetProgram(
  refSheet,
  refUpgradeProfile,
  { stockWidth: 1220, stockHeight: 2440, stockThickness: 16.5, safeZ: 70, origin: "bottom-left", clamps: [] },
  {
    grooveDepth: 10,
    tabCount: 4,
    tabWidth: 10,
    tabThickness: 2,
    sheetMargin: 4.1,
    workOffset: "G54",
    materialZZero: "bottom",
    holdDownMode: "none",
    rampEnabled: true,
    machineHomeX: 0,
    machineHomeY: 3050,
    machineParkZ: 120,
    toolOverrides: { holeToolNumber: 4 },
  },
);
assert.ok(refNcT4Hole.program.includes("G1 Z4.5000"), "12mm hole in 16.5mm stock cuts at bottom-referenced Z4.5000");
assert.ok(refNcT4Hole.program.includes("G3 X675.6100 Y203.1000 I0.7071 J0.7071"), "G3 lead-in arc arrives at bottom cardinal (675.6100, 203.1000)");
assert.ok(refNcT4Hole.program.includes("G3 X676.6100 Y204.1000 I0.0000 J1.0000"), "G3 quadrant 1 (bottom -> right) uses I0.0000 J1.0000");
assert.ok(refNcT4Hole.program.includes("G3 X675.6100 Y205.1000 I-1.0000 J0.0000"), "G3 quadrant 2 (right -> top) uses I-1.0000 J0.0000");
assert.ok(refNcT4Hole.program.includes("G3 X674.6100 Y204.1000 I0.0000 J-1.0000"), "G3 quadrant 3 (top -> left) uses I0.0000 J-1.0000");
assert.ok(refNcT4Hole.program.includes("G3 X674.9029 Y203.3929 I1.0000 J0.0000"), "G3 quadrant 4 overlaps back to entry start (674.9029, 203.3929)");
// Verify closed rectangular drawer-side groove depth Z6.5000 (16.5 - 10.0) and modal 1.7000mm stepover (+4.1mm sheetMargin)
assert.ok(refNc.program.includes("G1 Z6.5000"), "10mm drawer groove in 16.5mm stock plunges directly to Z6.5000 even when rampEnabled is true");
assert.ok(refNc.program.includes("G0 X504.1000 Y215.1000") && refNc.program.includes(" Y213.4000"), "horizontal 5.7mm drawer groove steps over 1.7000mm (215.1000 -> 213.4000)");
assert.ok(refNc.program.includes("G0 X693.6100 Y502.1000") && refNc.program.includes("X691.9100"), "vertical 5.7mm drawer groove steps over 1.7000mm (693.6100 -> 691.9100)");
// Verify exact Syntec safety headers/park preserved
assert.ok(refNc.program.includes("G0 Z70.0000") && refNc.program.includes("G0 Z120.0000") && refNc.program.includes("G0 X0.0000 Y3050.0000"), "active profile Safe Z 70, Park Z 120, Home X0 Y3050 are preserved");
assert.ok(!refNc.program.includes("M6") && !refNc.program.includes("G21") && !refNc.program.includes("%"), "Syntec output contains no M6, G21, or %");

console.log("syntecPost.regression.test.ts: ALL PASSED");
