import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet, mkColumn, mkDrawer, TYPE_META } from "../src/lib/defaults";
import { appendStackedBox, manualShelfPositions, remainingSectionHeight, removeStackedBox, resizeRowsToTarget, splitColumnIntoRows, splitRowsAcrossBoxes } from "../src/lib/editCabinet";
import { effectiveDrawerHoleY, kickH, validateCabinet } from "../src/lib/model";

for (const type of Object.keys(TYPE_META) as (keyof typeof TYPE_META)[]) {
  const fresh = makeCabinet(type, ...TYPE_META[type].dims, `Fresh ${type}`);
  const rowTotal = fresh.rows.reduce((sum, row) => sum + row.h, 0);
  assert.equal(rowTotal, fresh.height, `${type} default rows fill the cabinet when its toe kick is off`);
  assert.equal(validateCabinet(fresh, DEFAULT_SETTINGS).some((issue) => issue.level === "err" && issue.msg.includes("Row heights")), false, `${type} starts without a row-height error`);
}

const kickCabinet = makeCabinet("base", 600, 720, 560, "Kick resize");
const withKickRows = resizeRowsToTarget(kickCabinet.rows, kickCabinet.height - DEFAULT_SETTINGS.kickHeight);
assert.equal(withKickRows.reduce((sum, row) => sum + row.h, 0), kickCabinet.height - DEFAULT_SETTINGS.kickHeight, "enabling toe kick resizes rows to the carcass height");
const withoutKickRows = resizeRowsToTarget(withKickRows, kickCabinet.height);
assert.equal(withoutKickRows.reduce((sum, row) => sum + row.h, 0), kickCabinet.height, "disabling toe kick restores full row height");
assert.ok(withKickRows.every((row) => row.h >= 1), "toe-kick resize never makes a negative/zero row");
assert.equal(kickH({ ...kickCabinet, hasToeKick: false }, DEFAULT_SETTINGS), 0);

const base = makeCabinet("base", 600, 720, 560, "Stacked edit regression");
base.stack = [360, 360];
base.rows = [
  { ...base.rows[0], id: "bottom-row", h: 360, box: 0 },
  { ...base.rows[0], id: "top-row-a", h: 200, box: 1 },
  { ...base.rows[0], id: "top-row-b", h: 160, box: 1 },
];
const result = appendStackedBox(base);
assert.ok(result.cabinet, "a top box can be appended when its final section can be moved");
assert.deepEqual(result.cabinet.stack, [360, 200, 160]);
assert.equal(result.cabinet.rows.find((row) => row.id === "top-row-b")?.box, 2);
assert.equal(validateCabinet(result.cabinet, DEFAULT_SETTINGS).filter((issue) => issue.level === "err").length, 0, "adding a box preserves row-to-box heights");
const removedTop = removeStackedBox(result.cabinet, 2);
assert.ok(removedTop.cabinet, "a box can be removed by merging it into the box below");
assert.deepEqual(removedTop.cabinet.stack, [360, 360]);
assert.equal(removedTop.cabinet.rows.find((row) => row.id === "top-row-b")?.box, 1);
assert.equal(validateCabinet(removedTop.cabinet, DEFAULT_SETTINGS).filter((issue) => issue.level === "err").length, 0, "removing a box preserves total stack and row sums");
const removedBottom = removeStackedBox(result.cabinet, 0);
assert.ok(removedBottom.cabinet, "the bottom box can be merged into the next box");
assert.deepEqual(removedBottom.cabinet.stack, [560, 160]);
assert.equal(removedBottom.cabinet.rows.find((row) => row.id === "bottom-row")?.box, 0);
assert.equal(validateCabinet(removedBottom.cabinet, DEFAULT_SETTINGS).filter((issue) => issue.level === "err").length, 0, "removing the bottom box preserves toe-kick-aware row totals");

const cannotSplit = makeCabinet("base", 600, 720, 560, "Single top row");
cannotSplit.stack = [360, 360];
cannotSplit.rows = [{ ...cannotSplit.rows[0], h: 720, box: 1 }];
const refused = appendStackedBox(cannotSplit);
assert.equal(refused.cabinet, undefined, "cannot add a box if it would leave an empty/invalid top box");
assert.match(refused.reason ?? "", /two sections/);

assert.equal(remainingSectionHeight(720, [360, 250]), 110, "remaining section height is exact");
assert.equal(remainingSectionHeight(720, [360, 360]), 0, "full rows have no remaining section height");
assert.equal(remainingSectionHeight(720, [800]), 0, "overfull rows never return negative remaining height");

const columnWithContents = mkColumn({ shelves: 2, drawers: [mkDrawer(180)], door: null, splitter: true, rail: "suits" });
const splitPatch = splitColumnIntoRows(columnWithContents, (() => { let id = 0; return () => `split-${++id}`; })());
assert.equal(splitPatch.shelves, 0, "split parent no longer advertises hidden shelves");
assert.equal(splitPatch.drawers?.length, 0, "split parent no longer duplicates drawer contents");
assert.equal(splitPatch.splitter, false, "split-only child options are transferred, not left active on parent");
assert.equal(splitPatch.rows?.[0].columns[0].shelves, 2, "existing shelves move into first nested row");
assert.equal(splitPatch.rows?.[0].columns[0].drawers.length, 1, "existing drawers move into first nested row");
assert.equal(splitPatch.rows?.[0].columns[0].rail, "suits", "existing rail moves into first nested row");
assert.deepEqual(manualShelfPositions(500, 3), [125, 250, 375], "manual Y creates three evenly spaced shelf positions when none were stored yet");

const splitBoxRows = splitRowsAcrossBoxes([{ id: "r1", h: 720 }], [360, 360]);
assert.deepEqual(splitBoxRows.map((row) => ({ h: row.h, box: row.box })), [{ h: 360, box: 0 }, { h: 360, box: 1 }], "split stacks divide a single tall row across the two boxes");

// Independent per-drawer kitchen last-drawer Y-offset rule
const kStart = DEFAULT_SETTINGS.kitchenHoleYStart ?? 75;
const kLast = DEFAULT_SETTINGS.kitchenHoleLastOffset ?? 45;
assert.equal(kStart, 75, "kitchenHoleYStart default is 75mm");
assert.equal(kLast, 45, "kitchenHoleLastOffset default is 45mm");
assert.equal(DEFAULT_SETTINGS.kitchenDrawerBottomYOffset, 34, "kitchenDrawerBottomYOffset default is 34mm");
assert.equal(DEFAULT_SETTINGS.kitchenDrawerBackYOffset, 80, "kitchenDrawerBackYOffset default is 80mm");
const kStackDefault = [mkDrawer(180), mkDrawer(180), mkDrawer(240)];
assert.equal(effectiveDrawerHoleY(kStackDefault[0], kStackDefault, true, 0, DEFAULT_SETTINGS), kStart, "default drawer 0 uses start offset");
assert.equal(effectiveDrawerHoleY(kStackDefault[1], kStackDefault, true, 1, DEFAULT_SETTINGS), kStart + 180, "default drawer 1 uses start + cumulative height");
assert.equal(effectiveDrawerHoleY(kStackDefault[2], kStackDefault, true, 2, DEFAULT_SETTINGS), 360 + kLast, "default final drawer uses last-drawer offset");

const kStackForcedOff = [mkDrawer(180), mkDrawer(180), { ...mkDrawer(240), isLastDrawer: false }];
assert.equal(effectiveDrawerHoleY(kStackForcedOff[2], kStackForcedOff, true, 2, DEFAULT_SETTINGS), kStart + 360, "isLastDrawer=false forces standard kitchen Y offset on last drawer");

const kStackMixed = [
  { ...mkDrawer(180), isLastDrawer: true },
  { ...mkDrawer(180), isLastDrawer: false },
  mkDrawer(240),
];
assert.equal(effectiveDrawerHoleY(kStackMixed[0], kStackMixed, true, 0, DEFAULT_SETTINGS), kLast, "isLastDrawer=true on drawer 0 uses last-drawer offset");
assert.equal(effectiveDrawerHoleY(kStackMixed[1], kStackMixed, true, 1, DEFAULT_SETTINGS), kStart + 180, "isLastDrawer=false on drawer 1 stays standard independently");
assert.equal(effectiveDrawerHoleY(kStackMixed[2], kStackMixed, true, 2, DEFAULT_SETTINGS), 360 + kLast, "undefined drawer 2 still defaults to last-drawer offset independently");

// 760mm example check: 3 × 240mm fronts and 260 + 250 + 250 = 760mm
const k760Triple240 = [mkDrawer(240), mkDrawer(240), mkDrawer(240)];
assert.deepEqual(
  k760Triple240.map((d, i) => effectiveDrawerHoleY(d, k760Triple240, true, i, DEFAULT_SETTINGS)),
  [75, 315, 525],
  "3×240mm kitchen stack resolves to [75, 315, 525]mm",
);
const k760Full = [mkDrawer(260), mkDrawer(250), mkDrawer(250)];
assert.deepEqual(
  k760Full.map((d, i) => effectiveDrawerHoleY(d, k760Full, true, i, DEFAULT_SETTINGS)),
  [75, 335, 555],
  "260+250+250 (760mm) kitchen stack resolves to [75, 335, 555]mm",
);

console.log("PASS edit: manual Y positions, stacked-box add preserves heights, remaining row space, and independent kitchen last-drawer rule");
