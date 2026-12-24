import type {
  FrozenCutSheet,
  ManualSheetPlacementMap,
  Part,
  Settings,
} from "../types";
import { effectiveRotDeg, transformLocalPoint, type RotDeg } from "./polygonNest";
import type { PlacedPart, Sheet } from "./nesting";

export type GrooveVisualEdge = "top" | "right" | "bottom" | "left";

export interface DrawerGrooveOrientationCheck {
  isDrawerSide: boolean;
  grooveEdge: GrooveVisualEdge | null;
  needsFlip: boolean;
}

export interface MisorientedDrawerGrooveItem {
  index: number;
  partName: string;
  cabName: string;
  instanceKey?: string;
  grooveEdge: "bottom" | "left";
}

const CENTER_TOLERANCE_MM = 0.5;
const DRAWER_SIDE_NAME_RE = /(drawer\s*.*side|side\s*.*drawer|درج.*جنب|جنب.*درج)/i;

/** True when a part is a drawer side carrying at least one non-slot bottom/slide groove. */
export function isGroovedDrawerSidePart(
  part: Pick<Part, "name" | "grooves" | "drawerSlideLengthMm">,
): boolean {
  if (!part.grooves?.length) return false;
  const hasNonSlotGroove = part.grooves.some((g) => g.kind !== "slot");
  if (!hasNonSlotGroove) return false;
  if (typeof part.drawerSlideLengthMm === "number" && Number.isFinite(part.drawerSlideLengthMm) && part.drawerSlideLengthMm > 0) {
    return true;
  }
  return DRAWER_SIDE_NAME_RE.test(part.name || "");
}

/**
 * Determine which visual edge of a placed part (`top`, `right`, `bottom`, `left`)
 * is closest to its drawer slide groove after rotation, per-part mirroring, and
 * active `nestFrom` sheet-origin flipping.
 *
 * Matches `placedFeaturePoint` / `mirrorForDisplay` coordinate conventions:
 * - visual `x` grows RIGHT (`0` = left, `pp.w` = right)
 * - visual `y` grows DOWN (`0` = top, `pp.h` = bottom)
 */
export function inspectPlacedDrawerGroove(
  pp: Pick<PlacedPart, "part" | "w" | "h" | "rotated" | "rotDeg" | "mirrorX" | "mirrorY">,
  nestFrom: Settings["nestFrom"] = "bottom left",
): DrawerGrooveOrientationCheck {
  if (!isGroovedDrawerSidePart(pp.part)) {
    return { isDrawerSide: false, grooveEdge: null, needsFlip: false };
  }
  const groove = pp.part.grooves.find((g) => g.kind !== "slot");
  if (!groove) {
    return { isDrawerSide: false, grooveEdge: null, needsFlip: false };
  }

  const deg = effectiveRotDeg(pp);
  const mx = Boolean(pp.mirrorX);
  const my = Boolean(pp.mirrorY);
  const [tx1, ty1] = transformLocalPoint(groove.x1, groove.y1, pp.part.w, pp.part.h, deg, mx, my);
  const [tx2, ty2] = transformLocalPoint(groove.x2, groove.y2, pp.part.w, pp.part.h, deg, mx, my);

  const flipX = Boolean(nestFrom?.includes("right"));
  const flipY = nestFrom === undefined || nestFrom.includes("bottom");
  const vx1 = flipX ? pp.w - tx1 : tx1;
  const vy1 = flipY ? pp.h - ty1 : ty1;
  const vx2 = flipX ? pp.w - tx2 : tx2;
  const vy2 = flipY ? pp.h - ty2 : ty2;

  const isVisualHoriz = Math.abs(vx2 - vx1) >= Math.abs(vy2 - vy1);
  if (isVisualHoriz) {
    const gMidY = (vy1 + vy2) / 2;
    const centerY = pp.h / 2;
    if (gMidY > centerY + CENTER_TOLERANCE_MM) {
      return { isDrawerSide: true, grooveEdge: "bottom", needsFlip: true };
    }
    if (gMidY < centerY - CENTER_TOLERANCE_MM) {
      return { isDrawerSide: true, grooveEdge: "top", needsFlip: false };
    }
    return { isDrawerSide: true, grooveEdge: null, needsFlip: false };
  }

  const gMidX = (vx1 + vx2) / 2;
  const centerX = pp.w / 2;
  if (gMidX < centerX - CENTER_TOLERANCE_MM) {
    return { isDrawerSide: true, grooveEdge: "left", needsFlip: true };
  }
  if (gMidX > centerX + CENTER_TOLERANCE_MM) {
    return { isDrawerSide: true, grooveEdge: "right", needsFlip: false };
  }
  return { isDrawerSide: true, grooveEdge: null, needsFlip: false };
}

/**
 * Pure 180° in-place rotation. Preserves `(x, y, w, h)`, `rotated` flag,
 * grain axis, mirroring flags, and clearances with neighboring parts.
 */
export function flipPlacedPart180<T extends PlacedPart>(pp: T): T {
  const nextDeg = (((effectiveRotDeg(pp) + 180) % 360) as RotDeg);
  return {
    ...pp,
    rotDeg: nextDeg,
    rotated: nextDeg === 90 || nextDeg === 270,
  };
}

/** Mutates a sheet's placed drawer sides in place (pure 180° flips only) so grooves face visual top or right. */
export function normalizeSheetDrawerGrooves(
  sheet: Sheet,
  nestFrom: Settings["nestFrom"] = "bottom left",
): number {
  let flipped = 0;
  for (let i = 0; i < sheet.placed.length; i++) {
    const pp = sheet.placed[i];
    if (inspectPlacedDrawerGroove(pp, nestFrom).needsFlip) {
      sheet.placed[i] = flipPlacedPart180(pp);
      flipped++;
    }
  }
  return flipped;
}

/** Find all grooved drawer sides on a sheet whose groove-nearest edge faces visual bottom or left. */
export function findMisorientedDrawerGroovesOnSheet(
  sheet: Sheet,
  nestFrom: Settings["nestFrom"] = "bottom left",
): MisorientedDrawerGrooveItem[] {
  const out: MisorientedDrawerGrooveItem[] = [];
  for (let i = 0; i < sheet.placed.length; i++) {
    const pp = sheet.placed[i];
    const check = inspectPlacedDrawerGroove(pp, nestFrom);
    if (check.needsFlip && (check.grooveEdge === "bottom" || check.grooveEdge === "left")) {
      out.push({
        index: i,
        partName: pp.part.name,
        cabName: pp.part.cabName,
        instanceKey: pp.instanceKey,
        grooveEdge: check.grooveEdge,
      });
    }
  }
  return out;
}

/**
 * Build a ManualSheetPlacementMap patch that applies strictly 180° in-place flips
 * to misoriented grooved drawer sides on a sheet (or one specific instanceKey).
 */
export function buildDrawerGrooveFixPatch(
  sheet: Sheet,
  nestFrom: Settings["nestFrom"] = "bottom left",
  targetInstanceKey?: string,
): { patch: ManualSheetPlacementMap; fixedCount: number } {
  const patch: ManualSheetPlacementMap = {};
  let fixedCount = 0;
  for (const pp of sheet.placed) {
    if (!pp.instanceKey) continue;
    if (targetInstanceKey && pp.instanceKey !== targetInstanceKey) continue;
    if (!inspectPlacedDrawerGroove(pp, nestFrom).needsFlip) continue;
    const nextDeg = (((effectiveRotDeg(pp) + 180) % 360) as RotDeg);
    patch[pp.instanceKey] = {
      sheetIndex: sheet.index,
      x: Math.round(pp.x * 10) / 10,
      y: Math.round(pp.y * 10) / 10,
      rotated: nextDeg === 90 || nextDeg === 270,
      rotDeg: nextDeg,
      mirrorX: Boolean(pp.mirrorX),
      mirrorY: Boolean(pp.mirrorY),
    };
    fixedCount++;
  }
  return { patch, fixedCount };
}

/** Count misoriented grooved drawer sides inside a frozen cut sheet snapshot. */
export function countMisorientedFrozenDrawerGrooves(
  rec: FrozenCutSheet,
  nestFrom: Settings["nestFrom"] = "bottom left",
): number {
  let count = 0;
  for (const entry of rec.parts) {
    const check = inspectPlacedDrawerGroove(
      {
        part: entry.partSnapshot,
        w: entry.placedW,
        h: entry.placedH,
        rotated: entry.rotated,
        rotDeg: entry.rotDeg,
        mirrorX: entry.mirrorX,
        mirrorY: entry.mirrorY,
      },
      nestFrom,
    );
    if (check.needsFlip) count++;
  }
  return count;
}

/** Apply strictly 180° in-place flips to misoriented grooved drawer sides inside a FrozenCutSheet. */
export function fixFrozenSheetDrawerGrooves(
  rec: FrozenCutSheet,
  nestFrom: Settings["nestFrom"] = "bottom left",
): { record: FrozenCutSheet; fixedCount: number } {
  let fixedCount = 0;
  const nextParts = rec.parts.map((entry) => {
    const check = inspectPlacedDrawerGroove(
      {
        part: entry.partSnapshot,
        w: entry.placedW,
        h: entry.placedH,
        rotated: entry.rotated,
        rotDeg: entry.rotDeg,
        mirrorX: entry.mirrorX,
        mirrorY: entry.mirrorY,
      },
      nestFrom,
    );
    if (!check.needsFlip) return entry;
    fixedCount++;
    const curDeg = effectiveRotDeg({ rotated: entry.rotated, rotDeg: entry.rotDeg });
    const nextDeg = (((curDeg + 180) % 360) as RotDeg);
    return {
      ...entry,
      rotated: nextDeg === 90 || nextDeg === 270,
      rotDeg: nextDeg,
    };
  });
  if (fixedCount === 0) return { record: rec, fixedCount: 0 };
  return { record: { ...rec, parts: nextParts }, fixedCount };
}
