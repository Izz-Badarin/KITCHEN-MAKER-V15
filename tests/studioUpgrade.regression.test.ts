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
  CENTER_MAX_LR_MARGIN_MM,
  QARNAWI_SPARE_METHOD_ID,
  SPARE_TOE_KICK_MIN_LEN_MM,
  SPARE_TOE_KICK_WIDTHS_MM,
  SPARE_TOE_KICK_WIDTH_MM,
  alignSheetsAfterNest,
  applyManualPlacementsToGroups,
  canonicalNestableParts,
  evaluateSheetPlacements,
  fillQarnawiSpareToeKicks,
  isSpareToeKickPart,
  isToeKickPart,
  nestParts,
  nestingPartsSig,
  nestingSettingsSig,
  placedDisplayOutline,
  placedFeaturePoint,
  resolveSpareToeKickWidthsMm,
  runNesting,
  type NestGroup,
  type Sheet,
} from "../src/lib/nesting";
import { placedPolyPoints, polygonsMinDistance, realSheetBounds } from "../src/lib/polygonNest";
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

check("CNC filenames follow shop format S/V/M with thickness and material token", () => {
  assert.equal(
    formatCncSheetFilename(DEFAULT_SETTINGS, { material: "plywood", index: 0, thickness: 16.5 }, "syntec-atc", ".TXT"),
    "S1 _ Sheet_1_16.5mm _Plywood_.TXT",
  );
  const withWhite = {
    ...DEFAULT_SETTINGS,
    plyMaterials: [
      { id: "ply-white", name: "Polyboard WHITE", color: "#ffffff" },
    ],
    defaultPlyId: "ply-white",
  };
  assert.equal(
    formatCncSheetFilename(withWhite, { material: "plywood", matId: "ply-white", index: 2, thickness: 16.5 }, "syntec-atc", ".TXT"),
    "S3 _ Sheet_3_16.5mm _Polyboard_WHITE_.TXT",
  );
  assert.equal(
    formatCncSheetFilename(DEFAULT_SETTINGS, { material: "back", index: 0, thickness: 5 }, "syntec-atc", ".TXT"),
    "V1__Sheet_1 Back_veneer_Sheet_1_5mm.TXT",
  );
  assert.equal(
    formatCncSheetFilename(DEFAULT_SETTINGS, { material: "mdf", index: 0, thickness: 18 }, "syntec-atc", ".TXT"),
    "M1 _ Sheet_1_18mm _MDF_.TXT",
  );
  assert.equal(
    formatCncSheetFilename(DEFAULT_SETTINGS, { material: "plywood", index: 1, thickness: 16.5 }, "syntec-atc", ""),
    "S2 _ Sheet_2_16.5mm _Plywood_",
  );
});

check("makeUniqueFilename preserves clean name and disambiguates collisions", () => {
  const used = new Set<string>();
  assert.equal(
    makeUniqueFilename("S3 _ Sheet_3_16.5mm _Polyboard_WHITE_.TXT", used),
    "S3 _ Sheet_3_16.5mm _Polyboard_WHITE_.TXT",
  );
  assert.equal(
    makeUniqueFilename("S3 _ Sheet_3_16.5mm _Polyboard_WHITE_.TXT", used),
    "S3 _ Sheet_3_16.5mm _Polyboard_WHITE_ - 2.TXT",
  );
  assert.equal(
    makeUniqueFilename("V1__Sheet_1 Back_veneer_Sheet_1_5mm.TXT", used),
    "V1__Sheet_1 Back_veneer_Sheet_1_5mm.TXT",
  );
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

  // Plywood sheet with large leftover pocket fills parallel 115mm x >=450mm strips without adding sheets
  const filled = fillQarnawiSpareToeKicks(makeGroup("plywood", 1000, 1180), qarnawiSettings);
  assert.equal(filled.sheets.length, 1);
  const sh = filled.sheets[0];
  assert.ok((sh.spareKickCount ?? 0) >= 2, "packs multiple parallel 115mm strips into wide remnant");
  const spares = sh.placed.filter((p) => isSpareToeKickPart(p.part));
  assert.equal(spares.length, sh.spareKickCount);
  assert.ok(spares.every((s) => (SPARE_TOE_KICK_WIDTHS_MM as readonly number[]).includes(Math.min(s.w, s.h))), "every spare width comes from [115,110,105,100,95,90,85,80,75]");
  assert.ok(spares.some((s) => Math.min(s.w, s.h) === SPARE_TOE_KICK_WIDTH_MM), "starts with largest width 115mm first");
  assert.ok(spares.every((s) => Math.max(s.w, s.h) >= SPARE_TOE_KICK_MIN_LEN_MM));
  const checkRes = evaluateSheetPlacements(sh, qarnawiSettings);
  assert.equal(checkRes.collidingIndices.size, 0, "no spare strip overlaps any part or violates clearance");
  assert.equal(checkRes.outOfBoundsIndices.size, 0, "no spare strip goes out of usable sheet bounds");
  assert.ok(filled.totalArea > 1000 * 1180, "totalArea increases with spare strips");

  // With grainLock ON, a 314x1200 vertical strip cannot rotate and horizontal width is < 450mm -> skipped
  const grainBlocked = fillQarnawiSpareToeKicks(makeGroup("plywood", 2100, 1180), {
    ...qarnawiSettings,
    grainLock: true,
  });
  assert.equal(grainBlocked.sheets[0].placed.length, 1);
  assert.equal(grainBlocked.spareKickCount ?? 0, 0);

  // With grainLock OFF, that same 314x1200 vertical pocket accepts 115x1200 strips
  const rotatedFill = fillQarnawiSpareToeKicks(makeGroup("plywood", 2100, 1180), qarnawiSettings);
  assert.ok((rotatedFill.spareKickCount ?? 0) >= 1, "fills vertical 115mm strips when grainLock is false");

  // A pocket shorter than 450mm on all sides is skipped even with grainLock OFF
  const shortGroup = makeGroup("plywood", 2420, 820); // leaves 2420x374 below/above
  const shortPocket = fillQarnawiSpareToeKicks(shortGroup, {
    ...qarnawiSettings,
    sheetW: 2440,
    sheetH: 1220,
    // Add a blocker on the right so only <450mm x <450mm pocket remains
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

  // Non-Qarnawi method (e.g. عزات ابو رياش / standard) also cascades 115 → 110 → 105 → 100 → 95 → 90 → 85 → 80 → 75mm
  const otherMethod = fillQarnawiSpareToeKicks(makeGroup("plywood", 1000, 1180), {
    ...qarnawiSettings,
    activeMethodId: "method-izzat-abu-rayash",
    spareKickWidthMm: undefined,
  });
  const otherSpares = otherMethod.sheets[0].placed.filter((p) => isSpareToeKickPart(p.part));
  assert.ok(otherSpares.length >= 2, "non-Qarnawi method fills leftover plywood by default");
  assert.ok(otherSpares.every((s) => (SPARE_TOE_KICK_WIDTHS_MM as readonly number[]).includes(Math.min(s.w, s.h))), "uses standard 115→75mm cascade for all methods");
  assert.ok(otherSpares.some((s) => Math.min(s.w, s.h) === 115), "starts at largest 115mm for non-Qarnawi methods too");

  // Mohammed strictly uses 115mm spare toe kicks even if spareKickWidthMm is set differently
  const qarnawiStrict = fillQarnawiSpareToeKicks(makeGroup("plywood", 1000, 1180), {
    ...qarnawiSettings,
    spareKickWidthMm: 80,
  });
  const qarnawiStrictSpares = qarnawiStrict.sheets[0].placed.filter((p) => isSpareToeKickPart(p.part));
  assert.ok(qarnawiStrictSpares.length >= 1);
  assert.ok(qarnawiStrictSpares.every((s) => Math.min(s.w, s.h) === 115), "Mohammed spare toe kicks strictly stay 115mm");

  // Editable custom strip width overrides method default on non-Qarnawi methods (e.g. Izzat)
  const customWidth = fillQarnawiSpareToeKicks(makeGroup("plywood", 1000, 1180), {
    ...qarnawiSettings,
    activeMethodId: "method-izzat-abu-rayash",
    spareKickWidthMm: 80,
  });
  const customSpares = customWidth.sheets[0].placed.filter((p) => isSpareToeKickPart(p.part));
  assert.ok(customSpares.length >= 2);
  assert.ok(customSpares.some((s) => Math.min(s.w, s.h) === 80), "custom spareKickWidthMm starts at chosen 80mm width for Izzat");
  assert.ok(customSpares.every((s) => Math.min(s.w, s.h) <= 80 && (SPARE_TOE_KICK_WIDTHS_MM as readonly number[]).includes(Math.min(s.w, s.h))), "custom spareKickWidthMm caps cascade at 80mm (80, 75)");

  // Explicit general Toggle OFF skips for all methods
  const disabledAll = fillQarnawiSpareToeKicks(makeGroup("plywood", 1000, 1180), {
    ...qarnawiSettings,
    activeMethodId: "method-izzat-abu-rayash",
    spareKickFillEnabled: false,
  });
  assert.equal(disabledAll.sheets[0].placed.length, 1);

  // Legacy Qarnawi toggle OFF is still honored when general toggle is unset
  const disabled = fillQarnawiSpareToeKicks(makeGroup("plywood", 1000, 1180), {
    ...qarnawiSettings,
    spareKickFillEnabled: undefined,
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
    nestingSettingsSig({ ...DEFAULT_SETTINGS, spareKickFillEnabled: true }),
    nestingSettingsSig({ ...DEFAULT_SETTINGS, spareKickFillEnabled: false }),
  );
  assert.notEqual(
    nestingSettingsSig({ ...DEFAULT_SETTINGS, spareKickWidthMm: 100 }),
    nestingSettingsSig({ ...DEFAULT_SETTINGS, spareKickWidthMm: 120 }),
  );

  const edited = [makeCabinet("base", 700, 720, 560, "B1")];
  const p3 = canonicalNestableParts(allProjectPartsMerged(edited, DEFAULT_SETTINGS, null));
  assert.notEqual(nestingPartsSig(p1), nestingPartsSig(p3));
  assert.notEqual(
    nestingSettingsSig(DEFAULT_SETTINGS),
    nestingSettingsSig({ ...DEFAULT_SETTINGS, sheetW: 3050 }),
  );

  // Polygon outline changes with identical bounding box MUST invalidate nestingPartsSig
  const basePoly: Part = {
    cabId: "cab-corner",
    cabName: "C1",
    name: "Top (5-sided)",
    w: 750,
    h: 750,
    qty: 1,
    thickness: 16.5,
    material: "plywood",
    band: { top: false, bottom: false, left: false, right: false },
    shape: "poly",
    outline: [[0, 0], [750, 0], [750, 350], [350, 750], [0, 750]],
    grain: false,
    holes: [],
    grooves: [],
    note: "",
  };
  const polyB: Part = {
    ...basePoly,
    outline: [[0, 0], [750, 0], [750, 450], [450, 750], [0, 750]],
  };
  assert.notEqual(nestingPartsSig([basePoly]), nestingPartsSig([polyB]));
});

check("Polygon-aware spare 100mm toe-kick fill tucks strips cleanly into corner polygon voids", () => {
  const S = {
    ...DEFAULT_SETTINGS,
    activeMethodId: "method-izzat-abu-rayash",
    spareKickFillEnabled: true,
    spareKickWidthMm: undefined,
    sheetW: 1220,
    sheetH: 1220,
    sheetMargin: 10,
    partClearance: 6,
    grainLock: false,
  };
  const cornerTri: Part = {
    cabId: "cab-corner",
    cabName: "C1",
    name: "Corner Top",
    w: 900,
    h: 900,
    qty: 1,
    thickness: 16.5,
    material: "plywood",
    band: { top: false, bottom: false, left: false, right: false },
    shape: "poly",
    outline: [[0, 0], [900, 0], [0, 900]],
    grain: false,
    holes: [],
    grooves: [],
    note: "",
  };
  const grp: NestGroup = {
    key: "plywood-poly-void",
    material: "plywood",
    matId: S.defaultPlyId,
    thickness: 16.5,
    sheets: [
      {
        index: 0,
        key: "plywood-poly-void",
        material: "plywood",
        matId: S.defaultPlyId,
        thickness: 16.5,
        sheetW: 1220,
        sheetH: 1220,
        strategy: "test",
        placed: [{ part: cornerTri, x: 0, y: 0, w: 900, h: 900, rotated: false }],
        offcuts: [],
        usedArea: (900 * 900) / 2,
        util: (900 * 900) / 2 / (1220 * 1220),
      },
    ],
    totalArea: (900 * 900) / 2,
    avgUtil: (900 * 900) / 2 / (1220 * 1220),
    partCount: 1,
    unplaced: 0,
    unplacedParts: [],
    strategy: "test",
  };
  const filled = fillQarnawiSpareToeKicks(grp, S);
  const sh = filled.sheets[0];
  const spares = sh.placed.filter((p) => isSpareToeKickPart(p.part));
  assert.ok(spares.length >= 1, "packs spare strips around corner polygon");
  assert.ok(spares.every((s) => (SPARE_TOE_KICK_WIDTHS_MM as readonly number[]).includes(Math.min(s.w, s.h))), "all spare widths are from [115,110,105,100,95,90,85,80,75]");
  assert.equal(sh.spareKickWidthMm, Math.max(...spares.map((s) => Math.min(s.w, s.h))), "records widest spare strip width placed on sheet");
  const evalRes = evaluateSheetPlacements(sh, S);
  assert.equal(evalRes.collidingIndices.size, 0, "no spare strip overlaps polygon contour or breaks clearance");
  assert.equal(evalRes.outOfBoundsIndices.size, 0, "all spare strips remain inside sheet margins");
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

check("placedDisplayOutline and placedFeaturePoint match mirrorForDisplay with zero crossings across all 4 nestFrom origins", () => {
  const S = {
    ...DEFAULT_SETTINGS,
    grainLock: false,
    spareKickFillEnabled: true,
    sheetW: 1220,
    sheetH: 2440,
  };
  const mkTri = (idx: number): Part => ({
    cabId: `tri-${idx}`,
    cabName: "Tri",
    name: `Tri ${idx}`,
    w: 900,
    h: 900,
    qty: 1,
    thickness: 16.5,
    material: "plywood",
    band: { top: false, bottom: false, left: false, right: false },
    shape: "poly",
    outline: [
      [0, 0],
      [900, 0],
      [0, 900],
    ],
    grain: false,
    holes: [{ x: 100, y: 120, dia: 8, depth: 10, kind: "fitting" }],
    grooves: [],
    note: "",
  });
  const origins = ["bottom left", "bottom right", "top left", "top right"] as const;
  for (const nestFrom of origins) {
    const cfg = { ...S, nestFrom };
    const groups = nestParts([mkTri(1), mkTri(2), mkTri(3), mkTri(4)], cfg);
    const sh = groups[0].sheets[0];
    assert.ok((sh.spareKickCount ?? 0) > 0, `${nestFrom}: spare toe-kicks filled`);
    const useW = sh.sheetW - 2 * cfg.sheetMargin;
    const useH = sh.sheetH - 2 * cfg.sheetMargin;

    const dispPolys = sh.placed.map((p) => {
      const mx = nestFrom.includes("right") ? useW - p.x - p.w : p.x;
      const my = nestFrom.includes("bottom") ? useH - p.y - p.h : p.y;
      return placedDisplayOutline(p, nestFrom).map(([px, py]) => [mx + px, my + py] as [number, number]);
    });

    for (let i = 0; i < sh.placed.length; i++) {
      // Every hole stays aligned to the mirrored polygon frame
      const pi = sh.placed[i];
      if (pi.part.holes.length) {
        const h = pi.part.holes[0];
        const [hx, hy] = placedFeaturePoint(pi, h.x, h.y, nestFrom);
        assert.ok(hx >= 0 && hx <= pi.w && hy >= 0 && hy <= pi.h, `${nestFrom}: hole stays inside mirrored bounds`);
      }
      for (let j = i + 1; j < sh.placed.length; j++) {
        const dReal = polygonsMinDistance(placedPolyPoints(sh.placed[i]), placedPolyPoints(sh.placed[j]));
        const dDisp = polygonsMinDistance(dispPolys[i], dispPolys[j]);
        assert.ok(dReal >= 3.9, `${nestFrom}: canonical clearance violated (${dReal.toFixed(2)}mm)`);
        assert.ok(dDisp >= 3.9, `${nestFrom}: displayed polygon crossed neighbor (${dDisp.toFixed(2)}mm)`);
      }
    }

    // Spare toe-kicks were packed BEFORE alignment:
    //   · if centered L/R margin ≤ 30mm → symmetrically centered
    //   · if centered L/R margin > 30mm → placed at minEdge + 10mm (X+Y → X → Y)
    const rb = realSheetBounds(sh);
    const gapL = cfg.sheetMargin + rb.minX;
    const gapR = sh.sheetW - (cfg.sheetMargin + rb.maxX);
    const gapB = cfg.sheetMargin + rb.minY;
    const gapT = sh.sheetH - (cfg.sheetMargin + rb.maxY);
    const totalX = sh.sheetW - (rb.maxX - rb.minX);
    const totalY = sh.sheetH - (rb.maxY - rb.minY);
    if (totalX <= 65 + 0.01) {
      assert.ok(Math.abs(gapL - gapR) <= 0.5, `${nestFrom}: X margins balanced when L+R <= 65mm (${gapL} vs ${gapR})`);
    } else {
      assert.ok(Math.abs(gapL - 10) <= 0.5, `${nestFrom}: X margin set to 10mm when L+R > 65mm (${gapL})`);
    }
    if (totalY <= 65 + 0.01) {
      assert.ok(Math.abs(gapB - gapT) <= 0.5, `${nestFrom}: Y margins balanced when B+T <= 65mm (${gapB} vs ${gapT})`);
    } else {
      assert.ok(Math.abs(gapB - 10) <= 0.5, `${nestFrom}: Y margin set to 10mm when B+T > 65mm (${gapB})`);
    }
  }
});

check("Spare toe-kick fill picks the longest continuous X-vs-Y strip first, then fills shorter pockets", () => {
  const S = {
    ...DEFAULT_SETTINGS,
    activeMethodId: QARNAWI_SPARE_METHOD_ID,
    qarnawiSpareKick115Fill: true,
    qarnawiSpareKickWidthMm: 100,
    sheetW: 1220,
    sheetH: 2440,
    sheetMargin: 10,
    partClearance: 6,
    grainLock: false,
  };
  // Single main part occupies x=[0..1040], y=[0..2040] inside usable 1200x2420.
  // Free space is an L-shape:
  //   · Y-side tall strip: x=[1046..1200] (154mm wide) × y=[0..2420] (2420mm tall!)
  //   · X-side short pocket: x=[0..1040] (1040mm wide) × y=[2046..2420] (374mm tall)
  const mainPart = mkPart("MainPanel", 1040, 2040, "plywood");
  const baseGroup: NestGroup = {
    key: "plywood::16.5",
    material: "plywood",
    thickness: 16.5,
    matId: null,
    sheetW: 1220,
    sheetH: 2440,
    sheets: [
      {
        index: 0,
        material: "plywood",
        thickness: 16.5,
        matId: null,
        sheetW: 1220,
        sheetH: 2440,
        placed: [
          {
            part: mainPart,
            x: 0,
            y: 0,
            w: 1040,
            h: 2040,
            rotated: false,
            instanceKey: "plywood::16.5::MainPanel::0",
          },
        ],
        offcuts: [],
        utilization: 0,
      },
    ],
    totalParts: 1,
    unplaced: 0,
    utilization: 0,
  };
  const filled = fillQarnawiSpareToeKicks(baseGroup, S);
  const spares = filled.sheets[0].placed.filter((p) => isSpareToeKickPart(p.part));
  assert.ok(spares.length >= 2, `expected tall Y strip + shorter X strips, got ${spares.length}`);
  const tallY = spares.find((p) => p.h > p.w && p.h >= 2400);
  assert.ok(tallY, `expected the longest continuous Y strip (>=2400mm tall) to be placed first, got ${JSON.stringify(spares.map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h, r: s.rotated })))}`);
  const shortX = spares.filter((p) => p.w > p.h);
  assert.ok(shortX.length >= 1, "expected shorter horizontal X strips to fill the remaining top pocket");
  // Ensure no pair of placed parts overlaps
  const all = filled.sheets[0].placed;
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      const overlap =
        a.x < b.x + b.w - 0.01 &&
        a.x + a.w > b.x + 0.01 &&
        a.y < b.y + b.h - 0.01 &&
        a.y + a.h > b.y + 0.01;
      assert.equal(overlap, false, `parts ${a.part.name} and ${b.part.name} must not overlap`);
    }
  }
});

check("Bulk removal via manualSheetPlacements removes only selected spare toe kicks and preserves real parts", () => {
  const S = {
    ...DEFAULT_SETTINGS,
    activeMethodId: QARNAWI_SPARE_METHOD_ID,
    qarnawiSpareKick115Fill: true,
    qarnawiSpareKickWidthMm: 100,
    sheetW: 1220,
    sheetH: 2440,
    sheetMargin: 10,
    partClearance: 6,
    grainLock: false,
  };
  const mainPart = mkPart("RealDoor", 1040, 2040, "plywood");
  const baseGroup: NestGroup = {
    key: "plywood::16.5",
    material: "plywood",
    thickness: 16.5,
    matId: null,
    sheetW: 1220,
    sheetH: 2440,
    sheets: [
      {
        index: 0,
        material: "plywood",
        thickness: 16.5,
        matId: null,
        sheetW: 1220,
        sheetH: 2440,
        placed: [{ part: mainPart, x: 0, y: 0, w: 1040, h: 2040, rotated: false }],
        offcuts: [],
        utilization: 0,
      },
    ],
    totalParts: 1,
    unplaced: 0,
    utilization: 0,
  };
  const filled = fillQarnawiSpareToeKicks(baseGroup, S);
  const seeded = applyManualPlacementsToGroups([filled], undefined, S)[0];
  const allPlaced = seeded.sheets[0].placed;
  const realPlaced = allPlaced.find((p) => !isSpareToeKickPart(p.part))!;
  const spares = allPlaced.filter((p) => isSpareToeKickPart(p.part));
  assert.ok(spares.length >= 2, "need at least 2 spare kicks for bulk delete test");
  const toDelete = spares.slice(0, 2);
  const manual: ManualSheetPlacementMap = {
    [realPlaced.instanceKey!]: { removed: true }, // Must be ignored! Real parts cannot be deleted.
  };
  for (const s of toDelete) {
    manual[s.instanceKey!] = { removed: true };
  }
  const after = applyManualPlacementsToGroups([seeded], manual, S)[0];
  const afterPlaced = after.sheets[0].placed;
  assert.ok(
    afterPlaced.some((p) => p.instanceKey === realPlaced.instanceKey),
    "real cabinet part must never be removed",
  );
  for (const s of toDelete) {
    assert.equal(
      afterPlaced.some((p) => p.instanceKey === s.instanceKey),
      false,
      `selected spare kick ${s.instanceKey} should be removed`,
    );
  }
  assert.equal(afterPlaced.length, allPlaced.length - toDelete.length);
  assert.equal(after.sheets[0].spareKickCount, spares.length - toDelete.length);
});

check("Multi-width spare toe kicks cascade 115 → 110 → 105 → 100 → 95 → 90 → 85 → 80 → 75mm from large to small", () => {
  assert.deepEqual(
    resolveSpareToeKickWidthsMm({ activeMethodId: "method-izzat-abu-rayash", spareKickWidthMm: undefined }),
    [115, 110, 105, 100, 95, 90, 85, 80, 75],
  );
  assert.deepEqual(
    resolveSpareToeKickWidthsMm({ activeMethodId: QARNAWI_SPARE_METHOD_ID, spareKickWidthMm: 100 }),
    [115],
  );
  assert.deepEqual(
    resolveSpareToeKickWidthsMm({ activeMethodId: "method-izzat-abu-rayash", spareKickWidthMm: 100 }),
    [100, 95, 90, 85, 80, 75],
  );
  const S = {
    ...DEFAULT_SETTINGS,
    activeMethodId: "method-izzat-abu-rayash",
    spareKickFillEnabled: true,
    spareKickWidthMm: undefined,
    sheetW: 1220,
    sheetH: 2440,
    sheetMargin: 10,
    partClearance: 6,
    grainLock: false,
  };
  // Usable 1200x2420. Place a main panel leaving:
  //   · Right pocket: 122mm wide × 2420mm tall → fits 115mm strip!
  //   · Top pocket:   1072mm wide × 95mm tall → cannot fit 115/110/105/100, fits 95mm strip!
  const mainPanel = mkPart("Main", 1072, 2319, "plywood");
  const grp: NestGroup = {
    key: "plywood::16.5",
    material: "plywood",
    thickness: 16.5,
    matId: null,
    sheetW: 1220,
    sheetH: 2440,
    sheets: [
      {
        index: 0,
        material: "plywood",
        thickness: 16.5,
        matId: null,
        sheetW: 1220,
        sheetH: 2440,
        placed: [{ part: mainPanel, x: 0, y: 0, w: 1072, h: 2319, rotated: false }],
        offcuts: [],
        util: (1072 * 2319) / (1220 * 2440),
        usedArea: 1072 * 2319,
        strategy: "test",
      },
    ],
    totalParts: 1,
    totalArea: 1072 * 2319,
    avgUtil: (1072 * 2319) / (1220 * 2440),
    partCount: 1,
    unplaced: 0,
    unplacedParts: [],
    strategy: "test",
  };
  const filled = fillQarnawiSpareToeKicks(grp, S);
  const spares = filled.sheets[0].placed.filter((p) => isSpareToeKickPart(p.part));
  const widths = spares.map((s) => Math.min(s.w, s.h));
  assert.ok(widths.includes(115), `expected 115mm strip in wide right pocket, got ${widths.join(",")}`);
  assert.ok(widths.includes(95), `expected 95mm strip in 95mm top pocket, got ${widths.join(",")}`);
  assert.deepEqual(filled.sheets[0].spareKickWidthsUsed, [115, 95]);
  const res = evaluateSheetPlacements(filled.sheets[0], S);
  assert.equal(res.collidingIndices.size, 0, "cascaded strips must not overlap");
  assert.equal(res.outOfBoundsIndices.size, 0, "cascaded strips must remain within sheet bounds");
});

check("65mm alignment rule: center if L+R (or B+T) ≤ 65mm, else set left (or bottom) to 10mm on every sheet", () => {
  assert.equal(CENTER_MAX_LR_MARGIN_MM, 32.5);
  const makeTestSheet = (mat: "plywood" | "mdf" | "back", w: number, h: number, sheetW = 1220, sheetH = 2440): Sheet => ({
    index: 0,
    material: mat,
    thickness: mat === "back" ? 5 : 16.5,
    matId: null,
    sheetW,
    sheetH,
    placed: [{ part: mkPart("P", w, h, mat), x: 0, y: 0, w, h, rotated: false }],
    offcuts: [],
    util: (w * h) / (sheetW * sheetH),
    usedArea: w * h,
    strategy: "test",
    effectiveMarginMm: 10,
  });

  for (const mat of ["plywood", "mdf", "back"] as const) {
    const S = { ...DEFAULT_SETTINGS, sheetW: 1220, sheetH: 2440, sheetMargin: 10, partClearance: 6 };

    // 1) Tight sheet (L+R = 50mm ≤ 65mm, B+T = 50mm ≤ 65mm) → CENTERED on both axes
    const tight = makeTestSheet(mat, 1170, 2390);
    alignSheetsAfterNest([tight], S);
    const tL = S.sheetMargin + tight.placed[0].x;
    const tR = tight.sheetW - (S.sheetMargin + tight.placed[0].x + tight.placed[0].w);
    const tB = S.sheetMargin + tight.placed[0].y;
    const tT = tight.sheetH - (S.sheetMargin + tight.placed[0].y + tight.placed[0].h);
    assert.ok(Math.abs(tL - tR) <= 0.5 && Math.abs(tB - tT) <= 0.5, `${mat} tight sheet should center (L=${tL}, R=${tR}, B=${tB}, T=${tT})`);

    // 2) Wide margin (L+R = 120mm > 65mm, B+T = 140mm > 65mm) → left=10mm, bottom=10mm
    const wide = makeTestSheet(mat, 1100, 2300);
    alignSheetsAfterNest([wide], S);
    const wL = S.sheetMargin + wide.placed[0].x;
    const wB = S.sheetMargin + wide.placed[0].y;
    assert.equal(wL, 10, `${mat} wide sheet must set left margin to 10mm, got ${wL}`);
    assert.equal(wB, 10, `${mat} wide sheet must set bottom margin to 10mm, got ${wB}`);

    // 3) Wide X (L+R = 120mm > 65mm), tight Y (B+T = 20mm ≤ 65mm) → left=10mm, Y centered (10/10)
    const xOnly = makeTestSheet(mat, 1100, 2420);
    alignSheetsAfterNest([xOnly], S);
    assert.equal(S.sheetMargin + xOnly.placed[0].x, 10, `${mat} X-only wide sets left to 10mm`);
    assert.equal(S.sheetMargin + xOnly.placed[0].y, 10, `${mat} Y centered when B+T=20mm`);
  }

  // 4) Single-axis Y-only wide check (L+R = 50mm ≤ 65mm -> centered 25/25; B+T = 1240mm > 65mm -> bottom=10mm)
  const S = { ...DEFAULT_SETTINGS, sheetW: 1220, sheetH: 2440, sheetMargin: 10, partClearance: 6 };
  const yOnly = makeTestSheet("plywood", 1170, 1200);
  yOnly.offcuts = [{ x: 0, y: 1200, w: 1170, h: 1200 }];
  alignSheetsAfterNest([yOnly], S);
  assert.equal(S.sheetMargin + yOnly.placed[0].x, 25, "X centers to 25/25 when L+R=50mm <= 65mm");
  assert.equal(S.sheetMargin + yOnly.placed[0].y, 10, "Y sets bottom to 10mm when B+T=1240mm > 65mm");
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
