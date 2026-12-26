import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet } from "../src/lib/defaults";
import { allParts, validateCabinet } from "../src/lib/model";
import { auditSheetPlacementsDetailed, isBackPanelPart, nestParts } from "../src/lib/nesting";
import { generateCncSheetProgram } from "../src/lib/gcode";
import type { Part } from "../src/types";

const S = {
  ...DEFAULT_SETTINGS,
  sheetW: 1220,
  sheetH: 2440,
  sheetMargin: 10,
  bitDiameter: 6,
  partClearance: 6.01,
  grainLock: true,
};

assert.equal(isBackPanelPart({ material: "back", name: "Drawer bottom R1 #1", panelKey: undefined }), false, "Drawer bottom must NOT be treated as a cabinet back");

// 1. Cabinet back 2430x1210 (exceeds usable 2420x1200, fits raw 2440x1220) stays as 1 single Back
{
  const cab = makeCabinet("tall", 1210, 2430, 600, "Tall Single Back", S);
  cab.toeKick = 0;
  cab.backMaterial = "back";
  cab.splitBack = true;
  cab.back = true;
  const parts = allParts([cab], S);
  const backs = parts.filter((p) => p.name.startsWith("Back"));
  assert.equal(backs.length, 1, `Expected 1 Back panel for 1210x2430, got ${backs.map((p) => p.name).join(", ")}`);
  assert.equal(backs[0].name, "Back", "Back must not be split into Back A / Back B");
  const issues = validateCabinet(cab, S);
  assert.ok(
    issues.some((i) => i.msg.toLowerCase().includes("tight-margin back") && i.msg.includes("1 piece")),
    `Expected tight-margin warning message, got: ${issues.map((i) => i.msg).join(" | ")}`,
  );
  console.log("  PASS: 1210x2430 back stays 1 piece with tight-margin warning");
}

// 2. Landscape 2430x1210 (wider than 1220, <= 2440x1220 in rotated orientation) stays as 1 single Back
{
  const cab = makeCabinet("tall", 2430, 1210, 600, "Wide Single Back", S);
  cab.toeKick = 0;
  cab.backMaterial = "back";
  cab.splitBack = true;
  cab.back = true;
  const parts = allParts([cab], S);
  const backs = parts.filter((p) => p.name.startsWith("Back"));
  assert.equal(backs.length, 1, `Expected 1 Back panel for 2430x1210, got ${backs.map((p) => p.name).join(", ")}`);
  assert.equal(backs[0].name, "Back");
  console.log("  PASS: 2430x1210 rotated back stays 1 piece");
}

// 3. Truly oversized 1800x2100 back STILL splits into Back A + Back B
{
  const cab = makeCabinet("tall", 1800, 2100, 600, "Oversized Split Back", S);
  cab.toeKick = 0;
  cab.backMaterial = "back";
  cab.splitBack = true;
  cab.back = true;
  const parts = allParts([cab], S);
  const backs = parts.filter((p) => p.name.startsWith("Back"));
  assert.equal(backs.length, 2, `Expected 2 split backs for 1800x2100, got ${backs.map((p) => p.name).join(", ")}`);
  assert.deepEqual(backs.map((p) => p.name).sort(), ["Back A", "Back B"]);
  console.log("  PASS: 1800x2100 back still auto-splits into Back A + Back B");
}

// 4. Nesting places 2430x1210 tight back centered on 1220x2440 with 0 unplaced,
//    audit reports tightMarginWarning AND keeps isValid = true
{
  const tightBack: Part = {
    cabId: "cab-tight",
    cabName: "Wardrobe_2430x1210",
    name: "Back",
    panelKey: "back",
    w: 2430,
    h: 1210,
    qty: 1,
    material: "back",
    thickness: 6,
    band: {},
    holes: [],
    grooves: [],
    shape: "rect",
    outline: [],
    grain: true,
    noRotate: true,
    note: "test tight back",
  };
  const groups = nestParts([tightBack], S);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].unplaced, 0, "Tight back must NOT be left unplaced");
  assert.equal(groups[0].sheets.length, 1);
  const sh = groups[0].sheets[0];
  assert.equal(sh.placed.length, 1);
  assert.equal(sh.tightMarginBack, true);

  const audit = auditSheetPlacementsDetailed(sh, {
    margin: S.sheetMargin,
    clearance: S.partClearance,
    origin: S.cncSimulation.origin,
    clampAxis: groups[0].clampAxis ?? "X",
    bitDiameter: S.bitDiameter,
  });
  assert.equal(audit.isValid, true, "Tight-margin back inside raw sheet must NOT block export");
  assert.equal(audit.totalConflicts, 0, "Tight-margin back must have 0 blocking conflicts");
  assert.equal(audit.hasTightMarginWarning, true, "Tight-margin back must raise amber warning");
  const w = audit.tightMarginByIndex.get(0)!;
  assert.ok(w.edgeClearanceMm.left >= 4.9 && w.edgeClearanceMm.left <= 5.1, `Expected ~5mm left clearance, got ${w.edgeClearanceMm.left}`);
  assert.ok(w.edgeClearanceMm.bottom >= 4.9 && w.edgeClearanceMm.bottom <= 5.1, `Expected ~5mm bottom clearance, got ${w.edgeClearanceMm.bottom}`);
  console.log("  PASS: nesting centers tight back with 5mm edges, warning=true, isValid=true");

  // 5. G-code generation succeeds for tight-margin back sheet
  const profile = S.machineProfiles[0];
  const gcodeRes = generateCncSheetProgram(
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
      sheetMargin: S.sheetMargin,
      grooveDepth: 4,
      materialZZero: "bottom",
    },
    0,
  );
  assert.equal(gcodeRes.issues.length, 0, `Expected 0 G-code blocking issues, got: ${gcodeRes.issues.join(" | ")}`);
  assert.ok(gcodeRes.program.length > 0, "Expected non-empty CNC program for tight-margin back");
  console.log("  PASS: G-code generates cleanly for tight-margin back");
}

// 6. Non-back part inside margin STILL triggers blocking error (isValid = false)
{
  const sidePart: Part = {
    cabId: "cab-side",
    cabName: "Cab_1",
    name: "Side panel L",
    panelKey: "side-L",
    w: 1210,
    h: 2430,
    qty: 1,
    material: "plywood",
    thickness: 18,
    band: {},
    holes: [],
    grooves: [],
    shape: "rect",
    outline: [],
    grain: false,
    note: "",
  };
  const fakeSheet = {
    index: 0,
    key: "plywood@18@def",
    material: "plywood" as const,
    matId: null,
    thickness: 18,
    sheetW: 1220,
    sheetH: 2440,
    placed: [{ part: sidePart, x: -5, y: -5, w: 1210, h: 2430, rotated: false }],
    offcuts: [],
    util: 0.98,
    usedArea: 1210 * 2430,
    strategy: "manual",
  };
  const audit = auditSheetPlacementsDetailed(fakeSheet, {
    margin: 10,
    clearance: 6.01,
    origin: "bottom-left",
    clampAxis: "X",
    bitDiameter: 6,
  });
  assert.equal(audit.isValid, false, "Non-back part violating margin MUST remain blocked");
  assert.equal(audit.hasTightMarginWarning, false);
  assert.equal(audit.totalConflicts, 1);
  console.log("  PASS: non-back part inside margin stays blocked (red)");
}

// 7. Back panel extending outside raw physical sheet bounds STILL blocks export
{
  const hugeBack: Part = {
    cabId: "cab-huge",
    cabName: "Cab_Huge",
    name: "Back",
    panelKey: "back",
    w: 1230,
    h: 2440,
    qty: 1,
    material: "back",
    thickness: 6,
    band: {},
    holes: [],
    grooves: [],
    shape: "rect",
    outline: [],
    grain: false,
    note: "",
  };
  const fakeSheet = {
    index: 0,
    key: "back@6@def",
    material: "back" as const,
    matId: null,
    thickness: 6,
    sheetW: 1220,
    sheetH: 2440,
    placed: [{ part: hugeBack, x: -15, y: -10, w: 1230, h: 2440, rotated: false }],
    offcuts: [],
    util: 1,
    usedArea: 1230 * 2440,
    strategy: "manual",
  };
  const audit = auditSheetPlacementsDetailed(fakeSheet, {
    margin: 10,
    clearance: 6.01,
    origin: "bottom-left",
    clampAxis: "X",
    bitDiameter: 6,
  });
  assert.equal(audit.isValid, false, "Back extending outside raw sheet edge MUST remain blocked");
  assert.equal(audit.totalConflicts, 1);
  console.log("  PASS: back extending past physical raw sheet edge stays blocked (red)");
}

// 8. Tight-margin Back (1201x1500 -> L 9.5mm / R 9.5mm) packs compatible normal parts onto the SAME sheet
{
  const tightWideBack: Part = {
    cabId: "cab-wide-back",
    cabName: "Cab_Wide_Back",
    name: "Back",
    panelKey: "back",
    w: 1201,
    h: 1500,
    qty: 1,
    material: "back",
    thickness: 6,
    band: {},
    holes: [],
    grooves: [],
    shape: "rect",
    outline: [],
    grain: true,
    noRotate: true,
    note: "tight wide back",
  };
  const drawerBottomA: Part = {
    cabId: "cab-wide-back",
    cabName: "Cab_Wide_Back",
    name: "Drawer bottom R1 #1",
    w: 500,
    h: 450,
    qty: 1,
    material: "back",
    thickness: 6,
    band: {},
    holes: [],
    grooves: [],
    shape: "rect",
    outline: [],
    grain: false,
    note: "fits above tight back",
  };
  const drawerBottomB: Part = {
    cabId: "cab-wide-back",
    cabName: "Cab_Wide_Back",
    name: "Drawer bottom R1 #2",
    w: 500,
    h: 450,
    qty: 1,
    material: "back",
    thickness: 6,
    band: {},
    holes: [],
    grooves: [],
    shape: "rect",
    outline: [],
    grain: false,
    note: "fits beside drawer bottom A above tight back",
  };
  const groups = nestParts([tightWideBack, drawerBottomA, drawerBottomB], S);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].unplaced, 0);
  assert.equal(groups[0].sheets.length, 1, `Expected all 3 parts to share 1 sheet, got ${groups[0].sheets.length} sheets`);
  const sh = groups[0].sheets[0];
  assert.equal(sh.placed.length, 3, "Both drawer bottoms should pack onto the tight-margin back sheet");
  assert.equal(sh.tightMarginBack, true);

  const audit = auditSheetPlacementsDetailed(sh, {
    margin: S.sheetMargin,
    clearance: S.partClearance,
    origin: S.cncSimulation.origin,
    clampAxis: groups[0].clampAxis ?? "X",
    bitDiameter: S.bitDiameter,
  });
  assert.equal(audit.isValid, true, "Shared tight-back sheet must stay valid (zero blocking errors)");
  assert.equal(audit.totalConflicts, 0, `Expected 0 blocking conflicts, got ${audit.totalConflicts}`);
  assert.equal(audit.hasTightMarginWarning, true, "Back panel must still show amber reduced-margin warning");
  assert.equal(audit.tightMarginCount, 1, "Only the Back panel should trigger the reduced-margin warning");
  const backIdx = sh.placed.findIndex((p) => p.part.name === "Back");
  assert.ok(backIdx >= 0 && audit.tightMarginByIndex.has(backIdx));
  const bw = audit.tightMarginByIndex.get(backIdx)!;
  assert.ok(bw.edgeClearanceMm.left >= 9.4 && bw.edgeClearanceMm.left <= 9.6, `Expected ~9.5mm left clearance, got ${bw.edgeClearanceMm.left}`);
  assert.ok(bw.edgeClearanceMm.right >= 9.4 && bw.edgeClearanceMm.right <= 9.6, `Expected ~9.5mm right clearance, got ${bw.edgeClearanceMm.right}`);
  assert.ok(bw.edgeClearanceMm.bottom >= 9.9, `Non-tight bottom edge should keep normal 10mm margin, got ${bw.edgeClearanceMm.bottom}`);

  const profile = S.machineProfiles[0];
  const gcodeRes = generateCncSheetProgram(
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
      sheetMargin: S.sheetMargin,
      grooveDepth: 4,
      materialZZero: "bottom",
    },
    0,
  );
  assert.equal(gcodeRes.issues.length, 0, `Expected 0 G-code issues on shared tight-back sheet, got: ${gcodeRes.issues.join(" | ")}`);
  console.log("  PASS: tight-margin back (L 9.5mm / R 9.5mm) packs 2 normal parts onto the same sheet cleanly");
}

console.log("ALL tight-margin back regression tests passed!");
