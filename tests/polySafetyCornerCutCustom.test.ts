import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet } from "../src/lib/defaults";
import { allPartsMerged, generateCabinetParts, generatePanelParts, partToggleId } from "../src/lib/model";
import { nestParts, layoutIsValid } from "../src/lib/nesting";
import { isNonRectPolygonPart, offsetPolygonOutward, polygonsClear, placedPolyPoints, polygonArea, validatePolygonOutline, verifySheetsPolygonClear } from "../src/lib/polygonNest";
import { buildDxfForSheet } from "../src/lib/dxf";
import type { Cabinet, PanelItem, Settings } from "../src/types";

const S: Settings = {
  ...DEFAULT_SETTINGS,
  sheetW: 2440,
  sheetH: 1220,
  sheetMargin: 4.01,
  partClearance: 6.01,
  bitDiameter: 6,
  bodyThk: 16.5,
  grainLock: false,
};

// 1. Polygon self-intersection validator + strict zero-crossover nesting
const bowTie: [number, number][] = [
  [0, 0],
  [200, 200],
  [200, 0],
  [0, 200],
];
assert.equal(validatePolygonOutline(bowTie).valid, false, "self-intersecting bow-tie must be rejected");

const validL: [number, number][] = [
  [0, 0],
  [600, 0],
  [600, 250],
  [250, 250],
  [250, 600],
  [0, 600],
];
assert.equal(validatePolygonOutline(validL).valid, true, "valid L-shape must pass validation");
console.log("PASS 1a: validatePolygonOutline catches self-intersecting edges and accepts valid polygons");

// Mix of triangles, L-shapes, chamfered panels, and rectangles nested together
const customMixPanels: PanelItem[] = [
  {
    id: "tri1",
    name: "Tri Filler",
    w: 700,
    h: 700,
    thk: 16.5,
    material: "plywood",
    pack: 3,
    grain: false,
    shape: "poly",
    outline: [
      [0, 0],
      [700, 0],
      [0, 700],
    ],
  },
  {
    id: "l1",
    name: "L Shelf",
    w: 600,
    h: 600,
    thk: 16.5,
    material: "plywood",
    pack: 2,
    grain: false,
    shape: "poly",
    outline: validL,
  },
  {
    id: "rect1",
    name: "Side Strip",
    w: 320,
    h: 280,
    thk: 16.5,
    material: "plywood",
    pack: 3,
    grain: false,
  },
];

const mixParts = generatePanelParts(customMixPanels, S);
const mixGroups = nestParts(mixParts, S);
assert.equal(mixGroups.length, 1, "all plywood panels merge into 1 sheet group");
const mixSheets = mixGroups[0].sheets;
assert.equal(mixGroups[0].unplaced, 0, "all mixed polygon & rect parts must be placed");

// Verify EVERY pair across EVERY sheet strictly clears partClearance with no crossing
for (const sheet of mixSheets) {
  for (let i = 0; i < sheet.placed.length; i++) {
    const a = sheet.placed[i];
    const polyA = placedPolyPoints(a);
    for (let j = i + 1; j < sheet.placed.length; j++) {
      const b = sheet.placed[j];
      const polyB = placedPolyPoints(b);
      assert.equal(
        polygonsClear(polyA, polyB, S.partClearance, undefined, undefined, 0.05),
        true,
        `Parts ${a.part.name} and ${b.part.name} must never cross or violate clearance ${S.partClearance}mm`,
      );
    }
  }
}
assert.equal(
  verifySheetsPolygonClear(mixSheets, 0, 0, S.sheetW - 2 * S.sheetMargin, S.sheetH - 2 * S.sheetMargin, S.partClearance, 0.05),
  true,
  "verifySheetsPolygonClear must pass strictly",
);
assert.equal(layoutIsValid(mixSheets, S.sheetW - 2 * S.sheetMargin, S.sheetH - 2 * S.sheetMargin, S.partClearance), true);
console.log(`PASS 1b: Mixed triangles/L-shapes/rects nested cleanly on ${mixSheets.length} sheet(s) with zero crossovers`);

// 2. Chamfer corner W-33 vs H-33 construction method
const baseCorner = makeCabinet("cornerBase", 900, 720, 900, "Chamfer Corner", S);
const chamferW33: Cabinet = {
  ...baseCorner,
  hasToeKick: false,
  cornerSpec: {
    style: "diagonal",
    hand: "left",
    backLeftMm: 900,
    backRightMm: 900,
    returnDepthMm: 560,
    backChamferMm: 200,
    syncScope: "full",
    constructionMethod: "w-minus-33",
  },
};
const chamferH33: Cabinet = {
  ...chamferW33,
  cornerSpec: {
    ...chamferW33.cornerSpec!,
    constructionMethod: "h-minus-33",
  },
};

const partsW33 = generateCabinetParts(chamferW33, S);
const partsH33 = generateCabinetParts(chamferH33, S);

const botW33 = partsW33.find((p) => p.name.startsWith("Bottom"))!;
const botH33 = partsH33.find((p) => p.name.startsWith("Bottom"))!;
const topH33 = partsH33.find((p) => p.name.startsWith("Top"))!;
const sideW33 = partsW33.find((p) => p.name.includes("Side panel e2"))!;
const sideH33 = partsH33.find((p) => p.name.includes("Side panel e2"))!;
const wallH33 = partsH33.find((p) => p.name.includes("Wall panel e1"))!;
const backVeneerH33 = partsH33.find((p) => p.name.includes("Back veneer"))!;

assert.equal(sideW33.h, 720, "W-33 mode keeps full BH=720mm sides");
assert.ok(botW33.w < 900 && botW33.h < 900, "W-33 mode insets top/bottom from outer 900x900");

assert.equal(botH33.w, 900, "H-33 mode keeps full outer 900mm width on Bottom");
assert.equal(botH33.h, 900, "H-33 mode keeps full outer 900mm depth on Bottom");
assert.equal(topH33.w, 900, "H-33 mode keeps full outer 900mm width on Top");
assert.equal(topH33.h, 900, "H-33 mode keeps full outer 900mm depth on Top");
assert.equal(sideH33.h, 720 - 33, "H-33 mode shortens return side to BH - 2*16.5 = 687mm");
assert.equal(wallH33.h, 720 - 33, "H-33 mode shortens straight wall panel to BH - 2*16.5 = 687mm");
assert.equal(backVeneerH33.w, Math.round(Math.hypot(200, 200)) - 2, "Applied thin chamfer back veneer deducts 2mm in width");
assert.equal(backVeneerH33.h, 718, "Applied thin chamfer back veneer deducts 2mm in height");

// Verify plywood corner back remains full un-deducted size
const chamferPlyBack: Cabinet = { ...chamferH33, backMaterial: "plywood" };
const backPly = generateCabinetParts(chamferPlyBack, S).find((p) => p.name.includes("Back veneer"))!;
assert.equal(backPly.w, Math.round(Math.hypot(200, 200)), "Plywood corner back stays full width");
assert.equal(backPly.h, 720, "Plywood corner back stays full height");

// Verify Blind Base thin back veneer also deducts -2mm in W and H
const blindBase: Cabinet = {
  ...makeCabinet("cornerBase", 1000, 720, 560, "Blind Base", S),
  hasToeKick: false,
  cornerSpec: {
    style: "blindBase",
    hand: "left",
    backLeftMm: 1000,
    backRightMm: 560,
    returnDepthMm: 560,
    backChamferMm: 0,
    syncScope: "full",
  },
};
const blindBack = generateCabinetParts(blindBase, S).find((p) => p.name === "Back veneer (wall)")!;
const blindPlyBack = generateCabinetParts({ ...blindBase, backMaterial: "plywood" }, S).find((p) => p.name === "Back veneer (wall)")!;
assert.equal(blindBack.w, blindPlyBack.w - 2, "Blind Base thin veneer back deducts 2mm in width");
assert.equal(blindBack.h, blindPlyBack.h - 2, "Blind Base thin veneer back deducts 2mm in height");
console.log("PASS 2: Chamfer corner H-33 gives full 900×900 Top/Bottom & 687mm (H-33) sides, thin corner veneers use -2mm W/H, plywood backs stay full size");

// 3. Marking parts as Cut (skipNest) removes them from nesting & DXF
const cutTestPanels: PanelItem[] = [
  { id: "c1", name: "Keep Panel", w: 500, h: 400, thk: 16.5, material: "plywood", pack: 1 },
  { id: "c2", name: "Already Cut Panel", w: 500, h: 400, thk: 16.5, material: "plywood", pack: 1 },
];
const rawCutParts = allPartsMerged([], S, {}, cutTestPanels);
const cutTarget = rawCutParts.find((p) => p.name === "Already Cut Panel")!;
const cutId = partToggleId(cutTarget);
const markedParts = allPartsMerged([], S, {}, cutTestPanels, {}, { [cutId]: true });
assert.equal(markedParts.find((p) => p.name === "Already Cut Panel")!.skipNest, true, "skipNest flags cut part");
const noSpareS: Settings = { ...S, spareKickFillEnabled: false };
const nestedWithoutCut = nestParts(markedParts.filter((p) => !p.skipNest), noSpareS);
assert.equal(nestedWithoutCut[0].partCount, 1, "cut part must be excluded from nesting");
const dxfOut = buildDxfForSheet(nestedWithoutCut[0].sheets[0], true);
assert.equal(dxfOut.includes("Already Cut Panel"), false, "cut part must not appear in DXF");
console.log("PASS 3: Marked Cut (skipNest) part is excluded from nesting and DXF");

// 4. Custom polygon panel flows end-to-end into Cut List, Nesting, and DXF
const polyPanel: PanelItem = {
  id: "custom-pent",
  name: "Custom Pentagon",
  w: 600,
  h: 500,
  thk: 16.5,
  material: "plywood",
  pack: 1,
  shape: "poly",
  outline: [
    [0, 0],
    [600, 0],
    [600, 300],
    [350, 500],
    [0, 500],
  ],
};
const customParts = allPartsMerged([], S, {}, [polyPanel]);
assert.equal(customParts[0].shape, "poly", "custom panel preserves poly shape");
assert.equal(customParts[0].outline.length, 5, "custom panel preserves 5 vertices");
const customNested = nestParts(customParts, noSpareS);
assert.equal(customNested[0].sheets[0].placed.length, 1, "custom polygon nests cleanly");
const customDxf = buildDxfForSheet(customNested[0].sheets[0], true);
assert.ok(customDxf.includes("LINE"), "DXF outputs polygon cut segments");
console.log("PASS 4: Custom polygon panel flows end-to-end through Cut List, Nesting, and DXF");

// 5. Real non-rectangular classification (axis-aligned rect tagged "poly" must be false)
const fakeRectPart = {
  ...customParts[0],
  w: 600,
  h: 400,
  shape: "poly" as const,
  outline: [
    [0, 0],
    [600, 0],
    [600, 400],
    [0, 400],
  ] as [number, number][],
};
assert.equal(isNonRectPolygonPart(fakeRectPart), false, "axis-aligned full rect tagged poly must return false");
assert.equal(isNonRectPolygonPart(customParts[0]), true, "pentagon must return true");

// 6. offsetPolygonOutward expands both CW and CCW polygons strictly outward
const triCCW: [number, number][] = [[0, 0], [300, 0], [0, 300]];
const triCW: [number, number][] = [[0, 0], [0, 300], [300, 0]];
const offCCW = offsetPolygonOutward(triCCW, 6);
const offCW = offsetPolygonOutward(triCW, 6);
assert.ok(polygonArea(offCCW) > polygonArea(triCCW) + 5000, "CCW outward offset must expand area");
assert.ok(polygonArea(offCW) > polygonArea(triCW) + 5000, "CW outward offset must expand area");
assert.ok(offCCW[0][0] < -5.9 && offCCW[0][1] < -5.9, "CCW corner moves outward by 6mm");
assert.ok(offCW[0][0] < -5.9 && offCW[0][1] < -5.9, "CW corner moves outward by 6mm");
console.log("PASS 5-6: isNonRectPolygonPart rejects fake poly-rects and offsetPolygonOutward expands CW & CCW outlines");

// 7. >90-part mixed polygon + rectangle project runs true polygon-first nesting with zero overlaps
const largePanels: PanelItem[] = [
  {
    id: "large-tri-a",
    name: "Corner Tri",
    w: 500,
    h: 500,
    thk: 16.5,
    material: "plywood",
    pack: 4,
    shape: "poly",
    outline: [
      [0, 0],
      [500, 0],
      [0, 500],
    ],
  },
  {
    id: "large-rects",
    name: "Cabinet Panel",
    w: 420,
    h: 280,
    thk: 16.5,
    material: "plywood",
    pack: 90,
  },
];
const largeParts = allPartsMerged([], S, {}, largePanels);
const largeGroups = nestParts(largeParts, noSpareS);
const largePly = largeGroups[0];
const totalLargePlaced = largePly.sheets.reduce((sum, sh) => sum + sh.placed.length, 0);
assert.equal(totalLargePlaced, 94, "all 94 parts must be placed");
const largeWithSpare = nestParts(largeParts, S)[0];
assert.equal(largeWithSpare.sheets.length, largePly.sheets.length, "default spare toe-kick fill never adds extra sheets");
assert.equal(
  verifySheetsPolygonClear(
    largeWithSpare.sheets,
    0,
    0,
    S.sheetW - 2 * S.sheetMargin,
    S.sheetH - 2 * S.sheetMargin,
    S.partClearance,
    0.05,
  ),
  true,
  "94-part mixed polygon+rect nest with spare toe-kicks must pass strict zero-overlap verification",
);
assert.equal(
  verifySheetsPolygonClear(
    largePly.sheets,
    0,
    0,
    S.sheetW - 2 * S.sheetMargin,
    S.sheetH - 2 * S.sheetMargin,
    S.partClearance,
    0.05,
  ),
  true,
  "94-part mixed polygon+rect nest must pass strict zero-overlap verification",
);
console.log(`PASS 7: 94-part mixed polygon+rect project nested cleanly on ${largePly.sheets.length} sheet(s) (${largePly.strategy}) with zero overlaps`);

console.log("ALL POLYGON SAFETY, CORNER H-33, VENEER -2MM, CUT STATUS & CUSTOM PART TESTS PASSED!");
