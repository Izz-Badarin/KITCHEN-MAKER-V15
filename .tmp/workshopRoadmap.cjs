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

// tests/workshopRoadmap.regression.test.ts
var import_strict = __toESM(require("node:assert/strict"), 1);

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
var BUILTIN_MACHINE_PRESETS = [
  {
    id: IZZAT_MACHINE_PROFILE_ID,
    label: "Syntec ATC \xB7 \u0639\u0632\u0627\u062A (12-Tool)",
    subtitle: "1220\xD73050 mm Bed \xB7 12-Slot ATC \xB7 T4 (4mm) \xB7 Safe Z25 \xB7 Park Z120 \xB7 Bottom Z0",
    factory: () => createIzzat12ToolPreset(IZZAT_MACHINE_PROFILE_ID)
  },
  {
    id: QARNAWI_MACHINE_PROFILE_ID,
    label: "Syntec ATC \xB7 \u0645\u062D\u0645\u062F (20-Tool)",
    subtitle: "1220\xD73050 mm Bed \xB7 20-Slot ATC \xB7 T2 (4mm) \xB7 Safe Z25 \xB7 Park Z120 \xB7 Bottom Z0",
    factory: () => createQarnawi20ToolPreset(QARNAWI_MACHINE_PROFILE_ID)
  },
  {
    id: SYNTEC_E60_VERIFIED_MACHINE_ID,
    label: "Syntec E60 ATC - Verified Reference",
    subtitle: "Grounded in K4.TXT + Syntec-MM-Arcs-ATC (*.TXT) \xB7 X0 Y3060 Park \xB7 Z100 Safe",
    factory: () => createSyntecE60VerifiedPreset(SYNTEC_E60_VERIFIED_MACHINE_ID)
  },
  {
    id: SYNTEC_E60_ATC_MACHINE_ID,
    label: "Syntec E60 ATC (12-Tool)",
    subtitle: "2440\xD71220mm Nesting & Routing \xB7 Syntec E60 \xB7 12-Slot ATC",
    factory: () => createSyntecE60AtcPreset(SYNTEC_E60_ATC_MACHINE_ID)
  },
  {
    id: ATC_DRILL_UNIT_MACHINE_ID,
    label: "12-Tool ATC + Extension Drill Unit",
    subtitle: "Point-to-Point & Nesting \xB7 12-Slot ATC + 9V/6H Multi-Spindle Boring Block",
    factory: () => createAtcWithDrillUnitPreset(ATC_DRILL_UNIT_MACHINE_ID)
  }
];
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
function resolveCabinetShelfSettings(cab2, S2) {
  const list = S2.manufacturingMethods?.length ? S2.manufacturingMethods : defaultManufacturingMethods();
  const method = (cab2?.methodId ? list.find((m) => m.id === cab2.methodId) : void 0) ?? list.find((m) => m.id === S2.activeMethodId);
  if (!method) return S2;
  const isExplicitCabMethod = Boolean(cab2?.methodId && cab2.methodId !== S2.activeMethodId);
  const isQarnawi = method.id === QARNAWI_METHOD_ID;
  const ws = isQarnawi ? { ...QARNAWI_WORKSHOP_SNAPSHOT, ...method.workshopSettings ?? {} } : method.workshopSettings;
  if (!ws && !isExplicitCabMethod) return S2;
  const effectiveWs = ws ?? (isExplicitCabMethod && S2.activeMethodId === QARNAWI_METHOD_ID ? STANDARD_SHELF_BASELINE : void 0);
  if (!effectiveWs || !isExplicitCabMethod && !isQarnawi) return S2;
  return {
    ...S2,
    shelfGapMin: effectiveWs.shelfGapMin ?? S2.shelfGapMin,
    shelfGapMax: effectiveWs.shelfGapMax ?? S2.shelfGapMax,
    shelfGapTarget: effectiveWs.shelfGapTarget ?? S2.shelfGapTarget,
    shelfFrontSetback: effectiveWs.shelfFrontSetback ?? S2.shelfFrontSetback,
    shelfHoleCenter: effectiveWs.shelfHoleCenter ?? S2.shelfHoleCenter,
    shelfHoleSpacing: effectiveWs.shelfHoleSpacing ?? S2.shelfHoleSpacing,
    shelfHolesPerSide: effectiveWs.shelfHolesPerSide ?? S2.shelfHolesPerSide,
    shelfIncrease: effectiveWs.shelfIncrease ?? S2.shelfIncrease
  };
}
function resolveCabinetMethod(cab2, S2) {
  const list = S2.manufacturingMethods?.length ? S2.manufacturingMethods : defaultManufacturingMethods();
  const base = list.find((m) => m.id === cab2.methodId) ?? list.find((m) => m.id === S2.activeMethodId) ?? list[0];
  const ov = cab2.panelOverrides;
  const topPriority = ov?.["top"]?.priority ?? cab2.structureOverride?.topPriority ?? base.structure.topPriority;
  const bottomPriority = ov?.["bottom"]?.priority ?? cab2.structureOverride?.bottomPriority ?? base.structure.bottomPriority;
  return {
    ...base,
    structure: {
      ...base.structure,
      ...cab2.structureOverride ?? {},
      topPriority,
      bottomPriority
    }
  };
}
function methodUsesCustomGeometry(method) {
  const s = method.structure;
  return s.topPriority !== "underpass" || s.bottomPriority !== "underpass" || s.backMode !== "applied" || s.carcassDepthMode === "deduct-back-only" || s.plinthMode !== "separate-box";
}
function solveCarcassJoints(cab2, S2, method, boxH, _frontThkVal, backThkVal) {
  const T = S2.bodyThk;
  const W = cab2.width;
  const insideW = Math.max(40, W - 2 * T);
  const topOver = method.structure.topPriority === "overpass";
  const bottomOver = method.structure.bottomPriority === "overpass";
  const backMode = method.structure.backMode;
  const plinthMode = method.structure.plinthMode;
  const depthMm = Math.max(40, cab2.depth);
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
function applyPanelOverrideToPart(part, cab2, method, axis = "none") {
  const key = part.panelKey;
  const ov = key ? cab2.panelOverrides?.[key] : void 0;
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
function defaultRoomConfig(preset = "straight") {
  return applyRoomPreset(preset, {
    preset,
    walls: [],
    openings: [],
    fillers: [],
    countertop: {
      enabled: true,
      autoFromBase: true,
      thickness: 38,
      frontOverhang: 30,
      sideOverhang: 0,
      backsplashH: 100,
      materialName: "Compact Quartz 38mm",
      color: "#cbd5e1",
      cutouts: []
    },
    continuousPlinth: false,
    snapToWall: true,
    snapToNeighbor: true,
    snapToGrid: true,
    snapGridMm: 25,
    cabinetClearanceMm: 0,
    showWallsIn3D: true,
    showCountertopIn3D: true,
    showDimensions: true,
    roomColorMode: "category"
  });
}
function applyRoomPreset(preset, prev) {
  const base = prev ?? defaultRoomConfig("straight");
  let walls;
  if (preset === "l-shape") {
    walls = [
      { id: "wall-back", label: "North Wall", x1: 0, y1: 0, x2: 3600, y2: 0, height: 2400, thickness: 120 },
      { id: "wall-right", label: "East Wall", x1: 3600, y1: 0, x2: 3600, y2: 2600, height: 2400, thickness: 120 }
    ];
  } else if (preset === "u-shape") {
    walls = [
      { id: "wall-left", label: "West Wall", x1: 0, y1: 2400, x2: 0, y2: 0, height: 2400, thickness: 120 },
      { id: "wall-back", label: "North Wall", x1: 0, y1: 0, x2: 3600, y2: 0, height: 2400, thickness: 120 },
      { id: "wall-right", label: "East Wall", x1: 3600, y1: 0, x2: 3600, y2: 2400, height: 2400, thickness: 120 }
    ];
  } else if (preset === "galley") {
    walls = [
      { id: "wall-north", label: "North Wall", x1: 0, y1: 0, x2: 3600, y2: 0, height: 2400, thickness: 120 },
      { id: "wall-south", label: "South Wall", x1: 0, y1: 2200, x2: 3600, y2: 2200, height: 2400, thickness: 120 }
    ];
  } else {
    walls = [
      { id: "wall-back", label: "Back Wall", x1: 0, y1: 0, x2: 3600, y2: 0, height: 2400, thickness: 120 }
    ];
  }
  const wallIds = new Set(walls.map((w) => w.id));
  return {
    ...base,
    preset,
    walls,
    openings: (base.openings ?? []).filter((op) => wallIds.has(op.wallId))
  };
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
function plyMaterialsOf(S2) {
  return Array.isArray(S2.plyMaterials) && S2.plyMaterials.length ? S2.plyMaterials : defaultPlyMaterials();
}
function defaultPlyId(S2) {
  return plyMaterialById(S2, S2.defaultPlyId).id;
}
function plyMaterialById(S2, id) {
  const lib = plyMaterialsOf(S2);
  if (id) {
    const hit = lib.find((m) => m.id === id);
    if (hit) return hit;
  }
  const def = lib.find((m) => m.id === S2.defaultPlyId);
  return def ?? lib[0];
}
var plyMaterialOf = (S2, cab2) => plyMaterialById(S2, cab2.matId);
var partMatName = (S2, p) => {
  if (p.material === "plywood") return plyMaterialById(S2, p.matId ?? null).name;
  if (p.material === "back") {
    const ply = plyMaterialById(S2, p.matId ?? null);
    return ply.id === S2.defaultPlyId ? "Back (veneer)" : `Back (veneer) \xB7 ${ply.name}`;
  }
  if (p.material === "mdf") return "MDF";
  if (p.material === "glass") return "Glass (ref)";
  return p.material;
};
function cncMaterialCode(material) {
  const m = (material || "").toLowerCase();
  if (m === "plywood") return "S";
  if (m === "back" || m === "veneer") return "V";
  if (m === "mdf") return "M";
  return (material || "X").slice(0, 1).toUpperCase();
}
function formatCncSheetFilename(S2, sheet, _controller = "syntec-atc", ext = ".TXT") {
  const num = sheet.index + 1;
  const code = cncMaterialCode(sheet.material);
  const thk = sheet.thickness ? `${sheet.thickness}mm` : "";
  const cleanExt = !ext ? "" : ext.startsWith(".") ? ext : `.${ext}`;
  const sanitizeToken = (s) => s.replace(/[^\w.-]+/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
  if (code === "V") {
    const ply = plyMaterialById(S2, sheet.matId ?? null);
    const matTok2 = ply.id === S2.defaultPlyId ? "Back_veneer" : `Back_veneer_${sanitizeToken(ply.name)}`;
    const thkPart2 = thk ? `_${thk}` : "";
    return `${code}${num}__Sheet_${num} ${matTok2}_Sheet_${num}${thkPart2}${cleanExt}`;
  }
  const rawMat = partMatName(S2, { material: sheet.material, matId: sheet.matId ?? null });
  const matTok = sanitizeToken(rawMat) || code;
  const thkPart = thk ? `_${thk}` : "";
  return `${code}${num} _ Sheet_${num}${thkPart} _${matTok}_${cleanExt}`;
}
function makeUniqueFilename(name, used) {
  if (!used.has(name.toLowerCase())) {
    used.add(name.toLowerCase());
    return name;
  }
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : "";
  let n = 2;
  while (used.has(`${stem} - ${n}${ext}`.toLowerCase())) n++;
  const unique = `${stem} - ${n}${ext}`;
  used.add(unique.toLowerCase());
  return unique;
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
function resolveDrawerProfile(id, S2) {
  const list = normalizeDrawerProfiles(S2?.drawerProfiles);
  return list.find((p) => p.id === id) ?? list.find((p) => p.id === S2?.defaultDrawerProfileId) ?? list.find((p) => p.id === UNIVERSAL_PROFILE_ID) ?? list.find((p) => p.id === DOMICILE_PROFILE_ID) ?? list[0];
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
function shelfGap(H, n, S2) {
  return (H - n * S2.bodyThk) / (n + 1);
}
function recommendedShelves(H, S2) {
  let bestN = -1;
  let bestScore = Infinity;
  for (let n = 0; n < 30; n++) {
    const gap = shelfGap(H, n, S2);
    if (gap >= S2.shelfGapMin && gap <= S2.shelfGapMax) {
      const sc = Math.abs(gap - S2.shelfGapTarget);
      if (sc < bestScore) {
        bestScore = sc;
        bestN = n;
      }
    }
  }
  if (bestN >= 0) return bestN;
  for (let n = 0; n < 30; n++) {
    const gap = shelfGap(H, n, S2);
    if (gap >= S2.shelfGapMin - 25 && gap <= S2.shelfGapMax + 25) {
      const sc = Math.abs(gap - S2.shelfGapTarget) * 2;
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
      const sc = Math.abs(shelfGap(H, n, S2) - S2.shelfGapTarget);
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
function defaultRows(type, height, width, S2 = DEFAULT_SETTINGS) {
  void width;
  const effS = resolveCabinetShelfSettings({ methodId: S2.activeMethodId }, S2);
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
  for (const profile of settings.machineProfiles ?? []) {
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
  if (!(settings.machineProfiles ?? []).some((profile) => profile.id === settings.activeMachineProfileId)) {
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

// src/lib/cabinetFinishes.ts
var CABINET_FINISH_PRESETS = [
  // Architectural Mattes
  {
    id: "matte-alpine",
    name: "Alpine Matte White",
    category: "matte",
    color: "#f4f3ef",
    roughness: 0.62,
    metalness: 0.02,
    clearcoat: 0.05,
    mdfFinish: "white"
  },
  {
    id: "matte-cashmere",
    name: "Warm Cashmere",
    category: "matte",
    color: "#ddd4c8",
    roughness: 0.64,
    metalness: 0.02,
    clearcoat: 0.05,
    mdfFinish: "white"
  },
  {
    id: "matte-greige",
    name: "Pebble Greige",
    category: "matte",
    color: "#c3bcb2",
    roughness: 0.64,
    metalness: 0.02,
    clearcoat: 0.05,
    mdfFinish: "white"
  },
  {
    id: "matte-sage",
    name: "Sage Mist",
    category: "matte",
    color: "#8fa597",
    roughness: 0.65,
    metalness: 0.02,
    clearcoat: 0.05,
    mdfFinish: "white"
  },
  {
    id: "matte-eucalyptus",
    name: "Eucalyptus Olive",
    category: "matte",
    color: "#5e7461",
    roughness: 0.65,
    metalness: 0.02,
    clearcoat: 0.05,
    mdfFinish: "white"
  },
  {
    id: "matte-slate-blue",
    name: "Slate Blue",
    category: "matte",
    color: "#4b6178",
    roughness: 0.58,
    metalness: 0.03,
    clearcoat: 0.08,
    mdfFinish: "white"
  },
  {
    id: "matte-navy",
    name: "Fjord Navy",
    category: "matte",
    color: "#29435c",
    roughness: 0.58,
    metalness: 0.03,
    clearcoat: 0.08,
    mdfFinish: "white"
  },
  {
    id: "matte-graphite",
    name: "Graphite Charcoal",
    category: "matte",
    color: "#333a44",
    roughness: 0.56,
    metalness: 0.04,
    clearcoat: 0.08,
    mdfFinish: "white"
  },
  {
    id: "matte-obsidian",
    name: "Obsidian Black",
    category: "matte",
    color: "#1e242c",
    roughness: 0.54,
    metalness: 0.05,
    clearcoat: 0.08,
    mdfFinish: "white"
  },
  // Natural Woods & Veneers
  {
    id: "wood-birch",
    name: "Nordic Birch",
    category: "wood",
    color: "#decbb0",
    accentHex: "#c5ac88",
    woodGrain: true,
    roughness: 0.72,
    metalness: 0.02,
    mdfFinish: "oak"
  },
  {
    id: "wood-white-oak",
    name: "Natural White Oak",
    category: "wood",
    color: "#c29b6c",
    accentHex: "#9e7749",
    woodGrain: true,
    roughness: 0.74,
    metalness: 0.02,
    mdfFinish: "oak"
  },
  {
    id: "wood-honey-teak",
    name: "Honey Teak",
    category: "wood",
    color: "#9e6b3b",
    accentHex: "#784d25",
    woodGrain: true,
    roughness: 0.72,
    metalness: 0.02,
    mdfFinish: "oak"
  },
  {
    id: "wood-walnut",
    name: "Warm Walnut",
    category: "wood",
    color: "#6e4c36",
    accentHex: "#4d3221",
    woodGrain: true,
    roughness: 0.7,
    metalness: 0.03,
    mdfFinish: "oak"
  },
  {
    id: "wood-smoked-ash",
    name: "Smoked Ash",
    category: "wood",
    color: "#4f433b",
    accentHex: "#362c25",
    woodGrain: true,
    roughness: 0.72,
    metalness: 0.03,
    mdfFinish: "oak"
  },
  // Satin & Metallic Lacquers
  {
    id: "satin-gloss-white",
    name: "High-Gloss White",
    category: "satin",
    color: "#fafbfc",
    roughness: 0.18,
    metalness: 0.04,
    clearcoat: 0.65,
    mdfFinish: "white"
  },
  {
    id: "satin-champagne",
    name: "Satin Champagne",
    category: "satin",
    color: "#cfc5b4",
    roughness: 0.28,
    metalness: 0.16,
    clearcoat: 0.42,
    mdfFinish: "white"
  },
  {
    id: "satin-pewter",
    name: "Brushed Pewter",
    category: "satin",
    color: "#7a828c",
    roughness: 0.3,
    metalness: 0.38,
    clearcoat: 0.35,
    mdfFinish: "white"
  },
  {
    id: "satin-bronze",
    name: "Bronze Anthracite",
    category: "satin",
    color: "#5a4a3f",
    roughness: 0.28,
    metalness: 0.42,
    clearcoat: 0.38,
    mdfFinish: "white"
  }
];
function findCabinetFinishPreset(color) {
  if (!color) return null;
  const norm = color.trim().toLowerCase();
  return CABINET_FINISH_PRESETS.find((p) => p.color.toLowerCase() === norm) ?? null;
}

// src/lib/colorResolve.ts
function normalizeHexColor(value, fallback = "#c29b6c") {
  const raw = String(value ?? "").trim();
  if (/^#[0-9a-f]{6}$/i.test(raw)) return raw.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(raw)) {
    const r = raw[1];
    const g = raw[2];
    const b = raw[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback.toLowerCase();
}
function clampOpacity(value) {
  return Math.min(1, Math.max(0.05, Number.isFinite(value) ? value : 1));
}
function resolvePanelAppearance(cab2, settings, panelKey, role = "carcass") {
  const lib = plyMaterialsOf(settings);
  const ov = panelKey ? cab2.panelOverrides?.[panelKey] : void 0;
  const cabFinishRaw = cab2.roomFinishColor ?? cab2.plan?.finishColor;
  const hasCabFinish = typeof cabFinishRaw === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(cabFinishRaw.trim());
  const cabFinishHex = hasCabFinish ? normalizeHexColor(cabFinishRaw) : null;
  const cabFinishScope = cab2.roomFinishScope ?? "all";
  const cabPreset = cabFinishHex ? findCabinetFinishPreset(cabFinishHex) : void 0;
  const basePly = cab2.matId && lib.some((m) => m.id === cab2.matId) ? plyMaterialById(settings, cab2.matId) : plyMaterialById(settings, settings.defaultPlyId);
  if (ov?.matId) {
    const ovPly = plyMaterialById(settings, ov.matId);
    return {
      color: normalizeHexColor(ovPly.color, settings.colorPlywood),
      opacity: clampOpacity(ovPly.opacity),
      solid: !!ovPly.solid,
      grainRot: ovPly.grainRot === 90 ? 90 : 0,
      source: "panel-override"
    };
  }
  if (ov?.finish === "white") {
    return {
      color: normalizeHexColor(settings.colorMdf, "#f2f1ed"),
      opacity: clampOpacity(settings.opacityMdf),
      solid: true,
      grainRot: 0,
      source: "panel-override",
      finish: "white"
    };
  }
  if (ov?.finish === "oak") {
    return {
      color: normalizeHexColor("#a9805a"),
      opacity: clampOpacity(settings.opacityMdf),
      solid: false,
      grainRot: 0,
      source: "panel-override",
      finish: "oak"
    };
  }
  if (cabFinishHex) {
    const appliesToRole = cabFinishScope === "all" || cabFinishScope === "fronts" && role === "front";
    if (appliesToRole) {
      const solid = cabPreset ? !cabPreset.woodGrain : role === "front";
      return {
        color: cabFinishHex,
        opacity: clampOpacity(role === "front" ? settings.opacityMdf : role === "back" ? settings.opacityBack : role === "kick" ? settings.opacityKick : settings.opacityPlywood),
        solid,
        grainRot: basePly.grainRot === 90 ? 90 : 0,
        source: "cabinet-finish",
        finish: cabPreset?.mdfFinish
      };
    }
  }
  if (role === "front") {
    const mdfHex = normalizeHexColor(settings.colorMdf, "#d6cfc3");
    const mdfPreset = findCabinetFinishPreset(mdfHex);
    return {
      color: mdfHex,
      opacity: clampOpacity(settings.opacityMdf),
      solid: mdfPreset ? !mdfPreset.woodGrain : true,
      grainRot: 0,
      source: "settings-global",
      finish: settings.mdfFinish
    };
  }
  if (role === "back") {
    return {
      color: normalizeHexColor(settings.colorBack, "#9a8268"),
      opacity: clampOpacity(settings.opacityBack),
      solid: true,
      grainRot: 0,
      source: "settings-global"
    };
  }
  if (role === "kick") {
    return {
      color: normalizeHexColor(settings.colorKick, "#b28a5d"),
      opacity: clampOpacity(settings.opacityKick),
      solid: true,
      grainRot: 0,
      source: "settings-global"
    };
  }
  if (cab2.matId && cab2.matId !== settings.defaultPlyId && lib.some((m) => m.id === cab2.matId)) {
    return {
      color: normalizeHexColor(basePly.color, settings.colorPlywood),
      opacity: clampOpacity(basePly.opacity),
      solid: !!basePly.solid,
      grainRot: basePly.grainRot === 90 ? 90 : 0,
      source: "cabinet-material"
    };
  }
  if (settings.colorPlywood) {
    return {
      color: normalizeHexColor(settings.colorPlywood, basePly.color),
      opacity: clampOpacity(settings.opacityPlywood),
      solid: !!basePly.solid,
      grainRot: basePly.grainRot === 90 ? 90 : 0,
      source: "settings-global"
    };
  }
  return {
    color: normalizeHexColor(basePly.color, "#c29b6c"),
    opacity: clampOpacity(basePly.opacity),
    solid: !!basePly.solid,
    grainRot: basePly.grainRot === 90 ? 90 : 0,
    source: "library"
  };
}
function appearanceSignature(settings, cabinets, roomColorMode) {
  const libSig = plyMaterialsOf(settings).map((m) => `${m.id}:${normalizeHexColor(m.color)}:${m.solid ? 1 : 0}:${m.opacity ?? 1}:${m.grainRot ?? 0}`).join("|");
  const cabSig = cabinets.map((c) => {
    const ovSig = Object.entries(c.panelOverrides ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v?.matId ?? ""}:${v?.finish ?? ""}`).join(",");
    return `${c.id}:${c.matId ?? ""}:${c.roomFinishColor ?? ""}:${c.roomFinishScope ?? ""}:${c.handleStyle ?? ""}:${c.handleFinish ?? ""}:${c.plan?.finishColor ?? ""}:${ovSig}`;
  }).join(";");
  return [
    roomColorMode ?? "",
    settings.defaultPlyId,
    normalizeHexColor(settings.colorPlywood),
    normalizeHexColor(settings.colorMdf),
    normalizeHexColor(settings.colorBack),
    normalizeHexColor(settings.colorKick),
    settings.mdfFinish,
    settings.opacityPlywood ?? 1,
    settings.opacityMdf ?? 1,
    settings.opacityBack ?? 1,
    settings.opacityKick ?? 1,
    settings.glassColor ?? "",
    settings.glassOpacity ?? 0.32,
    settings.frameColor ?? "",
    libSig,
    cabSig
  ].join("~");
}

// src/lib/toolpathSafety.ts
function pointToSegmentDist2D(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-6) {
    return { dist: Math.hypot(px - ax, py - ay), cx: ax, cy: ay, t: 0 };
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const cx = ax + dx * t;
  const cy = ay + dy * t;
  return { dist: Math.hypot(px - cx, py - cy), cx, cy, t };
}
function analyzeToolpathSafety(input) {
  const {
    moves: moves2,
    sheetW,
    sheetH,
    thickness,
    margin,
    safeZ = 70,
    toolDiameter = 6,
    screwHoles = [],
    maxFindings = 80
  } = input;
  const maxPassDepthMm = input.maxPassDepthMm ?? Math.max(12, Number((toolDiameter * 2.5).toFixed(1)));
  const findings = [];
  const seenKeys = /* @__PURE__ */ new Set();
  const nearMissClampTol = 12;
  const minRapidClearZ = Math.max(2, Math.min(5, safeZ * 0.1));
  const tol = 0.5;
  let errorCount = 0;
  let warningCount = 0;
  let clampHits = 0;
  let lowZRappids = 0;
  let outOfBounds = 0;
  let marginViolations = 0;
  let deepPasses = 0;
  let maxCutDepthMm = 0;
  const pushFinding = (f) => {
    const dedupeKey = `${f.kind}:${f.severity}:${Math.round(f.x / 5)}:${Math.round(f.y / 5)}`;
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);
    if (f.severity === "error") errorCount++;
    else warningCount++;
    if (f.kind === "clamp") clampHits++;
    else if (f.kind === "rapid-low-z") lowZRappids++;
    else if (f.kind === "out-of-bounds") outOfBounds++;
    else if (f.kind === "margin") marginViolations++;
    else if (f.kind === "pass-depth") deepPasses++;
    if (findings.length < maxFindings) {
      findings.push({ ...f, id: `${f.kind}-${f.moveIndex}-${findings.length}` });
    }
  };
  for (let i = 0; i < moves2.length; i++) {
    const m = moves2[i];
    const [x1, y1, z1] = m.from;
    const [x2, y2, z2] = m.to;
    const minZ = Math.min(z1, z2);
    const bitR = Math.max(1, (m.toolDiameter || toolDiameter) / 2);
    if (m.kind !== "rapid" && m.kind !== "retract" && minZ < 0) {
      const depth = -minZ;
      if (depth > maxCutDepthMm) maxCutDepthMm = depth;
    }
    const isCuttingOrLow = m.kind !== "rapid" && m.kind !== "retract" || minZ < safeZ * 0.6;
    if (isCuttingOrLow) {
      const outside = x2 < -tol || x2 > sheetW + tol || y2 < -tol || y2 > sheetH + tol || x1 < -tol || x1 > sheetW + tol || y1 < -tol || y1 > sheetH + tol;
      if (outside) {
        const ox = Math.min(Math.max(x2, -20), sheetW + 20);
        const oy = Math.min(Math.max(y2, -20), sheetH + 20);
        pushFinding({
          severity: "error",
          kind: "out-of-bounds",
          moveIndex: i,
          x: ox,
          y: oy,
          z: z2,
          message: `Move #${i + 1} leaves sheet bounds (${sheetW}\xD7${sheetH}mm) at X${x2.toFixed(0)} Y${y2.toFixed(0)} Z${z2.toFixed(1)}.`
        });
      }
    }
    const xyLen = Math.hypot(x2 - x1, y2 - y1);
    if (m.kind === "rapid" && xyLen > 1 && minZ < minRapidClearZ) {
      const midX = (x1 + x2) / 2;
      const midY = (y1 + y2) / 2;
      const inSheet = midX >= 0 && midX <= sheetW && midY >= 0 && midY <= sheetH;
      if (inSheet) {
        pushFinding({
          severity: minZ <= 0.1 ? "error" : "warning",
          kind: "rapid-low-z",
          moveIndex: i,
          x: midX,
          y: midY,
          z: minZ,
          message: `Rapid move #${i + 1} travels at Z${minZ.toFixed(1)}mm (below safe clearance ${minRapidClearZ.toFixed(1)}mm).`
        });
      }
    }
    if (screwHoles.length > 0 && (m.kind === "cut" || m.kind === "plunge" || m.kind === "ramp" || m.kind === "rapid" && minZ < 8)) {
      for (const hole of screwHoles) {
        const clampR = Math.max(2, (hole.diameter || 6) / 2);
        const { dist, cx, cy } = pointToSegmentDist2D(hole.x, hole.y, x1, y1, x2, y2);
        const hitDist = clampR + bitR;
        if (dist <= hitDist + 0.2 && minZ < 6) {
          pushFinding({
            severity: "error",
            kind: "clamp",
            moveIndex: i,
            x: cx,
            y: cy,
            z: minZ,
            message: `Toolpath hits clamp screw at (${hole.x.toFixed(0)}, ${hole.y.toFixed(0)}) on move #${i + 1}.`
          });
        } else if (dist <= hitDist + nearMissClampTol && minZ < 4 && m.operationKind !== "hole") {
          pushFinding({
            severity: "warning",
            kind: "clamp",
            moveIndex: i,
            x: cx,
            y: cy,
            z: minZ,
            message: `Pass near clamp screw (${(dist - hitDist).toFixed(1)}mm gap) at (${hole.x.toFixed(0)}, ${hole.y.toFixed(0)}).`
          });
        }
      }
    }
    if (margin > 1 && m.operationKind !== "hole" && (m.kind === "cut" || m.kind === "ramp")) {
      const insideMargin = x2 >= -tol && x2 <= sheetW + tol && y2 >= -tol && y2 <= sheetH + tol && (x2 < margin - tol || x2 > sheetW - margin + tol || y2 < margin - tol || y2 > sheetH - margin + tol);
      if (insideMargin) {
        pushFinding({
          severity: "warning",
          kind: "margin",
          moveIndex: i,
          x: x2,
          y: y2,
          z: z2,
          message: `Cut move #${i + 1} enters ${margin}mm edge margin at X${x2.toFixed(0)} Y${y2.toFixed(0)}.`
        });
      }
    }
    if ((m.kind === "cut" || m.kind === "plunge") && m.operationKind !== "hole" && z1 >= -0.05 && z2 < -maxPassDepthMm) {
      pushFinding({
        severity: "warning",
        kind: "pass-depth",
        moveIndex: i,
        x: x2,
        y: y2,
        z: z2,
        message: `Single pass plunges ${Math.abs(z2).toFixed(1)}mm (exceeds ${maxPassDepthMm}mm limit) on move #${i + 1}.`
      });
    }
  }
  const remainingStockMm = Math.max(0, Number((thickness - maxCutDepthMm).toFixed(2)));
  return {
    findings,
    errorCount,
    warningCount,
    clampHits,
    lowZRappids,
    outOfBounds,
    marginViolations,
    deepPasses,
    maxCutDepthMm: Number(maxCutDepthMm.toFixed(2)),
    remainingStockMm,
    throughCut: maxCutDepthMm >= thickness - 0.15
  };
}

// src/types.ts
var isCuttablePart = (p) => p.material !== "glass" && !p.reference && !(p.panelKey && (p.panelKey.startsWith("countertop") || p.panelKey.startsWith("backsplash"))) && !(p.name && /\b(countertop|backsplash)\b/i.test(p.name));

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
  for (const cab2 of cabs) {
    if (!cab2.groupId) continue;
    const grp = byId.get(cab2.groupId);
    if (grp) {
      out.set(cab2.id, { groupId: grp.id, groupName: grp.name });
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
function resolveCornerGeometry(cab2) {
  const spec = cab2.cornerSpec;
  if (!spec) {
    const W = cab2.width;
    const D = cab2.depth;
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
var hasKick = (c, S2) => {
  if (typeof c === "string") return TYPE_META[c].kick;
  if (c.hasToeKick !== true || !TYPE_META[c.type].kick) return false;
  if (typeof c.kickHeight === "number" && Number.isFinite(c.kickHeight)) return c.kickHeight > 0;
  return S2 ? S2.kickHeight > 0 : true;
};
var kickH = (c, S2) => {
  if (!hasKick(c, S2)) return 0;
  if (typeof c.kickHeight === "number" && Number.isFinite(c.kickHeight)) {
    return Math.max(0, Math.round(c.kickHeight * 10) / 10);
  }
  return Math.max(0, S2.kickHeight);
};
var boxHeight = (c, S2) => c.height - kickH(c, S2);
var NARROW_EMPTY_CABINET_WIDTH_MM = 200;
var DEFAULT_STRETCHER_RAIL_DEPTH_MM = 100;
var DEFAULT_SINK_RAIL_DEPTH_MM = 80;
var isNarrowEmptyCabinet = (c) => Number.isFinite(c.width) && c.width < NARROW_EMPTY_CABINET_WIDTH_MM || Number.isFinite(c.depth) && c.depth < NARROW_EMPTY_CABINET_WIDTH_MM;
var effectiveHasBack = (c) => c.hasBack !== false && !isNarrowEmptyCabinet(c);
function resolveCabinetBackPlan(cab2, S2, opts) {
  if (!effectiveHasBack(cab2)) {
    return { mode: "none", totalDivisions: 0, enabledDivisions: 0, panels: [], disabledBounds: [], isFullBack: false };
  }
  const T = S2.bodyThk;
  const method = resolveCabinetMethod(cab2, S2);
  const boxIndex = opts?.boxIndex ?? 0;
  const BH = opts?.boxH ?? boxHeight(cab2, S2);
  const joint = solveCarcassJoints(cab2, S2, method, BH, frontThk(cab2, S2), backThkOf(cab2, S2));
  const insideW = Math.max(0, joint.insideW);
  const innerH = Math.max(0, BH - 2 * T);
  const rows = opts?.boxRows ?? cab2.rows;
  const leaves = [];
  const walkCols = (cols, areaX, areaW, areaY, areaH, prefix, parentEnabled) => {
    const lays = columnLayoutIn(areaW, cols, S2);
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
var backThkOf = (c, S2) => effectiveHasBack(c) && c.backMaterial === "plywood" ? S2.bodyThk : S2.backThk;
function effectiveCarcassDepth(c, _S) {
  return Math.max(40, c.depth);
}
var LINEAR_SLOT_OVERHANG_MM = 3;
var resolvePositiveSetting = (v, fallback) => typeof v === "number" && Number.isFinite(v) && v > 0 ? v : fallback;
var resolveNonNegSetting = (v, fallback) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback;
function frontThk(c, S2) {
  for (const r of c.rows) for (const col of r.columns) if (col.door) {
    const d = col.door;
    if (d.material === "glass") return S2.glassThk;
    return d.material === "mdf" ? d.mdfThk || S2.mdfThk : S2.bodyThk;
  }
  return S2.mdfThk;
}
var isCorner = (t) => t === "cornerBase" || t === "cornerWall";
var isNotched = (t) => t === "L" || t === "C";
var stackOn = (c) => Array.isArray(c.stack) && c.stack.length >= 2 && c.stack.every((h) => h > 0);
var stackedHeights = (c) => stackOn(c) ? c.stack : [];
var stackTotal = (c) => stackedHeights(c).reduce((a, h) => a + h, 0);
var bandStr = (b) => [b.top && "T", b.bottom && "B", b.left && "L", b.right && "R"].filter(Boolean).join(",") || "\u2014";
var bandLengthMm = (p) => (p.band.top ? p.w : 0) + (p.band.bottom ? p.w : 0) + (p.band.left ? p.h : 0) + (p.band.right ? p.h : 0);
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
function sidePanelOutline(cab2, BH, depth) {
  const D = depth ?? cab2.depth;
  if (cab2.type === "L") {
    const cw = Math.min(Math.max(0, cab2.lCutW), D - 10);
    const ch = Math.min(Math.max(0, cab2.lCutH), BH - 10);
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
  if (cab2.type === "C") {
    const cw = Math.min(Math.max(0, cab2.cCutW), D - 10);
    const th = Math.min(Math.max(0, cab2.cCutTopH), BH - 10);
    const mh = Math.max(0, cab2.cCutMidH);
    const m0 = Math.max(0, cab2.cCutOffsetFromBottom);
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
function columnLayoutIn(innerW, cols, S2) {
  const T = S2.bodyThk;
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
function columnLayout(cab2, row2, S2) {
  return columnLayoutIn(cab2.width - 2 * S2.bodyThk, row2.columns ?? [], S2);
}
function coverThk(cv, S2) {
  const mat = cv.mat ?? "mdf";
  return Number.isFinite(cv.thk) && cv.thk > 0 ? cv.thk : mat === "mdf" ? S2.mdfThk : S2.bodyThk;
}
var coverW0 = (cab2, cv) => Number.isFinite(cv.w) && cv.w > 0 ? cv.w : cv.side === "T" || cv.side === "B" ? cab2.width : cab2.depth;
var coverH0 = (cab2, cv) => Number.isFinite(cv.h) && cv.h > 0 ? cv.h : cv.side === "T" || cv.side === "B" ? cab2.depth : cab2.height;
var coverLeftThk = (cab2, S2, covers = cab2.covers ?? []) => {
  const l = covers.find((c) => c.side === "L");
  return l ? coverThk(l, S2) : 0;
};
var coverRightThk = (cab2, S2, covers = cab2.covers ?? []) => {
  const r = covers.find((c) => c.side === "R");
  return r ? coverThk(r, S2) : 0;
};
var coverSpanWidth = (cab2, S2, covers = cab2.covers ?? []) => Math.round((cab2.width + coverLeftThk(cab2, S2, covers) + coverRightThk(cab2, S2, covers)) * 10) / 10;
function coverPanelDims(cab2, S2, cv, covers = cab2.covers ?? []) {
  const thk = coverThk(cv, S2);
  const w0 = coverW0(cab2, cv);
  const w = cv.side === "T" || cv.side === "B" ? Math.max(Math.max(5, w0), coverSpanWidth(cab2, S2, covers)) : Math.max(5, w0);
  return { w: Math.round(w * 10) / 10, h: Math.max(5, Math.round(coverH0(cab2, cv) * 10) / 10), thk };
}
function columnFaceWidth(_cab, lay, S2) {
  const T = S2.bodyThk;
  return lay.w + (lay.first ? T : T / 2) + (lay.last ? T : T / 2);
}
function methodDefaultProfileId(dr, S2, cab2) {
  if (dr.profileId) return dr.profileId;
  if (!cab2) return void 0;
  const methodProfId = resolveCabinetMethod(cab2, S2).defaultDrawerProfileId;
  if (methodProfId && methodProfId !== UNIVERSAL_PROFILE_ID) return methodProfId;
  return void 0;
}
function drawerProfileOf(dr, S2, cab2) {
  const effectiveId = methodDefaultProfileId(dr, S2, cab2);
  if (effectiveId) {
    const liveProfile = S2.drawerProfiles?.find((profile) => profile.id === effectiveId);
    if (liveProfile) return liveProfile;
    if (dr.profileSnapshot?.id === effectiveId) return dr.profileSnapshot;
  }
  return resolveDrawerProfile(effectiveId, S2);
}
function drawerSettingsFor(drawer, S2, isKitchen = false, cab2) {
  const effectiveId = methodDefaultProfileId(drawer, S2, cab2);
  const profile = drawerProfileOf(drawer, S2, cab2);
  const length = Math.round(drawer.slideDepthCm);
  const sharedKitchenLength = isKitchen && (length === 45 || length === 50);
  const key = String(sharedKitchenLength ? 50 : length);
  const params = sharedKitchenLength ? { ...profile.parametersByLength?.["45"], ...profile.parametersByLength?.["50"] } : profile.parametersByLength?.[key] ?? {};
  const pattern = effectiveId ? params.holePatternX : void 0;
  return {
    ...S2,
    ...params,
    drawerBoxBackDeduct: params.drawerBoxBackDeduct ?? profile.boxBackDeductByLength?.[key] ?? profile.boxBackDeduct ?? S2.drawerBoxBackDeduct,
    drawerBoxDepthFix: params.drawerBoxDepthFix ?? profile.boxDepthFixByLength?.[key] ?? profile.boxDepthFix ?? S2.drawerBoxDepthFix,
    slideHolePatterns: pattern ? { ...S2.slideHolePatterns, [key]: pattern } : S2.slideHolePatterns
  };
}
function drawerBoxDims(faceW, drawer, S2, cab2) {
  const drawerSettings = drawerSettingsFor(drawer, S2, false, cab2);
  const slideMm = drawer.slideDepthCm * 10;
  const prof = drawerProfileOf(drawer, S2, cab2);
  const backDeduct = drawer.boxBackDeductOverride ?? drawerSettings.drawerBoxBackDeduct;
  const depthFix = drawer.boxDepthFixOverride ?? drawerSettings.drawerBoxDepthFix;
  const boxW = Math.max(drawerSettings.drawerBoxMinWidth, faceW - S2.bodyThk - backDeduct - (drawer.hidden ? drawerSettings.drawerBoxHiddenExtra : 0));
  const boxD = Math.max(drawerSettings.drawerBoxMinDepth, slideMm - depthFix);
  const sideH = Math.max(drawerSettings.drawerSideMinHeight, drawer.frontHeight - drawerSettings.drawerSideHeightDeduct);
  const fbH = Math.max(drawerSettings.drawerFrontBackMinHeight, sideH - drawerSettings.drawerFrontBackHeightDeduct);
  return { slideMm, boxW, boxD, sideH, fbH, backDeduct, profile: prof };
}
function drawerHoleHeights(drawers, S2, cab2) {
  let cum = 0;
  return drawers.map((d, i) => {
    const drawerSettings = d.slideDepthCm ? drawerSettingsFor(d, S2, false, cab2) : S2;
    const yStart = drawerSettings.drawerHoleYStart ?? FIRST_DRAWER_HOLE_HEIGHT;
    const yStep = drawerSettings.drawerHoleYStep ?? DRAWER_HEIGHT_INCREMENT;
    const y = i === 0 ? yStart : yStep + cum;
    cum += d.frontHeight;
    return y;
  });
}
function kitchenHoleHeights(drawers, S2, cab2) {
  const n = drawers.length;
  let cum = 0;
  return drawers.map((d, i) => {
    const drawerSettings = d.slideDepthCm ? drawerSettingsFor(d, S2, true, cab2) : S2;
    const start = drawerSettings.kitchenHoleYStart ?? KITCHEN_FIRST_HOLE_Y;
    const last = drawerSettings.kitchenHoleLastOffset ?? KITCHEN_LAST_DRAWER_OFFSET;
    const isLast = d.isLastDrawer !== void 0 ? d.isLastDrawer === true : i === n - 1;
    const y = isLast ? cum + last : i === 0 ? start : start + cum;
    cum += d.frontHeight;
    return y;
  });
}
function autoDrawerHoleY(drawers, isKitchen, i, S2, cab2) {
  const ys = isKitchen ? kitchenHoleHeights(drawers, S2, cab2) : drawerHoleHeights(drawers, S2, cab2);
  return ys[Math.min(i, Math.max(0, ys.length - 1))];
}
function effectiveDrawerHoleY(dr, drawers, isKitchen, i, S2, cab2) {
  return typeof dr.yOffset === "number" && Number.isFinite(dr.yOffset) ? dr.yOffset : autoDrawerHoleY(drawers, isKitchen, i, S2, cab2);
}
function drawerBank(col, rowH, S2) {
  const h = col.drawers.reduce((a, d) => a + d.frontHeight, 0);
  if (h <= 0) return { y: 0, h: 0 };
  void S2;
  const align = col.drawerAlign ?? "bottom";
  const maxY = Math.max(0, rowH - h);
  const y = align === "top" ? maxY : align === "custom" ? Math.min(Math.max(0, col.drawerOffsetY ?? 0), maxY) : 0;
  return { y, h };
}
function resolveSlidePatternX(dr, isKitchen, S2, cab2) {
  if (dr.holePatternX && dr.holePatternX.length) return dr.holePatternX;
  const dCm = Math.round(dr.slideDepthCm);
  const key = String(dCm);
  const effectiveId = methodDefaultProfileId(dr, S2, cab2);
  if (effectiveId) {
    const profile = drawerProfileOf(dr, S2, cab2);
    let profileKey = key;
    if (isKitchen && (dCm === 45 || dCm === 50)) {
      profileKey = profile.parametersByLength?.["50"]?.holePatternX || profile.holePatterns["50"] ? "50" : "45";
    }
    const pat = profile.parametersByLength?.[profileKey]?.holePatternX ?? profile.holePatterns[profileKey];
    if (pat && pat.length) return pat;
  }
  const pats = normalizeSlidePatterns(S2.slideHolePatterns);
  if (isKitchen && (dCm === 45 || dCm === KITCHEN_SLIDE_CM)) return pats["kitchen"] ?? KITCHEN_SLIDE_PATTERN;
  return pats[String(dCm)] ?? getDrawerHolePattern(dCm);
}
function doorDims(faceW, rowH, door, S2) {
  const hAuto = door.style === "inset" ? rowH - 2 * (S2.bodyThk + S2.doorGap) : rowH - 2 * S2.doorGap;
  const h = door.hOverride && door.hOverride > 0 ? Math.max(50, door.hOverride) : hAuto;
  const insetTotal = faceW - 2 * (S2.bodyThk + S2.doorGap);
  const overlayTotal = faceW - 2 * S2.doorGap;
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
function doorMaterial(door, S2) {
  if (door.material === "glass") return { mat: "mdf", thk: S2.glassThk };
  return door.material === "mdf" ? { mat: "mdf", thk: S2.mdfThk } : { mat: "plywood", thk: S2.bodyThk };
}
function effectiveHingeCount(door, leafH) {
  if (door.type === "sliding" || door.material === "poly") return 0;
  return Math.max(1, Math.min(6, door.hingeCount ?? doorHingeCount(leafH)));
}
var mdfBanded = (S2, finish) => (finish ?? S2.mdfFinish) === "oak";
var mdfBand = (S2, finish) => mdfBanded(S2, finish) ? { top: true, bottom: true, left: true, right: true } : {};
var columnHasDrawers = (c) => c.drawers.length > 0;
function generateCabinetParts(cab2, S2) {
  const T = S2.bodyThk;
  const parts = [];
  const cabinetPly = plyMaterialOf(S2, cab2);
  const method = resolveCabinetMethod(cab2, S2);
  const mk = (p) => {
    const partPly = p.material === "plywood" ? plyMaterialById(S2, p.matId ?? cabinetPly.id) : null;
    const part = {
      cabId: cab2.id,
      // cut list shows the cabinet size appended to the name (e.g. Base-01_600x720)
      cabName: `${cab2.name}_${Math.round(cab2.width)}x${Math.round(cab2.height)}`,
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
    const resolved = applyPanelOverrideToPart(part, cab2, method, axis);
    parts.push(resolved);
    return resolved;
  };
  if (isCorner(cab2.type)) buildCorner(cab2, S2, mk, T);
  else if (stackOn(cab2)) buildStackedBody(cab2, S2, mk, T);
  else buildBody(cab2, S2, mk, T);
  (cab2.covers ?? []).forEach((cv) => {
    const mat = cv.mat ?? "mdf";
    const dims = coverPanelDims(cab2, S2, cv);
    const thk = dims.thk;
    const w = dims.w;
    const h = dims.h;
    const label = cv.side === "L" ? "Left" : cv.side === "R" ? "Right" : cv.side === "T" ? "Top" : "Bottom";
    const tB = cv.side === "T" || cv.side === "B";
    const finish = mat === "mdf" ? cv.finish ?? S2.mdfFinish : "white";
    const matId = mat === "plywood" ? cv.matId ?? plyMaterialOf(S2, cab2).id : void 0;
    const matName = mat === "mdf" ? finish === "oak" ? `MDF oak ${thk}mm` : `MDF white ${thk}mm` : `plywood ${thk}mm`;
    const spanNote = tB ? ` \xB7 spans cabinet ${Math.round(cab2.width)} + L/R covers \u2192 ${Math.round(w)} (centered)` : "";
    mk({
      name: `Cover panel ${label}`,
      w,
      h,
      material: mat,
      thickness: thk,
      matId,
      band: mat === "plywood" ? { top: true, bottom: true, left: true, right: true } : mdfBand(S2, finish),
      grain: mat === "plywood" || finish === "oak",
      noRotate: tB,
      note: `cover ${label.toLowerCase()} \xB7 ${matName}${spanNote} \xB7 ${mat === "plywood" || finish === "oak" ? "banding: LWLW" : "white MDF \xB7 no banding"}`
    });
  });
  for (const part of parts) {
    const cutouts = (cab2.cutouts ?? []).filter(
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
  if (cab2.qty > 1) parts.forEach((p) => p.qty *= cab2.qty);
  return parts;
}
function fullDoorColumns(cab2) {
  const cols = /* @__PURE__ */ new Set();
  cab2.rows.forEach((r) => {
    r.columns.forEach((c, ci) => {
      if (c.door && c.door.full) cols.add(ci);
    });
  });
  return cols;
}
function buildBody(cab2, S2, mk, T) {
  const kick = kickH(cab2, S2);
  const BH = cab2.height - kick;
  const cabinetPly = plyMaterialOf(S2, cab2);
  const W = cab2.width;
  const method = resolveCabinetMethod(cab2, S2);
  const customMethod = methodUsesCustomGeometry(method);
  const joint = solveCarcassJoints(cab2, S2, method, BH, frontThk(cab2, S2), backThkOf(cab2, S2));
  const D = joint.depthMm;
  const insideW = joint.insideW;
  const notch = isNotched(cab2.type);
  const outline = sidePanelOutline(cab2, joint.sideH, D);
  const sideL = mk({
    panelKey: "side-L",
    name: "Side panel L",
    w: D,
    h: joint.sideH,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("side-L", method, { right: true }),
    note: `${notch ? `${cab2.type} notched \xB7 ` : ""}${customMethod ? `${joint.topOver || joint.bottomOver ? "underpass \xB7 " : ""}` : ""}banding: front`
  });
  const sideR = mk({
    panelKey: "side-R",
    name: "Side panel R",
    w: D,
    h: joint.sideH,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("side-R", method, { left: true }),
    note: `${notch ? `${cab2.type} notched \xB7 ` : ""}mirrored \xB7 banding: front`
  });
  if (notch) {
    sideL.shape = "poly";
    sideL.outline = outline;
    sideR.shape = "poly";
    sideR.outline = mirrorOutline(outline, D);
  }
  const slot = cab2.slot ?? "none";
  const slotFromFront = cab2.slotFromFront != null && cab2.slotFromFront > 0 ? cab2.slotFromFront : S2.slotFromFront;
  if (slot !== "none" && !notch) {
    const sw = Math.max(6, cab2.slotWidth != null && cab2.slotWidth > 0 ? cab2.slotWidth : S2.slotWidth);
    const cx = D - Math.max(sw, slotFromFront);
    const x1 = cx - sw / 2;
    const x2 = cx + sw / 2;
    if (x1 > 8 && x2 < D - 8) {
      const targets = slot === "left" ? [sideL] : slot === "right" ? [sideR] : [sideL, sideR];
      const slotOverhang = resolveNonNegSetting(S2.linearSlotOverhangMm, LINEAR_SLOT_OVERHANG_MM);
      targets.forEach((sp) => {
        const isR = sp === sideR;
        sp.grooves.push({ x1: isR ? D - x2 : x1, y1: -slotOverhang, x2: isR ? D - x1 : x2, y2: sp.h + slotOverhang, width: sw, kind: "slot" });
        sp.note = `${sp.note} \xB7 slot ${sw}mm (+${slotOverhang}mm/end) @ ${Math.round(slotFromFront)}mm from front${isR ? " (mirrored)" : ""}`;
      });
    }
  }
  const isSinkBox = cab2.boxType === "sink";
  const topRailsMode = isSinkBox || cab2.topPanelMode === "rails";
  const bottomRailsMode = cab2.bottomPanelMode === "rails";
  const topRailD = Math.min(D, Math.max(40, resolvedTopRailDepth(cab2)));
  const bottomRailD = Math.min(D, Math.max(40, resolvedBottomRailDepth(cab2)));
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
  const backPlan = resolveCabinetBackPlan(cab2, S2, { boxIndex: 0, boxRows: cab2.rows, boxH: BH });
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
  if (kick > 0 && S2.kickInNesting !== false && joint.plinthMode === "separate-box") {
    mk({
      panelKey: "kick-front",
      name: "Toe kick front",
      w: Math.max(20, W - 10),
      h: kick,
      material: "plywood",
      thickness: T,
      matId: defaultPlyId(S2),
      note: "front plinth (W - 10) \xB7 75mm front setback"
    });
    mk({
      panelKey: "kick-side",
      name: "Toe kick side",
      w: Math.max(20, cab2.depth - 75 - T),
      h: kick,
      qty: 2,
      material: "plywood",
      thickness: T,
      matId: defaultPlyId(S2),
      note: "plinth side ((D - 75) - T)"
    });
  }
  if (backPlan.mode !== "none") {
    const plyBack = cab2.backMaterial === "plywood";
    const backT = plyBack ? T : S2.backThk;
    const modeNote = joint.backMode === "grooved" ? ` \xB7 grooved (+${joint.grooveDepthMm}mm dado)` : joint.backMode === "rabbeted" ? ` \xB7 rabbeted (+${joint.grooveDepthMm}mm)` : joint.backMode === "inset" ? " \xB7 inset" : "";
    if (backPlan.mode === "full") {
      const backW = joint.backW;
      const backH = joint.backH;
      const backUsable = {
        w: Math.max(100, (S2.sheetW || 1220) - 2 * Math.max(0, S2.sheetMargin || 0)),
        h: Math.max(100, (S2.sheetH || 2440) - 2 * Math.max(0, S2.sheetMargin || 0))
      };
      const maxSheetDim = Math.max(backUsable.w, backUsable.h);
      const minSheetDim = Math.min(backUsable.w, backUsable.h);
      const fitsSheet = Math.max(backW, backH) <= maxSheetDim + 0.01 && Math.min(backW, backH) <= minSheetDim + 0.01;
      const baseNote = plyBack ? `full cabinet back \xB7 PLYWOOD ${backT}mm \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}` : `full cabinet back \xB7 follows ${cabinetPly.name} \xB7 ${S2.backThk}mm${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}`;
      if (!fitsSheet && cab2.splitBack !== false) {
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
          note: plyBack ? `partial division back ${p.label} (${backPlan.enabledDivisions}/${backPlan.totalDivisions}) \xB7 PLYWOOD ${backT}mm \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}` : `partial division back ${p.label} (${backPlan.enabledDivisions}/${backPlan.totalDivisions}) \xB7 follows ${cabinetPly.name} \xB7 ${S2.backThk}mm${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}`
        });
      }
    }
  }
  const fullDoorCols = fullDoorColumns(cab2);
  let y0 = 0;
  cab2.rows.forEach((row2, ri) => {
    const lays = columnLayout(cab2, row2, S2);
    if (ri > 0) {
      const isQarnawiRow = method.id === QARNAWI_METHOD_ID;
      const cabSRow = isQarnawiRow ? resolveCabinetShelfSettings(cab2, S2) : null;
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
    const divDepth = method.id === QARNAWI_METHOD_ID ? Math.max(40, D - resolveCabinetShelfSettings(cab2, S2).shelfFrontSetback) : D;
    lays.forEach((lay, ci) => {
      if (lay.last) return;
      const dvBand = oppositeL ? { left: true } : { right: true };
      const dv = mk({
        panelKey: `upright:${row2.id}:${lay.col.id}`,
        name: `Vertical divider R${ri + 1}C${ci + 1}`,
        w: divDepth,
        h: Math.max(20, row2.h - S2.dividerDeduct),
        material: "plywood",
        thickness: T,
        band: methodDefaultBand("divider", method, dvBand),
        note: `${method.id === QARNAWI_METHOD_ID ? `shelf depth (D \u2212 ${resolveCabinetShelfSettings(cab2, S2).shelfFrontSetback}mm)` : "side depth"} \xD7 row \u2212 ${S2.dividerDeduct}mm \xB7 banding: front${oppositeL ? " (opposite Side L)" : ""}`
      });
      lay.divider = dv;
    });
    lays.forEach((lay, ci) => {
      const faceW = lays.length === 1 ? W : columnFaceWidth(cab2, lay, S2);
      const tag = lays.length > 1 ? ` R${ri + 1}C${ci + 1}` : ` R${ri + 1}`;
      buildColumn(cab2, S2, mk, lay, faceW, row2.h, y0, tag, {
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
        parentTopY: cab2.rows.reduce((sum, rr) => sum + rr.h, 0)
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
function buildStackedBody(cab2, S2, mk, T) {
  const kick = kickH(cab2, S2);
  const cabinetPly = plyMaterialOf(S2, cab2);
  const W = cab2.width;
  const method = resolveCabinetMethod(cab2, S2);
  const heights = stackedHeights(cab2);
  const fullH = heights.reduce((a, h) => a + h, 0) - kick;
  const slot = cab2.slot ?? "none";
  const fullDoorCols = fullDoorColumns(cab2);
  const cabDoor = cab2.fullDoor && cab2.fullDoor !== "off";
  heights.forEach((bh, bi) => {
    const bKick = bi === 0 ? kick : 0;
    const bH = Math.max(40, bh - bKick);
    const joint = solveCarcassJoints(cab2, S2, method, bH, frontThk(cab2, S2), backThkOf(cab2, S2));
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
    const slotFromFront2 = cab2.slotFromFront != null && cab2.slotFromFront > 0 ? cab2.slotFromFront : S2.slotFromFront;
    if (slot !== "none") {
      const sw = Math.max(6, cab2.slotWidth != null && cab2.slotWidth > 0 ? cab2.slotWidth : S2.slotWidth);
      const cx = D - Math.max(sw, slotFromFront2);
      const x1 = cx - sw / 2;
      const x2 = cx + sw / 2;
      if (x1 > 8 && x2 < D - 8) {
        const targets = slot === "left" ? [sideL] : slot === "right" ? [sideR] : [sideL, sideR];
        const slotOverhang = resolveNonNegSetting(S2.linearSlotOverhangMm, LINEAR_SLOT_OVERHANG_MM);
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
    const rows = cab2.rows.map((r, i) => ({ r, i })).filter(({ r }) => (r.box ?? 0) === bi);
    const boxBackPlan = resolveCabinetBackPlan(cab2, S2, {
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
    if (bi === 0 && bKick > 0 && S2.kickInNesting !== false && joint.plinthMode === "separate-box") {
      mk({
        panelKey: "kick-front",
        name: "Toe kick front",
        w: Math.max(20, W - 10),
        h: bKick,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S2),
        note: "front plinth (W - 10) \xB7 75mm front setback"
      });
      mk({
        panelKey: "kick-side",
        name: "Toe kick side",
        w: Math.max(20, cab2.depth - 75 - T),
        h: bKick,
        qty: 2,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S2),
        note: "plinth side ((D - 75) - T)"
      });
    }
    if (boxBackPlan.mode !== "none") {
      const plyBack = cab2.backMaterial === "plywood";
      const backT = plyBack ? T : S2.backThk;
      const modeNote = joint.backMode === "grooved" ? ` \xB7 grooved (+${joint.grooveDepthMm}mm dado)` : joint.backMode === "rabbeted" ? ` \xB7 rabbeted (+${joint.grooveDepthMm}mm)` : joint.backMode === "inset" ? " \xB7 inset" : "";
      if (boxBackPlan.mode === "full") {
        const backW = joint.backW;
        const backH = joint.backH;
        const backUsable = {
          w: Math.max(100, (S2.sheetW || 1220) - 2 * Math.max(0, S2.sheetMargin || 0)),
          h: Math.max(100, (S2.sheetH || 2440) - 2 * Math.max(0, S2.sheetMargin || 0))
        };
        const fitsSheet = Math.max(backW, backH) <= Math.max(backUsable.w, backUsable.h) + 0.01 && Math.min(backW, backH) <= Math.min(backUsable.w, backUsable.h) + 0.01;
        const baseNote = plyBack ? `box ${bi + 1} back \xB7 PLYWOOD ${backT}mm \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}` : `box ${bi + 1} back \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}`;
        if (!fitsSheet && cab2.splitBack !== false) {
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
            note: plyBack ? `box ${bi + 1} partial back ${p.label} (${boxBackPlan.enabledDivisions}/${boxBackPlan.totalDivisions}) \xB7 PLYWOOD ${backT}mm \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}` : `box ${bi + 1} partial back ${p.label} (${boxBackPlan.enabledDivisions}/${boxBackPlan.totalDivisions}) \xB7 follows ${cabinetPly.name} \xB7 ${S2.backThk}mm${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}`
          });
        }
      }
    }
    let y0 = 0;
    rows.forEach(({ r, i }, idx) => {
      const lays = columnLayout(cab2, r, S2);
      const jointBox = joint;
      if (idx > 0) {
        const isQarnawiRow = method.id === QARNAWI_METHOD_ID;
        const cabSRow = isQarnawiRow ? resolveCabinetShelfSettings(cab2, S2) : null;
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
      const stackDivDepth = stackMethod.id === QARNAWI_METHOD_ID ? Math.max(40, jointBox.depthMm - resolveCabinetShelfSettings(cab2, S2).shelfFrontSetback) : jointBox.depthMm;
      lays.forEach((lay, ci) => {
        if (lay.last) return;
        const dvBand = stackOppositeL ? { left: true } : { right: true };
        const dv = mk({
          name: `Vertical divider R${i + 1}C${ci + 1}${bTag}`,
          w: stackDivDepth,
          h: Math.max(20, r.h - S2.dividerDeduct),
          material: "plywood",
          thickness: T,
          band: methodDefaultBand("divider", stackMethod, dvBand),
          note: `${stackMethod.id === QARNAWI_METHOD_ID ? `shelf depth (D \u2212 ${resolveCabinetShelfSettings(cab2, S2).shelfFrontSetback}mm)` : "side depth"} \xD7 row \u2212 ${S2.dividerDeduct}mm \xB7 banding: front${stackOppositeL ? " (opposite Side L)" : ""}`
        });
        lay.divider = dv;
      });
      lays.forEach((lay, ci) => {
        const faceW = lays.length === 1 ? W : columnFaceWidth(cab2, lay, S2);
        const tag = `${bTag} R${i + 1}${lays.length > 1 ? `C${ci + 1}` : ""}`;
        buildColumn(cab2, S2, mk, lay, faceW, r.h, y0, tag, {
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
  if (cabDoor) genCabinetFullDoor(S2, mk, cab2);
}
function buildColumn(cab2, S2, mk, lay, faceW, rowH, y0, tag, sides) {
  const T = S2.bodyThk;
  const cabS = resolveCabinetShelfSettings(cab2, S2);
  const col = lay.col;
  const D = sides.depthMm ?? effectiveCarcassDepth(cab2, S2);
  const ySideOff = sides.sideYOffset ?? 0;
  const topOver = sides.topOver === true;
  const centerDivY = sides.centerDividerY !== false;
  const shortDivThreshold = sides.shortDividerThresholdMm ?? 330;
  const narrowEmpty = isNarrowEmptyCabinet(cab2);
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
      const subLays = columnLayoutIn(lay.w, sub.columns, S2);
      const subMethod = resolveCabinetMethod(cab2, S2);
      const subDivDepth = subMethod.id === QARNAWI_METHOD_ID ? Math.max(40, D - cabS.shelfFrontSetback) : D;
      const subDividers = [];
      subLays.forEach((sl, sci) => {
        if (!sl.last) {
          subDividers[sci] = mk({
            panelKey: `subcol:${col.id}:${si}:${sci}`,
            name: `Sub col divider${tag}.${si + 1}C${sci + 1}`,
            w: subDivDepth,
            h: Math.max(20, subH - S2.dividerDeduct),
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
        buildColumn(cab2, S2, mk, sl, subFaceW, subH, sy, `${tag}.${si + 1}${subLays.length > 1 ? `C${sci + 1}` : ""}`, {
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
    const holeDepth = kind === "slide" ? resolvePositiveSetting(S2.slideHoleDepth, 12) : resolvePositiveSetting(S2.shelfPinDepth, 12);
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
    const holeDepth = kind === "slide" ? resolvePositiveSetting(S2.slideHoleDepth, 12) : resolvePositiveSetting(S2.shelfPinDepth, 12);
    part.holes.push({ x: holeX, y: clamp(rawY, 8, part.h - 8), dia, depth: holeDepth, kind });
    if (kind === "slide") part.drawerSlideFrontEdge = flipX ? "left" : "right";
  };
  const bank = hasDr ? drawerBank(col, rowH, S2) : { y: 0, h: 0 };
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
    const minShelfY = ySideOff > 0 ? ySideOff + 8 : S2.bodyThk + 4;
    const maxShelfY = topOver ? ySideOff + sides.L.h - 8 : ySideOff + sides.L.h - S2.bodyThk - 4;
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
    const minSplitShelfY = ySideOff > 0 ? ySideOff + 8 : S2.bodyThk + 4;
    const maxSplitShelfY = topOver ? ySideOff + sides.L.h - 8 : ySideOff + sides.L.h - S2.bodyThk - 4;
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
  const hBox = narrowEmpty ? { enabled: false, boxW: 0, boxH: 0, boxD: 0, count: 0, effectiveDrawers: [] } : resolveHiddenDrawerBox(col, cab2, S2, rowH);
  let innerBoxL = null;
  let innerBoxR = null;
  if (hBox.enabled) {
    const { boxW: innerBoxW, boxH: innerBoxH, boxD: innerBoxD, count: boxCount } = hBox;
    const boxNote = `inner box (${boxCount} hidden drawer${boxCount > 1 ? "s" : ""} \xB7 no top/bottom) \xB7 outer box width ${Math.round(innerBoxW)}mm (W \u2212 ${S2.dividerDeduct} \u2212 100) \xB7 ${Math.round(innerBoxH)}\xD7${Math.round(innerBoxD)}mm`;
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
    const effectiveCabWForDrawers = hBox.enabled ? hBox.boxW + S2.drawerBoxFrontDeduct : cab2.width;
    const effectiveLayWForDrawers = hBox.enabled ? hBox.boxW : lay.w;
    activeDrawers.forEach((dr0, i) => {
      const dr = hBox.enabled ? { ...dr0, hidden: false, frontMdf: false } : dr0;
      const drawerSettings = drawerSettingsFor(dr, S2, cab2.isKitchen, cab2);
      const pattern = resolveSlidePatternX(dr, cab2.isKitchen, drawerSettings, cab2);
      const localHoleY = effectiveDrawerHoleY(dr, activeDrawers, cab2.isKitchen, i, S2, cab2);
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
      if (cab2.isKitchen) genKitchenDrawer(drawerSettings, mk, dr, hBox.enabled ? hBox.boxW : faceW, tag, i, cab2);
      else genStandardDrawer(drawerSettings, mk, dr, hBox.enabled ? hBox.boxW : faceW, tag, i, effectiveCabWForDrawers, effectiveLayWForDrawers, cab2);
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
        const subBank = drawerBank(sub, subH, S2);
        sub.drawers.forEach((dr, di) => {
          const d2 = dr;
          const drawerSettings = drawerSettingsFor(d2, S2, cab2.isKitchen, cab2);
          const pattern = resolveSlidePatternX(d2, cab2.isKitchen, drawerSettings, cab2);
          const ySub = clamp(y0 + si * subH + subBank.y + effectiveDrawerHoleY(d2, sub.drawers, cab2.isKitchen, di, S2, cab2), minSubDrawerY, maxSubDrawerY);
          pattern.forEach((p) => {
            const xL = D - p;
            drillLeft(xL, ySub, drawerSettings.slideHoleDiameter, "slide");
            drillRight(xL, ySub, drawerSettings.slideHoleDiameter, "slide");
          });
          if (cab2.isKitchen) genKitchenDrawer(drawerSettings, mk, d2, lay.w, stag, di, cab2);
          else genStandardDrawer(drawerSettings, mk, d2, lay.w, stag, di, void 0, void 0, cab2);
        });
      } else if (sub.fixed) {
        mk({
          name: `Fixed panel${stag}`,
          w: lay.w - 2 * S2.doorGap,
          h: subH - S2.doorGap,
          material: "mdf",
          thickness: S2.mdfThk,
          band: mdfBand(S2),
          grain: false,
          note: mdfBanded(S2) ? "sub-section MDF oak \xB7 banding: LWLW" : "sub-section MDF white \xB7 no banding"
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
    genDoor(S2, mk, col.door, faceW, col.door.full && sides.fullH ? sides.fullH : rowH, tag, col.id, {
      cab: cab2,
      doorStartY: col.door.full ? 0 : y0,
      spanH: col.door.full && sides.fullH ? sides.fullH : rowH,
      col,
      isFullSpan: !!col.door.full
    });
  if (col.fixed)
    mk({
      name: `Fixed panel${tag}`,
      w: faceW - 2 * S2.doorGap,
      h: rowH - S2.doorGap,
      material: "mdf",
      thickness: S2.mdfThk,
      band: mdfBand(S2),
      grain: false,
      note: mdfBanded(S2) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"
    });
  if (col.mdfBack) {
    const thk = Math.max(6, col.mdfBackThk || S2.mdfThk);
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
    const railDia = cabS.railHoleDiameter ?? S2.railHoleDiameter ?? 4;
    const offset1 = Math.max(8, cabS.railHoleTopOffset1 ?? S2.railHoleTopOffset1 ?? 70);
    const offset2 = Math.max(8, cabS.railHoleTopOffset2 ?? S2.railHoleTopOffset2 ?? 102);
    const railDepth = clamp(cabS.railHoleDepth ?? S2.railHoleDepth ?? 1, 0.5, Math.max(0.5, T));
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
        ys.push(clamp(y0 + S2.railDouble2 - yOff, minY, maxY));
        if (railSpacing > 0.01) {
          ys.push(clamp(y0 + S2.railDouble2 - railSpacing - yOff, minY, maxY));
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
      const minRailShelfY = ySideOff > 0 ? ySideOff + 8 : S2.bodyThk + 4;
      const maxRailShelfY = Math.min(
        y0 + rowH - S2.bodyThk - 4,
        topOver ? ySideOff + sides.L.h - 8 : ySideOff + sides.L.h - S2.bodyThk - 4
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
function railShelfYs(col, S2, rowH) {
  const rail = col.rail ?? "off";
  if (rail === "off" || !col.railShelf) return [];
  const rh = col.railHeight ?? (rail === "suits" ? S2.railSuitsH : rail === "dresses" ? S2.railDressesH : S2.railDouble1);
  const space = Math.max(0, rowH - rh);
  const lo = rh + 10;
  const hi = Math.max(lo, rowH - 10);
  if ((col.railShelfMode ?? "auto") === "manual" && (col.shelfPositions?.length ?? 0) > 0) {
    const count = Math.max(1, Math.round(col.railShelfCount ?? (col.shelfPositions?.length ?? 1)));
    return (col.shelfPositions ?? []).slice(0, count).map((y) => clamp(y, lo, hi));
  }
  const firstGap = Math.max(10, Math.min(150, S2.railShelfGap || 60));
  if (space < firstGap + 40) return [];
  const firstY = Math.min(rh + firstGap, hi);
  const rest = Math.max(0, rowH - firstY);
  const minGap = Math.max(50, S2.railShelfMinGap || 250);
  let extras = Math.max(0, Math.floor(rest / minGap) - 1);
  if (extras === 0 && rest >= minGap * 1.5) extras = 1;
  const n = 1 + extras;
  if (n === 1) return [firstY];
  return Array.from({ length: n }, (_, k) => k === 0 ? firstY : firstY + rest * k / n);
}
var clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
function resolveHiddenDrawerBox(col, cab2, S2, rowH) {
  const mode = col.hiddenDrawerBox ?? "off";
  if (mode === "off" || cab2.isKitchen) {
    return { enabled: false, mode: "off", count: 0, boxW: 0, boxH: 0, boxD: 0, sideInset: 50, effectiveDrawers: [] };
  }
  const presetCount = mode === "5" ? 5 : mode === "4" ? 4 : mode === "3" ? 3 : 2;
  const count = mode === "custom" ? Math.max(1, Math.min(12, Math.round(col.hiddenDrawerBoxCount ?? presetCount))) : presetCount;
  const defaultH = mode === "5" ? 1250 : mode === "4" ? 1e3 : mode === "3" ? 750 : mode === "2" ? 500 : Math.max(180, count * 250);
  const rawH = mode === "custom" ? col.hiddenDrawerBoxHeight ?? defaultH : defaultH;
  const maxAllowedH = rowH && rowH > 120 ? Math.max(120, Math.round(rowH)) : 2400;
  const boxH = Math.max(120, Math.min(maxAllowedH, Math.round(rawH)));
  const maxAllowedD = Math.max(120, Math.round(cab2.depth || 470));
  const rawD = mode === "custom" ? col.hiddenDrawerBoxDepth ?? 470 : 470;
  const boxD = Math.max(120, Math.min(maxAllowedD, Math.round(rawD)));
  const boxW = Math.max(S2.drawerBoxMinWidth, Math.round(cab2.width - S2.dividerDeduct - 100));
  const sideInset = Math.max(0, Math.round((cab2.width - S2.dividerDeduct - boxW) / 2));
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
function genStandardDrawer(S2, mk, dr, faceW, tag, i, cabOuterW, sectionW, cab2) {
  const drawerSettings = drawerSettingsFor(dr, S2, false, cab2);
  const { boxD, sideH, fbH, slideMm, backDeduct } = drawerBoxDims(faceW, dr, drawerSettings, cab2);
  const dt = drawerSettings.drawerThk;
  const label = dr.hidden ? "Hidden drawer" : "Drawer";
  const secW = sectionW ?? faceW;
  const outerW = cabOuterW ?? faceW;
  if (dr.frontMdf) {
    if (dr.hidden) {
      mk({
        name: `${label} front${tag} #${i + 1}`,
        w: Math.max(60, secW - drawerSettings.hiddenFrontDeduct),
        h: dr.frontHeight - S2.doorGap,
        material: "mdf",
        thickness: S2.mdfThk,
        band: mdfBand(S2),
        grain: false,
        note: `inlaid ${drawerSettings.hiddenFrontInset}mm inside \xB7 section width \u2212 ${drawerSettings.hiddenFrontDeduct} \xB7 ${mdfBanded(S2) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"}`
      });
    } else {
      mk({
        name: `${label} front${tag} #${i + 1}`,
        w: faceW - 2 * S2.doorGap,
        h: dr.frontHeight - S2.doorGap,
        material: "mdf",
        thickness: S2.mdfThk,
        band: mdfBand(S2),
        grain: false,
        note: `overlay front \xB7 ${slideMm}mm slide \xB7 ${mdfBanded(S2) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"}`
      });
    }
  }
  const cabMethod = cab2 ? resolveCabinetMethod(cab2, S2) : null;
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
  const cabinetPly = cab2 ? plyMaterialOf(S2, cab2) : plyMaterialById(S2, null);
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
function genKitchenDrawer(S2, mk, dr, faceW, tag, i, cab2) {
  const drawerSettings = drawerSettingsFor(dr, S2, true, cab2);
  const hiddenDeduct = kitchenHiddenDeductMm(dr, drawerSettings);
  const hiddenModeLabel = dr.hidden ? dr.hiddenDeductMode === "half" ? `HALF HIDDEN \u2212${hiddenDeduct}mm` : `FULL HIDDEN \u2212${hiddenDeduct}mm` : "";
  const label = dr.hidden ? dr.hiddenDeductMode === "half" ? "Half hidden kitchen drawer" : "Full hidden kitchen drawer" : "Kitchen drawer";
  const slideCm = Math.round(dr.slideDepthCm ?? KITCHEN_SLIDE_CM);
  if (dr.frontMdf)
    mk({
      name: `${label} front${tag} #${i + 1}`,
      w: faceW - 2 * S2.doorGap,
      h: dr.frontHeight - S2.doorGap,
      material: "mdf",
      thickness: S2.mdfThk,
      band: mdfBand(S2),
      grain: false,
      note: `${dr.hidden ? `inlaid ${drawerSettings.hiddenFrontInset}mm inside \xB7 ${hiddenModeLabel}` : "overlay front"} \xB7 kitchen \xB7 ${mdfBanded(S2) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"}`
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
function genCabinetFullDoor(S2, mk, cab2) {
  const fd = cab2.fullDoor;
  if (!fd || fd === "off") return;
  const kick = kickH(cab2, S2);
  const BH = cab2.height - kick;
  const raw = fd;
  const isGlass = raw.startsWith("glass");
  const suffix = raw.includes("-") ? raw.split("-")[1] : "";
  const type = suffix === "double" ? "double" : suffix === "left" || suffix === "right" ? "single" : cab2.width > 620 ? "double" : "single";
  const swing = suffix === "right" ? "right" : "left";
  const door = {
    type,
    style: "overlay",
    swing,
    material: isGlass ? "glass" : "mdf",
    finish: S2.mdfFinish,
    mdfThk: S2.mdfThk,
    hingeBrand: "Universal 35mm",
    hasHandle: true,
    handlePos: "center",
    full: true,
    hingeCount: cab2.fullDoorHinges,
    hOverride: cab2.fullDoorHOverride != null && cab2.fullDoorHOverride > 0 ? cab2.fullDoorHOverride : void 0,
    wOverride: cab2.fullDoorWOverride != null && cab2.fullDoorWOverride > 0 ? cab2.fullDoorWOverride : void 0
  };
  genDoor(S2, mk, door, cab2.width, BH, " CABINET", "cab", {
    cab: cab2,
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
function collectDoorObstacleBands(cab2, S2, col, doorStartY, doorSpanH, isFullSpan) {
  const T = S2.bodyThk;
  const cabS = resolveCabinetShelfSettings(cab2, S2);
  const bands = [];
  const pushCenter = (cy) => bands.push({ lo: cy - T / 2, hi: cy + T / 2 });
  if (isFullSpan) {
    let cumY = 0;
    const heights = stackOn(cab2) ? stackedHeights(cab2) : [cab2.height];
    heights.forEach((bh, bi) => {
      const bKick = bi === 0 ? kickH(cab2, S2) : 0;
      const bH = Math.max(40, bh - bKick);
      if (bi > 0) bands.push({ lo: cumY - T, hi: cumY + T });
      const rowsInBox = stackOn(cab2) ? cab2.rows.filter((r) => (r.box ?? 0) === bi) : cab2.rows;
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
    cab2.rows.forEach((r) => {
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
    const bank = hasDr ? drawerBank(c, entry.rowH, S2) : { y: 0, h: 0 };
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
function genDoor(S2, mk, door, faceW, rowH, tag, colId = "cab", ctx) {
  if (door.material === "glass") return;
  const { w: dw, h: dh, count } = doorDims(faceW, rowH, door, S2);
  const { mat, thk } = doorMaterial(door, S2);
  const matNote = door.material === "mdf" ? `MDF ${thk}mm` : `Plywood ${thk}mm`;
  const fullNote = door.full ? " \xB7 FULL HEIGHT (spans all boxes)" : "";
  const finish = door.material === "mdf" ? door.finish ?? S2.mdfFinish : "white";
  const band = door.material === "mdf" ? mdfBand(S2, finish) : { top: true, bottom: true, left: true, right: true };
  const finishNote = door.material === "mdf" ? finish === "oak" ? " \xB7 MDF oak \xB7 banding: LWLW" : " \xB7 MDF white \xB7 no banding" : " \xB7 banding: LWLW";
  const nHinges = effectiveHingeCount(door, dh);
  const baseCupYs = hingeCupYs(dh, nHinges);
  const bands = ctx?.cab && door.material === "mdf" && nHinges > 0 ? collectDoorObstacleBands(ctx.cab, S2, ctx.col ?? null, ctx.doorStartY ?? 0, ctx.spanH ?? rowH, !!ctx.isFullSpan) : [];
  const solved = door.material === "mdf" && nHinges > 0 ? solveMdfHingePositions(dh, baseCupYs, bands, S2.hingeCupDiameter, S2.doorGap, ctx?.doorStartY ?? 0) : { ys: baseCupYs, hasConflict: false };
  const cupYs = solved.ys;
  const shiftedByShelf = cupYs.some((y, idx) => Math.abs(y - (baseCupYs[idx] ?? y)) > 0.5);
  const cupX = (j) => {
    const hingedLeft = count === 1 ? door.swing === "left" : j === 0;
    return hingedLeft ? S2.hingeCupEdge : dw - S2.hingeCupEdge;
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
        { x: cx, y, dia: S2.hingeCupDiameter, depth: S2.hingeCupDepth, kind: "hinge" },
        { x: screwX, y: sy1, dia: 8, depth: 12, kind: "hinge-screw" },
        { x: screwX, y: sy2, dia: 8, depth: 12, kind: "hinge-screw" }
      ];
    }) : [];
    const hingeNote = door.type === "sliding" ? " \xB7 sliding track" : door.material === "poly" ? " \xB7 no hinge cups" : ` \xB7 ${nHinges}\xD7 Universal 35mm hinge \xD8${S2.hingeCupDiameter} cup + 2\xD7 \xD88mm bores${shiftedByShelf ? " (shelf-safe)" : ""}`;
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
function buildCorner(cab2, S2, mk, T) {
  const kick = kickH(cab2, S2);
  const BH = cab2.height - kick;
  const resolved = resolveCornerGeometry(cab2);
  if (resolved.isLegacy) {
    const W2 = cab2.width;
    const D2 = cab2.depth;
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
    if (cab2.type === "cornerWall") {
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
    if (kick > 0 && S2.kickInNesting !== false) {
      mk({
        panelKey: "kick-front",
        name: "Toe kick front",
        w: Math.max(20, Ld2 - 20),
        h: kick,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S2),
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
        matId: defaultPlyId(S2),
        note: "plinth side ((D - 75) - T)"
      });
    }
    cab2.rows.forEach((row2, ri) => {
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
      if (col.door) genDoor(S2, mk, col.door, Ld2, row2.h, ` R${ri + 1}`);
      if (columnHasDrawers(col)) col.drawers.forEach((dr, i) => genStandardDrawer(S2, mk, dr, Ld2, ` R${ri + 1}`, i, void 0, void 0, cab2));
    });
    return;
  }
  const { outline, w: W, d: D, sideCount, style, syncScope, blindInfo, returnEdges, wallEdges, edgeRoles } = resolved;
  const isBlind = style === "blindBase" || style === "leMans";
  const shapeNote = `${sideCount}-sided \xB7 ${style}`;
  const plyBack = cab2.backMaterial === "plywood";
  const backMat = plyBack ? "plywood" : "back";
  const backT = backThkOf(cab2, S2);
  const cabS = resolveCabinetShelfSettings(cab2, S2);
  const frontSetback = Math.min(40, Math.max(4, cabS.shelfFrontSetback));
  const shelfElevations = [];
  if (syncScope === "full") {
    let curY = 0;
    cab2.rows.forEach((row2) => {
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
    if (kick > 0 && S2.kickInNesting !== false) {
      mk({
        panelKey: "kick-front",
        name: "Toe kick front",
        w: Math.max(20, W),
        h: kick,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S2),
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
        matId: defaultPlyId(S2),
        note: "plinth side ((D \u2212 75) \u2212 T)"
      });
    }
    cab2.rows.forEach((row2, ri) => {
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
      if (col.door) genDoor(S2, mk, col.door, blindInfo.doorOpeningMm, row2.h, ` R${ri + 1}`);
      if (columnHasDrawers(col)) col.drawers.forEach((dr, i) => genStandardDrawer(S2, mk, dr, blindInfo.doorOpeningMm, ` R${ri + 1}`, i, void 0, void 0, cab2));
    });
    return;
  }
  const isHMinus33 = cab2.cornerSpec?.constructionMethod === "h-minus-33";
  const sideH = isHMinus33 ? Math.max(40, Math.round((BH - 2 * T) * 10) / 10) : BH;
  const topBotInsets = syncScope === "full" && !isHMinus33 ? edgeRoles.map((r) => r === "structural" ? T : r === "backVeneer" ? backT : 0) : outline.map(() => 0);
  const topBotRaw = offsetPolygonEdgesInward(outline, topBotInsets);
  const topBotBounds = polygonBounds(topBotRaw);
  const topBotNorm = normalizeOutline(topBotRaw);
  const spindleHole = resolved.lazySusanSpindleHole && cab2.cornerSpec ? (() => {
    const tray = buildLazySusanTrayPath(W, D, cab2.cornerSpec.returnDepthMm, resolved.hand);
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
  if (kick > 0 && S2.kickInNesting !== false) {
    mk({
      panelKey: "kick-front",
      name: "Toe kick front",
      w: Math.max(20, Ld - 20),
      h: kick,
      material: "plywood",
      thickness: T,
      matId: defaultPlyId(S2),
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
        matId: defaultPlyId(S2),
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
        matId: defaultPlyId(S2),
        note: `return plinth ((${retA} \u2212 75) \u2212 ${T})`
      });
      mk({
        panelKey: "kick-side-2",
        name: "Toe kick side e4",
        w: sideB,
        h: kick,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S2),
        note: `return plinth ((${retB} \u2212 75) \u2212 ${T})`
      });
    }
  }
  cab2.rows.forEach((row2, ri) => {
    const col = row2.columns[0];
    if (!col) return;
    if (syncScope === "full" && col.shelves > 0 && !columnHasDrawers(col)) {
      const shelfInsets = edgeRoles.map(
        (r) => r === "structural" ? T + 2 : r === "backVeneer" ? backT + 2 : frontSetback
      );
      const insetRaw = offsetPolygonEdgesInward(outline, shelfInsets);
      const insetBounds = polygonBounds(insetRaw);
      const insetNorm = normalizeOutline(insetRaw);
      const shelfHole = resolved.lazySusanSpindleHole && cab2.cornerSpec ? (() => {
        const tray = buildLazySusanTrayPath(W, D, cab2.cornerSpec.returnDepthMm, resolved.hand);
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
        genDoor(S2, mk, col.door, resolved.doorSegment.widthMm, row2.h, ` L-wing R${ri + 1}`);
        genDoor(S2, mk, col.door, resolved.doorSegment2.widthMm, row2.h, ` R-wing R${ri + 1}`);
      } else {
        genDoor(S2, mk, col.door, Ld, row2.h, ` R${ri + 1}`);
      }
    }
    if (columnHasDrawers(col)) col.drawers.forEach((dr, i) => genStandardDrawer(S2, mk, dr, Ld, ` R${ri + 1}`, i, void 0, void 0, cab2));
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
function applyGrain(parts, S2, ov = {}) {
  return parts.map((p) => {
    const id = partId(p);
    const cid = canonicalPartId(p);
    const locked = id in ov ? ov[id] : cid in ov ? ov[cid] : S2.grainLock ? true : p.grain;
    return { ...p, grain: locked };
  });
}
function applyManualRotation(parts, rot = {}) {
  if (!rot || Object.keys(rot).length === 0) return parts;
  return parts.map((p) => rot[canonicalPartId(p)] ? rotatePartManual(p) : p);
}
function generatePanelParts(panels, S2) {
  const out = [];
  const usedNumbers = /* @__PURE__ */ new Set();
  for (const pn of panels ?? []) {
    if (!pn || !(pn.w > 0) || !(pn.h > 0)) continue;
    const mat = pn.material ?? "plywood";
    const autoThk = mat === "mdf" ? S2.mdfThk : mat === "back" ? S2.backThk : S2.bodyThk;
    const thk = pn.thk > 0 ? Math.round(pn.thk * 10) / 10 : autoThk;
    const finish = mat === "mdf" ? pn.finish ?? S2.mdfFinish : "white";
    const grain = pn.grain ?? (mat === "plywood" ? plyMaterialById(S2, pn.matId ?? null).solid !== true : finish === "oak");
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
      matId: mat === "plywood" || mat === "back" ? plyMaterialById(S2, pn.matId ?? null).id : void 0,
      band: mat === "plywood" ? { top: true, bottom: true, left: true, right: true } : mat === "mdf" ? mdfBand(S2, finish) : {},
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
function allParts(cabs, S2, ov = {}, panels = [], rot = {}, skip = {}, size = {}, cutList = {}, cabinetGroups) {
  const panelParts = generatePanelParts(panels, S2).map(rotatePartOnce);
  const rotated = cabs.flatMap((c) => generateCabinetParts(c, S2)).map(rotatePartOnce);
  const outRaw = applyGrain(applyManualRotation([...panelParts, ...rotated], rot), S2, ov);
  const tapeThk = S2.edgeBandDeductionEnabled === true && typeof S2.edgeBandThicknessMm === "number" && Number.isFinite(S2.edgeBandThicknessMm) && S2.edgeBandThicknessMm > 0 ? Math.min(5, S2.edgeBandThicknessMm) : 0;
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
function allPartsMerged(cabs, S2, ov = {}, panels = [], rot = {}, skip = {}, size = {}, cutList = {}, cabinetGroups) {
  const merged = mergePieces(allParts(cabs, S2, ov, panels, rot, skip, size, {}, cabinetGroups));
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
function allProjectPartsMerged(cabs, S2, project, ov = {}, panels = project?.panels ?? [], rot = {}, skip = {}, size = {}, cutList = {}) {
  return allPartsMerged(cabs, S2, ov, panels, rot, skip, size, cutList, project?.cabinetGroups).filter(isCuttablePart);
}
function validateCabinet(c, S2) {
  const out = [];
  const cabS = resolveCabinetShelfSettings(c, S2);
  const BH = boxHeight(c, S2);
  const sum = c.rows.reduce((a, r) => a + r.h, 0);
  if (stackOn(c)) {
    const heights = stackedHeights(c);
    if (Math.abs(stackTotal(c) - c.height) > 0.5)
      out.push({ level: "err", msg: `Boxes \u03A3 ${Math.round(stackTotal(c))}mm \u2260 cabinet height ${Math.round(c.height)}mm` });
    heights.forEach((bh, bi) => {
      const bsum = c.rows.filter((r) => (r.box ?? 0) === bi).reduce((a, r) => a + r.h, 0);
      const target = bi === 0 ? bh - kickH(c, S2) : bh;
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
    const lays = columnLayout(c, r, S2);
    const used = lays.reduce((a, l) => a + l.w, 0) + Math.max(0, lays.length - 1) * S2.bodyThk;
    if (lays.length > 1 && used > c.width - 2 * S2.bodyThk + 1)
      out.push({ level: "err", msg: `Row ${i + 1}: columns \u03A3 ${Math.round(used)}mm exceed inner width ${Math.round(c.width - 2 * S2.bodyThk)}mm` });
    lays.forEach((lay, ci) => {
      const col = lay.col;
      const label = lays.length > 1 ? `Row ${i + 1} col ${ci + 1}` : `Row ${i + 1}`;
      const faceW = lays.length === 1 ? c.width : columnFaceWidth(c, lay, S2);
      if (isNarrowEmptyCabinet(c)) return;
      if (columnHasDrawers(col)) {
        const fh = col.drawers.reduce((a, d) => a + d.frontHeight, 0);
        if (Math.abs(fh - r.h) > 20) out.push({ level: "warn", msg: `${label}: drawer fronts \u03A3${Math.round(fh)}mm vs row ${Math.round(r.h)}mm` });
        col.drawers.forEach((d, di) => {
          if (d.slideDepthCm * 10 > c.depth) out.push({ level: "warn", msg: `${label}: ${d.slideDepthCm * 10}mm slide deeper than cabinet (${c.depth}mm)` });
          if (d.profileId) {
            const prof = drawerProfileOf(d, S2);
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
            const live = S2.drawerProfiles?.find((p) => p.id === d.profileId);
            if (d.pinnedProfileSig && live && d.pinnedProfileSig !== profileSignature(live)) {
              out.push({ level: "warn", msg: `${label}: drawer ${di + 1} \u2014 library profile "${prof.brand} ${prof.model}" changed since assignment; this drawer now uses the updated configuration.` });
            }
          }
        });
        {
          const Dv = effectiveCarcassDepth(c, S2);
          const bkV = drawerBank(col, r.h, S2);
          col.drawers.forEach((d, di) => {
            const drawerSettings = drawerSettingsFor(d, S2, c.isKitchen, c);
            const pat = resolveSlidePatternX(d, c.isKitchen, drawerSettings, c);
            const bad = pat.filter((v) => !Number.isFinite(v) || v < 0);
            if (bad.length) out.push({ level: "warn", msg: `${label}: drawer ${di + 1} slide-hole X has invalid values (${bad.join(", ")}) \u2014 check Settings \u2192 Drilling` });
            const maxX = Math.max(...pat);
            if (Number.isFinite(maxX) && maxX > Dv) out.push({ level: "warn", msg: `${label}: drawer ${di + 1} slide-hole X ${maxX}mm exceeds carcass depth ${Math.round(Dv)}mm \u2014 holes would miss the panel` });
            const hy = bkV.y + effectiveDrawerHoleY(d, col.drawers, c.isKitchen, di, S2, c);
            if (hy > r.h - 12) out.push({ level: "warn", msg: `${label}: drawer ${di + 1} slide holes at Y ${Math.round(hy)}mm fall outside the row (${Math.round(r.h)}mm)` });
          });
        }
        if (findNearestDrawerDepth(c.depth) < 25) out.push({ level: "warn", msg: `${label}: too shallow for any slide` });
      } else if (col.door && !col.fixed) {
        const { w: dw, h: dh } = doorDims(faceW, r.h, col.door, S2);
        if (dw < 130) out.push({ level: "warn", msg: `${label}: door leaf ${Math.round(dw)}mm wide (too narrow)` });
        if (dw > 620) out.push({ level: "warn", msg: `${label}: door leaf ${Math.round(dw)}mm wide (consider double)` });
        if (col.door.material === "mdf") {
          const maxMdfLong = Math.max(S2.materialSheets?.mdf?.w ?? 1220, S2.materialSheets?.mdf?.h ?? 3050, 3050) - 2 * Math.max(0, S2.sheetMargin || 0);
          const maxMdfShort = Math.min(S2.materialSheets?.mdf?.w ?? 1220, S2.materialSheets?.mdf?.h ?? 3050) - 2 * Math.max(0, S2.sheetMargin || 0);
          if (Math.max(dw, dh) > maxMdfLong + 0.5 || Math.min(dw, dh) > maxMdfShort + 0.5) {
            out.push({ level: "warn", msg: `${label}: MDF door ${Math.round(dw)}\xD7${Math.round(dh)}mm exceeds max MDF sheet (${Math.round(maxMdfShort)}\xD7${Math.round(maxMdfLong)}mm usable)` });
          }
        }
        if (col.door.material !== "poly" && dh >= 900 && doorHingeCount(dh) < 3) out.push({ level: "warn", msg: `${label}: tall door needs 3 hinges` });
        if (col.door.material === "mdf") {
          const nH = effectiveHingeCount(col.door, dh);
          const spanH = col.door.full ? BH : r.h;
          const doorStartY = col.door.full ? 0 : c.rows.slice(0, i).reduce((acc, rr) => acc + rr.h, 0);
          const bands = collectDoorObstacleBands(c, S2, col, doorStartY, spanH, !!col.door.full);
          const solved = solveMdfHingePositions(dh, hingeCupYs(dh, nH), bands, S2.hingeCupDiameter, S2.doorGap, doorStartY);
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
    const usableLong = Math.max(S2.sheetW || 1220, S2.sheetH || 2440) - 2 * Math.max(0, S2.sheetMargin || 0);
    const usableShort = Math.min(S2.sheetW || 1220, S2.sheetH || 2440) - 2 * Math.max(0, S2.sheetMargin || 0);
    if (Math.max(c.width, BH) > usableLong + 0.5 || Math.min(c.width, BH) > usableShort + 0.5) {
      out.push({
        level: "warn",
        msg: c.splitBack !== false ? `Oversized back (${Math.round(c.width)}\xD7${Math.round(BH)}mm) will auto-split into Back A + Back B to fit sheet` : `Oversized back (${Math.round(c.width)}\xD7${Math.round(BH)}mm) exceeds usable sheet (${Math.round(usableShort)}\xD7${Math.round(usableLong)}mm) \u2014 enable Auto-Split Back`
      });
    }
  }
  return out;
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
function partRotatedOutline(part, rotDeg) {
  const base = partBaseOutline(part);
  return base.map(([x, y]) => rotPointDeg(x, y, part.w, part.h, rotDeg));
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
function allowedRotationsForPart(part, canRotate) {
  if (!canRotate) return [0];
  if (isNonRectPolygonPart(part)) return [0, 90, 180, 270];
  return part.w === part.h ? [0] : [0, 90];
}
function extractDiagonalEdges(poly) {
  const n = poly.length;
  if (n < 3) return [];
  const sa = polygonSignedArea2(poly);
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
function sheetClusterBounds(entries2) {
  let maxX = 0;
  let maxY = 0;
  for (const e of entries2) {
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
var DRAWER_SLIDE_GROOVE_OVERHANG_MM = 3;
function drawerSlideGrooveGeometry(part) {
  const slideLength = part.drawerSlideLengthMm;
  if (typeof slideLength !== "number" || !Number.isFinite(slideLength) || slideLength <= 0 || !part.grooves.length) return null;
  const groove = part.grooves.find((g) => g.kind !== "slot");
  if (!groove) return null;
  const horizontal = part.drawerSlideAxis ? part.drawerSlideAxis === "x" : Math.abs(groove.x2 - groove.x1) >= Math.abs(groove.y2 - groove.y1);
  const sideLength = horizontal ? part.w : part.h;
  if (sideLength <= 0) return null;
  const overhangMm = typeof part.drawerSlideGrooveOverhangMm === "number" && Number.isFinite(part.drawerSlideGrooveOverhangMm) && part.drawerSlideGrooveOverhangMm >= 0 ? part.drawerSlideGrooveOverhangMm : DRAWER_SLIDE_GROOVE_OVERHANG_MM;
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
function unpadGroupSlideGrooves(g, S2) {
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
      const SW = s.sheetW || S2.sheetW;
      const SH = s.sheetH || S2.sheetH;
      const usable = usableSheetSize(SW, SH, S2);
      s.usedArea = s.placed.reduce((a, p) => a + p.w * p.h, 0);
      s.util = s.usedArea / Math.max(1, usable.width * usable.height);
    }
  }
  if (!touched) return g;
  const totalArea = g.sheets.reduce((a, s) => a + s.usedArea, 0);
  const avgUtil = g.sheets.length ? g.sheets.reduce((a, s) => a + s.util, 0) / g.sheets.length : 0;
  return { ...g, totalArea, avgUtil };
}
function nestingSettingsSig(S2) {
  const mats = (S2.plyMaterials ?? []).map((m) => `${m.id}:${m.name}:${m.solid ? 1 : 0}:${m.sheetW ?? ""}:${m.sheetH ?? ""}`).join(",");
  const ms = S2.materialSheets;
  const offcuts = S2.useSavedOffcuts === true ? (S2.offcutLibrary ?? []).map((o) => `${o.id}:${o.material}:${o.matId ?? ""}:${o.thickness}:${o.w}x${o.h}`).join(",") : "";
  return [
    S2.sheetW,
    S2.sheetH,
    S2.sheetMargin,
    S2.partClearance,
    S2.bitDiameter,
    S2.maxSheets,
    S2.timeBudget,
    S2.grainLock ? 1 : 0,
    S2.nestFrom,
    S2.nestDirection,
    S2.minOffcut,
    S2.mdfSheet,
    ms?.plywood ? `${ms.plywood.w}x${ms.plywood.h}` : "",
    ms?.back ? `${ms.back.w}x${ms.back.h}` : "",
    ms?.mdf ? `${ms.mdf.w}x${ms.mdf.h}` : "",
    S2.defaultPlyId,
    S2.kickInNesting !== false ? 1 : 0,
    S2.kickFitExistingSheets !== false ? 1 : 0,
    isSpareToeKickFillEnabled(S2) ? 1 : 0,
    resolveSpareToeKickWidthMm(S2),
    S2.activeMethodId ?? "",
    S2.ignoreNoRotate === true ? 1 : 0,
    S2.useSavedOffcuts === true ? 1 : 0,
    S2.cncSimulation?.origin ?? "bottom-left",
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
function nestCacheKey(parts, S2) {
  return `${nestingSettingsSig(S2)}::${nestingPartsSig(parts)}`;
}
function primeNestCache(parts, S2, groups) {
  if (!parts.length || !groups.length) return;
  const key = nestCacheKey(parts, S2);
  if (NEST_RESULT_CACHE.has(key)) NEST_RESULT_CACHE.delete(key);
  NEST_RESULT_CACHE.set(key, cloneNestGroups(groups));
  while (NEST_RESULT_CACHE.size > NEST_RESULT_CACHE_MAX) {
    const oldest = NEST_RESULT_CACHE.keys().next().value;
    if (oldest === void 0) break;
    NEST_RESULT_CACHE.delete(oldest);
  }
}
function nestingMaterialGroupKey(part, S2) {
  if (part.material === "plywood" || part.material === "back") {
    if (S2) {
      const list = S2.plyMaterials ?? [];
      const resolved = plyMaterialById(S2, part.matId ?? null);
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
function resolveSheetCutParams(sheet, S2) {
  const mode = S2.cncSimulation?.cutBitMode ?? "auto-from-gap";
  const baseMargin = Math.max(0, Number(S2.sheetMargin ?? 4.01));
  const baseGap = Math.max(0, Number(S2.partClearance || (S2.bitDiameter ? S2.bitDiameter + 0.01 : 4.01)));
  const baseBit = Number(S2.bitDiameter || 4);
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
function isToeKickPart(part) {
  if (isSpareToeKickPart(part)) return false;
  if (part.cabId.startsWith("room:plinth:")) return true;
  const n = part.name.trim().toLowerCase();
  return n.startsWith("toe kick") || n.startsWith("toe-kick") || n.startsWith("continuous plinth fascia") || n.startsWith("plinth") || n.startsWith("kickplate") || n.startsWith("kick plate") || n.startsWith("kick ");
}
function sheetDimsFor(material, S2, matId) {
  if (material === "mdf" && (S2.mdfSheet === "1220x3050" || S2.mdfSheet === "3050x1220")) return { w: 1220, h: 3050 };
  if (S2.sheetW !== 1220 || S2.sheetH !== 2440) {
    return { w: S2.sheetW, h: S2.sheetH };
  }
  if (material === "plywood" && matId) {
    const pm = plyMaterialById(S2, matId);
    if (pm.sheetW && pm.sheetH && Number.isFinite(pm.sheetW) && Number.isFinite(pm.sheetH) && pm.sheetW >= 200 && pm.sheetH >= 200) {
      return { w: pm.sheetW, h: pm.sheetH };
    }
  }
  const configured = material === "plywood" || material === "back" || material === "mdf" ? S2.materialSheets?.[material] : void 0;
  if (configured && Number.isFinite(configured.w) && Number.isFinite(configured.h) && configured.w >= 200 && configured.h >= 200) {
    return { w: configured.w, h: configured.h };
  }
  return { w: S2.sheetW, h: S2.sheetH };
}
var SHEET_3050_TAG = "@3050";
function dimsForGroup(key, S2) {
  const segs = key.split("@");
  if (segs[0] === "mdf" && segs[3] === "3050") return { w: 1220, h: 3050 };
  const matId = segs[2] && segs[2] !== "def" ? segs[2] : null;
  return sheetDimsFor(segs[0], S2, matId);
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
function sheetEdgeMargins(S2) {
  const origin = S2?.cncSimulation?.origin ?? "bottom-left";
  const margin = Math.max(0, S2?.sheetMargin ?? 10);
  return nestSheetEdgeMargins(margin, S2?.partClearance ?? 0, origin, "X", S2?.bitDiameter);
}
function usableSheetSize(width, height, S2) {
  const edges = sheetEdgeMargins(S2);
  return { width: width - edges.left - edges.right, height: height - edges.bottom - edges.top };
}
function applySheetEdgeOffsets(sheets, S2) {
  const edges = sheetEdgeMargins(S2);
  sheets.forEach((sheet) => {
    const dx = edges.left - S2.sheetMargin;
    const dy = edges.bottom - S2.sheetMargin;
    sheet.placed = sheet.placed.map((placed) => ({ ...placed, x: placed.x + dx, y: placed.y + dy }));
    sheet.offcuts = sheet.offcuts.map((offcut) => ({ ...offcut, x: offcut.x + dx, y: offcut.y + dy }));
  });
}
function unapplySheetEdgeOffsets(sheets, S2) {
  const edges = sheetEdgeMargins(S2);
  const dx = edges.left - S2.sheetMargin;
  const dy = edges.bottom - S2.sheetMargin;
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
var toUnplaced = (items = [], S2) => items.map((it) => {
  const maxSide = Math.max(it.w, it.h);
  const usable = usableSheetSize(S2.sheetW, S2.sheetH, S2);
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
function noValidNestGroup(items, key, S2) {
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
    unplacedParts: toUnplaced(items, S2),
    strategy: "no-valid-layout"
  };
}
function nestGroupSync(items, key, S2) {
  const { width: SW, height: SH } = usableSheetSize(S2.sheetW, S2.sheetH, S2);
  const clr = S2.partClearance || S2.bitDiameter * 1.05;
  const packW = SW + clr;
  const packH = SH + clr;
  const allowRot = !S2.grainLock;
  const sheetArea = SW * SH;
  const candidates = [];
  const push = (res, strategy) => {
    attachLargestOffcut(res.sheets, res.freeFinal, SW, SH, S2.minOffcut);
    trimOffcutsToUsableSheet(res.sheets, SW, SH, S2.minOffcut);
    if (!layoutIsValid(res.sheets, SW, SH)) return;
    const sc = scoreOf(res.unplaced.length, res.sheets, sheetArea);
    candidates.push({ sheets: res.sheets, unplaced: res.unplaced.length, unplacedItems: res.unplaced, score: sc, strategy });
  };
  for (let mIdx = 0; mIdx < BEST_PAIR_MODES.length; mIdx++) {
    const mode = BEST_PAIR_MODES[mIdx];
    const res = bestPairSheetPack(items, packW, packH, allowRot, clr, S2.maxSheets, S2.minOffcut, mode, items.length <= 160 ? 6 : 3, mIdx);
    push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `bestpair/${mode}`);
  }
  const bpRestarts = items.length <= 180 ? 12 : 4;
  for (let rs = 1; rs <= bpRestarts; rs++) {
    const mode = BEST_PAIR_MODES[rs % BEST_PAIR_MODES.length];
    const res = bestPairSheetPack(items, packW, packH, allowRot, clr, S2.maxSheets, S2.minOffcut, mode, 3, 10 + rs);
    push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `bestpair/${mode}/${rs}`);
  }
  const rotOpts = allowRot ? [true, false] : [false];
  const smartRotOpts = allowRot ? [false, true] : [false];
  for (const rf of smartRotOpts) {
    for (const sort of CORE_MR_SORTS) {
      for (const heur of SMART_HEUR) {
        const res = maxRectsPack(items, packW, packH, sort, heur, allowRot, clr, S2.maxSheets, S2.minOffcut, 0, 10, {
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
      const res = shelfPack(items, packW, packH, sort, rot, clr, S2.maxSheets);
      push(res, `shelf/${sort}${rot ? "+rot" : ""}`);
    }
  }
  for (const rot of rotOpts) {
    for (const sort of MR_SORTS) {
      for (const heur of MR_HEUR) {
        const res = maxRectsPack(items, packW, packH, sort, heur, rot, clr, S2.maxSheets, S2.minOffcut);
        push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `maxrects/${sort}/${heur}${rot ? "+rot" : ""}`);
      }
    }
  }
  for (const rot of rotOpts) {
    for (const sort of MR_SORTS) {
      for (const sp of GUILLOTINE_SPLITS) {
        const res = guillotinePack(items, packW, packH, sort, sp, rot, clr, S2.maxSheets, S2.minOffcut);
        push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `guillotine/${sort}/${sp}${rot ? "+rot" : ""}`);
      }
    }
  }
  for (const rot of rotOpts) {
    for (const sort of FFD_SORTS) {
      const res = maxRectsFFD(items, packW, packH, sort, rot, clr, S2.maxSheets);
      push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `ffd/${sort}${rot ? "+rot" : ""}`);
    }
    for (const sort of CORE_MR_SORTS) {
      const res = skylinePack(items, packW, packH, sort, rot, clr, S2.maxSheets, S2.minOffcut);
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
      const res = maxRectsPack(items, packW, packH, sort, heur, allowRot, clr, S2.maxSheets, S2.minOffcut, 0, 20, {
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
      const res = maxRectsPack(items, packW, packH, "area_desc", "WSSF", allowRot, clr, S2.maxSheets, S2.minOffcut, seed, 10);
      push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `maxrects/multistart-wssf/${seed}`);
      const candidate = candidates.length > before ? candidates[candidates.length - 1] : null;
      if (candidate?.unplaced === 0 && candidate.sheets.length === minimumSheetsByArea) break;
    }
  }
  if (!candidates.length) return noValidNestGroup(items, key, S2);
  let best = candidates[0];
  candidates.forEach((c) => {
    if (better(c.score, best.score)) best = c;
  });
  consolidateSparseSheets(best, items, SW, SH, packW, packH, clr, allowRot, S2.minOffcut);
  tryReduceSheetCount(best, items, SW, SH, packW, packH, clr, allowRot, S2.minOffcut, items.length <= 160 ? 220 : 120);
  eliminateLastSheetLNS(best, items, SW, SH, packW, packH, clr, allowRot, S2.minOffcut, items.length <= 160 ? 900 : 600);
  if (refineSheetRemnants(best.sheets, items, SW, SH, packW, packH, clr, allowRot, S2.minOffcut)) {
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
  applySheetEdgeOffsets(best.sheets, S2);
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
    unplacedParts: toUnplaced(best.unplacedItems, S2),
    strategy: best.strategy
  };
}
function groupParts(parts, S2) {
  const groups = /* @__PURE__ */ new Map();
  const pool = parts.filter((p) => p.skipNest !== true);
  const mdfBaseDims = S2 ? sheetDimsFor("mdf", S2) : { w: 1220, h: 2440 };
  const dims24 = usableSheetSize(mdfBaseDims.w, mdfBaseDims.h, S2);
  const dims30 = usableSheetSize(1220, 3050, S2);
  const uw24 = dims24.width, uh = dims24.height, uw30 = dims30.width, uh30 = dims30.height;
  const fits = (part, sheetW, sheetH, UW, UH, locked) => {
    const pw = sheetH > sheetW ? part.h : part.w;
    const ph = sheetH > sheetW ? part.w : part.h;
    return pw <= UW + 1e-6 && ph <= UH + 1e-6 || !locked && ph <= UW + 1e-6 && pw <= UH + 1e-6;
  };
  pool.forEach((p) => {
    const [, materialId] = nestingMaterialGroupKey(p, S2).split("@");
    const normThk = Math.round(p.thickness * 10) / 10;
    let key = `${p.material}@${normThk}@${materialId}`;
    if (S2 && p.material === "mdf" && S2.mdfSheet === "auto") {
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
function expand(parts, S2) {
  const items = [];
  parts.forEach((p) => {
    const solidPlywood = p.material === "plywood" && plyMaterialById(S2, p.matId ?? null).solid === true;
    const allowNonGrainRot = S2.ignoreNoRotate === true;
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
function fitsInDirection(items, dims, S2, direction) {
  const transposed = direction === "Y";
  const frameSettings = transposed ? {
    ...S2,
    sheetW: dims.h,
    sheetH: dims.w,
    cncSimulation: { ...S2.cncSimulation, origin: transposeOrigin(S2.cncSimulation.origin) }
  } : { ...S2, sheetW: dims.w, sheetH: dims.h };
  const { width, height } = usableSheetSize(frameSettings.sheetW, frameSettings.sheetH, frameSettings);
  return items.reduce((count, item) => {
    const w = transposed ? item.h : item.w;
    const h = transposed ? item.w : item.h;
    const canRotate = !S2.grainLock && item.canRotate && w !== h;
    const fits = w <= width && h <= height;
    const fitsRotated = canRotate && h <= width && w <= height;
    return count + (fits || fitsRotated ? 1 : 0);
  }, 0);
}
function chooseNestDirection(items, dims, S2) {
  const alternate = S2.nestDirection === "X" ? "Y" : "X";
  const preferredFits = fitsInDirection(items, dims, S2, S2.nestDirection);
  const alternateFits = fitsInDirection(items, dims, S2, alternate);
  return alternateFits > preferredFits ? alternate : S2.nestDirection;
}
function prepackSavedOffcuts(rawItems, key, S2, direction) {
  if (!S2.useSavedOffcuts || !S2.offcutLibrary?.length || !rawItems.length) {
    return { offcutSheets: [], remaining: rawItems };
  }
  const [matStr, thkStr, midStr] = key.split("@");
  const material = matStr;
  const thickness = parseFloat(thkStr);
  const groupMatId = midStr && midStr !== "def" ? midStr : defaultPlyId(S2);
  const matching = S2.offcutLibrary.filter((o) => {
    if (o.material !== material || Math.abs(o.thickness - thickness) > 0.05) return false;
    if (material === "plywood" || material === "back") {
      const offcutMatId = o.matId ?? defaultPlyId(S2);
      return offcutMatId === groupMatId;
    }
    return true;
  }).sort((a, b) => b.w * b.h - a.w * a.h);
  if (!matching.length) return { offcutSheets: [], remaining: rawItems };
  const clr = S2.partClearance || S2.bitDiameter * 1.05;
  const allowRot = !S2.grainLock;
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
      ...S2,
      sheetW: rawW,
      sheetH: rawH,
      cncSimulation: transposed ? { ...S2.cncSimulation, origin: transposeOrigin(S2.cncSimulation.origin) } : S2.cncSimulation
    };
    const { width: oSW, height: oSH } = usableSheetSize(rawW, rawH, frameS);
    if (oSW <= 20 || oSH <= 20) continue;
    const res = maxRectsPack(frameItems, oSW + clr, oSH + clr, "area_desc", "CP", allowRot, clr, 1, S2.minOffcut, 0, 20, {
      sheetFirst: true,
      rotFirst: true
    });
    if (!res.sheets.length || !res.sheets[0].placed.length) continue;
    attachLargestOffcut(res.sheets, res.freeFinal, oSW, oSH, S2.minOffcut);
    trimOffcutsToUsableSheet(res.sheets, oSW, oSH, S2.minOffcut);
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
    optimizeSheetBottomLeftMargin(sheet, S2);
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
function makeFrameSettings(S2, dims, dir) {
  const S22 = { ...S2, sheetW: dims.w, sheetH: dims.h };
  if (dir === "Y") {
    S22.sheetW = dims.h;
    S22.sheetH = dims.w;
    S22.cncSimulation = { ...S2.cncSimulation, origin: transposeOrigin(S2.cncSimulation.origin) };
  }
  return S22;
}
function pickBetterGroup(g, alt) {
  const gSize = placedSizeScore(g.unplaced, g.sheets);
  const aSize = placedSizeScore(alt.unplaced, alt.sheets);
  const gBestOff = g.sheets.reduce((m, s) => s.offcuts.reduce((om, o) => Math.max(om, o.w * o.h), m), 0);
  const aBestOff = alt.sheets.reduce((m, s) => s.offcuts.reduce((om, o) => Math.max(om, o.w * o.h), m), 0);
  const betterAlt = alt.unplaced < g.unplaced || alt.unplaced === g.unplaced && (alt.sheets.length < g.sheets.length || alt.sheets.length === g.sheets.length && (aSize > gSize + 1 || Math.abs(aSize - gSize) <= 1 && (aBestOff > gBestOff + 1 || Math.abs(aBestOff - gBestOff) <= 1 && alt.avgUtil > g.avgUtil + 1e-4)));
  return betterAlt ? alt : g;
}
function nestParts(parts, S2) {
  if (parts.length > 0) {
    const cKey = nestCacheKey(parts, S2);
    const cached = NEST_RESULT_CACHE.get(cKey);
    if (cached) {
      NEST_RESULT_CACHE.delete(cKey);
      NEST_RESULT_CACHE.set(cKey, cached);
      return cloneNestGroups(cached);
    }
  }
  const out = [];
  groupParts(parts, S2).forEach((plist, key) => {
    const dims = dimsForGroup(key, S2);
    const clr = S2.partClearance || S2.bitDiameter * 1.05;
    const rawItems = padItemsForSlideGroove(expand(plist, S2), clr);
    const orientedForStock = orientItemsForSheet(rawItems, dims);
    const direction = chooseNestDirection(orientedForStock, dims, S2);
    const { offcutSheets, remaining } = prepackSavedOffcuts(rawItems, key, S2, direction);
    const remainingOriented = orientItemsForSheet(remaining, dims);
    const runRaw = (itemsList, dir) => {
      const itemsInFrame = dir === "Y" ? itemsList.map((i) => ({ ...i, w: i.h, h: i.w })) : itemsList;
      const S22 = makeFrameSettings(S2, dims, dir);
      const res = nestGroupSync(itemsInFrame, key, S22);
      res.clampAxis = dir;
      return { group: res, S2: S22 };
    };
    const finalizeDir = (raw) => {
      const res = raw.group;
      res.sheets.forEach((s) => {
        s.sheetW = dims.w;
        s.sheetH = dims.h;
      });
      if (res.clampAxis === "Y") untransposeGroup(res);
      optimizeSheetsBottomLeft(res.sheets, S2);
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
      const canCapKicks = S2.kickInNesting !== false && S2.kickFitExistingSheets !== false;
      const mainOriented = canCapKicks ? remainingOriented.filter((it) => !isToeKickPart(it.part)) : [];
      const kickOriented = canCapKicks ? remainingOriented.filter((it) => isToeKickPart(it.part)) : [];
      if (canCapKicks && mainOriented.length > 0 && kickOriented.length > 0) {
        const dirsToTry = [direction];
        if (fitsInDirection(mainOriented, dims, S2, altDir) > 0) dirsToTry.push(altDir);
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
            S2
          );
          if (!capped) continue;
          const betterCap = !bestCapped || capped.packedKickArea > bestCapped.packedKickArea + 0.5 || Math.abs(capped.packedKickArea - bestCapped.packedKickArea) <= 0.5 && capped.packedKickCount > bestCapped.packedKickCount;
          if (betterCap) bestCapped = capped;
        }
        if (bestCapped) {
          if (bestCapped.deferredCount > 0) {
            const usableBase = usableSheetSize(dims.w, dims.h, S2);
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
        const canRunAlt = fitsInDirection(remainingOriented, dims, S2, altDir) > 0;
        g = finalizeDir(runRaw(remainingOriented, direction));
        if (canRunAlt) {
          const alt = finalizeDir(runRaw(remainingOriented, altDir));
          g = pickBetterGroup(g, alt);
        }
      }
      if (!g.strategy.endsWith("]")) g.strategy = `${g.strategy} [${g.clampAxis}]`;
    }
    g = unpadGroupSlideGrooves(finalizeGroupWithOffcuts(g, offcutSheets, rawItems), S2);
    optimizeGroupPolygonInterlock(g, S2);
    g = fillQarnawiSpareToeKicks(g, S2);
    alignSheetsAfterNest(g.sheets, S2);
    g.sheets.forEach((s) => ensureSheetBitMeta(s, S2));
    out.push(stampGroupInstanceKeys(g));
  });
  out.sort((a, b) => a.key.localeCompare(b.key));
  primeNestCache(parts, S2, out);
  return out;
}
var QARNAWI_SPARE_METHOD_ID = "method-mohammad-qarnawi";
var SPARE_TOE_KICK_WIDTH_MM = 115;
var SPARE_TOE_KICK_WIDTHS_MM = [115, 110, 100, 90, 80];
var SPARE_TOE_KICK_MIN_LEN_MM = 400;
function resolveSpareToeKickWidthsMm(S2) {
  const raw = Number(S2.spareKickWidthMm);
  if (Number.isFinite(raw) && raw >= 40 && raw <= 300) {
    const cap = Math.round(raw * 10) / 10;
    return [cap, ...SPARE_TOE_KICK_WIDTHS_MM.filter((w) => w < cap)];
  }
  return [...SPARE_TOE_KICK_WIDTHS_MM];
}
function resolveSpareToeKickWidthMm(S2) {
  return resolveSpareToeKickWidthsMm(S2)[0] ?? SPARE_TOE_KICK_WIDTH_MM;
}
function isSpareToeKickFillEnabled(S2) {
  if (S2.spareKickFillEnabled === false) return false;
  if (S2.spareKickFillEnabled === void 0 && S2.activeMethodId === QARNAWI_SPARE_METHOD_ID && S2.qarnawiSpareKick115Fill === false) {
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
function fillQarnawiSpareToeKicks(group, S2) {
  if (!isSpareToeKickFillEnabled(S2)) return group;
  if (group.material !== "plywood" || !group.sheets.length) return group;
  const baseClr = Math.max(0, S2.partClearance || (S2.bitDiameter ? S2.bitDiameter * 1.05 : 4.01));
  const origin = S2.cncSimulation?.origin ?? "bottom-left";
  const clampAxis = group.clampAxis ?? (S2.nestDirection === "Y" ? "Y" : "X");
  const margin = Math.max(0, S2.sheetMargin ?? 0);
  const widthCascade = resolveSpareToeKickWidthsMm(S2);
  const smallestW = widthCascade[widthCascade.length - 1] ?? 80;
  const minLen = SPARE_TOE_KICK_MIN_LEN_MM;
  const spareCabId = S2.activeMethodId === QARNAWI_SPARE_METHOD_ID ? "spare:qarnawi-kick-115" : "spare:toe-kick";
  let groupSpareCount = 0;
  const groupWidthsSet = /* @__PURE__ */ new Set();
  const nextSheets = group.sheets.map((sheet) => {
    const clr = Math.max(
      baseClr,
      sheet.effectiveGapMm ?? (sheet.recommendedCutBitMm === 6 ? SMART_BIT_6_GAP : baseClr)
    );
    const margins = nestSheetEdgeMargins(
      S2.sheetMargin ?? 0,
      clr,
      origin,
      clampAxis,
      sheet.recommendedCutBitMm ?? S2.bitDiameter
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
        grain: Boolean(S2.grainLock),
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
          if (!S2.grainLock && fr2.h >= minLen && fr2.w >= stripW) {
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
            if (!S2.grainLock) {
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
    const remainingOffcuts = lastFreeRects.filter((r) => r.w >= S2.minOffcut && r.h >= S2.minOffcut).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 1).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h }));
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
function tryRepackSingleSheetWithEdges(sheet, W, H, leftEdge, rightEdge, bottomEdge, topEdge, S2) {
  if (!sheet.placed.length) return null;
  const availW = W - leftEdge - rightEdge;
  const availH = H - bottomEdge - topEdge;
  if (availW <= 1 || availH <= 1) return null;
  const allowRot = !S2.grainLock;
  const sheetItems = sheet.placed.map((placed) => {
    const solidPlywood = placed.part.material === "plywood" && plyMaterialById(S2, placed.part.matId ?? null).solid === true;
    const canRotate = !S2.grainLock && !placed.part.grain && (solidPlywood || !placed.part.noRotate);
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
  const clr = S2.partClearance || S2.bitDiameter * 1.05;
  const packW = availW + clr;
  const packH = availH + clr;
  const dx = leftEdge - S2.sheetMargin;
  const dy = bottomEdge - S2.sheetMargin;
  let best = null;
  const consider = (res) => {
    if (res.unplaced.length > 0 || res.sheets.length !== 1) return;
    attachLargestOffcut(res.sheets, res.freeFinal, availW, availH, S2.minOffcut);
    trimOffcutsToUsableSheet(res.sheets, availW, availH, S2.minOffcut);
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
        consider(maxRectsPack(sheetItems, packW, packH, sort, heur, allowRot, clr, 1, S2.minOffcut, 0, 20, { sheetFirst: true, rotFirst: rf }));
      }
    }
  }
  for (const sort of MR_SORTS) {
    for (const sp of GUILLOTINE_SPLITS) {
      consider(guillotinePack(sheetItems, packW, packH, sort, sp, allowRot, clr, 1, S2.minOffcut));
    }
  }
  if (!best) {
    for (const heur of REMNANT_HEURISTICS) {
      for (let seed = 1; seed <= 16; seed++) {
        consider(maxRectsPack(sheetItems, packW, packH, "area_desc", heur, allowRot, clr, 1, S2.minOffcut, seed, 10));
        if (best) break;
      }
      if (best) break;
    }
  }
  return best;
}
function optimizeSheetBottomLeftMargin(sheet, S2) {
  if (!sheet.placed.length) return;
  const W = sheet.sheetW || S2.sheetW;
  const H = sheet.sheetH || S2.sheetH;
  const bitSafe = typeof S2.bitDiameter === "number" && Number.isFinite(S2.bitDiameter) && S2.bitDiameter > 0 ? Number((S2.bitDiameter + 0.01).toFixed(2)) : 0;
  const minEdge = Math.max(NEST_OTHER_EDGE_CLEARANCE, S2.sheetMargin, bitSafe);
  const targetEdge = Math.max(NEST_BOTTOM_LEFT_TARGET_MARGIN, minEdge);
  const shiftFarEdge = Number((minEdge + NEST_SHIFT_HEADROOM_MM).toFixed(2));
  const minBoundX = minEdge - S2.sheetMargin;
  const minBoundY = minEdge - S2.sheetMargin;
  const maxBoundX = W - minEdge - S2.sheetMargin;
  const maxBoundY = H - minEdge - S2.sheetMargin;
  const targetX = targetEdge - S2.sheetMargin;
  const targetY = targetEdge - S2.sheetMargin;
  const maxShiftBoundX = W - shiftFarEdge - S2.sheetMargin;
  const maxShiftBoundY = H - shiftFarEdge - S2.sheetMargin;
  const EPS2 = 1e-4;
  const shiftInPlace = (dx, dy) => {
    if (Math.abs(dx) <= 1e-6 && Math.abs(dy) <= 1e-6) return;
    sheet.placed = sheet.placed.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }));
    refreshSheetOffcutsInBounds(sheet, dx, dy, minBoundX, minBoundY, maxBoundX, maxBoundY, S2.minOffcut);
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
  const repackedHeadroomBoth = tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, shiftFarEdge, targetEdge, shiftFarEdge, S2);
  if (repackedHeadroomBoth) {
    sheet.placed = repackedHeadroomBoth.placed;
    sheet.offcuts = repackedHeadroomBoth.offcuts;
    refreshSheetOffcutsInBounds(sheet, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S2.minOffcut);
    return;
  }
  const repackedHeadroomX = tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, shiftFarEdge, targetEdge, minEdge, S2) ?? tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, shiftFarEdge, minEdge, minEdge, S2);
  if (repackedHeadroomX) {
    sheet.placed = repackedHeadroomX.placed;
    sheet.offcuts = repackedHeadroomX.offcuts;
    refreshSheetOffcutsInBounds(sheet, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S2.minOffcut);
    return;
  }
  const repackedHeadroomY = tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, minEdge, targetEdge, shiftFarEdge, S2) ?? tryRepackSingleSheetWithEdges(sheet, W, H, minEdge, minEdge, targetEdge, shiftFarEdge, S2);
  if (repackedHeadroomY) {
    sheet.placed = repackedHeadroomY.placed;
    sheet.offcuts = repackedHeadroomY.offcuts;
    refreshSheetOffcutsInBounds(sheet, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S2.minOffcut);
    return;
  }
  if (needDx <= slackX + EPS2 && needDy <= slackY + EPS2) {
    shiftInPlace(Math.min(needDx, slackX), Math.min(needDy, slackY));
    return;
  }
  const repackedTightBoth = tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, minEdge, targetEdge, minEdge, S2);
  if (repackedTightBoth) {
    sheet.placed = repackedTightBoth.placed;
    sheet.offcuts = repackedTightBoth.offcuts;
    refreshSheetOffcutsInBounds(sheet, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S2.minOffcut);
    return;
  }
  if (needDx > slackX + EPS2 && needDy > slackY + EPS2) {
    const repackedX = tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, minEdge, minEdge, minEdge, S2);
    const repackedY = tryRepackSingleSheetWithEdges(sheet, W, H, minEdge, minEdge, targetEdge, minEdge, S2);
    const chosen = repackedY ?? repackedX;
    if (chosen) {
      sheet.placed = chosen.placed;
      sheet.offcuts = chosen.offcuts;
      refreshSheetOffcutsInBounds(sheet, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S2.minOffcut);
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
function optimizeSheetsBottomLeft(sheets, S2) {
  sheets.forEach((sheet) => optimizeSheetBottomLeftMargin(sheet, S2));
}
function optimizeGroupPolygonInterlock(group, S2) {
  if (!group.sheets.length) return;
  const hasPoly = group.sheets.some((s) => s.placed.some((p) => isNonRectPolygonPart(p.part)));
  if (!hasPoly) return;
  const baseMargin = Math.max(0, S2.sheetMargin ?? 0);
  const clr = Math.max(0, S2.partClearance || S2.bitDiameter * 1.05);
  const allowRot = !S2.grainLock;
  const canRotatePart = (part) => {
    const solidPlywood = part.material === "plywood" && plyMaterialById(S2, part.matId ?? null).solid === true;
    return !S2.grainLock && !part.grain && (solidPlywood || S2.ignoreNoRotate === true || !part.noRotate);
  };
  const sampleSheet = group.sheets[0];
  const W = sampleSheet.sheetW || S2.sheetW;
  const H = sampleSheet.sheetH || S2.sheetH;
  const cutParams = resolveSheetCutParams(sampleSheet, S2);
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
      const sheetArea = Math.max(1, (s.sheetW || S2.sheetW) * (s.sheetH || S2.sheetH));
      s.util = Math.min(1, s.usedArea / sheetArea);
      refreshSheetOffcutsInBounds(s, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S2.minOffcut);
    });
    group.avgUtil = group.sheets.reduce((sum, s) => sum + s.util, 0) / Math.max(1, group.sheets.length);
    if (!group.strategy.includes("poly")) {
      group.strategy = `${group.strategy} + poly-interlock`;
    }
  }
}
function isFullSheetForCentering(sheet, sheetIndex, totalSheets, S2) {
  if (!sheet.placed.length) return false;
  if (totalSheets > 1 && sheetIndex < totalSheets - 1) return true;
  const W = sheet.sheetW || S2.sheetW;
  const H = sheet.sheetH || S2.sheetH;
  const cutParams = resolveSheetCutParams(sheet, S2);
  const bitSafe = typeof cutParams.bitMm === "number" && Number.isFinite(cutParams.bitMm) && cutParams.bitMm > 0 ? Number((cutParams.bitMm + 0.01).toFixed(2)) : 0;
  const minEdge = Math.max(NEST_OTHER_EDGE_CLEARANCE, cutParams.marginMm, bitSafe);
  const usableArea = Math.max(1, (W - 2 * minEdge) * (H - 2 * minEdge));
  const usedRealArea = sheet.placed.reduce((sum, p) => sum + partRealArea(p.part), 0);
  const utilRatio = usedRealArea / usableArea;
  const maxOffcutArea = (sheet.offcuts ?? []).reduce((m, o) => Math.max(m, o.w * o.h), 0);
  const offcutRatio = maxOffcutArea / Math.max(1, W * H);
  return utilRatio >= 0.65 || offcutRatio < 0.25;
}
function centerFullSheet(sheet, S2) {
  if (!sheet.placed.length) return;
  const W = sheet.sheetW || S2.sheetW;
  const H = sheet.sheetH || S2.sheetH;
  const baseMargin = S2.sheetMargin ?? 0;
  const cutParams = resolveSheetCutParams(sheet, S2);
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
  refreshSheetOffcutsInBounds(sheet, dx, dy, minBoundX, minBoundY, maxBoundX, maxBoundY, S2.minOffcut);
}
var CENTER_MAX_LR_MARGIN_MM = 30;
function shiftSheetToOriginPlusHeadroom(sheet, S2) {
  if (!sheet.placed.length) return;
  const W = sheet.sheetW || S2.sheetW;
  const H = sheet.sheetH || S2.sheetH;
  const baseMargin = S2.sheetMargin ?? 0;
  const cutParams = resolveSheetCutParams(sheet, S2);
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
  refreshSheetOffcutsInBounds(sheet, dx, dy, minBoundX, minBoundY, maxBoundX, maxBoundY, S2.minOffcut);
}
function alignSheetsAfterNest(sheets, S2) {
  const total = sheets.length;
  for (let i = 0; i < total; i++) {
    const sheet = sheets[i];
    if (!sheet.placed.length) continue;
    const W = sheet.sheetW || S2.sheetW;
    const rb = realSheetBounds(sheet);
    const clusterW = rb.maxX - rb.minX;
    const centeredMarginX = (W - clusterW) / 2;
    if (isFullSheetForCentering(sheet, i, total, S2) && centeredMarginX <= CENTER_MAX_LR_MARGIN_MM + 0.01) {
      centerFullSheet(sheet, S2);
    } else {
      shiftSheetToOriginPlusHeadroom(sheet, S2);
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
function ensureSheetBitMeta(sheet, S2) {
  const baseMargin = Math.max(0, Number(S2.sheetMargin ?? 4.01));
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
  const bitMm = Number(S2.bitDiameter || 4) >= 5.5 ? 6 : 4;
  const gapMm = Math.max(0, Number(S2.partClearance || (bitMm === 6 ? SMART_BIT_6_GAP : SMART_BIT_4_GAP)));
  stampSheetBitMeta(sheet, baseMargin, bitMm, gapMm, baseMargin, bitMm === 6 ? "group-6mm" : "kept-4mm");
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
function applyManualPlacementsToGroups(groups, manual, S2) {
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
    const clr = Math.max(0, S2.partClearance || (S2.bitDiameter ? S2.bitDiameter * 1.05 : 4.01));
    const margin = Math.max(0, S2.sheetMargin ?? 0);
    const origin = S2.cncSimulation?.origin ?? "bottom-left";
    const clampAxis = g.clampAxis ?? (S2.nestDirection === "Y" ? "Y" : "X");
    const margins = nestSheetEdgeMargins(margin, clr, origin, clampAxis);
    let totalArea = 0;
    let totalParts = 0;
    let totalSpareKicks = 0;
    sheets.forEach((s, idx) => {
      const SW = s.sheetW || S2.sheetW;
      const SH = s.sheetH || S2.sheetH;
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
        const minOff = Math.max(0, S2.minOffcut ?? 0);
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

// src/lib/preflight.ts
function collectProductionIssues(cabinets, settings, panels = [], sizeOverride = {}, grain = {}, rotation = {}, skipNest = {}, cutListOverrides = {}) {
  const issues = [];
  const activeMachine = settings.machineProfiles?.find((profile) => profile.id === settings.activeMachineProfileId);
  const activeToolDiameter = activeMachine?.toolDiameter ?? settings.bitDiameter;
  for (const issue of validateSettings(settings)) {
    issues.push({ level: issue.level, area: "Settings", message: issue.message, targetTab: "settings" });
  }
  for (const cabinet of cabinets) {
    for (const issue of validateCabinet(cabinet, settings)) {
      issues.push({
        level: issue.level === "err" ? "error" : "warning",
        area: cabinet.name,
        message: issue.msg,
        targetTab: "edit",
        cabinetId: cabinet.id
      });
    }
    const baseParts = generateCabinetParts(cabinet, settings);
    for (const cutout of cabinet.cutouts ?? []) {
      const target = baseParts.find(
        (part) => part.name === cutout.partName && Math.abs(part.w - cutout.partW) < 0.05 && Math.abs(part.h - cutout.partH) < 0.05
      );
      if (!target) {
        issues.push({
          level: "error",
          area: cabinet.name,
          message: `Cutout "${cutout.label || cutout.id}" targets a panel that no longer exists (${cutout.partName} ${cutout.partW}\xD7${cutout.partH}mm).`,
          targetTab: "drill",
          cabinetId: cabinet.id
        });
      }
    }
  }
  for (const panel of panels) {
    if (!Number.isFinite(panel.w) || !Number.isFinite(panel.h) || panel.w <= 0 || panel.h <= 0) {
      issues.push({ level: "error", area: panel.name, message: "Panel length and width must be finite values greater than zero.", targetTab: "cut" });
    }
    if (panel.pack != null && (!Number.isFinite(panel.pack) || panel.pack < 1)) {
      issues.push({ level: "error", area: panel.name, message: "Panel pack quantity must be at least one.", targetTab: "cut" });
    }
  }
  if (settings.sheetMargin < settings.bitDiameter / 2) {
    issues.push({
      level: "warning",
      area: "Nesting",
      message: `Sheet edge margin (${settings.sheetMargin}mm) is less than half the router bit diameter (${settings.bitDiameter / 2}mm).`,
      targetTab: "settings"
    });
  }
  if (settings.partClearance < settings.bitDiameter) {
    issues.push({
      level: "warning",
      area: "Nesting",
      message: `Part clearance (${settings.partClearance}mm) is less than the router bit diameter (${settings.bitDiameter}mm).`,
      targetTab: "settings"
    });
  }
  const generatedParts = allPartsMerged(cabinets, settings, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides);
  for (const part of generatedParts) {
    const area = `${part.cabName} \xB7 ${part.name}`;
    if (!Number.isFinite(part.w) || !Number.isFinite(part.h) || part.w <= 0 || part.h <= 0) {
      issues.push({
        level: "error",
        area,
        message: "Generated part dimensions must be finite values greater than zero.",
        targetTab: part.cabId.startsWith("panel:") ? "cut" : "edit",
        cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : void 0
      });
      continue;
    }
    if (!Number.isInteger(part.qty) || part.qty < 1) {
      issues.push({
        level: "error",
        area,
        message: "Generated part quantity must be a positive whole number.",
        targetTab: part.cabId.startsWith("panel:") ? "cut" : "edit",
        cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : void 0
      });
    }
    if (!part.reference && !part.skipNest) {
      const canRotate = !settings.grainLock && !part.grain && !part.noRotate;
      const fitsOnSheet = (rawW, rawH) => {
        const sheetW = rawW - 2 * settings.sheetMargin;
        const sheetH = rawH - 2 * settings.sheetMargin;
        const pw = rawH > rawW ? part.h : part.w;
        const ph = rawH > rawW ? part.w : part.h;
        return pw <= sheetW && ph <= sheetH || canRotate && ph <= sheetW && pw <= sheetH;
      };
      let sheet = sheetDimsFor(part.material, settings, part.matId);
      if (part.material === "mdf" && settings.mdfSheet === "auto" && !fitsOnSheet(sheet.w, sheet.h)) {
        const large = { w: 1220, h: 3050 };
        if (fitsOnSheet(large.w, large.h)) sheet = large;
      }
      if (!fitsOnSheet(sheet.w, sheet.h)) {
        issues.push({
          level: "warning",
          area,
          message: `${Math.round(part.w)}\xD7${Math.round(part.h)}mm part cannot fit the configured ${sheet.w}\xD7${sheet.h}mm sheet with the current edge margin and rotation/grain rules.`,
          targetTab: "nest",
          cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : void 0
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
          cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : void 0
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
          cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : void 0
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
          cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : void 0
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
          cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : void 0
        });
      }
      if (edgeClearance < activeToolDiameter / 2) {
        issues.push({
          level: "warning",
          area,
          message: `Cutout "${cutout.label || cutout.id}" is only ${Math.max(0, edgeClearance).toFixed(1)}mm from the panel edge; keep at least ${activeToolDiameter / 2}mm for the router bit.`,
          targetTab: "drill",
          cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : void 0
        });
      }
    }
    for (const message of cutoutGeometryIssues(part)) {
      issues.push({
        level: "error",
        area,
        message,
        targetTab: "drill",
        cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : void 0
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

// src/lib/workshopAudit.ts
var MIN_ROUTER_SAFE_Z_MM = 25;
var RECOMMENDED_SAFE_Z_MM = 70;
var MIN_ROUTER_FEED_MM_MIN = 9e3;
var MIN_ROUTER_PLUNGE_MM_MIN = 4500;
function categorizeProductionIssue(issue) {
  const area = issue.area.toLowerCase();
  if (area.includes("nesting") || issue.targetTab === "settings") return "machining";
  if (area.includes("material") || area.includes("cut sizing")) return "materials";
  return "geometry";
}
function buildUnifiedWorkshopAudit(input) {
  const {
    cabinets,
    settings,
    panels = [],
    sizeOverride = {},
    grain = {},
    rotation = {},
    skipNest = {},
    cutListOverrides = {},
    toolpathSafetyInputs = []
  } = input;
  const issues = [];
  for (const base of collectProductionIssues(
    cabinets,
    settings,
    panels,
    sizeOverride,
    grain,
    rotation,
    skipNest,
    cutListOverrides
  )) {
    issues.push({ ...base, category: categorizeProductionIssue(base) });
  }
  const activeMachine = settings.machineProfiles?.find((p) => p.id === settings.activeMachineProfileId);
  const safeZ = settings.cncSimulation?.safeZ ?? RECOMMENDED_SAFE_Z_MM;
  if (safeZ < MIN_ROUTER_SAFE_Z_MM) {
    issues.push({
      level: "warning",
      category: "machining",
      area: "CNC Safe Z",
      message: `Safe Z (${safeZ}mm) is below ${MIN_ROUTER_SAFE_Z_MM}mm; recommended default is ${RECOMMENDED_SAFE_Z_MM}mm to clear clamps.`,
      targetTab: "cnc"
    });
  }
  if (activeMachine) {
    if (activeMachine.feedRate < MIN_ROUTER_FEED_MM_MIN) {
      issues.push({
        level: "warning",
        category: "machining",
        area: `Machine \xB7 ${activeMachine.name}`,
        message: `Feed rate (${activeMachine.feedRate} mm/min) is below the ${MIN_ROUTER_FEED_MM_MIN} mm/min router floor.`,
        targetTab: "cnc"
      });
    }
    if (activeMachine.plungeRate < MIN_ROUTER_PLUNGE_MM_MIN) {
      issues.push({
        level: "warning",
        category: "machining",
        area: `Machine \xB7 ${activeMachine.name}`,
        message: `Plunge rate (${activeMachine.plungeRate} mm/min) is below the ${MIN_ROUTER_PLUNGE_MM_MIN} mm/min router floor.`,
        targetTab: "cnc"
      });
    }
  }
  for (const tpInput of toolpathSafetyInputs) {
    const res = analyzeToolpathSafety(tpInput);
    for (const f of res.findings) {
      issues.push({
        level: f.severity,
        category: "machining",
        area: `Toolpath (${f.kind})`,
        message: f.message,
        targetTab: "cnc"
      });
    }
  }
  const libIds = new Set(plyMaterialsOf(settings).map((m) => m.id));
  const missingMatCabs = cabinets.filter((c) => c.matId && !libIds.has(c.matId));
  for (const cab2 of missingMatCabs) {
    issues.push({
      level: "warning",
      category: "materials",
      area: cab2.name,
      message: `Assigned material "${cab2.matId}" is not in the active material library and will fall back to default.`,
      targetTab: "edit",
      cabinetId: cab2.id
    });
  }
  const allParts2 = allPartsMerged(cabinets, settings, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides);
  const unbandedDoors = allParts2.filter(
    (p) => !p.reference && /^door/i.test(p.name) && !p.band.top && !p.band.bottom && !p.band.left && !p.band.right
  );
  if (unbandedDoors.length > 0) {
    issues.push({
      level: "warning",
      category: "materials",
      area: "Edge Banding",
      message: `${unbandedDoors.length} door panel${unbandedDoors.length === 1 ? " has" : "s have"} no edge banding enabled.`,
      targetTab: "cut"
    });
  }
  const byCategory = {
    machining: { blocking: 0, warnings: 0 },
    geometry: { blocking: 0, warnings: 0 },
    materials: { blocking: 0, warnings: 0 }
  };
  let blocking = 0;
  let warnings = 0;
  for (const issue of issues) {
    if (issue.level === "error") {
      blocking++;
      byCategory[issue.category].blocking++;
    } else {
      warnings++;
      byCategory[issue.category].warnings++;
    }
  }
  const state = blocking > 0 ? "blocked" : warnings > 0 ? "warning" : "ready";
  const label = blocking > 0 ? `${blocking} blocking` : warnings > 0 ? `${warnings} warning${warnings === 1 ? "" : "s"}` : "Audit Ready";
  return {
    issues,
    blocking,
    warnings,
    byCategory,
    state,
    label,
    checkedAtIso: (/* @__PURE__ */ new Date()).toISOString(),
    exactStopG61: !!settings.cncSimulation?.exactStopG61
  };
}

// src/lib/roomPlanner.ts
function createRectangularRoom(room, { width, depth, height }) {
  const values = [width, depth, height];
  if (values.some((value) => !Number.isFinite(value) || value < 500 || value > 5e4)) {
    throw new RangeError("Room width, depth, and height must be between 500 mm and 50,000 mm.");
  }
  const thickness = room.walls.find((wall2) => Number.isFinite(wall2.thickness) && wall2.thickness >= 20)?.thickness ?? 120;
  const wall = (id, label, x1, y1, x2, y2) => ({
    id,
    label,
    x1,
    y1,
    x2,
    y2,
    height: Math.round(height),
    thickness
  });
  return {
    ...room,
    preset: "custom",
    walls: [
      wall("room-front", "Front wall", 0, 0, Math.round(width), 0),
      wall("room-right", "Right wall", Math.round(width), 0, Math.round(width), Math.round(depth)),
      wall("room-back", "Back wall", Math.round(width), Math.round(depth), 0, Math.round(depth)),
      wall("room-left", "Left wall", 0, Math.round(depth), 0, 0)
    ]
  };
}
function wallLength(wall) {
  return Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1);
}
function roomPolygonCentroid(walls) {
  if (!walls.length) return { x: 1800, y: 1500 };
  const pts = walls.flatMap((w) => [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }]);
  const minX = Math.min(...pts.map((p) => p.x));
  const maxX = Math.max(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y));
  const maxY = Math.max(...pts.map((p) => p.y));
  return { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
}
function wallUnitAndNormal(wall, walls) {
  const dx = wall.x2 - wall.x1;
  const dy = wall.y2 - wall.y1;
  const len = Math.max(1, Math.hypot(dx, dy));
  const tx = dx / len;
  const ty = dy / len;
  let nx = -ty;
  let ny = tx;
  const midX = (wall.x1 + wall.x2) / 2;
  const midY = (wall.y1 + wall.y2) / 2;
  const centroid = roomPolygonCentroid(walls);
  const toCenterX = centroid.x - midX;
  const toCenterY = centroid.y - midY;
  if (toCenterX * nx + toCenterY * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  return { tx, ty, nx, ny, len };
}
function createLShapeRoom(room, opts) {
  const W = Math.max(1200, Math.min(5e4, Math.round(opts.width)));
  const D = Math.max(1200, Math.min(5e4, Math.round(opts.depth)));
  const wCut = Math.max(600, Math.min(W - 600, Math.round(opts.wingWidth ?? W * 0.45)));
  const dCut = Math.max(600, Math.min(D - 600, Math.round(opts.wingDepth ?? D * 0.45)));
  const H = Math.max(500, Math.min(1e4, Math.round(opts.height)));
  const T = room.walls.find((w) => Number.isFinite(w.thickness) && w.thickness >= 20)?.thickness ?? 120;
  const pts = [
    { x: 0, y: 0 },
    { x: W, y: 0 },
    { x: W, y: D },
    { x: wCut, y: D },
    { x: wCut, y: dCut },
    { x: 0, y: dCut }
  ];
  const walls = pts.map((p, i) => {
    const next = pts[(i + 1) % pts.length];
    return {
      id: `wall-l-${i + 1}`,
      label: `Wall ${i + 1}`,
      x1: p.x,
      y1: p.y,
      x2: next.x,
      y2: next.y,
      height: H,
      thickness: T
    };
  });
  return { ...room, preset: "l-shape", walls, openings: [] };
}
function createUShapeRoom(room, opts) {
  const W = Math.max(1800, Math.min(5e4, Math.round(opts.width)));
  const D = Math.max(1500, Math.min(5e4, Math.round(opts.depth)));
  const H = Math.max(500, Math.min(1e4, Math.round(opts.height)));
  const T = room.walls.find((w) => Number.isFinite(w.thickness) && w.thickness >= 20)?.thickness ?? 120;
  const sideWing = Math.max(600, Math.round((W - (opts.alcoveWidth ?? W * 0.42)) / 2));
  const bayDepth = Math.max(600, Math.min(D - 600, Math.round(opts.alcoveDepth ?? D * 0.48)));
  const pts = [
    { x: 0, y: 0 },
    { x: W, y: 0 },
    { x: W, y: D },
    { x: W - sideWing, y: D },
    { x: W - sideWing, y: bayDepth },
    { x: sideWing, y: bayDepth },
    { x: sideWing, y: D },
    { x: 0, y: D }
  ];
  const walls = pts.map((p, i) => {
    const next = pts[(i + 1) % pts.length];
    return {
      id: `wall-u-${i + 1}`,
      label: `Wall ${i + 1}`,
      x1: p.x,
      y1: p.y,
      x2: next.x,
      y2: next.y,
      height: H,
      thickness: T
    };
  });
  return { ...room, preset: "u-shape", walls, openings: [] };
}

// src/lib/labelTemplate.ts
var eF = (n) => Number.isFinite(n) ? n.toFixed(2) : "0.00";
function renderPartMatrixSvg(seed, size = 34) {
  const n = 9;
  let h1 = 2166136261 >>> 0;
  let h2 = 16777619 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 16777619) >>> 0;
    h2 = Math.imul(h2 + ch * (i + 3), 2246822519) >>> 0;
  }
  const cell = size / n;
  let rects = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const isFinder = c === 0 || r === n - 1;
      const isTiming = r === 0 && c % 2 === 0 || c === n - 1 && r % 2 === 0;
      const bitIndex = (r * n + c) % 31;
      const mix = (h1 >>> bitIndex % 16 ^ h2 >>> (bitIndex + 7) % 16 ^ r * 7 + c * 13) & 1;
      if (isFinder || isTiming || r > 0 && c > 0 && r < n - 1 && c < n - 1 && mix === 1) {
        rects += `<rect x="${eF(c * cell)}" y="${eF(r * cell)}" width="${eF(cell + 0.15)}" height="${eF(cell + 0.15)}" fill="#0f172a"/>`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${eF(size)}" height="${eF(size)}" viewBox="0 0 ${eF(size)} ${eF(size)}" shape-rendering="crispEdges">${rects}</svg>`;
}
function resolveSheetMatLabel(S2, g) {
  return `${partMatName(S2, { material: g.material, matId: g.matId })} ${g.thickness}mm`;
}

// src/lib/workshopOps.ts
var SHOP_STAGE_ORDER = ["pending", "cut", "banded", "drilled", "assembled"];
function stageRank(stage) {
  return SHOP_STAGE_ORDER.indexOf(stage);
}
function applyBulkStage(stageMap, keys, targetStage) {
  const prev = { ...stageMap };
  const next = { ...stageMap };
  let changedCount = 0;
  for (const k of keys) {
    if ((next[k] ?? "pending") !== targetStage) {
      next[k] = targetStage;
      changedCount++;
    }
  }
  return { next, prev, changedCount };
}
function computeCabinetShopRollups(entries2, cabinets) {
  return cabinets.map((c) => {
    const items = entries2.filter((e) => e.part.cabId === c.id || e.part.cabName === c.name);
    const total = items.length;
    const cutOrBeyond = items.filter((e) => stageRank(e.stage) >= 1).length;
    const bandedOrBeyond = items.filter((e) => stageRank(e.stage) >= 2).length;
    const assembled = items.filter((e) => e.stage === "assembled").length;
    return {
      id: c.id,
      label: c.name,
      total,
      cutOrBeyond,
      bandedOrBeyond,
      assembled,
      pctComplete: total > 0 ? Math.round(assembled / total * 100) : 0
    };
  });
}
function computeSheetShopRollups(groups, entries2) {
  const entryByKey = /* @__PURE__ */ new Map();
  for (const e of entries2) entryByKey.set(e.key, e);
  const rollups = [];
  for (const grp of groups) {
    for (const sheet of grp.sheets) {
      if (!sheet.placed.length) continue;
      const keySet = /* @__PURE__ */ new Set();
      for (const pl of sheet.placed) {
        const k = canonicalPartId(pl.part);
        if (k && entryByKey.has(k)) keySet.add(k);
      }
      const partKeys = [...keySet];
      if (!partKeys.length) continue;
      let cutOrBeyond = 0;
      let pendingCount = 0;
      for (const k of partKeys) {
        const st = entryByKey.get(k)?.stage ?? "pending";
        if (stageRank(st) >= 1) cutOrBeyond++;
        if (st === "pending") pendingCount++;
      }
      const totalParts = partKeys.length;
      const matName = grp.material === "mdf" ? "MDF" : grp.material === "back" ? "Back" : "Plywood";
      rollups.push({
        sheetKey: `${grp.key}#${sheet.index}`,
        label: `${matName} ${grp.thickness}mm \xB7 Sheet ${sheet.index + 1}`,
        material: grp.material,
        thickness: grp.thickness,
        totalParts,
        cutOrBeyond,
        pctCut: totalParts > 0 ? Math.round(cutOrBeyond / totalParts * 100) : 0,
        pendingCount,
        partKeys
      });
    }
  }
  return rollups;
}
function markSheetPendingCut(stageMap, partKeys) {
  const prev = { ...stageMap };
  const next = { ...stageMap };
  let changedCount = 0;
  for (const k of partKeys) {
    if ((next[k] ?? "pending") === "pending") {
      next[k] = "cut";
      changedCount++;
    }
  }
  return { next, prev, changedCount };
}
function matchScannedPartEntry(entries2, rawScan) {
  const q = rawScan.trim();
  if (!q) return null;
  const upper = q.toUpperCase();
  if (q.includes("|")) {
    const segs = q.split("|").map((s) => s.trim());
    const pToken = segs.find((s) => /^P\d+$/i.test(s));
    const cabToken = segs[1]?.toLowerCase() ?? "";
    if (pToken) {
      const num = Number(pToken.slice(1));
      const exact = entries2.find(
        (e) => (e.part.partNumber === num || e.index === num) && (!cabToken || e.part.cabName.toLowerCase() === cabToken)
      );
      if (exact) return exact;
    }
  }
  const numMatch = upper.match(/^(?:#|P)?(\d+)$/);
  if (numMatch) {
    const num = Number(numMatch[1]);
    const byNum = entries2.find((e) => e.part.partNumber === num || e.index === num);
    if (byNum) return byNum;
  }
  const byKey = entries2.find((e) => e.key.toUpperCase() === upper);
  if (byKey) return byKey;
  const lower = q.toLowerCase();
  const matches = entries2.filter((e) => `${e.part.cabName} ${e.part.name}`.toLowerCase().includes(lower));
  return matches.length === 1 ? matches[0] : null;
}
function shiftChecklistHtml(projectName, entries2) {
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const rows = entries2.map((e) => {
    const r = stageRank(e.stage);
    const box = (done) => done ? "\u2611" : "\u2610";
    return `<tr>
        <td class="mono">#${e.part.partNumber ?? e.index}</td>
        <td><strong>${esc(e.part.cabName)}</strong> \u2014 ${esc(e.part.name)}</td>
        <td class="mono">${Math.round(e.part.w)}\xD7${Math.round(e.part.h)}\xD7${e.part.thickness}</td>
        <td class="mono">${e.part.qty}</td>
        <td class="mono">${esc(e.edges || "\u2014")}</td>
        <td class="chk">${box(r >= 1)}</td>
        <td class="chk">${box(r >= 2)}</td>
        <td class="chk">${box(r >= 3)}</td>
        <td class="chk">${box(r >= 4)}</td>
      </tr>`;
  }).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Shift Checklist \u2014 ${esc(projectName)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 20px; }
    h1 { font-size: 18px; margin: 0 0 4px; }
    .meta { font-size: 11px; color: #475569; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; }
    .mono { font-family: ui-monospace, monospace; white-space: nowrap; }
    .chk { text-align: center; font-size: 14px; }
    @media print { body { margin: 10px; } }
  </style></head><body>
  <h1>Workshop Shift Checklist</h1>
  <div class="meta">${esc(projectName || "Untitled Project")} \xB7 ${entries2.length} parts \xB7 Generated ${(/* @__PURE__ */ new Date()).toLocaleDateString()}</div>
  <table><thead><tr><th>#</th><th>Cabinet / Part</th><th>Size (mm)</th><th>Qty</th><th>Band</th><th>Cut</th><th>Band</th><th>Drill</th><th>Asm</th></tr></thead><tbody>${rows}</tbody></table>
  </body></html>`;
}
function computeQuotePricing(input) {
  const safe = (v) => Number.isFinite(v) && v > 0 ? v : 0;
  const materialCost = safe(input.materialCost);
  const laborCost = safe(input.laborHours) * safe(input.laborRate);
  const cncCost = safe(input.cncHours) * safe(input.cncRate);
  const internalCostTotal = materialCost + laborCost + cncCost;
  const markupPct = safe(input.markupPct);
  const markupAmount = internalCostTotal * (markupPct / 100);
  const subtotalBeforeExtras = internalCostTotal + markupAmount;
  const extrasTotal = safe(input.deliveryFee) + safe(input.installFee);
  const grossBeforeDiscount = subtotalBeforeExtras + extrasTotal;
  const discountPct = Math.min(100, safe(input.discountPct));
  const discountAmount = grossBeforeDiscount * (discountPct / 100);
  const taxableSubtotal = Math.max(0, grossBeforeDiscount - discountAmount);
  const vatPct = Math.min(100, safe(input.vatPct));
  const vatAmount = taxableSubtotal * (vatPct / 100);
  const grandTotal = taxableSubtotal + vatAmount;
  const revenueExVat = taxableSubtotal - extrasTotal;
  const grossProfit = revenueExVat - internalCostTotal;
  const marginPct = revenueExVat > 0 ? grossProfit / revenueExVat * 100 : 0;
  return {
    materialCost,
    laborCost,
    cncCost,
    internalCostTotal,
    markupAmount,
    subtotalBeforeExtras,
    extrasTotal,
    grossBeforeDiscount,
    discountAmount,
    taxableSubtotal,
    vatAmount,
    grandTotal,
    grossProfit,
    marginPct
  };
}
function clientQuoteExtendedHtml(opts) {
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const fmt = (n) => `${opts.currency} ${n.toFixed(2)}`;
  const isAr = opts.language === "ar";
  const isBoth = opts.language === "both";
  const L = (en, ar) => isAr ? ar : isBoth ? `${en} / ${ar}` : en;
  const cabRows = opts.cabinets.map(
    (c) => `<tr>
        <td>${esc(c.name)}</td>
        <td class="mono">${c.width} \xD7 ${c.height} \xD7 ${c.depth} mm</td>
        <td class="mono" style="text-align:right">${c.qty ?? 1}</td>
      </tr>`
  ).join("");
  const internalSection = opts.showInternalBreakdown ? `<tr class="sub"><td>${L("Materials & Hardware", "\u0627\u0644\u0645\u0648\u0627\u062F \u0648\u0627\u0644\u0625\u0643\u0633\u0633\u0648\u0627\u0631\u0627\u062A")}</td><td class="mono right">${fmt(opts.pricing.materialCost)}</td></tr>
       <tr class="sub"><td>${L("Workshop Labor", "\u0623\u062C\u0648\u0631 \u0627\u0644\u0639\u0645\u0644")}</td><td class="mono right">${fmt(opts.pricing.laborCost)}</td></tr>
       <tr class="sub"><td>${L("CNC Machining", "\u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0633\u064A \u0625\u0646 \u0633\u064A")}</td><td class="mono right">${fmt(opts.pricing.cncCost)}</td></tr>
       <tr class="sub"><td>${L("Gross Profit", "\u0627\u0644\u0631\u0628\u062D \u0627\u0644\u0625\u062C\u0645\u0627\u0644\u064A")} (${opts.pricing.marginPct.toFixed(1)}%)</td><td class="mono right">${fmt(opts.pricing.grossProfit)}</td></tr>` : `<tr><td>${L("Custom Cabinetry & Fabrication", "\u062A\u0635\u0646\u064A\u0639 \u0648\u062A\u062C\u0647\u064A\u0632 \u0627\u0644\u062E\u0632\u0627\u0626\u0646 \u062D\u0633\u0628 \u0627\u0644\u0637\u0644\u0628")}</td><td class="mono right">${fmt(opts.pricing.subtotalBeforeExtras)}</td></tr>`;
  return `<!doctype html><html dir="${isAr ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${esc(L("Client Quote", "\u0639\u0631\u0636 \u0633\u0639\u0631"))} \u2014 ${esc(opts.projectName)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; max-width: 820px; margin: 28px auto; padding: 0 20px; }
    h1 { font-size: 22px; margin: 0 0 4px; }
    .meta { font-size: 12px; color: #475569; margin-bottom: 18px; }
    table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 12.5px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 8px 6px; }
    th { text-align: ${isAr ? "right" : "left"}; background: #f8fafc; font-weight: 600; }
    .mono { font-family: ui-monospace, monospace; }
    .right { text-align: ${isAr ? "left" : "right"}; }
    .sub td { color: #475569; font-size: 11.5px; }
    .total td { font-size: 16px; font-weight: 700; border-top: 2px solid #0f172a; border-bottom: none; padding-top: 12px; }
    .notes { margin-top: 22px; padding: 12px; background: #f8fafc; border-radius: 6px; font-size: 12px; color: #334155; }
    @media print { body { margin: 12px auto; } }
  </style></head><body>
  <h1>${esc(L("Client Quotation", "\u0639\u0631\u0636 \u0633\u0639\u0631 \u0644\u0644\u0639\u0645\u064A\u0644"))}</h1>
  <div class="meta">
    ${esc(opts.projectName || "Project")} \xB7 ${esc(opts.customerName || L("Valued Client", "\u0639\u0645\u064A\u0644\u0646\u0627 \u0627\u0644\u0643\u0631\u064A\u0645"))} \xB7 ${L("Valid for", "\u0635\u0627\u0644\u062D \u0644\u0645\u062F\u0629")} ${opts.validDays} ${L("days", "\u064A\u0648\u0645\u0627\u064B")} \xB7 ${(/* @__PURE__ */ new Date()).toLocaleDateString()}
  </div>
  <table>
    <thead><tr><th>${L("Cabinet", "\u0627\u0644\u062E\u0632\u0627\u0646\u0629")}</th><th>${L("Dimensions", "\u0627\u0644\u0623\u0628\u0639\u0627\u062F")}</th><th class="right">${L("Qty", "\u0627\u0644\u0643\u0645\u064A\u0629")}</th></tr></thead>
    <tbody>${cabRows}</tbody>
  </table>
  <table>
    <thead><tr><th>${L("Summary", "\u0627\u0644\u0645\u0644\u062E\u0635")}</th><th class="right">${L("Amount", "\u0627\u0644\u0645\u0628\u0644\u063A")}</th></tr></thead>
    <tbody>
      ${internalSection}
      ${opts.pricing.extrasTotal > 0 ? `<tr><td>${L("Delivery & Installation", "\u0627\u0644\u062A\u0648\u0635\u064A\u0644 \u0648\u0627\u0644\u062A\u0631\u0643\u064A\u0628")}</td><td class="mono right">${fmt(opts.pricing.extrasTotal)}</td></tr>` : ""}
      ${opts.pricing.discountAmount > 0 ? `<tr><td>${L("Discount", "\u062E\u0635\u0645")} (${opts.discountPct}%)</td><td class="mono right">-${fmt(opts.pricing.discountAmount)}</td></tr>` : ""}
      ${opts.pricing.vatAmount > 0 ? `<tr><td>${L("VAT / Tax", "\u0627\u0644\u0636\u0631\u064A\u0628\u0629")} (${opts.vatPct}%)</td><td class="mono right">${fmt(opts.pricing.vatAmount)}</td></tr>` : ""}
      <tr class="total"><td>${L("Total", "\u0627\u0644\u0625\u062C\u0645\u0627\u0644\u064A")}</td><td class="mono right">${fmt(opts.pricing.grandTotal)}</td></tr>
    </tbody>
  </table>
  ${opts.notes.trim() ? `<div class="notes"><strong>${L("Terms & Notes", "\u0627\u0644\u0634\u0631\u0648\u0637 \u0648\u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A")}:</strong><br/>${esc(opts.notes)}</div>` : ""}
  </body></html>`;
}
function estimateCncHoursFromSeconds(totalSeconds) {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return 0;
  return Math.max(0.1, Math.round(totalSeconds / 3600 * 10) / 10);
}
function createQuoteRevision(opts) {
  const num = opts.existingCount + 1;
  return {
    id: `qrev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label: opts.label?.trim() || `Rev ${num}`,
    createdAtIso: (/* @__PURE__ */ new Date()).toISOString(),
    status: opts.status ?? "draft",
    currency: opts.currency,
    grandTotal: Number(opts.pricing.grandTotal.toFixed(2)),
    marginPct: Number(opts.pricing.marginPct.toFixed(1)),
    snapshot: { ...opts.snapshot }
  };
}
function computeWallFreeSpans(room, wallId, cornerReserveMm = 50, startReserveMm, endReserveMm) {
  const wall = room.walls.find((w) => w.id === wallId);
  if (!wall) return [];
  const totalLen = wallLength(wall);
  const minStart = Math.max(0, startReserveMm ?? cornerReserveMm);
  const maxEnd = Math.max(minStart, totalLen - Math.max(0, endReserveMm ?? cornerReserveMm));
  if (maxEnd <= minStart) return [];
  const blocked = (room.openings ?? []).filter((op) => op.wallId === wallId).map((op) => ({
    start: Math.max(minStart, op.offsetMm - 30),
    end: Math.min(maxEnd, op.offsetMm + op.widthMm + 30)
  })).filter((b) => b.end > b.start).sort((a, b) => a.start - b.start);
  const spans2 = [];
  let cursor = minStart;
  for (const b of blocked) {
    if (b.start > cursor) {
      spans2.push({ startMm: Math.round(cursor), endMm: Math.round(b.start), lengthMm: Math.round(b.start - cursor) });
    }
    cursor = Math.max(cursor, b.end);
  }
  if (cursor < maxEnd) {
    spans2.push({ startMm: Math.round(cursor), endMm: Math.round(maxEnd), lengthMm: Math.round(maxEnd - cursor) });
  }
  return spans2.filter((s) => s.lengthMm >= 250);
}
function autoFillWallCabinets(opts) {
  const {
    room,
    wall,
    settings,
    kind,
    unitWidthMm = 600,
    cornerReserveMm = 50,
    startReserveMm,
    endReserveMm,
    namePrefix,
    startIndex = 1
  } = opts;
  const spans2 = computeWallFreeSpans(room, wall.id, cornerReserveMm, startReserveMm, endReserveMm);
  if (!spans2.length) return [];
  const { tx, ty, nx, ny } = wallUnitAndNormal(wall, room.walls);
  const rotDeg = Math.round((-Math.atan2(ty, tx) * 180 / Math.PI + 360) % 360) % 360;
  const swapped = Math.round(rotDeg / 90) % 2 !== 0;
  const cabH = kind === "tall" ? 2150 : kind === "wall" ? 720 : 850;
  const cabD = kind === "tall" ? 580 : kind === "wall" ? 340 : 580;
  const cabY = kind === "wall" ? 1450 : 0;
  const cabType = kind === "tall" ? "tall" : kind === "wall" ? "wall" : "base";
  const kick = kind === "wall" ? 0 : settings.kickHeight;
  const out = [];
  let seq = startIndex;
  for (const span of spans2) {
    let offset = span.startMm;
    const remainingTotal = span.lengthMm;
    const fullCount = Math.floor(remainingTotal / unitWidthMm);
    const tail = remainingTotal - fullCount * unitWidthMm;
    const widths = [];
    for (let i = 0; i < fullCount; i++) widths.push(unitWidthMm);
    if (tail >= 300) widths.push(Math.round(tail));
    else if (widths.length > 0 && tail > 0) {
      widths[widths.length - 1] += Math.round(tail);
    }
    for (const w of widths) {
      const centerDist = offset + w / 2;
      const cx = wall.x1 + tx * centerDist + nx * (cabD / 2);
      const cz = wall.y1 + ty * centerDist + ny * (cabD / 2);
      const fpW = swapped ? cabD : w;
      const fpD = swapped ? w : cabD;
      const prefix = namePrefix ?? (kind === "tall" ? "Tall" : kind === "wall" ? "Wall" : "Base");
      const baseCab = makeCabinet(cabType, w, cabH, cabD, `${prefix} ${seq++}`, settings, {
        kickHeight: kick,
        hasToeKick: kick > 0
      });
      const cab2 = {
        ...baseCab,
        matId: settings.defaultPlyId,
        rows: [
          {
            id: uid(),
            h: Math.max(120, cabH - kick),
            columns: [
              mkColumn({
                shelves: kind === "tall" ? 4 : kind === "wall" ? 2 : 1,
                door: mkDoor(w >= 650 ? "double" : "single", {
                  material: "mdf",
                  finish: settings.mdfFinish,
                  mdfThk: settings.mdfThk
                })
              })
            ]
          }
        ],
        layout: { x: Math.round(cx - fpW / 2), y: cabY },
        plan: {
          x: Math.round(cx - fpW / 2),
          z: Math.round(cz - fpD / 2),
          rotDeg
        }
      };
      out.push(cab2);
      offset += w;
    }
  }
  return out;
}
function autoFillMultiWallKitchen(opts) {
  const {
    room,
    settings,
    layout,
    includeWallCabinets = true,
    cornerSizeMm = 900,
    unitWidthMm = 600
  } = opts;
  const walls = room.walls;
  if (walls.length < 2) return { cabinets: [], cornerCount: 0, wallRuns: [] };
  const nearPt = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by) < 5;
  const north = walls[0];
  const right = walls.find((w) => w.id !== north.id && nearPt(w.x1, w.y1, north.x2, north.y2)) ?? walls[1];
  const left = layout === "u-kitchen" ? walls.find((w) => w.id !== north.id && w.id !== right.id && nearPt(w.x2, w.y2, north.x1, north.y1)) ?? walls[walls.length - 1] : void 0;
  const minWallLen = Math.min(
    wallLength(north),
    wallLength(right),
    left ? wallLength(left) : Number.POSITIVE_INFINITY
  );
  const cornerSz = Math.round(Math.max(600, Math.min(cornerSizeMm, minWallLen * 0.45)));
  const kick = settings.kickHeight;
  const baseH = 850;
  const wallCabD = 340;
  const cabinets = [];
  const wallRuns = [];
  const mkCornerCab = (name, x, z, rotDeg) => {
    const base = makeCabinet("base", cornerSz, baseH, cornerSz, name, settings, {
      kickHeight: kick,
      hasToeKick: kick > 0
    });
    return {
      ...base,
      matId: settings.defaultPlyId,
      rows: [
        {
          id: uid(),
          h: Math.max(120, baseH - kick),
          columns: [
            mkColumn({
              shelves: 1,
              door: mkDoor("single", {
                material: "mdf",
                finish: settings.mdfFinish,
                mdfThk: settings.mdfThk
              })
            })
          ]
        }
      ],
      layout: { x: Math.round(x), y: 0 },
      plan: { x: Math.round(x), z: Math.round(z), rotDeg }
    };
  };
  const nVec = wallUnitAndNormal(north, walls);
  const rVec = wallUnitAndNormal(right, walls);
  const cornerRx = Math.min(north.x2, north.x2 + rVec.nx * cornerSz);
  const cornerRz = Math.min(north.y2, north.y2 + nVec.ny * cornerSz);
  const rightCornerRot = Math.round((-Math.atan2(nVec.ty, nVec.tx) * 180 / Math.PI + 360) % 360) % 360;
  cabinets.push(mkCornerCab("Corner Base R", cornerRx, cornerRz, rightCornerRot));
  let cornerCount = 1;
  let leftStartReserve = 50;
  if (left && left.id !== north.id && left.id !== right.id) {
    const lVec = wallUnitAndNormal(left, walls);
    const cornerLx = Math.min(north.x1, north.x1 + lVec.nx * cornerSz);
    const cornerLz = Math.min(north.y1, north.y1 + nVec.ny * cornerSz);
    const leftCornerRot = Math.round((-Math.atan2(lVec.ty, lVec.tx) * 180 / Math.PI + 360) % 360) % 360;
    cabinets.push(mkCornerCab("Corner Base L", cornerLx, cornerLz, leftCornerRot));
    cornerCount += 1;
    leftStartReserve = cornerSz;
  }
  const northBases = autoFillWallCabinets({
    room,
    wall: north,
    settings,
    kind: "base",
    unitWidthMm,
    startReserveMm: leftStartReserve,
    endReserveMm: cornerSz,
    namePrefix: layout === "u-kitchen" ? "U-North" : "L-North",
    startIndex: 1
  });
  cabinets.push(...northBases);
  wallRuns.push(north.label ?? north.id);
  const rightBases = autoFillWallCabinets({
    room,
    wall: right,
    settings,
    kind: "base",
    unitWidthMm,
    startReserveMm: cornerSz,
    endReserveMm: 50,
    namePrefix: layout === "u-kitchen" ? "U-East" : "L-East",
    startIndex: 1
  });
  cabinets.push(...rightBases);
  wallRuns.push(right.label ?? right.id);
  if (left && left.id !== north.id && left.id !== right.id) {
    const leftBases = autoFillWallCabinets({
      room,
      wall: left,
      settings,
      kind: "base",
      unitWidthMm,
      startReserveMm: 50,
      endReserveMm: cornerSz,
      namePrefix: "U-West",
      startIndex: 1
    });
    cabinets.push(...leftBases);
    wallRuns.push(left.label ?? left.id);
  }
  if (includeWallCabinets) {
    cabinets.push(
      ...autoFillWallCabinets({
        room,
        wall: north,
        settings,
        kind: "wall",
        unitWidthMm,
        startReserveMm: left ? wallCabD + 20 : 50,
        endReserveMm: wallCabD + 20,
        namePrefix: layout === "u-kitchen" ? "U-Wall-N" : "L-Wall-N",
        startIndex: 1
      })
    );
    cabinets.push(
      ...autoFillWallCabinets({
        room,
        wall: right,
        settings,
        kind: "wall",
        unitWidthMm,
        startReserveMm: wallCabD + 20,
        endReserveMm: 50,
        namePrefix: layout === "u-kitchen" ? "U-Wall-E" : "L-Wall-E",
        startIndex: 1
      })
    );
  }
  return { cabinets, cornerCount, wallRuns };
}
function buildRoomLayoutPreset(presetId, settings) {
  const baseRoom2 = defaultRoomConfig();
  if (presetId === "l-kitchen") {
    const room2 = createLShapeRoom(baseRoom2, { width: 3600, depth: 3e3, height: 2600 });
    const filled2 = autoFillMultiWallKitchen({ room: room2, settings, layout: "l-kitchen", includeWallCabinets: true });
    return { room: room2, cabinets: filled2.cabinets };
  }
  if (presetId === "u-kitchen") {
    const room2 = createUShapeRoom(baseRoom2, { width: 3600, depth: 3e3, height: 2600 });
    const filled2 = autoFillMultiWallKitchen({ room: room2, settings, layout: "u-kitchen", includeWallCabinets: true });
    return { room: room2, cabinets: filled2.cabinets };
  }
  if (presetId === "galley-kitchen") {
    const room2 = createRectangularRoom(baseRoom2, { width: 3800, depth: 2200, height: 2600 });
    const top2 = room2.walls[0];
    const bot = room2.walls[2];
    const cabs2 = [];
    if (top2) cabs2.push(...autoFillWallCabinets({ room: room2, wall: top2, settings, kind: "base", unitWidthMm: 600, namePrefix: "G-North" }));
    if (bot) cabs2.push(...autoFillWallCabinets({ room: room2, wall: bot, settings, kind: "base", unitWidthMm: 600, namePrefix: "G-South", startIndex: cabs2.length + 1 }));
    return { room: room2, cabinets: cabs2 };
  }
  if (presetId === "walk-in-closet") {
    const room2 = createRectangularRoom(baseRoom2, { width: 3200, depth: 2400, height: 2600 });
    const top2 = room2.walls[0];
    const bot = room2.walls[2];
    const cabs2 = [];
    if (top2) cabs2.push(...autoFillWallCabinets({ room: room2, wall: top2, settings, kind: "tall", unitWidthMm: 800, namePrefix: "Closet-A" }));
    if (bot) cabs2.push(...autoFillWallCabinets({ room: room2, wall: bot, settings, kind: "tall", unitWidthMm: 800, namePrefix: "Closet-B", startIndex: cabs2.length + 1 }));
    return { room: room2, cabinets: cabs2 };
  }
  const room = createRectangularRoom(baseRoom2, { width: 3600, depth: 2400, height: 2600 });
  const top = room.walls[0];
  const cabs = top ? autoFillWallCabinets({ room, wall: top, settings, kind: "tall", unitWidthMm: 900, namePrefix: "Wardrobe" }) : [];
  return { room, cabinets: cabs };
}
function suggestSavedRemnantsForParts(parts, savedOffcuts, settings) {
  if (!savedOffcuts?.length || !parts.length) {
    return { suggestions: [], totalMatchedParts: 0, totalAreaSavedSqM: 0 };
  }
  const margin = Math.max(0, Number(settings.sheetMargin ?? 10));
  const kerf = Math.max(0, Number(settings.partClearance || settings.bitDiameter || 6));
  const allowRot = !settings.grainLock;
  const defPlyId = settings.defaultPlyId ?? null;
  const pool = [];
  for (const p of parts) {
    if (!isCuttablePart(p)) continue;
    const qty = Math.max(1, Math.round(p.qty || 1));
    const pw = Math.max(1, Number(p.w) || 0);
    const ph = Math.max(1, Number(p.h) || 0);
    const matId = p.matId ?? (p.material === "plywood" || p.material === "back" ? defPlyId : null);
    for (let i = 0; i < qty; i++) {
      pool.push({ material: p.material, matId, thickness: p.thickness, w: pw, h: ph, areaMm2: pw * ph, used: false });
    }
  }
  pool.sort((a, b) => b.areaMm2 - a.areaMm2);
  const suggestions = [];
  const sortedOffcuts = [...savedOffcuts].sort((a, b) => b.w * b.h - a.w * a.h);
  for (const off of sortedOffcuts) {
    const qty = Math.max(1, Math.round(off.qty || 1));
    const usableW = Math.max(0, off.w - margin * 2);
    const usableH = Math.max(0, off.h - margin * 2);
    if (usableW < 50 || usableH < 50) continue;
    const offMatId = off.matId ?? (off.material === "plywood" || off.material === "back" ? defPlyId : null);
    let budgetMm2 = usableW * usableH * qty * 0.85;
    let matched = 0;
    let savedMm2 = 0;
    for (const item of pool) {
      if (item.used) continue;
      if (item.material !== off.material || Math.abs(item.thickness - off.thickness) > 0.05) continue;
      if ((off.material === "plywood" || off.material === "back") && item.matId !== offMatId) continue;
      const fitsDirect = item.w <= usableW && item.h <= usableH;
      const fitsRot = allowRot && item.h <= usableW && item.w <= usableH;
      if (!fitsDirect && !fitsRot) continue;
      const neededArea = (item.w + kerf) * (item.h + kerf);
      if (neededArea > budgetMm2) continue;
      item.used = true;
      budgetMm2 -= neededArea;
      savedMm2 += item.areaMm2;
      matched += 1;
    }
    if (matched > 0) {
      suggestions.push({
        remnantId: off.id,
        label: off.label?.trim() || `${Math.round(off.w)}\xD7${Math.round(off.h)} ${off.material}`,
        material: off.material,
        matId: offMatId,
        thickness: off.thickness,
        w: Math.round(off.w),
        h: Math.round(off.h),
        qty,
        location: off.location,
        matchedPartCount: matched,
        estimatedAreaSavedSqM: Number((savedMm2 / 1e6).toFixed(2))
      });
    }
  }
  suggestions.sort((a, b) => b.estimatedAreaSavedSqM - a.estimatedAreaSavedSqM);
  const totalMatchedParts = suggestions.reduce((s, r) => s + r.matchedPartCount, 0);
  const totalAreaSavedSqM = Number(suggestions.reduce((s, r) => s + r.estimatedAreaSavedSqM, 0).toFixed(2));
  return { suggestions, totalMatchedParts, totalAreaSavedSqM };
}
function escHtml(raw) {
  return String(raw).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function operatorJobSheetHtml(opts) {
  const isAr = opts.lang === "ar";
  const dir = isAr ? "rtl" : "ltr";
  const projName = opts.projectName.trim() || "Untitled Project";
  const clientName = opts.clientName?.trim() || "\u2014";
  const dateStr = (opts.exportedAtIso ?? (/* @__PURE__ */ new Date()).toISOString()).slice(0, 16).replace("T", " ");
  const totalSheets = opts.groups.reduce((s, g) => s + g.sheets.length, 0);
  const stageMap = opts.stageMap ?? {};
  const auditText = opts.auditSummary ? opts.auditSummary.blockerCount > 0 ? `${opts.auditSummary.blockerCount} blocker(s), ${opts.auditSummary.warningCount} warning(s)` : opts.auditSummary.warningCount > 0 ? `Ready (${opts.auditSummary.warningCount} warning(s))` : "Audit Passed" : "Not Run";
  const bandByKey = /* @__PURE__ */ new Map();
  for (const p of opts.parts) {
    const lenMm = bandLengthMm(p) * Math.max(1, p.qty || 1);
    if (lenMm <= 0) continue;
    const key = p.material === "mdf" ? `MDF ${p.thickness}mm` : `${p.material} ${p.thickness}mm`;
    bandByKey.set(key, (bandByKey.get(key) ?? 0) + lenMm);
  }
  const bandRowsHtml = bandByKey.size === 0 ? `<tr><td colspan="3" style="color:#64748b">${isAr ? "\u0644\u0627 \u064A\u0648\u062C\u062F \u0634\u0631\u064A\u0637 \u062D\u0627\u0641\u0629" : "No edge-banding required"}</td></tr>` : Array.from(bandByKey.entries()).map(([k, mm]) => {
    const meters = mm / 1e3;
    const withWaste = meters * 1.1;
    return `<tr><td>${escHtml(k)}</td><td class="num">${meters.toFixed(1)} m</td><td class="num">${withWaste.toFixed(1)} m</td></tr>`;
  }).join("");
  const sheetRows = [];
  for (const grp of opts.groups) {
    const matLabel = resolveSheetMatLabel(opts.settings, grp);
    for (const sh of grp.sheets) {
      const areaSheet = Math.max(1, sh.sheetW * sh.sheetH);
      const used = sh.placed.reduce((acc, pl) => acc + pl.w * pl.h, 0);
      const util = (used / areaSheet * 100).toFixed(1);
      const cutParams = resolveSheetCutParams(sh, opts.settings);
      sheetRows.push(
        `<tr><td class="num">#${sh.index + 1}</td><td>${escHtml(matLabel)}</td><td class="num">${grp.thickness} mm</td><td class="num">${Math.round(sh.sheetW)}\xD7${Math.round(sh.sheetH)}</td><td class="num">${sh.placed.length}</td><td class="num">${util}%</td><td class="num"><strong>\xD8${cutParams.bitMm}mm</strong> (${cutParams.gapMm.toFixed(2)} / m${cutParams.marginMm.toFixed(2)})</td></tr>`
      );
    }
  }
  const sheetRowsHtml = sheetRows.length > 0 ? sheetRows.join("") : `<tr><td colspan="7" style="color:#64748b">${isAr ? "\u0644\u0627 \u062A\u0648\u062C\u062F \u0623\u0644\u0648\u0627\u062D \u0645\u0639\u0634\u0642\u0629" : "No nested sheets available"}</td></tr>`;
  const partRowsHtml = opts.parts.map((p, idx) => {
    const key = canonicalPartId(p);
    const st = stageMap[key] ?? "pending";
    const edges = [p.band?.top ? "T" : "", p.band?.bottom ? "B" : "", p.band?.left ? "L" : "", p.band?.right ? "R" : ""].filter(Boolean).join(" ") || "\u2014";
    const qrSeed = `${projName.slice(0, 12)}|${p.cabName}|P${idx + 1}|${Math.round(p.w)}x${Math.round(p.h)}`;
    const qrSvg = renderPartMatrixSvg(qrSeed, 34);
    const holeCount = p.holes?.length ?? 0;
    return `<tr>
        <td class="qr-cell">${qrSvg}</td>
        <td class="num">P${idx + 1}</td>
        <td><strong>${escHtml(p.cabName)}</strong><br/><span class="muted">${escHtml(p.name)}</span></td>
        <td class="num">${Math.round(p.w)} \xD7 ${Math.round(p.h)} \xD7 ${p.thickness}</td>
        <td class="num">${Math.max(1, p.qty || 1)}</td>
        <td>${escHtml(edges)}</td>
        <td class="num">${holeCount}</td>
        <td class="stage">${escHtml(st.toUpperCase())}</td>
        <td class="checks">\u2610 Cut &nbsp; \u2610 Band &nbsp; \u2610 Drill &nbsp; \u2610 QC</td>
      </tr>`;
  }).join("");
  return `<!DOCTYPE html>
<html lang="${isAr ? "ar" : "en"}" dir="${dir}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escHtml(projName)} \u2014 Operator Job Sheet</title>
<style>
  @page { size: A4; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: #f8fafc; margin: 0; padding: 16px; font-size: 11px; line-height: 1.35; }
  .sheet { max-width: 960px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; padding: 20px; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 12px; gap: 12px; }
  h1 { margin: 0; font-size: 18px; letter-spacing: -0.02em; }
  h2 { margin: 14px 0 6px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: #334155; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
  .meta { display: flex; flex-wrap: wrap; gap: 14px; font-size: 11px; color: #334155; margin-top: 4px; }
  .meta strong { color: #0f172a; }
  .btn-print { background: #0f172a; color: #fff; border: 0; border-radius: 6px; padding: 7px 14px; font-size: 11px; font-weight: 600; cursor: pointer; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th, td { border: 1px solid #cbd5e1; padding: 4px 6px; text-align: ${isAr ? "right" : "left"}; vertical-align: middle; }
  th { background: #f1f5f9; font-size: 10px; text-transform: uppercase; letter-spacing: 0.04em; color: #334155; }
  .num { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .qr-cell { width: 42px; text-align: center; padding: 3px; }
  .qr-cell svg { display: block; margin: 0 auto; }
  .muted { color: #64748b; font-size: 10px; }
  .stage { font-family: ui-monospace, monospace; font-size: 9px; font-weight: 700; color: #334155; white-space: nowrap; }
  .checks { font-size: 10px; white-space: nowrap; color: #334155; }
  .grid-2 { display: grid; grid-template-columns: 1.5fr 1fr; gap: 12px; }
  .signoff { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin-top: 18px; padding-top: 12px; border-top: 1px solid #94a3b8; }
  .sign-box { border-bottom: 1px solid #475569; padding-bottom: 18px; font-size: 10px; color: #475569; }
  @media print {
    body { background: #fff; padding: 0; }
    .sheet { border: 0; padding: 0; max-width: none; }
    .no-print { display: none !important; }
    tr { page-break-inside: avoid; }
  }
</style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div>
        <h1>${isAr ? "\u0628\u0637\u0627\u0642\u0629 \u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0645\u0635\u0646\u0639" : "OPERATOR JOB SHEET"}</h1>
        <div class="meta">
          <span><strong>${isAr ? "\u0627\u0644\u0645\u0634\u0631\u0648\u0639" : "Project"}:</strong> ${escHtml(projName)}</span>
          <span><strong>${isAr ? "\u0627\u0644\u0639\u0645\u064A\u0644" : "Client"}:</strong> ${escHtml(clientName)}</span>
          <span><strong>${isAr ? "\u0627\u0644\u062A\u0627\u0631\u064A\u062E" : "Date"}:</strong> ${escHtml(dateStr)}</span>
          <span><strong>${isAr ? "\u0627\u0644\u0623\u0644\u0648\u0627\u062D" : "Sheets"}:</strong> ${totalSheets}</span>
          <span><strong>${isAr ? "\u0627\u0644\u0642\u0637\u0639" : "Parts"}:</strong> ${opts.parts.length}</span>
          <span><strong>${isAr ? "\u0627\u0644\u0641\u062D\u0635" : "Audit"}:</strong> ${escHtml(auditText)}</span>
        </div>
      </div>
      <button class="btn-print no-print" onclick="window.print()">${isAr ? "\u0637\u0628\u0627\u0639\u0629 / PDF" : "Print / Save PDF"}</button>
    </div>

    <div class="grid-2">
      <div>
        <h2>${isAr ? "\u062C\u062F\u0648\u0644 \u0627\u0644\u0623\u0644\u0648\u0627\u062D \u0627\u0644\u0645\u0639\u0634\u0642\u0629" : "Nested Sheet Schedule"}</h2>
        <table>
          <thead><tr><th>#</th><th>${isAr ? "\u0627\u0644\u062E\u0627\u0645\u0629" : "Material"}</th><th>${isAr ? "\u0627\u0644\u0633\u0645\u0627\u0643\u0629" : "Thk"}</th><th>${isAr ? "\u0627\u0644\u0645\u0642\u0627\u0633" : "Size (mm)"}</th><th>${isAr ? "\u0642\u0637\u0639" : "Parts"}</th><th>${isAr ? "\u0627\u0644\u0643\u0641\u0627\u0621\u0629" : "Yield"}</th><th>${isAr ? "\u0627\u0644\u0631\u064A\u0634\u0629 / \u0627\u0644\u0647\u0627\u0645\u0634" : "Bit / Margin"}</th></tr></thead>
          <tbody>${sheetRowsHtml}</tbody>
        </table>
      </div>
      <div>
        <h2>${isAr ? "\u0625\u062C\u0645\u0627\u0644\u064A \u0634\u0631\u064A\u0637 \u0627\u0644\u062D\u0627\u0641\u0629" : "Edge-Banding Pick Totals"}</h2>
        <table>
          <thead><tr><th>${isAr ? "\u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629" : "Group"}</th><th>${isAr ? "\u0635\u0627\u0641\u064A" : "Net"}</th><th>${isAr ? "+10% \u0647\u0627\u0644\u0643" : "+10% Waste"}</th></tr></thead>
          <tbody>${bandRowsHtml}</tbody>
        </table>
      </div>
    </div>

    <h2>${isAr ? "\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0642\u0635 \u0648\u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u0645\u0639 \u0631\u0645\u0632 QR" : "Cut & Machining Schedule (Scan QR to Mark Done)"}</h2>
    <table>
      <thead>
        <tr>
          <th>QR</th>
          <th>ID</th>
          <th>${isAr ? "\u0627\u0644\u062E\u0632\u0627\u0646\u0629 / \u0627\u0644\u0642\u0637\u0639\u0629" : "Cabinet / Part"}</th>
          <th>${isAr ? "\u0627\u0644\u0645\u0642\u0627\u0633 (\u0645\u0645)" : "Size (mm)"}</th>
          <th>Qty</th>
          <th>${isAr ? "\u062D\u0648\u0627\u0641" : "Bands"}</th>
          <th>${isAr ? "\u062B\u0642\u0648\u0628" : "Holes"}</th>
          <th>${isAr ? "\u0627\u0644\u062D\u0627\u0644\u0629" : "Stage"}</th>
          <th>${isAr ? "\u062A\u0623\u0643\u064A\u062F \u0627\u0644\u0645\u0634\u063A\u0644" : "Operator Checks"}</th>
        </tr>
      </thead>
      <tbody>${partRowsHtml}</tbody>
    </table>

    <div class="signoff">
      <div class="sign-box">${isAr ? "\u0627\u0644\u0642\u0635 \u0628\u0648\u0627\u0633\u0637\u0629:" : "Cut by:"}</div>
      <div class="sign-box">${isAr ? "\u0627\u0644\u062D\u0648\u0627\u0641 \u0628\u0648\u0627\u0633\u0637\u0629:" : "Banded by:"}</div>
      <div class="sign-box">${isAr ? "\u0627\u0644\u062A\u062E\u0631\u064A\u0645 \u0628\u0648\u0627\u0633\u0637\u0629:" : "Drilled by:"}</div>
      <div class="sign-box">${isAr ? "\u0645\u0631\u0627\u0642\u0628\u0629 \u0627\u0644\u062C\u0648\u062F\u0629:" : "QC by:"}</div>
      <div class="sign-box">${isAr ? "\u0627\u0644\u062A\u0627\u0631\u064A\u062E:" : "Date:"}</div>
    </div>
  </div>
</body>
</html>`;
}

// src/lib/cutSheets.ts
function sheetKeyOf(groupKey, sheetIndex) {
  return `${groupKey}#${sheetIndex}`;
}
function emptyCutSheetState() {
  return {
    frozenSheets: [],
    stagedCutKeys: [],
    impactWarnings: [],
    replacementKeys: []
  };
}
function normalizeCutSheetState(state) {
  if (!state) return emptyCutSheetState();
  const frozenSheets = Array.isArray(state.frozenSheets) ? state.frozenSheets : [];
  const stagedCutKeys = Array.isArray(state.stagedCutKeys) ? Array.from(new Set(state.stagedCutKeys)) : frozenSheets.map((s) => s.sheetKey);
  return {
    frozenSheets,
    stagedCutKeys,
    impactWarnings: Array.isArray(state.impactWarnings) ? state.impactWarnings : [],
    replacementKeys: Array.isArray(state.replacementKeys) ? state.replacementKeys : [],
    lastRenestAt: state.lastRenestAt
  };
}
function isSheetKeyCut(state, sheetKey) {
  if (!state) return false;
  if (Array.isArray(state.stagedCutKeys)) {
    return state.stagedCutKeys.includes(sheetKey);
  }
  return state.frozenSheets.some((f) => f.sheetKey === sheetKey);
}
function filterManualPlacementsForFrozenSheets(placements, frozenSheets) {
  if (!placements) return {};
  if (!frozenSheets?.length) return placements;
  const frozenKeys = /* @__PURE__ */ new Set();
  for (const sheet of frozenSheets) {
    for (const p of sheet.parts) {
      if (p.instanceKey) frozenKeys.add(p.instanceKey);
    }
  }
  if (!frozenKeys.size) return placements;
  let changed = false;
  const next = {};
  for (const [key, val] of Object.entries(placements)) {
    if (frozenKeys.has(key)) {
      changed = true;
      continue;
    }
    next[key] = val;
  }
  return changed ? next : placements;
}
function filterGroupsForExport(groups, cutState, includeCutSheets) {
  if (includeCutSheets) return groups;
  const cur = normalizeCutSheetState(cutState);
  if (!cur.frozenSheets.length && !cur.stagedCutKeys.length) return groups;
  return groups.map((g) => {
    const sheets = g.sheets.filter((s) => !isSheetKeyCut(cur, sheetKeyOf(g.key, s.index)));
    const partCount = sheets.reduce((sum, s) => sum + s.placed.length, 0);
    const totalArea = sheets.reduce((sum, s) => sum + s.usedArea, 0);
    const avgUtil = sheets.length ? sheets.reduce((sum, s) => sum + s.util, 0) / sheets.length : 0;
    return { ...g, sheets, partCount, totalArea, avgUtil };
  }).filter((g) => g.sheets.length > 0);
}

// src/lib/savedNesting.ts
var STORAGE_PREFIX = "ccd_saved_nesting_v1::";
var memoryCache = /* @__PURE__ */ new Map();
function storageKey(scope) {
  return `${STORAGE_PREFIX}${scope || "default"}`;
}
function getSavedNesting(scope = "default") {
  const key = scope || "default";
  const inMem = memoryCache.get(key);
  if (inMem) return inMem;
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(storageKey(key));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.groups) || parsed.groups.length === 0) return null;
    const snap = {
      groups: parsed.groups,
      partsSig: typeof parsed.partsSig === "string" ? parsed.partsSig : "",
      settingsSig: typeof parsed.settingsSig === "string" ? parsed.settingsSig : "",
      matKey: typeof parsed.matKey === "string" ? parsed.matKey : "all",
      savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : Date.now()
    };
    memoryCache.set(key, snap);
    return snap;
  } catch {
    return null;
  }
}

// src/lib/zip.ts
var encoder = new TextEncoder();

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
  const kerfOffsetMm = profileObj && typeof profileObj.kerfOffsetMm === "number" && Number.isFinite(profileObj.kerfOffsetMm) ? Math.max(-0.5, Math.min(0.5, profileObj.kerfOffsetMm)) : 0;
  const holeDiameterOffsetMm = profileObj && typeof profileObj.holeDiameterOffsetMm === "number" && Number.isFinite(profileObj.holeDiameterOffsetMm) ? Math.max(-0.5, Math.min(0.5, profileObj.holeDiameterOffsetMm)) : 0;
  const radius = Math.max(0.1, toolDiameter / 2 + kerfOffsetMm);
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
  const moves2 = [];
  let curPos = [0, 0, clearanceTopRel];
  const emitLine = (text) => {
    lines.push(text);
    return lines.length;
  };
  const recordMove = (lineNumber, spec) => {
    const from = [curPos[0], curPos[1], curPos[2]];
    const to = [spec.to[0], spec.to[1], spec.to[2]];
    const distanceMm = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    moves2.push({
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
    moves: moves2,
    extension: cncProgramExtension(profile.controller)
  };
}

// src/lib/workshopPack.ts
function safeSlug(raw, fallback = "project") {
  const cleaned = (raw || "").trim().replace(/[\/\\:*?"<>|]+/g, "-").replace(/\.{2,}/g, "-").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return (cleaned || fallback).slice(0, 48);
}
function flatZipName(name) {
  const cleaned = name.replace(/[\/\\]+/g, "-").replace(/\.{2,}/g, ".").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return cleaned || "file.txt";
}
function toSyntecCrlf(text) {
  return text.replace(/\r?\n/g, "\r\n");
}
function resolveNestGroups(input) {
  const panels = input.project?.panels ?? [];
  const merged = allProjectPartsMerged(
    input.cabinets,
    input.settings,
    input.project ?? null,
    input.grain ?? {},
    panels,
    input.rotation ?? {},
    input.skipNest ?? {},
    input.sizeOverride ?? {},
    input.cutListOverrides ?? {}
  );
  const cutState = normalizeCutSheetState(input.project?.cutSheets);
  const hasCutSheets = cutState.frozenSheets.length > 0 || cutState.stagedCutKeys.length > 0;
  const savedSnap = hasCutSheets && input.savedNestingScope ? getSavedNesting(input.savedNestingScope) : null;
  const nestable = merged.filter((p) => isCuttablePart(p) && !input.skipNest?.[partToggleId(p)]);
  const rawGroups = savedSnap && savedSnap.groups.length > 0 ? savedSnap.groups : nestable.length ? nestParts(nestable, input.settings) : [];
  const safeManual = filterManualPlacementsForFrozenSheets(input.manualSheetPlacements, cutState.frozenSheets);
  const allGroups = input.manualSheetPlacements ? applyManualPlacementsToGroups(rawGroups, safeManual, input.settings) : rawGroups;
  const cutSheetCount = allGroups.reduce(
    (sum, g) => sum + g.sheets.filter((s) => isSheetKeyCut(cutState, sheetKeyOf(g.key, s.index))).length,
    0
  );
  const totalSheets = allGroups.reduce((sum, g) => sum + g.sheets.length, 0);
  const uncutSheetCount = Math.max(0, totalSheets - cutSheetCount);
  const groups = filterGroupsForExport(allGroups, cutState, Boolean(input.includeCutSheets));
  const partCount = merged.reduce((sum, p) => sum + (p.qty || 0), 0);
  return { groups, panels, partCount, cutSheetCount, uncutSheetCount };
}
function resolveCncProfile(settings) {
  const activeId = settings.activeMachineProfileId;
  const profileFromSettings = settings.machineProfiles?.find((p) => p.id === activeId);
  const matched = profileFromSettings ?? BUILTIN_MACHINE_PRESETS.find((p) => p.id === activeId)?.factory() ?? createSyntecE60VerifiedPreset();
  return {
    ...matched,
    controller: "syntec-atc"
  };
}
function buildCncEntries(groups, settings) {
  const files = [];
  let warningCount = 0;
  let sampleWarning;
  const profile = resolveCncProfile(settings);
  const sim = settings.cncSimulation;
  const safeZ = sim?.safeZ ?? 40;
  const origin = sim?.origin ?? "bottom-left";
  const margin = Math.max(0, settings.sheetMargin ?? 10);
  const grooveDepth = sim?.grooveDepth ?? ATC_DRAWER_SLOT_DEPTH;
  const usedCncNames = /* @__PURE__ */ new Set();
  for (const grp of groups) {
    for (const sheet of grp.sheets) {
      if (!sheet.placed.length) continue;
      const order = cncSheetPartOrder(sheet, [], margin);
      const startNodes = cncSheetDefaultStartNodes(sheet, profile, margin, order);
      const res = generateCncSheetProgram(
        sheet,
        profile,
        {
          stockWidth: sheet.sheetW,
          stockHeight: sheet.sheetH,
          stockThickness: sheet.thickness,
          safeZ,
          origin,
          clamps: []
        },
        {
          grooveDepth,
          tabCount: sim?.tabCount ?? 0,
          tabWidth: sim?.tabWidth ?? 8,
          tabThickness: sim?.tabThickness ?? 2,
          sheetMargin: margin,
          partOrder: order,
          startNodesByPart: startNodes,
          screwHoles: [],
          requireClampHoles: false,
          screwHolePartClearance: Math.max(5, settings.partClearance),
          emitMetricG21: sim?.emitMetricG21 ?? true,
          workOffset: sim?.workOffset ?? "G54",
          materialZZero: sim?.materialZZero ?? "bottom",
          rampEnabled: sim?.rampEnabled ?? false,
          rampLengthMm: sim?.rampLengthMm ?? 30,
          holdDownMode: sim?.holdDownMode ?? "none",
          onionSkinMm: sim?.onionSkinMm ?? 0.5,
          useCannedDrill: sim?.useCannedDrill ?? false,
          exactStopG61: sim?.exactStopG61 ?? false,
          vacuumControl: sim?.vacuumControl ?? false,
          parkMode: sim?.parkMode ?? "safe-z",
          optimizeRapids: true,
          machineHomeX: sim?.machineHomeX ?? 0,
          machineHomeY: sim?.machineHomeY ?? 0,
          machineParkZ: sim?.machineParkZ ?? 120
        },
        grp.unplaced
      );
      if (res.issues.length) {
        warningCount += res.issues.length;
        if (!sampleWarning) sampleWarning = res.issues[0];
        continue;
      }
      files.push({
        name: makeUniqueFilename(formatCncSheetFilename(settings, sheet, profile.controller, ".TXT"), usedCncNames),
        content: toSyntecCrlf(res.program)
      });
    }
  }
  return { files, warningCount, sampleWarning };
}
function previewWorkshopPackManifest(input) {
  const { groups, partCount, cutSheetCount, uncutSheetCount } = resolveNestGroups(input);
  const sheetCount = groups.reduce((s, g) => s + g.sheets.length, 0);
  const entries2 = [
    { name: "00-job-summary.txt", kind: "summary" },
    { name: "01-cut-list.csv", kind: "cutCsv" },
    { name: "02-cut-list.html", kind: "cutHtml" },
    { name: "03-drilling-list.csv", kind: "drillCsv" },
    { name: "04-nesting-layout.csv", kind: "nestCsv" },
    { name: "05-part-labels.html", kind: "labels" },
    { name: "06-bom-report.html", kind: "bom" },
    { name: "07-client-quote.html", kind: "quote" },
    { name: "08-project-backup.json", kind: "backup" },
    { name: "09-operator-job-sheet.html", kind: "jobSheet" }
  ];
  let dxfCount = 0;
  for (const grp of groups) {
    const matSlug = safeSlug(resolveSheetMatLabel(input.settings, grp), "sheet");
    for (const sheet of grp.sheets) {
      if (!sheet.placed.length) continue;
      dxfCount += 1;
      entries2.push({
        name: flatZipName(`dxf-${matSlug}-sheet-${sheet.index + 1}.dxf`),
        kind: "dxf"
      });
    }
  }
  let cncCount = 0;
  let cncWarningCount = 0;
  let cncSampleWarning;
  if (input.includeCnc) {
    const cnc = buildCncEntries(groups, input.settings);
    cncCount = cnc.files.length;
    cncWarningCount = cnc.warningCount;
    cncSampleWarning = cnc.sampleWarning;
    for (const f of cnc.files) entries2.push({ name: f.name, kind: "cnc" });
  }
  return {
    fileCount: entries2.length,
    sheetCount,
    cutSheetCount,
    uncutSheetCount,
    partCount,
    dxfCount,
    cncCount,
    cncWarningCount,
    cncSampleWarning,
    entries: entries2
  };
}

// tests/workshopRoadmap.regression.test.ts
var S = {
  ...DEFAULT_SETTINGS,
  plyMaterials: [
    ...DEFAULT_SETTINGS.plyMaterials,
    { id: "walnut-custom", name: "Walnut", color: "#5c4033", opacity: 1, solid: false }
  ]
};
import_strict.default.equal(normalizeHexColor("#ABC"), "#aabbcc");
var cab = makeCabinet("base", 600, 720, 560, "Base 1", S);
cab.matId = "walnut-custom";
cab.roomFinishColor = "#224466";
cab.roomFinishScope = "all";
cab.panelOverrides = {
  "side-L": { finish: "oak" },
  "side-R": { matId: "walnut-custom", finish: "white" }
};
var leftResolved = resolvePanelAppearance(cab, S, "side-L", "carcass");
import_strict.default.equal(leftResolved.source, "panel-override");
import_strict.default.equal(leftResolved.color, "#a9805a");
var rightResolved = resolvePanelAppearance(cab, S, "side-R", "carcass");
import_strict.default.equal(rightResolved.source, "panel-override");
import_strict.default.equal(rightResolved.color, "#5c4033");
var topResolved = resolvePanelAppearance(cab, S, "top", "carcass");
import_strict.default.equal(topResolved.source, "cabinet-finish");
import_strict.default.equal(topResolved.color, "#224466");
var frontsOnlyCab = { ...cab, roomFinishScope: "fronts", panelOverrides: {} };
import_strict.default.equal(resolvePanelAppearance(frontsOnlyCab, S, "door", "front").color, "#224466");
import_strict.default.equal(resolvePanelAppearance(frontsOnlyCab, S, "top", "carcass").color, "#5c4033");
var defaultCab = makeCabinet("base", 600, 720, 560, "Default Cab", S);
var globalSettings = { ...S, colorPlywood: "#112233" };
import_strict.default.equal(resolvePanelAppearance(defaultCab, globalSettings, "top", "carcass").color, "#112233");
import_strict.default.notEqual(
  appearanceSignature(S, [defaultCab], "finish"),
  appearanceSignature(globalSettings, [defaultCab], "finish")
);
var moves = [
  { lineNumber: 1, kind: "rapid", operationKind: "profile", operationId: "op1", toolNumber: 1, toolDiameter: 6, passNumber: 1, totalPasses: 1, from: [100, 100, 0.5], to: [500, 500, 0.5], feedRate: 12e3, distanceMm: 565 },
  { lineNumber: 2, kind: "cut", operationKind: "profile", operationId: "op1", toolNumber: 1, toolDiameter: 6, passNumber: 1, totalPasses: 1, from: [200, 200, -10], to: [240, 200, -10], feedRate: 9e3, distanceMm: 40 },
  { lineNumber: 3, kind: "cut", operationKind: "profile", operationId: "op1", toolNumber: 1, toolDiameter: 6, passNumber: 1, totalPasses: 1, from: [5, 300, -8], to: [5, 500, -8], feedRate: 9e3, distanceMm: 200 },
  { lineNumber: 4, kind: "cut", operationKind: "profile", operationId: "op1", toolNumber: 1, toolDiameter: 6, passNumber: 1, totalPasses: 1, from: [1200, 100, -17], to: [1250, 100, -17], feedRate: 9e3, distanceMm: 50 },
  { lineNumber: 5, kind: "plunge", operationKind: "profile", operationId: "op1", toolNumber: 1, toolDiameter: 6, passNumber: 1, totalPasses: 1, from: [600, 600, 0], to: [600, 600, -17], feedRate: 5e3, distanceMm: 17 }
];
var safety = analyzeToolpathSafety({
  moves,
  sheetW: 1220,
  sheetH: 2440,
  thickness: 16.5,
  margin: 10,
  safeZ: 70,
  toolDiameter: 6,
  screwHoles: [{ x: 220, y: 200, diameter: 6, depth: 5 }]
});
import_strict.default.ok(safety.clampHits >= 1, "Should detect clamp screw hit");
import_strict.default.ok(safety.lowZRappids >= 1, "Should detect low-Z rapid move");
import_strict.default.ok(safety.outOfBounds >= 1, "Should detect out-of-bounds cut");
import_strict.default.ok(safety.marginViolations >= 1, "Should detect sheet margin violation");
import_strict.default.ok(safety.deepPasses >= 1, "Should detect excessive single-pass depth");
import_strict.default.equal(safety.throughCut, true);
import_strict.default.equal(safety.remainingStockMm, 0);
var auditWarn = buildUnifiedWorkshopAudit({
  cabinets: [{ ...defaultCab, matId: "missing-mat-id" }],
  settings: {
    ...S,
    cncSimulation: { ...S.cncSimulation, safeZ: 15, exactStopG61: true }
  },
  toolpathSafetyInputs: [
    {
      moves,
      sheetW: 1220,
      sheetH: 2440,
      thickness: 16.5,
      margin: 10,
      safeZ: 15,
      toolDiameter: 6,
      screwHoles: [{ x: 220, y: 200, diameter: 6, depth: 5 }]
    }
  ]
});
import_strict.default.equal(auditWarn.exactStopG61, true);
import_strict.default.ok(auditWarn.blocking > 0, "Toolpath collision/bounds should block");
import_strict.default.ok(auditWarn.byCategory.machining.warnings >= 1, "Low safe Z should warn");
import_strict.default.ok(auditWarn.byCategory.materials.warnings >= 1, "Missing matId should warn");
var dummyPart = (num, name, cabId, cabName) => ({
  cabId,
  cabName,
  partNumber: num,
  name,
  w: 600,
  h: 400,
  thickness: 16.5,
  qty: 1,
  material: "plywood",
  band: { top: true, bottom: false, left: false, right: false },
  holes: [],
  grooves: [],
  grain: false,
  note: ""
});
var entries = [
  { key: "k1", part: dummyPart(1, "Left Side", defaultCab.id, defaultCab.name), index: 1, stage: "pending", edges: "T" },
  { key: "k2", part: dummyPart(2, "Right Side", defaultCab.id, defaultCab.name), index: 2, stage: "cut", edges: "T" }
];
var bulk = applyBulkStage({ k1: "pending", k2: "cut" }, ["k1", "k2"], "assembled");
import_strict.default.equal(bulk.changedCount, 2);
import_strict.default.equal(bulk.prev.k1, "pending");
import_strict.default.equal(
  computeCabinetShopRollups(entries.map((e) => ({ ...e, stage: bulk.next[e.key] })), [defaultCab])[0].pctComplete,
  100
);
import_strict.default.equal(matchScannedPartEntry(entries, "Kitchen|Default Cab|P2|600x400")?.key, "k2");
import_strict.default.equal(matchScannedPartEntry(entries, "#1")?.key, "k1");
import_strict.default.equal(matchScannedPartEntry(entries, "missing-xyz"), null);
import_strict.default.ok(shiftChecklistHtml("Kitchen", entries).includes("Workshop Shift Checklist"));
var pricing = computeQuotePricing({
  materialCost: 1e3,
  markupPct: 30,
  laborHours: 10,
  laborRate: 40,
  cncHours: 2,
  cncRate: 50,
  deliveryFee: 100,
  installFee: 200,
  discountPct: 10,
  vatPct: 15
});
import_strict.default.equal(pricing.laborCost, 400);
import_strict.default.equal(pricing.cncCost, 100);
import_strict.default.equal(pricing.internalCostTotal, 1500);
import_strict.default.equal(pricing.subtotalBeforeExtras, 1950);
import_strict.default.equal(pricing.grossBeforeDiscount, 2250);
import_strict.default.equal(pricing.discountAmount, 225);
import_strict.default.equal(pricing.taxableSubtotal, 2025);
import_strict.default.equal(Number(pricing.vatAmount.toFixed(2)), 303.75);
import_strict.default.equal(Number(pricing.grandTotal.toFixed(2)), 2328.75);
var clientSafePdf = clientQuoteExtendedHtml({
  projectName: "Villa Kitchen",
  customerName: "Ahmad",
  currency: "USD",
  language: "ar",
  showInternalBreakdown: false,
  validDays: 14,
  notes: "50% deposit",
  cabinets: [defaultCab],
  pricing,
  vatPct: 15,
  discountPct: 10
});
import_strict.default.ok(clientSafePdf.includes('dir="rtl"'));
import_strict.default.ok(!clientSafePdf.includes("\u0627\u0644\u0631\u0628\u062D \u0627\u0644\u0625\u062C\u0645\u0627\u0644\u064A"), "Client-safe quote must hide internal profit");
var detailedPdf = clientQuoteExtendedHtml({
  projectName: "Villa Kitchen",
  customerName: "Ahmad",
  currency: "USD",
  language: "both",
  showInternalBreakdown: true,
  validDays: 14,
  notes: "",
  cabinets: [defaultCab],
  pricing,
  vatPct: 15,
  discountPct: 10
});
import_strict.default.ok(detailedPdf.includes("Gross Profit"));
var baseRoom = createRectangularRoom(defaultRoomConfig(), { width: 3600, depth: 2400, height: 2600 });
var northWall = baseRoom.walls[0];
var roomWithDoor = {
  ...baseRoom,
  openings: [
    {
      id: "door-1",
      wallId: northWall.id,
      kind: "door",
      offsetMm: 1400,
      widthMm: 900,
      heightMm: 2100,
      sillMm: 0
    }
  ]
};
var spans = computeWallFreeSpans(roomWithDoor, northWall.id, 50);
import_strict.default.equal(spans.length, 2, "Opening should split wall into 2 free spans");
var filled = autoFillWallCabinets({ room: roomWithDoor, wall: northWall, settings: S, kind: "base", unitWidthMm: 600 });
import_strict.default.ok(filled.length >= 3, "Should fill free spans on both sides of door");
var presetBuilt = buildRoomLayoutPreset("wardrobe-wall", S);
import_strict.default.ok(presetBuilt.cabinets.length >= 3);
var lowZRapidMove = [
  { lineNumber: 1, kind: "rapid", operationKind: "profile", operationId: "op1", toolNumber: 1, toolDiameter: 6, passNumber: 1, totalPasses: 1, from: [100, 100, 3], to: [400, 400, 3], feedRate: 12e3, distanceMm: 424 }
];
import_strict.default.equal(
  analyzeToolpathSafety({ moves: lowZRapidMove, sheetW: 1220, sheetH: 2440, thickness: 18, margin: 10, safeZ: 20 }).lowZRappids,
  0,
  "Z=3mm clears 10% of safeZ=20 (2mm)"
);
import_strict.default.equal(
  analyzeToolpathSafety({ moves: lowZRapidMove, sheetW: 1220, sheetH: 2440, thickness: 18, margin: 10, safeZ: 70 }).lowZRappids,
  1,
  "Z=3mm warns when safeZ=70 (floor 5mm)"
);
var rectRoom = createRectangularRoom(defaultRoomConfig(), { width: 3600, depth: 2400, height: 2600 });
var expectedRots = [0, 270, 180, 90];
for (let i = 0; i < 4; i++) {
  const wall = rectRoom.walls[i];
  const cabs = autoFillWallCabinets({ room: rectRoom, wall, settings: S, kind: i === 1 ? "wall" : i === 2 ? "tall" : "base", unitWidthMm: 600 });
  import_strict.default.ok(cabs.length >= 1, `Wall ${i} should generate cabinets`);
  import_strict.default.equal(cabs[0].plan?.rotDeg, expectedRots[i], `Wall ${i} (${wall.label}) should face inward with rotDeg=${expectedRots[i]}`);
  const swapped = Math.round(expectedRots[i] / 90) % 2 !== 0;
  const fpW = swapped ? cabs[0].depth : cabs[0].width;
  const fpD = swapped ? cabs[0].width : cabs[0].depth;
  const px = cabs[0].plan.x;
  const pz = cabs[0].plan.z;
  import_strict.default.ok(px >= -1 && px + fpW <= 3601, `Wall ${i} cabinet X [${px}..${px + fpW}] must stay inside room`);
  import_strict.default.ok(pz >= -1 && pz + fpD <= 2401, `Wall ${i} cabinet Z [${pz}..${pz + fpD}] must stay inside room`);
}
var pA = dummyPart(1, "Side L", defaultCab.id, defaultCab.name);
var pB = dummyPart(2, "Side R", defaultCab.id, defaultCab.name);
var pC = dummyPart(3, "Top", defaultCab.id, defaultCab.name);
var kA = canonicalPartId(pA);
var kB = canonicalPartId(pB);
var kC = canonicalPartId(pC);
var shopEntries = [
  { key: kA, part: pA, index: 1, stage: "pending", edges: "T" },
  { key: kB, part: pB, index: 2, stage: "banded", edges: "T" },
  { key: kC, part: pC, index: 3, stage: "assembled", edges: "T" }
];
var fakeGroups = [
  {
    key: "plywood-16.5-def",
    material: "plywood",
    thickness: 16.5,
    matId: null,
    sheetW: 1220,
    sheetH: 2440,
    partCount: 3,
    avgUtil: 0.4,
    unplaced: 0,
    sheets: [
      {
        index: 0,
        material: "plywood",
        thickness: 16.5,
        sheetW: 1220,
        sheetH: 2440,
        utilization: 0.4,
        placed: [
          { part: pA, x: 10, y: 10, w: 600, h: 400, rotated: false },
          { part: pB, x: 620, y: 10, w: 600, h: 400, rotated: false },
          { part: pC, x: 10, y: 420, w: 600, h: 400, rotated: false }
        ]
      }
    ]
  }
];
var sheetRollups = computeSheetShopRollups(fakeGroups, shopEntries);
import_strict.default.equal(sheetRollups.length, 1);
import_strict.default.equal(sheetRollups[0].totalParts, 3);
import_strict.default.equal(sheetRollups[0].cutOrBeyond, 2);
import_strict.default.equal(sheetRollups[0].pendingCount, 1);
import_strict.default.equal(sheetRollups[0].pctCut, 67);
var marked = markSheetPendingCut({ [kA]: "pending", [kB]: "banded", [kC]: "assembled" }, sheetRollups[0].partKeys);
import_strict.default.equal(marked.changedCount, 1, "Only pending part should be promoted to cut");
import_strict.default.equal(marked.next[kA], "cut");
import_strict.default.equal(marked.next[kB], "banded", "Must never downgrade banded part");
import_strict.default.equal(marked.next[kC], "assembled", "Must never downgrade assembled part");
import_strict.default.equal(estimateCncHoursFromSeconds(0), 0);
import_strict.default.equal(estimateCncHoursFromSeconds(120), 0.1);
import_strict.default.equal(estimateCncHoursFromSeconds(5400), 1.5);
var rev1 = createQuoteRevision({
  existingCount: 0,
  label: "Client Option A",
  status: "sent",
  currency: "USD",
  pricing,
  snapshot: {
    markupPct: 30,
    laborHours: 10,
    laborRate: 40,
    cncHours: 1.5,
    cncRate: 60,
    deliveryFee: 100,
    installFee: 200,
    discountPct: 10,
    vatPct: 15,
    validDays: 14,
    language: "en",
    showInternal: false,
    notes: "50% deposit"
  }
});
import_strict.default.equal(rev1.label, "Client Option A");
import_strict.default.equal(rev1.status, "sent");
import_strict.default.equal(rev1.grandTotal, Number(pricing.grandTotal.toFixed(2)));
import_strict.default.equal(rev1.snapshot.cncHours, 1.5);
var lRoom = createLShapeRoom(defaultRoomConfig(), { width: 3600, depth: 3e3, height: 2600 });
var lFill = autoFillMultiWallKitchen({ room: lRoom, settings: S, layout: "l-kitchen", includeWallCabinets: true });
import_strict.default.equal(lFill.cornerCount, 1, "L-kitchen should place 1 explicit corner base unit");
import_strict.default.ok(lFill.cabinets.length >= 6, "L-kitchen should populate both walls");
var lCorner = lFill.cabinets.find((c) => c.name === "Corner Base R");
import_strict.default.ok(lCorner && lCorner.width === 900 && lCorner.depth === 900, "L-kitchen corner base must be 900\xD7900");
for (const c of lFill.cabinets.filter((x) => x.name.startsWith("L-North"))) {
  import_strict.default.ok((c.plan?.x ?? 0) + c.width <= 2701, `${c.name} must stop before L corner`);
}
for (const c of lFill.cabinets.filter((x) => x.name.startsWith("L-East"))) {
  import_strict.default.ok((c.plan?.z ?? 0) >= 899, `${c.name} must start after L corner`);
}
var uRoom = createUShapeRoom(defaultRoomConfig(), { width: 3600, depth: 3e3, height: 2600 });
var uFill = autoFillMultiWallKitchen({ room: uRoom, settings: S, layout: "u-kitchen", includeWallCabinets: false });
import_strict.default.equal(uFill.cornerCount, 2, "U-kitchen should place 2 explicit corner base units");
for (const c of uFill.cabinets.filter((x) => x.name.startsWith("U-North"))) {
  import_strict.default.ok((c.plan?.x ?? 0) >= 899 && (c.plan?.x ?? 0) + c.width <= 2701, `${c.name} must sit cleanly between U corners`);
}
var remRes = suggestSavedRemnantsForParts(
  [pA, pB, pC],
  [
    { id: "rem-1", material: "plywood", matId: S.defaultPlyId ?? null, thickness: 16.5, w: 1200, h: 900, qty: 1, label: "Ply Remnant A" },
    { id: "rem-2", material: "mdf", matId: null, thickness: 18, w: 1200, h: 900, qty: 1, label: "MDF Wrong Mat" }
  ],
  S
);
import_strict.default.equal(remRes.suggestions.length, 1, "Only matching material & thickness remnant should be suggested");
import_strict.default.equal(remRes.suggestions[0].remnantId, "rem-1");
import_strict.default.ok(remRes.totalMatchedParts >= 2, "Remnant should match multiple 600\xD7400 parts");
import_strict.default.ok(remRes.totalAreaSavedSqM > 0);
var jobHtmlEn = operatorJobSheetHtml({
  projectName: "Kitchen <A&B>",
  clientName: "Sam",
  lang: "en",
  parts: [pA, pB],
  groups: fakeGroups,
  settings: S,
  stageMap: { [kA]: "cut" },
  auditSummary: { blockerCount: 0, warningCount: 1 }
});
import_strict.default.ok(jobHtmlEn.includes('dir="ltr"'));
import_strict.default.ok(jobHtmlEn.includes("Kitchen &lt;A&amp;B&gt;"), "Must escape HTML in project name");
import_strict.default.ok(jobHtmlEn.includes("<svg"), "Must include inline SVG QR code");
import_strict.default.ok(jobHtmlEn.includes("Cut by:") && jobHtmlEn.includes("QC by:"));
var jobHtmlAr = operatorJobSheetHtml({
  projectName: "\u0645\u0637\u0628\u062E",
  lang: "ar",
  parts: [pA],
  groups: fakeGroups,
  settings: S
});
import_strict.default.ok(jobHtmlAr.includes('dir="rtl"'));
import_strict.default.ok(jobHtmlAr.includes("\u0628\u0637\u0627\u0642\u0629 \u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0645\u0635\u0646\u0639"));
var packManifest = previewWorkshopPackManifest({
  cabinets: [defaultCab],
  settings: S,
  includeCnc: false
});
import_strict.default.ok(
  packManifest.entries.some((e) => e.name === "09-operator-job-sheet.html"),
  "Workshop Pack manifest must include 09-operator-job-sheet.html"
);
console.log("PASS workshopRoadmap: 3D color sync, 3D CNC safety warnings, live safeZ, unified audit, 4-wall inward rotation, shop sheet tracking, CNC hours, quote revisions, L/U corner auto-fill, remnants, operator job sheet");
