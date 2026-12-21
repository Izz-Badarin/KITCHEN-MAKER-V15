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

// tests/workshopSpeed.regression.test.ts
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
function resolveCabinetShelfSettings(cab, S2) {
  const list = S2.manufacturingMethods?.length ? S2.manufacturingMethods : defaultManufacturingMethods();
  const method = (cab?.methodId ? list.find((m) => m.id === cab.methodId) : void 0) ?? list.find((m) => m.id === S2.activeMethodId);
  if (!method) return S2;
  const isExplicitCabMethod = Boolean(cab?.methodId && cab.methodId !== S2.activeMethodId);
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
function resolveCabinetMethod(cab, S2) {
  const list = S2.manufacturingMethods?.length ? S2.manufacturingMethods : defaultManufacturingMethods();
  const base = list.find((m) => m.id === cab.methodId) ?? list.find((m) => m.id === S2.activeMethodId) ?? list[0];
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
function solveCarcassJoints(cab, S2, method, boxH, frontThkVal, backThkVal) {
  const T = S2.bodyThk;
  const W = cab.width;
  const insideW = Math.max(40, W - 2 * T);
  const topOver = method.structure.topPriority === "overpass";
  const bottomOver = method.structure.bottomPriority === "overpass";
  const backMode = method.structure.backMode;
  const plinthMode = method.structure.plinthMode;
  const deductFront = method.structure.carcassDepthMode !== "deduct-back-only";
  const frontDeduction = deductFront && cab.hasFronts !== false ? frontThkVal : 0;
  const appliedBackDeduction = backMode === "applied" && cab.hasBack !== false ? backThkVal : 0;
  const depthMm = Math.max(40, cab.depth - frontDeduction - appliedBackDeduction);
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
var plyMaterialOf = (S2, cab) => plyMaterialById(S2, cab.matId);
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
function resolveDrawerProfile(id, S2) {
  const list = normalizeDrawerProfiles(S2?.drawerProfiles);
  return list.find((p) => p.id === id) ?? list.find((p) => p.id === S2?.defaultDrawerProfileId) ?? list.find((p) => p.id === UNIVERSAL_PROFILE_ID) ?? list.find((p) => p.id === DOMICILE_PROFILE_ID) ?? list[0];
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
  custom: { label: "Custom Cabinet", desc: "Blank cabinet \u2014 configure everything", dims: [600, 720, 560], kick: true, kitchen: false },
  base: { label: "Base Unit", desc: "Floor unit with toe kick", dims: [600, 720, 560], kick: true, kitchen: true },
  doorBase: { label: "Door Base", desc: "Floor unit with double doors and shelf", dims: [600, 720, 560], kick: true, kitchen: true },
  sinkBase: { label: "Sink Base", desc: "Double-door floor unit with clear interior", dims: [900, 720, 560], kick: true, kitchen: true },
  cooktopBase: { label: "Cooktop Drawer Base", desc: "Shallow top drawer and two deep drawers", dims: [800, 720, 560], kick: true, kitchen: true },
  wall: { label: "Wall Unit", desc: "No kick, wall hung", dims: [600, 720, 350], kick: false, kitchen: true },
  openWall: { label: "Open Wall Shelves", desc: "Wall-mounted open shelving", dims: [600, 720, 350], kick: false, kitchen: true },
  tall: { label: "Tall Unit", desc: "Pantry / oven housing", dims: [600, 2100, 560], kick: true, kitchen: true },
  fridgeHousing: { label: "Refrigerator Housing", desc: "Full-height appliance opening with top storage", dims: [900, 2100, 650], kick: true, kitchen: true },
  cornerBase: { label: "Corner Base", desc: "5-sided pentagon footprint", dims: [900, 720, 900], kick: true, kitchen: true },
  cornerWall: { label: "Corner Wall", desc: "5-sided, wall hung", dims: [700, 720, 700], kick: false, kitchen: true },
  baseDoorFixed: { label: "Base + Door & Fixed", desc: "Door over fixed panel", dims: [600, 720, 560], kick: true, kitchen: false },
  L: { label: "L Cabinet", desc: "Side panels notched at top-front corner", dims: [600, 720, 560], kick: true, kitchen: true },
  C: { label: "C Cabinet", desc: "Side panels with top + mid notches", dims: [600, 720, 560], kick: true, kitchen: true }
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
var NARROW_EMPTY_CABINET_WIDTH_MM = 200;
var DEFAULT_STRETCHER_RAIL_DEPTH_MM = 100;
var DEFAULT_SINK_RAIL_DEPTH_MM = 80;
var isNarrowEmptyCabinet = (c) => Number.isFinite(c.width) && c.width < NARROW_EMPTY_CABINET_WIDTH_MM || Number.isFinite(c.depth) && c.depth < NARROW_EMPTY_CABINET_WIDTH_MM;
var effectiveHasBack = (c) => c.hasBack !== false && !isNarrowEmptyCabinet(c);
var resolvedTopRailDepth = (c) => typeof c.topRailDepth === "number" && Number.isFinite(c.topRailDepth) && c.topRailDepth > 0 ? c.topRailDepth : c.boxType === "sink" ? DEFAULT_SINK_RAIL_DEPTH_MM : DEFAULT_STRETCHER_RAIL_DEPTH_MM;
var resolvedBottomRailDepth = (c) => typeof c.bottomRailDepth === "number" && Number.isFinite(c.bottomRailDepth) && c.bottomRailDepth > 0 ? c.bottomRailDepth : DEFAULT_STRETCHER_RAIL_DEPTH_MM;
function kitchenHiddenDeductMm(dr, drawerSettings) {
  if (!dr.hidden) return 0;
  return dr.hiddenDeductMode === "half" ? 25 : drawerSettings.kitchenDrawerHiddenExtra ?? 50;
}
var backThkOf = (c, S2) => effectiveHasBack(c) && c.backMaterial === "plywood" ? S2.bodyThk : S2.backThk;
var carcassDepth = (c, S2) => {
  const deductFront = resolveCabinetMethod(c, S2).structure.carcassDepthMode !== "deduct-back-only";
  return Math.max(40, c.depth - (deductFront && c.hasFronts !== false ? frontThk(c, S2) : 0) - (effectiveHasBack(c) ? backThkOf(c, S2) : 0));
};
function effectiveCarcassDepth(c, S2) {
  const method = resolveCabinetMethod(c, S2);
  if (method.structure.backMode === "applied") return carcassDepth(c, S2);
  const deductFront = method.structure.carcassDepthMode !== "deduct-back-only";
  return Math.max(40, c.depth - (deductFront && c.hasFronts !== false ? frontThk(c, S2) : 0));
}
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
function columnLayout(cab, row2, S2) {
  return columnLayoutIn(cab.width - 2 * S2.bodyThk, row2.columns ?? [], S2);
}
function coverThk(cv, S2) {
  const mat = cv.mat ?? "mdf";
  return Number.isFinite(cv.thk) && cv.thk > 0 ? cv.thk : mat === "mdf" ? S2.mdfThk : S2.bodyThk;
}
var coverW0 = (cab, cv) => Number.isFinite(cv.w) && cv.w > 0 ? cv.w : cv.side === "T" || cv.side === "B" ? cab.width : cab.depth;
var coverH0 = (cab, cv) => Number.isFinite(cv.h) && cv.h > 0 ? cv.h : cv.side === "T" || cv.side === "B" ? cab.depth : cab.height;
var coverLeftThk = (cab, S2, covers = cab.covers ?? []) => {
  const l = covers.find((c) => c.side === "L");
  return l ? coverThk(l, S2) : 0;
};
var coverRightThk = (cab, S2, covers = cab.covers ?? []) => {
  const r = covers.find((c) => c.side === "R");
  return r ? coverThk(r, S2) : 0;
};
var coverSpanWidth = (cab, S2, covers = cab.covers ?? []) => Math.round((cab.width + coverLeftThk(cab, S2, covers) + coverRightThk(cab, S2, covers)) * 10) / 10;
function coverPanelDims(cab, S2, cv, covers = cab.covers ?? []) {
  const thk = coverThk(cv, S2);
  const w0 = coverW0(cab, cv);
  const w = cv.side === "T" || cv.side === "B" ? Math.max(Math.max(5, w0), coverSpanWidth(cab, S2, covers)) : Math.max(5, w0);
  return { w: Math.round(w * 10) / 10, h: Math.max(5, Math.round(coverH0(cab, cv) * 10) / 10), thk };
}
function columnFaceWidth(_cab, lay, S2) {
  const T = S2.bodyThk;
  return lay.w + (lay.first ? T : T / 2) + (lay.last ? T : T / 2);
}
function methodDefaultProfileId(dr, S2, cab) {
  if (dr.profileId) return dr.profileId;
  if (!cab) return void 0;
  const methodProfId = resolveCabinetMethod(cab, S2).defaultDrawerProfileId;
  if (methodProfId && methodProfId !== UNIVERSAL_PROFILE_ID) return methodProfId;
  return void 0;
}
function drawerProfileOf(dr, S2, cab) {
  const effectiveId = methodDefaultProfileId(dr, S2, cab);
  if (effectiveId) {
    const liveProfile = S2.drawerProfiles?.find((profile) => profile.id === effectiveId);
    if (liveProfile) return liveProfile;
    if (dr.profileSnapshot?.id === effectiveId) return dr.profileSnapshot;
  }
  return resolveDrawerProfile(effectiveId, S2);
}
function drawerSettingsFor(drawer, S2, isKitchen = false, cab) {
  const effectiveId = methodDefaultProfileId(drawer, S2, cab);
  const profile = drawerProfileOf(drawer, S2, cab);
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
function drawerBoxDims(faceW, drawer, S2, cab) {
  const drawerSettings = drawerSettingsFor(drawer, S2, false, cab);
  const slideMm = drawer.slideDepthCm * 10;
  const prof = drawerProfileOf(drawer, S2, cab);
  const backDeduct = drawer.boxBackDeductOverride ?? drawerSettings.drawerBoxBackDeduct;
  const depthFix = drawer.boxDepthFixOverride ?? drawerSettings.drawerBoxDepthFix;
  const boxW = Math.max(drawerSettings.drawerBoxMinWidth, faceW - S2.bodyThk - backDeduct - (drawer.hidden ? drawerSettings.drawerBoxHiddenExtra : 0));
  const boxD = Math.max(drawerSettings.drawerBoxMinDepth, slideMm - depthFix);
  const sideH = Math.max(drawerSettings.drawerSideMinHeight, drawer.frontHeight - drawerSettings.drawerSideHeightDeduct);
  const fbH = Math.max(drawerSettings.drawerFrontBackMinHeight, sideH - drawerSettings.drawerFrontBackHeightDeduct);
  return { slideMm, boxW, boxD, sideH, fbH, backDeduct, profile: prof };
}
function drawerHoleHeights(drawers, S2, cab) {
  let cum = 0;
  return drawers.map((d, i) => {
    const drawerSettings = d.slideDepthCm ? drawerSettingsFor(d, S2, false, cab) : S2;
    const yStart = drawerSettings.drawerHoleYStart ?? FIRST_DRAWER_HOLE_HEIGHT;
    const yStep = drawerSettings.drawerHoleYStep ?? DRAWER_HEIGHT_INCREMENT;
    const y = i === 0 ? yStart : yStep + cum;
    cum += d.frontHeight;
    return y;
  });
}
function kitchenHoleHeights(drawers, S2, cab) {
  const n = drawers.length;
  const hasManualLast = drawers.some((d) => d.isLastDrawer !== void 0);
  const lastIndex = hasManualLast ? drawers.findIndex((d) => d.isLastDrawer === true) : n - 1;
  let cum = 0;
  return drawers.map((d, i) => {
    const drawerSettings = d.slideDepthCm ? drawerSettingsFor(d, S2, true, cab) : S2;
    const start = drawerSettings.kitchenHoleYStart ?? KITCHEN_FIRST_HOLE_Y;
    const last = drawerSettings.kitchenHoleLastOffset ?? KITCHEN_LAST_DRAWER_OFFSET;
    const y = i === lastIndex ? cum + last : i === 0 ? start : start + cum;
    cum += d.frontHeight;
    return y;
  });
}
function autoDrawerHoleY(drawers, isKitchen, i, S2, cab) {
  const ys = isKitchen ? kitchenHoleHeights(drawers, S2, cab) : drawerHoleHeights(drawers, S2, cab);
  return ys[Math.min(i, Math.max(0, ys.length - 1))];
}
function effectiveDrawerHoleY(dr, drawers, isKitchen, i, S2, cab) {
  return typeof dr.yOffset === "number" && Number.isFinite(dr.yOffset) ? dr.yOffset : autoDrawerHoleY(drawers, isKitchen, i, S2, cab);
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
function resolveSlidePatternX(dr, isKitchen, S2, cab) {
  if (dr.holePatternX && dr.holePatternX.length) return dr.holePatternX;
  const dCm = Math.round(dr.slideDepthCm);
  const key = String(dCm);
  const effectiveId = methodDefaultProfileId(dr, S2, cab);
  if (effectiveId) {
    const profile = drawerProfileOf(dr, S2, cab);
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
function generateCabinetParts(cab, S2) {
  const T = S2.bodyThk;
  const parts = [];
  const cabinetPly = plyMaterialOf(S2, cab);
  const method = resolveCabinetMethod(cab, S2);
  const mk = (p) => {
    const partPly = p.material === "plywood" ? plyMaterialById(S2, p.matId ?? cabinetPly.id) : null;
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
  if (isCorner(cab.type)) buildCorner(cab, S2, mk, T);
  else if (stackOn(cab)) buildStackedBody(cab, S2, mk, T);
  else buildBody(cab, S2, mk, T);
  (cab.covers ?? []).forEach((cv) => {
    const mat = cv.mat ?? "mdf";
    const dims = coverPanelDims(cab, S2, cv);
    const thk = dims.thk;
    const w = dims.w;
    const h = dims.h;
    const label = cv.side === "L" ? "Left" : cv.side === "R" ? "Right" : cv.side === "T" ? "Top" : "Bottom";
    const tB = cv.side === "T" || cv.side === "B";
    const finish = mat === "mdf" ? cv.finish ?? S2.mdfFinish : "white";
    const matId = mat === "plywood" ? cv.matId ?? plyMaterialOf(S2, cab).id : void 0;
    const matName = mat === "mdf" ? finish === "oak" ? `MDF oak ${thk}mm` : `MDF white ${thk}mm` : `plywood ${thk}mm`;
    const spanNote = tB ? ` \xB7 spans cabinet ${Math.round(cab.width)} + L/R covers \u2192 ${Math.round(w)} (centered)` : "";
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
function buildBody(cab, S2, mk, T) {
  const kick = kickH(cab, S2);
  const BH = cab.height - kick;
  const cabinetPly = plyMaterialOf(S2, cab);
  const W = cab.width;
  const method = resolveCabinetMethod(cab, S2);
  const customMethod = methodUsesCustomGeometry(method);
  const joint = solveCarcassJoints(cab, S2, method, BH, frontThk(cab, S2), backThkOf(cab, S2));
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
  const slotFromFront = cab.slotFromFront != null && cab.slotFromFront > 0 ? cab.slotFromFront : S2.slotFromFront;
  if (slot !== "none" && !notch) {
    const sw = Math.max(6, S2.slotWidth);
    const cx = D - Math.max(sw, slotFromFront);
    const x1 = cx - sw / 2;
    const x2 = cx + sw / 2;
    if (x1 > 8 && x2 < D - 8) {
      const targets = slot === "left" ? [sideL] : slot === "right" ? [sideR] : [sideL, sideR];
      targets.forEach((sp) => {
        const isR = sp === sideR;
        sp.grooves.push({ x1: isR ? D - x2 : x1, y1: 0, x2: isR ? D - x1 : x2, y2: sp.h, width: sw, kind: "slot" });
        sp.note = `${sp.note} \xB7 slot ${sw}mm @ ${Math.round(slotFromFront)}mm from front${isR ? " (mirrored)" : ""}`;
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
  if (effectiveHasBack(cab) && !notch && (joint.backMode === "grooved" || joint.backMode === "rabbeted")) {
    const gx1 = joint.backInsetFromRear;
    const gx2 = gx1 + joint.grooveWidthMm;
    if (gx2 < D - 12) {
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
      w: Math.max(20, cab.depth - 75 - T),
      h: kick,
      qty: 2,
      material: "plywood",
      thickness: T,
      matId: defaultPlyId(S2),
      note: "plinth side ((D - 75) - T)"
    });
  }
  if (effectiveHasBack(cab)) {
    const plyBack = cab.backMaterial === "plywood";
    const backT = plyBack ? T : S2.backThk;
    const modeNote = joint.backMode === "grooved" ? ` \xB7 grooved (+${joint.grooveDepthMm}mm dado)` : joint.backMode === "rabbeted" ? ` \xB7 rabbeted (+${joint.grooveDepthMm}mm)` : joint.backMode === "inset" ? " \xB7 inset" : "";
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
      note: plyBack ? `full cabinet back \xB7 PLYWOOD ${backT}mm \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}` : `full cabinet back \xB7 follows ${cabinetPly.name} \xB7 ${S2.backThk}mm${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}`
    });
  }
  const fullDoorCols = fullDoorColumns(cab);
  let y0 = 0;
  cab.rows.forEach((row2, ri) => {
    const lays = columnLayout(cab, row2, S2);
    if (ri > 0) {
      const isQarnawiRow = method.id === QARNAWI_METHOD_ID;
      const cabSRow = isQarnawiRow ? resolveCabinetShelfSettings(cab, S2) : null;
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
    const divDepth = method.id === QARNAWI_METHOD_ID ? Math.max(40, D - resolveCabinetShelfSettings(cab, S2).shelfFrontSetback) : D;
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
        note: `${method.id === QARNAWI_METHOD_ID ? `shelf depth (D \u2212 ${resolveCabinetShelfSettings(cab, S2).shelfFrontSetback}mm)` : "side depth"} \xD7 row \u2212 ${S2.dividerDeduct}mm \xB7 banding: front${oppositeL ? " (opposite Side L)" : ""}`
      });
      lay.divider = dv;
    });
    lays.forEach((lay, ci) => {
      const faceW = lays.length === 1 ? W : columnFaceWidth(cab, lay, S2);
      const tag = lays.length > 1 ? ` R${ri + 1}C${ci + 1}` : ` R${ri + 1}`;
      buildColumn(cab, S2, mk, lay, faceW, row2.h, y0, tag, {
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
        dividerRowY: y0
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
function buildStackedBody(cab, S2, mk, T) {
  const kick = kickH(cab, S2);
  const cabinetPly = plyMaterialOf(S2, cab);
  const W = cab.width;
  const method = resolveCabinetMethod(cab, S2);
  const heights = stackedHeights(cab);
  const fullH = heights.reduce((a, h) => a + h, 0) - kick;
  const slot = cab.slot ?? "none";
  const fullDoorCols = fullDoorColumns(cab);
  const cabDoor = cab.fullDoor && cab.fullDoor !== "off";
  heights.forEach((bh, bi) => {
    const bKick = bi === 0 ? kick : 0;
    const bH = Math.max(40, bh - bKick);
    const joint = solveCarcassJoints(cab, S2, method, bH, frontThk(cab, S2), backThkOf(cab, S2));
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
    const slotFromFront2 = cab.slotFromFront != null && cab.slotFromFront > 0 ? cab.slotFromFront : S2.slotFromFront;
    if (slot !== "none") {
      const sw = Math.max(6, S2.slotWidth);
      const cx = D - Math.max(sw, slotFromFront2);
      const x1 = cx - sw / 2;
      const x2 = cx + sw / 2;
      if (x1 > 8 && x2 < D - 8) {
        const targets = slot === "left" ? [sideL] : slot === "right" ? [sideR] : [sideL, sideR];
        targets.forEach((sp) => {
          const isR = sp === sideR;
          sp.grooves.push({ x1: isR ? D - x2 : x1, y1: 0, x2: isR ? D - x1 : x2, y2: sp.h, width: sw, kind: "slot" });
          sp.note = `${sp.note} \xB7 slot ${sw}mm @ ${Math.round(slotFromFront2)}mm from front${isR ? " (mirrored)" : ""}`;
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
    if (effectiveHasBack(cab) && (joint.backMode === "grooved" || joint.backMode === "rabbeted")) {
      const gx1 = joint.backInsetFromRear;
      const gx2 = gx1 + joint.grooveWidthMm;
      if (gx2 < D - 12) {
        sideL.grooves.push({ x1: gx1, y1: 0, x2: gx2, y2: sideL.h, width: joint.grooveWidthMm, kind: "back-groove" });
        sideR.grooves.push({ x1: D - gx2, y1: 0, x2: D - gx1, y2: sideR.h, width: joint.grooveWidthMm, kind: "back-groove" });
        topPart.grooves.push({ x1: 0, y1: gx1, x2: topPart.w, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
        bottomPart.grooves.push({ x1: 0, y1: gx1, x2: bottomPart.w, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
        const bgLabel = ` \xB7 back ${joint.backMode} ${Math.round(joint.grooveWidthMm * 10) / 10}mm @ ${Math.round(gx1)}mm from rear`;
        sideL.note += bgLabel;
        sideR.note += bgLabel;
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
        w: Math.max(20, cab.depth - 75 - T),
        h: bKick,
        qty: 2,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S2),
        note: "plinth side ((D - 75) - T)"
      });
    }
    if (effectiveHasBack(cab)) {
      const plyBack = cab.backMaterial === "plywood";
      const backT = plyBack ? T : S2.backThk;
      const modeNote = joint.backMode === "grooved" ? ` \xB7 grooved (+${joint.grooveDepthMm}mm dado)` : joint.backMode === "rabbeted" ? ` \xB7 rabbeted (+${joint.grooveDepthMm}mm)` : joint.backMode === "inset" ? " \xB7 inset" : "";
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
    }
    const rows = cab.rows.map((r, i) => ({ r, i })).filter(({ r }) => (r.box ?? 0) === bi);
    let y0 = 0;
    rows.forEach(({ r, i }, idx) => {
      const lays = columnLayout(cab, r, S2);
      const jointBox = joint;
      if (idx > 0) {
        const isQarnawiRow = method.id === QARNAWI_METHOD_ID;
        const cabSRow = isQarnawiRow ? resolveCabinetShelfSettings(cab, S2) : null;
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
      const stackDivDepth = stackMethod.id === QARNAWI_METHOD_ID ? Math.max(40, jointBox.depthMm - resolveCabinetShelfSettings(cab, S2).shelfFrontSetback) : jointBox.depthMm;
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
          note: `${stackMethod.id === QARNAWI_METHOD_ID ? `shelf depth (D \u2212 ${resolveCabinetShelfSettings(cab, S2).shelfFrontSetback}mm)` : "side depth"} \xD7 row \u2212 ${S2.dividerDeduct}mm \xB7 banding: front${stackOppositeL ? " (opposite Side L)" : ""}`
        });
        lay.divider = dv;
      });
      lays.forEach((lay, ci) => {
        const faceW = lays.length === 1 ? W : columnFaceWidth(cab, lay, S2);
        const tag = `${bTag} R${i + 1}${lays.length > 1 ? `C${ci + 1}` : ""}`;
        buildColumn(cab, S2, mk, lay, faceW, r.h, y0, tag, {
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
          dividerRowY: y0
        });
      });
      y0 += r.h;
    });
    applyJointFittings(topPart, sideL, "left", "top", joint.topOver, method.fittings.topSide, T, false);
    applyJointFittings(topPart, sideR, "right", "top", joint.topOver, method.fittings.topSide, T, true);
    applyJointFittings(bottomPart, sideL, "left", "bottom", joint.bottomOver, method.fittings.bottomSide, T, false);
    applyJointFittings(bottomPart, sideR, "right", "bottom", joint.bottomOver, method.fittings.bottomSide, T, true);
  });
  if (cabDoor) genCabinetFullDoor(S2, mk, cab);
}
function buildColumn(cab, S2, mk, lay, faceW, rowH, y0, tag, sides) {
  const T = S2.bodyThk;
  const cabS = resolveCabinetShelfSettings(cab, S2);
  const col = lay.col;
  const D = sides.depthMm ?? effectiveCarcassDepth(cab, S2);
  const ySideOff = sides.sideYOffset ?? 0;
  const topOver = sides.topOver === true;
  const centerDivY = sides.centerDividerY !== false;
  const shortDivThreshold = sides.shortDividerThresholdMm ?? 330;
  const narrowEmpty = isNarrowEmptyCabinet(cab);
  const hasDr = !narrowEmpty && columnHasDrawers(col);
  const rowY = sides.rowY ?? 0;
  const divBaseH = sides.dividerRowH ?? rowH;
  const divBaseY = sides.dividerRowY ?? rowY;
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
      const subMethod = resolveCabinetMethod(cab, S2);
      const subDivDepth = subMethod.id === QARNAWI_METHOD_ID ? Math.max(40, D - cabS.shelfFrontSetback) : D;
      subLays.forEach((sl, sci) => {
        if (!sl.last)
          mk({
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
        const subFaceW = subLays.length === 1 ? lay.w : sl.w + T;
        buildColumn(cab, S2, mk, sl, subFaceW, subH, sy, `${tag}.${si + 1}${subLays.length > 1 ? `C${sci + 1}` : ""}`, {
          L: sides.L,
          R: sides.R,
          first: sides.first && sl.first,
          last: sides.last && sl.last,
          dividerL: sides.dividerL,
          dividerR: sides.dividerR,
          rowY: sy,
          depthMm: D,
          sideYOffset: ySideOff,
          topOver,
          centerDividerY: centerDivY,
          shortDividerThresholdMm: shortDivThreshold,
          dividerRowH: divBaseH,
          dividerRowY: divBaseY
        });
      });
      sy += subH;
    });
    return;
  }
  const drillLeft = (x, y, dia, kind, forcedY) => {
    const part = sides.first ? sides.L : sides.dividerL;
    if (!part) return;
    const divYOff = !sides.first && centerDivY ? Math.max(0, (divBaseH - part.h) / 2) : 0;
    const rawY = !sides.first && forcedY !== void 0 ? forcedY : sides.first ? y - ySideOff : y - divBaseY - divYOff;
    const flipX = !sides.first && !!part.band.left && !part.band.right;
    const holeX = flipX ? D - x : x;
    part.holes.push({ x: holeX, y: clamp(rawY, 8, part.h - 8), dia, depth: 12, kind });
    if (kind === "slide") part.drawerSlideFrontEdge = flipX ? "left" : "right";
  };
  const drillRight = (x, y, dia, kind, forcedY) => {
    const part = sides.last ? sides.R : sides.dividerR;
    if (!part) return;
    const divYOff = !sides.last && centerDivY ? Math.max(0, (divBaseH - part.h) / 2) : 0;
    const rawY = !sides.last && forcedY !== void 0 ? forcedY : sides.last ? y - ySideOff : y - divBaseY - divYOff;
    const flipX = sides.last || !!part.band.left && !part.band.right;
    const holeX = flipX ? D - x : x;
    part.holes.push({ x: holeX, y: clamp(rawY, 8, part.h - 8), dia, depth: 12, kind });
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
  const hBox = narrowEmpty ? { enabled: false, boxW: 0, boxH: 0, boxD: 0, count: 0, effectiveDrawers: [] } : resolveHiddenDrawerBox(col, cab, S2, rowH);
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
    const effectiveCabWForDrawers = hBox.enabled ? hBox.boxW + S2.drawerBoxFrontDeduct : cab.width;
    const effectiveLayWForDrawers = hBox.enabled ? hBox.boxW : lay.w;
    activeDrawers.forEach((dr0, i) => {
      const dr = hBox.enabled ? { ...dr0, hidden: false, frontMdf: false } : dr0;
      const drawerSettings = drawerSettingsFor(dr, S2, cab.isKitchen, cab);
      const pattern = resolveSlidePatternX(dr, cab.isKitchen, drawerSettings, cab);
      const localHoleY = effectiveDrawerHoleY(dr, activeDrawers, cab.isKitchen, i, S2, cab);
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
        const subBank = drawerBank(sub, subH, S2);
        sub.drawers.forEach((dr, di) => {
          const d2 = dr;
          const drawerSettings = drawerSettingsFor(d2, S2, cab.isKitchen, cab);
          const pattern = resolveSlidePatternX(d2, cab.isKitchen, drawerSettings, cab);
          const ySub = clamp(y0 + si * subH + subBank.y + effectiveDrawerHoleY(d2, sub.drawers, cab.isKitchen, di, S2, cab), minSubDrawerY, maxSubDrawerY);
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
      cab,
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
    const railCenterX = D / 2;
    const minRailY = ySideOff + 8;
    const maxRailY = ySideOff + sides.L.h - 8;
    const RAIL_HOLE_OFFSET_CORRECTION = 86.5;
    const primaryY = col.railHeight != null ? clamp(y0 + col.railHeight - RAIL_HOLE_OFFSET_CORRECTION, minRailY, maxRailY) : clamp(ySideOff + sides.L.h - 70 - RAIL_HOLE_OFFSET_CORRECTION, minRailY, maxRailY);
    const railYs = rail === "double" ? [primaryY, clamp(y0 + S2.railDouble2 - RAIL_HOLE_OFFSET_CORRECTION, minRailY, maxRailY)] : [primaryY];
    railYs.forEach((yy) => {
      drillLeft(railCenterX, yy, railDia, "shelf");
      drillRight(railCenterX, yy, railDia, "shelf");
    });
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
function resolveHiddenDrawerBox(col, cab, S2, rowH) {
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
  const boxW = Math.max(S2.drawerBoxMinWidth, Math.round(cab.width - S2.dividerDeduct - 100));
  const sideInset = Math.max(0, Math.round((cab.width - S2.dividerDeduct - boxW) / 2));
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
function genStandardDrawer(S2, mk, dr, faceW, tag, i, cabOuterW, sectionW, cab) {
  const drawerSettings = drawerSettingsFor(dr, S2, false, cab);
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
  const cabMethod = cab ? resolveCabinetMethod(cab, S2) : null;
  const isQarnawi = cabMethod?.id === QARNAWI_METHOD_ID;
  const sideLen = isQarnawi ? slideMm + 25 : boxD;
  const slideRefLen = isQarnawi ? sideLen : slideMm;
  const slideOverhangMm = 2.5;
  const grooveLen = Math.max(drawerSettings.drawerGrooveMinLength, sideLen - drawerSettings.grooveShorter);
  const gInset = (sideLen - grooveLen) / 2;
  const side = mk({
    name: `${label} side${tag} #${i + 1}`,
    w: sideLen,
    h: sideH,
    drawerSlideLengthMm: slideRefLen,
    drawerSlideAxis: "x",
    drawerSlideGrooveOverhangMm: slideOverhangMm,
    qty: 2,
    material: "plywood",
    thickness: dt,
    band: { top: true },
    note: `groove ${drawerSettings.grooveWidth}mm \xD7 ${Math.round(grooveLen)}mm (slider ${Math.round(sideLen)}mm${isQarnawi ? " \xB7 slide+25" : ""} \u2212 ${drawerSettings.grooveShorter}) \xB7 overhang +${slideOverhangMm}mm/end @ ${drawerSettings.grooveFromBottom}mm from bottom`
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
  back.holes.push({ x: drawerSettings.drawerCornerHoleOffset, y: drawerSettings.drawerCornerHoleOffset, dia: drawerSettings.drawerCornerHoleDiameter, depth: dt, kind: "through" });
  back.holes.push({ x: fbW - drawerSettings.drawerCornerHoleOffset, y: drawerSettings.drawerCornerHoleOffset, dia: drawerSettings.drawerCornerHoleDiameter, depth: dt, kind: "through" });
  mk({
    name: `${label} box front${tag} #${i + 1}`,
    w: fbW,
    h: fbH,
    material: "plywood",
    thickness: dt,
    note: `outer width \u2212 ${drawerSettings.drawerBoxFrontDeduct} \u2212 ${backDeduct}${dr.hidden ? ` \u2212 ${drawerSettings.drawerBoxHiddenExtra} (hidden)` : ""}`
  });
  const cabinetPly = cab ? plyMaterialOf(S2, cab) : plyMaterialById(S2, null);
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
function genKitchenDrawer(S2, mk, dr, faceW, tag, i, cab) {
  const drawerSettings = drawerSettingsFor(dr, S2, true, cab);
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
function genCabinetFullDoor(S2, mk, cab) {
  const fd = cab.fullDoor;
  if (!fd || fd === "off") return;
  const kick = kickH(cab, S2);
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
    finish: S2.mdfFinish,
    mdfThk: S2.mdfThk,
    hingeBrand: "Universal 35mm",
    hasHandle: true,
    handlePos: "center",
    full: true,
    hingeCount: cab.fullDoorHinges,
    hOverride: cab.fullDoorHOverride != null && cab.fullDoorHOverride > 0 ? cab.fullDoorHOverride : void 0,
    wOverride: cab.fullDoorWOverride != null && cab.fullDoorWOverride > 0 ? cab.fullDoorWOverride : void 0
  };
  genDoor(S2, mk, door, cab.width, BH, " CABINET", "cab", {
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
function collectDoorObstacleBands(cab, S2, col, doorStartY, doorSpanH, isFullSpan) {
  const T = S2.bodyThk;
  const cabS = resolveCabinetShelfSettings(cab, S2);
  const bands = [];
  const pushCenter = (cy) => bands.push({ lo: cy - T / 2, hi: cy + T / 2 });
  if (isFullSpan) {
    let cumY = 0;
    const heights = stackOn(cab) ? stackedHeights(cab) : [cab.height];
    heights.forEach((bh, bi) => {
      const bKick = bi === 0 ? kickH(cab, S2) : 0;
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
function buildCorner(cab, S2, mk, T) {
  const kick = kickH(cab, S2);
  const BH = cab.height - kick;
  const W = cab.width;
  const D = cab.depth;
  const K = Math.min(220, Math.round(Math.min(W, D) * 0.32));
  const Ld = Math.round(Math.hypot(W - K, D - K));
  mk({ name: "Back panel R (wall)", w: W, h: BH, material: "plywood", thickness: T, band: { top: true } });
  mk({ name: "Back panel L (wall)", w: D, h: BH, material: "plywood", thickness: T, band: { top: true } });
  const bot = mk({ name: "Bottom (pentagon)", w: W, h: D, material: "plywood", thickness: T, grain: false, note: "5-sided" });
  bot.shape = "poly";
  bot.outline = pentagonOutline(W, D, K);
  if (cab.type === "cornerWall") {
    const top = mk({ name: "Top (pentagon)", w: W, h: D, material: "plywood", thickness: T, grain: false, note: "5-sided" });
    top.shape = "poly";
    top.outline = pentagonOutline(W, D, K);
  }
  if (kick > 0 && S2.kickInNesting !== false) {
    mk({
      panelKey: "kick-front",
      name: "Toe kick front",
      w: Math.max(20, Ld - 20),
      h: kick,
      material: "plywood",
      thickness: T,
      matId: defaultPlyId(S2),
      note: "corner front plinth \xB7 75mm front setback"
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
      note: "plinth side ((D - 75) - T)"
    });
  }
  cab.rows.forEach((row2, ri) => {
    const col = row2.columns[0];
    if (!col) return;
    if (col.shelves > 0 && !columnHasDrawers(col)) {
      const sh = mk({
        name: `Corner shelf R${ri + 1}`,
        w: W - 2 * T - 4,
        h: D - 2 * T - 4,
        qty: col.shelves,
        material: "plywood",
        thickness: T,
        grain: false,
        note: "5-sided"
      });
      sh.shape = "poly";
      sh.outline = pentagonOutline(sh.w, sh.h, K);
    }
    if (col.door) genDoor(S2, mk, col.door, Ld, row2.h, ` R${ri + 1}`);
    if (columnHasDrawers(col)) col.drawers.forEach((dr, i) => genStandardDrawer(S2, mk, dr, Ld, ` R${ri + 1}`, i, void 0, void 0, cab));
  });
}
var r2 = (n) => Math.round(n * 100) / 100;
var cutoutSignature = (p) => (p.cutouts ?? []).map((c) => `${c.shape},${r2(c.x)},${r2(c.y)},${r2(c.width ?? 0)},${r2(c.height ?? 0)},${r2(c.diameter ?? 0)},${c.label ?? ""}`).join(";");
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
    const note = mat === "mdf" ? `raw panel \xB7 MDF ${thk}mm \xB7 ${finish === "oak" ? "oak \xB7 banding: LWLW" : "white \xB7 no banding"}` : mat === "back" ? `raw panel \xB7 veneer ${thk}mm` : `raw panel \xB7 plywood ${thk}mm \xB7 banding: LWLW`;
    out.push({
      cabId: `panel:${pn.id}`,
      cabName: "Panel",
      name: numLabel ? `${numLabel} \xB7 ${baseName}` : baseName,
      w: Math.max(5, Math.round(pn.w * 10) / 10),
      h: Math.max(5, Math.round(pn.h * 10) / 10),
      qty: pack,
      material: mat,
      thickness: thk,
      // Resolve plywood & back material id through the library so extra panels with
      // the same material & thickness always merge into the existing sheet pool.
      matId: mat === "plywood" || mat === "back" ? plyMaterialById(S2, pn.matId ?? null).id : void 0,
      band: mat === "plywood" ? { top: true, bottom: true, left: true, right: true } : mat === "mdf" ? mdfBand(S2, finish) : {},
      holes: [],
      grooves: [],
      shape: "rect",
      outline: [],
      grain,
      note: pack > 1 ? `${note} \xB7 pack \xD7${pack}` : note
    });
  }
  return out;
}
var CUT_LIST_SLIDE_GROOVE_OVERHANG_MM = 2.5;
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
function allParts(cabs, S2, ov = {}, panels = [], rot = {}, skip = {}, size = {}, cutList = {}) {
  const panelParts = generatePanelParts(panels, S2).map(rotatePartOnce);
  const rotated = cabs.flatMap((c) => generateCabinetParts(c, S2)).map(rotatePartOnce);
  const out = applyGrain(applyManualRotation([...panelParts, ...rotated], rot), S2, ov);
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
    S2.qarnawiSpareKick115Fill !== false ? 1 : 0,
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
function isToeKickPart(part) {
  if (part.cabId === "spare:qarnawi-kick-115") return false;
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
      const area = p.w * p.h;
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
function layoutIsValid(sheets, SW, SH) {
  const EPS = 0.01;
  for (const s of sheets) {
    const p = s.placed;
    for (let i = 0; i < p.length; i++) {
      const a = p[i];
      if (a.x < -EPS || a.y < -EPS || a.x + a.w > SW + EPS || a.y + a.h > SH + EPS) return false;
      for (let j = i + 1; j < p.length; j++) {
        const b = p[j];
        if (a.x + a.w > b.x + EPS && b.x + b.w > a.x + EPS && a.y + a.h > b.y + EPS && b.y + b.h > a.y + EPS) return false;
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
  const EPS = 0.05;
  const minSep = Math.max(0, clr - EPS);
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
    g = fillQarnawiSpareToeKicks(unpadGroupSlideGrooves(finalizeGroupWithOffcuts(g, offcutSheets, rawItems), S2), S2);
    out.push(stampGroupInstanceKeys(g));
  });
  out.sort((a, b) => a.key.localeCompare(b.key));
  primeNestCache(parts, S2, out);
  return out;
}
var QARNAWI_SPARE_METHOD_ID = "method-mohammad-qarnawi";
var SPARE_TOE_KICK_WIDTH_MM = 115;
var SPARE_TOE_KICK_MIN_LEN_MM = 400;
function isSpareToeKickPart(part) {
  return part.cabId === "spare:qarnawi-kick-115";
}
function rectsOverlapWithGap(a, b, gap) {
  return a.x < b.x + b.w + gap - 1e-3 && a.x + a.w + gap > b.x + 1e-3 && a.y < b.y + b.h + gap - 1e-3 && a.y + a.h + gap > b.y + 1e-3;
}
function fillQarnawiSpareToeKicks(group, S2) {
  if (S2.activeMethodId !== QARNAWI_SPARE_METHOD_ID) return group;
  if (S2.qarnawiSpareKick115Fill === false) return group;
  if (group.material !== "plywood" || !group.sheets.length) return group;
  const clr = Math.max(0, S2.partClearance || (S2.bitDiameter ? S2.bitDiameter * 1.05 : 4.01));
  const origin = S2.cncSimulation?.origin ?? "bottom-left";
  const clampAxis = group.clampAxis ?? (S2.nestDirection === "Y" ? "Y" : "X");
  const margins = nestSheetEdgeMargins(S2.sheetMargin ?? 0, clr, origin, clampAxis, S2.bitDiameter);
  const margin = Math.max(0, S2.sheetMargin ?? 0);
  const stripW = SPARE_TOE_KICK_WIDTH_MM;
  const minLen = SPARE_TOE_KICK_MIN_LEN_MM;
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
        if (!S2.grainLock && fr2.h >= minLen && fr2.w >= stripW) {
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
        if (px + pw > maxX + 1e-3 || py + ph > maxY + 1e-3) continue;
        const candBox = { x: px, y: py, w: pw, h: ph };
        if (allPlaced.some((existing) => rectsOverlapWithGap(candBox, existing, clr))) continue;
        const sparePart = {
          cabId: "spare:qarnawi-kick-115",
          cabName: "Spare 115mm",
          name: `Toe Kick Spare 115x${stripLen}`,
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
          note: "Spare 115mm toe-kick strip filled from sheet remnant"
        };
        const pp = {
          part: sparePart,
          x: Number(px.toFixed(2)),
          y: Number(py.toFixed(2)),
          w: pw,
          h: ph,
          rotated: !best.horizontal
        };
        allPlaced.push(pp);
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
    if (!added.length) return sheet;
    groupSpareCount += added.length;
    const addedArea = added.reduce((sum, p) => sum + p.w * p.h, 0);
    const nextUsedArea = sheet.usedArea + addedArea;
    const sheetArea = Math.max(1, sheet.sheetW * sheet.sheetH);
    const remainingOffcuts = freeRects.filter((r) => r.w >= S2.minOffcut && r.h >= S2.minOffcut).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 1).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h }));
    return {
      ...sheet,
      placed: allPlaced,
      usedArea: nextUsedArea,
      util: Math.min(1, nextUsedArea / sheetArea),
      offcuts: remainingOffcuts.length ? remainingOffcuts : sheet.offcuts.filter((o) => !added.some((a) => rectsOverlapWithGap(o, a, clr))),
      spareKickCount: added.length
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
    spareKickCount: groupSpareCount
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
  const EPS = 1e-4;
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
  if (needDx <= slackX + EPS && needDy <= slackY + EPS && curMaxX + Math.min(needDx, slackX) <= maxShiftBoundX + EPS && curMaxY + Math.min(needDy, slackY) <= maxShiftBoundY + EPS) {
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
  if (needDx <= slackX + EPS && needDy <= slackY + EPS) {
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
  if (needDx > slackX + EPS && needDy > slackY + EPS) {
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
          return;
        }
        if (ov.removed && !isSpareToeKickPart(pp.part)) {
          sheets[srcIdx].placed.push(pp);
          return;
        }
        touched = true;
        const tgtIdx = Math.max(0, Math.min(sheets.length - 1, Math.round(ov.sheetIndex)));
        const nextRot = Boolean(ov.rotated);
        const nextW = nextRot !== pp.rotated ? pp.h : pp.w;
        const nextH = nextRot !== pp.rotated ? pp.w : pp.h;
        sheets[tgtIdx].placed.push({
          ...pp,
          x: Math.round(ov.x * 10) / 10,
          y: Math.round(ov.y * 10) / 10,
          w: nextW,
          h: nextH,
          rotated: nextRot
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
      s.usedArea = s.placed.reduce((a, p) => a + p.w * p.h, 0);
      s.util = Math.min(1, s.usedArea / (useW * useH));
      s.spareKickCount = s.placed.reduce((a, p) => a + (isSpareToeKickPart(p.part) ? 1 : 0), 0);
      totalArea += s.usedArea;
      totalParts += s.placed.length;
      totalSpareKicks += s.spareKickCount;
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
function evaluateSheetPlacements(sheet, S2) {
  const SW = sheet.sheetW || S2.sheetW;
  const SH = sheet.sheetH || S2.sheetH;
  const useW = SW - 2 * S2.sheetMargin;
  const useH = SH - 2 * S2.sheetMargin;
  const collidingIndices = /* @__PURE__ */ new Set();
  const outOfBoundsIndices = /* @__PURE__ */ new Set();
  const EPS = 0.05;
  const clrSep = S2.partClearance > 0.25 ? Math.max(0, S2.partClearance - 0.15) : -0.05;
  for (let i = 0; i < sheet.placed.length; i++) {
    const a = sheet.placed[i];
    if (a.x < -EPS || a.y < -EPS || a.x + a.w > useW + EPS || a.y + a.h > useH + EPS) {
      outOfBoundsIndices.add(i);
    }
    for (let j = i + 1; j < sheet.placed.length; j++) {
      const b = sheet.placed[j];
      if (a.x + a.w + clrSep > b.x && b.x + b.w + clrSep > a.x && a.y + a.h + clrSep > b.y && b.y + b.h + clrSep > a.y) {
        collidingIndices.add(i);
        collidingIndices.add(j);
      }
    }
  }
  return { collidingIndices, outOfBoundsIndices };
}

// src/lib/workshopSpeed.ts
function locatePlacedByKey(groups, instanceKey) {
  for (const group of groups) {
    for (const sheet of group.sheets) {
      const idx = sheet.placed.findIndex((p) => p.instanceKey === instanceKey);
      if (idx >= 0) {
        return { group, sheet, placed: sheet.placed[idx], index: idx };
      }
    }
  }
  return null;
}
function overlapArea(ax, ay, aw, ah, bx, by, bw, bh) {
  const ox = Math.min(ax + aw, bx + bw) - Math.max(ax, bx);
  const oy = Math.min(ay + ah, by + bh) - Math.max(ay, by);
  return ox > 0 && oy > 0 ? ox * oy : 0;
}
function findSwapCandidate(sheet, draggedIndex, draggedX, draggedY, draggedW, draggedH) {
  const cx = draggedX + draggedW / 2;
  const cy = draggedY + draggedH / 2;
  const draggedArea = Math.max(1, draggedW * draggedH);
  let centerHit = null;
  let bestOverlap = null;
  for (let i = 0; i < sheet.placed.length; i++) {
    if (i === draggedIndex) continue;
    const p = sheet.placed[i];
    if (!p.instanceKey) continue;
    if (cx >= p.x && cx <= p.x + p.w && cy >= p.y && cy <= p.y + p.h) {
      const pcx = p.x + p.w / 2;
      const pcy = p.y + p.h / 2;
      const dist = Math.hypot(cx - pcx, cy - pcy);
      if (!centerHit || dist < centerHit.dist) {
        centerHit = { index: i, dist };
      }
    }
    const ov = overlapArea(draggedX, draggedY, draggedW, draggedH, p.x, p.y, p.w, p.h);
    if (ov > 0) {
      const minArea = Math.min(draggedArea, Math.max(1, p.w * p.h));
      const ratio = ov / minArea;
      if (ratio >= 0.25 && (!bestOverlap || ratio > bestOverlap.ratio)) {
        bestOverlap = { index: i, ratio };
      }
    }
  }
  return centerHit?.index ?? bestOverlap?.index ?? null;
}
function buildSwapPlacementUpdate(groups, sourceInstanceKey, targetInstanceKey, S2) {
  if (!sourceInstanceKey || !targetInstanceKey || sourceInstanceKey === targetInstanceKey) {
    return { ok: false, reason: "Select two different parts to swap." };
  }
  const src = locatePlacedByKey(groups, sourceInstanceKey);
  const dst = locatePlacedByKey(groups, targetInstanceKey);
  if (!src || !dst) {
    return { ok: false, reason: "One of the parts is no longer available in the current layout." };
  }
  if (src.group.key !== dst.group.key) {
    return { ok: false, reason: "Can only swap parts from the same material and thickness group." };
  }
  const margin = Math.max(0, S2.sheetMargin);
  const dstUseW = (dst.sheet.sheetW || S2.sheetW) - 2 * margin;
  const dstUseH = (dst.sheet.sheetH || S2.sheetH) - 2 * margin;
  const srcUseW = (src.sheet.sheetW || S2.sheetW) - 2 * margin;
  const srcUseH = (src.sheet.sheetH || S2.sheetH) - 2 * margin;
  const clamp2 = (val, max) => Math.max(0, Math.min(Math.max(0, max), Math.round(val * 10) / 10));
  const srcNewX = clamp2(dst.placed.x, dstUseW - src.placed.w);
  const srcNewY = clamp2(dst.placed.y, dstUseH - src.placed.h);
  const dstNewX = clamp2(src.placed.x, srcUseW - dst.placed.w);
  const dstNewY = clamp2(src.placed.y, srcUseH - dst.placed.h);
  const patch = {
    [sourceInstanceKey]: {
      sheetIndex: dst.sheet.index,
      x: srcNewX,
      y: srcNewY,
      rotated: src.placed.rotated
    },
    [targetInstanceKey]: {
      sheetIndex: src.sheet.index,
      x: dstNewX,
      y: dstNewY,
      rotated: dst.placed.rotated
    }
  };
  const affectedSheets = src.sheet.index === dst.sheet.index ? [src.sheet] : [src.sheet, dst.sheet];
  let hasWarning = false;
  for (const sh of affectedSheets) {
    const nextPlaced = [];
    for (const p of sh.placed) {
      if (p.instanceKey === sourceInstanceKey && dst.sheet.index === sh.index) {
        nextPlaced.push({ ...p, x: srcNewX, y: srcNewY });
      } else if (p.instanceKey === targetInstanceKey && src.sheet.index === sh.index) {
        nextPlaced.push({ ...p, x: dstNewX, y: dstNewY });
      } else if (p.instanceKey !== sourceInstanceKey && p.instanceKey !== targetInstanceKey) {
        nextPlaced.push(p);
      }
    }
    if (sh.index === dst.sheet.index && src.sheet.index !== dst.sheet.index) {
      nextPlaced.push({ ...src.placed, x: srcNewX, y: srcNewY });
    }
    if (sh.index === src.sheet.index && src.sheet.index !== dst.sheet.index) {
      nextPlaced.push({ ...dst.placed, x: dstNewX, y: dstNewY });
    }
    const ev = evaluateSheetPlacements({ ...sh, placed: nextPlaced }, S2);
    if (ev.collidingIndices.size > 0 || ev.outOfBoundsIndices.size > 0) {
      hasWarning = true;
    }
  }
  const sameSheet = src.sheet.index === dst.sheet.index;
  return {
    ok: true,
    patch,
    hasWarning,
    warningDetail: hasWarning ? "Check red overlap / margin highlight \u2014 nudge or rotate if needed." : void 0,
    message: sameSheet ? `Swapped ${src.placed.part.name} \u2194 ${dst.placed.part.name} on Sheet #${src.sheet.index + 1}.` : `Swapped ${src.placed.part.name} (Sht #${src.sheet.index + 1}) \u2194 ${dst.placed.part.name} (Sht #${dst.sheet.index + 1}).`
  };
}
var DEFAULT_REMNANT_MIN_W = 250;
var DEFAULT_REMNANT_MIN_H = 250;
function remnantQtyOf(item) {
  const n = Math.round(Number(item.qty ?? 1));
  return Number.isFinite(n) && n >= 1 ? n : 1;
}
function mergeDetectedRemnants(saved, candidates, minW = DEFAULT_REMNANT_MIN_W, minH = DEFAULT_REMNANT_MIN_H, todayIso = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)) {
  const next = [...saved];
  let addedCount = 0;
  let skippedSmall = 0;
  let skippedDup = 0;
  const minLong = Math.max(minW, minH);
  const minShort = Math.min(minW, minH);
  const keyOf = (m, matId, thk, w, h, label) => `${m}|${matId ?? ""}|${Math.round(thk * 10) / 10}|${Math.round(w)}x${Math.round(h)}|${(label ?? "").trim().toLowerCase()}`;
  const seen = new Set(next.map((x) => keyOf(x.material, x.matId ?? null, x.thickness, x.w, x.h, x.label)));
  for (const c of candidates) {
    const wMm = Math.round(c.w);
    const hMm = Math.round(c.h);
    const longSide = Math.max(wMm, hMm);
    const shortSide = Math.min(wMm, hMm);
    if (longSide < minLong || shortSide < minShort) {
      skippedSmall++;
      continue;
    }
    const k = keyOf(c.material, c.matId ?? null, c.thickness, wMm, hMm, c.label);
    if (seen.has(k)) {
      skippedDup++;
      continue;
    }
    seen.add(k);
    next.push({
      id: uid(),
      material: c.material,
      matId: c.matId,
      thickness: Math.round(c.thickness * 10) / 10,
      w: wMm,
      h: hMm,
      qty: 1,
      label: c.label,
      createdAt: todayIso
    });
    addedCount++;
  }
  return { next, addedCount, skippedSmall, skippedDup };
}
function consumeSavedRemnant(saved, id) {
  const target = saved.find((x) => x.id === id) ?? null;
  if (!target) return { next: saved, prevItem: null, removed: false };
  const qty = remnantQtyOf(target);
  if (qty > 1) {
    return {
      next: saved.map(
        (x) => x.id === id ? { ...x, qty: qty - 1, usedAt: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) } : x
      ),
      prevItem: target,
      removed: false
    };
  }
  return {
    next: saved.filter((x) => x.id !== id),
    prevItem: target,
    removed: true
  };
}
function filterSavedRemnants(saved, filter) {
  const q = (filter.query ?? "").trim().toLowerCase();
  return saved.filter((item) => {
    if (filter.material !== "all" && item.material !== filter.material) return false;
    if (filter.thickness !== void 0 && filter.thickness !== "all") {
      if (Math.abs(item.thickness - filter.thickness) > 0.05) return false;
    }
    if (q) {
      const hay = `${item.label ?? ""} ${item.location ?? ""} ${item.note ?? ""} ${item.w}x${item.h} ${item.w}\xD7${item.h} ${item.thickness}mm ${item.material}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
var DEFAULT_EDGE_BAND_ROLL_M = 100;
function normalizeBandMatKey(material) {
  return (material || "").trim().toLowerCase();
}
function resolveBandRollLengthM(settings, material) {
  if (material) {
    const k = normalizeBandMatKey(material);
    const override = settings.edgeBandRollLengths?.[k];
    if (typeof override === "number" && Number.isFinite(override) && override >= 1) {
      return Math.round(override * 10) / 10;
    }
  }
  const def = settings.edgeBandRollLengthM;
  return typeof def === "number" && Number.isFinite(def) && def >= 1 ? Math.round(def * 10) / 10 : DEFAULT_EDGE_BAND_ROLL_M;
}
function computeEdgeBandRollPlan(bandingRows, settings, wastePct) {
  return bandingRows.map((b) => {
    const netMeters = Math.round(b.meters * 10) / 10;
    const orderMeters = bomOrderQty(netMeters, "m", `Edge banding \u2014 ${b.material}`, wastePct);
    const rollLengthM = resolveBandRollLengthM(settings, b.material);
    const rollsNeeded = orderMeters > 0 ? Math.max(1, Math.ceil(orderMeters / rollLengthM - 1e-6)) : 0;
    const totalPurchasedM = Math.round(rollsNeeded * rollLengthM * 10) / 10;
    const leftoverM = Math.max(0, Math.round((totalPurchasedM - orderMeters) * 10) / 10);
    const fillPct = totalPurchasedM > 0 ? Math.min(100, Math.round(orderMeters / totalPurchasedM * 100)) : 0;
    return {
      material: b.material,
      mm: b.mm,
      netMeters,
      orderMeters,
      rollLengthM,
      rollsNeeded,
      totalPurchasedM,
      leftoverM,
      fillPct
    };
  });
}
function escHtml(value) {
  return value.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] ?? ch);
}
function remnantLabelsHtml(items, settings, project) {
  const lang = settings.labelTemplate?.language ?? "en";
  const isRtl = lang === "ar";
  const projName = escHtml(project?.name || "Workshop Stock");
  const cards = items.map((item) => {
    const matName = escHtml(partMatName(settings, { material: item.material, matId: item.matId }));
    const qty = remnantQtyOf(item);
    const areaM2 = (item.w * item.h / 1e6).toFixed(2);
    const loc = item.location?.trim() ? escHtml(item.location.trim()) : "\u2014";
    const lbl = item.label?.trim() ? escHtml(item.label.trim()) : isRtl ? "\u0628\u0648\u0627\u0642\u064A \u0644\u0648\u062D" : "Remnant";
    const title = lang === "both" ? `Remnant / \u0628\u0648\u0627\u0642\u064A \xB7 ${lbl}` : isRtl ? `\u0628\u0648\u0627\u0642\u064A \xB7 ${lbl}` : `Remnant \xB7 ${lbl}`;
    return `<article class="sticker" dir="${isRtl ? "rtl" : "ltr"}">
      <div class="head"><strong>${title}</strong><span>\xD7${qty}</span></div>
      <div class="size">${Math.round(item.w)} \xD7 ${Math.round(item.h)} \xD7 ${item.thickness} mm</div>
      <div class="meta">${matName} \xB7 ${areaM2} m\xB2</div>
      <div class="foot"><span>${isRtl ? "\u0627\u0644\u0645\u0648\u0642\u0639" : "Rack"}: <b>${loc}</b></span><span>${projName}</span></div>
    </article>`;
  }).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Remnant Labels</title><style>
    @page { size: A4; margin: 8mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Segoe UI", Tahoma, Arial, sans-serif; color: #0f172a; background: #fff; }
    .toolbar { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; background: #0f172a; color: #fff; }
    .toolbar button { background: #0284c7; color: #fff; border: 0; border-radius: 5px; padding: 7px 14px; font-weight: 600; cursor: pointer; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8mm; padding: 8mm; }
    .sticker { border: 1.5px solid #0f172a; border-radius: 4px; padding: 4.5mm; break-inside: avoid; display: flex; flex-direction: column; gap: 2mm; }
    .head { display: flex; justify-content: space-between; align-items: baseline; font-size: 9.5pt; border-bottom: 1px solid #cbd5e1; padding-bottom: 1.5mm; }
    .head span { font-family: monospace; font-weight: 700; font-size: 11pt; }
    .size { font-family: monospace; font-size: 15pt; font-weight: 700; letter-spacing: -0.02em; }
    .meta { font-size: 9.5pt; color: #334155; }
    .foot { display: flex; justify-content: space-between; font-size: 8.5pt; color: #475569; border-top: 1px dashed #cbd5e1; padding-top: 1.5mm; }
    @media print { .toolbar { display: none; } .grid { padding: 0; } }
  </style></head><body>
    <div class="toolbar"><span>Remnant Stock Labels (${items.length})</span><button onclick="window.print()">Print Labels</button></div>
    <main class="grid">${cards}</main>
  </body></html>`;
}
function edgeBandLabelsHtml(plan, settings, project, wastePct = 10) {
  const lang = settings.labelTemplate?.language ?? "en";
  const isRtl = lang === "ar";
  const projName = escHtml(project?.name || "Workshop Job");
  const dateStr = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const cards = plan.map((row2) => {
    const title = lang === "both" ? `Edge Banding / \u0634\u0631\u064A\u0637 \u062D\u0627\u0641\u0629` : isRtl ? "\u0634\u0631\u064A\u0637 \u062D\u0627\u0641\u0629" : "Edge Banding";
    return `<article class="sticker" dir="${isRtl ? "rtl" : "ltr"}">
      <div class="head"><strong>${title}</strong><span>${row2.rollsNeeded} ${row2.rollsNeeded === 1 ? "roll" : "rolls"}</span></div>
      <div class="mat">${escHtml(row2.material)}</div>
      <div class="size">${row2.orderMeters.toFixed(1)} m <small>(+${wastePct}%)</small></div>
      <div class="meta">${isRtl ? "\u0635\u0627\u0641\u064A" : "Net"}: ${row2.netMeters.toFixed(1)} m \xB7 ${isRtl ? "\u0637\u0648\u0644 \u0627\u0644\u0631\u0648\u0644" : "Roll"}: ${row2.rollLengthM} m \xB7 ${isRtl ? "\u0627\u0644\u0645\u062A\u0628\u0642\u064A" : "Leftover"}: ${row2.leftoverM.toFixed(1)} m</div>
      <div class="foot"><span>${projName}</span><span>${dateStr}</span></div>
    </article>`;
  }).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Edge-Banding Roll Labels</title><style>
    @page { size: A4; margin: 8mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Segoe UI", Tahoma, Arial, sans-serif; color: #0f172a; background: #fff; }
    .toolbar { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; background: #0f172a; color: #fff; }
    .toolbar button { background: #0284c7; color: #fff; border: 0; border-radius: 5px; padding: 7px 14px; font-weight: 600; cursor: pointer; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8mm; padding: 8mm; }
    .sticker { border: 1.5px solid #0f172a; border-radius: 4px; padding: 4.5mm; break-inside: avoid; display: flex; flex-direction: column; gap: 2mm; }
    .head { display: flex; justify-content: space-between; align-items: baseline; font-size: 9pt; color: #475569; border-bottom: 1px solid #cbd5e1; padding-bottom: 1.5mm; }
    .head span { font-family: monospace; font-weight: 700; font-size: 11pt; color: #0f172a; }
    .mat { font-size: 12.5pt; font-weight: 700; }
    .size { font-family: monospace; font-size: 16pt; font-weight: 700; }
    .size small { font-size: 9.5pt; font-weight: 500; color: #475569; }
    .meta { font-family: monospace; font-size: 8.5pt; color: #334155; }
    .foot { display: flex; justify-content: space-between; font-size: 8.5pt; color: #475569; border-top: 1px dashed #cbd5e1; padding-top: 1.5mm; }
    @media print { .toolbar { display: none; } .grid { padding: 0; } }
  </style></head><body>
    <div class="toolbar"><span>Edge-Banding Roll Labels (${plan.length})</span><button onclick="window.print()">Print Labels</button></div>
    <main class="grid">${cards}</main>
  </body></html>`;
}

// tests/workshopSpeed.regression.test.ts
var S = { ...DEFAULT_SETTINGS, bomWastePct: 10 };
{
  const cabA = makeCabinet("base", 600, 720, 560, "SwapA");
  const cabB = makeCabinet("tall", 800, 2100, 560, "SwapB");
  const groups = nestParts(allParts([cabA, cabB], S), S);
  const plyGroup = groups.find((g) => g.material === "plywood");
  import_strict.default.ok(plyGroup && plyGroup.sheets.length >= 1, "plywood nesting group exists");
  const s0 = plyGroup.sheets[0];
  import_strict.default.ok(s0.placed.length >= 2, "sheet 0 has at least 2 parts to swap");
  const p0 = s0.placed[0];
  const p1 = s0.placed[1];
  import_strict.default.ok(p0.instanceKey && p1.instanceKey, "placed parts have instanceKeys");
  const hit = findSwapCandidate(s0, 0, p1.x + (p1.w - p0.w) / 2, p1.y + (p1.h - p0.h) / 2, p0.w, p0.h);
  import_strict.default.equal(hit, 1, "findSwapCandidate selects part under dragged center");
  const sameSwap = buildSwapPlacementUpdate(groups, p0.instanceKey, p1.instanceKey, S);
  import_strict.default.equal(sameSwap.ok, true, "same-sheet swap succeeds");
  if (sameSwap.ok) {
    import_strict.default.ok(sameSwap.patch[p0.instanceKey], "patch updates source key");
    import_strict.default.ok(sameSwap.patch[p1.instanceKey], "patch updates target key");
    const applied = applyManualPlacementsToGroups(groups, sameSwap.patch, S);
    const appliedPly = applied.find((g) => g.key === plyGroup.key);
    const newP0 = appliedPly.sheets.flatMap((s) => s.placed).find((p) => p.instanceKey === p0.instanceKey);
    const newP1 = appliedPly.sheets.flatMap((s) => s.placed).find((p) => p.instanceKey === p1.instanceKey);
    import_strict.default.ok(newP0 && newP1, "both parts remain present after swap");
  }
  if (plyGroup.sheets.length >= 2 && plyGroup.sheets[1].placed[0]?.instanceKey) {
    const q1 = plyGroup.sheets[1].placed[0];
    const crossSwap = buildSwapPlacementUpdate(groups, p0.instanceKey, q1.instanceKey, S);
    import_strict.default.equal(crossSwap.ok, true, "cross-sheet swap within same material group succeeds");
    if (crossSwap.ok) {
      import_strict.default.equal(crossSwap.patch[p0.instanceKey].sheetIndex, 1, "source moves to target sheet 1");
      import_strict.default.equal(crossSwap.patch[q1.instanceKey].sheetIndex, 0, "target moves to source sheet 0");
    }
  }
  const otherGroup = groups.find((g) => g.key !== plyGroup.key && g.sheets[0]?.placed[0]?.instanceKey);
  if (otherGroup) {
    const otherKey = otherGroup.sheets[0].placed[0].instanceKey;
    const badSwap = buildSwapPlacementUpdate(groups, p0.instanceKey, otherKey, S);
    import_strict.default.equal(badSwap.ok, false, "swap across different material/thickness groups is rejected");
  }
  import_strict.default.equal(buildSwapPlacementUpdate(groups, p0.instanceKey, p0.instanceKey, S).ok, false, "self-swap rejected");
}
{
  const initial = [
    { id: "r1", material: "plywood", matId: S.defaultPlyId, thickness: 16.5, w: 800, h: 600, qty: 2, location: "Rack A2", label: "Sheet #1" }
  ];
  const merged = mergeDetectedRemnants(
    initial,
    [
      { material: "plywood", matId: S.defaultPlyId, thickness: 16.5, w: 800, h: 600, label: "Sheet #1" },
      // dup
      { material: "mdf", matId: null, thickness: 19, w: 1200, h: 420, label: "Sheet #2" },
      // valid
      { material: "back", matId: null, thickness: 5, w: 200, h: 180, label: "Sheet #3" },
      // too small
      { material: "plywood", matId: S.defaultPlyId, thickness: 16.5, w: 300, h: 900, label: "Sheet #4" }
      // valid rotated
    ],
    250,
    250,
    "2026-12-20"
  );
  import_strict.default.equal(merged.addedCount, 2, "adds only non-duplicate remnants meeting min dimensions");
  import_strict.default.equal(merged.skippedDup, 1, "skips duplicate remnant");
  import_strict.default.equal(merged.skippedSmall, 1, "skips undersized remnant");
  import_strict.default.equal(filterSavedRemnants(merged.next, { material: "mdf" }).length, 1, "filters by material");
  import_strict.default.equal(filterSavedRemnants(merged.next, { material: "all", query: "rack a2" }).length, 1, "filters by rack location");
  const dec = consumeSavedRemnant(merged.next, "r1");
  import_strict.default.equal(dec.removed, false, "decrements qty when > 1 instead of removing");
  import_strict.default.equal(remnantQtyOf(dec.next.find((x) => x.id === "r1")), 1, "qty decremented from 2 to 1");
  const rem = consumeSavedRemnant(dec.next, "r1");
  import_strict.default.equal(rem.removed, true, "removes remnant when last piece is consumed");
  import_strict.default.ok(!rem.next.some((x) => x.id === "r1"), "removed remnant absent from stock");
  const enHtml = remnantLabelsHtml(merged.next, { ...S, labelTemplate: { ...S.labelTemplate, language: "en" } }, { name: "Job 1", type: "Kitchen", customerId: null, status: "draft", notes: "" });
  import_strict.default.ok(enHtml.includes("Rack A2") && enHtml.includes("800 \xD7 600"), "English remnant label includes rack & dimensions");
  const arHtml = remnantLabelsHtml(merged.next, { ...S, labelTemplate: { ...S.labelTemplate, language: "ar" } }, { name: "Job 1", type: "Kitchen", customerId: null, status: "draft", notes: "" });
  import_strict.default.ok(arHtml.includes('dir="rtl"') && arHtml.includes("\u0628\u0648\u0627\u0642\u064A"), "Arabic remnant label renders RTL Arabic text");
}
{
  const Sroll = {
    ...S,
    edgeBandRollLengthM: 100,
    edgeBandRollLengths: { "natural white oak": 50 }
  };
  import_strict.default.equal(resolveBandRollLengthM(Sroll, "Natural White Oak"), 50, "per-material roll override resolves case-insensitively");
  import_strict.default.equal(resolveBandRollLengthM(Sroll, "MDF"), 100, "unlisted material falls back to default roll length");
  const plan = computeEdgeBandRollPlan(
    [
      { material: "Natural White Oak", meters: 75, mm: 75e3 },
      // +10% = 82.5m → 2 × 50m rolls = 100m (17.5m left)
      { material: "MDF", meters: 20, mm: 2e4 }
      // +10% = 22.0m → 1 × 100m roll = 100m (78.0m left)
    ],
    Sroll,
    10
  );
  import_strict.default.equal(plan[0].orderMeters, 82.5);
  import_strict.default.equal(plan[0].rollsNeeded, 2);
  import_strict.default.equal(plan[0].leftoverM, 17.5);
  import_strict.default.equal(plan[1].orderMeters, 22);
  import_strict.default.equal(plan[1].rollsNeeded, 1);
  import_strict.default.equal(plan[1].leftoverM, 78);
  const labelHtml = edgeBandLabelsHtml(plan, { ...Sroll, labelTemplate: { ...S.labelTemplate, language: "both" } }, { name: "Villa Kitchen", type: "Kitchen", customerId: null, status: "draft", notes: "" }, 10);
  import_strict.default.ok(labelHtml.includes("2 rolls") && labelHtml.includes("82.5 m") && labelHtml.includes("\u0634\u0631\u064A\u0637 \u062D\u0627\u0641\u0629"), "bilingual edge-banding roll label renders rolls, order meters, and Arabic heading");
}
console.log("PASS workshopSpeed: nesting drag-swap & cross-sheet swap, remnant batch save/filter/Mark Used/labels, and edge-banding roll planner/labels");
