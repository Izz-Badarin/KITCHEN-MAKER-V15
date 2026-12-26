import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, migrateSettings } from "../src/lib/defaults";
import {
  applyGroupNestModeChoice,
  auditSheetPlacementsDetailed,
  nestParts,
  stripGroupComparisonCandidates,
  type NestGroup,
} from "../src/lib/nesting";
import { buildDxfFromSheets } from "../src/lib/dxf";
import { generateCncSheetProgram } from "../src/lib/gcode";
import type { Part, Settings } from "../src/types";

function makePart(
  id: string,
  groupId: string,
  groupName: string,
  w: number,
  h: number,
  opts: Partial<Part> = {},
): Part {
  return {
    cabId: `cab-${groupId}-${id}`,
    cabName: `${groupName}_${id}`,
    name: opts.name ?? `Panel_${id}`,
    panelKey: opts.panelKey ?? "door",
    w,
    h,
    qty: opts.qty ?? 1,
    material: opts.material ?? "plywood",
    thickness: opts.thickness ?? 18,
    grain: opts.grain ?? true,
    band: {},
    holes: [],
    grooves: [],
    groupId,
    groupName,
    ...opts,
  };
}

function baseSettings(overrides: Partial<Settings> = {}): Settings {
  return {
    ...DEFAULT_SETTINGS,
    sheetW: 1220,
    sheetH: 2440,
    sheetMargin: 10,
    bitDiameter: 6,
    partClearance: 6.01,
    grainLock: true,
    spareKickFillEnabled: false,
    qarnawiSpareKick115Fill: false,
    groupNestMode: "group-priority",
    groupNestMaxExtraSheets: 1,
    groupNestOrderIds: ["g1", "g2", "g3"],
    ...overrides,
  };
}

function multisetFromParts(parts: Part[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const p of parts) {
    const k = `${p.groupId ?? ""}|${p.cabId}|${p.name}|${p.w}x${p.h}`;
    m.set(k, (m.get(k) ?? 0) + p.qty);
  }
  return m;
}

function multisetFromGroup(g: NestGroup): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of g.sheets) {
    for (const pl of s.placed) {
      const p = pl.part;
      const k = `${p.groupId ?? ""}|${p.cabId}|${p.name}|${p.w}x${p.h}`;
      m.set(k, (m.get(k) ?? 0) + 1);
    }
  }
  return m;
}

function assertConservation(parts: Part[], g: NestGroup, label: string): void {
  const expected = multisetFromParts(parts);
  const actual = multisetFromGroup(g);
  assert.equal(actual.size, expected.size, `${label}: distinct part count mismatch`);
  for (const [k, expQty] of expected.entries()) {
    assert.equal(actual.get(k) ?? 0, expQty, `${label}: quantity mismatch for ${k}`);
  }
  assert.equal(g.unplaced, 0, `${label}: expected 0 unplaced parts`);
}

function assertZeroAuditErrors(g: NestGroup, S: Settings, label: string): void {
  for (const s of g.sheets) {
    const audit = auditSheetPlacementsDetailed(s, {
      margin: S.sheetMargin,
      clearance: S.partClearance,
      origin: S.cncSimulation.origin,
      clampAxis: g.clampAxis ?? "X",
      bitDiameter: S.bitDiameter,
    });
    assert.equal(
      audit.isValid,
      true,
      `${label} sheet #${s.index + 1} failed audit: ${audit.totalConflicts} conflict(s)`,
    );
  }
}

// =========================================================================
// Fixture A: Priority ordering & strict filler order (TEST 1, 2, 3, 4, 8)
// - Group 1: fills ~60% of Sheet #1, leaving room for exactly 1 small filler
// - Group 2: has 1 matching small filler (eligible!) + 1 large panel
// - Group 3: has 1 matching small filler (must NOT beat Group 2!) + 1 large panel
// =========================================================================
const fixtureA: Part[] = [
  makePart("g1-main", "g1", "Group 1", 1450, 1100),
  makePart("g2-fill", "g2", "Group 2", 800, 1100),
  makePart("g2-main", "g2", "Group 2", 1500, 1100),
  makePart("g3-fill", "g3", "Group 3", 800, 1100),
  makePart("g3-main", "g3", "Group 3", 1500, 1100),
];

{
  const S = baseSettings({ groupNestMode: "group-priority" });
  const groups = nestParts(fixtureA, S);
  assert.equal(groups.length, 1, "All fixtureA parts share material & thickness");
  const g = groups[0];
  assert.ok(g.groupComparison, "groupComparison must be populated for multi-group material");
  assertZeroAuditErrors(g, S, "FixtureA group-priority");

  // TEST 1: Group 1 parts are prioritized on early sheets
  const g1Metric = g.groupComparison.groupMetrics.find((m) => m.groupId === "g1");
  const g2Metric = g.groupComparison.groupMetrics.find((m) => m.groupId === "g2");
  const g3Metric = g.groupComparison.groupMetrics.find((m) => m.groupId === "g3");
  assert.ok(g1Metric && g2Metric && g3Metric, "All 3 group metrics must be present");
  assert.equal(g1Metric.firstSheet, 1, "TEST 1: Group 1 must start on Sheet #1");
  assert.equal(g1Metric.lastSheet, 1, "TEST 1: Group 1 must finish completely on Sheet #1");
  assert.equal(g1Metric.completedParts, 1, "TEST 1: Group 1 completedParts must equal 1");
  assert.equal(g1Metric.totalParts, 1, "TEST 1: Group 1 totalParts must equal 1");
  assert.equal(g1Metric.sheetCount, 1, "TEST 1: Group 1 sheetCount must equal 1");
  console.log("  PASS TEST 1: Group 1 parts prioritized on earliest sheets");

  // TEST 2: Group 2 parts fill unused Group 1 sheet space
  const sheet1Groups = g.sheets[0].placed.map((p) => p.part.groupId);
  assert.ok(sheet1Groups.includes("g1"), "TEST 2: Sheet #1 must contain Group 1");
  assert.ok(sheet1Groups.includes("g2"), "TEST 2: Sheet #1 must pull Group 2 into leftover space");
  console.log("  PASS TEST 2: Group 2 fills unused free space on Group 1 Sheet #1");

  // TEST 3: Group 3 parts considered only after earlier eligible group parts
  assert.ok(!sheet1Groups.includes("g3"), "TEST 3: Group 3 must NOT take Sheet #1 slot before eligible Group 2 filler");
  assert.ok(g3Metric.firstSheet >= g2Metric.firstSheet, "TEST 3: Group 3 must not start before Group 2");
  console.log("  PASS TEST 3: Group 3 considered only after earlier eligible Group 2 parts");

  // TEST 4: No part missing or duplicated across all modes
  assertConservation(fixtureA, g, "TEST 4 group-priority");
  assert.equal(g.groupComparison.partConservationOk, true, "TEST 4: partConservationOk must be true");
  assertConservation(fixtureA, applyGroupNestModeChoice(g, "balanced"), "TEST 4 balanced");
  assertConservation(fixtureA, applyGroupNestModeChoice(g, "min-sheets"), "TEST 4 min-sheets");
  console.log("  PASS TEST 4: Exact part conservation across all 3 modes (zero missing/duplicated)");
}

// =========================================================================
// Fixture B: Strict Sequential > Global sheets (TEST 5, 6, 7, 8)
// Mathematical lock on usable 1200x2420, gap 6.01, fixed w=1100:
// - G1: [1050, 650] -> S1 = 1706.01 (713.99 left; neither G2 nor G3 fits)
// - G2: [1200, 900] -> S2 = 2106.01 (313.99 left; G3 750 won't fit)
// - G3: [750]       -> S3 = 750     (Sequential = 3 sheets)
// - Global: S1=[1200,1050]=2256.01, S2=[900,750,650]=2312.02 (Global = 2 sheets)
// =========================================================================
const fixtureB: Part[] = [
  makePart("g1-a", "g1", "Group 1", 1050, 1100),
  makePart("g1-b", "g1", "Group 1", 650, 1100),
  makePart("g2-a", "g2", "Group 2", 1200, 1100),
  makePart("g2-b", "g2", "Group 2", 900, 1100),
  makePart("g3-a", "g3", "Group 3", 750, 1100),
];

{
  // TEST 5: Group Priority remains selected even when requiring more sheets than global nesting
  const sPriority = baseSettings({ groupNestMode: "group-priority" });
  const gPriority = nestParts(fixtureB, sPriority)[0];
  assert.ok(gPriority.groupComparison, "FixtureB must produce groupComparison");
  assert.equal(gPriority.groupComparison.globalSheets, 2, "FixtureB global optimum must be 2 sheets");
  assert.equal(gPriority.groupComparison.sequentialSheets, 3, "FixtureB strict sequential must be 3 sheets");
  assert.equal(gPriority.groupComparison.extraSheets, 1, "FixtureB extraSheets must be +1");
  assert.equal(gPriority.groupComparison.selectedMode, "group-priority", "TEST 5: selectedMode must remain group-priority");
  assert.equal(gPriority.groupComparison.appliedLayout, "sequential", "TEST 5: must NOT auto-fallback from sequential");
  assert.equal(gPriority.sheets.length, 3, "TEST 5: Group Priority must keep its 3 sequential sheets");
  assertConservation(fixtureB, gPriority, "TEST 5");
  assertZeroAuditErrors(gPriority, sPriority, "TEST 5");
  console.log("  PASS TEST 5: Group Priority remains selected even with +1 extra sheet over global");

  // TEST 6: Minimum Sheets uses global optimization
  const sMin = baseSettings({ groupNestMode: "min-sheets" });
  const gMin = nestParts(fixtureB, sMin)[0];
  assert.ok(gMin.groupComparison);
  assert.equal(gMin.groupComparison.selectedMode, "min-sheets", "TEST 6: selectedMode must be min-sheets");
  assert.equal(gMin.groupComparison.appliedLayout, "global", "TEST 6: appliedLayout must be global");
  assert.equal(gMin.sheets.length, 2, "TEST 6: Minimum Sheets must return the 2-sheet global optimum");
  assertConservation(fixtureB, gMin, "TEST 6");
  assertZeroAuditErrors(gMin, sMin, "TEST 6");
  console.log("  PASS TEST 6: Minimum Sheets selects 2-sheet global optimum");

  // TEST 7: Balanced respects configured extra-sheet limit (both 0 and 1)
  const sBal0 = baseSettings({ groupNestMode: "balanced", groupNestMaxExtraSheets: 0 });
  const gBal0 = nestParts(fixtureB, sBal0)[0];
  assert.ok(gBal0.groupComparison);
  assert.equal(gBal0.groupComparison.selectedMode, "balanced", "TEST 7a: selectedMode must be balanced");
  assert.ok(
    gBal0.sheets.length <= gBal0.groupComparison.globalSheets + 0,
    `TEST 7a: Balanced(maxExtra=0) exceeded limit (${gBal0.sheets.length} > ${gBal0.groupComparison.globalSheets})`,
  );
  assert.equal(gBal0.groupComparison.balancedLimitApplied, true, "TEST 7a: balancedLimitApplied must be true when capped");
  assertConservation(fixtureB, gBal0, "TEST 7a");
  assertZeroAuditErrors(gBal0, sBal0, "TEST 7a");

  const sBal1 = baseSettings({ groupNestMode: "balanced", groupNestMaxExtraSheets: 1 });
  const gBal1 = nestParts(fixtureB, sBal1)[0];
  assert.ok(gBal1.groupComparison);
  assert.ok(
    gBal1.sheets.length <= gBal1.groupComparison.globalSheets + 1,
    `TEST 7b: Balanced(maxExtra=1) exceeded limit (${gBal1.sheets.length} > ${gBal1.groupComparison.globalSheets + 1})`,
  );
  assert.equal(gBal1.sheets.length, 3, "TEST 7b: Balanced(maxExtra=1) keeps 3-sheet sequential layout within limit");
  assertConservation(fixtureB, gBal1, "TEST 7b");
  console.log("  PASS TEST 7: Balanced enforces maxExtraSheets=0 (2 sheets) and allows maxExtraSheets=1 (3 sheets)");

  // TEST 8: Sheet labels, metrics, DXF export, and CNC G-code preserve final nesting order
  assert.deepEqual(gPriority.sheets[0].groupNames, ["Group 1"], "TEST 8: Sheet #1 label must be Group 1");
  assert.deepEqual(gPriority.sheets[1].groupNames, ["Group 2"], "TEST 8: Sheet #2 label must be Group 2");
  assert.deepEqual(gPriority.sheets[2].groupNames, ["Group 3"], "TEST 8: Sheet #3 label must be Group 3");

  const dxf = buildDxfFromSheets(
    gPriority.sheets.map((sheet) => ({ key: gPriority.key, sheet })),
    sPriority,
    true,
  );
  assert.ok(dxf.includes("Group 1_g1-a") && dxf.includes("Group 3_g3-a"), "TEST 8: DXF must include all group parts");
  const posG1 = dxf.indexOf("Group 1_g1-a");
  const posG2 = dxf.indexOf("Group 2_g2-a");
  const posG3 = dxf.indexOf("Group 3_g3-a");
  assert.ok(posG1 >= 0 && posG2 > posG1 && posG3 > posG2, "TEST 8: DXF export must preserve Sheet #1 -> #2 -> #3 order");

  const profile = sPriority.machineProfiles[0];
  for (const sh of gPriority.sheets) {
    const cnc = generateCncSheetProgram(
      sh,
      profile,
      {
        stockWidth: sh.sheetW,
        stockHeight: sh.sheetH,
        stockThickness: sh.thickness,
        origin: "bottom-left",
        safeZ: 70,
        clamps: [],
      },
      {
        sheetMargin: sPriority.sheetMargin,
        grooveDepth: 4,
        materialZZero: "bottom",
      },
      0,
    );
    assert.equal(cnc.issues.length, 0, `TEST 8: Sheet #${sh.index + 1} CNC issues: ${cnc.issues.join("; ")}`);
    assert.ok(cnc.program.length > 50, `TEST 8: Sheet #${sh.index + 1} CNC program must be non-empty`);
  }

  // Also ensure stripGroupComparisonCandidates removes candidateSheets without losing metrics
  const stripped = stripGroupComparisonCandidates([gPriority])[0];
  assert.equal(stripped.groupComparison?.candidateSheets, undefined, "TEST 8: candidateSheets stripped for storage");
  assert.equal(stripped.groupComparison?.groupMetrics.length, 3, "TEST 8: groupMetrics preserved after stripping");
  console.log("  PASS TEST 8: Sheet labels, DXF order, CNC programs, and snapshot stripping preserve final order");
}

// Extra isolation check: incompatible materials/thicknesses are NEVER mixed
{
  const mixed: Part[] = [
    makePart("p1", "g1", "Group 1", 600, 800, { material: "plywood", thickness: 18 }),
    makePart("p2", "g2", "Group 2", 600, 800, { material: "plywood", thickness: 18 }),
    makePart("b1", "g1", "Group 1", 600, 800, { material: "back", thickness: 6, panelKey: "back" }),
    makePart("b2", "g2", "Group 2", 600, 800, { material: "back", thickness: 6, panelKey: "back" }),
  ];
  const groups = nestParts(mixed, baseSettings());
  assert.equal(groups.length, 2, "Plywood 18mm and Back 6mm must stay in separate batches");
  for (const grp of groups) {
    for (const sh of grp.sheets) {
      for (const pl of sh.placed) {
        assert.equal(pl.part.material, grp.material);
        assert.equal(pl.part.thickness, grp.thickness);
      }
    }
  }
  console.log("  PASS: Incompatible materials/thicknesses remain strictly isolated");
}

// TEST 9: Fit Toe Kicks deferred parts stay accurately accounted for (never marked unplaced error)
{
  const withKicks: Part[] = [
    makePart("m1", "g1", "Group 1", 2300, 1150),
    makePart("k1", "g1", "Group 1", 1000, 100, { name: "Toe kick", panelKey: "toeKick" }),
    makePart("m2", "g2", "Group 2", 2300, 1150),
    makePart("k2", "g2", "Group 2", 1000, 100, { name: "Toe kick", panelKey: "toeKick" }),
  ];

  // Fit Toe Kicks ON: both modes defer toe kicks instead of opening a 3rd sheet, conservation stays true
  const sCapOn = baseSettings({ kickInNesting: true, kickFitExistingSheets: true, groupNestMode: "group-priority" });
  const gCapOn = nestParts(withKicks, sCapOn)[0];
  assert.ok(gCapOn.groupComparison);
  assert.equal(gCapOn.sheets.length, 2, "TEST 9a: Fit Toe Kicks ON must not open a 3rd sheet in Group Priority");
  assert.equal(gCapOn.unplaced, 0, "TEST 9a: Deferred toe kicks must NOT count as unplaced");
  assert.equal(gCapOn.deferredParts?.length ?? 0, 2, "TEST 9a: Both toe kicks must be listed in deferredParts");
  assert.equal(gCapOn.groupComparison.partConservationOk, true, "TEST 9a: Conservation must be true (placed + deferred === total)");
  for (const m of gCapOn.groupComparison.groupMetrics) {
    assert.equal(m.completedParts + (m.deferredParts ?? 0), m.totalParts, `TEST 9a: ${m.groupName} completed + deferred must equal total`);
    assert.equal(m.unplacedParts ?? 0, 0, `TEST 9a: ${m.groupName} must have 0 unplaced parts`);
  }
  const switchedMin = applyGroupNestModeChoice(gCapOn, "min-sheets");
  assert.equal(switchedMin.groupComparison?.partConservationOk, true, "TEST 9a: Switching to min-sheets keeps conservation true");
  assert.equal(switchedMin.deferredParts?.length ?? 0, 2, "TEST 9a: Switching to min-sheets tracks its own deferredParts");

  // Fit Toe Kicks OFF: every single part including toe kicks nests cleanly with 0 deferred
  const sCapOff = baseSettings({ kickInNesting: true, kickFitExistingSheets: false, groupNestMode: "group-priority" });
  const gCapOff = nestParts(withKicks, sCapOff)[0];
  assert.equal(gCapOff.deferredParts?.length ?? 0, 0, "TEST 9b: Fit Toe Kicks OFF must defer 0 parts");
  assert.equal(gCapOff.unplaced, 0, "TEST 9b: Fit Toe Kicks OFF must have 0 unplaced");
  assert.equal(gCapOff.groupComparison?.partConservationOk, true, "TEST 9b: Conservation must be true");
  for (const m of gCapOff.groupComparison?.groupMetrics ?? []) {
    assert.equal(m.completedParts, m.totalParts, `TEST 9b: ${m.groupName} must place 100% of parts`);
  }
  console.log("  PASS TEST 9: Deferred toe kicks tracked accurately per group & mode (Fit Toe Kicks ON vs OFF)");
}

// TEST 10: Full-width sequential filler parts stay strictly inside sheet margins across all bit/margin configs
{
  const edgeParts: Part[] = [
    makePart("e1", "g1", "Group 1", 1450, 1200),
    makePart("e2", "g2", "Group 2", 800, 1200),
    makePart("e3", "g2", "Group 2", 1500, 1100),
  ];
  const configs: { label: string; cfg: Settings }[] = [
    { label: "margin=10 bit=6", cfg: baseSettings({ sheetMargin: 10, bitDiameter: 6, partClearance: 6.01 }) },
    { label: "margin=4.01 bit=4", cfg: baseSettings({ sheetMargin: 4.01, bitDiameter: 4, partClearance: 4.01 }) },
    { label: "margin=6.01 bit=6", cfg: baseSettings({ sheetMargin: 6.01, bitDiameter: 6, partClearance: 6.01 }) },
    { label: "margin=4.01 bit=6", cfg: baseSettings({ sheetMargin: 4.01, bitDiameter: 6, partClearance: 6.01 }) },
  ];
  for (const { label, cfg } of configs) {
    const grp = nestParts(edgeParts, cfg)[0];
    assert.equal(grp.sheets.length, 2, `TEST 10 (${label}): expected 2 sheets`);
    assertConservation(edgeParts, grp, `TEST 10 (${label})`);
    for (const sh of grp.sheets) {
      const audit = auditSheetPlacementsDetailed(sh, {
        margin: cfg.sheetMargin,
        clearance: cfg.partClearance,
        origin: cfg.cncSimulation.origin,
        clampAxis: grp.clampAxis ?? "X",
        bitDiameter: cfg.bitDiameter,
      });
      assert.equal(audit.outOfBoundsIndices.size, 0, `TEST 10 (${label}) sheet #${sh.index + 1}: must have 0 out-of-bounds parts`);
      assert.equal(audit.isValid, true, `TEST 10 (${label}) sheet #${sh.index + 1}: must pass audit cleanly`);
    }
  }
  console.log("  PASS TEST 10: Full-width sequential filler parts stay inside margins across all bit/margin configs");
}

// TEST 11: Default mode is Minimum Sheets (global optimal) with one-time migration from legacy default
{
  assert.equal(DEFAULT_SETTINGS.groupNestMode, "min-sheets", "TEST 11: default groupNestMode must be min-sheets");
  const migratedLegacy = migrateSettings({ groupNestMode: "group-priority" });
  assert.equal(migratedLegacy.groupNestMode, "min-sheets", "TEST 11: legacy saved group-priority migrates once to min-sheets");
  assert.equal(migratedLegacy.groupNestDefaultMinSheetsMigrated, true, "TEST 11: migration flag stamped");
  const keptExplicit = migrateSettings({ groupNestMode: "group-priority", groupNestDefaultMinSheetsMigrated: true });
  assert.equal(keptExplicit.groupNestMode, "group-priority", "TEST 11: post-migration explicit group-priority choice is preserved");
  const defaultRun = nestParts(fixtureB, { ...baseSettings(), groupNestMode: undefined })[0];
  assert.equal(defaultRun.sheets.length, 2, "TEST 11: unset groupNestMode uses Minimum Sheets (2-sheet global optimum)");
  console.log("  PASS TEST 11: Default mode is Minimum Sheets with safe one-time legacy migration");
}

console.log("\nAll 11 sequential group nesting acceptance tests passed!");
