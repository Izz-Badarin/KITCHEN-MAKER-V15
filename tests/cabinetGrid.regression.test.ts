import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet, mkColumn, mkDrawer } from "../src/lib/defaults";
import {
  applyGridAndAlignShelves,
  computeGridLinks,
  computeGridRunShelfAlignment,
  normalizeRunGridCells,
  placeOrSwapCabinetInGrid,
  removeCabinetFromRunCells,
  solveGridElevationLayout,
  syncRunCabinetIdsFromCells,
} from "../src/lib/cabinetGrid";
import { resetRunShelfAlignment } from "../src/lib/shelfAlignment";
import type { CabinetRun, Settings } from "../src/types";

const S: Settings = { ...DEFAULT_SETTINGS, bodyThk: 18, kickHeight: 100 };

function testLegacyFlatRunMigrationAndLinks() {
  const c1 = makeCabinet("base", 600, 720, 560, "Base-1", S);
  const c2 = makeCabinet("base", 800, 720, 560, "Base-2", S);
  const c3 = makeCabinet("base", 600, 720, 560, "Base-3", S);

  const legacyRun: CabinetRun = {
    id: "legacy",
    name: "Old Run",
    cabinetIds: [c1.id, c2.id, c3.id],
  };

  const cells = normalizeRunGridCells(legacyRun, [c1, c2, c3]);
  assert.deepEqual(cells, [
    { cabinetId: c1.id, row: 0, col: 0 },
    { cabinetId: c2.id, row: 0, col: 1 },
    { cabinetId: c3.id, row: 0, col: 2 },
  ]);

  const links = computeGridLinks(cells);
  assert.equal(links.horizontal.length, 2);
  assert.equal(links.vertical.length, 0);
  assert.equal(links.horizontal[0].leftId, c1.id);
  assert.equal(links.horizontal[0].rightId, c2.id);
  assert.equal(links.horizontal[1].leftId, c2.id);
  assert.equal(links.horizontal[1].rightId, c3.id);
  console.log("  PASS: legacy flat run migrates to Row 0 cols 0..2 with horizontal links");
}

function testVerticalStackingEdgeSnapAndGaps() {
  const b1 = makeCabinet("base", 800, 720, 560, "Base-Wide", S);
  const b2 = makeCabinet("base", 600, 720, 560, "Base-2", S);
  const u1 = makeCabinet("wall", 600, 700, 350, "Wall-Narrow", S);
  const u2 = makeCabinet("wall", 600, 700, 350, "Wall-2", S);

  const baseRun: CabinetRun = {
    id: "r1",
    name: "Kitchen",
    cabinetIds: [b1.id, b2.id, u1.id, u2.id],
    gridCells: [
      { cabinetId: b1.id, row: 0, col: 0 },
      { cabinetId: b2.id, row: 0, col: 1 },
      { cabinetId: u1.id, row: 1, col: 0 },
      { cabinetId: u2.id, row: 1, col: 1 },
    ],
    colGapMm: 10,
    rowGapsMm: { 1: 500 },
    columnAlign: "left",
  };

  // Left align: u1 snaps to x=0, y=720+500=1220; col 1 starts at 800+10=810
  const leftSolved = solveGridElevationLayout(baseRun, [b1, b2, u1, u2]);
  assert.equal(leftSolved.placementById.get(b1.id)!.x, 0);
  assert.equal(leftSolved.placementById.get(b1.id)!.y, 0);
  assert.equal(leftSolved.placementById.get(u1.id)!.x, 0);
  assert.equal(leftSolved.placementById.get(u1.id)!.y, 1220);
  assert.equal(leftSolved.placementById.get(b2.id)!.x, 810);
  assert.equal(leftSolved.placementById.get(u2.id)!.x, 810);
  assert.equal(leftSolved.placementById.get(u2.id)!.y, 1220);

  // Center align: u1 (600W) centered inside col 0 (800W) -> x=100
  const centerSolved = solveGridElevationLayout({ ...baseRun, columnAlign: "center" }, [b1, b2, u1, u2]);
  assert.equal(centerSolved.placementById.get(u1.id)!.x, 100);

  // Right align: u1 (600W) right-aligned inside col 0 (800W) -> x=200
  const rightSolved = solveGridElevationLayout({ ...baseRun, columnAlign: "right", rowGapsMm: { 1: 0 } }, [b1, b2, u1, u2]);
  assert.equal(rightSolved.placementById.get(u1.id)!.x, 200);
  assert.equal(rightSolved.placementById.get(u1.id)!.y, 720, "0mm gap stacks flush on bottom cabinet");

  const links = computeGridLinks(baseRun.gridCells!);
  assert.equal(links.horizontal.length, 2, "Row 0 pair + Row 1 pair");
  assert.equal(links.vertical.length, 2, "Col 0 stack + Col 1 stack");
  console.log("  PASS: vertical stacking, edge snapping (L/C/R), and col/row gaps");
}

function testPlaceSwapAndRemoveOperations() {
  const a = makeCabinet("base", 600, 720, 560, "A", S);
  const b = makeCabinet("base", 600, 720, 560, "B", S);
  const c = makeCabinet("wall", 600, 700, 350, "C", S);

  let cells = placeOrSwapCabinetInGrid([], a.id, 0, 0);
  cells = placeOrSwapCabinetInGrid(cells, b.id, 0, 1);
  cells = placeOrSwapCabinetInGrid(cells, c.id, 1, 0);
  assert.deepEqual(syncRunCabinetIdsFromCells(cells), [a.id, b.id, c.id]);

  // Swap A (0,0) with B (0,1)
  cells = placeOrSwapCabinetInGrid(cells, a.id, 0, 1);
  assert.deepEqual(syncRunCabinetIdsFromCells(cells), [b.id, a.id, c.id]);

  // Remove C
  cells = removeCabinetFromRunCells(cells, c.id);
  assert.deepEqual(syncRunCabinetIdsFromCells(cells), [b.id, a.id]);
  console.log("  PASS: place, swap, and remove keep cabinetIds row-major synced");
}

function testPerRowShelfAlignmentAndApplyReset() {
  // Floor row: drawers + all-shelves
  const bDrw = makeCabinet("base", 600, 820, 560, "Base-Drw", S);
  bDrw.kickOverride = 100;
  bDrw.rows = [
    { id: "r0", h: 720, columns: [mkColumn({ id: "c0", drawers: [mkDrawer(180), mkDrawer(180)], shelves: 1 })] },
  ];
  const bShf = makeCabinet("base", 600, 820, 560, "Base-Shf", S);
  bShf.kickOverride = 100;
  bShf.rows = [{ id: "r1", h: 720, columns: [mkColumn({ id: "c1", shelves: 2 })] }];

  // Upper row: two wall units stacked 500mm above base units (y = 1320)
  const w1 = makeCabinet("wall", 600, 720, 350, "Wall-1", S);
  w1.kickOverride = 0;
  w1.rows = [{ id: "r2", h: 720, columns: [mkColumn({ id: "c2", shelves: 2 })] }];
  const w2 = makeCabinet("wall", 600, 720, 350, "Wall-2", S);
  w2.kickOverride = 0;
  w2.rows = [{ id: "r3", h: 720, columns: [mkColumn({ id: "c3", shelves: 2 })] }];

  // Unplaced cabinet must remain untouched
  const orphan = makeCabinet("base", 400, 720, 560, "Orphan", S);
  orphan.layout = { x: 4000, y: 0 };

  const run: CabinetRun = {
    id: "grid-run",
    name: "Wall Grid",
    cabinetIds: [bDrw.id, bShf.id, w1.id, w2.id],
    gridCells: [
      { cabinetId: bDrw.id, row: 0, col: 0 },
      { cabinetId: bShf.id, row: 0, col: 1 },
      { cabinetId: w1.id, row: 1, col: 0 },
      { cabinetId: w2.id, row: 1, col: 1 },
    ],
    rowGapsMm: { 1: 500 },
    columnAlign: "left",
    toleranceMm: 45,
    lockAnchors: true,
  };

  const allCabs = [bDrw, bShf, w1, w2, orphan];
  const solved = computeGridRunShelfAlignment(run, allCabs, S);
  assert.equal(solved.summary.horizontalLinks, 2);
  assert.equal(solved.summary.verticalLinks, 2);
  assert.equal(solved.summary.alignedRows, 2);
  assert.equal(solved.rowPlans.length, 2);

  // Upper row datums must all sit above y=1320 (stacked height)
  const upperPlan = solved.rowPlans.find((rp) => rp.row === 1)!.plan;
  assert.ok(upperPlan.assignments.every((a) => a.floorYs.every((fy) => fy > 1320)));

  // Lower row datums must all sit below y=820
  const lowerPlan = solved.rowPlans.find((rp) => rp.row === 0)!.plan;
  assert.ok(lowerPlan.assignments.every((a) => a.floorYs.every((fy) => fy < 820)));

  // Atomic apply updates layout.{x,y} + manual shelves; orphan stays untouched
  const applied = applyGridAndAlignShelves(allCabs, solved);
  assert.deepEqual(applied.find((c) => c.id === w1.id)!.layout, { x: 0, y: 1320 });
  assert.deepEqual(applied.find((c) => c.id === w2.id)!.layout, { x: 600, y: 1320 });
  assert.deepEqual(applied.find((c) => c.id === orphan.id)!.layout, { x: 4000, y: 0 });
  assert.equal(applied.find((c) => c.id === w1.id)!.rows[0].columns[0].shelfMode, "manual");
  assert.equal(applied.find((c) => c.id === bShf.id)!.rows[0].columns[0].shelfMode, "manual");

  // Reset restores auto shelves without breaking layouts
  const reset = resetRunShelfAlignment(applied, run.cabinetIds);
  assert.equal(reset.find((c) => c.id === w1.id)!.rows[0].columns[0].shelfMode, "auto");
  assert.deepEqual(reset.find((c) => c.id === w1.id)!.layout, { x: 0, y: 1320 });
  console.log("  PASS: per-row shelf alignment, atomic apply, and reset-to-auto");
}

console.log("Running cabinet grid regression tests...");
testLegacyFlatRunMigrationAndLinks();
testVerticalStackingEdgeSnapAndGaps();
testPlaceSwapAndRemoveOperations();
testPerRowShelfAlignmentAndApplyReset();
console.log("ALL cabinet grid regression tests PASSED.");
