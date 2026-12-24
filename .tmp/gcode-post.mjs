// tests/gcode.post.test.ts
import assert from "node:assert/strict";

// src/lib/atcTools.ts
var ATC_TDB_GROUP_NOTES = "No notes";
var ATC_TDB_TOOL_LIBRARY_ID = "atc-tools-tdb-v2";
var CUSTOM_CNC_TOOL_LIBRARY_ID = "custom-cnc-v1";
var ATC_OPERATION_TOOLING_RULES_ID = "atc-t5-clear-t4-cut-configurable-clamp-v5";
var ATC_T5_LINEAR_CLEAR_TOOL_NUMBER = 5;
var ATC_T5_LINEAR_CLEAR_DEPTH = 8;
var ATC_T4_CUT_TOOL_NUMBER = 4;
var ATC_T5_TOOL_NUMBER = 5;
var ATC_CLAMP_HOLE_DIAMETER = 10;
var ATC_CLAMP_HOLE_DEFAULT_DEPTH = 6;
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
function findEnabled4mmFlatRouter(profile2) {
  if (!profile2) return void 0;
  const candidates = profile2.tools.filter((t) => isFlatRouterSlot(t) && Math.abs(t.diameter - 4) <= 0.1);
  if (!candidates.length) return void 0;
  const active = candidates.find((t) => t.toolNumber === profile2.activeCutToolNumber);
  if (active) return active;
  return candidates.find((t) => t.toolShape === "slot-drill") ?? candidates[0];
}
function findEnabled6mmFlatRouter(profile2) {
  if (!profile2) return void 0;
  const candidates = profile2.tools.filter((t) => isFlatRouterSlot(t) && Math.abs(t.diameter - 6) <= 0.1);
  if (!candidates.length) return void 0;
  return candidates.find((t) => t.toolNumber === 6) ?? candidates.find((t) => t.toolShape === "grooving-cutter") ?? candidates.find((t) => t.toolShape === "compression" || t.toolShape === "slot-drill") ?? candidates[0];
}
function findEnabled35mmHingeBoringTool(profile2) {
  if (!profile2) return void 0;
  const enabled35 = profile2.tools.filter(
    (t) => t.enabled && t.kind === "drill" && (t.toolShape === "hinge-boring" || Math.abs(t.diameter - 35) <= 1)
  );
  if (!enabled35.length) return void 0;
  return enabled35.find((t) => t.toolNumber === ATC_HINGE_CUP_PREFERRED_TOOL_NUMBER) ?? enabled35.find((t) => t.toolShape === "hinge-boring") ?? enabled35[0];
}
function resolveAutoHoleTool(profile2, holeDia, holeKind, fallbackCutTool) {
  if (!profile2) return fallbackCutTool;
  const t4 = findEnabled4mmFlatRouter(profile2);
  const t6 = findEnabled6mmFlatRouter(profile2);
  const t35 = findEnabled35mmHingeBoringTool(profile2);
  if (holeKind === "hinge" || Math.abs(holeDia - 35) <= 1) {
    return t35 ?? t4 ?? fallbackCutTool;
  }
  if (holeDia <= 6.05) {
    return t4 ?? fallbackCutTool;
  }
  return t6 ?? t4 ?? fallbackCutTool;
}
function resolveAutoGrooveTool(profile2, grooveWidth, grooveKind, fallbackCutTool) {
  if (!profile2) return fallbackCutTool;
  const t4 = findEnabled4mmFlatRouter(profile2);
  const t6 = findEnabled6mmFlatRouter(profile2);
  if (grooveKind === "slot") {
    return (t6 && t6.diameter <= grooveWidth + 0.01 ? t6 : void 0) ?? (fallbackCutTool && fallbackCutTool.diameter <= grooveWidth + 0.01 ? fallbackCutTool : void 0) ?? t4 ?? fallbackCutTool;
  }
  if (grooveWidth <= 6.05) {
    return t4 ?? (fallbackCutTool && fallbackCutTool.diameter <= grooveWidth + 0.01 ? fallbackCutTool : void 0) ?? fallbackCutTool;
  }
  return (t6 && t6.diameter <= grooveWidth + 0.01 ? t6 : void 0) ?? (fallbackCutTool && fallbackCutTool.diameter <= grooveWidth + 0.01 ? fallbackCutTool : void 0) ?? t4 ?? fallbackCutTool;
}
function resolveAutoCutoutTool(profile2, minSpanMm, fallbackCutTool) {
  if (!profile2) return fallbackCutTool;
  const t4 = findEnabled4mmFlatRouter(profile2);
  const t6 = findEnabled6mmFlatRouter(profile2);
  if (minSpanMm > 6.05 && t6) return t6;
  if (t4 && minSpanMm > t4.diameter + 0.01) return t4;
  return fallbackCutTool ?? t6 ?? t4;
}
function findEnabledToolByNumber(profile2, toolNumber, allowDrill = false) {
  if (!profile2 || !toolNumber || toolNumber <= 0) return void 0;
  return profile2.tools.find(
    (t) => t.toolNumber === toolNumber && t.enabled && t.diameter > 0 && (allowDrill ? t.kind === "router" || t.kind === "drill" : t.kind === "router" && t.toolShape !== "ball-nose")
  );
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
function applyPanelOverrideToPart(part2, cab, method, axis = "none") {
  const key = part2.panelKey;
  const ov = key ? cab.panelOverrides?.[key] : void 0;
  let next = {
    ...part2,
    edgeThicknessMm: ov?.edgeThicknessMm ?? part2.edgeThicknessMm ?? method.edgeThicknessMm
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
function pushSafeFittingHole(part2, x, y, dia, depth) {
  const rad = dia / 2;
  if (x - rad < 2 || x + rad > part2.w - 2 || y - rad < 2 || y + rad > part2.h - 2) return false;
  const maxDepth = Math.max(4, Math.min(depth, part2.thickness));
  for (const existing of part2.holes) {
    if (Math.hypot(existing.x - x, existing.y - y) < (existing.dia + dia) / 2 + 1.5) return false;
  }
  for (const gr of part2.grooves) {
    const nx = Math.max(Math.min(gr.x1, gr.x2), Math.min(x, Math.max(gr.x1, gr.x2)));
    const ny = Math.max(Math.min(gr.y1, gr.y2), Math.min(y, Math.max(gr.y1, gr.y2)));
    if (Math.hypot(x - nx, y - ny) < rad + 1) return false;
  }
  const hole = { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, dia, depth: maxDepth, kind: "fitting" };
  part2.holes.push(hole);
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
  groupName: true,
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
    groupName: rawFields?.groupName ?? DEFAULT_LABEL_FIELDS.groupName ?? true,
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
  groupName: true,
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
  base.machineProfiles = savedMachineProfiles.filter((profile2) => profile2 && typeof profile2.id === "string").map((profile2) => {
    if (profile2.customConfigured === true || profile2.toolLibraryId === "custom-cnc-v1") {
      const fallbackTools = defaultMachineTools();
      const slotCount = Math.max(
        12,
        profile2.toolChangerSlots ?? 0,
        Array.isArray(profile2.tools) ? profile2.tools.length : 0
      );
      const tools2 = Array.from({ length: slotCount }, (_, index) => {
        const toolNumber = index + 1;
        const savedTool = Array.isArray(profile2.tools) ? profile2.tools.find((tool) => tool.toolNumber === toolNumber) : void 0;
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
        if (profile2.id === IZZAT_MACHINE_PROFILE_ID && merged.toolNumber === 5 && (merged.toolId === "TL-05-DRILL49" || merged.toolId === "TL-05-UP5" || merged.kind === "drill" && Math.abs(merged.diameter - 4.9) <= 0.15 || merged.kind === "router" && merged.toolShape === "upcut" && merged.name === "T5 Upcut Groove \xD85mm" && Math.abs(merged.diameter - 5) <= 0.05)) {
          return createIzzatEmptyT5Slot();
        }
        return merged;
      });
      const validControllers2 = /* @__PURE__ */ new Set(["grbl", "mach3", "linuxcnc", "syntec-atc", "artcam-atc", "iso-tap"]);
      const controller = validControllers2.has(profile2.controller) ? profile2.controller : "syntec-atc";
      const activeCutTool = tools2.find(
        (tool) => tool.toolNumber === profile2.activeCutToolNumber && tool.enabled && tool.kind === "router"
      ) ?? tools2.find((tool) => tool.enabled && tool.kind === "router") ?? tools2[0];
      const normalizedWorkAreaX = (profile2.id === IZZAT_MACHINE_PROFILE_ID || profile2.id === QARNAWI_MACHINE_PROFILE_ID) && profile2.workAreaX === 3050 && profile2.workAreaY === 3050 ? 1220 : profile2.workAreaX;
      const isLinkedWorkshopProfile = profile2.id === IZZAT_MACHINE_PROFILE_ID || profile2.id === QARNAWI_MACHINE_PROFILE_ID;
      return {
        ...profile2,
        id: profile2.id || uid(),
        name: typeof profile2.name === "string" && profile2.name.trim() ? profile2.name.trim() : "Custom CNC Machine",
        customConfigured: true,
        controller: isLinkedWorkshopProfile ? "syntec-atc" : controller,
        postDialectId: isLinkedWorkshopProfile ? "syntec-e60-atc" : profile2.postDialectId,
        homeX: isLinkedWorkshopProfile ? 0 : profile2.homeX,
        homeY: isLinkedWorkshopProfile ? 3050 : profile2.homeY,
        parkZ: isLinkedWorkshopProfile ? 120 : profile2.parkZ,
        defaultSafeZ: isLinkedWorkshopProfile ? 70 : profile2.defaultSafeZ,
        workAreaX: normalizedWorkAreaX,
        toolChangerSlots: profile2.toolChangerSlots ?? slotCount,
        extensionDrillUnit: profile2.extensionDrillUnit ? {
          ...profile2.extensionDrillUnit,
          dustHose: profile2.extensionDrillUnit.dustHose ?? createDefaultDustHoseConfig()
        } : profile2.id === QARNAWI_MACHINE_PROFILE_ID ? {
          ...createDefaultExtensionDrillUnit(),
          enabled: false,
          unitName: "9-Spindle Drill Unit (Auto-PLC)",
          drillToolCode: "T21",
          dustHose: createDefaultDustHoseConfig()
        } : void 0,
        tools: tools2,
        activeCutToolNumber: activeCutTool?.toolNumber ?? 1,
        activeDrillToolNumber: tools2.some(
          (tool) => tool.toolNumber === profile2.activeDrillToolNumber && tool.enabled && tool.kind === "drill"
        ) ? profile2.activeDrillToolNumber : 0
      };
    }
    if (profile2.toolLibraryId === ARTCAM_TDB_TOOL_LIBRARY_ID) {
      const defaults = defaultMachineTools();
      const tools2 = Array.from({ length: 12 }, (_, index) => {
        const toolNumber = index + 1;
        const savedTool = Array.isArray(profile2.tools) ? profile2.tools.find((tool) => tool.toolNumber === toolNumber) : void 0;
        return { ...defaults[index], ...savedTool ?? {}, toolNumber };
      });
      const activeCutTool = tools2.find(
        (tool) => tool.toolNumber === profile2.activeCutToolNumber && tool.enabled && tool.kind === "router"
      ) ?? tools2.find((tool) => tool.enabled && tool.kind === "router");
      const hasCabinetToolMap = tools2.some(
        (tool) => tool.toolNumber === ATC_T4_CUT_TOOL_NUMBER && tool.enabled && tool.toolShape === "end-mill"
      ) && tools2.some(
        (tool) => tool.toolNumber === ATC_T5_LINEAR_CLEAR_TOOL_NUMBER && tool.enabled && tool.toolShape === "end-mill"
      );
      return {
        ...profile2,
        id: profile2.id || uid(),
        controller: "syntec-atc",
        operationToolingId: hasCabinetToolMap ? ATC_OPERATION_TOOLING_RULES_ID : "",
        tools: tools2,
        activeCutToolNumber: hasCabinetToolMap ? ATC_T4_CUT_TOOL_NUMBER : activeCutTool?.toolNumber ?? 1,
        activeDrillToolNumber: tools2.some(
          (tool) => tool.toolNumber === profile2.activeDrillToolNumber && tool.enabled && tool.kind === "drill"
        ) ? profile2.activeDrillToolNumber : 0,
        sourceTdbWarnings: Array.isArray(profile2.sourceTdbWarnings) ? profile2.sourceTdbWarnings : []
      };
    }
    const legacySyntecAtcPreset = profile2.controller === "syntec-atc" && (profile2.toolLibraryId === "atc-tools-tdb-v1" || profile2.name === "Syntec ATC \xB7 ATC TOOLS.tdb");
    const importedAtcToolLibrary = profile2.toolLibraryId === ATC_TDB_TOOL_LIBRARY_ID || profile2.toolLibraryId === "atc-tools-tdb-v1" || profile2.name === "Syntec ATC \xB7 ATC TOOLS.tdb" || profile2.name === "Syntec ATC \xB7 ATC CNC.tdb";
    const migrateToTdbTools = !importedAtcToolLibrary;
    const initializeReferenceToolData = !profile2.tools?.length || profile2.tools.some((tool) => !Number.isFinite(tool.stepOverPercent) || !Number.isFinite(tool.spindleSpeed));
    const initializeAtcTooling = profile2.operationToolingId !== ATC_OPERATION_TOOLING_RULES_ID;
    const savedProfileName = typeof profile2.name === "string" && profile2.name.trim() ? profile2.name.trim() : "Machine profile";
    const tools = Array.from({ length: 12 }, (_, index) => {
      const toolNumber = index + 1;
      const savedTool = Array.isArray(profile2.tools) ? profile2.tools.find((tool) => tool.toolNumber === toolNumber) : void 0;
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
      (tool) => tool.toolNumber === profile2.activeDrillToolNumber && tool.enabled && tool.kind === "drill"
    );
    const activeDrillToolNumber = requestedDrillTool?.toolNumber ?? tools.find((tool) => tool.enabled && tool.kind === "drill")?.toolNumber ?? 0;
    return {
      ...profile2,
      id: profile2.id || uid(),
      name: legacySyntecAtcPreset || savedProfileName === "Syntec ATC \xB7 ATC TOOLS.tdb" ? "Syntec ATC \xB7 ATC CNC.tdb" : migrateToTdbTools && (savedProfileName === "GRBL router" || savedProfileName === "Generic router (estimate only)") ? "Syntec ATC \xB7 ATC CNC.tdb" : savedProfileName,
      controller: "syntec-atc",
      toolLibraryId: ATC_TDB_TOOL_LIBRARY_ID,
      operationToolingId: ATC_OPERATION_TOOLING_RULES_ID,
      spindleSpeedConfigured: legacySyntecAtcPreset || initializeReferenceToolData ? defaultAtcProfile.spindleSpeedConfigured : !migrateToTdbTools && profile2.spindleSpeedConfigured === true,
      spindleSpeed: legacySyntecAtcPreset || initializeReferenceToolData ? defaultAtcProfile.spindleSpeed : !migrateToTdbTools && profile2.spindleSpeedConfigured === true && Number.isFinite(profile2.spindleSpeed) && profile2.spindleSpeed > 0 ? profile2.spindleSpeed : 0,
      toolDiameter: defaultAtcProfile.toolDiameter,
      maxStepDown: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile2.maxStepDown) ? profile2.maxStepDown : 0,
      feedRate: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile2.feedRate) ? profile2.feedRate : 0,
      plungeRate: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile2.plungeRate) ? profile2.plungeRate : 0,
      rapidRate: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile2.rapidRate) ? profile2.rapidRate : 0,
      tools,
      activeCutToolNumber,
      activeDrillToolNumber
    };
  }).map((profile2) => {
    const firstTool = profile2.tools.find((tool) => tool.toolNumber === profile2.activeCutToolNumber);
    return {
      ...profile2,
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
  base.edgeBandDeductionEnabled = base.edgeBandDeductionEnabled === true;
  base.edgeBandThicknessMm = typeof base.edgeBandThicknessMm === "number" && Number.isFinite(base.edgeBandThicknessMm) && base.edgeBandThicknessMm >= 0 && base.edgeBandThicknessMm <= 5 ? Math.round(base.edgeBandThicknessMm * 100) / 100 : 1;
  for (const profile2 of base.machineProfiles) {
    profile2.kerfOffsetMm = typeof profile2.kerfOffsetMm === "number" && Number.isFinite(profile2.kerfOffsetMm) ? Math.max(-0.5, Math.min(0.5, Math.round(profile2.kerfOffsetMm * 100) / 100)) : 0;
    profile2.holeDiameterOffsetMm = typeof profile2.holeDiameterOffsetMm === "number" && Number.isFinite(profile2.holeDiameterOffsetMm) ? Math.max(-0.5, Math.min(0.5, Math.round(profile2.holeDiameterOffsetMm * 100) / 100)) : 0;
    let activeCutTool = profile2.tools.find(
      (tool) => tool.toolNumber === profile2.activeCutToolNumber && tool.enabled && tool.kind === "router"
    );
    if (!activeCutTool) {
      activeCutTool = profile2.tools.find((tool) => tool.enabled && tool.kind === "router");
      if (!activeCutTool) {
        activeCutTool = profile2.tools.find((tool) => tool.toolNumber === 1);
        const defaultRouter = defaultMachineTools(profile2.toolDiameter, profile2.maxStepDown, profile2.feedRate, profile2.plungeRate)[0];
        Object.assign(activeCutTool, defaultRouter);
      }
      profile2.activeCutToolNumber = activeCutTool.toolNumber;
    }
    let activeDrillTool = profile2.activeDrillToolNumber === 0 ? void 0 : profile2.tools.find(
      (tool) => tool.toolNumber === profile2.activeDrillToolNumber && tool.enabled && tool.kind === "drill"
    );
    if (profile2.activeDrillToolNumber !== 0 && !activeDrillTool) {
      activeDrillTool = profile2.tools.find((tool) => tool.toolNumber === 2 && tool.toolNumber !== activeCutTool.toolNumber);
      if (!activeDrillTool) {
        activeDrillTool = profile2.tools.find((tool) => tool.toolNumber !== activeCutTool.toolNumber);
      }
      const defaultDrill = defaultMachineTools()[1];
      Object.assign(activeDrillTool, defaultDrill);
      profile2.activeDrillToolNumber = activeDrillTool.toolNumber;
    }
    if (!profile2.routerPlunge4500MigratedV1) {
      profile2.routerPlunge4500MigratedV1 = true;
    }
    if (profile2.toolLibraryId !== ATC_TDB_TOOL_LIBRARY_ID && !profile2.minFeed9000Plunge5000MigratedV1) {
      profile2.tools = profile2.tools.map(
        (tool) => tool.enabled && tool.diameter > 0 ? {
          ...tool,
          feedRate: Math.max(MIN_CNC_FEED_RATE, tool.feedRate || 0),
          plungeRate: Math.max(MIN_CNC_PLUNGE_RATE, tool.plungeRate || 0)
        } : tool
      );
      if (profile2.extensionDrillUnit) {
        profile2.extensionDrillUnit = {
          ...profile2.extensionDrillUnit,
          plungeRate: Math.max(MIN_CNC_PLUNGE_RATE, profile2.extensionDrillUnit.plungeRate || 0)
        };
      }
      profile2.minFeed9000Plunge5000MigratedV1 = true;
    }
    if (!profile2.feed6mm12000PlungeAll9000MigratedV1) {
      profile2.tools = profile2.tools.map((tool) => {
        if (tool.diameter <= 0) return tool;
        const is6mm = Math.abs(tool.diameter - 6) <= 0.1;
        return {
          ...tool,
          feedRate: is6mm ? DEFAULT_6MM_FEED_RATE : tool.feedRate > 0 ? tool.feedRate : MIN_CNC_FEED_RATE,
          plungeRate: MIN_CNC_PLUNGE_RATE
        };
      });
      if (profile2.extensionDrillUnit) {
        profile2.extensionDrillUnit = {
          ...profile2.extensionDrillUnit,
          plungeRate: MIN_CNC_PLUNGE_RATE
        };
      }
      profile2.feed6mm12000PlungeAll9000MigratedV1 = true;
    }
    if (profile2.toolLibraryId !== ATC_TDB_TOOL_LIBRARY_ID && profile2.tools.length >= 15 && !profile2.hingeT15MigratedV1) {
      profile2.tools = profile2.tools.map((tool) => {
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
      profile2.hingeT15MigratedV1 = true;
    }
    const firstTool = profile2.toolLibraryId === ARTCAM_TDB_TOOL_LIBRARY_ID || profile2.customConfigured === true || profile2.toolLibraryId === "custom-cnc-v1" ? profile2.tools.find((tool) => tool.toolNumber === profile2.activeCutToolNumber) ?? profile2.tools.find((tool) => tool.enabled && tool.kind === "router") ?? profile2.tools[0] : profile2.tools.find((tool) => tool.toolNumber === 1);
    profile2.toolDiameter = firstTool.diameter;
    profile2.maxStepDown = firstTool.maxStepDown;
    profile2.feedRate = firstTool.feedRate;
    profile2.plungeRate = firstTool.plungeRate;
  }
  if (!base.machineProfiles.length) base.machineProfiles = defaultMachineProfiles();
  if (!base.machineProfiles.some((profile2) => profile2.id === base.activeMachineProfileId)) {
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
  base.drawerProfiles = base.drawerProfiles.map((profile2) => {
    if (!syncBaselineIds.has(profile2.id)) return profile2;
    const profilePatternsAreSame = lengthKeys.every((key) => {
      const current = profile2.parametersByLength?.[key]?.holePatternX ?? profile2.holePatterns[key];
      const first = profile2.parametersByLength?.[lengthKeys[0]]?.holePatternX ?? profile2.holePatterns[lengthKeys[0]];
      return JSON.stringify(current) === JSON.stringify(first);
    });
    let holePatterns = profile2.holePatterns;
    let parametersByLength = profile2.parametersByLength ?? {};
    let changed = false;
    for (const cm of AVAILABLE_DRAWER_DEPTHS) {
      const key = String(cm);
      const current = profile2.parametersByLength?.[key]?.holePatternX ?? profile2.holePatterns[key];
      const untouchedDefault = JSON.stringify(current) === JSON.stringify(DEFAULT_SLIDE_HOLE_PATTERNS[key]) || JSON.stringify(current) === JSON.stringify(PREVIOUS_DEFAULT_SLIDE_HOLE_PATTERNS[key]);
      const duplicateLegacyPattern = profilePatternsAreSame && JSON.stringify(base.slideHolePatterns[key]) !== JSON.stringify(current);
      if (untouchedDefault && JSON.stringify(current) !== JSON.stringify(base.slideHolePatterns[key]) || duplicateLegacyPattern) {
        if (!changed) holePatterns = { ...profile2.holePatterns };
        if (!changed) parametersByLength = { ...parametersByLength };
        holePatterns[key] = [...base.slideHolePatterns[key]];
        parametersByLength[key] = { ...parametersByLength[key] ?? {}, holePatternX: [...base.slideHolePatterns[key]] };
        changed = true;
      }
    }
    return changed ? { ...profile2, holePatterns, parametersByLength } : profile2;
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
    if (raw?.holeDiameter == null || !Number.isFinite(raw.holeDiameter) || raw.holeDiameter <= 0) {
      base.holeDiameter = 4.9;
    }
    if (raw?.slideHoleDiameter == null || !Number.isFinite(raw.slideHoleDiameter) || raw.slideHoleDiameter <= 0) {
      base.slideHoleDiameter = 4.9;
    }
    base.railHoleDiameter = raw?.railHoleDiameter == null || Math.abs(raw.railHoleDiameter - 4.02) < 5e-3 ? 4 : raw.railHoleDiameter;
    if (raw?.kickHeight == null || raw.kickHeight === 100) base.kickHeight = 115;
    if (raw?.slotWidth == null || raw.slotWidth === 18.5) base.slotWidth = 18;
  }
  if (raw?.shelfPinDepth == null || !Number.isFinite(raw.shelfPinDepth) || raw.shelfPinDepth <= 0) {
    base.shelfPinDepth = 12;
  }
  if (raw?.slideHoleDepth == null || !Number.isFinite(raw.slideHoleDepth) || raw.slideHoleDepth <= 0) {
    base.slideHoleDepth = 12;
  }
  if (raw?.drawerCornerHoleDepth == null || !Number.isFinite(raw.drawerCornerHoleDepth) || raw.drawerCornerHoleDepth <= 0) {
    base.drawerCornerHoleDepth = 10;
  }
  if (raw?.linearSlotOverhangMm == null || !Number.isFinite(raw.linearSlotOverhangMm) || raw.linearSlotOverhangMm < 0) {
    base.linearSlotOverhangMm = 3;
  }
  if (raw?.drawerGrooveOverhangMm == null || !Number.isFinite(raw.drawerGrooveOverhangMm) || raw.drawerGrooveOverhangMm < 0) {
    base.drawerGrooveOverhangMm = 3;
  }
  if (raw?.drawerSideLengthMode !== "auto" && raw?.drawerSideLengthMode !== "boxDepth" && raw?.drawerSideLengthMode !== "slidePlusExtra") {
    base.drawerSideLengthMode = "auto";
  }
  if (raw?.drawerSideExtraLengthMm == null || !Number.isFinite(raw.drawerSideExtraLengthMm)) {
    base.drawerSideExtraLengthMm = 25;
  }
  if (raw?.edgeBandDeductionEnabled == null) {
    base.edgeBandDeductionEnabled = false;
  }
  if (raw?.edgeBandThicknessMm == null || !Number.isFinite(raw.edgeBandThicknessMm) || raw.edgeBandThicknessMm < 0) {
    base.edgeBandThicknessMm = 1;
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
    groupName: rawDxf?.groupName ?? DEFAULT_DXF_LABEL_OPTIONS.groupName ?? true,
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
  labelTemplate: { ...DEFAULT_LABEL_TEMPLATE, fields: { ...DEFAULT_LABEL_FIELDS } },
  edgeBandDeductionEnabled: false,
  edgeBandThicknessMm: 1,
  shelfPinDepth: 12,
  slideHoleDepth: 12,
  drawerCornerHoleDepth: 10,
  linearSlotOverhangMm: 3,
  drawerGrooveOverhangMm: 3,
  drawerSideLengthMode: "auto",
  drawerSideExtraLengthMm: 25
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
var SETTINGS_META = [
  { key: "bodyThk", label: "Body / box plywood thickness", unit: "mm", group: "Materials" },
  { key: "mdfThk", label: "MDF door & drawer front thickness", unit: "mm", group: "Materials" },
  { key: "backThk", label: "Back panel thickness", unit: "mm", group: "Materials" },
  { key: "glassThk", label: "Glass / aluminum front thickness", unit: "mm", group: "Materials" },
  { key: "drawerThk", label: "Drawer box side thickness", unit: "mm", group: "Materials" },
  { key: "hiddenFrontDeduct", label: "Hidden drawer front deduction (57 new / 90 legacy)", unit: "mm", group: "Construction" },
  { key: "hiddenFrontInset", label: "Hidden drawer front inlay depth", unit: "mm", group: "Construction" },
  { key: "bitDiameter", label: "Router bit diameter", unit: "mm", group: "Drilling" },
  { key: "holeDiameter", label: "Shelf pin hole diameter", unit: "mm", group: "Drilling" },
  { key: "shelfPinDepth", label: "Shelf pin hole depth", unit: "mm", group: "Drilling" },
  { key: "slideHoleDiameter", label: "Drawer slide hole diameter", unit: "mm", group: "Drilling" },
  { key: "slideHoleDepth", label: "Drawer slide hole depth", unit: "mm", group: "Drilling" },
  { key: "railHoleDiameter", label: "Hanging rail hanger hole diameter", unit: "mm", group: "Drilling" },
  { key: "railHoleTopOffset1", label: "Hanging rail hole 1 offset from top", unit: "mm", group: "Drilling" },
  { key: "railHoleTopOffset2", label: "Hanging rail hole 2 offset from top", unit: "mm", group: "Drilling" },
  { key: "railHoleDepth", label: "Hanging rail hole depth", unit: "mm", group: "Drilling" },
  { key: "grooveWidth", label: "Drawer groove width", unit: "mm", group: "Drilling" },
  { key: "grooveFromBottom", label: "Groove distance from bottom", unit: "mm", group: "Drilling" },
  { key: "grooveShorter", label: "Groove shorter than slider by", unit: "mm", group: "Drilling" },
  { key: "drawerGrooveOverhangMm", label: "Drawer bottom groove overhang (per end)", unit: "mm", group: "Drilling" },
  { key: "slotWidth", label: "Linear slot width (side panels)", unit: "mm", group: "Drilling" },
  { key: "slotFromFront", label: "Linear slot center from front edge", unit: "mm", group: "Drilling" },
  { key: "linearSlotOverhangMm", label: "Linear side slot overhang (per end)", unit: "mm", group: "Drilling" },
  { key: "drawerHoleYStart", label: "First drawer slide-hole Y (from bottom)", unit: "mm", group: "Drilling" },
  { key: "drawerHoleYStep", label: "Drawer slide-hole Y step", unit: "mm", group: "Drilling" },
  { key: "kitchenHoleYStart", label: "Kitchen drawer \u2014 first slide-hole Y (from bottom)", unit: "mm", group: "Kitchen drawer" },
  { key: "kitchenHoleLastOffset", label: "Kitchen drawer \u2014 last slide-hole offset", unit: "mm", group: "Kitchen drawer" },
  { key: "drawerBoxFrontDeduct", label: "Drawer box width \u2212 front (divider)", unit: "mm", group: "Drawer construction" },
  { key: "drawerBoxBackDeduct", label: "Drawer box width \u2212 back", unit: "mm", group: "Drawer construction" },
  { key: "drawerBoxHiddenExtra", label: "Drawer box width \u2212 extra (hidden)", unit: "mm", group: "Drawer construction" },
  { key: "drawerBoxDepthFix", label: "Drawer box depth = slide \u2212 offset", unit: "mm", group: "Drawer construction" },
  { key: "drawerSideExtraLengthMm", label: "Drawer side extra length (slide + mm)", unit: "mm", group: "Drawer construction" },
  { key: "drawerBottomThk", label: "Drawer bottom sheet thickness", unit: "mm", group: "Drawer construction" },
  { key: "drawerSideHeightDeduct", label: "Drawer side height deduction from front", unit: "mm", group: "Drawer construction" },
  { key: "drawerFrontBackHeightDeduct", label: "Drawer front/back height deduction from side", unit: "mm", group: "Drawer construction" },
  { key: "drawerSideMinHeight", label: "Minimum drawer side height", unit: "mm", group: "Drawer construction" },
  { key: "drawerFrontBackMinHeight", label: "Minimum drawer front/back height", unit: "mm", group: "Drawer construction" },
  { key: "drawerBoxMinWidth", label: "Minimum drawer box width", unit: "mm", group: "Drawer construction" },
  { key: "drawerBoxMinDepth", label: "Minimum drawer box depth", unit: "mm", group: "Drawer construction" },
  { key: "drawerGrooveMinLength", label: "Minimum drawer groove length", unit: "mm", group: "Drawer construction" },
  { key: "drawerBottomWidthExtra", label: "Drawer bottom width extra", unit: "mm", group: "Drawer construction" },
  { key: "drawerCornerHoleOffset", label: "Drawer connector hole inset", unit: "mm", group: "Drawer construction" },
  { key: "drawerCornerHoleDiameter", label: "Drawer connector hole diameter", unit: "mm", group: "Drawer construction" },
  { key: "drawerCornerHoleDepth", label: "Drawer connector hole depth", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBottomWidthDeduct", label: "Kitchen drawer bottom width deduction", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackWidthDeduct", label: "Kitchen drawer back width deduction", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerHiddenExtra", label: "Kitchen hidden drawer extra width deduction", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBottomDepthDeduct", label: "Kitchen drawer bottom depth deduction", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerMinWidth", label: "Minimum kitchen drawer width", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerMinDepth", label: "Minimum kitchen drawer depth", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBottomThicknessRatio", label: "Kitchen drawer bottom thickness ratio", unit: "ratio", group: "Drawer construction" },
  { key: "kitchenDrawerBoxThk", label: "Kitchen drawer box thickness", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBottomYOffset", label: "Kitchen drawer bottom vertical position", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackMaxHeight", label: "Maximum kitchen drawer back height", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackYOffset", label: "Kitchen drawer back vertical position", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackInset", label: "Kitchen drawer back depth inset", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackHeightThreshold", label: "Kitchen drawer back height threshold", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackHeightShort", label: "Kitchen drawer back height below threshold", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackHeightTall", label: "Kitchen drawer back height above threshold", unit: "mm", group: "Drawer construction" },
  { key: "dividerDeduct", label: "Vertical divider height deduction", unit: "mm", group: "Construction" },
  { key: "shelfGapMin", label: "Shelf gap minimum", unit: "mm", group: "Shelf system" },
  { key: "shelfGapMax", label: "Shelf gap maximum", unit: "mm", group: "Shelf system" },
  { key: "shelfGapTarget", label: "Shelf gap target", unit: "mm", group: "Shelf system" },
  { key: "shelfIncrease", label: "Shelf width shaving", unit: "mm", group: "Shelf system" },
  { key: "shelfFrontSetback", label: "Shelf front setback", unit: "mm", group: "Shelf system" },
  { key: "shelfHoleCenter", label: "Pin column offset from edges", unit: "mm", group: "Shelf system" },
  { key: "shelfHoleSpacing", label: "Pin hole spacing", unit: "mm", group: "Shelf system" },
  { key: "shelfHolesPerSide", label: "Pin holes per shelf position", unit: "n", group: "Shelf system" },
  { key: "kickHeight", label: "Toe kick height", unit: "mm", group: "Construction" },
  { key: "kickDepth", label: "Toe kick recess depth", unit: "mm", group: "Construction" },
  { key: "doorGap", label: "Front reveal gap", unit: "mm", group: "Construction" },
  { key: "sheetMargin", label: "Sheet edge margin", unit: "mm", group: "Nesting" },
  { key: "partClearance", label: "Part clearance (kerf)", unit: "mm", group: "Nesting" },
  { key: "edgeBandThicknessMm", label: "Edge-band tape thickness deduction", unit: "mm", group: "Nesting" },
  { key: "maxSheets", label: "Max sheets per material", unit: "n", group: "Nesting" },
  { key: "timeBudget", label: "Optimizer time budget", unit: "s/group", group: "Nesting" },
  { key: "sheetFullThreshold", label: "Sheet full threshold (0\u20131)", unit: "ratio", group: "Nesting" },
  { key: "minOffcut", label: "Min offcut dimension", unit: "mm", group: "Nesting" },
  { key: "bomWastePct", label: "BOM waste / loss allowance (net \u2192 order qty)", unit: "%", group: "BOM" }
];
function validateSettings(settings) {
  const issues = [];
  const machineProfileIds = /* @__PURE__ */ new Set();
  for (const profile2 of settings.machineProfiles ?? []) {
    const usesImportedTdb = profile2.toolLibraryId === ATC_TDB_TOOL_LIBRARY_ID || profile2.toolLibraryId === ARTCAM_TDB_TOOL_LIBRARY_ID;
    let hasUnsetTdbMachineData = false;
    if (!profile2.id || machineProfileIds.has(profile2.id)) {
      issues.push({ level: "error", message: "Machine/tool profile ids must be present and unique." });
    }
    machineProfileIds.add(profile2.id);
    if (!profile2.name.trim()) issues.push({ level: "error", message: "Machine/tool profile names cannot be empty." });
    for (const [label, value] of [
      ["tool diameter", profile2.toolDiameter],
      ["maximum step-down", profile2.maxStepDown],
      ["cutting feed", profile2.feedRate],
      ["plunge feed", profile2.plungeRate],
      ["rapid feed", profile2.rapidRate]
    ]) {
      if (!Number.isFinite(value) || value <= 0) {
        const unsetTdbValue = usesImportedTdb && label !== "tool diameter" && Number.isFinite(value) && value === 0;
        if (unsetTdbValue) hasUnsetTdbMachineData = true;
        else issues.push({ level: "error", message: `${profile2.name}: ${label} must be a finite value greater than zero.` });
      }
    }
    if (!Number.isFinite(profile2.spindleSpeed) || profile2.spindleSpeed < 0 || profile2.spindleSpeedConfigured && profile2.spindleSpeed <= 0) {
      issues.push({ level: "error", message: `${profile2.name}: spindle speed must be a finite, non-negative value.` });
    }
    const slotCount = profile2.toolChangerSlots === 20 || profile2.tools.length > 12 ? 20 : 12;
    if (profile2.tools.length !== slotCount || new Set(profile2.tools.map((tool) => tool.toolNumber)).size !== slotCount) {
      issues.push({
        level: "error",
        message: slotCount === 20 ? `${profile2.name}: configure all 20 unique tool slots (T1\u2013T20).` : `${profile2.name}: configure all twelve unique tool slots (T1\u2013T12).`
      });
    }
    for (const tool of profile2.tools) {
      if (!Number.isInteger(tool.toolNumber) || tool.toolNumber < 1 || tool.toolNumber > slotCount) {
        issues.push({ level: "error", message: `${profile2.name}: tool numbers must be from T1 to T${slotCount}.` });
      }
      if (tool.enabled && !tool.name.trim()) issues.push({ level: "error", message: `${profile2.name}: enabled T${tool.toolNumber} needs a name.` });
      if (tool.enabled) {
        for (const [label, value] of [
          ["diameter", tool.diameter],
          ["maximum step-down", tool.maxStepDown],
          ["spindle speed", tool.spindleSpeed],
          ["cut feed", tool.feedRate],
          ["plunge feed", tool.plungeRate]
        ]) {
          if (!Number.isFinite(value) || value <= 0) {
            const unsetTdbValue = usesImportedTdb && label !== "diameter" && Number.isFinite(value) && value === 0;
            if (unsetTdbValue) hasUnsetTdbMachineData = true;
            else issues.push({ level: "error", message: `${profile2.name} T${tool.toolNumber}: ${label} must be a finite value greater than zero.` });
          }
        }
        if (!Number.isFinite(tool.stepOverPercent) || tool.stepOverPercent <= 0 || tool.stepOverPercent > 100) {
          issues.push({ level: "error", message: `${profile2.name} T${tool.toolNumber}: stepover must be greater than zero and at most 100% of cutter diameter.` });
        }
      }
    }
    if (hasUnsetTdbMachineData) {
      issues.push({
        level: "warning",
        message: `${profile2.name}: some tool feeds or the rapid rate are still unset; confirm them from the machine before CNC export.`
      });
    }
    if (!profile2.tools.some((tool) => tool.toolNumber === profile2.activeCutToolNumber && tool.enabled && tool.kind === "router")) {
      issues.push({ level: "error", message: `${profile2.name}: active cutting tool must be an enabled router tool.` });
    }
    if (profile2.activeDrillToolNumber !== 0 && !profile2.tools.some((tool) => tool.toolNumber === profile2.activeDrillToolNumber && tool.enabled && tool.kind === "drill")) {
      issues.push({ level: "error", message: `${profile2.name}: active drill tool must be enabled and configured as a drill.` });
    }
  }
  if (!(settings.machineProfiles ?? []).some((profile2) => profile2.id === settings.activeMachineProfileId)) {
    issues.push({ level: "error", message: "Select a valid active machine/tool profile." });
  }
  for (const meta of SETTINGS_META) {
    const value = settings[meta.key];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      issues.push({ level: "error", message: `${meta.label} must be a finite number.` });
    } else if (value < 0) {
      issues.push({ level: "error", message: `${meta.label} cannot be negative.` });
    }
  }
  if (settings.sheetFullThreshold < 0 || settings.sheetFullThreshold > 1) {
    issues.push({ level: "error", message: "Sheet full threshold must be between 0 and 1." });
  }
  if (settings.shelfGapMin > settings.shelfGapMax) {
    issues.push({ level: "error", message: "Minimum shelf gap cannot exceed maximum shelf gap." });
  }
  if (settings.shelfGapTarget < settings.shelfGapMin || settings.shelfGapTarget > settings.shelfGapMax) {
    issues.push({ level: "warning", message: "Shelf gap target is outside the configured minimum/maximum range." });
  }
  for (const lengthCm of AVAILABLE_DRAWER_DEPTHS) {
    const key = String(lengthCm);
    const pattern = settings.slideHolePatterns?.[key];
    if (!Array.isArray(pattern) || pattern.length === 0) {
      issues.push({ level: "warning", message: `${lengthCm * 10}mm slide has no Settings hole pattern; drilling will use its geometric fallback.` });
      continue;
    }
    const invalid = pattern.filter((position) => !Number.isFinite(position) || position <= 0 || position >= lengthCm * 10);
    if (invalid.length) {
      issues.push({ level: "error", message: `${lengthCm * 10}mm slide hole positions must be positive and less than the slide length (${invalid.join(", ")}mm are invalid).` });
    }
    if (new Set(pattern).size !== pattern.length) {
      issues.push({ level: "error", message: `${lengthCm * 10}mm slide hole pattern contains duplicate positions.` });
    }
  }
  const kitchenPattern = settings.slideHolePatterns?.kitchen ?? [];
  const invalidKitchen = kitchenPattern.filter((position) => !Number.isFinite(position) || position <= 0 || position >= 500);
  if (invalidKitchen.length) {
    issues.push({ level: "error", message: `Kitchen slide hole positions must be positive and less than 500mm (${invalidKitchen.join(", ")}mm are invalid).` });
  }
  if (new Set(kitchenPattern).size !== kitchenPattern.length) {
    issues.push({ level: "error", message: "Kitchen slide hole pattern contains duplicate positions." });
  }
  return issues;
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
function isPolygonPart(part2) {
  return part2.shape === "poly" && Array.isArray(part2.outline) && part2.outline.length >= 3;
}
function isNonRectPolygonPart(part2) {
  if (!isPolygonPart(part2)) return false;
  const pts = cleanPolygon(part2.outline);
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
function partBaseOutline(part2) {
  if (isPolygonPart(part2)) {
    const cleaned = cleanPolygon(part2.outline);
    if (cleaned.length >= 3 && polygonArea(cleaned) > 1e-4) return cleaned;
  }
  return [
    [0, 0],
    [part2.w, 0],
    [part2.w, part2.h],
    [0, part2.h]
  ];
}
function partRealArea(part2) {
  if (isPolygonPart(part2)) {
    const a = polygonArea(partBaseOutline(part2));
    if (a > 1e-4) return a;
  }
  return Math.max(0, part2.w * part2.h);
}
function partRotatedOutline(part2, rotDeg) {
  const base = partBaseOutline(part2);
  return base.map(([x, y]) => rotPointDeg(x, y, part2.w, part2.h, rotDeg));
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
function allowedRotationsForPart(part2, canRotate) {
  if (!canRotate) return [0];
  if (isNonRectPolygonPart(part2)) return [0, 90, 180, 270];
  return part2.w === part2.h ? [0] : [0, 90];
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
function findBestPolyPlacement(part2, canRotate, existing, minX, minY, maxX, maxY, clr, curMaxX, curMaxY) {
  const rots = allowedRotationsForPart(part2, canRotate);
  const candIsPoly = isNonRectPolygonPart(part2);
  let best = null;
  const maxPolyAnchors = 160;
  const maxRectAnchors = 90;
  const maxPairedAnchors = 80;
  for (const rotDeg of rots) {
    const rawLocal = partRotatedOutline(part2, rotDeg);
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
        const dims = rotatedDims(part2.w, part2.h, rotDeg);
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
function repackGroupWithPolygons(existingSheets, minX, minY, maxX, maxY, clr, allowRot, canRotatePart, options2) {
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
  const maxAllowedSheets = options2?.allowExtraSheetsIfInvalid ? existingSheets.length + 2 : existingSheets.length;
  const deadline = Date.now() + (options2?.timeBudgetMs ?? 2500);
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
    const acceptInvalidOverride = Boolean(options2?.allowExtraSheetsIfInvalid && !bestSheets);
    if (acceptInvalidOverride || candSheets.length < bestCount || candSheets.length === bestCount && candBBox < bestBBox - 10) {
      bestSheets = candSheets;
      bestCount = candSheets.length;
      bestBBox = candBBox;
    }
  }
  return bestSheets;
}

// src/lib/nesting.ts
function nestingPartKey(part2) {
  return [part2.cabId, part2.name, part2.w, part2.h, part2.material, part2.matId ?? "", part2.thickness].join("|");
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
var DRAWER_SLIDE_GROOVE_OVERHANG_MM = 3;
function drawerSlideGrooveGeometry(part2) {
  const slideLength = part2.drawerSlideLengthMm;
  if (typeof slideLength !== "number" || !Number.isFinite(slideLength) || slideLength <= 0 || !part2.grooves.length) return null;
  const groove = part2.grooves.find((g) => g.kind !== "slot");
  if (!groove) return null;
  const horizontal = part2.drawerSlideAxis ? part2.drawerSlideAxis === "x" : Math.abs(groove.x2 - groove.x1) >= Math.abs(groove.y2 - groove.y1);
  const sideLength = horizontal ? part2.w : part2.h;
  if (sideLength <= 0) return null;
  const overhangMm = typeof part2.drawerSlideGrooveOverhangMm === "number" && Number.isFinite(part2.drawerSlideGrooveOverhangMm) && part2.drawerSlideGrooveOverhangMm >= 0 ? part2.drawerSlideGrooveOverhangMm : DRAWER_SLIDE_GROOVE_OVERHANG_MM;
  const grooveLength = sideLength + 2 * overhangMm;
  return { horizontal, overhang: Math.max(0, (grooveLength - sideLength) / 2) };
}
function padItemsForSlideGroove(items, clr) {
  return items.map((it) => {
    let padX = 0;
    let padY = 0;
    const geom = drawerSlideGrooveGeometry(it.part);
    if (geom && geom.overhang > 0) {
      const extraPad = Math.max(0, Math.ceil((geom.overhang - clr + 0.05) * 10) / 10);
      if (geom.horizontal) padX = Math.max(padX, extraPad);
      else padY = Math.max(padY, extraPad);
    }
    for (const g of it.part.grooves) {
      if (g.kind !== "slot") continue;
      const ohX = Math.max(0, -Math.min(g.x1, g.x2), Math.max(g.x1, g.x2) - it.part.w);
      const ohY = Math.max(0, -Math.min(g.y1, g.y2), Math.max(g.y1, g.y2) - it.part.h);
      if (ohX > 0) padX = Math.max(padX, Math.max(0, Math.ceil((ohX - clr + 0.05) * 10) / 10));
      if (ohY > 0) padY = Math.max(padY, Math.max(0, Math.ceil((ohY - clr + 0.05) * 10) / 10));
    }
    if (padX <= 0 && padY <= 0) return it;
    return { ...it, w: it.w + 2 * padX, h: it.h + 2 * padY };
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
function nestingMaterialGroupKey(part2, S) {
  if (part2.material === "plywood" || part2.material === "back") {
    if (S) {
      const list = S.plyMaterials ?? [];
      const resolved = plyMaterialById(S, part2.matId ?? null);
      const normName = (resolved.name || "").trim().toLowerCase();
      if (normName) {
        const canonical = list.find((m) => (m.name || "").trim().toLowerCase() === normName);
        return `${part2.material}@${canonical ? canonical.id : resolved.id}`;
      }
      return `${part2.material}@${resolved.id}`;
    }
    return `${part2.material}@${part2.matId ?? "def"}`;
  }
  return `${part2.material}@def`;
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
function isToeKickPart(part2) {
  if (isSpareToeKickPart(part2)) return false;
  if (part2.cabId.startsWith("room:plinth:")) return true;
  const n = part2.name.trim().toLowerCase();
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
var NEST_ORIGIN_EDGE_CLEARANCE = NEST_BOTTOM_LEFT_TARGET_MARGIN;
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
  const fits = (part2, sheetW, sheetH, UW, UH, locked) => {
    const pw = sheetH > sheetW ? part2.h : part2.w;
    const ph = sheetH > sheetW ? part2.w : part2.h;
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
    g = fillQarnawiSpareToeKicks(g, S);
    alignSheetsAfterNest(g.sheets, S);
    g.sheets.forEach((s) => ensureSheetBitMeta(s, S));
    out.push(stampGroupInstanceKeys(g));
  });
  out.sort((a, b) => a.key.localeCompare(b.key));
  primeNestCache(parts, S, out);
  return out;
}
var QARNAWI_SPARE_METHOD_ID = "method-mohammad-qarnawi";
var SPARE_TOE_KICK_WIDTH_MM = 115;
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
function resolveSpareToeKickWidthMm(S) {
  return resolveSpareToeKickWidthsMm(S)[0] ?? SPARE_TOE_KICK_WIDTH_MM;
}
function isSpareToeKickFillEnabled(S) {
  if (S.spareKickFillEnabled === false) return false;
  if (S.spareKickFillEnabled === void 0 && S.activeMethodId === QARNAWI_SPARE_METHOD_ID && S.qarnawiSpareKick115Fill === false) {
    return false;
  }
  return true;
}
function isSpareToeKickPart(part2) {
  return part2.cabId === "spare:qarnawi-kick-115" || part2.cabId.startsWith("spare:toe-kick");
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
function refreshSheetOffcutsInBounds(sheet, dx, dy, minX, minY, maxX, maxY, minSide) {
  const shiftedClipped = sheet.offcuts.flatMap((o) => {
    const left = Math.ceil(Math.max(minX, o.x + dx) * 100 - 1e-6) / 100;
    const bottom = Math.ceil(Math.max(minY, o.y + dy) * 100 - 1e-6) / 100;
    const right = Math.floor(Math.min(maxX, o.x + o.w + dx) * 100 + 1e-6) / 100;
    const top = Math.floor(Math.min(maxY, o.y + o.h + dy) * 100 + 1e-6) / 100;
    const w = Math.round((right - left) * 100) / 100;
    const h = Math.round((top - bottom) * 100) / 100;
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
  const canRotatePart = (part2) => {
    const solidPlywood = part2.material === "plywood" && plyMaterialById(S, part2.matId ?? null).solid === true;
    return !S.grainLock && !part2.grain && (solidPlywood || S.ignoreNoRotate === true || !part2.noRotate);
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
  const maxOffcutArea = (sheet.offcuts ?? []).reduce((m, o) => Math.max(m, o.w * o.h), 0);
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
var CENTER_MAX_LR_MARGIN_MM = 30;
function shiftSheetToOriginPlusHeadroom(sheet, S) {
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
  const clusterW = curMaxX - curMinX;
  const clusterH = curMaxY - curMinY;
  const slackX = W - 2 * minEdge - clusterW;
  const slackY = H - 2 * minEdge - clusterH;
  const canX = slackX + 1e-4 >= NEST_SHIFT_HEADROOM_MM;
  const canY = slackY + 1e-4 >= NEST_SHIFT_HEADROOM_MM;
  const targetMinX = minEdge + (canX ? NEST_SHIFT_HEADROOM_MM : 0);
  const targetMinY = minEdge + (canY ? NEST_SHIFT_HEADROOM_MM : 0);
  const minAllowedDx = minEdge - curMinX;
  const maxAllowedDx = W - minEdge - curMaxX;
  const minAllowedDy = minEdge - curMinY;
  const maxAllowedDy = H - minEdge - curMaxY;
  let dx = 0;
  if (minAllowedDx <= maxAllowedDx) {
    dx = Math.max(minAllowedDx, Math.min(maxAllowedDx, Math.round((targetMinX - curMinX) * 100) / 100));
  }
  let dy = 0;
  if (minAllowedDy <= maxAllowedDy) {
    dy = Math.max(minAllowedDy, Math.min(maxAllowedDy, Math.round((targetMinY - curMinY) * 100) / 100));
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
    const W = sheet.sheetW || S.sheetW;
    const rb = realSheetBounds(sheet);
    const clusterW = rb.maxX - rb.minX;
    const centeredMarginX = (W - clusterW) / 2;
    if (isFullSheetForCentering(sheet, i, total, S) && centeredMarginX <= CENTER_MAX_LR_MARGIN_MM + 0.01) {
      centerFullSheet(sheet, S);
    } else {
      shiftSheetToOriginPlusHeadroom(sheet, S);
    }
  }
}
var SMART_BIT_4_GAP = 4.01;
var SMART_BIT_6_GAP = 6.01;
function measurePlacedHeadroom(placed, W, H, baseMargin, minEdge) {
  if (!placed.length) return { headroomX: true, headroomY: true };
  let minLeft = Infinity;
  let minBottom = Infinity;
  let maxRight = -Infinity;
  let maxTop = -Infinity;
  for (const p of placed) {
    const l = baseMargin + p.x;
    const b = baseMargin + p.y;
    const r = l + p.w;
    const t = b + p.h;
    if (l < minLeft) minLeft = l;
    if (b < minBottom) minBottom = b;
    if (r > maxRight) maxRight = r;
    if (t > maxTop) maxTop = t;
  }
  const slackRight = Math.max(0, W - minEdge - maxRight);
  const slackTop = Math.max(0, H - minEdge - maxTop);
  const EPS2 = 0.05;
  return {
    headroomX: minLeft >= minEdge - EPS2 && slackRight + EPS2 >= NEST_SHIFT_HEADROOM_MM,
    headroomY: minBottom >= minEdge - EPS2 && slackTop + EPS2 >= NEST_SHIFT_HEADROOM_MM
  };
}
function stampSheetBitMeta(sheet, baseMargin, bitMm, gapMm, marginMm, reason) {
  const W = sheet.sheetW || 1220;
  const H = sheet.sheetH || 2440;
  const { headroomX, headroomY } = measurePlacedHeadroom(sheet.placed, W, H, baseMargin, marginMm);
  sheet.recommendedCutBitMm = bitMm;
  sheet.effectiveGapMm = Number(gapMm.toFixed(2));
  sheet.effectiveMarginMm = Number(marginMm.toFixed(2));
  sheet.headroomX = headroomX;
  sheet.headroomY = headroomY;
  sheet.bitDecisionReason = reason;
}
function ensureSheetBitMeta(sheet, S) {
  const baseMargin = Math.max(0, Number(S.sheetMargin ?? 4.01));
  const W = sheet.sheetW || 1220;
  const H = sheet.sheetH || 2440;
  if (sheet.recommendedCutBitMm === 4 || sheet.recommendedCutBitMm === 6) {
    const effMargin = sheet.effectiveMarginMm ?? baseMargin;
    const { headroomX, headroomY } = measurePlacedHeadroom(sheet.placed, W, H, baseMargin, effMargin);
    sheet.headroomX = headroomX;
    sheet.headroomY = headroomY;
    if (sheet.effectiveGapMm == null) {
      sheet.effectiveGapMm = sheet.recommendedCutBitMm === 6 ? SMART_BIT_6_GAP : SMART_BIT_4_GAP;
    }
    if (sheet.effectiveMarginMm == null) {
      sheet.effectiveMarginMm = Number(baseMargin.toFixed(2));
    }
    if (!sheet.bitDecisionReason) {
      sheet.bitDecisionReason = sheet.recommendedCutBitMm === 6 ? "group-6mm" : "kept-4mm";
    }
    return;
  }
  if (sheet.placed.length >= 2) {
    const measuredGap = measureSheetMinPartGapMm(sheet.placed);
    if (measuredGap !== null) {
      const bitMm2 = measuredGap >= SMART_BIT_6_GAP - 0.05 ? 6 : 4;
      stampSheetBitMeta(sheet, baseMargin, bitMm2, measuredGap, baseMargin, "manual-measured");
      return;
    }
  }
  const bitMm = Number(S.bitDiameter || 4) >= 5.5 ? 6 : 4;
  const gapMm = Math.max(0, Number(S.partClearance || (bitMm === 6 ? SMART_BIT_6_GAP : SMART_BIT_4_GAP)));
  stampSheetBitMeta(sheet, baseMargin, bitMm, gapMm, baseMargin, bitMm === 6 ? "group-6mm" : "kept-4mm");
}
function placementInstanceKey(part2, groupKey, occurrenceIndex) {
  return `${groupKey}::${part2.canonicalId ?? nestingPartKey(part2)}::#${occurrenceIndex}`;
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
function cutoutGeometryIssues(part2) {
  const cutouts = part2.cutouts ?? [];
  const issues = [];
  for (let i = 0; i < cutouts.length; i++) {
    const cutout = cutouts[i];
    const name = cutout.label || cutout.id;
    if (part2.shape === "poly" && !cutoutFitsPolygon(cutout, part2.outline)) {
      issues.push(`Cutout "${name}" does not fit entirely within the shaped panel outline.`);
    }
    for (const hole of part2.holes) {
      if (cutoutIntersectsHole(cutout, hole)) {
        issues.push(`Cutout "${name}" intersects a ${hole.kind} drilling hole (\xD8${hole.dia}mm).`);
      }
    }
    for (const groove of part2.grooves) {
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
var distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
var DEFAULT_CLEARANCE_STEPOVER_PERCENT = 30;
function stepoverPercent(tool) {
  const raw = Number.isFinite(tool.stepOverPercent) && tool.stepOverPercent > 0 ? tool.stepOverPercent : DEFAULT_CLEARANCE_STEPOVER_PERCENT;
  return Math.min(raw, DEFAULT_CLEARANCE_STEPOVER_PERCENT);
}
function selectedTool(profile2, toolNumber, kind) {
  const tool = profile2.tools?.find((candidate) => candidate.toolNumber === toolNumber && candidate.enabled && candidate.kind === kind) ?? profile2.tools?.find((candidate) => candidate.enabled && candidate.kind === kind);
  if (tool) return tool;
  return {
    toolNumber,
    name: kind === "drill" ? "Drill" : "Router tool",
    kind,
    enabled: true,
    diameter: profile2.toolDiameter,
    maxStepDown: profile2.maxStepDown,
    stepOverPercent: DEFAULT_CLEARANCE_STEPOVER_PERCENT,
    spindleSpeed: profile2.spindleSpeed,
    feedRate: profile2.feedRate,
    plungeRate: profile2.plungeRate
  };
}
function toolAssignments(input, drillToolDiameter, toolOverrides) {
  if (typeof input === "number") {
    const profile2 = {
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
      profile: profile2,
      cutTool: selectedTool(profile2, 1, "router"),
      drillTool: { ...selectedTool(profile2, 2, "router"), diameter: drillToolDiameter ?? input }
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
function pathsForGroove(part2, grooveIndex, toolRadius, stepOverPercent) {
  const groove = part2.grooves[grooveIndex];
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
function generateToolpaths(part2, toolInput, drillToolDiameter, toolOverrides) {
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
  const kerfOffsetMm = profileObj && typeof profileObj.kerfOffsetMm === "number" && Number.isFinite(profileObj.kerfOffsetMm) ? Math.max(-0.5, Math.min(0.5, profileObj.kerfOffsetMm)) : 0;
  const holeDiameterOffsetMm = profileObj && typeof profileObj.holeDiameterOffsetMm === "number" && Number.isFinite(profileObj.holeDiameterOffsetMm) ? Math.max(-0.5, Math.min(0.5, profileObj.holeDiameterOffsetMm)) : 0;
  const radius = Math.max(0.1, toolDiameter / 2 + kerfOffsetMm);
  const boundary = part2.shape === "poly" && part2.outline.length >= 3 ? offsetPolygon(part2.outline, radius) : rectanglePath(0, 0, part2.w, part2.h, radius);
  const paths = [];
  if (boundary) paths.push({ id: "part-profile", kind: "profile", stage: "profile", points: boundary, closed: true, toolNumber: cutTool.toolNumber, toolDiameter });
  const useAuto4635Rules = Boolean(
    profileObj && (atcTooling || profileObj.activeDrillToolNumber === 0 || profileObj.controller === "syntec-atc" || profileObj.toolLibraryId === CUSTOM_CNC_TOOL_LIBRARY_ID)
  );
  for (const cutout of part2.cutouts ?? []) {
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
  part2.holes.forEach((hole, index) => {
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
    const effectiveHoleDia = Math.max(holeTool.diameter, hole.dia + holeDiameterOffsetMm);
    const pathRadius = (effectiveHoleDia - holeTool.diameter) / 2;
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
  part2.grooves.forEach((groove, index) => {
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
    const grooveDepth = isDrawerGroove ? Math.min(part2.thickness, ATC_DRAWER_SLOT_DEPTH) : groove.kind === "slot" && atcTooling ? ATC_DRAWER_SLOT_DEPTH : atcTooling ? Math.min(part2.thickness, ATC_T5_LINEAR_CLEAR_DEPTH) : void 0;
    paths.push(...pathsForGroove(part2, index, grooveRadius, stepoverPercent(grooveTool)).map((path) => ({
      ...path,
      stage: isDrawerGroove ? "groove" : "linear",
      toolNumber: grooveTool.toolNumber,
      toolDiameter: grooveTool.diameter,
      ...grooveDepth != null ? { depth: grooveDepth } : {}
    })));
  });
  return paths;
}
function pathLength(path) {
  if (path.center && path.radius != null) return Math.PI * 2 * path.radius;
  const points = path.points ?? [];
  const segments = points.slice(1).reduce((sum, point, index) => sum + distance(points[index], point), 0);
  return segments + (path.closed && points.length > 2 ? distance(points[points.length - 1], points[0]) : 0);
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
function validateToolpathSetup(part2, profile2, setup2, paths = generateToolpaths(part2, profile2)) {
  const issues = [];
  for (const message of cutoutGeometryIssues(part2)) issues.push({ level: "error", message });
  for (let i = 0; i < part2.holes.length; i++) {
    for (let j = i + 1; j < part2.holes.length; j++) {
      const a = part2.holes[i];
      const b = part2.holes[j];
      if (Math.hypot(a.x - b.x, a.y - b.y) < (a.dia + b.dia) / 2 - 0.01) {
        issues.push({ level: "error", message: `${a.kind} and ${b.kind} drilling holes overlap; their cutter sweeps collide.` });
      }
    }
    const hole = part2.holes[i];
    for (const groove of part2.grooves) {
      const bounds = { left: Math.min(groove.x1, groove.x2), right: Math.max(groove.x1, groove.x2), bottom: Math.min(groove.y1, groove.y2), top: Math.max(groove.y1, groove.y2) };
      const nearestX = Math.max(bounds.left, Math.min(hole.x, bounds.right));
      const nearestY = Math.max(bounds.bottom, Math.min(hole.y, bounds.top));
      if (Math.hypot(hole.x - nearestX, hole.y - nearestY) < hole.dia / 2 - 0.01) {
        issues.push({ level: "error", message: `${hole.kind} drilling hole intersects a ${groove.kind === "slot" ? "slot" : "groove"} cutter path.` });
      }
    }
  }
  for (let i = 0; i < part2.grooves.length; i++) {
    const a = part2.grooves[i];
    const aBounds = { left: Math.min(a.x1, a.x2), right: Math.max(a.x1, a.x2), bottom: Math.min(a.y1, a.y2), top: Math.max(a.y1, a.y2) };
    for (let j = i + 1; j < part2.grooves.length; j++) {
      const b = part2.grooves[j];
      const bBounds = { left: Math.min(b.x1, b.x2), right: Math.max(b.x1, b.x2), bottom: Math.min(b.y1, b.y2), top: Math.max(b.y1, b.y2) };
      if (aBounds.left < bBounds.right && aBounds.right > bBounds.left && aBounds.bottom < bBounds.top && aBounds.top > bBounds.bottom) {
        issues.push({ level: "error", message: `${a.kind === "slot" ? "Slot" : "Groove"} and ${b.kind === "slot" ? "slot" : "groove"} cutter sweeps intersect.` });
      }
    }
  }
  const { cutTool, drillTool } = toolAssignments(profile2);
  const drillToolIsUsed = profile2.activeDrillToolNumber !== 0 && paths.some((path) => path.toolNumber === profile2.activeDrillToolNumber);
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
    ["rapid rate", profile2.rapidRate],
    ["stock width", setup2.stockWidth],
    ["stock height", setup2.stockHeight],
    ["stock thickness", setup2.stockThickness],
    ["safe Z", setup2.safeZ]
  ];
  for (const [label, value] of positiveValues) {
    if (!Number.isFinite(value) || value <= 0) issues.push({ level: "error", message: `${label} must be a finite value greater than zero.` });
  }
  const toolNumbersUsed = new Set(paths.map((path) => path.toolNumber));
  for (const toolNumber of toolNumbersUsed) {
    const tool = profile2.tools?.find((candidate) => candidate.toolNumber === toolNumber);
    if (!tool && profile2.tools?.length) {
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
    const spindleSpeed = tool.spindleSpeed > 0 ? tool.spindleSpeed : profile2.spindleSpeedConfigured ? profile2.spindleSpeed : 0;
    if (!Number.isFinite(spindleSpeed) || spindleSpeed <= 0) {
      issues.push({ level: "error", message: `T${toolNumber} must have a positive finite spindle RPM from its TDB record or machine profile.` });
    }
    if (!Number.isFinite(tool.stepOverPercent) || tool.stepOverPercent <= 0 || tool.stepOverPercent > 100) {
      issues.push({ level: "error", message: `T${toolNumber} stepover must be greater than zero and at most 100% of cutter diameter.` });
    }
  }
  for (const path of paths) {
    if (path.depth != null && (!Number.isFinite(path.depth) || path.depth <= 0 || path.depth > part2.thickness)) {
      issues.push({ level: "error", message: `${path.kind} toolpath depth must be greater than zero and no deeper than the part thickness (${part2.thickness}mm).` });
    }
  }
  if (setup2.stockThickness + 0.01 < part2.thickness) {
    issues.push({ level: "error", message: `Stock thickness (${setup2.stockThickness}mm) is less than the part cutting depth (${part2.thickness}mm).` });
  }
  if (!paths.some((path) => path.kind === "profile")) {
    issues.push({ level: "error", message: "The part outline cannot be offset into a valid cutter path." });
  }
  part2.holes.forEach((hole, holeIndex) => {
    const holePaths = paths.filter((path) => path.id === `hole-${holeIndex}` || path.id.startsWith(`hole-${holeIndex}-`));
    const pathTool = holePaths.length ? profile2.tools?.find((tool) => tool.toolNumber === holePaths[0].toolNumber) : void 0;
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
    if (holePaths.some((path) => path.depth != null && path.depth > part2.thickness)) {
      issues.push({ level: "error", message: `The ${hole.kind} hole depth exceeds the part thickness.` });
    }
  });
  (part2.cutouts ?? []).forEach((cutout) => {
    const tooSmall = cutout.shape === "circle" ? (cutout.diameter ?? 0) <= cutTool.diameter : Math.min(cutout.width ?? 0, cutout.height ?? 0) <= cutTool.diameter;
    if (tooSmall) issues.push({ level: "error", message: `Cutout "${cutout.label || cutout.id}" is too small for T${cutTool.toolNumber} (\xD8${cutTool.diameter}mm).` });
  });
  part2.grooves.forEach((groove, index) => {
    const groovePath = paths.find((path) => path.id.startsWith(`groove-${index}-`));
    const grooveTool = groovePath ? profile2.tools?.find((tool2) => tool2.toolNumber === groovePath.toolNumber) : void 0;
    const tool = grooveTool ?? cutTool;
    if (groove.width + 0.01 < tool.diameter) issues.push({ level: "error", message: `${groove.kind === "slot" ? "Slot" : "Groove"} width ${groove.width}mm is smaller than T${tool.toolNumber} (\xD8${tool.diameter}mm).` });
  });
  const stockLeft = (part2.w - setup2.stockWidth) / 2;
  const stockBottom = (part2.h - setup2.stockHeight) / 2;
  for (const path of paths) {
    const swept = pathBounds(path, path.toolDiameter / 2);
    if (swept) {
      const over = [];
      if (swept.left < stockLeft - 0.01) over.push(`Left by ${(stockLeft - swept.left).toFixed(1)}mm`);
      if (swept.right > stockLeft + setup2.stockWidth + 0.01) over.push(`Right by ${(swept.right - (stockLeft + setup2.stockWidth)).toFixed(1)}mm`);
      if (swept.bottom < stockBottom - 0.01) over.push(`Bottom by ${(stockBottom - swept.bottom).toFixed(1)}mm`);
      if (swept.top > stockBottom + setup2.stockHeight + 0.01) over.push(`Top by ${(swept.top - (stockBottom + setup2.stockHeight)).toFixed(1)}mm`);
      if (over.length) {
        issues.push({
          level: "error",
          message: `The ${path.kind} cutter path (T${path.toolNumber} \xD8${path.toolDiameter}mm) overhangs the configured stock: ${over.join(", ")}. Increase sheet margin (\u2265${Number((path.toolDiameter + 0.01).toFixed(2))}mm) and re-nest, or switch to a smaller bit.`
        });
        break;
      }
    }
    if (!swept) continue;
    for (const clamp2 of setup2.clamps) {
      if (![clamp2.x, clamp2.y, clamp2.width, clamp2.height].every(Number.isFinite) || clamp2.width <= 0 || clamp2.height <= 0) {
        issues.push({ level: "error", message: "Clamp zones must have finite coordinates and positive width/height." });
        break;
      }
      const clampRight = clamp2.x + clamp2.width;
      const clampTop = clamp2.y + clamp2.height;
      if (clamp2.x < stockLeft || clamp2.y < stockBottom || clampRight > stockLeft + setup2.stockWidth || clampTop > stockBottom + setup2.stockHeight) {
        issues.push({ level: "warning", message: `Clamp "${clamp2.id}" extends outside the configured stock area.` });
      }
      if (pathHitsClamp(path, clamp2, path.toolDiameter / 2)) {
        issues.push({ level: "error", message: `T${path.toolNumber} ${path.kind} cutter sweep may hit clamp "${clamp2.id}".` });
      }
    }
  }
  return issues;
}
function estimatePartToolpath(part2, profile2) {
  const { cutTool, drillTool } = toolAssignments(profile2);
  const paths = generateToolpaths(part2, profile2);
  const toolForPath = (path) => profile2.tools.find((tool) => tool.toolNumber === path.toolNumber) ?? (path.toolNumber === drillTool.toolNumber ? drillTool : cutTool);
  const depthForPath = (path) => path.depth ?? (path.kind === "hole" ? part2.holes[Number(path.id.slice("hole-".length).split("-")[0])]?.depth ?? 0 : part2.thickness);
  const passesForPath = (path) => Math.max(1, Math.ceil(depthForPath(path) / toolForPath(path).maxStepDown));
  const cuttingDistanceMm = paths.reduce((sum, path) => sum + pathLength(path) * passesForPath(path), 0) * part2.qty;
  const plungeDistanceMm = paths.reduce((sum, path) => sum + (path.kind === "hole" && path.radius === 0 ? depthForPath(path) * passesForPath(path) : 0), 0) * part2.qty;
  const operationCount = paths.length;
  const rapidDistanceMm = Math.max(0, operationCount - 1) * Math.hypot(part2.w, part2.h) * part2.qty;
  const cuttingSeconds = paths.reduce((sum, path) => {
    const tool = toolForPath(path);
    return sum + pathLength(path) * passesForPath(path) * part2.qty / tool.feedRate * 60;
  }, 0);
  const plungeSeconds = paths.reduce((sum, path) => {
    if (path.kind !== "hole" || path.radius !== 0) return sum;
    const tool = toolForPath(path);
    return sum + depthForPath(path) * passesForPath(path) * part2.qty / tool.plungeRate * 60;
  }, 0);
  const rapidSeconds = rapidDistanceMm / profile2.rapidRate * 60;
  const passes = paths.reduce((sum, path) => sum + passesForPath(path), 0) * part2.qty;
  return { cuttingDistanceMm, plungeDistanceMm, rapidDistanceMm, estimatedSeconds: cuttingSeconds + plungeSeconds + rapidSeconds, passes };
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
function isWorkshopLockedBottomZProfile(profile2) {
  return (profile2.controller === "syntec-atc" || profile2.controller === "artcam-atc") && (profile2.id === IZZAT_MACHINE_PROFILE_ID || profile2.id === QARNAWI_MACHINE_PROFILE_ID);
}
var CNC_CLAMP_HOLE_EDGE_CLEARANCE = 10;
function validateSyntecMachineCoordinates(options2, stockThickness, bottomReferenced, profile2) {
  if (options2.machineHomeX != null && !Number.isFinite(options2.machineHomeX) || options2.machineHomeY != null && !Number.isFinite(options2.machineHomeY)) {
    return ["Syntec home X and Y coordinates must be finite values."];
  }
  const parkZ = options2.machineParkZ ?? profile2?.parkZ ?? 120;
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
function cncProgramFormatLabel(controller) {
  if (controller === "syntec-atc") return "Syntec-MM-Arcs-ATC (*.TXT)";
  if (controller === "artcam-atc") return "ArtCAM ATC reference \xB7 one tool (*.TXT)";
  if (controller === "iso-tap") return "ISO G-code \xB7 mm (*.tap)";
  return `${controllerName(controller)} (*.nc)`;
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
function pathDepth(part2, path, options2) {
  if (Number.isFinite(path.depth)) return path.depth;
  if (path.kind === "hole") {
    const index = Number(path.id.slice("hole-".length).split("-")[0]);
    return part2.holes[index]?.depth ?? 0;
  }
  if (path.kind === "groove") return options2.grooveDepth;
  return part2.thickness;
}
function xyAtOrigin([x, y], setup2, stockLeft, stockBottom) {
  const localX = x - stockLeft;
  const localY = y - stockBottom;
  return [
    setup2.origin.includes("right") ? setup2.stockWidth - localX : localX,
    setup2.origin.includes("top") ? setup2.stockHeight - localY : localY
  ];
}
function pathLength2(points) {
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
function pointAtDistance(points, distance2) {
  let remaining = distance2;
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
  const length = pathLength2(points);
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
function generateCncProgram(part2, profile2, setup2, options2) {
  const paths = generateToolpaths(part2, profile2);
  const issues = validateToolpathSetup(part2, profile2, setup2, paths).filter((issue) => issue.level === "error").map((issue) => issue.message);
  const cutTool = profile2.tools?.find((tool) => tool.toolNumber === profile2.activeCutToolNumber);
  const drillTool = profile2.activeDrillToolNumber === 0 ? void 0 : profile2.tools?.find((tool) => tool.toolNumber === profile2.activeDrillToolNumber);
  const isSupportedController = profile2.controller === "grbl" || profile2.controller === "mach3" || profile2.controller === "linuxcnc" || profile2.controller === "iso-tap" || profile2.controller === "syntec-atc" || profile2.controller === "artcam-atc";
  if (!isSupportedController) {
    issues.push("Choose a supported CNC post-processor in Settings \u2192 Workshop.");
  }
  if (!cutTool?.enabled || cutTool.kind !== "router") issues.push("The active cutting tool must be enabled and configured as a router/end mill.");
  if (profile2.activeDrillToolNumber !== 0 && (!drillTool?.enabled || drillTool.kind !== "drill")) {
    issues.push("The active drilling tool must be enabled and configured as a drill, or disable the drill assignment to route holes with the cutter.");
  }
  for (const [label, tool] of [["cutter", cutTool], ...drillTool ? [["drill", drillTool]] : []]) {
    if (tool && [tool.diameter, tool.maxStepDown, tool.feedRate, tool.plungeRate].some((value) => !Number.isFinite(value) || value <= 0)) {
      issues.push(`The active ${label} must have positive finite diameter, step-down, cutting feed, and plunge feed values.`);
    }
  }
  part2.holes.forEach((hole, index) => {
    const holePath = paths.find((path) => path.id === `hole-${index}` || path.id.startsWith(`hole-${index}-`));
    const holeDepth = holePath?.depth ?? hole.depth;
    if (!Number.isFinite(holeDepth) || holeDepth <= 0 || holeDepth > part2.thickness) {
      issues.push(`Hole ${index + 1} depth must be greater than zero and no deeper than the part.`);
    }
    const holeTool = holePath ? profile2.tools.find((tool) => tool.toolNumber === holePath.toolNumber) : void 0;
    if (holeTool?.kind === "drill" && Math.abs(hole.dia - holeTool.diameter) > 0.1) {
      issues.push(`Hole ${index + 1} is \xD8${number(hole.dia)}mm but T${holeTool.toolNumber} is \xD8${number(holeTool.diameter)}mm; direct drilling will not create the specified diameter.`);
    }
    if (holeTool?.kind === "router" && holeTool.diameter > hole.dia + 0.05) {
      issues.push(`Hole ${index + 1} is too small to area-clear with T${holeTool.toolNumber} (\xD8${number(holeTool.diameter)}mm).`);
    }
  });
  if (part2.grooves.length > 0 && profile2.operationToolingId !== ATC_OPERATION_TOOLING_RULES_ID && (!Number.isFinite(options2.grooveDepth) || options2.grooveDepth <= 0 || options2.grooveDepth > part2.thickness)) {
    issues.push("Groove depth must be greater than zero and no deeper than the part thickness.");
  }
  const holdDownMode = options2.holdDownMode ?? "none";
  const usesTabs = holdDownMode === "tabs" || holdDownMode === "both";
  const usesOnionSkin = holdDownMode === "onion-skin" || holdDownMode === "both";
  if (usesTabs) {
    if (!Number.isInteger(options2.tabCount) || options2.tabCount < 2) issues.push("Use at least two holding tabs on each closed contour.");
    if (!Number.isFinite(options2.tabWidth) || options2.tabWidth <= 0) issues.push("Tab width must be greater than zero.");
    if (!Number.isFinite(options2.tabThickness) || options2.tabThickness <= 0 || options2.tabThickness >= part2.thickness) {
      issues.push("Tab thickness must be greater than zero and less than the part thickness.");
    }
  }
  if (usesOnionSkin) {
    const skin = options2.onionSkinMm ?? 0;
    if (!Number.isFinite(skin) || skin <= 0 || skin >= part2.thickness) {
      issues.push("Onion-skin thickness must be greater than zero and less than the part thickness.");
    }
  }
  const isBottomRef = isWorkshopLockedBottomZProfile(profile2) || options2.materialZZero !== "top";
  if (profile2.controller === "artcam-atc") {
    if (!Number.isInteger(options2.toolNumber)) issues.push("Select one tool for the ArtCAM-reference single-tool file.");
    else if (!profile2.tools.some((tool) => tool.toolNumber === options2.toolNumber && tool.enabled)) {
      issues.push(`T${options2.toolNumber} must be an enabled tool in the active machine profile.`);
    }
    if (!paths.some((path) => path.toolNumber === options2.toolNumber)) issues.push(`No part operations use T${options2.toolNumber ?? "(selected tool)"}.`);
    if (isBottomRef && setup2.safeZ <= setup2.stockThickness) issues.push("ArtCAM-reference safe Z must be above the sheet top surface (stock thickness).");
  }
  if (profile2.controller === "syntec-atc" && isBottomRef && setup2.safeZ <= setup2.stockThickness) {
    issues.push("Syntec safe Z must be above the sheet top surface (stock thickness) because this post uses bottom-referenced Z.");
  }
  if (profile2.controller === "syntec-atc") {
    issues.push(...validateSyntecMachineCoordinates(options2, setup2.stockThickness, isBottomRef, profile2));
  }
  if (usesTabs) {
    for (const path of paths.filter((candidate) => candidate.closed && candidate.kind !== "hole")) {
      const length = pathLength2(contourPoints(path));
      if (options2.tabCount > 0 && options2.tabWidth * options2.tabCount >= length) {
        issues.push(`${path.id}: tab width/count exceed the contour length.`);
      }
      if (options2.tabWidth <= path.toolDiameter) {
        issues.push(`${path.id}: holding tab width must exceed the ${number(path.toolDiameter)}mm cutter diameter.`);
      }
    }
  }
  for (const issue of validateToolpathSetup(part2, profile2, setup2, paths)) {
    if (issue.level === "warning" && issue.message.startsWith("Clamp ") && issue.message.includes("extends outside")) {
      issues.push(issue.message);
    }
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)], moves: [] };
  const outputPaths = profile2.controller === "artcam-atc" ? paths.filter((path) => path.toolNumber === options2.toolNumber) : paths;
  return renderProgram(part2, profile2, setup2, options2, outputPaths, (part2.w - setup2.stockWidth) / 2, (part2.h - setup2.stockHeight) / 2);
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
function cncRestoreProfileStartNodePoints(rotatedPoints, selectedNode) {
  if (!rotatedPoints.length || !Number.isFinite(selectedNode)) return rotatedPoints;
  const offset = (Math.trunc(selectedNode) % rotatedPoints.length + rotatedPoints.length) % rotatedPoints.length;
  return rotatedPoints.map(
    (_, index) => rotatedPoints[(index - offset + rotatedPoints.length) % rotatedPoints.length]
  );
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
  if (parts.some((part2) => Number.isFinite(part2.partNumber))) {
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
function cncSheetDefaultStartNodes(sheet, profile2, margin, partOrder) {
  void partOrder;
  const shortSideIsXLeft = sheet.sheetH < sheet.sheetW;
  return Object.fromEntries(sheet.placed.flatMap((placed, index) => {
    const profilePath = generateToolpaths(placed.part, profile2).find((path) => path.kind === "profile" && path.closed && path.points?.length);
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
function generateCncSheetToolpaths(sheet, profile2, margin, grooveDepth, partOrder, startNodesByPart = {}, screwHoles2 = [], toolOverrides) {
  const indexes = Array.from({ length: sheet.placed.length }, (_, index) => index);
  const requestedOrder = partOrder ?? cncSheetPartOrder(sheet);
  const orderIndexes = [...new Set(requestedOrder.filter((index) => Number.isInteger(index) && index >= 0 && index < indexes.length))];
  const orderedIndexes = [...orderIndexes, ...indexes.filter((index) => !orderIndexes.includes(index))];
  const defaultStartNodes = cncSheetDefaultStartNodes(sheet, profile2, margin, orderedIndexes);
  const partRanks = new Map(orderedIndexes.map((index, rank) => [index, rank]));
  const rawPartPaths = orderedIndexes.flatMap((index) => {
    const placed = sheet.placed[index];
    const cncPart = drawerSlideGrooveForCnc(placed.part, profile2, toolOverrides);
    return generateToolpaths(cncPart, profile2, void 0, toolOverrides).map((path, operationIndex) => ({ path, operationIndex })).map(({ path, operationIndex }) => {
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
  const fourMmToolNum = findEnabled4mmFlatRouter(profile2)?.toolNumber;
  const activeCutNum = profile2.activeCutToolNumber;
  const firstHoleTool = rawPartPaths.find((item) => item.path.kind === "hole")?.path.toolNumber;
  const preferredPhase1Tool = toolOverrides?.holeToolNumber ?? (fourMmToolNum != null && fourMmToolNum !== activeCutNum && toolHasInternalOp.get(fourMmToolNum) ? fourMmToolNum : firstHoleTool ?? (profile2.activeDrillToolNumber > 0 ? profile2.activeDrillToolNumber : fourMmToolNum ?? activeCutNum));
  const toolPhaseRank = (toolNumber) => {
    const slot = profile2.tools.find((t) => t.toolNumber === toolNumber);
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
  const screwHolePaths2 = (screwHoles2 ?? []).map((hole, index) => ({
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
  return [...screwHolePaths2, ...partPaths];
}
function drawerSlideGrooveForCnc(part2, profile2, toolOverrides) {
  const slideLength = part2.drawerSlideLengthMm;
  if (typeof slideLength !== "number" || !Number.isFinite(slideLength) || slideLength <= 0 || !part2.grooves.length) return part2;
  const drawerGrooveTool = findEnabledToolByNumber(profile2, toolOverrides?.drawerGrooveToolNumber, false) ?? findEnabled4mmFlatRouter(profile2) ?? profile2.tools.find((tool) => tool.toolNumber === profile2.activeCutToolNumber);
  return {
    ...part2,
    grooves: part2.grooves.map((groove) => {
      if (groove.kind === "slot") return groove;
      const horizontal = part2.drawerSlideAxis ? part2.drawerSlideAxis === "x" : Math.abs(groove.x2 - groove.x1) >= Math.abs(groove.y2 - groove.y1);
      const sideLength = horizontal ? part2.w : part2.h;
      if (sideLength <= 0) return groove;
      const overhangMm = typeof part2.drawerSlideGrooveOverhangMm === "number" && Number.isFinite(part2.drawerSlideGrooveOverhangMm) && part2.drawerSlideGrooveOverhangMm >= 0 ? part2.drawerSlideGrooveOverhangMm : DRAWER_SLIDE_GROOVE_OVERHANG_MM;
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
function cncSheetClampHoleLocations(sheet, margin, diameter = ATC_CLAMP_HOLE_DIAMETER, partClearance = 5, origin = "bottom-left", clampAxis = "X") {
  if (!sheet.placed.length || ![margin, diameter, partClearance].every(Number.isFinite) || margin < 0 || diameter <= 0 || partClearance < 0) return [];
  const holeRadius = diameter / 2;
  const edgeSafe = holeRadius + CNC_CLAMP_HOLE_EDGE_CLEARANCE;
  const sideX = origin.includes("left") ? edgeSafe : sheet.sheetW - edgeSafe;
  const sideY = origin.includes("bottom") ? edgeSafe : sheet.sheetH - edgeSafe;
  const candidates = [];
  const positionsAlong = (length) => {
    const start = edgeSafe;
    const end = length - edgeSafe;
    if (end < start) return [];
    const intervals = Math.max(2, Math.ceil((end - start) / 250));
    return Array.from({ length: intervals + 1 }, (_, index) => start + (end - start) * index / intervals);
  };
  if (clampAxis === "X") positionsAlong(sheet.sheetH).forEach((y) => candidates.push([sideX, y]));
  else positionsAlong(sheet.sheetW).forEach((x) => candidates.push([x, sideY]));
  const validHole = ([x, y]) => sheet.placed.every((placed) => {
    const left = placed.x + margin;
    const right = left + placed.w;
    const bottom = placed.y + margin;
    const top = bottom + placed.h;
    const dx = Math.max(left - x, 0, x - right);
    const dy = Math.max(bottom - y, 0, y - top);
    return Math.hypot(dx, dy) >= holeRadius + partClearance;
  });
  const holes = [];
  for (const candidate of candidates) {
    if (!validHole(candidate) || holes.some(([x, y]) => Math.hypot(x - candidate[0], y - candidate[1]) < 30)) continue;
    holes.push(candidate);
  }
  return holes;
}
function canMoveCncPart(sheet, partIndex, x, y, margin, clearance, origin = "bottom-left", clampAxis = "X") {
  const moving = sheet.placed[partIndex];
  if (!moving || ![x, y, margin, clearance].every(Number.isFinite) || margin < 0 || clearance < 0) return false;
  const { left: leftMargin, right: rightMargin, bottom: bottomMargin, top: topMargin } = nestSheetEdgeMargins(margin, clearance, origin, clampAxis);
  if (x + margin < leftMargin || y + margin < bottomMargin || x + moving.w + margin > sheet.sheetW - rightMargin || y + moving.h + margin > sheet.sheetH - topMargin) return false;
  return sheet.placed.every((other, otherIndex) => {
    if (otherIndex === partIndex) return true;
    const separated = x + moving.w + clearance <= other.x || other.x + other.w + clearance <= x || y + moving.h + clearance <= other.y || other.y + other.h + clearance <= y;
    return separated;
  });
}
function generateCncSheetProgram(sheet, profile2, setup2, options2, unplacedCount = 0) {
  const issues = [];
  if (!sheet.placed.length) issues.push("The selected sheet has no placed parts.");
  if (unplacedCount > 0) issues.push(`${unplacedCount} part(s) remain unplaced in this material group; resolve nesting before generating a sheet program.`);
  if (Math.abs(setup2.stockWidth - sheet.sheetW) > 0.01 || Math.abs(setup2.stockHeight - sheet.sheetH) > 0.01) {
    issues.push("Simulation stock dimensions must match the selected nested sheet.");
  }
  if ((profile2.controller === "artcam-atc" || profile2.controller === "syntec-atc") && Math.abs(setup2.stockThickness - sheet.thickness) > 0.01) {
    issues.push(`${profile2.controller === "syntec-atc" ? "Syntec" : "ArtCAM-reference"} stock thickness must match the selected nested sheet for bottom-referenced Z output.`);
  }
  if (!Number.isFinite(options2.sheetMargin) || options2.sheetMargin < 0) issues.push("Sheet margin must be a finite non-negative value.");
  if (options2.requireClampHoles && (options2.screwHoles?.length ?? 0) < 3) {
    issues.push(`At least 3 clamp holes must fit along the selected X0 or Y0 edge; adjust the layout or disable clamp holes.`);
  }
  const holdDownMode = options2.holdDownMode ?? "none";
  const usesTabs = holdDownMode === "tabs" || holdDownMode === "both";
  const usesOnionSkin = holdDownMode === "onion-skin" || holdDownMode === "both";
  if (usesTabs) {
    if (!Number.isInteger(options2.tabCount) || options2.tabCount < 2) issues.push("Use at least two holding tabs on each closed contour.");
    if (!Number.isFinite(options2.tabWidth) || options2.tabWidth <= 0) issues.push("Tab width must be greater than zero.");
    if (!Number.isFinite(options2.tabThickness) || options2.tabThickness <= 0 || options2.tabThickness >= sheet.thickness) {
      issues.push("Tab thickness must be greater than zero and less than the sheet thickness.");
    }
  }
  if (usesOnionSkin) {
    const skin = options2.onionSkinMm ?? 0;
    if (!Number.isFinite(skin) || skin <= 0 || skin >= sheet.thickness) {
      issues.push("Onion-skin thickness must be greater than zero and less than the sheet thickness.");
    }
  }
  const activeCutTool = profile2.tools.find((tool) => tool.toolNumber === profile2.activeCutToolNumber);
  const activeDrillTool = profile2.activeDrillToolNumber === 0 ? void 0 : profile2.tools.find((tool) => tool.toolNumber === profile2.activeDrillToolNumber);
  if (!activeCutTool?.enabled || activeCutTool.kind !== "router") issues.push("The active cutting tool must be enabled and configured as a router/end mill.");
  if (profile2.activeDrillToolNumber !== 0 && (!activeDrillTool?.enabled || activeDrillTool.kind !== "drill")) {
    issues.push("The active drilling tool must be enabled and configured as a drill, or disable the drill assignment to route holes with the cutter.");
  }
  const isSupportedController = profile2.controller === "grbl" || profile2.controller === "mach3" || profile2.controller === "linuxcnc" || profile2.controller === "iso-tap" || profile2.controller === "syntec-atc" || profile2.controller === "artcam-atc";
  if (!isSupportedController) {
    issues.push("Choose a supported CNC post-processor in Settings \u2192 Workshop.");
  }
  if (!sheet.placed.length) return { program: "", issues: [...new Set(issues)], moves: [] };
  const isBottomRef = isWorkshopLockedBottomZProfile(profile2) || options2.materialZZero !== "top";
  if (profile2.controller === "artcam-atc") {
    if (!Number.isInteger(options2.toolNumber)) issues.push("Select one tool for the ArtCAM-reference single-tool file.");
    else if (!profile2.tools.some((tool) => tool.toolNumber === options2.toolNumber && tool.enabled)) {
      issues.push(`T${options2.toolNumber} must be an enabled tool in the active machine profile.`);
    }
    if (isBottomRef && setup2.safeZ <= sheet.thickness) issues.push("ArtCAM-reference safe Z must be above the sheet top surface (stock thickness).");
  }
  if (profile2.controller === "syntec-atc" && isBottomRef && setup2.safeZ <= sheet.thickness) {
    issues.push("Syntec safe Z must be above the sheet top surface (stock thickness) because this post uses bottom-referenced Z.");
  }
  if (profile2.controller === "syntec-atc") {
    issues.push(...validateSyntecMachineCoordinates(options2, sheet.thickness, isBottomRef, profile2));
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)], moves: [] };
  const paths = generateCncSheetToolpaths(
    sheet,
    profile2,
    options2.sheetMargin,
    options2.grooveDepth,
    options2.partOrder,
    options2.startNodesByPart,
    options2.screwHoles,
    options2.toolOverrides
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
      const left = placed.x + options2.sheetMargin;
      const right = left + placed.w;
      const bottom = placed.y + options2.sheetMargin;
      const top = bottom + placed.h;
      return minX < right && maxX > left && minY < top && maxY > bottom;
    });
    if (collision) {
      issues.push(`${path.id}: selected slide groove cutter envelope would cut neighboring part "${collision.part.name}"; move the part or use a shorter slide.`);
    }
  }
  for (const [index, hole] of (options2.screwHoles ?? []).entries()) {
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
    const tool = profile2.tools.find((candidate) => candidate.toolNumber === hole.toolNumber);
    if (!tool?.enabled || tool.kind !== "drill" || Math.abs(tool.diameter - hole.diameter) > 0.1) {
      issues.push(`Screw hole ${index + 1} requires an enabled T${hole.toolNumber} drill matching the \xD8${number(hole.diameter)}mm hole.`);
    }
    for (const placed of sheet.placed) {
      const left = placed.x + options2.sheetMargin;
      const right = left + placed.w;
      const bottom = placed.y + options2.sheetMargin;
      const top = bottom + placed.h;
      const dx = Math.max(left - hole.x, 0, hole.x - right);
      const dy = Math.max(bottom - hole.y, 0, hole.y - top);
      const minDistance = hole.diameter / 2 + (options2.screwHolePartClearance ?? 0);
      if (Math.hypot(dx, dy) < minDistance) {
        issues.push(`Screw hole ${index + 1} is too close to part "${placed.part.name}"; move the part or disable screw holes.`);
        break;
      }
    }
  }
  if (profile2.controller === "artcam-atc" && !paths.some((path) => path.toolNumber === options2.toolNumber)) {
    issues.push(`No sheet operations use T${options2.toolNumber ?? "(selected tool)"}.`);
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
    const partPaths = generateToolpaths(placed.part, profile2, void 0, options2.toolOverrides);
    const maxProfileToolDia = Math.max(
      activeCutTool?.diameter ?? 0,
      ...partPaths.map((p) => p.kind === "profile" ? p.toolDiameter : 0)
    );
    const allowance = Math.max(options2.sheetMargin, maxProfileToolDia) + 1;
    const localSetup = {
      ...setup2,
      stockWidth: placed.part.w + allowance * 2,
      stockHeight: placed.part.h + allowance * 2,
      stockThickness: sheet.thickness,
      clamps: []
    };
    issues.push(...validateToolpathSetup(placed.part, profile2, localSetup, partPaths).filter((issue) => issue.level === "error").map((issue) => `Part ${index + 1} (${placed.part.name}): ${issue.message}`));
    if (placed.part.grooves.length > 0 && (!Number.isFinite(options2.grooveDepth) || options2.grooveDepth <= 0 || options2.grooveDepth > placed.part.thickness)) {
      issues.push(`Part ${index + 1} (${placed.part.name}): groove depth must be greater than zero and no deeper than the part.`);
    }
  }
  issues.push(...validateToolpathSetup(sheetPart, profile2, setup2, paths).filter((issue) => issue.level === "error").map((issue) => issue.message));
  if (usesTabs) {
    for (const path of paths.filter((candidate) => candidate.closed && candidate.kind !== "hole")) {
      const length = pathLength2(contourPoints(path));
      if (options2.tabCount > 0 && options2.tabWidth * options2.tabCount >= length) issues.push(`${path.id}: tab width/count exceed the contour length.`);
      if (activeCutTool && options2.tabWidth <= activeCutTool.diameter) issues.push(`${path.id}: holding tab width must exceed the ${number(activeCutTool.diameter)}mm cutter diameter.`);
    }
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)], moves: [] };
  let outputPaths = profile2.controller === "artcam-atc" ? paths.filter((path) => path.toolNumber === options2.toolNumber) : paths;
  const sheetStartCursor = (() => {
    if (profile2.controller === "syntec-atc") {
      const hx = options2.machineHomeX ?? profile2.homeX ?? 0;
      const hy = options2.machineHomeY ?? profile2.homeY ?? 0;
      return [
        setup2.origin.includes("right") ? setup2.stockWidth - hx : hx,
        setup2.origin.includes("top") ? setup2.stockHeight - hy : hy
      ];
    }
    return [
      setup2.origin.includes("right") ? setup2.stockWidth : 0,
      setup2.origin.includes("top") ? setup2.stockHeight : 0
    ];
  })();
  if (profile2.controller === "syntec-atc") {
    outputPaths = optimizeSheetHolesOnly(outputPaths, setup2.origin, sheetStartCursor);
  } else if (options2.optimizeRapids === true) {
    const requestedOrder = options2.partOrder ?? cncSheetPartOrder(sheet);
    const lastPartIdx = requestedOrder.at(-1);
    const lastProfileId = lastPartIdx != null ? `part-${lastPartIdx + 1}-part-profile` : void 0;
    outputPaths = optimizeSheetPathOrder(outputPaths, setup2.origin, lastProfileId, sheetStartCursor);
  } else {
    outputPaths = optimizeSheetHolesOnly(outputPaths, setup2.origin, sheetStartCursor);
  }
  const pieceNumbersByPartIndex = Object.fromEntries(
    sheet.placed.map((placed, index) => [index, Number.isFinite(placed.part.partNumber) ? placed.part.partNumber : null])
  );
  return renderProgram(
    sheetPart,
    profile2,
    setup2,
    { ...options2, pieceNumbersByPartIndex },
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
  const screwHoles2 = paths.filter((p) => p.id.startsWith("sheet-screw-hole-"));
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
  if (screwHoles2.length) {
    const { ordered: sortedScrews, endCursor } = orderHoleUnitsNearest(screwHoles2, origin, cursor);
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
function buildPassSchedule(path, depth, stepDown, options2, isArtcamReference, pointCount) {
  const isTabbedCapable = path.kind !== "hole" && (!isArtcamReference || path.kind === "profile") && path.closed && pointCount > 2;
  const holdDownMode = options2.holdDownMode ?? "none";
  const onionSkin = options2.onionSkinMm ?? 0;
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
function renderProgram(part2, profile2, setup2, options2, paths, stockLeft, stockBottom) {
  const activeCutTool = profile2.tools.find((tool) => tool.toolNumber === profile2.activeCutToolNumber);
  if (!activeCutTool) return { program: "", issues: ["The active cutting tool is not configured."], moves: [] };
  const toolRuns = [];
  for (const path of paths) {
    const currentRun = toolRuns.at(-1);
    if (currentRun?.toolNumber === path.toolNumber) currentRun.paths.push(path);
    else toolRuns.push({ toolNumber: path.toolNumber, paths: [path] });
  }
  const isArtcamReference = profile2.controller === "artcam-atc";
  const isSyntec = profile2.controller === "syntec-atc";
  const isBottomReferenced = isWorkshopLockedBottomZProfile(profile2) || (isArtcamReference || isSyntec) && options2.materialZZero !== "top";
  const workOffset = options2.workOffset ?? "G54";
  const parkMode = options2.parkMode ?? "safe-z";
  const vacuumControl = options2.vacuumControl === true && !isSyntec;
  const emitMetricG21 = options2.emitMetricG21 === true;
  const useCannedDrill = options2.useCannedDrill === true;
  const rampEnabled = options2.rampEnabled === true;
  const rampLengthMm = Math.max(2, Math.min(80, options2.rampLengthMm ?? 20));
  const exactStopG61 = options2.exactStopG61 === true;
  const useArcForAllPosts = true;
  const clearanceTopRel = isBottomReferenced ? setup2.safeZ - setup2.stockThickness : setup2.safeZ;
  const machineHomeX = options2.machineHomeX ?? profile2.homeX ?? 0;
  const machineHomeY = options2.machineHomeY ?? profile2.homeY ?? 3050;
  const machineParkZ = options2.machineParkZ ?? profile2.parkZ ?? 120;
  const firstTool = toolRuns[0] && profile2.tools.find((candidate) => candidate.toolNumber === toolRuns[0].toolNumber);
  if (isArtcamReference && (!options2.toolNumber || toolRuns.length !== 1 || !firstTool)) {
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
    emitLine(`(CNC-PRO ${controllerName(profile2.controller)} program - single tool)`);
    emitLine(`(STOCK) (X=${setup2.stockWidth.toFixed(3)}, Y=${setup2.stockHeight.toFixed(3)}, Z=${setup2.stockThickness.toFixed(3)})`);
    emitLine(`(XY work zero: ${setup2.origin}; Z0: bottom of stock; verify ${workOffset} setup)`);
    emitLine(`(Verify the controller, tool length offset, spindle direction, workholding and clearances before cycle start)`);
    if (emitMetricG21) emitLine("G21");
    emitLine(`G90 G80 ${workOffset}`);
    if (exactStopG61) emitLine("G61");
    emitLine(`T${firstTool.toolNumber}`);
    emitLine(`G43 H${firstTool.toolNumber}`);
    emitLine(`(TOOL NUMBER:${firstTool.toolNumber}) (${firstTool.diameter.toFixed(3)} mm dia. ${safeComment(firstTool.name)})`);
    emitLine(`G0 Z${artcamNumber(setup2.safeZ)}`);
    emitLine(`M3 S${artcamNumber(firstTool.spindleSpeed > 0 ? firstTool.spindleSpeed : profile2.spindleSpeed)}`);
    if (vacuumControl) emitLine("M8");
  } else if (isSyntec) {
    emitLine(`(${safeComment(part2.name)})`);
    emitLine(`(STOCK) (X=${setup2.stockWidth.toFixed(3)}, Y=${setup2.stockHeight.toFixed(3)}, Z=${setup2.stockThickness.toFixed(3)})`);
    emitLine(`G90 G80 ${workOffset}`);
    if (exactStopG61) emitLine("G61");
  } else {
    emitLine(`(CNC-PRO ${controllerName(profile2.controller)} program)`);
    emitLine(`(${safeComment(part2.cabName)} - ${safeComment(part2.name)})`);
    emitLine(`(Units: mm; XY work zero: ${setup2.origin}; Z0: top of stock)`);
    emitLine(`(Verify tooling, work offsets, workholding, spindle direction and clearances before cycle start)`);
    emitLine("G21");
    emitLine("G90");
    emitLine("G17");
    emitLine("G94");
    emitLine(workOffset);
    if (exactStopG61) emitLine("G61");
    emitLine(`G0 Z${number(setup2.safeZ)}`);
  }
  let directionCommentAdded = false;
  for (const [runIndex, { toolNumber, paths: toolPaths }] of toolRuns.entries()) {
    const tool = profile2.tools.find((candidate) => candidate.toolNumber === toolNumber) ?? activeCutTool;
    const spindleSpeed = tool.spindleSpeed > 0 ? tool.spindleSpeed : profile2.spindleSpeed;
    const rapidRate = profile2.rapidRate > 0 ? profile2.rapidRate : 6e3;
    if (isArtcamReference) {
      if (toolNumber !== options2.toolNumber) return { program: "", issues: ["ArtCAM-reference output cannot mix tools in one file."], moves: [] };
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
      if (profile2.controller === "grbl") {
        emitLine(`M0 (Install T${toolNumber} - ${safeComment(tool.name)} - then resume)`);
      } else {
        emitLine(`T${toolNumber} M6`);
      }
      emitLine(`S${number(spindleSpeed)} M3`);
      emitLine("G4 P2");
      if (vacuumControl) emitLine("M8");
    }
    const format = isSyntec || isArtcamReference || isBottomReferenced ? artcamNumber : number;
    const clearanceZ = format(setup2.safeZ);
    const plungeFeedStr = isSyntec ? String(Math.round(tool.plungeRate)) : format(tool.plungeRate);
    const cutFeedStr = isSyntec ? String(Math.round(tool.feedRate)) : format(tool.feedRate);
    const zCoord = (topRelDepth) => isBottomReferenced ? artcamNumber(Math.max(0, setup2.stockThickness + topRelDepth)) : isSyntec || isArtcamReference ? artcamNumber(topRelDepth) : number(topRelDepth);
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
      const groupDepth = Math.max(...group.map((p) => pathDepth(part2, p, options2)));
      const stepDown = tool.maxStepDown;
      if (!Number.isFinite(groupDepth) || groupDepth <= 0 || !Number.isFinite(stepDown) || stepDown <= 0) {
        return { program: "", issues: [`${leadPath.id}: operation depth and tool step-down must be positive finite values.`], moves: [] };
      }
      const preparedSubPaths = group.map((subPath) => {
        const pts = conventionalCutPoints(subPath, contourPoints(subPath), setup2.origin);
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
        const mPt = xyAtOrigin(sheetPt, setup2, stockLeft, stockBottom);
        const rTopRel = Math.min(clearanceTopRel, 2);
        const rZ = zCoord(rTopRel);
        const targetZ = zCoord(-groupDepth);
        emitLine("");
        emitLine(`(${safeComment(path.kind)}: ${safeComment(path.id)})`);
        const ownerNumber = Number(path.id.match(/^part-(\d+)-/)?.[1]);
        const pieceNumber = ownerNumber > 0 ? options2.pieceNumbersByPartIndex?.[ownerNumber - 1] : null;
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
      const leadPieceNumber = leadOwnerNumber > 0 ? options2.pieceNumbersByPartIndex?.[leadOwnerNumber - 1] : null;
      if (leadPieceNumber != null && Number.isFinite(leadPieceNumber)) emitLine(`(PIECE NUMBER: ${leadPieceNumber})`);
      const schedule = isMultiRing ? computeEqualStepDownDepths(groupDepth, stepDown).map((passDepth) => ({ passDepth, useTabs: false })) : buildPassSchedule(singleEntry.subPath, groupDepth, stepDown, options2, isArtcamReference, singleEntry.rawSheetPts.length);
      const totalPasses = schedule.length;
      const emittedSubComments = /* @__PURE__ */ new Set([leadPath.id]);
      const entrySheetPt = singleEntry.rawSheetPts[0];
      const entryMachPt = xyAtOrigin(entrySheetPt, setup2, stockLeft, stockBottom);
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
          const tabCenters = Array.from({ length: options2.tabCount }, (_, index) => (index + 0.5) * contourLength / options2.tabCount);
          const distances = useTabs ? contourBreaks(rawSheetPts, options2.tabCount, options2.tabWidth) : originalDistances;
          const sheetPassPts = useTabs ? distances.map((distance2) => pointAtDistance(rawSheetPts, distance2)) : rawSheetPts;
          const xy = sheetPassPts.map((point) => xyAtOrigin(point, setup2, stockLeft, stockBottom));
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
            const center = xyAtOrigin(centerSheet, setup2, stockLeft, stockBottom);
            const start = xy[0];
            const oppositeSheet = [centerSheet[0] - path.radius, centerSheet[1]];
            const opposite = xyAtOrigin(oppositeSheet, setup2, stockLeft, stockBottom);
            const originMirrors = setup2.origin.includes("right") !== setup2.origin.includes("top");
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
                const mp = xyAtOrigin(rampPts[i], setup2, stockLeft, stockBottom);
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
                const mp = xyAtOrigin(rampPts[i], setup2, stockLeft, stockBottom);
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
                const inTab = useTabs && tabCenters.some((center) => Math.abs(midpoint - center) <= options2.tabWidth / 2 + 1e-8);
                const targetDepth = inTab ? Math.max(0, passDepth - options2.tabThickness) : passDepth;
                const frac = rampDistances[i] / rampSpan;
                const rz = -(entryDepth + (targetDepth - entryDepth) * frac);
                const mp = xyAtOrigin(rampPts[i], setup2, stockLeft, stockBottom);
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
                const inTab = useTabs && tabCenters.some((center) => Math.abs(midpoint - center) <= options2.tabWidth / 2 + 1e-8);
                const z = inTab ? -Math.max(0, passDepth - options2.tabThickness) : -passDepth;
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
                const inTab = useTabs && tabCenters.some((center) => Math.abs(midpoint - center) <= options2.tabWidth / 2 + 1e-8);
                const z = inTab ? -Math.max(0, passDepth - options2.tabThickness) : -passDepth;
                const mp = xyAtOrigin(rampPts[i], setup2, stockLeft, stockBottom);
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
            const inTab = useTabs && tabCenters.some((center) => Math.abs(midpoint - center) <= options2.tabWidth / 2 + 1e-8);
            const z = inTab ? -Math.max(0, passDepth - options2.tabThickness) : -passDepth;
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
      feedRate: profile2.rapidRate > 0 ? profile2.rapidRate : 6e3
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
      feedRate: profile2.rapidRate > 0 ? profile2.rapidRate : 6e3
    });
    emitLine("M5");
    emitLine("M30");
  } else {
    if (vacuumControl) emitLine("M9");
    emitLine("M5");
    const lEndZ = emitLine(`G0 Z${isArtcamReference ? artcamNumber(setup2.safeZ) : number(setup2.safeZ)}`);
    recordMove(lEndZ, {
      kind: "retract",
      operationKind: "system",
      operationId: "program-end",
      toolNumber: activeCutTool.toolNumber,
      toolDiameter: activeCutTool.diameter,
      passNumber: 1,
      totalPasses: 1,
      to: [curPos[0], curPos[1], clearanceTopRel],
      feedRate: profile2.rapidRate > 0 ? profile2.rapidRate : 6e3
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
    extension: cncProgramExtension(profile2.controller)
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
function polygonSignedArea2(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}
function polygonArea2(pts) {
  return Math.abs(polygonSignedArea2(pts));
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
  if (polygonSignedArea2(out) < 0) out = out.reverse();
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
  const areaSign = polygonSignedArea2(pts) >= 0 ? 1 : -1;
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
  if (polygonArea2(result) < polygonArea2(pts) * 0.1 || polygonSignedArea2(result) * areaSign <= 0) {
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
var resolvePositiveSetting = (v, fallback) => typeof v === "number" && Number.isFinite(v) && v > 0 ? v : fallback;
var resolveNonNegSetting = (v, fallback) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback;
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
var bandStr = (b) => [b.top && "T", b.bottom && "B", b.left && "L", b.right && "R"].filter(Boolean).join(",") || "\u2014";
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
    const liveProfile = S.drawerProfiles?.find((profile2) => profile2.id === effectiveId);
    if (liveProfile) return liveProfile;
    if (dr.profileSnapshot?.id === effectiveId) return dr.profileSnapshot;
  }
  return resolveDrawerProfile(effectiveId, S);
}
function drawerSettingsFor(drawer, S, isKitchen = false, cab) {
  const effectiveId = methodDefaultProfileId(drawer, S, cab);
  const profile2 = drawerProfileOf(drawer, S, cab);
  const length = Math.round(drawer.slideDepthCm);
  const sharedKitchenLength = isKitchen && (length === 45 || length === 50);
  const key = String(sharedKitchenLength ? 50 : length);
  const params = sharedKitchenLength ? { ...profile2.parametersByLength?.["45"], ...profile2.parametersByLength?.["50"] } : profile2.parametersByLength?.[key] ?? {};
  const pattern = effectiveId ? params.holePatternX : void 0;
  return {
    ...S,
    ...params,
    drawerBoxBackDeduct: params.drawerBoxBackDeduct ?? profile2.boxBackDeductByLength?.[key] ?? profile2.boxBackDeduct ?? S.drawerBoxBackDeduct,
    drawerBoxDepthFix: params.drawerBoxDepthFix ?? profile2.boxDepthFixByLength?.[key] ?? profile2.boxDepthFix ?? S.drawerBoxDepthFix,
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
  let cum = 0;
  return drawers.map((d, i) => {
    const drawerSettings = d.slideDepthCm ? drawerSettingsFor(d, S, true, cab) : S;
    const start = drawerSettings.kitchenHoleYStart ?? KITCHEN_FIRST_HOLE_Y;
    const last = drawerSettings.kitchenHoleLastOffset ?? KITCHEN_LAST_DRAWER_OFFSET;
    const isLast = d.isLastDrawer !== void 0 ? d.isLastDrawer === true : i === n - 1;
    const y = isLast ? cum + last : i === 0 ? start : start + cum;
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
    const profile2 = drawerProfileOf(dr, S, cab);
    let profileKey = key;
    if (isKitchen && (dCm === 45 || dCm === 50)) {
      profileKey = profile2.parametersByLength?.["50"]?.holePatternX || profile2.holePatterns["50"] ? "50" : "45";
    }
    const pat = profile2.parametersByLength?.[profileKey]?.holePatternX ?? profile2.holePatterns[profileKey];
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
    const part2 = {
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
    const axis = part2.panelKey?.startsWith("side-") || part2.panelKey?.startsWith("upright:") ? "depth-w" : part2.panelKey === "top" || part2.panelKey === "bottom" || part2.panelKey?.startsWith("shelf:") || part2.panelKey?.startsWith("row:") ? "depth-h" : "none";
    const resolved = applyPanelOverrideToPart(part2, cab, method, axis);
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
  for (const part2 of parts) {
    const cutouts = (cab.cutouts ?? []).filter(
      (cutout) => cutout.partName === part2.name && Math.abs(cutout.partW - part2.w) < 0.05 && Math.abs(cutout.partH - part2.h) < 0.05
    );
    if (cutouts.length) {
      part2.cutouts = cutouts.map(({ id, shape, x, y, width, height, diameter, label }) => ({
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
      const slotOverhang = resolveNonNegSetting(S.linearSlotOverhangMm, LINEAR_SLOT_OVERHANG_MM);
      targets.forEach((sp) => {
        const isR = sp === sideR;
        sp.grooves.push({ x1: isR ? D - x2 : x1, y1: -slotOverhang, x2: isR ? D - x1 : x2, y2: sp.h + slotOverhang, width: sw, kind: "slot" });
        sp.note = `${sp.note} \xB7 slot ${sw}mm (+${slotOverhang}mm/end) @ ${Math.round(slotFromFront)}mm from front${isR ? " (mirrored)" : ""}`;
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
      const backW = joint.backW;
      const backH = joint.backH;
      const backUsable = {
        w: Math.max(100, (S.sheetW || 1220) - 2 * Math.max(0, S.sheetMargin || 0)),
        h: Math.max(100, (S.sheetH || 2440) - 2 * Math.max(0, S.sheetMargin || 0))
      };
      const maxSheetDim = Math.max(backUsable.w, backUsable.h);
      const minSheetDim = Math.min(backUsable.w, backUsable.h);
      const fitsSheet = Math.max(backW, backH) <= maxSheetDim + 0.01 && Math.min(backW, backH) <= minSheetDim + 0.01;
      const baseNote = plyBack ? `full cabinet back \xB7 PLYWOOD ${backT}mm \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}` : `full cabinet back \xB7 follows ${cabinetPly.name} \xB7 ${S.backThk}mm${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}`;
      if (!fitsSheet && cab.splitBack !== false) {
        const splitH = backH >= backW;
        const halfA = splitH ? Math.round(backH / 2 * 10) / 10 : Math.round(backW / 2 * 10) / 10;
        const halfB = splitH ? Math.round((backH - halfA) * 10) / 10 : Math.round((backW - halfA) * 10) / 10;
        const jointAt = Math.round(halfA);
        mk({
          panelKey: "back:A",
          name: "Back A",
          w: splitH ? backW : halfA,
          h: splitH ? halfA : backH,
          material: plyBack ? "plywood" : "back",
          thickness: backT,
          matId: cabinetPly.id,
          grain: cabinetPly.solid !== true,
          noRotate: true,
          note: `split back (1/2) \xB7 joint @ ${jointAt}mm \xB7 ${baseNote}`
        });
        mk({
          panelKey: "back:B",
          name: "Back B",
          w: splitH ? backW : halfB,
          h: splitH ? halfB : backH,
          material: plyBack ? "plywood" : "back",
          thickness: backT,
          matId: cabinetPly.id,
          grain: cabinetPly.solid !== true,
          noRotate: true,
          note: `split back (2/2) \xB7 joint @ ${jointAt}mm \xB7 ${baseNote}`
        });
      } else {
        mk({
          panelKey: "back",
          name: "Back",
          w: backW,
          h: backH,
          material: plyBack ? "plywood" : "back",
          thickness: backT,
          matId: cabinetPly.id,
          grain: cabinetPly.solid !== true,
          noRotate: true,
          note: baseNote
        });
      }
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
        const slotOverhang = resolveNonNegSetting(S.linearSlotOverhangMm, LINEAR_SLOT_OVERHANG_MM);
        targets.forEach((sp) => {
          const isR = sp === sideR;
          sp.grooves.push({ x1: isR ? D - x2 : x1, y1: -slotOverhang, x2: isR ? D - x1 : x2, y2: sp.h + slotOverhang, width: sw, kind: "slot" });
          sp.note = `${sp.note} \xB7 slot ${sw}mm (+${slotOverhang}mm/end) @ ${Math.round(slotFromFront2)}mm from front${isR ? " (mirrored)" : ""}`;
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
        const backW = joint.backW;
        const backH = joint.backH;
        const backUsable = {
          w: Math.max(100, (S.sheetW || 1220) - 2 * Math.max(0, S.sheetMargin || 0)),
          h: Math.max(100, (S.sheetH || 2440) - 2 * Math.max(0, S.sheetMargin || 0))
        };
        const fitsSheet = Math.max(backW, backH) <= Math.max(backUsable.w, backUsable.h) + 0.01 && Math.min(backW, backH) <= Math.min(backUsable.w, backUsable.h) + 0.01;
        const baseNote = plyBack ? `box ${bi + 1} back \xB7 PLYWOOD ${backT}mm \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}` : `box ${bi + 1} back \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}`;
        if (!fitsSheet && cab.splitBack !== false) {
          const splitH = backH >= backW;
          const halfA = splitH ? Math.round(backH / 2 * 10) / 10 : Math.round(backW / 2 * 10) / 10;
          const halfB = splitH ? Math.round((backH - halfA) * 10) / 10 : Math.round((backW - halfA) * 10) / 10;
          const jointAt = Math.round(halfA);
          mk({
            name: `Back A${bTag}`,
            w: splitH ? backW : halfA,
            h: splitH ? halfA : backH,
            material: plyBack ? "plywood" : "back",
            thickness: backT,
            matId: cabinetPly.id,
            grain: cabinetPly.solid !== true,
            noRotate: true,
            note: `split back (1/2) \xB7 joint @ ${jointAt}mm \xB7 ${baseNote}`
          });
          mk({
            name: `Back B${bTag}`,
            w: splitH ? backW : halfB,
            h: splitH ? halfB : backH,
            material: plyBack ? "plywood" : "back",
            thickness: backT,
            matId: cabinetPly.id,
            grain: cabinetPly.solid !== true,
            noRotate: true,
            note: `split back (2/2) \xB7 joint @ ${jointAt}mm \xB7 ${baseNote}`
          });
        } else {
          mk({
            name: `Back${bTag}`,
            w: backW,
            h: backH,
            material: plyBack ? "plywood" : "back",
            thickness: backT,
            matId: cabinetPly.id,
            grain: cabinetPly.solid !== true,
            noRotate: true,
            note: baseNote
          });
        }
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
    const part2 = sides.first ? sides.L : sides.dividerL;
    if (!part2) return;
    const divYOff = !sides.first && centerDivY ? Math.max(0, (divBaseHL - part2.h) / 2) : 0;
    const rawY = !sides.first && forcedY !== void 0 ? forcedY : sides.first ? y - ySideOff : y - divBaseYL - divYOff;
    const flipX = !sides.first && !!part2.band.left && !part2.band.right;
    const holeX = flipX ? D - x : x;
    const holeDepth = kind === "slide" ? resolvePositiveSetting(S.slideHoleDepth, 12) : resolvePositiveSetting(S.shelfPinDepth, 12);
    part2.holes.push({ x: holeX, y: clamp(rawY, 8, part2.h - 8), dia, depth: holeDepth, kind });
    if (kind === "slide") part2.drawerSlideFrontEdge = flipX ? "left" : "right";
  };
  const drillRight = (x, y, dia, kind, forcedY) => {
    const part2 = sides.last ? sides.R : sides.dividerR;
    if (!part2) return;
    const divYOff = !sides.last && centerDivY ? Math.max(0, (divBaseHR - part2.h) / 2) : 0;
    const rawY = !sides.last && forcedY !== void 0 ? forcedY : sides.last ? y - ySideOff : y - divBaseYR - divYOff;
    const flipX = sides.last || !!part2.band.left && !part2.band.right;
    const holeX = flipX ? D - x : x;
    const holeDepth = kind === "slide" ? resolvePositiveSetting(S.slideHoleDepth, 12) : resolvePositiveSetting(S.shelfPinDepth, 12);
    part2.holes.push({ x: holeX, y: clamp(rawY, 8, part2.h - 8), dia, depth: holeDepth, kind });
    if (kind === "slide") part2.drawerSlideFrontEdge = flipX ? "left" : "right";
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
          const innerSlideDepth = resolvePositiveSetting(drawerSettings.slideHoleDepth, 12);
          innerBoxL.holes.push({ x: xInner, y: yBox, dia: drawerSettings.slideHoleDiameter, depth: innerSlideDepth, kind: "slide" });
          innerBoxR.holes.push({ x: hBox.boxD - xInner, y: yBox, dia: drawerSettings.slideHoleDiameter, depth: innerSlideDepth, kind: "slide" });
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
    const addRailHoles = (part2, isOuter, ownerRowH, ownerRowY) => {
      if (!part2) return;
      const cx = part2.w / 2;
      const minY = 8;
      const maxY = Math.max(8, part2.h - 8);
      const sectionTopY = y0 + rowH;
      const belowParentTop = (isNestedRow || sides.parentTopY !== void 0) && sectionTopY < outerTopY - 0.5;
      const divYOff = !isOuter && centerDivY ? Math.max(0, (ownerRowH - part2.h) / 2) : 0;
      const yOff = isOuter ? ySideOff : ownerRowY + divYOff;
      const topRef = isOuter ? belowParentTop ? clamp(sectionTopY - ySideOff, minY, maxY) : part2.h + (topOver ? T : 0) : belowParentTop ? clamp(sectionTopY - yOff, minY, part2.h) : part2.h;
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
        part2.holes.push({ x: cx, y: yy, dia: railDia, depth: railDepth, kind: "rail" });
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
  const sideMode = drawerSettings.drawerSideLengthMode ?? "auto";
  const sideExtraMm = typeof drawerSettings.drawerSideExtraLengthMm === "number" && Number.isFinite(drawerSettings.drawerSideExtraLengthMm) ? drawerSettings.drawerSideExtraLengthMm : 25;
  const usesSlidePlusExtra = sideMode === "slidePlusExtra" || sideMode === "auto" && isQarnawi;
  const sideLen = usesSlidePlusExtra ? Math.max(40, slideMm + sideExtraMm) : boxD;
  const slideOverhangMm = resolveNonNegSetting(drawerSettings.drawerGrooveOverhangMm, 3);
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
    note: `groove ${drawerSettings.grooveWidth}mm \xD7 ${Math.round(grooveLen)}mm (slider ${Math.round(sideLen)}mm${usesSlidePlusExtra ? ` \xB7 slide+${sideExtraMm}` : ""} + ${2 * slideOverhangMm}mm) \xB7 overhang +${slideOverhangMm}mm/end @ ${drawerSettings.grooveFromBottom}mm from bottom`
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
  const cornerHoleDepth = Math.min(dt, resolvePositiveSetting(drawerSettings.drawerCornerHoleDepth, 10));
  back.holes.push({ x: drawerSettings.drawerCornerHoleOffset, y: drawerSettings.drawerCornerHoleOffset, dia: drawerSettings.drawerCornerHoleDiameter, depth: cornerHoleDepth, kind: "fitting" });
  back.holes.push({ x: fbW - drawerSettings.drawerCornerHoleOffset, y: drawerSettings.drawerCornerHoleOffset, dia: drawerSettings.drawerCornerHoleDiameter, depth: cornerHoleDepth, kind: "fitting" });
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
            depth: resolvePositiveSetting(cabS.shelfPinDepth, 12),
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
function partKey(p) {
  const hs = p.holes.map((h) => `${r2(h.x)},${r2(h.y)},${r2(h.dia)},${h.kind}`).join(";");
  const gs = p.grooves.map((g) => `${r2(g.x1)},${r2(g.y1)},${r2(g.x2)},${r2(g.y2)}`).join(";");
  const ol = p.outline.map(([x, y]) => `${r2(x)},${r2(y)}`).join(";");
  const cs = cutoutSignature(p);
  return [p.name, p.cabName, p.groupName ?? "", r2(p.w), r2(p.h), p.material, p.matId ?? "", p.thickness, p.shape, ol, bandStr(p.band), p.note, hs, gs, cs, p.drawerSlideLengthMm ?? "", p.drawerSlideAxis ?? "", p.drawerSlideGrooveOverhangMm ?? "", p.drawerSlideFrontEdge ?? ""].join("|");
}
var r2 = (n) => Math.round(n * 100) / 100;
var cutoutSignature = (p) => (p.cutouts ?? []).map((c) => `${c.shape},${r2(c.x)},${r2(c.y)},${r2(c.width ?? 0)},${r2(c.height ?? 0)},${r2(c.diameter ?? 0)},${c.label ?? ""}`).join(";");
function mergePieces(parts) {
  const map = /* @__PURE__ */ new Map();
  parts.forEach((p) => {
    const k = partKey(p);
    const ex = map.get(k);
    if (ex) ex.qty += p.qty;
    else map.set(k, { ...p });
  });
  return [...map.values()];
}
function rotate90(p, noteSuffix) {
  const w = p.w;
  const rot = ([x, y]) => [y, w - x];
  const rotateCutout = (cutout) => {
    if (cutout.shape === "circle") {
      const [x, y] = rot([cutout.x, cutout.y]);
      return { ...cutout, x, y };
    }
    const width = cutout.width ?? 0;
    const height = cutout.height ?? 0;
    const corners = [
      rot([cutout.x, cutout.y]),
      rot([cutout.x + width, cutout.y]),
      rot([cutout.x + width, cutout.y + height]),
      rot([cutout.x, cutout.y + height])
    ];
    const xs = corners.map(([x]) => x);
    const ys = corners.map(([, y]) => y);
    return {
      ...cutout,
      x: Math.min(...xs),
      y: Math.min(...ys),
      width: Math.max(...xs) - Math.min(...xs),
      height: Math.max(...ys) - Math.min(...ys)
    };
  };
  return {
    ...p,
    w: p.h,
    h: p.w,
    drawerSlideAxis: p.drawerSlideAxis ? p.drawerSlideAxis === "x" ? "y" : "x" : void 0,
    drawerSlideFrontEdge: p.drawerSlideFrontEdge ? { top: "right", right: "bottom", bottom: "left", left: "top" }[p.drawerSlideFrontEdge] : void 0,
    band: { top: p.band.left, right: p.band.top, bottom: p.band.right, left: p.band.bottom },
    holes: p.holes.map((h) => {
      const [x, y] = rot([h.x, h.y]);
      return { ...h, x, y };
    }),
    grooves: p.grooves.map((g) => {
      const [x1, y1] = rot([g.x1, g.y1]);
      const [x2, y2] = rot([g.x2, g.y2]);
      return { ...g, x1: Math.min(x1, x2), y1: Math.min(y1, y2), x2: Math.max(x1, x2), y2: Math.max(y1, y2) };
    }),
    cutouts: p.cutouts?.map(rotateCutout),
    outline: p.outline.length > 2 ? p.outline.map(rot) : p.outline,
    note: p.note ? `${p.note} \xB7 ${noteSuffix}` : noteSuffix
  };
}
function rotatePartOnce(p) {
  if (p.noRotate) return p;
  return rotate90(p, "rotated 90\xB0");
}
function rotatePartManual(p) {
  return rotate90(p, "manual 90\xB0");
}

// src/lib/zip.ts
var encoder = new TextEncoder();
function write16(view, offset, value) {
  view.setUint16(offset, value, true);
}
function write32(view, offset, value) {
  view.setUint32(offset, value >>> 0, true);
}
function crc32(bytes) {
  let crc = 4294967295;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = crc >>> 1 ^ (crc & 1 ? 3988292384 : 0);
  }
  return (crc ^ 4294967295) >>> 0;
}
function createZipArchive(entries) {
  if (!entries.length) throw new Error("Cannot create an empty CNC export archive.");
  if (entries.length > 65535) throw new Error("The CNC export archive contains too many files.");
  const localRecords = [];
  const centralRecords = [];
  let localOffset = 0;
  for (const entry of entries) {
    if (!entry.name || entry.name.includes("/") || entry.name.includes("\\") || entry.name.includes("..")) {
      throw new Error(`Invalid CNC archive filename: ${entry.name}`);
    }
    const name = encoder.encode(entry.name);
    const content = encoder.encode(entry.content);
    if (name.length > 65535 || content.length > 4294967295) throw new Error(`CNC archive entry is too large: ${entry.name}`);
    const crc = crc32(content);
    const local = new Uint8Array(30 + name.length + content.length);
    const localView = new DataView(local.buffer);
    write32(localView, 0, 67324752);
    write16(localView, 4, 20);
    write16(localView, 6, 2048);
    write16(localView, 8, 0);
    write32(localView, 14, crc);
    write32(localView, 18, content.length);
    write32(localView, 22, content.length);
    write16(localView, 26, name.length);
    local.set(name, 30);
    local.set(content, 30 + name.length);
    localRecords.push(local);
    const central = new Uint8Array(46 + name.length);
    const centralView = new DataView(central.buffer);
    write32(centralView, 0, 33639248);
    write16(centralView, 4, 20);
    write16(centralView, 6, 20);
    write16(centralView, 8, 2048);
    write16(centralView, 10, 0);
    write32(centralView, 16, crc);
    write32(centralView, 20, content.length);
    write32(centralView, 24, content.length);
    write16(centralView, 28, name.length);
    write32(centralView, 42, localOffset);
    central.set(name, 46);
    centralRecords.push(central);
    localOffset += local.length;
  }
  const centralSize = centralRecords.reduce((sum, record) => sum + record.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  write32(endView, 0, 101010256);
  write16(endView, 8, entries.length);
  write16(endView, 10, entries.length);
  write32(endView, 12, centralSize);
  write32(endView, 16, localOffset);
  const archive = new Uint8Array(localOffset + centralSize + end.length);
  let offset = 0;
  for (const record of localRecords) {
    archive.set(record, offset);
    offset += record.length;
  }
  for (const record of centralRecords) {
    archive.set(record, offset);
    offset += record.length;
  }
  archive.set(end, offset);
  return archive;
}

// tests/gcode.post.test.ts
var profile = {
  ...DEFAULT_SETTINGS.machineProfiles[0],
  customConfigured: false,
  controller: "grbl",
  toolLibraryId: void 0,
  operationToolingId: void 0,
  activeCutToolNumber: 1,
  activeDrillToolNumber: 2,
  spindleSpeed: 12e3,
  spindleSpeedConfigured: true,
  rapidRate: 3e3,
  tools: DEFAULT_SETTINGS.machineProfiles[0].tools.map((tool) => tool.toolNumber === 1 ? { ...tool, enabled: true, diameter: 4, maxStepDown: 3, spindleSpeed: 12e3, feedRate: 900, plungeRate: 250 } : tool.toolNumber === 2 ? { ...tool, name: "Test drill", kind: "drill", enabled: true, diameter: 4.9, maxStepDown: 3, spindleSpeed: 12e3, feedRate: 500, plungeRate: 150 } : tool)
};
var part = {
  cabId: "gcode-test",
  cabName: "Post test",
  name: "Panel",
  w: 100,
  h: 50,
  qty: 1,
  material: "plywood",
  thickness: 9,
  band: {},
  holes: [{ x: 50, y: 25, dia: 4.9, depth: 6, kind: "shelf" }],
  grooves: [{ x1: 20, y1: 35, x2: 80, y2: 35, width: 8, kind: "slot" }],
  cutouts: [],
  shape: "rect",
  outline: [],
  grain: false,
  note: ""
};
var setup = {
  stockWidth: 150,
  stockHeight: 100,
  stockThickness: 9,
  safeZ: 10,
  origin: "bottom-left",
  clamps: [{ id: "center-hold-down", x: 40, y: 10, width: 10, height: 10 }]
};
var windingArea = (points) => points.reduce((sum, [x, y], index) => {
  const [nextX, nextY] = points[(index + 1) % points.length];
  return sum + x * nextY - nextX * y;
}, 0) / 2;
var windingFixture = [[0, 0], [10, 0], [10, 8], [0, 8]];
for (const origin of ["bottom-left", "bottom-right", "top-left", "top-right"]) {
  const mirrored = origin.includes("right") !== origin.includes("top");
  const profilePath = { id: "profile", kind: "profile", points: windingFixture, closed: true, toolNumber: 1, toolDiameter: 4 };
  const innerPath = { ...profilePath, id: "cutout", kind: "cutout" };
  const profilePoints = conventionalCutPoints(profilePath, windingFixture, origin);
  const innerPoints = conventionalCutPoints(innerPath, windingFixture, origin);
  assert.equal(profilePoints[0], windingFixture[0], `${origin} conventional profile direction preserves its selected start point`);
  assert.equal(Math.sign(windingArea(profilePoints)) * (mirrored ? -1 : 1), 1, `${origin} external profile runs counter-clockwise in machine coordinates`);
  assert.equal(Math.sign(windingArea(innerPoints)) * (mirrored ? -1 : 1), -1, `${origin} internal contour runs clockwise in machine coordinates`);
}
var options = { grooveDepth: 6, holdDownMode: "tabs", tabCount: 4, tabWidth: 10, tabThickness: 2 };
var bridgeFreeGrbl = generateCncProgram(part, profile, setup, { grooveDepth: 6, tabCount: 4, tabWidth: 10, tabThickness: 2 });
assert.deepEqual(bridgeFreeGrbl.issues, [], "default bridge-free setup validates cleanly");
assert.ok(!bridgeFreeGrbl.program.includes("Z-7"), "default holdDownMode='none' leaves no bridges/tabs on the final contour pass");
var grbl = generateCncProgram(part, profile, setup, options);
assert.deepEqual(grbl.issues, [], "valid setup produces a machine program");
assert.deepEqual(
  generateToolpaths(part, profile).find((path) => path.kind === "profile")?.points,
  [[-2, -2], [102, -2], [102, 52], [-2, 52]],
  "outside profile centerline is offset outward by half the configured 4 mm cutter diameter"
);
assert.ok(grbl.program.startsWith("(CNC-PRO GRBL program)"), "GRBL post is selected from the active profile");
assert.ok(grbl.program.includes("G21\nG90\nG17\nG94\nG54"), "program explicitly sets metric absolute XY-plane feed-per-minute mode and work offset");
assert.ok(!grbl.program.includes("\nG61\n"), "G61 exact-stop mode defaults to off to match Syntec E60 G54 reference format");
assert.ok(grbl.program.includes("M0 (Install T1"), "GRBL uses a manual tool-change pause");
assert.ok(grbl.program.includes("M0 (Install T2"), "drilling uses the configured drill tool slot");
assert.ok(grbl.program.includes("S12000 M3"), "program uses the configured spindle speed");
assert.ok(grbl.program.includes("Z-9"), "outer profile cuts to full part thickness");
assert.ok(grbl.program.includes("Z-7"), "final contour pass raises Z across holding tabs");
assert.ok(grbl.program.includes("(groove: groove-0-pass-1)"), "groove lanes are included in the program");
assert.ok(grbl.program.includes("(hole: hole-0)"), "drilling operation is included in the program");
assert.ok(grbl.program.endsWith("M5\nG0 Z10\nM30\n%"), "program stops spindle, retracts and ends");
var cncSheet = {
  index: 0,
  key: "plywood@9@def",
  material: "plywood",
  matId: null,
  thickness: 9,
  sheetW: 320,
  sheetH: 160,
  placed: [
    { part, x: 0, y: 0, w: part.w, h: part.h, rotated: false },
    { part: { ...part, name: "Panel 2", holes: [], grooves: [] }, x: 150, y: 0, w: part.w, h: part.h, rotated: false },
    { part, x: 250, y: 35, w: part.h, h: part.w, rotated: true }
  ],
  offcuts: [],
  util: 0.2,
  usedArea: 1e4,
  strategy: "test"
};
var sheetSetup = {
  stockWidth: cncSheet.sheetW,
  stockHeight: cncSheet.sheetH,
  stockThickness: cncSheet.thickness,
  safeZ: 10,
  origin: "bottom-left",
  clamps: [{ id: "sheet-clamp", x: 200, y: 100, width: 20, height: 20 }]
};
var sheetToolpaths = generateCncSheetToolpaths(cncSheet, profile, 10, options.grooveDepth);
assert.deepEqual(sheetToolpaths.find((path) => path.id === "part-3-hole-0")?.center, [285, 95], "rotated board holes are transformed into their nested sheet coordinates");
assert.deepEqual(sheetToolpaths.find((path) => path.id === "part-1-hole-0")?.center, [60, 35], "unrotated board holes keep their nested sheet location including margin");
assert.deepEqual(
  sheetToolpaths.filter((path) => path.kind === "profile").map((path) => path.id),
  ["part-3-part-profile", "part-2-part-profile", "part-1-part-profile"],
  "sheet toolpaths use the origin-relative part order"
);
var reorderedToolpaths = generateCncSheetToolpaths(cncSheet, profile, 10, options.grooveDepth, [2, 0, 1]);
assert.deepEqual(reorderedToolpaths[0].id, "part-3-hole-0", "custom part order begins with the requested board's drilling operations");
var globalOperationOrder = reorderedToolpaths.map((path) => ({ hole: 0, groove: 1, cutout: 2, profile: 3 })[path.kind]);
assert.deepEqual(globalOperationOrder, [...globalOperationOrder].sort((a, b) => a - b), "all sheet holes run before slots, cutouts, and outside profiles");
assert.ok(reorderedToolpaths.findIndex((path) => path.id === "part-3-part-profile") > reorderedToolpaths.findIndex((path) => path.id === "part-3-hole-0"), "nested board holes are drilled before releasing the board profile");
assert.deepEqual(reorderedToolpaths.find((path) => path.id === "part-3-hole-0")?.center, [285, 95], "changing machining order does not move a rotated board's nested hole");
assert.deepEqual(reorderedToolpaths.find((path) => path.id === "part-1-hole-0")?.center, [60, 35], "changing machining order does not move an unrotated board's nested hole");
var baselineStart = generateCncSheetToolpaths(cncSheet, profile, 10, options.grooveDepth, [], { 0: 0 }).find((path) => path.id === "part-1-part-profile")?.points;
var selectedStart = generateCncSheetToolpaths(cncSheet, profile, 10, options.grooveDepth, [], { 0: 2 }).find((path) => path.id === "part-1-part-profile")?.points;
assert.ok(baselineStart?.length && selectedStart?.length, "sheet profiles expose selectable start nodes");
assert.deepEqual(cncProfileStartNodePoints([[0, 0], [4, 0], [4, 2], [0, 2]]), [
  [0, 0],
  [2, 0],
  [4, 0],
  [4, 1],
  [4, 2],
  [2, 2],
  [0, 2],
  [0, 1]
], "closed profiles expose both vertex and edge-midpoint nodes");
assert.deepEqual(
  cncRestoreProfileStartNodePoints([[2, 0], [4, 0], [4, 1], [4, 2], [2, 2], [0, 2], [0, 1], [0, 0]], 1),
  [[0, 0], [2, 0], [4, 0], [4, 1], [4, 2], [2, 2], [0, 2], [0, 1]],
  "selected starts preserve canonical clickable point indices after the path rotates"
);
assert.equal(baselineStart?.length, 8, "rectangular sheet profiles include four vertex nodes and four midpoint nodes");
assert.deepEqual(selectedStart?.[0], baselineStart?.[2], "selecting a different start node changes the first profile cut point");
assert.deepEqual(selectedStart?.slice(1), [...baselineStart.slice(3), ...baselineStart.slice(0, 2)], "the profile path continues around the closed contour from the selected start node");
var midpointStart = generateCncSheetToolpaths(cncSheet, profile, 10, options.grooveDepth, [], { 0: 1 }).find((path) => path.id === "part-1-part-profile")?.points;
assert.deepEqual(midpointStart?.[0], baselineStart?.[1], "the selected profile start can be at an edge midpoint");
assert.deepEqual(cncSheetPartOrder(cncSheet), [2, 1, 0], "default order cuts farthest from the sheet origin first and ends with the nearest part");
assert.deepEqual(cncSheetDefaultStartNodes(cncSheet, profile, 10, [2, 1, 0]), {
  0: 7,
  1: 7,
  2: 1
}, "default starts use the midpoint of each part's edge nearest the sheet short side, including rotated parts");
var finalPartProfile = generateCncSheetToolpaths(cncSheet, profile, 10, options.grooveDepth, [2, 1, 0], { 0: 0 }).find((path) => path.id === "part-1-part-profile");
assert.deepEqual(finalPartProfile?.points?.[0], baselineStart?.[0], "the last-cut part honors the user's selected start node");
var numberedSheet = {
  ...cncSheet,
  placed: [
    { ...cncSheet.placed[0], part: { ...part, partNumber: 20 } },
    { ...cncSheet.placed[1], part: { ...part, partNumber: 1 } },
    { ...cncSheet.placed[2], part: { ...part, partNumber: 10 } }
  ]
};
assert.deepEqual(cncSheetPartOrder(numberedSheet), [1, 2, 0], "printed piece numbers take precedence over spatial cut order");
var clampOrderSheet = {
  ...cncSheet,
  placed: [
    { ...cncSheet.placed[0], x: 250, y: 450 },
    { ...cncSheet.placed[1], x: 35, y: 300 },
    { ...cncSheet.placed[2], x: 300, y: 25 }
  ]
};
var clampAwareOrder = cncSheetPartOrder(clampOrderSheet, [[12.5, 310], [12.5, 480]], 10);
assert.deepEqual(clampAwareOrder, [0, 1, 2], "parts are ordered by distance from X0/Y0 regardless of clamp-hole proximity");
var referenceSequenceSheet = {
  ...cncSheet,
  index: 2,
  sheetH: 800,
  placed: [
    { ...cncSheet.placed[0], x: 500, y: 600, w: 80, h: 100 },
    { ...cncSheet.placed[0], x: 400, y: 600, w: 80, h: 100 },
    { ...cncSheet.placed[0], x: 300, y: 600, w: 80, h: 100 },
    { ...cncSheet.placed[0], x: 600, y: 600, w: 80, h: 100 },
    { ...cncSheet.placed[0], x: 200, y: 600, w: 80, h: 100 },
    { ...cncSheet.placed[0], x: 700, y: 600, w: 80, h: 100 },
    { ...cncSheet.placed[0], x: 700, y: 200, w: 80, h: 100 },
    { ...cncSheet.placed[0], x: 200, y: 200, w: 80, h: 100 }
  ]
};
assert.deepEqual(
  cncSheetPartOrder(referenceSequenceSheet, [[205, 205]], 10),
  [5, 3, 0, 6, 1, 2, 4, 7],
  "sheet order progresses from the farthest part to the part nearest X0/Y0"
);
var referenceSequenceSheet1 = { ...referenceSequenceSheet, index: 0, placed: referenceSequenceSheet.placed.slice(0, 5) };
var referenceSequenceSheet2 = { ...referenceSequenceSheet, index: 1, placed: referenceSequenceSheet.placed.slice(0, 4) };
assert.deepEqual(cncSheetPartOrder(referenceSequenceSheet1, [[510, 610]], 10), [3, 0, 1, 2, 4], "all sheets end with the part nearest X0/Y0");
assert.deepEqual(cncSheetPartOrder(referenceSequenceSheet2, [[510, 610]], 10), [3, 0, 1, 2], "all sheets use the same origin-relative order");
assert.equal(
  cncSheetPartOrder({ ...referenceSequenceSheet1, placed: referenceSequenceSheet1.placed.slice(0, 3) }, [[510, 610]], 10).at(-1),
  2,
  "the last-numbered part is nearest to X0/Y0"
);
var sameOrderParts = {
  ...cncSheet,
  placed: [
    { ...cncSheet.placed[0], x: 300, y: 400, w: 100, h: 100 },
    { ...cncSheet.placed[1], x: 400, y: 300, w: 50, h: 50 }
  ]
};
assert.deepEqual(cncSheetPartOrder(sameOrderParts), [1, 0], "smaller parts are cut first when origin distance ties");
var originTestSettings = { ...DEFAULT_SETTINGS, spareKickFillEnabled: false };
var nestedClampSheet = nestParts([part], originTestSettings)[0].sheets[0];
var nestedPart = nestedClampSheet.placed[0];
var nestedLeft = originTestSettings.sheetMargin + nestedPart.x;
var nestedBottom = originTestSettings.sheetMargin + nestedPart.y;
assert.ok(nestedLeft >= NEST_ORIGIN_EDGE_CLEARANCE, "Nesting offsets Left to 10mm when the sheet has room");
assert.ok(nestedBottom >= NEST_ORIGIN_EDGE_CLEARANCE, "Nesting offsets Bottom to 10mm when the sheet has room");
assert.ok(nestedClampSheet.sheetW - originTestSettings.sheetMargin - nestedPart.x - nestedPart.w >= NEST_OTHER_EDGE_CLEARANCE, "the opposite X edge keeps at least 4mm clearance");
assert.ok(nestedClampSheet.sheetH - originTestSettings.sheetMargin - nestedPart.y - nestedPart.h >= NEST_OTHER_EDGE_CLEARANCE, "the opposite Y edge keeps at least 4mm clearance");
var expectedOriginOffset = Number((NEST_OTHER_EDGE_CLEARANCE + NEST_SHIFT_HEADROOM_MM).toFixed(2));
assert.equal(nestedLeft, expectedOriginOffset, "Nesting starts at minEdge + 10mm headroom on Left instead of centering the part");
assert.equal(nestedBottom, expectedOriginOffset, "Nesting starts at minEdge + 10mm headroom on Bottom instead of centering the part");
var clampLocations = cncSheetClampHoleLocations(
  nestedClampSheet,
  DEFAULT_SETTINGS.sheetMargin,
  ATC_CLAMP_HOLE_DIAMETER,
  Math.max(5, DEFAULT_SETTINGS.partClearance),
  "bottom-left",
  "X"
);
assert.ok(clampLocations.length >= 3, "at least three clamping holes are placed along the selected X0 edge");
assert.ok(clampLocations.every(([x, y]) => x >= 15 && x <= nestedClampSheet.sheetW - 15 && y >= 15 && y <= nestedClampSheet.sheetH - 15), "\xD810 clamp holes keep the tool-edge clearance from sheet boundaries");
assert.ok(clampLocations.every(([x]) => x === 15), "clamping holes use only the selected X0 edge");
assert.ok(clampLocations.every(([x, y]) => nestedClampSheet.placed.every((placed) => {
  const left = placed.x + DEFAULT_SETTINGS.sheetMargin;
  const bottom = placed.y + DEFAULT_SETTINGS.sheetMargin;
  const dx = Math.max(left - x, 0, x - left - placed.w);
  const dy = Math.max(bottom - y, 0, y - bottom - placed.h);
  return Math.hypot(dx, dy) >= ATC_CLAMP_HOLE_DIAMETER / 2 + DEFAULT_SETTINGS.partClearance;
})), "\xD810 clamp holes stay outside every cabinet piece with the configured part clearance");
var yEdgeClampLocations = cncSheetClampHoleLocations(nestedClampSheet, DEFAULT_SETTINGS.sheetMargin, ATC_CLAMP_HOLE_DIAMETER, Math.max(5, DEFAULT_SETTINGS.partClearance), "bottom-left", "Y");
assert.ok(yEdgeClampLocations.every(([, y]) => y === 15), "Y-axis nesting puts all \xD810 clamp holes on the single Y0 edge");
var noClampSpace = {
  ...nestedClampSheet,
  sheetW: 120,
  sheetH: 80,
  placed: [{ part: { ...part, w: 120, h: 80 }, x: 0, y: 0, w: 120, h: 80, rotated: false }]
};
assert.equal(cncSheetClampHoleLocations(noClampSpace, 0).length, 0, "no clamp holes are proposed if the sheet has no origin-side clearance");
var screwHoles = [
  ...clampLocations.map(([x, y]) => ({ x, y, diameter: ATC_CLAMP_HOLE_DIAMETER, depth: ATC_CLAMP_HOLE_DEFAULT_DEPTH, toolNumber: 10 }))
];
var screwHolePaths = generateCncSheetToolpaths(
  nestedClampSheet,
  profile,
  DEFAULT_SETTINGS.sheetMargin,
  options.grooveDepth,
  [],
  {},
  screwHoles
);
assert.deepEqual(screwHolePaths.slice(0, 4).map((path) => path.id), [
  "sheet-screw-hole-1",
  "sheet-screw-hole-2",
  "sheet-screw-hole-3",
  "sheet-screw-hole-4"
], "sheet screw holes are emitted before board operations");
assert.deepEqual(screwHolePaths[0].center, clampLocations[0], "clamping-hole preview uses the generated edge-space coordinate");
var verifiedScrewProfile = {
  ...profile,
  activeDrillToolNumber: 10,
  tools: profile.tools.map((tool) => tool.toolNumber === 10 ? { ...tool, enabled: true, kind: "drill", diameter: ATC_CLAMP_HOLE_DIAMETER, maxStepDown: 3, feedRate: 500, plungeRate: 150 } : tool)
};
var screwSheet = {
  ...cncSheet,
  placed: [{ part: { ...part, holes: [], grooves: [] }, x: 25, y: 25, w: part.w, h: part.h, rotated: false }]
};
var localScrewHoles = cncSheetClampHoleLocations(screwSheet, 20, ATC_CLAMP_HOLE_DIAMETER, 5, "bottom-left").map(([x, y]) => ({ x, y, diameter: ATC_CLAMP_HOLE_DIAMETER, depth: ATC_CLAMP_HOLE_DEFAULT_DEPTH, toolNumber: 10 }));
var screwProgram = generateCncSheetProgram(
  screwSheet,
  verifiedScrewProfile,
  { ...sheetSetup, clamps: [] },
  {
    ...options,
    sheetMargin: 20,
    screwHoles: localScrewHoles,
    requireClampHoles: true,
    screwHolePartClearance: 5
  }
);
assert.deepEqual(screwProgram.issues, [], "verified \xD810mm clamp drilling does not require clamp zones");
assert.equal((screwProgram.program.match(/\(hole: sheet-screw-hole-/g) ?? []).length, localScrewHoles.length, "Syntec/GRBL sheet program includes every available clamp hole");
assert.ok(screwProgram.program.includes("M0 (Install T10") && screwProgram.program.includes("Z-6"), "\xD810 clamp holes use the explicitly configured drill and shallow 6mm depth");
var deeperClampProgram = generateCncSheetProgram(screwSheet, verifiedScrewProfile, { ...sheetSetup, clamps: [] }, {
  ...options,
  sheetMargin: 20,
  screwHoles: localScrewHoles.map((hole) => ({ ...hole, depth: 7 }))
});
assert.deepEqual(deeperClampProgram.issues, [], "a user-configured shallow depth is allowed when it stays within stock thickness");
assert.ok(generateCncSheetProgram(screwSheet, verifiedScrewProfile, { ...sheetSetup, clamps: [] }, {
  ...options,
  sheetMargin: 20,
  screwHoles: localScrewHoles.slice(0, 2),
  requireClampHoles: true
}).issues.some((issue) => issue.includes("At least 3 clamp holes")), "clamp export requires at least three holes when clamping is enabled");
assert.ok(generateCncSheetProgram({ ...screwSheet, thickness: 6 }, verifiedScrewProfile, { ...sheetSetup, stockThickness: 6, clamps: [] }, {
  ...options,
  sheetMargin: 20,
  screwHoles: localScrewHoles
}).issues.some((issue) => issue.includes("must not pass through")), "\xD810 clamp drilling is prevented from breaking through a 6mm sheet");
var unverifiedScrewProfile = {
  ...profile,
  tools: profile.tools.map((tool) => tool.toolNumber === 10 ? { ...tool, enabled: false } : tool)
};
assert.ok(generateCncSheetProgram(
  screwSheet,
  unverifiedScrewProfile,
  { ...sheetSetup, clamps: [] },
  { ...options, sheetMargin: 20, screwHoles: localScrewHoles }
).issues.some((issue) => issue.includes("requires an enabled T10 drill")), "clamp-hole output blocks unless the selected matching drill is enabled");
assert.equal(canMoveCncPart(cncSheet, 0, 15, 15, 10, 4), true, "part rearrangement accepts a clear in-bounds placement respecting the origin-side margin");
assert.equal(canMoveCncPart(cncSheet, 0, 0, 0, 10, 4), true, "rearrangement accepts placing right up to the configured margin without forcing a 25mm reserve");
assert.equal(canMoveCncPart(cncSheet, 0, -1, 15, 10, 4), false, "rearrangement rejects positions below the sheet margin");
assert.equal(canMoveCncPart(cncSheet, 0, 155, 10, 10, 4), false, "part rearrangement rejects overlaps with other boards");
assert.equal(canMoveCncPart(cncSheet, 0, 211, 10, 10, 4), false, "part rearrangement rejects positions beyond the sheet margin");
var cutoutSheet = {
  ...cncSheet,
  placed: [{
    ...cncSheet.placed[0],
    part: { ...part, cutouts: [{ id: "window", shape: "rect", x: 30, y: 20, width: 20, height: 10 }] }
  }]
};
var cutoutOrder = generateCncSheetToolpaths(cutoutSheet, profile, 10, options.grooveDepth).map((path) => path.kind);
assert.deepEqual(cutoutOrder, ["hole", "groove", "groove", "groove", "cutout", "profile"], "internal cutouts follow holes and all area-clearance groove rings but remain before the outer part profile");
var sheetProgram = generateCncSheetProgram(cncSheet, profile, sheetSetup, { ...options, sheetMargin: 10 });
assert.deepEqual(sheetProgram.issues, [], "valid setup generates G-code for the complete nested sheet");
assert.ok(["part-1-part-profile", "part-2-part-profile", "part-3-part-profile"].every((id) => sheetProgram.program.includes(id)), "sheet G-code includes profile toolpaths for every placed board");
assert.ok(sheetToolpaths.filter((path) => path.kind === "profile").every(
  (path) => path.points?.length && sheetProgram.program.includes(`G0 X${path.points[0][0]} Y${path.points[0][1]}`)
), "sheet G-code begins each normal and rotated profile at its selected bottom-edge start point");
assert.equal((sheetProgram.program.match(/\(profile: part-/g) ?? []).length, 3, "sheet G-code cuts only the placed board profiles, not an outer sheet profile");
var reorderedProgram = generateCncSheetProgram(cncSheet, profile, sheetSetup, { ...options, sheetMargin: 10, partOrder: [2, 0, 1] });
assert.deepEqual(reorderedProgram.issues, [], "custom part order retains the same sheet export validations");
assert.ok(reorderedProgram.program.indexOf("(profile: part-3-part-profile)") < reorderedProgram.program.indexOf("(profile: part-1-part-profile)"), "sheet G-code follows the operator-selected board order");
assert.ok(reorderedProgram.program.includes("part-3-hole-0") && reorderedProgram.program.includes("G0 X285 Y95"), "selected board order still emits the hole at the rotated board's original nest coordinate");
assert.ok(reorderedProgram.program.indexOf("(hole: part-3-hole-0)") < reorderedProgram.program.indexOf("(profile: part-3-part-profile)"), "nested hole drilling precedes the board's outside profile cut");
assert.ok(
  reorderedProgram.program.indexOf("(hole: part-") < reorderedProgram.program.indexOf("(groove: part-") && reorderedProgram.program.indexOf("(groove: part-") < reorderedProgram.program.indexOf("(profile: part-"),
  "sheet G-code completes every hole before any slot, and all slots before outside profiles"
);
var artcamSheet = generateCncSheetProgram(
  cncSheet,
  { ...profile, controller: "artcam-atc" },
  { ...sheetSetup, safeZ: 20 },
  { ...options, sheetMargin: 10, partOrder: [2, 0, 1], toolNumber: 1 }
);
assert.deepEqual(artcamSheet.issues, [], "ArtCAM-reference sheet export validates a single selected tool");
var rotatedStart = sheetToolpaths.find((path) => path.id === "part-3-part-profile")?.points?.[0];
assert.ok(
  rotatedStart && artcamSheet.program.includes("(profile: part-3-part-profile)") && artcamSheet.program.includes(`G0 X${rotatedStart[0].toFixed(4)} Y${rotatedStart[1].toFixed(4)}`),
  "single-tool sheet output preserves the selected start point on the rotated part"
);
assert.ok(!artcamSheet.program.includes("(hole: part-") && !artcamSheet.program.includes("T2"), "single-tool sheet output excludes operations assigned to other tools");
assert.ok(generateCncSheetProgram(cncSheet, { ...profile, controller: "artcam-atc" }, { ...sheetSetup, safeZ: 5 }, { ...options, sheetMargin: 10, toolNumber: 1 }).issues.some((issue) => issue.includes("safe Z must be above")), "ArtCAM-reference sheet export blocks an unsafe clearance height");
assert.ok(generateCncSheetProgram(cncSheet, { ...profile, controller: "artcam-atc" }, { ...sheetSetup, safeZ: 20, stockThickness: 10 }, { ...options, sheetMargin: 10, toolNumber: 1 }).issues.some((issue) => issue.includes("stock thickness must match")), "ArtCAM-reference sheet export blocks inconsistent bottom-Z stock thickness");
var syntecSheet = generateCncSheetProgram(
  cncSheet,
  { ...profile, controller: "syntec-atc" },
  { ...sheetSetup, safeZ: 50 },
  { ...options, sheetMargin: 10 }
);
assert.deepEqual(syntecSheet.issues, [], "Syntec sheet output accepts a safe clearance above its bottom-referenced stock");
assert.ok(syntecSheet.program.includes("Z0.0000") && !syntecSheet.program.includes("Z-9"), "Syntec sheet output uses four-decimal positive bottom-referenced Z");
assert.ok(generateCncSheetProgram(
  cncSheet,
  { ...profile, controller: "syntec-atc" },
  { ...sheetSetup, safeZ: 5 },
  { ...options, sheetMargin: 10 }
).issues.some((issue) => issue.includes("safe Z must be above")), "Syntec sheet export blocks a clearance below the stock top");
assert.ok(generateCncSheetProgram(
  cncSheet,
  { ...profile, controller: "syntec-atc" },
  { ...sheetSetup, safeZ: 50, stockThickness: 10 },
  { ...options, sheetMargin: 10 }
).issues.some((issue) => issue.includes("stock thickness must match")), "Syntec sheet export blocks inconsistent bottom-Z stock thickness");
assert.deepEqual(generateCncSheetProgram(cncSheet, profile, { ...sheetSetup, clamps: [] }, { ...options, sheetMargin: 10 }).issues, [], "vacuum sheet G-code does not require modeled clamp zones");
assert.ok(generateCncSheetProgram(cncSheet, profile, sheetSetup, { ...options, sheetMargin: 10 }, 1).issues.some((issue) => issue.includes("remain unplaced")), "sheet G-code is blocked when nesting leaves parts unplaced");
var zip = createZipArchive([{ name: "sheet-1.nc", content: sheetProgram.program }, { name: "sheet-2.nc", content: reorderedProgram.program }]);
assert.equal(new DataView(zip.buffer, zip.byteOffset, zip.byteLength).getUint32(0, true), 67324752, "all-sheet export produces a valid ZIP local-file header");
assert.equal(new DataView(zip.buffer, zip.byteOffset + zip.length - 22, 22).getUint32(0, true), 101010256, "all-sheet ZIP contains a valid end-of-directory record");
assert.ok(new TextDecoder().decode(zip).includes("sheet-1.nc") && new TextDecoder().decode(zip).includes("sheet-2.nc"), "all-sheet ZIP includes a separate CNC file for each sheet");
assert.throws(() => createZipArchive([{ name: "../unsafe.nc", content: "G90" }]), /Invalid CNC archive filename/, "ZIP exporter rejects path traversal filenames");
var bottomRight = generateCncProgram(part, { ...profile, controller: "linuxcnc" }, { ...setup, origin: "bottom-right" }, options);
assert.deepEqual(bottomRight.issues, [], "LinuxCNC output accepts a valid origin/setup");
assert.ok(bottomRight.program.startsWith("(CNC-PRO LinuxCNC program)"), "LinuxCNC post is selected");
assert.ok(bottomRight.program.includes("T1 M6"), "LinuxCNC uses its tool-change syntax");
assert.ok(bottomRight.program.includes("G0 X127 Y23"), "bottom-right work origin transforms the toolpath into stock coordinates");
var mach3 = generateCncProgram(part, { ...profile, controller: "mach3" }, setup, options);
assert.ok(mach3.program.startsWith("(CNC-PRO Mach3 program)"), "Mach3 post is selected");
assert.ok(mach3.program.includes("T2 M6"), "Mach3 uses its tool-change syntax");
assert.deepEqual(ATC_TOOL_LIBRARY.map(({ toolNumber, name, diameter, toolShape }) => [toolNumber, name, diameter, toolShape]), [
  [3, "T3 End Mill 12.7 mm", 12.7, "end-mill"],
  [4, "T4 End Mill 4mm", 4, "end-mill"],
  [5, "T5 End Mill 5 mm", 5, "end-mill"],
  [6, "T6 Ball Nose 6 mm", 6, "ball-nose"],
  [9, "T9 Roundover 9.525mm", 9.525, "roundover"],
  [10, "T10 End Mill 19.05 mm", 19.05, "end-mill"],
  [11, "T11 V-Bit 32 mm 90 degree", 32, "v-bit"],
  [12, "T12 HAND 38", 38, "hand"]
], "the ATC tool preset matches the assigned tools and shapes in the supplied TDB");
assert.deepEqual(
  ATC_TOOL_LIBRARY.map((tool) => [
    tool.toolNumber,
    tool.sourceStepOverMm,
    tool.sourceSpindleSpeedRpm,
    tool.sourceFeedRateMmPerSec,
    tool.sourcePlungeRateMmPerSec
  ]),
  [
    [3, 3.175, 15e3, 150, 150],
    [4, 1.6, 15e3, 150, 150],
    [5, 2, 15e3, 150, 150],
    [6, 0.72, 15e3, 200, 150],
    [9, 0.667, 15e3, 150, 150],
    [10, 6.668, 15e3, 200, 150],
    [11, 7.5, 15e3, 150, 150],
    [12, 13.3, 15e3, 150, 150]
  ],
  "all twelve tool slots load stepover, spindle, feed and plunge values (6mm feed 12000, all plunge 9000)"
);
assert.ok(ATC_TOOL_LIBRARY.every((tool) => tool.sourceDescription || tool.toolNumber === 12), "TDB descriptions are retained where present");
assert.equal(ATC_TDB_GROUP_NOTES, "No notes", "the ATC group's note field is imported");
var unconfiguredAtcProfile = createSyntecAtcProfile("syntec-default");
assert.equal(unconfiguredAtcProfile.tools[3].maxStepDown, 0, "the TDB does not provide a maximum step-down");
assert.equal(unconfiguredAtcProfile.tools[3].feedRate, 9e3, "TDB feed in mm/sec is converted to internal mm/min");
var syntecProfile = {
  ...unconfiguredAtcProfile,
  tools: unconfiguredAtcProfile.tools.map((tool) => tool.enabled ? { ...tool, maxStepDown: 3 } : tool)
};
var numberedSyntecSheet = {
  ...numberedSheet,
  thickness: 16.5,
  placed: numberedSheet.placed.map((placed) => ({
    ...placed,
    part: { ...placed.part, thickness: 16.5 }
  }))
};
var numberedSyntecProgram = generateCncSheetProgram(
  numberedSyntecSheet,
  { ...syntecProfile, rapidRate: 3e3 },
  { ...sheetSetup, stockThickness: 16.5, safeZ: 50 },
  { ...options, sheetMargin: 10, partOrder: cncSheetPartOrder(numberedSyntecSheet), optimizeRapids: true }
);
assert.deepEqual(numberedSyntecProgram.issues, [], "numbered Syntec sheet exports validate before sequencing");
var numberedProfileSequence = numberedSyntecProgram.program.split("\n").flatMap((line, index, lines) => {
  if (!line.startsWith("(profile: part-")) return [];
  const pieceNumber = lines[index + 1]?.match(/^\(PIECE NUMBER: (\d+)\)$/)?.[1];
  return pieceNumber ? [Number(pieceNumber)] : [];
});
assert.deepEqual(numberedProfileSequence, [1, 10, 20], "Syntec preserves printed piece-number order even when rapid optimization is requested");
assert.deepEqual(
  [syntecProfile.tools[3].maxStepDown, syntecProfile.tools[3].stepOverPercent, syntecProfile.tools[3].feedRate, syntecProfile.tools[3].plungeRate],
  [3, 40, 9e3, 9e3],
  "T4 retains its TDB stepover and updated 9000/9000 mm/min process values; step-down is set separately"
);
assert.deepEqual(
  [syntecProfile.tools[4].maxStepDown, syntecProfile.tools[4].stepOverPercent, syntecProfile.tools[4].feedRate, syntecProfile.tools[4].plungeRate],
  [3, 40, 9e3, 9e3],
  "T5 process values are retained without assigning it a \xD810mm clamp-hole size"
);
assert.deepEqual([syntecProfile.spindleSpeed, syntecProfile.spindleSpeedConfigured], [15e3, true], "the reference spindle speed is loaded into the Syntec preset");
assert.equal(syntecProfile.rapidRate, 0, "the source file does not invent a rapid rate");
assert.equal(syntecProfile.operationToolingId, ATC_OPERATION_TOOLING_RULES_ID, "the imported ATC preset enables the Syntec operation-tooling map");
assert.equal(syntecProfile.tools[2].enabled, false, "T3 at 12.7mm is not enabled for 5.7mm grooves");
assert.equal(syntecProfile.tools[3].enabled, true, "T4 is enabled for its explicit area-clear operations");
assert.equal(syntecProfile.tools[4].enabled && syntecProfile.tools[4].kind, "router", "the T5 end mill remains a router and cannot be mistaken for an \xD810 clamp drill");
assert.equal(syntecProfile.activeDrillToolNumber, 0, "the default profile does not invent a clamp drill assignment");
assert.equal(syntecProfile.tools[3].spindleSpeed, 15e3, "T4 spindle RPM is loaded from the tool database");
assert.ok(Math.abs(syntecProfile.tools[8].stepOverPercent - 0.667 / 9.525 * 100) < 1e-8, "T9 stepover percent is derived from the exact TDB lane spacing");
var drawerSide = {
  ...part,
  name: "Drawer side R1 #1",
  w: 293,
  h: 300,
  drawerSlideLengthMm: 300,
  drawerSlideAxis: "x",
  holes: [{ x: 20, y: 30, dia: 5, depth: 6, kind: "slide" }],
  grooves: [{ x1: 10, y1: 12, x2: 283, y2: 17.7, width: 5.7 }]
};
var drawerSideSheet = {
  ...cncSheet,
  sheetW: 800,
  sheetH: 500,
  placed: [{ part: drawerSide, x: 0, y: 0, w: drawerSide.w, h: drawerSide.h, rotated: false }]
};
var drawerPartGrooves = generateToolpaths(drawerSide, syntecProfile).filter((path) => path.kind === "groove");
assert.equal(drawerPartGrooves.length, 2, "the 4mm T4 cutter clears the 5.7mm drawer groove with an inside-out ArtCAM area-clearance pocket");
assert.equal(drawerPartGrooves[drawerPartGrooves.length - 1]?.closed, true, "outer drawer groove pass closes cleanly on the pocket boundary");
assert.ok(
  drawerPartGrooves.every((path) => path.toolNumber === 4 && (path.points?.[0][0] ?? 0) > drawerSide.grooves[0].x1),
  "part-level paths use T4 without extending the modeled groove beyond the part"
);
var drawerSheetPaths = generateCncSheetToolpaths(drawerSideSheet, syntecProfile, 10, options.grooveDepth);
var drawerSheetGrooves = drawerSheetPaths.filter((path) => path.id.startsWith("part-1-groove-0-pass-"));
var drawerSheetGroove = drawerSheetGrooves[drawerSheetGrooves.length - 1];
var dXs = drawerSheetGroove.points.map((p) => p[0]);
var dYs = drawerSheetGroove.points.map((p) => p[1]);
assert.equal(drawerSheetGroove.closed, true, "drawer sheet outer area-clearance pass is a closed rectangular pocket ring");
assert.deepEqual(
  [Math.min(...dXs), Math.max(...dXs)],
  [9, 304],
  "CNC sheet simulation uses the modeled 293mm side length +3mm overhang in each direction along its slide axis"
);
assert.deepEqual([
  Math.max(...dXs) - Math.min(...dXs) + drawerSheetGroove.toolDiameter,
  (Math.min(...dXs) + Math.max(...dXs)) / 2 - 10
], [299, 146.5], "the cutter envelope extends 3mm past each end of the side length and remains centered");
assert.ok(
  Math.abs(Math.min(...dYs) - 10 - 14) < 1e-8,
  "the outer pass edge aligns with the modeled across-axis groove edge"
);
assert.deepEqual(
  [drawerSheetGroove?.toolNumber, drawerSheetGroove?.depth],
  [4, Math.min(drawerSide.thickness, ATC_DRAWER_SLOT_DEPTH)],
  "drawer-side grooves use the enabled 4mm T4 cutter and 10mm target depth (clamped to panel thickness)"
);
assert.deepEqual(
  drawerSide.grooves,
  [{ x1: 10, y1: 12, x2: 283, y2: 17.7, width: 5.7 }],
  "CNC-only groove adjustments do not change the stored part, Nesting, or DXF geometry"
);
assert.equal(
  mergePieces([drawerSide, { ...drawerSide, drawerSlideLengthMm: 310 }]).length,
  2,
  "parts with identical board geometry but different slide lengths are not merged into one CNC operation"
);
var rotatedDrawerSheet = {
  ...drawerSideSheet,
  placed: [{ part: drawerSide, x: 50, y: 60, w: drawerSide.h, h: drawerSide.w, rotated: true }]
};
var rotGrooves = generateCncSheetToolpaths(rotatedDrawerSheet, syntecProfile, 10, options.grooveDepth).filter((path) => path.id.startsWith("part-1-groove-0-pass-"));
var rotOuter = rotGrooves[rotGrooves.length - 1];
var rYs = rotOuter.points.map((p) => p[1]);
assert.deepEqual(
  [Math.min(...rYs), Math.max(...rYs)],
  [69, 364],
  "rotated drawer sides keep the full side-length groove (+3mm overhang each direction) on its original axis"
);
var depthFixByLength = Object.fromEntries(AVAILABLE_DRAWER_DEPTHS.map((length, index) => [String(length), 4 + index * 2]));
var slideSettings = {
  ...DEFAULT_SETTINGS,
  drawerProfiles: DEFAULT_SETTINGS.drawerProfiles.map((drawerProfile) => drawerProfile.id === DEFAULT_SETTINGS.defaultDrawerProfileId ? { ...drawerProfile, boxDepthFixByLength: depthFixByLength } : drawerProfile)
};
for (const slideLengthCm of AVAILABLE_DRAWER_DEPTHS) {
  const drawerCabinet = makeCabinet("base", 600, 720, 560, `Drawer slide ${slideLengthCm} regression`);
  drawerCabinet.rows[0].columns[0].drawers = [{
    id: `slide-${slideLengthCm}`,
    frontHeight: 220,
    hidden: false,
    slideDepthCm: slideLengthCm,
    profileId: slideSettings.defaultDrawerProfileId
  }];
  drawerCabinet.rows[0].columns[0].door = null;
  const generatedSide = generateCabinetParts(drawerCabinet, slideSettings).find((candidate) => candidate.name.includes("Drawer side"));
  const expectedSideLength = slideLengthCm * 10 - depthFixByLength[String(slideLengthCm)];
  assert.ok(generatedSide, `${slideLengthCm}cm hardware produces drawer sides`);
  assert.equal(
    generatedSide.drawerSlideLengthMm,
    expectedSideLength,
    `${slideLengthCm}cm drawer side carries its adjusted side length into CNC machining`
  );
  assert.equal(
    generatedSide.w,
    expectedSideLength,
    `${slideLengthCm}cm slide generates its profile-adjusted drawer-side depth`
  );
  assert.equal(
    generatedSide.drawerSlideAxis,
    "x",
    `${slideLengthCm}cm slide groove starts on the generated drawer-depth axis`
  );
  const cutListSide = rotatePartOnce(generatedSide);
  assert.equal(
    cutListSide.drawerSlideAxis,
    "y",
    `${slideLengthCm}cm slide groove axis follows the cut-list part rotation`
  );
  assert.equal(
    rotatePartManual(cutListSide).drawerSlideAxis,
    "x",
    `${slideLengthCm}cm slide groove axis follows a manual part rotation`
  );
  for (const nestRotated of [false, true]) {
    const slideSideLength = cutListSide.drawerSlideAxis === "x" ? cutListSide.w : cutListSide.h;
    const sheetAxis = (cutListSide.drawerSlideAxis === "x" ? 0 : 1) ^ Number(nestRotated);
    const slideSheet = {
      ...drawerSideSheet,
      placed: [{
        part: cutListSide,
        x: 100,
        y: 100,
        w: nestRotated ? cutListSide.h : cutListSide.w,
        h: nestRotated ? cutListSide.w : cutListSide.h,
        rotated: nestRotated
      }]
    };
    const slidePaths = generateCncSheetToolpaths(slideSheet, syntecProfile, 10, options.grooveDepth).filter((path) => path.id.startsWith("part-1-groove-0-pass-"));
    const slidePath = slidePaths[slidePaths.length - 1];
    assert.ok(slidePath?.points, `${slideLengthCm}cm slide generates a CNC groove pocket ring`);
    const coords = slidePath.points.map((pt) => pt[sheetAxis]);
    const axisStart = Math.min(...coords) - 100 - 10;
    const axisEnd = Math.max(...coords) - 100 - 10;
    assert.equal(
      axisEnd - axisStart + slidePath.toolDiameter,
      slideSideLength + 6,
      `${slideLengthCm}cm CNC groove cutter envelope extends 3mm past each end of the drawer side length`
    );
    assert.equal(
      (axisStart + axisEnd) / 2,
      slideSideLength / 2,
      `${slideLengthCm}cm CNC groove is centered on the drawer side along the slide axis`
    );
  }
}
var interferingDrawerSheet = {
  ...drawerSideSheet,
  placed: [
    drawerSideSheet.placed[0],
    { part: { ...part, name: "Neighboring panel", holes: [], grooves: [] }, x: 295, y: 0, w: 100, h: 100, rotated: false }
  ]
};
var drawerSheetProgramResult = generateCncSheetProgram(
  interferingDrawerSheet,
  { ...syntecProfile, rapidRate: 6e3 },
  { ...setup, stockWidth: interferingDrawerSheet.sheetW, stockHeight: interferingDrawerSheet.sheetH, stockThickness: interferingDrawerSheet.thickness, safeZ: 50, clamps: [] },
  { ...options, sheetMargin: 10, tabWidth: 12, tabThickness: 2 }
);
assert.ok(
  drawerSheetProgramResult.issues.some((issue) => issue.includes("selected slide groove cutter envelope would cut neighboring part")),
  "sheet export blocks a full-length selected-slide groove if its cutter envelope overlaps another part"
);
var unconfiguredSyntec = generateCncProgram(part, syntecProfile, setup, options);
assert.equal(unconfiguredSyntec.program, "", "the imported preset cannot emit a program before its rapid rate is configured");
var sourceRatePart = { ...part, thickness: 18 };
var sourceRateSetup = { ...setup, stockThickness: 18 };
var sourceRateBase = createSyntecAtcProfile("source-rates");
var sourceRateProfile = {
  ...sourceRateBase,
  rapidRate: 6e3,
  tools: sourceRateBase.tools.map((tool) => tool.enabled ? { ...tool, maxStepDown: 3 } : tool)
};
var sourceRateProgram = generateCncProgram(sourceRatePart, sourceRateProfile, { ...sourceRateSetup, safeZ: 50 }, options);
assert.deepEqual(sourceRateProgram.issues, [], "TDB rates and an explicit step-down/rapid setup allow a checked program");
assert.ok(sourceRateProgram.program.includes("M3 S15000"), "tool start uses the selected T4 spindle RPM from the TDB");
assert.ok(sourceRateProgram.program.includes("F9000"), "Syntec G-code emits updated mm/min feed and plunge values for G94");
syntecProfile.spindleSpeed = 12e3;
syntecProfile.spindleSpeedConfigured = true;
syntecProfile.rapidRate = 6e3;
syntecProfile.tools[0] = { ...syntecProfile.tools[0], maxStepDown: 3, feedRate: 900, plungeRate: 250 };
syntecProfile.tools[3] = { ...syntecProfile.tools[3], maxStepDown: 2, feedRate: 700, plungeRate: 200 };
syntecProfile.tools[4] = { ...syntecProfile.tools[4], maxStepDown: 3, feedRate: 500, plungeRate: 150 };
syntecProfile.maxStepDown = 3;
syntecProfile.feedRate = 900;
syntecProfile.plungeRate = 250;
assert.deepEqual(
  validateSettings({ ...DEFAULT_SETTINGS, machineProfiles: [syntecProfile], activeMachineProfileId: syntecProfile.id }).filter((issue) => issue.message.startsWith(syntecProfile.name)),
  [],
  "a Syntec profile without a configured clamp drill is valid for routed part features"
);
var migratedSyntec = migrateSettings({
  ...DEFAULT_SETTINGS,
  machineProfiles: [syntecProfile],
  activeMachineProfileId: syntecProfile.id
});
assert.equal(migratedSyntec.machineProfiles[0].controller, "syntec-atc", "migration preserves Syntec post selection");
var migratedCncDefaults = migrateSettings({ ...DEFAULT_SETTINGS, cncSimulation: void 0 }).cncSimulation;
assert.equal(migratedCncDefaults.safeZ, DEFAULT_SETTINGS.cncSimulation.safeZ, "older projects receive safe default CNC tab settings");
assert.equal(DEFAULT_SETTINGS.cncSimulation.safeZ, 70, "new CNC setups default to the unified 70 mm safe Z");
assert.equal(DEFAULT_SETTINGS.cncSimulation.holdDownMode, "none", "new CNC setups default to clean full cut with no bridges");
assert.equal(DEFAULT_SETTINGS.cncSimulation.showTabMarkers, false, "tab markers are hidden by default when bridges are disabled");
var migratedLegacyTabs = migrateSettings({
  ...DEFAULT_SETTINGS,
  cncSimulation: { ...DEFAULT_SETTINGS.cncSimulation, holdDownMode: "tabs", holdDownMigratedV2: void 0, showTabMarkers: true }
}).cncSimulation;
assert.equal(migratedLegacyTabs.holdDownMode, "none", "legacy un-migrated 'tabs' defaults upgrade to 'none' (no bridges)");
assert.equal(migratedLegacyTabs.showTabMarkers, false, "legacy tab markers default off after migration");
var savedCncSettings = migrateSettings({
  ...DEFAULT_SETTINGS,
  machineProfiles: [{ ...profile, id: "custom-non-workshop" }],
  activeMachineProfileId: "custom-non-workshop",
  cncSimulation: { ...DEFAULT_SETTINGS.cncSimulation, safeZ: 30, origin: "top-right", playbackSpeed: 2 }
}).cncSimulation;
assert.deepEqual([savedCncSettings.safeZ, savedCncSettings.origin, savedCncSettings.playbackSpeed], [30, "top-right", 2], "saved CNC tab settings survive project migration");
var migratedArtcam = migrateSettings({
  ...DEFAULT_SETTINGS,
  machineProfiles: [{ ...profile, id: "artcam-migration", name: "Legacy machine", controller: "artcam-atc" }],
  activeMachineProfileId: "artcam-migration"
});
assert.equal(migratedArtcam.machineProfiles[0].controller, "syntec-atc", "legacy post profiles migrate to the only supported Syntec output");
assert.equal(migratedArtcam.machineProfiles[0].tools[2].name, "T3 End Mill 12.7 mm", "migrated profiles use the supplied ATC TDB slot names");
assert.equal(migratedArtcam.machineProfiles[0].tools[3].kind, "router", "migrated profiles do not fabricate a non-TDB drill slot");
assert.equal(migratedArtcam.machineProfiles[0].tools[3].feedRate, 9e3, "legacy tool feed migrates to updated rate");
assert.equal(migratedSyntec.machineProfiles[0].toolLibraryId, "atc-tools-tdb-v2", "migration marks the Syntec profile as sourced from the corrected TDB library");
assert.equal(migratedSyntec.machineProfiles[0].activeDrillToolNumber, 0, "migration does not assign the T5 5mm end mill as an \xD810 clamp drill");
assert.equal(migratedSyntec.machineProfiles[0].operationToolingId, ATC_OPERATION_TOOLING_RULES_ID, "migration records the current operation-tooling map");
assert.equal(migratedSyntec.machineProfiles[0].tools[8].sourceDescription, ATC_TOOL_LIBRARY.find((tool) => tool.toolNumber === 9)?.sourceDescription, "migration adds the T9 source description to a saved ATC profile");
var migratedLegacyTooling = migrateSettings({
  ...DEFAULT_SETTINGS,
  machineProfiles: [{
    ...syntecProfile,
    operationToolingId: "atc-t3-clear-t4-cut-t5-drill-v2",
    activeCutToolNumber: 1,
    activeDrillToolNumber: 0,
    tools: syntecProfile.tools.map((tool) => tool.toolNumber === 3 || tool.toolNumber === 5 ? { ...tool, enabled: false, kind: "router" } : tool)
  }],
  activeMachineProfileId: syntecProfile.id
}).machineProfiles[0];
assert.equal(migratedLegacyTooling.operationToolingId, ATC_OPERATION_TOOLING_RULES_ID, "saved profiles migrate from the previous Syntec operation map");
assert.equal(migratedLegacyTooling.activeCutToolNumber, 4, "migration pins the active cutting tool to T4");
assert.deepEqual(
  migratedLegacyTooling.tools.slice(2, 5).map((tool) => [tool.enabled, tool.kind]),
  [[false, "router"], [true, "router"], [true, "router"]],
  "migration enables only the mapped T4/T5 cutters and preserves T3's disabled state"
);
assert.equal(migratedLegacyTooling.activeDrillToolNumber, 0, "legacy profiles require an explicitly configured \xD810mm drill for sheet hold-down");
var migratedPhysicalDrill = migrateSettings({
  ...DEFAULT_SETTINGS,
  machineProfiles: [{
    ...syntecProfile,
    operationToolingId: "atc-t3-clear-t4-cut-t5-clamp-drill-v3",
    activeDrillToolNumber: 5,
    tools: syntecProfile.tools.map((tool) => tool.toolNumber === 5 ? { ...tool, kind: "drill", diameter: 5 } : tool.toolNumber === 10 ? { ...tool, kind: "drill", enabled: true, diameter: ATC_CLAMP_HOLE_DIAMETER } : tool)
  }],
  activeMachineProfileId: syntecProfile.id
}).machineProfiles[0];
assert.equal(migratedPhysicalDrill.tools[4].kind, "router", "migration corrects the legacy T5 5mm end-mill classification");
assert.equal(migratedPhysicalDrill.tools[9].kind, "drill", "migration preserves a separately configured physical clamp drill");
assert.equal(migratedPhysicalDrill.activeDrillToolNumber, 10, "migration selects the real enabled \xD810mm drill instead of legacy T5");
var legacyAtcProfile = {
  ...syntecProfile,
  name: "Syntec ATC \xB7 ATC TOOLS.tdb",
  toolLibraryId: "atc-tools-tdb-v1",
  spindleSpeed: 0,
  spindleSpeedConfigured: false,
  rapidRate: 6e3,
  tools: syntecProfile.tools.map(({ sourceDescription: _description, sourceValue: _value, stepOverPercent: _stepOverPercent, ...tool }) => ({
    ...tool,
    maxStepDown: 3,
    feedRate: 2400,
    plungeRate: 600
  }))
};
var repairedAtcProfile = migrateSettings({
  ...DEFAULT_SETTINGS,
  machineProfiles: [legacyAtcProfile],
  activeMachineProfileId: legacyAtcProfile.id
}).machineProfiles[0];
assert.equal(repairedAtcProfile.tools[8].sourceStepOverMm, 0.667, "migration restores T9's source stepover from the supplied TDB");
assert.equal(repairedAtcProfile.tools[0].feedRate, 0, "unassigned tool slots remain empty rather than acquiring guessed TDB values");
assert.equal(repairedAtcProfile.tools[3].maxStepDown, 0, "migration does not retain an unsupported step-down value");
assert.equal(repairedAtcProfile.tools[3].feedRate, 9e3, "migration applies the updated T4 feed rate");
assert.equal(repairedAtcProfile.tools[3].plungeRate, 9e3, "migration applies the updated T4 plunge rate");
assert.equal(repairedAtcProfile.tools[3].stepOverPercent, 40, "migration initializes T4 stepover from its source value");
assert.equal(repairedAtcProfile.spindleSpeed, 15e3, "migration applies the reference spindle speed to older tool profiles");
assert.equal(repairedAtcProfile.tools[6].feedRate, 0, "unassigned T7 is not populated from another cutter's values");
assert.equal(repairedAtcProfile.rapidRate, 0, "migration clears the guessed rapid rate from an older generated ATC preset");
assert.equal(repairedAtcProfile.tools[3].enabled, true, "migration enables T4 once for the imported ATC operation map");
var syntecPart = {
  ...part,
  thickness: 16.5,
  holes: [
    { ...part.holes[0], depth: 6 },
    { ...part.holes[0], x: 75, y: 10, dia: 5, depth: 6, kind: "hinge" }
  ],
  grooves: [
    { ...part.grooves[0], kind: "slot" },
    { ...part.grooves[0], x1: 20, y1: 20, x2: 80, y2: 20, kind: "linear" }
  ]
};
var syntecSetup = { ...setup, stockThickness: 16.5, safeZ: 50, clamps: [] };
var syntecPaths = generateToolpaths(syntecPart, syntecProfile);
assert.ok(syntecPaths.some((path) => path.id.startsWith("hole-0-") && path.toolNumber === 4 && path.depth === ATC_SHELF_DRAWER_HOLE_DEPTH), "T4 area-clears shelf holes to the configured 12 mm depth");
assert.deepEqual(
  generateToolpaths({
    ...syntecPart,
    holes: [{ ...syntecPart.holes[0], dia: 12 }]
  }, syntecProfile).filter((path) => path.id.startsWith("hole-0-ring-")).map((path) => path.radius).map((radius, index) => Math.abs((radius ?? 0) - [0.4, 1.6, 2.8, 4][index]) < 1e-8),
  [true, true, true, true],
  "T4 concentric area-clear lanes use 30% of its 4 mm diameter inside-out"
);
assert.ok(syntecPaths.filter((path) => path.kind === "hole").every((path) => path.toolNumber === 4), "part holes use T4 independently of the configurable sheet-clamp drill");
assert.ok(syntecPaths.some((path) => path.id.startsWith("groove-0-") && path.toolNumber === 4 && path.depth === ATC_DRAWER_SLOT_DEPTH), "T4 cuts drawer slots to the configured 10 mm depth");
assert.ok(syntecPaths.some((path) => path.id.startsWith("groove-1-") && path.toolNumber === 4 && path.depth === ATC_DRAWER_SLOT_DEPTH), "T4 clears non-slot drawer grooves to the configured 10 mm depth");
assert.ok(
  generateToolpaths(syntecPart, { ...syntecProfile, activeCutToolNumber: 3 }).find((path) => path.kind === "profile")?.toolNumber === 4,
  "Syntec outside profiles stay assigned to T4 even if a legacy profile selected another active cutter"
);
var normalAtcEstimate = estimatePartToolpath(syntecPart, syntecProfile);
var slowerT4Estimate = estimatePartToolpath(syntecPart, {
  ...syntecProfile,
  tools: syntecProfile.tools.map((tool) => tool.toolNumber === 4 ? { ...tool, feedRate: 100 } : tool)
});
assert.ok(slowerT4Estimate.estimatedSeconds > normalAtcEstimate.estimatedSeconds, "toolpath estimates use T4's own configured feed for drawer/linear clearing");
assert.ok(generateCncProgram(part, syntecProfile, setup, options).issues.some((issue) => issue.includes("no deeper than the part thickness")), "12 mm holes and 10 mm slots are blocked when the panel is too thin");
var syntec = generateCncProgram(syntecPart, syntecProfile, syntecSetup, options);
assert.deepEqual(syntec.issues, [], "Syntec ATC profile can mill holes with the configured end mill and valid setup");
assert.ok(syntec.program.startsWith("(Panel)\n(STOCK) (X=150.000, Y=100.000, Z=16.500)"), "Syntec output declares stock and matches the supplied post header");
assert.ok(syntec.program.includes("G90 G80 G54\nT4\n(TOOL NUMBER:4) (T4 End Mill 4mm)\nG43 H4"), "Syntec tool start emits G90 G80 G54 with no G61 by default and matches the supplied T/G43 post sequence");
var syntecWithG61 = generateCncProgram(syntecPart, syntecProfile, syntecSetup, { ...options, exactStopG61: true });
assert.ok(syntecWithG61.program.includes("G90 G80 G54\nG61\nT4\n"), "Syntec output honors explicit exactStopG61: true");
assert.ok(!syntec.program.includes("T5\n"), "Syntec ATC stays on T4 for holes, drawer slots, drawer grooves, and profile without switching to T5");
assert.ok(syntec.program.includes("Z4.5000") && syntec.program.includes("Z6.5000"), "Syntec output uses positive bottom-referenced depth coordinates");
assert.ok(!syntec.program.includes("T4 M6") && !syntec.program.includes("T0 M6") && !syntec.program.includes("T2 M6"), "Syntec output never emits unsupported M6 or invented tool changes");
assert.ok(syntec.program.includes("G2 X") && syntec.program.includes(" I") && syntec.program.includes(" J"), "Syntec post emits internal circular holes as clockwise G2 I/J arcs");
assert.ok(!syntec.program.includes("G21") && !syntec.program.endsWith("%") && syntec.program.endsWith("G0 Z120.0000\nG0 X0.0000 Y3050.0000\nM5\nM30"), "Syntec output follows the post's unit/header and configured park/home ending");
assert.ok(generateCncProgram(syntecPart, syntecProfile, { ...syntecSetup, safeZ: 10 }, options).issues.some((issue) => issue.includes("safe Z must be above")), "Syntec output blocks a clearance below the stock top");
assert.ok(generateCncProgram(syntecPart, syntecProfile, syntecSetup, { ...options, machineParkZ: 16.5 }).issues.some((issue) => issue.includes("park Z must be a finite value above the stock thickness")), "Syntec output blocks a park height that does not clear the stock");
assert.ok(generateCncProgram(syntecPart, syntecProfile, syntecSetup, { ...options, machineHomeX: Number.NaN }).issues.some((issue) => issue.includes("home X and Y coordinates must be finite")), "Syntec output rejects invalid machine-home coordinates");
var mirroredSyntec = generateCncProgram(syntecPart, syntecProfile, { ...syntecSetup, origin: "top-left" }, options);
assert.ok(mirroredSyntec.program.includes("G2 X"), "internal arcs keep the conventional clockwise direction with mirrored work origins");
assert.ok(mirroredSyntec.program.includes("(Cut direction: conventional; external profiles CCW, internal contours CW)"), "program documents its conventional milling direction");
assert.equal(cncProgramExtension("syntec-atc"), ".TXT", "Syntec export uses the requested TXT extension");
assert.equal(cncProgramFormatLabel("syntec-atc"), "Syntec-MM-Arcs-ATC (*.TXT)", "Syntec format label matches the machine format");
assert.equal(cncProgramExtension("grbl"), ".nc", "existing posts retain the NC extension");
var artcamProfile = {
  ...syntecProfile,
  controller: "artcam-atc",
  tools: syntecProfile.tools.map((tool) => tool.toolNumber === 4 ? { ...tool, maxStepDown: 12 } : tool)
};
var artcamSetup = { ...syntecSetup, safeZ: 50 };
var artcam = generateCncProgram(syntecPart, artcamProfile, artcamSetup, { ...options, toolNumber: 4 });
assert.deepEqual(artcam.issues, [], "ArtCAM-reference post generates a selected, configured single-tool file");
assert.ok(artcam.program.startsWith("(CNC-PRO ArtCAM ATC reference program - single tool)\n(STOCK) (X=150.000, Y=100.000, Z=16.500)"), "ArtCAM-reference header declares stock dimensions");
assert.ok(artcam.program.includes("G90 G80 G54\nT4\nG43 H4"), "ArtCAM-reference header emits G90 G80 G54 with no G61 by default and matches the sample's work-offset and tool-length sequence");
assert.ok(artcam.program.includes("(TOOL NUMBER:4)") && !artcam.program.includes("T1 M6"), "ArtCAM-reference file uses one selected tool without an unsupported M6");
assert.ok(artcam.program.includes("G1 Z4.5000") && artcam.program.includes("G1 Z6.5000"), "depths are converted from top-down depth to bottom-referenced positive Z");
assert.ok(!artcam.program.includes("Z8.5000"), "ArtCAM-reference slot paths are not interrupted by profile holding tabs");
assert.ok(artcam.program.includes("G2 X") && artcam.program.includes(" I") && artcam.program.includes(" J"), "ArtCAM-reference output uses four-decimal clockwise G2 circular I/J arcs for internal holes");
assert.ok(artcam.program.endsWith("M5\nG0 Z50.0000\nM30") && !artcam.program.endsWith("%"), "ArtCAM-reference ending stops spindle and omits the sample's unverified fixed park");
assert.deepEqual(generateCncProgram(syntecPart, artcamProfile, artcamSetup, options).program, "", "ArtCAM-reference output is blocked until a tool is selected");
assert.ok(generateCncProgram(syntecPart, artcamProfile, { ...artcamSetup, safeZ: 10 }, { ...options, toolNumber: 4 }).issues.some((issue) => issue.includes("safe Z must be above")), "ArtCAM-reference output blocks clearance below the stock top");
assert.equal(cncProgramExtension("artcam-atc"), ".TXT", "ArtCAM-reference export uses the sample TXT extension");
assert.equal(cncProgramFormatLabel("artcam-atc"), "ArtCAM ATC reference \xB7 one tool (*.TXT)", "ArtCAM-reference output is explicitly identified as single-tool");
var unrestrained = generateCncProgram(part, profile, { ...setup, clamps: [] }, options);
assert.ok(unrestrained.program.length > 0, "vacuum-held part program does not require modeled clamp zones");
assert.deepEqual(unrestrained.issues, [], "vacuum workholding does not add clamp-configuration errors");
var unsupportedPost = generateCncProgram(part, { ...profile, controller: "unsupported" }, setup, options);
assert.equal(unsupportedPost.program, "", "unknown controller output is never guessed");
assert.ok(unsupportedPost.issues.some((issue) => issue.includes("supported CNC post-processor")), "unknown controller is explained");
var tdbToolRpm = generateCncProgram(part, { ...profile, spindleSpeedConfigured: false }, setup, options);
assert.ok(tdbToolRpm.program.includes("S12000 M3"), "a saved TDB tool RPM remains usable without the profile fallback");
var missingToolRpm = generateCncProgram(part, {
  ...profile,
  spindleSpeedConfigured: false,
  tools: profile.tools.map((tool) => tool.toolNumber === 1 ? { ...tool, spindleSpeed: 0 } : tool)
}, setup, options);
assert.equal(missingToolRpm.program, "", "program output is blocked when a used tool has no verified spindle RPM");
assert.ok(missingToolRpm.issues.some((issue) => issue.includes("T1 must have a positive finite spindle RPM")), "missing per-tool RPM is explained");
var invalidTabs = generateCncProgram(part, profile, setup, { ...options, tabCount: 1 });
assert.equal(invalidTabs.program, "", "unsafe tab configuration blocks program output");
assert.ok(invalidTabs.issues.some((issue) => issue.includes("at least two holding tabs")), "tab safety requirement is explicit");
var mismatchedDrill = generateCncProgram(
  { ...part, holes: [{ ...part.holes[0], dia: 3 }] },
  { ...profile, tools: profile.tools.map((tool) => tool.toolNumber === 2 ? { ...tool, diameter: 4 } : tool) },
  setup,
  options
);
assert.equal(mismatchedDrill.program, "", "direct drilling blocks a bit diameter that does not match the requested hole");
assert.ok(mismatchedDrill.issues.some((issue) => issue.includes("larger than the shelf hole") || issue.includes("cannot clear the shelf hole")), "drill diameter mismatch is explained");
var tooDeepHole = generateCncProgram(part, profile, setup, options);
assert.deepEqual(tooDeepHole.issues, [], "valid hole depth remains exportable");
var invalidDepthProgram = generateCncProgram(
  { ...part, holes: [{ ...part.holes[0], depth: 10 }] },
  profile,
  setup,
  options
);
assert.equal(invalidDepthProgram.program, "", "hole depth beyond the panel blocks program output");
assert.ok(invalidDepthProgram.issues.some((issue) => issue.includes("no deeper than the part")), "invalid drill depth is explained");
var hingeBore = generateCncProgram(
  { ...part, grooves: [], holes: [{ x: 50, y: 25, dia: 35, depth: 7, kind: "hinge" }] },
  profile,
  { ...setup, clamps: [{ id: "left-hold-down", x: 5, y: 20, width: 10, height: 10 }] },
  options
);
assert.deepEqual(hingeBore.issues, [], "larger hinge cups route with the end mill rather than the shelf-pin drill");
assert.ok(hingeBore.program.includes("(hole: hole-0-ring-1)"), "large holes are pocketed with overlapping concentric tool lanes");
assert.ok(hingeBore.program.includes("(hole: hole-0-center)"), "large-hole pocket clears the center plug");
assert.ok(
  hingeBore.program.indexOf("(hole: hole-0-center)") < hingeBore.program.indexOf("(hole: hole-0-ring-1)"),
  "large-hole pocket clears center core before outer rings (inside-out)"
);
{
  const boreStart = hingeBore.program.indexOf("(hole: hole-0-center)");
  const boreEnd = hingeBore.program.indexOf("\nM5", boreStart);
  const boreBlock = hingeBore.program.slice(boreStart, boreEnd > boreStart ? boreEnd : void 0);
  const boreSafeZLines = boreBlock.split("\n").filter((l) => l.trim() === `G0 Z${setup.safeZ}`);
  assert.equal(boreSafeZLines.length, 2, "ArtCAM 2018 continuous area clearance emits only 1 entry and 1 exit safe-Z retract for the entire multi-ring hinge bore");
  const grooveStart = syntec.program.indexOf("(groove: groove-1-pass-1)");
  const grooveEnd = syntec.program.indexOf(`G0 Z${(options.machineParkZ ?? 120).toFixed(4)}`, grooveStart);
  const grooveBlock = syntec.program.slice(grooveStart, grooveEnd > grooveStart ? grooveEnd : void 0);
  const grooveSafeZLines = grooveBlock.split("\n").filter((l) => l.trim() === `G0 Z${syntecSetup.safeZ.toFixed(4)}`);
  assert.equal(grooveSafeZLines.length, 2, "multi-ring drawer groove emits only 1 entry and 1 exit safe-Z retract across all rings and Z depth layers");
  const profileStart = syntec.program.indexOf("(profile: part-profile)");
  const profileEnd = syntec.program.indexOf("(hole:", profileStart);
  const profileBlock = syntec.program.slice(profileStart, profileEnd > profileStart ? profileEnd : void 0);
  const profileSafeZLines = profileBlock.split("\n").filter((l) => l.trim() === `G0 Z${syntecSetup.safeZ.toFixed(4)}`);
  assert.equal(profileSafeZLines.length, 2, "multi-pass profile emits only 1 entry and 1 exit safe-Z retract across all Z depth layers");
}
assert.equal(cncProgramExtension("iso-tap"), ".tap", "ISO post exports with .tap extension");
assert.equal(cncProgramFormatLabel("iso-tap"), "ISO G-code \xB7 mm (*.tap)", "ISO post label identifies metric .tap output");
var isoTapProgram = generateCncProgram(
  part,
  { ...profile, controller: "iso-tap" },
  { ...setup, stockThickness: 9, safeZ: 20, clamps: [] },
  { ...options, workOffset: "G55", vacuumControl: true, parkMode: "g28" }
);
assert.deepEqual(isoTapProgram.issues, [], "ISO .tap post validates cleanly");
assert.equal(isoTapProgram.extension, ".tap", "ISO result carries .tap extension");
assert.ok(isoTapProgram.program.includes("G21\n") && !isoTapProgram.program.includes("G20"), "ISO .tap uses strict metric G21");
assert.ok(isoTapProgram.program.includes("G55\n") && isoTapProgram.program.includes("T1 M6"), "ISO .tap emits requested work offset and tool change");
assert.ok(isoTapProgram.program.includes("M8") && isoTapProgram.program.includes("M9"), "vacuum control emits M8/M9");
assert.ok(isoTapProgram.program.includes("G91 G28 Z0"), "parkMode g28 homes spindle cleanly");
assert.ok(isoTapProgram.program.endsWith("M30\n%"), "ISO .tap finishes with M30 and %");
var syntecMetric = generateCncProgram(
  syntecPart,
  syntecProfile,
  syntecSetup,
  { ...options, emitMetricG21: true, workOffset: "G56", vacuumControl: true, parkMode: "g53-z0" }
);
assert.deepEqual(syntecMetric.issues, [], "metric Syntec G21 option produces valid G-code");
assert.ok(!syntecMetric.program.includes("G21") && syntecMetric.program.includes("G56"), "Syntec retains the supplied unit convention while applying its work offset");
assert.ok(!syntecMetric.program.includes("M8") && !syntecMetric.program.includes("M9"), "Syntec output leaves manual vacuum control untouched");
assert.ok(syntecMetric.program.includes("G0 Z120.0000") && syntecMetric.program.includes("G0 X0.0000 Y3050.0000"), "Syntec retracts to the configured Z park and home XY coordinates");
var artcamMetric = generateCncProgram(
  syntecPart,
  artcamProfile,
  artcamSetup,
  { ...options, toolNumber: 4, emitMetricG21: true }
);
assert.ok(artcamMetric.program.includes("G21"), "ArtCAM G21 appears when enabled");
var rampedOnionCanned = generateCncProgram(
  {
    ...part,
    thickness: 18,
    holes: [
      { x: 30, y: 20, dia: 4.9, depth: 2, kind: "shelf" },
      { x: 60, y: 20, dia: 4.9, depth: 12, kind: "shelf" }
    ]
  },
  profile,
  { ...setup, stockThickness: 18, safeZ: 20, clamps: [] },
  {
    ...options,
    rampEnabled: true,
    rampLengthMm: 25,
    holdDownMode: "both",
    onionSkinMm: 0.6,
    useCannedDrill: true
  }
);
assert.deepEqual(rampedOnionCanned.issues, [], "ramp + onion-skin + both hold-down + canned drill validates cleanly");
assert.ok(rampedOnionCanned.program.includes("G81 ") && rampedOnionCanned.program.includes("G83 ") && rampedOnionCanned.program.includes("G80"), "canned drill emits G81 for shallow holes, G83 peck for deep holes, and G80 cancel");
assert.ok(rampedOnionCanned.program.includes("Z-17.4"), "onion-skin leaves 0.6mm skin before final cleanup pass");
assert.ok((rampedOnionCanned.moves ?? []).some((m) => m.kind === "ramp"), "CncSimMove trace records explicit ramp moves");
var multiPartSheet = {
  index: 0,
  key: "plywood@18@def",
  material: "plywood",
  matId: null,
  thickness: 18,
  sheetW: 1200,
  sheetH: 800,
  placed: [
    { part: { ...part, name: "P1", thickness: 18, holes: [], grooves: [] }, x: 30, y: 30, w: part.w, h: part.h, rotated: false },
    { part: { ...part, name: "P2", thickness: 18, holes: [], grooves: [] }, x: 900, y: 600, w: part.w, h: part.h, rotated: false },
    { part: { ...part, name: "P3", thickness: 18, holes: [], grooves: [] }, x: 880, y: 50, w: part.w, h: part.h, rotated: false },
    { part: { ...part, name: "P4", thickness: 18, holes: [], grooves: [] }, x: 200, y: 600, w: part.w, h: part.h, rotated: false }
  ],
  offcuts: [],
  util: 0.2,
  usedArea: 2e4,
  strategy: "test"
};
var rapidOptResult = generateCncSheetProgram(
  multiPartSheet,
  { ...profile, rapidRate: 6e3 },
  { stockWidth: 1200, stockHeight: 800, stockThickness: 18, safeZ: 25, origin: "bottom-left", clamps: [] },
  { ...options, sheetMargin: 10, optimizeRapids: true, emitMetricG21: true }
);
assert.deepEqual(rapidOptResult.issues, [], "optimized-rapid sheet program succeeds");
var emittedProfiles = [...rapidOptResult.program.matchAll(/\(profile: (part-\d+-part-profile)\)/g)].map((m) => m[1]);
assert.equal(emittedProfiles.length, 4, "all 4 sheet profiles are emitted");
assert.equal(emittedProfiles.at(-1), "part-1-part-profile", "origin-nearest clamped last part stays last even after rapid optimization");
var programLines = rapidOptResult.program.split(/\r?\n/);
assert.ok((rapidOptResult.moves ?? []).length > 10, "sheet program emits line-synced simulation moves");
for (const m of rapidOptResult.moves ?? []) {
  assert.ok(m.lineNumber >= 1 && m.lineNumber <= programLines.length, `lineNumber ${m.lineNumber} is within 1..${programLines.length}`);
  assert.ok(m.from.every(Number.isFinite) && m.to.every(Number.isFinite), "move endpoints are finite sheet-space numbers");
  assert.ok(Number.isFinite(m.distanceMm) && m.distanceMm >= 0, "move distance is non-negative");
}
console.log("PASS G-code posts: GRBL, Mach3, LinuxCNC, ISO .tap, Syntec ATC, ArtCAM, metric G21, ramps, onion-skin, canned drills, rapid opt, and synced 3D moves");
