import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet, mkColumn, mkDrawer } from "../src/lib/defaults";
import {
  autoArrangeGridCells,
  autoArrangeGroupIntoCells,
  buildPositionedAssemblyCabinets,
  buildPositionedMultiWallCabinets,
  canPlaceAssemblyCell,
  findSpatialNeighborCabinet,
  getAvailableGroupsForRun,
  moveCabinetToWall,
  normalizeAssemblyCells,
  placeOrSwapAssemblyCell,
  solveAssembly,
  solveMultiWallAssembly,
  solveStudioElements,
  toPersistedGridCells,
  updateAssemblyCellSpan,
} from "../src/lib/assemblyModel";
import { collectRunCabinetIds, resetRunShelfAlignment } from "../src/lib/shelfAlignment";
import { generateCabinetParts } from "../src/lib/model";
import {
  buildAssemblyHtmlReport,
  buildAssemblyPdfPackHtml,
  buildFrontElevationSheetSvg,
  buildMultiWallTopPlanSvg,
  generateAssemblyDrawingPack,
} from "../src/lib/assemblyDrawings";
import { buildCabinetStudioReportHtml } from "../src/lib/cabinetStudioReport";
import { nextExportFilename, sanitizeExportFilename } from "../src/lib/export";
import { proportionedKitchenDrawerHeights } from "../src/lib/catalog";
import {
  CONSTRUCTION_COLORS,
  INTEGRATED_HANDLE_FINISHES,
  resolveBlackFrameGlass,
  resolveCabinetConstructionRoles,
  resolveDecorativeEngraving,
  resolveIntegratedHandleFinish,
  resolveVisualDoorHandle,
} from "../src/lib/constructionViz";
import {
  buildCornerCoverOutline,
  defaultCornerSpec,
  getCornerCoverExtensionEdges,
  resolveCornerGeometry,
} from "../src/lib/cornerGeometry";
import { effectiveDrawerHoleY } from "../src/lib/model";
import { DEFAULT_METHOD_ID, QARNAWI_METHOD_ID } from "../src/lib/polyboard";
import type { CabinetGroup, CabinetRun, DoorSpec, ProjectInfo, Settings } from "../src/types";

const S: Settings = { ...DEFAULT_SETTINGS, bodyThk: 18, backThk: 5, mdfThk: 18, kickHeight: 100 };

function testSixCabinetWardrobe3x2() {
  const c1 = makeCabinet("tall", 800, 1800, 600, "Cab 1", S);
  const c2 = makeCabinet("tall", 800, 1800, 600, "Cab 2", S);
  const c3 = makeCabinet("tall", 800, 1800, 600, "Cab 3", S);
  const c4 = makeCabinet("wall", 800, 600, 600, "Cab 4", S);
  const c5 = makeCabinet("wall", 800, 600, 600, "Cab 5", S);
  const c6 = makeCabinet("wall", 800, 600, 600, "Cab 6", S);

  // Give C1 real internal construction: 2 vertical bays, shelves + drawers
  c1.hasToeKick = true;
  c1.kickHeight = 100;
  c1.rows = [
    {
      id: "r0",
      h: 1664,
      columns: [
        mkColumn({ id: "colA", width: 0, shelves: 3 }),
        mkColumn({ id: "colB", width: 0, shelves: 0, drawers: [mkDrawer(200), mkDrawer(200), mkDrawer(200)] }),
      ],
    },
  ];
  const cabs = [c1, c2, c3, c4, c5, c6];
  const cells = autoArrangeGridCells(cabs, 3);
  const run: CabinetRun = {
    id: "wardrobe-6",
    name: "Six-Cabinet Wardrobe",
    cabinetIds: cabs.map((c) => c.id),
    gridCells: toPersistedGridCells(cells),
    colGapMm: 0,
    defaultRowGapMm: 0,
    columnAlign: "left",
    depthAlign: "back",
  };

  const solved = solveAssembly(run, cabs, S);
  assert.equal(solved.bounds.totalW, 2400, "Total width must be 2400mm");
  assert.equal(solved.bounds.totalH, 2400, "Total height must be 2400mm");
  assert.equal(solved.bounds.totalD, 600, "Total depth must be 600mm");
  assert.equal(solved.rowCount, 2);
  assert.equal(solved.colCount, 3);
  assert.equal(solved.emptySlots.length, 0);

  const u1 = solved.unitById.get(c1.id)!;
  const u2 = solved.unitById.get(c2.id)!;
  const u3 = solved.unitById.get(c3.id)!;
  const u4 = solved.unitById.get(c4.id)!;
  const u5 = solved.unitById.get(c5.id)!;
  const u6 = solved.unitById.get(c6.id)!;

  assert.deepEqual([u1.x, u1.y, u1.z], [0, 0, 0]);
  assert.deepEqual([u2.x, u2.y, u2.z], [800, 0, 0]);
  assert.deepEqual([u3.x, u3.y, u3.z], [1600, 0, 0]);
  assert.deepEqual([u4.x, u4.y, u4.z], [0, 1800, 0]);
  assert.deepEqual([u5.x, u5.y, u5.z], [800, 1800, 0]);
  assert.deepEqual([u6.x, u6.y, u6.z], [1600, 1800, 0]);

  assert.ok(solved.relationshipLines.includes("C2 is right of C1"));
  assert.ok(solved.relationshipLines.includes("C3 is right of C2"));
  assert.ok(solved.relationshipLines.includes("C4 is above C1"));
  assert.ok(solved.relationshipLines.includes("C5 is above C2"));
  assert.ok(solved.relationshipLines.includes("C6 is above C3"));

  // Real geometry extraction checks against generateCabinetParts
  const realParts = generateCabinetParts(c1, S);
  const expectedPartCount = realParts.reduce((s, p) => s + (p.qty || 1), 0);
  assert.equal(u1.geometry.partCount, expectedPartCount, "Part count must match real generator");
  assert.equal(u1.geometry.bodyThk, 18);
  assert.equal(u1.geometry.kickHeight, 100);
  assert.equal(u1.geometry.shelves.length, 3, "C1 must expose 3 real shelves");
  assert.equal(u1.geometry.drawers.length, 3, "C1 must expose 3 real drawers");
  assert.equal(u1.geometry.verticalDividers.length, 1, "C1 must expose 1 real center divider");

  // Positioned clones do not mutate original cabinets
  const positioned = buildPositionedAssemblyCabinets(solved);
  assert.equal(positioned[3].layout?.y, 1800);
  assert.equal(c4.layout ?? null, null, "Source cabinet must remain unmutated");
  console.log("  PASS: 6-cabinet (3×2) wardrobe exact coords, links & real geometry");
}

function testSpanningEmptyCellsAndCollisions() {
  const tallL = makeCabinet("tall", 600, 2400, 600, "Tall Larder", S);
  const baseMid = makeCabinet("base", 800, 1800, 500, "Base Mid", S);
  const bridge = makeCabinet("wall", 1600, 600, 400, "Wide Bridge", S);
  const sideR = makeCabinet("base", 800, 1800, 600, "Base Right", S);
  const cabs = [tallL, baseMid, bridge, sideR];

  let cells = normalizeAssemblyCells(
    {
      cabinetIds: cabs.map((c) => c.id),
      gridCells: [
        { cabinetId: tallL.id, row: 0, col: 0, rowSpan: 2, colSpan: 1 },
        { cabinetId: baseMid.id, row: 0, col: 1 },
        { cabinetId: sideR.id, row: 0, col: 3 }, // col 2 left EMPTY (open alcove!)
        { cabinetId: bridge.id, row: 1, col: 1, colSpan: 2 }, // spans col 1 + empty col 2!
      ],
    },
    cabs,
  );
  assert.equal(cells.length, 4);
  assert.equal(canPlaceAssemblyCell(cells, sideR.id, 0, 0, 1, 1), false, "Collision with spanning tallL must block");

  const badExpand = updateAssemblyCellSpan(cells, baseMid.id, 2, 1);
  assert.ok(badExpand.error, "Expanding baseMid into bridge must return collision error");

  const badMove = placeOrSwapAssemblyCell(cells, bridge.id, 0, 0);
  assert.ok(badMove.error, "Moving spanning bridge onto tallL must fail cleanly");

  const run: CabinetRun = {
    id: "span-test",
    name: "Spanning & Alcove",
    cabinetIds: cabs.map((c) => c.id),
    gridCells: toPersistedGridCells(cells),
    preserveEmptyCells: true,
    emptyColWidthMm: 800,
    colGapMm: 0,
    defaultRowGapMm: 0,
    depthAlign: "front",
  };
  const solved = solveAssembly(run, cabs, S);

  assert.equal(solved.colCount, 4);
  assert.equal(solved.rowCount, 2);
  // tallL(600) + baseMid(800) + empty col 2 (800) + sideR(800) = 3000mm total
  assert.equal(solved.bounds.totalW, 3000, "Empty alcove column 2 must be preserved at 800mm");
  assert.equal(solved.bounds.totalH, 2400);
  assert.equal(solved.bounds.totalD, 600);
  assert.equal(solved.emptySlots.length, 2, "(0,2) and (1,3) remain empty");

  // Flush-front alignment: bridge (400D) sits at Z = 600 - 400 = 200
  assert.equal(solved.unitById.get(bridge.id)!.z, 200);
  assert.equal(solved.unitById.get(baseMid.id)!.z, 100);
  assert.equal(solved.unitById.get(tallL.id)!.z, 0);
  assert.equal(solved.unitById.get(bridge.id)!.x, 600, "Bridge aligns left at col 1");
  assert.equal(solved.unitById.get(sideR.id)!.x, 2200, "Right unit starts after alcove");

  // Perimeter neighbor links
  const tallUnit = solved.unitById.get(tallL.id)!;
  assert.ok(tallUnit.neighbors.right.includes(baseMid.id));
  assert.ok(tallUnit.neighbors.right.includes(bridge.id));
  console.log("  PASS: spanning cells, empty alcoves, flush-front Z, and collision checks");
}

function testLiveDimensionUpdate() {
  const c1 = makeCabinet("tall", 800, 1800, 600, "C1", S);
  const c2 = makeCabinet("tall", 800, 1800, 600, "C2", S);
  const run: CabinetRun = {
    id: "live",
    name: "Live",
    cabinetIds: [c1.id, c2.id],
    gridCells: [
      { cabinetId: c1.id, row: 0, col: 0 },
      { cabinetId: c2.id, row: 0, col: 1 },
    ],
  };
  const before = solveAssembly(run, [c1, c2], S);
  assert.equal(before.unitById.get(c2.id)!.x, 800);
  assert.equal(before.bounds.totalW, 1600);

  const c1Wider = { ...c1, width: 950 };
  const after = solveAssembly(run, [c1Wider, c2], S);
  assert.equal(after.unitById.get(c2.id)!.x, 950, "Neighbor X must recalculate live");
  assert.equal(after.bounds.totalW, 1750, "Total width must recalculate live");
  console.log("  PASS: live parametric dimension change updates neighbor & total bounds");
}

function testSixCabinetDrawingsAndPdfPack() {
  const c1 = makeCabinet("tall", 800, 1800, 600, "Wardrobe C1", S);
  const c2 = makeCabinet("tall", 800, 1800, 600, "Wardrobe C2", S);
  const c3 = makeCabinet("tall", 800, 1800, 600, "Wardrobe C3", S);
  const c4 = makeCabinet("wall", 800, 600, 600, "Top Box C4", S);
  const c5 = makeCabinet("wall", 800, 600, 600, "Top Box C5", S);
  const c6 = makeCabinet("wall", 800, 600, 600, "Top Box C6", S);

  c1.hasToeKick = true;
  c1.kickHeight = 100;
  c1.rows = [
    {
      id: "r0",
      h: 1664,
      columns: [
        mkColumn({ id: "a", width: 0, shelves: 3 }),
        mkColumn({ id: "b", width: 0, shelves: 1, drawers: [mkDrawer(200), mkDrawer(200)] }),
      ],
    },
  ];
  const cabs = [c1, c2, c3, c4, c5, c6];
  const run: CabinetRun = {
    id: "wardrobe-draw-test",
    name: "Six-Cab Wardrobe",
    cabinetIds: cabs.map((c) => c.id),
    gridCells: toPersistedGridCells(autoArrangeGridCells(cabs, 3)),
    colGapMm: 0,
    defaultRowGapMm: 0,
    columnAlign: "left",
    depthAlign: "back",
    drawingNotes: "Site scribe 20mm both ends",
  };
  const solved = solveAssembly(run, cabs, S);
  const sheets = generateAssemblyDrawingPack(solved, {
    projectName: "Master Suite",
    notes: run.drawingNotes,
    dateStr: "2026-12-24",
    captures: {
      isoPng: "data:image/png;base64,iVBORw0KGgo=",
      xrayPng: "data:image/png;base64,iVBORw0KGgo=",
      explodedPng: "data:image/png;base64,iVBORw0KGgo=",
    },
  });

  assert.equal(sheets.length, 6, "Pack must generate exactly 6 A3 landscape sheets");
  assert.deepEqual(
    sheets.map((s) => s.id),
    ["iso", "front", "side", "top", "xray", "exploded"],
  );
  for (const s of sheets) {
    assert.ok(s.svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), `Sheet ${s.sheetNumber} must start with XML declaration`);
    assert.ok(s.svg.includes('viewBox="0 0 1680 1188"'), `Sheet ${s.sheetNumber} must use A3 landscape viewBox`);
    assert.ok(s.svg.includes("Master Suite"), `Sheet ${s.sheetNumber} must show project name`);
    assert.ok(s.svg.includes("Six-Cab Wardrobe"), `Sheet ${s.sheetNumber} must show assembly name`);
    assert.ok(s.svg.includes("Board 18"), `Sheet ${s.sheetNumber} must list board thickness`);
    assert.ok(s.svg.includes("Site scribe 20mm both ends"), `Sheet ${s.sheetNumber} must show notes`);
    assert.ok(s.svg.trim().endsWith("</svg>"), `Sheet ${s.sheetNumber} must close SVG tag cleanly`);
  }

  const front = sheets[1];
  assert.match(front.scaleLabel, /^1:\d+$/, "Front elevation must use a metric 1:N scale");
  assert.ok(front.svg.includes("2400 mm"), "Front elevation must include overall 2400 mm dims");
  assert.ok(front.svg.includes("1800"), "Front elevation must include row height 1800");
  assert.ok(front.svg.includes("800"), "Front elevation must include bay width 800");
  assert.ok(front.svg.includes("600"), "Front elevation must include upper height 600");
  assert.ok(front.svg.includes("DRW"), "Front elevation must draw real drawers");
  for (const tag of ["C1", "C2", "C3", "C4", "C5", "C6"]) {
    assert.ok(front.svg.includes(tag), `Front elevation must label ${tag}`);
  }

  const side = sheets[2];
  assert.ok(side.svg.includes("TOTAL DEPTH 600 mm"), "Side elevation must dimension total 600mm depth");
  assert.ok(side.svg.includes("SETBACK"), "Side elevation must detail toe kick setback");

  const top = sheets[3];
  assert.ok(top.svg.includes("REAR WALL DATUM"), "Top plan must show rear wall datum");
  assert.ok(top.svg.includes("2400 mm"), "Top plan must show overall width 2400 mm");

  const exploded = sheets[5];
  assert.ok(exploded.svg.includes("C2 is right of C1"), "Exploded sheet must list installation relationship");
  assert.ok(exploded.svg.includes("C4 is above C1"), "Exploded sheet must list stacking relationship");

  const pdfHtml = buildAssemblyPdfPackHtml(sheets, "Master Suite Pack");
  assert.ok(pdfHtml.includes("size: A3 landscape"), "PDF pack must specify A3 landscape page size");
  assert.equal((pdfHtml.match(/class="a3-page"/g) ?? []).length, 6, "PDF pack must render 6 A3 pages");
  console.log("  PASS: 6-sheet A3 landscape CAD drawing pack & PDF HTML");
}

function testDeleteRunResetsManualShelves() {
  const c1 = makeCabinet("tall", 800, 1800, 600, "Aligned A", S);
  const c2 = makeCabinet("tall", 800, 1800, 600, "Untouched B", S);
  c1.rows = [
    {
      id: "r0",
      h: 1664,
      columns: [
        mkColumn({
          id: "col-main",
          width: 0,
          shelves: 2,
          shelfMode: "manual",
          shelfPositions: [420, 910],
          railShelfMode: "manual",
          sub: [
            mkColumn({
              id: "col-sub-1",
              width: 0,
              shelves: 1,
              shelfMode: "manual",
              shelfPositions: [350],
            }),
          ],
        }),
      ],
    },
  ];
  c2.rows = [
    {
      id: "r0",
      h: 1664,
      columns: [
        mkColumn({
          id: "col-b",
          width: 0,
          shelves: 2,
          shelfMode: "manual",
          shelfPositions: [500, 1000],
        }),
      ],
    },
  ];
  const run: CabinetRun = {
    id: "run-del",
    name: "Delete Me",
    cabinetIds: [c1.id],
    gridCells: [{ cabinetId: c1.id, row: 0, col: 0, wall: "back" }],
  };
  const affected = collectRunCabinetIds(run);
  assert.deepEqual(affected, [c1.id], "collectRunCabinetIds must collect run cabinet IDs");

  const next = resetRunShelfAlignment([c1, c2], affected);
  const resetCol = next[0].rows[0].columns[0];
  assert.equal(resetCol.shelfMode, "auto", "Manual shelfMode must reset to auto");
  assert.equal(resetCol.shelfPositions, undefined, "Manual shelfPositions must be cleared");
  assert.equal(resetCol.railShelfMode, "auto", "Manual railShelfMode must reset to auto");
  assert.equal(resetCol.sub?.[0].shelfMode, "auto", "Nested sub-column shelfMode must reset to auto");
  assert.equal(resetCol.sub?.[0].shelfPositions, undefined, "Nested sub-column shelfPositions must be cleared");

  // Unrelated cabinet c2 must remain untouched
  assert.equal(next[1].rows[0].columns[0].shelfMode, "manual");
  assert.deepEqual(next[1].rows[0].columns[0].shelfPositions, [500, 1000]);
  console.log("  PASS: delete run resets manual & nested shelves to auto without touching other cabinets");
}

function testAutoArrangeGroupAndMultiWallLU() {
  const b1 = makeCabinet("base", 800, 720, 600, "Back Base 1", S);
  const b2 = makeCabinet("base", 800, 720, 600, "Back Base 2", S);
  const w1 = makeCabinet("wall", 800, 700, 350, "Back Wall 1", S);
  const l1 = makeCabinet("base", 900, 720, 600, "Left Base 1", S);
  const r1 = makeCabinet("base", 700, 720, 580, "Right Base 1", S);

  // Group auto-placement: base units on row 0, wall unit on row 1
  const groupCells = autoArrangeGroupIntoCells([w1, b1, b2], "back");
  const byId = new Map(groupCells.map((c) => [c.cabinetId, c]));
  assert.equal(byId.get(b1.id)!.row, 0, "Base unit goes on row 0");
  assert.equal(byId.get(b2.id)!.row, 0, "Base unit goes on row 0");
  assert.equal(byId.get(w1.id)!.row, 1, "Wall unit goes on row 1");

  // U-Shape kitchen with 50mm corner filler gap
  const uRun: CabinetRun = {
    id: "u-kitchen",
    name: "Main U-Kitchen",
    shape: "u-shape",
    cornerGapMm: 50,
    cabinetIds: [b1.id, b2.id, w1.id, l1.id, r1.id],
    gridCells: toPersistedGridCells([
      ...groupCells,
      { cabinetId: l1.id, row: 0, col: 0, rowSpan: 1, colSpan: 1, wall: "left" },
      { cabinetId: r1.id, row: 0, col: 0, rowSpan: 1, colSpan: 1, wall: "right" },
    ]),
  };

  const multi = solveMultiWallAssembly(uRun, [b1, b2, w1, l1, r1], S);
  assert.equal(multi.shape, "u-shape");
  assert.deepEqual(multi.activeWalls, ["back", "left", "right"]);
  assert.equal(multi.worldUnits.length, 5);

  // Back wall starts past leftDepth(600) + cornerGap(50) = 650
  assert.equal(multi.roomBounds.backStartX, 650);
  // Total width = 650 + 1600 + 50 + 580 = 2880
  assert.equal(multi.roomBounds.totalW, 2880);
  // Total depth = backDepth(600) + cornerGap(50) + max(leftLen=900, rightLen=700) = 1550
  assert.equal(multi.roomBounds.totalD, 1550);

  const b1World = multi.worldUnits.find((u) => u.cabinetId === b1.id)!;
  const l1World = multi.worldUnits.find((u) => u.cabinetId === l1.id)!;
  const r1World = multi.worldUnits.find((u) => u.cabinetId === r1.id)!;
  assert.equal(b1World.rotDeg, 0);
  assert.equal(l1World.rotDeg, -90);
  assert.equal(r1World.rotDeg, 90);
  assert.equal(b1World.worldX, 650);
  assert.equal(l1World.worldZ, 650 + 900);
  assert.equal(r1World.worldX, 2880);
  assert.equal(r1World.worldZ, 650);

  // Positioned 3D clones carry exact rotDeg without mutating source cabinets
  const clones = buildPositionedMultiWallCabinets(multi);
  assert.equal(clones.find((c) => c.id === l1.id)!.plan?.rotDeg, -90);
  assert.equal(clones.find((c) => c.id === r1.id)!.plan?.rotDeg, 90);
  assert.equal(l1.plan ?? undefined, undefined);
  console.log("  PASS: Cabinet Group auto-grid & U-shape 90-degree multi-wall solver");
}

function testCadMultiWallAndHtmlStudioReport() {
  const b1 = makeCabinet("tall", 800, 1800, 600, "Wardrobe B1", S);
  const b2 = makeCabinet("tall", 800, 1800, 600, "Wardrobe B2", S);
  const l1 = makeCabinet("base", 900, 820, 600, "Return L1", S);
  const mdfDoor: DoorSpec = {
    type: "single",
    swing: "left",
    material: "mdf",
    finish: "lacquer",
    profile: "flat",
    hingeSide: "left",
    hingeCount: 3,
  };
  b1.rows = [
    {
      id: "r0",
      h: 1664,
      columns: [mkColumn({ id: "c0", width: 0, shelves: 2, drawers: [mkDrawer(200)], door: mdfDoor })],
    },
  ];

  const run: CabinetRun = {
    id: "report-run",
    name: "L-Shape Studio Test",
    shape: "l-left",
    cornerGapMm: 0,
    constructionColorMode: true,
    cabinetIds: [b1.id, b2.id, l1.id],
    gridCells: [
      { cabinetId: b1.id, row: 0, col: 0, wall: "back" },
      { cabinetId: b2.id, row: 0, col: 1, wall: "back" },
      { cabinetId: l1.id, row: 0, col: 0, wall: "left" },
    ],
    drawingNotes: "Check corner scribe clearance",
  };
  const multi = solveMultiWallAssembly(run, [b1, b2, l1], S);

  const planSvg = buildMultiWallTopPlanSvg(multi, "Demo Project", { constructionColorMode: true });
  assert.ok(planSvg.includes("L-Shape Plan (Back + Left)"));
  assert.ok(!planSvg.includes("#faf6ee"), "CAD plan must never use hand-sketch warm paper tone");
  assert.ok(planSvg.includes("LEFT 900"));
  assert.ok(planSvg.includes("BACK 1600 mm"));
  assert.ok(planSvg.includes(CONSTRUCTION_COLORS.overpass), "Construction legend must render when enabled");
  assert.ok(planSvg.trim().endsWith("</svg>"));

  const html = buildAssemblyHtmlReport(multi, {
    projectName: "Demo Project",
    notes: run.drawingNotes,
    dateStr: "2026-12-24",
    constructionColorMode: true,
    fourViews: {
      topPng: "data:image/png;base64,TOP=",
      leftPng: "data:image/png;base64,LEFT=",
      isoPng: "data:image/png;base64,ISO=",
      frontPng: "data:image/png;base64,FRONT=",
      frontNoDoorsPng: "data:image/png;base64,FRONT_NODOOR=",
    },
  });
  assert.ok(!html.includes("#faf6ee"), "HTML report must have no hand-sketch paper tone");
  assert.ok(!/hand[- ]drawn|hand sketch/i.test(html), "HTML report must contain zero hand-sketch labels");
  assert.ok(html.includes("01 · TOP VIEW"));
  assert.ok(html.includes("02 · LEFT VIEW"));
  assert.ok(html.includes("03 · ISOMETRIC VIEW"));
  assert.ok(html.includes("04 · FRONT VIEW"));
  assert.ok(html.includes("data:image/png;base64,TOP="));
  assert.ok(html.includes("data:image/png;base64,FRONT="));
  assert.ok(html.includes("data:image/png;base64,FRONT_NODOOR="), "HTML report must embed doorless MDF front view");
  assert.ok(html.includes("Back Wall CAD Elevation"), "HTML report must include CAD elevation section");
  assert.ok(html.includes("Complete Cabinet &amp; Construction Schedule"));
  assert.ok(/With Doors/i.test(html) && /WITHOUT MDF DOORS/i.test(html), "MDF cabinets must include both With Doors and Without MDF Doors views");
  console.log("  PASS: CAD-only multi-wall plan & HTML Studio Report with MDF with/without doors views");
}

function testDepthAlignmentModes() {
  const cA = makeCabinet("base", 600, 720, 600, "Deep 600", S);
  const cB = makeCabinet("base", 600, 720, 450, "Shallow 450", S);
  const baseRun: CabinetRun = {
    id: "align-test",
    name: "Depth Align",
    cabinetIds: [cA.id, cB.id],
    gridCells: [
      { cabinetId: cA.id, row: 0, col: 0 },
      { cabinetId: cB.id, row: 0, col: 1 },
    ],
  };

  const front = solveAssembly({ ...baseRun, depthAlign: "front" }, [cA, cB], S);
  assert.equal(front.unitById.get(cA.id)!.z, 0);
  assert.equal(front.unitById.get(cB.id)!.z, 150, "Flush Front moves 450mm cab forward by 150mm");

  const back = solveAssembly({ ...baseRun, depthAlign: "back" }, [cA, cB], S);
  assert.equal(back.unitById.get(cA.id)!.z, 0);
  assert.equal(back.unitById.get(cB.id)!.z, 0, "Flush Back aligns rear faces at z=0");

  const offset = solveAssembly(
    {
      ...baseRun,
      depthAlign: "offset",
      customDepthOffsetMm: 40,
      depthOffsetsByCabinetId: { [cB.id]: 125 },
    },
    [cA, cB],
    S,
  );
  assert.equal(offset.unitById.get(cA.id)!.z, 40, "Global customDepthOffsetMm applies to cabs without override");
  assert.equal(offset.unitById.get(cB.id)!.z, 125, "Per-cabinet override wins in Custom Offset mode");
  console.log("  PASS: Flush Front, Flush Back & Custom Offset (global + per-cabinet) depth alignment");
}

function testConstructionColorCoding() {
  const cQarnawi = makeCabinet("base", 800, 720, 560, "H-33 Base", S);
  cQarnawi.methodId = QARNAWI_METHOD_ID;
  const rQ = resolveCabinetConstructionRoles(cQarnawi, S);
  assert.equal(rQ.ruleKind, "horizontal-overpass", "H-33 / Qarnawi must resolve as horizontal-overpass");
  assert.equal(rQ.roleOfPanel("top"), "overpass");
  assert.equal(rQ.roleOfPanel("bottom"), "overpass");
  assert.equal(rQ.roleOfPanel("side-L"), "inner");
  assert.equal(rQ.roleOfPanel("side-R"), "inner");

  const cEuro = makeCabinet("tall", 800, 2000, 600, "Vertical Tall", S);
  cEuro.methodId = DEFAULT_METHOD_ID;
  const rE = resolveCabinetConstructionRoles(cEuro, S);
  assert.equal(rE.ruleKind, "vertical-overpass", "Height-based method must resolve as vertical-overpass");
  assert.equal(rE.roleOfPanel("side-L"), "overpass");
  assert.equal(rE.roleOfPanel("side-R"), "overpass");
  assert.equal(rE.roleOfPanel("top"), "inner");
  assert.equal(rE.roleOfPanel("bottom"), "inner");

  const run: CabinetRun = {
    id: "cc-test",
    name: "Color Coding",
    cabinetIds: [cQarnawi.id, cEuro.id],
    gridCells: [
      { cabinetId: cQarnawi.id, row: 0, col: 0 },
      { cabinetId: cEuro.id, row: 0, col: 1 },
    ],
    constructionColorMode: true,
  };
  const solved = solveAssembly(run, [cQarnawi, cEuro], S);
  const svgOn = buildFrontElevationSheetSvg(solved, { projectName: "CC", constructionColorMode: true }).svg;
  const svgOff = buildFrontElevationSheetSvg(solved, { projectName: "CC", constructionColorMode: false }).svg;
  assert.ok(svgOn.includes(CONSTRUCTION_COLORS.overpassFill), "Overpass amber fill must appear when ON");
  assert.ok(svgOn.includes(CONSTRUCTION_COLORS.overpass), "Overpass amber stroke must appear when ON");
  assert.ok(!svgOff.includes(CONSTRUCTION_COLORS.overpassFill), "Overpass amber fill must not appear when OFF");
  console.log("  PASS: Construction-rule color coding (H-33 amber horizontal vs height-based amber vertical)");
}

function testCompleteDimensionVisibility() {
  const c = makeCabinet("tall", 800, 1800, 600, "Dim Test", S);
  c.hasToeKick = true;
  c.kickHeight = 100;
  c.rows = [
    {
      id: "r0",
      h: 1664,
      columns: [
        mkColumn({ id: "a", width: 0, shelves: 2 }),
        mkColumn({ id: "b", width: 0, shelves: 0, drawers: [mkDrawer(250), mkDrawer(250)] }),
      ],
    },
  ];
  const run: CabinetRun = {
    id: "dim-run",
    name: "Dim Run",
    cabinetIds: [c.id],
    gridCells: [{ cabinetId: c.id, row: 0, col: 0 }],
  };
  const solved = solveAssembly(run, [c], S);
  const svgAll = buildFrontElevationSheetSvg(solved, { projectName: "Dims" }).svg;
  const svgMinimal = buildFrontElevationSheetSvg(solved, {
    projectName: "Dims",
    dimVisibility: {
      overall: true,
      panels: false,
      shelves: false,
      dividers: false,
      compartments: false,
      drawers: false,
      doors: false,
      thicknesses: false,
      toeKick: false,
      assemblyOffsets: false,
    },
  }).svg;
  assert.ok(svgAll.includes("800 mm"), "Full dims must show overall width");
  assert.ok(svgAll.includes("DRW"), "Full dims must show drawers");
  assert.ok(svgAll.length > svgMinimal.length, "Toggling off dimension categories must reduce rendered annotations");
  console.log("  PASS: Complete CAD dimension visibility toggles");
}

function testCabinetStudioSixPageReport() {
  const c = makeCabinet("tall", 1000, 2100, 600, "Master Wardrobe", S);
  const mdfDoor: DoorSpec = {
    type: "double",
    swing: "left",
    material: "mdf",
    finish: "lacquer",
    profile: "flat",
    hingeSide: "left",
    hingeCount: 4,
  };
  c.hasToeKick = true;
  c.kickHeight = 100;
  c.rows = [
    {
      id: "r0",
      h: 1964,
      columns: [
        mkColumn({ id: "a", width: 0, shelves: 4, door: mdfDoor }),
        mkColumn({ id: "b", width: 0, shelves: 4, drawers: [mkDrawer(250), mkDrawer(250), mkDrawer(250)] }),
      ],
    },
  ];
  const project: ProjectInfo = {
    name: "Villa Project",
    type: "wardrobe",
    customerId: null,
    status: "production",
    notes: "Verify floor level",
  };
  const html = buildCabinetStudioReportHtml(c, {
    project,
    settings: S,
    constructionColorMode: true,
    dateStr: "2026-12-25",
    captures: {
      isoPng: "data:image/png;base64,ISO=",
      frontNoDoorsPng: "data:image/png;base64,NODOOR=",
      explodedPng: "data:image/png;base64,EXPLODED=",
    },
  });
  const pageCount = (html.match(/<section class="page">/g) ?? []).length;
  assert.ok(pageCount >= 6, `Cabinet Studio report must generate >= 6 pages, got ${pageCount}`);
  assert.ok(html.includes("Page 1 of"), "Report must include Page 1");
  assert.ok(html.includes("WITH MDF Doors") && html.includes("WITHOUT MDF Doors"), "Page 2 must show both MDF door states");
  assert.ok(html.includes("Internal Construction"), "Page 3 must cover internal construction");
  assert.ok(html.includes("Exploded Assembly View"), "Page 4 must cover exploded assembly");
  assert.ok(html.includes("Complete Cut List"), "Page 5+ must cover paginated cut list");
  assert.ok(html.includes("Assembly Information &amp; Construction Details"), "Final page must cover assembly info");
  assert.ok(html.includes("Slide Y="), "Final page must report drawer slide Y positions");
  assert.ok(html.includes("visualization-only"), "Final page must state visual MDF handle disclaimer");
  console.log(`  PASS: Complete ${pageCount}-page Cabinet Studio PDF/HTML report`);
}

function testVisualMdfHandlesNeverAffectCnc() {
  const baseCab = makeCabinet("tall", 600, 2100, 600, "MDF Handle Test", S);
  baseCab.hasToeKick = true;
  baseCab.kickHeight = 100;
  baseCab.rows = [
    {
      id: "r0",
      h: 1964,
      columns: [
        mkColumn({
          id: "c0",
          width: 0,
          shelves: 2,
          door: {
            type: "single",
            swing: "left",
            material: "mdf",
            finish: "lacquer",
            profile: "flat",
            hingeSide: "left",
            hingeCount: 4,
          },
        }),
      ],
    },
  ];
  const withHandle = (visualHandle: DoorSpec["visualHandle"]) => ({
    ...baseCab,
    rows: [
      {
        ...baseCab.rows[0],
        columns: [
          {
            ...baseCab.rows[0].columns[0],
            door: { ...baseCab.rows[0].columns[0].door!, visualHandle },
          },
        ],
      },
    ],
  });

  const baseParts = generateCabinetParts(withHandle({ enabled: false }), S);
  const recessedParts = generateCabinetParts(withHandle({ enabled: true, style: "recessed", lengthMm: 400, bottomFromFloorMm: 900 }), S);
  const engravedParts = generateCabinetParts(
    withHandle({ enabled: true, style: "engraved", lengthMm: 400, edgeOffsetMm: 60, bitDiaMm: 12, grooveProfile: "ball-nose" }),
    S,
  );
  assert.deepEqual(recessedParts, baseParts, "Recessed visual handle must NEVER alter generated CNC/cut-list parts");
  assert.deepEqual(engravedParts, baseParts, "Engraved visual handle must NEVER alter generated CNC/cut-list parts");

  // Default 400mm recessed at 900–1300mm floor datum
  const hDefault = resolveVisualDoorHandle({ material: "mdf", swing: "left" }, S, 1964, 100);
  assert.equal(hDefault.visible, true);
  assert.equal(hDefault.effectiveLengthMm, 400);
  assert.equal(hDefault.floorY0Mm, 900);
  assert.equal(hDefault.floorY1Mm, 1300);
  assert.equal(hDefault.autoFitted, false);

  // Auto-fit on short door (320mm tall at floor datum 100)
  const hShort = resolveVisualDoorHandle({ material: "mdf", swing: "left" }, S, 320, 100);
  assert.equal(hShort.autoFitted, true);
  assert.ok(hShort.effectiveLengthMm < 320, "Short door handle must auto-fit inside door bounds");

  // Engraved 12mm ball-nose @ 60mm edge offset
  const hEngraved = resolveVisualDoorHandle(
    { material: "mdf", swing: "right", visualHandle: { style: "engraved", edgeOffsetMm: 60, bitDiaMm: 12, grooveProfile: "ball-nose" } },
    S,
    1964,
    100,
  );
  assert.equal(hEngraved.insetFromEdgeMm, 60);
  assert.equal(hEngraved.config.bitDiaMm, 12);
  console.log("  PASS: Visual MDF handles (recessed 900-1300, auto-fit, engraved 12mm@60mm) with ZERO CNC impact");
}

function testKitchenDrawerPresets2And3() {
  const two = proportionedKitchenDrawerHeights(755, 2);
  assert.deepEqual(two, [300, 455], "2-drawer kitchen preset must be [300, rem]");

  const three = proportionedKitchenDrawerHeights(755, 3);
  assert.deepEqual(three, [300, 300, 155], "3-drawer kitchen preset must be [300, 300, rem]");

  const drs = three.map((h) => mkDrawer(h));
  const ys = drs.map((d, i) => effectiveDrawerHoleY(d, drs, true, i, S));
  assert.deepEqual(ys, [75, 375, 645], "3-drawer kitchen slide Y offsets must equal [75, 375, 645]");
  console.log("  PASS: Kitchen 2/3-drawer presets [300, rem] & [300, 300, rem] with Y=[75, 375, 645]");
}

function testCornerCoverShapeAndExtensions() {
  const diag = makeCabinet("cornerBase", 900, 720, 900, "Diag Corner", S);
  diag.cornerSpec = { ...defaultCornerSpec("diagonal", diag), backLeftMm: 900, backRightMm: 900, returnDepthMm: 560 };
  const diagEdges = getCornerCoverExtensionEdges(diag);
  assert.equal(diagEdges.canExtendE3, true);
  assert.equal(diagEdges.canExtendE4, false);

  const polyArea = (pts: [number, number][]) => {
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      a += x1 * y2 - x2 * y1;
    }
    return Math.abs(a) / 2;
  };

  const diagBaseGeom = resolveCornerGeometry(diag);
  const diagCoverOff = buildCornerCoverOutline(diag, { extendE3: false, extendE4: false });
  assert.equal(diagCoverOff.outline.length, diagBaseGeom.outline.length, "OFF cover matches cabinet polygon vertex count");
  assert.equal(diagCoverOff.extendedEdges.length, 0);

  const diagCoverOn = buildCornerCoverOutline(diag, { extendE3: true, extendE4: false });
  assert.deepEqual(diagCoverOn.extendedEdges, ["e3"]);
  assert.ok(polyArea(diagCoverOn.outline) > polyArea(diagCoverOff.outline) + 5000, "+20mm e3 must expand diagonal cover area outward");

  const magic = makeCabinet("cornerBase", 900, 720, 900, "Magic L Corner", S);
  magic.cornerSpec = { ...defaultCornerSpec("lazySusan", magic), backLeftMm: 900, backRightMm: 900, returnDepthMm: 560 };
  const magicEdges = getCornerCoverExtensionEdges(magic);
  assert.equal(magicEdges.canExtendE3, true);
  assert.equal(magicEdges.canExtendE4, true);

  const mOff = buildCornerCoverOutline(magic, { extendE3: false, extendE4: false });
  const mE3 = buildCornerCoverOutline(magic, { extendE3: true, extendE4: false });
  const mE4 = buildCornerCoverOutline(magic, { extendE3: false, extendE4: true });
  const mBoth = buildCornerCoverOutline(magic, { extendE3: true, extendE4: true });
  assert.deepEqual(mE3.extendedEdges, ["e3"]);
  assert.deepEqual(mE4.extendedEdges, ["e4"]);
  assert.deepEqual(mBoth.extendedEdges.sort(), ["e3", "e4"]);
  assert.equal(mBoth.w, mOff.w, "Extending inner L door edges preserves 900mm outer wall width");
  assert.equal(mBoth.h, mOff.h, "Extending inner L door edges preserves 900mm outer wall depth");
  assert.ok(polyArea(mE3.outline) > polyArea(mOff.outline) + 5000, "e3 +20mm expands L-corner cover area outward");
  assert.ok(polyArea(mE4.outline) > polyArea(mOff.outline) + 5000, "e4 +20mm expands L-corner cover area outward");
  assert.ok(polyArea(mBoth.outline) > polyArea(mE3.outline) + 5000, "e3+e4 expands more than e3 alone");
  console.log("  PASS: Corner shape-matched covers with OFF-by-default independent +20mm e3/e4 extensions");
}

function testConstructionColorDefaultOnAndArrowNav() {
  assert.equal(DEFAULT_SETTINGS.constructionColorMode, true, "Construction Color Mode must default ON");

  const gA = "grp-alpha";
  const gB = "grp-beta";
  const mk = (name: string, groupId: string) => ({ ...makeCabinet("tall", 800, 1000, 600, name, S), groupId });
  const a1 = mk("A1", gA);
  const a2 = mk("A2", gA);
  const a3 = mk("A3", gA);
  const a4 = mk("A4", gA);
  const a5 = mk("A5", gA);
  const a6 = mk("A6", gA);
  const b1 = mk("B1", gB);

  const allCabs = [a1, a2, a3, a4, a5, a6, b1];
  const run: CabinetRun = {
    id: "nav-run",
    name: "Nav Grid",
    cabinetIds: allCabs.map((c) => c.id),
    gridCells: toPersistedGridCells([
      ...autoArrangeGridCells([a1, a2, a3, a4, a5, a6], 3),
      { cabinetId: b1.id, row: 0, col: 3, rowSpan: 1, colSpan: 1 },
    ]),
  };
  const solved = solveAssembly(run, allCabs, S);

  // Spatial L/R/U/D strictly inside group A
  assert.equal(findSpatialNeighborCabinet(allCabs, a1.id, gA, "right", solved), a2.id);
  assert.equal(findSpatialNeighborCabinet(allCabs, a2.id, gA, "left", solved), a1.id);
  assert.equal(findSpatialNeighborCabinet(allCabs, a1.id, gA, "up", solved), a4.id);
  assert.equal(findSpatialNeighborCabinet(allCabs, a4.id, gA, "down", solved), a1.id);
  assert.equal(findSpatialNeighborCabinet(allCabs, a3.id, gA, "right", solved), null, "Must NOT cross from Group A into Group B");
  assert.equal(findSpatialNeighborCabinet(allCabs, a1.id, gA, "left", solved), null, "Must stop cleanly at left edge");
  assert.equal(findSpatialNeighborCabinet(allCabs, a4.id, gA, "up", solved), null, "Must stop cleanly at top edge");
  console.log("  PASS: Construction Color Mode default ON & group-scoped arrow-key spatial navigation");
}

function testMoveCabinetBetweenWalls() {
  const b1 = makeCabinet("base", 800, 720, 600, "Back 1", S);
  const l1 = makeCabinet("base", 900, 720, 600, "Left 1", S);
  const cells = [
    { cabinetId: b1.id, row: 0, col: 0, wall: "back" as const },
    { cabinetId: l1.id, row: 0, col: 0, wall: "left" as const },
  ];

  const movedFree = moveCabinetToWall(cells, b1.id, "right", 0, 0);
  assert.equal(movedFree.collision, undefined, "Moving to empty right wall should have no collision");
  assert.equal(movedFree.cells.find((c) => c.cabinetId === b1.id)?.wall, "right");
  assert.equal(movedFree.placedCol, 0);

  const movedCollide = moveCabinetToWall(cells, b1.id, "left", 0, 0);
  assert.ok(movedCollide.collision, "Moving onto occupied slot must report collision warning");
  assert.equal(movedCollide.placedCol, 1, "Smart snap must place in next free column");
  assert.equal(b1.width, 800, "Cabinet dimensions must stay untouched");
  console.log("  PASS: Move cabinet between walls with collision warning & smart snap");
}

function testQuantityVisualizationZeroDuplication() {
  const cabA = { ...makeCabinet("base", 600, 720, 600, "Drawer Unit A", S), qty: 3 };
  const cabB = { ...makeCabinet("base", 800, 720, 600, "Unit B", S), qty: 1 };
  const run: CabinetRun = {
    id: "qty-run",
    name: "Qty Expansion",
    cabinetIds: [cabA.id, cabB.id],
    gridCells: [
      { cabinetId: cabA.id, row: 0, col: 0 },
      { cabinetId: cabB.id, row: 0, col: 1 },
    ],
    expandQuantities: true,
    quantitySpacingMm: 20,
  };

  const s3 = solveAssembly(run, [cabA, cabB], S);
  assert.equal(s3.units.length, 4, "qty=3 + qty=1 must display 4 visual instances");
  assert.equal(cabA.qty, 3, "Source cab.qty must NEVER be mutated");
  assert.equal(s3.units[0].tag, "C11");
  assert.equal(s3.units[1].tag, "C12");
  assert.equal(s3.units[2].tag, "C13");
  assert.equal(s3.units[1].x - (s3.units[0].x + s3.units[0].width), 20, "Instance spacing must equal quantitySpacingMm");
  const clones = buildPositionedAssemblyCabinets(s3);
  assert.ok(clones.every((cl) => cl.qty === 1), "Display clones carry qty=1");
  assert.equal(new Set(clones.map((cl) => cl.id)).size, 4, "Display clones have unique instance keys");

  const s4 = solveAssembly(run, [{ ...cabA, qty: 4 }, cabB], S);
  assert.equal(s4.units.length, 5, "Updating qty 3->4 expands to 5 instances");
  const s2 = solveAssembly(run, [{ ...cabA, qty: 2 }, cabB], S);
  assert.equal(s2.units.length, 3, "Updating qty 4->2 shrinks to 3 instances");
  const sOff = solveAssembly({ ...run, expandQuantities: false }, [cabA, cabB], S);
  assert.equal(sOff.units.length, 2, "Disabling expandQuantities collapses back to 2");
  console.log("  PASS: Quantity visualization expansion (3->4->2, spacing, zero manufacturing duplication)");
}

function testGroupBasedExportFilenames() {
  assert.equal(sanitizeExportFilename("Master Bedroom Wardrobe", "Report", "pdf"), "Master_Bedroom_Wardrobe_Report.pdf");
  assert.equal(sanitizeExportFilename("Kitchen: North/Wall *2*", "Report", "html"), "Kitchen_North_Wall_2_Report.html");

  const reg = new Map<string, number>();
  assert.equal(nextExportFilename("Master Bedroom Wardrobe", "Report", "html", reg), "Master_Bedroom_Wardrobe_Report.html");
  assert.equal(nextExportFilename("Master Bedroom Wardrobe", "Report", "html", reg), "Master_Bedroom_Wardrobe_Report_2.html");
  assert.equal(nextExportFilename("Master Bedroom Wardrobe", "Report", "html", reg), "Master_Bedroom_Wardrobe_Report_3.html");
  console.log("  PASS: Group-based sanitized export filenames with duplicate suffixing");
}

function testMultiAssemblyGroupAssignment() {
  const groups: CabinetGroup[] = [
    { id: "g1", name: "Master Wardrobe" },
    { id: "g2", name: "Kitchen Back" },
    { id: "g3", name: "Utility Pantry" },
  ];
  const runs: CabinetRun[] = [
    { id: "r1", name: "Assembly 1", cabinetIds: [], assignedGroupIds: ["g1"] },
    { id: "r2", name: "Assembly 2", cabinetIds: [], assignedGroupIds: ["g2"] },
  ];

  const hidden = getAvailableGroupsForRun(groups, runs, "r1", false);
  assert.deepEqual(hidden.map((x) => x.group.id), ["g1", "g3"], "Used group g2 must be hidden by default from r1");

  const shown = getAvailableGroupsForRun(groups, runs, "r1", true);
  assert.equal(shown.length, 3, "Show Used filter must reveal all 3 groups");
  assert.equal(shown.find((x) => x.group.id === "g2")?.usedBy?.runId, "r2");
  assert.equal(shown.find((x) => x.group.id === "g1")?.inActiveRun, true);
  console.log("  PASS: Multiple assemblies hide/show used groups and prevent accidental duplication");
}

function testDepthAlignmentReferencesAndMultiWall() {
  const bot = makeCabinet("base", 600, 720, 600, "Bottom 600", S);
  const top = makeCabinet("wall", 600, 600, 450, "Top 450", S);
  const adj = makeCabinet("base", 600, 720, 500, "Adj 500", S);
  const baseRun: CabinetRun = {
    id: "dref-run",
    name: "Depth Ref",
    cabinetIds: [bot.id, top.id, adj.id],
    gridCells: [
      { cabinetId: bot.id, row: 0, col: 0 },
      { cabinetId: top.id, row: 1, col: 0 },
      { cabinetId: adj.id, row: 0, col: 1 },
    ],
  };

  const colFront = solveAssembly({ ...baseRun, depthAlign: "front", depthAlignRef: "column-bottom" }, [bot, top, adj], S);
  assert.equal(colFront.unitById.get(bot.id)!.z, 0);
  assert.equal(colFront.unitById.get(top.id)!.z, 150, "450 top aligns front to 600 column bottom -> Z=150");

  const colOffset = solveAssembly({ ...baseRun, depthAlign: "offset", depthAlignRef: "column-bottom", customDepthOffsetMm: 50 }, [bot, top, adj], S);
  assert.equal(colOffset.unitById.get(bot.id)!.z, 0, "Bottom anchor stays at 0");
  assert.equal(colOffset.unitById.get(top.id)!.z, 50, "Top shifts +50mm relative to bottom anchor");

  const adjFront = solveAssembly({ ...baseRun, depthAlign: "front", depthAlignRef: "adjacent", depthAlignRefCabinetId: adj.id }, [bot, top, adj], S);
  const adjUnit = adjFront.unitById.get(adj.id)!;
  const topUnit = adjFront.unitById.get(top.id)!;
  const botUnit = adjFront.unitById.get(bot.id)!;
  assert.equal(botUnit.z, 0, "Deepest unit sits at rear wall datum Z=0 (no negative Z)");
  assert.equal(topUnit.z - adjUnit.z, 50, "450 top aligns front +50mm ahead of 500 ref cab");
  assert.equal(topUnit.z + topUnit.depth, adjUnit.z + adjUnit.depth, "Front faces of top and ref cab align identically");
  assert.equal(botUnit.z + botUnit.depth, adjUnit.z + adjUnit.depth, "Front faces of bottom and ref cab align identically");

  // Multi-wall rotated local depth alignment
  const lRun: CabinetRun = {
    id: "l-align",
    name: "L Depth Align",
    shape: "l-left",
    depthAlign: "front",
    cabinetIds: [bot.id, top.id],
    gridCells: [
      { cabinetId: bot.id, row: 0, col: 0, wall: "left" },
      { cabinetId: top.id, row: 1, col: 0, wall: "left" },
    ],
  };
  const multi = solveMultiWallAssembly(lRun, [bot, top], S);
  assert.equal(multi.walls.left.unitById.get(top.id)!.z, 150, "Wall-local depth align computes before 90deg rotation");
  console.log("  PASS: Depth alignment references (column-bottom, adjacent, offset, multi-wall)");
}

function testHandlesGlassEngravingAndStudioElements() {
  // Handle finishes include all 6 required options
  const keys = Object.keys(INTEGRATED_HANDLE_FINISHES);
  assert.deepEqual(keys, ["match", "white", "beige", "grey", "black", "green"]);
  assert.equal(resolveIntegratedHandleFinish("black").color, "#1e293b");
  assert.equal(resolveIntegratedHandleFinish("match", "#c95b42").color, "#c95b42");

  // Build baseline door cabinet
  const mkCab = (door: DoorSpec) => {
    const c = makeCabinet("tall", 800, 2000, 600, "Visual Cab", S);
    c.rows = [{ id: "r0", h: 1864, columns: [mkColumn({ id: "c0", width: 0, shelves: 2, door })] }];
    return c;
  };
  const baseDoor: DoorSpec = {
    type: "double",
    swing: "left",
    material: "mdf",
    finish: "lacquer",
    profile: "flat",
    hingeSide: "left",
    hingeCount: 4,
  };
  const baseCab = mkCab(baseDoor);
  const decoratedCab = {
    ...baseCab,
    rows: [
      {
        ...baseCab.rows[0],
        columns: [
          {
            ...baseCab.rows[0].columns[0],
            door: {
              ...baseDoor,
              visualHandle: { enabled: true, style: "recessed" as const, finish: "green" as const, lengthMm: 400, bottomFromFloorMm: 900 },
              decorativeEngraving: { enabled: true, pattern: "fluted" as const, orientation: "vertical" as const, spacingMm: 60, grooveWidthMm: 12, grooveDepthMm: 4 },
            },
          },
        ],
      },
    ],
  };
  const baseParts = generateCabinetParts(baseCab, S);
  const decoratedParts = generateCabinetParts(decoratedCab, S);
  assert.deepEqual(decoratedParts, baseParts, "Visual handle finishes & decorative engraving MUST NEVER affect CNC/cut list");

  // Glass & engraving resolvers
  const gf = resolveBlackFrameGlass({ ...baseDoor, material: "glass", blackFrameGlass: { enabled: true, frameWidthMm: 24, glassTint: "#1e293b", glassOpacity: 0.4 } });
  assert.equal(gf.enabled, true);
  assert.equal(gf.frameWidthMm, 24);
  assert.equal(gf.glassOpacity, 0.4);
  const eng = resolveDecorativeEngraving({ ...baseDoor, decorativeEngraving: { enabled: true, pattern: "miter-frame", orientation: "horizontal", spacingMm: 45, grooveWidthMm: 12, grooveDepthMm: 4, edgeOffsetMm: 60, bitDiaMm: 12 } });
  assert.equal(eng.enabled, true);
  assert.equal(eng.pattern, "miter-frame");

  // Studio presentation elements resize parametrically with cabinet width & stay excluded from CNC
  const c1 = mkCab({ ...baseDoor, material: "glass" });
  const run: CabinetRun = {
    id: "studio-el-run",
    name: "Studio El Test",
    cabinetIds: [c1.id],
    gridCells: [{ cabinetId: c1.id, row: 0, col: 0 }],
    studioElements: [
      {
        id: "el-glass",
        kind: "black-frame-glass",
        name: "Full Glass Door",
        wall: "back",
        targetCabinetIds: [c1.id],
        presentationOnly: true,
      },
      {
        id: "el-top",
        kind: "top-cover",
        name: "Top Crown Cover",
        wall: "back",
        targetCabinetIds: [c1.id],
        thicknessMm: 18,
        presentationOnly: true,
      },
    ],
  };
  const m1 = solveMultiWallAssembly(run, [c1], S);
  const el1 = solveStudioElements(run, m1);
  assert.equal(el1[0].width, 800);
  assert.equal(el1[1].height, 18);

  const m2 = solveMultiWallAssembly(run, [{ ...c1, width: 1000 }], S);
  const el2 = solveStudioElements(run, m2);
  assert.equal(el2[0].width, 1000, "Studio element must auto-resize when cabinet width changes");
  assert.equal(el2[1].width, 1000, "Top cover must auto-resize when cabinet width changes");

  // Glass door renders in 2D SVG elevation + Studio schedule & 6-view renders appear in HTML report
  const glassSvg = buildFrontElevationSheetSvg(m1.walls.back, { projectName: "Glass" }).svg;
  assert.ok(glassSvg.includes("#14171c"), "Black-frame glass door must render matte black perimeter in SVG");
  assert.ok(glassSvg.includes("GLASS"), "Black-frame glass door must be labeled in elevation SVG");

  const html = buildAssemblyHtmlReport(m1, {
    projectName: "Suite",
    groupName: "Master Bedroom Wardrobe",
    studioElements: el1,
    fourViews: {
      topPng: "data:image/png;base64,T=",
      leftPng: "data:image/png;base64,L=",
      rightPng: "data:image/png;base64,R=",
      backPng: "data:image/png;base64,B=",
      isoPng: "data:image/png;base64,I=",
      frontPng: "data:image/png;base64,F=",
      wallCaptures: [{ wallId: "back", label: "Back Wall Front Elevation", png: "data:image/png;base64,WB=" }],
    },
  });
  assert.ok(html.includes("Master_Bedroom_Wardrobe_Report"), "HTML title must use sanitized group filename");
  assert.ok(html.includes("05 · BACK VIEW") && html.includes("06 · RIGHT VIEW"), "HTML report must render Back & Right views");
  assert.ok(html.includes("Captured Wall Front Elevations"), "HTML report must render captured wall elevations");
  assert.ok(html.includes("Studio Doors &amp; Cover Panels Schedule"), "HTML report must include presentation-only Studio schedule");
  assert.ok(html.includes("Presentation Only"), "Studio elements must be marked Presentation Only");
  console.log("  PASS: Integrated handle finishes, Black Frame Glass, Decorative Engraving, Studio Elements & 6-view HTML report");
}

console.log("Running assemblyModel.regression.test.ts...");
testSixCabinetWardrobe3x2();
testSpanningEmptyCellsAndCollisions();
testLiveDimensionUpdate();
testSixCabinetDrawingsAndPdfPack();
testDeleteRunResetsManualShelves();
testAutoArrangeGroupAndMultiWallLU();
testCadMultiWallAndHtmlStudioReport();
testDepthAlignmentModes();
testConstructionColorCoding();
testCompleteDimensionVisibility();
testCabinetStudioSixPageReport();
testVisualMdfHandlesNeverAffectCnc();
testKitchenDrawerPresets2And3();
testCornerCoverShapeAndExtensions();
testConstructionColorDefaultOnAndArrowNav();
testMoveCabinetBetweenWalls();
testQuantityVisualizationZeroDuplication();
testGroupBasedExportFilenames();
testMultiAssemblyGroupAssignment();
testDepthAlignmentReferencesAndMultiWall();
testHandlesGlassEngravingAndStudioElements();
console.log("assemblyModel.regression.test.ts: ALL PASSED");
