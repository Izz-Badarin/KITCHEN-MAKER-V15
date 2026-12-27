import { isCuttablePart } from "../types";
import type { Banding, Cabinet, CabinetGroup, CabinetType, ColumnSpec, CoverPanel, CutoutGeometry, DrawerLengthParameters, DrawerSlideProfile, DrawerSpec, DoorSpec, MdfFinish, PanelItem, Part, ProjectInfo, RowSpec, Settings } from "../types";
import { stampPartGroups } from "./cabinetGroups";
import { buildMiterPartsForProject } from "./miterDesigner";
import {
  DOOR_GAP_BETWEEN_DOUBLE,
  DRAWER_HEIGHT_INCREMENT,
  FIRST_DRAWER_HOLE_HEIGHT,

  KITCHEN_FIRST_HOLE_Y,
  KITCHEN_LAST_DRAWER_OFFSET,
  KITCHEN_SLIDE_CM,
  KITCHEN_SLIDE_PATTERN,
  TYPE_META,
  UNIVERSAL_PROFILE_ID,
  defaultPlyId,
  doorHingeCount,
  findNearestDrawerDepth,
  getDrawerHolePattern,
  normalizeSlidePatterns,
  plyMaterialById,
  plyMaterialOf,
  profileSignature,
  resolveDrawerProfile,
  validateDrawerProfile,
  shelfGap,
} from "./defaults";
import {
  IZZAT_KITCHEN_SLIDE_PATTERN,
  IZZAT_METHOD_ID,
  QARNAWI_METHOD_ID,
  applyJointFittings,
  applyPanelOverrideToPart,
  methodDefaultBand,
  methodUsesCustomGeometry,
  resolveCabinetMethod,
  resolveCabinetShelfSettings,
  sameSlidePattern,
  solveCarcassJoints,
} from "./polyboard";
import {
  buildCornerCoverOutline,
  buildLazySusanTrayPath,
  normalizeOutline,
  offsetPolygonEdgesInward,
  polygonBounds,
  resolveCornerGeometry,
} from "./cornerGeometry";
export { doorHingeCount } from "./defaults";

/** per-part override map: canonicalPartId -> true means "exclude from nesting + DXF" (persisted per user) */
export type SkipNestOverrides = Record<string, boolean>;

/** nest-only size overrides from the cut list: canonicalPartId -> sheet Length/Width (persisted per user) */
export type SizeOverrides = Record<string, { w: number; h: number }>;
/** cut-list line number and quantity overrides keyed by canonical part id */
export type CutListOverrides = Record<string, { number?: number | null; qty?: number }>;

export const hasKick = (c: Cabinet | CabinetType, S?: Settings): boolean => {
  if (typeof c === "string") return TYPE_META[c].kick;
  if (c.hasToeKick !== true || !TYPE_META[c.type].kick) return false;
  if (typeof c.kickHeight === "number" && Number.isFinite(c.kickHeight)) return c.kickHeight > 0;
  return S ? S.kickHeight > 0 : true;
};
export const kickH = (c: Cabinet, S: Settings): number => {
  if (!hasKick(c, S)) return 0;
  if (typeof c.kickHeight === "number" && Number.isFinite(c.kickHeight)) {
    return Math.max(0, Math.round(c.kickHeight * 10) / 10);
  }
  return Math.max(0, S.kickHeight);
};
export const boxHeight = (c: Cabinet, S: Settings) => c.height - kickH(c, S);

/**
 * Carcass (interior) depth. The overall cabinet depth includes the front
 * (MDF door / drawer front) and the back panel, so both are deducted.
 */
/** Cabinets narrower or shallower than this dimension are automatically empty and backless. */
export const NARROW_EMPTY_CABINET_WIDTH_MM = 200;
export const DEFAULT_STRETCHER_RAIL_DEPTH_MM = 100;
export const DEFAULT_SINK_RAIL_DEPTH_MM = 80;

/** True when a cabinet width OR depth is below 200mm (no shelves, rails, drawers, or back panel). */
export const isNarrowEmptyCabinet = (c: Pick<Cabinet, "width" | "depth">): boolean =>
  (Number.isFinite(c.width) && c.width < NARROW_EMPTY_CABINET_WIDTH_MM) ||
  (Number.isFinite(c.depth) && c.depth < NARROW_EMPTY_CABINET_WIDTH_MM);

/** Effective back-panel flag honoring the < 200mm width OR depth backless rule. */
export const effectiveHasBack = (c: Pick<Cabinet, "width" | "depth" | "hasBack">): boolean =>
  c.hasBack !== false && !isNarrowEmptyCabinet(c);

export interface DivisionBackPanel {
  id: string;
  label: string;
  boxIndex: number;
  /** Inner opening coords in box space (x: 0..insideW, y: 0..innerH) */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Exact cut dimensions honoring back mounting mode */
  w: number;
  h: number;
  atOuterLeft: boolean;
  atOuterRight: boolean;
  atOuterBottom: boolean;
  atOuterTop: boolean;
  /** Outer-box display coords (x: 0..W, y: 0..BH from box bottom) for 2D/3D previews */
  dispX: number;
  dispY: number;
  dispW: number;
  dispH: number;
}

export interface CabinetBackPlan {
  mode: "none" | "full" | "partial";
  totalDivisions: number;
  enabledDivisions: number;
  panels: DivisionBackPanel[];
  /** Divisions explicitly turned OFF (used for open-back indicators in 2D/schematic) */
  disabledBounds: { id: string; label: string; x0: number; x1: number; y0: number; y1: number; dispX: number; dispY: number; dispW: number; dispH: number }[];
  isFullBack: boolean;
}

/**
 * Resolve structural back panels for a cabinet (or one stacked box).
 * Rule:
 * - When cabinet `hasBack` is OFF (or narrow < 200mm) → `mode: "none"`.
 * - When every leaf division has back ON (`hasBack !== false`) → `mode: "full"` (keeps single full sheet).
 * - When some leaf divisions have `hasBack === false` → `mode: "partial"`, emitting sized backs
 *   only for the remaining ON divisions using the cabinet's back material & mounting mode.
 * - When all leaf divisions are OFF → `mode: "none"` (0 panels, 0 grooves).
 */
export function resolveCabinetBackPlan(
  cab: Cabinet,
  S: Settings,
  opts?: { boxIndex?: number; boxRows?: RowSpec[]; boxH?: number },
): CabinetBackPlan {
  if (!effectiveHasBack(cab)) {
    return { mode: "none", totalDivisions: 0, enabledDivisions: 0, panels: [], disabledBounds: [], isFullBack: false };
  }
  const T = S.bodyThk;
  const method = resolveCabinetMethod(cab, S);
  const boxIndex = opts?.boxIndex ?? 0;
  const BH = opts?.boxH ?? boxHeight(cab, S);
  const joint = solveCarcassJoints(cab, S, method, BH, frontThk(cab, S), backThkOf(cab, S));
  const insideW = Math.max(0, joint.insideW);
  const innerH = Math.max(0, BH - 2 * T);
  const rows = opts?.boxRows ?? cab.rows;

  type RawBay = {
    id: string;
    label: string;
    x0: number;
    x1: number;
    y0: number;
    y1: number;
    enabled: boolean;
  };
  const leaves: RawBay[] = [];

  const walkCols = (
    cols: ColumnSpec[],
    areaX: number,
    areaW: number,
    areaY: number,
    areaH: number,
    prefix: string,
    parentEnabled: boolean,
  ) => {
    const lays = columnLayoutIn(areaW, cols, S);
    lays.forEach((lay, ci) => {
      const col = lay.col;
      const enabled = parentEnabled && col.hasBack !== false;
      const label = lays.length > 1 ? `${prefix}C${ci + 1}` : prefix;
      const bx0 = areaX + lay.x;
      const bx1 = bx0 + lay.w;
      const nestedRows = col.rows ?? [];
      if (nestedRows.length > 0) {
        const total = nestedRows.reduce((sum, rr) => sum + rr.h, 0) || 1;
        let sy = areaY;
        nestedRows.forEach((sub, si) => {
          const subH = (sub.h / total) * areaH;
          walkCols(sub.columns, bx0, lay.w, sy, subH, `${label}.${si + 1}`, enabled);
          sy += subH;
        });
        return;
      }
      leaves.push({
        id: col.id,
        label,
        x0: bx0,
        x1: bx1,
        y0: areaY,
        y1: areaY + areaH,
        enabled,
      });
    });
  };

  let curY = 0;
  const rowsSum = rows.reduce((sum, rr) => sum + rr.h, 0);
  rows.forEach((row, ri) => {
    const rh = rowsSum > 0 && innerH > 0 ? (row.h / rowsSum) * innerH : row.h;
    walkCols(row.columns, 0, insideW, curY, rh, `R${ri + 1}`, true);
    curY += rh;
  });

  const totalDivisions = leaves.length;
  const enabledLeaves = leaves.filter((b) => b.enabled);
  const disabledLeaves = leaves.filter((b) => !b.enabled);

  if (totalDivisions === 0 || enabledLeaves.length === totalDivisions) {
    return {
      mode: "full",
      totalDivisions,
      enabledDivisions: enabledLeaves.length,
      panels: [],
      disabledBounds: [],
      isFullBack: true,
    };
  }
  if (enabledLeaves.length === 0) {
    return {
      mode: "none",
      totalDivisions,
      enabledDivisions: 0,
      panels: [],
      disabledBounds: disabledLeaves.map((b) => ({
        id: b.id,
        label: b.label,
        x0: b.x0,
        x1: b.x1,
        y0: b.y0,
        y1: b.y1,
        dispX: T + b.x0,
        dispY: T + b.y0,
        dispW: Math.max(10, b.x1 - b.x0),
        dispH: Math.max(10, b.y1 - b.y0),
      })),
      isFullBack: false,
    };
  }

  const eps = 0.75;
  const panels: DivisionBackPanel[] = enabledLeaves.map((b) => {
    const atOuterLeft = b.x0 <= eps;
    const atOuterRight = b.x1 >= insideW - eps;
    const atOuterBottom = b.y0 <= eps;
    const atOuterTop = b.y1 >= innerH - eps;

    let extL = 0;
    let extR = 0;
    let extB = 0;
    let extT = 0;
    if (joint.backMode === "applied") {
      extL = atOuterLeft ? Math.max(0, T - 1) : T / 2;
      extR = atOuterRight ? Math.max(0, T - 1) : T / 2;
      extB = atOuterBottom ? Math.max(0, T - 1) : T / 2;
      extT = atOuterTop ? Math.max(0, T - 1) : T / 2;
    } else if (joint.backMode === "grooved" || joint.backMode === "rabbeted") {
      const gExt = Math.max(0, joint.grooveDepthMm - 0.5);
      extL = atOuterLeft ? gExt : T / 2;
      extR = atOuterRight ? gExt : T / 2;
      extB = atOuterBottom ? gExt : T / 2;
      extT = atOuterTop ? gExt : T / 2;
    } else {
      // inset: clean inside bay clearance
      extL = -0.5;
      extR = -0.5;
      extB = -0.5;
      extT = -0.5;
    }

    const dispX = T + b.x0 - extL;
    const dispY = T + b.y0 - extB;
    const w = Math.max(20, Math.round((b.x1 - b.x0 + extL + extR) * 10) / 10);
    const h = Math.max(20, Math.round((b.y1 - b.y0 + extB + extT) * 10) / 10);

    return {
      id: b.id,
      label: b.label,
      boxIndex,
      x0: b.x0,
      x1: b.x1,
      y0: b.y0,
      y1: b.y1,
      w,
      h,
      atOuterLeft,
      atOuterRight,
      atOuterBottom,
      atOuterTop,
      dispX,
      dispY,
      dispW: w,
      dispH: h,
    };
  });

  return {
    mode: "partial",
    totalDivisions,
    enabledDivisions: enabledLeaves.length,
    panels,
    disabledBounds: disabledLeaves.map((b) => ({
      id: b.id,
      label: b.label,
      x0: b.x0,
      x1: b.x1,
      y0: b.y0,
      y1: b.y1,
      dispX: T + b.x0,
      dispY: T + b.y0,
      dispW: Math.max(10, b.x1 - b.x0),
      dispH: Math.max(10, b.y1 - b.y0),
    })),
    isFullBack: false,
  };
}

/** Resolved top rail depth (mm): 80mm default for Kitchen Sink, 100mm default for 2-rail stretchers. */
export const resolvedTopRailDepth = (c: Pick<Cabinet, "boxType" | "topRailDepth">): number =>
  typeof c.topRailDepth === "number" && Number.isFinite(c.topRailDepth) && c.topRailDepth > 0
    ? c.topRailDepth
    : c.boxType === "sink"
      ? DEFAULT_SINK_RAIL_DEPTH_MM
      : DEFAULT_STRETCHER_RAIL_DEPTH_MM;

/** Resolved bottom rail depth (mm): 100mm default for 2-rail stretchers. */
export const resolvedBottomRailDepth = (c: Pick<Cabinet, "bottomRailDepth">): number =>
  typeof c.bottomRailDepth === "number" && Number.isFinite(c.bottomRailDepth) && c.bottomRailDepth > 0
    ? c.bottomRailDepth
    : DEFAULT_STRETCHER_RAIL_DEPTH_MM;

/** Kitchen hidden drawer width deduction: 0 (normal), 25 (HALF HIDDEN), or full (50mm default). */
export function kitchenHiddenDeductMm(
  dr: Pick<DrawerSpec, "hidden" | "hiddenDeductMode">,
  drawerSettings: { kitchenDrawerHiddenExtra?: number },
): number {
  if (!dr.hidden) return 0;
  return dr.hiddenDeductMode === "half"
    ? 25
    : (drawerSettings.kitchenDrawerHiddenExtra ?? 50);
}

/** thickness of the BACK panel for this cabinet — the thin veneer back sheet
 *  (Settings.backThk) by default, or the full carcass plywood thickness
 *  (Settings.bodyThk) when the user switches THIS cabinet's back to plywood. */
export const backThkOf = (c: Cabinet, S: Settings): number =>
  effectiveHasBack(c) && c.backMaterial === "plywood" ? S.bodyThk : S.backThk;

/**
 * Thickness added behind the carcass by an external (applied) back panel.
 * Returns 0 when the back is disabled or mounted inside the carcass (grooved / rabbeted / inset).
 */
export function appliedBackThickness(c: Cabinet, S: Settings): number {
  if (!effectiveHasBack(c)) return 0;
  return resolveCabinetMethod(c, S).structure.backMode === "applied" ? backThkOf(c, S) : 0;
}

/**
 * Carcass side/top/bottom depth (ALL users).
 * The user's entered `c.depth` (e.g. 575 mm) is ALWAYS the carcass depth —
 * neither front doors nor applied back veneer are subtracted from it.
 */
export const carcassDepth = (c: Cabinet, _S?: Settings) => Math.max(40, c.depth);

/** Effective carcass side/top/bottom depth (ALL users): always the entered carcass depth. */
export function effectiveCarcassDepth(c: Cabinet, _S?: Settings): number {
  return Math.max(40, c.depth);
}

/** Per-end overhang past the cut panel edge for linear side slots (mm). */
export const LINEAR_SLOT_OVERHANG_MM = 3;

const resolvePositiveSetting = (v: number | undefined, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? v : fallback;
const resolveNonNegSetting = (v: number | undefined, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback;

/**
 * Exterior thickness added in front of the carcass by visible doors or MDF drawer fronts.
 * Returns 0 when `hasFronts === false`, when no overlay front exists, or when fronts are inset.
 */
export function appliedFrontThickness(c: Cabinet, S: Settings): number {
  if (c.hasFronts === false) return 0;
  if (c.fullDoor && c.fullDoor !== "off") {
    return (c.fullDoor as string).startsWith("glass") ? S.glassThk : S.mdfThk;
  }
  let maxThk = 0;
  for (const r of c.rows) {
    for (const col of r.columns) {
      if (col.door && col.door.style !== "inset") {
        const d = col.door;
        const thk = d.material === "glass" ? S.glassThk : d.material === "mdf" ? d.mdfThk || S.mdfThk : S.bodyThk;
        if (thk > maxThk) maxThk = thk;
      }
      if (col.drawers.some((dr) => dr.frontMdf && !dr.hidden)) {
        if (S.mdfThk > maxThk) maxThk = S.mdfThk;
      }
    }
  }
  return maxThk;
}

/**
 * Total exterior cabinet depth (ALL users).
 * Carcass `c.depth` is pure carcass depth. Any enabled applied back panel AND any
 * visible overlay door/MDF drawer front are ADDED to the total exterior depth.
 * Example: 580 carcass + 5 back + 19 MDF door = 604 mm total depth.
 */
export function totalCabinetDepth(c: Cabinet, S: Settings): number {
  return Math.max(40, c.depth) + appliedBackThickness(c, S) + appliedFrontThickness(c, S);
}

/** thickness of the front material actually used on this cabinet (glass / aluminum
 *  front = Settings.glassThk, default 19mm) */
export function frontThk(c: Cabinet, S: Settings): number {
  for (const r of c.rows) for (const col of r.columns) if (col.door) {
    const d = col.door;
    if (d.material === "glass") return S.glassThk;
    return d.material === "mdf" ? d.mdfThk || S.mdfThk : S.bodyThk;
  }
  return S.mdfThk;
}
export const isCorner = (t: CabinetType) => t === "cornerBase" || t === "cornerWall";
export const isNotched = (t: CabinetType) => t === "L" || t === "C";

/* ---- stacked boxes (separate boxes bolted on top of each other) ---- */
/** true when the cabinet is built as 2+ separate stacked boxes */
export const stackOn = (c: Cabinet): boolean =>
  Array.isArray(c.stack) && c.stack.length >= 2 && c.stack.every((h) => h > 0);
/** box heights, bottom → top (empty when not stacked) */
export const stackedHeights = (c: Cabinet): number[] => (stackOn(c) ? (c.stack as number[]) : []);
/** sum of all box heights (== cabinet height when consistent) */
export const stackTotal = (c: Cabinet): number => stackedHeights(c).reduce((a, h) => a + h, 0);

export const bandStr = (b: Banding) =>
  [b.top && "T", b.bottom && "B", b.left && "L", b.right && "R"].filter(Boolean).join(",") || "—";

/** bend length (mm) — total length of ALL banded edges of a part, i.e. the
 *  edge-banding tape a single piece needs (cut list column "Bend", rule I) */
export const bandLengthMm = (p: Part) =>
  (p.band.top ? p.w : 0) + (p.band.bottom ? p.w : 0) + (p.band.left ? p.h : 0) + (p.band.right ? p.h : 0);

/** stable per-part key used for grain-lock overrides in the cut list */
export function partId(p: Part): string {
  return `${p.cabId}|${p.name}|${Math.round(p.w * 10)}x${Math.round(p.h * 10)}|${p.material}|${p.thickness}|${cutoutSignature(p)}`;
}

/**
 * Rotation-invariant per-part key (length/width sorted, hole/groove counts
 * instead of coordinates): the SAME part keeps the same key whether or not the
 * user manually rotated it 90° in the cut list — so grain-lock and rotation
 * toggles never lose track of their row when the dimensions swap.
 */
export function canonicalPartId(p: Part): string {
  const a = Math.round(Math.min(p.w, p.h) * 10);
  const b = Math.round(Math.max(p.w, p.h) * 10);
  return `${p.cabId}|${p.name}|${a}x${b}|${p.material}|${p.thickness}|h${p.holes.length}g${p.grooves.length}|${cutoutSignature(p)}`;
}

/**
 * Stable per-part toggle id — survives a nest-only size override that changes
 * w/h (canonicalId is captured before the override, so it still matches the
 * keys stored in the rotation / grain / skipNest / sizeOverride maps).
 */
export function partToggleId(p: Part): string {
  return p.canonicalId ?? canonicalPartId(p);
}

/* ================= side panel outline (L / C notches) ================= */

/** Side panel polygon. x = 0 (back) … depth (front), y = 0 (bottom) … BH (top). */
export function sidePanelOutline(cab: Cabinet, BH: number, depth?: number): [number, number][] {
  const D = depth ?? cab.depth;
  if (cab.type === "L") {
    const cw = Math.min(Math.max(0, cab.lCutW), D - 10);
    const ch = Math.min(Math.max(0, cab.lCutH), BH - 10);
    if (cw <= 0 || ch <= 0) return rectOutline(D, BH);
    return [
      [0, 0],
      [D, 0],
      [D, BH - ch],
      [D - cw, BH - ch],
      [D - cw, BH],
      [0, BH],
    ];
  }
  if (cab.type === "C") {
    const cw = Math.min(Math.max(0, cab.cCutW), D - 10);
    const th = Math.min(Math.max(0, cab.cCutTopH), BH - 10);
    const mh = Math.max(0, cab.cCutMidH);
    const m0 = Math.max(0, cab.cCutOffsetFromBottom);
    const m1 = Math.min(m0 + mh, BH - th - 10);
    if (cw <= 0) return rectOutline(D, BH);
    const pts: [number, number][] = [[0, 0], [D, 0]];
    if (mh > 0 && m1 > m0) pts.push([D, m0], [D - cw, m0], [D - cw, m1], [D, m1]);
    if (th > 0) pts.push([D, BH - th], [D - cw, BH - th], [D - cw, BH]);
    else pts.push([D, BH]);
    pts.push([0, BH]);
    return pts;
  }
  return rectOutline(D, BH);
}

export const rectOutline = (w: number, h: number): [number, number][] => [
  [0, 0],
  [w, 0],
  [w, h],
  [0, h],
];

export const pentagonOutline = (w: number, h: number, K: number): [number, number][] => [
  [0, 0],
  [w, 0],
  [w, K],
  [K, h],
  [0, h],
];

/** mirror a polygon horizontally inside its bounding width */
const mirrorOutline = (pts: [number, number][], w: number): [number, number][] =>
  pts.map(([x, y]) => [w - x, y] as [number, number]).reverse();

/* ================= column widths ================= */

export interface ColLayout {
  col: ColumnSpec;
  x: number; // left edge inside carcass interior (0 = inner left face)
  w: number; // clear opening width
  first: boolean;
  last: boolean;
  divider?: Part | null; // vertical divider to the right of this column
}

/** lay columns out inside any clear opening width (used for the cabinet and for nested splits) */
export function columnLayoutIn(innerW: number, cols: ColumnSpec[], S: Settings): ColLayout[] {
  const T = S.bodyThk;
  const n = cols.length;
  if (n === 0) return [];
  const dividers = (n - 1) * T;
  const avail = Math.max(40, innerW - dividers);
  const fixed = cols.reduce((a, c) => a + (c.width > 0 ? c.width : 0), 0);
  const flexCount = cols.filter((c) => c.width <= 0).length;
  const flexW = flexCount > 0 ? Math.max(40, (avail - fixed) / flexCount) : 0;
  let x = 0;
  return cols.map((c, i) => {
    const w = c.width > 0 ? c.width : flexW;
    const item: ColLayout = { col: c, x, w, first: i === 0, last: i === n - 1 };
    x += w + T;
    return item;
  });
}

export function columnLayout(cab: Cabinet, row: RowSpec, S: Settings): ColLayout[] {
  return columnLayoutIn(cab.width - 2 * S.bodyThk, row.columns ?? [], S);
}

/** resolved cover thickness — 0 = auto (plywood → bodyThk · MDF → mdfThk) */
export function coverThk(cv: CoverPanel, S: Settings): number {
  const mat = cv.mat ?? "mdf";
  return Number.isFinite(cv.thk) && cv.thk > 0 ? cv.thk : mat === "mdf" ? S.mdfThk : S.bodyThk;
}

/** legacy covers may omit w/h — sensible defaults (L/R: depth×height, T/B: width×depth) */
const coverW0 = (cab: Cabinet, cv: CoverPanel): number =>
  Number.isFinite(cv.w) && cv.w > 0 ? cv.w : cv.side === "T" || cv.side === "B" ? cab.width : cab.depth;
const coverH0 = (cab: Cabinet, cv: CoverPanel): number =>
  Number.isFinite(cv.h) && cv.h > 0 ? cv.h : cv.side === "T" || cv.side === "B" ? cab.depth : cab.height;

/** thickness of the existing LEFT cover on a cabinet (0 when absent) */
export const coverLeftThk = (cab: Cabinet, S: Settings, covers: CoverPanel[] = cab.covers ?? []): number => {
  const l = covers.find((c) => c.side === "L");
  return l ? coverThk(l, S) : 0;
};
/** thickness of the existing RIGHT cover on a cabinet (0 when absent) */
export const coverRightThk = (cab: Cabinet, S: Settings, covers: CoverPanel[] = cab.covers ?? []): number => {
  const r = covers.find((c) => c.side === "R");
  return r ? coverThk(r, S) : 0;
};

/** span a Top/Bottom cover must cover: cabinet + left + right cover thicknesses */
export const coverSpanWidth = (cab: Cabinet, S: Settings, covers: CoverPanel[] = cab.covers ?? []): number =>
  Math.round((cab.width + coverLeftThk(cab, S, covers) + coverRightThk(cab, S, covers)) * 10) / 10;

/**
 * X centre (cabinet-local, cabinet spans 0..width) where a Top/Bottom cover is
 * mounted. It is the centre of the ASSEMBLY — cabinet + left/right covers (the
 * left cover occupies −tL..0, the right cover width..width+tR), so the cover
 * covers everything and increasing its width grows it equally on BOTH sides.
 * With no L/R covers (or equal thicknesses) this is exactly the cabinet centre.
 */
export const coverCenterX = (cab: Cabinet, S: Settings, covers: CoverPanel[] = cab.covers ?? []): number =>
  Math.round(((cab.width + coverRightThk(cab, S, covers) - coverLeftThk(cab, S, covers)) / 2) * 10) / 10;

/**
 * Effective REAL size of a cover panel (single source of truth shared by the
 * cut list, 3D, the 2D front view and the side view so everything agrees):
 *  · T/B covers always SPAN the cabinet width plus any left/right cover
 *    thicknesses (minimum width — the typed width only adds overhang). The
 *    panel is centered on the assembly (see coverCenterX), so raising the
 *    width grows it evenly on BOTH sides, and a top/bottom added after
 *    left/right covers still covers everything.
 *  · L/R covers keep their typed size.
 */
export function coverPanelDims(
  cab: Cabinet,
  S: Settings,
  cv: CoverPanel,
  covers: CoverPanel[] = cab.covers ?? [],
): { w: number; h: number; thk: number } {
  const thk = coverThk(cv, S);
  const w0 = coverW0(cab, cv);
  const w = cv.side === "T" || cv.side === "B"
    ? Math.max(Math.max(5, w0), coverSpanWidth(cab, S, covers))
    : Math.max(5, w0);
  return { w: Math.round(w * 10) / 10, h: Math.max(5, Math.round(coverH0(cab, cv) * 10) / 10), thk };
}

/** width of the front covering a column (overlays the carcass edges at the ends) */
export function columnFaceWidth(_cab: Cabinet, lay: ColLayout, S: Settings): number {
  const T = S.bodyThk;
  return lay.w + (lay.first ? T : T / 2) + (lay.last ? T : T / 2);
}

export function columnFaceX(lay: ColLayout, S: Settings): number {
  const T = S.bodyThk;
  return T + lay.x - (lay.first ? T : T / 2);
}

/* ================= drawer math ================= */

function methodDefaultProfileId(
  dr: { profileId?: string },
  S: Settings,
  cab?: Cabinet,
): string | undefined {
  if (dr.profileId) return dr.profileId;
  if (!cab) return undefined;
  const methodProfId = resolveCabinetMethod(cab, S).defaultDrawerProfileId;
  if (methodProfId && methodProfId !== UNIVERSAL_PROFILE_ID) return methodProfId;
  return undefined;
}

/** Use the live assigned profile; a saved snapshot is only a fallback if it was removed. */
export function drawerProfileOf(
  dr: { profileId?: string; profileSnapshot?: DrawerSlideProfile },
  S: Settings,
  cab?: Cabinet,
): DrawerSlideProfile {
  const effectiveId = methodDefaultProfileId(dr, S, cab);
  if (effectiveId) {
    const liveProfile = S.drawerProfiles?.find((profile) => profile.id === effectiveId);
    if (liveProfile) return liveProfile;
    if (dr.profileSnapshot?.id === effectiveId) return dr.profileSnapshot;
  }
  return resolveDrawerProfile(effectiveId, S);
}

export function drawerSettingsFor(
  drawer: { slideDepthCm: number; profileId?: string; profileSnapshot?: DrawerSlideProfile },
  S: Settings,
  isKitchen = false,
  cab?: Cabinet,
): Settings {
  const effectiveId = methodDefaultProfileId(drawer, S, cab);
  const profile = drawerProfileOf(drawer, S, cab);
  const length = Math.round(drawer.slideDepthCm);
  const sharedKitchenLength = isKitchen && (length === 45 || length === 50);
  const key = String(sharedKitchenLength ? 50 : length);
  const params: DrawerLengthParameters = sharedKitchenLength
    ? { ...profile.parametersByLength?.["45"], ...profile.parametersByLength?.["50"] }
    : profile.parametersByLength?.[key] ?? {};
  const pattern = effectiveId ? params.holePatternX : undefined;
  return {
    ...S,
    ...params,
    drawerBoxBackDeduct: params.drawerBoxBackDeduct ?? profile.boxBackDeductByLength?.[key] ?? profile.boxBackDeduct ?? S.drawerBoxBackDeduct,
    drawerBoxDepthFix: params.drawerBoxDepthFix ?? profile.boxDepthFixByLength?.[key] ?? profile.boxDepthFix ?? S.drawerBoxDepthFix,
    slideHolePatterns: pattern ? { ...S.slideHolePatterns, [key]: pattern } : S.slideHolePatterns,
  };
}

export function drawerBoxDims(
  faceW: number,
  drawer: { frontHeight: number; hidden: boolean; slideDepthCm: number; profileId?: string; profileSnapshot?: DrawerSlideProfile; boxBackDeductOverride?: number; boxDepthFixOverride?: number },
  S: Settings,
  cab?: Cabinet,
) {
  const drawerSettings = drawerSettingsFor(drawer, S, false, cab);
  const slideMm = drawer.slideDepthCm * 10;
  // hardware profile may override the project-wide box deductions (different
  // slide brands have different box widths / nose depths)
  const prof = drawerProfileOf(drawer, S, cab);
  const backDeduct = drawer.boxBackDeductOverride ?? drawerSettings.drawerBoxBackDeduct;
  const depthFix = drawer.boxDepthFixOverride ?? drawerSettings.drawerBoxDepthFix;
  const boxW = Math.max(drawerSettings.drawerBoxMinWidth, faceW - S.bodyThk - backDeduct - (drawer.hidden ? drawerSettings.drawerBoxHiddenExtra : 0));
  const boxD = Math.max(drawerSettings.drawerBoxMinDepth, slideMm - depthFix);
  const isQarnawi = Boolean(cab && resolveCabinetMethod(cab, S)?.id === QARNAWI_METHOD_ID);
  const sideH = Math.max(
    drawerSettings.drawerSideMinHeight,
    isQarnawi
      ? drawer.frontHeight - (drawer.frontHeight >= 250 ? 100 : 80)
      : drawer.frontHeight - drawerSettings.drawerSideHeightDeduct,
  );
  const fbH = Math.max(
    drawerSettings.drawerFrontBackMinHeight,
    isQarnawi
      ? sideH - 12 - 5.85
      : sideH - drawerSettings.drawerFrontBackHeightDeduct,
  );
  return { slideMm, boxW, boxD, sideH, fbH, backDeduct, profile: prof };
}

export function drawerHoleHeights(drawers: { frontHeight: number; slideDepthCm?: number; profileId?: string; profileSnapshot?: DrawerSlideProfile }[], S: Settings, cab?: Cabinet): number[] {
  let cum = 0;
  return drawers.map((d, i) => {
    const drawerSettings = d.slideDepthCm ? drawerSettingsFor(d as { slideDepthCm: number; profileId?: string; profileSnapshot?: DrawerSlideProfile }, S, false, cab) : S;
    const yStart = drawerSettings.drawerHoleYStart ?? FIRST_DRAWER_HOLE_HEIGHT;
    const yStep = drawerSettings.drawerHoleYStep ?? DRAWER_HEIGHT_INCREMENT;
    const y = i === 0 ? yStart : yStep + cum;
    cum += d.frontHeight;
    return y;
  });
}

export interface KitchenHoleOverrides {
  kitchenHoleYStart?: number;
  kitchenHoleLastOffset?: number;
}

function kitchenHoleHeights(
  drawers: { frontHeight: number; slideDepthCm?: number; profileId?: string; profileSnapshot?: DrawerSlideProfile; isLastDrawer?: boolean }[],
  S: Settings,
  cab?: Cabinet,
  overrides?: KitchenHoleOverrides,
): number[] {
  const n = drawers.length;
  let cum = 0;
  return drawers.map((d, i) => {
    const drawerSettings = d.slideDepthCm ? drawerSettingsFor(d as { slideDepthCm: number; profileId?: string; profileSnapshot?: DrawerSlideProfile }, S, true, cab) : S;
    const start =
      typeof overrides?.kitchenHoleYStart === "number" && Number.isFinite(overrides.kitchenHoleYStart)
        ? overrides.kitchenHoleYStart
        : drawerSettings.kitchenHoleYStart ?? KITCHEN_FIRST_HOLE_Y;
    const last =
      typeof overrides?.kitchenHoleLastOffset === "number" && Number.isFinite(overrides.kitchenHoleLastOffset)
        ? overrides.kitchenHoleLastOffset
        : drawerSettings.kitchenHoleLastOffset ?? KITCHEN_LAST_DRAWER_OFFSET;
    const isLast = d.isLastDrawer !== undefined ? d.isLastDrawer === true : i === n - 1;
    const y = isLast ? cum + last : i === 0 ? start : start + cum;
    cum += d.frontHeight;
    return y;
  });
}

/** auto slide-hole Y (from the row/bank bottom) for the drawer at index i, honoring kitchen mode */
export function autoDrawerHoleY(
  drawers: { frontHeight: number; slideDepthCm?: number; profileId?: string; profileSnapshot?: DrawerSlideProfile; isLastDrawer?: boolean }[],
  isKitchen: boolean,
  i: number,
  S: Settings,
  cab?: Cabinet,
  overrides?: KitchenHoleOverrides,
): number {
  const ys = isKitchen ? kitchenHoleHeights(drawers, S, cab, overrides) : drawerHoleHeights(drawers, S, cab);
  return ys[Math.min(i, Math.max(0, ys.length - 1))];
}

/** effective Y for a drawer: manual override wins, otherwise the auto rule */
export function effectiveDrawerHoleY(
  dr: { yOffset?: number; frontHeight: number },
  drawers: { frontHeight: number; slideDepthCm?: number; profileId?: string; profileSnapshot?: DrawerSlideProfile; isLastDrawer?: boolean }[],
  isKitchen: boolean,
  i: number,
  S: Settings,
  cab?: Cabinet,
  overrides?: KitchenHoleOverrides,
): number {
  return typeof dr.yOffset === "number" && Number.isFinite(dr.yOffset)
    ? dr.yOffset
    : autoDrawerHoleY(drawers, isKitchen, i, S, cab, overrides);
}
/**
 * Where a column's drawer bank starts inside its section, and how tall it is.
 * Shared by the part generator, the 2D view and the 3D scene so previews always
 * match the cut list. Alignment: "bottom" (default), "top", or "custom" Y offset
 * (mm from the section bottom, clamped so the bank stays inside the section).
 */
export function drawerBank(col: ColumnSpec, rowH: number, S: Settings): { y: number; h: number } {
  const h = col.drawers.reduce((a, d) => a + d.frontHeight, 0);
  if (h <= 0) return { y: 0, h: 0 };
  void S;
  const align = col.drawerAlign ?? "bottom";
  const maxY = Math.max(0, rowH - h);
  const y =
    align === "top"
      ? maxY
      : align === "custom"
        ? Math.min(Math.max(0, col.drawerOffsetY ?? 0), maxY)
        : 0;
  return { y, h };
}

/**
 * ONE slide-hole X resolver used by every drilling path AND validation —
 * precedence: per-drawer override (DrawerSpec.holePatternX) → explicitly selected
 * live hardware profile's pattern (the 45/50cm kitchen lengths share one) →
 * kitchen drawer at 45/50cm → per-depth Settings → Drilling table →
 * geometric fallback.
 *
 * Drawers without a profile selection follow the per-depth Settings table.
 */
export function resolveSlidePatternX(
  dr: { slideDepthCm: number; holePatternX?: number[]; profileId?: string; profileSnapshot?: DrawerSlideProfile },
  isKitchen: boolean,
  S: Settings,
  cab?: Cabinet,
): number[] {
  if (dr.holePatternX && dr.holePatternX.length) return dr.holePatternX;
  const dCm = Math.round(dr.slideDepthCm);
  const key = String(dCm);
  const effectiveId = methodDefaultProfileId(dr, S, cab);
  if (effectiveId) {
    const profile = drawerProfileOf(dr, S, cab);
    let profileKey = key;
    if (isKitchen && (dCm === 45 || dCm === 50)) {
      profileKey = profile.parametersByLength?.["50"]?.holePatternX || profile.holePatterns["50"] ? "50" : "45";
    }
    const pat = profile.parametersByLength?.[profileKey]?.holePatternX ?? profile.holePatterns[profileKey];
    if (pat && pat.length) return pat;
  }
  const pats = normalizeSlidePatterns(S.slideHolePatterns);
  if (isKitchen && (dCm === 45 || dCm === KITCHEN_SLIDE_CM)) {
    const isIzzatMethod =
      S.activeMethodId === IZZAT_METHOD_ID ||
      (cab ? resolveCabinetMethod(cab, S).id === IZZAT_METHOD_ID : false);
    if (isIzzatMethod) {
      const curK = pats["kitchen"];
      if (!curK?.length || sameSlidePattern(curK, KITCHEN_SLIDE_PATTERN)) {
        const methodK = (cab
          ? resolveCabinetMethod(cab, S)
          : (S.manufacturingMethods ?? []).find((m) => m.id === IZZAT_METHOD_ID)
        )?.workshopSettings?.kitchenSlideHolePattern;
        return methodK?.length ? [...methodK] : [...IZZAT_KITCHEN_SLIDE_PATTERN];
      }
      return curK;
    }
    return pats["kitchen"] ?? KITCHEN_SLIDE_PATTERN;
  }
  return pats[String(dCm)] ?? getDrawerHolePattern(dCm);
}

/* ================= door math ================= */

export function doorDims(faceW: number, rowH: number, door: DoorSpec, S: Settings): { w: number; h: number; count: number; wAuto: number; hAuto: number } {
  // rule F — manual height/width override wins over auto
  const hAuto = door.style === "inset" ? rowH - 2 * (S.bodyThk + S.doorGap) : rowH - 2 * S.doorGap;
  const h = door.hOverride && door.hOverride > 0 ? Math.max(50, door.hOverride) : hAuto;
  const insetTotal = faceW - 2 * (S.bodyThk + S.doorGap);
  const overlayTotal = faceW - 2 * S.doorGap;
  const totalAuto = door.style === "inset" ? insetTotal : overlayTotal;
  const leafWAutoSingle = totalAuto;
  const leafWAutoDouble = (totalAuto - DOOR_GAP_BETWEEN_DOUBLE) / 2;
  const leafWAutoSliding = leafWAutoDouble + 20;

  const applyWOverride = (autoW: number) => (door.wOverride && door.wOverride > 0 ? Math.max(50, door.wOverride) : autoW);

  if (door.style === "inset") {
    if (door.type === "double" || door.type === "sliding") {
      const autoW = door.type === "sliding" ? leafWAutoSliding : leafWAutoDouble;
      return { w: applyWOverride(autoW), h, count: 2, wAuto: autoW, hAuto };
    }
    return { w: applyWOverride(leafWAutoSingle), h, count: 1, wAuto: leafWAutoSingle, hAuto };
  }
  if (door.type === "double") return { w: applyWOverride(leafWAutoDouble), h, count: 2, wAuto: leafWAutoDouble, hAuto };
  if (door.type === "sliding") return { w: applyWOverride(leafWAutoSliding), h, count: 2, wAuto: leafWAutoSliding, hAuto };
  return { w: applyWOverride(leafWAutoSingle), h, count: 1, wAuto: leafWAutoSingle, hAuto };
}

/** helper for full-door auto dims with optional cab overrides */
export function fullDoorAutoDims(cab: Cabinet, S: Settings): { wAuto: number; hAuto: number } {
  const kick = kickH(cab, S);
  const BH = cab.height - kick;
  const wAuto = cab.width - 2 * S.doorGap;
  const hAuto = BH - 2 * S.doorGap;
  return { wAuto, hAuto };
}





/** MDF thickness always comes from the system defaults — no manual override.
 *  Glass / aluminum doors are PURCHASED hardware — they never produce a cut part. */
export function doorMaterial(door: DoorSpec, S: Settings): { mat: Part["material"]; thk: number } {
  if (door.material === "glass") return { mat: "mdf", thk: S.glassThk };
  return door.material === "mdf" ? { mat: "mdf", thk: S.mdfThk } : { mat: "plywood", thk: S.bodyThk };
}

/** effective hinge count for one door leaf — the user override (1–6) wins,
 *  otherwise auto: 2 hinges, 3 when the leaf is 900mm or taller. Sliding and Polyboard doors = 0. */
export function effectiveHingeCount(door: Pick<DoorSpec, "type" | "hingeCount" | "material">, leafH: number): number {
  if (door.type === "sliding" || door.material === "poly") return 0;
  return Math.max(1, Math.min(6, door.hingeCount ?? doorHingeCount(leafH)));
}

/* ---- MDF finish → edge-banding & grain rules ----
 * Rule: Front-facing panels (doors, drawer fronts, fixed panels, cover panels)
 * always receive all 4 edges banded on BOTH white and oak MDF.
 * Grain lock remains strictly tied to visible wood-grain (oak / plywood) finishes
 * so solid white MDF can still rotate freely during nesting. */

/** all 4 edges banded (used for doors, drawer fronts, sub-section fronts, and decorative fronts) */
export const ALL_FRONT_BAND: Banding = { top: true, bottom: true, left: true, right: true };
/** true when this MDF finish has a visible wood grain / oak finish */
export const mdfBanded = (S: Settings, finish?: MdfFinish): boolean => (finish ?? S.mdfFinish) === "oak";
/** banding flags for an MDF part: 4 edges when oak, none when white (non-front raw panels) */
export const mdfBand = (S: Settings, finish?: MdfFinish): Banding => (mdfBanded(S, finish) ? { top: true, bottom: true, left: true, right: true } : {});
/** nesting grain lock: true when the panel has a visible wood grain that must not rotate */
export const mdfGrainLocked = (S: Settings, finish?: MdfFinish): boolean => mdfBanded(S, finish);

export const columnHasDrawers = (c: ColumnSpec) => c.drawers.length > 0;

/* ================= part generation ================= */

type MkFn = (p: Partial<Part> & Pick<Part, "name" | "w" | "h" | "material" | "thickness">) => Part;

export function generateCabinetParts(cab: Cabinet, S: Settings): Part[] {
  const T = S.bodyThk;
  const parts: Part[] = [];
  const cabinetPly = plyMaterialOf(S, cab);
  const method = resolveCabinetMethod(cab, S);
  const mk: MkFn = (p) => {
    const partPly = p.material === "plywood" ? plyMaterialById(S, p.matId ?? cabinetPly.id) : null;
    const part: Part = {
      cabId: cab.id,
      // cut list shows the cabinet size appended to the name (e.g. Base-01_600x720)
      cabName: `${cab.name}_${Math.round(cab.width)}x${Math.round(cab.height)}`,
      qty: 1,
      band: {},
      holes: [],
      grooves: [],
      shape: "rect",
      outline: [],
      note: "",
      edgeThicknessMm: method.edgeThicknessMm,
      ...p,
      // every plywood part carries the cabinet's plywood material id (same
      // thickness — the material only differs in name/color) so the cut list,
      // nesting and DXF can group them per material. An explicit p.matId wins
      // (the toe kick uses it to always come from the DEFAULT plywood).
      matId: p.matId !== undefined ? p.matId : p.material === "plywood" ? cabinetPly.id : undefined,
      grain: p.material === "plywood"
        ? partPly?.solid !== true && (p.grain ?? true)
        : p.grain ?? false,
      w: Math.max(5, Math.round(p.w * 10) / 10),
      h: Math.max(5, Math.round(p.h * 10) / 10),
    };
    const axis =
      part.panelKey?.startsWith("side-") || part.panelKey?.startsWith("upright:")
        ? "depth-w"
        : part.panelKey === "top" || part.panelKey === "bottom" || part.panelKey?.startsWith("shelf:") || part.panelKey?.startsWith("row:")
          ? "depth-h"
          : "none";
    const resolved = applyPanelOverrideToPart(part, cab, method, axis);
    parts.push(resolved);
    return resolved;
  };

  if (isCorner(cab.type)) buildCorner(cab, S, mk, T);
  else if (stackOn(cab)) buildStackedBody(cab, S, mk, T);
  else buildBody(cab, S, mk, T);

  // ---- cover panels (L / R / T / B): full height × full depth by default ----
  // T/B covers SPAN the cabinet + any left/right cover thicknesses (auto
  // minimum width, centered — see coverPanelDims) and carry noRotate so they
  // keep the span as their length in the cut list / nesting, exactly like the
  // top/bottom/shelf span panels do. L/R covers keep the auto-rotation
  // (upright grain along the height).
  (cab.covers ?? []).forEach((cv) => {
    const mat = cv.mat ?? "mdf";
    const dims = coverPanelDims(cab, S, cv);
    const thk = dims.thk;
    const w = dims.w;
    const h = dims.h;
    const label = cv.side === "L" ? "Left" : cv.side === "R" ? "Right" : cv.side === "T" ? "Top" : "Bottom";
    const tB = cv.side === "T" || cv.side === "B";
    // material: plywood covers can choose ANY plywood from the library (matId);
    // mdf covers pick a finish — white (no banding) or oak (banded + grain).
    const finish = mat === "mdf" ? (cv.finish ?? S.mdfFinish) : "white";
    const matId = mat === "plywood" ? (cv.matId ?? plyMaterialOf(S, cab).id) : undefined;
    const matName = mat === "mdf" ? (finish === "oak" ? `MDF oak ${thk}mm` : `MDF white ${thk}mm`) : `plywood ${thk}mm`;
    const spanNote = tB
      ? isCorner(cab.type)
        ? ` · shape-matched corner cover`
        : ` · spans cabinet ${Math.round(cab.width)} + L/R covers → ${Math.round(w)} (centered)`
      : "";
    if (tB && isCorner(cab.type)) {
      const poly = buildCornerCoverOutline(cab, {
        extendE3: Boolean(cv.extendE3),
        extendE4: Boolean(cv.extendE4),
      });
      const extNote = poly.extendedEdges.length
        ? ` · +20mm ${poly.extendedEdges.join(" & ")}`
        : "";
      mk({
        name: `Cover panel ${label}`,
        w: poly.w,
        h: poly.h,
        shape: "poly",
        outline: poly.outline,
        material: mat,
        thickness: thk,
        matId,
        band: { ...ALL_FRONT_BAND },
        grain: mat === "plywood" || finish === "oak",
        noRotate: true,
        note: `cover ${label.toLowerCase()} · ${matName}${spanNote}${extNote} · banding: LWLW`,
      });
      return;
    }
    mk({
      name: `Cover panel ${label}`,
      w,
      h,
      material: mat,
      thickness: thk,
      matId,
      band: { ...ALL_FRONT_BAND },
      grain: mat === "plywood" || finish === "oak",
      noRotate: tB,
      note: `cover ${label.toLowerCase()} · ${matName}${spanNote} · banding: LWLW`,
    });
  });

  for (const part of parts) {
    const cutouts = (cab.cutouts ?? []).filter(
      (cutout) =>
        cutout.partName === part.name &&
        Math.abs(cutout.partW - part.w) < 0.05 &&
        Math.abs(cutout.partH - part.h) < 0.05,
    );
    if (cutouts.length) {
      part.cutouts = cutouts.map(({ id, shape, x, y, width, height, diameter, label }) => ({
        id,
        shape,
        x,
        y,
        width,
        height,
        diameter,
        label,
      }));
    }
  }

  if (cab.qty > 1) parts.forEach((p) => (p.qty *= cab.qty));
  return parts;
}

/**
 * Column indices (per row) that carry a full-height door. A full-height door spans
 * the whole carcass, so any OTHER door in the same column index (on another row)
 * must be suppressed — otherwise we'd get one door per box instead of one long door.
 */
function fullDoorColumns(cab: Cabinet): Set<number> {
  const cols = new Set<number>();
  cab.rows.forEach((r) => {
    r.columns.forEach((c, ci) => {
      if (c.door && c.door.full) cols.add(ci);
    });
  });
  return cols;
}

function buildBody(cab: Cabinet, S: Settings, mk: MkFn, T: number) {
  const kick = kickH(cab, S);
  const BH = cab.height - kick;
  // the cabinet's own plywood — backs and full-depth sides inherit it (Phase #3:
  // "back follows material") so 3D colour and nesting grouping match the carcass
  const cabinetPly = plyMaterialOf(S, cab);
  const W = cab.width;
  const method = resolveCabinetMethod(cab, S);
  const customMethod = methodUsesCustomGeometry(method);
  const joint = solveCarcassJoints(cab, S, method, BH, frontThk(cab, S), backThkOf(cab, S));
  const D = joint.depthMm;
  const insideW = joint.insideW;
  const notch = isNotched(cab.type);
  const outline = sidePanelOutline(cab, joint.sideH, D);

  const d2TLabel = Math.round(T * 2 * 10) / 10;
  const boxMethodTag =
    joint.topOver && joint.bottomOver
      ? `H−${d2TLabel}`
      : !joint.topOver && !joint.bottomOver
        ? `W−${d2TLabel}`
        : `mixed`;
  // ---- side panels: always separate LEFT + RIGHT (mirrored) ----
  const sideL = mk({
    panelKey: "side-L",
    name: "Side panel L",
    w: D,
    h: joint.sideH,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("side-L", method, { right: true }),
    note: `${boxMethodTag} · ${notch ? `${cab.type} notched · ` : ""}${customMethod ? `${joint.topOver || joint.bottomOver ? "underpass · " : ""}` : ""}banding: front`,
  });
  const sideR = mk({
    panelKey: "side-R",
    name: "Side panel R",
    w: D,
    h: joint.sideH,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("side-R", method, { left: true }),
    note: `${boxMethodTag} · ${notch ? `${cab.type} notched · ` : ""}mirrored · banding: front`,
  });
  if (notch) {
    sideL.shape = "poly";
    sideL.outline = outline;
    sideR.shape = "poly";
    sideR.outline = mirrorOutline(outline, D);
  }

  // ---- linear slot (glass panel / track): full carcass height, `slotFromFront`
  // mm back from the FRONT edge.
  const slot = cab.slot ?? "none";
  const slotFromFront = cab.slotFromFront != null && cab.slotFromFront > 0 ? cab.slotFromFront : S.slotFromFront;
  if (slot !== "none" && !notch) {
    const sw = Math.max(6, cab.slotWidth != null && cab.slotWidth > 0 ? cab.slotWidth : S.slotWidth);
    const cx = D - Math.max(sw, slotFromFront); // slot center x on the panel
    const x1 = cx - sw / 2;
    const x2 = cx + sw / 2;
    if (x1 > 8 && x2 < D - 8) {
      const targets = slot === "left" ? [sideL] : slot === "right" ? [sideR] : [sideL, sideR];
      const slotOverhang = resolveNonNegSetting(S.linearSlotOverhangMm, LINEAR_SLOT_OVERHANG_MM);
      targets.forEach((sp) => {
        const isR = sp === sideR;
        sp.grooves.push({ x1: isR ? D - x2 : x1, y1: -slotOverhang, x2: isR ? D - x1 : x2, y2: sp.h + slotOverhang, width: sw, kind: "slot" });
        sp.note = `${sp.note} · slot ${sw}mm (+${slotOverhang}mm/end) @ ${Math.round(slotFromFront)}mm from front${isR ? " (mirrored)" : ""}`;
      });
    }
  }

  // ---- carcass ----
  const isSinkBox = cab.boxType === "sink";
  const topRailsMode = isSinkBox || cab.topPanelMode === "rails";
  const bottomRailsMode = cab.bottomPanelMode === "rails";
  const topRailD = Math.min(D, Math.max(40, resolvedTopRailDepth(cab)));
  const bottomRailD = Math.min(D, Math.max(40, resolvedBottomRailDepth(cab)));
  const topPart = isSinkBox
    ? mk({
        panelKey: "top",
        name: "Top sink rail",
        w: joint.topW,
        h: topRailD,
        qty: 3,
        material: "plywood",
        thickness: T,
        band: methodDefaultBand("top", method, { top: true }),
        note: `kitchen sink · 3× (W−33 × ${Math.round(topRailD)}mm): front flat + front vertical apron + rear flat`,
        noRotate: true,
      })
    : topRailsMode
      ? mk({
          panelKey: "top",
          name: "Top rail",
          w: joint.topW,
          h: topRailD,
          qty: 2,
          material: "plywood",
          thickness: T,
          band: methodDefaultBand("top", method, { top: true }),
          note: `2× stretcher rails (${Math.round(topRailD)}mm deep, front & rear) · banding: front`,
          noRotate: true,
        })
      : mk({
          panelKey: "top",
          name: "Top",
          w: joint.topW,
          h: D,
          material: "plywood",
          thickness: T,
          band: methodDefaultBand("top", method, { top: true }),
          note: `${joint.topOver ? `H−${d2TLabel} overpassing` : `W−${d2TLabel} inset`} · banding: front`,
          noRotate: true,
        });
  const bottomPart = bottomRailsMode
    ? mk({
        panelKey: "bottom",
        name: "Bottom rail",
        w: joint.bottomW,
        h: bottomRailD,
        qty: 2,
        material: "plywood",
        thickness: T,
        band: methodDefaultBand("bottom", method, { top: true }),
        note: `2× stretcher rails (${Math.round(bottomRailD)}mm deep, front & rear) · banding: front`,
        noRotate: true,
      })
    : mk({
        panelKey: "bottom",
        name: "Bottom",
        w: joint.bottomW,
        h: D,
        material: "plywood",
        thickness: T,
        band: methodDefaultBand("bottom", method, { top: true }),
        note: `${joint.bottomOver ? `H−${d2TLabel} overpassing` : `W−${d2TLabel} inset`} · banding: front`,
        noRotate: true,
      });

  const backPlan = resolveCabinetBackPlan(cab, S, { boxIndex: 0, boxRows: cab.rows, boxH: BH });

  // Back groove / rabbet channel on sides, top, bottom when grooved or rabbeted back is active
  if (backPlan.mode !== "none" && !notch && (joint.backMode === "grooved" || joint.backMode === "rabbeted")) {
    const gx1 = joint.backInsetFromRear;
    const gx2 = gx1 + joint.grooveWidthMm;
    if (gx2 < D - 12) {
      if (backPlan.mode === "full") {
        sideL.grooves.push({ x1: gx1, y1: 0, x2: gx2, y2: sideL.h, width: joint.grooveWidthMm, kind: "back-groove" });
        sideR.grooves.push({ x1: D - gx2, y1: 0, x2: D - gx1, y2: sideR.h, width: joint.grooveWidthMm, kind: "back-groove" });
        if (!topRailsMode || gx2 < topRailD - 6) {
          topPart.grooves.push({ x1: 0, y1: gx1, x2: topPart.w, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
        }
        if (!bottomRailsMode || gx2 < bottomRailD - 6) {
          bottomPart.grooves.push({ x1: 0, y1: gx1, x2: bottomPart.w, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
        }
        const bgLabel = ` · back ${joint.backMode} ${Math.round(joint.grooveWidthMm * 10) / 10}mm @ ${Math.round(gx1)}mm from rear`;
        sideL.note += bgLabel;
        sideR.note += bgLabel;
      } else {
        // Partial back: groove only the outer edge spans covered by ON divisions
        const yOffG = joint.sideYOffset;
        for (const p of backPlan.panels) {
          const gy1 = clamp(T + p.y0 - yOffG, 0, sideL.h);
          const gy2 = clamp(T + p.y1 - yOffG, gy1, sideL.h);
          if (p.atOuterLeft && gy2 > gy1 + 1) {
            sideL.grooves.push({ x1: gx1, y1: gy1, x2: gx2, y2: gy2, width: joint.grooveWidthMm, kind: "back-groove" });
          }
          if (p.atOuterRight && gy2 > gy1 + 1) {
            sideR.grooves.push({ x1: D - gx2, y1: gy1, x2: D - gx1, y2: gy2, width: joint.grooveWidthMm, kind: "back-groove" });
          }
          const tx1 = clamp(p.x0 + (joint.topOver ? T : 0), 0, topPart.w);
          const tx2 = clamp(p.x1 + (joint.topOver ? T : 0), tx1, topPart.w);
          if (p.atOuterTop && (!topRailsMode || gx2 < topRailD - 6) && tx2 > tx1 + 1) {
            topPart.grooves.push({ x1: tx1, y1: gx1, x2: tx2, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
          }
          const bx1 = clamp(p.x0 + (joint.bottomOver ? T : 0), 0, bottomPart.w);
          const bx2 = clamp(p.x1 + (joint.bottomOver ? T : 0), bx1, bottomPart.w);
          if (p.atOuterBottom && (!bottomRailsMode || gx2 < bottomRailD - 6) && bx2 > bx1 + 1) {
            bottomPart.grooves.push({ x1: bx1, y1: gx1, x2: bx2, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
          }
        }
        const pNote = ` · partial back ${joint.backMode} (${backPlan.enabledDivisions}/${backPlan.totalDivisions} bays)`;
        sideL.note += pNote;
        sideR.note += pNote;
      }
    }
  }

  // toe kick — separate-box emits universal 3-part plinth:
  // front (W - 10 × kickH), 2 sides ((D_outer - 75 - T) × kickH)
  if (kick > 0 && S.kickInNesting !== false && joint.plinthMode === "separate-box") {
    mk({
      panelKey: "kick-front",
      name: "Toe kick front",
      w: Math.max(20, W - 10),
      h: kick,
      material: "plywood",
      thickness: T,
      matId: defaultPlyId(S),
      band: { top: true },
      note: "front plinth (W - 10) · 75mm front setback · banding: front",
    });
    mk({
      panelKey: "kick-side",
      name: "Toe kick side",
      w: Math.max(20, cab.depth - 75 - T),
      h: kick,
      qty: 2,
      material: "plywood",
      thickness: T,
      matId: defaultPlyId(S),
      note: "plinth side ((D - 75) - T)",
    });
  }

  // ---- back panel (full single sheet when all divisions ON, split per-division when any OFF) ----
  if (backPlan.mode !== "none") {
    const plyBack = cab.backMaterial === "plywood";
    const backT = plyBack ? T : S.backThk;
    const modeNote =
      joint.backMode === "grooved"
        ? ` · grooved (+${joint.grooveDepthMm}mm dado)`
        : joint.backMode === "rabbeted"
          ? ` · rabbeted (+${joint.grooveDepthMm}mm)`
          : joint.backMode === "inset"
            ? " · inset"
            : "";
    if (backPlan.mode === "full") {
      const backW = joint.backW;
      const backH = joint.backH;
      const rawSheetW = Math.max(200, S.materialSheets?.back?.w ?? S.sheetW ?? 1220);
      const rawSheetH = Math.max(200, S.materialSheets?.back?.h ?? S.sheetH ?? 2440);
      const maxSheetDim = Math.max(2440, rawSheetW, rawSheetH);
      const minSheetDim = Math.max(1220, Math.min(rawSheetW, rawSheetH));
      const fitsSheet =
        Math.max(backW, backH) <= maxSheetDim + 0.01 &&
        Math.min(backW, backH) <= minSheetDim + 0.01;
      const baseNote = plyBack
        ? `full cabinet back · PLYWOOD ${backT}mm · follows ${cabinetPly.name}${cabinetPly.solid !== true ? " · grain locked" : ""}${modeNote}`
        : `full cabinet back · follows ${cabinetPly.name} · ${S.backThk}mm${cabinetPly.solid !== true ? " · grain locked" : ""}${modeNote}`;
      if (!fitsSheet && cab.splitBack !== false) {
        const splitH = (backH > minSheetDim && backW <= maxSheetDim) || backH >= backW;
        const halfA = splitH ? Math.round((backH / 2) * 10) / 10 : Math.round((backW / 2) * 10) / 10;
        const halfB = splitH ? Math.round((backH - halfA) * 10) / 10 : Math.round((backW - halfA) * 10) / 10;
        const jointAt = Math.round(halfA);
        mk({
          panelKey: "back:A",
          name: "Back A",
          w: splitH ? backW : halfA,
          h: splitH ? halfA : backH,
          material: plyBack ? "plywood" : "back",
          thickness: backT,
          matId: cabinetPly.id,
          grain: cabinetPly.solid !== true,
          noRotate: cabinetPly.solid !== true,
          note: `split back (1/2) · joint @ ${jointAt}mm · ${baseNote}`,
        });
        mk({
          panelKey: "back:B",
          name: "Back B",
          w: splitH ? backW : halfB,
          h: splitH ? halfB : backH,
          material: plyBack ? "plywood" : "back",
          thickness: backT,
          matId: cabinetPly.id,
          grain: cabinetPly.solid !== true,
          noRotate: cabinetPly.solid !== true,
          note: `split back (2/2) · joint @ ${jointAt}mm · ${baseNote}`,
        });
      } else {
        mk({
          panelKey: "back",
          name: "Back",
          w: backW,
          h: backH,
          material: plyBack ? "plywood" : "back",
          thickness: backT,
          matId: cabinetPly.id,
          grain: cabinetPly.solid !== true,
          noRotate: cabinetPly.solid !== true,
          note: baseNote,
        });
      }
    } else {
      for (const p of backPlan.panels) {
        mk({
          panelKey: `back:${p.id}`,
          name: `Back ${p.label}`,
          w: p.w,
          h: p.h,
          material: plyBack ? "plywood" : "back",
          thickness: backT,
          matId: cabinetPly.id,
          grain: cabinetPly.solid !== true,
          noRotate: true,
          note: plyBack
            ? `partial division back ${p.label} (${backPlan.enabledDivisions}/${backPlan.totalDivisions}) · PLYWOOD ${backT}mm · follows ${cabinetPly.name}${cabinetPly.solid !== true ? " · grain locked" : ""}${modeNote}`
            : `partial division back ${p.label} (${backPlan.enabledDivisions}/${backPlan.totalDivisions}) · follows ${cabinetPly.name} · ${S.backThk}mm${cabinetPly.solid !== true ? " · grain locked" : ""}${modeNote}`,
        });
      }
    }
  }

  // ---- rows & columns ----
  const fullDoorCols = fullDoorColumns(cab);
  let y0 = 0;
  cab.rows.forEach((row, ri) => {
    const lays = columnLayout(cab, row, S);

    // row section = horizontal divider, same size as top/bottom (or same as shelf in محمد القرناوي)
    if (ri > 0) {
      const isQarnawiRow = method.id === QARNAWI_METHOD_ID;
      const cabSRow = isQarnawiRow ? resolveCabinetShelfSettings(cab, S) : null;
      const rowSecW = cabSRow ? Math.max(20, insideW - cabSRow.shelfIncrease) : insideW;
      const rowSecD = cabSRow ? Math.max(40, D - cabSRow.shelfFrontSetback) : D;
      mk({
        panelKey: `row:${row.id}`,
        name: `Row section R${ri}/R${ri + 1}`,
        w: rowSecW,
        h: rowSecD,
        material: "plywood",
        thickness: T,
        band: methodDefaultBand("splitter", method, { top: true }),
        note: isQarnawiRow && cabSRow
          ? `row divider (shelf size: W − ${cabSRow.shelfIncrease} × D − ${cabSRow.shelfFrontSetback}mm) · banding: front`
          : "row divider · banding: front",
        ...(isQarnawiRow ? { grain: true } : {}),
        noRotate: true,
      });
    }

    // vertical dividers between columns (side-panel depth, height − deduction)
    const oppositeL = method.structure.dividerOppositeSideL !== false;
    const divDepth = method.id === QARNAWI_METHOD_ID
      ? Math.max(40, D - resolveCabinetShelfSettings(cab, S).shelfFrontSetback)
      : D;
    lays.forEach((lay, ci) => {
      if (lay.last) return;
      const dvBand = oppositeL ? { left: true } : { right: true };
      const dv = mk({
        panelKey: `upright:${row.id}:${lay.col.id}`,
        name: `Vertical divider R${ri + 1}C${ci + 1}`,
        w: divDepth,
        h: Math.max(20, row.h - S.dividerDeduct),
        material: "plywood",
        thickness: T,
        band: methodDefaultBand("divider", method, dvBand),
        note: `${method.id === QARNAWI_METHOD_ID ? `shelf depth (D − ${resolveCabinetShelfSettings(cab, S).shelfFrontSetback}mm)` : "side depth"} × row − ${S.dividerDeduct}mm · banding: front${oppositeL ? " (opposite Side L)" : ""}`,
      });
      lay.divider = dv;
    });

    lays.forEach((lay, ci) => {
      const faceW = lays.length === 1 ? W : columnFaceWidth(cab, lay, S);
      const tag = lays.length > 1 ? ` R${ri + 1}C${ci + 1}` : ` R${ri + 1}`;
      buildColumn(cab, S, mk, lay, faceW, row.h, y0, tag, {
        L: sideL,
        R: sideR,
        first: lay.first,
        last: lay.last,
        dividerL: ci > 0 ? lays[ci - 1].divider ?? null : null,
        dividerR: lay.divider ?? null,
        rowY: y0,
        fullH: BH,
        suppressDoor: fullDoorCols.has(ci),
        depthMm: D,
        sideYOffset: joint.sideYOffset,
        topOver: joint.topOver,
        centerDividerY: method.structure.dividerCenterY !== false,
        shortDividerThresholdMm: method.structure.shortDividerThresholdMm ?? 330,
        dividerRowH: row.h,
        dividerRowY: y0,
        parentTopY: cab.rows.reduce((sum, rr) => sum + rr.h, 0),
      });
    });

    y0 += row.h;
  });

  // ---- Polyboard structural hardware fitting link bores (only when type !== "none") ----
  if (!notch) {
    applyJointFittings(topPart, sideL, "left", "top", joint.topOver, method.fittings.topSide, T, false);
    applyJointFittings(topPart, sideR, "right", "top", joint.topOver, method.fittings.topSide, T, true);
    applyJointFittings(bottomPart, sideL, "left", "bottom", joint.bottomOver, method.fittings.bottomSide, T, false);
    applyJointFittings(bottomPart, sideR, "right", "bottom", joint.bottomOver, method.fittings.bottomSide, T, true);
  }
}

/**
 * Stacked boxes: the cabinet is built as SEPARATE boxes bolted on top of each
 * other. Each box has its own 2 side panels + top + bottom (+ back); the toe
 * kick sits under box 1 only. Rows are assigned to boxes via `row.box`.
 * A full-height door spans the entire stack (one long door part).
 */
function buildStackedBody(cab: Cabinet, S: Settings, mk: MkFn, T: number) {
  const kick = kickH(cab, S);
  const cabinetPly = plyMaterialOf(S, cab); // per-cabinet plywood — backs follow it (Phase #3)
  const W = cab.width;
  const method = resolveCabinetMethod(cab, S);
  const heights = stackedHeights(cab);
  const fullH = heights.reduce((a, h) => a + h, 0) - kick; // total carcass height (door span)
  const slot = cab.slot ?? "none";
  const fullDoorCols = fullDoorColumns(cab);
  // Cabinet-level door chosen "from above" (Boxes control): covers the WHOLE
  // cabinet across all boxes — suppresses every per-section door.
  const cabDoor = cab.fullDoor && cab.fullDoor !== "off";

  heights.forEach((bh, bi) => {
    const bKick = bi === 0 ? kick : 0;
    const bH = Math.max(40, bh - bKick); // this box's carcass height
    const joint = solveCarcassJoints(cab, S, method, bH, frontThk(cab, S), backThkOf(cab, S));
    const D = joint.depthMm;
    const bTag = ` B${bi + 1}`;

    const sideL = mk({
      name: `Side panel L${bTag}`,
      w: D,
      h: joint.sideH,
      material: "plywood",
      thickness: T,
      band: methodDefaultBand("side-L", method, { right: true }),
      note: `box ${bi + 1} · ${joint.topOver || joint.bottomOver ? "underpass · " : ""}banding: front`,
    });
    const sideR = mk({
      name: `Side panel R${bTag}`,
      w: D,
      h: joint.sideH,
      material: "plywood",
      thickness: T,
      band: methodDefaultBand("side-R", method, { left: true }),
      note: `box ${bi + 1} · mirrored · banding: front`,
    });

    // linear slot on every box's side panels — RIGHT panel coordinates are
    // MIRRORED (x=0 = front edge) so BOTH panels read "slotFromFront from front".
    const slotFromFront2 = cab.slotFromFront != null && cab.slotFromFront > 0 ? cab.slotFromFront : S.slotFromFront;
    if (slot !== "none") {
      const sw = Math.max(6, cab.slotWidth != null && cab.slotWidth > 0 ? cab.slotWidth : S.slotWidth);
      const cx = D - Math.max(sw, slotFromFront2);
      const x1 = cx - sw / 2;
      const x2 = cx + sw / 2;
      if (x1 > 8 && x2 < D - 8) {
        const targets = slot === "left" ? [sideL] : slot === "right" ? [sideR] : [sideL, sideR];
        const slotOverhang = resolveNonNegSetting(S.linearSlotOverhangMm, LINEAR_SLOT_OVERHANG_MM);
        targets.forEach((sp) => {
          const isR = sp === sideR;
          sp.grooves.push({ x1: isR ? D - x2 : x1, y1: -slotOverhang, x2: isR ? D - x1 : x2, y2: sp.h + slotOverhang, width: sw, kind: "slot" });
          sp.note = `${sp.note} · slot ${sw}mm (+${slotOverhang}mm/end) @ ${Math.round(slotFromFront2)}mm from front${isR ? " (mirrored)" : ""}`;
        });
      }
    }

    const topPart = mk({
      name: `Top${bTag}`,
      w: joint.topW,
      h: D,
      material: "plywood",
      thickness: T,
      band: methodDefaultBand("top", method, { top: true }),
      note: `box ${bi + 1} · ${joint.topOver ? "overpassing · " : ""}banding: front`,
      noRotate: true,
    });
    const bottomPart = mk({
      name: `Bottom${bTag}`,
      w: joint.bottomW,
      h: D,
      material: "plywood",
      thickness: T,
      band: methodDefaultBand("bottom", method, { top: true }),
      note: `box ${bi + 1} · ${joint.bottomOver ? "overpassing · " : ""}banding: front`,
      noRotate: true,
    });

    // rows belonging to this box
    const rows = cab.rows.map((r, i) => ({ r, i })).filter(({ r }) => (r.box ?? 0) === bi);
    const boxBackPlan = resolveCabinetBackPlan(cab, S, {
      boxIndex: bi,
      boxRows: rows.map(({ r }) => r),
      boxH: bh,
    });

    // Back groove / rabbet channel on sides, top, bottom when grooved or rabbeted back is active
    if (boxBackPlan.mode !== "none" && (joint.backMode === "grooved" || joint.backMode === "rabbeted")) {
      const gx1 = joint.backInsetFromRear;
      const gx2 = gx1 + joint.grooveWidthMm;
      if (gx2 < D - 12) {
        if (boxBackPlan.mode === "full") {
          sideL.grooves.push({ x1: gx1, y1: 0, x2: gx2, y2: sideL.h, width: joint.grooveWidthMm, kind: "back-groove" });
          sideR.grooves.push({ x1: D - gx2, y1: 0, x2: D - gx1, y2: sideR.h, width: joint.grooveWidthMm, kind: "back-groove" });
          topPart.grooves.push({ x1: 0, y1: gx1, x2: topPart.w, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
          bottomPart.grooves.push({ x1: 0, y1: gx1, x2: bottomPart.w, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
          const bgLabel = ` · back ${joint.backMode} ${Math.round(joint.grooveWidthMm * 10) / 10}mm @ ${Math.round(gx1)}mm from rear`;
          sideL.note += bgLabel;
          sideR.note += bgLabel;
        } else {
          const yOffG = joint.sideYOffset;
          for (const p of boxBackPlan.panels) {
            const gy1 = clamp(T + p.y0 - yOffG, 0, sideL.h);
            const gy2 = clamp(T + p.y1 - yOffG, gy1, sideL.h);
            if (p.atOuterLeft && gy2 > gy1 + 1) sideL.grooves.push({ x1: gx1, y1: gy1, x2: gx2, y2: gy2, width: joint.grooveWidthMm, kind: "back-groove" });
            if (p.atOuterRight && gy2 > gy1 + 1) sideR.grooves.push({ x1: D - gx2, y1: gy1, x2: D - gx1, y2: gy2, width: joint.grooveWidthMm, kind: "back-groove" });
            const tx1 = clamp(p.x0 + (joint.topOver ? T : 0), 0, topPart.w);
            const tx2 = clamp(p.x1 + (joint.topOver ? T : 0), tx1, topPart.w);
            if (p.atOuterTop && tx2 > tx1 + 1) topPart.grooves.push({ x1: tx1, y1: gx1, x2: tx2, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
            const bx1 = clamp(p.x0 + (joint.bottomOver ? T : 0), 0, bottomPart.w);
            const bx2 = clamp(p.x1 + (joint.bottomOver ? T : 0), bx1, bottomPart.w);
            if (p.atOuterBottom && bx2 > bx1 + 1) bottomPart.grooves.push({ x1: bx1, y1: gx1, x2: bx2, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
          }
          const pNote = ` · partial back ${joint.backMode} (${boxBackPlan.enabledDivisions}/${boxBackPlan.totalDivisions} bays)`;
          sideL.note += pNote;
          sideR.note += pNote;
        }
      }
    }

    // toe kick only under the bottom box — always the DEFAULT plywood
    if (bi === 0 && bKick > 0 && S.kickInNesting !== false && joint.plinthMode === "separate-box") {
      mk({
        panelKey: "kick-front",
        name: "Toe kick front",
        w: Math.max(20, W - 10),
        h: bKick,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        band: { top: true },
        note: "front plinth (W - 10) · 75mm front setback · banding: front",
      });
      mk({
        panelKey: "kick-side",
        name: "Toe kick side",
        w: Math.max(20, cab.depth - 75 - T),
        h: bKick,
        qty: 2,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: "plinth side ((D - 75) - T)",
      });
    }

    if (boxBackPlan.mode !== "none") {
      // per-box back — honors joint.backW / joint.backH (applied, grooved, rabbeted, inset)
      const plyBack = cab.backMaterial === "plywood";
      const backT = plyBack ? T : S.backThk;
      const modeNote =
        joint.backMode === "grooved"
          ? ` · grooved (+${joint.grooveDepthMm}mm dado)`
          : joint.backMode === "rabbeted"
            ? ` · rabbeted (+${joint.grooveDepthMm}mm)`
            : joint.backMode === "inset"
              ? " · inset"
              : "";
      if (boxBackPlan.mode === "full") {
        const backW = joint.backW;
        const backH = joint.backH;
        const rawSheetW = Math.max(200, S.materialSheets?.back?.w ?? S.sheetW ?? 1220);
        const rawSheetH = Math.max(200, S.materialSheets?.back?.h ?? S.sheetH ?? 2440);
        const maxSheetDim = Math.max(2440, rawSheetW, rawSheetH);
        const minSheetDim = Math.max(1220, Math.min(rawSheetW, rawSheetH));
        const fitsSheet =
          Math.max(backW, backH) <= maxSheetDim + 0.01 &&
          Math.min(backW, backH) <= minSheetDim + 0.01;
        const baseNote = plyBack
          ? `box ${bi + 1} back · PLYWOOD ${backT}mm · follows ${cabinetPly.name}${cabinetPly.solid !== true ? " · grain locked" : ""}${modeNote}`
          : `box ${bi + 1} back · follows ${cabinetPly.name}${cabinetPly.solid !== true ? " · grain locked" : ""}${modeNote}`;
        if (!fitsSheet && cab.splitBack !== false) {
          const splitH = (backH > minSheetDim && backW <= maxSheetDim) || backH >= backW;
          const halfA = splitH ? Math.round((backH / 2) * 10) / 10 : Math.round((backW / 2) * 10) / 10;
          const halfB = splitH ? Math.round((backH - halfA) * 10) / 10 : Math.round((backW - halfA) * 10) / 10;
          const jointAt = Math.round(halfA);
          mk({
            name: `Back A${bTag}`,
            w: splitH ? backW : halfA,
            h: splitH ? halfA : backH,
            material: plyBack ? "plywood" : "back",
            thickness: backT,
            matId: cabinetPly.id,
            grain: cabinetPly.solid !== true,
            noRotate: cabinetPly.solid !== true,
            note: `split back (1/2) · joint @ ${jointAt}mm · ${baseNote}`,
          });
          mk({
            name: `Back B${bTag}`,
            w: splitH ? backW : halfB,
            h: splitH ? halfB : backH,
            material: plyBack ? "plywood" : "back",
            thickness: backT,
            matId: cabinetPly.id,
            grain: cabinetPly.solid !== true,
            noRotate: cabinetPly.solid !== true,
            note: `split back (2/2) · joint @ ${jointAt}mm · ${baseNote}`,
          });
        } else {
          mk({
            name: `Back${bTag}`,
            w: backW,
            h: backH,
            material: plyBack ? "plywood" : "back",
            thickness: backT,
            matId: cabinetPly.id,
            grain: cabinetPly.solid !== true,
            noRotate: cabinetPly.solid !== true,
            note: baseNote,
          });
        }
      } else {
        for (const p of boxBackPlan.panels) {
          mk({
            panelKey: `back:${bi}:${p.id}`,
            name: `Back ${p.label}${bTag}`,
            w: p.w,
            h: p.h,
            material: plyBack ? "plywood" : "back",
            thickness: backT,
            matId: cabinetPly.id,
            grain: cabinetPly.solid !== true,
            noRotate: cabinetPly.solid !== true,
            note: plyBack
              ? `box ${bi + 1} partial back ${p.label} (${boxBackPlan.enabledDivisions}/${boxBackPlan.totalDivisions}) · PLYWOOD ${backT}mm · follows ${cabinetPly.name}${cabinetPly.solid !== true ? " · grain locked" : ""}${modeNote}`
              : `box ${bi + 1} partial back ${p.label} (${boxBackPlan.enabledDivisions}/${boxBackPlan.totalDivisions}) · follows ${cabinetPly.name} · ${S.backThk}mm${cabinetPly.solid !== true ? " · grain locked" : ""}${modeNote}`,
          });
        }
      }
    }
    let y0 = 0;
    rows.forEach(({ r, i }, idx) => {
      const lays = columnLayout(cab, r, S);
      const jointBox = joint;
      if (idx > 0) {
        const isQarnawiRow = method.id === QARNAWI_METHOD_ID;
        const cabSRow = isQarnawiRow ? resolveCabinetShelfSettings(cab, S) : null;
        const rowSecW = cabSRow ? Math.max(20, jointBox.insideW - cabSRow.shelfIncrease) : jointBox.insideW;
        const rowSecD = cabSRow ? Math.max(40, jointBox.depthMm - cabSRow.shelfFrontSetback) : jointBox.depthMm;
        mk({
          name: `Row section R${i + 1}/R${i + 2}`,
          w: rowSecW,
          h: rowSecD,
          material: "plywood",
          thickness: T,
          band: methodDefaultBand("splitter", method, { top: true }),
          note: isQarnawiRow && cabSRow
            ? `box ${bi + 1} row divider (shelf size: W − ${cabSRow.shelfIncrease} × D − ${cabSRow.shelfFrontSetback}mm) · banding: front`
            : `box ${bi + 1} row divider · banding: front`,
          ...(isQarnawiRow ? { grain: true } : {}),
          noRotate: true,
        });
      }
      const stackMethod = method;
      const stackOppositeL = stackMethod.structure.dividerOppositeSideL !== false;
      const stackDivDepth = stackMethod.id === QARNAWI_METHOD_ID
        ? Math.max(40, jointBox.depthMm - resolveCabinetShelfSettings(cab, S).shelfFrontSetback)
        : jointBox.depthMm;
      lays.forEach((lay, ci) => {
        if (lay.last) return;
        const dvBand = stackOppositeL ? { left: true } : { right: true };
        const dv = mk({
          name: `Vertical divider R${i + 1}C${ci + 1}${bTag}`,
          w: stackDivDepth,
          h: Math.max(20, r.h - S.dividerDeduct),
          material: "plywood",
          thickness: T,
          band: methodDefaultBand("divider", stackMethod, dvBand),
          note: `${stackMethod.id === QARNAWI_METHOD_ID ? `shelf depth (D − ${resolveCabinetShelfSettings(cab, S).shelfFrontSetback}mm)` : "side depth"} × row − ${S.dividerDeduct}mm · banding: front${stackOppositeL ? " (opposite Side L)" : ""}`,
        });
        lay.divider = dv;
      });
      lays.forEach((lay, ci) => {
        const faceW = lays.length === 1 ? W : columnFaceWidth(cab, lay, S);
        const tag = `${bTag} R${i + 1}${lays.length > 1 ? `C${ci + 1}` : ""}`;
        buildColumn(cab, S, mk, lay, faceW, r.h, y0, tag, {
          L: sideL,
          R: sideR,
          first: lay.first,
          last: lay.last,
          dividerL: ci > 0 ? lays[ci - 1].divider ?? null : null,
          dividerR: lay.divider ?? null,
          rowY: y0,
          fullH,
          suppressDoor: fullDoorCols.has(ci),
          suppressAllDoors: cabDoor ? true : undefined,
          depthMm: jointBox.depthMm,
          sideYOffset: jointBox.sideYOffset,
          topOver: jointBox.topOver,
          centerDividerY: stackMethod.structure.dividerCenterY !== false,
          shortDividerThresholdMm: stackMethod.structure.shortDividerThresholdMm ?? 330,
          dividerRowH: r.h,
          dividerRowY: y0,
          parentTopY: rows.reduce((sum, item) => sum + item.r.h, 0),
        });
      });
      y0 += r.h;
    });

    // Hardware fitting link bores per stacked box
    applyJointFittings(topPart, sideL, "left", "top", joint.topOver, method.fittings.topSide, T, false);
    applyJointFittings(topPart, sideR, "right", "top", joint.topOver, method.fittings.topSide, T, true);
    applyJointFittings(bottomPart, sideL, "left", "bottom", joint.bottomOver, method.fittings.bottomSide, T, false);
    applyJointFittings(bottomPart, sideR, "right", "bottom", joint.bottomOver, method.fittings.bottomSide, T, true);
  });

  // cabinet-level door covering the ENTIRE stack (one long door / door pair)
  if (cabDoor) genCabinetFullDoor(S, mk, cab);
}

function buildColumn(
  cab: Cabinet,
  S: Settings,
  mk: MkFn,
  lay: ColLayout,
  faceW: number,
  rowH: number,
  y0: number,
  tag: string,
  sides: { L: Part; R: Part; first: boolean; last: boolean; dividerL?: Part | null; dividerR?: Part | null; rowY?: number; fullH?: number; suppressDoor?: boolean; suppressAllDoors?: boolean; depthMm?: number; sideYOffset?: number; topOver?: boolean; centerDividerY?: boolean; shortDividerThresholdMm?: number; dividerRowH?: number; dividerRowY?: number; dividerRowHL?: number; dividerRowYL?: number; dividerRowHR?: number; dividerRowYR?: number; isNestedRow?: boolean; parentTopY?: number },
) {
  const T = S.bodyThk;
  const cabS = resolveCabinetShelfSettings(cab, S);
  const col = lay.col;
  const D = sides.depthMm ?? effectiveCarcassDepth(cab, S);
  const ySideOff = sides.sideYOffset ?? 0;
  const topOver = sides.topOver === true;
  const centerDivY = sides.centerDividerY !== false;
  const shortDivThreshold = sides.shortDividerThresholdMm ?? 330;
  const narrowEmpty = isNarrowEmptyCabinet(cab);
  const hasDr = !narrowEmpty && columnHasDrawers(col);
  const rowY = sides.rowY ?? 0;
  const divBaseH = sides.dividerRowH ?? rowH;
  const divBaseY = sides.dividerRowY ?? rowY;
  const divBaseHL = sides.dividerRowHL ?? divBaseH;
  const divBaseYL = sides.dividerRowYL ?? divBaseY;
  const divBaseHR = sides.dividerRowHR ?? divBaseH;
  const divBaseYR = sides.dividerRowYR ?? divBaseY;
  const isNestedRow = sides.isNestedRow === true;
  const outerTopY = sides.parentTopY ?? (y0 + rowH);

  /* ---- column → row split: this column is divided into stacked sub-rows ---- */
  const nested = col.rows ?? [];
  if (nested.length > 0) {
    const total = nested.reduce((a, r) => a + r.h, 0) || 1;
    let sy = y0;
    nested.forEach((sub, si) => {
      const subH = (sub.h / total) * rowH; // normalise to the column opening
      if (si > 0)
        mk({
          panelKey: `subrow:${col.id}:${si}`,
          name: `Sub row divider${tag}.${si}`,
          w: lay.w,
          h: D,
          material: "plywood",
          thickness: T,
          band: { top: true },
          note: "column → row divider · banding: front",
          grain: true,
          noRotate: true,
        });

      const subLays = columnLayoutIn(lay.w, sub.columns, S);
      const subMethod = resolveCabinetMethod(cab, S);
      const subDivDepth = subMethod.id === QARNAWI_METHOD_ID
        ? Math.max(40, D - cabS.shelfFrontSetback)
        : D;
      const subDividers: (Part | null)[] = [];
      subLays.forEach((sl, sci) => {
        if (!sl.last) {
          subDividers[sci] = mk({
            panelKey: `subcol:${col.id}:${si}:${sci}`,
            name: `Sub col divider${tag}.${si + 1}C${sci + 1}`,
            w: subDivDepth,
            h: Math.max(20, subH - S.dividerDeduct),
            material: "plywood",
            thickness: T,
            band: { left: true },
            note: "row → column divider · banding: front (opposite Side L)",
            grain: true,
          });
        } else {
          subDividers[sci] = null;
        }
      });
      const subIsNested = isNestedRow || nested.length > 1;
      subLays.forEach((sl, sci) => {
        const hasNewLeftDiv = sci > 0 && !!subDividers[sci - 1];
        const hasNewRightDiv = !sl.last && !!subDividers[sci];
        const subFaceW = subLays.length === 1 ? lay.w : sl.w + T;
        buildColumn(cab, S, mk, sl, subFaceW, subH, sy, `${tag}.${si + 1}${subLays.length > 1 ? `C${sci + 1}` : ""}`, {
          L: sides.L,
          R: sides.R,
          first: sides.first && sl.first,
          last: sides.last && sl.last,
          dividerL: hasNewLeftDiv ? subDividers[sci - 1] : sides.dividerL,
          dividerR: hasNewRightDiv ? subDividers[sci] : sides.dividerR,
          rowY: sy,
          depthMm: D,
          sideYOffset: ySideOff,
          topOver,
          centerDividerY: centerDivY,
          shortDividerThresholdMm: shortDivThreshold,
          dividerRowH: subH,
          dividerRowY: sy,
          dividerRowHL: hasNewLeftDiv ? subH : divBaseHL,
          dividerRowYL: hasNewLeftDiv ? sy : divBaseYL,
          dividerRowHR: hasNewRightDiv ? subH : divBaseHR,
          dividerRowYR: hasNewRightDiv ? sy : divBaseYR,
          isNestedRow: subIsNested,
          parentTopY: outerTopY,
        });
      });
      sy += subH;
    });
    return;
  }
  /** drill both faces bounding this column: outer side panels and/or inner dividers.
   * Vertical dividers deduct `S.dividerDeduct` (33mm = top + bottom thickness), so
   * they sit centered inside rowH (+divYOff from rowY) and match Side panel L elevations
   * when hole Y subtracts divYOff. When a divider front edge mirrors opposite Side L
   * (`band.left`), both faces place front-referenced holes at the left datum (`D - x`). */
  const drillLeft = (x: number, y: number, dia: number, kind: "shelf" | "slide", forcedY?: number) => {
    const part = sides.first ? sides.L : sides.dividerL;
    if (!part) return;
    const divYOff = !sides.first && centerDivY ? Math.max(0, (divBaseHL - part.h) / 2) : 0;
    const rawY = !sides.first && forcedY !== undefined
      ? forcedY
      : sides.first
        ? y - ySideOff
        : y - divBaseYL - divYOff;
    const flipX = !sides.first && !!part.band.left && !part.band.right;
    const holeX = flipX ? D - x : x;
    const holeDepth = kind === "slide"
      ? resolvePositiveSetting(S.slideHoleDepth, 12)
      : resolvePositiveSetting(S.shelfPinDepth, 12);
    part.holes.push({ x: holeX, y: clamp(rawY, 8, part.h - 8), dia, depth: holeDepth, kind });
    if (kind === "slide") part.drawerSlideFrontEdge = flipX ? "left" : "right";
  };
  const drillRight = (x: number, y: number, dia: number, kind: "shelf" | "slide", forcedY?: number) => {
    const part = sides.last ? sides.R : sides.dividerR;
    if (!part) return;
    const divYOff = !sides.last && centerDivY ? Math.max(0, (divBaseHR - part.h) / 2) : 0;
    const rawY = !sides.last && forcedY !== undefined
      ? forcedY
      : sides.last
        ? y - ySideOff
        : y - divBaseYR - divYOff;
    const flipX = sides.last || (!!part.band.left && !part.band.right);
    const holeX = flipX ? D - x : x;
    const holeDepth = kind === "slide"
      ? resolvePositiveSetting(S.slideHoleDepth, 12)
      : resolvePositiveSetting(S.shelfPinDepth, 12);
    part.holes.push({ x: holeX, y: clamp(rawY, 8, part.h - 8), dia, depth: holeDepth, kind });
    if (kind === "slide") part.drawerSlideFrontEdge = flipX ? "left" : "right";
  };

  /* ---- drawer bank placement ---- */
  const bank = hasDr ? drawerBank(col, rowH, S) : { y: 0, h: 0 };
  const aboveBank = col.drawerAlign !== "top";
  const shelfZoneY = y0 + (aboveBank ? bank.y + bank.h : 0);
  const shelfZoneH = Math.max(0, aboveBank ? rowH - bank.y - bank.h : bank.y);

  /* ---- shelves ---- */
  if (!narrowEmpty && col.shelves > 0 && shelfZoneH > 20) {
    const manual = col.shelfMode === "manual" && (col.shelfPositions?.length ?? 0) > 0;
    const positions: number[] = manual
      ? (col.shelfPositions ?? []).slice(0, col.shelves).map((y) => clamp(y, 4, shelfZoneH - 4))
      : Array.from({ length: col.shelves }, (_, k) => shelfZoneH * (k + 1) / (col.shelves + 1));
    const gap = manual ? 0 : shelfGap(shelfZoneH, col.shelves, cabS);
    mk({
      panelKey: `shelf:${col.id}`,
      name: `Shelf${tag}`,
      w: lay.w - cabS.shelfIncrease,
      h: D - cabS.shelfFrontSetback,
      qty: col.shelves,
      material: "plywood",
      thickness: T,
      band: { top: true },
      note: manual
        ? `manual Y: ${positions.map((y) => Math.round(y)).join(", ")}mm${hasDr ? (aboveBank ? " · above drawers" : " · below drawers") : ""} · banding: front`
        : `gap ~${Math.round(gap)}mm${hasDr ? (aboveBank ? " · above drawers" : " · below drawers") : ""} · banding: front`,
      grain: true,
      noRotate: true,
    });
    const n = Math.max(1, Math.round(cabS.shelfHolesPerSide));
    const leftDivShortCenter =
      !sides.first &&
      !!sides.dividerL &&
      sides.dividerL.h < shortDivThreshold &&
      col.shelves === 1 &&
      !hasDr &&
      col.shelfMode !== "manual";
    const rightDivShortCenter =
      !sides.last &&
      !!sides.dividerR &&
      sides.dividerR.h < shortDivThreshold &&
      col.shelves === 1 &&
      !hasDr &&
      col.shelfMode !== "manual";
    const minShelfY = ySideOff > 0 ? ySideOff + 8 : S.bodyThk + 4;
    const maxShelfY = topOver ? ySideOff + sides.L.h - 8 : ySideOff + sides.L.h - S.bodyThk - 4;
    for (let k = 0; k < col.shelves; k++) {
      const sy = shelfZoneY + positions[k];
      for (let j = 0; j < n; j++) {
        const offsetJ = (j - (n - 1) / 2) * cabS.shelfHoleSpacing;
        const yy = clamp(sy + offsetJ, minShelfY, maxShelfY);
        const yyLeftDiv = leftDivShortCenter && sides.dividerL ? sides.dividerL.h / 2 + offsetJ : undefined;
        const yyRightDiv = rightDivShortCenter && sides.dividerR ? sides.dividerR.h / 2 + offsetJ : undefined;
        [cabS.shelfHoleCenter, D - cabS.shelfHoleCenter].forEach((x) => {
          drillLeft(x, yy, cabS.holeDiameter, "shelf", yyLeftDiv);
          drillRight(x, yy, cabS.holeDiameter, "shelf", yyRightDiv);
        });
      }
    }
  }

  /* ---- splitter above the drawer bank ----
   * Emitted when shelves sit above the drawers, or when the user explicitly asks
   * for a splitter (hidden-drawer workflow: splitter + empty space or shelves).
   */
  if (hasDr && shelfZoneH > 20 && (col.shelves > 0 || col.splitter))
    mk({
      name: `Drawer splitter${tag}`,
      w: lay.w,
      h: D,
      material: "plywood",
      thickness: T,
      band: { top: true },
      note: `${aboveBank ? "separates the drawers from the space above" : "separates the drawers from the space below"} · banding: front`,
      grain: true,
      noRotate: true,
    });

  /* ---- shelves that live above an explicit splitter ---- */
  if (hasDr && col.splitter && (col.splitterShelves ?? 0) > 0 && shelfZoneH > 20) {
    const n = Math.max(1, Math.round(col.splitterShelves ?? 0));
    const manual = col.shelfMode === "manual" && (col.shelfPositions?.length ?? 0) > 0;
    const positions: number[] = manual
      ? (col.shelfPositions ?? []).slice(0, n).map((y) => clamp(y, 4, shelfZoneH - 4))
      : Array.from({ length: n }, (_, k) => shelfZoneH * (k + 1) / (n + 1));
    mk({
      name: `Shelf above splitter${tag}`,
      w: lay.w - cabS.shelfIncrease,
      h: D - cabS.shelfFrontSetback,
      qty: n,
      material: "plywood",
      thickness: T,
      band: { top: true },
      note: manual
        ? `above drawer splitter · manual Y: ${positions.map((y) => Math.round(y)).join(", ")}mm · banding: front`
        : `above the drawer splitter · gap ~${Math.round(shelfGap(shelfZoneH, n, cabS))}mm · banding: front`,
      grain: true,
      noRotate: true,
    });
    const per = Math.max(1, Math.round(cabS.shelfHolesPerSide));
    const minSplitShelfY = ySideOff > 0 ? ySideOff + 8 : S.bodyThk + 4;
    const maxSplitShelfY = topOver ? ySideOff + sides.L.h - 8 : ySideOff + sides.L.h - S.bodyThk - 4;
    for (let k = 0; k < n; k++) {
      const sy = shelfZoneY + positions[k];
      for (let j = 0; j < per; j++) {
        const yy = clamp(sy + (j - (per - 1) / 2) * cabS.shelfHoleSpacing, minSplitShelfY, maxSplitShelfY);
        [cabS.shelfHoleCenter, D - cabS.shelfHoleCenter].forEach((x) => {
          drillLeft(x, yy, cabS.holeDiameter, "shelf");
          drillRight(x, yy, cabS.holeDiameter, "shelf");
        });
      }
    }
  }

  /* ---- hidden drawer inner box (open top & bottom: any count, height, depth; width = W - dividerDeduct - 100) ---- */
  const hBox = narrowEmpty
    ? {
        enabled: false,
        mode: "off" as const,
        count: 0,
        boxW: 0,
        boxH: 0,
        boxD: 0,
        sideInset: 50,
        isKitchen: false,
        slideDepthCm: 0,
        holeOverrides: undefined as KitchenHoleOverrides | undefined,
        effectiveSettings: S,
        effectiveDrawers: [] as DrawerSpec[],
      }
    : resolveHiddenDrawerBox(col, cab, S, rowH);
  let innerBoxL: Part | null = null;
  let innerBoxR: Part | null = null;
  if (hBox.enabled) {
    const { boxW: innerBoxW, boxH: innerBoxH, boxD: innerBoxD, count: boxCount } = hBox;
    const boxNote = `inner box (${boxCount} hidden drawer${boxCount > 1 ? "s" : ""} · no top/bottom) · outer box width ${Math.round(innerBoxW)}mm (W − ${S.dividerDeduct} − 100) · ${Math.round(innerBoxH)}×${Math.round(innerBoxD)}mm`;
    innerBoxL = mk({
      panelKey: `hidden-box-L:${col.id}`,
      name: `Hidden drawer box side L${tag}`,
      w: innerBoxD,
      h: innerBoxH,
      material: "plywood",
      thickness: T,
      band: { right: true },
      note: boxNote,
    });
    innerBoxR = mk({
      panelKey: `hidden-box-R:${col.id}`,
      name: `Hidden drawer box side R${tag}`,
      w: innerBoxD,
      h: innerBoxH,
      material: "plywood",
      thickness: T,
      band: { left: true },
      note: boxNote,
    });
    const auxNote = `hidden drawer box aux strip (120×${Math.round(innerBoxH)}mm · ${boxCount} drawer${boxCount > 1 ? "s" : ""})`;
    for (let k = 1; k <= 2; k++) {
      mk({
        panelKey: `hidden-box-aux-${k}:${col.id}`,
        name: `Hidden drawer box aux strip ${k}${tag}`,
        w: 120,
        h: innerBoxH,
        material: "plywood",
        thickness: T,
        band: {},
        note: auxNote,
      });
    }
  }

  /* ---- drawers (manual column drawers OR auto-generated hidden drawer box drawers) ---- */
  const activeDrawers: DrawerSpec[] = hBox.enabled
    ? hBox.effectiveDrawers
    : hasDr
      ? col.drawers
      : [];
  if (activeDrawers.length > 0) {
    const minDrawerY = Math.max(12, ySideOff + 8);
    const maxDrawerY = ySideOff + sides.L.h - 12;
    const effectiveIsKitchen = hBox.enabled ? hBox.isKitchen : cab.isKitchen;
    const boxBaseSettings = hBox.enabled ? hBox.effectiveSettings : S;
    const boxHoleOverrides = hBox.enabled ? hBox.holeOverrides : undefined;
    const effectiveCabWForDrawers = hBox.enabled ? hBox.boxW + S.drawerBoxFrontDeduct : cab.width;
    const effectiveLayWForDrawers = hBox.enabled ? hBox.boxW : lay.w;
    activeDrawers.forEach((dr0, i) => {
      // Drawers mounted INSIDE a Hidden Drawer Box are treated as normal non-hidden drawers
      // (no double deduction and no MDF fronts generated by default), while still supporting
      // independent Standard vs Kitchen drawer rules.
      const dr = hBox.enabled
        ? { ...dr0, hidden: false, frontMdf: false }
        : dr0;
      const drawerSettings = drawerSettingsFor(dr, boxBaseSettings, effectiveIsKitchen, cab);
      const pattern = resolveSlidePatternX(dr, effectiveIsKitchen, drawerSettings, cab);
      const localHoleY = effectiveDrawerHoleY(dr, activeDrawers, effectiveIsKitchen, i, boxBaseSettings, cab, boxHoleOverrides);
      const y = clamp(y0 + bank.y + localHoleY, minDrawerY, maxDrawerY);
      if (innerBoxL && innerBoxR) {
        const yBox = clamp(localHoleY, 8, hBox.boxH - 8);
        pattern.forEach((p) => {
          const xInner = clamp(hBox.boxD - p, 8, hBox.boxD - 8);
          const innerSlideDepth = resolvePositiveSetting(drawerSettings.slideHoleDepth, 12);
          innerBoxL!.holes.push({ x: xInner, y: yBox, dia: drawerSettings.slideHoleDiameter, depth: innerSlideDepth, kind: "slide" });
          innerBoxR!.holes.push({ x: hBox.boxD - xInner, y: yBox, dia: drawerSettings.slideHoleDiameter, depth: innerSlideDepth, kind: "slide" });
        });
        innerBoxL.drawerSlideFrontEdge = "right";
        innerBoxR.drawerSlideFrontEdge = "left";
      } else {
        pattern.forEach((p) => {
          const xL = D - p; // measured from the front edge
          drillLeft(xL, y, drawerSettings.slideHoleDiameter, "slide");
          drillRight(xL, y, drawerSettings.slideHoleDiameter, "slide");
        });
      }
      if (effectiveIsKitchen) genKitchenDrawer(drawerSettings, mk, dr, hBox.enabled ? hBox.boxW : faceW, tag, i, cab);
      else genStandardDrawer(drawerSettings, mk, dr, hBox.enabled ? hBox.boxW : faceW, tag, i, effectiveCabWForDrawers, effectiveLayWForDrawers, cab);
    });
  }

  /* ---- sub-sections: everything a column can hold EXCEPT a door ---- */
  const subs = narrowEmpty ? [] : (col.sub ?? []);
  if (subs.length > 0) {
    const subH = rowH / subs.length;
    const minSubDrawerY = Math.max(12, ySideOff + 8);
    const maxSubDrawerY = ySideOff + sides.L.h - 12;
    subs.forEach((sub, si) => {
      const stag = `${tag}.${si + 1}`;
      if (sub.drawers.length > 0) {
        // slide holes for sub-section drawers — previously MISSING entirely
        // (the drawer boxes were cut, but no slide-mounting holes were drilled)
        const subBank = drawerBank(sub, subH, S);
        sub.drawers.forEach((dr, di) => {
          const d2 = dr;
          const drawerSettings = drawerSettingsFor(d2, S, cab.isKitchen, cab);
          const pattern = resolveSlidePatternX(d2, cab.isKitchen, drawerSettings, cab);
          const ySub = clamp(y0 + si * subH + subBank.y + effectiveDrawerHoleY(d2, sub.drawers, cab.isKitchen, di, S, cab), minSubDrawerY, maxSubDrawerY);
          pattern.forEach((p) => {
            const xL = D - p; // measured from the front edge
            drillLeft(xL, ySub, drawerSettings.slideHoleDiameter, "slide");
            drillRight(xL, ySub, drawerSettings.slideHoleDiameter, "slide");
          });
          if (cab.isKitchen) genKitchenDrawer(drawerSettings, mk, d2, lay.w, stag, di, cab);
          else genStandardDrawer(drawerSettings, mk, d2, lay.w, stag, di, undefined, undefined, cab);
        });
      } else if (sub.fixed) {
        mk({
          name: `Fixed panel${stag}`,
          w: lay.w - 2 * S.doorGap,
          h: subH - S.doorGap,
          material: "mdf",
          thickness: S.mdfThk,
          band: { ...ALL_FRONT_BAND },
          grain: false,
          note: mdfBanded(S) ? "sub-section MDF oak · banding: LWLW" : "sub-section MDF white · banding: LWLW",
        });
      } else if (sub.shelves > 0) {
        const subManual = sub.shelfMode === "manual" && (sub.shelfPositions?.length ?? 0) > 0;
        const subPositions: number[] = subManual
          ? (sub.shelfPositions ?? []).slice(0, sub.shelves).map((y) => clamp(y, 4, Math.max(4, subH - 4)))
          : Array.from({ length: sub.shelves }, (_, k) => (subH * (k + 1)) / (sub.shelves + 1));
        mk({
          name: `Shelf${stag}`,
          w: lay.w - cabS.shelfIncrease,
          h: D - cabS.shelfFrontSetback,
          qty: sub.shelves,
          material: "plywood",
          thickness: T,
          band: { top: true },
          grain: true,
          noRotate: true,
          note: subManual
            ? `sub-section shelf · manual Y: ${subPositions.map((y) => Math.round(y)).join(", ")}mm · banding: front`
            : "sub-section shelf · banding: front",
        });
        const perSub = Math.max(1, Math.round(cabS.shelfHolesPerSide));
        const minSubShelfY = ySideOff > 0 ? ySideOff + 8 : S.bodyThk + 4;
        const maxSubShelfY = topOver ? ySideOff + sides.L.h - 8 : ySideOff + sides.L.h - S.bodyThk - 4;
        const subBaseY = y0 + si * subH;
        for (let k = 0; k < sub.shelves; k++) {
          const sy = subBaseY + subPositions[k];
          for (let j = 0; j < perSub; j++) {
            const yy = clamp(sy + (j - (perSub - 1) / 2) * cabS.shelfHoleSpacing, minSubShelfY, maxSubShelfY);
            [cabS.shelfHoleCenter, D - cabS.shelfHoleCenter].forEach((x) => {
              drillLeft(x, yy, cabS.holeDiameter, "shelf");
              drillRight(x, yy, cabS.holeDiameter, "shelf");
            });
          }
        }
      }
      // sub-section divider (except after the last one)
      if (si < subs.length - 1)
        mk({
          name: `Sub divider${stag}`,
          w: lay.w,
          h: D,
          material: "plywood",
          thickness: T,
          band: { top: true },
          note: "sub-section divider · banding: front",
          noRotate: true,
        });
    });
  }

  /* ---- door ----
   * A column with hidden (inner) drawers still gets its own MDF door: the hidden fronts
   * are inlaid inside the carcass and the MDF door closes over the whole opening.
   * Sub-sections never carry their own door.
   */
  const allHidden = hBox.enabled || (hasDr && col.drawers.every((d) => d.hidden));
  // Suppress this door if another row/box has a full-height door in the same
  // column index — the full door spans the whole carcass, so per-row doors in
  // that column would otherwise duplicate it (one door per box).
  const suppressed = sides.suppressAllDoors === true || (!!sides.suppressDoor && col.door && !col.door.full);
  if (col.door && !col.fixed && (!hasDr || allHidden) && !suppressed)
    genDoor(S, mk, col.door, faceW, col.door.full && sides.fullH ? sides.fullH : rowH, tag, col.id, {
      cab,
      doorStartY: col.door.full ? 0 : y0,
      spanH: col.door.full && sides.fullH ? sides.fullH : rowH,
      col,
      isFullSpan: !!col.door.full,
    });

  // NOTE: hinge hardware produces NO holes in the plywood side panels — the
  // universal 35mm hinge cup is bored in the DOOR part itself (see genDoor).

  /* ---- fixed panel ---- */
  if (col.fixed)
    mk({
      name: `Fixed panel${tag}`,
      w: faceW - 2 * S.doorGap,
      h: rowH - S.doorGap,
      material: "mdf",
      thickness: S.mdfThk,
      band: { ...ALL_FRONT_BAND },
      grain: false,
      note: mdfBanded(S) ? "MDF oak · banding: LWLW" : "MDF white · banding: LWLW",
    });

  /* ---- decorative MDF back panel (niche back) ----
   * A real MDF part mounted INSIDE the carcass just in front of the veneer back —
   * e.g. a feature/slat panel behind an open vanity niche with a drawer in front.
   * Drawer slide depths are measured from the FRONT edge, so drawers in front of
   * it keep working unchanged.
   */
  if (col.mdfBack) {
    const thk = Math.max(6, col.mdfBackThk || S.mdfThk);
    mk({
      name: `MDF back panel${tag}`,
      w: faceW,
      h: rowH,
      material: "mdf",
      thickness: thk,
      band: {},
      grain: false,
      note: `niche back · ${thk}mm · mounted in front of the back panel (no banding)`,
    });
  }

  /* ---- hanging rail ---- */
  const rail = narrowEmpty ? "off" : (col.rail ?? "off");

  /* ---- hanging rail bracket pilot holes ----
   * Centered (part.w / 2) on both left & right faces (outer sides or inner
   * vertical dividers), with two holes per rail at configurable top offsets
   * (default 70mm and 102mm) and marking depth (default 1mm).
   *   · Outer side panels (both عزات and محمد القرناوي): measured from the
   *     OUTER top of the cabinet box (part.h + (topOver ? T : 0) - offset).
   *   · Inner vertical dividers: measured from the TOP edge of the divider
   *     panel itself (part.h - offset).
   * Uses dedicated kind: "rail" so ATC CNC toolpaths preserve exact 1mm depth
   * instead of overriding to 12mm shelf-pin depth. DXF still routes "rail"
   * holes to the SHELF_HOLES layer. */
  if (rail !== "off") {
    const railDia = cabS.railHoleDiameter ?? S.railHoleDiameter ?? 4;
    const offset1 = Math.max(8, cabS.railHoleTopOffset1 ?? S.railHoleTopOffset1 ?? 70);
    const offset2 = Math.max(8, cabS.railHoleTopOffset2 ?? S.railHoleTopOffset2 ?? 102);
    const railDepth = clamp(cabS.railHoleDepth ?? S.railHoleDepth ?? 1, 0.5, Math.max(0.5, T));
    const railSpacing = Math.abs(offset2 - offset1);

    const addRailHoles = (
      part: Part | null | undefined,
      isOuter: boolean,
      ownerRowH: number,
      ownerRowY: number,
    ) => {
      if (!part) return;
      const cx = part.w / 2;
      const minY = 8;
      const maxY = Math.max(8, part.h - 8);
      const sectionTopY = y0 + rowH;
      const belowParentTop = (isNestedRow || sides.parentTopY !== undefined) && sectionTopY < outerTopY - 0.5;
      const divYOff = !isOuter && centerDivY ? Math.max(0, (ownerRowH - part.h) / 2) : 0;
      const yOff = isOuter ? ySideOff : ownerRowY + divYOff;
      // Outer side panels on top-level/top-edge openings measure from the outer cabinet top.
      // Dividers and nested sub-rows below a horizontal divider measure from their owning top edge.
      const topRef = isOuter
        ? belowParentTop
          ? clamp(sectionTopY - ySideOff, minY, maxY)
          : part.h + (topOver ? T : 0)
        : belowParentTop
          ? clamp(sectionTopY - yOff, minY, part.h)
          : part.h;
      const ys = [
        clamp(topRef - offset1, minY, maxY),
        clamp(topRef - offset2, minY, maxY),
      ];
      if (rail === "double") {
        const dbl2 = Math.min(S.railDouble2, Math.max(0, rowH));
        ys.push(clamp(y0 + dbl2 - yOff, minY, maxY));
        if (railSpacing > 0.01) {
          ys.push(clamp(y0 + dbl2 - railSpacing - yOff, minY, maxY));
        }
      }
      const seen = new Set<string>();
      for (const rawY of ys) {
        const yy = Math.round(rawY * 100) / 100;
        const key = `${Math.round(cx * 100)}:${yy}`;
        if (seen.has(key)) continue;
        seen.add(key);
        part.holes.push({ x: cx, y: yy, dia: railDia, depth: railDepth, kind: "rail" });
      }
    };

    addRailHoles(sides.first ? sides.L : sides.dividerL, sides.first, divBaseHL, divBaseYL);
    addRailHoles(sides.last ? sides.R : sides.dividerR, sides.last, divBaseHR, divBaseYR);
  }

  /* ---- shelves above the hanging rail (real shelf parts + pin holes) ----
   * AUTO mode (default): the FIRST shelf goes right above the rail — at the
   * railShelfGap offset (60mm default) — and extra shelves fill the remaining
   * space only when it is big enough to keep railShelfMinGap (250mm default)
   * between the rest. MANUAL mode: exact Y positions from the section bottom
   * via shelfPositions (one per shelf). */
  if (rail !== "off" && col.railShelf) {
    const ys = railShelfYs(col, cabS, rowH);
    if (ys.length > 0) {
      const mode = col.railShelfMode ?? "auto";
      mk({
        name: `Shelf above rail${tag}`,
        w: lay.w - cabS.shelfIncrease,
        h: D - cabS.shelfFrontSetback,
        qty: ys.length,
        material: "plywood",
        thickness: T,
        band: { top: true },
        note:
          mode === "manual"
            ? `above ${rail} rail · manual Y: ${ys.map((y) => Math.round(y)).join(", ")}mm · banding: front`
            : `above ${rail} rail · auto ${ys.length} shelf${ys.length > 1 ? "s" : ""} (first @ rail +${Math.round(Math.max(10, Math.min(150, cabS.railShelfGap || 60)))}mm, rest ≥ ${Math.max(50, cabS.railShelfMinGap || 250)}mm) · banding: front`,
        grain: true,
        noRotate: true,
      });
      const n = Math.max(1, Math.round(cabS.shelfHolesPerSide));
      const minRailShelfY = ySideOff > 0 ? ySideOff + 8 : S.bodyThk + 4;
      const maxRailShelfY = Math.min(
        y0 + rowH - S.bodyThk - 4,
        topOver ? ySideOff + sides.L.h - 8 : ySideOff + sides.L.h - S.bodyThk - 4,
      );
      for (const y of ys) {
        for (let j = 0; j < n; j++) {
          const yy = clamp(y0 + y + (j - (n - 1) / 2) * cabS.shelfHoleSpacing, Math.max(y0 + 4, minRailShelfY), maxRailShelfY);
          [cabS.shelfHoleCenter, D - cabS.shelfHoleCenter].forEach((x) => {
            drillLeft(x, yy, cabS.holeDiameter, "shelf");
            drillRight(x, yy, cabS.holeDiameter, "shelf");
          });
        }
      }
    }
  }
}

/**
 * Y positions (mm from the SECTION BOTTOM) of the shelves above a hanging rail
 * (rule D). Shared by the part generator, the 2D front view and the 3D scene
 * so previews always match the cut list.
 *  · manual — exact `shelfPositions` (clamped into the space above the rail)
 *  · auto   — the FIRST shelf goes right above the rail at the railShelfGap
 *    offset (60mm default) WITH its pin holes, then extra shelves are added
 *    only when the REMAINING space is big enough to keep railShelfMinGap
 *    (250mm default) between them. The leftovers spread evenly, so every gap
 *    except the fixed 60mm one still respects the minimum.
 */
/**
 * Effective hanging rail height (mm from the division/section bottom),
 * clamped so the rail never exceeds the division height (`rowH`).
 */
export function effectiveRailHeight(col: ColumnSpec, S: Settings, rowH: number): number {
  const rail = col.rail ?? "off";
  const maxH = Math.max(0, Number.isFinite(rowH) ? rowH : 0);
  const raw =
    col.railHeight ??
    (rail === "suits" ? S.railSuitsH : rail === "dresses" ? S.railDressesH : S.railDouble1);
  return Math.max(0, Math.min(raw, maxH));
}

/**
 * Effective hanging rail heights for single (`suits`/`dresses`) or `double` rails,
 * both clamped to the division height (`rowH`).
 */
export function effectiveRailHeights(
  col: ColumnSpec,
  S: Settings,
  rowH: number,
): { primary: number; secondary: number | null } {
  const rail = col.rail ?? "off";
  if (rail === "off") return { primary: 0, secondary: null };
  const maxH = Math.max(0, Number.isFinite(rowH) ? rowH : 0);
  const primary = effectiveRailHeight(col, S, maxH);
  const secondary = rail === "double" ? Math.max(0, Math.min(S.railDouble2, maxH)) : null;
  return { primary, secondary };
}

export function railShelfYs(col: ColumnSpec, S: Settings, rowH: number): number[] {
  const rail = col.rail ?? "off";
  if (rail === "off" || !col.railShelf) return [];
  const rh = effectiveRailHeight(col, S, rowH);
  const space = Math.max(0, rowH - rh);
  if (space < 20) return [];
  const lo = rh + 10;
  const hi = Math.max(lo, rowH - 10);
  if ((col.railShelfMode ?? "auto") === "manual" && (col.shelfPositions?.length ?? 0) > 0) {
    const count = Math.max(1, Math.round(col.railShelfCount ?? (col.shelfPositions?.length ?? 1)));
    return (col.shelfPositions ?? []).slice(0, count).map((y) => clamp(y, lo, hi));
  }
  // 60mm-first rule: pin the first shelf just above the rail, then fill the
  // rest only if the space is big enough for the minimum gap
  const firstGap = Math.max(10, Math.min(150, S.railShelfGap || 60));
  if (space < firstGap + 40) return [];
  const firstY = Math.min(rh + firstGap, hi);
  const rest = Math.max(0, rowH - firstY);
  const minGap = Math.max(50, S.railShelfMinGap || 250);
  // gaps needed between firstY and the section top: k shelves → k+1 gaps
  let extras = Math.max(0, Math.floor(rest / minGap) - 1);
  if (extras === 0 && rest >= minGap * 1.5) extras = 1;
  const n = 1 + extras;
  if (n === 1) return [firstY];
  // extras spread evenly over the remaining height (first shelf stays pinned)
  return Array.from({ length: n }, (_, k) => (k === 0 ? firstY : firstY + (rest * k) / n));
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

export interface ResolvedHiddenDrawerBox {
  enabled: boolean;
  mode: "off" | "2" | "3" | "4" | "5" | "custom";
  count: number;
  boxW: number;
  boxH: number;
  boxD: number;
  sideInset: number;
  isKitchen: boolean;
  slideDepthCm: number;
  holeOverrides?: KitchenHoleOverrides;
  effectiveSettings: Settings;
  effectiveDrawers: DrawerSpec[];
}

/**
 * Single source of truth for the optional open-top/open-bottom hidden drawer inner box.
 * Supports "2" (500×470), "3" (750×470), "4" (1000×470), and "5" (1250×470) presets
 * (+250mm height per drawer) plus arbitrary custom count, height, and depth.
 * Works both on standard wardrobe cabinets and kitchen cabinets (independent Standard / Kitchen rule toggle).
 * Outer box width stays strictly `cab.width - dividerDeduct - 100`.
 */
export function resolveHiddenDrawerBox(
  col: ColumnSpec,
  cab: Pick<Cabinet, "width" | "depth" | "isKitchen">,
  S: Settings,
  rowH?: number,
): ResolvedHiddenDrawerBox {
  const mode = col.hiddenDrawerBox ?? "off";
  if (mode === "off") {
    return {
      enabled: false,
      mode: "off",
      count: 0,
      boxW: 0,
      boxH: 0,
      boxD: 0,
      sideInset: 50,
      isKitchen: false,
      slideDepthCm: 0,
      holeOverrides: undefined,
      effectiveSettings: S,
      effectiveDrawers: [],
    };
  }
  const presetCount =
    mode === "5" ? 5 :
    mode === "4" ? 4 :
    mode === "3" ? 3 : 2;
  const count = mode === "custom"
    ? Math.max(1, Math.min(12, Math.round(col.hiddenDrawerBoxCount ?? presetCount)))
    : presetCount;
  const defaultH =
    mode === "5" ? 1250 :
    mode === "4" ? 1000 :
    mode === "3" ? 750 :
    mode === "2" ? 500 :
    Math.max(180, count * 250);
  const rawH = mode === "custom" ? (col.hiddenDrawerBoxHeight ?? defaultH) : defaultH;
  const maxAllowedH = rowH && rowH > 120 ? Math.max(120, Math.round(rowH)) : 2400;
  const boxH = Math.max(120, Math.min(maxAllowedH, Math.round(rawH)));
  const maxAllowedD = Math.max(120, Math.round(cab.depth || 470));
  const rawD = mode === "custom" ? (col.hiddenDrawerBoxDepth ?? 470) : 470;
  const boxD = Math.max(120, Math.min(maxAllowedD, Math.round(rawD)));
  const boxW = Math.max(S.drawerBoxMinWidth, Math.round(cab.width - S.dividerDeduct - 100));
  const sideInset = Math.max(0, Math.round((cab.width - S.dividerDeduct - boxW) / 2));

  const isKitchen = col.hiddenDrawerBoxKitchen ?? false;
  const autoSlideCm = Math.max(20, Math.round((boxD - 20) / 50) * 5);
  const overrideSlideCm =
    typeof col.hiddenDrawerBoxSlideDepthCm === "number" &&
    Number.isFinite(col.hiddenDrawerBoxSlideDepthCm) &&
    col.hiddenDrawerBoxSlideDepthCm > 0
      ? Math.round(col.hiddenDrawerBoxSlideDepthCm)
      : undefined;
  const slideCm = overrideSlideCm ?? autoSlideCm;

  const hasYOverride = typeof col.hiddenDrawerBoxYOffset === "number" && Number.isFinite(col.hiddenDrawerBoxYOffset);
  const hasLastOverride = typeof col.hiddenDrawerBoxLastOffset === "number" && Number.isFinite(col.hiddenDrawerBoxLastOffset);
  const holeOverrides: KitchenHoleOverrides | undefined =
    hasYOverride || hasLastOverride
      ? {
          ...(hasYOverride ? { kitchenHoleYStart: col.hiddenDrawerBoxYOffset } : {}),
          ...(hasLastOverride ? { kitchenHoleLastOffset: col.hiddenDrawerBoxLastOffset } : {}),
        }
      : undefined;
  const effectiveSettings: Settings =
    holeOverrides
      ? {
          ...S,
          ...(hasYOverride ? { kitchenHoleYStart: col.hiddenDrawerBoxYOffset } : {}),
          ...(hasLastOverride ? { kitchenHoleLastOffset: col.hiddenDrawerBoxLastOffset } : {}),
        }
      : S;

  const lastFlags = col.hiddenDrawerBoxLastFlags;
  const effectiveDrawers: DrawerSpec[] = col.drawers.length > 0
    ? col.drawers.map((d, idx) => ({
        ...d,
        hidden: false,
        frontMdf: false,
        ...(overrideSlideCm ? { slideDepthCm: overrideSlideCm } : {}),
        ...(lastFlags && typeof lastFlags[idx] === "boolean" ? { isLastDrawer: lastFlags[idx] } : {}),
      }))
    : Array.from({ length: count }, (_, idx) => {
        const base = Math.floor(boxH / count);
        const rem = boxH - base * count;
        const explicitLast = lastFlags && typeof lastFlags[idx] === "boolean" ? lastFlags[idx] : undefined;
        return {
          id: `hidden-box-${col.id}-${idx}`,
          frontHeight: base + (idx < rem ? 1 : 0),
          hidden: false,
          frontMdf: false,
          slideDepthCm: slideCm,
          ...(explicitLast !== undefined ? { isLastDrawer: explicitLast } : {}),
        };
      });

  return {
    enabled: true,
    mode,
    count,
    boxW,
    boxH,
    boxD,
    sideInset,
    isKitchen,
    slideDepthCm: slideCm,
    holeOverrides,
    effectiveSettings,
    effectiveDrawers,
  };
}

/* ---- standard drawer ---- */
/* hidden-drawer front rules are configurable (57 new rule / 90 legacy, inlay 50mm) */

function genStandardDrawer(
  S: Settings,
  mk: MkFn,
  dr: DrawerSpec,
  faceW: number,
  tag: string,
  i: number,
  cabOuterW?: number,
  sectionW?: number,
  cab?: Cabinet,
) {
  const drawerSettings = drawerSettingsFor(dr, S, false, cab);
  const { boxD, sideH, fbH, slideMm, backDeduct } = drawerBoxDims(faceW, dr, drawerSettings, cab);
  const dt = drawerSettings.drawerThk;
  const label = dr.hidden ? "Hidden drawer" : "Drawer";
  const secW = sectionW ?? faceW;
  const outerW = cabOuterW ?? faceW;

  // ---- front (MDF) ----
  // No MDF front is generated for ANY drawer unless the user enables "Front MDF".
  if (dr.frontMdf) {
    if (dr.hidden) {
      // inlaid inside the carcass: width = section width − hiddenFrontDeduct
      mk({
        name: `${label} front${tag} #${i + 1}`,
        w: Math.max(60, secW - drawerSettings.hiddenFrontDeduct),
        h: dr.frontHeight - S.doorGap,
        material: "mdf",
        thickness: S.mdfThk,
        band: { ...ALL_FRONT_BAND },
        grain: false,
        note: `inlaid ${drawerSettings.hiddenFrontInset}mm inside · section width − ${drawerSettings.hiddenFrontDeduct} · ${mdfBanded(S) ? "MDF oak" : "MDF white"} · banding: LWLW`,
      });
    } else {
      // visible front sits ON the overlay plane (flush with doors)
      mk({
        name: `${label} front${tag} #${i + 1}`,
        w: faceW - 2 * S.doorGap,
        h: dr.frontHeight - S.doorGap,
        material: "mdf",
        thickness: S.mdfThk,
        band: { ...ALL_FRONT_BAND },
        grain: false,
        note: `overlay front · ${slideMm}mm slide · ${mdfBanded(S) ? "MDF oak" : "MDF white"} · banding: LWLW`,
      });
    }
  }

  // box sides (left + right plywood sliders) — both محمد القرناوي and عزات ابو رياش default to boxD (slideLength − depthFix).
  // Bottom groove runs strictly +6 mm longer than the CUT side length (+3 mm past each end).
  // محمد القرناوي normal drawers use a 5.85mm groove width and +3.5mm overhang/end (+7mm total).
  const cabMethod = cab ? resolveCabinetMethod(cab, S) : null;
  const isQarnawi = cabMethod?.id === QARNAWI_METHOD_ID;
  const sideMode = drawerSettings.drawerSideLengthMode ?? "auto";
  const sideExtraMm = typeof drawerSettings.drawerSideExtraLengthMm === "number" && Number.isFinite(drawerSettings.drawerSideExtraLengthMm)
    ? drawerSettings.drawerSideExtraLengthMm
    : 25;
  const usesSlidePlusExtra = sideMode === "slidePlusExtra";
  const sideLen = usesSlidePlusExtra ? Math.max(40, slideMm + sideExtraMm) : boxD;
  const grooveW = isQarnawi ? 5.85 : drawerSettings.grooveWidth;
  const rawOverhang = drawerSettings.drawerGrooveOverhangMm;
  const slideOverhangMm = isQarnawi && (rawOverhang == null || rawOverhang === 3)
    ? 3.5
    : resolveNonNegSetting(rawOverhang, isQarnawi ? 3.5 : 3);
  const grooveLen = sideLen + 2 * slideOverhangMm;
  const gInset = -slideOverhangMm;
  const side = mk({
    name: `${label} side${tag} #${i + 1}`,
    w: sideLen,
    h: sideH,
    drawerSlideLengthMm: sideLen,
    drawerSlideAxis: "x",
    drawerSlideGrooveOverhangMm: slideOverhangMm,
    qty: 2,
    material: "plywood",
    thickness: dt,
    band: { top: true },
    note: `groove ${grooveW}mm × ${Math.round(grooveLen)}mm (slider ${Math.round(sideLen)}mm${usesSlidePlusExtra ? ` · slide+${sideExtraMm}` : ""} + ${2 * slideOverhangMm}mm) · overhang +${slideOverhangMm}mm/end @ ${drawerSettings.grooveFromBottom}mm from bottom`,
  });
  // rectangle pocket: (sideLen + 2*overhang) × grooveW, extending overhang past each end
  const gy = drawerSettings.grooveFromBottom;
  side.grooves.push({ x1: gInset, y1: gy, x2: gInset + grooveLen, y2: gy + grooveW, width: grooveW });

  // plywood box front/back = cabinet OUTER width − 33 − 49 (− 50 more when hidden)
  const fbW = Math.max(drawerSettings.drawerBoxMinWidth, outerW - drawerSettings.drawerBoxFrontDeduct - backDeduct - (dr.hidden ? drawerSettings.drawerBoxHiddenExtra : 0));
  const back = mk({
    name: `${label} box back${tag} #${i + 1}`,
    w: fbW,
    h: fbH,
    material: "plywood",
    thickness: dt,
    note: `outer width − ${drawerSettings.drawerBoxFrontDeduct} − ${backDeduct}${dr.hidden ? ` − ${drawerSettings.drawerBoxHiddenExtra} (hidden)` : ""}`,
  });
  // corner connector blind holes (محمد: Ø6mm × 12mm deep @ 7mm inset; default: 6mm × 10mm deep)
  const rawCornerDepth = drawerSettings.drawerCornerHoleDepth;
  const cornerHoleDepth = Math.min(
    dt,
    isQarnawi && (rawCornerDepth == null || rawCornerDepth === 10)
      ? 12
      : resolvePositiveSetting(rawCornerDepth, isQarnawi ? 12 : 10),
  );
  back.holes.push({ x: drawerSettings.drawerCornerHoleOffset, y: drawerSettings.drawerCornerHoleOffset, dia: drawerSettings.drawerCornerHoleDiameter, depth: cornerHoleDepth, kind: "fitting" });
  back.holes.push({ x: fbW - drawerSettings.drawerCornerHoleOffset, y: drawerSettings.drawerCornerHoleOffset, dia: drawerSettings.drawerCornerHoleDiameter, depth: cornerHoleDepth, kind: "fitting" });
  mk({
    name: `${label} box front${tag} #${i + 1}`,
    w: fbW,
    h: fbH,
    material: "plywood",
    thickness: dt,
    note: `outer width − ${drawerSettings.drawerBoxFrontDeduct} − ${backDeduct}${dr.hidden ? ` − ${drawerSettings.drawerBoxHiddenExtra} (hidden)` : ""}`,
  });
  // drawer bottom = veneer that FOLLOWS the cabinet's plywood material (an oak
  // cabinet gets oak drawer bottoms, a white cabinet white ones) — exactly
  // like the cabinet back panel, so nesting groups and 3D color match.
  const cabinetPly = cab ? plyMaterialOf(S, cab) : plyMaterialById(S, null);
  const botW = fbW + drawerSettings.drawerBottomWidthExtra;
  mk({
    name: `${label} bottom${tag} #${i + 1}`,
    w: botW,
    h: sideLen,
    material: "back",
    thickness: drawerSettings.drawerBottomThk,
    matId: cabinetPly.id,
    grain: cabinetPly.solid !== true,
    note: `veneer drawer bottom · follows ${cabinetPly.name}${cabinetPly.solid !== true ? " · grain locked" : ""}`,
  });
}

/* ---- kitchen drawer ---- */
function genKitchenDrawer(
  S: Settings,
  mk: MkFn,
  dr: DrawerSpec,
  faceW: number,
  tag: string,
  i: number,
  cab?: Cabinet,
) {
  const drawerSettings = drawerSettingsFor(dr, S, true, cab);
  const hiddenDeduct = kitchenHiddenDeductMm(dr, drawerSettings);
  const hiddenModeLabel = dr.hidden
    ? dr.hiddenDeductMode === "half"
      ? `HALF HIDDEN −${hiddenDeduct}mm`
      : `FULL HIDDEN −${hiddenDeduct}mm`
    : "";
  const label = dr.hidden
    ? dr.hiddenDeductMode === "half"
      ? "Half hidden kitchen drawer"
      : "Full hidden kitchen drawer"
    : "Kitchen drawer";
  const slideCm = Math.round(dr.slideDepthCm ?? KITCHEN_SLIDE_CM);
  // MDF front only when the user explicitly enables it
  if (dr.frontMdf)
    mk({
      name: `${label} front${tag} #${i + 1}`,
      w: faceW - 2 * S.doorGap,
      h: dr.frontHeight - S.doorGap,
      material: "mdf",
      thickness: S.mdfThk,
      band: { ...ALL_FRONT_BAND },
      grain: false,
      note: `${dr.hidden ? `inlaid ${drawerSettings.hiddenFrontInset}mm inside · ${hiddenModeLabel}` : "overlay front"} · kitchen · ${mdfBanded(S) ? "MDF oak" : "MDF white"} · banding: LWLW`,
    });
  mk({
    name: `${label} bottom${tag} #${i + 1}`,
    w: Math.max(drawerSettings.kitchenDrawerMinWidth, faceW - drawerSettings.kitchenDrawerBottomWidthDeduct - hiddenDeduct),
    h: Math.max(drawerSettings.kitchenDrawerMinDepth, slideCm * 10 - drawerSettings.kitchenDrawerBottomDepthDeduct),
    material: "plywood",
    thickness: drawerSettings.kitchenDrawerBoxThk,
    grain: false,
    note: `${slideCm * 10}mm slide (by chosen depth)${hiddenModeLabel ? ` · ${hiddenModeLabel}` : ""}`,
  });
  mk({
    name: `${label} back${tag} #${i + 1}`,
    w: Math.max(drawerSettings.kitchenDrawerMinWidth, faceW - drawerSettings.kitchenDrawerBackWidthDeduct - hiddenDeduct),
    h: dr.frontHeight <= drawerSettings.kitchenDrawerBackHeightThreshold ? drawerSettings.kitchenDrawerBackHeightShort : drawerSettings.kitchenDrawerBackHeightTall,
    material: "plywood",
    thickness: drawerSettings.kitchenDrawerBoxThk,
    ...(hiddenModeLabel ? { note: hiddenModeLabel } : {}),
  });
}

/* ---- cabinet-level full door for STACKED (boxed) cabinets ----
 * Chosen from the "Boxes" control — one door (or a door pair when the cabinet
 * is wide) covering the WHOLE cabinet across all boxes. Hinge count comes from
 * `fullDoorHinges` (auto by height when unset). Glass → hardware/render only.
 */
function genCabinetFullDoor(S: Settings, mk: MkFn, cab: Cabinet) {
  const fd = cab.fullDoor;
  if (!fd || fd === "off") return;
  const kick = kickH(cab, S);
  const BH = cab.height - kick;
  const raw = fd as string;
  const isGlass = raw.startsWith("glass");
  const suffix = raw.includes("-") ? raw.split("-")[1] : "";
  const type: DoorSpec["type"] = suffix === "double" ? "double" : suffix === "left" || suffix === "right" ? "single" : (cab.width > 620 ? "double" : "single");
  const swing: DoorSpec["swing"] = suffix === "right" ? "right" : "left";
  const door: DoorSpec = {
    type,
    style: "overlay",
    swing,
    material: isGlass ? "glass" : "mdf",
    finish: S.mdfFinish,
    mdfThk: S.mdfThk,
    hingeBrand: "Universal 35mm",
    hasHandle: true,
    handlePos: "center",
    full: true,
    hingeCount: cab.fullDoorHinges,
    hOverride: cab.fullDoorHOverride != null && cab.fullDoorHOverride > 0 ? cab.fullDoorHOverride : undefined,
    wOverride: cab.fullDoorWOverride != null && cab.fullDoorWOverride > 0 ? cab.fullDoorWOverride : undefined,
  };
  genDoor(S, mk, door, cab.width, BH, " CABINET", "cab", {
    cab,
    doorStartY: 0,
    spanH: BH,
    col: null,
    isFullSpan: true,
  });
}

/* ---- doors (no drilling — hinges/handles are hardware only) ----
 * Glass / aluminum doors produce NO cut part (purchased hardware), but keep the
 * hinge/handle info and still render in the 2D + 3D views.
 * A door flagged `full` spans the WHOLE carcass height (all rows / boxes). */

/**
 * Hinge-cup Y positions (mm from the door BOTTOM) for a leaf `dh` mm tall
 * (rule E): first cup 140mm up, last cup 140mm down, extras evenly in
 * between. Very short leaves (<300mm) fall back to 25% of the height so the
 * cups stay inside the door.
 */
export function hingeCupYs(dh: number, nHinges: number): number[] {
  const ys: number[] = [];
  const cupIn = dh >= 300 ? 140 : Math.max(20, Math.round(dh * 0.25));
  for (let k = 0; k < nHinges; k++) ys.push(nHinges === 1 ? dh / 2 : cupIn + (k * (dh - 2 * cupIn)) / (nHinges - 1));
  return ys;
}

export interface DoorObstacleBand {
  lo: number;
  hi: number;
}

export interface SolvedHingePositions {
  ys: number[];
  hasConflict: boolean;
}

export function collectDoorObstacleBands(
  cab: Cabinet,
  S: Settings,
  col: ColumnSpec | null,
  doorStartY: number,
  doorSpanH: number,
  isFullSpan: boolean,
): DoorObstacleBand[] {
  const T = S.bodyThk;
  const cabS = resolveCabinetShelfSettings(cab, S);
  const bands: DoorObstacleBand[] = [];
  const pushCenter = (cy: number) => bands.push({ lo: cy - T / 2, hi: cy + T / 2 });

  if (isFullSpan) {
    let cumY = 0;
    const heights = stackOn(cab) ? stackedHeights(cab) : [cab.height];
    heights.forEach((bh, bi) => {
      const bKick = bi === 0 ? kickH(cab, S) : 0;
      const bH = Math.max(40, bh - bKick);
      if (bi > 0) bands.push({ lo: cumY - T, hi: cumY + T });
      const rowsInBox = stackOn(cab) ? cab.rows.filter((r) => (r.box ?? 0) === bi) : cab.rows;
      let ry = cumY;
      rowsInBox.forEach((r, ri) => {
        if (ri > 0) pushCenter(ry);
        ry += r.h;
      });
      cumY += bH;
    });
  }

  const scanCols: Array<{ rowY: number; rowH: number; col: ColumnSpec }> = [];
  if (isFullSpan) {
    let ry = 0;
    cab.rows.forEach((r) => {
      r.columns.forEach((c) => scanCols.push({ rowY: ry, rowH: r.h, col: c }));
      ry += r.h;
    });
  } else if (col) {
    scanCols.push({ rowY: doorStartY, rowH: doorSpanH, col });
  }

  for (const entry of scanCols) {
    const c = entry.col;
    const nested = c.rows ?? [];
    if (nested.length > 0) {
      const total = nested.reduce((a, r) => a + r.h, 0) || 1;
      let sy = entry.rowY;
      nested.forEach((sub, si) => {
        const subH = (sub.h / total) * entry.rowH;
        if (si > 0) pushCenter(sy);
        sy += subH;
      });
      continue;
    }
    const hasDr = columnHasDrawers(c);
    const bank = hasDr ? drawerBank(c, entry.rowH, S) : { y: 0, h: 0 };
    const aboveBank = c.drawerAlign !== "top";
    const shelfZoneY = entry.rowY + (aboveBank ? bank.y + bank.h : 0);
    const shelfZoneH = Math.max(0, aboveBank ? entry.rowH - bank.y - bank.h : bank.y);
    if (hasDr && shelfZoneH > 20 && (c.shelves > 0 || c.splitter)) {
      pushCenter(shelfZoneY);
    }
    if (c.shelves > 0 && shelfZoneH > 20) {
      const manual = c.shelfMode === "manual" && (c.shelfPositions?.length ?? 0) > 0;
      const pos = manual
        ? (c.shelfPositions ?? []).slice(0, c.shelves).map((y) => clamp(y, 4, shelfZoneH - 4))
        : Array.from({ length: c.shelves }, (_, k) => (shelfZoneH * (k + 1)) / (c.shelves + 1));
      pos.forEach((py) => pushCenter(shelfZoneY + py));
    }
    if (hasDr && c.splitter && (c.splitterShelves ?? 0) > 0 && shelfZoneH > 20) {
      const n = Math.max(1, Math.round(c.splitterShelves ?? 0));
      const manual = c.shelfMode === "manual" && (c.shelfPositions?.length ?? 0) > 0;
      const pos = manual
        ? (c.shelfPositions ?? []).slice(0, n).map((y) => clamp(y, 4, shelfZoneH - 4))
        : Array.from({ length: n }, (_, k) => (shelfZoneH * (k + 1)) / (n + 1));
      pos.forEach((py) => pushCenter(shelfZoneY + py));
    }
    if ((c.rail ?? "off") !== "off" && c.railShelf) {
      railShelfYs(c, cabS, entry.rowH).forEach((ry) => pushCenter(entry.rowY + ry));
    }
    const subs = c.sub ?? [];
    if (subs.length > 0) {
      const subH = entry.rowH / subs.length;
      subs.forEach((sub, si) => {
        if (si < subs.length - 1) pushCenter(entry.rowY + (si + 1) * subH);
        if (sub.shelves > 0) {
          for (let k = 0; k < sub.shelves; k++) {
            pushCenter(entry.rowY + si * subH + (subH * (k + 1)) / (sub.shelves + 1));
          }
        }
      });
    }
  }
  return bands;
}

export function solveMdfHingePositions(
  dh: number,
  baseYs: number[],
  bands: DoorObstacleBand[],
  cupDia: number,
  doorGap: number,
  doorStartY: number,
): SolvedHingePositions {
  if (!baseYs.length || !bands.length) return { ys: baseYs, hasConflict: false };
  const clearance = Math.max(22, cupDia / 2 + 6);
  const localBands = bands.map((b) => ({
    lo: b.lo - doorStartY - doorGap - clearance,
    hi: b.hi - doorStartY - doorGap + clearance,
  }));
  const minEdge = dh >= 120 ? Math.max(45, cupDia / 2 + 12) : Math.max(12, cupDia / 2 + 2);
  const loBound = Math.min(dh / 2, minEdge);
  const hiBound = Math.max(dh / 2, dh - minEdge);
  const minSep = Math.max(60, cupDia + 25);

  const hitsBand = (y: number) => localBands.some((b) => y > b.lo && y < b.hi);
  const minBandDist = (y: number) =>
    localBands.reduce((best, b) => {
      if (y > b.lo && y < b.hi) return Math.min(best, -Math.min(y - b.lo, b.hi - y));
      const d = y <= b.lo ? b.lo - y : y - b.hi;
      return Math.min(best, d);
    }, Infinity);

  const solved: number[] = [];
  let hasConflict = false;
  for (let i = 0; i < baseYs.length; i++) {
    const y0 = baseYs[i];
    const fitsPrev = (cand: number) => solved.every((p) => Math.abs(p - cand) >= minSep);
    if (!hitsBand(y0) && fitsPrev(y0)) {
      solved.push(y0);
      continue;
    }
    let found: number | null = null;
    const maxShift = Math.max(40, Math.round(dh * 0.45));
    for (let d = 2; d <= maxShift; d += 2) {
      for (const cand of [y0 + d, y0 - d]) {
        if (cand >= loBound && cand <= hiBound && !hitsBand(cand) && fitsPrev(cand)) {
          found = Math.round(cand * 10) / 10;
          break;
        }
      }
      if (found !== null) break;
    }
    if (found !== null) {
      solved.push(found);
    } else {
      hasConflict = true;
      let bestY = clamp(y0, loBound, hiBound);
      let bestScore = -Infinity;
      for (let cand = loBound; cand <= hiBound; cand += 4) {
        if (!fitsPrev(cand)) continue;
        const score = minBandDist(cand);
        if (score > bestScore) {
          bestScore = score;
          bestY = Math.round(cand * 10) / 10;
        }
      }
      solved.push(bestY);
    }
  }
  return { ys: solved.sort((a, b) => a - b), hasConflict };
}

/**
 * Reference parts for GLASS doors (rule H): glass doors buy in aluminum +
 * glass (no cut part), but the operator still needs the hinge-cup positions.
 * One reference part per leaf, flagged `reference: true` — rendered DASHED
 * ("not drilled") in the Drilling tab and as a text note in the DXF, and
 * excluded from drilling CSVs.
 */
export function glassDoorRefs(cabs: Cabinet[], S: Settings): Part[] {
  const out: Part[] = [];
  cabs.forEach((cab) => {
    const kick = kickH(cab, S);
    const stacked = stackOn(cab);
    const heights = stacked ? stackedHeights(cab) : [cab.height];
    const fullH = heights.reduce((a, h) => a + h, 0) - kick; // full-door span (all boxes)
    // cabinet-level FULL glass door (glass / glass-left / glass-right /
    // glass-double from the Boxes control) — same variant parsing as
    // genCabinetFullDoor, so the DXF GLASS DOOR REF matches the BOM count.
    // Only STACKED cabinets have a cabinet-level door (buildStackedBody).
    const fd = cab.fullDoor;
    if (stacked && fd && fd.startsWith("glass") && fd !== "off") {
      const suffix = fd.includes("-") ? fd.split("-")[1] : "";
      const type: DoorSpec["type"] = suffix === "double" ? "double" : suffix === "left" || suffix === "right" ? "single" : cab.width > 620 ? "double" : "single";
      const swing: DoorSpec["swing"] = suffix === "right" ? "right" : "left";
      const dims = doorDims(
        cab.width,
        fullH,
        { type, style: "overlay", swing, material: "glass", mdfThk: S.mdfThk, hingeBrand: "Universal 35mm", hasHandle: false, handlePos: "center", full: true, hingeCount: cab.fullDoorHinges } as DoorSpec,
        S,
      );
      const nHinges = Math.min(6, Math.max(1, cab.fullDoorHinges ?? doorHingeCount(dims.h)));
      const cupYs = hingeCupYs(dims.h, nHinges);
      const wR = Math.max(5, Math.round(dims.w * 10) / 10);
      for (let j = 0; j < dims.count; j++) {
        const hingedLeft = dims.count === 1 ? swing === "left" : j === 0;
        out.push({
          cabId: cab.id,
          cabName: `${cab.name}_${Math.round(cab.width)}x${Math.round(cab.height)}`,
          name: `Glass full door${dims.count === 2 ? (j === 0 ? " L" : " R") : ""} (reference)`,
          w: wR,
          h: Math.max(5, Math.round(dims.h * 10) / 10),
          qty: 1,
          material: "glass",
          thickness: 0,
          band: {},
          holes: cupYs.map((y) => ({ x: hingedLeft ? S.hingeCupEdge : wR - S.hingeCupEdge, y, dia: S.hingeCupDiameter, depth: S.hingeCupDepth, kind: "hinge" as const })),
          grooves: [],
          shape: "rect",
          outline: [],
          grain: false,
          note: `REFERENCE — full-cabinet glass door, NOT drilled here · ${nHinges} × Ø${S.hingeCupDiameter} cups · drill the glass at these positions`,
          reference: true,
        });
      }
      // a cabinet-level full door suppresses every per-section door — do not
      // emit per-column references for the same opening
      return;
    }
    heights.forEach((_bh, bi) => {
      const rowsForBox = stacked ? cab.rows.filter((r) => (r.box ?? 0) === bi) : cab.rows;
      rowsForBox.forEach((r) => {
        const lays = columnLayout(cab, r, S);
        lays.forEach((lay, ci) => {
          const col = lay.col;
          const door = col.door;
          // SAME suppression as the part generator (buildColumn): a column
          // with visible drawers (or a fixed panel) has NO door, so no glass
          // reference and no hinge cups either — otherwise the BOM would list
          // hinges for a door that does not exist
          const hasDr = columnHasDrawers(col);
          const allHidden = hasDr && col.drawers.every((d) => d.hidden);
          if (door && door.material === "glass" && (col.rows ?? []).length === 0 && door.type !== "sliding"
            && !col.fixed && (!hasDr || allHidden)) {
            const faceW = lays.length === 1 ? cab.width : columnFaceWidth(cab, lay, S);
            const leafH = door.full ? fullH : r.h;
            const tag = lays.length > 1 ? ` · ${cab.name} C${ci + 1}` : "";
            const { w: dw, h: dh, count } = doorDims(faceW, leafH, door, S);
            const nHinges = effectiveHingeCount(door, dh);
            const cupYs = hingeCupYs(dh, nHinges);
            const wR = Math.max(5, Math.round(dw * 10) / 10);
            for (let j = 0; j < count; j++) {
              const hingedLeft = count === 1 ? door.swing === "left" : j === 0;
              out.push({
                cabId: cab.id,
                cabName: `${cab.name}_${Math.round(cab.width)}x${Math.round(cab.height)}`,
                name: `Glass door${tag}${count === 2 ? (j === 0 ? " L" : " R") : ""} (reference)`,
                w: wR,
                h: Math.max(5, Math.round(dh * 10) / 10),
                qty: 1,
                material: "glass",
                thickness: 0,
                band: {},
                holes: cupYs.map((y) => ({ x: hingedLeft ? S.hingeCupEdge : wR - S.hingeCupEdge, y, dia: S.hingeCupDiameter, depth: S.hingeCupDepth, kind: "hinge" as const })),
                grooves: [],
                shape: "rect",
                outline: [],
                grain: false,
                note: `REFERENCE — glass door, NOT drilled here · ${nHinges} × Ø${S.hingeCupDiameter} cups · drill the glass at these positions`,
                reference: true,
              });
            }
          }
        });
      });
    });
  });
  return out;
}

interface DoorGenContext {
  cab?: Cabinet;
  doorStartY?: number;
  spanH?: number;
  col?: ColumnSpec | null;
  isFullSpan?: boolean;
}

function genDoor(S: Settings, mk: MkFn, door: DoorSpec, faceW: number, rowH: number, tag: string, colId = "cab", ctx?: DoorGenContext) {
  if (door.material === "glass") return; // aluminum + glass — purchased, nothing to cut
  const { w: dw, h: dh, count } = doorDims(faceW, rowH, door, S);
  const { mat, thk } = doorMaterial(door, S);
  const matNote = door.material === "mdf" ? `MDF ${thk}mm` : `Plywood ${thk}mm`;
  const fullNote = door.full ? " · FULL HEIGHT (spans all boxes)" : "";
  const finish = door.material === "mdf" ? (door.finish ?? S.mdfFinish) : "white";
  // banding rule: all doors get all 4 edges banded (white & oak MDF + plywood); grain lock stays oak/plywood only
  const band: Banding = { ...ALL_FRONT_BAND };
  const finishNote = door.material === "mdf" ? (finish === "oak" ? " · MDF oak · banding: LWLW" : " · MDF white · banding: LWLW") : " · banding: LWLW";
  // universal 35mm hinge — MDF doors get Ø35mm cup + 2 fixing screws (shelf-collision checked).
  // Polyboard doors intentionally get 0 hinge holes and 0 hinge notes.
  const nHinges = effectiveHingeCount(door, dh);
  const baseCupYs = hingeCupYs(dh, nHinges);
  const bands = ctx?.cab && door.material === "mdf" && nHinges > 0
    ? collectDoorObstacleBands(ctx.cab, S, ctx.col ?? null, ctx.doorStartY ?? 0, ctx.spanH ?? rowH, !!ctx.isFullSpan)
    : [];
  const solved = door.material === "mdf" && nHinges > 0
    ? solveMdfHingePositions(dh, baseCupYs, bands, S.hingeCupDiameter, S.doorGap, ctx?.doorStartY ?? 0)
    : { ys: baseCupYs, hasConflict: false };
  const cupYs = solved.ys;
  const shiftedByShelf = cupYs.some((y, idx) => Math.abs(y - (baseCupYs[idx] ?? y)) > 0.5);
  // cup X: on the hinged edge of each leaf (L leaf → left edge, R leaf → right edge)
  const cupX = (j: number) => {
    const hingedLeft = count === 1 ? door.swing === "left" : j === 0;
    return hingedLeft ? S.hingeCupEdge : dw - S.hingeCupEdge;
  };
  // door grain locks along its height (vertical), so the nester never rotates it
  const grain = mat === "plywood" || (mat === "mdf" && finish === "oak");

  for (let j = 0; j < count; j++) {
    const nm =
      door.type === "sliding"
        ? `Sliding door${tag} #${j + 1}`
        : `Door${tag}${count === 2 ? (j === 0 ? " L" : " R") : ""}`;
    const hingedLeft = count === 1 ? door.swing === "left" : j === 0;
    const cx = cupX(j);
    const screwX = clamp(hingedLeft ? cx + 9.5 : cx - 9.5, 4, Math.max(4, dw - 4));
    const holes: Part["holes"] = door.material === "mdf" && nHinges > 0
      ? cupYs.flatMap((y) => {
          const sy1 = clamp(y - 22.5, 6, Math.max(6, dh - 6));
          const sy2 = clamp(y + 22.5, 6, Math.max(6, dh - 6));
          return [
            { x: cx, y, dia: S.hingeCupDiameter, depth: S.hingeCupDepth, kind: "hinge" as const },
            { x: screwX, y: sy1, dia: 8, depth: 12, kind: "hinge-screw" as const },
            { x: screwX, y: sy2, dia: 8, depth: 12, kind: "hinge-screw" as const },
          ];
        })
      : [];
    const hingeNote = door.type === "sliding"
      ? " · sliding track"
      : door.material === "poly"
        ? " · no hinge cups"
        : ` · ${nHinges}× Universal 35mm hinge Ø${S.hingeCupDiameter} cup + 2× Ø8mm bores${shiftedByShelf ? " (shelf-safe)" : ""}`;
    mk({
      panelKey: `door:${colId}:${j}`,
      name: nm,
      w: dw,
      h: dh,
      material: mat,
      thickness: thk,
      band,
      grain,
      holes,
      note: `${door.style} · ${matNote}${hingeNote}${finishNote}${fullNote}`,
    });
  }
}

/* ---- corner ---- */
function buildCorner(cab: Cabinet, S: Settings, mk: MkFn, T: number) {
  const kick = kickH(cab, S);
  const BH = cab.height - kick;
  const resolved = resolveCornerGeometry(cab);

  // Preserve exact legacy 5-sided pentagon formula for existing saved projects without cornerSpec
  if (resolved.isLegacy) {
    const W = cab.width;
    const D = cab.depth;
    const K = Math.min(220, Math.round(Math.min(W, D) * 0.32));
    const Ld = Math.round(Math.hypot(W - K, D - K));

    mk({ name: "Back panel R (wall)", w: W, h: BH, material: "plywood", thickness: T, band: { top: true } });
    mk({ name: "Back panel L (wall)", w: D, h: BH, material: "plywood", thickness: T, band: { top: true } });
    const bot = mk({
      name: "Bottom (pentagon)",
      w: Math.max(40, W - T),
      h: Math.max(40, D - T),
      material: "plywood",
      thickness: T,
      band: { top: true },
      grain: false,
      note: `5-sided · inset −${T}mm from walls · banding: front`,
    });
    bot.shape = "poly";
    bot.outline = pentagonOutline(bot.w, bot.h, K);
    if (cab.type === "cornerWall") {
      const top = mk({
        name: "Top (pentagon)",
        w: Math.max(40, W - T),
        h: Math.max(40, D - T),
        material: "plywood",
        thickness: T,
        band: { top: true },
        grain: false,
        note: `5-sided · inset −${T}mm from walls · banding: front`,
      });
      top.shape = "poly";
      top.outline = pentagonOutline(top.w, top.h, K);
    }
    if (kick > 0 && S.kickInNesting !== false) {
      mk({
        panelKey: "kick-front",
        name: "Toe kick front",
        w: Math.max(20, Ld - 20),
        h: kick,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        band: { top: true },
        note: "corner front plinth · 75mm front setback · banding: front",
      });
      mk({
        panelKey: "kick-side",
        name: "Toe kick side",
        w: Math.max(20, D - 75 - T),
        h: kick,
        qty: 2,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: "plinth side ((D - 75) - T)",
      });
    }

    cab.rows.forEach((row, ri) => {
      const col = row.columns[0];
      if (!col) return;
      if (col.shelves > 0 && !columnHasDrawers(col)) {
        const sh = mk({
          name: `Corner shelf R${ri + 1}`,
          w: Math.max(40, W - T - 2),
          h: Math.max(40, D - T - 2),
          qty: col.shelves,
          material: "plywood",
          thickness: T,
          band: { top: true },
          grain: false,
          note: `5-sided · inset −${T + 2}mm from walls · banding: front`,
        });
        sh.shape = "poly";
        sh.outline = pentagonOutline(sh.w, sh.h, K);
      }
      if (col.door) genDoor(S, mk, col.door, Ld, row.h, ` R${ri + 1}`);
      if (columnHasDrawers(col)) col.drawers.forEach((dr, i) => genStandardDrawer(S, mk, dr, Ld, ` R${ri + 1}`, i, undefined, undefined, cab));
    });
    return;
  }

  const { outline, w: W, d: D, sideCount, style, syncScope, blindInfo, returnEdges, wallEdges, edgeRoles } = resolved;
  const isBlind = style === "blindBase" || style === "leMans";
  const shapeNote = `${sideCount}-sided · ${style}`;
  const plyBack = cab.backMaterial === "plywood";
  const backMat = plyBack ? "plywood" : "back";
  const backT = backThkOf(cab, S);
  const cabS = resolveCabinetShelfSettings(cab, S);
  const frontSetback = Math.min(40, Math.max(4, cabS.shelfFrontSetback));

  // Collect all shelf elevations in box coordinates (0..BH) for System-32 pin drilling
  const shelfElevations: number[] = [];
  if (syncScope === "full") {
    let curY = 0;
    cab.rows.forEach((row) => {
      const col = row.columns[0];
      if (col && row.h > 20) {
        if (col.rail && col.rail !== "off" && col.railShelf) {
          railShelfYs(col, cabS, row.h).forEach((p) => shelfElevations.push(curY + p));
        } else if (col.shelves > 0) {
          const hasDr = columnHasDrawers(col);
          const bank = hasDr ? drawerBank(col, row.h, S) : { y: 0, h: 0 };
          const aboveBank = col.drawerAlign !== "top";
          const zoneY = aboveBank ? bank.y + bank.h : 0;
          const zoneH = Math.max(0, aboveBank ? row.h - zoneY : bank.y);
          if (zoneH > 20) {
            const manual = col.shelfMode === "manual" && (col.shelfPositions?.length ?? 0) > 0;
            const positions = manual
              ? (col.shelfPositions ?? []).slice(0, col.shelves).map((y) => clamp(y, 4, zoneH - 4))
              : Array.from({ length: col.shelves }, (_, k) => (zoneH * (k + 1)) / (col.shelves + 1));
            positions.forEach((p) => shelfElevations.push(curY + zoneY + p));
          }
        }
      }
      curY += row.h;
    });
  }

  const buildShelfPinHoles = (panelW: number, panelH: number, isWallStrip = false): Part["holes"] => {
    if (shelfElevations.length === 0 || panelW < 40 || panelH < 40) return [];
    const nPins = Math.max(1, Math.round(cabS.shelfHolesPerSide));
    const minX = 16;
    const maxX = Math.max(minX, panelW - 16);
    const edgeOff = Math.min(cabS.shelfHoleCenter, panelW / 2 - 8);
    const xs =
      isWallStrip && panelW < 140
        ? [panelW / 2]
        : [clamp(edgeOff, minX, maxX), clamp(panelW - edgeOff, minX, maxX)];
    const uniqueXs = xs.length === 2 && Math.abs(xs[1] - xs[0]) < 20 ? [panelW / 2] : xs;
    const holes: Part["holes"] = [];
    const minY = Math.max(8, T + 4);
    const maxY = Math.max(minY, panelH - T - 4);
    shelfElevations.forEach((sy) => {
      for (let j = 0; j < nPins; j++) {
        const offsetJ = (j - (nPins - 1) / 2) * cabS.shelfHoleSpacing;
        const yy = clamp(sy + offsetJ, minY, maxY);
        uniqueXs.forEach((x) => {
          holes.push({
            x: Math.round(x * 10) / 10,
            y: Math.round(yy * 10) / 10,
            dia: cabS.holeDiameter,
            depth: resolvePositiveSetting(cabS.shelfPinDepth, 12),
            kind: "shelf",
          });
        });
      }
    });
    return holes;
  };

  if (isBlind && blindInfo) {
    // Blind Base / LeMans: full-height sides, inset Top & Bottom, applied 5mm back veneer, shelf pin holes
    const backW = plyBack ? W : Math.max(20, Math.round((W - 2) * 10) / 10);
    const backH = plyBack ? BH : Math.max(20, Math.round((BH - 2) * 10) / 10);
    mk({
      name: "Back veneer (wall)",
      w: backW,
      h: backH,
      material: backMat,
      thickness: backT,
      grain: plyBack,
      note: plyBack ? `${style} plywood back` : `${style} applied outer back (${backT}mm veneer, −2mm W/H)`,
    });
    mk({
      name: "Side panel L",
      w: D,
      h: BH,
      material: "plywood",
      thickness: T,
      band: { right: true },
      holes: buildShelfPinHoles(D, BH, false),
      note: `${style} full-height side`,
    });
    mk({
      name: "Side panel R",
      w: D,
      h: BH,
      material: "plywood",
      thickness: T,
      band: { left: true },
      holes: buildShelfPinHoles(D, BH, false),
      note: `${style} full-height side`,
    });
    mk({
      name: "Bottom",
      w: Math.max(40, W - 2 * T),
      h: Math.max(40, D - backT),
      material: "plywood",
      thickness: T,
      band: { top: true },
      grain: false,
      note: `${style} inset bottom (W − 2T, D − ${backT}mm back) · banding: front`,
    });
    mk({
      name: "Top",
      w: Math.max(40, W - 2 * T),
      h: Math.max(40, D - backT),
      material: "plywood",
      thickness: T,
      band: { top: true },
      grain: false,
      note: `${style} inset top (W − 2T, D − ${backT}mm back) · banding: front`,
    });
    mk({
      name: "Blind front panel",
      w: Math.max(60, blindInfo.blindPanelMm),
      h: BH,
      material: "plywood",
      thickness: T,
      band: { top: true, left: true, right: true },
      note: `${style} fixed blind stile`,
    });
    if (blindInfo.fillerMm > 0) {
      mk({
        name: "Corner filler strip",
        w: blindInfo.fillerMm,
        h: BH,
        material: "plywood",
        thickness: T,
        band: { left: true, right: true },
        note: "corner door clearance filler",
      });
    }
    if (kick > 0 && S.kickInNesting !== false) {
      mk({
        panelKey: "kick-front",
        name: "Toe kick front",
        w: Math.max(20, W),
        h: kick,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        band: { top: true },
        note: `${style} plinth · banding: front`,
      });
      mk({
        panelKey: "kick-side",
        name: "Toe kick side",
        w: Math.max(20, D - 75 - T),
        h: kick,
        qty: 2,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: "plinth side ((D − 75) − T)",
      });
    }
    cab.rows.forEach((row, ri) => {
      const col = row.columns[0];
      if (!col) return;
      if (syncScope === "full" && col.shelves > 0 && !columnHasDrawers(col)) {
        mk({
          name: `Corner shelf R${ri + 1}`,
          w: Math.max(60, W - 2 * T - 4),
          h: Math.max(60, D - backT - 2 - frontSetback),
          qty: col.shelves,
          material: "plywood",
          thickness: T,
          band: { top: true },
          grain: false,
          note: `${style} shelf · −${T + 2}mm sides / −${backT + 2}mm back · banding: front`,
        });
      }
      if (col.door) genDoor(S, mk, col.door, blindInfo.doorOpeningMm, row.h, ` R${ri + 1}`);
      if (columnHasDrawers(col)) col.drawers.forEach((dr, i) => genStandardDrawer(S, mk, dr, blindInfo.doorOpeningMm, ` R${ri + 1}`, i, undefined, undefined, cab));
    });
    return;
  }

  // Polygon corner units: Diagonal (5/6), Lazy Susan (6/7), Magic (6/7), Custom (3–12)
  // Construction method:
  //   • "w-minus-33" (default): Top & Bottom inset −T on structural sides / −backT on back veneer, sides full BH
  //   • "h-minus-33": Top & Bottom keep FULL outer polygon outline, structural sides & wall panels are BH − 2×T (e.g. H − 33mm at 16.5mm)
  const isHMinus33 = cab.cornerSpec?.constructionMethod === "h-minus-33";
  const sideH = isHMinus33 ? Math.max(40, Math.round((BH - 2 * T) * 10) / 10) : BH;
  const topBotInsets =
    syncScope === "full" && !isHMinus33
      ? edgeRoles.map((r) => (r === "structural" ? T : r === "backVeneer" ? backT : 0))
      : outline.map(() => 0);
  const topBotRaw = offsetPolygonEdgesInward(outline, topBotInsets);
  const topBotBounds = polygonBounds(topBotRaw);
  const topBotNorm = normalizeOutline(topBotRaw);

  const spindleHole =
    resolved.lazySusanSpindleHole && cab.cornerSpec
      ? (() => {
          const tray = buildLazySusanTrayPath(W, D, cab.cornerSpec.returnDepthMm, resolved.hand);
          return [
            {
              x: Math.max(20, Math.min(topBotNorm.w - 20, Math.round((tray.cx - topBotBounds.minX) * 10) / 10)),
              y: Math.max(20, Math.min(topBotNorm.d - 20, Math.round((tray.cy - topBotBounds.minY) * 10) / 10)),
              dia: 8,
              depth: Math.min(T, 10),
              kind: "fitting" as const,
            },
          ];
        })()
      : [];

  // ALWAYS emit BOTH Bottom AND Top in the cabinet's chosen carcass plywood material (Base and Wall corners)
  const insetNote = isHMinus33
    ? `H−${Math.round(2 * T * 10) / 10} method · full outer top/bottom`
    : edgeRoles.includes("backVeneer")
      ? `inset −${T}mm sides / −${backT}mm back`
      : `inset −${T}mm sides`;
  const bot = mk({
    name: `Bottom (${sideCount}-sided)`,
    w: topBotNorm.w,
    h: topBotNorm.d,
    material: "plywood",
    thickness: T,
    band: { top: true },
    grain: false,
    holes: spindleHole,
    note: `${shapeNote} · ${insetNote} · banding: front`,
  });
  bot.shape = "poly";
  bot.outline = topBotNorm.outline;

  const top = mk({
    name: `Top (${sideCount}-sided)`,
    w: topBotNorm.w,
    h: topBotNorm.d,
    material: "plywood",
    thickness: T,
    band: { top: true },
    grain: false,
    note: `${shapeNote} · ${insetNote} · banding: front`,
  });
  top.shape = "poly";
  top.outline = topBotNorm.outline;

  if (syncScope === "full") {
    // 1. Structural return side panels (e2, e4) — full BH in W−33 mode, BH − 2×T in H−33 mode
    returnEdges.forEach((edge) => {
      if (edge.lengthMm >= 40) {
        mk({
          name: edge.label,
          w: edge.lengthMm,
          h: sideH,
          material: "plywood",
          thickness: T,
          band: edge.side === "L" ? { right: true } : { left: true },
          holes: buildShelfPinHoles(edge.lengthMm, sideH, false),
          note: isHMinus33
            ? `${shapeNote} · H−${Math.round(2 * T * 10) / 10} side between full Top/Bot (${T}mm)`
            : `${shapeNote} · full-height side (${T}mm)`,
        });
      }
    });

    // 2. Wall straight panels (e1, e5 on chamfered corner in T plywood with butt deduction & pin holes)
    //    + Applied back veneer panel(s) (e6 on chamfered corner, or 2 back veneers on 90° corner in backT)
    const edgesToEmit = style === "custom" ? wallEdges.slice(0, Math.min(2, wallEdges.length)) : wallEdges;
    edgesToEmit.forEach((edge) => {
      if (edge.lengthMm < 40) return;
      if (edge.kind === "backVeneer") {
        const backW = plyBack ? edge.lengthMm : Math.max(20, Math.round((edge.lengthMm - 2) * 10) / 10);
        const backH = plyBack ? BH : Math.max(20, Math.round((BH - 2) * 10) / 10);
        mk({
          name: edge.label,
          w: backW,
          h: backH,
          material: backMat,
          thickness: backT,
          grain: plyBack,
          holes: [],
          note: plyBack
            ? `${shapeNote} · plywood back`
            : `${shapeNote} · applied outer back (${backT}mm veneer, −2mm W/H)`,
        });
      } else {
        const panelW = edge.buttDeductT ? Math.max(20, Math.round((edge.lengthMm - T) * 10) / 10) : edge.lengthMm;
        mk({
          name: edge.label,
          w: panelW,
          h: sideH,
          material: "plywood",
          thickness: T,
          band: { top: true },
          holes: buildShelfPinHoles(panelW, sideH, true),
          note: isHMinus33
            ? edge.buttDeductT
              ? `${shapeNote} · H−${Math.round(2 * T * 10) / 10} wall (${edge.lengthMm} − ${T} butt inside return)`
              : `${shapeNote} · H−${Math.round(2 * T * 10) / 10} structural wall (${T}mm)`
            : edge.buttDeductT
              ? `${shapeNote} · ${edge.lengthMm} − ${T} butt inside return`
              : `${shapeNote} · structural wall (${T}mm)`,
        });
      }
    });
  }

  const Ld = resolved.doorSegment?.widthMm ?? Math.round(Math.hypot(W * 0.5, D * 0.5));
  if (kick > 0 && S.kickInNesting !== false) {
    mk({
      panelKey: "kick-front",
      name: "Toe kick front",
      w: Math.max(20, Ld - 20),
      h: kick,
      material: "plywood",
      thickness: T,
      matId: defaultPlyId(S),
      band: { top: true },
      note: `${style} front plinth · banding: front`,
    });
    const retA = returnEdges[0]?.lengthMm ?? D;
    const retB = returnEdges[1]?.lengthMm ?? D;
    const sideA = Math.max(20, retA - 75 - T);
    const sideB = Math.max(20, retB - 75 - T);
    if (Math.abs(sideA - sideB) < 1) {
      mk({
        panelKey: "kick-side",
        name: "Toe kick side",
        w: sideA,
        h: kick,
        qty: 2,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: `return plinth ((${retA} − 75) − ${T})`,
      });
    } else {
      mk({
        panelKey: "kick-side-1",
        name: "Toe kick side e2",
        w: sideA,
        h: kick,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: `return plinth ((${retA} − 75) − ${T})`,
      });
      mk({
        panelKey: "kick-side-2",
        name: "Toe kick side e4",
        w: sideB,
        h: kick,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: `return plinth ((${retB} − 75) − ${T})`,
      });
    }
  }

  cab.rows.forEach((row, ri) => {
    const col = row.columns[0];
    if (!col) return;
    if (syncScope === "full" && col.shelves > 0 && !columnHasDrawers(col)) {
      const shelfInsets = edgeRoles.map((r) =>
        r === "structural" ? T + 2 : r === "backVeneer" ? backT + 2 : frontSetback,
      );
      const insetRaw = offsetPolygonEdgesInward(outline, shelfInsets);
      const insetBounds = polygonBounds(insetRaw);
      const insetNorm = normalizeOutline(insetRaw);
      const shelfHole =
        resolved.lazySusanSpindleHole && cab.cornerSpec
          ? (() => {
              const tray = buildLazySusanTrayPath(W, D, cab.cornerSpec.returnDepthMm, resolved.hand);
              return [
                {
                  x: Math.max(20, Math.min(insetNorm.w - 20, Math.round((tray.cx - insetBounds.minX) * 10) / 10)),
                  y: Math.max(20, Math.min(insetNorm.d - 20, Math.round((tray.cy - insetBounds.minY) * 10) / 10)),
                  dia: 8,
                  depth: Math.min(T, 10),
                  kind: "fitting" as const,
                },
              ];
            })()
          : [];
      const sh = mk({
        name: `Corner shelf R${ri + 1}`,
        w: Math.max(60, Math.round(insetNorm.w * 10) / 10),
        h: Math.max(60, Math.round(insetNorm.d * 10) / 10),
        qty: col.shelves,
        material: "plywood",
        thickness: T,
        band: { top: true },
        grain: false,
        holes: shelfHole,
        note: `${shapeNote} · inset −${T + 2}mm sides / −${backT + 2}mm back · banding: front`,
      });
      sh.shape = "poly";
      sh.outline = insetNorm.outline;
    }
    if (col.door) {
      if (resolved.doorSegment && resolved.doorSegment2 && (style === "lazySusan" || style === "magic")) {
        genDoor(S, mk, col.door, resolved.doorSegment.widthMm, row.h, ` L-wing R${ri + 1}`);
        genDoor(S, mk, col.door, resolved.doorSegment2.widthMm, row.h, ` R-wing R${ri + 1}`);
      } else {
        genDoor(S, mk, col.door, Ld, row.h, ` R${ri + 1}`);
      }
    }
    if (columnHasDrawers(col)) col.drawers.forEach((dr, i) => genStandardDrawer(S, mk, dr, Ld, ` R${ri + 1}`, i, undefined, undefined, cab));
  });
}

/* ================= merging ================= */

function partKey(p: Part): string {
  const hs = p.holes.map((h) => `${r2(h.x)},${r2(h.y)},${r2(h.dia)},${h.kind}`).join(";");
  const gs = p.grooves.map((g) => `${r2(g.x1)},${r2(g.y1)},${r2(g.x2)},${r2(g.y2)}`).join(";");
  const ol = p.outline.map(([x, y]) => `${r2(x)},${r2(y)}`).join(";");
  const cs = cutoutSignature(p);
  // matId splits plywood into per-material groups (default plywood = "")
  // cabId keeps duplicate-name cabinets' cut flags distinct; skipNest prevents mixing cut/uncut rows
  // groupName keeps identical cabinets in different wardrobe groups distinct on labels/nesting
  return [p.cabId, p.name, p.cabName, p.groupName ?? "", p.skipNest ? "skip" : "cut", r2(p.w), r2(p.h), p.material, p.matId ?? "", p.thickness, p.shape, ol, bandStr(p.band), p.note, hs, gs, cs, p.drawerSlideLengthMm ?? "", p.drawerSlideAxis ?? "", p.drawerSlideGrooveOverhangMm ?? "", p.drawerSlideFrontEdge ?? ""].join("|");
}
const r2 = (n: number) => Math.round(n * 100) / 100;
const cutoutSignature = (p: Part) =>
  (p.cutouts ?? [])
    .map((c) => `${c.shape},${r2(c.x)},${r2(c.y)},${r2(c.width ?? 0)},${r2(c.height ?? 0)},${r2(c.diameter ?? 0)},${c.label ?? ""}`)
    .join(";");

export function mergePieces(parts: Part[]): Part[] {
  const map = new Map<string, Part>();
  parts.forEach((p) => {
    const k = partKey(p);
    const ex = map.get(k);
    if (ex) ex.qty += p.qty;
    else map.set(k, { ...p });
  });
  return [...map.values()];
}

/**
 * 90° clockwise rotation of ONE part: length and width are swapped, and holes,
 * grooves, outlines and band edges are transformed through the SAME map
 * ((x,y) → (y,w−x)) so every feature stays glued to its physical edge:
 * a point on the old TOP edge (y=h) lands on x′=h=new width, i.e. the new
 * RIGHT edge — so Top→Right, Right→Bottom, Bottom→Left, Left→Top.
 * (The inverse map put every banding marker on the OPPOSITE edge — visible on
 * drawer cabinets where the slide holes expose the true front edge, and it
 * made the linear slot look rear-mounted.)
 */
function rotate90(p: Part, noteSuffix: string): Part {
  const w = p.w;
  const rot = ([x, y]: [number, number]): [number, number] => [y, w - x];
  const rotateCutout = (cutout: CutoutGeometry): CutoutGeometry => {
    if (cutout.shape === "circle") {
      const [x, y] = rot([cutout.x, cutout.y]);
      return { ...cutout, x, y };
    }
    const width = cutout.width ?? 0;
    const height = cutout.height ?? 0;
    const corners = [
      rot([cutout.x, cutout.y]),
      rot([cutout.x + width, cutout.y]),
      rot([cutout.x + width, cutout.y + height]),
      rot([cutout.x, cutout.y + height]),
    ];
    const xs = corners.map(([x]) => x);
    const ys = corners.map(([, y]) => y);
    return {
      ...cutout,
      x: Math.min(...xs),
      y: Math.min(...ys),
      width: Math.max(...xs) - Math.min(...xs),
      height: Math.max(...ys) - Math.min(...ys),
    };
  };
  return {
    ...p,
    w: p.h,
    h: p.w,
    drawerSlideAxis: p.drawerSlideAxis ? (p.drawerSlideAxis === "x" ? "y" : "x") : undefined,
    drawerSlideFrontEdge: p.drawerSlideFrontEdge
      ? ({ top: "right", right: "bottom", bottom: "left", left: "top" } as const)[p.drawerSlideFrontEdge]
      : undefined,
    band: { top: p.band.left, right: p.band.top, bottom: p.band.right, left: p.band.bottom },
    holes: p.holes.map((h) => {
      const [x, y] = rot([h.x, h.y]);
      return { ...h, x, y };
    }),
    grooves: p.grooves.map((g) => {
      const [x1, y1] = rot([g.x1, g.y1]);
      const [x2, y2] = rot([g.x2, g.y2]);
      return { ...g, x1: Math.min(x1, x2), y1: Math.min(y1, y2), x2: Math.max(x1, x2), y2: Math.max(y1, y2) };
    }),
    cutouts: p.cutouts?.map(rotateCutout),
    outline: p.outline.length > 2 ? p.outline.map(rot) : p.outline,
    note: p.note ? `${p.note} · ${noteSuffix}` : noteSuffix,
  };
}

/**
 * Every piece is rotated ONCE automatically for the cut list: length and width are
 * swapped (with holes, grooves and outlines transformed to match). This happens
 * regardless of the grain-lock state; grain lock is then applied on top and governs
 * whether the nesting optimizer may rotate the piece any further.
 * Span panels (tops / bottoms / shelves / sections / splitters) and backs carry
 * `noRotate` — they are generated grain-along-Length already, so rotating them
 * would turn their locked grain 90° off (and waste sheets in nesting).
 */
export function rotatePartOnce(p: Part): Part {
  if (p.noRotate) return p;
  return rotate90(p, "rotated 90°");
}

/**
 * The user's MANUAL 90° rotation from the cut list (any piece, on top of the
 * automatic rotation). Applied BEFORE grain lock and merging, so nesting, DXF,
 * drilling and the reports all see the rotated piece — exactly what the
 * cut list shows. Unlike the automatic pass it honors no `noRotate` flag:
 * an explicit user rotation always wins.
 */
export function rotatePartManual(p: Part): Part {
  return rotate90(p, "manual 90°");
}

/** grain overrides: partId -> locked(true = no rotation) */
export type GrainOverrides = Record<string, boolean>;

/** manual 90° rotation overrides from the cut list: canonicalPartId -> rotated */
export type RotationOverrides = Record<string, boolean>;

/** apply the system grain-lock plus any manual per-piece overrides */
export function applyGrain(parts: Part[], S: Settings, ov: GrainOverrides = {}): Part[] {
  return parts.map((p) => {
    // new keys are rotation-invariant (canonical); the oriented partId is still
    // honored so overrides saved by older versions keep working
    const id = partId(p);
    const cid = canonicalPartId(p);
    const locked = id in ov ? ov[id] : cid in ov ? ov[cid] : S.grainLock ? true : p.grain;
    return { ...p, grain: locked };
  });
}

/** apply the cut-list manual 90° rotation overrides (keyed by canonical id) */
export function applyManualRotation(parts: Part[], rot: RotationOverrides = {}): Part[] {
  if (!rot || Object.keys(rot).length === 0) return parts;
  return parts.map((p) => (rot[canonicalPartId(p)] ? rotatePartManual(p) : p));
}

/**
 * Raw project panels (PanelItem — "Add panel" feature): real cut parts that sit
 * OUTSIDE any cabinet (an oak MDF panel, a plyboard panel, any user rectangle).
 * They flow through the cut list, nesting, DXF and BOM exactly like cabinet
 * parts, but have no rows / columns / drawers / doors — just one piece.
 *
 * Rules:
 *  · thickness 0 = auto → plywood: bodyThk (16.5) · MDF: mdfThk (19) · back: backThk (5)
 *  · MDF banding follows the finish (oak = banded, white = none); plywood is banded
 *  · grain lock: grain-bearing plywood; MDF only when oak (or an explicit PanelItem.grain)
 */
export function generatePanelParts(panels: PanelItem[], S: Settings): Part[] {
  const out: Part[] = [];
  // cut-list part numbers ("P5", "P12" …) — duplicate numbers get auto suffixes
  const usedNumbers = new Set<string>();
  for (const pn of panels ?? []) {
    if (!pn || !(pn.w > 0) || !(pn.h > 0)) continue;
    const mat = pn.material ?? "plywood";
    const autoThk = mat === "mdf" ? S.mdfThk : mat === "back" ? S.backThk : S.bodyThk;
    const thk = pn.thk > 0 ? Math.round(pn.thk * 10) / 10 : autoThk;
    const finish: MdfFinish = mat === "mdf" ? (pn.finish ?? S.mdfFinish) : "white";
    const grain = pn.grain ?? (mat === "plywood"
      ? plyMaterialById(S, pn.matId ?? null).solid !== true
      : finish === "oak");
    const baseName = (pn.name || "Panel").trim() || "Panel";
    // part number → "P5 · <name>"; a second panel with the same number becomes
    // "P5-A · <name>", then "P5-B" … so every cut-list label stays unique
    let numLabel = "";
    const n = Math.round(pn.number ?? 0);
    if (Number.isFinite(n) && n > 0) {
      let label = `P${n}`;
      for (let i = 0; usedNumbers.has(label); i++) label = `P${n}-${String.fromCharCode(65 + i)}`;
      usedNumbers.add(label);
      numLabel = label;
    }
    // pack = how many identical pieces to cut (default 1)
    const pack = Math.max(1, Math.round(pn.pack ?? 1));
    const rawIsPoly = pn.shape === "poly" && Array.isArray(pn.outline) && pn.outline.length >= 3;
    const normPoly = rawIsPoly ? normalizeOutline(pn.outline!) : null;
    const finalW = normPoly && normPoly.w > 0 ? normPoly.w : pn.w;
    const finalH = normPoly && normPoly.d > 0 ? normPoly.d : pn.h;
    const shapeNote = normPoly ? ` · custom polygon (${normPoly.outline.length} sides)` : "";
    const note =
      (mat === "mdf"
        ? `raw panel · MDF ${thk}mm · ${finish === "oak" ? "oak · banding: LWLW" : "white · no banding"}`
        : mat === "back"
          ? `raw panel · veneer ${thk}mm`
          : `raw panel · plywood ${thk}mm · banding: LWLW`) + shapeNote;
    out.push({
      cabId: `panel:${pn.id}`,
      cabName: "Panel",
      name: numLabel ? `${numLabel} · ${baseName}` : baseName,
      w: Math.max(5, Math.round(finalW * 10) / 10),
      h: Math.max(5, Math.round(finalH * 10) / 10),
      qty: pack,
      material: mat,
      thickness: thk,
      // Resolve plywood & back material id through the library so extra panels with
      // the same material & thickness always merge into the existing sheet pool.
      matId: mat === "plywood" || mat === "back" ? plyMaterialById(S, pn.matId ?? null).id : undefined,
      band: mat === "plywood" ? { top: true, bottom: true, left: true, right: true } : mat === "mdf" ? mdfBand(S, finish) : {},
      holes: [],
      grooves: [],
      shape: normPoly ? "poly" : "rect",
      outline: normPoly ? normPoly.outline : [],
      grain,
      note: pack > 1 ? `${note} · pack ×${pack}` : note,
    });
  }
  return out;
}

const CUT_LIST_SLIDE_GROOVE_OVERHANG_MM = 3;

/**
 * Apply a cut-list size override to a single part while keeping machining geometry synchronized:
 * - Drawer side (slide length changed): extends non-slot slide groove to totalLength + 6mm
 *   (+3mm overhang past each end) and updates drawerSlideLengthMm.
 * - Drawer back / front (and any part with edge-anchored holes): shifts far-edge holes by
 *   the exact width/height delta so offsets from each edge stay fixed.
 */
function applySizeOverrideToPart(p: Part, so: { w: number; h: number }): Part {
  const origW = p.w;
  const origH = p.h;
  const newW = so.w;
  const newH = so.h;
  const dw = newW - origW;
  const dh = newH - origH;

  let nextGrooves = p.grooves;
  let nextSlideLen = p.drawerSlideLengthMm;

  const isDrawerSide =
    typeof p.drawerSlideLengthMm === "number" &&
    p.drawerSlideLengthMm > 0 &&
    p.grooves.some((g) => g.kind !== "slot");

  if (isDrawerSide) {
    const sampleGroove = p.grooves.find((g) => g.kind !== "slot")!;
    const horizontal = p.drawerSlideAxis
      ? p.drawerSlideAxis === "x"
      : Math.abs(sampleGroove.x2 - sampleGroove.x1) >= Math.abs(sampleGroove.y2 - sampleGroove.y1);
    const slideChanged = horizontal ? Math.abs(dw) > 0.01 : Math.abs(dh) > 0.01;
    if (slideChanged) {
      const targetLen = horizontal ? newW : newH;
      const overhangMm =
        typeof p.drawerSlideGrooveOverhangMm === "number" &&
        Number.isFinite(p.drawerSlideGrooveOverhangMm) &&
        p.drawerSlideGrooveOverhangMm >= 0
          ? p.drawerSlideGrooveOverhangMm
          : CUT_LIST_SLIDE_GROOVE_OVERHANG_MM;
      nextSlideLen = targetLen;
      nextGrooves = p.grooves.map((g) => {
        if (g.kind === "slot") return g;
        if (horizontal) {
          const shiftY = Math.abs(dh) > 0.01 && (g.y1 + g.y2) / 2 > origH / 2 ? dh : 0;
          return {
            ...g,
            x1: -overhangMm,
            x2: targetLen + overhangMm,
            y1: g.y1 + shiftY,
            y2: g.y2 + shiftY,
          };
        }
        const shiftX = Math.abs(dw) > 0.01 && (g.x1 + g.x2) / 2 > origW / 2 ? dw : 0;
        return {
          ...g,
          x1: g.x1 + shiftX,
          x2: g.x2 + shiftX,
          y1: -overhangMm,
          y2: targetLen + overhangMm,
        };
      });
    }
  }

  let nextHoles = p.holes;
  if ((Math.abs(dw) > 0.01 || Math.abs(dh) > 0.01) && p.holes.length > 0) {
    nextHoles = p.holes.map((h) => {
      const nx = Math.abs(dw) > 0.01 && h.x > origW / 2 ? Math.max(0, Math.min(newW, h.x + dw)) : h.x;
      const ny = Math.abs(dh) > 0.01 && h.y > origH / 2 ? Math.max(0, Math.min(newH, h.y + dh)) : h.y;
      return nx === h.x && ny === h.y ? h : { ...h, x: nx, y: ny };
    });
  }

  return {
    ...p,
    w: newW,
    h: newH,
    grooves: nextGrooves,
    holes: nextHoles,
    ...(nextSlideLen !== undefined ? { drawerSlideLengthMm: nextSlideLen } : {}),
    sizeOverride: { w: newW, h: newH },
  };
}

export function allParts(
  cabs: Cabinet[],
  S: Settings,
  ov: GrainOverrides = {},
  panels: PanelItem[] = [],
  rot: RotationOverrides = {},
  skip: SkipNestOverrides = {},
  size: SizeOverrides = {},
  cutList: CutListOverrides = {},
  cabinetGroups?: CabinetGroup[] | null,
): Part[] {
  // panels are top-level project parts (oak MDF panel, plyboard panel, etc.) that sit
  // outside any cabinet — they flow through cut list / nesting / DXF / BOM like cabinet parts.
  const panelParts = generatePanelParts(panels, S).map(rotatePartOnce);
  const rotated = cabs.flatMap((c) => generateCabinetParts(c, S)).map(rotatePartOnce);
  // manual cut-list 90° rotation goes BEFORE grain lock and merging, so every
  // downstream consumer (cut list merge, nesting, DXF, drilling, reports)
  // sees the rotated piece exactly as the user chose it
  const applyHandleHoles = (p: Part): Part => {
    if (S.handleHolesEnabled !== true || p.reference || p.material === "glass") return p;
    const isDrawerFront = /drawer/i.test(p.name) && /front/i.test(p.name);
    const isDoor = /\bdoor\b/i.test(p.name) && !isDrawerFront;
    if (!isDrawerFront && !isDoor) return p;
    const spacing = Math.max(32, Number(S.handleHoleSpacingMm) || 128);
    const edgeOff = Math.max(15, Number(S.handleHoleEdgeOffsetMm) || 45);
    const dia = Math.max(2, Number(S.handleHoleDiameterMm) || 5);
    const depth = Math.max(1, Number(S.handleHoleDepthMm) || p.thickness || S.mdfThk || 18);
    if (isDrawerFront) {
      if (p.w < spacing + 30 || p.h < 40) return p;
      const cy = Math.round((p.h / 2) * 10) / 10;
      const x1 = Math.round((p.w / 2 - spacing / 2) * 10) / 10;
      const x2 = Math.round((p.w / 2 + spacing / 2) * 10) / 10;
      return {
        ...p,
        holes: [
          ...p.holes,
          { x: x1, y: cy, dia, depth, kind: "handle" as const },
          { x: x2, y: cy, dia, depth, kind: "handle" as const },
        ],
      };
    }
    // Door: place 2 vertical holes opposite hinge cups
    if (p.h < spacing + 30 || p.w < edgeOff + 25) return p;
    const hingeHoles = p.holes.filter((h) => h.kind === "hinge");
    const avgHingeX = hingeHoles.length
      ? hingeHoles.reduce((s, h) => s + h.x, 0) / hingeHoles.length
      : /\bL\b/i.test(p.name)
        ? 0
        : p.w;
    const hx = Math.round((avgHingeX < p.w / 2 ? p.w - edgeOff : edgeOff) * 10) / 10;
    const y1 = Math.round((p.h / 2 - spacing / 2) * 10) / 10;
    const y2 = Math.round((p.h / 2 + spacing / 2) * 10) / 10;
    return {
      ...p,
      holes: [
        ...p.holes,
        { x: hx, y: y1, dia, depth, kind: "handle" as const },
        { x: hx, y: y2, dia, depth, kind: "handle" as const },
      ],
    };
  };
  const withHandles = S.handleHolesEnabled === true ? [...panelParts, ...rotated].map(applyHandleHoles) : [...panelParts, ...rotated];
  const outRaw = applyGrain(applyManualRotation(withHandles, rot), S, ov);
  const tapeThk =
    S.edgeBandDeductionEnabled === true &&
    typeof S.edgeBandThicknessMm === "number" &&
    Number.isFinite(S.edgeBandThicknessMm) &&
    S.edgeBandThicknessMm > 0
      ? Math.min(5, S.edgeBandThicknessMm)
      : 0;
  const outDed = tapeThk <= 0
    ? outRaw
    : outRaw.map((p) => {
        const deductW = (p.band.left ? tapeThk : 0) + (p.band.right ? tapeThk : 0);
        const deductH = (p.band.top ? tapeThk : 0) + (p.band.bottom ? tapeThk : 0);
        if (deductW <= 0 && deductH <= 0) return p;
        const nw = Math.max(10, Math.round((p.w - deductW) * 100) / 100);
        const nh = Math.max(10, Math.round((p.h - deductH) * 100) / 100);
        const tag = ` · cut −${deductW > 0 ? `${Math.round(deductW * 10) / 10}W` : ""}${deductW > 0 && deductH > 0 ? "/" : ""}${deductH > 0 ? `${Math.round(deductH * 10) / 10}H` : ""} tape`;
        return { ...p, w: nw, h: nh, note: `${p.note}${tag}` };
      });
  const out = cabinetGroups && cabinetGroups.length > 0 ? stampPartGroups(outDed, cabs, cabinetGroups) : outDed;
  if (Object.keys(skip).length === 0 && Object.keys(size).length === 0 && Object.keys(cutList).length === 0) return out;
  return out.map((p) => {
    // canonicalId is the STABLE pre-override id — captured before the size
    // override changes w/h, so every cut-list toggle keeps targeting this row
    let q: Part = { ...p, canonicalId: canonicalPartId(p) };
    const cid = partToggleId(q);
    if (skip[cid]) q = { ...q, skipNest: true };
    const so = size[cid];
    if (so && Number.isFinite(so.w) && so.w > 0 && Number.isFinite(so.h) && so.h > 0) {
      q = applySizeOverrideToPart(q, so);
    }
    const cut = cutList[cid];
    if (cut) {
      q = {
        ...q,
        ...(cut.number !== undefined ? { partNumber: cut.number } : {}),
        ...(Number.isFinite(cut.qty) ? { qty: Math.max(1, Math.round(cut.qty!)) } : {}),
      };
    }
    return q;
  });
}
export function allPartsMerged(
  cabs: Cabinet[],
  S: Settings,
  ov: GrainOverrides = {},
  panels: PanelItem[] = [],
  rot: RotationOverrides = {},
  skip: SkipNestOverrides = {},
  size: SizeOverrides = {},
  cutList: CutListOverrides = {},
  cabinetGroups?: CabinetGroup[] | null,
): Part[] {
  const merged = mergePieces(allParts(cabs, S, ov, panels, rot, skip, size, {}, cabinetGroups));
  if (Object.keys(skip).length === 0 && Object.keys(cutList).length === 0) return merged;
  return merged.map((p) => {
    let q: Part = p;
    const cid = partToggleId(p);
    if (skip[cid]) q = { ...q, skipNest: true };
    const cut = cutList[cid];
    if (cut) {
      q = {
        ...q,
        ...(cut.number !== undefined ? { partNumber: cut.number } : {}),
        ...(Number.isFinite(cut.qty) ? { qty: Math.max(1, Math.round(cut.qty!)) } : {}),
      };
    }
    return q;
  });
}

/**
 * Cuttable project parts list for Cut List, Sheet Nesting, CNC Sim, and sheet-based BOM.
 * Room Elements (continuous plinth fascia, wall fillers, countertops) are intentionally excluded.
 */
export function allProjectPartsMerged(
  cabs: Cabinet[],
  S: Settings,
  project?: ProjectInfo | null,
  ov: GrainOverrides = {},
  panels: PanelItem[] = project?.panels ?? [],
  rot: RotationOverrides = {},
  skip: SkipNestOverrides = {},
  size: SizeOverrides = {},
  cutList: CutListOverrides = {},
): Part[] {
  const base = allPartsMerged(cabs, S, ov, panels, rot, skip, size, cutList, project?.cabinetGroups).filter(isCuttablePart);
  if (!project?.miterAssemblies?.length) return base;
  const activeProfile = S.machineProfiles?.find((m) => m.id === S.activeMachineProfileId) ?? null;
  const miterParts = buildMiterPartsForProject(project.miterAssemblies, activeProfile);
  if (!miterParts.length) return base;
  return [...base, ...miterParts].filter(isCuttablePart);
}

/* ================= drilling ================= */

export interface DrillOp {
  cabName: string;
  part: string;
  material: string;
  instance: number;
  x: number;
  y: number;
  dia: number;
  depth: number;
  type: string;
}

export function drillOps(
  cabs: Cabinet[],
  S: Settings,
  ov: GrainOverrides = {},
  panels: PanelItem[] = [],
  rot: RotationOverrides = {},
): DrillOp[] {
  const ops: DrillOp[] = [];
  allParts(cabs, S, ov, panels, rot).forEach((p) => {
    for (let i = 0; i < p.qty; i++) {
      p.holes.forEach((h) =>
        ops.push({ cabName: p.cabName, part: p.name, material: p.material, instance: i + 1, x: h.x, y: h.y, dia: h.dia, depth: h.depth, type: h.kind }),
      );
      p.grooves.forEach((g) =>
        ops.push({ cabName: p.cabName, part: p.name, material: p.material, instance: i + 1, x: -1, y: g.y1, dia: g.width, depth: g.kind === "back-groove" ? 8 : 10, type: g.kind === "slot" ? "slot" : "groove" }),
      );
    }
  });
  return ops;
}

export function totalBandingM(
  cabs: Cabinet[],
  S: Settings,
  ov: GrainOverrides = {},
  panels: PanelItem[] = [],
  rot: RotationOverrides = {},
): number {
  let band = 0;
  allParts(cabs, S, ov, panels, rot).forEach((p) => {
    band += ((p.band.top ? p.w : 0) + (p.band.bottom ? p.w : 0) + (p.band.left ? p.h : 0) + (p.band.right ? p.h : 0)) * p.qty;
  });
  return band / 1000;
}

export interface BandingByMaterialRow {
  /** material name — e.g. "Plywood White", "Oak Plywood", "MDF Oak" (white MDF never appears) */
  material: string;
  mm: number;
  meters: number;
  isPlywood: boolean;
  matId: string | null;
}

/**
 * Edge banding meters broken down PER MATERIAL, named after the material:
 * plywood rows use the plywood material's user name; MDF rows are split by
 * finish — "MDF Oak" (banded) only, since white MDF is never banded.
 */
export function bandingByMaterial(
  cabs: Cabinet[],
  S: Settings,
  ov: GrainOverrides = {},
  panels: PanelItem[] = [],
  rot: RotationOverrides = {},
): BandingByMaterialRow[] {
  const agg = new Map<string, { mm: number; matId: string | null; isPlywood: boolean }>();
  allParts(cabs, S, ov, panels, rot).forEach((p) => {
    const mm = ((p.band.top ? p.w : 0) + (p.band.bottom ? p.w : 0) + (p.band.left ? p.h : 0) + (p.band.right ? p.h : 0)) * p.qty;
    if (mm <= 0) return;
    let key: string;
    let isPlywood = false;
    let matId: string | null = null;
    if (p.material === "plywood") {
      const pm = plyMaterialById(S, p.matId ?? null);
      key = pm.name;
      isPlywood = true;
      matId = pm.id;
    } else if (p.material === "mdf") {
      const banded = p.band.top || p.band.bottom || p.band.left || p.band.right;
      if (!banded) return; // white MDF — never banded
      key = "MDF Oak";
    } else {
      return; // veneer back is never banded
    }
    const cur = agg.get(key) ?? { mm: 0, matId, isPlywood };
    cur.mm += mm;
    agg.set(key, cur);
  });
  return [...agg.entries()]
    .map(([material, v]) => ({ material, mm: v.mm, meters: v.mm / 1000, isPlywood: v.isPlywood, matId: v.matId }))
    .sort((a, b) => b.mm - a.mm);
}

/* ================= validation ================= */

export function validateCabinet(c: Cabinet, S: Settings): { level: "err" | "warn"; msg: string }[] {
  const out: { level: "err" | "warn"; msg: string }[] = [];
  const cabS = resolveCabinetShelfSettings(c, S);
  const BH = boxHeight(c, S);
  const sum = c.rows.reduce((a, r) => a + r.h, 0);
  if (stackOn(c)) {
    // stacked boxes: each box's rows must sum to its own carcass height
    const heights = stackedHeights(c);
    if (Math.abs(stackTotal(c) - c.height) > 0.5)
      out.push({ level: "err", msg: `Boxes Σ ${Math.round(stackTotal(c))}mm ≠ cabinet height ${Math.round(c.height)}mm` });
    heights.forEach((bh, bi) => {
      const bsum = c.rows.filter((r) => (r.box ?? 0) === bi).reduce((a, r) => a + r.h, 0);
      const target = bi === 0 ? bh - kickH(c, S) : bh;
      if (Math.abs(bsum - target) > 0.5)
        out.push({
          level: "err",
          msg: `Box ${bi + 1}: rows Σ ${Math.round(bsum)}mm ≠ box ${Math.round(target)}mm = ${Math.round(Math.abs(target - bsum))}mm ${bsum < target ? "missing" : "over"}`,
        });
    });
    if (c.rows.some((r) => (r.box ?? 0) >= heights.length))
      out.push({ level: "err", msg: "A row is assigned to a box that no longer exists" });
  } else if (Math.abs(sum - BH) > 0.5) {
    const diff = Math.round(Math.abs(BH - sum));
    const dir = sum < BH ? "missing" : "over";
    out.push({ level: "err", msg: `Row heights Σ ${Math.round(sum)}mm ≠ box height ${Math.round(BH)}mm = ${diff}mm ${dir}` });
  }
  if (c.width <= 0 || c.height <= 0) out.push({ level: "err", msg: "Dimensions must be greater than zero" });
  if (c.depth < 50) out.push({ level: "err", msg: "Cabinet depth must be at least 50mm" });
  if (c.rows.length === 0) out.push({ level: "warn", msg: "No rows defined — empty carcass" });
  // unsupported combinations — the generator silently picks corner geometry
  // over stacked boxes, and stacked L/C bodies lose their side notch
  if (stackOn(c) && isCorner(c.type))
    out.push({ level: "err", msg: "Stacked boxes are not supported on corner cabinets" });
  else if (stackOn(c) && isNotched(c.type))
    out.push({ level: "warn", msg: "Stacked boxes drop the L/C side notch — use one box" });
  if (isNotched(c.type)) {
    if (c.type === "L" && (c.lCutW <= 0 || c.lCutH <= 0)) out.push({ level: "warn", msg: "L notch is zero — panel will be a plain rectangle" });
    if (c.type === "C" && c.cCutOffsetFromBottom + c.cCutMidH > BH - c.cCutTopH)
      out.push({ level: "warn", msg: "C mid notch overlaps the top notch — it will be clipped" });
  }
  if ((c.slot ?? "none") !== "none" && (isCorner(c.type) || isNotched(c.type)))
    out.push({ level: "warn", msg: "Linear slot is skipped on corner / notched side panels" });
  c.rows.forEach((r, i) => {
    const lays = columnLayout(c, r, S);
    const used = lays.reduce((a, l) => a + l.w, 0) + Math.max(0, lays.length - 1) * S.bodyThk;
    if (lays.length > 1 && used > c.width - 2 * S.bodyThk + 1)
      out.push({ level: "err", msg: `Row ${i + 1}: columns Σ ${Math.round(used)}mm exceed inner width ${Math.round(c.width - 2 * S.bodyThk)}mm` });
    lays.forEach((lay, ci) => {
      const col = lay.col;
      const label = lays.length > 1 ? `Row ${i + 1} col ${ci + 1}` : `Row ${i + 1}`;
      const faceW = lays.length === 1 ? c.width : columnFaceWidth(c, lay, S);
      if (isNarrowEmptyCabinet(c)) return;
      if (columnHasDrawers(col)) {
        const fh = col.drawers.reduce((a, d) => a + d.frontHeight, 0);
        if (Math.abs(fh - r.h) > 20) out.push({ level: "warn", msg: `${label}: drawer fronts Σ${Math.round(fh)}mm vs row ${Math.round(r.h)}mm` });
        col.drawers.forEach((d, di) => {
          if (d.slideDepthCm * 10 > c.depth) out.push({ level: "warn", msg: `${label}: ${d.slideDepthCm * 10}mm slide deeper than cabinet (${c.depth}mm)` });
          // hardware profile checks — an explicitly selected profile must cover
          // this length, and unverified (local) numbers are called out
          if (d.profileId) {
            const prof = drawerProfileOf(d, S);
            const lengthCm = Math.round(d.slideDepthCm);
            const profileIssues = validateDrawerProfile(prof).filter((issue) => issue.lengthCm === lengthCm);
            for (const issue of profileIssues) {
              out.push({
                level: issue.level === "error" ? "err" : "warn",
                msg: `${label}: drawer ${di + 1} — ${prof.brand} ${prof.model}: ${issue.message}`,
              });
            }
            if (!prof.verified) {
              out.push({ level: "warn", msg: `${label}: drawer ${di + 1} uses UNVERIFIED profile "${prof.brand} ${prof.model}" — verify against the manufacturer drawing` });
            }
            // Existing drawers follow edits to their selected live profile.
            const live = S.drawerProfiles?.find((p) => p.id === d.profileId);
            if (d.pinnedProfileSig && live && d.pinnedProfileSig !== profileSignature(live)) {
              out.push({ level: "warn", msg: `${label}: drawer ${di + 1} — library profile "${prof.brand} ${prof.model}" changed since assignment; this drawer now uses the updated configuration.` });
            }
          }
        });
        // slide-hole sanity — resolved with the SAME resolver as the drilling;
        // holes that would miss the panel or fall outside the row must be
        // flagged, not silently clamped away
        {
          const Dv = effectiveCarcassDepth(c, S);
          const bkV = drawerBank(col, r.h, S);
          col.drawers.forEach((d, di) => {
            const drawerSettings = drawerSettingsFor(d, S, c.isKitchen, c);
            const pat = resolveSlidePatternX(d, c.isKitchen, drawerSettings, c);
            const bad = pat.filter((v) => !Number.isFinite(v) || v < 0);
            if (bad.length) out.push({ level: "warn", msg: `${label}: drawer ${di + 1} slide-hole X has invalid values (${bad.join(", ")}) — check Settings → Drilling` });
            const maxX = Math.max(...pat);
            if (Number.isFinite(maxX) && maxX > Dv) out.push({ level: "warn", msg: `${label}: drawer ${di + 1} slide-hole X ${maxX}mm exceeds carcass depth ${Math.round(Dv)}mm — holes would miss the panel` });
            const hy = bkV.y + effectiveDrawerHoleY(d, col.drawers, c.isKitchen, di, S, c);
            if (hy > r.h - 12) out.push({ level: "warn", msg: `${label}: drawer ${di + 1} slide holes at Y ${Math.round(hy)}mm fall outside the row (${Math.round(r.h)}mm)` });
          });
        }
        if (findNearestDrawerDepth(c.depth) < 25) out.push({ level: "warn", msg: `${label}: too shallow for any slide` });
      } else if (col.door && !col.fixed) {
        const { w: dw, h: dh } = doorDims(faceW, r.h, col.door, S);
        if (dw < 130) out.push({ level: "warn", msg: `${label}: door leaf ${Math.round(dw)}mm wide (too narrow)` });
        if (dw > 620) out.push({ level: "warn", msg: `${label}: door leaf ${Math.round(dw)}mm wide (consider double)` });
        if (col.door.material === "mdf") {
          const maxMdfLong = Math.max(S.materialSheets?.mdf?.w ?? 1220, S.materialSheets?.mdf?.h ?? 3050, 3050) - 2 * Math.max(0, S.sheetMargin || 0);
          const maxMdfShort = Math.min(S.materialSheets?.mdf?.w ?? 1220, S.materialSheets?.mdf?.h ?? 3050) - 2 * Math.max(0, S.sheetMargin || 0);
          if (Math.max(dw, dh) > maxMdfLong + 0.5 || Math.min(dw, dh) > maxMdfShort + 0.5) {
            out.push({ level: "warn", msg: `${label}: MDF door ${Math.round(dw)}×${Math.round(dh)}mm exceeds max MDF sheet (${Math.round(maxMdfShort)}×${Math.round(maxMdfLong)}mm usable)` });
          }
        }
        if (col.door.material !== "poly" && dh >= 900 && doorHingeCount(dh) < 3) out.push({ level: "warn", msg: `${label}: tall door needs 3 hinges` });
        if (col.door.material === "mdf") {
          const nH = effectiveHingeCount(col.door, dh);
          const spanH = col.door.full ? BH : r.h;
          const doorStartY = col.door.full ? 0 : c.rows.slice(0, i).reduce((acc, rr) => acc + rr.h, 0);
          const bands = collectDoorObstacleBands(c, S, col, doorStartY, spanH, !!col.door.full);
          const solved = solveMdfHingePositions(dh, hingeCupYs(dh, nH), bands, S.hingeCupDiameter, S.doorGap, doorStartY);
          if (solved.hasConflict) {
            out.push({ level: "warn", msg: `${label}: MDF door hinge position conflicts with internal shelf — adjust shelf height or hinge count` });
          }
        }
      }
      if (!columnHasDrawers(col) && col.shelves > 0) {
        const gap = shelfGap(r.h, col.shelves, cabS);
        if (gap < cabS.shelfGapMin - 25 || gap > cabS.shelfGapMax + 25)
          out.push({ level: "warn", msg: `${label}: shelf gap ${Math.round(gap)}mm outside ${cabS.shelfGapMin}–${cabS.shelfGapMax}mm` });
      }
    });
  });
  if (effectiveHasBack(c) && !stackOn(c)) {
    const rawW = Math.max(200, S.materialSheets?.back?.w ?? S.sheetW ?? 1220);
    const rawH = Math.max(200, S.materialSheets?.back?.h ?? S.sheetH ?? 2440);
    const rawLong = Math.max(2440, rawW, rawH);
    const rawShort = Math.max(1220, Math.min(rawW, rawH));
    const margin = Math.max(0, S.sheetMargin || 0);
    const usableLong = Math.max(rawW, rawH) - 2 * margin;
    const usableShort = Math.min(rawW, rawH) - 2 * margin;
    const fitsRaw = Math.max(c.width, BH) <= rawLong + 0.01 && Math.min(c.width, BH) <= rawShort + 0.01;
    const fitsUsable = Math.max(c.width, BH) <= usableLong + 0.5 && Math.min(c.width, BH) <= usableShort + 0.5;
    if (!fitsRaw) {
      out.push({
        level: "warn",
        msg: c.splitBack !== false
          ? `Oversized back (${Math.round(c.width)}×${Math.round(BH)}mm) exceeds 2440×1220mm — will auto-split into Back A + Back B to fit sheet`
          : `Oversized back (${Math.round(c.width)}×${Math.round(BH)}mm) exceeds raw sheet (${Math.round(rawShort)}×${Math.round(rawLong)}mm) — enable Auto-Split Back`,
      });
    } else if (!fitsUsable) {
      out.push({
        level: "warn",
        msg: `Tight-margin back (${Math.round(c.width)}×${Math.round(BH)}mm) kept as 1 piece — fits raw sheet with less than ${Math.round(margin)}mm margin; verify clamps before cutting`,
      });
    }
  }
  return out;
}
