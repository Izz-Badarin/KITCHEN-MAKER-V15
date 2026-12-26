import type { ManualSheetPlacement, ManualSheetPlacementMap, Settings } from "../types";
import { effectiveRotDeg, planLargestPartBottomLeft, rotatedDims, roundMm2, type PlacedPart, type RotDeg, type Sheet } from "./nesting";

export interface SheetMirrorOptions {
  /** Instance keys that must remain pinned (e.g. locked in CNC). */
  lockedInstanceKeys?: ReadonlySet<string>;
  /**
   * When true (default for legacy parity), flips each part's mirrorX/mirrorY flag along with its position.
   * When false, rearranges part coordinates across the sheet centerline while keeping each part un-mirrored.
   */
  flipPartFlags?: boolean;
}

export interface SheetMirrorResult {
  patch: ManualSheetPlacementMap;
  mirroredCount: number;
  skippedLockedCount: number;
  skippedMissingKeyCount: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Build a ManualSheetPlacementMap patch that mirrors every eligible part on a sheet
 * across the sheet's horizontal (X) or vertical (Y) centerline.
 * By default flips the matching per-part mirror flag; pass { flipPartFlags: false }
 * to rearrange positions only while keeping each part's orientation unchanged.
 */
export function buildSheetMirrorPatch(
  sheet: Sheet,
  axis: "x" | "y",
  marginMm: number,
  options: SheetMirrorOptions = {},
): SheetMirrorResult {
  const locked = options.lockedInstanceKeys;
  const flipFlags = options.flipPartFlags !== false;
  const useW = Math.max(0, sheet.sheetW - 2 * marginMm);
  const useH = Math.max(0, sheet.sheetH - 2 * marginMm);
  const patch: ManualSheetPlacementMap = {};
  let mirroredCount = 0;
  let skippedLockedCount = 0;
  let skippedMissingKeyCount = 0;

  for (const p of sheet.placed) {
    if (!p.instanceKey) {
      skippedMissingKeyCount += 1;
      continue;
    }
    if (locked?.has(p.instanceKey)) {
      skippedLockedCount += 1;
      continue;
    }
    const deg = effectiveRotDeg(p);
    const nextX = axis === "x" ? useW - p.x - p.w : p.x;
    const nextY = axis === "y" ? useH - p.y - p.h : p.y;
    const nextMX = flipFlags && axis === "x" ? !p.mirrorX : Boolean(p.mirrorX);
    const nextMY = flipFlags && axis === "y" ? !p.mirrorY : Boolean(p.mirrorY);
    patch[p.instanceKey] = {
      sheetIndex: sheet.index,
      x: round1(nextX),
      y: round1(nextY),
      rotated: deg === 90 || deg === 270,
      rotDeg: deg,
      mirrorX: nextMX,
      mirrorY: nextMY,
    };
    mirroredCount += 1;
  }

  return { patch, mirroredCount, skippedLockedCount, skippedMissingKeyCount };
}

/**
 * Build a ManualSheetPlacement entry for a single part transform (rotation and/or mirror)
 * while keeping the part's current sheet origin (clamped inside usable bounds if rotation swaps W/H).
 */
export function buildPartTransformPlacement(
  placed: PlacedPart,
  sheet: Sheet,
  marginMm: number,
  next: { rotDeg?: RotDeg; mirrorX?: boolean; mirrorY?: boolean },
): ManualSheetPlacement | null {
  if (!placed.instanceKey) return null;
  const nextDeg: RotDeg = next.rotDeg ?? effectiveRotDeg(placed);
  const dims = rotatedDims(placed.part.w, placed.part.h, nextDeg);
  const useW = Math.max(0, sheet.sheetW - 2 * marginMm);
  const useH = Math.max(0, sheet.sheetH - 2 * marginMm);
  const clampedX = dims.w <= useW ? Math.min(Math.max(0, placed.x), useW - dims.w) : placed.x;
  const clampedY = dims.h <= useH ? Math.min(Math.max(0, placed.y), useH - dims.h) : placed.y;
  const nextMX = next.mirrorX !== undefined ? Boolean(next.mirrorX) : Boolean(placed.mirrorX);
  const nextMY = next.mirrorY !== undefined ? Boolean(next.mirrorY) : Boolean(placed.mirrorY);
  return {
    sheetIndex: sheet.index,
    x: round1(clampedX),
    y: round1(clampedY),
    rotated: nextDeg === 90 || nextDeg === 270,
    rotDeg: nextDeg,
    mirrorX: nextMX,
    mirrorY: nextMY,
  };
}

/**
 * Clear mirrorX/mirrorY flags on every eligible mirrored part on a sheet while preserving positions and rotations.
 */
export function buildResetSheetMirrorPatch(
  sheet: Sheet,
  options: SheetMirrorOptions = {},
): SheetMirrorResult {
  const locked = options.lockedInstanceKeys;
  const patch: ManualSheetPlacementMap = {};
  let mirroredCount = 0;
  let skippedLockedCount = 0;
  let skippedMissingKeyCount = 0;

  for (const p of sheet.placed) {
    if (!p.mirrorX && !p.mirrorY) continue;
    if (!p.instanceKey) {
      skippedMissingKeyCount += 1;
      continue;
    }
    if (locked?.has(p.instanceKey)) {
      skippedLockedCount += 1;
      continue;
    }
    const deg = effectiveRotDeg(p);
    patch[p.instanceKey] = {
      sheetIndex: sheet.index,
      x: round1(p.x),
      y: round1(p.y),
      rotated: deg === 90 || deg === 270,
      rotDeg: deg,
      mirrorX: false,
      mirrorY: false,
    };
    mirroredCount += 1;
  }

  return { patch, mirroredCount, skippedLockedCount, skippedMissingKeyCount };
}

/** Format a compact operator badge for rotation and mirror state. */
export function formatPlacementTransformBadge(
  pp: Pick<PlacedPart, "rotated" | "rotDeg" | "mirrorX" | "mirrorY">,
  style: "symbols" | "ascii" = "symbols",
): string {
  const deg = effectiveRotDeg(pp);
  const bits: string[] = [];
  if (deg > 0) bits.push(`↻${deg}°`);
  if (pp.mirrorX) bits.push(style === "symbols" ? "↔X" : "MX");
  if (pp.mirrorY) bits.push(style === "symbols" ? "↕Y" : "MY");
  return bits.join(" ");
}

export interface GroupTransformResult {
  patch: ManualSheetPlacementMap;
  count: number;
  skippedLockedCount: number;
  skippedGrainCount: number;
}

function getEligibleGroupParts(
  sheet: Sheet,
  instanceKeys: ReadonlySet<string>,
  lockedInstanceKeys?: ReadonlySet<string>,
): { parts: PlacedPart[]; skippedLockedCount: number } {
  const parts: PlacedPart[] = [];
  let skippedLockedCount = 0;
  for (const p of sheet.placed) {
    if (!p.instanceKey || !instanceKeys.has(p.instanceKey)) continue;
    if (lockedInstanceKeys?.has(p.instanceKey)) {
      skippedLockedCount += 1;
      continue;
    }
    parts.push(p);
  }
  return { parts, skippedLockedCount };
}

function getGroupBounds(parts: PlacedPart[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of parts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x + p.w > maxX) maxX = p.x + p.w;
    if (p.y + p.h > maxY) maxY = p.y + p.h;
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}

/**
 * Move a group of selected parts together by (dx, dy) in canonical sheet coordinates.
 * Never clamps — supports staging parts freely outside the sheet boundary.
 */
export function buildGroupMovePatch(
  sheet: Sheet,
  instanceKeys: ReadonlySet<string>,
  dx: number,
  dy: number,
  options: Pick<SheetMirrorOptions, "lockedInstanceKeys"> = {},
): GroupTransformResult {
  const { parts, skippedLockedCount } = getEligibleGroupParts(
    sheet,
    instanceKeys,
    options.lockedInstanceKeys,
  );
  const patch: ManualSheetPlacementMap = {};
  for (const p of parts) {
    const key = p.instanceKey!;
    const deg = effectiveRotDeg(p);
    patch[key] = {
      sheetIndex: sheet.index,
      x: round1(p.x + dx),
      y: round1(p.y + dy),
      rotated: deg === 90 || deg === 270,
      rotDeg: deg,
      mirrorX: Boolean(p.mirrorX),
      mirrorY: Boolean(p.mirrorY),
    };
  }
  return { patch, count: parts.length, skippedLockedCount, skippedGrainCount: 0 };
}

/**
 * Mirror a group of selected parts across the group's own bounding-box centerline.
 * When flipPartFlags is true, also flips each part's mirrorX/mirrorY geometry flag.
 * When flipPartFlags is false, rearranges positions in place without mirroring part geometry.
 */
export function buildGroupMirrorPatch(
  sheet: Sheet,
  instanceKeys: ReadonlySet<string>,
  axis: "x" | "y",
  options: SheetMirrorOptions = {},
): GroupTransformResult {
  const { parts, skippedLockedCount } = getEligibleGroupParts(
    sheet,
    instanceKeys,
    options.lockedInstanceKeys,
  );
  const patch: ManualSheetPlacementMap = {};
  if (parts.length === 0) {
    return { patch, count: 0, skippedLockedCount, skippedGrainCount: 0 };
  }
  const flipFlags = options.flipPartFlags !== false;
  const { minX, maxX, minY, maxY } = getGroupBounds(parts);
  for (const p of parts) {
    const key = p.instanceKey!;
    const deg = effectiveRotDeg(p);
    const nextX = axis === "x" ? minX + maxX - p.x - p.w : p.x;
    const nextY = axis === "y" ? minY + maxY - p.y - p.h : p.y;
    const nextMX = flipFlags && axis === "x" ? !p.mirrorX : Boolean(p.mirrorX);
    const nextMY = flipFlags && axis === "y" ? !p.mirrorY : Boolean(p.mirrorY);
    patch[key] = {
      sheetIndex: sheet.index,
      x: round1(nextX),
      y: round1(nextY),
      rotated: deg === 90 || deg === 270,
      rotDeg: deg,
      mirrorX: nextMX,
      mirrorY: nextMY,
    };
  }
  return { patch, count: parts.length, skippedLockedCount, skippedGrainCount: 0 };
}

/**
 * Rotate a group of selected parts 90° clockwise around the group's bounding-box center
 * in canonical coordinates (+X right, +Y up). Skips orientation change for grain-locked parts.
 */
export function buildGroupRotatePatch(
  sheet: Sheet,
  instanceKeys: ReadonlySet<string>,
  options: Pick<SheetMirrorOptions, "lockedInstanceKeys"> = {},
): GroupTransformResult {
  const { parts, skippedLockedCount } = getEligibleGroupParts(
    sheet,
    instanceKeys,
    options.lockedInstanceKeys,
  );
  const patch: ManualSheetPlacementMap = {};
  if (parts.length === 0) {
    return { patch, count: 0, skippedLockedCount, skippedGrainCount: 0 };
  }
  const { cx, cy } = getGroupBounds(parts);
  let skippedGrainCount = 0;
  for (const p of parts) {
    const key = p.instanceKey!;
    const curDeg = effectiveRotDeg(p);
    const grainLocked = Boolean(p.part.grain);
    if (grainLocked) skippedGrainCount += 1;
    const nextDeg = (grainLocked ? curDeg : (curDeg + 90) % 360) as RotDeg;
    const nextDims = rotatedDims(p.part.w, p.part.h, nextDeg);
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    const rx = pcx - cx;
    const ry = pcy - cy;
    // CW 90° in canonical (+X right, +Y up): (rx, ry) -> (ry, -rx)
    const ncx = cx + ry;
    const ncy = cy - rx;
    patch[key] = {
      sheetIndex: sheet.index,
      x: round1(ncx - nextDims.w / 2),
      y: round1(ncy - nextDims.h / 2),
      rotated: nextDeg === 90 || nextDeg === 270,
      rotDeg: nextDeg,
      mirrorX: Boolean(p.mirrorX),
      mirrorY: Boolean(p.mirrorY),
    };
  }
  return { patch, count: parts.length, skippedLockedCount, skippedGrainCount };
}

/**
 * Align all selected parts to the group's left, right, top, or bottom bounding edge.
 */
export function buildGroupAlignPatch(
  sheet: Sheet,
  instanceKeys: ReadonlySet<string>,
  edge: "left" | "right" | "top" | "bottom",
  options: Pick<SheetMirrorOptions, "lockedInstanceKeys"> = {},
): GroupTransformResult {
  const { parts, skippedLockedCount } = getEligibleGroupParts(
    sheet,
    instanceKeys,
    options.lockedInstanceKeys,
  );
  const patch: ManualSheetPlacementMap = {};
  if (parts.length < 2) {
    return { patch, count: 0, skippedLockedCount, skippedGrainCount: 0 };
  }
  const { minX, maxX, minY, maxY } = getGroupBounds(parts);
  for (const p of parts) {
    const key = p.instanceKey!;
    const deg = effectiveRotDeg(p);
    let nextX = p.x;
    let nextY = p.y;
    if (edge === "left") nextX = minX;
    else if (edge === "right") nextX = maxX - p.w;
    else if (edge === "bottom") nextY = minY;
    else if (edge === "top") nextY = maxY - p.h;
    patch[key] = {
      sheetIndex: sheet.index,
      x: round1(nextX),
      y: round1(nextY),
      rotated: deg === 90 || deg === 270,
      rotDeg: deg,
      mirrorX: Boolean(p.mirrorX),
      mirrorY: Boolean(p.mirrorY),
    };
  }
  return { patch, count: parts.length, skippedLockedCount, skippedGrainCount: 0 };
}

export interface LargestBottomLeftPatchResult {
  patch: ManualSheetPlacementMap;
  flipped: boolean;
  flipX: boolean;
  flipY: boolean;
  mirroredCount: number;
  blockedByLockedCount: number;
  targetName: string | null;
  beforeCornerDistMm: number;
  afterCornerDistMm: number;
}

/**
 * Builds a position-only ManualSheetPlacementMap patch that mirrors a sheet along X and/or Y
 * so its largest real part lands closest to visual bottom-left, while keeping every part's
 * own geometry flags (mirrorX / mirrorY / rotDeg) untouched.
 * Blocks full-sheet flips if any part on the sheet is CNC-locked so parts never collide.
 */
export function buildLargestBottomLeftPatch(
  sheet: Sheet,
  marginMm: number,
  nestFrom: Settings["nestFrom"] = "bottom left",
  options: { lockedInstanceKeys?: ReadonlySet<string> } = {},
): LargestBottomLeftPatchResult {
  const locked = options.lockedInstanceKeys;
  const plan = planLargestPartBottomLeft(sheet, marginMm, nestFrom);
  if (!plan.improved || !plan.targetPart) {
    return {
      patch: {},
      flipped: false,
      flipX: false,
      flipY: false,
      mirroredCount: 0,
      blockedByLockedCount: 0,
      targetName: plan.targetPart?.part.name ?? null,
      beforeCornerDistMm: plan.beforeCornerDistMm,
      afterCornerDistMm: plan.afterCornerDistMm,
    };
  }
  let blockedByLockedCount = 0;
  if (locked && locked.size > 0) {
    for (const p of sheet.placed) {
      if (p.instanceKey && locked.has(p.instanceKey)) blockedByLockedCount += 1;
    }
    if (blockedByLockedCount > 0) {
      return {
        patch: {},
        flipped: false,
        flipX: plan.flipX,
        flipY: plan.flipY,
        mirroredCount: 0,
        blockedByLockedCount,
        targetName: plan.targetPart.part.name,
        beforeCornerDistMm: plan.beforeCornerDistMm,
        afterCornerDistMm: plan.afterCornerDistMm,
      };
    }
  }
  const { flipX, flipY, rotate180, useW, useH } = plan;
  const patch: ManualSheetPlacementMap = {};
  let mirroredCount = 0;
  for (const p of sheet.placed) {
    if (!p.instanceKey) continue;
    const baseDeg = effectiveRotDeg(p);
    const deg = (rotate180 ? (baseDeg + 180) % 360 : baseDeg) as RotDeg;
    patch[p.instanceKey] = {
      sheetIndex: sheet.index,
      x: flipX ? roundMm2(useW - p.x - p.w) : roundMm2(p.x),
      y: flipY ? roundMm2(useH - p.y - p.h) : roundMm2(p.y),
      rotated: deg === 90 || deg === 270,
      rotDeg: deg,
      mirrorX: Boolean(p.mirrorX),
      mirrorY: Boolean(p.mirrorY),
    };
    mirroredCount += 1;
  }
  return {
    patch,
    flipped: mirroredCount > 0,
    flipX,
    flipY,
    mirroredCount,
    blockedByLockedCount: 0,
    targetName: plan.targetPart.part.name,
    beforeCornerDistMm: plan.beforeCornerDistMm,
    afterCornerDistMm: plan.afterCornerDistMm,
  };
}


