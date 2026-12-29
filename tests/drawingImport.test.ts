import assert from "node:assert/strict";
import { DEFAULT_SETTINGS } from "../src/lib/defaults";
import {
  buildAssemblyRunFromDrawing,
  convertMeasurementToMm,
  generateCabinetFromDrawingItem,
  inferCabinetTypeFromText,
  normalizeAiAnalysisResult,
  reconcileDrawingCabinets,
  sanitizeDrawingImportState,
  translateDrawingTextToEnglish,
  validateDimensionChains,
} from "../src/lib/drawingImport";
import type { Cabinet, DrawingDimensionChain, ProjectInfo } from "../src/types";

// 1. Hebrew & Arabic -> English translation glossary
assert.equal(translateDrawingTextToEnglish("ארון כיור"), "Sink Cabinet");
assert.equal(translateDrawingTextToEnglish("מגירות"), "Drawers");
assert.equal(translateDrawingTextToEnglish("מדפים"), "Shelves");
assert.equal(translateDrawingTextToEnglish("קלפה"), "Lift-Up Door");
assert.equal(translateDrawingTextToEnglish("דלתות זכוכית"), "Glass Doors");
assert.equal(translateDrawingTextToEnglish("ארון מזווה"), "Pantry Cabinet");
assert.equal(translateDrawingTextToEnglish("תנור + מיקרוגל"), "Built-in Oven + Microwave");
assert.equal(translateDrawingTextToEnglish("צוקל"), "Toe Kick");
assert.equal(translateDrawingTextToEnglish("סגירה"), "Filler / Closing Panel");
assert.equal(translateDrawingTextToEnglish("خزانة مجلى"), "Sink Cabinet");
assert.equal(translateDrawingTextToEnglish("أدراج"), "Drawers");
assert.equal(translateDrawingTextToEnglish("باب قلاب"), "Lift-Up Door");
assert.equal(translateDrawingTextToEnglish("أبواب زجاجية"), "Glass Doors");

assert.equal(inferCabinetTypeFromText("ארון כיור"), "sinkBase");
assert.equal(inferCabinetTypeFromText("ארון מזווה"), "tall");
assert.equal(inferCabinetTypeFromText("קלפה", true), "wall");
assert.equal(inferCabinetTypeFromText("ארון מקרר"), "fridgeHousing");

// 2. Unit conversion & ambiguity guard (never invent missing dimensions)
const missingW = convertMeasurementToMm(null, "mm", "width");
assert.equal(missingW.mm, null);
assert.equal(missingW.status, "missing");

const confirmedCm = convertMeasurementToMm(60, "cm", "width");
assert.equal(confirmedCm.mm, 600);
assert.equal(confirmedCm.ambiguous, false);
assert.equal(confirmedCm.status, "confirmed");

const confirmedMm = convertMeasurementToMm(600, "mm", "width");
assert.equal(confirmedMm.mm, 600);
assert.equal(confirmedMm.ambiguous, false);
assert.equal(confirmedMm.status, "confirmed");

const ambiguousUnknown = convertMeasurementToMm(60, "unknown", "width");
assert.equal(ambiguousUnknown.mm, 600);
assert.equal(ambiguousUnknown.ambiguous, true);
assert.equal(ambiguousUnknown.status, "inferred");

const suspiciousMm = convertMeasurementToMm(60, "mm", "width");
assert.equal(suspiciousMm.ambiguous, true);
assert.equal(suspiciousMm.status, "inferred");

// 3. Normalization & English-only output (preserves raw source text in originalLabel)
const page1 = normalizeAiAnalysisResult({
  pageId: "pg-elev",
  pageIndex: 0,
  viewKind: "elevation",
  defaultWallLabel: "Wall A",
  detectedUnit: "cm",
  rawCabinets: [
    {
      drawingId: "C01",
      name: "מגירות",
      originalLabel: "C01 מגירות",
      cabinetType: "base",
      width: 60,
      height: 72,
      depth: null, // missing depth MUST stay null
      unit: "cm",
      orderIndex: 0,
      drawerCount: 3,
      drawerHeightsMm: [16, 24, 32], // converted cm->mm to 160, 240, 320
      confidence: 0.92,
      box: { x: 0.1, y: 0.4, w: 0.2, h: 0.4 },
    },
    {
      drawingId: "C02",
      name: "ארון כיור",
      originalLabel: "C02 ארון כיור",
      cabinetType: "sinkBase",
      width: 90,
      height: 72,
      depth: 56,
      unit: "cm",
      orderIndex: 1,
      doorKind: "double",
      confidence: 0.95,
      box: { x: 0.3, y: 0.4, w: 0.3, h: 0.4 },
    },
    {
      drawingId: "W01",
      name: "דלתות זכוכית",
      originalLabel: "W01 דלתות זכוכית",
      cabinetType: "wall",
      width: 60,
      height: 70,
      depth: 35,
      unit: "cm",
      orderIndex: 0,
      isUpper: true,
      elevationMm: 142,
      shelfCount: 2,
      shelfPositionsMm: [22, 46],
      doorKind: "glass",
      confidence: 0.9,
      box: { x: 0.1, y: 0.08, w: 0.2, h: 0.24 },
    },
    {
      drawingId: "W02",
      name: "קלפה",
      originalLabel: "W02 קלפה",
      cabinetType: "wall",
      width: 90,
      height: 60,
      depth: 35,
      unit: "cm",
      orderIndex: 1,
      isUpper: true,
      elevationMm: 142,
      doorKind: "lift-up",
      confidence: 0.88,
      box: { x: 0.3, y: 0.08, w: 0.3, h: 0.2 },
    },
  ],
  rawChains: [
    {
      wallLabel: "Wall A",
      label: "Base run",
      overallWidth: 155,
      unit: "cm",
      fillerWidths: [5],
      gapWidths: [],
      cabinetDrawingIds: ["C01", "C02"],
    },
  ],
});

assert.equal(page1.cabinets[0].name, "Drawers");
assert.equal(page1.cabinets[0].originalLabel, "C01 מגירות");
assert.equal(page1.cabinets[0].widthMm, 600);
assert.equal(page1.cabinets[0].heightMm, 720);
assert.equal(page1.cabinets[0].depthMm, null); // NEVER invented
assert.deepEqual(page1.cabinets[0].drawerHeightsMm, [160, 240, 320]);
assert.equal(page1.cabinets[0].status, "needs-review");
assert.equal(page1.chains[0].status, "ok"); // 600 + 900 + 50 === 1550

// 4. Dimension-chain conflict detection
const conflictingChain: DrawingDimensionChain = {
  id: "ch-bad",
  pageId: "pg-elev",
  wallLabel: "Wall A",
  label: "Mismatch chain",
  overallWidthMm: 1400,
  computedSumMm: 0,
  deltaMm: null,
  fillerWidthsMm: [50],
  gapWidthsMm: [],
  unitDetected: "mm",
  status: "incomplete",
  cabinetIds: [page1.cabinets[0].id, page1.cabinets[1].id],
};
const [checkedBad] = validateDimensionChains([conflictingChain], page1.cabinets);
assert.equal(checkedBad.status, "conflict");
assert.equal(checkedBad.computedSumMm, 1550);
assert.equal(checkedBad.deltaMm, 150);

// 5. Multi-view reconciliation (elevation + floor plan merge without duplicates)
const page2 = normalizeAiAnalysisResult({
  pageId: "pg-plan",
  pageIndex: 1,
  viewKind: "plan",
  defaultWallLabel: "Wall A",
  detectedUnit: "cm",
  rawCabinets: [
    {
      drawingId: "C01",
      name: "Drawer Cabinet",
      cabinetType: "base",
      width: 60,
      height: null,
      depth: 56, // Floor plan supplies the missing depth!
      unit: "cm",
      orderIndex: 0,
      confidence: 0.91,
      box: { x: 0.1, y: 0.2, w: 0.2, h: 0.15 },
    },
  ],
  rawChains: [],
});

const reconciled = reconcileDrawingCabinets(page1.cabinets, page2.cabinets);
assert.equal(reconciled.length, 4); // NO duplicate C01!
const mergedC01 = reconciled.find((c) => c.drawingId === "C01")!;
assert.equal(mergedC01.sourceRefs.length, 2);
assert.equal(mergedC01.widthMm, 600);
assert.equal(mergedC01.heightMm, 720);
assert.equal(mergedC01.depthMm, 560); // merged from floor plan
assert.equal(mergedC01.fieldStatus.depthMm, "confirmed");

// Conflicting width across views is flagged
const conflictPage = normalizeAiAnalysisResult({
  pageId: "pg-detail",
  pageIndex: 2,
  viewKind: "detail",
  defaultWallLabel: "Wall A",
  detectedUnit: "cm",
  rawCabinets: [
    {
      drawingId: "C02",
      name: "Sink Cabinet",
      cabinetType: "sinkBase",
      width: 80, // conflicts with 900 mm from elevation!
      height: 72,
      depth: 56,
      unit: "cm",
      confidence: 0.85,
      box: { x: 0.2, y: 0.2, w: 0.2, h: 0.2 },
    },
  ],
  rawChains: [],
});
const withConflict = reconcileDrawingCabinets(reconciled, conflictPage.cabinets);
const mergedC02 = withConflict.find((c) => c.drawingId === "C02")!;
assert.equal(mergedC02.fieldStatus.widthMm, "conflicting");
assert.equal(mergedC02.status, "needs-review");

// 6. Parametric cabinet generation & duplicate prevention
const generatedCabs: Cabinet[] = [];
const updatedItems = reconciled.map((item) => {
  const { cabinet, replacedId } = generateCabinetFromDrawingItem(item, "imp-test", DEFAULT_SETTINGS, generatedCabs);
  assert.equal(replacedId, null);
  generatedCabs.push(cabinet);
  return { ...item, generatedCabinetId: cabinet.id, status: "generated" as const };
});

assert.equal(generatedCabs.length, 4);
const c01Cab = generatedCabs.find((c) => c.name.startsWith("C01"))!;
assert.equal(c01Cab.width, 600);
assert.equal(c01Cab.height, 720);
assert.equal(c01Cab.depth, 560);
assert.equal(c01Cab.rows[0].columns[0].drawers.length, 3);
assert.deepEqual(
  c01Cab.rows[0].columns[0].drawers.map((d) => d.frontHeight),
  [160, 240, 320],
);

const w01Cab = generatedCabs.find((c) => c.name.startsWith("W01"))!;
assert.equal(w01Cab.rows[0].columns[0].shelves, 2);
assert.equal(w01Cab.rows[0].columns[0].shelfMode, "manual");
assert.deepEqual(w01Cab.rows[0].columns[0].shelfPositions, [220, 460]);
assert.equal(w01Cab.rows[0].columns[0].door?.material, "glass");
assert.equal(w01Cab.rows[0].columns[0].door?.blackFrameGlass?.enabled, true);

const w02Cab = generatedCabs.find((c) => c.name.startsWith("W02"))!;
assert.match(w02Cab.drawingRef?.translatedNotes ?? "", /Lift-up door/);

// Regenerating updates in-place (NO duplicate!)
const regen = generateCabinetFromDrawingItem(updatedItems[0], "imp-test", DEFAULT_SETTINGS, generatedCabs);
assert.equal(regen.replacedId, c01Cab.id);
assert.equal(regen.cabinet.id, c01Cab.id);

// 7. Build Assembly Run from drawing
const proj: ProjectInfo = {
  name: "Test Kitchen",
  type: "Kitchen",
  customerId: null,
  status: "draft",
  notes: "",
  drawingImport: {
    importId: "imp-test",
    pages: [],
    cabinets: updatedItems,
    dimensionChains: [],
  },
};
const run = buildAssemblyRunFromDrawing(updatedItems, generatedCabs, proj, "Kitchen Main Run");
assert.equal(run.cabinetIds.length, 4);
assert.equal(run.shape, "straight");
assert.equal(run.gridCells?.filter((c) => c.row === 0).length, 2);
assert.equal(run.gridCells?.filter((c) => c.row === 1).length, 2);
assert.equal(run.rowGapsMm?.[1], 700); // 1420 - 720

// 8. Sanitize persistence round-trip
const persisted = sanitizeDrawingImportState(proj.drawingImport);
assert.ok(persisted);
assert.equal(persisted.importId, "imp-test");
assert.equal(persisted.cabinets.length, 4);
assert.equal(sanitizeDrawingImportState(null), undefined);

console.log("PASS: drawingImport.test.ts — all AI Drawing Import checks passed.");
