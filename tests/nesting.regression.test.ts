import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, defaultPlyId, makeCabinet, migrateSettings } from "../src/lib/defaults";
import { nestingCsv } from "../src/lib/export";
import { generateCabinetParts, generatePanelParts } from "../src/lib/model";
import { applyLargestPartBottomLeftInPlace, grainAxisOnSheet, isToeKickPart, layoutIsValid, nestingPartKey, nestingMaterialGroupKey, nestParts, nestSheetEdgeMargins, NEST_BOTTOM_LEFT_TARGET_MARGIN, NEST_MIN_EDGE_MARGIN_MM, NEST_ORIGIN_EDGE_CLEARANCE, NEST_OTHER_EDGE_CLEARANCE, placedFeaturePoint, runNesting, type NestRunProgress } from "../src/lib/nesting";
import type { Part, Settings } from "../src/types";

const settings: Settings = {
  ...DEFAULT_SETTINGS,
  sheetW: 2440,
  sheetH: 1220,
  sheetMargin: 4.1,
  partClearance: 4.1,
  maxSheets: 10,
  nestDirection: "X",
  spareKickFillEnabled: false,
};

function part(name: string, w: number, h: number, noRotate = false): Part {
  return {
    cabId: "nest-regression",
    cabName: "Nesting regression",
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
    noRotate,
    note: "",
  };
}

function withBackgroundTimerThrottle<T>(run: () => Promise<T>): Promise<T> {
  const originalSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = new Proxy(originalSetTimeout, {
    apply(target, thisArg, args) {
      args[1] = Math.max(Number(args[1]) || 0, 100);
      return Reflect.apply(target, thisArg, args);
    },
  });
  return run().finally(() => {
    globalThis.setTimeout = originalSetTimeout;
  });
}

assert.equal(nestingPartKey(part("Shelf", 600, 400)), nestingPartKey(part("Shelf", 600, 400)), "the same cabinet part has a stable locator key");
assert.notEqual(nestingPartKey(part("Shelf", 600, 400)), nestingPartKey({ ...part("Shelf", 600, 400), cabId: "another-cabinet" }), "identical part names in different cabinets remain distinguishable");
const defaultPlywoodCabinet = makeCabinet("base", 600, 720, 560, "Default plywood cabinet");
const defaultPlywoodPart = generateCabinetParts(defaultPlywoodCabinet, settings).find((candidate) => candidate.name === "Side panel L");
assert.ok(defaultPlywoodPart, "default-plywood cabinet part exists");
const defaultPlywoodRawPart = generatePanelParts([{
  id: "raw-default-plywood",
  name: "Added plywood panel",
  w: 400,
  h: 300,
  thk: settings.bodyThk,
  material: "plywood",
  matId: null,
}], settings)[0];
assert.equal(defaultPlywoodRawPart.matId, defaultPlyId(settings), "added panel with default plywood resolves to the same material id as cabinet parts");
const legacyDefaultPlywoodPart = { ...defaultPlywoodRawPart, cabId: "panel:legacy-default", matId: undefined };
assert.equal(
  nestingMaterialGroupKey(legacyDefaultPlywoodPart, settings),
  nestingMaterialGroupKey(defaultPlywoodPart, settings),
  "legacy added panels without a material id resolve to the active default plywood nesting group",
);
const mixedDefaultPlywoodGroup = nestParts([defaultPlywoodPart, defaultPlywoodRawPart], settings);
assert.equal(mixedDefaultPlywoodGroup.length, 1, "same default plywood and thickness from cabinets and added panels share one nesting group");
assert.equal(
  mixedDefaultPlywoodGroup[0].sheets.reduce((count, sheet) => count + sheet.placed.length, 0),
  2,
  "added default-plywood panel is nested alongside a cabinet part",
);
const legacyMixedDefaultPlywoodGroup = nestParts([defaultPlywoodPart, legacyDefaultPlywoodPart], settings);
assert.equal(legacyMixedDefaultPlywoodGroup.length, 1, "legacy added default-plywood panels share the active default material nesting group");
assert.equal(legacyMixedDefaultPlywoodGroup[0].partCount, 2, "legacy default panel is included in the cabinet's default-plywood nest");

const featurePart: Part = {
  ...part("Drawer side", 600, 400),
  holes: [{ x: 25, y: 30, dia: 5, depth: 12, kind: "slide" }],
  grooves: [
    { x1: 20, y1: 35, x2: 580, y2: 35, width: 8, kind: "drawer" },
    { x1: 100, y1: 0, x2: 100, y2: 400, width: 6, kind: "slot" },
  ],
  cutouts: [{ id: "drawer-access", shape: "circle", x: 300, y: 200, diameter: 40 }],
  grain: true,
};
const featureSheet = nestParts([featurePart], settings)[0].sheets[0];
assert.deepEqual(featureSheet.placed[0].part, featurePart, "nesting preserves drawer holes, grooves, and cutouts for CNC output");
const featurePlacement = featureSheet.placed[0];
// normalizeSheetDrawerGrooves flips drawer sides whose groove faces visual bottom 180° in place
// so the bottom groove faces the sheet's visual top edge.
assert.equal(featurePlacement.rotDeg, 180,
  "drawer side with bottom groove is normalized 180° so its groove faces the visual top edge");
assert.deepEqual(placedFeaturePoint(featurePlacement, 25, 30), [featurePart.w - 25, 30],
  "normalized 180° drawer side maps model bottom-left features to the sheet's top-right edge");
const unrotatedFeaturePlacement = { ...featurePlacement, rotDeg: 0 as const, rotated: false };
assert.deepEqual(placedFeaturePoint(unrotatedFeaturePlacement, 25, 30), [25, featurePart.h - 30],
  "unrotated feature coordinates map from model bottom-left to the sheet's top-down view");
const rotatedFeaturePlacement = { ...featurePlacement, w: featurePart.h, h: featurePart.w, rotated: true, rotDeg: 90 as const };
assert.deepEqual(placedFeaturePoint(rotatedFeaturePlacement, 25, 30), [30, 25],
  "rotated feature coordinates map consistently into the rotated part's sheet bounds");
assert.deepEqual(placedFeaturePoint(unrotatedFeaturePlacement, 20, 35), [20, featurePart.h - 35],
  "linear slot endpoints use the same bottom-left to top-down coordinate transform as holes");
assert.deepEqual(placedFeaturePoint(unrotatedFeaturePlacement, 100, 400), [100, 0],
  "full-height linear slots map their upper endpoint to the top edge of the Nesting preview");
assert.ok(featureSheet.offcuts.length > 0, "nesting reports reusable full-size rectangular offcuts");
for (const offcut of featureSheet.offcuts) {
  assert.ok(offcut.w >= settings.minOffcut && offcut.h >= settings.minOffcut, "saved offcuts meet the configured minimum dimensions");
  assert.ok(offcut.x + offcut.w + settings.sheetMargin <= featureSheet.sheetW + 0.01, "offcuts stay within the physical sheet width");
  assert.ok(offcut.y + offcut.h + settings.sheetMargin <= featureSheet.sheetH + 0.01, "offcuts stay within the physical sheet height");
  assert.ok(featureSheet.placed.every((placed) =>
    offcut.x + offcut.w <= placed.x || placed.x + placed.w <= offcut.x ||
    offcut.y + offcut.h <= placed.y || placed.y + placed.h <= offcut.y,
  ), "each reported offcut is a non-overlapping rectangular stock region");
}

// Six cut rectangles read from OptiNest1/NestingMap20.dxf. The reference
// layout used 4.1 mm edge gaps; CNC nesting reserves 25 mm on one origin-side edge.
const referenceBatch = [
  ...Array.from({ length: 4 }, (_, i) => part(`575x847-${i + 1}`, 575, 847)),
  ...Array.from({ length: 2 }, (_, i) => part(`585x616.5-${i + 1}`, 585, 616.5)),
];
const referenceLayout = nestParts(referenceBatch, settings)[0];
assert.ok(referenceLayout, "reference batch produces a material group");
assert.equal(referenceLayout.unplaced, 0, "all reference parts are placed within the configured sheet limit");
assert.equal(referenceLayout.sheets.reduce((count, sheet) => count + sheet.placed.length, 0), referenceBatch.length, "all reference parts appear on the output sheets");
const physicalReferenceSheets = referenceLayout.sheets.map((sheet) => ({
  ...sheet,
  placed: sheet.placed.map((placed) => ({ ...placed, x: placed.x + settings.sheetMargin, y: placed.y + settings.sheetMargin })),
}));
assert.ok(
  layoutIsValid(physicalReferenceSheets, settings.sheetW, settings.sheetH),
  "reference batch stays inside the physical sheet",
);
for (const sheet of physicalReferenceSheets) {
  for (let i = 0; i < sheet.placed.length; i++) {
    const placed = sheet.placed[i];
    assert.ok(placed.x >= NEST_OTHER_EDGE_CLEARANCE, "parts keep at least 4mm clearance from left edge");
    assert.ok(placed.y >= NEST_OTHER_EDGE_CLEARANCE, "parts keep at least 4mm clearance from bottom edge");
    assert.ok(settings.sheetW - placed.x - placed.w >= NEST_OTHER_EDGE_CLEARANCE, "parts preserve the opposite X edge clearance");
    assert.ok(settings.sheetH - placed.y - placed.h >= NEST_OTHER_EDGE_CLEARANCE, "parts preserve the opposite Y edge clearance");
    for (let j = i + 1; j < sheet.placed.length; j++) {
      const a = placed;
      const b = sheet.placed[j];
      const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), 0);
      const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h), 0);
      assert.ok(
        gapX + 0.01 >= settings.partClearance || gapY + 0.01 >= settings.partClearance,
        `${a.part.name} and ${b.part.name} retain ${settings.partClearance} mm cutter clearance`,
      );
    }
  }
}

const sheet12Parts = [
  part("Sheet 12 panel 1", 495, 592),
  ...Array.from({ length: 2 }, (_, i) => part(`Sheet 12 shelf ${i + 1}`, 666.5, 290)),
  ...Array.from({ length: 4 }, (_, i) => part(`Sheet 12 side ${i + 1}`, 650, 295)),
  part("Sheet 12 panel 2", 495, 342),
  ...Array.from({ length: 3 }, (_, i) => part(`Sheet 12 drawer back ${i + 1}`, 580, 183)),
  part("Sheet 12 narrow back 1", 183, 480),
  part("Sheet 12 narrow back 2", 580, 68),
];
const sheet12Layout = nestParts(sheet12Parts, settings)[0];
assert.equal(sheet12Layout.unplaced, 0, "all Sheet 12 reference parts fit");
assert.equal(sheet12Layout.sheets.length, 1, "Sheet 12 reference parts remain on one sheet");
assert.equal(sheet12Layout.sheets[0]?.offcuts.length, 1, "the optimizer reports one consolidated rectangular offcut for Sheet 12");
assert.ok(
  (sheet12Layout.sheets[0]?.offcuts[0].w ?? 0) * (sheet12Layout.sheets[0]?.offcuts[0].h ?? 0) >= 300 * 300,
  "the Sheet 12 remnant is a useful rectangle rather than scattered slivers",
);
assert.ok(
  sheet12Layout.sheets[0]?.placed.every((placed) =>
    sheet12Layout.sheets[0]?.offcuts.every((offcut) =>
      offcut.x + offcut.w <= placed.x || placed.x + placed.w <= offcut.x ||
      offcut.y + offcut.h <= placed.y || placed.y + placed.h <= offcut.y,
    ),
  ),
  "the Sheet 12 rectangular offcut does not overlap any placed part",
);

const liveSheet12Parts = [
  part("Sheet 12 shelf", 666.5, 290),
  ...Array.from({ length: 4 }, (_, i) => part(`Sheet 12 side ${i + 1}`, 650, 295)),
  ...Array.from({ length: 3 }, (_, i) => part(`Sheet 12 drawer back ${i + 1}`, 183, 780)),
  part("Sheet 12 short drawer back", 183, 580),
];
const liveSheet12Layout = nestParts(liveSheet12Parts, settings)[0];
assert.equal(liveSheet12Layout.unplaced, 0, "all currently displayed Sheet 12 parts fit");
assert.equal(liveSheet12Layout.sheets.length, 1, "currently displayed Sheet 12 parts remain on one sheet");
const liveSheet12Offcut = liveSheet12Layout.sheets[0]?.offcuts[0];
assert.ok(liveSheet12Offcut, "the current Sheet 12 layout reports a rectangular remnant");
assert.ok(liveSheet12Offcut.w * liveSheet12Offcut.h >= 1_190_000, "remnant-aware multistart search finds a large Sheet 12 offcut (with +10mm X/Y shift)");
assert.ok(
  liveSheet12Layout.sheets[0]?.placed.every((placed) =>
    liveSheet12Offcut.x + liveSheet12Offcut.w <= placed.x || placed.x + placed.w <= liveSheet12Offcut.x ||
    liveSheet12Offcut.y + liveSheet12Offcut.h <= placed.y || placed.y + placed.h <= liveSheet12Offcut.y,
  ),
  "the larger Sheet 12 offcut does not overlap any part",
);

const whiteBoardParts = [
  ["Side panel L", 1520, 300, 1, false],
  ["Side panel R", 1520, 300, 1, false],
  ["Top", 867, 300, 1, true],
  ["Bottom", 867, 300, 1, true],
  ["Shelf R1", 866.5, 295, 6, true],
  ["Side panel L", 1520, 520, 1, false],
  ["Side panel R", 1520, 520, 1, false],
  ["Top", 767, 520, 1, true],
  ["Bottom", 767, 520, 1, true],
  ["Shelf R1", 766.5, 515, 4, true],
  ["Side panel L", 930, 380, 2, false],
  ["Side panel R", 930, 380, 2, false],
  ["Top", 607, 380, 2, true],
  ["Bottom", 607, 380, 2, true],
  ["Shelf R1", 606.5, 375, 8, true],
  ["Side panel L", 2100, 520, 1, false],
  ["Side panel R", 2100, 520, 1, false],
  ["Top", 767, 520, 1, true],
  ["Bottom", 767, 520, 1, true],
  ["Kitchen drawer bottom R1 #1", 495, 692, 1, false],
  ["Kitchen drawer back R1 #1", 183, 680, 1, true],
  ["Kitchen drawer bottom R1 #2", 495, 692, 1, false],
  ["Kitchen drawer back R1 #2", 183, 680, 1, true],
  ["Kitchen drawer bottom R1 #3", 495, 692, 1, false],
  ["Kitchen drawer back R1 #3", 183, 680, 1, true],
  ["Kitchen drawer bottom R1 #4", 495, 692, 1, false],
  ["Kitchen drawer back R1 #4", 183, 680, 1, true],
  ["Kitchen drawer bottom R1 #5", 495, 692, 1, false],
  ["Kitchen drawer back R1 #5", 183, 680, 1, true],
  ["Row section", 767, 520, 1, true],
  ["Shelf R2", 766.5, 515, 2, true],
].map(([name, w, h, qty, noRotate]) => ({
  ...part(String(name), Number(w), Number(h), Boolean(noRotate)),
  qty: Number(qty),
  matId: settings.defaultPlyId,
}));
const whiteBoardLayout = nestParts(whiteBoardParts, settings)[0];
const whiteSettings: Settings = {
  ...settings,
  plyMaterials: [
    ...(settings.plyMaterials ?? []),
    { id: "ply-white", name: "White", color: "#f2f1ed", opacity: 1, solid: true },
  ],
};
const whiteCab = makeCabinet("base", 600, 720, 560, "White solid board");
whiteCab.matId = "ply-white";
const whiteCabinetParts = generateCabinetParts(whiteCab, whiteSettings)
  .filter((generatedPart) => generatedPart.material === "plywood");
assert.ok(whiteCabinetParts.length > 0 && whiteCabinetParts.every((generatedPart) => !generatedPart.grain),
  "white solid Polyboard parts do not inherit a false wood-grain lock");
assert.ok(whiteBoardLayout, "white solid Polyboard parts produce a layout");
assert.equal(whiteBoardLayout.partCount, 51, "white Polyboard regression fixture contains all 51 project parts");
assert.equal(whiteBoardLayout.unplaced, 0, "white Polyboard parts all fit");
assert.equal(whiteBoardLayout.sheets.length, 7, "multi-start packing fits the real 51-part Polyboard job on seven configured sheets");
const grainFreeRotateCheck = nestParts([{ ...part("Solid panel needing rotation", 600, 1400, false), matId: settings.defaultPlyId }], { ...settings, maxSheets: 1 })[0];
assert.equal(grainFreeRotateCheck.unplaced, 0, "grain-free solid Polyboard part rotates to fit on a 2440×1220 sheet");
assert.equal(grainFreeRotateCheck.sheets[0]?.placed[0]?.rotated, true, "white solid Polyboard uses grain-free rotations to fit and close sheet gaps");
for (const sheet of whiteBoardLayout.sheets) {
  const minEdgeAllowed = sheet.minSheetMarginFallback ? NEST_MIN_EDGE_MARGIN_MM - settings.sheetMargin : 0;
  const maxXAllowed = sheet.minSheetMarginFallback
    ? sheet.sheetW - settings.sheetMargin - NEST_MIN_EDGE_MARGIN_MM
    : sheet.sheetW - settings.sheetMargin - NEST_OTHER_EDGE_CLEARANCE;
  const maxYAllowed = sheet.minSheetMarginFallback
    ? sheet.sheetH - settings.sheetMargin - NEST_MIN_EDGE_MARGIN_MM
    : sheet.sheetH - settings.sheetMargin - NEST_OTHER_EDGE_CLEARANCE;
  for (let i = 0; i < sheet.placed.length; i++) {
    const placed = sheet.placed[i];
    assert.ok(placed.x >= minEdgeAllowed - 0.01, "solid-board rotation stays inside configured left edge margin");
    assert.ok(placed.x + placed.w <= maxXAllowed + 0.01, "solid-board rotation stays within the far sheet edge");
    assert.ok(placed.y >= minEdgeAllowed - 0.01 && placed.y + placed.h <= maxYAllowed + 0.01, "solid-board rotation stays within sheet height");
    for (let j = i + 1; j < sheet.placed.length; j++) {
      const other = sheet.placed[j];
      const gapX = Math.max(other.x - (placed.x + placed.w), placed.x - (other.x + other.w), 0);
      const gapY = Math.max(other.y - (placed.y + placed.h), placed.y - (other.y + other.h), 0);
      assert.ok(gapX + 0.01 >= settings.partClearance || gapY + 0.01 >= settings.partClearance,
        "seven-sheet white Polyboard layout preserves cutter clearance");
    }
  }
}

for (const origin of ["bottom-left", "bottom-right", "top-left", "top-right"] as const) {
  for (const nestDirection of ["X", "Y"] as const) {
    const originSettings = {
      ...settings,
      nestDirection,
      cncSimulation: { ...settings.cncSimulation, origin },
    };
    const sheet = nestParts([part(`${origin}-${nestDirection}`, 100, 100)], originSettings)[0].sheets[0];
    const placed = sheet.placed[0];
    const expectedMargins = nestSheetEdgeMargins(settings.sheetMargin, settings.partClearance, origin, nestDirection);
    const left = placed.x + settings.sheetMargin;
    const bottom = placed.y + settings.sheetMargin;
    assert.ok(left >= expectedMargins.left, `${origin} ${nestDirection}: X keeps minimum safe edge clearance`);
    assert.ok(bottom >= expectedMargins.bottom, `${origin} ${nestDirection}: Y keeps minimum safe edge clearance`);
    const minEdgeExpected = Math.max(
      NEST_OTHER_EDGE_CLEARANCE,
      settings.sheetMargin,
      sheet.recommendedCutBitMm === 6 ? 6.01 : 4.01,
    );
    assert.ok(Math.abs(left - 10) < 0.05,
      `${origin} ${nestDirection}: spacious sheet (>65mm L+R margin) sets Left (X) to 10mm (${left})`);
    assert.ok(Math.abs(bottom - 10) < 0.05,
      `${origin} ${nestDirection}: spacious sheet (>65mm B+T margin) sets Bottom (Y) to 10mm (${bottom})`);
  }
}

const lockedParts = [{ ...part("locked-orientation", 700, 1300, true), grain: true }];
const locked = nestParts(lockedParts, { ...settings, maxSheets: 1 })[0];
assert.equal(locked.unplaced, 1, "a noRotate part is not turned to fit the sheet");
const grainPlySettings: Settings = {
  ...settings,
  plyMaterials: [...settings.plyMaterials, { id: "nest-grain-ply", name: "Grain plywood", color: "#b78a58", opacity: 1 }],
};
const lockedGrainSpan = nestParts([{
  ...part("grain-span", 700, 1300, true),
  matId: "nest-grain-ply",
}], { ...grainPlySettings, maxSheets: 1 })[0];
assert.equal(lockedGrainSpan.unplaced, 1, "grain-bearing span parts remain orientation-locked");
const lockedY = nestParts(lockedParts, { ...settings, maxSheets: 1, nestDirection: "Y" })[0];
assert.deepEqual(
  [lockedY.unplacedParts[0]?.w, lockedY.unplacedParts[0]?.h],
  [700, 1300],
  "unplaced part dimensions are restored to the original orientation for Y-direction nesting",
);

const rotatable = nestParts([part("rotatable", 700, 1300)], { ...settings, maxSheets: 1 })[0];
assert.equal(rotatable.unplaced, 0, "an unlocked part can rotate to fit the sheet");
assert.equal(rotatable.sheets[0].placed[0].rotated, true, "rotatable placement records its rotation");

const nearSheetLength = { ...part("near-sheet-length", 100, 2430), qty: 2 };
const nearSheetLengthGroup = nestParts([nearSheetLength], { ...settings, maxSheets: 1 })[0];
assert.equal(nearSheetLengthGroup.unplaced, 0, "long panels fit on one sheet with 4.1mm edge clearance");
assert.equal(nearSheetLengthGroup.sheets.length, 1, "adaptive 10mm margin never adds an extra sheet for near-full panels");
assert.equal(nearSheetLengthGroup.sheets[0]?.placed.length, 2, "both long panels fit on one sheet with configured part clearance");
const nearPhysicalMinY = Math.min(...nearSheetLengthGroup.sheets[0].placed.map((p) => p.y + settings.sheetMargin));
const nearPhysicalMaxX = Math.max(...nearSheetLengthGroup.sheets[0].placed.map((p) => p.x + settings.sheetMargin + p.w));
const nearSheet = nearSheetLengthGroup.sheets[0];
const nearMinEdgeExpected = nearSheet.minSheetMarginFallback && nearSheet.effectiveMarginMm != null
  ? nearSheet.effectiveMarginMm
  : Math.max(
      NEST_OTHER_EDGE_CLEARANCE,
      settings.sheetMargin,
      nearSheet.recommendedCutBitMm === 6 ? 6.01 : 4.01,
    );
assert.ok(Math.abs(nearPhysicalMinY - 10) < 0.05,
  `unconstrained Y axis sets bottom margin to 10mm (${nearPhysicalMinY}) even when X length is tight`);
assert.ok(nearSheetLengthGroup.sheets[0].sheetW - nearPhysicalMaxX >= settings.sheetMargin - 0.01,
  "tight 2430mm axis still preserves >= 4.1mm right edge clearance");
assert.ok(
  layoutIsValid(
    nearSheetLengthGroup.sheets.map((sheet) => ({
      ...sheet,
      placed: sheet.placed.map((placed) => ({
        ...placed,
        x: placed.x + settings.sheetMargin,
        y: placed.y + settings.sheetMargin,
      })),
    })),
    settings.sheetW,
    settings.sheetH,
  ),
  "long panels stay inside physical sheet edges after nesting",
);

assert.equal(grainAxisOnSheet({ grain: true }, false), "X", "unrotated grain follows the part length along sheet X");
assert.equal(grainAxisOnSheet({ grain: true }, true), "Y", "rotated grain follows the part length along sheet Y");
assert.equal(grainAxisOnSheet({ grain: false }, false), "none", "parts without locked grain have no grain axis");
assert.ok(nestingCsv([], settings).includes('"Grain axis on sheet"'), "nesting CSV includes a grain-axis column");

void runNesting(lockedParts, { ...settings, maxSheets: 1 }, () => {}, () => false)
  .then((groups) => {
    assert.equal(groups[0]?.unplaced, 1, "the live async optimizer respects noRotate parts too");
    return runNesting(lockedParts, { ...settings, maxSheets: 1, nestDirection: "Y" }, () => {}, () => false);
  })
  .then((groups) => {
    assert.deepEqual(
      [groups[0]?.unplacedParts[0]?.w, groups[0]?.unplacedParts[0]?.h],
      [700, 1300],
      "live Y-direction nesting restores unplaced part dimensions",
    );
    return runNesting([nearSheetLength], { ...settings, maxSheets: 1 }, () => {}, () => false);
  })
  .then((groups) => {
    assert.equal(groups[0]?.unplaced, 0, "live nesting places 2430mm panels on 1 sheet without spilling");
    assert.equal(groups[0]?.sheets.length, 1, "live nesting keeps 2430mm panels on a single sheet");
    const asyncNearSheet = groups[0].sheets[0];
    const asyncNearBitSafe = asyncNearSheet.recommendedCutBitMm ? Number((asyncNearSheet.recommendedCutBitMm + 0.01).toFixed(2)) : 0;
    const asyncNearMinEdge = asyncNearSheet.minSheetMarginFallback && asyncNearSheet.effectiveMarginMm != null
      ? asyncNearSheet.effectiveMarginMm
      : Math.max(NEST_OTHER_EDGE_CLEARANCE, asyncNearSheet.effectiveMarginMm ?? settings.sheetMargin, asyncNearBitSafe);
    const asyncNearMinY = Math.min(...asyncNearSheet.placed.map((p) => p.y + settings.sheetMargin));
    assert.ok(Math.abs(asyncNearMinY - 10) < 0.05,
      `live nesting sets Y bottom margin to 10mm (${asyncNearMinY}) on the unconstrained axis`);
    return runNesting([part("async-origin-margin", 100, 100)], settings, () => {}, () => false);
  })
  .then((groups) => {
    const asyncSheet = groups[0]?.sheets[0];
    const asyncPlaced = asyncSheet?.placed[0];
    assert.ok(asyncPlaced && asyncSheet, "the live async optimizer returns a placement");
    assert.ok(Math.abs(asyncPlaced.x + settings.sheetMargin - 10) < 0.05,
      `async nesting sets Left to 10mm (${asyncPlaced.x + settings.sheetMargin}) when L+R margin > 65mm`);
    assert.ok(Math.abs(asyncPlaced.y + settings.sheetMargin - 10) < 0.05,
      `async nesting sets Bottom to 10mm (${asyncPlaced.y + settings.sheetMargin}) when B+T margin > 65mm`);
    const progress: NestRunProgress[] = [];
    return runNesting([part("async-progress", 100, 100)], { ...settings, timeBudget: 5 }, (value) => progress.push(value), () => false)
      .then((progressGroups) => {
        assert.ok(progressGroups[0]?.sheets.length, "live nesting completes and returns sheet layouts");
        assert.ok(progress.some((value) => typeof value.strategyTotal === "number" && typeof value.strategyDone === "number"), "live optimizer reports heuristic progress instead of remaining at Starting");
        assert.equal(progress.at(-1)?.phase, "Done", "live nesting reports completion");
        return runNesting(liveSheet12Parts, { ...settings, timeBudget: 8 }, () => {}, () => false).then((groups) => {
          assert.equal(groups[0]?.sheets.length, 1, "live Sheet 12 nesting preserves the one-sheet layout");
          assert.equal(groups[0]?.sheets[0]?.offcuts.length, 1, "live nesting reports one consolidated Sheet 12 offcut");
          assert.ok(
            (groups[0]?.sheets[0]?.offcuts[0].w ?? 0) * (groups[0]?.sheets[0]?.offcuts[0].h ?? 0) >= 1_180_000,
            "live Sheet 12 auto-6mm nesting preserves the larger rectangular remnant (accounting for 6.01mm kerf/margin)",
          );
          const bit = groups[0]?.sheets[0]?.recommendedCutBitMm;
          if (bit === 4) {
            assert.ok(
              (groups[0]?.sheets[0]?.offcuts[0].w ?? 0) * (groups[0]?.sheets[0]?.offcuts[0].h ?? 0) >= 1_200_000,
              "live Sheet 12 4mm nesting yields >=1.2M mm² remnant",
            );
          }
          const backgroundStarted = Date.now();
          return withBackgroundTimerThrottle(() =>
            runNesting(whiteBoardParts, { ...settings, maxSheets: 50, timeBudget: 20 }, () => {}, () => false),
          ).then((groups) => {
            assert.equal(groups[0]?.sheets.length, 7, "the seven-sheet Polyboard layout is found in a background-throttled tab");
            assert.equal(groups[0]?.unplaced, 0, "background-throttled nesting places every Polyboard part");
            assert.ok(Date.now() - backgroundStarted < 5000, "background timer clamping does not waste the nesting time budget on per-strategy yields");
          });
        });
      })
      .then(() => {
        // Per-material sheet dimensions & per-plywood override
        const perMatSettings: Settings = {
          ...settings,
          sheetW: DEFAULT_SETTINGS.sheetW,
          sheetH: DEFAULT_SETTINGS.sheetH,
          materialSheets: {
            plywood: { w: 1220, h: 2440 },
            back: { w: 1220, h: 2440 },
            mdf: { w: 1830, h: 1220 },
          },
          plyMaterials: [
            ...settings.plyMaterials,
            { id: "custom-ply-size", name: "Large Birch", color: "#d4b483", opacity: 1, sheetW: 3050, sheetH: 1525 },
          ],
        };
        const mdfPart: Part = { ...part("MDF door", 600, 700), material: "mdf", thickness: 18, matId: null };
        const largePlyPart: Part = { ...part("Large Birch side", 2600, 600), matId: "custom-ply-size" };
        const perMatGroups = nestParts([mdfPart, largePlyPart], perMatSettings);
        const mdfGroup = perMatGroups.find((g) => g.material === "mdf");
        const largePlyGroup = perMatGroups.find((g) => g.matId === "custom-ply-size");
        assert.ok(mdfGroup && mdfGroup.sheets[0]?.sheetW === 1830 && mdfGroup.sheets[0]?.sheetH === 1220,
          "MDF group nests using per-material MDF sheet dimensions");
        assert.ok(largePlyGroup && largePlyGroup.unplaced === 0 && largePlyGroup.sheets[0]?.sheetW === 3050 && largePlyGroup.sheets[0]?.sheetH === 1525,
          "custom plywood material uses its per-material sheetW/sheetH override so 2600mm panel fits");

        // Portrait 1220×2440 & 1220×3050 (X = 1220, Y = 2440/3050) + legacy migration
        assert.deepEqual(
          [DEFAULT_SETTINGS.sheetW, DEFAULT_SETTINGS.sheetH],
          [1220, 2440],
          "default stock sheet places 1220 on X and 2440 on Y",
        );
        const migratedPortrait = migrateSettings({
          sheetW: 2440,
          sheetH: 1220,
          mdfSheet: "3050x1220",
          materialSheets: {
            plywood: { w: 2440, h: 1220 },
            back: { w: 2440, h: 1220 },
            mdf: { w: 3050, h: 1220 },
          },
        });
        assert.equal(migratedPortrait.mdfSheet, "1220x3050", "legacy 3050x1220 MDF mode migrates to 1220x3050");
        assert.deepEqual(migratedPortrait.materialSheets?.plywood, { w: 1220, h: 2440 }, "legacy 2440×1220 plywood migrates to 1220×2440");
        assert.deepEqual(migratedPortrait.materialSheets?.mdf, { w: 1220, h: 3050 }, "legacy 3050×1220 MDF migrates to 1220×3050");

        const tallGrainDoor: Part = {
          ...part("Tall Oak Door", 2500, 597, true),
          material: "mdf",
          thickness: 19,
          grain: true,
        };
        const portraitMdfGroup = nestParts([tallGrainDoor], { ...DEFAULT_SETTINGS, mdfSheet: "auto" })[0];
        assert.equal(portraitMdfGroup?.unplaced, 0, "grain-locked 2500mm tall door nests cleanly on 1220×3050 portrait sheet");
        assert.equal(portraitMdfGroup?.sheets[0]?.sheetW, 1220, "portrait tall MDF sheet width on X is 1220mm");
        assert.equal(portraitMdfGroup?.sheets[0]?.sheetH, 3050, "portrait tall MDF sheet height on Y is 3050mm");
        const tallDoorPlaced = portraitMdfGroup?.sheets[0]?.placed[0];
        assert.ok(tallDoorPlaced && tallDoorPlaced.rotated && tallDoorPlaced.w === 597 && tallDoorPlaced.h === 2500,
          "grain-locked tall door runs along the 3050mm Y axis");
        assert.equal(grainAxisOnSheet(tallDoorPlaced.part, tallDoorPlaced.rotated), "Y",
          "grainAxisOnSheet reports Y when grain runs along 1220×3050 board height");

        // Saved offcut library pre-packing
        const offcutSettings: Settings = {
          ...settings,
          useSavedOffcuts: true,
          offcutLibrary: [
            { id: "rem-1", material: "plywood", matId: settings.defaultPlyId, thickness: 16.5, w: 700, h: 500, qty: 1, note: "Shop rack A" },
          ],
        };
        const smallOffcutParts = [
          part("Door A", 500, 350),
          part("Large Panel B", 900, 600),
        ];
        const offcutGroup = nestParts(smallOffcutParts, offcutSettings)[0];
        assert.equal(offcutGroup.unplaced, 0, "parts pack across saved offcut and full stock sheet without unplaced parts");
        assert.equal(offcutGroup.sheets[0]?.isOffcut, true, "first sheet uses the matching saved offcut");
        assert.equal(offcutGroup.sheets[0]?.offcutId, "rem-1", "saved offcut sheet preserves source offcutId");
        assert.deepEqual([offcutGroup.sheets[0]?.sheetW, offcutGroup.sheets[0]?.sheetH], [700, 500],
          "saved offcut sheet reports exact offcut dimensions");
        assert.equal(offcutGroup.sheets[1]?.isOffcut ?? false, false, "overflow part moves onto a standard full stock sheet");

        // Adaptive per-sheet 10mm Bottom & Left margin tests (strict zero extra sheets)
        const stdSettings: Settings = { ...DEFAULT_SETTINGS, maxSheets: 10, spareKickFillEnabled: false };
        // 1. Tight sheet (1210 x 2430 on 1220 x 2440) MUST stay on 1 sheet with >= 4.1mm clearances
        const fullTightGroup = nestParts([part("Full Tight", 1210, 2430)], stdSettings)[0];
        assert.equal(fullTightGroup.unplaced, 0, "full tight 1210x2430 panel fits");
        assert.equal(fullTightGroup.sheets.length, 1, "tight panel never triggers a second sheet for 10mm margins");
        const tightPlaced = fullTightGroup.sheets[0].placed[0];
        assert.ok(tightPlaced.x + stdSettings.sheetMargin >= stdSettings.sheetMargin - 0.01 &&
          tightPlaced.y + stdSettings.sheetMargin >= stdSettings.sheetMargin - 0.01,
          "tight sheet preserves minimum safe bottom/left clearance");
        assert.ok(1220 - (tightPlaced.x + stdSettings.sheetMargin + tightPlaced.w) >= stdSettings.sheetMargin - 0.01 &&
          2440 - (tightPlaced.y + stdSettings.sheetMargin + tightPlaced.h) >= stdSettings.sheetMargin - 0.01,
          "tight sheet preserves >= 4.1mm top and right clearance");

        // 2. Mixed multi-sheet batch: tight Sheet 1 stays valid at >=4.1mm, spacious Sheet 2 gets full 10mm Bottom & Left
        const mixedGroup = nestParts([
          part("Tight First", 1210, 2430),
          part("Spacious Second", 500, 600),
        ], stdSettings)[0];
        assert.equal(mixedGroup.sheets.length, 2, "tight+spacious batch uses exactly 2 sheets");
        const sheetWithSmallPart = mixedGroup.sheets.find((s) => s.placed.some((p) => p.part.name === "Spacious Second"));
        assert.ok(sheetWithSmallPart, "spacious sheet exists in the 2-sheet batch");
        assert.ok(Math.abs((sheetWithSmallPart.placed[0].x + stdSettings.sheetMargin) - 10) < 0.05,
          "spacious sheet sets Left margin to 10mm independently of tight sheet");
        assert.ok(Math.abs((sheetWithSmallPart.placed[0].y + stdSettings.sheetMargin) - 10) < 0.05,
          "spacious sheet sets Bottom margin to 10mm independently of tight sheet");

        // 3. Single-axis tight sheet (1210 x 500 on 1220 x 2440): Bottom = 10mm (>65mm), X centered (5/5 <=65mm)
        const singleAxisGroup = nestParts([part("Wide Short", 1210, 500)], stdSettings)[0];
        assert.equal(singleAxisGroup.sheets.length, 1, "single-axis tight panel stays on 1 sheet");
        const saSheet = singleAxisGroup.sheets[0];
        const saPlaced = saSheet.placed[0];
        assert.ok(Math.abs((saPlaced.y + stdSettings.sheetMargin) - 10) < 0.05,
          "unconstrained Bottom edge is set to 10mm");
        assert.ok(1220 - (saPlaced.x + stdSettings.sheetMargin + saPlaced.w) >= stdSettings.sheetMargin - 0.01,
          "constrained Right edge preserves >= 4.1mm clearance");

        // 4. Single-sheet repack unlocks 10mm Bottom & Left on a tight arrangement that fits inside [10..W-4.1]x[10..H-4.1]
        const repackGroup = nestParts([
          part("Block A", 1204, 1200),
          part("Block B", 1204, 1200),
        ], stdSettings)[0];
        assert.equal(repackGroup.sheets.length, 1, "two 1204x1200 blocks pack onto 1 sheet");
        const repackMinX = Math.min(...repackGroup.sheets[0].placed.map((p) => p.x + stdSettings.sheetMargin));
        const repackMinY = Math.min(...repackGroup.sheets[0].placed.map((p) => p.y + stdSettings.sheetMargin));
        const repackMaxX = Math.max(...repackGroup.sheets[0].placed.map((p) => p.x + stdSettings.sheetMargin + p.w));
        const repackMaxY = Math.max(...repackGroup.sheets[0].placed.map((p) => p.y + stdSettings.sheetMargin + p.h));
        assert.ok(repackMinX >= 4.1 - 0.01 && repackMinY >= 4.1 - 0.01,
          "centered full sheet strictly keeps >= 4.1mm Bottom & Left clearance");
        assert.ok(1220 - repackMaxX >= 4.1 - 0.01 && 2440 - repackMaxY >= 4.1 - 0.01,
          "centered full sheet strictly keeps >= 4.1mm Top & Right clearance");
        assert.ok(Math.abs(repackMinX - (1220 - repackMaxX)) <= 0.1,
          "centered full sheet equalizes Left & Right margins");
        assert.ok(Math.abs(repackMinY - (2440 - repackMaxY)) <= 0.1,
          "centered full sheet equalizes Bottom & Top margins");

        // ---- Smart Toe-Kick Sheet Cap regression tests ----
        assert.equal(isToeKickPart({ cabId: "c1", name: "Toe kick front" }), true, "detects cabinet toe kick front");
        assert.equal(isToeKickPart({ cabId: "c1", name: "Toe kick side" }), true, "detects cabinet toe kick side");
        assert.equal(isToeKickPart({ cabId: "room:plinth:run-1", name: "Continuous Plinth Fascia (run-1)" }), true, "detects continuous room plinth");
        assert.equal(isToeKickPart({ cabId: "room:plinth:x", name: "Custom strip" }), true, "detects room:plinth:* cabId regardless of name");
        assert.equal(isToeKickPart({ cabId: "c1", name: "Left side" }), false, "does not misclassify main cabinet panel");
        assert.equal(DEFAULT_SETTINGS.kickFitExistingSheets, true, "Fit Toe Kicks defaults to ON");

        // Main panel leaves a 1210 × 210mm pocket on a 1220 × 2440 sheet (usable ≈ 1211.8 × 2431.8)
        // Toe kicks: two 590×100 + one 800×100 + one 1150×180 continuous plinth -> overflow when forced
        const capSettings: Settings = { ...DEFAULT_SETTINGS, sheetW: 1220, sheetH: 2440, sheetMargin: 4.1, partClearance: 6.01, maxSheets: 10, kickInNesting: true, spareKickFillEnabled: false };
        const capMain = part("Main Body Panel", 1210, 2210);
        const capKickA: Part = { ...part("Toe kick front", 800, 100), cabId: "cab-1", cabName: "B1" };
        const capKickB: Part = { ...part("Toe kick side", 590, 100), cabId: "cab-1", cabName: "B1" };
        const capKickC: Part = { ...part("Toe kick side", 590, 100), cabId: "cab-2", cabName: "B2" };
        const capPlinth: Part = { ...part("Continuous Plinth Fascia (run-1)", 1150, 180), cabId: "room:plinth:run-1", cabName: "Room Elements" };
        const capPool = [capMain, capKickA, capKickB, capKickC, capPlinth];

        // With Fit Toe Kicks OFF, all pieces must nest (2 sheets)
        const uncappedGroup = nestParts(capPool, { ...capSettings, kickFitExistingSheets: false })[0];
        assert.equal(uncappedGroup.sheets.length, 2, "turning Fit Toe Kicks OFF allows opening an extra sheet for toe kicks");
        assert.equal(uncappedGroup.deferredParts?.length ?? 0, 0, "no parts are deferred when Fit Toe Kicks is OFF");
        assert.equal(uncappedGroup.unplaced, 0, "all parts nest when Fit Toe Kicks is OFF");

        // With Fit Toe Kicks ON (and omitted/default undefined), cap to 1 sheet, maximize packed toe-kick area, defer leftovers
        const cappedGroup = nestParts(capPool, { ...capSettings, kickFitExistingSheets: true })[0];
        assert.equal(cappedGroup.sheets.length, 1, "Fit Toe Kicks ON caps layout to the 1 main-part sheet");
        assert.equal(cappedGroup.unplaced, 0, "deferred toe kicks are never reported as unplaced errors");
        assert.equal(cappedGroup.unplacedParts.length, 0, "unplacedParts remains empty when toe kicks are cleanly deferred");
        assert.ok((cappedGroup.deferredParts?.length ?? 0) > 0, "leftover toe kicks are listed in deferredParts");
        assert.equal(cappedGroup.kickCapSheetsSaved, 1, "records exactly 1 sheet saved");
        assert.ok(cappedGroup.sheets[0].placed.some((p) => p.part.name === "Main Body Panel"), "main panel is guaranteed placed");
        assert.ok(
          cappedGroup.sheets[0].placed.some((p) => p.part.name === "Continuous Plinth Fascia (run-1)"),
          "best-area selection chooses the 1150x180 continuous plinth (207,000 mm²) over smaller strips",
        );
        // Check default undefined behaves identically to true
        const defaultCapGroup = nestParts(capPool, { ...capSettings, kickFitExistingSheets: undefined })[0];
        assert.equal(defaultCapGroup.sheets.length, 1, "undefined kickFitExistingSheets defaults to ON");
        assert.ok((defaultCapGroup.deferredParts?.length ?? 0) > 0, "default undefined also tracks deferred toe kicks");

        // Verify toe-kick-only group opens 0 sheets and lists every toe kick in Skipped Toe Kicks (deferredParts)
        const kickOnlyGroup = nestParts([capKickA, capKickB, capPlinth], { ...capSettings, sheetW: 1200, sheetH: 250, kickFitExistingSheets: true })[0];
        assert.equal(kickOnlyGroup.sheets.length, 0, "toe-kick-only group must never open a sheet");
        assert.equal(kickOnlyGroup.unplaced, 0, "skipped toe-kick-only group reports zero blocking unplaced errors");
        assert.equal(kickOnlyGroup.deferredParts?.length ?? 0, 3, "all toe kicks in a kick-only group appear in skipped/deferred list");
        assert.equal(kickOnlyGroup.kickCapSheetsSaved, 1, "records sheet saved for skipped kick-only group");

        // Verify margin protection: a toe kick that only fits by relaxing margin down to 2.5mm must be skipped.
        const marginGuardSettings: Settings = {
          ...DEFAULT_SETTINGS,
          sheetW: 1220,
          sheetH: 2440,
          sheetMargin: 10,
          partClearance: 6.01,
          bitDiameter: 6,
          maxSheets: 10,
          kickInNesting: true,
          kickFitExistingSheets: true,
          spareKickFillEnabled: false,
        };
        const mgMain = part("Cabinet Side Panel", 1190, 2300);
        // Fits vertically inside 2440 - 2*2.5 - 6.01 - 2300 = 128.99mm, but NOT inside 2440 - 2*10 - 6.01 - 2300 = 113.99mm
        const mgKick: Part = { ...part("Toe kick front", 600, 120), cabId: "cab-mg", cabName: "MG1" };
        const mgGroup = nestParts([mgMain, mgKick], marginGuardSettings)[0];
        assert.equal(mgGroup.sheets.length, 1, "margin-guard test stays on 1 main-part sheet");
        assert.equal(mgGroup.unplaced, 0, "margin-guard skipped kick is never a blocking unplaced error");
        assert.equal(mgGroup.deferredParts?.length ?? 0, 1, "toe kick that only fits at 2.5mm margin must be skipped");
        assert.equal(mgGroup.sheets[0].minSheetMarginFallback, undefined, "must never drop to 2.5mm fallback margin for toe kick");

        // Verify async runNesting path matches sync sheet-cap & kick-only skip behavior
        return runNesting(capPool, { ...capSettings, kickFitExistingSheets: true, timeBudget: 4 }, () => {}, () => false).then(async (asyncGroups) => {
          const ag = asyncGroups[0];
          assert.equal(ag.sheets.length, 1, "async runNesting also caps toe kicks to 1 main-part sheet");
          assert.equal(ag.unplaced, 0, "async capped group reports zero unplaced errors");
          assert.ok((ag.deferredParts?.length ?? 0) > 0, "async capped group lists deferred toe kicks");
          assert.equal(ag.kickCapSheetsSaved, 1, "async capped group records 1 sheet saved");
          assert.ok(
            ag.sheets[0].placed.some((p) => p.part.name === "Continuous Plinth Fascia (run-1)"),
            "async best-area selection packs the largest-area continuous plinth",
          );
          const asyncKickOnly = (await runNesting([capKickA, capKickB, capPlinth], { ...capSettings, sheetW: 1200, sheetH: 250, kickFitExistingSheets: true, timeBudget: 2 }, () => {}, () => false))[0];
          assert.equal(asyncKickOnly.sheets.length, 0, "async toe-kick-only group must open 0 sheets");
          assert.equal(asyncKickOnly.deferredParts?.length ?? 0, 3, "async toe-kick-only group skips all 3 kicks");
          // ── Sheet 29 regression: narrow strips blocking both left and right edges must NOT keep the largest panel out of bottom-left ──
          {
            const s29Settings: Settings = {
              ...settings,
              sheetW: 1220,
              sheetH: 2440,
              sheetMargin: 4.1,
              partClearance: 6.01,
              bitDiameter: 6,
              minOffcut: 300,
              nestFrom: "bottom left",
              maxSheets: 1,
              spareKickFillEnabled: false,
            };
            const s29Parts: Part[] = [
              part("Hidden drawer box aux strip 3 R1", 60, 700),
              part("Hidden drawer box aux strip 4 R1", 60, 700),
              part("Side panel R 767x575 #1", 767, 575),
              part("Side panel L 767x575 #2", 767, 575),
              part("Side panel R 767x575 #3", 767, 575),
              part("Side panel R 1200x330", 1200, 330),
              part("Top 757x330", 757, 330),
              part("Top 660x795", 390, 620),
              part("Side panel L 217x400", 400, 217),
              part("Side panel R 767x450", 767, 450),
            ].map((p) => ({ ...p, matId: s29Settings.defaultPlyId }));
            const s29Group = nestParts(s29Parts, s29Settings)[0];
            assert.equal(s29Group.unplaced, 0, "Sheet 29 layout fits all 10 parts on 1 sheet");
            assert.equal(s29Group.sheets.length, 1, "Sheet 29 stays on a single sheet");
            const s29Sheet = s29Group.sheets[0];
            const minXAll = Math.min(...s29Sheet.placed.map((p) => p.x));
            const minYAll = Math.min(...s29Sheet.placed.map((p) => p.y));
            const anchorLarge = s29Sheet.placed.find((p) => p.w * p.h === 767 * 575 && p.x <= minXAll + 0.05 && p.y <= minYAll + 0.05);
            assert.ok(anchorLarge, `largest 767×575 panel anchors directly at bottom-left (${minXAll}, ${minYAll}) instead of thin aux strips`);
            for (let i = 0; i < s29Sheet.placed.length; i++) {
              for (let j = i + 1; j < s29Sheet.placed.length; j++) {
                const a = s29Sheet.placed[i];
                const b = s29Sheet.placed[j];
                const gap = Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w), a.y - (b.y + b.h), b.y - (a.y + a.h));
                assert.ok(gap + 0.01 >= 6.01, `Sheet 29 sub-box swap preserves 6.01mm clearance (${gap.toFixed(2)}mm)`);
              }
            }
            // Verify direct applyLargestPartBottomLeftInPlace across all 4 nestFrom corner origins
            const mk = (name: string, x: number, y: number, w: number, h: number, rot = false) => ({
              part: { ...part(name, rot ? h : w, rot ? w : h), matId: s29Settings.defaultPlyId },
              x, y, w, h, rotated: rot,
            });
            for (const nf of ["bottom left", "bottom right", "top left", "top right"] as const) {
              const manualSheet = {
                index: 29,
                sheetW: 1220,
                sheetH: 2440,
                usedArea: 0,
                effectiveGapMm: 6.01,
                offcuts: [],
                placed: [
                  mk("strip3", 10, 10, 60, 700),
                  mk("strip4", 10, 716.01, 60, 700),
                  mk("side1", 76.01, 10, 767, 575),
                  mk("side2", 76.01, 591.01, 767, 575),
                  mk("side3", 76.01, 1172.02, 767, 575),
                  mk("sideR1200", 849.02, 10, 330, 1200, true),
                  mk("top757", 849.02, 1216.01, 330, 757, true),
                  mk("top660", 10, 1753.03, 390, 620),
                  mk("side217", 406.01, 1753.03, 400, 217, true),
                  mk("side767x450", 406.01, 1979.04, 767, 450),
                ],
              };
              const res = applyLargestPartBottomLeftInPlace(manualSheet, s29Settings.sheetMargin, nf, { ...s29Settings, nestFrom: nf });
              assert.equal(res.flipped, true, `Sheet 29 swaps strips away from ${nf} corner`);
              const s1 = manualSheet.placed.find((p) => p.part.name === "side1")!;
              if (nf.includes("right")) {
                assert.ok(Math.abs(s1.x + s1.w - (1220 - 2 * s29Settings.sheetMargin - 10)) < 0.1, `${nf}: largest panel touches right edge`);
              } else {
                assert.ok(Math.abs(s1.x - 10) < 0.1, `${nf}: largest panel touches left edge`);
              }
              if (nf.includes("bottom")) {
                assert.ok(Math.abs(s1.y - 10) < 0.1, `${nf}: largest panel touches bottom edge`);
              } else {
                assert.ok(Math.abs(s1.y + s1.h - (2440 - 2 * s29Settings.sheetMargin - 10)) < 0.1, `${nf}: largest panel touches top edge`);
              }
            }
          }
          console.log("PASS nesting: smart toe-kick sheet cap (sync & async, continuous plinths, best-area subset, deferred list, override OFF, kick-only safety), adaptive 10mm bottom-left margin without extra sheets, seven-sheet solid-board packing, Sheet 29 large-panel bottom-left anchoring, long-panel edge clearance, background-throttled search, per-material sheet sizes, saved offcut pre-pack, origin clearances, cutter clearance, rotation locks, grain-axis mapping, and live strategy progress");
        });
      });
  })
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
