import assert from "node:assert/strict";
import { makeCabinet, DEFAULT_SETTINGS } from "../src/lib/defaults";
import { generateCabinetParts } from "../src/lib/model";
import {
  applyManualPlacementsToGroups,
  fillQarnawiSpareToeKicks,
  measureSheetMinPartGapMm,
  resolveSheetCutParams,
  type NestGroup,
  type PlacedPart,
  type Sheet,
} from "../src/lib/nesting";
import { resolveCutBitFromGap, resolveJobTooling } from "../src/lib/atcTools";
import { postProcessorRegistry } from "../src/lib/postProcessors";
import type { Part, Settings } from "../src/types";

function baseSettings(overrides: Partial<Settings> = {}): Settings {
  return {
    ...DEFAULT_SETTINGS,
    ...overrides,
    cncSimulation: {
      ...DEFAULT_SETTINGS.cncSimulation,
      ...(overrides.cncSimulation ?? {}),
    },
  };
}

function rectPart(name: string, w: number, h: number, cabId = "c1"): Part {
  return {
    cabId,
    cabName: "Test Cab",
    name,
    w,
    h,
    qty: 1,
    material: "plywood",
    thickness: 16.5,
    band: {},
    note: "",
    holes: [],
    grooves: [],
  };
}

function placedRect(name: string, x: number, y: number, w: number, h: number, instanceKey?: string): PlacedPart {
  return {
    part: rectPart(name, w, h),
    x,
    y,
    w,
    h,
    rotated: false,
    ...(instanceKey ? { instanceKey } : {}),
  };
}

// 1. Sub-column divider rail holes + nested section top offsets
{
  const S = baseSettings({
    railHoleTopOffset1: 70,
    railHoleTopOffset2: 102,
    railHoleDepth: 1,
  });
  const cab = makeCabinet("tall", 1200, 2200, 575, "Nested Subcol");
  cab.hasToeKick = false;
  cab.rows = [
    {
      id: "r1",
      h: 2200 - 2 * S.bodyThk,
      columns: [
        {
          id: "c1",
          w: 1200 - 2 * S.bodyThk,
          shelves: 0,
          drawers: 0,
          door: "none",
          rail: "off",
          rows: [
            {
              id: "sr1",
              h: 900,
              columns: [
                { id: "sc1", w: 500, shelves: 0, drawers: 0, door: "none", rail: "single" },
                { id: "sc2", w: 500, shelves: 0, drawers: 0, door: "none", rail: "off" },
              ],
            },
            {
              id: "sr2",
              h: 1200,
              columns: [{ id: "sc3", w: 1000, shelves: 0, drawers: 0, door: "none", rail: "off" }],
            },
          ],
        },
      ],
    },
  ];
  const parts = generateCabinetParts(cab, S);
  const subDiv = parts.find((p) => p.name.startsWith("Sub col divider"));
  assert.ok(subDiv, "Expected Sub col divider to be generated");
  const subDivRailHoles = subDiv.holes.filter((h) => h.kind === "rail");
  assert.equal(subDivRailHoles.length, 2, "Sub col divider must receive 2 hanging rail pilot holes");
  for (const h of subDivRailHoles) {
    assert.equal(h.depth, 1, "Rail hole depth must stay 1mm");
    assert.ok(Math.abs(h.x - subDiv.w / 2) < 0.01, "Rail hole X must be centered on divider width");
  }
  const divYs = subDivRailHoles.map((h) => h.y).sort((a, b) => a - b);
  assert.ok(
    Math.abs(divYs[1] - (subDiv.h - 70)) < 0.2,
    `Upper divider rail hole (${divYs[1]}) must be 70mm from divider top (${subDiv.h})`,
  );
  assert.ok(
    Math.abs(divYs[0] - (subDiv.h - 102)) < 0.2,
    `Lower divider rail hole (${divYs[0]}) must be 102mm from divider top (${subDiv.h})`,
  );

  // Outer Side panel L must measure from the nested sub-row top, NOT the 2200mm cabinet top!
  const sideL = parts.find((p) => p.name === "Side panel L");
  assert.ok(sideL, "Expected Side panel L");
  const sideRailHoles = sideL.holes.filter((h) => h.kind === "rail");
  assert.equal(sideRailHoles.length, 2, "Side panel L must receive 2 rail holes for the nested sub-row");
  const maxSideY = Math.max(...sideRailHoles.map((h) => h.y));
  assert.ok(
    maxSideY < 1000,
    `Side panel L rail hole Y (${maxSideY}) must reference nested sub-row top, not full cabinet height (${sideL.h})`,
  );
}

// 2. Main row vertical divider rail holes when rail is inside a lower nested sub-row
{
  const S = baseSettings({ railHoleTopOffset1: 70, railHoleTopOffset2: 102, railHoleDepth: 1 });
  const cab = makeCabinet("tall", 1200, 2200, 575, "Main Div Nested");
  cab.hasToeKick = false;
  cab.rows = [
    {
      id: "r1",
      h: 2200 - 2 * S.bodyThk,
      columns: [
        { id: "c1", w: 500, shelves: 0, drawers: 0, door: "none", rail: "off" },
        {
          id: "c2",
          w: 600,
          shelves: 0,
          drawers: 0,
          door: "none",
          rail: "off",
          rows: [
            {
              id: "sr1",
              h: 900,
              columns: [{ id: "sc1", w: 600, shelves: 0, drawers: 0, door: "none", rail: "single" }],
            },
            {
              id: "sr2",
              h: 1200,
              columns: [{ id: "sc2", w: 600, shelves: 0, drawers: 0, door: "none", rail: "off" }],
            },
          ],
        },
      ],
    },
  ];
  const parts = generateCabinetParts(cab, S);
  const mainDiv = parts.find((p) => p.name.startsWith("Vertical divider R1C1"));
  assert.ok(mainDiv, "Expected Vertical divider R1C1");
  const divRailHoles = mainDiv.holes.filter((h) => h.kind === "rail");
  assert.equal(divRailHoles.length, 2, "Main vertical divider must receive 2 rail holes");
  const maxY = Math.max(...divRailHoles.map((h) => h.y));
  assert.ok(
    maxY < 1000,
    `Main vertical divider rail hole Y (${maxY}) must reference nested sub-row top instead of full divider top (${mainDiv.h})`,
  );
}

// 3. Real-gap measurement & CNC auto 4mm / 6mm bit resolution
{
  const S = baseSettings({
    bitDiameter: 4,
    partClearance: 4.01,
    cncSimulation: { ...DEFAULT_SETTINGS.cncSimulation, cutBitMode: "auto-from-gap" },
  });
  const profile = S.machineProfiles?.[0];
  assert.ok(profile, "Expected default machine profile");

  // 3a. Untagged sheet with 6.01mm gap -> Ø6mm
  const sheet6: Sheet = {
    index: 0,
    key: "plywood:16.5",
    material: "plywood",
    matId: null,
    thickness: 16.5,
    sheetW: 1220,
    sheetH: 2440,
    placed: [
      placedRect("A", 10, 10, 300, 400),
      placedRect("B", 316.01, 10, 300, 400),
    ],
    offcuts: [],
    util: 0.1,
    usedArea: 240000,
    strategy: "test",
  };
  assert.equal(measureSheetMinPartGapMm(sheet6.placed), 6.01);
  const cp6 = resolveSheetCutParams(sheet6, S);
  assert.equal(cp6.bitMm, 6, "Untagged sheet with 6.01mm gap must resolve to 6mm bit");
  assert.equal(cp6.gapMm, 6.01);
  const tool6 = resolveJobTooling(profile, cp6.gapMm, "auto-from-gap");
  assert.equal(tool6.cutTool?.diameter, 6, "CNC tooling must auto-pick Ø6mm bit");

  // 3b. Untagged roomy sheet with 20mm gap -> still Ø6mm
  const sheetRoomy: Sheet = {
    ...sheet6,
    placed: [
      placedRect("A", 10, 10, 300, 400),
      placedRect("B", 330, 10, 300, 400),
    ],
  };
  const cpRoomy = resolveSheetCutParams(sheetRoomy, S);
  assert.equal(cpRoomy.bitMm, 6, "Untagged roomy sheet (>=6.01mm gap) must resolve to 6mm bit");
  assert.equal(resolveJobTooling(profile, cpRoomy.gapMm, "auto-from-gap").cutTool?.diameter, 6);

  // 3c. Untagged sheet with 4.01mm gap -> Ø4mm
  const sheet4: Sheet = {
    ...sheet6,
    placed: [
      placedRect("A", 10, 10, 300, 400),
      placedRect("B", 314.01, 10, 300, 400),
    ],
  };
  assert.equal(measureSheetMinPartGapMm(sheet4.placed), 4.01);
  const cp4 = resolveSheetCutParams(sheet4, S);
  assert.equal(cp4.bitMm, 4, "Untagged sheet with 4.01mm gap must resolve to 4mm bit");
  assert.equal(resolveJobTooling(profile, cp4.gapMm, "auto-from-gap").cutTool?.diameter, 4);

  // 3d. Tagged 6mm sheet whose parts were moved to 5.8mm -> safety step-down to Ø4mm
  const sheetTightened: Sheet = {
    ...sheet6,
    recommendedCutBitMm: 6,
    effectiveGapMm: 6.01,
    bitDecisionReason: "group-6mm",
    placed: [
      placedRect("A", 10, 10, 300, 400),
      placedRect("B", 315.8, 10, 300, 400),
    ],
  };
  const cpTight = resolveSheetCutParams(sheetTightened, S);
  assert.equal(cpTight.bitMm, 4, "Tagged 6mm sheet with actual 5.8mm gap must step down to 4mm");
  assert.equal(resolveCutBitFromGap(cpTight.gapMm), 4);
  assert.equal(resolveJobTooling(profile, cpTight.gapMm, "auto-from-gap").cutTool?.diameter, 4);

  // 3e. applyManualPlacementsToGroups re-measures gap and updates bit metadata
  const grp: NestGroup = {
    key: "plywood:16.5",
    label: "Plywood",
    material: "plywood",
    matId: null,
    thickness: 16.5,
    sheetW: 1220,
    sheetH: 2440,
    sheets: [
      {
        ...sheet6,
        recommendedCutBitMm: 4,
        effectiveGapMm: 4.01,
        bitDecisionReason: "kept-4mm",
        placed: [
          placedRect("A", 10, 10, 300, 400, "kA"),
          placedRect("B", 314.01, 10, 300, 400, "kB"),
        ],
      },
    ],
    totalArea: 240000,
    partCount: 2,
    avgUtil: 0.1,
    unplaced: 0,
    unplacedParts: [],
    strategy: "test",
  };
  const moved = applyManualPlacementsToGroups(
    [grp],
    { kB: { sheetIndex: 0, x: 320, y: 10, rotated: false } },
    S,
  );
  const sMoved = moved[0].sheets[0];
  assert.equal(sMoved.recommendedCutBitMm, 6, "Manual move to 10mm gap must promote sheet to 6mm");
  assert.equal(sMoved.bitDecisionReason, "manual-measured");
  assert.equal(sMoved.effectiveGapMm, 10);
}

// 4. Spare toe-kick fill respects a promoted 6.01mm sheet's gap
{
  const S = baseSettings({
    bitDiameter: 4,
    partClearance: 4.01,
    fillSpareToeKicks: true,
    spareToeKickWidths: [115, 110, 100, 90, 80],
  });
  const grp6: NestGroup = {
    key: "plywood:16.5",
    label: "Plywood",
    material: "plywood",
    matId: null,
    thickness: 16.5,
    sheetW: 1220,
    sheetH: 2440,
    sheets: [
      {
        index: 0,
        key: "plywood:16.5",
        material: "plywood",
        matId: null,
        thickness: 16.5,
        sheetW: 1220,
        sheetH: 2440,
        recommendedCutBitMm: 6,
        effectiveGapMm: 6.01,
        bitDecisionReason: "sheet-expand-6mm",
        placed: [placedRect("Side", 6.01, 6.01, 500, 2000)],
        offcuts: [],
        util: 0.3,
        usedArea: 1000000,
        strategy: "test",
      },
    ],
    totalArea: 1000000,
    partCount: 1,
    avgUtil: 0.3,
    unplaced: 0,
    unplacedParts: [],
    strategy: "test",
  };
  const filled = fillQarnawiSpareToeKicks(grp6, S);
  const gapAfterFill = measureSheetMinPartGapMm(filled.sheets[0].placed);
  assert.ok(
    gapAfterFill === null || gapAfterFill >= 6.0,
    `Spare toe kicks must preserve >=6.01mm gap on 6mm sheet (got ${gapAfterFill}mm)`,
  );
}

// 5. Machine-Specific Dialects default resolves to Syntec 6MA ATC (.TXT)
{
  const allDialects = postProcessorRegistry.listProfiles();
  const exact = allDialects.find((d) => d.model.toLowerCase().includes("syntec 6ma atc"));
  assert.ok(exact, "Expected Syntec 6MA ATC dialect in postProcessorRegistry");
  assert.equal(exact.fileExtension, ".TXT", "Syntec 6MA ATC file extension must be .TXT");
}

console.log("PASS dividerRailGapDialect.regression.test.ts");
