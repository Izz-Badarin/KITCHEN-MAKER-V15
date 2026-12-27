import type {
  ManualSheetPlacementMap,
  OffcutStockItem,
  PartMaterial,
  ProjectInfo,
  Settings,
} from "../types";
import { bomOrderQty, partMatName, uid } from "./defaults";
import {
  auditSheetPlacementsDetailed,
  effectiveRotDeg,
  evaluateSheetPlacements,
  isSpareToeKickPart,
  nestSheetEdgeMargins,
  resolveSheetCutParams,
  roundMm2,
  type NestGroup,
  type PlacedPart,
  type Sheet,
} from "./nesting";

/* ============================================================================
 * 1. One-Action Nesting Drag-to-Swap Helpers
 * ========================================================================== */

export interface LocatedPlacement {
  group: NestGroup;
  sheet: Sheet;
  placed: PlacedPart;
  index: number;
}

export function locatePlacedByKey(groups: NestGroup[], instanceKey: string): LocatedPlacement | null {
  for (const group of groups) {
    for (const sheet of group.sheets) {
      const idx = sheet.placed.findIndex((p) => p.instanceKey === instanceKey);
      if (idx >= 0) {
        return { group, sheet, placed: sheet.placed[idx], index: idx };
      }
    }
  }
  return null;
}

function overlapArea(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): number {
  const ox = Math.min(ax + aw, bx + bw) - Math.max(ax, bx);
  const oy = Math.min(ay + ah, by + bh) - Math.max(ay, by);
  return ox > 0 && oy > 0 ? ox * oy : 0;
}

/**
 * Hit-test the best swap target on a sheet while dragging a part.
 * Prefers a part containing the dragged part's center; otherwise chooses
 * the part with the largest overlap (at least 25% of the smaller part's area).
 */
export function findSwapCandidate(
  sheet: Sheet,
  draggedIndex: number,
  draggedX: number,
  draggedY: number,
  draggedW: number,
  draggedH: number,
): number | null {
  const cx = draggedX + draggedW / 2;
  const cy = draggedY + draggedH / 2;
  const draggedArea = Math.max(1, draggedW * draggedH);

  let centerHit: { index: number; dist: number } | null = null;
  let bestOverlap: { index: number; ratio: number } | null = null;

  for (let i = 0; i < sheet.placed.length; i++) {
    if (i === draggedIndex) continue;
    const p = sheet.placed[i];
    if (!p.instanceKey) continue;

    if (cx >= p.x && cx <= p.x + p.w && cy >= p.y && cy <= p.y + p.h) {
      const pcx = p.x + p.w / 2;
      const pcy = p.y + p.h / 2;
      const dist = Math.hypot(cx - pcx, cy - pcy);
      if (!centerHit || dist < centerHit.dist) {
        centerHit = { index: i, dist };
      }
    }

    const ov = overlapArea(draggedX, draggedY, draggedW, draggedH, p.x, p.y, p.w, p.h);
    if (ov > 0) {
      const minArea = Math.min(draggedArea, Math.max(1, p.w * p.h));
      const ratio = ov / minArea;
      if (ratio >= 0.25 && (!bestOverlap || ratio > bestOverlap.ratio)) {
        bestOverlap = { index: i, ratio };
      }
    }
  }

  return centerHit?.index ?? bestOverlap?.index ?? null;
}

export type SwapResult =
  | {
      ok: true;
      patch: ManualSheetPlacementMap;
      message: string;
      hasWarning: boolean;
      warningDetail?: string;
    }
  | {
      ok: false;
      reason: string;
    };

/**
 * Atomically swap two nested parts (same sheet or cross-sheet within the same
 * material + thickness group), validating bounds and clearance on the affected sheet(s).
 */
export function buildSwapPlacementUpdate(
  groups: NestGroup[],
  sourceInstanceKey: string,
  targetInstanceKey: string,
  S: Settings,
): SwapResult {
  if (!sourceInstanceKey || !targetInstanceKey || sourceInstanceKey === targetInstanceKey) {
    return { ok: false, reason: "Select two different parts to swap." };
  }
  const src = locatePlacedByKey(groups, sourceInstanceKey);
  const dst = locatePlacedByKey(groups, targetInstanceKey);
  if (!src || !dst) {
    return { ok: false, reason: "One of the parts is no longer available in the current layout." };
  }
  if (src.group.key !== dst.group.key) {
    return { ok: false, reason: "Can only swap parts from the same material and thickness group." };
  }

  const margin = Math.max(0, S.sheetMargin);
  const dstUseW = (dst.sheet.sheetW || S.sheetW) - 2 * margin;
  const dstUseH = (dst.sheet.sheetH || S.sheetH) - 2 * margin;
  const srcUseW = (src.sheet.sheetW || S.sheetW) - 2 * margin;
  const srcUseH = (src.sheet.sheetH || S.sheetH) - 2 * margin;

  // Clamp swapped anchor strictly inside each target sheet's usable bounds if needed
  const clamp = (val: number, max: number) => Math.max(0, Math.min(Math.max(0, max), Math.round(val * 10) / 10));

  const srcNewX = clamp(dst.placed.x, dstUseW - src.placed.w);
  const srcNewY = clamp(dst.placed.y, dstUseH - src.placed.h);
  const dstNewX = clamp(src.placed.x, srcUseW - dst.placed.w);
  const dstNewY = clamp(src.placed.y, srcUseH - dst.placed.h);

  const patch: ManualSheetPlacementMap = {
    [sourceInstanceKey]: {
      sheetIndex: dst.sheet.index,
      x: srcNewX,
      y: srcNewY,
      rotated: src.placed.rotated,
      ...(src.placed.rotDeg !== undefined ? { rotDeg: src.placed.rotDeg } : {}),
      ...(src.placed.mirrorX ? { mirrorX: true } : {}),
      ...(src.placed.mirrorY ? { mirrorY: true } : {}),
    },
    [targetInstanceKey]: {
      sheetIndex: src.sheet.index,
      x: dstNewX,
      y: dstNewY,
      rotated: dst.placed.rotated,
      ...(dst.placed.rotDeg !== undefined ? { rotDeg: dst.placed.rotDeg } : {}),
      ...(dst.placed.mirrorX ? { mirrorX: true } : {}),
      ...(dst.placed.mirrorY ? { mirrorY: true } : {}),
    },
  };

  // Validate affected sheet(s) for collisions or margin breaches
  const affectedSheets = src.sheet.index === dst.sheet.index ? [src.sheet] : [src.sheet, dst.sheet];
  let hasWarning = false;
  for (const sh of affectedSheets) {
    const nextPlaced: PlacedPart[] = [];
    for (const p of sh.placed) {
      if (p.instanceKey === sourceInstanceKey && dst.sheet.index === sh.index) {
        nextPlaced.push({ ...p, x: srcNewX, y: srcNewY });
      } else if (p.instanceKey === targetInstanceKey && src.sheet.index === sh.index) {
        nextPlaced.push({ ...p, x: dstNewX, y: dstNewY });
      } else if (p.instanceKey !== sourceInstanceKey && p.instanceKey !== targetInstanceKey) {
        nextPlaced.push(p);
      }
    }
    if (sh.index === dst.sheet.index && src.sheet.index !== dst.sheet.index) {
      nextPlaced.push({ ...src.placed, x: srcNewX, y: srcNewY });
    }
    if (sh.index === src.sheet.index && src.sheet.index !== dst.sheet.index) {
      nextPlaced.push({ ...dst.placed, x: dstNewX, y: dstNewY });
    }
    const ev = evaluateSheetPlacements({ ...sh, placed: nextPlaced }, S);
    if (ev.collidingIndices.size > 0 || ev.outOfBoundsIndices.size > 0) {
      hasWarning = true;
    }
  }

  const sameSheet = src.sheet.index === dst.sheet.index;
  return {
    ok: true,
    patch,
    hasWarning,
    warningDetail: hasWarning
      ? "Check red overlap / margin highlight — nudge or rotate if needed."
      : undefined,
    message: sameSheet
      ? `Swapped ${src.placed.part.name} ↔ ${dst.placed.part.name} on Sheet #${src.sheet.index + 1}.`
      : `Swapped ${src.placed.part.name} (Sht #${src.sheet.index + 1}) ↔ ${dst.placed.part.name} (Sht #${dst.sheet.index + 1}).`,
  };
}

export type MoveToSheetResult =
  | {
      ok: true;
      patch: ManualSheetPlacementMap;
      targetSheetIndex: number;
      message: string;
      hasWarning: boolean;
      warningDetail?: string;
    }
  | {
      ok: false;
      reason: string;
    };

/**
 * Move a nested part from its current sheet to another sheet in the same material
 * + thickness group, automatically picking the cleanest open non-overlapping slot
 * (keeping the part's rotation/mirror, or rotating 90° if allowed and needed to fit).
 */
export function buildMovePartToSheetUpdate(
  groups: NestGroup[],
  sourceInstanceKey: string,
  targetSheetIndex: number,
  S: Settings,
): MoveToSheetResult {
  if (!sourceInstanceKey) {
    return { ok: false, reason: "Select a part to move." };
  }
  const src = locatePlacedByKey(groups, sourceInstanceKey);
  if (!src) {
    return { ok: false, reason: "This part is no longer available in the current layout." };
  }
  const dstSheet = src.group.sheets.find((s) => s.index === targetSheetIndex);
  if (!dstSheet) {
    return { ok: false, reason: "Target sheet not found in this material group." };
  }
  if (dstSheet.index === src.sheet.index) {
    return { ok: false, reason: `Part is already on Sheet #${dstSheet.index + 1}.` };
  }

  const baseMargin = Math.max(0, S.sheetMargin ?? 0);
  const cp = resolveSheetCutParams(dstSheet, S);
  const gap = Math.max(0, cp.gapMm);
  const SW = dstSheet.sheetW || S.sheetW;
  const SH = dstSheet.sheetH || S.sheetH;
  const clampAxis = src.group.clampAxis ?? (S.nestDirection === "Y" ? "Y" : "X");
  const origin = S.cncSimulation?.origin ?? "bottom-left";
  const margins = nestSheetEdgeMargins(baseMargin, gap, origin, clampAxis, cp.bitMm);

  const minX = Math.max(0, margins.left - baseMargin);
  const minY = Math.max(0, margins.bottom - baseMargin);
  const maxX = SW - baseMargin - margins.right;
  const maxY = SH - baseMargin - margins.top;

  const baseDeg = effectiveRotDeg(src.placed);
  const canRot =
    !S.grainLock &&
    !src.placed.part.grain &&
    (S.ignoreNoRotate === true || !src.placed.part.noRotate);
  const altDeg = ((baseDeg + 90) % 360) as 0 | 90 | 180 | 270;

  const orientations: { deg: 0 | 90 | 180 | 270; w: number; h: number }[] = [
    { deg: baseDeg, w: src.placed.w, h: src.placed.h },
  ];
  if (canRot && Math.abs(src.placed.w - src.placed.h) > 0.01) {
    orientations.push({ deg: altDeg, w: src.placed.h, h: src.placed.w });
  }

  const existing = dstSheet.placed.filter((p) => p.instanceKey !== sourceInstanceKey);
  const evalParams = {
    ...S,
    sheetMargin: baseMargin,
    partClearance: gap,
    bitDiameter: cp.bitMm,
  };

  // Build candidate anchor points (bottom-left + adjacent to every existing part & offcut).
  const xs = new Set<number>([minX]);
  const ys = new Set<number>([minY]);
  for (const p of existing) {
    xs.add(Math.round((p.x + p.w + gap) * 100) / 100);
    ys.add(Math.round((p.y + p.h + gap) * 100) / 100);
    xs.add(Math.round(p.x * 100) / 100);
    ys.add(Math.round(p.y * 100) / 100);
  }
  for (const o of dstSheet.offcuts ?? []) {
    xs.add(Math.round(o.x * 100) / 100);
    ys.add(Math.round(o.y * 100) / 100);
  }

  let best: { x: number; y: number; deg: 0 | 90 | 180 | 270; w: number; h: number; rotated: boolean } | null = null;

  for (const ori of orientations) {
    const validXs = [...xs].filter((x) => x >= minX - 0.05 && x + ori.w <= maxX + 0.05).sort((a, b) => a - b);
    const validYs = [...ys].filter((y) => y >= minY - 0.05 && y + ori.h <= maxY + 0.05).sort((a, b) => a - b);
    for (const cy of validYs) {
      for (const cx of validXs) {
        const candPlaced: PlacedPart = {
          ...src.placed,
          x: Math.round(cx * 10) / 10,
          y: Math.round(cy * 10) / 10,
          w: ori.w,
          h: ori.h,
          rotated: ori.deg === 90 || ori.deg === 270,
          rotDeg: ori.deg,
        };
        const ev = evaluateSheetPlacements({ ...dstSheet, placed: [...existing, candPlaced] }, evalParams);
        if (ev.collidingIndices.size === 0 && ev.outOfBoundsIndices.size === 0) {
          best = {
            x: candPlaced.x,
            y: candPlaced.y,
            deg: ori.deg,
            w: ori.w,
            h: ori.h,
            rotated: candPlaced.rotated,
          };
          break;
        }
      }
      if (best) break;
    }
    if (best) break;
  }

  const chosen = best ?? {
    x: Math.max(minX, Math.min(Math.max(minX, maxX - src.placed.w), Math.round(src.placed.x * 10) / 10)),
    y: Math.max(minY, Math.min(Math.max(minY, maxY - src.placed.h), Math.round(src.placed.y * 10) / 10)),
    deg: baseDeg,
    w: src.placed.w,
    h: src.placed.h,
    rotated: baseDeg === 90 || baseDeg === 270,
  };

  const patch: ManualSheetPlacementMap = {
    [sourceInstanceKey]: {
      sheetIndex: dstSheet.index,
      x: Math.round(chosen.x * 10) / 10,
      y: Math.round(chosen.y * 10) / 10,
      rotated: chosen.rotated,
      rotDeg: chosen.deg,
      ...(src.placed.mirrorX ? { mirrorX: true } : {}),
      ...(src.placed.mirrorY ? { mirrorY: true } : {}),
    },
  };

  const rotatedNote = chosen.deg !== baseDeg ? " (rotated 90° to fit)" : "";
  return {
    ok: true,
    patch,
    targetSheetIndex: dstSheet.index,
    hasWarning: !best,
    warningDetail: !best
      ? "Sheet is tight — nudge, rotate, or swap a part to clear the red highlight."
      : undefined,
    message: `Moved ${src.placed.part.name} from Sheet #${src.sheet.index + 1} to Sheet #${dstSheet.index + 1}${rotatedNote}.`,
  };
}

export type MergeSpareKicksResult =
  | {
      ok: true;
      patch: ManualSheetPlacementMap;
      keptKey: string;
      removedKey: string;
      mergedW: number;
      mergedH: number;
      message: string;
    }
  | {
      ok: false;
      reason: string;
    };

/**
 * Merge two adjacent extra spare toe-kick strips on the same sheet into one
 * combined strip. Strictly verifies:
 *   - Both parts are extra spare toe-kick strips (never real cut-list parts)
 *   - Both are on the same material/thickness group and same sheet
 *   - They are physically near each other and aligned along one shared edge
 *   - The merged rectangle does not overlap any other part or exceed sheet bounds
 */
export function buildMergeSpareToeKicksUpdate(
  groups: NestGroup[],
  keyA: string,
  keyB: string,
  S: Settings,
): MergeSpareKicksResult {
  if (!keyA || !keyB || keyA === keyB) {
    return { ok: false, reason: "Select two different extra toe kicks to merge." };
  }
  const locA = locatePlacedByKey(groups, keyA);
  const locB = locatePlacedByKey(groups, keyB);
  if (!locA || !locB) {
    return { ok: false, reason: "One of the selected extra toe kicks is no longer available." };
  }
  if (!isSpareToeKickPart(locA.placed.part) || !isSpareToeKickPart(locB.placed.part)) {
    return { ok: false, reason: "Only extra spare toe-kick strips can be merged (real cut-list parts are protected)." };
  }
  if (locA.group.key !== locB.group.key || locA.sheet.index !== locB.sheet.index) {
    return { ok: false, reason: "Both extra toe kicks must be on the same sheet to merge." };
  }

  const sheet = locA.sheet;
  const a = locA.placed;
  const b = locB.placed;
  const cp = resolveSheetCutParams(sheet, S);
  const maxNearGap = Math.max(cp.gapMm * 2 + 2, 15);
  const alignTol = 15;

  const gapX = Math.max(0, b.x - (a.x + a.w), a.x - (b.x + b.w));
  const gapY = Math.max(0, b.y - (a.y + a.h), a.y - (b.y + b.h));
  const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);

  const nearInX =
    gapX <= maxNearGap + 0.05 &&
    overlapY >= 0.5 * Math.min(a.h, b.h) &&
    Math.abs(a.y - b.y) <= alignTol &&
    Math.abs((a.y + a.h) - (b.y + b.h)) <= alignTol;

  const nearInY =
    gapY <= maxNearGap + 0.05 &&
    overlapX >= 0.5 * Math.min(a.w, b.w) &&
    Math.abs(a.x - b.x) <= alignTol &&
    Math.abs((a.x + a.w) - (b.x + b.w)) <= alignTol;

  if (!nearInX && !nearInY) {
    const distMm = Math.round(Math.hypot(gapX, gapY));
    return {
      ok: false,
      reason: `These extra toe kicks are not close enough or aligned to merge (${distMm}mm apart, max ${Math.round(maxNearGap)}mm). Move them beside each other first.`,
    };
  }

  const minX = roundMm2(Math.min(a.x, b.x));
  const minY = roundMm2(Math.min(a.y, b.y));
  const maxX = roundMm2(Math.max(a.x + a.w, b.x + b.w));
  const maxY = roundMm2(Math.max(a.y + a.h, b.y + b.h));
  const mergedW = roundMm2(maxX - minX);
  const mergedH = roundMm2(maxY - minY);
  const shortDim = Math.round(Math.min(mergedW, mergedH));
  const longDim = Math.round(Math.max(mergedW, mergedH));
  const mergedName = `Toe Kick Spare ${shortDim}×${longDim}`;

  const mergedPlaced: PlacedPart = {
    ...a,
    part: {
      ...a.part,
      name: mergedName,
      w: mergedW,
      h: mergedH,
    },
    x: minX,
    y: minY,
    w: mergedW,
    h: mergedH,
    rotated: false,
    rotDeg: 0,
    mirrorX: false,
    mirrorY: false,
  };

  const others = sheet.placed.filter((p) => p.instanceKey !== keyA && p.instanceKey !== keyB);
  const baseMargin = Math.max(0, S.sheetMargin ?? 0);
  const auditRes = auditSheetPlacementsDetailed(
    { ...sheet, placed: [...others, mergedPlaced] },
    {
      margin: baseMargin,
      clearance: cp.gapMm,
      origin: S.cncSimulation?.origin ?? "bottom-left",
      clampAxis: locA.group.clampAxis ?? (S.nestDirection === "Y" ? "Y" : "X"),
      bitDiameter: cp.bitMm,
    },
  );
  const mergedIdx = others.length;
  const collidesOther = auditRes.collidingIndices.has(mergedIdx);
  const mergedOutOfBounds = auditRes.outOfBoundsIndices.has(mergedIdx);
  if (collidesOther || mergedOutOfBounds) {
    return {
      ok: false,
      reason: collidesOther
        ? "Cannot merge — another part lies between these strips or too close to the merged strip."
        : "Cannot merge — the merged strip would exceed safe sheet bounds.",
    };
  }

  const patch: ManualSheetPlacementMap = {
    [keyA]: {
      sheetIndex: sheet.index,
      x: minX,
      y: minY,
      rotated: false,
      rotDeg: 0,
      mirrorX: false,
      mirrorY: false,
      overrideW: mergedW,
      overrideH: mergedH,
      overrideName: mergedName,
    },
    [keyB]: {
      sheetIndex: sheet.index,
      x: b.x,
      y: b.y,
      rotated: b.rotated,
      removed: true,
    },
  };

  return {
    ok: true,
    patch,
    keptKey: keyA,
    removedKey: keyB,
    mergedW,
    mergedH,
    message: `Merged 2 extra toe kicks into one ${shortDim}×${longDim} mm strip on Sheet #${sheet.index + 1}.`,
  };
}

/* ============================================================================
 * 2. Remnant Inventory Library & One-Click Reuse Helpers
 * ========================================================================== */

export const DEFAULT_REMNANT_MIN_W = 250;
export const DEFAULT_REMNANT_MIN_H = 250;

export function remnantQtyOf(item: Pick<OffcutStockItem, "qty">): number {
  const n = Math.round(Number(item.qty ?? 1));
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

export interface DetectedRemnantCandidate {
  material: PartMaterial;
  matId: string | null;
  thickness: number;
  w: number;
  h: number;
  label?: string;
}

/**
 * Batch-save detected remnants that meet minimum dimensions (in either orientation),
 * automatically merging duplicates into existing entries' `qty`? No — skip exact dupes
 * cleanly so re-clicking "Save All" is idempotent and never double-counts.
 */
export function mergeDetectedRemnants(
  saved: OffcutStockItem[],
  candidates: DetectedRemnantCandidate[],
  minW = DEFAULT_REMNANT_MIN_W,
  minH = DEFAULT_REMNANT_MIN_H,
  todayIso = new Date().toISOString().slice(0, 10),
): { next: OffcutStockItem[]; addedCount: number; skippedSmall: number; skippedDup: number } {
  const next = [...saved];
  let addedCount = 0;
  let skippedSmall = 0;
  let skippedDup = 0;

  const minLong = Math.max(minW, minH);
  const minShort = Math.min(minW, minH);

  const keyOf = (m: PartMaterial, matId: string | null, thk: number, w: number, h: number, label?: string) =>
    `${m}|${matId ?? ""}|${Math.round(thk * 10) / 10}|${Math.round(w)}x${Math.round(h)}|${(label ?? "").trim().toLowerCase()}`;

  const seen = new Set(next.map((x) => keyOf(x.material, x.matId ?? null, x.thickness, x.w, x.h, x.label)));

  for (const c of candidates) {
    const wMm = Math.round(c.w);
    const hMm = Math.round(c.h);
    const longSide = Math.max(wMm, hMm);
    const shortSide = Math.min(wMm, hMm);
    if (longSide < minLong || shortSide < minShort) {
      skippedSmall++;
      continue;
    }
    const k = keyOf(c.material, c.matId ?? null, c.thickness, wMm, hMm, c.label);
    if (seen.has(k)) {
      skippedDup++;
      continue;
    }
    seen.add(k);
    next.push({
      id: uid(),
      material: c.material,
      matId: c.matId,
      thickness: Math.round(c.thickness * 10) / 10,
      w: wMm,
      h: hMm,
      qty: 1,
      label: c.label,
      createdAt: todayIso,
    });
    addedCount++;
  }

  return { next, addedCount, skippedSmall, skippedDup };
}

/**
 * Mark a remnant as used after cutting: decrements `qty` when > 1, otherwise removes it.
 * Returns the previous item so the caller can offer an instant Undo toast.
 */
export function consumeSavedRemnant(
  saved: OffcutStockItem[],
  id: string,
): { next: OffcutStockItem[]; prevItem: OffcutStockItem | null; removed: boolean } {
  const target = saved.find((x) => x.id === id) ?? null;
  if (!target) return { next: saved, prevItem: null, removed: false };
  const qty = remnantQtyOf(target);
  if (qty > 1) {
    return {
      next: saved.map((x) =>
        x.id === id ? { ...x, qty: qty - 1, usedAt: new Date().toISOString().slice(0, 10) } : x,
      ),
      prevItem: target,
      removed: false,
    };
  }
  return {
    next: saved.filter((x) => x.id !== id),
    prevItem: target,
    removed: true,
  };
}

export function filterSavedRemnants(
  saved: OffcutStockItem[],
  filter: { material: "all" | PartMaterial; thickness?: number | "all"; query?: string },
): OffcutStockItem[] {
  const q = (filter.query ?? "").trim().toLowerCase();
  return saved.filter((item) => {
    if (filter.material !== "all" && item.material !== filter.material) return false;
    if (filter.thickness !== undefined && filter.thickness !== "all") {
      if (Math.abs(item.thickness - filter.thickness) > 0.05) return false;
    }
    if (q) {
      const hay = `${item.label ?? ""} ${item.location ?? ""} ${item.note ?? ""} ${item.w}x${item.h} ${item.w}×${item.h} ${item.thickness}mm ${item.material}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/* ============================================================================
 * 3. Edge-Banding Roll Planner Helpers
 * ========================================================================== */

export const DEFAULT_EDGE_BAND_ROLL_M = 100;
export const EDGE_BAND_ROLL_PRESETS = [50, 100, 150, 200] as const;

export function normalizeBandMatKey(material: string): string {
  return (material || "").trim().toLowerCase();
}

export function resolveBandRollLengthM(settings: Settings, material?: string): number {
  if (material) {
    const k = normalizeBandMatKey(material);
    const override = settings.edgeBandRollLengths?.[k];
    if (typeof override === "number" && Number.isFinite(override) && override >= 1) {
      return Math.round(override * 10) / 10;
    }
  }
  const def = settings.edgeBandRollLengthM;
  return typeof def === "number" && Number.isFinite(def) && def >= 1
    ? Math.round(def * 10) / 10
    : DEFAULT_EDGE_BAND_ROLL_M;
}

export interface EdgeBandRollPlanRow {
  material: string;
  mm: number;
  netMeters: number;
  orderMeters: number;
  rollLengthM: number;
  rollsNeeded: number;
  totalPurchasedM: number;
  leftoverM: number;
  fillPct: number;
}

export function computeEdgeBandRollPlan(
  bandingRows: Array<{ material: string; meters: number; mm: number }>,
  settings: Settings,
  wastePct: number,
): EdgeBandRollPlanRow[] {
  return bandingRows.map((b) => {
    const netMeters = Math.round(b.meters * 10) / 10;
    const orderMeters = bomOrderQty(netMeters, "m", `Edge banding — ${b.material}`, wastePct);
    const rollLengthM = resolveBandRollLengthM(settings, b.material);
    const rollsNeeded = orderMeters > 0 ? Math.max(1, Math.ceil(orderMeters / rollLengthM - 1e-6)) : 0;
    const totalPurchasedM = Math.round(rollsNeeded * rollLengthM * 10) / 10;
    const leftoverM = Math.max(0, Math.round((totalPurchasedM - orderMeters) * 10) / 10);
    const fillPct = totalPurchasedM > 0 ? Math.min(100, Math.round((orderMeters / totalPurchasedM) * 100)) : 0;
    return {
      material: b.material,
      mm: b.mm,
      netMeters,
      orderMeters,
      rollLengthM,
      rollsNeeded,
      totalPurchasedM,
      leftoverM,
      fillPct,
    };
  });
}

/* ============================================================================
 * 4. Offline Printable Workshop Stickers (Remnants & Edge-Banding Rolls)
 * ========================================================================== */

function escHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch] ?? ch));
}

export function remnantLabelsHtml(
  items: OffcutStockItem[],
  settings: Settings,
  project?: ProjectInfo | null,
): string {
  const lang = settings.labelTemplate?.language ?? "en";
  const isRtl = lang === "ar";
  const projName = escHtml(project?.name || "Workshop Stock");
  const cards = items.map((item) => {
    const matName = escHtml(partMatName(settings, { material: item.material, matId: item.matId }));
    const qty = remnantQtyOf(item);
    const areaM2 = ((item.w * item.h) / 1e6).toFixed(2);
    const loc = item.location?.trim() ? escHtml(item.location.trim()) : "—";
    const lbl = item.label?.trim() ? escHtml(item.label.trim()) : (isRtl ? "بواقي لوح" : "Remnant");
    const title = lang === "both" ? `Remnant / بواقي · ${lbl}` : isRtl ? `بواقي · ${lbl}` : `Remnant · ${lbl}`;
    return `<article class="sticker" dir="${isRtl ? "rtl" : "ltr"}">
      <div class="head"><strong>${title}</strong><span>×${qty}</span></div>
      <div class="size">${Math.round(item.w)} × ${Math.round(item.h)} × ${item.thickness} mm</div>
      <div class="meta">${matName} · ${areaM2} m²</div>
      <div class="foot"><span>${isRtl ? "الموقع" : "Rack"}: <b>${loc}</b></span><span>${projName}</span></div>
    </article>`;
  }).join("");

  return `<!doctype html><html><head><meta charset="utf-8"><title>Remnant Labels</title><style>
    @page { size: A4; margin: 8mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Segoe UI", Tahoma, Arial, sans-serif; color: #0f172a; background: #fff; }
    .toolbar { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; background: #0f172a; color: #fff; }
    .toolbar button { background: #0284c7; color: #fff; border: 0; border-radius: 5px; padding: 7px 14px; font-weight: 600; cursor: pointer; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8mm; padding: 8mm; }
    .sticker { border: 1.5px solid #0f172a; border-radius: 4px; padding: 4.5mm; break-inside: avoid; display: flex; flex-direction: column; gap: 2mm; }
    .head { display: flex; justify-content: space-between; align-items: baseline; font-size: 9.5pt; border-bottom: 1px solid #cbd5e1; padding-bottom: 1.5mm; }
    .head span { font-family: monospace; font-weight: 700; font-size: 11pt; }
    .size { font-family: monospace; font-size: 15pt; font-weight: 700; letter-spacing: -0.02em; }
    .meta { font-size: 9.5pt; color: #334155; }
    .foot { display: flex; justify-content: space-between; font-size: 8.5pt; color: #475569; border-top: 1px dashed #cbd5e1; padding-top: 1.5mm; }
    @media print { .toolbar { display: none; } .grid { padding: 0; } }
  </style></head><body>
    <div class="toolbar"><span>Remnant Stock Labels (${items.length})</span><button onclick="window.print()">Print Labels</button></div>
    <main class="grid">${cards}</main>
  </body></html>`;
}

export function edgeBandLabelsHtml(
  plan: EdgeBandRollPlanRow[],
  settings: Settings,
  project?: ProjectInfo | null,
  wastePct = 10,
): string {
  const lang = settings.labelTemplate?.language ?? "en";
  const isRtl = lang === "ar";
  const projName = escHtml(project?.name || "Workshop Job");
  const dateStr = new Date().toISOString().slice(0, 10);
  const cards = plan.map((row) => {
    const title = lang === "both"
      ? `Edge Banding / شريط حافة`
      : isRtl ? "شريط حافة" : "Edge Banding";
    return `<article class="sticker" dir="${isRtl ? "rtl" : "ltr"}">
      <div class="head"><strong>${title}</strong><span>${row.rollsNeeded} ${row.rollsNeeded === 1 ? "roll" : "rolls"}</span></div>
      <div class="mat">${escHtml(row.material)}</div>
      <div class="size">${row.orderMeters.toFixed(1)} m <small>(+${wastePct}%)</small></div>
      <div class="meta">${isRtl ? "صافي" : "Net"}: ${row.netMeters.toFixed(1)} m · ${isRtl ? "طول الرول" : "Roll"}: ${row.rollLengthM} m · ${isRtl ? "المتبقي" : "Leftover"}: ${row.leftoverM.toFixed(1)} m</div>
      <div class="foot"><span>${projName}</span><span>${dateStr}</span></div>
    </article>`;
  }).join("");

  return `<!doctype html><html><head><meta charset="utf-8"><title>Edge-Banding Roll Labels</title><style>
    @page { size: A4; margin: 8mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Segoe UI", Tahoma, Arial, sans-serif; color: #0f172a; background: #fff; }
    .toolbar { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; background: #0f172a; color: #fff; }
    .toolbar button { background: #0284c7; color: #fff; border: 0; border-radius: 5px; padding: 7px 14px; font-weight: 600; cursor: pointer; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8mm; padding: 8mm; }
    .sticker { border: 1.5px solid #0f172a; border-radius: 4px; padding: 4.5mm; break-inside: avoid; display: flex; flex-direction: column; gap: 2mm; }
    .head { display: flex; justify-content: space-between; align-items: baseline; font-size: 9pt; color: #475569; border-bottom: 1px solid #cbd5e1; padding-bottom: 1.5mm; }
    .head span { font-family: monospace; font-weight: 700; font-size: 11pt; color: #0f172a; }
    .mat { font-size: 12.5pt; font-weight: 700; }
    .size { font-family: monospace; font-size: 16pt; font-weight: 700; }
    .size small { font-size: 9.5pt; font-weight: 500; color: #475569; }
    .meta { font-family: monospace; font-size: 8.5pt; color: #334155; }
    .foot { display: flex; justify-content: space-between; font-size: 8.5pt; color: #475569; border-top: 1px dashed #cbd5e1; padding-top: 1.5mm; }
    @media print { .toolbar { display: none; } .grid { padding: 0; } }
  </style></head><body>
    <div class="toolbar"><span>Edge-Banding Roll Labels (${plan.length})</span><button onclick="window.print()">Print Labels</button></div>
    <main class="grid">${cards}</main>
  </body></html>`;
}
