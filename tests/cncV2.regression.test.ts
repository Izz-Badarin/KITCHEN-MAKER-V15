import assert from "node:assert/strict";
import { createSyntecE60AtcPreset, resolveJobTooling } from "../src/lib/atcTools";
import {
  buildSheetManufacturingRecord,
  computeCncRevisionHash,
  runCncValidation,
} from "../src/lib/cncValidation";
import { ensureSheetBitMeta, nestParts, resolveSheetCutParams, type Sheet } from "../src/lib/nesting";
import { DEFAULT_SETTINGS } from "../src/lib/defaults";
import type { MachineToolProfile, Part } from "../src/types";

function makeProfile(overrides?: Partial<MachineToolProfile>): MachineToolProfile {
  const base = createSyntecE60AtcPreset();
  return {
    ...base,
    ...overrides,
    tools: overrides?.tools ?? base.tools.map((t) => ({ ...t })),
  };
}

function makePart(name: string, w: number, h: number): Part {
  return {
    cabId: "c1",
    cabName: "Base 1",
    name,
    material: "plywood",
    thickness: 18,
    w,
    h,
    qty: 1,
    grain: false,
    band: { top: false, bottom: false, left: false, right: false },
    holes: [],
    grooves: [],
  };
}

function makeSheet(index: number, recommendedCutBitMm?: 4 | 6): Sheet {
  const p = makePart(`Side-${index}`, 500, 700);
  return {
    index,
    material: "plywood",
    matId: null,
    thickness: 18,
    sheetW: 1220,
    sheetH: 2440,
    util: 0.72,
    placed: [{ part: p, x: 10, y: 10, w: p.w, h: p.h, rotated: false }],
    offcuts: [],
    recommendedCutBitMm,
    effectiveGapMm: recommendedCutBitMm === 6 ? 6.01 : 4.01,
    effectiveMarginMm: recommendedCutBitMm === 6 ? 6.01 : 4.01,
    headroomX: recommendedCutBitMm === 6,
    headroomY: false,
    bitDecisionReason: recommendedCutBitMm === 6 ? "sheet-expand-6mm" : "kept-4mm",
  };
}

// 1. Strict zero-substitution: missing/disabled required 4mm tool
{
  const profile = makeProfile();
  profile.tools = profile.tools.map((t) =>
    Math.abs(t.diameter - 4) <= 0.15 ? { ...t, enabled: false } : t,
  );
  const res = resolveJobTooling(profile, 4.01, "force-4mm", {}, { stockThicknessMm: 18, material: "plywood" });
  assert.equal(res.missingRequiredTool, true, "force-4mm with disabled 4mm tool must report missingRequiredTool");
  assert.equal(res.cutTool, undefined, "must NEVER silently substitute 6mm tool for required 4mm");
  assert.equal(res.requiredBitMm, 4);
  assert.ok(res.missingToolReason?.includes("4mm"), "missingToolReason must name 4mm");
}

// 2. Strict zero-substitution: missing/disabled required 6mm tool
{
  const profile = makeProfile();
  profile.tools = profile.tools.map((t) =>
    Math.abs(t.diameter - 6) <= 0.15 ? { ...t, enabled: false } : t,
  );
  const res = resolveJobTooling(profile, 6.01, "force-6mm", {}, { stockThicknessMm: 18, material: "plywood" });
  assert.equal(res.missingRequiredTool, true, "force-6mm with disabled 6mm tool must report missingRequiredTool");
  assert.equal(res.cutTool, undefined, "must NEVER silently substitute 4mm tool for required 6mm");
  assert.equal(res.requiredBitMm, 6);
  assert.ok(res.missingToolReason?.includes("6mm"), "missingToolReason must name 6mm");
}

// 3. Strict zero-substitution: disabled explicit custom cutToolNumber override
{
  const profile = makeProfile();
  profile.tools = profile.tools.map((t) => (t.toolNumber === 7 ? { ...t, enabled: false } : t));
  const res = resolveJobTooling(profile, 6.01, "auto-from-gap", { cutToolNumber: 7 }, { stockThicknessMm: 18, material: "plywood" });
  assert.equal(res.missingRequiredTool, true, "disabled explicit cutToolNumber override must block");
  assert.equal(res.cutTool, undefined, "must NEVER silently substitute another tool for disabled override T7");
}

// 4. Incompatible flute length check
{
  const profile = makeProfile();
  profile.tools = profile.tools.map((t) =>
    Math.abs(t.diameter - 6) <= 0.15 ? { ...t, enabled: true, cuttingLength: 10 } : t,
  );
  const res = resolveJobTooling(profile, 6.01, "force-6mm", {}, { stockThicknessMm: 18, material: "plywood" });
  assert.ok(res.incompatibleTools.length > 0, "cuttingLength 10mm < 18mm stock must flag incompatibleTools");
}

// 5. Mixed per-sheet 4mm / 6mm resolution independence
{
  const profile = makeProfile();
  const sheet6 = makeSheet(0, 6);
  const sheet4 = makeSheet(1, 4);
  const settings = {
    ...DEFAULT_SETTINGS,
    cncSimulation: { ...DEFAULT_SETTINGS.cncSimulation, cutBitMode: "auto-from-gap" as const },
  };
  const p6 = resolveSheetCutParams(sheet6, settings);
  const p4 = resolveSheetCutParams(sheet4, settings);
  assert.equal(p6.bitMm, 6);
  assert.equal(p6.gapMm, 6.01);
  assert.equal(p4.bitMm, 4);
  assert.equal(p4.gapMm, 4.01);
  const t6 = resolveJobTooling(profile, p6.gapMm, "auto-from-gap", {}, { stockThicknessMm: 18, material: "plywood" });
  const t4 = resolveJobTooling(profile, p4.gapMm, "auto-from-gap", {}, { stockThicknessMm: 18, material: "plywood" });
  assert.equal(t6.cutTool?.diameter, 6);
  assert.equal(t4.cutTool?.diameter, 4);
}

// 6. runCncValidation blocks missing required tool and discloses NOT VERIFIED items
{
  const profile = makeProfile();
  profile.tools = profile.tools.map((t) =>
    Math.abs(t.diameter - 6) <= 0.15 ? { ...t, enabled: false } : t,
  );
  const sheet = makeSheet(0, 6);
  const missingTooling = resolveJobTooling(profile, 6.01, "auto-from-gap", {}, { stockThicknessMm: 18, material: "plywood" });
  const report = runCncValidation({
    mode: "nesting",
    profile,
    controller: "syntec-atc",
    parts: [sheet.placed[0].part],
    selectedPartKeys: new Set(),
    operationsByPart: new Map(),
    activeSheet: sheet,
    unplacedCount: 0,
    safeZ: 70,
    hasGeneratedToolpaths: true,
    hasSimulated: true,
    resolvedTooling: missingTooling,
  });
  assert.equal(report.canExport, false, "validation report must block export when required tool is missing");
  assert.ok(report.errors.some((e) => e.code === "REQUIRED_TOOL_MISSING"), "must emit REQUIRED_TOOL_MISSING error");
  assert.ok(report.notVerifiedChecks.some((nv) => nv.id === "nv-physical-clamps"), "must disclose unverified physical clamps");
  assert.ok(report.notVerifiedChecks.some((nv) => nv.id === "nv-controller-runtime"), "must disclose unverified live controller motion");
}

// 7. GRBL unsupported command blocker (M06 / G43 / G81)
{
  const profile = makeProfile();
  const sheet = makeSheet(0, 6);
  const report = runCncValidation({
    mode: "nesting",
    profile,
    controller: "grbl",
    parts: [sheet.placed[0].part],
    selectedPartKeys: new Set(),
    operationsByPart: new Map(),
    activeSheet: sheet,
    unplacedCount: 0,
    safeZ: 70,
    hasGeneratedToolpaths: true,
    hasSimulated: true,
    programText: "G21\nG90\nT6 M06\nG43 H6 Z20\nG81 X10 Y10 Z-5 R2 F300\nM30\n",
  });
  assert.equal(report.canExport, false, "GRBL must block export when M06/G43/G81 commands appear");
  assert.ok(report.errors.some((e) => e.code === "UNSUPPORTED_GCODE_CMD"), "must emit UNSUPPORTED_GCODE_CMD error");
}

// 8. Legacy sheet metadata warning
{
  const profile = makeProfile();
  const sheet = makeSheet(0, 6);
  const report = runCncValidation({
    mode: "nesting",
    profile,
    controller: "syntec-atc",
    parts: [sheet.placed[0].part],
    selectedPartKeys: new Set(),
    operationsByPart: new Map(),
    activeSheet: sheet,
    unplacedCount: 0,
    safeZ: 70,
    hasGeneratedToolpaths: true,
    hasSimulated: true,
    isLegacySheetMeta: true,
  });
  assert.ok(report.warnings.some((w) => w.code === "LEGACY_SHEET_META"), "must emit LEGACY_SHEET_META warning");
}

// 9. Manifest record & deterministic revision hash
{
  const profile = makeProfile();
  const sheet = makeSheet(0, 6);
  const tooling = resolveJobTooling(profile, 6.01, "auto-from-gap", {}, { stockThicknessMm: 18, material: "plywood" });
  const report = runCncValidation({
    mode: "nesting",
    profile,
    controller: "syntec-atc",
    parts: [sheet.placed[0].part],
    selectedPartKeys: new Set(),
    operationsByPart: new Map(),
    activeSheet: sheet,
    unplacedCount: 0,
    safeZ: 70,
    hasGeneratedToolpaths: true,
    hasSimulated: true,
    resolvedTooling: tooling,
  });
  const h1 = computeCncRevisionHash({ sheet: 0, tool: 6, gap: 6.01 });
  const h2 = computeCncRevisionHash({ sheet: 0, tool: 6, gap: 6.01 });
  const h3 = computeCncRevisionHash({ sheet: 0, tool: 4, gap: 4.01 });
  assert.equal(h1, h2, "revision hash must be deterministic");
  assert.notEqual(h1, h3, "revision hash must change when tool/gap changes");

  const rec = buildSheetManufacturingRecord({
    sheet,
    controller: "syntec-atc",
    profile,
    resolvedTooling: tooling,
    effectiveGapMm: 6.01,
    effectiveMarginMm: 6.01,
    validationReport: report,
    revisionHash: h1,
  });
  assert.equal(rec.sheetNumber, 1);
  assert.equal(rec.recommendedCutBitMm, 6);
  assert.equal(rec.actualToolDiameterMm, 6);
  assert.equal(rec.effectiveGapMm, 6.01);
  assert.equal(rec.utilizationPct, 72);
  assert.equal(rec.revisionHash, h1);
}

// 10. Updated step wording & per-machine multi-tool ATC verification toggle
{
  const unverifiedProfile = makeProfile({
    verificationMap: { multiToolSequence: "unverified" },
  });
  const confirmedProfile = makeProfile({
    verificationMap: { multiToolSequence: "confirmed" },
  });
  const sheet = makeSheet(0, 6);
  const opsMap = new Map<string, never[]>();

  const unverifiedReport = runCncValidation({
    mode: "nesting",
    profile: unverifiedProfile,
    controller: "syntec-atc",
    parts: [sheet.placed[0].part],
    selectedPartKeys: new Set(),
    operationsByPart: opsMap,
    activeSheet: sheet,
    unplacedCount: 0,
    safeZ: 70,
    hasGeneratedToolpaths: true,
    hasSimulated: false,
    plannedToolOrder: [2, 6],
  });
  assert.ok(
    unverifiedReport.warnings.some((w) => w.code === "SYNTEC_MULTITOOL_UNVERIFIED"),
    "unverified machine profile must emit SYNTEC_MULTITOOL_UNVERIFIED warning",
  );
  const simInfo = unverifiedReport.infos.find((i) => i.code === "SIMULATION_PENDING");
  assert.ok(simInfo?.message.includes("2. Sequence & Simulate"), "SIMULATION_PENDING must reference 2. Sequence & Simulate");
  assert.ok(!simInfo?.message.includes("Step 5"), "SIMULATION_PENDING must not reference outdated Step 5");

  const pendingPathsReport = runCncValidation({
    mode: "nesting",
    profile: unverifiedProfile,
    controller: "syntec-atc",
    parts: [sheet.placed[0].part],
    selectedPartKeys: new Set(),
    operationsByPart: opsMap,
    activeSheet: sheet,
    unplacedCount: 0,
    safeZ: 70,
    hasGeneratedToolpaths: false,
    hasSimulated: false,
    plannedToolOrder: [2, 6],
  });
  const tpInfo = pendingPathsReport.infos.find((i) => i.code === "TOOLPATHS_PENDING");
  assert.ok(tpInfo?.message.includes("2. Sequence & Simulate"), "TOOLPATHS_PENDING must reference 2. Sequence & Simulate");
  assert.ok(!tpInfo?.message.includes("Step 4"), "TOOLPATHS_PENDING must not reference outdated Step 4");

  const confirmedReport = runCncValidation({
    mode: "nesting",
    profile: confirmedProfile,
    controller: "syntec-atc",
    parts: [sheet.placed[0].part],
    selectedPartKeys: new Set(),
    operationsByPart: opsMap,
    activeSheet: sheet,
    unplacedCount: 0,
    safeZ: 70,
    hasGeneratedToolpaths: true,
    hasSimulated: true,
    plannedToolOrder: [2, 6],
  });
  assert.ok(
    !confirmedReport.warnings.some((w) => w.code === "SYNTEC_MULTITOOL_UNVERIFIED"),
    "confirmed machine profile must clear SYNTEC_MULTITOOL_UNVERIFIED warning",
  );
  assert.ok(
    confirmedReport.infos.some((i) => i.code === "SYNTEC_MULTITOOL_CONFIRMED"),
    "confirmed machine profile must retain SYNTEC_MULTITOOL_CONFIRMED info audit note",
  );
}

// 8. Fresh sync nestParts() always stamps per-sheet bit/gap/margin/headroom metadata
{
  const freshGroups = nestParts(
    [makePart("Side L", 560, 720), makePart("Side R", 560, 720)],
    { ...DEFAULT_SETTINGS, sheetW: 1220, sheetH: 2440, bitDiameter: 4, partClearance: 4.01, sheetMargin: 4.01 },
  );
  assert.ok(freshGroups.length > 0 && freshGroups[0].sheets.length > 0, "fresh nest must produce a sheet");
  for (const s of freshGroups.flatMap((g) => g.sheets)) {
    assert.ok(s.recommendedCutBitMm === 4 || s.recommendedCutBitMm === 6, "fresh sheet must stamp recommendedCutBitMm");
    assert.ok(typeof s.effectiveGapMm === "number" && s.effectiveGapMm > 0, "fresh sheet must stamp effectiveGapMm");
    assert.ok(typeof s.effectiveMarginMm === "number" && s.effectiveMarginMm >= 0, "fresh sheet must stamp effectiveMarginMm");
    assert.equal(typeof s.headroomX, "boolean", "fresh sheet must stamp headroomX");
    assert.equal(typeof s.headroomY, "boolean", "fresh sheet must stamp headroomY");
    assert.ok(Boolean(s.bitDecisionReason), "fresh sheet must stamp bitDecisionReason");
  }

  // ensureSheetBitMeta preserves existing 6mm choice while filling missing gap/margin/reason
  const partial6 = makeSheet(0, 6);
  delete partial6.effectiveGapMm;
  delete partial6.effectiveMarginMm;
  delete partial6.bitDecisionReason;
  ensureSheetBitMeta(partial6, DEFAULT_SETTINGS);
  assert.equal(partial6.recommendedCutBitMm, 6);
  assert.equal(partial6.effectiveGapMm, 6.01);
  assert.equal(typeof partial6.effectiveMarginMm, "number");
  assert.equal(partial6.bitDecisionReason, "group-6mm");
}

console.log("PASS cncV2.regression.test.ts: strict tool blocking, incompatible flute check, mixed 4mm/6mm resolution, NOT VERIFIED disclosures, GRBL command blocker, legacy meta warning, manifest/revision hash, updated step wording, per-machine multi-tool verification toggle, and fresh sheet metadata stamping");
