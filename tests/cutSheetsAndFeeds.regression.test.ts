import assert from "node:assert/strict";
import {
  ATC_TOOL_LIBRARY,
  DEFAULT_6MM_FEED_RATE,
  MIN_CNC_PLUNGE_RATE,
  createFlat6mmT6Slot,
  createSyntecE60VerifiedPreset,
} from "../src/lib/atcTools";
import { BUILT_IN_CNC_PRESETS, DEFAULT_ROUTER_PLUNGE_MM_MIN } from "../src/lib/cncPresets";
import { DEFAULT_SETTINGS, migrateSettings } from "../src/lib/defaults";
import {
  buildRenestPlan,
  computeCutSheetDiff,
  emptyCutSheetState,
  freezeSheetSnapshot,
  mergeFrozenWithUncutGroups,
  sheetKeyOf,
  toggleStagedCutSheet,
} from "../src/lib/cutSheets";
import type { NestGroup, Sheet } from "../src/lib/nesting";
import type { Part } from "../src/types";

// 1. CNC speed & feed defaults
assert.equal(DEFAULT_6MM_FEED_RATE, 12000);
assert.equal(MIN_CNC_PLUNGE_RATE, 9000);
assert.equal(DEFAULT_ROUTER_PLUNGE_MM_MIN, 9000);

for (const tool of ATC_TOOL_LIBRARY) {
  assert.equal(tool.sourcePlungeRateMmPerSec, 150, `ATC tool T${tool.toolNumber} source plunge must be 150 mm/s (9000 mm/min)`);
  if (Math.abs(tool.diameter - 6) < 0.05) {
    assert.equal(tool.sourceFeedRateMmPerSec, 200, `6mm ATC tool T${tool.toolNumber} feed must be 200 mm/s (12000 mm/min)`);
  }
}

const t6 = createFlat6mmT6Slot();
assert.equal(t6.feedRate, 12000, "T6 6mm flat slot default feed must be 12000");
assert.equal(t6.plungeRate, 9000, "T6 6mm flat slot default plunge must be 9000");

const e60 = createSyntecE60VerifiedPreset();
for (const tool of e60.tools) {
  if (!tool.enabled && tool.diameter <= 0) continue;
  assert.ok(tool.plungeRate >= 9000, `Syntec E60 tool T${tool.toolNumber} plunge must be >= 9000 (got ${tool.plungeRate})`);
  if (Math.abs(tool.diameter - 6) < 0.05) {
    assert.equal(tool.feedRate, 12000, `Syntec E60 6mm tool T${tool.toolNumber} feed must be 12000`);
  }
}

const mdfGroove6 = BUILT_IN_CNC_PRESETS.find((p) => p.id === "builtin-mdf-groove-6");
assert.ok(mdfGroove6, "builtin-mdf-groove-6 preset must exist");
assert.equal(mdfGroove6.feedRate, 12000, "6mm MDF groove preset feed must be 12000");
assert.equal(mdfGroove6.plungeRate, 9000, "6mm MDF groove preset plunge must be 9000");

// Auto-migration for existing saved profiles
const oldSaved = migrateSettings({
  ...DEFAULT_SETTINGS,
  machineProfiles: [
    {
      ...e60,
      id: "saved-custom",
      name: "Saved Custom",
      customConfigured: true,
      feed6mm12000PlungeAll9000MigratedV1: false,
      feedRate: 6000,
      plungeRate: 4500,
      tools: e60.tools.map((t) =>
        Math.abs(t.diameter - 6) < 0.05
          ? { ...t, feedRate: 7000, plungeRate: 4000 }
          : { ...t, feedRate: 8000, plungeRate: 3000 },
      ),
    },
  ],
});
const migratedProfile = oldSaved.machineProfiles[0];
assert.equal(migratedProfile.feed6mm12000PlungeAll9000MigratedV1, true, "migration flag must be set");
assert.equal(migratedProfile.plungeRate, 9000, "profile fallback plunge rate migrates to 9000");
for (const tool of migratedProfile.tools) {
  if (!tool.enabled && tool.diameter <= 0) continue;
  assert.equal(tool.plungeRate, 9000, `migrated tool T${tool.toolNumber} plunge must be 9000`);
  if (Math.abs(tool.diameter - 6) < 0.05) {
    assert.equal(tool.feedRate, 12000, `migrated 6mm tool T${tool.toolNumber} feed must be 12000`);
  }
}

// Re-running migration after user customizes plunge/feed respects user override
const afterCustomEdit = migrateSettings({
  ...oldSaved,
  machineProfiles: [
    {
      ...migratedProfile,
      tools: migratedProfile.tools.map((t) =>
        t.toolNumber === 6 ? { ...t, feedRate: 10500, plungeRate: 7500 } : t,
      ),
    },
  ],
});
const customT6 = afterCustomEdit.machineProfiles[0].tools.find((t) => t.toolNumber === 6)!;
assert.equal(customT6.feedRate, 10500, "post-migration user feed edit must be preserved");
assert.equal(customT6.plungeRate, 7500, "post-migration user plunge edit must be preserved");

// 2. Cut-sheet tracking engine
function makePart(overrides: Partial<Part> & { cabId: string; cabName: string; name: string; w: number; h: number }): Part {
  return {
    thickness: 18,
    material: "Plywood",
    qty: 1,
    grain: false,
    band: [false, false, false, false],
    ...overrides,
  };
}

const sideA = makePart({ cabId: "cab1", cabName: "Base-01", name: "Left Side", w: 560, h: 720 });
const sideB = makePart({ cabId: "cab1", cabName: "Base-01", name: "Right Side", w: 560, h: 720 });
const shelf = makePart({ cabId: "cab1", cabName: "Base-01", name: "Shelf", w: 564, h: 520 });

const groupKey = "Plywood::18";
const sheet0: Sheet = {
  index: 0,
  material: "Plywood",
  matId: null,
  thickness: 18,
  sheetW: 1220,
  sheetH: 2440,
  util: 0.27,
  placed: [
    { part: sideA, x: 10, y: 10, w: 560, h: 720, rotated: false, instanceKey: `${groupKey}#0#0` },
    { part: sideB, x: 580, y: 10, w: 560, h: 720, rotated: false, instanceKey: `${groupKey}#0#1` },
  ],
  offcuts: [],
};
const sheet1: Sheet = {
  index: 1,
  material: "Plywood",
  matId: null,
  thickness: 18,
  sheetW: 1220,
  sheetH: 2440,
  util: 0.1,
  placed: [
    { part: shelf, x: 10, y: 10, w: 564, h: 520, rotated: false, instanceKey: `${groupKey}#1#0` },
  ],
  offcuts: [],
};
const baseGroups: NestGroup[] = [
  { key: groupKey, label: "Plywood 18mm", material: "Plywood", thickness: 18, sheets: [sheet0, sheet1], unplaced: [], totalParts: 3 },
];

// Staging a cut sheet does NOT freeze or mutate frozenSheets (zero auto-renest!)
const initialState = emptyCutSheetState();
const sk0 = sheetKeyOf(groupKey, 0);
const staged = toggleStagedCutSheet(initialState, sk0);
assert.deepEqual(staged.stagedCutKeys, [sk0], "clicking marks sheet as staged only");
assert.equal(staged.frozenSheets.length, 0, "frozenSheets must remain empty until Re-nest Uncut Parts");

// Unstaging removes it cleanly
const unstaged = toggleStagedCutSheet(staged, sk0);
assert.deepEqual(unstaged.stagedCutKeys, [], "clicking again unstages sheet");

// Freeze sheet 0 explicitly via freezeSheetSnapshot
const frozenSnap = freezeSheetSnapshot(baseGroups[0], sheet0, sk0, "Sheet 1 — Plywood 18mm");
assert.equal(frozenSnap.parts.length, 2);

// Modify Left Side height 720 -> 780, delete Right Side, keep Shelf, add new cabinet part
const modifiedSideA = makePart({ cabId: "cab1", cabName: "Base-01", name: "Left Side", w: 560, h: 780 });
const newCabDoor = makePart({ cabId: "cab2", cabName: "Wall-01", name: "Top Panel", w: 800, h: 350 });

const diff = computeCutSheetDiff([modifiedSideA, shelf, newCabDoor], [frozenSnap]);
assert.equal(diff.matchedCutCount, 0, "no exact cut matches left after edit + delete");
assert.equal(diff.uncutParts.length, 3, "modified replacement + uncut shelf + new cab part must go to uncut");
assert.equal(diff.replacementKeys.length, 1, "modified cut part must be flagged as replacement");
const modWarn = diff.warnings.find((w) => w.kind === "modified");
const delWarn = diff.warnings.find((w) => w.kind === "deleted");
assert.ok(modWarn, "must emit modified warning for edited already-cut part");
assert.equal(modWarn.cabName, "Base-01");
assert.equal(modWarn.partName, "Left Side");
assert.ok(modWarn.oldSize?.includes("720") && modWarn.newSize?.includes("780"));
assert.ok(delWarn, "must emit deleted warning for removed already-cut part");
assert.equal(delWarn.partName, "Right Side");

// Exact cut match stays on frozen sheet and is excluded from uncut re-nest
const exactDiff = computeCutSheetDiff([sideA, sideB, shelf, newCabDoor], [frozenSnap]);
assert.equal(exactDiff.matchedCutCount, 2);
assert.equal(exactDiff.warnings.length, 0);
assert.equal(exactDiff.uncutParts.length, 2, "only Shelf and new Top Panel should re-nest");

// buildRenestPlan commits staged cut sheets into frozenSheets
const plan = buildRenestPlan({
  currentParts: [sideA, sideB, shelf, newCabDoor],
  currentGroups: baseGroups,
  cutState: staged,
});
assert.equal(plan.nextCutState.frozenSheets.length, 1, "commit must freeze staged sheet 0");
assert.equal(plan.nextCutState.frozenSheets[0].sheetKey, sk0);
assert.equal(plan.partsToNest.length, 2, "plan must only re-nest uncut + new parts");

// mergeFrozenWithUncutGroups keeps frozen sheet 0 at index 0 and places uncut sheet after it
const uncutGroups: NestGroup[] = [
  {
    key: groupKey,
    label: "Plywood 18mm",
    material: "Plywood",
    thickness: 18,
    totalParts: 2,
    sheets: [
      {
        index: 0,
        material: "Plywood",
        matId: null,
        thickness: 18,
        sheetW: 1220,
        sheetH: 2440,
        util: 0.2,
        placed: [
          { part: shelf, x: 10, y: 10, w: 564, h: 520, rotated: false, instanceKey: `${groupKey}#u#0` },
          { part: newCabDoor, x: 10, y: 540, w: 800, h: 350, rotated: false, instanceKey: `${groupKey}#u#1` },
        ],
        offcuts: [],
      },
    ],
    unplaced: [],
  },
];
const merged = mergeFrozenWithUncutGroups(plan.nextCutState.frozenSheets, uncutGroups, DEFAULT_SETTINGS);
assert.equal(merged.length, 1);
assert.equal(merged[0].sheets.length, 2, "frozen sheet 0 + uncut sheet 1");
assert.equal(merged[0].sheets[0].placed.length, 2, "frozen sheet 0 keeps exact 2 cut parts");
assert.equal(merged[0].sheets[1].placed.length, 2, "uncut sheet 1 contains Shelf + new Top Panel");

console.log("PASS cutSheetsAndFeeds: 6mm feed 12000, all plunge 9000, auto-migration, staging w/o auto-renest, cut-sheet diff warnings & merge");
