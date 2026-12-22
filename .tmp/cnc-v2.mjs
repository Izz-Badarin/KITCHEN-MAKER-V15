// tests/cncV2.regression.test.ts
import assert from "node:assert/strict";

// src/lib/atcTools.ts
var ATC_TDB_TOOL_LIBRARY_ID = "atc-tools-tdb-v2";
var CUSTOM_CNC_TOOL_LIBRARY_ID = "custom-cnc-v1";
var ATC_OPERATION_TOOLING_RULES_ID = "atc-t5-clear-t4-cut-configurable-clamp-v5";
var ATC_T4_CUT_TOOL_NUMBER = 4;
var ATC_T5_TOOL_NUMBER = 5;
var ATC_DEFAULT_STEPOVER_PERCENT = 30;
var ATC_MM_PER_SECOND_TO_MM_PER_MINUTE = 60;
var ATC_HINGE_CUP_PREFERRED_TOOL_NUMBER = 15;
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
  if (partClearance >= 4 && partClearance < 5.5) return 4;
  if (partClearance >= 6 && partClearance < 7.5) return 6;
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

// src/lib/nesting.ts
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

// src/lib/camEngine.ts
function partCanonicalKey(part) {
  const role = part.panelKey ? `${part.panelKey}:${part.name}` : part.name;
  return `${part.cabId}::${role}::${part.material}`;
}

// src/lib/cncValidation.ts
function runCncValidation(input) {
  const issues = [];
  const {
    mode,
    profile,
    controller,
    parts,
    selectedPartKeys,
    operationsByPart,
    activeSheet,
    unplacedCount,
    safeZ,
    materialZZero,
    machineHomeX,
    machineHomeY,
    machineParkZ,
    spindleRpmOverride,
    sheetGcodeIssues = [],
    plannedToolOrder,
    hasGeneratedToolpaths,
    hasSimulated,
    resolvedTooling,
    programText,
    isLegacySheetMeta,
    clampFixturesConfigured
  } = input;
  const notVerifiedChecks = [];
  const isBottomZ = (controller === "syntec-atc" || controller === "artcam-atc") && materialZZero !== "top";
  const activeParts = parts.filter((p) => !p.reference && (selectedPartKeys.size === 0 || selectedPartKeys.has(partCanonicalKey(p))));
  if (!activeParts.length) {
    issues.push({
      id: "no-parts-selected",
      code: "PARTS_EMPTY",
      severity: "error",
      title: "No machinable parts selected",
      message: "Select at least one cabinet part in Step 1 before generating toolpaths or exporting CNC code.",
      stepTarget: 1
    });
  }
  if (!profile) {
    issues.push({
      id: "no-machine-profile",
      code: "MACHINE_MISSING",
      severity: "error",
      title: "No CNC machine configured",
      message: "Select or configure a CNC machine profile in Step 2.",
      stepTarget: 2
    });
  } else {
    const workX = profile.workAreaX ?? 1220;
    const workY = profile.workAreaY ?? 3050;
    const workZ = profile.workAreaZ ?? 160;
    const maxRpm = profile.maxSpindleRpm ?? 24e3;
    if (profile.rapidRate <= 0) {
      issues.push({
        id: "machine-rapid-unset",
        code: "MACHINE_RAPID_UNSET",
        severity: "error",
        title: "Machine rapid rate is unset",
        message: `${profile.name} rapid feed rate is 0 mm/min. Open Machine Settings to set a valid rapid rate before exporting.`,
        stepTarget: 2
      });
    }
    const effRpm = spindleRpmOverride ?? profile.spindleSpeed;
    if (!Number.isFinite(effRpm) || effRpm <= 0) {
      issues.push({
        id: "spindle-rpm-invalid",
        code: "SPINDLE_RPM_ZERO",
        severity: "error",
        title: "Spindle RPM must be greater than zero",
        message: "Configure a valid spindle speed in RPM before exporting.",
        stepTarget: 2
      });
    } else if (effRpm > maxRpm) {
      issues.push({
        id: "spindle-rpm-exceeds-max",
        code: "SPINDLE_RPM_LIMIT",
        severity: "error",
        title: "Spindle RPM exceeds machine limit",
        message: `Commanded ${effRpm} RPM exceeds ${profile.name} maximum spindle limit of ${maxRpm} RPM.`,
        stepTarget: 2
      });
    }
    if (controller === "syntec-atc" || controller === "artcam-atc") {
      const homeX = machineHomeX ?? profile.homeX ?? 0;
      const homeY = machineHomeY ?? profile.homeY ?? 3050;
      const parkZ = machineParkZ ?? profile.parkZ ?? 120;
      if (!Number.isFinite(homeX) || !Number.isFinite(homeY)) {
        issues.push({
          id: "syntec-home-invalid",
          code: "SYNTEC_HOME_INVALID",
          severity: "error",
          title: "Invalid Syntec park X/Y coordinates",
          message: "Configure finite Machine Home X and Y coordinates in Machine Setup.",
          stepTarget: 2
        });
      }
      const stockThk = activeSheet?.thickness ?? activeParts[0]?.thickness ?? 18;
      if (isBottomZ && (!Number.isFinite(parkZ) || parkZ <= stockThk)) {
        issues.push({
          id: "syntec-park-z-low",
          code: "SYNTEC_PARK_Z_LOW",
          severity: "error",
          title: "Park Z does not clear stock",
          message: `Bottom-referenced Syntec Park Z (${parkZ}mm) must be higher than material thickness (${stockThk}mm).`,
          stepTarget: 2
        });
      } else if (!isBottomZ && (!Number.isFinite(parkZ) || parkZ <= 0)) {
        issues.push({
          id: "syntec-park-z-low",
          code: "SYNTEC_PARK_Z_LOW",
          severity: "error",
          title: "Park Z does not clear material top",
          message: `Top-referenced Syntec Park Z (${parkZ}mm) must be positive above material top (Z=0).`,
          stepTarget: 2
        });
      }
    }
    if (mode === "nesting" && activeSheet) {
      const fitsDirect = activeSheet.sheetW <= workX + 0.5 && activeSheet.sheetH <= workY + 0.5;
      const fitsRotated = activeSheet.sheetH <= workX + 0.5 && activeSheet.sheetW <= workY + 0.5;
      if (!fitsDirect && !fitsRotated) {
        issues.push({
          id: "sheet-exceeds-bed",
          code: "WORK_AREA_EXCEEDED",
          severity: "error",
          title: "Sheet exceeds machine working envelope",
          message: `Sheet ${activeSheet.sheetW}\xD7${activeSheet.sheetH}mm exceeds ${profile.name} working bed (${workX}\xD7${workY}mm).`,
          stepTarget: 2
        });
      }
      if (isBottomZ && safeZ <= activeSheet.thickness) {
        issues.push({
          id: "safe-z-too-low-sheet",
          code: "SAFE_Z_COLLISION",
          severity: "error",
          title: "Safe Z clearance is below top of stock",
          message: `Bottom-referenced controller (${controller}) requires Safe Z (${safeZ}mm) > sheet thickness (${activeSheet.thickness}mm).`,
          stepTarget: 3
        });
      } else if (!isBottomZ && safeZ <= 0) {
        issues.push({
          id: "safe-z-too-low-sheet",
          code: "SAFE_Z_COLLISION",
          severity: "error",
          title: "Safe Z must be above material top",
          message: `Top-referenced Material Z Zero requires Safe Z (${safeZ}mm) > 0mm.`,
          stepTarget: 3
        });
      }
      if (safeZ > workZ) {
        issues.push({
          id: "safe-z-exceeds-z-travel",
          code: "Z_TRAVEL_EXCEEDED",
          severity: "error",
          title: "Safe Z exceeds machine Z travel",
          message: `Safe Z (${safeZ}mm) exceeds ${profile.name} maximum Z travel (${workZ}mm).`,
          stepTarget: 2
        });
      }
    }
    if (unplacedCount > 0 && mode === "nesting") {
      issues.push({
        id: "unplaced-nested-parts",
        code: "NESTING_UNPLACED",
        severity: "error",
        title: `${unplacedCount} board${unplacedCount === 1 ? "" : "s"} could not fit on sheets`,
        message: "Increase max sheets, unlock constrained parts, or adjust sheet size so every selected part is nested.",
        stepTarget: 1
      });
    }
    const enabledToolNumbers = /* @__PURE__ */ new Set();
    const aggressiveStepdownGroups = /* @__PURE__ */ new Map();
    for (const part of activeParts) {
      const pKey = partCanonicalKey(part);
      const ops = operationsByPart.get(pKey) ?? [];
      const partFitsDirect = part.w <= workX + 0.5 && part.h <= workY + 0.5;
      const partFitsAlongBed = part.h <= workX + 0.5 && part.w <= workY + 0.5;
      if (!partFitsDirect && !partFitsAlongBed) {
        issues.push({
          id: `part-oversize-${pKey}`,
          code: "PART_EXCEEDS_BED",
          severity: "error",
          title: `${part.name} exceeds machine bed`,
          message: `${part.name} (${part.w}\xD7${part.h}mm) does not fit inside ${workX}\xD7${workY}mm working bed.`,
          affectedPartKey: pKey,
          affectedPartName: part.name,
          stepTarget: 2
        });
      }
      if (ops.some((o) => o.outdated)) {
        issues.push({
          id: `part-outdated-${pKey}`,
          code: "GEOMETRY_OUTDATED",
          severity: "warning",
          title: `${part.name} dimensions changed since last setup`,
          message: `Cabinet or panel geometry changed after manual CNC overrides on ${part.name}. Review and regenerate toolpaths in 2. Sequence & Simulate.`,
          affectedPartKey: pKey,
          affectedPartName: part.name,
          stepTarget: 4
        });
      }
      if (mode === "point-to-point") {
        if (isBottomZ && safeZ <= part.thickness) {
          issues.push({
            id: `safe-z-too-low-ptp-${pKey}`,
            code: "SAFE_Z_COLLISION",
            severity: "error",
            title: "Safe Z clearance is below top of part",
            message: `Bottom-referenced controller (${controller}) requires Safe Z (${safeZ}mm) > part thickness (${part.thickness}mm).`,
            affectedPartKey: pKey,
            affectedPartName: part.name,
            stepTarget: 3
          });
        } else if (!isBottomZ && safeZ <= 0) {
          issues.push({
            id: `safe-z-too-low-ptp-${pKey}`,
            code: "SAFE_Z_COLLISION",
            severity: "error",
            title: "Safe Z must be above material top",
            message: `Top-referenced Material Z Zero requires Safe Z (${safeZ}mm) > 0mm.`,
            affectedPartKey: pKey,
            affectedPartName: part.name,
            stepTarget: 3
          });
        }
        if (safeZ > workZ) {
          issues.push({
            id: `safe-z-ptp-${pKey}`,
            code: "Z_TRAVEL_EXCEEDED",
            severity: "error",
            title: "Safe Z exceeds machine Z travel",
            message: `Safe Z (${safeZ}mm) exceeds ${profile.name} maximum Z travel (${workZ}mm).`,
            affectedPartKey: pKey,
            affectedPartName: part.name,
            stepTarget: 2
          });
        }
      }
      for (const op of ops) {
        if (!op.enabled) continue;
        enabledToolNumbers.add(op.toolNumber);
        const tool = profile.tools.find((t) => t.toolNumber === op.toolNumber);
        if (op.type === "drill-edge") {
          const drillUnit = profile.extensionDrillUnit;
          if (!drillUnit?.enabled || !drillUnit.horizontalSpindles.some((s) => s.enabled)) {
            issues.push({
              id: `edge-drill-unsupported-${op.id}`,
              code: "EDGE_DRILL_UNSUPPORTED",
              severity: "error",
              title: `Horizontal edge boring unsupported on ${profile.name}`,
              message: `${part.name} \u2192 ${op.label} requires an enabled Extension Drill Set Unit with horizontal spindles. Switch to the 12-Tool ATC + Extension Drill Unit machine or disable edge boring.`,
              affectedPartKey: pKey,
              affectedPartName: part.name,
              affectedOperationId: op.id,
              stepTarget: 2
            });
          }
        }
        if (!op.drillSpindleId) {
          if (!tool || !tool.enabled) {
            issues.push({
              id: `tool-disabled-${op.id}`,
              code: "TOOL_NOT_ENABLED",
              severity: "error",
              title: `Tool T${op.toolNumber} is disabled or missing`,
              message: `${part.name} \u2192 ${op.label} assigns T${op.toolNumber}, which is not enabled in the active Tool Library.`,
              affectedPartKey: pKey,
              affectedPartName: part.name,
              affectedOperationId: op.id,
              stepTarget: 3
            });
          } else {
            if (!Number.isFinite(tool.diameter) || tool.diameter <= 0) {
              issues.push({
                id: `tool-dia-zero-${op.id}`,
                code: "TOOL_DIAMETER_INVALID",
                severity: "error",
                title: `Tool T${op.toolNumber} has invalid diameter`,
                message: `Configure a positive diameter for T${tool.toolNumber} (${tool.name}).`,
                affectedPartKey: pKey,
                affectedPartName: part.name,
                affectedOperationId: op.id,
                stepTarget: 3
              });
            }
            if (!Number.isFinite(op.stepDown) || op.stepDown <= 0) {
              issues.push({
                id: `stepdown-zero-${op.id}`,
                code: "STEPDOWN_INVALID",
                severity: "error",
                title: `Invalid step-down on ${op.label}`,
                message: `Set step-down > 0 mm for T${op.toolNumber} on ${part.name}.`,
                affectedPartKey: pKey,
                affectedPartName: part.name,
                affectedOperationId: op.id,
                stepTarget: 3
              });
            }
            if (tool.cuttingLength && op.depth > tool.cuttingLength + 0.5) {
              issues.push({
                id: `tool-reach-${op.id}`,
                code: "TOOL_CUTTING_LENGTH",
                severity: "error",
                title: `Cut depth exceeds tool flute length`,
                message: `${op.label} depth (${op.depth.toFixed(1)}mm) exceeds T${tool.toolNumber} cutting length (${tool.cuttingLength}mm).`,
                affectedPartKey: pKey,
                affectedPartName: part.name,
                affectedOperationId: op.id,
                stepTarget: 3
              });
            }
            if (op.type === "groove" && tool.diameter > (op.grooveWidth ?? op.diameter) + 0.1) {
              issues.push({
                id: `groove-tool-too-wide-${op.id}`,
                code: "TOOL_TOO_LARGE",
                severity: "error",
                title: `Cutter wider than groove width`,
                message: `T${tool.toolNumber} (\xD8${tool.diameter}mm) is wider than groove width (${op.grooveWidth ?? op.diameter}mm) on ${part.name}.`,
                affectedPartKey: pKey,
                affectedPartName: part.name,
                affectedOperationId: op.id,
                stepTarget: 3
              });
            }
            if (tool.compatibleMaterials?.length && !tool.compatibleMaterials.includes(part.material)) {
              issues.push({
                id: `tool-mat-mismatch-${op.id}`,
                code: "MATERIAL_INCOMPATIBLE",
                severity: "warning",
                title: `Tool material compatibility warning`,
                message: `T${tool.toolNumber} (${tool.name}) is not marked compatible with ${part.material.toUpperCase()} on ${part.name}.`,
                affectedPartKey: pKey,
                affectedPartName: part.name,
                affectedOperationId: op.id,
                stepTarget: 3
              });
            }
          }
        }
        if (op.type !== "drill-edge" && op.depth > part.thickness + 1.5) {
          issues.push({
            id: `depth-excessive-${op.id}`,
            code: "DEPTH_EXCEEDS_STOCK",
            severity: "error",
            title: `Excessive cutting depth on ${part.name}`,
            message: `${op.label} cutting depth (${op.depth.toFixed(1)}mm) exceeds panel thickness (${part.thickness}mm) by more than 1.5mm spoilboard tolerance.`,
            affectedPartKey: pKey,
            affectedPartName: part.name,
            affectedOperationId: op.id,
            stepTarget: 3
          });
        } else if (op.type !== "drill-edge" && op.type !== "profile" && op.type !== "cutout" && op.type !== "drill-through" && op.depth >= part.thickness) {
          issues.push({
            id: `blind-breakthrough-${op.id}`,
            code: "BLIND_OP_BREAKTHROUGH",
            severity: "warning",
            title: `Blind operation reaches full panel thickness`,
            message: `${op.label} depth (${op.depth.toFixed(1)}mm) will cut completely through ${part.thickness}mm ${part.name}.`,
            affectedPartKey: pKey,
            affectedPartName: part.name,
            affectedOperationId: op.id,
            stepTarget: 3
          });
        }
        const assignedTool = profile.tools.find((t) => t.toolNumber === op.toolNumber);
        const isDrillTool = Boolean(op.drillSpindleId) || assignedTool?.kind === "drill";
        if (!isDrillTool && op.type !== "drill-edge" && op.stepDown > op.diameter * 2.5 && op.diameter > 0) {
          const gKey = `${op.toolNumber}:${op.type}:${op.stepDown}:${op.diameter}`;
          const existing = aggressiveStepdownGroups.get(gKey);
          if (existing) {
            existing.count += 1;
          } else {
            aggressiveStepdownGroups.set(gKey, {
              toolNumber: op.toolNumber,
              opType: op.type,
              stepDown: op.stepDown,
              diameter: op.diameter,
              count: 1,
              sampleOp: op,
              samplePartKey: pKey,
              samplePartName: part.name
            });
          }
        }
      }
    }
    for (const grp of aggressiveStepdownGroups.values()) {
      issues.push({
        id: `aggressive-stepdown-T${grp.toolNumber}-${grp.opType}`,
        code: "AGGRESSIVE_STEPDOWN",
        severity: "warning",
        title: grp.count > 1 ? `Aggressive step-down ratio (${grp.count} operations on T${grp.toolNumber})` : `Aggressive step-down ratio`,
        message: `${grp.sampleOp.label}${grp.count > 1 ? ` and ${grp.count - 1} similar` : ""} step-down (${grp.stepDown}mm) exceeds 2.5\xD7 cutter diameter (\xD8${grp.diameter}mm). Consider smaller passes.`,
        affectedPartKey: grp.samplePartKey,
        affectedPartName: grp.samplePartName,
        affectedOperationId: grp.sampleOp.id,
        stepTarget: 3
      });
    }
    if (controller === "syntec-atc" || controller === "artcam-atc") {
      const runtimeTools = plannedToolOrder && plannedToolOrder.length > 0 ? [...new Set(plannedToolOrder)] : Array.from(enabledToolNumbers).sort((a, b) => a - b);
      if (runtimeTools.length > 1) {
        const list = runtimeTools.map((n) => `T${n}`).join(" \u2192 ");
        const multiToolConfirmed = profile.verificationMap?.multiToolSequence === "confirmed";
        if (multiToolConfirmed) {
          issues.push({
            id: "syntec-multitool-confirmed",
            code: "SYNTEC_MULTITOOL_CONFIRMED",
            severity: "info",
            title: `Multi-tool ATC sequence (${list}) marked verified by operator on ${profile.name}`,
            message: "You confirmed multi-tool tool-changes on this machine profile. Still verify tool offsets and dry-run after any tool library or ATC slot changes.",
            stepTarget: 2
          });
        } else {
          issues.push({
            id: "syntec-multitool-unverified",
            code: "SYNTEC_MULTITOOL_UNVERIFIED",
            severity: "warning",
            title: `Multi-tool ATC sequence (${list}) is configured but unverified on ${profile.name}`,
            message: "Real machine file K4.TXT exercised single-tool T4 only. The TOOLCHANGE block (G0 Z / M5 / G49 / T / G43 H / G0 home / M3) comes from PostP config; dry-run above spoilboard before running unattended.",
            stepTarget: 2
          });
        }
      }
      if (profile.verificationMap) {
        const unverifiedKeys = Object.entries(profile.verificationMap).filter(([, level]) => level === "unverified").map(([key]) => key);
        if (unverifiedKeys.length > 0) {
          issues.push({
            id: "syntec-specs-unverified",
            code: "SYNTEC_SPECS_UNVERIFIED",
            severity: "info",
            title: `${unverifiedKeys.length} physical Syntec E60 spec${unverifiedKeys.length === 1 ? "" : "s"} unverified`,
            message: `Parameters marked unverified (${unverifiedKeys.join(", ")}) should be confirmed against your Syntec E60 controller & table in Machine Setup Wizard.`,
            stepTarget: 2
          });
        }
      }
    }
  }
  sheetGcodeIssues.forEach((msg, i) => {
    issues.push({
      id: `sheet-gcode-issue-${i}`,
      code: "POST_CHECK",
      severity: "error",
      title: "Toolpath / Post-Processor Safety Blocker",
      message: msg,
      stepTarget: 5
    });
  });
  if (resolvedTooling?.missingRequiredTool) {
    issues.push({
      id: "required-tool-missing",
      code: "REQUIRED_TOOL_MISSING",
      severity: "error",
      title: resolvedTooling.requiredBitMm ? `Required \xD8${resolvedTooling.requiredBitMm}mm ATC tool unavailable` : "Required custom ATC tool unavailable",
      message: resolvedTooling.missingToolReason ?? `The required cutter is missing or disabled in ${profile?.name ?? "the active machine profile"}. Export is blocked \u2014 no substitute bit was selected.`,
      stepTarget: 2
    });
  }
  if (resolvedTooling?.incompatibleTools?.length) {
    resolvedTooling.incompatibleTools.forEach((msg, idx) => {
      issues.push({
        id: `required-tool-incompatible-${idx}`,
        code: "REQUIRED_TOOL_INCOMPATIBLE",
        severity: "error",
        title: "Incompatible cutting tool assigned",
        message: msg,
        stepTarget: 2
      });
    });
  }
  if (isLegacySheetMeta) {
    issues.push({
      id: "legacy-sheet-meta",
      code: "LEGACY_SHEET_META",
      severity: "warning",
      title: "Legacy sheet metadata \u2014 review recommended",
      message: "This sheet was saved before per-sheet bit/margin manufacturing records existed. Re-run nesting or confirm bit, gap, and margin before cutting.",
      stepTarget: 3
    });
  }
  if (programText && programText.trim().length > 0) {
    const lines = programText.split(/\r?\n/);
    const unsupported = [];
    for (const raw of lines) {
      const line = raw.replace(/\(.*?\)|;.*$/g, "").trim().toUpperCase();
      if (!line || line === "%" || /^N\d+$/.test(line)) continue;
      if (controller === "grbl") {
        if (/\b(M0?6|G43|G8[1-9])\b/.test(line)) {
          unsupported.push(line.slice(0, 48));
        }
      }
      if (/\b(G999|M999)\b/.test(line)) {
        unsupported.push(line.slice(0, 48));
      }
      if (unsupported.length >= 3) break;
    }
    if (unsupported.length > 0) {
      issues.push({
        id: "unsupported-gcode-commands",
        code: "UNSUPPORTED_GCODE_CMD",
        severity: controller === "grbl" ? "error" : "warning",
        title: `Unsupported ${controller.toUpperCase()} command${unsupported.length === 1 ? "" : "s"} detected`,
        message: `Generated program contains command(s) not verified for ${controller}: ${unsupported.join(" | ")}.`,
        stepTarget: 6
      });
    }
  }
  if (!clampFixturesConfigured) {
    notVerifiedChecks.push({
      id: "nv-physical-clamps",
      label: "Physical clamp & pod collisions",
      reason: "No physical clamp/fixture geometry modeled \u2014 verify hold-down positions on the machine bed."
    });
  }
  const activeCut = resolvedTooling?.cutTool;
  if (activeCut && (!activeCut.cuttingLength || activeCut.cuttingLength <= 0)) {
    notVerifiedChecks.push({
      id: "nv-tool-flute-length",
      label: `T${activeCut.toolNumber} cutting flute length`,
      reason: "Flute length is unset in the Tool Library \u2014 confirm bit clears full stock thickness."
    });
  }
  notVerifiedChecks.push({
    id: "nv-controller-runtime",
    label: "Live controller motion & collet runout",
    reason: "Digital preview parses geometry/G-code only; run a controlled dry-run on the physical router before production."
  });
  if (profile && (!profile.workAreaX || !profile.workAreaY || !profile.workAreaZ)) {
    notVerifiedChecks.push({
      id: "nv-travel-limits",
      label: "Physical machine travel envelope",
      reason: "One or more machine axis travel limits are unset in Machine Settings."
    });
  }
  if (!hasGeneratedToolpaths && activeParts.length > 0) {
    issues.push({
      id: "info-generate-pending",
      code: "TOOLPATHS_PENDING",
      severity: "info",
      title: "Toolpath generation pending",
      message: "Open 2. Sequence & Simulate to generate and inspect multi-pass toolpaths.",
      stepTarget: 4
    });
  } else if (!hasSimulated && activeParts.length > 0) {
    issues.push({
      id: "info-sim-unrun",
      code: "SIMULATION_PENDING",
      severity: "info",
      title: "Simulation preview not yet played",
      message: "Run 2. Sequence & Simulate to visually inspect cut sequence, rapid heights, and boring operations before exporting.",
      stepTarget: 5
    });
  }
  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");
  const infos = issues.filter((i) => i.severity === "info");
  return {
    issues,
    errors,
    warnings,
    infos,
    notVerifiedChecks,
    canExport: errors.length === 0 && activeParts.length > 0,
    verifiedAtIso: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function computeCncRevisionHash(payload) {
  const str = JSON.stringify(payload);
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}
function buildSheetManufacturingRecord(params) {
  const {
    sheet,
    controller,
    profile,
    resolvedTooling,
    effectiveGapMm,
    effectiveMarginMm,
    validationReport,
    revisionHash
  } = params;
  const errorCount = validationReport.errors.length;
  const warningCount = validationReport.warnings.length;
  const validationStatus = errorCount > 0 ? "red" : warningCount > 0 ? "amber" : "green";
  const utilPct = Number(((sheet.util <= 1 ? sheet.util * 100 : sheet.util) || 0).toFixed(1));
  return {
    sheetIndex: sheet.index,
    sheetNumber: sheet.index + 1,
    material: sheet.material,
    thicknessMm: sheet.thickness,
    sheetW: sheet.sheetW,
    sheetH: sheet.sheetH,
    partCount: sheet.placed.length,
    utilizationPct: utilPct,
    recommendedCutBitMm: sheet.recommendedCutBitMm ?? resolvedTooling.requiredBitMm ?? null,
    actualToolNumber: resolvedTooling.cutTool?.toolNumber ?? null,
    actualToolDiameterMm: resolvedTooling.cutTool?.diameter ?? null,
    effectiveGapMm,
    effectiveMarginMm,
    headroomX: Boolean(sheet.headroomX),
    headroomY: Boolean(sheet.headroomY),
    bitDecisionReason: sheet.bitDecisionReason ?? "",
    missingRequiredTool: resolvedTooling.missingRequiredTool,
    incompatibleTools: [...resolvedTooling.incompatibleTools],
    validationStatus,
    errorCount,
    warningCount,
    notVerifiedCount: validationReport.notVerifiedChecks.length,
    controller,
    machineProfileId: profile?.id ?? null,
    machineProfileName: profile?.name ?? null,
    revisionHash,
    generatedAtIso: (/* @__PURE__ */ new Date()).toISOString()
  };
}

// tests/cncV2.regression.test.ts
function makeProfile(overrides) {
  const base = createSyntecE60AtcPreset();
  return {
    ...base,
    ...overrides,
    tools: overrides?.tools ?? base.tools.map((t) => ({ ...t }))
  };
}
function makePart(name, w, h) {
  return {
    cabId: "c1",
    cabName: "Base 1",
    name,
    material: "plywood",
    thickness: 18,
    w,
    h,
    qty: 1,
    grain: false,
    band: { top: false, bottom: false, left: false, right: false },
    holes: [],
    grooves: []
  };
}
function makeSheet(index, recommendedCutBitMm) {
  const p = makePart(`Side-${index}`, 500, 700);
  return {
    index,
    material: "plywood",
    matId: null,
    thickness: 18,
    sheetW: 1220,
    sheetH: 2440,
    util: 0.72,
    placed: [{ part: p, x: 10, y: 10, w: p.w, h: p.h, rotated: false }],
    offcuts: [],
    recommendedCutBitMm,
    effectiveGapMm: recommendedCutBitMm === 6 ? 6.01 : 4.01,
    effectiveMarginMm: recommendedCutBitMm === 6 ? 6.01 : 4.01,
    headroomX: recommendedCutBitMm === 6,
    headroomY: false,
    bitDecisionReason: recommendedCutBitMm === 6 ? "sheet-expand-6mm" : "kept-4mm"
  };
}
{
  const profile = makeProfile();
  profile.tools = profile.tools.map(
    (t) => Math.abs(t.diameter - 4) <= 0.15 ? { ...t, enabled: false } : t
  );
  const res = resolveJobTooling(profile, 4.01, "force-4mm", {}, { stockThicknessMm: 18, material: "plywood" });
  assert.equal(res.missingRequiredTool, true, "force-4mm with disabled 4mm tool must report missingRequiredTool");
  assert.equal(res.cutTool, void 0, "must NEVER silently substitute 6mm tool for required 4mm");
  assert.equal(res.requiredBitMm, 4);
  assert.ok(res.missingToolReason?.includes("4mm"), "missingToolReason must name 4mm");
}
{
  const profile = makeProfile();
  profile.tools = profile.tools.map(
    (t) => Math.abs(t.diameter - 6) <= 0.15 ? { ...t, enabled: false } : t
  );
  const res = resolveJobTooling(profile, 6.01, "force-6mm", {}, { stockThicknessMm: 18, material: "plywood" });
  assert.equal(res.missingRequiredTool, true, "force-6mm with disabled 6mm tool must report missingRequiredTool");
  assert.equal(res.cutTool, void 0, "must NEVER silently substitute 4mm tool for required 6mm");
  assert.equal(res.requiredBitMm, 6);
  assert.ok(res.missingToolReason?.includes("6mm"), "missingToolReason must name 6mm");
}
{
  const profile = makeProfile();
  profile.tools = profile.tools.map((t) => t.toolNumber === 7 ? { ...t, enabled: false } : t);
  const res = resolveJobTooling(profile, 6.01, "auto-from-gap", { cutToolNumber: 7 }, { stockThicknessMm: 18, material: "plywood" });
  assert.equal(res.missingRequiredTool, true, "disabled explicit cutToolNumber override must block");
  assert.equal(res.cutTool, void 0, "must NEVER silently substitute another tool for disabled override T7");
}
{
  const profile = makeProfile();
  profile.tools = profile.tools.map(
    (t) => Math.abs(t.diameter - 6) <= 0.15 ? { ...t, enabled: true, cuttingLength: 10 } : t
  );
  const res = resolveJobTooling(profile, 6.01, "force-6mm", {}, { stockThicknessMm: 18, material: "plywood" });
  assert.ok(res.incompatibleTools.length > 0, "cuttingLength 10mm < 18mm stock must flag incompatibleTools");
}
{
  const profile = makeProfile();
  const sheet6 = makeSheet(0, 6);
  const sheet4 = makeSheet(1, 4);
  const settings = {
    ...DEFAULT_SETTINGS,
    cncSimulation: { ...DEFAULT_SETTINGS.cncSimulation, cutBitMode: "auto-from-gap" }
  };
  const p6 = resolveSheetCutParams(sheet6, settings);
  const p4 = resolveSheetCutParams(sheet4, settings);
  assert.equal(p6.bitMm, 6);
  assert.equal(p6.gapMm, 6.01);
  assert.equal(p4.bitMm, 4);
  assert.equal(p4.gapMm, 4.01);
  const t6 = resolveJobTooling(profile, p6.gapMm, "auto-from-gap", {}, { stockThicknessMm: 18, material: "plywood" });
  const t4 = resolveJobTooling(profile, p4.gapMm, "auto-from-gap", {}, { stockThicknessMm: 18, material: "plywood" });
  assert.equal(t6.cutTool?.diameter, 6);
  assert.equal(t4.cutTool?.diameter, 4);
}
{
  const profile = makeProfile();
  profile.tools = profile.tools.map(
    (t) => Math.abs(t.diameter - 6) <= 0.15 ? { ...t, enabled: false } : t
  );
  const sheet = makeSheet(0, 6);
  const missingTooling = resolveJobTooling(profile, 6.01, "auto-from-gap", {}, { stockThicknessMm: 18, material: "plywood" });
  const report = runCncValidation({
    mode: "nesting",
    profile,
    controller: "syntec-atc",
    parts: [sheet.placed[0].part],
    selectedPartKeys: /* @__PURE__ */ new Set(),
    operationsByPart: /* @__PURE__ */ new Map(),
    activeSheet: sheet,
    unplacedCount: 0,
    safeZ: 70,
    hasGeneratedToolpaths: true,
    hasSimulated: true,
    resolvedTooling: missingTooling
  });
  assert.equal(report.canExport, false, "validation report must block export when required tool is missing");
  assert.ok(report.errors.some((e) => e.code === "REQUIRED_TOOL_MISSING"), "must emit REQUIRED_TOOL_MISSING error");
  assert.ok(report.notVerifiedChecks.some((nv) => nv.id === "nv-physical-clamps"), "must disclose unverified physical clamps");
  assert.ok(report.notVerifiedChecks.some((nv) => nv.id === "nv-controller-runtime"), "must disclose unverified live controller motion");
}
{
  const profile = makeProfile();
  const sheet = makeSheet(0, 6);
  const report = runCncValidation({
    mode: "nesting",
    profile,
    controller: "grbl",
    parts: [sheet.placed[0].part],
    selectedPartKeys: /* @__PURE__ */ new Set(),
    operationsByPart: /* @__PURE__ */ new Map(),
    activeSheet: sheet,
    unplacedCount: 0,
    safeZ: 70,
    hasGeneratedToolpaths: true,
    hasSimulated: true,
    programText: "G21\nG90\nT6 M06\nG43 H6 Z20\nG81 X10 Y10 Z-5 R2 F300\nM30\n"
  });
  assert.equal(report.canExport, false, "GRBL must block export when M06/G43/G81 commands appear");
  assert.ok(report.errors.some((e) => e.code === "UNSUPPORTED_GCODE_CMD"), "must emit UNSUPPORTED_GCODE_CMD error");
}
{
  const profile = makeProfile();
  const sheet = makeSheet(0, 6);
  const report = runCncValidation({
    mode: "nesting",
    profile,
    controller: "syntec-atc",
    parts: [sheet.placed[0].part],
    selectedPartKeys: /* @__PURE__ */ new Set(),
    operationsByPart: /* @__PURE__ */ new Map(),
    activeSheet: sheet,
    unplacedCount: 0,
    safeZ: 70,
    hasGeneratedToolpaths: true,
    hasSimulated: true,
    isLegacySheetMeta: true
  });
  assert.ok(report.warnings.some((w) => w.code === "LEGACY_SHEET_META"), "must emit LEGACY_SHEET_META warning");
}
{
  const profile = makeProfile();
  const sheet = makeSheet(0, 6);
  const tooling = resolveJobTooling(profile, 6.01, "auto-from-gap", {}, { stockThicknessMm: 18, material: "plywood" });
  const report = runCncValidation({
    mode: "nesting",
    profile,
    controller: "syntec-atc",
    parts: [sheet.placed[0].part],
    selectedPartKeys: /* @__PURE__ */ new Set(),
    operationsByPart: /* @__PURE__ */ new Map(),
    activeSheet: sheet,
    unplacedCount: 0,
    safeZ: 70,
    hasGeneratedToolpaths: true,
    hasSimulated: true,
    resolvedTooling: tooling
  });
  const h1 = computeCncRevisionHash({ sheet: 0, tool: 6, gap: 6.01 });
  const h2 = computeCncRevisionHash({ sheet: 0, tool: 6, gap: 6.01 });
  const h3 = computeCncRevisionHash({ sheet: 0, tool: 4, gap: 4.01 });
  assert.equal(h1, h2, "revision hash must be deterministic");
  assert.notEqual(h1, h3, "revision hash must change when tool/gap changes");
  const rec = buildSheetManufacturingRecord({
    sheet,
    controller: "syntec-atc",
    profile,
    resolvedTooling: tooling,
    effectiveGapMm: 6.01,
    effectiveMarginMm: 6.01,
    validationReport: report,
    revisionHash: h1
  });
  assert.equal(rec.sheetNumber, 1);
  assert.equal(rec.recommendedCutBitMm, 6);
  assert.equal(rec.actualToolDiameterMm, 6);
  assert.equal(rec.effectiveGapMm, 6.01);
  assert.equal(rec.utilizationPct, 72);
  assert.equal(rec.revisionHash, h1);
}
{
  const unverifiedProfile = makeProfile({
    verificationMap: { multiToolSequence: "unverified" }
  });
  const confirmedProfile = makeProfile({
    verificationMap: { multiToolSequence: "confirmed" }
  });
  const sheet = makeSheet(0, 6);
  const opsMap = /* @__PURE__ */ new Map();
  const unverifiedReport = runCncValidation({
    mode: "nesting",
    profile: unverifiedProfile,
    controller: "syntec-atc",
    parts: [sheet.placed[0].part],
    selectedPartKeys: /* @__PURE__ */ new Set(),
    operationsByPart: opsMap,
    activeSheet: sheet,
    unplacedCount: 0,
    safeZ: 70,
    hasGeneratedToolpaths: true,
    hasSimulated: false,
    plannedToolOrder: [2, 6]
  });
  assert.ok(
    unverifiedReport.warnings.some((w) => w.code === "SYNTEC_MULTITOOL_UNVERIFIED"),
    "unverified machine profile must emit SYNTEC_MULTITOOL_UNVERIFIED warning"
  );
  const simInfo = unverifiedReport.infos.find((i) => i.code === "SIMULATION_PENDING");
  assert.ok(simInfo?.message.includes("2. Sequence & Simulate"), "SIMULATION_PENDING must reference 2. Sequence & Simulate");
  assert.ok(!simInfo?.message.includes("Step 5"), "SIMULATION_PENDING must not reference outdated Step 5");
  const pendingPathsReport = runCncValidation({
    mode: "nesting",
    profile: unverifiedProfile,
    controller: "syntec-atc",
    parts: [sheet.placed[0].part],
    selectedPartKeys: /* @__PURE__ */ new Set(),
    operationsByPart: opsMap,
    activeSheet: sheet,
    unplacedCount: 0,
    safeZ: 70,
    hasGeneratedToolpaths: false,
    hasSimulated: false,
    plannedToolOrder: [2, 6]
  });
  const tpInfo = pendingPathsReport.infos.find((i) => i.code === "TOOLPATHS_PENDING");
  assert.ok(tpInfo?.message.includes("2. Sequence & Simulate"), "TOOLPATHS_PENDING must reference 2. Sequence & Simulate");
  assert.ok(!tpInfo?.message.includes("Step 4"), "TOOLPATHS_PENDING must not reference outdated Step 4");
  const confirmedReport = runCncValidation({
    mode: "nesting",
    profile: confirmedProfile,
    controller: "syntec-atc",
    parts: [sheet.placed[0].part],
    selectedPartKeys: /* @__PURE__ */ new Set(),
    operationsByPart: opsMap,
    activeSheet: sheet,
    unplacedCount: 0,
    safeZ: 70,
    hasGeneratedToolpaths: true,
    hasSimulated: true,
    plannedToolOrder: [2, 6]
  });
  assert.ok(
    !confirmedReport.warnings.some((w) => w.code === "SYNTEC_MULTITOOL_UNVERIFIED"),
    "confirmed machine profile must clear SYNTEC_MULTITOOL_UNVERIFIED warning"
  );
  assert.ok(
    confirmedReport.infos.some((i) => i.code === "SYNTEC_MULTITOOL_CONFIRMED"),
    "confirmed machine profile must retain SYNTEC_MULTITOOL_CONFIRMED info audit note"
  );
}
console.log("PASS cncV2.regression.test.ts: strict tool blocking, incompatible flute check, mixed 4mm/6mm resolution, NOT VERIFIED disclosures, GRBL command blocker, legacy meta warning, manifest/revision hash, updated step wording, and per-machine multi-tool verification toggle");
