import assert from "node:assert/strict";
import { DEFAULT_SETTINGS } from "../src/lib/defaults";
import {
  ATC_CLAMP_HOLE_DIAMETER,
  QARNAWI_CLAMP_PILOT_DEPTH,
  QARNAWI_CLAMP_PILOT_DIAMETER,
  createIzzat12ToolPreset,
  createQarnawi20ToolPreset,
  isQarnawiProfile,
} from "../src/lib/atcTools";
import {
  buildQarnawiBottomClampHoles,
  generateCncSheetProgram,
  generateCncSheetToolpaths,
} from "../src/lib/gcode";
import type { Sheet } from "../src/lib/nesting";
import type { Part } from "../src/types";

function makeRectPart(name: string, w: number, h: number, thickness = 16.5, partNumber?: number): Part {
  return {
    id: `p-${name}`,
    cabName: "TestCab",
    name,
    w,
    h,
    thickness,
    qty: 1,
    material: "plywood",
    grain: "none",
    edge: { top: false, bottom: false, left: false, right: false },
    shape: "rect",
    outline: [],
    holes: [],
    grooves: [],
    partNumber,
  };
}

function makeSheet(placed: Sheet["placed"], thickness = 16.5): Sheet {
  return {
    index: 0,
    material: "plywood",
    thickness,
    sheetW: 1220,
    sheetH: 2440,
    placed,
    utilization: 0.4,
    usedArea: placed.reduce((s, p) => s + p.w * p.h, 0),
  };
}

const qarnawi = createQarnawi20ToolPreset();
const izzat = createIzzat12ToolPreset();
const margin = 10;

// 1. Default setting is OFF
assert.equal(DEFAULT_SETTINGS.qarnawiBottomClampHolesEnabled, false, "Toggle must default to OFF");
assert.equal(isQarnawiProfile(qarnawi), true);
assert.equal(isQarnawiProfile(izzat), false);

// 2. Narrow last-cut part (< 260mm) gets 2 holes centered outside bottom edge
const narrowSheet = makeSheet([
  { part: makeRectPart("FirstWide", 500, 300, 16.5, 1), x: 100, y: 100, w: 500, h: 300, rotated: false },
  { part: makeRectPart("LastNarrow", 200, 180, 16.5, 2), x: 300, y: 500, w: 200, h: 180, rotated: false },
]);
const narrowHoles = buildQarnawiBottomClampHoles(narrowSheet, qarnawi, margin, [0, 1], 5);
assert.equal(narrowHoles.length, 2, "Narrow last-cut part (<260mm) must get 2 clamp pilot holes");
for (const h of narrowHoles) {
  assert.equal(h.toolNumber, 2);
  assert.equal(h.diameter, QARNAWI_CLAMP_PILOT_DIAMETER);
  assert.equal(h.depth, QARNAWI_CLAMP_PILOT_DEPTH);
  assert.equal(h.markerDiameter, ATC_CLAMP_HOLE_DIAMETER);
  assert.equal(h.pilotMode, "t2-pilot");
  // Strictly below bottom edge of last-cut part (500 + 10 = 510) with marker radius 5mm clear
  assert.ok(h.y + 5 <= 510 - 2, `Clamp hole outer marker must stay outside bottom edge: y=${h.y}`);
  // Centered horizontally beneath part [310..510]
  assert.ok(h.x >= 310 + 5 && h.x <= 510 - 5, `Clamp hole x=${h.x} must be beneath last-cut part`);
}

// 3. Wide last-cut part (>= 260mm) gets 3 holes centered outside bottom edge
const wideSheet = makeSheet([
  { part: makeRectPart("FirstPart", 300, 300, 16.5, 1), x: 100, y: 100, w: 300, h: 300, rotated: false },
  { part: makeRectPart("LastWide", 450, 320, 16.5, 2), x: 300, y: 500, w: 450, h: 320, rotated: false },
]);
const wideHoles = buildQarnawiBottomClampHoles(wideSheet, qarnawi, margin, [0, 1], 5);
assert.equal(wideHoles.length, 3, "Wide last-cut part (>=260mm) must get 3 clamp pilot holes");
for (const h of wideHoles) {
  assert.ok(h.y + 5 <= 510 - 2, `Clamp hole marker must stay outside bottom edge: y=${h.y}`);
  assert.ok(h.x >= 310 + 5 && h.x <= 760 - 5, `Clamp hole x=${h.x} must be beneath last-cut part`);
}

// 4. Non-Mohammad (Izzat) profile never generates Qarnawi bottom clamp pilot holes
assert.deepEqual(buildQarnawiBottomClampHoles(wideSheet, izzat, margin, [0, 1], 5), []);

// 5. Blocked bottom margin (last-cut part sits flush at sheet bottom margin=10) returns [] safely
const tightBottomSheet = makeSheet([
  { part: makeRectPart("BottomFlush", 400, 300, 16.5, 1), x: 100, y: 0, w: 400, h: 300, rotated: false },
]);
assert.deepEqual(buildQarnawiBottomClampHoles(tightBottomSheet, qarnawi, margin, [0], 5), []);

// 6. Toolpaths preserve markerDiameter=10 and toolDiameter=4, G-code runs T2 direct plunge at Z11.5000 FIRST, no G2/G3, no T10, no M0
const toolpaths = generateCncSheetToolpaths(wideSheet, qarnawi, margin, 9, [0, 1], {}, wideHoles);
assert.equal(toolpaths[0].id, "sheet-screw-hole-1");
assert.equal(toolpaths[0].markerDiameter, 10);
assert.equal(toolpaths[0].toolDiameter, 4);
assert.equal(toolpaths[0].depth, 5);
assert.equal(toolpaths[0].toolNumber, 2);

const gcodeRes = generateCncSheetProgram(
  wideSheet,
  qarnawi,
  { stockWidth: 1220, stockHeight: 2440, stockThickness: 16.5, safeZ: 70, origin: "bottom-left", clamps: [] },
  {
    grooveDepth: 9,
    tabCount: 0,
    tabWidth: 8,
    tabThickness: 2,
    sheetMargin: margin,
    partOrder: [0, 1],
    screwHoles: wideHoles,
    requireClampHoles: false,
    screwHolePartClearance: 6.01,
    materialZZero: "bottom",
    useCannedDrill: true, // Even if enabled, clamp pilots MUST remain direct plunges
    exactStopG61: false,
  },
  0,
);
assert.deepEqual(gcodeRes.issues, [], `Unexpected G-code issues: ${gcodeRes.issues.join("; ")}`);
const lines = gcodeRes.program.split(/\r?\n/);

// Must start with T2, no T10, no M0, no G81/G83, no G2/G3 before first part profile
const firstToolIdx = lines.findIndex((l) => /^T\d+/.test(l));
assert.equal(lines[firstToolIdx], "T2", "First tool run must be T2");
assert.ok(!lines.some((l) => /^T10\b/.test(l)), "Must NOT emit T10 tool change");
assert.ok(!lines.some((l) => /^M0\b/.test(l)), "Must NOT emit M0 pause");
assert.ok(!lines.some((l) => /^G8[13]\b/.test(l)), "Must NOT emit canned drill cycle for clamp pilots");

const pilotLinesEnd = lines.findIndex((l) => l.includes("(profile: part-"));
assert.ok(pilotLinesEnd > 0, "Expected profile operations after clamp pilots");
const pilotSection = lines.slice(0, pilotLinesEnd);
assert.ok(!pilotSection.some((l) => /^G[23]\b/.test(l)), "Clamp pilot section must NOT emit G2/G3 clearing arcs");
const plungeMatches = pilotSection.filter((l) => /^G1 Z11\.5000 F\d+/.test(l));
assert.equal(plungeMatches.length, 3, `Expected 3 direct 5mm plunges to Z11.5000 on 16.5mm stock, got: ${plungeMatches.join(", ")}`);
const pilotComments = pilotSection.filter((l) => l.includes("(clamp-pilot:"));
assert.equal(pilotComments.length, 3, "Expected 3 clamp-pilot comments");

console.log("PASS: qarnawiBottomClampHoles.regression.test.ts");
