// tests/syntecPost.regression.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

// src/lib/syntecPostProcessor.ts
var SYNTEC_CAPABILITY_MATRIX = [
  {
    id: "file-format-crlf",
    label: "File format, extension & CRLF",
    status: "confirmed",
    source: "K4.TXT & PostP config",
    detail: "Uppercase .TXT extension, CRLF line endings, no % wrapper, no G21 unit line."
  },
  {
    id: "header-wcs-tool-init",
    label: "Program header, G90 G80 G54 & tool offset init",
    status: "confirmed",
    source: "K4.TXT lines 1\u20137",
    detail: "(NAME), (STOCK) (X=..., Y=..., Z=...), G90 G80 G54, T4, (TOOL NUMBER:4) (...), G43 H4, G0 X0.0000 Y3060.0000 M3 S15000."
  },
  {
    id: "precision-and-modal-gcode",
    label: "4-decimal coordinates & modal G1/XY/F suppression",
    status: "confirmed",
    source: "K4.TXT lines 8\u201330",
    detail: "X/Y/Z/I/J formatted to 1.4 decimals; S/F/T as integers; G2/G3 incremental I/J arcs; bottom-referenced Z0 spoilboard datum."
  },
  {
    id: "park-and-program-end",
    label: "Park position & program end (M5 / M30)",
    status: "confirmed",
    source: "K4.TXT lines 31\u201334",
    detail: "Retracts to G0 Z100.0000, parks at G0 X0.0000 Y3060.0000, stops spindle with M5, ends with M30."
  },
  {
    id: "multitool-atc-sequence",
    label: "Multi-tool ATC TOOLCHANGE block",
    status: "configured",
    source: "PostP config only (untested in single-tool K4.TXT)",
    detail: "Configured as G0 Z[ZH] \u2192 M5 \u2192 G49 \u2192 T[T] \u2192 G43 H[T] \u2192 G0 X[XH] Y[YH] \u2192 (TOOL NUMBER) \u2192 M3 S[S]; verify M6 necessity & ATC pocket macros on machine."
  },
  {
    id: "ccw-arcs-g3",
    label: "CCW arc interpolation (G3) & WCS G55\u2013G59",
    status: "configured",
    source: "PostP config only",
    detail: "K4.TXT only exercised G2 CW arcs and G54; G3 CCW arcs follow matching incremental I/J syntax."
  },
  {
    id: "machine-travel-and-magazine",
    label: "Physical X/Y/Z travel, max RPM & ATC pocket count",
    status: "unverified",
    source: "Requires machine verification",
    detail: "Not specified in K4.TXT or PostP file; defaults are configurable in Machine Setup Wizard until measured on your router."
  },
  {
    id: "aux-mcodes-vacuum-dust",
    label: "Auxiliary M-codes (vacuum pump, dust hood, pop-up pins)",
    status: "unverified",
    source: "Requires controller macro sheet",
    detail: "K4.TXT contains only M3, M5, M30; \u6392\u94BB\u504F\u79FB1.txt in Merged.txt shows T21 with M63/M33/M35 (likely drill-bank/piston \u2014 verify on Syntec E60 Diagnostics). No dust M-codes are emitted automatically in Auto-PLC mode."
  }
];
var MERGED_NC_FINDINGS = {
  title: "Merged.txt (22 NC Files) + MDF2075 Reference Analysis",
  fileCount: 22,
  mCodeCounts: { M05: 26, M30: 19, M3: 14, M03: 7, M63: 1, M33: 1, M35: 1, M5: 1 },
  zeroM06Confirmed: true,
  toolChangeExamples: [
    {
      source: "Merged.txt \xB7 001_F_18.txt / 001_Z_18.txt",
      sequence: "T# \u2192 G43H# \u2192 M03S18000 \u2192 (cut) \u2192 G00 Z28 \u2192 M05 \u2192 next T# (no M06, no G49)",
      status: "confirmed"
    },
    {
      source: "MDF2075 SHEET 1 & 2A (T3 \u2192 T12 \u2192 T2)",
      sequence: "G0 Z120 \u2192 M5 \u2192 G49 \u2192 T# \u2192 G43 H# \u2192 G0 X0 Y3050 \u2192 (TOOL NUMBER:#) \u2192 M3 S15000 (no M06)",
      status: "confirmed"
    }
  ],
  drillBankObservation: {
    source: "Merged.txt \xB7 #14 \u6392\u94BB\u504F\u79FB1.txt",
    toolCode: "T21",
    sequence: "G54 \u2192 T21 \u2192 M63 \u2192 G43H21 \u2192 M33 \u2192 (drill) \u2192 M35 \u2192 T1 \u2192 G43H1 \u2192 S24000M3",
    note: "Unverified on your exact wiring: confirm M63/M33/M35 on Syntec E60 Diagnostics / PLC Monitor before switching Dust-Hose Piston from Auto-PLC to Custom M-Codes.",
    status: "unverified"
  }
};
function formatCoord4(n) {
  const clean = Math.abs(n) < 5e-5 ? 0 : n;
  return clean.toFixed(4);
}
function formatStock3(n) {
  const clean = Math.abs(n) < 5e-4 ? 0 : n;
  return clean.toFixed(3);
}
function formatInt(n) {
  return String(Math.round(n));
}
function toSyntecCrlf(program, ensureTrailingNewline = true) {
  const normalized = program.replace(/\r\n/g, "\n").replace(/\n+$/, "");
  const crlf = normalized.replace(/\n/g, "\r\n");
  return ensureTrailingNewline ? `${crlf}\r
` : crlf;
}
function compileSyntecPostProgram(ir2, options = {}) {
  const lineEnding = options.lineEnding ?? "\r\n";
  const trailingNewline = options.trailingNewline ?? true;
  const preserveSpacing = options.preserveModalSlotSpacing ?? true;
  const wcs = ir2.workOffset ?? "G54";
  const xh = `X${formatCoord4(ir2.homeX)}`;
  const yh = `Y${formatCoord4(ir2.homeY)}`;
  const zh = `Z${formatCoord4(ir2.parkZ)}`;
  const lines = [];
  lines.push(`(${ir2.programName.trim() || "PROGRAM"})`);
  lines.push(
    `(STOCK) (X=${formatStock3(ir2.stock.x)}, Y=${formatStock3(ir2.stock.y)}, Z=${formatStock3(ir2.stock.z)})`
  );
  lines.push(`G90 G80 ${wcs}`);
  if (options.exactStop) lines.push("G61");
  let activeTool = null;
  let lastX;
  let lastY;
  let lastZ;
  let lastFeed;
  let modalG = null;
  for (let segIdx = 0; segIdx < ir2.segments.length; segIdx++) {
    const seg = ir2.segments[segIdx];
    const rpm = formatInt(Math.max(1e3, seg.spindleRpm));
    if (activeTool === null) {
      lines.push(`T${formatInt(seg.toolNumber)}`);
      lines.push(`(TOOL NUMBER:${formatInt(seg.toolNumber)}) (${seg.toolDescription})`);
      lines.push(`G43 H${formatInt(seg.toolNumber)}`);
      lines.push(`G0 ${xh} ${yh} M3 S${rpm}`);
      activeTool = seg.toolNumber;
    } else if (seg.toolNumber !== activeTool) {
      lines.push(`G0 ${zh}`);
      lines.push("M5");
      lines.push("G49");
      lines.push(`T${formatInt(seg.toolNumber)}`);
      lines.push(`G43 H${formatInt(seg.toolNumber)}`);
      lines.push(`G0 ${xh} ${yh}`);
      lines.push(`(TOOL NUMBER:${formatInt(seg.toolNumber)}) (${seg.toolDescription})`);
      lines.push(`M3 S${rpm}`);
      activeTool = seg.toolNumber;
      modalG = null;
      lastFeed = void 0;
    }
    if (seg.pieceNumberComment) lines.push(seg.pieceNumberComment);
    if (seg.cutDirectionComment) lines.push(seg.cutDirectionComment);
    for (let mIdx = 0; mIdx < seg.motions.length; mIdx++) {
      const m = seg.motions[mIdx];
      if (m.kind === "rapid") {
        const emitX = m.x !== void 0 && (m.forceFirst || lastX === void 0 || Math.abs(m.x - lastX) > 1e-6);
        const emitY = m.y !== void 0 && (m.forceFirst || lastY === void 0 || Math.abs(m.y - lastY) > 1e-6);
        const emitZ = m.z !== void 0 && (m.forceFirst || lastZ === void 0 || Math.abs(m.z - lastZ) > 1e-6);
        if (m.x !== void 0) lastX = m.x;
        if (m.y !== void 0) lastY = m.y;
        if (m.z !== void 0) lastZ = m.z;
        const xStr = emitX && m.x !== void 0 ? `X${formatCoord4(m.x)}` : "";
        const yStr = emitY && m.y !== void 0 ? `Y${formatCoord4(m.y)}` : "";
        const zStr = emitZ && m.z !== void 0 ? `Z${formatCoord4(m.z)}` : "";
        if (preserveSpacing) {
          const raw = `G0 ${xStr} ${yStr} ${zStr}`;
          lines.push(m.trimEmptyTrailing ? raw.trimEnd() : raw);
        } else {
          lines.push(["G0", xStr, yStr, zStr].filter(Boolean).join(" "));
        }
        modalG = "G0";
        continue;
      }
      if (m.kind === "line") {
        const firstG1 = Boolean(m.forceFirst) || modalG !== "G1";
        const xChanged = m.x !== void 0 && (lastX === void 0 || Math.abs(m.x - lastX) > 1e-6);
        const yChanged = m.y !== void 0 && (lastY === void 0 || Math.abs(m.y - lastY) > 1e-6);
        const zChanged = m.z !== void 0 && (lastZ === void 0 || Math.abs(m.z - lastZ) > 1e-6);
        const fChanged = m.f !== void 0 && (lastFeed === void 0 || Math.abs(m.f - lastFeed) > 0.5);
        const emitX = m.x !== void 0 && (xChanged || firstG1 && m.x !== void 0 && xChanged);
        const emitY = m.y !== void 0 && (yChanged || Boolean(m.repeatYWhenChangedX) && xChanged);
        const emitZ = m.z !== void 0 && zChanged;
        const emitF = m.f !== void 0 && (fChanged || firstG1 && emitZ);
        if (m.x !== void 0) lastX = m.x;
        if (m.y !== void 0) lastY = m.y;
        if (m.z !== void 0) lastZ = m.z;
        if (m.f !== void 0) lastFeed = m.f;
        const xStr = emitX && m.x !== void 0 ? `X${formatCoord4(m.x)}` : "";
        const yStr = emitY && m.y !== void 0 ? `Y${formatCoord4(m.y)}` : "";
        const zStr = emitZ && m.z !== void 0 ? `Z${formatCoord4(m.z)}` : "";
        const fStr = emitF && m.f !== void 0 ? `F${formatInt(m.f)}` : "";
        if (preserveSpacing) {
          if (firstG1) {
            const tail = fStr ? `${zStr} ${fStr}` : `${zStr} `;
            lines.push(`G1 ${xStr} ${yStr} ${tail}`);
          } else {
            const tail = fStr ? `${zStr} ${fStr}` : zStr;
            lines.push(`${xStr} ${yStr} ${tail}`);
          }
        } else {
          lines.push([firstG1 ? "G1" : "", xStr, yStr, zStr, fStr].filter(Boolean).join(" "));
        }
        modalG = "G1";
        continue;
      }
      if (m.kind === "cw_arc" || m.kind === "ccw_arc") {
        const gCode = m.kind === "cw_arc" ? "G2" : "G3";
        const fChanged = m.f !== void 0 && (lastFeed === void 0 || Math.abs(m.f - lastFeed) > 0.5);
        lastX = m.x;
        lastY = m.y;
        if (m.f !== void 0 && (fChanged || modalG !== gCode)) {
          lastFeed = m.f;
        }
        const fPart = m.f !== void 0 && (fChanged || modalG !== gCode) ? ` F${formatInt(m.f)}` : "";
        lines.push(
          `${gCode} X${formatCoord4(m.x)} Y${formatCoord4(m.y)} I${formatCoord4(m.i)} J${formatCoord4(m.j)}${fPart}`
        );
        modalG = gCode;
      }
    }
  }
  lines.push(`G0 ${zh}`);
  lines.push(`G0 ${xh} ${yh}`);
  lines.push("M5");
  lines.push("M30");
  const body = lines.join(lineEnding);
  return trailingNewline ? `${body}${lineEnding}` : body;
}
var K4_GOLDEN_FILENAME = "K4";
function buildK4GoldenIntermediateProgram() {
  const pass = (zDepth) => [
    { kind: "line", z: zDepth, f: 2400, forceFirst: true },
    { kind: "cw_arc", x: 125.5101, y: 185.6478, i: 0, j: 169.5, f: 3600 },
    { kind: "cw_arc", x: 291.2959, y: 356.9595, i: 169.4899, j: 1.8522, f: 3600 },
    { kind: "line", x: 297, y: 357, forceFirst: true },
    { kind: "line", x: 297, y: 372 },
    { kind: "line", x: 43, y: 372, repeatYWhenChangedX: true },
    { kind: "line", x: 43, y: 3 },
    { kind: "line", x: 297, y: 3, repeatYWhenChangedX: true },
    { kind: "line", x: 297, y: 18 },
    { kind: "line", x: 295, y: 18 }
  ];
  return {
    programName: K4_GOLDEN_FILENAME,
    stock: { x: 1220, y: 2750.608, z: 19 },
    workOffset: "G54",
    homeX: 0,
    homeY: 3060,
    parkZ: 100,
    segments: [
      {
        toolNumber: 4,
        toolDescription: "4.000 mm dia. slot drill",
        spindleRpm: 15e3,
        motions: [
          { kind: "rapid", x: 295, y: 18, z: 100, forceFirst: true },
          ...pass(9.5),
          ...pass(0),
          { kind: "rapid", x: 295, y: 18, z: 100 },
          { kind: "rapid", x: 0, y: 3060, z: 100 }
        ]
      }
    ]
  };
}
var K4_GOLDEN_REFERENCE = compileSyntecPostProgram(buildK4GoldenIntermediateProgram(), {
  lineEnding: "\r\n",
  trailingNewline: true,
  preserveModalSlotSpacing: true
});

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
function safeMarginForCutBit(bitDiameter) {
  if (!Number.isFinite(bitDiameter) || bitDiameter <= 0) return 4.01;
  return Number((bitDiameter + 0.01).toFixed(2));
}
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
var OP_STAGE_RANK = {
  "drill-through": { rank: 0, stage: "boring" },
  "drill-blind": { rank: 0, stage: "boring" },
  "drill-shelf": { rank: 0, stage: "boring" },
  "drill-hinge": { rank: 0, stage: "boring" },
  "drill-edge": { rank: 0, stage: "boring" },
  engrave: { rank: 1, stage: "grooving" },
  groove: { rank: 1, stage: "grooving" },
  rabbet: { rank: 1, stage: "grooving" },
  pocket: { rank: 2, stage: "internal" },
  cutout: { rank: 2, stage: "internal" },
  profile: { rank: 3, stage: "profile" }
};
function recommendAtcToolForOperation(opType, targetDiameterMm, profile) {
  const enabled = profile.tools.filter((t) => t.enabled);
  if (opType === "drill-hinge") {
    return findEnabled35mmHingeBoringTool(profile) ?? enabled.find((t) => t.kind === "router" && t.diameter <= 10);
  }
  if (opType === "drill-shelf" || opType === "drill-blind" || opType === "drill-through" || opType === "drill-edge") {
    return enabled.find((t) => t.kind === "drill" && Math.abs(t.diameter - targetDiameterMm) <= 0.25) ?? enabled.find((t) => t.kind === "router" && t.diameter > 0 && t.diameter <= targetDiameterMm);
  }
  if (opType === "groove" || opType === "rabbet") {
    return enabled.find((t) => t.toolShape === "grooving-cutter" && t.diameter <= targetDiameterMm + 0.1) ?? enabled.find((t) => t.kind === "router" && t.diameter > 0 && t.diameter <= targetDiameterMm + 0.1);
  }
  if (opType === "engrave") {
    return enabled.find((t) => t.toolShape === "v-bit") ?? enabled.find((t) => t.kind === "router" && t.diameter <= 6);
  }
  if (opType === "profile" || opType === "cutout" || opType === "pocket") {
    return enabled.find((t) => t.toolNumber === profile.activeCutToolNumber && t.kind === "router") ?? enabled.find((t) => t.toolShape === "compression" || t.toolShape === "slot-drill" || t.kind === "router");
  }
  return enabled[0];
}
function optimizeAtcOperationSequence(operations, profile) {
  const active = operations.filter((o) => o.enabled);
  if (!active.length) {
    return {
      orderedOperations: [],
      steps: [],
      toolChangeCount: 0,
      unoptimizedToolChangeCount: 0,
      savedToolChanges: 0,
      uniqueToolNumbers: []
    };
  }
  let unoptimizedToolChangeCount = 0;
  for (let i = 1; i < active.length; i++) {
    if (active[i].toolNumber !== active[i - 1].toolNumber) {
      unoptimizedToolChangeCount += 1;
    }
  }
  const stageBuckets = /* @__PURE__ */ new Map();
  for (const op of active) {
    const rank = OP_STAGE_RANK[op.type]?.rank ?? 2;
    const arr = stageBuckets.get(rank) ?? [];
    arr.push(op);
    stageBuckets.set(rank, arr);
  }
  const orderedOperations = [];
  let lastToolNumber = null;
  for (const rank of [0, 1, 2, 3]) {
    const bucket = stageBuckets.get(rank);
    if (!bucket?.length) continue;
    const byTool = /* @__PURE__ */ new Map();
    for (const op of bucket) {
      const list = byTool.get(op.toolNumber) ?? [];
      list.push(op);
      byTool.set(op.toolNumber, list);
    }
    const toolOrder = [...byTool.keys()];
    if (lastToolNumber != null && toolOrder.includes(lastToolNumber)) {
      toolOrder.sort((a, b) => a === lastToolNumber ? -1 : b === lastToolNumber ? 1 : 0);
    }
    for (const tn of toolOrder) {
      const opsForTool = byTool.get(tn);
      orderedOperations.push(...opsForTool);
      lastToolNumber = tn;
    }
  }
  const steps = [];
  for (const op of orderedOperations) {
    const prev = steps.at(-1);
    if (prev && prev.toolNumber === op.toolNumber) {
      prev.operations.push(op);
      if (!prev.operationTypes.includes(op.type)) prev.operationTypes.push(op.type);
      continue;
    }
    const toolSlot = profile?.tools.find((t) => t.toolNumber === op.toolNumber);
    const stepIndex = steps.length;
    steps.push({
      sequenceIndex: stepIndex + 1,
      toolNumber: op.toolNumber,
      toolName: toolSlot?.name || `T${op.toolNumber}`,
      holderInfo: toolSlot?.holderInfo ?? "Standard ATC Holder",
      spindleRpm: op.spindleRpm || toolSlot?.spindleSpeed || profile?.spindleSpeed || 15e3,
      operations: [op],
      operationTypes: [op.type],
      stage: OP_STAGE_RANK[op.type]?.stage ?? "internal",
      requiresToolChangeCommand: stepIndex > 0,
      verificationStatus: stepIndex === 0 && op.toolNumber === 4 ? "confirmed-single-tool" : "configured-unverified"
    });
  }
  const toolChangeCount = Math.max(0, steps.length - 1);
  return {
    orderedOperations,
    steps,
    toolChangeCount,
    unoptimizedToolChangeCount,
    savedToolChanges: Math.max(0, unoptimizedToolChangeCount - toolChangeCount),
    uniqueToolNumbers: [...new Set(steps.map((s) => s.toolNumber))]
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
function applyJobToolingToProfile(profile, resolved) {
  if (!profile || !resolved.cutTool) return profile;
  if (profile.activeCutToolNumber === resolved.cutTool.toolNumber) return profile;
  const ct = resolved.cutTool;
  return {
    ...profile,
    activeCutToolNumber: ct.toolNumber,
    toolDiameter: ct.diameter,
    maxStepDown: ct.maxStepDown,
    spindleSpeed: ct.spindleSpeed || profile.spindleSpeed,
    feedRate: Math.max(MIN_CNC_FEED_RATE, ct.feedRate || profile.feedRate || 0),
    plungeRate: Math.max(MIN_CNC_PLUNGE_RATE, ct.plungeRate || profile.plungeRate || 0)
  };
}
function stageLabelFromPath(p) {
  const key = p.stage ?? p.kind;
  if (key === "hole") return "Holes";
  if (key === "groove") return "Grooves";
  if (key === "linear") return "Linear";
  if (key === "cutout" || key === "profile") return "Cut Parts";
  return "Ops";
}
function buildAtcPhaseSummary(paths, profile) {
  const phases = [];
  for (const p of paths) {
    const tn = p.toolNumber ?? profile?.activeCutToolNumber ?? 1;
    const stageLabel = stageLabelFromPath(p);
    const prev = phases.at(-1);
    if (prev && prev.toolNumber === tn) {
      prev.count += 1;
      if (!prev.kinds.includes(p.kind)) prev.kinds.push(p.kind);
      if (!prev.stages.includes(stageLabel)) prev.stages.push(stageLabel);
      continue;
    }
    const slot = profile?.tools.find((t) => t.toolNumber === tn);
    phases.push({
      toolNumber: tn,
      toolName: slot?.name || `T${tn}`,
      diameterMm: slot?.diameter || p.toolDiameter,
      kinds: [p.kind],
      stages: [stageLabel],
      count: 1
    });
  }
  return {
    phases,
    toolChanges: Math.max(0, phases.length - 1)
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

// src/lib/polygonNest.ts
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

// src/lib/nesting.ts
var DRAWER_SLIDE_GROOVE_OVERHANG_MM = 3;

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
    paths.push(...pathsForGroove(part, index, grooveRadius, stepoverPercent(grooveTool)).map((path2) => ({
      ...path2,
      stage: isDrawerGroove ? "groove" : "linear",
      toolNumber: grooveTool.toolNumber,
      toolDiameter: grooveTool.diameter,
      ...grooveDepth != null ? { depth: grooveDepth } : {}
    })));
  });
  return paths;
}
function pathBounds(path2, expansion) {
  if (path2.center && path2.radius != null) {
    const radius = path2.radius + expansion;
    return { left: path2.center[0] - radius, right: path2.center[0] + radius, bottom: path2.center[1] - radius, top: path2.center[1] + radius };
  }
  const points = path2.points ?? [];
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
function segmentsIntersect(a, b, c, d) {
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
  if (a[0] >= rect.left && a[0] <= rect.right && a[1] >= rect.bottom && a[1] <= rect.top || b[0] >= rect.left && b[0] <= rect.right && b[1] >= rect.bottom && b[1] <= rect.top || corners.some((corner, index) => segmentsIntersect(a, b, corner, corners[(index + 1) % corners.length]))) return 0;
  return Math.min(
    pointRectDistance(a[0], a[1], rect),
    pointRectDistance(b[0], b[1], rect),
    ...corners.map((corner) => pointSegmentDistance(corner, a, b))
  );
}
function pathHitsClamp(path2, clamp, toolRadius) {
  const rect = { left: clamp.x, right: clamp.x + clamp.width, bottom: clamp.y, top: clamp.y + clamp.height };
  if (path2.center && path2.radius != null) {
    const minDistance = pointRectDistance(path2.center[0], path2.center[1], rect);
    const maxDistance = Math.max(
      ...[
        [rect.left, rect.bottom],
        [rect.right, rect.bottom],
        [rect.right, rect.top],
        [rect.left, rect.top]
      ].map(([x, y]) => Math.hypot(path2.center[0] - x, path2.center[1] - y))
    );
    return minDistance <= path2.radius + toolRadius && maxDistance >= Math.max(0, path2.radius - toolRadius);
  }
  const points = path2.points ?? [];
  const segments = points.slice(1).map((point, index) => [points[index], point]);
  if (path2.closed && points.length > 2) segments.push([points[points.length - 1], points[0]]);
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
  const drillToolIsUsed = profile.activeDrillToolNumber !== 0 && paths.some((path2) => path2.toolNumber === profile.activeDrillToolNumber);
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
  const toolNumbersUsed = new Set(paths.map((path2) => path2.toolNumber));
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
  for (const path2 of paths) {
    if (path2.depth != null && (!Number.isFinite(path2.depth) || path2.depth <= 0 || path2.depth > part.thickness)) {
      issues.push({ level: "error", message: `${path2.kind} toolpath depth must be greater than zero and no deeper than the part thickness (${part.thickness}mm).` });
    }
  }
  if (setup.stockThickness + 0.01 < part.thickness) {
    issues.push({ level: "error", message: `Stock thickness (${setup.stockThickness}mm) is less than the part cutting depth (${part.thickness}mm).` });
  }
  if (!paths.some((path2) => path2.kind === "profile")) {
    issues.push({ level: "error", message: "The part outline cannot be offset into a valid cutter path." });
  }
  part.holes.forEach((hole, holeIndex) => {
    const holePaths2 = paths.filter((path2) => path2.id === `hole-${holeIndex}` || path2.id.startsWith(`hole-${holeIndex}-`));
    const pathTool = holePaths2.length ? profile.tools?.find((tool) => tool.toolNumber === holePaths2[0].toolNumber) : void 0;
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
    if (holePaths2.some((path2) => path2.depth != null && path2.depth > part.thickness)) {
      issues.push({ level: "error", message: `The ${hole.kind} hole depth exceeds the part thickness.` });
    }
  });
  (part.cutouts ?? []).forEach((cutout) => {
    const tooSmall = cutout.shape === "circle" ? (cutout.diameter ?? 0) <= cutTool.diameter : Math.min(cutout.width ?? 0, cutout.height ?? 0) <= cutTool.diameter;
    if (tooSmall) issues.push({ level: "error", message: `Cutout "${cutout.label || cutout.id}" is too small for T${cutTool.toolNumber} (\xD8${cutTool.diameter}mm).` });
  });
  part.grooves.forEach((groove, index) => {
    const groovePath = paths.find((path2) => path2.id.startsWith(`groove-${index}-`));
    const grooveTool = groovePath ? profile.tools?.find((tool2) => tool2.toolNumber === groovePath.toolNumber) : void 0;
    const tool = grooveTool ?? cutTool;
    if (groove.width + 0.01 < tool.diameter) issues.push({ level: "error", message: `${groove.kind === "slot" ? "Slot" : "Groove"} width ${groove.width}mm is smaller than T${tool.toolNumber} (\xD8${tool.diameter}mm).` });
  });
  const stockLeft = (part.w - setup.stockWidth) / 2;
  const stockBottom = (part.h - setup.stockHeight) / 2;
  for (const path2 of paths) {
    const swept = pathBounds(path2, path2.toolDiameter / 2);
    if (swept) {
      const over = [];
      if (swept.left < stockLeft - 0.01) over.push(`Left by ${(stockLeft - swept.left).toFixed(1)}mm`);
      if (swept.right > stockLeft + setup.stockWidth + 0.01) over.push(`Right by ${(swept.right - (stockLeft + setup.stockWidth)).toFixed(1)}mm`);
      if (swept.bottom < stockBottom - 0.01) over.push(`Bottom by ${(stockBottom - swept.bottom).toFixed(1)}mm`);
      if (swept.top > stockBottom + setup.stockHeight + 0.01) over.push(`Top by ${(swept.top - (stockBottom + setup.stockHeight)).toFixed(1)}mm`);
      if (over.length) {
        issues.push({
          level: "error",
          message: `The ${path2.kind} cutter path (T${path2.toolNumber} \xD8${path2.toolDiameter}mm) overhangs the configured stock: ${over.join(", ")}. Increase sheet margin (\u2265${Number((path2.toolDiameter + 0.01).toFixed(2))}mm) and re-nest, or switch to a smaller bit.`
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
      if (pathHitsClamp(path2, clamp, path2.toolDiameter / 2)) {
        issues.push({ level: "error", message: `T${path2.toolNumber} ${path2.kind} cutter sweep may hit clamp "${clamp.id}".` });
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
function contourPoints(path2) {
  if (path2.center && path2.radius != null) {
    if (path2.radius <= 0) return [path2.center];
    const segments = Math.max(48, Math.ceil(Math.PI * 2 * path2.radius / 2));
    return Array.from({ length: segments + 1 }, (_, index) => {
      const angle = index / segments * Math.PI * 2;
      return [path2.center[0] + Math.cos(angle) * path2.radius, path2.center[1] + Math.sin(angle) * path2.radius];
    });
  }
  const points = path2.points ?? [];
  if (path2.closed && points.length > 2) return [...points, points[0]];
  return points;
}
function pathDepth(part, path2, options) {
  if (Number.isFinite(path2.depth)) return path2.depth;
  if (path2.kind === "hole") {
    const index = Number(path2.id.slice("hole-".length).split("-")[0]);
    return part.holes[index]?.depth ?? 0;
  }
  if (path2.kind === "groove") return options.grooveDepth;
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
function conventionalCutPoints(path2, points, origin) {
  if (!path2.closed || path2.kind === "groove" || points.length < 3) return points;
  const [firstX, firstY] = points[0];
  const [lastX, lastY] = points[points.length - 1];
  const contour = points.length > 3 && Math.hypot(firstX - lastX, firstY - lastY) < 1e-8 ? points.slice(0, -1) : points;
  const area = contour.reduce((sum, [x, y], index) => {
    const [nextX, nextY] = contour[(index + 1) % contour.length];
    return sum + x * nextY - nextX * y;
  }, 0) / 2;
  if (Math.abs(area) < 1e-8) return points;
  const machineDirection = path2.kind === "profile" ? 1 : -1;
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
function generateCncProgram(part, profile, setup, options) {
  const paths = generateToolpaths(part, profile);
  const issues = validateToolpathSetup(part, profile, setup, paths).filter((issue) => issue.level === "error").map((issue) => issue.message);
  const cutTool = profile.tools?.find((tool) => tool.toolNumber === profile.activeCutToolNumber);
  const drillTool = profile.activeDrillToolNumber === 0 ? void 0 : profile.tools?.find((tool) => tool.toolNumber === profile.activeDrillToolNumber);
  const isSupportedController = profile.controller === "grbl" || profile.controller === "mach3" || profile.controller === "linuxcnc" || profile.controller === "iso-tap" || profile.controller === "syntec-atc" || profile.controller === "artcam-atc";
  if (!isSupportedController) {
    issues.push("Choose a supported CNC post-processor in Settings \u2192 Workshop.");
  }
  if (!cutTool?.enabled || cutTool.kind !== "router") issues.push("The active cutting tool must be enabled and configured as a router/end mill.");
  if (profile.activeDrillToolNumber !== 0 && (!drillTool?.enabled || drillTool.kind !== "drill")) {
    issues.push("The active drilling tool must be enabled and configured as a drill, or disable the drill assignment to route holes with the cutter.");
  }
  for (const [label, tool] of [["cutter", cutTool], ...drillTool ? [["drill", drillTool]] : []]) {
    if (tool && [tool.diameter, tool.maxStepDown, tool.feedRate, tool.plungeRate].some((value) => !Number.isFinite(value) || value <= 0)) {
      issues.push(`The active ${label} must have positive finite diameter, step-down, cutting feed, and plunge feed values.`);
    }
  }
  part.holes.forEach((hole, index) => {
    const holePath = paths.find((path2) => path2.id === `hole-${index}` || path2.id.startsWith(`hole-${index}-`));
    const holeDepth = holePath?.depth ?? hole.depth;
    if (!Number.isFinite(holeDepth) || holeDepth <= 0 || holeDepth > part.thickness) {
      issues.push(`Hole ${index + 1} depth must be greater than zero and no deeper than the part.`);
    }
    const holeTool = holePath ? profile.tools.find((tool) => tool.toolNumber === holePath.toolNumber) : void 0;
    if (holeTool?.kind === "drill" && Math.abs(hole.dia - holeTool.diameter) > 0.1) {
      issues.push(`Hole ${index + 1} is \xD8${number(hole.dia)}mm but T${holeTool.toolNumber} is \xD8${number(holeTool.diameter)}mm; direct drilling will not create the specified diameter.`);
    }
    if (holeTool?.kind === "router" && holeTool.diameter > hole.dia + 0.05) {
      issues.push(`Hole ${index + 1} is too small to area-clear with T${holeTool.toolNumber} (\xD8${number(holeTool.diameter)}mm).`);
    }
  });
  if (part.grooves.length > 0 && profile.operationToolingId !== ATC_OPERATION_TOOLING_RULES_ID && (!Number.isFinite(options.grooveDepth) || options.grooveDepth <= 0 || options.grooveDepth > part.thickness)) {
    issues.push("Groove depth must be greater than zero and no deeper than the part thickness.");
  }
  const holdDownMode = options.holdDownMode ?? "none";
  const usesTabs = holdDownMode === "tabs" || holdDownMode === "both";
  const usesOnionSkin = holdDownMode === "onion-skin" || holdDownMode === "both";
  if (usesTabs) {
    if (!Number.isInteger(options.tabCount) || options.tabCount < 2) issues.push("Use at least two holding tabs on each closed contour.");
    if (!Number.isFinite(options.tabWidth) || options.tabWidth <= 0) issues.push("Tab width must be greater than zero.");
    if (!Number.isFinite(options.tabThickness) || options.tabThickness <= 0 || options.tabThickness >= part.thickness) {
      issues.push("Tab thickness must be greater than zero and less than the part thickness.");
    }
  }
  if (usesOnionSkin) {
    const skin = options.onionSkinMm ?? 0;
    if (!Number.isFinite(skin) || skin <= 0 || skin >= part.thickness) {
      issues.push("Onion-skin thickness must be greater than zero and less than the part thickness.");
    }
  }
  const isBottomRef = isWorkshopLockedBottomZProfile(profile) || options.materialZZero !== "top";
  if (profile.controller === "artcam-atc") {
    if (!Number.isInteger(options.toolNumber)) issues.push("Select one tool for the ArtCAM-reference single-tool file.");
    else if (!profile.tools.some((tool) => tool.toolNumber === options.toolNumber && tool.enabled)) {
      issues.push(`T${options.toolNumber} must be an enabled tool in the active machine profile.`);
    }
    if (!paths.some((path2) => path2.toolNumber === options.toolNumber)) issues.push(`No part operations use T${options.toolNumber ?? "(selected tool)"}.`);
    if (isBottomRef && setup.safeZ <= setup.stockThickness) issues.push("ArtCAM-reference safe Z must be above the sheet top surface (stock thickness).");
  }
  if (profile.controller === "syntec-atc" && isBottomRef && setup.safeZ <= setup.stockThickness) {
    issues.push("Syntec safe Z must be above the sheet top surface (stock thickness) because this post uses bottom-referenced Z.");
  }
  if (profile.controller === "syntec-atc") {
    issues.push(...validateSyntecMachineCoordinates(options, setup.stockThickness, isBottomRef, profile));
  }
  if (usesTabs) {
    for (const path2 of paths.filter((candidate) => candidate.closed && candidate.kind !== "hole")) {
      const length = pathLength(contourPoints(path2));
      if (options.tabCount > 0 && options.tabWidth * options.tabCount >= length) {
        issues.push(`${path2.id}: tab width/count exceed the contour length.`);
      }
      if (options.tabWidth <= path2.toolDiameter) {
        issues.push(`${path2.id}: holding tab width must exceed the ${number(path2.toolDiameter)}mm cutter diameter.`);
      }
    }
  }
  for (const issue of validateToolpathSetup(part, profile, setup, paths)) {
    if (issue.level === "warning" && issue.message.startsWith("Clamp ") && issue.message.includes("extends outside")) {
      issues.push(issue.message);
    }
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)], moves: [] };
  const outputPaths = profile.controller === "artcam-atc" ? paths.filter((path2) => path2.toolNumber === options.toolNumber) : paths;
  return renderProgram(part, profile, setup, options, outputPaths, (part.w - setup.stockWidth) / 2, (part.h - setup.stockHeight) / 2);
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
function cncSheetPartOrder(sheet2, _clampHoles = [], margin = 0) {
  if (!sheet2.placed.length) return [];
  const parts = sheet2.placed.map((placed, index) => ({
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
function cncSheetDefaultStartNodes(sheet2, profile, margin, partOrder) {
  void partOrder;
  const shortSideIsXLeft = sheet2.sheetH < sheet2.sheetW;
  return Object.fromEntries(sheet2.placed.flatMap((placed, index) => {
    const profilePath = generateToolpaths(placed.part, profile).find((path2) => path2.kind === "profile" && path2.closed && path2.points?.length);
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
function generateCncSheetToolpaths(sheet2, profile, margin, grooveDepth, partOrder, startNodesByPart = {}, screwHoles = [], toolOverrides) {
  const indexes = Array.from({ length: sheet2.placed.length }, (_, index) => index);
  const requestedOrder = partOrder ?? cncSheetPartOrder(sheet2);
  const orderIndexes = [...new Set(requestedOrder.filter((index) => Number.isInteger(index) && index >= 0 && index < indexes.length))];
  const orderedIndexes = [...orderIndexes, ...indexes.filter((index) => !orderIndexes.includes(index))];
  const defaultStartNodes = cncSheetDefaultStartNodes(sheet2, profile, margin, orderedIndexes);
  const partRanks = new Map(orderedIndexes.map((index, rank) => [index, rank]));
  const rawPartPaths = orderedIndexes.flatMap((index) => {
    const placed = sheet2.placed[index];
    const cncPart = drawerSlideGrooveForCnc(placed.part, profile, toolOverrides);
    return generateToolpaths(cncPart, profile, void 0, toolOverrides).map((path2, operationIndex) => ({ path: path2, operationIndex })).map(({ path: path2, operationIndex }) => {
      const requestedNode = startNodesByPart[index] ?? defaultStartNodes[index] ?? 0;
      const profilePoints = path2.kind === "profile" && path2.closed && path2.points?.length ? cncProfileStartNodePoints(path2.points) : path2.points;
      const pointCount = profilePoints?.length ?? 0;
      const nodeIndex = pointCount && Number.isFinite(requestedNode) ? (Math.trunc(requestedNode) % pointCount + pointCount) % pointCount : 0;
      const points = path2.kind === "profile" && path2.closed && profilePoints?.length ? profilePoints.map((_, pointIndex) => profilePoints[(pointIndex + nodeIndex) % profilePoints.length]) : path2.points;
      return {
        path: {
          ...path2,
          id: `part-${index + 1}-${path2.id}`,
          ...path2.center ? { center: placedPoint(placed, margin, path2.center) } : {},
          ...points ? { points: points.map((point) => placedPoint(placed, margin, point)) } : {},
          depth: path2.depth ?? (path2.kind === "groove" ? grooveDepth : placed.part.thickness)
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
  const stagePriority = (path2) => {
    if (path2.stage === "hole" || path2.kind === "hole") return 0;
    if (path2.stage === "groove") return 1;
    if (path2.stage === "linear") return 2;
    if (path2.stage === "cutout" || path2.kind === "cutout") return 3;
    if (path2.stage === "profile" || path2.kind === "profile") return 4;
    return 1;
  };
  const partPaths = rawPartPaths.sort(
    (a, b) => toolPhaseRank(a.path.toolNumber) - toolPhaseRank(b.path.toolNumber) || a.path.toolNumber - b.path.toolNumber || stagePriority(a.path) - stagePriority(b.path) || (partRanks.get(a.partIndex) ?? 0) - (partRanks.get(b.partIndex) ?? 0) || a.operationIndex - b.operationIndex
  ).map(({ path: path2 }) => path2);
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
function generateCncSheetProgram(sheet2, profile, setup, options, unplacedCount = 0) {
  const issues = [];
  if (!sheet2.placed.length) issues.push("The selected sheet has no placed parts.");
  if (unplacedCount > 0) issues.push(`${unplacedCount} part(s) remain unplaced in this material group; resolve nesting before generating a sheet program.`);
  if (Math.abs(setup.stockWidth - sheet2.sheetW) > 0.01 || Math.abs(setup.stockHeight - sheet2.sheetH) > 0.01) {
    issues.push("Simulation stock dimensions must match the selected nested sheet.");
  }
  if ((profile.controller === "artcam-atc" || profile.controller === "syntec-atc") && Math.abs(setup.stockThickness - sheet2.thickness) > 0.01) {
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
    if (!Number.isFinite(options.tabThickness) || options.tabThickness <= 0 || options.tabThickness >= sheet2.thickness) {
      issues.push("Tab thickness must be greater than zero and less than the sheet thickness.");
    }
  }
  if (usesOnionSkin) {
    const skin = options.onionSkinMm ?? 0;
    if (!Number.isFinite(skin) || skin <= 0 || skin >= sheet2.thickness) {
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
  if (!sheet2.placed.length) return { program: "", issues: [...new Set(issues)], moves: [] };
  const isBottomRef = isWorkshopLockedBottomZProfile(profile) || options.materialZZero !== "top";
  if (profile.controller === "artcam-atc") {
    if (!Number.isInteger(options.toolNumber)) issues.push("Select one tool for the ArtCAM-reference single-tool file.");
    else if (!profile.tools.some((tool) => tool.toolNumber === options.toolNumber && tool.enabled)) {
      issues.push(`T${options.toolNumber} must be an enabled tool in the active machine profile.`);
    }
    if (isBottomRef && setup.safeZ <= sheet2.thickness) issues.push("ArtCAM-reference safe Z must be above the sheet top surface (stock thickness).");
  }
  if (profile.controller === "syntec-atc" && isBottomRef && setup.safeZ <= sheet2.thickness) {
    issues.push("Syntec safe Z must be above the sheet top surface (stock thickness) because this post uses bottom-referenced Z.");
  }
  if (profile.controller === "syntec-atc") {
    issues.push(...validateSyntecMachineCoordinates(options, sheet2.thickness, isBottomRef, profile));
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)], moves: [] };
  const paths = generateCncSheetToolpaths(
    sheet2,
    profile,
    options.sheetMargin,
    options.grooveDepth,
    options.partOrder,
    options.startNodesByPart,
    options.screwHoles,
    options.toolOverrides
  );
  for (const path2 of paths) {
    if (path2.kind !== "groove" || !path2.points?.length) continue;
    const ownerIndex = Number(path2.id.match(/^part-(\d+)-/)?.[1]) - 1;
    const owner = sheet2.placed[ownerIndex]?.part;
    if (!owner || typeof owner.drawerSlideLengthMm !== "number") continue;
    const radius = path2.toolDiameter / 2;
    const minX = Math.min(...path2.points.map(([x]) => x)) - radius;
    const maxX = Math.max(...path2.points.map(([x]) => x)) + radius;
    const minY = Math.min(...path2.points.map(([, y]) => y)) - radius;
    const maxY = Math.max(...path2.points.map(([, y]) => y)) + radius;
    if (minX < 0 || minY < 0 || maxX > sheet2.sheetW || maxY > sheet2.sheetH) {
      issues.push(`${path2.id}: selected slide groove cutter envelope extends outside the sheet; reposition the part or use a shorter slide.`);
      continue;
    }
    const collision = sheet2.placed.find((placed, index) => {
      if (index === ownerIndex) return false;
      const left = placed.x + options.sheetMargin;
      const right = left + placed.w;
      const bottom = placed.y + options.sheetMargin;
      const top = bottom + placed.h;
      return minX < right && maxX > left && minY < top && maxY > bottom;
    });
    if (collision) {
      issues.push(`${path2.id}: selected slide groove cutter envelope would cut neighboring part "${collision.part.name}"; move the part or use a shorter slide.`);
    }
  }
  for (const [index, hole] of (options.screwHoles ?? []).entries()) {
    if (![hole.x, hole.y, hole.diameter, hole.depth].every(Number.isFinite) || hole.diameter <= 0 || hole.depth <= 0 || hole.depth > sheet2.thickness) {
      issues.push(`Screw hole ${index + 1} must have finite coordinates and a positive depth no greater than the sheet thickness.`);
      continue;
    }
    if (hole.depth >= sheet2.thickness) {
      issues.push(`Sheet clamping hole ${index + 1} must not pass through the sheet.`);
    }
    if (Math.abs(hole.diameter - ATC_CLAMP_HOLE_DIAMETER) > 0.1) {
      issues.push(`Sheet clamping hole ${index + 1} must be \xD8${ATC_CLAMP_HOLE_DIAMETER}mm.`);
    }
    const holeRadius = hole.diameter / 2;
    if (hole.x < holeRadius + CNC_CLAMP_HOLE_EDGE_CLEARANCE || sheet2.sheetW - hole.x < holeRadius + CNC_CLAMP_HOLE_EDGE_CLEARANCE || hole.y < holeRadius + CNC_CLAMP_HOLE_EDGE_CLEARANCE || sheet2.sheetH - hole.y < holeRadius + CNC_CLAMP_HOLE_EDGE_CLEARANCE) {
      issues.push(`Screw hole ${index + 1} must keep at least ${CNC_CLAMP_HOLE_EDGE_CLEARANCE}mm between the hole edge and the sheet edge.`);
    }
    const tool = profile.tools.find((candidate) => candidate.toolNumber === hole.toolNumber);
    if (!tool?.enabled || tool.kind !== "drill" || Math.abs(tool.diameter - hole.diameter) > 0.1) {
      issues.push(`Screw hole ${index + 1} requires an enabled T${hole.toolNumber} drill matching the \xD8${number(hole.diameter)}mm hole.`);
    }
    for (const placed of sheet2.placed) {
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
  if (profile.controller === "artcam-atc" && !paths.some((path2) => path2.toolNumber === options.toolNumber)) {
    issues.push(`No sheet operations use T${options.toolNumber ?? "(selected tool)"}.`);
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)], moves: [] };
  const sheetPart = {
    ...sheet2.placed[0].part,
    cabName: "Nested sheet",
    name: `Sheet ${sheet2.index + 1}`,
    w: sheet2.sheetW,
    h: sheet2.sheetH,
    thickness: sheet2.thickness,
    qty: 1,
    shape: "rect",
    outline: [],
    holes: [],
    grooves: [],
    cutouts: []
  };
  for (const [index, placed] of sheet2.placed.entries()) {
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
      stockThickness: sheet2.thickness,
      clamps: []
    };
    issues.push(...validateToolpathSetup(placed.part, profile, localSetup, partPaths).filter((issue) => issue.level === "error").map((issue) => `Part ${index + 1} (${placed.part.name}): ${issue.message}`));
    if (placed.part.grooves.length > 0 && (!Number.isFinite(options.grooveDepth) || options.grooveDepth <= 0 || options.grooveDepth > placed.part.thickness)) {
      issues.push(`Part ${index + 1} (${placed.part.name}): groove depth must be greater than zero and no deeper than the part.`);
    }
  }
  issues.push(...validateToolpathSetup(sheetPart, profile, setup, paths).filter((issue) => issue.level === "error").map((issue) => issue.message));
  if (usesTabs) {
    for (const path2 of paths.filter((candidate) => candidate.closed && candidate.kind !== "hole")) {
      const length = pathLength(contourPoints(path2));
      if (options.tabCount > 0 && options.tabWidth * options.tabCount >= length) issues.push(`${path2.id}: tab width/count exceed the contour length.`);
      if (activeCutTool && options.tabWidth <= activeCutTool.diameter) issues.push(`${path2.id}: holding tab width must exceed the ${number(activeCutTool.diameter)}mm cutter diameter.`);
    }
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)], moves: [] };
  let outputPaths = profile.controller === "artcam-atc" ? paths.filter((path2) => path2.toolNumber === options.toolNumber) : paths;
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
    const requestedOrder = options.partOrder ?? cncSheetPartOrder(sheet2);
    const lastPartIdx = requestedOrder.at(-1);
    const lastProfileId = lastPartIdx != null ? `part-${lastPartIdx + 1}-part-profile` : void 0;
    outputPaths = optimizeSheetPathOrder(outputPaths, setup.origin, lastProfileId, sheetStartCursor);
  } else {
    outputPaths = optimizeSheetHolesOnly(outputPaths, setup.origin, sheetStartCursor);
  }
  const pieceNumbersByPartIndex = Object.fromEntries(
    sheet2.placed.map((placed, index) => [index, Number.isFinite(placed.part.partNumber) ? placed.part.partNumber : null])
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
function pathAnchorPoints(path2, origin) {
  if (path2.center && path2.radius === 0) {
    return { start: path2.center, end: path2.center };
  }
  const pts = conventionalCutPoints(path2, contourPoints(path2), origin);
  if (!pts.length) return { start: [0, 0], end: [0, 0] };
  return { start: pts[0], end: pts[pts.length - 1] };
}
function holeFeatureKey(path2) {
  const m = path2.id.match(/^((?:part-\d+-)?hole-\d+)-(?:ring-\d+|center)$/);
  return m ? `${path2.toolNumber}:hole:${m[1]}` : `${path2.toolNumber}:path:${path2.id}`;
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
function buildPassSchedule(path2, depth, stepDown, options, isArtcamReference, pointCount) {
  const isTabbedCapable = path2.kind !== "hole" && (!isArtcamReference || path2.kind === "profile") && path2.closed && pointCount > 2;
  const holdDownMode = options.holdDownMode ?? "none";
  const onionSkin = options.onionSkinMm ?? 0;
  if (path2.kind === "profile" && isTabbedCapable && (holdDownMode === "onion-skin" || holdDownMode === "both") && Number.isFinite(onionSkin) && onionSkin > 0 && onionSkin < depth) {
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
  for (const path2 of paths) {
    const currentRun = toolRuns.at(-1);
    if (currentRun?.toolNumber === path2.toolNumber) currentRun.paths.push(path2);
    else toolRuns.push({ toolNumber: path2.toolNumber, paths: [path2] });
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
        const path2 = singleEntry.subPath;
        const sheetPt = singleEntry.rawSheetPts[0];
        const mPt = xyAtOrigin(sheetPt, setup, stockLeft, stockBottom);
        const rTopRel = Math.min(clearanceTopRel, 2);
        const rZ = zCoord(rTopRel);
        const targetZ = zCoord(-groupDepth);
        emitLine("");
        emitLine(`(${safeComment(path2.kind)}: ${safeComment(path2.id)})`);
        const ownerNumber = Number(path2.id.match(/^part-(\d+)-/)?.[1]);
        const pieceNumber = ownerNumber > 0 ? options.pieceNumbersByPartIndex?.[ownerNumber - 1] : null;
        if (pieceNumber != null && Number.isFinite(pieceNumber)) emitLine(`(PIECE NUMBER: ${pieceNumber})`);
        const lClear = emitLine(`G0 Z${clearanceZ}`);
        recordMove(lClear, {
          kind: "retract",
          operationKind: path2.kind,
          operationId: path2.id,
          toolNumber,
          toolDiameter: path2.toolDiameter,
          passNumber: 1,
          totalPasses: 1,
          to: [curPos[0], curPos[1], clearanceTopRel],
          feedRate: rapidRate
        });
        const lRapid = emitLine(`G0 X${format(mPt[0])} Y${format(mPt[1])}`);
        recordMove(lRapid, {
          kind: "rapid",
          operationKind: path2.kind,
          operationId: path2.id,
          toolNumber,
          toolDiameter: path2.toolDiameter,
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
          operationKind: path2.kind,
          operationId: path2.id,
          toolNumber,
          toolDiameter: path2.toolDiameter,
          passNumber: 1,
          totalPasses: 1,
          to: [sheetPt[0], sheetPt[1], -groupDepth],
          feedRate: tool.plungeRate
        });
        recordMove(lDrill, {
          kind: "retract",
          operationKind: path2.kind,
          operationId: path2.id,
          toolNumber,
          toolDiameter: path2.toolDiameter,
          passNumber: 1,
          totalPasses: 1,
          to: [sheetPt[0], sheetPt[1], rTopRel],
          feedRate: rapidRate
        });
        emitLine("G80");
        const lExit = emitLine(`G0 Z${clearanceZ}`);
        recordMove(lExit, {
          kind: "retract",
          operationKind: path2.kind,
          operationId: path2.id,
          toolNumber,
          toolDiameter: path2.toolDiameter,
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
          const { subPath: path2, rawSheetPts: baseSheetPts } = preparedSubPaths[subIdx];
          if (!emittedSubComments.has(path2.id)) {
            emitLine(`(${safeComment(path2.kind)}: ${safeComment(path2.id)})`);
            emittedSubComments.add(path2.id);
          }
          const shouldReverseOpenPass = !isMultiRing && !path2.closed && passIdx % 2 === 1;
          const rawSheetPts = shouldReverseOpenPass ? [...baseSheetPts].reverse() : baseSheetPts;
          const originalDistances = cumulativeDistances(rawSheetPts);
          const contourLength = originalDistances[originalDistances.length - 1];
          const tabCenters = Array.from({ length: options.tabCount }, (_, index) => (index + 0.5) * contourLength / options.tabCount);
          const distances = useTabs ? contourBreaks(rawSheetPts, options.tabCount, options.tabWidth) : originalDistances;
          const sheetPassPts = useTabs ? distances.map((distance) => pointAtDistance(rawSheetPts, distance)) : rawSheetPts;
          const xy = sheetPassPts.map((point) => xyAtOrigin(point, setup, stockLeft, stockBottom));
          const startSheet = sheetPassPts[0];
          const startMach = xy[0];
          const isDirectDrill = path2.kind === "hole" && path2.radius === 0;
          const useArc = useArcForAllPosts && path2.center && path2.radius != null && path2.radius > 0 && !useTabs;
          const needXYMove = Math.hypot(startSheet[0] - lastToolX, startSheet[1] - lastToolY) > 1e-4;
          if (passIdx > 0 || subIdx > 0) {
            if (needXYMove) {
              const linkZTopRel = -lastToolDepth;
              const lLink = emitLine(`G1 X${format(startMach[0])} Y${format(startMach[1])} F${cutFeedStr}`);
              recordMove(lLink, {
                kind: "cut",
                operationKind: path2.kind,
                operationId: path2.id,
                toolNumber,
                toolDiameter: path2.toolDiameter,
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
              operationKind: path2.kind,
              operationId: path2.id,
              toolNumber,
              toolDiameter: path2.toolDiameter,
              passNumber,
              totalPasses,
              to: [startSheet[0], startSheet[1], -passDepth],
              feedRate: tool.plungeRate
            });
            lastToolX = startSheet[0];
            lastToolY = startSheet[1];
            lastToolDepth = passDepth;
            lastOpKind = path2.kind;
            lastOpId = path2.id;
            continue;
          }
          const useRampHere = rampEnabled && (!isMultiRing || passIdx === 0 && subIdx === 0);
          if (useArc) {
            const centerSheet = path2.center;
            const center = xyAtOrigin(centerSheet, setup, stockLeft, stockBottom);
            const start = xy[0];
            const oppositeSheet = [centerSheet[0] - path2.radius, centerSheet[1]];
            const opposite = xyAtOrigin(oppositeSheet, setup, stockLeft, stockBottom);
            const originMirrors = setup.origin.includes("right") !== setup.origin.includes("top");
            const clockwise = path2.kind !== "profile";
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
                  operationKind: path2.kind,
                  operationId: path2.id,
                  toolNumber,
                  toolDiameter: path2.toolDiameter,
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
                path2.kind,
                path2.id,
                toolNumber,
                path2.toolDiameter,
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
                path2.kind,
                path2.id,
                toolNumber,
                path2.toolDiameter,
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
                path2.kind,
                path2.id,
                toolNumber,
                path2.toolDiameter,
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
                path2.kind,
                path2.id,
                toolNumber,
                path2.toolDiameter,
                passNumber,
                totalPasses,
                tool.feedRate
              );
            } else {
              if (Math.abs(lastToolDepth - passDepth) > 1e-5 || passIdx === 0 && subIdx === 0) {
                const lPlunge = emitLine(`G1 Z${cutZ} F${plungeFeedStr}`);
                recordMove(lPlunge, {
                  kind: "plunge",
                  operationKind: path2.kind,
                  operationId: path2.id,
                  toolNumber,
                  toolDiameter: path2.toolDiameter,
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
                path2.kind,
                path2.id,
                toolNumber,
                path2.toolDiameter,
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
                path2.kind,
                path2.id,
                toolNumber,
                path2.toolDiameter,
                passNumber,
                totalPasses,
                tool.feedRate
              );
            }
            lastToolX = startSheet[0];
            lastToolY = startSheet[1];
            lastToolDepth = passDepth;
            lastOpKind = path2.kind;
            lastOpId = path2.id;
            continue;
          }
          if (useRampHere && sheetPassPts.length >= 2) {
            const entryDepth = prevPassDepth;
            if (Math.abs(lastToolDepth - entryDepth) > 1e-5 || passIdx === 0 && subIdx === 0) {
              const lStartPlunge = emitLine(`G1 Z${zCoord(-entryDepth)} F${plungeFeedStr}`);
              recordMove(lStartPlunge, {
                kind: "plunge",
                operationKind: path2.kind,
                operationId: path2.id,
                toolNumber,
                toolDiameter: path2.toolDiameter,
                passNumber,
                totalPasses,
                to: [startSheet[0], startSheet[1], -entryDepth],
                feedRate: tool.plungeRate
              });
            }
            const { rampPts, rampDistances, rampEndIndex, remainingStartDist } = buildRampPrefix(sheetPassPts, rampLengthMm);
            const rampSpan = Math.max(1e-6, remainingStartDist);
            if (!path2.closed) {
              const midDepth = entryDepth + (passDepth - entryDepth) * 0.5;
              for (let i = 1; i < rampPts.length; i++) {
                const frac = rampDistances[i] / rampSpan;
                const rz = -(entryDepth + (midDepth - entryDepth) * frac);
                const mp = xyAtOrigin(rampPts[i], setup, stockLeft, stockBottom);
                const lr = emitLine(`G1 X${format(mp[0])} Y${format(mp[1])} Z${zCoord(rz)} F${cutFeedStr}`);
                recordMove(lr, {
                  kind: "ramp",
                  operationKind: path2.kind,
                  operationId: path2.id,
                  toolNumber,
                  toolDiameter: path2.toolDiameter,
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
                  operationKind: path2.kind,
                  operationId: path2.id,
                  toolNumber,
                  toolDiameter: path2.toolDiameter,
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
                    operationKind: path2.kind,
                    operationId: path2.id,
                    toolNumber,
                    toolDiameter: path2.toolDiameter,
                    passNumber,
                    totalPasses,
                    to: [sPt[0], sPt[1], z],
                    feedRate: tool.feedRate
                  });
                } else {
                  const lc = emitLine(`G1 X${number(point[0])} Y${number(point[1])} Z${number(z)} F${number(tool.feedRate)}`);
                  recordMove(lc, {
                    kind: "cut",
                    operationKind: path2.kind,
                    operationId: path2.id,
                    toolNumber,
                    toolDiameter: path2.toolDiameter,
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
                  operationKind: path2.kind,
                  operationId: path2.id,
                  toolNumber,
                  toolDiameter: path2.toolDiameter,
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
                    operationKind: path2.kind,
                    operationId: path2.id,
                    toolNumber,
                    toolDiameter: path2.toolDiameter,
                    passNumber,
                    totalPasses,
                    to: [sPt[0], sPt[1], z],
                    feedRate: tool.feedRate
                  });
                } else {
                  const lc = emitLine(`G1 X${number(point[0])} Y${number(point[1])} Z${number(z)} F${number(tool.feedRate)}`);
                  recordMove(lc, {
                    kind: "cut",
                    operationKind: path2.kind,
                    operationId: path2.id,
                    toolNumber,
                    toolDiameter: path2.toolDiameter,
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
                  operationKind: path2.kind,
                  operationId: path2.id,
                  toolNumber,
                  toolDiameter: path2.toolDiameter,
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
            lastOpKind = path2.kind;
            lastOpId = path2.id;
            continue;
          }
          if (Math.abs(lastToolDepth - passDepth) > 1e-5 || passIdx === 0 && subIdx === 0) {
            const lPlunge = emitLine(`G1 Z${cutZ} F${plungeFeedStr}`);
            recordMove(lPlunge, {
              kind: "plunge",
              operationKind: path2.kind,
              operationId: path2.id,
              toolNumber,
              toolDiameter: path2.toolDiameter,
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
                operationKind: path2.kind,
                operationId: path2.id,
                toolNumber,
                toolDiameter: path2.toolDiameter,
                passNumber,
                totalPasses,
                to: [sPt[0], sPt[1], z],
                feedRate: tool.feedRate
              });
            } else {
              const lc = emitLine(`G1 X${number(point[0])} Y${number(point[1])} Z${number(z)} F${number(tool.feedRate)}`);
              recordMove(lc, {
                kind: "cut",
                operationKind: path2.kind,
                operationId: path2.id,
                toolNumber,
                toolDiameter: path2.toolDiameter,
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
          lastOpKind = path2.kind;
          lastOpId = path2.id;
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
  for (const path2 of paths) {
    const op = pathToOp.get(path2.id);
    const isOuter = op?.type === "profile" || path2.kind === "profile";
    const key = op?.drillSpindleId && drillUnit?.enabled ? `DRILL:${op.drillSpindleId}` : `T${op?.toolNumber ?? path2.toolNumber}`;
    if (!isOuter) toolHasInternalOp.set(key, true);
  }
  const preferred4mmNum = profile.activeDrillToolNumber > 0 ? profile.activeDrillToolNumber : findEnabled4mmFlatRouter(profile)?.toolNumber ?? profile.activeCutToolNumber;
  const phaseRankFor = (op, path2) => {
    if (op?.drillSpindleId && drillUnit?.enabled) return 0;
    const tn = op?.toolNumber ?? path2.toolNumber;
    const key = `T${tn}`;
    if (tn === preferred4mmNum && toolHasInternalOp.get(key)) return 1;
    if (toolHasInternalOp.get(key)) return 2;
    return 3;
  };
  const stageRankFor = (op, path2) => {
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
    if (path2.stage === "hole" || path2.kind === "hole") return 0;
    if (path2.stage === "groove") return 1;
    if (path2.stage === "linear") return 2;
    if (path2.stage === "cutout" || path2.kind === "cutout") return 4;
    if (path2.stage === "profile" || path2.kind === "profile") return 5;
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
  for (const path2 of orderedPaths) {
    const op = pathToOp.get(path2.id);
    if (!op) continue;
    const spindle = op.drillSpindleId && drillUnit?.enabled ? [...drillUnit.verticalSpindles, ...drillUnit.horizontalSpindles].find((s) => s.id === op.drillSpindleId) : void 0;
    const selectorKey = spindle ? spindle.spindleCode : `T${op.toolNumber}`;
    const slotTool = profile.tools.find((t) => t.toolNumber === op.toolNumber);
    const toolDesc = cleanComment(slotTool?.name || `Tool T${op.toolNumber}`);
    const prev = opGroups.at(-1);
    if (prev && prev.op.id === op.id && prev.selectorKey === selectorKey) {
      prev.paths.push(path2);
    } else {
      opGroups.push({ op, selectorKey, spindle, toolDesc, paths: [path2] });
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
    const prepared = groupPaths.map((path2) => {
      if (path2.center && path2.radius === 0) {
        return { path: path2, pts: [path2.center], isCenterPlunge: true };
      }
      const rawPts = path2.center && path2.radius != null && path2.radius > 0 ? Array.from({ length: 33 }, (_, i) => {
        const a = i / 32 * Math.PI * 2;
        return [path2.center[0] + Math.cos(a) * path2.radius, path2.center[1] + Math.sin(a) * path2.radius];
      }) : path2.closed && (path2.points?.length ?? 0) > 2 ? [...path2.points, path2.points[0]] : path2.points ?? [];
      if (!rawPts.length) return null;
      return { path: path2, pts: conventionalCutPoints(path2, rawPts, setup.origin), isCenterPlunge: false };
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
        const { path: path2, pts: basePts, isCenterPlunge } = prepared[sIdx];
        const pts = isSingleOpen && pIdx % 2 === 1 ? [...basePts].reverse() : basePts;
        const [sx, sy] = toMach(pts[0]);
        if ((pIdx > 0 || sIdx > 0) && Math.hypot(pts[0][0] - lastPt[0], pts[0][1] - lastPt[1]) > 1e-4) {
          const lStep = emit(`G1 X${xyFmt(sx)} Y${xyFmt(sy)} F${Math.round(op.feedRate)}`);
          pushMove(lStep, "cut", path2.kind, op.id, op.toolNumber, path2.toolDiameter, passNumber, passes, [pts[0][0], pts[0][1], -lastDepth], op.feedRate);
          lastPt = pts[0];
        }
        if (isCenterPlunge) {
          const lPlunge = emit(`G1 Z${zOut(-passDepth)} F${Math.round(op.plungeRate)}`);
          pushMove(lPlunge, "plunge", path2.kind, op.id, op.toolNumber, path2.toolDiameter, passNumber, passes, [pts[0][0], pts[0][1], -passDepth], op.plungeRate);
          lastDepth = passDepth;
          continue;
        }
        if (op.entryStrategy === "ramp" && pts.length >= 2 && pIdx === 0 && sIdx === 0) {
          const [rx, ry] = toMach(pts[1]);
          const lDown = emit(`G1 X${xyFmt(rx)} Y${xyFmt(ry)} Z${zOut(-passDepth)} F${Math.round(op.feedRate)}`);
          pushMove(lDown, "ramp", path2.kind, op.id, op.toolNumber, path2.toolDiameter, passNumber, passes, [pts[1][0], pts[1][1], -passDepth], op.feedRate);
          const lBack = emit(`G1 X${xyFmt(sx)} Y${xyFmt(sy)} F${Math.round(op.feedRate)}`);
          pushMove(lBack, "cut", path2.kind, op.id, op.toolNumber, path2.toolDiameter, passNumber, passes, [pts[0][0], pts[0][1], -passDepth], op.feedRate);
          lastDepth = passDepth;
        } else if (Math.abs(lastDepth - passDepth) > 1e-5 || pIdx === 0 && sIdx === 0) {
          const lPlunge = emit(`G1 Z${zOut(-passDepth)} F${Math.round(op.plungeRate)}`);
          pushMove(lPlunge, "plunge", path2.kind, op.id, op.toolNumber, path2.toolDiameter, passNumber, passes, [pts[0][0], pts[0][1], -passDepth], op.plungeRate);
          lastDepth = passDepth;
        }
        for (let i = 1; i < pts.length; i++) {
          const [mx, my] = toMach(pts[i]);
          const lCut = emit(
            isSyntec && i > 1 ? `X${xyFmt(mx)} Y${xyFmt(my)} Z${zOut(-passDepth)}` : `G1 X${xyFmt(mx)} Y${xyFmt(my)} Z${zOut(-passDepth)} F${Math.round(op.feedRate)}`
          );
          pushMove(lCut, "cut", path2.kind, op.id, op.toolNumber, path2.toolDiameter, passNumber, passes, [pts[i][0], pts[i][1], -passDepth], op.feedRate);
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
    clampFixturesConfigured,
    sheetMargin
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
  if (activeSheet && activeSheet.placed.length > 0) {
    const margin = sheetMargin ?? activeSheet.effectiveMarginMm ?? 4.01;
    const sheetW = activeSheet.sheetW;
    const sheetH = activeSheet.sheetH;
    const EPS = 0.05;
    let overhangWarnCount = 0;
    for (let pi = 0; pi < activeSheet.placed.length; pi++) {
      const pp = activeSheet.placed[pi];
      const grooves = pp.part.grooves ?? [];
      if (!grooves.length) continue;
      const rot = effectiveRotDeg(pp);
      const mx = Boolean(pp.mirrorX);
      const my = Boolean(pp.mirrorY);
      for (let gi = 0; gi < grooves.length; gi++) {
        const g = grooves[gi];
        const isHoriz = Math.abs(g.x2 - g.x1) >= Math.abs(g.y2 - g.y1);
        const halfW = Math.max(0, (g.width || 0) / 2);
        const tips = [];
        if (isHoriz) {
          const minX = Math.min(g.x1, g.x2);
          const maxX = Math.max(g.x1, g.x2);
          const yMid = (g.y1 + g.y2) / 2;
          if (minX < -EPS) tips.push([minX, yMid, 0, yMid]);
          if (maxX > pp.part.w + EPS) tips.push([pp.part.w, yMid, maxX, yMid]);
        } else {
          const minY = Math.min(g.y1, g.y2);
          const maxY = Math.max(g.y1, g.y2);
          const xMid = (g.x1 + g.x2) / 2;
          if (minY < -EPS) tips.push([xMid, minY, xMid, 0]);
          if (maxY > pp.part.h + EPS) tips.push([xMid, pp.part.h, xMid, maxY]);
        }
        if (!tips.length) continue;
        const grooveLabel = g.kind === "slot" ? "linear side slot" : "drawer groove";
        let edgeHit = null;
        let neighborHit = null;
        for (const [lx1, ly1, lx2, ly2] of tips) {
          const [rx1, ry1] = transformLocalPoint(lx1, ly1, pp.part.w, pp.part.h, rot, mx, my);
          const [rx2, ry2] = transformLocalPoint(lx2, ly2, pp.part.w, pp.part.h, rot, mx, my);
          const sx1 = pp.x + margin + rx1;
          const sy1 = pp.y + margin + ry1;
          const sx2 = pp.x + margin + rx2;
          const sy2 = pp.y + margin + ry2;
          const sheetHoriz = Math.abs(sx2 - sx1) >= Math.abs(sy2 - sy1);
          const minSX = Math.min(sx1, sx2) - (sheetHoriz ? 0 : halfW);
          const maxSX = Math.max(sx1, sx2) + (sheetHoriz ? 0 : halfW);
          const minSY = Math.min(sy1, sy2) - (sheetHoriz ? halfW : 0);
          const maxSY = Math.max(sy1, sy2) + (sheetHoriz ? halfW : 0);
          if (!edgeHit) {
            if (minSX < -EPS || minSY < -EPS || maxSX > sheetW + EPS || maxSY > sheetH + EPS) {
              edgeHit = `sheet edge (margin ${margin.toFixed(2)} mm)`;
            }
          }
          if (!neighborHit) {
            for (let oi = 0; oi < activeSheet.placed.length; oi++) {
              if (oi === pi) continue;
              const other = activeSheet.placed[oi];
              const ox0 = other.x + margin;
              const oy0 = other.y + margin;
              const ox1 = ox0 + other.w;
              const oy1 = oy0 + other.h;
              if (maxSX > ox0 + EPS && minSX < ox1 - EPS && maxSY > oy0 + EPS && minSY < oy1 - EPS) {
                neighborHit = other.part.name;
                break;
              }
            }
          }
        }
        if (edgeHit || neighborHit) {
          overhangWarnCount++;
          const detail = [
            edgeHit ? `extends past ${edgeHit}` : null,
            neighborHit ? `overlaps neighboring part "${neighborHit}"` : null
          ].filter(Boolean).join(" and ");
          issues.push({
            id: `groove-overhang-${pi}-${gi}`,
            code: "GROOVE_OVERHANG_CLEARANCE",
            severity: "warning",
            title: `${pp.part.name}: ${grooveLabel} overhang clearance`,
            message: `The extended ${grooveLabel} tip on "${pp.part.name}" ${detail}. Verify sheet placement or increase margin/gap before cutting.`,
            affectedPartKey: partCanonicalKey(pp.part),
            affectedPartName: pp.part.name,
            stepTarget: 3
          });
          if (overhangWarnCount >= 12) break;
        }
      }
      if (overhangWarnCount >= 12) break;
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

// src/lib/postProcessors.ts
function mapCoord(x, y, z, stockW, stockH, stockThk, axis) {
  const mx = axis.origin === "bottom_right" ? stockW - x : x;
  const my = axis.invertY || axis.origin === "top_left" ? stockH - y : y;
  let mz = axis.zDatum === "top_of_sheet" ? z - stockThk : z;
  if (!axis.zUpPositive) mz = -mz;
  return { x: mx, y: my, z: mz };
}
var IsoGcodeEmitter = {
  compile(ir2, profile) {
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
    const header = ir2.instructions.find((i) => i.op === "header") ?? {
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
    for (const inst of ir2.instructions) {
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
  compile(ir2, profile) {
    const header = ir2.instructions.find((i) => i.op === "header");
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
    for (const inst of ir2.instructions) {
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
  compile(ir2, profile) {
    const header = ir2.instructions.find((i) => i.op === "header");
    const lines = [
      `; ${profile.vendor} ${profile.model} Xilog / XXL`,
      `H DX=${header.stockW.toFixed(2)} DY=${header.stockH.toFixed(2)} DZ=${header.stockThk.toFixed(2)} -A C=0 T=0 R=1`,
      `C ${header.programName}_${header.side.toUpperCase()}`
    ];
    let toolSlot = 1;
    let startedRoute = false;
    for (const inst of ir2.instructions) {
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
  compile(ir2, profile) {
    const header = ir2.instructions.find((i) => i.op === "header");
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
    for (const inst of ir2.instructions) {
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
    for (const inst of ir2.instructions) {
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
  compile(ir2) {
    const header = ir2.instructions.find((i) => i.op === "header");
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
    for (const inst of ir2.instructions) {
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
  emit(ir2, profileId) {
    const profile = this.resolveProfile(profileId);
    const emitter = this.emitters.get(profile.family);
    if (!emitter) throw new Error(`No emitter for post family: ${profile.family}`);
    const content = emitter.compile(ir2, profile);
    return {
      profile,
      content,
      lineCount: content.split("\n").length
    };
  }
};
var postProcessorRegistry = new PostProcessorRegistry();
function buildSheetMachiningIR(sheet2, settings, side = "front", flipAxis = "X") {
  const activeProfile = settings.machineProfiles.find((m) => m.id === settings.activeMachineProfileId) ?? settings.machineProfiles[0];
  const instructions = [
    {
      op: "header",
      programName: `SHEET_${sheet2.index + 1}`,
      stockW: sheet2.sheetW,
      stockH: sheet2.sheetH,
      stockThk: sheet2.thickness,
      side
    }
  ];
  const mirrorPoint = (x, y) => {
    if (side === "front") return [x, y];
    return flipAxis === "X" ? [sheet2.sheetW - x, y] : [x, sheet2.sheetH - y];
  };
  let totalDistance = 0;
  const bores = [];
  const cuts = [];
  for (const pp of sheet2.placed) {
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
        cuts.push({ pts: oriented, depth: tp.depth ?? sheet2.thickness });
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
      const cutZ = Math.max(0, sheet2.thickness - cut.depth);
      const rapidZ = sheet2.thickness < 25 ? 25 : sheet2.thickness + 6;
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
    sheetIndex: sheet2.index,
    side,
    instructions,
    estimatedCycleSec: Math.max(8, Math.round(totalDistance / 65 + bores.length * 1.4))
  };
}

// tests/syntecPost.regression.test.ts
var k4Path = path.resolve(process.cwd(), "public/assets/aistudio/K4_0c078492.TXT");
var realK4Text = readFileSync(k4Path, "utf8");
var compiledK4 = compileSyntecPostProgram(buildK4GoldenIntermediateProgram(), {
  lineEnding: "\r\n",
  trailingNewline: true,
  preserveModalSlotSpacing: true
});
assert.equal(realK4Text.includes("\r\n"), true, "reference K4.TXT uses CRLF line endings");
assert.equal(compiledK4, realK4Text, "compiled Syntec K4 output matches public/assets/aistudio/K4_0c078492.TXT byte-for-byte");
assert.equal(K4_GOLDEN_REFERENCE, realK4Text, "exported K4_GOLDEN_REFERENCE matches real K4.TXT verbatim");
assert.equal(compiledK4.split("\r\n").length, 35, "golden K4 program contains exact 35 CRLF split lines");
assert.equal(
  SYNTEC_CAPABILITY_MATRIX.find((c) => c.id === "multitool-atc-sequence")?.status,
  "configured",
  "multi-tool ATC TOOLCHANGE sequence is honestly classified as configured (untested in K4.TXT)"
);
assert.equal(
  SYNTEC_CAPABILITY_MATRIX.find((c) => c.id === "machine-travel-and-magazine")?.status,
  "unverified",
  "physical machine travel & ATC magazine size are marked unverified until measured"
);
var multiToolProgram = compileSyntecPostProgram(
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
        spindleRpm: 15e3,
        motions: [
          { kind: "rapid", x: 100, y: 100, z: 100, forceFirst: true },
          { kind: "line", z: 9, f: 2400, forceFirst: true },
          { kind: "ccw_arc", x: 120, y: 120, i: 0, j: 20, f: 3600 }
        ]
      },
      {
        toolNumber: 5,
        toolDescription: "T5 - 35 mm Hinge Boring Tool",
        spindleRpm: 4500,
        motions: [
          { kind: "rapid", x: 250, y: 250, z: 100, forceFirst: true },
          { kind: "line", z: 5, f: 1500, forceFirst: true }
        ]
      }
    ]
  },
  { lineEnding: "\n", trailingNewline: false, preserveModalSlotSpacing: false }
);
assert.ok(multiToolProgram.startsWith("(SYNTEC_MULTI_TEST)\n(STOCK) (X=2440.000, Y=1220.000, Z=18.000)\nG90 G80 G55\n"), "supports G55 WCS and Syntec stock header");
assert.ok(multiToolProgram.includes("G3 X120.0000 Y120.0000 I0.0000 J20.0000 F3600"), "formats G3 CCW arc with 4-decimal incremental I/J");
assert.ok(
  multiToolProgram.includes("G0 Z100.0000\nM5\nG49\nT5\nG43 H5\nG0 X0.0000 Y3060.0000\n(TOOL NUMBER:5) (T5 - 35 mm Hinge Boring Tool)\nM3 S4500"),
  "emits configured multi-tool ATC sequence without M6"
);
assert.equal(multiToolProgram.includes("M6"), false, "Syntec ATC output never emits M6");
assert.equal(multiToolProgram.includes("G21"), false, "Syntec output omits G21");
assert.equal(multiToolProgram.includes("%"), false, "Syntec output omits % wrapper");
assert.ok(
  toSyntecCrlf("G90 G80 G54\nM30").endsWith("\r\n") && toSyntecCrlf("G90 G80 G54\nM30") === "G90 G80 G54\r\nM30\r\n",
  "toSyntecCrlf normalizes exports to CRLF with trailing newline"
);
var verifiedPreset = createSyntecE60VerifiedPreset();
assert.equal(verifiedPreset.id, SYNTEC_E60_VERIFIED_MACHINE_ID);
assert.equal(verifiedPreset.homeX, 0);
assert.equal(verifiedPreset.homeY, 3060);
assert.equal(verifiedPreset.parkZ, 100);
assert.equal(verifiedPreset.defaultSafeZ, 100);
assert.equal(verifiedPreset.verificationMap?.controllerFormat, "confirmed");
assert.equal(verifiedPreset.verificationMap?.multiToolSequence, "configured");
assert.equal(verifiedPreset.verificationMap?.workAreaTravel, "unverified");
assert.equal(recommendAtcToolForOperation("drill-hinge", 35, verifiedPreset)?.toolNumber, 5, "hinge cup recommends 35mm hinge boring tool T5");
assert.equal(recommendAtcToolForOperation("drill-shelf", 5, verifiedPreset)?.toolNumber, 3, "5mm shelf pin recommends 5mm drill T3");
assert.equal(recommendAtcToolForOperation("groove", 6, verifiedPreset)?.toolNumber, 6, "6mm groove recommends 6mm groove cutter T6");
assert.equal(recommendAtcToolForOperation("profile", 4, verifiedPreset)?.toolNumber, 4, "profile defaults to active cut tool T4");
var sampleOps = [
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
    spindleRpm: 15e3,
    entryStrategy: "plunge",
    exitStrategy: "retract",
    cutDirection: "conventional",
    compensation: "outside",
    enabled: true,
    locked: false,
    sourceOrigin: "auto"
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
    spindleRpm: 6e3,
    entryStrategy: "plunge",
    exitStrategy: "retract",
    cutDirection: "conventional",
    compensation: "center",
    enabled: true,
    locked: false,
    sourceOrigin: "auto"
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
    spindleRpm: 15e3,
    entryStrategy: "ramp",
    exitStrategy: "retract",
    cutDirection: "conventional",
    compensation: "center",
    enabled: true,
    locked: false,
    sourceOrigin: "auto"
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
    spindleRpm: 6e3,
    entryStrategy: "plunge",
    exitStrategy: "retract",
    cutDirection: "conventional",
    compensation: "center",
    enabled: true,
    locked: false,
    sourceOrigin: "auto"
  }
];
var plan = optimizeAtcOperationSequence(sampleOps, verifiedPreset);
assert.equal(plan.orderedOperations.at(-1)?.type, "profile", "outer perimeter profile always runs last after bores and grooves");
assert.deepEqual(
  plan.orderedOperations.map((o) => o.id),
  ["op-drill-1", "op-drill-2", "op-groove", "op-profile"],
  "same-tool shelf bores are grouped together to save ATC cycles"
);
assert.equal(plan.unoptimizedToolChangeCount, 3);
assert.equal(plan.toolChangeCount, 2);
assert.equal(plan.savedToolChanges, 1);
var testPart = {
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
    { x: 37, y: 160, dia: 35, depth: 12.5, kind: "hinge" }
  ],
  grooves: [{ x1: 18, y1: 10, x2: 18, y2: 710, width: 6, kind: "back-groove" }],
  cutouts: [],
  shape: "rect",
  outline: [],
  grain: false,
  note: ""
};
var recognizedOps = recognizePartOperations(testPart, verifiedPreset, DEFAULT_SETTINGS);
var ptp = generatePointToPointProgram(
  testPart,
  recognizedOps,
  verifiedPreset,
  { safeZ: 100, origin: "bottom-left" },
  { workOffset: "G54", machineHomeX: 0, machineHomeY: 3060, machineParkZ: 100 }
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
var sheet = {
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
  strategy: "test"
};
var ir = buildSheetMachiningIR(sheet, {
  ...DEFAULT_SETTINGS,
  machineProfiles: [verifiedPreset],
  activeMachineProfileId: verifiedPreset.id
});
var emitted = postProcessorRegistry.emit(ir, "syntec-industrial-atc-syntec-6ma-atc");
assert.equal(emitted.profile.fileExtension, ".TXT");
assert.equal(emitted.profile.axisMap.zDatum, "spoilerboard");
assert.ok(emitted.content.includes("G90 G80 G54"), "registry Syntec emitter outputs G90 G80 G54");
assert.ok(emitted.content.includes("Z0.0000"), "registry Syntec emitter outputs bottom-referenced 4-decimal Z0.0000");
assert.equal(emitted.content.includes("%"), false, "registry Syntec emitter omits %");
assert.equal(emitted.content.includes("G21"), false, "registry Syntec emitter omits G21");
assert.equal(emitted.content.includes("M6"), false, "registry Syntec emitter omits M6");
var opsMap = /* @__PURE__ */ new Map([[partCanonicalKey(testPart), recognizedOps]]);
var validationReport = runCncValidation({
  mode: "point-to-point",
  profile: verifiedPreset,
  controller: "syntec-atc",
  parts: [testPart],
  selectedPartKeys: /* @__PURE__ */ new Set([partCanonicalKey(testPart)]),
  operationsByPart: opsMap,
  activeSheet: null,
  unplacedCount: 0,
  safeZ: 100,
  machineHomeX: 0,
  machineHomeY: 3060,
  machineParkZ: 100,
  hasGeneratedToolpaths: true,
  hasSimulated: true
});
assert.equal(validationReport.canExport, true, "valid multi-tool Syntec setup allows export with honest warnings");
assert.ok(
  validationReport.warnings.some((w) => w.code === "SYNTEC_MULTITOOL_UNVERIFIED"),
  "validation emits SYNTEC_MULTITOOL_UNVERIFIED warning when >1 ATC tool is active"
);
assert.ok(
  validationReport.infos.some((i) => i.code === "SYNTEC_SPECS_UNVERIFIED"),
  "validation emits SYNTEC_SPECS_UNVERIFIED info when hardware specs remain unverified"
);
assert.equal(DEFAULT_SETTINGS.bodyThk, 16.5, "default plywood thickness matches 16.5 mm setup");
assert.equal(DEFAULT_SETTINGS.mdfThk, 19, "default MDF thickness matches 19 mm setup");
assert.equal(DEFAULT_SETTINGS.backThk, 5, "default veneer back thickness matches 5 mm setup");
assert.equal(DEFAULT_SETTINGS.cncSimulation.materialZZero, "bottom", "default Material Z Zero uses Bottom of Material");
var topZPart = {
  ...testPart,
  thickness: 16.5,
  holes: [{ x: 37, y: 128, dia: 5, depth: 12, kind: "shelf" }],
  grooves: [{ x1: 18, y1: 10, x2: 18, y2: 710, width: 6, kind: "back-groove" }]
};
var configuredTopProfile = {
  ...verifiedPreset,
  rapidRate: 6e3,
  tools: verifiedPreset.tools.map((tool) => tool.enabled ? { ...tool, maxStepDown: 6 } : tool)
};
var topZSingle = generateCncProgram(
  topZPart,
  configuredTopProfile,
  { stockWidth: 600, stockHeight: 800, stockThickness: 16.5, safeZ: 50, origin: "bottom-left", clamps: [] },
  { grooveDepth: 8, tabCount: 4, tabWidth: 8, tabThickness: 2, materialZZero: "top", machineHomeX: 0, machineHomeY: 3060, machineParkZ: 100 }
);
assert.deepEqual(topZSingle.issues, [], "Top-of-Material Syntec part program generates with zero issues");
assert.ok(topZSingle.program.includes("(STOCK) (X=600.000, Y=800.000, Z=16.500)"), "Top-of-Material stock header reports 16.500 mm thickness");
assert.ok(topZSingle.program.includes("G90 G80 G54"), "Top-of-Material Syntec header includes G90 G80 G54");
assert.ok(topZSingle.program.includes("Z-16.5000"), "Top-of-Material Z0 cuts down to negative full thickness Z-16.5000");
assert.ok(topZSingle.program.includes("G0 Z50.0000"), "Top-of-Material Z0 uses positive safe Z above top face");
assert.ok(topZSingle.program.includes("G0 Z100.0000\nG0 X0.0000 Y3060.0000\nM5\nM30"), "Top-of-Material Syntec ends with G0 [ZH], G0 [XH] [YH], M5, M30");
var topZSheet = {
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
  strategy: "test"
};
var topZSheetOut = generateCncSheetProgram(
  topZSheet,
  configuredTopProfile,
  { stockWidth: 2440, stockHeight: 1220, stockThickness: 16.5, safeZ: 50, origin: "bottom-left", clamps: [] },
  { grooveDepth: 8, tabCount: 4, tabWidth: 8, tabThickness: 2, sheetMargin: 10, materialZZero: "top", machineHomeX: 0, machineHomeY: 3060, machineParkZ: 100 }
);
assert.deepEqual(topZSheetOut.issues, [], "Top-of-Material Syntec nested sheet program generates with zero issues");
assert.ok(topZSheetOut.program.includes("(STOCK) (X=2440.000, Y=1220.000, Z=16.500)") && topZSheetOut.program.includes("Z-16.5000"), "Nested Top-of-Material sheet program emits Z-16.5000 cut depth");
var topZOps = recognizePartOperations(topZPart, configuredTopProfile, DEFAULT_SETTINGS);
var topZPtp = generatePointToPointProgram(
  topZPart,
  topZOps,
  configuredTopProfile,
  { safeZ: 50, origin: "bottom-left" },
  { workOffset: "G54", materialZZero: "top", machineHomeX: 0, machineHomeY: 3060, machineParkZ: 100 }
);
assert.deepEqual(topZPtp.issues, [], "Point-to-Point Top-of-Material Syntec export produces zero issues");
assert.ok(topZPtp.program.includes("Z-16.5000"), "Point-to-Point Top-of-Material emits negative Z-16.5000");
var topZValidReport = runCncValidation({
  mode: "point-to-point",
  profile: configuredTopProfile,
  controller: "syntec-atc",
  parts: [topZPart],
  selectedPartKeys: /* @__PURE__ */ new Set([partCanonicalKey(topZPart)]),
  operationsByPart: /* @__PURE__ */ new Map([[partCanonicalKey(topZPart), topZOps]]),
  activeSheet: null,
  unplacedCount: 0,
  safeZ: 50,
  materialZZero: "top",
  machineHomeX: 0,
  machineHomeY: 3060,
  machineParkZ: 50,
  hasGeneratedToolpaths: true,
  hasSimulated: true
});
assert.equal(topZValidReport.canExport, true, "validation allows positive safeZ & parkZ above top face when Material Z Zero is top");
var topZInvalidReport = runCncValidation({
  mode: "point-to-point",
  profile: configuredTopProfile,
  controller: "syntec-atc",
  parts: [topZPart],
  selectedPartKeys: /* @__PURE__ */ new Set([partCanonicalKey(topZPart)]),
  operationsByPart: /* @__PURE__ */ new Map([[partCanonicalKey(topZPart), topZOps]]),
  activeSheet: null,
  unplacedCount: 0,
  safeZ: 0,
  materialZZero: "top",
  machineHomeX: 0,
  machineHomeY: 3060,
  machineParkZ: 0,
  hasGeneratedToolpaths: true,
  hasSimulated: true
});
assert.equal(topZInvalidReport.canExport, false, "validation blocks non-positive safeZ/parkZ in Top-of-Material mode");
assert.ok(
  topZInvalidReport.errors.some((e) => e.code === "SAFE_Z_COLLISION") && topZInvalidReport.errors.some((e) => e.code === "SYNTEC_PARK_Z_LOW"),
  "validation emits SAFE_Z_COLLISION and SYNTEC_PARK_Z_LOW when safeZ <= 0 or parkZ <= 0"
);
var izzatProfile = createIzzat12ToolPreset();
var qarnawiProfile = createQarnawi20ToolPreset();
assert.equal(izzatProfile.id, IZZAT_MACHINE_PROFILE_ID);
assert.equal(izzatProfile.tools.length, 12, "\u0639\u0632\u0627\u062A profile has 12 ATC slots");
assert.equal(izzatProfile.activeCutToolNumber, 4, "\u0639\u0632\u0627\u062A defaults to T4 4mm main cutter");
assert.equal(izzatProfile.activeDrillToolNumber, 0, "\u0639\u0632\u0627\u062A routes holes with active cutter by default");
assert.equal(qarnawiProfile.id, QARNAWI_MACHINE_PROFILE_ID);
assert.equal(qarnawiProfile.tools.length, 20, "\u0645\u062D\u0645\u062F profile has 20 ATC slots");
assert.equal(qarnawiProfile.activeCutToolNumber, 2, "\u0645\u062D\u0645\u062F defaults to T2 4mm main cutter");
assert.equal(qarnawiProfile.activeDrillToolNumber, 0, "\u0645\u062D\u0645\u062F routes holes with active cutter by default");
assert.ok(
  qarnawiProfile.tools.filter((t) => t.enabled).every(
    (t) => t.compatibleMaterials?.includes("plywood") && t.compatibleMaterials?.includes("mdf") && t.compatibleMaterials?.includes("back")
  ),
  "any enabled tool in \u0645\u062D\u0645\u062F's 20-tool rack can be used on Plywood, MDF, and Veneer"
);
var shelfPart = {
  ...testPart,
  thickness: 16.5,
  holes: [{ x: 40, y: 80, dia: 4.9, depth: 12, kind: "shelf" }],
  grooves: []
};
var shelfPaths = generateToolpaths(shelfPart, qarnawiProfile);
var holePaths = shelfPaths.filter((p) => p.kind === "hole");
assert.equal(holePaths.length, 1, "4mm cutter on \xD84.9mm shelf hole emits a single circular sweep without redundant center plunge");
assert.equal(holePaths[0].toolNumber, 2, "shelf hole defaults to \u0645\u062D\u0645\u062F's T2 4mm cutter");
assert.ok((holePaths[0].radius ?? 0) > 0, "circular pocket path uses positive arc radius");
for (const [mat, thk] of [["plywood", 16.5], ["mdf", 19], ["back", 5]]) {
  const matPart = {
    ...shelfPart,
    material: mat,
    thickness: thk,
    holes: shelfPart.holes.map((h) => ({ ...h, depth: Math.min(h.depth, thk) }))
  };
  const matSheet = {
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
    strategy: "test"
  };
  const out = generateCncSheetProgram(
    matSheet,
    qarnawiProfile,
    { stockWidth: matSheet.sheetW, stockHeight: matSheet.sheetH, stockThickness: thk, safeZ: 50, origin: "bottom-left", clamps: [] },
    { grooveDepth: 6, tabCount: 4, tabWidth: 8, tabThickness: 2, sheetMargin: 4.1, materialZZero: "bottom", machineHomeX: 0, machineHomeY: 3050, machineParkZ: 120 }
  );
  assert.deepEqual(out.issues, [], `${mat} ${thk}mm bottom-Z0 Syntec program builds cleanly`);
  assert.ok(out.program.includes("Z0.0000"), `${mat} ${thk}mm bottom-Z0 cuts down to spoilerboard Z0.0000`);
  assert.ok(out.program.includes("T2\n") && out.program.includes("G2 ") && out.program.includes("G0 Z120.0000"), `${mat} uses T2, clockwise G2 internal arc, and Z120 park`);
  assert.ok(!out.program.includes("Z2.0000"), `${mat} final through-cut runs continuously at Z0.0000 with zero bridges`);
}
var opsWithClimbOverride = recognizePartOperations(shelfPart, qarnawiProfile, DEFAULT_SETTINGS, {
  workflowMode: "nesting",
  basicMode: true,
  selectedPartKeys: [],
  operationOverrides: {
    [`${partCanonicalKey(shelfPart)}::profile`]: { cutDirection: "climb" }
  },
  customOperations: {},
  partGeometrySignatures: {},
  lockedPlacements: {}
});
var profileOp = opsWithClimbOverride.find((o) => o.type === "profile");
assert.equal(profileOp.cutDirection, "conventional", "CAM engine locks cutDirection to conventional even if override asks for climb");
assert.ok(generateOperationToolpaths(profileOp, shelfPart, qarnawiProfile).length > 0);
var multiPartSheet = {
  index: 0,
  key: "plywood@16.5@def",
  material: "plywood",
  matId: null,
  thickness: 16.5,
  sheetW: 2440,
  sheetH: 1220,
  placed: [
    { part: { ...shelfPart, name: "BottomLeft", w: 300, h: 300, holes: [] }, x: 50, y: 50, w: 300, h: 300, rotated: false },
    { part: { ...shelfPart, name: "TopRight", w: 300, h: 300, holes: [] }, x: 1800, y: 800, w: 300, h: 300, rotated: false }
  ],
  offcuts: [],
  util: 0.1,
  usedArea: 18e4,
  strategy: "test"
};
var trblOrder = cncSheetPartOrder(multiPartSheet, [], 4.1);
assert.deepEqual(trblOrder, [1, 0], "unnumbered sheet parts default to Top-Right -> Bottom-Left cut order");
var defaultNodes = cncSheetDefaultStartNodes(multiPartSheet, qarnawiProfile, 4.1, trblOrder);
assert.equal(defaultNodes[0], 7, "short-side (1220mm) edge midpoint node is chosen by default");
assert.equal(defaultNodes[1], 7, "short-side (1220mm) edge midpoint node is chosen for top-right part");
var defaultSyntecOrder = generateCncSheetProgram(
  multiPartSheet,
  qarnawiProfile,
  { stockWidth: 2440, stockHeight: 1220, stockThickness: 16.5, safeZ: 50, origin: "bottom-left", clamps: [] },
  { grooveDepth: 6, tabCount: 4, tabWidth: 8, tabThickness: 2, sheetMargin: 4.1, partOrder: trblOrder, materialZZero: "bottom", machineHomeX: 0, machineHomeY: 3050, machineParkZ: 120 }
);
assert.deepEqual(defaultSyntecOrder.issues, [], "default TR->BL Syntec sheet builds with zero issues");
var defaultTopRightIdx = defaultSyntecOrder.moves.findIndex((m) => m.operationId === "part-2-part-profile");
var defaultBottomLeftIdx = defaultSyntecOrder.moves.findIndex((m) => m.operationId === "part-1-part-profile");
assert.ok(
  defaultTopRightIdx >= 0 && defaultBottomLeftIdx > defaultTopRightIdx,
  "Syntec output cuts Top-Right part before Bottom-Left part by default"
);
var customSyntecOrder = generateCncSheetProgram(
  multiPartSheet,
  qarnawiProfile,
  { stockWidth: 2440, stockHeight: 1220, stockThickness: 16.5, safeZ: 50, origin: "bottom-left", clamps: [] },
  { grooveDepth: 6, tabCount: 4, tabWidth: 8, tabThickness: 2, sheetMargin: 4.1, partOrder: [0, 1], materialZZero: "bottom", machineHomeX: 0, machineHomeY: 3050, machineParkZ: 120 }
);
assert.deepEqual(customSyntecOrder.issues, [], "custom sequence Syntec sheet builds with zero issues");
var customFirstIdx = customSyntecOrder.moves.findIndex((m) => m.operationId === "part-1-part-profile");
var customSecondIdx = customSyntecOrder.moves.findIndex((m) => m.operationId === "part-2-part-profile");
assert.ok(
  customFirstIdx >= 0 && customSecondIdx > customFirstIdx,
  "Syntec output honors custom operator part sequence [0, 1]"
);
assert.equal(izzatProfile.controller, "syntec-atc");
assert.equal(qarnawiProfile.controller, "syntec-atc");
assert.equal(izzatProfile.postDialectId, "syntec-e60-atc");
assert.equal(qarnawiProfile.postDialectId, "syntec-e60-atc");
assert.equal(izzatProfile.defaultSafeZ, 70, "\u0639\u0632\u0627\u062A Safe Z is unified at 70 mm");
assert.equal(qarnawiProfile.defaultSafeZ, 70, "\u0645\u062D\u0645\u062F Safe Z is unified at 70 mm");
assert.equal(izzatProfile.parkZ, 120, "\u0639\u0632\u0627\u062A Park Z is unified at 120 mm");
assert.equal(qarnawiProfile.parkZ, 120, "\u0645\u062D\u0645\u062F Park Z is unified at 120 mm");
assert.equal(izzatProfile.homeX, 0);
assert.equal(qarnawiProfile.homeX, 0);
assert.equal(izzatProfile.homeY, 3050, "\u0639\u0632\u0627\u062A Home Y is unified at 3050 mm");
assert.equal(qarnawiProfile.homeY, 3050, "\u0645\u062D\u0645\u062F Home Y is unified at 3050 mm");
for (const [label, userProfile, expectedTool] of [
  ["\u0639\u0632\u0627\u062A (T4)", izzatProfile, 4],
  ["\u0645\u062D\u0645\u062F (T2)", qarnawiProfile, 2]
]) {
  const userSheet = {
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
    strategy: "test"
  };
  const sheetOut = generateCncSheetProgram(
    userSheet,
    userProfile,
    { stockWidth: 2440, stockHeight: 1220, stockThickness: 16.5, safeZ: userProfile.defaultSafeZ ?? 70, origin: "bottom-left", clamps: [] },
    { grooveDepth: 6, holdDownMode: DEFAULT_SETTINGS.cncSimulation.holdDownMode, tabCount: 4, tabWidth: 8, tabThickness: 2, sheetMargin: 4.1, materialZZero: "top" }
  );
  assert.deepEqual(sheetOut.issues, [], `${label} unified sheet program generates without issues`);
  assert.ok(sheetOut.program.includes(`T${expectedTool}
`), `${label} keeps its ATC slot T${expectedTool}`);
  assert.ok(sheetOut.program.includes("G0 Z70.0000"), `${label} sheet program retracts to Safe Z70.0000`);
  assert.ok(sheetOut.program.includes("Z0.0000"), `${label} sheet final through-cut lands at Z0.0000`);
  assert.equal(sheetOut.program.includes("Z2.0000"), false, `${label} sheet final pass has zero bridge/tab lifts`);
  assert.ok(sheetOut.program.endsWith("G0 Z120.0000\nG0 X0.0000 Y3050.0000\nM5\nM30"), `${label} sheet ends at Z120 / X0 Y3050`);
  assert.equal(/Z-\d/.test(sheetOut.program), false, `${label} sheet program never outputs negative Z`);
  const userOps = recognizePartOperations(shelfPart, userProfile, DEFAULT_SETTINGS).map(
    (op) => op.type === "profile" ? { ...op, depth: shelfPart.thickness + 5 } : op
  );
  const ptpOut = generatePointToPointProgram(
    shelfPart,
    userOps,
    userProfile,
    { safeZ: userProfile.defaultSafeZ ?? 70, origin: "bottom-left" },
    { workOffset: "G54", materialZZero: "top" }
  );
  assert.deepEqual(ptpOut.issues, [], `${label} unified PTP program generates cleanly`);
  assert.ok(ptpOut.program.includes("G0 Z70.0000"), `${label} PTP preserves Safe Z70.0000`);
  assert.ok(ptpOut.program.includes("Z0.0000"), `${label} PTP clamps final through-cut to Z0.0000 instead of Z-5.0000`);
  assert.ok(ptpOut.program.endsWith("G0 Z120.0000\nG0 X0.0000 Y3050.0000\nM5\nM30"), `${label} PTP ends at Z120 / X0 Y3050`);
  assert.equal(/Z-\d/.test(ptpOut.program), false, `${label} PTP never outputs negative Z even with oversized depth`);
  const profileMoves = sheetOut.moves.filter((m) => m.operationId.endsWith("-part-profile") && m.kind === "cut" && m.passNumber === m.totalPasses);
  const signedProfileArea = profileMoves.reduce((acc, m) => acc + (m.from[0] * m.to[1] - m.to[0] * m.from[1]), 0) / 2;
  assert.ok(signedProfileArea > 0, `${label} outer profile final pass travels CCW (true conventional)`);
}
var migratedIzzat = migrateSettings({
  ...DEFAULT_SETTINGS,
  activeMachineProfileId: IZZAT_MACHINE_PROFILE_ID,
  machineProfiles: [{ ...izzatProfile, parkZ: 100, defaultSafeZ: 50, homeY: 3060 }],
  cncSimulation: { ...DEFAULT_SETTINGS.cncSimulation, safeZ: 50, machineParkZ: 100, machineHomeY: 3060, materialZZero: "top" }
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
var legacyWithG61 = migrateSettings({
  ...DEFAULT_SETTINGS,
  cncSimulation: { ...DEFAULT_SETTINGS.cncSimulation, exactStopG61: true, exactStopMigratedV1: void 0 }
});
assert.equal(legacyWithG61.cncSimulation.exactStopG61, false, "legacy saved exactStopG61: true migrates off for Syntec E60 G54");
var explicitG61 = migrateSettings({
  ...DEFAULT_SETTINGS,
  cncSimulation: { ...DEFAULT_SETTINGS.cncSimulation, exactStopG61: true, exactStopMigratedV1: true }
});
assert.equal(explicitG61.cncSimulation.exactStopG61, true, "explicit opt-in exactStopG61: true is preserved after migration");
var izzatFresh = createIzzat12ToolPreset();
var qarnawiFresh = createQarnawi20ToolPreset();
var izzatT6 = izzatFresh.tools.find((t) => t.toolNumber === 6);
var qarnawiT6 = qarnawiFresh.tools.find((t) => t.toolNumber === 6);
assert.equal(izzatT6.toolId, "TL-06-FLAT6");
assert.equal(izzatT6.toolShape, "grooving-cutter");
assert.equal(izzatT6.diameter, 6);
assert.equal(qarnawiT6.toolId, "TL-06-FLAT6");
assert.equal(qarnawiT6.toolShape, "grooving-cutter");
assert.equal(qarnawiT6.diameter, 6);
var legacyBallMigrated = migrateSettings({
  ...DEFAULT_SETTINGS,
  machineProfiles: [
    {
      ...izzatFresh,
      tools: izzatFresh.tools.map(
        (t) => t.toolNumber === 6 ? { ...t, toolId: "TL-06-BALL6", name: "T6 Ball Nose \xD86mm", toolShape: "ball-nose" } : t
      )
    },
    {
      ...qarnawiFresh,
      id: "custom-t6-test",
      name: "Custom T6",
      tools: qarnawiFresh.tools.map(
        (t) => t.toolNumber === 6 ? { ...t, toolId: "MY-CUSTOM-BALL", name: "Custom Carving Ball", toolShape: "ball-nose" } : t
      )
    }
  ]
});
assert.equal(legacyBallMigrated.machineProfiles[0].tools.find((t) => t.toolNumber === 6)?.toolId, "TL-06-FLAT6");
assert.equal(legacyBallMigrated.machineProfiles[1].tools.find((t) => t.toolNumber === 6)?.toolId, "MY-CUSTOM-BALL");
assert.equal(findEnabled4mmFlatRouter(qarnawiFresh)?.toolNumber, 2);
assert.equal(findEnabled4mmFlatRouter(izzatFresh)?.toolNumber, 4);
assert.equal(findEnabled6mmFlatRouter(qarnawiFresh)?.toolNumber, 6);
assert.equal(findEnabled6mmFlatRouter(izzatFresh)?.toolNumber, 6);
assert.equal(qarnawiFresh.extensionDrillUnit?.enabled, false);
assert.equal(qarnawiFresh.extensionDrillUnit?.dustHose?.mode, "auto-plc");
assert.equal(qarnawiFresh.activeDrillToolNumber, 0);
assert.equal(MERGED_NC_FINDINGS.zeroM06Confirmed, true);
assert.equal(MERGED_NC_FINDINGS.drillBankObservation.toolCode, "T21");
var mixedPart = {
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
    { x1: 18, y1: 10, x2: 18, y2: 700, width: 6, kind: "back-groove" }
  ],
  cutouts: [{ id: "c1", shape: "rect", x: 150, y: 200, width: 80, height: 80 }]
};
var mixedSheet = {
  index: 0,
  sheetW: 1220,
  sheetH: 2440,
  thickness: 18,
  material: "plywood",
  placed: [
    { part: mixedPart, x: 50, y: 50, w: mixedPart.w, h: mixedPart.h, rotated: false },
    { part: { ...mixedPart, name: "Side Panel 2" }, x: 630, y: 50, w: mixedPart.w, h: mixedPart.h, rotated: false }
  ]
};
var res4 = resolveJobTooling(qarnawiFresh, 4.01, "auto-from-gap");
assert.equal(res4.cutTool?.toolNumber, 2);
assert.equal(res4.holeTool?.toolNumber, 2);
assert.equal(res4.drawerGrooveTool?.toolNumber, 2);
assert.equal(res4.linearGrooveTool?.toolNumber, 6, "linear slots default to T6 (6mm) per Rule 5");
assert.equal(res4.gapTooSmall, false);
var qarnawi4Profile = applyJobToolingToProfile(qarnawiFresh, res4);
var sheet4Only = {
  ...mixedSheet,
  placed: [
    {
      ...mixedSheet.placed[0],
      part: {
        ...mixedPart,
        grooves: [
          { x1: 20, y1: 12, x2: 200, y2: 17.7, width: 5.7, kind: "drawer" },
          { x1: 20, y1: 220, x2: 200, y2: 225, width: 5, kind: "back-groove" }
        ],
        cutouts: []
      }
    }
  ]
};
var sheetPaths4Only = generateCncSheetToolpaths(sheet4Only, qarnawi4Profile, 10, 8);
assert.equal(buildAtcPhaseSummary(sheetPaths4Only, qarnawi4Profile).toolChanges, 0, "4.01mm <=6mm-only job has 0 ATC changes");
var sheetPaths4 = generateCncSheetToolpaths(mixedSheet, qarnawi4Profile, 10, 8);
assert.deepEqual(
  buildAtcPhaseSummary(sheetPaths4, qarnawi4Profile).phases.map((p) => p.toolNumber),
  [6, 2],
  "4.01mm job with >6mm groove/cutout runs T6 internal ops first, then T2 holes/drawer grooves/outer cuts"
);
var res6 = resolveJobTooling(qarnawiFresh, 6.01, "auto-from-gap");
assert.equal(res6.holeTool?.toolNumber, 2, "holes default to T2 (4mm) on Qarnawi");
assert.equal(res6.drawerGrooveTool?.toolNumber, 2, "drawer grooves default to T2 (4mm) on Qarnawi");
assert.equal(res6.linearGrooveTool?.toolNumber, 6, "back/linear grooves default to T6 (6mm) when gap is 6.01mm");
assert.equal(res6.cutTool?.toolNumber, 6, "outer cuts default to T6 (6mm) when gap is 6.01mm");
assert.equal(res6.gapTooSmall, false);
var qarnawi6Profile = applyJobToolingToProfile(qarnawiFresh, res6);
var sheetPaths6 = generateCncSheetToolpaths(mixedSheet, qarnawi6Profile, 10, 8);
var phase6 = buildAtcPhaseSummary(sheetPaths6, qarnawi6Profile);
assert.equal(phase6.toolChanges, 1, "6.01mm job groups all T2 ops then 1 ATC change to T6");
assert.deepEqual(phase6.phases.map((p) => p.toolNumber), [2, 6], "Phase 1 is T2 (4mm) and Phase 2 is T6 (6mm)");
var gapWarn = resolveJobTooling(qarnawiFresh, 4.01, "force-6mm");
assert.equal(gapWarn.gapTooSmall, true);
var nc6 = generateCncSheetProgram(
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
    machineParkZ: 120
  }
);
assert.deepEqual(nc6.issues, [], "6.01mm two-phase sheet NC generates cleanly");
assert.equal(/\bM0?6\b/.test(nc6.program), false, "Syntec NC never emits M06");
assert.ok(nc6.program.indexOf("T2\n") < nc6.program.indexOf("T6\n"), "T2 runs before T6 in NC output");
var customOverrides = { holeToolNumber: 8, drawerGrooveToolNumber: 2, linearGrooveToolNumber: 16, cutToolNumber: 1 };
var resCustom = resolveJobTooling(qarnawiFresh, 6.01, "manual", customOverrides);
assert.equal(resCustom.holeTool?.toolNumber, 8);
assert.equal(resCustom.drawerGrooveTool?.toolNumber, 2);
assert.equal(resCustom.linearGrooveTool?.toolNumber, 16);
assert.equal(resCustom.cutTool?.toolNumber, 1);
var qarnawiAutoDrill = {
  ...qarnawiFresh,
  extensionDrillUnit: {
    ...qarnawiFresh.extensionDrillUnit,
    enabled: true,
    dustHose: {
      mode: "auto-plc",
      spindleOpenMCode: "M35",
      spindleCloseMCode: "M63",
      drillOpenMCode: "M33",
      drillCloseMCode: "M35",
      dwellSeconds: 1
    }
  }
};
var autoOps = recognizePartOperations(mixedPart, qarnawiAutoDrill, DEFAULT_SETTINGS);
var autoPtp = generatePointToPointProgram(
  mixedPart,
  autoOps,
  qarnawiAutoDrill,
  { safeZ: 70, origin: "bottom-left" },
  { workOffset: "G54", materialZZero: "bottom" }
);
assert.equal(autoPtp.program.includes("M63"), false, "auto-plc emits zero dust M-codes even if inputs hold text");
assert.equal(autoPtp.program.includes("M33"), false, "auto-plc emits zero dust M-codes");
assert.equal(autoPtp.program.includes("G04"), false, "auto-plc emits zero G04 dwell");
var qarnawiCustomDust = {
  ...qarnawiAutoDrill,
  extensionDrillUnit: {
    ...qarnawiAutoDrill.extensionDrillUnit,
    dustHose: { ...qarnawiAutoDrill.extensionDrillUnit.dustHose, mode: "custom-mcodes" }
  }
};
var customOps = recognizePartOperations(mixedPart, qarnawiCustomDust, DEFAULT_SETTINGS);
var customPtp = generatePointToPointProgram(
  mixedPart,
  customOps,
  qarnawiCustomDust,
  { safeZ: 70, origin: "bottom-left" },
  { workOffset: "G54", materialZZero: "bottom" }
);
assert.ok(customPtp.program.includes("M33"), "custom-mcodes emits drillOpenMCode");
assert.ok(customPtp.program.includes("M35"), "custom-mcodes emits drillCloseMCode/spindleOpenMCode");
assert.ok(customPtp.program.includes("G04 P1"), "custom-mcodes emits configured G04 dwell");
assert.equal(/\bM0?6\b/.test(customPtp.program), false, "custom dust PTP still never emits M06");
var stageOrderOf = (paths) => paths.map((p) => p.stage ?? p.kind);
var stageRank = (s) => s === "hole" ? 0 : s === "groove" ? 1 : s === "linear" ? 2 : s === "cutout" ? 3 : s === "profile" ? 4 : 1;
var stages4 = stageOrderOf(sheetPaths4Only);
for (let i = 1; i < stages4.length; i++) {
  assert.ok(
    stageRank(stages4[i]) >= stageRank(stages4[i - 1]),
    `4.01mm sheet violated stage order: ${stages4[i - 1]} before ${stages4[i]} (${stages4.join(",")})`
  );
}
var phase4Summary = buildAtcPhaseSummary(sheetPaths4Only, qarnawi4Profile);
assert.deepEqual(
  phase4Summary.phases[0]?.stages,
  ["Holes", "Grooves", "Linear", "Cut Parts"],
  "4.01mm single-tool phase summary lists exact machining stages in order"
);
var phase6Summary = buildAtcPhaseSummary(sheetPaths6, qarnawi6Profile);
assert.deepEqual(
  phase6Summary.phases.map((p) => ({ tn: p.toolNumber, stages: p.stages })),
  [
    { tn: 2, stages: ["Holes", "Grooves", "Linear"] },
    { tn: 6, stages: ["Cut Parts"] }
  ],
  "6.01mm two-phase summary reports exact stage order per ATC phase"
);
var hole49Part = {
  ...mixedPart,
  holes: [
    { x: 37, y: 100, dia: 4.9, depth: 12, kind: "shelf" },
    { x: 37, y: 200, dia: 4.9, depth: 12, kind: "shelf" }
  ]
};
var t6Ops = recognizePartOperations(hole49Part, qarnawi6Profile, DEFAULT_SETTINGS, void 0, {
  cutToolNumber: 6
});
var t6ToolNumbers = [...new Set(t6Ops.map((o) => o.toolNumber))].sort((a, b) => a - b);
assert.deepEqual(
  t6ToolNumbers,
  [2, 6],
  `Qarnawi T6 job must only use T2 and T6 (no T1/T8 leakage), got: ${t6ToolNumbers.join(",")}`
);
var ptpOrderedOut = generatePointToPointProgram(
  hole49Part,
  t6Ops,
  qarnawi6Profile,
  { safeZ: 70, origin: "bottom-left" },
  { workOffset: "G54", materialZZero: "bottom" }
);
assert.deepEqual(ptpOrderedOut.issues, [], "PTP T6 job generates cleanly");
var ptpRanks = ptpOrderedOut.paths.map(
  (p) => p.stage === "hole" || p.kind === "hole" ? 0 : p.stage === "groove" ? 1 : p.stage === "linear" ? 2 : p.stage === "cutout" || p.kind === "cutout" ? 3 : p.stage === "profile" || p.kind === "profile" ? 4 : 1
);
for (let i = 1; i < ptpRanks.length; i++) {
  assert.ok(
    ptpRanks[i] >= ptpRanks[i - 1],
    `PTP program violated stage order at index ${i}: ${ptpOrderedOut.paths.map((p) => `${p.id}:${p.stage ?? p.kind}`).join(", ")}`
  );
}
var tightMarginValidSheet = {
  index: 0,
  sheetW: 1220,
  sheetH: 2440,
  thickness: 18,
  material: "plywood",
  placed: [
    { part: { ...mixedPart, holes: [], grooves: [], cutouts: [] }, x: 10, y: 10, w: mixedPart.w, h: mixedPart.h, rotated: false }
  ]
};
var tightMarginOk = generateCncSheetProgram(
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
    machineParkZ: 120
  }
);
assert.deepEqual(tightMarginOk.issues, [], "Valid T6 sheet with sheetMargin=4 produces zero false stock-fit errors");
var overhangSheet = {
  index: 0,
  sheetW: 1220,
  sheetH: 2440,
  thickness: 18,
  material: "plywood",
  placed: [
    { part: { ...mixedPart, holes: [], grooves: [], cutouts: [] }, x: 0, y: 0, w: mixedPart.w, h: mixedPart.h, rotated: false }
  ]
};
var overhangOut = generateCncSheetProgram(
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
    machineParkZ: 120
  }
);
assert.ok(
  overhangOut.issues.some((m) => m.includes("overhangs the configured stock") && m.includes("Left") && m.includes("Bottom")),
  `Real sheet-edge overhang reports exact edges and mm, got: ${overhangOut.issues.join(" | ")}`
);
var drillWarningCheck = runCncValidation({
  mode: "point-to-point",
  profile: qarnawi6Profile,
  controller: "syntec-atc",
  parts: [hole49Part],
  selectedPartKeys: /* @__PURE__ */ new Set([partCanonicalKey(hole49Part)]),
  operationsByPart: /* @__PURE__ */ new Map([[partCanonicalKey(hole49Part), [
    {
      id: "d1",
      type: "drill-shelf",
      label: "Shelf Drill 1",
      enabled: true,
      toolNumber: 8,
      diameter: 4.9,
      depth: 15,
      stepDown: 15,
      feedRate: 2e3,
      plungeRate: 2400,
      spindleRpm: 6e3,
      geometry: { kind: "holes", holes: [{ x: 37, y: 100, dia: 4.9, depth: 15, kind: "shelf" }] }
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
      feedRate: 2e3,
      plungeRate: 2400,
      spindleRpm: 6e3,
      geometry: { kind: "holes", holes: [{ x: 37, y: 200, dia: 4.9, depth: 15, kind: "shelf" }] }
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
      feedRate: 9e3,
      plungeRate: 4500,
      spindleRpm: 15e3,
      geometry: { kind: "holes", holes: [{ x: 37, y: 300, dia: 4.9, depth: 15, kind: "shelf" }] }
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
      feedRate: 9e3,
      plungeRate: 4500,
      spindleRpm: 15e3,
      geometry: { kind: "holes", holes: [{ x: 37, y: 400, dia: 4.9, depth: 15, kind: "shelf" }] }
    }
  ]]]),
  activeSheet: null,
  unplacedCount: 0,
  safeZ: 70,
  materialZZero: "bottom",
  machineHomeX: 0,
  machineHomeY: 3050,
  machineParkZ: 120,
  hasGeneratedToolpaths: true,
  hasSimulated: true,
  plannedToolOrder: [2, 6]
});
var stepdownWarns = drillWarningCheck.warnings.filter((w) => w.code === "AGGRESSIVE_STEPDOWN");
assert.equal(stepdownWarns.length, 1, `Expected 0 drill stepdown warnings + 1 grouped router warning, got ${stepdownWarns.length}`);
assert.ok(
  stepdownWarns[0].title.includes("T2") && stepdownWarns[0].title.includes("2 operations"),
  `Router AGGRESSIVE_STEPDOWN warning groups duplicate occurrences, got: ${stepdownWarns[0].title}`
);
var multiToolWarn = drillWarningCheck.warnings.find((w) => w.code === "SYNTEC_MULTITOOL_UNVERIFIED");
assert.ok(multiToolWarn?.title.includes("T2 \u2192 T6"), `SYNTEC_MULTITOOL_UNVERIFIED must show runtime tool order T2 \u2192 T6, got: ${multiToolWarn?.title}`);
assert.equal(safeMarginForCutBit(4), 4.01, "4mm bit needs >= 4.01mm safe margin");
assert.equal(safeMarginForCutBit(6), 6.01, "6mm bit needs >= 6.01mm safe margin");
assert.equal(safeMarginForCutBit(8), 8.01, "8mm bit needs >= 8.01mm safe margin");
assert.equal(safeMarginForCutBit(10), 10.01, "10mm bit needs >= 10.01mm safe margin");
assert.equal(safeMarginForCutBit(12.7), 12.71, "12.7mm bit needs >= 12.71mm safe margin");
assert.equal(safeMarginForCutBit(19.05), 19.06, "19.05mm bit needs >= 19.06mm safe margin");
assert.equal(DEFAULT_SETTINGS.sheetMargin, 4.01, "default sheetMargin clears 4mm bit with 0.01mm cushion");
assert.equal(DEFAULT_SETTINGS.partClearance, 4.01, "default partClearance clears 4mm bit with 0.01mm cushion");
for (const tn of [2, 6, 3, 4, 13]) {
  const slot = qarnawiFresh.tools.find((t) => t.toolNumber === tn);
  const safeMargin = safeMarginForCutBit(slot.diameter);
  const bitSheet = {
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
        rotated: false
      }
    ]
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
      machineParkZ: 120
    }
  );
  assert.deepEqual(bitOut.issues, [], `T${tn} (\xD8${slot.diameter}mm) with safeMargin=${safeMargin}mm produces zero overhang errors`);
}
for (const preset of [createIzzat12ToolPreset(), createQarnawi20ToolPreset(), createSyntecE60VerifiedPreset()]) {
  for (const t of preset.tools.filter((x) => x.enabled && x.diameter > 0)) {
    assert.ok(t.feedRate >= MIN_CNC_FEED_RATE, `${preset.name} T${t.toolNumber} feed ${t.feedRate} < ${MIN_CNC_FEED_RATE}`);
    assert.ok(t.plungeRate >= MIN_CNC_PLUNGE_RATE, `${preset.name} T${t.toolNumber} plunge ${t.plungeRate} < ${MIN_CNC_PLUNGE_RATE}`);
  }
}
var slowSavedSettings = {
  ...DEFAULT_SETTINGS,
  machineProfiles: [
    {
      ...createQarnawi20ToolPreset(),
      minFeed9000Plunge5000MigratedV1: false,
      tools: createQarnawi20ToolPreset().tools.map(
        (t) => t.enabled && t.diameter > 0 ? { ...t, feedRate: 3e3, plungeRate: 1500 } : t
      )
    }
  ],
  activeMachineProfileId: QARNAWI_MACHINE_PROFILE_ID
};
var upgradedSlow = migrateSettings(slowSavedSettings).machineProfiles[0];
assert.ok(
  upgradedSlow.tools.filter((t) => t.enabled && t.diameter > 0).every((t) => t.feedRate >= MIN_CNC_FEED_RATE && t.plungeRate >= MIN_CNC_PLUNGE_RATE),
  "migrateSettings upgrades all enabled bits on saved profiles to >= 9000 feed / >= 5000 plunge"
);
var slowRuntimeProfile = {
  ...qarnawiFresh,
  feedRate: 2e3,
  plungeRate: 1200,
  tools: qarnawiFresh.tools.map((t) => t.enabled && t.diameter > 0 ? { ...t, feedRate: 2e3, plungeRate: 1200 } : t)
};
var clampedOps = recognizePartOperations(mixedPart, slowRuntimeProfile, DEFAULT_SETTINGS);
assert.ok(
  clampedOps.every((op) => op.feedRate >= MIN_CNC_FEED_RATE && op.plungeRate >= MIN_CNC_PLUNGE_RATE),
  "recognizePartOperations enforces >= 9000 feed and >= 5000 plunge for every operation type"
);
assert.equal(DEFAULT_SETTINGS.railHoleDiameter, 4, "DEFAULT_SETTINGS.railHoleDiameter must be 4mm");
assert.equal(migrateSettings({ ...DEFAULT_SETTINGS, railHoleDiameter: 4.02 }).railHoleDiameter, 4, "migrateSettings upgrades legacy 4.02mm rail hole diameter to 4mm");
assert.equal(migrateSettings({ ...DEFAULT_SETTINGS, railHoleDiameter: 5 }).railHoleDiameter, 5, "migrateSettings preserves explicit non-legacy rail hole diameter");
var t15Slot = qarnawiFresh.tools.find((t) => t.toolNumber === 15);
assert.equal(t15Slot?.kind, "drill", "T15 must be a drill slot");
assert.equal(t15Slot?.diameter, 35, "T15 must be \xD835mm hinge boring bit");
assert.equal(t15Slot?.enabled, true, "T15 must be enabled");
assert.equal(qarnawiFresh.tools.find((t) => t.toolNumber === 7)?.enabled, false, "T7 is spare once \xD835mm moves to T15");
var stuckSaved = {
  ...DEFAULT_SETTINGS,
  cncSimulation: {
    ...DEFAULT_SETTINGS.cncSimulation,
    tooling4635MigratedV1: false,
    cutBitMode: "manual",
    holeToolNumber: 6,
    drawerGrooveToolNumber: 6,
    linearGrooveToolNumber: 2,
    cutToolNumber: 6
  },
  machineProfiles: [
    {
      ...createQarnawi20ToolPreset(),
      hingeT15MigratedV1: false,
      tools: createQarnawi20ToolPreset().tools.map(
        (t) => t.toolNumber === 7 ? { ...t, enabled: true, kind: "drill", toolShape: "hinge-boring", diameter: 35 } : t.toolNumber === 15 ? { ...t, enabled: true, kind: "router", toolShape: "upcut", diameter: 3 } : t
      )
    }
  ]
};
var healed = migrateSettings(stuckSaved);
assert.equal(healed.cncSimulation.holeToolNumber, void 0, "stuck holeToolNumber=6 auto-resets to Auto");
assert.equal(healed.cncSimulation.drawerGrooveToolNumber, void 0, "stuck drawerGrooveToolNumber=6 auto-resets to Auto");
assert.equal(healed.cncSimulation.linearGrooveToolNumber, void 0, "stuck linearGrooveToolNumber=2 auto-resets to Auto");
assert.equal(healed.cncSimulation.cutToolNumber, void 0, "stuck cutToolNumber auto-resets to Auto");
assert.equal(healed.cncSimulation.cutBitMode, "auto-from-gap", "stuck manual cutBitMode resets to auto-from-gap");
assert.equal(healed.machineProfiles[0].tools.find((t) => t.toolNumber === 15)?.diameter, 35, "saved 20-tool profile migrates \xD835mm hinge bit to T15");
assert.equal(healed.machineProfiles[0].tools.find((t) => t.toolNumber === 7)?.enabled, false, "duplicate T7 \xD835mm slot disabled on 20-tool migration");
var intentionalOverride = migrateSettings({
  ...healed,
  cncSimulation: { ...healed.cncSimulation, holeToolNumber: 8 }
});
assert.equal(intentionalOverride.cncSimulation.holeToolNumber, 8, "subsequent intentional manual override persists after migration");
var allRulesPart = {
  ...mixedPart,
  name: "Mixed All Rules Panel",
  holes: [
    { x: 40, y: 40, dia: 4.02, depth: 12, kind: "shelf" },
    // <= 6mm -> T2 (4mm)
    { x: 40, y: 80, dia: 4.9, depth: 12, kind: "shelf" },
    // <= 6mm -> T2 (4mm)
    { x: 40, y: 120, dia: 4.9, depth: 12, kind: "slide" },
    // <= 6mm -> T2 (4mm)
    { x: 40, y: 160, dia: 6, depth: 18, kind: "through" },
    // <= 6mm -> T2 (4mm)
    { x: 40, y: 210, dia: 8, depth: 12, kind: "hinge-screw" },
    // >6 & <=12 (MDF hinge bore) -> T6 (6mm)
    { x: 40, y: 260, dia: 10, depth: 12, kind: "fitting" },
    // >6 & <=12 -> T6 (6mm)
    { x: 40, y: 340, dia: 35, depth: 12, kind: "hinge" }
    // Ø35mm hinge cup -> T15 (drill)
  ],
  grooves: [
    { x1: 20, y1: 12, x2: 200, y2: 17.7, width: 5.7, kind: "drawer" },
    // <= 6mm -> T2 (4mm)
    { x1: 20, y1: 290, x2: 200, y2: 295, width: 5, kind: "back-groove" },
    // <= 6mm -> T2 (4mm)
    { x1: 20, y1: 390, x2: 200, y2: 398, width: 8, kind: "back-groove" },
    // > 6mm -> T6 (6mm)
    { x1: 240, y1: 10, x2: 240, y2: 400, width: 18.5, kind: "slot" }
    // linear -> T6 (6mm)
  ],
  cutouts: [{ id: "c1", shape: "rect", x: 100, y: 150, width: 40, height: 30 }]
  // >6mm cutout -> T6 (6mm)
};
var qarnawiCut6 = { ...qarnawiFresh, activeCutToolNumber: 6 };
var opsCut6 = recognizePartOperations(allRulesPart, qarnawiCut6, DEFAULT_SETTINGS);
assert.equal(opsCut6.find((o) => o.label.includes("\xD84.02"))?.toolNumber, 2, "\xD84.02 hole -> T2 (4mm)");
assert.equal(opsCut6.find((o) => o.label.includes("Shelf Pin \xD84.9"))?.toolNumber, 2, "\xD84.9 shelf hole -> T2 (4mm)");
assert.equal(opsCut6.find((o) => o.label.includes("Through Bore \xD86"))?.toolNumber, 2, "\xD86 hole -> T2 (4mm)");
assert.equal(opsCut6.find((o) => o.label.includes("Hinge Screw \xD88"))?.toolNumber, 6, "\xD88 MDF hinge bore -> T6 (6mm)");
assert.equal(opsCut6.find((o) => o.label.includes("Fitting \xD810"))?.toolNumber, 6, "\xD810 hole -> T6 (6mm)");
assert.equal(opsCut6.find((o) => o.type === "drill-hinge")?.toolNumber, 15, "\xD835 hinge cup -> T15 (35mm drill)");
assert.equal(opsCut6.find((o) => o.label.includes("Drawer Groove"))?.toolNumber, 2, "5.7mm drawer groove -> T2 (4mm)");
assert.equal(opsCut6.find((o) => o.label.includes("Back Groove (5mm)"))?.toolNumber, 2, "5mm back groove -> T2 (4mm)");
assert.equal(opsCut6.find((o) => o.label.includes("Back Groove (8mm)"))?.toolNumber, 6, "8mm back groove -> T6 (6mm)");
assert.equal(opsCut6.find((o) => o.label.includes("Linear Slot (18.5mm)"))?.toolNumber, 6, "18.5mm linear slot -> T6 (6mm)");
assert.equal(opsCut6.find((o) => o.type === "cutout")?.toolNumber, 6, ">6mm cutout -> T6 (6mm)");
var allRulesSheet = {
  index: 0,
  sheetW: 1220,
  sheetH: 2440,
  thickness: 18,
  material: "plywood",
  placed: [{ part: allRulesPart, x: 10, y: 10, w: allRulesPart.w, h: allRulesPart.h, rotated: false }]
};
var allRulesNc = generateCncSheetProgram(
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
    machineParkZ: 120
  }
);
assert.deepEqual(allRulesNc.issues, [], "All 7 tooling rules on mixed sheet produce zero safety/post errors");
var allRulesPaths = generateCncSheetToolpaths(allRulesSheet, qarnawiCut6, 6.1, 8);
var phaseSummary = buildAtcPhaseSummary(allRulesPaths, qarnawiCut6);
assert.deepEqual(
  phaseSummary.phases.map((p) => p.toolNumber),
  [2, 15, 6],
  `Expected optimal T2 -> T15 -> T6 phase order (2 ATC changes), got: ${phaseSummary.phases.map((p) => `T${p.toolNumber}`).join(" -> ")}`
);
assert.ok(
  allRulesPaths.filter((p) => p.id.startsWith("part-0-hole-6")).every((p) => p.toolNumber === 15 && p.radius === 0),
  "\xD835mm hinge cup uses direct center-plunge drill cycle on T15"
);
assert.ok(
  allRulesPaths.filter((p) => p.kind === "profile").every((p) => p.toolNumber === 6),
  "Outer profile cuts run last with T6"
);
var syntec12 = { ...createIzzat12ToolPreset(), activeDrillToolNumber: 8, activeCutToolNumber: 6 };
var syntec12Paths = generateCncSheetToolpaths(allRulesSheet, syntec12, 6.1, 8);
var phase12 = buildAtcPhaseSummary(syntec12Paths, syntec12);
assert.deepEqual(
  phase12.phases.map((p) => p.toolNumber),
  [4, 7, 6],
  `12-tool fallback should sequence T4 -> T7 -> T6, got: ${phase12.phases.map((p) => `T${p.toolNumber}`).join(" -> ")}`
);
console.log("syntecPost.regression.test.ts: ALL PASSED");
