"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// tests/preflight.regression.test.ts
var import_strict = __toESM(require("node:assert/strict"), 1);

// src/lib/atcTools.ts
var ATC_TDB_TOOL_LIBRARY_ID = "atc-tools-tdb-v2";
var CUSTOM_CNC_TOOL_LIBRARY_ID = "custom-cnc-v1";
var ATC_OPERATION_TOOLING_RULES_ID = "atc-t5-clear-t4-cut-configurable-clamp-v5";
var ATC_T4_CUT_TOOL_NUMBER = 4;
var ATC_T5_TOOL_NUMBER = 5;
var ATC_DEFAULT_STEPOVER_PERCENT = 30;
var ATC_MM_PER_SECOND_TO_MM_PER_MINUTE = 60;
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
function normalizeSlidePatterns(p) {
  const out = {};
  for (const k of [...AVAILABLE_DRAWER_DEPTHS.map(String), "kitchen"]) {
    const arr = p?.[k];
    out[k] = Array.isArray(arr) && arr.length ? arr.map(Number) : [...DEFAULT_SLIDE_HOLE_PATTERNS[k]];
  }
  return out;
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
function findNearestDrawerDepth(depthMm) {
  const cm = depthMm / 10;
  for (let i = AVAILABLE_DRAWER_DEPTHS.length - 1; i >= 0; i--) if (AVAILABLE_DRAWER_DEPTHS[i] <= cm) return AVAILABLE_DRAWER_DEPTHS[i];
  return AVAILABLE_DRAWER_DEPTHS[0];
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
function validateDrawerProfile(profile) {
  const issues = [];
  for (const lengthCm of profile.lengthsCm) {
    const key = String(lengthCm);
    const maxMm = lengthCm * 10;
    const pattern = profile.parametersByLength?.[key]?.holePatternX ?? profile.holePatterns[key];
    if (!Array.isArray(pattern) || pattern.length === 0) {
      issues.push({ level: "warning", lengthCm, message: `${maxMm}mm slide has no profile hole pattern and will use the project drilling table.` });
      continue;
    }
    const invalid = pattern.filter((position) => !Number.isFinite(position) || position <= 0 || position >= maxMm);
    if (invalid.length) {
      issues.push({ level: "error", lengthCm, message: `${maxMm}mm profile hole positions must be positive and below ${maxMm}mm (${invalid.join(", ")}mm are invalid).` });
    }
    if (new Set(pattern).size !== pattern.length) {
      issues.push({ level: "error", lengthCm, message: `${maxMm}mm profile hole pattern contains duplicate positions.` });
    }
    if (pattern.some((position, index) => index > 0 && position <= pattern[index - 1])) {
      issues.push({ level: "warning", lengthCm, message: `${maxMm}mm profile hole positions are not in increasing order.` });
    }
    const depthOffset = profile.parametersByLength?.[key]?.drawerBoxDepthFix ?? profile.boxDepthFixByLength?.[key] ?? profile.boxDepthFix;
    if (depthOffset !== void 0 && depthOffset >= maxMm) {
      issues.push({ level: "warning", lengthCm, message: `${maxMm}mm box depth offset leaves no usable drawer depth.` });
    }
  }
  for (const key of Object.keys(profile.holePatterns)) {
    if (!profile.lengthsCm.includes(Number(key))) {
      issues.push({ level: "warning", message: `Hole pattern for ${Number(key) * 10}mm is stored but that slide length is not enabled in this profile.` });
    }
  }
  return issues;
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
function profileSignature(p) {
  if (!p) return "";
  const lens = [...p.lengthsCm].sort((a, b) => a - b);
  const pats = lens.map((l) => {
    const key = String(l);
    const pattern = `${l}:${(p.holePatterns[key] ?? []).join(",")}`;
    const back = p.boxBackDeductByLength?.[key];
    const depth = p.boxDepthFixByLength?.[key];
    const legacyDimensions = back === void 0 && depth === void 0 ? "" : `:b${back ?? "-"}:d${depth ?? "-"}`;
    const configured = p.parametersByLength?.[key];
    const parameterDimensions = configured && Object.keys(configured).length ? `:p${JSON.stringify(configured)}` : "";
    return `${pattern}${legacyDimensions}${parameterDimensions}`;
  });
  return `b${p.boxBackDeduct ?? "-"}|d${p.boxDepthFix ?? "-"}|${pats.join("|")}`;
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
function makeCabinet(type, w, h, d, name, settings2 = DEFAULT_SETTINGS, opts) {
  const meta = TYPE_META[type];
  const W = Math.max(40, Math.round(w));
  const H = Math.max(40, Math.round(h));
  const D = Math.max(40, Math.round(d));
  const allowKick = meta.kick;
  const explicitKick = opts?.kickHeight !== void 0 ? Number.isFinite(opts.kickHeight) && opts.kickHeight > 0 ? Math.round(opts.kickHeight * 10) / 10 : 0 : void 0;
  const hasToeKick = allowKick ? explicitKick !== void 0 ? explicitKick > 0 && opts?.hasToeKick !== false : opts?.hasToeKick === true : false;
  const effectiveKick = hasToeKick ? explicitKick ?? settings2.kickHeight : 0;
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
    rows: defaultRows(type, H, W, { ...settings2, kickHeight: effectiveKick }),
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
function validateSettings(settings2) {
  const issues = [];
  const machineProfileIds = /* @__PURE__ */ new Set();
  for (const profile of settings2.machineProfiles ?? []) {
    const usesImportedTdb = profile.toolLibraryId === ATC_TDB_TOOL_LIBRARY_ID || profile.toolLibraryId === ARTCAM_TDB_TOOL_LIBRARY_ID;
    let hasUnsetTdbMachineData = false;
    if (!profile.id || machineProfileIds.has(profile.id)) {
      issues.push({ level: "error", message: "Machine/tool profile ids must be present and unique." });
    }
    machineProfileIds.add(profile.id);
    if (!profile.name.trim()) issues.push({ level: "error", message: "Machine/tool profile names cannot be empty." });
    for (const [label, value] of [
      ["tool diameter", profile.toolDiameter],
      ["maximum step-down", profile.maxStepDown],
      ["cutting feed", profile.feedRate],
      ["plunge feed", profile.plungeRate],
      ["rapid feed", profile.rapidRate]
    ]) {
      if (!Number.isFinite(value) || value <= 0) {
        const unsetTdbValue = usesImportedTdb && label !== "tool diameter" && Number.isFinite(value) && value === 0;
        if (unsetTdbValue) hasUnsetTdbMachineData = true;
        else issues.push({ level: "error", message: `${profile.name}: ${label} must be a finite value greater than zero.` });
      }
    }
    if (!Number.isFinite(profile.spindleSpeed) || profile.spindleSpeed < 0 || profile.spindleSpeedConfigured && profile.spindleSpeed <= 0) {
      issues.push({ level: "error", message: `${profile.name}: spindle speed must be a finite, non-negative value.` });
    }
    const slotCount = profile.toolChangerSlots === 20 || profile.tools.length > 12 ? 20 : 12;
    if (profile.tools.length !== slotCount || new Set(profile.tools.map((tool) => tool.toolNumber)).size !== slotCount) {
      issues.push({
        level: "error",
        message: slotCount === 20 ? `${profile.name}: configure all 20 unique tool slots (T1\u2013T20).` : `${profile.name}: configure all twelve unique tool slots (T1\u2013T12).`
      });
    }
    for (const tool of profile.tools) {
      if (!Number.isInteger(tool.toolNumber) || tool.toolNumber < 1 || tool.toolNumber > slotCount) {
        issues.push({ level: "error", message: `${profile.name}: tool numbers must be from T1 to T${slotCount}.` });
      }
      if (tool.enabled && !tool.name.trim()) issues.push({ level: "error", message: `${profile.name}: enabled T${tool.toolNumber} needs a name.` });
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
            else issues.push({ level: "error", message: `${profile.name} T${tool.toolNumber}: ${label} must be a finite value greater than zero.` });
          }
        }
        if (!Number.isFinite(tool.stepOverPercent) || tool.stepOverPercent <= 0 || tool.stepOverPercent > 100) {
          issues.push({ level: "error", message: `${profile.name} T${tool.toolNumber}: stepover must be greater than zero and at most 100% of cutter diameter.` });
        }
      }
    }
    if (hasUnsetTdbMachineData) {
      issues.push({
        level: "warning",
        message: `${profile.name}: some tool feeds or the rapid rate are still unset; confirm them from the machine before CNC export.`
      });
    }
    if (!profile.tools.some((tool) => tool.toolNumber === profile.activeCutToolNumber && tool.enabled && tool.kind === "router")) {
      issues.push({ level: "error", message: `${profile.name}: active cutting tool must be an enabled router tool.` });
    }
    if (profile.activeDrillToolNumber !== 0 && !profile.tools.some((tool) => tool.toolNumber === profile.activeDrillToolNumber && tool.enabled && tool.kind === "drill")) {
      issues.push({ level: "error", message: `${profile.name}: active drill tool must be enabled and configured as a drill.` });
    }
  }
  if (!(settings2.machineProfiles ?? []).some((profile) => profile.id === settings2.activeMachineProfileId)) {
    issues.push({ level: "error", message: "Select a valid active machine/tool profile." });
  }
  for (const meta of SETTINGS_META) {
    const value = settings2[meta.key];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      issues.push({ level: "error", message: `${meta.label} must be a finite number.` });
    } else if (value < 0) {
      issues.push({ level: "error", message: `${meta.label} cannot be negative.` });
    }
  }
  if (settings2.sheetFullThreshold < 0 || settings2.sheetFullThreshold > 1) {
    issues.push({ level: "error", message: "Sheet full threshold must be between 0 and 1." });
  }
  if (settings2.shelfGapMin > settings2.shelfGapMax) {
    issues.push({ level: "error", message: "Minimum shelf gap cannot exceed maximum shelf gap." });
  }
  if (settings2.shelfGapTarget < settings2.shelfGapMin || settings2.shelfGapTarget > settings2.shelfGapMax) {
    issues.push({ level: "warning", message: "Shelf gap target is outside the configured minimum/maximum range." });
  }
  for (const lengthCm of AVAILABLE_DRAWER_DEPTHS) {
    const key = String(lengthCm);
    const pattern = settings2.slideHolePatterns?.[key];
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
  const kitchenPattern = settings2.slideHolePatterns?.kitchen ?? [];
  const invalidKitchen = kitchenPattern.filter((position) => !Number.isFinite(position) || position <= 0 || position >= 500);
  if (invalidKitchen.length) {
    issues.push({ level: "error", message: `Kitchen slide hole positions must be positive and less than 500mm (${invalidKitchen.join(", ")}mm are invalid).` });
  }
  if (new Set(kitchenPattern).size !== kitchenPattern.length) {
    issues.push({ level: "error", message: "Kitchen slide hole pattern contains duplicate positions." });
  }
  return issues;
}

// src/lib/cabinetGroups.ts
function buildGroupByIdMap(groups) {
  const map = /* @__PURE__ */ new Map();
  if (!groups) return map;
  for (const g of groups) {
    if (g && g.id) map.set(g.id, g);
  }
  return map;
}
function buildGroupNameByCabId(cabs, groups) {
  const out = /* @__PURE__ */ new Map();
  if (!groups || groups.length === 0) return out;
  const byId = buildGroupByIdMap(groups);
  for (const cab of cabs) {
    if (!cab.groupId) continue;
    const grp = byId.get(cab.groupId);
    if (grp) {
      out.set(cab.id, { groupId: grp.id, groupName: grp.name });
    }
  }
  return out;
}
function stampPartGroups(parts, cabs, groups) {
  if (!groups || groups.length === 0) return parts;
  const byCab = buildGroupNameByCabId(cabs, groups);
  if (byCab.size === 0) return parts;
  return parts.map((p) => {
    const info = byCab.get(p.cabId);
    if (!info) return p;
    return { ...p, groupId: info.groupId, groupName: info.groupName };
  });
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
var stackTotal = (c) => stackedHeights(c).reduce((a, h) => a + h, 0);
var bandStr = (b) => [b.top && "T", b.bottom && "B", b.left && "L", b.right && "R"].filter(Boolean).join(",") || "\u2014";
function partId(p) {
  return `${p.cabId}|${p.name}|${Math.round(p.w * 10)}x${Math.round(p.h * 10)}|${p.material}|${p.thickness}|${cutoutSignature(p)}`;
}
function canonicalPartId(p) {
  const a = Math.round(Math.min(p.w, p.h) * 10);
  const b = Math.round(Math.max(p.w, p.h) * 10);
  return `${p.cabId}|${p.name}|${a}x${b}|${p.material}|${p.thickness}|h${p.holes.length}g${p.grooves.length}|${cutoutSignature(p)}`;
}
function partToggleId(p) {
  return p.canonicalId ?? canonicalPartId(p);
}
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
    const part = sides.first ? sides.L : sides.dividerL;
    if (!part) return;
    const divYOff = !sides.first && centerDivY ? Math.max(0, (divBaseHL - part.h) / 2) : 0;
    const rawY = !sides.first && forcedY !== void 0 ? forcedY : sides.first ? y - ySideOff : y - divBaseYL - divYOff;
    const flipX = !sides.first && !!part.band.left && !part.band.right;
    const holeX = flipX ? D - x : x;
    const holeDepth = kind === "slide" ? resolvePositiveSetting(S.slideHoleDepth, 12) : resolvePositiveSetting(S.shelfPinDepth, 12);
    part.holes.push({ x: holeX, y: clamp(rawY, 8, part.h - 8), dia, depth: holeDepth, kind });
    if (kind === "slide") part.drawerSlideFrontEdge = flipX ? "left" : "right";
  };
  const drillRight = (x, y, dia, kind, forcedY) => {
    const part = sides.last ? sides.R : sides.dividerR;
    if (!part) return;
    const divYOff = !sides.last && centerDivY ? Math.max(0, (divBaseHR - part.h) / 2) : 0;
    const rawY = !sides.last && forcedY !== void 0 ? forcedY : sides.last ? y - ySideOff : y - divBaseYR - divYOff;
    const flipX = sides.last || !!part.band.left && !part.band.right;
    const holeX = flipX ? D - x : x;
    const holeDepth = kind === "slide" ? resolvePositiveSetting(S.slideHoleDepth, 12) : resolvePositiveSetting(S.shelfPinDepth, 12);
    part.holes.push({ x: holeX, y: clamp(rawY, 8, part.h - 8), dia, depth: holeDepth, kind });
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
function applyGrain(parts, S, ov = {}) {
  return parts.map((p) => {
    const id = partId(p);
    const cid = canonicalPartId(p);
    const locked = id in ov ? ov[id] : cid in ov ? ov[cid] : S.grainLock ? true : p.grain;
    return { ...p, grain: locked };
  });
}
function applyManualRotation(parts, rot = {}) {
  if (!rot || Object.keys(rot).length === 0) return parts;
  return parts.map((p) => rot[canonicalPartId(p)] ? rotatePartManual(p) : p);
}
function generatePanelParts(panels, S) {
  const out = [];
  const usedNumbers = /* @__PURE__ */ new Set();
  for (const pn of panels ?? []) {
    if (!pn || !(pn.w > 0) || !(pn.h > 0)) continue;
    const mat = pn.material ?? "plywood";
    const autoThk = mat === "mdf" ? S.mdfThk : mat === "back" ? S.backThk : S.bodyThk;
    const thk = pn.thk > 0 ? Math.round(pn.thk * 10) / 10 : autoThk;
    const finish = mat === "mdf" ? pn.finish ?? S.mdfFinish : "white";
    const grain = pn.grain ?? (mat === "plywood" ? plyMaterialById(S, pn.matId ?? null).solid !== true : finish === "oak");
    const baseName = (pn.name || "Panel").trim() || "Panel";
    let numLabel = "";
    const n = Math.round(pn.number ?? 0);
    if (Number.isFinite(n) && n > 0) {
      let label = `P${n}`;
      for (let i = 0; usedNumbers.has(label); i++) label = `P${n}-${String.fromCharCode(65 + i)}`;
      usedNumbers.add(label);
      numLabel = label;
    }
    const pack = Math.max(1, Math.round(pn.pack ?? 1));
    const rawIsPoly = pn.shape === "poly" && Array.isArray(pn.outline) && pn.outline.length >= 3;
    const normPoly = rawIsPoly ? normalizeOutline(pn.outline) : null;
    const finalW = normPoly && normPoly.w > 0 ? normPoly.w : pn.w;
    const finalH = normPoly && normPoly.d > 0 ? normPoly.d : pn.h;
    const shapeNote = normPoly ? ` \xB7 custom polygon (${normPoly.outline.length} sides)` : "";
    const note = (mat === "mdf" ? `raw panel \xB7 MDF ${thk}mm \xB7 ${finish === "oak" ? "oak \xB7 banding: LWLW" : "white \xB7 no banding"}` : mat === "back" ? `raw panel \xB7 veneer ${thk}mm` : `raw panel \xB7 plywood ${thk}mm \xB7 banding: LWLW`) + shapeNote;
    out.push({
      cabId: `panel:${pn.id}`,
      cabName: "Panel",
      name: numLabel ? `${numLabel} \xB7 ${baseName}` : baseName,
      w: Math.max(5, Math.round(finalW * 10) / 10),
      h: Math.max(5, Math.round(finalH * 10) / 10),
      qty: pack,
      material: mat,
      thickness: thk,
      // Resolve plywood & back material id through the library so extra panels with
      // the same material & thickness always merge into the existing sheet pool.
      matId: mat === "plywood" || mat === "back" ? plyMaterialById(S, pn.matId ?? null).id : void 0,
      band: mat === "plywood" ? { top: true, bottom: true, left: true, right: true } : mat === "mdf" ? mdfBand(S, finish) : {},
      holes: [],
      grooves: [],
      shape: normPoly ? "poly" : "rect",
      outline: normPoly ? normPoly.outline : [],
      grain,
      note: pack > 1 ? `${note} \xB7 pack \xD7${pack}` : note
    });
  }
  return out;
}
var CUT_LIST_SLIDE_GROOVE_OVERHANG_MM = 3;
function applySizeOverrideToPart(p, so) {
  const origW = p.w;
  const origH = p.h;
  const newW = so.w;
  const newH = so.h;
  const dw = newW - origW;
  const dh = newH - origH;
  let nextGrooves = p.grooves;
  let nextSlideLen = p.drawerSlideLengthMm;
  const isDrawerSide = typeof p.drawerSlideLengthMm === "number" && p.drawerSlideLengthMm > 0 && p.grooves.some((g) => g.kind !== "slot");
  if (isDrawerSide) {
    const sampleGroove = p.grooves.find((g) => g.kind !== "slot");
    const horizontal = p.drawerSlideAxis ? p.drawerSlideAxis === "x" : Math.abs(sampleGroove.x2 - sampleGroove.x1) >= Math.abs(sampleGroove.y2 - sampleGroove.y1);
    const slideChanged = horizontal ? Math.abs(dw) > 0.01 : Math.abs(dh) > 0.01;
    if (slideChanged) {
      const targetLen = horizontal ? newW : newH;
      const overhangMm = typeof p.drawerSlideGrooveOverhangMm === "number" && Number.isFinite(p.drawerSlideGrooveOverhangMm) && p.drawerSlideGrooveOverhangMm >= 0 ? p.drawerSlideGrooveOverhangMm : CUT_LIST_SLIDE_GROOVE_OVERHANG_MM;
      nextSlideLen = targetLen;
      nextGrooves = p.grooves.map((g) => {
        if (g.kind === "slot") return g;
        if (horizontal) {
          const shiftY = Math.abs(dh) > 0.01 && (g.y1 + g.y2) / 2 > origH / 2 ? dh : 0;
          return {
            ...g,
            x1: -overhangMm,
            x2: targetLen + overhangMm,
            y1: g.y1 + shiftY,
            y2: g.y2 + shiftY
          };
        }
        const shiftX = Math.abs(dw) > 0.01 && (g.x1 + g.x2) / 2 > origW / 2 ? dw : 0;
        return {
          ...g,
          x1: g.x1 + shiftX,
          x2: g.x2 + shiftX,
          y1: -overhangMm,
          y2: targetLen + overhangMm
        };
      });
    }
  }
  let nextHoles = p.holes;
  if ((Math.abs(dw) > 0.01 || Math.abs(dh) > 0.01) && p.holes.length > 0) {
    nextHoles = p.holes.map((h) => {
      const nx = Math.abs(dw) > 0.01 && h.x > origW / 2 ? Math.max(0, Math.min(newW, h.x + dw)) : h.x;
      const ny = Math.abs(dh) > 0.01 && h.y > origH / 2 ? Math.max(0, Math.min(newH, h.y + dh)) : h.y;
      return nx === h.x && ny === h.y ? h : { ...h, x: nx, y: ny };
    });
  }
  return {
    ...p,
    w: newW,
    h: newH,
    grooves: nextGrooves,
    holes: nextHoles,
    ...nextSlideLen !== void 0 ? { drawerSlideLengthMm: nextSlideLen } : {},
    sizeOverride: { w: newW, h: newH }
  };
}
function allParts(cabs, S, ov = {}, panels = [], rot = {}, skip = {}, size = {}, cutList = {}, cabinetGroups) {
  const panelParts = generatePanelParts(panels, S).map(rotatePartOnce);
  const rotated = cabs.flatMap((c) => generateCabinetParts(c, S)).map(rotatePartOnce);
  const outRaw = applyGrain(applyManualRotation([...panelParts, ...rotated], rot), S, ov);
  const tapeThk = S.edgeBandDeductionEnabled === true && typeof S.edgeBandThicknessMm === "number" && Number.isFinite(S.edgeBandThicknessMm) && S.edgeBandThicknessMm > 0 ? Math.min(5, S.edgeBandThicknessMm) : 0;
  const outDed = tapeThk <= 0 ? outRaw : outRaw.map((p) => {
    const deductW = (p.band.left ? tapeThk : 0) + (p.band.right ? tapeThk : 0);
    const deductH = (p.band.top ? tapeThk : 0) + (p.band.bottom ? tapeThk : 0);
    if (deductW <= 0 && deductH <= 0) return p;
    const nw = Math.max(10, Math.round((p.w - deductW) * 100) / 100);
    const nh = Math.max(10, Math.round((p.h - deductH) * 100) / 100);
    const tag = ` \xB7 cut \u2212${deductW > 0 ? `${Math.round(deductW * 10) / 10}W` : ""}${deductW > 0 && deductH > 0 ? "/" : ""}${deductH > 0 ? `${Math.round(deductH * 10) / 10}H` : ""} tape`;
    return { ...p, w: nw, h: nh, note: `${p.note}${tag}` };
  });
  const out = cabinetGroups && cabinetGroups.length > 0 ? stampPartGroups(outDed, cabs, cabinetGroups) : outDed;
  if (Object.keys(skip).length === 0 && Object.keys(size).length === 0 && Object.keys(cutList).length === 0) return out;
  return out.map((p) => {
    let q = { ...p, canonicalId: canonicalPartId(p) };
    const cid = partToggleId(q);
    if (skip[cid]) q = { ...q, skipNest: true };
    const so = size[cid];
    if (so && Number.isFinite(so.w) && so.w > 0 && Number.isFinite(so.h) && so.h > 0) {
      q = applySizeOverrideToPart(q, so);
    }
    const cut = cutList[cid];
    if (cut) {
      q = {
        ...q,
        ...cut.number !== void 0 ? { partNumber: cut.number } : {},
        ...Number.isFinite(cut.qty) ? { qty: Math.max(1, Math.round(cut.qty)) } : {}
      };
    }
    return q;
  });
}
function allPartsMerged(cabs, S, ov = {}, panels = [], rot = {}, skip = {}, size = {}, cutList = {}, cabinetGroups) {
  const merged = mergePieces(allParts(cabs, S, ov, panels, rot, skip, size, {}, cabinetGroups));
  if (Object.keys(skip).length === 0 && Object.keys(cutList).length === 0) return merged;
  return merged.map((p) => {
    let q = p;
    const cid = partToggleId(p);
    if (skip[cid]) q = { ...q, skipNest: true };
    const cut = cutList[cid];
    if (cut) {
      q = {
        ...q,
        ...cut.number !== void 0 ? { partNumber: cut.number } : {},
        ...Number.isFinite(cut.qty) ? { qty: Math.max(1, Math.round(cut.qty)) } : {}
      };
    }
    return q;
  });
}
function validateCabinet(c, S) {
  const out = [];
  const cabS = resolveCabinetShelfSettings(c, S);
  const BH = boxHeight(c, S);
  const sum = c.rows.reduce((a, r) => a + r.h, 0);
  if (stackOn(c)) {
    const heights = stackedHeights(c);
    if (Math.abs(stackTotal(c) - c.height) > 0.5)
      out.push({ level: "err", msg: `Boxes \u03A3 ${Math.round(stackTotal(c))}mm \u2260 cabinet height ${Math.round(c.height)}mm` });
    heights.forEach((bh, bi) => {
      const bsum = c.rows.filter((r) => (r.box ?? 0) === bi).reduce((a, r) => a + r.h, 0);
      const target = bi === 0 ? bh - kickH(c, S) : bh;
      if (Math.abs(bsum - target) > 0.5)
        out.push({
          level: "err",
          msg: `Box ${bi + 1}: rows \u03A3 ${Math.round(bsum)}mm \u2260 box ${Math.round(target)}mm = ${Math.round(Math.abs(target - bsum))}mm ${bsum < target ? "missing" : "over"}`
        });
    });
    if (c.rows.some((r) => (r.box ?? 0) >= heights.length))
      out.push({ level: "err", msg: "A row is assigned to a box that no longer exists" });
  } else if (Math.abs(sum - BH) > 0.5) {
    const diff = Math.round(Math.abs(BH - sum));
    const dir = sum < BH ? "missing" : "over";
    out.push({ level: "err", msg: `Row heights \u03A3 ${Math.round(sum)}mm \u2260 box height ${Math.round(BH)}mm = ${diff}mm ${dir}` });
  }
  if (c.width <= 0 || c.height <= 0) out.push({ level: "err", msg: "Dimensions must be greater than zero" });
  if (c.depth < 50) out.push({ level: "err", msg: "Cabinet depth must be at least 50mm" });
  if (c.rows.length === 0) out.push({ level: "warn", msg: "No rows defined \u2014 empty carcass" });
  if (stackOn(c) && isCorner(c.type))
    out.push({ level: "err", msg: "Stacked boxes are not supported on corner cabinets" });
  else if (stackOn(c) && isNotched(c.type))
    out.push({ level: "warn", msg: "Stacked boxes drop the L/C side notch \u2014 use one box" });
  if (isNotched(c.type)) {
    if (c.type === "L" && (c.lCutW <= 0 || c.lCutH <= 0)) out.push({ level: "warn", msg: "L notch is zero \u2014 panel will be a plain rectangle" });
    if (c.type === "C" && c.cCutOffsetFromBottom + c.cCutMidH > BH - c.cCutTopH)
      out.push({ level: "warn", msg: "C mid notch overlaps the top notch \u2014 it will be clipped" });
  }
  if ((c.slot ?? "none") !== "none" && (isCorner(c.type) || isNotched(c.type)))
    out.push({ level: "warn", msg: "Linear slot is skipped on corner / notched side panels" });
  c.rows.forEach((r, i) => {
    const lays = columnLayout(c, r, S);
    const used = lays.reduce((a, l) => a + l.w, 0) + Math.max(0, lays.length - 1) * S.bodyThk;
    if (lays.length > 1 && used > c.width - 2 * S.bodyThk + 1)
      out.push({ level: "err", msg: `Row ${i + 1}: columns \u03A3 ${Math.round(used)}mm exceed inner width ${Math.round(c.width - 2 * S.bodyThk)}mm` });
    lays.forEach((lay, ci) => {
      const col = lay.col;
      const label = lays.length > 1 ? `Row ${i + 1} col ${ci + 1}` : `Row ${i + 1}`;
      const faceW = lays.length === 1 ? c.width : columnFaceWidth(c, lay, S);
      if (isNarrowEmptyCabinet(c)) return;
      if (columnHasDrawers(col)) {
        const fh = col.drawers.reduce((a, d) => a + d.frontHeight, 0);
        if (Math.abs(fh - r.h) > 20) out.push({ level: "warn", msg: `${label}: drawer fronts \u03A3${Math.round(fh)}mm vs row ${Math.round(r.h)}mm` });
        col.drawers.forEach((d, di) => {
          if (d.slideDepthCm * 10 > c.depth) out.push({ level: "warn", msg: `${label}: ${d.slideDepthCm * 10}mm slide deeper than cabinet (${c.depth}mm)` });
          if (d.profileId) {
            const prof = drawerProfileOf(d, S);
            const lengthCm = Math.round(d.slideDepthCm);
            const profileIssues = validateDrawerProfile(prof).filter((issue) => issue.lengthCm === lengthCm);
            for (const issue of profileIssues) {
              out.push({
                level: issue.level === "error" ? "err" : "warn",
                msg: `${label}: drawer ${di + 1} \u2014 ${prof.brand} ${prof.model}: ${issue.message}`
              });
            }
            if (!prof.verified) {
              out.push({ level: "warn", msg: `${label}: drawer ${di + 1} uses UNVERIFIED profile "${prof.brand} ${prof.model}" \u2014 verify against the manufacturer drawing` });
            }
            const live = S.drawerProfiles?.find((p) => p.id === d.profileId);
            if (d.pinnedProfileSig && live && d.pinnedProfileSig !== profileSignature(live)) {
              out.push({ level: "warn", msg: `${label}: drawer ${di + 1} \u2014 library profile "${prof.brand} ${prof.model}" changed since assignment; this drawer now uses the updated configuration.` });
            }
          }
        });
        {
          const Dv = effectiveCarcassDepth(c, S);
          const bkV = drawerBank(col, r.h, S);
          col.drawers.forEach((d, di) => {
            const drawerSettings = drawerSettingsFor(d, S, c.isKitchen, c);
            const pat = resolveSlidePatternX(d, c.isKitchen, drawerSettings, c);
            const bad = pat.filter((v) => !Number.isFinite(v) || v < 0);
            if (bad.length) out.push({ level: "warn", msg: `${label}: drawer ${di + 1} slide-hole X has invalid values (${bad.join(", ")}) \u2014 check Settings \u2192 Drilling` });
            const maxX = Math.max(...pat);
            if (Number.isFinite(maxX) && maxX > Dv) out.push({ level: "warn", msg: `${label}: drawer ${di + 1} slide-hole X ${maxX}mm exceeds carcass depth ${Math.round(Dv)}mm \u2014 holes would miss the panel` });
            const hy = bkV.y + effectiveDrawerHoleY(d, col.drawers, c.isKitchen, di, S, c);
            if (hy > r.h - 12) out.push({ level: "warn", msg: `${label}: drawer ${di + 1} slide holes at Y ${Math.round(hy)}mm fall outside the row (${Math.round(r.h)}mm)` });
          });
        }
        if (findNearestDrawerDepth(c.depth) < 25) out.push({ level: "warn", msg: `${label}: too shallow for any slide` });
      } else if (col.door && !col.fixed) {
        const { w: dw, h: dh } = doorDims(faceW, r.h, col.door, S);
        if (dw < 130) out.push({ level: "warn", msg: `${label}: door leaf ${Math.round(dw)}mm wide (too narrow)` });
        if (dw > 620) out.push({ level: "warn", msg: `${label}: door leaf ${Math.round(dw)}mm wide (consider double)` });
        if (col.door.material === "mdf") {
          const maxMdfLong = Math.max(S.materialSheets?.mdf?.w ?? 1220, S.materialSheets?.mdf?.h ?? 3050, 3050) - 2 * Math.max(0, S.sheetMargin || 0);
          const maxMdfShort = Math.min(S.materialSheets?.mdf?.w ?? 1220, S.materialSheets?.mdf?.h ?? 3050) - 2 * Math.max(0, S.sheetMargin || 0);
          if (Math.max(dw, dh) > maxMdfLong + 0.5 || Math.min(dw, dh) > maxMdfShort + 0.5) {
            out.push({ level: "warn", msg: `${label}: MDF door ${Math.round(dw)}\xD7${Math.round(dh)}mm exceeds max MDF sheet (${Math.round(maxMdfShort)}\xD7${Math.round(maxMdfLong)}mm usable)` });
          }
        }
        if (col.door.material !== "poly" && dh >= 900 && doorHingeCount(dh) < 3) out.push({ level: "warn", msg: `${label}: tall door needs 3 hinges` });
        if (col.door.material === "mdf") {
          const nH = effectiveHingeCount(col.door, dh);
          const spanH = col.door.full ? BH : r.h;
          const doorStartY = col.door.full ? 0 : c.rows.slice(0, i).reduce((acc, rr) => acc + rr.h, 0);
          const bands = collectDoorObstacleBands(c, S, col, doorStartY, spanH, !!col.door.full);
          const solved = solveMdfHingePositions(dh, hingeCupYs(dh, nH), bands, S.hingeCupDiameter, S.doorGap, doorStartY);
          if (solved.hasConflict) {
            out.push({ level: "warn", msg: `${label}: MDF door hinge position conflicts with internal shelf \u2014 adjust shelf height or hinge count` });
          }
        }
      }
      if (!columnHasDrawers(col) && col.shelves > 0) {
        const gap = shelfGap(r.h, col.shelves, cabS);
        if (gap < cabS.shelfGapMin - 25 || gap > cabS.shelfGapMax + 25)
          out.push({ level: "warn", msg: `${label}: shelf gap ${Math.round(gap)}mm outside ${cabS.shelfGapMin}\u2013${cabS.shelfGapMax}mm` });
      }
    });
  });
  if (effectiveHasBack(c) && !stackOn(c)) {
    const usableLong = Math.max(S.sheetW || 1220, S.sheetH || 2440) - 2 * Math.max(0, S.sheetMargin || 0);
    const usableShort = Math.min(S.sheetW || 1220, S.sheetH || 2440) - 2 * Math.max(0, S.sheetMargin || 0);
    if (Math.max(c.width, BH) > usableLong + 0.5 || Math.min(c.width, BH) > usableShort + 0.5) {
      out.push({
        level: "warn",
        msg: c.splitBack !== false ? `Oversized back (${Math.round(c.width)}\xD7${Math.round(BH)}mm) will auto-split into Back A + Back B to fit sheet` : `Oversized back (${Math.round(c.width)}\xD7${Math.round(BH)}mm) exceeds usable sheet (${Math.round(usableShort)}\xD7${Math.round(usableLong)}mm) \u2014 enable Auto-Split Back`
      });
    }
  }
  return out;
}

// src/lib/nesting.ts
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
function pointInPolygon(x, y, polygon) {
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
    return pointInPolygon(cutout.x, cutout.y, outline) && outline.every(([x, y], i) => {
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
  if (!corners.every(([x, y]) => pointInPolygon(x, y, outline))) return false;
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

// src/lib/preflight.ts
function summarizeProductionIssues(issues) {
  const blocking = issues.filter((issue) => issue.level === "error").length;
  const warningCount = issues.filter((issue) => issue.level === "warning").length;
  if (blocking > 0) return { blocking, warningCount, state: "blocked", label: `${blocking} blocking issue${blocking === 1 ? "" : "s"}` };
  if (warningCount > 0) return { blocking, warningCount, state: "warning", label: `${warningCount} warning${warningCount === 1 ? "" : "s"}` };
  return { blocking, warningCount, state: "ready", label: "Ready" };
}
function collectProductionIssues(cabinets, settings2, panels = [], sizeOverride = {}, grain = {}, rotation = {}, skipNest = {}, cutListOverrides = {}) {
  const issues = [];
  const activeMachine = settings2.machineProfiles?.find((profile) => profile.id === settings2.activeMachineProfileId);
  const activeToolDiameter = activeMachine?.toolDiameter ?? settings2.bitDiameter;
  for (const issue of validateSettings(settings2)) {
    issues.push({ level: issue.level, area: "Settings", message: issue.message, targetTab: "settings" });
  }
  for (const cabinet2 of cabinets) {
    for (const issue of validateCabinet(cabinet2, settings2)) {
      issues.push({
        level: issue.level === "err" ? "error" : "warning",
        area: cabinet2.name,
        message: issue.msg,
        targetTab: "edit",
        cabinetId: cabinet2.id
      });
    }
    const baseParts = generateCabinetParts(cabinet2, settings2);
    for (const cutout of cabinet2.cutouts ?? []) {
      const target = baseParts.find(
        (part) => part.name === cutout.partName && Math.abs(part.w - cutout.partW) < 0.05 && Math.abs(part.h - cutout.partH) < 0.05
      );
      if (!target) {
        issues.push({
          level: "error",
          area: cabinet2.name,
          message: `Cutout "${cutout.label || cutout.id}" targets a panel that no longer exists (${cutout.partName} ${cutout.partW}\xD7${cutout.partH}mm).`,
          targetTab: "drill",
          cabinetId: cabinet2.id
        });
      }
    }
  }
  for (const panel2 of panels) {
    if (!Number.isFinite(panel2.w) || !Number.isFinite(panel2.h) || panel2.w <= 0 || panel2.h <= 0) {
      issues.push({ level: "error", area: panel2.name, message: "Panel length and width must be finite values greater than zero.", targetTab: "cut" });
    }
    if (panel2.pack != null && (!Number.isFinite(panel2.pack) || panel2.pack < 1)) {
      issues.push({ level: "error", area: panel2.name, message: "Panel pack quantity must be at least one.", targetTab: "cut" });
    }
  }
  if (settings2.sheetMargin < settings2.bitDiameter / 2) {
    issues.push({
      level: "warning",
      area: "Nesting",
      message: `Sheet edge margin (${settings2.sheetMargin}mm) is less than half the router bit diameter (${settings2.bitDiameter / 2}mm).`,
      targetTab: "settings"
    });
  }
  if (settings2.partClearance < settings2.bitDiameter) {
    issues.push({
      level: "warning",
      area: "Nesting",
      message: `Part clearance (${settings2.partClearance}mm) is less than the router bit diameter (${settings2.bitDiameter}mm).`,
      targetTab: "settings"
    });
  }
  const generatedParts = allPartsMerged(cabinets, settings2, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides);
  for (const part of generatedParts) {
    const area = `${part.cabName} \xB7 ${part.name}`;
    if (!Number.isFinite(part.w) || !Number.isFinite(part.h) || part.w <= 0 || part.h <= 0) {
      issues.push({
        level: "error",
        area,
        message: "Generated part dimensions must be finite values greater than zero.",
        targetTab: part.cabId.startsWith("panel:") ? "cut" : "edit",
        cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
      });
      continue;
    }
    if (!Number.isInteger(part.qty) || part.qty < 1) {
      issues.push({
        level: "error",
        area,
        message: "Generated part quantity must be a positive whole number.",
        targetTab: part.cabId.startsWith("panel:") ? "cut" : "edit",
        cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
      });
    }
    if (!part.reference && !part.skipNest) {
      const canRotate = !settings2.grainLock && !part.grain && !part.noRotate;
      const fitsOnSheet = (rawW, rawH) => {
        const sheetW = rawW - 2 * settings2.sheetMargin;
        const sheetH = rawH - 2 * settings2.sheetMargin;
        const pw = rawH > rawW ? part.h : part.w;
        const ph = rawH > rawW ? part.w : part.h;
        return pw <= sheetW && ph <= sheetH || canRotate && ph <= sheetW && pw <= sheetH;
      };
      let sheet = sheetDimsFor(part.material, settings2, part.matId);
      if (part.material === "mdf" && settings2.mdfSheet === "auto" && !fitsOnSheet(sheet.w, sheet.h)) {
        const large = { w: 1220, h: 3050 };
        if (fitsOnSheet(large.w, large.h)) sheet = large;
      }
      if (!fitsOnSheet(sheet.w, sheet.h)) {
        issues.push({
          level: "warning",
          area,
          message: `${Math.round(part.w)}\xD7${Math.round(part.h)}mm part cannot fit the configured ${sheet.w}\xD7${sheet.h}mm sheet with the current edge margin and rotation/grain rules.`,
          targetTab: "nest",
          cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
        });
      }
    }
    if (part.reference) continue;
    for (const hole of part.holes) {
      const radius = hole.dia / 2;
      if (!Number.isFinite(hole.x) || !Number.isFinite(hole.y) || !Number.isFinite(hole.dia) || !Number.isFinite(hole.depth) || hole.dia <= 0 || hole.depth <= 0 || hole.x - radius < -0.01 || hole.y - radius < -0.01 || hole.x + radius > part.w + 0.01 || hole.y + radius > part.h + 0.01) {
        issues.push({
          level: "error",
          area,
          message: `${hole.kind} drilling hole (${hole.x}, ${hole.y}) \xD8${hole.dia}mm is invalid or intersects the part edge (${part.w}\xD7${part.h}mm).`,
          targetTab: "drill",
          cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
        });
      }
    }
    for (const groove of part.grooves) {
      const horiz = Math.abs(groove.x2 - groove.x1) >= Math.abs(groove.y2 - groove.y1);
      const isDrawerSlideGroove = groove.kind !== "slot" && typeof part.drawerSlideLengthMm === "number" && part.drawerSlideLengthMm > 0;
      const allowedOverhang = groove.kind === "slot" ? 3 : isDrawerSlideGroove ? Math.max(0, part.drawerSlideGrooveOverhangMm ?? 3) : 0;
      const allowX = horiz ? allowedOverhang : 0;
      const allowY = horiz ? 0 : allowedOverhang;
      if (!Number.isFinite(groove.x1) || !Number.isFinite(groove.y1) || !Number.isFinite(groove.x2) || !Number.isFinite(groove.y2) || !Number.isFinite(groove.width) || groove.width <= 0 || Math.min(groove.x1, groove.x2) < -allowX - 0.01 || Math.max(groove.x1, groove.x2) > part.w + allowX + 0.01 || Math.min(groove.y1, groove.y2) < -allowY - 0.01 || Math.max(groove.y1, groove.y2) > part.h + allowY + 0.01) {
        issues.push({
          level: "error",
          area,
          message: `Groove geometry is invalid or extends outside the ${part.w}\xD7${part.h}mm part.`,
          targetTab: "drill",
          cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
        });
      }
    }
    for (const cutout of part.cutouts ?? []) {
      const dimensions = cutout.shape === "circle" ? { left: cutout.x - (cutout.diameter ?? 0) / 2, right: cutout.x + (cutout.diameter ?? 0) / 2, bottom: cutout.y - (cutout.diameter ?? 0) / 2, top: cutout.y + (cutout.diameter ?? 0) / 2, valid: Number.isFinite(cutout.diameter) && (cutout.diameter ?? 0) > 0 } : { left: cutout.x, right: cutout.x + (cutout.width ?? 0), bottom: cutout.y, top: cutout.y + (cutout.height ?? 0), valid: Number.isFinite(cutout.width) && Number.isFinite(cutout.height) && (cutout.width ?? 0) > 0 && (cutout.height ?? 0) > 0 };
      if (!["rect", "circle"].includes(cutout.shape) || !Number.isFinite(cutout.x) || !Number.isFinite(cutout.y) || !dimensions.valid || dimensions.left < -0.01 || dimensions.bottom < -0.01 || dimensions.right > part.w + 0.01 || dimensions.top > part.h + 0.01) {
        issues.push({
          level: "error",
          area,
          message: `Cutout "${cutout.label || cutout.id}" has invalid dimensions or extends outside the ${part.w}\xD7${part.h}mm panel.`,
          targetTab: "drill",
          cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
        });
        continue;
      }
      const edgeClearance = Math.min(dimensions.left, dimensions.bottom, part.w - dimensions.right, part.h - dimensions.top);
      const minOpeningWidth = cutout.shape === "circle" ? cutout.diameter ?? 0 : Math.min(cutout.width ?? 0, cutout.height ?? 0);
      if (minOpeningWidth <= activeToolDiameter) {
        issues.push({
          level: "error",
          area,
          message: `Cutout "${cutout.label || cutout.id}" is too small for the active ${activeToolDiameter}mm tool to follow its full outline.`,
          targetTab: "drill",
          cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
        });
      }
      if (edgeClearance < activeToolDiameter / 2) {
        issues.push({
          level: "warning",
          area,
          message: `Cutout "${cutout.label || cutout.id}" is only ${Math.max(0, edgeClearance).toFixed(1)}mm from the panel edge; keep at least ${activeToolDiameter / 2}mm for the router bit.`,
          targetTab: "drill",
          cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
        });
      }
    }
    for (const message of cutoutGeometryIssues(part)) {
      issues.push({
        level: "error",
        area,
        message,
        targetTab: "drill",
        cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
      });
    }
  }
  const overrideCount = Object.keys(sizeOverride).length;
  if (overrideCount > 0) {
    issues.push({
      level: "warning",
      area: "Cut sizing",
      message: `${overrideCount} nest-only size override${overrideCount === 1 ? " is" : "s are"} active; sheet sizes can differ from 3D geometry and drilling.`,
      targetTab: "cut"
    });
  }
  return issues;
}

// tests/preflight.regression.test.ts
var settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
var cabinet = makeCabinet("base", 600, 720, 560, "Preflight cabinet");
var clean = collectProductionIssues([], settings);
import_strict.default.equal(clean.filter((issue) => issue.level === "error").length, 0, "valid cabinet/settings have no blocking issues");
var validCabinetReport = collectProductionIssues([cabinet], settings);
import_strict.default.equal(validCabinetReport.filter((issue) => issue.level === "error").length, 0, "generated parts and drilling pass on a valid cabinet");
var invalidCabinet = structuredClone(cabinet);
invalidCabinet.rows[0].h -= 20;
var badSettings = { ...settings, slideHolePatterns: { ...settings.slideHolePatterns, "30": [20, 20, 400] } };
var panel = { id: "bad-panel", name: "Bad panel", w: 0, h: 300, thk: 0, material: "mdf", grain: false, layout: null };
var report = collectProductionIssues([invalidCabinet], badSettings, [panel], { part: { w: 500, h: 300 } });
import_strict.default.ok(report.some((issue) => issue.level === "error" && issue.area === "Preflight cabinet"), "cabinet geometry errors enter report");
import_strict.default.ok(report.some((issue) => issue.level === "error" && issue.area === "Settings"), "settings errors enter report");
import_strict.default.ok(report.some((issue) => issue.level === "error" && issue.area === "Bad panel"), "invalid raw panels enter report");
import_strict.default.ok(report.some((issue) => issue.level === "warning" && issue.area === "Cut sizing"), "nest-only overrides enter report as warnings");
import_strict.default.equal(report.find((issue) => issue.level === "error" && issue.area === "Preflight cabinet")?.targetTab, "edit", "cabinet geometry issues link to the cabinet editor");
import_strict.default.equal(report.find((issue) => issue.level === "error" && issue.area === "Preflight cabinet")?.cabinetId, cabinet.id, "cabinet issues retain the exact cabinet identity");
import_strict.default.equal(report.find((issue) => issue.level === "error" && issue.area === "Settings")?.targetTab, "settings", "settings issues link to settings");
import_strict.default.equal(report.find((issue) => issue.level === "error" && issue.area === "Bad panel")?.targetTab, "cut", "raw panel issues link to the cut list");
import_strict.default.equal(report.find((issue) => issue.level === "warning" && issue.area === "Cut sizing")?.targetTab, "cut", "nest-only size override issues link to the cut list");
var summary = summarizeProductionIssues(report);
import_strict.default.equal(summary.blocking, 4, "project summary counts blocking issues across all sources");
import_strict.default.equal(summary.warningCount, 2, "project summary includes the cut-sizing and unverified Syntec setup warnings separately");
import_strict.default.equal(summary.state, "blocked", "project summary marks multi-issue projects as blocked");
var oversizedPanel = { id: "oversized", name: "Oversized panel", w: 1500, h: 1300, thk: 16, material: "plywood", grain: false, layout: null };
var oversizedReport = collectProductionIssues([], settings, [oversizedPanel]);
import_strict.default.ok(oversizedReport.some((issue) => issue.level === "warning" && issue.area.includes("Oversized panel") && issue.message.includes("cannot fit")), "parts that cannot fit a sheet are reported before nesting");
import_strict.default.equal(oversizedReport.find((issue) => issue.area.includes("Oversized panel"))?.targetTab, "nest", "sheet-fit warnings link to nesting");
var rotatablePanel = { id: "preflight-rotation", name: "Rotatable panel", w: 2430, h: 1190, thk: 16, material: "plywood", grain: false, layout: null };
import_strict.default.ok(
  !collectProductionIssues([], settings, [rotatablePanel]).some((issue) => issue.area.includes("Rotatable panel") && issue.message.includes("cannot fit")),
  "sheet-fit preflight allows a part that fits after rotation"
);
var lockedRotatablePanel = { ...rotatablePanel, grain: true };
var lockedRotatableIssues = collectProductionIssues([], settings, [lockedRotatablePanel]);
import_strict.default.ok(
  lockedRotatableIssues.some((issue) => issue.area.includes("Rotatable panel") && issue.targetTab === "nest"),
  `sheet-fit preflight respects grain locks passed from the project state: ${JSON.stringify(lockedRotatableIssues)}`
);
var skippedPanelKey = partToggleId(allPartsMerged([], settings, {}, [rotatablePanel])[0]);
import_strict.default.ok(
  !collectProductionIssues([], settings, [rotatablePanel], {}, {}, {}, { [skippedPanelKey]: true }).some((issue) => issue.area.includes("Rotatable panel") && issue.message.includes("cannot fit")),
  "sheet-fit preflight ignores parts explicitly skipped from nesting"
);
var badHoleCabinet = structuredClone(cabinet);
badHoleCabinet.rows[0].columns[0].drawers[0].holePatternX = [39, 71, 600];
var badHoleReport = collectProductionIssues([badHoleCabinet], settings);
import_strict.default.ok(badHoleReport.some((issue) => issue.level === "error" && issue.message.includes("drilling hole") && issue.message.includes("intersects the part edge")), "drilling holes that cross a part edge block preflight");
import_strict.default.equal(badHoleReport.find((issue) => issue.message.includes("drilling hole"))?.targetTab, "drill", "invalid drilling issues link to the drilling workflow");
var tightClearance = collectProductionIssues([], { ...settings, partClearance: settings.bitDiameter / 2 });
import_strict.default.ok(tightClearance.some((issue) => issue.level === "warning" && issue.area === "Nesting" && issue.message.includes("less than the router bit diameter")), "unsafe cutter clearance is warned before nesting");
console.log("PASS preflight: settings, cabinet geometry, generated holes/grooves, sheet fit, and nesting clearance");
