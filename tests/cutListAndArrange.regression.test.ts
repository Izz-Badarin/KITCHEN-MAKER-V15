import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet } from "../src/lib/defaults";
import { allPartsMerged, partToggleId, type SkipNestOverrides } from "../src/lib/model";
import { nestParts } from "../src/lib/nesting";
import {
  buildCabinetCutStatusSummaries,
  buildRenestPlan,
  computeCutSheetDiff,
  emptyCutSheetState,
  sheetKeyOf,
  skipNestSignature,
} from "../src/lib/cutSheets";
import { cutListCsv, cutListHtml, labelsHtml, shopDrawingHtml } from "../src/lib/export";

/* Replicate pure helper semantics from CncTab.findNextSheetTarget without importing TSX/DOM in node */
function findNextSheetTarget(
  groups: ReadonlyArray<{ key: string; sheets: ReadonlyArray<unknown> }>,
  currentGroupKey: string,
  currentSheetIndex: number,
): { groupKey: string; sheetIndex: number; crossedGroup: boolean } | null {
  if (!groups.length) return null;
  let gi = groups.findIndex((g) => g.key === currentGroupKey);
  if (gi < 0) gi = 0;
  const curGroup = groups[gi];
  if (curGroup && currentSheetIndex + 1 < curGroup.sheets.length) {
    return { groupKey: curGroup.key, sheetIndex: currentSheetIndex + 1, crossedGroup: false };
  }
  for (let nextGi = gi + 1; nextGi < groups.length; nextGi++) {
    const g = groups[nextGi];
    if (g.sheets.length > 0) {
      return { groupKey: g.key, sheetIndex: 0, crossedGroup: true };
    }
  }
  return null;
}

const S = { ...DEFAULT_SETTINGS, spareKickFillEnabled: false };
const cab = makeCabinet("base", 600, 720, 560, "Base Test Cab", S);

// 1. skipNestSignature determinism
assert.equal(skipNestSignature({}), "");
assert.equal(skipNestSignature({ b: true, a: true, c: false }), "a|b");
assert.equal(skipNestSignature({ a: true, b: true }), skipNestSignature({ b: true, a: true }));
console.log("PASS 1: skipNestSignature is order-independent and ignores falsy entries");

// 2. Cut parts excluded from nesting AND Cut List CSV/HTML/Labels/Shop Drawing exports
const all = allPartsMerged([cab], S, {}, [], {}, {});
assert.ok(all.length >= 2, "expected at least 2 parts");
const target = all.find((p) => p.name.toLowerCase().includes("bottom")) ?? all[0];
const targetId = partToggleId(target);
const skip: SkipNestOverrides = { [targetId]: true };

const withSkip = allPartsMerged([cab], S, {}, [], {}, skip);
assert.equal(withSkip.find((p) => partToggleId(p) === targetId)?.skipNest, true);

const nested = nestParts(withSkip, S);
const nestedNames = nested.flatMap((g) => g.sheets.flatMap((s) => s.placed.map((pp) => pp.part.name)));
assert.ok(!nestedNames.includes(target.name), `cut part "${target.name}" must not appear on nesting boards`);

const csvWithSkip = cutListCsv([cab], S, {}, [], {}, {}, {}, null, skip);
const csvFull = cutListCsv([cab], S, {}, [], {}, {}, {}, null, {});
assert.ok(csvFull.includes(target.name), "uncut CSV should include target part");
assert.ok(!csvWithSkip.includes(`,${target.name},`) && !csvWithSkip.includes(`"${target.name}"`), `cut-excluded CSV must omit "${target.name}"`);

const htmlWithSkip = cutListHtml([cab], S, {}, [], {}, {}, {}, null, skip);
assert.ok(!htmlWithSkip.includes(`<td>${target.name}</td>`), `cut-excluded HTML print must omit "${target.name}"`);

const lblWithSkip = labelsHtml([cab], S, {}, [], {}, {}, {}, null, undefined, skip);
assert.ok(!lblWithSkip.includes(`>${target.name}<`), `cut-excluded labels must omit "${target.name}"`);

const shopWithSkip = shopDrawingHtml([cab], S, null, {}, [], {}, {}, {}, skip);
assert.ok(!shopWithSkip.includes(`<td>${target.name}</td>`), `cut-excluded shop drawing must omit "${target.name}"`);
console.log("PASS 2: Marked Cut parts are excluded from nesting, CSV, HTML/PDF print, labels, and shop drawing");

// 3. Frozen sheet record is preserved & intentionally marked Cut part raises NO spurious deleted warning
const fullNested = nestParts(all, S);
assert.ok(fullNested.length >= 1 && fullNested[0].sheets.length >= 1, "expected at least one nested sheet");
const firstGroup = fullNested[0];
const firstSheet = firstGroup.sheets[0];
const frozenSk = sheetKeyOf(firstGroup.key, firstSheet.index);
const placedOnFrozen = firstSheet.placed[0];
assert.ok(placedOnFrozen, "expected at least one placed part on sheet 1");

const initialPlan = buildRenestPlan({
  currentParts: all,
  currentGroups: fullNested,
  cutState: { ...emptyCutSheetState(), stagedCutKeys: [frozenSk] },
});
assert.equal(initialPlan.nextFrozenSheets.length, 1, "sheet 1 should be frozen");

const frozenPartId = partToggleId(placedOnFrozen.part);
const skipFrozen: SkipNestOverrides = { [frozenPartId]: true };
const partsWithFrozenCut = allPartsMerged([cab], S, {}, [], {}, skipFrozen);

const diff = computeCutSheetDiff(partsWithFrozenCut, initialPlan.nextFrozenSheets);
const deletedWarnings = diff.warnings.filter((w) => w.kind === "deleted" && w.partName === placedOnFrozen.part.name);
assert.equal(deletedWarnings.length, 0, "intentionally marked Cut part on a frozen sheet must not emit a deleted warning");
assert.ok(!diff.uncutParts.some((p) => p.name === placedOnFrozen.part.name), "marked Cut part must stay out of uncutParts");

const summaries = buildCabinetCutStatusSummaries([cab], [], partsWithFrozenCut, initialPlan.nextFrozenSheets);
assert.equal(
  summaries.reduce((sum, s) => sum + s.deletedCount, 0),
  0,
  "cut status summary must not count intentionally Cut frozen part as deleted",
);

// Preserving frozen sheets while re-nesting with skipNest keeps frozen sheet record untouched
const renestWithSkip = buildRenestPlan({
  currentParts: partsWithFrozenCut,
  currentGroups: fullNested,
  cutState: { ...initialPlan.nextCutState, stagedCutKeys: initialPlan.nextFrozenSheets.map((s) => s.sheetKey) },
});
assert.equal(renestWithSkip.nextFrozenSheets.length, 1, "frozen sheet record must remain preserved");
assert.equal(renestWithSkip.nextFrozenSheets[0].sheetKey, frozenSk, "same frozen sheet key preserved");
console.log("PASS 3: Frozen sheet records stay intact and intentionally Cut parts raise zero spurious delete warnings");

// 4. Multi-sheet & cross-group Arrange Order navigation
const mockGroups = [
  { key: "ply@18@def", sheets: [{}, {}] },
  { key: "mdf@18@def", sheets: [] },
  { key: "back@6@def", sheets: [{}, {}] },
];
assert.deepEqual(findNextSheetTarget(mockGroups, "ply@18@def", 0), {
  groupKey: "ply@18@def",
  sheetIndex: 1,
  crossedGroup: false,
});
assert.deepEqual(findNextSheetTarget(mockGroups, "ply@18@def", 1), {
  groupKey: "back@6@def",
  sheetIndex: 0,
  crossedGroup: true,
});
assert.deepEqual(findNextSheetTarget(mockGroups, "back@6@def", 0), {
  groupKey: "back@6@def",
  sheetIndex: 1,
  crossedGroup: false,
});
assert.equal(findNextSheetTarget(mockGroups, "back@6@def", 1), null);
console.log("PASS 4: findNextSheetTarget advances within group, skips empty groups, crosses groups, and stops at final sheet");

// 5. Workshop Pack counts only parts needing nesting & rejects stale saved snapshots
import { previewWorkshopPackManifest, resolveNestGroups } from "../src/lib/workshopPack";
import { clearSavedNesting, saveNestingSnapshot } from "../src/lib/savedNesting";

const expectedUncutCount = withSkip.filter((p) => !p.skipNest && !p.reference).reduce((s, p) => s + p.qty, 0);
const expectedAllCount = all.filter((p) => !p.reference).reduce((s, p) => s + p.qty, 0);
assert.ok(expectedUncutCount < expectedAllCount, "expected fewer uncut parts than total parts");

const packScope = "test-skip-nest-pack";
clearSavedNesting(packScope);
// Seed a stale saved snapshot generated BEFORE the part was marked Cut
saveNestingSnapshot(packScope, {
  groups: fullNested,
  partsSig: "stale",
  settingsSig: "stale",
  matKey: "all",
  savedAt: Date.now(),
  skipNestSig: "",
});
const packInput = {
  cabinets: [cab],
  settings: S,
  project: { name: "Test", cutSheets: { ...emptyCutSheetState(), frozenSheets: initialPlan.nextFrozenSheets } },
  skipNest: skip,
  savedNestingScope: packScope,
  includeDxf: true,
  includeCnc: false,
};
const packPreview = previewWorkshopPackManifest(packInput);
assert.equal(packPreview.partCount, expectedUncutCount, "Workshop Pack partCount must show only uncut parts needing nesting");
const packResolved = resolveNestGroups(packInput);
const packPlacedNames = packResolved.groups.flatMap((g) => g.sheets.flatMap((s) => s.placed.map((pp) => pp.part.name)));
assert.ok(!packPlacedNames.includes(target.name), `stale snapshot must NOT leak cut part "${target.name}" into Workshop Pack groups`);
clearSavedNesting(packScope);
console.log("PASS 5: Workshop Pack shows only uncut parts to nest and rejects stale saved snapshots");

// 6. Auto-generated spare toe-kick strips on a frozen sheet never emit spurious deleted warnings
const SWithSpare = { ...DEFAULT_SETTINGS, spareKickFillEnabled: true };
const spareNested = nestParts(all, SWithSpare);
const spareGroup = spareNested[0];
const spareSheet = spareGroup.sheets[0];
const spareSk = sheetKeyOf(spareGroup.key, spareSheet.index);
const sparePlan = buildRenestPlan({
  currentParts: all,
  currentGroups: spareNested,
  cutState: { ...emptyCutSheetState(), stagedCutKeys: [spareSk] },
});
const spareDiff = computeCutSheetDiff(all, sparePlan.nextFrozenSheets);
assert.equal(
  spareDiff.warnings.filter((w) => w.kind === "deleted").length,
  0,
  "spare toe-kick strips on frozen sheet must not emit deleted warnings",
);
const spareSummaries = buildCabinetCutStatusSummaries([cab], [], all, sparePlan.nextFrozenSheets);
assert.equal(
  spareSummaries.reduce((sum, s) => sum + s.deletedCount, 0),
  0,
  "cut status summary must not count spare toe-kick strips on frozen sheet as deleted",
);
console.log("PASS 6: Spare toe-kick strips on frozen sheets emit zero spurious deleted warnings");
