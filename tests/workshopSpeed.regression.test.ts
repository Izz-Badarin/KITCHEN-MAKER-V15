import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet } from "../src/lib/defaults";
import { allParts } from "../src/lib/model";
import { applyManualPlacementsToGroups, nestParts } from "../src/lib/nesting";
import {
  buildMergeSpareToeKicksUpdate,
  buildMovePartToSheetUpdate,
  buildSwapPlacementUpdate,
  computeEdgeBandRollPlan,
  consumeSavedRemnant,
  edgeBandLabelsHtml,
  filterSavedRemnants,
  findSwapCandidate,
  mergeDetectedRemnants,
  remnantLabelsHtml,
  remnantQtyOf,
  resolveBandRollLengthM,
} from "../src/lib/workshopSpeed";
import type { OffcutStockItem, Settings } from "../src/types";

const S: Settings = { ...DEFAULT_SETTINGS, bomWastePct: 10 };

// 1. One-action nesting drag-to-swap (same sheet & cross-sheet + invalid group rejection)
{
  const cabA = makeCabinet("base", 600, 720, 560, "SwapA");
  const cabB = makeCabinet("tall", 800, 2100, 560, "SwapB");
  const groups = nestParts(allParts([cabA, cabB], S), S);
  const plyGroup = groups.find((g) => g.material === "plywood");
  assert.ok(plyGroup && plyGroup.sheets.length >= 1, "plywood nesting group exists");

  const s0 = plyGroup.sheets[0];
  assert.ok(s0.placed.length >= 2, "sheet 0 has at least 2 parts to swap");
  const p0 = s0.placed[0];
  const p1 = s0.placed[1];
  assert.ok(p0.instanceKey && p1.instanceKey, "placed parts have instanceKeys");

  // Hit-testing finds p1 when dragging p0's center onto p1
  const hit = findSwapCandidate(s0, 0, p1.x + (p1.w - p0.w) / 2, p1.y + (p1.h - p0.h) / 2, p0.w, p0.h);
  assert.equal(hit, 1, "findSwapCandidate selects part under dragged center");

  // Same-sheet swap exchanges both entries atomically
  const sameSwap = buildSwapPlacementUpdate(groups, p0.instanceKey!, p1.instanceKey!, S);
  assert.equal(sameSwap.ok, true, "same-sheet swap succeeds");
  if (sameSwap.ok) {
    assert.ok(sameSwap.patch[p0.instanceKey!], "patch updates source key");
    assert.ok(sameSwap.patch[p1.instanceKey!], "patch updates target key");
    const applied = applyManualPlacementsToGroups(groups, sameSwap.patch, S);
    const appliedPly = applied.find((g) => g.key === plyGroup.key)!;
    const newP0 = appliedPly.sheets.flatMap((s) => s.placed).find((p) => p.instanceKey === p0.instanceKey);
    const newP1 = appliedPly.sheets.flatMap((s) => s.placed).find((p) => p.instanceKey === p1.instanceKey);
    assert.ok(newP0 && newP1, "both parts remain present after swap");
  }

  // Cross-sheet swap works when a second sheet exists
  if (plyGroup.sheets.length >= 2 && plyGroup.sheets[1].placed[0]?.instanceKey) {
    const q1 = plyGroup.sheets[1].placed[0];
    const crossSwap = buildSwapPlacementUpdate(groups, p0.instanceKey!, q1.instanceKey!, S);
    assert.equal(crossSwap.ok, true, "cross-sheet swap within same material group succeeds");
    if (crossSwap.ok) {
      assert.equal(crossSwap.patch[p0.instanceKey!].sheetIndex, 1, "source moves to target sheet 1");
      assert.equal(crossSwap.patch[q1.instanceKey!].sheetIndex, 0, "target moves to source sheet 0");
    }
  }

  // Cross-material swap is safely rejected
  const otherGroup = groups.find((g) => g.key !== plyGroup.key && g.sheets[0]?.placed[0]?.instanceKey);
  if (otherGroup) {
    const otherKey = otherGroup.sheets[0].placed[0].instanceKey!;
    const badSwap = buildSwapPlacementUpdate(groups, p0.instanceKey!, otherKey, S);
    assert.equal(badSwap.ok, false, "swap across different material/thickness groups is rejected");
  }

  // Self swap rejected
  assert.equal(buildSwapPlacementUpdate(groups, p0.instanceKey!, p0.instanceKey!, S).ok, false, "self-swap rejected");

  // Move part from one sheet to another sheet in the same group
  const smallPart = plyGroup.sheets[0].placed.reduce((best, p) => (p.w * p.h < best.w * best.h ? p : best), plyGroup.sheets[0].placed[0]);
  if (plyGroup.sheets.length >= 2) {
    const moved = buildMovePartToSheetUpdate(groups, smallPart.instanceKey!, 1, S);
    assert.equal(moved.ok, true, "moving part to another sheet succeeds");
    if (moved.ok) {
      assert.equal(moved.patch[smallPart.instanceKey!].sheetIndex, 1, "patch places part on target sheet 1");
      const applied = applyManualPlacementsToGroups(groups, moved.patch, S);
      const appliedPly = applied.find((g) => g.key === plyGroup.key)!;
      assert.equal(
        appliedPly.sheets[0].placed.some((p) => p.instanceKey === smallPart.instanceKey),
        false,
        "part removed from source sheet 0",
      );
      assert.equal(
        appliedPly.sheets[1].placed.some((p) => p.instanceKey === smallPart.instanceKey),
        true,
        "part now lives on target sheet 1",
      );
    }
    assert.equal(buildMovePartToSheetUpdate(groups, smallPart.instanceKey!, 0, S).ok, false, "moving to same sheet rejected");
  }
}

// 2. Remnant inventory: batch save with min-size & dedup, qty, location filter, Mark Used, labels
{
  const initial: OffcutStockItem[] = [
    { id: "r1", material: "plywood", matId: S.defaultPlyId, thickness: 16.5, w: 800, h: 600, qty: 2, location: "Rack A2", label: "Sheet #1" },
  ];
  const merged = mergeDetectedRemnants(
    initial,
    [
      { material: "plywood", matId: S.defaultPlyId, thickness: 16.5, w: 800, h: 600, label: "Sheet #1" }, // dup
      { material: "mdf", matId: null, thickness: 19, w: 1200, h: 420, label: "Sheet #2" }, // valid
      { material: "back", matId: null, thickness: 5, w: 200, h: 180, label: "Sheet #3" }, // too small
      { material: "plywood", matId: S.defaultPlyId, thickness: 16.5, w: 300, h: 900, label: "Sheet #4" }, // valid rotated
    ],
    250,
    250,
    "2026-12-20",
  );
  assert.equal(merged.addedCount, 2, "adds only non-duplicate remnants meeting min dimensions");
  assert.equal(merged.skippedDup, 1, "skips duplicate remnant");
  assert.equal(merged.skippedSmall, 1, "skips undersized remnant");

  // Filter by material & rack query
  assert.equal(filterSavedRemnants(merged.next, { material: "mdf" }).length, 1, "filters by material");
  assert.equal(filterSavedRemnants(merged.next, { material: "all", query: "rack a2" }).length, 1, "filters by rack location");

  // Mark Used decrements qty first, then removes when qty reaches 1
  const dec = consumeSavedRemnant(merged.next, "r1");
  assert.equal(dec.removed, false, "decrements qty when > 1 instead of removing");
  assert.equal(remnantQtyOf(dec.next.find((x) => x.id === "r1")!), 1, "qty decremented from 2 to 1");
  const rem = consumeSavedRemnant(dec.next, "r1");
  assert.equal(rem.removed, true, "removes remnant when last piece is consumed");
  assert.ok(!rem.next.some((x) => x.id === "r1"), "removed remnant absent from stock");

  // Printable remnant labels (English & Arabic RTL)
  const enHtml = remnantLabelsHtml(merged.next, { ...S, labelTemplate: { ...S.labelTemplate!, language: "en" } }, { name: "Job 1", type: "Kitchen", customerId: null, status: "draft", notes: "" });
  assert.ok(enHtml.includes("Rack A2") && enHtml.includes("800 × 600"), "English remnant label includes rack & dimensions");
  const arHtml = remnantLabelsHtml(merged.next, { ...S, labelTemplate: { ...S.labelTemplate!, language: "ar" } }, { name: "Job 1", type: "Kitchen", customerId: null, status: "draft", notes: "" });
  assert.ok(arHtml.includes('dir="rtl"') && arHtml.includes("بواقي"), "Arabic remnant label renders RTL Arabic text");
}

// 3. Edge-banding roll planner & printable roll labels
{
  const Sroll: Settings = {
    ...S,
    edgeBandRollLengthM: 100,
    edgeBandRollLengths: { "natural white oak": 50 },
  };
  assert.equal(resolveBandRollLengthM(Sroll, "Natural White Oak"), 50, "per-material roll override resolves case-insensitively");
  assert.equal(resolveBandRollLengthM(Sroll, "MDF"), 100, "unlisted material falls back to default roll length");

  const plan = computeEdgeBandRollPlan(
    [
      { material: "Natural White Oak", meters: 75, mm: 75000 }, // +10% = 82.5m → 2 × 50m rolls = 100m (17.5m left)
      { material: "MDF", meters: 20, mm: 20000 },               // +10% = 22.0m → 1 × 100m roll = 100m (78.0m left)
    ],
    Sroll,
    10,
  );
  assert.equal(plan[0].orderMeters, 82.5);
  assert.equal(plan[0].rollsNeeded, 2);
  assert.equal(plan[0].leftoverM, 17.5);
  assert.equal(plan[1].orderMeters, 22);
  assert.equal(plan[1].rollsNeeded, 1);
  assert.equal(plan[1].leftoverM, 78);

  const labelHtml = edgeBandLabelsHtml(plan, { ...Sroll, labelTemplate: { ...S.labelTemplate!, language: "both" } }, { name: "Villa Kitchen", type: "Kitchen", customerId: null, status: "draft", notes: "" }, 10);
  assert.ok(labelHtml.includes("2 rolls") && labelHtml.includes("82.5 m") && labelHtml.includes("شريط حافة"), "bilingual edge-banding roll label renders rolls, order meters, and Arabic heading");
}

// 4. Merging two adjacent extra spare toe kicks into one (with adjacency & blocker checks)
{
  const mkSpare = (id: string, x: number, y: number, w: number, h: number, cabId = "spare:toe-kick") => ({
    instanceKey: id,
    x,
    y,
    w,
    h,
    rotated: false,
    part: {
      cabId,
      cabName: "Spare",
      name: `Toe Kick Spare ${Math.min(w, h)}x${Math.max(w, h)}`,
      w,
      h,
      qty: 1,
      material: "plywood" as const,
      thickness: 16.5,
      band: {},
      holes: [],
      grooves: [],
      shape: "rect" as const,
      outline: [],
      grain: false,
      noRotate: false,
      note: "",
    },
  });
  const baseGrp = [
    {
      key: "plywood@16.5@def",
      material: "plywood" as const,
      matId: null,
      thickness: 16.5,
      sheetW: 1220,
      sheetH: 2440,
      sheets: [
        {
          index: 0,
          key: "plywood@16.5@def",
          material: "plywood" as const,
          matId: null,
          thickness: 16.5,
          sheetW: 1220,
          sheetH: 2440,
          placed: [
            mkSpare("sp-1", 6, 6, 600, 115),
            mkSpare("sp-2", 610.01, 6, 500, 115), // adjacent end-to-end (4.01mm gap)
            mkSpare("sp-far", 6, 900, 600, 115), // far away
            mkSpare("real-1", 6, 200, 400, 400, "cab-1"), // real cut-list part
          ],
          offcuts: [],
          util: 0.2,
          usedArea: 600 * 115 + 500 * 115 + 600 * 115 + 400 * 400,
          spareKickCount: 3,
          strategy: "test",
        },
      ],
      partCount: 4,
      totalArea: 0,
      avgUtil: 0.2,
      unplaced: 0,
      unplacedParts: [],
      strategy: "test",
    },
  ];
  const Smerge: Settings = { ...S, sheetW: 1220, sheetH: 2440, sheetMargin: 4.01, partClearance: 4.01, bitDiameter: 4 };

  // Adjacent pair merges cleanly into 1104.01 x 115
  const okMerge = buildMergeSpareToeKicksUpdate(baseGrp, "sp-1", "sp-2", Smerge);
  assert.equal(okMerge.ok, true, `adjacent aligned spare toe kicks merge cleanly (${!okMerge.ok ? okMerge.reason : ""})`);
  if (okMerge.ok) {
    assert.equal(okMerge.mergedW, 1104.01);
    assert.equal(okMerge.mergedH, 115);
    const applied = applyManualPlacementsToGroups(baseGrp, okMerge.patch, Smerge);
    const sh = applied[0].sheets[0];
    assert.equal(sh.placed.some((p) => p.instanceKey === "sp-2"), false, "second strip removed");
    const kept = sh.placed.find((p) => p.instanceKey === "sp-1");
    assert.ok(kept && kept.w === 1104.01 && kept.h === 115, "first strip resized to merged dimensions");
    assert.equal(sh.spareKickCount, 2, "spare kick count decremented from 3 to 2");
  }

  // Far-apart pair is rejected
  const farMerge = buildMergeSpareToeKicksUpdate(baseGrp, "sp-1", "sp-far", Smerge);
  assert.equal(farMerge.ok, false, "far-apart spare toe kicks cannot merge");

  // Real cut-list part is protected
  const realMerge = buildMergeSpareToeKicksUpdate(baseGrp, "sp-1", "real-1", Smerge);
  assert.equal(realMerge.ok, false, "real cut-list parts cannot be merged as spare toe kicks");

  // Wait: if another part sits in the gap between two strips, merge is rejected
  const blockedGrp = [
    {
      ...baseGrp[0],
      sheets: [
        {
          ...baseGrp[0].sheets[0],
          placed: [
            mkSpare("sp-a", 6, 6, 500, 115),
            mkSpare("sp-b", 520, 6, 500, 115),
            mkSpare("blk", 509, 6, 8, 115, "cab-2"),
          ],
        },
      ],
    },
  ];
  const blockedMerge = buildMergeSpareToeKicksUpdate(blockedGrp, "sp-a", "sp-b", Smerge);
  assert.equal(blockedMerge.ok, false, "merge blocked when another part lies between strips");

  // Exact 0.01mm coordinate preserved, and rotating a merged strip swaps overrideW/overrideH cleanly
  const precGrp = [
    {
      ...baseGrp[0],
      sheets: [
        {
          ...baseGrp[0].sheets[0],
          placed: [
            mkSpare("sp-p1", 6.23, 6.45, 500, 115),
            mkSpare("sp-p2", 510.24, 6.45, 400, 115),
            mkSpare("sp-p3", 914.25, 6.45, 200, 115),
          ],
          spareKickCount: 3,
        },
      ],
    },
  ];
  const chain1 = buildMergeSpareToeKicksUpdate(precGrp, "sp-p1", "sp-p2", Smerge);
  assert.equal(chain1.ok, true, "first step of 3-strip chain merge succeeds");
  if (chain1.ok) {
    assert.equal(chain1.patch["sp-p1"]?.x, 6.23, "0.01mm X preserved");
    assert.equal(chain1.patch["sp-p1"]?.y, 6.45, "0.01mm Y preserved");
    const after1 = applyManualPlacementsToGroups(precGrp, chain1.patch, Smerge);
    const kept1 = after1[0].sheets[0].placed.find((p) => p.instanceKey === "sp-p1");
    assert.ok(kept1 && kept1.x === 6.23 && kept1.y === 6.45, "applyManualPlacementsToGroups preserves 0.01mm coords on merged spare");

    // Chain merge with 3rd strip
    const chain2 = buildMergeSpareToeKicksUpdate(after1, "sp-p1", "sp-p3", Smerge);
    assert.equal(chain2.ok, true, `3-strip chain merge succeeds (${!chain2.ok ? chain2.reason : ""})`);
    if (chain2.ok) {
      assert.equal(chain2.mergedW, 1108.02);
      assert.equal(chain2.mergedH, 115);
    }

    // Rotate merged strip 90° with swapped overrideW/overrideH
    const rotatedPatch = {
      ...chain1.patch,
      "sp-p1": {
        ...chain1.patch["sp-p1"]!,
        rotated: true,
        rotDeg: 90 as const,
        overrideW: chain1.mergedH,
        overrideH: chain1.mergedW,
      },
    };
    const afterRot = applyManualPlacementsToGroups(precGrp, rotatedPatch, Smerge);
    const rotStrip = afterRot[0].sheets[0].placed.find((p) => p.instanceKey === "sp-p1");
    assert.ok(rotStrip && rotStrip.w === 115 && rotStrip.h === 904.01 && rotStrip.part.w === 904.01 && rotStrip.part.h === 115, "rotated merged strip swaps placed w/h while preserving unrotated part w/h");
  }

  // Vertical (Y-aligned) merge + unrelated overlap elsewhere on sheet does not block
  const vertGrp = [
    {
      ...baseGrp[0],
      sheets: [
        {
          ...baseGrp[0].sheets[0],
          placed: [
            mkSpare("sp-v1", 6, 6, 115, 500),
            mkSpare("sp-v2", 6, 510.01, 115, 450),
            mkSpare("unrel-1", 600, 1200, 200, 200, "cab-9"),
            mkSpare("unrel-2", 610, 1210, 200, 200, "cab-10"),
          ],
          spareKickCount: 2,
        },
      ],
    },
  ];
  const vertMerge = buildMergeSpareToeKicksUpdate(vertGrp, "sp-v1", "sp-v2", Smerge);
  assert.equal(vertMerge.ok, true, `vertical merge succeeds despite unrelated overlap (${!vertMerge.ok ? vertMerge.reason : ""})`);
  if (vertMerge.ok) {
    assert.equal(vertMerge.mergedW, 115);
    assert.equal(vertMerge.mergedH, 954.01);
  }
}

console.log("PASS workshopSpeed: nesting drag-swap & cross-sheet swap, remnant batch save/filter/Mark Used/labels, edge-banding roll planner/labels, and spare toe kick merge");
