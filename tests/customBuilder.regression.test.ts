import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet, mkColumn } from "../src/lib/defaults";
import {
  buildBatchCabinetsFromTemplate,
  getCustomCabinetSanityWarnings,
  nextAvailableCabinetName,
  parseBatchWidths,
  summarizeCabinetParts,
} from "../src/lib/customBuilder";
import { allParts, effectiveDrawerHoleY, resolveHiddenDrawerBox } from "../src/lib/model";
import { computeSectionClearGaps } from "../src/lib/svgZoom";

const cab = makeCabinet("custom", 600, 820, 560, "Custom-01", DEFAULT_SETTINGS);

// 1. Live part summary produces positive real part counts matching material breakdown
const summary = summarizeCabinetParts(cab, DEFAULT_SETTINGS);
assert.ok(summary.total > 0, "custom cabinet must produce cut parts");
assert.equal(summary.total, summary.plywood + summary.mdf + summary.back + summary.glass, "breakdown must sum to total");

// 2. Next available name respects both project cabinets and session-created names
assert.equal(nextAvailableCabinetName("Custom-01", []), "Custom-01");
const bumped = nextAvailableCabinetName("Custom-01", ["Custom-01", "Custom-02"]);
assert.notEqual(bumped, "Custom-01");
assert.notEqual(bumped, "Custom-02");

// 3. Batch widths parser handles spaces/commas/semicolons, deduplicates, and reports invalid tokens
const parsed = parseBatchWidths("400, 600; 800 600 abc 20 5000");
assert.deepEqual(parsed.widths, [400, 600, 800]);
assert.deepEqual(parsed.invalidTokens, ["abc", "20", "5000"]);

// 4. Batch cloning produces unique IDs, unique names, and preserves height/depth/qty
const batch = buildBatchCabinetsFromTemplate(cab, [400, 600, 800], ["Custom-01", "Custom-01-600"]);
assert.equal(batch.length, 3);
assert.deepEqual(batch.map((c) => c.width), [400, 600, 800]);
assert.equal(new Set(batch.map((c) => c.id)).size, 3, "each batch cabinet needs a unique id");
assert.equal(new Set(batch.map((c) => c.name)).size, 3, "each batch cabinet needs a unique name");
assert.ok(!batch.some((c) => c.name === "Custom-01-600"), "existing name collision must be bumped");
assert.equal(batch[0].height, cab.height);
assert.equal(batch[0].depth, cab.depth);

// 5. Dimension sanity warnings catch narrow carcass, blank name, and oversized single door
const narrowNotes = getCustomCabinetSanityWarnings({ ...cab, name: "", width: 40 }, DEFAULT_SETTINGS, []);
assert.ok(narrowNotes.some((n) => n.level === "warn" && n.message.includes("blank")), "flags blank name");
assert.ok(narrowNotes.some((n) => n.level === "err" && n.message.includes("narrow")), "flags narrow width");

// 6. Batch cloning preserves groupId, roomFinishColor, handleStyle, handleFinish, and covers
const styledCab = {
  ...cab,
  groupId: "grp-kitchen-a",
  roomFinishColor: "#2f3542",
  roomFinishScope: "fronts" as const,
  handleStyle: "knob" as const,
  handleFinish: "brass" as const,
};
const styledBatch = buildBatchCabinetsFromTemplate(styledCab, [450, 600], []);
assert.equal(styledBatch[0].groupId, "grp-kitchen-a");
assert.equal(styledBatch[1].groupId, "grp-kitchen-a");
assert.equal(styledBatch[0].handleStyle, "knob");
assert.equal(styledBatch[0].handleFinish, "brass");
assert.equal(styledBatch[0].roomFinishColor, "#2f3542");

// 7. Hidden drawer box works on BOTH kitchen and non-kitchen cabinets with independent kitchen drawer rules & overrides
const kitchenWithHBox = makeCabinet("custom", 800, 820, 560, "Kitchen-HB", DEFAULT_SETTINGS, { isKitchen: true });
kitchenWithHBox.rows = [
  {
    id: "r1",
    h: 720,
    columns: [
      mkColumn({
        id: "c1",
        hiddenDrawerBox: "3",
        hiddenDrawerBoxKitchen: true,
        hiddenDrawerBoxSlideDepthCm: 45,
        hiddenDrawerBoxYOffset: 65,
        hiddenDrawerBoxLastOffset: 115,
        hiddenDrawerBoxLastFlags: [false, true, false],
      }),
    ],
  },
];
const hBoxRes = resolveHiddenDrawerBox(kitchenWithHBox.rows[0].columns[0], kitchenWithHBox, DEFAULT_SETTINGS, 720);
assert.equal(hBoxRes.enabled, true, "hidden drawer box must stay enabled even when cab.isKitchen is true");
assert.equal(hBoxRes.isKitchen, true, "independent kitchen rule must be active");
assert.equal(hBoxRes.slideDepthCm, 45, "slide depth override must be respected");
assert.equal(hBoxRes.effectiveDrawers.length, 3);
assert.equal(hBoxRes.effectiveDrawers[1].isLastDrawer, true, "per-drawer last flag override must apply");
const y0 = effectiveDrawerHoleY(hBoxRes.effectiveDrawers[0], hBoxRes.effectiveDrawers, true, 0, hBoxRes.effectiveSettings, kitchenWithHBox, hBoxRes.holeOverrides);
const y1 = effectiveDrawerHoleY(hBoxRes.effectiveDrawers[1], hBoxRes.effectiveDrawers, true, 1, hBoxRes.effectiveSettings, kitchenWithHBox, hBoxRes.holeOverrides);
assert.equal(Math.round(y0), 65, "start Y offset override must drive drawer 1 hole Y");
assert.equal(Math.round(y1), 240 + 115, "last-drawer offset override must drive flagged drawer 2 hole Y");

const hbParts = allParts([kitchenWithHBox], DEFAULT_SETTINGS);
const innerSideL = hbParts.find((p) => p.name.includes("Hidden drawer box side L"));
assert.ok(innerSideL, "hidden drawer box side L must be generated on kitchen cabinet");
assert.ok(hbParts.some((p) => p.name.includes("Kitchen drawer bottom")), "kitchen drawer bottom parts must be generated inside hidden drawer box");
assert.ok(hbParts.some((p) => p.name.includes("Kitchen drawer back")), "kitchen drawer back parts must be generated inside hidden drawer box");
const innerSideYs = (innerSideL?.holes ?? []).map((h) => (innerSideL && innerSideL.w > innerSideL.h ? h.x : h.y));
assert.ok(innerSideYs.some((v) => Math.abs(v - 65) < 0.5), "inner box side L must drill drawer 1 at overridden Y=65");
assert.ok(innerSideYs.some((v) => Math.abs(v - 355) < 0.5), "inner box side L must drill flagged last drawer 2 at overridden Y=355");

// 8. Sub-section shelves now generate shelf-pin holes
const subShelfCab = makeCabinet("custom", 600, 900, 560, "SubShelf", DEFAULT_SETTINGS);
subShelfCab.rows = [
  {
    id: "rs",
    h: 800,
    columns: [
      mkColumn({
        id: "cs",
        sub: [mkColumn({ id: "sub1", shelves: 2, shelfMode: "manual", shelfPositions: [120, 260] })],
      }),
    ],
  },
];
const subParts = allParts([subShelfCab], DEFAULT_SETTINGS);
const subSideL = subParts.find((p) => p.panelKey === "side-L");
assert.ok(subSideL && subSideL.holes.some((h) => h.kind === "shelf"), "sub-section shelves must drill shelf-pin holes");

// 9. computeSectionClearGaps honors explicit aligned/manual shelf centers
const alignedGaps = computeSectionClearGaps(720, 18, 18, 2, 18, [200, 500]);
assert.equal(alignedGaps.segments.length, 3);
assert.equal(alignedGaps.segments[0].gapMm, 173, "bottom gap uses explicit shelf center 200mm");
assert.equal(alignedGaps.segments[1].gapMm, 282, "middle gap uses explicit centers 200..500mm");

console.log("PASS customBuilder: part summary, naming, batch/groups, hidden box kitchen rules, sub-section shelf holes, aligned clear gaps");
