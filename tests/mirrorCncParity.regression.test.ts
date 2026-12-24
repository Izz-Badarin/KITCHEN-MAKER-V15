import assert from "node:assert/strict";
import { DEFAULT_SETTINGS } from "../src/lib/defaults";
import {
  applyManualPlacementsToGroups,
  mapPlacedBandEdges,
  rotatedDims,
  transformLocalPoint,
  type NestGroup,
  type PlacedPart,
  type RotDeg,
  type Sheet,
} from "../src/lib/nesting";
import { buildSheetMachiningIR } from "../src/lib/postProcessors";
import { generateCncSheetToolpaths } from "../src/lib/gcode";
import { renderPartLabelCardHtml } from "../src/lib/labelTemplate";
import {
  buildPartTransformPlacement,
  buildResetSheetMirrorPatch,
  buildSheetMirrorPatch,
  formatPlacementTransformBadge,
} from "../src/lib/sheetMirror";
import type { Part } from "../src/types";

const approxEq = (a: number, b: number, eps = 0.05, msg?: string) => {
  assert.ok(Math.abs(a - b) <= eps, `${msg ?? "approxEq"}: expected ${a} ≈ ${b} (diff ${Math.abs(a - b)})`);
};

function makeAsymmetricPart(): Part {
  return {
    cabId: "cab-mirror-1",
    cabName: "Base 1",
    name: "Side L",
    w: 500,
    h: 720,
    qty: 1,
    material: "plywood",
    thickness: 18,
    band: { top: true, right: true, bottom: false, left: false },
    holes: [
      { x: 37, y: 80, dia: 5, depth: 12, kind: "shelf" },
      { x: 110, y: 640, dia: 8, depth: 14, kind: "dowel" },
    ],
    grooves: [
      { x1: 20, y1: 10, x2: 20, y2: 710, width: 6, depth: 8, axis: "y" },
    ],
    cutouts: [],
    shape: "rect",
    outline: [],
    grain: false,
    note: "",
    partNumber: 1,
  };
}

function makeSheetWithPart(pp: PlacedPart, sheetW = 1220, sheetH = 2440): Sheet {
  return {
    index: 0,
    key: "plywood@18@def",
    material: "plywood",
    matId: null,
    thickness: 18,
    sheetW,
    sheetH,
    placed: [pp],
    offcuts: [],
    util: 0.12,
    usedArea: pp.part.w * pp.part.h,
    strategy: "skyline",
  };
}

const settings = DEFAULT_SETTINGS;
const profile = settings.machineProfiles.find((m) => m.id === settings.activeMachineProfileId) ?? settings.machineProfiles[0];
const part = makeAsymmetricPart();
const rots: RotDeg[] = [0, 90, 180, 270];

// 1. Post-processor MachiningIR & core G-code bore parity across all rotDeg × mirrorX × mirrorY combinations
for (const rotDeg of rots) {
  for (const mirrorX of [false, true]) {
    for (const mirrorY of [false, true]) {
      const dims = rotatedDims(part.w, part.h, rotDeg);
      const placed: PlacedPart = {
        part,
        x: 120,
        y: 200,
        w: dims.w,
        h: dims.h,
        rotated: rotDeg === 90 || rotDeg === 270,
        rotDeg,
        mirrorX,
        mirrorY,
        instanceKey: "inst-1",
      };
      const sheet = makeSheetWithPart(placed);

      // Check postProcessors.ts IR bores match transformLocalPoint & gcode.ts toolpaths
      const ir = buildSheetMachiningIR(sheet, settings, "front");
      const irBores = ir.instructions.filter((ins) => ins.op === "drill_bore");
      assert.equal(irBores.length, part.holes.length, `IR bore count mismatch for r=${rotDeg} mx=${mirrorX} my=${mirrorY}`);

      const expectedBores = part.holes.map((h) => {
        const [lx, ly] = transformLocalPoint(h.x, h.y, part.w, part.h, rotDeg, mirrorX, mirrorY);
        return [placed.x + lx, placed.y + ly] as [number, number];
      });

      const gcodePaths = generateCncSheetToolpaths(sheet, profile, 0, 8);
      const gcodeHoles = gcodePaths.filter((p) => p.kind === "hole" && p.center).map((p) => p.center!);
      assert.equal(gcodeHoles.length, part.holes.length, `G-code hole count mismatch for r=${rotDeg} mx=${mirrorX} my=${mirrorY}`);

      for (const [ex, ey] of expectedBores) {
        const irMatch = irBores.some((b) => b.op === "drill_bore" && Math.abs(b.x - ex) <= 0.05 && Math.abs(b.y - ey) <= 0.05);
        assert.ok(irMatch, `IR bore missing (${ex.toFixed(1)}, ${ey.toFixed(1)}) for r=${rotDeg} mx=${mirrorX} my=${mirrorY}`);

        const gcMatch = gcodeHoles.some(([gx, gy]) => Math.abs(gx - ex) <= 0.05 && Math.abs(gy - ey) <= 0.05);
        assert.ok(gcMatch, `G-code bore missing (${ex.toFixed(1)}, ${ey.toFixed(1)}) for r=${rotDeg} mx=${mirrorX} my=${mirrorY}`);
      }

      // Check groove/cutout coordinates in IR stay strictly inside transformed part bbox
      const irCuts = ir.instructions.filter((ins) => ins.op === "cut_line");
      assert.ok(irCuts.length > 0, `Expected cut lines for r=${rotDeg} mx=${mirrorX} my=${mirrorY}`);
      for (const c of irCuts) {
        if (c.op !== "cut_line") continue;
        assert.ok(
          c.x >= placed.x - 10 && c.x <= placed.x + dims.w + 10 && c.y >= placed.y - 10 && c.y <= placed.y + dims.h + 10,
          `IR cut_line out of part bounds (${c.x}, ${c.y}) for r=${rotDeg} mx=${mirrorX} my=${mirrorY}`,
        );
      }

      // Check label banding edges match mapPlacedBandEdges + MX/MY tags
      const labelHtml = renderPartLabelCardHtml(
        {
          part,
          partNo: 1,
          materialLabel: "Plywood 18mm",
          rotated: placed.rotated,
          rotDeg,
          mirrorX,
          mirrorY,
        },
        { ...settings.labelTemplate, language: "en" },
      );
      const phys = mapPlacedBandEdges(part.band, rotDeg, mirrorX, mirrorY);
      assert.equal(labelHtml.includes("↓ TOP</span>"), phys.top, `Label TOP mismatch for r=${rotDeg} mx=${mirrorX} my=${mirrorY}`);
      assert.equal(labelHtml.includes("↑ BOT</span>"), phys.bottom, `Label BOT mismatch for r=${rotDeg} mx=${mirrorX} my=${mirrorY}`);
      assert.equal(labelHtml.includes("→ LFT</span>"), phys.left, `Label LFT mismatch for r=${rotDeg} mx=${mirrorX} my=${mirrorY}`);
      assert.equal(labelHtml.includes("← RGT</span>"), phys.right, `Label RGT mismatch for r=${rotDeg} mx=${mirrorX} my=${mirrorY}`);
      if (mirrorX) assert.ok(labelHtml.includes("MX"), `Label missing MX badge for r=${rotDeg} mx=${mirrorX} my=${mirrorY}`);
      if (mirrorY) assert.ok(labelHtml.includes("MY"), `Label missing MY badge for r=${rotDeg} mx=${mirrorX} my=${mirrorY}`);
    }
  }
}

// 2. Sheet mirroring: symmetry, double-mirror roundtrip, bounds, and locked-part skipping
{
  const pA: PlacedPart = { part, x: 10, y: 20, w: 500, h: 720, rotated: false, rotDeg: 0, instanceKey: "k-a" };
  const pB: PlacedPart = { part: { ...part, name: "Side R", partNumber: 2 }, x: 550, y: 20, w: 500, h: 720, rotated: false, rotDeg: 0, instanceKey: "k-b" };
  const margin = 10;
  const sheet = makeSheetWithPart(pA);
  sheet.placed = [pA, pB];

  // Mirror X skipping locked k-b
  const mxRes = buildSheetMirrorPatch(sheet, "x", margin, { lockedInstanceKeys: new Set(["k-b"]) });
  assert.equal(mxRes.mirroredCount, 1);
  assert.equal(mxRes.skippedLockedCount, 1);
  assert.ok(!("k-b" in mxRes.patch), "Locked part must not be modified by sheet mirror");
  const useW = sheet.sheetW - 2 * margin;
  approxEq(mxRes.patch["k-a"].x, useW - pA.x - pA.w, 0.1, "Mirror X position");
  assert.equal(mxRes.patch["k-a"].y, pA.y);
  assert.equal(mxRes.patch["k-a"].mirrorX, true);
  assert.equal(mxRes.patch["k-a"].mirrorY, false);

  // Double-mirror X restores exact original position & flags
  const group: NestGroup = {
    key: sheet.key!,
    material: "plywood",
    matId: null,
    thickness: 18,
    sheets: [sheet],
    totalParts: 2,
    totalArea: 2 * part.w * part.h,
    util: 0.2,
    unplaced: [],
  };
  const after1 = applyManualPlacementsToGroups([group], mxRes.patch, settings)[0].sheets[0];
  assert.equal(after1.placed.find((p) => p.instanceKey === "k-a")?.mirrorX, true);
  const mxRes2 = buildSheetMirrorPatch(after1, "x", margin, { lockedInstanceKeys: new Set(["k-b"]) });
  const after2 = applyManualPlacementsToGroups([group], { ...mxRes.patch, ...mxRes2.patch }, settings)[0].sheets[0];
  const restoredA = after2.placed.find((p) => p.instanceKey === "k-a")!;
  approxEq(restoredA.x, pA.x, 0.1, "Double Mirror X restores X");
  approxEq(restoredA.y, pA.y, 0.1, "Double Mirror X restores Y");
  assert.equal(restoredA.mirrorX, false);
  assert.equal(restoredA.mirrorY, false);

  // Mirror Y + Reset Sheet Mirror
  const myRes = buildSheetMirrorPatch(after1, "y", margin);
  assert.equal(myRes.mirroredCount, 2);
  const afterMY = applyManualPlacementsToGroups([group], { ...mxRes.patch, ...myRes.patch }, settings)[0].sheets[0];
  const resetRes = buildResetSheetMirrorPatch(afterMY, { lockedInstanceKeys: new Set(["k-b"]) });
  assert.equal(resetRes.mirroredCount, 1);
  assert.equal(resetRes.skippedLockedCount, 1);
  assert.equal(resetRes.patch["k-a"].mirrorX, false);
  assert.equal(resetRes.patch["k-a"].mirrorY, false);
}

// 3. Single-part transform clamps bounds on rotation & badge formatting
{
  const nearRight: PlacedPart = { part, x: 680, y: 100, w: 500, h: 720, rotated: false, rotDeg: 0, instanceKey: "k-edge" };
  const sheet = makeSheetWithPart(nearRight, 1220, 2440);
  const tr = buildPartTransformPlacement(nearRight, sheet, 10, { rotDeg: 90, mirrorX: true });
  assert.ok(tr, "Expected placement entry");
  assert.equal(tr!.rotated, true);
  assert.equal(tr!.rotDeg, 90);
  assert.equal(tr!.mirrorX, true);
  assert.ok(tr!.x + 720 <= 1200.1, `Rotated width must clamp inside usable sheet width (got x=${tr!.x})`);

  assert.equal(formatPlacementTransformBadge({ rotated: true, rotDeg: 90, mirrorX: true, mirrorY: false }, "symbols"), "↻90° ↔X");
  assert.equal(formatPlacementTransformBadge({ rotated: false, rotDeg: 180, mirrorX: false, mirrorY: true }, "ascii"), "↻180° MY");
}

console.log("mirrorCncParity.regression.test: ALL PASSED");
