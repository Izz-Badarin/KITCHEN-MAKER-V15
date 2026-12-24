import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet } from "../src/lib/defaults";
import { generateCabinetParts } from "../src/lib/model";
import {
  alignSheetsAfterNest,
  effectiveRotDeg,
  nestParts,
  type PlacedPart,
  type RotDeg,
  type Sheet,
} from "../src/lib/nesting";
import {
  buildDrawerGrooveFixPatch,
  countMisorientedFrozenDrawerGrooves,
  findMisorientedDrawerGroovesOnSheet,
  fixFrozenSheetDrawerGrooves,
  flipPlacedPart180,
  inspectPlacedDrawerGroove,
  normalizeSheetDrawerGrooves,
} from "../src/lib/drawerGrooveOrientation";
import { freezeSheetSnapshot, reconstructFrozenSheet } from "../src/lib/cutSheets";
import { computeCncRevisionHash, runCncValidation } from "../src/lib/cncValidation";
import {
  QARNAWI_CNC_ZIP_METHOD_ID,
  buildQarnawiCncArchivePath,
  countSheetsByMaterial,
  isQarnawiMethod,
  qarnawiBatchRangeLabel,
} from "../src/lib/qarnawiZipLayout";
import { IZZAT_METHOD_ID } from "../src/lib/polyboard";
import { createZipArchive } from "../src/lib/zip";
import type { Part, Settings } from "../src/types";

function makeDrawerSide(overrides: Partial<Part> = {}): Part {
  return {
    cabId: "cab-d1",
    cabName: "Drawer Cab",
    name: "Drawer side #1",
    w: 450,
    h: 140,
    qty: 1,
    material: "plywood",
    thickness: 18,
    band: { top: true },
    grain: true,
    holes: [],
    grooves: [{ x1: -3, y1: 12, x2: 453, y2: 18.2, width: 6.2 }],
    cutouts: [],
    note: "",
    shape: "rect",
    outline: [],
    drawerSlideLengthMm: 450,
    drawerSlideAxis: "x",
    drawerSlideGrooveOverhangMm: 3,
    ...overrides,
  };
}

// 1. Visual top/right orientation across ALL 4 nestFrom origins, ALL 4 rotations, and mirrorX/mirrorY
const origins: Settings["nestFrom"][] = ["bottom left", "bottom right", "top left", "top right"];
const rots: RotDeg[] = [0, 90, 180, 270];

for (const nestFrom of origins) {
  for (const rotDeg of rots) {
    for (const mirrorX of [false, true]) {
      for (const mirrorY of [false, true]) {
        const part = makeDrawerSide();
        const isQuarter = rotDeg === 90 || rotDeg === 270;
        const pp: PlacedPart = {
          part,
          x: 20,
          y: 30,
          w: isQuarter ? part.h : part.w,
          h: isQuarter ? part.w : part.h,
          rotated: isQuarter,
          rotDeg,
          mirrorX,
          mirrorY,
          instanceKey: `k-${nestFrom}-${rotDeg}-${mirrorX}-${mirrorY}`,
        };
        const before = inspectPlacedDrawerGroove(pp, nestFrom);
        assert.equal(before.isDrawerSide, true);
        if (before.needsFlip) {
          assert.ok(before.grooveEdge === "bottom" || before.grooveEdge === "left");
          const flipped = flipPlacedPart180(pp);
          assert.equal(flipped.x, pp.x, "180° flip must preserve x");
          assert.equal(flipped.y, pp.y, "180° flip must preserve y");
          assert.equal(flipped.w, pp.w, "180° flip must preserve w");
          assert.equal(flipped.h, pp.h, "180° flip must preserve h");
          assert.equal(flipped.rotated, pp.rotated, "180° flip must preserve rotated flag & grain axis");
          assert.equal(flipped.mirrorX, pp.mirrorX, "180° flip must preserve mirrorX");
          assert.equal(flipped.mirrorY, pp.mirrorY, "180° flip must preserve mirrorY");
          assert.equal(effectiveRotDeg(flipped), ((rotDeg + 180) % 360) as RotDeg);
          const after = inspectPlacedDrawerGroove(flipped, nestFrom);
          assert.equal(after.needsFlip, false, `After flip (${nestFrom}, r=${rotDeg}, mx=${mirrorX}, my=${mirrorY}) must not need flip`);
          assert.ok(after.grooveEdge === "top" || after.grooveEdge === "right");
        } else {
          assert.ok(before.grooveEdge === "top" || before.grooveEdge === "right");
        }
      }
    }
  }
}

// 2. Non-drawer part with slot groove is ignored
const sideWithSlot: PlacedPart = {
  part: makeDrawerSide({
    name: "Cabinet Side L",
    drawerSlideLengthMm: undefined,
    grooves: [{ x1: 18, y1: -3, x2: 24, y2: 723, width: 6, kind: "slot" }],
  }),
  x: 0,
  y: 0,
  w: 450,
  h: 720,
  rotated: false,
  rotDeg: 0,
};
assert.equal(inspectPlacedDrawerGroove(sideWithSlot, "bottom left").isDrawerSide, false);
assert.equal(inspectPlacedDrawerGroove(sideWithSlot, "bottom left").needsFlip, false);

// 3. End-to-end nestParts() auto-orients every generated drawer side for all 4 nestFrom origins
for (const nestFrom of origins) {
  const S: Settings = { ...DEFAULT_SETTINGS, nestFrom };
  const cab = makeCabinet("base", 600, 720, 560, "Drw");
  cab.rows[0].columns[0].drawers = [
    { id: "d1", hidden: false, frontHeight: 220, slideDepthCm: 45, frontMdf: true },
  ];
  cab.rows[0].columns[0].door = null;
  const parts = generateCabinetParts(cab, S);
  const groups = nestParts(parts, S);
  let checkedDrawerSides = 0;
  for (const g of groups) {
    for (const s of g.sheets) {
      for (const pp of s.placed) {
        const check = inspectPlacedDrawerGroove(pp, nestFrom);
        if (check.isDrawerSide) {
          checkedDrawerSides++;
          assert.equal(
            check.needsFlip,
            false,
            `nestParts(${nestFrom}) left ${pp.part.name} groove facing ${check.grooveEdge}`,
          );
          assert.ok(check.grooveEdge === "top" || check.grooveEdge === "right");
        }
      }
    }
  }
  assert.ok(checkedDrawerSides >= 2, `Expected >=2 drawer sides checked for ${nestFrom}, got ${checkedDrawerSides}`);
}

// 4. Frozen sheet round-trip preserves rotDeg/mirror and supports one-click 180° fix
const badDrawerPlaced: PlacedPart = {
  part: makeDrawerSide(),
  x: 10,
  y: 10,
  w: 450,
  h: 140,
  rotated: false,
  rotDeg: 0,
  mirrorX: true,
  instanceKey: "frozen-drawer-1",
};
const badSheet: Sheet = {
  index: 0,
  material: "plywood",
  matId: null,
  thickness: 18,
  sheetW: 1220,
  sheetH: 2440,
  placed: [badDrawerPlaced],
  offcuts: [],
  util: 0.1,
  usedArea: 450 * 140,
  strategy: "test",
};
assert.equal(findMisorientedDrawerGroovesOnSheet(badSheet, "bottom left").length, 1);

const frozen = freezeSheetSnapshot(
  { key: "plywood@18@def", material: "plywood", matId: null, thickness: 18, sheets: [badSheet], partCount: 1, totalArea: 1, avgUtil: 0.1, unplaced: 0, unplacedParts: [], strategy: "test" },
  badSheet,
  "plywood@18@def#0",
  "Sht #1",
  1000,
);
assert.equal(countMisorientedFrozenDrawerGrooves(frozen, "bottom left"), 1);
const fixedFrozen = fixFrozenSheetDrawerGrooves(frozen, "bottom left");
assert.equal(fixedFrozen.fixedCount, 1);
assert.equal(fixedFrozen.record.parts[0].rotDeg, 180);
assert.equal(fixedFrozen.record.parts[0].mirrorX, true);
assert.equal(countMisorientedFrozenDrawerGrooves(fixedFrozen.record, "bottom left"), 0);
const rebuilt = reconstructFrozenSheet(fixedFrozen.record, DEFAULT_SETTINGS);
assert.equal(rebuilt.placed[0].rotDeg, 180);
assert.equal(rebuilt.placed[0].mirrorX, true);
assert.equal(findMisorientedDrawerGroovesOnSheet(rebuilt, "bottom left").length, 0);

// 5. CNC validation emits DRAWER_GROOVE_ORIENTATION warning and clears after 180° fix patch
const reportBefore = runCncValidation({
  mode: "nesting",
  profile: undefined,
  controller: "syntec-atc",
  parts: [badDrawerPlaced.part],
  selectedPartKeys: new Set(),
  operationsByPart: new Map(),
  activeSheet: badSheet,
  unplacedCount: 0,
  safeZ: 40,
  hasGeneratedToolpaths: true,
  hasSimulated: true,
  nestFrom: "bottom left",
});
assert.ok(
  reportBefore.warnings.some((w) => w.code === "DRAWER_GROOVE_ORIENTATION"),
  "CNC validation must warn on bottom/left drawer groove",
);
const { patch, fixedCount } = buildDrawerGrooveFixPatch(badSheet, "bottom left");
assert.equal(fixedCount, 1);
assert.equal(patch["frozen-drawer-1"].rotDeg, 180);
assert.equal(patch["frozen-drawer-1"].x, 10);
assert.equal(patch["frozen-drawer-1"].y, 10);
assert.equal(normalizeSheetDrawerGrooves(badSheet, "bottom left"), 1);
const reportAfter = runCncValidation({
  mode: "nesting",
  profile: undefined,
  controller: "syntec-atc",
  parts: [badDrawerPlaced.part],
  selectedPartKeys: new Set(),
  operationsByPart: new Map(),
  activeSheet: badSheet,
  unplacedCount: 0,
  safeZ: 40,
  hasGeneratedToolpaths: true,
  hasSimulated: true,
  nestFrom: "bottom left",
});
assert.equal(
  reportAfter.warnings.some((w) => w.code === "DRAWER_GROOVE_ORIENTATION"),
  false,
  "CNC validation warning must clear after 180° fix",
);

// 6. Revision hash changes when part flips 180° (not just 0 vs 90)
const hash0 = computeCncRevisionHash({ placed: [[10, 20, 450, 140, 0, 0, 0]] });
const hash180 = computeCncRevisionHash({ placed: [[10, 20, 450, 140, 180, 0, 0]] });
assert.notEqual(hash0, hash180, "Revision hash must distinguish 0° from 180°");

// 7. Continuous bottom-left margin recovery for partial slack (0 < slack < 10mm)
const partialSlackS: Settings = { ...DEFAULT_SETTINGS, sheetW: 1220, sheetH: 2440, sheetMargin: 10, partClearance: 6 };
// Cluster width 1193.5 -> slackX = 1220 - 20 - 1193.5 = 6.5mm (between 0 and 10mm!)
// Cluster height 2415.8 -> slackY = 2440 - 20 - 2415.8 = 4.2mm (between 0 and 10mm!)
const tightPartialSheet: Sheet = {
  index: 0,
  material: "plywood",
  matId: null,
  thickness: 18,
  sheetW: 1220,
  sheetH: 2440,
  placed: [{ part: makeDrawerSide({ name: "Big Panel", w: 1193.5, h: 2415.8, grooves: [], drawerSlideLengthMm: undefined }), x: 0, y: 0, w: 1193.5, h: 2415.8, rotated: false }],
  offcuts: [{ x: 0, y: 0, w: 500, h: 500 }], // force shiftSheetToOriginPlusHeadroom (partial sheet)
  util: 0.9,
  usedArea: 1193.5 * 2415.8,
  strategy: "test",
  effectiveMarginMm: 10,
};
// Ensure it takes the origin+headroom branch even if partial (wide cluster would be ≤30mm centered unless we test with smaller slack via partial offcut check)
const partialNarrowX: Sheet = {
  index: 0,
  material: "plywood",
  matId: null,
  thickness: 18,
  sheetW: 1220,
  sheetH: 2440,
  placed: [{ part: makeDrawerSide({ name: "Panel", w: 1100, h: 2415.8, grooves: [], drawerSlideLengthMm: undefined }), x: 0, y: 0, w: 1100, h: 2415.8, rotated: false }],
  offcuts: [],
  util: 0.9,
  usedArea: 1100 * 2415.8,
  strategy: "test",
  effectiveMarginMm: 10,
};
alignSheetsAfterNest([partialNarrowX], partialSlackS);
const pL = partialSlackS.sheetMargin + partialNarrowX.placed[0].x;
const pB = partialSlackS.sheetMargin + partialNarrowX.placed[0].y;
assert.equal(pL, 20, "X slack >= 10mm retains minEdge + 10mm headroom");
assert.equal(Math.round(pB * 100) / 100, 14.2, "Y partial slack (4.2mm) is claimed in full for bottom-left margin instead of dropping to 10mm");
assert.ok(pB + partialNarrowX.placed[0].h <= partialNarrowX.sheetH - 10 + 1e-4, "Must never push part out of bounds");
// Unused variable guard
assert.ok(tightPartialSheet.placed.length === 1);

// 8. محمد القرناوي-only structured CNC ZIP layout & safe nested ZIP path checks
assert.equal(isQarnawiMethod({ activeMethodId: QARNAWI_CNC_ZIP_METHOD_ID }), true);
assert.equal(isQarnawiMethod({ activeMethodId: IZZAT_METHOD_ID }), false);
assert.equal(isQarnawiMethod({ activeMethodId: undefined }), false);

assert.equal(qarnawiBatchRangeLabel(1), "1-9");
assert.equal(qarnawiBatchRangeLabel(9), "1-9");
assert.equal(qarnawiBatchRangeLabel(10), "10-19");
assert.equal(qarnawiBatchRangeLabel(19), "10-19");
assert.equal(qarnawiBatchRangeLabel(20), "20-29");
assert.equal(qarnawiBatchRangeLabel(21), "20-29");
assert.equal(qarnawiBatchRangeLabel(35), "30-39");

// <= 20 sheets -> flat inside material folder
assert.equal(buildQarnawiCncArchivePath("plywood", 1, 20, "S1.TXT"), "polybords/S1.TXT");
assert.equal(buildQarnawiCncArchivePath("back", 5, 12, "B5.TXT"), "vanner back/B5.TXT");
assert.equal(buildQarnawiCncArchivePath("mdf", 3, 8, "M3.TXT"), "MDF/M3.TXT");

// > 20 sheets -> batch range subfolders per material independently
assert.equal(buildQarnawiCncArchivePath("plywood", 1, 21, "S1.TXT"), "polybords/polybords 1-9/S1.TXT");
assert.equal(buildQarnawiCncArchivePath("plywood", 9, 21, "S9.TXT"), "polybords/polybords 1-9/S9.TXT");
assert.equal(buildQarnawiCncArchivePath("plywood", 10, 21, "S10.TXT"), "polybords/polybords 10-19/S10.TXT");
assert.equal(buildQarnawiCncArchivePath("plywood", 21, 21, "S21.TXT"), "polybords/polybords 20-29/S21.TXT");
assert.equal(buildQarnawiCncArchivePath("back", 22, 25, "B22.TXT"), "vanner back/vanner back 20-29/B22.TXT");
assert.equal(buildQarnawiCncArchivePath("mdf", 30, 31, "M30.TXT"), "MDF/MDF 30-39/M30.TXT");

const counted = countSheetsByMaterial([
  { material: "plywood" },
  { material: "plywood" },
  { material: "back" },
  { material: "mdf" },
]);
assert.deepEqual(counted, { plywood: 2, back: 1, mdf: 1, glass: 0 });

// Safe nested ZIP archiving
const nestedZip = createZipArchive(
  [
    { name: "export-manifest.json", content: "{}" },
    { name: "polybords/polybords 1-9/S1.TXT", content: "G21\r\n" },
    { name: "vanner back/B1.TXT", content: "G21\r\n" },
    { name: "MDF/M1.TXT", content: "G21\r\n" },
  ],
  { allowSubdirs: true },
);
assert.ok(nestedZip.length > 0);
assert.throws(() => createZipArchive([{ name: "polybords/S1.TXT", content: "G21" }]), /Invalid CNC archive filename/);
assert.throws(() => createZipArchive([{ name: "polybords/../evil.TXT", content: "G21" }], { allowSubdirs: true }), /Invalid CNC archive filename/);
assert.throws(() => createZipArchive([{ name: "/abs/S1.TXT", content: "G21" }], { allowSubdirs: true }), /Invalid CNC archive filename/);
assert.throws(() => createZipArchive([{ name: "polybords\\S1.TXT", content: "G21" }], { allowSubdirs: true }), /Invalid CNC archive filename/);
assert.throws(() => createZipArchive([{ name: "C:/S1.TXT", content: "G21" }], { allowSubdirs: true }), /Invalid CNC archive filename/);

console.log("drawerGrooveAndQarnawiZip: all checks passed");
