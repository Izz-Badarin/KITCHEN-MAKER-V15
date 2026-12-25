import type { ManualSheetPlacement, ManualSheetPlacementMap } from "../types";
import { effectiveRotDeg, rotatedDims, type PlacedPart, type RotDeg, type Sheet } from "./nesting";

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
