import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet } from "../src/lib/defaults";
import {
  appliedBackThickness,
  carcassDepth,
  effectiveCarcassDepth,
  generateCabinetParts,
  totalCabinetDepth,
} from "../src/lib/model";
import {
  applyManualPlacementsToGroups,
  effectiveRotDeg,
  mapPlacedBandEdges,
  placedFeaturePoint,
  placedOutline,
  stampGroupInstanceKeys,
  transformLocalPoint,
  type NestGroup,
  type PlacedPart,
  type Sheet,
} from "../src/lib/nesting";
import { buildDxfForSheet } from "../src/lib/dxf";
import {
  IZZAT_METHOD_ID,
  QARNAWI_METHOD_ID,
  DEFAULT_METHOD_ID,
  applyMethodWorkshopSettings,
  migrateManufacturingMethods,
  solveCarcassJoints,
} from "../src/lib/polyboard";
import type { ManualSheetPlacementMap, Part, Settings } from "../src/types";

const baseSettings: Settings = {
  ...DEFAULT_SETTINGS,
  sheetW: 1220,
  sheetH: 2440,
  sheetMargin: 10,
  partClearance: 6,
  bodyThk: 16.5,
  backThk: 5,
  mdfThk: 19,
};

const asymPart: Part = {
  id: "asym-1",
  cabId: "c1",
  cabName: "Cab1",
  name: "Asym Panel",
  w: 400,
  h: 600,
  qty: 1,
  material: "plywood",
  thickness: 16.5,
  band: { top: true, left: true },
  shape: "poly",
  outline: [
    [0, 0],
    [400, 0],
    [400, 500],
    [300, 600],
    [0, 600],
  ],
  holes: [{ x: 50, y: 100, dia: 8, depth: 10, kind: "fitting" }],
  grooves: [{ x1: 20, y1: 40, x2: 380, y2: 50, width: 10, depth: 8, kind: "slot" }],
  cutouts: [{ id: "co1", shape: "circle", x: 120, y: 450, diameter: 40, depth: 16.5, label: "Cable" }],
  grain: false,
  noRotate: true, // non-grain panel with default cut-list orientation lock
  note: "",
};

// 1. transformLocalPoint covers 0°, 90°, 180°, 270°, mirrorX, mirrorY, and combined flips
{
  assert.deepEqual(transformLocalPoint(50, 100, 400, 600, 0, false, false), [50, 100]);
  assert.deepEqual(transformLocalPoint(50, 100, 400, 600, 90, false, false), [100, 350]);
  assert.deepEqual(transformLocalPoint(50, 100, 400, 600, 180, false, false), [350, 500]);
  assert.deepEqual(transformLocalPoint(50, 100, 400, 600, 270, false, false), [500, 50]);

  assert.deepEqual(transformLocalPoint(50, 100, 400, 600, 0, true, false), [350, 100]);
  assert.deepEqual(transformLocalPoint(50, 100, 400, 600, 0, false, true), [50, 500]);
  assert.deepEqual(transformLocalPoint(50, 100, 400, 600, 0, true, true), [350, 500]);

  // 90° CW + Mirror X flips inside rotated (600 × 400) box
  assert.deepEqual(transformLocalPoint(50, 100, 400, 600, 90, true, false), [500, 350]);
  // 90° CW + Mirror Y flips inside rotated (600 × 400) box
  assert.deepEqual(transformLocalPoint(50, 100, 400, 600, 90, false, true), [100, 50]);
}

// 2. Band edge mapping follows both rotation and mirror axes
{
  const band = { top: true, left: true };
  assert.deepEqual(mapPlacedBandEdges(band, 0, false, false), { top: true, right: false, bottom: false, left: true });
  assert.deepEqual(mapPlacedBandEdges(band, 0, true, false), { top: true, right: true, bottom: false, left: false });
  assert.deepEqual(mapPlacedBandEdges(band, 0, false, true), { top: false, right: false, bottom: true, left: true });
  assert.deepEqual(mapPlacedBandEdges(band, 90, false, false), { top: true, right: true, bottom: false, left: false });
  assert.deepEqual(mapPlacedBandEdges(band, 90, true, false), { top: true, right: false, bottom: false, left: true });
  assert.deepEqual(mapPlacedBandEdges(band, 180, false, false), { top: false, right: true, bottom: true, left: false });
  assert.deepEqual(mapPlacedBandEdges(band, 270, false, false), { top: false, right: false, bottom: true, left: true });
}

// 3. applyManualPlacementsToGroups handles 0/90/180/270° stepping & Mirror X/Y
{
  const initialPlaced: PlacedPart = {
    part: asymPart,
    x: 20,
    y: 30,
    w: 400,
    h: 600,
    rotated: false,
    rotDeg: 0,
  };
  const sheet: Sheet = {
    index: 0,
    key: "plywood@16.5@def",
    material: "plywood",
    matId: null,
    thickness: 16.5,
    sheetW: 1220,
    sheetH: 2440,
    placed: [initialPlaced],
    offcuts: [],
    usedArea: 400 * 600,
    util: (400 * 600) / (1200 * 2420),
    strategy: "test",
  };
  const baseGroup = stampGroupInstanceKeys({
    key: "plywood@16.5@def",
    material: "plywood",
    matId: null,
    thickness: 16.5,
    sheets: [sheet],
    partCount: 1,
    totalArea: 400 * 600,
    avgUtil: sheet.util,
    unplaced: 0,
    unplacedParts: [],
    strategy: "test",
  });
  const ikey = baseGroup.sheets[0].placed[0].instanceKey!;

  // Step to 180° + Mirror X
  const manual: ManualSheetPlacementMap = {
    [ikey]: { sheetIndex: 0, x: 50, y: 80, rotated: false, rotDeg: 180, mirrorX: true },
  };
  const updated = applyManualPlacementsToGroups([baseGroup], manual, baseSettings)[0].sheets[0].placed[0];
  assert.equal(effectiveRotDeg(updated), 180);
  assert.equal(updated.w, 400);
  assert.equal(updated.h, 600);
  assert.equal(updated.mirrorX, true);
  assert.equal(updated.mirrorY, false);

  // Hole at (50, 100) → 180°: (350, 500) → mirrorX: (50, 500)
  const holePtTopLeft = placedFeaturePoint(updated, 50, 100, "top left");
  assert.deepEqual(holePtTopLeft, [50, 500]);

  // DXF reflects exact transformed hole coordinate (x=50+50=100, y=80+500=580) and R180 MX tag
  const dxf = buildDxfForSheet(
    { ...baseGroup.sheets[0], placed: [updated] },
    true,
    { bandMarkers: true, settings: baseSettings },
  );
  assert.ok(dxf.includes("FITTING_HOLES\n10\n100\n20\n580\n"), "DXF hole matches 180° + Mirror X coordinate");
  assert.ok(dxf.includes("400 x 600 R180 MX"), "DXF label includes R180 MX transform tag");

  // Whole-sheet Mirror X mathematical identity: X' = useW - X
  const useW = 1220 - 2 * baseSettings.sheetMargin; // 1200
  const useH = 2440 - 2 * baseSettings.sheetMargin; // 2420
  const origHoleWorldX = updated.x + transformLocalPoint(50, 100, 400, 600, 180, true, false)[0];
  const origHoleWorldY = updated.y + transformLocalPoint(50, 100, 400, 600, 180, true, false)[1];

  const mirrorXPatch: ManualSheetPlacementMap = {
    [ikey]: {
      sheetIndex: 0,
      x: useW - updated.x - updated.w,
      y: updated.y,
      rotated: false,
      rotDeg: 180,
      mirrorX: !updated.mirrorX,
      mirrorY: Boolean(updated.mirrorY),
    },
  };
  const mirroredSheetX = applyManualPlacementsToGroups([baseGroup], mirrorXPatch, baseSettings)[0].sheets[0].placed[0];
  const mirroredHoleWorldX =
    mirroredSheetX.x + transformLocalPoint(50, 100, 400, 600, 180, Boolean(mirroredSheetX.mirrorX), Boolean(mirroredSheetX.mirrorY))[0];
  assert.equal(mirroredHoleWorldX, useW - origHoleWorldX, "whole-sheet Mirror X maps hole to exact useW - X");

  // Whole-sheet Mirror Y mathematical identity: Y' = useH - Y
  const mirrorYPatch: ManualSheetPlacementMap = {
    [ikey]: {
      sheetIndex: 0,
      x: updated.x,
      y: useH - updated.y - updated.h,
      rotated: false,
      rotDeg: 180,
      mirrorX: Boolean(updated.mirrorX),
      mirrorY: !updated.mirrorY,
    },
  };
  const mirroredSheetY = applyManualPlacementsToGroups([baseGroup], mirrorYPatch, baseSettings)[0].sheets[0].placed[0];
  const mirroredHoleWorldY =
    mirroredSheetY.y + transformLocalPoint(50, 100, 400, 600, 180, Boolean(mirroredSheetY.mirrorX), Boolean(mirroredSheetY.mirrorY))[1];
  assert.equal(mirroredHoleWorldY, useH - origHoleWorldY, "whole-sheet Mirror Y maps hole to exact useH - Y");

  // Step to 270° swaps bounding box to 600×400 and mirrors outline vertices accurately
  const rot270Patch: ManualSheetPlacementMap = {
    [ikey]: { sheetIndex: 0, x: 50, y: 80, rotated: true, rotDeg: 270, mirrorX: false, mirrorY: true },
  };
  const rot270Placed = applyManualPlacementsToGroups([baseGroup], rot270Patch, baseSettings)[0].sheets[0].placed[0];
  assert.equal(rot270Placed.w, 600);
  assert.equal(rot270Placed.h, 400);
  const outline270 = placedOutline(rot270Placed);
  assert.deepEqual(outline270[0], transformLocalPoint(0, 0, 400, 600, 270, false, true));
}

// 4. Universal carcass-first depth (575mm carcass + 5mm back veneer = 580mm total) for ALL users
{
  const methods = migrateManufacturingMethods(undefined);
  for (const methodId of [DEFAULT_METHOD_ID, IZZAT_METHOD_ID, QARNAWI_METHOD_ID]) {
    const method = methods.find((m) => m.id === methodId)!;
    const s = applyMethodWorkshopSettings({ ...baseSettings, activeMethodId: methodId }, method);
    const cab = { ...makeCabinet("doorBase", 800, 720, 575, `DepthTest-${method.name}`, s), hasFronts: true, hasBack: true };
    const joint = solveCarcassJoints(cab, s, method, 720, s.mdfThk, s.backThk);

    assert.equal(carcassDepth(cab, s), 575, `${method.name}: carcassDepth stays 575mm`);
    assert.equal(effectiveCarcassDepth(cab, s), 575, `${method.name}: effectiveCarcassDepth stays 575mm`);
    assert.equal(joint.depthMm, 575, `${method.name}: solveCarcassJoints depthMm stays 575mm`);

    if (method.structure.backMode === "applied") {
      assert.equal(appliedBackThickness(cab, s), 5, `${method.name}: applied back veneer adds 5mm`);
      assert.equal(totalCabinetDepth(cab, s), 575 + 5 + s.mdfThk, `${method.name}: totalCabinetDepth = 575 + 5 + MDF door`);
    } else {
      assert.equal(appliedBackThickness(cab, s), 0, `${method.name}: non-applied back adds 0mm`);
      assert.equal(totalCabinetDepth(cab, s), 575 + s.mdfThk, `${method.name}: totalCabinetDepth = 575 + MDF door`);
    }

    const parts = generateCabinetParts(cab, s);
    const sideL = parts.find((p) => p.panelKey === "side-L")!;
    assert.equal(sideL.w, 575, `${method.name}: Side L depth matches exact carcass depth 575mm`);

    const noBackCab = { ...cab, hasBack: false };
    assert.equal(totalCabinetDepth(noBackCab, s), 575 + s.mdfThk, `${method.name}: disabling back veneer keeps carcass + MDF door`);
    const bareCab = { ...cab, hasBack: false, hasFronts: false };
    assert.equal(totalCabinetDepth(bareCab, s), 575, `${method.name}: no back & no front stays exact carcass 575mm`);
  }
}

console.log("rotateMirrorDepth.regression.test.ts: PASS");
