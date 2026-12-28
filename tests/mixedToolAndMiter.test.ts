import assert from "node:assert/strict";
import type { MachineToolProfile, MachineToolSlot, Part, Settings } from "../src/types";
import { DEFAULT_SETTINGS, makeCabinet } from "../src/lib/defaults";
import { createSyntecE60VerifiedPreset, applyJobToolingToProfile, resolveJobTooling } from "../src/lib/atcTools";
import { calculateChipLoadMmPerTooth, evaluateFeedSafetyGate } from "../src/lib/toolSafety";
import { loadCncSpeedFeedPresets, validateCncSpeedFeedPreset } from "../src/lib/cncPresets";
import {
  applyManualSheetCutBit,
  computeSheetLayoutHash,
  measureSheetMinEdgeMarginMm,
  minCutBitSpacing,
  resolveActiveProfileCutTool,
  resolveSheetCutParams,
  runNesting,
  verifyNestConservation,
  type Sheet,
} from "../src/lib/nesting";
import { generateCncSheetProgram, generateCncSheetToolpaths } from "../src/lib/gcode";
import { runCncValidation } from "../src/lib/cncValidation";
import {
  DEFAULT_MITER_VBIT_DIAMETER_MM,
  DEFAULT_MITER_VBIT_STEP_DOWN_MM,
  DEFAULT_MITER_VBIT_TOOL_NUMBER,
  addCustomMiterPanel,
  buildMiterNestPreview,
  buildMiterPartsForProject,
  canExportMiterProduction,
  computeMiterCrossSection,
  createMiterAssembly,
  deleteMiterPanel,
  pairMiterEdges,
  recalculateMiterAssembly,
  requiredMiterGapBetweenRects,
  resolveMiterVBitTool,
  rotateMiterEdgeSide,
  setMiterAssemblyGrainLock,
  setMiterEdgeAngle,
  setMiterEdgeMode,
  toggleTabletopEdgeStrip,
  computeMiterStepDownPasses,
  validateMiterAssembly,
} from "../src/lib/miterDesigner";
import { computeCutWidthAtDepthMm } from "../src/three/cutterModels";
import { allProjectPartsMerged } from "../src/lib/model";

function cloneSyntecProfile(): MachineToolProfile {
  return JSON.parse(JSON.stringify(createSyntecE60VerifiedPreset())) as MachineToolProfile;
}

function makeRectPart(id: string, w: number, h: number, material: Part["material"] = "mdf", thickness = 18): Part {
  return {
    cabId: `cab-${id}`,
    cabName: `Cab-${id}`,
    name: `Part-${id}`,
    w,
    h,
    qty: 1,
    thickness,
    material,
    band: { top: false, bottom: false, left: false, right: false },
    shape: "rect",
    outline: [],
    grain: false,
    holes: [],
    grooves: [],
  };
}

function withVerified6mm10k(profile: MachineToolProfile): MachineToolProfile {
  return {
    ...profile,
    tools: profile.tools.map((t) => {
      if (t.kind === "router" && Math.abs(t.diameter - 6) < 0.25) {
        return {
          ...t,
          enabled: true,
          feedRate: 10000,
          plungeRate: 3000,
          spindleSpeed: 18000,
          maxStepDown: 9,
          preserveExactRates: true,
          fluteCount: 2,
          maxRecommendedFeedMmMin: 12000,
          minRpm: 12000,
          maxRpm: 24000,
          chipLoadMinMm: 0.2,
          chipLoadMaxMm: 0.35,
          measuredRunoutMm: 0.015,
          toolLengthVerified: true,
          vacuumHoldVerified: true,
          testCutVerifiedAt: "2026-12-26T08:00:00Z",
          presetStatus: "verified",
        };
      }
      return t;
    }),
  };
}

function withUnverified6mm10k(profile: MachineToolProfile): MachineToolProfile {
  return {
    ...profile,
    tools: profile.tools.map((t) => {
      if (t.kind === "router" && Math.abs(t.diameter - 6) < 0.25) {
        return {
          ...t,
          enabled: true,
          feedRate: 10000,
          plungeRate: 3000,
          spindleSpeed: 18000,
          maxStepDown: 9,
          preserveExactRates: true,
          presetStatus: "unverified",
        };
      }
      return t;
    }),
  };
}

async function run() {
  const baseProfile = cloneSyntecProfile();
  const baseSettings: Settings = {
    ...DEFAULT_SETTINGS,
    cutBitMm: "auto",
    sheetW: 2440,
    sheetH: 1220,
    sheetMargin: 10,
    maxSheets: 0,
    timeBudget: 2,
    machineProfiles: [baseProfile],
    activeMachineProfileId: baseProfile.id,
  };

  /* ================= MIXED-TOOL CNC (TC-01..TC-12) ================= */

  // TC-01: Ø4 mm uses fewer sheets -> global layout selects Ø4 mm
  {
    const sheetW = 1000;
    const sheetH = 1000;
    const margin = 10;
    // With the >=2.5mm minimum outer margin floor, max usable width is 995mm.
    // Two 495mm parts fit with 4.01mm gap (495+4.01+495 = 994.01 <= 995, ~2.995mm margin/side)
    // but NOT with 6.01mm gap (495+6.01+495 = 996.01 > 995, <2.5mm margin/side).
    const sTight: Settings = { ...baseSettings, sheetW, sheetH, sheetMargin: margin };
    const parts = [
      makeRectPart("t1", 495, 960),
      makeRectPart("t2", 495, 960),
    ];
    const groups = await runNesting(parts, sTight, () => {}, () => false);
    assert.equal(groups[0].sheets.length, 1, "TC-01: Ø4mm must pack tight pair onto 1 sheet");
    assert.equal(groups[0].sheets[0].recommendedCutBitMm, 4, "TC-01: tight sheet must select Ø4mm");
    console.log("PASS TC-01: Ø4mm fewer sheets selected");
  }

  // TC-02: Both cutters use equal sheets -> prefer validated Ø6 mm
  {
    const parts = [makeRectPart("e1", 500, 400), makeRectPart("e2", 500, 400)];
    const groups = await runNesting(parts, baseSettings, () => {}, () => false);
    assert.equal(groups[0].sheets.length, 1, "TC-02: fits on 1 sheet");
    assert.equal(groups[0].sheets[0].recommendedCutBitMm, 6, "TC-02: equal sheets must prefer Ø6mm");
    console.log("PASS TC-02: equal sheets prefer Ø6mm");
  }

  // TC-03 & TC-04: Mixed 2-sheet case — tight sheet stays Ø4 mm, roomy sheet upgrades to Ø6 mm
  {
    const sMix: Settings = { ...baseSettings, sheetW: 1000, sheetH: 1000, sheetMargin: 10 };
    const roomy: Sheet = {
      material: "mdf",
      thickness: 18,
      index: 0,
      sheetW: 1000,
      sheetH: 1000,
      placed: [
        { part: makeRectPart("r1", 400, 400), x: 10, y: 10, w: 400, h: 400, rotated: false, instanceKey: "r1" },
        { part: makeRectPart("r2", 400, 400), x: 430, y: 10, w: 400, h: 400, rotated: false, instanceKey: "r2" },
      ],
      recommendedCutBitMm: 4,
    };
    const tight: Sheet = {
      material: "mdf",
      thickness: 18,
      index: 1,
      sheetW: 1000,
      sheetH: 1000,
      placed: [
        { part: makeRectPart("k1", 495, 960), x: -7.005, y: 0, w: 495, h: 960, rotated: false, instanceKey: "k1" },
        { part: makeRectPart("k2", 495, 960), x: 492.005, y: 0, w: 495, h: 960, rotated: false, instanceKey: "k2" },
      ],
      recommendedCutBitMm: 4,
    };
    const upRoomy = applyManualSheetCutBit(roomy, 6, sMix);
    assert.equal(upRoomy.ok, true, "TC-03: roomy sheet must upgrade cleanly to Ø6mm");
    if (upRoomy.ok) {
      assert.equal(upRoomy.sheet.recommendedCutBitMm, 6);
      assert.equal(upRoomy.sheet.cutToolSource, "manual");
    }
    const upTight = applyManualSheetCutBit(tight, 6, sMix);
    assert.equal(upTight.ok, false, "TC-04: tight sheet must reject Ø6mm upgrade");
    console.log("PASS TC-03 & TC-04: per-sheet Ø6 upgrade vs tight Ø4 retention");
  }

  // TC-05, TC-06, TC-07, TC-08: 10-sheet mixed job (6×Ø6 + 4×Ø4) Syntec E60 export + F10000 gate
  {
    const unverifiedProfile = withUnverified6mm10k(baseProfile);
    const verifiedProfile = withVerified6mm10k(baseProfile);
    const presets = loadCncSpeedFeedPresets();
    const p10k = presets.find((p) => p.id === "builtin-mdf-6-10000-target");
    assert.ok(p10k, "10k target preset must exist");
    assert.equal(p10k.presetStatus, "unverified", "10k target preset must default to unverified");
    assert.equal(p10k.feedRate, 10000);
    assert.equal(p10k.plungeRate, 3000);
    assert.equal(validateCncSpeedFeedPreset({ spindleRpm: 18000, feedRate: 10000, plungeRate: 10000, stepDownMm: 9, preserveExactRates: true }).length > 0, true, "plungeRate >= feedRate must fail validation");

    const t6Unv = unverifiedProfile.tools.find((t) => t.kind === "router" && Math.abs(t.diameter - 6) < 0.25)!;
    const t6Ver = verifiedProfile.tools.find((t) => t.kind === "router" && Math.abs(t.diameter - 6) < 0.25)!;
    const gateUnv = evaluateFeedSafetyGate({ tool: t6Unv, profile: unverifiedProfile, material: "mdf", stockThicknessMm: 18 });
    assert.equal(gateUnv.canProductionExport, false, "TC-07: unverified 10k preset must block production export");
    assert.equal(gateUnv.status, "unverified");

    const chip = calculateChipLoadMmPerTooth(10000, 18000, 2);
    assert.ok(chip != null && Math.abs(chip - 10000 / 36000) < 1e-6, "chip load formula check");
    const gateVer = evaluateFeedSafetyGate({ tool: t6Ver, profile: verifiedProfile, material: "mdf", stockThicknessMm: 18 });
    assert.equal(gateVer.canProductionExport, true, `TC-07: verified 10k preset should pass (${gateVer.blockers.join("; ")}; ${gateVer.unverifiedReasons.join("; ")})`);

    const t4 = verifiedProfile.tools.find((t) => t.kind === "router" && Math.abs(t.diameter - 4) < 0.25)!;
    assert.ok(t4 && t6Ver, "Syntec preset must have Ø4 and Ø6 routers");

    const mixedSheets: Sheet[] = Array.from({ length: 10 }, (_, idx) => {
      const bit: 4 | 6 = idx < 6 ? 6 : 4;
      const toolNum = bit === 6 ? t6Ver.toolNumber : t4.toolNumber;
      return {
        material: "mdf",
        thickness: 18,
        index: idx,
        sheetW: 2440,
        sheetH: 1220,
        recommendedCutBitMm: bit,
        assignedCutToolNumber: toolNum,
        assignedToolDiameterMm: bit,
        placed: [
          {
            part: makeRectPart(`m${idx}`, 500, 400, "mdf", 18),
            x: 20,
            y: 20,
            w: 500,
            h: 400,
            rotated: false,
            instanceKey: `m${idx}`,
          },
        ],
      };
    });

    const exportedPrograms: { bit: 4 | 6; toolNum: number; code: string }[] = [];
    for (const s of mixedSheets) {
      const bit = s.recommendedCutBitMm!;
      const tooling = resolveJobTooling(verifiedProfile, bit === 6 ? 6.01 : 4.01, "auto-from-gap");
      assert.ok(tooling.cutTool, `TC-05 sheet ${s.index}: cutTool must resolve`);
      assert.ok(Math.abs(tooling.cutTool.diameter - bit) < 0.25, `TC-06: expected Ø${bit}mm tool, got Ø${tooling.cutTool.diameter}mm`);
      const sheetProfile = applyJobToolingToProfile(verifiedProfile, tooling)!;
      const otherDiaTool = verifiedProfile.tools.find((t) => t.kind === "router" && Math.abs(t.diameter - (bit === 6 ? 4 : 6)) < 0.25)!;
      const res = generateCncSheetProgram(
        s,
        sheetProfile,
        { stockWidth: s.sheetW, stockHeight: s.sheetH, stockThickness: s.thickness, safeZ: 40, origin: "bottom-left", clamps: [] },
        { sheetMargin: 10, grooveDepth: 8, tabCount: 0, tabWidth: 10, tabThickness: 2, holdDownMode: "none" },
      );
      assert.equal(res.issues.length, 0, `TC-05 sheet ${s.index} failed: ${res.issues.join("; ")}`);
      assert.ok(res.program.includes(`T${tooling.cutTool.toolNumber}`), `TC-06: missing T${tooling.cutTool.toolNumber}`);
      assert.ok(res.program.includes(`G43 H${tooling.cutTool.toolNumber}`), `TC-06: missing G43 H${tooling.cutTool.toolNumber}`);
      assert.ok(!/\bM6\b/.test(res.program), "TC-06: Syntec E60 must not emit M6");
      if (bit === 6) {
        assert.ok(res.program.includes("F10000"), "TC-07: verified Ø6 profile must emit F10000");
        assert.ok(res.program.includes("F3000"), "TC-07: Ø6 plunge must stay F3000 (never F10000)");
      } else {
        assert.ok(!res.program.includes("F10000"), "TC-08: Ø4 sheet must not contain Ø6 F10000 feed");
        assert.ok(!res.program.includes(`G43 H${otherDiaTool.toolNumber}`), "TC-08: Ø4 sheet must not use Ø6 H offset");
      }
      exportedPrograms.push({ bit, toolNum: tooling.cutTool.toolNumber, code: res.program });
    }
    assert.equal(exportedPrograms.length, 10, "TC-05: must export exactly 10 programs");
    assert.equal(exportedPrograms.filter((p) => p.bit === 6).length, 6);
    assert.equal(exportedPrograms.filter((p) => p.bit === 4).length, 4);
    console.log("PASS TC-05..TC-08: 10-sheet mixed Syntec E60 export + F10000 safety gate");
  }

  // TC-09: Remove assigned tool -> block export
  {
    const stripped: MachineToolProfile = {
      ...baseProfile,
      tools: baseProfile.tools.filter((t) => !(t.kind === "router" && Math.abs(t.diameter - 6) < 0.25)),
    };
    const resolved = resolveActiveProfileCutTool({ ...baseSettings, machineProfiles: [stripped] }, 6);
    assert.equal(resolved.valid, false, "TC-09: missing Ø6 tool must fail validation");
    const sheet: Sheet = {
      material: "mdf",
      thickness: 18,
      index: 0,
      sheetW: 2440,
      sheetH: 1220,
      recommendedCutBitMm: 6,
      placed: [{ part: makeRectPart("x1", 500, 400), x: 20, y: 20, w: 500, h: 400, rotated: false, instanceKey: "x1" }],
    };
    const res = generateCncSheetProgram(
      sheet,
      { ...stripped, activeCutToolNumber: 99 },
      { stockWidth: 2440, stockHeight: 1220, stockThickness: 18, safeZ: 40, origin: "bottom-left", clamps: [] },
      { sheetMargin: 10, grooveDepth: 8, tabCount: 0, tabWidth: 10, tabThickness: 2, holdDownMode: "none" },
    );
    assert.ok(res.issues.length > 0, "TC-09: missing tool must block CNC program generation");
    console.log("PASS TC-09: missing assigned tool blocks export");
  }

  // TC-10 & TC-11: Manual Ø4->Ø6 invalidates cncOutputHash + persists across JSON save/reopen
  {
    const sheet: Sheet = {
      material: "mdf",
      thickness: 18,
      index: 0,
      sheetW: 2440,
      sheetH: 1220,
      recommendedCutBitMm: 4,
      cncOutputHash: "old-hash-123",
      placed: [{ part: makeRectPart("p1", 400, 400), x: 20, y: 20, w: 400, h: 400, rotated: false, instanceKey: "p1" }],
    };
    sheet.sheetLayoutHash = computeSheetLayoutHash(sheet);
    const flipped = applyManualSheetCutBit(sheet, 6, baseSettings);
    assert.equal(flipped.ok, true);
    if (flipped.ok) {
      assert.equal(flipped.sheet.cncOutputHash, undefined, "TC-10: manual bit flip must clear cncOutputHash");
      assert.notEqual(flipped.sheet.sheetLayoutHash, sheet.sheetLayoutHash, "TC-10: layout hash must change on cutter flip");
      const staleCheckSheet: Sheet = { ...flipped.sheet, cncOutputHash: "stale-hash-before-flip" };
      const val = runCncValidation({
        mode: "sheet",
        profile: baseProfile,
        controller: baseProfile.controller,
        parts: flipped.sheet.placed.map((p) => p.part),
        selectedPartKeys: new Set(),
        operationsByPart: new Map(),
        activeSheet: staleCheckSheet,
        unplacedCount: 0,
        safeZ: 40,
        hasGeneratedToolpaths: true,
        hasSimulated: false,
      });
      assert.ok(val.warnings.some((w) => w.code === "STALE_CNC_OUTPUT"), "TC-10: validation flags stale CNC output after cutter flip");
      const reopened = JSON.parse(JSON.stringify(flipped.sheet)) as Sheet;
      assert.equal(reopened.recommendedCutBitMm, 6, "TC-11: cutter assignment persists after save/reopen");
      assert.equal(reopened.cutToolSource, "manual", "TC-11: manual source persists");
      assert.equal(reopened.assignedCutToolNumber, flipped.sheet.assignedCutToolNumber, "TC-11: tool number persists");
    }
    console.log("PASS TC-10 & TC-11: invalidation + persistence verified");
  }

  // TC-12: Part conservation across mixed-tool nesting
  {
    const parts = Array.from({ length: 24 }, (_, i) => makeRectPart(`c${i}`, 350 + (i % 4) * 40, 280 + (i % 3) * 35));
    const groups = await runNesting(parts, baseSettings, () => {}, () => false);
    const report = verifyNestConservation(groups, parts);
    assert.equal(report.ok, true, "TC-12: 100% part conservation required");
    assert.equal(report.placedRealCount, 24);
    assert.equal(report.unplacedCount, 0);
    console.log("PASS TC-12: 100% part conservation verified");
  }

  /* ================= MDF MITER DESIGNER (AT-01..AT-15) ================= */

  // AT-01..AT-03: Presets & custom panel count
  {
    const t4 = createMiterAssembly("tabletop-4");
    const t3 = createMiterAssembly("tabletop-3");
    const t2 = createMiterAssembly("tabletop-2");
    const box = createMiterAssembly("box");
    assert.equal(t4.panels.length, 5, "AT-01: 4-edge tabletop has 5 panels");
    assert.equal(t3.panels.length, 4, "AT-02: 3-edge tabletop has 4 panels");
    assert.equal(t2.panels.length, 3, "AT-03: 2-edge tabletop has 3 panels");
    assert.equal(box.panels.length, 6, "box preset has 6 panels");
    const custom = addCustomMiterPanel(t2, { label: "Extra Apron", finishedW: 500, finishedH: 60 });
    assert.equal(custom.panels.length, 4, "custom panel added cleanly");
    const extra = custom.panels[3];
    assert.equal(extra.edges.top.mode, "straight", "never auto-assign T11 miter on new custom panel");
    console.log("PASS AT-01..AT-03: presets & custom panel count");
  }

  // AT-04: Single-edge T11 targeting
  {
    const asm = createMiterAssembly("custom");
    const p = asm.panels[0];
    const updated = setMiterEdgeMode(asm, p.id, "top", "miter-45", 11);
    assert.equal(updated.panels[0].edges.top.mode, "miter-45");
    assert.equal(updated.panels[0].edges.bottom.mode, "straight");
    assert.equal(updated.panels[0].edges.left.mode, "straight");
    assert.equal(updated.panels[0].edges.right.mode, "straight");
    console.log("PASS AT-04: single-edge T11 targeting");
  }

  // AT-05: Incompatible mating rejection
  {
    let asm = createMiterAssembly("custom");
    asm = addCustomMiterPanel(asm, { label: "Short Side", finishedW: 300, finishedH: 200 });
    const bad = pairMiterEdges(asm, asm.panels[0].edges.top.id, asm.panels[1].edges.top.id);
    assert.equal(bad.ok, false, "AT-05: mismatched lengths must be rejected");
    console.log("PASS AT-05: incompatible mating rejected");
  }

  // AT-06: Thickness recalculation
  {
    const asm = createMiterAssembly("tabletop-4", { thickness: 18 });
    const updated = recalculateMiterAssembly({ ...asm, thickness: 22 });
    assert.ok(updated.panels.every((p) => p.thickness === 22), "AT-06: all panels updated to 22mm");
    console.log("PASS AT-06: thickness recalculation");
  }

  // AT-07: 90° rotation edge transform
  {
    assert.equal(rotateMiterEdgeSide("bottom", 90), "right");
    assert.equal(rotateMiterEdgeSide("right", 90), "top");
    assert.equal(rotateMiterEdgeSide("top", 90), "left");
    assert.equal(rotateMiterEdgeSide("left", 90), "bottom");
    assert.equal(rotateMiterEdgeSide("bottom", 180), "top");
    console.log("PASS AT-07: 90° rotation edge transforms");
  }

  // AT-08: Panel deletion cleanup (zero dangling references)
  {
    let asm = createMiterAssembly("tabletop-2");
    const paired = pairMiterEdges(asm, asm.panels[0].edges.bottom.id, asm.panels[1].edges.top.id);
    assert.equal(paired.ok, true);
    if (paired.ok) {
      asm = paired.assembly;
      assert.equal(asm.joints.length, 1);
      const deleted = deleteMiterPanel(asm, asm.panels[1].id);
      assert.equal(deleted.joints.length, 0, "AT-08: joint purged when mating panel deleted");
      assert.equal(deleted.panels[0].edges.bottom.matingEdgeId, undefined, "AT-08: matingEdgeId cleared");
      assert.equal(deleted.panels[0].edges.bottom.mode, "straight", "AT-08: orphaned neighbor edge reclassified to straight (zero orphaned T11 pass)");
    }
    console.log("PASS AT-08: panel deletion cleanup");
  }

  // AT-09 & AT-10: Short / disabled / missing T13 blocking + cross-section math
  {
    const asm18 = createMiterAssembly("tabletop-1", { thickness: 18, skinThicknessMm: 0 });
    const shortT13: MachineToolSlot = {
      toolNumber: 13,
      name: "V90 40mm Short (14mm)",
      kind: "router",
      toolShape: "v-bit",
      diameter: 28,
      cuttingLength: 14,
      maxStepDown: 4,
      feedRate: 6000,
      plungeRate: 2500,
      spindleSpeed: 15000,
      stepOverPercent: 40,
      enabled: true,
      includedAngleDeg: 90,
      tipFlatWidthMm: 0.2,
      tipRadiusMm: 0,
      calibratedOffsetMm: 0,
    };
    const profShort: MachineToolProfile = { ...baseProfile, tools: [...baseProfile.tools.filter((t) => t.toolNumber !== 13), shortT13] };
    const xsecFail = computeMiterCrossSection(18, 0, shortT13);
    assert.equal(xsecFail.reachOk, false, "AT-09: 18mm depth exceeds 14mm V-bit reach");
    assert.equal(xsecFail.reachShortfallMm, 4);
    const xsecSkin = computeMiterCrossSection(18, 4.5, shortT13);
    assert.equal(xsecSkin.reachOk, true, "AT-10: 18-4.5=13.5mm fits 14mm V-bit reach");
    assert.equal(xsecSkin.cutDepthMm, 13.5);
    assert.equal(xsecSkin.topFullWidthMm, 27.2, "AT-10: opening = 2*13.5 + 0.2 tip flat");

    const issuesFail = validateMiterAssembly(asm18, profShort);
    assert.ok(issuesFail.some((i) => i.code === "VBIT_REACH_EXCEEDED"), "AT-09: validator blocks short T13");
    console.log("PASS AT-09 & AT-10: T13 reach blocking & cross-section math");
  }

  // AT-11 & AT-12: Calibration gate + T13 (V90 40mm)-before-profile Syntec E60 ordering
  {
    assert.equal(DEFAULT_MITER_VBIT_TOOL_NUMBER, 13, "default miter tool is T13");
    const defaultV = resolveMiterVBitTool(baseProfile);
    assert.ok(defaultV, "Syntec preset includes T13 V90 40mm");
    assert.equal(defaultV!.toolNumber, 13, "resolveMiterVBitTool prefers T13");
    assert.equal(defaultV!.diameter, 40, "T13 diameter is 40mm");
    assert.equal(defaultV!.includedAngleDeg, 90, "T13 angle is 90°");
    assert.equal(defaultV!.cuttingLength, 20, "T13 cutting length is 20mm");

    const asm = createMiterAssembly("tabletop-1", { thickness: 18, skinThicknessMm: 2 });
    assert.equal(asm.panels[0].edges.bottom.toolNumber, 13, "new miter assembly defaults to T13");
    const uncal = canExportMiterProduction(asm, baseProfile);
    assert.equal(uncal.ok, false, "AT-11: uncalibrated assembly must be blocked from production export");
    asm.calibration = {
      verified: true,
      bevelAngleOk: true,
      jointFitOk: true,
      remainingSkinOk: true,
      surfaceQualityOk: true,
      measuredOffsetMm: 0,
      operatorName: "QA",
    };
    const cal = canExportMiterProduction(asm, baseProfile);
    assert.equal(cal.ok, true, "AT-11: calibrated assembly passes production gate");

    const miterParts = buildMiterPartsForProject([asm], baseProfile);
    assert.equal(miterParts.length, 2);
    const miterSheet: Sheet = {
      material: "mdf",
      thickness: 18,
      index: 0,
      sheetW: 2440,
      sheetH: 1220,
      placed: [
        { part: miterParts[0], x: 20, y: 20, w: miterParts[0].w, h: miterParts[0].h, rotated: false, instanceKey: "mp0" },
      ],
    };
    const paths = generateCncSheetToolpaths(miterSheet, baseProfile, 10, 8);
    assert.equal(paths[0].stage, "miter", "AT-12: T13 miter pass MUST be emitted first");
    assert.equal(paths[0].toolNumber, 13);
    const lastStage = paths[paths.length - 1].stage ?? paths[paths.length - 1].kind;
    assert.equal(lastStage, "profile", "AT-12: outer profile cut MUST be last");

    const gcode = generateCncSheetProgram(
      miterSheet,
      baseProfile,
      { stockWidth: 2440, stockHeight: 1220, stockThickness: 18, safeZ: 40, origin: "bottom-left", clamps: [] },
      { sheetMargin: 10, grooveDepth: 8, tabCount: 0, tabWidth: 10, tabThickness: 2, holdDownMode: "none" },
    );
    assert.equal(gcode.issues.length, 0, `AT-12: Syntec miter program failed: ${gcode.issues.join("; ")}`);
    const t13Pos = gcode.program.indexOf("T13");
    const profPos = gcode.program.indexOf(`T${baseProfile.activeCutToolNumber}`);
    assert.ok(t13Pos >= 0 && profPos > t13Pos, "AT-12: G-code emits T13 V90 40mm miter before profile cutter");
    console.log("PASS AT-11 & AT-12: calibration gate & T13 (V90 40mm)-before-profile Syntec order");
  }

  // Strict outer margin (>= cutBit + 0.01) & gap (>= cutBit + 0.01) + outer cut offset checks
  {
    assert.equal(minCutBitSpacing(4, 3), 4.01, "4mm bit forces >= 4.01mm gap");
    assert.equal(minCutBitSpacing(6, 4.01), 6.01, "6mm bit forces >= 6.01mm gap");
    assert.equal(minCutBitSpacing(6, 8), 8, "wider custom gap is preserved");

    const sMargin: Settings = { ...baseSettings, sheetMargin: 4.01, partClearance: 4.01, cncSimulation: { ...baseSettings.cncSimulation, cutBitMode: "auto-from-gap" } };
    const tightOuterSheet: Sheet = {
      material: "mdf",
      thickness: 18,
      index: 0,
      sheetW: 1220,
      sheetH: 2440,
      recommendedCutBitMm: 6,
      effectiveGapMm: 6.01,
      effectiveMarginMm: 4.01,
      placed: [
        { part: makeRectPart("m1", 500, 600), x: 0, y: 0, w: 500, h: 600, rotated: false, instanceKey: "m1" },
        { part: makeRectPart("m2", 500, 600), x: 506.01, y: 0, w: 500, h: 600, rotated: false, instanceKey: "m2" },
      ],
    };
    assert.equal(measureSheetMinEdgeMarginMm(tightOuterSheet, 4.01), 4.01);
    const resolvedTight = resolveSheetCutParams(tightOuterSheet, sMargin);
    assert.equal(resolvedTight.bitMm, 6, "sheet with 6.01mm gap and 4.01mm outer margin (>=2.5mm floor) may use Ø6mm");

    const below25Sheet: Sheet = {
      ...tightOuterSheet,
      effectiveMarginMm: 2.0,
      placed: [
        { part: makeRectPart("m1", 500, 600), x: -2.01, y: 0, w: 500, h: 600, rotated: false, instanceKey: "m1" },
        { part: makeRectPart("m2", 500, 600), x: 504.0, y: 0, w: 500, h: 600, rotated: false, instanceKey: "m2" },
      ],
    };
    const resolvedBelow25 = resolveSheetCutParams(below25Sheet, sMargin);
    assert.equal(resolvedBelow25.bitMm, 4, "sheet with 6.01mm gap but <2.5mm outer margin MUST stay Ø4mm");

    // Outer cut toolpath offset check: Ø6mm -> radius 3.00mm, Ø4mm -> radius 2.00mm
    const pSingle: Sheet = {
      material: "mdf",
      thickness: 18,
      index: 0,
      sheetW: 1220,
      sheetH: 2440,
      placed: [
        { part: makeRectPart("off1", 400, 500), x: 0, y: 0, w: 400, h: 500, rotated: false, instanceKey: "off1" },
      ],
    };
    const t6 = resolveJobTooling(baseProfile, 6.01, "auto-from-gap");
    const prof6 = applyJobToolingToProfile(baseProfile, t6)!;
    const paths6 = generateCncSheetToolpaths(pSingle, prof6, 6.01, 8);
    const outer6 = paths6.find((p) => p.kind === "profile")!;
    const minX6 = Math.min(...outer6.points!.map(([x]) => x));
    assert.ok(Math.abs(minX6 - (6.01 - 3.0)) < 1e-3, `Ø6mm outer cut center at 3.01mm (expected 3.01, got ${minX6})`);
    assert.ok(minX6 - 3.0 > 0, "Ø6mm outer cut stays strictly inside raw sheet edge");

    const t4 = resolveJobTooling(baseProfile, 4.01, "auto-from-gap");
    const prof4 = applyJobToolingToProfile(baseProfile, t4)!;
    const paths4 = generateCncSheetToolpaths(pSingle, prof4, 4.01, 8);
    const outer4 = paths4.find((p) => p.kind === "profile")!;
    const minX4 = Math.min(...outer4.points!.map(([x]) => x));
    assert.ok(Math.abs(minX4 - (4.01 - 2.0)) < 1e-3, `Ø4mm outer cut center at 2.01mm (expected 2.01, got ${minX4})`);
    assert.ok(minX4 - 2.0 > 0, "Ø4mm outer cut stays strictly inside raw sheet edge");
    console.log("PASS strict 6.01mm outer margin/gap & outer cut toolpath offset checks");
  }

  // AT-13 & AT-14: Save/reopen persistence & normal cabinet Syntec regression
  {
    const asm = createMiterAssembly("tabletop-4");
    const reopened = JSON.parse(JSON.stringify(asm));
    assert.equal(reopened.panels.length, 5, "AT-13: saved miter assembly reopens intact");
    const cab = makeCabinet("base", 600, 720, 560, "Base 1", baseSettings);
    const merged = allProjectPartsMerged([cab], baseSettings, { name: "Test", client: "", date: "", notes: "", status: "draft", panels: [], miterAssemblies: [reopened] } as any);
    assert.ok(merged.some((p) => p.miterAssemblyId === asm.id), "AT-13: miter parts merge into project cut list");
    const cabOnly = allProjectPartsMerged([cab], baseSettings);
    assert.ok(cabOnly.every((p) => !p.miterEdges?.length), "AT-14: normal cabinets carry zero miter edges");
    console.log("PASS AT-13 & AT-14: persistence & normal cabinet isolation");
  }

  // AT-15: Edge-strip toggles (5 -> 4 -> 3 panels, re-add without auto T11), step-down passes, unsafe sheet/skin blocking
  {
    let asm = createMiterAssembly("tabletop-4", { finishedWidth: 1200, finishedDepth: 600, thickness: 18, skinThicknessMm: 0.4 });
    assert.equal(asm.panels.length, 5);
    asm = toggleTabletopEdgeStrip(asm, "edge-back", false);
    assert.equal(asm.panels.length, 4);
    assert.equal(asm.panels.find((p) => p.role === "main-face")?.edges.top.mode, "straight", "AT-15: removing back strip clears main-face top miter");
    asm = toggleTabletopEdgeStrip(asm, "edge-left", false);
    assert.equal(asm.panels.length, 3);
    assert.equal(asm.panels.find((p) => p.role === "main-face")?.edges.left.mode, "straight", "AT-15: removing left strip clears main-face left miter");
    asm = toggleTabletopEdgeStrip(asm, "edge-back", true);
    assert.equal(asm.panels.length, 4);
    const readded = asm.panels.find((p) => p.role === "edge-back")!;
    assert.ok(Object.values(readded.edges).every((e) => e.mode === "straight"), "AT-15: re-added strip never auto-assigns T11");

    const passes = computeMiterStepDownPasses(17.6, 5);
    assert.equal(passes.length, 4, "AT-15: 17.6mm at max 5mm step-down uses 4 equal passes");
    assert.equal(passes[passes.length - 1], 17.6);

    const oversized = createMiterAssembly("tabletop-1", { finishedWidth: 3000, finishedDepth: 1500, thickness: 18 });
    const fitIssues = validateMiterAssembly(oversized, baseProfile, { sheetW: 2440, sheetH: 1220, sheetMargin: 10 });
    assert.ok(fitIssues.some((i) => i.code === "EXCEEDS_SHEET"), "AT-15: oversized panel blocked");

    const badSkin = { ...oversized, skinThicknessMm: 18 };
    const skinIssues = validateMiterAssembly(badSkin, baseProfile);
    assert.ok(skinIssues.some((i) => i.code === "INVALID_SKIN"), "AT-15: invalid skin blocked");
    console.log("PASS AT-15: strip toggles, step-down schedule, and unsafe sheet/skin blocking");
  }

  // AT-16: MDF miter defaults to no grain lock (toggleable ON), 19mm MDF fits T13 V90 40mm, custom cut angle preserved
  {
    const baseProfile = cloneSyntecProfile();
    const asm19 = createMiterAssembly("tabletop-4", { finishedWidth: 1200, finishedDepth: 600, thickness: 19, skinThicknessMm: 0 });
    assert.ok(asm19.panels.every((p) => p.grainLock === false), "AT-16: new MDF miter panels must default to grainLock=false");
    const locked = setMiterAssemblyGrainLock(asm19, true);
    assert.ok(locked.panels.every((p) => p.grainLock === true), "AT-16: assembly grain toggle turns all panels ON");
    const unlocked = setMiterAssemblyGrainLock(locked, false);
    assert.ok(unlocked.panels.every((p) => p.grainLock === false), "AT-16: assembly grain toggle turns all panels OFF");

    const t13 = resolveMiterVBitTool(baseProfile, 13);
    assert.ok(t13 && t13.toolNumber === 13 && t13.diameter === 40 && t13.cuttingLength === 20, "AT-16: T13 V90 40mm ready for 19mm MDF");
    const issues19 = validateMiterAssembly(asm19, baseProfile);
    assert.ok(!issues19.some((i) => i.code === "VBIT_REACH_EXCEEDED"), "AT-16: 19mm MDF passes T13 V90 40mm reach check");

    const mainId = asm19.panels[0].id;
    const angled = setMiterEdgeAngle(asm19, mainId, "bottom", 30);
    assert.equal(angled.panels[0].edges.bottom.miterAngleDeg, 30, "AT-16: custom miter angle saved on edge");
    const angledParts = buildMiterPartsForProject([angled], baseProfile);
    assert.equal(angledParts[0].grain, false, "AT-16: projected miter part keeps grain=false by default");
    assert.equal(
      angledParts[0].miterEdges?.find((e) => e.side === "bottom")?.miterAngleDeg,
      30,
      "AT-16: custom miter angle flows into projected part metadata",
    );
    console.log("PASS AT-16: default no-grain toggle, 19mm MDF on T13 V90 40mm, and custom cut angle");
  }

  // AT-17: V90 7.5mm step-down default, Ø40mm V90 nesting clearance + straight-side rotation pairing, and V-bit cut-width math
  {
    const preset = cloneSyntecProfile();
    const t13 = resolveMiterVBitTool(preset, 13);
    assert.ok(t13, "AT-17: T13 V90 40mm must exist in Syntec preset");
    assert.equal(DEFAULT_MITER_VBIT_STEP_DOWN_MM, 7.5, "AT-17: default miter step-down constant is 7.5mm");
    assert.equal(DEFAULT_MITER_VBIT_DIAMETER_MM, 40, "AT-17: default V90 diameter is 40mm");
    assert.equal(t13!.maxStepDown, 7.5, "AT-17: built-in T13 V90 40mm maxStepDown must be 7.5mm");

    const p18 = computeMiterStepDownPasses(18, 7.5);
    assert.deepEqual(p18, [6, 12, 18], "AT-17: 18mm at 7.5mm step-down uses 3 equal 6mm passes");
    const p19 = computeMiterStepDownPasses(19, 7.5);
    assert.equal(p19.length, 3, "AT-17: 19mm at 7.5mm step-down uses 3 equal passes");
    assert.equal(p19[p19.length - 1], 19);
    assert.ok(p19[0] <= 7.5, "AT-17: each pass depth <= 7.5mm");

    // Live miter nesting preview pairs straight sides tightly and keeps >=22mm on facing miter sides
    const asm = createMiterAssembly("tabletop-1", { finishedWidth: 900, finishedDepth: 500, thickness: 18, skinThicknessMm: 0 });
    const preview = buildMiterNestPreview(asm, 2440, 1220, 10, 6.01, 40);
    assert.equal(preview.unplacedCount, 0, "AT-17: both panels placed on sheet");
    assert.equal(preview.miterClearanceMm, 22, "AT-17: Ø40mm V90 clearance gap is 20mm radius + 2mm safety = 22mm");
    assert.ok(preview.pairedStraightCount >= 1, "AT-17: packer rotates panels to pair straight-to-straight sides");
    for (let i = 0; i < preview.items.length; i++) {
      for (let j = i + 1; j < preview.items.length; j++) {
        const a = preview.items[i];
        const b = preview.items[j];
        const aRect = { x: a.x, y: a.y, w: a.w, h: a.h, miterSides: new Set(a.rotatedMiterSides ?? []) };
        const bRect = { x: b.x, y: b.y, w: b.w, h: b.h, miterSides: new Set(b.rotatedMiterSides ?? []) };
        const ovY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        const ovX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const req = requiredMiterGapBetweenRects(aRect, bRect, 6.01, 20, 2);
        const sep = req.axis === "x"
          ? (a.x <= b.x ? b.x - (a.x + a.w) : a.x - (b.x + b.w))
          : (a.y <= b.y ? b.y - (a.y + a.h) : a.y - (b.y + b.h));
        if ((req.axis === "x" && ovY > 1) || (req.axis === "y" && ovX > 1)) {
          assert.ok(sep >= req.requiredGap - 0.05, `AT-17: expected sep >= ${req.requiredGap}mm (${req.pairKind}), got ${sep.toFixed(2)}mm`);
        }
      }
    }

    // Main runNesting engine protects miter-45 parts against Ø40mm V90 encroachment while keeping straight-straight tight
    const mParts = buildMiterPartsForProject([asm], preset);
    const mGroups = await runNesting(mParts, { ...baseSettings, machineProfiles: [preset], activeMachineProfileId: preset.id }, () => {}, () => false);
    const mPlaced = mGroups.flatMap((g) => g.sheets.flatMap((s) => s.placed));
    assert.equal(mPlaced.length, mParts.length, "AT-17: all miter parts placed by runNesting");
    const expectedStraightGap = baseSettings.partClearance || 4.01;
    for (const s of mGroups.flatMap((g) => g.sheets)) {
      for (let i = 0; i < s.placed.length; i++) {
        for (let j = i + 1; j < s.placed.length; j++) {
          const a = s.placed[i];
          const b = s.placed[j];
          const aSides = new Set((a.part.miterEdges ?? []).filter((e) => e.mode === "miter-45").map((e) => rotateMiterEdgeSide(e.side, a.rotDeg ?? (a.rotated ? 90 : 0))));
          const bSides = new Set((b.part.miterEdges ?? []).filter((e) => e.mode === "miter-45").map((e) => rotateMiterEdgeSide(e.side, b.rotDeg ?? (b.rotated ? 90 : 0))));
          const req = requiredMiterGapBetweenRects(
            { x: a.x, y: a.y, w: a.w, h: a.h, miterSides: aSides },
            { x: b.x, y: b.y, w: b.w, h: b.h, miterSides: bSides },
            expectedStraightGap,
            20,
            2,
          );
          const ovY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
          const ovX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
          const sep = req.axis === "x"
            ? (a.x <= b.x ? b.x - (a.x + a.w) : a.x - (b.x + b.w))
            : (a.y <= b.y ? b.y - (a.y + a.h) : a.y - (b.y + b.h));
          if ((req.axis === "x" && ovY > 1) || (req.axis === "y" && ovX > 1)) {
            assert.ok(sep >= req.requiredGap - 0.05, `AT-17 runNesting: expected sep >= ${req.requiredGap}mm (${req.pairKind}), got ${sep.toFixed(2)}mm`);
          }
        }
      }
    }

    // All-4-sides mitered panels MUST keep >= 22mm spacing on every facing seam
    const allMiterAsm = createMiterAssembly("tabletop-4", { finishedWidth: 600, finishedDepth: 500, thickness: 18, skinThicknessMm: 0 });
    const allMiterParts = buildMiterPartsForProject([allMiterAsm], preset);
    const allMiterGroups = await runNesting(allMiterParts, { ...baseSettings, machineProfiles: [preset], activeMachineProfileId: preset.id }, () => {}, () => false);
    for (const s of allMiterGroups.flatMap((g) => g.sheets)) {
      for (let i = 0; i < s.placed.length; i++) {
        for (let j = i + 1; j < s.placed.length; j++) {
          const a = s.placed[i];
          const b = s.placed[j];
          const aSides = new Set((a.part.miterEdges ?? []).filter((e) => e.mode === "miter-45").map((e) => rotateMiterEdgeSide(e.side, a.rotDeg ?? (a.rotated ? 90 : 0))));
          const bSides = new Set((b.part.miterEdges ?? []).filter((e) => e.mode === "miter-45").map((e) => rotateMiterEdgeSide(e.side, b.rotDeg ?? (b.rotated ? 90 : 0))));
          const req = requiredMiterGapBetweenRects(
            { x: a.x, y: a.y, w: a.w, h: a.h, miterSides: aSides },
            { x: b.x, y: b.y, w: b.w, h: b.h, miterSides: bSides },
            expectedStraightGap,
            20,
            2,
          );
          const ovY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
          const ovX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
          const sep = req.axis === "x"
            ? (a.x <= b.x ? b.x - (a.x + a.w) : a.x - (b.x + b.w))
            : (a.y <= b.y ? b.y - (a.y + a.h) : a.y - (b.y + b.h));
          if ((req.axis === "x" && ovY > 1) || (req.axis === "y" && ovX > 1)) {
            assert.ok(sep >= req.requiredGap - 0.05, `AT-17 all-miter: expected sep >= ${req.requiredGap}mm (${req.pairKind}), got ${sep.toFixed(2)}mm`);
          }
        }
      }
    }

    // V-bit 3D cut-width math
    assert.ok(Math.abs(computeCutWidthAtDepthMm(40, 18, "v-bit", 90) - 36) < 1e-6, "AT-17: 90° V-bit width at 18mm depth is 36mm");
    assert.ok(Math.abs(computeCutWidthAtDepthMm(40, 22, "v-bit", 90) - 40) < 1e-6, "AT-17: 90° V-bit width clamps to Ø40mm at >=20mm depth");
    assert.equal(computeCutWidthAtDepthMm(6, 18, "end-mill"), 6, "AT-17: end-mill width stays constant Ø6mm");
    console.log("PASS AT-17: V90 7.5mm step-down, Ø40mm nesting clearance & straight pairing, and V-bit width math");
  }

  console.log("ALL MIXED-TOOL (TC-01..TC-12) & MITER (AT-01..AT-17) TESTS PASSED");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
