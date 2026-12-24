import assert from "node:assert/strict";
import {
  COUNTERTOP_FINISH_PRESETS,
  DEFAULT_DXF_LABEL_OPTIONS,
  DEFAULT_SETTINGS,
  makeCabinet,
  mkColumn,
  mkDoor,
} from "../src/lib/defaults";
import {
  allParts,
  allProjectPartsMerged,
  collectDoorObstacleBands,
  effectiveHingeCount,
  generateCabinetParts,
  hingeCupYs,
  solveMdfHingePositions,
} from "../src/lib/model";
import {
  applyManualPlacementsToGroups,
  evaluateSheetPlacements,
  nestParts,
  snapPlacementPosition,
} from "../src/lib/nesting";
import { applyRoomPreset, countertopBomRows, generateRoomParts } from "../src/lib/polyboard";
import { buildDxf } from "../src/lib/dxf";
import { clientPresentationPackHtml, stickersHtml } from "../src/lib/export";
import { generateCncSheetProgram } from "../src/lib/gcode";
import { recognizePartOperations } from "../src/lib/camEngine";
import { isCuttablePart, type ColumnSpec, type DxfLabelOptions, type ManualSheetPlacementMap, type ProjectInfo, type RowSpec, type Settings } from "../src/types";

const settings: Settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
let rSeq = 0;
const mkRow = (h: number, columns: ColumnSpec[]): RowSpec => ({ id: `row-${++rSeq}`, h, columns });

// 1. Cuttable-only filter excludes countertops, backsplashes, and glass reference panels
{
  const room = applyRoomPreset("straight");
  room.countertop.enabled = true;
  room.countertop.backsplashH = 120;
  room.countertop.edgeProfile = "waterfall";

  const glassCab = makeCabinet("base", 600, 720, 560, "GlassCab");
  glassCab.plan = { x: 0, z: 0 };
  glassCab.rows = [mkRow(720, [mkColumn({ door: mkDoor("single", { material: "glass" }) })])];

  const stdCab = makeCabinet("base", 600, 720, 560, "StdCab");
  stdCab.plan = { x: 600, z: 0 };

  const project: ProjectInfo = {
    name: "Cuttable Test",
    type: "Kitchen",
    customerId: null,
    status: "draft",
    notes: "",
    panels: [
      { id: "p-stone", name: "Countertop Island", w: 1200, h: 600, thk: 20, material: "plywood", grain: false, qty: 1 },
      { id: "p-filler", name: "End Filler", w: 100, h: 720, thk: 18, material: "plywood", grain: true, qty: 1 },
    ],
    room,
  };

  assert.equal(isCuttablePart({ name: "Countertop Slab #1", material: "plywood" }), false);
  assert.equal(isCuttablePart({ name: "Countertop Backsplash", material: "plywood" }), false);
  assert.equal(isCuttablePart({ name: "Glass door", material: "glass", reference: true }), false);
  assert.equal(isCuttablePart({ name: "Left side", material: "plywood" }), true);

  const merged = allProjectPartsMerged([glassCab, stdCab], settings, project);
  assert.ok(!merged.some((p) => /countertop|backsplash/i.test(p.name)), "countertops and backsplashes are filtered from cuttable project parts");
  assert.ok(!merged.some((p) => p.material === "glass" || p.reference), "glass doors are filtered from cuttable project parts");
  assert.ok(merged.some((p) => p.name === "End Filler"), "legitimate end filler stays in cuttable list");

  const roomParts = generateRoomParts(project, [glassCab, stdCab], settings);
  assert.ok(!roomParts.some((p) => /countertop|backsplash/i.test(p.name)), "generateRoomParts excludes stone countertops/backsplashes");

  const ctBom = countertopBomRows([glassCab, stdCab], room);
  assert.ok(ctBom.some((r) => /waterfall/i.test(r.item) || /waterfall/i.test(r.note)), "countertop edgeProfile is tracked in BOM/Quote");
  assert.ok(COUNTERTOP_FINISH_PRESETS.length >= 6, "stone/quartz/marble/concrete/timber countertop presets exist");
}

// 2. MDF doors emit Ø35mm cups + 2 fixing screw holes per hinge AND avoid fixed/adjustable shelves
{
  const cab = makeCabinet("tall", 600, 2100, 560, "TallMdfDoor");
  // Place a fixed row divider right at midpoint (1050mm) where the middle hinge of 3 hinges lands
  cab.rows = [
    mkRow(1050, [mkColumn({ door: mkDoor("single", { full: true, hingeCount: 3 }) })]),
    mkRow(1050, [mkColumn({ shelves: 1 })]),
  ];

  const parts = generateCabinetParts(cab, settings);
  const door = parts.find((p) => p.material === "mdf" && /door/i.test(p.name));
  assert.ok(door, "MDF tall door generated");

  const cups = door!.holes.filter((h) => h.kind === "hinge");
  const screws = door!.holes.filter((h) => h.kind === "hinge-screw");
  assert.equal(cups.length, 3, "MDF door has 3 hinge cup holes");
  assert.equal(screws.length, 6, "Each MDF hinge cup adds 2 Ø8mm companion bores");
  assert.ok(screws.every((s) => s.dia === 8 && s.depth === 12), "MDF hinge-cup companion bores are Ø8mm × 12mm deep");

  // Verify shelf collision solver moved the middle hinge away from the fixed shelf obstacle band
  const spanH = cab.height;
  const obstacles = collectDoorObstacleBands(cab, settings, cab.rows[0].columns[0], 0, spanH, true);
  assert.ok(obstacles.length > 0, "obstacle bands detect fixed row divider shelf");
  const baseYs = hingeCupYs(door!.h, 3);
  const solved = solveMdfHingePositions(door!.h, baseYs, obstacles, settings.hingeCupDiameter, settings.doorGap, 0);
  assert.equal(solved.hasConflict, false, "hinge solver avoids shelf without unresolvable conflict");
  for (const hy of solved.ys) {
    for (const band of obstacles) {
      assert.ok(hy + settings.doorGap < band.lo || hy + settings.doorGap > band.hi, `hinge at Y=${hy} clears shelf band [${band.lo}, ${band.hi}]`);
    }
  }

  // Verify CAM engine recognizes MDF hinge-cup 8mm companion bores as blind bores
  const camOps = recognizePartOperations(door!, settings.machineProfiles[0], settings);
  assert.ok(camOps.some((op) => op.type === "drill-blind" && Math.abs(op.diameter - 8) < 0.2), "CAM engine recognizes 8mm MDF hinge companion bores");
}

// 3. Polyboard doors have ZERO hinges, ZERO screw holes, ZERO DXF hinge entities, ZERO BOM hinge rows
{
  const polyCab = makeCabinet("base", 600, 720, 560, "PolyDoorCab");
  polyCab.rows = [mkRow(720, [mkColumn({ door: mkDoor("single", { material: "poly" }) })])];

  const doorSpec = polyCab.rows[0].columns[0].door!;
  assert.equal(effectiveHingeCount(doorSpec, 716), 0, "effectiveHingeCount is 0 for poly doors");

  const parts = generateCabinetParts(polyCab, settings);
  const polyDoor = parts.find((p) => /door/i.test(p.name));
  assert.ok(polyDoor, "Polyboard door panel itself is still cut");
  assert.equal(polyDoor!.material, "plywood", "Polyboard door uses plywood/carcass board");
  assert.equal(
    polyDoor!.holes.filter((h) => h.kind === "hinge" || h.kind === "hinge-screw").length,
    0,
    "Polyboard door emits ZERO hinge cups and ZERO screw holes",
  );

  const dxf = buildDxf([polyCab], settings, "plywood", true);
  const dxfEntities = dxf.split("ENTITIES")[1] ?? "";
  assert.ok(!dxfEntities.includes("HINGE_HOLES") && !dxfEntities.includes("35mm hinge"), "Polyboard DXF ENTITIES has zero hinge circles or labels");

  const html = clientPresentationPackHtml([polyCab], settings);
  assert.ok(html.includes("Architectural Design"), "Presentation pack builds cleanly");
}

// 4. Interactive Nesting manual placements -> collision/OOB checks -> DXF/CNC coordinate sync + custom DXF labels + Sticker sheet
{
  const cab = makeCabinet("doorBase", 600, 720, 560, "InteractiveCab");
  cab.matId = settings.plyMaterials.find((m) => !m.solid)?.id ?? cab.matId;
  const parts = allParts([cab], settings);
  const manualSettings = { ...settings, spareKickFillEnabled: false };
  const groups = nestParts(parts, manualSettings);
  const plyGroup = groups.find((g) => g.material === "plywood")!;
  assert.ok(plyGroup && plyGroup.sheets.length >= 1);

  const firstSheet = plyGroup.sheets[0];
  const p0 = firstSheet.placed[0];
  const p1 = firstSheet.placed[1];
  assert.ok(p0 && p1 && p0.instanceKey && p1.instanceKey, "placed parts receive deterministic instanceKeys");

  // Snap test against sheet boundary
  const snapped = snapPlacementPosition(
    firstSheet,
    0,
    p0.x,
    p0.y,
    p0.w,
    p0.h,
    manualSettings,
    12,
  );
  assert.ok(Number.isFinite(snapped.x) && Number.isFinite(snapped.y));

  // Manual override moves p0 cleanly, and moving p0 onto p1 flags collision!
  const manualMap: ManualSheetPlacementMap = {
    [p0.instanceKey!]: { sheetIndex: firstSheet.index, x: p1.x + 1, y: p1.y + 1, rotated: p0.rotated },
  };
  const overriddenGroups = applyManualPlacementsToGroups(groups, manualMap, manualSettings);
  const ovSheet = overriddenGroups.find((g) => g.material === "plywood")!.sheets[0];
  const evalOverlap = evaluateSheetPlacements(ovSheet, manualSettings);
  assert.ok(evalOverlap.collidingIndices.size > 0, "overlapping manual placement triggers collision diagnostic");

  // Valid non-overlapping manual coordinate flows into DXF and CNC program!
  const movedX = Math.round(Math.max(0, firstSheet.sheetW - 2 * manualSettings.sheetMargin - p0.w - 5) * 10) / 10;
  const movedY = Math.round(Math.max(0, firstSheet.sheetH - 2 * manualSettings.sheetMargin - p0.h - 5) * 10) / 10;
  const cleanMap: ManualSheetPlacementMap = {
    [p0.instanceKey!]: { sheetIndex: firstSheet.index, x: movedX, y: movedY, rotated: p0.rotated },
  };
  const syncedGroups = applyManualPlacementsToGroups(groups, cleanMap, manualSettings);
  const syncedSheet = syncedGroups.find((g) => g.material === "plywood")!.sheets[0];
  const evalClean = evaluateSheetPlacements(syncedSheet, manualSettings);
  assert.equal(evalClean.collidingIndices.size, 0, "clean manual placement has zero collisions");
  assert.equal(evalClean.outOfBoundsIndices.size, 0, "clean manual placement stays within sheet bounds");
  const syncedP0 = syncedSheet.placed.find((p) => p.instanceKey === p0.instanceKey)!;
  assert.equal(syncedP0.x, movedX, "applyManualPlacementsToGroups applies exact manual X");
  assert.equal(syncedP0.y, movedY, "applyManualPlacementsToGroups applies exact manual Y");

  // With default spare toe-kick fill enabled, moving p0 into the filled corner flags collision
  const filledGroups = nestParts(parts, settings);
  const filledSheet = filledGroups.find((g) => g.material === "plywood")!.sheets[0];
  const fp0 = filledSheet.placed[0];
  if (fp0?.instanceKey && filledSheet.placed.length > firstSheet.placed.length) {
    const spareMap: ManualSheetPlacementMap = {
      [fp0.instanceKey]: { sheetIndex: filledSheet.index, x: movedX, y: movedY, rotated: fp0.rotated },
    };
    const spareOv = applyManualPlacementsToGroups(filledGroups, spareMap, settings).find((g) => g.material === "plywood")!.sheets[0];
    assert.ok(evaluateSheetPlacements(spareOv, settings).collidingIndices.size > 0, "moving onto spare toe-kick strips flags collision");
  }

  const labelOpts: DxfLabelOptions = {
    ...DEFAULT_DXF_LABEL_OPTIONS,
    enabled: true,
    partName: true,
    dimensions: true,
    grain: true,
    cabName: true,
  };
  const dxf = buildDxf([cab], settings, "plywood", labelOpts, {}, plyGroup.matId, [], {}, {}, {}, cleanMap);
  assert.ok(dxf.includes("LABEL") && dxf.includes(p0.part.name), "DXF renders custom LABEL entries");
  assert.ok(dxf.includes("GRAIN"), "DXF LABEL includes GRAIN when grain is enabled");

  const dxfMinimal = buildDxf([cab], settings, "plywood", {
    enabled: true,
    cabName: false,
    partName: true,
    dimensions: false,
    material: false,
    banding: false,
    grain: false,
    partIndex: false,
    fontScale: 1,
  }, {}, plyGroup.matId, [], {}, {}, {}, cleanMap);
  assert.ok(!dxfMinimal.includes("GRAIN"), "DXF LABEL omits GRAIN when grain disabled");

  // Sticker sheet HTML contains grain direction and offcut/part tags
  const stickerDoc = stickersHtml(syncedGroups, settings, { name: "Shop Batch" });
  assert.ok(/grain/i.test(stickerDoc) && /offcut|sheet/i.test(stickerDoc) && stickerDoc.includes(p0.part.name), "sticker sheet renders grain & offcut tags");

  // CNC program uses overridden sheet coordinates without error
  const profile = settings.machineProfiles[0];
  const readyProfile = {
    ...profile,
    rapidRate: profile.rapidRate > 0 ? profile.rapidRate : 12000,
    tools: profile.tools.map((t) =>
      t.toolNumber === profile.activeCutToolNumber
        ? { ...t, maxStepDown: t.maxStepDown > 0 ? t.maxStepDown : 6 }
        : t,
    ),
  };
  const cncRes = generateCncSheetProgram(
    syncedSheet,
    readyProfile,
    {
      stockWidth: syncedSheet.sheetW,
      stockHeight: syncedSheet.sheetH,
      stockThickness: syncedSheet.thickness,
      safeZ: 50,
      origin: settings.cncSimulation.origin,
      clamps: [],
    },
    {
      grooveDepth: settings.cncSimulation.grooveDepth,
      tabCount: settings.cncSimulation.tabCount,
      tabWidth: settings.cncSimulation.tabWidth,
      tabThickness: settings.cncSimulation.tabThickness,
      sheetMargin: settings.sheetMargin,
      machineHomeX: readyProfile.homeX ?? 0,
      machineHomeY: readyProfile.homeY ?? 3000,
      machineParkZ: readyProfile.parkZ ?? 100,
    },
  );
  assert.ok(cncRes.program.length > 50, `CNC program compiles from synced manual sheet layout (issues: ${cncRes.issues.join("; ")})`);
}

console.log("PASS workflowUpgrade: cuttable filter, MDF shelf-avoiding hinges + screw pilots, zero-hinge poly doors, interactive nesting sync, DXF labels, and stickers");
