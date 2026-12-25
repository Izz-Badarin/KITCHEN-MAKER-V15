import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet, mkColumn, mkDoor } from "../src/lib/defaults";
import { appliedFrontThickness, doorDims, generateCabinetParts } from "../src/lib/model";
import {
  UNIFIED_DOOR_STYLE_OPTIONS,
  applyUnifiedDoorStyle,
  describeDoorStyle,
  resolveUnifiedDoorStyle,
} from "../src/lib/constructionViz";
import {
  buildPositionedMultiWallCabinets,
  solveMultiWallAssembly,
  solveStudioElements,
} from "../src/lib/assemblyModel";
import {
  A3_H,
  A3_W,
  buildAssemblyHtmlReport,
  buildFrontElevationSheetSvg,
  buildSideElevationSheetSvg,
  buildTopPlanSheetSvg,
} from "../src/lib/assemblyDrawings";
import { buildCabinetStudioReportHtml } from "../src/lib/cabinetStudioReport";
import type { Cabinet, CabinetRun, Settings, StudioPresentationElement } from "../src/types";

function check(label: string, fn: () => void) {
  fn();
  console.log(`  PASS  ${label}`);
}

const S: Settings = { ...DEFAULT_SETTINGS, doorGap: 2, mdfThk: 18, bodyThk: 18, backThk: 6 };

function makeWardrobe(id = "w1", width = 800, height = 2400, depth = 600): Cabinet {
  const cab = makeCabinet("tall", width, height, depth, `Wardrobe ${id}`, S);
  cab.id = id;
  cab.name = `Wardrobe ${id}`;
  cab.width = width;
  cab.height = height;
  cab.depth = depth;
  cab.hasFronts = true;
  cab.rows = [
    {
      id: `${id}-r1`,
      h: height - (cab.kickHeight ?? 100),
      columns: [
        {
          ...mkColumn(),
          id: `${id}-c1`,
          w: 1,
          shelves: 3,
          door: {
            ...mkDoor("double", "mdf"),
            style: "overlay",
            material: "mdf",
            finish: "white",
          },
        },
      ],
    },
  ];
  return cab;
}

console.log("=== studioCriticalUpgrade.regression.test.ts ===");

// Test A: 800x2400x600 wardrobe cycling all 4 unified Door Styles
check("Test A: Unified 4-mode Door Style cycling preserves dims & material", () => {
  assert.equal(UNIFIED_DOOR_STYLE_OPTIONS.length, 4);
  const cab = makeWardrobe("ta-1", 800, 2400, 600);
  const baseDoor = cab.rows![0].columns[0].door!;
  const baseDims = doorDims(cab.width - 2 * S.bodyThk, 2300, baseDoor, S);

  for (const style of ["standard-mdf", "black-frame-glass", "engraved-mdf", "finger-pull-mdf"] as const) {
    const next = applyUnifiedDoorStyle(baseDoor, style, S);
    assert.equal(resolveUnifiedDoorStyle(next, S), style, `Expected style ${style}`);
    assert.equal(next.material, "mdf", "Door material must not mutate when cycling visual style");
    const nextDims = doorDims(cab.width - 2 * S.bodyThk, 2300, next, S);
    assert.deepEqual(nextDims, baseDims, "Door cut dimensions must remain unchanged across styles");
    assert.ok(describeDoorStyle(next, S).length > 5, "Door style description must be non-empty");
  }
});

// Test B: Overlay Studio door flush mount on carcass front plane (u.z) + original door replacement
check("Test B: Overlay Studio door mounts on carcass front plane (never floats +depth) and marks original doors replaced", () => {
  const cab = makeWardrobe("tb-1", 800, 2400, 600);
  const run: CabinetRun = {
    id: "run-b",
    name: "Overlay Test",
    cabinetIds: [cab.id],
    gridCells: [{ cabinetId: cab.id, row: 0, col: 0 }],
    studioElements: [
      {
        id: "sd-overlay",
        kind: "hinged-door",
        name: "Full Wardrobe Doors",
        wall: "back",
        targetCabinetIds: [cab.id],
        doorStyle: "finger-pull-mdf",
        fitMode: "overlay",
        doorGapMm: 2,
        thicknessMm: 18,
        doorCount: 2,
        replaceExistingDoors: true,
        presentationOnly: true,
      },
    ],
  };
  const multi = solveMultiWallAssembly(run, [cab], S);
  const solved = solveStudioElements(run, multi, S);
  assert.equal(solved.length, 1);
  const sd = solved[0];
  assert.equal(sd.width, 800);
  assert.equal(sd.height, 2400);
  assert.equal(sd.localZ, sd.carcassFrontZ + 2, "Overlay door must sit at carcassFrontZ + doorGap (not +depth)");
  assert.equal(sd.doorFrontZ, sd.carcassFrontZ + 2 + 18);
  assert.equal(sd.panelCount, 2);
  assert.deepEqual(sd.replacedCabinetIds, [cab.id]);
});

// Test C: L-shape multi-wall door orientation & coordinates
check("Test C: L-shape multi-wall doors align cleanly across back, left, and right walls", () => {
  const cBack = makeWardrobe("tc-b", 800, 2400, 600);
  const cLeft = makeWardrobe("tc-l", 600, 2400, 500);
  const cRight = makeWardrobe("tc-r", 700, 2400, 550);
  const run: CabinetRun = {
    id: "run-c",
    name: "U-Shape Check",
    shape: "u-shape",
    cabinetIds: [cBack.id, cLeft.id, cRight.id],
    gridCells: [
      { cabinetId: cBack.id, row: 0, col: 0, wall: "back" },
      { cabinetId: cLeft.id, row: 0, col: 0, wall: "left" },
      { cabinetId: cRight.id, row: 0, col: 0, wall: "right" },
    ],
    studioElements: [
      { id: "db", kind: "hinged-door", name: "Back Door", wall: "back", targetCabinetIds: [cBack.id], doorStyle: "engraved-mdf", presentationOnly: true },
      { id: "dl", kind: "black-frame-glass", name: "Left Glass", wall: "left", targetCabinetIds: [cLeft.id], doorStyle: "black-frame-glass", presentationOnly: true },
      { id: "dr", kind: "sliding-door", name: "Right Slide", wall: "right", targetCabinetIds: [cRight.id], doorStyle: "finger-pull-mdf", presentationOnly: true },
    ],
  };
  const multi = solveMultiWallAssembly(run, [cBack, cLeft, cRight], S);
  const positioned = buildPositionedMultiWallCabinets(multi);
  assert.equal(positioned.find((p) => p.id.startsWith("tc-b"))?.plan?.rotDeg, 0);
  assert.equal(positioned.find((p) => p.id.startsWith("tc-l"))?.plan?.rotDeg, -90);
  assert.equal(positioned.find((p) => p.id.startsWith("tc-r"))?.plan?.rotDeg, 90);

  const solved = solveStudioElements(run, multi, S);
  assert.equal(solved.length, 3);
  for (const s of solved) {
    assert.ok(s.localZ === s.carcassFrontZ + s.doorGapMm, `Wall ${s.wall} door must mount flush on its carcass front plane`);
  }
});

// Test D: Cover panel fitting w/ default Flush Back to Door Front Face on mixed-depth cabinets
check("Test D: Cover panels default to flush-back-to-door on mixed depths with reveal & overhang", () => {
  const cShallow = makeWardrobe("td-s", 600, 2400, 500);
  const cDeep = makeWardrobe("td-d", 800, 2400, 600);
  const run: CabinetRun = {
    id: "run-d",
    name: "Mixed Depth Covers",
    cabinetIds: [cShallow.id, cDeep.id],
    gridCells: [
      { cabinetId: cShallow.id, row: 0, col: 0 },
      { cabinetId: cDeep.id, row: 0, col: 1 },
    ],
    studioElements: [
      { id: "cv-l", kind: "side-cover-l", name: "Left Cover", wall: "back", targetCabinetIds: [], thicknessMm: 18, presentationOnly: true },
      { id: "cv-r", kind: "side-cover-r", name: "Right Cover (overhang)", wall: "back", targetCabinetIds: [], thicknessMm: 18, overhangMm: 10, presentationOnly: true },
      { id: "cv-t", kind: "top-cover", name: "Top Cover (reveal)", wall: "back", targetCabinetIds: [], thicknessMm: 18, revealMm: 4, presentationOnly: true },
      { id: "cv-b", kind: "bottom-cover", name: "Bottom Cover", wall: "back", targetCabinetIds: [], thicknessMm: 18, coverAlign: "flush-back-to-carcass", presentationOnly: true },
      { id: "fl-l", kind: "filler", name: "Left Filler", wall: "back", targetCabinetIds: [], fillerSide: "left", widthOverrideMm: 60, thicknessMm: 18, presentationOnly: true },
    ],
  };
  const multi = solveMultiWallAssembly(run, [cShallow, cDeep], S);
  const solved = solveStudioElements(run, multi, S);
  const byId = new Map(solved.map((s) => [s.element.id, s]));

  const frontT = appliedFrontThickness(cDeep, S);
  const left = byId.get("cv-l")!;
  assert.equal(left.coverAlign, "flush-back-to-door");
  assert.equal(left.localZ, left.rearFlushZ, "Rear of default cover must anchor flush to rear wall plane");
  assert.equal(left.doorFrontZ, left.carcassFrontZ + S.doorGap + frontT, "Default cover must reach door front face");

  const right = byId.get("cv-r")!;
  assert.equal(right.doorFrontZ, left.doorFrontZ + 10, "Overhang must extend front plane by +10mm");

  const top = byId.get("cv-t")!;
  assert.equal(top.doorFrontZ, left.doorFrontZ - 4, "Reveal must set back front plane by -4mm");

  const bot = byId.get("cv-b")!;
  assert.equal(bot.doorFrontZ, bot.carcassFrontZ, "flush-back-to-carcass must stop at carcass front face");

  const filler = byId.get("fl-l")!;
  assert.equal(filler.width, 60);
  assert.equal(filler.localX, -60, "Left filler must sit to the left of minX");
});

// Test E: Dynamic resize auto-updates Studio doors & covers without drift
check("Test E: Dynamic resize auto-recomputes Studio doors and covers", () => {
  const cab = makeWardrobe("te-1", 800, 2400, 600);
  const run: CabinetRun = {
    id: "run-e",
    name: "Resize Check",
    cabinetIds: [cab.id],
    gridCells: [{ cabinetId: cab.id, row: 0, col: 0 }],
    studioElements: [
      { id: "d1", kind: "hinged-door", name: "Door", wall: "back", targetCabinetIds: [cab.id], fitMode: "overlay", thicknessMm: 18, presentationOnly: true },
      { id: "c1", kind: "top-cover", name: "Top", wall: "back", targetCabinetIds: [cab.id], thicknessMm: 18, presentationOnly: true },
    ],
  };
  const m1 = solveMultiWallAssembly(run, [cab], S);
  const s1 = solveStudioElements(run, m1, S);
  assert.equal(s1[0].width, 800);
  assert.equal(s1[1].width, 800);

  const cabResized = { ...cab, width: 1200, depth: 650 };
  const m2 = solveMultiWallAssembly(run, [cabResized], S);
  const s2 = solveStudioElements(run, m2, S);
  assert.equal(s2[0].width, 1200);
  assert.equal(s2[1].width, 1200);
  assert.ok(s2[1].depth > s1[1].depth, "Cover depth must auto-grow when cabinet depth increases");
});

// Test F: Individual Cabinet Studio report uses A4 portrait with dedicated full-width views & door style text
check("Test F: Cabinet Studio report uses A4 portrait, dual MDF front views, and door style text", () => {
  const cab = makeWardrobe("tf-1", 800, 2400, 600);
  cab.rows![0].columns[0].door = applyUnifiedDoorStyle(cab.rows![0].columns[0].door!, "finger-pull-mdf", S);
  const html = buildCabinetStudioReportHtml(cab, {
    project: { name: "Master Suite", type: "wardrobe", client: "", date: "2026-12-25", notes: "" },
    settings: S,
    dateStr: "2026-12-25",
  });
  assert.ok(html.includes("size: A4 portrait"), "Cabinet Studio PDF report must use A4 portrait");
  assert.ok(html.includes("Front Elevation — WITH MDF Doors"), "Must include dedicated WITH MDF doors elevation");
  assert.ok(html.includes("Front Elevation — WITHOUT MDF Doors"), "Must include dedicated WITHOUT MDF doors elevation");
  assert.ok(html.includes("Side Elevation / Section"), "Must include dedicated Side Section page");
  assert.ok(html.includes("Top Plan View"), "Must include dedicated Top Plan page");
  assert.ok(html.includes("Integrated Finger Pull"), "Hardware details must describe unified Door Style");
});

// Test G: 6-cabinet wardrobe A3 landscape vector drawing checks
check("Test G: 6-cabinet wardrobe A3 landscape drawings have enlarged readable fonts & valid viewBox", () => {
  const cabs = Array.from({ length: 6 }, (_, i) => makeWardrobe(`tg-${i + 1}`, 600, 2400, 600));
  const run: CabinetRun = {
    id: "run-g",
    name: "Six Cabinet Wardrobe",
    cabinetIds: cabs.map((c) => c.id),
    gridCells: cabs.map((c, i) => ({ cabinetId: c.id, row: 0, col: i })),
  };
  const multi = solveMultiWallAssembly(run, cabs, S);
  const front = buildFrontElevationSheetSvg(multi.walls.back, { projectName: "Wardrobe 6", dateStr: "2026-12-25" });
  const side = buildSideElevationSheetSvg(multi.walls.back, { projectName: "Wardrobe 6", dateStr: "2026-12-25" });
  const top = buildTopPlanSheetSvg(multi.walls.back, { projectName: "Wardrobe 6", dateStr: "2026-12-25" });
  for (const sheet of [front, side, top]) {
    assert.ok(sheet.svg.includes(`viewBox="0 0 ${A3_W} ${A3_H}"`), "Sheet must keep ISO A3 landscape viewBox");
    assert.ok(sheet.svg.includes('font-size="22"'), "Bold overall dimension text must be enlarged to 22px");
    assert.ok(sheet.svg.includes('markerWidth="10"'), "Arrow markers must be enlarged for print legibility");
    assert.ok(sheet.scaleLabel.startsWith("1:"), "Scale label must be populated");
  }
});

// Test H: Assembly HTML report structural accuracy & A3 print CSS
check("Test H: Assembly HTML report includes A3 landscape print rules, door styles, and cover fit readouts", () => {
  const cab = makeWardrobe("th-1", 800, 2400, 600);
  cab.rows![0].columns[0].door = applyUnifiedDoorStyle(cab.rows![0].columns[0].door!, "engraved-mdf", S);
  const run: CabinetRun = {
    id: "run-h",
    name: "HTML Check",
    cabinetIds: [cab.id],
    gridCells: [{ cabinetId: cab.id, row: 0, col: 0 }],
    studioElements: [
      { id: "cv-top", kind: "top-cover", name: "Crown Cover", wall: "back", targetCabinetIds: [cab.id], overhangMm: 8, presentationOnly: true },
      { id: "cv-side", kind: "side-cover-r", name: "Right End Panel", wall: "back", targetCabinetIds: [cab.id], overhangMm: 8, presentationOnly: true },
    ],
  };
  const multi = solveMultiWallAssembly(run, [cab], S);
  const els = solveStudioElements(run, multi, S);
  const html = buildAssemblyHtmlReport(multi, {
    projectName: "Suite",
    studioElements: els,
    fourViews: { topPng: "data:image/png;base64,T=" },
  });
  assert.ok(html.includes("size: A3 landscape"), "Assembly HTML report must print in A3 landscape");
  assert.ok(html.includes("DOOR STYLE"), "Cabinet schedule must include DOOR STYLE column");
  assert.ok(html.includes("Engraved MDF"), "Cabinet schedule must display resolved door style");
  assert.ok(html.includes("FIT / STYLE / ALIGNMENT"), "Studio schedule must include fit/alignment details");
  assert.ok(html.includes("F8/B0"), "Studio schedule must show top-cover directional overhang readout");
  assert.ok(html.includes("+8mm ovh"), "Studio schedule must show side-cover overhang readout");
});

// Test I: JSON serialization round-trip preserves all door style and Studio element settings
check("Test I: JSON save/reopen round-trip preserves unified Door Styles & Studio element parameters", () => {
  const cab = makeWardrobe("ti-1", 900, 2400, 600);
  cab.rows![0].columns[0].door = applyUnifiedDoorStyle(cab.rows![0].columns[0].door!, "black-frame-glass", S);
  const el: StudioPresentationElement = {
    id: "el-rt",
    kind: "top-cover",
    name: "Round Trip Cover",
    wall: "back",
    targetCabinetIds: [cab.id],
    coverAlign: "flush-front",
    revealMm: 5,
    overhangMm: 12,
    fillerSide: "left",
    doorStyle: "finger-pull-mdf",
    fitMode: "inset",
    doorGapMm: 3,
    replaceExistingDoors: false,
    presentationOnly: true,
  };
  const restored = JSON.parse(JSON.stringify({ cab, el })) as { cab: Cabinet; el: StudioPresentationElement };
  assert.equal(resolveUnifiedDoorStyle(restored.cab.rows![0].columns[0].door, S), "black-frame-glass");
  assert.equal(restored.el.coverAlign, "flush-front");
  assert.equal(restored.el.revealMm, 5);
  assert.equal(restored.el.overhangMm, 12);
  assert.equal(restored.el.fitMode, "inset");
  assert.equal(restored.el.doorGapMm, 3);
  assert.equal(restored.el.replaceExistingDoors, false);
});

// Test J: Zero CNC side effects — byte-for-byte structural cut-list invariance across all styles
check("Test J: Structural CNC invariance — cycling Door Styles never changes cut list parts or dimensions", () => {
  const cab = makeWardrobe("tj-1", 800, 2400, 600);
  const baseline = JSON.stringify(generateCabinetParts(cab, S));

  for (const style of ["standard-mdf", "black-frame-glass", "engraved-mdf", "finger-pull-mdf"] as const) {
    const mutated: Cabinet = structuredClone(cab);
    mutated.rows![0].columns[0].door = applyUnifiedDoorStyle(mutated.rows![0].columns[0].door!, style, S);
    const after = JSON.stringify(generateCabinetParts(mutated, S));
    assert.equal(after, baseline, `CNC cut list changed after switching Door Style to ${style}`);
  }
});

console.log("=== ALL 10 CRITICAL UPGRADE CHECKS (A-J) PASSED ===");
