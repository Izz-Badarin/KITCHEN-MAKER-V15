// tests/polyNestCenterDrill.test.ts
import assert from "node:assert/strict";

// src/lib/atcTools.ts
var ATC_TDB_TOOL_LIBRARY_ID = "atc-tools-tdb-v2";
var CUSTOM_CNC_TOOL_LIBRARY_ID = "custom-cnc-v1";
var ATC_OPERATION_TOOLING_RULES_ID = "atc-t5-clear-t4-cut-configurable-clamp-v5";
var ATC_T5_LINEAR_CLEAR_TOOL_NUMBER = 5;
var ATC_T5_LINEAR_CLEAR_DEPTH = 8;
var ATC_T4_CUT_TOOL_NUMBER = 4;
var ATC_T5_TOOL_NUMBER = 5;
var ATC_CLAMP_HOLE_DIAMETER = 10;
var ATC_SHELF_DRAWER_HOLE_DEPTH = 12;
var ATC_DRAWER_SLOT_DEPTH = 10;
var ATC_DEFAULT_STEPOVER_PERCENT = 30;
var ATC_MM_PER_SECOND_TO_MM_PER_MINUTE = 60;
var ATC_HINGE_CUP_PREFERRED_TOOL_NUMBER = 15;
var MIN_CNC_FEED_RATE = 9e3;
var DEFAULT_6MM_FEED_RATE = 12e3;
var MIN_CNC_PLUNGE_RATE = 9e3;
var ATC_TOOL_LIBRARY = [
  { toolNumber: 3, name: "T3 End Mill 12.7 mm", diameter: 12.7, toolShape: "end-mill", sourceStepOverMm: 3.175, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 150, sourcePlungeRateMmPerSec: 150, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 4, name: "T4 End Mill 4mm", diameter: 4, toolShape: "end-mill", sourceStepOverMm: 1.6, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 150, sourcePlungeRateMmPerSec: 150, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 5, name: "T5 End Mill 5 mm", diameter: 5, toolShape: "end-mill", sourceStepOverMm: 2, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 150, sourcePlungeRateMmPerSec: 150, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 6, name: "T6 Ball Nose 6 mm", diameter: 6, toolShape: "ball-nose", sourceStepOverMm: 0.72, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 200, sourcePlungeRateMmPerSec: 150, sourceDescription: "Ball nosed tools are generally used for 3D finish machining." },
  { toolNumber: 9, name: "T9 Roundover 9.525mm", diameter: 9.525, toolShape: "roundover", sourceStepOverMm: 0.667, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 150, sourcePlungeRateMmPerSec: 150, sourceDescription: "An example Roundover tool. Edit the parameters to suit the tool you are using." },
  { toolNumber: 10, name: "T10 End Mill 19.05 mm", diameter: 19.05, toolShape: "end-mill", sourceStepOverMm: 6.668, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 200, sourcePlungeRateMmPerSec: 150, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 11, name: "T11 V-Bit 32 mm 90 degree", diameter: 32, toolShape: "v-bit", sourceStepOverMm: 7.5, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 150, sourcePlungeRateMmPerSec: 150, sourceDescription: "V-Bit tools are generally used for engraving V-style letters." },
  { toolNumber: 12, name: "T12 HAND 38", diameter: 38, toolShape: "hand", sourceStepOverMm: 13.3, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 150, sourcePlungeRateMmPerSec: 150 }
];
function createSyntecAtcProfile(id) {
  const tools = Array.from({ length: 12 }, (_, index) => {
    const toolNumber = index + 1;
    const source = ATC_TOOL_LIBRARY.find((tool) => tool.toolNumber === toolNumber);
    if (!source) return {
      toolNumber,
      name: "",
      kind: "router",
      toolShape: "unknown",
      enabled: false,
      diameter: 0,
      maxStepDown: 0,
      stepOverPercent: ATC_DEFAULT_STEPOVER_PERCENT,
      spindleSpeed: 0,
      feedRate: 0,
      plungeRate: 0
    };
    return {
      ...source,
      kind: "router",
      enabled: toolNumber === ATC_T4_CUT_TOOL_NUMBER || toolNumber === ATC_T5_TOOL_NUMBER,
      maxStepDown: 0,
      stepOverPercent: source.sourceStepOverMm != null ? source.sourceStepOverMm / source.diameter * 100 : ATC_DEFAULT_STEPOVER_PERCENT,
      spindleSpeed: source.sourceSpindleSpeedRpm ?? 0,
      feedRate: (source.sourceFeedRateMmPerSec ?? 0) * ATC_MM_PER_SECOND_TO_MM_PER_MINUTE,
      plungeRate: (source.sourcePlungeRateMmPerSec ?? 0) * ATC_MM_PER_SECOND_TO_MM_PER_MINUTE
    };
  });
  const firstTool = tools.find((tool) => tool.toolNumber === ATC_T4_CUT_TOOL_NUMBER);
  return {
    id,
    name: "Syntec ATC \xB7 ATC CNC.tdb",
    manufacturer: "Syntec",
    controllerModel: "Syntec E60",
    machineCategory: "nesting",
    axisConfig: "3-Axis XYZ \xB7 12-Tool Linear ATC",
    workAreaX: 2440,
    workAreaY: 1220,
    workAreaZ: 160,
    maxSpindleRpm: 24e3,
    toolChangerSlots: 12,
    homeX: 0,
    homeY: 3050,
    parkZ: 120,
    defaultSafeZ: 70,
    defaultWorkOffset: "G54",
    postDialectId: "syntec-e60-atc",
    controller: "syntec-atc",
    toolLibraryId: ATC_TDB_TOOL_LIBRARY_ID,
    operationToolingId: ATC_OPERATION_TOOLING_RULES_ID,
    spindleSpeed: firstTool.spindleSpeed,
    spindleSpeedConfigured: firstTool.spindleSpeed > 0,
    toolDiameter: firstTool.diameter,
    maxStepDown: firstTool.maxStepDown,
    feedRate: firstTool.feedRate,
    plungeRate: firstTool.plungeRate,
    rapidRate: 0,
    tools,
    activeCutToolNumber: ATC_T4_CUT_TOOL_NUMBER,
    activeDrillToolNumber: 0
  };
}
function createDefaultDustHoseConfig() {
  return {
    mode: "auto-plc",
    spindleOpenMCode: "",
    spindleCloseMCode: "",
    drillOpenMCode: "",
    drillCloseMCode: "",
    dwellSeconds: 0
  };
}
function isValidMCodeToken(raw) {
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed) return false;
  return /^M\d{1,4}$/.test(trimmed);
}
function createFlat6mmT6Slot() {
  return {
    toolNumber: 6,
    toolId: "TL-06-FLAT6",
    name: "T6 Flat Router \xD86mm",
    kind: "router",
    toolShape: "grooving-cutter",
    holderInfo: "ISO30-ER32 Collet 6mm",
    enabled: true,
    diameter: 6,
    cuttingLength: 24,
    overallLength: 70,
    rotationDir: "CW",
    compatibleMaterials: ["plywood", "mdf", "back"],
    maxStepDown: 9,
    stepOverPercent: 30,
    spindleSpeed: 15e3,
    feedRate: DEFAULT_6MM_FEED_RATE,
    plungeRate: MIN_CNC_PLUNGE_RATE
  };
}
function createHinge35mmT15Slot() {
  return {
    toolNumber: 15,
    toolId: "TL-15-HINGE35",
    name: "T15 Hinge Boring \xD835mm",
    kind: "drill",
    toolShape: "hinge-boring",
    holderInfo: "ISO30 Boring Arbor 10mm Shank",
    enabled: true,
    diameter: 35,
    cuttingLength: 20,
    overallLength: 70,
    rotationDir: "CW",
    compatibleMaterials: ["plywood", "mdf", "back"],
    maxStepDown: 15,
    stepOverPercent: 100,
    spindleSpeed: 4500,
    feedRate: 9e3,
    plungeRate: 9e3
  };
}
function createDefaultExtensionDrillUnit() {
  return {
    enabled: true,
    unitName: "Extension Drill Set Unit (9V + 6H Boring Block)",
    drillToolCode: "T21",
    rpm: 4500,
    plungeRate: 9e3,
    safeRetractMm: 45,
    dustHose: createDefaultDustHoseConfig(),
    verticalSpindles: [
      { id: "v1", label: "V1 \xD85mm System-32 X0", orientation: "vertical", diameter: 5, offsetX: 0, offsetY: 0, maxDepth: 45, spindleCode: "T101", enabled: true },
      { id: "v2", label: "V2 \xD85mm System-32 X32", orientation: "vertical", diameter: 5, offsetX: 32, offsetY: 0, maxDepth: 45, spindleCode: "T102", enabled: true },
      { id: "v3", label: "V3 \xD85mm System-32 X64", orientation: "vertical", diameter: 5, offsetX: 64, offsetY: 0, maxDepth: 45, spindleCode: "T103", enabled: true },
      { id: "v4", label: "V4 \xD85mm System-32 X96", orientation: "vertical", diameter: 5, offsetX: 96, offsetY: 0, maxDepth: 45, spindleCode: "T104", enabled: true },
      { id: "v5", label: "V5 \xD85mm System-32 X128", orientation: "vertical", diameter: 5, offsetX: 128, offsetY: 0, maxDepth: 45, spindleCode: "T105", enabled: true },
      { id: "v6", label: "V6 \xD88mm Dowel Y0", orientation: "vertical", diameter: 8, offsetX: 0, offsetY: 32, maxDepth: 45, spindleCode: "T106", enabled: true },
      { id: "v7", label: "V7 \xD88mm Dowel Y32", orientation: "vertical", diameter: 8, offsetX: 0, offsetY: 64, maxDepth: 45, spindleCode: "T107", enabled: true },
      { id: "v8", label: "V8 \xD815mm Cam Housing", orientation: "vertical", diameter: 15, offsetX: 32, offsetY: 64, maxDepth: 35, spindleCode: "T108", enabled: true },
      { id: "v9", label: "V9 \xD835mm Hinge Cup", orientation: "vertical", diameter: 35, offsetX: 64, offsetY: 64, maxDepth: 25, spindleCode: "T109", enabled: true }
    ],
    horizontalSpindles: [
      { id: "h1", label: "H1 Edge X+ \xD88mm Dowel", orientation: "horizontal-x+", diameter: 8, offsetX: 0, offsetY: 96, maxDepth: 40, spindleCode: "T110", enabled: true },
      { id: "h2", label: "H2 Edge X- \xD88mm Dowel", orientation: "horizontal-x-", diameter: 8, offsetX: 0, offsetY: 96, maxDepth: 40, spindleCode: "T111", enabled: true },
      { id: "h3", label: "H3 Edge Y+ \xD88mm Dowel", orientation: "horizontal-y+", diameter: 8, offsetX: 32, offsetY: 96, maxDepth: 40, spindleCode: "T112", enabled: true },
      { id: "h4", label: "H4 Edge Y- \xD88mm Dowel", orientation: "horizontal-y-", diameter: 8, offsetX: 32, offsetY: 96, maxDepth: 40, spindleCode: "T113", enabled: true },
      { id: "h5", label: "H5 Edge X+ \xD85mm Pilot", orientation: "horizontal-x+", diameter: 5, offsetX: 64, offsetY: 96, maxDepth: 35, spindleCode: "T114", enabled: true },
      { id: "h6", label: "H6 Edge X- \xD85mm Pilot", orientation: "horizontal-x-", diameter: 5, offsetX: 64, offsetY: 96, maxDepth: 35, spindleCode: "T115", enabled: true }
    ]
  };
}
var SYNTEC_E60_VERIFIED_MACHINE_ID = "syntec-e60-atc-verified";
var SYNTEC_E60_ATC_MACHINE_ID = "syntec-e60-atc-12";
var ATC_DRILL_UNIT_MACHINE_ID = "atc-12-extension-drill-unit";
var IZZAT_MACHINE_PROFILE_ID = "syntec-izzat-12";
var QARNAWI_MACHINE_PROFILE_ID = "syntec-qarnawi-20";
function buildFullCabinet12ToolRack() {
  const allMat = ["plywood", "mdf", "back"];
  return [
    { toolNumber: 1, toolId: "TL-01-COMP6", name: "T1 Compression \xD86mm", kind: "router", toolShape: "compression", holderInfo: "ISO30-ER32 Collet 6mm", enabled: true, diameter: 6, cuttingLength: 24, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 9, stepOverPercent: 30, spindleSpeed: 18e3, feedRate: 12e3, plungeRate: 9e3 },
    { toolNumber: 2, toolId: "TL-02-COMP8", name: "T2 Compression \xD88mm", kind: "router", toolShape: "compression", holderInfo: "ISO30-ER32 Collet 8mm", enabled: true, diameter: 8, cuttingLength: 32, overallLength: 80, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 10, stepOverPercent: 30, spindleSpeed: 18e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 3, toolId: "TL-03-EM12", name: "T3 End Mill \xD812.7mm", kind: "router", toolShape: "end-mill", holderInfo: "ISO30-ER32 Collet 12.7mm", enabled: true, diameter: 12.7, cuttingLength: 35, overallLength: 85, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 12, stepOverPercent: 30, spindleSpeed: 16e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 4, toolId: "TL-04-SLOT4", name: "4.000 mm dia. slot drill", kind: "router", toolShape: "slot-drill", holderInfo: "ISO30-ER32 Collet 4mm (Verified K4)", enabled: true, diameter: 4, cuttingLength: 24, overallLength: 60, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 8.25, stepOverPercent: 30, spindleSpeed: 15e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 5, toolId: "TL-05-UP5", name: "T5 Upcut Groove \xD85mm", kind: "router", toolShape: "upcut", holderInfo: "ISO30-ER32 Collet 5mm", enabled: true, diameter: 5, cuttingLength: 22, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 6, stepOverPercent: 30, spindleSpeed: 18e3, feedRate: 9e3, plungeRate: 9e3 },
    createFlat6mmT6Slot(),
    { toolNumber: 7, toolId: "TL-07-HINGE35", name: "T7 Hinge Boring \xD835mm", kind: "drill", toolShape: "hinge-boring", holderInfo: "ISO30 Boring Arbor 10mm Shank", enabled: true, diameter: 35, cuttingLength: 20, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 15, stepOverPercent: 100, spindleSpeed: 4500, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 8, toolId: "TL-08-DRILL5", name: "T8 Brad-Point Drill \xD85mm", kind: "drill", toolShape: "drill", holderInfo: "ISO30-ER32 Collet 5mm", enabled: true, diameter: 5, cuttingLength: 35, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 15, stepOverPercent: 100, spindleSpeed: 6e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 9, toolId: "TL-09-GROOVE8", name: "T9 Grooving Cutter \xD88mm", kind: "router", toolShape: "grooving-cutter", holderInfo: "ISO30-ER32 Collet 8mm", enabled: true, diameter: 8, cuttingLength: 25, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 8, stepOverPercent: 30, spindleSpeed: 18e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 10, toolId: "TL-10-DRILL10", name: "T10 Dowel/Clamp Drill \xD810mm", kind: "drill", toolShape: "drill", holderInfo: "ISO30-ER32 Collet 10mm", enabled: true, diameter: 10, cuttingLength: 40, overallLength: 75, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 18, stepOverPercent: 100, spindleSpeed: 5e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 11, toolId: "TL-11-VBIT32", name: "T11 V-Bit 90\xB0 \xD832mm", kind: "router", toolShape: "v-bit", holderInfo: "ISO30-ER32 Collet 12mm", enabled: true, diameter: 32, cuttingLength: 16, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 4, stepOverPercent: 25, spindleSpeed: 16e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 12, toolId: "TL-12-SHAKER19", name: "T12 Pocket Clear \xD819.05mm", kind: "router", toolShape: "end-mill", holderInfo: "ISO30-ER32 Collet 12.7mm", enabled: true, diameter: 19.05, cuttingLength: 30, overallLength: 75, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 8, stepOverPercent: 30, spindleSpeed: 16e3, feedRate: 9e3, plungeRate: 9e3 }
  ];
}
function buildFullCabinet20ToolRack() {
  const allMat = ["plywood", "mdf", "back"];
  return [
    { toolNumber: 1, toolId: "TL-01-COMP6", name: "T1 Compression \xD86mm", kind: "router", toolShape: "compression", holderInfo: "ISO30-ER32 Collet 6mm", enabled: true, diameter: 6, cuttingLength: 24, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 9, stepOverPercent: 30, spindleSpeed: 18e3, feedRate: 12e3, plungeRate: 9e3 },
    { toolNumber: 2, toolId: "TL-02-SLOT4", name: "4.000 mm dia. slot drill", kind: "router", toolShape: "slot-drill", holderInfo: "ISO30-ER32 Collet 4mm (S1-S11/V1-V6)", enabled: true, diameter: 4, cuttingLength: 24, overallLength: 60, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 8.25, stepOverPercent: 30, spindleSpeed: 15e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 3, toolId: "TL-03-COMP8", name: "T3 Compression \xD88mm", kind: "router", toolShape: "compression", holderInfo: "ISO30-ER32 Collet 8mm", enabled: true, diameter: 8, cuttingLength: 32, overallLength: 80, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 10, stepOverPercent: 30, spindleSpeed: 18e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 4, toolId: "TL-04-EM10", name: "T4 End Mill \xD810mm", kind: "router", toolShape: "end-mill", holderInfo: "ISO30-ER32 Collet 10mm", enabled: true, diameter: 10, cuttingLength: 32, overallLength: 80, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 10, stepOverPercent: 30, spindleSpeed: 18e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 5, toolId: "TL-05-UP5", name: "T5 Upcut Groove \xD85mm", kind: "router", toolShape: "upcut", holderInfo: "ISO30-ER32 Collet 5mm", enabled: true, diameter: 5, cuttingLength: 22, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 6, stepOverPercent: 30, spindleSpeed: 18e3, feedRate: 9e3, plungeRate: 9e3 },
    createFlat6mmT6Slot(),
    { toolNumber: 7, toolId: "TL-07-SPARE", name: "Spare ATC Slot 7", kind: "router", toolShape: "unknown", holderInfo: "Empty (Hinge \xD835mm moved to T15)", enabled: false, diameter: 0, maxStepDown: 0, stepOverPercent: 30, spindleSpeed: 0, feedRate: 0, plungeRate: 0 },
    { toolNumber: 8, toolId: "TL-08-DRILL5", name: "T8 Brad-Point Drill \xD85mm", kind: "drill", toolShape: "drill", holderInfo: "ISO30-ER32 Collet 5mm", enabled: true, diameter: 5, cuttingLength: 35, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 15, stepOverPercent: 100, spindleSpeed: 6e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 9, toolId: "TL-09-GROOVE8", name: "T9 Grooving Cutter \xD88mm", kind: "router", toolShape: "grooving-cutter", holderInfo: "ISO30-ER32 Collet 8mm", enabled: true, diameter: 8, cuttingLength: 25, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 8, stepOverPercent: 30, spindleSpeed: 18e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 10, toolId: "TL-10-DRILL10", name: "T10 Dowel/Clamp Drill \xD810mm", kind: "drill", toolShape: "drill", holderInfo: "ISO30-ER32 Collet 10mm", enabled: true, diameter: 10, cuttingLength: 40, overallLength: 75, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 18, stepOverPercent: 100, spindleSpeed: 5e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 11, toolId: "TL-11-VBIT32", name: "T11 V-Bit 90\xB0 \xD832mm", kind: "router", toolShape: "v-bit", holderInfo: "ISO30-ER32 Collet 12mm", enabled: true, diameter: 32, cuttingLength: 16, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 4, stepOverPercent: 25, spindleSpeed: 16e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 12, toolId: "TL-12-SHAKER19", name: "T12 Pocket Clear \xD819.05mm", kind: "router", toolShape: "end-mill", holderInfo: "ISO30-ER32 Collet 12.7mm", enabled: true, diameter: 19.05, cuttingLength: 30, overallLength: 75, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 8, stepOverPercent: 30, spindleSpeed: 16e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 13, toolId: "TL-13-EM12", name: "T13 End Mill \xD812.7mm", kind: "router", toolShape: "end-mill", holderInfo: "ISO30-ER32 Collet 12.7mm", enabled: true, diameter: 12.7, cuttingLength: 35, overallLength: 85, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 12, stepOverPercent: 30, spindleSpeed: 16e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 14, toolId: "TL-14-DOWN6", name: "T14 Downcut \xD86mm", kind: "router", toolShape: "downcut", holderInfo: "ISO30-ER32 Collet 6mm", enabled: true, diameter: 6, cuttingLength: 24, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 8, stepOverPercent: 30, spindleSpeed: 18e3, feedRate: 12e3, plungeRate: 9e3 },
    createHinge35mmT15Slot(),
    { toolNumber: 16, toolId: "TL-16-GROOVE57", name: "T16 Back Groove \xD85.7mm", kind: "router", toolShape: "grooving-cutter", holderInfo: "ISO30-ER32 Collet 6mm", enabled: true, diameter: 5.7, cuttingLength: 22, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 7, stepOverPercent: 30, spindleSpeed: 16e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 17, toolId: "TL-17-DRILL8", name: "T17 Dowel Drill \xD88mm", kind: "drill", toolShape: "drill", holderInfo: "ISO30-ER32 Collet 8mm", enabled: true, diameter: 8, cuttingLength: 35, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 16, stepOverPercent: 100, spindleSpeed: 5500, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 18, toolId: "TL-18-ROUND9", name: "T18 Roundover \xD89.525mm", kind: "router", toolShape: "roundover", holderInfo: "ISO30-ER32 Collet 9.5mm", enabled: true, diameter: 9.525, cuttingLength: 18, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 5, stepOverPercent: 30, spindleSpeed: 15e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 19, toolId: "TL-19-SURF38", name: "T19 Surfacing Mill \xD838mm", kind: "router", toolShape: "hand", holderInfo: "ISO30-ER32 Collet 12mm", enabled: true, diameter: 38, cuttingLength: 14, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 2, stepOverPercent: 30, spindleSpeed: 15e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 20, toolId: "TL-20-COMP10", name: "T20 Compression \xD810mm", kind: "router", toolShape: "compression", holderInfo: "ISO30-ER32 Collet 10mm", enabled: true, diameter: 10, cuttingLength: 35, overallLength: 85, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 11, stepOverPercent: 30, spindleSpeed: 18e3, feedRate: 9e3, plungeRate: 9e3 }
  ];
}
function createSyntecE60VerifiedPreset(id = SYNTEC_E60_VERIFIED_MACHINE_ID) {
  const allMat = ["plywood", "mdf", "back"];
  const tools = [
    { toolNumber: 1, toolId: "SYN-T1-COMP6", name: "T1 - 6 mm Compression Cutter", kind: "router", toolShape: "compression", holderInfo: "Configurable ATC Holder #1", enabled: true, diameter: 6, cuttingLength: 24, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 9, stepOverPercent: 30, spindleSpeed: 15e3, feedRate: 12e3, plungeRate: 9e3 },
    { toolNumber: 2, toolId: "SYN-T2-COMP8", name: "T2 - 8 mm Compression Cutter", kind: "router", toolShape: "compression", holderInfo: "Configurable ATC Holder #2", enabled: true, diameter: 8, cuttingLength: 32, overallLength: 80, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 10, stepOverPercent: 30, spindleSpeed: 15e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 3, toolId: "SYN-T3-DRILL5", name: "T3 - 5 mm Drill Bit", kind: "drill", toolShape: "drill", holderInfo: "Configurable ATC Holder #3", enabled: true, diameter: 5, cuttingLength: 35, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 15, stepOverPercent: 100, spindleSpeed: 6e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 4, toolId: "SYN-T4-SLOT4", name: "4.000 mm dia. slot drill", kind: "router", toolShape: "slot-drill", holderInfo: "Confirmed K4 Tool T4 (Collet ER32)", enabled: true, diameter: 4, cuttingLength: 22, overallLength: 60, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 9.5, stepOverPercent: 30, spindleSpeed: 15e3, feedRate: 9e3, plungeRate: 9e3, sourceDescription: "Verified against K4.TXT reference: S15000, F3600 cut, F4500 plunge, Z9.5000 / Z0.0000" },
    { toolNumber: 5, toolId: "SYN-T5-HINGE35", name: "T5 - 35 mm Hinge Boring Tool", kind: "drill", toolShape: "hinge-boring", holderInfo: "Configurable ATC Holder #5", enabled: true, diameter: 35, cuttingLength: 20, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 15, stepOverPercent: 100, spindleSpeed: 4500, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 6, toolId: "SYN-T6-GROOVE6", name: "T6 - 6 mm Groove Cutter", kind: "router", toolShape: "grooving-cutter", holderInfo: "Configurable ATC Holder #6", enabled: true, diameter: 6, cuttingLength: 22, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 6, stepOverPercent: 30, spindleSpeed: 15e3, feedRate: 12e3, plungeRate: 9e3 },
    { toolNumber: 7, toolId: "SYN-T7-DRILL8", name: "T7 - 8 mm Drill Bit", kind: "drill", toolShape: "drill", holderInfo: "Configurable ATC Holder #7", enabled: true, diameter: 8, cuttingLength: 35, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 16, stepOverPercent: 100, spindleSpeed: 5500, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 8, toolId: "SYN-T8-DRILL10", name: "T8 - 10 mm Clamp/Dowel Drill", kind: "drill", toolShape: "drill", holderInfo: "Configurable ATC Holder #8", enabled: false, diameter: 10, cuttingLength: 38, overallLength: 75, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 18, stepOverPercent: 100, spindleSpeed: 5e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 9, toolId: "SYN-T9-UP5", name: "T9 - 5 mm Groove Cutter", kind: "router", toolShape: "upcut", holderInfo: "Configurable ATC Holder #9", enabled: true, diameter: 5, cuttingLength: 22, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 6, stepOverPercent: 30, spindleSpeed: 15e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 10, toolId: "SYN-T10-EM12", name: "T10 - 12.7 mm Pocket Mill", kind: "router", toolShape: "end-mill", holderInfo: "Configurable ATC Holder #10", enabled: false, diameter: 12.7, cuttingLength: 32, overallLength: 80, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 10, stepOverPercent: 30, spindleSpeed: 15e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 11, toolId: "SYN-T11-VBIT", name: "T11 - 90\xB0 V-Bit Engraver", kind: "router", toolShape: "v-bit", holderInfo: "Configurable ATC Holder #11", enabled: false, diameter: 22, cuttingLength: 14, overallLength: 65, rotationDir: "CW", compatibleMaterials: ["mdf", "plywood"], maxStepDown: 4, stepOverPercent: 25, spindleSpeed: 15e3, feedRate: 9e3, plungeRate: 9e3 },
    { toolNumber: 12, toolId: "SYN-T12-SPARE", name: "Spare ATC Slot 12", kind: "router", toolShape: "unknown", holderInfo: "Empty", enabled: false, diameter: 0, maxStepDown: 0, stepOverPercent: 30, spindleSpeed: 0, feedRate: 0, plungeRate: 0 }
  ];
  const t4 = tools.find((t) => t.toolNumber === 4);
  return {
    id,
    name: "Syntec E60 ATC - Verified Reference",
    manufacturer: "Syntec",
    controllerModel: "Syntec E60 (Syntec-MM-Arcs-ATC *.TXT)",
    machineCategory: "nesting",
    axisConfig: "3-Axis XYZ \xB7 ATC (Configurable Magazine)",
    workAreaX: 2440,
    workAreaY: 3060,
    workAreaZ: 160,
    maxSpindleRpm: 24e3,
    toolChangerSlots: 12,
    homeX: 0,
    homeY: 3060,
    parkZ: 100,
    defaultSafeZ: 100,
    defaultWorkOffset: "G54",
    verificationMap: {
      controllerFormat: "confirmed",
      toolChangeParkCoords: "confirmed",
      spindleRpm: "confirmed",
      safeZHeight: "confirmed",
      multiToolSequence: "configured",
      workAreaTravel: "unverified",
      toolChangerSlots: "unverified"
    },
    machineNotes: "Confirmed via K4.TXT: G90 G80 G54, T4 + G43 H4, G0 X0.0000 Y3060.0000 M3 S15000, bottom-referenced Z (Z100.0000 safe/park, Z9.5000 & Z0.0000 cutting), 4-decimal modal X/Y/Z/I/J, CRLF .TXT, M5/M30 end. Configured-only (unverified on hardware): multi-tool G0 Z100 / M5 / G49 / T[T] / G43 H[T] / M3 [S] sequence. Unverified physical limits: table travel, magazine slots, max RPM, vacuum M-codes.",
    postDialectId: "syntec-e60-atc",
    customConfigured: true,
    controller: "syntec-atc",
    toolLibraryId: CUSTOM_CNC_TOOL_LIBRARY_ID,
    operationToolingId: ATC_OPERATION_TOOLING_RULES_ID,
    spindleSpeed: t4.spindleSpeed,
    spindleSpeedConfigured: true,
    toolDiameter: t4.diameter,
    maxStepDown: t4.maxStepDown,
    feedRate: t4.feedRate,
    plungeRate: t4.plungeRate,
    rapidRate: 15e3,
    tools,
    activeCutToolNumber: 4,
    activeDrillToolNumber: 3,
    supportedOperations: [
      "profile",
      "pocket",
      "drill-through",
      "drill-blind",
      "drill-hinge",
      "drill-shelf",
      "groove",
      "rabbet",
      "cutout",
      "engrave"
    ]
  };
}
function createSyntecE60AtcPreset(id = SYNTEC_E60_ATC_MACHINE_ID) {
  const tools = buildFullCabinet12ToolRack();
  const primaryCut = tools.find((t) => t.toolNumber === 4);
  return {
    id,
    name: "Syntec E60 ATC (12-Tool)",
    manufacturer: "Syntec",
    controllerModel: "Syntec E60",
    machineCategory: "nesting",
    axisConfig: "3-Axis XYZ \xB7 12-Slot Linear ATC",
    workAreaX: 2440,
    workAreaY: 1220,
    workAreaZ: 160,
    maxSpindleRpm: 24e3,
    toolChangerSlots: 12,
    homeX: 0,
    homeY: 3e3,
    parkZ: 100,
    defaultSafeZ: 70,
    defaultWorkOffset: "G54",
    verificationMap: {
      controllerFormat: "confirmed",
      toolChangeParkCoords: "configured",
      spindleRpm: "confirmed",
      safeZHeight: "configured",
      multiToolSequence: "configured",
      workAreaTravel: "unverified",
      toolChangerSlots: "unverified"
    },
    postDialectId: "syntec-e60-atc",
    customConfigured: true,
    controller: "syntec-atc",
    toolLibraryId: CUSTOM_CNC_TOOL_LIBRARY_ID,
    operationToolingId: ATC_OPERATION_TOOLING_RULES_ID,
    spindleSpeed: primaryCut.spindleSpeed,
    spindleSpeedConfigured: true,
    toolDiameter: primaryCut.diameter,
    maxStepDown: primaryCut.maxStepDown,
    feedRate: primaryCut.feedRate,
    plungeRate: primaryCut.plungeRate,
    rapidRate: 15e3,
    tools,
    activeCutToolNumber: 4,
    activeDrillToolNumber: 8,
    supportedOperations: [
      "profile",
      "pocket",
      "drill-through",
      "drill-blind",
      "drill-hinge",
      "drill-shelf",
      "groove",
      "rabbet",
      "cutout",
      "engrave"
    ]
  };
}
function createAtcWithDrillUnitPreset(id = ATC_DRILL_UNIT_MACHINE_ID) {
  const tools = buildFullCabinet12ToolRack();
  const primaryCut = tools.find((t) => t.toolNumber === 2);
  return {
    id,
    name: "12-Tool ATC + Extension Drill Unit",
    manufacturer: "Syntec / Point-to-Point",
    controllerModel: "Syntec E60 + Boring Block",
    machineCategory: "point-to-point",
    axisConfig: "3-Axis XYZ + 12-Tool ATC + 15-Spindle Boring Block (9V/6H)",
    workAreaX: 2440,
    workAreaY: 1220,
    workAreaZ: 160,
    maxSpindleRpm: 24e3,
    toolChangerSlots: 12,
    homeX: 0,
    homeY: 3e3,
    parkZ: 100,
    defaultSafeZ: 70,
    defaultWorkOffset: "G54",
    verificationMap: {
      controllerFormat: "confirmed",
      toolChangeParkCoords: "configured",
      spindleRpm: "confirmed",
      safeZHeight: "configured",
      multiToolSequence: "configured",
      workAreaTravel: "unverified",
      toolChangerSlots: "unverified"
    },
    extensionDrillUnit: createDefaultExtensionDrillUnit(),
    postDialectId: "syntec-e60-atc",
    customConfigured: true,
    controller: "syntec-atc",
    toolLibraryId: CUSTOM_CNC_TOOL_LIBRARY_ID,
    operationToolingId: ATC_OPERATION_TOOLING_RULES_ID,
    spindleSpeed: primaryCut.spindleSpeed,
    spindleSpeedConfigured: true,
    toolDiameter: primaryCut.diameter,
    maxStepDown: primaryCut.maxStepDown,
    feedRate: primaryCut.feedRate,
    plungeRate: primaryCut.plungeRate,
    rapidRate: 18e3,
    tools,
    activeCutToolNumber: 4,
    activeDrillToolNumber: 8,
    supportedOperations: [
      "profile",
      "pocket",
      "drill-through",
      "drill-blind",
      "drill-hinge",
      "drill-shelf",
      "drill-edge",
      "groove",
      "rabbet",
      "cutout",
      "engrave"
    ]
  };
}
function createIzzat12ToolPreset(id = IZZAT_MACHINE_PROFILE_ID) {
  const tools = buildFullCabinet12ToolRack();
  const primaryCut = tools.find((t) => t.toolNumber === 4);
  return {
    id,
    name: "Syntec ATC \xB7 \u0639\u0632\u0627\u062A (12-Tool)",
    manufacturer: "Syntec",
    controllerModel: "Syntec E60 (Syntec-MM-Arcs-ATC *.TXT)",
    machineCategory: "nesting",
    axisConfig: "3-Axis XYZ \xB7 12-Tool Linear ATC",
    workAreaX: 1220,
    workAreaY: 3050,
    workAreaZ: 160,
    maxSpindleRpm: 24e3,
    toolChangerSlots: 12,
    homeX: 0,
    homeY: 3050,
    parkZ: 120,
    defaultSafeZ: 70,
    defaultWorkOffset: "G54",
    verificationMap: {
      controllerFormat: "confirmed",
      toolChangeParkCoords: "confirmed",
      spindleRpm: "confirmed",
      safeZHeight: "confirmed",
      multiToolSequence: "configured",
      workAreaTravel: "configured",
      toolChangerSlots: "confirmed"
    },
    machineNotes: "\u0639\u0632\u0627\u062A \u0627\u0628\u0648 \u0631\u064A\u0627\u0634 shared Syntec controller \xB7 1220\xD73050 mm bed \xB7 12-Tool ATC \xB7 Locked Bottom Z0 (Z0.0000 final cut) \xB7 Safe Z25 / Park Z120 / Home X0 Y3050 \xB7 T4 (4.000 mm) default.",
    postDialectId: "syntec-e60-atc",
    customConfigured: true,
    controller: "syntec-atc",
    toolLibraryId: CUSTOM_CNC_TOOL_LIBRARY_ID,
    spindleSpeed: primaryCut.spindleSpeed,
    spindleSpeedConfigured: true,
    toolDiameter: primaryCut.diameter,
    maxStepDown: primaryCut.maxStepDown,
    feedRate: primaryCut.feedRate,
    plungeRate: primaryCut.plungeRate,
    rapidRate: 15e3,
    tools,
    activeCutToolNumber: 4,
    activeDrillToolNumber: 0,
    supportedOperations: [
      "profile",
      "pocket",
      "drill-through",
      "drill-blind",
      "drill-hinge",
      "drill-shelf",
      "groove",
      "rabbet",
      "cutout",
      "engrave"
    ]
  };
}
function createQarnawi20ToolPreset(id = QARNAWI_MACHINE_PROFILE_ID) {
  const tools = buildFullCabinet20ToolRack();
  const primaryCut = tools.find((t) => t.toolNumber === 2);
  return {
    id,
    name: "Syntec ATC \xB7 \u0645\u062D\u0645\u062F (20-Tool)",
    manufacturer: "Syntec",
    controllerModel: "Syntec E60 (Syntec-MM-Arcs-ATC *.TXT)",
    machineCategory: "nesting",
    axisConfig: "3-Axis XYZ \xB7 20-Tool Linear ATC",
    workAreaX: 1220,
    workAreaY: 3050,
    workAreaZ: 160,
    maxSpindleRpm: 24e3,
    toolChangerSlots: 20,
    homeX: 0,
    homeY: 3050,
    parkZ: 120,
    defaultSafeZ: 70,
    defaultWorkOffset: "G54",
    verificationMap: {
      controllerFormat: "confirmed",
      toolChangeParkCoords: "confirmed",
      spindleRpm: "confirmed",
      safeZHeight: "confirmed",
      multiToolSequence: "configured",
      workAreaTravel: "configured",
      toolChangerSlots: "confirmed"
    },
    machineNotes: "\u0645\u062D\u0645\u062F \u0627\u0644\u0642\u0631\u0646\u0627\u0648\u064A shared Syntec controller \xB7 1220\xD73050 mm bed \xB7 20-Tool ATC \xB7 Locked Bottom Z0 (Z0.0000 final cut) \xB7 Safe Z25 / Park Z120 / Home X0 Y3050 \xB7 T2 (4.000 mm) default.",
    postDialectId: "syntec-e60-atc",
    customConfigured: true,
    controller: "syntec-atc",
    toolLibraryId: CUSTOM_CNC_TOOL_LIBRARY_ID,
    spindleSpeed: primaryCut.spindleSpeed,
    spindleSpeedConfigured: true,
    toolDiameter: primaryCut.diameter,
    maxStepDown: primaryCut.maxStepDown,
    feedRate: primaryCut.feedRate,
    plungeRate: primaryCut.plungeRate,
    rapidRate: 15e3,
    tools,
    extensionDrillUnit: {
      ...createDefaultExtensionDrillUnit(),
      enabled: false,
      unitName: "9-Spindle Drill Unit (Auto-PLC)",
      drillToolCode: "T21",
      dustHose: createDefaultDustHoseConfig()
    },
    activeCutToolNumber: 2,
    activeDrillToolNumber: 0,
    supportedOperations: [
      "profile",
      "pocket",
      "drill-through",
      "drill-blind",
      "drill-hinge",
      "drill-shelf",
      "groove",
      "rabbet",
      "cutout",
      "engrave"
    ]
  };
}
function isFlatRouterSlot(t) {
  return t.enabled && t.kind === "router" && t.diameter > 0 && t.toolShape !== "ball-nose" && t.toolShape !== "v-bit" && t.toolShape !== "roundover" && t.toolShape !== "hand";
}
function findEnabled4mmFlatRouter(profile) {
  if (!profile) return void 0;
  const candidates = profile.tools.filter((t) => isFlatRouterSlot(t) && Math.abs(t.diameter - 4) <= 0.1);
  if (!candidates.length) return void 0;
  const active = candidates.find((t) => t.toolNumber === profile.activeCutToolNumber);
  if (active) return active;
  return candidates.find((t) => t.toolShape === "slot-drill") ?? candidates[0];
}
function findEnabled6mmFlatRouter(profile) {
  if (!profile) return void 0;
  const candidates = profile.tools.filter((t) => isFlatRouterSlot(t) && Math.abs(t.diameter - 6) <= 0.1);
  if (!candidates.length) return void 0;
  return candidates.find((t) => t.toolNumber === 6) ?? candidates.find((t) => t.toolShape === "grooving-cutter") ?? candidates.find((t) => t.toolShape === "compression" || t.toolShape === "slot-drill") ?? candidates[0];
}
function findEnabled35mmHingeBoringTool(profile) {
  if (!profile) return void 0;
  const enabled35 = profile.tools.filter(
    (t) => t.enabled && t.kind === "drill" && (t.toolShape === "hinge-boring" || Math.abs(t.diameter - 35) <= 1)
  );
  if (!enabled35.length) return void 0;
  return enabled35.find((t) => t.toolNumber === ATC_HINGE_CUP_PREFERRED_TOOL_NUMBER) ?? enabled35.find((t) => t.toolShape === "hinge-boring") ?? enabled35[0];
}
function resolveAutoHoleTool(profile, holeDia, holeKind, fallbackCutTool) {
  if (!profile) return fallbackCutTool;
  const t4 = findEnabled4mmFlatRouter(profile);
  const t6 = findEnabled6mmFlatRouter(profile);
  const t35 = findEnabled35mmHingeBoringTool(profile);
  if (holeKind === "hinge" || Math.abs(holeDia - 35) <= 1) {
    return t35 ?? t4 ?? fallbackCutTool;
  }
  if (holeDia <= 6.05) {
    return t4 ?? fallbackCutTool;
  }
  return t6 ?? t4 ?? fallbackCutTool;
}
function resolveAutoGrooveTool(profile, grooveWidth, grooveKind, fallbackCutTool) {
  if (!profile) return fallbackCutTool;
  const t4 = findEnabled4mmFlatRouter(profile);
  const t6 = findEnabled6mmFlatRouter(profile);
  if (grooveKind === "slot") {
    return (t6 && t6.diameter <= grooveWidth + 0.01 ? t6 : void 0) ?? (fallbackCutTool && fallbackCutTool.diameter <= grooveWidth + 0.01 ? fallbackCutTool : void 0) ?? t4 ?? fallbackCutTool;
  }
  if (grooveWidth <= 6.05) {
    return t4 ?? (fallbackCutTool && fallbackCutTool.diameter <= grooveWidth + 0.01 ? fallbackCutTool : void 0) ?? fallbackCutTool;
  }
  return (t6 && t6.diameter <= grooveWidth + 0.01 ? t6 : void 0) ?? (fallbackCutTool && fallbackCutTool.diameter <= grooveWidth + 0.01 ? fallbackCutTool : void 0) ?? t4 ?? fallbackCutTool;
}
function resolveAutoCutoutTool(profile, minSpanMm, fallbackCutTool) {
  if (!profile) return fallbackCutTool;
  const t4 = findEnabled4mmFlatRouter(profile);
  const t6 = findEnabled6mmFlatRouter(profile);
  if (minSpanMm > 6.05 && t6) return t6;
  if (t4 && minSpanMm > t4.diameter + 0.01) return t4;
  return fallbackCutTool ?? t6 ?? t4;
}
function findEnabledToolByNumber(profile, toolNumber, allowDrill = false) {
  if (!profile || !toolNumber || toolNumber <= 0) return void 0;
  return profile.tools.find(
    (t) => t.toolNumber === toolNumber && t.enabled && t.diameter > 0 && (allowDrill ? t.kind === "router" || t.kind === "drill" : t.kind === "router" && t.toolShape !== "ball-nose")
  );
}

// src/lib/polyboard.ts
var DEFAULT_METHOD_ID = "method-standard-flush";
var WORKSHOP_METHOD_ID = "method-workshop-white";
var IZZAT_METHOD_ID = "method-izzat-abu-rayash";
var QARNAWI_METHOD_ID = "method-mohammad-qarnawi";
var UNIVERSAL_DRAWER_PROFILE_ID = "universal-standard";
var NO_FITTING = { type: "none", edgeInsetMm: 37, countRule: "auto" };
var WORKSHOP_165_SNAPSHOT = {
  bodyThk: 16.5,
  mdfThk: 19,
  backThk: 5,
  dividerDeduct: 33,
  holeDiameter: 4.9,
  slideHoleDiameter: 4.9,
  railHoleDiameter: 4,
  kickHeight: 115,
  shelfHoleCenter: 39,
  shelfHoleSpacing: 32,
  shelfHolesPerSide: 3,
  shelfFrontSetback: 5,
  shelfIncrease: 0.5,
  slotWidth: 18.5,
  slotFromFront: 80,
  kickInNesting: true,
  clampHoles: false,
  bandMarkers: false,
  mdfSheet: "1220x3050",
  plyName: "Polyboard WHITE",
  plyColor: "#ffffff",
  plySolid: true
};
var QARNAWI_WORKSHOP_SNAPSHOT = {
  ...WORKSHOP_165_SNAPSHOT,
  holeDiameter: 4.9,
  slideHoleDiameter: 4.9,
  railHoleDiameter: 4,
  kickHeight: 115,
  shelfGapMin: 400,
  shelfGapMax: 450,
  shelfGapTarget: 425,
  shelfFrontSetback: 20,
  shelfHolesPerSide: 1,
  shelfHoleCenter: 59,
  kickInNesting: true
};
function defaultManufacturingMethods() {
  return [
    {
      id: DEFAULT_METHOD_ID,
      name: "Standard Flush-Top Overlay",
      description: "Classic shop standard: sides full height, nail-on/applied back, separate kick box, no fitting bores.",
      builtin: true,
      structure: {
        topPriority: "underpass",
        bottomPriority: "underpass",
        backMode: "applied",
        carcassDepthMode: "deduct-front-and-back",
        backGrooveDepthMm: 8,
        backRearClearanceMm: 12,
        plinthMode: "separate-box",
        dividerOppositeSideL: true,
        dividerCenterY: true,
        shortDividerThresholdMm: 330
      },
      edgeRules: "carcassFrontOnly",
      edgeThicknessMm: 1,
      defaultDrawerProfileId: UNIVERSAL_DRAWER_PROFILE_ID,
      fittings: {
        topSide: { ...NO_FITTING },
        bottomSide: { ...NO_FITTING },
        divisionJoin: { ...NO_FITTING },
        fixedShelfJoin: { ...NO_FITTING },
        backJoin: { ...NO_FITTING }
      }
    },
    {
      id: WORKSHOP_METHOD_ID,
      name: "Workshop 16.5mm White (JSON Spec)",
      description: "Imported shop profile: 16.5mm Polyboard WHITE carcass, 19mm MDF, 5mm back, 33mm divider deduct, 39/32\xD73 shelf boring, mirrored Side L dividers.",
      builtin: true,
      structure: {
        topPriority: "underpass",
        bottomPriority: "underpass",
        backMode: "applied",
        carcassDepthMode: "deduct-front-and-back",
        backGrooveDepthMm: 8,
        backRearClearanceMm: 12,
        plinthMode: "separate-box",
        dividerOppositeSideL: true,
        dividerCenterY: true,
        shortDividerThresholdMm: 330
      },
      edgeRules: "carcassFrontOnly",
      edgeThicknessMm: 1,
      defaultDrawerProfileId: UNIVERSAL_DRAWER_PROFILE_ID,
      fittings: {
        topSide: { ...NO_FITTING },
        bottomSide: { ...NO_FITTING },
        divisionJoin: { ...NO_FITTING },
        fixedShelfJoin: { ...NO_FITTING },
        backJoin: { ...NO_FITTING }
      },
      workshopSettings: { ...WORKSHOP_165_SNAPSHOT }
    },
    {
      id: IZZAT_METHOD_ID,
      name: "\u0639\u0632\u0627\u062A \u0627\u0628\u0648 \u0631\u064A\u0627\u0634",
      description: "Sides full height (H), top & bottom inside sides (W - 33), 16.5mm carcass, Universal slides first.",
      builtin: false,
      structure: {
        topPriority: "underpass",
        bottomPriority: "underpass",
        backMode: "applied",
        carcassDepthMode: "deduct-front-and-back",
        backGrooveDepthMm: 8,
        backRearClearanceMm: 12,
        plinthMode: "separate-box",
        dividerOppositeSideL: true,
        dividerCenterY: true,
        shortDividerThresholdMm: 330
      },
      edgeRules: "carcassFrontOnly",
      edgeThicknessMm: 1,
      defaultDrawerProfileId: UNIVERSAL_DRAWER_PROFILE_ID,
      fittings: {
        topSide: { ...NO_FITTING },
        bottomSide: { ...NO_FITTING },
        divisionJoin: { ...NO_FITTING },
        fixedShelfJoin: { ...NO_FITTING },
        backJoin: { ...NO_FITTING }
      },
      workshopSettings: { ...WORKSHOP_165_SNAPSHOT }
    },
    {
      id: QARNAWI_METHOD_ID,
      name: "\u0645\u062D\u0645\u062F \u0627\u0644\u0642\u0631\u0646\u0627\u0648\u064A",
      description: "Top & bottom full width overpass (W \xD7 D-5), sides inside (H-33 \xD7 D-5), 5mm back-only depth deduction, Universal slides first.",
      builtin: false,
      structure: {
        topPriority: "overpass",
        bottomPriority: "overpass",
        backMode: "applied",
        carcassDepthMode: "deduct-back-only",
        backGrooveDepthMm: 8,
        backRearClearanceMm: 12,
        plinthMode: "separate-box",
        dividerOppositeSideL: true,
        dividerCenterY: true,
        shortDividerThresholdMm: 330
      },
      edgeRules: "carcassFrontOnly",
      edgeThicknessMm: 1,
      defaultDrawerProfileId: UNIVERSAL_DRAWER_PROFILE_ID,
      fittings: {
        topSide: { ...NO_FITTING },
        bottomSide: { ...NO_FITTING },
        divisionJoin: { ...NO_FITTING },
        fixedShelfJoin: { ...NO_FITTING },
        backJoin: { ...NO_FITTING }
      },
      workshopSettings: { ...QARNAWI_WORKSHOP_SNAPSHOT }
    },
    {
      id: "method-euro-minifix",
      name: "Euro Cam-Lock (Minifix + Dowel)",
      description: "Sides overpass top & bottom, 8mm grooved recessed back, \xD815 Minifix cam pockets + \xD88 dowels, levelling legs.",
      builtin: true,
      structure: {
        topPriority: "underpass",
        bottomPriority: "underpass",
        backMode: "grooved",
        carcassDepthMode: "deduct-front-and-back",
        backGrooveDepthMm: 8,
        backRearClearanceMm: 12,
        plinthMode: "legs"
      },
      edgeRules: "visibleSidesAndFront",
      edgeThicknessMm: 1,
      defaultDrawerProfileId: UNIVERSAL_DRAWER_PROFILE_ID,
      fittings: {
        topSide: { type: "minifix", edgeInsetMm: 37, countRule: "auto" },
        bottomSide: { type: "minifix", edgeInsetMm: 37, countRule: "auto" },
        divisionJoin: { type: "dowel", edgeInsetMm: 37, countRule: "2" },
        fixedShelfJoin: { type: "minifix", edgeInsetMm: 37, countRule: "2" },
        backJoin: { ...NO_FITTING }
      }
    },
    {
      id: "method-grooved-kitchen",
      name: "Heavy Overpass Kitchen",
      description: "Top & bottom overpass sides for load bearing, grooved 9mm back, Confirmat 7\xD750 joints, 2mm PVC edges.",
      builtin: true,
      structure: {
        topPriority: "overpass",
        bottomPriority: "overpass",
        backMode: "grooved",
        carcassDepthMode: "deduct-front-and-back",
        backGrooveDepthMm: 9,
        backRearClearanceMm: 14,
        plinthMode: "separate-box"
      },
      edgeRules: "allSides",
      edgeThicknessMm: 2,
      defaultDrawerProfileId: UNIVERSAL_DRAWER_PROFILE_ID,
      fittings: {
        topSide: { type: "confirmat", edgeInsetMm: 37, countRule: "auto" },
        bottomSide: { type: "confirmat", edgeInsetMm: 37, countRule: "auto" },
        divisionJoin: { type: "dowel", edgeInsetMm: 37, countRule: "2" },
        fixedShelfJoin: { type: "cabineo", edgeInsetMm: 37, countRule: "2" },
        backJoin: { ...NO_FITTING }
      }
    },
    {
      id: "method-confirmat-nail",
      name: "Confirmat + Integrated Plinth Sides",
      description: "Top overpasses sides, applied rear back, notched integrated kick sides, Confirmat screw pilots.",
      builtin: true,
      structure: {
        topPriority: "overpass",
        bottomPriority: "underpass",
        backMode: "applied",
        carcassDepthMode: "deduct-front-and-back",
        backGrooveDepthMm: 8,
        backRearClearanceMm: 10,
        plinthMode: "integrated-sides"
      },
      edgeRules: "carcassFrontOnly",
      edgeThicknessMm: 0.4,
      defaultDrawerProfileId: UNIVERSAL_DRAWER_PROFILE_ID,
      fittings: {
        topSide: { type: "confirmat", edgeInsetMm: 37, countRule: "auto" },
        bottomSide: { type: "confirmat", edgeInsetMm: 37, countRule: "auto" },
        divisionJoin: { type: "confirmat", edgeInsetMm: 37, countRule: "2" },
        fixedShelfJoin: { type: "dowel", edgeInsetMm: 37, countRule: "2" },
        backJoin: { ...NO_FITTING }
      }
    }
  ];
}

// src/lib/defaults.ts
var DEFAULT_LABEL_FIELDS = {
  sheetNo: true,
  partNo: true,
  projectName: false,
  cabinetName: true,
  partName: true,
  rotation: true,
  qrCode: true,
  dimensions: true,
  cutSize: true,
  material: true,
  boardXY: true,
  grain: true,
  holeCount: true,
  frontTag: true,
  bandingText: true,
  bandingDiagram: true,
  bandingArrows: true,
  sheetMap: true,
  sheetMapMargins: true,
  sheetMapSheetNumber: true,
  customHeader: false,
  customName: false,
  customFooter: false
};
var DEFAULT_LABEL_TEMPLATE = {
  widthMm: 80,
  heightMm: 50,
  gapMm: 2,
  paddingMm: 2.5,
  borderRadiusMm: 2,
  fontScale: 1,
  qrScale: 1,
  bandingScale: 1,
  sheetMapScale: 1.35,
  sideColumnPercent: 40,
  showBorder: true,
  language: "en",
  customHeader: "",
  customName: "",
  customFooter: "",
  fields: { ...DEFAULT_LABEL_FIELDS }
};
var DEFAULT_DXF_LABEL_OPTIONS = {
  enabled: true,
  cabName: true,
  partName: true,
  dimensions: true,
  material: true,
  banding: true,
  grain: true,
  partIndex: true,
  fontScale: 1
};
var DEFAULT_PLY_ID = "ply-default";
var UNIVERSAL_PROFILE_ID = "universal-standard";
var BLUM_PROFILE_ID = "blum-tandem";
var DOMICILE_PROFILE_ID = "domicile-standard";
var DEFAULT_DRAWER_PROFILE_ID = UNIVERSAL_PROFILE_ID;
var DEFAULT_MACHINE_PROFILE_ID = "generic-router-estimate";
var PLY_OAK_DEFAULT = "#c29b6c";
var defaultPlyMaterials = () => [
  { id: DEFAULT_PLY_ID, name: "Plywood", color: PLY_OAK_DEFAULT, opacity: 1, solid: false }
];
function plyMaterialsOf(S) {
  return Array.isArray(S.plyMaterials) && S.plyMaterials.length ? S.plyMaterials : defaultPlyMaterials();
}
function defaultPlyId(S) {
  return plyMaterialById(S, S.defaultPlyId).id;
}
function plyMaterialById(S, id) {
  const lib = plyMaterialsOf(S);
  if (id) {
    const hit = lib.find((m) => m.id === id);
    if (hit) return hit;
  }
  const def = lib.find((m) => m.id === S.defaultPlyId);
  return def ?? lib[0];
}
var AVAILABLE_DRAWER_DEPTHS = [25, 30, 35, 40, 45, 50];
var DEFAULT_SLIDE_HOLE_PATTERNS = {
  "25": [39, 71, 167, 231],
  "30": [39, 71, 167, 231],
  "35": [39, 71, 167, 231],
  "40": [39, 71, 167, 263],
  "45": [39, 71, 167, 263],
  "50": [39, 71, 263, 341],
  // kitchen-mode drawers use a dedicated industry pattern (always 50cm slide)
  kitchen: [38, 61, 261.5, 294.5]
};
var DEFAULT_SETTINGS = {
  bodyThk: 16.5,
  mdfThk: 19,
  backThk: 5,
  glassThk: 19,
  // glass / aluminum door front thickness (deducted from carcass depth)
  drawerThk: 16.5,
  drawerBottomThk: 5,
  bitDiameter: 4,
  holeDiameter: 4.9,
  slideHoleDiameter: 4.9,
  railHoleDiameter: 4,
  shelfGapMin: 300,
  shelfGapMax: 350,
  shelfGapTarget: 325,
  shelfIncrease: 0.5,
  shelfFrontSetback: 5,
  shelfHoleCenter: 39,
  shelfHoleSpacing: 32,
  shelfHolesPerSide: 3,
  kickHeight: 115,
  kickDepth: 50,
  doorGap: 3,
  dividerDeduct: 33,
  grooveWidth: 5.7,
  grooveFromBottom: 12,
  grooveShorter: 20,
  slotWidth: 18,
  slotFromFront: 80,
  sheetW: 1220,
  // default: 1220 on X, 2440 on Y
  sheetH: 2440,
  mdfSheet: "auto",
  bandMarkers: true,
  railSuitsH: 1100,
  railDressesH: 1750,
  railDouble1: 1e3,
  railDouble2: 2e3,
  railShelfGap: 60,
  railShelfMinGap: 250,
  /* ---- hinge boring (universal 35mm hinge — cups bored in the DOOR) ---- */
  hingeCupDiameter: 35,
  // universal hinge — 35mm cup bored in the DOOR (never the side panels)
  hingeCupDepth: 12.5,
  // standard cup depth
  hingeCupEdge: 21.5,
  // cup CENTER distance from the hinge-side door edge
  mdfFinish: "white",
  // MDF doors/covers default to white (no edge banding)
  glassColor: "#bcd8e8",
  glassOpacity: 0.32,
  frameColor: "#c9ccd4",
  sheetMargin: 4.01,
  partClearance: 4.01,
  maxSheets: 50,
  timeBudget: 8,
  sheetFullThreshold: 0.9,
  grainLock: false,
  nestFrom: "bottom left",
  nestDirection: "X",
  minOffcut: 300,
  colorPlywood: PLY_OAK_DEFAULT,
  colorMdf: "#d6cfc3",
  colorBack: "#9a8268",
  colorKick: "#b28a5d",
  // warm oak toe kick matches interior
  colorEdge: "#0284c7",
  opacityPlywood: 1,
  opacityMdf: 1,
  opacityBack: 1,
  opacityKick: 1,
  hiddenFrontDeduct: 57,
  hiddenFrontInset: 30,
  kickInNesting: true,
  kickFitExistingSheets: true,
  spareKickFillEnabled: true,
  qarnawiSpareKick115Fill: true,
  clampHoles: true,
  plyMaterials: defaultPlyMaterials(),
  defaultPlyId: DEFAULT_PLY_ID,
  // drawer drilling & box (formerly hardcoded)
  slideHolePatterns: DEFAULT_SLIDE_HOLE_PATTERNS,
  drawerHoleYStart: 60,
  drawerHoleYStep: 55,
  // kitchen drawers use their own hole-height rule (industry pattern)
  kitchenHoleYStart: 75,
  kitchenHoleLastOffset: 55,
  drawerBoxFrontDeduct: 33,
  drawerBoxBackDeduct: 49,
  drawerBoxHiddenExtra: 50,
  drawerBoxDepthFix: 7,
  drawerSideHeightDeduct: 50,
  drawerFrontBackHeightDeduct: 25,
  drawerSideMinHeight: 60,
  drawerFrontBackMinHeight: 40,
  drawerBoxMinWidth: 100,
  drawerBoxMinDepth: 50,
  drawerGrooveMinLength: 20,
  drawerBottomWidthExtra: 18,
  drawerCornerHoleOffset: 7,
  drawerCornerHoleDiameter: 6,
  kitchenDrawerBottomWidthDeduct: 108,
  kitchenDrawerBackWidthDeduct: 120,
  kitchenDrawerHiddenExtra: 50,
  kitchenDrawerBottomDepthDeduct: 5,
  kitchenDrawerMinWidth: 120,
  kitchenDrawerMinDepth: 60,
  kitchenDrawerBottomThicknessRatio: 0.8,
  kitchenDrawerBoxThk: 16.5,
  kitchenDrawerBottomYOffset: 34,
  kitchenDrawerBackMaxHeight: 120,
  kitchenDrawerBackYOffset: 80,
  kitchenDrawerBackInset: 10,
  kitchenDrawerBackHeightThreshold: 200,
  kitchenDrawerBackHeightShort: 68,
  kitchenDrawerBackHeightTall: 183,
  // drawer slide HARDWARE profiles — DOMICILE ships built in (unverified/local)
  drawerProfiles: defaultDrawerProfiles(),
  defaultDrawerProfileId: DEFAULT_DRAWER_PROFILE_ID,
  // BOM waste / loss allowance — every net BOM qty gets an "order" qty on top
  bomWastePct: 10,
  machineProfiles: [
    createIzzat12ToolPreset(),
    createQarnawi20ToolPreset(),
    createSyntecAtcProfile(DEFAULT_MACHINE_PROFILE_ID),
    createSyntecE60VerifiedPreset(),
    createSyntecE60AtcPreset(),
    createAtcWithDrillUnitPreset()
  ],
  activeMachineProfileId: IZZAT_MACHINE_PROFILE_ID,
  cncSimulation: {
    safeZ: 70,
    origin: "bottom-left",
    materialZZero: "bottom",
    grooveDepth: 10,
    tabCount: 4,
    tabWidth: 12,
    tabThickness: 2,
    playbackSpeed: 1,
    showToolEnvelope: true,
    showTabMarkers: false,
    controller: "syntec-atc",
    emitMetricG21: true,
    workOffset: "G54",
    rampEnabled: true,
    rampLengthMm: 24,
    holdDownMode: "none",
    holdDownMigratedV2: true,
    onionSkinMm: 0.3,
    useCannedDrill: false,
    vacuumControl: false,
    parkMode: "safe-z",
    optimizeRapids: true,
    viewMode: "2d",
    machineHomeX: 0,
    machineHomeY: 3050,
    machineParkZ: 120,
    exactStopG61: false,
    exactStopMigratedV1: true,
    cutBitMode: "auto-from-gap",
    tooling4635MigratedV1: true
  },
  toolpathValidationRecords: [],
  manufacturingMethods: defaultManufacturingMethods(),
  activeMethodId: DEFAULT_METHOD_ID,
  materialSheets: {
    plywood: { w: 1220, h: 2440 },
    back: { w: 1220, h: 2440 },
    mdf: { w: 1220, h: 2440 }
  },
  offcutLibrary: [],
  useSavedOffcuts: false,
  dxfLabelOptions: { ...DEFAULT_DXF_LABEL_OPTIONS },
  labelTemplate: { ...DEFAULT_LABEL_TEMPLATE, fields: { ...DEFAULT_LABEL_FIELDS } }
};
var DRAWER_HOLE_PATTERNS = {
  25: [39, 71, 167, 231],
  30: [39, 71, 167, 231],
  35: [39, 71, 167, 231],
  40: [39, 71, 167, 263],
  45: [39, 71, 167, 263],
  50: [39, 71, 263, 341]
};
function getDrawerHolePattern(slideDepthCm) {
  const d = Math.round(slideDepthCm);
  if (DRAWER_HOLE_PATTERNS[d]) return DRAWER_HOLE_PATTERNS[d];
  const lower = [...AVAILABLE_DRAWER_DEPTHS].reverse().find((x) => x <= d);
  return DRAWER_HOLE_PATTERNS[lower ?? AVAILABLE_DRAWER_DEPTHS[0]];
}
function universalProfile() {
  return {
    id: UNIVERSAL_PROFILE_ID,
    brand: "Universal",
    model: "Universal Standard (By-Hand / Settings)",
    lengthsCm: [...AVAILABLE_DRAWER_DEPTHS],
    holePatterns: Object.fromEntries(
      AVAILABLE_DRAWER_DEPTHS.map((d) => [String(d), [...DEFAULT_SLIDE_HOLE_PATTERNS[String(d)] ?? getDrawerHolePattern(d)]])
    ),
    verified: false,
    notes: "Universal default baseline \u2014 tracks your active Settings \u2192 Drilling & Drawer construction rules and preserves manual per-drawer overrides."
  };
}
function blumProfile() {
  const blumPatterns = {
    "25": [37, 69, 165, 229],
    "30": [37, 69, 165, 229],
    "35": [37, 69, 165, 261],
    "40": [37, 69, 165, 293],
    "45": [37, 69, 261, 357],
    "50": [37, 69, 261, 389]
  };
  return {
    id: BLUM_PROFILE_ID,
    brand: "Blum",
    model: "TANDEM / MOVENTO Concealed Slide",
    lengthsCm: [...AVAILABLE_DRAWER_DEPTHS],
    holePatterns: blumPatterns,
    verified: false,
    notes: "Blum concealed runner starting pattern (37mm System-32 front setback). Verify hole positions and box deductions against your specific Blum series before CNC production."
  };
}
function domicileProfile() {
  return {
    id: DOMICILE_PROFILE_ID,
    brand: "DOMICILE",
    model: "DOMICILE Local Ball-Bearing",
    lengthsCm: [...AVAILABLE_DRAWER_DEPTHS],
    holePatterns: Object.fromEntries(
      AVAILABLE_DRAWER_DEPTHS.map((d) => [String(d), [...DEFAULT_SLIDE_HOLE_PATTERNS[String(d)] ?? getDrawerHolePattern(d)]])
    ),
    verified: false,
    notes: "Local brand baseline \u2014 numbers come from the project per-depth table, NOT a manufacturer drawing. Measure the slide you actually buy, correct the patterns, then tick Verified and record the source."
  };
}
function defaultDrawerProfiles() {
  return [universalProfile(), blumProfile(), domicileProfile()];
}

// src/lib/polygonNest.ts
var EPS = 1e-4;
function effectiveRotDeg(pp) {
  if (pp.rotDeg === 0 || pp.rotDeg === 90 || pp.rotDeg === 180 || pp.rotDeg === 270) {
    return pp.rotDeg;
  }
  return pp.rotated ? 90 : 0;
}
function rotPointDeg(x, y, w, h, rotDeg) {
  if (rotDeg === 90) return [y, w - x];
  if (rotDeg === 180) return [w - x, h - y];
  if (rotDeg === 270) return [h - y, x];
  return [x, y];
}
function rotatedDims(w, h, rotDeg) {
  return rotDeg === 90 || rotDeg === 270 ? { w: h, h: w } : { w, h };
}
function isPolygonPart(part) {
  return part.shape === "poly" && Array.isArray(part.outline) && part.outline.length >= 3;
}
function isNonRectPolygonPart(part) {
  if (!isPolygonPart(part)) return false;
  const pts = cleanPolygon(part.outline);
  if (pts.length < 3) return false;
  const b = polyBounds(pts);
  const bw = b.maxX - b.minX;
  const bh = b.maxY - b.minY;
  if (bw <= EPS || bh <= EPS) return false;
  const area = polygonArea(pts);
  if (area <= 1e-4) return false;
  if (area < bw * bh * 0.999) return true;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    if (x1 > b.minX + 0.2 && x1 < b.maxX - 0.2 && y1 > b.minY + 0.2 && y1 < b.maxY - 0.2) {
      return true;
    }
    if (Math.abs(x2 - x1) > 0.2 && Math.abs(y2 - y1) > 0.2) {
      return true;
    }
  }
  return false;
}
function cleanPolygon(pts) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 1e-6) {
      out.push([p[0], p[1]]);
    }
  }
  if (out.length >= 2) {
    const first = out[0];
    const last = out[out.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= 1e-6) out.pop();
  }
  return out;
}
function polygonSignedArea(pts) {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    sum += x1 * y2 - x2 * y1;
  }
  return sum / 2;
}
function polygonArea(pts) {
  return Math.abs(polygonSignedArea(pts));
}
function partBaseOutline(part) {
  if (isPolygonPart(part)) {
    const cleaned = cleanPolygon(part.outline);
    if (cleaned.length >= 3 && polygonArea(cleaned) > 1e-4) return cleaned;
  }
  return [
    [0, 0],
    [part.w, 0],
    [part.w, part.h],
    [0, part.h]
  ];
}
function partRealArea(part) {
  if (isPolygonPart(part)) {
    const a = polygonArea(partBaseOutline(part));
    if (a > 1e-4) return a;
  }
  return Math.max(0, part.w * part.h);
}
function partRotatedOutline(part, rotDeg) {
  const base = partBaseOutline(part);
  return base.map(([x, y]) => rotPointDeg(x, y, part.w, part.h, rotDeg));
}
function placedPolyPoints(pp) {
  const rotDeg = effectiveRotDeg(pp);
  const local = partRotatedOutline(pp.part, rotDeg);
  return local.map(([lx, ly]) => [pp.x + lx, pp.y + ly]);
}
function polyBounds(pts) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}
function realSheetBounds(sheet) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < sheet.placed.length; i++) {
    const pp = sheet.placed[i];
    const b = isPolygonPart(pp.part) ? polyBounds(placedPolyPoints(pp)) : { minX: pp.x, minY: pp.y, maxX: pp.x + pp.w, maxY: pp.y + pp.h };
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }
  return { minX, minY, maxX, maxY };
}
function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersects = yi > py !== yj > py && px < (xj - xi) * (py - yi) / (yj - yi + 1e-18) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}
function pointToSegmentDistSq(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 1e-12) {
    const dx2 = px - ax;
    const dy2 = py - ay;
    return dx2 * dx2 + dy2 * dy2;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  const cx = ax + t * vx;
  const cy = ay + t * vy;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}
function orient2d(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}
function onSegment(a, b, p) {
  return p[0] >= Math.min(a[0], b[0]) - 1e-7 && p[0] <= Math.max(a[0], b[0]) + 1e-7 && p[1] >= Math.min(a[1], b[1]) - 1e-7 && p[1] <= Math.max(a[1], b[1]) + 1e-7;
}
function segmentsIntersect(a1, a2, b1, b2) {
  const o1 = orient2d(a1, a2, b1);
  const o2 = orient2d(a1, a2, b2);
  const o3 = orient2d(b1, b2, a1);
  const o4 = orient2d(b1, b2, a2);
  if ((o1 > 1e-7 && o2 < -1e-7 || o1 < -1e-7 && o2 > 1e-7) && (o3 > 1e-7 && o4 < -1e-7 || o3 < -1e-7 && o4 > 1e-7)) {
    return true;
  }
  if (Math.abs(o1) <= 1e-7 && onSegment(a1, a2, b1)) return true;
  if (Math.abs(o2) <= 1e-7 && onSegment(a1, a2, b2)) return true;
  if (Math.abs(o3) <= 1e-7 && onSegment(b1, b2, a1)) return true;
  if (Math.abs(o4) <= 1e-7 && onSegment(b1, b2, a2)) return true;
  return false;
}
function polygonsMinDistance(a, b) {
  const na = a.length;
  const nb = b.length;
  if (na < 3 || nb < 3) return Infinity;
  for (let i = 0; i < na; i++) {
    const a1 = a[i];
    const a2 = a[(i + 1) % na];
    for (let j = 0; j < nb; j++) {
      if (segmentsIntersect(a1, a2, b[j], b[(j + 1) % nb])) return 0;
    }
  }
  if (pointInPolygon(a[0][0], a[0][1], b) || pointInPolygon(b[0][0], b[0][1], a)) {
    return 0;
  }
  let minSq = Infinity;
  for (let i = 0; i < na; i++) {
    const p = a[i];
    for (let j = 0; j < nb; j++) {
      const b1 = b[j];
      const b2 = b[(j + 1) % nb];
      const dSq = pointToSegmentDistSq(p[0], p[1], b1[0], b1[1], b2[0], b2[1]);
      if (dSq < minSq) minSq = dSq;
    }
  }
  for (let j = 0; j < nb; j++) {
    const p = b[j];
    for (let i = 0; i < na; i++) {
      const a1 = a[i];
      const a2 = a[(i + 1) % na];
      const dSq = pointToSegmentDistSq(p[0], p[1], a1[0], a1[1], a2[0], a2[1]);
      if (dSq < minSq) minSq = dSq;
    }
  }
  return Math.sqrt(minSq);
}
function polygonCentroid(pts) {
  if (!pts.length) return [0, 0];
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < pts.length; i++) {
    sx += pts[i][0];
    sy += pts[i][1];
  }
  return [sx / pts.length, sy / pts.length];
}
function polygonsClear(a, b, minGap, boundsA, boundsB, tol = 0.01) {
  const req = Math.max(0, minGap - tol);
  const ba = boundsA ?? polyBounds(a);
  const bb = boundsB ?? polyBounds(b);
  if (ba.maxX + req <= bb.minX || bb.maxX + req <= ba.minX || ba.maxY + req <= bb.minY || bb.maxY + req <= ba.minY) {
    return true;
  }
  const na = a.length;
  const nb = b.length;
  if (na < 3 || nb < 3) return true;
  for (let i = 0; i < na; i++) {
    const a1 = a[i];
    const a2 = a[(i + 1) % na];
    for (let j = 0; j < nb; j++) {
      if (segmentsIntersect(a1, a2, b[j], b[(j + 1) % nb])) return false;
    }
  }
  for (let i = 0; i < na; i++) {
    if (pointInPolygon(a[i][0], a[i][1], b)) return false;
  }
  for (let j = 0; j < nb; j++) {
    if (pointInPolygon(b[j][0], b[j][1], a)) return false;
  }
  const ca = polygonCentroid(a);
  if (pointInPolygon(ca[0], ca[1], b)) return false;
  const cb = polygonCentroid(b);
  if (pointInPolygon(cb[0], cb[1], a)) return false;
  if (req <= EPS) return true;
  const reqSq = req * req;
  for (let i = 0; i < na; i++) {
    const [px, py] = a[i];
    for (let j = 0; j < nb; j++) {
      const b1 = b[j];
      const b2 = b[(j + 1) % nb];
      if (pointToSegmentDistSq(px, py, b1[0], b1[1], b2[0], b2[1]) < reqSq) return false;
    }
  }
  for (let j = 0; j < nb; j++) {
    const [px, py] = b[j];
    for (let i = 0; i < na; i++) {
      const a1 = a[i];
      const a2 = a[(i + 1) % na];
      if (pointToSegmentDistSq(px, py, a1[0], a1[1], a2[0], a2[1]) < reqSq) return false;
    }
  }
  return true;
}
function verifySheetsPolygonClear(sheets, minX, minY, maxX, maxY, clr, tol = 0.02) {
  for (let si = 0; si < sheets.length; si++) {
    const placed = sheets[si].placed;
    const cache = placed.map((pp) => buildCacheEntry(pp));
    for (let i = 0; i < cache.length; i++) {
      const ci = cache[i];
      if (ci.bounds.minX < minX - tol || ci.bounds.minY < minY - tol || ci.bounds.maxX > maxX + tol || ci.bounds.maxY > maxY + tol) {
        return false;
      }
      for (let j = i + 1; j < cache.length; j++) {
        const cj = cache[j];
        if (!polygonsClear(ci.poly, cj.poly, Math.max(0, clr), ci.bounds, cj.bounds, tol)) {
          return false;
        }
      }
    }
  }
  return true;
}
function buildCacheEntry(placed) {
  const poly = placedPolyPoints(placed);
  return {
    placed,
    poly,
    bounds: polyBounds(poly),
    isPoly: isNonRectPolygonPart(placed.part)
  };
}
function candidateClearAt(localPoly, localW, localH, candIsPoly, x, y, minX, minY, maxX, maxY, clr, existing, tol = 0.01) {
  if (x < minX - EPS || y < minY - EPS || x + localW > maxX + EPS || y + localH > maxY + EPS) {
    return false;
  }
  const candBounds = { minX: x, minY: y, maxX: x + localW, maxY: y + localH };
  const req = Math.max(0, clr - tol);
  let candPoly = null;
  for (let i = 0; i < existing.length; i++) {
    const ex = existing[i];
    const eb = ex.bounds;
    if (candBounds.maxX + req <= eb.minX || eb.maxX + req <= candBounds.minX || candBounds.maxY + req <= eb.minY || eb.maxY + req <= candBounds.minY) {
      continue;
    }
    if (!candIsPoly && !ex.isPoly) {
      return false;
    }
    if (!candPoly) {
      candPoly = localPoly.map(([lx, ly]) => [x + lx, y + ly]);
    }
    if (!polygonsClear(candPoly, ex.poly, clr, candBounds, eb, tol)) {
      return false;
    }
  }
  return true;
}
function slideToFlush(localPoly, localW, localH, candIsPoly, startX, startY, minX, minY, maxX, maxY, clr, existing) {
  let x = startX;
  let y = startY;
  const maxSpan = Math.max(maxX - minX, maxY - minY);
  const dirs = [
    [-1, -1],
    [-1, 0],
    [0, -1],
    [-0.5, -1],
    [-1, -0.5]
  ];
  for (let pass = 0; pass < 2; pass++) {
    for (const [dx, dy] of dirs) {
      const len = Math.hypot(dx, dy);
      const ux = dx / len;
      const uy = dy / len;
      let lo = 0;
      let hi = Math.min(
        maxSpan,
        ux < -1e-6 ? Math.max(0, (x - minX) / -ux) : Infinity,
        uy < -1e-6 ? Math.max(0, (y - minY) / -uy) : Infinity
      );
      if (!Number.isFinite(hi) || hi <= 0.1) continue;
      let step = Math.min(hi, 1);
      let lastOk = 0;
      while (step <= hi + 1e-4) {
        const d = Math.min(hi, step);
        if (candidateClearAt(localPoly, localW, localH, candIsPoly, x + ux * d, y + uy * d, minX, minY, maxX, maxY, clr, existing, 5e-3)) {
          lastOk = d;
          if (d >= hi - 1e-4) {
            lo = hi;
            hi = hi;
            break;
          }
          step *= 2;
        } else {
          lo = lastOk;
          hi = d;
          break;
        }
      }
      if (hi - lo > 0.05) {
        for (let iter = 0; iter < 10; iter++) {
          const mid = (lo + hi) / 2;
          if (candidateClearAt(localPoly, localW, localH, candIsPoly, x + ux * mid, y + uy * mid, minX, minY, maxX, maxY, clr, existing, 5e-3)) {
            lo = mid;
          } else {
            hi = mid;
          }
        }
      }
      if (lo > 0.05) {
        x += ux * lo;
        y += uy * lo;
      }
    }
  }
  return [x, y];
}
function allowedRotationsForPart(part, canRotate) {
  if (!canRotate) return [0];
  if (isNonRectPolygonPart(part)) return [0, 90, 180, 270];
  return part.w === part.h ? [0] : [0, 90];
}
function extractDiagonalEdges(poly) {
  const n = poly.length;
  if (n < 3) return [];
  const sa = polygonSignedArea(poly);
  const sign = sa >= 0 ? 1 : -1;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % n];
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const len = Math.hypot(dx, dy);
    if (len < 20 || Math.abs(dx) <= 2 || Math.abs(dy) <= 2) continue;
    const ux = dx / len;
    const uy = dy / len;
    out.push({
      p1,
      p2,
      dx,
      dy,
      len,
      ux,
      uy,
      nx: uy * sign,
      ny: -ux * sign
    });
  }
  return out;
}
function findBestPolyPlacement(part, canRotate, existing, minX, minY, maxX, maxY, clr, curMaxX, curMaxY) {
  const rots = allowedRotationsForPart(part, canRotate);
  const candIsPoly = isNonRectPolygonPart(part);
  let best = null;
  const maxPolyAnchors = 160;
  const maxRectAnchors = 90;
  const maxPairedAnchors = 80;
  for (const rotDeg of rots) {
    const rawLocal = partRotatedOutline(part, rotDeg);
    const localBounds = polyBounds(rawLocal);
    const localW = localBounds.maxX - localBounds.minX;
    const localH = localBounds.maxY - localHZeroFix(localBounds.minY);
    if (localW > maxX - minX + EPS || localH > maxY - minY + EPS) continue;
    const shiftX = -localBounds.minX;
    const shiftY = -localBounds.minY;
    const localPoly = rawLocal.map(([lx, ly]) => [lx + shiftX, ly + shiftY]);
    const validMaxX = maxX - localW;
    const validMaxY = maxY - localH;
    const pairedAnchors = [];
    const polyAnchors = [];
    const rectAnchors = [];
    const candDiagEdges = candIsPoly ? extractDiagonalEdges(localPoly) : [];
    const seen = /* @__PURE__ */ new Set();
    const pushTo = (target, ax, ay) => {
      if (!Number.isFinite(ax) || !Number.isFinite(ay)) return;
      const cx = Math.max(minX, Math.min(validMaxX, ax));
      const cy = Math.max(minY, Math.min(validMaxY, ay));
      const key = `${Math.round(cx * 2)},${Math.round(cy * 2)}`;
      if (seen.has(key)) return;
      seen.add(key);
      target.push([cx, cy]);
    };
    const pushAnchor = (ax, ay) => pushTo(rectAnchors, ax, ay);
    const pushPolyAnchor = (ax, ay) => pushTo(polyAnchors, ax, ay);
    const pushPairedAnchor = (ax, ay) => pushTo(pairedAnchors, ax, ay);
    pushAnchor(minX, minY);
    pushAnchor(validMaxX, minY);
    pushAnchor(minX, validMaxY);
    const largeSheet = existing.length > 35;
    for (let ei = 0; ei < existing.length; ei++) {
      const ex = existing[ei];
      const eb = ex.bounds;
      pushAnchor(eb.maxX + clr, eb.minY);
      pushAnchor(eb.maxX + clr, minY);
      pushAnchor(eb.minX, eb.maxY + clr);
      pushAnchor(minX, eb.maxY + clr);
      pushAnchor(eb.minX - localW - clr, eb.minY);
      pushAnchor(eb.minX, eb.minY - localH - clr);
      pushAnchor(eb.maxX - localW, eb.maxY + clr);
      pushAnchor(eb.maxX + clr, eb.maxY - localH);
      if (ex.isPoly || candIsPoly && !largeSheet) {
        const ep = ex.poly;
        if (ex.isPoly) {
          for (let vi = 0; vi < ep.length; vi++) {
            const [vx, vy] = ep[vi];
            pushPolyAnchor(vx + clr, vy + clr);
            pushPolyAnchor(vx + clr, vy - localH - clr);
            pushPolyAnchor(vx - localW - clr, vy + clr);
            pushPolyAnchor(vx - localW - clr, vy - localH - clr);
            pushPolyAnchor(vx + clr, vy);
            pushPolyAnchor(vx, vy + clr);
            pushPolyAnchor(vx - localW - clr, vy);
            pushPolyAnchor(vx, vy - localH - clr);
          }
          const tSteps = largeSheet ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1];
          for (let si = 0; si < ep.length; si++) {
            const [x1, y1] = ep[si];
            const [x2, y2] = ep[(si + 1) % ep.length];
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = Math.hypot(dx, dy);
            if (len < 1) continue;
            const nx = dy / len;
            const ny = -dx / len;
            for (const sign of [1, -1]) {
              const ox = nx * clr * sign;
              const oy = ny * clr * sign;
              for (const t of tSteps) {
                const px = x1 + dx * t + ox;
                const py = y1 + dy * t + oy;
                pushPolyAnchor(px, py);
                pushPolyAnchor(px - localW, py);
                pushPolyAnchor(px, py - localH);
                pushPolyAnchor(px - localW, py - localH);
              }
            }
          }
          const stepX = Math.max(24, Math.min(largeSheet ? 100 : 80, localW * 0.45));
          const stepY = Math.max(24, Math.min(largeSheet ? 100 : 80, localH * 0.45));
          if (eb.maxX - eb.minX > localW * 0.25 && eb.maxY - eb.minY > localH * 0.25) {
            for (let gx = eb.minX; gx <= eb.maxX - localW + stepX * 0.2; gx += stepX) {
              for (let gy = eb.minY; gy <= eb.maxY - localH + stepY * 0.2; gy += stepY) {
                pushPolyAnchor(gx, gy);
              }
            }
          }
        }
        if (candIsPoly && (ex.isPoly || !largeSheet)) {
          if (ex.isPoly && candDiagEdges.length > 0) {
            const exDiagEdges = extractDiagonalEdges(ex.poly);
            for (const ec of candDiagEdges) {
              for (const ee of exDiagEdges) {
                const cross = Math.abs(ec.ux * ee.uy - ec.uy * ee.ux);
                const normalDot = ec.nx * ee.nx + ec.ny * ee.ny;
                if (cross > 0.08 || normalDot > -0.92) continue;
                const cMidX = (ec.p1[0] + ec.p2[0]) / 2;
                const cMidY = (ec.p1[1] + ec.p2[1]) / 2;
                const eMidX = (ee.p1[0] + ee.p2[0]) / 2;
                const eMidY = (ee.p1[1] + ee.p2[1]) / 2;
                const gapOffsetX = ee.nx * (clr + 0.05);
                const gapOffsetY = ee.ny * (clr + 0.05);
                pushPairedAnchor(eMidX + gapOffsetX - cMidX, eMidY + gapOffsetY - cMidY);
                pushPairedAnchor(ee.p1[0] + gapOffsetX - ec.p1[0], ee.p1[1] + gapOffsetY - ec.p1[1]);
                pushPairedAnchor(ee.p1[0] + gapOffsetX - ec.p2[0], ee.p1[1] + gapOffsetY - ec.p2[1]);
                pushPairedAnchor(ee.p2[0] + gapOffsetX - ec.p1[0], ee.p2[1] + gapOffsetY - ec.p1[1]);
                pushPairedAnchor(ee.p2[0] + gapOffsetX - ec.p2[0], ee.p2[1] + gapOffsetY - ec.p2[1]);
                for (const slideFrac of [-0.25, 0.25, -0.5, 0.5]) {
                  const sd = slideFrac * Math.min(ec.len, ee.len);
                  pushPairedAnchor(
                    eMidX + ee.ux * sd + gapOffsetX - cMidX,
                    eMidY + ee.uy * sd + gapOffsetY - cMidY
                  );
                }
              }
            }
          }
          for (let ci = 0; ci < localPoly.length; ci++) {
            const [cx, cy] = localPoly[ci];
            pushPolyAnchor(eb.maxX + clr - cx, eb.minY - cy);
            pushPolyAnchor(eb.minX - clr - cx, eb.minY - cy);
            pushPolyAnchor(eb.minX - cx, eb.maxY + clr - cy);
            pushPolyAnchor(eb.minX - cx, eb.minY - clr - cy);
            if (ex.isPoly) {
              for (let si = 0; si < ep.length; si++) {
                const [x1, y1] = ep[si];
                const [x2, y2] = ep[(si + 1) % ep.length];
                const dx = x2 - x1;
                const dy = y2 - y1;
                const len = Math.hypot(dx, dy);
                if (len < 1) continue;
                const isDiag = Math.abs(dx) > 1 && Math.abs(dy) > 1;
                if (!isDiag) continue;
                const nx = dy / len;
                const ny = -dx / len;
                for (const sign of [1, -1]) {
                  for (const t of [0, 0.5, 1]) {
                    const px = x1 + dx * t + nx * clr * sign;
                    const py = y1 + dy * t + ny * clr * sign;
                    pushPolyAnchor(px - cx, py - cy);
                  }
                }
              }
            }
          }
        }
      }
    }
    if (pairedAnchors.length > maxPairedAnchors) {
      pairedAnchors.sort((a, b) => a[1] + a[0] * 0.6 - (b[1] + b[0] * 0.6));
      pairedAnchors.length = maxPairedAnchors;
    }
    if (polyAnchors.length > maxPolyAnchors) {
      polyAnchors.sort((a, b) => a[1] + a[0] * 0.6 - (b[1] + b[0] * 0.6));
      polyAnchors.length = maxPolyAnchors;
    }
    if (rectAnchors.length > maxRectAnchors) {
      rectAnchors.sort((a, b) => a[1] + a[0] * 0.6 - (b[1] + b[0] * 0.6));
      rectAnchors.length = maxRectAnchors;
    }
    const anchors = [...pairedAnchors, ...polyAnchors, ...rectAnchors];
    for (let ai = 0; ai < anchors.length; ai++) {
      const [ax, ay] = anchors[ai];
      if (!candidateClearAt(localPoly, localW, localH, candIsPoly, ax, ay, minX, minY, maxX, maxY, clr, existing, 5e-3)) {
        continue;
      }
      const [sx, sy] = slideToFlush(localPoly, localW, localH, candIsPoly, ax, ay, minX, minY, maxX, maxY, clr, existing);
      const nextMaxX = Math.max(curMaxX, sx + localW);
      const nextMaxY = Math.max(curMaxY, sy + localH);
      const bboxArea = (nextMaxX - minX) * (nextMaxY - minY);
      let inVoidBonus = 0;
      let pairBonus = 0;
      for (let ei = 0; ei < existing.length; ei++) {
        const eb = existing[ei].bounds;
        const ox = Math.min(sx + localW, eb.maxX) - Math.max(sx, eb.minX);
        const oy = Math.min(sy + localH, eb.maxY) - Math.max(sy, eb.minY);
        if (ox > 1 && oy > 1) inVoidBonus += ox * oy * 0.05;
        if (candDiagEdges.length > 0 && existing[ei].isPoly) {
          const exDiag = extractDiagonalEdges(existing[ei].poly);
          for (const ec of candDiagEdges) {
            const cMidX = sx + (ec.p1[0] + ec.p2[0]) / 2;
            const cMidY = sy + (ec.p1[1] + ec.p2[1]) / 2;
            for (const ee of exDiag) {
              const cross = Math.abs(ec.ux * ee.uy - ec.uy * ee.ux);
              const nDot = ec.nx * ee.nx + ec.ny * ee.ny;
              if (cross > 0.08 || nDot > -0.92) continue;
              const d = Math.sqrt(pointToSegmentDistSq(cMidX, cMidY, ee.p1[0], ee.p1[1], ee.p2[0], ee.p2[1]));
              if (d <= clr + 10) {
                pairBonus += Math.min(ec.len, ee.len) * 140;
              }
            }
          }
        }
      }
      const score = bboxArea * 2 + (sy + localH * 0.5) * 40 + (sx + localW * 0.5) * 18 - inVoidBonus - pairBonus;
      if (!best || score < best.score) {
        const dims = rotatedDims(part.w, part.h, rotDeg);
        best = { x: sx + shiftX, y: sy + shiftY, w: dims.w, h: dims.h, rotDeg, score };
      }
    }
  }
  return best;
}
function localHZeroFix(v) {
  return v;
}
function sheetClusterBounds(entries) {
  let maxX = 0;
  let maxY = 0;
  for (const e of entries) {
    if (e.bounds.maxX > maxX) maxX = e.bounds.maxX;
    if (e.bounds.maxY > maxY) maxY = e.bounds.maxY;
  }
  return { maxX, maxY };
}
function sheetBBoxArea(sheet) {
  if (!sheet.placed.length) return 0;
  const b = realSheetBounds(sheet);
  return Math.max(0, b.maxX - b.minX) * Math.max(0, b.maxY - b.minY);
}
function compactSheetsWithPolygonInterlock(sheets, minX, minY, maxX, maxY, clr, allowRot, canRotatePart) {
  const hasAnyPoly = sheets.some((s) => s.placed.some((p) => isNonRectPolygonPart(p.part)));
  if (!hasAnyPoly || sheets.length < 2) return { sheets, changed: false };
  const cloned = sheets.map((s) => ({
    ...s,
    placed: s.placed.map((p) => ({ ...p })),
    offcuts: s.offcuts.map((o) => ({ ...o }))
  }));
  const caches = cloned.map((s) => s.placed.map((p) => buildCacheEntry(p)));
  let changed = false;
  for (let srcIdx = cloned.length - 1; srcIdx >= 1; srcIdx--) {
    const src = cloned[srcIdx];
    const srcCache = caches[srcIdx];
    const indices = src.placed.map((_, i) => i).sort((a, b) => partRealArea(src.placed[b].part) - partRealArea(src.placed[a].part));
    const moved = /* @__PURE__ */ new Set();
    for (const pi of indices) {
      const pp = src.placed[pi];
      const canRot = allowRot && canRotatePart(pp.part);
      for (let dstIdx = 0; dstIdx < srcIdx; dstIdx++) {
        const dstCache = caches[dstIdx];
        const { maxX: curMaxX, maxY: curMaxY } = sheetClusterBounds(dstCache);
        const fit = findBestPolyPlacement(pp.part, canRot, dstCache, minX, minY, maxX, maxY, clr, curMaxX, curMaxY);
        if (fit) {
          const nextPlaced = {
            ...pp,
            x: Math.round(fit.x * 100) / 100,
            y: Math.round(fit.y * 100) / 100,
            w: fit.w,
            h: fit.h,
            rotated: fit.rotDeg === 90 || fit.rotDeg === 270,
            rotDeg: fit.rotDeg
          };
          const nextEntry = buildCacheEntry(nextPlaced);
          const roundOk = nextEntry.bounds.minX >= minX - EPS && nextEntry.bounds.minY >= minY - EPS && nextEntry.bounds.maxX <= maxX + EPS && nextEntry.bounds.maxY <= maxY + EPS && dstCache.every((ex) => polygonsClear(nextEntry.poly, ex.poly, clr, nextEntry.bounds, ex.bounds, 0.02));
          if (roundOk) {
            cloned[dstIdx].placed.push(nextPlaced);
            dstCache.push(nextEntry);
            moved.add(pi);
            changed = true;
            break;
          }
        }
      }
    }
    if (moved.size > 0) {
      src.placed = src.placed.filter((_, i) => !moved.has(i));
      caches[srcIdx] = srcCache.filter((_, i) => !moved.has(i));
    }
  }
  const nonEmpty = cloned.filter((s) => s.placed.length > 0);
  if (changed) {
    nonEmpty.forEach((s, idx) => {
      s.index = idx;
      s.usedArea = s.placed.reduce((sum, p) => sum + partRealArea(p.part), 0);
    });
  }
  return { sheets: nonEmpty, changed };
}
function repackGroupWithPolygons(existingSheets, minX, minY, maxX, maxY, clr, allowRot, canRotatePart, options) {
  const allPlaced = existingSheets.flatMap((s) => s.placed);
  if (allPlaced.length === 0) return null;
  if (!allPlaced.some((p) => isNonRectPolygonPart(p.part))) return null;
  const sample = existingSheets[0];
  const strategies = [
    // Diagonal/angled polygons first (largest real area), so matching corner tops/bottoms/shelves pair front-to-front
    (a, b) => {
      const da = isNonRectPolygonPart(a.part) && extractDiagonalEdges(partBaseOutline(a.part)).length > 0 ? 1 : 0;
      const db = isNonRectPolygonPart(b.part) && extractDiagonalEdges(partBaseOutline(b.part)).length > 0 ? 1 : 0;
      return db - da || Number(isNonRectPolygonPart(b.part)) - Number(isNonRectPolygonPart(a.part)) || partRealArea(b.part) - partRealArea(a.part);
    },
    // Pure real area descending
    (a, b) => partRealArea(b.part) - partRealArea(a.part),
    // True non-rectangular polygons first (real area desc, then bbox max side desc)
    (a, b) => Number(isNonRectPolygonPart(b.part)) - Number(isNonRectPolygonPart(a.part)) || Math.max(b.part.w, b.part.h) - Math.max(a.part.w, a.part.h) || partRealArea(b.part) - partRealArea(a.part)
  ];
  const baseBBox = existingSheets.reduce((sum, s) => sum + sheetBBoxArea(s), 0);
  const maxAllowedSheets = options?.allowExtraSheetsIfInvalid ? existingSheets.length + 2 : existingSheets.length;
  const deadline = Date.now() + (options?.timeBudgetMs ?? 2500);
  let bestSheets = null;
  let bestCount = maxAllowedSheets;
  let bestBBox = baseBBox;
  for (let stratIdx = 0; stratIdx < strategies.length; stratIdx++) {
    if (stratIdx > 0 && Date.now() > deadline) break;
    const sorter = strategies[stratIdx];
    const ordered = [...allPlaced].sort(sorter);
    const openSheets = [];
    let failed = false;
    for (const orig of ordered) {
      if (stratIdx > 0 && Date.now() > deadline) {
        failed = true;
        break;
      }
      const canRot = allowRot && canRotatePart(orig.part);
      let placedOk = false;
      for (const os of openSheets) {
        const { maxX: curMaxX, maxY: curMaxY } = sheetClusterBounds(os.cache);
        const fit = findBestPolyPlacement(orig.part, canRot, os.cache, minX, minY, maxX, maxY, clr, curMaxX, curMaxY);
        if (!fit) continue;
        const pp = {
          ...orig,
          x: Math.round(fit.x * 100) / 100,
          y: Math.round(fit.y * 100) / 100,
          w: fit.w,
          h: fit.h,
          rotated: fit.rotDeg === 90 || fit.rotDeg === 270,
          rotDeg: fit.rotDeg
        };
        const entry = buildCacheEntry(pp);
        const ok = entry.bounds.minX >= minX - EPS && entry.bounds.minY >= minY - EPS && entry.bounds.maxX <= maxX + EPS && entry.bounds.maxY <= maxY + EPS && os.cache.every((ex) => polygonsClear(entry.poly, ex.poly, clr, entry.bounds, ex.bounds, 0.02));
        if (ok) {
          os.sheet.placed.push(pp);
          os.cache.push(entry);
          placedOk = true;
          break;
        }
      }
      if (!placedOk) {
        if (openSheets.length >= bestCount) {
          failed = true;
          break;
        }
        const newSheet = {
          index: openSheets.length,
          key: sample.key,
          material: sample.material,
          matId: sample.matId,
          sheetW: sample.sheetW,
          sheetH: sample.sheetH,
          thickness: sample.thickness,
          strategy: sample.strategy,
          placed: [],
          offcuts: [],
          usedArea: 0,
          util: 0
        };
        const cache = [];
        const fit = findBestPolyPlacement(orig.part, canRot, cache, minX, minY, maxX, maxY, clr, minX, minY);
        if (!fit) {
          failed = true;
          break;
        }
        const pp = {
          ...orig,
          x: Math.round(fit.x * 100) / 100,
          y: Math.round(fit.y * 100) / 100,
          w: fit.w,
          h: fit.h,
          rotated: fit.rotDeg === 90 || fit.rotDeg === 270,
          rotDeg: fit.rotDeg
        };
        const entry = buildCacheEntry(pp);
        newSheet.placed.push(pp);
        cache.push(entry);
        openSheets.push({ sheet: newSheet, cache });
      }
    }
    if (failed) continue;
    const candSheets = openSheets.map((o, idx) => {
      o.sheet.index = idx;
      o.sheet.usedArea = o.sheet.placed.reduce((sum, p) => sum + partRealArea(p.part), 0);
      return o.sheet;
    });
    const candBBox = candSheets.reduce((sum, s) => sum + sheetBBoxArea(s), 0);
    const acceptInvalidOverride = Boolean(options?.allowExtraSheetsIfInvalid && !bestSheets);
    if (acceptInvalidOverride || candSheets.length < bestCount || candSheets.length === bestCount && candBBox < bestBBox - 10) {
      bestSheets = candSheets;
      bestCount = candSheets.length;
      bestBBox = candBBox;
    }
  }
  return bestSheets;
}

// src/lib/nesting.ts
function nestingPartKey(part) {
  return [part.cabId, part.name, part.w, part.h, part.material, part.matId ?? "", part.thickness].join("|");
}
function nestingPartsSig(parts) {
  let s = "";
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (i > 0) s += "|";
    const bandCount = p.band ? (p.band.top ? 1 : 0) + (p.band.bottom ? 2 : 0) + (p.band.left ? 4 : 0) + (p.band.right ? 8 : 0) : 0;
    s += `${p.cabId}:${p.name}:${p.w}x${p.h}:${p.qty}:${p.material}:${p.matId ?? ""}:${p.thickness ?? ""}:${p.grain ? 1 : 0}:${p.noRotate ? 1 : 0}:${p.skipNest ? 1 : 0}:${bandCount}:${p.holes.length}:${p.grooves.length}:${p.drawerSlideLengthMm ?? ""}:${p.drawerSlideAxis ?? ""}:${p.drawerSlideGrooveOverhangMm ?? ""}`;
    if (p.sizeOverride) {
      s += `:ov${p.sizeOverride.w}x${p.sizeOverride.h}`;
    }
    if (p.holes.length) {
      s += ":h";
      for (const h of p.holes) s += `${Math.round(h.x * 100)},${Math.round(h.y * 100)},${Math.round(h.dia * 100)};`;
    }
    if (p.grooves.length) {
      s += ":g";
      for (const g of p.grooves) s += `${Math.round(g.x1 * 100)},${Math.round(g.y1 * 100)},${Math.round(g.x2 * 100)},${Math.round(g.y2 * 100)},${Math.round(g.width * 100)},${g.kind ?? ""};`;
    }
    if (p.shape && p.shape !== "rect") {
      s += `:sh${p.shape}`;
    }
    if (p.outline?.length) {
      s += ":ol";
      for (const [ox, oy] of p.outline) s += `${Math.round(ox * 10)},${Math.round(oy * 10)};`;
    }
    if (p.cutouts?.length) {
      s += ":c";
      for (const c of p.cutouts) s += `${c.id},${c.shape},${c.x},${c.y},${c.width ?? ""},${c.height ?? ""},${c.diameter ?? ""},${c.label ?? ""};`;
    }
  }
  return s;
}
var DRAWER_SLIDE_GROOVE_OVERHANG_MM = 2.5;
function drawerSlideGrooveGeometry(part) {
  const slideLength = part.drawerSlideLengthMm;
  if (typeof slideLength !== "number" || !Number.isFinite(slideLength) || slideLength <= 0 || !part.grooves.length) return null;
  const groove = part.grooves.find((g) => g.kind !== "slot");
  if (!groove) return null;
  const horizontal = part.drawerSlideAxis ? part.drawerSlideAxis === "x" : Math.abs(groove.x2 - groove.x1) >= Math.abs(groove.y2 - groove.y1);
  const sideLength = horizontal ? part.w : part.h;
  if (sideLength <= 0) return null;
  const overhangMm = typeof part.drawerSlideGrooveOverhangMm === "number" && Number.isFinite(part.drawerSlideGrooveOverhangMm) && part.drawerSlideGrooveOverhangMm >= 0 ? part.drawerSlideGrooveOverhangMm : DRAWER_SLIDE_GROOVE_OVERHANG_MM;
  const grooveLength = slideLength + 2 * overhangMm;
  return { horizontal, overhang: Math.max(0, (grooveLength - sideLength) / 2) };
}
function padItemsForSlideGroove(items, clr) {
  return items.map((it) => {
    const geom = drawerSlideGrooveGeometry(it.part);
    if (!geom || geom.overhang <= 0) return it;
    const extraPad = Math.max(0, Math.ceil((geom.overhang - clr + 0.05) * 10) / 10);
    if (extraPad <= 0) return it;
    return geom.horizontal ? { ...it, w: it.w + 2 * extraPad } : { ...it, h: it.h + 2 * extraPad };
  });
}
function unpadGroupSlideGrooves(g, S) {
  let touched = false;
  for (const s of g.sheets) {
    let sheetTouched = false;
    for (const pp of s.placed) {
      const trueW = pp.rotated ? pp.part.h : pp.part.w;
      const trueH = pp.rotated ? pp.part.w : pp.part.h;
      if (pp.w > trueW + 1e-4 || pp.h > trueH + 1e-4) {
        pp.x += (pp.w - trueW) / 2;
        pp.y += (pp.h - trueH) / 2;
        pp.w = trueW;
        pp.h = trueH;
        sheetTouched = true;
      }
    }
    if (sheetTouched) {
      touched = true;
      const SW = s.sheetW || S.sheetW;
      const SH = s.sheetH || S.sheetH;
      const usable = usableSheetSize(SW, SH, S);
      s.usedArea = s.placed.reduce((a, p) => a + p.w * p.h, 0);
      s.util = s.usedArea / Math.max(1, usable.width * usable.height);
    }
  }
  if (!touched) return g;
  const totalArea = g.sheets.reduce((a, s) => a + s.usedArea, 0);
  const avgUtil = g.sheets.length ? g.sheets.reduce((a, s) => a + s.util, 0) / g.sheets.length : 0;
  return { ...g, totalArea, avgUtil };
}
function nestingSettingsSig(S) {
  const mats = (S.plyMaterials ?? []).map((m) => `${m.id}:${m.name}:${m.solid ? 1 : 0}:${m.sheetW ?? ""}:${m.sheetH ?? ""}`).join(",");
  const ms = S.materialSheets;
  const offcuts = S.useSavedOffcuts === true ? (S.offcutLibrary ?? []).map((o) => `${o.id}:${o.material}:${o.matId ?? ""}:${o.thickness}:${o.w}x${o.h}`).join(",") : "";
  return [
    S.sheetW,
    S.sheetH,
    S.sheetMargin,
    S.partClearance,
    S.bitDiameter,
    S.maxSheets,
    S.timeBudget,
    S.grainLock ? 1 : 0,
    S.nestFrom,
    S.nestDirection,
    S.minOffcut,
    S.mdfSheet,
    ms?.plywood ? `${ms.plywood.w}x${ms.plywood.h}` : "",
    ms?.back ? `${ms.back.w}x${ms.back.h}` : "",
    ms?.mdf ? `${ms.mdf.w}x${ms.mdf.h}` : "",
    S.defaultPlyId,
    S.kickInNesting !== false ? 1 : 0,
    S.kickFitExistingSheets !== false ? 1 : 0,
    isSpareToeKickFillEnabled(S) ? 1 : 0,
    resolveSpareToeKickWidthMm(S),
    S.activeMethodId ?? "",
    S.ignoreNoRotate === true ? 1 : 0,
    S.useSavedOffcuts === true ? 1 : 0,
    S.cncSimulation?.origin ?? "bottom-left",
    mats,
    offcuts
  ].join("|");
}
function cloneNestGroups(groups) {
  return groups.map((g) => ({
    ...g,
    unplacedParts: g.unplacedParts.slice(),
    deferredParts: g.deferredParts ? g.deferredParts.slice() : void 0,
    sheets: g.sheets.map((s) => ({
      ...s,
      placed: s.placed.map((p) => ({ ...p })),
      offcuts: s.offcuts.map((o) => ({ ...o }))
    }))
  }));
}
var NEST_RESULT_CACHE_MAX = 10;
var NEST_RESULT_CACHE = /* @__PURE__ */ new Map();
function nestCacheKey(parts, S) {
  return `${nestingSettingsSig(S)}::${nestingPartsSig(parts)}`;
}
function primeNestCache(parts, S, groups) {
  if (!parts.length || !groups.length) return;
  const key = nestCacheKey(parts, S);
  if (NEST_RESULT_CACHE.has(key)) NEST_RESULT_CACHE.delete(key);
  NEST_RESULT_CACHE.set(key, cloneNestGroups(groups));
  while (NEST_RESULT_CACHE.size > NEST_RESULT_CACHE_MAX) {
    const oldest = NEST_RESULT_CACHE.keys().next().value;
    if (oldest === void 0) break;
    NEST_RESULT_CACHE.delete(oldest);
  }
}
function nestingMaterialGroupKey(part, S) {
  if (part.material === "plywood" || part.material === "back") {
    if (S) {
      const list = S.plyMaterials ?? [];
      const resolved = plyMaterialById(S, part.matId ?? null);
      const normName = (resolved.name || "").trim().toLowerCase();
      if (normName) {
        const canonical = list.find((m) => (m.name || "").trim().toLowerCase() === normName);
        return `${part.material}@${canonical ? canonical.id : resolved.id}`;
      }
      return `${part.material}@${resolved.id}`;
    }
    return `${part.material}@${part.matId ?? "def"}`;
  }
  return `${part.material}@def`;
}
function resolveSheetCutParams(sheet, S) {
  const mode = S.cncSimulation?.cutBitMode ?? "auto-from-gap";
  const baseMargin = Math.max(0, Number(S.sheetMargin ?? 4.01));
  const baseGap = Math.max(0, Number(S.partClearance || (S.bitDiameter ? S.bitDiameter + 0.01 : 4.01)));
  const baseBit = Number(S.bitDiameter || 4);
  if (mode === "auto-from-gap" && sheet && (sheet.recommendedCutBitMm === 4 || sheet.recommendedCutBitMm === 6)) {
    return {
      bitMm: sheet.recommendedCutBitMm,
      gapMm: sheet.effectiveGapMm ?? (sheet.recommendedCutBitMm === 6 ? 6.01 : 4.01),
      marginMm: sheet.effectiveMarginMm ?? baseMargin,
      headroomX: Boolean(sheet.headroomX),
      headroomY: Boolean(sheet.headroomY),
      reason: sheet.bitDecisionReason,
      isAutoBit: true
    };
  }
  return {
    bitMm: baseBit,
    gapMm: baseGap,
    marginMm: baseMargin,
    headroomX: false,
    headroomY: false,
    reason: sheet?.bitDecisionReason,
    isAutoBit: false
  };
}
function isToeKickPart(part) {
  if (isSpareToeKickPart(part)) return false;
  if (part.cabId.startsWith("room:plinth:")) return true;
  const n = part.name.trim().toLowerCase();
  return n.startsWith("toe kick") || n.startsWith("toe-kick") || n.startsWith("continuous plinth fascia") || n.startsWith("plinth") || n.startsWith("kickplate") || n.startsWith("kick plate") || n.startsWith("kick ");
}
function sheetDimsFor(material, S, matId) {
  if (material === "mdf" && (S.mdfSheet === "1220x3050" || S.mdfSheet === "3050x1220")) return { w: 1220, h: 3050 };
  if (S.sheetW !== 1220 || S.sheetH !== 2440) {
    return { w: S.sheetW, h: S.sheetH };
  }
  if (material === "plywood" && matId) {
    const pm = plyMaterialById(S, matId);
    if (pm.sheetW && pm.sheetH && Number.isFinite(pm.sheetW) && Number.isFinite(pm.sheetH) && pm.sheetW >= 200 && pm.sheetH >= 200) {
      return { w: pm.sheetW, h: pm.sheetH };
    }
  }
  const configured = material === "plywood" || material === "back" || material === "mdf" ? S.materialSheets?.[material] : void 0;
  if (configured && Number.isFinite(configured.w) && Number.isFinite(configured.h) && configured.w >= 200 && configured.h >= 200) {
    return { w: configured.w, h: configured.h };
  }
  return { w: S.sheetW, h: S.sheetH };
}
var SHEET_3050_TAG = "@3050";
function dimsForGroup(key, S) {
  const segs = key.split("@");
  if (segs[0] === "mdf" && segs[3] === "3050") return { w: 1220, h: 3050 };
  const matId = segs[2] && segs[2] !== "def" ? segs[2] : null;
  return sheetDimsFor(segs[0], S, matId);
}
var NEST_BOTTOM_LEFT_TARGET_MARGIN = 10;
var NEST_OTHER_EDGE_CLEARANCE = 4.01;
var NEST_SHIFT_HEADROOM_MM = 10;
function nestSheetEdgeMargins(margin, _partClearance, _origin = "bottom-left", _clampAxis = "X", bitDiameter) {
  const bitSafe = typeof bitDiameter === "number" && Number.isFinite(bitDiameter) && bitDiameter > 0 ? Number((bitDiameter + 0.01).toFixed(2)) : 0;
  const safeEdge = Math.max(0, margin, NEST_OTHER_EDGE_CLEARANCE, bitSafe);
  return {
    left: safeEdge,
    right: safeEdge,
    bottom: safeEdge,
    top: safeEdge
  };
}
function transposeOrigin(origin) {
  if (origin === "bottom-left") return "bottom-left";
  if (origin === "bottom-right") return "top-left";
  if (origin === "top-left") return "bottom-right";
  return "top-right";
}
function sheetEdgeMargins(S) {
  const origin = S?.cncSimulation?.origin ?? "bottom-left";
  const margin = Math.max(0, S?.sheetMargin ?? 10);
  return nestSheetEdgeMargins(margin, S?.partClearance ?? 0, origin, "X", S?.bitDiameter);
}
function usableSheetSize(width, height, S) {
  const edges = sheetEdgeMargins(S);
  return { width: width - edges.left - edges.right, height: height - edges.bottom - edges.top };
}
function applySheetEdgeOffsets(sheets, S) {
  const edges = sheetEdgeMargins(S);
  sheets.forEach((sheet) => {
    const dx = edges.left - S.sheetMargin;
    const dy = edges.bottom - S.sheetMargin;
    sheet.placed = sheet.placed.map((placed) => ({ ...placed, x: placed.x + dx, y: placed.y + dy }));
    sheet.offcuts = sheet.offcuts.map((offcut) => ({ ...offcut, x: offcut.x + dx, y: offcut.y + dy }));
  });
}
function unapplySheetEdgeOffsets(sheets, S) {
  const edges = sheetEdgeMargins(S);
  const dx = edges.left - S.sheetMargin;
  const dy = edges.bottom - S.sheetMargin;
  return sheets.map((sheet) => ({
    ...sheet,
    placed: sheet.placed.map((placed) => ({ ...placed, x: placed.x - dx, y: placed.y - dy })),
    offcuts: sheet.offcuts.map((offcut) => ({ ...offcut, x: offcut.x - dx, y: offcut.y - dy }))
  }));
}
function placedSizeScore(unplaced, sheets) {
  const n = sheets.length;
  if (n <= 1 && unplaced === 0) return 0;
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const weight = n - i;
    for (const p of sheets[i].placed) {
      const area = partRealArea(p.part);
      acc += weight * area * Math.sqrt(area);
    }
  }
  return acc;
}
function scoreOf(unplaced, sheets, sheetArea) {
  const utils = sheets.map((s) => s.usedArea / sheetArea).sort((a, b) => b - a);
  const offcuts = sheets.flatMap((sheet) => sheet.offcuts);
  return [
    unplaced,
    sheets.length,
    placedSizeScore(unplaced, sheets),
    offcuts.reduce((area, offcut) => Math.max(area, offcut.w * offcut.h), 0),
    -offcuts.length,
    offcuts.reduce((area, offcut) => area + offcut.w * offcut.h, 0),
    utils
  ];
}
function layoutIsValid(sheets, SW, SH, clr = 0) {
  const EPS2 = 0.01;
  for (const s of sheets) {
    const p = s.placed;
    const polyCache = p.map((pp) => isNonRectPolygonPart(pp.part) ? placedPolyPoints(pp) : null);
    for (let i = 0; i < p.length; i++) {
      const a = p[i];
      const polyA = polyCache[i];
      if (polyA) {
        const ba = polyBounds(polyA);
        if (ba.minX < -EPS2 || ba.minY < -EPS2 || ba.maxX > SW + EPS2 || ba.maxY > SH + EPS2) return false;
      } else if (a.x < -EPS2 || a.y < -EPS2 || a.x + a.w > SW + EPS2 || a.y + a.h > SH + EPS2) {
        return false;
      }
      for (let j = i + 1; j < p.length; j++) {
        const b = p[j];
        const aabbOverlap = a.x + a.w > b.x + EPS2 && b.x + b.w > a.x + EPS2 && a.y + a.h > b.y + EPS2 && b.y + b.h > a.y + EPS2;
        if (!aabbOverlap) continue;
        const polyB = polyCache[j];
        if (!polyA && !polyB) return false;
        const ptsA = polyA ?? placedPolyPoints(a);
        const ptsB = polyB ?? placedPolyPoints(b);
        if (!polygonsClear(ptsA, ptsB, Math.max(0, clr), void 0, void 0, 0.05)) return false;
      }
    }
  }
  return true;
}
function trimOffcutsToUsableSheet(sheets, width, height, minSide) {
  sheets.forEach((sheet) => {
    sheet.offcuts = sheet.offcuts.flatMap((offcut) => {
      const left = Math.max(0, offcut.x);
      const bottom = Math.max(0, offcut.y);
      const right = Math.min(width, offcut.x + offcut.w);
      const top = Math.min(height, offcut.y + offcut.h);
      const clipped = { x: left, y: bottom, w: right - left, h: top - bottom };
      return clipped.w >= minSide && clipped.h >= minSide ? [clipped] : [];
    });
  });
}
function attachLargestOffcut(sheets, freeFinal, width, height, minSide) {
  if (!freeFinal) return;
  sheets.forEach((sheet, index) => {
    const largest = (freeFinal[index] ?? []).filter((rect) => rect.w >= minSide && rect.h >= minSide).reduce((best, rect) => !best || rect.w * rect.h > best.w * best.h ? rect : best, void 0);
    sheet.offcuts = largest ? [{ ...largest }] : [];
  });
  trimOffcutsToUsableSheet(sheets, width, height, minSide);
}
var better = (a, b) => {
  if (a[0] !== b[0]) return a[0] < b[0];
  if (a[1] !== b[1]) return a[1] < b[1];
  if (Math.abs(a[2] - b[2]) > 1) return a[2] > b[2];
  for (const index of [3, 4, 5]) if (a[index] !== b[index]) return a[index] > b[index];
  const ua = a[6], ub = b[6];
  const n = Math.min(ua.length, ub.length);
  for (let i = 0; i < n; i++) if (ua[i] !== ub[i]) return ua[i] > ub[i];
  return ua.length > ub.length;
};
function refineSheetRemnants(sheets, itemsIn, SW, SH, packW, packH, clr, allowRot, minOffcut) {
  const itemsByPart = /* @__PURE__ */ new Map();
  itemsIn.forEach((item) => {
    const items = itemsByPart.get(item.part) ?? [];
    items.push(item);
    itemsByPart.set(item.part, items);
  });
  let improved = false;
  for (const sheet of sheets) {
    if (sheet.placed.length === 0 || sheet.placed.length > 24) continue;
    const sheetItems = sheet.placed.map((placed) => {
      const item = itemsByPart.get(placed.part)?.shift();
      if (!item) throw new Error(`Missing nesting item for ${placed.part.name} while refining sheet remnants`);
      return item;
    });
    let bestArea = sheet.offcuts.reduce((area, offcut) => Math.max(area, offcut.w * offcut.h), 0);
    let bestPlacement = null;
    let bestOffcuts = null;
    for (const heur of REMNANT_HEURISTICS) {
      for (let seed = 1; seed <= randomMaxRectsTrials(sheetItems.length); seed++) {
        const result = maxRectsPack(sheetItems, packW, packH, "area_desc", heur, allowRot, clr, 1, minOffcut, seed, 10);
        if (result.unplaced.length || result.sheets.length !== 1) continue;
        attachLargestOffcut(result.sheets, result.freeFinal, SW, SH, minOffcut);
        const candidate = result.sheets[0];
        if (!candidate || !layoutIsValid(result.sheets, SW, SH)) continue;
        const offcut = candidate.offcuts[0];
        if (!offcut) continue;
        const overlapsPart = candidate.placed.some(
          (placed) => offcut.x < placed.x + placed.w && placed.x < offcut.x + offcut.w && offcut.y < placed.y + placed.h && placed.y < offcut.y + offcut.h
        );
        if (overlapsPart) continue;
        const area = offcut.w * offcut.h;
        if (area > bestArea) {
          bestArea = area;
          bestPlacement = candidate.placed;
          bestOffcuts = candidate.offcuts;
          improved = true;
        }
      }
    }
    if (bestPlacement && bestOffcuts) {
      sheet.placed = bestPlacement;
      sheet.offcuts = bestOffcuts;
    }
  }
  return improved;
}
var SORTS = {
  height_desc: (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h,
  height_width: (a, b) => b.h - a.h || b.w - a.w,
  area_desc: (a, b) => b.w * b.h - a.w * a.h || Math.max(b.w, b.h) - Math.max(a.w, a.h),
  width_desc: (a, b) => b.w - a.w || b.h - a.h,
  max_side: (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h,
  min_side: (a, b) => Math.min(b.w, b.h) - Math.min(a.w, a.h) || Math.max(b.w, b.h) - Math.max(a.w, a.h),
  diff_desc: (a, b) => Math.abs(b.w - b.h) - Math.abs(a.w - a.h) || b.w * b.h - a.w * a.h,
  perimeter: (a, b) => 2 * (b.w + b.h) - 2 * (a.w + a.h) || b.w * b.h - a.w * a.h,
  strip_w: (a, b) => Math.round(Math.min(b.w, b.h) / 2) - Math.round(Math.min(a.w, a.h) / 2) || Math.max(b.w, b.h) - Math.max(a.w, a.h),
  strip_h: (a, b) => Math.round(Math.max(b.w, b.h) / 2) - Math.round(Math.max(a.w, a.h) / 2) || Math.min(b.w, b.h) - Math.min(a.w, a.h)
};
var SHELF_SORTS = ["height_desc", "height_width", "area_desc", "width_desc", "max_side", "perimeter"];
var MR_SORTS = ["area_desc", "height_desc", "width_desc", "perimeter", "strip_w"];
var CORE_MR_SORTS = ["area_desc", "height_desc", "width_desc", "perimeter", "max_side", "min_side", "diff_desc", "strip_w", "strip_h"];
var FFD_SORTS = ["area_desc", "height_desc", "max_side", "strip_w"];
var MR_HEUR = ["CP", "BL", "BAF", "BSSF", "BLSF", "WSSF"];
var SMART_HEUR = ["CP", "BL", "BSSF", "BAF", "WSSF"];
var REMNANT_HEURISTICS = ["BAF", "BSSF", "BLSF"];
var GUILLOTINE_SPLITS = ["SAS", "SLAS"];
function randomMaxRectsTrials(itemCount) {
  if (itemCount <= 100) return 512;
  if (itemCount <= 250) return 256;
  return 128;
}
function seededShuffle(itemsIn, seed) {
  const items = [...itemsIn];
  let state = seed * 9127 + 27 | 0;
  const random = () => {
    state = Math.imul(state, 1664525) + 1013904223 | 0;
    return (state >>> 0) / 4294967296;
  };
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
function noisyDescendingOrder(itemsIn, sortKey, seed) {
  let state = seed * 9127 + 131 | 0;
  const random = () => {
    state = Math.imul(state, 1664525) + 1013904223 | 0;
    return (state >>> 0) / 4294967296;
  };
  const amp = seed % 2 === 0 ? 0.22 : 0.42;
  const keyOf = (it) => {
    if (sortKey === "max_side" || sortKey === "height_desc") return Math.max(it.w, it.h);
    if (sortKey === "min_side") return Math.min(it.w, it.h);
    if (sortKey === "perimeter") return it.w + it.h;
    if (sortKey === "width_desc") return it.w;
    if (sortKey === "diff_desc") return Math.abs(it.w - it.h);
    return it.w * it.h;
  };
  return itemsIn.map((it) => ({ it, key: keyOf(it) * (1 + (random() - 0.5) * amp) })).sort((a, b) => b.key - a.key).map((entry) => entry.it);
}
function shelfPack(itemsIn, SW, SH, sortKey, allowRot, clr, maxSheets) {
  const items = [...itemsIn].sort(SORTS[sortKey]);
  const sheets = [];
  let sheet = newShell(sheets.length);
  let cursorX = 0;
  let cursorY = 0;
  let shelfH = 0;
  let usedY = 0;
  const unplaced = [];
  const newSheet = () => {
    finalizeShelfSheet(sheet, SW, SH);
    sheets.push(sheet);
    sheet = newShell(sheets.length);
    cursorX = 0;
    cursorY = 0;
    shelfH = 0;
    usedY = 0;
  };
  const flushShelf = () => {
    if (cursorX > 0) {
      cursorY += shelfH + clr;
      usedY = Math.max(usedY, cursorY);
      cursorX = 0;
      shelfH = 0;
    }
  };
  for (const it of items) {
    const canRot = allowRot && it.canRotate;
    const opts = [];
    if (it.w <= SW && it.h <= SH) opts.push({ w: it.w, h: it.h, rot: false });
    if (canRot && it.h <= SW && it.w <= SH && it.w !== it.h) opts.push({ w: it.h, h: it.w, rot: true });
    opts.sort((a, b) => a.h - b.h);
    let placed = false;
    for (let guard = 0; guard < 400 && !placed; guard++) {
      for (const o of opts) {
        if (cursorX + o.w <= SW && (shelfH === 0 || o.h <= shelfH)) {
          sheet.placed.push({ part: it.part, x: cursorX, y: cursorY, w: o.w, h: o.h, rotated: Boolean(it.baseRotated) !== o.rot });
          sheet.usedArea += it.w * it.h;
          cursorX += o.w + clr;
          shelfH = Math.max(shelfH, o.h);
          placed = true;
          break;
        }
      }
      if (placed) break;
      flushShelf();
      if (usedY > SH || cursorX === 0 && shelfH === 0 && sheet.placed.length > 0) {
        if (sheets.length + 1 >= maxSheets) {
          unplaced.push(it);
          placed = true;
          break;
        }
        newSheet();
      }
    }
    if (!placed) unplaced.push(it);
  }
  for (let i = unplaced.length - 1; i >= 0; i--) {
    const it = unplaced[i];
    const canRot2 = allowRot && it.canRotate;
    const opts = [{ w: it.w, h: it.h, rot: false }];
    if (canRot2 && it.w !== it.h) opts.push({ w: it.h, h: it.w, rot: true });
    outer: for (const s of sheets) {
      const bands = /* @__PURE__ */ new Map();
      s.placed.forEach((p) => {
        const b = bands.get(p.y) ?? { h: 0, right: 0 };
        b.h = Math.max(b.h, p.h);
        b.right = Math.max(b.right, p.x + p.w);
        bands.set(p.y, b);
      });
      for (const [by, b] of bands) {
        for (const o of opts) {
          if (o.h <= b.h && b.right + clr + o.w <= SW) {
            s.placed.push({ part: it.part, x: b.right + clr, y: by, w: o.w, h: o.h, rotated: Boolean(it.baseRotated) !== o.rot });
            s.usedArea += it.w * it.h;
            b.right += clr + o.w;
            unplaced.splice(i, 1);
            break outer;
          }
        }
      }
    }
  }
  finalizeShelfSheet(sheet, SW, SH);
  sheets.push(sheet);
  return { sheets, unplaced };
}
function splitFreeRects(freeRects, w, h, at, minSide = 30) {
  const rx = at.x;
  const ry = at.y;
  const next = [];
  for (const fr of freeRects) {
    if (fr.x >= rx + w || fr.x + fr.w <= rx || fr.y >= ry + h || fr.y + fr.h <= ry) {
      next.push(fr);
      continue;
    }
    if (fr.x + fr.w > rx + w) next.push({ x: rx + w, y: fr.y, w: fr.x + fr.w - (rx + w), h: fr.h });
    if (fr.y + fr.h > ry + h) next.push({ x: fr.x, y: ry + h, w: fr.w, h: fr.y + fr.h - (ry + h) });
    if (fr.x < rx) next.push({ x: fr.x, y: fr.y, w: rx - fr.x, h: fr.h });
    if (fr.y < ry) next.push({ x: fr.x, y: fr.y, w: fr.w, h: ry - fr.y });
  }
  const pruned = [];
  for (let i = 0; i < next.length; i++) {
    const a = next[i];
    if (a.w < minSide || a.h < minSide) continue;
    let contained = false;
    for (let j = 0; j < next.length; j++) {
      if (i === j) continue;
      const b = next[j];
      const covers = a.x >= b.x - 1e-6 && a.y >= b.y - 1e-6 && a.x + a.w <= b.x + b.w + 1e-6 && a.y + a.h <= b.y + b.h + 1e-6;
      if (!covers) continue;
      const equal = Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6 && Math.abs(a.w - b.w) < 1e-6 && Math.abs(a.h - b.h) < 1e-6;
      if (!equal || j < i) {
        contained = true;
        break;
      }
    }
    if (!contained) pruned.push(a);
  }
  freeRects.length = 0;
  freeRects.push(...pruned);
}
function maxRectsPack(itemsIn, SW, SH, sortKey, heur, allowRot, clr, maxSheets, minOff, shuffleSeed = 0, minFreeSide = 30, optsArg) {
  const items = optsArg?.customOrder ? optsArg.customOrder : shuffleSeed ? seededShuffle(itemsIn, shuffleSeed) : optsArg?.noisySeed ? noisyDescendingOrder(itemsIn, sortKey, optsArg.noisySeed) : [...itemsIn].sort(SORTS[sortKey]);
  const unplaced = [];
  const open = [{ sheet: newShell(0), free: [{ x: 0, y: 0, w: SW, h: SH }] }];
  const sheetFirst = optsArg?.sheetFirst === true;
  const rotFirst = optsArg?.rotFirst === true;
  for (const it of items) {
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate;
    const opts = canRot && it.w !== it.h ? rotFirst ? [true, false] : [false, true] : [false];
    let best = null;
    for (let si = 0; si < open.length; si++) {
      const sheetPlaced = heur === "CP" ? open[si].sheet.placed : null;
      for (const fr of open[si].free) {
        for (const rot of opts) {
          const w = rot ? ph : pw;
          const h = rot ? pw : ph;
          if (w > fr.w + 1e-6 || h > fr.h + 1e-6) continue;
          let score;
          if (heur === "CP") {
            let contact = 0;
            if (fr.x <= 0.5) contact += h;
            if (fr.x + w >= SW - 0.5) contact += h;
            if (fr.y <= 0.5) contact += w;
            if (fr.y + h >= SH - 0.5) contact += w;
            if (sheetPlaced) {
              for (let pi = 0; pi < sheetPlaced.length; pi++) {
                const p = sheetPlaced[pi];
                const px2 = p.x + p.w + clr;
                const py2 = p.y + p.h + clr;
                if (Math.abs(fr.x - px2) < 0.5 || Math.abs(fr.x + w - p.x) < 0.5) {
                  const ov = Math.min(fr.y + h, py2) - Math.max(fr.y, p.y);
                  if (ov > 0) contact += ov;
                }
                if (Math.abs(fr.y - py2) < 0.5 || Math.abs(fr.y + h - p.y) < 0.5) {
                  const ov = Math.min(fr.x + w, px2) - Math.max(fr.x, p.x);
                  if (ov > 0) contact += ov;
                }
              }
            }
            score = -contact * 1e3 + Math.min(fr.w - w, fr.h - h) * 0.01 + fr.y * 1e-3 + fr.x * 1e-4;
          } else if (heur === "BL") {
            score = (fr.y + h) * 1e4 + fr.x;
          } else if (heur === "BAF") {
            score = fr.w * fr.h - w * h;
          } else if (heur === "BSSF") {
            score = Math.min(fr.w - w, fr.h - h);
          } else if (heur === "WSSF") {
            score = Math.min(fr.w - w, fr.h - h) * 1e3 + Math.max(fr.w - w, fr.h - h);
          } else {
            score = Math.max(fr.w - w, fr.h - h);
          }
          if (fr.w - w < 1.5) score -= 0.5;
          if (fr.h - h < 1.5) score -= 0.5;
          if (!sheetFirst) score += heur === "BAF" ? si * 1500 : heur === "BL" ? si * 500 : si * 12;
          if (!best || score < best.score) best = { si, rect: fr, w, h, rot, score };
        }
      }
      if (sheetFirst && best) break;
    }
    if (!best) {
      if (open.length >= maxSheets) {
        unplaced.push(it);
        continue;
      }
      const fits = pw <= SW && ph <= SH;
      const fitsRot = canRot && ph <= SW && pw <= SH;
      if (!fits && !fitsRot) {
        unplaced.push(it);
        continue;
      }
      const rot = opts.find((r) => r ? fitsRot : fits) ?? (!fits && fitsRot);
      const shell = { sheet: newShell(open.length), free: [{ x: 0, y: 0, w: SW, h: SH }] };
      open.push(shell);
      const w = rot ? ph : pw;
      const h = rot ? pw : ph;
      place(it, w, h, rot, shell.free[0], shell.sheet);
      splitFree(shell.free, w, h, shell.free[0]);
      continue;
    }
    const tgt = open[best.si];
    place(it, best.w, best.h, best.rot, best.rect, tgt.sheet);
    splitFree(tgt.free, best.w, best.h, best.rect);
  }
  const sheets = open.map((o) => o.sheet);
  const freeFinal = open.map((o) => o.free.filter((f) => f.w >= minOff && f.h >= minOff));
  return { sheets, unplaced, freeFinal };
  function place(it, w, h, rot, fr, s) {
    s.placed.push({ part: it.part, x: fr.x, y: fr.y, w: w - clr, h: h - clr, rotated: Boolean(it.baseRotated) !== rot });
    s.usedArea += it.w * it.h;
  }
  function splitFree(freeRects, w, h, at) {
    splitFreeRects(freeRects, w, h, at, minFreeSide);
  }
}
function consolidateSparseSheets(best, itemsIn, SW, SH, packW, packH, clr, allowRot, minOff) {
  if (best.unplaced > 0 || best.sheets.length < 3) return false;
  const sheetArea = SW * SH;
  const itemPool = /* @__PURE__ */ new Map();
  itemsIn.forEach((item) => {
    const arr = itemPool.get(item.part) ?? [];
    arr.push(item);
    itemPool.set(item.part, arr);
  });
  const takeItemsFor = (sheets) => {
    const taken = /* @__PURE__ */ new Map();
    const out = [];
    for (const sheet of sheets) {
      for (const pp of sheet.placed) {
        const idx = taken.get(pp.part) ?? 0;
        const arr = itemPool.get(pp.part);
        const it = arr?.[idx];
        if (it) out.push(it);
        taken.set(pp.part, idx + 1);
      }
    }
    return out;
  };
  let reduced = false;
  let improvedRound = true;
  while (improvedRound && best.sheets.length >= 3) {
    improvedRound = false;
    const order = best.sheets.map((s, idx) => ({ idx, area: s.usedArea })).sort((a, b) => a.area - b.area).map((e) => e.idx);
    for (let k = 2; k <= Math.min(8, best.sheets.length); k++) {
      const targetIndices = order.slice(0, k);
      const subsetSheets = targetIndices.map((idx) => best.sheets[idx]);
      const subsetArea = subsetSheets.reduce((a, s) => a + s.usedArea, 0);
      if (subsetArea > (k - 1) * sheetArea * 0.995) continue;
      const subsetItems = takeItemsFor(subsetSheets);
      if (subsetItems.length === 0) continue;
      let replacement = null;
      const tryCandidate = (res) => {
        if (res.unplaced.length > 0 || res.sheets.length >= k) return false;
        attachLargestOffcut(res.sheets, res.freeFinal, SW, SH, minOff);
        trimOffcutsToUsableSheet(res.sheets, SW, SH, minOff);
        if (!layoutIsValid(res.sheets, SW, SH)) return false;
        replacement = res.sheets;
        return true;
      };
      const rotFlag = allowRot;
      outerLns: for (const minFree of [20, 10]) {
        for (const sort of CORE_MR_SORTS) {
          if (tryCandidate(skylinePack(subsetItems, packW, packH, sort, rotFlag, clr, k - 1, minOff))) {
            break outerLns;
          }
          if (tryCandidate(maxRectsFFD(subsetItems, packW, packH, sort, rotFlag, clr, k - 1))) {
            break outerLns;
          }
        }
        for (const sort of CORE_MR_SORTS) {
          for (const heur of SMART_HEUR) {
            for (const rf of rotFlag ? [false, true] : [false]) {
              if (tryCandidate(maxRectsPack(subsetItems, packW, packH, sort, heur, rotFlag, clr, k - 1, minOff, 0, minFree, { sheetFirst: true, rotFirst: rf }))) {
                break outerLns;
              }
            }
          }
        }
        for (const sort of CORE_MR_SORTS) {
          for (const sp of GUILLOTINE_SPLITS) {
            if (tryCandidate(guillotinePack(subsetItems, packW, packH, sort, sp, rotFlag, clr, k - 1, minOff))) {
              break outerLns;
            }
          }
        }
        const noisyLimit = k <= 4 ? 64 : 40;
        for (let seed = 1; seed <= noisyLimit; seed++) {
          const sSort = CORE_MR_SORTS[seed % CORE_MR_SORTS.length];
          const sHeur = seed % 3 === 0 ? "BSSF" : seed % 3 === 1 ? "CP" : "BAF";
          if (tryCandidate(maxRectsPack(subsetItems, packW, packH, sSort, sHeur, rotFlag, clr, k - 1, minOff, 0, minFree, { sheetFirst: true, rotFirst: seed % 2 === 1, noisySeed: seed }))) {
            break outerLns;
          }
        }
      }
      if (replacement) {
        const dropSet = new Set(targetIndices);
        best.sheets = [...best.sheets.filter((_, idx) => !dropSet.has(idx)), ...replacement];
        best.score = scoreOf(best.unplaced, best.sheets, sheetArea);
        if (!best.strategy.includes("+lns")) best.strategy = `${best.strategy}+lns`;
        improvedRound = true;
        reduced = true;
        break;
      }
    }
  }
  return reduced;
}
function tryReduceSheetCount(best, itemsIn, SW, SH, packW, packH, clr, allowRot, minOff, maxTrials = 240, deadlineMs) {
  if (best.unplaced > 0 || best.sheets.length < 2 || itemsIn.length < 2) return false;
  const sheetArea = SW * SH;
  const totalPackArea = itemsIn.reduce((a, it) => a + (it.w + clr) * (it.h + clr), 0);
  const minByArea = Math.max(1, Math.ceil(totalPackArea / (packW * packH)));
  if (best.sheets.length <= minByArea) return false;
  const heurs = ["BSSF", "BAF", "BL", "WSSF", "CP", "BLSF"];
  let reduced = false;
  while (best.sheets.length > minByArea) {
    if (deadlineMs != null && Date.now() >= deadlineMs) break;
    const target = best.sheets.length - 1;
    const weights = new Float64Array(itemsIn.length);
    for (let i = 0; i < itemsIn.length; i++) {
      const it = itemsIn[i];
      weights[i] = it.w * it.h + Math.max(it.w, it.h) * 20;
    }
    let seed = 17 + target * 31;
    const rnd = () => {
      seed = Math.imul(seed, 1664525) + 1013904223 | 0;
      return (seed >>> 0) / 4294967296;
    };
    let found = false;
    for (let iter = 0; iter < maxTrials; iter++) {
      if (deadlineMs != null && (iter & 7) === 0 && Date.now() >= deadlineMs) break;
      const heur = heurs[iter % heurs.length];
      const rotFirst = (iter & 1) === 0;
      const sheetFirst = iter % 3 !== 2;
      const indices = itemsIn.map((_, idx) => ({ idx, key: weights[idx] * (1 + (rnd() - 0.5) * 0.08) }));
      indices.sort((a, b) => b.key - a.key);
      const customOrder = indices.map((e) => itemsIn[e.idx]);
      const res = maxRectsPack(itemsIn, packW, packH, "area_desc", heur, allowRot, clr, target, minOff, 0, 8, {
        sheetFirst,
        rotFirst,
        customOrder
      });
      if (res.unplaced.length === 0 && res.sheets.length <= target) {
        attachLargestOffcut(res.sheets, res.freeFinal, SW, SH, minOff);
        trimOffcutsToUsableSheet(res.sheets, SW, SH, minOff);
        if (layoutIsValid(res.sheets, SW, SH)) {
          best.sheets = res.sheets;
          best.unplaced = 0;
          best.unplacedItems = [];
          best.score = scoreOf(0, res.sheets, sheetArea);
          if (!best.strategy.includes("+fj")) best.strategy = `${best.strategy}+fj`;
          reduced = true;
          found = true;
          break;
        }
      }
      if (res.unplaced.length > 0) {
        const unpSet = new Set(res.unplaced);
        for (let i = 0; i < itemsIn.length; i++) {
          if (unpSet.has(itemsIn[i])) weights[i] *= 1.28 + rnd() * 0.24;
        }
      }
      if (iter % 60 === 59) {
        const mode = Math.floor(iter / 60) % 4;
        for (let i = 0; i < itemsIn.length; i++) {
          const it = itemsIn[i];
          const base = mode === 0 ? Math.max(it.w, it.h) * 1e3 + it.w * it.h : mode === 1 ? Math.min(it.w, it.h) * 1e3 + Math.max(it.w, it.h) : mode === 2 ? (it.w + it.h) * 500 : it.w * it.h;
          weights[i] = base * (0.85 + rnd() * 0.3);
        }
      }
    }
    if (!found) break;
  }
  return reduced;
}
var BEST_PAIR_MODES = ["TIGHT", "EXACT", "AREA", "WIDTH_MATCH"];
function fillOneSheetBestPair(pool, SW, SH, clr, allowRot, minOff, seed, mode, mustAnchorFirst) {
  let state = seed * 9127 + 53 | 0;
  const rnd = () => {
    state = Math.imul(state, 1664525) + 1013904223 | 0;
    return (state >>> 0) / 4294967296;
  };
  const sheet = newShell(0);
  const free = [{ x: 0, y: 0, w: SW, h: SH }];
  const avail = [...pool].sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h);
  let packUsedArea = 0;
  const commit = (ai, fr, w, h, rot) => {
    const it = avail[ai];
    sheet.placed.push({
      part: it.part,
      x: fr.x,
      y: fr.y,
      w: w - clr,
      h: h - clr,
      rotated: Boolean(it.baseRotated) !== rot
    });
    sheet.usedArea += it.w * it.h;
    packUsedArea += w * h;
    avail.splice(ai, 1);
    splitFreeRects(free, w, h, fr, 4);
  };
  if (mustAnchorFirst && avail.length > 0) {
    const it = avail[0];
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate;
    const fits0 = pw <= SW + 1e-6 && ph <= SH + 1e-6;
    const fitsR = canRot && ph <= SW + 1e-6 && pw <= SH + 1e-6;
    if (fits0 || fitsR) {
      let useRot = false;
      if (fits0 && fitsR) {
        useRot = SH >= SW ? pw > ph : ph > pw;
      } else if (!fits0 && fitsR) {
        useRot = true;
      }
      commit(0, free[0], useRot ? ph : pw, useRot ? pw : ph, useRot);
    }
  }
  while (avail.length > 0 && free.length > 0) {
    let best = null;
    for (let ai = 0; ai < avail.length; ai++) {
      const it = avail[ai];
      const pw = it.w + clr;
      const ph = it.h + clr;
      const area = pw * ph;
      const canRot = allowRot && it.canRotate && Math.abs(it.w - it.h) > 0.1;
      const opts = canRot ? [false, true] : [false];
      for (let fi = 0; fi < free.length; fi++) {
        const fr = free[fi];
        for (const rot of opts) {
          const w = rot ? ph : pw;
          const h = rot ? pw : ph;
          if (w > fr.w + 1e-6 || h > fr.h + 1e-6) continue;
          const dw = fr.w - w;
          const dh = fr.h - h;
          const exact = (dw < 1 ? 1 : 0) + (dh < 1 ? 1 : 0);
          const tinySliver = (dw > 0.5 && dw < 45 ? 1 : 0) + (dh > 0.5 && dh < 45 ? 1 : 0);
          const maxSide = Math.max(w, h);
          let score;
          if (mode === "TIGHT") {
            score = exact * 5e5 - tinySliver * 8e4 + area * 3 + maxSide * 200 - Math.min(dw, dh) * 600 - Math.max(dw, dh) * 10;
          } else if (mode === "EXACT") {
            score = exact * 5e5 + area * 1.5 + maxSide * 150 - Math.min(dw, dh) * 1200 - Math.max(dw, dh) * 100;
          } else if (mode === "AREA") {
            score = area * 4 + maxSide * 400 + exact * 12e4 - Math.min(dw, dh) * 300;
          } else {
            score = area * 1.5 + maxSide * 150 - Math.min(dw, dh) * 1500 + exact * 2e5 - (fr.y + h) * 15;
          }
          if (seed > 0) score += (rnd() - 0.5) * 25e3;
          if (!best || score > best.score) best = { ai, fr, w, h, rot, score };
        }
      }
    }
    if (!best) break;
    commit(best.ai, best.fr, best.w, best.h, best.rot);
  }
  return { sheet, free: free.filter((f) => f.w >= minOff && f.h >= minOff), packUsedArea, remaining: avail };
}
function bestPairSheetPack(itemsIn, SW, SH, allowRot, clr, maxSheets, minOff, mode, trialsPerSheet = 4, seedOffset = 0) {
  const sheets = [];
  const freeFinal = [];
  let remaining = [...itemsIn];
  while (remaining.length > 0 && sheets.length < maxSheets) {
    let best = null;
    for (let t = 0; t < trialsPerSheet; t++) {
      const m = t === 0 ? mode : BEST_PAIR_MODES[(t + seedOffset) % BEST_PAIR_MODES.length];
      const cand = fillOneSheetBestPair(
        remaining,
        SW,
        SH,
        clr,
        allowRot,
        minOff,
        seedOffset * 100 + t,
        m,
        t % 2 === 0
      );
      const candSizeScore = placedSizeScore(cand.remaining.length, [cand.sheet]);
      const bestSizeScore = best ? placedSizeScore(best.remaining.length, [best.sheet]) : -1;
      if (!best || cand.packUsedArea > best.packUsedArea + 1 || Math.abs(cand.packUsedArea - best.packUsedArea) <= 1 && candSizeScore > bestSizeScore + 1) {
        best = cand;
      }
    }
    if (!best || best.sheet.placed.length === 0) break;
    best.sheet.index = sheets.length;
    sheets.push(best.sheet);
    freeFinal.push(best.free);
    remaining = best.remaining;
  }
  return { sheets, unplaced: remaining, freeFinal };
}
function fillSheetWithOptions(pool, packW, packH, clr, allowRot, mode, seed, noise, anchorItem, forcedItems) {
  let state = seed * 9127 + 53 | 0;
  const rnd = () => {
    state = Math.imul(state, 1664525) + 1013904223 | 0;
    return (state >>> 0) / 4294967296;
  };
  const sheet = newShell(0);
  const free = [{ x: 0, y: 0, w: packW, h: packH }];
  const forcedSet = forcedItems?.length ? new Set(forcedItems) : null;
  const avail = forcedSet ? pool.filter((it) => !forcedSet.has(it)) : [...pool];
  let packUsedArea = 0;
  const commitFrom = (arr, ai, fr, w, h, rot) => {
    const it = arr[ai];
    sheet.placed.push({
      part: it.part,
      x: fr.x,
      y: fr.y,
      w: w - clr,
      h: h - clr,
      rotated: Boolean(it.baseRotated) !== rot
    });
    sheet.usedArea += it.w * it.h;
    packUsedArea += w * h;
    arr.splice(ai, 1);
    splitFreeRects(free, w, h, fr, 4);
  };
  if (forcedItems?.length) {
    const fQueue = [...forcedItems].sort((a, b) => b.w * b.h - a.w * a.h);
    while (fQueue.length > 0) {
      let best = null;
      for (let ai = 0; ai < fQueue.length; ai++) {
        const it = fQueue[ai];
        const pw = it.w + clr;
        const ph = it.h + clr;
        const opts = allowRot && it.canRotate && Math.abs(it.w - it.h) > 0.1 ? [false, true] : [false];
        for (let fi = 0; fi < free.length; fi++) {
          const fr = free[fi];
          for (const rot of opts) {
            const w = rot ? ph : pw;
            const h = rot ? pw : ph;
            if (w > fr.w + 1e-6 || h > fr.h + 1e-6) continue;
            const dw = fr.w - w;
            const dh = fr.h - h;
            const sc = (dw < 1 ? 1e6 : 0) + (dh < 1 ? 1e6 : 0) - Math.min(dw, dh) * 2e3 - fr.x * 10 - fr.y * 10 + (rnd() - 0.5) * 2e3;
            if (!best || sc > best.score) best = { ai, fr, w, h, rot, score: sc };
          }
        }
      }
      if (!best) return null;
      commitFrom(fQueue, best.ai, best.fr, best.w, best.h, best.rot);
    }
  } else if (anchorItem) {
    const ai = avail.indexOf(anchorItem);
    if (ai >= 0) {
      const it = avail[ai];
      const pw = it.w + clr;
      const ph = it.h + clr;
      const fits0 = pw <= packW + 1e-6 && ph <= packH + 1e-6;
      const fitsR = allowRot && it.canRotate && ph <= packW + 1e-6 && pw <= packH + 1e-6;
      if (fits0 || fitsR) {
        let rot = false;
        if (fits0 && fitsR) rot = packH >= packW ? pw > ph : ph > pw;
        else if (fitsR) rot = true;
        commitFrom(avail, ai, free[0], rot ? ph : pw, rot ? pw : ph, rot);
      }
    }
  }
  while (avail.length > 0 && free.length > 0) {
    let best = null;
    for (let ai = 0; ai < avail.length; ai++) {
      const it = avail[ai];
      const pw = it.w + clr;
      const ph = it.h + clr;
      const area = pw * ph;
      const opts = allowRot && it.canRotate && Math.abs(it.w - it.h) > 0.1 ? [false, true] : [false];
      for (let fi = 0; fi < free.length; fi++) {
        const fr = free[fi];
        for (const rot of opts) {
          const w = rot ? ph : pw;
          const h = rot ? pw : ph;
          if (w > fr.w + 1e-6 || h > fr.h + 1e-6) continue;
          const dw = fr.w - w;
          const dh = fr.h - h;
          const exact = (dw < 1.5 ? 1 : 0) + (dh < 1.5 ? 1 : 0);
          const sliver = (dw > 0.5 && dw < 45 ? 1 : 0) + (dh > 0.5 && dh < 45 ? 1 : 0);
          let sc;
          if (mode === 0) sc = exact * 12e5 - sliver * 4e5 + area * 0.8 - Math.min(dw, dh) * 1800 - Math.max(dw, dh) * 10;
          else if (mode === 1) sc = exact * 9e5 - Math.min(dw, dh) * 3500 - Math.max(dw, dh) * 150 + area * 0.3;
          else if (mode === 2) sc = area * 1.2 + exact * 25e4 - sliver * 35e4 - Math.min(dw, dh) * 900;
          else if (mode === 3) sc = -Math.min(dw, dh) * 5e3 + area * 0.2 + exact * 2e5 - (fr.y + h) * 12;
          else sc = -dw * 2e3 - dh * 2e3 + area * 0.5 + exact * 6e5;
          if (noise > 0) sc += (rnd() - 0.5) * noise;
          if (!best || sc > best.score) best = { ai, fr, w, h, rot, score: sc };
        }
      }
    }
    if (!best) break;
    commitFrom(avail, best.ai, best.fr, best.w, best.h, best.rot);
  }
  return { sheet, free, packUsedArea, remaining: avail };
}
function bestSingleSheetForLns(rem, packW, packH, clr, allowRot, trials, seedBase) {
  if (!rem.length) return null;
  const byMaxDim = [...rem].sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h);
  const byArea = [...rem].sort((a, b) => b.w * b.h - a.w * a.h);
  let best = null;
  for (let t = 0; t < trials; t++) {
    const mode = t % 5;
    const anchor = t === 0 ? byMaxDim[0] : t === 1 ? byArea[0] : null;
    const noise = t < 5 ? 0 : 7e4 + t % 3 * 9e4;
    const cand = fillSheetWithOptions(rem, packW, packH, clr, allowRot, mode, seedBase + t * 13, noise, anchor);
    if (cand && (!best || cand.packUsedArea > best.packUsedArea)) best = cand;
    if (best && best.packUsedArea >= packW * packH * 0.996) break;
  }
  return best;
}
function rebuildFreeRectsForSheet(sheet, packW, packH, clr) {
  const free = [{ x: 0, y: 0, w: packW, h: packH }];
  for (const p of sheet.placed) {
    splitFreeRects(free, p.w + clr, p.h + clr, { x: p.x, y: p.y, w: p.w + clr, h: p.h + clr }, 4);
  }
  return free;
}
function eliminateLastSheetLNS(best, itemsIn, SW, SH, packW, packH, clr, allowRot, minOff, budgetMs) {
  if (best.unplaced > 0 || best.sheets.length < 2 || itemsIn.length < 2 || budgetMs <= 0) return false;
  const sheetArea = SW * SH;
  const totalPackArea = itemsIn.reduce((a, it) => a + (it.w + clr) * (it.h + clr), 0);
  const minByArea = Math.max(1, Math.ceil(totalPackArea / (packW * packH)));
  if (best.sheets.length <= minByArea) return false;
  const itemPool = /* @__PURE__ */ new Map();
  itemsIn.forEach((it) => {
    const arr = itemPool.get(it.part) ?? [];
    arr.push(it);
    itemPool.set(it.part, arr);
  });
  const taken = /* @__PURE__ */ new Map();
  let work = best.sheets.map((s) => {
    const sItems = [];
    for (const pp of s.placed) {
      const idx = taken.get(pp.part) ?? 0;
      const it = itemPool.get(pp.part)?.[idx];
      if (!it) return { sheet: s, items: [], free: [] };
      sItems.push(it);
      taken.set(pp.part, idx + 1);
    }
    const clone = { ...s, placed: s.placed.map((p) => ({ ...p })), offcuts: s.offcuts.map((o) => ({ ...o })) };
    return { sheet: clone, items: sItems, free: rebuildFreeRectsForSheet(clone, packW, packH, clr) };
  });
  if (work.some((w) => w.items.length !== w.sheet.placed.length)) return false;
  const start = Date.now();
  let state = 4201 + best.sheets.length * 131;
  const rnd = () => {
    state = Math.imul(state, 1664525) + 1013904223 | 0;
    return (state >>> 0) / 4294967296;
  };
  let bestSavedSheets = null;
  let iter = 0;
  const tryDirectInsertTail = (list, tailIdx) => {
    const tail = list[tailIdx];
    for (let pi = tail.items.length - 1; pi >= 0; pi--) {
      const it = tail.items[pi];
      const pw = it.w + clr;
      const ph = it.h + clr;
      const opts = allowRot && it.canRotate && Math.abs(it.w - it.h) > 0.1 ? [false, true] : [false];
      let placed = false;
      for (let si = 0; si < list.length && !placed; si++) {
        if (si === tailIdx) continue;
        const sh = list[si];
        for (const fr of sh.free) {
          for (const rot of opts) {
            const w = rot ? ph : pw;
            const h = rot ? pw : ph;
            if (w <= fr.w + 1e-6 && h <= fr.h + 1e-6) {
              sh.sheet.placed.push({
                part: it.part,
                x: fr.x,
                y: fr.y,
                w: w - clr,
                h: h - clr,
                rotated: Boolean(it.baseRotated) !== rot
              });
              sh.sheet.usedArea += it.w * it.h;
              sh.items.push(it);
              splitFreeRects(sh.free, w, h, fr, 4);
              tail.sheet.usedArea -= it.w * it.h;
              tail.items.splice(pi, 1);
              tail.sheet.placed.splice(pi, 1);
              placed = true;
              break;
            }
          }
          if (placed) break;
        }
      }
    }
  };
  const commitSheetCountDrop = (list) => {
    const candidateSheets = list.map((w) => ({
      ...w.sheet,
      placed: w.sheet.placed.map((p) => ({ ...p })),
      offcuts: []
    }));
    const freeFinal = list.map((w) => w.free.filter((f) => f.w >= minOff && f.h >= minOff));
    attachLargestOffcut(candidateSheets, freeFinal, SW, SH, minOff);
    trimOffcutsToUsableSheet(candidateSheets, SW, SH, minOff);
    if (!layoutIsValid(candidateSheets, SW, SH)) return false;
    bestSavedSheets = candidateSheets;
    return true;
  };
  while (Date.now() - start < budgetMs && work.length > minByArea) {
    iter++;
    let tailIdx = 0;
    for (let i = 1; i < work.length; i++) {
      if (work[i].sheet.usedArea < work[tailIdx].sheet.usedArea) tailIdx = i;
    }
    tryDirectInsertTail(work, tailIdx);
    if (work[tailIdx].items.length === 0) {
      const nextWork = work.filter((_, idx) => idx !== tailIdx);
      if (commitSheetCountDrop(nextWork)) {
        work = nextWork;
        continue;
      }
      break;
    }
    const tail = work[tailIdx];
    const mode = iter % 3;
    if (mode === 0) {
      const targetItem = tail.items[Math.floor(rnd() * tail.items.length)];
      const si = Math.floor(rnd() * work.length);
      if (si === tailIdx) continue;
      const targetSheet = work[si];
      const pool2 = [...targetSheet.items, targetItem];
      const res = fillSheetWithOptions(pool2, packW, packH, clr, allowRot, iter % 2, 1e3 + iter * 19, 3e4, null, [targetItem]);
      if (!res) continue;
      if (res.remaining.length === 0) {
        const ti = tail.items.indexOf(targetItem);
        if (ti < 0) continue;
        work[si] = { sheet: res.sheet, items: pool2, free: res.free };
        tail.sheet.usedArea -= targetItem.w * targetItem.h;
        tail.items.splice(ti, 1);
        tail.sheet.placed.splice(ti, 1);
        if (tail.items.length === 0) {
          const nextWork = work.filter((_, idx) => idx !== tailIdx);
          if (commitSheetCountDrop(nextWork)) work = nextWork;
        }
        continue;
      }
      const bumpedArea = res.remaining.reduce((a, it) => a + it.w * it.h, 0);
      if (bumpedArea <= targetItem.w * targetItem.h * 1.15 || res.remaining.every((r) => r.w * r.h < targetItem.w * targetItem.h)) {
        const tempFree = work.map((w, idx) => idx === si || idx === tailIdx ? [] : w.free.map((f) => ({ ...f })));
        const additions = [];
        const remLeft = [];
        for (const bi of res.remaining) {
          const pw = bi.w + clr;
          const ph = bi.h + clr;
          const opts = allowRot && bi.canRotate && Math.abs(bi.w - bi.h) > 0.1 ? [false, true] : [false];
          let placed = false;
          for (let oi = 0; oi < work.length && !placed; oi++) {
            if (oi === si || oi === tailIdx) continue;
            for (const fr of tempFree[oi]) {
              for (const rot of opts) {
                const w = rot ? ph : pw;
                const h = rot ? pw : ph;
                if (w <= fr.w + 1e-6 && h <= fr.h + 1e-6) {
                  additions.push({ oi, fr: { ...fr }, it: bi, w, h, rot });
                  splitFreeRects(tempFree[oi], w, h, fr, 4);
                  placed = true;
                  break;
                }
              }
              if (placed) break;
            }
          }
          if (!placed) remLeft.push(bi);
        }
        if (remLeft.length === 0) {
          const ti = tail.items.indexOf(targetItem);
          if (ti < 0) continue;
          const bumpedSet = new Set(res.remaining);
          work[si] = { sheet: res.sheet, items: pool2.filter((x) => !bumpedSet.has(x)), free: res.free };
          for (const ad of additions) {
            const os = work[ad.oi];
            os.sheet.placed.push({
              part: ad.it.part,
              x: ad.fr.x,
              y: ad.fr.y,
              w: ad.w - clr,
              h: ad.h - clr,
              rotated: Boolean(ad.it.baseRotated) !== ad.rot
            });
            os.sheet.usedArea += ad.it.w * ad.it.h;
            os.items.push(ad.it);
            splitFreeRects(os.free, ad.w, ad.h, ad.fr, 4);
          }
          tail.sheet.usedArea -= targetItem.w * targetItem.h;
          tail.items.splice(ti, 1);
          tail.sheet.placed.splice(ti, 1);
          if (tail.items.length === 0) {
            const nextWork = work.filter((_, idx) => idx !== tailIdx);
            if (commitSheetCountDrop(nextWork)) work = nextWork;
          }
        } else if (remLeft.reduce((a, x) => a + x.w * x.h, 0) < targetItem.w * targetItem.h - 10) {
          const newTailPool = [...tail.items.filter((x) => x !== targetItem), ...remLeft];
          const tp = bestSingleSheetForLns(newTailPool, packW, packH, clr, allowRot, 2, 2e3 + iter);
          if (tp && tp.remaining.length === 0) {
            const bumpedSet = new Set(res.remaining);
            work[si] = { sheet: res.sheet, items: pool2.filter((x) => !bumpedSet.has(x)), free: res.free };
            for (const ad of additions) {
              const os = work[ad.oi];
              os.sheet.placed.push({
                part: ad.it.part,
                x: ad.fr.x,
                y: ad.fr.y,
                w: ad.w - clr,
                h: ad.h - clr,
                rotated: Boolean(ad.it.baseRotated) !== ad.rot
              });
              os.sheet.usedArea += ad.it.w * ad.it.h;
              os.items.push(ad.it);
              splitFreeRects(os.free, ad.w, ad.h, ad.fr, 4);
            }
            work[tailIdx] = { sheet: tp.sheet, items: newTailPool, free: tp.free };
          }
        }
      }
      continue;
    }
    const others = work.map((_, i) => i).filter((i) => i !== tailIdx);
    for (let i = others.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [others[i], others[j]] = [others[j], others[i]];
    }
    const maxK = Math.min(others.length, Math.max(2, Math.ceil(tail.sheet.usedArea / (packW * packH) * 18) + 1), 6);
    const k = 1 + Math.floor(rnd() * maxK);
    const chosen = [tailIdx, ...others.slice(0, k)];
    const pool = [];
    let totalPack = 0;
    for (const si of chosen) {
      for (const it of work[si].items) {
        pool.push(it);
        totalPack += (it.w + clr) * (it.h + clr);
      }
    }
    const fitCount = chosen.length - 1;
    if (totalPack > fitCount * packW * packH * 0.9999) {
      if (iter % 17 === 0 && chosen.length === 2) {
        const b1 = bestSingleSheetForLns(pool, packW, packH, clr, allowRot, 3, 3e3 + iter * 7);
        if (b1 && b1.remaining.length > 0) {
          const b2 = bestSingleSheetForLns(b1.remaining, packW, packH, clr, allowRot, 2, 4e3 + iter * 11);
          if (b2 && b2.remaining.length === 0 && b2.sheet.usedArea < tail.sheet.usedArea + 2e5) {
            const remSet = new Set(b1.remaining);
            work[chosen[1]] = { sheet: b1.sheet, items: pool.filter((x) => !remSet.has(x)), free: b1.free };
            work[chosen[0]] = { sheet: b2.sheet, items: b1.remaining, free: b2.free };
          }
        }
      }
      continue;
    }
    let rem = [...pool];
    const built = [];
    for (let s = 0; s < fitCount && rem.length > 0; s++) {
      const res = bestSingleSheetForLns(rem, packW, packH, clr, allowRot, fitCount <= 3 ? 6 : 4, 5e3 + iter * 31 + s * 7);
      if (!res || res.sheet.placed.length === 0) break;
      const remSet = new Set(res.remaining);
      built.push({ sheet: res.sheet, items: rem.filter((x) => !remSet.has(x)), free: res.free });
      rem = res.remaining;
    }
    if (rem.length === 0) {
      const dropSet = new Set(chosen);
      const nextWork = [...work.filter((_, idx) => !dropSet.has(idx)), ...built];
      if (commitSheetCountDrop(nextWork)) work = nextWork;
      continue;
    }
    const remArea = rem.reduce((a, it) => a + it.w * it.h, 0);
    if (remArea < tail.sheet.usedArea - 1 || remArea < tail.sheet.usedArea * 1.4 && rnd() < 0.25) {
      const rp = bestSingleSheetForLns(rem, packW, packH, clr, allowRot, 2, 6e3 + iter * 17);
      if (rp && rp.remaining.length === 0) {
        const dropSet = new Set(chosen);
        work = [...work.filter((_, idx) => !dropSet.has(idx)), ...built, { sheet: rp.sheet, items: rem, free: rp.free }];
      }
    }
  }
  const saved = bestSavedSheets;
  if (saved && saved.length < best.sheets.length) {
    best.sheets = saved;
    best.score = scoreOf(best.unplaced, best.sheets, sheetArea);
    if (!best.strategy.includes("+ec")) best.strategy = `${best.strategy}+ec`;
    return true;
  }
  return false;
}
function maxRectsFFD(itemsIn, SW, SH, sortKey, allowRot, clr, maxSheets) {
  const items = [...itemsIn].sort(SORTS[sortKey]);
  const unplaced = [];
  const open = [{ sheet: newShell(0), free: [{ x: 0, y: 0, w: SW, h: SH }] }];
  for (const it of items) {
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate && it.w !== it.h;
    let best = null;
    let bestSS = Infinity;
    let bestLS = Infinity;
    for (let si = 0; si < open.length && !best; si++) {
      const free = open[si].free;
      for (const fr of free) {
        const opts = [{ w: pw, h: ph, rot: false }];
        if (canRot) opts.push({ w: ph, h: pw, rot: true });
        for (const o of opts) {
          if (o.w > fr.w + 1e-6 || o.h > fr.h + 1e-6) continue;
          const ss = Math.min(fr.w - o.w, fr.h - o.h);
          const ls = Math.max(fr.w - o.w, fr.h - o.h);
          if (ss < bestSS || ss === bestSS && (ls < bestLS || ls === bestLS && (fr.x < (best?.rect.x ?? 0) || fr.x === (best?.rect.x ?? 0) && fr.y < (best?.rect.y ?? 0)))) {
            best = { si, rect: fr, w: o.w, h: o.h, rot: o.rot };
            bestSS = ss;
            bestLS = ls;
          }
        }
      }
    }
    if (!best) {
      const fits = pw <= SW && ph <= SH;
      const fitsRot = canRot && ph <= SW && pw <= SH;
      if (!fits && !fitsRot || open.length >= maxSheets) {
        unplaced.push(it);
        continue;
      }
      open.push({ sheet: newShell(open.length), free: [{ x: 0, y: 0, w: SW, h: SH }] });
      const rot = !fits;
      const w = rot ? ph : pw;
      const h = rot ? pw : ph;
      open[open.length - 1].sheet.placed.push({ part: it.part, x: 0, y: 0, w: w - clr, h: h - clr, rotated: Boolean(it.baseRotated) !== rot });
      open[open.length - 1].sheet.usedArea += it.w * it.h;
      splitFreeRects(open[open.length - 1].free, w, h, { x: 0, y: 0, w: SW, h: SH }, 30);
      continue;
    }
    const tgt = open[best.si];
    tgt.sheet.placed.push({ part: it.part, x: best.rect.x, y: best.rect.y, w: best.w - clr, h: best.h - clr, rotated: Boolean(it.baseRotated) !== best.rot });
    tgt.sheet.usedArea += it.w * it.h;
    splitFreeRects(tgt.free, best.w, best.h, best.rect, 30);
  }
  return {
    sheets: open.map((o) => o.sheet),
    unplaced,
    freeFinal: open.map((o) => o.free)
  };
}
function guillotinePack(itemsIn, SW, SH, sortKey, split, allowRot, clr, maxSheets, minOff) {
  const items = [...itemsIn].sort(SORTS[sortKey]);
  const unplaced = [];
  const open = [{ sheet: newShell(0), free: [{ x: 0, y: 0, w: SW, h: SH }] }];
  const mergeFree = (free) => {
    for (let i = 0; i < free.length; i++) {
      for (let j = i + 1; j < free.length; j++) {
        const a = free[i];
        const b = free[j];
        if (Math.abs(a.y - b.y) < 0.01 && Math.abs(a.h - b.h) < 0.01) {
          if (Math.abs(a.x + a.w - b.x) < 0.01) {
            a.w += b.w;
            free.splice(j, 1);
            i = -1;
            break;
          }
          if (Math.abs(b.x + b.w - a.x) < 0.01) {
            a.x = b.x;
            a.w += b.w;
            free.splice(j, 1);
            i = -1;
            break;
          }
        }
        if (Math.abs(a.x - b.x) < 0.01 && Math.abs(a.w - b.w) < 0.01) {
          if (Math.abs(a.y + a.h - b.y) < 0.01) {
            a.h += b.h;
            free.splice(j, 1);
            i = -1;
            break;
          }
          if (Math.abs(b.y + b.h - a.y) < 0.01) {
            a.y = b.y;
            a.h += b.h;
            free.splice(j, 1);
            i = -1;
            break;
          }
        }
      }
    }
  };
  for (const it of items) {
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate && it.w !== it.h;
    let best = null;
    for (let si = 0; si < open.length; si++) {
      const free = open[si].free;
      for (let fi = 0; fi < free.length; fi++) {
        const fr2 = free[fi];
        const opts = [[pw, ph, false]];
        if (canRot) opts.push([ph, pw, true]);
        for (const [w, h, rot] of opts) {
          if (w > fr2.w + 1e-6 || h > fr2.h + 1e-6) continue;
          const score = Math.min(fr2.w - w, fr2.h - h) * 1e3 + (fr2.w * fr2.h - w * h) * 1e-3 + si;
          if (!best || score < best.score) best = { si, fi, w, h, rot, score };
        }
      }
    }
    if (!best) {
      const fits = pw <= SW && ph <= SH;
      const fitsRot = canRot && ph <= SW && pw <= SH;
      if (!fits && !fitsRot || open.length >= maxSheets) {
        unplaced.push(it);
        continue;
      }
      open.push({ sheet: newShell(open.length), free: [{ x: 0, y: 0, w: SW, h: SH }] });
      best = { si: open.length - 1, fi: 0, w: fits ? pw : ph, h: fits ? ph : pw, rot: !fits, score: 0 };
    }
    const tgt = open[best.si];
    const fr = tgt.free[best.fi];
    tgt.sheet.placed.push({ part: it.part, x: fr.x, y: fr.y, w: best.w - clr, h: best.h - clr, rotated: Boolean(it.baseRotated) !== best.rot });
    tgt.sheet.usedArea += it.w * it.h;
    const restW = fr.w - best.w;
    const restH = fr.h - best.h;
    const horizontal = split === "SAS" ? restW <= restH : restW > restH;
    const next = [];
    if (horizontal) {
      if (restW > 0) next.push({ x: fr.x + best.w, y: fr.y, w: restW, h: best.h });
      if (restH > 0) next.push({ x: fr.x, y: fr.y + best.h, w: fr.w, h: restH });
    } else {
      if (restW > 0) next.push({ x: fr.x + best.w, y: fr.y, w: restW, h: fr.h });
      if (restH > 0) next.push({ x: fr.x, y: fr.y + best.h, w: best.w, h: restH });
    }
    tgt.free.splice(best.fi, 1, ...next);
    for (let i = tgt.free.length - 1; i >= 0; i--) {
      if (tgt.free[i].w < 20 || tgt.free[i].h < 20) tgt.free.splice(i, 1);
    }
    mergeFree(tgt.free);
  }
  return {
    sheets: open.map((o) => o.sheet),
    unplaced,
    freeFinal: open.map((o) => o.free.filter((f) => f.w >= minOff && f.h >= minOff))
  };
}
function skylinePack(itemsIn, SW, SH, sort, allowRot, clr, maxSheets, minOff) {
  const items = [...itemsIn].sort(SORTS[sort] ?? SORTS.area_desc);
  const open = [];
  const unplaced = [];
  const fitsOnSky = (sky, idx, w, h) => {
    const x = sky[idx].x;
    if (x + w > SW + 1e-6) return null;
    let widthLeft = w;
    let i = idx;
    let maxY = sky[idx].y;
    while (widthLeft > 1e-6) {
      if (i >= sky.length) return null;
      if (sky[i].y > maxY) maxY = sky[i].y;
      if (maxY + h > SH + 1e-6) return null;
      widthLeft -= sky[i].w;
      i++;
    }
    return maxY;
  };
  const addSkyLevel = (sky, idx, x, y, w, h) => {
    const newNode = { x, y: y + h, w };
    sky.splice(idx, 0, newNode);
    for (let i = idx + 1; i < sky.length; i++) {
      const prev = sky[i - 1];
      const cur = sky[i];
      if (cur.x < prev.x + prev.w - 1e-6) {
        const shrink = prev.x + prev.w - cur.x;
        cur.x += shrink;
        cur.w -= shrink;
        if (cur.w <= 1e-6) {
          sky.splice(i, 1);
          i--;
        } else {
          break;
        }
      } else {
        break;
      }
    }
    for (let i = 0; i < sky.length - 1; i++) {
      if (Math.abs(sky[i].y - sky[i + 1].y) < 1e-6) {
        sky[i].w += sky[i + 1].w;
        sky.splice(i + 1, 1);
        i--;
      }
    }
  };
  for (const it of items) {
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate && pw !== ph;
    let best = null;
    for (let si = 0; si < open.length; si++) {
      const sky = open[si].sky;
      for (let idx = 0; idx < sky.length; idx++) {
        const tryOrient = (w, h, rot) => {
          const y = fitsOnSky(sky, idx, w, h);
          if (y === null) return;
          const waste = y * SW + sky[idx].x * 0.01;
          if (!best || y + h < best.y + best.h - 1e-6 || Math.abs(y + h - (best.y + best.h)) < 1e-6 && (w * h > best.w * best.h || waste < best.waste)) {
            best = { si, idx, y, w, h, rot, waste };
          }
        };
        tryOrient(pw, ph, false);
        if (canRot) tryOrient(ph, pw, true);
      }
    }
    if (!best) {
      const fits0 = pw <= SW + 1e-6 && ph <= SH + 1e-6;
      const fitsR = canRot && ph <= SW + 1e-6 && pw <= SH + 1e-6;
      if (!fits0 && !fitsR || open.length >= maxSheets) {
        unplaced.push(it);
        continue;
      }
      const bin = { sheet: newShell(open.length), sky: [{ x: 0, y: 0, w: SW }] };
      open.push(bin);
      const useRot = !fits0 && fitsR;
      const w = useRot ? ph : pw;
      const h = useRot ? pw : ph;
      best = { si: open.length - 1, idx: 0, y: 0, w, h, rot: useRot, waste: 0 };
    }
    const tgt = open[best.si];
    const x = tgt.sky[best.idx].x;
    tgt.sheet.placed.push({
      part: it.part,
      x,
      y: best.y,
      w: best.w - clr,
      h: best.h - clr,
      rotated: Boolean(it.baseRotated) !== best.rot
    });
    tgt.sheet.usedArea += it.w * it.h;
    addSkyLevel(tgt.sky, best.idx, x, best.y, best.w, best.h);
  }
  return {
    sheets: open.map((o) => o.sheet),
    unplaced,
    freeFinal: open.map((o) => {
      const maxTop = o.sky.reduce((m, n) => Math.max(m, n.y), 0);
      const topH = SH - maxTop;
      return topH >= minOff ? [{ x: 0, y: maxTop, w: SW, h: topH }] : [];
    })
  };
}
function newShell(index) {
  return { index, key: "", material: "plywood", matId: null, thickness: 0, sheetW: 0, sheetH: 0, placed: [], offcuts: [], util: 0, usedArea: 0, strategy: "" };
}
function finalizeShelfSheet(sheet, SW, SH) {
  sheet.util = sheet.usedArea / (SW * SH);
}
var toUnplaced = (items = [], S) => items.map((it) => {
  const maxSide = Math.max(it.w, it.h);
  const usable = usableSheetSize(S.sheetW, S.sheetH, S);
  const sheetMax = Math.max(usable.width, usable.height);
  const reason = maxSide > sheetMax ? `too large for the sheet (${Math.round(maxSide)}mm > ${Math.round(sheetMax)}mm)` : it.part.grain ? "no space left with grain locked (rotation not allowed)" : "sheet limit reached \u2014 increase max sheets";
  return {
    name: it.part.name,
    cabName: it.part.cabName,
    w: it.part.w,
    h: it.part.h,
    material: it.part.material,
    thickness: it.part.thickness,
    reason
  };
});
function noValidNestGroup(items, key, S) {
  const [mat, thk, mid] = key.split("@");
  return {
    key,
    material: mat,
    matId: mid && mid !== "def" ? mid : null,
    thickness: parseFloat(thk),
    sheets: [],
    partCount: items.length,
    totalArea: items.reduce((area, item) => area + item.w * item.h, 0),
    avgUtil: 0,
    unplaced: items.length,
    unplacedParts: toUnplaced(items, S),
    strategy: "no-valid-layout"
  };
}
function nestGroupSync(items, key, S) {
  const { width: SW, height: SH } = usableSheetSize(S.sheetW, S.sheetH, S);
  const clr = S.partClearance || S.bitDiameter * 1.05;
  const packW = SW + clr;
  const packH = SH + clr;
  const allowRot = !S.grainLock;
  const sheetArea = SW * SH;
  const candidates = [];
  const push = (res, strategy) => {
    attachLargestOffcut(res.sheets, res.freeFinal, SW, SH, S.minOffcut);
    trimOffcutsToUsableSheet(res.sheets, SW, SH, S.minOffcut);
    if (!layoutIsValid(res.sheets, SW, SH)) return;
    const sc = scoreOf(res.unplaced.length, res.sheets, sheetArea);
    candidates.push({ sheets: res.sheets, unplaced: res.unplaced.length, unplacedItems: res.unplaced, score: sc, strategy });
  };
  for (let mIdx = 0; mIdx < BEST_PAIR_MODES.length; mIdx++) {
    const mode = BEST_PAIR_MODES[mIdx];
    const res = bestPairSheetPack(items, packW, packH, allowRot, clr, S.maxSheets, S.minOffcut, mode, items.length <= 160 ? 6 : 3, mIdx);
    push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `bestpair/${mode}`);
  }
  const bpRestarts = items.length <= 180 ? 12 : 4;
  for (let rs = 1; rs <= bpRestarts; rs++) {
    const mode = BEST_PAIR_MODES[rs % BEST_PAIR_MODES.length];
    const res = bestPairSheetPack(items, packW, packH, allowRot, clr, S.maxSheets, S.minOffcut, mode, 3, 10 + rs);
    push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `bestpair/${mode}/${rs}`);
  }
  const rotOpts = allowRot ? [true, false] : [false];
  const smartRotOpts = allowRot ? [false, true] : [false];
  for (const rf of smartRotOpts) {
    for (const sort of CORE_MR_SORTS) {
      for (const heur of SMART_HEUR) {
        const res = maxRectsPack(items, packW, packH, sort, heur, allowRot, clr, S.maxSheets, S.minOffcut, 0, 10, {
          sheetFirst: true,
          rotFirst: rf
        });
        push(
          { sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal },
          `maxrects/${sort}/${heur}+sf${rf ? "+rf" : ""}`
        );
      }
    }
  }
  for (const rot of rotOpts) {
    for (const sort of SHELF_SORTS) {
      const res = shelfPack(items, packW, packH, sort, rot, clr, S.maxSheets);
      push(res, `shelf/${sort}${rot ? "+rot" : ""}`);
    }
  }
  for (const rot of rotOpts) {
    for (const sort of MR_SORTS) {
      for (const heur of MR_HEUR) {
        const res = maxRectsPack(items, packW, packH, sort, heur, rot, clr, S.maxSheets, S.minOffcut);
        push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `maxrects/${sort}/${heur}${rot ? "+rot" : ""}`);
      }
    }
  }
  for (const rot of rotOpts) {
    for (const sort of MR_SORTS) {
      for (const sp of GUILLOTINE_SPLITS) {
        const res = guillotinePack(items, packW, packH, sort, sp, rot, clr, S.maxSheets, S.minOffcut);
        push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `guillotine/${sort}/${sp}${rot ? "+rot" : ""}`);
      }
    }
  }
  for (const rot of rotOpts) {
    for (const sort of FFD_SORTS) {
      const res = maxRectsFFD(items, packW, packH, sort, rot, clr, S.maxSheets);
      push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `ffd/${sort}${rot ? "+rot" : ""}`);
    }
    for (const sort of CORE_MR_SORTS) {
      const res = skylinePack(items, packW, packH, sort, rot, clr, S.maxSheets, S.minOffcut);
      push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `skyline/${sort}${rot ? "+rot" : ""}`);
    }
  }
  const minimumSheetsByArea = Math.ceil(items.reduce((area, item) => area + item.w * item.h, 0) / sheetArea);
  if (!candidates.some((candidate) => candidate.unplaced === 0 && candidate.sheets.length === minimumSheetsByArea)) {
    const noisyTrials = items.length <= 80 ? 48 : 24;
    for (let seed = 1; seed <= noisyTrials; seed++) {
      const before = candidates.length;
      const sort = CORE_MR_SORTS[seed % CORE_MR_SORTS.length];
      const heur = seed % 3 === 0 ? "BSSF" : "CP";
      const res = maxRectsPack(items, packW, packH, sort, heur, allowRot, clr, S.maxSheets, S.minOffcut, 0, 20, {
        sheetFirst: true,
        rotFirst: seed % 2 === 1,
        noisySeed: seed
      });
      push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `maxrects/noisy-${heur}/${seed}`);
      const candidate = candidates.length > before ? candidates[candidates.length - 1] : null;
      if (candidate?.unplaced === 0 && candidate.sheets.length === minimumSheetsByArea) break;
    }
  }
  if (!candidates.some((candidate) => candidate.unplaced === 0 && candidate.sheets.length === minimumSheetsByArea)) {
    const randLimit = items.length <= 100 ? randomMaxRectsTrials(items.length) : 32;
    for (let seed = 1; seed <= randLimit; seed++) {
      const before = candidates.length;
      const res = maxRectsPack(items, packW, packH, "area_desc", "WSSF", allowRot, clr, S.maxSheets, S.minOffcut, seed, 10);
      push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `maxrects/multistart-wssf/${seed}`);
      const candidate = candidates.length > before ? candidates[candidates.length - 1] : null;
      if (candidate?.unplaced === 0 && candidate.sheets.length === minimumSheetsByArea) break;
    }
  }
  if (!candidates.length) return noValidNestGroup(items, key, S);
  let best = candidates[0];
  candidates.forEach((c) => {
    if (better(c.score, best.score)) best = c;
  });
  consolidateSparseSheets(best, items, SW, SH, packW, packH, clr, allowRot, S.minOffcut);
  tryReduceSheetCount(best, items, SW, SH, packW, packH, clr, allowRot, S.minOffcut, items.length <= 160 ? 220 : 120);
  eliminateLastSheetLNS(best, items, SW, SH, packW, packH, clr, allowRot, S.minOffcut, items.length <= 160 ? 900 : 600);
  if (refineSheetRemnants(best.sheets, items, SW, SH, packW, packH, clr, allowRot, S.minOffcut)) {
    best.score = scoreOf(best.unplaced, best.sheets, sheetArea);
    best.strategy = `${best.strategy}+remnant`;
  }
  const [mat, thk, mid] = key.split("@");
  best.sheets.forEach((s, idx) => {
    s.key = key;
    s.material = mat;
    s.matId = mid && mid !== "def" ? mid : null;
    s.thickness = parseFloat(thk);
    s.index = idx;
    s.strategy = best.strategy;
    s.util = s.usedArea / sheetArea;
  });
  applySheetEdgeOffsets(best.sheets, S);
  const totalArea = items.reduce((a, i) => a + i.w * i.h, 0);
  return {
    key,
    material: mat,
    matId: mid && mid !== "def" ? mid : null,
    thickness: parseFloat(thk),
    sheets: best.sheets,
    partCount: items.length,
    totalArea,
    avgUtil: best.sheets.length ? best.sheets.reduce((a, s) => a + s.util, 0) / best.sheets.length : 0,
    unplaced: best.unplaced,
    unplacedParts: toUnplaced(best.unplacedItems, S),
    strategy: best.strategy
  };
}
function groupParts(parts, S) {
  const groups = /* @__PURE__ */ new Map();
  const pool = parts.filter((p) => p.skipNest !== true);
  const mdfBaseDims = S ? sheetDimsFor("mdf", S) : { w: 1220, h: 2440 };
  const dims24 = usableSheetSize(mdfBaseDims.w, mdfBaseDims.h, S);
  const dims30 = usableSheetSize(1220, 3050, S);
  const uw24 = dims24.width, uh = dims24.height, uw30 = dims30.width, uh30 = dims30.height;
  const fits = (part, sheetW, sheetH, UW, UH, locked) => {
    const pw = sheetH > sheetW ? part.h : part.w;
    const ph = sheetH > sheetW ? part.w : part.h;
    return pw <= UW + 1e-6 && ph <= UH + 1e-6 || !locked && ph <= UW + 1e-6 && pw <= UH + 1e-6;
  };
  pool.forEach((p) => {
    const [, materialId] = nestingMaterialGroupKey(p, S).split("@");
    const normThk = Math.round(p.thickness * 10) / 10;
    let key = `${p.material}@${normThk}@${materialId}`;
    if (S && p.material === "mdf" && S.mdfSheet === "auto") {
      const locked = !!p.grain;
      if (!fits(p, mdfBaseDims.w, mdfBaseDims.h, uw24, uh, locked) && fits(p, 1220, 3050, uw30, uh30, locked)) {
        key += SHEET_3050_TAG;
      }
    }
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  });
  return groups;
}
function expand(parts, S) {
  const items = [];
  parts.forEach((p) => {
    const solidPlywood = p.material === "plywood" && plyMaterialById(S, p.matId ?? null).solid === true;
    const allowNonGrainRot = S.ignoreNoRotate === true;
    for (let i = 0; i < p.qty; i++) {
      items.push({
        part: p,
        w: p.w,
        h: p.h,
        canRotate: !p.grain && (solidPlywood || allowNonGrainRot || !p.noRotate)
      });
    }
  });
  return items;
}
function orientItemsForSheet(items, dims) {
  if (dims.h <= dims.w) return items;
  return items.map((it) => ({
    ...it,
    w: it.h,
    h: it.w,
    baseRotated: !it.baseRotated
  }));
}
function untransposeGroup(g) {
  g.sheets.forEach((s) => {
    s.placed = s.placed.map((p) => ({ ...p, x: p.y, y: p.x, w: p.h, h: p.w }));
    s.offcuts = s.offcuts.map((o) => ({ ...o, x: o.y, y: o.x, w: o.h, h: o.w }));
  });
}
function fitsInDirection(items, dims, S, direction) {
  const transposed = direction === "Y";
  const frameSettings = transposed ? {
    ...S,
    sheetW: dims.h,
    sheetH: dims.w,
    cncSimulation: { ...S.cncSimulation, origin: transposeOrigin(S.cncSimulation.origin) }
  } : { ...S, sheetW: dims.w, sheetH: dims.h };
  const { width, height } = usableSheetSize(frameSettings.sheetW, frameSettings.sheetH, frameSettings);
  return items.reduce((count, item) => {
    const w = transposed ? item.h : item.w;
    const h = transposed ? item.w : item.h;
    const canRotate = !S.grainLock && item.canRotate && w !== h;
    const fits = w <= width && h <= height;
    const fitsRotated = canRotate && h <= width && w <= height;
    return count + (fits || fitsRotated ? 1 : 0);
  }, 0);
}
function chooseNestDirection(items, dims, S) {
  const alternate = S.nestDirection === "X" ? "Y" : "X";
  const preferredFits = fitsInDirection(items, dims, S, S.nestDirection);
  const alternateFits = fitsInDirection(items, dims, S, alternate);
  return alternateFits > preferredFits ? alternate : S.nestDirection;
}
function prepackSavedOffcuts(rawItems, key, S, direction) {
  if (!S.useSavedOffcuts || !S.offcutLibrary?.length || !rawItems.length) {
    return { offcutSheets: [], remaining: rawItems };
  }
  const [matStr, thkStr, midStr] = key.split("@");
  const material = matStr;
  const thickness = parseFloat(thkStr);
  const groupMatId = midStr && midStr !== "def" ? midStr : defaultPlyId(S);
  const matching = S.offcutLibrary.filter((o) => {
    if (o.material !== material || Math.abs(o.thickness - thickness) > 0.05) return false;
    if (material === "plywood" || material === "back") {
      const offcutMatId = o.matId ?? defaultPlyId(S);
      return offcutMatId === groupMatId;
    }
    return true;
  }).sort((a, b) => b.w * b.h - a.w * a.h);
  if (!matching.length) return { offcutSheets: [], remaining: rawItems };
  const clr = S.partClearance || S.bitDiameter * 1.05;
  const allowRot = !S.grainLock;
  let remaining = [...rawItems];
  const offcutSheets = [];
  for (const offcut of matching) {
    if (!remaining.length) break;
    const transposed = direction === "Y";
    const oriented = orientItemsForSheet(remaining, offcut);
    const frameItems = transposed ? oriented.map((i) => ({ ...i, w: i.h, h: i.w })) : oriented;
    const rawW = transposed ? offcut.h : offcut.w;
    const rawH = transposed ? offcut.w : offcut.h;
    const frameS = {
      ...S,
      sheetW: rawW,
      sheetH: rawH,
      cncSimulation: transposed ? { ...S.cncSimulation, origin: transposeOrigin(S.cncSimulation.origin) } : S.cncSimulation
    };
    const { width: oSW, height: oSH } = usableSheetSize(rawW, rawH, frameS);
    if (oSW <= 20 || oSH <= 20) continue;
    const res = maxRectsPack(frameItems, oSW + clr, oSH + clr, "area_desc", "CP", allowRot, clr, 1, S.minOffcut, 0, 20, {
      sheetFirst: true,
      rotFirst: true
    });
    if (!res.sheets.length || !res.sheets[0].placed.length) continue;
    attachLargestOffcut(res.sheets, res.freeFinal, oSW, oSH, S.minOffcut);
    trimOffcutsToUsableSheet(res.sheets, oSW, oSH, S.minOffcut);
    if (!layoutIsValid(res.sheets, oSW, oSH)) continue;
    const sheet = res.sheets[0];
    sheet.key = key;
    sheet.material = material;
    sheet.matId = midStr && midStr !== "def" ? midStr : null;
    sheet.thickness = thickness;
    sheet.sheetW = offcut.w;
    sheet.sheetH = offcut.h;
    sheet.isOffcut = true;
    sheet.offcutId = offcut.id;
    sheet.strategy = "offcut-reuse";
    sheet.util = sheet.usedArea / (oSW * oSH);
    applySheetEdgeOffsets([sheet], frameS);
    if (transposed) {
      sheet.placed = sheet.placed.map((p) => ({ ...p, x: p.y, y: p.x, w: p.h, h: p.w }));
      sheet.offcuts = sheet.offcuts.map((o) => ({ ...o, x: o.y, y: o.x, w: o.h, h: o.w }));
    }
    optimizeSheetBottomLeftMargin(sheet, S);
    offcutSheets.push(sheet);
    remaining = res.unplaced.map((u) => ({
      part: u.part,
      w: u.part.w,
      h: u.part.h,
      canRotate: u.canRotate,
      baseRotated: false
    }));
  }
  return { offcutSheets, remaining };
}
function finalizeGroupWithOffcuts(g, offcutSheets, allItems) {
  if (!offcutSheets.length) return g;
  const sheets = [...offcutSheets, ...g.sheets].map((s, idx) => ({ ...s, index: idx }));
  const offcutArea = offcutSheets.reduce((a, s) => a + s.usedArea, 0);
  const offcutCount = offcutSheets.reduce((a, s) => a + s.placed.length, 0);
  const hasDeferred = (g.deferredParts?.length ?? 0) > 0;
  const totalArea = hasDeferred ? g.totalArea + offcutArea : allItems.reduce((a, i) => a + i.w * i.h, 0);
  const partCount = hasDeferred ? g.partCount + offcutCount : allItems.length;
  const avgUtil = sheets.length ? sheets.reduce((a, s) => a + s.util, 0) / sheets.length : 0;
  return {
    ...g,
    sheets,
    partCount,
    totalArea,
    avgUtil,
    strategy: g.sheets.length ? `${offcutSheets.length} offcut + ${g.strategy}` : `${offcutSheets.length} offcut`
  };
}
var DEFERRED_KICK_REASON = "Deferred to avoid opening an extra sheet";
var toDeferredParts = (items) => items.map((it) => ({
  name: it.part.name,
  cabName: it.part.cabName,
  w: it.part.w,
  h: it.part.h,
  material: it.part.material,
  thickness: it.part.thickness,
  reason: DEFERRED_KICK_REASON
}));
function layoutHasClearance(sheets, SW, SH, clr) {
  if (!layoutIsValid(sheets, SW, SH)) return false;
  const EPS2 = 0.05;
  const minSep = Math.max(0, clr - EPS2);
  if (minSep <= 0) return true;
  for (const s of sheets) {
    const p = s.placed;
    for (let i = 0; i < p.length; i++) {
      const a = p[i];
      for (let j = i + 1; j < p.length; j++) {
        const b = p[j];
        const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
        const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
        if (gapX < minSep && gapY < minSep) return false;
      }
    }
  }
  return true;
}
var isBetterKickCandidate = (a, b) => {
  if (!b) return true;
  if (Math.abs(a.packedKickArea - b.packedKickArea) > 0.5) return a.packedKickArea > b.packedKickArea;
  if (a.packedKicks.length !== b.packedKicks.length) return a.packedKicks.length > b.packedKicks.length;
  return a.maxOffcutArea > b.maxOffcutArea;
};
function buildKickPocketState(rawSheets, packW, packH, clr, minFreeSide) {
  const sheets = [];
  const frees = [];
  for (const src of rawSheets) {
    const cloned = {
      ...src,
      placed: src.placed.map((p) => ({ ...p })),
      offcuts: []
    };
    const free = [{ x: 0, y: 0, w: packW, h: packH }];
    for (const p of cloned.placed) {
      splitFreeRects(free, p.w + clr, p.h + clr, { x: p.x, y: p.y, w: p.w + clr, h: p.h + clr }, minFreeSide);
    }
    sheets.push(cloned);
    frees.push(free);
  }
  return { sheets, frees };
}
function finalizeKickFitCandidate(sheets, freeFinal, packedKicks, deferredKicks, SW, SH, clr, minOffcut, strategy) {
  attachLargestOffcut(sheets, freeFinal, SW, SH, minOffcut);
  trimOffcutsToUsableSheet(sheets, SW, SH, minOffcut);
  if (!layoutHasClearance(sheets, SW, SH, clr)) return null;
  const maxOffcutArea = sheets.reduce(
    (m, s) => s.offcuts.reduce((om, o) => Math.max(om, o.w * o.h), m),
    0
  );
  const packedKickArea = packedKicks.reduce((sum, it) => sum + it.w * it.h, 0);
  return {
    sheets,
    freeFinal,
    packedKicks,
    deferredKicks,
    packedKickArea,
    maxOffcutArea,
    strategy
  };
}
function pocketFillOrdered(rawSheets, orderedKicks, SW, SH, packW, packH, clr, allowRot, minOffcut, minFreeSide, strategy) {
  const { sheets, frees } = buildKickPocketState(rawSheets, packW, packH, clr, minFreeSide);
  const packedKicks = [];
  const deferredKicks = [];
  for (const it of orderedKicks) {
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate && Math.abs(it.w - it.h) > 0.1;
    const opts = canRot ? [false, true] : [false];
    let best = null;
    for (let si = 0; si < sheets.length; si++) {
      const free = frees[si];
      for (let fi = 0; fi < free.length; fi++) {
        const fr = free[fi];
        for (const rot of opts) {
          const w = rot ? ph : pw;
          const h = rot ? pw : ph;
          if (w > fr.w + 1e-6 || h > fr.h + 1e-6) continue;
          const dw = fr.w - w;
          const dh = fr.h - h;
          const exact = (dw < 1 ? 1 : 0) + (dh < 1 ? 1 : 0);
          const tinySliver = (dw > 0.5 && dw < 45 ? 1 : 0) + (dh > 0.5 && dh < 45 ? 1 : 0);
          const score = exact * 1e6 - tinySliver * 3e5 - Math.min(dw, dh) * 2500 - Math.max(dw, dh) * 40 - si * 200;
          if (!best || score > best.score) best = { si, fr, w, h, rot, score };
        }
      }
    }
    if (!best) {
      deferredKicks.push(it);
      continue;
    }
    const targetSheet = sheets[best.si];
    targetSheet.placed.push({
      part: it.part,
      x: best.fr.x,
      y: best.fr.y,
      w: best.w - clr,
      h: best.h - clr,
      rotated: Boolean(it.baseRotated) !== best.rot
    });
    targetSheet.usedArea += it.w * it.h;
    splitFreeRects(frees[best.si], best.w, best.h, best.fr, minFreeSide);
    packedKicks.push(it);
  }
  return finalizeKickFitCandidate(sheets, frees, packedKicks, deferredKicks, SW, SH, clr, minOffcut, strategy);
}
function pocketFillBestPair(rawSheets, kickItems, SW, SH, packW, packH, clr, allowRot, minOffcut, minFreeSide, mode, strategy) {
  const { sheets, frees } = buildKickPocketState(rawSheets, packW, packH, clr, minFreeSide);
  const avail = [...kickItems];
  const packedKicks = [];
  while (avail.length > 0) {
    let best = null;
    for (let ai = 0; ai < avail.length; ai++) {
      const it2 = avail[ai];
      const pw = it2.w + clr;
      const ph = it2.h + clr;
      const area = pw * ph;
      const canRot = allowRot && it2.canRotate && Math.abs(it2.w - it2.h) > 0.1;
      const opts = canRot ? [false, true] : [false];
      for (let si = 0; si < sheets.length; si++) {
        const free = frees[si];
        for (let fi = 0; fi < free.length; fi++) {
          const fr = free[fi];
          for (const rot of opts) {
            const w = rot ? ph : pw;
            const h = rot ? pw : ph;
            if (w > fr.w + 1e-6 || h > fr.h + 1e-6) continue;
            const dw = fr.w - w;
            const dh = fr.h - h;
            const exact = (dw < 1 ? 1 : 0) + (dh < 1 ? 1 : 0);
            const tinySliver = (dw > 0.5 && dw < 45 ? 1 : 0) + (dh > 0.5 && dh < 45 ? 1 : 0);
            let score;
            if (mode === "TIGHT") {
              score = exact * 1e6 - tinySliver * 4e5 + area * 0.9 - Math.min(dw, dh) * 1800 - Math.max(dw, dh) * 10;
            } else if (mode === "EXACT") {
              score = exact * 5e5 - Math.min(dw, dh) * 3500 - Math.max(dw, dh) * 200 + area * 0.25;
            } else if (mode === "AREA") {
              score = area + exact * 15e4 - Math.min(dw, dh) * 800;
            } else {
              score = -Math.min(dw, dh) * 5e3 + area * 0.15 + exact * 2e5 - (fr.y + h) * 15;
            }
            if (!best || score > best.score) best = { ai, si, fr, w, h, rot, score };
          }
        }
      }
    }
    if (!best) break;
    const it = avail[best.ai];
    const targetSheet = sheets[best.si];
    targetSheet.placed.push({
      part: it.part,
      x: best.fr.x,
      y: best.fr.y,
      w: best.w - clr,
      h: best.h - clr,
      rotated: Boolean(it.baseRotated) !== best.rot
    });
    targetSheet.usedArea += it.w * it.h;
    splitFreeRects(frees[best.si], best.w, best.h, best.fr, minFreeSide);
    packedKicks.push(it);
    avail.splice(best.ai, 1);
  }
  return finalizeKickFitCandidate(sheets, frees, packedKicks, avail, SW, SH, clr, minOffcut, strategy);
}
function fitBestToeKicksIntoMainSheets(mainGroup, mainItems, kickItems, S2, dir, dims, targetSheetCount, origS) {
  if (!mainGroup.sheets.length || targetSheetCount <= 0 || !kickItems.length) return null;
  const started = Date.now();
  const { width: SW, height: SH } = usableSheetSize(S2.sheetW, S2.sheetH, S2);
  const clr = S2.partClearance || S2.bitDiameter * 1.05;
  const packW = SW + clr;
  const packH = SH + clr;
  const allowRot = !S2.grainLock;
  const sheetArea = SW * SH;
  const minKickSide = Math.min(...kickItems.map((it) => Math.min(it.w, it.h) + clr));
  const minFreeSide = Math.max(4, Math.min(30, minKickSide - 0.1));
  const rawMainSheets = unapplySheetEdgeOffsets(mainGroup.sheets, S2);
  let best = null;
  const consider = (cand) => {
    if (!cand || cand.sheets.length > targetSheetCount) return;
    if (isBetterKickCandidate(cand, best)) best = cand;
  };
  const orders = [
    { name: "area_desc", items: [...kickItems].sort((a, b) => b.w * b.h - a.w * a.h || Math.max(b.w, b.h) - Math.max(a.w, a.h)) },
    { name: "area_asc", items: [...kickItems].sort((a, b) => a.w * a.h - b.w * b.h || Math.min(a.w, a.h) - Math.min(b.w, b.h)) },
    { name: "max_side_desc", items: [...kickItems].sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h) },
    { name: "min_side_desc", items: [...kickItems].sort((a, b) => Math.min(b.w, b.h) - Math.min(a.w, a.h) || b.w * b.h - a.w * a.h) },
    { name: "perim_desc", items: [...kickItems].sort((a, b) => b.w + b.h - (a.w + a.h) || b.w * b.h - a.w * a.h) }
  ];
  for (const order of orders) {
    consider(pocketFillOrdered(rawMainSheets, order.items, SW, SH, packW, packH, clr, allowRot, S2.minOffcut, minFreeSide, `kick-pocket/${order.name}`));
  }
  for (const mode of BEST_PAIR_MODES) {
    consider(pocketFillBestPair(rawMainSheets, kickItems, SW, SH, packW, packH, clr, allowRot, S2.minOffcut, minFreeSide, mode, `kick-bp/${mode}`));
  }
  const shuffles = kickItems.length <= 24 ? 16 : 8;
  for (let seed = 1; seed <= shuffles; seed++) {
    if (best && best.deferredKicks.length === 0) break;
    const shuffled = seededShuffle(kickItems, seed * 31 + 7);
    consider(pocketFillOrdered(rawMainSheets, shuffled, SW, SH, packW, packH, clr, allowRot, S2.minOffcut, minFreeSide, `kick-rand/${seed}`));
  }
  if (best && best.deferredKicks.length > 0 && Date.now() - started < 400) {
    const mainSet = new Set(mainItems);
    const mainSorted = [...mainItems].sort(SORTS.area_desc);
    const jointOrders = [orders[0], orders[2], orders[1]];
    for (const order of jointOrders) {
      if (Date.now() - started >= 450) break;
      const customOrder = [...mainSorted, ...order.items];
      for (const heur of ["CP", "BSSF"]) {
        const res = maxRectsPack(customOrder, packW, packH, "area_desc", heur, allowRot, clr, targetSheetCount, S2.minOffcut, 0, minFreeSide, {
          sheetFirst: true,
          customOrder
        });
        if (res.sheets.length > targetSheetCount) continue;
        const unplacedSet = new Set(res.unplaced);
        if (mainItems.some((m) => !mainSet.has(m) || unplacedSet.has(m))) continue;
        const packedKicks = kickItems.filter((k) => !unplacedSet.has(k));
        const deferredKicks = kickItems.filter((k) => unplacedSet.has(k));
        consider(finalizeKickFitCandidate(res.sheets, res.freeFinal, packedKicks, deferredKicks, SW, SH, clr, S2.minOffcut, `kick-joint/${order.name}/${heur}`));
      }
    }
    const curBest = best;
    if (curBest.deferredKicks.length > 0 && Date.now() - started < 450) {
      const sortedDeferred = [...curBest.deferredKicks].sort((a, b) => b.w * b.h - a.w * a.h);
      let trialPacked = [...curBest.packedKicks];
      let trialDeferred = [...sortedDeferred];
      for (const candidateKick of sortedDeferred) {
        if (Date.now() - started >= 550) break;
        const pool = [...mainItems, ...trialPacked, candidateKick];
        let fitRes = null;
        for (const mode of ["TIGHT", "EXACT", "AREA"]) {
          const r = bestPairSheetPack(pool, packW, packH, allowRot, clr, targetSheetCount, S2.minOffcut, mode, 2, 3);
          if (r.unplaced.length === 0 && r.sheets.length <= targetSheetCount) {
            fitRes = { sheets: r.sheets, freeFinal: r.freeFinal, strategy: `kick-joint-bp/${mode}` };
            break;
          }
        }
        if (fitRes) {
          const nextPacked = [...trialPacked, candidateKick];
          const nextDeferred = trialDeferred.filter((k) => k !== candidateKick);
          const built = finalizeKickFitCandidate(fitRes.sheets, fitRes.freeFinal, nextPacked, nextDeferred, SW, SH, clr, S2.minOffcut, fitRes.strategy);
          if (built) {
            trialPacked = nextPacked;
            trialDeferred = nextDeferred;
            consider(built);
          }
        }
      }
    }
  }
  if (!best) return null;
  const win = best;
  const [mat, thk, mid] = mainGroup.key.split("@");
  win.sheets.forEach((s, idx) => {
    s.key = mainGroup.key;
    s.material = mat;
    s.matId = mid && mid !== "def" ? mid : null;
    s.thickness = parseFloat(thk);
    s.sheetW = dims.w;
    s.sheetH = dims.h;
    s.index = idx;
    s.strategy = `${win.strategy}+kick-cap`;
    s.util = s.usedArea / sheetArea;
  });
  applySheetEdgeOffsets(win.sheets, S2);
  const deferredParts = toDeferredParts(win.deferredKicks);
  const group = {
    key: mainGroup.key,
    material: mat,
    matId: mid && mid !== "def" ? mid : null,
    thickness: parseFloat(thk),
    sheets: win.sheets,
    partCount: mainItems.length + win.packedKicks.length,
    totalArea: mainItems.reduce((a, i) => a + i.w * i.h, 0) + win.packedKickArea,
    avgUtil: win.sheets.length ? win.sheets.reduce((a, s) => a + s.util, 0) / win.sheets.length : 0,
    unplaced: 0,
    unplacedParts: [],
    deferredParts,
    kickCapSheetsSaved: 0,
    strategy: `${mainGroup.strategy}+kick-cap [${dir}]`,
    clampAxis: dir
  };
  if (dir === "Y") untransposeGroup(group);
  optimizeSheetsBottomLeft(group.sheets, origS);
  return {
    group,
    packedKickArea: win.packedKickArea,
    packedKickCount: win.packedKicks.length,
    deferredCount: win.deferredKicks.length
  };
}
function makeFrameSettings(S, dims, dir) {
  const S2 = { ...S, sheetW: dims.w, sheetH: dims.h };
  if (dir === "Y") {
    S2.sheetW = dims.h;
    S2.sheetH = dims.w;
    S2.cncSimulation = { ...S.cncSimulation, origin: transposeOrigin(S.cncSimulation.origin) };
  }
  return S2;
}
function pickBetterGroup(g, alt) {
  const gSize = placedSizeScore(g.unplaced, g.sheets);
  const aSize = placedSizeScore(alt.unplaced, alt.sheets);
  const gBestOff = g.sheets.reduce((m, s) => s.offcuts.reduce((om, o) => Math.max(om, o.w * o.h), m), 0);
  const aBestOff = alt.sheets.reduce((m, s) => s.offcuts.reduce((om, o) => Math.max(om, o.w * o.h), m), 0);
  const betterAlt = alt.unplaced < g.unplaced || alt.unplaced === g.unplaced && (alt.sheets.length < g.sheets.length || alt.sheets.length === g.sheets.length && (aSize > gSize + 1 || Math.abs(aSize - gSize) <= 1 && (aBestOff > gBestOff + 1 || Math.abs(aBestOff - gBestOff) <= 1 && alt.avgUtil > g.avgUtil + 1e-4)));
  return betterAlt ? alt : g;
}
function nestParts(parts, S) {
  if (parts.length > 0) {
    const cKey = nestCacheKey(parts, S);
    const cached = NEST_RESULT_CACHE.get(cKey);
    if (cached) {
      NEST_RESULT_CACHE.delete(cKey);
      NEST_RESULT_CACHE.set(cKey, cached);
      return cloneNestGroups(cached);
    }
  }
  const out = [];
  groupParts(parts, S).forEach((plist, key) => {
    const dims = dimsForGroup(key, S);
    const clr = S.partClearance || S.bitDiameter * 1.05;
    const rawItems = padItemsForSlideGroove(expand(plist, S), clr);
    const orientedForStock = orientItemsForSheet(rawItems, dims);
    const direction = chooseNestDirection(orientedForStock, dims, S);
    const { offcutSheets, remaining } = prepackSavedOffcuts(rawItems, key, S, direction);
    const remainingOriented = orientItemsForSheet(remaining, dims);
    const runRaw = (itemsList, dir) => {
      const itemsInFrame = dir === "Y" ? itemsList.map((i) => ({ ...i, w: i.h, h: i.w })) : itemsList;
      const S2 = makeFrameSettings(S, dims, dir);
      const res = nestGroupSync(itemsInFrame, key, S2);
      res.clampAxis = dir;
      return { group: res, S2 };
    };
    const finalizeDir = (raw) => {
      const res = raw.group;
      res.sheets.forEach((s) => {
        s.sheetW = dims.w;
        s.sheetH = dims.h;
      });
      if (res.clampAxis === "Y") untransposeGroup(res);
      optimizeSheetsBottomLeft(res.sheets, S);
      return res;
    };
    let g;
    if (remainingOriented.length === 0 && offcutSheets.length > 0) {
      const [mat, thk, mid] = key.split("@");
      g = {
        key,
        material: mat,
        matId: mid && mid !== "def" ? mid : null,
        thickness: parseFloat(thk),
        sheets: [],
        partCount: 0,
        totalArea: 0,
        avgUtil: 0,
        unplaced: 0,
        unplacedParts: [],
        strategy: "offcut-reuse",
        clampAxis: direction
      };
    } else {
      const altDir = direction === "X" ? "Y" : "X";
      const canCapKicks = S.kickInNesting !== false && S.kickFitExistingSheets !== false;
      const mainOriented = canCapKicks ? remainingOriented.filter((it) => !isToeKickPart(it.part)) : [];
      const kickOriented = canCapKicks ? remainingOriented.filter((it) => isToeKickPart(it.part)) : [];
      if (canCapKicks && mainOriented.length > 0 && kickOriented.length > 0) {
        const dirsToTry = [direction];
        if (fitsInDirection(mainOriented, dims, S, altDir) > 0) dirsToTry.push(altDir);
        let bestMainRaw = null;
        let bestCapped = null;
        let bestMainSheets = Infinity;
        for (const dir of dirsToTry) {
          const mainRaw = runRaw(mainOriented, dir);
          if (!mainRaw.group.sheets.length) continue;
          const mUnplaced = mainRaw.group.unplaced;
          const bestUnplaced = bestMainRaw ? bestMainRaw.group.unplaced : Infinity;
          if (mUnplaced > bestUnplaced) continue;
          if (mUnplaced === bestUnplaced && mainRaw.group.sheets.length > bestMainSheets) continue;
          if (!bestMainRaw || mUnplaced < bestUnplaced || mainRaw.group.sheets.length < bestMainSheets) {
            bestMainRaw = { group: mainRaw.group, S2: mainRaw.S2, dir };
            bestMainSheets = mainRaw.group.sheets.length;
            bestCapped = null;
          }
          const mainItemsFrame = dir === "Y" ? mainOriented.map((i) => ({ ...i, w: i.h, h: i.w })) : mainOriented;
          const kickItemsFrame = dir === "Y" ? kickOriented.map((i) => ({ ...i, w: i.h, h: i.w })) : kickOriented;
          const capped = fitBestToeKicksIntoMainSheets(
            mainRaw.group,
            mainItemsFrame,
            kickItemsFrame,
            mainRaw.S2,
            dir,
            dims,
            mainRaw.group.sheets.length,
            S
          );
          if (!capped) continue;
          const betterCap = !bestCapped || capped.packedKickArea > bestCapped.packedKickArea + 0.5 || Math.abs(capped.packedKickArea - bestCapped.packedKickArea) <= 0.5 && capped.packedKickCount > bestCapped.packedKickCount;
          if (betterCap) bestCapped = capped;
        }
        if (bestCapped) {
          if (bestCapped.deferredCount > 0) {
            const usableBase = usableSheetSize(dims.w, dims.h, S);
            const allRealArea = remainingOriented.reduce((sum, it) => sum + it.w * it.h, 0);
            const minExtra = Math.max(
              1,
              Math.ceil(allRealArea / Math.max(1, usableBase.width * usableBase.height) - 1e-6) - bestCapped.group.sheets.length
            );
            bestCapped.group.kickCapSheetsSaved = minExtra;
          } else {
            bestCapped.group.kickCapSheetsSaved = 0;
          }
          g = bestCapped.group;
        } else if (bestMainRaw) {
          const fallbackGroup = finalizeDir({ group: bestMainRaw.group, S2: bestMainRaw.S2 });
          fallbackGroup.deferredParts = toDeferredParts(kickOriented);
          fallbackGroup.kickCapSheetsSaved = 1;
          g = fallbackGroup;
        } else {
          g = finalizeDir(runRaw(remainingOriented, direction));
        }
      } else {
        const canRunAlt = fitsInDirection(remainingOriented, dims, S, altDir) > 0;
        g = finalizeDir(runRaw(remainingOriented, direction));
        if (canRunAlt) {
          const alt = finalizeDir(runRaw(remainingOriented, altDir));
          g = pickBetterGroup(g, alt);
        }
      }
      if (!g.strategy.endsWith("]")) g.strategy = `${g.strategy} [${g.clampAxis}]`;
    }
    g = unpadGroupSlideGrooves(finalizeGroupWithOffcuts(g, offcutSheets, rawItems), S);
    optimizeGroupPolygonInterlock(g, S);
    alignSheetsAfterNest(g.sheets, S);
    g = fillQarnawiSpareToeKicks(g, S);
    out.push(stampGroupInstanceKeys(g));
  });
  out.sort((a, b) => a.key.localeCompare(b.key));
  primeNestCache(parts, S, out);
  return out;
}
var QARNAWI_SPARE_METHOD_ID = "method-mohammad-qarnawi";
var SPARE_TOE_KICK_DEFAULT_WIDTH_MM = 100;
var SPARE_TOE_KICK_WIDTH_MM = 115;
var SPARE_TOE_KICK_MIN_LEN_MM = 400;
function resolveSpareToeKickWidthMm(S) {
  const raw = Number(S.spareKickWidthMm);
  if (Number.isFinite(raw) && raw >= 40 && raw <= 300) {
    return Math.round(raw * 10) / 10;
  }
  return S.activeMethodId === QARNAWI_SPARE_METHOD_ID ? SPARE_TOE_KICK_WIDTH_MM : SPARE_TOE_KICK_DEFAULT_WIDTH_MM;
}
function isSpareToeKickFillEnabled(S) {
  if (S.spareKickFillEnabled === false) return false;
  if (S.spareKickFillEnabled === void 0 && S.activeMethodId === QARNAWI_SPARE_METHOD_ID && S.qarnawiSpareKick115Fill === false) {
    return false;
  }
  return true;
}
function isSpareToeKickPart(part) {
  return part.cabId === "spare:qarnawi-kick-115" || part.cabId.startsWith("spare:toe-kick");
}
function rectsOverlapWithGap(a, b, gap) {
  return a.x < b.x + b.w + gap - 1e-3 && a.x + a.w + gap > b.x + 1e-3 && a.y < b.y + b.h + gap - 1e-3 && a.y + a.h + gap > b.y + 1e-3;
}
function fillQarnawiSpareToeKicks(group, S) {
  if (!isSpareToeKickFillEnabled(S)) return group;
  if (group.material !== "plywood" || !group.sheets.length) return group;
  const clr = Math.max(0, S.partClearance || (S.bitDiameter ? S.bitDiameter * 1.05 : 4.01));
  const origin = S.cncSimulation?.origin ?? "bottom-left";
  const clampAxis = group.clampAxis ?? (S.nestDirection === "Y" ? "Y" : "X");
  const margins = nestSheetEdgeMargins(S.sheetMargin ?? 0, clr, origin, clampAxis, S.bitDiameter);
  const margin = Math.max(0, S.sheetMargin ?? 0);
  const stripW = resolveSpareToeKickWidthMm(S);
  const minLen = SPARE_TOE_KICK_MIN_LEN_MM;
  const spareCabId = S.activeMethodId === QARNAWI_SPARE_METHOD_ID ? "spare:qarnawi-kick-115" : "spare:toe-kick";
  let groupSpareCount = 0;
  const nextSheets = group.sheets.map((sheet) => {
    const minX = Math.max(0, margins.left - margin);
    const minY = Math.max(0, margins.bottom - margin);
    const maxX = sheet.sheetW - margin - margins.right;
    const maxY = sheet.sheetH - margin - margins.top;
    if (maxX - minX < stripW || maxY - minY < stripW) return sheet;
    const freeRects = [{ x: minX, y: minY, w: maxX - minX, h: maxY - minY }];
    for (const p of sheet.placed) {
      const ex = Math.max(minX, p.x - clr);
      const ey = Math.max(minY, p.y - clr);
      const er = Math.min(maxX, p.x + p.w + clr);
      const et = Math.min(maxY, p.y + p.h + clr);
      if (er > ex && et > ey) {
        splitFreeRects(freeRects, er - ex, et - ey, { x: ex, y: ey, w: er - ex, h: et - ey }, stripW);
      }
      if (!freeRects.length || freeRects.length > 600) break;
    }
    const allPlaced = sheet.placed.slice();
    const added = [];
    const polyCache = allPlaced.map((p) => isNonRectPolygonPart(p.part) ? { placed: p, poly: placedPolyPoints(p) } : null);
    const stripCollides = (px, py, pw, ph) => {
      if (px < minX - 1e-3 || py < minY - 1e-3 || px + pw > maxX + 1e-3 || py + ph > maxY + 1e-3) return true;
      const candBox = { x: px, y: py, w: pw, h: ph };
      let candPoly = null;
      for (let i = 0; i < allPlaced.length; i++) {
        const existing = allPlaced[i];
        if (!rectsOverlapWithGap(candBox, existing, clr)) continue;
        const pc = polyCache[i];
        if (!pc) return true;
        if (!candPoly) {
          candPoly = [
            [px, py],
            [px + pw, py],
            [px + pw, py + ph],
            [px, py + ph]
          ];
        }
        if (!polygonsClear(candPoly, pc.poly, Math.max(0, clr), void 0, void 0, 0.02)) {
          return true;
        }
      }
      return false;
    };
    const makeSparePlaced = (px, py, pw, ph, stripLen, horizontal) => {
      const sparePart = {
        cabId: spareCabId,
        cabName: `Spare ${stripW}mm`,
        name: `Toe Kick Spare ${stripW}x${stripLen}`,
        w: stripLen,
        h: stripW,
        qty: 1,
        thickness: sheet.thickness,
        material: "plywood",
        matId: sheet.matId ?? void 0,
        band: { top: false, bottom: false, left: false, right: false },
        shape: "rect",
        outline: [],
        grain: Boolean(S.grainLock),
        holes: [],
        grooves: [],
        note: `Spare ${stripW}mm toe-kick strip filled from sheet remnant`
      };
      return {
        part: sparePart,
        x: Number(px.toFixed(2)),
        y: Number(py.toFixed(2)),
        w: pw,
        h: ph,
        rotated: !horizontal
      };
    };
    for (let guard = 0; guard < 120 && freeRects.length > 0; guard++) {
      let best = null;
      for (const fr2 of freeRects) {
        if (fr2.w + 1e-3 < stripW || fr2.h + 1e-3 < stripW) continue;
        if (fr2.w >= minLen && fr2.h >= stripW) {
          const len = Math.floor(fr2.w);
          const count = Math.max(1, Math.floor((fr2.h + clr) / (stripW + clr)));
          const score = count * len;
          if (!best || score > best.score || score === best.score && len > best.len) {
            best = { rect: fr2, horizontal: true, len, count, score };
          }
        }
        if (!S.grainLock && fr2.h >= minLen && fr2.w >= stripW) {
          const len = Math.floor(fr2.h);
          const count = Math.max(1, Math.floor((fr2.w + clr) / (stripW + clr)));
          const score = count * len;
          if (!best || score > best.score || score === best.score && len > best.len) {
            best = { rect: fr2, horizontal: false, len, count, score };
          }
        }
      }
      if (!best) break;
      const fr = best.rect;
      const stripLen = best.len;
      let placedAny = false;
      for (let i = 0; i < best.count; i++) {
        const px = best.horizontal ? fr.x : fr.x + i * (stripW + clr);
        const py = best.horizontal ? fr.y + i * (stripW + clr) : fr.y;
        const pw = best.horizontal ? stripLen : stripW;
        const ph = best.horizontal ? stripW : stripLen;
        if (stripCollides(px, py, pw, ph)) continue;
        const pp = makeSparePlaced(px, py, pw, ph, stripLen, best.horizontal);
        allPlaced.push(pp);
        polyCache.push(null);
        added.push(pp);
        placedAny = true;
        const ex = Math.max(minX, pp.x - clr);
        const ey = Math.max(minY, pp.y - clr);
        const er = Math.min(maxX, pp.x + pp.w + clr);
        const et = Math.min(maxY, pp.y + pp.h + clr);
        splitFreeRects(freeRects, er - ex, et - ey, { x: ex, y: ey, w: er - ex, h: et - ey }, stripW);
      }
      if (!placedAny) {
        const idx = freeRects.indexOf(fr);
        if (idx >= 0) freeRects.splice(idx, 1);
      }
    }
    const hasPolyOnSheet = polyCache.some(Boolean);
    if (hasPolyOnSheet) {
      const maxPolyStripAt = (px, py, horizontal) => {
        const maxPossible = Math.floor(horizontal ? maxX - px : maxY - py);
        if (maxPossible < minLen) return 0;
        const pw0 = horizontal ? minLen : stripW;
        const ph0 = horizontal ? stripW : minLen;
        if (stripCollides(px, py, pw0, ph0)) return 0;
        let lo = minLen;
        let hi = maxPossible;
        for (let iter = 0; iter < 12 && hi - lo > 1; iter++) {
          const mid = Math.floor((lo + hi) / 2);
          const pw = horizontal ? mid : stripW;
          const ph = horizontal ? stripW : mid;
          if (!stripCollides(px, py, pw, ph)) lo = mid;
          else hi = mid - 1;
        }
        return !stripCollides(px, py, horizontal ? hi : stripW, horizontal ? stripW : hi) ? hi : lo;
      };
      for (let guard = 0; guard < 24; guard++) {
        const anchors = [];
        const seenA = /* @__PURE__ */ new Set();
        const pushA = (ax, ay) => {
          const cx = Math.max(minX, Math.min(maxX - stripW, Math.round(ax)));
          const cy = Math.max(minY, Math.min(maxY - stripW, Math.round(ay)));
          const key = `${Math.round(cx / 10)},${Math.round(cy / 10)}`;
          if (seenA.has(key)) return;
          seenA.add(key);
          anchors.push([cx, cy]);
        };
        for (let i = 0; i < polyCache.length; i++) {
          const pc = polyCache[i];
          if (!pc) continue;
          const pb = polyBounds(pc.poly);
          const step = Math.max(40, Math.round(stripW * 0.65));
          for (let gx = pb.minX; gx <= pb.maxX - stripW; gx += step) {
            for (let gy = pb.minY; gy <= pb.maxY - stripW; gy += step) {
              pushA(gx, gy);
            }
          }
          for (let vi = 0; vi < pc.poly.length; vi++) {
            const [x1, y1] = pc.poly[vi];
            const [x2, y2] = pc.poly[(vi + 1) % pc.poly.length];
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = Math.hypot(dx, dy);
            if (len < 20) continue;
            const nx = dy / len;
            const ny = -dx / len;
            for (const sign of [1, -1]) {
              for (const t of [0, 0.35, 0.65, 1]) {
                const bx = x1 + dx * t + nx * (clr + 1) * sign;
                const by = y1 + dy * t + ny * (clr + 1) * sign;
                pushA(bx, by);
                pushA(bx - stripW, by);
                pushA(bx, by - stripW);
              }
            }
          }
        }
        for (const a of added) {
          pushA(a.x, a.y + a.h + clr);
          pushA(a.x + a.w + clr, a.y);
          pushA(a.x, a.y - stripW - clr);
          pushA(a.x - stripW - clr, a.y);
        }
        let bestPoly = null;
        for (const [ax, ay] of anchors) {
          const hLen = maxPolyStripAt(ax, ay, true);
          if (hLen >= minLen && (!bestPoly || hLen > bestPoly.len)) {
            bestPoly = { px: ax, py: ay, pw: hLen, ph: stripW, len: hLen, horizontal: true };
          }
          if (!S.grainLock) {
            const vLen = maxPolyStripAt(ax, ay, false);
            if (vLen >= minLen && (!bestPoly || vLen > bestPoly.len)) {
              bestPoly = { px: ax, py: ay, pw: stripW, ph: vLen, len: vLen, horizontal: false };
            }
          }
        }
        if (!bestPoly) break;
        const pp = makeSparePlaced(bestPoly.px, bestPoly.py, bestPoly.pw, bestPoly.ph, bestPoly.len, bestPoly.horizontal);
        allPlaced.push(pp);
        polyCache.push(null);
        added.push(pp);
        const ex = Math.max(minX, pp.x - clr);
        const ey = Math.max(minY, pp.y - clr);
        const er = Math.min(maxX, pp.x + pp.w + clr);
        const et = Math.min(maxY, pp.y + pp.h + clr);
        splitFreeRects(freeRects, er - ex, et - ey, { x: ex, y: ey, w: er - ex, h: et - ey }, stripW);
      }
    }
    if (!added.length) return sheet;
    groupSpareCount += added.length;
    const addedArea = added.reduce((sum, p) => sum + p.w * p.h, 0);
    const nextUsedArea = sheet.usedArea + addedArea;
    const sheetArea = Math.max(1, sheet.sheetW * sheet.sheetH);
    const remainingOffcuts = freeRects.filter((r) => r.w >= S.minOffcut && r.h >= S.minOffcut).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 1).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h }));
    return {
      ...sheet,
      placed: allPlaced,
      usedArea: nextUsedArea,
      util: Math.min(1, nextUsedArea / sheetArea),
      offcuts: remainingOffcuts.length ? remainingOffcuts : sheet.offcuts.filter((o) => !added.some((a) => rectsOverlapWithGap(o, a, clr))),
      spareKickCount: added.length,
      spareKickWidthMm: stripW
    };
  });
  if (!groupSpareCount || nextSheets.length !== group.sheets.length) return group;
  const totalArea = nextSheets.reduce((s, sh) => s + sh.usedArea, 0);
  const totalSheetArea = nextSheets.reduce((s, sh) => s + Math.max(1, sh.sheetW * sh.sheetH), 0);
  return {
    ...group,
    sheets: nextSheets,
    totalArea,
    avgUtil: totalSheetArea > 0 ? Math.min(1, totalArea / totalSheetArea) : group.avgUtil,
    partCount: group.partCount + groupSpareCount,
    spareKickCount: groupSpareCount,
    spareKickWidthMm: stripW
  };
}
function largestFreeRectInBounds(placed, minX, minY, maxX, maxY, minSide) {
  const w = maxX - minX;
  const h = maxY - minY;
  if (w < minSide || h < minSide) return null;
  const freeRects = [{ x: minX, y: minY, w, h }];
  for (const p of placed) {
    splitFreeRects(freeRects, p.w, p.h, { x: p.x, y: p.y, w: p.w, h: p.h }, minSide);
    if (!freeRects.length || freeRects.length > 250) return null;
  }
  return freeRects.reduce(
    (best, rect) => rect.w >= minSide && rect.h >= minSide && (!best || rect.w * rect.h > best.w * best.h) ? { ...rect } : best,
    null
  );
}
function refreshSheetOffcutsInBounds(sheet, dx, dy, minX, minY, maxX, maxY, minSide) {
  const shiftedClipped = sheet.offcuts.flatMap((o) => {
    const left = Math.max(minX, o.x + dx);
    const bottom = Math.max(minY, o.y + dy);
    const right = Math.min(maxX, o.x + o.w + dx);
    const top = Math.min(maxY, o.y + o.h + dy);
    const w = right - left;
    const h = top - bottom;
    return w >= minSide && h >= minSide ? [{ x: left, y: bottom, w, h }] : [];
  });
  const shiftedArea = shiftedClipped.reduce((m, o) => Math.max(m, o.w * o.h), 0);
  const recomputed = sheet.placed.length <= 40 ? largestFreeRectInBounds(sheet.placed, minX, minY, maxX, maxY, minSide) : null;
  const recomputedArea = recomputed ? recomputed.w * recomputed.h : 0;
  if (recomputed && recomputedArea > shiftedArea) {
    sheet.offcuts = [recomputed];
  } else {
    sheet.offcuts = shiftedClipped;
  }
}
function tryRepackSingleSheetWithEdges(sheet, W, H, leftEdge, rightEdge, bottomEdge, topEdge, S) {
  if (!sheet.placed.length) return null;
  const availW = W - leftEdge - rightEdge;
  const availH = H - bottomEdge - topEdge;
  if (availW <= 1 || availH <= 1) return null;
  const allowRot = !S.grainLock;
  const sheetItems = sheet.placed.map((placed) => {
    const solidPlywood = placed.part.material === "plywood" && plyMaterialById(S, placed.part.matId ?? null).solid === true;
    const canRotate = !S.grainLock && !placed.part.grain && (solidPlywood || !placed.part.noRotate);
    return {
      part: placed.part,
      w: placed.w,
      h: placed.h,
      canRotate,
      baseRotated: placed.rotated
    };
  });
  for (const it of sheetItems) {
    const rotOk = allowRot && it.canRotate && it.h <= availW + 1e-6 && it.w <= availH + 1e-6;
    const straightOk = it.w <= availW + 1e-6 && it.h <= availH + 1e-6;
    if (!straightOk && !rotOk) return null;
  }
  const clr = S.partClearance || S.bitDiameter * 1.05;
  const packW = availW + clr;
  const packH = availH + clr;
  const dx = leftEdge - S.sheetMargin;
  const dy = bottomEdge - S.sheetMargin;
  let best = null;
  const consider = (res) => {
    if (res.unplaced.length > 0 || res.sheets.length !== 1) return;
    attachLargestOffcut(res.sheets, res.freeFinal, availW, availH, S.minOffcut);
    trimOffcutsToUsableSheet(res.sheets, availW, availH, S.minOffcut);
    if (!layoutIsValid(res.sheets, availW, availH)) return;
    const cand = res.sheets[0];
    if (!cand || cand.placed.length !== sheetItems.length) return;
    const maxArea = cand.offcuts.reduce((m, o) => Math.max(m, o.w * o.h), 0);
    if (!best || maxArea > best.maxOffcutArea) {
      best = {
        placed: cand.placed.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
        offcuts: cand.offcuts.map((o) => ({ ...o, x: o.x + dx, y: o.y + dy })),
        maxOffcutArea: maxArea
      };
    }
  };
  const smartRotOpts = allowRot ? [false, true] : [false];
  for (const rf of smartRotOpts) {
    for (const sort of CORE_MR_SORTS) {
      for (const heur of SMART_HEUR) {
        consider(maxRectsPack(sheetItems, packW, packH, sort, heur, allowRot, clr, 1, S.minOffcut, 0, 20, { sheetFirst: true, rotFirst: rf }));
      }
    }
  }
  for (const sort of MR_SORTS) {
    for (const sp of GUILLOTINE_SPLITS) {
      consider(guillotinePack(sheetItems, packW, packH, sort, sp, allowRot, clr, 1, S.minOffcut));
    }
  }
  if (!best) {
    for (const heur of REMNANT_HEURISTICS) {
      for (let seed = 1; seed <= 16; seed++) {
        consider(maxRectsPack(sheetItems, packW, packH, "area_desc", heur, allowRot, clr, 1, S.minOffcut, seed, 10));
        if (best) break;
      }
      if (best) break;
    }
  }
  return best;
}
function optimizeSheetBottomLeftMargin(sheet, S) {
  if (!sheet.placed.length) return;
  const W = sheet.sheetW || S.sheetW;
  const H = sheet.sheetH || S.sheetH;
  const bitSafe = typeof S.bitDiameter === "number" && Number.isFinite(S.bitDiameter) && S.bitDiameter > 0 ? Number((S.bitDiameter + 0.01).toFixed(2)) : 0;
  const minEdge = Math.max(NEST_OTHER_EDGE_CLEARANCE, S.sheetMargin, bitSafe);
  const targetEdge = Math.max(NEST_BOTTOM_LEFT_TARGET_MARGIN, minEdge);
  const shiftFarEdge = Number((minEdge + NEST_SHIFT_HEADROOM_MM).toFixed(2));
  const minBoundX = minEdge - S.sheetMargin;
  const minBoundY = minEdge - S.sheetMargin;
  const maxBoundX = W - minEdge - S.sheetMargin;
  const maxBoundY = H - minEdge - S.sheetMargin;
  const targetX = targetEdge - S.sheetMargin;
  const targetY = targetEdge - S.sheetMargin;
  const maxShiftBoundX = W - shiftFarEdge - S.sheetMargin;
  const maxShiftBoundY = H - shiftFarEdge - S.sheetMargin;
  const EPS2 = 1e-4;
  const shiftInPlace = (dx, dy) => {
    if (Math.abs(dx) <= 1e-6 && Math.abs(dy) <= 1e-6) return;
    sheet.placed = sheet.placed.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }));
    refreshSheetOffcutsInBounds(sheet, dx, dy, minBoundX, minBoundY, maxBoundX, maxBoundY, S.minOffcut);
  };
  let curMinX = Infinity;
  let curMaxX = -Infinity;
  let curMinY = Infinity;
  let curMaxY = -Infinity;
  for (const p of sheet.placed) {
    if (p.x < curMinX) curMinX = p.x;
    if (p.x + p.w > curMaxX) curMaxX = p.x + p.w;
    if (p.y < curMinY) curMinY = p.y;
    if (p.y + p.h > curMaxY) curMaxY = p.y + p.h;
  }
  const needDx = Math.max(0, targetX - curMinX);
  const needDy = Math.max(0, targetY - curMinY);
  const slackX = Math.max(0, maxBoundX - curMaxX);
  const slackY = Math.max(0, maxBoundY - curMaxY);
  if (needDx <= slackX + EPS2 && needDy <= slackY + EPS2 && curMaxX + Math.min(needDx, slackX) <= maxShiftBoundX + EPS2 && curMaxY + Math.min(needDy, slackY) <= maxShiftBoundY + EPS2) {
    shiftInPlace(Math.min(needDx, slackX), Math.min(needDy, slackY));
    return;
  }
  const repackedHeadroomBoth = tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, shiftFarEdge, targetEdge, shiftFarEdge, S);
  if (repackedHeadroomBoth) {
    sheet.placed = repackedHeadroomBoth.placed;
    sheet.offcuts = repackedHeadroomBoth.offcuts;
    refreshSheetOffcutsInBounds(sheet, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S.minOffcut);
    return;
  }
  const repackedHeadroomX = tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, shiftFarEdge, targetEdge, minEdge, S) ?? tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, shiftFarEdge, minEdge, minEdge, S);
  if (repackedHeadroomX) {
    sheet.placed = repackedHeadroomX.placed;
    sheet.offcuts = repackedHeadroomX.offcuts;
    refreshSheetOffcutsInBounds(sheet, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S.minOffcut);
    return;
  }
  const repackedHeadroomY = tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, minEdge, targetEdge, shiftFarEdge, S) ?? tryRepackSingleSheetWithEdges(sheet, W, H, minEdge, minEdge, targetEdge, shiftFarEdge, S);
  if (repackedHeadroomY) {
    sheet.placed = repackedHeadroomY.placed;
    sheet.offcuts = repackedHeadroomY.offcuts;
    refreshSheetOffcutsInBounds(sheet, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S.minOffcut);
    return;
  }
  if (needDx <= slackX + EPS2 && needDy <= slackY + EPS2) {
    shiftInPlace(Math.min(needDx, slackX), Math.min(needDy, slackY));
    return;
  }
  const repackedTightBoth = tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, minEdge, targetEdge, minEdge, S);
  if (repackedTightBoth) {
    sheet.placed = repackedTightBoth.placed;
    sheet.offcuts = repackedTightBoth.offcuts;
    refreshSheetOffcutsInBounds(sheet, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S.minOffcut);
    return;
  }
  if (needDx > slackX + EPS2 && needDy > slackY + EPS2) {
    const repackedX = tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, minEdge, minEdge, minEdge, S);
    const repackedY = tryRepackSingleSheetWithEdges(sheet, W, H, minEdge, minEdge, targetEdge, minEdge, S);
    const chosen = repackedY ?? repackedX;
    if (chosen) {
      sheet.placed = chosen.placed;
      sheet.offcuts = chosen.offcuts;
      refreshSheetOffcutsInBounds(sheet, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S.minOffcut);
      curMinX = Math.min(...sheet.placed.map((p) => p.x));
      curMaxX = Math.max(...sheet.placed.map((p) => p.x + p.w));
      curMinY = Math.min(...sheet.placed.map((p) => p.y));
      curMaxY = Math.max(...sheet.placed.map((p) => p.y + p.h));
      const remDx = Math.min(Math.max(0, targetX - curMinX), Math.max(0, maxBoundX - curMaxX));
      const remDy = Math.min(Math.max(0, targetY - curMinY), Math.max(0, maxBoundY - curMaxY));
      shiftInPlace(remDx, remDy);
      return;
    }
  }
  shiftInPlace(Math.min(needDx, slackX), Math.min(needDy, slackY));
}
function optimizeSheetsBottomLeft(sheets, S) {
  sheets.forEach((sheet) => optimizeSheetBottomLeftMargin(sheet, S));
}
function optimizeGroupPolygonInterlock(group, S) {
  if (!group.sheets.length) return;
  const hasPoly = group.sheets.some((s) => s.placed.some((p) => isNonRectPolygonPart(p.part)));
  if (!hasPoly) return;
  const baseMargin = Math.max(0, S.sheetMargin ?? 0);
  const clr = Math.max(0, S.partClearance || S.bitDiameter * 1.05);
  const allowRot = !S.grainLock;
  const canRotatePart = (part) => {
    const solidPlywood = part.material === "plywood" && plyMaterialById(S, part.matId ?? null).solid === true;
    return !S.grainLock && !part.grain && (solidPlywood || S.ignoreNoRotate === true || !part.noRotate);
  };
  const sampleSheet = group.sheets[0];
  const W = sampleSheet.sheetW || S.sheetW;
  const H = sampleSheet.sheetH || S.sheetH;
  const cutParams = resolveSheetCutParams(sampleSheet, S);
  const bitSafe = typeof cutParams.bitMm === "number" && Number.isFinite(cutParams.bitMm) && cutParams.bitMm > 0 ? Number((cutParams.bitMm + 0.01).toFixed(2)) : 0;
  const minEdge = Math.max(NEST_OTHER_EDGE_CLEARANCE, cutParams.marginMm, bitSafe);
  const minBoundX = minEdge - baseMargin;
  const minBoundY = minEdge - baseMargin;
  const maxBoundX = W - minEdge - baseMargin;
  const maxBoundY = H - minEdge - baseMargin;
  const hasValidOriginal = verifySheetsPolygonClear(group.sheets, minBoundX, minBoundY, maxBoundX, maxBoundY, clr, 0.05);
  let changed = false;
  if (group.sheets.length >= 2) {
    const compacted = compactSheetsWithPolygonInterlock(
      group.sheets,
      minBoundX,
      minBoundY,
      maxBoundX,
      maxBoundY,
      clr,
      allowRot,
      canRotatePart
    );
    if (compacted.changed && compacted.sheets.length <= group.sheets.length && verifySheetsPolygonClear(compacted.sheets, minBoundX, minBoundY, maxBoundX, maxBoundY, clr, 0.03)) {
      group.sheets = compacted.sheets;
      changed = true;
    }
  }
  const repacked = repackGroupWithPolygons(
    group.sheets,
    minBoundX,
    minBoundY,
    maxBoundX,
    maxBoundY,
    clr,
    allowRot,
    canRotatePart,
    { allowExtraSheetsIfInvalid: !hasValidOriginal }
  );
  if (repacked && repacked.length > 0 && repacked.length <= group.sheets.length && verifySheetsPolygonClear(repacked, minBoundX, minBoundY, maxBoundX, maxBoundY, clr, 0.03)) {
    group.sheets = repacked;
    changed = true;
  } else if (!hasValidOriginal && repacked && repacked.length > 0) {
    if (verifySheetsPolygonClear(repacked, minBoundX, minBoundY, maxBoundX, maxBoundY, clr, 0.05)) {
      group.sheets = repacked;
      changed = true;
    }
  }
  if (changed) {
    group.sheets.forEach((s, idx) => {
      s.index = idx;
      s.usedArea = s.placed.reduce((sum, p) => sum + partRealArea(p.part), 0);
      const sheetArea = Math.max(1, (s.sheetW || S.sheetW) * (s.sheetH || S.sheetH));
      s.util = Math.min(1, s.usedArea / sheetArea);
      refreshSheetOffcutsInBounds(s, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S.minOffcut);
    });
    group.avgUtil = group.sheets.reduce((sum, s) => sum + s.util, 0) / Math.max(1, group.sheets.length);
    if (!group.strategy.includes("poly")) {
      group.strategy = `${group.strategy} + poly-interlock`;
    }
  }
}
function isFullSheetForCentering(sheet, sheetIndex, totalSheets, S) {
  if (!sheet.placed.length) return false;
  if (totalSheets > 1 && sheetIndex < totalSheets - 1) return true;
  const W = sheet.sheetW || S.sheetW;
  const H = sheet.sheetH || S.sheetH;
  const cutParams = resolveSheetCutParams(sheet, S);
  const bitSafe = typeof cutParams.bitMm === "number" && Number.isFinite(cutParams.bitMm) && cutParams.bitMm > 0 ? Number((cutParams.bitMm + 0.01).toFixed(2)) : 0;
  const minEdge = Math.max(NEST_OTHER_EDGE_CLEARANCE, cutParams.marginMm, bitSafe);
  const usableArea = Math.max(1, (W - 2 * minEdge) * (H - 2 * minEdge));
  const usedRealArea = sheet.placed.reduce((sum, p) => sum + partRealArea(p.part), 0);
  const utilRatio = usedRealArea / usableArea;
  const maxOffcutArea = sheet.offcuts.reduce((m, o) => Math.max(m, o.w * o.h), 0);
  const offcutRatio = maxOffcutArea / Math.max(1, W * H);
  return utilRatio >= 0.65 || offcutRatio < 0.25;
}
function centerFullSheet(sheet, S) {
  if (!sheet.placed.length) return;
  const W = sheet.sheetW || S.sheetW;
  const H = sheet.sheetH || S.sheetH;
  const baseMargin = S.sheetMargin ?? 0;
  const cutParams = resolveSheetCutParams(sheet, S);
  const bitSafe = typeof cutParams.bitMm === "number" && Number.isFinite(cutParams.bitMm) && cutParams.bitMm > 0 ? Number((cutParams.bitMm + 0.01).toFixed(2)) : 0;
  const minEdge = Math.max(NEST_OTHER_EDGE_CLEARANCE, cutParams.marginMm, bitSafe);
  const minBoundX = minEdge - baseMargin;
  const minBoundY = minEdge - baseMargin;
  const maxBoundX = W - minEdge - baseMargin;
  const maxBoundY = H - minEdge - baseMargin;
  const rb = realSheetBounds(sheet);
  const curMinX = baseMargin + rb.minX;
  const curMaxX = baseMargin + rb.maxX;
  const curMinY = baseMargin + rb.minY;
  const curMaxY = baseMargin + rb.maxY;
  const minAllowedDx = minEdge - curMinX;
  const maxAllowedDx = W - minEdge - curMaxX;
  const minAllowedDy = minEdge - curMinY;
  const maxAllowedDy = H - minEdge - curMaxY;
  let dx = 0;
  if (minAllowedDx <= maxAllowedDx) {
    const desiredDx = (W - (curMinX + curMaxX)) / 2;
    dx = Math.max(minAllowedDx, Math.min(maxAllowedDx, desiredDx));
    dx = Math.max(minAllowedDx, Math.min(maxAllowedDx, Math.round(dx * 100) / 100));
  }
  let dy = 0;
  if (minAllowedDy <= maxAllowedDy) {
    const desiredDy = (H - (curMinY + curMaxY)) / 2;
    dy = Math.max(minAllowedDy, Math.min(maxAllowedDy, desiredDy));
    dy = Math.max(minAllowedDy, Math.min(maxAllowedDy, Math.round(dy * 100) / 100));
  }
  if (Math.abs(dx) <= 1e-6 && Math.abs(dy) <= 1e-6) return;
  sheet.placed = sheet.placed.map((p) => ({
    ...p,
    x: Math.round((p.x + dx) * 100) / 100,
    y: Math.round((p.y + dy) * 100) / 100
  }));
  refreshSheetOffcutsInBounds(sheet, dx, dy, minBoundX, minBoundY, maxBoundX, maxBoundY, S.minOffcut);
}
function alignSheetsAfterNest(sheets, S) {
  const total = sheets.length;
  for (let i = 0; i < total; i++) {
    const sheet = sheets[i];
    if (!sheet.placed.length) continue;
    if (isFullSheetForCentering(sheet, i, total, S)) {
      centerFullSheet(sheet, S);
    }
  }
}
function placementInstanceKey(part, groupKey, occurrenceIndex) {
  return `${groupKey}::${part.canonicalId ?? nestingPartKey(part)}::#${occurrenceIndex}`;
}
function stampGroupInstanceKeys(group) {
  const counts = /* @__PURE__ */ new Map();
  return {
    ...group,
    sheets: group.sheets.map((sheet) => ({
      ...sheet,
      placed: sheet.placed.map((pp) => {
        if (pp.instanceKey) return pp;
        const baseId = pp.part.canonicalId ?? nestingPartKey(pp.part);
        const idx = counts.get(baseId) ?? 0;
        counts.set(baseId, idx + 1);
        return { ...pp, instanceKey: placementInstanceKey(pp.part, group.key, idx) };
      })
    }))
  };
}
function evaluateSheetPlacements(sheet, S) {
  const SW = sheet.sheetW || S.sheetW;
  const SH = sheet.sheetH || S.sheetH;
  const cutParams = resolveSheetCutParams(sheet, S);
  const baseMargin = S.sheetMargin ?? 0;
  const effMargin = cutParams.marginMm;
  const collidingIndices = /* @__PURE__ */ new Set();
  const outOfBoundsIndices = /* @__PURE__ */ new Set();
  const EPS2 = 0.05;
  const clrSep = cutParams.gapMm > 0.25 ? Math.max(0, cutParams.gapMm - 0.15) : -0.05;
  for (let i = 0; i < sheet.placed.length; i++) {
    const a = sheet.placed[i];
    const isPolyA = isNonRectPolygonPart(a.part);
    const polyA = isPolyA ? placedPolyPoints(a) : null;
    if (polyA) {
      const ba = polyBounds(polyA);
      const bl = baseMargin + ba.minX;
      const bb = baseMargin + ba.minY;
      const br = baseMargin + ba.maxX;
      const bt = baseMargin + ba.maxY;
      if (bl < effMargin - EPS2 || bb < effMargin - EPS2 || br > SW - effMargin + EPS2 || bt > SH - effMargin + EPS2) {
        outOfBoundsIndices.add(i);
      }
    } else {
      const bl = baseMargin + a.x;
      const bb = baseMargin + a.y;
      if (bl < effMargin - EPS2 || bb < effMargin - EPS2 || bl + a.w > SW - effMargin + EPS2 || bb + a.h > SH - effMargin + EPS2) {
        outOfBoundsIndices.add(i);
      }
    }
    for (let j = i + 1; j < sheet.placed.length; j++) {
      const b = sheet.placed[j];
      const aabbOverlap = a.x + a.w + clrSep > b.x && b.x + b.w + clrSep > a.x && a.y + a.h + clrSep > b.y && b.y + b.h + clrSep > a.y;
      if (!aabbOverlap) continue;
      const isPolyB = isNonRectPolygonPart(b.part);
      if (isPolyA || isPolyB) {
        const ptsA = polyA ?? placedPolyPoints(a);
        const ptsB = placedPolyPoints(b);
        if (polygonsClear(ptsA, ptsB, Math.max(0, clrSep), void 0, void 0, 0.05)) {
          continue;
        }
      }
      collidingIndices.add(i);
      collidingIndices.add(j);
    }
  }
  return { collidingIndices, outOfBoundsIndices };
}

// src/lib/cutoutChecks.ts
function cutoutBounds(cutout) {
  if (cutout.shape === "circle") {
    const radius = (cutout.diameter ?? 0) / 2;
    return { left: cutout.x - radius, right: cutout.x + radius, bottom: cutout.y - radius, top: cutout.y + radius };
  }
  return {
    left: cutout.x,
    right: cutout.x + (cutout.width ?? 0),
    bottom: cutout.y,
    top: cutout.y + (cutout.height ?? 0)
  };
}
function overlaps(a, b) {
  return a.left < b.right - 0.01 && a.right > b.left + 0.01 && a.bottom < b.top - 0.01 && a.top > b.bottom + 0.01;
}
function circleIntersectsBounds(circle, bounds) {
  const nearestX = Math.max(bounds.left, Math.min(circle.x, bounds.right));
  const nearestY = Math.max(bounds.bottom, Math.min(circle.y, bounds.top));
  return Math.hypot(circle.x - nearestX, circle.y - nearestY) < circle.radius - 0.01;
}
function cutoutIntersectsHole(cutout, hole) {
  const holeCircle = { x: hole.x, y: hole.y, radius: hole.dia / 2 };
  if (cutout.shape === "circle") {
    return Math.hypot(cutout.x - holeCircle.x, cutout.y - holeCircle.y) < (cutout.diameter ?? 0) / 2 + holeCircle.radius - 0.01;
  }
  return circleIntersectsBounds(holeCircle, cutoutBounds(cutout));
}
function grooveBounds(groove) {
  return {
    left: Math.min(groove.x1, groove.x2),
    right: Math.max(groove.x1, groove.x2),
    bottom: Math.min(groove.y1, groove.y2),
    top: Math.max(groove.y1, groove.y2)
  };
}
function pointInPolygon2(x, y, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function cutoutFitsPolygon(cutout, outline) {
  if (outline.length < 3) return false;
  if (cutout.shape === "circle") {
    const radius = (cutout.diameter ?? 0) / 2;
    return pointInPolygon2(cutout.x, cutout.y, outline) && outline.every(([x, y], i) => {
      const [nx, ny] = outline[(i + 1) % outline.length];
      return distanceToSegment(cutout.x, cutout.y, x, y, nx, ny) >= radius - 0.01;
    });
  }
  const bounds = cutoutBounds(cutout);
  const corners = [
    [bounds.left, bounds.bottom],
    [bounds.right, bounds.bottom],
    [bounds.right, bounds.top],
    [bounds.left, bounds.top]
  ];
  if (!corners.every(([x, y]) => pointInPolygon2(x, y, outline))) return false;
  const intersects = (a, b, c, d) => {
    const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const abC = cross(a, b, c);
    const abD = cross(a, b, d);
    const cdA = cross(c, d, a);
    const cdB = cross(c, d, b);
    return abC * abD < -0.01 && cdA * cdB < -0.01;
  };
  for (let i = 0; i < outline.length; i++) {
    const edgeA = outline[i];
    const edgeB = outline[(i + 1) % outline.length];
    if (corners.some((corner, j) => intersects(corner, corners[(j + 1) % corners.length], edgeA, edgeB))) return false;
  }
  return true;
}
function cutoutGeometryIssues(part) {
  const cutouts = part.cutouts ?? [];
  const issues = [];
  for (let i = 0; i < cutouts.length; i++) {
    const cutout = cutouts[i];
    const name = cutout.label || cutout.id;
    if (part.shape === "poly" && !cutoutFitsPolygon(cutout, part.outline)) {
      issues.push(`Cutout "${name}" does not fit entirely within the shaped panel outline.`);
    }
    for (const hole of part.holes) {
      if (cutoutIntersectsHole(cutout, hole)) {
        issues.push(`Cutout "${name}" intersects a ${hole.kind} drilling hole (\xD8${hole.dia}mm).`);
      }
    }
    for (const groove of part.grooves) {
      if (overlaps(cutoutBounds(cutout), grooveBounds(groove))) {
        issues.push(`Cutout "${name}" intersects a ${groove.kind === "slot" ? "slot" : "groove"}.`);
      }
    }
    for (let j = i + 1; j < cutouts.length; j++) {
      const other = cutouts[j];
      let intersects;
      if (cutout.shape === "circle" && other.shape === "circle") {
        intersects = Math.hypot(cutout.x - other.x, cutout.y - other.y) < ((cutout.diameter ?? 0) + (other.diameter ?? 0)) / 2 - 0.01;
      } else if (cutout.shape === "circle") {
        intersects = circleIntersectsBounds({ x: cutout.x, y: cutout.y, radius: (cutout.diameter ?? 0) / 2 }, cutoutBounds(other));
      } else if (other.shape === "circle") {
        intersects = circleIntersectsBounds({ x: other.x, y: other.y, radius: (other.diameter ?? 0) / 2 }, cutoutBounds(cutout));
      } else {
        intersects = overlaps(cutoutBounds(cutout), cutoutBounds(other));
      }
      if (intersects) issues.push(`Cutouts "${name}" and "${other.label || other.id}" overlap.`);
    }
  }
  return issues;
}

// src/lib/toolpath.ts
function toolpathGeometrySignature(part) {
  return JSON.stringify({
    w: part.w,
    h: part.h,
    thickness: part.thickness,
    shape: part.shape,
    outline: part.outline,
    holes: part.holes.map(({ x, y, dia, depth, kind }) => ({ x, y, dia, depth, kind })),
    grooves: part.grooves.map(({ x1, y1, x2, y2, width, kind }) => ({ x1, y1, x2, y2, width, kind })),
    cutouts: (part.cutouts ?? []).map(({ shape, x, y, width, height, diameter }) => ({ shape, x, y, width, height, diameter }))
  });
}
function computeEqualStepDownDepths(totalDepth, maxStepDown) {
  if (!Number.isFinite(totalDepth) || totalDepth <= 0) return [];
  const safeStep = Number.isFinite(maxStepDown) && maxStepDown > 0 ? maxStepDown : totalDepth;
  const passCount = Math.max(1, Math.ceil(totalDepth / safeStep - 1e-9));
  const equalStep = totalDepth / passCount;
  return Array.from(
    { length: passCount },
    (_, index) => index === passCount - 1 ? totalDepth : Number((equalStep * (index + 1)).toFixed(6))
  );
}
var DEFAULT_CLEARANCE_STEPOVER_PERCENT = 30;
function stepoverPercent(tool) {
  const raw = Number.isFinite(tool.stepOverPercent) && tool.stepOverPercent > 0 ? tool.stepOverPercent : DEFAULT_CLEARANCE_STEPOVER_PERCENT;
  return Math.min(raw, DEFAULT_CLEARANCE_STEPOVER_PERCENT);
}
function selectedTool(profile, toolNumber, kind) {
  const tool = profile.tools?.find((candidate) => candidate.toolNumber === toolNumber && candidate.enabled && candidate.kind === kind) ?? profile.tools?.find((candidate) => candidate.enabled && candidate.kind === kind);
  if (tool) return tool;
  return {
    toolNumber,
    name: kind === "drill" ? "Drill" : "Router tool",
    kind,
    enabled: true,
    diameter: profile.toolDiameter,
    maxStepDown: profile.maxStepDown,
    stepOverPercent: DEFAULT_CLEARANCE_STEPOVER_PERCENT,
    spindleSpeed: profile.spindleSpeed,
    feedRate: profile.feedRate,
    plungeRate: profile.plungeRate
  };
}
function toolAssignments(input, drillToolDiameter, toolOverrides) {
  if (typeof input === "number") {
    const profile = {
      id: "legacy",
      name: "Legacy tool",
      controller: "grbl",
      spindleSpeed: 0,
      spindleSpeedConfigured: false,
      toolDiameter: input,
      maxStepDown: 3,
      feedRate: 2400,
      plungeRate: 600,
      rapidRate: 6e3,
      tools: [],
      activeCutToolNumber: 1,
      activeDrillToolNumber: 2
    };
    return {
      profile,
      cutTool: selectedTool(profile, 1, "router"),
      drillTool: { ...selectedTool(profile, 2, "router"), diameter: drillToolDiameter ?? input }
    };
  }
  const activeCut = selectedTool(input, input.activeCutToolNumber, "router");
  const overrideCut = findEnabledToolByNumber(input, toolOverrides?.cutToolNumber, false);
  const fourMmFlat = findEnabled4mmFlatRouter(input);
  const cutTool = overrideCut ?? activeCut;
  const drillTool = input.activeDrillToolNumber === 0 ? fourMmFlat ?? cutTool : selectedTool(input, input.activeDrillToolNumber, "drill");
  return {
    profile: input,
    cutTool,
    drillTool
  };
}
function offsetPolygon(points, offset) {
  if (points.length < 3 || !points.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))) return null;
  const area = points.reduce((sum, [x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    return sum + x * ny - nx * y;
  }, 0) / 2;
  if (Math.abs(area) < 0.01) return null;
  const orientation = area > 0 ? 1 : -1;
  const edges = points.map((point, index) => {
    const next = points[(index + 1) % points.length];
    const dx = next[0] - point[0];
    const dy = next[1] - point[1];
    const length = Math.hypot(dx, dy);
    if (length < 0.01) return null;
    const nx = orientation * dy / length;
    const ny = -orientation * dx / length;
    return { point: [point[0] + nx * offset, point[1] + ny * offset], dx, dy };
  });
  if (edges.some((edge) => edge === null)) return null;
  const output = [];
  for (let i = 0; i < edges.length; i++) {
    const previous = edges[(i + edges.length - 1) % edges.length];
    const current = edges[i];
    const determinant = previous.dx * current.dy - previous.dy * current.dx;
    if (Math.abs(determinant) < 1e-8) return null;
    const qx = current.point[0] - previous.point[0];
    const qy = current.point[1] - previous.point[1];
    const t = (qx * current.dy - qy * current.dx) / determinant;
    output.push([previous.point[0] + t * previous.dx, previous.point[1] + t * previous.dy]);
  }
  return output;
}
function rectanglePath(x, y, width, height, offset) {
  if (![x, y, width, height, offset].every(Number.isFinite) || width <= 0 || height <= 0) return null;
  const w = width + offset * 2;
  const h = height + offset * 2;
  if (w <= 0 || h <= 0) return null;
  return [[x - offset, y - offset], [x + width + offset, y - offset], [x + width + offset, y + height + offset], [x - offset, y + height + offset]];
}
function pathsForGroove(part, grooveIndex, toolRadius, stepOverPercent) {
  const groove = part.grooves[grooveIndex];
  const horizontal = Math.abs(groove.x2 - groove.x1) >= Math.abs(groove.y2 - groove.y1);
  const toolDiameter = toolRadius * 2;
  if (groove.width < toolDiameter - 1e-6) return [];
  const laneSpacing = Math.max(0.25, toolDiameter * Math.min(stepOverPercent, DEFAULT_CLEARANCE_STEPOVER_PERCENT) / 100);
  const centerX = (groove.x1 + groove.x2) / 2;
  const centerY = (groove.y1 + groove.y2) / 2;
  const minX = (horizontal ? Math.min(groove.x1, groove.x2) : centerX - groove.width / 2) + toolRadius;
  const maxX = (horizontal ? Math.max(groove.x1, groove.x2) : centerX + groove.width / 2) - toolRadius;
  const minY = (horizontal ? centerY - groove.width / 2 : Math.min(groove.y1, groove.y2)) + toolRadius;
  const maxY = (horizontal ? centerY + groove.width / 2 : Math.max(groove.y1, groove.y2)) - toolRadius;
  if (horizontal ? maxX <= minX + 1e-6 : maxY <= minY + 1e-6) return [];
  const spanX = Math.max(0, maxX - minX);
  const spanY = Math.max(0, maxY - minY);
  if (Math.min(spanX, spanY) <= 0.05) {
    const line = horizontal ? [[minX, (minY + maxY) / 2], [maxX, (minY + maxY) / 2]] : [[(minX + maxX) / 2, minY], [(minX + maxX) / 2, maxY]];
    return [{
      id: `groove-${grooveIndex}-pass-1`,
      kind: "groove",
      points: line,
      closed: false
    }];
  }
  const rings = [];
  let inset = 0;
  for (let guard = 0; guard < 200; guard++) {
    const l = minX + inset;
    const r = maxX - inset;
    const b = minY + inset;
    const t = maxY - inset;
    if (r - l <= 0.05 || t - b <= 0.05) {
      if (horizontal && r > l + 0.01) {
        const my = (minY + maxY) / 2;
        rings.push({ points: [[l, my], [r, my]], closed: false });
      } else if (!horizontal && t > b + 0.01) {
        const mx = (minX + maxX) / 2;
        rings.push({ points: [[mx, b], [mx, t]], closed: false });
      }
      break;
    }
    rings.push({
      points: [
        [l, b],
        [r, b],
        [r, t],
        [l, t]
      ],
      closed: true
    });
    inset += laneSpacing;
  }
  const ordered = rings.reverse();
  return ordered.map((ring, index) => ({
    id: `groove-${grooveIndex}-pass-${index + 1}`,
    kind: "groove",
    points: ring.points,
    closed: ring.closed
  }));
}
function generateToolpaths(part, toolInput, drillToolDiameter, toolOverrides) {
  const { cutTool, drillTool } = toolAssignments(toolInput, drillToolDiameter, toolOverrides);
  const toolDiameter = cutTool.diameter;
  if (!Number.isFinite(toolDiameter) || toolDiameter <= 0 || !Number.isFinite(drillTool.diameter) || drillTool.diameter <= 0) return [];
  const profileObj = typeof toolInput === "number" ? void 0 : toolInput;
  const atcTooling = Boolean(profileObj && profileObj.operationToolingId === ATC_OPERATION_TOOLING_RULES_ID);
  const t5RawTool = atcTooling && profileObj ? profileObj.tools.find((tool) => tool.toolNumber === ATC_T5_LINEAR_CLEAR_TOOL_NUMBER) : void 0;
  const t5ClearTool = t5RawTool && t5RawTool.enabled && t5RawTool.kind === "router" ? t5RawTool : void 0;
  const default4mmRouter = findEnabled4mmFlatRouter(profileObj);
  const default6mmRouter = findEnabled6mmFlatRouter(profileObj);
  const holeOverrideTool = findEnabledToolByNumber(profileObj, toolOverrides?.holeToolNumber, true);
  const drawerGrooveOverrideTool = findEnabledToolByNumber(profileObj, toolOverrides?.drawerGrooveToolNumber, false);
  const linearGrooveOverrideTool = findEnabledToolByNumber(profileObj, toolOverrides?.linearGrooveToolNumber, false);
  const radius = toolDiameter / 2;
  const boundary = part.shape === "poly" && part.outline.length >= 3 ? offsetPolygon(part.outline, radius) : rectanglePath(0, 0, part.w, part.h, radius);
  const paths = [];
  if (boundary) paths.push({ id: "part-profile", kind: "profile", stage: "profile", points: boundary, closed: true, toolNumber: cutTool.toolNumber, toolDiameter });
  const useAuto4635Rules = Boolean(
    profileObj && (atcTooling || profileObj.activeDrillToolNumber === 0 || profileObj.controller === "syntec-atc" || profileObj.toolLibraryId === CUSTOM_CNC_TOOL_LIBRARY_ID)
  );
  for (const cutout of part.cutouts ?? []) {
    const minSpan = cutout.shape === "circle" ? cutout.diameter ?? 0 : Math.min(cutout.width ?? 0, cutout.height ?? 0);
    const cutoutTool = (!toolOverrides?.cutToolNumber && useAuto4635Rules ? resolveAutoCutoutTool(profileObj, minSpan, cutTool) : cutTool) ?? cutTool;
    const cutoutRadius = cutoutTool.diameter / 2;
    if (cutout.shape === "circle") {
      const pathRadius = (cutout.diameter ?? 0) / 2 - cutoutRadius;
      if (pathRadius > 0) paths.push({ id: `cutout-${cutout.id}`, kind: "cutout", stage: "cutout", center: [cutout.x, cutout.y], radius: pathRadius, closed: true, toolNumber: cutoutTool.toolNumber, toolDiameter: cutoutTool.diameter });
    } else {
      const points = rectanglePath(cutout.x, cutout.y, cutout.width ?? 0, cutout.height ?? 0, -cutoutRadius);
      if (points) paths.push({ id: `cutout-${cutout.id}`, kind: "cutout", stage: "cutout", points, closed: true, toolNumber: cutoutTool.toolNumber, toolDiameter: cutoutTool.diameter });
    }
  }
  part.holes.forEach((hole, index) => {
    const assignedHoleTool = holeOverrideTool ?? (useAuto4635Rules ? resolveAutoHoleTool(profileObj, hole.dia, hole.kind, default4mmRouter ?? cutTool) ?? cutTool : atcTooling ? default4mmRouter ?? cutTool : drillTool.kind === "drill" && Math.abs(hole.dia - drillTool.diameter) <= 0.1 ? drillTool : drillTool.kind === "router" ? drillTool : default4mmRouter ?? cutTool);
    const holeDepth = atcTooling && (hole.kind === "shelf" || hole.kind === "slide") ? ATC_SHELF_DRAWER_HOLE_DEPTH : hole.depth;
    if (assignedHoleTool.kind === "drill" && Math.abs(hole.dia - assignedHoleTool.diameter) <= 0.1) {
      paths.push({
        id: `hole-${index}`,
        kind: "hole",
        stage: "hole",
        center: [hole.x, hole.y],
        radius: 0,
        closed: false,
        toolNumber: assignedHoleTool.toolNumber,
        toolDiameter: assignedHoleTool.diameter,
        depth: holeDepth
      });
      return;
    }
    const holeTool = assignedHoleTool;
    const pathRadius = (hole.dia - holeTool.diameter) / 2;
    if (pathRadius > 0.1) {
      const laneSpacing = holeTool.diameter * stepoverPercent(holeTool) / 100;
      const radii = [];
      for (let radius2 = pathRadius; radius2 > 0.1; radius2 -= laneSpacing) {
        radii.push(radius2);
      }
      if (atcTooling || radii.length === 0 || pathRadius > holeTool.diameter / 2) {
        paths.push({
          id: `hole-${index}-center`,
          kind: "hole",
          stage: "hole",
          center: [hole.x, hole.y],
          radius: 0,
          closed: false,
          toolNumber: holeTool.toolNumber,
          toolDiameter: holeTool.diameter,
          depth: holeDepth
        });
      }
      const insideOutRadii = radii.reverse();
      insideOutRadii.forEach((radius2, idx) => {
        paths.push({
          id: `hole-${index}-ring-${idx + 1}`,
          kind: "hole",
          stage: "hole",
          center: [hole.x, hole.y],
          radius: radius2,
          closed: true,
          toolNumber: holeTool.toolNumber,
          toolDiameter: holeTool.diameter,
          depth: holeDepth
        });
      });
    } else {
      paths.push({
        id: `hole-${index}`,
        kind: "hole",
        stage: "hole",
        center: [hole.x, hole.y],
        radius: 0,
        closed: false,
        toolNumber: holeTool.toolNumber,
        toolDiameter: holeTool.diameter,
        depth: holeDepth
      });
    }
  });
  part.grooves.forEach((groove, index) => {
    const isDrawerGroove = groove.kind !== "slot" && groove.kind !== "back-groove";
    let grooveTool = cutTool;
    if (isDrawerGroove) {
      grooveTool = drawerGrooveOverrideTool ?? (useAuto4635Rules ? resolveAutoGrooveTool(profileObj, groove.width, groove.kind, cutTool) ?? cutTool : default4mmRouter ?? (cutTool.diameter <= groove.width + 0.01 ? cutTool : grooveTool));
    } else if (linearGrooveOverrideTool && linearGrooveOverrideTool.diameter <= groove.width + 0.01) {
      grooveTool = linearGrooveOverrideTool;
    } else if (useAuto4635Rules) {
      grooveTool = resolveAutoGrooveTool(profileObj, groove.width, groove.kind, cutTool) ?? default6mmRouter ?? default4mmRouter ?? cutTool;
    } else if (profileObj && groove.width >= 6 - 0.01 && (Math.abs(cutTool.diameter - 6) <= 0.1 || cutTool.diameter > 6)) {
      const preferred6mm = Math.abs(cutTool.diameter - 6) <= 0.1 && cutTool.toolShape !== "ball-nose" ? cutTool : default6mmRouter;
      if (preferred6mm) {
        grooveTool = preferred6mm;
      } else if (atcTooling) {
        grooveTool = groove.kind === "slot" ? default4mmRouter ?? cutTool : t5ClearTool && t5ClearTool.diameter <= groove.width + 0.01 && (groove.kind !== "back-groove" || groove.width >= t5ClearTool.diameter) ? t5ClearTool : profileObj.tools.filter((tool) => tool.enabled && tool.kind === "router" && tool.diameter > 0 && tool.diameter <= groove.width + 0.01).sort((a, b) => {
          const aPref = a.toolShape === "grooving-cutter" ? 1 : 0;
          const bPref = b.toolShape === "grooving-cutter" ? 1 : 0;
          if (aPref !== bPref) return bPref - aPref;
          return b.diameter - a.diameter;
        })[0] ?? default4mmRouter ?? cutTool;
      }
    } else if (atcTooling && profileObj) {
      if (groove.kind === "slot") {
        grooveTool = default4mmRouter ?? cutTool;
      } else if (t5ClearTool && t5ClearTool.diameter <= groove.width + 0.01 && (groove.kind !== "back-groove" || groove.width >= t5ClearTool.diameter)) {
        grooveTool = t5ClearTool;
      } else {
        const fittingRouters = profileObj.tools.filter((tool) => tool.enabled && tool.kind === "router" && tool.diameter > 0 && tool.diameter <= groove.width + 0.01).sort((a, b) => {
          const aPref = a.toolShape === "grooving-cutter" ? 1 : 0;
          const bPref = b.toolShape === "grooving-cutter" ? 1 : 0;
          if (aPref !== bPref) return bPref - aPref;
          return b.diameter - a.diameter;
        });
        grooveTool = fittingRouters[0] ?? default4mmRouter ?? cutTool;
      }
    }
    const grooveRadius = grooveTool.diameter / 2;
    const grooveDepth = isDrawerGroove ? Math.min(part.thickness, ATC_DRAWER_SLOT_DEPTH) : groove.kind === "slot" && atcTooling ? ATC_DRAWER_SLOT_DEPTH : atcTooling ? Math.min(part.thickness, ATC_T5_LINEAR_CLEAR_DEPTH) : void 0;
    paths.push(...pathsForGroove(part, index, grooveRadius, stepoverPercent(grooveTool)).map((path) => ({
      ...path,
      stage: isDrawerGroove ? "groove" : "linear",
      toolNumber: grooveTool.toolNumber,
      toolDiameter: grooveTool.diameter,
      ...grooveDepth != null ? { depth: grooveDepth } : {}
    })));
  });
  return paths;
}
function pathBounds(path, expansion) {
  if (path.center && path.radius != null) {
    const radius = path.radius + expansion;
    return { left: path.center[0] - radius, right: path.center[0] + radius, bottom: path.center[1] - radius, top: path.center[1] + radius };
  }
  const points = path.points ?? [];
  if (!points.length) return null;
  return {
    left: Math.min(...points.map(([x]) => x)) - expansion,
    right: Math.max(...points.map(([x]) => x)) + expansion,
    bottom: Math.min(...points.map(([, y]) => y)) - expansion,
    top: Math.max(...points.map(([, y]) => y)) + expansion
  };
}
function pointRectDistance(x, y, rect) {
  return Math.hypot(Math.max(rect.left - x, 0, x - rect.right), Math.max(rect.bottom - y, 0, y - rect.top));
}
function segmentsIntersect2(a, b, c, d) {
  const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const abC = cross(a, b, c);
  const abD = cross(a, b, d);
  const cdA = cross(c, d, a);
  const cdB = cross(c, d, b);
  return abC * abD < 0 && cdA * cdB < 0;
}
function pointSegmentDistance(point, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / lengthSquared));
  return Math.hypot(point[0] - (a[0] + t * dx), point[1] - (a[1] + t * dy));
}
function segmentRectDistance(a, b, rect) {
  const corners = [[rect.left, rect.bottom], [rect.right, rect.bottom], [rect.right, rect.top], [rect.left, rect.top]];
  if (a[0] >= rect.left && a[0] <= rect.right && a[1] >= rect.bottom && a[1] <= rect.top || b[0] >= rect.left && b[0] <= rect.right && b[1] >= rect.bottom && b[1] <= rect.top || corners.some((corner, index) => segmentsIntersect2(a, b, corner, corners[(index + 1) % corners.length]))) return 0;
  return Math.min(
    pointRectDistance(a[0], a[1], rect),
    pointRectDistance(b[0], b[1], rect),
    ...corners.map((corner) => pointSegmentDistance(corner, a, b))
  );
}
function pathHitsClamp(path, clamp, toolRadius) {
  const rect = { left: clamp.x, right: clamp.x + clamp.width, bottom: clamp.y, top: clamp.y + clamp.height };
  if (path.center && path.radius != null) {
    const minDistance = pointRectDistance(path.center[0], path.center[1], rect);
    const maxDistance = Math.max(
      ...[
        [rect.left, rect.bottom],
        [rect.right, rect.bottom],
        [rect.right, rect.top],
        [rect.left, rect.top]
      ].map(([x, y]) => Math.hypot(path.center[0] - x, path.center[1] - y))
    );
    return minDistance <= path.radius + toolRadius && maxDistance >= Math.max(0, path.radius - toolRadius);
  }
  const points = path.points ?? [];
  const segments = points.slice(1).map((point, index) => [points[index], point]);
  if (path.closed && points.length > 2) segments.push([points[points.length - 1], points[0]]);
  return segments.some(([a, b]) => segmentRectDistance(a, b, rect) <= toolRadius);
}
function validateToolpathSetup(part, profile, setup, paths = generateToolpaths(part, profile)) {
  const issues = [];
  for (const message of cutoutGeometryIssues(part)) issues.push({ level: "error", message });
  for (let i = 0; i < part.holes.length; i++) {
    for (let j = i + 1; j < part.holes.length; j++) {
      const a = part.holes[i];
      const b = part.holes[j];
      if (Math.hypot(a.x - b.x, a.y - b.y) < (a.dia + b.dia) / 2 - 0.01) {
        issues.push({ level: "error", message: `${a.kind} and ${b.kind} drilling holes overlap; their cutter sweeps collide.` });
      }
    }
    const hole = part.holes[i];
    for (const groove of part.grooves) {
      const bounds = { left: Math.min(groove.x1, groove.x2), right: Math.max(groove.x1, groove.x2), bottom: Math.min(groove.y1, groove.y2), top: Math.max(groove.y1, groove.y2) };
      const nearestX = Math.max(bounds.left, Math.min(hole.x, bounds.right));
      const nearestY = Math.max(bounds.bottom, Math.min(hole.y, bounds.top));
      if (Math.hypot(hole.x - nearestX, hole.y - nearestY) < hole.dia / 2 - 0.01) {
        issues.push({ level: "error", message: `${hole.kind} drilling hole intersects a ${groove.kind === "slot" ? "slot" : "groove"} cutter path.` });
      }
    }
  }
  for (let i = 0; i < part.grooves.length; i++) {
    const a = part.grooves[i];
    const aBounds = { left: Math.min(a.x1, a.x2), right: Math.max(a.x1, a.x2), bottom: Math.min(a.y1, a.y2), top: Math.max(a.y1, a.y2) };
    for (let j = i + 1; j < part.grooves.length; j++) {
      const b = part.grooves[j];
      const bBounds = { left: Math.min(b.x1, b.x2), right: Math.max(b.x1, b.x2), bottom: Math.min(b.y1, b.y2), top: Math.max(b.y1, b.y2) };
      if (aBounds.left < bBounds.right && aBounds.right > bBounds.left && aBounds.bottom < bBounds.top && aBounds.top > bBounds.bottom) {
        issues.push({ level: "error", message: `${a.kind === "slot" ? "Slot" : "Groove"} and ${b.kind === "slot" ? "slot" : "groove"} cutter sweeps intersect.` });
      }
    }
  }
  const { cutTool, drillTool } = toolAssignments(profile);
  const drillToolIsUsed = profile.activeDrillToolNumber !== 0 && paths.some((path) => path.toolNumber === profile.activeDrillToolNumber);
  const positiveValues = [
    [`T${cutTool.toolNumber} cutter diameter`, cutTool.diameter],
    [`T${cutTool.toolNumber} maximum step-down`, cutTool.maxStepDown],
    [`T${cutTool.toolNumber} cut feed`, cutTool.feedRate],
    [`T${cutTool.toolNumber} plunge feed`, cutTool.plungeRate],
    ...drillToolIsUsed ? [
      [`T${drillTool.toolNumber} drill diameter`, drillTool.diameter],
      [`T${drillTool.toolNumber} drill step-down`, drillTool.maxStepDown],
      [`T${drillTool.toolNumber} drill feed`, drillTool.feedRate],
      [`T${drillTool.toolNumber} drill plunge feed`, drillTool.plungeRate]
    ] : [],
    ["rapid rate", profile.rapidRate],
    ["stock width", setup.stockWidth],
    ["stock height", setup.stockHeight],
    ["stock thickness", setup.stockThickness],
    ["safe Z", setup.safeZ]
  ];
  for (const [label, value] of positiveValues) {
    if (!Number.isFinite(value) || value <= 0) issues.push({ level: "error", message: `${label} must be a finite value greater than zero.` });
  }
  const toolNumbersUsed = new Set(paths.map((path) => path.toolNumber));
  for (const toolNumber of toolNumbersUsed) {
    const tool = profile.tools?.find((candidate) => candidate.toolNumber === toolNumber);
    if (!tool && profile.tools?.length) {
      issues.push({ level: "error", message: `T${toolNumber} is assigned to a toolpath but is missing from the machine profile.` });
      continue;
    }
    if (!tool) continue;
    if (!tool.enabled) issues.push({ level: "error", message: `T${toolNumber} is assigned to a toolpath but is disabled in the machine profile.` });
    const unsupportedImportedShape = Boolean(tool.sourceRecordType) && (tool.toolShape === "unknown" || !["end-mill", "slot-drill", "drill"].includes(tool.toolShape ?? ""));
    if (unsupportedImportedShape) {
      issues.push({ level: "error", message: `T${toolNumber} is ${tool.toolShape}; the 2D toolpath simulator only supports round end mills and drills.` });
    }
    const processValuesCheckedAbove = toolNumber === cutTool.toolNumber || drillToolIsUsed && toolNumber === drillTool.toolNumber;
    if (!processValuesCheckedAbove && [tool.diameter, tool.maxStepDown, tool.feedRate, tool.plungeRate].some((value) => !Number.isFinite(value) || value <= 0)) {
      issues.push({ level: "error", message: `T${toolNumber} must have positive finite diameter, step-down, cutting feed, and plunge feed values.` });
    }
    const spindleSpeed = tool.spindleSpeed > 0 ? tool.spindleSpeed : profile.spindleSpeedConfigured ? profile.spindleSpeed : 0;
    if (!Number.isFinite(spindleSpeed) || spindleSpeed <= 0) {
      issues.push({ level: "error", message: `T${toolNumber} must have a positive finite spindle RPM from its TDB record or machine profile.` });
    }
    if (!Number.isFinite(tool.stepOverPercent) || tool.stepOverPercent <= 0 || tool.stepOverPercent > 100) {
      issues.push({ level: "error", message: `T${toolNumber} stepover must be greater than zero and at most 100% of cutter diameter.` });
    }
  }
  for (const path of paths) {
    if (path.depth != null && (!Number.isFinite(path.depth) || path.depth <= 0 || path.depth > part.thickness)) {
      issues.push({ level: "error", message: `${path.kind} toolpath depth must be greater than zero and no deeper than the part thickness (${part.thickness}mm).` });
    }
  }
  if (setup.stockThickness + 0.01 < part.thickness) {
    issues.push({ level: "error", message: `Stock thickness (${setup.stockThickness}mm) is less than the part cutting depth (${part.thickness}mm).` });
  }
  if (!paths.some((path) => path.kind === "profile")) {
    issues.push({ level: "error", message: "The part outline cannot be offset into a valid cutter path." });
  }
  part.holes.forEach((hole, holeIndex) => {
    const holePaths = paths.filter((path) => path.id === `hole-${holeIndex}` || path.id.startsWith(`hole-${holeIndex}-`));
    const pathTool = holePaths.length ? profile.tools?.find((tool) => tool.toolNumber === holePaths[0].toolNumber) : void 0;
    const holeTool = pathTool ?? (drillTool.kind === "drill" ? drillTool : cutTool);
    if (holeTool.kind === "drill") {
      if (holeTool.diameter > hole.dia) issues.push({ level: "error", message: `T${holeTool.toolNumber} drill \xD8${holeTool.diameter}mm is larger than the ${hole.kind} hole \xD8${hole.dia}mm.` });
      else if (Math.abs(hole.dia - holeTool.diameter) > 0.1) issues.push({ level: "warning", message: `${hole.kind} hole \xD8${hole.dia}mm differs from T${holeTool.toolNumber} drill \xD8${holeTool.diameter}mm; check the intended drilling strategy.` });
    } else if (holeTool.diameter > hole.dia + 0.05) {
      issues.push({ level: "error", message: `T${holeTool.toolNumber} router \xD8${holeTool.diameter}mm cannot clear the ${hole.kind} hole \xD8${hole.dia}mm.` });
    }
    if (holePaths.some((path) => path.depth != null && path.depth > part.thickness)) {
      issues.push({ level: "error", message: `The ${hole.kind} hole depth exceeds the part thickness.` });
    }
  });
  (part.cutouts ?? []).forEach((cutout) => {
    const tooSmall = cutout.shape === "circle" ? (cutout.diameter ?? 0) <= cutTool.diameter : Math.min(cutout.width ?? 0, cutout.height ?? 0) <= cutTool.diameter;
    if (tooSmall) issues.push({ level: "error", message: `Cutout "${cutout.label || cutout.id}" is too small for T${cutTool.toolNumber} (\xD8${cutTool.diameter}mm).` });
  });
  part.grooves.forEach((groove, index) => {
    const groovePath = paths.find((path) => path.id.startsWith(`groove-${index}-`));
    const grooveTool = groovePath ? profile.tools?.find((tool2) => tool2.toolNumber === groovePath.toolNumber) : void 0;
    const tool = grooveTool ?? cutTool;
    if (groove.width + 0.01 < tool.diameter) issues.push({ level: "error", message: `${groove.kind === "slot" ? "Slot" : "Groove"} width ${groove.width}mm is smaller than T${tool.toolNumber} (\xD8${tool.diameter}mm).` });
  });
  const stockLeft = (part.w - setup.stockWidth) / 2;
  const stockBottom = (part.h - setup.stockHeight) / 2;
  for (const path of paths) {
    const swept = pathBounds(path, path.toolDiameter / 2);
    if (swept) {
      const over = [];
      if (swept.left < stockLeft - 0.01) over.push(`Left by ${(stockLeft - swept.left).toFixed(1)}mm`);
      if (swept.right > stockLeft + setup.stockWidth + 0.01) over.push(`Right by ${(swept.right - (stockLeft + setup.stockWidth)).toFixed(1)}mm`);
      if (swept.bottom < stockBottom - 0.01) over.push(`Bottom by ${(stockBottom - swept.bottom).toFixed(1)}mm`);
      if (swept.top > stockBottom + setup.stockHeight + 0.01) over.push(`Top by ${(swept.top - (stockBottom + setup.stockHeight)).toFixed(1)}mm`);
      if (over.length) {
        issues.push({
          level: "error",
          message: `The ${path.kind} cutter path (T${path.toolNumber} \xD8${path.toolDiameter}mm) overhangs the configured stock: ${over.join(", ")}. Increase sheet margin (\u2265${Number((path.toolDiameter + 0.01).toFixed(2))}mm) and re-nest, or switch to a smaller bit.`
        });
        break;
      }
    }
    if (!swept) continue;
    for (const clamp of setup.clamps) {
      if (![clamp.x, clamp.y, clamp.width, clamp.height].every(Number.isFinite) || clamp.width <= 0 || clamp.height <= 0) {
        issues.push({ level: "error", message: "Clamp zones must have finite coordinates and positive width/height." });
        break;
      }
      const clampRight = clamp.x + clamp.width;
      const clampTop = clamp.y + clamp.height;
      if (clamp.x < stockLeft || clamp.y < stockBottom || clampRight > stockLeft + setup.stockWidth || clampTop > stockBottom + setup.stockHeight) {
        issues.push({ level: "warning", message: `Clamp "${clamp.id}" extends outside the configured stock area.` });
      }
      if (pathHitsClamp(path, clamp, path.toolDiameter / 2)) {
        issues.push({ level: "error", message: `T${path.toolNumber} ${path.kind} cutter sweep may hit clamp "${clamp.id}".` });
      }
    }
  }
  return issues;
}
function orderItemsNearestNeighbor(items, startCursor, getStart, getEnd = getStart) {
  if (items.length <= 1) {
    const endCursor = items.length === 1 ? getEnd(items[0]) : startCursor;
    return { ordered: items.slice(), endCursor };
  }
  const remaining = items.slice();
  const ordered = [];
  let cursor = [startCursor[0], startCursor[1]];
  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const pt = getStart(remaining[i]);
      const dx = pt[0] - cursor[0];
      const dy = pt[1] - cursor[1];
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq - 1e-9) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    const chosen = remaining.splice(bestIdx, 1)[0];
    ordered.push(chosen);
    const nextEnd = getEnd(chosen);
    cursor = [nextEnd[0], nextEnd[1]];
  }
  return { ordered, endCursor: cursor };
}

// src/lib/gcode.ts
function isWorkshopLockedBottomZProfile(profile) {
  return (profile.controller === "syntec-atc" || profile.controller === "artcam-atc") && (profile.id === IZZAT_MACHINE_PROFILE_ID || profile.id === QARNAWI_MACHINE_PROFILE_ID);
}
var CNC_CLAMP_HOLE_EDGE_CLEARANCE = 10;
function validateSyntecMachineCoordinates(options, stockThickness, bottomReferenced, profile) {
  if (options.machineHomeX != null && !Number.isFinite(options.machineHomeX) || options.machineHomeY != null && !Number.isFinite(options.machineHomeY)) {
    return ["Syntec home X and Y coordinates must be finite values."];
  }
  const parkZ = options.machineParkZ ?? profile?.parkZ ?? 120;
  if (bottomReferenced) {
    return !Number.isFinite(parkZ) || parkZ <= stockThickness ? [`Syntec park Z must be a finite value above the stock thickness (${number(stockThickness)}mm).`] : [];
  }
  return !Number.isFinite(parkZ) || parkZ <= 0 ? ["Syntec park Z must be a finite positive value above top of material (Z=0)."] : [];
}
function controllerName(controller) {
  if (controller === "grbl") return "GRBL";
  if (controller === "mach3") return "Mach3";
  if (controller === "linuxcnc") return "LinuxCNC";
  if (controller === "iso-tap") return "ISO G-code (mm)";
  if (controller === "artcam-atc") return "ArtCAM ATC reference";
  return "Syntec-MM-Arcs-ATC";
}
function cncProgramExtension(controller) {
  if (controller === "syntec-atc" || controller === "artcam-atc") return ".TXT";
  if (controller === "iso-tap") return ".tap";
  return ".nc";
}
function safeComment(value) {
  return value.replace(/[()\r\n]/g, " ").replace(/[^\x20-\x7E]/g, "?").trim().slice(0, 100);
}
function number(value) {
  return Number(value.toFixed(3)).toString();
}
function artcamNumber(value) {
  return value.toFixed(4);
}
function contourPoints(path) {
  if (path.center && path.radius != null) {
    if (path.radius <= 0) return [path.center];
    const segments = Math.max(48, Math.ceil(Math.PI * 2 * path.radius / 2));
    return Array.from({ length: segments + 1 }, (_, index) => {
      const angle = index / segments * Math.PI * 2;
      return [path.center[0] + Math.cos(angle) * path.radius, path.center[1] + Math.sin(angle) * path.radius];
    });
  }
  const points = path.points ?? [];
  if (path.closed && points.length > 2) return [...points, points[0]];
  return points;
}
function pathDepth(part, path, options) {
  if (Number.isFinite(path.depth)) return path.depth;
  if (path.kind === "hole") {
    const index = Number(path.id.slice("hole-".length).split("-")[0]);
    return part.holes[index]?.depth ?? 0;
  }
  if (path.kind === "groove") return options.grooveDepth;
  return part.thickness;
}
function xyAtOrigin([x, y], setup, stockLeft, stockBottom) {
  const localX = x - stockLeft;
  const localY = y - stockBottom;
  return [
    setup.origin.includes("right") ? setup.stockWidth - localX : localX,
    setup.origin.includes("top") ? setup.stockHeight - localY : localY
  ];
}
function pathLength(points) {
  return points.slice(1).reduce((sum, point, index) => sum + Math.hypot(point[0] - points[index][0], point[1] - points[index][1]), 0);
}
function cumulativeDistances(points) {
  const distances = [0];
  for (let index = 1; index < points.length; index++) {
    distances.push(distances[index - 1] + Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]));
  }
  return distances;
}
function conventionalCutPoints(path, points, origin) {
  if (!path.closed || path.kind === "groove" || points.length < 3) return points;
  const [firstX, firstY] = points[0];
  const [lastX, lastY] = points[points.length - 1];
  const contour = points.length > 3 && Math.hypot(firstX - lastX, firstY - lastY) < 1e-8 ? points.slice(0, -1) : points;
  const area = contour.reduce((sum, [x, y], index) => {
    const [nextX, nextY] = contour[(index + 1) % contour.length];
    return sum + x * nextY - nextX * y;
  }, 0) / 2;
  if (Math.abs(area) < 1e-8) return points;
  const machineDirection = path.kind === "profile" ? 1 : -1;
  const originMirrorsDirection = origin.includes("right") !== origin.includes("top");
  const desiredDirection = machineDirection * (originMirrorsDirection ? -1 : 1);
  if (Math.sign(area) === desiredDirection) return points;
  const reversed = [contour[0], ...contour.slice(1).reverse()];
  if (contour.length !== points.length) reversed.push(contour[0]);
  return reversed;
}
function pointAtDistance(points, distance) {
  let remaining = distance;
  for (let index = 1; index < points.length; index++) {
    const start = points[index - 1];
    const end = points[index];
    const segmentLength = Math.hypot(end[0] - start[0], end[1] - start[1]);
    if (remaining <= segmentLength || index === points.length - 1) {
      const ratio = segmentLength === 0 ? 0 : Math.min(1, remaining / segmentLength);
      return [start[0] + (end[0] - start[0]) * ratio, start[1] + (end[1] - start[1]) * ratio];
    }
    remaining -= segmentLength;
  }
  return points[points.length - 1];
}
function contourBreaks(points, tabCount, tabWidth) {
  const length = pathLength(points);
  const breaks = /* @__PURE__ */ new Set([0, length]);
  let travelled = 0;
  for (let index = 1; index < points.length; index++) {
    travelled += Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]);
    breaks.add(travelled);
  }
  for (let index = 0; index < tabCount; index++) {
    const center = (index + 0.5) * length / tabCount;
    breaks.add(Math.max(0, center - tabWidth / 2));
    breaks.add(Math.min(length, center + tabWidth / 2));
  }
  return [...breaks].sort((a, b) => a - b);
}
function placedPoint(placed, margin, [x, y]) {
  const deg = effectiveRotDeg(placed);
  const local = deg === 0 ? [x, y] : rotPointDeg(x, y, placed.part.w, placed.part.h, deg);
  return [placed.x + margin + local[0], placed.y + margin + local[1]];
}
function cncProfileStartNodePoints(points) {
  if (points.length < 2) return points;
  return points.flatMap((point, index) => {
    const next = points[(index + 1) % points.length];
    return [point, [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2]];
  });
}
function cncSheetPartOrder(sheet, _clampHoles = [], margin = 0) {
  if (!sheet.placed.length) return [];
  const parts = sheet.placed.map((placed, index) => ({
    index,
    partNumber: placed.part.partNumber,
    originDistance: Math.hypot(placed.x + margin, placed.y + margin),
    area: placed.w * placed.h,
    x: placed.x,
    y: placed.y
  }));
  if (parts.some((part) => Number.isFinite(part.partNumber))) {
    return parts.sort((a, b) => {
      const aNumber = Number.isFinite(a.partNumber) ? a.partNumber : Number.POSITIVE_INFINITY;
      const bNumber = Number.isFinite(b.partNumber) ? b.partNumber : Number.POSITIVE_INFINITY;
      return aNumber - bNumber || a.index - b.index;
    }).map((placed) => placed.index);
  }
  return parts.sort(
    (a, b) => b.originDistance - a.originDistance || a.area - b.area || b.y - a.y || b.x - a.x || a.index - b.index
  ).map((placed) => placed.index);
}
function cncSheetDefaultStartNodes(sheet, profile, margin, partOrder) {
  void partOrder;
  const shortSideIsXLeft = sheet.sheetH < sheet.sheetW;
  return Object.fromEntries(sheet.placed.flatMap((placed, index) => {
    const profilePath = generateToolpaths(placed.part, profile).find((path) => path.kind === "profile" && path.closed && path.points?.length);
    if (!profilePath?.points) return [];
    const nodes = cncProfileStartNodePoints(profilePath.points);
    const placedNodes = nodes.map((point) => placedPoint(placed, margin, point));
    if (shortSideIsXLeft) {
      const minX = Math.min(...placedNodes.map(([x]) => x));
      const centerY = (Math.min(...placedNodes.map(([, y]) => y)) + Math.max(...placedNodes.map(([, y]) => y))) / 2;
      const shortEdgeMidpoints2 = placedNodes.map((point, node) => ({ point, node })).filter(({ node, point }) => node % 2 === 1 && point[0] <= minX + 1e-5);
      const candidates2 = shortEdgeMidpoints2.length ? shortEdgeMidpoints2 : placedNodes.map((point, node) => ({ point, node })).filter(({ node }) => node % 2 === 1);
      const nodeIndex2 = candidates2.sort(
        (a, b) => Math.abs(a.point[1] - centerY) - Math.abs(b.point[1] - centerY) || a.node - b.node
      )[0]?.node ?? 0;
      return [[index, nodeIndex2]];
    }
    const minY = Math.min(...placedNodes.map(([, y]) => y));
    const centerX = (Math.min(...placedNodes.map(([x]) => x)) + Math.max(...placedNodes.map(([x]) => x))) / 2;
    const shortEdgeMidpoints = placedNodes.map((point, node) => ({ point, node })).filter(({ node, point }) => node % 2 === 1 && point[1] <= minY + 1e-5);
    const candidates = shortEdgeMidpoints.length ? shortEdgeMidpoints : placedNodes.map((point, node) => ({ point, node })).filter(({ node }) => node % 2 === 1);
    const nodeIndex = candidates.sort(
      (a, b) => Math.abs(a.point[0] - centerX) - Math.abs(b.point[0] - centerX) || a.node - b.node
    )[0]?.node ?? 0;
    return [[index, nodeIndex]];
  }));
}
function generateCncSheetToolpaths(sheet, profile, margin, grooveDepth, partOrder, startNodesByPart = {}, screwHoles = [], toolOverrides) {
  const indexes = Array.from({ length: sheet.placed.length }, (_, index) => index);
  const requestedOrder = partOrder ?? cncSheetPartOrder(sheet);
  const orderIndexes = [...new Set(requestedOrder.filter((index) => Number.isInteger(index) && index >= 0 && index < indexes.length))];
  const orderedIndexes = [...orderIndexes, ...indexes.filter((index) => !orderIndexes.includes(index))];
  const defaultStartNodes = cncSheetDefaultStartNodes(sheet, profile, margin, orderedIndexes);
  const partRanks = new Map(orderedIndexes.map((index, rank) => [index, rank]));
  const rawPartPaths = orderedIndexes.flatMap((index) => {
    const placed = sheet.placed[index];
    const cncPart = drawerSlideGrooveForCnc(placed.part, profile, toolOverrides);
    return generateToolpaths(cncPart, profile, void 0, toolOverrides).map((path, operationIndex) => ({ path, operationIndex })).map(({ path, operationIndex }) => {
      const requestedNode = startNodesByPart[index] ?? defaultStartNodes[index] ?? 0;
      const profilePoints = path.kind === "profile" && path.closed && path.points?.length ? cncProfileStartNodePoints(path.points) : path.points;
      const pointCount = profilePoints?.length ?? 0;
      const nodeIndex = pointCount && Number.isFinite(requestedNode) ? (Math.trunc(requestedNode) % pointCount + pointCount) % pointCount : 0;
      const points = path.kind === "profile" && path.closed && profilePoints?.length ? profilePoints.map((_, pointIndex) => profilePoints[(pointIndex + nodeIndex) % profilePoints.length]) : path.points;
      return {
        path: {
          ...path,
          id: `part-${index + 1}-${path.id}`,
          ...path.center ? { center: placedPoint(placed, margin, path.center) } : {},
          ...points ? { points: points.map((point) => placedPoint(placed, margin, point)) } : {},
          depth: path.depth ?? (path.kind === "groove" ? grooveDepth : placed.part.thickness)
        },
        operationIndex,
        partIndex: index
      };
    });
  });
  const toolHasInternalOp = /* @__PURE__ */ new Map();
  for (const item of rawPartPaths) {
    if (item.path.kind !== "profile") toolHasInternalOp.set(item.path.toolNumber, true);
  }
  const fourMmToolNum = findEnabled4mmFlatRouter(profile)?.toolNumber;
  const activeCutNum = profile.activeCutToolNumber;
  const firstHoleTool = rawPartPaths.find((item) => item.path.kind === "hole")?.path.toolNumber;
  const preferredPhase1Tool = toolOverrides?.holeToolNumber ?? (fourMmToolNum != null && fourMmToolNum !== activeCutNum && toolHasInternalOp.get(fourMmToolNum) ? fourMmToolNum : firstHoleTool ?? (profile.activeDrillToolNumber > 0 ? profile.activeDrillToolNumber : fourMmToolNum ?? activeCutNum));
  const toolPhaseRank = (toolNumber) => {
    const slot = profile.tools.find((t) => t.toolNumber === toolNumber);
    if (toolNumber === preferredPhase1Tool && toolHasInternalOp.get(toolNumber) && toolNumber !== activeCutNum) return 0;
    if (slot?.kind === "drill" && toolHasInternalOp.get(toolNumber)) return 1;
    if (toolHasInternalOp.get(toolNumber) && toolNumber !== activeCutNum) return 2;
    if (toolHasInternalOp.get(toolNumber)) return 3;
    return 4;
  };
  const stagePriority = (path) => {
    if (path.stage === "hole" || path.kind === "hole") return 0;
    if (path.stage === "groove") return 1;
    if (path.stage === "linear") return 2;
    if (path.stage === "cutout" || path.kind === "cutout") return 3;
    if (path.stage === "profile" || path.kind === "profile") return 4;
    return 1;
  };
  const partPaths = rawPartPaths.sort(
    (a, b) => toolPhaseRank(a.path.toolNumber) - toolPhaseRank(b.path.toolNumber) || a.path.toolNumber - b.path.toolNumber || stagePriority(a.path) - stagePriority(b.path) || (partRanks.get(a.partIndex) ?? 0) - (partRanks.get(b.partIndex) ?? 0) || a.operationIndex - b.operationIndex
  ).map(({ path }) => path);
  const screwHolePaths = (screwHoles ?? []).map((hole, index) => ({
    id: `sheet-screw-hole-${index + 1}`,
    kind: "hole",
    stage: "hole",
    center: [hole.x, hole.y],
    radius: 0,
    closed: false,
    toolNumber: hole.toolNumber,
    toolDiameter: hole.diameter,
    depth: hole.depth
  }));
  return [...screwHolePaths, ...partPaths];
}
function drawerSlideGrooveForCnc(part, profile, toolOverrides) {
  const slideLength = part.drawerSlideLengthMm;
  if (typeof slideLength !== "number" || !Number.isFinite(slideLength) || slideLength <= 0 || !part.grooves.length) return part;
  const drawerGrooveTool = findEnabledToolByNumber(profile, toolOverrides?.drawerGrooveToolNumber, false) ?? findEnabled4mmFlatRouter(profile) ?? profile.tools.find((tool) => tool.toolNumber === profile.activeCutToolNumber);
  return {
    ...part,
    grooves: part.grooves.map((groove) => {
      if (groove.kind === "slot") return groove;
      const horizontal = part.drawerSlideAxis ? part.drawerSlideAxis === "x" : Math.abs(groove.x2 - groove.x1) >= Math.abs(groove.y2 - groove.y1);
      const sideLength = horizontal ? part.w : part.h;
      if (sideLength <= 0) return groove;
      const overhangMm = typeof part.drawerSlideGrooveOverhangMm === "number" && Number.isFinite(part.drawerSlideGrooveOverhangMm) && part.drawerSlideGrooveOverhangMm >= 0 ? part.drawerSlideGrooveOverhangMm : DRAWER_SLIDE_GROOVE_OVERHANG_MM;
      const grooveLength = slideLength + 2 * overhangMm;
      const acrossOffset = horizontal ? (Math.min(groove.y1, groove.y2) + Math.max(groove.y1, groove.y2)) / 2 : (Math.min(groove.x1, groove.x2) + Math.max(groove.x1, groove.x2)) / 2;
      const start = (sideLength - grooveLength) / 2;
      const end = start + grooveLength;
      const width = Math.max(groove.width, drawerGrooveTool?.diameter ?? 4);
      if (horizontal) {
        return {
          ...groove,
          x1: start,
          y1: acrossOffset - width / 2,
          x2: end,
          y2: acrossOffset + width / 2,
          width
        };
      }
      return {
        ...groove,
        x1: acrossOffset - width / 2,
        y1: start,
        x2: acrossOffset + width / 2,
        y2: end,
        width
      };
    })
  };
}
function generateCncSheetProgram(sheet, profile, setup, options, unplacedCount = 0) {
  const issues = [];
  if (!sheet.placed.length) issues.push("The selected sheet has no placed parts.");
  if (unplacedCount > 0) issues.push(`${unplacedCount} part(s) remain unplaced in this material group; resolve nesting before generating a sheet program.`);
  if (Math.abs(setup.stockWidth - sheet.sheetW) > 0.01 || Math.abs(setup.stockHeight - sheet.sheetH) > 0.01) {
    issues.push("Simulation stock dimensions must match the selected nested sheet.");
  }
  if ((profile.controller === "artcam-atc" || profile.controller === "syntec-atc") && Math.abs(setup.stockThickness - sheet.thickness) > 0.01) {
    issues.push(`${profile.controller === "syntec-atc" ? "Syntec" : "ArtCAM-reference"} stock thickness must match the selected nested sheet for bottom-referenced Z output.`);
  }
  if (!Number.isFinite(options.sheetMargin) || options.sheetMargin < 0) issues.push("Sheet margin must be a finite non-negative value.");
  if (options.requireClampHoles && (options.screwHoles?.length ?? 0) < 3) {
    issues.push(`At least 3 clamp holes must fit along the selected X0 or Y0 edge; adjust the layout or disable clamp holes.`);
  }
  const holdDownMode = options.holdDownMode ?? "none";
  const usesTabs = holdDownMode === "tabs" || holdDownMode === "both";
  const usesOnionSkin = holdDownMode === "onion-skin" || holdDownMode === "both";
  if (usesTabs) {
    if (!Number.isInteger(options.tabCount) || options.tabCount < 2) issues.push("Use at least two holding tabs on each closed contour.");
    if (!Number.isFinite(options.tabWidth) || options.tabWidth <= 0) issues.push("Tab width must be greater than zero.");
    if (!Number.isFinite(options.tabThickness) || options.tabThickness <= 0 || options.tabThickness >= sheet.thickness) {
      issues.push("Tab thickness must be greater than zero and less than the sheet thickness.");
    }
  }
  if (usesOnionSkin) {
    const skin = options.onionSkinMm ?? 0;
    if (!Number.isFinite(skin) || skin <= 0 || skin >= sheet.thickness) {
      issues.push("Onion-skin thickness must be greater than zero and less than the sheet thickness.");
    }
  }
  const activeCutTool = profile.tools.find((tool) => tool.toolNumber === profile.activeCutToolNumber);
  const activeDrillTool = profile.activeDrillToolNumber === 0 ? void 0 : profile.tools.find((tool) => tool.toolNumber === profile.activeDrillToolNumber);
  if (!activeCutTool?.enabled || activeCutTool.kind !== "router") issues.push("The active cutting tool must be enabled and configured as a router/end mill.");
  if (profile.activeDrillToolNumber !== 0 && (!activeDrillTool?.enabled || activeDrillTool.kind !== "drill")) {
    issues.push("The active drilling tool must be enabled and configured as a drill, or disable the drill assignment to route holes with the cutter.");
  }
  const isSupportedController = profile.controller === "grbl" || profile.controller === "mach3" || profile.controller === "linuxcnc" || profile.controller === "iso-tap" || profile.controller === "syntec-atc" || profile.controller === "artcam-atc";
  if (!isSupportedController) {
    issues.push("Choose a supported CNC post-processor in Settings \u2192 Workshop.");
  }
  if (!sheet.placed.length) return { program: "", issues: [...new Set(issues)], moves: [] };
  const isBottomRef = isWorkshopLockedBottomZProfile(profile) || options.materialZZero !== "top";
  if (profile.controller === "artcam-atc") {
    if (!Number.isInteger(options.toolNumber)) issues.push("Select one tool for the ArtCAM-reference single-tool file.");
    else if (!profile.tools.some((tool) => tool.toolNumber === options.toolNumber && tool.enabled)) {
      issues.push(`T${options.toolNumber} must be an enabled tool in the active machine profile.`);
    }
    if (isBottomRef && setup.safeZ <= sheet.thickness) issues.push("ArtCAM-reference safe Z must be above the sheet top surface (stock thickness).");
  }
  if (profile.controller === "syntec-atc" && isBottomRef && setup.safeZ <= sheet.thickness) {
    issues.push("Syntec safe Z must be above the sheet top surface (stock thickness) because this post uses bottom-referenced Z.");
  }
  if (profile.controller === "syntec-atc") {
    issues.push(...validateSyntecMachineCoordinates(options, sheet.thickness, isBottomRef, profile));
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)], moves: [] };
  const paths = generateCncSheetToolpaths(
    sheet,
    profile,
    options.sheetMargin,
    options.grooveDepth,
    options.partOrder,
    options.startNodesByPart,
    options.screwHoles,
    options.toolOverrides
  );
  for (const path of paths) {
    if (path.kind !== "groove" || !path.points?.length) continue;
    const ownerIndex = Number(path.id.match(/^part-(\d+)-/)?.[1]) - 1;
    const owner = sheet.placed[ownerIndex]?.part;
    if (!owner || typeof owner.drawerSlideLengthMm !== "number") continue;
    const radius = path.toolDiameter / 2;
    const minX = Math.min(...path.points.map(([x]) => x)) - radius;
    const maxX = Math.max(...path.points.map(([x]) => x)) + radius;
    const minY = Math.min(...path.points.map(([, y]) => y)) - radius;
    const maxY = Math.max(...path.points.map(([, y]) => y)) + radius;
    if (minX < 0 || minY < 0 || maxX > sheet.sheetW || maxY > sheet.sheetH) {
      issues.push(`${path.id}: selected slide groove cutter envelope extends outside the sheet; reposition the part or use a shorter slide.`);
      continue;
    }
    const collision = sheet.placed.find((placed, index) => {
      if (index === ownerIndex) return false;
      const left = placed.x + options.sheetMargin;
      const right = left + placed.w;
      const bottom = placed.y + options.sheetMargin;
      const top = bottom + placed.h;
      return minX < right && maxX > left && minY < top && maxY > bottom;
    });
    if (collision) {
      issues.push(`${path.id}: selected slide groove cutter envelope would cut neighboring part "${collision.part.name}"; move the part or use a shorter slide.`);
    }
  }
  for (const [index, hole] of (options.screwHoles ?? []).entries()) {
    if (![hole.x, hole.y, hole.diameter, hole.depth].every(Number.isFinite) || hole.diameter <= 0 || hole.depth <= 0 || hole.depth > sheet.thickness) {
      issues.push(`Screw hole ${index + 1} must have finite coordinates and a positive depth no greater than the sheet thickness.`);
      continue;
    }
    if (hole.depth >= sheet.thickness) {
      issues.push(`Sheet clamping hole ${index + 1} must not pass through the sheet.`);
    }
    if (Math.abs(hole.diameter - ATC_CLAMP_HOLE_DIAMETER) > 0.1) {
      issues.push(`Sheet clamping hole ${index + 1} must be \xD8${ATC_CLAMP_HOLE_DIAMETER}mm.`);
    }
    const holeRadius = hole.diameter / 2;
    if (hole.x < holeRadius + CNC_CLAMP_HOLE_EDGE_CLEARANCE || sheet.sheetW - hole.x < holeRadius + CNC_CLAMP_HOLE_EDGE_CLEARANCE || hole.y < holeRadius + CNC_CLAMP_HOLE_EDGE_CLEARANCE || sheet.sheetH - hole.y < holeRadius + CNC_CLAMP_HOLE_EDGE_CLEARANCE) {
      issues.push(`Screw hole ${index + 1} must keep at least ${CNC_CLAMP_HOLE_EDGE_CLEARANCE}mm between the hole edge and the sheet edge.`);
    }
    const tool = profile.tools.find((candidate) => candidate.toolNumber === hole.toolNumber);
    if (!tool?.enabled || tool.kind !== "drill" || Math.abs(tool.diameter - hole.diameter) > 0.1) {
      issues.push(`Screw hole ${index + 1} requires an enabled T${hole.toolNumber} drill matching the \xD8${number(hole.diameter)}mm hole.`);
    }
    for (const placed of sheet.placed) {
      const left = placed.x + options.sheetMargin;
      const right = left + placed.w;
      const bottom = placed.y + options.sheetMargin;
      const top = bottom + placed.h;
      const dx = Math.max(left - hole.x, 0, hole.x - right);
      const dy = Math.max(bottom - hole.y, 0, hole.y - top);
      const minDistance = hole.diameter / 2 + (options.screwHolePartClearance ?? 0);
      if (Math.hypot(dx, dy) < minDistance) {
        issues.push(`Screw hole ${index + 1} is too close to part "${placed.part.name}"; move the part or disable screw holes.`);
        break;
      }
    }
  }
  if (profile.controller === "artcam-atc" && !paths.some((path) => path.toolNumber === options.toolNumber)) {
    issues.push(`No sheet operations use T${options.toolNumber ?? "(selected tool)"}.`);
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)], moves: [] };
  const sheetPart = {
    ...sheet.placed[0].part,
    cabName: "Nested sheet",
    name: `Sheet ${sheet.index + 1}`,
    w: sheet.sheetW,
    h: sheet.sheetH,
    thickness: sheet.thickness,
    qty: 1,
    shape: "rect",
    outline: [],
    holes: [],
    grooves: [],
    cutouts: []
  };
  for (const [index, placed] of sheet.placed.entries()) {
    const partPaths = generateToolpaths(placed.part, profile, void 0, options.toolOverrides);
    const maxProfileToolDia = Math.max(
      activeCutTool?.diameter ?? 0,
      ...partPaths.map((p) => p.kind === "profile" ? p.toolDiameter : 0)
    );
    const allowance = Math.max(options.sheetMargin, maxProfileToolDia) + 1;
    const localSetup = {
      ...setup,
      stockWidth: placed.part.w + allowance * 2,
      stockHeight: placed.part.h + allowance * 2,
      stockThickness: sheet.thickness,
      clamps: []
    };
    issues.push(...validateToolpathSetup(placed.part, profile, localSetup, partPaths).filter((issue) => issue.level === "error").map((issue) => `Part ${index + 1} (${placed.part.name}): ${issue.message}`));
    if (placed.part.grooves.length > 0 && (!Number.isFinite(options.grooveDepth) || options.grooveDepth <= 0 || options.grooveDepth > placed.part.thickness)) {
      issues.push(`Part ${index + 1} (${placed.part.name}): groove depth must be greater than zero and no deeper than the part.`);
    }
  }
  issues.push(...validateToolpathSetup(sheetPart, profile, setup, paths).filter((issue) => issue.level === "error").map((issue) => issue.message));
  if (usesTabs) {
    for (const path of paths.filter((candidate) => candidate.closed && candidate.kind !== "hole")) {
      const length = pathLength(contourPoints(path));
      if (options.tabCount > 0 && options.tabWidth * options.tabCount >= length) issues.push(`${path.id}: tab width/count exceed the contour length.`);
      if (activeCutTool && options.tabWidth <= activeCutTool.diameter) issues.push(`${path.id}: holding tab width must exceed the ${number(activeCutTool.diameter)}mm cutter diameter.`);
    }
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)], moves: [] };
  let outputPaths = profile.controller === "artcam-atc" ? paths.filter((path) => path.toolNumber === options.toolNumber) : paths;
  const sheetStartCursor = (() => {
    if (profile.controller === "syntec-atc") {
      const hx = options.machineHomeX ?? profile.homeX ?? 0;
      const hy = options.machineHomeY ?? profile.homeY ?? 0;
      return [
        setup.origin.includes("right") ? setup.stockWidth - hx : hx,
        setup.origin.includes("top") ? setup.stockHeight - hy : hy
      ];
    }
    return [
      setup.origin.includes("right") ? setup.stockWidth : 0,
      setup.origin.includes("top") ? setup.stockHeight : 0
    ];
  })();
  if (profile.controller === "syntec-atc") {
    outputPaths = optimizeSheetHolesOnly(outputPaths, setup.origin, sheetStartCursor);
  } else if (options.optimizeRapids === true) {
    const requestedOrder = options.partOrder ?? cncSheetPartOrder(sheet);
    const lastPartIdx = requestedOrder.at(-1);
    const lastProfileId = lastPartIdx != null ? `part-${lastPartIdx + 1}-part-profile` : void 0;
    outputPaths = optimizeSheetPathOrder(outputPaths, setup.origin, lastProfileId, sheetStartCursor);
  } else {
    outputPaths = optimizeSheetHolesOnly(outputPaths, setup.origin, sheetStartCursor);
  }
  const pieceNumbersByPartIndex = Object.fromEntries(
    sheet.placed.map((placed, index) => [index, Number.isFinite(placed.part.partNumber) ? placed.part.partNumber : null])
  );
  return renderProgram(
    sheetPart,
    profile,
    setup,
    { ...options, pieceNumbersByPartIndex },
    outputPaths,
    0,
    0
  );
}
function pathAnchorPoints(path, origin) {
  if (path.center && path.radius === 0) {
    return { start: path.center, end: path.center };
  }
  const pts = conventionalCutPoints(path, contourPoints(path), origin);
  if (!pts.length) return { start: [0, 0], end: [0, 0] };
  return { start: pts[0], end: pts[pts.length - 1] };
}
function holeFeatureKey(path) {
  const m = path.id.match(/^((?:part-\d+-)?hole-\d+)-(?:ring-\d+|center)$/);
  return m ? `${path.toolNumber}:hole:${m[1]}` : `${path.toolNumber}:path:${path.id}`;
}
function orderHoleUnitsNearest(holes, origin, startCursor) {
  if (holes.length <= 1) {
    const endCursor2 = holes.length === 1 ? pathAnchorPoints(holes[0], origin).end : startCursor;
    return { ordered: holes.slice(), endCursor: endCursor2 };
  }
  const groups = /* @__PURE__ */ new Map();
  for (const h of holes) {
    const key = holeFeatureKey(h);
    const list = groups.get(key);
    if (list) list.push(h);
    else groups.set(key, [h]);
  }
  const units = Array.from(groups.values());
  const { ordered, endCursor } = orderItemsNearestNeighbor(
    units,
    startCursor,
    (unit) => {
      const first = unit[0];
      return first.center ?? pathAnchorPoints(first, origin).start;
    },
    (unit) => {
      const last = unit[unit.length - 1];
      return last.center ?? pathAnchorPoints(last, origin).end;
    }
  );
  return { ordered: ordered.flat(), endCursor };
}
function optimizeSheetHolesOnly(paths, origin, startCursor) {
  const out = [];
  let cursor = [startCursor[0], startCursor[1]];
  let i = 0;
  while (i < paths.length) {
    const p = paths[i];
    if (p.kind !== "hole") {
      out.push(p);
      cursor = pathAnchorPoints(p, origin).end;
      i++;
      continue;
    }
    const toolNum = p.toolNumber;
    const isScrew = p.id.startsWith("sheet-screw-hole-");
    const run = [];
    while (i < paths.length && paths[i].kind === "hole" && paths[i].toolNumber === toolNum && paths[i].id.startsWith("sheet-screw-hole-") === isScrew) {
      run.push(paths[i]);
      i++;
    }
    const { ordered, endCursor } = orderHoleUnitsNearest(run, origin, cursor);
    out.push(...ordered);
    cursor = endCursor;
  }
  return out;
}
function optimizeSheetPathOrder(paths, origin, lastProfileId, startCursor = [0, 0]) {
  const screwHoles = paths.filter((p) => p.id.startsWith("sheet-screw-hole-"));
  const rest = paths.filter((p) => !p.id.startsWith("sheet-screw-hole-"));
  const ordered = [];
  let cursor = [startCursor[0], startCursor[1]];
  const pickNearest = (pool, pinnedLastId) => {
    const remaining = [...pool];
    let pinned;
    if (pinnedLastId) {
      const idx = remaining.findIndex((p) => p.id === pinnedLastId);
      if (idx >= 0) pinned = remaining.splice(idx, 1)[0];
    }
    const { ordered: sorted, endCursor } = orderItemsNearestNeighbor(
      remaining,
      cursor,
      (p) => pathAnchorPoints(p, origin).start,
      (p) => pathAnchorPoints(p, origin).end
    );
    ordered.push(...sorted);
    cursor = endCursor;
    if (pinned) {
      ordered.push(pinned);
      cursor = pathAnchorPoints(pinned, origin).end;
    }
  };
  if (screwHoles.length) {
    const { ordered: sortedScrews, endCursor } = orderHoleUnitsNearest(screwHoles, origin, cursor);
    ordered.push(...sortedScrews);
    cursor = endCursor;
  }
  const kinds = ["hole", "groove", "cutout", "profile"];
  for (const kind of kinds) {
    const bucket = rest.filter((p) => p.kind === kind);
    if (!bucket.length) continue;
    const toolOrder = [];
    for (const p of bucket) {
      if (!toolOrder.includes(p.toolNumber)) toolOrder.push(p.toolNumber);
    }
    for (let ti = 0; ti < toolOrder.length; ti++) {
      const tn = toolOrder[ti];
      const sub = bucket.filter((p) => p.toolNumber === tn);
      if (kind === "hole") {
        const { ordered: sortedHoles, endCursor } = orderHoleUnitsNearest(sub, origin, cursor);
        ordered.push(...sortedHoles);
        cursor = endCursor;
      } else {
        const pinId = kind === "profile" && lastProfileId && sub.some((p) => p.id === lastProfileId) ? lastProfileId : void 0;
        pickNearest(sub, pinId);
      }
    }
  }
  return ordered;
}
function buildPassSchedule(path, depth, stepDown, options, isArtcamReference, pointCount) {
  const isTabbedCapable = path.kind !== "hole" && (!isArtcamReference || path.kind === "profile") && path.closed && pointCount > 2;
  const holdDownMode = options.holdDownMode ?? "none";
  const onionSkin = options.onionSkinMm ?? 0;
  if (path.kind === "profile" && isTabbedCapable && (holdDownMode === "onion-skin" || holdDownMode === "both") && Number.isFinite(onionSkin) && onionSkin > 0 && onionSkin < depth) {
    const roughDepth = depth - onionSkin;
    const roughDepths = computeEqualStepDownDepths(roughDepth, stepDown);
    const schedule = roughDepths.map((passDepth) => ({ passDepth, useTabs: false }));
    schedule.push({ passDepth: depth, useTabs: holdDownMode === "both" });
    return schedule;
  }
  const depths = computeEqualStepDownDepths(depth, stepDown);
  return depths.map((passDepth, index) => ({
    passDepth,
    useTabs: (holdDownMode === "tabs" || holdDownMode === "both") && isTabbedCapable && index === depths.length - 1
  }));
}
function buildRampPrefix(sheetPts, rampLength) {
  const dists = cumulativeDistances(sheetPts);
  const totalLen = dists[dists.length - 1] ?? 0;
  if (sheetPts.length < 2 || totalLen <= 1e-6) {
    return { rampPts: sheetPts.slice(0, 1), rampDistances: [0], rampEndIndex: 0, remainingStartDist: 0 };
  }
  const target = Math.max(0.5, Math.min(rampLength, totalLen));
  const rampPts = [sheetPts[0]];
  const rampDistances = [0];
  let endIndex = 1;
  for (let i = 1; i < sheetPts.length; i++) {
    if (dists[i] <= target + 1e-6) {
      rampPts.push(sheetPts[i]);
      rampDistances.push(dists[i]);
      endIndex = i;
      if (Math.abs(dists[i] - target) <= 1e-6) break;
    } else {
      const segLen = dists[i] - dists[i - 1];
      const ratio = segLen > 0 ? (target - dists[i - 1]) / segLen : 1;
      const ix = sheetPts[i - 1][0] + (sheetPts[i][0] - sheetPts[i - 1][0]) * ratio;
      const iy = sheetPts[i - 1][1] + (sheetPts[i][1] - sheetPts[i - 1][1]) * ratio;
      rampPts.push([ix, iy]);
      rampDistances.push(target);
      endIndex = i - 1;
      break;
    }
  }
  return { rampPts, rampDistances, rampEndIndex: endIndex, remainingStartDist: rampDistances[rampDistances.length - 1] };
}
function renderProgram(part, profile, setup, options, paths, stockLeft, stockBottom) {
  const activeCutTool = profile.tools.find((tool) => tool.toolNumber === profile.activeCutToolNumber);
  if (!activeCutTool) return { program: "", issues: ["The active cutting tool is not configured."], moves: [] };
  const toolRuns = [];
  for (const path of paths) {
    const currentRun = toolRuns.at(-1);
    if (currentRun?.toolNumber === path.toolNumber) currentRun.paths.push(path);
    else toolRuns.push({ toolNumber: path.toolNumber, paths: [path] });
  }
  const isArtcamReference = profile.controller === "artcam-atc";
  const isSyntec = profile.controller === "syntec-atc";
  const isBottomReferenced = isWorkshopLockedBottomZProfile(profile) || (isArtcamReference || isSyntec) && options.materialZZero !== "top";
  const workOffset = options.workOffset ?? "G54";
  const parkMode = options.parkMode ?? "safe-z";
  const vacuumControl = options.vacuumControl === true && !isSyntec;
  const emitMetricG21 = options.emitMetricG21 === true;
  const useCannedDrill = options.useCannedDrill === true;
  const rampEnabled = options.rampEnabled === true;
  const rampLengthMm = Math.max(2, Math.min(80, options.rampLengthMm ?? 20));
  const exactStopG61 = options.exactStopG61 === true;
  const useArcForAllPosts = true;
  const clearanceTopRel = isBottomReferenced ? setup.safeZ - setup.stockThickness : setup.safeZ;
  const machineHomeX = options.machineHomeX ?? profile.homeX ?? 0;
  const machineHomeY = options.machineHomeY ?? profile.homeY ?? 3050;
  const machineParkZ = options.machineParkZ ?? profile.parkZ ?? 120;
  const firstTool = toolRuns[0] && profile.tools.find((candidate) => candidate.toolNumber === toolRuns[0].toolNumber);
  if (isArtcamReference && (!options.toolNumber || toolRuns.length !== 1 || !firstTool)) {
    return { program: "", issues: ["ArtCAM-reference output requires exactly one configured tool per file."], moves: [] };
  }
  const lines = [];
  const moves = [];
  let curPos = [0, 0, clearanceTopRel];
  const emitLine = (text) => {
    lines.push(text);
    return lines.length;
  };
  const recordMove = (lineNumber, spec) => {
    const from = [curPos[0], curPos[1], curPos[2]];
    const to = [spec.to[0], spec.to[1], spec.to[2]];
    const distanceMm = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    moves.push({
      lineNumber,
      kind: spec.kind,
      operationKind: spec.operationKind,
      operationId: spec.operationId,
      toolNumber: spec.toolNumber,
      toolDiameter: spec.toolDiameter,
      passNumber: spec.passNumber,
      totalPasses: spec.totalPasses,
      from,
      to,
      feedRate: spec.feedRate,
      distanceMm
    });
    curPos = to;
  };
  const emitArcSubMoves = (lineNumber, center, fromPt, toPt, fromZ, toZ, clockwise, opKind, opId, toolNumber, toolDiameter, passNumber, totalPasses, feedRate) => {
    const r = Math.hypot(fromPt[0] - center[0], fromPt[1] - center[1]);
    const a1 = Math.atan2(fromPt[1] - center[1], fromPt[0] - center[0]);
    let a2 = Math.atan2(toPt[1] - center[1], toPt[0] - center[0]);
    if (clockwise) {
      while (a2 >= a1 - 1e-6) a2 -= Math.PI * 2;
    } else {
      while (a2 <= a1 + 1e-6) a2 += Math.PI * 2;
    }
    const steps = 16;
    const isRamp = toZ < fromZ - 1e-5;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const ang = a1 + (a2 - a1) * t;
      const px = s === steps ? toPt[0] : center[0] + Math.cos(ang) * r;
      const py = s === steps ? toPt[1] : center[1] + Math.sin(ang) * r;
      const pz = fromZ + (toZ - fromZ) * t;
      recordMove(lineNumber, {
        kind: isRamp ? "ramp" : "cut",
        operationKind: opKind,
        operationId: opId,
        toolNumber,
        toolDiameter,
        passNumber,
        totalPasses,
        to: [px, py, pz],
        feedRate
      });
    }
  };
  if (isArtcamReference && firstTool) {
    emitLine(`(CNC-PRO ${controllerName(profile.controller)} program - single tool)`);
    emitLine(`(STOCK) (X=${setup.stockWidth.toFixed(3)}, Y=${setup.stockHeight.toFixed(3)}, Z=${setup.stockThickness.toFixed(3)})`);
    emitLine(`(XY work zero: ${setup.origin}; Z0: bottom of stock; verify ${workOffset} setup)`);
    emitLine(`(Verify the controller, tool length offset, spindle direction, workholding and clearances before cycle start)`);
    if (emitMetricG21) emitLine("G21");
    emitLine(`G90 G80 ${workOffset}`);
    if (exactStopG61) emitLine("G61");
    emitLine(`T${firstTool.toolNumber}`);
    emitLine(`G43 H${firstTool.toolNumber}`);
    emitLine(`(TOOL NUMBER:${firstTool.toolNumber}) (${firstTool.diameter.toFixed(3)} mm dia. ${safeComment(firstTool.name)})`);
    emitLine(`G0 Z${artcamNumber(setup.safeZ)}`);
    emitLine(`M3 S${artcamNumber(firstTool.spindleSpeed > 0 ? firstTool.spindleSpeed : profile.spindleSpeed)}`);
    if (vacuumControl) emitLine("M8");
  } else if (isSyntec) {
    emitLine(`(${safeComment(part.name)})`);
    emitLine(`(STOCK) (X=${setup.stockWidth.toFixed(3)}, Y=${setup.stockHeight.toFixed(3)}, Z=${setup.stockThickness.toFixed(3)})`);
    emitLine(`G90 G80 ${workOffset}`);
    if (exactStopG61) emitLine("G61");
  } else {
    emitLine(`(CNC-PRO ${controllerName(profile.controller)} program)`);
    emitLine(`(${safeComment(part.cabName)} - ${safeComment(part.name)})`);
    emitLine(`(Units: mm; XY work zero: ${setup.origin}; Z0: top of stock)`);
    emitLine(`(Verify tooling, work offsets, workholding, spindle direction and clearances before cycle start)`);
    emitLine("G21");
    emitLine("G90");
    emitLine("G17");
    emitLine("G94");
    emitLine(workOffset);
    if (exactStopG61) emitLine("G61");
    emitLine(`G0 Z${number(setup.safeZ)}`);
  }
  let directionCommentAdded = false;
  for (const [runIndex, { toolNumber, paths: toolPaths }] of toolRuns.entries()) {
    const tool = profile.tools.find((candidate) => candidate.toolNumber === toolNumber) ?? activeCutTool;
    const spindleSpeed = tool.spindleSpeed > 0 ? tool.spindleSpeed : profile.spindleSpeed;
    const rapidRate = profile.rapidRate > 0 ? profile.rapidRate : 6e3;
    if (isArtcamReference) {
      if (toolNumber !== options.toolNumber) return { program: "", issues: ["ArtCAM-reference output cannot mix tools in one file."], moves: [] };
    } else if (isSyntec) {
      if (runIndex > 0) {
        const rLine = emitLine(`G0 Z${artcamNumber(machineParkZ)}`);
        recordMove(rLine, {
          kind: "retract",
          operationKind: "system",
          operationId: `tool-change-${toolNumber}`,
          toolNumber,
          toolDiameter: tool.diameter,
          passNumber: 1,
          totalPasses: 1,
          to: [curPos[0], curPos[1], machineParkZ],
          feedRate: rapidRate
        });
        emitLine("M5");
        emitLine("G49");
      }
      emitLine(`T${toolNumber}`);
      emitLine(`(TOOL NUMBER:${toolNumber}) (${safeComment(tool.name)})`);
      emitLine(`G43 H${toolNumber}`);
      if (runIndex === 0) {
        emitLine(`G0 X${artcamNumber(machineHomeX)} Y${artcamNumber(machineHomeY)} M3 S${Math.round(spindleSpeed)}`);
      } else {
        const homeLine = emitLine(`G0 X${artcamNumber(machineHomeX)} Y${artcamNumber(machineHomeY)}`);
        recordMove(homeLine, {
          kind: "rapid",
          operationKind: "system",
          operationId: `tool-change-home-${toolNumber}`,
          toolNumber,
          toolDiameter: tool.diameter,
          passNumber: 1,
          totalPasses: 1,
          to: [machineHomeX, machineHomeY, machineParkZ],
          feedRate: rapidRate
        });
        emitLine(`M3 S${Math.round(spindleSpeed)}`);
      }
    } else {
      emitLine("");
      emitLine(`(Tool T${toolNumber}: ${safeComment(tool.name)} dia ${number(tool.diameter)} mm)`);
      if (vacuumControl && runIndex > 0) emitLine("M9");
      emitLine("M5");
      if (profile.controller === "grbl") {
        emitLine(`M0 (Install T${toolNumber} - ${safeComment(tool.name)} - then resume)`);
      } else {
        emitLine(`T${toolNumber} M6`);
      }
      emitLine(`S${number(spindleSpeed)} M3`);
      emitLine("G4 P2");
      if (vacuumControl) emitLine("M8");
    }
    const format = isSyntec || isArtcamReference || isBottomReferenced ? artcamNumber : number;
    const clearanceZ = format(setup.safeZ);
    const plungeFeedStr = isSyntec ? String(Math.round(tool.plungeRate)) : format(tool.plungeRate);
    const cutFeedStr = isSyntec ? String(Math.round(tool.feedRate)) : format(tool.feedRate);
    const zCoord = (topRelDepth) => isBottomReferenced ? artcamNumber(Math.max(0, setup.stockThickness + topRelDepth)) : isSyntec || isArtcamReference ? artcamNumber(topRelDepth) : number(topRelDepth);
    const areaClearanceGroupKey = (candidate) => {
      const grooveMatch = candidate.id.match(/^((?:part-\d+-)?groove-\d+)-pass-\d+$/);
      if (grooveMatch) return `${candidate.toolNumber}:groove:${grooveMatch[1]}`;
      const holeMatch = candidate.id.match(/^((?:part-\d+-)?hole-\d+)-(?:ring-\d+|center)$/);
      if (holeMatch) return `${candidate.toolNumber}:hole:${holeMatch[1]}`;
      return null;
    };
    const featureGroups = [];
    for (const candidate of toolPaths) {
      const gKey = areaClearanceGroupKey(candidate);
      const prevGroup = featureGroups.at(-1);
      if (gKey && prevGroup && areaClearanceGroupKey(prevGroup[0]) === gKey) {
        prevGroup.push(candidate);
      } else {
        featureGroups.push([candidate]);
      }
    }
    for (const group of featureGroups) {
      const leadPath = group[0];
      const groupDepth = Math.max(...group.map((p) => pathDepth(part, p, options)));
      const stepDown = tool.maxStepDown;
      if (!Number.isFinite(groupDepth) || groupDepth <= 0 || !Number.isFinite(stepDown) || stepDown <= 0) {
        return { program: "", issues: [`${leadPath.id}: operation depth and tool step-down must be positive finite values.`], moves: [] };
      }
      const preparedSubPaths = group.map((subPath) => {
        const pts = conventionalCutPoints(subPath, contourPoints(subPath), setup.origin);
        return { subPath, rawSheetPts: pts };
      }).filter((entry) => entry.rawSheetPts.length > 0);
      if (!preparedSubPaths.length) continue;
      if (!directionCommentAdded) {
        emitLine("(Cut direction: conventional; external profiles CCW, internal contours CW)");
        directionCommentAdded = true;
      }
      const isMultiRing = preparedSubPaths.length > 1;
      const singleEntry = preparedSubPaths[0];
      const isSingleDirectDrill = !isMultiRing && singleEntry.subPath.kind === "hole" && singleEntry.subPath.radius === 0;
      if (isSingleDirectDrill && useCannedDrill) {
        const path = singleEntry.subPath;
        const sheetPt = singleEntry.rawSheetPts[0];
        const mPt = xyAtOrigin(sheetPt, setup, stockLeft, stockBottom);
        const rTopRel = Math.min(clearanceTopRel, 2);
        const rZ = zCoord(rTopRel);
        const targetZ = zCoord(-groupDepth);
        emitLine("");
        emitLine(`(${safeComment(path.kind)}: ${safeComment(path.id)})`);
        const ownerNumber = Number(path.id.match(/^part-(\d+)-/)?.[1]);
        const pieceNumber = ownerNumber > 0 ? options.pieceNumbersByPartIndex?.[ownerNumber - 1] : null;
        if (pieceNumber != null && Number.isFinite(pieceNumber)) emitLine(`(PIECE NUMBER: ${pieceNumber})`);
        const lClear = emitLine(`G0 Z${clearanceZ}`);
        recordMove(lClear, {
          kind: "retract",
          operationKind: path.kind,
          operationId: path.id,
          toolNumber,
          toolDiameter: path.toolDiameter,
          passNumber: 1,
          totalPasses: 1,
          to: [curPos[0], curPos[1], clearanceTopRel],
          feedRate: rapidRate
        });
        const lRapid = emitLine(`G0 X${format(mPt[0])} Y${format(mPt[1])}`);
        recordMove(lRapid, {
          kind: "rapid",
          operationKind: path.kind,
          operationId: path.id,
          toolNumber,
          toolDiameter: path.toolDiameter,
          passNumber: 1,
          totalPasses: 1,
          to: [sheetPt[0], sheetPt[1], clearanceTopRel],
          feedRate: rapidRate
        });
        const isPeck = groupDepth > stepDown + 1e-5;
        const drillLine = isPeck ? `G83 X${format(mPt[0])} Y${format(mPt[1])} Z${targetZ} R${rZ} Q${format(stepDown)} F${plungeFeedStr}` : `G81 X${format(mPt[0])} Y${format(mPt[1])} Z${targetZ} R${rZ} F${plungeFeedStr}`;
        const lDrill = emitLine(drillLine);
        recordMove(lDrill, {
          kind: "plunge",
          operationKind: path.kind,
          operationId: path.id,
          toolNumber,
          toolDiameter: path.toolDiameter,
          passNumber: 1,
          totalPasses: 1,
          to: [sheetPt[0], sheetPt[1], -groupDepth],
          feedRate: tool.plungeRate
        });
        recordMove(lDrill, {
          kind: "retract",
          operationKind: path.kind,
          operationId: path.id,
          toolNumber,
          toolDiameter: path.toolDiameter,
          passNumber: 1,
          totalPasses: 1,
          to: [sheetPt[0], sheetPt[1], rTopRel],
          feedRate: rapidRate
        });
        emitLine("G80");
        const lExit = emitLine(`G0 Z${clearanceZ}`);
        recordMove(lExit, {
          kind: "retract",
          operationKind: path.kind,
          operationId: path.id,
          toolNumber,
          toolDiameter: path.toolDiameter,
          passNumber: 1,
          totalPasses: 1,
          to: [sheetPt[0], sheetPt[1], clearanceTopRel],
          feedRate: rapidRate
        });
        continue;
      }
      emitLine("");
      emitLine(`(${safeComment(leadPath.kind)}: ${safeComment(leadPath.id)})`);
      const leadOwnerNumber = Number(leadPath.id.match(/^part-(\d+)-/)?.[1]);
      const leadPieceNumber = leadOwnerNumber > 0 ? options.pieceNumbersByPartIndex?.[leadOwnerNumber - 1] : null;
      if (leadPieceNumber != null && Number.isFinite(leadPieceNumber)) emitLine(`(PIECE NUMBER: ${leadPieceNumber})`);
      const schedule = isMultiRing ? computeEqualStepDownDepths(groupDepth, stepDown).map((passDepth) => ({ passDepth, useTabs: false })) : buildPassSchedule(singleEntry.subPath, groupDepth, stepDown, options, isArtcamReference, singleEntry.rawSheetPts.length);
      const totalPasses = schedule.length;
      const emittedSubComments = /* @__PURE__ */ new Set([leadPath.id]);
      const entrySheetPt = singleEntry.rawSheetPts[0];
      const entryMachPt = xyAtOrigin(entrySheetPt, setup, stockLeft, stockBottom);
      const lEntryClear = emitLine(`G0 Z${clearanceZ}`);
      recordMove(lEntryClear, {
        kind: "retract",
        operationKind: leadPath.kind,
        operationId: leadPath.id,
        toolNumber,
        toolDiameter: leadPath.toolDiameter,
        passNumber: 1,
        totalPasses,
        to: [curPos[0], curPos[1], clearanceTopRel],
        feedRate: rapidRate
      });
      const lEntryRapid = emitLine(`G0 X${format(entryMachPt[0])} Y${format(entryMachPt[1])}`);
      recordMove(lEntryRapid, {
        kind: "rapid",
        operationKind: leadPath.kind,
        operationId: leadPath.id,
        toolNumber,
        toolDiameter: leadPath.toolDiameter,
        passNumber: 1,
        totalPasses,
        to: [entrySheetPt[0], entrySheetPt[1], clearanceTopRel],
        feedRate: rapidRate
      });
      let prevPassDepth = 0;
      let lastToolX = entrySheetPt[0];
      let lastToolY = entrySheetPt[1];
      let lastToolDepth = 0;
      let lastOpKind = leadPath.kind;
      let lastOpId = leadPath.id;
      for (let passIdx = 0; passIdx < totalPasses; passIdx++) {
        const passNumber = passIdx + 1;
        const { passDepth, useTabs } = schedule[passIdx];
        const cutZ = zCoord(-passDepth);
        for (let subIdx = 0; subIdx < preparedSubPaths.length; subIdx++) {
          const { subPath: path, rawSheetPts: baseSheetPts } = preparedSubPaths[subIdx];
          if (!emittedSubComments.has(path.id)) {
            emitLine(`(${safeComment(path.kind)}: ${safeComment(path.id)})`);
            emittedSubComments.add(path.id);
          }
          const shouldReverseOpenPass = !isMultiRing && !path.closed && passIdx % 2 === 1;
          const rawSheetPts = shouldReverseOpenPass ? [...baseSheetPts].reverse() : baseSheetPts;
          const originalDistances = cumulativeDistances(rawSheetPts);
          const contourLength = originalDistances[originalDistances.length - 1];
          const tabCenters = Array.from({ length: options.tabCount }, (_, index) => (index + 0.5) * contourLength / options.tabCount);
          const distances = useTabs ? contourBreaks(rawSheetPts, options.tabCount, options.tabWidth) : originalDistances;
          const sheetPassPts = useTabs ? distances.map((distance) => pointAtDistance(rawSheetPts, distance)) : rawSheetPts;
          const xy = sheetPassPts.map((point) => xyAtOrigin(point, setup, stockLeft, stockBottom));
          const startSheet = sheetPassPts[0];
          const startMach = xy[0];
          const isDirectDrill = path.kind === "hole" && path.radius === 0;
          const useArc = useArcForAllPosts && path.center && path.radius != null && path.radius > 0 && !useTabs;
          const needXYMove = Math.hypot(startSheet[0] - lastToolX, startSheet[1] - lastToolY) > 1e-4;
          if (passIdx > 0 || subIdx > 0) {
            if (needXYMove) {
              const linkZTopRel = -lastToolDepth;
              const lLink = emitLine(`G1 X${format(startMach[0])} Y${format(startMach[1])} F${cutFeedStr}`);
              recordMove(lLink, {
                kind: "cut",
                operationKind: path.kind,
                operationId: path.id,
                toolNumber,
                toolDiameter: path.toolDiameter,
                passNumber,
                totalPasses,
                to: [startSheet[0], startSheet[1], linkZTopRel],
                feedRate: tool.feedRate
              });
              lastToolX = startSheet[0];
              lastToolY = startSheet[1];
            }
          }
          if (isDirectDrill) {
            const lPlunge = emitLine(`G1 Z${cutZ} F${plungeFeedStr}`);
            recordMove(lPlunge, {
              kind: "plunge",
              operationKind: path.kind,
              operationId: path.id,
              toolNumber,
              toolDiameter: path.toolDiameter,
              passNumber,
              totalPasses,
              to: [startSheet[0], startSheet[1], -passDepth],
              feedRate: tool.plungeRate
            });
            lastToolX = startSheet[0];
            lastToolY = startSheet[1];
            lastToolDepth = passDepth;
            lastOpKind = path.kind;
            lastOpId = path.id;
            continue;
          }
          const useRampHere = rampEnabled && (!isMultiRing || passIdx === 0 && subIdx === 0);
          if (useArc) {
            const centerSheet = path.center;
            const center = xyAtOrigin(centerSheet, setup, stockLeft, stockBottom);
            const start = xy[0];
            const oppositeSheet = [centerSheet[0] - path.radius, centerSheet[1]];
            const opposite = xyAtOrigin(oppositeSheet, setup, stockLeft, stockBottom);
            const originMirrors = setup.origin.includes("right") !== setup.origin.includes("top");
            const clockwise = path.kind !== "profile";
            const sheetClockwise = originMirrors ? !clockwise : clockwise;
            const motion = clockwise ? "G2" : "G3";
            const i1 = center[0] - start[0];
            const j1 = center[1] - start[1];
            const i2 = center[0] - opposite[0];
            const j2 = center[1] - opposite[1];
            if (useRampHere) {
              const entryZTopRel = -prevPassDepth;
              const midZTopRel = -(prevPassDepth + (passDepth - prevPassDepth) / 2);
              if (Math.abs(lastToolDepth - prevPassDepth) > 1e-5 || passIdx === 0 && subIdx === 0) {
                const lStartPlunge = emitLine(`G1 Z${zCoord(entryZTopRel)} F${plungeFeedStr}`);
                recordMove(lStartPlunge, {
                  kind: "plunge",
                  operationKind: path.kind,
                  operationId: path.id,
                  toolNumber,
                  toolDiameter: path.toolDiameter,
                  passNumber,
                  totalPasses,
                  to: [startSheet[0], startSheet[1], entryZTopRel],
                  feedRate: tool.plungeRate
                });
              }
              const lHelix1 = emitLine(
                `${motion} X${format(opposite[0])} Y${format(opposite[1])} Z${zCoord(midZTopRel)} I${format(i1)} J${format(j1)} F${cutFeedStr}`
              );
              emitArcSubMoves(
                lHelix1,
                centerSheet,
                startSheet,
                oppositeSheet,
                entryZTopRel,
                midZTopRel,
                sheetClockwise,
                path.kind,
                path.id,
                toolNumber,
                path.toolDiameter,
                passNumber,
                totalPasses,
                tool.feedRate
              );
              const lHelix2 = emitLine(
                `${motion} X${format(start[0])} Y${format(start[1])} Z${cutZ} I${format(i2)} J${format(j2)}`
              );
              emitArcSubMoves(
                lHelix2,
                centerSheet,
                oppositeSheet,
                startSheet,
                midZTopRel,
                -passDepth,
                sheetClockwise,
                path.kind,
                path.id,
                toolNumber,
                path.toolDiameter,
                passNumber,
                totalPasses,
                tool.feedRate
              );
              const lFlat1 = emitLine(
                `${motion} X${format(opposite[0])} Y${format(opposite[1])} I${format(i1)} J${format(j1)} F${cutFeedStr}`
              );
              emitArcSubMoves(
                lFlat1,
                centerSheet,
                startSheet,
                oppositeSheet,
                -passDepth,
                -passDepth,
                sheetClockwise,
                path.kind,
                path.id,
                toolNumber,
                path.toolDiameter,
                passNumber,
                totalPasses,
                tool.feedRate
              );
              const lFlat2 = emitLine(
                `${motion} X${format(start[0])} Y${format(start[1])} I${format(i2)} J${format(j2)}${isSyntec ? "" : ` F${cutFeedStr}`}`
              );
              emitArcSubMoves(
                lFlat2,
                centerSheet,
                oppositeSheet,
                startSheet,
                -passDepth,
                -passDepth,
                sheetClockwise,
                path.kind,
                path.id,
                toolNumber,
                path.toolDiameter,
                passNumber,
                totalPasses,
                tool.feedRate
              );
            } else {
              if (Math.abs(lastToolDepth - passDepth) > 1e-5 || passIdx === 0 && subIdx === 0) {
                const lPlunge = emitLine(`G1 Z${cutZ} F${plungeFeedStr}`);
                recordMove(lPlunge, {
                  kind: "plunge",
                  operationKind: path.kind,
                  operationId: path.id,
                  toolNumber,
                  toolDiameter: path.toolDiameter,
                  passNumber,
                  totalPasses,
                  to: [startSheet[0], startSheet[1], -passDepth],
                  feedRate: tool.plungeRate
                });
              }
              const lArc1 = emitLine(
                `${motion} X${format(opposite[0])} Y${format(opposite[1])} I${format(i1)} J${format(j1)} F${cutFeedStr}`
              );
              emitArcSubMoves(
                lArc1,
                centerSheet,
                startSheet,
                oppositeSheet,
                -passDepth,
                -passDepth,
                sheetClockwise,
                path.kind,
                path.id,
                toolNumber,
                path.toolDiameter,
                passNumber,
                totalPasses,
                tool.feedRate
              );
              const lArc2 = emitLine(
                `${motion} X${format(start[0])} Y${format(start[1])} I${format(i2)} J${format(j2)}${isSyntec ? "" : ` F${cutFeedStr}`}`
              );
              emitArcSubMoves(
                lArc2,
                centerSheet,
                oppositeSheet,
                startSheet,
                -passDepth,
                -passDepth,
                sheetClockwise,
                path.kind,
                path.id,
                toolNumber,
                path.toolDiameter,
                passNumber,
                totalPasses,
                tool.feedRate
              );
            }
            lastToolX = startSheet[0];
            lastToolY = startSheet[1];
            lastToolDepth = passDepth;
            lastOpKind = path.kind;
            lastOpId = path.id;
            continue;
          }
          if (useRampHere && sheetPassPts.length >= 2) {
            const entryDepth = prevPassDepth;
            if (Math.abs(lastToolDepth - entryDepth) > 1e-5 || passIdx === 0 && subIdx === 0) {
              const lStartPlunge = emitLine(`G1 Z${zCoord(-entryDepth)} F${plungeFeedStr}`);
              recordMove(lStartPlunge, {
                kind: "plunge",
                operationKind: path.kind,
                operationId: path.id,
                toolNumber,
                toolDiameter: path.toolDiameter,
                passNumber,
                totalPasses,
                to: [startSheet[0], startSheet[1], -entryDepth],
                feedRate: tool.plungeRate
              });
            }
            const { rampPts, rampDistances, rampEndIndex, remainingStartDist } = buildRampPrefix(sheetPassPts, rampLengthMm);
            const rampSpan = Math.max(1e-6, remainingStartDist);
            if (!path.closed) {
              const midDepth = entryDepth + (passDepth - entryDepth) * 0.5;
              for (let i = 1; i < rampPts.length; i++) {
                const frac = rampDistances[i] / rampSpan;
                const rz = -(entryDepth + (midDepth - entryDepth) * frac);
                const mp = xyAtOrigin(rampPts[i], setup, stockLeft, stockBottom);
                const lr = emitLine(`G1 X${format(mp[0])} Y${format(mp[1])} Z${zCoord(rz)} F${cutFeedStr}`);
                recordMove(lr, {
                  kind: "ramp",
                  operationKind: path.kind,
                  operationId: path.id,
                  toolNumber,
                  toolDiameter: path.toolDiameter,
                  passNumber,
                  totalPasses,
                  to: [rampPts[i][0], rampPts[i][1], rz],
                  feedRate: tool.feedRate
                });
              }
              for (let i = rampPts.length - 2; i >= 0; i--) {
                const frac = 1 - rampDistances[i] / rampSpan;
                const rz = -(midDepth + (passDepth - midDepth) * frac);
                const mp = xyAtOrigin(rampPts[i], setup, stockLeft, stockBottom);
                const lr = emitLine(`G1 X${format(mp[0])} Y${format(mp[1])} Z${zCoord(rz)} F${cutFeedStr}`);
                recordMove(lr, {
                  kind: "ramp",
                  operationKind: path.kind,
                  operationId: path.id,
                  toolNumber,
                  toolDiameter: path.toolDiameter,
                  passNumber,
                  totalPasses,
                  to: [rampPts[i][0], rampPts[i][1], rz],
                  feedRate: tool.feedRate
                });
              }
              for (let index = 1; index < xy.length; index++) {
                const point = xy[index];
                const sPt = sheetPassPts[index];
                const z = -passDepth;
                if (isSyntec || isArtcamReference || isBottomReferenced) {
                  const move = `X${artcamNumber(point[0])} Y${artcamNumber(point[1])} Z${zCoord(z)}`;
                  const lc = emitLine(isSyntec && index > 1 ? move : `G1 ${move} F${cutFeedStr}`);
                  recordMove(lc, {
                    kind: "cut",
                    operationKind: path.kind,
                    operationId: path.id,
                    toolNumber,
                    toolDiameter: path.toolDiameter,
                    passNumber,
                    totalPasses,
                    to: [sPt[0], sPt[1], z],
                    feedRate: tool.feedRate
                  });
                } else {
                  const lc = emitLine(`G1 X${number(point[0])} Y${number(point[1])} Z${number(z)} F${number(tool.feedRate)}`);
                  recordMove(lc, {
                    kind: "cut",
                    operationKind: path.kind,
                    operationId: path.id,
                    toolNumber,
                    toolDiameter: path.toolDiameter,
                    passNumber,
                    totalPasses,
                    to: [sPt[0], sPt[1], z],
                    feedRate: tool.feedRate
                  });
                }
              }
              const endPt2 = sheetPassPts[sheetPassPts.length - 1];
              lastToolX = endPt2[0];
              lastToolY = endPt2[1];
            } else {
              for (let i = 1; i < rampPts.length; i++) {
                const midpoint = ((rampDistances[i - 1] ?? 0) + (rampDistances[i] ?? 0)) / 2;
                const inTab = useTabs && tabCenters.some((center) => Math.abs(midpoint - center) <= options.tabWidth / 2 + 1e-8);
                const targetDepth = inTab ? Math.max(0, passDepth - options.tabThickness) : passDepth;
                const frac = rampDistances[i] / rampSpan;
                const rz = -(entryDepth + (targetDepth - entryDepth) * frac);
                const mp = xyAtOrigin(rampPts[i], setup, stockLeft, stockBottom);
                const lr = emitLine(`G1 X${format(mp[0])} Y${format(mp[1])} Z${zCoord(rz)} F${cutFeedStr}`);
                recordMove(lr, {
                  kind: "ramp",
                  operationKind: path.kind,
                  operationId: path.id,
                  toolNumber,
                  toolDiameter: path.toolDiameter,
                  passNumber,
                  totalPasses,
                  to: [rampPts[i][0], rampPts[i][1], rz],
                  feedRate: tool.feedRate
                });
              }
              for (let index = rampEndIndex + 1; index < xy.length; index++) {
                const point = xy[index];
                const sPt = sheetPassPts[index];
                const prevDist = index === rampEndIndex + 1 ? Math.max(distances[index - 1] ?? 0, remainingStartDist) : distances[index - 1] ?? 0;
                const midpoint = (prevDist + (distances[index] ?? 0)) / 2;
                const inTab = useTabs && tabCenters.some((center) => Math.abs(midpoint - center) <= options.tabWidth / 2 + 1e-8);
                const z = inTab ? -Math.max(0, passDepth - options.tabThickness) : -passDepth;
                if (isSyntec || isArtcamReference || isBottomReferenced) {
                  const move = `X${artcamNumber(point[0])} Y${artcamNumber(point[1])} Z${zCoord(z)}`;
                  const lc = emitLine(isSyntec && index > rampEndIndex + 1 ? move : `G1 ${move} F${cutFeedStr}`);
                  recordMove(lc, {
                    kind: "cut",
                    operationKind: path.kind,
                    operationId: path.id,
                    toolNumber,
                    toolDiameter: path.toolDiameter,
                    passNumber,
                    totalPasses,
                    to: [sPt[0], sPt[1], z],
                    feedRate: tool.feedRate
                  });
                } else {
                  const lc = emitLine(`G1 X${number(point[0])} Y${number(point[1])} Z${number(z)} F${number(tool.feedRate)}`);
                  recordMove(lc, {
                    kind: "cut",
                    operationKind: path.kind,
                    operationId: path.id,
                    toolNumber,
                    toolDiameter: path.toolDiameter,
                    passNumber,
                    totalPasses,
                    to: [sPt[0], sPt[1], z],
                    feedRate: tool.feedRate
                  });
                }
              }
              for (let i = 1; i < rampPts.length; i++) {
                const midpoint = ((rampDistances[i - 1] ?? 0) + (rampDistances[i] ?? 0)) / 2;
                const inTab = useTabs && tabCenters.some((center) => Math.abs(midpoint - center) <= options.tabWidth / 2 + 1e-8);
                const z = inTab ? -Math.max(0, passDepth - options.tabThickness) : -passDepth;
                const mp = xyAtOrigin(rampPts[i], setup, stockLeft, stockBottom);
                const lc = emitLine(`G1 X${format(mp[0])} Y${format(mp[1])} Z${zCoord(z)} F${cutFeedStr}`);
                recordMove(lc, {
                  kind: "cut",
                  operationKind: path.kind,
                  operationId: path.id,
                  toolNumber,
                  toolDiameter: path.toolDiameter,
                  passNumber,
                  totalPasses,
                  to: [rampPts[i][0], rampPts[i][1], z],
                  feedRate: tool.feedRate
                });
              }
              const endPt2 = rampPts[rampPts.length - 1] ?? sheetPassPts[sheetPassPts.length - 1];
              lastToolX = endPt2[0];
              lastToolY = endPt2[1];
            }
            lastToolDepth = passDepth;
            lastOpKind = path.kind;
            lastOpId = path.id;
            continue;
          }
          if (Math.abs(lastToolDepth - passDepth) > 1e-5 || passIdx === 0 && subIdx === 0) {
            const lPlunge = emitLine(`G1 Z${cutZ} F${plungeFeedStr}`);
            recordMove(lPlunge, {
              kind: "plunge",
              operationKind: path.kind,
              operationId: path.id,
              toolNumber,
              toolDiameter: path.toolDiameter,
              passNumber,
              totalPasses,
              to: [startSheet[0], startSheet[1], -passDepth],
              feedRate: tool.plungeRate
            });
          }
          for (let index = 1; index < xy.length; index++) {
            const point = xy[index];
            const sPt = sheetPassPts[index];
            const midpoint = ((distances[index - 1] ?? 0) + (distances[index] ?? 0)) / 2;
            const inTab = useTabs && tabCenters.some((center) => Math.abs(midpoint - center) <= options.tabWidth / 2 + 1e-8);
            const z = inTab ? -Math.max(0, passDepth - options.tabThickness) : -passDepth;
            if (isSyntec || isArtcamReference || isBottomReferenced) {
              const move = `X${artcamNumber(point[0])} Y${artcamNumber(point[1])} Z${zCoord(z)}`;
              const lc = emitLine(isSyntec && index > 1 ? move : `G1 ${move} F${cutFeedStr}`);
              recordMove(lc, {
                kind: "cut",
                operationKind: path.kind,
                operationId: path.id,
                toolNumber,
                toolDiameter: path.toolDiameter,
                passNumber,
                totalPasses,
                to: [sPt[0], sPt[1], z],
                feedRate: tool.feedRate
              });
            } else {
              const lc = emitLine(`G1 X${number(point[0])} Y${number(point[1])} Z${number(z)} F${number(tool.feedRate)}`);
              recordMove(lc, {
                kind: "cut",
                operationKind: path.kind,
                operationId: path.id,
                toolNumber,
                toolDiameter: path.toolDiameter,
                passNumber,
                totalPasses,
                to: [sPt[0], sPt[1], z],
                feedRate: tool.feedRate
              });
            }
          }
          const endPt = sheetPassPts[sheetPassPts.length - 1];
          lastToolX = endPt[0];
          lastToolY = endPt[1];
          lastToolDepth = passDepth;
          lastOpKind = path.kind;
          lastOpId = path.id;
        }
        prevPassDepth = passDepth;
      }
      const lOpRetract = emitLine(`G0 Z${clearanceZ}`);
      recordMove(lOpRetract, {
        kind: "retract",
        operationKind: lastOpKind,
        operationId: lastOpId,
        toolNumber,
        toolDiameter: leadPath.toolDiameter,
        passNumber: totalPasses,
        totalPasses,
        to: [curPos[0], curPos[1], clearanceTopRel],
        feedRate: rapidRate
      });
    }
  }
  emitLine("");
  if (isSyntec) {
    const lEndZ = emitLine(`G0 Z${artcamNumber(machineParkZ)}`);
    recordMove(lEndZ, {
      kind: "retract",
      operationKind: "system",
      operationId: "program-end",
      toolNumber: activeCutTool.toolNumber,
      toolDiameter: activeCutTool.diameter,
      passNumber: 1,
      totalPasses: 1,
      to: [curPos[0], curPos[1], machineParkZ],
      feedRate: profile.rapidRate > 0 ? profile.rapidRate : 6e3
    });
    const lEndHome = emitLine(`G0 X${artcamNumber(machineHomeX)} Y${artcamNumber(machineHomeY)}`);
    recordMove(lEndHome, {
      kind: "rapid",
      operationKind: "system",
      operationId: "program-end-home",
      toolNumber: activeCutTool.toolNumber,
      toolDiameter: activeCutTool.diameter,
      passNumber: 1,
      totalPasses: 1,
      to: [machineHomeX, machineHomeY, machineParkZ],
      feedRate: profile.rapidRate > 0 ? profile.rapidRate : 6e3
    });
    emitLine("M5");
    emitLine("M30");
  } else {
    if (vacuumControl) emitLine("M9");
    emitLine("M5");
    const lEndZ = emitLine(`G0 Z${isArtcamReference ? artcamNumber(setup.safeZ) : number(setup.safeZ)}`);
    recordMove(lEndZ, {
      kind: "retract",
      operationKind: "system",
      operationId: "program-end",
      toolNumber: activeCutTool.toolNumber,
      toolDiameter: activeCutTool.diameter,
      passNumber: 1,
      totalPasses: 1,
      to: [curPos[0], curPos[1], clearanceTopRel],
      feedRate: profile.rapidRate > 0 ? profile.rapidRate : 6e3
    });
    if (parkMode === "g28") {
      emitLine("G91 G28 Z0");
      emitLine("G90");
    } else if (parkMode === "g53-z0") {
      emitLine("G53 G0 Z0");
    }
    emitLine("M30");
  }
  if (!isArtcamReference && !isSyntec) emitLine("%");
  return {
    program: lines.join("\n"),
    issues: [],
    moves,
    extension: cncProgramExtension(profile.controller)
  };
}

// src/lib/postProcessors.ts
function mapCoord(x, y, z, stockW, stockH, stockThk, axis) {
  const mx = axis.origin === "bottom_right" ? stockW - x : x;
  const my = axis.invertY || axis.origin === "top_left" ? stockH - y : y;
  let mz = axis.zDatum === "top_of_sheet" ? z - stockThk : z;
  if (!axis.zUpPositive) mz = -mz;
  return { x: mx, y: my, z: mz };
}
var IsoGcodeEmitter = {
  compile(ir, profile) {
    const opts = profile.gcodeOpts ?? {
      unitCode: "G21",
      useLineNumbers: false,
      lineStep: 10,
      toolChangeTemplate: "T{slot} M6",
      supportsCannedDrill: true,
      headerLines: ["%", "(CNC CABINET PRO)"],
      footerLines: ["M5", "G0 Z50.000", "M30", "%"],
      precisionDigits: 3
    };
    const isSyntecDialect = profile.vendor.toLowerCase().includes("syntec") || profile.axisMap.zDatum === "spoilerboard";
    const fmt = (n) => n.toFixed(opts.precisionDigits);
    const header = ir.instructions.find((i) => i.op === "header") ?? {
      op: "header",
      programName: "SHEET_01",
      stockW: 1220,
      stockH: 2440,
      stockThk: 18,
      side: "front"
    };
    const lines = isSyntecDialect ? [
      `(${header.programName})`,
      `(STOCK) (X=${header.stockW.toFixed(3)}, Y=${header.stockH.toFixed(3)}, Z=${header.stockThk.toFixed(3)})`,
      "G90 G80 G54"
    ] : [
      ...opts.headerLines,
      `(${profile.vendor} ${profile.model} - ${header.programName} - SIDE:${header.side.toUpperCase()})`,
      opts.unitCode,
      "G90 G17"
    ];
    let lineNo = opts.lineStep;
    const push = (cmd) => {
      lines.push(opts.useLineNumbers && !isSyntecDialect ? `N${lineNo} ${cmd}` : cmd);
      lineNo += opts.lineStep;
    };
    let curX = 0;
    let curY = 0;
    let isFirstTool = true;
    for (const inst of ir.instructions) {
      switch (inst.op) {
        case "tool_change":
          if (isSyntecDialect) {
            if (!isFirstTool) {
              push("G0 Z120.0000");
              push("M5");
              push("G49");
              push(`T${inst.slot}`);
              push(`G43 H${inst.slot}`);
              push("G0 X0.0000 Y3050.0000");
              push(`(TOOL NUMBER:${inst.slot}) (${inst.toolName})`);
              push(`M3 S${Math.round(inst.rpm)}`);
            } else {
              push(`T${inst.slot}`);
              push(`(TOOL NUMBER:${inst.slot}) (${inst.toolName})`);
              push(`G43 H${inst.slot}`);
              push(`G0 X0.0000 Y3050.0000 M3 S${Math.round(inst.rpm)}`);
              isFirstTool = false;
            }
          } else {
            opts.toolChangeTemplate.replace(/\{slot\}/g, String(inst.slot)).replace(/\{rpm\}/g, String(inst.rpm)).split("\n").forEach(push);
            push(`S${inst.rpm} M3`);
          }
          break;
        case "rapid": {
          const p = mapCoord(inst.x, inst.y, inst.z, header.stockW, header.stockH, header.stockThk, profile.axisMap);
          curX = inst.x;
          curY = inst.y;
          push(`G0 X${fmt(p.x)} Y${fmt(p.y)} Z${fmt(p.z)}`);
          break;
        }
        case "plunge": {
          const p = mapCoord(curX, curY, inst.z, header.stockW, header.stockH, header.stockThk, profile.axisMap);
          push(`G1 Z${fmt(p.z)} F${Math.round(inst.feedMmMin)}`);
          break;
        }
        case "cut_line": {
          const p = mapCoord(inst.x, inst.y, inst.z, header.stockW, header.stockH, header.stockThk, profile.axisMap);
          curX = inst.x;
          curY = inst.y;
          push(`G1 X${fmt(p.x)} Y${fmt(p.y)} Z${fmt(p.z)} F${Math.round(inst.feedMmMin)}`);
          break;
        }
        case "drill_bore": {
          const zStart = mapCoord(inst.x, inst.y, header.stockThk < 25 ? 25 : header.stockThk + 5, header.stockW, header.stockH, header.stockThk, profile.axisMap);
          const zBottom = mapCoord(inst.x, inst.y, Math.max(0, header.stockThk - inst.depthMm), header.stockW, header.stockH, header.stockThk, profile.axisMap);
          if (opts.supportsCannedDrill && !isSyntecDialect) {
            push(`G81 X${fmt(zBottom.x)} Y${fmt(zBottom.y)} Z${fmt(zBottom.z)} R${fmt(zStart.z)} F${Math.round(inst.feedMmMin)}`);
            push("G80");
          } else {
            push(`G0 X${fmt(zStart.x)} Y${fmt(zStart.y)}`);
            push(`G1 Z${fmt(zBottom.z)} F${Math.round(inst.feedMmMin)}`);
            push(`G0 Z${fmt(zStart.z)}`);
          }
          break;
        }
        case "footer":
          opts.footerLines.forEach(push);
          break;
      }
    }
    return lines.join("\n");
  }
};
var BiesseCixEmitter = {
  compile(ir, profile) {
    const header = ir.instructions.find((i) => i.op === "header");
    const out = [
      "BEGIN ID CID3",
      "  REL= 5.0",
      "END ID",
      "BEGIN MAINDATA",
      `  LPX=${header.stockW.toFixed(2)}`,
      `  LPY=${header.stockH.toFixed(2)}`,
      `  LPZ=${header.stockThk.toFixed(2)}`,
      `  SIDE_NOTE="${header.side.toUpperCase()}"`,
      '  ORLST="1"',
      "END MAINDATA"
    ];
    let macroId = 1001;
    let activeTool = "T1";
    let inContour = false;
    let contourDepth = 18;
    const closeContour = () => {
      if (inContour) {
        out.push("BEGIN MACRO", "  NAME=ENDPATH", "END MACRO");
        inContour = false;
      }
    };
    for (const inst of ir.instructions) {
      if (inst.op === "tool_change") {
        closeContour();
        activeTool = inst.toolName.replace(/[^A-Za-z0-9_]/g, "_").slice(0, 24) || `T${inst.slot}`;
      } else if (inst.op === "drill_bore") {
        closeContour();
        const p = mapCoord(inst.x, inst.y, header.stockThk - inst.depthMm, header.stockW, header.stockH, header.stockThk, profile.axisMap);
        out.push(
          "BEGIN MACRO",
          `  NAME=${profile.macroOpts?.drillMacroName ?? "BG"}`,
          `  PARAM,NAME=ID,VALUE="P${macroId++}"`,
          "  PARAM,NAME=SIDE,VALUE=0",
          `  PARAM,NAME=X,VALUE=${p.x.toFixed(2)}`,
          `  PARAM,NAME=Y,VALUE=${p.y.toFixed(2)}`,
          `  PARAM,NAME=DP,VALUE=${inst.depthMm.toFixed(2)}`,
          `  PARAM,NAME=DIA,VALUE=${inst.diameterMm.toFixed(2)}`,
          `  PARAM,NAME=TNM,VALUE="${activeTool}"`,
          "END MACRO"
        );
      } else if (inst.op === "plunge") {
        contourDepth = Math.max(0.5, header.stockThk - inst.z);
      } else if (inst.op === "cut_line") {
        const p = mapCoord(inst.x, inst.y, inst.z, header.stockW, header.stockH, header.stockThk, profile.axisMap);
        if (!inContour) {
          out.push(
            "BEGIN MACRO",
            `  NAME=${profile.macroOpts?.routeMacroName ?? "ROUT"}`,
            `  PARAM,NAME=ID,VALUE="G${macroId++}"`,
            `  PARAM,NAME=TNM,VALUE="${activeTool}"`,
            `  PARAM,NAME=DP,VALUE=${contourDepth.toFixed(2)}`,
            "END MACRO",
            "BEGIN MACRO",
            "  NAME=START_POINT",
            `  PARAM,NAME=X,VALUE=${p.x.toFixed(2)}`,
            `  PARAM,NAME=Y,VALUE=${p.y.toFixed(2)}`,
            "END MACRO"
          );
          inContour = true;
        } else {
          out.push(
            "BEGIN MACRO",
            "  NAME=LINE_EP",
            `  PARAM,NAME=XE,VALUE=${p.x.toFixed(2)}`,
            `  PARAM,NAME=YE,VALUE=${p.y.toFixed(2)}`,
            "END MACRO"
          );
        }
      } else if (inst.op === "rapid" || inst.op === "footer") {
        closeContour();
      }
    }
    return out.join("\n");
  }
};
var ScmXxlEmitter = {
  compile(ir, profile) {
    const header = ir.instructions.find((i) => i.op === "header");
    const lines = [
      `; ${profile.vendor} ${profile.model} Xilog / XXL`,
      `H DX=${header.stockW.toFixed(2)} DY=${header.stockH.toFixed(2)} DZ=${header.stockThk.toFixed(2)} -A C=0 T=0 R=1`,
      `C ${header.programName}_${header.side.toUpperCase()}`
    ];
    let toolSlot = 1;
    let startedRoute = false;
    for (const inst of ir.instructions) {
      if (inst.op === "tool_change") {
        toolSlot = inst.slot;
        startedRoute = false;
      } else if (inst.op === "drill_bore") {
        startedRoute = false;
        const p = mapCoord(inst.x, inst.y, inst.depthMm, header.stockW, header.stockH, header.stockThk, profile.axisMap);
        lines.push(
          `${profile.macroOpts?.drillMacroName ?? "XB"} X=${p.x.toFixed(2)} Y=${p.y.toFixed(2)} Z=${inst.depthMm.toFixed(2)} D=${inst.diameterMm.toFixed(2)} T=${toolSlot}`
        );
      } else if (inst.op === "cut_line") {
        const p = mapCoord(inst.x, inst.y, inst.z, header.stockW, header.stockH, header.stockThk, profile.axisMap);
        const depth = Math.max(0.5, header.stockThk - inst.z);
        if (!startedRoute) {
          lines.push(`XG0 X=${p.x.toFixed(2)} Y=${p.y.toFixed(2)} Z=${depth.toFixed(2)} T=${toolSlot} C=0`);
          startedRoute = true;
        } else {
          lines.push(`XL2P X=${p.x.toFixed(2)} Y=${p.y.toFixed(2)} Z=${depth.toFixed(2)}`);
        }
      } else if (inst.op === "rapid") {
        startedRoute = false;
      }
    }
    lines.push("N X=0 Y=0");
    return lines.join("\n");
  }
};
var HomagMprEmitter = {
  compile(ir, profile) {
    const header = ir.instructions.find((i) => i.op === "header");
    const out = [
      "[H",
      'VERSION="4.0 Alpha"',
      `KM="${profile.vendor} ${profile.model} - ${header.programName} (${header.side})"`,
      "[001",
      `l="${header.stockW.toFixed(2)}"`,
      `b="${header.stockH.toFixed(2)}"`,
      `d="${header.stockThk.toFixed(2)}"`,
      "",
      "<100 \\WerkStck\\",
      `LA="${header.stockW.toFixed(2)}"`,
      `BR="${header.stockH.toFixed(2)}"`,
      `DI="${header.stockThk.toFixed(2)}"`,
      ""
    ];
    let toolNo = "101";
    for (const inst of ir.instructions) {
      if (inst.op === "tool_change") {
        toolNo = String(100 + inst.slot);
      } else if (inst.op === "drill_bore") {
        const p = mapCoord(inst.x, inst.y, inst.depthMm, header.stockW, header.stockH, header.stockThk, profile.axisMap);
        out.push(
          `<102 \\${profile.macroOpts?.drillMacroName ?? "BohrVert"}\\`,
          `XA="${p.x.toFixed(2)}"`,
          `YA="${p.y.toFixed(2)}"`,
          `TI="${inst.depthMm.toFixed(2)}"`,
          `DU="${inst.diameterMm.toFixed(2)}"`,
          `TNO="${toolNo}"`,
          ""
        );
      }
    }
    let kpIdx = 1;
    let hasOpenContour = false;
    for (const inst of ir.instructions) {
      if (inst.op === "rapid") {
        hasOpenContour = false;
      } else if (inst.op === "cut_line") {
        const p = mapCoord(inst.x, inst.y, inst.z, header.stockW, header.stockH, header.stockThk, profile.axisMap);
        if (!hasOpenContour) {
          out.push(`]${kpIdx}`, `$E0`, `KP`, `X=${p.x.toFixed(2)}`, `Y=${p.y.toFixed(2)}`, `Z=${(header.stockThk - inst.z).toFixed(2)}`, "");
          kpIdx++;
          hasOpenContour = true;
        } else {
          out.push(`$E1`, `KL`, `X=${p.x.toFixed(2)}`, `Y=${p.y.toFixed(2)}`, `Z=${(header.stockThk - inst.z).toFixed(2)}`, "");
        }
      }
    }
    out.push("!");
    return out.join("\n");
  }
};
var ParametricDxfEmitter = {
  compile(ir) {
    const header = ir.instructions.find((i) => i.op === "header");
    const out = [
      "0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n4\n0\nENDSEC",
      "0\nSECTION\n2\nENTITIES",
      `0
LWPOLYLINE
8
SHEET_BOUNDARY
90
4
70
1
10
0
20
0
10
${header.stockW}
20
0
10
${header.stockW}
20
${header.stockH}
10
0
20
${header.stockH}`
    ];
    let prevX = 0;
    let prevY = 0;
    let layer = "CUT_T1";
    for (const inst of ir.instructions) {
      if (inst.op === "tool_change") {
        layer = `T${inst.slot}_D${inst.diameterMm}`;
      } else if (inst.op === "rapid") {
        prevX = inst.x;
        prevY = inst.y;
      } else if (inst.op === "cut_line") {
        const depth = Math.max(0.5, header.stockThk - inst.z);
        out.push(
          `0
LINE
8
${layer}_Z${depth.toFixed(1)}
10
${prevX.toFixed(3)}
20
${prevY.toFixed(3)}
11
${inst.x.toFixed(3)}
21
${inst.y.toFixed(3)}`
        );
        prevX = inst.x;
        prevY = inst.y;
      } else if (inst.op === "drill_bore") {
        out.push(
          `0
CIRCLE
8
DRILL_D${inst.diameterMm}_Z${inst.depthMm.toFixed(1)}
10
${inst.x.toFixed(3)}
20
${inst.y.toFixed(3)}
40
${(inst.diameterMm / 2).toFixed(3)}`
        );
      }
    }
    out.push("0\nENDSEC\n0\nEOF");
    return out.join("\n");
  }
};
var PostProcessorRegistry = class {
  profiles = /* @__PURE__ */ new Map();
  emitters = /* @__PURE__ */ new Map();
  constructor() {
    this.emitters.set("iso_gcode", IsoGcodeEmitter);
    this.emitters.set("biesse_cix", BiesseCixEmitter);
    this.emitters.set("scm_xxl", ScmXxlEmitter);
    this.emitters.set("homag_mpr", HomagMprEmitter);
    this.emitters.set("parametric_dxf", ParametricDxfEmitter);
    this.seedCatalog();
  }
  seedCatalog() {
    const baseIso = {
      id: "base-iso-mm",
      vendor: "ISO Generic",
      model: "Metric G-Code (mm)",
      family: "iso_gcode",
      fileExtension: ".nc",
      axisMap: { origin: "bottom_left", invertY: false, zUpPositive: true, zDatum: "top_of_sheet" },
      gcodeOpts: {
        unitCode: "G21",
        useLineNumbers: false,
        lineStep: 10,
        toolChangeTemplate: "T{slot} M6\nG43 H{slot}",
        supportsCannedDrill: true,
        headerLines: ["%", "G90 G17 G40 G49 G80"],
        footerLines: ["M5", "G0 Z60.000", "G0 X0.000 Y0.000", "M30", "%"],
        precisionDigits: 3
      }
    };
    const baseBiesse = {
      id: "base-biesse-cix",
      vendor: "Biesse",
      model: "BiesseWorks CIX",
      family: "biesse_cix",
      fileExtension: ".cix",
      axisMap: { origin: "top_left", invertY: true, zUpPositive: false, zDatum: "top_of_sheet" },
      macroOpts: { drillMacroName: "BG", routeMacroName: "ROUT" }
    };
    const baseScm = {
      id: "base-scm-xxl",
      vendor: "SCM",
      model: "Xilog Plus XXL",
      family: "scm_xxl",
      fileExtension: ".xxl",
      axisMap: { origin: "bottom_left", invertY: false, zUpPositive: false, zDatum: "top_of_sheet" },
      macroOpts: { drillMacroName: "XB", routeMacroName: "XG0" }
    };
    const baseHomag = {
      id: "base-homag-mpr",
      vendor: "Homag / Weeke",
      model: "WoodWOP MPR",
      family: "homag_mpr",
      fileExtension: ".mpr",
      axisMap: { origin: "bottom_left", invertY: false, zUpPositive: false, zDatum: "top_of_sheet" },
      macroOpts: { drillMacroName: "BohrVert", routeMacroName: "Kontur" }
    };
    const baseDxf = {
      id: "base-parametric-dxf",
      vendor: "Parametric DXF",
      model: "Layered CAM DXF",
      family: "parametric_dxf",
      fileExtension: ".dxf",
      axisMap: { origin: "bottom_left", invertY: false, zUpPositive: true, zDatum: "top_of_sheet" }
    };
    [baseIso, baseBiesse, baseScm, baseHomag, baseDxf].forEach((p) => this.profiles.set(p.id, p));
    const vendorSpecs = [
      {
        vendor: "Biesse",
        family: "biesse_cix",
        parentId: "base-biesse-cix",
        ext: ".cix",
        models: [
          "Rover A 1224",
          "Rover A 1536",
          "Rover A 1632",
          "Rover A 5-Axis",
          "Rover B 4.40",
          "Rover B 7.40",
          "Rover B FT 1536",
          "Rover B FT 2243",
          "Rover C 6.40",
          "Rover C 9.65",
          "Rover S FT 1224",
          "Rover S FT 1536",
          "Rover K FT 1536",
          "Rover J 1224",
          "Rover Gold 1224",
          "Skill 1224 G FT",
          "Skill 1536 G FT",
          "Skill 1836 G FT",
          "Kleever 1530",
          "Excel 1836",
          "Skipper 100",
          "Skipper 130",
          "Brema Eko 2.1",
          "Brema Eko 2.2",
          "BiesseWorks BPP Legacy (.bpp)"
        ]
      },
      {
        vendor: "SCM / Morbidelli",
        family: "scm_xxl",
        parentId: "base-scm-xxl",
        ext: ".xxl",
        models: [
          "Pratix S 12",
          "Pratix S 15",
          "Pratix Z1",
          "Pratix Z2",
          "Accord 25 FX",
          "Accord 30 FX",
          "Accord 40 FX",
          "Accord 50 FX",
          "Morbidelli M100",
          "Morbidelli M200",
          "Morbidelli M400",
          "Morbidelli N100",
          "Morbidelli N200",
          "Morbidelli P200",
          "Morbidelli Author M100",
          "Morbidelli Author X5",
          "Morbidelli Cyflex F900",
          "Morbidelli Cyflex HP",
          "Morbidelli Cx100",
          "Morbidelli Cx200",
          "SCM Tech Z1",
          "SCM Tech Z2",
          "SCM Tech Z5",
          "SCM Record 132",
          "SCM Xilog PGM"
        ]
      },
      {
        vendor: "Homag / Weeke",
        family: "homag_mpr",
        parentId: "base-homag-mpr",
        ext: ".mpr",
        models: [
          "Weeke BHP 200",
          "Weeke BHP 210",
          "Weeke BHP 220",
          "Weeke BHX 050",
          "Weeke BHX 055",
          "Weeke BHX 200",
          "Weeke Venture 106",
          "Weeke Venture 114",
          "Weeke Venture 230",
          "Weeke Venture 316",
          "Homag Centateq P-110",
          "Homag Centateq P-210",
          "Homag Centateq P-310",
          "Homag Centateq N-210",
          "Homag Centateq N-510",
          "Homag Vantage 100",
          "Homag Vantage 200",
          "Homag BMG 110",
          "Homag BMG 311",
          "Homag BMG 511",
          "Homag BOF 211",
          "Homag BAZ 222",
          "Homag Drillteq V-200",
          "Homag Drillteq V-500",
          "Homag WoodWOP 7.2 MPR"
        ]
      },
      {
        vendor: "Syntec / Industrial ATC",
        family: "iso_gcode",
        parentId: "base-iso-mm",
        ext: ".TXT",
        canned: true,
        lineNums: true,
        models: [
          "Syntec 6MA ATC",
          "Syntec 6MB ATC",
          "Syntec 6MD ATC",
          "Syntec 11MA",
          "Syntec 21MA",
          "Syntec 22MA",
          "Syntec 60WE",
          "Syntec EZ4",
          "Blue Elephant 1325 ATC",
          "Blue Elephant 1530 ATC",
          "QuickCNC K60MT",
          "QuickCNC K1325",
          "EXCITECH E2 Nesting",
          "EXCITECH E4",
          "KDT KN-2310DE",
          "KDT KN-3710D",
          "Nanxing NCB2412",
          "Nanxing NCE2812",
          "Homag China E30",
          "LNC MW2200",
          "LNC M520",
          "Weihong NK260",
          "Weihong NK300",
          "RichAuto A18",
          "RichAuto B58"
        ]
      },
      {
        vendor: "Fanuc / Haas / Siemens",
        family: "iso_gcode",
        parentId: "base-iso-mm",
        ext: ".nc",
        canned: true,
        lineNums: true,
        models: [
          "Fanuc 0i-MF",
          "Fanuc 0i-MD",
          "Fanuc 31i-B5",
          "Fanuc 18i-MB",
          "Fanuc Robodrill",
          "Haas GR-510",
          "Haas GR-712",
          "Haas VF-2TR",
          "Siemens Sinumerik 828D",
          "Siemens Sinumerik 840D",
          "Mitsubishi M70",
          "Mitsubishi M80",
          "Fagor 8055",
          "Fagor 8065",
          "Heidenhain TNC 640",
          "Osai Open 20",
          "Osai Series 10",
          "Num Flexium+",
          "B&R Automation CNC",
          "Beckhoff TwinCAT CNC"
        ]
      },
      {
        vendor: "North American Routers",
        family: "iso_gcode",
        parentId: "base-iso-mm",
        ext: ".tap",
        canned: false,
        lineNums: false,
        models: [
          "Thermwood QCore 45",
          "Thermwood Cut Ready 43",
          "Thermwood C40",
          "Thermwood C67",
          "Anderson Stratos Pro",
          "Anderson Selexx Mate",
          "Anderson Exxact",
          "ShopSabre Pro 408",
          "ShopSabre IS510",
          "ShopSabre RC8",
          "Multicam 3000 Series",
          "Multicam 5000 Series",
          "AXYZ Infinite 4008",
          "AXYZ WoodWorker",
          "CR Onsrud M-Series",
          "CR Onsrud Q-Series",
          "Komodo ATC 4896",
          "Laguna SmartShop II",
          "Laguna SmartShop SUV",
          "Camaster Cobra ATC",
          "Camaster Panther",
          "Avid CNC Pro 4896",
          "ShopBot PRSalpha",
          "Onefinity Elite Masso",
          "Centroid Acorn"
        ]
      },
      {
        vendor: "European & Hobby Controllers",
        family: "iso_gcode",
        parentId: "base-iso-mm",
        ext: ".nc",
        canned: false,
        lineNums: false,
        models: [
          "Felder Format4 Profit H08",
          "Felder Format4 Profit H10",
          "Felder Format4 Profit H200",
          "Felder Format4 Creator 950",
          "Holz-Her Dynestic 7505",
          "Holz-Her Dynestic 7535",
          "Holz-Her Epicon 7235",
          "Busellato Jet Optima",
          "Busellato Easy Jet",
          "Masterwood Project 265",
          "Masterwood Winner 485",
          "Vitap Point K2",
          "Vitap Point Grooving",
          "GRBL 1.1f Metric",
          "grblHAL 32-bit",
          "FluidNC",
          "Mach3 Mill/Router",
          "Mach4 Industrial",
          "LinuxCNC 2.9",
          "UCCNC Stepcraft",
          "EdingCNC",
          "PlanetCNC TNG",
          "Estlcam",
          "OpenBuilds BlackBox",
          "Masso G3 Touch"
        ]
      },
      {
        vendor: "Parametric DXF CAD/CAM",
        family: "parametric_dxf",
        parentId: "base-parametric-dxf",
        ext: ".dxf",
        models: [
          "ArtCAM Layered DXF",
          "VCarve Pro / Aspire DXF",
          "AlphaCAM Parametric DXF",
          "EnRoute Multi-Layer DXF",
          "AutoCAD R12 Polyline DXF",
          "Maestro CNC DXF",
          "WoodWOP DXF-Import Layering",
          "BiesseWorks DXF-Import",
          "TpaCAD DXF",
          "Genio DXF"
        ]
      }
    ];
    for (const group of vendorSpecs) {
      for (const model of group.models) {
        const slug = `${group.vendor}-${model}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        const ext = model.includes("(.bpp)") ? ".bpp" : group.ext;
        const isSyntecGroup = group.vendor.includes("Syntec");
        this.profiles.set(slug, {
          id: slug,
          vendor: group.vendor,
          model,
          family: group.family,
          parentProfileId: group.parentId,
          fileExtension: ext,
          axisMap: {
            origin: group.origin ?? (group.family === "biesse_cix" ? "top_left" : "bottom_left"),
            invertY: group.family === "biesse_cix",
            zUpPositive: group.family === "iso_gcode" || group.family === "parametric_dxf",
            zDatum: isSyntecGroup ? "spoilerboard" : "top_of_sheet"
          },
          ...group.family === "iso_gcode" ? {
            gcodeOpts: isSyntecGroup ? {
              unitCode: "G21",
              useLineNumbers: false,
              lineStep: 10,
              toolChangeTemplate: "T{slot}\nG43 H{slot}",
              supportsCannedDrill: false,
              headerLines: ["G90 G80 G54"],
              footerLines: ["G0 Z120.0000", "G0 X0.0000 Y3050.0000", "M5", "M30"],
              precisionDigits: 4
            } : {
              unitCode: "G21",
              useLineNumbers: !!group.lineNums,
              lineStep: 10,
              toolChangeTemplate: "T{slot} M6\nG43 H{slot}",
              supportsCannedDrill: !!group.canned,
              headerLines: ["%", "G90 G17 G40 G49 G80"],
              footerLines: ["M5", "G0 Z60.000", "M30", "%"],
              precisionDigits: 3
            }
          } : {}
        });
      }
    }
  }
  listProfiles() {
    return Array.from(this.profiles.values()).filter((p) => !p.id.startsWith("base-"));
  }
  resolveProfile(id) {
    const profile = this.profiles.get(id);
    if (!profile) throw new Error(`Unknown post-processor dialect: ${id}`);
    if (!profile.parentProfileId) return profile;
    const parent = this.resolveProfile(profile.parentProfileId);
    return {
      ...parent,
      ...profile,
      axisMap: { ...parent.axisMap, ...profile.axisMap },
      gcodeOpts: profile.gcodeOpts ? { ...parent.gcodeOpts, ...profile.gcodeOpts } : parent.gcodeOpts,
      macroOpts: profile.macroOpts ? { ...parent.macroOpts, ...profile.macroOpts } : parent.macroOpts
    };
  }
  emit(ir, profileId) {
    const profile = this.resolveProfile(profileId);
    const emitter = this.emitters.get(profile.family);
    if (!emitter) throw new Error(`No emitter for post family: ${profile.family}`);
    const content = emitter.compile(ir, profile);
    return {
      profile,
      content,
      lineCount: content.split("\n").length
    };
  }
};
var postProcessorRegistry = new PostProcessorRegistry();
function buildSheetMachiningIR(sheet, settings, side = "front", flipAxis = "X") {
  const activeProfile = settings.machineProfiles.find((m) => m.id === settings.activeMachineProfileId) ?? settings.machineProfiles[0];
  const instructions = [
    {
      op: "header",
      programName: `SHEET_${sheet.index + 1}`,
      stockW: sheet.sheetW,
      stockH: sheet.sheetH,
      stockThk: sheet.thickness,
      side
    }
  ];
  const mirrorPoint = (x, y) => {
    if (side === "front") return [x, y];
    return flipAxis === "X" ? [sheet.sheetW - x, y] : [x, sheet.sheetH - y];
  };
  let totalDistance = 0;
  const bores = [];
  const cuts = [];
  for (const pp of sheet.placed) {
    const tps = generateToolpaths(pp.part, activeProfile);
    const deg = effectiveRotDeg(pp);
    for (const tp of tps) {
      if (tp.kind === "hole" && tp.center && tp.radius != null) {
        const boreDia = tp.toolDiameter || tp.radius * 2;
        const isFlipHole = pp.part.name.toLowerCase().includes("door") && boreDia >= 30;
        const belongsToSide = side === "back" ? isFlipHole : !isFlipHole;
        if (!belongsToSide) continue;
        const [lx, ly] = deg === 0 ? tp.center : rotPointDeg(tp.center[0], tp.center[1], pp.part.w, pp.part.h, deg);
        const [sx, sy] = mirrorPoint(pp.x + lx, pp.y + ly);
        bores.push({ x: sx, y: sy, depth: tp.depth ?? 12.5, dia: boreDia });
      } else if (side === "front" && (tp.kind === "profile" || tp.kind === "groove" || tp.kind === "cutout") && tp.points && tp.points.length >= 2) {
        const mapped = tp.points.map(([px, py]) => {
          const [lx, ly] = deg === 0 ? [px, py] : rotPointDeg(px, py, pp.part.w, pp.part.h, deg);
          return mirrorPoint(pp.x + lx, pp.y + ly);
        });
        const oriented = conventionalCutPoints(tp, mapped, "bottom-left");
        cuts.push({ pts: oriented, depth: tp.depth ?? sheet.thickness });
      }
    }
  }
  if (bores.length > 0) {
    const byDia = /* @__PURE__ */ new Map();
    for (const b of bores) {
      const key = Math.round(b.dia * 100) / 100;
      const bucket = byDia.get(key);
      if (bucket) bucket.push(b);
      else byDia.set(key, [b]);
    }
    const diaGroups = Array.from(byDia.entries()).sort((a, b) => a[0] - b[0]);
    let cursor = [0, 0];
    let slotOffset = 0;
    for (const [dia, group] of diaGroups) {
      instructions.push({
        op: "tool_change",
        slot: 2 + slotOffset,
        diameterMm: dia,
        rpm: 6e3,
        spindle: "vertical_drill_bank",
        toolName: `DRILL_${dia}MM`
      });
      slotOffset++;
      const { ordered, endCursor } = orderItemsNearestNeighbor(group, cursor, (b) => [b.x, b.y]);
      for (const b of ordered) {
        totalDistance += Math.hypot(b.x - cursor[0], b.y - cursor[1]);
        instructions.push({
          op: "drill_bore",
          x: b.x,
          y: b.y,
          depthMm: b.depth,
          diameterMm: b.dia,
          feedMmMin: 1200
        });
        cursor = [b.x, b.y];
      }
      cursor = endCursor;
    }
  }
  if (cuts.length > 0) {
    const routerDia = settings.bitDiameter || 8;
    instructions.push({
      op: "tool_change",
      slot: 1,
      diameterMm: routerDia,
      rpm: 18e3,
      spindle: "main_router",
      toolName: `COMP_${routerDia}MM`
    });
    for (const cut of cuts) {
      const [sx, sy] = cut.pts[0];
      const cutZ = Math.max(0, sheet.thickness - cut.depth);
      const rapidZ = sheet.thickness < 25 ? 25 : sheet.thickness + 6;
      instructions.push({ op: "rapid", x: sx, y: sy, z: rapidZ });
      instructions.push({ op: "plunge", z: cutZ, feedMmMin: 900 });
      for (let i = 1; i < cut.pts.length; i++) {
        const [nx, ny] = cut.pts[i];
        const [px, py] = cut.pts[i - 1];
        totalDistance += Math.hypot(nx - px, ny - py);
        instructions.push({ op: "cut_line", x: nx, y: ny, z: cutZ, feedMmMin: 4200 });
      }
      instructions.push({ op: "rapid", x: cut.pts[cut.pts.length - 1][0], y: cut.pts[cut.pts.length - 1][1], z: rapidZ });
    }
  }
  instructions.push({ op: "footer" });
  return {
    sheetIndex: sheet.index,
    side,
    instructions,
    estimatedCycleSec: Math.max(8, Math.round(totalDistance / 65 + bores.length * 1.4))
  };
}

// src/lib/camEngine.ts
function partCanonicalKey(part) {
  const role = part.panelKey ? `${part.panelKey}:${part.name}` : part.name;
  return `${part.cabId}::${role}::${part.material}`;
}
function selectToolForOperation(profile, opType, featureDiameterOrWidth, face = "top") {
  const drillUnit = profile.extensionDrillUnit;
  if (drillUnit?.enabled) {
    if (face.startsWith("edge-") || opType === "drill-edge") {
      const axisTag = face === "edge-left" ? "horizontal-x+" : face === "edge-right" ? "horizontal-x-" : face === "edge-front" ? "horizontal-y+" : "horizontal-y-";
      const match = drillUnit.horizontalSpindles.find((s) => s.enabled && s.orientation === axisTag && Math.abs(s.diameter - featureDiameterOrWidth) <= 0.6) ?? drillUnit.horizontalSpindles.find((s) => s.enabled && Math.abs(s.diameter - featureDiameterOrWidth) <= 0.6) ?? drillUnit.horizontalSpindles.find((s) => s.enabled) ?? null;
      if (match) {
        const refDrill = profile.tools.find((t) => t.enabled && t.kind === "drill") ?? profile.tools[0] ?? null;
        return { tool: refDrill, drillSpindle: match };
      }
    }
    if (opType === "drill-hinge" || opType === "drill-shelf" || opType === "drill-blind" || opType === "drill-through") {
      const vMatch = drillUnit.verticalSpindles.find(
        (s) => s.enabled && Math.abs(s.diameter - featureDiameterOrWidth) <= 0.5
      );
      if (vMatch) {
        const refDrill = profile.tools.find((t) => t.enabled && t.kind === "drill" && Math.abs(t.diameter - vMatch.diameter) <= 0.5) ?? profile.tools.find((t) => t.enabled && t.kind === "drill") ?? profile.tools[0] ?? null;
        return { tool: refDrill, drillSpindle: vMatch };
      }
    }
  }
  const enabled = profile.tools.filter((t) => t.enabled);
  const activeCut = enabled.find((t) => t.toolNumber === profile.activeCutToolNumber && t.kind === "router") ?? enabled.find((t) => t.kind === "router") ?? profile.tools.find((t) => t.toolNumber === profile.activeCutToolNumber) ?? profile.tools[0] ?? null;
  const singleMainToolMode = profile.activeDrillToolNumber === 0 && !drillUnit?.enabled;
  const useAuto4635 = !drillUnit?.enabled && (singleMainToolMode || profile.controller === "syntec-atc" || profile.toolLibraryId === CUSTOM_CNC_TOOL_LIBRARY_ID);
  if (opType === "drill-hinge") {
    const hingeTool = findEnabled35mmHingeBoringTool(profile);
    if (hingeTool) return { tool: hingeTool, drillSpindle: null };
    const fourMm = findEnabled4mmFlatRouter(profile);
    if (fourMm) return { tool: fourMm, drillSpindle: null };
    if (activeCut && activeCut.diameter > 0 && activeCut.diameter < featureDiameterOrWidth) {
      return { tool: activeCut, drillSpindle: null };
    }
  }
  if (opType === "drill-shelf" || opType === "drill-blind" || opType === "drill-through") {
    if (useAuto4635) {
      const picked = resolveAutoHoleTool(profile, featureDiameterOrWidth, void 0, activeCut ?? void 0);
      if (picked) return { tool: picked, drillSpindle: null };
    }
    const exactDrill = enabled.find((t) => t.kind === "drill" && Math.abs(t.diameter - featureDiameterOrWidth) <= 0.35);
    if (exactDrill) return { tool: exactDrill, drillSpindle: null };
    const smallerRouter = enabled.filter((t) => t.kind === "router" && t.diameter > 0 && t.diameter <= featureDiameterOrWidth + 0.05).sort((a, b) => b.diameter - a.diameter)[0];
    if (smallerRouter) return { tool: smallerRouter, drillSpindle: null };
  }
  if (opType === "groove" || opType === "rabbet") {
    if (singleMainToolMode && activeCut && activeCut.diameter > 0 && activeCut.diameter <= featureDiameterOrWidth + 0.05) {
      return { tool: activeCut, drillSpindle: null };
    }
    if (featureDiameterOrWidth >= 6 - 0.01) {
      const flat6 = enabled.filter((t) => t.kind === "router" && Math.abs(t.diameter - 6) <= 0.05 && t.toolShape !== "ball-nose").sort((a, b) => {
        const rank = (s) => s === "grooving-cutter" || s === "end-mill" || s === "slot-drill" ? 2 : s === "compression" || s === "downcut" || s === "upcut" ? 1 : 0;
        return rank(b.toolShape) - rank(a.toolShape);
      })[0];
      if (flat6) return { tool: flat6, drillSpindle: null };
    }
    const groover = enabled.find((t) => t.toolShape === "grooving-cutter" && t.diameter <= featureDiameterOrWidth + 0.05) ?? enabled.find((t) => t.toolNumber === 5 && t.diameter <= featureDiameterOrWidth + 0.05) ?? enabled.filter((t) => t.kind === "router" && t.diameter > 0 && t.diameter <= featureDiameterOrWidth + 0.05).sort((a, b) => b.diameter - a.diameter)[0];
    if (groover) return { tool: groover, drillSpindle: null };
  }
  if (opType === "engrave") {
    const vbit = enabled.find((t) => t.toolShape === "v-bit") ?? enabled.find((t) => t.kind === "router" && t.diameter <= 6);
    if (vbit) return { tool: vbit, drillSpindle: null };
  }
  return { tool: activeCut, drillSpindle: null };
}
function recognizePartOperations(part, profile, settings, cncState, toolOverrides) {
  const partKey = partCanonicalKey(part);
  const sig = toolpathGeometrySignature(part);
  const savedSig = cncState?.partGeometrySignatures?.[partKey];
  const isOutdated = Boolean(savedSig && savedSig !== sig);
  const overrides = cncState?.operationOverrides ?? {};
  const grooveDefaultDepth = settings.cncSimulation?.grooveDepth ?? 8;
  const ops = [];
  const applyOverride = (op) => {
    const ov = overrides[op.id];
    if (!ov) return op;
    return {
      ...op,
      ...ov,
      cutDirection: "conventional",
      outdated: isOutdated
    };
  };
  part.holes.forEach((hole, index) => {
    const isHingeScrew = hole.kind === "hinge-screw";
    const isHinge = !isHingeScrew && (hole.kind === "hinge" || Math.abs(hole.dia - 35) <= 1);
    const isShelf = hole.kind === "shelf";
    const isFitting = hole.kind === "fitting";
    const isThrough = hole.kind === "through" || hole.depth >= part.thickness - 0.1;
    const opType = isHinge ? "drill-hinge" : isThrough ? "drill-through" : isShelf ? "drill-shelf" : "drill-blind";
    const overrideHoleTool = findEnabledToolByNumber(profile, toolOverrides?.holeToolNumber, true);
    const { tool: pickedTool, drillSpindle: pickedSpindle } = selectToolForOperation(profile, opType, hole.dia, "top");
    const tool = overrideHoleTool ?? pickedTool;
    const drillSpindle = overrideHoleTool ? null : pickedSpindle;
    const toolNumber = tool?.toolNumber ?? profile.activeDrillToolNumber ?? profile.activeCutToolNumber;
    const dia = drillSpindle ? drillSpindle.diameter : tool?.diameter || hole.dia;
    const stepDown = tool?.maxStepDown && tool.maxStepDown > 0 ? tool.maxStepDown : Math.max(3, profile.maxStepDown || 5);
    const feed = Math.max(MIN_CNC_FEED_RATE, tool?.feedRate && tool.feedRate > 0 ? tool.feedRate : profile.feedRate || MIN_CNC_FEED_RATE);
    const plunge = drillSpindle ? Math.max(MIN_CNC_PLUNGE_RATE, profile.extensionDrillUnit?.plungeRate ?? MIN_CNC_PLUNGE_RATE) : Math.max(MIN_CNC_PLUNGE_RATE, tool?.plungeRate && tool.plungeRate > 0 ? tool.plungeRate : profile.plungeRate || MIN_CNC_PLUNGE_RATE);
    const rpm = drillSpindle ? profile.extensionDrillUnit?.rpm ?? 4500 : tool?.spindleSpeed && tool.spindleSpeed > 0 ? tool.spindleSpeed : Math.max(1e3, profile.spindleSpeed || 15e3);
    const kindLabel = isHinge ? "Hinge Cup \xD835" : isHingeScrew ? `Hinge Screw \xD8${hole.dia}` : hole.kind === "through" ? `Through Bore \xD8${hole.dia}` : isShelf ? `Shelf Pin \xD8${hole.dia}` : isFitting ? `Fitting \xD8${hole.dia}` : hole.kind === "slide" ? `Slide Bore \xD8${hole.dia}` : `Bore \xD8${hole.dia}`;
    const opId = `${partKey}::hole-${index}`;
    ops.push(applyOverride({
      id: opId,
      featureId: `hole-${index}`,
      partKey,
      partName: part.name,
      cabId: part.cabId,
      cabName: part.cabName,
      partGeometrySignature: sig,
      label: `${kindLabel} #${index + 1}`,
      type: opType,
      face: "top",
      toolNumber,
      drillSpindleId: drillSpindle?.id,
      diameter: hole.dia,
      depth: Number.isFinite(hole.depth) && hole.depth > 0 ? hole.depth : Math.min(12, part.thickness),
      stepDown,
      stepOverPercent: Math.min(tool?.stepOverPercent ?? 30, 30),
      feedRate: feed,
      plungeRate: plunge,
      spindleRpm: rpm,
      entryStrategy: hole.dia > dia + 0.5 ? "helix" : "plunge",
      exitStrategy: "retract",
      cutDirection: "conventional",
      compensation: hole.dia > dia + 0.5 ? "computer-left" : "center",
      enabled: !part.reference,
      locked: false,
      sourceOrigin: "auto",
      outdated: isOutdated,
      center: [hole.x, hole.y]
    }));
  });
  part.grooves.forEach((groove, index) => {
    const isBackGroove = groove.kind === "back-groove";
    const isSlot = groove.kind === "slot";
    const isDrawerGroove = !isBackGroove && !isSlot;
    const overrideDrawerGroove = isDrawerGroove ? findEnabledToolByNumber(profile, toolOverrides?.drawerGrooveToolNumber, false) : void 0;
    const overrideLinearGroove = !isDrawerGroove ? findEnabledToolByNumber(profile, toolOverrides?.linearGrooveToolNumber, false) : void 0;
    const autoGroove = !overrideDrawerGroove && !overrideLinearGroove ? resolveAutoGrooveTool(profile, groove.width, groove.kind, findEnabledToolByNumber(profile, profile.activeCutToolNumber, false)) : void 0;
    const preferred4mm = isDrawerGroove && groove.width <= 6.05 ? findEnabled4mmFlatRouter(profile) : void 0;
    const { tool: pickedTool } = selectToolForOperation(profile, "groove", groove.width, "top");
    const tool = overrideDrawerGroove ?? overrideLinearGroove ?? autoGroove ?? preferred4mm ?? pickedTool;
    const toolNumber = tool?.toolNumber ?? profile.activeCutToolNumber;
    const stepDown = tool?.maxStepDown && tool.maxStepDown > 0 ? tool.maxStepDown : Math.max(3, profile.maxStepDown || 5);
    const feed = Math.max(MIN_CNC_FEED_RATE, tool?.feedRate && tool.feedRate > 0 ? tool.feedRate : profile.feedRate || MIN_CNC_FEED_RATE);
    const plunge = Math.max(MIN_CNC_PLUNGE_RATE, tool?.plungeRate && tool.plungeRate > 0 ? tool.plungeRate : profile.plungeRate || MIN_CNC_PLUNGE_RATE);
    const rpm = tool?.spindleSpeed && tool.spindleSpeed > 0 ? tool.spindleSpeed : Math.max(1e3, profile.spindleSpeed || 15e3);
    const opId = `${partKey}::groove-${index}`;
    ops.push(applyOverride({
      id: opId,
      featureId: `groove-${index}`,
      partKey,
      partName: part.name,
      cabId: part.cabId,
      cabName: part.cabName,
      partGeometrySignature: sig,
      label: isBackGroove ? `Back Groove (${groove.width}mm)` : isSlot ? `Linear Slot (${groove.width}mm)` : `Drawer Groove (${groove.width}mm)`,
      type: "groove",
      face: "top",
      toolNumber,
      diameter: groove.width,
      depth: isBackGroove ? Math.min(grooveDefaultDepth, part.thickness * 0.6) : isDrawerGroove ? Math.min(part.thickness, 10) : Math.min(part.thickness, grooveDefaultDepth),
      stepDown,
      stepOverPercent: Math.min(tool?.stepOverPercent ?? 30, 30),
      feedRate: feed,
      plungeRate: plunge,
      spindleRpm: rpm,
      entryStrategy: "ramp",
      exitStrategy: "retract",
      cutDirection: "conventional",
      compensation: "center",
      enabled: !part.reference,
      locked: false,
      sourceOrigin: "auto",
      outdated: isOutdated,
      points: [[groove.x1, groove.y1], [groove.x2, groove.y2]],
      grooveWidth: groove.width
    }));
  });
  (part.cutouts ?? []).forEach((cutout, index) => {
    const minCutoutSpan = cutout.diameter ?? Math.min(cutout.width ?? 20, cutout.height ?? 20);
    const overrideCutTool = findEnabledToolByNumber(profile, toolOverrides?.cutToolNumber, false);
    const autoCutoutTool = !overrideCutTool ? resolveAutoCutoutTool(profile, minCutoutSpan, findEnabledToolByNumber(profile, profile.activeCutToolNumber, false)) : void 0;
    const { tool: pickedCutoutTool } = selectToolForOperation(profile, "cutout", minCutoutSpan, "top");
    const tool = overrideCutTool ?? autoCutoutTool ?? pickedCutoutTool;
    const toolNumber = tool?.toolNumber ?? profile.activeCutToolNumber;
    const stepDown = tool?.maxStepDown && tool.maxStepDown > 0 ? tool.maxStepDown : Math.max(3, profile.maxStepDown || 5);
    const feed = Math.max(MIN_CNC_FEED_RATE, tool?.feedRate && tool.feedRate > 0 ? tool.feedRate : profile.feedRate || MIN_CNC_FEED_RATE);
    const plunge = Math.max(MIN_CNC_PLUNGE_RATE, tool?.plungeRate && tool.plungeRate > 0 ? tool.plungeRate : profile.plungeRate || MIN_CNC_PLUNGE_RATE);
    const rpm = tool?.spindleSpeed && tool.spindleSpeed > 0 ? tool.spindleSpeed : Math.max(1e3, profile.spindleSpeed || 15e3);
    const opId = `${partKey}::cutout-${cutout.id || index}`;
    ops.push(applyOverride({
      id: opId,
      featureId: `cutout-${cutout.id || index}`,
      partKey,
      partName: part.name,
      cabId: part.cabId,
      cabName: part.cabName,
      partGeometrySignature: sig,
      label: cutout.label?.trim() || `Cutout (${cutout.shape}) #${index + 1}`,
      type: "cutout",
      face: "top",
      toolNumber,
      diameter: cutout.shape === "circle" ? cutout.diameter ?? 20 : cutout.diameter ?? tool?.diameter ?? 4,
      depth: part.thickness,
      stepDown,
      stepOverPercent: Math.min(tool?.stepOverPercent ?? 30, 30),
      feedRate: feed,
      plungeRate: plunge,
      spindleRpm: rpm,
      entryStrategy: cutout.shape === "circle" ? "helix" : "ramp",
      exitStrategy: "retract",
      cutDirection: "conventional",
      compensation: "computer-left",
      enabled: !part.reference,
      locked: false,
      sourceOrigin: "auto",
      outdated: isOutdated,
      ...cutout.shape === "circle" ? { center: [cutout.x, cutout.y] } : {
        rect: { x: cutout.x, y: cutout.y, width: cutout.width ?? 40, height: cutout.height ?? 30 },
        points: [
          [cutout.x, cutout.y],
          [cutout.x + (cutout.width ?? 40), cutout.y],
          [cutout.x + (cutout.width ?? 40), cutout.y + (cutout.height ?? 30)],
          [cutout.x, cutout.y + (cutout.height ?? 30)]
        ],
        closed: true
      }
    }));
  });
  const outline = part.shape === "poly" && part.outline.length > 2 ? part.outline : [[0, 0], [part.w, 0], [part.w, part.h], [0, part.h]];
  const overrideProfileCutTool = findEnabledToolByNumber(profile, toolOverrides?.cutToolNumber, false);
  const { tool: pickedProfileTool } = selectToolForOperation(profile, "profile", part.w, "top");
  const cutTool = overrideProfileCutTool ?? pickedProfileTool;
  const cutToolNumber = cutTool?.toolNumber ?? profile.activeCutToolNumber;
  const cutStepDown = cutTool?.maxStepDown && cutTool.maxStepDown > 0 ? cutTool.maxStepDown : Math.max(3, profile.maxStepDown || 6);
  const cutFeed = Math.max(MIN_CNC_FEED_RATE, cutTool?.feedRate && cutTool.feedRate > 0 ? cutTool.feedRate : profile.feedRate || MIN_CNC_FEED_RATE);
  const cutPlunge = Math.max(MIN_CNC_PLUNGE_RATE, cutTool?.plungeRate && cutTool.plungeRate > 0 ? cutTool.plungeRate : profile.plungeRate || MIN_CNC_PLUNGE_RATE);
  const cutRpm = cutTool?.spindleSpeed && cutTool.spindleSpeed > 0 ? cutTool.spindleSpeed : Math.max(1e3, profile.spindleSpeed || 15e3);
  ops.push(applyOverride({
    id: `${partKey}::profile`,
    featureId: "profile",
    partKey,
    partName: part.name,
    cabId: part.cabId,
    cabName: part.cabName,
    partGeometrySignature: sig,
    label: `Outer Contour (${Math.round(part.w)}\xD7${Math.round(part.h)}mm)`,
    type: "profile",
    face: "top",
    toolNumber: cutToolNumber,
    diameter: cutTool?.diameter || profile.toolDiameter || 4,
    depth: part.thickness,
    stepDown: cutStepDown,
    stepOverPercent: Math.min(cutTool?.stepOverPercent ?? 30, 30),
    feedRate: cutFeed,
    plungeRate: cutPlunge,
    spindleRpm: cutRpm,
    entryStrategy: "ramp",
    exitStrategy: "lead-out",
    cutDirection: "conventional",
    compensation: "computer-left",
    enabled: !part.reference,
    locked: false,
    sourceOrigin: "auto",
    outdated: isOutdated,
    points: outline,
    closed: true
  }));
  const custom = cncState?.customOperations?.[partKey] ?? [];
  for (const cOp of custom) {
    ops.push(applyOverride({
      ...cOp,
      partKey,
      partName: part.name,
      cabId: part.cabId,
      cabName: part.cabName,
      partGeometrySignature: sig,
      outdated: Boolean(cOp.partGeometrySignature && cOp.partGeometrySignature !== sig)
    }));
  }
  return ops;
}
var FONT_GLYPHS = {
  A: [[[0, 0], [0.5, 1], [1, 0]], [[0.2, 0.38], [0.8, 0.38]]],
  B: [[[0, 0], [0, 1], [0.7, 1], [0.9, 0.8], [0.7, 0.52], [0, 0.52]], [[0.7, 0.52], [0.95, 0.28], [0.7, 0], [0, 0]]],
  C: [[[1, 0.85], [0.7, 1], [0.25, 1], [0, 0.7], [0, 0.3], [0.25, 0], [0.7, 0], [1, 0.15]]],
  D: [[[0, 0], [0, 1], [0.65, 1], [1, 0.7], [1, 0.3], [0.65, 0], [0, 0]]],
  E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, 0.5], [0.75, 0.5]]],
  F: [[[1, 1], [0, 1], [0, 0]], [[0, 0.5], [0.75, 0.5]]],
  G: [[[1, 0.85], [0.7, 1], [0.25, 1], [0, 0.7], [0, 0.3], [0.25, 0], [0.85, 0], [0.85, 0.45], [0.5, 0.45]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]],
  I: [[[0.2, 1], [0.8, 1]], [[0.5, 1], [0.5, 0]], [[0.2, 0], [0.8, 0]]],
  L: [[[0, 1], [0, 0], [0.9, 0]]],
  M: [[[0, 0], [0, 1], [0.5, 0.4], [1, 1], [1, 0]]],
  N: [[[0, 0], [0, 1], [1, 0], [1, 1]]],
  O: [[[0.25, 0], [0.75, 0], [1, 0.3], [1, 0.7], [0.75, 1], [0.25, 1], [0, 0.7], [0, 0.3], [0.25, 0]]],
  P: [[[0, 0], [0, 1], [0.75, 1], [1, 0.8], [0.75, 0.5], [0, 0.5]]],
  R: [[[0, 0], [0, 1], [0.75, 1], [1, 0.8], [0.75, 0.5], [0, 0.5]], [[0.5, 0.5], [1, 0]]],
  S: [[[0.95, 0.85], [0.6, 1], [0.2, 1], [0, 0.78], [0.2, 0.55], [0.8, 0.45], [1, 0.22], [0.75, 0], [0.2, 0], [0, 0.15]]],
  T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]],
  "0": [[[0.2, 0], [0.8, 0], [1, 0.25], [1, 0.75], [0.8, 1], [0.2, 1], [0, 0.75], [0, 0.25], [0.2, 0]]],
  "1": [[[0.25, 0.8], [0.5, 1], [0.5, 0]], [[0.2, 0], [0.8, 0]]],
  "2": [[[0, 0.8], [0.3, 1], [0.75, 1], [1, 0.75], [0, 0], [1, 0]]],
  "3": [[[0, 0.85], [0.3, 1], [0.75, 1], [1, 0.78], [0.7, 0.52], [0.3, 0.52]], [[0.7, 0.52], [1, 0.25], [0.75, 0], [0.25, 0], [0, 0.15]]],
  "4": [[[0.75, 0], [0.75, 1], [0, 0.35], [1, 0.35]]],
  "5": [[[1, 1], [0.1, 1], [0, 0.55], [0.75, 0.55], [1, 0.3], [0.75, 0], [0.1, 0]]],
  "-": [[[0.2, 0.5], [0.8, 0.5]]]
};
function generateEngravingPolylines(text, originX, originY, heightMm = 14) {
  const strokes = [];
  const charW = heightMm * 0.65;
  const advance = heightMm * 0.92;
  const clean = text.toUpperCase().slice(0, 24);
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === " ") continue;
    const glyph = FONT_GLYPHS[ch] ?? FONT_GLYPHS["-"];
    const gx = originX + i * advance;
    for (const seg of glyph) {
      strokes.push(seg.map(([nx, ny]) => [gx + nx * charW, originY + ny * heightMm]));
    }
  }
  return strokes;
}
function generateOperationToolpaths(op, part, profile) {
  if (!op.enabled) return [];
  const tool = profile.tools.find((t) => t.toolNumber === op.toolNumber);
  const toolDia = Math.max(0.5, tool?.diameter || op.diameter || 4);
  const stepOverPct = Math.min(Math.max(1, op.stepOverPercent || 30), 30);
  const stepOverMm = Math.max(0.25, toolDia * (stepOverPct / 100));
  if (op.type === "drill-through" || op.type === "drill-blind" || op.type === "drill-hinge" || op.type === "drill-shelf") {
    const c = op.center ?? [part.w / 2, part.h / 2];
    const targetDia = Math.max(0.5, op.diameter);
    if (op.drillSpindleId || tool?.kind === "drill" && Math.abs(toolDia - targetDia) <= 0.6 || targetDia <= toolDia + 0.2) {
      return [{
        id: op.id,
        kind: "hole",
        center: c,
        radius: 0,
        closed: false,
        toolNumber: op.toolNumber,
        toolDiameter: op.drillSpindleId ? targetDia : toolDia,
        depth: op.depth
      }];
    }
    const outerRadius = Math.max(0.1, (targetDia - toolDia) / 2);
    const radii = [];
    for (let r = outerRadius; r > 0.05; r -= stepOverMm) {
      radii.push(Number(r.toFixed(3)));
    }
    const out = [{
      id: `${op.id}-center`,
      kind: "hole",
      center: c,
      radius: 0,
      closed: false,
      toolNumber: op.toolNumber,
      toolDiameter: toolDia,
      depth: op.depth
    }];
    radii.reverse().forEach((r, idx) => {
      out.push({
        id: `${op.id}-ring-${idx + 1}`,
        kind: "hole",
        center: c,
        radius: r,
        closed: true,
        toolNumber: op.toolNumber,
        toolDiameter: toolDia,
        depth: op.depth
      });
    });
    return out;
  }
  if (op.type === "drill-edge") {
    const pos = op.edgePositionMm ?? part.h / 2;
    const edgePt = op.face === "edge-left" ? [0, pos] : op.face === "edge-right" ? [part.w, pos] : op.face === "edge-back" ? [pos, part.h] : [pos, 0];
    return [{
      id: op.id,
      kind: "hole",
      center: op.center ?? edgePt,
      radius: 0,
      closed: false,
      toolNumber: op.toolNumber,
      toolDiameter: op.diameter,
      depth: op.depth
    }];
  }
  if (op.type === "pocket" && op.rect) {
    const { x, y, width, height } = op.rect;
    const inset = op.compensation === "center" ? 0 : toolDia / 2;
    const x1 = x + inset;
    const y1 = y + inset;
    const x2 = x + width - inset;
    const y2 = y + height - inset;
    if (x2 <= x1 || y2 <= y1) return [];
    const lanes = [];
    let passY = y1;
    let dir = 1;
    while (passY <= y2 + 1e-4) {
      const clampedY = Math.min(passY, y2);
      lanes.push({
        id: `${op.id}-lane-${lanes.length + 1}`,
        kind: "groove",
        points: dir > 0 ? [[x1, clampedY], [x2, clampedY]] : [[x2, clampedY], [x1, clampedY]],
        closed: false,
        toolNumber: op.toolNumber,
        toolDiameter: toolDia,
        depth: op.depth
      });
      if (clampedY >= y2 - 1e-4) break;
      passY += stepOverMm;
      dir *= -1;
    }
    lanes.push({
      id: `${op.id}-finish`,
      kind: "cutout",
      points: [[x1, y1], [x2, y1], [x2, y2], [x1, y2]],
      closed: true,
      toolNumber: op.toolNumber,
      toolDiameter: toolDia,
      depth: op.depth
    });
    return lanes;
  }
  if ((op.type === "groove" || op.type === "rabbet") && op.points && op.points.length >= 2) {
    const [p1, p2] = op.points;
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const len = Math.hypot(dx, dy);
    if (len <= 0.1) return [];
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const w = Math.max(toolDia, op.grooveWidth ?? op.diameter ?? toolDia);
    const radius = toolDia / 2;
    const trimStart = len > toolDia ? radius : 0;
    const sx = p1[0] + ux * trimStart;
    const sy = p1[1] + uy * trimStart;
    const ex = p2[0] - ux * trimStart;
    const ey = p2[1] - uy * trimStart;
    const halfExtra = Math.max(0, (w - toolDia) / 2);
    const laneCount = halfExtra <= 0.05 ? 1 : Math.max(2, Math.ceil(halfExtra * 2 / stepOverMm) + 1);
    return Array.from({ length: laneCount }, (_, idx) => {
      const off = laneCount === 1 ? 0 : -halfExtra + idx / (laneCount - 1) * (halfExtra * 2);
      return {
        id: `${op.id}-pass-${idx + 1}`,
        kind: "groove",
        points: [[sx + nx * off, sy + ny * off], [ex + nx * off, ey + ny * off]],
        closed: false,
        toolNumber: op.toolNumber,
        toolDiameter: toolDia,
        depth: op.depth
      };
    });
  }
  if (op.type === "cutout") {
    if (op.center && !op.rect) {
      const r = Math.max(0.5, (op.diameter ?? 20) / 2 - (op.compensation === "center" ? 0 : toolDia / 2));
      return [{
        id: op.id,
        kind: "cutout",
        center: op.center,
        radius: r,
        closed: true,
        toolNumber: op.toolNumber,
        toolDiameter: toolDia,
        depth: op.depth
      }];
    }
    const pts = op.points ?? (op.rect ? [
      [op.rect.x, op.rect.y],
      [op.rect.x + op.rect.width, op.rect.y],
      [op.rect.x + op.rect.width, op.rect.y + op.rect.height],
      [op.rect.x, op.rect.y + op.rect.height]
    ] : []);
    if (pts.length < 3) return [];
    const compOffset = op.compensation === "center" ? 0 : -(toolDia / 2);
    const finalPts = compOffset === 0 ? pts : offsetPolygon(pts, compOffset) ?? pts;
    return [{
      id: op.id,
      kind: "cutout",
      points: finalPts.length >= 3 ? finalPts : pts,
      closed: true,
      toolNumber: op.toolNumber,
      toolDiameter: toolDia,
      depth: op.depth
    }];
  }
  if (op.type === "engrave") {
    const start = op.center ?? [Math.min(part.w * 0.2, 40), Math.min(part.h * 0.5, 40)];
    const strokes = generateEngravingPolylines(op.engraveText || part.name, start[0], start[1], 14);
    return strokes.map((stroke, idx) => ({
      id: `${op.id}-stroke-${idx + 1}`,
      kind: "groove",
      points: stroke,
      closed: false,
      toolNumber: op.toolNumber,
      toolDiameter: Math.min(toolDia, 2),
      depth: Math.max(0.3, Math.min(2, op.depth))
    }));
  }
  if (op.type === "profile") {
    const pts = op.points && op.points.length >= 3 ? op.points : [[0, 0], [part.w, 0], [part.w, part.h], [0, part.h]];
    const outward = op.compensation === "center" || op.compensation === "controller-g41" || op.compensation === "controller-g42" ? 0 : op.compensation === "computer-right" ? -(toolDia / 2) : toolDia / 2;
    const compensated = outward === 0 ? pts : offsetPolygon(pts, outward) ?? pts;
    const nodes = cncProfileStartNodePoints(compensated);
    const xs = nodes.map(([x]) => x);
    const ys = nodes.map(([, y]) => y);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    const shortIsXLeft = spanY < spanX;
    let midCandidates;
    let startIdx;
    if (shortIsXLeft) {
      const minX = Math.min(...xs);
      const centerY = (Math.min(...ys) + Math.max(...ys)) / 2;
      const edgeMids = nodes.map((point, idx) => ({ point, idx })).filter(({ idx, point }) => idx % 2 === 1 && point[0] <= minX + 1e-4);
      midCandidates = edgeMids.length ? edgeMids : nodes.map((point, idx) => ({ point, idx })).filter(({ idx }) => idx % 2 === 1);
      startIdx = midCandidates.sort(
        (a, b) => Math.abs(a.point[1] - centerY) - Math.abs(b.point[1] - centerY) || a.idx - b.idx
      )[0]?.idx ?? 0;
    } else {
      const minY = Math.min(...ys);
      const centerX = (Math.min(...xs) + Math.max(...xs)) / 2;
      const edgeMids = nodes.map((point, idx) => ({ point, idx })).filter(({ idx, point }) => idx % 2 === 1 && point[1] <= minY + 1e-4);
      midCandidates = edgeMids.length ? edgeMids : nodes.map((point, idx) => ({ point, idx })).filter(({ idx }) => idx % 2 === 1);
      startIdx = midCandidates.sort(
        (a, b) => Math.abs(a.point[0] - centerX) - Math.abs(b.point[0] - centerX) || a.idx - b.idx
      )[0]?.idx ?? 0;
    }
    const rotatedPts = nodes.length > 0 ? nodes.map((_, i) => nodes[(i + startIdx) % nodes.length]) : compensated;
    return [{
      id: op.id,
      kind: "profile",
      points: rotatedPts,
      closed: true,
      toolNumber: op.toolNumber,
      toolDiameter: toolDia,
      depth: op.depth
    }];
  }
  return [];
}
function generatePointToPointProgram(part, operations, profile, setup, options = {}) {
  const activeOps = operations.filter((o) => o.enabled);
  const paths = [];
  const pathToOp = /* @__PURE__ */ new Map();
  for (const op of activeOps) {
    const generated = generateOperationToolpaths(op, part, profile);
    for (const p of generated) {
      paths.push(p);
      pathToOp.set(p.id, op);
    }
  }
  if (!paths.length) {
    return {
      program: "",
      moves: [],
      paths: [],
      estimatedSeconds: 0,
      issues: ["No enabled machining operations on this panel."],
      extension: profile.controller === "syntec-atc" || profile.controller === "artcam-atc" ? ".TXT" : ".nc"
    };
  }
  const workOffset = options.workOffset ?? profile.defaultWorkOffset ?? "G54";
  const isSyntec = profile.controller === "syntec-atc" || profile.controller === "artcam-atc";
  const isWorkshopLocked = isSyntec && (profile.id === IZZAT_MACHINE_PROFILE_ID || profile.id === QARNAWI_MACHINE_PROFILE_ID);
  const isBottomReferenced = isWorkshopLocked || isSyntec && options.materialZZero !== "top";
  const safeZ = isBottomReferenced ? setup.safeZ > part.thickness ? setup.safeZ : part.thickness + 2 : Math.max(setup.safeZ, 5);
  const homeX = options.machineHomeX ?? profile.homeX ?? 0;
  const homeY = options.machineHomeY ?? profile.homeY ?? (isSyntec ? 3050 : 0);
  const parkZ = isBottomReferenced ? Math.max(part.thickness + 2, options.machineParkZ ?? profile.parkZ ?? 120) : Math.max(5, options.machineParkZ ?? profile.parkZ ?? safeZ);
  const safeZTopRel = isBottomReferenced ? safeZ - part.thickness : safeZ;
  const safeZStr = isSyntec ? safeZ.toFixed(4) : safeZ.toFixed(3);
  const rapidRate = profile.rapidRate > 0 ? profile.rapidRate : 1e4;
  const drillUnit = profile.extensionDrillUnit;
  const lines = [];
  const moves = [];
  let cur = [0, 0, safeZTopRel];
  let totalSeconds = 0;
  const emit = (text) => {
    lines.push(text);
    return lines.length;
  };
  const pushMove = (lineNumber, kind, opKind, opId, toolNumber, toolDiameter, passNumber, totalPasses, to, feedRate) => {
    const dist = Math.hypot(to[0] - cur[0], to[1] - cur[1], to[2] - cur[2]);
    if (dist > 1e-6) {
      const effFeed = kind === "rapid" || kind === "retract" ? rapidRate : Math.max(100, feedRate);
      totalSeconds += dist / effFeed * 60;
      moves.push({
        lineNumber,
        kind,
        operationKind: opKind,
        operationId: opId,
        toolNumber,
        toolDiameter,
        passNumber,
        totalPasses,
        from: [...cur],
        to: [...to],
        feedRate: effFeed,
        distanceMm: dist
      });
    }
    cur = [...to];
  };
  const toMach = (pt) => {
    const mx = setup.origin.includes("right") ? part.w - pt[0] : pt[0];
    const my = setup.origin.includes("top") ? part.h - pt[1] : pt[1];
    return [mx, my];
  };
  const xyFmt = (val) => isSyntec ? val.toFixed(4) : val.toFixed(3);
  const zOut = (topRelZ) => isSyntec ? (isBottomReferenced ? Math.max(0, part.thickness + topRelZ) : topRelZ).toFixed(4) : topRelZ.toFixed(3);
  const cleanComment = (s) => s.replace(/[()]/g, "").trim();
  const exactStopG61 = options.exactStopG61 === true;
  if (isSyntec) {
    emit(`(${cleanComment(`${part.cabName} - ${part.name}`)})`);
    emit(`(STOCK) (X=${part.w.toFixed(3)}, Y=${part.h.toFixed(3)}, Z=${part.thickness.toFixed(3)})`);
    if (drillUnit?.enabled) {
      emit(`(EXTENSION DRILL UNIT ACTIVE: ${cleanComment(drillUnit.unitName)})`);
    }
    emit(`G90 G80 ${workOffset}`);
    if (exactStopG61) emit("G61");
  } else {
    emit(`(POINT-TO-POINT CNC PROGRAM \xB7 ${part.cabName} - ${part.name})`);
    emit(`(MACHINE: ${profile.name} \xB7 CONTROLLER: ${profile.controllerModel ?? profile.controller})`);
    emit(`(PANEL) (X=${part.w.toFixed(2)}, Y=${part.h.toFixed(2)}, Z=${part.thickness.toFixed(2)})`);
    if (drillUnit?.enabled) {
      emit(`(EXTENSION DRILL UNIT ACTIVE: ${drillUnit.unitName})`);
    }
    emit(`G21`);
    emit(`G90 G80 ${workOffset}`);
    if (exactStopG61) emit("G61");
    emit(`G0 Z${safeZStr}`);
  }
  const toolHasInternalOp = /* @__PURE__ */ new Map();
  for (const path of paths) {
    const op = pathToOp.get(path.id);
    const isOuter = op?.type === "profile" || path.kind === "profile";
    const key = op?.drillSpindleId && drillUnit?.enabled ? `DRILL:${op.drillSpindleId}` : `T${op?.toolNumber ?? path.toolNumber}`;
    if (!isOuter) toolHasInternalOp.set(key, true);
  }
  const preferred4mmNum = profile.activeDrillToolNumber > 0 ? profile.activeDrillToolNumber : findEnabled4mmFlatRouter(profile)?.toolNumber ?? profile.activeCutToolNumber;
  const phaseRankFor = (op, path) => {
    if (op?.drillSpindleId && drillUnit?.enabled) return 0;
    const tn = op?.toolNumber ?? path.toolNumber;
    const key = `T${tn}`;
    if (tn === preferred4mmNum && toolHasInternalOp.get(key)) return 1;
    if (toolHasInternalOp.get(key)) return 2;
    return 3;
  };
  const stageRankFor = (op, path) => {
    if (op) {
      if (op.type === "groove" || op.type === "rabbet") {
        const gIdxMatch = op.featureId?.match(/^groove-(\d+)$/);
        const srcGroove = gIdxMatch ? part.grooves[Number(gIdxMatch[1])] : void 0;
        const isLinear = srcGroove?.kind === "slot" || srcGroove?.kind === "back-groove" || /^(Linear|Back)\b/i.test(op.label);
        return isLinear ? 2 : 1;
      }
      if (op.type === "pocket") return 3;
      if (op.type === "cutout") return 4;
      if (op.type === "profile") return 5;
      return 0;
    }
    if (path.stage === "hole" || path.kind === "hole") return 0;
    if (path.stage === "groove") return 1;
    if (path.stage === "linear") return 2;
    if (path.stage === "cutout" || path.kind === "cutout") return 4;
    if (path.stage === "profile" || path.kind === "profile") return 5;
    return 1;
  };
  const baseSortedPaths = [...paths].sort((a, b) => {
    const opA = pathToOp.get(a.id);
    const opB = pathToOp.get(b.id);
    const pDiff = phaseRankFor(opA, a) - phaseRankFor(opB, b);
    if (pDiff !== 0) return pDiff;
    const toolA = opA?.toolNumber ?? a.toolNumber;
    const toolB = opB?.toolNumber ?? b.toolNumber;
    if (toolA !== toolB) return toolA - toolB;
    const rDiff = stageRankFor(opA, a) - stageRankFor(opB, b);
    if (rDiff !== 0) return rDiff;
    if (opA && opB && opA.id !== opB.id) return opA.id.localeCompare(opB.id);
    return 0;
  });
  const initialCursor = isSyntec ? [
    setup.origin.includes("right") ? part.w - homeX : homeX,
    setup.origin.includes("top") ? part.h - homeY : homeY
  ] : [
    setup.origin.includes("right") ? part.w : 0,
    setup.origin.includes("top") ? part.h : 0
  ];
  const orderedPaths = [];
  let cursor = [initialCursor[0], initialCursor[1]];
  let bi = 0;
  while (bi < baseSortedPaths.length) {
    const p = baseSortedPaths[bi];
    const op = pathToOp.get(p.id);
    const isHoleOp = p.kind === "hole" || p.stage === "hole" || op?.type === "drill-through" || op?.type === "drill-blind" || op?.type === "drill-hinge" || op?.type === "drill-shelf" || op?.type === "drill-edge";
    if (!isHoleOp) {
      orderedPaths.push(p);
      const endPt = p.points?.at(-1) ?? p.center;
      if (endPt) cursor = [endPt[0], endPt[1]];
      bi++;
      continue;
    }
    const runTool = op?.toolNumber ?? p.toolNumber;
    const runPhase = phaseRankFor(op, p);
    const runSelector = op?.drillSpindleId && drillUnit?.enabled ? op.drillSpindleId : `T${runTool}`;
    const holeGroups = /* @__PURE__ */ new Map();
    while (bi < baseSortedPaths.length) {
      const cand = baseSortedPaths[bi];
      const candOp = pathToOp.get(cand.id);
      const candIsHole = cand.kind === "hole" || cand.stage === "hole" || candOp?.type === "drill-through" || candOp?.type === "drill-blind" || candOp?.type === "drill-hinge" || candOp?.type === "drill-shelf" || candOp?.type === "drill-edge";
      const candTool = candOp?.toolNumber ?? cand.toolNumber;
      const candPhase = phaseRankFor(candOp, cand);
      const candSelector = candOp?.drillSpindleId && drillUnit?.enabled ? candOp.drillSpindleId : `T${candTool}`;
      if (!candIsHole || candPhase !== runPhase || candSelector !== runSelector) break;
      const gKey = candOp?.id ?? cand.id;
      const bucket = holeGroups.get(gKey);
      if (bucket) bucket.push(cand);
      else holeGroups.set(gKey, [cand]);
      bi++;
    }
    const units = Array.from(holeGroups.values());
    const { ordered, endCursor } = orderItemsNearestNeighbor(
      units,
      cursor,
      (unit) => {
        const first = unit[0];
        return first.center ?? first.points?.[0] ?? cursor;
      },
      (unit) => {
        const last = unit[unit.length - 1];
        return last.center ?? last.points?.at(-1) ?? cursor;
      }
    );
    orderedPaths.push(...ordered.flat());
    cursor = endCursor;
  }
  let activeSelectorKey = "";
  const headState = { mode: "none" };
  let toolChanges = 0;
  const dustCfg = drillUnit?.dustHose;
  const emitDustHoseTransition = (nextMode) => {
    if (!dustCfg || dustCfg.mode !== "custom-mcodes" || nextMode === headState.mode) return;
    const emitIfValid = (code) => {
      const cleaned = code.trim().toUpperCase();
      if (isValidMCodeToken(cleaned)) emit(cleaned);
    };
    const dwell = Number.isFinite(dustCfg.dwellSeconds) && dustCfg.dwellSeconds > 0 ? dustCfg.dwellSeconds : 0;
    if (headState.mode === "drill" && nextMode !== "drill") emitIfValid(dustCfg.drillCloseMCode);
    if (headState.mode === "spindle" && nextMode !== "spindle") emitIfValid(dustCfg.spindleCloseMCode);
    if (nextMode === "drill") {
      emitIfValid(dustCfg.drillOpenMCode);
      if (dwell > 0) emit(`G04 P${dwell}`);
    } else if (nextMode === "spindle") {
      emitIfValid(dustCfg.spindleOpenMCode);
      if (dwell > 0) emit(`G04 P${dwell}`);
    }
    headState.mode = nextMode;
  };
  const opGroups = [];
  for (const path of orderedPaths) {
    const op = pathToOp.get(path.id);
    if (!op) continue;
    const spindle = op.drillSpindleId && drillUnit?.enabled ? [...drillUnit.verticalSpindles, ...drillUnit.horizontalSpindles].find((s) => s.id === op.drillSpindleId) : void 0;
    const selectorKey = spindle ? spindle.spindleCode : `T${op.toolNumber}`;
    const slotTool = profile.tools.find((t) => t.toolNumber === op.toolNumber);
    const toolDesc = cleanComment(slotTool?.name || `Tool T${op.toolNumber}`);
    const prev = opGroups.at(-1);
    if (prev && prev.op.id === op.id && prev.selectorKey === selectorKey) {
      prev.paths.push(path);
    } else {
      opGroups.push({ op, selectorKey, spindle, toolDesc, paths: [path] });
    }
  }
  for (const group of opGroups) {
    const { op, selectorKey, spindle, toolDesc, paths: groupPaths } = group;
    if (selectorKey !== activeSelectorKey) {
      const isFirstSelector = activeSelectorKey === "";
      if (!isFirstSelector) {
        if (isSyntec) {
          emit(`G0 Z${parkZ.toFixed(4)}`);
          emit(`M5`);
          emit(`G49`);
        } else {
          emit(`M5`);
        }
        toolChanges += 1;
        totalSeconds += 4.5;
      }
      activeSelectorKey = selectorKey;
      emitDustHoseTransition(spindle ? "drill" : "spindle");
      if (spindle) {
        emit(`(EXTENSION DRILL SPINDLE ${spindle.spindleCode}: ${spindle.label})`);
        emit(`${spindle.spindleCode}`);
        emit(`M3 S${Math.round(drillUnit?.rpm ?? op.spindleRpm)}`);
      } else if (isSyntec) {
        emit(`${selectorKey}`);
        if (isFirstSelector) {
          emit(`(TOOL NUMBER:${op.toolNumber}) (${toolDesc})`);
          emit(`G43 H${op.toolNumber}`);
          emit(`G0 X${xyFmt(homeX)} Y${xyFmt(homeY)} M3 S${Math.round(op.spindleRpm)}`);
        } else {
          emit(`G43 H${op.toolNumber}`);
          emit(`G0 X${xyFmt(homeX)} Y${xyFmt(homeY)}`);
          emit(`(TOOL NUMBER:${op.toolNumber}) (${toolDesc})`);
          emit(`M3 S${Math.round(op.spindleRpm)}`);
        }
      } else {
        emit(`${selectorKey}`);
        emit(`G43 H${op.toolNumber}`);
        emit(`M3 S${Math.round(op.spindleRpm)}`);
      }
    }
    const depth = Math.max(0.2, op.depth);
    const stepDown = Math.max(0.5, op.stepDown);
    const passDepths = computeEqualStepDownDepths(depth, stepDown);
    const passes = passDepths.length;
    const equalStep = passes > 0 ? depth / passes : depth;
    const leadPath = groupPaths[0];
    if (op.type === "drill-edge" && leadPath.center) {
      const halfZ = -part.thickness / 2;
      const retractLine = emit(`G0 Z${safeZStr}`);
      pushMove(retractLine, "retract", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [cur[0], cur[1], safeZTopRel], rapidRate);
      const approachOffset = op.face === "edge-left" ? -15 : op.face === "edge-right" ? 15 : 0;
      const approachYOffset = op.face === "edge-front" ? -15 : op.face === "edge-back" ? 15 : 0;
      const appPt = [leadPath.center[0] + approachOffset, leadPath.center[1] + approachYOffset];
      const [ax, ay] = toMach(appPt);
      const lApp = emit(`(EDGE BORE ${op.face.toUpperCase()} D${op.diameter} x ${depth.toFixed(1)}mm)`);
      emit(`G0 X${xyFmt(ax)} Y${xyFmt(ay)} Z${zOut(halfZ)}`);
      pushMove(lApp + 1, "rapid", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [appPt[0], appPt[1], halfZ], rapidRate);
      const boreTargetX = op.face === "edge-left" ? leadPath.center[0] + depth : op.face === "edge-right" ? leadPath.center[0] - depth : leadPath.center[0];
      const boreTargetY = op.face === "edge-front" ? leadPath.center[1] + depth : op.face === "edge-back" ? leadPath.center[1] - depth : leadPath.center[1];
      const [bx, by] = toMach([boreTargetX, boreTargetY]);
      const lCut = emit(`G1 X${xyFmt(bx)} Y${xyFmt(by)} F${Math.round(op.plungeRate)}`);
      pushMove(lCut, "plunge", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [boreTargetX, boreTargetY, halfZ], op.plungeRate);
      const lOut = emit(`G0 X${xyFmt(ax)} Y${xyFmt(ay)}`);
      pushMove(lOut, "retract", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [appPt[0], appPt[1], halfZ], rapidRate);
      const lUp = emit(`G0 Z${safeZStr}`);
      pushMove(lUp, "retract", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [appPt[0], appPt[1], safeZTopRel], rapidRate);
      continue;
    }
    if (groupPaths.length === 1 && leadPath.center && leadPath.radius === 0) {
      const [mx, my] = toMach(leadPath.center);
      const lClr2 = emit(`G0 Z${safeZStr}`);
      pushMove(lClr2, "retract", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [cur[0], cur[1], safeZTopRel], rapidRate);
      const lRap2 = emit(`G0 X${xyFmt(mx)} Y${xyFmt(my)}`);
      pushMove(lRap2, "rapid", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [leadPath.center[0], leadPath.center[1], safeZTopRel], rapidRate);
      if (options.useCannedDrill !== false && !isSyntec) {
        const peck = depth > stepDown;
        const cmd = peck ? `G83 X${xyFmt(mx)} Y${xyFmt(my)} Z${zOut(-depth)} R${zOut(2)} Q${equalStep.toFixed(2)} F${Math.round(op.plungeRate)}` : `G81 X${xyFmt(mx)} Y${xyFmt(my)} Z${zOut(-depth)} R${zOut(2)} F${Math.round(op.plungeRate)}`;
        const lDrill = emit(cmd);
        pushMove(lDrill, "plunge", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [leadPath.center[0], leadPath.center[1], -depth], op.plungeRate);
        emit(`G80`);
      } else {
        const lPlunge = emit(`G1 Z${zOut(-depth)} F${Math.round(op.plungeRate)}`);
        pushMove(lPlunge, "plunge", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [leadPath.center[0], leadPath.center[1], -depth], op.plungeRate);
      }
      const lRet = emit(`G0 Z${safeZStr}`);
      pushMove(lRet, "retract", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [leadPath.center[0], leadPath.center[1], safeZTopRel], rapidRate);
      continue;
    }
    const prepared = groupPaths.map((path) => {
      if (path.center && path.radius === 0) {
        return { path, pts: [path.center], isCenterPlunge: true };
      }
      const rawPts = path.center && path.radius != null && path.radius > 0 ? Array.from({ length: 33 }, (_, i) => {
        const a = i / 32 * Math.PI * 2;
        return [path.center[0] + Math.cos(a) * path.radius, path.center[1] + Math.sin(a) * path.radius];
      }) : path.closed && (path.points?.length ?? 0) > 2 ? [...path.points, path.points[0]] : path.points ?? [];
      if (!rawPts.length) return null;
      return { path, pts: conventionalCutPoints(path, rawPts, setup.origin), isCenterPlunge: false };
    }).filter((item) => Boolean(item && item.pts.length));
    if (!prepared.length) continue;
    if (op.compensation === "controller-g41") emit(`G41 D${op.toolNumber}`);
    else if (op.compensation === "controller-g42") emit(`G42 D${op.toolNumber}`);
    const [esx, esy] = toMach(prepared[0].pts[0]);
    const lClr = emit(`G0 Z${safeZStr}`);
    pushMove(lClr, "retract", leadPath.kind, op.id, op.toolNumber, leadPath.toolDiameter, 1, passes, [cur[0], cur[1], safeZTopRel], rapidRate);
    const lRap = emit(`G0 X${xyFmt(esx)} Y${xyFmt(esy)}`);
    pushMove(lRap, "rapid", leadPath.kind, op.id, op.toolNumber, leadPath.toolDiameter, 1, passes, [prepared[0].pts[0][0], prepared[0].pts[0][1], safeZTopRel], rapidRate);
    let lastPt = prepared[0].pts[0];
    let lastDepth = 0;
    for (let pIdx = 0; pIdx < passes; pIdx++) {
      const passNumber = pIdx + 1;
      const passDepth = passDepths[pIdx] ?? depth;
      const isSingleOpen = prepared.length === 1 && !prepared[0].path.closed && !prepared[0].isCenterPlunge;
      for (let sIdx = 0; sIdx < prepared.length; sIdx++) {
        const { path, pts: basePts, isCenterPlunge } = prepared[sIdx];
        const pts = isSingleOpen && pIdx % 2 === 1 ? [...basePts].reverse() : basePts;
        const [sx, sy] = toMach(pts[0]);
        if ((pIdx > 0 || sIdx > 0) && Math.hypot(pts[0][0] - lastPt[0], pts[0][1] - lastPt[1]) > 1e-4) {
          const lStep = emit(`G1 X${xyFmt(sx)} Y${xyFmt(sy)} F${Math.round(op.feedRate)}`);
          pushMove(lStep, "cut", path.kind, op.id, op.toolNumber, path.toolDiameter, passNumber, passes, [pts[0][0], pts[0][1], -lastDepth], op.feedRate);
          lastPt = pts[0];
        }
        if (isCenterPlunge) {
          const lPlunge = emit(`G1 Z${zOut(-passDepth)} F${Math.round(op.plungeRate)}`);
          pushMove(lPlunge, "plunge", path.kind, op.id, op.toolNumber, path.toolDiameter, passNumber, passes, [pts[0][0], pts[0][1], -passDepth], op.plungeRate);
          lastDepth = passDepth;
          continue;
        }
        if (op.entryStrategy === "ramp" && pts.length >= 2 && pIdx === 0 && sIdx === 0) {
          const [rx, ry] = toMach(pts[1]);
          const lDown = emit(`G1 X${xyFmt(rx)} Y${xyFmt(ry)} Z${zOut(-passDepth)} F${Math.round(op.feedRate)}`);
          pushMove(lDown, "ramp", path.kind, op.id, op.toolNumber, path.toolDiameter, passNumber, passes, [pts[1][0], pts[1][1], -passDepth], op.feedRate);
          const lBack = emit(`G1 X${xyFmt(sx)} Y${xyFmt(sy)} F${Math.round(op.feedRate)}`);
          pushMove(lBack, "cut", path.kind, op.id, op.toolNumber, path.toolDiameter, passNumber, passes, [pts[0][0], pts[0][1], -passDepth], op.feedRate);
          lastDepth = passDepth;
        } else if (Math.abs(lastDepth - passDepth) > 1e-5 || pIdx === 0 && sIdx === 0) {
          const lPlunge = emit(`G1 Z${zOut(-passDepth)} F${Math.round(op.plungeRate)}`);
          pushMove(lPlunge, "plunge", path.kind, op.id, op.toolNumber, path.toolDiameter, passNumber, passes, [pts[0][0], pts[0][1], -passDepth], op.plungeRate);
          lastDepth = passDepth;
        }
        for (let i = 1; i < pts.length; i++) {
          const [mx, my] = toMach(pts[i]);
          const lCut = emit(
            isSyntec && i > 1 ? `X${xyFmt(mx)} Y${xyFmt(my)} Z${zOut(-passDepth)}` : `G1 X${xyFmt(mx)} Y${xyFmt(my)} Z${zOut(-passDepth)} F${Math.round(op.feedRate)}`
          );
          pushMove(lCut, "cut", path.kind, op.id, op.toolNumber, path.toolDiameter, passNumber, passes, [pts[i][0], pts[i][1], -passDepth], op.feedRate);
        }
        lastPt = pts[pts.length - 1];
      }
    }
    if (op.compensation === "controller-g41" || op.compensation === "controller-g42") emit(`G40`);
    const lEndRet = emit(`G0 Z${safeZStr}`);
    pushMove(lEndRet, "retract", leadPath.kind, op.id, op.toolNumber, leadPath.toolDiameter, passes, passes, [cur[0], cur[1], safeZTopRel], rapidRate);
  }
  if (headState.mode === "drill") {
    emitDustHoseTransition("none");
  }
  if (isSyntec) {
    emit(`G0 Z${parkZ.toFixed(4)}`);
    emit(`G0 X${xyFmt(homeX)} Y${xyFmt(homeY)}`);
    emit(`M5`);
    emit(`M30`);
  } else {
    emit(`M5`);
    emit(`G0 X${xyFmt(homeX)} Y${xyFmt(homeY)}`);
    emit(`M30`);
  }
  return {
    program: lines.join("\n"),
    moves,
    paths,
    estimatedSeconds: Math.round(totalSeconds + toolChanges * 2),
    issues: [],
    extension: isSyntec ? ".TXT" : ".nc"
  };
}

// tests/polyNestCenterDrill.test.ts
function baseSettings(overrides = {}) {
  return {
    ...DEFAULT_SETTINGS,
    sheetW: 2440,
    sheetH: 1220,
    sheetMargin: 10,
    partClearance: 6.01,
    bitDiameter: 6,
    maxSheets: 10,
    nestDirection: "X",
    grainLock: false,
    spareKickFillEnabled: false,
    cncSimulation: {
      ...DEFAULT_SETTINGS.cncSimulation,
      cutBitMode: "manual",
      optimizeRapids: true
    },
    ...overrides
  };
}
function makePart(overrides) {
  return {
    cabId: "poly-test",
    cabName: "Poly Test",
    name: "Part",
    w: 500,
    h: 500,
    qty: 1,
    material: "plywood",
    thickness: 18,
    band: {},
    holes: [],
    grooves: [],
    shape: "rect",
    outline: [],
    grain: false,
    noRotate: false,
    note: "",
    ...overrides
  };
}
{
  const S = baseSettings({ sheetW: 1e3, sheetH: 800, sheetMargin: 10, partClearance: 6.01, bitDiameter: 6 });
  const tri = makePart({
    name: "Corner Triangle",
    w: 700,
    h: 700,
    qty: 2,
    shape: "poly",
    outline: [[0, 0], [700, 0], [0, 700]]
  });
  const groups = nestParts([tri], S);
  assert.equal(groups.length, 1, "triangle group created");
  const g = groups[0];
  assert.equal(g.unplaced, 0, "both triangles must be placed");
  assert.equal(g.sheets.length, 1, "two 700x700 right triangles MUST interlock on ONE 1000x800 sheet!");
  const sh = g.sheets[0];
  assert.equal(sh.placed.length, 2);
  const p0 = placedPolyPoints(sh.placed[0]);
  const p1 = placedPolyPoints(sh.placed[1]);
  const dist = polygonsMinDistance(p0, p1);
  assert.ok(dist >= 5.95, `triangle gap offset must be >= 6.01mm (got ${dist.toFixed(3)}mm)`);
  assert.equal(polygonsClear(p0, p1, 6.01), true, "polygonsClear confirms valid gap");
  assert.equal(layoutIsValid([sh], sh.sheetW - 2 * S.sheetMargin, sh.sheetH - 2 * S.sheetMargin, S.partClearance), true, "layoutIsValid accepts interlocked triangles");
  const evalRes = evaluateSheetPlacements(sh, S);
  assert.equal(evalRes.collidingIndices.size, 0, "evaluateSheetPlacements must NOT flag interlocked triangles as colliding");
  assert.equal(evalRes.outOfBoundsIndices.size, 0, "interlocked triangles must stay within sheet bounds");
  console.log(`PASS 1a: Two 700\xD7700 triangles interlocked on 1\xD7(1000\xD7800) sheet, exact edge gap = ${dist.toFixed(2)}mm`);
}
{
  const S = baseSettings({ sheetW: 900, sheetH: 900, sheetMargin: 10, partClearance: 6.01, bitDiameter: 6 });
  const lShape = makePart({
    name: "L-Corner Base",
    w: 800,
    h: 800,
    shape: "poly",
    outline: [[0, 0], [800, 0], [800, 400], [400, 400], [400, 800], [0, 800]]
  });
  const rect = makePart({
    name: "Pocket Fill",
    w: 350,
    h: 350
  });
  const groups = nestParts([lShape, rect], S);
  const g = groups[0];
  assert.equal(g.unplaced, 0, "both L-shape and rect must be placed");
  assert.equal(g.sheets.length, 1, "350x350 rect MUST tuck inside L-shape cutout on ONE 900x900 sheet!");
  const sh = g.sheets[0];
  const p0 = placedPolyPoints(sh.placed[0]);
  const p1 = placedPolyPoints(sh.placed[1]);
  const dist = polygonsMinDistance(p0, p1);
  assert.ok(dist >= 5.95, `L-shape/rect gap offset must be >= 6.01mm (got ${dist.toFixed(3)}mm)`);
  const evalRes = evaluateSheetPlacements(sh, S);
  assert.equal(evalRes.collidingIndices.size, 0, "evaluateSheetPlacements accepts rect inside L-shape void");
  assert.equal(evalRes.outOfBoundsIndices.size, 0, "no out of bounds parts");
  console.log(`PASS 1b: Rect tucked inside L-shape void on 1\xD7(900\xD7900) sheet, exact edge gap = ${dist.toFixed(2)}mm`);
}
{
  const a = [[0, 0], [500, 0], [0, 500]];
  const tooClose = [[502, 502], [2, 502], [502, 2]];
  const dClose = polygonsMinDistance(a, tooClose);
  assert.ok(dClose < 6.01, "closer than clearance detected");
  assert.equal(polygonsClear(a, tooClose, 6.01), false, "polygonsClear rejects gap smaller than clearance");
  console.log(`PASS 1c: Too-close triangles correctly rejected (gap = ${dClose.toFixed(2)}mm < 6.01mm)`);
}
{
  const S = baseSettings({ sheetW: 2440, sheetH: 1220, sheetMargin: 10, partClearance: 6.01, bitDiameter: 6 });
  const bigPanels = makePart({ name: "Big Panel", w: 1050, h: 520, qty: 4 });
  const groups = nestParts([bigPanels], S);
  const g = groups[0];
  assert.equal(g.sheets.length, 1, "4 panels fit on 1 sheet");
  const sh = g.sheets[0];
  assert.equal(isFullSheetForCentering(sh, 0, 1, S), true, "sheet with ~73% util is classified as full");
  const rb = realSheetBounds(sh);
  const leftGap = S.sheetMargin + rb.minX;
  const rightGap = sh.sheetW - (S.sheetMargin + rb.maxX);
  const bottomGap = S.sheetMargin + rb.minY;
  const topGap = sh.sheetH - (S.sheetMargin + rb.maxY);
  assert.ok(Math.abs(leftGap - rightGap) <= 0.1, `full sheet X gaps must be equal (L=${leftGap.toFixed(2)}, R=${rightGap.toFixed(2)})`);
  assert.ok(Math.abs(bottomGap - topGap) <= 0.1, `full sheet Y gaps must be equal (B=${bottomGap.toFixed(2)}, T=${topGap.toFixed(2)})`);
  assert.ok(leftGap >= 10 - 0.05 && bottomGap >= 10 - 0.05, "margins remain safe");
  console.log(`PASS 2a: Full sheet centered (L=${leftGap.toFixed(2)} R=${rightGap.toFixed(2)} | B=${bottomGap.toFixed(2)} T=${topGap.toFixed(2)})`);
}
{
  const S = baseSettings({ sheetW: 2440, sheetH: 1220, sheetMargin: 10, partClearance: 6.01, bitDiameter: 6 });
  const smallPanel = makePart({ name: "Small Panel", w: 400, h: 300, qty: 1 });
  const groups = nestParts([smallPanel], S);
  const sh = groups[0].sheets[0];
  assert.equal(isFullSheetForCentering(sh, 0, 1, S), false, "sparse sheet is classified as partial");
  const rb = realSheetBounds(sh);
  const leftGap = S.sheetMargin + rb.minX;
  const bottomGap = S.sheetMargin + rb.minY;
  assert.ok(Math.abs(leftGap - 10) <= 0.1, `partial sheet stays left-anchored at 10mm (got ${leftGap.toFixed(2)})`);
  assert.ok(Math.abs(bottomGap - 10) <= 0.1, `partial sheet stays bottom-anchored at 10mm (got ${bottomGap.toFixed(2)})`);
  console.log(`PASS 2b: Partial sheet stays bottom-left (L=${leftGap.toFixed(2)} B=${bottomGap.toFixed(2)})`);
}
{
  const S = baseSettings({ sheetW: 2440, sheetH: 1220, sheetMargin: 10, partClearance: 6.01, bitDiameter: 6 });
  const parts = [
    makePart({ name: "Large", w: 1050, h: 520, qty: 4 }),
    makePart({ name: "ExtraLarge", w: 1100, h: 900, qty: 1 })
  ];
  const groups = nestParts(parts, S);
  const g = groups[0];
  assert.equal(g.sheets.length, 2, "4 large + 1 extra large uses 2 sheets");
  const s0 = g.sheets[0];
  const s1 = g.sheets[1];
  const rb0 = realSheetBounds(s0);
  const l0 = S.sheetMargin + rb0.minX;
  const r0 = s0.sheetW - (S.sheetMargin + rb0.maxX);
  const b0 = S.sheetMargin + rb0.minY;
  const t0 = s0.sheetH - (S.sheetMargin + rb0.maxY);
  assert.ok(Math.abs(l0 - r0) <= 0.1 && Math.abs(b0 - t0) <= 0.1, `sheet 0 centered (L=${l0},R=${r0},B=${b0},T=${t0})`);
  const rb1 = realSheetBounds(s1);
  const l1 = S.sheetMargin + rb1.minX;
  const b1 = S.sheetMargin + rb1.minY;
  assert.ok(Math.abs(l1 - 10) <= 0.1 && Math.abs(b1 - 10) <= 0.1, `trailing partial sheet 1 bottom-left (L=${l1},B=${b1})`);
  alignSheetsAfterNest(g.sheets, S);
  assert.equal(g.sheets.length, 2);
  console.log("PASS 2c: Multi-sheet full centered + trailing partial bottom-left");
}
{
  const pts = [[900, 900], [50, 40], [600, 500], [60, 120]];
  const { ordered } = orderItemsNearestNeighbor(pts, [0, 0], (p) => p);
  assert.deepEqual(ordered, [[50, 40], [60, 120], [600, 500], [900, 900]], "greedy nearest neighbor visits closest hole first");
  console.log("PASS 3a: orderItemsNearestNeighbor exact order verified");
}
{
  const S = baseSettings();
  const syntecBase = S.machineProfiles.find((p) => p.id === SYNTEC_E60_VERIFIED_MACHINE_ID) ?? S.machineProfiles.find((p) => p.controller === "syntec-atc");
  const syntecProfile = {
    ...syntecBase,
    rapidRate: 6e3,
    homeX: 0,
    homeY: 0,
    tools: syntecBase.tools.map((t) => t.enabled ? { ...t, maxStepDown: 20 } : t)
  };
  const holePart = (name, partNumber, x, y) => ({
    part: makePart({
      name,
      w: 200,
      h: 200,
      partNumber,
      thickness: 18,
      holes: [{ x, y, dia: 5, depth: 12, kind: "shelf" }]
    }),
    x: 0,
    y: 0,
    w: 200,
    h: 200,
    rotated: false
  });
  const pFar = { ...holePart("Far", 1, 100, 100), x: 1800, y: 800 };
  const pMid = { ...holePart("Mid", 10, 100, 100), x: 700, y: 400 };
  const pNear = { ...holePart("Near", 20, 100, 100), x: 50, y: 50 };
  const testSheet = {
    index: 0,
    sheetW: 2440,
    sheetH: 1220,
    thickness: 18,
    placed: [pFar, pMid, pNear],
    offcuts: [],
    usedArea: 12e4,
    util: 0.04
  };
  const prog = generateCncSheetProgram(
    testSheet,
    syntecProfile,
    { stockWidth: 2440, stockHeight: 1220, stockThickness: 18, safeZ: 50, origin: "bottom-left", clamps: [] },
    {
      grooveDepth: 6,
      tabCount: 0,
      tabWidth: 8,
      tabThickness: 2,
      sheetMargin: 10,
      partOrder: cncSheetPartOrder(testSheet),
      optimizeRapids: true,
      machineHomeX: 0,
      machineHomeY: 0,
      machineParkZ: 80
    }
  );
  assert.deepEqual(prog.issues, [], "syntec program valid");
  const lines = prog.program.split("\n");
  const collapseConsecutive = (arr) => arr.filter((v, i) => i === 0 || v !== arr[i - 1]);
  const holeSeq = collapseConsecutive(lines.flatMap((l) => {
    const m = l.match(/^\(hole: (part-\d+-hole-\d+)/);
    return m ? [m[1]] : [];
  }));
  assert.deepEqual(holeSeq, ["part-3-hole-0", "part-2-hole-0", "part-1-hole-0"], "Syntec ATC drills nearest hole first globally across sheet (rings kept atomic)");
  const profSeq = lines.flatMap((l, idx) => {
    if (!l.startsWith("(profile: part-")) return [];
    const num = lines[idx + 1]?.match(/^\(PIECE NUMBER: (\d+)\)$/)?.[1];
    return num ? [Number(num)] : [];
  });
  assert.deepEqual(profSeq, [1, 10, 20], "Syntec ATC still preserves printed piece-number order for outer profile cuts");
  const grblProfile = S.machineProfiles.find((p) => p.controller === "grbl") ?? { ...syntecProfile, controller: "grbl" };
  const grblProg = generateCncSheetProgram(
    testSheet,
    { ...grblProfile, rapidRate: 6e3 },
    { stockWidth: 2440, stockHeight: 1220, stockThickness: 18, safeZ: 25, origin: "bottom-left", clamps: [] },
    { grooveDepth: 6, tabCount: 0, tabWidth: 8, tabThickness: 2, sheetMargin: 10, optimizeRapids: false }
  );
  const grblHoleSeq = collapseConsecutive(grblProg.program.split("\n").flatMap((l) => {
    const m = l.match(/^\(hole: (part-\d+-hole-\d+)/);
    return m ? [m[1]] : [];
  }));
  assert.deepEqual(grblHoleSeq, ["part-3-hole-0", "part-2-hole-0", "part-1-hole-0"], "Standard G-code drills nearest hole first even when optimizeRapids=false");
  console.log("PASS 3b: Syntec ATC & standard G-code drill nearest-first while preserving Syntec profile piece numbers");
}
{
  const S = baseSettings();
  const makeHolePart = (name, hx, hy) => ({
    part: makePart({
      name,
      w: 300,
      h: 300,
      holes: [{ x: hx, y: hy, dia: 5, depth: 12, kind: "shelf" }]
    }),
    x: 0,
    y: 0,
    w: 300,
    h: 300,
    rotated: false
  });
  const sheet = {
    index: 0,
    sheetW: 2440,
    sheetH: 1220,
    thickness: 18,
    placed: [
      { ...makeHolePart("Far", 100, 100), x: 1800, y: 900 },
      { ...makeHolePart("Near", 50, 50), x: 20, y: 20 },
      { ...makeHolePart("Mid", 100, 100), x: 500, y: 200 }
    ],
    offcuts: [],
    usedArea: 27e4,
    util: 0.09
  };
  const ir = buildSheetMachiningIR(sheet, S, "front");
  const bores = ir.instructions.filter((i) => i.op === "drill_bore");
  assert.equal(bores.length, 3);
  assert.deepEqual(
    bores.map((b) => [b.x, b.y]),
    [[70, 70], [600, 300], [1900, 1e3]],
    "buildSheetMachiningIR orders drill bores globally by nearest neighbor from origin"
  );
  console.log("PASS 3c: Unified post-processor IR orders drill bores nearest-first");
}
{
  const S = baseSettings();
  const profile = S.machineProfiles[0];
  const camPart = makePart({
    w: 1e3,
    h: 800,
    holes: [
      { x: 900, y: 700, dia: 5, depth: 12, kind: "shelf" },
      // hole-0 (FAR)
      { x: 400, y: 300, dia: 5, depth: 12, kind: "shelf" },
      // hole-1 (MID)
      { x: 50, y: 50, dia: 5, depth: 12, kind: "shelf" }
      // hole-2 (NEAR)
    ]
  });
  const ops = recognizePartOperations(camPart, profile, S);
  const res = generatePointToPointProgram(
    camPart,
    ops,
    { ...profile, homeX: 0, homeY: 0, rapidRate: 6e3 },
    { safeZ: 50, origin: "bottom-left" },
    { materialZZero: "bottom", machineHomeX: 0, machineHomeY: 0 }
  );
  const drillOps = [];
  for (const m of res.moves ?? []) {
    if (m.operationKind === "hole" && m.kind === "plunge") {
      if (!drillOps.length || drillOps[drillOps.length - 1].id !== m.operationId) {
        drillOps.push({ id: m.operationId, pt: [Math.round(m.to[0]), Math.round(m.to[1])] });
      }
    }
  }
  assert.equal(drillOps.length, 3);
  assert.deepEqual(
    drillOps.map((d) => d.pt),
    [[50, 50], [400, 300], [900, 700]],
    "CAM engine drills nearest hole first (not alphabetical op ID)"
  );
  console.log("PASS 3d: CAM engine orders drill holes nearest-first");
}
console.log("\nALL POLYGON NESTING, CENTERING & NEAREST-HOLE TESTS PASSED!");
