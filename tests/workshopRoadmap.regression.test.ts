import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet } from "../src/lib/defaults";
import { appearanceSignature, normalizeHexColor, resolvePanelAppearance } from "../src/lib/colorResolve";
import { analyzeToolpathSafety } from "../src/lib/toolpathSafety";
import { buildUnifiedWorkshopAudit } from "../src/lib/workshopAudit";
import {
  applyBulkStage,
  autoFillMultiWallKitchen,
  autoFillWallCabinets,
  buildRoomLayoutPreset,
  clientQuoteExtendedHtml,
  computeCabinetShopRollups,
  computeQuotePricing,
  computeSheetShopRollups,
  computeWallFreeSpans,
  createQuoteRevision,
  estimateCncHoursFromSeconds,
  markSheetPendingCut,
  matchScannedPartEntry,
  operatorJobSheetHtml,
  shiftChecklistHtml,
  suggestSavedRemnantsForParts,
  type ShopPartEntry,
} from "../src/lib/workshopOps";
import { previewWorkshopPackManifest } from "../src/lib/workshopPack";
import { canonicalPartId } from "../src/lib/model";
import type { NestGroup } from "../src/lib/nesting";
import type { CncSimMove } from "../src/lib/gcode";
import { defaultRoomConfig } from "../src/lib/polyboard";
import { createLShapeRoom, createRectangularRoom, createUShapeRoom } from "../src/lib/roomPlanner";
import type { Part } from "../src/types";

const S = {
  ...DEFAULT_SETTINGS,
  plyMaterials: [
    ...DEFAULT_SETTINGS.plyMaterials,
    { id: "walnut-custom", name: "Walnut", color: "#5c4033", opacity: 1, solid: false },
  ],
};

// 1. Universal 3D Color Precedence
assert.equal(normalizeHexColor("#ABC"), "#aabbcc");
const cab = makeCabinet("base", 600, 720, 560, "Base 1", S);
cab.matId = "walnut-custom";
cab.roomFinishColor = "#224466";
cab.roomFinishScope = "all";
cab.panelOverrides = {
  "side-L": { finish: "oak" },
  "side-R": { matId: "walnut-custom", finish: "white" },
};

const leftResolved = resolvePanelAppearance(cab, S, "side-L", "carcass");
assert.equal(leftResolved.source, "panel-override");
assert.equal(leftResolved.color, "#a9805a");

const rightResolved = resolvePanelAppearance(cab, S, "side-R", "carcass");
assert.equal(rightResolved.source, "panel-override");
assert.equal(rightResolved.color, "#5c4033");

const topResolved = resolvePanelAppearance(cab, S, "top", "carcass");
assert.equal(topResolved.source, "cabinet-finish");
assert.equal(topResolved.color, "#224466");

const frontsOnlyCab = { ...cab, roomFinishScope: "fronts" as const, panelOverrides: {} };
assert.equal(resolvePanelAppearance(frontsOnlyCab, S, "door", "front").color, "#224466");
assert.equal(resolvePanelAppearance(frontsOnlyCab, S, "top", "carcass").color, "#5c4033");

const defaultCab = makeCabinet("base", 600, 720, 560, "Default Cab", S);
const globalSettings = { ...S, colorPlywood: "#112233" };
assert.equal(resolvePanelAppearance(defaultCab, globalSettings, "top", "carcass").color, "#112233");
assert.notEqual(
  appearanceSignature(S, [defaultCab], "finish"),
  appearanceSignature(globalSettings, [defaultCab], "finish"),
);

// 2. 3D CNC Toolpath Safety Analyzer
const moves: CncSimMove[] = [
  { lineNumber: 1, kind: "rapid", operationKind: "profile", operationId: "op1", toolNumber: 1, toolDiameter: 6, passNumber: 1, totalPasses: 1, from: [100, 100, 0.5], to: [500, 500, 0.5], feedRate: 12000, distanceMm: 565 },
  { lineNumber: 2, kind: "cut", operationKind: "profile", operationId: "op1", toolNumber: 1, toolDiameter: 6, passNumber: 1, totalPasses: 1, from: [200, 200, -10], to: [240, 200, -10], feedRate: 9000, distanceMm: 40 },
  { lineNumber: 3, kind: "cut", operationKind: "profile", operationId: "op1", toolNumber: 1, toolDiameter: 6, passNumber: 1, totalPasses: 1, from: [5, 300, -8], to: [5, 500, -8], feedRate: 9000, distanceMm: 200 },
  { lineNumber: 4, kind: "cut", operationKind: "profile", operationId: "op1", toolNumber: 1, toolDiameter: 6, passNumber: 1, totalPasses: 1, from: [1200, 100, -17], to: [1250, 100, -17], feedRate: 9000, distanceMm: 50 },
  { lineNumber: 5, kind: "plunge", operationKind: "profile", operationId: "op1", toolNumber: 1, toolDiameter: 6, passNumber: 1, totalPasses: 1, from: [600, 600, 0], to: [600, 600, -17], feedRate: 5000, distanceMm: 17 },
];
const safety = analyzeToolpathSafety({
  moves,
  sheetW: 1220,
  sheetH: 2440,
  thickness: 16.5,
  margin: 10,
  safeZ: 70,
  toolDiameter: 6,
  screwHoles: [{ x: 220, y: 200, diameter: 6, depth: 5 }],
});
assert.ok(safety.clampHits >= 1, "Should detect clamp screw hit");
assert.ok(safety.lowZRappids >= 1, "Should detect low-Z rapid move");
assert.ok(safety.outOfBounds >= 1, "Should detect out-of-bounds cut");
assert.ok(safety.marginViolations >= 1, "Should detect sheet margin violation");
assert.ok(safety.deepPasses >= 1, "Should detect excessive single-pass depth");
assert.equal(safety.throughCut, true);
assert.equal(safety.remainingStockMm, 0);

// 3. Unified Pre-Export Workshop Audit
const auditWarn = buildUnifiedWorkshopAudit({
  cabinets: [{ ...defaultCab, matId: "missing-mat-id" }],
  settings: {
    ...S,
    cncSimulation: { ...S.cncSimulation, safeZ: 15, exactStopG61: true },
  },
  toolpathSafetyInputs: [
    {
      moves,
      sheetW: 1220,
      sheetH: 2440,
      thickness: 16.5,
      margin: 10,
      safeZ: 15,
      toolDiameter: 6,
      screwHoles: [{ x: 220, y: 200, diameter: 6, depth: 5 }],
    },
  ],
});
assert.equal(auditWarn.exactStopG61, true);
assert.ok(auditWarn.blocking > 0, "Toolpath collision/bounds should block");
assert.ok(auditWarn.byCategory.machining.warnings >= 1, "Low safe Z should warn");
assert.ok(auditWarn.byCategory.materials.warnings >= 1, "Missing matId should warn");

// 4. Shop Floor Rollups, Bulk Update, QR Scan, Shift Checklist
const dummyPart = (num: number, name: string, cabId: string, cabName: string): Part => ({
  cabId,
  cabName,
  partNumber: num,
  name,
  w: 600,
  h: 400,
  thickness: 16.5,
  qty: 1,
  material: "plywood",
  band: { top: true, bottom: false, left: false, right: false },
  holes: [],
  grooves: [],
  grain: false,
  note: "",
});
const entries: ShopPartEntry[] = [
  { key: "k1", part: dummyPart(1, "Left Side", defaultCab.id, defaultCab.name), index: 1, stage: "pending", edges: "T" },
  { key: "k2", part: dummyPart(2, "Right Side", defaultCab.id, defaultCab.name), index: 2, stage: "cut", edges: "T" },
];
const bulk = applyBulkStage({ k1: "pending", k2: "cut" }, ["k1", "k2"], "assembled");
assert.equal(bulk.changedCount, 2);
assert.equal(bulk.prev.k1, "pending");
assert.equal(
  computeCabinetShopRollups(entries.map((e) => ({ ...e, stage: bulk.next[e.key] })), [defaultCab])[0].pctComplete,
  100,
);
assert.equal(matchScannedPartEntry(entries, "Kitchen|Default Cab|P2|600x400")?.key, "k2");
assert.equal(matchScannedPartEntry(entries, "#1")?.key, "k1");
assert.equal(matchScannedPartEntry(entries, "missing-xyz"), null);
assert.ok(shiftChecklistHtml("Kitchen", entries).includes("Workshop Shift Checklist"));

// 5. Client Quote Pricing & Margin Privacy + EN/AR RTL
const pricing = computeQuotePricing({
  materialCost: 1000,
  markupPct: 30,
  laborHours: 10,
  laborRate: 40,
  cncHours: 2,
  cncRate: 50,
  deliveryFee: 100,
  installFee: 200,
  discountPct: 10,
  vatPct: 15,
});
assert.equal(pricing.laborCost, 400);
assert.equal(pricing.cncCost, 100);
assert.equal(pricing.internalCostTotal, 1500);
assert.equal(pricing.subtotalBeforeExtras, 1950);
assert.equal(pricing.grossBeforeDiscount, 2250);
assert.equal(pricing.discountAmount, 225);
assert.equal(pricing.taxableSubtotal, 2025);
assert.equal(Number(pricing.vatAmount.toFixed(2)), 303.75);
assert.equal(Number(pricing.grandTotal.toFixed(2)), 2328.75);

const clientSafePdf = clientQuoteExtendedHtml({
  projectName: "Villa Kitchen",
  customerName: "Ahmad",
  currency: "USD",
  language: "ar",
  showInternalBreakdown: false,
  validDays: 14,
  notes: "50% deposit",
  cabinets: [defaultCab],
  pricing,
  vatPct: 15,
  discountPct: 10,
});
assert.ok(clientSafePdf.includes('dir="rtl"'));
assert.ok(!clientSafePdf.includes("الربح الإجمالي"), "Client-safe quote must hide internal profit");

const detailedPdf = clientQuoteExtendedHtml({
  projectName: "Villa Kitchen",
  customerName: "Ahmad",
  currency: "USD",
  language: "both",
  showInternalBreakdown: true,
  validDays: 14,
  notes: "",
  cabinets: [defaultCab],
  pricing,
  vatPct: 15,
  discountPct: 10,
});
assert.ok(detailedPdf.includes("Gross Profit"));

// 6. Smart Room Layout Presets & Opening-Aware Wall Auto-Fill
const baseRoom = createRectangularRoom(defaultRoomConfig(), { width: 3600, depth: 2400, height: 2600 });
const northWall = baseRoom.walls[0];
const roomWithDoor = {
  ...baseRoom,
  openings: [
    {
      id: "door-1",
      wallId: northWall.id,
      kind: "door" as const,
      offsetMm: 1400,
      widthMm: 900,
      heightMm: 2100,
      sillMm: 0,
    },
  ],
};
const spans = computeWallFreeSpans(roomWithDoor, northWall.id, 50);
assert.equal(spans.length, 2, "Opening should split wall into 2 free spans");
const filled = autoFillWallCabinets({ room: roomWithDoor, wall: northWall, settings: S, kind: "base", unitWidthMm: 600 });
assert.ok(filled.length >= 3, "Should fill free spans on both sides of door");
const presetBuilt = buildRoomLayoutPreset("wardrobe-wall", S);
assert.ok(presetBuilt.cabinets.length >= 3);

// 7. Wave 1 Fix 1: Live safeZ threshold changes low-Z rapid findings
const lowZRapidMove: CncSimMove[] = [
  { lineNumber: 1, kind: "rapid", operationKind: "profile", operationId: "op1", toolNumber: 1, toolDiameter: 6, passNumber: 1, totalPasses: 1, from: [100, 100, 3], to: [400, 400, 3], feedRate: 12000, distanceMm: 424 },
];
assert.equal(
  analyzeToolpathSafety({ moves: lowZRapidMove, sheetW: 1220, sheetH: 2440, thickness: 18, margin: 10, safeZ: 20 }).lowZRappids,
  0,
  "Z=3mm clears 10% of safeZ=20 (2mm)",
);
assert.equal(
  analyzeToolpathSafety({ moves: lowZRapidMove, sheetW: 1220, sheetH: 2440, thickness: 18, margin: 10, safeZ: 70 }).lowZRappids,
  1,
  "Z=3mm warns when safeZ=70 (floor 5mm)",
);

// 8. Wave 1 Fix 3: All 4 rectangular walls rotate inward & sit inside room bounds
const rectRoom = createRectangularRoom(defaultRoomConfig(), { width: 3600, depth: 2400, height: 2600 });
const expectedRots = [0, 270, 180, 90]; // Front(north), Right(east), Back(south), Left(west)
for (let i = 0; i < 4; i++) {
  const wall = rectRoom.walls[i];
  const cabs = autoFillWallCabinets({ room: rectRoom, wall, settings: S, kind: i === 1 ? "wall" : i === 2 ? "tall" : "base", unitWidthMm: 600 });
  assert.ok(cabs.length >= 1, `Wall ${i} should generate cabinets`);
  assert.equal(cabs[0].plan?.rotDeg, expectedRots[i], `Wall ${i} (${wall.label}) should face inward with rotDeg=${expectedRots[i]}`);
  const swapped = Math.round(expectedRots[i] / 90) % 2 !== 0;
  const fpW = swapped ? cabs[0].depth : cabs[0].width;
  const fpD = swapped ? cabs[0].width : cabs[0].depth;
  const px = cabs[0].plan!.x;
  const pz = cabs[0].plan!.z;
  assert.ok(px >= -1 && px + fpW <= 3601, `Wall ${i} cabinet X [${px}..${px + fpW}] must stay inside room`);
  assert.ok(pz >= -1 && pz + fpD <= 2401, `Wall ${i} cabinet Z [${pz}..${pz + fpD}] must stay inside room`);
}

// 9. Wave 1 Upgrade 2: Sheet-level rollups & pending-only Mark Sheet Cut
const pA = dummyPart(1, "Side L", defaultCab.id, defaultCab.name);
const pB = dummyPart(2, "Side R", defaultCab.id, defaultCab.name);
const pC = dummyPart(3, "Top", defaultCab.id, defaultCab.name);
const kA = canonicalPartId(pA);
const kB = canonicalPartId(pB);
const kC = canonicalPartId(pC);
const shopEntries: ShopPartEntry[] = [
  { key: kA, part: pA, index: 1, stage: "pending", edges: "T" },
  { key: kB, part: pB, index: 2, stage: "banded", edges: "T" },
  { key: kC, part: pC, index: 3, stage: "assembled", edges: "T" },
];
const fakeGroups: NestGroup[] = [
  {
    key: "plywood-16.5-def",
    material: "plywood",
    thickness: 16.5,
    matId: null,
    sheetW: 1220,
    sheetH: 2440,
    partCount: 3,
    avgUtil: 0.4,
    unplaced: 0,
    sheets: [
      {
        index: 0,
        material: "plywood",
        thickness: 16.5,
        sheetW: 1220,
        sheetH: 2440,
        utilization: 0.4,
        placed: [
          { part: pA, x: 10, y: 10, w: 600, h: 400, rotated: false },
          { part: pB, x: 620, y: 10, w: 600, h: 400, rotated: false },
          { part: pC, x: 10, y: 420, w: 600, h: 400, rotated: false },
        ],
      },
    ],
  },
];
const sheetRollups = computeSheetShopRollups(fakeGroups, shopEntries);
assert.equal(sheetRollups.length, 1);
assert.equal(sheetRollups[0].totalParts, 3);
assert.equal(sheetRollups[0].cutOrBeyond, 2);
assert.equal(sheetRollups[0].pendingCount, 1);
assert.equal(sheetRollups[0].pctCut, 67);
const marked = markSheetPendingCut({ [kA]: "pending", [kB]: "banded", [kC]: "assembled" }, sheetRollups[0].partKeys);
assert.equal(marked.changedCount, 1, "Only pending part should be promoted to cut");
assert.equal(marked.next[kA], "cut");
assert.equal(marked.next[kB], "banded", "Must never downgrade banded part");
assert.equal(marked.next[kC], "assembled", "Must never downgrade assembled part");

// 10. Wave 2 Upgrades: CNC time hours & quote revisions
assert.equal(estimateCncHoursFromSeconds(0), 0);
assert.equal(estimateCncHoursFromSeconds(120), 0.1);
assert.equal(estimateCncHoursFromSeconds(5400), 1.5);
const rev1 = createQuoteRevision({
  existingCount: 0,
  label: "Client Option A",
  status: "sent",
  currency: "USD",
  pricing,
  snapshot: {
    markupPct: 30,
    laborHours: 10,
    laborRate: 40,
    cncHours: 1.5,
    cncRate: 60,
    deliveryFee: 100,
    installFee: 200,
    discountPct: 10,
    vatPct: 15,
    validDays: 14,
    language: "en",
    showInternal: false,
    notes: "50% deposit",
  },
});
assert.equal(rev1.label, "Client Option A");
assert.equal(rev1.status, "sent");
assert.equal(rev1.grandTotal, Number(pricing.grandTotal.toFixed(2)));
assert.equal(rev1.snapshot.cncHours, 1.5);

// 11. Wave 3: Multi-wall L/U kitchen corner-first auto-fill (zero corner overlaps)
const lRoom = createLShapeRoom(defaultRoomConfig(), { width: 3600, depth: 3000, height: 2600 });
const lFill = autoFillMultiWallKitchen({ room: lRoom, settings: S, layout: "l-kitchen", includeWallCabinets: true });
assert.equal(lFill.cornerCount, 1, "L-kitchen should place 1 explicit corner base unit");
assert.ok(lFill.cabinets.length >= 6, "L-kitchen should populate both walls");
const lCorner = lFill.cabinets.find((c) => c.name === "Corner Base R");
assert.ok(lCorner && lCorner.width === 900 && lCorner.depth === 900, "L-kitchen corner base must be 900×900");
// Verify north base units do not overlap corner X [2700..3600]
for (const c of lFill.cabinets.filter((x) => x.name.startsWith("L-North"))) {
  assert.ok((c.plan?.x ?? 0) + c.width <= 2701, `${c.name} must stop before L corner`);
}
// Verify east base units do not overlap corner Z [0..900]
for (const c of lFill.cabinets.filter((x) => x.name.startsWith("L-East"))) {
  assert.ok((c.plan?.z ?? 0) >= 899, `${c.name} must start after L corner`);
}

const uRoom = createUShapeRoom(defaultRoomConfig(), { width: 3600, depth: 3000, height: 2600 });
const uFill = autoFillMultiWallKitchen({ room: uRoom, settings: S, layout: "u-kitchen", includeWallCabinets: false });
assert.equal(uFill.cornerCount, 2, "U-kitchen should place 2 explicit corner base units");
for (const c of uFill.cabinets.filter((x) => x.name.startsWith("U-North"))) {
  assert.ok((c.plan?.x ?? 0) >= 899 && (c.plan?.x ?? 0) + c.width <= 2701, `${c.name} must sit cleanly between U corners`);
}

// 12. Wave 3: Remnant Auto-Suggest matcher
const remRes = suggestSavedRemnantsForParts(
  [pA, pB, pC],
  [
    { id: "rem-1", material: "plywood", matId: S.defaultPlyId ?? null, thickness: 16.5, w: 1200, h: 900, qty: 1, label: "Ply Remnant A" },
    { id: "rem-2", material: "mdf", matId: null, thickness: 18, w: 1200, h: 900, qty: 1, label: "MDF Wrong Mat" },
  ],
  S,
);
assert.equal(remRes.suggestions.length, 1, "Only matching material & thickness remnant should be suggested");
assert.equal(remRes.suggestions[0].remnantId, "rem-1");
assert.ok(remRes.totalMatchedParts >= 2, "Remnant should match multiple 600×400 parts");
assert.ok(remRes.totalAreaSavedSqM > 0);

// 13. Wave 3: Operator Job Sheet PDF (EN & AR RTL + inline QR SVG + HTML escaping)
const jobHtmlEn = operatorJobSheetHtml({
  projectName: "Kitchen <A&B>",
  clientName: "Sam",
  lang: "en",
  parts: [pA, pB],
  groups: fakeGroups,
  settings: S,
  stageMap: { [kA]: "cut" },
  auditSummary: { blockerCount: 0, warningCount: 1 },
});
assert.ok(jobHtmlEn.includes('dir="ltr"'));
assert.ok(jobHtmlEn.includes("Kitchen &lt;A&amp;B&gt;"), "Must escape HTML in project name");
assert.ok(jobHtmlEn.includes("<svg"), "Must include inline SVG QR code");
assert.ok(jobHtmlEn.includes("Cut by:") && jobHtmlEn.includes("QC by:"));

const jobHtmlAr = operatorJobSheetHtml({
  projectName: "مطبخ",
  lang: "ar",
  parts: [pA],
  groups: fakeGroups,
  settings: S,
});
assert.ok(jobHtmlAr.includes('dir="rtl"'));
assert.ok(jobHtmlAr.includes("بطاقة تشغيل المصنع"));

// 14. Wave 3: Workshop Pack manifest includes 09-operator-job-sheet.html
const packManifest = previewWorkshopPackManifest({
  cabinets: [defaultCab],
  settings: S,
  includeCnc: false,
});
assert.ok(
  packManifest.entries.some((e) => e.name === "09-operator-job-sheet.html"),
  "Workshop Pack manifest must include 09-operator-job-sheet.html",
);

console.log("PASS workshopRoadmap: 3D color sync, 3D CNC safety warnings, live safeZ, unified audit, 4-wall inward rotation, shop sheet tracking, CNC hours, quote revisions, L/U corner auto-fill, remnants, operator job sheet");
