import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet } from "../src/lib/defaults";
import { allPartsMerged } from "../src/lib/model";
import { isSpareToeKickPart, nestParts, resolveSheetCutParams, runNesting, verifyNestConservation } from "../src/lib/nesting";
import { buildDxfFromSheets } from "../src/lib/dxf";
import { applyJobToolingToProfile, createSyntecE60AtcPreset } from "../src/lib/atcTools";
import { cncSheetClampHoleLocations, cncSheetPartOrder, generateCncSheetProgram } from "../src/lib/gcode";
import type { Part, Settings, ToolpathSetup } from "../src/types";

function assertClearanceAndBounds(groups: ReturnType<typeof nestParts>, S: Settings, label: string) {
  for (const g of groups) {
    for (const s of g.sheets) {
      const gap = s.effectiveGapMm ?? (S.partClearance || S.bitDiameter * 1.05);
      for (const p of s.placed) {
        assert.ok(
          p.x >= -0.05 && p.y >= -0.05 && p.x + p.w <= s.sheetW + 0.05 && p.y + p.h <= s.sheetH + 0.05,
          `[${label}] Out of bounds on ${g.key} S${s.index}: ${p.part.name} @ (${p.x},${p.y}) ${p.w}x${p.h} in ${s.sheetW}x${s.sheetH}`,
        );
      }
      for (let i = 0; i < s.placed.length; i++) {
        const a = s.placed[i];
        for (let j = i + 1; j < s.placed.length; j++) {
          const b = s.placed[j];
          const gx = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
          const gy = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
          assert.ok(
            gx >= gap - 0.1 || gy >= gap - 0.1,
            `[${label}] Clearance violation on ${g.key} S${s.index}: gap=(${gx.toFixed(2)},${gy.toFixed(2)}) < ${gap.toFixed(2)}`,
          );
        }
      }
    }
  }
}

async function main() {
  // 1) Default maxSheets raised above 50
  assert.ok(DEFAULT_SETTINGS.maxSheets >= 200, `Expected maxSheets >= 200, got ${DEFAULT_SETTINGS.maxSheets}`);
  console.log("PASS 1: default maxSheets =", DEFAULT_SETTINGS.maxSheets);

  // 2) Forced low maxSheets (2): unplaced > 0 and ZERO spare toe-kicks filled
  {
    const S: Settings = { ...DEFAULT_SETTINGS, maxSheets: 2, timeBudget: 2 };
    const parts: Part[] = Array.from({ length: 120 }, (_, i) => ({
      cabId: `c${Math.floor(i / 4)}`,
      cabName: `C${Math.floor(i / 4)}`,
      name: `Panel ${i}`,
      w: 500,
      h: 400,
      qty: 1,
      thickness: 18,
      material: "plywood",
      band: { top: false, bottom: false, left: false, right: false },
      shape: "rect",
      outline: [],
      grain: false,
      holes: [],
      grooves: [],
    }));
    const groups = await runNesting(parts, S, () => {}, () => false);
    const g = groups[0];
    assert.ok(g.unplaced > 0, "Expected unplaced parts when maxSheets=2 for 120 panels");
    const spareCount = g.sheets.reduce((sum, s) => sum + s.placed.filter((p) => isSpareToeKickPart(p.part)).length, 0);
    assert.equal(spareCount, 0, `Expected 0 spare strips when unplaced > 0, got ${spareCount}`);
    const report = verifyNestConservation(groups, parts);
    assert.equal(report.ok, true, `Conservation failed with maxSheets=2: ${JSON.stringify(report)}`);
    assertClearanceAndBounds(groups, S, "maxSheets=2");
    console.log("PASS 2: maxSheets=2 conservation ok, 0 spare strips filled, unplaced =", g.unplaced);
  }

  // 3) 400 mixed parts (would previously truncate at 50 sheets!) — must place ALL 400
  {
    const sizes = [
      [720, 560], [720, 560], [764, 560], [764, 100], [560, 764], [380, 716], [380, 716],
      [500, 140], [500, 140], [724, 140], [724, 490], [600, 120], [450, 300], [800, 320],
      [900, 560], [2100, 580], [2100, 580], [564, 580], [180, 716], [400, 250],
    ];
    const parts: Part[] = Array.from({ length: 400 }, (_, i) => {
      const [w, h] = sizes[i % sizes.length];
      return {
        cabId: `c${Math.floor(i / 6)}`,
        cabName: `C${Math.floor(i / 6)}`,
        name: `Part ${i}`,
        w: w + (i % 5) * 3,
        h: h + (i % 3) * 2,
        qty: 1,
        thickness: 18,
        material: "plywood",
        band: { top: false, bottom: false, left: false, right: false },
        shape: "rect",
        outline: [],
        grain: false,
        holes: [],
        grooves: [],
      };
    });
    const S: Settings = { ...DEFAULT_SETTINGS, timeBudget: 4 };
    const t0 = Date.now();
    const groups = await runNesting(parts, S, () => {}, () => false);
    const ms = Date.now() - t0;
    const report = verifyNestConservation(groups, parts);
    assert.equal(report.ok, true, `Conservation failed for 400 parts: ${JSON.stringify(report)}`);
    assert.equal(report.unplacedCount, 0, `Expected 0 unplaced for 400 parts, got ${report.unplacedCount}`);
    assert.equal(report.placedRealCount, 400, `Expected 400 real placed, got ${report.placedRealCount}`);
    assert.ok(groups[0].sheets.length >= 48, `Expected >= 48 sheets for 400 parts, got ${groups[0].sheets.length}`);
    assertClearanceAndBounds(groups, S, "400-mixed");
    console.log(`PASS 3: 400 mixed parts -> ${groups[0].sheets.length} sheets, 0 unplaced, 0 gap violations (${ms}ms, ${groups[0].strategy})`);
  }

  // 4) 18 real cabinets (282 parts) sync & async + DXF with numeric-string part label ("10") + full CNC G-code check
  {
    const S: Settings = { ...DEFAULT_SETTINGS, timeBudget: 4 };
    const cabs = [
      ...Array.from({ length: 12 }, (_, i) => makeCabinet("base", 700, 720, 560, `B${i + 1}`, S)),
      ...Array.from({ length: 6 }, (_, i) => makeCabinet("wall", 800, 720, 320, `W${i + 1}`, S)),
    ];
    const parts = allPartsMerged(cabs, S);
    const syncGroups = nestParts(parts, S);
    const syncReport = verifyNestConservation(syncGroups, parts);
    assert.equal(syncReport.ok, true, `Sync conservation failed: ${JSON.stringify(syncReport)}`);
    assert.equal(syncReport.unplacedCount, 0);
    assertClearanceAndBounds(syncGroups, S, "18-cabs-sync");

    const asyncGroups = await runNesting(parts, S, () => {}, () => false);
    const asyncReport = verifyNestConservation(asyncGroups, parts);
    assert.equal(asyncReport.ok, true, `Async conservation failed: ${JSON.stringify(asyncReport)}`);
    assert.equal(asyncReport.unplacedCount, 0);
    assertClearanceAndBounds(asyncGroups, S, "18-cabs-async");

    // DXF round-trip check including a part whose label is literally "10" (group-code collision test)
    const testSheet = {
      ...asyncGroups[0].sheets[0],
      placed: asyncGroups[0].sheets[0].placed.map((p, idx) => (idx === 0 ? { ...p, part: { ...p.part, name: "10" } } : p)),
    };
    const dxf = buildDxfFromSheets(
      [
        { key: asyncGroups[0].key, sheet: testSheet },
        { key: asyncGroups[0].key, sheet: asyncGroups[0].sheets[1] ?? testSheet },
      ],
      S,
      true,
    );
    assert.ok(dxf.includes("SECTION") && dxf.includes("EOF"), "DXF missing HEADER/EOF");
    assert.ok(dxf.includes("\n1\n10\n"), "DXF text value '10' must remain untouched by offsetEntities");

    // CNC G-code generation on all sheets of the plywood group
    const { resolveJobTooling } = await import("../src/lib/atcTools");
    const baseProf = createSyntecE60AtcPreset();
    const plyGroup = asyncGroups.find((g) => g.material === "plywood")!;
    let okSheets = 0;
    for (const s of plyGroup.sheets) {
      const cut = resolveSheetCutParams(s, S);
      const sTooling = resolveJobTooling(baseProf, cut.bitMm, cut.gapMm, cut.marginMm, false);
      const prof = {
        ...applyJobToolingToProfile(baseProf, sTooling),
        stepDown: Math.max(4, Math.min(18, baseProf.stepDown || 10)),
        rapidRate: Math.max(1000, baseProf.rapidRate || 15000),
      };
      const origin = S.cncSimulation.origin;
      const clampDrill = prof.tools.find((t) => t.enabled && t.kind === "drill" && Math.abs(t.diameter - 10) <= 0.1);
      const clampHoles = clampDrill
        ? cncSheetClampHoleLocations(s, cut.marginMm, 10, Math.max(5, cut.gapMm), origin, plyGroup.clampAxis ?? "X").map(
            ([x, y]) => ({ x, y, diameter: 10, depth: 3, toolNumber: clampDrill.toolNumber }),
          )
        : [];
      const order = cncSheetPartOrder(s, clampHoles.map((h) => [h.x, h.y]), cut.marginMm);
      assert.equal(order.length, s.placed.length, `Part order mismatch on sheet ${s.index}`);
      const setup: ToolpathSetup = {
        stockWidth: s.sheetW,
        stockHeight: s.sheetH,
        stockThickness: s.thickness,
        origin,
        safeZ: 100,
        clamps: [],
      };
      const prog = generateCncSheetProgram(
        s,
        prof,
        setup,
        {
          grooveDepth: 6,
          sheetMargin: cut.marginMm,
          partOrder: order,
          requireClampHoles: false,
          screwHoles: clampHoles,
          holdDownMode: "none",
          tabCount: 2,
          tabWidth: 8,
          tabThickness: 2,
        },
        plyGroup.unplaced,
      );
      assert.equal(prog.issues.length, 0, `G-code blocked on S${s.index}: ${prog.issues.join("; ")}`);
      assert.ok(prog.program.includes("M30") || prog.program.length > 100, `Empty G-code on S${s.index}`);
      okSheets++;
    }
    console.log(`PASS 4: 18 cabs sync+async conserved (${asyncReport.placedRealCount} real), DXF code-safe, CNC G-code ok on ${okSheets}/${plyGroup.sheets.length} sheets`);
  }

  console.log("ALL LARGE-PART REGRESSION CHECKS PASSED");
}

main().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
