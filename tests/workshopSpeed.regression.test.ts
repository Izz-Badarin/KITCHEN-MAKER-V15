import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet } from "../src/lib/defaults";
import { allParts } from "../src/lib/model";
import { applyManualPlacementsToGroups, nestParts } from "../src/lib/nesting";
import {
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

console.log("PASS workshopSpeed: nesting drag-swap & cross-sheet swap, remnant batch save/filter/Mark Used/labels, and edge-banding roll planner/labels");
