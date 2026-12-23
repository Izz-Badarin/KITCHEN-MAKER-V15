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
  createIzzat12ToolPreset,
  createQarnawi20ToolPreset,
  resolveCutBitFromGap,
  resolveJobTooling,
} from "../src/lib/atcTools";
import { generateToolpaths } from "../src/lib/toolpath";
import { generateCncSheetProgram } from "../src/lib/gcode";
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

// 6. Izzat T5 preset (Ø4.9mm drill, doubled plunge F18000), safe migration, and Qarnawi isolation
{
  const izzat = createIzzat12ToolPreset();
  const izzatT5 = izzat.tools.find((t) => t.toolNumber === 5);
  assert.ok(izzatT5, "Izzat profile must define T5");
  assert.equal(izzatT5.kind, "drill", "Izzat T5 must be a drill tool");
  assert.equal(izzatT5.toolShape, "drill", "Izzat T5 shape must be drill");
  assert.equal(izzatT5.diameter, 4.9, "Izzat T5 diameter must be 4.9mm");
  assert.ok(
    izzatT5.plungeRate >= MIN_CNC_PLUNGE_RATE * 2,
    `Izzat T5 plungeRate (${izzatT5.plungeRate}) must be at least double default (${MIN_CNC_PLUNGE_RATE * 2})`,
  );

  // Qarnawi profile must remain untouched
  const qarnawi = createQarnawi20ToolPreset();
  const qarnawiT5 = qarnawi.tools.find((t) => t.toolNumber === 5);
  assert.ok(qarnawiT5, "Qarnawi profile must still have T5");
  assert.notEqual(qarnawiT5.toolId, izzatT5.toolId, "Qarnawi T5 must not be altered by Izzat T5 preset");

  // Legacy unmodified TL-05-UP5 migrates cleanly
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
  assert.equal(migratedT5.kind, "drill", "Legacy unmodified Izzat T5 must migrate to drill");
  assert.equal(migratedT5.diameter, 4.9);
  assert.equal(migratedT5.plungeRate, 18000);
  assert.equal(legacySettings.cncSimulation.shelfDrawerHoleToolChoice, "ask", "Default choice must be ask");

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

// 7. Shelf & slide hole routing on Izzat T5 vs T4 (direct plunge + F18000), leaving rail/hinge/groove untouched
{
  const izzat = createIzzat12ToolPreset();
  const qarnawi = createQarnawi20ToolPreset();
  const samplePart: Part = {
    ...rectPart("Side panel L", 560, 720),
    holes: [
      { x: 50, y: 200, dia: 4, depth: 12, kind: "shelf" },
      { x: 50, y: 232, dia: 4.9, depth: 12, kind: "shelf" },
      { x: 50, y: 120, dia: 5, depth: 12, kind: "slide" },
      { x: 280, y: 650, dia: 4, depth: 1, kind: "rail" },
      { x: 500, y: 400, dia: 35, depth: 13, kind: "hinge" },
    ],
    grooves: [{ x1: 18, y1: 0, x2: 18, y2: 720, width: 8, depth: 8, kind: "back-groove" }],
  };

  // Choice "t5" on Izzat routes ONLY shelf & slide to T5 with direct plunge (radius: 0)
  const pathsT5 = generateToolpaths(samplePart, izzat, undefined, { shelfDrawerHoleToolChoice: "t5" });
  const hole0 = pathsT5.find((p) => p.id === "hole-0");
  const hole1 = pathsT5.find((p) => p.id === "hole-1");
  const hole2 = pathsT5.find((p) => p.id === "hole-2");
  const railHole = pathsT5.find((p) => p.id === "hole-3");
  const hingeHole = pathsT5.find((p) => p.id.startsWith("hole-4"));
  assert.equal(hole0?.toolNumber, 5, "4mm shelf hole must route to T5");
  assert.equal(hole0?.radius, 0, "T5 drill must use direct plunge (no helix)");
  assert.equal(hole1?.toolNumber, 5, "4.9mm shelf hole must route to T5");
  assert.equal(hole1?.radius, 0);
  assert.equal(hole2?.toolNumber, 5, "5mm slide hole must route to T5");
  assert.equal(hole2?.radius, 0);
  assert.equal(railHole?.toolNumber, 4, "1mm rail mark must stay on T4");
  assert.equal(railHole?.depth, 1, "1mm rail mark depth must stay 1mm");
  assert.notEqual(hingeHole?.toolNumber, 5, "35mm hinge cup must never route to T5");

  // CAM op recognition mirrors T5 plungeRate = 18000
  const opsT5 = recognizePartOperations(samplePart, izzat, baseSettings(), undefined, { shelfDrawerHoleToolChoice: "t5" });
  assert.equal(opsT5[0].toolNumber, 5);
  assert.equal(opsT5[0].plungeRate, 18000);
  assert.equal(opsT5[3].toolNumber, 4, "Rail mark op must stay on T4");

  // Choice "t4" or "ask" keeps shelf & slide on T4
  const pathsT4 = generateToolpaths(samplePart, izzat, undefined, { shelfDrawerHoleToolChoice: "t4" });
  const pathsAsk = generateToolpaths(samplePart, izzat, undefined, { shelfDrawerHoleToolChoice: "ask" });
  assert.equal(pathsT4.find((p) => p.id === "hole-0")?.toolNumber, 4);
  assert.equal(pathsT4.find((p) => p.id === "hole-2" || p.id.startsWith("hole-2-"))?.toolNumber, 4);
  assert.equal(pathsAsk.find((p) => p.id === "hole-0")?.toolNumber, 4);

  // Even with "t5", Qarnawi profile must never switch to Izzat T5
  const pathsQ = generateToolpaths(samplePart, qarnawi, undefined, { shelfDrawerHoleToolChoice: "t5" });
  assert.notEqual(pathsQ.find((p) => p.id === "hole-0")?.toolNumber, 5);

  // G-code sheet output emits T5 and F18000 plunge feed when chosen
  const sheetForT5: Sheet = {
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
  const gcodeT5 = generateCncSheetProgram(
    sheetForT5,
    izzat,
    { stockWidth: 1220, stockHeight: 2440, stockThickness: 16.5, safeZ: 70, origin: "bottom-left", clamps: [] },
    { grooveDepth: 8, tabCount: 0, tabWidth: 0, tabThickness: 0, sheetMargin: 10, toolOverrides: { shelfDrawerHoleToolChoice: "t5" } },
  );
  assert.match(gcodeT5.program, /\bT5\b/, "Generated G-code must call T5 when chosen");
  assert.match(gcodeT5.program, /F18000\b/, "Generated G-code must emit doubled plunge rate F18000 for T5");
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

console.log("PASS dividerRailGapDialect.regression.test.ts");
