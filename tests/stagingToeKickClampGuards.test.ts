import assert from "node:assert/strict";
import { DEFAULT_SETTINGS } from "../src/lib/defaults";
import { IZZAT_T5_DRILL_DIAMETER_MM } from "../src/lib/atcTools";
import {
  clampHoleSafePartOffsetMm,
  validateManualClampHolePlacement,
} from "../src/lib/gcode";
import {
  auditSheetPlacementsDetailed,
  measureSheetMinEdgeMarginMm,
  nestParts,
  runNesting,
  type Sheet,
} from "../src/lib/nesting";
import type { Part, Settings } from "../src/types";

function makePart(
  name: string,
  w: number,
  h: number,
  overrides: Partial<Part> = {},
): Part {
  return {
    cabId: "guard-cab-1",
    cabName: "Guard Cab 1",
    name,
    w,
    h,
    qty: 1,
    material: "plywood",
    thickness: 16.5,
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

async function main() {
  // 1. Toe-kick parity: OFF vs ON (Fit ON) in both sync nestParts and async runNesting
  const paritySettings: Settings = {
    ...DEFAULT_SETTINGS,
    sheetW: 1220,
    sheetH: 2440,
    sheetMargin: 4.1,
    partClearance: 6.01,
    maxSheets: 12,
    spareKickFillEnabled: false,
    timeBudget: 1,
  };
  const cabParts: Part[] = [
    makePart("Side A", 580, 720, { qty: 4 }),
    makePart("Side B", 580, 720, { qty: 4 }),
    makePart("Bottom", 800, 580, { qty: 3 }),
    makePart("Large Panel", 1210, 2210, { qty: 1 }),
  ];
  const kickParts: Part[] = [
    makePart("Toe kick front", 900, 120, { cabId: "k1", cabName: "K1" }),
    makePart("Toe kick side", 580, 120, { cabId: "k1", cabName: "K1", qty: 2 }),
    makePart("Continuous Plinth Fascia (run-guard)", 1180, 190, {
      cabId: "room:plinth:run-guard",
      cabName: "Room Elements",
    }),
  ];
  const fullPool = [...cabParts, ...kickParts];

  const syncOff = nestParts(fullPool, {
    ...paritySettings,
    kickInNesting: false,
    kickFitExistingSheets: true,
  })[0];
  const syncOn = nestParts(fullPool, {
    ...paritySettings,
    kickInNesting: true,
    kickFitExistingSheets: true,
  })[0];

  assert.equal(
    syncOn.sheets.length,
    syncOff.sheets.length,
    `sync Fit Toe Kicks ON (${syncOn.sheets.length}) must match cabinet-only OFF (${syncOff.sheets.length})`,
  );
  assert.equal(syncOn.unplaced, 0, "sync Fit Toe Kicks ON never marks deferred kicks as unplaced");

  const minFloorSyncOff = syncOff.sheets.reduce((acc, s) => {
    const m = measureSheetMinEdgeMarginMm(s, paritySettings.sheetMargin);
    return m !== null ? Math.min(acc, m) : acc;
  }, Infinity);
  for (const s of syncOn.sheets) {
    const m = measureSheetMinEdgeMarginMm(s, paritySettings.sheetMargin);
    if (m !== null && Number.isFinite(minFloorSyncOff)) {
      assert.ok(
        m >= minFloorSyncOff - 0.05,
        `sync toe-kick sheet ${s.index + 1} edge margin ${m}mm must stay >= cabinet floor ${minFloorSyncOff}mm`,
      );
    }
  }

  // Async runNesting parity
  const asyncOff = (
    await runNesting(
      fullPool,
      { ...paritySettings, kickInNesting: false, kickFitExistingSheets: true },
      () => false,
      () => {},
    )
  )[0];
  const asyncOn = (
    await runNesting(
      fullPool,
      { ...paritySettings, kickInNesting: true, kickFitExistingSheets: true },
      () => false,
      () => {},
    )
  )[0];
  assert.ok(
    asyncOn.sheets.length <= asyncOff.sheets.length,
    `async Fit Toe Kicks ON (${asyncOn.sheets.length}) must not exceed cabinet-only OFF (${asyncOff.sheets.length})`,
  );
  assert.equal(asyncOn.unplaced, 0, "async Fit Toe Kicks ON reports zero blocking unplaced errors");

  // Kick-only group emits 0 sheets and lists every kick in deferredParts
  const kickOnly = nestParts(kickParts, {
    ...paritySettings,
    kickInNesting: true,
    kickFitExistingSheets: true,
  })[0];
  assert.equal(kickOnly.sheets.length, 0, "kick-only group must open 0 sheets");
  assert.equal(kickOnly.unplaced, 0, "kick-only group has zero unplaced errors");
  assert.equal(kickOnly.deferredParts?.length ?? 0, 4, "all 4 expanded kick-only parts appear in deferredParts");

  // 2. Out-of-sheet placement audit blocks CNC export until returned inside
  const sheetW = 1220;
  const sheetH = 2440;
  const margin = 10;
  const validSheet: Sheet = {
    key: "plywood@16.5@def",
    material: "plywood",
    matId: null,
    thickness: 16.5,
    index: 0,
    sheetW,
    sheetH,
    placed: [
      { part: makePart("Left", 400, 500), x: 20, y: 20, w: 400, h: 500, rotated: false },
      { part: makePart("Right", 400, 500), x: 430, y: 20, w: 400, h: 500, rotated: false },
    ],
    offcuts: [],
    usedArea: 400000,
    util: 0.2,
    strategy: "manual-test",
  };
  const validAudit = auditSheetPlacementsDetailed(validSheet, {
    margin,
    gapMm: 6.01,
    activeBitMm: 6,
  });
  assert.equal(validAudit.isValid, true, "in-bounds non-overlapping sheet passes CNC export audit");
  assert.equal(validAudit.outOfBoundsIndices.size, 0, "no out-of-bounds indices when inside sheet");

  const outSheet: Sheet = {
    ...validSheet,
    placed: [
      validSheet.placed[0],
      { ...validSheet.placed[1], x: -60, y: 20 },
    ],
  };
  const outAudit = auditSheetPlacementsDetailed(outSheet, {
    margin,
    gapMm: 6.01,
    activeBitMm: 6,
  });
  assert.equal(outAudit.isValid, false, "out-of-sheet part blocks CNC export audit");
  assert.equal(outAudit.outOfBoundsIndices.has(1), true, "out-of-sheet part is flagged in outOfBoundsIndices");

  // 3. Manual clamp-hole safety guard (both Izzat T5 Ø4.9mm and Mohammad T4 Ø4mm)
  const trianglePart = makePart("Corner Triangle", 300, 300, {
    shape: "poly",
    outline: [
      [0, 0],
      [300, 0],
      [0, 300],
    ],
  });
  const clampSheet: Sheet = {
    key: "plywood@16.5@def",
    material: "plywood",
    matId: null,
    thickness: 16.5,
    index: 0,
    sheetW: 1220,
    sheetH: 2440,
    placed: [
      // Rect A: canonical [100..400] × [100..500]
      { part: makePart("Rect A", 300, 400), x: 90, y: 90, w: 300, h: 400, rotated: false },
      // Rect B: canonical [406..706] × [100..500] -> 6mm narrow gap [400..406]
      { part: makePart("Rect B", 300, 400), x: 396, y: 90, w: 300, h: 400, rotated: false },
      // Triangle: canonical vertices (100,600), (400,600), (100,900)
      { part: trianglePart, x: 90, y: 590, w: 300, h: 300, rotated: false },
    ],
    offcuts: [],
    usedArea: 0,
    util: 0,
    strategy: "clamp-guard-test",
  };

  for (const profileCase of [
    { name: "Izzat T5 Ø4.9mm", pilotDia: IZZAT_T5_DRILL_DIAMETER_MM, cutBit: 6 },
    { name: "Mohammad T4 Ø4mm", pilotDia: 4, cutBit: 6 },
  ]) {
    const safeOffset = clampHoleSafePartOffsetMm(profileCase.cutBit, profileCase.pilotDia);
    assert.ok(safeOffset >= 12.5, `${profileCase.name} safe offset >= 12.5mm`);

    // (a) Inside rectangular part
    const onRect = validateManualClampHolePlacement(clampSheet, margin, 250, 300, {
      activeCutBitDiameterMm: profileCase.cutBit,
      pilotDiameterMm: profileCase.pilotDia,
    });
    assert.equal(onRect.ok, false, `${profileCase.name}: inside rect must be blocked`);
    assert.equal(onRect.reason, "on-part");

    // (b) Inside shaped polygon part
    const onPoly = validateManualClampHolePlacement(clampSheet, margin, 160, 660, {
      activeCutBitDiameterMm: profileCase.cutBit,
      pilotDiameterMm: profileCase.pilotDia,
    });
    assert.equal(onPoly.ok, false, `${profileCase.name}: inside polygon must be blocked`);
    assert.equal(onPoly.reason, "on-part");

    // (c) Too close to part perimeter (inside router-bit margin)
    const nearEdgeOfPart = validateManualClampHolePlacement(clampSheet, margin, 95, 300, {
      activeCutBitDiameterMm: profileCase.cutBit,
      pilotDiameterMm: profileCase.pilotDia,
    });
    assert.equal(nearEdgeOfPart.ok, false, `${profileCase.name}: inside bit margin must be blocked`);
    assert.equal(nearEdgeOfPart.reason, "bit-margin");

    // (d) Inside narrow 6mm inter-part gap between Rect A and Rect B
    const inGap = validateManualClampHolePlacement(clampSheet, margin, 403, 300, {
      activeCutBitDiameterMm: profileCase.cutBit,
      pilotDiameterMm: profileCase.pilotDia,
    });
    assert.equal(inGap.ok, false, `${profileCase.name}: narrow 6mm inter-part gap must be blocked`);
    assert.equal(inGap.reason, "between-parts");

    // (e) Too close to outer sheet edge (< markerRadius 5 + edgeClearance 10 = 15mm)
    const nearSheetEdge = validateManualClampHolePlacement(clampSheet, margin, 10, 1500, {
      activeCutBitDiameterMm: profileCase.cutBit,
      pilotDiameterMm: profileCase.pilotDia,
    });
    assert.equal(nearSheetEdge.ok, false, `${profileCase.name}: near sheet edge must be blocked`);
    assert.equal(nearSheetEdge.reason, "edge");

    // (f) Clear open scrap coordinate well away from parts & edges
    const clearScrap = validateManualClampHolePlacement(clampSheet, margin, 950, 1800, {
      activeCutBitDiameterMm: profileCase.cutBit,
      pilotDiameterMm: profileCase.pilotDia,
    });
    assert.equal(clearScrap.ok, true, `${profileCase.name}: open scrap coordinate must be allowed`);
  }

  // Also verify hypotenuse empty corner of triangle bounding box is ALLOWED if safely far from hypotenuse
  // Triangle vertices: (100,600), (400,600), (100,900) -> point (380,880) is outside triangle & far from hypotenuse (x+y=1000 -> dist = 260/√2 ≈ 183.8mm)
  const triCornerScrap = validateManualClampHolePlacement(clampSheet, margin, 380, 880, {
    activeCutBitDiameterMm: 6,
    pilotDiameterMm: IZZAT_T5_DRILL_DIAMETER_MM,
  });
  assert.equal(triCornerScrap.ok, true, "open scrap outside triangle hypotenuse is allowed");

  console.log("PASS: stagingToeKickClampGuards (toe-kick parity, out-of-sheet audit, clamp-hole safety guard)");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
