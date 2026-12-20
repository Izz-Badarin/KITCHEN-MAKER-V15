import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet } from "../src/lib/defaults";
import { appearanceSignature, normalizeHexColor, resolvePanelAppearance } from "../src/lib/colorResolve";
import { analyzeToolpathSafety } from "../src/lib/toolpathSafety";
import { buildUnifiedWorkshopAudit } from "../src/lib/workshopAudit";
import {
  applyBulkStage,
  autoFillWallCabinets,
  buildRoomLayoutPreset,
  clientQuoteExtendedHtml,
  computeCabinetShopRollups,
  computeQuotePricing,
  computeWallFreeSpans,
  matchScannedPartEntry,
  shiftChecklistHtml,
  type ShopPartEntry,
} from "../src/lib/workshopOps";
import type { CncSimMove } from "../src/lib/gcode";
import { defaultRoomConfig } from "../src/lib/polyboard";
import { createRectangularRoom } from "../src/lib/roomPlanner";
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

console.log("PASS workshopRoadmap: 3D color sync, 3D CNC safety warnings, unified audit, shop floor scan/progress, quote pricing/RTL privacy, and room presets/auto-fill");
