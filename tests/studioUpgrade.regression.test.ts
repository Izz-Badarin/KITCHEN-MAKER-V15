import assert from "node:assert/strict";
import {
  DEFAULT_SETTINGS,
  cncMaterialCode,
  formatCncSheetFilename,
  makeCabinet,
  makeUniqueFilename,
} from "../src/lib/defaults";
import { allProjectPartsMerged } from "../src/lib/model";
import {
  QARNAWI_SPARE_METHOD_ID,
  SPARE_TOE_KICK_MIN_LEN_MM,
  SPARE_TOE_KICK_WIDTH_MM,
  applyManualPlacementsToGroups,
  canonicalNestableParts,
  evaluateSheetPlacements,
  fillQarnawiSpareToeKicks,
  isSpareToeKickPart,
  isToeKickPart,
  nestParts,
  nestingPartsSig,
  nestingSettingsSig,
  runNesting,
  type NestGroup,
} from "../src/lib/nesting";
import { buildDxfFromSheets } from "../src/lib/dxf";
import type { ManualSheetPlacementMap, Part } from "../src/types";
import {
  boxesOverlap,
  findFlushRunX,
  resolveElevationMove,
  resolvePlanMove,
  type Box2D,
  type PlanBox,
} from "../src/lib/cabinetCollision";

function check(label: string, fn: () => void) {
  fn();
  console.log(`  PASS  ${label}`);
}

console.log("=== studioUpgrade.regression.test.ts ===");

check("CNC filename codes map S=plywood, V=veneer/back, M=mdf", () => {
  assert.equal(cncMaterialCode("plywood"), "S");
  assert.equal(cncMaterialCode("back"), "V");
  assert.equal(cncMaterialCode("veneer"), "V");
  assert.equal(cncMaterialCode("mdf"), "M");
});

check("CNC filenames use previous material_Sheet_N_thickness_controller.TXT format", () => {
  assert.equal(
    formatCncSheetFilename(DEFAULT_SETTINGS, { material: "plywood", index: 0, thickness: 16.5 }, "syntec-atc", ".TXT"),
    "Plywood_Sheet_1_16.5mm_syntec-atc.TXT",
  );
  assert.equal(
    formatCncSheetFilename(DEFAULT_SETTINGS, { material: "back", index: 0, thickness: 5 }, "syntec-atc", ".TXT"),
    "Back_veneer_Sheet_1_5mm_syntec-atc.TXT",
  );
  assert.equal(
    formatCncSheetFilename(DEFAULT_SETTINGS, { material: "mdf", index: 0, thickness: 18 }, "syntec-atc", ".TXT"),
    "MDF_Sheet_1_18mm_syntec-atc.TXT",
  );
  assert.equal(
    formatCncSheetFilename(DEFAULT_SETTINGS, { material: "plywood", index: 1, thickness: 16.5 }, "syntec-atc", ""),
    "Plywood_Sheet_2_16.5mm_syntec-atc",
  );
});

check("makeUniqueFilename preserves clean name and disambiguates collisions", () => {
  const used = new Set<string>();
  assert.equal(makeUniqueFilename("Plywood_Sheet_1_16.5mm_syntec-atc.TXT", used), "Plywood_Sheet_1_16.5mm_syntec-atc.TXT");
  assert.equal(makeUniqueFilename("Plywood_Sheet_1_16.5mm_syntec-atc.TXT", used), "Plywood_Sheet_1_16.5mm_syntec-atc - 2.TXT");
  assert.equal(makeUniqueFilename("Back_veneer_Sheet_1_5mm_syntec-atc.TXT", used), "Back_veneer_Sheet_1_5mm_syntec-atc.TXT");
});

check("2D elevation: default allowPush=false keeps flush snap and hard-blocks without shifting neighbors", () => {
  const a: Box2D = { id: "a", x: 0, y: 0, w: 600, h: 720, z: 0 };
  const b: Box2D = { id: "b", x: 600, y: 0, w: 600, h: 720, z: 0 };

  // Touching flush at x=600 stays put with zero push
  const touch = resolveElevationMove(a, 0, 0, [b]);
  assert.equal(touch.x, 0);
  assert.deepEqual(touch.pushed, {});

  // Trying to drag A right into B stops flush at x=0 and NEVER moves B
  const block = resolveElevationMove(a, 200, 0, [b]);
  assert.equal(block.x, 0);
  assert.equal(block.blocked, true);
  assert.deepEqual(block.pushed, {});
  assert.equal(boxesOverlap({ ...a, x: block.x, y: block.y }, b), false);
});

check("2D elevation: dragging from a gap snaps flush up to neighbor and stops", () => {
  const a: Box2D = { id: "a", x: 0, y: 0, w: 600, h: 720, z: 0 };
  const b: Box2D = { id: "b", x: 800, y: 0, w: 600, h: 720, z: 0 };
  const res = resolveElevationMove(a, 350, 0, [b]);
  assert.equal(res.x, 200);
  assert.equal(res.blocked, true);
  assert.deepEqual(res.pushed, {});
  assert.equal(boxesOverlap({ ...a, x: res.x, y: res.y }, b), false);
});

check("2D elevation: explicit allowPush=true still supports chained push when opted in", () => {
  const a: Box2D = { id: "a", x: 0, y: 0, w: 600, h: 720, z: 0 };
  const b: Box2D = { id: "b", x: 600, y: 0, w: 600, h: 720, z: 0 };
  const c: Box2D = { id: "c", x: 1200, y: 0, w: 600, h: 720, z: 0 };
  const res = resolveElevationMove(a, 150, 0, [b, c], { allowPush: true });
  assert.equal(res.x, 150);
  assert.equal(res.pushed.b?.x, 750);
  assert.equal(res.pushed.c?.x, 1350);
});

check("Plan XZ: wall cabinet hangs over base cabinet cleanly while same-band blocks without shifting neighbors", () => {
  const base: PlanBox = { id: "base", x: 0, z: 0, w: 600, d: 600, yMin: 0, yMax: 860 };
  const wallCab: PlanBox = { id: "wall", x: 800, z: 0, w: 600, d: 350, yMin: 1400, yMax: 2120 };
  const overBase = resolvePlanMove(wallCab, 0, 0, [base], { roomBounds: { minX: 0, maxX: 2000, minZ: 0, maxZ: 2000 } });
  assert.equal(overBase.x, 0);
  assert.equal(overBase.z, 0);
  assert.deepEqual(overBase.pushed, {});

  const base2: PlanBox = { id: "base2", x: 800, z: 0, w: 600, d: 600, yMin: 0, yMax: 860 };
  const blocked = resolvePlanMove(base, 500, 0, [base2], { roomBounds: { minX: 0, maxX: 1600, minZ: 0, maxZ: 1600 } });
  assert.equal(blocked.x, 200);
  assert.equal(blocked.blocked, true);
  assert.deepEqual(blocked.pushed, {});
  assert.equal(findFlushRunX([{ x: 0, w: 600 }, { x: 600, w: 800 }]), 1400);
});

check("Qarnawi spare 115mm toe kicks fill leftover plywood space without adding sheets or overlapping", () => {
  const qarnawiSettings = {
    ...DEFAULT_SETTINGS,
    activeMethodId: QARNAWI_SPARE_METHOD_ID,
    qarnawiSpareKick115Fill: true,
    sheetMargin: 10,
    partClearance: 6,
    grainLock: false,
  };
  const makeGroup = (material: "plywood" | "mdf" | "back", realW: number, realH: number): NestGroup => ({
    key: `${material}-test`,
    material,
    matId: material === "mdf" ? null : qarnawiSettings.defaultPlyId,
    thickness: material === "back" ? 5 : 16.5,
    sheets: [
      {
        index: 0,
        placed: [
          {
            part: {
              cabId: "cab-1",
              cabName: "B1",
              name: "Side",
              w: realW,
              h: realH,
              qty: 1,
              thickness: material === "back" ? 5 : 16.5,
              material,
              matId: material === "mdf" ? undefined : qarnawiSettings.defaultPlyId,
              band: { top: false, bottom: false, left: false, right: false },
              shape: "rect",
              outline: [],
              grain: false,
              holes: [],
              grooves: [],
              note: "",
            },
            x: 0,
            y: 0,
            w: realW,
            h: realH,
            rotated: false,
          },
        ],
        offcuts: [],
        usedArea: realW * realH,
        util: (realW * realH) / (2440 * 1220),
        sheetW: 2440,
        sheetH: 1220,
      },
    ],
    totalArea: realW * realH,
    avgUtil: (realW * realH) / (2440 * 1220),
    partCount: 1,
    unplaced: 0,
    unplacedParts: [],
    strategy: "test",
  });

  // Plywood sheet with large leftover pocket fills parallel 115mm x >=400mm strips without adding sheets
  const filled = fillQarnawiSpareToeKicks(makeGroup("plywood", 1000, 1180), qarnawiSettings);
  assert.equal(filled.sheets.length, 1);
  const sh = filled.sheets[0];
  assert.ok((sh.spareKickCount ?? 0) >= 2, "packs multiple parallel 115mm strips into wide remnant");
  const spares = sh.placed.filter((p) => isSpareToeKickPart(p.part));
  assert.equal(spares.length, sh.spareKickCount);
  assert.ok(spares.every((s) => Math.min(s.w, s.h) === SPARE_TOE_KICK_WIDTH_MM));
  assert.ok(spares.every((s) => Math.max(s.w, s.h) >= SPARE_TOE_KICK_MIN_LEN_MM));
  const checkRes = evaluateSheetPlacements(sh, qarnawiSettings);
  assert.equal(checkRes.collidingIndices.size, 0, "no spare strip overlaps any part or violates clearance");
  assert.equal(checkRes.outOfBoundsIndices.size, 0, "no spare strip goes out of usable sheet bounds");
  assert.ok(filled.totalArea > 1000 * 1180, "totalArea increases with spare strips");

  // With grainLock ON, a 314x1200 vertical strip cannot rotate and horizontal width is < 400mm -> skipped
  const grainBlocked = fillQarnawiSpareToeKicks(makeGroup("plywood", 2100, 1180), {
    ...qarnawiSettings,
    grainLock: true,
  });
  assert.equal(grainBlocked.sheets[0].placed.length, 1);
  assert.equal(grainBlocked.spareKickCount ?? 0, 0);

  // With grainLock OFF, that same 314x1200 vertical pocket accepts 115x1200 strips
  const rotatedFill = fillQarnawiSpareToeKicks(makeGroup("plywood", 2100, 1180), qarnawiSettings);
  assert.ok((rotatedFill.spareKickCount ?? 0) >= 1, "fills vertical 115mm strips when grainLock is false");

  // A pocket shorter than 400mm on all sides is skipped even with grainLock OFF
  const shortGroup = makeGroup("plywood", 2420, 820); // leaves 2420x374 below/above
  const shortPocket = fillQarnawiSpareToeKicks(shortGroup, {
    ...qarnawiSettings,
    sheetW: 2440,
    sheetH: 1220,
    // Add a blocker on the right so only <400mm x <400mm pocket remains
    grainLock: false,
  });
  // Actually add a second full-width blocker to leave a 300x300 corner pocket
  const cornerGroup = makeGroup("plywood", 2100, 1200);
  cornerGroup.sheets[0].placed.push({
    ...cornerGroup.sheets[0].placed[0],
    part: { ...cornerGroup.sheets[0].placed[0].part, cabId: "cab-2", name: "Blocker" },
    x: 2106,
    y: 0,
    w: 314,
    h: 810,
  });
  assert.ok(shortPocket.sheets.length === 1);
  const tinyCorner = fillQarnawiSpareToeKicks(cornerGroup, qarnawiSettings);
  assert.equal(tinyCorner.sheets[0].placed.length, 2, "314x384 corner pocket (<400mm) is skipped");
  assert.equal(tinyCorner.spareKickCount ?? 0, 0);

  // MDF and veneer/back sheets are skipped
  const mdf = fillQarnawiSpareToeKicks(makeGroup("mdf", 1000, 1180), qarnawiSettings);
  assert.equal(mdf.sheets[0].placed.length, 1);
  const back = fillQarnawiSpareToeKicks(makeGroup("back", 1000, 1180), qarnawiSettings);
  assert.equal(back.sheets[0].placed.length, 1);

  // Non-Qarnawi method is skipped
  const otherMethod = fillQarnawiSpareToeKicks(makeGroup("plywood", 1000, 1180), {
    ...qarnawiSettings,
    activeMethodId: "method-ezzat",
  });
  assert.equal(otherMethod.sheets[0].placed.length, 1);

  // Toggle OFF is skipped
  const disabled = fillQarnawiSpareToeKicks(makeGroup("plywood", 1000, 1180), {
    ...qarnawiSettings,
    qarnawiSpareKick115Fill: false,
  });
  assert.equal(disabled.sheets[0].placed.length, 1);
});

check("Canonical nesting signature stays identical between tabs and changes on real edits", () => {
  const cabs = [makeCabinet("base", 600, 720, 560, "B1")];
  const p1 = canonicalNestableParts(allProjectPartsMerged(cabs, DEFAULT_SETTINGS, null));
  const p2 = canonicalNestableParts(allProjectPartsMerged(cabs, DEFAULT_SETTINGS, null));
  assert.equal(nestingPartsSig(p1), nestingPartsSig(p2));
  assert.equal(nestingSettingsSig(DEFAULT_SETTINGS), nestingSettingsSig({ ...DEFAULT_SETTINGS }));
  assert.notEqual(
    nestingSettingsSig({ ...DEFAULT_SETTINGS, qarnawiSpareKick115Fill: true }),
    nestingSettingsSig({ ...DEFAULT_SETTINGS, qarnawiSpareKick115Fill: false }),
  );

  const edited = [makeCabinet("base", 700, 720, 560, "B1")];
  const p3 = canonicalNestableParts(allProjectPartsMerged(edited, DEFAULT_SETTINGS, null));
  assert.notEqual(nestingPartsSig(p1), nestingPartsSig(p3));
  assert.notEqual(
    nestingSettingsSig(DEFAULT_SETTINGS),
    nestingSettingsSig({ ...DEFAULT_SETTINGS, sheetW: 3050 }),
  );
});

check("isToeKickPart catches kick/plinth aliases and excludes Qarnawi 115mm spare strips", () => {
  assert.equal(isToeKickPart({ cabId: "c1", name: "Toe kick front" }), true);
  assert.equal(isToeKickPart({ cabId: "c1", name: "Toe-kick side" }), true);
  assert.equal(isToeKickPart({ cabId: "c1", name: "Plinth front" }), true);
  assert.equal(isToeKickPart({ cabId: "c1", name: "Kickplate" }), true);
  assert.equal(isToeKickPart({ cabId: "c1", name: "Kick Strip" }), true);
  assert.equal(isToeKickPart({ cabId: "room:plinth:1", name: "Continuous Plinth Fascia (1)" }), true);
  assert.equal(isToeKickPart({ cabId: "c1", name: "Side panel" }), false);
  assert.equal(isToeKickPart({ cabId: "spare:qarnawi-kick-115", name: "Toe Kick Spare 115x600" }), false);
});

const mkPart = (name: string, w: number, h: number, material: "plywood" | "mdf" | "back"): Part => ({
  cabId: `cab-${name}`,
  cabName: "T1",
  name,
  w,
  h,
  qty: 1,
  thickness: material === "back" ? 5 : 16.5,
  material,
  matId: material === "mdf" ? undefined : DEFAULT_SETTINGS.defaultPlyId,
  band: { top: false, bottom: false, left: false, right: false },
  shape: "rect",
  outline: [],
  grain: false,
  holes: [],
  grooves: [],
  note: "",
});

check("Largest-part-first places 800x800 ahead of 780x780 across veneer, plywood, and MDF", () => {
  for (const mat of ["back", "plywood", "mdf"] as const) {
    // 1220x2440 sheet: anchor 1150x1550 fills most of Sheet 1, leaving room for EITHER 800x800 OR 780x780, NOT both.
    const parts: Part[] = [
      mkPart("LargeAnchor", 1550, 1150, mat),
      mkPart("Small780", 780, 780, mat),
      mkPart("Big800", 800, 800, mat),
      mkPart("Tail500", 500, 500, mat),
    ];
    const S = {
      ...DEFAULT_SETTINGS,
      sheetW: 1220,
      sheetH: 2440,
      sheetMargin: 10,
      partClearance: 6,
      grainLock: false,
      kickFitExistingSheets: true,
    };
    const groups = nestParts(parts, S);
    assert.equal(groups.length, 1, `${mat}: single group`);
    const g = groups[0];
    assert.equal(g.unplaced, 0, `${mat}: zero unplaced`);
    assert.equal(g.sheets.length, 2, `${mat}: stays at minimum 2 sheets`);
    const sheet1Names = g.sheets[0].placed.map((p) => p.part.name);
    assert.ok(sheet1Names.includes("Big800"), `${mat}: Sheet 1 places Big800 instead of Small780 (got ${sheet1Names.join(", ")})`);
    assert.ok(!sheet1Names.includes("Small780") || sheet1Names.includes("Big800"), `${mat}: Small780 never beats Big800`);
  }
});

check("Click-to-delete removes only selected spare 115mm kick, protects real parts, restores remnant, and syncs DXF", () => {
  const S = {
    ...DEFAULT_SETTINGS,
    activeMethodId: QARNAWI_SPARE_METHOD_ID,
    qarnawiSpareKick115Fill: true,
    sheetW: 2440,
    sheetH: 1220,
    sheetMargin: 10,
    partClearance: 6,
    grainLock: false,
    minOffcut: 100,
  };
  // Normal nest produces 1 plywood sheet with a big leftover right pocket; post-nest adds 115mm spare kicks
  const baseParts: Part[] = [mkPart("MainSide", 1000, 1180, "plywood")];
  const groups = nestParts(baseParts, S);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].sheets.length, 1);
  const spares = groups[0].sheets[0].placed.filter((p) => isSpareToeKickPart(p.part));
  const realPart = groups[0].sheets[0].placed.find((p) => !isSpareToeKickPart(p.part))!;
  assert.ok(spares.length >= 2, "expected multiple spare 115mm strips added after normal nest");
  const targetSpare = spares[0];
  assert.ok(targetSpare.instanceKey && realPart.instanceKey, "instanceKeys stamped on both parts");

  // Delete ALL spare kicks via removed: true AND also attempt removed: true on the real part (must be ignored!)
  const manual: ManualSheetPlacementMap = {
    [realPart.instanceKey!]: { sheetIndex: 0, x: realPart.x, y: realPart.y, rotated: realPart.rotated, removed: true },
  };
  for (const sp of spares) {
    manual[sp.instanceKey!] = { sheetIndex: 0, x: sp.x, y: sp.y, rotated: sp.rotated, removed: true };
  }
  const afterDelete = applyManualPlacementsToGroups(groups, manual, S)[0];
  assert.equal(afterDelete.sheets[0].placed.length, 1, "only real part remains; all removed spare kicks are gone");
  assert.equal(afterDelete.sheets[0].placed[0].part.name, "MainSide", "real part cannot be deleted");
  assert.equal(afterDelete.spareKickCount ?? 0, 0, "group spareKickCount drops to 0");
  assert.equal(afterDelete.partCount, 1, "group partCount drops to 1");
  const beforeOffcutArea = groups[0].sheets[0].offcuts.reduce((m, o) => Math.max(m, o.w * o.h), 0);
  const afterOffcutArea = afterDelete.sheets[0].offcuts.reduce((m, o) => Math.max(m, o.w * o.h), 0);
  assert.ok(afterOffcutArea > beforeOffcutArea + 500_000, "removing spare kicks restores the large clean rectangular remnant");

  // DXF export omits deleted spare kicks and keeps the real part
  const dxf = buildDxfFromSheets([{ sheet: afterDelete.sheets[0], label: "Ply 16.5mm" }], S, true);
  assert.ok(dxf.includes("MainSide"), "DXF still cuts MainSide");
  assert.ok(!dxf.includes("Toe Kick Spare"), "DXF omits deleted extra toe kicks");

  // Deleting only ONE spare kick leaves the rest intact
  const singleManual: ManualSheetPlacementMap = {
    [targetSpare.instanceKey!]: { sheetIndex: 0, x: targetSpare.x, y: targetSpare.y, rotated: targetSpare.rotated, removed: true },
  };
  const afterSingle = applyManualPlacementsToGroups(groups, singleManual, S)[0];
  assert.equal(afterSingle.spareKickCount, spares.length - 1, "single delete removes only one spare kick");

  // Restore clears removed flags cleanly
  const restored = applyManualPlacementsToGroups(groups, {}, S)[0];
  assert.equal(restored.spareKickCount, spares.length, "restoring brings all spare kicks back");
});

async function runAsyncChecks() {
  const S = {
    ...DEFAULT_SETTINGS,
    activeMethodId: QARNAWI_SPARE_METHOD_ID,
    qarnawiSpareKick115Fill: true,
    kickInNesting: true,
    kickFitExistingSheets: true,
    sheetW: 1220,
    sheetH: 2440,
    sheetMargin: 10,
    partClearance: 6,
    grainLock: false,
    timeBudget: 0.4,
  };
  // Main parts fill 1 sheet comfortably, while extra toe kicks would spill onto sheet 2 if not capped.
  const mainAndKicks: Part[] = [
    mkPart("PanelA", 1180, 1180, "plywood"),
    mkPart("PanelB", 1180, 1080, "plywood"),
    mkPart("Toe kick front", 1100, 140, "plywood"),
    mkPart("Toe kick side", 900, 140, "plywood"),
    mkPart("Kickplate", 950, 140, "plywood"),
  ];
  const syncG = nestParts(mainAndKicks, S)[0];
  assert.equal(syncG.sheets.length, 1, "sync main-first cap prevents toe kicks from adding a 2nd sheet");
  assert.equal(syncG.unplaced, 0, "sync deferred toe kicks are not unplaced errors");
  assert.ok((syncG.deferredParts?.length ?? 0) > 0, "sync overflowing toe kicks are listed as deferred");
  assert.ok((syncG.kickCapSheetsSaved ?? 0) >= 1, "sync records >=1 sheet saved");

  const asyncGroups = await runNesting(mainAndKicks, S, () => {}, () => false);
  const asyncG = asyncGroups[0];
  assert.equal(asyncG.sheets.length, 1, "async main-first cap prevents toe kicks from adding a 2nd sheet even under 0.4s budget");
  assert.equal(asyncG.unplaced, 0, "async deferred toe kicks are not unplaced errors");
  assert.ok((asyncG.deferredParts?.length ?? 0) > 0, "async overflowing toe kicks are listed as deferred");
  assert.ok((asyncG.kickCapSheetsSaved ?? 0) >= 1, "async records >=1 sheet saved");
  console.log("  PASS  Main-first toe-kick cap prevents +1 sheet in sync & async under tight budget");
  console.log("ALL studioUpgrade checks passed.");
}

runAsyncChecks().catch((err) => {
  console.error(err);
  process.exit(1);
});
