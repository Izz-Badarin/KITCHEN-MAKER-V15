// tests/dividerRailGapDialect.regression.test.ts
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
var IZZAT_T5_DRILL_TOOL_NUMBER = 5;
var QARNAWI_MACHINE_PROFILE_ID = "syntec-qarnawi-20";
function createIzzatEmptyT5Slot() {
  return {
    toolNumber: IZZAT_T5_DRILL_TOOL_NUMBER,
    toolId: "TL-05-EMPTY",
    name: "Empty (Spare)",
    kind: "router",
    toolShape: "unknown",
    holderInfo: "Removed \u2014 holes \u2264 6 mm use T4 (\xD84 mm)",
    enabled: false,
    diameter: 0,
    maxStepDown: 0,
    stepOverPercent: 30,
    spindleSpeed: 0,
    feedRate: 0,
    plungeRate: 0
  };
}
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
  const tools = buildFullCabinet12ToolRack().map(
    (t) => t.toolNumber === IZZAT_T5_DRILL_TOOL_NUMBER ? createIzzatEmptyT5Slot() : t
  );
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
    machineNotes: "\u0639\u0632\u0627\u062A \u0627\u0628\u0648 \u0631\u064A\u0627\u0634 shared Syntec controller \xB7 1220\xD73050 mm bed \xB7 12-Tool ATC \xB7 Locked Bottom Z0 (Z0.0000 final cut) \xB7 Safe Z70 / Park Z120 / Home X0 Y3050 \xB7 T4 (4.000 mm) handles all holes \u2264 6 mm (incl. \xD84.9 mm shelf/slide & \xD86 mm drawer connectors) \xB7 T5 empty/disabled.",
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
function resolveCutBitFromGap(partClearance) {
  if (typeof partClearance !== "number" || !Number.isFinite(partClearance)) return null;
  if (Math.abs(partClearance - 4.01) <= 0.05) return 4;
  if (Math.abs(partClearance - 6.01) <= 0.05) return 6;
  if (partClearance >= 4 && partClearance < 5.96) return 4;
  if (partClearance >= 5.96 && partClearance < 7.5) return 6;
  return null;
}
function resolveJobTooling(profile, partClearance, mode = "auto-from-gap", overrides, opts) {
  const warnings = [];
  const incompatibleTools = [];
  const profileLabel = profile?.name ? `"${profile.name}"` : "the active machine profile";
  const t4 = findEnabled4mmFlatRouter(profile);
  const t6 = findEnabled6mmFlatRouter(profile);
  const t35 = findEnabled35mmHingeBoringTool(profile);
  const activeCut = profile?.tools.find(
    (t) => t.enabled && t.toolNumber === profile.activeCutToolNumber && isFlatRouterSlot(t)
  );
  const inferredDiameterMm = resolveCutBitFromGap(partClearance);
  let requiredBitMm = null;
  let missingRequiredTool = false;
  let missingToolReason;
  let cutTool;
  if (overrides?.cutToolNumber != null) {
    const rawSlot = profile?.tools.find((t) => t.toolNumber === overrides.cutToolNumber);
    const enabledSlot = findEnabledToolByNumber(profile, overrides.cutToolNumber, false);
    if (!enabledSlot) {
      missingRequiredTool = true;
      requiredBitMm = rawSlot?.diameter ?? null;
      missingToolReason = rawSlot ? `Custom tool T${rawSlot.toolNumber} (${rawSlot.name}) is disabled or not a flat router in ${profileLabel}. Enable it in the Tool Library or pick another tool.` : `Custom tool T${overrides.cutToolNumber} was not found in ${profileLabel}. Open the Tool Library to configure it.`;
      warnings.push(missingToolReason);
      cutTool = void 0;
    } else {
      requiredBitMm = enabledSlot.diameter;
      cutTool = enabledSlot;
    }
  } else if (mode === "force-4mm") {
    requiredBitMm = 4;
    if (!t4) {
      missingRequiredTool = true;
      missingToolReason = `Required \xD84mm flat router is missing or disabled in ${profileLabel}. No cutter was substituted.`;
      warnings.push(missingToolReason);
      cutTool = void 0;
    } else {
      cutTool = t4;
    }
  } else if (mode === "force-6mm") {
    requiredBitMm = 6;
    if (!t6) {
      missingRequiredTool = true;
      missingToolReason = `Required \xD86mm flat router (e.g. T6) is missing or disabled in ${profileLabel}. No cutter was substituted.`;
      warnings.push(missingToolReason);
      cutTool = void 0;
    } else {
      cutTool = t6;
    }
  } else if (mode === "auto-from-gap") {
    if (inferredDiameterMm === 4) {
      requiredBitMm = 4;
      if (!t4) {
        missingRequiredTool = true;
        missingToolReason = `Sheet requires \xD84mm flat router (gap ${partClearance.toFixed(2)} mm), but none is enabled in ${profileLabel}. No cutter was substituted.`;
        warnings.push(missingToolReason);
        cutTool = void 0;
      } else {
        cutTool = t4;
      }
    } else if (inferredDiameterMm === 6) {
      requiredBitMm = 6;
      if (!t6) {
        missingRequiredTool = true;
        missingToolReason = `Sheet requires \xD86mm flat router (gap ${partClearance.toFixed(2)} mm), but no enabled \xD86mm router (e.g. T6) exists in ${profileLabel}. No cutter was substituted.`;
        warnings.push(missingToolReason);
        cutTool = void 0;
      } else {
        cutTool = t6;
      }
    } else {
      cutTool = activeCut ?? t4 ?? t6;
      requiredBitMm = cutTool?.diameter ?? null;
    }
  } else {
    cutTool = activeCut ?? t4 ?? t6;
    requiredBitMm = cutTool?.diameter ?? null;
  }
  if (cutTool) {
    if (typeof opts?.stockThicknessMm === "number" && opts.stockThicknessMm > 0 && typeof cutTool.cuttingLength === "number" && cutTool.cuttingLength > 0 && cutTool.cuttingLength + 1e-3 < opts.stockThicknessMm) {
      incompatibleTools.push(
        `T${cutTool.toolNumber} (${cutTool.name}) flute length ${cutTool.cuttingLength} mm is shorter than ${opts.stockThicknessMm} mm stock thickness.`
      );
    }
    if (opts?.material && Array.isArray(cutTool.compatibleMaterials) && cutTool.compatibleMaterials.length > 0 && !cutTool.compatibleMaterials.includes(opts.material)) {
      incompatibleTools.push(
        `T${cutTool.toolNumber} (${cutTool.name}) is not marked compatible with ${opts.material}.`
      );
    }
  }
  const holeTool = findEnabledToolByNumber(profile, overrides?.holeToolNumber, true) ?? t4 ?? cutTool;
  const drawerGrooveTool = findEnabledToolByNumber(profile, overrides?.drawerGrooveToolNumber, false) ?? t4 ?? cutTool;
  const linearGrooveTool = findEnabledToolByNumber(profile, overrides?.linearGrooveToolNumber, false) ?? t6 ?? cutTool ?? t4;
  const gapTooSmall = Boolean(cutTool && Number.isFinite(partClearance) && partClearance + 1e-4 < cutTool.diameter);
  if (gapTooSmall && cutTool) {
    warnings.push(
      `Nesting gap (${partClearance.toFixed(2)} mm) is smaller than ${cutTool.name} (\xD8${cutTool.diameter} mm). Set gap to ${(cutTool.diameter + 0.01).toFixed(2)} mm or switch cut bit.`
    );
  }
  const used = new Set(
    [holeTool?.toolNumber, drawerGrooveTool?.toolNumber, linearGrooveTool?.toolNumber, cutTool?.toolNumber].filter((n) => typeof n === "number" && n > 0)
  );
  return {
    mode,
    gapMm: partClearance,
    inferredDiameterMm,
    requiredBitMm,
    holeTool,
    hingeTool: t35,
    drawerGrooveTool,
    linearGrooveTool,
    cutTool,
    missingRequiredTool,
    missingToolReason,
    incompatibleTools,
    gapTooSmall,
    estimatedAtcChanges: Math.max(0, used.size - 1),
    warnings: [...warnings, ...incompatibleTools]
  };
}

// src/lib/artcamTdb.ts
var ARTCAM_TDB_TOOL_LIBRARY_ID = "artcam-2018-tdb-v1";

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
  railHoleTopOffset1: 70,
  railHoleTopOffset2: 102,
  railHoleDepth: 1,
  kickHeight: 115,
  shelfHoleCenter: 39,
  shelfHoleSpacing: 32,
  shelfHolesPerSide: 3,
  shelfFrontSetback: 5,
  shelfIncrease: 0.5,
  slotWidth: 18,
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
  railHoleTopOffset1: 70,
  railHoleTopOffset2: 102,
  railHoleDepth: 1,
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
function cleanRule(raw, fb = NO_FITTING) {
  const validTypes = ["none", "minifix", "dowel", "confirmat", "cabineo"];
  const validRules = ["auto", "2", "3", "pitch32"];
  return {
    type: validTypes.includes(raw?.type) ? raw.type : fb.type,
    edgeInsetMm: Number.isFinite(raw?.edgeInsetMm) && (raw.edgeInsetMm ?? 0) >= 12 ? Math.min(120, raw.edgeInsetMm) : fb.edgeInsetMm,
    countRule: validRules.includes(raw?.countRule) ? raw.countRule : fb.countRule,
    ...Number.isFinite(raw?.pitchMm) && (raw.pitchMm ?? 0) >= 32 ? { pitchMm: Math.round(raw.pitchMm) } : {}
  };
}
function migrateManufacturingMethods(raw) {
  const builtins = defaultManufacturingMethods();
  const list = Array.isArray(raw) && raw.length ? raw : builtins;
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  const std = builtins[0];
  for (const item of list) {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !item.id.trim() || seen.has(item.id)) continue;
    seen.add(item.id);
    const matchingBuiltin = builtins.find((b) => b.id === item.id) ?? std;
    const thk = item.edgeThicknessMm === 0.4 || item.edgeThicknessMm === 1 || item.edgeThicknessMm === 2 ? item.edgeThicknessMm : matchingBuiltin.edgeThicknessMm;
    out.push({
      id: item.id,
      name: String(item.name ?? matchingBuiltin.name).trim() || matchingBuiltin.name,
      description: item.description ? String(item.description) : matchingBuiltin.description,
      builtin: item.builtin ?? matchingBuiltin.builtin,
      structure: {
        topPriority: item.structure?.topPriority === "overpass" ? "overpass" : "underpass",
        bottomPriority: item.structure?.bottomPriority === "overpass" ? "overpass" : "underpass",
        backMode: item.structure?.backMode === "grooved" || item.structure?.backMode === "rabbeted" || item.structure?.backMode === "inset" ? item.structure.backMode : "applied",
        carcassDepthMode: item.id === IZZAT_METHOD_ID || item.id === QARNAWI_METHOD_ID || item.id === DEFAULT_METHOD_ID || item.id === WORKSHOP_METHOD_ID ? "deduct-front-and-back" : item.structure?.carcassDepthMode === "deduct-back-only" ? "deduct-back-only" : item.structure?.carcassDepthMode === "deduct-front-and-back" ? "deduct-front-and-back" : matchingBuiltin.structure.carcassDepthMode ?? "deduct-front-and-back",
        backGrooveDepthMm: Number.isFinite(item.structure?.backGrooveDepthMm) ? Math.max(4, Math.min(14, Number(item.structure.backGrooveDepthMm))) : matchingBuiltin.structure.backGrooveDepthMm,
        backRearClearanceMm: Number.isFinite(item.structure?.backRearClearanceMm) ? Math.max(0, Math.min(40, Number(item.structure.backRearClearanceMm))) : matchingBuiltin.structure.backRearClearanceMm,
        plinthMode: item.structure?.plinthMode === "integrated-sides" || item.structure?.plinthMode === "legs" ? item.structure.plinthMode : "separate-box",
        dividerOppositeSideL: item.structure?.dividerOppositeSideL ?? true,
        dividerCenterY: item.structure?.dividerCenterY ?? true,
        shortDividerThresholdMm: Number.isFinite(item.structure?.shortDividerThresholdMm) ? Math.max(80, Math.min(1e3, Number(item.structure.shortDividerThresholdMm))) : 330
      },
      edgeRules: item.edgeRules === "visibleSidesAndFront" || item.edgeRules === "allSides" ? item.edgeRules : "carcassFrontOnly",
      edgeThicknessMm: thk,
      defaultDrawerProfileId: typeof item.defaultDrawerProfileId === "string" && item.defaultDrawerProfileId.trim() ? item.defaultDrawerProfileId.trim() : matchingBuiltin.defaultDrawerProfileId ?? UNIVERSAL_DRAWER_PROFILE_ID,
      fittings: {
        topSide: cleanRule(item.fittings?.topSide, matchingBuiltin.fittings.topSide),
        bottomSide: cleanRule(item.fittings?.bottomSide, matchingBuiltin.fittings.bottomSide),
        divisionJoin: cleanRule(item.fittings?.divisionJoin, matchingBuiltin.fittings.divisionJoin),
        fixedShelfJoin: cleanRule(item.fittings?.fixedShelfJoin, matchingBuiltin.fittings.fixedShelfJoin),
        backJoin: cleanRule(item.fittings?.backJoin, matchingBuiltin.fittings.backJoin)
      },
      ...(() => {
        const rawWs = item.workshopSettings ? { ...item.workshopSettings } : matchingBuiltin.workshopSettings ? { ...matchingBuiltin.workshopSettings } : void 0;
        if (!rawWs) return {};
        if (item.id === QARNAWI_METHOD_ID) {
          const isLegacyWorkshopWs = rawWs.shelfHoleCenter === 39 && rawWs.shelfHolesPerSide === 3 && rawWs.shelfFrontSetback === 5 && rawWs.shelfGapMin == null;
          return {
            workshopSettings: isLegacyWorkshopWs ? { ...rawWs, ...QARNAWI_WORKSHOP_SNAPSHOT } : {
              ...QARNAWI_WORKSHOP_SNAPSHOT,
              ...rawWs,
              holeDiameter: rawWs.holeDiameter ?? 4.9,
              slideHoleDiameter: rawWs.slideHoleDiameter ?? 4.9,
              railHoleDiameter: rawWs.railHoleDiameter == null || Math.abs(rawWs.railHoleDiameter - 4.02) < 5e-3 ? 4 : rawWs.railHoleDiameter,
              railHoleTopOffset1: rawWs.railHoleTopOffset1 ?? 70,
              railHoleTopOffset2: rawWs.railHoleTopOffset2 ?? 102,
              railHoleDepth: rawWs.railHoleDepth ?? 1,
              kickHeight: rawWs.kickHeight ?? 115,
              slotWidth: rawWs.slotWidth == null || rawWs.slotWidth === 18.5 ? 18 : rawWs.slotWidth,
              slotFromFront: rawWs.slotFromFront ?? 80,
              kickInNesting: true
            }
          };
        }
        if (item.id === IZZAT_METHOD_ID || item.id === WORKSHOP_METHOD_ID) {
          return {
            workshopSettings: {
              ...WORKSHOP_165_SNAPSHOT,
              ...rawWs,
              holeDiameter: rawWs.holeDiameter ?? 4.9,
              slideHoleDiameter: rawWs.slideHoleDiameter ?? 4.9,
              railHoleDiameter: rawWs.railHoleDiameter == null || Math.abs(rawWs.railHoleDiameter - 4.02) < 5e-3 ? 4 : rawWs.railHoleDiameter,
              railHoleTopOffset1: rawWs.railHoleTopOffset1 ?? 70,
              railHoleTopOffset2: rawWs.railHoleTopOffset2 ?? 102,
              railHoleDepth: rawWs.railHoleDepth ?? 1,
              kickHeight: rawWs.kickHeight ?? 115,
              slotWidth: rawWs.slotWidth == null || rawWs.slotWidth === 18.5 ? 18 : rawWs.slotWidth,
              slotFromFront: rawWs.slotFromFront ?? 80,
              kickInNesting: true
            }
          };
        }
        return { workshopSettings: rawWs };
      })()
    });
  }
  if (!out.some((m) => m.id === DEFAULT_METHOD_ID)) out.unshift(std);
  const wsPreset = builtins.find((b) => b.id === WORKSHOP_METHOD_ID);
  if (wsPreset && !out.some((m) => m.id === WORKSHOP_METHOD_ID)) out.splice(1, 0, wsPreset);
  const izzatPreset = builtins.find((b) => b.id === IZZAT_METHOD_ID);
  if (izzatPreset && !out.some((m) => m.id === IZZAT_METHOD_ID)) out.splice(Math.min(2, out.length), 0, izzatPreset);
  const qarnawiPreset = builtins.find((b) => b.id === QARNAWI_METHOD_ID);
  if (qarnawiPreset && !out.some((m) => m.id === QARNAWI_METHOD_ID)) out.splice(Math.min(3, out.length), 0, qarnawiPreset);
  return out;
}
var STANDARD_SHELF_BASELINE = {
  shelfGapMin: 300,
  shelfGapMax: 350,
  shelfGapTarget: 325,
  shelfFrontSetback: 5,
  shelfHoleCenter: 39,
  shelfHoleSpacing: 32,
  shelfHolesPerSide: 3,
  shelfIncrease: 0.5
};
function resolveCabinetShelfSettings(cab, S) {
  const list = S.manufacturingMethods?.length ? S.manufacturingMethods : defaultManufacturingMethods();
  const method = (cab?.methodId ? list.find((m) => m.id === cab.methodId) : void 0) ?? list.find((m) => m.id === S.activeMethodId);
  if (!method) return S;
  const isExplicitCabMethod = Boolean(cab?.methodId && cab.methodId !== S.activeMethodId);
  const isQarnawi = method.id === QARNAWI_METHOD_ID;
  const ws = isQarnawi ? { ...QARNAWI_WORKSHOP_SNAPSHOT, ...method.workshopSettings ?? {} } : method.workshopSettings;
  if (!ws && !isExplicitCabMethod) return S;
  const effectiveWs = ws ?? (isExplicitCabMethod && S.activeMethodId === QARNAWI_METHOD_ID ? STANDARD_SHELF_BASELINE : void 0);
  if (!effectiveWs || !isExplicitCabMethod && !isQarnawi) return S;
  return {
    ...S,
    shelfGapMin: effectiveWs.shelfGapMin ?? S.shelfGapMin,
    shelfGapMax: effectiveWs.shelfGapMax ?? S.shelfGapMax,
    shelfGapTarget: effectiveWs.shelfGapTarget ?? S.shelfGapTarget,
    shelfFrontSetback: effectiveWs.shelfFrontSetback ?? S.shelfFrontSetback,
    shelfHoleCenter: effectiveWs.shelfHoleCenter ?? S.shelfHoleCenter,
    shelfHoleSpacing: effectiveWs.shelfHoleSpacing ?? S.shelfHoleSpacing,
    shelfHolesPerSide: effectiveWs.shelfHolesPerSide ?? S.shelfHolesPerSide,
    shelfIncrease: effectiveWs.shelfIncrease ?? S.shelfIncrease
  };
}
function resolveCabinetMethod(cab, S) {
  const list = S.manufacturingMethods?.length ? S.manufacturingMethods : defaultManufacturingMethods();
  const base = list.find((m) => m.id === cab.methodId) ?? list.find((m) => m.id === S.activeMethodId) ?? list[0];
  const ov = cab.panelOverrides;
  const topPriority = ov?.["top"]?.priority ?? cab.structureOverride?.topPriority ?? base.structure.topPriority;
  const bottomPriority = ov?.["bottom"]?.priority ?? cab.structureOverride?.bottomPriority ?? base.structure.bottomPriority;
  return {
    ...base,
    structure: {
      ...base.structure,
      ...cab.structureOverride ?? {},
      topPriority,
      bottomPriority
    }
  };
}
function methodUsesCustomGeometry(method) {
  const s = method.structure;
  return s.topPriority !== "underpass" || s.bottomPriority !== "underpass" || s.backMode !== "applied" || s.carcassDepthMode === "deduct-back-only" || s.plinthMode !== "separate-box";
}
function solveCarcassJoints(cab, S, method, boxH, _frontThkVal, backThkVal) {
  const T = S.bodyThk;
  const W = cab.width;
  const insideW = Math.max(40, W - 2 * T);
  const topOver = method.structure.topPriority === "overpass";
  const bottomOver = method.structure.bottomPriority === "overpass";
  const backMode = method.structure.backMode;
  const plinthMode = method.structure.plinthMode;
  const depthMm = Math.max(40, cab.depth);
  const sideH = Math.max(40, boxH - (topOver ? T : 0) - (bottomOver ? T : 0));
  const sideYOffset = bottomOver ? T : 0;
  const topW = topOver ? W : insideW;
  const bottomW = bottomOver ? W : insideW;
  const grooveDepthMm = Math.max(4, Math.min(T - 4, method.structure.backGrooveDepthMm));
  const grooveWidthMm = Math.max(4, backThkVal + 0.5);
  const innerClearH = Math.max(40, boxH - 2 * T);
  let backW = Math.max(W - 2, boxH - 2);
  let backH = Math.min(W - 2, boxH - 2);
  let backInsetFromRear = 0;
  if (backMode === "grooved") {
    const rawW = insideW + 2 * grooveDepthMm - 1;
    const rawH = innerClearH + 2 * grooveDepthMm - 1;
    backW = Math.max(rawW, rawH);
    backH = Math.min(rawW, rawH);
    backInsetFromRear = Math.min(method.structure.backRearClearanceMm, Math.max(0, depthMm - grooveWidthMm - 8));
  } else if (backMode === "rabbeted") {
    const rawW = insideW + 2 * grooveDepthMm - 1;
    const rawH = innerClearH + 2 * grooveDepthMm - 1;
    backW = Math.max(rawW, rawH);
    backH = Math.min(rawW, rawH);
    backInsetFromRear = 0;
  } else if (backMode === "inset") {
    const rawW = Math.max(20, insideW - 1);
    const rawH = Math.max(20, innerClearH - 1);
    backW = Math.max(rawW, rawH);
    backH = Math.min(rawW, rawH);
    backInsetFromRear = Math.min(method.structure.backRearClearanceMm, Math.max(0, depthMm - backThkVal - 8));
  }
  return {
    topOver,
    bottomOver,
    sideH,
    sideYOffset,
    topW,
    bottomW,
    insideW,
    depthMm,
    backMode,
    plinthMode,
    backW,
    backH,
    backInsetFromRear,
    grooveDepthMm,
    grooveWidthMm
  };
}
function methodDefaultBand(role, method, legacyBand) {
  if (method.edgeRules === "allSides") {
    return { top: true, bottom: true, left: true, right: true };
  }
  if (method.edgeRules === "visibleSidesAndFront") {
    if (role === "side-L" || role === "side-R") return { top: true, bottom: true, left: true, right: true };
    if (role === "top" || role === "bottom") return { top: true, bottom: false, left: true, right: true };
  }
  return { ...legacyBand };
}
function applyPanelOverrideToPart(part, cab, method, axis = "none") {
  const key = part.panelKey;
  const ov = key ? cab.panelOverrides?.[key] : void 0;
  let next = {
    ...part,
    edgeThicknessMm: ov?.edgeThicknessMm ?? part.edgeThicknessMm ?? method.edgeThicknessMm
  };
  if (!ov) return next;
  if (ov.band) next = { ...next, band: { ...ov.band } };
  if (ov.matId !== void 0 && next.material === "plywood") {
    next = { ...next, matId: ov.matId ?? void 0 };
  }
  if (ov.grainLock !== void 0 && ov.grainLock !== null) {
    next = { ...next, grain: ov.grainLock };
  }
  const frontIn = Number.isFinite(ov.frontInsetMm) ? Math.max(0, Math.min(200, ov.frontInsetMm)) : 0;
  const rearIn = Number.isFinite(ov.rearInsetMm) ? Math.max(0, Math.min(200, ov.rearInsetMm)) : 0;
  if ((frontIn > 0 || rearIn > 0) && axis !== "none") {
    if (axis === "depth-w") next = { ...next, w: Math.max(40, Math.round((next.w - frontIn - rearIn) * 10) / 10) };
    else if (axis === "depth-h") next = { ...next, h: Math.max(40, Math.round((next.h - frontIn - rearIn) * 10) / 10) };
  }
  const tags = [];
  if (ov.band) tags.push("custom banding");
  if (frontIn > 0) tags.push(`front -${frontIn}mm`);
  if (rearIn > 0) tags.push(`rear -${rearIn}mm`);
  if (tags.length) next = { ...next, note: next.note ? `${next.note} \xB7 ${tags.join(" \xB7 ")}` : tags.join(" \xB7 ") };
  return next;
}
function fittingPositions(spanMm, rule) {
  if (rule.type === "none" || spanMm < 90) return [];
  const inset = Math.max(24, Math.min(rule.edgeInsetMm || 37, spanMm / 3));
  if (rule.countRule === "2") return [inset, spanMm - inset];
  if (rule.countRule === "3") return [inset, spanMm / 2, spanMm - inset];
  if (rule.countRule === "pitch32") {
    const pitch = Math.max(32, rule.pitchMm ?? 128);
    const out = [];
    for (let x = inset; x <= spanMm - inset + 0.5; x += pitch) out.push(Math.round(x * 10) / 10);
    if (out.length < 2) return [inset, spanMm - inset];
    return out;
  }
  return spanMm >= 450 ? [inset, spanMm / 2, spanMm - inset] : [inset, spanMm - inset];
}
function pushSafeFittingHole(part, x, y, dia, depth) {
  const rad = dia / 2;
  if (x - rad < 2 || x + rad > part.w - 2 || y - rad < 2 || y + rad > part.h - 2) return false;
  const maxDepth = Math.max(4, Math.min(depth, part.thickness));
  for (const existing of part.holes) {
    if (Math.hypot(existing.x - x, existing.y - y) < (existing.dia + dia) / 2 + 1.5) return false;
  }
  for (const gr of part.grooves) {
    const nx = Math.max(Math.min(gr.x1, gr.x2), Math.min(x, Math.max(gr.x1, gr.x2)));
    const ny = Math.max(Math.min(gr.y1, gr.y2), Math.min(y, Math.max(gr.y1, gr.y2)));
    if (Math.hypot(x - nx, y - ny) < rad + 1) return false;
  }
  const hole = { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, dia, depth: maxDepth, kind: "fitting" };
  part.holes.push(hole);
  return true;
}
function applyJointFittings(receivingSpan, sidePart, edgeSide, joinPos, overpassingSpan, rule, bodyThk, sideInvertedX) {
  if (rule.type === "none") return;
  const positions = fittingPositions(Math.min(receivingSpan.h, sidePart.w), rule);
  if (!positions.length) return;
  const ySide = joinPos === "top" ? sidePart.h - bodyThk / 2 : bodyThk / 2;
  const xSpanJointCenter = edgeSide === "left" ? bodyThk / 2 : receivingSpan.w - bodyThk / 2;
  const xCamCenter = edgeSide === "left" ? 34 : receivingSpan.w - 34;
  for (const depthPos of positions) {
    const sx = sideInvertedX ? sidePart.w - depthPos : depthPos;
    if (rule.type === "minifix") {
      if (overpassingSpan) {
        const yCam = joinPos === "top" ? sidePart.h - 34 : 34;
        pushSafeFittingHole(sidePart, sx, yCam, 15, Math.min(13, bodyThk - 2));
        pushSafeFittingHole(receivingSpan, xSpanJointCenter, depthPos, 5, Math.min(11, bodyThk - 2));
      } else {
        pushSafeFittingHole(receivingSpan, xCamCenter, depthPos, 15, Math.min(13, bodyThk - 2));
        pushSafeFittingHole(sidePart, sx, ySide, 8, Math.min(12, bodyThk - 2));
        if (depthPos + 32 < receivingSpan.h - 28) {
          pushSafeFittingHole(receivingSpan, xSpanJointCenter, depthPos + 32, 8, Math.min(12, bodyThk - 2));
          pushSafeFittingHole(sidePart, sideInvertedX ? sidePart.w - (depthPos + 32) : depthPos + 32, ySide, 8, Math.min(12, bodyThk - 2));
        }
      }
    } else if (rule.type === "dowel") {
      pushSafeFittingHole(sidePart, sx, ySide, 8, Math.min(12, bodyThk - 2));
      pushSafeFittingHole(receivingSpan, xSpanJointCenter, depthPos, 8, Math.min(12, bodyThk - 2));
    } else if (rule.type === "confirmat") {
      if (overpassingSpan) {
        pushSafeFittingHole(receivingSpan, xSpanJointCenter, depthPos, 5, bodyThk);
      } else {
        pushSafeFittingHole(sidePart, sx, ySide, 5, bodyThk);
      }
    } else if (rule.type === "cabineo") {
      const yCab = joinPos === "top" ? sidePart.h - 14 : 14;
      if (overpassingSpan) {
        pushSafeFittingHole(sidePart, sx, yCab, 15, Math.min(12, bodyThk - 2));
      } else {
        const xCab = edgeSide === "left" ? 14 : receivingSpan.w - 14;
        pushSafeFittingHole(receivingSpan, xCab, depthPos, 15, Math.min(12, bodyThk - 2));
      }
    }
  }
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
function resolveLabelTemplate(raw) {
  const clampNum = (v, min, max, fallback) => typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
  const lang = raw?.language === "ar" || raw?.language === "both" || raw?.language === "en" ? raw.language : DEFAULT_LABEL_TEMPLATE.language;
  const rawFields = raw?.fields;
  const fields = {
    sheetNo: rawFields?.sheetNo ?? DEFAULT_LABEL_FIELDS.sheetNo,
    partNo: rawFields?.partNo ?? DEFAULT_LABEL_FIELDS.partNo,
    projectName: rawFields?.projectName ?? DEFAULT_LABEL_FIELDS.projectName,
    cabinetName: rawFields?.cabinetName ?? DEFAULT_LABEL_FIELDS.cabinetName,
    partName: rawFields?.partName ?? DEFAULT_LABEL_FIELDS.partName,
    rotation: rawFields?.rotation ?? DEFAULT_LABEL_FIELDS.rotation,
    qrCode: rawFields?.qrCode ?? DEFAULT_LABEL_FIELDS.qrCode,
    dimensions: rawFields?.dimensions ?? DEFAULT_LABEL_FIELDS.dimensions,
    cutSize: rawFields?.cutSize ?? DEFAULT_LABEL_FIELDS.cutSize,
    material: rawFields?.material ?? DEFAULT_LABEL_FIELDS.material,
    boardXY: rawFields?.boardXY ?? DEFAULT_LABEL_FIELDS.boardXY,
    grain: rawFields?.grain ?? DEFAULT_LABEL_FIELDS.grain,
    holeCount: rawFields?.holeCount ?? DEFAULT_LABEL_FIELDS.holeCount,
    frontTag: rawFields?.frontTag ?? DEFAULT_LABEL_FIELDS.frontTag,
    bandingText: rawFields?.bandingText ?? DEFAULT_LABEL_FIELDS.bandingText,
    bandingDiagram: rawFields?.bandingDiagram ?? DEFAULT_LABEL_FIELDS.bandingDiagram,
    bandingArrows: rawFields?.bandingArrows ?? DEFAULT_LABEL_FIELDS.bandingArrows,
    sheetMap: rawFields?.sheetMap ?? DEFAULT_LABEL_FIELDS.sheetMap,
    sheetMapMargins: rawFields?.sheetMapMargins ?? DEFAULT_LABEL_FIELDS.sheetMapMargins,
    sheetMapSheetNumber: rawFields?.sheetMapSheetNumber ?? DEFAULT_LABEL_FIELDS.sheetMapSheetNumber,
    customHeader: rawFields?.customHeader ?? DEFAULT_LABEL_FIELDS.customHeader,
    customName: rawFields?.customName ?? DEFAULT_LABEL_FIELDS.customName,
    customFooter: rawFields?.customFooter ?? DEFAULT_LABEL_FIELDS.customFooter
  };
  return {
    widthMm: clampNum(raw?.widthMm, 35, 240, DEFAULT_LABEL_TEMPLATE.widthMm),
    heightMm: clampNum(raw?.heightMm, 25, 200, DEFAULT_LABEL_TEMPLATE.heightMm),
    gapMm: clampNum(raw?.gapMm, 0, 15, DEFAULT_LABEL_TEMPLATE.gapMm),
    paddingMm: clampNum(raw?.paddingMm, 0.5, 12, DEFAULT_LABEL_TEMPLATE.paddingMm),
    borderRadiusMm: clampNum(raw?.borderRadiusMm, 0, 10, DEFAULT_LABEL_TEMPLATE.borderRadiusMm),
    fontScale: clampNum(raw?.fontScale, 0.5, 2, DEFAULT_LABEL_TEMPLATE.fontScale),
    qrScale: clampNum(raw?.qrScale, 0.5, 2.5, DEFAULT_LABEL_TEMPLATE.qrScale ?? 1),
    bandingScale: clampNum(raw?.bandingScale, 0.5, 2.5, DEFAULT_LABEL_TEMPLATE.bandingScale ?? 1),
    sheetMapScale: clampNum(raw?.sheetMapScale, 0.5, 3, DEFAULT_LABEL_TEMPLATE.sheetMapScale ?? 1.35),
    sideColumnPercent: clampNum(raw?.sideColumnPercent, 24, 64, DEFAULT_LABEL_TEMPLATE.sideColumnPercent ?? 40),
    showBorder: raw?.showBorder ?? DEFAULT_LABEL_TEMPLATE.showBorder,
    language: lang,
    customHeader: typeof raw?.customHeader === "string" ? raw.customHeader.slice(0, 120) : "",
    customName: typeof raw?.customName === "string" ? raw.customName.slice(0, 120) : "",
    customFooter: typeof raw?.customFooter === "string" ? raw.customFooter.slice(0, 160) : "",
    fields
  };
}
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
var uid = () => Math.random().toString(36).slice(2, 10);
var DEFAULT_PLY_ID = "ply-default";
var DEFAULT_PLY_COLOR = "#b78a58";
var UNIVERSAL_PROFILE_ID = "universal-standard";
var BLUM_PROFILE_ID = "blum-tandem";
var DOMICILE_PROFILE_ID = "domicile-standard";
var DEFAULT_DRAWER_PROFILE_ID = UNIVERSAL_PROFILE_ID;
var DEFAULT_MACHINE_PROFILE_ID = "generic-router-estimate";
function defaultMachineTools(toolDiameter = 4, maxStepDown = 3, feedRate = MIN_CNC_FEED_RATE, plungeRate = MIN_CNC_PLUNGE_RATE) {
  return Array.from({ length: 12 }, (_, index) => {
    const toolNumber = index + 1;
    if (toolNumber === 1) return { toolNumber, name: "End mill", kind: "router", enabled: true, diameter: toolDiameter, maxStepDown, stepOverPercent: 40, spindleSpeed: 0, feedRate: Math.max(MIN_CNC_FEED_RATE, feedRate), plungeRate: Math.max(MIN_CNC_PLUNGE_RATE, plungeRate) };
    if (toolNumber === 2) return { toolNumber, name: "Drill bit", kind: "drill", enabled: true, diameter: 4.9, maxStepDown: 3, stepOverPercent: 40, spindleSpeed: 0, feedRate: MIN_CNC_FEED_RATE, plungeRate: MIN_CNC_PLUNGE_RATE };
    return { toolNumber, name: "", kind: "router", enabled: false, diameter: 4, maxStepDown: 3, stepOverPercent: 40, spindleSpeed: 0, feedRate: MIN_CNC_FEED_RATE, plungeRate: MIN_CNC_PLUNGE_RATE, passDepth: 3 };
  });
}
var defaultMachineProfiles = () => [
  createSyntecAtcProfile(DEFAULT_MACHINE_PROFILE_ID)
];
var STOCK_PLY_NAME = "Default Polyboard";
var PLY_WHITE = "#f2f1ed";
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
var plyMaterialOf = (S, cab) => plyMaterialById(S, cab.matId);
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
var PREVIOUS_DEFAULT_SLIDE_HOLE_PATTERNS = {
  "25": [39, 71, 125, 217],
  "30": [39, 71, 150, 267],
  "35": [39, 71, 175, 317],
  "40": [39, 71, 200, 367],
  "45": [39, 71, 225, 417],
  "50": [39, 71, 250, 467]
};
var LEGACY_SHARED_SLIDE_HOLE_PATTERN = [39, 71, 167, 231];
function normalizeSlidePatterns(p) {
  const out = {};
  for (const k of [...AVAILABLE_DRAWER_DEPTHS.map(String), "kitchen"]) {
    const arr = p?.[k];
    out[k] = Array.isArray(arr) && arr.length ? arr.map(Number) : [...DEFAULT_SLIDE_HOLE_PATTERNS[k]];
  }
  return out;
}
function migrateSettings(raw) {
  const base = { ...DEFAULT_SETTINGS, ...raw ?? {} };
  const savedMachineProfiles = Array.isArray(raw?.machineProfiles) ? raw.machineProfiles : defaultMachineProfiles();
  const defaultAtcProfile = createSyntecAtcProfile("atc-migration-default");
  base.machineProfiles = savedMachineProfiles.filter((profile) => profile && typeof profile.id === "string").map((profile) => {
    if (profile.customConfigured === true || profile.toolLibraryId === "custom-cnc-v1") {
      const fallbackTools = defaultMachineTools();
      const slotCount = Math.max(
        12,
        profile.toolChangerSlots ?? 0,
        Array.isArray(profile.tools) ? profile.tools.length : 0
      );
      const tools2 = Array.from({ length: slotCount }, (_, index) => {
        const toolNumber = index + 1;
        const savedTool = Array.isArray(profile.tools) ? profile.tools.find((tool) => tool.toolNumber === toolNumber) : void 0;
        const fb = fallbackTools[index] ?? {
          toolNumber,
          name: "",
          kind: "router",
          enabled: false,
          diameter: 4,
          maxStepDown: 3,
          stepOverPercent: 40,
          spindleSpeed: 0,
          feedRate: MIN_CNC_FEED_RATE,
          plungeRate: MIN_CNC_PLUNGE_RATE,
          passDepth: 3
        };
        const merged = { ...fb, ...savedTool ?? {}, toolNumber };
        if (merged.toolNumber === 6 && (merged.toolId === "TL-06-BALL6" || merged.toolShape === "ball-nose" && merged.name === "T6 Ball Nose \xD86mm")) {
          return createFlat6mmT6Slot();
        }
        if (profile.id === IZZAT_MACHINE_PROFILE_ID && merged.toolNumber === 5 && (merged.toolId === "TL-05-DRILL49" || merged.toolId === "TL-05-UP5" || merged.kind === "drill" && Math.abs(merged.diameter - 4.9) <= 0.15 || merged.kind === "router" && merged.toolShape === "upcut" && merged.name === "T5 Upcut Groove \xD85mm" && Math.abs(merged.diameter - 5) <= 0.05)) {
          return createIzzatEmptyT5Slot();
        }
        return merged;
      });
      const validControllers2 = /* @__PURE__ */ new Set(["grbl", "mach3", "linuxcnc", "syntec-atc", "artcam-atc", "iso-tap"]);
      const controller = validControllers2.has(profile.controller) ? profile.controller : "syntec-atc";
      const activeCutTool = tools2.find(
        (tool) => tool.toolNumber === profile.activeCutToolNumber && tool.enabled && tool.kind === "router"
      ) ?? tools2.find((tool) => tool.enabled && tool.kind === "router") ?? tools2[0];
      const normalizedWorkAreaX = (profile.id === IZZAT_MACHINE_PROFILE_ID || profile.id === QARNAWI_MACHINE_PROFILE_ID) && profile.workAreaX === 3050 && profile.workAreaY === 3050 ? 1220 : profile.workAreaX;
      const isLinkedWorkshopProfile = profile.id === IZZAT_MACHINE_PROFILE_ID || profile.id === QARNAWI_MACHINE_PROFILE_ID;
      return {
        ...profile,
        id: profile.id || uid(),
        name: typeof profile.name === "string" && profile.name.trim() ? profile.name.trim() : "Custom CNC Machine",
        customConfigured: true,
        controller: isLinkedWorkshopProfile ? "syntec-atc" : controller,
        postDialectId: isLinkedWorkshopProfile ? "syntec-e60-atc" : profile.postDialectId,
        homeX: isLinkedWorkshopProfile ? 0 : profile.homeX,
        homeY: isLinkedWorkshopProfile ? 3050 : profile.homeY,
        parkZ: isLinkedWorkshopProfile ? 120 : profile.parkZ,
        defaultSafeZ: isLinkedWorkshopProfile ? 70 : profile.defaultSafeZ,
        workAreaX: normalizedWorkAreaX,
        toolChangerSlots: profile.toolChangerSlots ?? slotCount,
        extensionDrillUnit: profile.extensionDrillUnit ? {
          ...profile.extensionDrillUnit,
          dustHose: profile.extensionDrillUnit.dustHose ?? createDefaultDustHoseConfig()
        } : profile.id === QARNAWI_MACHINE_PROFILE_ID ? {
          ...createDefaultExtensionDrillUnit(),
          enabled: false,
          unitName: "9-Spindle Drill Unit (Auto-PLC)",
          drillToolCode: "T21",
          dustHose: createDefaultDustHoseConfig()
        } : void 0,
        tools: tools2,
        activeCutToolNumber: activeCutTool?.toolNumber ?? 1,
        activeDrillToolNumber: tools2.some(
          (tool) => tool.toolNumber === profile.activeDrillToolNumber && tool.enabled && tool.kind === "drill"
        ) ? profile.activeDrillToolNumber : 0
      };
    }
    if (profile.toolLibraryId === ARTCAM_TDB_TOOL_LIBRARY_ID) {
      const defaults = defaultMachineTools();
      const tools2 = Array.from({ length: 12 }, (_, index) => {
        const toolNumber = index + 1;
        const savedTool = Array.isArray(profile.tools) ? profile.tools.find((tool) => tool.toolNumber === toolNumber) : void 0;
        return { ...defaults[index], ...savedTool ?? {}, toolNumber };
      });
      const activeCutTool = tools2.find(
        (tool) => tool.toolNumber === profile.activeCutToolNumber && tool.enabled && tool.kind === "router"
      ) ?? tools2.find((tool) => tool.enabled && tool.kind === "router");
      const hasCabinetToolMap = tools2.some(
        (tool) => tool.toolNumber === ATC_T4_CUT_TOOL_NUMBER && tool.enabled && tool.toolShape === "end-mill"
      ) && tools2.some(
        (tool) => tool.toolNumber === ATC_T5_LINEAR_CLEAR_TOOL_NUMBER && tool.enabled && tool.toolShape === "end-mill"
      );
      return {
        ...profile,
        id: profile.id || uid(),
        controller: "syntec-atc",
        operationToolingId: hasCabinetToolMap ? ATC_OPERATION_TOOLING_RULES_ID : "",
        tools: tools2,
        activeCutToolNumber: hasCabinetToolMap ? ATC_T4_CUT_TOOL_NUMBER : activeCutTool?.toolNumber ?? 1,
        activeDrillToolNumber: tools2.some(
          (tool) => tool.toolNumber === profile.activeDrillToolNumber && tool.enabled && tool.kind === "drill"
        ) ? profile.activeDrillToolNumber : 0,
        sourceTdbWarnings: Array.isArray(profile.sourceTdbWarnings) ? profile.sourceTdbWarnings : []
      };
    }
    const legacySyntecAtcPreset = profile.controller === "syntec-atc" && (profile.toolLibraryId === "atc-tools-tdb-v1" || profile.name === "Syntec ATC \xB7 ATC TOOLS.tdb");
    const importedAtcToolLibrary = profile.toolLibraryId === ATC_TDB_TOOL_LIBRARY_ID || profile.toolLibraryId === "atc-tools-tdb-v1" || profile.name === "Syntec ATC \xB7 ATC TOOLS.tdb" || profile.name === "Syntec ATC \xB7 ATC CNC.tdb";
    const migrateToTdbTools = !importedAtcToolLibrary;
    const initializeReferenceToolData = !profile.tools?.length || profile.tools.some((tool) => !Number.isFinite(tool.stepOverPercent) || !Number.isFinite(tool.spindleSpeed));
    const initializeAtcTooling = profile.operationToolingId !== ATC_OPERATION_TOOLING_RULES_ID;
    const savedProfileName = typeof profile.name === "string" && profile.name.trim() ? profile.name.trim() : "Machine profile";
    const tools = Array.from({ length: 12 }, (_, index) => {
      const toolNumber = index + 1;
      const savedTool = Array.isArray(profile.tools) ? profile.tools.find((tool) => tool.toolNumber === toolNumber) : void 0;
      const sourceTool = ATC_TOOL_LIBRARY.find((tool) => tool.toolNumber === toolNumber);
      const fallback = defaultAtcProfile.tools[index];
      return {
        ...fallback,
        ...!migrateToTdbTools ? savedTool ?? {} : {},
        toolNumber,
        name: sourceTool?.name ?? fallback.name,
        toolShape: sourceTool?.toolShape ?? fallback.toolShape,
        kind: !migrateToTdbTools && !(initializeAtcTooling && toolNumber === ATC_T5_TOOL_NUMBER && savedTool?.kind === "drill" && Math.abs((savedTool.diameter ?? 0) - 5) <= 0.1) ? savedTool?.kind === "drill" ? "drill" : fallback.kind : fallback.kind,
        enabled: legacySyntecAtcPreset ? fallback.enabled : migrateToTdbTools ? fallback.enabled : initializeAtcTooling && [
          ATC_T4_CUT_TOOL_NUMBER,
          ATC_T5_LINEAR_CLEAR_TOOL_NUMBER
        ].includes(toolNumber) ? true : typeof savedTool?.enabled === "boolean" ? savedTool.enabled : fallback.enabled,
        diameter: sourceTool?.diameter ?? fallback.diameter,
        sourceDescription: sourceTool?.sourceDescription,
        sourceStepOverMm: sourceTool?.sourceStepOverMm,
        sourceSpindleSpeedRpm: sourceTool?.sourceSpindleSpeedRpm,
        sourceFeedRateMmPerSec: sourceTool?.sourceFeedRateMmPerSec,
        sourcePlungeRateMmPerSec: sourceTool?.sourcePlungeRateMmPerSec,
        maxStepDown: legacySyntecAtcPreset || migrateToTdbTools || initializeReferenceToolData ? fallback.maxStepDown : savedTool && Number.isFinite(savedTool.maxStepDown) && savedTool.maxStepDown > 0 ? savedTool.maxStepDown : fallback.maxStepDown,
        stepOverPercent: legacySyntecAtcPreset || initializeReferenceToolData || !savedTool || !Number.isFinite(savedTool.stepOverPercent) ? fallback.stepOverPercent : savedTool.stepOverPercent,
        spindleSpeed: legacySyntecAtcPreset || initializeReferenceToolData || !savedTool || !Number.isFinite(savedTool.spindleSpeed) ? fallback.spindleSpeed : savedTool.spindleSpeed,
        feedRate: legacySyntecAtcPreset || migrateToTdbTools || initializeReferenceToolData ? fallback.feedRate : savedTool && Number.isFinite(savedTool.feedRate) && savedTool.feedRate > 0 ? savedTool.feedRate : fallback.feedRate,
        plungeRate: legacySyntecAtcPreset || migrateToTdbTools || initializeReferenceToolData ? fallback.plungeRate : savedTool && Number.isFinite(savedTool.plungeRate) && savedTool.plungeRate > 0 ? savedTool.plungeRate : fallback.plungeRate,
        passDepth: 0
      };
    });
    const activeCutToolNumber = tools.find((tool) => tool.toolNumber === ATC_T4_CUT_TOOL_NUMBER)?.toolNumber ?? tools.find((tool) => tool.enabled && tool.kind === "router")?.toolNumber ?? 1;
    const requestedDrillTool = tools.find(
      (tool) => tool.toolNumber === profile.activeDrillToolNumber && tool.enabled && tool.kind === "drill"
    );
    const activeDrillToolNumber = requestedDrillTool?.toolNumber ?? tools.find((tool) => tool.enabled && tool.kind === "drill")?.toolNumber ?? 0;
    return {
      ...profile,
      id: profile.id || uid(),
      name: legacySyntecAtcPreset || savedProfileName === "Syntec ATC \xB7 ATC TOOLS.tdb" ? "Syntec ATC \xB7 ATC CNC.tdb" : migrateToTdbTools && (savedProfileName === "GRBL router" || savedProfileName === "Generic router (estimate only)") ? "Syntec ATC \xB7 ATC CNC.tdb" : savedProfileName,
      controller: "syntec-atc",
      toolLibraryId: ATC_TDB_TOOL_LIBRARY_ID,
      operationToolingId: ATC_OPERATION_TOOLING_RULES_ID,
      spindleSpeedConfigured: legacySyntecAtcPreset || initializeReferenceToolData ? defaultAtcProfile.spindleSpeedConfigured : !migrateToTdbTools && profile.spindleSpeedConfigured === true,
      spindleSpeed: legacySyntecAtcPreset || initializeReferenceToolData ? defaultAtcProfile.spindleSpeed : !migrateToTdbTools && profile.spindleSpeedConfigured === true && Number.isFinite(profile.spindleSpeed) && profile.spindleSpeed > 0 ? profile.spindleSpeed : 0,
      toolDiameter: defaultAtcProfile.toolDiameter,
      maxStepDown: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile.maxStepDown) ? profile.maxStepDown : 0,
      feedRate: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile.feedRate) ? profile.feedRate : 0,
      plungeRate: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile.plungeRate) ? profile.plungeRate : 0,
      rapidRate: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile.rapidRate) ? profile.rapidRate : 0,
      tools,
      activeCutToolNumber,
      activeDrillToolNumber
    };
  }).map((profile) => {
    const firstTool = profile.tools.find((tool) => tool.toolNumber === profile.activeCutToolNumber);
    return {
      ...profile,
      toolDiameter: firstTool.diameter,
      maxStepDown: firstTool.maxStepDown,
      feedRate: firstTool.feedRate,
      plungeRate: firstTool.plungeRate
    };
  });
  const savedCncSimulation = raw?.cncSimulation;
  const cncDefaults = DEFAULT_SETTINGS.cncSimulation;
  const positiveCncValue = (value, fallback) => typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
  const validControllers = /* @__PURE__ */ new Set(["grbl", "mach3", "linuxcnc", "syntec-atc", "artcam-atc", "iso-tap"]);
  const validOffsets = /* @__PURE__ */ new Set(["G54", "G55", "G56", "G57", "G58", "G59"]);
  const validHoldDown = /* @__PURE__ */ new Set(["none", "tabs", "onion-skin", "both"]);
  const validPark = /* @__PURE__ */ new Set(["safe-z", "g28", "g53-z0"]);
  const activeIsWorkshopLinked = base.activeMachineProfileId === IZZAT_MACHINE_PROFILE_ID || base.activeMachineProfileId === QARNAWI_MACHINE_PROFILE_ID;
  base.cncSimulation = {
    safeZ: activeIsWorkshopLinked ? savedCncSimulation?.safeZ && savedCncSimulation.safeZ >= 70 ? savedCncSimulation.safeZ : 70 : savedCncSimulation?.safeZ && savedCncSimulation.safeZ !== 25 ? positiveCncValue(savedCncSimulation.safeZ, cncDefaults.safeZ) : 70,
    origin: savedCncSimulation?.origin === "bottom-right" || savedCncSimulation?.origin === "top-left" || savedCncSimulation?.origin === "top-right" ? savedCncSimulation.origin : cncDefaults.origin,
    materialZZero: "bottom",
    grooveDepth: positiveCncValue(savedCncSimulation?.grooveDepth, cncDefaults.grooveDepth),
    tabCount: typeof savedCncSimulation?.tabCount === "number" && Number.isInteger(savedCncSimulation.tabCount) && savedCncSimulation.tabCount >= 2 ? savedCncSimulation.tabCount : cncDefaults.tabCount,
    tabWidth: positiveCncValue(savedCncSimulation?.tabWidth, cncDefaults.tabWidth),
    tabThickness: positiveCncValue(savedCncSimulation?.tabThickness, cncDefaults.tabThickness),
    playbackSpeed: positiveCncValue(savedCncSimulation?.playbackSpeed, cncDefaults.playbackSpeed),
    showToolEnvelope: typeof savedCncSimulation?.showToolEnvelope === "boolean" ? savedCncSimulation.showToolEnvelope : cncDefaults.showToolEnvelope,
    showTabMarkers: !savedCncSimulation?.holdDownMigratedV2 ? false : typeof savedCncSimulation?.showTabMarkers === "boolean" ? savedCncSimulation.showTabMarkers : cncDefaults.showTabMarkers,
    controller: activeIsWorkshopLinked ? "syntec-atc" : savedCncSimulation?.controller && validControllers.has(savedCncSimulation.controller) ? savedCncSimulation.controller : cncDefaults.controller,
    emitMetricG21: typeof savedCncSimulation?.emitMetricG21 === "boolean" ? savedCncSimulation.emitMetricG21 : cncDefaults.emitMetricG21,
    workOffset: savedCncSimulation?.workOffset && validOffsets.has(savedCncSimulation.workOffset) ? savedCncSimulation.workOffset : cncDefaults.workOffset,
    rampEnabled: typeof savedCncSimulation?.rampEnabled === "boolean" ? savedCncSimulation.rampEnabled : cncDefaults.rampEnabled,
    rampLengthMm: positiveCncValue(savedCncSimulation?.rampLengthMm, cncDefaults.rampLengthMm ?? 24),
    holdDownMode: savedCncSimulation?.holdDownMode && validHoldDown.has(savedCncSimulation.holdDownMode) ? !savedCncSimulation.holdDownMigratedV2 && savedCncSimulation.holdDownMode === "tabs" ? "none" : savedCncSimulation.holdDownMode : cncDefaults.holdDownMode,
    holdDownMigratedV2: true,
    onionSkinMm: positiveCncValue(savedCncSimulation?.onionSkinMm, cncDefaults.onionSkinMm ?? 0.3),
    useCannedDrill: typeof savedCncSimulation?.useCannedDrill === "boolean" ? savedCncSimulation.useCannedDrill : cncDefaults.useCannedDrill,
    vacuumControl: typeof savedCncSimulation?.vacuumControl === "boolean" ? savedCncSimulation.vacuumControl : false,
    parkMode: savedCncSimulation?.parkMode && validPark.has(savedCncSimulation.parkMode) ? savedCncSimulation.parkMode : cncDefaults.parkMode,
    optimizeRapids: typeof savedCncSimulation?.optimizeRapids === "boolean" ? savedCncSimulation.optimizeRapids : cncDefaults.optimizeRapids,
    viewMode: savedCncSimulation?.viewMode === "3d" ? "3d" : "2d",
    machineHomeX: activeIsWorkshopLinked ? 0 : typeof savedCncSimulation?.machineHomeX === "number" && Number.isFinite(savedCncSimulation.machineHomeX) ? savedCncSimulation.machineHomeX : 0,
    machineHomeY: activeIsWorkshopLinked ? 3050 : typeof savedCncSimulation?.machineHomeY === "number" && Number.isFinite(savedCncSimulation.machineHomeY) ? savedCncSimulation.machineHomeY : 3050,
    machineParkZ: activeIsWorkshopLinked ? 120 : positiveCncValue(savedCncSimulation?.machineParkZ, cncDefaults.machineParkZ ?? 120),
    exactStopG61: savedCncSimulation?.exactStopMigratedV1 ? savedCncSimulation.exactStopG61 === true : false,
    exactStopMigratedV1: true,
    cutBitMode: !savedCncSimulation?.tooling4635MigratedV1 && savedCncSimulation?.cutBitMode === "manual" ? "auto-from-gap" : savedCncSimulation?.cutBitMode === "force-4mm" || savedCncSimulation?.cutBitMode === "force-6mm" || savedCncSimulation?.cutBitMode === "manual" || savedCncSimulation?.cutBitMode === "auto-from-gap" ? savedCncSimulation.cutBitMode : "auto-from-gap",
    tooling4635MigratedV1: true,
    holeToolNumber: savedCncSimulation?.tooling4635MigratedV1 && typeof savedCncSimulation?.holeToolNumber === "number" && savedCncSimulation.holeToolNumber > 0 ? savedCncSimulation.holeToolNumber : void 0,
    drawerGrooveToolNumber: savedCncSimulation?.tooling4635MigratedV1 && typeof savedCncSimulation?.drawerGrooveToolNumber === "number" && savedCncSimulation.drawerGrooveToolNumber > 0 ? savedCncSimulation.drawerGrooveToolNumber : void 0,
    linearGrooveToolNumber: savedCncSimulation?.tooling4635MigratedV1 && typeof savedCncSimulation?.linearGrooveToolNumber === "number" && savedCncSimulation.linearGrooveToolNumber > 0 ? savedCncSimulation.linearGrooveToolNumber : void 0,
    cutToolNumber: savedCncSimulation?.tooling4635MigratedV1 && typeof savedCncSimulation?.cutToolNumber === "number" && savedCncSimulation.cutToolNumber > 0 ? savedCncSimulation.cutToolNumber : void 0,
    shelfDrawerHoleToolChoice: "t4"
  };
  for (const profile of base.machineProfiles) {
    let activeCutTool = profile.tools.find(
      (tool) => tool.toolNumber === profile.activeCutToolNumber && tool.enabled && tool.kind === "router"
    );
    if (!activeCutTool) {
      activeCutTool = profile.tools.find((tool) => tool.enabled && tool.kind === "router");
      if (!activeCutTool) {
        activeCutTool = profile.tools.find((tool) => tool.toolNumber === 1);
        const defaultRouter = defaultMachineTools(profile.toolDiameter, profile.maxStepDown, profile.feedRate, profile.plungeRate)[0];
        Object.assign(activeCutTool, defaultRouter);
      }
      profile.activeCutToolNumber = activeCutTool.toolNumber;
    }
    let activeDrillTool = profile.activeDrillToolNumber === 0 ? void 0 : profile.tools.find(
      (tool) => tool.toolNumber === profile.activeDrillToolNumber && tool.enabled && tool.kind === "drill"
    );
    if (profile.activeDrillToolNumber !== 0 && !activeDrillTool) {
      activeDrillTool = profile.tools.find((tool) => tool.toolNumber === 2 && tool.toolNumber !== activeCutTool.toolNumber);
      if (!activeDrillTool) {
        activeDrillTool = profile.tools.find((tool) => tool.toolNumber !== activeCutTool.toolNumber);
      }
      const defaultDrill = defaultMachineTools()[1];
      Object.assign(activeDrillTool, defaultDrill);
      profile.activeDrillToolNumber = activeDrillTool.toolNumber;
    }
    if (!profile.routerPlunge4500MigratedV1) {
      profile.routerPlunge4500MigratedV1 = true;
    }
    if (profile.toolLibraryId !== ATC_TDB_TOOL_LIBRARY_ID && !profile.minFeed9000Plunge5000MigratedV1) {
      profile.tools = profile.tools.map(
        (tool) => tool.enabled && tool.diameter > 0 ? {
          ...tool,
          feedRate: Math.max(MIN_CNC_FEED_RATE, tool.feedRate || 0),
          plungeRate: Math.max(MIN_CNC_PLUNGE_RATE, tool.plungeRate || 0)
        } : tool
      );
      if (profile.extensionDrillUnit) {
        profile.extensionDrillUnit = {
          ...profile.extensionDrillUnit,
          plungeRate: Math.max(MIN_CNC_PLUNGE_RATE, profile.extensionDrillUnit.plungeRate || 0)
        };
      }
      profile.minFeed9000Plunge5000MigratedV1 = true;
    }
    if (!profile.feed6mm12000PlungeAll9000MigratedV1) {
      profile.tools = profile.tools.map((tool) => {
        if (tool.diameter <= 0) return tool;
        const is6mm = Math.abs(tool.diameter - 6) <= 0.1;
        return {
          ...tool,
          feedRate: is6mm ? DEFAULT_6MM_FEED_RATE : tool.feedRate > 0 ? tool.feedRate : MIN_CNC_FEED_RATE,
          plungeRate: MIN_CNC_PLUNGE_RATE
        };
      });
      if (profile.extensionDrillUnit) {
        profile.extensionDrillUnit = {
          ...profile.extensionDrillUnit,
          plungeRate: MIN_CNC_PLUNGE_RATE
        };
      }
      profile.feed6mm12000PlungeAll9000MigratedV1 = true;
    }
    if (profile.toolLibraryId !== ATC_TDB_TOOL_LIBRARY_ID && profile.tools.length >= 15 && !profile.hingeT15MigratedV1) {
      profile.tools = profile.tools.map((tool) => {
        if (tool.toolNumber === 15) return createHinge35mmT15Slot();
        if (tool.toolNumber === 7 && tool.kind === "drill" && (tool.toolShape === "hinge-boring" || Math.abs(tool.diameter - 35) <= 1)) {
          return {
            toolNumber: 7,
            toolId: "TL-07-SPARE",
            name: "Spare ATC Slot 7",
            kind: "router",
            toolShape: "unknown",
            holderInfo: "Empty (Hinge \xD835mm moved to T15)",
            enabled: false,
            diameter: 0,
            maxStepDown: 0,
            stepOverPercent: 30,
            spindleSpeed: 0,
            feedRate: 0,
            plungeRate: 0
          };
        }
        return tool;
      });
      profile.hingeT15MigratedV1 = true;
    }
    const firstTool = profile.toolLibraryId === ARTCAM_TDB_TOOL_LIBRARY_ID || profile.customConfigured === true || profile.toolLibraryId === "custom-cnc-v1" ? profile.tools.find((tool) => tool.toolNumber === profile.activeCutToolNumber) ?? profile.tools.find((tool) => tool.enabled && tool.kind === "router") ?? profile.tools[0] : profile.tools.find((tool) => tool.toolNumber === 1);
    profile.toolDiameter = firstTool.diameter;
    profile.maxStepDown = firstTool.maxStepDown;
    profile.feedRate = firstTool.feedRate;
    profile.plungeRate = firstTool.plungeRate;
  }
  if (!base.machineProfiles.length) base.machineProfiles = defaultMachineProfiles();
  if (!base.machineProfiles.some((profile) => profile.id === base.activeMachineProfileId)) {
    base.activeMachineProfileId = base.machineProfiles[0].id;
  }
  base.toolpathValidationRecords = Array.isArray(raw?.toolpathValidationRecords) ? raw.toolpathValidationRecords.filter(
    (record) => !!record && typeof record.id === "string" && typeof record.jobName === "string" && typeof record.partKey === "string" && typeof record.geometrySignature === "string" && typeof record.profileId === "string" && Number.isFinite(record.appCutDistanceMm) && Number.isFinite(record.appEstimatedSeconds) && Number.isFinite(record.referenceCutDistanceMm) && Number.isFinite(record.referenceSeconds) && typeof record.recordedAt === "string"
  ) : [];
  if (raw?.drawerBottomThk == null) base.drawerBottomThk = base.backThk;
  if (raw?.kitchenDrawerBoxThk == null) base.kitchenDrawerBoxThk = base.bodyThk;
  const patArr = raw?.slideHolePattern;
  const savedPatterns = raw?.slideHolePatterns;
  if ((!savedPatterns || typeof savedPatterns !== "object" || Array.isArray(savedPatterns)) && Array.isArray(patArr) && patArr.length) {
    base.slideHolePatterns = Object.fromEntries(AVAILABLE_DRAWER_DEPTHS.map((k) => [String(k), patArr.map(Number)]));
  }
  base.slideHolePatterns = normalizeSlidePatterns(base.slideHolePatterns);
  const lengthKeys = AVAILABLE_DRAWER_DEPTHS.map(String);
  const legacyPatternRepeatedForEveryLength = !Array.isArray(patArr) && lengthKeys.every(
    (key) => JSON.stringify(base.slideHolePatterns[key]) === JSON.stringify(LEGACY_SHARED_SLIDE_HOLE_PATTERN)
  );
  if (legacyPatternRepeatedForEveryLength) {
    for (const key of lengthKeys) base.slideHolePatterns[key] = [...DEFAULT_SLIDE_HOLE_PATTERNS[key]];
  }
  for (const key of lengthKeys) {
    if (JSON.stringify(base.slideHolePatterns[key]) === JSON.stringify(PREVIOUS_DEFAULT_SLIDE_HOLE_PATTERNS[key])) {
      base.slideHolePatterns[key] = [...DEFAULT_SLIDE_HOLE_PATTERNS[key]];
    }
  }
  base.drawerProfiles = normalizeDrawerProfiles(raw?.drawerProfiles ?? [
    {
      ...universalProfile(),
      holePatterns: Object.fromEntries(AVAILABLE_DRAWER_DEPTHS.map((cm) => [String(cm), [...base.slideHolePatterns[String(cm)]]]))
    },
    blumProfile(),
    {
      ...domicileProfile(),
      holePatterns: Object.fromEntries(AVAILABLE_DRAWER_DEPTHS.map((cm) => [String(cm), [...base.slideHolePatterns[String(cm)]]]))
    }
  ]);
  if (!base.drawerProfiles.some((p) => p.id === base.defaultDrawerProfileId && !p.archived)) {
    base.defaultDrawerProfileId = DEFAULT_DRAWER_PROFILE_ID;
  }
  const syncBaselineIds = /* @__PURE__ */ new Set([UNIVERSAL_PROFILE_ID, DOMICILE_PROFILE_ID]);
  base.drawerProfiles = base.drawerProfiles.map((profile) => {
    if (!syncBaselineIds.has(profile.id)) return profile;
    const profilePatternsAreSame = lengthKeys.every((key) => {
      const current = profile.parametersByLength?.[key]?.holePatternX ?? profile.holePatterns[key];
      const first = profile.parametersByLength?.[lengthKeys[0]]?.holePatternX ?? profile.holePatterns[lengthKeys[0]];
      return JSON.stringify(current) === JSON.stringify(first);
    });
    let holePatterns = profile.holePatterns;
    let parametersByLength = profile.parametersByLength ?? {};
    let changed = false;
    for (const cm of AVAILABLE_DRAWER_DEPTHS) {
      const key = String(cm);
      const current = profile.parametersByLength?.[key]?.holePatternX ?? profile.holePatterns[key];
      const untouchedDefault = JSON.stringify(current) === JSON.stringify(DEFAULT_SLIDE_HOLE_PATTERNS[key]) || JSON.stringify(current) === JSON.stringify(PREVIOUS_DEFAULT_SLIDE_HOLE_PATTERNS[key]);
      const duplicateLegacyPattern = profilePatternsAreSame && JSON.stringify(base.slideHolePatterns[key]) !== JSON.stringify(current);
      if (untouchedDefault && JSON.stringify(current) !== JSON.stringify(base.slideHolePatterns[key]) || duplicateLegacyPattern) {
        if (!changed) holePatterns = { ...profile.holePatterns };
        if (!changed) parametersByLength = { ...parametersByLength };
        holePatterns[key] = [...base.slideHolePatterns[key]];
        parametersByLength[key] = { ...parametersByLength[key] ?? {}, holePatternX: [...base.slideHolePatterns[key]] };
        changed = true;
      }
    }
    return changed ? { ...profile, holePatterns, parametersByLength } : profile;
  });
  base.sheetW = 1220;
  base.sheetH = 2440;
  if (base.mdfSheet === "3050x1220") base.mdfSheet = "1220x3050";
  else if (base.mdfSheet === "2440x1220") base.mdfSheet = "1220x2440";
  else if (base.mdfSheet !== "1220x3050" && base.mdfSheet !== "1220x2440") base.mdfSheet = "auto";
  const normDim = (v, fb) => typeof v === "number" && Number.isFinite(v) && v >= 200 ? Math.round(v) : fb;
  const transposeLegacySheet = (w, h) => {
    if (w === 2440 && h === 1220 || w === 3050 && h === 1220 || w === 2400 && h === 1200 || w === 2440 && h === 1200) {
      return { w: h, h: w };
    }
    return { w, h };
  };
  const savedSheets = raw?.materialSheets;
  base.materialSheets = {
    plywood: transposeLegacySheet(
      normDim(savedSheets?.plywood?.w, 1220),
      normDim(savedSheets?.plywood?.h, 2440)
    ),
    back: transposeLegacySheet(
      normDim(savedSheets?.back?.w, 1220),
      normDim(savedSheets?.back?.h, 2440)
    ),
    mdf: transposeLegacySheet(
      normDim(savedSheets?.mdf?.w, 1220),
      normDim(savedSheets?.mdf?.h, base.mdfSheet === "1220x3050" ? 3050 : 2440)
    )
  };
  base.offcutLibrary = Array.isArray(raw?.offcutLibrary) ? raw.offcutLibrary.filter((o) => o && typeof o.id === "string" && Number.isFinite(o.w) && o.w >= 100 && Number.isFinite(o.h) && o.h >= 100 && Number.isFinite(o.thickness) && o.thickness > 0).map((o) => ({
    id: o.id,
    material: o.material,
    matId: o.matId ?? null,
    thickness: Number(o.thickness),
    w: Math.round(o.w),
    h: Math.round(o.h),
    ...typeof o.label === "string" && o.label.trim() ? { label: o.label.trim() } : {},
    ...typeof o.createdAt === "string" ? { createdAt: o.createdAt } : {}
  })) : [];
  base.useSavedOffcuts = raw?.useSavedOffcuts === true;
  const savedLib = Array.isArray((raw ?? {}).plyMaterials) ? (raw ?? {}).plyMaterials : null;
  const lib = (savedLib && savedLib.length ? savedLib : defaultPlyMaterials()).map((m) => {
    const rawW = typeof m.sheetW === "number" && Number.isFinite(m.sheetW) && m.sheetW >= 200 ? Math.round(m.sheetW) : void 0;
    const rawH = typeof m.sheetH === "number" && Number.isFinite(m.sheetH) && m.sheetH >= 200 ? Math.round(m.sheetH) : void 0;
    const dims = rawW && rawH ? transposeLegacySheet(rawW, rawH) : { w: rawW, h: rawH };
    return {
      id: m.id || uid(),
      name: (m.name || "Plywood").trim(),
      color: /^#[0-9a-fA-F]{6}$/.test(m.color || "") ? m.color : DEFAULT_PLY_COLOR,
      opacity: Math.min(1, Math.max(0.05, Number(m.opacity) || 1)),
      solid: m.solid === true,
      grainRot: m.grainRot === 90 ? 90 : 0,
      ...dims.w !== void 0 ? { sheetW: dims.w } : {},
      ...dims.h !== void 0 ? { sheetH: dims.h } : {}
    };
  });
  for (const m of lib) {
    if (m.id === DEFAULT_PLY_ID && m.name === STOCK_PLY_NAME && m.color === DEFAULT_PLY_COLOR && !m.solid) {
      m.name = "Plywood";
      m.color = PLY_OAK_DEFAULT;
      m.solid = false;
    } else if (m.id === DEFAULT_PLY_ID && m.name === "Plywood White" && m.color.toLowerCase() === PLY_WHITE.toLowerCase() && m.solid) {
      m.name = "Plywood";
      m.color = PLY_OAK_DEFAULT;
      m.solid = false;
    } else if (m.id === DEFAULT_PLY_ID && m.name === "Natural White Oak" && m.color.toLowerCase() === PLY_OAK_DEFAULT.toLowerCase() && !m.solid) {
      m.name = "Plywood";
    }
  }
  base.plyMaterials = lib;
  base.defaultPlyId = lib.some((m) => m.id === base.defaultPlyId) ? base.defaultPlyId : lib[0].id;
  base.bomWastePct = wastePctOf(base);
  base.manufacturingMethods = migrateManufacturingMethods(raw?.manufacturingMethods);
  base.activeMethodId = base.manufacturingMethods.some((m) => m.id === raw?.activeMethodId) ? raw.activeMethodId : DEFAULT_METHOD_ID;
  if (base.activeMethodId === IZZAT_METHOD_ID || base.activeMethodId === QARNAWI_METHOD_ID || base.activeMethodId === WORKSHOP_METHOD_ID) {
    base.kickInNesting = true;
  }
  if (base.activeMethodId === IZZAT_METHOD_ID || base.activeMethodId === QARNAWI_METHOD_ID) {
    base.holeDiameter = 4.9;
    base.slideHoleDiameter = 4.9;
    base.railHoleDiameter = raw?.railHoleDiameter == null || Math.abs(raw.railHoleDiameter - 4.02) < 5e-3 ? 4 : raw.railHoleDiameter;
    if (raw?.kickHeight == null || raw.kickHeight === 100) base.kickHeight = 115;
    if (raw?.slotWidth == null || raw.slotWidth === 18.5) base.slotWidth = 18;
  }
  if (raw?.railHoleDiameter == null || Math.abs(raw.railHoleDiameter - 4.02) < 5e-3) base.railHoleDiameter = 4;
  if (raw?.railHoleTopOffset1 == null || !Number.isFinite(raw.railHoleTopOffset1) || raw.railHoleTopOffset1 < 8) {
    base.railHoleTopOffset1 = 70;
  }
  if (raw?.railHoleTopOffset2 == null || !Number.isFinite(raw.railHoleTopOffset2) || raw.railHoleTopOffset2 < 8) {
    base.railHoleTopOffset2 = 102;
  }
  if (raw?.railHoleDepth == null || !Number.isFinite(raw.railHoleDepth) || raw.railHoleDepth <= 0) {
    base.railHoleDepth = 1;
  }
  if (raw?.cncSimulation?.grooveDepth == null || raw.cncSimulation.grooveDepth === 6) {
    base.cncSimulation.grooveDepth = 10;
  }
  if (base.activeMethodId === QARNAWI_METHOD_ID) {
    const isLegacyQarnawi = raw?.shelfHoleCenter === 39 && raw?.shelfHolesPerSide === 3 && raw?.shelfFrontSetback === 5 && raw?.shelfGapMin == null;
    if (isLegacyQarnawi || raw?.shelfHoleCenter == null) {
      base.shelfGapMin = QARNAWI_WORKSHOP_SNAPSHOT.shelfGapMin ?? 400;
      base.shelfGapMax = QARNAWI_WORKSHOP_SNAPSHOT.shelfGapMax ?? 450;
      base.shelfGapTarget = QARNAWI_WORKSHOP_SNAPSHOT.shelfGapTarget ?? 425;
      base.shelfFrontSetback = QARNAWI_WORKSHOP_SNAPSHOT.shelfFrontSetback ?? 20;
      base.shelfHolesPerSide = QARNAWI_WORKSHOP_SNAPSHOT.shelfHolesPerSide ?? 1;
      base.shelfHoleCenter = QARNAWI_WORKSHOP_SNAPSHOT.shelfHoleCenter ?? 59;
    }
  }
  if (!raw?.colorEdge || raw.colorEdge === "#f5b33c") base.colorEdge = "#0284c7";
  const rawDxf = raw?.dxfLabelOptions;
  base.dxfLabelOptions = {
    enabled: rawDxf?.enabled ?? DEFAULT_DXF_LABEL_OPTIONS.enabled,
    cabName: rawDxf?.cabName ?? DEFAULT_DXF_LABEL_OPTIONS.cabName,
    partName: rawDxf?.partName ?? DEFAULT_DXF_LABEL_OPTIONS.partName,
    dimensions: rawDxf?.dimensions ?? DEFAULT_DXF_LABEL_OPTIONS.dimensions,
    material: rawDxf?.material ?? DEFAULT_DXF_LABEL_OPTIONS.material,
    banding: rawDxf?.banding ?? DEFAULT_DXF_LABEL_OPTIONS.banding,
    grain: rawDxf?.grain ?? DEFAULT_DXF_LABEL_OPTIONS.grain,
    partIndex: rawDxf?.partIndex ?? DEFAULT_DXF_LABEL_OPTIONS.partIndex,
    fontScale: Number.isFinite(rawDxf?.fontScale) ? Math.min(2, Math.max(0.6, rawDxf.fontScale)) : 1
  };
  base.labelTemplate = resolveLabelTemplate(raw?.labelTemplate);
  return base;
}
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
  railHoleTopOffset1: 70,
  railHoleTopOffset2: 102,
  railHoleDepth: 1,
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
function wastePctOf(S) {
  const v = Number(S?.bomWastePct);
  return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 10;
}
var DEFAULT_SLIDE_CM = 50;
var DRAWER_HOLE_PATTERNS = {
  25: [39, 71, 167, 231],
  30: [39, 71, 167, 231],
  35: [39, 71, 167, 231],
  40: [39, 71, 167, 263],
  45: [39, 71, 167, 263],
  50: [39, 71, 263, 341]
};
var FIRST_DRAWER_HOLE_HEIGHT = 60;
var DRAWER_HEIGHT_INCREMENT = 55;
function getDrawerHolePattern(slideDepthCm) {
  const d = Math.round(slideDepthCm);
  if (DRAWER_HOLE_PATTERNS[d]) return DRAWER_HOLE_PATTERNS[d];
  const lower = [...AVAILABLE_DRAWER_DEPTHS].reverse().find((x) => x <= d);
  return DRAWER_HOLE_PATTERNS[lower ?? AVAILABLE_DRAWER_DEPTHS[0]];
}
var KITCHEN_SLIDE_CM = 50;
var KITCHEN_SLIDE_PATTERN = [38, 61, 261.5, 294.5];
var KITCHEN_FIRST_HOLE_Y = 75;
var KITCHEN_LAST_DRAWER_OFFSET = 55;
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
var posInt = (v) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
function migrateDrawerProfile(p, fallbackId) {
  const lengths = Array.from(new Set((Array.isArray(p?.lengthsCm) ? p.lengthsCm : []).map(posInt).filter((n) => n > 0))).sort((a, b) => a - b);
  const raw = p?.holePatterns && typeof p.holePatterns === "object" ? p.holePatterns : {};
  const holePatterns = {};
  for (const [k, v] of Object.entries(raw)) {
    const key = posInt(k);
    const arr = Array.isArray(v) ? v.map(Number).filter((n) => Number.isFinite(n) && n > 0) : [];
    if (key > 0 && arr.length) holePatterns[String(key)] = arr;
  }
  const back = Number(p?.boxBackDeduct);
  const depthFix = Number(p?.boxDepthFix);
  const normalizeLengthValues = (values) => {
    if (!values || typeof values !== "object" || Array.isArray(values)) return {};
    return Object.fromEntries(
      Object.entries(values).map(([key, value]) => [String(posInt(key)), Number(value)]).filter(([key, value]) => key !== "0" && Number.isFinite(value) && value >= 0)
    );
  };
  const rawParameters = p?.parametersByLength && typeof p.parametersByLength === "object" ? p.parametersByLength : {};
  const parameterKeys = [
    "drawerThk",
    "drawerBottomThk",
    "drawerSideHeightDeduct",
    "drawerFrontBackHeightDeduct",
    "drawerSideMinHeight",
    "drawerFrontBackMinHeight",
    "drawerBoxMinWidth",
    "drawerBoxMinDepth",
    "drawerGrooveMinLength",
    "drawerBottomWidthExtra",
    "drawerCornerHoleOffset",
    "drawerCornerHoleDiameter",
    "hiddenFrontDeduct",
    "hiddenFrontInset",
    "slideHoleDiameter",
    "grooveWidth",
    "grooveFromBottom",
    "grooveShorter",
    "drawerHoleYStart",
    "drawerHoleYStep",
    "kitchenHoleYStart",
    "kitchenHoleLastOffset",
    "drawerBoxFrontDeduct",
    "drawerBoxBackDeduct",
    "drawerBoxHiddenExtra",
    "drawerBoxDepthFix",
    "kitchenDrawerBottomWidthDeduct",
    "kitchenDrawerBackWidthDeduct",
    "kitchenDrawerHiddenExtra",
    "kitchenDrawerBottomDepthDeduct",
    "kitchenDrawerMinWidth",
    "kitchenDrawerMinDepth",
    "kitchenDrawerBottomThicknessRatio",
    "kitchenDrawerBoxThk",
    "kitchenDrawerBottomYOffset",
    "kitchenDrawerBackMaxHeight",
    "kitchenDrawerBackYOffset",
    "kitchenDrawerBackInset",
    "kitchenDrawerBackHeightThreshold",
    "kitchenDrawerBackHeightShort",
    "kitchenDrawerBackHeightTall"
  ];
  const parametersByLength = Object.fromEntries(Object.entries(rawParameters).flatMap(([rawKey, rawValue]) => {
    const key = String(posInt(rawKey));
    if (key === "0" || !rawValue || typeof rawValue !== "object") return [];
    const values = rawValue;
    const params = {};
    for (const field of parameterKeys) {
      const value = Number(values[field]);
      if (values[field] != null && Number.isFinite(value) && value >= 0) params[field] = value;
    }
    const pattern = values.holePatternX;
    if (Array.isArray(pattern)) {
      const cleanPattern = pattern.map(Number).filter((value) => Number.isFinite(value) && value > 0);
      if (cleanPattern.length) params.holePatternX = cleanPattern;
    }
    return Object.keys(params).length ? [[key, params]] : [];
  }));
  return {
    id: typeof p?.id === "string" && p.id.trim() ? p.id : fallbackId ?? uid(),
    brand: String(p?.brand ?? "").trim() || "DOMICILE",
    model: String(p?.model ?? "").trim() || "Unnamed slide",
    lengthsCm: lengths.length ? lengths : [...AVAILABLE_DRAWER_DEPTHS],
    holePatterns,
    verified: p?.verified === true,
    source: String(p?.source ?? "").trim() || void 0,
    boxBackDeduct: p?.boxBackDeduct != null && Number.isFinite(back) && back >= 0 ? back : void 0,
    boxDepthFix: p?.boxDepthFix != null && Number.isFinite(depthFix) && depthFix >= 0 ? depthFix : void 0,
    boxBackDeductByLength: normalizeLengthValues(p?.boxBackDeductByLength),
    boxDepthFixByLength: normalizeLengthValues(p?.boxDepthFixByLength),
    parametersByLength,
    notes: String(p?.notes ?? "").trim() || void 0,
    archived: p?.archived === true
  };
}
function normalizeDrawerProfiles(list) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const p = migrateDrawerProfile(raw);
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    out.push(p);
  }
  const univIdx = out.findIndex((p) => p.id === UNIVERSAL_PROFILE_ID);
  if (univIdx < 0) out.unshift(universalProfile());
  else if (univIdx > 0) {
    const [univ] = out.splice(univIdx, 1);
    out.unshift(univ);
  }
  if (!out.some((p) => p.id === BLUM_PROFILE_ID)) out.splice(1, 0, blumProfile());
  if (!out.some((p) => p.id === DOMICILE_PROFILE_ID)) {
    const blumIdx = out.findIndex((p) => p.id === BLUM_PROFILE_ID);
    out.splice(blumIdx >= 0 ? blumIdx + 1 : 1, 0, domicileProfile());
  }
  return out;
}
function resolveDrawerProfile(id, S) {
  const list = normalizeDrawerProfiles(S?.drawerProfiles);
  return list.find((p) => p.id === id) ?? list.find((p) => p.id === S?.defaultDrawerProfileId) ?? list.find((p) => p.id === UNIVERSAL_PROFILE_ID) ?? list.find((p) => p.id === DOMICILE_PROFILE_ID) ?? list[0];
}
var DOOR_GAP_BETWEEN_DOUBLE = 3;
var HINGE_BRANDS = ["Blum Clip Top", "Blum Clip Top Blumotion", "Universal 35mm"];
var doorHingeCount = (doorH) => doorH < 900 ? 2 : doorH < 1800 ? 3 : doorH < 2400 ? 4 : doorH < 3e3 ? 5 : 6;
var mkDoor = (type = "single", p) => ({
  type,
  style: "overlay",
  swing: "left",
  material: "mdf",
  mdfThk: DEFAULT_SETTINGS.mdfThk,
  hingeBrand: HINGE_BRANDS[0],
  hasHandle: true,
  handlePos: "top",
  ...p
});
var mkDrawer = (frontHeight = 200, p) => ({
  id: uid(),
  frontHeight,
  hidden: false,
  slideDepthCm: DEFAULT_SLIDE_CM,
  frontMdf: false,
  // MDF fronts are opt-in for every drawer
  ...p
});
var mkColumn = (p) => ({
  id: uid(),
  width: 0,
  shelves: 0,
  door: null,
  drawers: [],
  drawerAlign: "bottom",
  // drawer bank sits at the section bottom unless changed
  ...p
});
var TYPE_META = {
  custom: { label: "Custom", desc: "Flexible blank cabinet \u2014 build any layout", dims: [600, 720, 560], kick: true, kitchen: false },
  base: { label: "Bottom", desc: "Floor cabinet with toe kick", dims: [600, 720, 560], kick: true, kitchen: true },
  doorBase: { label: "Bottom (Doors)", desc: "Floor cabinet with double doors and shelf", dims: [600, 720, 560], kick: true, kitchen: true },
  sinkBase: { label: "Sink", desc: "Bottom sink cabinet with clear plumbing space", dims: [900, 720, 560], kick: true, kitchen: true },
  cooktopBase: { label: "Cooktop", desc: "Bottom drawer unit for stove or cooktop", dims: [800, 720, 560], kick: true, kitchen: true },
  wall: { label: "Top", desc: "Wall-hung upper cabinet (no toe kick)", dims: [600, 720, 350], kick: false, kitchen: true },
  openWall: { label: "Top (Open Shelf)", desc: "Wall-hung open shelving unit", dims: [600, 720, 350], kick: false, kitchen: true },
  tall: { label: "Tall", desc: "Full-height pantry or oven tower", dims: [600, 2100, 560], kick: true, kitchen: true },
  fridgeHousing: { label: "Fridge", desc: "Full-height fridge enclosure with top storage", dims: [900, 2100, 650], kick: true, kitchen: true },
  cornerBase: { label: "Corner Bottom", desc: "5-sided floor corner cabinet", dims: [900, 720, 900], kick: true, kitchen: true },
  cornerWall: { label: "Corner Top", desc: "5-sided wall-hung corner cabinet", dims: [700, 720, 700], kick: false, kitchen: true },
  baseDoorFixed: { label: "Bottom (Door + Fixed)", desc: "Bottom cabinet with door over fixed panel", dims: [600, 720, 560], kick: true, kitchen: false },
  L: { label: "L-Notch", desc: "Side panels notched at top-front corner", dims: [600, 720, 560], kick: true, kitchen: true },
  C: { label: "C-Notch", desc: "Side panels with top and mid notches", dims: [600, 720, 560], kick: true, kitchen: true }
};
var DEFAULT_CUTS = {
  lCutW: 27,
  lCutH: 58,
  cCutW: 27,
  cCutTopH: 58,
  cCutMidH: 75,
  cCutOffsetFromBottom: 290
};
function shelfGap(H, n, S) {
  return (H - n * S.bodyThk) / (n + 1);
}
function recommendedShelves(H, S) {
  let bestN = -1;
  let bestScore = Infinity;
  for (let n = 0; n < 30; n++) {
    const gap = shelfGap(H, n, S);
    if (gap >= S.shelfGapMin && gap <= S.shelfGapMax) {
      const sc = Math.abs(gap - S.shelfGapTarget);
      if (sc < bestScore) {
        bestScore = sc;
        bestN = n;
      }
    }
  }
  if (bestN >= 0) return bestN;
  for (let n = 0; n < 30; n++) {
    const gap = shelfGap(H, n, S);
    if (gap >= S.shelfGapMin - 25 && gap <= S.shelfGapMax + 25) {
      const sc = Math.abs(gap - S.shelfGapTarget) * 2;
      if (sc < bestScore) {
        bestScore = sc;
        bestN = n;
      }
    }
  }
  if (bestN >= 0) return bestN;
  if (H >= 400) {
    let fb = 1, fbScore = Infinity;
    for (let n = 1; n < 30; n++) {
      const sc = Math.abs(shelfGap(H, n, S) - S.shelfGapTarget);
      if (sc < fbScore) {
        fbScore = sc;
        fb = n;
      }
    }
    return fb;
  }
  return 0;
}
var row = (h, cols) => ({ id: uid(), h, columns: cols });
function defaultRows(type, height, width, S = DEFAULT_SETTINGS) {
  void width;
  const effS = resolveCabinetShelfSettings({ methodId: S.activeMethodId }, S);
  const kick = TYPE_META[type].kick ? effS.kickHeight : 0;
  const BH = height - kick;
  const shel = (H) => recommendedShelves(H, effS);
  if (BH < 300) return [row(Math.max(80, BH), [mkColumn()])];
  switch (type) {
    case "custom":
      return [row(BH, [mkColumn({ shelves: Math.max(1, shel(BH)) })])];
    case "doorBase":
      return [row(BH, [mkColumn({ shelves: Math.max(1, shel(BH)), door: mkDoor("double") })])];
    case "sinkBase":
      return [row(BH, [mkColumn({ door: mkDoor("double") })])];
    case "cooktopBase": {
      const top = Math.round(BH * 0.2);
      const middle = Math.round(BH * 0.34);
      const drawers = [top, middle, BH - top - middle].map((frontHeight) => mkDrawer(frontHeight, { frontMdf: false }));
      return [row(BH, [mkColumn({ drawers })])];
    }
    case "wall":
      return [row(BH, [mkColumn({ shelves: Math.max(2, shel(BH)) })])];
    case "openWall":
      return [row(BH, [mkColumn({ shelves: Math.max(2, shel(BH)) })])];
    case "base": {
      const top = Math.round(BH * 0.22);
      const middle = Math.round(BH * 0.34);
      const bottom = BH - top - middle;
      const drawers = [top, middle, bottom].map((frontHeight) => mkDrawer(frontHeight, { frontMdf: false }));
      return [row(BH, [mkColumn({ drawers })])];
    }
    case "L":
    case "C":
      return [row(BH, [mkColumn({ shelves: Math.max(1, shel(BH)) })])];
    case "tall": {
      const scale = Math.min(1, BH / 1600);
      const drawerHeights = [300, 300, 600].map((v) => Math.round(v * scale));
      const microwaveH = Math.round(1600 * scale) - drawerHeights.reduce((sum, v) => sum + v, 0);
      const zones = [
        row(drawerHeights[0], [mkColumn({ drawers: [mkDrawer(drawerHeights[0], { frontMdf: false })] })]),
        row(drawerHeights[1], [mkColumn({ drawers: [mkDrawer(drawerHeights[1], { frontMdf: false })] })]),
        row(drawerHeights[2], [mkColumn()]),
        row(microwaveH, [mkColumn()])
      ];
      const storageH = BH - drawerHeights.reduce((sum, v) => sum + v, 0) - microwaveH;
      if (storageH > 0) zones.push(row(storageH, [mkColumn({ shelves: shel(storageH) })]));
      return zones;
    }
    case "fridgeHousing": {
      const applianceH = Math.min(1800, BH);
      const storageH = BH - applianceH;
      const zones = [row(applianceH, [mkColumn()])];
      if (storageH > 0) zones.push(row(storageH, [mkColumn({ shelves: shel(storageH) })]));
      return zones;
    }
    case "cornerBase":
    case "cornerWall":
      return [row(BH, [mkColumn({ shelves: Math.max(1, shel(BH)) })])];
    case "baseDoorFixed": {
      const fixed = Math.min(200, Math.round(BH * 0.24));
      return [row(fixed, [mkColumn()]), row(BH - fixed, [mkColumn({ shelves: Math.max(1, shel(BH - fixed)) })])];
    }
  }
}
function makeCabinet(type, w, h, d, name, settings = DEFAULT_SETTINGS, opts) {
  const meta = TYPE_META[type];
  const W = Math.max(40, Math.round(w));
  const H = Math.max(40, Math.round(h));
  const D = Math.max(40, Math.round(d));
  const allowKick = meta.kick;
  const explicitKick = opts?.kickHeight !== void 0 ? Number.isFinite(opts.kickHeight) && opts.kickHeight > 0 ? Math.round(opts.kickHeight * 10) / 10 : 0 : void 0;
  const hasToeKick = allowKick ? explicitKick !== void 0 ? explicitKick > 0 && opts?.hasToeKick !== false : opts?.hasToeKick === true : false;
  const effectiveKick = hasToeKick ? explicitKick ?? settings.kickHeight : 0;
  return {
    id: uid(),
    name: name.trim() || meta.label,
    type,
    width: W,
    height: H,
    depth: D,
    qty: 1,
    isKitchen: false,
    // kitchen mode is OFF until the user turns it on
    hasToeKick,
    ...explicitKick !== void 0 ? { kickHeight: hasToeKick ? effectiveKick : 0 } : !allowKick ? { kickHeight: 0 } : {},
    hasFronts: false,
    // MDF fronts default OFF on new cabinets
    hasBack: true,
    // When toe kick is OFF, rows fill full cabinet height; otherwise rows fill H - kick.
    rows: defaultRows(type, H, W, { ...settings, kickHeight: effectiveKick }),
    ...DEFAULT_CUTS
  };
}

// src/lib/cornerGeometry.ts
var CORNER_MIN_VERTICES = 3;
var CORNER_STYLE_META = {
  diagonal: {
    id: "diagonal",
    label: "Diagonal",
    shortDesc: "45\xB0 front door, optional back chamfer",
    sidesHint: "5\u20136 sides",
    isBlindBox: false,
    supportsBackChamfer: true,
    defaultHardware: "none"
  },
  lazySusan: {
    id: "lazySusan",
    label: "Lazy Susan",
    shortDesc: "L-corner with bi-fold door & pie tray",
    sidesHint: "6\u20137 sides",
    isBlindBox: false,
    supportsBackChamfer: true,
    defaultHardware: "lazySusanPie"
  },
  magic: {
    id: "magic",
    label: "Magic",
    shortDesc: "90\xB0 L-corner, optional back chamfer",
    sidesHint: "6\u20137 sides",
    isBlindBox: false,
    supportsBackChamfer: true,
    defaultHardware: "magicBasket"
  },
  blindBase: {
    id: "blindBase",
    label: "Blind Base",
    shortDesc: 'Fixed blind panel + 12/15/18" door',
    sidesHint: "4-sided box",
    isBlindBox: true,
    supportsBackChamfer: false,
    defaultHardware: "none"
  },
  leMans: {
    id: "leMans",
    label: "LeMans",
    shortDesc: "Blind box with curved kidney pull-out",
    sidesHint: "4-sided box",
    isBlindBox: true,
    supportsBackChamfer: false,
    defaultHardware: "leMansKidney"
  },
  custom: {
    id: "custom",
    label: "Custom",
    shortDesc: "Free-draw any 3\u201312 sided polygon",
    sidesHint: "3\u201312 sides",
    isBlindBox: false,
    supportsBackChamfer: false,
    defaultHardware: "none"
  }
};
var r1 = (n) => Math.round(n * 10) / 10;
function polygonSignedArea(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}
function polygonArea(pts) {
  return Math.abs(polygonSignedArea(pts));
}
function polygonBounds(pts) {
  if (pts.length === 0) return { minX: 0, minY: 0, maxX: 0, maxY: 0, w: 0, d: 0 };
  let minX = pts[0][0];
  let maxX = pts[0][0];
  let minY = pts[0][1];
  let maxY = pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY, w: r1(maxX - minX), d: r1(maxY - minY) };
}
function normalizeOutline(pts) {
  if (pts.length < 3) return { outline: pts.map(([x, y]) => [r1(x), r1(y)]), w: 0, d: 0 };
  const b = polygonBounds(pts);
  let out = pts.map(([x, y]) => [r1(x - b.minX), r1(y - b.minY)]);
  if (polygonSignedArea(out) < 0) out = out.reverse();
  const b2 = polygonBounds(out);
  return { outline: out, w: b2.w, d: b2.d };
}
function flipOutlineX(pts) {
  const b = polygonBounds(pts);
  const flipped = pts.map(([x, y]) => [r1(b.maxX - (x - b.minX)), r1(y)]);
  return normalizeOutline(flipped).outline;
}
function edgeLengths(pts) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    out.push(r1(Math.hypot(x2 - x1, y2 - y1)));
  }
  return out;
}
function backClearanceToFrontDiag(px, py, W, D, retW, retD) {
  const dx = W - retW;
  const dy = retD - D;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return 0;
  return ((px - retW) * dy - (py - D) * dx) / len;
}
function computeCornerCalcSummary(spec) {
  const isL = spec.style === "lazySusan" || spec.style === "magic";
  const minWall = isL ? 260 : 120;
  const minRet = isL ? 100 : 40;
  const totalLeftMm = Math.max(minWall, Math.round(spec.backLeftMm));
  const totalRightMm = Math.max(minWall, Math.round(spec.backRightMm));
  const retLeftRaw = spec.returnDepthLeftMm ?? spec.returnDepthMm;
  const retRightRaw = spec.returnDepthRightMm ?? spec.returnDepthMm;
  const returnLeftMm = Math.max(minRet, Math.min(totalRightMm - 20, Math.round(retLeftRaw)));
  const returnRightMm = Math.max(minRet, Math.min(totalLeftMm - 20, Math.round(retRightRaw)));
  const rawCutL = spec.backLeftStraightMm !== void 0 ? totalLeftMm - spec.backLeftStraightMm : spec.backChamferMm;
  const rawCutR = spec.backRightStraightMm !== void 0 ? totalRightMm - spec.backRightStraightMm : spec.backChamferMm;
  const maxCutL = isL ? Math.max(0, totalLeftMm - returnRightMm - 20) : Math.max(0, totalLeftMm - 20);
  const maxCutR = isL ? Math.max(0, totalRightMm - returnLeftMm - 20) : Math.max(0, totalRightMm - 20);
  const cutbackLeftMm = Math.max(0, Math.min(maxCutL, Math.round(rawCutL)));
  const cutbackRightMm = Math.max(0, Math.min(maxCutR, Math.round(rawCutR)));
  const straightLeftMm = totalLeftMm - cutbackLeftMm;
  const straightRightMm = totalRightMm - cutbackRightMm;
  const hasBackChamfer = cutbackLeftMm > 0 || cutbackRightMm > 0;
  const autoSide5Mm = r1(Math.hypot(totalRightMm - returnLeftMm, totalLeftMm - returnRightMm));
  const autoSide6Mm = hasBackChamfer ? r1(Math.hypot(cutbackRightMm, cutbackLeftMm)) : 0;
  let diagonalClearanceMm = 999;
  let hasOverlapWarning = false;
  if (!isL && spec.style === "diagonal") {
    const c1 = backClearanceToFrontDiag(0, hasBackChamfer ? cutbackLeftMm : 0, totalRightMm, totalLeftMm, returnLeftMm, returnRightMm);
    const c2 = backClearanceToFrontDiag(hasBackChamfer ? cutbackRightMm : 0, 0, totalRightMm, totalLeftMm, returnLeftMm, returnRightMm);
    diagonalClearanceMm = r1(Math.min(c1, c2));
    hasOverlapWarning = diagonalClearanceMm < 20;
  }
  const sideCount = isL ? hasBackChamfer ? 7 : 6 : spec.style === "diagonal" ? hasBackChamfer ? 6 : 5 : 4;
  return {
    totalLeftMm,
    totalRightMm,
    straightLeftMm,
    straightRightMm,
    cutbackLeftMm,
    cutbackRightMm,
    returnLeftMm,
    returnRightMm,
    hasBackChamfer,
    autoSide5Mm,
    autoSide6Mm,
    diagonalClearanceMm,
    hasOverlapWarning,
    isE3Manual: spec.manualSide3Mm !== void 0 && spec.manualSide3Mm > 0,
    isE6Manual: spec.manualSide6Mm !== void 0 && spec.manualSide6Mm > 0,
    sideCount
  };
}
function buildDiagonalOutline(backLeftMm, backRightMm, returnDepthMm, backChamferMm = 0, opts) {
  const W = Math.max(120, backRightMm);
  const D = Math.max(120, backLeftMm);
  const retW = Math.max(40, Math.min(W - 20, opts?.returnLeftMm ?? returnDepthMm));
  const retD = Math.max(40, Math.min(D - 20, opts?.returnRightMm ?? returnDepthMm));
  const maxCutL = Math.max(0, D - 20);
  const maxCutR = Math.max(0, W - 20);
  const cL = Math.max(0, Math.min(maxCutL, Math.round(opts?.cutbackLeftMm ?? backChamferMm)));
  const cR = Math.max(0, Math.min(maxCutR, Math.round(opts?.cutbackRightMm ?? backChamferMm)));
  const pts = [];
  if (cL > 0 || cR > 0) {
    pts.push([cR, 0], [W, 0], [W, retD], [retW, D], [0, D]);
    if (cL > 0) pts.push([0, cL]);
  } else {
    pts.push([0, 0], [W, 0], [W, retD], [retW, D], [0, D]);
  }
  return normalizeOutline(pts).outline;
}
function buildLCornerOutline(backLeftMm, backRightMm, returnDepthMm, backChamferMm = 0, opts) {
  const W = Math.max(260, backRightMm);
  const D = Math.max(260, backLeftMm);
  const retW = Math.max(100, Math.min(W - 80, opts?.returnLeftMm ?? returnDepthMm));
  const retD = Math.max(100, Math.min(D - 80, opts?.returnRightMm ?? returnDepthMm));
  const maxCutL = Math.max(0, D - retD - 20);
  const maxCutR = Math.max(0, W - retW - 20);
  const cL = Math.max(0, Math.min(maxCutL, Math.round(opts?.cutbackLeftMm ?? backChamferMm)));
  const cR = Math.max(0, Math.min(maxCutR, Math.round(opts?.cutbackRightMm ?? backChamferMm)));
  const pts = [];
  if (cL > 0 || cR > 0) {
    pts.push([cR, 0], [W, 0], [W, retD], [retW, retD], [retW, D], [0, D]);
    if (cL > 0) pts.push([0, cL]);
  } else {
    pts.push([0, 0], [W, 0], [W, retD], [retW, retD], [retW, D], [0, D]);
  }
  return normalizeOutline(pts).outline;
}
function buildRectCornerOutline(widthMm, depthMm) {
  const W = Math.max(200, widthMm);
  const D = Math.max(200, depthMm);
  return [
    [0, 0],
    [W, 0],
    [W, D],
    [0, D]
  ];
}
function buildOutlineFromSpec(spec) {
  const calc = computeCornerCalcSummary(spec);
  let pts;
  switch (spec.style) {
    case "diagonal":
      pts = buildDiagonalOutline(calc.totalLeftMm, calc.totalRightMm, spec.returnDepthMm, spec.backChamferMm, {
        cutbackLeftMm: calc.cutbackLeftMm,
        cutbackRightMm: calc.cutbackRightMm,
        returnLeftMm: calc.returnLeftMm,
        returnRightMm: calc.returnRightMm
      });
      break;
    case "lazySusan":
    case "magic":
      pts = buildLCornerOutline(calc.totalLeftMm, calc.totalRightMm, spec.returnDepthMm, spec.backChamferMm, {
        cutbackLeftMm: calc.cutbackLeftMm,
        cutbackRightMm: calc.cutbackRightMm,
        returnLeftMm: calc.returnLeftMm,
        returnRightMm: calc.returnRightMm
      });
      break;
    case "blindBase":
    case "leMans":
      pts = buildRectCornerOutline(spec.backRightMm, spec.returnDepthMm);
      break;
    case "custom":
      if (spec.customOutline && spec.customOutline.length >= CORNER_MIN_VERTICES) {
        pts = normalizeOutline(spec.customOutline).outline;
      } else {
        pts = buildDiagonalOutline(calc.totalLeftMm, calc.totalRightMm, spec.returnDepthMm, spec.backChamferMm, {
          cutbackLeftMm: calc.cutbackLeftMm,
          cutbackRightMm: calc.cutbackRightMm,
          returnLeftMm: calc.returnLeftMm,
          returnRightMm: calc.returnRightMm
        });
      }
      break;
  }
  if (spec.style !== "custom" && spec.hand === "right") {
    pts = flipOutlineX(pts);
  }
  return pts;
}
function legacyPentagonOutline(w, h, K) {
  return [
    [0, 0],
    [w, 0],
    [w, K],
    [K, h],
    [0, h]
  ];
}
function resolveCornerGeometry(cab) {
  const spec = cab.cornerSpec;
  if (!spec) {
    const W = cab.width;
    const D = cab.depth;
    const K = Math.min(220, Math.round(Math.min(W, D) * 0.32));
    const outline2 = legacyPentagonOutline(W, D, K);
    const Ld = Math.round(Math.hypot(W - K, D - K));
    return {
      isLegacy: true,
      style: "diagonal",
      hand: "left",
      outline: outline2,
      w: W,
      d: D,
      sideCount: 5,
      syncScope: "full",
      doorSegment: { x1: W, y1: K, x2: K, y2: D, widthMm: Ld },
      doorSegment2: null,
      wallEdges: [
        { label: "Back panel R (wall)", lengthMm: W, p1: [0, 0], p2: [W, 0], kind: "structural" },
        { label: "Back panel L (wall)", lengthMm: D, p1: [0, D], p2: [0, 0], kind: "structural" }
      ],
      returnEdges: [],
      edgeRoles: ["structural", "structural", "door", "structural", "structural"],
      hardwareOverlay: "none",
      lazySusanSpindleHole: false,
      blindInfo: null
    };
  }
  const rawOutline = buildOutlineFromSpec(spec);
  const { outline, w, d } = normalizeOutline(rawOutline);
  const lengths = edgeLengths(outline);
  const hand = spec.hand;
  const isBlind = spec.style === "blindBase" || spec.style === "leMans";
  let doorSegment = null;
  let doorSegment2 = null;
  let wallEdges = [];
  let returnEdges = [];
  let edgeRoles = outline.map(() => "door");
  let blindInfo = null;
  const calc = computeCornerCalcSummary(spec);
  if (spec.style === "diagonal") {
    const { cutbackLeftMm: cL, cutbackRightMm: cR, returnLeftMm: retW, returnRightMm: retD } = calc;
    const hasChamfer = cL > 0 || cR > 0;
    if (hand === "left") {
      const p1 = [w, retD];
      const p2 = [retW, d];
      doorSegment = { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], widthMm: Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])) };
      returnEdges = [
        { label: "Side panel e2 (return R)", lengthMm: Math.round(retD), p1: [w, 0], p2: [w, retD], side: "R" },
        { label: "Side panel e4 (return L)", lengthMm: Math.round(retW), p1: [retW, d], p2: [0, d], side: "L" }
      ];
      if (hasChamfer) {
        wallEdges = [
          { label: "Wall panel e1 (back R)", lengthMm: Math.round(w - cR), p1: [cR, 0], p2: [w, 0], kind: "structural", buttDeductT: true },
          { label: "Wall panel e5 (back L)", lengthMm: Math.round(d - cL), p1: [0, d], p2: [0, cL], kind: "structural", buttDeductT: true },
          { label: "Back veneer e6 (chamfer)", lengthMm: Math.round(Math.hypot(cR, cL)), p1: [0, cL], p2: [cR, 0], kind: "backVeneer" }
        ];
        edgeRoles = outline.length === 6 ? ["structural", "structural", "door", "structural", "structural", "backVeneer"] : outline.map((_, i) => i === 2 ? "door" : "structural");
      } else {
        wallEdges = [
          { label: "Back veneer R (wall)", lengthMm: Math.round(w), p1: [0, 0], p2: [w, 0], kind: "backVeneer" },
          { label: "Back veneer L (wall)", lengthMm: Math.round(d), p1: [0, d], p2: [0, 0], kind: "backVeneer" }
        ];
        edgeRoles = ["backVeneer", "structural", "door", "structural", "backVeneer"];
      }
    } else {
      const p1 = [w - retW, d];
      const p2 = [0, retD];
      doorSegment = { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], widthMm: Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])) };
      returnEdges = [
        { label: "Side panel e2 (return L)", lengthMm: Math.round(retD), p1: [0, retD], p2: [0, 0], side: "L" },
        { label: "Side panel e4 (return R)", lengthMm: Math.round(retW), p1: [w, d], p2: [w - retW, d], side: "R" }
      ];
      if (hasChamfer) {
        wallEdges = [
          { label: "Wall panel e1 (back L)", lengthMm: Math.round(w - cR), p1: [0, 0], p2: [w - cR, 0], kind: "structural", buttDeductT: true },
          { label: "Wall panel e5 (back R)", lengthMm: Math.round(d - cL), p1: [w, cL], p2: [w, d], kind: "structural", buttDeductT: true },
          { label: "Back veneer e6 (chamfer)", lengthMm: Math.round(Math.hypot(cR, cL)), p1: [w - cR, 0], p2: [w, cL], kind: "backVeneer" }
        ];
        edgeRoles = outline.length === 6 ? ["structural", "structural", "door", "structural", "structural", "backVeneer"] : outline.map((_, i) => i === 2 ? "door" : "structural");
      } else {
        wallEdges = [
          { label: "Back veneer L (wall)", lengthMm: Math.round(w), p1: [0, 0], p2: [w, 0], kind: "backVeneer" },
          { label: "Back veneer R (wall)", lengthMm: Math.round(d), p1: [w, 0], p2: [w, d], kind: "backVeneer" }
        ];
        edgeRoles = ["backVeneer", "structural", "door", "structural", "backVeneer"];
      }
    }
  } else if (spec.style === "lazySusan" || spec.style === "magic") {
    const { cutbackLeftMm: cL, cutbackRightMm: cR, returnLeftMm: retW, returnRightMm: retD } = calc;
    const hasChamfer = cL > 0 || cR > 0;
    if (hand === "left") {
      doorSegment = { x1: w, y1: retD, x2: retW, y2: retD, widthMm: Math.round(w - retW) };
      doorSegment2 = { x1: retW, y1: retD, x2: retW, y2: d, widthMm: Math.round(d - retD) };
      returnEdges = [
        { label: "Side panel e2 (return R)", lengthMm: Math.round(retD), p1: [w, 0], p2: [w, retD], side: "R" },
        { label: "Side panel e4 (return L)", lengthMm: Math.round(retW), p1: [retW, d], p2: [0, d], side: "L" }
      ];
      if (hasChamfer) {
        wallEdges = [
          { label: "Wall panel e1 (back R)", lengthMm: Math.round(w - cR), p1: [cR, 0], p2: [w, 0], kind: "structural", buttDeductT: true },
          { label: "Wall panel e5 (back L)", lengthMm: Math.round(d - cL), p1: [0, d], p2: [0, cL], kind: "structural", buttDeductT: true },
          { label: "Back veneer (chamfer)", lengthMm: Math.round(Math.hypot(cR, cL)), p1: [0, cL], p2: [cR, 0], kind: "backVeneer" }
        ];
        edgeRoles = outline.length === 7 ? ["structural", "structural", "door", "door", "structural", "structural", "backVeneer"] : outline.map((_, i) => i === 2 || i === 3 ? "door" : "structural");
      } else {
        wallEdges = [
          { label: "Back veneer R (wall)", lengthMm: Math.round(w), p1: [0, 0], p2: [w, 0], kind: "backVeneer" },
          { label: "Back veneer L (wall)", lengthMm: Math.round(d), p1: [0, d], p2: [0, 0], kind: "backVeneer" }
        ];
        edgeRoles = ["backVeneer", "structural", "door", "door", "structural", "backVeneer"];
      }
    } else {
      const ix = w - retW;
      doorSegment = { x1: ix, y1: retD, x2: 0, y2: retD, widthMm: Math.round(ix) };
      doorSegment2 = { x1: ix, y1: d, x2: ix, y2: retD, widthMm: Math.round(d - retD) };
      returnEdges = [
        { label: "Side panel e2 (return L)", lengthMm: Math.round(retD), p1: [0, retD], p2: [0, 0], side: "L" },
        { label: "Side panel e4 (return R)", lengthMm: Math.round(retW), p1: [w, d], p2: [ix, d], side: "R" }
      ];
      if (hasChamfer) {
        wallEdges = [
          { label: "Wall panel e1 (back L)", lengthMm: Math.round(w - cR), p1: [0, 0], p2: [w - cR, 0], kind: "structural", buttDeductT: true },
          { label: "Wall panel e5 (back R)", lengthMm: Math.round(d - cL), p1: [w, cL], p2: [w, d], kind: "structural", buttDeductT: true },
          { label: "Back veneer (chamfer)", lengthMm: Math.round(Math.hypot(cR, cL)), p1: [w - cR, 0], p2: [w, cL], kind: "backVeneer" }
        ];
        edgeRoles = outline.length === 7 ? ["structural", "structural", "door", "door", "structural", "structural", "backVeneer"] : outline.map((_, i) => i === 2 || i === 3 ? "door" : "structural");
      } else {
        wallEdges = [
          { label: "Back veneer L (wall)", lengthMm: Math.round(w), p1: [0, 0], p2: [w, 0], kind: "backVeneer" },
          { label: "Back veneer R (wall)", lengthMm: Math.round(d), p1: [w, 0], p2: [w, d], kind: "backVeneer" }
        ];
        edgeRoles = ["backVeneer", "structural", "door", "door", "structural", "backVeneer"];
      }
    }
  } else if (isBlind) {
    const fillerMm = Math.max(0, Math.round(spec.fillerMm ?? 50));
    const doorOpeningMm = Math.max(200, Math.min(w - fillerMm - 100, Math.round(spec.doorOpeningMm ?? (spec.style === "leMans" ? 457 : 381))));
    const blindPanelMm = Math.max(100, Math.round(w - doorOpeningMm - fillerMm));
    blindInfo = { blindPanelMm, doorOpeningMm, fillerMm };
    if (hand === "left") {
      doorSegment = { x1: blindPanelMm + fillerMm, y1: d, x2: w, y2: d, widthMm: doorOpeningMm };
    } else {
      doorSegment = { x1: 0, y1: d, x2: doorOpeningMm, y2: d, widthMm: doorOpeningMm };
    }
    wallEdges = [
      { label: "Back veneer (wall)", lengthMm: Math.round(w), p1: [0, 0], p2: [w, 0], kind: "backVeneer" }
    ];
    returnEdges = [
      { label: "Side panel L", lengthMm: Math.round(d), p1: [0, d], p2: [0, 0], side: "L" },
      { label: "Side panel R", lengthMm: Math.round(d), p1: [w, 0], p2: [w, d], side: "R" }
    ];
    edgeRoles = ["backVeneer", "structural", "door", "structural"];
  } else {
    wallEdges = outline.map((p1, i) => ({
      label: `Edge ${i + 1}`,
      lengthMm: Math.round(lengths[i]),
      p1,
      p2: outline[(i + 1) % outline.length],
      kind: i < 2 ? "structural" : "backVeneer"
    }));
    edgeRoles = outline.map((_, i) => i < 2 ? "structural" : "door");
    let bestIdx = 0;
    let bestScore = -1;
    for (let i = 0; i < outline.length; i++) {
      const p1 = outline[i];
      const p2 = outline[(i + 1) % outline.length];
      const midY = (p1[1] + p2[1]) / 2;
      const len = lengths[i];
      const score = midY * 2 + len * 0.4;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    const dp1 = outline[bestIdx];
    const dp2 = outline[(bestIdx + 1) % outline.length];
    doorSegment = { x1: dp1[0], y1: dp1[1], x2: dp2[0], y2: dp2[1], widthMm: Math.round(lengths[bestIdx]) };
  }
  return {
    isLegacy: false,
    style: spec.style,
    hand,
    outline,
    w,
    d,
    sideCount: outline.length,
    syncScope: spec.syncScope ?? "full",
    doorSegment,
    doorSegment2,
    wallEdges,
    returnEdges,
    edgeRoles,
    hardwareOverlay: spec.hardwareOverlay ?? CORNER_STYLE_META[spec.style].defaultHardware,
    lazySusanSpindleHole: Boolean(spec.lazySusanSpindleHole && spec.style === "lazySusan"),
    blindInfo
  };
}
function offsetPolygonEdgesInward(pts, edgeInsets) {
  const n = pts.length;
  if (n < 3) return pts.map(([x, y]) => [r1(x), r1(y)]);
  const areaSign = polygonSignedArea(pts) >= 0 ? 1 : -1;
  const lines = [];
  for (let i = 0; i < n; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % n];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    const inset = Math.max(0, edgeInsets[i] ?? 0);
    const nx = -dy / len * areaSign;
    const ny = dx / len * areaSign;
    lines.push({
      px: x1 + nx * inset,
      py: y1 + ny * inset,
      dx: dx / len,
      dy: dy / len,
      inset
    });
  }
  const m = lines.length;
  if (m < 3) return pts.map(([x, y]) => [r1(x), r1(y)]);
  const result = [];
  for (let i = 0; i < m; i++) {
    const l1 = lines[(i - 1 + m) % m];
    const l2 = lines[i];
    const denom = l1.dx * l2.dy - l1.dy * l2.dx;
    if (Math.abs(denom) < 1e-5) {
      result.push([r1(l2.px), r1(l2.py)]);
    } else {
      const t = ((l2.px - l1.px) * l2.dy - (l2.py - l1.py) * l2.dx) / denom;
      let ix = l1.px + t * l1.dx;
      let iy = l1.py + t * l1.dy;
      const localMax = Math.max(l1.inset, l2.inset, 1) * 4;
      const orig = pts[i % n];
      const dist = Math.hypot(ix - orig[0], iy - orig[1]);
      if (dist > localMax && localMax > 0) {
        const s = localMax / dist;
        ix = orig[0] + (ix - orig[0]) * s;
        iy = orig[1] + (iy - orig[1]) * s;
      }
      result.push([r1(ix), r1(iy)]);
    }
  }
  if (polygonArea(result) < polygonArea(pts) * 0.1 || polygonSignedArea(result) * areaSign <= 0) {
    return pts.map(([x, y]) => [r1(x), r1(y)]);
  }
  return result;
}
function buildLazySusanTrayPath(w, d, retDepth, hand) {
  const cx = hand === "left" ? Math.round(retDepth * 0.72) : Math.round(w - retDepth * 0.72);
  const cy = Math.round(retDepth * 0.72);
  const r = Math.max(80, Math.round(Math.min(retDepth * 0.62, Math.min(w, d) * 0.38)));
  const startAng = hand === "left" ? Math.PI * 0.5 : 0;
  const endAng = hand === "left" ? 0 : Math.PI * 0.5;
  const sx = cx + Math.cos(startAng) * r;
  const sy = cy + Math.sin(startAng) * r;
  const ex = cx + Math.cos(endAng) * r;
  const ey = cy + Math.sin(endAng) * r;
  const path = `M ${r1(cx)} ${r1(cy)} L ${r1(sx)} ${r1(sy)} A ${r1(r)} ${r1(r)} 0 1 1 ${r1(ex)} ${r1(ey)} Z`;
  return { cx, cy, r, d: path };
}

// src/lib/model.ts
var hasKick = (c, S) => {
  if (typeof c === "string") return TYPE_META[c].kick;
  if (c.hasToeKick !== true || !TYPE_META[c.type].kick) return false;
  if (typeof c.kickHeight === "number" && Number.isFinite(c.kickHeight)) return c.kickHeight > 0;
  return S ? S.kickHeight > 0 : true;
};
var kickH = (c, S) => {
  if (!hasKick(c, S)) return 0;
  if (typeof c.kickHeight === "number" && Number.isFinite(c.kickHeight)) {
    return Math.max(0, Math.round(c.kickHeight * 10) / 10);
  }
  return Math.max(0, S.kickHeight);
};
var boxHeight = (c, S) => c.height - kickH(c, S);
var NARROW_EMPTY_CABINET_WIDTH_MM = 200;
var DEFAULT_STRETCHER_RAIL_DEPTH_MM = 100;
var DEFAULT_SINK_RAIL_DEPTH_MM = 80;
var isNarrowEmptyCabinet = (c) => Number.isFinite(c.width) && c.width < NARROW_EMPTY_CABINET_WIDTH_MM || Number.isFinite(c.depth) && c.depth < NARROW_EMPTY_CABINET_WIDTH_MM;
var effectiveHasBack = (c) => c.hasBack !== false && !isNarrowEmptyCabinet(c);
function resolveCabinetBackPlan(cab, S, opts) {
  if (!effectiveHasBack(cab)) {
    return { mode: "none", totalDivisions: 0, enabledDivisions: 0, panels: [], disabledBounds: [], isFullBack: false };
  }
  const T = S.bodyThk;
  const method = resolveCabinetMethod(cab, S);
  const boxIndex = opts?.boxIndex ?? 0;
  const BH = opts?.boxH ?? boxHeight(cab, S);
  const joint = solveCarcassJoints(cab, S, method, BH, frontThk(cab, S), backThkOf(cab, S));
  const insideW = Math.max(0, joint.insideW);
  const innerH = Math.max(0, BH - 2 * T);
  const rows = opts?.boxRows ?? cab.rows;
  const leaves = [];
  const walkCols = (cols, areaX, areaW, areaY, areaH, prefix, parentEnabled) => {
    const lays = columnLayoutIn(areaW, cols, S);
    lays.forEach((lay, ci) => {
      const col = lay.col;
      const enabled = parentEnabled && col.hasBack !== false;
      const label = lays.length > 1 ? `${prefix}C${ci + 1}` : prefix;
      const bx0 = areaX + lay.x;
      const bx1 = bx0 + lay.w;
      const nestedRows = col.rows ?? [];
      if (nestedRows.length > 0) {
        const total = nestedRows.reduce((sum, rr) => sum + rr.h, 0) || 1;
        let sy = areaY;
        nestedRows.forEach((sub, si) => {
          const subH = sub.h / total * areaH;
          walkCols(sub.columns, bx0, lay.w, sy, subH, `${label}.${si + 1}`, enabled);
          sy += subH;
        });
        return;
      }
      leaves.push({
        id: col.id,
        label,
        x0: bx0,
        x1: bx1,
        y0: areaY,
        y1: areaY + areaH,
        enabled
      });
    });
  };
  let curY = 0;
  const rowsSum = rows.reduce((sum, rr) => sum + rr.h, 0);
  rows.forEach((row2, ri) => {
    const rh = rowsSum > 0 && innerH > 0 ? row2.h / rowsSum * innerH : row2.h;
    walkCols(row2.columns, 0, insideW, curY, rh, `R${ri + 1}`, true);
    curY += rh;
  });
  const totalDivisions = leaves.length;
  const enabledLeaves = leaves.filter((b) => b.enabled);
  const disabledLeaves = leaves.filter((b) => !b.enabled);
  if (totalDivisions === 0 || enabledLeaves.length === totalDivisions) {
    return {
      mode: "full",
      totalDivisions,
      enabledDivisions: enabledLeaves.length,
      panels: [],
      disabledBounds: [],
      isFullBack: true
    };
  }
  if (enabledLeaves.length === 0) {
    return {
      mode: "none",
      totalDivisions,
      enabledDivisions: 0,
      panels: [],
      disabledBounds: disabledLeaves.map((b) => ({
        id: b.id,
        label: b.label,
        x0: b.x0,
        x1: b.x1,
        y0: b.y0,
        y1: b.y1,
        dispX: T + b.x0,
        dispY: T + b.y0,
        dispW: Math.max(10, b.x1 - b.x0),
        dispH: Math.max(10, b.y1 - b.y0)
      })),
      isFullBack: false
    };
  }
  const eps = 0.75;
  const panels = enabledLeaves.map((b) => {
    const atOuterLeft = b.x0 <= eps;
    const atOuterRight = b.x1 >= insideW - eps;
    const atOuterBottom = b.y0 <= eps;
    const atOuterTop = b.y1 >= innerH - eps;
    let extL = 0;
    let extR = 0;
    let extB = 0;
    let extT = 0;
    if (joint.backMode === "applied") {
      extL = atOuterLeft ? Math.max(0, T - 1) : T / 2;
      extR = atOuterRight ? Math.max(0, T - 1) : T / 2;
      extB = atOuterBottom ? Math.max(0, T - 1) : T / 2;
      extT = atOuterTop ? Math.max(0, T - 1) : T / 2;
    } else if (joint.backMode === "grooved" || joint.backMode === "rabbeted") {
      const gExt = Math.max(0, joint.grooveDepthMm - 0.5);
      extL = atOuterLeft ? gExt : T / 2;
      extR = atOuterRight ? gExt : T / 2;
      extB = atOuterBottom ? gExt : T / 2;
      extT = atOuterTop ? gExt : T / 2;
    } else {
      extL = -0.5;
      extR = -0.5;
      extB = -0.5;
      extT = -0.5;
    }
    const dispX = T + b.x0 - extL;
    const dispY = T + b.y0 - extB;
    const w = Math.max(20, Math.round((b.x1 - b.x0 + extL + extR) * 10) / 10);
    const h = Math.max(20, Math.round((b.y1 - b.y0 + extB + extT) * 10) / 10);
    return {
      id: b.id,
      label: b.label,
      boxIndex,
      x0: b.x0,
      x1: b.x1,
      y0: b.y0,
      y1: b.y1,
      w,
      h,
      atOuterLeft,
      atOuterRight,
      atOuterBottom,
      atOuterTop,
      dispX,
      dispY,
      dispW: w,
      dispH: h
    };
  });
  return {
    mode: "partial",
    totalDivisions,
    enabledDivisions: enabledLeaves.length,
    panels,
    disabledBounds: disabledLeaves.map((b) => ({
      id: b.id,
      label: b.label,
      x0: b.x0,
      x1: b.x1,
      y0: b.y0,
      y1: b.y1,
      dispX: T + b.x0,
      dispY: T + b.y0,
      dispW: Math.max(10, b.x1 - b.x0),
      dispH: Math.max(10, b.y1 - b.y0)
    })),
    isFullBack: false
  };
}
var resolvedTopRailDepth = (c) => typeof c.topRailDepth === "number" && Number.isFinite(c.topRailDepth) && c.topRailDepth > 0 ? c.topRailDepth : c.boxType === "sink" ? DEFAULT_SINK_RAIL_DEPTH_MM : DEFAULT_STRETCHER_RAIL_DEPTH_MM;
var resolvedBottomRailDepth = (c) => typeof c.bottomRailDepth === "number" && Number.isFinite(c.bottomRailDepth) && c.bottomRailDepth > 0 ? c.bottomRailDepth : DEFAULT_STRETCHER_RAIL_DEPTH_MM;
function kitchenHiddenDeductMm(dr, drawerSettings) {
  if (!dr.hidden) return 0;
  return dr.hiddenDeductMode === "half" ? 25 : drawerSettings.kitchenDrawerHiddenExtra ?? 50;
}
var backThkOf = (c, S) => effectiveHasBack(c) && c.backMaterial === "plywood" ? S.bodyThk : S.backThk;
function effectiveCarcassDepth(c, _S) {
  return Math.max(40, c.depth);
}
var LINEAR_SLOT_OVERHANG_MM = 3;
function frontThk(c, S) {
  for (const r of c.rows) for (const col of r.columns) if (col.door) {
    const d = col.door;
    if (d.material === "glass") return S.glassThk;
    return d.material === "mdf" ? d.mdfThk || S.mdfThk : S.bodyThk;
  }
  return S.mdfThk;
}
var isCorner = (t) => t === "cornerBase" || t === "cornerWall";
var isNotched = (t) => t === "L" || t === "C";
var stackOn = (c) => Array.isArray(c.stack) && c.stack.length >= 2 && c.stack.every((h) => h > 0);
var stackedHeights = (c) => stackOn(c) ? c.stack : [];
function sidePanelOutline(cab, BH, depth) {
  const D = depth ?? cab.depth;
  if (cab.type === "L") {
    const cw = Math.min(Math.max(0, cab.lCutW), D - 10);
    const ch = Math.min(Math.max(0, cab.lCutH), BH - 10);
    if (cw <= 0 || ch <= 0) return rectOutline(D, BH);
    return [
      [0, 0],
      [D, 0],
      [D, BH - ch],
      [D - cw, BH - ch],
      [D - cw, BH],
      [0, BH]
    ];
  }
  if (cab.type === "C") {
    const cw = Math.min(Math.max(0, cab.cCutW), D - 10);
    const th = Math.min(Math.max(0, cab.cCutTopH), BH - 10);
    const mh = Math.max(0, cab.cCutMidH);
    const m0 = Math.max(0, cab.cCutOffsetFromBottom);
    const m1 = Math.min(m0 + mh, BH - th - 10);
    if (cw <= 0) return rectOutline(D, BH);
    const pts = [[0, 0], [D, 0]];
    if (mh > 0 && m1 > m0) pts.push([D, m0], [D - cw, m0], [D - cw, m1], [D, m1]);
    if (th > 0) pts.push([D, BH - th], [D - cw, BH - th], [D - cw, BH]);
    else pts.push([D, BH]);
    pts.push([0, BH]);
    return pts;
  }
  return rectOutline(D, BH);
}
var rectOutline = (w, h) => [
  [0, 0],
  [w, 0],
  [w, h],
  [0, h]
];
var pentagonOutline = (w, h, K) => [
  [0, 0],
  [w, 0],
  [w, K],
  [K, h],
  [0, h]
];
var mirrorOutline = (pts, w) => pts.map(([x, y]) => [w - x, y]).reverse();
function columnLayoutIn(innerW, cols, S) {
  const T = S.bodyThk;
  const n = cols.length;
  if (n === 0) return [];
  const dividers = (n - 1) * T;
  const avail = Math.max(40, innerW - dividers);
  const fixed = cols.reduce((a, c) => a + (c.width > 0 ? c.width : 0), 0);
  const flexCount = cols.filter((c) => c.width <= 0).length;
  const flexW = flexCount > 0 ? Math.max(40, (avail - fixed) / flexCount) : 0;
  let x = 0;
  return cols.map((c, i) => {
    const w = c.width > 0 ? c.width : flexW;
    const item = { col: c, x, w, first: i === 0, last: i === n - 1 };
    x += w + T;
    return item;
  });
}
function columnLayout(cab, row2, S) {
  return columnLayoutIn(cab.width - 2 * S.bodyThk, row2.columns ?? [], S);
}
function coverThk(cv, S) {
  const mat = cv.mat ?? "mdf";
  return Number.isFinite(cv.thk) && cv.thk > 0 ? cv.thk : mat === "mdf" ? S.mdfThk : S.bodyThk;
}
var coverW0 = (cab, cv) => Number.isFinite(cv.w) && cv.w > 0 ? cv.w : cv.side === "T" || cv.side === "B" ? cab.width : cab.depth;
var coverH0 = (cab, cv) => Number.isFinite(cv.h) && cv.h > 0 ? cv.h : cv.side === "T" || cv.side === "B" ? cab.depth : cab.height;
var coverLeftThk = (cab, S, covers = cab.covers ?? []) => {
  const l = covers.find((c) => c.side === "L");
  return l ? coverThk(l, S) : 0;
};
var coverRightThk = (cab, S, covers = cab.covers ?? []) => {
  const r = covers.find((c) => c.side === "R");
  return r ? coverThk(r, S) : 0;
};
var coverSpanWidth = (cab, S, covers = cab.covers ?? []) => Math.round((cab.width + coverLeftThk(cab, S, covers) + coverRightThk(cab, S, covers)) * 10) / 10;
function coverPanelDims(cab, S, cv, covers = cab.covers ?? []) {
  const thk = coverThk(cv, S);
  const w0 = coverW0(cab, cv);
  const w = cv.side === "T" || cv.side === "B" ? Math.max(Math.max(5, w0), coverSpanWidth(cab, S, covers)) : Math.max(5, w0);
  return { w: Math.round(w * 10) / 10, h: Math.max(5, Math.round(coverH0(cab, cv) * 10) / 10), thk };
}
function columnFaceWidth(_cab, lay, S) {
  const T = S.bodyThk;
  return lay.w + (lay.first ? T : T / 2) + (lay.last ? T : T / 2);
}
function methodDefaultProfileId(dr, S, cab) {
  if (dr.profileId) return dr.profileId;
  if (!cab) return void 0;
  const methodProfId = resolveCabinetMethod(cab, S).defaultDrawerProfileId;
  if (methodProfId && methodProfId !== UNIVERSAL_PROFILE_ID) return methodProfId;
  return void 0;
}
function drawerProfileOf(dr, S, cab) {
  const effectiveId = methodDefaultProfileId(dr, S, cab);
  if (effectiveId) {
    const liveProfile = S.drawerProfiles?.find((profile) => profile.id === effectiveId);
    if (liveProfile) return liveProfile;
    if (dr.profileSnapshot?.id === effectiveId) return dr.profileSnapshot;
  }
  return resolveDrawerProfile(effectiveId, S);
}
function drawerSettingsFor(drawer, S, isKitchen = false, cab) {
  const effectiveId = methodDefaultProfileId(drawer, S, cab);
  const profile = drawerProfileOf(drawer, S, cab);
  const length = Math.round(drawer.slideDepthCm);
  const sharedKitchenLength = isKitchen && (length === 45 || length === 50);
  const key = String(sharedKitchenLength ? 50 : length);
  const params = sharedKitchenLength ? { ...profile.parametersByLength?.["45"], ...profile.parametersByLength?.["50"] } : profile.parametersByLength?.[key] ?? {};
  const pattern = effectiveId ? params.holePatternX : void 0;
  return {
    ...S,
    ...params,
    drawerBoxBackDeduct: params.drawerBoxBackDeduct ?? profile.boxBackDeductByLength?.[key] ?? profile.boxBackDeduct ?? S.drawerBoxBackDeduct,
    drawerBoxDepthFix: params.drawerBoxDepthFix ?? profile.boxDepthFixByLength?.[key] ?? profile.boxDepthFix ?? S.drawerBoxDepthFix,
    slideHolePatterns: pattern ? { ...S.slideHolePatterns, [key]: pattern } : S.slideHolePatterns
  };
}
function drawerBoxDims(faceW, drawer, S, cab) {
  const drawerSettings = drawerSettingsFor(drawer, S, false, cab);
  const slideMm = drawer.slideDepthCm * 10;
  const prof = drawerProfileOf(drawer, S, cab);
  const backDeduct = drawer.boxBackDeductOverride ?? drawerSettings.drawerBoxBackDeduct;
  const depthFix = drawer.boxDepthFixOverride ?? drawerSettings.drawerBoxDepthFix;
  const boxW = Math.max(drawerSettings.drawerBoxMinWidth, faceW - S.bodyThk - backDeduct - (drawer.hidden ? drawerSettings.drawerBoxHiddenExtra : 0));
  const boxD = Math.max(drawerSettings.drawerBoxMinDepth, slideMm - depthFix);
  const sideH = Math.max(drawerSettings.drawerSideMinHeight, drawer.frontHeight - drawerSettings.drawerSideHeightDeduct);
  const fbH = Math.max(drawerSettings.drawerFrontBackMinHeight, sideH - drawerSettings.drawerFrontBackHeightDeduct);
  return { slideMm, boxW, boxD, sideH, fbH, backDeduct, profile: prof };
}
function drawerHoleHeights(drawers, S, cab) {
  let cum = 0;
  return drawers.map((d, i) => {
    const drawerSettings = d.slideDepthCm ? drawerSettingsFor(d, S, false, cab) : S;
    const yStart = drawerSettings.drawerHoleYStart ?? FIRST_DRAWER_HOLE_HEIGHT;
    const yStep = drawerSettings.drawerHoleYStep ?? DRAWER_HEIGHT_INCREMENT;
    const y = i === 0 ? yStart : yStep + cum;
    cum += d.frontHeight;
    return y;
  });
}
function kitchenHoleHeights(drawers, S, cab) {
  const n = drawers.length;
  const hasManualLast = drawers.some((d) => d.isLastDrawer !== void 0);
  const lastIndex = hasManualLast ? drawers.findIndex((d) => d.isLastDrawer === true) : n - 1;
  let cum = 0;
  return drawers.map((d, i) => {
    const drawerSettings = d.slideDepthCm ? drawerSettingsFor(d, S, true, cab) : S;
    const start = drawerSettings.kitchenHoleYStart ?? KITCHEN_FIRST_HOLE_Y;
    const last = drawerSettings.kitchenHoleLastOffset ?? KITCHEN_LAST_DRAWER_OFFSET;
    const y = i === lastIndex ? cum + last : i === 0 ? start : start + cum;
    cum += d.frontHeight;
    return y;
  });
}
function autoDrawerHoleY(drawers, isKitchen, i, S, cab) {
  const ys = isKitchen ? kitchenHoleHeights(drawers, S, cab) : drawerHoleHeights(drawers, S, cab);
  return ys[Math.min(i, Math.max(0, ys.length - 1))];
}
function effectiveDrawerHoleY(dr, drawers, isKitchen, i, S, cab) {
  return typeof dr.yOffset === "number" && Number.isFinite(dr.yOffset) ? dr.yOffset : autoDrawerHoleY(drawers, isKitchen, i, S, cab);
}
function drawerBank(col, rowH, S) {
  const h = col.drawers.reduce((a, d) => a + d.frontHeight, 0);
  if (h <= 0) return { y: 0, h: 0 };
  void S;
  const align = col.drawerAlign ?? "bottom";
  const maxY = Math.max(0, rowH - h);
  const y = align === "top" ? maxY : align === "custom" ? Math.min(Math.max(0, col.drawerOffsetY ?? 0), maxY) : 0;
  return { y, h };
}
function resolveSlidePatternX(dr, isKitchen, S, cab) {
  if (dr.holePatternX && dr.holePatternX.length) return dr.holePatternX;
  const dCm = Math.round(dr.slideDepthCm);
  const key = String(dCm);
  const effectiveId = methodDefaultProfileId(dr, S, cab);
  if (effectiveId) {
    const profile = drawerProfileOf(dr, S, cab);
    let profileKey = key;
    if (isKitchen && (dCm === 45 || dCm === 50)) {
      profileKey = profile.parametersByLength?.["50"]?.holePatternX || profile.holePatterns["50"] ? "50" : "45";
    }
    const pat = profile.parametersByLength?.[profileKey]?.holePatternX ?? profile.holePatterns[profileKey];
    if (pat && pat.length) return pat;
  }
  const pats = normalizeSlidePatterns(S.slideHolePatterns);
  if (isKitchen && (dCm === 45 || dCm === KITCHEN_SLIDE_CM)) return pats["kitchen"] ?? KITCHEN_SLIDE_PATTERN;
  return pats[String(dCm)] ?? getDrawerHolePattern(dCm);
}
function doorDims(faceW, rowH, door, S) {
  const hAuto = door.style === "inset" ? rowH - 2 * (S.bodyThk + S.doorGap) : rowH - 2 * S.doorGap;
  const h = door.hOverride && door.hOverride > 0 ? Math.max(50, door.hOverride) : hAuto;
  const insetTotal = faceW - 2 * (S.bodyThk + S.doorGap);
  const overlayTotal = faceW - 2 * S.doorGap;
  const totalAuto = door.style === "inset" ? insetTotal : overlayTotal;
  const leafWAutoSingle = totalAuto;
  const leafWAutoDouble = (totalAuto - DOOR_GAP_BETWEEN_DOUBLE) / 2;
  const leafWAutoSliding = leafWAutoDouble + 20;
  const applyWOverride = (autoW) => door.wOverride && door.wOverride > 0 ? Math.max(50, door.wOverride) : autoW;
  if (door.style === "inset") {
    if (door.type === "double" || door.type === "sliding") {
      const autoW = door.type === "sliding" ? leafWAutoSliding : leafWAutoDouble;
      return { w: applyWOverride(autoW), h, count: 2, wAuto: autoW, hAuto };
    }
    return { w: applyWOverride(leafWAutoSingle), h, count: 1, wAuto: leafWAutoSingle, hAuto };
  }
  if (door.type === "double") return { w: applyWOverride(leafWAutoDouble), h, count: 2, wAuto: leafWAutoDouble, hAuto };
  if (door.type === "sliding") return { w: applyWOverride(leafWAutoSliding), h, count: 2, wAuto: leafWAutoSliding, hAuto };
  return { w: applyWOverride(leafWAutoSingle), h, count: 1, wAuto: leafWAutoSingle, hAuto };
}
function doorMaterial(door, S) {
  if (door.material === "glass") return { mat: "mdf", thk: S.glassThk };
  return door.material === "mdf" ? { mat: "mdf", thk: S.mdfThk } : { mat: "plywood", thk: S.bodyThk };
}
function effectiveHingeCount(door, leafH) {
  if (door.type === "sliding" || door.material === "poly") return 0;
  return Math.max(1, Math.min(6, door.hingeCount ?? doorHingeCount(leafH)));
}
var mdfBanded = (S, finish) => (finish ?? S.mdfFinish) === "oak";
var mdfBand = (S, finish) => mdfBanded(S, finish) ? { top: true, bottom: true, left: true, right: true } : {};
var columnHasDrawers = (c) => c.drawers.length > 0;
function generateCabinetParts(cab, S) {
  const T = S.bodyThk;
  const parts = [];
  const cabinetPly = plyMaterialOf(S, cab);
  const method = resolveCabinetMethod(cab, S);
  const mk = (p) => {
    const partPly = p.material === "plywood" ? plyMaterialById(S, p.matId ?? cabinetPly.id) : null;
    const part = {
      cabId: cab.id,
      // cut list shows the cabinet size appended to the name (e.g. Base-01_600x720)
      cabName: `${cab.name}_${Math.round(cab.width)}x${Math.round(cab.height)}`,
      qty: 1,
      band: {},
      holes: [],
      grooves: [],
      shape: "rect",
      outline: [],
      note: "",
      edgeThicknessMm: method.edgeThicknessMm,
      ...p,
      // every plywood part carries the cabinet's plywood material id (same
      // thickness — the material only differs in name/color) so the cut list,
      // nesting and DXF can group them per material. An explicit p.matId wins
      // (the toe kick uses it to always come from the DEFAULT plywood).
      matId: p.matId !== void 0 ? p.matId : p.material === "plywood" ? cabinetPly.id : void 0,
      grain: p.material === "plywood" ? partPly?.solid !== true && (p.grain ?? true) : p.grain ?? false,
      w: Math.max(5, Math.round(p.w * 10) / 10),
      h: Math.max(5, Math.round(p.h * 10) / 10)
    };
    const axis = part.panelKey?.startsWith("side-") || part.panelKey?.startsWith("upright:") ? "depth-w" : part.panelKey === "top" || part.panelKey === "bottom" || part.panelKey?.startsWith("shelf:") || part.panelKey?.startsWith("row:") ? "depth-h" : "none";
    const resolved = applyPanelOverrideToPart(part, cab, method, axis);
    parts.push(resolved);
    return resolved;
  };
  if (isCorner(cab.type)) buildCorner(cab, S, mk, T);
  else if (stackOn(cab)) buildStackedBody(cab, S, mk, T);
  else buildBody(cab, S, mk, T);
  (cab.covers ?? []).forEach((cv) => {
    const mat = cv.mat ?? "mdf";
    const dims = coverPanelDims(cab, S, cv);
    const thk = dims.thk;
    const w = dims.w;
    const h = dims.h;
    const label = cv.side === "L" ? "Left" : cv.side === "R" ? "Right" : cv.side === "T" ? "Top" : "Bottom";
    const tB = cv.side === "T" || cv.side === "B";
    const finish = mat === "mdf" ? cv.finish ?? S.mdfFinish : "white";
    const matId = mat === "plywood" ? cv.matId ?? plyMaterialOf(S, cab).id : void 0;
    const matName = mat === "mdf" ? finish === "oak" ? `MDF oak ${thk}mm` : `MDF white ${thk}mm` : `plywood ${thk}mm`;
    const spanNote = tB ? ` \xB7 spans cabinet ${Math.round(cab.width)} + L/R covers \u2192 ${Math.round(w)} (centered)` : "";
    mk({
      name: `Cover panel ${label}`,
      w,
      h,
      material: mat,
      thickness: thk,
      matId,
      band: mat === "plywood" ? { top: true, bottom: true, left: true, right: true } : mdfBand(S, finish),
      grain: mat === "plywood" || finish === "oak",
      noRotate: tB,
      note: `cover ${label.toLowerCase()} \xB7 ${matName}${spanNote} \xB7 ${mat === "plywood" || finish === "oak" ? "banding: LWLW" : "white MDF \xB7 no banding"}`
    });
  });
  for (const part of parts) {
    const cutouts = (cab.cutouts ?? []).filter(
      (cutout) => cutout.partName === part.name && Math.abs(cutout.partW - part.w) < 0.05 && Math.abs(cutout.partH - part.h) < 0.05
    );
    if (cutouts.length) {
      part.cutouts = cutouts.map(({ id, shape, x, y, width, height, diameter, label }) => ({
        id,
        shape,
        x,
        y,
        width,
        height,
        diameter,
        label
      }));
    }
  }
  if (cab.qty > 1) parts.forEach((p) => p.qty *= cab.qty);
  return parts;
}
function fullDoorColumns(cab) {
  const cols = /* @__PURE__ */ new Set();
  cab.rows.forEach((r) => {
    r.columns.forEach((c, ci) => {
      if (c.door && c.door.full) cols.add(ci);
    });
  });
  return cols;
}
function buildBody(cab, S, mk, T) {
  const kick = kickH(cab, S);
  const BH = cab.height - kick;
  const cabinetPly = plyMaterialOf(S, cab);
  const W = cab.width;
  const method = resolveCabinetMethod(cab, S);
  const customMethod = methodUsesCustomGeometry(method);
  const joint = solveCarcassJoints(cab, S, method, BH, frontThk(cab, S), backThkOf(cab, S));
  const D = joint.depthMm;
  const insideW = joint.insideW;
  const notch = isNotched(cab.type);
  const outline = sidePanelOutline(cab, joint.sideH, D);
  const sideL = mk({
    panelKey: "side-L",
    name: "Side panel L",
    w: D,
    h: joint.sideH,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("side-L", method, { right: true }),
    note: `${notch ? `${cab.type} notched \xB7 ` : ""}${customMethod ? `${joint.topOver || joint.bottomOver ? "underpass \xB7 " : ""}` : ""}banding: front`
  });
  const sideR = mk({
    panelKey: "side-R",
    name: "Side panel R",
    w: D,
    h: joint.sideH,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("side-R", method, { left: true }),
    note: `${notch ? `${cab.type} notched \xB7 ` : ""}mirrored \xB7 banding: front`
  });
  if (notch) {
    sideL.shape = "poly";
    sideL.outline = outline;
    sideR.shape = "poly";
    sideR.outline = mirrorOutline(outline, D);
  }
  const slot = cab.slot ?? "none";
  const slotFromFront = cab.slotFromFront != null && cab.slotFromFront > 0 ? cab.slotFromFront : S.slotFromFront;
  if (slot !== "none" && !notch) {
    const sw = Math.max(6, cab.slotWidth != null && cab.slotWidth > 0 ? cab.slotWidth : S.slotWidth);
    const cx = D - Math.max(sw, slotFromFront);
    const x1 = cx - sw / 2;
    const x2 = cx + sw / 2;
    if (x1 > 8 && x2 < D - 8) {
      const targets = slot === "left" ? [sideL] : slot === "right" ? [sideR] : [sideL, sideR];
      targets.forEach((sp) => {
        const isR = sp === sideR;
        sp.grooves.push({ x1: isR ? D - x2 : x1, y1: -LINEAR_SLOT_OVERHANG_MM, x2: isR ? D - x1 : x2, y2: sp.h + LINEAR_SLOT_OVERHANG_MM, width: sw, kind: "slot" });
        sp.note = `${sp.note} \xB7 slot ${sw}mm (+${LINEAR_SLOT_OVERHANG_MM}mm/end) @ ${Math.round(slotFromFront)}mm from front${isR ? " (mirrored)" : ""}`;
      });
    }
  }
  const isSinkBox = cab.boxType === "sink";
  const topRailsMode = isSinkBox || cab.topPanelMode === "rails";
  const bottomRailsMode = cab.bottomPanelMode === "rails";
  const topRailD = Math.min(D, Math.max(40, resolvedTopRailDepth(cab)));
  const bottomRailD = Math.min(D, Math.max(40, resolvedBottomRailDepth(cab)));
  const topPart = isSinkBox ? mk({
    panelKey: "top",
    name: "Top sink rail",
    w: joint.topW,
    h: topRailD,
    qty: 3,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("top", method, { top: true }),
    note: `kitchen sink \xB7 3\xD7 (W\u221233 \xD7 ${Math.round(topRailD)}mm): front flat + front vertical apron + rear flat`,
    noRotate: true
  }) : topRailsMode ? mk({
    panelKey: "top",
    name: "Top rail",
    w: joint.topW,
    h: topRailD,
    qty: 2,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("top", method, { top: true }),
    note: `2\xD7 stretcher rails (${Math.round(topRailD)}mm deep, front & rear) \xB7 banding: front`,
    noRotate: true
  }) : mk({
    panelKey: "top",
    name: "Top",
    w: joint.topW,
    h: D,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("top", method, { top: true }),
    note: joint.topOver ? "overpassing \xB7 banding: front" : "banding: front",
    noRotate: true
  });
  const bottomPart = bottomRailsMode ? mk({
    panelKey: "bottom",
    name: "Bottom rail",
    w: joint.bottomW,
    h: bottomRailD,
    qty: 2,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("bottom", method, { top: true }),
    note: `2\xD7 stretcher rails (${Math.round(bottomRailD)}mm deep, front & rear) \xB7 banding: front`,
    noRotate: true
  }) : mk({
    panelKey: "bottom",
    name: "Bottom",
    w: joint.bottomW,
    h: D,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("bottom", method, { top: true }),
    note: joint.bottomOver ? "overpassing \xB7 banding: front" : "banding: front",
    noRotate: true
  });
  const backPlan = resolveCabinetBackPlan(cab, S, { boxIndex: 0, boxRows: cab.rows, boxH: BH });
  if (backPlan.mode !== "none" && !notch && (joint.backMode === "grooved" || joint.backMode === "rabbeted")) {
    const gx1 = joint.backInsetFromRear;
    const gx2 = gx1 + joint.grooveWidthMm;
    if (gx2 < D - 12) {
      if (backPlan.mode === "full") {
        sideL.grooves.push({ x1: gx1, y1: 0, x2: gx2, y2: sideL.h, width: joint.grooveWidthMm, kind: "back-groove" });
        sideR.grooves.push({ x1: D - gx2, y1: 0, x2: D - gx1, y2: sideR.h, width: joint.grooveWidthMm, kind: "back-groove" });
        if (!topRailsMode || gx2 < topRailD - 6) {
          topPart.grooves.push({ x1: 0, y1: gx1, x2: topPart.w, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
        }
        if (!bottomRailsMode || gx2 < bottomRailD - 6) {
          bottomPart.grooves.push({ x1: 0, y1: gx1, x2: bottomPart.w, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
        }
        const bgLabel = ` \xB7 back ${joint.backMode} ${Math.round(joint.grooveWidthMm * 10) / 10}mm @ ${Math.round(gx1)}mm from rear`;
        sideL.note += bgLabel;
        sideR.note += bgLabel;
      } else {
        const yOffG = joint.sideYOffset;
        for (const p of backPlan.panels) {
          const gy1 = clamp(T + p.y0 - yOffG, 0, sideL.h);
          const gy2 = clamp(T + p.y1 - yOffG, gy1, sideL.h);
          if (p.atOuterLeft && gy2 > gy1 + 1) {
            sideL.grooves.push({ x1: gx1, y1: gy1, x2: gx2, y2: gy2, width: joint.grooveWidthMm, kind: "back-groove" });
          }
          if (p.atOuterRight && gy2 > gy1 + 1) {
            sideR.grooves.push({ x1: D - gx2, y1: gy1, x2: D - gx1, y2: gy2, width: joint.grooveWidthMm, kind: "back-groove" });
          }
          const tx1 = clamp(p.x0 + (joint.topOver ? T : 0), 0, topPart.w);
          const tx2 = clamp(p.x1 + (joint.topOver ? T : 0), tx1, topPart.w);
          if (p.atOuterTop && (!topRailsMode || gx2 < topRailD - 6) && tx2 > tx1 + 1) {
            topPart.grooves.push({ x1: tx1, y1: gx1, x2: tx2, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
          }
          const bx1 = clamp(p.x0 + (joint.bottomOver ? T : 0), 0, bottomPart.w);
          const bx2 = clamp(p.x1 + (joint.bottomOver ? T : 0), bx1, bottomPart.w);
          if (p.atOuterBottom && (!bottomRailsMode || gx2 < bottomRailD - 6) && bx2 > bx1 + 1) {
            bottomPart.grooves.push({ x1: bx1, y1: gx1, x2: bx2, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
          }
        }
        const pNote = ` \xB7 partial back ${joint.backMode} (${backPlan.enabledDivisions}/${backPlan.totalDivisions} bays)`;
        sideL.note += pNote;
        sideR.note += pNote;
      }
    }
  }
  if (kick > 0 && S.kickInNesting !== false && joint.plinthMode === "separate-box") {
    mk({
      panelKey: "kick-front",
      name: "Toe kick front",
      w: Math.max(20, W - 10),
      h: kick,
      material: "plywood",
      thickness: T,
      matId: defaultPlyId(S),
      note: "front plinth (W - 10) \xB7 75mm front setback"
    });
    mk({
      panelKey: "kick-side",
      name: "Toe kick side",
      w: Math.max(20, cab.depth - 75 - T),
      h: kick,
      qty: 2,
      material: "plywood",
      thickness: T,
      matId: defaultPlyId(S),
      note: "plinth side ((D - 75) - T)"
    });
  }
  if (backPlan.mode !== "none") {
    const plyBack = cab.backMaterial === "plywood";
    const backT = plyBack ? T : S.backThk;
    const modeNote = joint.backMode === "grooved" ? ` \xB7 grooved (+${joint.grooveDepthMm}mm dado)` : joint.backMode === "rabbeted" ? ` \xB7 rabbeted (+${joint.grooveDepthMm}mm)` : joint.backMode === "inset" ? " \xB7 inset" : "";
    if (backPlan.mode === "full") {
      mk({
        panelKey: "back",
        name: "Back",
        w: joint.backW,
        h: joint.backH,
        material: plyBack ? "plywood" : "back",
        thickness: backT,
        matId: cabinetPly.id,
        grain: cabinetPly.solid !== true,
        noRotate: true,
        note: plyBack ? `full cabinet back \xB7 PLYWOOD ${backT}mm \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}` : `full cabinet back \xB7 follows ${cabinetPly.name} \xB7 ${S.backThk}mm${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}`
      });
    } else {
      for (const p of backPlan.panels) {
        mk({
          panelKey: `back:${p.id}`,
          name: `Back ${p.label}`,
          w: p.w,
          h: p.h,
          material: plyBack ? "plywood" : "back",
          thickness: backT,
          matId: cabinetPly.id,
          grain: cabinetPly.solid !== true,
          noRotate: true,
          note: plyBack ? `partial division back ${p.label} (${backPlan.enabledDivisions}/${backPlan.totalDivisions}) \xB7 PLYWOOD ${backT}mm \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}` : `partial division back ${p.label} (${backPlan.enabledDivisions}/${backPlan.totalDivisions}) \xB7 follows ${cabinetPly.name} \xB7 ${S.backThk}mm${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}`
        });
      }
    }
  }
  const fullDoorCols = fullDoorColumns(cab);
  let y0 = 0;
  cab.rows.forEach((row2, ri) => {
    const lays = columnLayout(cab, row2, S);
    if (ri > 0) {
      const isQarnawiRow = method.id === QARNAWI_METHOD_ID;
      const cabSRow = isQarnawiRow ? resolveCabinetShelfSettings(cab, S) : null;
      const rowSecW = cabSRow ? Math.max(20, insideW - cabSRow.shelfIncrease) : insideW;
      const rowSecD = cabSRow ? Math.max(40, D - cabSRow.shelfFrontSetback) : D;
      mk({
        panelKey: `row:${row2.id}`,
        name: `Row section R${ri}/R${ri + 1}`,
        w: rowSecW,
        h: rowSecD,
        material: "plywood",
        thickness: T,
        band: methodDefaultBand("splitter", method, { top: true }),
        note: isQarnawiRow && cabSRow ? `row divider (shelf size: W \u2212 ${cabSRow.shelfIncrease} \xD7 D \u2212 ${cabSRow.shelfFrontSetback}mm) \xB7 banding: front` : "row divider \xB7 banding: front",
        ...isQarnawiRow ? { grain: true } : {},
        noRotate: true
      });
    }
    const oppositeL = method.structure.dividerOppositeSideL !== false;
    const divDepth = method.id === QARNAWI_METHOD_ID ? Math.max(40, D - resolveCabinetShelfSettings(cab, S).shelfFrontSetback) : D;
    lays.forEach((lay, ci) => {
      if (lay.last) return;
      const dvBand = oppositeL ? { left: true } : { right: true };
      const dv = mk({
        panelKey: `upright:${row2.id}:${lay.col.id}`,
        name: `Vertical divider R${ri + 1}C${ci + 1}`,
        w: divDepth,
        h: Math.max(20, row2.h - S.dividerDeduct),
        material: "plywood",
        thickness: T,
        band: methodDefaultBand("divider", method, dvBand),
        note: `${method.id === QARNAWI_METHOD_ID ? `shelf depth (D \u2212 ${resolveCabinetShelfSettings(cab, S).shelfFrontSetback}mm)` : "side depth"} \xD7 row \u2212 ${S.dividerDeduct}mm \xB7 banding: front${oppositeL ? " (opposite Side L)" : ""}`
      });
      lay.divider = dv;
    });
    lays.forEach((lay, ci) => {
      const faceW = lays.length === 1 ? W : columnFaceWidth(cab, lay, S);
      const tag = lays.length > 1 ? ` R${ri + 1}C${ci + 1}` : ` R${ri + 1}`;
      buildColumn(cab, S, mk, lay, faceW, row2.h, y0, tag, {
        L: sideL,
        R: sideR,
        first: lay.first,
        last: lay.last,
        dividerL: ci > 0 ? lays[ci - 1].divider ?? null : null,
        dividerR: lay.divider ?? null,
        rowY: y0,
        fullH: BH,
        suppressDoor: fullDoorCols.has(ci),
        depthMm: D,
        sideYOffset: joint.sideYOffset,
        topOver: joint.topOver,
        centerDividerY: method.structure.dividerCenterY !== false,
        shortDividerThresholdMm: method.structure.shortDividerThresholdMm ?? 330,
        dividerRowH: row2.h,
        dividerRowY: y0,
        parentTopY: cab.rows.reduce((sum, rr) => sum + rr.h, 0)
      });
    });
    y0 += row2.h;
  });
  if (!notch) {
    applyJointFittings(topPart, sideL, "left", "top", joint.topOver, method.fittings.topSide, T, false);
    applyJointFittings(topPart, sideR, "right", "top", joint.topOver, method.fittings.topSide, T, true);
    applyJointFittings(bottomPart, sideL, "left", "bottom", joint.bottomOver, method.fittings.bottomSide, T, false);
    applyJointFittings(bottomPart, sideR, "right", "bottom", joint.bottomOver, method.fittings.bottomSide, T, true);
  }
}
function buildStackedBody(cab, S, mk, T) {
  const kick = kickH(cab, S);
  const cabinetPly = plyMaterialOf(S, cab);
  const W = cab.width;
  const method = resolveCabinetMethod(cab, S);
  const heights = stackedHeights(cab);
  const fullH = heights.reduce((a, h) => a + h, 0) - kick;
  const slot = cab.slot ?? "none";
  const fullDoorCols = fullDoorColumns(cab);
  const cabDoor = cab.fullDoor && cab.fullDoor !== "off";
  heights.forEach((bh, bi) => {
    const bKick = bi === 0 ? kick : 0;
    const bH = Math.max(40, bh - bKick);
    const joint = solveCarcassJoints(cab, S, method, bH, frontThk(cab, S), backThkOf(cab, S));
    const D = joint.depthMm;
    const bTag = ` B${bi + 1}`;
    const sideL = mk({
      name: `Side panel L${bTag}`,
      w: D,
      h: joint.sideH,
      material: "plywood",
      thickness: T,
      band: methodDefaultBand("side-L", method, { right: true }),
      note: `box ${bi + 1} \xB7 ${joint.topOver || joint.bottomOver ? "underpass \xB7 " : ""}banding: front`
    });
    const sideR = mk({
      name: `Side panel R${bTag}`,
      w: D,
      h: joint.sideH,
      material: "plywood",
      thickness: T,
      band: methodDefaultBand("side-R", method, { left: true }),
      note: `box ${bi + 1} \xB7 mirrored \xB7 banding: front`
    });
    const slotFromFront2 = cab.slotFromFront != null && cab.slotFromFront > 0 ? cab.slotFromFront : S.slotFromFront;
    if (slot !== "none") {
      const sw = Math.max(6, cab.slotWidth != null && cab.slotWidth > 0 ? cab.slotWidth : S.slotWidth);
      const cx = D - Math.max(sw, slotFromFront2);
      const x1 = cx - sw / 2;
      const x2 = cx + sw / 2;
      if (x1 > 8 && x2 < D - 8) {
        const targets = slot === "left" ? [sideL] : slot === "right" ? [sideR] : [sideL, sideR];
        targets.forEach((sp) => {
          const isR = sp === sideR;
          sp.grooves.push({ x1: isR ? D - x2 : x1, y1: -LINEAR_SLOT_OVERHANG_MM, x2: isR ? D - x1 : x2, y2: sp.h + LINEAR_SLOT_OVERHANG_MM, width: sw, kind: "slot" });
          sp.note = `${sp.note} \xB7 slot ${sw}mm (+${LINEAR_SLOT_OVERHANG_MM}mm/end) @ ${Math.round(slotFromFront2)}mm from front${isR ? " (mirrored)" : ""}`;
        });
      }
    }
    const topPart = mk({
      name: `Top${bTag}`,
      w: joint.topW,
      h: D,
      material: "plywood",
      thickness: T,
      band: methodDefaultBand("top", method, { top: true }),
      note: `box ${bi + 1} \xB7 ${joint.topOver ? "overpassing \xB7 " : ""}banding: front`,
      noRotate: true
    });
    const bottomPart = mk({
      name: `Bottom${bTag}`,
      w: joint.bottomW,
      h: D,
      material: "plywood",
      thickness: T,
      band: methodDefaultBand("bottom", method, { top: true }),
      note: `box ${bi + 1} \xB7 ${joint.bottomOver ? "overpassing \xB7 " : ""}banding: front`,
      noRotate: true
    });
    const rows = cab.rows.map((r, i) => ({ r, i })).filter(({ r }) => (r.box ?? 0) === bi);
    const boxBackPlan = resolveCabinetBackPlan(cab, S, {
      boxIndex: bi,
      boxRows: rows.map(({ r }) => r),
      boxH: bh
    });
    if (boxBackPlan.mode !== "none" && (joint.backMode === "grooved" || joint.backMode === "rabbeted")) {
      const gx1 = joint.backInsetFromRear;
      const gx2 = gx1 + joint.grooveWidthMm;
      if (gx2 < D - 12) {
        if (boxBackPlan.mode === "full") {
          sideL.grooves.push({ x1: gx1, y1: 0, x2: gx2, y2: sideL.h, width: joint.grooveWidthMm, kind: "back-groove" });
          sideR.grooves.push({ x1: D - gx2, y1: 0, x2: D - gx1, y2: sideR.h, width: joint.grooveWidthMm, kind: "back-groove" });
          topPart.grooves.push({ x1: 0, y1: gx1, x2: topPart.w, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
          bottomPart.grooves.push({ x1: 0, y1: gx1, x2: bottomPart.w, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
          const bgLabel = ` \xB7 back ${joint.backMode} ${Math.round(joint.grooveWidthMm * 10) / 10}mm @ ${Math.round(gx1)}mm from rear`;
          sideL.note += bgLabel;
          sideR.note += bgLabel;
        } else {
          const yOffG = joint.sideYOffset;
          for (const p of boxBackPlan.panels) {
            const gy1 = clamp(T + p.y0 - yOffG, 0, sideL.h);
            const gy2 = clamp(T + p.y1 - yOffG, gy1, sideL.h);
            if (p.atOuterLeft && gy2 > gy1 + 1) sideL.grooves.push({ x1: gx1, y1: gy1, x2: gx2, y2: gy2, width: joint.grooveWidthMm, kind: "back-groove" });
            if (p.atOuterRight && gy2 > gy1 + 1) sideR.grooves.push({ x1: D - gx2, y1: gy1, x2: D - gx1, y2: gy2, width: joint.grooveWidthMm, kind: "back-groove" });
            const tx1 = clamp(p.x0 + (joint.topOver ? T : 0), 0, topPart.w);
            const tx2 = clamp(p.x1 + (joint.topOver ? T : 0), tx1, topPart.w);
            if (p.atOuterTop && tx2 > tx1 + 1) topPart.grooves.push({ x1: tx1, y1: gx1, x2: tx2, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
            const bx1 = clamp(p.x0 + (joint.bottomOver ? T : 0), 0, bottomPart.w);
            const bx2 = clamp(p.x1 + (joint.bottomOver ? T : 0), bx1, bottomPart.w);
            if (p.atOuterBottom && bx2 > bx1 + 1) bottomPart.grooves.push({ x1: bx1, y1: gx1, x2: bx2, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
          }
          const pNote = ` \xB7 partial back ${joint.backMode} (${boxBackPlan.enabledDivisions}/${boxBackPlan.totalDivisions} bays)`;
          sideL.note += pNote;
          sideR.note += pNote;
        }
      }
    }
    if (bi === 0 && bKick > 0 && S.kickInNesting !== false && joint.plinthMode === "separate-box") {
      mk({
        panelKey: "kick-front",
        name: "Toe kick front",
        w: Math.max(20, W - 10),
        h: bKick,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: "front plinth (W - 10) \xB7 75mm front setback"
      });
      mk({
        panelKey: "kick-side",
        name: "Toe kick side",
        w: Math.max(20, cab.depth - 75 - T),
        h: bKick,
        qty: 2,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: "plinth side ((D - 75) - T)"
      });
    }
    if (boxBackPlan.mode !== "none") {
      const plyBack = cab.backMaterial === "plywood";
      const backT = plyBack ? T : S.backThk;
      const modeNote = joint.backMode === "grooved" ? ` \xB7 grooved (+${joint.grooveDepthMm}mm dado)` : joint.backMode === "rabbeted" ? ` \xB7 rabbeted (+${joint.grooveDepthMm}mm)` : joint.backMode === "inset" ? " \xB7 inset" : "";
      if (boxBackPlan.mode === "full") {
        mk({
          name: `Back${bTag}`,
          w: joint.backW,
          h: joint.backH,
          material: plyBack ? "plywood" : "back",
          thickness: backT,
          matId: cabinetPly.id,
          grain: cabinetPly.solid !== true,
          noRotate: true,
          note: plyBack ? `box ${bi + 1} back \xB7 PLYWOOD ${backT}mm \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}` : `box ${bi + 1} back \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}`
        });
      } else {
        for (const p of boxBackPlan.panels) {
          mk({
            panelKey: `back:${bi}:${p.id}`,
            name: `Back ${p.label}${bTag}`,
            w: p.w,
            h: p.h,
            material: plyBack ? "plywood" : "back",
            thickness: backT,
            matId: cabinetPly.id,
            grain: cabinetPly.solid !== true,
            noRotate: true,
            note: plyBack ? `box ${bi + 1} partial back ${p.label} (${boxBackPlan.enabledDivisions}/${boxBackPlan.totalDivisions}) \xB7 PLYWOOD ${backT}mm \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}` : `box ${bi + 1} partial back ${p.label} (${boxBackPlan.enabledDivisions}/${boxBackPlan.totalDivisions}) \xB7 follows ${cabinetPly.name} \xB7 ${S.backThk}mm${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}`
          });
        }
      }
    }
    let y0 = 0;
    rows.forEach(({ r, i }, idx) => {
      const lays = columnLayout(cab, r, S);
      const jointBox = joint;
      if (idx > 0) {
        const isQarnawiRow = method.id === QARNAWI_METHOD_ID;
        const cabSRow = isQarnawiRow ? resolveCabinetShelfSettings(cab, S) : null;
        const rowSecW = cabSRow ? Math.max(20, jointBox.insideW - cabSRow.shelfIncrease) : jointBox.insideW;
        const rowSecD = cabSRow ? Math.max(40, jointBox.depthMm - cabSRow.shelfFrontSetback) : jointBox.depthMm;
        mk({
          name: `Row section R${i + 1}/R${i + 2}`,
          w: rowSecW,
          h: rowSecD,
          material: "plywood",
          thickness: T,
          band: methodDefaultBand("splitter", method, { top: true }),
          note: isQarnawiRow && cabSRow ? `box ${bi + 1} row divider (shelf size: W \u2212 ${cabSRow.shelfIncrease} \xD7 D \u2212 ${cabSRow.shelfFrontSetback}mm) \xB7 banding: front` : `box ${bi + 1} row divider \xB7 banding: front`,
          ...isQarnawiRow ? { grain: true } : {},
          noRotate: true
        });
      }
      const stackMethod = method;
      const stackOppositeL = stackMethod.structure.dividerOppositeSideL !== false;
      const stackDivDepth = stackMethod.id === QARNAWI_METHOD_ID ? Math.max(40, jointBox.depthMm - resolveCabinetShelfSettings(cab, S).shelfFrontSetback) : jointBox.depthMm;
      lays.forEach((lay, ci) => {
        if (lay.last) return;
        const dvBand = stackOppositeL ? { left: true } : { right: true };
        const dv = mk({
          name: `Vertical divider R${i + 1}C${ci + 1}${bTag}`,
          w: stackDivDepth,
          h: Math.max(20, r.h - S.dividerDeduct),
          material: "plywood",
          thickness: T,
          band: methodDefaultBand("divider", stackMethod, dvBand),
          note: `${stackMethod.id === QARNAWI_METHOD_ID ? `shelf depth (D \u2212 ${resolveCabinetShelfSettings(cab, S).shelfFrontSetback}mm)` : "side depth"} \xD7 row \u2212 ${S.dividerDeduct}mm \xB7 banding: front${stackOppositeL ? " (opposite Side L)" : ""}`
        });
        lay.divider = dv;
      });
      lays.forEach((lay, ci) => {
        const faceW = lays.length === 1 ? W : columnFaceWidth(cab, lay, S);
        const tag = `${bTag} R${i + 1}${lays.length > 1 ? `C${ci + 1}` : ""}`;
        buildColumn(cab, S, mk, lay, faceW, r.h, y0, tag, {
          L: sideL,
          R: sideR,
          first: lay.first,
          last: lay.last,
          dividerL: ci > 0 ? lays[ci - 1].divider ?? null : null,
          dividerR: lay.divider ?? null,
          rowY: y0,
          fullH,
          suppressDoor: fullDoorCols.has(ci),
          suppressAllDoors: cabDoor ? true : void 0,
          depthMm: jointBox.depthMm,
          sideYOffset: jointBox.sideYOffset,
          topOver: jointBox.topOver,
          centerDividerY: stackMethod.structure.dividerCenterY !== false,
          shortDividerThresholdMm: stackMethod.structure.shortDividerThresholdMm ?? 330,
          dividerRowH: r.h,
          dividerRowY: y0,
          parentTopY: rows.reduce((sum, item) => sum + item.r.h, 0)
        });
      });
      y0 += r.h;
    });
    applyJointFittings(topPart, sideL, "left", "top", joint.topOver, method.fittings.topSide, T, false);
    applyJointFittings(topPart, sideR, "right", "top", joint.topOver, method.fittings.topSide, T, true);
    applyJointFittings(bottomPart, sideL, "left", "bottom", joint.bottomOver, method.fittings.bottomSide, T, false);
    applyJointFittings(bottomPart, sideR, "right", "bottom", joint.bottomOver, method.fittings.bottomSide, T, true);
  });
  if (cabDoor) genCabinetFullDoor(S, mk, cab);
}
function buildColumn(cab, S, mk, lay, faceW, rowH, y0, tag, sides) {
  const T = S.bodyThk;
  const cabS = resolveCabinetShelfSettings(cab, S);
  const col = lay.col;
  const D = sides.depthMm ?? effectiveCarcassDepth(cab, S);
  const ySideOff = sides.sideYOffset ?? 0;
  const topOver = sides.topOver === true;
  const centerDivY = sides.centerDividerY !== false;
  const shortDivThreshold = sides.shortDividerThresholdMm ?? 330;
  const narrowEmpty = isNarrowEmptyCabinet(cab);
  const hasDr = !narrowEmpty && columnHasDrawers(col);
  const rowY = sides.rowY ?? 0;
  const divBaseH = sides.dividerRowH ?? rowH;
  const divBaseY = sides.dividerRowY ?? rowY;
  const divBaseHL = sides.dividerRowHL ?? divBaseH;
  const divBaseYL = sides.dividerRowYL ?? divBaseY;
  const divBaseHR = sides.dividerRowHR ?? divBaseH;
  const divBaseYR = sides.dividerRowYR ?? divBaseY;
  const isNestedRow = sides.isNestedRow === true;
  const outerTopY = sides.parentTopY ?? y0 + rowH;
  const nested = col.rows ?? [];
  if (nested.length > 0) {
    const total = nested.reduce((a, r) => a + r.h, 0) || 1;
    let sy = y0;
    nested.forEach((sub, si) => {
      const subH = sub.h / total * rowH;
      if (si > 0)
        mk({
          panelKey: `subrow:${col.id}:${si}`,
          name: `Sub row divider${tag}.${si}`,
          w: lay.w,
          h: D,
          material: "plywood",
          thickness: T,
          band: { top: true },
          note: "column \u2192 row divider \xB7 banding: front",
          grain: true,
          noRotate: true
        });
      const subLays = columnLayoutIn(lay.w, sub.columns, S);
      const subMethod = resolveCabinetMethod(cab, S);
      const subDivDepth = subMethod.id === QARNAWI_METHOD_ID ? Math.max(40, D - cabS.shelfFrontSetback) : D;
      const subDividers = [];
      subLays.forEach((sl, sci) => {
        if (!sl.last) {
          subDividers[sci] = mk({
            panelKey: `subcol:${col.id}:${si}:${sci}`,
            name: `Sub col divider${tag}.${si + 1}C${sci + 1}`,
            w: subDivDepth,
            h: Math.max(20, subH - S.dividerDeduct),
            material: "plywood",
            thickness: T,
            band: { left: true },
            note: "row \u2192 column divider \xB7 banding: front (opposite Side L)",
            grain: true
          });
        } else {
          subDividers[sci] = null;
        }
      });
      const subIsNested = isNestedRow || nested.length > 1;
      subLays.forEach((sl, sci) => {
        const hasNewLeftDiv = sci > 0 && !!subDividers[sci - 1];
        const hasNewRightDiv = !sl.last && !!subDividers[sci];
        const subFaceW = subLays.length === 1 ? lay.w : sl.w + T;
        buildColumn(cab, S, mk, sl, subFaceW, subH, sy, `${tag}.${si + 1}${subLays.length > 1 ? `C${sci + 1}` : ""}`, {
          L: sides.L,
          R: sides.R,
          first: sides.first && sl.first,
          last: sides.last && sl.last,
          dividerL: hasNewLeftDiv ? subDividers[sci - 1] : sides.dividerL,
          dividerR: hasNewRightDiv ? subDividers[sci] : sides.dividerR,
          rowY: sy,
          depthMm: D,
          sideYOffset: ySideOff,
          topOver,
          centerDividerY: centerDivY,
          shortDividerThresholdMm: shortDivThreshold,
          dividerRowH: subH,
          dividerRowY: sy,
          dividerRowHL: hasNewLeftDiv ? subH : divBaseHL,
          dividerRowYL: hasNewLeftDiv ? sy : divBaseYL,
          dividerRowHR: hasNewRightDiv ? subH : divBaseHR,
          dividerRowYR: hasNewRightDiv ? sy : divBaseYR,
          isNestedRow: subIsNested,
          parentTopY: outerTopY
        });
      });
      sy += subH;
    });
    return;
  }
  const drillLeft = (x, y, dia, kind, forcedY) => {
    const part = sides.first ? sides.L : sides.dividerL;
    if (!part) return;
    const divYOff = !sides.first && centerDivY ? Math.max(0, (divBaseHL - part.h) / 2) : 0;
    const rawY = !sides.first && forcedY !== void 0 ? forcedY : sides.first ? y - ySideOff : y - divBaseYL - divYOff;
    const flipX = !sides.first && !!part.band.left && !part.band.right;
    const holeX = flipX ? D - x : x;
    part.holes.push({ x: holeX, y: clamp(rawY, 8, part.h - 8), dia, depth: 12, kind });
    if (kind === "slide") part.drawerSlideFrontEdge = flipX ? "left" : "right";
  };
  const drillRight = (x, y, dia, kind, forcedY) => {
    const part = sides.last ? sides.R : sides.dividerR;
    if (!part) return;
    const divYOff = !sides.last && centerDivY ? Math.max(0, (divBaseHR - part.h) / 2) : 0;
    const rawY = !sides.last && forcedY !== void 0 ? forcedY : sides.last ? y - ySideOff : y - divBaseYR - divYOff;
    const flipX = sides.last || !!part.band.left && !part.band.right;
    const holeX = flipX ? D - x : x;
    part.holes.push({ x: holeX, y: clamp(rawY, 8, part.h - 8), dia, depth: 12, kind });
    if (kind === "slide") part.drawerSlideFrontEdge = flipX ? "left" : "right";
  };
  const bank = hasDr ? drawerBank(col, rowH, S) : { y: 0, h: 0 };
  const aboveBank = col.drawerAlign !== "top";
  const shelfZoneY = y0 + (aboveBank ? bank.y + bank.h : 0);
  const shelfZoneH = Math.max(0, aboveBank ? rowH - bank.y - bank.h : bank.y);
  if (!narrowEmpty && col.shelves > 0 && shelfZoneH > 20) {
    const manual = col.shelfMode === "manual" && (col.shelfPositions?.length ?? 0) > 0;
    const positions = manual ? (col.shelfPositions ?? []).slice(0, col.shelves).map((y) => clamp(y, 4, shelfZoneH - 4)) : Array.from({ length: col.shelves }, (_, k) => shelfZoneH * (k + 1) / (col.shelves + 1));
    const gap = manual ? 0 : shelfGap(shelfZoneH, col.shelves, cabS);
    mk({
      panelKey: `shelf:${col.id}`,
      name: `Shelf${tag}`,
      w: lay.w - cabS.shelfIncrease,
      h: D - cabS.shelfFrontSetback,
      qty: col.shelves,
      material: "plywood",
      thickness: T,
      band: { top: true },
      note: manual ? `manual Y: ${positions.map((y) => Math.round(y)).join(", ")}mm${hasDr ? aboveBank ? " \xB7 above drawers" : " \xB7 below drawers" : ""} \xB7 banding: front` : `gap ~${Math.round(gap)}mm${hasDr ? aboveBank ? " \xB7 above drawers" : " \xB7 below drawers" : ""} \xB7 banding: front`,
      grain: true,
      noRotate: true
    });
    const n = Math.max(1, Math.round(cabS.shelfHolesPerSide));
    const leftDivShortCenter = !sides.first && !!sides.dividerL && sides.dividerL.h < shortDivThreshold && col.shelves === 1 && !hasDr && col.shelfMode !== "manual";
    const rightDivShortCenter = !sides.last && !!sides.dividerR && sides.dividerR.h < shortDivThreshold && col.shelves === 1 && !hasDr && col.shelfMode !== "manual";
    const minShelfY = ySideOff > 0 ? ySideOff + 8 : S.bodyThk + 4;
    const maxShelfY = topOver ? ySideOff + sides.L.h - 8 : ySideOff + sides.L.h - S.bodyThk - 4;
    for (let k = 0; k < col.shelves; k++) {
      const sy = shelfZoneY + positions[k];
      for (let j = 0; j < n; j++) {
        const offsetJ = (j - (n - 1) / 2) * cabS.shelfHoleSpacing;
        const yy = clamp(sy + offsetJ, minShelfY, maxShelfY);
        const yyLeftDiv = leftDivShortCenter && sides.dividerL ? sides.dividerL.h / 2 + offsetJ : void 0;
        const yyRightDiv = rightDivShortCenter && sides.dividerR ? sides.dividerR.h / 2 + offsetJ : void 0;
        [cabS.shelfHoleCenter, D - cabS.shelfHoleCenter].forEach((x) => {
          drillLeft(x, yy, cabS.holeDiameter, "shelf", yyLeftDiv);
          drillRight(x, yy, cabS.holeDiameter, "shelf", yyRightDiv);
        });
      }
    }
  }
  if (hasDr && shelfZoneH > 20 && (col.shelves > 0 || col.splitter))
    mk({
      name: `Drawer splitter${tag}`,
      w: lay.w,
      h: D,
      material: "plywood",
      thickness: T,
      band: { top: true },
      note: `${aboveBank ? "separates the drawers from the space above" : "separates the drawers from the space below"} \xB7 banding: front`,
      grain: true,
      noRotate: true
    });
  if (hasDr && col.splitter && (col.splitterShelves ?? 0) > 0 && shelfZoneH > 20) {
    const n = Math.max(1, Math.round(col.splitterShelves ?? 0));
    const manual = col.shelfMode === "manual" && (col.shelfPositions?.length ?? 0) > 0;
    const positions = manual ? (col.shelfPositions ?? []).slice(0, n).map((y) => clamp(y, 4, shelfZoneH - 4)) : Array.from({ length: n }, (_, k) => shelfZoneH * (k + 1) / (n + 1));
    mk({
      name: `Shelf above splitter${tag}`,
      w: lay.w - cabS.shelfIncrease,
      h: D - cabS.shelfFrontSetback,
      qty: n,
      material: "plywood",
      thickness: T,
      band: { top: true },
      note: manual ? `above drawer splitter \xB7 manual Y: ${positions.map((y) => Math.round(y)).join(", ")}mm \xB7 banding: front` : `above the drawer splitter \xB7 gap ~${Math.round(shelfGap(shelfZoneH, n, cabS))}mm \xB7 banding: front`,
      grain: true,
      noRotate: true
    });
    const per = Math.max(1, Math.round(cabS.shelfHolesPerSide));
    const minSplitShelfY = ySideOff > 0 ? ySideOff + 8 : S.bodyThk + 4;
    const maxSplitShelfY = topOver ? ySideOff + sides.L.h - 8 : ySideOff + sides.L.h - S.bodyThk - 4;
    for (let k = 0; k < n; k++) {
      const sy = shelfZoneY + positions[k];
      for (let j = 0; j < per; j++) {
        const yy = clamp(sy + (j - (per - 1) / 2) * cabS.shelfHoleSpacing, minSplitShelfY, maxSplitShelfY);
        [cabS.shelfHoleCenter, D - cabS.shelfHoleCenter].forEach((x) => {
          drillLeft(x, yy, cabS.holeDiameter, "shelf");
          drillRight(x, yy, cabS.holeDiameter, "shelf");
        });
      }
    }
  }
  const hBox = narrowEmpty ? { enabled: false, boxW: 0, boxH: 0, boxD: 0, count: 0, effectiveDrawers: [] } : resolveHiddenDrawerBox(col, cab, S, rowH);
  let innerBoxL = null;
  let innerBoxR = null;
  if (hBox.enabled) {
    const { boxW: innerBoxW, boxH: innerBoxH, boxD: innerBoxD, count: boxCount } = hBox;
    const boxNote = `inner box (${boxCount} hidden drawer${boxCount > 1 ? "s" : ""} \xB7 no top/bottom) \xB7 outer box width ${Math.round(innerBoxW)}mm (W \u2212 ${S.dividerDeduct} \u2212 100) \xB7 ${Math.round(innerBoxH)}\xD7${Math.round(innerBoxD)}mm`;
    innerBoxL = mk({
      panelKey: `hidden-box-L:${col.id}`,
      name: `Hidden drawer box side L${tag}`,
      w: innerBoxD,
      h: innerBoxH,
      material: "plywood",
      thickness: T,
      band: { right: true },
      note: boxNote
    });
    innerBoxR = mk({
      panelKey: `hidden-box-R:${col.id}`,
      name: `Hidden drawer box side R${tag}`,
      w: innerBoxD,
      h: innerBoxH,
      material: "plywood",
      thickness: T,
      band: { left: true },
      note: boxNote
    });
    const auxNote = `hidden drawer box aux strip (50\xD7${Math.round(innerBoxH)}mm \xB7 ${boxCount} drawer${boxCount > 1 ? "s" : ""})`;
    for (let k = 1; k <= 4; k++) {
      mk({
        panelKey: `hidden-box-aux-${k}:${col.id}`,
        name: `Hidden drawer box aux strip ${k}${tag}`,
        w: 50,
        h: innerBoxH,
        material: "plywood",
        thickness: T,
        band: {},
        note: auxNote
      });
    }
  }
  const activeDrawers = hasDr ? col.drawers : hBox.enabled ? hBox.effectiveDrawers : [];
  if (activeDrawers.length > 0) {
    const minDrawerY = Math.max(12, ySideOff + 8);
    const maxDrawerY = ySideOff + sides.L.h - 12;
    const effectiveCabWForDrawers = hBox.enabled ? hBox.boxW + S.drawerBoxFrontDeduct : cab.width;
    const effectiveLayWForDrawers = hBox.enabled ? hBox.boxW : lay.w;
    activeDrawers.forEach((dr0, i) => {
      const dr = hBox.enabled ? { ...dr0, hidden: false, frontMdf: false } : dr0;
      const drawerSettings = drawerSettingsFor(dr, S, cab.isKitchen, cab);
      const pattern = resolveSlidePatternX(dr, cab.isKitchen, drawerSettings, cab);
      const localHoleY = effectiveDrawerHoleY(dr, activeDrawers, cab.isKitchen, i, S, cab);
      const y = clamp(y0 + bank.y + localHoleY, minDrawerY, maxDrawerY);
      if (innerBoxL && innerBoxR) {
        const yBox = clamp(localHoleY, 8, hBox.boxH - 8);
        pattern.forEach((p) => {
          const xInner = clamp(hBox.boxD - p, 8, hBox.boxD - 8);
          innerBoxL.holes.push({ x: xInner, y: yBox, dia: drawerSettings.slideHoleDiameter, depth: 12, kind: "slide" });
          innerBoxR.holes.push({ x: hBox.boxD - xInner, y: yBox, dia: drawerSettings.slideHoleDiameter, depth: 12, kind: "slide" });
        });
        innerBoxL.drawerSlideFrontEdge = "right";
        innerBoxR.drawerSlideFrontEdge = "left";
      } else {
        pattern.forEach((p) => {
          const xL = D - p;
          drillLeft(xL, y, drawerSettings.slideHoleDiameter, "slide");
          drillRight(xL, y, drawerSettings.slideHoleDiameter, "slide");
        });
      }
      if (cab.isKitchen) genKitchenDrawer(drawerSettings, mk, dr, hBox.enabled ? hBox.boxW : faceW, tag, i, cab);
      else genStandardDrawer(drawerSettings, mk, dr, hBox.enabled ? hBox.boxW : faceW, tag, i, effectiveCabWForDrawers, effectiveLayWForDrawers, cab);
    });
  }
  const subs = narrowEmpty ? [] : col.sub ?? [];
  if (subs.length > 0) {
    const subH = rowH / subs.length;
    const minSubDrawerY = Math.max(12, ySideOff + 8);
    const maxSubDrawerY = ySideOff + sides.L.h - 12;
    subs.forEach((sub, si) => {
      const stag = `${tag}.${si + 1}`;
      if (sub.drawers.length > 0) {
        const subBank = drawerBank(sub, subH, S);
        sub.drawers.forEach((dr, di) => {
          const d2 = dr;
          const drawerSettings = drawerSettingsFor(d2, S, cab.isKitchen, cab);
          const pattern = resolveSlidePatternX(d2, cab.isKitchen, drawerSettings, cab);
          const ySub = clamp(y0 + si * subH + subBank.y + effectiveDrawerHoleY(d2, sub.drawers, cab.isKitchen, di, S, cab), minSubDrawerY, maxSubDrawerY);
          pattern.forEach((p) => {
            const xL = D - p;
            drillLeft(xL, ySub, drawerSettings.slideHoleDiameter, "slide");
            drillRight(xL, ySub, drawerSettings.slideHoleDiameter, "slide");
          });
          if (cab.isKitchen) genKitchenDrawer(drawerSettings, mk, d2, lay.w, stag, di, cab);
          else genStandardDrawer(drawerSettings, mk, d2, lay.w, stag, di, void 0, void 0, cab);
        });
      } else if (sub.fixed) {
        mk({
          name: `Fixed panel${stag}`,
          w: lay.w - 2 * S.doorGap,
          h: subH - S.doorGap,
          material: "mdf",
          thickness: S.mdfThk,
          band: mdfBand(S),
          grain: false,
          note: mdfBanded(S) ? "sub-section MDF oak \xB7 banding: LWLW" : "sub-section MDF white \xB7 no banding"
        });
      } else if (sub.shelves > 0) {
        mk({
          name: `Shelf${stag}`,
          w: lay.w - cabS.shelfIncrease,
          h: D - cabS.shelfFrontSetback,
          qty: sub.shelves,
          material: "plywood",
          thickness: T,
          band: { top: true },
          grain: true,
          noRotate: true,
          note: "sub-section shelf \xB7 banding: front"
        });
      }
      if (si < subs.length - 1)
        mk({
          name: `Sub divider${stag}`,
          w: lay.w,
          h: D,
          material: "plywood",
          thickness: T,
          band: { top: true },
          note: "sub-section divider \xB7 banding: front",
          noRotate: true
        });
    });
  }
  const allHidden = hBox.enabled || hasDr && col.drawers.every((d) => d.hidden);
  const suppressed = sides.suppressAllDoors === true || !!sides.suppressDoor && col.door && !col.door.full;
  if (col.door && !col.fixed && (!hasDr || allHidden) && !suppressed)
    genDoor(S, mk, col.door, faceW, col.door.full && sides.fullH ? sides.fullH : rowH, tag, col.id, {
      cab,
      doorStartY: col.door.full ? 0 : y0,
      spanH: col.door.full && sides.fullH ? sides.fullH : rowH,
      col,
      isFullSpan: !!col.door.full
    });
  if (col.fixed)
    mk({
      name: `Fixed panel${tag}`,
      w: faceW - 2 * S.doorGap,
      h: rowH - S.doorGap,
      material: "mdf",
      thickness: S.mdfThk,
      band: mdfBand(S),
      grain: false,
      note: mdfBanded(S) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"
    });
  if (col.mdfBack) {
    const thk = Math.max(6, col.mdfBackThk || S.mdfThk);
    mk({
      name: `MDF back panel${tag}`,
      w: faceW,
      h: rowH,
      material: "mdf",
      thickness: thk,
      band: {},
      grain: false,
      note: `niche back \xB7 ${thk}mm \xB7 mounted in front of the back panel (no banding)`
    });
  }
  const rail = narrowEmpty ? "off" : col.rail ?? "off";
  if (rail !== "off") {
    const railDia = cabS.railHoleDiameter ?? S.railHoleDiameter ?? 4;
    const offset1 = Math.max(8, cabS.railHoleTopOffset1 ?? S.railHoleTopOffset1 ?? 70);
    const offset2 = Math.max(8, cabS.railHoleTopOffset2 ?? S.railHoleTopOffset2 ?? 102);
    const railDepth = clamp(cabS.railHoleDepth ?? S.railHoleDepth ?? 1, 0.5, Math.max(0.5, T));
    const railSpacing = Math.abs(offset2 - offset1);
    const addRailHoles = (part, isOuter, ownerRowH, ownerRowY) => {
      if (!part) return;
      const cx = part.w / 2;
      const minY = 8;
      const maxY = Math.max(8, part.h - 8);
      const sectionTopY = y0 + rowH;
      const belowParentTop = (isNestedRow || sides.parentTopY !== void 0) && sectionTopY < outerTopY - 0.5;
      const divYOff = !isOuter && centerDivY ? Math.max(0, (ownerRowH - part.h) / 2) : 0;
      const yOff = isOuter ? ySideOff : ownerRowY + divYOff;
      const topRef = isOuter ? belowParentTop ? clamp(sectionTopY - ySideOff, minY, maxY) : part.h + (topOver ? T : 0) : belowParentTop ? clamp(sectionTopY - yOff, minY, part.h) : part.h;
      const ys = [
        clamp(topRef - offset1, minY, maxY),
        clamp(topRef - offset2, minY, maxY)
      ];
      if (rail === "double") {
        ys.push(clamp(y0 + S.railDouble2 - yOff, minY, maxY));
        if (railSpacing > 0.01) {
          ys.push(clamp(y0 + S.railDouble2 - railSpacing - yOff, minY, maxY));
        }
      }
      const seen = /* @__PURE__ */ new Set();
      for (const rawY of ys) {
        const yy = Math.round(rawY * 100) / 100;
        const key = `${Math.round(cx * 100)}:${yy}`;
        if (seen.has(key)) continue;
        seen.add(key);
        part.holes.push({ x: cx, y: yy, dia: railDia, depth: railDepth, kind: "rail" });
      }
    };
    addRailHoles(sides.first ? sides.L : sides.dividerL, sides.first, divBaseHL, divBaseYL);
    addRailHoles(sides.last ? sides.R : sides.dividerR, sides.last, divBaseHR, divBaseYR);
  }
  if (rail !== "off" && col.railShelf) {
    const ys = railShelfYs(col, cabS, rowH);
    if (ys.length > 0) {
      const mode = col.railShelfMode ?? "auto";
      mk({
        name: `Shelf above rail${tag}`,
        w: lay.w - cabS.shelfIncrease,
        h: D - cabS.shelfFrontSetback,
        qty: ys.length,
        material: "plywood",
        thickness: T,
        band: { top: true },
        note: mode === "manual" ? `above ${rail} rail \xB7 manual Y: ${ys.map((y) => Math.round(y)).join(", ")}mm \xB7 banding: front` : `above ${rail} rail \xB7 auto ${ys.length} shelf${ys.length > 1 ? "s" : ""} (first @ rail +${Math.round(Math.max(10, Math.min(150, cabS.railShelfGap || 60)))}mm, rest \u2265 ${Math.max(50, cabS.railShelfMinGap || 250)}mm) \xB7 banding: front`,
        grain: true,
        noRotate: true
      });
      const n = Math.max(1, Math.round(cabS.shelfHolesPerSide));
      const minRailShelfY = ySideOff > 0 ? ySideOff + 8 : S.bodyThk + 4;
      const maxRailShelfY = Math.min(
        y0 + rowH - S.bodyThk - 4,
        topOver ? ySideOff + sides.L.h - 8 : ySideOff + sides.L.h - S.bodyThk - 4
      );
      for (const y of ys) {
        for (let j = 0; j < n; j++) {
          const yy = clamp(y0 + y + (j - (n - 1) / 2) * cabS.shelfHoleSpacing, Math.max(y0 + 4, minRailShelfY), maxRailShelfY);
          [cabS.shelfHoleCenter, D - cabS.shelfHoleCenter].forEach((x) => {
            drillLeft(x, yy, cabS.holeDiameter, "shelf");
            drillRight(x, yy, cabS.holeDiameter, "shelf");
          });
        }
      }
    }
  }
}
function railShelfYs(col, S, rowH) {
  const rail = col.rail ?? "off";
  if (rail === "off" || !col.railShelf) return [];
  const rh = col.railHeight ?? (rail === "suits" ? S.railSuitsH : rail === "dresses" ? S.railDressesH : S.railDouble1);
  const space = Math.max(0, rowH - rh);
  const lo = rh + 10;
  const hi = Math.max(lo, rowH - 10);
  if ((col.railShelfMode ?? "auto") === "manual" && (col.shelfPositions?.length ?? 0) > 0) {
    const count = Math.max(1, Math.round(col.railShelfCount ?? (col.shelfPositions?.length ?? 1)));
    return (col.shelfPositions ?? []).slice(0, count).map((y) => clamp(y, lo, hi));
  }
  const firstGap = Math.max(10, Math.min(150, S.railShelfGap || 60));
  if (space < firstGap + 40) return [];
  const firstY = Math.min(rh + firstGap, hi);
  const rest = Math.max(0, rowH - firstY);
  const minGap = Math.max(50, S.railShelfMinGap || 250);
  let extras = Math.max(0, Math.floor(rest / minGap) - 1);
  if (extras === 0 && rest >= minGap * 1.5) extras = 1;
  const n = 1 + extras;
  if (n === 1) return [firstY];
  return Array.from({ length: n }, (_, k) => k === 0 ? firstY : firstY + rest * k / n);
}
var clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
function resolveHiddenDrawerBox(col, cab, S, rowH) {
  const mode = col.hiddenDrawerBox ?? "off";
  if (mode === "off" || cab.isKitchen) {
    return { enabled: false, mode: "off", count: 0, boxW: 0, boxH: 0, boxD: 0, sideInset: 50, effectiveDrawers: [] };
  }
  const presetCount = mode === "5" ? 5 : mode === "4" ? 4 : mode === "3" ? 3 : 2;
  const count = mode === "custom" ? Math.max(1, Math.min(12, Math.round(col.hiddenDrawerBoxCount ?? presetCount))) : presetCount;
  const defaultH = mode === "5" ? 1250 : mode === "4" ? 1e3 : mode === "3" ? 750 : mode === "2" ? 500 : Math.max(180, count * 250);
  const rawH = mode === "custom" ? col.hiddenDrawerBoxHeight ?? defaultH : defaultH;
  const maxAllowedH = rowH && rowH > 120 ? Math.max(120, Math.round(rowH)) : 2400;
  const boxH = Math.max(120, Math.min(maxAllowedH, Math.round(rawH)));
  const maxAllowedD = Math.max(120, Math.round(cab.depth || 470));
  const rawD = mode === "custom" ? col.hiddenDrawerBoxDepth ?? 470 : 470;
  const boxD = Math.max(120, Math.min(maxAllowedD, Math.round(rawD)));
  const boxW = Math.max(S.drawerBoxMinWidth, Math.round(cab.width - S.dividerDeduct - 100));
  const sideInset = Math.max(0, Math.round((cab.width - S.dividerDeduct - boxW) / 2));
  const slideCm = Math.max(20, Math.round((boxD - 20) / 50) * 5);
  const effectiveDrawers = col.drawers.length > 0 ? col.drawers.map((d) => ({ ...d, hidden: false, frontMdf: false })) : Array.from({ length: count }, (_, idx) => {
    const base = Math.floor(boxH / count);
    const rem = boxH - base * count;
    return {
      id: `hidden-box-${col.id}-${idx}`,
      frontHeight: base + (idx < rem ? 1 : 0),
      hidden: false,
      frontMdf: false,
      slideDepthCm: slideCm
    };
  });
  return {
    enabled: true,
    mode,
    count,
    boxW,
    boxH,
    boxD,
    sideInset,
    effectiveDrawers
  };
}
function genStandardDrawer(S, mk, dr, faceW, tag, i, cabOuterW, sectionW, cab) {
  const drawerSettings = drawerSettingsFor(dr, S, false, cab);
  const { boxD, sideH, fbH, slideMm, backDeduct } = drawerBoxDims(faceW, dr, drawerSettings, cab);
  const dt = drawerSettings.drawerThk;
  const label = dr.hidden ? "Hidden drawer" : "Drawer";
  const secW = sectionW ?? faceW;
  const outerW = cabOuterW ?? faceW;
  if (dr.frontMdf) {
    if (dr.hidden) {
      mk({
        name: `${label} front${tag} #${i + 1}`,
        w: Math.max(60, secW - drawerSettings.hiddenFrontDeduct),
        h: dr.frontHeight - S.doorGap,
        material: "mdf",
        thickness: S.mdfThk,
        band: mdfBand(S),
        grain: false,
        note: `inlaid ${drawerSettings.hiddenFrontInset}mm inside \xB7 section width \u2212 ${drawerSettings.hiddenFrontDeduct} \xB7 ${mdfBanded(S) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"}`
      });
    } else {
      mk({
        name: `${label} front${tag} #${i + 1}`,
        w: faceW - 2 * S.doorGap,
        h: dr.frontHeight - S.doorGap,
        material: "mdf",
        thickness: S.mdfThk,
        band: mdfBand(S),
        grain: false,
        note: `overlay front \xB7 ${slideMm}mm slide \xB7 ${mdfBanded(S) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"}`
      });
    }
  }
  const cabMethod = cab ? resolveCabinetMethod(cab, S) : null;
  const isQarnawi = cabMethod?.id === QARNAWI_METHOD_ID;
  const sideLen = isQarnawi ? slideMm + 25 : boxD;
  const slideOverhangMm = 3;
  const grooveLen = sideLen + 2 * slideOverhangMm;
  const gInset = -slideOverhangMm;
  const side = mk({
    name: `${label} side${tag} #${i + 1}`,
    w: sideLen,
    h: sideH,
    drawerSlideLengthMm: sideLen,
    drawerSlideAxis: "x",
    drawerSlideGrooveOverhangMm: slideOverhangMm,
    qty: 2,
    material: "plywood",
    thickness: dt,
    band: { top: true },
    note: `groove ${drawerSettings.grooveWidth}mm \xD7 ${Math.round(grooveLen)}mm (slider ${Math.round(sideLen)}mm${isQarnawi ? " \xB7 slide+25" : ""} + ${2 * slideOverhangMm}mm) \xB7 overhang +${slideOverhangMm}mm/end @ ${drawerSettings.grooveFromBottom}mm from bottom`
  });
  const gy = drawerSettings.grooveFromBottom;
  side.grooves.push({ x1: gInset, y1: gy, x2: gInset + grooveLen, y2: gy + drawerSettings.grooveWidth, width: drawerSettings.grooveWidth });
  const fbW = Math.max(drawerSettings.drawerBoxMinWidth, outerW - drawerSettings.drawerBoxFrontDeduct - backDeduct - (dr.hidden ? drawerSettings.drawerBoxHiddenExtra : 0));
  const back = mk({
    name: `${label} box back${tag} #${i + 1}`,
    w: fbW,
    h: fbH,
    material: "plywood",
    thickness: dt,
    note: `outer width \u2212 ${drawerSettings.drawerBoxFrontDeduct} \u2212 ${backDeduct}${dr.hidden ? ` \u2212 ${drawerSettings.drawerBoxHiddenExtra} (hidden)` : ""}`
  });
  back.holes.push({ x: drawerSettings.drawerCornerHoleOffset, y: drawerSettings.drawerCornerHoleOffset, dia: drawerSettings.drawerCornerHoleDiameter, depth: Math.min(dt, 10), kind: "fitting" });
  back.holes.push({ x: fbW - drawerSettings.drawerCornerHoleOffset, y: drawerSettings.drawerCornerHoleOffset, dia: drawerSettings.drawerCornerHoleDiameter, depth: Math.min(dt, 10), kind: "fitting" });
  mk({
    name: `${label} box front${tag} #${i + 1}`,
    w: fbW,
    h: fbH,
    material: "plywood",
    thickness: dt,
    note: `outer width \u2212 ${drawerSettings.drawerBoxFrontDeduct} \u2212 ${backDeduct}${dr.hidden ? ` \u2212 ${drawerSettings.drawerBoxHiddenExtra} (hidden)` : ""}`
  });
  const cabinetPly = cab ? plyMaterialOf(S, cab) : plyMaterialById(S, null);
  const botW = fbW + drawerSettings.drawerBottomWidthExtra;
  mk({
    name: `${label} bottom${tag} #${i + 1}`,
    w: botW,
    h: sideLen,
    material: "back",
    thickness: drawerSettings.drawerBottomThk,
    matId: cabinetPly.id,
    grain: cabinetPly.solid !== true,
    note: `veneer drawer bottom \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}`
  });
}
function genKitchenDrawer(S, mk, dr, faceW, tag, i, cab) {
  const drawerSettings = drawerSettingsFor(dr, S, true, cab);
  const hiddenDeduct = kitchenHiddenDeductMm(dr, drawerSettings);
  const hiddenModeLabel = dr.hidden ? dr.hiddenDeductMode === "half" ? `HALF HIDDEN \u2212${hiddenDeduct}mm` : `FULL HIDDEN \u2212${hiddenDeduct}mm` : "";
  const label = dr.hidden ? dr.hiddenDeductMode === "half" ? "Half hidden kitchen drawer" : "Full hidden kitchen drawer" : "Kitchen drawer";
  const slideCm = Math.round(dr.slideDepthCm ?? KITCHEN_SLIDE_CM);
  if (dr.frontMdf)
    mk({
      name: `${label} front${tag} #${i + 1}`,
      w: faceW - 2 * S.doorGap,
      h: dr.frontHeight - S.doorGap,
      material: "mdf",
      thickness: S.mdfThk,
      band: mdfBand(S),
      grain: false,
      note: `${dr.hidden ? `inlaid ${drawerSettings.hiddenFrontInset}mm inside \xB7 ${hiddenModeLabel}` : "overlay front"} \xB7 kitchen \xB7 ${mdfBanded(S) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"}`
    });
  mk({
    name: `${label} bottom${tag} #${i + 1}`,
    w: Math.max(drawerSettings.kitchenDrawerMinWidth, faceW - drawerSettings.kitchenDrawerBottomWidthDeduct - hiddenDeduct),
    h: Math.max(drawerSettings.kitchenDrawerMinDepth, slideCm * 10 - drawerSettings.kitchenDrawerBottomDepthDeduct),
    material: "plywood",
    thickness: drawerSettings.kitchenDrawerBoxThk,
    grain: false,
    note: `${slideCm * 10}mm slide (by chosen depth)${hiddenModeLabel ? ` \xB7 ${hiddenModeLabel}` : ""}`
  });
  mk({
    name: `${label} back${tag} #${i + 1}`,
    w: Math.max(drawerSettings.kitchenDrawerMinWidth, faceW - drawerSettings.kitchenDrawerBackWidthDeduct - hiddenDeduct),
    h: dr.frontHeight <= drawerSettings.kitchenDrawerBackHeightThreshold ? drawerSettings.kitchenDrawerBackHeightShort : drawerSettings.kitchenDrawerBackHeightTall,
    material: "plywood",
    thickness: drawerSettings.kitchenDrawerBoxThk,
    ...hiddenModeLabel ? { note: hiddenModeLabel } : {}
  });
}
function genCabinetFullDoor(S, mk, cab) {
  const fd = cab.fullDoor;
  if (!fd || fd === "off") return;
  const kick = kickH(cab, S);
  const BH = cab.height - kick;
  const raw = fd;
  const isGlass = raw.startsWith("glass");
  const suffix = raw.includes("-") ? raw.split("-")[1] : "";
  const type = suffix === "double" ? "double" : suffix === "left" || suffix === "right" ? "single" : cab.width > 620 ? "double" : "single";
  const swing = suffix === "right" ? "right" : "left";
  const door = {
    type,
    style: "overlay",
    swing,
    material: isGlass ? "glass" : "mdf",
    finish: S.mdfFinish,
    mdfThk: S.mdfThk,
    hingeBrand: "Universal 35mm",
    hasHandle: true,
    handlePos: "center",
    full: true,
    hingeCount: cab.fullDoorHinges,
    hOverride: cab.fullDoorHOverride != null && cab.fullDoorHOverride > 0 ? cab.fullDoorHOverride : void 0,
    wOverride: cab.fullDoorWOverride != null && cab.fullDoorWOverride > 0 ? cab.fullDoorWOverride : void 0
  };
  genDoor(S, mk, door, cab.width, BH, " CABINET", "cab", {
    cab,
    doorStartY: 0,
    spanH: BH,
    col: null,
    isFullSpan: true
  });
}
function hingeCupYs(dh, nHinges) {
  const ys = [];
  const cupIn = dh >= 300 ? 140 : Math.max(20, Math.round(dh * 0.25));
  for (let k = 0; k < nHinges; k++) ys.push(nHinges === 1 ? dh / 2 : cupIn + k * (dh - 2 * cupIn) / (nHinges - 1));
  return ys;
}
function collectDoorObstacleBands(cab, S, col, doorStartY, doorSpanH, isFullSpan) {
  const T = S.bodyThk;
  const cabS = resolveCabinetShelfSettings(cab, S);
  const bands = [];
  const pushCenter = (cy) => bands.push({ lo: cy - T / 2, hi: cy + T / 2 });
  if (isFullSpan) {
    let cumY = 0;
    const heights = stackOn(cab) ? stackedHeights(cab) : [cab.height];
    heights.forEach((bh, bi) => {
      const bKick = bi === 0 ? kickH(cab, S) : 0;
      const bH = Math.max(40, bh - bKick);
      if (bi > 0) bands.push({ lo: cumY - T, hi: cumY + T });
      const rowsInBox = stackOn(cab) ? cab.rows.filter((r) => (r.box ?? 0) === bi) : cab.rows;
      let ry = cumY;
      rowsInBox.forEach((r, ri) => {
        if (ri > 0) pushCenter(ry);
        ry += r.h;
      });
      cumY += bH;
    });
  }
  const scanCols = [];
  if (isFullSpan) {
    let ry = 0;
    cab.rows.forEach((r) => {
      r.columns.forEach((c) => scanCols.push({ rowY: ry, rowH: r.h, col: c }));
      ry += r.h;
    });
  } else if (col) {
    scanCols.push({ rowY: doorStartY, rowH: doorSpanH, col });
  }
  for (const entry of scanCols) {
    const c = entry.col;
    const nested = c.rows ?? [];
    if (nested.length > 0) {
      const total = nested.reduce((a, r) => a + r.h, 0) || 1;
      let sy = entry.rowY;
      nested.forEach((sub, si) => {
        const subH = sub.h / total * entry.rowH;
        if (si > 0) pushCenter(sy);
        sy += subH;
      });
      continue;
    }
    const hasDr = columnHasDrawers(c);
    const bank = hasDr ? drawerBank(c, entry.rowH, S) : { y: 0, h: 0 };
    const aboveBank = c.drawerAlign !== "top";
    const shelfZoneY = entry.rowY + (aboveBank ? bank.y + bank.h : 0);
    const shelfZoneH = Math.max(0, aboveBank ? entry.rowH - bank.y - bank.h : bank.y);
    if (hasDr && shelfZoneH > 20 && (c.shelves > 0 || c.splitter)) {
      pushCenter(shelfZoneY);
    }
    if (c.shelves > 0 && shelfZoneH > 20) {
      const manual = c.shelfMode === "manual" && (c.shelfPositions?.length ?? 0) > 0;
      const pos = manual ? (c.shelfPositions ?? []).slice(0, c.shelves).map((y) => clamp(y, 4, shelfZoneH - 4)) : Array.from({ length: c.shelves }, (_, k) => shelfZoneH * (k + 1) / (c.shelves + 1));
      pos.forEach((py) => pushCenter(shelfZoneY + py));
    }
    if (hasDr && c.splitter && (c.splitterShelves ?? 0) > 0 && shelfZoneH > 20) {
      const n = Math.max(1, Math.round(c.splitterShelves ?? 0));
      const manual = c.shelfMode === "manual" && (c.shelfPositions?.length ?? 0) > 0;
      const pos = manual ? (c.shelfPositions ?? []).slice(0, n).map((y) => clamp(y, 4, shelfZoneH - 4)) : Array.from({ length: n }, (_, k) => shelfZoneH * (k + 1) / (n + 1));
      pos.forEach((py) => pushCenter(shelfZoneY + py));
    }
    if ((c.rail ?? "off") !== "off" && c.railShelf) {
      railShelfYs(c, cabS, entry.rowH).forEach((ry) => pushCenter(entry.rowY + ry));
    }
    const subs = c.sub ?? [];
    if (subs.length > 0) {
      const subH = entry.rowH / subs.length;
      subs.forEach((sub, si) => {
        if (si < subs.length - 1) pushCenter(entry.rowY + (si + 1) * subH);
        if (sub.shelves > 0) {
          for (let k = 0; k < sub.shelves; k++) {
            pushCenter(entry.rowY + si * subH + subH * (k + 1) / (sub.shelves + 1));
          }
        }
      });
    }
  }
  return bands;
}
function solveMdfHingePositions(dh, baseYs, bands, cupDia, doorGap, doorStartY) {
  if (!baseYs.length || !bands.length) return { ys: baseYs, hasConflict: false };
  const clearance = Math.max(22, cupDia / 2 + 6);
  const localBands = bands.map((b) => ({
    lo: b.lo - doorStartY - doorGap - clearance,
    hi: b.hi - doorStartY - doorGap + clearance
  }));
  const minEdge = dh >= 120 ? Math.max(45, cupDia / 2 + 12) : Math.max(12, cupDia / 2 + 2);
  const loBound = Math.min(dh / 2, minEdge);
  const hiBound = Math.max(dh / 2, dh - minEdge);
  const minSep = Math.max(60, cupDia + 25);
  const hitsBand = (y) => localBands.some((b) => y > b.lo && y < b.hi);
  const minBandDist = (y) => localBands.reduce((best, b) => {
    if (y > b.lo && y < b.hi) return Math.min(best, -Math.min(y - b.lo, b.hi - y));
    const d = y <= b.lo ? b.lo - y : y - b.hi;
    return Math.min(best, d);
  }, Infinity);
  const solved = [];
  let hasConflict = false;
  for (let i = 0; i < baseYs.length; i++) {
    const y0 = baseYs[i];
    const fitsPrev = (cand) => solved.every((p) => Math.abs(p - cand) >= minSep);
    if (!hitsBand(y0) && fitsPrev(y0)) {
      solved.push(y0);
      continue;
    }
    let found = null;
    const maxShift = Math.max(40, Math.round(dh * 0.45));
    for (let d = 2; d <= maxShift; d += 2) {
      for (const cand of [y0 + d, y0 - d]) {
        if (cand >= loBound && cand <= hiBound && !hitsBand(cand) && fitsPrev(cand)) {
          found = Math.round(cand * 10) / 10;
          break;
        }
      }
      if (found !== null) break;
    }
    if (found !== null) {
      solved.push(found);
    } else {
      hasConflict = true;
      let bestY = clamp(y0, loBound, hiBound);
      let bestScore = -Infinity;
      for (let cand = loBound; cand <= hiBound; cand += 4) {
        if (!fitsPrev(cand)) continue;
        const score = minBandDist(cand);
        if (score > bestScore) {
          bestScore = score;
          bestY = Math.round(cand * 10) / 10;
        }
      }
      solved.push(bestY);
    }
  }
  return { ys: solved.sort((a, b) => a - b), hasConflict };
}
function genDoor(S, mk, door, faceW, rowH, tag, colId = "cab", ctx) {
  if (door.material === "glass") return;
  const { w: dw, h: dh, count } = doorDims(faceW, rowH, door, S);
  const { mat, thk } = doorMaterial(door, S);
  const matNote = door.material === "mdf" ? `MDF ${thk}mm` : `Plywood ${thk}mm`;
  const fullNote = door.full ? " \xB7 FULL HEIGHT (spans all boxes)" : "";
  const finish = door.material === "mdf" ? door.finish ?? S.mdfFinish : "white";
  const band = door.material === "mdf" ? mdfBand(S, finish) : { top: true, bottom: true, left: true, right: true };
  const finishNote = door.material === "mdf" ? finish === "oak" ? " \xB7 MDF oak \xB7 banding: LWLW" : " \xB7 MDF white \xB7 no banding" : " \xB7 banding: LWLW";
  const nHinges = effectiveHingeCount(door, dh);
  const baseCupYs = hingeCupYs(dh, nHinges);
  const bands = ctx?.cab && door.material === "mdf" && nHinges > 0 ? collectDoorObstacleBands(ctx.cab, S, ctx.col ?? null, ctx.doorStartY ?? 0, ctx.spanH ?? rowH, !!ctx.isFullSpan) : [];
  const solved = door.material === "mdf" && nHinges > 0 ? solveMdfHingePositions(dh, baseCupYs, bands, S.hingeCupDiameter, S.doorGap, ctx?.doorStartY ?? 0) : { ys: baseCupYs, hasConflict: false };
  const cupYs = solved.ys;
  const shiftedByShelf = cupYs.some((y, idx) => Math.abs(y - (baseCupYs[idx] ?? y)) > 0.5);
  const cupX = (j) => {
    const hingedLeft = count === 1 ? door.swing === "left" : j === 0;
    return hingedLeft ? S.hingeCupEdge : dw - S.hingeCupEdge;
  };
  const grain = mat === "plywood" || mat === "mdf" && finish === "oak";
  for (let j = 0; j < count; j++) {
    const nm = door.type === "sliding" ? `Sliding door${tag} #${j + 1}` : `Door${tag}${count === 2 ? j === 0 ? " L" : " R" : ""}`;
    const hingedLeft = count === 1 ? door.swing === "left" : j === 0;
    const cx = cupX(j);
    const screwX = clamp(hingedLeft ? cx + 9.5 : cx - 9.5, 4, Math.max(4, dw - 4));
    const holes = door.material === "mdf" && nHinges > 0 ? cupYs.flatMap((y) => {
      const sy1 = clamp(y - 22.5, 6, Math.max(6, dh - 6));
      const sy2 = clamp(y + 22.5, 6, Math.max(6, dh - 6));
      return [
        { x: cx, y, dia: S.hingeCupDiameter, depth: S.hingeCupDepth, kind: "hinge" },
        { x: screwX, y: sy1, dia: 8, depth: 12, kind: "hinge-screw" },
        { x: screwX, y: sy2, dia: 8, depth: 12, kind: "hinge-screw" }
      ];
    }) : [];
    const hingeNote = door.type === "sliding" ? " \xB7 sliding track" : door.material === "poly" ? " \xB7 no hinge cups" : ` \xB7 ${nHinges}\xD7 Universal 35mm hinge \xD8${S.hingeCupDiameter} cup + 2\xD7 \xD88mm bores${shiftedByShelf ? " (shelf-safe)" : ""}`;
    mk({
      panelKey: `door:${colId}:${j}`,
      name: nm,
      w: dw,
      h: dh,
      material: mat,
      thickness: thk,
      band,
      grain,
      holes,
      note: `${door.style} \xB7 ${matNote}${hingeNote}${finishNote}${fullNote}`
    });
  }
}
function buildCorner(cab, S, mk, T) {
  const kick = kickH(cab, S);
  const BH = cab.height - kick;
  const resolved = resolveCornerGeometry(cab);
  if (resolved.isLegacy) {
    const W2 = cab.width;
    const D2 = cab.depth;
    const K = Math.min(220, Math.round(Math.min(W2, D2) * 0.32));
    const Ld2 = Math.round(Math.hypot(W2 - K, D2 - K));
    mk({ name: "Back panel R (wall)", w: W2, h: BH, material: "plywood", thickness: T, band: { top: true } });
    mk({ name: "Back panel L (wall)", w: D2, h: BH, material: "plywood", thickness: T, band: { top: true } });
    const bot2 = mk({
      name: "Bottom (pentagon)",
      w: Math.max(40, W2 - T),
      h: Math.max(40, D2 - T),
      material: "plywood",
      thickness: T,
      grain: false,
      note: `5-sided \xB7 inset \u2212${T}mm from walls`
    });
    bot2.shape = "poly";
    bot2.outline = pentagonOutline(bot2.w, bot2.h, K);
    if (cab.type === "cornerWall") {
      const top2 = mk({
        name: "Top (pentagon)",
        w: Math.max(40, W2 - T),
        h: Math.max(40, D2 - T),
        material: "plywood",
        thickness: T,
        grain: false,
        note: `5-sided \xB7 inset \u2212${T}mm from walls`
      });
      top2.shape = "poly";
      top2.outline = pentagonOutline(top2.w, top2.h, K);
    }
    if (kick > 0 && S.kickInNesting !== false) {
      mk({
        panelKey: "kick-front",
        name: "Toe kick front",
        w: Math.max(20, Ld2 - 20),
        h: kick,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: "corner front plinth \xB7 75mm front setback"
      });
      mk({
        panelKey: "kick-side",
        name: "Toe kick side",
        w: Math.max(20, D2 - 75 - T),
        h: kick,
        qty: 2,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: "plinth side ((D - 75) - T)"
      });
    }
    cab.rows.forEach((row2, ri) => {
      const col = row2.columns[0];
      if (!col) return;
      if (col.shelves > 0 && !columnHasDrawers(col)) {
        const sh = mk({
          name: `Corner shelf R${ri + 1}`,
          w: Math.max(40, W2 - T - 2),
          h: Math.max(40, D2 - T - 2),
          qty: col.shelves,
          material: "plywood",
          thickness: T,
          grain: false,
          note: `5-sided \xB7 inset \u2212${T + 2}mm from walls`
        });
        sh.shape = "poly";
        sh.outline = pentagonOutline(sh.w, sh.h, K);
      }
      if (col.door) genDoor(S, mk, col.door, Ld2, row2.h, ` R${ri + 1}`);
      if (columnHasDrawers(col)) col.drawers.forEach((dr, i) => genStandardDrawer(S, mk, dr, Ld2, ` R${ri + 1}`, i, void 0, void 0, cab));
    });
    return;
  }
  const { outline, w: W, d: D, sideCount, style, syncScope, blindInfo, returnEdges, wallEdges, edgeRoles } = resolved;
  const isBlind = style === "blindBase" || style === "leMans";
  const shapeNote = `${sideCount}-sided \xB7 ${style}`;
  const plyBack = cab.backMaterial === "plywood";
  const backMat = plyBack ? "plywood" : "back";
  const backT = backThkOf(cab, S);
  const cabS = resolveCabinetShelfSettings(cab, S);
  const frontSetback = Math.min(40, Math.max(4, cabS.shelfFrontSetback));
  const shelfElevations = [];
  if (syncScope === "full") {
    let curY = 0;
    cab.rows.forEach((row2) => {
      const col = row2.columns[0];
      if (col && col.shelves > 0 && !columnHasDrawers(col) && row2.h > 20) {
        const manual = col.shelfMode === "manual" && (col.shelfPositions?.length ?? 0) > 0;
        const positions = manual ? (col.shelfPositions ?? []).slice(0, col.shelves).map((y) => clamp(y, 4, row2.h - 4)) : Array.from({ length: col.shelves }, (_, k) => row2.h * (k + 1) / (col.shelves + 1));
        positions.forEach((p) => shelfElevations.push(curY + p));
      }
      curY += row2.h;
    });
  }
  const buildShelfPinHoles = (panelW, panelH, isWallStrip = false) => {
    if (shelfElevations.length === 0 || panelW < 40 || panelH < 40) return [];
    const nPins = Math.max(1, Math.round(cabS.shelfHolesPerSide));
    const minX = 16;
    const maxX = Math.max(minX, panelW - 16);
    const edgeOff = Math.min(cabS.shelfHoleCenter, panelW / 2 - 8);
    const xs = isWallStrip && panelW < 140 ? [panelW / 2] : [clamp(edgeOff, minX, maxX), clamp(panelW - edgeOff, minX, maxX)];
    const uniqueXs = xs.length === 2 && Math.abs(xs[1] - xs[0]) < 20 ? [panelW / 2] : xs;
    const holes = [];
    const minY = Math.max(8, T + 4);
    const maxY = Math.max(minY, panelH - T - 4);
    shelfElevations.forEach((sy) => {
      for (let j = 0; j < nPins; j++) {
        const offsetJ = (j - (nPins - 1) / 2) * cabS.shelfHoleSpacing;
        const yy = clamp(sy + offsetJ, minY, maxY);
        uniqueXs.forEach((x) => {
          holes.push({
            x: Math.round(x * 10) / 10,
            y: Math.round(yy * 10) / 10,
            dia: cabS.holeDiameter,
            depth: 12,
            kind: "shelf"
          });
        });
      }
    });
    return holes;
  };
  if (isBlind && blindInfo) {
    const backW = plyBack ? W : Math.max(20, Math.round((W - 2) * 10) / 10);
    const backH = plyBack ? BH : Math.max(20, Math.round((BH - 2) * 10) / 10);
    mk({
      name: "Back veneer (wall)",
      w: backW,
      h: backH,
      material: backMat,
      thickness: backT,
      grain: plyBack,
      note: plyBack ? `${style} plywood back` : `${style} applied outer back (${backT}mm veneer, \u22122mm W/H)`
    });
    mk({
      name: "Side panel L",
      w: D,
      h: BH,
      material: "plywood",
      thickness: T,
      band: { right: true },
      holes: buildShelfPinHoles(D, BH, false),
      note: `${style} full-height side`
    });
    mk({
      name: "Side panel R",
      w: D,
      h: BH,
      material: "plywood",
      thickness: T,
      band: { left: true },
      holes: buildShelfPinHoles(D, BH, false),
      note: `${style} full-height side`
    });
    mk({
      name: "Bottom",
      w: Math.max(40, W - 2 * T),
      h: Math.max(40, D - backT),
      material: "plywood",
      thickness: T,
      grain: false,
      note: `${style} inset bottom (W \u2212 2T, D \u2212 ${backT}mm back)`
    });
    mk({
      name: "Top",
      w: Math.max(40, W - 2 * T),
      h: Math.max(40, D - backT),
      material: "plywood",
      thickness: T,
      grain: false,
      note: `${style} inset top (W \u2212 2T, D \u2212 ${backT}mm back)`
    });
    mk({
      name: "Blind front panel",
      w: Math.max(60, blindInfo.blindPanelMm),
      h: BH,
      material: "plywood",
      thickness: T,
      band: { top: true, left: true, right: true },
      note: `${style} fixed blind stile`
    });
    if (blindInfo.fillerMm > 0) {
      mk({
        name: "Corner filler strip",
        w: blindInfo.fillerMm,
        h: BH,
        material: "plywood",
        thickness: T,
        band: { left: true, right: true },
        note: "corner door clearance filler"
      });
    }
    if (kick > 0 && S.kickInNesting !== false) {
      mk({
        panelKey: "kick-front",
        name: "Toe kick front",
        w: Math.max(20, W),
        h: kick,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: `${style} plinth`
      });
      mk({
        panelKey: "kick-side",
        name: "Toe kick side",
        w: Math.max(20, D - 75 - T),
        h: kick,
        qty: 2,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: "plinth side ((D \u2212 75) \u2212 T)"
      });
    }
    cab.rows.forEach((row2, ri) => {
      const col = row2.columns[0];
      if (!col) return;
      if (syncScope === "full" && col.shelves > 0 && !columnHasDrawers(col)) {
        mk({
          name: `Corner shelf R${ri + 1}`,
          w: Math.max(60, W - 2 * T - 4),
          h: Math.max(60, D - backT - 2 - frontSetback),
          qty: col.shelves,
          material: "plywood",
          thickness: T,
          grain: false,
          note: `${style} shelf \xB7 \u2212${T + 2}mm sides / \u2212${backT + 2}mm back`
        });
      }
      if (col.door) genDoor(S, mk, col.door, blindInfo.doorOpeningMm, row2.h, ` R${ri + 1}`);
      if (columnHasDrawers(col)) col.drawers.forEach((dr, i) => genStandardDrawer(S, mk, dr, blindInfo.doorOpeningMm, ` R${ri + 1}`, i, void 0, void 0, cab));
    });
    return;
  }
  const isHMinus33 = cab.cornerSpec?.constructionMethod === "h-minus-33";
  const sideH = isHMinus33 ? Math.max(40, Math.round((BH - 2 * T) * 10) / 10) : BH;
  const topBotInsets = syncScope === "full" && !isHMinus33 ? edgeRoles.map((r) => r === "structural" ? T : r === "backVeneer" ? backT : 0) : outline.map(() => 0);
  const topBotRaw = offsetPolygonEdgesInward(outline, topBotInsets);
  const topBotBounds = polygonBounds(topBotRaw);
  const topBotNorm = normalizeOutline(topBotRaw);
  const spindleHole = resolved.lazySusanSpindleHole && cab.cornerSpec ? (() => {
    const tray = buildLazySusanTrayPath(W, D, cab.cornerSpec.returnDepthMm, resolved.hand);
    return [
      {
        x: Math.max(20, Math.min(topBotNorm.w - 20, Math.round((tray.cx - topBotBounds.minX) * 10) / 10)),
        y: Math.max(20, Math.min(topBotNorm.d - 20, Math.round((tray.cy - topBotBounds.minY) * 10) / 10)),
        dia: 8,
        depth: Math.min(T, 10),
        kind: "fitting"
      }
    ];
  })() : [];
  const insetNote = isHMinus33 ? `H\u2212${Math.round(2 * T * 10) / 10} method \xB7 full outer top/bottom` : edgeRoles.includes("backVeneer") ? `inset \u2212${T}mm sides / \u2212${backT}mm back` : `inset \u2212${T}mm sides`;
  const bot = mk({
    name: `Bottom (${sideCount}-sided)`,
    w: topBotNorm.w,
    h: topBotNorm.d,
    material: "plywood",
    thickness: T,
    grain: false,
    holes: spindleHole,
    note: `${shapeNote} \xB7 ${insetNote}`
  });
  bot.shape = "poly";
  bot.outline = topBotNorm.outline;
  const top = mk({
    name: `Top (${sideCount}-sided)`,
    w: topBotNorm.w,
    h: topBotNorm.d,
    material: "plywood",
    thickness: T,
    grain: false,
    note: `${shapeNote} \xB7 ${insetNote}`
  });
  top.shape = "poly";
  top.outline = topBotNorm.outline;
  if (syncScope === "full") {
    returnEdges.forEach((edge) => {
      if (edge.lengthMm >= 40) {
        mk({
          name: edge.label,
          w: edge.lengthMm,
          h: sideH,
          material: "plywood",
          thickness: T,
          band: edge.side === "L" ? { right: true } : { left: true },
          holes: buildShelfPinHoles(edge.lengthMm, sideH, false),
          note: isHMinus33 ? `${shapeNote} \xB7 H\u2212${Math.round(2 * T * 10) / 10} side between full Top/Bot (${T}mm)` : `${shapeNote} \xB7 full-height side (${T}mm)`
        });
      }
    });
    const edgesToEmit = style === "custom" ? wallEdges.slice(0, Math.min(2, wallEdges.length)) : wallEdges;
    edgesToEmit.forEach((edge) => {
      if (edge.lengthMm < 40) return;
      if (edge.kind === "backVeneer") {
        const backW = plyBack ? edge.lengthMm : Math.max(20, Math.round((edge.lengthMm - 2) * 10) / 10);
        const backH = plyBack ? BH : Math.max(20, Math.round((BH - 2) * 10) / 10);
        mk({
          name: edge.label,
          w: backW,
          h: backH,
          material: backMat,
          thickness: backT,
          grain: plyBack,
          holes: [],
          note: plyBack ? `${shapeNote} \xB7 plywood back` : `${shapeNote} \xB7 applied outer back (${backT}mm veneer, \u22122mm W/H)`
        });
      } else {
        const panelW = edge.buttDeductT ? Math.max(20, Math.round((edge.lengthMm - T) * 10) / 10) : edge.lengthMm;
        mk({
          name: edge.label,
          w: panelW,
          h: sideH,
          material: "plywood",
          thickness: T,
          band: { top: true },
          holes: buildShelfPinHoles(panelW, sideH, true),
          note: isHMinus33 ? edge.buttDeductT ? `${shapeNote} \xB7 H\u2212${Math.round(2 * T * 10) / 10} wall (${edge.lengthMm} \u2212 ${T} butt inside return)` : `${shapeNote} \xB7 H\u2212${Math.round(2 * T * 10) / 10} structural wall (${T}mm)` : edge.buttDeductT ? `${shapeNote} \xB7 ${edge.lengthMm} \u2212 ${T} butt inside return` : `${shapeNote} \xB7 structural wall (${T}mm)`
        });
      }
    });
  }
  const Ld = resolved.doorSegment?.widthMm ?? Math.round(Math.hypot(W * 0.5, D * 0.5));
  if (kick > 0 && S.kickInNesting !== false) {
    mk({
      panelKey: "kick-front",
      name: "Toe kick front",
      w: Math.max(20, Ld - 20),
      h: kick,
      material: "plywood",
      thickness: T,
      matId: defaultPlyId(S),
      note: `${style} front plinth`
    });
    const retA = returnEdges[0]?.lengthMm ?? D;
    const retB = returnEdges[1]?.lengthMm ?? D;
    const sideA = Math.max(20, retA - 75 - T);
    const sideB = Math.max(20, retB - 75 - T);
    if (Math.abs(sideA - sideB) < 1) {
      mk({
        panelKey: "kick-side",
        name: "Toe kick side",
        w: sideA,
        h: kick,
        qty: 2,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: `return plinth ((${retA} \u2212 75) \u2212 ${T})`
      });
    } else {
      mk({
        panelKey: "kick-side-1",
        name: "Toe kick side e2",
        w: sideA,
        h: kick,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: `return plinth ((${retA} \u2212 75) \u2212 ${T})`
      });
      mk({
        panelKey: "kick-side-2",
        name: "Toe kick side e4",
        w: sideB,
        h: kick,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: `return plinth ((${retB} \u2212 75) \u2212 ${T})`
      });
    }
  }
  cab.rows.forEach((row2, ri) => {
    const col = row2.columns[0];
    if (!col) return;
    if (syncScope === "full" && col.shelves > 0 && !columnHasDrawers(col)) {
      const shelfInsets = edgeRoles.map(
        (r) => r === "structural" ? T + 2 : r === "backVeneer" ? backT + 2 : frontSetback
      );
      const insetRaw = offsetPolygonEdgesInward(outline, shelfInsets);
      const insetBounds = polygonBounds(insetRaw);
      const insetNorm = normalizeOutline(insetRaw);
      const shelfHole = resolved.lazySusanSpindleHole && cab.cornerSpec ? (() => {
        const tray = buildLazySusanTrayPath(W, D, cab.cornerSpec.returnDepthMm, resolved.hand);
        return [
          {
            x: Math.max(20, Math.min(insetNorm.w - 20, Math.round((tray.cx - insetBounds.minX) * 10) / 10)),
            y: Math.max(20, Math.min(insetNorm.d - 20, Math.round((tray.cy - insetBounds.minY) * 10) / 10)),
            dia: 8,
            depth: Math.min(T, 10),
            kind: "fitting"
          }
        ];
      })() : [];
      const sh = mk({
        name: `Corner shelf R${ri + 1}`,
        w: Math.max(60, Math.round(insetNorm.w * 10) / 10),
        h: Math.max(60, Math.round(insetNorm.d * 10) / 10),
        qty: col.shelves,
        material: "plywood",
        thickness: T,
        grain: false,
        holes: shelfHole,
        note: `${shapeNote} \xB7 inset \u2212${T + 2}mm sides / \u2212${backT + 2}mm back`
      });
      sh.shape = "poly";
      sh.outline = insetNorm.outline;
    }
    if (col.door) {
      if (resolved.doorSegment && resolved.doorSegment2 && (style === "lazySusan" || style === "magic")) {
        genDoor(S, mk, col.door, resolved.doorSegment.widthMm, row2.h, ` L-wing R${ri + 1}`);
        genDoor(S, mk, col.door, resolved.doorSegment2.widthMm, row2.h, ` R-wing R${ri + 1}`);
      } else {
        genDoor(S, mk, col.door, Ld, row2.h, ` R${ri + 1}`);
      }
    }
    if (columnHasDrawers(col)) col.drawers.forEach((dr, i) => genStandardDrawer(S, mk, dr, Ld, ` R${ri + 1}`, i, void 0, void 0, cab));
  });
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
function transformLocalPoint(x, y, partW, partH, rotDeg, mirrorX = false, mirrorY = false) {
  const [rx, ry] = rotDeg === 0 ? [x, y] : rotPointDeg(x, y, partW, partH, rotDeg);
  if (!mirrorX && !mirrorY) return [rx, ry];
  const dims = rotatedDims(partW, partH, rotDeg);
  return [mirrorX ? dims.w - rx : rx, mirrorY ? dims.h - ry : ry];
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
  const area = polygonArea2(pts);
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
function polygonSignedArea2(pts) {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    sum += x1 * y2 - x2 * y1;
  }
  return sum / 2;
}
function polygonArea2(pts) {
  return Math.abs(polygonSignedArea2(pts));
}
function partBaseOutline(part) {
  if (isPolygonPart(part)) {
    const cleaned = cleanPolygon(part.outline);
    if (cleaned.length >= 3 && polygonArea2(cleaned) > 1e-4) return cleaned;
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
    const a = polygonArea2(partBaseOutline(part));
    if (a > 1e-4) return a;
  }
  return Math.max(0, part.w * part.h);
}
function placedPolyPoints(pp) {
  const rotDeg = effectiveRotDeg(pp);
  const mirrorX = Boolean(pp.mirrorX);
  const mirrorY = Boolean(pp.mirrorY);
  const base = partBaseOutline(pp.part);
  return base.map(([x, y]) => {
    const [lx, ly] = transformLocalPoint(x, y, pp.part.w, pp.part.h, rotDeg, mirrorX, mirrorY);
    return [pp.x + lx, pp.y + ly];
  });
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

// src/lib/nesting.ts
function nestingPartKey(part) {
  return [part.cabId, part.name, part.w, part.h, part.material, part.matId ?? "", part.thickness].join("|");
}
var DRAWER_SLIDE_GROOVE_OVERHANG_MM = 3;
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
function filterNestGroupsByMaterial(groups, matSel, S) {
  if (!matSel || matSel === "all") return groups;
  return groups.filter(
    (g) => g.key === matSel || nestingMaterialGroupKey({ material: g.material, matId: g.matId ?? void 0 }, S) === matSel
  );
}
function measureSheetMinPartGapMm(placed) {
  const n = placed.length;
  if (n < 2) return null;
  let best = Infinity;
  const polys = new Array(n).fill(null);
  const getPoly = (idx) => {
    let p = polys[idx];
    if (!p) {
      const pp = placed[idx];
      if (isNonRectPolygonPart(pp.part)) {
        p = placedPolyPoints(pp);
      } else {
        p = [
          [pp.x, pp.y],
          [pp.x + pp.w, pp.y],
          [pp.x + pp.w, pp.y + pp.h],
          [pp.x, pp.y + pp.h]
        ];
      }
      polys[idx] = p;
    }
    return p;
  };
  for (let i = 0; i < n; i++) {
    const a = placed[i];
    const aPoly = isNonRectPolygonPart(a.part);
    for (let j = i + 1; j < n; j++) {
      const b = placed[j];
      const dx = Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w));
      const dy = Math.max(0, a.y - (b.y + b.h), b.y - (a.y + a.h));
      const boxDist = dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy);
      if (boxDist >= best) continue;
      let dist = boxDist;
      if (aPoly || isNonRectPolygonPart(b.part)) {
        dist = polygonsMinDistance(getPoly(i), getPoly(j));
      }
      if (dist < best) {
        best = dist;
        if (best <= 0) return 0;
      }
    }
  }
  return Number.isFinite(best) ? Number(best.toFixed(2)) : null;
}
function resolveSheetCutParams(sheet, S) {
  const mode = S.cncSimulation?.cutBitMode ?? "auto-from-gap";
  const baseMargin = Math.max(0, Number(S.sheetMargin ?? 4.01));
  const baseGap = Math.max(0, Number(S.partClearance || (S.bitDiameter ? S.bitDiameter + 0.01 : 4.01)));
  const baseBit = Number(S.bitDiameter || 4);
  if (mode === "auto-from-gap" && sheet) {
    const hasTag = sheet.recommendedCutBitMm === 4 || sheet.recommendedCutBitMm === 6;
    const realGap = sheet.placed.length >= 2 ? measureSheetMinPartGapMm(sheet.placed) : null;
    if (!hasTag || sheet.bitDecisionReason === "manual-measured") {
      if (realGap !== null) {
        const bitMm = realGap >= 6.01 - 0.05 ? 6 : 4;
        return {
          bitMm,
          gapMm: bitMm === 6 ? 6.01 : realGap,
          marginMm: sheet.effectiveMarginMm ?? baseMargin,
          headroomX: Boolean(sheet.headroomX),
          headroomY: Boolean(sheet.headroomY),
          reason: "manual-measured",
          isAutoBit: true
        };
      }
    }
    if (hasTag) {
      if (sheet.recommendedCutBitMm === 6 && realGap !== null && realGap < 6.01 - 0.05) {
        return {
          bitMm: 4,
          gapMm: Number(Math.min(Math.max(0, realGap), 5.95).toFixed(2)),
          marginMm: sheet.effectiveMarginMm ?? baseMargin,
          headroomX: Boolean(sheet.headroomX),
          headroomY: Boolean(sheet.headroomY),
          reason: "manual-measured",
          isAutoBit: true
        };
      }
      return {
        bitMm: sheet.recommendedCutBitMm,
        gapMm: sheet.effectiveGapMm ?? (sheet.recommendedCutBitMm === 6 ? SMART_BIT_6_GAP : SMART_BIT_4_GAP),
        marginMm: sheet.effectiveMarginMm ?? baseMargin,
        headroomX: Boolean(sheet.headroomX),
        headroomY: Boolean(sheet.headroomY),
        reason: sheet.bitDecisionReason,
        isAutoBit: true
      };
    }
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
var NEST_OTHER_EDGE_CLEARANCE = 4.01;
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
var QARNAWI_SPARE_METHOD_ID = "method-mohammad-qarnawi";
var SPARE_TOE_KICK_WIDTHS_MM = [115, 110, 100, 90, 80];
var SPARE_TOE_KICK_MIN_LEN_MM = 400;
function resolveSpareToeKickWidthsMm(S) {
  const raw = Number(S.spareKickWidthMm);
  if (Number.isFinite(raw) && raw >= 40 && raw <= 300) {
    const cap = Math.round(raw * 10) / 10;
    return [cap, ...SPARE_TOE_KICK_WIDTHS_MM.filter((w) => w < cap)];
  }
  return [...SPARE_TOE_KICK_WIDTHS_MM];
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
  const baseClr = Math.max(0, S.partClearance || (S.bitDiameter ? S.bitDiameter * 1.05 : 4.01));
  const origin = S.cncSimulation?.origin ?? "bottom-left";
  const clampAxis = group.clampAxis ?? (S.nestDirection === "Y" ? "Y" : "X");
  const margin = Math.max(0, S.sheetMargin ?? 0);
  const widthCascade = resolveSpareToeKickWidthsMm(S);
  const smallestW = widthCascade[widthCascade.length - 1] ?? 80;
  const minLen = SPARE_TOE_KICK_MIN_LEN_MM;
  const spareCabId = S.activeMethodId === QARNAWI_SPARE_METHOD_ID ? "spare:qarnawi-kick-115" : "spare:toe-kick";
  let groupSpareCount = 0;
  const groupWidthsSet = /* @__PURE__ */ new Set();
  const nextSheets = group.sheets.map((sheet) => {
    const clr = Math.max(
      baseClr,
      sheet.effectiveGapMm ?? (sheet.recommendedCutBitMm === 6 ? SMART_BIT_6_GAP : baseClr)
    );
    const margins = nestSheetEdgeMargins(
      S.sheetMargin ?? 0,
      clr,
      origin,
      clampAxis,
      sheet.recommendedCutBitMm ?? S.bitDiameter
    );
    const minX = Math.max(0, margins.left - margin);
    const minY = Math.max(0, margins.bottom - margin);
    const maxX = sheet.sheetW - margin - margins.right;
    const maxY = sheet.sheetH - margin - margins.top;
    if (maxX - minX < smallestW || maxY - minY < smallestW) return sheet;
    const allPlaced = sheet.placed.slice();
    const added = [];
    const sheetWidthsSet = /* @__PURE__ */ new Set();
    const polyCache = allPlaced.map((p) => isNonRectPolygonPart(p.part) ? { placed: p, poly: placedPolyPoints(p) } : null);
    let lastFreeRects = [];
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
    const makeSparePlaced = (px, py, pw, ph, stripLen, stripW, horizontal) => {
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
    const hasPolyOnSheet = polyCache.some(Boolean);
    for (const stripW of widthCascade) {
      if (maxX - minX < stripW || maxY - minY < stripW) continue;
      const freeRects = [{ x: minX, y: minY, w: maxX - minX, h: maxY - minY }];
      for (const p of allPlaced) {
        const ex = Math.max(minX, p.x - clr);
        const ey = Math.max(minY, p.y - clr);
        const er = Math.min(maxX, p.x + p.w + clr);
        const et = Math.min(maxY, p.y + p.h + clr);
        if (er > ex && et > ey) {
          splitFreeRects(freeRects, er - ex, et - ey, { x: ex, y: ey, w: er - ex, h: et - ey }, stripW);
        }
        if (!freeRects.length || freeRects.length > 600) break;
      }
      for (let guard = 0; guard < 240 && freeRects.length > 0; guard++) {
        let best = null;
        for (const fr2 of freeRects) {
          if (fr2.w + 1e-3 < stripW || fr2.h + 1e-3 < stripW) continue;
          if (fr2.w >= minLen && fr2.h >= stripW) {
            const len = Math.floor(fr2.w);
            const count = Math.max(1, Math.floor((fr2.h + clr) / (stripW + clr)));
            const score = count * len;
            if (!best || len > best.len || len === best.len && score > best.score) {
              best = { rect: fr2, horizontal: true, len, count, score };
            }
          }
          if (!S.grainLock && fr2.h >= minLen && fr2.w >= stripW) {
            const len = Math.floor(fr2.h);
            const count = Math.max(1, Math.floor((fr2.w + clr) / (stripW + clr)));
            const score = count * len;
            if (!best || len > best.len || len === best.len && score > best.score) {
              best = { rect: fr2, horizontal: false, len, count, score };
            }
          }
        }
        if (!best) break;
        const fr = best.rect;
        const stripLen = best.len;
        const px = fr.x;
        const py = fr.y;
        const pw = best.horizontal ? stripLen : stripW;
        const ph = best.horizontal ? stripW : stripLen;
        if (stripCollides(px, py, pw, ph)) {
          let placedFallback = false;
          for (let i = 1; i < best.count; i++) {
            const fpx = best.horizontal ? fr.x : fr.x + i * (stripW + clr);
            const fpy = best.horizontal ? fr.y + i * (stripW + clr) : fr.y;
            if (stripCollides(fpx, fpy, pw, ph)) continue;
            const pp2 = makeSparePlaced(fpx, fpy, pw, ph, stripLen, stripW, best.horizontal);
            allPlaced.push(pp2);
            polyCache.push(null);
            added.push(pp2);
            sheetWidthsSet.add(stripW);
            const ex2 = Math.max(minX, pp2.x - clr);
            const ey2 = Math.max(minY, pp2.y - clr);
            const er2 = Math.min(maxX, pp2.x + pp2.w + clr);
            const et2 = Math.min(maxY, pp2.y + pp2.h + clr);
            splitFreeRects(freeRects, er2 - ex2, et2 - ey2, { x: ex2, y: ey2, w: er2 - ex2, h: et2 - ey2 }, stripW);
            placedFallback = true;
            break;
          }
          if (!placedFallback) {
            const idx = freeRects.indexOf(fr);
            if (idx >= 0) freeRects.splice(idx, 1);
          }
          continue;
        }
        const pp = makeSparePlaced(px, py, pw, ph, stripLen, stripW, best.horizontal);
        allPlaced.push(pp);
        polyCache.push(null);
        added.push(pp);
        sheetWidthsSet.add(stripW);
        const ex = Math.max(minX, pp.x - clr);
        const ey = Math.max(minY, pp.y - clr);
        const er = Math.min(maxX, pp.x + pp.w + clr);
        const et = Math.min(maxY, pp.y + pp.h + clr);
        splitFreeRects(freeRects, er - ex, et - ey, { x: ex, y: ey, w: er - ex, h: et - ey }, stripW);
      }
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
          const pp = makeSparePlaced(bestPoly.px, bestPoly.py, bestPoly.pw, bestPoly.ph, bestPoly.len, stripW, bestPoly.horizontal);
          allPlaced.push(pp);
          polyCache.push(null);
          added.push(pp);
          sheetWidthsSet.add(stripW);
          const ex = Math.max(minX, pp.x - clr);
          const ey = Math.max(minY, pp.y - clr);
          const er = Math.min(maxX, pp.x + pp.w + clr);
          const et = Math.min(maxY, pp.y + pp.h + clr);
          splitFreeRects(freeRects, er - ex, et - ey, { x: ex, y: ey, w: er - ex, h: et - ey }, stripW);
        }
      }
      lastFreeRects = freeRects;
    }
    if (!added.length) return sheet;
    groupSpareCount += added.length;
    const widthsUsed = [...sheetWidthsSet].sort((a, b) => b - a);
    widthsUsed.forEach((w) => groupWidthsSet.add(w));
    const addedArea = added.reduce((sum, p) => sum + p.w * p.h, 0);
    const nextUsedArea = sheet.usedArea + addedArea;
    const sheetArea = Math.max(1, sheet.sheetW * sheet.sheetH);
    const remainingOffcuts = lastFreeRects.filter((r) => r.w >= S.minOffcut && r.h >= S.minOffcut).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 1).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h }));
    return {
      ...sheet,
      placed: allPlaced,
      usedArea: nextUsedArea,
      util: Math.min(1, nextUsedArea / sheetArea),
      offcuts: remainingOffcuts.length ? remainingOffcuts : (sheet.offcuts ?? []).filter((o) => !added.some((a) => rectsOverlapWithGap(o, a, clr))),
      spareKickCount: added.length,
      spareKickWidthMm: widthsUsed[0] ?? widthCascade[0],
      spareKickWidthsUsed: widthsUsed
    };
  });
  if (!groupSpareCount || nextSheets.length !== group.sheets.length) return group;
  const totalArea = nextSheets.reduce((s, sh) => s + sh.usedArea, 0);
  const totalSheetArea = nextSheets.reduce((s, sh) => s + Math.max(1, sh.sheetW * sh.sheetH), 0);
  const groupWidthsUsed = [...groupWidthsSet].sort((a, b) => b - a);
  return {
    ...group,
    sheets: nextSheets,
    totalArea,
    avgUtil: totalSheetArea > 0 ? Math.min(1, totalArea / totalSheetArea) : group.avgUtil,
    partCount: group.partCount + groupSpareCount,
    spareKickCount: groupSpareCount,
    spareKickWidthMm: groupWidthsUsed[0] ?? widthCascade[0],
    spareKickWidthsUsed: groupWidthsUsed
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
var SMART_BIT_4_GAP = 4.01;
var SMART_BIT_6_GAP = 6.01;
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
function applyManualPlacementsToGroups(groups, manual, S) {
  const hasManual = !!manual && Object.keys(manual).length > 0;
  return groups.map((rawGroup) => {
    const g = stampGroupInstanceKeys(rawGroup);
    if (!hasManual) return g;
    const sheets = g.sheets.map((s) => ({ ...s, placed: [] }));
    const removedOnSheet = /* @__PURE__ */ new Set();
    const editedSheets = /* @__PURE__ */ new Set();
    let touched = false;
    g.sheets.forEach((srcSheet, srcIdx) => {
      srcSheet.placed.forEach((pp) => {
        const key = pp.instanceKey;
        const ov = manual[key];
        if (!ov) {
          sheets[srcIdx].placed.push(pp);
          return;
        }
        if (ov.removed && isSpareToeKickPart(pp.part)) {
          touched = true;
          removedOnSheet.add(srcIdx);
          editedSheets.add(srcIdx);
          return;
        }
        if (ov.removed && !isSpareToeKickPart(pp.part)) {
          sheets[srcIdx].placed.push(pp);
          return;
        }
        touched = true;
        const tgtIdx = Math.max(0, Math.min(sheets.length - 1, Math.round(ov.sheetIndex)));
        editedSheets.add(srcIdx);
        editedSheets.add(tgtIdx);
        const nextDeg = ov.rotDeg === 0 || ov.rotDeg === 90 || ov.rotDeg === 180 || ov.rotDeg === 270 ? ov.rotDeg : ov.rotated === pp.rotated ? effectiveRotDeg(pp) : ov.rotated ? 90 : 0;
        const nextRot = nextDeg === 90 || nextDeg === 270;
        const baseDims = rotatedDims(pp.part.w, pp.part.h, nextDeg);
        const nextMirrorX = ov.mirrorX !== void 0 ? Boolean(ov.mirrorX) : Boolean(pp.mirrorX);
        const nextMirrorY = ov.mirrorY !== void 0 ? Boolean(ov.mirrorY) : Boolean(pp.mirrorY);
        sheets[tgtIdx].placed.push({
          ...pp,
          x: Math.round(ov.x * 10) / 10,
          y: Math.round(ov.y * 10) / 10,
          w: baseDims.w,
          h: baseDims.h,
          rotated: nextRot,
          rotDeg: nextDeg,
          ...nextMirrorX ? { mirrorX: true } : { mirrorX: false },
          ...nextMirrorY ? { mirrorY: true } : { mirrorY: false }
        });
      });
    });
    if (!touched) return g;
    const clr = Math.max(0, S.partClearance || (S.bitDiameter ? S.bitDiameter * 1.05 : 4.01));
    const margin = Math.max(0, S.sheetMargin ?? 0);
    const origin = S.cncSimulation?.origin ?? "bottom-left";
    const clampAxis = g.clampAxis ?? (S.nestDirection === "Y" ? "Y" : "X");
    const margins = nestSheetEdgeMargins(margin, clr, origin, clampAxis);
    let totalArea = 0;
    let totalParts = 0;
    let totalSpareKicks = 0;
    sheets.forEach((s, idx) => {
      const SW = s.sheetW || S.sheetW;
      const SH = s.sheetH || S.sheetH;
      const useW = Math.max(1, SW - 2 * margin);
      const useH = Math.max(1, SH - 2 * margin);
      s.usedArea = s.placed.reduce((a, p) => a + partRealArea(p.part), 0);
      s.util = Math.min(1, s.usedArea / (useW * useH));
      s.spareKickCount = s.placed.reduce((a, p) => a + (isSpareToeKickPart(p.part) ? 1 : 0), 0);
      totalArea += s.usedArea;
      totalParts += s.placed.length;
      totalSpareKicks += s.spareKickCount;
      if (editedSheets.has(idx)) {
        const realGap = measureSheetMinPartGapMm(s.placed);
        if (realGap !== null) {
          s.recommendedCutBitMm = realGap >= SMART_BIT_6_GAP - 0.05 ? 6 : 4;
          s.effectiveGapMm = realGap;
          s.bitDecisionReason = "manual-measured";
        }
      }
      if (removedOnSheet.has(idx)) {
        const minX = Math.max(0, margins.left - margin);
        const minY = Math.max(0, margins.bottom - margin);
        const maxX = SW - margin - margins.right;
        const maxY = SH - margin - margins.top;
        const minOff = Math.max(0, S.minOffcut ?? 0);
        const restored = largestFreeRectInBounds(s.placed, minX, minY, maxX, maxY, minOff);
        s.offcuts = restored ? [restored] : [];
      }
    });
    const avgUtil = sheets.length ? sheets.reduce((a, s) => a + s.util, 0) / sheets.length : 0;
    return {
      ...g,
      sheets,
      totalArea,
      partCount: totalParts,
      spareKickCount: totalSpareKicks,
      avgUtil
    };
  });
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
function pathHitsClamp(path, clamp2, toolRadius) {
  const rect = { left: clamp2.x, right: clamp2.x + clamp2.width, bottom: clamp2.y, top: clamp2.y + clamp2.height };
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
      if (holeTool.diameter > hole.dia) {
        issues.push({ level: "error", message: `T${holeTool.toolNumber} drill \xD8${holeTool.diameter}mm is larger than the ${hole.kind} hole \xD8${hole.dia}mm.` });
      } else if (Math.abs(hole.dia - holeTool.diameter) > 0.1) {
        issues.push({ level: "warning", message: `${hole.kind} hole \xD8${hole.dia}mm differs from T${holeTool.toolNumber} drill \xD8${holeTool.diameter}mm; check the intended drilling strategy.` });
      }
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
    for (const clamp2 of setup.clamps) {
      if (![clamp2.x, clamp2.y, clamp2.width, clamp2.height].every(Number.isFinite) || clamp2.width <= 0 || clamp2.height <= 0) {
        issues.push({ level: "error", message: "Clamp zones must have finite coordinates and positive width/height." });
        break;
      }
      const clampRight = clamp2.x + clamp2.width;
      const clampTop = clamp2.y + clamp2.height;
      if (clamp2.x < stockLeft || clamp2.y < stockBottom || clampRight > stockLeft + setup.stockWidth || clampTop > stockBottom + setup.stockHeight) {
        issues.push({ level: "warning", message: `Clamp "${clamp2.id}" extends outside the configured stock area.` });
      }
      if (pathHitsClamp(path, clamp2, path.toolDiameter / 2)) {
        issues.push({ level: "error", message: `T${path.toolNumber} ${path.kind} cutter sweep may hit clamp "${clamp2.id}".` });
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
  const mx = Boolean(placed.mirrorX);
  const my = Boolean(placed.mirrorY);
  const local = deg === 0 && !mx && !my ? [x, y] : transformLocalPoint(x, y, placed.part.w, placed.part.h, deg, mx, my);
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
      const grooveLength = sideLength + 2 * overhangMm;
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
    const isRail = hole.kind === "rail";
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
    const kindLabel = isHinge ? "Hinge Cup \xD835" : isHingeScrew ? `Hinge Screw \xD8${hole.dia}` : hole.kind === "through" ? `Through Bore \xD8${hole.dia}` : isRail ? `Rail Bracket \xD8${hole.dia}` : isShelf ? `Shelf Pin \xD8${hole.dia}` : isFitting ? `Fitting \xD8${hole.dia}` : hole.kind === "slide" ? `Slide Bore \xD8${hole.dia}` : `Bore \xD8${hole.dia}`;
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

// tests/dividerRailGapDialect.regression.test.ts
function baseSettings(overrides = {}) {
  return {
    ...DEFAULT_SETTINGS,
    ...overrides,
    cncSimulation: {
      ...DEFAULT_SETTINGS.cncSimulation,
      ...overrides.cncSimulation ?? {}
    }
  };
}
function rectPart(name, w, h, cabId = "c1") {
  return {
    cabId,
    cabName: "Test Cab",
    name,
    w,
    h,
    qty: 1,
    material: "plywood",
    thickness: 16.5,
    band: {},
    note: "",
    holes: [],
    grooves: []
  };
}
function placedRect(name, x, y, w, h, instanceKey) {
  return {
    part: rectPart(name, w, h),
    x,
    y,
    w,
    h,
    rotated: false,
    ...instanceKey ? { instanceKey } : {}
  };
}
{
  const S = baseSettings({
    railHoleTopOffset1: 70,
    railHoleTopOffset2: 102,
    railHoleDepth: 1
  });
  const cab = makeCabinet("tall", 1200, 2200, 575, "Nested Subcol");
  cab.hasToeKick = false;
  cab.rows = [
    {
      id: "r1",
      h: 2200 - 2 * S.bodyThk,
      columns: [
        {
          id: "c1",
          w: 1200 - 2 * S.bodyThk,
          shelves: 0,
          drawers: 0,
          door: "none",
          rail: "off",
          rows: [
            {
              id: "sr1",
              h: 900,
              columns: [
                { id: "sc1", w: 500, shelves: 0, drawers: 0, door: "none", rail: "single" },
                { id: "sc2", w: 500, shelves: 0, drawers: 0, door: "none", rail: "off" }
              ]
            },
            {
              id: "sr2",
              h: 1200,
              columns: [{ id: "sc3", w: 1e3, shelves: 0, drawers: 0, door: "none", rail: "off" }]
            }
          ]
        }
      ]
    }
  ];
  const parts = generateCabinetParts(cab, S);
  const subDiv = parts.find((p) => p.name.startsWith("Sub col divider"));
  assert.ok(subDiv, "Expected Sub col divider to be generated");
  const subDivRailHoles = subDiv.holes.filter((h) => h.kind === "rail");
  assert.equal(subDivRailHoles.length, 2, "Sub col divider must receive 2 hanging rail pilot holes");
  for (const h of subDivRailHoles) {
    assert.equal(h.depth, 1, "Rail hole depth must stay 1mm");
    assert.ok(Math.abs(h.x - subDiv.w / 2) < 0.01, "Rail hole X must be centered on divider width");
  }
  const divYs = subDivRailHoles.map((h) => h.y).sort((a, b) => a - b);
  assert.ok(
    Math.abs(divYs[1] - (subDiv.h - 70)) < 0.2,
    `Upper divider rail hole (${divYs[1]}) must be 70mm from divider top (${subDiv.h})`
  );
  assert.ok(
    Math.abs(divYs[0] - (subDiv.h - 102)) < 0.2,
    `Lower divider rail hole (${divYs[0]}) must be 102mm from divider top (${subDiv.h})`
  );
  const sideL = parts.find((p) => p.name === "Side panel L");
  assert.ok(sideL, "Expected Side panel L");
  const sideRailHoles = sideL.holes.filter((h) => h.kind === "rail");
  assert.equal(sideRailHoles.length, 2, "Side panel L must receive 2 rail holes for the nested sub-row");
  const maxSideY = Math.max(...sideRailHoles.map((h) => h.y));
  assert.ok(
    maxSideY < 1e3,
    `Side panel L rail hole Y (${maxSideY}) must reference nested sub-row top, not full cabinet height (${sideL.h})`
  );
}
{
  const S = baseSettings({ railHoleTopOffset1: 70, railHoleTopOffset2: 102, railHoleDepth: 1 });
  const cab = makeCabinet("tall", 1200, 2200, 575, "Main Div Nested");
  cab.hasToeKick = false;
  cab.rows = [
    {
      id: "r1",
      h: 2200 - 2 * S.bodyThk,
      columns: [
        { id: "c1", w: 500, shelves: 0, drawers: 0, door: "none", rail: "off" },
        {
          id: "c2",
          w: 600,
          shelves: 0,
          drawers: 0,
          door: "none",
          rail: "off",
          rows: [
            {
              id: "sr1",
              h: 900,
              columns: [{ id: "sc1", w: 600, shelves: 0, drawers: 0, door: "none", rail: "single" }]
            },
            {
              id: "sr2",
              h: 1200,
              columns: [{ id: "sc2", w: 600, shelves: 0, drawers: 0, door: "none", rail: "off" }]
            }
          ]
        }
      ]
    }
  ];
  const parts = generateCabinetParts(cab, S);
  const mainDiv = parts.find((p) => p.name.startsWith("Vertical divider R1C1"));
  assert.ok(mainDiv, "Expected Vertical divider R1C1");
  const divRailHoles = mainDiv.holes.filter((h) => h.kind === "rail");
  assert.equal(divRailHoles.length, 2, "Main vertical divider must receive 2 rail holes");
  const maxY = Math.max(...divRailHoles.map((h) => h.y));
  assert.ok(
    maxY < 1e3,
    `Main vertical divider rail hole Y (${maxY}) must reference nested sub-row top instead of full divider top (${mainDiv.h})`
  );
}
{
  const S = baseSettings({
    bitDiameter: 4,
    partClearance: 4.01,
    cncSimulation: { ...DEFAULT_SETTINGS.cncSimulation, cutBitMode: "auto-from-gap" }
  });
  const profile = S.machineProfiles?.[0];
  assert.ok(profile, "Expected default machine profile");
  const sheet6 = {
    index: 0,
    key: "plywood:16.5",
    material: "plywood",
    matId: null,
    thickness: 16.5,
    sheetW: 1220,
    sheetH: 2440,
    placed: [
      placedRect("A", 10, 10, 300, 400),
      placedRect("B", 316.01, 10, 300, 400)
    ],
    offcuts: [],
    util: 0.1,
    usedArea: 24e4,
    strategy: "test"
  };
  assert.equal(measureSheetMinPartGapMm(sheet6.placed), 6.01);
  const cp6 = resolveSheetCutParams(sheet6, S);
  assert.equal(cp6.bitMm, 6, "Untagged sheet with 6.01mm gap must resolve to 6mm bit");
  assert.equal(cp6.gapMm, 6.01);
  const tool6 = resolveJobTooling(profile, cp6.gapMm, "auto-from-gap");
  assert.equal(tool6.cutTool?.diameter, 6, "CNC tooling must auto-pick \xD86mm bit");
  const sheetRoomy = {
    ...sheet6,
    placed: [
      placedRect("A", 10, 10, 300, 400),
      placedRect("B", 330, 10, 300, 400)
    ]
  };
  const cpRoomy = resolveSheetCutParams(sheetRoomy, S);
  assert.equal(cpRoomy.bitMm, 6, "Untagged roomy sheet (>=6.01mm gap) must resolve to 6mm bit");
  assert.equal(resolveJobTooling(profile, cpRoomy.gapMm, "auto-from-gap").cutTool?.diameter, 6);
  const sheet4 = {
    ...sheet6,
    placed: [
      placedRect("A", 10, 10, 300, 400),
      placedRect("B", 314.01, 10, 300, 400)
    ]
  };
  assert.equal(measureSheetMinPartGapMm(sheet4.placed), 4.01);
  const cp4 = resolveSheetCutParams(sheet4, S);
  assert.equal(cp4.bitMm, 4, "Untagged sheet with 4.01mm gap must resolve to 4mm bit");
  assert.equal(resolveJobTooling(profile, cp4.gapMm, "auto-from-gap").cutTool?.diameter, 4);
  const sheetTightened = {
    ...sheet6,
    recommendedCutBitMm: 6,
    effectiveGapMm: 6.01,
    bitDecisionReason: "group-6mm",
    placed: [
      placedRect("A", 10, 10, 300, 400),
      placedRect("B", 315.8, 10, 300, 400)
    ]
  };
  const cpTight = resolveSheetCutParams(sheetTightened, S);
  assert.equal(cpTight.bitMm, 4, "Tagged 6mm sheet with actual 5.8mm gap must step down to 4mm");
  assert.equal(resolveCutBitFromGap(cpTight.gapMm), 4);
  assert.equal(resolveJobTooling(profile, cpTight.gapMm, "auto-from-gap").cutTool?.diameter, 4);
  const grp = {
    key: "plywood:16.5",
    label: "Plywood",
    material: "plywood",
    matId: null,
    thickness: 16.5,
    sheetW: 1220,
    sheetH: 2440,
    sheets: [
      {
        ...sheet6,
        recommendedCutBitMm: 4,
        effectiveGapMm: 4.01,
        bitDecisionReason: "kept-4mm",
        placed: [
          placedRect("A", 10, 10, 300, 400, "kA"),
          placedRect("B", 314.01, 10, 300, 400, "kB")
        ]
      }
    ],
    totalArea: 24e4,
    partCount: 2,
    avgUtil: 0.1,
    unplaced: 0,
    unplacedParts: [],
    strategy: "test"
  };
  const moved = applyManualPlacementsToGroups(
    [grp],
    { kB: { sheetIndex: 0, x: 320, y: 10, rotated: false } },
    S
  );
  const sMoved = moved[0].sheets[0];
  assert.equal(sMoved.recommendedCutBitMm, 6, "Manual move to 10mm gap must promote sheet to 6mm");
  assert.equal(sMoved.bitDecisionReason, "manual-measured");
  assert.equal(sMoved.effectiveGapMm, 10);
}
{
  const S = baseSettings({
    bitDiameter: 4,
    partClearance: 4.01,
    fillSpareToeKicks: true,
    spareToeKickWidths: [115, 110, 100, 90, 80]
  });
  const grp6 = {
    key: "plywood:16.5",
    label: "Plywood",
    material: "plywood",
    matId: null,
    thickness: 16.5,
    sheetW: 1220,
    sheetH: 2440,
    sheets: [
      {
        index: 0,
        key: "plywood:16.5",
        material: "plywood",
        matId: null,
        thickness: 16.5,
        sheetW: 1220,
        sheetH: 2440,
        recommendedCutBitMm: 6,
        effectiveGapMm: 6.01,
        bitDecisionReason: "sheet-expand-6mm",
        placed: [placedRect("Side", 6.01, 6.01, 500, 2e3)],
        offcuts: [],
        util: 0.3,
        usedArea: 1e6,
        strategy: "test"
      }
    ],
    totalArea: 1e6,
    partCount: 1,
    avgUtil: 0.3,
    unplaced: 0,
    unplacedParts: [],
    strategy: "test"
  };
  const filled = fillQarnawiSpareToeKicks(grp6, S);
  const gapAfterFill = measureSheetMinPartGapMm(filled.sheets[0].placed);
  assert.ok(
    gapAfterFill === null || gapAfterFill >= 6,
    `Spare toe kicks must preserve >=6.01mm gap on 6mm sheet (got ${gapAfterFill}mm)`
  );
}
{
  const allDialects = postProcessorRegistry.listProfiles();
  const exact = allDialects.find((d) => d.model.toLowerCase().includes("syntec 6ma atc"));
  assert.ok(exact, "Expected Syntec 6MA ATC dialect in postProcessorRegistry");
  assert.equal(exact.fileExtension, ".TXT", "Syntec 6MA ATC file extension must be .TXT");
}
{
  const izzat = createIzzat12ToolPreset();
  const izzatT5 = izzat.tools.find((t) => t.toolNumber === 5);
  assert.ok(izzatT5, "Izzat profile must define T5 slot");
  assert.equal(izzatT5.enabled, false, "Izzat T5 must be disabled/empty");
  assert.equal(izzatT5.diameter, 0, "Izzat T5 diameter must be 0 when empty");
  const qarnawi = createQarnawi20ToolPreset();
  const qarnawiT5 = qarnawi.tools.find((t) => t.toolNumber === 5);
  assert.ok(qarnawiT5, "Qarnawi profile must still have T5");
  assert.notEqual(qarnawiT5.toolId, izzatT5.toolId, "Qarnawi T5 must not be altered by Izzat T5 preset");
  const legacySettings = migrateSettings({
    ...DEFAULT_SETTINGS,
    machineProfiles: [
      {
        ...izzat,
        tools: izzat.tools.map(
          (t) => t.toolNumber === 5 ? { ...t, toolId: "TL-05-UP5", name: "T5 Upcut Groove \xD85mm", kind: "router", toolShape: "upcut", diameter: 5, plungeRate: 9e3 } : t
        )
      }
    ]
  });
  const migratedT5 = legacySettings.machineProfiles[0].tools.find((t) => t.toolNumber === 5);
  assert.equal(migratedT5.enabled, false, "Legacy unmodified Izzat T5 must migrate to disabled/empty");
  assert.equal(migratedT5.toolId, "TL-05-EMPTY");
  assert.equal(legacySettings.cncSimulation.shelfDrawerHoleToolChoice, "t4", "Default choice must be t4");
  const legacyDrill49Settings = migrateSettings({
    ...DEFAULT_SETTINGS,
    machineProfiles: [
      {
        ...izzat,
        tools: izzat.tools.map(
          (t) => t.toolNumber === 5 ? { ...t, toolId: "TL-05-DRILL49", name: "T5 Drill \xD84.9mm", kind: "drill", toolShape: "drill", diameter: 4.9, plungeRate: 18e3 } : t
        )
      }
    ]
  });
  assert.equal(legacyDrill49Settings.machineProfiles[0].tools.find((t) => t.toolNumber === 5).enabled, false);
  const customSettings = migrateSettings({
    ...DEFAULT_SETTINGS,
    machineProfiles: [
      {
        ...izzat,
        feed6mm12000PlungeAll9000MigratedV1: true,
        tools: izzat.tools.map(
          (t) => t.toolNumber === 5 ? { ...t, toolId: "CUSTOM-T5", name: "My Custom T5", kind: "router", toolShape: "downcut", diameter: 5.5, plungeRate: 11e3 } : t
        )
      }
    ]
  });
  const preservedT5 = customSettings.machineProfiles[0].tools.find((t) => t.toolNumber === 5);
  assert.equal(preservedT5.toolId, "CUSTOM-T5", "Custom Izzat T5 must not be overwritten");
  assert.equal(preservedT5.diameter, 5.5);
  assert.equal(preservedT5.plungeRate, 11e3);
}
{
  const izzat = createIzzat12ToolPreset();
  const qarnawi = createQarnawi20ToolPreset();
  const samplePart = {
    ...rectPart("Side panel L", 560, 720),
    holes: [
      { x: 50, y: 200, dia: 4, depth: 12, kind: "shelf" },
      { x: 50, y: 232, dia: 4.9, depth: 12, kind: "shelf" },
      { x: 50, y: 120, dia: 4.9, depth: 12, kind: "slide" },
      { x: 280, y: 650, dia: 4, depth: 1, kind: "rail" },
      { x: 500, y: 400, dia: 35, depth: 13, kind: "hinge" }
    ],
    grooves: [{ x1: 18, y1: 0, x2: 18, y2: 720, width: 8, depth: 8, kind: "back-groove" }]
  };
  const pathsT5 = generateToolpaths(samplePart, izzat, void 0, { shelfDrawerHoleToolChoice: "t5" });
  const hole0 = pathsT5.find((p) => p.id === "hole-0");
  const hole1 = pathsT5.find((p) => p.id === "hole-1" || p.id.startsWith("hole-1-"));
  const hole2 = pathsT5.find((p) => p.id === "hole-2" || p.id.startsWith("hole-2-"));
  const railHole = pathsT5.find((p) => p.id === "hole-3");
  const hingeHole = pathsT5.find((p) => p.id.startsWith("hole-4"));
  assert.equal(hole0?.toolNumber, 4, "4mm shelf hole must route to T4");
  assert.equal(hole1?.toolNumber, 4, "4.9mm shelf hole must route to T4");
  assert.equal(hole2?.toolNumber, 4, "4.9mm slide hole must route to T4");
  assert.equal(railHole?.toolNumber, 4, "1mm rail mark must stay on T4");
  assert.equal(railHole?.depth, 1, "1mm rail mark depth must stay 1mm");
  assert.notEqual(hingeHole?.toolNumber, 5, "35mm hinge cup must never route to T5");
  const opsT5 = recognizePartOperations(samplePart, izzat, baseSettings(), void 0, { shelfDrawerHoleToolChoice: "t5" });
  assert.equal(opsT5[0].toolNumber, 4);
  assert.equal(opsT5[1].toolNumber, 4);
  assert.equal(opsT5[2].toolNumber, 4);
  assert.equal(opsT5[3].toolNumber, 4, "Rail mark op must stay on T4");
  const pathsQ = generateToolpaths(samplePart, qarnawi, void 0, { shelfDrawerHoleToolChoice: "t5" });
  assert.notEqual(pathsQ.find((p) => p.id === "hole-0")?.toolNumber, 5);
  const sheetForT4 = {
    index: 0,
    key: "plywood@16.5@def",
    material: "plywood",
    matId: null,
    thickness: 16.5,
    sheetW: 1220,
    sheetH: 2440,
    placed: [{ part: samplePart, x: 20, y: 20, w: samplePart.w, h: samplePart.h, rotated: false }],
    offcuts: [],
    util: 0.2,
    usedArea: samplePart.w * samplePart.h,
    strategy: "test"
  };
  const gcodeT4 = generateCncSheetProgram(
    sheetForT4,
    izzat,
    { stockWidth: 1220, stockHeight: 2440, stockThickness: 16.5, safeZ: 70, origin: "bottom-left", clamps: [] },
    { grooveDepth: 8, tabCount: 0, tabWidth: 0, tabThickness: 0, sheetMargin: 10, toolOverrides: { shelfDrawerHoleToolChoice: "t5" } }
  );
  assert.doesNotMatch(gcodeT4.program, /\bT5\b/, "Generated G-code must not call retired T5 on Izzat");
  assert.match(gcodeT4.program, /\bT4\b/, "Generated G-code must use T4 for shelf/slide holes on Izzat");
  assert.ok(IZZAT_MACHINE_PROFILE_ID !== QARNAWI_MACHINE_PROFILE_ID);
}
{
  const S = baseSettings({ railHoleTopOffset1: 70, railHoleTopOffset2: 102, railHoleDepth: 1 });
  const cab = makeCabinet("tall", 1200, 2200, 575, "Multi-Row Rail");
  cab.hasToeKick = false;
  cab.rows = [
    {
      id: "r1",
      h: 900,
      columns: [
        { id: "c1", w: 580, shelves: 0, drawers: 0, door: "none", rail: "single" },
        { id: "c2", w: 580, shelves: 0, drawers: 0, door: "none", rail: "off" }
      ]
    },
    {
      id: "r2",
      h: 1264,
      columns: [
        { id: "c3", w: 580, shelves: 2, drawers: 0, door: "none", rail: "off" },
        { id: "c4", w: 580, shelves: 2, drawers: 0, door: "none", rail: "off" }
      ]
    }
  ];
  const parts = generateCabinetParts(cab, S);
  const sideL = parts.find((p) => p.name === "Side panel L");
  const divR1 = parts.find((p) => p.name.startsWith("Vertical divider R1C1"));
  const divR2 = parts.find((p) => p.name.startsWith("Vertical divider R2C1"));
  const sideR = parts.find((p) => p.name === "Side panel R");
  const sideLRails = sideL.holes.filter((h) => h.kind === "rail");
  assert.equal(sideLRails.length, 2, "Lower row Side L must receive 2 rail holes");
  assert.ok(Math.max(...sideLRails.map((h) => h.y)) < 900, "Lower row outer side rail holes must measure from row top, not cabinet top");
  assert.equal(divR1.holes.filter((h) => h.kind === "rail").length, 2, "Owning divider R1C1 must receive 2 rail holes");
  assert.equal(divR2.holes.filter((h) => h.kind === "rail").length, 0, "Unrelated divider R2C1 must NOT receive rail holes");
  assert.equal(sideR.holes.filter((h) => h.kind === "rail").length, 0, "Opposite non-rail Side R must NOT receive rail holes");
}
{
  const S = baseSettings();
  const plyId = S.plyMaterials[0]?.id ?? "def";
  const makeGrp = (key, material, matId) => ({
    key,
    label: key,
    material,
    matId,
    thickness: 18,
    sheetW: 1220,
    sheetH: 2440,
    sheets: [],
    totalArea: 0,
    partCount: 1,
    avgUtil: 0.5,
    unplaced: 0,
    unplacedParts: [],
    strategy: "test"
  });
  const allGroups = [
    makeGrp(`plywood@18@${plyId}`, "plywood", plyId),
    makeGrp("mdf@18@def", "mdf", null),
    makeGrp(`back@6@${plyId}`, "back", plyId)
  ];
  assert.equal(filterNestGroupsByMaterial(allGroups, "all", S).length, 3);
  const onlyPly = filterNestGroupsByMaterial(allGroups, `plywood@${plyId}`, S);
  assert.deepEqual(onlyPly.map((g) => g.material), ["plywood"]);
  const onlyMdf = filterNestGroupsByMaterial(allGroups, "mdf@def", S);
  assert.deepEqual(onlyMdf.map((g) => g.material), ["mdf"]);
  const onlyBack = filterNestGroupsByMaterial(allGroups, `back@${plyId}`, S);
  assert.deepEqual(onlyBack.map((g) => g.material), ["back"]);
}
console.log("PASS dividerRailGapDialect.regression.test.ts");
