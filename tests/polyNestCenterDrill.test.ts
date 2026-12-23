import assert from "node:assert/strict";
import { DEFAULT_SETTINGS } from "../src/lib/defaults";
import { BUILTIN_MACHINE_PRESETS, SYNTEC_E60_VERIFIED_MACHINE_ID } from "../src/lib/atcTools";
import {
  alignSheetsAfterNest,
  evaluateSheetPlacements,
  isFullSheetForCentering,
  layoutIsValid,
  nestParts,
  type Sheet,
} from "../src/lib/nesting";
import {
  placedPolyPoints,
  polygonsClear,
  polygonsMinDistance,
  realSheetBounds,
} from "../src/lib/polygonNest";
import { generateCncSheetProgram, cncSheetPartOrder } from "../src/lib/gcode";
import { buildSheetMachiningIR } from "../src/lib/postProcessors";
import { orderItemsNearestNeighbor } from "../src/lib/toolpath";
import { generatePointToPointProgram, recognizePartOperations } from "../src/lib/camEngine";
import type { Part, Settings } from "../src/types";

function baseSettings(overrides: Partial<Settings> = {}): Settings {
  return {
    ...DEFAULT_SETTINGS,
    sheetW: 2440,
    sheetH: 1220,
    sheetMargin: 10,
    partClearance: 6.01,
    bitDiameter: 6,
    maxSheets: 10,
    nestDirection: "X",
    grainLock: false,
    spareKickFillEnabled: false,
    cncSimulation: {
      ...DEFAULT_SETTINGS.cncSimulation,
      cutBitMode: "manual",
      optimizeRapids: true,
    },
    ...overrides,
  };
}

function makePart(overrides: Partial<Part>): Part {
  return {
    cabId: "poly-test",
    cabName: "Poly Test",
    name: "Part",
    w: 500,
    h: 500,
    qty: 1,
    material: "plywood",
    thickness: 18,
    band: {},
    holes: [],
    grooves: [],
    shape: "rect",
    outline: [],
    grain: false,
    noRotate: false,
    note: "",
    ...overrides,
  };
}

/* ================= 1. POLYGON NESTING WITH GAP OFFSET ================= */

// 1a. Two 700x700 right triangles on a 1000x800 sheet (IMPOSSIBLE as rectangles!)
{
  const S = baseSettings({ sheetW: 1000, sheetH: 800, sheetMargin: 10, partClearance: 6.01, bitDiameter: 6 });
  const tri: Part = makePart({
    name: "Corner Triangle",
    w: 700,
    h: 700,
    qty: 2,
    shape: "poly",
    outline: [[0, 0], [700, 0], [0, 700]],
  });
  const groups = nestParts([tri], S);
  assert.equal(groups.length, 1, "triangle group created");
  const g = groups[0];
  assert.equal(g.unplaced, 0, "both triangles must be placed");
  assert.equal(g.sheets.length, 1, "two 700x700 right triangles MUST interlock on ONE 1000x800 sheet!");
  const sh = g.sheets[0];
  assert.equal(sh.placed.length, 2);
  const p0 = placedPolyPoints(sh.placed[0]);
  const p1 = placedPolyPoints(sh.placed[1]);
  const dist = polygonsMinDistance(p0, p1);
  assert.ok(dist >= 5.95, `triangle gap offset must be >= 6.01mm (got ${dist.toFixed(3)}mm)`);
  assert.equal(polygonsClear(p0, p1, 6.01), true, "polygonsClear confirms valid gap");
  assert.equal(layoutIsValid([sh], sh.sheetW - 2 * S.sheetMargin, sh.sheetH - 2 * S.sheetMargin, S.partClearance), true, "layoutIsValid accepts interlocked triangles");
  const evalRes = evaluateSheetPlacements(sh, S);
  assert.equal(evalRes.collidingIndices.size, 0, "evaluateSheetPlacements must NOT flag interlocked triangles as colliding");
  assert.equal(evalRes.outOfBoundsIndices.size, 0, "interlocked triangles must stay within sheet bounds");
  console.log(`PASS 1a: Two 700×700 triangles interlocked on 1×(1000×800) sheet, exact edge gap = ${dist.toFixed(2)}mm`);
}

// 1b. L-shaped polygon + 350x350 rectangle on a 900x900 sheet (IMPOSSIBLE as rectangles!)
{
  const S = baseSettings({ sheetW: 900, sheetH: 900, sheetMargin: 10, partClearance: 6.01, bitDiameter: 6 });
  const lShape: Part = makePart({
    name: "L-Corner Base",
    w: 800,
    h: 800,
    shape: "poly",
    outline: [[0, 0], [800, 0], [800, 400], [400, 400], [400, 800], [0, 800]],
  });
  const rect: Part = makePart({
    name: "Pocket Fill",
    w: 350,
    h: 350,
  });
  const groups = nestParts([lShape, rect], S);
  const g = groups[0];
  assert.equal(g.unplaced, 0, "both L-shape and rect must be placed");
  assert.equal(g.sheets.length, 1, "350x350 rect MUST tuck inside L-shape cutout on ONE 900x900 sheet!");
  const sh = g.sheets[0];
  const p0 = placedPolyPoints(sh.placed[0]);
  const p1 = placedPolyPoints(sh.placed[1]);
  const dist = polygonsMinDistance(p0, p1);
  assert.ok(dist >= 5.95, `L-shape/rect gap offset must be >= 6.01mm (got ${dist.toFixed(3)}mm)`);
  const evalRes = evaluateSheetPlacements(sh, S);
  assert.equal(evalRes.collidingIndices.size, 0, "evaluateSheetPlacements accepts rect inside L-shape void");
  assert.equal(evalRes.outOfBoundsIndices.size, 0, "no out of bounds parts");
  console.log(`PASS 1b: Rect tucked inside L-shape void on 1×(900×900) sheet, exact edge gap = ${dist.toFixed(2)}mm`);
}

// 1c. Negative collision check: too close or overlapping polygons are rejected
{
  const a: [number, number][] = [[0, 0], [500, 0], [0, 500]];
  const tooClose: [number, number][] = [[502, 502], [2, 502], [502, 2]];
  const dClose = polygonsMinDistance(a, tooClose);
  assert.ok(dClose < 6.01, "closer than clearance detected");
  assert.equal(polygonsClear(a, tooClose, 6.01), false, "polygonsClear rejects gap smaller than clearance");
  console.log(`PASS 1c: Too-close triangles correctly rejected (gap = ${dClose.toFixed(2)}mm < 6.01mm)`);
}

/* ================= 2. FULL-SHEET CENTERING (PARTIAL STAYS BOTTOM-LEFT) ================= */

// 2a. Full sheet with centered L/R margin ≤ 30mm gets centered (left≈right, bottom≈top)
{
  const S = baseSettings({ sheetW: 2440, sheetH: 1220, sheetMargin: 10, partClearance: 6.01, bitDiameter: 6 });
  const bigPanels = makePart({ name: "Big Panel", w: 1190, h: 590, qty: 4, noRotate: true });
  const groups = nestParts([bigPanels], S);
  const g = groups[0];
  assert.equal(g.sheets.length, 1, "4 panels fit on 1 sheet");
  const sh = g.sheets[0];
  assert.equal(isFullSheetForCentering(sh, 0, 1, S), true, "sheet with ~83% util is classified as full");
  const rb = realSheetBounds(sh);
  const leftGap = S.sheetMargin + rb.minX;
  const rightGap = sh.sheetW - (S.sheetMargin + rb.maxX);
  const bottomGap = S.sheetMargin + rb.minY;
  const topGap = sh.sheetH - (S.sheetMargin + rb.maxY);
  assert.ok(Math.abs(leftGap - rightGap) <= 0.1, `full sheet X gaps must be equal (L=${leftGap.toFixed(2)}, R=${rightGap.toFixed(2)})`);
  assert.ok(Math.abs(bottomGap - topGap) <= 0.1, `full sheet Y gaps must be equal (B=${bottomGap.toFixed(2)}, T=${topGap.toFixed(2)})`);
  assert.ok(leftGap >= 10 - 0.05 && bottomGap >= 10 - 0.05 && leftGap <= 30.05, "margins remain safe and ≤ 30mm");
  console.log(`PASS 2a: Full sheet (L/R ≤ 30mm) centered (L=${leftGap.toFixed(2)} R=${rightGap.toFixed(2)} | B=${bottomGap.toFixed(2)} T=${topGap.toFixed(2)})`);
}

// 2b. Partial / wide-margin sheet (>30mm) shifts to minEdge + 10mm (20mm) for reusable offcuts
{
  const S = baseSettings({ sheetW: 2440, sheetH: 1220, sheetMargin: 10, partClearance: 6.01, bitDiameter: 6 });
  const smallPanel = makePart({ name: "Small Panel", w: 400, h: 300, qty: 1 });
  const groups = nestParts([smallPanel], S);
  const sh = groups[0].sheets[0];
  assert.equal(isFullSheetForCentering(sh, 0, 1, S), false, "sparse sheet is classified as partial");
  const rb = realSheetBounds(sh);
  const leftGap = S.sheetMargin + rb.minX;
  const bottomGap = S.sheetMargin + rb.minY;
  assert.ok(Math.abs(leftGap - 20) <= 0.1, `partial sheet shifts left to minEdge+10 = 20mm (got ${leftGap.toFixed(2)})`);
  assert.ok(Math.abs(bottomGap - 20) <= 0.1, `partial sheet shifts bottom to minEdge+10 = 20mm (got ${bottomGap.toFixed(2)})`);
  console.log(`PASS 2b: Partial sheet shifted to minEdge+10mm (L=${leftGap.toFixed(2)} B=${bottomGap.toFixed(2)})`);
}

// 2c. Multi-sheet run: full sheet 0 (L/R ≤ 30mm) centered, trailing sheet 1 (>30mm) shifted minEdge+10mm
{
  const S = baseSettings({ sheetW: 2440, sheetH: 1220, sheetMargin: 10, partClearance: 6.01, bitDiameter: 6 });
  const parts = [
    makePart({ name: "Large", w: 1190, h: 590, qty: 4, noRotate: true }),
    makePart({ name: "ExtraLarge", w: 1100, h: 900, qty: 1 }),
  ];
  const groups = nestParts(parts, S);
  const g = groups[0];
  assert.equal(g.sheets.length, 2, "4 large + 1 extra large uses 2 sheets");
  const s0 = g.sheets[0];
  const s1 = g.sheets[1];
  const rb0 = realSheetBounds(s0);
  const l0 = S.sheetMargin + rb0.minX;
  const r0 = s0.sheetW - (S.sheetMargin + rb0.maxX);
  const b0 = S.sheetMargin + rb0.minY;
  const t0 = s0.sheetH - (S.sheetMargin + rb0.maxY);
  assert.ok(Math.abs(l0 - r0) <= 0.1 && Math.abs(b0 - t0) <= 0.1, `sheet 0 centered (L=${l0},R=${r0},B=${b0},T=${t0})`);
  const rb1 = realSheetBounds(s1);
  const l1 = S.sheetMargin + rb1.minX;
  const b1 = S.sheetMargin + rb1.minY;
  assert.ok(Math.abs(l1 - 20) <= 0.1 && Math.abs(b1 - 20) <= 0.1, `trailing partial sheet 1 shifted to minEdge+10mm (L=${l1},B=${b1})`);
  // Also ensure alignSheetsAfterNest is idempotent and never changes sheet count
  alignSheetsAfterNest(g.sheets, S);
  assert.equal(g.sheets.length, 2);
  console.log("PASS 2c: Multi-sheet full (L/R ≤ 30mm) centered + trailing partial shifted minEdge+10mm");
}

/* ================= 3. GLOBAL NEAREST-HOLE DRILLING ORDER ================= */

// 3a. Shared nearest-neighbor helper sanity
{
  const pts: [number, number][] = [[900, 900], [50, 40], [600, 500], [60, 120]];
  const { ordered } = orderItemsNearestNeighbor(pts, [0, 0], (p) => p);
  assert.deepEqual(ordered, [[50, 40], [60, 120], [600, 500], [900, 900]], "greedy nearest neighbor visits closest hole first");
  console.log("PASS 3a: orderItemsNearestNeighbor exact order verified");
}

// 3b. Syntec ATC & standard G-code: nearest-hole order globally across sheet per tool
{
  const S = baseSettings();
  const syntecBase = S.machineProfiles.find((p) => p.id === SYNTEC_E60_VERIFIED_MACHINE_ID) ?? S.machineProfiles.find((p) => p.controller === "syntec-atc")!;
  const syntecProfile = {
    ...syntecBase,
    rapidRate: 6000,
    homeX: 0,
    homeY: 0,
    tools: syntecBase.tools.map((t) => (t.enabled ? { ...t, maxStepDown: 20 } : t)),
  };
  const holePart = (name: string, partNumber: number, x: number, y: number) => ({
    part: makePart({
      name,
      w: 200,
      h: 200,
      partNumber,
      thickness: 18,
      holes: [{ x, y, dia: 5, depth: 12, kind: "shelf" as const }],
    }),
    x: 0,
    y: 0,
    w: 200,
    h: 200,
    rotated: false,
  });
  const pFar = { ...holePart("Far", 1, 100, 100), x: 1800, y: 800 };
  const pMid = { ...holePart("Mid", 10, 100, 100), x: 700, y: 400 };
  const pNear = { ...holePart("Near", 20, 100, 100), x: 50, y: 50 };
  const testSheet: Sheet = {
    index: 0,
    sheetW: 2440,
    sheetH: 1220,
    thickness: 18,
    placed: [pFar, pMid, pNear],
    offcuts: [],
    usedArea: 120000,
    util: 0.04,
  };

  const prog = generateCncSheetProgram(
    testSheet,
    syntecProfile,
    { stockWidth: 2440, stockHeight: 1220, stockThickness: 18, safeZ: 50, origin: "bottom-left", clamps: [] },
    {
      grooveDepth: 6,
      tabCount: 0,
      tabWidth: 8,
      tabThickness: 2,
      sheetMargin: 10,
      partOrder: cncSheetPartOrder(testSheet),
      optimizeRapids: true,
      machineHomeX: 0,
      machineHomeY: 0,
      machineParkZ: 80,
    },
  );
  assert.deepEqual(prog.issues, [], "syntec program valid");
  const lines = prog.program.split("\n");
  const collapseConsecutive = (arr: string[]) => arr.filter((v, i) => i === 0 || v !== arr[i - 1]);
  const holeSeq = collapseConsecutive(lines.flatMap((l) => {
    const m = l.match(/^\(hole: (part-\d+-hole-\d+)/);
    return m ? [m[1]] : [];
  }));
  // part-3 is Near (50,50), part-2 is Mid (700,400), part-1 is Far (1800,800)
  assert.deepEqual(holeSeq, ["part-3-hole-0", "part-2-hole-0", "part-1-hole-0"], "Syntec ATC drills nearest hole first globally across sheet (rings kept atomic)");
  // Outer profile cuts preserve printed piece-number order [1, 10, 20]
  const profSeq = lines.flatMap((l, idx) => {
    if (!l.startsWith("(profile: part-")) return [];
    const num = lines[idx + 1]?.match(/^\(PIECE NUMBER: (\d+)\)$/)?.[1];
    return num ? [Number(num)] : [];
  });
  assert.deepEqual(profSeq, [1, 10, 20], "Syntec ATC still preserves printed piece-number order for outer profile cuts");

  // Standard GRBL profile also drills nearest hole first
  const grblProfile = S.machineProfiles.find((p) => p.controller === "grbl") ?? { ...syntecProfile, controller: "grbl" as const };
  const grblProg = generateCncSheetProgram(
    testSheet,
    { ...grblProfile, rapidRate: 6000 },
    { stockWidth: 2440, stockHeight: 1220, stockThickness: 18, safeZ: 25, origin: "bottom-left", clamps: [] },
    { grooveDepth: 6, tabCount: 0, tabWidth: 8, tabThickness: 2, sheetMargin: 10, optimizeRapids: false },
  );
  const grblHoleSeq = collapseConsecutive(grblProg.program.split("\n").flatMap((l) => {
    const m = l.match(/^\(hole: (part-\d+-hole-\d+)/);
    return m ? [m[1]] : [];
  }));
  assert.deepEqual(grblHoleSeq, ["part-3-hole-0", "part-2-hole-0", "part-1-hole-0"], "Standard G-code drills nearest hole first even when optimizeRapids=false");
  console.log("PASS 3b: Syntec ATC & standard G-code drill nearest-first while preserving Syntec profile piece numbers");
}

// 3c. Post-processor IR (Biesse/Homag/SCM/Fanuc/ISO) orders drill bores globally by nearest neighbor
{
  const S = baseSettings();
  const makeHolePart = (name: string, hx: number, hy: number) => ({
    part: makePart({
      name,
      w: 300,
      h: 300,
      holes: [{ x: hx, y: hy, dia: 5, depth: 12, kind: "shelf" as const }],
    }),
    x: 0,
    y: 0,
    w: 300,
    h: 300,
    rotated: false,
  });
  const sheet: Sheet = {
    index: 0,
    sheetW: 2440,
    sheetH: 1220,
    thickness: 18,
    placed: [
      { ...makeHolePart("Far", 100, 100), x: 1800, y: 900 },
      { ...makeHolePart("Near", 50, 50), x: 20, y: 20 },
      { ...makeHolePart("Mid", 100, 100), x: 500, y: 200 },
    ],
    offcuts: [],
    usedArea: 270000,
    util: 0.09,
  };
  const ir = buildSheetMachiningIR(sheet, S, "front");
  const bores = ir.instructions.filter((i): i is Extract<typeof i, { op: "drill_bore" }> => i.op === "drill_bore");
  assert.equal(bores.length, 3);
  assert.deepEqual(
    bores.map((b) => [b.x, b.y]),
    [[70, 70], [600, 300], [1900, 1000]],
    "buildSheetMachiningIR orders drill bores globally by nearest neighbor from origin",
  );
  console.log("PASS 3c: Unified post-processor IR orders drill bores nearest-first");
}

// 3d. CAM engine orders drill ops by nearest neighbor instead of alphabetical op ID
{
  const S = baseSettings();
  const profile = S.machineProfiles[0];
  const camPart = makePart({
    w: 1000,
    h: 800,
    holes: [
      { x: 900, y: 700, dia: 5, depth: 12, kind: "shelf" }, // hole-0 (FAR)
      { x: 400, y: 300, dia: 5, depth: 12, kind: "shelf" }, // hole-1 (MID)
      { x: 50, y: 50, dia: 5, depth: 12, kind: "shelf" },   // hole-2 (NEAR)
    ],
  });
  const ops = recognizePartOperations(camPart, profile, S);
  const res = generatePointToPointProgram(
    camPart,
    ops,
    { ...profile, homeX: 0, homeY: 0, rapidRate: 6000 },
    { safeZ: 50, origin: "bottom-left" },
    { materialZZero: "bottom", machineHomeX: 0, machineHomeY: 0 },
  );
  const drillOps: { id: string; pt: [number, number] }[] = [];
  for (const m of res.moves ?? []) {
    if (m.operationKind === "hole" && m.kind === "plunge") {
      if (!drillOps.length || drillOps[drillOps.length - 1].id !== m.operationId) {
        drillOps.push({ id: m.operationId, pt: [Math.round(m.to[0]), Math.round(m.to[1])] });
      }
    }
  }
  assert.equal(drillOps.length, 3);
  assert.deepEqual(
    drillOps.map((d) => d.pt),
    [[50, 50], [400, 300], [900, 700]],
    "CAM engine drills nearest hole first (not alphabetical op ID)",
  );
  console.log("PASS 3d: CAM engine orders drill holes nearest-first");
}

console.log("\nALL POLYGON NESTING, CENTERING & NEAREST-HOLE TESTS PASSED!");
