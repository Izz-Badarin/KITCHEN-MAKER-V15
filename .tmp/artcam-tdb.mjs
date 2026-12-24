// tests/artcamTdb.test.ts
import assert from "node:assert/strict";

// src/lib/atcTools.ts
var ATC_TDB_TOOL_LIBRARY_ID = "atc-tools-tdb-v2";
var CUSTOM_CNC_TOOL_LIBRARY_ID = "custom-cnc-v1";
var ATC_OPERATION_TOOLING_RULES_ID = "atc-t5-clear-t4-cut-configurable-clamp-v5";
var ATC_T5_LINEAR_CLEAR_TOOL_NUMBER = 5;
var ATC_T4_CUT_TOOL_NUMBER = 4;
var ATC_T5_TOOL_NUMBER = 5;
var ATC_DEFAULT_STEPOVER_PERCENT = 30;
var ATC_MM_PER_SECOND_TO_MM_PER_MINUTE = 60;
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

// src/lib/artcamTdb.ts
var ARTCAM_TDB_TOOL_LIBRARY_ID = "artcam-2018-tdb-v1";
var TAG_PATTERN = /tpmDB_[A-Za-z]+/g;
var STRING_MARKER = [255, 254, 255];
function findTags(bytes2) {
  const ascii = Array.from(bytes2, (byte) => String.fromCharCode(byte)).join("");
  return [...ascii.matchAll(TAG_PATTERN)].map((match) => ({
    name: match[0],
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length
  }));
}
function readStringRecords(bytes2, start, end) {
  const records = [];
  for (let index = start; index + 4 <= end; index++) {
    if (bytes2[index] !== STRING_MARKER[0] || bytes2[index + 1] !== STRING_MARKER[1] || bytes2[index + 2] !== STRING_MARKER[2]) continue;
    const characterCount = bytes2[index + 3];
    const valueStart = index + 4;
    const valueEnd = valueStart + characterCount * 2;
    if (valueEnd > end) continue;
    const value = new TextDecoder("utf-16le").decode(bytes2.subarray(valueStart, valueEnd)).trim();
    records.push({ start: index, end: valueEnd, value });
    index = valueEnd - 1;
  }
  return records;
}
function readStrings(bytes2, start, end) {
  return readStringRecords(bytes2, start, end).map(({ value }) => value).filter(Boolean);
}
function parseDiameter(name) {
  const millimeters = name.match(/(\d+(?:\.\d+)?)\s*mm\b/i);
  const trailingToolSize = name.match(/(?:^T\d+\s+)?(?:.+?\s+)?(\d+(?:\.\d+)?)\s*$/i);
  const value = Number(millimeters?.[1] ?? trailingToolSize?.[1]);
  return Number.isFinite(value) && value > 0 ? value : null;
}
function parseToolShape(name, recordType) {
  if (/\bend[\s-]*mill\b/i.test(name)) return "end-mill";
  if (/\bslot[\s-]*drill\b/i.test(name)) return "slot-drill";
  if (/\bball(?:[\s-]*nose)?\b/i.test(name)) return "ball-nose";
  if (/round[\s-]*over/i.test(name)) return "roundover";
  if (/\bv[\s-]*bit\b/i.test(name)) return "v-bit";
  if (/\bhand(?:\b|\d)/i.test(name)) return "hand";
  if (/conical/i.test(name)) return "conical";
  if (/ogee|raised[\s-]*panel/i.test(name)) return "moulding";
  if (/BallnoseTool/i.test(recordType)) return "ball-nose";
  if (/RoundoverTool/i.test(recordType)) return "roundover";
  if (/VBitTool/i.test(recordType)) return "v-bit";
  if (/SlotDrillTool/i.test(recordType)) return "slot-drill";
  if (/DrillTool/i.test(recordType)) return "drill";
  return "unknown";
}
function readPositiveDouble(bytes2, offset) {
  if (offset + 8 > bytes2.length) return null;
  const value = new DataView(bytes2.buffer, bytes2.byteOffset, bytes2.byteLength).getFloat64(offset, true);
  return Number.isFinite(value) && value > 0 ? value : null;
}
function readParameters(bytes2, offset) {
  const block = bytes2.subarray(offset);
  const fluteCount = block.length >= 36 ? new DataView(block.buffer, block.byteOffset, block.byteLength).getUint32(32, true) : 0;
  return {
    stepOverMm: readPositiveDouble(block, 0),
    spindleSpeedRpm: readPositiveDouble(block, 8),
    feedRateMmPerSec: readPositiveDouble(block, 16),
    plungeRateMmPerSec: readPositiveDouble(block, 24),
    fluteCount: fluteCount > 0 && fluteCount <= 20 ? fluteCount : null
  };
}
function parseTool(recordType, nameRecord, descriptionRecord, parameterBytes) {
  const name = nameRecord.value.trim();
  if (!name) return null;
  const slot = name.match(/^T(\d{1,2})\b/i);
  const parameters = readParameters(parameterBytes, 0);
  return {
    recordType,
    name,
    description: descriptionRecord?.value ?? "",
    slotNumber: slot ? Number(slot[1]) : null,
    diameter: parseDiameter(name),
    kind: /DrillTool$/i.test(recordType) && !/SlotDrillTool$/i.test(recordType) ? "drill" : "router",
    toolShape: parseToolShape(name, recordType),
    ...parameters
  };
}
function parseToolRecords(recordType, bytes2, start, end) {
  const strings = readStringRecords(bytes2, start, end);
  const tools = [];
  for (let index = 0; index < strings.length; index += 2) {
    const name = strings[index];
    if (!name) continue;
    const description = strings[index + 1];
    const parameterStart = description?.end ?? name.end;
    const parameterEnd = strings[index + 2]?.start ?? end;
    const tool = parseTool(
      recordType,
      name,
      description,
      bytes2.subarray(parameterStart, parameterEnd)
    );
    if (tool) tools.push(tool);
  }
  return tools;
}
function parseArtcamTdb(input) {
  const bytes2 = input instanceof Uint8Array ? input : new Uint8Array(input);
  const tags = findTags(bytes2);
  if (!tags.some((tag2) => tag2.name === "tpmDB_GroupStart")) {
    throw new Error("This file is not a supported ArtCAM tool database or its group records are damaged.");
  }
  const roots = [];
  const stack = [];
  for (let index = 0; index < tags.length; index++) {
    const tag2 = tags[index];
    const nextTagStart = tags[index + 1]?.start ?? bytes2.length;
    if (tag2.name === "tpmDB_GroupStart") {
      const strings = readStrings(bytes2, tag2.end, nextTagStart);
      const group = {
        name: strings[0] ?? `Tool group ${roots.length + 1}`,
        notes: strings[1] ?? "",
        tools: [],
        groups: []
      };
      if (stack.length) stack[stack.length - 1].groups.push(group);
      else roots.push(group);
      stack.push(group);
      continue;
    }
    if (tag2.name === "tpmDB_GroupEnd") {
      stack.pop();
      continue;
    }
    if (!stack.length || !/Tool$/i.test(tag2.name)) continue;
    stack[stack.length - 1].tools.push(...parseToolRecords(tag2.name, bytes2, tag2.end, nextTagStart));
  }
  if (!roots.length) throw new Error("The ArtCAM database has no readable tool groups.");
  return roots;
}
function createArtcamTdbProfile(group, id, fileName) {
  const tools = Array.from({ length: 12 }, (_, index) => ({
    toolNumber: index + 1,
    name: "",
    kind: "router",
    toolShape: "unknown",
    enabled: false,
    diameter: 0,
    maxStepDown: 0,
    stepOverPercent: 40,
    spindleSpeed: 0,
    feedRate: 0,
    plungeRate: 0
  }));
  const warnings = [];
  const assignedSlots = /* @__PURE__ */ new Set();
  for (const source of group.tools) {
    const slot = source.slotNumber;
    if (slot == null) {
      warnings.push(`${source.name}: no T1\u2013T12 slot number was found; not assigned.`);
      continue;
    }
    if (slot < 1 || slot > tools.length) {
      warnings.push(`${source.name}: T${slot} is outside the supported T1\u2013T12 ATC range; not assigned.`);
      continue;
    }
    if (assignedSlots.has(slot)) {
      warnings.push(`T${slot} appears more than once in ${group.name}; the first record was kept.`);
      continue;
    }
    assignedSlots.add(slot);
    if (!source.diameter) {
      warnings.push(`${source.name}: cutter diameter was not clear in its name; T${slot} is disabled.`);
      tools[slot - 1] = {
        ...tools[slot - 1],
        name: source.name,
        sourceDescription: source.description,
        sourceRecordType: source.recordType,
        toolShape: source.toolShape
      };
      continue;
    }
    const current = tools[slot - 1];
    tools[slot - 1] = {
      ...current,
      name: source.name,
      kind: source.kind,
      toolShape: source.toolShape,
      sourceRecordType: source.recordType,
      enabled: source.toolShape === "end-mill" || source.toolShape === "slot-drill" || source.toolShape === "drill",
      diameter: source.diameter,
      sourceStepOverMm: source.stepOverMm ?? void 0,
      sourceSpindleSpeedRpm: source.spindleSpeedRpm ?? void 0,
      sourceFeedRateMmPerSec: source.feedRateMmPerSec ?? void 0,
      sourcePlungeRateMmPerSec: source.plungeRateMmPerSec ?? void 0,
      sourceFluteCount: source.fluteCount ?? void 0,
      stepOverPercent: source.stepOverMm != null && source.diameter ? source.stepOverMm / source.diameter * 100 : 0,
      spindleSpeed: source.spindleSpeedRpm ?? 0,
      feedRate: (source.feedRateMmPerSec ?? 0) * 60,
      plungeRate: (source.plungeRateMmPerSec ?? 0) * 60,
      sourceDescription: source.description
    };
    if (!source.stepOverMm || !source.spindleSpeedRpm || !source.feedRateMmPerSec || !source.plungeRateMmPerSec) {
      warnings.push(`${source.name}: one or more ArtCAM cutting values are missing; review this tool before use.`);
    }
    if (!["end-mill", "slot-drill", "drill"].includes(source.toolShape)) {
      warnings.push(`${source.name}: imported as ${source.toolShape}; the 2D toolpath simulator does not model this cutter shape, so the slot is disabled.`);
    }
  }
  const mappedCutTool = tools.find(
    (tool) => tool.toolNumber === ATC_T4_CUT_TOOL_NUMBER && tool.enabled && tool.toolShape === "end-mill"
  );
  const mappedGrooveTool = tools.find(
    (tool) => tool.toolNumber === ATC_T5_LINEAR_CLEAR_TOOL_NUMBER && tool.enabled && tool.toolShape === "end-mill"
  );
  const activeCutter = mappedCutTool ?? tools.find((tool) => tool.enabled && tool.kind === "router");
  if (!activeCutter) throw new Error(`Group "${group.name}" has no slotted router tool with a readable diameter.`);
  const activeDrill = tools.find((tool) => tool.enabled && tool.kind === "drill");
  const name = `${fileName.replace(/\.tdb$/i, "")} \xB7 ${group.name}`;
  return {
    id,
    name,
    controller: "syntec-atc",
    toolLibraryId: ARTCAM_TDB_TOOL_LIBRARY_ID,
    operationToolingId: mappedCutTool && mappedGrooveTool ? ATC_OPERATION_TOOLING_RULES_ID : "",
    spindleSpeed: activeCutter.spindleSpeed,
    spindleSpeedConfigured: activeCutter.spindleSpeed > 0,
    toolDiameter: activeCutter.diameter,
    maxStepDown: activeCutter.maxStepDown,
    feedRate: activeCutter.feedRate,
    plungeRate: activeCutter.plungeRate,
    rapidRate: 0,
    tools,
    activeCutToolNumber: activeCutter.toolNumber,
    activeDrillToolNumber: activeDrill?.toolNumber ?? 0,
    sourceTdbGroup: group.name,
    sourceTdbWarnings: [
      ...warnings,
      "ArtCAM step-over, spindle, feed, and plunge values were imported. Maximum step-down and rapid rate still require machine-specific setup and verification."
    ]
  };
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

// tests/artcamTdb.test.ts
function stringRecord(value) {
  const characters = [...value];
  return [
    255,
    254,
    255,
    characters.length,
    ...characters.flatMap((character) => {
      const code = character.charCodeAt(0);
      return [code & 255, code >> 8];
    })
  ];
}
function tag(name, ...strings) {
  return [...new TextEncoder().encode(name), ...strings.flatMap(stringRecord)];
}
function toolRecord(recordType, tools) {
  return [
    ...new TextEncoder().encode(recordType),
    ...tools.flatMap((tool) => {
      const parameters = new Uint8Array(120);
      const view = new DataView(parameters.buffer);
      view.setFloat64(0, tool.stepOverMm, true);
      view.setFloat64(8, tool.spindleSpeedRpm, true);
      view.setFloat64(16, tool.feedRateMmPerSec, true);
      view.setFloat64(24, tool.plungeRateMmPerSec, true);
      view.setUint32(32, 3, true);
      view.setFloat64(93, tool.diameter / 2, true);
      return [...stringRecord(tool.name), ...stringRecord(tool.description), ...parameters];
    })
  ];
}
var bytes = new Uint8Array([
  ...tag("tpmDB_GroupStart", "ATC TOOLS", "Local database"),
  ...toolRecord("tpmDB_SlotDrillTool", [
    { name: "T3 End Mill 12.7 mm", description: "Primary end mill", diameter: 12.7, stepOverMm: 3.175, spindleSpeedRpm: 15e3, feedRateMmPerSec: 100, plungeRateMmPerSec: 75 },
    { name: "T4 End Mill 4mm", description: "Fine end mill", diameter: 4, stepOverMm: 1.6, spindleSpeedRpm: 15e3, feedRateMmPerSec: 100, plungeRateMmPerSec: 75 },
    { name: "T5 End Mill 5 mm", description: "Small end mill", diameter: 5, stepOverMm: 2, spindleSpeedRpm: 15e3, feedRateMmPerSec: 100, plungeRateMmPerSec: 75 }
  ]),
  ...toolRecord("tpmDB_BallnoseTool", [
    { name: "T6 Ball Nose 6 mm", description: "Finish tool", diameter: 6, stepOverMm: 0.72, spindleSpeedRpm: 15e3, feedRateMmPerSec: 100, plungeRateMmPerSec: 75 }
  ]),
  ...toolRecord("tpmDB_RoundoverTool", [
    { name: "T9 Roundover 9.525mm", description: "Edge tool", diameter: 9.525, stepOverMm: 0.667, spindleSpeedRpm: 15e3, feedRateMmPerSec: 200, plungeRateMmPerSec: 70 },
    { name: "T10 End Mill 19.05 mm", description: "Large end mill", diameter: 19.05, stepOverMm: 6.668, spindleSpeedRpm: 15e3, feedRateMmPerSec: 200, plungeRateMmPerSec: 100 }
  ]),
  ...toolRecord("tpmDB_VBitTool", [
    { name: "T11 V-Bit 32 mm 90 degree", description: "Engraving tool", diameter: 32, stepOverMm: 7.5, spindleSpeedRpm: 15e3, feedRateMmPerSec: 100, plungeRateMmPerSec: 50 },
    { name: "T12 HAND38", description: "Handle cutter", diameter: 38, stepOverMm: 13.3, spindleSpeedRpm: 15e3, feedRateMmPerSec: 100, plungeRateMmPerSec: 50 },
    { name: "Ball 19.05", description: "Unassigned library cutter", diameter: 19.05, stepOverMm: 2.286, spindleSpeedRpm: 15e3, feedRateMmPerSec: 100, plungeRateMmPerSec: 50 }
  ]),
  ...tag("tpmDB_GroupEnd")
]);
var groups = parseArtcamTdb(bytes);
assert.equal(groups[0].name, "ATC TOOLS");
assert.equal(groups[0].notes, "Local database");
assert.equal(groups[0].tools.length, 9, "multiple tool entries in one ArtCAM record type must all be retained");
assert.deepEqual(groups[0].tools.map(({ slotNumber }) => slotNumber), [3, 4, 5, 6, 9, 10, 11, 12, null]);
assert.deepEqual(groups[0].tools.map(({ toolShape }) => toolShape), [
  "end-mill",
  "end-mill",
  "end-mill",
  "ball-nose",
  "roundover",
  "end-mill",
  "v-bit",
  "hand",
  "ball-nose"
]);
assert.deepEqual(
  groups[0].tools[0] && {
    stepOverMm: groups[0].tools[0].stepOverMm,
    spindleSpeedRpm: groups[0].tools[0].spindleSpeedRpm,
    feedRateMmPerSec: groups[0].tools[0].feedRateMmPerSec,
    plungeRateMmPerSec: groups[0].tools[0].plungeRateMmPerSec,
    fluteCount: groups[0].tools[0].fluteCount
  },
  { stepOverMm: 3.175, spindleSpeedRpm: 15e3, feedRateMmPerSec: 100, plungeRateMmPerSec: 75, fluteCount: 3 }
);
var profile = createArtcamTdbProfile(groups[0], "local-atc", "Local.tdb");
assert.equal(profile.activeCutToolNumber, 4);
assert.equal(profile.activeDrillToolNumber, 0);
assert.equal(profile.tools[2].enabled, true);
assert.equal(profile.tools[2].toolShape, "end-mill");
assert.equal(profile.tools[2].sourceRecordType, "tpmDB_SlotDrillTool");
assert.equal(profile.tools[2].diameter, 12.7);
assert.equal(profile.tools[2].sourceStepOverMm, 3.175);
assert.equal(profile.tools[2].stepOverPercent, 25);
assert.equal(profile.tools[2].spindleSpeed, 15e3);
assert.equal(profile.tools[2].feedRate, 6e3, "source mm/sec converts to the app's mm/min rate");
assert.equal(profile.tools[2].plungeRate, 4500);
assert.equal(profile.tools[3].enabled, true, "T4 is preserved when it shares a SlotDrillTool block");
assert.deepEqual(
  profile.tools.filter((tool) => tool.enabled).map((tool) => tool.toolNumber),
  [3, 4, 5, 10]
);
assert.equal(profile.operationToolingId, ATC_OPERATION_TOOLING_RULES_ID, "a known T4/T5 end-mill pair receives the cabinet operation map");
assert.equal(profile.tools[5].enabled, false, "ball-nose geometry is listed but disabled for the 2D production toolpath");
assert.equal(profile.tools[8].enabled, false, "roundover geometry is listed but disabled for the 2D production toolpath");
var migratedProfile = migrateSettings({
  ...DEFAULT_SETTINGS,
  machineProfiles: [profile],
  activeMachineProfileId: profile.id
}).machineProfiles[0];
assert.equal(migratedProfile.operationToolingId, ATC_OPERATION_TOOLING_RULES_ID, "settings migration preserves the verified T4/T5 operation map");
assert.equal(profile.tools[2].maxStepDown, 0, "do not invent a maximum step-down absent from the source record");
assert.equal(profile.rapidRate, 0, "rapid rate is a machine setting, not a tool parameter");
assert.ok(profile.sourceTdbWarnings?.some((warning) => warning.includes("Ball 19.05: no T1\u2013T12 slot number")));
assert.throws(
  () => parseArtcamTdb(new Uint8Array([1, 2, 3])),
  /not a supported ArtCAM tool database/
);
console.log("PASS ArtCAM TDB: grouped tools, slots, shapes, machining values, units, and safe defaults");
