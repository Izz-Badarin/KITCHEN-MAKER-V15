import assert from "node:assert/strict";
import {
  buildDiagonalOutline,
  buildLCornerOutline,
  buildPolygonFromSegments,
  chamferVertex,
  computeCornerCalcSummary,
  CORNER_MAX_VERTICES,
  CORNER_MIN_VERTICES,
  defaultCornerSpec,
  edgeLengths,
  flipOutlineX,
  getCornerEdgeLabels,
  insertVertexOnEdge,
  offsetPolygonEdgesInward,
  offsetPolygonInward,
  outlineToEasySegments,
  polygonArea,
  polygonBounds,
  removeVertex,
  resolveCornerGeometry,
  setEdgeLength,
  solveManualE3,
  solveManualE6,
  validateCornerOutline,
} from "../src/lib/cornerGeometry";
import { DEFAULT_SETTINGS, makeCabinet, mkDoor } from "../src/lib/defaults";
import { generateCabinetParts } from "../src/lib/model";
import { nestParts } from "../src/lib/nesting";
import { generateToolpaths } from "../src/lib/toolpath";
import type { Cabinet } from "../src/types";

function makeCornerCab(overrides?: Partial<Cabinet>): Cabinet {
  const base = makeCabinet("cornerBase", 914, 914, 914, "Corner Test", DEFAULT_SETTINGS);
  return {
    ...base,
    rows: base.rows.map((r, i) =>
      i === 0 ? { ...r, columns: r.columns.map((c) => ({ ...c, shelves: 1 })) } : r,
    ),
    ...overrides,
  };
}

// 1. Diagonal preset: 5 sides without back chamfer, 6 sides with back chamfer
{
  const diag5 = buildDiagonalOutline(914, 914, 610, 0);
  assert.equal(diag5.length, 5, "Diagonal without back chamfer must have 5 sides");
  assert.ok(validateCornerOutline(diag5, 2440, 1220).valid, "Diagonal 5-sided must be valid");

  const diag6 = buildDiagonalOutline(914, 914, 610, 120);
  assert.equal(diag6.length, 6, "Diagonal with back chamfer must have 6 sides");
  assert.ok(validateCornerOutline(diag6, 2440, 1220).valid, "Diagonal 6-sided must be valid");
  assert.ok(polygonArea(diag6) < polygonArea(diag5), "Chamfered diagonal must have smaller area than unchamfered");
}

// 2. Lazy Susan preset: 6 sides without chamfer, 7 sides with chamfer, bi-fold doors & spindle bore
{
  const ls6 = buildLCornerOutline(914, 914, 610, 0);
  assert.equal(ls6.length, 6, "Lazy Susan without back chamfer must have 6 sides");

  const ls7 = buildLCornerOutline(914, 914, 610, 100);
  assert.equal(ls7.length, 7, "Lazy Susan with back chamfer must have 7 sides");
  assert.ok(validateCornerOutline(ls7, 2440, 1220).valid, "Lazy Susan 7-sided must be valid");

  const baseCab = makeCornerCab({
    cornerSpec: {
      ...defaultCornerSpec("lazySusan"),
      backLeftMm: 914,
      backRightMm: 914,
      returnDepthMm: 610,
      backChamferMm: 100,
      lazySusanSpindleHole: true,
    },
  });
  const cab: Cabinet = {
    ...baseCab,
    rows: baseCab.rows.map((r, i) =>
      i === 0 ? { ...r, columns: r.columns.map((c) => ({ ...c, door: mkDoor("single-left") })) } : r,
    ),
  };
  const parts = generateCabinetParts(cab, DEFAULT_SETTINGS);
  const bot = parts.find((p) => p.name.startsWith("Bottom (7-sided)"));
  assert.ok(bot, "Lazy Susan with back chamfer must emit Bottom (7-sided)");
  assert.equal(bot.outline.length, 7, "Bottom outline must have 7 vertices");
  assert.ok(bot.holes.length === 1, "Lazy Susan spindle bore hole must appear when enabled");
  assert.ok(parts.some((p) => p.name === "Back veneer (chamfer)"), "Chamfered Lazy Susan must emit back chamfer veneer");
  assert.ok(parts.some((p) => p.name.includes("L-wing")), "Lazy Susan must emit bi-fold L-wing door");
  assert.ok(parts.some((p) => p.name.includes("R-wing")), "Lazy Susan must emit bi-fold R-wing door");
}

// 3. Magic corner preset: 6-sided square L-corner
{
  const cab = makeCornerCab({
    cornerSpec: defaultCornerSpec("magic"),
  });
  const geo = resolveCornerGeometry(cab);
  assert.equal(geo.sideCount, 6, "Magic corner must have 6 sides");
  assert.equal(geo.hardwareOverlay, "magicBasket", "Magic corner must default to magicBasket overlay");
}

// 4. Blind Base 12", 15", 18" door openings & LeMans
{
  for (const doorMm of [305, 381, 457]) {
    const cab = makeCornerCab({
      cornerSpec: {
        ...defaultCornerSpec("blindBase"),
        backRightMm: 914,
        returnDepthMm: 610,
        doorOpeningMm: doorMm,
        fillerMm: 50,
      },
    });
    const geo = resolveCornerGeometry(cab);
    assert.ok(geo.blindInfo, "Blind Base must compute blindInfo");
    assert.equal(geo.blindInfo.doorOpeningMm, doorMm, `Blind Base door opening must be ${doorMm}mm`);
    assert.equal(geo.blindInfo.blindPanelMm + geo.blindInfo.doorOpeningMm + geo.blindInfo.fillerMm, 914, "Blind widths must sum to box width");

    const parts = generateCabinetParts(cab, DEFAULT_SETTINGS);
    assert.ok(parts.some((p) => p.name === "Blind front panel"), "Blind Base must emit Blind front panel");
    assert.ok(parts.some((p) => p.name === "Corner filler strip"), "Blind Base must emit Corner filler strip");
  }

  const leMans = makeCornerCab({
    cornerSpec: defaultCornerSpec("leMans"),
  });
  const lmGeo = resolveCornerGeometry(leMans);
  assert.equal(lmGeo.hardwareOverlay, "leMansKidney", "LeMans must use leMansKidney overlay");
}

// 5. Custom polygon bounds (3–12 sides) & edge-length edit accuracy
{
  let poly = buildDiagonalOutline(900, 900, 600, 0);
  for (let i = 0; i < 15; i++) {
    poly = insertVertexOnEdge(poly, 0);
  }
  assert.equal(poly.length, CORNER_MAX_VERTICES, "Inserting vertices must clamp at 12 sides");

  for (let i = 0; i < 15; i++) {
    poly = removeVertex(poly, 0);
  }
  assert.equal(poly.length, CORNER_MIN_VERTICES, "Removing vertices must clamp at 3 sides");

  const pent = buildDiagonalOutline(900, 900, 600, 0);
  const edited = setEdgeLength(pent, 0, 1050);
  const lens = edgeLengths(edited);
  assert.ok(Math.abs(lens[0] - 1050) < 0.5, `Expected edge 0 length ~1050mm, got ${lens[0]}`);
}

// 6. Validation detects self-intersection, short edges, and oversized sheet bounds
{
  const bowtie: [number, number][] = [
    [0, 0],
    [600, 600],
    [600, 0],
    [0, 600],
  ];
  const res = validateCornerOutline(bowtie, 2440, 1220);
  assert.equal(res.valid, false, "Bowtie self-intersection must fail validation");
  assert.ok(res.crossingEdgeIndices.length >= 2, "Crossing edge indices must be reported");

  const tinyEdge: [number, number][] = [
    [0, 0],
    [500, 0],
    [510, 0],
    [510, 500],
    [0, 500],
  ];
  const resTiny = validateCornerOutline(tinyEdge, 2440, 1220);
  assert.ok(resTiny.issues.some((i) => i.code === "SHORT_EDGE"), "Edge < 20mm must trigger SHORT_EDGE");

  const huge = buildDiagonalOutline(2600, 2600, 1500, 0);
  const resHuge = validateCornerOutline(huge, 2440, 1220);
  assert.ok(resHuge.issues.some((i) => i.code === "SHEET_BOUNDS"), "Shape exceeding sheet size must trigger SHEET_BOUNDS");
}

// 7. Inward offset & Left/Right flip preserve geometry invariants
{
  const ls = buildLCornerOutline(914, 914, 610, 100);
  const inset = offsetPolygonInward(ls, 20.5);
  assert.equal(inset.length, ls.length, "Inward shelf offset must preserve vertex count");
  assert.ok(polygonArea(inset) < polygonArea(ls), "Inward offset shelf area must be strictly smaller");

  const flipped = flipOutlineX(ls);
  const b1 = polygonBounds(ls);
  const b2 = polygonBounds(flipped);
  assert.ok(Math.abs(b1.w - b2.w) < 0.2 && Math.abs(b1.d - b2.d) < 0.2, "Flip L/R must preserve bounding dimensions");
}

// 8. Legacy backward compatibility (no cornerSpec)
{
  const legacy = makeCornerCab({ cornerSpec: undefined });
  const parts = generateCabinetParts(legacy, DEFAULT_SETTINGS);
  const bot = parts.find((p) => p.name === "Bottom (pentagon)");
  assert.ok(bot, "Legacy corner cabinet must still emit Bottom (pentagon)");
  assert.equal(bot.outline.length, 5, "Legacy corner cabinet must preserve 5-sided pentagon");
}

// 9. syncScope = "top-bottom-only" emits Top + Bottom without shelves or wall backs
{
  const cab = makeCornerCab({
    cornerSpec: {
      ...defaultCornerSpec("diagonal"),
      backChamferMm: 100,
      syncScope: "top-bottom-only",
    },
  });
  const parts = generateCabinetParts(cab, DEFAULT_SETTINGS);
  assert.ok(parts.some((p) => p.name.startsWith("Bottom (6-sided)")), "Must emit Bottom (6-sided)");
  assert.ok(parts.some((p) => p.name.startsWith("Top (6-sided)")), "Must emit Top (6-sided)");
  assert.ok(!parts.some((p) => p.name.startsWith("Corner shelf")), "top-bottom-only must omit shelves");
  assert.ok(!parts.some((p) => p.name.startsWith("Back panel")), "top-bottom-only must omit back panels");
}

// 10. End-to-end integration: Nesting + CNC Toolpath generation on custom 6-sided chamfered corner
{
  const cab = makeCornerCab({
    cornerSpec: {
      ...defaultCornerSpec("diagonal"),
      backLeftMm: 914,
      backRightMm: 914,
      returnDepthMm: 610,
      backChamferMm: 120,
    },
  });
  const parts = generateCabinetParts(cab, DEFAULT_SETTINGS);
  const groups = nestParts(parts, DEFAULT_SETTINGS);
  assert.ok(groups.length >= 1 && groups[0].sheets.length >= 1, "Custom 6-sided corner parts must nest onto at least 1 sheet");
  const bot = parts.find((p) => p.name.startsWith("Bottom (6-sided)"));
  assert.ok(bot, "Bottom (6-sided) part must exist");
  const tps = generateToolpaths(bot, 6);
  assert.ok(tps.length > 0, "Custom 6-sided corner bottom part must produce CNC toolpaths");
}

// 11. Chamfer ANY corner vertex cleanly (5 -> 6 sides, shrinks area, stays valid)
{
  const pent = buildDiagonalOutline(900, 900, 600, 0);
  const cham = chamferVertex(pent, 0, 100);
  assert.equal(cham.length, 6, "Chamfering one corner of a 5-sided shape must yield 6 sides");
  assert.ok(validateCornerOutline(cham, 2440, 1220).valid, "Chamfered shape must stay valid");
  assert.ok(polygonArea(cham) < polygonArea(pent), "Chamfered shape must have smaller area");

  // Also chamfer a second corner (6 -> 7 sides)
  const cham2 = chamferVertex(cham, 2, 80);
  assert.equal(cham2.length, 7, "Chamfering another corner must yield 7 sides");
  assert.ok(validateCornerOutline(cham2, 2440, 1220).valid, "Double-chamfered shape must stay valid");
}

// 12. Magic corner supports back chamfer (6 -> 7 sides)
{
  const magic7 = makeCornerCab({
    cornerSpec: {
      ...defaultCornerSpec("magic"),
      backLeftMm: 914,
      backRightMm: 914,
      returnDepthMm: 610,
      backChamferMm: 100,
    },
  });
  const mGeo = resolveCornerGeometry(magic7);
  assert.equal(mGeo.sideCount, 7, "Magic corner with back chamfer must have 7 sides");
  assert.ok(validateCornerOutline(mGeo.outline, 2440, 1220).valid, "Chamfered Magic corner must be valid");
}

// 13. Easy Build: enter 4 legs and AUTO-calculate the 5th diagonal closing side
{
  const res = buildPolygonFromSegments([
    { lengthMm: 900, angleDeg: 0 },   // Back R ->
    { lengthMm: 600, angleDeg: 90 },  // Return R down
    { lengthMm: 300, angleDeg: 180 }, // Dummy step? No: build 5-sided corner by entering Back R, Return R, wait Back L goes up!
  ]);
  assert.ok(res.outline.length === 4, "3 legs + auto closing edge must form 4-sided shape");

  // Exact 5-sided diagonal: 0,0 -> 900,0 -> 900,600 -> (auto diagonal to 600,900!)
  // Better: enter 4 known legs in order starting at Back R tip:
  // (0,0) -> (600,0) [Up->Right], wait: simple 4-leg pentagon:
  const pentAuto = buildPolygonFromSegments([
    { lengthMm: 300, angleDeg: 180 }, // bottom return left
    { lengthMm: 900, angleDeg: -90 }, // back L up
    { lengthMm: 900, angleDeg: 0 },   // back R right
    { lengthMm: 300, angleDeg: 90 },  // right return down
  ]);
  assert.equal(pentAuto.outline.length, 5, "4 known legs + AUTO closing edge must form 5-sided polygon");
  const expectedDiag = Math.hypot(600, 600);
  assert.ok(
    Math.abs(pentAuto.autoLastLengthMm - expectedDiag) < 1,
    `Expected auto closing diagonal ~${expectedDiag.toFixed(1)}mm, got ${pentAuto.autoLastLengthMm}mm`,
  );
  assert.ok(validateCornerOutline(pentAuto.outline, 2440, 1220).valid, "Auto-closed pentagon must be valid");

  // Round-trip existing polygon through outlineToEasySegments
  const segs = outlineToEasySegments(pentAuto.outline);
  assert.equal(segs.length, 4, "5-sided polygon must convert to 4 editable legs + 1 AUTO edge");
  const rebuilt = buildPolygonFromSegments(segs);
  assert.equal(rebuilt.outline.length, 5, "Rebuilt polygon must preserve 5 sides");
}

// 14. User's exact worked example: Total 810 / 810, Straight 600 / 600, Return 360 / 360
{
  const spec = {
    ...defaultCornerSpec("diagonal"),
    backLeftMm: 810,
    backRightMm: 810,
    backLeftStraightMm: 600,
    backRightStraightMm: 600,
    returnDepthMm: 360,
    returnDepthLeftMm: 360,
    returnDepthRightMm: 360,
    backChamferMm: 210,
  };
  const calc = computeCornerCalcSummary(spec);
  assert.equal(calc.cutbackLeftMm, 210, "Left cutback must be 810 - 600 = 210mm");
  assert.equal(calc.cutbackRightMm, 210, "Right cutback must be 810 - 600 = 210mm");
  assert.equal(calc.sideCount, 6, "Must have 6 sides with back chamfer");
  assert.ok(Math.abs(calc.autoSide5Mm - Math.hypot(450, 450)) < 0.2, `Expected Side 5 ~636.4mm, got ${calc.autoSide5Mm}`);
  assert.ok(Math.abs(calc.autoSide6Mm - Math.hypot(210, 210)) < 0.2, `Expected Side 6 ~297.0mm, got ${calc.autoSide6Mm}`);

  const cab = makeCornerCab({ cornerSpec: spec });
  const geo = resolveCornerGeometry(cab);
  assert.equal(geo.sideCount, 6, "Resolved outline must have 6 sides");
  assert.ok(validateCornerOutline(geo.outline, 2440, 1220).valid, "810/600/210/360 corner must be valid");
  const parts = generateCabinetParts(cab, DEFAULT_SETTINGS);
  assert.ok(parts.some((p) => p.name.startsWith("Bottom (6-sided)")), "Must emit Bottom (6-sided)");
}

// 15. Asymmetric Total + Straight + Returns
{
  const spec = {
    ...defaultCornerSpec("diagonal"),
    backLeftMm: 900,
    backRightMm: 800,
    backLeftStraightMm: 700,
    backRightStraightMm: 680,
    returnDepthMm: 360,
    returnDepthLeftMm: 360,
    returnDepthRightMm: 500,
    backChamferMm: 0,
  };
  const calc = computeCornerCalcSummary(spec);
  assert.equal(calc.cutbackLeftMm, 200, "Left cutback must be 900 - 700 = 200mm");
  assert.equal(calc.cutbackRightMm, 120, "Right cutback must be 800 - 680 = 120mm");
  assert.ok(Math.abs(calc.autoSide5Mm - Math.hypot(800 - 360, 900 - 500)) < 0.2, "Asymmetric Side 5 must match Pythagoras");
  assert.ok(Math.abs(calc.autoSide6Mm - Math.hypot(120, 200)) < 0.2, "Asymmetric Side 6 must match Pythagoras");
  const cab = makeCornerCab({ cornerSpec: spec });
  assert.ok(validateCornerOutline(resolveCornerGeometry(cab).outline, 2440, 1220).valid, "Asymmetric corner must be valid");
}

// 16. Guardrail: Straight >= Total collapses cutback cleanly to 0 (5 sides)
{
  const spec = {
    ...defaultCornerSpec("diagonal"),
    backLeftMm: 810,
    backRightMm: 810,
    backLeftStraightMm: 900,
    backRightStraightMm: 810,
    returnDepthMm: 360,
    returnDepthLeftMm: 360,
    returnDepthRightMm: 360,
    backChamferMm: 100,
  };
  const calc = computeCornerCalcSummary(spec);
  assert.equal(calc.cutbackLeftMm, 0, "Straight >= Total must clamp left cutback to 0");
  assert.equal(calc.cutbackRightMm, 0, "Straight == Total must clamp right cutback to 0");
  assert.equal(calc.hasBackChamfer, false, "Zero cutback means no back chamfer");
  assert.equal(calc.sideCount, 5, "Must produce 5 sides when both cutbacks are 0");
  assert.equal(calc.autoSide6Mm, 0, "Side 6 must be 0 when there is no chamfer");
}

// 17. User's exact cabinet: e1=e5=210, e2=e4=360, Total=810x810 (NO clamping at 380!)
{
  const spec = {
    ...defaultCornerSpec("diagonal"),
    backLeftMm: 810,
    backRightMm: 810,
    backLeftStraightMm: 210,
    backRightStraightMm: 210,
    returnDepthMm: 360,
    returnDepthLeftMm: 360,
    returnDepthRightMm: 360,
    backChamferMm: 600,
  };
  const calc = computeCornerCalcSummary(spec);
  assert.equal(calc.straightRightMm, 210, "e1 must stay 210mm (must NOT clamp to 380mm)");
  assert.equal(calc.straightLeftMm, 210, "e5 must stay 210mm (must NOT clamp to 380mm)");
  assert.equal(calc.cutbackRightMm, 600, "Right cutback must be 810 - 210 = 600mm");
  assert.equal(calc.cutbackLeftMm, 600, "Left cutback must be 810 - 210 = 600mm");
  assert.equal(calc.returnRightMm, 360, "e2 must stay 360mm");
  assert.equal(calc.returnLeftMm, 360, "e4 must stay 360mm");
  assert.ok(Math.abs(calc.autoSide5Mm - Math.hypot(450, 450)) < 0.2, `Expected e3 ~636.4mm, got ${calc.autoSide5Mm}`);
  assert.ok(Math.abs(calc.autoSide6Mm - Math.hypot(600, 600)) < 0.2, `Expected e6 ~848.5mm, got ${calc.autoSide6Mm}`);
  assert.equal(calc.hasOverlapWarning, false, "810/210/360 corner must have generous clearance");
  assert.ok(calc.diagonalClearanceMm > 380, `Expected clearance > 380mm, got ${calc.diagonalClearanceMm}`);

  const geo = resolveCornerGeometry(makeCornerCab({ cornerSpec: spec }));
  const lens = edgeLengths(geo.outline);
  assert.equal(geo.sideCount, 6, "Must build a 6-sided hexagon");
  assert.deepEqual(
    lens.map((n) => Math.round(n)),
    [210, 360, 636, 360, 210, 849],
    `Expected exact edge lengths [210, 360, 636, 360, 210, 849], got ${JSON.stringify(lens)}`,
  );
  assert.ok(validateCornerOutline(geo.outline, 2440, 1220).valid, "User's 210/360/810 hexagon must be valid");
}

// 18. Manual e6 solver preserves e1, e2, e4, e5 and adjusts Total W/D
{
  const base = {
    ...defaultCornerSpec("diagonal"),
    backLeftMm: 810,
    backRightMm: 810,
    backLeftStraightMm: 210,
    backRightStraightMm: 210,
    returnDepthMm: 360,
    returnDepthLeftMm: 360,
    returnDepthRightMm: 360,
    backChamferMm: 600,
  };
  const solved = { ...base, ...solveManualE6(base, Math.hypot(600, 600)) };
  const c = computeCornerCalcSummary(solved);
  assert.equal(c.totalRightMm, 810, "Manual e6=848.5 with e1=210 must solve Total W=810");
  assert.equal(c.totalLeftMm, 810, "Manual e6=848.5 with e5=210 must solve Total D=810");
  assert.equal(c.straightRightMm, 210, "Manual e6 must preserve e1=210");
  assert.equal(c.straightLeftMm, 210, "Manual e6 must preserve e5=210");
  assert.equal(c.isE6Manual, true, "e6 must be flagged manual");
}

// 19. Manual e3 solver preserves e1, e2, e4, e5 and adjusts Total W/D
{
  const base = {
    ...defaultCornerSpec("diagonal"),
    backLeftMm: 810,
    backRightMm: 810,
    backLeftStraightMm: 210,
    backRightStraightMm: 210,
    returnDepthMm: 360,
    returnDepthLeftMm: 360,
    returnDepthRightMm: 360,
    backChamferMm: 600,
  };
  const solved = { ...base, ...solveManualE3(base, Math.hypot(350, 350)) };
  const c = computeCornerCalcSummary(solved);
  assert.equal(c.totalRightMm, 710, "Manual e3=495 with e4=360 must solve Total W=710");
  assert.equal(c.totalLeftMm, 710, "Manual e3=495 with e2=360 must solve Total D=710");
  assert.equal(c.straightRightMm, 210, "Manual e3 must preserve e1=210");
  assert.equal(c.straightLeftMm, 210, "Manual e3 must preserve e5=210");
  assert.equal(c.isE3Manual, true, "e3 must be flagged manual");
}

// 20. Canonical e1-e6 edge labels match Left and Right hand mirroring
{
  const specL = {
    ...defaultCornerSpec("diagonal"),
    hand: "left" as const,
    backLeftMm: 810,
    backRightMm: 810,
    backLeftStraightMm: 210,
    backRightStraightMm: 210,
    returnDepthMm: 360,
    backChamferMm: 600,
  };
  const labelsL = getCornerEdgeLabels(specL, 6);
  assert.deepEqual(labelsL.map((l) => l.code), ["e1", "e2", "e3", "e4", "e5", "e6"]);
  assert.equal(labelsL[2].isAuto, true);
  assert.equal(labelsL[5].isAuto, true);

  const specR = { ...specL, hand: "right" as const, manualSide3Mm: 636.4 };
  const labelsR = getCornerEdgeLabels(specR, 6);
  assert.deepEqual(labelsR.map((l) => l.code), ["e5", "e4", "e3", "e2", "e1", "e6"]);
  assert.equal(labelsR[2].isManual, true);
  assert.equal(labelsR[5].isAuto, true);
}

// 21. Extreme valid diagonal stays non-overlapping & positive clearance, while L-corner keeps inside-step clamp
{
  const extreme = computeCornerCalcSummary({
    ...defaultCornerSpec("diagonal"),
    backLeftMm: 500,
    backRightMm: 500,
    backLeftStraightMm: 20,
    backRightStraightMm: 20,
    returnDepthMm: 450,
    backChamferMm: 480,
  });
  assert.equal(extreme.hasOverlapWarning, false, "e1=e5=20 with e2=e4=450 inside 500x500 is still convex & non-overlapping");
  assert.ok(extreme.diagonalClearanceMm > 300, `Expected clearance > 300mm, got ${extreme.diagonalClearanceMm}`);
  assert.ok(
    validateCornerOutline(resolveCornerGeometry(makeCornerCab({
      cornerSpec: {
        ...defaultCornerSpec("diagonal"),
        backLeftMm: 500,
        backRightMm: 500,
        backLeftStraightMm: 20,
        backRightStraightMm: 20,
        returnDepthMm: 450,
        backChamferMm: 480,
      },
    })).outline, 2440, 1220).valid,
    "Extreme diagonal corner must remain a valid simple polygon",
  );

  const lCorner = computeCornerCalcSummary({
    ...defaultCornerSpec("lazySusan"),
    backLeftMm: 810,
    backRightMm: 810,
    backLeftStraightMm: 210,
    backRightStraightMm: 210,
    returnDepthMm: 360,
    backChamferMm: 600,
  });
  assert.equal(lCorner.straightLeftMm, 380, "L-corner (Lazy Susan) must keep its inside-step safety clamp");
}

// 22. Workshop cut list: 6-sided chamfered BASE corner (810/210/360, T=16.5, backT=5, 2 shelves)
{
  const plyId = DEFAULT_SETTINGS.plyMaterials?.[0]?.id;
  const cab = makeCornerCab({
    height: 720,
    plyMaterialId: plyId,
    rows: [
      {
        id: "r1",
        h: 720,
        columns: [{ id: "c1", widthMm: 810, shelves: 2, drawers: [] }],
      },
    ],
    cornerSpec: {
      ...defaultCornerSpec("diagonal"),
      backLeftMm: 810,
      backRightMm: 810,
      backLeftStraightMm: 210,
      backRightStraightMm: 210,
      returnDepthMm: 360,
      returnDepthLeftMm: 360,
      returnDepthRightMm: 360,
      backChamferMm: 600,
    },
  });
  const parts = generateCabinetParts(cab, DEFAULT_SETTINGS);
  const T = DEFAULT_SETTINGS.bodyThk;
  const backT = DEFAULT_SETTINGS.backThk;
  const BH = cab.height - (cab.hasToeKick !== false ? DEFAULT_SETTINGS.kickHeight : 0);

  const bot = parts.find((p) => p.name === "Bottom (6-sided)");
  const top = parts.find((p) => p.name === "Top (6-sided)");
  const e2 = parts.find((p) => p.name === "Side panel e2 (return R)");
  const e4 = parts.find((p) => p.name === "Side panel e4 (return L)");
  const e1 = parts.find((p) => p.name === "Wall panel e1 (back R)");
  const e5 = parts.find((p) => p.name === "Wall panel e5 (back L)");
  const e6 = parts.find((p) => p.name === "Back veneer e6 (chamfer)");
  const shelf = parts.find((p) => p.name.startsWith("Corner shelf"));
  const kickSide = parts.find((p) => p.name === "Toe kick side");

  assert.ok(bot && top, "BOTH Top AND Bottom must be emitted on cornerBase");
  assert.equal(bot.thickness, T, `Bottom must use ${T}mm`);
  assert.equal(top.thickness, T, `Top must use ${T}mm`);
  assert.equal(bot.w, 810 - 2 * T, `Bottom width must be inset inside 2×${T}mm sides (${810 - 2 * T})`);
  assert.equal(bot.h, 810 - 2 * T, `Bottom depth must be inset inside 2×${T}mm sides (${810 - 2 * T})`);
  assert.equal(bot.matId, plyId, "Bottom must inherit cabinet chosen plywood material");
  assert.equal(top.matId, plyId, "Top must inherit cabinet chosen plywood material");

  assert.ok(e2 && e4, "Return side panels e2 & e4 must be emitted");
  assert.equal(e2.w, 360); assert.equal(e2.h, BH); assert.equal(e2.thickness, T); assert.equal(e2.matId, plyId);
  assert.equal(e4.w, 360); assert.equal(e4.h, BH); assert.equal(e4.thickness, T); assert.equal(e4.matId, plyId);
  assert.ok(e2.holes.some((h) => h.kind === "shelf"), "e2 must have shelf pin holes");
  assert.ok(e4.holes.some((h) => h.kind === "shelf"), "e4 must have shelf pin holes");

  assert.ok(e1 && e5, "Structural straight walls e1 & e5 must be emitted");
  assert.equal(e1.w, 210 - T, `e1 must deduct butt-joint ${T}mm`);
  assert.equal(e5.w, 210 - T, `e5 must deduct butt-joint ${T}mm`);
  assert.equal(e1.thickness, T); assert.equal(e5.thickness, T);
  assert.equal(e1.matId, plyId); assert.equal(e5.matId, plyId);
  assert.ok(e1.holes.some((h) => h.kind === "shelf"), "e1 must have shelf pin holes");
  assert.ok(e5.holes.some((h) => h.kind === "shelf"), "e5 must have shelf pin holes");

  assert.ok(e6, "Back veneer e6 (chamfer) must be emitted");
  assert.equal(e6.material, "back", "e6 must be back veneer material");
  assert.equal(e6.thickness, backT, `e6 must use backThk (${backT}mm)`);
  assert.equal(e6.holes.length, 0, "5mm back veneer must NOT have shelf pin holes");

  assert.ok(shelf && shelf.qty === 2, "Must emit 2 corner shelves");
  assert.equal(shelf.thickness, T);
  assert.equal(shelf.matId, plyId, "Shelves must inherit cabinet chosen plywood material");

  if (kickSide) {
    assert.equal(kickSide.w, 360 - 75 - T, `Toe kick side must use return depth 360 (${360 - 75 - T}), not full D`);
  }

  // Nesting must split 5mm back veneer onto a separate sheet group from 16.5mm plywood
  const groups = nestParts(parts, DEFAULT_SETTINGS);
  assert.ok(groups.some((g) => g.material === "back" && g.thickness === backT), "Back veneer must nest on back sheet");
  assert.ok(groups.some((g) => g.material === "plywood" && g.thickness === T), "Carcass parts must nest on 16.5mm sheet");
}

// 23. Workshop cut list: 5-sided 90° corner (no chamfer) -> Top+Bottom + 2 sides + 2 back veneers + shelves
{
  const cab = makeCornerCab({
    height: 720,
    rows: [
      {
        id: "r1",
        h: 720,
        columns: [{ id: "c1", widthMm: 810, shelves: 1, drawers: [] }],
      },
    ],
    cornerSpec: {
      ...defaultCornerSpec("diagonal"),
      backLeftMm: 810,
      backRightMm: 810,
      backLeftStraightMm: 810,
      backRightStraightMm: 810,
      returnDepthMm: 360,
      returnDepthLeftMm: 360,
      returnDepthRightMm: 360,
      backChamferMm: 0,
    },
  });
  const parts = generateCabinetParts(cab, DEFAULT_SETTINGS);
  const T = DEFAULT_SETTINGS.bodyThk;
  const backT = DEFAULT_SETTINGS.backThk;

  const bot = parts.find((p) => p.name === "Bottom (5-sided)");
  const top = parts.find((p) => p.name === "Top (5-sided)");
  const sides = parts.filter((p) => p.name.startsWith("Side panel e"));
  const backs = parts.filter((p) => p.material === "back");
  const shelf = parts.find((p) => p.name.startsWith("Corner shelf"));

  assert.ok(bot && top, "BOTH Top AND Bottom must be emitted on 90° corner");
  assert.equal(bot.w, 810 - T - backT, `90° Bottom must inset −T on e2 and −backT on back veneer (${810 - T - backT})`);
  assert.equal(bot.h, 810 - T - backT, `90° Bottom must inset −T on e4 and −backT on back veneer (${810 - T - backT})`);
  assert.equal(sides.length, 2, "Must emit 2 structural return sides (e2 & e4)");
  assert.ok(sides.every((s) => s.thickness === T && s.holes.some((h) => h.kind === "shelf")), "Both sides must have 16.5mm thickness & shelf pin holes");
  assert.equal(backs.length, 2, "90° corner must emit 2 back veneer panels");
  assert.ok(backs.every((b) => b.thickness === backT && b.holes.length === 0), `Both backs must be ${backT}mm veneer with 0 holes`);
  assert.ok(shelf && shelf.qty === 1 && shelf.thickness === T, "Must emit 1 shelf in 16.5mm plywood");
}

// 24. Plywood back toggle switches back panel(s) cleanly from 5mm veneer to 16.5mm plywood
{
  const cab = makeCornerCab({
    backMaterial: "plywood",
    cornerSpec: {
      ...defaultCornerSpec("diagonal"),
      backLeftMm: 810,
      backRightMm: 810,
      backLeftStraightMm: 210,
      backRightStraightMm: 210,
      returnDepthMm: 360,
      backChamferMm: 600,
    },
  });
  const parts = generateCabinetParts(cab, DEFAULT_SETTINGS);
  const e6 = parts.find((p) => p.name === "Back veneer e6 (chamfer)");
  assert.ok(e6 && e6.material === "plywood" && e6.thickness === DEFAULT_SETTINGS.bodyThk, "backMaterial='plywood' must use bodyThk plywood");
}

// 25. Blind Base emits Top + Bottom (W-2T × D-backT), 5mm back veneer, and shelf pin holes on both sides
{
  const cab = makeCornerCab({
    rows: [{ id: "r1", h: 720, columns: [{ id: "c1", widthMm: 914, shelves: 1, drawers: [] }] }],
    cornerSpec: {
      ...defaultCornerSpec("blindBase"),
      backRightMm: 1000,
      returnDepthMm: 600,
      doorOpeningMm: 457,
      fillerMm: 50,
    },
  });
  const parts = generateCabinetParts(cab, DEFAULT_SETTINGS);
  const T = DEFAULT_SETTINGS.bodyThk;
  const backT = DEFAULT_SETTINGS.backThk;
  const top = parts.find((p) => p.name === "Top");
  const bot = parts.find((p) => p.name === "Bottom");
  assert.ok(top && bot, "Blind Base must emit Top & Bottom");
  assert.equal(bot.w, 1000 - 2 * T, "Blind Base Bottom width must deduct 2T");
  assert.equal(bot.h, 600 - backT, "Blind Base Bottom depth must deduct backT");
  assert.equal(top.w, 1000 - 2 * T, "Blind Base Top width must deduct 2T");
  assert.equal(top.h, 600 - backT, "Blind Base Top depth must deduct backT");
  const back = parts.find((p) => p.name === "Back veneer (wall)");
  assert.ok(back && back.material === "back" && back.thickness === backT, "Blind Base back must be 5mm veneer");
  const sL = parts.find((p) => p.name === "Side panel L");
  const sR = parts.find((p) => p.name === "Side panel R");
  assert.ok(sL && sL.holes.some((h) => h.kind === "shelf"), "Blind Base Side L must have shelf pin holes");
  assert.ok(sR && sR.holes.some((h) => h.kind === "shelf"), "Blind Base Side R must have shelf pin holes");
}

// 26. 90° L-Box open-front template (750×750, 295 depth, 6 sides, no doors)
{
  const T = DEFAULT_SETTINGS.bodyThk;
  const backT = DEFAULT_SETTINGS.backThk;
  const cab = makeCornerCab({
    width: 750,
    height: 720,
    depth: 750,
    hasFronts: false,
    rows: [{ id: "r1", h: 720, columns: [{ id: "c1", widthMm: 750, shelves: 1, drawers: [] }] }],
    cornerSpec: {
      ...defaultCornerSpec("lazySusan"),
      backLeftMm: 750,
      backRightMm: 750,
      backLeftStraightMm: 750,
      backRightStraightMm: 750,
      returnDepthMm: 295,
      returnDepthLeftMm: 295,
      returnDepthRightMm: 295,
      backChamferMm: 0,
      lazySusanSpindleHole: false,
      openFront: true,
    },
  });
  const parts = generateCabinetParts(cab, DEFAULT_SETTINGS);
  const bot = parts.find((p) => p.name === "Bottom (6-sided)");
  const top = parts.find((p) => p.name === "Top (6-sided)");
  const sides = parts.filter((p) => p.name.startsWith("Side panel e"));
  const backs = parts.filter((p) => p.material === "back");
  const shelf = parts.find((p) => p.name.startsWith("Corner shelf"));
  const doors = parts.filter((p) => p.name.toLowerCase().includes("door"));

  assert.ok(bot && top, "90° L-Box must emit Top and Bottom");
  assert.equal(bot.w, 750 - T - backT, `90° L-Box Bottom w must be ${750 - T - backT}`);
  assert.equal(bot.h, 750 - T - backT, `90° L-Box Bottom h must be ${750 - T - backT}`);
  assert.equal(top.w, 750 - T - backT, `90° L-Box Top w must be ${750 - T - backT}`);
  assert.equal(top.h, 750 - T - backT, `90° L-Box Top h must be ${750 - T - backT}`);
  assert.equal(sides.length, 2, "90° L-Box must emit 2 return sides (e2 & e4)");
  assert.ok(sides.every((s) => s.w === 295 && s.thickness === T && s.holes.some((h) => h.kind === "shelf")));
  assert.equal(backs.length, 2, "90° L-Box must emit 2 back veneers");
  assert.ok(backs.every((b) => b.w === 750 && b.thickness === backT && b.holes.length === 0));
  assert.equal(doors.length, 0, "90° L-Box open-front template must emit 0 doors");
  assert.ok(shelf && shelf.w === 750 - (T + 2) - (backT + 2) && shelf.h === 750 - (T + 2) - (backT + 2));
}

// 27. 90° Diag open-front template (750×750, 295 depth, 5 sides, no doors)
{
  const T = DEFAULT_SETTINGS.bodyThk;
  const backT = DEFAULT_SETTINGS.backThk;
  const cab = makeCornerCab({
    width: 750,
    height: 720,
    depth: 750,
    hasFronts: false,
    rows: [{ id: "r1", h: 720, columns: [{ id: "c1", widthMm: 750, shelves: 1, drawers: [] }] }],
    cornerSpec: {
      ...defaultCornerSpec("diagonal"),
      backLeftMm: 750,
      backRightMm: 750,
      backLeftStraightMm: 750,
      backRightStraightMm: 750,
      returnDepthMm: 295,
      returnDepthLeftMm: 295,
      returnDepthRightMm: 295,
      backChamferMm: 0,
      openFront: true,
    },
  });
  const parts = generateCabinetParts(cab, DEFAULT_SETTINGS);
  const bot = parts.find((p) => p.name === "Bottom (5-sided)");
  const top = parts.find((p) => p.name === "Top (5-sided)");
  const sides = parts.filter((p) => p.name.startsWith("Side panel e"));
  const backs = parts.filter((p) => p.material === "back");
  const shelf = parts.find((p) => p.name.startsWith("Corner shelf"));
  const doors = parts.filter((p) => p.name.toLowerCase().includes("door"));

  assert.ok(bot && top, "90° Diag must emit Top and Bottom");
  assert.equal(bot.w, 750 - T - backT, `90° Diag Bottom w must be ${750 - T - backT}`);
  assert.equal(bot.h, 750 - T - backT, `90° Diag Bottom h must be ${750 - T - backT}`);
  assert.equal(top.w, 750 - T - backT);
  assert.equal(top.h, 750 - T - backT);
  assert.equal(sides.length, 2, "90° Diag must emit 2 return sides (e2 & e4)");
  assert.ok(sides.every((s) => s.w === 295 && s.thickness === T && s.holes.some((h) => h.kind === "shelf")));
  assert.equal(backs.length, 2, "90° Diag must emit 2 back veneers");
  assert.ok(backs.every((b) => b.w === 750 && b.thickness === backT && b.holes.length === 0));
  assert.equal(doors.length, 0, "90° Diag open-front template must emit 0 doors");
  assert.ok(shelf && shelf.w === 750 - (T + 2) - (backT + 2) && shelf.h === 750 - (T + 2) - (backT + 2));
}

// 28. Chamfered corner e6 edge insets by backT (5mm veneer) vs T (16.5mm plywood back)
{
  const T = DEFAULT_SETTINGS.bodyThk;
  const backT = DEFAULT_SETTINGS.backThk;
  const baseSpec = {
    ...defaultCornerSpec("diagonal"),
    backLeftMm: 810,
    backRightMm: 810,
    backLeftStraightMm: 210,
    backRightStraightMm: 210,
    returnDepthMm: 360,
    returnDepthLeftMm: 360,
    returnDepthRightMm: 360,
    backChamferMm: 600,
  };
  const vBot = generateCabinetParts(makeCornerCab({ cornerSpec: baseSpec }), DEFAULT_SETTINGS).find((p) => p.name === "Bottom (6-sided)")!;
  const pBot = generateCabinetParts(makeCornerCab({ backMaterial: "plywood", cornerSpec: baseSpec }), DEFAULT_SETTINGS).find((p) => p.name === "Bottom (6-sided)")!;
  // Edge index 5 is the chamfer e6 edge: min(x+y) equals cutback + inset*sqrt(2)
  const minSum = (pts: [number, number][]) => Math.min(...pts.map(([x, y]) => x + y));
  assert.ok(
    minSum(pBot.outline!) - minSum(vBot.outline!) > (T - backT) * Math.SQRT2 - 0.5,
    "Plywood-back chamfered Bottom must inset e6 deeper than 5mm veneer back by (T − backT)",
  );
  // Also verify 5mm veneer chamfer itself is inset inward compared to 0mm
  const rawPts = resolveCornerGeometry(makeCornerCab({ cornerSpec: baseSpec })).outline;
  const offsetRaw = offsetPolygonEdgesInward(rawPts, [T, T, 0, T, T, backT]);
  const offsetZero = offsetPolygonEdgesInward(rawPts, [T, T, 0, T, T, 0]);
  assert.ok(
    Math.abs((minSum(offsetRaw) - minSum(offsetZero)) / Math.SQRT2 - backT) < 0.25,
    `e6 chamfer edge must be inset perpendicularly by backT (${backT}mm)`,
  );
}

// 29. Legacy 5-sided corner (without cornerSpec) deducts T from both structural wall sides
{
  const T = DEFAULT_SETTINGS.bodyThk;
  const legacyCab = makeCornerCab({ width: 900, depth: 900, cornerSpec: undefined });
  const parts = generateCabinetParts(legacyCab, DEFAULT_SETTINGS);
  const bot = parts.find((p) => p.name === "Bottom (pentagon)");
  assert.ok(bot, "Legacy corner must emit Bottom (pentagon)");
  assert.equal(bot.w, 900 - T, `Legacy Bottom w must deduct T (${900 - T})`);
  assert.equal(bot.h, 900 - T, `Legacy Bottom h must deduct T (${900 - T})`);
}

console.log("cornerGeometry.regression.test.ts: PASS (all 29 checks)");
