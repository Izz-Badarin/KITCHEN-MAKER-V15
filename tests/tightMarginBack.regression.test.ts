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

// 9. 1216x2000 back on 1220x2440 -> exempt below 2.5mm minimum (L 2mm / R 2mm), isValid=true, G-code ok
{
  const back1216: Part = {
    cabId: "cab-1216",
    cabName: "Cab_1216",
    name: "Back",
    panelKey: "back",
    w: 1216,
    h: 2000,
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
    note: "1216 back exempt below 2.5mm",
  };
  const S4 = { ...S, sheetMargin: 4.01, bitDiameter: 4, partClearance: 4.01 };
  const groups = nestParts([back1216], S4);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].unplaced, 0);
  assert.equal(groups[0].sheets.length, 1);
  const sh = groups[0].sheets[0];
  const audit = auditSheetPlacementsDetailed(sh, {
    margin: S4.sheetMargin,
    clearance: S4.partClearance,
    origin: S4.cncSimulation.origin,
    clampAxis: groups[0].clampAxis ?? "X",
    bitDiameter: S4.bitDiameter,
  });
  assert.equal(audit.isValid, true, "1216mm back must be exempt and valid");
  assert.equal(audit.hasTightMarginWarning, true);
  const w = audit.tightMarginByIndex.get(0)!;
  assert.ok(w.edgeClearanceMm.left >= 1.9 && w.edgeClearanceMm.left <= 2.1, `Expected ~2mm left, got ${w.edgeClearanceMm.left}`);
  assert.ok(w.edgeClearanceMm.right >= 1.9 && w.edgeClearanceMm.right <= 2.1, `Expected ~2mm right, got ${w.edgeClearanceMm.right}`);
  assert.ok(w.edgeClearanceMm.bottom >= 2.5, `Expected >=2.5mm bottom, got ${w.edgeClearanceMm.bottom}`);
  assert.ok(w.message.toLowerCase().includes("exempt"), `Expected exempt message, got: ${w.message}`);
  console.log("  PASS: 1216x2000 back exempted at L2/R2mm while keeping >=2.5mm on non-tight axes");
}

// 10. Multiple 1216mm tight backs pack onto ONE sheet to minimize sheet count
{
  const mkBack = (
    id: string,
    w: number,
    h: number,
    grainLocked: boolean,
  ): Part => ({
    cabId: id,
    cabName: id,
    name: "Back",
    panelKey: "back",
    w,
    h,
    qty: 1,
    material: "back",
    thickness: 6,
    band: {},
    holes: [],
    grooves: [],
    shape: "rect",
    outline: [],
    grain: grainLocked,
    noRotate: grainLocked,
    note: "",
  });
  const S4 = { ...S, sheetMargin: 4.01, bitDiameter: 4, partClearance: 4.01 };

  // 10a. Landscape 2440x1220 sheet with grain-locked 1000x1216 & 1215x1216 backs -> 1 sheet
  const SLand = { ...S4, sheetW: 2440, sheetH: 1220, grainLock: true };
  const gLand = nestParts([mkBack("bl1", 1000, 1216, true), mkBack("bl2", 1000, 1216, true)], SLand);
  assert.equal(gLand[0].unplaced, 0);
  assert.equal(gLand[0].sheets.length, 1, `Two grain-locked 1000x1216 backs on 2440x1220 MUST share 1 sheet, got ${gLand[0].sheets.length}`);
  assert.equal(gLand[0].sheets[0].placed.length, 2);
  const auditLand = auditSheetPlacementsDetailed(gLand[0].sheets[0], {
    margin: SLand.sheetMargin,
    clearance: SLand.partClearance,
    origin: SLand.cncSimulation.origin,
    clampAxis: gLand[0].clampAxis ?? "X",
    bitDiameter: SLand.bitDiameter,
  });
  assert.equal(auditLand.isValid, true);
  assert.equal(auditLand.totalConflicts, 0);

  const gLandTight = nestParts([mkBack("bl3", 1215, 1216, true), mkBack("bl4", 1215, 1216, true)], SLand);
  assert.equal(gLandTight[0].unplaced, 0);
  assert.equal(gLandTight[0].sheets.length, 1, `Two grain-locked 1215x1216 backs on 2440x1220 MUST share 1 sheet using >=2.5mm X margin, got ${gLandTight[0].sheets.length}`);
  const auditLandT = auditSheetPlacementsDetailed(gLandTight[0].sheets[0], {
    margin: SLand.sheetMargin,
    clearance: SLand.partClearance,
    origin: SLand.cncSimulation.origin,
    clampAxis: gLandTight[0].clampAxis ?? "X",
    bitDiameter: SLand.bitDiameter,
  });
  assert.equal(auditLandT.isValid, true);
  for (const w of auditLandT.tightMarginByIndex.values()) {
    assert.ok(w.edgeClearanceMm.left >= 2.5 - 0.05 && w.edgeClearanceMm.right >= 2.5 - 0.05, `Expected >=2.5mm left/right, got L=${w.edgeClearanceMm.left} R=${w.edgeClearanceMm.right}`);
  }

  // 10b. Portrait 1220x2440 sheet with non-grain-locked 1216x1000 & 1216x1215 backs -> 1 sheet via cross-axis fallback (sync)
  const SPortOpen = { ...S4, sheetW: 1220, sheetH: 2440, grainLock: false };
  const gPort = nestParts([mkBack("bp1", 1216, 1000, false), mkBack("bp2", 1216, 1000, false)], SPortOpen);
  assert.equal(gPort[0].unplaced, 0);
  assert.equal(gPort[0].sheets.length, 1, `Two rotatable 1216x1000 backs on 1220x2440 MUST share 1 sheet, got ${gPort[0].sheets.length}`);
  const auditPort = auditSheetPlacementsDetailed(gPort[0].sheets[0], {
    margin: SPortOpen.sheetMargin,
    clearance: SPortOpen.partClearance,
    origin: SPortOpen.cncSimulation.origin,
    clampAxis: gPort[0].clampAxis ?? "X",
    bitDiameter: SPortOpen.bitDiameter,
  });
  assert.equal(auditPort.isValid, true);
  assert.equal(auditPort.totalConflicts, 0);

  const gPortTight = nestParts([mkBack("bp3", 1216, 1215, false), mkBack("bp4", 1216, 1215, false)], SPortOpen);
  assert.equal(gPortTight[0].unplaced, 0);
  assert.equal(gPortTight[0].sheets.length, 1, `Two rotatable 1216x1215 backs on 1220x2440 MUST share 1 sheet using >=2.5mm Y margin, got ${gPortTight[0].sheets.length}`);
  const auditPortT = auditSheetPlacementsDetailed(gPortTight[0].sheets[0], {
    margin: SPortOpen.sheetMargin,
    clearance: SPortOpen.partClearance,
    origin: SPortOpen.cncSimulation.origin,
    clampAxis: gPortTight[0].clampAxis ?? "X",
    bitDiameter: SPortOpen.bitDiameter,
  });
  assert.equal(auditPortT.isValid, true);
  for (const w of auditPortT.tightMarginByIndex.values()) {
    assert.ok(w.edgeClearanceMm.bottom >= 2.5 - 0.05 && w.edgeClearanceMm.top >= 2.5 - 0.05, `Expected >=2.5mm top/bottom, got B=${w.edgeClearanceMm.bottom} T=${w.edgeClearanceMm.top}`);
  }

  // 10c. Portrait 1220x2440 with grain-locked 1000x1216 backs respects grain lock (does NOT silently rotate)
  const gLocked = nestParts([mkBack("bg1", 1000, 1216, true), mkBack("bg2", 1000, 1216, true)], S4);
  assert.equal(gLocked[0].unplaced, 0);
  for (const sh of gLocked[0].sheets) {
    for (const p of sh.placed) {
      assert.equal(p.rotated, false, "Grain-locked back must not silently rotate");
    }
  }
  console.log("  PASS: multiple 1216mm tight backs pack onto 1 sheet (landscape + rotatable portrait) while respecting grain lock");
}

// 11. Normal parts that need 2 sheets at 4.01mm margin pack onto 1 sheet at >=2.5mm margin (sync + async)
async function testMinSheetFallback() {
  const { runNesting } = await import("../src/lib/nesting");
  const S4 = { ...S, sheetMargin: 4.01, bitDiameter: 4, partClearance: 4.01, grainLock: false, timeBudget: 1 };
  const mkSide = (id: string): Part => ({
    cabId: id,
    cabName: id,
    name: "Side panel",
    panelKey: "side-L",
    w: 605,
    h: 1200,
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
  });
  const syncGroups = nestParts([mkSide("s1"), mkSide("s2")], S4);
  assert.equal(syncGroups[0].unplaced, 0);
  assert.equal(syncGroups[0].sheets.length, 1, `Two 605x1200 parts must fit 1 sheet, got ${syncGroups[0].sheets.length}`);

  const mkWide = (id: string): Part => ({
    cabId: id,
    cabName: id,
    name: "Wide panel",
    panelKey: "top",
    w: 605,
    h: 2400,
    qty: 1,
    material: "plywood",
    thickness: 18,
    band: {},
    holes: [],
    grooves: [],
    shape: "rect",
    outline: [],
    grain: true,
    noRotate: true,
    note: "",
  });
  // 605 + 4.01 + 605 = 1214.01 > 1211.98 (4.01mm margin), <= 1215 (2.5mm margin)!
  const syncTight = nestParts([mkWide("w1"), mkWide("w2")], S4);
  assert.equal(syncTight[0].unplaced, 0);
  assert.equal(syncTight[0].sheets.length, 1, `Two 605x2400 parts must use >=2.5mm margin to fit 1 sheet, got ${syncTight[0].sheets.length}`);
  assert.equal(syncTight[0].sheets[0].minSheetMarginFallback, true);
  const auditSync = auditSheetPlacementsDetailed(syncTight[0].sheets[0], {
    margin: S4.sheetMargin,
    clearance: S4.partClearance,
    origin: S4.cncSimulation.origin,
    clampAxis: syncTight[0].clampAxis ?? "X",
    bitDiameter: S4.bitDiameter,
  });
  assert.equal(auditSync.isValid, true, "Minimum-sheet >=2.5mm layout must stay valid");
  assert.equal(auditSync.totalConflicts, 0);
  for (const w of auditSync.tightMarginByIndex.values()) {
    assert.ok(w.minClearanceMm >= 2.5 - 0.05, `Non-back part must keep >=2.5mm margin, got ${w.minClearanceMm}`);
  }
  const gcodeRes = generateCncSheetProgram(
    syncTight[0].sheets[0],
    S4.machineProfiles[0],
    {
      stockWidth: syncTight[0].sheets[0].sheetW,
      stockHeight: syncTight[0].sheets[0].sheetH,
      stockThickness: syncTight[0].sheets[0].thickness,
      origin: "bottom-left",
      safeZ: 70,
      clamps: [],
    },
    {
      sheetMargin: S4.sheetMargin,
      grooveDepth: 4,
      materialZZero: "bottom",
    },
    0,
  );
  assert.equal(gcodeRes.issues.length, 0, `Expected 0 G-code issues on >=2.5mm min-sheet layout, got: ${gcodeRes.issues.join(" | ")}`);

  const asyncTight = await runNesting([mkWide("w1"), mkWide("w2")], S4, () => {}, () => false);
  assert.equal(asyncTight[0].unplaced, 0);
  assert.equal(asyncTight[0].sheets.length, 1, `Async runNesting must also fit two 605x2400 parts onto 1 sheet, got ${asyncTight[0].sheets.length}`);

  // Also test sheetMargin=2.5 explicit, fixed Ø6/6.01, 2x 1216x1215 @ Ø6/6.01, and 3x 1216x800 backs
  const { resolveSheetCutParams } = await import("../src/lib/nesting");
  const S25 = { ...S4, sheetMargin: 2.5 };
  const g25 = nestParts([mkWide("w25a"), mkWide("w25b")], S25);
  assert.equal(g25[0].sheets.length, 1, `Explicit sheetMargin=2.5 must fit two 605x2400 parts onto 1 sheet, got ${g25[0].sheets.length}`);
  const cp25 = resolveSheetCutParams(g25[0].sheets[0], S25);
  assert.equal(auditSheetPlacementsDetailed(g25[0].sheets[0], { margin: S25.sheetMargin, clearance: cp25.gapMm, origin: "bottom-left", clampAxis: g25[0].clampAxis ?? "X", bitDiameter: cp25.bitMm }).isValid, true);

  const S6 = { ...S, sheetMargin: 6.01, bitDiameter: 6, partClearance: 6.01, grainLock: false, timeBudget: 1 };
  const g6 = nestParts([mkWide("w6a"), mkWide("w6b")], S6);
  assert.equal(g6[0].sheets.length, 1, `Ø6/6.01 must relax to Ø4/4.01 at >=2.5mm to keep two 605x2400 parts on 1 sheet, got ${g6[0].sheets.length}`);
  const cp6 = resolveSheetCutParams(g6[0].sheets[0], S6);
  assert.equal(cp6.bitMm, 4);
  assert.equal(auditSheetPlacementsDetailed(g6[0].sheets[0], { margin: S6.sheetMargin, clearance: cp6.gapMm, origin: "bottom-left", clampAxis: g6[0].clampAxis ?? "X", bitDiameter: cp6.bitMm }).isValid, true);

  const mkBack = (id: string, w: number, h: number): Part => ({
    cabId: id, cabName: id, name: "Back", panelKey: "back", w, h, qty: 1,
    material: "back", thickness: 6, band: {}, holes: [], grooves: [],
    shape: "rect", outline: [], grain: false, noRotate: false, note: "",
  });
  const gB2 = nestParts([mkBack("b6a", 1216, 1215), mkBack("b6b", 1216, 1215)], S6);
  assert.equal(gB2[0].sheets.length, 1, `Two 1216x1215 backs at Ø6/6.01 MUST share 1 sheet, got ${gB2[0].sheets.length}`);
  const cpB2 = resolveSheetCutParams(gB2[0].sheets[0], S6);
  assert.equal(cpB2.bitMm, 4);
  assert.equal(auditSheetPlacementsDetailed(gB2[0].sheets[0], { margin: S6.sheetMargin, clearance: cpB2.gapMm, origin: "bottom-left", clampAxis: gB2[0].clampAxis ?? "X", bitDiameter: cpB2.bitMm }).isValid, true);

  const gB3 = await runNesting([mkBack("b8a", 1216, 800), mkBack("b8b", 1216, 800), mkBack("b8c", 1216, 800)], S4, () => {}, () => false);
  assert.equal(gB3[0].sheets.length, 1, `Three 1216x800 backs MUST share 1 sheet, got ${gB3[0].sheets.length}`);
  const cpB3 = resolveSheetCutParams(gB3[0].sheets[0], S4);
  assert.equal(auditSheetPlacementsDetailed(gB3[0].sheets[0], { margin: S4.sheetMargin, clearance: cpB3.gapMm, origin: "bottom-left", clampAxis: gB3[0].clampAxis ?? "X", bitDiameter: cpB3.bitMm }).isValid, true);

  console.log("  PASS: sync & async nesting use >=2.5mm margin to minimize sheet count (2 -> 1) cleanly across Ø4, 2.5mm, and Ø6 settings");

  // 12. Non-back part dropping below 2.5mm stays BLOCKED RED even on minSheetMarginFallback sheet
  const fakeBelow25 = {
    index: 0,
    key: "plywood@18@def",
    material: "plywood" as const,
    matId: null,
    thickness: 18,
    sheetW: 1220,
    sheetH: 2440,
    minSheetMarginFallback: true,
    placed: [{ part: { ...mkWide("bad"), w: 1216 }, x: -2.01, y: 0, w: 1216, h: 2400, rotated: false }],
    offcuts: [],
    util: 0.98,
    usedArea: 1216 * 2400,
    strategy: "manual",
  };
  const auditBad = auditSheetPlacementsDetailed(fakeBelow25, {
    margin: 4.01,
    clearance: 4.01,
    origin: "bottom-left",
    clampAxis: "X",
    bitDiameter: 4,
  });
  assert.equal(auditBad.isValid, false, "Non-back part below 2.5mm MUST stay blocked red");
  console.log("  PASS: non-back part below 2.5mm stays blocked red");

  // 13. Full 4-stage rule (4mm -> 6mm -> tie=6mm -> per-sheet 6mm upgrade) in sync + async
  const { applyManualSheetCutBit } = await import("../src/lib/nesting");
  const SAuto = {
    ...S,
    sheetMargin: 4.01,
    bitDiameter: 4,
    partClearance: 4.01,
    grainLock: true,
    timeBudget: 1,
    cncSimulation: { ...S.cncSimulation, cutBitMode: "auto-from-gap" as const },
  };
  const mk604 = (id: string): Part => ({ ...mkWide(id), w: 604, h: 2400 });
  // 604 + 6.01 + 604 = 1214.01 <= 1215 -> Ø6mm matches Ø4mm at 1 sheet using ~2.99mm outer margin (>=2.5mm)!
  const sync604 = nestParts([mk604("a1"), mk604("a2")], SAuto);
  const async604 = await runNesting([mk604("a1"), mk604("a2")], SAuto, () => {}, () => false);
  for (const [label, gs] of [["sync", sync604], ["async", async604]] as const) {
    assert.equal(gs[0].sheets.length, 1, `${label} 2x 604x2400 must fit 1 sheet`);
    assert.equal(gs[0].sheets[0].recommendedCutBitMm, 6, `${label} 2x 604x2400 must pick Ø6mm on 1-sheet tie using >=2.5mm outer margin`);
    const cp = resolveSheetCutParams(gs[0].sheets[0], SAuto);
    assert.equal(cp.bitMm, 6);
    assert.equal(cp.gapMm, 6.01);
    const au = auditSheetPlacementsDetailed(gs[0].sheets[0], { margin: SAuto.sheetMargin, clearance: cp.gapMm, origin: "bottom-left", clampAxis: gs[0].clampAxis ?? "X", bitDiameter: cp.bitMm });
    assert.equal(au.isValid, true, `${label} Ø6mm at >=2.5mm outer margin must remain valid`);
    assert.equal(au.hasTightMarginWarning, true, `${label} Ø6mm at <4.01mm outer margin must show amber warning`);
    const gcode604 = generateCncSheetProgram(gs[0].sheets[0], SAuto.machineProfiles[0], { stockWidth: 1220, stockHeight: 2440, stockThickness: 18, origin: "bottom-left", safeZ: 70, clamps: [] }, { sheetMargin: SAuto.sheetMargin, grooveDepth: 4, materialZZero: "bottom" }, 0);
    assert.equal(gcode604.issues.length, 0, `${label} Ø6mm G-code must pass cleanly, got: ${gcode604.issues.join(" | ")}`);
  }

  // 2x 605x2400: 605 + 6.01 + 605 = 1216.01 > 1215 -> Ø6mm needs 2 sheets, so Ø4mm wins at 1 sheet!
  const sync605 = nestParts([mkWide("b1"), mkWide("b2")], SAuto);
  const async605 = await runNesting([mkWide("b1"), mkWide("b2")], SAuto, () => {}, () => false);
  assert.equal(sync605[0].sheets.length, 1);
  assert.equal(sync605[0].sheets[0].recommendedCutBitMm, 4, "sync 2x 605x2400 must stay Ø4mm");
  assert.equal(async605[0].sheets.length, 1);
  assert.equal(async605[0].sheets[0].recommendedCutBitMm, 4, "async 2x 605x2400 must stay Ø4mm");

  // Mixed 2-sheet group: two 605x2400 (must share Sheet 1 on Ø4mm) + one 700x2400 (alone on Sheet 2 -> upgrades to Ø6mm)!
  const roomyAlone: Part = { ...mkWide("roomy"), w: 700, h: 2400 };
  const mixedSync = nestParts([mkWide("m1"), mkWide("m2"), roomyAlone], SAuto);
  const mixedAsync = await runNesting([mkWide("m1"), mkWide("m2"), roomyAlone], SAuto, () => {}, () => false);
  for (const [label, gs] of [["sync", mixedSync], ["async", mixedAsync]] as const) {
    assert.equal(gs[0].sheets.length, 2, `${label} mixed group must stay at 2 sheets`);
    const bits = gs[0].sheets.map((s) => s.recommendedCutBitMm).sort();
    assert.deepEqual(bits, [4, 6], `${label} mixed group must keep tight sheet on Ø4mm and upgrade roomy sheet to Ø6mm, got ${bits.join(",")}`);
  }

  // Exempt oversized back (1216x2000) stays locked on Ø4mm even in auto6mm, and rejects manual Ø6mm switch
  const exemptBack: Part = { ...mkBack("ex1", 1216, 2000), grain: true, noRotate: true };
  const exSync = nestParts([exemptBack], SAuto);
  assert.equal(exSync[0].sheets.length, 1);
  assert.equal(exSync[0].sheets[0].recommendedCutBitMm, 4, "Exempt 1216mm back must stay on Ø4mm");
  const manualFlip = applyManualSheetCutBit(exSync[0].sheets[0], 6, SAuto);
  assert.equal(manualFlip.ok, false, "Manual switch of exempt 1216mm back to Ø6mm must be rejected");
  console.log("  PASS: full 4-stage pipeline (4mm -> 6mm -> tie=6mm -> per-sheet 6mm upgrade) verified in sync & async");

  // 14. Specific-sheet rule: if outer margin < 2.5mm on ANY sheet (back or non-back, 1-part or multi-part,
  //     auto-from-gap or fixed Ø6mm), that specific sheet MUST use Ø4mm instead of Ø6mm.
  {
    const { ensureSheetBitMeta: ensureMeta } = await import("../src/lib/nesting");
    const SFixed6 = {
      ...S,
      sheetMargin: 4.01,
      bitDiameter: 6,
      partClearance: 6.01,
      cncSimulation: { ...S.cncSimulation, cutBitMode: "fixed" as const },
    };
    const mkAny = (id: string, w: number, h: number): Part => ({
      cabId: id,
      cabName: id,
      name: `Side ${id}`,
      w,
      h,
      qty: 1,
      material: "mdf",
      thickness: 18,
      band: {},
      holes: [],
      grooves: [],
      shape: "rect",
      outline: [],
      grain: true,
      noRotate: true,
      note: "",
    });
    const singleBelow25 = {
      material: "mdf" as const,
      thickness: 18,
      index: 0,
      sheetW: 1220,
      sheetH: 2440,
      recommendedCutBitMm: 6 as const,
      effectiveGapMm: 6.01,
      effectiveMarginMm: 6.01,
      placed: [{ part: mkAny("s1", 1216, 2000), x: -2.01, y: 10, w: 1216, h: 2000, rotated: false, instanceKey: "s1" }],
      offcuts: [],
      util: 0.8,
      usedArea: 1216 * 2000,
    };
    assert.equal(resolveSheetCutParams(singleBelow25, SAuto).bitMm, 4, "1-part sheet <2.5mm margin must resolve to Ø4mm in auto mode");
    assert.equal(resolveSheetCutParams({ ...singleBelow25, recommendedCutBitMm: undefined }, SFixed6).bitMm, 4, "1-part untagged sheet <2.5mm margin must resolve to Ø4mm even in fixed Ø6mm mode");
    ensureMeta(singleBelow25, SAuto);
    assert.equal(singleBelow25.recommendedCutBitMm, 4, "ensureSheetBitMeta must downgrade stale Ø6mm 1-part sheet <2.5mm margin to Ø4mm");

    const singleUntaggedBelow25 = {
      ...singleBelow25,
      recommendedCutBitMm: undefined,
      effectiveGapMm: undefined,
      effectiveMarginMm: undefined,
      bitDecisionReason: undefined,
    };
    ensureMeta(singleUntaggedBelow25, SFixed6);
    assert.equal(singleUntaggedBelow25.recommendedCutBitMm, 4, "ensureSheetBitMeta must tag untagged 1-part sheet <2.5mm margin as Ø4mm");

    const twoBelow25 = {
      ...singleBelow25,
      recommendedCutBitMm: 6 as const,
      placed: [
        { part: mkAny("p1", 605, 2000), x: -2.01, y: 10, w: 605, h: 2000, rotated: false, instanceKey: "p1" },
        { part: mkAny("p2", 605, 2000), x: 609.0, y: 10, w: 605, h: 2000, rotated: false, instanceKey: "p2" },
      ],
    };
    assert.equal(resolveSheetCutParams(twoBelow25, SAuto).bitMm, 4, "2-part sheet with 6.01mm gap and 2mm margin must use Ø4mm");
    assert.equal(resolveSheetCutParams({ ...twoBelow25, minSheetMarginFallback: true }, SFixed6).bitMm, 4, "2-part fallback sheet <2.5mm margin must use Ø4mm even outside auto-from-gap");
    ensureMeta(twoBelow25, SAuto);
    assert.equal(twoBelow25.recommendedCutBitMm, 4, "ensureSheetBitMeta must downgrade 2-part sheet <2.5mm margin to Ø4mm");

    const exact25 = {
      ...twoBelow25,
      recommendedCutBitMm: 6 as const,
      minSheetMarginFallback: true,
      placed: [
        { part: mkAny("e1", 604.4, 2000), x: -1.51, y: 10, w: 604.4, h: 2000, rotated: false, instanceKey: "e1" },
        { part: mkAny("e2", 604.4, 2000), x: 608.9, y: 10, w: 604.4, h: 2000, rotated: false, instanceKey: "e2" },
      ],
    };
    assert.equal(resolveSheetCutParams(exact25, SAuto).bitMm, 6, "2-part sheet with 6.01mm gap and >=2.5mm margin stays Ø6mm");
    console.log("  PASS: any specific sheet with outer margin <2.5mm strictly uses Ø4mm instead of Ø6mm");
  }

  // 15. Manual 6 -> 4 switch physically tightens part gaps & outer edge margins to fit Ø4mm (4.01mm),
  //     maximizes X/Y shift slack, keeps tool assignments (محمد T4 / عزات T4), and refreshes offcuts cleanly.
  {
    const {
      measureSheetMinPartGapMm,
      measureSheetMinEdgeMarginMm,
      computeSheetShiftSlack,
      verifySheetConservation,
    } = await import("../src/lib/nesting");
    const { createQarnawi20ToolPreset, createIzzat12ToolPreset } = await import("../src/lib/atcTools");
    const mkP = (id: string, w: number, h: number): Part => ({
      cabId: id,
      cabName: id,
      name: `Panel ${id}`,
      w,
      h,
      qty: 1,
      material: "mdf",
      thickness: 18,
      band: {},
      holes: [],
      grooves: [],
      shape: "rect",
      outline: [],
      grain: true,
      noRotate: true,
      note: "",
    });
    const baseSettingsForProfile = (profileId: string, preset: ReturnType<typeof createQarnawi20ToolPreset>, margin: number) => ({
      ...S,
      sheetMargin: margin,
      bitDiameter: 6,
      partClearance: 6.01,
      cncSimulation: {
        ...S.cncSimulation,
        cutBitMode: "auto-from-gap" as const,
      },
      activeMachineProfileId: profileId,
      machineProfiles: [preset],
    });
    const qarnawiS6 = baseSettingsForProfile("syntec-qarnawi-20", createQarnawi20ToolPreset(), 6.01);
    const izzatS4Base = baseSettingsForProfile("syntec-izzat-12", createIzzat12ToolPreset(), 4.01);

    // 15a. Multi-part 2x2 grid spaced at 6.01mm gap and 6.01mm outer margin
    const multi6 = {
      material: "mdf" as const,
      thickness: 18,
      index: 0,
      sheetW: 1220,
      sheetH: 2440,
      recommendedCutBitMm: 6 as const,
      effectiveGapMm: 6.01,
      effectiveMarginMm: 6.01,
      placed: [
        { part: mkP("a", 500, 900), x: 0, y: 0, w: 500, h: 900, rotated: false, instanceKey: "a" },
        { part: mkP("b", 500, 900), x: 506.01, y: 0, w: 500, h: 900, rotated: false, instanceKey: "b" },
        { part: mkP("c", 500, 900), x: 0, y: 906.01, w: 500, h: 900, rotated: false, instanceKey: "c" },
        { part: mkP("d", 500, 900), x: 506.01, y: 906.01, w: 500, h: 900, rotated: false, instanceKey: "d" },
      ],
      offcuts: [{ x: 1012.02, y: 0, w: 195, h: 2420 }],
      util: 0.6,
      usedArea: 4 * 500 * 900,
    };
    const slackBefore = computeSheetShiftSlack(multi6, qarnawiS6);
    const flippedQ = applyManualSheetCutBit(multi6, 4, qarnawiS6);
    assert.equal(flippedQ.ok, true, "Multi-part 6 -> 4 switch must succeed (Qarnawi)");
    assert.equal(flippedQ.sheet.recommendedCutBitMm, 4);
    assert.equal(flippedQ.sheet.assignedCutToolNumber, 4, "محمد (Qarnawi) must use T4 for Ø4mm");
    assert.equal(verifySheetConservation(multi6.placed, flippedQ.sheet.placed), true, "Conservation must hold");
    const gapQ = measureSheetMinPartGapMm(flippedQ.sheet.placed);
    const edgeQ = measureSheetMinEdgeMarginMm(flippedQ.sheet, 6.01);
    const slackAfter = computeSheetShiftSlack(flippedQ.sheet, qarnawiS6);
    assert.ok(gapQ !== null && gapQ >= 4.00 && gapQ <= 4.05, `Expected physical part gap ~4.01mm after 6->4, got ${gapQ}`);
    assert.ok(edgeQ !== null && edgeQ >= 6.95 && edgeQ <= 7.10, `Expected outer edge margin to INCREASE from 6.01 -> ~7.01mm after 6->4, got ${edgeQ}`);
    assert.ok(slackAfter.slackRight > slackBefore.slackRight + 2.5, `Expected right shift slack to grow by >2.5mm (${slackBefore.slackRight} -> ${slackAfter.slackRight})`);
    assert.ok(slackAfter.slackTop > slackBefore.slackTop + 2.5, `Expected top shift slack to grow by >2.5mm (${slackBefore.slackTop} -> ${slackAfter.slackTop})`);
    // Verify no offcut overlaps any placed part
    for (const o of flippedQ.sheet.offcuts) {
      for (const p of flippedQ.sheet.placed) {
        const overlaps = o.x < p.x + p.w - 0.01 && o.x + o.w > p.x + 0.01 && o.y < p.y + p.h - 0.01 && o.y + o.h > p.y + 0.01;
        assert.equal(overlaps, false, "Offcut must not overlap any placed part after 6->4 compaction");
      }
    }

    // Same sheet with baseMargin = 4.01 and Izzat profile (T4)
    const multi6On4Base = {
      ...multi6,
      placed: multi6.placed.map((p) => ({ ...p, x: p.x + 2, y: p.y + 2 })),
    };
    const flippedI = applyManualSheetCutBit(multi6On4Base, 4, izzatS4Base);
    assert.equal(flippedI.ok, true);
    assert.equal(flippedI.sheet.assignedCutToolNumber, 4, "عزات (Izzat) must use T4 for Ø4mm");
    const gapI = measureSheetMinPartGapMm(flippedI.sheet.placed);
    const edgeI = measureSheetMinEdgeMarginMm(flippedI.sheet, 4.01);
    assert.ok(gapI !== null && gapI >= 4.00 && gapI <= 4.05, `Expected physical gap ~4.01mm (4.01 base), got ${gapI}`);
    assert.ok(edgeI !== null && edgeI >= 6.95 && edgeI <= 7.10, `Expected outer edge to INCREASE from 6.01 -> ~7.01mm (4.01 base), got ${edgeI}`);

    // 15a-exact. User scenario: full 2x3 sheet with Edge X 10.0 / Edge Y 7.0 on Ø6mm ->
    //            switching to Ø4mm saves 2mm in X (1 gap) and 4mm in Y (2 gaps), so Edge X increases 10 -> 11 and Edge Y increases 7 -> 9!
    const qarnawiS10 = baseSettingsForProfile("syntec-qarnawi-20", createQarnawi20ToolPreset(), 4.01);
    const wCol = 596.995; // 10 + 596.995 + 6.01 + 596.995 + 10 = 1220.00
    const hRow = 804.66;  // 7 + 804.66 + 6.01 + 804.66 + 6.01 + 804.66 + 7 = 2440.00
    const base4 = 4.01;
    const x10y7Sheet = {
      ...multi6,
      effectiveMarginMm: 4.01,
      placed: [
        { part: mkP("g00", wCol, hRow), x: 10 - base4, y: 7 - base4, w: wCol, h: hRow, rotated: false, instanceKey: "g00" },
        { part: mkP("g10", wCol, hRow), x: 10 + wCol + 6.01 - base4, y: 7 - base4, w: wCol, h: hRow, rotated: false, instanceKey: "g10" },
        { part: mkP("g01", wCol, hRow), x: 10 - base4, y: 7 + hRow + 6.01 - base4, w: wCol, h: hRow, rotated: false, instanceKey: "g01" },
        { part: mkP("g11", wCol, hRow), x: 10 + wCol + 6.01 - base4, y: 7 + hRow + 6.01 - base4, w: wCol, h: hRow, rotated: false, instanceKey: "g11" },
        { part: mkP("g02", wCol, hRow), x: 10 - base4, y: 7 + 2 * (hRow + 6.01) - base4, w: wCol, h: hRow, rotated: false, instanceKey: "g02" },
        { part: mkP("g12", wCol, hRow), x: 10 + wCol + 6.01 - base4, y: 7 + 2 * (hRow + 6.01) - base4, w: wCol, h: hRow, rotated: false, instanceKey: "g12" },
      ],
      offcuts: [],
    };
    const beforeXY = computeSheetShiftSlack(x10y7Sheet, qarnawiS10);
    assert.ok(Math.abs(Math.min(beforeXY.minLeft, beforeXY.minRight) - 10) < 0.05, "Precondition: Edge X = 10");
    assert.ok(Math.abs(Math.min(beforeXY.minBottom, beforeXY.minTop) - 7) < 0.05, "Precondition: Edge Y = 7");
    const flippedXY = applyManualSheetCutBit(x10y7Sheet, 4, qarnawiS10);
    assert.equal(flippedXY.ok, true);
    const afterXY = computeSheetShiftSlack(flippedXY.sheet, qarnawiS10);
    const gapXY = measureSheetMinPartGapMm(flippedXY.sheet.placed);
    const afterEdgeX = Math.min(afterXY.minLeft, afterXY.minRight);
    const afterEdgeY = Math.min(afterXY.minBottom, afterXY.minTop);
    assert.ok(gapXY !== null && gapXY >= 4.00 && gapXY <= 4.05, `X10/Y7 sheet 6->4 gap should be ~4.01mm, got ${gapXY}`);
    assert.ok(afterEdgeX >= 10.9 && afterEdgeX <= 11.1, `Edge X must INCREASE from 10 -> ~11mm (not drop to 4!), got ${afterEdgeX}`);
    assert.ok(afterEdgeY >= 8.9 && afterEdgeY <= 9.1, `Edge Y must INCREASE from 7 -> ~9mm (not drop to 4!), got ${afterEdgeY}`);

    // 15b. Tight sheet (2x604mm on 1220mm: 2.995mm edge, 6.01mm gap, 2.995mm right) -> gap 4.01mm, Edge X increases ~3.0 -> ~4.0mm!
    const tight6 = {
      ...multi6,
      effectiveMarginMm: 3.0,
      minSheetMarginFallback: true,
      placed: [
        { part: mkP("t1", 604, 2000), x: -3.015, y: 0, w: 604, h: 2000, rotated: false, instanceKey: "t1" },
        { part: mkP("t2", 604, 2000), x: 606.995, y: 0, w: 604, h: 2000, rotated: false, instanceKey: "t2" },
      ],
      offcuts: [],
    };
    const flippedTight = applyManualSheetCutBit(tight6, 4, qarnawiS6);
    assert.equal(flippedTight.ok, true);
    const gapT = measureSheetMinPartGapMm(flippedTight.sheet.placed);
    const edgeT = measureSheetMinEdgeMarginMm(flippedTight.sheet, 6.01);
    const slackT = computeSheetShiftSlack(flippedTight.sheet, qarnawiS6);
    assert.ok(gapT !== null && gapT >= 4.00 && gapT <= 4.05, `Tight sheet 6->4 gap should be ~4.01mm, got ${gapT}`);
    assert.ok(edgeT !== null && edgeT >= 3.9 && edgeT <= 4.05, `Tight sheet 6->4 Edge X should INCREASE from ~3.0 -> ~4.0mm, got ${edgeT}`);
    assert.ok(slackT.minLeft >= 3.9 && slackT.minRight >= 3.9, `Tight sheet 6->4 L/R margins should both be ~4.0mm, got L=${slackT.minLeft} R=${slackT.minRight}`);

    // 15c. 1-part sheet at (6.01, 6.01) keeps its outer edge at (6.01, 6.01) (never drops to 4.01!) while Shift slack grows +2.0mm
    const single6 = {
      ...multi6,
      placed: [{ part: mkP("one", 1000, 2000), x: 0, y: 0, w: 1000, h: 2000, rotated: false, instanceKey: "one" }],
      offcuts: [],
    };
    const singleBefore = computeSheetShiftSlack(single6, qarnawiS6);
    const flippedOne = applyManualSheetCutBit(single6, 4, qarnawiS6);
    assert.equal(flippedOne.ok, true);
    const singleAfter = computeSheetShiftSlack(flippedOne.sheet, qarnawiS6);
    assert.ok(Math.abs(singleAfter.minLeft - 6.01) < 0.05 && Math.abs(singleAfter.minBottom - 6.01) < 0.05, `1-part 6->4 should preserve (6.01,6.01), got (${singleAfter.minLeft},${singleAfter.minBottom})`);
    assert.ok(Math.abs((singleAfter.slackRight - singleBefore.slackRight) - 2.0) < 0.05, `1-part right shift slack should grow by +2.0mm, got ${singleBefore.slackRight} -> ${singleAfter.slackRight}`);
    assert.ok(Math.abs((singleAfter.slackTop - singleBefore.slackTop) - 2.0) < 0.05, `1-part top shift slack should grow by +2.0mm, got ${singleBefore.slackTop} -> ${singleAfter.slackTop}`);

    // 15d. Exempt oversized back (1216mm) stays intact on Ø4mm without error
    const exemptBack: Part = { ...mkBack("ex2", 1216, 2000), grain: true, noRotate: true };
    const exemptSheet = {
      ...multi6,
      recommendedCutBitMm: 4 as const,
      placed: [{ part: exemptBack, x: -4.01, y: 0, w: 1216, h: 2000, rotated: false, instanceKey: "ex2" }],
      offcuts: [],
    };
    const flippedExempt = applyManualSheetCutBit(exemptSheet, 4, qarnawiS6);
    assert.equal(flippedExempt.ok, true);
    assert.equal(flippedExempt.sheet.placed.length, 1);
    assert.equal(flippedExempt.sheet.placed[0].x, -4.01, "Exempt oversized back position must remain untouched");
    console.log("  PASS: manual 6->4 tightens gaps to 4.01mm and uses saved space to INCREASE Edge X / Edge Y (incl. X10/Y7 -> X11/Y9)");
  }

  // 16. Back veneer zero-margin pairing (non-Izzat Ø4mm fallback): 2×608mm side-by-side on 1220mm sheet with 4mm gap & Ø4mm bit (no outer edge margin)
  {
    const { createQarnawi20ToolPreset } = await import("../src/lib/atcTools");
    const mkBack608 = (id: string, w: number, h: number): Part => ({
      cabId: id,
      cabName: id,
      name: `Back ${id}`,
      panelKey: "back",
      w,
      h,
      qty: 1,
      material: "back",
      thickness: 5,
      band: {},
      holes: [],
      grooves: [],
      shape: "rect",
      outline: [],
      grain: false,
      noRotate: false,
      note: "",
    });
    const qarnawiNoT1 = (() => {
      const base = createQarnawi20ToolPreset();
      return { ...base, tools: base.tools.map((t) => (t.toolNumber === 1 ? { ...t, enabled: false } : t)) };
    })();
    const S4Back = {
      ...DEFAULT_SETTINGS,
      sheetW: 1220,
      sheetH: 2440,
      sheetMargin: 4.01,
      bitDiameter: 4,
      partClearance: 4.01,
      grainLock: false,
      activeMachineProfileId: "syntec-qarnawi-20",
      machineProfiles: [qarnawiNoT1],
      cncSimulation: {
        ...DEFAULT_SETTINGS.cncSimulation,
        cutBitMode: "auto-from-gap" as const,
      },
    };
    const twoBacks = [mkBack608("b1", 608, 2400), mkBack608("b2", 608, 2400)];
    const g2 = nestParts(twoBacks, S4Back).filter((g) => g.material === "back");
    assert.equal(g2.length, 1);
    assert.equal(g2[0].sheets.length, 1, `Two 608×2400 back veneer panels MUST fit on 1×(1220×2440) sheet with 0mm margin & 4mm gap, got ${g2[0].sheets.length}`);
    const sh2 = g2[0].sheets[0];
    assert.equal(sh2.zeroMarginBackPair, true, "sheet flagged zeroMarginBackPair");
    assert.equal(sh2.recommendedCutBitMm, 4, "paired sheet uses Ø4mm bit on non-Izzat profile");
    assert.equal(sh2.effectiveMarginMm, 0, "paired sheet uses 0mm outer edge margin");
    assert.equal(sh2.effectiveGapMm, 4, "paired sheet uses exact 4mm gap between 608mm parts");
    const sortedX = [...sh2.placed].sort((a, b) => a.x - b.x);
    assert.equal(Math.round((S4Back.sheetMargin + sortedX[0].x) * 100) / 100, 0, "left part flush at raw X=0");
    assert.equal(Math.round((S4Back.sheetMargin + sortedX[1].x + sortedX[1].w) * 100) / 100, 1220, "right part flush at raw X=1220");
    assert.equal(Math.round((sortedX[1].x - (sortedX[0].x + sortedX[0].w)) * 100) / 100, 4, "exact 4.00mm gap between paired 608mm backs");

    const audit2 = auditSheetPlacementsDetailed(sh2, {
      margin: S4Back.sheetMargin,
      clearance: S4Back.partClearance,
      bitDiameter: 4,
      origin: "bottom-left",
      clampAxis: "X",
    });
    assert.equal(audit2.isValid, true, `paired 608mm back sheet must be valid (no blocking red error), got ${audit2.totalConflicts} conflicts`);
    assert.equal(audit2.collidingIndices.size, 0, "paired 608mm backs with 4mm gap must NOT flag collision");
    assert.equal(audit2.hasTightMarginWarning, true, "paired 608mm backs must show amber tight-margin warning");

    const profile4 = S4Back.machineProfiles[0];
    const gcode2 = generateCncSheetProgram(
      sh2,
      profile4,
      {
        stockWidth: sh2.sheetW,
        stockHeight: sh2.sheetH,
        stockThickness: sh2.thickness,
        origin: "bottom-left",
        safeZ: 70,
        clamps: [],
      },
      {
        sheetMargin: S4Back.sheetMargin,
        grooveDepth: 4,
        materialZZero: "bottom",
        toolOverrides: { cut: { diameter: 4, toolNumber: 4 } },
      },
      0,
    );
    assert.equal(gcode2.issues.length, 0, `Expected 0 G-code issues for paired 608mm backs with Ø4mm bit, got: ${gcode2.issues.join(" | ")}`);
    assert.ok(gcode2.program.length > 0, "Expected non-empty G-code program");

    // 4×608×1200 back veneer panels stack in 2 pairs on 1 single 1220×2440 sheet!
    const fourBacks = [
      mkBack608("f1", 608, 1200),
      mkBack608("f2", 608, 1200),
      mkBack608("f3", 608, 1200),
      mkBack608("f4", 608, 1200),
    ];
    const g4 = nestParts(fourBacks, S4Back).filter((g) => g.material === "back");
    assert.equal(g4[0].sheets.length, 1, `Four 608×1200 back veneer panels MUST fit on 1×(1220×2440) sheet, got ${g4[0].sheets.length}`);

    // Also works when global settings use Ø6mm/6.01mm gap if the active profile has a Ø4mm tool (auto-from-gap)!
    const S6Auto = {
      ...DEFAULT_SETTINGS,
      sheetW: 1220,
      sheetH: 2440,
      sheetMargin: 6.01,
      bitDiameter: 6,
      partClearance: 6.01,
      grainLock: false,
      activeMachineProfileId: "syntec-qarnawi-20",
      machineProfiles: [qarnawiNoT1],
      cncSimulation: {
        ...DEFAULT_SETTINGS.cncSimulation,
        cutBitMode: "auto-from-gap" as const,
      },
    };
    const g6 = nestParts(twoBacks, S6Auto).filter((g) => g.material === "back");
    assert.equal(g6[0].sheets.length, 1, `Two 608×2400 backs with global Ø6mm + Ø4mm profile tool MUST pack on 1 sheet using Ø4mm`);
    assert.equal(g6[0].sheets[0].recommendedCutBitMm, 4);
    assert.equal(g6[0].sheets[0].effectiveGapMm, 4);
    assert.equal(g6[0].sheets[0].effectiveMarginMm, 0);

    console.log("  PASS: back veneer 2×608mm & 4×608mm pack onto 1 sheet with 0mm margin, 4mm gap & Ø4mm bit on non-Izzat profile");
  }

  // 17. Izzat T1 Ø3mm tight veneer back: preset, migration, 2×608mm (3mm gap + 0.5mm X/Y margin), normal T4 unchanged, Syntec G-code T1 F6000
  {
    const {
      createIzzat12ToolPreset,
      resolveJobTooling,
      applyJobToolingToProfile,
      IZZAT_MACHINE_PROFILE_ID,
    } = await import("../src/lib/atcTools");
    const { migrateSettings } = await import("../src/lib/defaults");

    // 17a. Preset check
    const izzatPreset = createIzzat12ToolPreset();
    const t1 = izzatPreset.tools.find((t) => t.toolNumber === 1)!;
    const t4 = izzatPreset.tools.find((t) => t.toolNumber === 4)!;
    assert.equal(t1.diameter, 3, "Izzat T1 must be Ø3mm");
    assert.equal(t1.feedRate, 6000, "Izzat T1 cut feed must be F6000");
    assert.equal(t1.plungeRate, 9000, "Izzat T1 plunge feed must be F9000");
    assert.equal(t1.enabled, true);
    assert.equal(t4.diameter, 4, "Izzat T4 must stay Ø4mm");
    assert.equal(t4.feedRate, 6000, "Izzat T4 cut feed must stay unchanged (DEFAULT_4MM_FEED_RATE = F6000)");
    assert.equal(t4.plungeRate, 9000, "Izzat T4 plunge feed must stay unchanged (F9000)");

    // 17b. Legacy saved profile migration upgrades placeholder T1 Ø6mm once
    const legacyIzzat = {
      ...izzatPreset,
      izzatT1Back3mmMigratedV1: undefined,
      tools: izzatPreset.tools.map((tool) =>
        tool.toolNumber === 1
          ? {
              ...tool,
              toolId: "TL-01-COMP6",
              name: "T1 Compression Ø6mm",
              toolShape: "compression" as const,
              diameter: 6,
              feedRate: 12000,
              plungeRate: 9000,
            }
          : tool,
      ),
    };
    const migratedSettings = migrateSettings({
      ...DEFAULT_SETTINGS,
      activeMachineProfileId: IZZAT_MACHINE_PROFILE_ID,
      machineProfiles: [legacyIzzat],
    });
    const migratedT1 = migratedSettings.machineProfiles[0].tools.find((t) => t.toolNumber === 1)!;
    assert.equal(migratedT1.diameter, 3, "Legacy placeholder Izzat T1 must auto-migrate to Ø3mm");
    assert.equal(migratedT1.feedRate, 6000);
    assert.equal(migratedT1.plungeRate, 9000);

    // Custom user-edited T1 is preserved after migration flag is set
    const customIzzat = {
      ...migratedSettings.machineProfiles[0],
      tools: migratedSettings.machineProfiles[0].tools.map((tool) =>
        tool.toolNumber === 1 ? { ...tool, diameter: 3, feedRate: 5200, plungeRate: 4800 } : tool,
      ),
    };
    const reNormalized = migrateSettings({
      ...DEFAULT_SETTINGS,
      activeMachineProfileId: IZZAT_MACHINE_PROFILE_ID,
      machineProfiles: [customIzzat],
    });
    const keptT1 = reNormalized.machineProfiles[0].tools.find((t) => t.toolNumber === 1)!;
    assert.equal(keptT1.feedRate, 5200, "Custom Izzat T1 feedRate must be preserved");

    // 17c. Tight 2×608×2400 back veneer sheet on Izzat packs onto 1 sheet with 3mm gap & 0.5mm X/Y margin
    const mkBackIzz = (id: string, w: number, h: number): Part => ({
      cabId: id,
      cabName: id,
      name: `Back ${id}`,
      panelKey: "back",
      w,
      h,
      qty: 1,
      material: "back",
      thickness: 5,
      band: {},
      holes: [],
      grooves: [],
      shape: "rect",
      outline: [],
      grain: false,
      noRotate: false,
      note: "",
    });
    const SIzz = {
      ...DEFAULT_SETTINGS,
      sheetW: 1220,
      sheetH: 2440,
      sheetMargin: 4.01,
      bitDiameter: 4,
      partClearance: 4.01,
      grainLock: false,
      activeMachineProfileId: IZZAT_MACHINE_PROFILE_ID,
      machineProfiles: [izzatPreset],
      cncSimulation: {
        ...DEFAULT_SETTINGS.cncSimulation,
        cutBitMode: "auto-from-gap" as const,
      },
    };
    const gTight = nestParts([mkBackIzz("i1", 608, 2400), mkBackIzz("i2", 608, 2400)], SIzz).filter((g) => g.material === "back");
    assert.equal(gTight.length, 1);
    assert.equal(gTight[0].sheets.length, 1, "Two 608×2400 veneer backs MUST pack onto 1 sheet on Izzat");
    const shT1 = gTight[0].sheets[0];
    assert.equal(shT1.zeroMarginBackPair, true);
    assert.equal(shT1.recommendedCutBitMm, 3, "Izzat tight back sheet must select Ø3mm");
    assert.equal(shT1.assignedCutToolNumber, 1, "Izzat tight back sheet must assign T1");
    assert.equal(shT1.effectiveGapMm, 3, "Izzat tight back sheet must use exact 3.0mm gap");
    assert.equal(shT1.effectiveMarginMm, 0.5, "Izzat tight back sheet must use 0.5mm X/Y margin");
    const sx = [...shT1.placed].sort((a, b) => a.x - b.x);
    assert.equal(Math.round((SIzz.sheetMargin + sx[0].x) * 100) / 100, 0.5, "left part at raw X=0.5mm");
    assert.equal(Math.round((SIzz.sheetMargin + sx[0].y) * 100) / 100, 0.5, "bottom edge at raw Y=0.5mm");
    assert.equal(Math.round((SIzz.sheetMargin + sx[1].x + sx[1].w) * 100) / 100, 1219.5, "right part at raw X=1219.5mm");
    assert.equal(Math.round((sx[1].x - (sx[0].x + sx[0].w)) * 100) / 100, 3, "exact 3.00mm gap between paired backs");

    const auditT1 = auditSheetPlacementsDetailed(shT1, {
      margin: SIzz.sheetMargin,
      clearance: 3,
      bitDiameter: 3,
      origin: "bottom-left",
      clampAxis: gTight[0].clampAxis ?? "X",
    });
    assert.equal(auditT1.isValid, true, `Izzat T1 tight back sheet must be valid, got ${auditT1.totalConflicts} conflicts`);
    assert.equal(auditT1.collidingIndices.size, 0, "exact 3.0mm gap must NOT flag collision on T1 tight back");
    assert.equal(auditT1.hasTightMarginWarning, true, "0.5mm margin must show amber tight-margin warning");

    // 17d. Tool resolution & Syntec G-code output emit T1 + F6000 cut/plunge with full outer contours
    const resolved = resolveJobTooling(izzatPreset, 3, "auto-from-gap", undefined, {
      stockThicknessMm: shT1.thickness,
      material: shT1.material,
    });
    assert.equal(resolved.cutTool?.toolNumber, 1, "resolveJobTooling must select T1 for 3mm gap");
    assert.equal(resolved.cutTool?.diameter, 3);
    const profT1 = applyJobToolingToProfile(izzatPreset, resolved)!;
    const gcodeT1 = generateCncSheetProgram(
      shT1,
      profT1,
      {
        stockWidth: shT1.sheetW,
        stockHeight: shT1.sheetH,
        stockThickness: shT1.thickness,
        origin: "bottom-left",
        safeZ: 70,
        clamps: [],
      },
      {
        sheetMargin: SIzz.sheetMargin,
        grooveDepth: 4,
        materialZZero: "bottom",
      },
      0,
    );
    assert.equal(gcodeT1.issues.length, 0, `Expected 0 G-code issues for Izzat T1 tight back sheet, got: ${gcodeT1.issues.join(" | ")}`);
    assert.ok(/\bT1\b/.test(gcodeT1.program), "Syntec G-code must call T1");
    assert.ok(/\bF6000\b/.test(gcodeT1.program), "Syntec G-code must emit F6000 for T1");

    // 17e. Normal back panels that fit normally stay on auto T4/T6 (never switched to T1)
    const gNormal = nestParts([mkBackIzz("n1", 500, 1000), mkBackIzz("n2", 500, 1000)], SIzz).filter((g) => g.material === "back");
    assert.equal(gNormal[0].sheets.length, 1);
    assert.notEqual(gNormal[0].sheets[0].recommendedCutBitMm, 3, "Normal back panels must NOT activate T1 Ø3mm fallback");
    assert.ok(
      gNormal[0].sheets[0].assignedCutToolNumber === 4 || gNormal[0].sheets[0].assignedCutToolNumber === 6,
      `Normal back panels stay on Izzat T4 or T6, got T${gNormal[0].sheets[0].assignedCutToolNumber}`,
    );

    console.log("  PASS: Izzat T1 Ø3mm tight veneer back (preset, migration, 3mm gap, 0.5mm X/Y margin, normal T4 kept, Syntec T1 F6000 G-code clean)");
  }

  console.log("ALL tight-margin back regression tests passed!");
}

testMinSheetFallback().catch((err) => {
  console.error(err);
  process.exit(1);
});

