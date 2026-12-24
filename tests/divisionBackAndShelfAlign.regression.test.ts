import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet, mkColumn, mkDrawer } from "../src/lib/defaults";
import { generateCabinetParts, resolveCabinetBackPlan } from "../src/lib/model";
import {
  applyRunShelfAlignment,
  computeRunShelfAlignment,
  extractCabAlignmentLayout,
  resetRunShelfAlignment,
} from "../src/lib/shelfAlignment";
import type { CabinetRun, Settings } from "../src/types";

function makeSettings(overrides: Partial<Settings> = {}): Settings {
  return { ...DEFAULT_SETTINGS, ...overrides };
}

function testAllDivisionsOnEmitsSingleFullBack() {
  const S = makeSettings();
  const cab = makeCabinet("tall", 1800, 2100, 580, "Cab-Full", S);
  cab.hasBack = true;
  cab.rows = [
    {
      id: "r1",
      h: 2100 - S.kickHeight,
      columns: [
        mkColumn({ id: "c1", shelves: 3 }),
        mkColumn({ id: "c2", shelves: 3 }),
        mkColumn({ id: "c3", shelves: 3 }),
      ],
    },
  ];
  const plan = resolveCabinetBackPlan(cab, S);
  assert.equal(plan.mode, "full");
  assert.equal(plan.isFullBack, true);
  assert.equal(plan.totalDivisions, 3);
  assert.equal(plan.enabledDivisions, 3);

  // Oversized 1800×2100 full back exceeds default 1220mm sheet width so it auto-splits into Back A + Back B
  const splitParts = generateCabinetParts(cab, S);
  const splitBacks = splitParts.filter((p) => p.name.startsWith("Back"));
  assert.deepEqual(
    splitBacks.map((p) => p.name).sort(),
    ["Back A", "Back B"],
    "Oversized 1800×2100 full back should auto-split into Back A + Back B",
  );

  // Sheet-fitting 1100×2100 full back emits 1 single full Back panel
  const fitCab = makeCabinet("tall", 1100, 2100, 580, "Cab-Full-Fit", S);
  fitCab.hasBack = true;
  fitCab.rows = [
    {
      id: "r1",
      h: 2100 - S.kickHeight,
      columns: [
        mkColumn({ id: "c1", shelves: 3 }),
        mkColumn({ id: "c2", shelves: 3 }),
      ],
    },
  ];
  const fitParts = generateCabinetParts(fitCab, S);
  const fitBacks = fitParts.filter((p) => p.name.startsWith("Back"));
  assert.equal(fitBacks.length, 1, "All ON divisions fitting on one sheet should keep 1 single full Back panel");
  assert.equal(fitBacks[0].name, "Back");
  console.log("  PASS: all divisions ON -> 1 single full Back (and Back A + Back B when oversized)");
}

function testPartialBackEmitsSizedDivisionBacksAndRespectsMaterial() {
  const S = makeSettings({ bodyThk: 18, backThk: 6, kickHeight: 100 });
  const cab = makeCabinet("tall", 1800, 2100, 580, "Cab-Partial", S);
  cab.hasBack = true;
  cab.backMaterial = "veneer";
  cab.rows = [
    {
      id: "r1",
      h: 2000,
      columns: [
        mkColumn({ id: "c1", shelves: 2, hasBack: true }),
        mkColumn({ id: "c2", shelves: 2, hasBack: false }),
        mkColumn({ id: "c3", shelves: 2, hasBack: true }),
      ],
    },
  ];

  const plan = resolveCabinetBackPlan(cab, S);
  assert.equal(plan.mode, "partial");
  assert.equal(plan.totalDivisions, 3);
  assert.equal(plan.enabledDivisions, 2);
  assert.equal(plan.panels.length, 2);
  assert.equal(plan.disabledBounds.length, 1);
  assert.equal(plan.disabledBounds[0].id, "c2");

  const veneerParts = generateCabinetParts(cab, S);
  const veneerBacks = veneerParts.filter((p) => p.name.startsWith("Back"));
  assert.equal(veneerBacks.length, 2, "Expected 2 division back panels");
  assert.deepEqual(
    veneerBacks.map((p) => p.name).sort(),
    ["Back R1C1", "Back R1C3"],
  );
  assert.ok(veneerBacks.every((p) => p.thickness === S.backThk), "Veneer back must use S.backThk");
  assert.ok(veneerBacks.every((p) => p.material === "back"), "Veneer back must use back material");

  // Switch to plywood back material -> thickness & material follow cabinet back choice
  cab.backMaterial = "plywood";
  const plyParts = generateCabinetParts(cab, S);
  const plyBacks = plyParts.filter((p) => p.name.startsWith("Back"));
  assert.equal(plyBacks.length, 2);
  assert.ok(plyBacks.every((p) => p.thickness === S.bodyThk), "Plywood back must use S.bodyThk");
  assert.ok(plyBacks.every((p) => p.material === "plywood"), "Plywood back must use plywood material");

  // Check grooved mode skips outer side grooves only where bay is OFF (turning c1 OFF removes left side groove)
  const groovedMethod = (S.manufacturingMethods ?? []).find((m) => m.backMode === "grooved");
  if (groovedMethod) {
    const gCab = {
      ...cab,
      methodId: groovedMethod.id,
      rows: [
        {
          id: "r1",
          h: 2000,
          columns: [
            mkColumn({ id: "c1", hasBack: false }),
            mkColumn({ id: "c2", hasBack: true }),
          ],
        },
      ],
    };
    const gParts = generateCabinetParts(gCab, S);
    const sideL = gParts.find((p) => p.panelKey === "side-L");
    const sideR = gParts.find((p) => p.panelKey === "side-R");
    const leftGrooves = (sideL?.grooves ?? []).filter((g) => g.label?.toLowerCase().includes("back"));
    const rightGrooves = (sideR?.grooves ?? []).filter((g) => g.label?.toLowerCase().includes("back"));
    assert.equal(leftGrooves.length, 0, "OFF left bay must skip left side back groove");
    assert.ok(rightGrooves.length >= 1, "ON right bay must retain right side back groove");
  }
  console.log("  PASS: partial back emits sized division backs with material/mounting parity");
}

function testAllDivisionsOffEmitsZeroBacksAndGrooves() {
  const S = makeSettings({ bodyThk: 18, backThk: 6, kickHeight: 100 });
  const cab = makeCabinet("tall", 1200, 2100, 580, "Cab-None", S);
  cab.hasBack = true;
  cab.rows = [
    {
      id: "r1",
      h: 2000,
      columns: [
        mkColumn({ id: "c1", hasBack: false }),
        mkColumn({ id: "c2", hasBack: false }),
      ],
    },
  ];
  const plan = resolveCabinetBackPlan(cab, S);
  assert.equal(plan.mode, "none");
  assert.equal(plan.enabledDivisions, 0);

  const parts = generateCabinetParts(cab, S);
  const backs = parts.filter((p) => p.name.startsWith("Back"));
  assert.equal(backs.length, 0, "All divisions OFF must emit 0 back panels");
  const allBackGrooves = parts.flatMap((p) => (p.grooves ?? []).filter((g) => g.label?.toLowerCase().includes("back")));
  assert.equal(allBackGrooves.length, 0, "All divisions OFF must emit 0 back grooves");
  console.log("  PASS: all divisions OFF -> 0 back panels & 0 back grooves");
}

function testNestedSubRowsAndStackedBoxesRespectDivisionBack() {
  const S = makeSettings({ bodyThk: 18, backThk: 6, kickHeight: 100 });
  const cab = makeCabinet("tall", 1200, 2200, 580, "Cab-Nested", S);
  cab.hasBack = true;
  cab.rows = [
    {
      id: "r1",
      h: 2100,
      columns: [
        mkColumn({
          id: "c1",
          rows: [
            { id: "sr1", h: 1050, columns: [mkColumn({ id: "sc1", hasBack: false })] },
            { id: "sr2", h: 1050, columns: [mkColumn({ id: "sc2", hasBack: true })] },
          ],
        }),
        mkColumn({ id: "c2", hasBack: true }),
      ],
    },
  ];
  const plan = resolveCabinetBackPlan(cab, S);
  assert.equal(plan.mode, "partial");
  assert.equal(plan.totalDivisions, 3);
  assert.equal(plan.enabledDivisions, 2);
  assert.equal(plan.disabledBounds[0].id, "sc1");
  const backs = generateCabinetParts(cab, S).filter((p) => p.name.startsWith("Back"));
  assert.equal(backs.length, 2, "Nested row OFF bay must emit 2 remaining backs");

  // Stacked boxes: box 0 partial, box 1 full
  const stacked = makeCabinet("tall", 1000, 2600, 580, "Cab-Stack", S);
  stacked.hasBack = true;
  stacked.stackBoxes = 2;
  stacked.boxHeights = [2000, 600];
  stacked.rows = [
    {
      id: "br0",
      box: 0,
      h: 1900,
      columns: [
        mkColumn({ id: "b0c1", hasBack: true }),
        mkColumn({ id: "b0c2", hasBack: false }),
      ],
    },
    {
      id: "br1",
      box: 1,
      h: 600,
      columns: [
        mkColumn({ id: "b1c1", hasBack: true }),
      ],
    },
  ];
  const stackParts = generateCabinetParts(stacked, S).filter((p) => p.name.startsWith("Back"));
  assert.ok(stackParts.length === 2, `Expected 1 partial back in box 0 + 1 full back in box 1, got ${stackParts.length}: ${stackParts.map((p) => p.name).join(", ")}`);
  console.log("  PASS: nested sub-rows and stacked boxes respect division hasBack");
}

function testThreeCabinetRunShelfAlignmentAndReset() {
  const S = makeSettings({ bodyThk: 18, kickHeight: 100, railSuitsH: 1100, railShelfMinGap: 250 });

  // Cab 1: hanging rail + shelf above (kick 100)
  const cabRail = makeCabinet("tall", 800, 2100, 580, "Wardrobe-Rail", S);
  cabRail.kickOverride = 100;
  cabRail.rows = [
    {
      id: "r1",
      h: 2000,
      columns: [
        mkColumn({
          id: "col-rail",
          rail: "suits",
          railHeight: 1100,
          railShelf: true,
          railShelfMode: "auto",
          shelves: 0,
        }),
      ],
    },
  ];

  // Cab 2: 60 cm drawer bank + shelves above (different kick 120 -> verifies floor-datum normalization!)
  const cabDrawers = makeCabinet("tall", 600, 2100, 580, "Wardrobe-Drawers", S);
  cabDrawers.kickOverride = 120;
  cabDrawers.rows = [
    {
      id: "r2",
      h: 1980,
      columns: [
        mkColumn({
          id: "col-drw",
          drawers: [mkDrawer(200), mkDrawer(200), mkDrawer(200)],
          shelves: 3,
          shelfMode: "auto",
        }),
      ],
    },
  ];

  // Cab 3: all shelves (kick 100)
  const cabShelves = makeCabinet("tall", 600, 2100, 580, "Wardrobe-Shelves", S);
  cabShelves.kickOverride = 100;
  cabShelves.rows = [
    {
      id: "r3",
      h: 2000,
      columns: [
        mkColumn({
          id: "col-shf",
          shelves: 5,
          shelfMode: "auto",
        }),
      ],
    },
  ];

  const run: CabinetRun = {
    id: "run-1",
    name: "Bedroom Wall",
    cabinetIds: [cabRail.id, cabDrawers.id, cabShelves.id],
    toleranceMm: 45,
    lockAnchors: true,
  };

  const cabinets = [cabRail, cabDrawers, cabShelves];
  const drawerLayout = extractCabAlignmentLayout(cabDrawers, S).layout;
  assert.equal(drawerLayout.protectedBands.length, 1);
  assert.equal(drawerLayout.protectedBands[0].kind, "drawers");

  const plan = computeRunShelfAlignment(run, cabinets, S);
  assert.equal(plan.cabinets.length, 3);
  assert.ok(plan.datums.length > 0, "Expected at least one shared floor datum line");

  const drawerAssignment = plan.assignments.find((a) => a.zone.cabId === cabDrawers.id)!;
  const drawerTopFloorY = drawerLayout.protectedBands[0].topFloorY;
  assert.ok(
    drawerAssignment.floorYs.every((fy) => fy >= drawerTopFloorY + 59),
    `Shelves in drawer cab must stay above drawer bank (${drawerTopFloorY}mm): ${drawerAssignment.floorYs}`,
  );

  const railLayout = extractCabAlignmentLayout(cabRail, S).layout;
  const railAssignment = plan.assignments.find((a) => a.zone.cabId === cabRail.id)!;
  const railTopFloorY = railLayout.protectedBands[0].topFloorY;
  assert.ok(
    railAssignment.floorYs.every((fy) => fy >= railTopFloorY - 1),
    `Rail shelf must stay at/above hanging rail clearance (${railTopFloorY}mm): ${railAssignment.floorYs}`,
  );

  // Verify shared floor Y alignment actually hits multiple cabinets
  const shelfAssignment = plan.assignments.find((a) => a.zone.cabId === cabShelves.id)!;
  const sharedHit = shelfAssignment.floorYs.some((fy) =>
    drawerAssignment.floorYs.some((dy) => Math.abs(fy - dy) <= 1) ||
    railAssignment.floorYs.some((ry) => Math.abs(fy - ry) <= 1),
  );
  assert.ok(sharedHit, "Expected all-shelf cabinet to snap at least one shelf onto a neighbor's floor datum");

  // Apply -> writes explicit manual modes
  const applied = applyRunShelfAlignment(cabinets, plan);
  const appliedShelvesCol = applied.find((c) => c.id === cabShelves.id)!.rows[0].columns[0];
  assert.equal(appliedShelvesCol.shelfMode, "manual");
  assert.ok((appliedShelvesCol.shelfPositions?.length ?? 0) > 0);
  const appliedRailCol = applied.find((c) => c.id === cabRail.id)!.rows[0].columns[0];
  assert.equal(appliedRailCol.railShelfMode, "manual");

  // Reset -> restores auto mode and clears manual positions
  const reset = resetRunShelfAlignment(applied, run.cabinetIds);
  const resetShelvesCol = reset.find((c) => c.id === cabShelves.id)!.rows[0].columns[0];
  assert.equal(resetShelvesCol.shelfMode, "auto");
  assert.equal(resetShelvesCol.shelfPositions, undefined);
  const resetRailCol = reset.find((c) => c.id === cabRail.id)!.rows[0].columns[0];
  assert.equal(resetRailCol.railShelfMode, "auto");
  assert.equal(resetRailCol.shelfPositions, undefined);

  console.log("  PASS: 3-cabinet run alignment honors floor datums, protected zones, and reset-to-auto");
}

console.log("Running division back & shelf alignment regression tests...");
testAllDivisionsOnEmitsSingleFullBack();
testPartialBackEmitsSizedDivisionBacksAndRespectsMaterial();
testAllDivisionsOffEmitsZeroBacksAndGrooves();
testNestedSubRowsAndStackedBoxesRespectDivisionBack();
testThreeCabinetRunShelfAlignmentAndReset();
console.log("ALL division back & shelf alignment tests PASSED.");
