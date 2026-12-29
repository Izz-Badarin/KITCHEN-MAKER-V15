import assert from "node:assert/strict";
import { DEFAULT_SETTINGS } from "../src/lib/defaults";
import {
  ATC_CLAMP_HOLE_DIAMETER,
  QARNAWI_CLAMP_PILOT_DEPTH,
  QARNAWI_CLAMP_PILOT_DEPTH_BACK,
  QARNAWI_CLAMP_PILOT_DIAMETER,
  IZZAT_CLAMP_PILOT_DEPTH_MM,
  IZZAT_T5_DRILL_DIAMETER_MM,
  IZZAT_T5_DRILL_TOOL_NUMBER,
  clampPilotDepthForProfile,
  qarnawiClampPilotDepthForMaterial,
  createIzzat12ToolPreset,
  createQarnawi20ToolPreset,
  isQarnawiProfile,
} from "../src/lib/atcTools";
import {
  QARNAWI_CLAMP_MIN_CENTER_OFFSET,
  buildQarnawiBottomClampHoles,
  cncSheetDefaultStartNodes,
  cncSheetPartOrder,
  generateCncSheetProgram,
  generateCncSheetToolpaths,
  resolveQarnawiSheetClampHoles,
  resolveSheetClampHoles,
} from "../src/lib/gcode";
import {
  applyManualPlacementsToGroups,
  autoFitQarnawiClampSpaceForGroup,
  autoSpaceSheetPlacements,
  compareNestGroups,
  findFirstClearPlacementOnSheet,
  measureSheetMinPartGapMm,
  nestingMaterialSortRank,
  type NestGroup,
  type Sheet,
} from "../src/lib/nesting";
import { analyzeToolpathSafety } from "../src/lib/toolpathSafety";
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
  assert.equal(h.toolNumber, 4);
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
assert.deepEqual(buildQarnawiBottomClampHoles(tightBottomSheet, qarnawi, margin, [0], 5, { allowLeft: false }), []);

// 6. Toolpaths preserve markerDiameter=10 and toolDiameter=4, G-code runs T2 direct plunge at Z11.5000 FIRST, no G2/G3, no T10, no M0
const toolpaths = generateCncSheetToolpaths(wideSheet, qarnawi, margin, 9, [0, 1], {}, wideHoles);
assert.equal(toolpaths[0].id, "sheet-screw-hole-1");
assert.equal(toolpaths[0].markerDiameter, 10);
assert.equal(toolpaths[0].toolDiameter, 4);
assert.equal(toolpaths[0].depth, 5);
assert.equal(toolpaths[0].toolNumber, 4);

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
assert.equal(lines[firstToolIdx], "T4", "First tool run must be T4");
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

// 7. Holes center vertically inside the tallest unobstructed free band (never moving placed parts).
// With 7.5mm min clearance from Ø10mm outer edge (minDist=12.5mm from center):
// On wideSheet, FirstPart overlaps X=[310..410] and Y=[110..410], leaving [15..97.5] (82.5mm, mid=56.25)
// taller than [422.5..497.5] (75mm, mid=460), so holes center at y ≈ 56.25mm.
assert.equal(QARNAWI_CLAMP_MIN_CENTER_OFFSET, 12.5, "Minimum clamp center-to-part offset must be 12.5mm");
for (const h of wideHoles) {
  assert.ok(Math.abs(h.y - 56.25) <= 1, `Expected centered clamp pilot Y ≈ 56.25mm on wideSheet, got y=${h.y}`);
  // Must stay >= 12.5mm from center to ALL parts
  assert.ok(h.y + 12.5 <= 510 && (h.y + 12.5 <= 110 || h.y - 12.5 >= 410), `Expected >=12.5mm center offset to all parts, got y=${h.y}`);
}
assert.equal(wideSheet.placed[0].x, 100);
assert.equal(wideSheet.placed[0].y, 100);
assert.equal(wideSheet.placed[1].x, 300);
assert.equal(wideSheet.placed[1].y, 500);

// 7b. Completely unobstructed bottom margin centers right in the middle of [edgeSafe..maxY]
// bottomY = 510, edgeSafe = 15, maxY = 497.5 (510 - 5 radius - 7.5 minPartGap) -> midpoint = 256.25
const openSheet = makeSheet([
  { part: makeRectPart("LastWideOpen", 450, 320, 16.5, 1), x: 300, y: 500, w: 450, h: 320, rotated: false },
]);
const openHoles = buildQarnawiBottomClampHoles(openSheet, qarnawi, margin, [0], 5);
assert.equal(openHoles.length, 3, "Open-margin wide last-cut part must get 3 clamp pilot holes");
for (const h of openHoles) {
  assert.ok(Math.abs(h.y - 256.25) <= 1, `Expected centered clamp pilot Y ≈ 256.25mm on unobstructed sheet, got y=${h.y}`);
}

// 7c. Margin that leaves only 11mm center offset (<12.5mm required) safely returns no clamp holes
const tooCloseSheet = makeSheet([
  // bottomY = 16 + 10 = 26 -> maxY = 26 - 12.5 = 13.5 < edgeSafe(15)
  { part: makeRectPart("TooClose11mm", 450, 320, 16.5, 1), x: 300, y: 16, w: 450, h: 320, rotated: false },
]);
assert.deepEqual(buildQarnawiBottomClampHoles(tooCloseSheet, qarnawi, margin, [0], 5, { allowLeft: false }), [], "11mm center offset (<12.5mm) must be rejected");

// 7d. Veneer back sheets (>2mm) get 2mm plunge depth; 2mm veneer back is skipped
assert.equal(qarnawiClampPilotDepthForMaterial("back"), QARNAWI_CLAMP_PILOT_DEPTH_BACK);
assert.equal(qarnawiClampPilotDepthForMaterial("plywood"), QARNAWI_CLAMP_PILOT_DEPTH);
assert.equal(qarnawiClampPilotDepthForMaterial("mdf"), QARNAWI_CLAMP_PILOT_DEPTH);

const backSheet3mm: Sheet = {
  ...makeSheet(
    [{ part: { ...makeRectPart("BackPanel", 450, 320, 3, 1), material: "back" }, x: 300, y: 500, w: 450, h: 320, rotated: false }],
    3,
  ),
  material: "back",
};
const backHoles3mm = buildQarnawiBottomClampHoles(backSheet3mm, qarnawi, margin, [0], 5);
assert.equal(backHoles3mm.length, 3, "3mm veneer back sheet must get clamp pilot holes");
for (const h of backHoles3mm) {
  assert.equal(h.depth, 2, "Veneer back clamp pilot depth must be 2mm");
}
const backGcode = generateCncSheetProgram(
  backSheet3mm,
  qarnawi,
  { stockWidth: 1220, stockHeight: 2440, stockThickness: 3, safeZ: 70, origin: "bottom-left", clamps: [] },
  {
    grooveDepth: 1,
    tabCount: 0,
    tabWidth: 8,
    tabThickness: 1,
    sheetMargin: margin,
    partOrder: [0],
    screwHoles: backHoles3mm,
    requireClampHoles: false,
    screwHolePartClearance: 6.01,
    materialZZero: "bottom",
  },
  0,
);
assert.deepEqual(backGcode.issues, [], `Unexpected back G-code issues: ${backGcode.issues.join("; ")}`);
const backPlunges = backGcode.program.split(/\r?\n/).filter((l) => /^G1 Z1\.0000 F\d+/.test(l));
assert.equal(backPlunges.length, 3, `Expected 3 direct 2mm plunges to Z1.0000 on 3mm veneer back stock, got: ${backPlunges.join(", ")}`);

const backSheet2mm: Sheet = { ...backSheet3mm, thickness: 2 };
assert.deepEqual(buildQarnawiBottomClampHoles(backSheet2mm, qarnawi, margin, [0], 5), [], "2mm veneer back (not > 2mm) must be skipped");

// 8. When a neighbor part splits the bottom space, holes center in the tallest unobstructed sub-band
const splitSheet = makeSheet([
  // Blocks y=[150..250] (with margin=10 -> [160..260], inflated by minDist=12.5 -> [147.5..272.5])
  // Free bands in [15..497.5]: [15..147.5] (132.5mm) and [272.5..497.5] (225mm -> midpoint 385mm)
  { part: makeRectPart("Blocker", 450, 100, 16.5, 1), x: 300, y: 150, w: 450, h: 100, rotated: false },
  { part: makeRectPart("LastWideSplit", 450, 320, 16.5, 2), x: 300, y: 500, w: 450, h: 320, rotated: false },
]);
const splitHoles = buildQarnawiBottomClampHoles(splitSheet, qarnawi, margin, [0, 1], 5);
assert.equal(splitHoles.length, 3, "Split-margin wide last-cut part must still get 3 clamp pilot holes");
for (const h of splitHoles) {
  assert.ok(Math.abs(h.y - 385) <= 1, `Expected clamp pilot centered in tallest sub-band (≈385mm), got y=${h.y}`);
}

// 9. Canonical Nesting material order: Polyboard (plywood) -> MDF -> Veneer (back) -> glass
assert.deepEqual(
  (["glass", "back", "mdf", "plywood"] as const).slice().sort((a, b) => nestingMaterialSortRank(a) - nestingMaterialSortRank(b)),
  ["plywood", "mdf", "back", "glass"],
);
const unsortedGroups = [
  { material: "back" as const, thickness: 4, key: "back@4@def" },
  { material: "mdf" as const, thickness: 18, key: "mdf@18@def" },
  { material: "plywood" as const, thickness: 16.5, key: "plywood@16.5@def" },
  { material: "plywood" as const, thickness: 12, key: "plywood@12@def" },
];
assert.deepEqual(
  unsortedGroups.sort(compareNestGroups).map((g) => g.key),
  ["plywood@12@def", "plywood@16.5@def", "mdf@18@def", "back@4@def"],
);

// 10. Toggleable 1/3 XY cutting feed rate on the entire last-part outer profile (all profiles)
assert.equal(DEFAULT_SETTINGS.slowLastPartCutEnabled, true, "slowLastPartCutEnabled must default to ON");

const slowCutTool = qarnawi.tools.find((t) => t.enabled && t.toolNumber === (qarnawi.activeCutToolNumber || 4))!;
assert.ok(slowCutTool, "Expected enabled cut tool on Mohammad profile");
const expectedSlowFeed = Math.max(1, Math.round(slowCutTool.feedRate / 3));
const expectedNormalFeed = Math.round(slowCutTool.feedRate);

// 10a. OFF: no slow-feed comment, all profile cuts at full normal feed
const offRes = generateCncSheetProgram(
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
    screwHoles: [],
    requireClampHoles: false,
    screwHolePartClearance: 6.01,
    materialZZero: "bottom",
    slowLastPartCutEnabled: false,
  },
  0,
);
assert.ok(!offRes.program.includes("(last-part-slow-feed:"), "Must not slow last part when toggle is OFF");
const offProfileCuts = (offRes.moves ?? []).filter((m) => m.operationKind === "profile" && (m.kind === "cut" || m.kind === "ramp"));
assert.ok(offProfileCuts.length > 0 && offProfileCuts.every((m) => Math.abs(m.feedRate - slowCutTool.feedRate) < 1e-3));

// 10b. ON (Mohammad / Syntec): part 1 normal, part 2 ENTIRE profile (all passes) at 1/3 XY feed, plunge unchanged, same bit
const onRes = generateCncSheetProgram(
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
    screwHoles: [],
    requireClampHoles: false,
    screwHolePartClearance: 6.01,
    materialZZero: "bottom",
    slowLastPartCutEnabled: true,
  },
  0,
);
assert.deepEqual(onRes.issues, [], `Unexpected G-code issues with slowLastPartCutEnabled: ${onRes.issues.join("; ")}`);
assert.ok(onRes.program.includes(`(last-part-slow-feed: F${expectedSlowFeed})`), "Must annotate slowed last-part feed");
const onToolChanges = onRes.program.split(/\r?\n/).filter((l) => /^T\d+$/.test(l.trim()));
assert.equal(onToolChanges.length, 1, "Slow last-part cut must reuse the exact same bit with no extra tool change");

const p1Cuts = (onRes.moves ?? []).filter((m) => m.operationId === "part-1-part-profile" && (m.kind === "cut" || m.kind === "ramp"));
const p2Cuts = (onRes.moves ?? []).filter((m) => m.operationId === "part-2-part-profile" && (m.kind === "cut" || m.kind === "ramp"));
const p2Plunges = (onRes.moves ?? []).filter((m) => m.operationId === "part-2-part-profile" && m.kind === "plunge");
assert.ok(p1Cuts.length > 0 && p1Cuts.every((m) => Math.abs(m.feedRate - expectedNormalFeed) < 1e-3), "Non-last part must stay at normal feed");
assert.ok(p2Cuts.length > 0 && p2Cuts.every((m) => Math.abs(m.feedRate - expectedSlowFeed) < 1e-3), "Every pass & ramp of last part must run at 1/3 feed");
assert.ok(p2Plunges.length > 0 && p2Plunges.every((m) => Math.abs(m.feedRate - slowCutTool.plungeRate) < 1e-3), "Plunge rate on last part must remain unchanged");

// 10c. Reversing partOrder moves the 1/3 slowdown to part-1-part-profile and restores part-2 to normal feed
const revRes = generateCncSheetProgram(
  wideSheet,
  qarnawi,
  { stockWidth: 1220, stockHeight: 2440, stockThickness: 16.5, safeZ: 70, origin: "bottom-left", clamps: [] },
  {
    grooveDepth: 9,
    tabCount: 0,
    tabWidth: 8,
    tabThickness: 2,
    sheetMargin: margin,
    partOrder: [1, 0],
    screwHoles: [],
    requireClampHoles: false,
    screwHolePartClearance: 6.01,
    materialZZero: "bottom",
    slowLastPartCutEnabled: true,
  },
  0,
);
const revP1Cuts = (revRes.moves ?? []).filter((m) => m.operationId === "part-1-part-profile" && (m.kind === "cut" || m.kind === "ramp"));
const revP2Cuts = (revRes.moves ?? []).filter((m) => m.operationId === "part-2-part-profile" && (m.kind === "cut" || m.kind === "ramp"));
assert.ok(revP1Cuts.length > 0 && revP1Cuts.every((m) => Math.abs(m.feedRate - expectedSlowFeed) < 1e-3), "Reversed last part (part 1) must slow to 1/3 feed");
assert.ok(revP2Cuts.length > 0 && revP2Cuts.every((m) => Math.abs(m.feedRate - expectedNormalFeed) < 1e-3), "Reversed non-last part (part 2) must stay at normal feed");

// 10d. Non-Mohammad profile (Izzat) also supports slowLastPartCutEnabled
const izzatCutTool = izzat.tools.find((t) => t.enabled && t.toolNumber === (izzat.activeCutToolNumber || 4))!;
const izzatSlowFeed = Math.max(1, Math.round(izzatCutTool.feedRate / 3));
const izzatRes = generateCncSheetProgram(
  wideSheet,
  izzat,
  { stockWidth: 1220, stockHeight: 2440, stockThickness: 16.5, safeZ: 70, origin: "bottom-left", clamps: [] },
  {
    grooveDepth: 9,
    tabCount: 0,
    tabWidth: 8,
    tabThickness: 2,
    sheetMargin: margin,
    partOrder: [0, 1],
    screwHoles: [],
    requireClampHoles: false,
    screwHolePartClearance: 6.01,
    materialZZero: "bottom",
    slowLastPartCutEnabled: true,
  },
  0,
);
const izzatP2Cuts = (izzatRes.moves ?? []).filter((m) => m.operationId === "part-2-part-profile" && (m.kind === "cut" || m.kind === "ramp"));
assert.ok(izzatP2Cuts.length > 0 && izzatP2Cuts.every((m) => Math.abs(m.feedRate - izzatSlowFeed) < 1e-3), "Izzat profile must also apply 1/3 feed to last-part profile");

// 11. Exact gap == bit diameter (6.00mm with Ø6mm bit) is allowed; strictly smaller (5.90mm) is still blocked
const qarnawi6Profile = {
  ...qarnawi,
  activeCutToolNumber: 6,
  tools: qarnawi.tools.map((t) => (t.toolNumber === 6 ? { ...t, enabled: true, diameter: 6 } : t)),
};
const gapExact6Sheet = makeSheet([
  { part: makeRectPart("Left6", 300, 300, 16.5, 1), x: 10, y: 10, w: 300, h: 300, rotated: false },
  { part: makeRectPart("Right6", 300, 300, 16.5, 2), x: 316, y: 10, w: 300, h: 300, rotated: false },
]);
const gapExact6Res = generateCncSheetProgram(
  gapExact6Sheet,
  qarnawi6Profile,
  { stockWidth: 1220, stockHeight: 2440, stockThickness: 16.5, safeZ: 70, origin: "bottom-left", clamps: [] },
  {
    grooveDepth: 9,
    tabCount: 0,
    tabWidth: 8,
    tabThickness: 2,
    sheetMargin: margin,
    partOrder: [0, 1],
    screwHoles: [],
    requireClampHoles: false,
    screwHolePartClearance: 6,
    materialZZero: "bottom",
  },
  0,
);
assert.deepEqual(gapExact6Res.issues, [], `Exact 6.00mm gap with Ø6mm bit should pass, got: ${gapExact6Res.issues.join("; ")}`);

const gapTooSmallSheet = makeSheet([
  { part: makeRectPart("LeftSmall", 300, 300, 16.5, 1), x: 10, y: 10, w: 300, h: 300, rotated: false },
  { part: makeRectPart("RightSmall", 300, 300, 16.5, 2), x: 315.9, y: 10, w: 300, h: 300, rotated: false },
]);
const gapTooSmallRes = generateCncSheetProgram(
  gapTooSmallSheet,
  qarnawi6Profile,
  { stockWidth: 1220, stockHeight: 2440, stockThickness: 16.5, safeZ: 70, origin: "bottom-left", clamps: [] },
  {
    grooveDepth: 9,
    tabCount: 0,
    tabWidth: 8,
    tabThickness: 2,
    sheetMargin: margin,
    partOrder: [0, 1],
    screwHoles: [],
    requireClampHoles: false,
    screwHolePartClearance: 6,
    materialZZero: "bottom",
  },
  0,
);
assert.ok(gapTooSmallRes.issues.length > 0, "5.90mm gap with Ø6mm bit must remain blocked");

// 12. Auto-fit clamp holes across 4 Polyboard sheets (zero extra sheets),
//     minimal 25mm bottom band, same-sheet reordering, and last-sheet left-edge clamp holes + start node snap.
const qarnawiAutoFitSettings = {
  ...DEFAULT_SETTINGS,
  sheetMargin: margin,
  qarnawiBottomClampHolesEnabled: true,
  activeMachineProfileId: qarnawi.id,
  machineProfiles: [qarnawi],
};

// Sheet 1: packed tight at y=0 (10mm from edge) with top slack -> must shift UP by exactly 15mm (25mm bottom band).
const autoSheet1 = makeSheet([
  { part: makeRectPart("S1_Big", 900, 1200, 16.5, 1), x: 0, y: 0, w: 900, h: 1200, rotated: false },
  { part: makeRectPart("S1_Last", 500, 600, 16.5, 2), x: 0, y: 1210, w: 500, h: 600, rotated: false },
]);
autoSheet1.index = 0;

// Sheet 2: default last part sits tightly next to S2_Left (6mm gap) at y=0, shifts up 15mm to open a 25mm bottom band.
const autoSheet2 = makeSheet([
  { part: makeRectPart("S2_Left", 500, 900, 16.5, 1), x: 0, y: 0, w: 500, h: 900, rotated: false },
  { part: makeRectPart("S2_Last", 500, 900, 16.5, 2), x: 506, y: 0, w: 500, h: 900, rotated: false },
]);
autoSheet2.index = 1;

// Sheet 3: full-height anchor prevents upward shift; S3_FreeBottom (index 1) has a 25mm bottom band,
// and S3_LastBlocked (index 2) sits to the right with slack to open a 30mm left-edge band directly beside itself.
const autoSheet3 = makeSheet([
  { part: makeRectPart("S3_TallAnchor", 200, 2420, 16.5, 1), x: 0, y: 0, w: 200, h: 2420, rotated: false },
  { part: makeRectPart("S3_FreeBottom", 500, 900, 16.5, 2), x: 220, y: 15, w: 500, h: 900, rotated: false },
  { part: makeRectPart("S3_LastBlocked", 420, 900, 16.5, 3), x: 726, y: 0, w: 420, h: 900, rotated: false },
]);
autoSheet3.index = 2;

// Sheet 4 (last sheet): spans almost full sheet height (only 10mm bottom + 10mm top, no upward shift),
// has free horizontal space on the left once shifted right -> must get LEFT-edge clamp holes + start node snapped near them.
const autoSheet4 = makeSheet([
  { part: makeRectPart("S4_Tall", 800, 2420, 16.5, 1), x: 0, y: 0, w: 800, h: 2420, rotated: false },
]);
autoSheet4.index = 3;

const fourSheets = [autoSheet1, autoSheet2, autoSheet3, autoSheet4];
autoFitQarnawiClampSpaceForGroup(fourSheets, qarnawiAutoFitSettings);

assert.equal(fourSheets.length, 4, "Clamp auto-fit must never add extra sheets");
assert.equal(autoSheet1.isLastSheetInGroup, false);
assert.equal(autoSheet4.isLastSheetInGroup, true);

for (let i = 0; i < fourSheets.length; i++) {
  const s = fourSheets[i];
  const order = cncSheetPartOrder(s, [], margin);
  const holes = buildQarnawiBottomClampHoles(s, qarnawi, margin, order, 5);
  assert.ok(holes.length >= 2, `Expected sheet ${i + 1} of 4 to have clamp pilot holes, got ${holes.length}`);
}

// Verify minimal 27.5mm bottom shift on Sheet 2 (bottomY = y + margin = 27.5mm, leaving maximum top slack).
assert.equal(
  autoSheet2.placed[1].y + margin,
  27.5,
  `Expected Sheet 2 to shift up only to 27.5mm bottom band, got ${autoSheet2.placed[1].y + margin}`,
);

// Verify Sheet 3 opened a direct left-edge band beside S3_LastBlocked (local shift, keeping S3_TallAnchor & S3_FreeBottom put).
assert.equal(autoSheet3.qarnawiClampSide, "left", "Expected Sheet 3 to open direct left-edge band for S3_LastBlocked");
assert.equal(autoSheet3.placed[0].x, 0, "Expected unrelated S3_TallAnchor to stay locked in place");
assert.equal(autoSheet3.placed[1].x, 220, "Expected left neighbor S3_FreeBottom to stay locked in place");
assert.ok(
  autoSheet3.placed[2].x - (autoSheet3.placed[1].x + autoSheet3.placed[1].w) >= 29.9,
  `Expected >=30mm direct gap between S3_FreeBottom and S3_LastBlocked, got ${autoSheet3.placed[2].x - (autoSheet3.placed[1].x + autoSheet3.placed[1].w)}`,
);

// Verify Sheet 4 (last sheet) used LEFT-edge clamp holes and snapped start cut node to left edge near them.
assert.equal(autoSheet4.qarnawiClampSide, "left", "Expected last sheet with full height to use left-edge clamp holes");
const s4Order = cncSheetPartOrder(autoSheet4, [], margin);
const s4Holes = buildQarnawiBottomClampHoles(autoSheet4, qarnawi, margin, s4Order, 5);
assert.ok(s4Holes.every((h) => h.side === "left"), "Expected all Sheet 4 clamp holes to be on the left side");
const s4Starts = cncSheetDefaultStartNodes(autoSheet4, qarnawi, margin, s4Order, s4Holes);
const s4Toolpaths = generateCncSheetToolpaths(autoSheet4, qarnawi, margin, 9, s4Order, s4Starts, s4Holes);
const s4Profile = s4Toolpaths.find((tp) => tp.kind === "profile" && tp.points?.length);
assert.ok(s4Profile?.points?.length, "Expected Sheet 4 profile toolpath");
const s4Entry = s4Profile!.points![0];
const s4LeftEdgeX = autoSheet4.placed[0].x + margin;
assert.ok(
  s4Entry[0] <= s4LeftEdgeX + 1e-3 && s4Entry[0] >= s4LeftEdgeX - 5,
  `Expected Sheet 4 start cut point on left edge (${s4LeftEdgeX} minus bit radius), got (${s4Entry[0]}, ${s4Entry[1]})`,
);
const s4HoleAvgY = s4Holes.reduce((acc, h) => acc + h.y, 0) / s4Holes.length;
assert.ok(
  Math.abs(s4Entry[1] - s4HoleAvgY) < 150,
  `Expected Sheet 4 start cut point Y (${s4Entry[1]}) near left clamp holes midpoint (${s4HoleAvgY})`,
);

// 13. Direct corridor rejection, local-cluster right shift (30mm target + 25mm fallback), and vertical swap.
// 13a. Direct corridor check: blocker strictly between upper part and bottom margin must prevent indirect bottom holes.
const corridorBlockedSheet = makeSheet([
  { part: makeRectPart("LowerFull", 1180, 1000, 16.5, 1), x: 0, y: 15, w: 1180, h: 1000, rotated: false },
  { part: makeRectPart("UpperPart", 600, 1000, 16.5, 2), x: 200, y: 1025, w: 600, h: 1000, rotated: false },
]);
const indirectHoles = buildQarnawiBottomClampHoles(corridorBlockedSheet, qarnawi, margin, [0, 1], 5, { allowLeft: false });
assert.equal(indirectHoles.length, 0, "Bottom clamp holes must NOT be placed behind an intervening lower part");

// 13b. Sheet 3 style local-cluster right shift: unrelated part pinned to right edge in lower row,
// while last-cut part + its immediate right neighbor have slack in upper row -> cluster shifts right 20mm (30mm left band).
const localClusterSheet = makeSheet([
  { part: makeRectPart("PinnedLower", 1190, 800, 16.5, 1), x: 0, y: 0, w: 1190, h: 800, rotated: false },
  { part: makeRectPart("FullHeightCap", 10, 2420, 16.5, 2), x: 1190, y: 0, w: 10, h: 2420, rotated: false },
  { part: makeRectPart("ClusterRight", 450, 900, 16.5, 3), x: 410, y: 806, w: 450, h: 900, rotated: false },
  { part: makeRectPart("ClusterLast", 400, 900, 16.5, 4), x: 0, y: 806, w: 400, h: 900, rotated: false },
]);
localClusterSheet.isLastSheetInGroup = false; // Explicitly non-last sheet!
autoFitQarnawiClampSpaceForGroup([localClusterSheet, autoSheet4], qarnawiAutoFitSettings);
assert.equal(localClusterSheet.placed[0].x, 0, "Pinned lower part must NOT move during local cluster shift");
assert.equal(localClusterSheet.placed[1].x, 1190, "Unrelated right-edge cap must NOT move during local cluster shift");
assert.equal(localClusterSheet.qarnawiClampSide, "left", "Expected non-last sheet local cluster shift to use left side");
assert.equal(localClusterSheet.placed[3].x + margin, 30, `Expected 30mm left-edge band, got ${localClusterSheet.placed[3].x + margin}`);
assert.equal(localClusterSheet.placed[2].x, 430, "Expected immediate right neighbor to shift right by exact same 20mm");
const lcOrder = cncSheetPartOrder(localClusterSheet, [], margin);
const lcHoles = buildQarnawiBottomClampHoles(localClusterSheet, qarnawi, margin, lcOrder, 5);
assert.ok(lcHoles.length >= 2 && lcHoles.every((h) => h.side === "left"), "Expected direct left-edge holes after local cluster shift");
const lcStarts = cncSheetDefaultStartNodes(localClusterSheet, qarnawi, margin, lcOrder, lcHoles);
const lcTp = generateCncSheetToolpaths(localClusterSheet, qarnawi, margin, 9, lcOrder, lcStarts, lcHoles);
const lcLastProfile = lcTp.find((tp) => tp.kind === "profile" && tp.id.startsWith("part-4-"));
assert.ok(lcLastProfile?.points?.length, "Expected ClusterLast profile toolpath");
assert.ok(
  lcLastProfile!.points![0][0] <= localClusterSheet.placed[3].x + margin + 1e-3,
  "Expected ClusterLast start cut point on its left edge near the clamp holes",
);

// 13c. 27.5mm minimum fallback when right slack only permits 28mm left band (less than 30mm target).
const fallback28Sheet = makeSheet([
  { part: makeRectPart("TightCap", 10, 2420, 16.5, 1), x: 1190, y: 0, w: 10, h: 2420, rotated: false },
  { part: makeRectPart("TightLast", 1168, 2420, 16.5, 2), x: 0, y: 0, w: 1168, h: 2420, rotated: false },
]);
autoFitQarnawiClampSpaceForGroup([fallback28Sheet, autoSheet4], qarnawiAutoFitSettings);
assert.equal(fallback28Sheet.qarnawiClampSide, "left", "Expected 28mm band fallback to succeed on left side");
assert.ok(
  fallback28Sheet.placed[1].x + margin >= 27.5 && fallback28Sheet.placed[1].x + margin < 30,
  `Expected left-edge band between 27.5mm min and 30mm target, got ${fallback28Sheet.placed[1].x + margin}`,
);

// 13d. Sheet 2 style vertical swap: bottom row is pinned tightly against right edge (zero shift room),
// while the part directly above in the upper row has open space to the left -> swaps vertically & clamps on left!
const swapSheet = makeSheet([
  { part: makeRectPart("BottomRightPin", 790, 1200, 16.5, 1), x: 410, y: 0, w: 790, h: 1200, rotated: false },
  { part: makeRectPart("UpperPart", 400, 1210, 16.5, 2), x: 0, y: 1210, w: 400, h: 1210, rotated: false },
  { part: makeRectPart("SwapLast", 400, 1200, 16.5, 3), x: 0, y: 0, w: 400, h: 1200, rotated: false },
]);
autoFitQarnawiClampSpaceForGroup([swapSheet, autoSheet4], qarnawiAutoFitSettings);
assert.equal(swapSheet.qarnawiClampSide, "left", "Expected vertical swap sheet to get left-edge clamp holes");
assert.ok(swapSheet.placed[2].y > swapSheet.placed[1].y, "Expected SwapLast to swap vertically above UpperPart");
const swOrder = cncSheetPartOrder(swapSheet, [], margin);
const swHoles = buildQarnawiBottomClampHoles(swapSheet, qarnawi, margin, swOrder, 5);
assert.ok(swHoles.length >= 2 && swHoles.every((h) => h.side === "left"), "Expected direct left-edge clamp holes after vertical swap");

// 14. Manual clamp-hole overrides: warn on <12.5mm center offset, allow G-code export, and respect empty [] delete-all.
const manualCloseHoles = resolveQarnawiSheetClampHoles(
  wideSheet,
  qarnawi,
  margin,
  [0, 1],
  5,
  // Part 2 bottom edge is 510 -> y=500 is only 10mm from center (<12.5mm)
  [{ x: 400, y: 500, side: "bottom" }],
);
assert.equal(manualCloseHoles.length, 1);
assert.equal(manualCloseHoles[0].manual, true);
assert.ok(manualCloseHoles[0].warnCloseMm !== undefined && manualCloseHoles[0].warnCloseMm < 12.5, "Manual hole <12.5mm must flag warnCloseMm");

const manualCloseGcode = generateCncSheetProgram(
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
    screwHoles: manualCloseHoles,
    requireClampHoles: false,
    screwHolePartClearance: 6.01,
    materialZZero: "bottom",
  },
  0,
);
assert.deepEqual(manualCloseGcode.issues, [], `Manual <12.5mm clamp override must NOT block G-code export, got: ${manualCloseGcode.issues.join("; ")}`);

const manualEmptyHoles = resolveQarnawiSheetClampHoles(wideSheet, qarnawi, margin, [0, 1], 5, []);
assert.deepEqual(manualEmptyHoles, [], "Empty manual clamp override [] must return [] (all holes deleted)");

// 15. autoSpaceSheetPlacements expands a 4.01mm gap sheet to >= 6.01mm for "Set gap to 6.01mm"
const tight4Sheet = makeSheet([
  { part: makeRectPart("PartA", 300, 300, 16.5, 1), x: 10, y: 10, w: 300, h: 300, rotated: false },
  { part: makeRectPart("PartB", 300, 300, 16.5, 2), x: 314.01, y: 10, w: 300, h: 300, rotated: false },
]);
const spacedRes = autoSpaceSheetPlacements(tight4Sheet, {
  baseMargin: margin,
  clearance: 6.01,
  bitDiameter: 6,
  origin: "bottom-left",
  clampAxis: "X",
  enforceSheetBounds: true,
});
assert.equal(spacedRes.allClear, true, "autoSpaceSheetPlacements must resolve 4.01mm gap to 6.01mm cleanly");
assert.ok(spacedRes.movedCount >= 1, "Expected at least one part to move");
const measuredSpacedGap = measureSheetMinPartGapMm(spacedRes.placed);
assert.ok(measuredSpacedGap !== null && measuredSpacedGap >= 6.009, `Expected >= 6.01mm gap after auto-space, got ${measuredSpacedGap}`);

// 16. autoEnabled: false skips auto holes, yet manual holes still resolve & emit in G-code for Mohammad (and never for Izzat)
const autoOffNoManual = resolveQarnawiSheetClampHoles(wideSheet, qarnawi, margin, [0, 1], 5, undefined, { autoEnabled: false });
assert.deepEqual(autoOffNoManual, [], "When autoEnabled is false and no manual holes exist, must return []");

const autoOffWithManual = resolveQarnawiSheetClampHoles(
  wideSheet,
  qarnawi,
  margin,
  [0, 1],
  5,
  [{ x: 400, y: 250, side: "bottom" }],
  { autoEnabled: false },
);
assert.equal(autoOffWithManual.length, 1, "Manual hole must resolve even when autoEnabled is false");
assert.equal(autoOffWithManual[0].manual, true);
assert.equal(autoOffWithManual[0].toolNumber, 4);
const autoOffGcode = generateCncSheetProgram(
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
    screwHoles: autoOffWithManual,
    requireClampHoles: false,
    screwHolePartClearance: 6.01,
    materialZZero: "bottom",
  },
  0,
);
assert.deepEqual(autoOffGcode.issues, [], `Manual hole G-code with auto toggle off must pass, got: ${autoOffGcode.issues.join("; ")}`);
assert.ok(autoOffGcode.program.includes("(clamp-pilot:"), "Manual hole must emit T2 clamp-pilot plunge even when auto toggle is off");

const izzatManualAttempt = resolveQarnawiSheetClampHoles(
  wideSheet,
  izzat,
  margin,
  [0, 1],
  5,
  [{ x: 400, y: 250, side: "bottom" }],
  { autoEnabled: false },
);
assert.deepEqual(izzatManualAttempt, [], "Non-Mohammad profile must never emit Qarnawi clamp pilot holes");

// 17. Toolpath safety analyzer must NOT flag T2 clamp-pilot holes as colliding with themselves,
//     while real profile cuts hitting a clamp screw and overlapping clamp holes STILL trigger blocking errors.
const pilotSafety = analyzeToolpathSafety({
  moves: gcodeRes.moves ?? [],
  sheetW: wideSheet.sheetW,
  sheetH: wideSheet.sheetH,
  thickness: wideSheet.thickness,
  margin,
  safeZ: 70,
  toolDiameter: 6,
  screwHoles: wideHoles,
});
const pilotClampErrors = pilotSafety.findings.filter((f) => f.kind === "clamp" && f.severity === "error");
assert.equal(
  pilotClampErrors.length,
  0,
  `Clamp-pilot drill moves must not self-collide in toolpathSafety, got: ${pilotClampErrors.map((f) => f.message).join("; ")}`,
);

const hitHole = wideHoles[0];
const realHitSafety = analyzeToolpathSafety({
  moves: [
    {
      lineNumber: 1,
      kind: "cut",
      operationKind: "profile",
      operationId: "part-1-part-profile",
      toolNumber: 4,
      toolDiameter: 6,
      passNumber: 1,
      totalPasses: 1,
      from: [hitHole.x - 40, hitHole.y, -5],
      to: [hitHole.x + 40, hitHole.y, -5],
      feedRate: 6000,
      distanceMm: 80,
    },
  ],
  sheetW: wideSheet.sheetW,
  sheetH: wideSheet.sheetH,
  thickness: wideSheet.thickness,
  margin,
  safeZ: 70,
  toolDiameter: 6,
  screwHoles: wideHoles,
});
assert.ok(
  realHitSafety.findings.some((f) => f.kind === "clamp" && f.severity === "error"),
  "Real profile cut through a clamp screw must still trigger a blocking clamp collision error",
);

const overlapSafety = analyzeToolpathSafety({
  moves: [
    {
      lineNumber: 1,
      kind: "plunge",
      operationKind: "hole",
      operationId: "sheet-screw-hole-1",
      toolNumber: 2,
      toolDiameter: 4,
      passNumber: 1,
      totalPasses: 1,
      from: [200, 200, 0],
      to: [200, 200, -5],
      feedRate: 1500,
      distanceMm: 5,
    },
  ],
  sheetW: wideSheet.sheetW,
  sheetH: wideSheet.sheetH,
  thickness: wideSheet.thickness,
  margin,
  safeZ: 70,
  toolDiameter: 6,
  screwHoles: [
    { x: 200, y: 200, diameter: 4, depth: 5 },
    { x: 201, y: 200, diameter: 4, depth: 5 },
  ],
});
assert.ok(
  overlapSafety.findings.some((f) => f.kind === "clamp" && f.severity === "error"),
  "Overlapping clamp hole drilling into a neighbor clamp hole must still trigger a blocking clamp collision error",
);

// 18. Izzat clamp pilot holes: T5 (Ø4.9mm drill) at fixed 3mm depth in ALL materials,
//     merged into ONE contiguous T5 ATC phase with zero repeated-tool errors.
assert.equal(clampPilotDepthForProfile(izzat, "plywood"), IZZAT_CLAMP_PILOT_DEPTH_MM);
assert.equal(clampPilotDepthForProfile(izzat, "mdf"), IZZAT_CLAMP_PILOT_DEPTH_MM);
assert.equal(clampPilotDepthForProfile(izzat, "back"), IZZAT_CLAMP_PILOT_DEPTH_MM);
assert.equal(IZZAT_CLAMP_PILOT_DEPTH_MM, 3);

for (const mat of ["plywood", "mdf", "back"] as const) {
  const matSheet: Sheet = { ...wideSheet, material: mat, thickness: mat === "back" ? 6 : 18 };
  const izzatHoles = resolveSheetClampHoles(
    matSheet,
    izzat,
    margin,
    [0, 1],
    5,
    [{ x: 400, y: 20, side: "bottom" }],
    { autoEnabled: false },
  );
  assert.equal(izzatHoles.length, 1, `Expected 1 manual T5 clamp hole on ${mat}`);
  assert.equal(izzatHoles[0].toolNumber, IZZAT_T5_DRILL_TOOL_NUMBER);
  assert.equal(izzatHoles[0].diameter, IZZAT_T5_DRILL_DIAMETER_MM);
  assert.equal(izzatHoles[0].depth, 3, `Izzat clamp depth on ${mat} must be 3mm`);
  assert.equal(izzatHoles[0].pilotMode, "t5-pilot");
}

// Sheet containing BOTH a T5 shelf hole AND a T5 manual clamp hole must emit T5 in ONE contiguous phase.
const izzatMixedSheet: Sheet = {
  ...wideSheet,
  placed: wideSheet.placed.map((pp, idx) =>
    idx === 0
      ? {
          ...pp,
          part: {
            ...pp.part,
            holes: [{ x: 100, y: 100, dia: 5, depth: 12, kind: "shelf" as const }],
          },
        }
      : pp,
  ),
};
const izzatClampHoles = resolveSheetClampHoles(
  izzatMixedSheet,
  izzat,
  margin,
  [0, 1],
  5,
  [{ x: 400, y: 20, side: "bottom" }],
  { autoEnabled: false },
);
const izzatPaths = generateCncSheetToolpaths(
  izzatMixedSheet,
  izzat,
  margin,
  5,
  [0, 1],
  {},
  izzatClampHoles,
);
const izzatFinished = new Set<number>();
let izzatPrev: number | null = null;
for (const tp of izzatPaths) {
  if (izzatPrev !== null && tp.toolNumber !== izzatPrev) {
    izzatFinished.add(izzatPrev);
    assert.ok(!izzatFinished.has(tp.toolNumber), `Izzat toolpaths repeated tool T${tp.toolNumber}`);
  }
  izzatPrev = tp.toolNumber;
}
const izzatGcode = generateCncSheetProgram(
  izzatMixedSheet,
  izzat,
  {
    origin: "bottom-left",
    stockWidth: izzatMixedSheet.sheetW,
    stockHeight: izzatMixedSheet.sheetH,
    stockThickness: izzatMixedSheet.thickness,
    safeZ: 70,
    clamps: [],
  },
  {
    sheetMargin: margin,
    grooveDepth: 5,
    tabCount: 0,
    tabWidth: 8,
    tabThickness: 2,
    partOrder: [0, 1],
    screwHoles: izzatClampHoles,
    requireClampHoles: false,
    screwHolePartClearance: 6.01,
    materialZZero: "bottom",
  },
  0,
);
assert.deepEqual(izzatGcode.issues, [], `Izzat T5 clamp G-code must pass single-phase guard, got: ${izzatGcode.issues.join("; ")}`);
assert.ok(izzatGcode.program.includes("(clamp-pilot:"), "Izzat G-code must emit clamp-pilot comment");
assert.ok(izzatGcode.program.includes("pilot Ø4.9mm x 3mm"), "Izzat clamp-pilot comment must report Ø4.9mm x 3mm");

// 19. Manual unplaced parts tray, overflow sheet creation/cleanup, and clearance-safe slot finder.
const baseGroup: NestGroup = {
  key: "plywood@18@def",
  material: "plywood",
  matId: null,
  thickness: 18,
  sheets: [{
    ...wideSheet,
    key: "plywood@18@def#0",
    placed: wideSheet.placed.map((pp, i) => ({
      ...pp,
      part: { ...pp.part, cabId: pp.part.cabId ?? `cab-test-${i}`, cabName: pp.part.cabName ?? "Test Cab" },
    })),
  }],
  partCount: wideSheet.placed.length,
  totalArea: wideSheet.usedArea,
  avgUtil: wideSheet.util,
  unplaced: 0,
  unplacedParts: [],
  strategy: "test",
};
const stampedGroup = applyManualPlacementsToGroups([baseGroup], {}, DEFAULT_SETTINGS)[0];
const firstPartKey = stampedGroup.sheets[0].placed[0].instanceKey!;
const unplacedApplied = applyManualPlacementsToGroups(
  [baseGroup],
  {
    [firstPartKey]: { sheetIndex: 0, x: 0, y: 0, rotated: false, rotDeg: 0, unplaced: true },
  },
  DEFAULT_SETTINGS,
)[0];
assert.equal(unplacedApplied.unplaced, 1, "Unplaced real part must increment group unplaced count");
assert.equal(unplacedApplied.unplacedParts.length, 1, "Unplaced real part must appear in unplacedParts");
assert.equal(unplacedApplied.sheets[0].placed.length, wideSheet.placed.length - 1);

const overflowApplied = applyManualPlacementsToGroups(
  [baseGroup],
  {
    [firstPartKey]: { sheetIndex: 1, x: 10, y: 10, rotated: false, rotDeg: 0 },
  },
  DEFAULT_SETTINGS,
)[0];
assert.equal(overflowApplied.sheets.length, 2, "Moving part to sheetIndex 1 must create overflow sheet");
assert.equal(overflowApplied.sheets[1].placed.length, 1);

const clearSlot = findFirstClearPlacementOnSheet(unplacedApplied.sheets[0], 200, 200, DEFAULT_SETTINGS);
assert.ok(clearSlot !== null, "findFirstClearPlacementOnSheet must find a valid open slot");

console.log("PASS: qarnawiBottomClampHoles.regression.test.ts");


