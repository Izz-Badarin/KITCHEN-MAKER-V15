import assert from "node:assert/strict";
import { makeCabinet, DEFAULT_SETTINGS, migrateSettings } from "../src/lib/defaults";
import { generateCabinetParts } from "../src/lib/model";
import {
  applyManualPlacementsToGroups,
  fillQarnawiSpareToeKicks,
  filterNestGroupsByMaterial,
  measureSheetMinPartGapMm,
  resolveSheetCutParams,
  type NestGroup,
  type PlacedPart,
  type Sheet,
} from "../src/lib/nesting";
import {
  IZZAT_MACHINE_PROFILE_ID,
  MIN_CNC_PLUNGE_RATE,
  QARNAWI_MACHINE_PROFILE_ID,
  buildAtcPhaseSummary,
  createIzzat12ToolPreset,
  createQarnawi20ToolPreset,
  optimizeAtcOperationSequence,
  resolveCutBitFromGap,
  resolveJobTooling,
} from "../src/lib/atcTools";
import { generateToolpaths } from "../src/lib/toolpath";
import { generateCncSheetProgram, generateCncSheetToolpaths } from "../src/lib/gcode";
import { recognizePartOperations } from "../src/lib/camEngine";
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
    spareToeKickWidths: [115, 110, 105, 100, 95, 90, 85, 80, 75],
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

// 6. Izzat T5 preset (Ø4.9mm drill F6000/F9000), safe migration, and Qarnawi isolation
{
  const izzat = createIzzat12ToolPreset();
  const izzatT5 = izzat.tools.find((t) => t.toolNumber === 5);
  const izzatT6 = izzat.tools.find((t) => t.toolNumber === 6);
  assert.ok(izzatT5 && izzatT6, "Izzat profile must define T5 and T6 slots");
  assert.equal(izzatT5.enabled, true, "Izzat T5 must be enabled");
  assert.equal(izzatT5.kind, "drill", "Izzat T5 must be a drill");
  assert.equal(izzatT5.diameter, 4.9, "Izzat T5 diameter must be 4.9mm");
  assert.equal(izzatT5.feedRate, 6000, "Izzat T5 feedRate must be 6000");
  assert.equal(izzatT5.plungeRate, 9000, "Izzat T5 plungeRate must be 9000");
  assert.equal(izzatT6.feedRate, 12000, "Izzat T6 feedRate must be 12000");
  assert.equal(izzatT6.plungeRate, 9000, "Izzat T6 plungeRate must be 9000");

  // Qarnawi profile must remain untouched
  const qarnawi = createQarnawi20ToolPreset();
  const qarnawiT5 = qarnawi.tools.find((t) => t.toolNumber === 5);
  assert.ok(qarnawiT5, "Qarnawi profile must still have T5");
  assert.notEqual(qarnawiT5.toolId, izzatT5.toolId, "Qarnawi T5 must not be altered by Izzat T5 preset");

  // Legacy disabled TL-05-EMPTY migrates cleanly to enabled T5 Ø4.9mm F6000/F9000
  const legacyEmptySettings = migrateSettings({
    ...DEFAULT_SETTINGS,
    machineProfiles: [
      {
        ...izzat,
        tools: izzat.tools.map((t) =>
          t.toolNumber === 5
            ? { ...t, toolId: "TL-05-EMPTY", name: "Empty (Spare)", kind: "router" as const, toolShape: "unknown" as const, enabled: false, diameter: 0, feedRate: 0, plungeRate: 0 }
            : t,
        ),
      },
    ],
  });
  const migratedEmptyT5 = legacyEmptySettings.machineProfiles[0].tools.find((t) => t.toolNumber === 5)!;
  assert.equal(migratedEmptyT5.enabled, true, "Legacy empty Izzat T5 must migrate to enabled Ø4.9mm drill");
  assert.equal(migratedEmptyT5.toolId, "TL-05-DRILL49");
  assert.equal(migratedEmptyT5.diameter, 4.9);
  assert.equal(migratedEmptyT5.feedRate, 6000);
  assert.equal(migratedEmptyT5.plungeRate, 9000);
  assert.equal(legacyEmptySettings.cncSimulation.shelfDrawerHoleToolChoice, "t5", "Default choice must be t5");

  // Legacy unmodified TL-05-UP5 migrates cleanly to enabled T5 Ø4.9mm drill
  const legacySettings = migrateSettings({
    ...DEFAULT_SETTINGS,
    machineProfiles: [
      {
        ...izzat,
        tools: izzat.tools.map((t) =>
          t.toolNumber === 5
            ? { ...t, toolId: "TL-05-UP5", name: "T5 Upcut Groove Ø5mm", kind: "router" as const, toolShape: "upcut" as const, diameter: 5, plungeRate: 9000 }
            : t,
        ),
      },
    ],
  });
  const migratedT5 = legacySettings.machineProfiles[0].tools.find((t) => t.toolNumber === 5)!;
  assert.equal(migratedT5.enabled, true, "Legacy unmodified Izzat T5 must migrate to active Ø4.9mm drill");
  assert.equal(migratedT5.toolId, "TL-05-DRILL49");
  assert.equal(migratedT5.feedRate, 6000);
  assert.equal(migratedT5.plungeRate, 9000);

  // Legacy TL-05-DRILL49 with old F18000 plunge migrates to F6000/F9000
  const legacyDrill49Settings = migrateSettings({
    ...DEFAULT_SETTINGS,
    machineProfiles: [
      {
        ...izzat,
        tools: izzat.tools.map((t) =>
          t.toolNumber === 5
            ? { ...t, toolId: "TL-05-DRILL49", name: "T5 Drill Ø4.9mm", kind: "drill" as const, toolShape: "drill" as const, diameter: 4.9, plungeRate: 18000 }
            : t,
        ),
      },
    ],
  });
  const migratedDrill49 = legacyDrill49Settings.machineProfiles[0].tools.find((t) => t.toolNumber === 5)!;
  assert.equal(migratedDrill49.enabled, true);
  assert.equal(migratedDrill49.feedRate, 6000);
  assert.equal(migratedDrill49.plungeRate, 9000);

  // Custom user-edited T5 on Izzat profile must be preserved
  const customSettings = migrateSettings({
    ...DEFAULT_SETTINGS,
    machineProfiles: [
      {
        ...izzat,
        feed6mm12000PlungeAll9000MigratedV1: true,
        tools: izzat.tools.map((t) =>
          t.toolNumber === 5
            ? { ...t, toolId: "CUSTOM-T5", name: "My Custom T5", kind: "router" as const, toolShape: "downcut" as const, diameter: 5.5, plungeRate: 11000 }
            : t,
        ),
      },
    ],
  });
  const preservedT5 = customSettings.machineProfiles[0].tools.find((t) => t.toolNumber === 5)!;
  assert.equal(preservedT5.toolId, "CUSTOM-T5", "Custom Izzat T5 must not be overwritten");
  assert.equal(preservedT5.diameter, 5.5);
  assert.equal(preservedT5.plungeRate, 11000);
}

// 7. Shelf & slide hole routing on Izzat uses T5 (Ø4.9mm drill); ALL Ø6mm holes on both profiles use T6 straight drill
{
  const izzat = createIzzat12ToolPreset();
  const qarnawi = createQarnawi20ToolPreset();
  const samplePart: Part = {
    ...rectPart("Side panel L", 560, 720),
    thickness: 16.5,
    holes: [
      { x: 50, y: 200, dia: 4, depth: 12, kind: "shelf" },
      { x: 50, y: 232, dia: 4.9, depth: 12, kind: "shelf" },
      { x: 50, y: 120, dia: 4.9, depth: 12, kind: "slide" },
      { x: 280, y: 650, dia: 4, depth: 1, kind: "rail" },
      { x: 500, y: 400, dia: 35, depth: 13, kind: "hinge" },
      { x: 70, y: 70, dia: 6, depth: 12, kind: "fitting" },
    ],
    grooves: [{ x1: 18, y1: 0, x2: 18, y2: 720, width: 8, depth: 8, kind: "back-groove" }],
  };

  // Default on Izzat routes shelf & slide holes straight to T5, Ø6mm straight to T6, rail marks to T4
  const pathsIzzat = generateToolpaths(samplePart, izzat);
  const hole0 = pathsIzzat.find((p) => p.id === "hole-0");
  const hole1 = pathsIzzat.find((p) => p.id === "hole-1");
  const hole2 = pathsIzzat.find((p) => p.id === "hole-2");
  const railHole = pathsIzzat.find((p) => p.id === "hole-3");
  const hingeHole = pathsIzzat.find((p) => p.id.startsWith("hole-4"));
  const hole6mmIzzat = pathsIzzat.find((p) => p.id === "hole-5");
  assert.equal(hole0?.toolNumber, 4, "4mm shelf hole stays on T4 (smaller than Ø4.9mm T5 drill)");
  assert.equal(hole1?.toolNumber, 5, "4.9mm shelf hole routes to Izzat T5");
  assert.equal(hole1?.radius, 0, "Izzat T5 4.9mm shelf hole uses straight plunge");
  assert.equal(hole2?.toolNumber, 5, "4.9mm slide hole routes to Izzat T5");
  assert.equal(hole2?.radius, 0, "Izzat T5 4.9mm slide hole uses straight plunge");
  assert.equal(railHole?.toolNumber, 4, "1mm rail mark must stay on T4");
  assert.equal(railHole?.depth, 1, "1mm rail mark depth must stay 1mm");
  assert.notEqual(hingeHole?.toolNumber, 5, "35mm hinge cup must never route to T5");
  assert.equal(hole6mmIzzat?.toolNumber, 6, "Ø6mm hole routes straight to T6 on Izzat");
  assert.equal(hole6mmIzzat?.radius, 0, "Ø6mm hole on T6 must be a straight plunge (no clearance orbit)");

  // Explicit "t4" override on Izzat still lets operator fall back to T4 for shelf/slide holes
  const pathsOverrideT4 = generateToolpaths(samplePart, izzat, undefined, { shelfDrawerHoleToolChoice: "t4" });
  assert.equal(pathsOverrideT4.find((p) => p.id === "hole-1" || p.id.startsWith("hole-1-"))?.toolNumber, 4);
  assert.equal(pathsOverrideT4.find((p) => p.id === "hole-2" || p.id.startsWith("hole-2-"))?.toolNumber, 4);
  assert.equal(pathsOverrideT4.find((p) => p.id === "hole-5")?.toolNumber, 6, "Ø6mm still uses T6 straight drill");

  const opsT5 = recognizePartOperations(samplePart, izzat, baseSettings());
  assert.equal(opsT5[0].toolNumber, 4, "4mm shelf op stays on T4");
  assert.equal(opsT5[1].toolNumber, 5);
  assert.equal(opsT5[2].toolNumber, 5);
  assert.equal(opsT5[3].toolNumber, 4, "Rail mark op must stay on T4");
  assert.equal(opsT5[5].toolNumber, 6, "Ø6mm op must route to T6");
  assert.equal(opsT5[5].entryStrategy, "plunge");

  // Qarnawi shelf/slide holes stay on T4 (not T5), while Ø6mm holes route straight to T6!
  const pathsQ = generateToolpaths(samplePart, qarnawi);
  assert.equal(pathsQ.find((p) => p.id === "hole-0")?.toolNumber, 4);
  assert.equal(pathsQ.find((p) => p.id === "hole-5")?.toolNumber, 6, "Ø6mm hole routes straight to T6 on Qarnawi");
  assert.equal(pathsQ.find((p) => p.id === "hole-5")?.radius, 0, "Ø6mm hole on T6 must be a straight plunge on Qarnawi");

  const sheetForDrill: Sheet = {
    index: 0,
    key: "plywood@16.5@def",
    material: "plywood",
    matId: null,
    thickness: 16.5,
    sheetW: 1220,
    sheetH: 2440,
    placed: [{ part: samplePart, x: 20, y: 20, w: samplePart.w, h: samplePart.h, rotated: false }],
    offcuts: [],
    util: 0.2,
    usedArea: samplePart.w * samplePart.h,
    strategy: "test",
  };
  const gcodeIzzat = generateCncSheetProgram(
    sheetForDrill,
    izzat,
    { stockWidth: 1220, stockHeight: 2440, stockThickness: 16.5, safeZ: 70, origin: "bottom-left", clamps: [] },
    { grooveDepth: 8, tabCount: 0, tabWidth: 0, tabThickness: 0, sheetMargin: 10 },
  );
  assert.match(gcodeIzzat.program, /\bT5\b/, "Generated G-code must call T5 for shelf/slide holes on Izzat");
  assert.match(gcodeIzzat.program, /\bT6\b/, "Generated G-code must call T6 for Ø6mm holes on Izzat");
  assert.match(gcodeIzzat.program, /G0 Z16\.5000\r?\nG1 Z4\.5000 F9000/, "Straight drill must rapid to stock top (Z16.5000) then plunge single pass to Z4.5000 at F9000");
  assert.ok(IZZAT_MACHINE_PROFILE_ID !== QARNAWI_MACHINE_PROFILE_ID);
}

// 8. Non-nested multi-row cabinet lower row rail holes reference row top, not cabinet top; unrelated divider stays clean
{
  const S = baseSettings({ railHoleTopOffset1: 70, railHoleTopOffset2: 102, railHoleDepth: 1 });
  const cab = makeCabinet("tall", 1200, 2200, 575, "Multi-Row Rail");
  cab.hasToeKick = false;
  cab.rows = [
    {
      id: "r1",
      h: 900,
      columns: [
        { id: "c1", w: 580, shelves: 0, drawers: 0, door: "none", rail: "single" },
        { id: "c2", w: 580, shelves: 0, drawers: 0, door: "none", rail: "off" },
      ],
    },
    {
      id: "r2",
      h: 1264,
      columns: [
        { id: "c3", w: 580, shelves: 2, drawers: 0, door: "none", rail: "off" },
        { id: "c4", w: 580, shelves: 2, drawers: 0, door: "none", rail: "off" },
      ],
    },
  ];
  const parts = generateCabinetParts(cab, S);
  const sideL = parts.find((p) => p.name === "Side panel L")!;
  const divR1 = parts.find((p) => p.name.startsWith("Vertical divider R1C1"))!;
  const divR2 = parts.find((p) => p.name.startsWith("Vertical divider R2C1"))!;
  const sideR = parts.find((p) => p.name === "Side panel R")!;
  const sideLRails = sideL.holes.filter((h) => h.kind === "rail");
  assert.equal(sideLRails.length, 2, "Lower row Side L must receive 2 rail holes");
  assert.ok(Math.max(...sideLRails.map((h) => h.y)) < 900, "Lower row outer side rail holes must measure from row top, not cabinet top");
  assert.equal(divR1.holes.filter((h) => h.kind === "rail").length, 2, "Owning divider R1C1 must receive 2 rail holes");
  assert.equal(divR2.holes.filter((h) => h.kind === "rail").length, 0, "Unrelated divider R2C1 must NOT receive rail holes");
  assert.equal(sideR.holes.filter((h) => h.kind === "rail").length, 0, "Opposite non-rail Side R must NOT receive rail holes");
}

// 9. filterNestGroupsByMaterial isolates 2-segment dropdown keys against 3-segment NestGroup.key values
{
  const S = baseSettings();
  const plyId = S.plyMaterials[0]?.id ?? "def";
  const makeGrp = (key: string, material: NestGroup["material"], matId: string | null): NestGroup => ({
    key,
    label: key,
    material,
    matId,
    thickness: 18,
    sheetW: 1220,
    sheetH: 2440,
    sheets: [],
    totalArea: 0,
    partCount: 1,
    avgUtil: 0.5,
    unplaced: 0,
    unplacedParts: [],
    strategy: "test",
  });
  const allGroups = [
    makeGrp(`plywood@18@${plyId}`, "plywood", plyId),
    makeGrp("mdf@18@def", "mdf", null),
    makeGrp(`back@6@${plyId}`, "back", plyId),
  ];
  assert.equal(filterNestGroupsByMaterial(allGroups, "all", S).length, 3);
  const onlyPly = filterNestGroupsByMaterial(allGroups, `plywood@${plyId}`, S);
  assert.deepEqual(onlyPly.map((g) => g.material), ["plywood"]);
  const onlyMdf = filterNestGroupsByMaterial(allGroups, "mdf@def", S);
  assert.deepEqual(onlyMdf.map((g) => g.material), ["mdf"]);
  const onlyBack = filterNestGroupsByMaterial(allGroups, `back@${plyId}`, S);
  assert.deepEqual(onlyBack.map((g) => g.material), ["back"]);
}

// 10. Mixed 6mm / 4mm small-part cutting (shortest side <= 120mm) in strict arrange-number order
{
  const makeMixedSheet = (): Sheet => {
    const p0: Part = {
      ...rectPart("SideBig", 500, 700),
      thickness: 16.5,
      holes: [
        { x: 50, y: 50, dia: 4.9, depth: 12, kind: "shelf" },
        { x: 100, y: 50, dia: 6, depth: 12, kind: "fitting" },
      ],
      grooves: [{ x1: 0, y1: 12, x2: 500, y2: 17.85, width: 5.85, kind: "drawer" }],
    };
    const p1: Part = { ...rectPart("Aux120", 120, 700), thickness: 16.5 };
    const p2: Part = { ...rectPart("Kick115", 115, 700), thickness: 16.5 };
    const p3: Part = { ...rectPart("DoorBig", 400, 600), thickness: 16.5 };
    const p4: Part = { ...rectPart("StripRot", 600, 100), thickness: 16.5 };
    return {
      index: 0,
      key: "plywood@16.5@mixed-6-4",
      material: "plywood",
      matId: null,
      thickness: 16.5,
      sheetW: 1220,
      sheetH: 2440,
      placed: [
        { part: p0, x: 10, y: 10, w: p0.w, h: p0.h, rotated: false },
        { part: p1, x: 530, y: 10, w: p1.w, h: p1.h, rotated: false },
        { part: p2, x: 670, y: 10, w: p2.w, h: p2.h, rotated: false },
        { part: p3, x: 10, y: 740, w: p3.w, h: p3.h, rotated: false },
        { part: p4, x: 440, y: 740, w: p4.w, h: p4.h, rotated: false },
      ],
      offcuts: [],
      util: 0.4,
      usedArea: 1,
      strategy: "test",
    };
  };

  const mixedSheet = makeMixedSheet();
  const izzat6 = { ...createIzzat12ToolPreset(), activeCutToolNumber: 6 };
  const qarnawi6 = { ...createQarnawi20ToolPreset(), activeCutToolNumber: 6 };
  const arrangeOrder = [0, 1, 2, 3, 4];

  // 10a. Izzat: strict single-pass T5 -> T4 -> T6 with ALL profiles (including ≤120mm strips) kept on T6
  const izzatPaths = generateCncSheetToolpaths(mixedSheet, izzat6, 6.01, 10, arrangeOrder, {}, [], {
    shelfDrawerHoleToolChoice: "t5",
  });
  const izzatSummary = buildAtcPhaseSummary(izzatPaths, izzat6);
  assert.deepEqual(
    izzatSummary.phases.map((p) => p.toolNumber),
    [5, 4, 6],
    `Izzat Ø6mm sheet must strictly sequence T5 -> T4 -> T6, got ${izzatSummary.phases.map((p) => `T${p.toolNumber}`).join(" -> ")}`,
  );
  const izzatProfiles = izzatPaths.filter((p) => p.kind === "profile");
  assert.deepEqual(
    izzatProfiles.map((p) => p.id),
    arrangeOrder.map((i) => `part-${i + 1}-part-profile`),
    "Izzat profiles must follow strict arrange-number order",
  );
  assert.ok(
    izzatProfiles.every((p) => p.toolNumber === 6 && p.toolDiameter === 6),
    "Izzat Ø6mm sheet must keep ALL profiles (including ≤120mm strips) on T6",
  );
  // Check exact perimeter offsets (all 3mm for 6mm T6 on Izzat)
  const bigProfPts = generateToolpaths(mixedSheet.placed[0].part, izzat6).find((p) => p.kind === "profile")!.points!;
  assert.equal(Math.min(...bigProfPts.map((pt) => pt[0])), -3, "500x700 part keeps 3mm offset (6mm bit)");
  const auxProfPts = generateToolpaths(mixedSheet.placed[1].part, izzat6).find((p) => p.kind === "profile")!.points!;
  assert.equal(Math.min(...auxProfPts.map((pt) => pt[0])), -3, "Izzat 120x700 strip keeps 3mm offset (6mm bit)");
  const izzatNc = generateCncSheetProgram(
    mixedSheet,
    izzat6,
    { stockWidth: 1220, stockHeight: 2440, stockThickness: 16.5, safeZ: 70, origin: "bottom-left", clamps: [] },
    {
      grooveDepth: 10,
      tabCount: 0,
      tabWidth: 10,
      tabThickness: 2,
      sheetMargin: 6.01,
      workOffset: "G54",
      materialZZero: "bottom",
      holdDownMode: "none",
      machineHomeX: 0,
      machineHomeY: 3050,
      machineParkZ: 120,
      toolOverrides: { shelfDrawerHoleToolChoice: "t5" },
    },
  );
  assert.deepEqual(izzatNc.issues, [], "Izzat Ø6mm sheet produces zero NC errors");
  const izzatNcTools = [...izzatNc.program.matchAll(/^T(\d+)\s*$/gm)].map((m) => Number(m[1]));
  assert.deepEqual(izzatNcTools, [5, 4, 6], `G-code must emit exact T5 -> T4 -> T6 with zero repeats, got ${izzatNcTools.join(" -> ")}`);

  // 10b. Mohammed (Qarnawi): default ON -> T4 (4mm) & T6 (Ø6mm straight drill) first, then profiles [6, 4, 4, 6, 4]
  const qPaths = generateCncSheetToolpaths(mixedSheet, qarnawi6, 6.01, 10, arrangeOrder);
  const qFirstProf = qPaths.findIndex((p) => p.kind === "profile");
  assert.ok(qFirstProf > 0 && qPaths.slice(0, qFirstProf).every((p) => p.kind !== "profile"));
  assert.deepEqual(
    qPaths.slice(qFirstProf).map((p) => p.toolNumber),
    [6, 4, 4, 6, 4],
    "Mohammed profiles must switch T6 -> T4 -> T4 -> T6 -> T4 in strict arrange order",
  );

  // 10c. Toggle OFF restores uniform T6 across every profile
  const offPaths = generateCncSheetToolpaths(mixedSheet, izzat6, 6.01, 10, arrangeOrder, {}, [], {
    shelfDrawerHoleToolChoice: "t5",
    use4mmForSmallPartsOn6mmSheet: false,
  });
  assert.ok(
    offPaths.filter((p) => p.kind === "profile").every((p) => p.toolNumber === 6 && p.toolDiameter === 6),
    "Disabling toggle keeps every profile on T6 (6mm)",
  );

  // 10d. Non-6mm sheet (4mm) stays strictly on 4mm
  const izzat4 = { ...createIzzat12ToolPreset(), activeCutToolNumber: 4 };
  const sheet4Paths = generateCncSheetToolpaths(mixedSheet, izzat4, 4.01, 10, arrangeOrder, {}, [], {
    shelfDrawerHoleToolChoice: "t5",
    use4mmForSmallPartsOn6mmSheet: true,
  });
  assert.ok(
    sheet4Paths.filter((p) => p.kind === "profile").every((p) => p.toolNumber === 4 && p.toolDiameter === 4),
    "4mm sheets stay strictly on T4 (no switching)",
  );

  // 10e. Inter-part kerf safety guard: a 5.5mm gap next to a 6mm-cut part MUST block G-code generation
  // even when the neighbor is a ≤120mm strip cut with 4mm (the 6mm bit sweeps 6mm past its edge).
  const tightGapSheet: Sheet = {
    ...mixedSheet,
    placed: [
      { part: { ...rectPart("Big", 500, 700), thickness: 16.5 }, x: 10, y: 10, w: 500, h: 700, rotated: false },
      { part: { ...rectPart("Narrow", 100, 700), thickness: 16.5 }, x: 515.5, y: 10, w: 100, h: 700, rotated: false }, // 5.5mm gap!
    ],
  };
  const tightNc = generateCncSheetProgram(
    tightGapSheet,
    izzat6,
    { stockWidth: 1220, stockHeight: 2440, stockThickness: 16.5, safeZ: 70, origin: "bottom-left", clamps: [] },
    {
      grooveDepth: 10,
      tabCount: 0,
      tabWidth: 10,
      tabThickness: 2,
      sheetMargin: 6.01,
      workOffset: "G54",
      materialZZero: "bottom",
      holdDownMode: "none",
      machineHomeX: 0,
      machineHomeY: 3050,
      machineParkZ: 120,
    },
  );
  assert.equal(tightNc.program, "", "G-code must be blocked when gap <= Ø6mm bit diameter");
  assert.ok(
    tightNc.issues.some((msg) => msg.includes("gap 5.50mm") && msg.includes("Ø6mm")),
    `Expected clear gap blocker error, got: ${tightNc.issues.join(" | ")}`,
  );
}

// 11. Complete Izzat single-pass ATC tool sequencing matrix (Scenarios 1–16)
{
  const mkIzzatSheet = (parts: Part[], thickness = 16.5): Sheet => ({
    index: 0,
    key: `plywood@${thickness}@izzat-seq`,
    material: "plywood",
    matId: null,
    thickness,
    sheetW: 1220,
    sheetH: 2440,
    placed: parts.map((part, i) => ({
      part: { ...part, thickness },
      x: 10 + (i % 2) * 520,
      y: 10 + Math.floor(i / 2) * 760,
      w: part.w,
      h: part.h,
      rotated: false,
    })),
    offcuts: [],
    util: 0.4,
    usedArea: 1,
    strategy: "test",
  });
  const baseNcOpts = (margin: number) => ({
    grooveDepth: 10,
    tabCount: 0,
    tabWidth: 10,
    tabThickness: 2,
    sheetMargin: margin,
    workOffset: "G54" as const,
    materialZZero: "bottom" as const,
    holdDownMode: "none" as const,
    machineHomeX: 0,
    machineHomeY: 3050,
    machineParkZ: 120,
    toolOverrides: { shelfDrawerHoleToolChoice: "t5" as const },
  });
  const emitToolSeq = (nc: ReturnType<typeof generateCncSheetProgram>) =>
    [...nc.program.matchAll(/^T(\d+)\s*$/gm)].map((m) => Number(m[1]));

  const izzatCut6 = { ...createIzzat12ToolPreset(), activeCutToolNumber: 6 };
  const izzatCut4 = { ...createIzzat12ToolPreset(), activeCutToolNumber: 4 };
  const izzatCut3 = { ...createIzzat12ToolPreset(), activeCutToolNumber: 1 };
  const stock16 = { stockWidth: 1220, stockHeight: 2440, stockThickness: 16.5, safeZ: 70, origin: "bottom-left" as const, clamps: [] };

  const assertIzzatScenario = (
    name: string,
    profile: typeof izzatCut6,
    parts: Part[],
    margin: number,
    expectedTools: number[],
    stock = stock16,
  ) => {
    const sh = mkIzzatSheet(parts, stock.stockThickness);
    const paths = generateCncSheetToolpaths(sh, profile, margin, 10, undefined, {}, [], {
      shelfDrawerHoleToolChoice: "t5",
    });
    const phaseOrder = buildAtcPhaseSummary(paths, profile).phases.map((p) => p.toolNumber);
    assert.deepEqual(phaseOrder, expectedTools, `${name}: phase order expected ${expectedTools.join("->")}, got ${phaseOrder.join("->")}`);
    // Verify zero duplicate exact path IDs and unique tool per logical feature
    const seen = new Set<string>();
    const featTool = new Map<string, number>();
    for (const p of paths) {
      assert.ok(!seen.has(p.id), `${name}: duplicate toolpath ${p.id}`);
      seen.add(p.id);
      const fk = p.id.replace(/-(?:center|ring-\d+)$/, "");
      const prev = featTool.get(fk);
      assert.ok(prev == null || prev === p.toolNumber, `${name}: feature ${fk} split across T${prev} and T${p.toolNumber}`);
      featTool.set(fk, p.toolNumber);
    }
    const nc = generateCncSheetProgram(sh, profile, stock, baseNcOpts(margin));
    assert.deepEqual(nc.issues, [], `${name}: expected zero NC issues, got ${nc.issues.join(" | ")}`);
    assert.deepEqual(emitToolSeq(nc), expectedTools, `${name}: G-code tool sequence mismatch`);
  };

  // Scenario 1: Ø6mm cut — full (T5 4.9 -> T4 holes/grooves -> T6 6 holes/slots/profiles)
  assertIzzatScenario("S1 6mm full", izzatCut6, [
    {
      ...rectPart("Side", 450, 700),
      holes: [
        { x: 40, y: 40, dia: 4.9, depth: 12, kind: "shelf" },
        { x: 80, y: 40, dia: 4, depth: 10, kind: "rail" },
        { x: 120, y: 40, dia: 6, depth: 12, kind: "fitting" },
      ],
      grooves: [
        { x1: 0, y1: 12, x2: 450, y2: 17.85, width: 5.85, kind: "drawer" },
        { x1: 0, y1: 600, x2: 450, y2: 618.5, width: 18.5, kind: "slot" },
      ],
    },
    rectPart("NarrowRail", 100, 700),
  ], 6.01, [5, 4, 6]);

  // Scenario 2: Ø6mm cut — no T5 -> T4 -> T6
  assertIzzatScenario("S2 6mm no-T5", izzatCut6, [
    {
      ...rectPart("Drawer", 450, 400),
      holes: [{ x: 20, y: 80, dia: 6, depth: 10, kind: "fitting" }],
      grooves: [{ x1: 0, y1: 12, x2: 450, y2: 17.85, width: 5.85, kind: "drawer" }],
    },
  ], 6.01, [4, 6]);

  // Scenario 3: Ø6mm cut — no T4 -> T5 -> T6
  assertIzzatScenario("S3 6mm no-T4", izzatCut6, [
    {
      ...rectPart("SideNo4", 450, 700),
      holes: [
        { x: 40, y: 40, dia: 4.9, depth: 12, kind: "shelf" },
        { x: 120, y: 40, dia: 6, depth: 12, kind: "fitting" },
      ],
    },
  ], 6.01, [5, 6]);

  // Scenario 4/5: Ø6mm cut — profiles only -> T6 only
  assertIzzatScenario("S5 6mm profile-only", izzatCut6, [rectPart("Plain", 450, 700), rectPart("Strip", 90, 500)], 6.01, [6]);

  // Scenario 7: Ø4mm cut — full incl. wide 18.5mm linear slot (T5 -> T6 -> T4)
  assertIzzatScenario("S7 4mm full+slot", izzatCut4, [
    {
      ...rectPart("Side4", 450, 700),
      holes: [
        { x: 40, y: 40, dia: 4.9, depth: 12, kind: "shelf" },
        { x: 80, y: 40, dia: 4, depth: 10, kind: "rail" },
        { x: 120, y: 40, dia: 6, depth: 12, kind: "fitting" },
      ],
      grooves: [
        { x1: 0, y1: 12, x2: 450, y2: 17.85, width: 5.85, kind: "drawer" },
        { x1: 0, y1: 600, x2: 450, y2: 618.5, width: 18.5, kind: "slot" },
      ],
    },
  ], 4.01, [5, 6, 4]);

  // Scenario 8: Ø4mm cut — no T5 -> T6 -> T4
  assertIzzatScenario("S8 4mm no-T5", izzatCut4, [
    {
      ...rectPart("DrawerBack4", 450, 200),
      holes: [{ x: 10, y: 80, dia: 6, depth: 10, kind: "fitting" }],
      grooves: [{ x1: 0, y1: 12, x2: 450, y2: 17.85, width: 5.85, kind: "drawer" }],
    },
  ], 4.01, [6, 4]);

  // Scenario 9: Ø4mm cut — no T6 -> T5 -> T4
  assertIzzatScenario("S9 4mm no-T6", izzatCut4, [
    {
      ...rectPart("Side4No6", 450, 700),
      holes: [{ x: 40, y: 40, dia: 4.9, depth: 12, kind: "shelf" }],
      grooves: [{ x1: 0, y1: 12, x2: 450, y2: 17.85, width: 5.85, kind: "drawer" }],
    },
  ], 4.01, [5, 4]);

  // Scenario 10/11: Ø4mm cut — profiles only -> T4 only
  assertIzzatScenario("S11 4mm profile-only", izzatCut4, [rectPart("Plain4", 450, 700)], 4.01, [4]);

  // Scenario 13: Ø3mm cut — tight veneer back -> T1 only
  assertIzzatScenario(
    "S13 3mm tight-back",
    izzatCut3,
    [{ ...rectPart("Back", 450, 700), material: "back", panelKey: "back" }],
    3.01,
    [1],
    { stockWidth: 1220, stockHeight: 2440, stockThickness: 5, safeZ: 70, origin: "bottom-left", clamps: [] },
  );

  // Scenario 14: Ø35mm hinge cup (T7 on 12-tool Izzat) -> T5 -> T7 -> T6 -> T4 (on Ø4mm sheet)
  assertIzzatScenario("S14 4mm+hinge", izzatCut4, [
    {
      ...rectPart("DoorHinge", 450, 700),
      holes: [
        { x: 40, y: 40, dia: 4.9, depth: 12, kind: "shelf" },
        { x: 80, y: 120, dia: 35, depth: 12, kind: "hinge" },
        { x: 120, y: 40, dia: 6, depth: 12, kind: "fitting" },
      ],
    },
  ], 4.01, [5, 7, 6, 4]);

  // Scenario 15: 45° V-bit miter (T11 on 12-tool Izzat) runs FIRST -> T5 -> T4 -> T6 (on Ø6mm sheet)
  assertIzzatScenario("S15 6mm+miter", izzatCut6, [
    {
      ...rectPart("MiterSide", 450, 700),
      holes: [
        { x: 100, y: 120, dia: 4.9, depth: 12, kind: "shelf" },
        { x: 180, y: 120, dia: 6, depth: 12, kind: "fitting" },
      ],
      grooves: [{ x1: 60, y1: 600, x2: 450, y2: 605.85, width: 5.85, kind: "drawer" }],
      miterEdges: [
        {
          edgeId: "e-left",
          side: "left",
          mode: "miter-45",
          miterAngleDeg: 45,
          bevelFace: "back",
          toolNumber: 11,
          cutDepthMm: 15,
          skinThicknessMm: 1.5,
          centerlineOffsetMm: 15,
        },
      ],
    },
  ], 6.01, [11, 5, 4, 6]);

  // Scenario 16: Wrong-diameter shelf holes (Ø4mm -> T4, Ø6mm -> T6; T5 skipped!)
  assertIzzatScenario("S16 wrong-dia shelf holes", izzatCut6, [
    {
      ...rectPart("ShelfAlt", 450, 700),
      holes: [
        { x: 40, y: 40, dia: 4, depth: 12, kind: "shelf" },
        { x: 80, y: 40, dia: 6, depth: 12, kind: "shelf" },
      ],
    },
  ], 6.01, [4, 6]);

  // Optimizer parity check: optimizeAtcOperationSequence matches exact Izzat order on both Ø6mm and Ø4mm
  const samplePart: Part = {
    ...rectPart("OptSide", 450, 700),
    thickness: 16.5,
    holes: [
      { x: 40, y: 40, dia: 4.9, depth: 12, kind: "shelf" },
      { x: 80, y: 40, dia: 4, depth: 10, kind: "rail" },
      { x: 120, y: 40, dia: 6, depth: 12, kind: "fitting" },
      { x: 160, y: 120, dia: 35, depth: 12, kind: "hinge" },
    ],
    grooves: [{ x1: 0, y1: 12, x2: 450, y2: 17.85, width: 5.85, kind: "drawer" }],
  };
  const ops6 = recognizePartOperations(samplePart, izzatCut6, DEFAULT_SETTINGS, undefined, { shelfDrawerHoleToolChoice: "t5" });
  const plan6 = optimizeAtcOperationSequence(ops6, izzatCut6);
  assert.deepEqual(plan6.steps.map((s) => s.toolNumber), [5, 7, 4, 6], "optimizeAtcOperationSequence Ø6mm parity");
  const ops4 = recognizePartOperations(samplePart, izzatCut4, DEFAULT_SETTINGS, undefined, { shelfDrawerHoleToolChoice: "t5" });
  const plan4 = optimizeAtcOperationSequence(ops4, izzatCut4);
  assert.deepEqual(plan4.steps.map((s) => s.toolNumber), [5, 7, 6, 4], "optimizeAtcOperationSequence Ø4mm parity");
}

console.log("PASS dividerRailGapDialect.regression.test.ts");
