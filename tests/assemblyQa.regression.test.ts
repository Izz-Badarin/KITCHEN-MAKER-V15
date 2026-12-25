import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet, mkColumn, mkDrawer, uid } from "../src/lib/defaults";
import { generateCabinetParts } from "../src/lib/model";
import {
  autoArrangeGridCells,
  solveMultiWallAssembly,
  solveStudioElements,
  toPersistedGridCells,
  wallLocalToRoomPointMm,
} from "../src/lib/assemblyModel";
import {
  MAX_DIM_TOLERANCE_MM,
  MIN_A3_DIM_TEXT_MM,
  MIN_A3_LABEL_TEXT_MM,
  MIN_A3_LINE_WIDTH_MM,
  buildAssemblyDocPackage,
  buildWorkshopManualHtml,
  validateAssemblyDocumentation,
} from "../src/lib/carpenterDocs";
import { A3_H, A3_PX_PER_MM, A3_W } from "../src/lib/assemblyDrawings";
import type { Cabinet, CabinetRun, HardwareSpecEntry, StudioPresentationElement } from "../src/types";

const S = { ...DEFAULT_SETTINGS };
const EPS = 0.1; // Mandatory max geometry error: 0.1 mm

function near(actual: number, expected: number, label: string, tol = EPS) {
  const err = Math.abs(actual - expected);
  assert.ok(
    err <= tol,
    `${label}: expected ${expected.toFixed(3)} mm, got ${actual.toFixed(3)} mm (error ${err.toFixed(3)} mm > ${tol} mm)`,
  );
}

function makeRichWardrobe(opts?: {
  withDoors?: boolean;
  withDrawers?: boolean;
  withShelves?: boolean;
  withDividers?: boolean;
  hardwareSpecs?: HardwareSpecEntry[];
  hardwareNotApplicable?: boolean;
  studioElements?: StudioPresentationElement[];
  shape?: CabinetRun["shape"];
}): { cabs: Cabinet[]; run: CabinetRun } {
  const c1 = makeCabinet("tall", 800, 1800, 600, "Wardrobe C1", S);
  const c2 = makeCabinet("tall", 800, 1800, 500, "Wardrobe C2", S); // mixed depth for alignment tests
  const c3 = makeCabinet("tall", 800, 1800, 600, "Wardrobe C3", S);
  const c4 = makeCabinet("wall", 800, 600, 600, "Top Box C4", S);
  const c5 = makeCabinet("wall", 800, 600, 450, "Top Box C5", S);
  const c6 = makeCabinet("wall", 800, 600, 600, "Top Box C6", S);

  const hasSh = opts?.withShelves !== false;
  const hasDr = opts?.withDrawers !== false;
  const hasDiv = opts?.withDividers !== false;

  [c1, c3].forEach((cab) => {
    cab.hasToeKick = true;
    cab.kickHeight = 100;
    cab.rows = [
      {
        id: uid(),
        h: 1664,
        columns: hasDiv
          ? [
              mkColumn({ id: uid(), width: 380, shelves: hasSh ? 3 : 0 }),
              mkColumn({ id: uid(), width: 0, shelves: hasSh ? 2 : 0 }),
            ]
          : [mkColumn({ id: uid(), width: 0, shelves: hasSh ? 3 : 0 })],
      },
    ];
  });
  c2.hasToeKick = true;
  c2.kickHeight = 100;
  c2.rows = [
    {
      id: uid(),
      h: 1664,
      columns: [
        mkColumn({
          id: uid(),
          width: 0,
          shelves: hasSh ? 2 : 0,
          drawers: hasDr ? [mkDrawer(200), mkDrawer(200), mkDrawer(200)] : [],
          splitter: hasDr,
          splitterShelves: hasDr && hasSh ? 2 : 0,
        }),
      ],
    },
  ];
  [c4, c5, c6].forEach((cab) => {
    cab.hasToeKick = false;
    cab.kickHeight = 0;
    cab.rows = [{ id: uid(), h: 564, columns: [mkColumn({ id: uid(), width: 0, shelves: hasSh ? 1 : 0 })] }];
  });

  if (opts?.withDoors) {
    c1.rows[0].columns[0].door = {
      type: "double",
      style: "overlay",
      swing: "left",
      material: "mdf",
      full: true,
    };
  }

  const cabs = [c1, c2, c3, c4, c5, c6];
  const cells = autoArrangeGridCells(cabs, 3);
  const run: CabinetRun = {
    id: "run-qa-1",
    name: "QA Wardrobe 2400×2400",
    cabinetIds: cabs.map((c) => c.id),
    gridCells: toPersistedGridCells(cells),
    shape: opts?.shape ?? "straight",
    colGapMm: 0,
    defaultRowGapMm: 0,
    depthAlign: "back",
    depthAlignRef: "assembly-back",
    revision: "R2",
    hardwareSpecs: opts?.hardwareSpecs,
    hardwareNotApplicable: opts?.hardwareNotApplicable,
    studioElements: opts?.studioElements,
  };
  return { cabs, run };
}

const fullHwSpecs: HardwareSpecEntry[] = [
  { id: "HW-HINGE", category: "hinge", label: "Hinges", spec: "Blum Clip Top 110° Soft-Close", required: true },
  { id: "HW-SLIDE", category: "slide", label: "Slides", spec: "Blum Tandem 500mm Full Ext", required: true },
  { id: "HW-CONN", category: "connector", label: "Connectors", spec: "M6 Confirmat + 32mm Barrel Connector", required: true },
  { id: "HW-PIN", category: "shelf-pin", label: "Shelf Pins", spec: "5mm Nickel Spoon Pins", required: false },
];

const results: string[] = [];
const pass = (id: string, note: string) => results.push(`PASS ${id}: ${note}`);

// ---------------------------------------------------------------------------
// TC-01: Complete Valid Assembly
// ---------------------------------------------------------------------------
{
  const { cabs, run } = makeRichWardrobe({ withDoors: true, hardwareSpecs: fullHwSpecs });
  const multi = solveMultiWallAssembly(run, cabs, S);
  const studio = solveStudioElements(run, multi, S);
  const pkg = buildAssemblyDocPackage(run, multi, studio, S, { projectId: "QA-01", projectName: "QA Project" });
  const res = validateAssemblyDocumentation(pkg);
  assert.equal(res.status, "PASS", `TC-01 expected PASS, got ${res.status}: ${JSON.stringify(res.issues)}`);
  assert.equal(res.canExportWorkshopReady, true);
  assert.equal(res.counts.fails, 0);
  const html = buildWorkshopManualHtml(pkg, "workshop");
  assert.ok(html.includes("WORKSHOP-READY ASSEMBLY MANUAL"));
  assert.ok(html.includes("size: A3 landscape"));
  pass("TC-01", `status=PASS, ${res.counts.panels} panels, ${res.counts.dimensions} dims, ${res.counts.sheets} A3 sheets`);
}

// ---------------------------------------------------------------------------
// TC-02: Missing Panel Rejection
// ---------------------------------------------------------------------------
{
  const { cabs, run } = makeRichWardrobe({ hardwareSpecs: fullHwSpecs });
  const multi = solveMultiWallAssembly(run, cabs, S);
  const pkg = buildAssemblyDocPackage(run, multi, [], S, { projectName: "QA" });
  const removed = pkg.panels.pop()!;
  const res = validateAssemblyDocumentation(pkg);
  assert.equal(res.status, "FAIL");
  assert.equal(res.canExportWorkshopReady, false);
  assert.ok(res.issues.some((i) => i.code === "MISSING_PANEL" && i.targetId === removed.id));
  assert.throws(() => buildWorkshopManualHtml(pkg, "workshop"));
  pass("TC-02", `Detected MISSING_PANEL (${removed.id}) and blocked Workshop-Ready export`);
}

// ---------------------------------------------------------------------------
// TC-03: Duplicate Panel ID Rejection
// ---------------------------------------------------------------------------
{
  const { cabs, run } = makeRichWardrobe({ hardwareSpecs: fullHwSpecs });
  const multi = solveMultiWallAssembly(run, cabs, S);
  const pkg = buildAssemblyDocPackage(run, multi, [], S, { projectName: "QA" });
  pkg.panels.push({ ...pkg.panels[0] });
  const res = validateAssemblyDocumentation(pkg);
  assert.equal(res.status, "FAIL");
  assert.ok(res.issues.some((i) => i.code === "DUPLICATE_PANEL_ID" && i.targetId === pkg.panels[0].id));
  pass("TC-03", `Detected DUPLICATE_PANEL_ID (${pkg.panels[0].id})`);
}

// ---------------------------------------------------------------------------
// TC-04: Dimension Mismatch (> 0.1 mm Tolerance)
// ---------------------------------------------------------------------------
{
  const { cabs, run } = makeRichWardrobe({ hardwareSpecs: fullHwSpecs });
  const multi = solveMultiWallAssembly(run, cabs, S);
  const pkg = buildAssemblyDocPackage(run, multi, [], S, { projectName: "QA" });
  pkg.dimensions[0].value += 0.25; // exceeds MAX_DIM_TOLERANCE_MM (0.1 mm)
  const res = validateAssemblyDocumentation(pkg);
  assert.equal(res.status, "FAIL");
  assert.ok(res.issues.some((i) => i.code === "DIMENSION_MISMATCH"));
  // Verify exact tolerance constant
  near(MAX_DIM_TOLERANCE_MM, 0.1, "MAX_DIM_TOLERANCE_MM", 0.001);
  pass("TC-04", "Detected DIMENSION_MISMATCH at 0.25mm drift (> 0.1mm tolerance)");
}

// ---------------------------------------------------------------------------
// TC-05: Missing Internal Dimensions Rejection
// ---------------------------------------------------------------------------
{
  const { cabs, run } = makeRichWardrobe({ withShelves: true, withDividers: true, hardwareSpecs: fullHwSpecs });
  const multi = solveMultiWallAssembly(run, cabs, S);
  const pkg = buildAssemblyDocPackage(run, multi, [], S, { projectName: "QA" });
  pkg.dimensions = pkg.dimensions.filter((d) => d.type !== "shelfSpacing" && d.type !== "shelfToBottom" && d.type !== "shelfToTop" && d.type !== "dividerSpacing");
  const res = validateAssemblyDocumentation(pkg);
  assert.equal(res.status, "FAIL");
  assert.ok(res.issues.filter((i) => i.code === "MISSING_INTERNAL_DIMENSION").length >= 2);
  pass("TC-05", "Detected missing shelf & divider spacing internal dimensions");
}

// ---------------------------------------------------------------------------
// TC-06: Missing Exploded Component Rejection
// ---------------------------------------------------------------------------
{
  const { cabs, run } = makeRichWardrobe({ hardwareSpecs: fullHwSpecs });
  const multi = solveMultiWallAssembly(run, cabs, S);
  const pkg = buildAssemblyDocPackage(run, multi, [], S, { projectName: "QA" });
  const exp = pkg.drawings.find((d) => d.type === "exploded")!;
  const bottomPanel = pkg.panels.find((p) => p.role === "bottom")!;
  assert.ok(bottomPanel, "Bottom panel must exist in schedule");
  assert.ok(exp.componentIds.includes(bottomPanel.id), "Exploded sheet must include bottom panel by default");
  exp.componentIds = exp.componentIds.filter((id) => id !== bottomPanel.id);
  const res = validateAssemblyDocumentation(pkg);
  assert.equal(res.status, "FAIL");
  assert.ok(res.issues.some((i) => i.code === "MISSING_EXPLODED_COMPONENT" && i.targetId === bottomPanel.id));
  pass("TC-06", `Bottom panel ${bottomPanel.id} present in Exploded View & removal caught as FAIL`);
}

// ---------------------------------------------------------------------------
// TC-07: Missing Assembly Step Coverage Rejection
// ---------------------------------------------------------------------------
{
  const { cabs, run } = makeRichWardrobe({ hardwareSpecs: fullHwSpecs });
  const multi = solveMultiWallAssembly(run, cabs, S);
  const pkg = buildAssemblyDocPackage(run, multi, [], S, { projectName: "QA" });
  const firstAssigned = pkg.assemblySteps[0].componentIds.shift()!;
  const res = validateAssemblyDocumentation(pkg);
  assert.equal(res.status, "FAIL");
  assert.ok(res.issues.some((i) => i.code === "UNASSIGNED_COMPONENT" && i.targetId === firstAssigned));
  pass("TC-07", `Detected UNASSIGNED_COMPONENT (${firstAssigned}) when omitted from steps`);
}

// ---------------------------------------------------------------------------
// TC-08 (3-Tier Hardware Gate — User Mandatory Correction #1!)
// ---------------------------------------------------------------------------
{
  // 8a: Required hardware missing => FAIL (blocks Workshop-Ready, allows Draft watermarked)
  const reqMissing = makeRichWardrobe({ withDoors: true, withDrawers: true, withShelves: true });
  const mA = solveMultiWallAssembly(reqMissing.run, reqMissing.cabs, S);
  const pA = buildAssemblyDocPackage(reqMissing.run, mA, [], S, { projectName: "QA" });
  const rA = validateAssemblyDocumentation(pA);
  assert.equal(rA.status, "FAIL");
  assert.equal(rA.canExportWorkshopReady, false);
  assert.ok(rA.issues.some((i) => i.code === "MISSING_HARDWARE" && i.severity === "FAIL"));
  assert.throws(() => buildWorkshopManualHtml(pA, "workshop"));
  const draftA = buildWorkshopManualHtml(pA, "draft");
  assert.ok(draftA.includes("DRAFT — INCOMPLETE DOCUMENTATION"));

  // 8b: Only optional hardware missing => WARNING (allows Draft w/ watermark, blocks strict Workshop-Ready)
  const optOnlyMissing = makeRichWardrobe({
    withDoors: true,
    withDrawers: true,
    withShelves: true,
    hardwareSpecs: fullHwSpecs.filter((h) => h.required), // drop optional shelf-pin
  });
  const mB = solveMultiWallAssembly(optOnlyMissing.run, optOnlyMissing.cabs, S);
  const pB = buildAssemblyDocPackage(optOnlyMissing.run, mB, [], S, { projectName: "QA" });
  const rB = validateAssemblyDocumentation(pB);
  assert.equal(rB.status, "WARNING");
  assert.equal(rB.counts.fails, 0);
  assert.ok(rB.counts.warnings >= 1);
  assert.ok(rB.issues.every((i) => i.severity === "WARNING"));
  const draftB = buildWorkshopManualHtml(pB, "draft");
  assert.ok(draftB.includes("DRAFT"));

  // 8c: Explicit N/A => PASS (allows Workshop-Ready!)
  const naCase = makeRichWardrobe({ withDoors: true, withDrawers: true, hardwareNotApplicable: true });
  const mC = solveMultiWallAssembly(naCase.run, naCase.cabs, S);
  const pC = buildAssemblyDocPackage(naCase.run, mC, [], S, { projectName: "QA" });
  const rC = validateAssemblyDocumentation(pC);
  assert.equal(rC.status, "PASS");
  assert.equal(rC.canExportWorkshopReady, true);

  // 8d: Single open carcass with no doors/drawers/shelves => no hardware required => PASS!
  const openCab = makeCabinet("tall", 600, 1200, 400, "Open Box", S);
  openCab.rows = [{ id: uid(), h: 1164, columns: [mkColumn({ id: uid(), width: 0, shelves: 0 })] }];
  const openRun: CabinetRun = {
    id: "open-run",
    name: "Open Carcass",
    cabinetIds: [openCab.id],
    gridCells: [{ cabinetId: openCab.id, row: 0, col: 0 }],
  };
  const mD = solveMultiWallAssembly(openRun, [openCab], S);
  const pD = buildAssemblyDocPackage(openRun, mD, [], S, { projectName: "QA" });
  const rD = validateAssemblyDocumentation(pD);
  assert.equal(rD.status, "PASS");
  assert.equal(rD.canExportWorkshopReady, true);
  assert.equal(pD.hardware.length, 0);
  pass("TC-08", "3-tier hardware gate verified: REQ missing=FAIL, OPT missing=WARNING, N/A=PASS, open carcass=PASS");
}

// ---------------------------------------------------------------------------
// TC-09: Unreadable Text Size & A3 Dimensions Enforcement
// ---------------------------------------------------------------------------
{
  near(A3_W / A3_PX_PER_MM, 420, "A3 width mm", 0.01);
  near(A3_H / A3_PX_PER_MM, 297, "A3 height mm", 0.01);
  const { cabs, run } = makeRichWardrobe({ hardwareSpecs: fullHwSpecs });
  const multi = solveMultiWallAssembly(run, cabs, S);
  const pkg = buildAssemblyDocPackage(run, multi, [], S, { projectName: "QA" });
  // Verify every real generated sheet passes >= 3.0mm dims, >= 3.5mm labels, >= 0.25mm lines
  for (const sh of pkg.drawings) {
    assert.ok(sh.dimensionTextHeight >= MIN_A3_DIM_TEXT_MM - 0.01, `${sh.id} dim text too small: ${sh.dimensionTextHeight}`);
    assert.ok(sh.labelTextHeight >= MIN_A3_LABEL_TEXT_MM - 0.01, `${sh.id} label text too small: ${sh.labelTextHeight}`);
    assert.ok(sh.lineWidthMm >= MIN_A3_LINE_WIDTH_MM - 0.01, `${sh.id} line too thin: ${sh.lineWidthMm}`);
  }
  // Verify validator catches too-small text
  pkg.drawings[0].dimensionTextHeight = 1.8;
  const res = validateAssemblyDocumentation(pkg);
  assert.equal(res.status, "FAIL");
  assert.ok(res.issues.some((i) => i.code === "TEXT_TOO_SMALL"));
  pass("TC-09", `A3 420×297mm verified; all ${pkg.drawings.length} sheets >= 3.0/3.5/0.25mm & tiny text caught`);
}

// ---------------------------------------------------------------------------
// TC-10: Clipped Annotation Rejection
// ---------------------------------------------------------------------------
{
  const { cabs, run } = makeRichWardrobe({ hardwareSpecs: fullHwSpecs });
  const multi = solveMultiWallAssembly(run, cabs, S);
  const pkg = buildAssemblyDocPackage(run, multi, [], S, { projectName: "QA" });
  pkg.drawings[0].hasClippedAnnotations = true;
  const res = validateAssemblyDocumentation(pkg);
  assert.equal(res.status, "FAIL");
  assert.ok(res.issues.some((i) => i.code === "CLIPPED_ANNOTATION"));
  pass("TC-10", "Detected CLIPPED_ANNOTATION and blocked export");
}

// ---------------------------------------------------------------------------
// TC-11: Multi-Wall L-Shape & U-Shape + 90° Wall Coordinate Transform (<= 0.1 mm)
// ---------------------------------------------------------------------------
{
  const b1 = makeCabinet("base", 1000, 800, 600, "Back B1", S);
  const l1 = makeCabinet("base", 800, 800, 550, "Left L1", S);
  const r1 = makeCabinet("base", 900, 800, 580, "Right R1", S);
  const runU: CabinetRun = {
    id: "run-u",
    name: "U-Shape Kitchen",
    shape: "u-shape",
    cabinetIds: [b1.id, l1.id, r1.id],
    gridCells: [
      { cabinetId: b1.id, row: 0, col: 0, wall: "back" },
      { cabinetId: l1.id, row: 0, col: 0, wall: "left" },
      { cabinetId: r1.id, row: 0, col: 0, wall: "right" },
    ],
    cornerGapMm: 50,
    hardwareSpecs: fullHwSpecs,
  };
  const multi = solveMultiWallAssembly(runU, [b1, l1, r1], S);
  const rb = multi.roomBounds;
  assert.deepEqual(multi.activeWalls, ["back", "left", "right"]);

  // Check exact 90° transforms (error <= 0.1 mm)
  const pBack = wallLocalToRoomPointMm("back", 100, 200, 600, rb);
  near(pBack.x, rb.backStartX + 100, "Back wall X");
  near(pBack.y, 200, "Back wall Y");
  near(pBack.z, 600, "Back wall Z");
  near(pBack.rotYRad, 0, "Back rotY", 0.0001);

  const pLeft = wallLocalToRoomPointMm("left", 150, 200, 550, rb);
  near(pLeft.x, 550, "Left wall X");
  near(pLeft.y, 200, "Left wall Y");
  near(pLeft.z, rb.leftStartZ + rb.leftLen - 150, "Left wall Z");
  near(pLeft.rotYRad, Math.PI / 2, "Left rotY", 0.0001);

  const pRight = wallLocalToRoomPointMm("right", 220, 200, 580, rb);
  near(pRight.x, rb.rightWallX - 580, "Right wall X");
  near(pRight.y, 200, "Right wall Y");
  near(pRight.z, rb.rightStartZ + 220, "Right wall Z");
  near(pRight.rotYRad, -Math.PI / 2, "Right rotY", 0.0001);

  // Verify L-shape transform too
  const runL: CabinetRun = { ...runU, shape: "l-left", gridCells: runU.gridCells!.filter((c) => c.wall !== "right") };
  const multiL = solveMultiWallAssembly(runL, [b1, l1], S);
  const pLLeft = wallLocalToRoomPointMm("left", 0, 0, 0, multiL.roomBounds);
  near(pLLeft.x, 0, "L-shape left origin X");
  near(pLLeft.z, multiL.roomBounds.leftStartZ + multiL.roomBounds.leftLen, "L-shape left origin Z");

  // TC-11 missing wall elevation check
  const pkg = buildAssemblyDocPackage(runU, multi, [], S, { projectName: "QA" });
  assert.equal(pkg.drawings.filter((d) => d.type === "wallElevation").length, 3);
  pkg.drawings = pkg.drawings.filter((d) => d.wall !== "right");
  const res = validateAssemblyDocumentation(pkg);
  assert.equal(res.status, "FAIL");
  assert.ok(res.issues.some((i) => i.code === "MISSING_WALL_ELEVATION" && i.targetId === "right"));
  pass("TC-11", "U/L-shape 90° transforms exact (<=0.1mm) & missing right wall elevation flagged");
}

// ---------------------------------------------------------------------------
// TC-12: Cover Dimension Mismatch & Exact Studio Door/Cover Geometry (<= 0.1 mm)
// ---------------------------------------------------------------------------
{
  const studioEls: StudioPresentationElement[] = [
    {
      id: "st-doors",
      kind: "hinged-door",
      name: "Overlay Doors",
      wall: "back",
      targetCabinetIds: [],
      thicknessMm: 18,
      doorStyle: "finger-pull-mdf",
      fitMode: "overlay",
      doorGapMm: 2,
      replaceExistingDoors: true,
      visible: true,
      presentationOnly: true,
    },
    {
      id: "st-inset",
      kind: "hinged-door",
      name: "Inset Door",
      wall: "back",
      targetCabinetIds: [],
      thicknessMm: 18,
      fitMode: "inset",
      doorGapMm: 3,
      visible: true,
      presentationOnly: true,
    },
    {
      id: "st-top",
      kind: "top-cover",
      name: "Top Cover",
      wall: "back",
      targetCabinetIds: [],
      thicknessMm: 18,
      coverAlign: "flush-back-to-door",
      overhangMm: 5,
      revealMm: 0,
      visible: true,
      presentationOnly: true,
    },
    {
      id: "st-left",
      kind: "side-cover-l",
      name: "Left Cover",
      wall: "back",
      targetCabinetIds: [],
      thicknessMm: 18,
      coverAlign: "flush-back-to-carcass",
      revealMm: 4,
      overhangMm: 0,
      visible: true,
      presentationOnly: true,
    },
    {
      id: "st-back",
      kind: "back-cover",
      name: "Back Cover",
      wall: "back",
      targetCabinetIds: [],
      thicknessMm: 18,
      visible: true,
      presentationOnly: true,
    },
    {
      id: "st-filler",
      kind: "filler",
      name: "Right Filler",
      wall: "back",
      targetCabinetIds: [],
      thicknessMm: 18,
      widthOverrideMm: 60,
      fillerSide: "right",
      coverAlign: "flush-front",
      visible: true,
      presentationOnly: true,
    },
  ];
  const { cabs, run } = makeRichWardrobe({ studioElements: studioEls, hardwareSpecs: fullHwSpecs });
  const multi = solveMultiWallAssembly(run, cabs, S);
  const solved = solveStudioElements(run, multi, S);
  const byId = new Map(solved.map((s) => [s.element.id, s]));

  const overlay = byId.get("st-doors")!;
  const carcassFrontZ = overlay.carcassFrontZ;
  const rearFlushZ = overlay.rearFlushZ;
  near(overlay.width, 2400, "Overlay doors width");
  near(overlay.height, 2400, "Overlay doors height");
  near(overlay.depth, 18, "Overlay doors thickness");
  near(overlay.localZ, carcassFrontZ + 2, "Overlay doors mounting Z (carcass front + 2mm gap)");
  near(overlay.doorFrontZ, carcassFrontZ + 2 + 18, "Overlay doors outer front plane");

  const inset = byId.get("st-inset")!;
  near(inset.width, 2400 - 6, "Inset doors width");
  near(inset.height, 2400 - 6, "Inset doors height");
  near(inset.localZ, carcassFrontZ - 18 - 2, "Inset doors mounting Z");

  const top = byId.get("st-top")!;
  near(top.width, 2400, "Top cover width");
  near(top.height, 18, "Top cover thickness");
  near(top.depth, overlay.doorFrontZ + 5 - rearFlushZ, "Top cover depth (rear→door front + 5mm ovh)");
  near(top.localZ, rearFlushZ, "Top cover flush rear Z");
  near(top.doorFrontZ, overlay.doorFrontZ + 5, "Top cover front overhang plane");
  near(top.localY, 2400, "Top cover Y seated on top");

  const left = byId.get("st-left")!;
  near(left.height, 2400, "Left cover height");
  near(left.depth, carcassFrontZ - 4 - rearFlushZ, "Left cover depth (rear→carcass front - 4mm rev)");
  near(left.localZ, rearFlushZ, "Left cover flush rear Z");
  near(left.doorFrontZ, carcassFrontZ - 4, "Left cover front reveal plane");
  near(left.localX, -18, "Left cover flush X");

  const back = byId.get("st-back")!;
  near(back.width, 2400, "Back cover width");
  near(back.height, 2400, "Back cover height");
  near(back.depth, 18, "Back cover thickness");
  near(back.localZ, rearFlushZ - 18, "Back cover flush behind rear datum");
  near(back.doorFrontZ, rearFlushZ, "Back cover contacts rear datum exactly");

  const filler = byId.get("st-filler")!;
  near(filler.width, 60, "Filler width");
  near(filler.height, 2400, "Filler height");
  near(filler.localX, 2400, "Filler right X");
  near(filler.doorFrontZ, overlay.doorFrontZ, "Filler flush front with Studio doors");

  // Also test COVER_DIMENSION_MISMATCH gate
  const pkg = buildAssemblyDocPackage(run, multi, solved, S, { projectName: "QA" });
  const coverRow = pkg.panels.find((p) => p.role === "cover")!;
  coverRow.widthMm += 2.0;
  const res = validateAssemblyDocumentation(pkg);
  assert.equal(res.status, "FAIL");
  assert.ok(res.issues.some((i) => i.code === "COVER_DIMENSION_MISMATCH" && i.targetId === coverRow.id));
  pass("TC-12", "All doors/covers/filler match <=0.1mm & COVER_DIMENSION_MISMATCH detected");
}

// ---------------------------------------------------------------------------
// TC-13: Custom Dimension Lock Persistence Across Resize, Save & Reload
// ---------------------------------------------------------------------------
{
  const customTop: StudioPresentationElement = {
    id: "custom-top",
    kind: "top-cover",
    name: "Custom Overhang Top",
    wall: "back",
    targetCabinetIds: [],
    thicknessMm: 22,
    widthOverrideMm: 2520,
    heightOverrideMm: 22,
    depthOverrideMm: 680,
    customDimensions: true,
    visible: true,
    presentationOnly: true,
  };
  const { cabs, run } = makeRichWardrobe({ studioElements: [customTop], hardwareSpecs: fullHwSpecs });
  // Resize cabinet C1 wider
  cabs[0].width = 950;
  // Simulate full JSON save & reload round-trip
  const reloadedRun: CabinetRun = JSON.parse(JSON.stringify(run));
  const reloadedCabs: Cabinet[] = JSON.parse(JSON.stringify(cabs));
  const multi = solveMultiWallAssembly(reloadedRun, reloadedCabs, S);
  const solved = solveStudioElements(reloadedRun, multi, S);
  const tc = solved[0];
  assert.equal(tc.isCustomDimensions, true);
  near(tc.width, 2520, "Custom top cover width persists across resize & reload");
  near(tc.height, 22, "Custom top cover height persists");
  near(tc.depth, 680, "Custom top cover depth persists");

  // Reset returns to auto-fit width (2550mm after C1 expanded by 150mm)
  reloadedRun.studioElements![0] = {
    ...reloadedRun.studioElements![0],
    widthOverrideMm: undefined,
    heightOverrideMm: undefined,
    depthOverrideMm: undefined,
    customDimensions: false,
  };
  const resetSolved = solveStudioElements(reloadedRun, multi, S)[0];
  assert.equal(resetSolved.isCustomDimensions, false);
  near(resetSolved.width, 2550, "Reset top cover auto-fits resized 2550mm run");
  pass("TC-13", "Custom dims locked across resize+JSON reload & cleanly reset to auto-fit");
}

// ---------------------------------------------------------------------------
// TC-14: Dense 6-Cabinet Auto-Split Readability
// ---------------------------------------------------------------------------
{
  const { cabs, run } = makeRichWardrobe({ hardwareSpecs: fullHwSpecs });
  const multi = solveMultiWallAssembly(run, cabs, S);
  const pkg = buildAssemblyDocPackage(run, multi, [], S, { projectName: "QA" });
  const intSheets = pkg.drawings.filter((d) => d.type === "internalDimensions");
  assert.equal(intSheets.length, 3, "6 cabinets should auto-split into 3 A3 sheets (2 per sheet)");
  intSheets.forEach((s) => {
    assert.ok(s.dimensionTextHeight >= MIN_A3_DIM_TEXT_MM - 0.01);
    assert.ok(s.labelTextHeight >= MIN_A3_LABEL_TEXT_MM - 0.01);
  });
  pass("TC-14", "6-cabinet assembly auto-split into 3 readable A3 internal-dimension sheets");
}

// ---------------------------------------------------------------------------
// TC-15: Live Re-validation After Geometry Edit
// ---------------------------------------------------------------------------
{
  const { cabs, run } = makeRichWardrobe({ hardwareSpecs: fullHwSpecs });
  const m1 = solveMultiWallAssembly(run, cabs, S);
  const p1 = buildAssemblyDocPackage(run, m1, [], S, { projectName: "QA" });
  const origDim = p1.dimensions.find((d) => d.cabinetTag === "C1" && d.type === "overallW")!.value;
  near(origDim, 800, "Initial C1 width");

  // Mutate C1 width 800 -> 920 and rebuild doc package (exact live-hook flow)
  cabs[0].width = 920;
  const m2 = solveMultiWallAssembly(run, cabs, S);
  const p2 = buildAssemblyDocPackage(run, m2, [], S, { projectName: "QA" });
  const newDim = p2.dimensions.find((d) => d.cabinetTag === "C1" && d.type === "overallW")!.value;
  near(newDim, 920, "Updated C1 width");
  assert.equal(validateAssemblyDocumentation(p2).status, "PASS");
  pass("TC-15", "Re-validation updates C1 width 800→920mm and stays PASS");
}

// ---------------------------------------------------------------------------
// TC-16: JSON Save / Reload Preserves Hardware Specs, Revision & Custom Studio State
// ---------------------------------------------------------------------------
{
  const { cabs, run } = makeRichWardrobe({
    withDoors: true,
    hardwareSpecs: fullHwSpecs,
    studioElements: [{
      id: "reload-cover",
      kind: "back-cover",
      name: "Reload Back Cover",
      wall: "back",
      targetCabinetIds: [],
      thicknessMm: 12,
      visible: true,
      presentationOnly: true,
    }],
  });
  const roundTripped: CabinetRun = JSON.parse(JSON.stringify(run));
  assert.equal(roundTripped.revision, "R2");
  assert.equal(roundTripped.hardwareSpecs?.length, 4);
  assert.equal(roundTripped.studioElements?.[0].kind, "back-cover");
  const m = solveMultiWallAssembly(roundTripped, cabs, S);
  const st = solveStudioElements(roundTripped, m, S);
  const pkg = buildAssemblyDocPackage(roundTripped, m, st, S, { projectName: "QA" });
  assert.equal(validateAssemblyDocumentation(pkg).status, "PASS");
  pass("TC-16", "Revision, hardware specs, and Studio back-cover round-trip via JSON with PASS");
}

// ---------------------------------------------------------------------------
// TC-17: Structural CNC & Cut-List Byte-for-Byte Invariance
// ---------------------------------------------------------------------------
{
  const { cabs, run } = makeRichWardrobe({ hardwareSpecs: fullHwSpecs });
  const baselineParts = JSON.stringify(cabs.map((c) => generateCabinetParts(c, S)));

  // Add presentation Studio doors, covers, fillers & custom dims
  run.studioElements = [
    { id: "p1", kind: "black-frame-glass", name: "Glass Doors", wall: "back", targetCabinetIds: [], thicknessMm: 20, doorStyle: "black-frame-glass", replaceExistingDoors: true, visible: true, presentationOnly: true },
    { id: "p2", kind: "top-cover", name: "Top", wall: "back", targetCabinetIds: [], thicknessMm: 18, customDimensions: true, widthOverrideMm: 2600, visible: true, presentationOnly: true },
    { id: "p3", kind: "back-cover", name: "Back", wall: "back", targetCabinetIds: [], thicknessMm: 18, visible: true, presentationOnly: true },
  ];
  const m = solveMultiWallAssembly(run, cabs, S);
  solveStudioElements(run, m, S);
  const afterParts = JSON.stringify(cabs.map((c) => generateCabinetParts(c, S)));
  assert.equal(afterParts, baselineParts, "CNC/cut-list parts MUST remain byte-for-byte identical!");
  pass("TC-17", `Cut-list & CNC part JSON byte-for-byte identical (${baselineParts.length} bytes)`);
}

console.log("=== ASSEMBLY QA REGRESSION SUITE (TC-01..TC-17 + <=0.1mm GEOMETRY) ===");
for (const line of results) console.log("  " + line);
console.log(`ALL ${results.length}/17 QA SUITES PASSED.`);
