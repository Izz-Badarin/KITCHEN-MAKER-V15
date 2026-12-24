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

// tests/polyboard.regression.test.ts
var import_strict = __toESM(require("node:assert/strict"), 1);
var import_node_fs = require("node:fs");
var import_node_path = require("node:path");

// src/lib/atcTools.ts
var ATC_TDB_TOOL_LIBRARY_ID = "atc-tools-tdb-v2";
var CUSTOM_CNC_TOOL_LIBRARY_ID = "custom-cnc-v1";
var ATC_OPERATION_TOOLING_RULES_ID = "atc-t5-clear-t4-cut-configurable-clamp-v5";
var ATC_T5_LINEAR_CLEAR_TOOL_NUMBER = 5;
var ATC_T5_LINEAR_CLEAR_DEPTH = 8;
var ATC_T4_CUT_TOOL_NUMBER = 4;
var ATC_T5_TOOL_NUMBER = 5;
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
function extractMethodFromCabinet(cab, S, customName, customId) {
  const base = cab ? resolveCabinetMethod(cab, S) : S.manufacturingMethods?.[0] ?? defaultManufacturingMethods()[0];
  const plyLib = S.plyMaterials ?? [];
  const ply = (cab?.matId ? plyLib.find((p) => p.id === cab.matId) : null) ?? plyLib.find((p) => p.id === S.defaultPlyId) ?? plyLib[0];
  const label = customName?.trim() || (cab ? `${cab.name} Method` : `Workshop ${S.bodyThk}mm Method`);
  const id = customId?.trim() || `method-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    name: label,
    description: `Captured from ${cab ? cab.name : "settings"} \xB7 ${S.bodyThk}mm body \xB7 ${S.dividerDeduct}mm div deduct \xB7 ${S.shelfHoleCenter}/${S.shelfHoleSpacing}\xD7${S.shelfHolesPerSide} boring`,
    builtin: false,
    structure: {
      topPriority: base.structure.topPriority,
      bottomPriority: base.structure.bottomPriority,
      backMode: base.structure.backMode,
      carcassDepthMode: base.structure.carcassDepthMode ?? "deduct-front-and-back",
      backGrooveDepthMm: base.structure.backGrooveDepthMm,
      backRearClearanceMm: base.structure.backRearClearanceMm,
      plinthMode: base.structure.plinthMode,
      dividerOppositeSideL: base.structure.dividerOppositeSideL ?? true,
      dividerCenterY: base.structure.dividerCenterY ?? true,
      shortDividerThresholdMm: base.structure.shortDividerThresholdMm ?? 330
    },
    edgeRules: base.edgeRules,
    edgeThicknessMm: base.edgeThicknessMm,
    defaultDrawerProfileId: base.defaultDrawerProfileId ?? S.defaultDrawerProfileId ?? UNIVERSAL_DRAWER_PROFILE_ID,
    fittings: JSON.parse(JSON.stringify(base.fittings)),
    workshopSettings: {
      bodyThk: S.bodyThk,
      mdfThk: S.mdfThk,
      backThk: S.backThk,
      dividerDeduct: S.dividerDeduct,
      shelfGapMin: S.shelfGapMin,
      shelfGapMax: S.shelfGapMax,
      shelfGapTarget: S.shelfGapTarget,
      shelfHoleCenter: S.shelfHoleCenter,
      shelfHoleSpacing: S.shelfHoleSpacing,
      shelfHolesPerSide: S.shelfHolesPerSide,
      shelfFrontSetback: S.shelfFrontSetback,
      shelfIncrease: S.shelfIncrease,
      slotWidth: S.slotWidth,
      slotFromFront: S.slotFromFront,
      kickInNesting: S.kickInNesting,
      clampHoles: S.clampHoles,
      bandMarkers: S.bandMarkers,
      mdfSheet: S.mdfSheet,
      plyName: ply?.name,
      plyColor: ply?.color,
      plySolid: ply?.solid
    }
  };
}
function extractMethodFromProjectJson(rawText, customName, cabinetIndex = 0) {
  try {
    const clean = rawText.replace(/^\uFEFF/, "").trim();
    const parsed = JSON.parse(clean);
    const isSingleCab = !parsed.cabinets && typeof parsed.width === "number" && Array.isArray(parsed.rows);
    const cabs = isSingleCab ? [parsed] : Array.isArray(parsed.cabinets) ? parsed.cabinets : [];
    const chosenCab = cabs[Math.max(0, Math.min(cabinetIndex, Math.max(0, cabs.length - 1)))] ?? cabs[0] ?? null;
    const rs = parsed.settings ?? {};
    const plyArr = Array.isArray(rs.plyMaterials) ? rs.plyMaterials : [];
    const ply = (chosenCab?.matId ? plyArr.find((p) => p.id === chosenCab.matId) : null) ?? plyArr.find((p) => p.id === rs.defaultPlyId) ?? plyArr[0];
    const bodyThk = Number.isFinite(rs.bodyThk) ? rs.bodyThk : 16.5;
    const mdfThk = Number.isFinite(rs.mdfThk) ? rs.mdfThk : 19;
    const backThk = Number.isFinite(rs.backThk) ? rs.backThk : 5;
    const dividerDeduct = Number.isFinite(rs.dividerDeduct) ? rs.dividerDeduct : bodyThk * 2;
    const shelfHoleCenter = Number.isFinite(rs.shelfHoleCenter) ? rs.shelfHoleCenter : 39;
    const shelfHoleSpacing = Number.isFinite(rs.shelfHoleSpacing) ? rs.shelfHoleSpacing : 32;
    const shelfHolesPerSide = Number.isFinite(rs.shelfHolesPerSide) ? rs.shelfHolesPerSide : 3;
    const existingMethods = migrateManufacturingMethods(rs.manufacturingMethods);
    const baseMethod = (chosenCab?.methodId ? existingMethods.find((m) => m.id === chosenCab.methodId) : null) ?? existingMethods.find((m) => m.id === rs.activeMethodId) ?? existingMethods[0];
    const autoName = customName?.trim() || (ply?.name ? `${ply.name} ${bodyThk}mm (JSON)` : chosenCab ? `${chosenCab.name} Method` : `Imported ${bodyThk}mm Method`);
    const method = {
      ...JSON.parse(JSON.stringify(baseMethod)),
      id: `method-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: autoName,
      description: `Extracted from JSON${chosenCab ? ` (${chosenCab.name})` : ""} \xB7 ${bodyThk}mm body \xB7 ${dividerDeduct}mm div deduct \xB7 ${shelfHoleCenter}/${shelfHoleSpacing}\xD7${shelfHolesPerSide}`,
      builtin: false,
      structure: {
        ...baseMethod.structure,
        ...chosenCab?.structureOverride ?? {},
        dividerOppositeSideL: true,
        dividerCenterY: true,
        shortDividerThresholdMm: 330
      },
      workshopSettings: {
        bodyThk,
        mdfThk,
        backThk,
        dividerDeduct,
        shelfGapMin: Number.isFinite(rs.shelfGapMin) ? rs.shelfGapMin : 300,
        shelfGapMax: Number.isFinite(rs.shelfGapMax) ? rs.shelfGapMax : 350,
        shelfGapTarget: Number.isFinite(rs.shelfGapTarget) ? rs.shelfGapTarget : 325,
        shelfHoleCenter,
        shelfHoleSpacing,
        shelfHolesPerSide,
        shelfFrontSetback: Number.isFinite(rs.shelfFrontSetback) ? rs.shelfFrontSetback : 5,
        shelfIncrease: Number.isFinite(rs.shelfIncrease) ? rs.shelfIncrease : 0.5,
        slotWidth: Number.isFinite(rs.slotWidth) ? rs.slotWidth : 18,
        slotFromFront: Number.isFinite(rs.slotFromFront) ? rs.slotFromFront : 80,
        kickInNesting: rs.kickInNesting ?? true,
        clampHoles: rs.clampHoles ?? false,
        bandMarkers: rs.bandMarkers ?? false,
        mdfSheet: rs.mdfSheet === "3050x1220" ? "1220x3050" : rs.mdfSheet === "2440x1220" ? "1220x2440" : rs.mdfSheet ?? "1220x3050",
        plyName: ply?.name ?? "Polyboard WHITE",
        plyColor: ply?.color ?? "#ffffff",
        plySolid: ply?.solid ?? true
      }
    };
    return {
      method,
      cabinetNames: cabs.map((c, idx) => `#${idx + 1} ${c.name} (${c.width}\xD7${c.height})`),
      summary: `${bodyThk}mm body \xB7 ${mdfThk}mm MDF \xB7 ${backThk}mm back \xB7 divDeduct ${dividerDeduct}mm \xB7 boring ${shelfHoleCenter}/${shelfHoleSpacing}\xD7${shelfHolesPerSide}${ply?.name ? ` \xB7 ${ply.name}` : ""}`
    };
  } catch (err) {
    return {
      method: null,
      cabinetNames: [],
      summary: "",
      error: err instanceof Error ? err.message : "Could not parse JSON file"
    };
  }
}
function applyMethodWorkshopSettings(S, method) {
  const nextDefaultDrawerProfileId = method.defaultDrawerProfileId && (!S.drawerProfiles?.length || S.drawerProfiles.some((p) => p.id === method.defaultDrawerProfileId)) ? method.defaultDrawerProfileId : S.defaultDrawerProfileId;
  const ws = method.workshopSettings;
  if (!ws) {
    return nextDefaultDrawerProfileId !== S.defaultDrawerProfileId ? { ...S, defaultDrawerProfileId: nextDefaultDrawerProfileId } : S;
  }
  let nextPlyMaterials = [...S.plyMaterials ?? []];
  let nextDefaultPlyId = S.defaultPlyId;
  if (ws.plyName) {
    const existing = nextPlyMaterials.find((p) => p.name.toLowerCase() === ws.plyName.toLowerCase());
    if (existing) {
      nextDefaultPlyId = existing.id;
    } else {
      const created = {
        id: `ply-ws-${Date.now().toString(36)}`,
        name: ws.plyName,
        color: ws.plyColor || "#ffffff",
        opacity: 1,
        solid: ws.plySolid ?? true,
        grainRot: 0
      };
      nextPlyMaterials = [created, ...nextPlyMaterials];
      nextDefaultPlyId = created.id;
    }
  }
  return {
    ...S,
    bodyThk: ws.bodyThk ?? S.bodyThk,
    mdfThk: ws.mdfThk ?? S.mdfThk,
    backThk: ws.backThk ?? S.backThk,
    dividerDeduct: ws.dividerDeduct ?? S.dividerDeduct,
    holeDiameter: ws.holeDiameter ?? S.holeDiameter,
    slideHoleDiameter: ws.slideHoleDiameter ?? S.slideHoleDiameter,
    railHoleDiameter: ws.railHoleDiameter ?? S.railHoleDiameter ?? 4,
    railHoleTopOffset1: ws.railHoleTopOffset1 ?? S.railHoleTopOffset1 ?? 70,
    railHoleTopOffset2: ws.railHoleTopOffset2 ?? S.railHoleTopOffset2 ?? 102,
    railHoleDepth: ws.railHoleDepth ?? S.railHoleDepth ?? 1,
    kickHeight: ws.kickHeight ?? S.kickHeight,
    shelfGapMin: ws.shelfGapMin ?? S.shelfGapMin,
    shelfGapMax: ws.shelfGapMax ?? S.shelfGapMax,
    shelfGapTarget: ws.shelfGapTarget ?? S.shelfGapTarget,
    shelfHoleCenter: ws.shelfHoleCenter ?? S.shelfHoleCenter,
    shelfHoleSpacing: ws.shelfHoleSpacing ?? S.shelfHoleSpacing,
    shelfHolesPerSide: ws.shelfHolesPerSide ?? S.shelfHolesPerSide,
    shelfFrontSetback: ws.shelfFrontSetback ?? S.shelfFrontSetback,
    shelfIncrease: ws.shelfIncrease ?? S.shelfIncrease,
    slotWidth: ws.slotWidth ?? S.slotWidth,
    slotFromFront: ws.slotFromFront ?? S.slotFromFront,
    kickInNesting: ws.kickInNesting ?? S.kickInNesting,
    clampHoles: ws.clampHoles ?? S.clampHoles,
    bandMarkers: ws.bandMarkers ?? S.bandMarkers,
    mdfSheet: (ws.mdfSheet === "3050x1220" ? "1220x3050" : ws.mdfSheet === "2440x1220" ? "1220x2440" : ws.mdfSheet) ?? S.mdfSheet,
    plyMaterials: nextPlyMaterials,
    defaultPlyId: nextDefaultPlyId,
    defaultDrawerProfileId: nextDefaultDrawerProfileId
  };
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
function fittingHardwareBom(cabs, S) {
  let minifixCount = 0;
  let dowelCount = 0;
  let confirmatCount = 0;
  let cabineoCount = 0;
  let plinthLegs = 0;
  for (const cab of cabs) {
    const qty = Math.max(1, cab.qty || 1);
    const method = resolveCabinetMethod(cab, S);
    const frontThkVal = (() => {
      for (const r3 of cab.rows) for (const col of r3.columns) if (col.door) {
        if (col.door.material === "glass") return S.glassThk;
        return col.door.material === "mdf" ? col.door.mdfThk || S.mdfThk : S.bodyThk;
      }
      return S.mdfThk;
    })();
    const backThkVal = cab.hasBack !== false && cab.backMaterial === "plywood" ? S.bodyThk : S.backThk;
    const joint = solveCarcassJoints(cab, S, method, cab.height, frontThkVal, backThkVal);
    const D = joint.depthMm;
    const boxCount = Array.isArray(cab.stack) && cab.stack.length >= 2 && cab.stack.every((h) => h > 0) ? cab.stack.length : 1;
    const addRule = (rule, joints) => {
      if (rule.type === "none" || joints <= 0) return;
      const n = fittingPositions(D, rule).length * joints * qty;
      if (rule.type === "minifix") {
        minifixCount += n;
        dowelCount += n;
      } else if (rule.type === "dowel") dowelCount += n;
      else if (rule.type === "confirmat") confirmatCount += n;
      else if (rule.type === "cabineo") cabineoCount += n;
    };
    addRule(method.fittings.topSide, 2 * boxCount);
    addRule(method.fittings.bottomSide, 2 * boxCount);
    const rowDividers = Math.max(0, cab.rows.length - 1);
    addRule(method.fittings.fixedShelfJoin, rowDividers * 2);
    let colDividers = 0;
    for (const r3 of cab.rows) colDividers += Math.max(0, (r3.columns?.length ?? 1) - 1);
    addRule(method.fittings.divisionJoin, colDividers * 2);
    if (method.structure.plinthMode === "legs" && cab.hasToeKick) {
      plinthLegs += (cab.width >= 850 ? 6 : 4) * qty;
    }
  }
  const rows = [];
  if (minifixCount > 0) rows.push({ item: "Minifix Cam-Lock + Bolt", spec: "\xD815mm cam housing + M6 bolt", unit: "pcs", qty: minifixCount });
  if (dowelCount > 0) rows.push({ item: "Wood Dowel", spec: "\xD88 \xD7 35mm fluted beech", unit: "pcs", qty: dowelCount });
  if (confirmatCount > 0) rows.push({ item: "Confirmat Screw", spec: "7 \xD7 50mm carcass screw", unit: "pcs", qty: confirmatCount });
  if (cabineoCount > 0) rows.push({ item: "Lamello Cabineo 12", spec: "One-piece CNC housing + M6 screw", unit: "pcs", qty: cabineoCount });
  if (plinthLegs > 0) rows.push({ item: "Adjustable Plinth Leg", spec: "100mm heavy-duty levelling foot", unit: "pcs", qty: plinthLegs });
  return rows;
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
var BASE_TYPES = /* @__PURE__ */ new Set(["base", "doorBase", "sinkBase", "cooktopBase", "cornerBase", "baseDoorFixed", "L", "C", "custom"]);
function computeAutoCountertopRuns(cabs, room) {
  if (!room.countertop.enabled || !room.countertop.autoFromBase) return [];
  const placedBase = [];
  let cursorX = 0;
  for (const cab of cabs) {
    const rotDeg = cab.plan?.rotDeg ?? 0;
    const swapped = Math.round(rotDeg / 90) % 2 !== 0;
    const spanW = swapped ? cab.depth : cab.width;
    const spanD = swapped ? cab.width : cab.depth;
    const px = cab.plan?.x ?? cab.layout?.x ?? cursorX;
    const pz = cab.plan?.z ?? 0;
    cursorX = Math.max(cursorX + spanW, px + spanW);
    if (!BASE_TYPES.has(cab.type) || cab.height > 1050) continue;
    placedBase.push({ x: px, z: pz, w: spanW, h: cab.height, d: spanD, cab });
  }
  if (!placedBase.length) return [];
  const sorted = [...placedBase].sort((a, b) => a.x - b.x);
  const runs = [];
  for (const item of sorted) {
    const match = runs.find((run) => {
      const last = run[run.length - 1];
      return Math.abs(last.z - item.z) <= 80 && item.x <= last.x + last.w + 160;
    });
    if (match) match.push(item);
    else runs.push([item]);
  }
  return runs.map((run, idx) => {
    const minX = Math.min(...run.map((r3) => r3.x)) - room.countertop.sideOverhang;
    const maxX = Math.max(...run.map((r3) => r3.x + r3.w)) + room.countertop.sideOverhang;
    const minZ = Math.min(...run.map((r3) => r3.z));
    const maxD = Math.max(...run.map((r3) => r3.d)) + room.countertop.frontOverhang;
    const topY = Math.max(...run.map((r3) => r3.h));
    const cutouts = [...room.countertop.cutouts ?? []];
    for (const item of run) {
      if (item.cab.type === "sinkBase") {
        const cw = Math.min(item.w - 80, 760);
        const cd = Math.min(item.d - 110, 440);
        if (cw > 200 && cd > 200) {
          cutouts.push({
            id: `auto-sink-${item.cab.id}`,
            label: `Sink cutout (${item.cab.name})`,
            shape: "rect",
            x: item.x - minX + (item.w - cw) / 2,
            z: Math.max(50, (item.d - cd) / 2),
            width: cw,
            depth: cd,
            cabinetId: item.cab.id
          });
        }
      } else if (item.cab.type === "cooktopBase") {
        const cw = Math.min(item.w - 80, 560);
        const cd = Math.min(item.d - 90, 480);
        if (cw > 200 && cd > 200) {
          cutouts.push({
            id: `auto-hob-${item.cab.id}`,
            label: `Cooktop cutout (${item.cab.name})`,
            shape: "rect",
            x: item.x - minX + (item.w - cw) / 2,
            z: Math.max(45, (item.d - cd) / 2),
            width: cw,
            depth: cd,
            cabinetId: item.cab.id
          });
        }
      }
    }
    return {
      id: `slab-${idx + 1}`,
      x: Math.round(minX * 10) / 10,
      y: topY,
      z: minZ,
      width: Math.round((maxX - minX) * 10) / 10,
      depth: Math.round(maxD * 10) / 10,
      thickness: room.countertop.thickness,
      backsplashH: room.countertop.backsplashH,
      cutouts
    };
  });
}
function generateRoomParts(project, cabs, S) {
  const room = project?.room;
  if (!room) return [];
  const parts = [];
  for (const f of room.fillers ?? []) {
    const mat = f.mat ?? "mdf";
    const thk = mat === "mdf" ? S.mdfThk : S.bodyThk;
    const isOak = mat === "mdf" ? (f.finish ?? S.mdfFinish) === "oak" : false;
    parts.push({
      cabId: `room:filler:${f.id}`,
      cabName: "Room Elements",
      name: f.label || "Wall Filler Strip",
      w: Math.max(10, Math.round(f.height * 10) / 10),
      h: Math.max(10, Math.round(f.width * 10) / 10),
      qty: 1,
      material: mat,
      thickness: thk,
      matId: mat === "plywood" ? f.matId ?? S.defaultPlyId : void 0,
      band: mat === "plywood" || isOak ? { top: true, bottom: true, left: true, right: true } : {},
      holes: [],
      grooves: [],
      shape: "rect",
      outline: [],
      grain: mat === "plywood" || isOak,
      note: `Room filler strip \xB7 ${Math.round(f.width)}\xD7${Math.round(f.height)}\xD7${thk}mm`
    });
  }
  const slabs = computeAutoCountertopRuns(cabs, room);
  if (room.continuousPlinth) {
    const kickedHeights = cabs.filter((c) => c.hasToeKick && BASE_TYPES.has(c.type)).map((c) => typeof c.kickHeight === "number" && Number.isFinite(c.kickHeight) && c.kickHeight >= 0 ? c.kickHeight : S.kickHeight).filter((h) => h > 0);
    const plinthH = kickedHeights.length > 0 ? Math.max(...kickedHeights) : 0;
    if (plinthH > 0) {
      for (const slab of slabs) {
        parts.push({
          cabId: `room:plinth:${slab.id}`,
          cabName: "Room Elements",
          name: `Continuous Plinth Fascia (${slab.id})`,
          w: Math.max(40, Math.round((slab.width - room.countertop.sideOverhang * 2) * 10) / 10),
          h: plinthH,
          qty: 1,
          material: "plywood",
          thickness: S.bodyThk,
          matId: S.defaultPlyId,
          band: { top: true },
          holes: [],
          grooves: [],
          shape: "rect",
          outline: [],
          grain: true,
          note: `Continuous room toe-kick strip \xB7 ${plinthH}mm`
        });
      }
    }
  }
  return parts;
}
function countertopBomRows(cabs, room) {
  if (!room?.countertop?.enabled) return [];
  const slabs = computeAutoCountertopRuns(cabs, room);
  if (!slabs.length) return [];
  const edgeLabel = room.countertop.edgeProfile === "beveled" ? "Beveled edge" : room.countertop.edgeProfile === "bullnose" ? "Bullnose edge" : room.countertop.edgeProfile === "waterfall" ? "Waterfall miter" : "Eased edge";
  const rows = [];
  slabs.forEach((slab, idx) => {
    const areaM2 = Math.round(slab.width * slab.depth / 1e6 * 100) / 100;
    const cutList = slab.cutouts.map((c) => c.label).join(", ");
    rows.push({
      category: "Countertops",
      item: `${room.countertop.materialName} \u2014 Slab #${idx + 1} (${Math.round(slab.width)}\xD7${Math.round(slab.depth)}\xD7${slab.thickness}mm)`,
      qty: areaM2,
      unit: "m\xB2",
      note: `${edgeLabel} \xB7 ${cutList ? `Cutouts: ${cutList} \xB7 ` : ""}Stone/countertop fabrication (excluded from CNC wood cut list)`
    });
    if (slab.backsplashH > 0) {
      const lenM = Math.round(slab.width / 1e3 * 100) / 100;
      rows.push({
        category: "Countertops",
        item: `${room.countertop.materialName} Backsplash #${idx + 1} (${Math.round(slab.width)}\xD7${slab.backsplashH}mm)`,
        qty: lenM,
        unit: "m",
        note: `${slab.backsplashH}mm upstand \xB7 Stone/countertop fabrication`
      });
    }
  });
  return rows;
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
var partMatName = (S, p) => {
  if (p.material === "plywood") return plyMaterialById(S, p.matId ?? null).name;
  if (p.material === "back") {
    const ply = plyMaterialById(S, p.matId ?? null);
    return ply.id === S.defaultPlyId ? "Back (veneer)" : `Back (veneer) \xB7 ${ply.name}`;
  }
  if (p.material === "mdf") return "MDF";
  if (p.material === "glass") return "Glass (ref)";
  return p.material;
};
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
  base.edgeBandDeductionEnabled = base.edgeBandDeductionEnabled === true;
  base.edgeBandThicknessMm = typeof base.edgeBandThicknessMm === "number" && Number.isFinite(base.edgeBandThicknessMm) && base.edgeBandThicknessMm >= 0 && base.edgeBandThicknessMm <= 5 ? Math.round(base.edgeBandThicknessMm * 100) / 100 : 1;
  for (const profile of base.machineProfiles) {
    profile.kerfOffsetMm = typeof profile.kerfOffsetMm === "number" && Number.isFinite(profile.kerfOffsetMm) ? Math.max(-0.5, Math.min(0.5, Math.round(profile.kerfOffsetMm * 100) / 100)) : 0;
    profile.holeDiameterOffsetMm = typeof profile.holeDiameterOffsetMm === "number" && Number.isFinite(profile.holeDiameterOffsetMm) ? Math.max(-0.5, Math.min(0.5, Math.round(profile.holeDiameterOffsetMm * 100) / 100)) : 0;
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
function applyWaste(net, unit, pct) {
  const gross = Math.max(0, net) * (1 + Math.max(0, pct) / 100);
  const u = (unit || "").toLowerCase();
  if (u.startsWith("sheet") || u === "pcs" || u === "pairs" || u === "pair") {
    const n = Math.ceil(gross - 1e-9);
    return net > 0 ? Math.max(1, n) : 0;
  }
  if (u === "m" || u === "meter" || u === "meters") return Math.ceil(gross * 10 - 1e-9) / 10;
  return Math.ceil(gross * 100 - 1e-9) / 100;
}
function bomWasteItem(item) {
  const s = (item || "").toLowerCase();
  return s.includes("edge banding") || s.includes("shelf pin") || s.includes("hinge");
}
function bomOrderQty(net, unit, item, pct) {
  return bomWasteItem(item) ? applyWaste(net, unit, pct) : net;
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
function slideDepthForCabinet(carcassDepthMm, isKitchen = false) {
  if (isKitchen) {
    if (carcassDepthMm > 500) return 50;
    if (carcassDepthMm >= 460) return 45;
  }
  return findNearestDrawerDepth(Math.max(0, carcassDepthMm - 15));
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
var stripDraw = (d) => ({
  frontHeight: d.frontHeight,
  hidden: d.hidden,
  ...d.hiddenDeductMode ? { hiddenDeductMode: d.hiddenDeductMode } : {},
  slideDepthCm: d.slideDepthCm,
  ...d.profileId ? { profileId: d.profileId } : {},
  ...d.isLastDrawer !== void 0 ? { isLastDrawer: d.isLastDrawer } : {},
  frontMdf: !!d.frontMdf,
  // manual Y override + per-drawer slide-hole X override survive duplication /
  // library saves (undefined / empty collapse away in JSON)
  ...d.yOffset != null ? { yOffset: d.yOffset } : {},
  ...d.holePatternX?.length ? { holePatternX: [...d.holePatternX] } : {}
});
var stripCol = (col) => ({
  width: col.width,
  shelves: col.shelves,
  fixed: !!col.fixed,
  door: col.door ? {
    ...col.door,
    hingeCount: col.door.hingeCount ?? null,
    finish: col.door.finish ?? null
  } : null,
  drawers: col.drawers.map(stripDraw),
  splitter: !!col.splitter,
  splitterShelves: col.splitterShelves,
  drawerAlign: col.drawerAlign ?? "bottom",
  drawerOffsetY: col.drawerOffsetY,
  shelfMode: col.shelfMode ?? "auto",
  shelfPositions: col.shelfPositions ?? null,
  rail: col.rail ?? "off",
  railHeight: col.railHeight ?? null,
  railShelf: !!col.railShelf,
  railShelfCount: col.railShelfCount ?? null,
  mdfBack: !!col.mdfBack,
  mdfBackThk: col.mdfBackThk ?? null,
  // nested geometry must be captured too, or structurally different cabinets
  // would wrongly be considered "the same config" and folded together
  rows: (col.rows ?? []).map(stripRow),
  sub: (col.sub ?? []).map(stripCol)
});
var stripRow = (r3) => ({ h: r3.h, columns: r3.columns.map(stripCol) });
var stripIds = (c) => ({
  type: c.type,
  width: c.width,
  height: c.height,
  depth: c.depth,
  isKitchen: c.isKitchen,
  hasToeKick: c.hasToeKick,
  kickHeight: c.hasToeKick && TYPE_META[c.type].kick && typeof c.kickHeight === "number" && Number.isFinite(c.kickHeight) && c.kickHeight > 0 ? Math.round(c.kickHeight * 10) / 10 : null,
  hasFronts: c.hasFronts,
  hasBack: c.hasBack,
  backMaterial: c.backMaterial ?? "veneer",
  matId: c.matId ?? null,
  lCutW: c.lCutW,
  lCutH: c.lCutH,
  cCutW: c.cCutW,
  cCutTopH: c.cCutTopH,
  cCutMidH: c.cCutMidH,
  cCutOffsetFromBottom: c.cCutOffsetFromBottom,
  stack: c.stack ?? null,
  fullDoor: c.fullDoor ?? null,
  fullDoorHinges: c.fullDoorHinges ?? null,
  slot: c.slot ?? "none",
  slotFromFront: c.slotFromFront ?? null,
  slotWidth: c.slotWidth ?? null,
  splitBack: c.splitBack ?? true,
  methodId: c.methodId ?? null,
  structureOverride: c.structureOverride ?? null,
  boxType: c.boxType ?? null,
  topPanelMode: c.topPanelMode ?? null,
  topRailDepth: c.topRailDepth ?? null,
  bottomPanelMode: c.bottomPanelMode ?? null,
  bottomRailDepth: c.bottomRailDepth ?? null,
  panelOverrides: c.panelOverrides ?? null,
  cutouts: (c.cutouts ?? []).map(({ id: _id, ...cutout }) => cutout),
  covers: (c.covers ?? []).map((cv) => ({
    side: cv.side,
    w: cv.w,
    h: cv.h,
    thk: cv.thk,
    mat: cv.mat,
    finish: cv.finish ?? null,
    matId: cv.matId ?? null
  })),
  rows: c.rows.map(stripRow)
});
var sameConfig = (a, b) => JSON.stringify(stripIds(a)) === JSON.stringify(stripIds(b));
function nextCopyName(name, taken = []) {
  const m = name.match(/^(.*?)(\d+)(\D*)$/);
  const build = (n2) => {
    if (!m) return `${name}-${n2}`;
    const pad = m[2].length;
    return `${m[1]}${String(n2).padStart(pad, "0")}${m[3]}`;
  };
  let n = m ? parseInt(m[2], 10) + 1 : 2;
  const used = new Set(taken);
  let out = build(n);
  while (used.has(out)) out = build(++n);
  return out;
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
  const r3 = Math.max(80, Math.round(Math.min(retDepth * 0.62, Math.min(w, d) * 0.38)));
  const startAng = hand === "left" ? Math.PI * 0.5 : 0;
  const endAng = hand === "left" ? 0 : Math.PI * 0.5;
  const sx = cx + Math.cos(startAng) * r3;
  const sy = cy + Math.sin(startAng) * r3;
  const ex = cx + Math.cos(endAng) * r3;
  const ey = cy + Math.sin(endAng) * r3;
  const path = `M ${r1(cx)} ${r1(cy)} L ${r1(sx)} ${r1(sy)} A ${r1(r3)} ${r1(r3)} 0 1 1 ${r1(ex)} ${r1(ey)} Z`;
  return { cx, cy, r: r3, d: path };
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
function appliedBackThickness(c, S) {
  if (!effectiveHasBack(c)) return 0;
  return resolveCabinetMethod(c, S).structure.backMode === "applied" ? backThkOf(c, S) : 0;
}
var carcassDepth = (c, _S) => Math.max(40, c.depth);
function effectiveCarcassDepth(c, _S) {
  return Math.max(40, c.depth);
}
var LINEAR_SLOT_OVERHANG_MM = 3;
var resolvePositiveSetting = (v, fallback) => typeof v === "number" && Number.isFinite(v) && v > 0 ? v : fallback;
var resolveNonNegSetting = (v, fallback) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback;
function appliedFrontThickness(c, S) {
  if (c.hasFronts === false) return 0;
  if (c.fullDoor && c.fullDoor !== "off") {
    return c.fullDoor.startsWith("glass") ? S.glassThk : S.mdfThk;
  }
  let maxThk = 0;
  for (const r3 of c.rows) {
    for (const col of r3.columns) {
      if (col.door && col.door.style !== "inset") {
        const d = col.door;
        const thk = d.material === "glass" ? S.glassThk : d.material === "mdf" ? d.mdfThk || S.mdfThk : S.bodyThk;
        if (thk > maxThk) maxThk = thk;
      }
      if (col.drawers.some((dr) => dr.frontMdf && !dr.hidden)) {
        if (S.mdfThk > maxThk) maxThk = S.mdfThk;
      }
    }
  }
  return maxThk;
}
function totalCabinetDepth(c, S) {
  return Math.max(40, c.depth) + appliedBackThickness(c, S) + appliedFrontThickness(c, S);
}
function frontThk(c, S) {
  for (const r3 of c.rows) for (const col of r3.columns) if (col.door) {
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
  const r3 = covers.find((c) => c.side === "R");
  return r3 ? coverThk(r3, S) : 0;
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
function kitchenHoleHeights(drawers, S, cab, overrides) {
  const n = drawers.length;
  let cum = 0;
  return drawers.map((d, i) => {
    const drawerSettings = d.slideDepthCm ? drawerSettingsFor(d, S, true, cab) : S;
    const start = typeof overrides?.kitchenHoleYStart === "number" && Number.isFinite(overrides.kitchenHoleYStart) ? overrides.kitchenHoleYStart : drawerSettings.kitchenHoleYStart ?? KITCHEN_FIRST_HOLE_Y;
    const last = typeof overrides?.kitchenHoleLastOffset === "number" && Number.isFinite(overrides.kitchenHoleLastOffset) ? overrides.kitchenHoleLastOffset : drawerSettings.kitchenHoleLastOffset ?? KITCHEN_LAST_DRAWER_OFFSET;
    const isLast = d.isLastDrawer !== void 0 ? d.isLastDrawer === true : i === n - 1;
    const y = isLast ? cum + last : i === 0 ? start : start + cum;
    cum += d.frontHeight;
    return y;
  });
}
function autoDrawerHoleY(drawers, isKitchen, i, S, cab, overrides) {
  const ys = isKitchen ? kitchenHoleHeights(drawers, S, cab, overrides) : drawerHoleHeights(drawers, S, cab);
  return ys[Math.min(i, Math.max(0, ys.length - 1))];
}
function effectiveDrawerHoleY(dr, drawers, isKitchen, i, S, cab, overrides) {
  return typeof dr.yOffset === "number" && Number.isFinite(dr.yOffset) ? dr.yOffset : autoDrawerHoleY(drawers, isKitchen, i, S, cab, overrides);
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
  cab.rows.forEach((r3) => {
    r3.columns.forEach((c, ci) => {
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
    const rows = cab.rows.map((r3, i) => ({ r: r3, i })).filter(({ r: r3 }) => (r3.box ?? 0) === bi);
    const boxBackPlan = resolveCabinetBackPlan(cab, S, {
      boxIndex: bi,
      boxRows: rows.map(({ r: r3 }) => r3),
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
    rows.forEach(({ r: r3, i }, idx) => {
      const lays = columnLayout(cab, r3, S);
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
          h: Math.max(20, r3.h - S.dividerDeduct),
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
        buildColumn(cab, S, mk, lay, faceW, r3.h, y0, tag, {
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
          dividerRowH: r3.h,
          dividerRowY: y0,
          parentTopY: rows.reduce((sum, item) => sum + item.r.h, 0)
        });
      });
      y0 += r3.h;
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
    const total = nested.reduce((a, r3) => a + r3.h, 0) || 1;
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
  const hBox = narrowEmpty ? {
    enabled: false,
    mode: "off",
    count: 0,
    boxW: 0,
    boxH: 0,
    boxD: 0,
    sideInset: 50,
    isKitchen: false,
    slideDepthCm: 0,
    holeOverrides: void 0,
    effectiveSettings: S,
    effectiveDrawers: []
  } : resolveHiddenDrawerBox(col, cab, S, rowH);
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
  const activeDrawers = hBox.enabled ? hBox.effectiveDrawers : hasDr ? col.drawers : [];
  if (activeDrawers.length > 0) {
    const minDrawerY = Math.max(12, ySideOff + 8);
    const maxDrawerY = ySideOff + sides.L.h - 12;
    const effectiveIsKitchen = hBox.enabled ? hBox.isKitchen : cab.isKitchen;
    const boxBaseSettings = hBox.enabled ? hBox.effectiveSettings : S;
    const boxHoleOverrides = hBox.enabled ? hBox.holeOverrides : void 0;
    const effectiveCabWForDrawers = hBox.enabled ? hBox.boxW + S.drawerBoxFrontDeduct : cab.width;
    const effectiveLayWForDrawers = hBox.enabled ? hBox.boxW : lay.w;
    activeDrawers.forEach((dr0, i) => {
      const dr = hBox.enabled ? { ...dr0, hidden: false, frontMdf: false } : dr0;
      const drawerSettings = drawerSettingsFor(dr, boxBaseSettings, effectiveIsKitchen, cab);
      const pattern = resolveSlidePatternX(dr, effectiveIsKitchen, drawerSettings, cab);
      const localHoleY = effectiveDrawerHoleY(dr, activeDrawers, effectiveIsKitchen, i, boxBaseSettings, cab, boxHoleOverrides);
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
      if (effectiveIsKitchen) genKitchenDrawer(drawerSettings, mk, dr, hBox.enabled ? hBox.boxW : faceW, tag, i, cab);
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
        const subManual = sub.shelfMode === "manual" && (sub.shelfPositions?.length ?? 0) > 0;
        const subPositions = subManual ? (sub.shelfPositions ?? []).slice(0, sub.shelves).map((y) => clamp(y, 4, Math.max(4, subH - 4))) : Array.from({ length: sub.shelves }, (_, k) => subH * (k + 1) / (sub.shelves + 1));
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
          note: subManual ? `sub-section shelf \xB7 manual Y: ${subPositions.map((y) => Math.round(y)).join(", ")}mm \xB7 banding: front` : "sub-section shelf \xB7 banding: front"
        });
        const perSub = Math.max(1, Math.round(cabS.shelfHolesPerSide));
        const minSubShelfY = ySideOff > 0 ? ySideOff + 8 : S.bodyThk + 4;
        const maxSubShelfY = topOver ? ySideOff + sides.L.h - 8 : ySideOff + sides.L.h - S.bodyThk - 4;
        const subBaseY = y0 + si * subH;
        for (let k = 0; k < sub.shelves; k++) {
          const sy = subBaseY + subPositions[k];
          for (let j = 0; j < perSub; j++) {
            const yy = clamp(sy + (j - (perSub - 1) / 2) * cabS.shelfHoleSpacing, minSubShelfY, maxSubShelfY);
            [cabS.shelfHoleCenter, D - cabS.shelfHoleCenter].forEach((x) => {
              drillLeft(x, yy, cabS.holeDiameter, "shelf");
              drillRight(x, yy, cabS.holeDiameter, "shelf");
            });
          }
        }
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
  if (mode === "off") {
    return {
      enabled: false,
      mode: "off",
      count: 0,
      boxW: 0,
      boxH: 0,
      boxD: 0,
      sideInset: 50,
      isKitchen: false,
      slideDepthCm: 0,
      holeOverrides: void 0,
      effectiveSettings: S,
      effectiveDrawers: []
    };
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
  const isKitchen = col.hiddenDrawerBoxKitchen ?? false;
  const autoSlideCm = Math.max(20, Math.round((boxD - 20) / 50) * 5);
  const overrideSlideCm = typeof col.hiddenDrawerBoxSlideDepthCm === "number" && Number.isFinite(col.hiddenDrawerBoxSlideDepthCm) && col.hiddenDrawerBoxSlideDepthCm > 0 ? Math.round(col.hiddenDrawerBoxSlideDepthCm) : void 0;
  const slideCm = overrideSlideCm ?? autoSlideCm;
  const hasYOverride = typeof col.hiddenDrawerBoxYOffset === "number" && Number.isFinite(col.hiddenDrawerBoxYOffset);
  const hasLastOverride = typeof col.hiddenDrawerBoxLastOffset === "number" && Number.isFinite(col.hiddenDrawerBoxLastOffset);
  const holeOverrides = hasYOverride || hasLastOverride ? {
    ...hasYOverride ? { kitchenHoleYStart: col.hiddenDrawerBoxYOffset } : {},
    ...hasLastOverride ? { kitchenHoleLastOffset: col.hiddenDrawerBoxLastOffset } : {}
  } : void 0;
  const effectiveSettings = holeOverrides ? {
    ...S,
    ...hasYOverride ? { kitchenHoleYStart: col.hiddenDrawerBoxYOffset } : {},
    ...hasLastOverride ? { kitchenHoleLastOffset: col.hiddenDrawerBoxLastOffset } : {}
  } : S;
  const lastFlags = col.hiddenDrawerBoxLastFlags;
  const effectiveDrawers = col.drawers.length > 0 ? col.drawers.map((d, idx) => ({
    ...d,
    hidden: false,
    frontMdf: false,
    ...overrideSlideCm ? { slideDepthCm: overrideSlideCm } : {},
    ...lastFlags && typeof lastFlags[idx] === "boolean" ? { isLastDrawer: lastFlags[idx] } : {}
  })) : Array.from({ length: count }, (_, idx) => {
    const base = Math.floor(boxH / count);
    const rem = boxH - base * count;
    const explicitLast = lastFlags && typeof lastFlags[idx] === "boolean" ? lastFlags[idx] : void 0;
    return {
      id: `hidden-box-${col.id}-${idx}`,
      frontHeight: base + (idx < rem ? 1 : 0),
      hidden: false,
      frontMdf: false,
      slideDepthCm: slideCm,
      ...explicitLast !== void 0 ? { isLastDrawer: explicitLast } : {}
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
    isKitchen,
    slideDepthCm: slideCm,
    holeOverrides,
    effectiveSettings,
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
      const rowsInBox = stackOn(cab) ? cab.rows.filter((r3) => (r3.box ?? 0) === bi) : cab.rows;
      let ry = cumY;
      rowsInBox.forEach((r3, ri) => {
        if (ri > 0) pushCenter(ry);
        ry += r3.h;
      });
      cumY += bH;
    });
  }
  const scanCols = [];
  if (isFullSpan) {
    let ry = 0;
    cab.rows.forEach((r3) => {
      r3.columns.forEach((c) => scanCols.push({ rowY: ry, rowH: r3.h, col: c }));
      ry += r3.h;
    });
  } else if (col) {
    scanCols.push({ rowY: doorStartY, rowH: doorSpanH, col });
  }
  for (const entry of scanCols) {
    const c = entry.col;
    const nested = c.rows ?? [];
    if (nested.length > 0) {
      const total = nested.reduce((a, r3) => a + r3.h, 0) || 1;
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
function glassDoorRefs(cabs, S) {
  const out = [];
  cabs.forEach((cab) => {
    const kick = kickH(cab, S);
    const stacked = stackOn(cab);
    const heights = stacked ? stackedHeights(cab) : [cab.height];
    const fullH = heights.reduce((a, h) => a + h, 0) - kick;
    const fd = cab.fullDoor;
    if (stacked && fd && fd.startsWith("glass") && fd !== "off") {
      const suffix = fd.includes("-") ? fd.split("-")[1] : "";
      const type = suffix === "double" ? "double" : suffix === "left" || suffix === "right" ? "single" : cab.width > 620 ? "double" : "single";
      const swing = suffix === "right" ? "right" : "left";
      const dims = doorDims(
        cab.width,
        fullH,
        { type, style: "overlay", swing, material: "glass", mdfThk: S.mdfThk, hingeBrand: "Universal 35mm", hasHandle: false, handlePos: "center", full: true, hingeCount: cab.fullDoorHinges },
        S
      );
      const nHinges = Math.min(6, Math.max(1, cab.fullDoorHinges ?? doorHingeCount(dims.h)));
      const cupYs = hingeCupYs(dims.h, nHinges);
      const wR = Math.max(5, Math.round(dims.w * 10) / 10);
      for (let j = 0; j < dims.count; j++) {
        const hingedLeft = dims.count === 1 ? swing === "left" : j === 0;
        out.push({
          cabId: cab.id,
          cabName: `${cab.name}_${Math.round(cab.width)}x${Math.round(cab.height)}`,
          name: `Glass full door${dims.count === 2 ? j === 0 ? " L" : " R" : ""} (reference)`,
          w: wR,
          h: Math.max(5, Math.round(dims.h * 10) / 10),
          qty: 1,
          material: "glass",
          thickness: 0,
          band: {},
          holes: cupYs.map((y) => ({ x: hingedLeft ? S.hingeCupEdge : wR - S.hingeCupEdge, y, dia: S.hingeCupDiameter, depth: S.hingeCupDepth, kind: "hinge" })),
          grooves: [],
          shape: "rect",
          outline: [],
          grain: false,
          note: `REFERENCE \u2014 full-cabinet glass door, NOT drilled here \xB7 ${nHinges} \xD7 \xD8${S.hingeCupDiameter} cups \xB7 drill the glass at these positions`,
          reference: true
        });
      }
      return;
    }
    heights.forEach((_bh, bi) => {
      const rowsForBox = stacked ? cab.rows.filter((r3) => (r3.box ?? 0) === bi) : cab.rows;
      rowsForBox.forEach((r3) => {
        const lays = columnLayout(cab, r3, S);
        lays.forEach((lay, ci) => {
          const col = lay.col;
          const door = col.door;
          const hasDr = columnHasDrawers(col);
          const allHidden = hasDr && col.drawers.every((d) => d.hidden);
          if (door && door.material === "glass" && (col.rows ?? []).length === 0 && door.type !== "sliding" && !col.fixed && (!hasDr || allHidden)) {
            const faceW = lays.length === 1 ? cab.width : columnFaceWidth(cab, lay, S);
            const leafH = door.full ? fullH : r3.h;
            const tag = lays.length > 1 ? ` \xB7 ${cab.name} C${ci + 1}` : "";
            const { w: dw, h: dh, count } = doorDims(faceW, leafH, door, S);
            const nHinges = effectiveHingeCount(door, dh);
            const cupYs = hingeCupYs(dh, nHinges);
            const wR = Math.max(5, Math.round(dw * 10) / 10);
            for (let j = 0; j < count; j++) {
              const hingedLeft = count === 1 ? door.swing === "left" : j === 0;
              out.push({
                cabId: cab.id,
                cabName: `${cab.name}_${Math.round(cab.width)}x${Math.round(cab.height)}`,
                name: `Glass door${tag}${count === 2 ? j === 0 ? " L" : " R" : ""} (reference)`,
                w: wR,
                h: Math.max(5, Math.round(dh * 10) / 10),
                qty: 1,
                material: "glass",
                thickness: 0,
                band: {},
                holes: cupYs.map((y) => ({ x: hingedLeft ? S.hingeCupEdge : wR - S.hingeCupEdge, y, dia: S.hingeCupDiameter, depth: S.hingeCupDepth, kind: "hinge" })),
                grooves: [],
                shape: "rect",
                outline: [],
                grain: false,
                note: `REFERENCE \u2014 glass door, NOT drilled here \xB7 ${nHinges} \xD7 \xD8${S.hingeCupDiameter} cups \xB7 drill the glass at these positions`,
                reference: true
              });
            }
          }
        });
      });
    });
  });
  return out;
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
      if (col && row2.h > 20) {
        if (col.rail && col.rail !== "off" && col.railShelf) {
          railShelfYs(col, cabS, row2.h).forEach((p) => shelfElevations.push(curY + p));
        } else if (col.shelves > 0) {
          const hasDr = columnHasDrawers(col);
          const bank = hasDr ? drawerBank(col, row2.h, S) : { y: 0, h: 0 };
          const aboveBank = col.drawerAlign !== "top";
          const zoneY = aboveBank ? bank.y + bank.h : 0;
          const zoneH = Math.max(0, aboveBank ? row2.h - zoneY : bank.y);
          if (zoneH > 20) {
            const manual = col.shelfMode === "manual" && (col.shelfPositions?.length ?? 0) > 0;
            const positions = manual ? (col.shelfPositions ?? []).slice(0, col.shelves).map((y) => clamp(y, 4, zoneH - 4)) : Array.from({ length: col.shelves }, (_, k) => zoneH * (k + 1) / (col.shelves + 1));
            positions.forEach((p) => shelfElevations.push(curY + zoneY + p));
          }
        }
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
  const topBotInsets = syncScope === "full" && !isHMinus33 ? edgeRoles.map((r3) => r3 === "structural" ? T : r3 === "backVeneer" ? backT : 0) : outline.map(() => 0);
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
        (r3) => r3 === "structural" ? T + 2 : r3 === "backVeneer" ? backT + 2 : frontSetback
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
function allProjectPartsMerged(cabs, S, project, ov = {}, panels = project?.panels ?? [], rot = {}, skip = {}, size = {}, cutList = {}) {
  return allPartsMerged(cabs, S, ov, panels, rot, skip, size, cutList, project?.cabinetGroups).filter(isCuttablePart);
}
function bandingByMaterial(cabs, S, ov = {}, panels = [], rot = {}) {
  const agg = /* @__PURE__ */ new Map();
  allParts(cabs, S, ov, panels, rot).forEach((p) => {
    const mm = ((p.band.top ? p.w : 0) + (p.band.bottom ? p.w : 0) + (p.band.left ? p.h : 0) + (p.band.right ? p.h : 0)) * p.qty;
    if (mm <= 0) return;
    let key;
    let isPlywood = false;
    let matId = null;
    if (p.material === "plywood") {
      const pm = plyMaterialById(S, p.matId ?? null);
      key = pm.name;
      isPlywood = true;
      matId = pm.id;
    } else if (p.material === "mdf") {
      const banded = p.band.top || p.band.bottom || p.band.left || p.band.right;
      if (!banded) return;
      key = "MDF Oak";
    } else {
      return;
    }
    const cur = agg.get(key) ?? { mm: 0, matId, isPlywood };
    cur.mm += mm;
    agg.set(key, cur);
  });
  return [...agg.entries()].map(([material, v]) => ({ material, mm: v.mm, meters: v.mm / 1e3, isPlywood: v.isPlywood, matId: v.matId })).sort((a, b) => b.mm - a.mm);
}
function validateCabinet(c, S) {
  const out = [];
  const cabS = resolveCabinetShelfSettings(c, S);
  const BH = boxHeight(c, S);
  const sum = c.rows.reduce((a, r3) => a + r3.h, 0);
  if (stackOn(c)) {
    const heights = stackedHeights(c);
    if (Math.abs(stackTotal(c) - c.height) > 0.5)
      out.push({ level: "err", msg: `Boxes \u03A3 ${Math.round(stackTotal(c))}mm \u2260 cabinet height ${Math.round(c.height)}mm` });
    heights.forEach((bh, bi) => {
      const bsum = c.rows.filter((r3) => (r3.box ?? 0) === bi).reduce((a, r3) => a + r3.h, 0);
      const target = bi === 0 ? bh - kickH(c, S) : bh;
      if (Math.abs(bsum - target) > 0.5)
        out.push({
          level: "err",
          msg: `Box ${bi + 1}: rows \u03A3 ${Math.round(bsum)}mm \u2260 box ${Math.round(target)}mm = ${Math.round(Math.abs(target - bsum))}mm ${bsum < target ? "missing" : "over"}`
        });
    });
    if (c.rows.some((r3) => (r3.box ?? 0) >= heights.length))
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
  c.rows.forEach((r3, i) => {
    const lays = columnLayout(c, r3, S);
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
        if (Math.abs(fh - r3.h) > 20) out.push({ level: "warn", msg: `${label}: drawer fronts \u03A3${Math.round(fh)}mm vs row ${Math.round(r3.h)}mm` });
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
          const bkV = drawerBank(col, r3.h, S);
          col.drawers.forEach((d, di) => {
            const drawerSettings = drawerSettingsFor(d, S, c.isKitchen, c);
            const pat = resolveSlidePatternX(d, c.isKitchen, drawerSettings, c);
            const bad = pat.filter((v) => !Number.isFinite(v) || v < 0);
            if (bad.length) out.push({ level: "warn", msg: `${label}: drawer ${di + 1} slide-hole X has invalid values (${bad.join(", ")}) \u2014 check Settings \u2192 Drilling` });
            const maxX = Math.max(...pat);
            if (Number.isFinite(maxX) && maxX > Dv) out.push({ level: "warn", msg: `${label}: drawer ${di + 1} slide-hole X ${maxX}mm exceeds carcass depth ${Math.round(Dv)}mm \u2014 holes would miss the panel` });
            const hy = bkV.y + effectiveDrawerHoleY(d, col.drawers, c.isKitchen, di, S, c);
            if (hy > r3.h - 12) out.push({ level: "warn", msg: `${label}: drawer ${di + 1} slide holes at Y ${Math.round(hy)}mm fall outside the row (${Math.round(r3.h)}mm)` });
          });
        }
        if (findNearestDrawerDepth(c.depth) < 25) out.push({ level: "warn", msg: `${label}: too shallow for any slide` });
      } else if (col.door && !col.fixed) {
        const { w: dw, h: dh } = doorDims(faceW, r3.h, col.door, S);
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
          const spanH = col.door.full ? BH : r3.h;
          const doorStartY = col.door.full ? 0 : c.rows.slice(0, i).reduce((acc, rr) => acc + rr.h, 0);
          const bands = collectDoorObstacleBands(c, S, col, doorStartY, spanH, !!col.door.full);
          const solved = solveMdfHingePositions(dh, hingeCupYs(dh, nH), bands, S.hingeCupDiameter, S.doorGap, doorStartY);
          if (solved.hasConflict) {
            out.push({ level: "warn", msg: `${label}: MDF door hinge position conflicts with internal shelf \u2014 adjust shelf height or hinge count` });
          }
        }
      }
      if (!columnHasDrawers(col) && col.shelves > 0) {
        const gap = shelfGap(r3.h, col.shelves, cabS);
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
function mapPlacedBandEdges(band, rotDeg, mirrorX = false, mirrorY = false) {
  let top = Boolean(band.top);
  let right = Boolean(band.right);
  let bottom = Boolean(band.bottom);
  let left = Boolean(band.left);
  if (rotDeg === 90) {
    [top, right, bottom, left] = [left, top, right, bottom];
  } else if (rotDeg === 180) {
    [top, right, bottom, left] = [bottom, left, top, right];
  } else if (rotDeg === 270) {
    [top, right, bottom, left] = [right, bottom, left, top];
  }
  if (mirrorX) [left, right] = [right, left];
  if (mirrorY) [top, bottom] = [bottom, top];
  return { top, right, bottom, left };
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
function grainAxisOnSheet(part, rotated) {
  if (!part.grain) return "none";
  return rotated ? "Y" : "X";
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
function isToeKickPart(part) {
  if (isSpareToeKickPart(part)) return false;
  if (part.cabId.startsWith("room:plinth:")) return true;
  const n = part.name.trim().toLowerCase();
  return n.startsWith("toe kick") || n.startsWith("toe-kick") || n.startsWith("continuous plinth fascia") || n.startsWith("plinth") || n.startsWith("kickplate") || n.startsWith("kick plate") || n.startsWith("kick ");
}
function placedOutline(pp) {
  const p = pp.part;
  const base = p.shape === "poly" && p.outline.length > 2 ? p.outline : [
    [0, 0],
    [p.w, 0],
    [p.w, p.h],
    [0, p.h]
  ];
  const deg = effectiveRotDeg(pp);
  const mx = Boolean(pp.mirrorX);
  const my = Boolean(pp.mirrorY);
  if (deg === 0 && !mx && !my) return base;
  return base.map(([x, y]) => transformLocalPoint(x, y, p.w, p.h, deg, mx, my));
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
      const rot = opts.find((r3) => r3 ? fitsRot : fits) ?? (!fits && fitsRot);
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
      if (bumpedArea <= targetItem.w * targetItem.h * 1.15 || res.remaining.every((r3) => r3.w * r3.h < targetItem.w * targetItem.h)) {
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
          const r3 = bestPairSheetPack(pool, packW, packH, allowRot, clr, targetSheetCount, S2.minOffcut, mode, 2, 3);
          if (r3.unplaced.length === 0 && r3.sheets.length <= targetSheetCount) {
            fitRes = { sheets: r3.sheets, freeFinal: r3.freeFinal, strategy: `kick-joint-bp/${mode}` };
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
    const remainingOffcuts = lastFreeRects.filter((r3) => r3.w >= S.minOffcut && r3.h >= S.minOffcut).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 1).map((r3) => ({ x: r3.x, y: r3.y, w: r3.w, h: r3.h }));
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
    const r3 = l + p.w;
    const t = b + p.h;
    if (l < minLeft) minLeft = l;
    if (b < minBottom) minBottom = b;
    if (r3 > maxRight) maxRight = r3;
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

// src/lib/catalog.ts
function evenDrawerHeights(totalH, count) {
  const n = Math.max(1, Math.round(count));
  const h = Math.max(80, Math.round(totalH));
  const base = Math.floor(h / n);
  return Array.from({ length: n }, (_, i) => i === n - 1 ? h - base * (n - 1) : base);
}
function proportionedKitchenDrawerHeights(totalH, count) {
  const n = Math.max(1, Math.round(count));
  const h = Math.max(120, Math.round(totalH));
  if (n === 1) return [h];
  if (n === 2) {
    const a = Math.floor(h / 2);
    return [h - a, a];
  }
  if (n === 3) {
    const top = Math.max(110, Math.round(h * 0.22));
    const rem = Math.max(160, h - top);
    const bot = Math.floor(rem / 2);
    const mid = rem - bot;
    return [bot, mid, top];
  }
  if (n === 4) {
    const top1 = Math.max(100, Math.round(h * 0.18));
    const top2 = Math.max(100, Math.round(h * 0.18));
    const rem = Math.max(160, h - top1 - top2);
    const bot = Math.round(rem * 0.56);
    const mid = rem - bot;
    return [bot, mid, top2, top1];
  }
  return evenDrawerHeights(h, n);
}
function makePresetCabinet(type, opts, defaults, settings, buildRows) {
  const cabSettings = resolveCabinetShelfSettings({ methodId: opts.methodId ?? settings.activeMethodId }, settings);
  const width = Math.max(120, Math.round(opts.width ?? defaults.w));
  const height = Math.max(120, Math.round(opts.height ?? defaults.h));
  const depth = Math.max(100, Math.round(opts.depth ?? defaults.d));
  const isKitchen = opts.isKitchen ?? defaults.isKitchen;
  const allowKick = TYPE_META[type].kick;
  const explicitKick = opts.kickHeight !== void 0 ? Number.isFinite(opts.kickHeight) && opts.kickHeight > 0 ? Math.round(opts.kickHeight * 10) / 10 : 0 : void 0;
  const hasToeKick = allowKick ? explicitKick !== void 0 ? explicitKick > 0 && opts.hasToeKick !== false : opts.hasToeKick ?? defaults.hasToeKick : false;
  const kick = hasToeKick ? explicitKick ?? settings.kickHeight : 0;
  const boxH = Math.max(100, height - kick);
  const netDepth = Math.max(40, depth - (defaults.hasFronts ? settings.mdfThk : 0) - settings.backThk);
  const slideCm = slideDepthForCabinet(netDepth, isKitchen);
  const finish = opts.doorFinish ?? settings.mdfFinish ?? "white";
  return {
    id: uid(),
    name: (opts.name || defaults.name).trim() || defaults.name,
    type,
    width,
    height,
    depth,
    qty: Math.max(1, Math.round(opts.qty ?? 1)),
    isKitchen,
    hasToeKick,
    ...explicitKick !== void 0 ? { kickHeight: hasToeKick ? kick : 0 } : !allowKick ? { kickHeight: 0 } : {},
    ...opts.methodId ? { methodId: opts.methodId } : {},
    hasFronts: defaults.hasFronts,
    hasBack: true,
    rows: buildRows(boxH, width, slideCm, finish, cabSettings),
    ...DEFAULT_CUTS
  };
}
function drawerList(heights, slideCm, extra) {
  return heights.map((fh) => mkDrawer(fh, { slideDepthCm: slideCm, frontMdf: true, ...extra }));
}
function rowOf(h, ...columns) {
  return { id: uid(), h: Math.max(1, Math.round(h)), columns };
}
function doorSpec(type, material, finish, settings, swing = "left") {
  return mkDoor(type, {
    material,
    finish,
    mdfThk: settings.mdfThk,
    swing
  });
}
var CATALOG_PRESETS = [
  /* ================= BASE & DRAWERS ================= */
  {
    id: "base-2-drawers",
    category: "base",
    name: "2-Drawer Pot Bank",
    nameAr: "\u0648\u062D\u062F\u0629 \u062F\u0631\u062C\u064A\u0646 \u0639\u0645\u064A\u0642\u064A\u0646 \u0644\u0644\u0642\u062F\u0648\u0631",
    subtitle: "2 deep pot & pan drawers",
    subtitleAr: "\u062F\u0631\u062C\u0627\u0646 \u0639\u0645\u064A\u0642\u0627\u0646 \u0644\u0644\u0642\u062F\u0648\u0631 \u0648\u0627\u0644\u0645\u0642\u0627\u0644\u064A",
    type: "base",
    defaultDims: [800, 720, 560],
    quickWidths: [600, 800, 900, 1e3],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "drawers-2",
    build: (opts, settings) => makePresetCabinet(
      "base",
      opts,
      { w: 800, h: 720, d: 560, name: "2-Drawer Base", isKitchen: true, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, slideCm) => [rowOf(bh, mkColumn({ drawers: drawerList(proportionedKitchenDrawerHeights(bh, 2), slideCm) }))]
    )
  },
  {
    id: "base-3-drawers",
    category: "base",
    name: "3-Drawer Kitchen Bank",
    nameAr: "\u0648\u062D\u062F\u0629 3 \u0623\u062F\u0631\u0627\u062C \u0645\u0637\u0628\u062E",
    subtitle: "Top cutlery + 2 deep drawers",
    subtitleAr: "\u062F\u0631\u062C \u0645\u0644\u0627\u0639\u0642 \u0639\u0644\u0648\u064A + \u062F\u0631\u062C\u0627\u0646 \u0639\u0645\u064A\u0642\u0627\u0646",
    type: "base",
    defaultDims: [600, 720, 560],
    quickWidths: [450, 600, 800, 900],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "drawers-3",
    build: (opts, settings) => makePresetCabinet(
      "base",
      opts,
      { w: 600, h: 720, d: 560, name: "3-Drawer Base", isKitchen: true, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, slideCm) => [rowOf(bh, mkColumn({ drawers: drawerList(proportionedKitchenDrawerHeights(bh, 3), slideCm) }))]
    )
  },
  {
    id: "base-4-drawers",
    category: "base",
    name: "4-Drawer Bank",
    nameAr: "\u0648\u062D\u062F\u0629 4 \u0623\u062F\u0631\u0627\u062C \u0645\u0637\u0628\u062E",
    subtitle: "2 cutlery + 2 utility drawers",
    subtitleAr: "\u062F\u0631\u062C\u0627\u0646 \u0645\u0644\u0627\u0639\u0642 + \u062F\u0631\u062C\u0627\u0646 \u062A\u062E\u0632\u064A\u0646",
    type: "base",
    defaultDims: [600, 720, 560],
    quickWidths: [450, 600, 800],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "drawers-4",
    build: (opts, settings) => makePresetCabinet(
      "base",
      opts,
      { w: 600, h: 720, d: 560, name: "4-Drawer Base", isKitchen: true, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, slideCm) => [rowOf(bh, mkColumn({ drawers: drawerList(proportionedKitchenDrawerHeights(bh, 4), slideCm) }))]
    )
  },
  {
    id: "base-drawer-door",
    category: "base",
    name: "1 Drawer + Door Base",
    nameAr: "\u062F\u0631\u062C \u0639\u0644\u0648\u064A + \u0628\u0627\u0628 \u0633\u0641\u0644\u064A",
    subtitle: "Top drawer over shelved cupboard",
    subtitleAr: "\u062F\u0631\u062C \u0639\u0644\u0648\u064A \u0641\u0648\u0642 \u062E\u0632\u0627\u0646\u0629 \u0628\u0631\u0641",
    type: "doorBase",
    defaultDims: [600, 720, 560],
    quickWidths: [450, 600, 800, 900],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "drawer-door",
    build: (opts, settings) => makePresetCabinet(
      "doorBase",
      opts,
      { w: 600, h: 720, d: 560, name: "Drawer + Door Base", isKitchen: true, hasToeKick: true, hasFronts: true },
      settings,
      (bh, width, slideCm, finish, cabS) => {
        const topH = Math.min(200, Math.max(120, Math.round(bh * 0.25)));
        const botH = Math.max(120, bh - topH);
        const doorType = width >= 550 ? "double" : "single";
        return [
          rowOf(botH, mkColumn({ shelves: Math.max(1, recommendedShelves(botH, cabS)), door: doorSpec(doorType, "mdf", finish, settings) })),
          rowOf(topH, mkColumn({ drawers: drawerList([topH], slideCm) }))
        ];
      }
    )
  },
  {
    id: "base-double-door",
    category: "base",
    name: "Kitchen Door Base",
    nameAr: "\u062E\u0632\u0627\u0646\u0629 \u0623\u0631\u0636\u064A\u0629 \u0628\u0623\u0628\u0648\u0627\u0628",
    subtitle: "Doors with adjustable shelf",
    subtitleAr: "\u0623\u0628\u0648\u0627\u0628 \u0645\u0639 \u0631\u0641 \u0642\u0627\u0628\u0644 \u0644\u0644\u062A\u0639\u062F\u064A\u0644",
    type: "doorBase",
    defaultDims: [800, 720, 560],
    quickWidths: [400, 450, 600, 800, 900],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "double-door",
    build: (opts, settings) => makePresetCabinet(
      "doorBase",
      opts,
      { w: 800, h: 720, d: 560, name: "Door Base", isKitchen: true, hasToeKick: true, hasFronts: true },
      settings,
      (bh, width, _slideCm, finish, cabS) => {
        const doorType = width >= 550 ? "double" : "single";
        return [
          rowOf(bh, mkColumn({ shelves: Math.max(1, recommendedShelves(bh, cabS)), door: doorSpec(doorType, "mdf", finish, settings) }))
        ];
      }
    )
  },
  {
    id: "base-sink",
    category: "base",
    name: "Sink Base Unit",
    nameAr: "\u0648\u062D\u062F\u0629 \u0645\u062C\u0644\u0649 (\u062D\u0648\u0636)",
    subtitle: "Clear plumbing space + double doors",
    subtitleAr: "\u0645\u0633\u0627\u062D\u0629 \u0633\u0628\u0627\u0643\u0629 \u0645\u0641\u062A\u0648\u062D\u0629 + \u0628\u0627\u0628\u064A\u0646",
    type: "sinkBase",
    defaultDims: [900, 720, 560],
    quickWidths: [800, 900, 1e3],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "sink",
    build: (opts, settings) => makePresetCabinet(
      "sinkBase",
      opts,
      { w: 900, h: 720, d: 560, name: "Sink Base", isKitchen: true, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, _slideCm, finish) => [rowOf(bh, mkColumn({ shelves: 0, door: doorSpec("double", "mdf", finish, settings) }))]
    )
  },
  {
    id: "base-cooktop",
    category: "base",
    name: "Cooktop Drawer Base",
    nameAr: "\u0648\u062D\u062F\u0629 \u0623\u062F\u0631\u0627\u062C \u0623\u0633\u0641\u0644 \u0627\u0644\u0645\u0648\u0642\u062F",
    subtitle: "Shallow utensil + 2 deep pan drawers",
    subtitleAr: "\u062F\u0631\u062C \u0623\u062F\u0648\u0627\u062A + \u062F\u0631\u062C\u0627\u0646 \u0639\u0645\u064A\u0642\u0627\u0646 \u0644\u0644\u0642\u062F\u0648\u0631",
    type: "cooktopBase",
    defaultDims: [800, 720, 560],
    quickWidths: [600, 800, 900],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "drawers-3",
    build: (opts, settings) => makePresetCabinet(
      "cooktopBase",
      opts,
      { w: 800, h: 720, d: 560, name: "Cooktop Base", isKitchen: true, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, slideCm) => [rowOf(bh, mkColumn({ drawers: drawerList(proportionedKitchenDrawerHeights(bh, 3), slideCm) }))]
    )
  },
  {
    id: "base-corner",
    category: "base",
    name: "Corner Base 900",
    nameAr: "\u062E\u0632\u0627\u0646\u0629 \u0632\u0627\u0648\u064A\u0629 \u0633\u0641\u0644\u064A\u0629 900",
    subtitle: "5-sided corner unit with shelves",
    subtitleAr: "\u0648\u062D\u062F\u0629 \u0632\u0627\u0648\u064A\u0629 \u062E\u0645\u0627\u0633\u064A\u0629 \u0645\u0639 \u0623\u0631\u0641\u0641",
    type: "cornerBase",
    defaultDims: [900, 720, 900],
    quickWidths: [850, 900, 950],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "corner",
    build: (opts, settings) => makePresetCabinet(
      "cornerBase",
      opts,
      { w: 900, h: 720, d: 900, name: "Corner Base", isKitchen: true, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, _slideCm, finish, cabS) => [
        rowOf(bh, mkColumn({ shelves: Math.max(1, recommendedShelves(bh, cabS)), door: doorSpec("single", "mdf", finish, settings) }))
      ]
    )
  },
  /* ================= WALL & GLASS ================= */
  {
    id: "wall-single",
    category: "wall",
    name: "Wall Single Door",
    nameAr: "\u0639\u0644\u0648\u064A\u0629 \u0628\u0627\u0628 \u0645\u0641\u0631\u062F",
    subtitle: "Upper cupboard \xB7 2 shelves",
    subtitleAr: "\u062E\u0632\u0627\u0646\u0629 \u0639\u0644\u0648\u064A\u0629 \xB7 \u0631\u0641\u064A\u0646",
    type: "wall",
    defaultDims: [450, 720, 350],
    quickWidths: [400, 450, 500, 600],
    defaultKitchen: true,
    defaultToeKick: false,
    preview: "wall-single",
    build: (opts, settings) => makePresetCabinet(
      "wall",
      opts,
      { w: 450, h: 720, d: 350, name: "Wall Single", isKitchen: true, hasToeKick: false, hasFronts: true },
      settings,
      (bh, _w, _slideCm, finish, cabS) => [
        rowOf(bh, mkColumn({ shelves: Math.max(2, recommendedShelves(bh, cabS)), door: doorSpec("single", "mdf", finish, settings) }))
      ]
    )
  },
  {
    id: "wall-double",
    category: "wall",
    name: "Wall Double Door",
    nameAr: "\u0639\u0644\u0648\u064A\u0629 \u0628\u0627\u0628\u064A\u0646",
    subtitle: "Upper double cupboard \xB7 2 shelves",
    subtitleAr: "\u062E\u0632\u0627\u0646\u0629 \u0639\u0644\u0648\u064A\u0629 \u0628\u0628\u0627\u0628\u064A\u0646 \xB7 \u0631\u0641\u064A\u0646",
    type: "wall",
    defaultDims: [800, 720, 350],
    quickWidths: [600, 800, 900, 1e3],
    defaultKitchen: true,
    defaultToeKick: false,
    preview: "wall-double",
    build: (opts, settings) => makePresetCabinet(
      "wall",
      opts,
      { w: 800, h: 720, d: 350, name: "Wall Double", isKitchen: true, hasToeKick: false, hasFronts: true },
      settings,
      (bh, _w, _slideCm, finish, cabS) => [
        rowOf(bh, mkColumn({ shelves: Math.max(2, recommendedShelves(bh, cabS)), door: doorSpec("double", "mdf", finish, settings) }))
      ]
    )
  },
  {
    id: "wall-glass",
    category: "wall",
    name: "Glass Display Wall",
    nameAr: "\u0639\u0644\u0648\u064A\u0629 \u0639\u0631\u0636 \u0632\u062C\u0627\u062C",
    subtitle: "Aluminum-framed glass double doors",
    subtitleAr: "\u0623\u0628\u0648\u0627\u0628 \u0632\u062C\u0627\u062C \u0628\u0625\u0637\u0627\u0631 \u0623\u0644\u0645\u0646\u064A\u0648\u0645",
    type: "wall",
    defaultDims: [800, 720, 350],
    quickWidths: [600, 800, 900],
    defaultKitchen: true,
    defaultToeKick: false,
    preview: "wall-glass",
    build: (opts, settings) => makePresetCabinet(
      "wall",
      opts,
      { w: 800, h: 720, d: 350, name: "Glass Wall", isKitchen: true, hasToeKick: false, hasFronts: true },
      settings,
      (bh, width, _slideCm, finish, cabS) => {
        const dt = width >= 550 ? "double" : "single";
        return [rowOf(bh, mkColumn({ shelves: Math.max(2, recommendedShelves(bh, cabS)), door: doorSpec(dt, "glass", finish, settings) }))];
      }
    )
  },
  {
    id: "wall-open",
    category: "wall",
    name: "Open Wall Shelves",
    nameAr: "\u0623\u0631\u0641\u0641 \u0639\u0644\u0648\u064A\u0629 \u0645\u0641\u062A\u0648\u062D\u0629",
    subtitle: "Open display shelves \xB7 no doors",
    subtitleAr: "\u0623\u0631\u0641\u0641 \u0639\u0631\u0636 \u0645\u0641\u062A\u0648\u062D\u0629 \u0628\u062F\u0648\u0646 \u0623\u0628\u0648\u0627\u0628",
    type: "openWall",
    defaultDims: [600, 720, 350],
    quickWidths: [400, 600, 800, 900],
    defaultKitchen: true,
    defaultToeKick: false,
    preview: "wall-open",
    build: (opts, settings) => makePresetCabinet(
      "openWall",
      opts,
      { w: 600, h: 720, d: 350, name: "Open Wall", isKitchen: true, hasToeKick: false, hasFronts: false },
      settings,
      (bh, _w, _sc, _f, cabS) => [rowOf(bh, mkColumn({ shelves: Math.max(2, recommendedShelves(bh, cabS)) }))]
    )
  },
  {
    id: "wall-top-lift",
    category: "wall",
    name: "Top / Over-Fridge Box",
    nameAr: "\u062E\u0632\u0627\u0646\u0629 \u0641\u0648\u0642 \u0627\u0644\u062B\u0644\u0627\u062C\u0629",
    subtitle: "Compact upper bridging unit",
    subtitleAr: "\u0648\u062D\u062F\u0629 \u062C\u0633\u0631\u064A\u0629 \u0639\u0644\u0648\u064A\u0629 \u0645\u062F\u0645\u062C\u0629",
    type: "wall",
    defaultDims: [800, 400, 350],
    quickWidths: [600, 800, 900, 1e3],
    defaultKitchen: true,
    defaultToeKick: false,
    preview: "wall-top",
    build: (opts, settings) => makePresetCabinet(
      "wall",
      opts,
      { w: 800, h: 400, d: 350, name: "Top Wall Box", isKitchen: true, hasToeKick: false, hasFronts: true },
      settings,
      (bh, width, _slideCm, finish) => [
        rowOf(bh, mkColumn({ shelves: 0, door: doorSpec(width >= 550 ? "double" : "single", "mdf", finish, settings) }))
      ]
    )
  },
  {
    id: "wall-corner",
    category: "wall",
    name: "Corner Wall 700",
    nameAr: "\u062E\u0632\u0627\u0646\u0629 \u0632\u0627\u0648\u064A\u0629 \u0639\u0644\u0648\u064A\u0629 700",
    subtitle: "5-sided upper corner cupboard",
    subtitleAr: "\u0648\u062D\u062F\u0629 \u0632\u0627\u0648\u064A\u0629 \u0639\u0644\u0648\u064A\u0629 \u062E\u0645\u0627\u0633\u064A\u0629",
    type: "cornerWall",
    defaultDims: [700, 720, 700],
    quickWidths: [650, 700, 750],
    defaultKitchen: true,
    defaultToeKick: false,
    preview: "corner",
    build: (opts, settings) => makePresetCabinet(
      "cornerWall",
      opts,
      { w: 700, h: 720, d: 700, name: "Corner Wall", isKitchen: true, hasToeKick: false, hasFronts: true },
      settings,
      (bh, _w, _slideCm, finish, cabS) => [
        rowOf(bh, mkColumn({ shelves: Math.max(2, recommendedShelves(bh, cabS)), door: doorSpec("single", "mdf", finish, settings) }))
      ]
    )
  },
  /* ================= TALL & APPLIANCES ================= */
  {
    id: "tall-pantry-drawers",
    category: "tall",
    name: "Tall Pantry + Inner Drawers",
    nameAr: "\u0628\u0631\u062C \u0645\u0624\u0648\u0646\u0629 \u0628\u0623\u062F\u0631\u0627\u062C \u0645\u062E\u0641\u064A\u0629",
    subtitle: "Lower inner drawers + shelved pantry",
    subtitleAr: "\u0623\u062F\u0631\u0627\u062C \u062F\u0627\u062E\u0644\u064A\u0629 \u0633\u0641\u0644\u064A\u0629 + \u0623\u0631\u0641\u0641 \u0639\u0644\u0648\u064A\u0629",
    type: "tall",
    defaultDims: [600, 2100, 560],
    quickWidths: [450, 600, 800],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "tall-pantry",
    build: (opts, settings) => makePresetCabinet(
      "tall",
      opts,
      { w: 600, h: 2100, d: 560, name: "Tall Pantry", isKitchen: false, hasToeKick: true, hasFronts: true },
      settings,
      (bh, width, slideCm, finish, cabS) => {
        const lowerH = Math.min(720, Math.round(bh * 0.36));
        const upperH = Math.max(200, bh - lowerH);
        const doorType = width >= 550 ? "double" : "single";
        return [
          rowOf(
            lowerH,
            mkColumn({
              door: doorSpec(doorType, "mdf", finish, settings),
              drawers: drawerList(evenDrawerHeights(lowerH - 80, 3), slideCm, { hidden: true, frontMdf: true })
            })
          ),
          rowOf(
            upperH,
            mkColumn({
              shelves: Math.max(3, recommendedShelves(upperH, cabS)),
              door: doorSpec(doorType, "mdf", finish, settings)
            })
          )
        ];
      }
    )
  },
  {
    id: "tall-oven-microwave",
    category: "tall",
    name: "Oven & Microwave Tower",
    nameAr: "\u0628\u0631\u062C \u0641\u0631\u0646 \u0648\u0645\u0627\u064A\u0643\u0631\u0648\u064A\u0641",
    subtitle: "2 drawers + oven + microwave + top",
    subtitleAr: "\u062F\u0631\u062C\u0627\u0646 + \u0641\u0631\u0646 + \u0645\u0627\u064A\u0643\u0631\u0648\u064A\u0641 + \u062A\u062E\u0632\u064A\u0646 \u0639\u0644\u0648\u064A",
    type: "tall",
    defaultDims: [600, 2100, 560],
    quickWidths: [600, 650],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "tall-oven",
    build: (opts, settings) => makePresetCabinet(
      "tall",
      opts,
      { w: 600, h: 2100, d: 560, name: "Oven Tower", isKitchen: true, hasToeKick: true, hasFronts: true },
      settings,
      (bh, width, slideCm, finish, cabS) => {
        const scale = Math.min(1, bh / 2e3);
        const drawersH = Math.round(600 * scale);
        const ovenH = Math.round(600 * scale);
        const microH = Math.round(380 * scale);
        const topH = Math.max(180, bh - drawersH - ovenH - microH);
        const doorType = width >= 550 ? "double" : "single";
        return [
          rowOf(drawersH, mkColumn({ drawers: drawerList(evenDrawerHeights(drawersH, 2), slideCm) })),
          rowOf(ovenH, mkColumn()),
          rowOf(microH, mkColumn()),
          rowOf(topH, mkColumn({ shelves: Math.max(1, recommendedShelves(topH, cabS)), door: doorSpec(doorType, "mdf", finish, settings) }))
        ];
      }
    )
  },
  {
    id: "tall-utility",
    category: "tall",
    name: "Tall Broom / Utility",
    nameAr: "\u062E\u0632\u0627\u0646\u0629 \u0623\u062F\u0648\u0627\u062A \u062A\u0646\u0638\u064A\u0641 \u0637\u0648\u064A\u0644\u0629",
    subtitle: "Double-bay broom & shelf closet",
    subtitleAr: "\u062E\u0632\u0627\u0646\u0629 \u0645\u0642\u0633\u0651\u0645\u0629 \u0644\u0644\u0645\u0643\u0646\u0633\u0629 \u0648\u0627\u0644\u0623\u0631\u0641\u0641",
    type: "tall",
    defaultDims: [800, 2100, 560],
    quickWidths: [600, 800, 900],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "tall-utility",
    build: (opts, settings) => makePresetCabinet(
      "tall",
      opts,
      { w: 800, h: 2100, d: 560, name: "Tall Utility", isKitchen: true, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, _slideCm, finish, cabS) => {
        const topH = Math.round(bh * 0.24);
        const mainH = Math.max(300, bh - topH);
        return [
          rowOf(
            mainH,
            mkColumn({ width: 0, shelves: 0, door: doorSpec("single", "mdf", finish, settings, "left") }),
            mkColumn({ width: 0, shelves: Math.max(3, recommendedShelves(mainH, cabS)), door: doorSpec("single", "mdf", finish, settings, "right") })
          ),
          rowOf(topH, mkColumn({ shelves: 0, door: doorSpec("double", "mdf", finish, settings) }))
        ];
      }
    )
  },
  {
    id: "tall-fridge",
    category: "tall",
    name: "Fridge Housing + Top",
    nameAr: "\u0628\u064A\u062A \u062B\u0644\u0627\u062C\u0629 \u0645\u0639 \u062A\u062E\u0632\u064A\u0646 \u0639\u0644\u0648\u064A",
    subtitle: "Appliance opening + top storage door",
    subtitleAr: "\u0641\u062A\u062D\u0629 \u062B\u0644\u0627\u062C\u0629 + \u0628\u0627\u0628 \u062A\u062E\u0632\u064A\u0646 \u0639\u0644\u0648\u064A",
    type: "fridgeHousing",
    defaultDims: [900, 2100, 650],
    quickWidths: [800, 900, 1e3],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "tall-fridge",
    build: (opts, settings) => makePresetCabinet(
      "fridgeHousing",
      opts,
      { w: 900, h: 2100, d: 650, name: "Fridge Housing", isKitchen: true, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, _slideCm, finish) => {
        const appH = Math.min(1760, Math.round(bh * 0.82));
        const topH = Math.max(160, bh - appH);
        return [
          rowOf(appH, mkColumn()),
          rowOf(topH, mkColumn({ shelves: 0, door: doorSpec("double", "mdf", finish, settings) }))
        ];
      }
    )
  },
  /* ================= WARDROBE ================= */
  {
    id: "wardrobe-rail",
    category: "wardrobe",
    name: "Wardrobe Rail + Shelf",
    nameAr: "\u062F\u0648\u0644\u0627\u0628 \u062A\u0639\u0644\u064A\u0642 + \u0631\u0641 \u0639\u0644\u0648\u064A",
    subtitle: "Suits hanging rail + auto top shelf",
    subtitleAr: "\u0639\u0644\u0627\u0642\u0629 \u0645\u0644\u0627\u0628\u0633 + \u0631\u0641 \u0639\u0644\u0648\u064A \u062A\u0644\u0642\u0627\u0626\u064A",
    type: "tall",
    defaultDims: [800, 2100, 600],
    quickWidths: [600, 800, 900, 1e3],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "wardrobe-rail",
    build: (opts, settings) => makePresetCabinet(
      "tall",
      opts,
      { w: 800, h: 2100, d: 600, name: "Wardrobe Rail", isKitchen: false, hasToeKick: true, hasFronts: true },
      settings,
      (bh, width, _slideCm, finish) => [
        rowOf(
          bh,
          mkColumn({
            rail: "suits",
            railShelf: true,
            railShelfMode: "auto",
            door: doorSpec(width >= 550 ? "double" : "single", "mdf", finish, settings)
          })
        )
      ]
    )
  },
  {
    id: "wardrobe-double-rail",
    category: "wardrobe",
    name: "Double-Hang Wardrobe",
    nameAr: "\u062F\u0648\u0644\u0627\u0628 \u062A\u0639\u0644\u064A\u0642 \u0645\u0632\u062F\u0648\u062C",
    subtitle: "2 stacked short-hang rails",
    subtitleAr: "\u0639\u0644\u0627\u0642\u062A\u0627\u0646 \u0641\u0648\u0642 \u0628\u0639\u0636 \u0644\u0644\u062A\u0639\u0644\u064A\u0642 \u0627\u0644\u0642\u0635\u064A\u0631",
    type: "tall",
    defaultDims: [900, 2100, 600],
    quickWidths: [800, 900, 1e3],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "wardrobe-double-rail",
    build: (opts, settings) => makePresetCabinet(
      "tall",
      opts,
      { w: 900, h: 2100, d: 600, name: "Double Rail Wardrobe", isKitchen: false, hasToeKick: true, hasFronts: true },
      settings,
      (bh, width, _slideCm, finish) => [
        rowOf(
          bh,
          mkColumn({
            rail: "double",
            railShelf: true,
            railShelfMode: "auto",
            door: doorSpec(width >= 550 ? "double" : "single", "mdf", finish, settings)
          })
        )
      ]
    )
  },
  {
    id: "wardrobe-inner-drawers",
    category: "wardrobe",
    name: "Wardrobe + Inner Drawers",
    nameAr: "\u062F\u0648\u0644\u0627\u0628 \u0628\u0623\u062F\u0631\u0627\u062C \u062F\u0627\u062E\u0644\u064A\u0629",
    subtitle: "3 inner drawers + splitter + shelves",
    subtitleAr: "3 \u0623\u062F\u0631\u0627\u062C \u062F\u0627\u062E\u0644\u064A\u0629 + \u0641\u0627\u0635\u0644 + \u0623\u0631\u0641\u0641",
    type: "tall",
    defaultDims: [800, 2100, 600],
    quickWidths: [600, 800, 900],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "wardrobe-inner-drawers",
    build: (opts, settings) => makePresetCabinet(
      "tall",
      opts,
      { w: 800, h: 2100, d: 600, name: "Wardrobe + Drawers", isKitchen: false, hasToeKick: true, hasFronts: true },
      settings,
      (bh, width, slideCm, finish) => {
        const bankH = Math.min(540, Math.round(bh * 0.28));
        return [
          rowOf(
            bh,
            mkColumn({
              shelves: 3,
              splitter: true,
              splitterShelves: 3,
              door: doorSpec(width >= 550 ? "double" : "single", "mdf", finish, settings),
              drawers: drawerList(evenDrawerHeights(bankH, 3), slideCm, { hidden: true, frontMdf: true })
            })
          )
        ];
      }
    )
  },
  {
    id: "wardrobe-split-bay",
    category: "wardrobe",
    name: "2-Bay Wardrobe System",
    nameAr: "\u062F\u0648\u0644\u0627\u0628 \u0628\u0641\u062A\u062D\u062A\u064A\u0646 \u0645\u062A\u0643\u0627\u0645\u0644",
    subtitle: "Left hanging bay + right shelves & drawers",
    subtitleAr: "\u062A\u0639\u0644\u064A\u0642 \u064A\u0633\u0627\u0631 + \u0623\u0631\u0641\u0641 \u0648\u0623\u062F\u0631\u0627\u062C \u064A\u0645\u064A\u0646",
    type: "tall",
    defaultDims: [1e3, 2100, 600],
    quickWidths: [900, 1e3, 1200],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "wardrobe-split",
    build: (opts, settings) => makePresetCabinet(
      "tall",
      opts,
      { w: 1e3, h: 2100, d: 600, name: "2-Bay Wardrobe", isKitchen: false, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, slideCm, finish, cabS) => {
        const botH = Math.round(bh * 0.34);
        const topH = Math.max(300, bh - botH);
        return [
          rowOf(
            botH,
            mkColumn({ rail: "suits", door: doorSpec("single", "mdf", finish, settings, "left") }),
            mkColumn({
              drawers: drawerList(evenDrawerHeights(botH, 3), slideCm, { hidden: false, frontMdf: true })
            })
          ),
          rowOf(
            topH,
            mkColumn({
              rail: "suits",
              railShelf: true,
              railShelfMode: "auto",
              door: doorSpec("single", "mdf", finish, settings, "left")
            }),
            mkColumn({
              shelves: Math.max(2, recommendedShelves(topH, cabS)),
              door: doorSpec("single", "mdf", finish, settings, "right")
            })
          )
        ];
      }
    )
  },
  {
    id: "wardrobe-split-shelf-alcove",
    category: "wardrobe",
    name: "Split Shelf + 200mm Alcove",
    nameAr: "\u0623\u0631\u0641\u0641 \u0645\u0642\u0633\u0645\u0629 + \u062E\u0627\u0646\u0629 \u062C\u0627\u0646\u0628\u064A\u0629 200",
    subtitle: "4-shelf bay + full-height 200mm side compartment",
    subtitleAr: "4 \u0623\u0631\u0641\u0641 + \u0641\u062A\u062D\u0629 \u062C\u0627\u0646\u0628\u064A\u0629 \u0628\u0627\u0631\u062A\u0641\u0627\u0639 \u0643\u0627\u0645\u0644",
    type: "custom",
    defaultDims: [750, 1800, 580],
    quickWidths: [750, 800, 900],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "wardrobe-split",
    build: (opts, settings) => makePresetCabinet(
      "custom",
      opts,
      { w: 750, h: 1800, d: 580, name: "Split Shelf Tower", isKitchen: false, hasToeKick: false, hasFronts: false },
      settings,
      (bh) => [
        rowOf(
          bh,
          mkColumn({ width: 0, shelves: 4 }),
          mkColumn({ width: 200, shelves: 0 })
        )
      ]
    )
  },
  {
    id: "wardrobe-hidden-drawers-tower",
    category: "wardrobe",
    name: "Dressing Inner-Drawer Tower",
    nameAr: "\u0628\u0631\u062C \u0645\u0644\u0627\u0628\u0633 \u0628\u0623\u062F\u0631\u0627\u062C \u062F\u0627\u062E\u0644\u064A\u0629",
    subtitle: "Upper MDF doors + 3 inner drawers + open shoe bay",
    subtitleAr: "\u0623\u0628\u0648\u0627\u0628 \u0639\u0644\u0648\u064A\u0629 + 3 \u0623\u062F\u0631\u0627\u062C \u062F\u0627\u062E\u0644\u064A\u0629 + \u0631\u0641 \u0623\u062D\u0630\u064A\u0629",
    type: "custom",
    defaultDims: [690, 1810, 440],
    quickWidths: [600, 690, 800],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "wardrobe-inner-drawers",
    build: (opts, settings) => makePresetCabinet(
      "custom",
      opts,
      { w: 690, h: 1810, d: 440, name: "Dressing Tower", isKitchen: false, hasToeKick: false, hasFronts: true },
      settings,
      (bh, width, slideCm, finish) => {
        const botH = Math.round(bh * 0.43);
        const topH = Math.max(300, bh - botH);
        const drawerBankH = Math.min(480, Math.round(topH * 0.48));
        const doorType = width >= 550 ? "double" : "single";
        return [
          rowOf(botH, mkColumn({ shelves: 1 })),
          rowOf(
            topH,
            mkColumn({
              shelves: 1,
              splitter: true,
              door: doorSpec(doorType, "mdf", finish, settings),
              drawers: drawerList(evenDrawerHeights(drawerBankH, 3), slideCm, { hidden: true, frontMdf: true })
            })
          )
        ];
      }
    )
  },
  {
    id: "tall-bookcase-display",
    category: "tall",
    name: "Tall Display Bookcase",
    nameAr: "\u0645\u0643\u062A\u0628\u0629 \u0639\u0631\u0636 \u0637\u0648\u064A\u0644\u0629",
    subtitle: "Full-height 5-shelf open display tower",
    subtitleAr: "\u0648\u062D\u062F\u0629 \u0639\u0631\u0636 \u0645\u0641\u062A\u0648\u062D\u0629 \u0628\u0640 5 \u0623\u0631\u0641\u0641",
    type: "custom",
    defaultDims: [680, 2180, 300],
    quickWidths: [600, 680, 800],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "bookcase-tower",
    build: (opts, settings) => makePresetCabinet(
      "custom",
      opts,
      { w: 680, h: 2180, d: 300, name: "Bookcase Tower", isKitchen: false, hasToeKick: false, hasFronts: false },
      settings,
      (bh) => [rowOf(bh, mkColumn({ shelves: 5 }))]
    )
  },
  /* ================= TV & LIVING ================= */
  {
    id: "media-floating-console",
    category: "media",
    name: "Floating TV / Media Console",
    nameAr: "\u0648\u062D\u062F\u0629 \u062A\u0644\u0641\u0627\u0632 \u0645\u0639\u0644\u0651\u0642\u0629",
    subtitle: "Wall-hung 3-bay drawer media unit",
    subtitleAr: "\u0648\u062D\u062F\u0629 \u0645\u064A\u062F\u064A\u0627 \u0645\u0639\u0644\u0651\u0642\u0629 \u0628\u0640 3 \u0623\u062F\u0631\u0627\u062C",
    type: "custom",
    defaultDims: [1600, 360, 440],
    quickWidths: [1400, 1600, 1800, 2e3],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "media-console",
    build: (opts, settings) => makePresetCabinet(
      "custom",
      opts,
      { w: 1600, h: 360, d: 440, name: "TV Console", isKitchen: false, hasToeKick: false, hasFronts: true },
      settings,
      (bh, _w, slideCm) => [
        rowOf(
          bh,
          mkColumn({ drawers: drawerList([bh], slideCm, { hidden: false, frontMdf: true }) }),
          mkColumn({ drawers: drawerList([bh], slideCm, { hidden: false, frontMdf: true }) }),
          mkColumn({ drawers: drawerList([bh], slideCm, { hidden: false, frontMdf: true }) })
        )
      ]
    )
  },
  /* ================= APPLIANCE HOUSINGS (KHAZANA) ================= */
  {
    id: "appliance-fridge-surround",
    category: "appliance",
    name: "Built-in Fridge Surround",
    nameAr: "\u0625\u0637\u0627\u0631 \u062B\u0644\u0627\u062C\u0629 \u0645\u062F\u0645\u062C\u0629",
    subtitle: "Side gables + top bridging cupboard",
    subtitleAr: "\u062C\u0648\u0627\u0646\u0628 \u062B\u0644\u0627\u062C\u0629 + \u062E\u0632\u0627\u0646\u0629 \u0639\u0644\u0648\u064A\u0629 \u062C\u0633\u0631\u064A\u0629",
    type: "fridgeHousing",
    defaultDims: [960, 2200, 650],
    quickWidths: [860, 960, 1020],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "tall-fridge",
    build: (opts, settings) => makePresetCabinet(
      "fridgeHousing",
      opts,
      { w: 960, h: 2200, d: 650, name: "Fridge Surround", isKitchen: true, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, _slideCm, finish) => {
        const appH = Math.min(1820, Math.round(bh * 0.83));
        const topH = Math.max(180, bh - appH);
        return [
          rowOf(appH, mkColumn()),
          rowOf(topH, mkColumn({ shelves: 0, door: doorSpec("double", "mdf", finish, settings) }))
        ];
      }
    )
  },
  {
    id: "appliance-double-oven",
    category: "appliance",
    name: "Double Oven + Micro Tower",
    nameAr: "\u0628\u0631\u062C \u0641\u0631\u0646 \u0645\u0632\u062F\u0648\u062C \u0648\u0645\u0627\u064A\u0643\u0631\u0648\u064A\u0641",
    subtitle: "Lower drawer + double oven + microwave bay",
    subtitleAr: "\u062F\u0631\u062C \u0633\u0641\u0644\u064A + \u0641\u0631\u0646\u064A\u0646 + \u062E\u0627\u0646\u0629 \u0645\u0627\u064A\u0643\u0631\u0648\u064A\u0641",
    type: "tall",
    defaultDims: [600, 2200, 580],
    quickWidths: [600, 650],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "tall-oven",
    build: (opts, settings) => makePresetCabinet(
      "tall",
      opts,
      { w: 600, h: 2200, d: 580, name: "Double Oven Tower", isKitchen: true, hasToeKick: true, hasFronts: true },
      settings,
      (bh, width, slideCm, finish) => {
        const drawerH = Math.round(bh * 0.16);
        const ovenH = Math.round(bh * 0.28);
        const microH = Math.round(bh * 0.2);
        const topH = Math.max(200, bh - drawerH - ovenH - microH);
        const doorType = width >= 550 ? "double" : "single";
        return [
          rowOf(drawerH, mkColumn({ drawers: drawerList([drawerH], slideCm) })),
          rowOf(ovenH, mkColumn()),
          rowOf(microH, mkColumn()),
          rowOf(topH, mkColumn({ shelves: 1, door: doorSpec(doorType, "mdf", finish, settings) }))
        ];
      }
    )
  },
  {
    id: "appliance-dishwasher",
    category: "appliance",
    name: "Dishwasher Enclosure",
    nameAr: "\u0628\u064A\u062A \u063A\u0633\u0627\u0644\u0629 \u0635\u062D\u0648\u0646",
    subtitle: "Open appliance bay + side gables",
    subtitleAr: "\u0641\u062A\u062D\u0629 \u063A\u0633\u0627\u0644\u0629 \u0635\u062D\u0648\u0646 \u0645\u0639 \u062C\u0648\u0627\u0646\u0628",
    type: "base",
    defaultDims: [600, 720, 560],
    quickWidths: [450, 600],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "dishwasher",
    build: (opts, settings) => makePresetCabinet(
      "base",
      opts,
      { w: 600, h: 720, d: 560, name: "Dishwasher Bay", isKitchen: true, hasToeKick: true, hasFronts: false },
      settings,
      (bh) => [rowOf(bh, mkColumn({ shelves: 0 }))]
    )
  },
  {
    id: "appliance-pullout-pantry",
    category: "appliance",
    name: "Pull-Out Pantry Tower",
    nameAr: "\u0628\u0631\u062C \u0633\u062D\u0628 \u0644\u0644\u0645\u0624\u0648\u0646\u0629",
    subtitle: "Tall slim storage with 4 inner trays",
    subtitleAr: "\u0648\u062D\u062F\u0629 \u062A\u062E\u0632\u064A\u0646 \u0631\u0641\u064A\u0639\u0629 \u0628\u0640 4 \u0633\u0644\u0627\u0644/\u0623\u062F\u0631\u0627\u062C",
    type: "tall",
    defaultDims: [400, 2100, 560],
    quickWidths: [300, 400, 450],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "tall-pantry",
    build: (opts, settings) => makePresetCabinet(
      "tall",
      opts,
      { w: 400, h: 2100, d: 560, name: "Pull-Out Pantry", isKitchen: true, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, slideCm, finish) => [
        rowOf(
          bh,
          mkColumn({
            shelves: 2,
            door: doorSpec("single", "mdf", finish, settings),
            drawers: drawerList(evenDrawerHeights(Math.min(720, Math.round(bh * 0.42)), 4), slideCm, { hidden: true, frontMdf: true })
          })
        )
      ]
    )
  },
  /* ================= CORNER & SLIDING WARDROBES (KHAZANA) ================= */
  {
    id: "wardrobe-corner",
    category: "wardrobe",
    name: "L-Corner Wardrobe",
    nameAr: "\u062F\u0648\u0644\u0627\u0628 \u0632\u0627\u0648\u064A\u0629 L",
    subtitle: "Full-height corner hanging + shelves",
    subtitleAr: "\u062E\u0632\u0627\u0646\u0629 \u0632\u0627\u0648\u064A\u0629 \u0643\u0627\u0645\u0644\u0629 \u0645\u0639 \u062A\u0639\u0644\u064A\u0642 \u0648\u0623\u0631\u0641\u0641",
    type: "cornerBase",
    defaultDims: [1e3, 2200, 1e3],
    quickWidths: [900, 1e3, 1100],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "wardrobe-corner",
    build: (opts, settings) => makePresetCabinet(
      "cornerBase",
      opts,
      { w: 1e3, h: 2200, d: 1e3, name: "Corner Wardrobe", isKitchen: false, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, _slideCm, finish) => [
        rowOf(
          bh,
          mkColumn({
            rail: "suits",
            railShelf: true,
            railShelfMode: "auto",
            shelves: 2,
            door: doorSpec("single", "mdf", finish, settings)
          })
        )
      ]
    )
  },
  {
    id: "wardrobe-sliding-2",
    category: "wardrobe",
    name: "2-Door Sliding Wardrobe",
    nameAr: "\u062F\u0648\u0644\u0627\u0628 \u0633\u062D\u0627\u0628 \u0628\u0627\u0628\u064A\u0646",
    subtitle: "2 wide bays \xB7 hanging + shelves + drawers",
    subtitleAr: "\u0641\u062A\u062D\u062A\u064A\u0646 \u0648\u0627\u0633\u0639\u062A\u064A\u0646 \xB7 \u062A\u0639\u0644\u064A\u0642 + \u0623\u0631\u0641\u0641 + \u0623\u062F\u0631\u0627\u062C",
    type: "tall",
    defaultDims: [1600, 2200, 620],
    quickWidths: [1400, 1600, 1800],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "wardrobe-sliding-2",
    build: (opts, settings) => makePresetCabinet(
      "tall",
      opts,
      { w: 1600, h: 2200, d: 620, name: "Sliding Wardrobe 2D", isKitchen: false, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, slideCm, finish, cabS) => {
        const bankH = Math.min(540, Math.round(bh * 0.28));
        return [
          rowOf(
            bh,
            mkColumn({
              rail: "suits",
              railShelf: true,
              railShelfMode: "auto",
              door: doorSpec("single", "mdf", finish, settings, "left")
            }),
            mkColumn({
              shelves: Math.max(3, recommendedShelves(bh - bankH, cabS)),
              splitter: true,
              door: doorSpec("single", "mdf", finish, settings, "right"),
              drawers: drawerList(evenDrawerHeights(bankH, 3), slideCm, { hidden: true, frontMdf: true })
            })
          )
        ];
      }
    )
  },
  {
    id: "wardrobe-sliding-3",
    category: "wardrobe",
    name: "3-Door Sliding Wardrobe",
    nameAr: "\u062F\u0648\u0644\u0627\u0628 \u0633\u062D\u0627\u0628 3 \u0623\u0628\u0648\u0627\u0628",
    subtitle: "3-bay master closet with rails & drawers",
    subtitleAr: "\u062E\u0632\u0627\u0646\u0629 \u0631\u0626\u064A\u0633\u064A\u0629 3 \u0641\u062A\u062D\u0627\u062A \u0645\u0639 \u062A\u0639\u0644\u064A\u0642 \u0648\u0623\u062F\u0631\u0627\u062C",
    type: "tall",
    defaultDims: [2400, 2200, 620],
    quickWidths: [2100, 2400, 2700],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "wardrobe-sliding-3",
    build: (opts, settings) => makePresetCabinet(
      "tall",
      opts,
      { w: 2400, h: 2200, d: 620, name: "Sliding Wardrobe 3D", isKitchen: false, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, slideCm, finish, cabS) => {
        const bankH = Math.min(540, Math.round(bh * 0.28));
        return [
          rowOf(
            bh,
            mkColumn({
              rail: "double",
              railShelf: true,
              railShelfMode: "auto",
              door: doorSpec("single", "mdf", finish, settings, "left")
            }),
            mkColumn({
              shelves: Math.max(3, recommendedShelves(bh - bankH, cabS)),
              splitter: true,
              door: doorSpec("single", "mdf", finish, settings, "left"),
              drawers: drawerList(evenDrawerHeights(bankH, 3), slideCm, { hidden: true, frontMdf: true })
            }),
            mkColumn({
              rail: "suits",
              railShelf: true,
              railShelfMode: "auto",
              door: doorSpec("single", "mdf", finish, settings, "right")
            })
          )
        ];
      }
    )
  },
  /* ================= BATHROOM & LAUNDRY (KHAZANA) ================= */
  {
    id: "bathroom-vanity-single",
    category: "bathroom",
    name: "Single Sink Vanity",
    nameAr: "\u0645\u063A\u0633\u0644\u0629 \u062D\u0645\u0627\u0645 \u0645\u0641\u0631\u062F\u0629",
    subtitle: "Wall-hung 2-drawer vanity cabinet",
    subtitleAr: "\u062E\u0632\u0627\u0646\u0629 \u0645\u063A\u0633\u0644\u0629 \u0645\u0639\u0644\u0651\u0642\u0629 \u0628\u062F\u0631\u062C\u064A\u0646",
    type: "custom",
    defaultDims: [800, 600, 480],
    quickWidths: [600, 750, 800, 900],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "vanity-single",
    build: (opts, settings) => makePresetCabinet(
      "custom",
      opts,
      { w: 800, h: 600, d: 480, name: "Single Vanity", isKitchen: false, hasToeKick: false, hasFronts: true },
      settings,
      (bh, _w, slideCm) => [
        rowOf(bh, mkColumn({ drawers: drawerList(evenDrawerHeights(bh, 2), slideCm) }))
      ]
    )
  },
  {
    id: "bathroom-vanity-double",
    category: "bathroom",
    name: "Double Sink Vanity",
    nameAr: "\u0645\u063A\u0633\u0644\u0629 \u062D\u0645\u0627\u0645 \u0645\u0632\u062F\u0648\u062C\u0629",
    subtitle: "2-bay wide vanity \xB7 4 soft-close drawers",
    subtitleAr: "\u0645\u063A\u0633\u0644\u0629 \u0639\u0631\u064A\u0636\u0629 \u0628\u0641\u062A\u062D\u062A\u064A\u0646 \u06484 \u0623\u062F\u0631\u0627\u062C",
    type: "custom",
    defaultDims: [1400, 600, 480],
    quickWidths: [1200, 1400, 1600],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "vanity-double",
    build: (opts, settings) => makePresetCabinet(
      "custom",
      opts,
      { w: 1400, h: 600, d: 480, name: "Double Vanity", isKitchen: false, hasToeKick: false, hasFronts: true },
      settings,
      (bh, _w, slideCm) => [
        rowOf(
          bh,
          mkColumn({ drawers: drawerList(evenDrawerHeights(bh, 2), slideCm) }),
          mkColumn({ drawers: drawerList(evenDrawerHeights(bh, 2), slideCm) })
        )
      ]
    )
  },
  {
    id: "bathroom-mirror-cabinet",
    category: "bathroom",
    name: "Mirror Medicine Cabinet",
    nameAr: "\u062E\u0632\u0627\u0646\u0629 \u0645\u0631\u0622\u0629 \u062D\u0645\u0627\u0645",
    subtitle: "Shallow wall unit \xB7 2 adjustable shelves",
    subtitleAr: "\u062E\u0632\u0627\u0646\u0629 \u062D\u0645\u0627\u0645 \u0639\u0644\u0648\u064A\u0629 \u0646\u062D\u064A\u0641\u0629 \xB7 \u0631\u0641\u064A\u0646",
    type: "wall",
    defaultDims: [800, 700, 160],
    quickWidths: [600, 800, 1e3, 1200],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "mirror-cab",
    build: (opts, settings) => makePresetCabinet(
      "wall",
      opts,
      { w: 800, h: 700, d: 160, name: "Mirror Cabinet", isKitchen: false, hasToeKick: false, hasFronts: true },
      settings,
      (bh, width, _slideCm, finish) => [
        rowOf(bh, mkColumn({ shelves: 2, door: doorSpec(width >= 550 ? "double" : "single", "mdf", finish, settings) }))
      ]
    )
  },
  {
    id: "bathroom-laundry-tower",
    category: "bathroom",
    name: "Washer / Dryer Tower",
    nameAr: "\u0628\u0631\u062C \u063A\u0633\u0627\u0644\u0629 \u0648\u0646\u0634\u0627\u0641\u0629",
    subtitle: "Open appliance stack + upper linen doors",
    subtitleAr: "\u0641\u062A\u062D\u0629 \u063A\u0633\u0627\u0644\u0629 \u0648\u0646\u0634\u0627\u0641\u0629 + \u062A\u062E\u0632\u064A\u0646 \u0639\u0644\u0648\u064A",
    type: "tall",
    defaultDims: [650, 2100, 650],
    quickWidths: [650, 700],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "laundry-tower",
    build: (opts, settings) => makePresetCabinet(
      "tall",
      opts,
      { w: 650, h: 2100, d: 650, name: "Laundry Tower", isKitchen: false, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, _slideCm, finish) => {
        const topH = Math.max(260, Math.round(bh * 0.2));
        const midH = Math.round((bh - topH) * 0.5);
        const botH = bh - topH - midH;
        return [
          rowOf(botH, mkColumn()),
          rowOf(midH, mkColumn()),
          rowOf(topH, mkColumn({ shelves: 1, door: doorSpec("double", "mdf", finish, settings) }))
        ];
      }
    )
  },
  /* ================= SHOE & ENTRYWAY (KHAZANA) ================= */
  {
    id: "shoe-tall-cabinet",
    category: "shoe",
    name: "Tall Shoe Cabinet",
    nameAr: "\u062E\u0632\u0627\u0646\u0629 \u0623\u062D\u0630\u064A\u0629 \u0637\u0648\u064A\u0644\u0629",
    subtitle: "7 sloped/flat shoe shelves + double doors",
    subtitleAr: "7 \u0623\u0631\u0641\u0641 \u0623\u062D\u0630\u064A\u0629 \u0645\u0639 \u0628\u0627\u0628\u064A\u0646",
    type: "tall",
    defaultDims: [800, 1950, 360],
    quickWidths: [600, 800, 1e3],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "shoe-tall",
    build: (opts, settings) => makePresetCabinet(
      "tall",
      opts,
      { w: 800, h: 1950, d: 360, name: "Tall Shoe Cabinet", isKitchen: false, hasToeKick: true, hasFronts: true },
      settings,
      (bh, width, _slideCm, finish) => [
        rowOf(bh, mkColumn({ shelves: 7, door: doorSpec(width >= 550 ? "double" : "single", "mdf", finish, settings) }))
      ]
    )
  },
  {
    id: "shoe-entry-bench",
    category: "shoe",
    name: "Entryway Shoe Bench",
    nameAr: "\u0645\u0642\u0639\u062F \u0645\u062F\u062E\u0644 \u0644\u0644\u0623\u062D\u0630\u064A\u0629",
    subtitle: "Low seating height \xB7 2 open cubby bays",
    subtitleAr: "\u0645\u0642\u0639\u062F \u0645\u0646\u062E\u0641\u0636 \u0645\u0639 \u0641\u062A\u062D\u062A\u064A\u0646 \u0644\u0644\u0623\u062D\u0630\u064A\u0629",
    type: "custom",
    defaultDims: [1e3, 460, 380],
    quickWidths: [800, 1e3, 1200],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "entry-bench",
    build: (opts, settings) => makePresetCabinet(
      "custom",
      opts,
      { w: 1e3, h: 460, d: 380, name: "Entry Bench", isKitchen: false, hasToeKick: true, hasFronts: false },
      settings,
      (bh) => [
        rowOf(bh, mkColumn({ shelves: 1 }), mkColumn({ shelves: 1 }))
      ]
    )
  },
  {
    id: "shoe-hall-tree",
    category: "shoe",
    name: "Hall Tree / Coat Closet",
    nameAr: "\u0648\u062D\u062F\u0629 \u0645\u062F\u062E\u0644 \u0648\u062A\u0639\u0644\u064A\u0642 \u0645\u0639\u0627\u0637\u0641",
    subtitle: "Lower shoe drawers + coat rail + top shelf",
    subtitleAr: "\u0623\u062F\u0631\u0627\u062C \u0633\u0641\u0644\u064A\u0629 + \u062A\u0639\u0644\u064A\u0642 \u0645\u0639\u0627\u0637\u0641 + \u0631\u0641 \u0639\u0644\u0648\u064A",
    type: "tall",
    defaultDims: [900, 2100, 420],
    quickWidths: [800, 900, 1200],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "coat-tree",
    build: (opts, settings) => makePresetCabinet(
      "tall",
      opts,
      { w: 900, h: 2100, d: 420, name: "Hall Tree", isKitchen: false, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, slideCm, finish) => {
        const benchH = Math.round(bh * 0.24);
        const midH = Math.round(bh * 0.58);
        const topH = Math.max(200, bh - benchH - midH);
        return [
          rowOf(benchH, mkColumn({ drawers: drawerList([benchH], slideCm) }), mkColumn({ drawers: drawerList([benchH], slideCm) })),
          rowOf(midH, mkColumn({ rail: "suits", railShelf: false })),
          rowOf(topH, mkColumn({ shelves: 0, door: doorSpec("double", "mdf", finish, settings) }))
        ];
      }
    )
  },
  /* ================= BEDROOM & DRESSING (KHAZANA) ================= */
  {
    id: "bedroom-nightstand",
    category: "bedroom",
    name: "Nightstand 2-Drawer",
    nameAr: "\u0643\u0648\u0645\u0648\u062F\u064A\u0646\u0627 \u0628\u062F\u0631\u062C\u064A\u0646",
    subtitle: "Compact bedside drawer table",
    subtitleAr: "\u0637\u0627\u0648\u0644\u0629 \u0633\u0631\u064A\u0631 \u062C\u0627\u0646\u0628\u064A\u0629 \u0645\u062F\u0645\u062C\u0629 \u0628\u062F\u0631\u062C\u064A\u0646",
    type: "custom",
    defaultDims: [500, 480, 420],
    quickWidths: [450, 500, 600],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "nightstand",
    build: (opts, settings) => makePresetCabinet(
      "custom",
      opts,
      { w: 500, h: 480, d: 420, name: "Nightstand", isKitchen: false, hasToeKick: false, hasFronts: true },
      settings,
      (bh, _w, slideCm) => [
        rowOf(bh, mkColumn({ drawers: drawerList(evenDrawerHeights(bh, 2), slideCm) }))
      ]
    )
  },
  {
    id: "bedroom-dresser-4",
    category: "bedroom",
    name: "Chest of Drawers (4D)",
    nameAr: "\u0634\u064A\u0641\u0648\u0646\u064A\u0631\u0629 4 \u0623\u062F\u0631\u0627\u062C",
    subtitle: "Wide bedroom dresser \xB7 4 deep drawers",
    subtitleAr: "\u0648\u062D\u062F\u0629 \u0623\u062F\u0631\u0627\u062C \u063A\u0631\u0641\u0629 \u0646\u0648\u0645 \xB7 4 \u0623\u062F\u0631\u0627\u062C \u0639\u0645\u064A\u0642\u0629",
    type: "custom",
    defaultDims: [900, 880, 480],
    quickWidths: [800, 900, 1e3, 1200],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "dresser-4",
    build: (opts, settings) => makePresetCabinet(
      "custom",
      opts,
      { w: 900, h: 880, d: 480, name: "Dresser 4D", isKitchen: false, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, slideCm) => [
        rowOf(bh, mkColumn({ drawers: drawerList(evenDrawerHeights(bh, 4), slideCm) }))
      ]
    )
  },
  {
    id: "bedroom-dressing-table",
    category: "bedroom",
    name: "Dressing Table / Vanity Desk",
    nameAr: "\u062A\u0633\u0631\u064A\u062D\u0629 \u063A\u0631\u0641\u0629 \u0646\u0648\u0645",
    subtitle: "2 side drawer pedestals + open kneehole",
    subtitleAr: "\u062F\u0631\u062C\u0627\u0646 \u062C\u0627\u0646\u0628\u064A\u0627\u0646 \u0645\u0639 \u0641\u0631\u0627\u063A \u062C\u0644\u0648\u0633 \u0648\u0633\u0637\u064A",
    type: "custom",
    defaultDims: [1100, 760, 480],
    quickWidths: [1e3, 1100, 1200, 1400],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "dressing-table",
    build: (opts, settings) => makePresetCabinet(
      "custom",
      opts,
      { w: 1100, h: 760, d: 480, name: "Dressing Table", isKitchen: false, hasToeKick: false, hasFronts: true },
      settings,
      (bh, _w, slideCm) => {
        const topH = Math.min(180, Math.round(bh * 0.24));
        const botH = bh - topH;
        return [
          rowOf(
            botH,
            mkColumn({ width: 320, drawers: drawerList(evenDrawerHeights(botH, 2), slideCm) }),
            mkColumn({ width: 0 })
          ),
          rowOf(
            topH,
            mkColumn({ drawers: drawerList([topH], slideCm) }),
            mkColumn({ drawers: drawerList([topH], slideCm) })
          )
        ];
      }
    )
  },
  /* ================= BOOKCASES & OFFICE (KHAZANA) ================= */
  {
    id: "office-bookcase-wide",
    category: "office",
    name: "Wide 4-Shelf Bookcase",
    nameAr: "\u0645\u0643\u062A\u0628\u0629 \u0639\u0631\u064A\u0636\u0629 4 \u0623\u0631\u0641\u0641",
    subtitle: "Double-bay open library shelving",
    subtitleAr: "\u0645\u0643\u062A\u0628\u0629 \u0645\u0641\u062A\u0648\u062D\u0629 \u0628\u0641\u062A\u062D\u062A\u064A\u0646 \u06484 \u0623\u0631\u0641\u0641",
    type: "custom",
    defaultDims: [1200, 1800, 320],
    quickWidths: [1e3, 1200, 1400],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "bookcase-tower",
    build: (opts, settings) => makePresetCabinet(
      "custom",
      opts,
      { w: 1200, h: 1800, d: 320, name: "Wide Bookcase", isKitchen: false, hasToeKick: true, hasFronts: false },
      settings,
      (bh) => [
        rowOf(bh, mkColumn({ shelves: 4 }), mkColumn({ shelves: 4 }))
      ]
    )
  },
  {
    id: "office-desk-pedestal",
    category: "office",
    name: "Office Desk Pedestal",
    nameAr: "\u0648\u062D\u062F\u0629 \u0623\u062F\u0631\u0627\u062C \u0645\u0643\u062A\u0628",
    subtitle: "3 compact filing & stationery drawers",
    subtitleAr: "3 \u0623\u062F\u0631\u0627\u062C \u0645\u062F\u0645\u062C\u0629 \u0644\u0644\u0645\u0644\u0641\u0627\u062A \u0648\u0627\u0644\u0642\u0631\u0637\u0627\u0633\u064A\u0629",
    type: "custom",
    defaultDims: [450, 700, 520],
    quickWidths: [400, 450, 500],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "desk-pedestal",
    build: (opts, settings) => makePresetCabinet(
      "custom",
      opts,
      { w: 450, h: 700, d: 520, name: "Desk Pedestal", isKitchen: false, hasToeKick: false, hasFronts: true },
      settings,
      (bh, _w, slideCm) => [
        rowOf(bh, mkColumn({ drawers: drawerList(proportionedKitchenDrawerHeights(bh, 3), slideCm) }))
      ]
    )
  },
  {
    id: "office-desk-unit",
    category: "office",
    name: "Home Office Desk Unit",
    nameAr: "\u0645\u0643\u062A\u0628 \u0645\u0646\u0632\u0644\u064A \u0645\u062A\u0643\u0627\u0645\u0644",
    subtitle: "Side drawer bay + wide legroom span",
    subtitleAr: "\u0648\u062D\u062F\u0629 \u0623\u062F\u0631\u0627\u062C \u062C\u0627\u0646\u0628\u064A\u0629 \u0645\u0639 \u0645\u0633\u0627\u062D\u0629 \u0639\u0645\u0644 \u0648\u0627\u0633\u0639\u0629",
    type: "custom",
    defaultDims: [1400, 750, 600],
    quickWidths: [1200, 1400, 1600],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "office-desk",
    build: (opts, settings) => makePresetCabinet(
      "custom",
      opts,
      { w: 1400, h: 750, d: 600, name: "Office Desk", isKitchen: false, hasToeKick: false, hasFronts: true },
      settings,
      (bh, _w, slideCm) => [
        rowOf(
          bh,
          mkColumn({ width: 0 }),
          mkColumn({ width: 420, drawers: drawerList(proportionedKitchenDrawerHeights(bh, 3), slideCm) })
        )
      ]
    )
  },
  {
    id: "office-credenza",
    category: "office",
    name: "Low Office Credenza",
    nameAr: "\u062E\u0632\u0627\u0646\u0629 \u0645\u0643\u062A\u0628 \u0645\u0646\u062E\u0641\u0636\u0629",
    subtitle: "Center drawers flanked by shelved doors",
    subtitleAr: "\u0623\u062F\u0631\u0627\u062C \u0648\u0633\u0637\u064A\u0629 \u0645\u0639 \u0623\u0628\u0648\u0627\u0628 \u062C\u0627\u0646\u0628\u064A\u0629 \u0648\u0623\u0631\u0641\u0641",
    type: "custom",
    defaultDims: [1500, 720, 440],
    quickWidths: [1200, 1500, 1800],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "office-credenza",
    build: (opts, settings) => makePresetCabinet(
      "custom",
      opts,
      { w: 1500, h: 720, d: 440, name: "Office Credenza", isKitchen: false, hasToeKick: true, hasFronts: true },
      settings,
      (bh, _w, slideCm, finish) => [
        rowOf(
          bh,
          mkColumn({ shelves: 1, door: doorSpec("single", "mdf", finish, settings, "left") }),
          mkColumn({ drawers: drawerList(evenDrawerHeights(bh, 3), slideCm) }),
          mkColumn({ shelves: 1, door: doorSpec("single", "mdf", finish, settings, "right") })
        )
      ]
    )
  }
];
function findCatalogPreset(id) {
  return CATALOG_PRESETS.find((p) => p.id === id);
}
function snapCabinetNextInRun(cab, existingCabinets, snapFlush = true) {
  const isWallType = cab.type === "wall" || cab.type === "openWall" || cab.type === "cornerWall";
  const gap = snapFlush ? 0 : 4;
  let floorRight = 0;
  let wallRight = 0;
  let cursor = 0;
  for (const c of existingCabinets) {
    const cx = c.plan?.x ?? c.layout?.x ?? cursor;
    const isWall = c.type === "wall" || c.type === "openWall" || c.type === "cornerWall";
    const right = cx + c.width;
    if (isWall) wallRight = Math.max(wallRight, right);
    else floorRight = Math.max(floorRight, right);
    cursor = Math.max(cursor + c.width + 4, right + 4);
  }
  const hasAnyWall = existingCabinets.some((c) => c.type === "wall" || c.type === "openWall" || c.type === "cornerWall");
  const hasAnyFloor = existingCabinets.some((c) => !(c.type === "wall" || c.type === "openWall" || c.type === "cornerWall"));
  const layoutX = Math.round(
    isWallType ? hasAnyWall ? wallRight + gap : 0 : hasAnyFloor ? floorRight + gap : 0
  );
  const layoutY = isWallType ? 1400 : 0;
  const planX = Math.round(
    isWallType ? hasAnyWall ? wallRight + gap : 0 : hasAnyFloor ? floorRight + gap : 0
  );
  return { layoutX, layoutY, planX, planZ: 0 };
}
function buildFromCatalogPreset(presetId, opts, existingCabinets, settings = DEFAULT_SETTINGS) {
  const preset = findCatalogPreset(presetId);
  if (!preset) return null;
  const cab = preset.build(opts, settings);
  const usedNames = existingCabinets.map((c) => c.name);
  if (usedNames.includes(cab.name)) {
    cab.name = nextCopyName(cab.name, usedNames);
  }
  return cab;
}

// src/lib/layout2d.ts
var okLayout = (l) => !!l && Number.isFinite(l.x) && Number.isFinite(l.y);
function layoutCabs(cabs) {
  const anyLayout = cabs.some((c) => okLayout(c.layout));
  if (!anyLayout) {
    let x = 0;
    return cabs.map((cab) => {
      const p = { cab, x, y: 0 };
      x += cab.width + 4;
      return p;
    });
  }
  const out = [];
  cabs.filter((c) => okLayout(c.layout)).forEach((c) => out.push({ cab: c, x: c.layout.x, y: c.layout.y }));
  const minX = out.length ? Math.min(...out.map((p) => p.x)) : 0;
  let cursor = out.length ? Math.max(...out.map((p) => p.x + p.cab.width)) + 4 : 0;
  cabs.filter((c) => !okLayout(c.layout)).forEach((cab) => {
    out.push({ cab, x: Math.max(cursor, minX), y: 0 });
    cursor += cab.width + 4;
  });
  return out;
}
function panelPositions(cabs, panels) {
  const pos = layoutCabs(cabs);
  const right = pos.length ? Math.max(...pos.map((p) => p.x + p.cab.width)) : 0;
  let cursor = right + 40;
  return panels.map((pn) => {
    if (okLayout(pn.layout)) return { pn, x: pn.layout.x, y: pn.layout.y };
    const out = { pn, x: cursor, y: 0 };
    cursor += Math.max(60, Number.isFinite(pn.w) ? pn.w : 60) + 30;
    return out;
  });
}

// src/lib/bomCosting.ts
function bomCostKey(category, item, unit) {
  const normalize = (value) => value.normalize("NFKC").replace(/[×]/g, "x").replace(/[—–]/g, "-").replace(/[·]/g, "-").replace(/\s+/g, " ").trim().toLowerCase();
  return JSON.stringify([normalize(category), normalize(item), normalize(unit)]);
}
function normalizeBomCurrency(value) {
  return typeof value === "string" && /^[a-z]{3}$/i.test(value.trim()) ? value.trim().toUpperCase() : "USD";
}
function formatBomMoney(amount, currency) {
  const code = normalizeBomCurrency(currency);
  const formatted = new Intl.NumberFormat(void 0, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount);
  return `${code} ${formatted}`;
}

// src/lib/labelTemplate.ts
var LABEL_FONT_STACK = '"Segoe UI", "Tahoma", "Noto Sans Arabic", "Dubai", "Arial", sans-serif';
var escH = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
var fmt = (n) => Math.round(n * 10) / 10;
var eF = (n) => Number.isFinite(n) ? n.toFixed(2) : "0.00";
var DICT = {
  sheet: { en: "SHT", ar: "\u0644\u0648\u062D" },
  part: { en: "PART", ar: "\u0642\u0637\u0639\u0629" },
  cutSize: { en: "Cut", ar: "\u0645\u0642\u0627\u0633 \u0627\u0644\u0642\u0635" },
  boardXY: { en: "Board XY", ar: "\u0627\u0644\u0645\u0648\u0642\u0639" },
  holes: { en: "HOLES", ar: "\u062B\u0642\u0648\u0628" },
  grainX: { en: "GRAIN X", ar: "\u0627\u062A\u062C\u0627\u0647 X" },
  grainY: { en: "GRAIN Y", ar: "\u0627\u062A\u062C\u0627\u0647 Y" },
  grainLocked: { en: "GRAIN LOCK", ar: "\u0627\u062A\u062C\u0627\u0647 \u0645\u0642\u0641\u0648\u0644" },
  freeRot: { en: "FREE ROT", ar: "\u062F\u0648\u0631\u0627\u0646 \u062D\u0631" },
  rot90: { en: "\u21BB90\xB0", ar: "\u21BB90\xB0" },
  noBanding: { en: "NO BANDING", ar: "\u0628\u062F\u0648\u0646 \u0634\u0631\u064A\u0637" },
  top: { en: "TOP", ar: "\u0639\u0644\u0648\u064A" },
  bot: { en: "BOT", ar: "\u0633\u0641\u0644\u064A" },
  lft: { en: "LFT", ar: "\u064A\u0633\u0627\u0631" },
  rgt: { en: "RGT", ar: "\u064A\u0645\u064A\u0646" },
  frontLeftOpp: { en: "FRONT: LEFT (opp Side L)", ar: "\u0627\u0644\u0623\u0645\u0627\u0645: \u064A\u0633\u0627\u0631 (\u0645\u0642\u0627\u0628\u0644 \u0627\u0644\u062C\u0646\u0628)" },
  frontRight: { en: "FRONT: RIGHT", ar: "\u0627\u0644\u0623\u0645\u0627\u0645: \u064A\u0645\u064A\u0646" },
  frontLeft: { en: "FRONT: LEFT", ar: "\u0627\u0644\u0623\u0645\u0627\u0645: \u064A\u0633\u0627\u0631" },
  frontTop: { en: "FRONT: TOP", ar: "\u0627\u0644\u0623\u0645\u0627\u0645: \u0639\u0644\u0648\u064A" },
  offcutTitle: { en: "OFFCUT REMNANT", ar: "\u0641\u0636\u0644\u0629 \u0642\u0627\u0628\u0644\u0629 \u0644\u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645" },
  reusableStock: { en: "REUSABLE STOCK", ar: "\u0645\u062E\u0632\u0648\u0646 \u0642\u0627\u0628\u0644 \u0644\u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645" },
  remnant: { en: "REMNANT", ar: "\u0641\u0636\u0644\u0629" },
  sheetOffset: { en: "Offset", ar: "\u0627\u0644\u0625\u0632\u0627\u062D\u0629" },
  storeUpright: { en: "Store upright \xB7 label face out", ar: "\u062A\u064F\u062D\u0641\u0638 \u0648\u0627\u0642\u0641\u0629 \xB7 \u0627\u0644\u0645\u0644\u0635\u0642 \u0644\u0644\u062E\u0627\u0631\u062C" },
  sheetMap: { en: "SHEET", ar: "\u062E\u0631\u064A\u0637\u0629 \u0627\u0644\u0644\u0648\u062D" }
};
function lblText(key, lang, sep = " / ") {
  const entry = DICT[key];
  if (lang === "ar") return entry.ar;
  if (lang === "both") return `${entry.en}${sep}${entry.ar}`;
  return entry.en;
}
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
  for (let r3 = 0; r3 < n; r3++) {
    for (let c = 0; c < n; c++) {
      const isFinder = c === 0 || r3 === n - 1;
      const isTiming = r3 === 0 && c % 2 === 0 || c === n - 1 && r3 % 2 === 0;
      const bitIndex = (r3 * n + c) % 31;
      const mix = (h1 >>> bitIndex % 16 ^ h2 >>> (bitIndex + 7) % 16 ^ r3 * 7 + c * 13) & 1;
      if (isFinder || isTiming || r3 > 0 && c > 0 && r3 < n - 1 && c < n - 1 && mix === 1) {
        rects += `<rect x="${eF(c * cell)}" y="${eF(r3 * cell)}" width="${eF(cell + 0.15)}" height="${eF(cell + 0.15)}" fill="#0f172a"/>`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${eF(size)}" height="${eF(size)}" viewBox="0 0 ${eF(size)} ${eF(size)}" shape-rendering="crispEdges">${rects}</svg>`;
}
function renderBandingDiagramSvg(w, h, band, boxW, boxH, showArrows, isDivOpp = false) {
  const pad = showArrows ? 11 : 4;
  const maxDrawW = Math.max(12, boxW - pad * 2);
  const maxDrawH = Math.max(12, boxH - pad * 2);
  const safeW = Math.max(1, w);
  const safeH = Math.max(1, h);
  const sc = Math.min(maxDrawW / safeW, maxDrawH / safeH);
  const pw = safeW * sc;
  const ph = safeH * sc;
  const rx = (boxW - pw) / 2;
  const ry = (boxH - ph) / 2;
  const cx = rx + pw / 2;
  const cy = ry + ph / 2;
  const arrowLen = Math.min(8.5, Math.max(5.5, pad - 2));
  const head = 3.2;
  const parts = [
    `<rect x="${eF(rx)}" y="${eF(ry)}" width="${eF(pw)}" height="${eF(ph)}" fill="#f8fafc" stroke="#0f172a" stroke-width="1.15"/>`
  ];
  if (band.top) {
    parts.push(`<line x1="${eF(rx)}" y1="${eF(ry)}" x2="${eF(rx + pw)}" y2="${eF(ry)}" stroke="#dc2626" stroke-width="2.6" stroke-linecap="square"/>`);
    if (showArrows) {
      const tipY = ry - 1.2;
      const tailY = Math.max(1, tipY - arrowLen);
      parts.push(
        `<line x1="${eF(cx)}" y1="${eF(tailY)}" x2="${eF(cx)}" y2="${eF(tipY - 1.6)}" stroke="#dc2626" stroke-width="1.5"/>`,
        `<polygon points="${eF(cx)},${eF(tipY)} ${eF(cx - head)},${eF(tipY - head - 0.8)} ${eF(cx + head)},${eF(tipY - head - 0.8)}" fill="#dc2626"/>`
      );
    }
  }
  if (band.bottom) {
    parts.push(`<line x1="${eF(rx)}" y1="${eF(ry + ph)}" x2="${eF(rx + pw)}" y2="${eF(ry + ph)}" stroke="#dc2626" stroke-width="2.6" stroke-linecap="square"/>`);
    if (showArrows) {
      const tipY = ry + ph + 1.2;
      const tailY = Math.min(boxH - 1, tipY + arrowLen);
      parts.push(
        `<line x1="${eF(cx)}" y1="${eF(tailY)}" x2="${eF(cx)}" y2="${eF(tipY + 1.6)}" stroke="#dc2626" stroke-width="1.5"/>`,
        `<polygon points="${eF(cx)},${eF(tipY)} ${eF(cx - head)},${eF(tipY + head + 0.8)} ${eF(cx + head)},${eF(tipY + head + 0.8)}" fill="#dc2626"/>`
      );
    }
  }
  if (band.left) {
    const col = isDivOpp ? "#0284c7" : "#0284c7";
    parts.push(`<line x1="${eF(rx)}" y1="${eF(ry)}" x2="${eF(rx)}" y2="${eF(ry + ph)}" stroke="${col}" stroke-width="2.6" stroke-linecap="square"/>`);
    if (showArrows) {
      const tipX = rx - 1.2;
      const tailX = Math.max(1, tipX - arrowLen);
      parts.push(
        `<line x1="${eF(tailX)}" y1="${eF(cy)}" x2="${eF(tipX - 1.6)}" y2="${eF(cy)}" stroke="${col}" stroke-width="1.5"/>`,
        `<polygon points="${eF(tipX)},${eF(cy)} ${eF(tipX - head - 0.8)},${eF(cy - head)} ${eF(tipX - head - 0.8)},${eF(cy + head)}" fill="${col}"/>`
      );
    }
  }
  if (band.right) {
    parts.push(`<line x1="${eF(rx + pw)}" y1="${eF(ry)}" x2="${eF(rx + pw)}" y2="${eF(ry + ph)}" stroke="#0284c7" stroke-width="2.6" stroke-linecap="square"/>`);
    if (showArrows) {
      const tipX = rx + pw + 1.2;
      const tailX = Math.min(boxW - 1, tipX + arrowLen);
      parts.push(
        `<line x1="${eF(tailX)}" y1="${eF(cy)}" x2="${eF(tipX + 1.6)}" y2="${eF(cy)}" stroke="#0284c7" stroke-width="1.5"/>`,
        `<polygon points="${eF(tipX)},${eF(cy)} ${eF(tipX + head + 0.8)},${eF(cy - head)} ${eF(tipX + head + 0.8)},${eF(cy + head)}" fill="#0284c7"/>`
      );
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${eF(boxW)}" height="${eF(boxH)}" viewBox="0 0 ${eF(boxW)} ${eF(boxH)}" class="band-svg">${parts.join("")}</svg>`;
}
function renderSheetMiniMapSvg(sheet, highlightIndex, marginMm, maxBoxW, maxBoxH, opts) {
  const sw = Math.max(100, sheet.sheetW || 1220);
  const sh = Math.max(100, sheet.sheetH || 2440);
  const labelSpace = opts.showSheetNumber ? 9 : 0;
  const availW = Math.max(14, maxBoxW - 2);
  const availH = Math.max(14, maxBoxH - labelSpace - 2);
  const sc = Math.min(availW / sw, availH / sh);
  const drawW = sw * sc;
  const drawH = sh * sc;
  const ox = (maxBoxW - drawW) / 2;
  const oy = labelSpace + (availH - drawH) / 2;
  const m = Math.max(0, marginMm);
  const mPx = m * sc;
  const els = [];
  if (opts.showSheetNumber) {
    const shtLabel = opts.lang === "ar" ? `\u0644\u0648\u062D #${sheet.index + 1}` : `#${sheet.index + 1}`;
    els.push(
      `<text x="${eF(maxBoxW / 2)}" y="6.8" text-anchor="middle" font-size="6.2" font-weight="800" fill="#0f172a" font-family="${escH(LABEL_FONT_STACK)}">${escH(shtLabel)}</text>`
    );
  }
  els.push(
    `<rect x="${eF(ox)}" y="${eF(oy)}" width="${eF(drawW)}" height="${eF(drawH)}" fill="#ffffff" stroke="#0f172a" stroke-width="1"/>`
  );
  if (opts.showMargins && m > 0 && drawW > mPx * 2 + 2 && drawH > mPx * 2 + 2) {
    els.push(
      `<rect x="${eF(ox + mPx)}" y="${eF(oy + mPx)}" width="${eF(drawW - mPx * 2)}" height="${eF(drawH - mPx * 2)}" fill="none" stroke="#64748b" stroke-width="0.65" stroke-dasharray="2.4,1.8"/>`
    );
  }
  sheet.placed.forEach((pp, idx) => {
    if (idx === highlightIndex) return;
    const x = ox + (m + pp.x) * sc;
    const y = oy + drawH - (m + pp.y + pp.h) * sc;
    const pw = Math.max(0.8, pp.w * sc);
    const ph = Math.max(0.8, pp.h * sc);
    els.push(
      `<rect x="${eF(x)}" y="${eF(y)}" width="${eF(pw)}" height="${eF(ph)}" fill="#f1f5f9" stroke="#94a3b8" stroke-width="0.55"/>`
    );
  });
  if (opts.highlightOffcutIndex != null && sheet.offcuts[opts.highlightOffcutIndex]) {
    const o = sheet.offcuts[opts.highlightOffcutIndex];
    const x = ox + (m + o.x) * sc;
    const y = oy + drawH - (m + o.y + o.h) * sc;
    const pw = Math.max(1.5, o.w * sc);
    const ph = Math.max(1.5, o.h * sc);
    els.push(
      `<rect x="${eF(x)}" y="${eF(y)}" width="${eF(pw)}" height="${eF(ph)}" fill="#000000" stroke="#000000" stroke-width="0.9"/>`
    );
  }
  if (highlightIndex >= 0 && sheet.placed[highlightIndex]) {
    const pp = sheet.placed[highlightIndex];
    const x = ox + (m + pp.x) * sc;
    const y = oy + drawH - (m + pp.y + pp.h) * sc;
    const pw = Math.max(1.4, pp.w * sc);
    const ph = Math.max(1.4, pp.h * sc);
    els.push(
      `<rect x="${eF(x)}" y="${eF(y)}" width="${eF(pw)}" height="${eF(ph)}" fill="#000000" stroke="#000000" stroke-width="0.8"/>`
    );
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${eF(maxBoxW)}" height="${eF(maxBoxH)}" viewBox="0 0 ${eF(maxBoxW)} ${eF(maxBoxH)}" class="sheet-map-svg">${els.join("")}</svg>`;
}
function getCardMetrics(tpl) {
  const MM_TO_PX = 3.7795;
  const innerWpx = Math.max(80, (tpl.widthMm - tpl.paddingMm * 2) * MM_TO_PX);
  const innerHpx = Math.max(60, (tpl.heightMm - tpl.paddingMm * 2) * MM_TO_PX);
  const sidePct = Math.min(64, Math.max(24, tpl.sideColumnPercent ?? 40));
  const sideWpx = Math.max(48, innerWpx * sidePct / 100);
  const qrScale = tpl.qrScale ?? 1;
  const bandScale = tpl.bandingScale ?? 1;
  const mapScale = tpl.sheetMapScale ?? 1.35;
  const scale = Math.min(1.65, Math.max(0.65, Math.min(tpl.widthMm / 80, tpl.heightMm / 50))) * tpl.fontScale;
  const qrSize = Math.round(Math.min(innerHpx * 0.72, Math.max(18, Math.min(52, tpl.heightMm * 0.62) * qrScale)));
  const hasBothSide = tpl.fields.sheetMap && tpl.fields.bandingDiagram;
  const mapBaseH = hasBothSide ? innerHpx * 0.58 : innerHpx * 0.94;
  const bandBaseH = hasBothSide ? innerHpx * 0.36 : innerHpx * 0.82;
  const mapW = Math.round(Math.min(innerWpx * 0.68, Math.max(28, sideWpx * 0.96 * Math.min(1.4, mapScale))));
  const mapH = Math.round(Math.min(innerHpx * 0.98, Math.max(28, mapBaseH * Math.min(1.75, mapScale))));
  const diagW = Math.round(Math.min(innerWpx * 0.66, Math.max(28, sideWpx * 0.94 * Math.min(1.35, bandScale))));
  const diagH = Math.round(Math.min(innerHpx * 0.85, Math.max(24, bandBaseH * Math.min(1.75, bandScale))));
  return { scale, qrSize, diagW, diagH, mapW, mapH, sidePct };
}
function renderPartLabelCardHtml(input, tplIn) {
  const tpl = resolveLabelTemplate(tplIn);
  const f = tpl.fields;
  const lang = tpl.language;
  const isRtl = lang === "ar";
  const dirAttr = isRtl ? ' dir="rtl"' : ' dir="ltr"';
  const { p, rotated, sheet } = { p: input.part, rotated: Boolean(input.rotated), sheet: input.sheet };
  const { qrSize, diagW, diagH, mapW, mapH } = getCardMetrics(tpl);
  const physBand = rotated ? { top: p.band.left, right: p.band.top, bottom: p.band.right, left: p.band.bottom } : { top: p.band.top, right: p.band.right, bottom: p.band.bottom, left: p.band.left };
  const isDivOpp = /vertical divider|sub col divider/i.test(p.name) && (!!p.band.left && !p.band.right || !!p.band.top && !p.band.bottom);
  const frontTagStr = isDivOpp ? lblText("frontLeftOpp", lang) : /side panel L/i.test(p.name) ? lblText("frontRight", lang) : /side panel R/i.test(p.name) ? lblText("frontLeft", lang) : p.band.top ? lblText("frontTop", lang) : "";
  const headerBits = [];
  if (f.sheetNo && input.sheetNo != null) {
    headerBits.push(`${lblText("sheet", lang, "/")} #${input.sheetNo}`);
  }
  if (f.partNo) {
    headerBits.push(`#${escH(String(input.partNo))}`);
  }
  if (f.projectName && input.projectName?.trim()) {
    headerBits.push(`<span dir="auto">${escH(input.projectName.trim())}</span>`);
  }
  if (f.cabinetName && p.cabName) {
    headerBits.push(`<span dir="auto">${escH(p.cabName)}</span>`);
  }
  const groupBadgeText = (p.groupName || "").trim();
  const groupBadgeHtml = f.groupName !== false && groupBadgeText ? `<span class="lbl-group-pill" dir="auto">${escH(groupBadgeText)}</span>` : "";
  const typeBannerText = (input.cabinetTypeLabel || "").trim();
  const typeBannerHtml = f.cabinetName && typeBannerText ? `<span class="lbl-type-pill" dir="ltr">${escH(typeBannerText.toUpperCase())}</span>` : "";
  const bitBannerText = (input.cutBitLabel || "").trim();
  const bitBannerHtml = bitBannerText ? `<span class="lbl-bit-pill${/6/.test(bitBannerText) ? " is-6mm" : ""}" dir="ltr">${escH(bitBannerText)}</span>` : "";
  const grainAxis = sheet ? grainAxisOnSheet(p, rotated) : p.grain ? "X" : "none";
  const grainText = grainAxis === "X" ? `\u2192 ${lblText("grainX", lang)}` : grainAxis === "Y" ? `\u2191 ${lblText("grainY", lang)}` : p.grain ? lblText("grainLocked", lang) : lblText("freeRot", lang);
  const edgesHtml = [
    physBand.top ? `<span class="lbl-edge lbl-edge-h">\u2193 ${lblText("top", lang, "/")}</span>` : "",
    physBand.bottom ? `<span class="lbl-edge lbl-edge-h">\u2191 ${lblText("bot", lang, "/")}</span>` : "",
    physBand.left ? `<span class="lbl-edge lbl-edge-v">\u2192 ${lblText("lft", lang, "/")}</span>` : "",
    physBand.right ? `<span class="lbl-edge lbl-edge-v">\u2190 ${lblText("rgt", lang, "/")}</span>` : ""
  ].join("");
  const qrSvg = f.qrCode ? `<div class="lbl-qr">${renderPartMatrixSvg(
    `S${input.sheetNo ?? 0}|#${input.partNo}|${p.cabName}|${p.name}|${input.cutW ?? p.w}x${input.cutH ?? p.h}|${input.boardX ?? 0},${input.boardY ?? 0}`,
    qrSize
  )}</div>` : "";
  const metaItems = [];
  if (f.grain) metaItems.push(`<span class="lbl-tag${grainAxis !== "none" || p.grain ? " g" : ""}">${grainText}</span>`);
  if (f.holeCount && p.holes.length > 0) metaItems.push(`<span class="lbl-tag h"><span dir="ltr">${p.holes.length}</span> ${lblText("holes", lang, "/")}</span>`);
  if (f.frontTag && frontTagStr) metaItems.push(`<span class="lbl-tag f">${escH(frontTagStr)}</span>`);
  const hasSheetMap = f.sheetMap && sheet && input.sheetPlacedIndex != null && input.sheetPlacedIndex >= 0;
  const sheetMapSvg = hasSheetMap ? renderSheetMiniMapSvg(sheet, input.sheetPlacedIndex, input.marginMm ?? 10, mapW, mapH, {
    showMargins: f.sheetMapMargins,
    showSheetNumber: f.sheetMapSheetNumber,
    lang
  }) : "";
  const bandingSvg = f.bandingDiagram ? renderBandingDiagramSvg(input.cutW ?? p.w, input.cutH ?? p.h, physBand, diagW, diagH, f.bandingArrows, isDivOpp) : "";
  const customHeaderHtml = f.customHeader && tpl.customHeader.trim() ? `<div class="lbl-custom-hdr" dir="auto">${escH(tpl.customHeader.trim())}</div>` : "";
  const customNameHtml = f.customName && tpl.customName.trim() ? `<div class="lbl-custom-name" dir="auto">${escH(tpl.customName.trim())}</div>` : "";
  const customFooterHtml = f.customFooter && tpl.customFooter.trim() ? `<div class="lbl-custom-ftr" dir="auto">${escH(tpl.customFooter.trim())}</div>` : "";
  const coordParts = [];
  if (f.boardXY && input.boardX != null && input.boardY != null) {
    coordParts.push(`${lblText("boardXY", lang, "/")}: <b dir="ltr">${fmt(input.boardX)}, ${fmt(input.boardY)} mm</b>`);
  }
  if (f.cutSize && input.cutW != null && input.cutH != null) {
    coordParts.push(`${lblText("cutSize", lang, "/")}: <b dir="ltr">${fmt(input.cutW)}\xD7${fmt(input.cutH)}</b>`);
  }
  const hasSideCol = Boolean(sheetMapSvg || bandingSvg);
  const sideColHtml = hasSideCol ? `<div class="lbl-side-col">
        ${sheetMapSvg ? `<div class="lbl-map-wrap">${sheetMapSvg}</div>` : ""}
        ${bandingSvg ? `<div class="lbl-band-wrap">${bandingSvg}</div>` : ""}
      </div>` : "";
  return `<div class="lbl-card${isRtl ? " is-rtl" : ""}${tpl.showBorder ? "" : " no-border"}${hasSideCol ? " has-side-col" : ""}"${dirAttr}>
  <div class="lbl-main-col">
    ${customHeaderHtml}
    <div class="lbl-top">
      <div class="lbl-head-info">
        ${headerBits.length || typeBannerHtml || bitBannerHtml || groupBadgeHtml ? `<div class="lbl-hd-row">${groupBadgeHtml}${typeBannerHtml}${bitBannerHtml}${headerBits.length ? `<div class="lbl-hd">${headerBits.join(' <span class="sep">\xB7</span> ')}</div>` : ""}</div>` : ""}
        ${f.partName ? `<div class="lbl-nm" dir="auto">${escH(p.name)}${input.qtyTag ? ` <span dir="ltr">${escH(input.qtyTag)}</span>` : ""}${f.rotation && rotated ? ` <span class="lbl-rot" dir="ltr">${lblText("rot90", lang)}</span>` : ""}</div>` : ""}
        ${customNameHtml}
      </div>
      ${qrSvg}
    </div>
    ${f.dimensions || f.material ? `<div class="lbl-dm">${f.dimensions ? `<span class="lbl-num" dir="ltr">${fmt(p.w)} \xD7 ${fmt(p.h)} \xD7 ${p.thickness}mm</span>` : ""}${f.material ? ` <span class="lbl-mat" dir="auto">(${escH(input.materialLabel)})</span>` : ""}</div>` : ""}
    ${coordParts.length ? `<div class="lbl-coords">${coordParts.join(' <span class="sep">\xB7</span> ')}</div>` : ""}
    ${metaItems.length ? `<div class="lbl-meta">${metaItems.join(' <span class="sep">\xB7</span> ')}</div>` : ""}
    <div class="lbl-bottom">
      <div class="lbl-band-col">
        ${f.bandingText ? `<div class="lbl-edges">${edgesHtml || `<span class="lbl-edge off">${lblText("noBanding", lang)}</span>`}</div>` : ""}
        ${customFooterHtml}
      </div>
    </div>
  </div>
  ${sideColHtml}
</div>`;
}
function buildLabelPrintCss(tplIn) {
  const tpl = resolveLabelTemplate(tplIn);
  const { scale, sidePct } = getCardMetrics(tpl);
  const fz = (pt) => `${(pt * scale).toFixed(2)}pt`;
  return `
  @page { margin: 5mm; size: auto; }
  * { box-sizing: border-box; }
  body { font-family: ${LABEL_FONT_STACK}; color: #0f172a; margin: 0; padding: 3mm; background: #fff; }
  .lbl-hdr { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1.5px solid #0f172a; padding-bottom: 1.8mm; margin-bottom: 2.5mm; font-size: 8.5pt; }
  .lbl-section { margin: 3mm 0 1.5mm; font-size: 8pt; font-weight: 700; letter-spacing: .04em; color: #334155; }
  .lbl-grid { display: flex; flex-wrap: wrap; gap: ${tpl.gapMm}mm; align-items: flex-start; }
  .lbl-card {
    display: inline-flex; flex-direction: row; align-items: stretch; gap: 1.6mm;
    width: ${tpl.widthMm}mm; height: ${tpl.heightMm}mm;
    padding: ${tpl.paddingMm}mm;
    border: 1.2px solid #0f172a; border-radius: ${tpl.borderRadiusMm}mm;
    background: #fff; color: #0f172a; overflow: hidden; page-break-inside: avoid; break-inside: avoid;
    font-family: ${LABEL_FONT_STACK}; line-height: 1.18; vertical-align: top;
  }
  .lbl-card.no-border { border-color: transparent; }
  .lbl-card.lbl-offcut { border-color: #059669; background: #f0fdf4; }
  .lbl-main-col { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; }
  .lbl-side-col {
    flex: 0 0 ${sidePct.toFixed(1)}%; width: ${sidePct.toFixed(1)}%; min-width: 0;
    display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 1mm;
    border-inline-start: 0.7px solid #cbd5e1; padding-inline-start: 1.2mm; overflow: hidden;
  }
  .lbl-map-wrap { flex: 1 1 auto; width: 100%; min-height: 0; display: flex; align-items: center; justify-content: center; line-height: 0; }
  .lbl-band-wrap { flex: 0 0 auto; width: 100%; display: flex; align-items: center; justify-content: center; line-height: 0; }
  .lbl-map-wrap svg, .lbl-band-wrap svg { max-width: 100%; max-height: 100%; width: auto; height: auto; display: block; }
  .lbl-custom-hdr { font-size: ${fz(6.3)}; font-weight: 700; color: #0f172a; border-bottom: 0.7px solid #cbd5e1; padding-bottom: 0.4mm; margin-bottom: 0.4mm; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .lbl-custom-name { font-size: ${fz(6.6)}; font-weight: 600; color: #0369a1; margin-top: 0.3mm; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .lbl-custom-ftr { font-size: ${fz(5.6)}; color: #475569; margin-top: 0.4mm; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .lbl-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 1.4mm; min-width: 0; }
  .lbl-head-info { flex: 1; min-width: 0; }
  .lbl-qr { flex: none; border: 0.7px solid #cbd5e1; padding: 0.5mm; background: #fff; line-height: 0; }
  .lbl-hd-row { display: flex; flex-wrap: wrap; align-items: center; gap: 1.0mm; min-width: 0; margin-bottom: 0.35mm; }
  .lbl-group-pill { flex: none; display: inline-block; padding: 0.35mm 1.15mm; border: 0.9px solid #0284c7; border-radius: 0.8mm; background: #e0f2fe; color: #075985; font-size: ${fz(6.3)}; font-weight: 800; letter-spacing: 0.03em; line-height: 1.05; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lbl-type-pill { flex: none; display: inline-block; padding: 0.35mm 1.25mm; border: 0.9px solid #0f172a; border-radius: 0.8mm; background: #0f172a; color: #ffffff; font-size: ${fz(6.8)}; font-weight: 800; letter-spacing: 0.05em; line-height: 1.05; }
  .lbl-bit-pill { flex: none; display: inline-block; padding: 0.35mm 1.1mm; border: 0.9px solid #b45309; border-radius: 0.8mm; background: #fffbeb; color: #78350f; font-size: ${fz(6.4)}; font-weight: 800; letter-spacing: 0.03em; line-height: 1.05; }
  .lbl-bit-pill.is-6mm { border-color: #0f766e; background: #f0fdfa; color: #115e59; }
  .lbl-hd { flex: 1; min-width: 0; font-size: ${fz(6.1)}; color: #475569; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .lbl-offcut-hd { color: #047857; }
  .lbl-nm { font-size: ${fz(9)}; font-weight: 800; color: #0f172a; margin-top: 0.3mm; line-height: 1.12; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lbl-rot { font-size: ${fz(6.8)}; color: #0284c7; font-weight: 800; }
  .lbl-dm { font-size: ${fz(7.8)}; font-weight: 700; margin-top: 0.35mm; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .lbl-num { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-variant-numeric: tabular-nums; font-weight: 800; unicode-bidi: isolate; }
  .lbl-mat { font-size: ${fz(6.2)}; color: #475569; font-weight: 500; }
  .lbl-coords { font-size: ${fz(5.9)}; color: #334155; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .lbl-meta { font-size: ${fz(5.7)}; font-weight: 700; color: #1e293b; display: flex; flex-wrap: wrap; align-items: center; gap: 0.7mm; margin-top: 0.25mm; }
  .lbl-tag.g { color: #92400e; }
  .lbl-tag.h { color: #075985; }
  .lbl-tag.f { color: #1d4ed8; }
  .sep { color: #94a3b8; font-weight: 400; }
  .lbl-bottom { display: flex; align-items: flex-end; justify-content: space-between; gap: 1mm; margin-top: auto; }
  .lbl-band-col { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: flex-end; }
  .lbl-edges { display: flex; flex-wrap: wrap; gap: 0.7mm; align-items: center; }
  .lbl-edge { font-size: ${fz(5.7)}; font-weight: 800; color: #0f172a; white-space: nowrap; }
  .lbl-edge-h { color: #b91c1c; }
  .lbl-edge-v { color: #0369a1; }
  .lbl-edge.off { color: #64748b; font-weight: 600; }
  .band-svg, .sheet-map-svg { display: block; flex: none; }
  @media print { body { padding: 0; } .lbl-hdr { break-after: avoid; } }
  `;
}
function buildNestLookupByPart(groups) {
  const map = /* @__PURE__ */ new Map();
  const keyOf = (p) => `${p.cabId}|${p.name}|${Math.round(p.w * 10)}x${Math.round(p.h * 10)}|${p.material}`;
  groups.forEach((g) => {
    g.sheets.forEach((s) => {
      s.placed.forEach((pp, placedIndex) => {
        const k = keyOf(pp.part);
        const list = map.get(k) ?? [];
        list.push({ sheet: s, placedIndex, pp });
        map.set(k, list);
      });
    });
  });
  return map;
}
function buildLabelDocumentHtml(title, bodyHtml, tplIn, project) {
  const tpl = resolveLabelTemplate(tplIn);
  const css = buildLabelPrintCss(tpl);
  const dir = tpl.language === "ar" ? "rtl" : "ltr";
  const projLine = project?.name?.trim() ? ` \xB7 ${escH(project.name.trim())}` : "";
  return `<!doctype html><html dir="${dir}"><head><meta charset="utf-8"><title>${escH(title)}${projLine}</title><style>${css}</style></head><body>${bodyHtml}<script>window.onload=()=>window.print()</script></body></html>`;
}

// src/lib/workshopTypes.ts
var WORKSHOP_TYPE_MAP = {
  base: {
    type: "base",
    label: "Bottom",
    printLabel: "BOTTOM",
    group: "bottom",
    tip: "Standard floor-standing bottom cabinet with toe kick.",
    badgeClass: "bg-amber-100/90 text-amber-950 border-amber-300/90 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/35",
    canvasBg: "#fef3c7",
    canvasFg: "#78350f"
  },
  doorBase: {
    type: "doorBase",
    label: "Bottom (Doors)",
    printLabel: "BOTTOM \xB7 DOORS",
    group: "bottom",
    tip: "Floor-standing bottom cabinet with double doors and shelf.",
    badgeClass: "bg-amber-100/90 text-amber-950 border-amber-300/90 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/35",
    canvasBg: "#fef3c7",
    canvasFg: "#78350f"
  },
  baseDoorFixed: {
    type: "baseDoorFixed",
    label: "Bottom (Door + Fixed)",
    printLabel: "BOTTOM \xB7 FIXED",
    group: "bottom",
    tip: "Bottom cabinet with a hinged door above a fixed panel.",
    badgeClass: "bg-amber-100/90 text-amber-950 border-amber-300/90 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/35",
    canvasBg: "#fef3c7",
    canvasFg: "#78350f"
  },
  cooktopBase: {
    type: "cooktopBase",
    label: "Cooktop",
    printLabel: "COOKTOP",
    group: "bottom",
    tip: "Bottom drawer unit built to sit below a stove or cooktop.",
    badgeClass: "bg-orange-100/90 text-orange-950 border-orange-300/90 dark:bg-orange-500/20 dark:text-orange-200 dark:border-orange-400/35",
    canvasBg: "#ffedd5",
    canvasFg: "#7c2d12"
  },
  sinkBase: {
    type: "sinkBase",
    label: "Sink",
    printLabel: "SINK",
    group: "sink",
    tip: "Bottom sink cabinet with open interior for plumbing.",
    badgeClass: "bg-cyan-100/90 text-cyan-950 border-cyan-300/90 dark:bg-cyan-500/20 dark:text-cyan-200 dark:border-cyan-400/35",
    canvasBg: "#cffafe",
    canvasFg: "#164e63"
  },
  wall: {
    type: "wall",
    label: "Top",
    printLabel: "TOP",
    group: "top",
    tip: "Wall-hung upper cabinet with no toe kick.",
    badgeClass: "bg-sky-100/90 text-sky-950 border-sky-300/90 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-400/35",
    canvasBg: "#e0f2fe",
    canvasFg: "#0c4a6e"
  },
  openWall: {
    type: "openWall",
    label: "Top (Open Shelf)",
    printLabel: "TOP \xB7 OPEN",
    group: "top",
    tip: "Wall-hung top cabinet with open shelves and no doors.",
    badgeClass: "bg-sky-100/90 text-sky-950 border-sky-300/90 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-400/35",
    canvasBg: "#e0f2fe",
    canvasFg: "#0c4a6e"
  },
  tall: {
    type: "tall",
    label: "Tall",
    printLabel: "TALL",
    group: "tall",
    tip: "Full-height pantry or built-in oven tower cabinet.",
    badgeClass: "bg-violet-100/90 text-violet-950 border-violet-300/90 dark:bg-violet-500/20 dark:text-violet-200 dark:border-violet-400/35",
    canvasBg: "#ede9fe",
    canvasFg: "#4c1d95"
  },
  fridgeHousing: {
    type: "fridgeHousing",
    label: "Fridge",
    printLabel: "FRIDGE",
    group: "tall",
    tip: "Full-height refrigerator enclosure with top storage.",
    badgeClass: "bg-violet-100/90 text-violet-950 border-violet-300/90 dark:bg-violet-500/20 dark:text-violet-200 dark:border-violet-400/35",
    canvasBg: "#ede9fe",
    canvasFg: "#4c1d95"
  },
  cornerBase: {
    type: "cornerBase",
    label: "Corner Bottom",
    printLabel: "CORNER BOTTOM",
    group: "corner",
    tip: "5-sided floor-standing corner cabinet.",
    badgeClass: "bg-teal-100/90 text-teal-950 border-teal-300/90 dark:bg-teal-500/20 dark:text-teal-200 dark:border-teal-400/35",
    canvasBg: "#ccfbf1",
    canvasFg: "#134e4a"
  },
  cornerWall: {
    type: "cornerWall",
    label: "Corner Top",
    printLabel: "CORNER TOP",
    group: "corner",
    tip: "5-sided wall-hung corner cabinet.",
    badgeClass: "bg-teal-100/90 text-teal-950 border-teal-300/90 dark:bg-teal-500/20 dark:text-teal-200 dark:border-teal-400/35",
    canvasBg: "#ccfbf1",
    canvasFg: "#134e4a"
  },
  L: {
    type: "L",
    label: "L-Notch",
    printLabel: "L-NOTCH",
    group: "specialty",
    tip: "Cabinet with top-front notched sides (L-profile handle channel).",
    badgeClass: "bg-stone-200/90 text-stone-900 border-stone-300 dark:bg-stone-700/60 dark:text-stone-200 dark:border-stone-500/40",
    canvasBg: "#e7e5e4",
    canvasFg: "#292524"
  },
  C: {
    type: "C",
    label: "C-Notch",
    printLabel: "C-NOTCH",
    group: "specialty",
    tip: "Cabinet with top and mid notched sides (C-profile handle channel).",
    badgeClass: "bg-stone-200/90 text-stone-900 border-stone-300 dark:bg-stone-700/60 dark:text-stone-200 dark:border-stone-500/40",
    canvasBg: "#e7e5e4",
    canvasFg: "#292524"
  },
  custom: {
    type: "custom",
    label: "Custom",
    printLabel: "CUSTOM",
    group: "specialty",
    tip: "Flexible custom cabinet \u2014 build any layout you need.",
    badgeClass: "bg-stone-200/90 text-stone-900 border-stone-300 dark:bg-stone-700/60 dark:text-stone-200 dark:border-stone-500/40",
    canvasBg: "#f5f5f4",
    canvasFg: "#292524"
  }
};
function getCabinetTypeInfo(type) {
  if (type && type in WORKSHOP_TYPE_MAP) {
    return WORKSHOP_TYPE_MAP[type];
  }
  return WORKSHOP_TYPE_MAP.custom;
}
function getCabinetTypePrintLabel(type) {
  return getCabinetTypeInfo(type).printLabel;
}

// src/lib/export.ts
var allParts2 = (c, S, ov = {}, panels = [], rot = {}, skip = {}, size = {}, cutList = {}, cabinetGroups) => allPartsMerged(c, S, ov, panels, rot, skip, size, cutList, cabinetGroups);
var matLabel = (S, p) => partMatName(S, p);
function elevationItems(cabs, panels, settings) {
  const pos = layoutCabs(cabs);
  const ppos = panelPositions(cabs, panels);
  return [
    ...pos.map((p) => {
      const kick = settings ? kickH(p.cab, settings) : 0;
      const bh = settings ? boxHeight(p.cab, settings) : p.cab.height;
      const bThk = settings ? appliedBackThickness(p.cab, settings) : 0;
      const fThk = settings ? appliedFrontThickness(p.cab, settings) : 0;
      const totalD = settings ? totalCabinetDepth(p.cab, settings) : p.cab.depth;
      const extras = [
        kick > 0 ? `+kick ${kick}` : "",
        bThk > 0 || fThk > 0 ? `(${totalD} tot)` : ""
      ].filter(Boolean).join(" ");
      return {
        x: p.x,
        w: p.cab.width,
        h: p.cab.height,
        lift: p.y,
        label: p.cab.name + (p.cab.qty > 1 ? ` x${p.cab.qty}` : ""),
        sub: settings ? `${p.cab.width}x${bh}x${p.cab.depth}${extras ? ` ${extras}` : ""}` : `${p.cab.width}x${p.cab.height}x${p.cab.depth}`,
        dashed: false
      };
    }),
    ...ppos.map((p) => ({
      x: p.x,
      w: p.pn.w,
      h: (p.y ?? 0) + p.pn.h,
      lift: p.y ?? 0,
      label: p.pn.name,
      sub: `panel ${Math.round(p.pn.w)}x${Math.round(p.pn.h)}`,
      dashed: true
    }))
  ].sort((a, b) => a.x - b.x);
}
var eF2 = (n) => Math.round(n * 100) / 100;
var eEsc = (s) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]);
function chainDimSvg(pts, X, y) {
  let s = "";
  pts.forEach((p) => {
    s += `<line x1="${eF2(X(p))}" y1="${eF2(y - 14)}" x2="${eF2(X(p))}" y2="${eF2(y + 10)}" stroke="#111" stroke-width="0.9"/>`;
  });
  for (let i = 0; i + 1 < pts.length; i++) {
    const xa = X(pts[i]), xb = X(pts[i + 1]);
    s += `<line x1="${eF2(xa)}" y1="${eF2(y)}" x2="${eF2(xb)}" y2="${eF2(y)}" stroke="#111" stroke-width="0.9"/>`;
    s += `<path d="M ${eF2(xa)} ${eF2(y)} l 6 -3 M ${eF2(xa)} ${eF2(y)} l 6 3" stroke="#111" stroke-width="0.9" fill="none"/>`;
    s += `<path d="M ${eF2(xb)} ${eF2(y)} l -6 -3 M ${eF2(xb)} ${eF2(y)} l -6 3" stroke="#111" stroke-width="0.9" fill="none"/>`;
    const lbl = `${Math.round(pts[i + 1] - pts[i])}`;
    if (xb - xa > 30) s += `<text x="${eF2((xa + xb) / 2)}" y="${eF2(y - 5)}" font-size="11" text-anchor="middle" fill="#111">${lbl}</text>`;
    else s += `<text x="${eF2(xb + 4)}" y="${eF2(y - 5)}" font-size="10" text-anchor="start" fill="#111">${lbl}</text>`;
  }
  return s;
}
function frontElevationSvg(cabs, panels = [], settings) {
  const items = elevationItems(cabs, panels, settings);
  if (items.length === 0) return "";
  const minX = Math.min(...items.map((i) => i.x));
  const maxX = Math.max(...items.map((i) => i.x + i.w));
  const maxH = Math.max(...items.map((i) => i.h));
  const spanW = Math.max(maxX - minX, 1);
  const single = cabs.length === 1 && panels.length === 0 && items.length === 1;
  const W = single ? Math.min(1560, Math.max(460, Math.round(spanW + 360))) : 1560;
  const H = single ? Math.min(2300, Math.max(680, Math.round(maxH + 340))) : 880;
  const padL = 80, padR = 110, padT = 130, padB = 200;
  const sc = Math.min((W - padL - padR) / Math.max(maxX - minX, 1), (H - padT - padB) / Math.max(maxH, 1));
  const base = H - padB;
  const ox = padL + (W - padL - padR - (maxX - minX) * sc) / 2;
  const X = (mm) => ox + (mm - minX) * sc;
  const Y = (mm) => base - mm * sc;
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif">`;
  out += `<rect width="${W}" height="${H}" fill="#ffffff"/>`;
  out += `<text x="${W / 2}" y="36" font-size="20" font-weight="700" text-anchor="middle" fill="#111">Front Elevation \u2014 Dimensioned</text>`;
  out += `<text x="${W / 2}" y="56" font-size="12" text-anchor="middle" fill="#555">${(/* @__PURE__ */ new Date()).toLocaleString()} \xB7 all dimensions in mm</text>`;
  const fx1 = X(minX - 80), fx2 = X(maxX + 80);
  out += `<line x1="${eF2(fx1)}" y1="${eF2(base)}" x2="${eF2(fx2)}" y2="${eF2(base)}" stroke="#111" stroke-width="3"/>`;
  for (let tx = fx1 + 8; tx < fx2 - 6; tx += 22) out += `<line x1="${eF2(tx)}" y1="${eF2(base)}" x2="${eF2(tx - 12)}" y2="${eF2(base + 12)}" stroke="#111" stroke-width="1"/>`;
  items.forEach((it) => {
    const x1 = X(it.x), x2 = X(it.x + it.w), yTop = Y(it.lift + it.h);
    const dash = it.dashed ? ` stroke-dasharray="8 5"` : "";
    out += `<rect x="${eF2(x1)}" y="${eF2(yTop)}" width="${eF2(x2 - x1)}" height="${eF2(base - yTop)}" fill="none" stroke="#111" stroke-width="1.8"${dash}/>`;
    out += `<text x="${eF2((x1 + x2) / 2)}" y="${eF2(yTop - 34)}" font-size="14" font-weight="700" text-anchor="middle" fill="#111">${eEsc(it.label)}</text>`;
    out += `<text x="${eF2((x1 + x2) / 2)}" y="${eF2(yTop - 16)}" font-size="11" text-anchor="middle" fill="#444">${eEsc(it.sub)}</text>`;
  });
  const edges = [...new Set(items.flatMap((i) => [i.x, i.x + i.w]).map((e) => Math.round(e)))].sort((a, b) => a - b);
  out += chainDimSvg(edges, X, base + 38);
  out += chainDimSvg([minX, maxX], X, base + 92);
  items.forEach((it) => {
    const hx = X(it.x) - 22;
    const yA = Y(it.lift), yB = Y(it.lift + it.h);
    out += `<line x1="${eF2(hx + 8)}" y1="${eF2(yA)}" x2="${eF2(hx)}" y2="${eF2(yA)}" stroke="#111" stroke-width="0.9"/>`;
    out += `<line x1="${eF2(hx + 8)}" y1="${eF2(yB)}" x2="${eF2(hx)}" y2="${eF2(yB)}" stroke="#111" stroke-width="0.9"/>`;
    out += `<line x1="${eF2(hx)}" y1="${eF2(yA)}" x2="${eF2(hx)}" y2="${eF2(yB)}" stroke="#111" stroke-width="0.9"/>`;
    out += `<path d="M ${eF2(hx)} ${eF2(yA)} l -3 -5 M ${eF2(hx)} ${eF2(yA)} l 3 -5" stroke="#111" stroke-width="0.9" fill="none"/>`;
    out += `<path d="M ${eF2(hx)} ${eF2(yB)} l -3 5 M ${eF2(hx)} ${eF2(yB)} l 3 5" stroke="#111" stroke-width="0.9" fill="none"/>`;
    out += `<text x="${eF2(hx - 6)}" y="${eF2((yA + yB) / 2 + 4)}" font-size="11" text-anchor="end" fill="#111">${Math.round(it.lift + it.h)}</text>`;
  });
  out += `</svg>`;
  return out;
}
function labelsHtml(cabs, S, ov = {}, panels = [], rot = {}, size = {}, cutList = {}, project, groups) {
  const tpl = resolveLabelTemplate(S.labelTemplate);
  const parts = allParts2(cabs, S, ov, panels, rot, {}, size, cutList, project?.cabinetGroups);
  const nestGroups = tpl.fields.sheetMap && parts.length > 0 ? groups && groups.length > 0 ? groups : nestParts(parts, S) : [];
  const nestLookup = nestGroups.length > 0 ? buildNestLookupByPart(nestGroups) : null;
  const cabTypeMap = new Map(cabs.map((c) => [c.id, getCabinetTypePrintLabel(c.type)]));
  const usedCount = /* @__PURE__ */ new Map();
  const cards = [];
  parts.forEach((p, idx) => {
    const partNo = p.partNumber ?? idx + 1;
    const lookupKey = `${p.cabId}|${p.name}|${Math.round(p.w * 10)}x${Math.round(p.h * 10)}|${p.material}`;
    const matNameStr = matLabel(S, p);
    for (let i = 0; i < p.qty; i++) {
      const occ = usedCount.get(lookupKey) ?? 0;
      usedCount.set(lookupKey, occ + 1);
      const match = nestLookup?.get(lookupKey)?.[occ];
      const boardX = match ? S.sheetMargin + match.pp.x : void 0;
      const boardY = match ? S.sheetMargin + match.pp.y : void 0;
      cards.push(
        renderPartLabelCardHtml(
          {
            part: p,
            partNo,
            materialLabel: `${matNameStr} ${p.thickness}mm`,
            projectName: project?.name,
            sheetNo: match ? match.sheet.index + 1 : void 0,
            qtyTag: p.qty > 1 ? `(${i + 1}/${p.qty})` : void 0,
            rotated: match?.pp.rotated ?? false,
            boardX,
            boardY,
            cutW: match?.pp.w ?? p.w,
            cutH: match?.pp.h ?? p.h,
            sheet: match?.sheet,
            sheetPlacedIndex: match?.placedIndex,
            marginMm: S.sheetMargin,
            cabinetTypeLabel: cabTypeMap.get(p.cabId),
            cutBitLabel: match ? `BIT \xD8${resolveSheetCutParams(match.sheet, S).bitMm}mm` : void 0
          },
          tpl
        )
      );
    }
  });
  const body = `<div class="lbl-grid">${cards.join("") || '<p style="font-size:9pt;color:#64748b">No parts to print.</p>'}</div>`;
  return buildLabelDocumentHtml("Production Part Labels", body, tpl, project);
}
function shopDrawingHtml(cabs, S, project, ov = {}, panels = [], rot = {}, size = {}, cutList = {}) {
  const projName = project?.name?.trim() || "Untitled Project";
  const dateStr = (/* @__PURE__ */ new Date()).toLocaleString();
  const frontSvg = frontElevationSvg(cabs, panels);
  const parts = allParts2(cabs, S, ov, panels, rot, {}, size, cutList, project?.cabinetGroups);
  const totalQty = parts.reduce((a, p) => a + p.qty, 0);
  const dividerRows = parts.filter((p) => /vertical divider|side panel L/i.test(p.name)).map((p) => {
    const shelfYs = [...new Set(p.holes.filter((h) => h.kind === "shelf").map((h) => Math.round(h.y * 10) / 10))].sort((a, b) => a - b);
    const frontDatum = p.band.left && !p.band.right ? "LEFT (opposite Side L)" : p.band.right ? "RIGHT" : "TOP";
    return `<tr>
        <td>${escH2(p.cabName)}</td>
        <td><b>${escH2(p.name)}</b></td>
        <td class="num">${p.w} \xD7 ${p.h} \xD7 ${p.thickness}</td>
        <td>${escH2(frontDatum)}</td>
        <td class="num">${p.holes.length}</td>
        <td class="mono small">${shelfYs.length ? shelfYs.join(", ") : "\u2014"}</td>
      </tr>`;
  }).join("");
  const cutRows = parts.map(
    (p, i) => `<tr>
        <td class="num">${p.partNumber ?? i + 1}</td>
        <td>${p.groupName ? escH2(p.groupName) : "\u2014"}</td>
        <td>${escH2(p.cabName)}</td>
        <td>${escH2(p.name)}</td>
        <td>${escH2(matLabel(S, p))}</td>
        <td class="num">${p.thickness}</td>
        <td class="num">${p.w}</td>
        <td class="num">${p.h}</td>
        <td class="num">${p.qty}</td>
        <td>${escH2(bandStr(p.band))}</td>
        <td class="num">${p.holes.length * p.qty}</td>
      </tr>`
  ).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Shop Drawing \u2014 ${escH2(projName)}</title>
  <style>@page{margin:10mm;size:A4 landscape}
  *{box-sizing:border-box}
  body{margin:0;padding:10mm;font-family:Arial,Helvetica,sans-serif;color:#0f172a;font-size:10.5px}
  .hdr{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0f172a;padding-bottom:6px;margin-bottom:10px}
  h1{margin:0;font-size:18px} h2{font-size:13px;margin:14px 0 6px;border-bottom:1px solid #cbd5e1;padding-bottom:3px}
  .meta{font-family:monospace;font-size:10px;color:#334155;text-align:right}
  .elev{border:1px solid #cbd5e1;border-radius:6px;padding:6px;background:#fff;margin-bottom:10px}
  .elev svg{width:100%;height:auto;max-height:290px}
  table{width:100%;border-collapse:collapse;margin-top:6px}
  th,td{border:1px solid #94a3b8;padding:4px 6px;text-align:left;font-size:9.5px}
  th{background:#f1f5f9;font-weight:700}
  .num{text-align:right;font-family:monospace} .mono{font-family:monospace} .small{font-size:8.5px}
  .page-break{page-break-before:always}
  </style></head><body>
  <div class="hdr">
    <div>
      <h1>Shop Drawing & CNC Production Sheet \u2014 ${escH2(projName)}</h1>
      <div>${cabs.length} cabinets \xB7 ${totalQty} total cut pieces \xB7 Units: mm \xB7 Datum boring & banding sheet</div>
    </div>
    <div class="meta">
      Body ${S.bodyThk}mm \xB7 MDF ${S.mdfThk}mm \xB7 Back ${S.backThk}mm \xB7 Div Deduct ${S.dividerDeduct}mm<br/>
      Shelf pins: \xD8${S.holeDiameter}mm \xB7 ${S.shelfHoleCenter}/${S.shelfHoleSpacing}\xD7${S.shelfHolesPerSide} \xB7 Generated ${escH2(dateStr)}
    </div>
  </div>
  <div class="elev">${frontSvg || "<p>No elevation geometry available.</p>"}</div>
  <h2>Side Panel L vs Vertical Divider Boring & Front-Edge Datum Schedule</h2>
  <table>
    <thead><tr><th>Cabinet</th><th>Panel</th><th>Size (mm)</th><th>Front Edge</th><th>Holes</th><th>Shelf Hole Y Elevations (mm from bottom)</th></tr></thead>
    <tbody>${dividerRows || '<tr><td colspan="6">No vertical dividers or Side L shelf borings in project.</td></tr>'}</tbody>
  </table>
  <div class="page-break"></div>
  <h2>Complete Workshop Cut List (${parts.length} line items \xB7 ${totalQty} pcs)</h2>
  <table>
    <thead><tr><th>#</th><th>Group</th><th>Cabinet</th><th>Part</th><th>Material</th><th>Thk</th><th>L (mm)</th><th>W (mm)</th><th>Qty</th><th>Banding</th><th>Holes</th></tr></thead>
    <tbody>${cutRows}</tbody>
  </table>
  <script>window.onload=()=>window.print()</script></body></html>`;
}
function clientQuoteHtml(cabs, S, opts = {}) {
  const project = opts.project ?? null;
  const panels = opts.panels ?? [];
  const grain = opts.grain ?? {};
  const rot = opts.rot ?? {};
  const skip = opts.skip ?? {};
  const size = opts.size ?? {};
  const cutList = opts.cutList ?? {};
  const projName = project?.name?.trim() || "Cabinetry Proposal";
  const bomCurrency = normalizeBomCurrency(project?.bomCurrency);
  const customer = opts.customers?.find((c) => c.id === project?.customerId) ?? null;
  const wastePct = wastePctOf(S);
  const partsForArea = allParts2(cabs, S, grain, panels, rot, skip, size, cutList, project?.cabinetGroups);
  const nesting = nestParts(partsForArea, S);
  const sheetCount = {};
  nesting.forEach((g) => {
    const k = `${g.material}@${g.matId ?? "def"}`;
    sheetCount[k] = (sheetCount[k] ?? 0) + g.sheets.length;
  });
  const materials = {};
  const backArea = {};
  partsForArea.forEach((p) => {
    const m = p.material === "plywood" ? p.matId ?? "plywood" : p.material === "back" ? `back:${p.matId ?? "def"}` : p.material;
    materials[m] = (materials[m] ?? 0) + p.w / 1e3 * (p.h / 1e3) * p.qty;
    if (p.material === "back") backArea[m] = (backArea[m] ?? 0) + p.w / 1e3 * (p.h / 1e3) * p.qty;
  });
  const banding = bandingByMaterial(cabs, S, grain, panels, rot);
  const lines = [];
  (S.plyMaterials ?? []).forEach((pm) => {
    const area = materials[pm.id] ?? 0;
    if (area > 0) {
      const q = sheetCount[`plywood@${pm.id}`] ?? 0;
      const plyDims = pm.sheetW && pm.sheetH ? { w: pm.sheetW, h: pm.sheetH } : S.materialSheets?.plywood ?? { w: S.sheetW, h: S.sheetH };
      lines.push({ category: "Materials", item: `${pm.name} (${plyDims.w}\xD7${plyDims.h})`, qty: q, unit: "sheets", orderQty: q });
    }
  });
  if (materials["mdf"]) {
    const mdfDims = S.mdfSheet === "1220x3050" || S.mdfSheet === "3050x1220" ? { w: 1220, h: 3050 } : S.materialSheets?.mdf ?? { w: S.sheetW, h: S.sheetH };
    const q = sheetCount["mdf@def"] ?? Math.ceil(materials["mdf"] / (mdfDims.w / 1e3 * (mdfDims.h / 1e3)));
    const mdfLabel = S.mdfSheet === "auto" ? `${mdfDims.w}\xD7${mdfDims.h} auto` : S.mdfSheet;
    lines.push({ category: "Materials", item: `MDF (${mdfLabel})`, qty: q, unit: "sheets", orderQty: q });
  }
  Object.entries(backArea).forEach(([key, area]) => {
    const mid = key.slice("back:".length);
    const pm = plyMaterialById(S, mid === "def" ? null : mid);
    const backDims = S.materialSheets?.back ?? { w: S.sheetW, h: S.sheetH };
    const q = sheetCount[`back@${mid}`] ?? Math.ceil(area / (backDims.w / 1e3 * (backDims.h / 1e3)));
    lines.push({ category: "Materials", item: `Veneer back \u2014 ${pm.name} (${backDims.w}\xD7${backDims.h})`, qty: q, unit: "sheets", orderQty: q });
  });
  banding.forEach((b) => {
    const q = Math.round(b.meters * 10) / 10;
    const item = `Edge banding \u2014 ${b.material}`;
    lines.push({ category: "Materials", item, qty: q, unit: "m", orderQty: bomOrderQty(q, "m", item, wastePct) });
  });
  let qHinges = 0;
  let qRailMm = 0;
  const qSlides = {};
  cabs.forEach((cab) => {
    const qty = cab.qty ?? 1;
    const kick = kickH(cab, S);
    const fullSpan = (stackOn(cab) ? stackedHeights(cab).reduce((a, h) => a + h, 0) : cab.height) - kick;
    const fullDoorActive = stackOn(cab) && !!cab.fullDoor && cab.fullDoor !== "off";
    cab.rows.forEach((row2) => {
      const lays = columnLayout(cab, row2, S);
      row2.columns.forEach((col, ci) => {
        if (col.door && !col.fixed && !fullDoorActive) {
          const allHidden = col.drawers.length > 0 && col.drawers.every((dr) => dr.hidden);
          if (!columnHasDrawers(col) || allHidden) {
            const lay = lays.find((l) => l.col.id === col.id) ?? lays[ci];
            const faceW = lays.length === 1 ? cab.width : columnFaceWidth(cab, lay, S);
            const dd = doorDims(faceW, col.door.full ? fullSpan : row2.h, col.door, S);
            qHinges += qty * dd.count * effectiveHingeCount(col.door, dd.h);
          }
        }
        col.drawers.forEach((dr) => {
          const cm = Math.round(dr.slideDepthCm);
          qSlides[cm] = (qSlides[cm] ?? 0) + qty;
        });
        if (col.rail && col.rail !== "off") {
          const rails = col.rail === "double" ? 2 : 1;
          qRailMm += rails * qty * (lays[ci]?.w ?? cab.width - 2 * S.bodyThk);
        }
      });
    });
    if (fullDoorActive) {
      const raw = cab.fullDoor;
      const fdSuffix = raw.includes("-") ? raw.split("-")[1] : "";
      const fdType = fdSuffix === "double" ? "double" : fdSuffix === "left" || fdSuffix === "right" ? "single" : cab.width > 620 ? "double" : "single";
      const fdSpec = { type: fdType, style: "overlay", swing: fdSuffix === "right" ? "right" : "left", material: raw.startsWith("glass") ? "glass" : raw.startsWith("poly") || raw.startsWith("ply") ? "poly" : "mdf", mdfThk: S.mdfThk, hingeBrand: "Universal 35mm", hasHandle: false, handlePos: "center", full: true, hingeCount: cab.fullDoorHinges };
      const dd = doorDims(cab.width, fullSpan, fdSpec, S);
      qHinges += qty * dd.count * effectiveHingeCount(fdSpec, dd.h);
    }
  });
  const cabQtyMap = new Map(cabs.map((c) => [c.id, c.qty ?? 1]));
  const qGlassAgg = {};
  glassDoorRefs(cabs, S).forEach((g) => {
    const key = g.name.replace(" (reference)", "");
    const cur = qGlassAgg[key] ??= { qty: 0, w: g.w, h: g.h };
    cur.qty += cabQtyMap.get(g.cabId) ?? 1;
  });
  Object.entries(qGlassAgg).forEach(([name, { qty, w, h }]) => {
    lines.push({ category: "Hardware", item: `${name} \xB7 ${w}\xD7${h}`, qty, unit: "pcs", orderQty: qty });
  });
  if (qHinges > 0) {
    const item = "Hinges \u2014 Universal 35mm";
    lines.push({ category: "Hardware", item, qty: qHinges, unit: "pcs", orderQty: bomOrderQty(qHinges, "pcs", item, wastePct) });
  }
  Object.keys(qSlides).map(Number).sort((a, b) => a - b).forEach((cm) => {
    if (qSlides[cm] > 0) lines.push({ category: "Hardware", item: `Drawer slides ${cm}0mm`, qty: qSlides[cm], unit: "pairs", orderQty: qSlides[cm] });
  });
  if (qRailMm > 0) {
    const qty = Math.round(qRailMm / 1e3 * 10) / 10;
    lines.push({ category: "Hardware", item: "Hanging rails", qty, unit: "m", orderQty: qty });
  }
  const shelvesCount = partsForArea.filter((p) => p.name.startsWith("Shelf")).reduce((a, p) => a + p.qty, 0);
  if (shelvesCount > 0) {
    const item = "Shelf pins (32mm)";
    lines.push({ category: "Hardware", item, qty: shelvesCount * 4, unit: "pcs", orderQty: bomOrderQty(shelvesCount * 4, "pcs", item, wastePct) });
  }
  fittingHardwareBom(cabs, S).forEach((fh) => {
    lines.push({ category: "Hardware", item: fh.item, qty: fh.qty, unit: fh.unit, orderQty: fh.qty });
  });
  const ctRows = countertopBomRows(cabs, project?.room);
  ctRows.forEach((ctRow) => {
    lines.push({ category: ctRow.category, item: ctRow.item, qty: ctRow.qty, unit: ctRow.unit, orderQty: ctRow.qty });
  });
  let directCost = 0;
  for (const row2 of lines) {
    const unitCost = project?.bomUnitCosts?.[bomCostKey(row2.category, row2.item, row2.unit)];
    if (Number.isFinite(unitCost)) directCost += row2.orderQty * unitCost;
  }
  const markupPct = Math.max(0, Number.isFinite(opts.markupPct) ? opts.markupPct : 30);
  const deliveryFee = Math.max(0, Number.isFinite(opts.deliveryFee) ? opts.deliveryFee : 0);
  const installFee = Math.max(0, Number.isFinite(opts.installFee) ? opts.installFee : 0);
  const validDays = Math.max(1, Math.round(opts.validDays ?? 14));
  const marginAmount = directCost * (markupPct / 100);
  const cabinetrySubtotal = directCost + marginAmount;
  const grandTotal = cabinetrySubtotal + deliveryFee + installFee;
  const frontSvg = frontElevationSvg(cabs, panels);
  const cabRows = cabs.map(
    (c, i) => `<tr>
        <td class="num">${i + 1}</td>
        <td><b>${escH2(c.name)}</b></td>
        <td>${escH2(c.type)}</td>
        <td class="num">${c.width} \xD7 ${c.height} \xD7 ${c.depth} mm</td>
        <td class="num">${c.qty}</td>
        <td>${c.hasFronts !== false ? `${S.mdfThk}mm MDF` : "Open"} \xB7 ${c.hasBack !== false ? `${S.backThk}mm Back` : "No Back"}</td>
      </tr>`
  ).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Client Quote \u2014 ${escH2(projName)}</title>
  <style>@page{margin:12mm;size:A4}
  *{box-sizing:border-box}
  body{margin:0;padding:12mm;font-family:Arial,Helvetica,sans-serif;color:#0f172a;font-size:11px;line-height:1.45}
  .banner{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #0284c7;padding-bottom:10px;margin-bottom:14px}
  h1{margin:0;font-size:22px;color:#0f172a} h2{font-size:14px;margin:16px 0 6px;color:#0369a1;border-bottom:1px solid #cbd5e1;padding-bottom:3px}
  .grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px}
  .box{border:1px solid #cbd5e1;border-radius:6px;padding:10px;background:#f8fafc}
  table{width:100%;border-collapse:collapse;margin-top:6px}
  th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left;font-size:10px}
  th{background:#f1f5f9;font-weight:700}
  .num{text-align:right;font-family:monospace}
  .totals{margin-left:auto;width:320px;margin-top:12px}
  .totals td{font-size:11px}
  .grand td{background:#0f172a;color:#fff;font-size:13px;font-weight:700}
  .elev svg{width:100%;height:auto;max-height:240px;border:1px solid #e2e8f0;border-radius:6px}
  .sig{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:22px}
  .sig .box{height:64px}
  </style></head><body>
  <div class="banner">
    <div>
      <h1>Client Cabinetry Quote</h1>
      <div>${escH2(projName)} \xB7 Issue Date: ${escH2((/* @__PURE__ */ new Date()).toLocaleDateString())} \xB7 Valid ${validDays} days</div>
    </div>
    <div style="text-align:right">
      <div style="font-size:10px;color:#475569;text-transform:uppercase;font-weight:700">Estimated Proposal Total</div>
      <div style="font-size:22px;font-weight:800;color:#0369a1;font-family:monospace">${escH2(formatBomMoney(grandTotal, bomCurrency))}</div>
    </div>
  </div>
  <div class="grid2">
    <div class="box"><b>Prepared For</b><br/>${customer ? `${escH2(customer.name)}<br/>${escH2(customer.phone || "")} ${customer.email ? "\xB7 " + escH2(customer.email) : ""}<br/>${escH2(customer.address || "")}` : "Walk-in / Client"}</div>
    <div class="box"><b>Specification Summary</b><br/>Carcass: ${S.bodyThk}mm \xB7 Fronts: ${S.mdfThk}mm MDF \xB7 Back: ${S.backThk}mm<br/>${cabs.length} cabinet units (${cabs.reduce((a, c) => a + Math.max(1, c.qty), 0)} total pcs)</div>
  </div>
  <h2>Elevation Preview</h2>
  <div class="elev">${frontSvg || "<p>No elevation available.</p>"}</div>
  <h2>Scope of Cabinetry</h2>
  <table>
    <thead><tr><th>#</th><th>Unit</th><th>Category</th><th>Dimensions (W \xD7 H \xD7 D)</th><th>Qty</th><th>Construction</th></tr></thead>
    <tbody>${cabRows}</tbody>
  </table>
  ${ctRows.length > 0 && project?.room?.countertop ? `<h2>Countertop &amp; Architectural Specification</h2><div class="box"><b>${escH2(project.room.countertop.materialName)}</b> (${project.room.countertop.thickness}mm \xB7 Edge: ${escH2(project.room.countertop.edgeProfile ?? "eased")})<ul style="margin:6px 0 0 18px;padding:0">${ctRows.map((r3) => `<li><b>${escH2(r3.item)}</b> \u2014 ${r3.qty} ${escH2(r3.unit)} <span style="color:#475569">(${escH2(r3.note)})</span></li>`).join("")}</ul></div>` : ""}
  <h2>Investment Summary</h2>
  <table class="totals">
    <tbody>
      <tr><td>Materials & Hardware Base</td><td class="num">${escH2(formatBomMoney(directCost, bomCurrency))}</td></tr>
      <tr><td>Fabrication & Margin (${markupPct}%)</td><td class="num">${escH2(formatBomMoney(marginAmount, bomCurrency))}</td></tr>
      <tr><td>Delivery</td><td class="num">${escH2(formatBomMoney(deliveryFee, bomCurrency))}</td></tr>
      <tr><td>Installation</td><td class="num">${escH2(formatBomMoney(installFee, bomCurrency))}</td></tr>
      <tr class="grand"><td>Total Quote</td><td class="num">${escH2(formatBomMoney(grandTotal, bomCurrency))}</td></tr>
    </tbody>
  </table>
  ${opts.quoteNotes ? `<div class="box" style="margin-top:12px"><b>Terms & Notes:</b><br/>${escH2(opts.quoteNotes).replace(/\n/g, "<br/>")}</div>` : ""}
  <div class="sig">
    <div class="box"><b>Client Acceptance & Date</b></div>
    <div class="box"><b>Workshop Approval</b></div>
  </div>
  <script>window.onload=()=>window.print()</script></body></html>`;
}
function escH2(s) {
  return s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]);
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
function circleIntersectsBounds(circle2, bounds) {
  const nearestX = Math.max(bounds.left, Math.min(circle2.x, bounds.right));
  const nearestY = Math.max(bounds.bottom, Math.min(circle2.y, bounds.top));
  return Math.hypot(circle2.x - nearestX, circle2.y - nearestY) < circle2.radius - 0.01;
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
    const cross = (p, q, r3) => (q[0] - p[0]) * (r3[1] - p[1]) - (q[1] - p[1]) * (r3[0] - p[0]);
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
    const line2 = horizontal ? [[minX, (minY + maxY) / 2], [maxX, (minY + maxY) / 2]] : [[(minX + maxX) / 2, minY], [(minX + maxX) / 2, maxY]];
    return [{
      id: `groove-${grooveIndex}-pass-1`,
      kind: "groove",
      points: line2,
      closed: false
    }];
  }
  const rings = [];
  let inset = 0;
  for (let guard = 0; guard < 200; guard++) {
    const l = minX + inset;
    const r3 = maxX - inset;
    const b = minY + inset;
    const t = maxY - inset;
    if (r3 - l <= 0.05 || t - b <= 0.05) {
      if (horizontal && r3 > l + 0.01) {
        const my = (minY + maxY) / 2;
        rings.push({ points: [[l, my], [r3, my]], closed: false });
      } else if (!horizontal && t > b + 0.01) {
        const mx = (minX + maxX) / 2;
        rings.push({ points: [[mx, b], [mx, t]], closed: false });
      }
      break;
    }
    rings.push({
      points: [
        [l, b],
        [r3, b],
        [r3, t],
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

// src/lib/dxf.ts
var LAYERS = [
  ["SHEET", 8],
  ["CUT", 7],
  ["BANDING", 1],
  ["CLAMP_HOLES", 6],
  ["SHELF_HOLES", 2],
  ["HINGE_HOLES", 3],
  ["FITTING_HOLES", 3],
  ["SLIDE_HOLES", 4],
  ["DRAWER_GROOVE", 5],
  ["SLOT", 6],
  ["CUTOUTS", 5],
  ["LABEL", 2]
];
var DXF_GRID_ROWS = 5;
var holeLayer = (kind) => kind === "shelf" || kind === "rail" ? "SHELF_HOLES" : kind === "hinge" ? "HINGE_HOLES" : kind === "fitting" ? "FITTING_HOLES" : "SLIDE_HOLES";
var isDrawerBoxPart = (p) => /drawer/i.test(p.name) && !/front/i.test(p.name);
var esc = (s) => s.replace(/[^\x20-\x7E]/g, "?");
function header() {
  let s = "0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n";
  s += "0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n";
  LAYERS.forEach(([name, color]) => {
    s += `0
LAYER
2
${name}
70
0
62
${color}
6
CONTINUOUS
`;
  });
  s += "0\nENDTAB\n0\nENDSEC\n";
  return s;
}
var line = (l, x1, y1, x2, y2) => `0
LINE
8
${l}
10
${r(x1)}
20
${r(y1)}
30
0
11
${r(x2)}
21
${r(y2)}
31
0
`;
var circle = (l, x, y, rad) => `0
CIRCLE
8
${l}
10
${r(x)}
20
${r(y)}
30
0
40
${r(rad)}
`;
var text = (l, x, y, h, t) => `0
TEXT
8
${l}
10
${r(x)}
20
${r(y)}
30
0
40
${r(h)}
1
${esc(t)}
`;
var r = (n) => (Math.round(n * 1e3) / 1e3).toString();
function resolveDxfLabelOptions(labels) {
  if (typeof labels === "boolean") {
    return labels ? { ...DEFAULT_DXF_LABEL_OPTIONS, enabled: true } : { ...DEFAULT_DXF_LABEL_OPTIONS, enabled: false };
  }
  return { ...DEFAULT_DXF_LABEL_OPTIONS, ...labels };
}
function buildDxfForSheet(sheet, labels, opts) {
  const lblOpts = resolveDxfLabelOptions(labels);
  let e = "";
  const ox = 0;
  sheet.placed.forEach((pp, placedIdx) => {
    const { x, y, part } = pp;
    if (!isCuttablePart(part)) return;
    const pts = placedOutline(pp);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      e += line("CUT", ox + x + a[0], y + a[1], ox + x + b[0], y + b[1]);
    }
    const deg = effectiveRotDeg(pp);
    const mirrorX = Boolean(pp.mirrorX);
    const mirrorY = Boolean(pp.mirrorY);
    const mapPoint = (px, py) => deg === 0 && !mirrorX && !mirrorY ? [px, py] : transformLocalPoint(px, py, part.w, part.h, deg, mirrorX, mirrorY);
    part.holes.forEach((hl) => {
      if (hl.kind === "hinge" || hl.kind === "hinge-screw") return;
      const [hx, hy] = mapPoint(hl.x, hl.y);
      e += circle(holeLayer(hl.kind), ox + x + hx, y + hy, hl.dia / 2);
    });
    part.grooves.forEach((gr) => {
      const layer = gr.kind === "slot" || gr.kind === "back-groove" ? "SLOT" : "DRAWER_GROOVE";
      const corners = [
        [gr.x1, gr.y1],
        [gr.x2, gr.y1],
        [gr.x2, gr.y2],
        [gr.x1, gr.y2]
      ].map((c) => mapPoint(c[0], c[1]));
      for (let i = 0; i < 4; i++) {
        const a = corners[i];
        const b = corners[(i + 1) % 4];
        e += line(layer, ox + x + a[0], y + a[1], ox + x + b[0], y + b[1]);
      }
    });
    (part.cutouts ?? []).forEach((cutout) => {
      if (cutout.shape === "circle") {
        const dia = cutout.diameter;
        if (!Number.isFinite(cutout.x) || !Number.isFinite(cutout.y) || !Number.isFinite(dia) || !dia || dia <= 0) return;
        const [cx, cy] = mapPoint(cutout.x, cutout.y);
        e += circle("CUTOUTS", ox + x + cx, y + cy, dia / 2);
        return;
      }
      const width = cutout.width;
      const height = cutout.height;
      if (!Number.isFinite(cutout.x) || !Number.isFinite(cutout.y) || !Number.isFinite(width) || !Number.isFinite(height) || !width || !height || width <= 0 || height <= 0) return;
      const corners = [
        mapPoint(cutout.x, cutout.y),
        mapPoint(cutout.x + width, cutout.y),
        mapPoint(cutout.x + width, cutout.y + height),
        mapPoint(cutout.x, cutout.y + height)
      ];
      for (let i = 0; i < corners.length; i++) {
        const a = corners[i];
        const b = corners[(i + 1) % corners.length];
        e += line("CUTOUTS", ox + x + a[0], y + a[1], ox + x + b[0], y + b[1]);
      }
    });
    if ((opts?.bandMarkers ?? true) && part.shape === "rect" && !isDrawerBoxPart(part)) {
      const phys = mapPlacedBandEdges(part.band, deg, mirrorX, mirrorY);
      const W = pp.w;
      const H = pp.h;
      const ins = 8;
      const len = 25;
      const half = 7;
      const step = 60;
      const tri = (px, py, dx, dy) => {
        const bx = px - dx * len;
        const by = py - dy * len;
        const ox2 = -dy * half;
        const oy = dx * half;
        e += line("BANDING", px, py, bx + ox2, by + oy);
        e += line("BANDING", bx + ox2, by + oy, bx - ox2, by - oy);
        e += line("BANDING", bx - ox2, by - oy, px, py);
      };
      const arrows = (edge) => {
        const horizontal = edge === "top" || edge === "bottom";
        const span = horizontal ? W : H;
        const n = span >= 2 * step + 40 ? 3 : 1;
        for (let i = 0; i < n; i++) {
          const p = span / 2 + (i - (n - 1) / 2) * step;
          if (edge === "top") tri(ox + x + p, y + H - ins, 0, 1);
          else if (edge === "bottom") tri(ox + x + p, y + ins, 0, -1);
          else if (edge === "left") tri(ox + x + ins, y + p, -1, 0);
          else tri(ox + x + W - ins, y + p, 1, 0);
        }
      };
      if (phys.top) arrows("top");
      if (phys.bottom) arrows("bottom");
      if (phys.left) arrows("left");
      if (phys.right) arrows("right");
    }
    if (lblOpts.enabled) {
      const pw = pp.w;
      const ph = pp.h;
      const partNoStr = lblOpts.partIndex ? `#${part.partNumber ?? placedIdx + 1}` : "";
      const bandText = bandStr(part.band);
      const grainAxis = grainAxisOnSheet(part, pp.rotated);
      const grainText = part.grain ? grainAxis === "Y" ? "GRAIN Y" : "GRAIN X" : "";
      const matText = opts?.settings ? `${partMatName(opts.settings, part)} ${part.thickness}mm` : `${part.material} ${part.thickness}mm`;
      const xformTag = [
        deg !== 0 ? ` R${deg}` : "",
        mirrorX ? " MX" : "",
        mirrorY ? " MY" : ""
      ].join("");
      const grpTag = lblOpts.groupName !== false && part.groupName ? `[${part.groupName}] ` : "";
      const cabLine = lblOpts.cabName ? `${grpTag}${part.cabName}` : grpTag.trim() || "";
      const lines = [
        cabLine ? [partNoStr, cabLine].filter(Boolean).join(" ") : partNoStr || void 0,
        lblOpts.partName ? part.name : void 0,
        lblOpts.dimensions ? `${part.w} x ${part.h}${xformTag}` : void 0,
        lblOpts.material ? matText : void 0,
        lblOpts.banding && bandText ? `Band: ${bandText}` : void 0,
        lblOpts.grain && grainText ? grainText : void 0
      ].filter((s) => Boolean(s));
      if (lines.length > 0) {
        const pad = Math.min(6, pw * 0.04, ph * 0.04);
        const avail = Math.max(4, pw - 2 * pad);
        const longest = lines.reduce((a, s) => Math.max(a, s.length), 1);
        const scale = Math.max(0.5, Math.min(1.6, lblOpts.fontScale ?? 1));
        let size = Math.min(avail / (0.62 * longest), (ph - 2 * pad) / (lines.length * 1.5), 14 * scale);
        size = Math.max(1.6, size);
        const tx = ox + x + pad;
        const top = y + ph / 2 + (lines.length - 1) * size * 1.4 / 2;
        lines.forEach((ln, i) => {
          e += text("LABEL", tx, top - i * size * 1.4 - size / 2, size, ln);
        });
      }
    }
  });
  return e;
}
function buildDxfFromSheets(sel, S, labels, extra = "") {
  const lblOpts = resolveDxfLabelOptions(labels);
  let out = header();
  out += "0\nSECTION\n2\nENTITIES\n";
  const mx = S.nestFrom.includes("right");
  const my = S.nestFrom.includes("top");
  const GAP_X = 500;
  const GAP_Y = 400;
  let slot = 0;
  sel.forEach(({ sheet }) => {
    const SW = sheet.sheetW || S.sheetW;
    const SH = sheet.sheetH || S.sheetH;
    const UW = SW - 2 * S.sheetMargin;
    const UH = SH - 2 * S.sheetMargin;
    const grow = slot % DXF_GRID_ROWS;
    const gcol = Math.floor(slot / DXF_GRID_ROWS);
    const xOffset = gcol * (SW + GAP_X);
    const yOffset = -grow * (SH + GAP_Y);
    slot++;
    const shifted = {
      ...sheet,
      placed: sheet.placed.map((pp) => ({
        ...pp,
        x: S.sheetMargin + (mx ? UW - pp.x - pp.w : pp.x),
        y: S.sheetMargin + (my ? UH - pp.y - pp.h : pp.y),
        ...mx ? { mirrorX: !pp.mirrorX } : {},
        ...my ? { mirrorY: !pp.mirrorY } : {}
      }))
    };
    let frame = "";
    frame += line("SHEET", 0, 0, SW, 0);
    frame += line("SHEET", SW, 0, SW, SH);
    frame += line("SHEET", SW, SH, 0, SH);
    frame += line("SHEET", 0, SH, 0, 0);
    if (lblOpts.enabled) {
      const title = partMatName(S, { material: sheet.material, matId: sheet.matId }).replace("\xB7", "-");
      const cutParams = resolveSheetCutParams(sheet, S);
      frame += text(
        "LABEL",
        0,
        SH + 40,
        46,
        `Sheet ${sheet.index + 1} - ${title} ${sheet.thickness}mm - ${SW}x${SH} - BIT ${cutParams.bitMm}mm (GAP ${cutParams.gapMm.toFixed(2)} MARGIN ${cutParams.marginMm.toFixed(2)}) - util ${(sheet.util * 100).toFixed(1)}% - ${sheet.placed.length} parts`
      );
    }
    const clamp2 = S.clampHoles === false ? "" : buildClampHoles(shifted, S);
    out += offsetEntities(frame, xOffset, yOffset);
    const body = buildDxfForSheet(shifted, lblOpts, { bandMarkers: S.bandMarkers !== false, settings: S });
    out += offsetEntities(body, xOffset, yOffset);
    out += offsetEntities(clamp2, xOffset, yOffset);
  });
  out += extra;
  out += "0\nENDSEC\n0\nEOF\n";
  return out;
}
var plyGroupMatch = (g, matId, defId) => g.matId === (matId ?? null) || g.matId === null && matId === defId;
function buildDxf(cabs, S, material, labels, ov = {}, matId, panels = [], rot = {}, skip = {}, size = {}, manualPlacements, cutListOverrides = {}, cabinetGroups) {
  const nested = applyManualPlacementsToGroups(
    nestParts(allParts(cabs, S, ov, panels, rot, skip, size, cutListOverrides, cabinetGroups), S),
    manualPlacements,
    S
  );
  const groups = nested.filter(
    (g) => (!material || g.material === material) && (material !== "plywood" && material !== "back" || plyGroupMatch(g, matId, S.defaultPlyId))
  );
  const sel = [];
  groups.forEach((g) => g.sheets.forEach((sheet) => sel.push({ key: g.key, sheet })));
  return buildDxfFromSheets(sel, S, labels, "");
}
function buildClampHoles(sheet, S) {
  const SW = sheet.sheetW || S.sheetW;
  const SH = sheet.sheetH || S.sheetH;
  const placed = sheet.placed;
  const isFree = (cx, cy, r3) => placed.every((p) => {
    const nx = Math.max(p.x, Math.min(cx, p.x + p.w));
    const ny = Math.max(p.y, Math.min(cy, p.y + p.h));
    return Math.hypot(cx - nx, cy - ny) > r3 + 5;
  });
  const R = 5;
  const cands = [];
  const edges = [20, SW / 6, SW / 3, SW / 2, 2 * SW / 3, 5 * SW / 6, SW - 20];
  const rows = [20, SH / 4, SH / 2, 3 * SH / 4, SH - 20];
  for (const x of edges) for (const y of rows) cands.push({ x, y });
  const holes = [];
  for (const c of cands) {
    if (holes.length >= 15) break;
    if (!isFree(c.x, c.y, R)) continue;
    if (holes.some((h) => Math.hypot(h.x - c.x, h.y - c.y) < 300)) continue;
    holes.push(c);
  }
  let e = "";
  for (const h of holes) e += circle("CLAMP_HOLES", h.x, h.y, R);
  return e;
}
function offsetEntities(fragment, dx, dy) {
  const lines = fragment.split("\n");
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const code = lines[i];
    if ((code === "10" || code === "11") && i + 1 < lines.length) {
      out.push(code, String(parseFloat(lines[i + 1]) + dx));
      i++;
    } else if ((code === "20" || code === "21") && i + 1 < lines.length) {
      out.push(code, String(parseFloat(lines[i + 1]) + dy));
      i++;
    } else {
      out.push(code);
    }
  }
  return out.join("\n");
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

// src/lib/users.ts
var IZZAT_USER_NAME = "\u0639\u0632\u0627\u062A \u0627\u0628\u0648 \u0631\u064A\u0627\u0634";
var QARNAWI_USER_NAME = "\u0645\u062D\u0645\u062F \u0627\u0644\u0642\u0631\u0646\u0627\u0648\u064A";
var DEFAULT_WORKSHOP_USERS = [
  { name: IZZAT_USER_NAME, defaultMethodId: IZZAT_METHOD_ID, defaultMachineProfileId: IZZAT_MACHINE_PROFILE_ID },
  { name: QARNAWI_USER_NAME, defaultMethodId: QARNAWI_METHOD_ID, defaultMachineProfileId: QARNAWI_MACHINE_PROFILE_ID }
];

// tests/polyboard.regression.test.ts
var baseSettings = {
  ...JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
  manufacturingMethods: defaultManufacturingMethods(),
  activeMethodId: DEFAULT_METHOD_ID
};
{
  const cab = { ...makeCabinet("base", 600, 720, 560, "Std Base"), hasToeKick: true };
  const parts = generateCabinetParts(cab, baseSettings);
  const top = parts.find((p) => p.panelKey === "top");
  const sideL = parts.find((p) => p.panelKey === "side-L");
  const kickFront = parts.find((p) => p.panelKey === "kick-front");
  import_strict.default.ok(top && sideL && kickFront, "standard base with toe kick emits top, side-L, and toe kick front");
  import_strict.default.equal(top.w, 600 - 2 * baseSettings.bodyThk, "underpass top fits between side panels");
  import_strict.default.equal(sideL.h, 720 - baseSettings.kickHeight, "underpass side spans full carcass box height");
  const cornerHoles = parts.filter((p) => /box back/i.test(p.name)).flatMap((p) => p.holes);
  import_strict.default.ok(
    cornerHoles.length > 0 && cornerHoles.every((h) => h.kind === "fitting" && h.depth === 10),
    "drawer box back corner connectors are blind 10mm fitting holes"
  );
  import_strict.default.equal(
    parts.filter((p) => !/box back/i.test(p.name)).flatMap((p) => p.holes).filter((h) => h.kind === "fitting").length,
    0,
    "standard flush method emits zero carcass fitting holes"
  );
  import_strict.default.equal(
    parts.flatMap((p) => p.grooves).filter((g) => g.kind === "back-groove").length,
    0,
    "applied back emits no back-groove channel"
  );
}
{
  const kitchenSettings = {
    ...baseSettings,
    activeMethodId: "method-grooved-kitchen"
  };
  const cab = { ...makeCabinet("base", 800, 720, 560, "Overpass Kitchen Base"), hasToeKick: true };
  const BH = 720 - kitchenSettings.kickHeight;
  const method = kitchenSettings.manufacturingMethods.find((m) => m.id === "method-grooved-kitchen");
  const joint = solveCarcassJoints(cab, kitchenSettings, method, BH, kitchenSettings.mdfThk, kitchenSettings.backThk);
  import_strict.default.equal(joint.topOver, true);
  import_strict.default.equal(joint.bottomOver, true);
  import_strict.default.equal(joint.topW, 800, "overpass top spans full cabinet width");
  import_strict.default.equal(joint.bottomW, 800, "overpass bottom spans full cabinet width");
  import_strict.default.equal(joint.sideH, BH - 2 * kitchenSettings.bodyThk, "sides shrink by top + bottom thickness");
  import_strict.default.equal(joint.backMode, "grooved");
  const parts = generateCabinetParts(cab, kitchenSettings);
  const sideL = parts.find((p) => p.panelKey === "side-L");
  const sideR = parts.find((p) => p.panelKey === "side-R");
  const top = parts.find((p) => p.panelKey === "top");
  const bottom = parts.find((p) => p.panelKey === "bottom");
  const back = parts.find((p) => p.name === "Back");
  import_strict.default.equal(top.w, 800);
  import_strict.default.equal(bottom.w, 800);
  import_strict.default.equal(sideL.h, BH - 2 * kitchenSettings.bodyThk);
  import_strict.default.ok(sideL.grooves.some((g) => g.kind === "back-groove"), "side-L has back-groove channel");
  import_strict.default.ok(sideR.grooves.some((g) => g.kind === "back-groove"), "side-R has back-groove channel");
  import_strict.default.ok(top.grooves.some((g) => g.kind === "back-groove"), "top has back-groove channel");
  import_strict.default.ok(bottom.grooves.some((g) => g.kind === "back-groove"), "bottom has back-groove channel");
  const insideW = 800 - 2 * kitchenSettings.bodyThk;
  const minExpectedBack = Math.min(insideW + 2 * joint.grooveDepthMm - 1, BH - 2 * kitchenSettings.bodyThk + 2 * joint.grooveDepthMm - 1);
  import_strict.default.equal(Math.min(back.w, back.h), minExpectedBack, "grooved back stretches cleanly into the side/top/bottom grooves");
  const fittingHoles = parts.flatMap((p) => p.holes).filter((h) => h.kind === "fitting");
  import_strict.default.ok(fittingHoles.length > 0, "overpass confirmat/cabineo method produces CNC fitting bores");
  const hw = fittingHardwareBom([cab], kitchenSettings);
  import_strict.default.ok(hw.some((r3) => r3.item.includes("Confirmat") && r3.qty > 0), "BOM counts Confirmat screws");
}
{
  const euroSettings = {
    ...baseSettings,
    activeMethodId: "method-euro-minifix"
  };
  const cab = { ...makeCabinet("base", 600, 720, 560, "Euro Cam Base"), hasToeKick: true };
  cab.panelOverrides = {
    "side-L": {
      band: { top: true, bottom: true, left: true, right: true },
      edgeThicknessMm: 2,
      frontInsetMm: 10,
      rearInsetMm: 5,
      grainLock: false
    }
  };
  const parts = generateCabinetParts(cab, euroSettings);
  const sideL = parts.find((p) => p.panelKey === "side-L");
  const sideR = parts.find((p) => p.panelKey === "side-R");
  import_strict.default.equal(sideL.edgeThicknessMm, 2, "PanelOverride custom edge gauge is applied");
  import_strict.default.deepEqual(sideL.band, { top: true, bottom: true, left: true, right: true }, "PanelOverride 4-edge banding wins");
  import_strict.default.equal(sideL.grain, false, "PanelOverride grainLock overrides default grain");
  import_strict.default.equal(sideL.w, sideR.w - 15, "PanelOverride frontInset (10) + rearInset (5) reduces side-L depth by 15mm");
  import_strict.default.ok(!parts.some((p) => p.panelKey === "kick-front"), "legs plinth mode omits plywood kick box parts");
  const hw = fittingHardwareBom([cab], euroSettings);
  import_strict.default.ok(hw.some((r3) => r3.item.includes("Minifix") && r3.qty > 0), "Minifix cams are summed into BOM");
  import_strict.default.ok(hw.some((r3) => r3.item.includes("Wood Dowel") && r3.qty > 0), "paired wood dowels are summed into BOM");
  import_strict.default.ok(hw.some((r3) => r3.item.includes("Adjustable Plinth Leg") && r3.qty === 4), "4 plinth legs are added for <850mm base");
}
{
  const migrated = migrateManufacturingMethods(void 0);
  import_strict.default.ok(migrated.length >= 4 && migrated.some((m) => m.id === DEFAULT_METHOD_ID), "method migration populates defaults cleanly");
}
{
  const room = applyRoomPreset("u-shape");
  import_strict.default.equal(room.walls.length, 3, "U-shape room preset creates 3 architectural walls");
  room.fillers.push({
    id: "f-1",
    label: "Left Scribe",
    x: 0,
    y: 0,
    z: 0,
    width: 60,
    height: 720,
    depth: 560,
    mat: "plywood"
  });
  const sink = { ...makeCabinet("sinkBase", 800, 720, 560, "Sink-01"), hasToeKick: true };
  sink.plan = { x: 60, z: 0 };
  const hob = makeCabinet("cooktopBase", 800, 720, 560, "Hob-01");
  hob.plan = { x: 860, z: 0 };
  const returnedCab = makeCabinet("base", 600, 720, 560, "Return-01");
  returnedCab.plan = { x: 1800, z: 400, rotDeg: 90 };
  const slabs = computeAutoCountertopRuns([sink, hob, returnedCab], room);
  import_strict.default.equal(slabs.length, 2, "adjacent base cabinets merge into one slab, separate Z/X run forms second slab");
  import_strict.default.equal(slabs[0].width, 1600, "merged sink + hob slab spans combined width");
  import_strict.default.equal(slabs[0].cutouts.length, 2, "sink and cooktop bases auto-generate countertop cutouts");
  const project = {
    name: "Kitchen Test",
    client: "",
    ref: "KT-01",
    notes: "",
    room
  };
  const roomParts = generateRoomParts(project, [sink, hob], baseSettings);
  import_strict.default.ok(roomParts.some((p) => p.name === "Left Scribe"), "room filler emits cuttable panel in generateRoomParts");
  import_strict.default.ok(!roomParts.some((p) => p.name.startsWith("Countertop Slab")), "countertop slab is excluded from wood/MDF CNC cut parts");
  import_strict.default.ok(!roomParts.some((p) => p.name.startsWith("Countertop Backsplash")), "countertop backsplash is excluded from wood/MDF CNC cut parts");
  import_strict.default.ok(!roomParts.some((p) => p.name.startsWith("Continuous Plinth Fascia")), "continuous plinth is OFF by default for new rooms");
  const roomPartsWithPlinth = generateRoomParts({ ...project, room: { ...room, continuousPlinth: true } }, [sink, hob], baseSettings);
  import_strict.default.ok(roomPartsWithPlinth.some((p) => p.name.startsWith("Continuous Plinth Fascia")), "explicit continuousPlinth: true still computes fascia in low-level generateRoomParts");
  const ctBom = countertopBomRows([sink, hob, returnedCab], room);
  import_strict.default.ok(ctBom.some((r3) => r3.category === "Countertops" && (r3.item.includes("Slab") || r3.item.includes("Countertop"))), "countertop BOM row is emitted for client quote and BOM");
  const legacyCount = allPartsMerged([sink, hob], baseSettings).filter((p) => p.material !== "glass" && !p.reference).length;
  const mergedWithoutRoom = allProjectPartsMerged([sink, hob], baseSettings, { ...project, room: { ...room, continuousPlinth: true } });
  import_strict.default.equal(mergedWithoutRoom.length, legacyCount, "allProjectPartsMerged excludes all Room Elements from Cut List, Nesting, and BOM");
  import_strict.default.ok(!mergedWithoutRoom.some((p) => p.cabName === "Room Elements" || p.cabId.startsWith("room:") || /Continuous Plinth Fascia/i.test(p.name)), "no Room Elements leak into merged project parts");
}
{
  const euroSettings = {
    ...baseSettings,
    activeMethodId: "method-euro-minifix"
  };
  const cab = makeCabinet("base", 600, 720, 560, "CAM Test");
  const parts = generateCabinetParts(cab, euroSettings);
  const top = parts.find((p) => p.panelKey === "top");
  const tp = generateToolpaths(top, euroSettings.machineProfiles[0]);
  import_strict.default.ok(tp.some((op) => op.kind === "hole"), "fitting bores map to CAM drill ops");
  import_strict.default.ok(tp.some((op) => op.kind === "groove"), "back-groove maps to CAM groove op");
  const dxf = buildDxf([cab], euroSettings, "plywood", true);
  import_strict.default.ok(dxf.includes("FITTING_HOLES"), "DXF export puts fitting bores on FITTING_HOLES layer");
  import_strict.default.ok(dxf.includes("ENTITIES") && dxf.includes("ENDSEC"), "DXF export succeeds with fitting bores and back-grooves");
}
console.log("PASS polyboard: methods, overpass/underpass joints, grooved backs, panel overrides, fittings BOM, and room mode");
{
  const wsMethod = baseSettings.manufacturingMethods.find((m) => m.id === WORKSHOP_METHOD_ID);
  import_strict.default.ok(wsMethod, "built-in Workshop 16.5mm White method exists");
  import_strict.default.equal(WORKSHOP_165_SNAPSHOT.bodyThk, 16.5);
  import_strict.default.equal(WORKSHOP_165_SNAPSHOT.dividerDeduct, 33);
  import_strict.default.equal(WORKSHOP_165_SNAPSHOT.shelfHoleCenter, 39);
  import_strict.default.equal(WORKSHOP_165_SNAPSHOT.shelfHoleSpacing, 32);
  import_strict.default.equal(WORKSHOP_165_SNAPSHOT.shelfHolesPerSide, 3);
  const jsonPath = (0, import_node_path.resolve)(process.cwd(), "public/assets/aistudio/1______a79645c5.json");
  const rawJson = (0, import_node_fs.readFileSync)(jsonPath, "utf8");
  const imported = extractMethodFromProjectJson(rawJson, "Imported 16.5 White", 8);
  import_strict.default.ok(imported.method && !imported.error, "extractMethodFromProjectJson parses uploaded project JSON cleanly");
  import_strict.default.equal(imported.method.workshopSettings?.bodyThk, 16.5);
  import_strict.default.equal(imported.method.workshopSettings?.mdfThk, 19);
  import_strict.default.equal(imported.method.workshopSettings?.backThk, 5);
  import_strict.default.equal(imported.method.workshopSettings?.dividerDeduct, 33);
  import_strict.default.equal(imported.method.workshopSettings?.plyName, "Polyboard WHITE");
  const wsSettings = applyMethodWorkshopSettings(baseSettings, imported.method);
  import_strict.default.equal(wsSettings.bodyThk, 16.5);
  import_strict.default.equal(wsSettings.dividerDeduct, 33);
  import_strict.default.equal(wsSettings.shelfHoleCenter, 39);
  import_strict.default.equal(wsSettings.shelfHolesPerSide, 3);
}
{
  const jsonPath = (0, import_node_path.resolve)(process.cwd(), "public/assets/aistudio/1______a79645c5.json");
  const projectJson = JSON.parse((0, import_node_fs.readFileSync)(jsonPath, "utf8").replace(/^\uFEFF/, ""));
  const cab9 = projectJson.cabinets[8];
  import_strict.default.ok(cab9 && cab9.width === 750 && cab9.height === 1800, "Cabinet #9 loaded from uploaded JSON");
  const migratedSettings = {
    ...baseSettings,
    ...projectJson.settings,
    manufacturingMethods: migrateManufacturingMethods(projectJson.settings.manufacturingMethods),
    activeMethodId: WORKSHOP_METHOD_ID
  };
  const parts = generateCabinetParts(cab9, migratedSettings);
  const sideL = parts.find((p) => p.name === "Side panel L");
  const div = parts.find((p) => p.name === "Vertical divider R1C1");
  import_strict.default.ok(sideL && div, "Cabinet #9 generates both Side panel L and Vertical divider R1C1");
  import_strict.default.equal(sideL.band.right, true, "Side panel L front edge is on RIGHT");
  import_strict.default.equal(div.band.left, true, "Vertical divider R1C1 front edge is on LEFT (opposite Side panel L)");
  import_strict.default.equal(!!div.band.right, false, "Vertical divider R1C1 rear edge is NOT front-banded");
  const expectedYs = 4 * (migratedSettings.shelfHolesPerSide ?? 3);
  const sideShelfYs = [...new Set(sideL.holes.filter((h) => h.kind === "shelf").map((h) => h.y))].sort((a, b) => a - b);
  const divShelfYs = [...new Set(div.holes.filter((h) => h.kind === "shelf").map((h) => h.y))].sort((a, b) => a - b);
  import_strict.default.equal(sideShelfYs.length, expectedYs);
  import_strict.default.equal(divShelfYs.length, expectedYs);
  for (let i = 0; i < sideShelfYs.length; i++) {
    import_strict.default.ok(Math.abs(sideShelfYs[i] - 16.5 - divShelfYs[i]) < 0.25, `shelf hole ${i + 1} divider Y matches Side L in cabinet coords`);
  }
  import_strict.default.ok(
    Math.abs(divShelfYs[0] - (div.h - divShelfYs[divShelfYs.length - 1])) < 0.25,
    "Vertical divider shelf grid has symmetric top & bottom margins"
  );
  const sideLFromFront = sideL.w - Math.max(...sideL.holes.filter((h) => h.kind === "shelf").map((h) => h.x));
  const divFromFront = Math.min(...div.holes.filter((h) => h.kind === "shelf").map((h) => h.x));
  import_strict.default.ok(Math.abs(sideLFromFront - divFromFront) < 0.25, "Vertical divider shelf pin distance from front edge equals Side panel L");
  const shortSettings = applyMethodWorkshopSettings(baseSettings, baseSettings.manufacturingMethods.find((m) => m.id === WORKSHOP_METHOD_ID));
  const shortCab = makeCabinet("custom", 750, 340, 500, "Short Div Cab");
  shortCab.hasFronts = false;
  shortCab.hasBack = true;
  shortCab.rows = [
    {
      id: "r1",
      h: 340,
      columns: [
        mkColumn({ shelves: 1, width: 400 }),
        mkColumn({ shelves: 0, width: 200 })
      ]
    }
  ];
  const shortParts = generateCabinetParts(shortCab, shortSettings);
  const shortDiv = shortParts.find((p) => p.name === "Vertical divider R1C1");
  import_strict.default.ok(shortDiv && shortDiv.h < 330, `short divider height ${shortDiv?.h} < 330mm`);
  const shortDivYs = shortDiv.holes.filter((h) => h.kind === "shelf").map((h) => h.y);
  const avgShortY = shortDivYs.reduce((a, b) => a + b, 0) / shortDivYs.length;
  import_strict.default.ok(Math.abs(avgShortY - shortDiv.h / 2) < 0.25, `short divider (<330mm) single shelf centers on h/2 (${shortDiv.h / 2}), got ${avgShortY}`);
  const extracted = extractMethodFromCabinet(cab9, migratedSettings, "Cab 9 Method");
  import_strict.default.equal(extracted.name, "Cab 9 Method");
  import_strict.default.equal(extracted.workshopSettings?.bodyThk, 16.5);
}
{
  const alcove = buildFromCatalogPreset("wardrobe-split-shelf-alcove", {}, [], baseSettings);
  const hiddenTower = buildFromCatalogPreset("wardrobe-hidden-drawers-tower", {}, [alcove], baseSettings);
  const bookcase = buildFromCatalogPreset("tall-bookcase-display", {}, [alcove, hiddenTower], baseSettings);
  const media = buildFromCatalogPreset("media-floating-console", {}, [alcove, hiddenTower, bookcase], baseSettings);
  import_strict.default.ok(alcove && hiddenTower && bookcase && media, "all 4 Khazana presets build valid cabinets");
  import_strict.default.equal(alcove.rows[0]?.columns.length, 2, "Wardrobe Split Shelf + 200mm Alcove creates 2 columns");
  import_strict.default.equal(alcove.rows[0]?.columns[1]?.width, 200, "Second alcove column is 200mm wide");
  const cab1 = { ...alcove, layout: { x: 0, y: 0 }, plan: { x: 0, z: 0 } };
  const snapFlush = snapCabinetNextInRun(hiddenTower, [cab1], true);
  import_strict.default.equal(snapFlush.layoutX, cab1.width, "flush snap places next cabinet at exact right edge without gap");
  import_strict.default.equal(snapFlush.planX, cab1.width);
  const snapGap = snapCabinetNextInRun(hiddenTower, [cab1], false);
  import_strict.default.equal(snapGap.layoutX, cab1.width + 4, "non-flush snap keeps legacy 4mm gap");
}
{
  const wsSettings = applyMethodWorkshopSettings(baseSettings, baseSettings.manufacturingMethods.find((m) => m.id === WORKSHOP_METHOD_ID));
  const cab = buildFromCatalogPreset("wardrobe-split-shelf-alcove", {}, [], wsSettings);
  const lbl = labelsHtml([cab], wsSettings);
  import_strict.default.ok(lbl.includes('shape-rendering="crispEdges"'), "labelsHtml embeds deterministic offline SVG matrix barcode");
  import_strict.default.ok(lbl.includes("FRONT: LEFT (opp Side L)"), "labelsHtml flags Vertical divider opposite-Side-L front datum");
  const shop = shopDrawingHtml([cab], wsSettings, { name: "Villa Test", client: "Client A", ref: "V-1", notes: "" });
  import_strict.default.ok(shop.includes("Shop Drawing"), "shopDrawingHtml emits shop drawing sheet");
  import_strict.default.ok(shop.includes("Vertical divider R1C1"), "shopDrawingHtml boring table includes Vertical divider R1C1");
  const quote = clientQuoteHtml([cab], wsSettings, {
    project: {
      name: "Quote Test",
      client: "Client B",
      ref: "Q-9",
      notes: "",
      bomCurrency: "USD",
      bomUnitCosts: {
        "Materials::Polyboard WHITE (2440\xD71220)::sheets": 100
      }
    },
    markupPct: 25,
    deliveryFee: 50,
    installFee: 150,
    quoteNotes: "Valid for 14 days"
  });
  import_strict.default.ok(quote.includes("Client Cabinetry Quote"), "clientQuoteHtml emits commercial client proposal");
  import_strict.default.ok(quote.includes("Valid for 14 days"), "clientQuoteHtml embeds quote notes");
  import_strict.default.ok(quote.includes("Fabrication & Margin (25%)"), "clientQuoteHtml displays configured markup percentage");
}
{
  const methods = migrateManufacturingMethods(void 0);
  const izzatMethod = methods.find((m) => m.id === IZZAT_METHOD_ID);
  const qarnawiMethod = methods.find((m) => m.id === QARNAWI_METHOD_ID);
  import_strict.default.ok(izzatMethod && izzatMethod.name === "\u0639\u0632\u0627\u062A \u0627\u0628\u0648 \u0631\u064A\u0627\u0634", "\u0639\u0632\u0627\u062A \u0627\u0628\u0648 \u0631\u064A\u0627\u0634 method is seeded");
  import_strict.default.ok(qarnawiMethod && qarnawiMethod.name === "\u0645\u062D\u0645\u062F \u0627\u0644\u0642\u0631\u0646\u0627\u0648\u064A", "\u0645\u062D\u0645\u062F \u0627\u0644\u0642\u0631\u0646\u0627\u0648\u064A method is seeded");
  import_strict.default.equal(izzatMethod.defaultDrawerProfileId, "universal-standard", "\u0639\u0632\u0627\u062A \u0627\u0628\u0648 \u0631\u064A\u0627\u0634 defaults to Universal slide brand");
  import_strict.default.equal(qarnawiMethod.defaultDrawerProfileId, "universal-standard", "\u0645\u062D\u0645\u062F \u0627\u0644\u0642\u0631\u0646\u0627\u0648\u064A defaults to Universal slide brand");
  const qarnawiSettings = applyMethodWorkshopSettings({ ...baseSettings, activeMethodId: qarnawiMethod.id }, qarnawiMethod);
  const qBox = { ...makeCabinet("doorBase", 900, 800, 575, "Qarnawi-900", qarnawiSettings), hasToeKick: false, hasFronts: true, hasBack: true };
  qBox.rows[0].h = 800;
  import_strict.default.equal(carcassDepth(qBox, qarnawiSettings), 575, "\u0645\u062D\u0645\u062F \u0627\u0644\u0642\u0631\u0646\u0627\u0648\u064A keeps entered carcass depth 575mm");
  import_strict.default.equal(totalCabinetDepth(qBox, qarnawiSettings), 575 + 5 + qarnawiSettings.mdfThk, "\u0645\u062D\u0645\u062F \u0627\u0644\u0642\u0631\u0646\u0627\u0648\u064A adds 5mm back veneer + front MDF door outside carcass");
  const qRawParts = generateCabinetParts(qBox, qarnawiSettings);
  const qTop = qRawParts.find((p) => p.panelKey === "top");
  const qBot = qRawParts.find((p) => p.panelKey === "bottom");
  const qSideL = qRawParts.find((p) => p.panelKey === "side-L");
  const qSideR = qRawParts.find((p) => p.panelKey === "side-R");
  import_strict.default.equal(qTop.w, 900);
  import_strict.default.equal(qTop.h, 575);
  import_strict.default.equal(qBot.w, 900);
  import_strict.default.equal(qBot.h, 575);
  import_strict.default.equal(qSideL.w, 575);
  import_strict.default.equal(qSideL.h, 767, "Side L height is 800 - 33 = 767");
  import_strict.default.equal(qSideR.w, 575);
  import_strict.default.equal(qSideR.h, 767, "Side R height is 800 - 33 = 767");
  const qCutListParts = allParts([qBox], qarnawiSettings);
  const cutSideL = qCutListParts.find((p) => p.panelKey === "side-L");
  import_strict.default.equal(cutSideL.w, 767);
  import_strict.default.equal(cutSideL.h, 575);
  const izzatSettings = applyMethodWorkshopSettings({ ...baseSettings, activeMethodId: izzatMethod.id }, izzatMethod);
  const iBox = { ...makeCabinet("doorBase", 900, 800, 575, "Izzat-900", izzatSettings), hasToeKick: false, hasFronts: true, hasBack: true };
  iBox.rows[0].h = 800;
  const iRawParts = generateCabinetParts(iBox, izzatSettings);
  const iTop = iRawParts.find((p) => p.panelKey === "top");
  const iSideL = iRawParts.find((p) => p.panelKey === "side-L");
  import_strict.default.equal(iSideL.h, 800, "\u0639\u0632\u0627\u062A \u0627\u0628\u0648 \u0631\u064A\u0627\u0634 keeps full 800mm side height");
  import_strict.default.equal(iTop.w, 867, "\u0639\u0632\u0627\u062A \u0627\u0628\u0648 \u0631\u064A\u0627\u0634 keeps top/bottom inside sides (900 - 33 = 867)");
  import_strict.default.equal(carcassDepth(iBox, izzatSettings), 575, "\u0639\u0632\u0627\u062A \u0627\u0628\u0648 \u0631\u064A\u0627\u0634 keeps entered carcass depth 575mm");
  import_strict.default.equal(totalCabinetDepth(iBox, izzatSettings), 575 + 5 + izzatSettings.mdfThk, "\u0639\u0632\u0627\u062A \u0627\u0628\u0648 \u0631\u064A\u0627\u0634 adds 5mm back veneer + front MDF door outside carcass");
}
{
  const methods = migrateManufacturingMethods(void 0);
  import_strict.default.equal(DEFAULT_WORKSHOP_USERS.length, 2, "2 seeded workshop users linked to \u0639\u0632\u0627\u062A \u0627\u0628\u0648 \u0631\u064A\u0627\u0634 and \u0645\u062D\u0645\u062F \u0627\u0644\u0642\u0631\u0646\u0627\u0648\u064A");
  import_strict.default.equal(DEFAULT_WORKSHOP_USERS[0].name, IZZAT_USER_NAME);
  import_strict.default.equal(DEFAULT_WORKSHOP_USERS[0].defaultMethodId, IZZAT_METHOD_ID);
  import_strict.default.equal(DEFAULT_WORKSHOP_USERS[1].name, QARNAWI_USER_NAME);
  import_strict.default.equal(DEFAULT_WORKSHOP_USERS[1].defaultMethodId, QARNAWI_METHOD_ID);
  const userConfigs = [
    { label: "Default", methodId: DEFAULT_METHOD_ID, expectTopOver: false, expectDepth: 575, expectTotalDepth: 580 },
    { label: IZZAT_USER_NAME, methodId: IZZAT_METHOD_ID, expectTopOver: false, expectDepth: 575, expectTotalDepth: 580 },
    { label: QARNAWI_USER_NAME, methodId: QARNAWI_METHOD_ID, expectTopOver: true, expectDepth: 575, expectTotalDepth: 580 }
  ];
  for (const cfg of userConfigs) {
    const method = methods.find((m) => m.id === cfg.methodId);
    const s = applyMethodWorkshopSettings({ ...baseSettings, activeMethodId: cfg.methodId }, method);
    const customCab = makeCabinet("custom", 900, 800, 575, `Audit-${cfg.label}`, s);
    customCab.hasFronts = true;
    customCab.hasBack = true;
    customCab.rows[0].columns = [
      {
        ...mkColumn({
          shelves: 1,
          drawers: [
            mkDrawer(200, { slideDepthCm: 50 }),
            mkDrawer(200, { slideDepthCm: 50 }),
            mkDrawer(200, { slideDepthCm: 50 }),
            mkDrawer(200, { slideDepthCm: 50 })
          ]
        })
      }
    ];
    import_strict.default.equal(effectiveCarcassDepth(customCab, s), cfg.expectDepth, `${cfg.label}: carcass depth = ${cfg.expectDepth}`);
    import_strict.default.equal(totalCabinetDepth(customCab, s), cfg.expectTotalDepth, `${cfg.label}: total cabinet depth = ${cfg.expectTotalDepth}`);
    const cabNoBack = { ...customCab, hasBack: false };
    import_strict.default.equal(totalCabinetDepth(cabNoBack, s), cfg.expectDepth, `${cfg.label}: no-back total depth stays ${cfg.expectDepth}`);
    const parts = generateCabinetParts(customCab, s);
    const sideL = parts.find((p) => p.panelKey === "side-L");
    const sideR = parts.find((p) => p.panelKey === "side-R");
    const top = parts.find((p) => p.panelKey === "top");
    const bottom = parts.find((p) => p.panelKey === "bottom");
    for (const part of parts) {
      for (const h of part.holes) {
        import_strict.default.ok(h.x >= 0 && h.x <= part.w, `${cfg.label} ${part.name} hole x=${h.x} inside [0, ${part.w}]`);
        import_strict.default.ok(h.y >= 0 && h.y <= part.h, `${cfg.label} ${part.name} hole y=${h.y} inside [0, ${part.h}]`);
      }
    }
    if (cfg.expectTopOver) {
      import_strict.default.equal(top.w, 900);
      import_strict.default.equal(bottom.w, 900);
      import_strict.default.equal(sideL.h, 767);
      import_strict.default.equal(sideR.h, 767);
      const slideYs = sideL.holes.filter((h) => h.kind === "slide").map((h) => h.y);
      import_strict.default.ok(slideYs.length > 0, "\u0645\u062D\u0645\u062F \u0627\u0644\u0642\u0631\u0646\u0627\u0648\u064A emits drawer slide bores");
      import_strict.default.ok(Math.max(...slideYs) <= sideL.h, "slide bores remain inside overpass side panel height");
    } else {
      import_strict.default.equal(sideL.h, 800);
      import_strict.default.equal(top.w, 867);
      import_strict.default.equal(bottom.w, 867);
    }
    const cabIssues = validateCabinet(customCab, s);
    import_strict.default.equal(cabIssues.filter((i) => i.level === "err").length, 0, `${cfg.label} passes validateCabinet without errors`);
    const prodIssues = collectProductionIssues([customCab], s);
    import_strict.default.equal(prodIssues.filter((i) => i.level === "error").length, 0, `${cfg.label} passes preflight without blocking errors`);
  }
  const euroMethod = methods.find((m) => m.id === "method-euro-minifix");
  const euroSettings = { ...baseSettings, activeMethodId: euroMethod.id };
  const stackedCab = makeCabinet("tall", 800, 2100, 600, "Stacked Euro Tower", euroSettings);
  stackedCab.hasToeKick = true;
  stackedCab.stack = [1300, 700];
  stackedCab.rows = [
    { id: "r1", h: 1300, box: 0, columns: [mkColumn({ shelves: 2 })] },
    { id: "r2", h: 700, box: 1, columns: [mkColumn({ shelves: 1 })] }
  ];
  const stackedParts = generateCabinetParts(stackedCab, euroSettings);
  const backB1 = stackedParts.find((p) => p.name === "Back B1");
  const backB2 = stackedParts.find((p) => p.name === "Back B2");
  import_strict.default.ok(backB1 && backB2, "stacked boxes emit Back B1 and Back B2");
  const topB1 = stackedParts.find((p) => p.name === "Top B1");
  const sideLB1 = stackedParts.find((p) => p.name === "Side panel L B1");
  import_strict.default.ok(topB1.grooves.some((g) => g.kind === "back-groove"), "stacked box Top B1 receives back-groove");
  import_strict.default.ok(sideLB1.grooves.some((g) => g.kind === "back-groove"), "stacked box Side panel L B1 receives back-groove");
  import_strict.default.ok(!stackedParts.some((p) => p.name.startsWith("Toe kick")), "legs plinth omits stacked toe-kick wood parts");
  const euroHw = fittingHardwareBom([stackedCab], euroSettings);
  const minifixItem = euroHw.find((r3) => r3.item.includes("Minifix"));
  import_strict.default.ok(minifixItem && minifixItem.qty >= 16, `stacked 2-box cabinet multiplies Minifix cams (${minifixItem?.qty})`);
  const customDrawerMethod = { ...methods.find((m) => m.id === QARNAWI_METHOD_ID), defaultDrawerProfileId: BLUM_PROFILE_ID };
  const profSettings = applyMethodWorkshopSettings(
    { ...baseSettings, manufacturingMethods: [...methods.filter((m) => m.id !== QARNAWI_METHOD_ID), customDrawerMethod], activeMethodId: QARNAWI_METHOD_ID },
    customDrawerMethod
  );
  const kitchenCab = makeCabinet("cooktopBase", 600, 720, 560, "Kitchen-Profile-Check", profSettings);
  kitchenCab.isKitchen = true;
  const db = drawerBoxDims(567, kitchenCab.rows[0].columns[0].drawers[0], profSettings, kitchenCab);
  import_strict.default.equal(db.profile.id, BLUM_PROFILE_ID, "kitchen drawer inherits method.defaultDrawerProfileId");
  const cabA = makeCabinet("custom", 600, 720, 560, "CabA", profSettings);
  const cabB = { ...makeCabinet("custom", 600, 720, 560, "CabB", profSettings), backMaterial: "plywood" };
  import_strict.default.equal(sameConfig(cabA, cabB), false, "sameConfig distinguishes cabinets with different backMaterial");
}
{
  const methods = migrateManufacturingMethods(void 0);
  const checkMethods = [DEFAULT_METHOD_ID, WORKSHOP_METHOD_ID, IZZAT_METHOD_ID, QARNAWI_METHOD_ID];
  for (const mId of checkMethods) {
    const method = methods.find((m) => m.id === mId);
    const s = migrateSettings(applyMethodWorkshopSettings({ ...baseSettings, activeMethodId: mId }, method));
    import_strict.default.equal(s.kickInNesting, true, `${method.name}: kickInNesting enabled for all users`);
    const cab = makeCabinet("doorBase", 800, 820, 575, `Kick-${mId}`, s, { kickHeight: 100, hasToeKick: true });
    import_strict.default.equal(boxHeight(cab, s), 720);
    import_strict.default.equal(kickH(cab, s), 100);
    const raw = generateCabinetParts(cab, s);
    const rawFront = raw.find((p) => p.panelKey === "kick-front");
    const rawSides = raw.find((p) => p.panelKey === "kick-side");
    import_strict.default.ok(rawFront && rawFront.w === 790 && rawFront.h === 100 && rawFront.qty === 1, `${method.name}: raw kick front 790x100 (got ${rawFront?.w}x${rawFront?.h})`);
    import_strict.default.ok(rawSides && rawSides.w === 483.5 && rawSides.h === 100 && rawSides.qty === 2, `${method.name}: raw kick sides 483.5x100 x2 (got ${rawSides?.w}x${rawSides?.h} x${rawSides?.qty})`);
    const cut = allParts([cab], s);
    const kickFront = cut.find((p) => p.panelKey === "kick-front");
    const kickSides = cut.find((p) => p.panelKey === "kick-side");
    import_strict.default.ok(kickFront && Math.max(kickFront.w, kickFront.h) === 790 && Math.min(kickFront.w, kickFront.h) === 100 && kickFront.qty === 1, `${method.name}: cut kick front 790x100 (got ${kickFront?.w}x${kickFront?.h})`);
    import_strict.default.ok(kickSides && Math.max(kickSides.w, kickSides.h) === 483.5 && Math.min(kickSides.w, kickSides.h) === 100 && kickSides.qty === 2, `${method.name}: cut kick sides 483.5x100 x2 (got ${kickSides?.w}x${kickSides?.h} x${kickSides?.qty})`);
    const groups = nestParts(cut, s);
    const nestedParts = groups.flatMap((g) => g.sheets.flatMap((sh) => sh.placed));
    import_strict.default.ok(nestedParts.some((pl) => pl.part.name.includes("Toe kick front")), `${method.name}: toe kick front included in nesting`);
    import_strict.default.equal(nestedParts.filter((pl) => pl.part.name.includes("Toe kick side")).length, 2, `${method.name}: both toe kick sides included in nesting`);
    const dxf = buildDxf([cab], s, null, true);
    import_strict.default.ok(dxf.includes("Toe kick front") && dxf.includes("Toe kick side"), `${method.name}: toe kick emitted in DXF`);
  }
  const sDefault = migrateSettings({ ...baseSettings, kickHeight: 100 });
  const cabNoKick = makeCabinet("base", 800, 720, 575, "NoKick", sDefault, { kickHeight: 0, hasToeKick: false });
  import_strict.default.equal(kickH(cabNoKick, sDefault), 0);
  import_strict.default.equal(boxHeight(cabNoKick, sDefault), 720);
  import_strict.default.ok(!allParts([cabNoKick], sDefault).some((p) => p.name.includes("Toe kick")), "kickHeight=0 omits toe kick parts");
  const cab120 = makeCabinet("base", 800, 840, 575, "Kick120", sDefault, { kickHeight: 120, hasToeKick: true });
  import_strict.default.equal(kickH(cab120, sDefault), 120);
  import_strict.default.equal(boxHeight(cab120, sDefault), 720);
  import_strict.default.equal(cab120.rows[0].h, 720, "box height / interior rows stay 720 when kickHeight is 120");
  const front120 = allParts([cab120], sDefault).find((p) => p.panelKey === "kick-front");
  import_strict.default.ok(front120 && Math.max(front120.w, front120.h) === 790 && Math.min(front120.w, front120.h) === 120, "per-cabinet kickHeight=120 controls part height");
  import_strict.default.equal(sameConfig(cabNoKick, cab120), false, "sameConfig distinguishes different kickHeight values");
  const wallCab = makeCabinet("wall", 800, 720, 350, "WallUnit", sDefault, { kickHeight: 100, hasToeKick: true });
  import_strict.default.equal(kickH(wallCab, sDefault), 0);
  import_strict.default.ok(!allParts([wallCab], sDefault).some((p) => p.name.includes("Toe kick")), "wall unit omits toe kick");
  const qMethod = methods.find((m) => m.id === QARNAWI_METHOD_ID);
  const qSettings = migrateSettings(applyMethodWorkshopSettings({ ...baseSettings, activeMethodId: QARNAWI_METHOD_ID }, qMethod));
  import_strict.default.equal(qSettings.shelfFrontSetback, 20);
  import_strict.default.equal(qSettings.shelfGapMin, 400);
  import_strict.default.equal(qSettings.shelfGapMax, 450);
  import_strict.default.equal(qSettings.shelfGapTarget, 425);
  import_strict.default.equal(qSettings.shelfHolesPerSide, 1);
  import_strict.default.equal(qSettings.shelfHoleCenter, 59);
  import_strict.default.equal(recommendedShelves(900, qSettings), 1, "Qarnawi recommends 1 shelf for 900mm height (~442mm gap in 400-450 range)");
  const qShelfCab = makeCabinet("doorBase", 800, 900, 575, "QarnawiShelfCab", qSettings, { kickHeight: 0, hasToeKick: false });
  qShelfCab.hasFronts = true;
  qShelfCab.hasBack = true;
  qShelfCab.methodId = QARNAWI_METHOD_ID;
  qShelfCab.rows[0].h = 900;
  qShelfCab.rows[0].columns = [mkColumn({ shelves: 1 })];
  const iShelfCab = makeCabinet("doorBase", 800, 900, 575, "IzzatShelfCab", qSettings, { kickHeight: 0, hasToeKick: false });
  iShelfCab.hasFronts = true;
  iShelfCab.hasBack = true;
  iShelfCab.methodId = IZZAT_METHOD_ID;
  iShelfCab.rows[0].h = 900;
  iShelfCab.rows[0].columns = [mkColumn({ shelves: 1 })];
  const qParts = generateCabinetParts(qShelfCab, qSettings);
  const qShelf = qParts.find((p) => p.name.startsWith("Shelf"));
  const qSideL = qParts.find((p) => p.panelKey === "side-L");
  const qShelfHoles = qSideL.holes.filter((h) => h.kind === "shelf");
  import_strict.default.equal(qShelf.h, qSideL.w - 20, "Qarnawi shelf depth = carcass depth - 20mm");
  import_strict.default.equal(qShelfHoles.length, 2, "Qarnawi drills 1 pin hole front + 1 pin hole back per shelf (2 total on Side L)");
  import_strict.default.ok(qShelfHoles.some((h) => h.x === 59) && qShelfHoles.some((h) => h.x === qSideL.w - 59), "Qarnawi shelf holes centered at 59mm from front and rear edges");
  import_strict.default.equal(validateCabinet(qShelfCab, qSettings).filter((v) => v.msg.includes("Shelf spacing")).length, 0, "Qarnawi 900mm 1-shelf spacing passes 400-450mm validation without warning");
  const iParts = generateCabinetParts(iShelfCab, qSettings);
  const iShelf = iParts.find((p) => p.name.startsWith("Shelf"));
  const iSideL = iParts.find((p) => p.panelKey === "side-L");
  const iShelfHoles = iSideL.holes.filter((h) => h.kind === "shelf");
  import_strict.default.equal(iShelf.h, iSideL.w - 5, "Izzat shelf depth = carcass depth - 5mm even when active project method is Qarnawi");
  import_strict.default.equal(iShelfHoles.length, 6, "Izzat keeps 3 pin holes per side edge (6 total on Side L)");
  import_strict.default.ok(iShelfHoles.some((h) => h.x === 39), "Izzat keeps 39mm edge setback");
}
console.log("PASS polyboard: workshop 16.5mm method, cab #9 divider alignment/centering, Khazana presets, shop drawing, client quote, and all-user audit");
