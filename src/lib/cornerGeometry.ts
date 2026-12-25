import type { Cabinet, CornerCabinetSpec, CornerCabinetStyle, CornerHardwareOverlay } from "../types";

export const CORNER_MIN_VERTICES = 3;
export const CORNER_MAX_VERTICES = 12;
export const CORNER_MIN_EDGE_MM = 20;
export const CORNER_MIN_AREA_MM2 = 10_000;

export const CORNER_INCH_MM = 25.4;
export const CORNER_REF_WALL_SIZES = [
  { label: '33"', mm: 838 },
  { label: '36"', mm: 914 },
  { label: '42"', mm: 1067 },
] as const;

export const CORNER_REF_DEPTH_SIZES = [
  { label: '12"', mm: 305 },
  { label: '24"', mm: 610 },
] as const;

export const CORNER_REF_HEIGHT_SIZES = [
  { label: '30"', mm: 762 },
  { label: '36"', mm: 914 },
  { label: '42"', mm: 1067 },
] as const;

export const CORNER_BLIND_DOOR_SIZES = [
  { label: '12"', mm: 305 },
  { label: '15"', mm: 381 },
  { label: '18"', mm: 457 },
] as const;

export interface CornerStyleMeta {
  id: CornerCabinetStyle;
  label: string;
  shortDesc: string;
  sidesHint: string;
  isBlindBox: boolean;
  supportsBackChamfer: boolean;
  defaultHardware: CornerHardwareOverlay;
}

export const CORNER_STYLE_META: Record<CornerCabinetStyle, CornerStyleMeta> = {
  diagonal: {
    id: "diagonal",
    label: "Diagonal",
    shortDesc: "45° front door, optional back chamfer",
    sidesHint: "5–6 sides",
    isBlindBox: false,
    supportsBackChamfer: true,
    defaultHardware: "none",
  },
  lazySusan: {
    id: "lazySusan",
    label: "Lazy Susan",
    shortDesc: "L-corner with bi-fold door & pie tray",
    sidesHint: "6–7 sides",
    isBlindBox: false,
    supportsBackChamfer: true,
    defaultHardware: "lazySusanPie",
  },
  magic: {
    id: "magic",
    label: "Magic",
    shortDesc: "90° L-corner, optional back chamfer",
    sidesHint: "6–7 sides",
    isBlindBox: false,
    supportsBackChamfer: true,
    defaultHardware: "magicBasket",
  },
  blindBase: {
    id: "blindBase",
    label: "Blind Base",
    shortDesc: "Fixed blind panel + 12/15/18\" door",
    sidesHint: "4-sided box",
    isBlindBox: true,
    supportsBackChamfer: false,
    defaultHardware: "none",
  },
  leMans: {
    id: "leMans",
    label: "LeMans",
    shortDesc: "Blind box with curved kidney pull-out",
    sidesHint: "4-sided box",
    isBlindBox: true,
    supportsBackChamfer: false,
    defaultHardware: "leMansKidney",
  },
  custom: {
    id: "custom",
    label: "Custom",
    shortDesc: "Free-draw any 3–12 sided polygon",
    sidesHint: "3–12 sides",
    isBlindBox: false,
    supportsBackChamfer: false,
    defaultHardware: "none",
  },
};

export const CORNER_STYLE_ORDER: CornerCabinetStyle[] = [
  "diagonal",
  "lazySusan",
  "magic",
  "blindBase",
  "leMans",
  "custom",
];

/** Round to 0.1 mm for clean CAD values without floating-point drift. */
const r1 = (n: number): number => Math.round(n * 10) / 10;

export function mmToInchLabel(mm: number): string {
  const inches = mm / CORNER_INCH_MM;
  return `${Math.round(inches * 10) / 10}"`;
}

export function polygonSignedArea(pts: [number, number][]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

export function polygonArea(pts: [number, number][]): number {
  return Math.abs(polygonSignedArea(pts));
}

export function polygonBounds(pts: [number, number][]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  w: number;
  d: number;
} {
  if (pts.length === 0) return { minX: 0, minY: 0, maxX: 0, maxY: 0, w: 0, d: 0 };
  let minX = pts[0][0];
  let maxX = pts[0][0];
  let minY = pts[0][1];
  let maxY = pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY, w: r1(maxX - minX), d: r1(maxY - minY) };
}

/** Translate polygon so minX=0 and minY=0, keeping consistent positive (CCW) winding. */
export function normalizeOutline(pts: [number, number][]): {
  outline: [number, number][];
  w: number;
  d: number;
} {
  if (pts.length < 3) return { outline: pts.map(([x, y]) => [r1(x), r1(y)]), w: 0, d: 0 };
  const b = polygonBounds(pts);
  let out: [number, number][] = pts.map(([x, y]) => [r1(x - b.minX), r1(y - b.minY)]);
  // Ensure positive signed area (CCW in math coords where +Y is down means CW visually, matching legacy pentagonOutline)
  if (polygonSignedArea(out) < 0) out = out.reverse();
  const b2 = polygonBounds(out);
  return { outline: out, w: b2.w, d: b2.d };
}

/** Mirror a polygon horizontally around its bounding width. */
export function flipOutlineX(pts: [number, number][]): [number, number][] {
  const b = polygonBounds(pts);
  const flipped = pts.map(([x, y]) => [r1(b.maxX - (x - b.minX)), r1(y)] as [number, number]);
  return normalizeOutline(flipped).outline;
}

export function edgeLengths(pts: [number, number][]): number[] {
  const out: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    out.push(r1(Math.hypot(x2 - x1, y2 - y1)));
  }
  return out;
}

/** Interior turn angle (degrees) at each vertex i. */
export function vertexAnglesDeg(pts: [number, number][]): number[] {
  const n = pts.length;
  if (n < 3) return [];
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const pPrev = pts[(i - 1 + n) % n];
    const pCurr = pts[i];
    const pNext = pts[(i + 1) % n];
    const v1x = pPrev[0] - pCurr[0];
    const v1y = pPrev[1] - pCurr[1];
    const v2x = pNext[0] - pCurr[0];
    const v2y = pNext[1] - pCurr[1];
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 < 1e-6 || l2 < 1e-6) {
      out.push(0);
      continue;
    }
    const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (l1 * l2)));
    out.push(Math.round((Math.acos(cos) * 180) / Math.PI));
  }
  return out;
}

/** Default spec when a user activates a corner cabinet preset. */
export function defaultCornerSpec(
  style: CornerCabinetStyle = "diagonal",
  cab?: Pick<Cabinet, "width" | "depth" | "cornerSpec">,
): CornerCabinetSpec {
  const prev = cab?.cornerSpec;
  const backRightMm = Math.max(200, Math.round(prev?.backRightMm ?? (cab ? cab.width : 914)));
  const backLeftMm = Math.max(200, Math.round(prev?.backLeftMm ?? (cab ? cab.depth : 914)));
  const returnDepthMm = Math.max(
    180,
    Math.min(
      Math.min(backLeftMm, backRightMm) - 80,
      Math.round(prev?.returnDepthMm ?? Math.min(610, Math.round(Math.min(backLeftMm, backRightMm) * 0.66))),
    ),
  );
  const meta = CORNER_STYLE_META[style];
  const defaultDoorOpen = style === "blindBase" ? 381 : style === "leMans" ? 457 : undefined;
  const doorOpeningMm = prev?.doorOpeningMm ?? defaultDoorOpen;
  const blindPanelMm =
    prev?.blindPanelMm ?? (meta.isBlindBox ? Math.max(150, Math.round(backRightMm - (doorOpeningMm ?? 381) - 50)) : undefined);

  return {
    style,
    hand: prev?.hand ?? "left",
    backLeftMm,
    backRightMm,
    returnDepthMm,
    backChamferMm: meta.supportsBackChamfer ? Math.max(0, Math.round(prev?.backChamferMm ?? 0)) : 0,
    doorOpeningMm,
    blindPanelMm,
    fillerMm: prev?.fillerMm ?? (meta.isBlindBox ? 50 : 0),
    hardwareOverlay: meta.defaultHardware,
    lazySusanSpindleHole: style === "lazySusan" ? (prev?.lazySusanSpindleHole ?? false) : false,
    syncScope: prev?.syncScope ?? "full",
    basePreset: style === "custom" ? (prev?.basePreset ?? "diagonal") : style,
    customOutline: style === "custom" ? prev?.customOutline : undefined,
    constructionMethod: prev?.constructionMethod,
  };
}

export interface CornerCalcSummary {
  totalLeftMm: number;
  totalRightMm: number;
  /** e5 — Straight wall part along Left edge (before back chamfer). */
  straightLeftMm: number;
  /** e1 — Straight wall part along Top/Right edge (before back chamfer). */
  straightRightMm: number;
  cutbackLeftMm: number;
  cutbackRightMm: number;
  /** e4 — Return depth along bottom/left side. */
  returnLeftMm: number;
  /** e2 — Return depth along right side. */
  returnRightMm: number;
  hasBackChamfer: boolean;
  /** Automatically calculated e3 (Front Diagonal edge for diagonal corner, or L-wing opening sum for L-corner). */
  autoSide5Mm: number;
  /** Automatically calculated e6 (Back Chamfer bevel length, 0 when no back chamfer). */
  autoSide6Mm: number;
  /** Minimum perpendicular clearance between back chamfer endpoints and front diagonal (mm). */
  diagonalClearanceMm: number;
  /** True when the back chamfer gets too close (< 20 mm) or crosses the front diagonal. */
  hasOverlapWarning: boolean;
  isE3Manual: boolean;
  isE6Manual: boolean;
  sideCount: number;
}

/**
 * Signed distance from point P to the infinite front diagonal line through A=(W, retD) and B=(retW, D).
 * Positive when P lies on the back (safe) side of the front diagonal.
 */
function backClearanceToFrontDiag(
  px: number,
  py: number,
  W: number,
  D: number,
  retW: number,
  retD: number,
): number {
  const dx = W - retW;
  const dy = retD - D;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return 0;
  return ((px - retW) * dy - (py - D) * dx) / len;
}

/**
 * Single source of truth for the corner dimension calculator.
 * For Diagonal corners, cutback may go all the way up to Total - 20 mm so straight
 * back walls (e1, e5) can freely be 210 mm even when returns (e2, e4) are 360 mm!
 * L-shaped corners (Lazy Susan / Magic) retain the tighter inside-step limit.
 */
export function computeCornerCalcSummary(spec: CornerCabinetSpec): CornerCalcSummary {
  const isL = spec.style === "lazySusan" || spec.style === "magic";
  const minWall = isL ? 260 : 120;
  const minRet = isL ? 100 : 40;
  const totalLeftMm = Math.max(minWall, Math.round(spec.backLeftMm));
  const totalRightMm = Math.max(minWall, Math.round(spec.backRightMm));
  const retLeftRaw = spec.returnDepthLeftMm ?? spec.returnDepthMm;
  const retRightRaw = spec.returnDepthRightMm ?? spec.returnDepthMm;
  const returnLeftMm = Math.max(minRet, Math.min(totalRightMm - 20, Math.round(retLeftRaw)));
  const returnRightMm = Math.max(minRet, Math.min(totalLeftMm - 20, Math.round(retRightRaw)));

  // Cutback along Left wall (Y axis) and Top/Right wall (X axis)
  const rawCutL =
    spec.backLeftStraightMm !== undefined
      ? totalLeftMm - spec.backLeftStraightMm
      : spec.backChamferMm;
  const rawCutR =
    spec.backRightStraightMm !== undefined
      ? totalRightMm - spec.backRightStraightMm
      : spec.backChamferMm;

  // L-corners have an internal notch at (retW, retD); Diagonal corners only need 20 mm straight wall
  const maxCutL = isL ? Math.max(0, totalLeftMm - returnRightMm - 20) : Math.max(0, totalLeftMm - 20);
  const maxCutR = isL ? Math.max(0, totalRightMm - returnLeftMm - 20) : Math.max(0, totalRightMm - 20);
  const cutbackLeftMm = Math.max(0, Math.min(maxCutL, Math.round(rawCutL)));
  const cutbackRightMm = Math.max(0, Math.min(maxCutR, Math.round(rawCutR)));

  const straightLeftMm = totalLeftMm - cutbackLeftMm;
  const straightRightMm = totalRightMm - cutbackRightMm;
  const hasBackChamfer = cutbackLeftMm > 0 || cutbackRightMm > 0;

  // Front diagonal e3 connects (totalRight, returnRight) <-> (returnLeft, totalLeft)
  const autoSide5Mm = r1(Math.hypot(totalRightMm - returnLeftMm, totalLeftMm - returnRightMm));
  const autoSide6Mm = hasBackChamfer ? r1(Math.hypot(cutbackRightMm, cutbackLeftMm)) : 0;

  let diagonalClearanceMm = 999;
  let hasOverlapWarning = false;
  if (!isL && spec.style === "diagonal") {
    const c1 = backClearanceToFrontDiag(0, hasBackChamfer ? cutbackLeftMm : 0, totalRightMm, totalLeftMm, returnLeftMm, returnRightMm);
    const c2 = backClearanceToFrontDiag(hasBackChamfer ? cutbackRightMm : 0, 0, totalRightMm, totalLeftMm, returnLeftMm, returnRightMm);
    diagonalClearanceMm = r1(Math.min(c1, c2));
    hasOverlapWarning = diagonalClearanceMm < 20;
  }

  const sideCount = isL
    ? (hasBackChamfer ? 7 : 6)
    : spec.style === "diagonal"
      ? (hasBackChamfer ? 6 : 5)
      : 4;

  return {
    totalLeftMm,
    totalRightMm,
    straightLeftMm,
    straightRightMm,
    cutbackLeftMm,
    cutbackRightMm,
    returnLeftMm,
    returnRightMm,
    hasBackChamfer,
    autoSide5Mm,
    autoSide6Mm,
    diagonalClearanceMm,
    hasOverlapWarning,
    isE3Manual: spec.manualSide3Mm !== undefined && spec.manualSide3Mm > 0,
    isE6Manual: spec.manualSide6Mm !== undefined && spec.manualSide6Mm > 0,
    sideCount,
  };
}

/**
 * Solve Total W / Total D so front diagonal e3 equals targetE3Mm while keeping
 * e1 (straightRight), e5 (straightLeft), e2 (returnRight), and e4 (returnLeft) fixed.
 */
export function solveManualE3(spec: CornerCabinetSpec, targetE3Mm: number): Partial<CornerCabinetSpec> {
  const target = Math.max(40, r1(targetE3Mm));
  const calc = computeCornerCalcSummary(spec);
  const e1 = calc.straightRightMm;
  const e5 = calc.straightLeftMm;
  const e2 = calc.returnRightMm;
  const e4 = calc.returnLeftMm;
  const dx = Math.max(0, calc.totalRightMm - e4);
  const dy = Math.max(0, calc.totalLeftMm - e2);
  let newDx: number;
  let newDy: number;
  if (dx < 10 || dy < 10 || Math.abs(dx - dy) < 2) {
    newDx = target / Math.SQRT2;
    newDy = target / Math.SQRT2;
  } else {
    const cur = Math.hypot(dx, dy);
    const factor = target / cur;
    newDx = dx * factor;
    newDy = dy * factor;
  }
  const nextW = Math.max(120, Math.round(e4 + newDx));
  const nextD = Math.max(120, Math.round(e2 + newDy));
  if (calc.hasBackChamfer) {
    const cR = Math.max(0, nextW - e1);
    const cL = Math.max(0, nextD - e5);
    return {
      backRightMm: nextW,
      backLeftMm: nextD,
      backRightStraightMm: Math.max(20, Math.min(nextW - 20, e1)),
      backLeftStraightMm: Math.max(20, Math.min(nextD - 20, e5)),
      backChamferMm: Math.max(cR, cL),
      manualSide3Mm: target,
    };
  }
  return {
    backRightMm: nextW,
    backLeftMm: nextD,
    backRightStraightMm: nextW,
    backLeftStraightMm: nextD,
    backChamferMm: 0,
    manualSide3Mm: target,
  };
}

/**
 * Solve Total W / Total D so back chamfer e6 equals targetE6Mm while keeping
 * e1 (straightRight), e5 (straightLeft), e2 (returnRight), and e4 (returnLeft) fixed.
 */
export function solveManualE6(spec: CornerCabinetSpec, targetE6Mm: number): Partial<CornerCabinetSpec> {
  const target = Math.max(30, r1(targetE6Mm));
  const calc = computeCornerCalcSummary(spec);
  const e1 = calc.straightRightMm;
  const e5 = calc.straightLeftMm;
  const cR = calc.cutbackRightMm;
  const cL = calc.cutbackLeftMm;
  let newCR: number;
  let newCL: number;
  if (cR < 10 || cL < 10 || Math.abs(cR - cL) < 2) {
    newCR = target / Math.SQRT2;
    newCL = target / Math.SQRT2;
  } else {
    const cur = Math.hypot(cR, cL);
    const factor = target / cur;
    newCR = cR * factor;
    newCL = cL * factor;
  }
  const cRRound = Math.max(20, Math.round(newCR));
  const cLRound = Math.max(20, Math.round(newCL));
  const nextW = Math.max(120, e1 + cRRound);
  const nextD = Math.max(120, e5 + cLRound);
  return {
    backRightMm: nextW,
    backLeftMm: nextD,
    backRightStraightMm: e1,
    backLeftStraightMm: e5,
    backChamferMm: Math.max(cRRound, cLRound),
    manualSide6Mm: target,
  };
}

export interface CornerEdgeLabel {
  /** Short canonical edge label, e.g. "e1", "e2", ..., "e6". */
  code: string;
  role: "wall" | "return" | "frontDiag" | "backChamfer" | "notch" | "custom";
  isAuto: boolean;
  isManual: boolean;
}

/**
 * Returns canonical e1..eN edge labels aligned to polygon vertex index i -> (i+1)%N,
 * respecting Left vs Right hand mirroring so labels always match the user's e1–e6 drawing.
 */
export function getCornerEdgeLabels(spec: CornerCabinetSpec, edgeCount: number): CornerEdgeLabel[] {
  const isE3Manual = spec.manualSide3Mm !== undefined && spec.manualSide3Mm > 0;
  const isE6Manual = spec.manualSide6Mm !== undefined && spec.manualSide6Mm > 0;

  if (spec.style === "diagonal" && (edgeCount === 6 || edgeCount === 5)) {
    const leftMap: CornerEdgeLabel[] = [
      { code: "e1", role: "wall", isAuto: false, isManual: false },
      { code: "e2", role: "return", isAuto: false, isManual: false },
      { code: "e3", role: "frontDiag", isAuto: !isE3Manual, isManual: isE3Manual },
      { code: "e4", role: "return", isAuto: false, isManual: false },
      { code: "e5", role: "wall", isAuto: false, isManual: false },
      ...(edgeCount === 6
        ? [{ code: "e6", role: "backChamfer" as const, isAuto: !isE6Manual, isManual: isE6Manual }]
        : []),
    ];
    if (spec.hand === "left") return leftMap;
    // flipOutlineX reverses vertex winding: i=0 maps to e5, i=1 to e4, i=2 to e3, i=3 to e2, i=4 to e1, i=5 to e6
    if (edgeCount === 6) {
      return [leftMap[4], leftMap[3], leftMap[2], leftMap[1], leftMap[0], leftMap[5]];
    }
    return [leftMap[4], leftMap[3], leftMap[2], leftMap[1], leftMap[0]];
  }

  return Array.from({ length: edgeCount }, (_, i) => ({
    code: `e${i + 1}`,
    role: i === edgeCount - 1 ? "custom" : "wall",
    isAuto: i === edgeCount - 1,
    isManual: false,
  }));
}

/**
 * 5-sided Diagonal corner (or 6-sided when back chamfer cutback > 0).
 * Back wall corner sits at (0, 0). Supports both symmetric (4-arg) and
 * asymmetric per-side cutbacks & return depths (optional extra args).
 * Cutbacks may extend up to D-20 / W-20 so e1 and e5 can freely be 210 mm
 * even when e2 and e4 are 360 mm.
 */
export function buildDiagonalOutline(
  backLeftMm: number,
  backRightMm: number,
  returnDepthMm: number,
  backChamferMm = 0,
  opts?: {
    cutbackLeftMm?: number;
    cutbackRightMm?: number;
    returnLeftMm?: number;
    returnRightMm?: number;
  },
): [number, number][] {
  const W = Math.max(120, backRightMm);
  const D = Math.max(120, backLeftMm);
  const retW = Math.max(40, Math.min(W - 20, opts?.returnLeftMm ?? returnDepthMm));
  const retD = Math.max(40, Math.min(D - 20, opts?.returnRightMm ?? returnDepthMm));
  const maxCutL = Math.max(0, D - 20);
  const maxCutR = Math.max(0, W - 20);
  const cL = Math.max(0, Math.min(maxCutL, Math.round(opts?.cutbackLeftMm ?? backChamferMm)));
  const cR = Math.max(0, Math.min(maxCutR, Math.round(opts?.cutbackRightMm ?? backChamferMm)));

  const pts: [number, number][] = [];
  if (cL > 0 || cR > 0) {
    pts.push([cR, 0], [W, 0], [W, retD], [retW, D], [0, D]);
    if (cL > 0) pts.push([0, cL]);
  } else {
    pts.push([0, 0], [W, 0], [W, retD], [retW, D], [0, D]);
  }
  return normalizeOutline(pts).outline;
}

/**
 * 6-sided L-Shape (Lazy Susan / Magic Corner), or 7-sided when back chamfer cutback > 0.
 * Supports optional independent per-side cutbacks & return depths.
 */
export function buildLCornerOutline(
  backLeftMm: number,
  backRightMm: number,
  returnDepthMm: number,
  backChamferMm = 0,
  opts?: {
    cutbackLeftMm?: number;
    cutbackRightMm?: number;
    returnLeftMm?: number;
    returnRightMm?: number;
  },
): [number, number][] {
  const W = Math.max(260, backRightMm);
  const D = Math.max(260, backLeftMm);
  const retW = Math.max(100, Math.min(W - 80, opts?.returnLeftMm ?? returnDepthMm));
  const retD = Math.max(100, Math.min(D - 80, opts?.returnRightMm ?? returnDepthMm));
  const maxCutL = Math.max(0, D - retD - 20);
  const maxCutR = Math.max(0, W - retW - 20);
  const cL = Math.max(0, Math.min(maxCutL, Math.round(opts?.cutbackLeftMm ?? backChamferMm)));
  const cR = Math.max(0, Math.min(maxCutR, Math.round(opts?.cutbackRightMm ?? backChamferMm)));

  const pts: [number, number][] = [];
  if (cL > 0 || cR > 0) {
    pts.push([cR, 0], [W, 0], [W, retD], [retW, retD], [retW, D], [0, D]);
    if (cL > 0) pts.push([0, cL]);
  } else {
    pts.push([0, 0], [W, 0], [W, retD], [retW, retD], [retW, D], [0, D]);
  }
  return normalizeOutline(pts).outline;
}

/** Rectangular carcass footprint for Blind Base & LeMans corners. */
export function buildRectCornerOutline(widthMm: number, depthMm: number): [number, number][] {
  const W = Math.max(200, widthMm);
  const D = Math.max(200, depthMm);
  return [
    [0, 0],
    [W, 0],
    [W, D],
    [0, D],
  ];
}

/** Build the normalized outline for a CornerCabinetSpec before handing flip. */
export function buildOutlineFromSpec(spec: CornerCabinetSpec): [number, number][] {
  const calc = computeCornerCalcSummary(spec);
  let pts: [number, number][];
  switch (spec.style) {
    case "diagonal":
      pts = buildDiagonalOutline(calc.totalLeftMm, calc.totalRightMm, spec.returnDepthMm, spec.backChamferMm, {
        cutbackLeftMm: calc.cutbackLeftMm,
        cutbackRightMm: calc.cutbackRightMm,
        returnLeftMm: calc.returnLeftMm,
        returnRightMm: calc.returnRightMm,
      });
      break;
    case "lazySusan":
    case "magic":
      pts = buildLCornerOutline(calc.totalLeftMm, calc.totalRightMm, spec.returnDepthMm, spec.backChamferMm, {
        cutbackLeftMm: calc.cutbackLeftMm,
        cutbackRightMm: calc.cutbackRightMm,
        returnLeftMm: calc.returnLeftMm,
        returnRightMm: calc.returnRightMm,
      });
      break;
    case "blindBase":
    case "leMans":
      pts = buildRectCornerOutline(spec.backRightMm, spec.returnDepthMm);
      break;
    case "custom":
      if (spec.customOutline && spec.customOutline.length >= CORNER_MIN_VERTICES) {
        pts = normalizeOutline(spec.customOutline).outline;
      } else {
        pts = buildDiagonalOutline(calc.totalLeftMm, calc.totalRightMm, spec.returnDepthMm, spec.backChamferMm, {
          cutbackLeftMm: calc.cutbackLeftMm,
          cutbackRightMm: calc.cutbackRightMm,
          returnLeftMm: calc.returnLeftMm,
          returnRightMm: calc.returnRightMm,
        });
      }
      break;
  }
  if (spec.style !== "custom" && spec.hand === "right") {
    pts = flipOutlineX(pts);
  }
  return pts;
}

/** Legacy 5-sided pentagon formula matching existing src/lib/model.ts exactly. */
export function legacyPentagonOutline(w: number, h: number, K: number): [number, number][] {
  return [
    [0, 0],
    [w, 0],
    [w, K],
    [K, h],
    [0, h],
  ];
}

export interface ResolvedCornerGeometry {
  isLegacy: boolean;
  style: CornerCabinetStyle;
  hand: "left" | "right";
  outline: [number, number][];
  w: number;
  d: number;
  sideCount: number;
  syncScope: "full" | "top-bottom-only";
  /** Door segment endpoints (in normalized [x, y] mm coordinates) for 2D/3D display & door sizing. */
  doorSegment: { x1: number; y1: number; x2: number; y2: number; widthMm: number } | null;
  /** Secondary door segment for bi-fold Lazy Susan L-doors. */
  doorSegment2: { x1: number; y1: number; x2: number; y2: number; widthMm: number } | null;
  /** Wall back & chamfer edges touching the rear walls (structural plywood or applied 5mm back veneer). */
  wallEdges: { label: string; lengthMm: number; p1: [number, number]; p2: [number, number]; kind?: "structural" | "backVeneer"; buttDeductT?: boolean }[];
  /** Structural return side panels (e2, e4 on diagonal/L corners; L/R sides on blind boxes). */
  returnEdges: { label: string; lengthMm: number; p1: [number, number]; p2: [number, number]; side: "R" | "L" }[];
  /** Per-edge role aligned 1:1 with outline[i] -> outline[(i+1)%N] for exact per-edge Top/Bottom/Shelf insets. */
  edgeRoles: ("structural" | "backVeneer" | "door")[];
  hardwareOverlay: CornerHardwareOverlay;
  lazySusanSpindleHole: boolean;
  blindInfo: { blindPanelMm: number; doorOpeningMm: number; fillerMm: number } | null;
}

/**
 * Single source of truth resolving any corner Cabinet into outline, bounding box,
 * wall edges, door opening segments, and hardware overlay metadata.
 */
export function resolveCornerGeometry(cab: Cabinet): ResolvedCornerGeometry {
  const spec = cab.cornerSpec;
  if (!spec) {
    const W = cab.width;
    const D = cab.depth;
    const K = Math.min(220, Math.round(Math.min(W, D) * 0.32));
    const outline = legacyPentagonOutline(W, D, K);
    const Ld = Math.round(Math.hypot(W - K, D - K));
    return {
      isLegacy: true,
      style: "diagonal",
      hand: "left",
      outline,
      w: W,
      d: D,
      sideCount: 5,
      syncScope: "full",
      doorSegment: { x1: W, y1: K, x2: K, y2: D, widthMm: Ld },
      doorSegment2: null,
      wallEdges: [
        { label: "Back panel R (wall)", lengthMm: W, p1: [0, 0], p2: [W, 0], kind: "structural" },
        { label: "Back panel L (wall)", lengthMm: D, p1: [0, D], p2: [0, 0], kind: "structural" },
      ],
      returnEdges: [],
      edgeRoles: ["structural", "structural", "door", "structural", "structural"],
      hardwareOverlay: "none",
      lazySusanSpindleHole: false,
      blindInfo: null,
    };
  }

  const rawOutline = buildOutlineFromSpec(spec);
  const { outline, w, d } = normalizeOutline(rawOutline);
  const lengths = edgeLengths(outline);
  const hand = spec.hand;
  const isBlind = spec.style === "blindBase" || spec.style === "leMans";

  let doorSegment: ResolvedCornerGeometry["doorSegment"] = null;
  let doorSegment2: ResolvedCornerGeometry["doorSegment2"] = null;
  let wallEdges: ResolvedCornerGeometry["wallEdges"] = [];
  let returnEdges: ResolvedCornerGeometry["returnEdges"] = [];
  let edgeRoles: ResolvedCornerGeometry["edgeRoles"] = outline.map(() => "door");
  let blindInfo: ResolvedCornerGeometry["blindInfo"] = null;

  const calc = computeCornerCalcSummary(spec);
  if (spec.style === "diagonal") {
    const { cutbackLeftMm: cL, cutbackRightMm: cR, returnLeftMm: retW, returnRightMm: retD } = calc;
    const hasChamfer = cL > 0 || cR > 0;
    if (hand === "left") {
      const p1: [number, number] = [w, retD];
      const p2: [number, number] = [retW, d];
      doorSegment = { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], widthMm: Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])) };
      returnEdges = [
        { label: "Side panel e2 (return R)", lengthMm: Math.round(retD), p1: [w, 0], p2: [w, retD], side: "R" },
        { label: "Side panel e4 (return L)", lengthMm: Math.round(retW), p1: [retW, d], p2: [0, d], side: "L" },
      ];
      if (hasChamfer) {
        wallEdges = [
          { label: "Wall panel e1 (back R)", lengthMm: Math.round(w - cR), p1: [cR, 0], p2: [w, 0], kind: "structural", buttDeductT: true },
          { label: "Wall panel e5 (back L)", lengthMm: Math.round(d - cL), p1: [0, d], p2: [0, cL], kind: "structural", buttDeductT: true },
          { label: "Back veneer e6 (chamfer)", lengthMm: Math.round(Math.hypot(cR, cL)), p1: [0, cL], p2: [cR, 0], kind: "backVeneer" },
        ];
        edgeRoles = outline.length === 6
          ? ["structural", "structural", "door", "structural", "structural", "backVeneer"]
          : outline.map((_, i) => (i === 2 ? "door" : "structural"));
      } else {
        // 5-sided 90° corner: 2 applied back veneers + 2 structural return sides
        wallEdges = [
          { label: "Back veneer R (wall)", lengthMm: Math.round(w), p1: [0, 0], p2: [w, 0], kind: "backVeneer" },
          { label: "Back veneer L (wall)", lengthMm: Math.round(d), p1: [0, d], p2: [0, 0], kind: "backVeneer" },
        ];
        edgeRoles = ["backVeneer", "structural", "door", "structural", "backVeneer"];
      }
    } else {
      const p1: [number, number] = [w - retW, d];
      const p2: [number, number] = [0, retD];
      doorSegment = { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], widthMm: Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])) };
      returnEdges = [
        { label: "Side panel e2 (return L)", lengthMm: Math.round(retD), p1: [0, retD], p2: [0, 0], side: "L" },
        { label: "Side panel e4 (return R)", lengthMm: Math.round(retW), p1: [w, d], p2: [w - retW, d], side: "R" },
      ];
      if (hasChamfer) {
        wallEdges = [
          { label: "Wall panel e1 (back L)", lengthMm: Math.round(w - cR), p1: [0, 0], p2: [w - cR, 0], kind: "structural", buttDeductT: true },
          { label: "Wall panel e5 (back R)", lengthMm: Math.round(d - cL), p1: [w, cL], p2: [w, d], kind: "structural", buttDeductT: true },
          { label: "Back veneer e6 (chamfer)", lengthMm: Math.round(Math.hypot(cR, cL)), p1: [w - cR, 0], p2: [w, cL], kind: "backVeneer" },
        ];
        // Right-hand reversed winding: [e5, e4, e3, e2, e1, e6]
        edgeRoles = outline.length === 6
          ? ["structural", "structural", "door", "structural", "structural", "backVeneer"]
          : outline.map((_, i) => (i === 2 ? "door" : "structural"));
      } else {
        wallEdges = [
          { label: "Back veneer L (wall)", lengthMm: Math.round(w), p1: [0, 0], p2: [w, 0], kind: "backVeneer" },
          { label: "Back veneer R (wall)", lengthMm: Math.round(d), p1: [w, 0], p2: [w, d], kind: "backVeneer" },
        ];
        // Right-hand reversed 5-sided winding: [e5, e4, e3, e2, e1]
        edgeRoles = ["backVeneer", "structural", "door", "structural", "backVeneer"];
      }
    }
  } else if (spec.style === "lazySusan" || spec.style === "magic") {
    const { cutbackLeftMm: cL, cutbackRightMm: cR, returnLeftMm: retW, returnRightMm: retD } = calc;
    const hasChamfer = cL > 0 || cR > 0;
    if (hand === "left") {
      doorSegment = { x1: w, y1: retD, x2: retW, y2: retD, widthMm: Math.round(w - retW) };
      doorSegment2 = { x1: retW, y1: retD, x2: retW, y2: d, widthMm: Math.round(d - retD) };
      returnEdges = [
        { label: "Side panel e2 (return R)", lengthMm: Math.round(retD), p1: [w, 0], p2: [w, retD], side: "R" },
        { label: "Side panel e4 (return L)", lengthMm: Math.round(retW), p1: [retW, d], p2: [0, d], side: "L" },
      ];
      if (hasChamfer) {
        wallEdges = [
          { label: "Wall panel e1 (back R)", lengthMm: Math.round(w - cR), p1: [cR, 0], p2: [w, 0], kind: "structural", buttDeductT: true },
          { label: "Wall panel e5 (back L)", lengthMm: Math.round(d - cL), p1: [0, d], p2: [0, cL], kind: "structural", buttDeductT: true },
          { label: "Back veneer (chamfer)", lengthMm: Math.round(Math.hypot(cR, cL)), p1: [0, cL], p2: [cR, 0], kind: "backVeneer" },
        ];
        edgeRoles = outline.length === 7
          ? ["structural", "structural", "door", "door", "structural", "structural", "backVeneer"]
          : outline.map((_, i) => (i === 2 || i === 3 ? "door" : "structural"));
      } else {
        wallEdges = [
          { label: "Back veneer R (wall)", lengthMm: Math.round(w), p1: [0, 0], p2: [w, 0], kind: "backVeneer" },
          { label: "Back veneer L (wall)", lengthMm: Math.round(d), p1: [0, d], p2: [0, 0], kind: "backVeneer" },
        ];
        edgeRoles = ["backVeneer", "structural", "door", "door", "structural", "backVeneer"];
      }
    } else {
      const ix = w - retW;
      doorSegment = { x1: ix, y1: retD, x2: 0, y2: retD, widthMm: Math.round(ix) };
      doorSegment2 = { x1: ix, y1: d, x2: ix, y2: retD, widthMm: Math.round(d - retD) };
      returnEdges = [
        { label: "Side panel e2 (return L)", lengthMm: Math.round(retD), p1: [0, retD], p2: [0, 0], side: "L" },
        { label: "Side panel e4 (return R)", lengthMm: Math.round(retW), p1: [w, d], p2: [ix, d], side: "R" },
      ];
      if (hasChamfer) {
        wallEdges = [
          { label: "Wall panel e1 (back L)", lengthMm: Math.round(w - cR), p1: [0, 0], p2: [w - cR, 0], kind: "structural", buttDeductT: true },
          { label: "Wall panel e5 (back R)", lengthMm: Math.round(d - cL), p1: [w, cL], p2: [w, d], kind: "structural", buttDeductT: true },
          { label: "Back veneer (chamfer)", lengthMm: Math.round(Math.hypot(cR, cL)), p1: [w - cR, 0], p2: [w, cL], kind: "backVeneer" },
        ];
        edgeRoles = outline.length === 7
          ? ["structural", "structural", "door", "door", "structural", "structural", "backVeneer"]
          : outline.map((_, i) => (i === 2 || i === 3 ? "door" : "structural"));
      } else {
        wallEdges = [
          { label: "Back veneer L (wall)", lengthMm: Math.round(w), p1: [0, 0], p2: [w, 0], kind: "backVeneer" },
          { label: "Back veneer R (wall)", lengthMm: Math.round(d), p1: [w, 0], p2: [w, d], kind: "backVeneer" },
        ];
        edgeRoles = ["backVeneer", "structural", "door", "door", "structural", "backVeneer"];
      }
    }
  } else if (isBlind) {
    const fillerMm = Math.max(0, Math.round(spec.fillerMm ?? 50));
    const doorOpeningMm = Math.max(200, Math.min(w - fillerMm - 100, Math.round(spec.doorOpeningMm ?? (spec.style === "leMans" ? 457 : 381))));
    const blindPanelMm = Math.max(100, Math.round(w - doorOpeningMm - fillerMm));
    blindInfo = { blindPanelMm, doorOpeningMm, fillerMm };
    if (hand === "left") {
      doorSegment = { x1: blindPanelMm + fillerMm, y1: d, x2: w, y2: d, widthMm: doorOpeningMm };
    } else {
      doorSegment = { x1: 0, y1: d, x2: doorOpeningMm, y2: d, widthMm: doorOpeningMm };
    }
    wallEdges = [
      { label: "Back veneer (wall)", lengthMm: Math.round(w), p1: [0, 0], p2: [w, 0], kind: "backVeneer" },
    ];
    returnEdges = [
      { label: "Side panel L", lengthMm: Math.round(d), p1: [0, d], p2: [0, 0], side: "L" },
      { label: "Side panel R", lengthMm: Math.round(d), p1: [w, 0], p2: [w, d], side: "R" },
    ];
    edgeRoles = ["backVeneer", "structural", "door", "structural"];
  } else {
    wallEdges = outline.map((p1, i) => ({
      label: `Edge ${i + 1}`,
      lengthMm: Math.round(lengths[i]),
      p1,
      p2: outline[(i + 1) % outline.length],
      kind: i < 2 ? "structural" : "backVeneer",
    }));
    edgeRoles = outline.map((_, i) => (i < 2 ? "structural" : "door"));
    let bestIdx = 0;
    let bestScore = -1;
    for (let i = 0; i < outline.length; i++) {
      const p1 = outline[i];
      const p2 = outline[(i + 1) % outline.length];
      const midY = (p1[1] + p2[1]) / 2;
      const len = lengths[i];
      const score = midY * 2 + len * 0.4;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    const dp1 = outline[bestIdx];
    const dp2 = outline[(bestIdx + 1) % outline.length];
    doorSegment = { x1: dp1[0], y1: dp1[1], x2: dp2[0], y2: dp2[1], widthMm: Math.round(lengths[bestIdx]) };
  }

  return {
    isLegacy: false,
    style: spec.style,
    hand,
    outline,
    w,
    d,
    sideCount: outline.length,
    syncScope: spec.syncScope ?? "full",
    doorSegment,
    doorSegment2,
    wallEdges,
    returnEdges,
    edgeRoles,
    hardwareOverlay: spec.hardwareOverlay ?? CORNER_STYLE_META[spec.style].defaultHardware,
    lazySusanSpindleHole: Boolean(spec.lazySusanSpindleHole && spec.style === "lazySusan"),
    blindInfo,
  };
}

/**
 * True inward mitred polygon offset with an INDEPENDENT inset per edge.
 * edgeInsets[i] shifts edge i -> (i+1)%N inward by that exact mm value
 * (e.g., 16.5 mm on plywood sides, 0 mm on applied outer 5 mm back veneer and door front).
 */
export function offsetPolygonEdgesInward(pts: [number, number][], edgeInsets: number[]): [number, number][] {
  const n = pts.length;
  if (n < 3) return pts.map(([x, y]) => [r1(x), r1(y)]);
  const areaSign = polygonSignedArea(pts) >= 0 ? 1 : -1;

  const lines: { px: number; py: number; dx: number; dy: number; inset: number }[] = [];
  for (let i = 0; i < n; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % n];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    const inset = Math.max(0, edgeInsets[i] ?? 0);
    const nx = (-dy / len) * areaSign;
    const ny = (dx / len) * areaSign;
    lines.push({
      px: x1 + nx * inset,
      py: y1 + ny * inset,
      dx: dx / len,
      dy: dy / len,
      inset,
    });
  }
  const m = lines.length;
  if (m < 3) return pts.map(([x, y]) => [r1(x), r1(y)]);

  const result: [number, number][] = [];
  for (let i = 0; i < m; i++) {
    const l1 = lines[(i - 1 + m) % m];
    const l2 = lines[i];
    const denom = l1.dx * l2.dy - l1.dy * l2.dx;
    if (Math.abs(denom) < 1e-5) {
      result.push([r1(l2.px), r1(l2.py)]);
    } else {
      const t = ((l2.px - l1.px) * l2.dy - (l2.py - l1.py) * l2.dx) / denom;
      let ix = l1.px + t * l1.dx;
      let iy = l1.py + t * l1.dy;
      const localMax = Math.max(l1.inset, l2.inset, 1) * 4;
      const orig = pts[i % n];
      const dist = Math.hypot(ix - orig[0], iy - orig[1]);
      if (dist > localMax && localMax > 0) {
        const s = localMax / dist;
        ix = orig[0] + (ix - orig[0]) * s;
        iy = orig[1] + (iy - orig[1]) * s;
      }
      result.push([r1(ix), r1(iy)]);
    }
  }
  if (polygonArea(result) < polygonArea(pts) * 0.1 || polygonSignedArea(result) * areaSign <= 0) {
    return pts.map(([x, y]) => [r1(x), r1(y)]);
  }
  return result;
}

/**
 * True inward mitred polygon offset for internal shelves (uniform inset across all edges).
 */
export function offsetPolygonInward(pts: [number, number][], inset: number): [number, number][] {
  if (inset <= 0) return pts.map(([x, y]) => [r1(x), r1(y)]);
  return offsetPolygonEdgesInward(pts, pts.map(() => inset));
}

/* ==================== Interactive Free-Draw Helpers ==================== */

export function snapVal(val: number, gridMm: number): number {
  if (!gridMm || gridMm <= 0) return r1(val);
  return Math.round(val / gridMm) * gridMm;
}

/** Snap point relative to anchor to the nearest 45° or 90° ray when within thresholdDeg. */
export function snapAnglePoint(
  anchor: [number, number],
  pt: [number, number],
  mode: "off" | "90" | "45",
  thresholdDeg = 6,
): [number, number] {
  if (mode === "off") return pt;
  const dx = pt[0] - anchor[0];
  const dy = pt[1] - anchor[1];
  const len = Math.hypot(dx, dy);
  if (len < 10) return pt;
  const stepDeg = mode === "90" ? 90 : 45;
  const angDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const snappedDeg = Math.round(angDeg / stepDeg) * stepDeg;
  if (Math.abs(angDeg - snappedDeg) <= thresholdDeg) {
    const rad = (snappedDeg * Math.PI) / 180;
    return [r1(anchor[0] + Math.cos(rad) * len), r1(anchor[1] + Math.sin(rad) * len)];
  }
  return pt;
}

/** Change edge i length keeping vertex i anchored and moving vertex (i+1) along the edge vector. */
export function setEdgeLength(
  pts: [number, number][],
  edgeIdx: number,
  targetLengthMm: number,
): [number, number][] {
  const n = pts.length;
  if (n < 3 || edgeIdx < 0 || edgeIdx >= n) return pts;
  const len = Math.max(CORNER_MIN_EDGE_MM, targetLengthMm);
  const p1 = pts[edgeIdx];
  const nextIdx = (edgeIdx + 1) % n;
  const p2 = pts[nextIdx];
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const cur = Math.hypot(dx, dy);
  const ux = cur > 1e-6 ? dx / cur : 1;
  const uy = cur > 1e-6 ? dy / cur : 0;
  const updated = pts.map(([x, y]) => [x, y] as [number, number]);
  updated[nextIdx] = [r1(p1[0] + ux * len), r1(p1[1] + uy * len)];
  return updated;
}

/** Insert a midpoint vertex on edge i (clamped to CORNER_MAX_VERTICES). */
export function insertVertexOnEdge(pts: [number, number][], edgeIdx: number): [number, number][] {
  if (pts.length >= CORNER_MAX_VERTICES) return pts;
  const p1 = pts[edgeIdx];
  const p2 = pts[(edgeIdx + 1) % pts.length];
  const mid: [number, number] = [r1((p1[0] + p2[0]) / 2), r1((p1[1] + p2[1]) / 2)];
  return [...pts.slice(0, edgeIdx + 1), mid, ...pts.slice(edgeIdx + 1)];
}

/** Delete vertex i (clamped to CORNER_MIN_VERTICES). */
export function removeVertex(pts: [number, number][], vertexIdx: number): [number, number][] {
  if (pts.length <= CORNER_MIN_VERTICES) return pts;
  if (vertexIdx < 0 || vertexIdx >= pts.length) return pts;
  return pts.filter((_, i) => i !== vertexIdx);
}

/* ==================== Validation ==================== */

export interface CornerValidationIssue {
  code: "VERTEX_COUNT" | "SELF_INTERSECT" | "SHORT_EDGE" | "LOW_AREA" | "SHEET_BOUNDS";
  message: string;
  edgeIndices?: number[];
}

export interface CornerValidationResult {
  valid: boolean;
  issues: CornerValidationIssue[];
  crossingEdgeIndices: number[];
  shortEdgeIndices: number[];
  bounds: { w: number; d: number };
  areaMm2: number;
}

function segmentsIntersect(
  a: [number, number],
  b: [number, number],
  c: [number, number],
  d: [number, number],
): boolean {
  const cross = (o: [number, number], p: [number, number], q: [number, number]) =>
    (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const onSeg = (o: [number, number], p: [number, number], q: [number, number]) =>
    Math.min(o[0], p[0]) - 0.01 <= q[0] &&
    q[0] <= Math.max(o[0], p[0]) + 0.01 &&
    Math.min(o[1], p[1]) - 0.01 <= q[1] &&
    q[1] <= Math.max(o[1], p[1]) + 0.01;
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  if (Math.abs(d1) < 1e-4 && onSeg(c, d, a)) return true;
  if (Math.abs(d2) < 1e-4 && onSeg(c, d, b)) return true;
  if (Math.abs(d3) < 1e-4 && onSeg(a, b, c)) return true;
  if (Math.abs(d4) < 1e-4 && onSeg(a, b, d)) return true;
  return false;
}

/** Validate corner polygon for safe CNC manufacturing & sheet bounds. */
export function validateCornerOutline(
  pts: [number, number][],
  maxSheetW?: number,
  maxSheetH?: number,
): CornerValidationResult {
  const issues: CornerValidationIssue[] = [];
  const crossingSet = new Set<number>();
  const shortSet = new Set<number>();

  if (pts.length < CORNER_MIN_VERTICES || pts.length > CORNER_MAX_VERTICES) {
    issues.push({
      code: "VERTEX_COUNT",
      message: `Corner shape must have between ${CORNER_MIN_VERTICES} and ${CORNER_MAX_VERTICES} sides (currently ${pts.length}).`,
    });
  }

  const lengths = edgeLengths(pts);
  for (let i = 0; i < lengths.length; i++) {
    if (lengths[i] < CORNER_MIN_EDGE_MM) {
      shortSet.add(i);
    }
  }
  if (shortSet.size > 0) {
    issues.push({
      code: "SHORT_EDGE",
      message: `One or more edges are shorter than ${CORNER_MIN_EDGE_MM} mm (edges ${[...shortSet].map((i) => i + 1).join(", ")}).`,
      edgeIndices: [...shortSet],
    });
  }

  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue; // adjacent wrap-around edges
      const c = pts[j];
      const d = pts[(j + 1) % n];
      if (segmentsIntersect(a, b, c, d)) {
        crossingSet.add(i);
        crossingSet.add(j);
      }
    }
  }
  if (crossingSet.size > 0) {
    issues.push({
      code: "SELF_INTERSECT",
      message: `Edges ${[...crossingSet].map((i) => i + 1).join(", ")} cross each other. Drag vertices apart to form a closed shape.`,
      edgeIndices: [...crossingSet],
    });
  }

  const areaMm2 = polygonArea(pts);
  if (areaMm2 < CORNER_MIN_AREA_MM2) {
    issues.push({
      code: "LOW_AREA",
      message: "Corner shape area is too small to cut safely (minimum 100 cm²).",
    });
  }

  const b = polygonBounds(pts);
  if (maxSheetW && maxSheetH) {
    const fitsNormal = b.w <= maxSheetW && b.d <= maxSheetH;
    const fitsRotated = b.d <= maxSheetW && b.w <= maxSheetH;
    if (!fitsNormal && !fitsRotated) {
      issues.push({
        code: "SHEET_BOUNDS",
        message: `Shape footprint (${Math.round(b.w)}×${Math.round(b.d)} mm) exceeds sheet size (${Math.round(maxSheetW)}×${Math.round(maxSheetH)} mm).`,
      });
    }
  }

  return {
    valid: issues.length === 0,
    issues,
    crossingEdgeIndices: [...crossingSet],
    shortEdgeIndices: [...shortSet],
    bounds: { w: b.w, d: b.d },
    areaMm2,
  };
}

/* ==================== SVG Overlay Paths (Display-Only Clearance) ==================== */

/** Build an SVG path for a hinged door swing arc (90° outward arc from doorSegment). */
export function buildDoorSwingSvgPath(
  seg: { x1: number; y1: number; x2: number; y2: number },
  hand: "left" | "right",
): string {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const r = Math.hypot(dx, dy);
  if (r < 20) return "";
  // Hinge at p1 for left hand, p2 for right hand; swing outward perpendicular to door
  const hinge = hand === "left" ? { x: seg.x1, y: seg.y1 } : { x: seg.x2, y: seg.y2 };
  const latch = hand === "left" ? { x: seg.x2, y: seg.y2 } : { x: seg.x1, y: seg.y1 };
  const vx = (latch.x - hinge.x) / r;
  const vy = (latch.y - hinge.y) / r;
  // Outward perpendicular (pointing away from back wall corner 0,0)
  const ox1 = -vy;
  const oy1 = vx;
  const ox2 = vy;
  const oy2 = -vx;
  const dot1 = (hinge.x + ox1 * 10) * ox1 + (hinge.y + oy1 * 10) * oy1;
  const dot2 = (hinge.x + ox2 * 10) * ox2 + (hinge.y + oy2 * 10) * oy2;
  const ox = dot1 >= dot2 ? ox1 : ox2;
  const oy = dot1 >= dot2 ? oy1 : oy2;
  const tipX = hinge.x + ox * r;
  const tipY = hinge.y + oy * r;
  const sweep = vx * oy - vy * ox >= 0 ? 1 : 0;
  return `M ${r1(hinge.x)} ${r1(hinge.y)} L ${r1(tipX)} ${r1(tipY)} A ${r1(r)} ${r1(r)} 0 0 ${1 - sweep} ${r1(latch.x)} ${r1(latch.y)}`;
}

/** Pie-cut Lazy Susan revolving tray SVG path (270° sector centered in cabinet back area). */
export function buildLazySusanTrayPath(
  w: number,
  d: number,
  retDepth: number,
  hand: "left" | "right",
): { cx: number; cy: number; r: number; d: string } {
  const cx = hand === "left" ? Math.round(retDepth * 0.72) : Math.round(w - retDepth * 0.72);
  const cy = Math.round(retDepth * 0.72);
  const r = Math.max(80, Math.round(Math.min(retDepth * 0.62, Math.min(w, d) * 0.38)));
  const startAng = hand === "left" ? (Math.PI * 0.5) : 0;
  const endAng = hand === "left" ? 0 : (Math.PI * 0.5);
  const sx = cx + Math.cos(startAng) * r;
  const sy = cy + Math.sin(startAng) * r;
  const ex = cx + Math.cos(endAng) * r;
  const ey = cy + Math.sin(endAng) * r;
  const path = `M ${r1(cx)} ${r1(cy)} L ${r1(sx)} ${r1(sy)} A ${r1(r)} ${r1(r)} 0 1 1 ${r1(ex)} ${r1(ey)} Z`;
  return { cx, cy, r, d: path };
}

/** LeMans curved peanut/kidney pull-out shelf outline inside blind box. */
export function buildLeMansKidneyPath(w: number, d: number, hand: "left" | "right"): string {
  const bx = hand === "left" ? w * 0.14 : w * 0.52;
  const bw = w * 0.34;
  const by = d * 0.16;
  const bh = d * 0.68;
  const x0 = bx;
  const x1 = bx + bw * 0.52;
  const x2 = bx + bw;
  const y0 = by;
  const ym = by + bh * 0.5;
  const y1 = by + bh;
  return [
    `M ${r1(x0)} ${r1(ym * 0.75)}`,
    `C ${r1(x0)} ${r1(y0 - bh * 0.04)}, ${r1(x1 + bw * 0.18)} ${r1(y0 - bh * 0.02)}, ${r1(x2)} ${r1(y0 + bh * 0.25)}`,
    `C ${r1(x2 + bw * 0.12)} ${r1(ym)}, ${r1(x2 - bw * 0.05)} ${r1(y1 - bh * 0.05)}, ${r1(x1)} ${r1(y1)}`,
    `C ${r1(x0 + bw * 0.08)} ${r1(y1 + bh * 0.04)}, ${r1(x0 - bw * 0.04)} ${r1(ym + bh * 0.18)}, ${r1(x0 + bw * 0.24)} ${r1(ym)}`,
    `C ${r1(x0 + bw * 0.05)} ${r1(ym - bh * 0.12)}, ${r1(x0)} ${r1(ym * 0.85)}, ${r1(x0)} ${r1(ym * 0.75)}`,
    "Z",
  ].join(" ");
}

/* ==================== Easy Corner Helpers: Chamfer Any Corner & Auto-Close ==================== */

/**
 * Chamfer (bevel) any corner vertex `vertexIdx` of any polygon by `sizeMm` along
 * both adjacent edges. Respects CORNER_MAX_VERTICES (12) and safely clamps size
 * so adjacent edges never invert or cross.
 */
export function chamferVertex(
  pts: [number, number][],
  vertexIdx: number,
  sizeMm: number,
): [number, number][] {
  const n = pts.length;
  if (n < CORNER_MIN_VERTICES || n >= CORNER_MAX_VERTICES) return pts;
  if (vertexIdx < 0 || vertexIdx >= n) return pts;
  const req = Math.max(CORNER_MIN_EDGE_MM, Math.round(sizeMm));

  const prev = pts[(vertexIdx - 1 + n) % n];
  const curr = pts[vertexIdx];
  const next = pts[(vertexIdx + 1) % n];

  const v1x = prev[0] - curr[0];
  const v1y = prev[1] - curr[1];
  const len1 = Math.hypot(v1x, v1y);

  const v2x = next[0] - curr[0];
  const v2y = next[1] - curr[1];
  const len2 = Math.hypot(v2x, v2y);

  if (len1 < CORNER_MIN_EDGE_MM * 1.5 || len2 < CORNER_MIN_EDGE_MM * 1.5) return pts;

  const d1 = Math.min(req, len1 * 0.45);
  const d2 = Math.min(req, len2 * 0.45);
  const c1: [number, number] = [r1(curr[0] + (v1x / len1) * d1), r1(curr[1] + (v1y / len1) * d1)];
  const c2: [number, number] = [r1(curr[0] + (v2x / len2) * d2), r1(curr[1] + (v2y / len2) * d2)];

  // Guard against tiny resulting bevel segment
  if (Math.hypot(c2[0] - c1[0], c2[1] - c1[1]) < CORNER_MIN_EDGE_MM * 0.6) return pts;

  return [...pts.slice(0, vertexIdx), c1, c2, ...pts.slice(vertexIdx + 1)];
}

/** A single entered side leg in Easy Build mode (0°=Right, 90°=Down, 180°=Left, -90°=Up). */
export interface EasySegment {
  lengthMm: number;
  angleDeg: number;
}

export interface AutoClosedResult {
  outline: [number, number][];
  rawPoints: [number, number][];
  autoLastLengthMm: number;
  autoLastAngleDeg: number;
  w: number;
  d: number;
}

/**
 * Build a closed polygon from user-entered side legs starting at (0, 0).
 * The LAST closing edge back to (0, 0) is ALWAYS calculated automatically!
 */
export function buildPolygonFromSegments(segments: EasySegment[]): AutoClosedResult {
  const safe = segments.filter((s) => Number.isFinite(s.lengthMm) && s.lengthMm > 0);
  const raw: [number, number][] = [[0, 0]];
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < Math.min(safe.length, CORNER_MAX_VERTICES - 1); i++) {
    const rad = (safe[i].angleDeg * Math.PI) / 180;
    cx += Math.cos(rad) * safe[i].lengthMm;
    cy += Math.sin(rad) * safe[i].lengthMm;
    raw.push([r1(cx), r1(cy)]);
  }
  // Auto-calculated closing side goes from last vertex (cx, cy) back to (0, 0)
  const dx = -cx;
  const dy = -cy;
  const autoLastLengthMm = r1(Math.hypot(dx, dy));
  const autoLastAngleDeg = Math.round(((Math.atan2(dy, dx) * 180) / Math.PI) * 10) / 10;

  if (raw.length < CORNER_MIN_VERTICES) {
    return {
      outline: raw,
      rawPoints: raw,
      autoLastLengthMm,
      autoLastAngleDeg,
      w: 0,
      d: 0,
    };
  }
  const norm = normalizeOutline(raw);
  return {
    outline: norm.outline,
    rawPoints: raw,
    autoLastLengthMm,
    autoLastAngleDeg,
    w: norm.w,
    d: norm.d,
  };
}

/** Convert any closed polygon into (N - 1) EasySegment legs so the final edge becomes AUTO. */
export function outlineToEasySegments(pts: [number, number][]): EasySegment[] {
  if (pts.length < CORNER_MIN_VERTICES) return [];
  const segs: EasySegment[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = r1(Math.hypot(dx, dy));
    if (len < 1) continue;
    const ang = Math.round(((Math.atan2(dy, dx) * 180) / Math.PI) * 10) / 10;
    segs.push({ lengthMm: len, angleDeg: ang });
  }
  return segs;
}

/** Return the human-friendly arrow label for a segment direction angle. */
export function directionArrowLabel(angleDeg: number): string {
  const norm = (((angleDeg % 360) + 360) % 360);
  if (norm < 22.5 || norm >= 337.5) return "→";
  if (norm < 67.5) return "↘";
  if (norm < 112.5) return "↓";
  if (norm < 157.5) return "↙";
  if (norm < 202.5) return "←";
  if (norm < 247.5) return "↖";
  if (norm < 292.5) return "↑";
  return "↗";
}

export const CORNER_COVER_EDGE_EXT_MM = 20;

/**
 * Signed mitered polygon edge offset (positive values expand outward along the
 * outward normal). Used for corner cabinet cover panels (+20 mm MDF door edges).
 */
function offsetPolygonEdgesOutwardSigned(
  pts: [number, number][],
  outwardOffsets: number[],
): [number, number][] {
  const n = pts.length;
  if (n < 3) return pts.map(([x, y]) => [r1(x), r1(y)]);
  const areaSign = polygonSignedArea(pts) >= 0 ? 1 : -1;

  const lines: { px: number; py: number; dx: number; dy: number }[] = [];
  for (let i = 0; i < n; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % n];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    const off = outwardOffsets[i] ?? 0;
    // Inward normal is (-dy/len * areaSign, dx/len * areaSign); outward is negated.
    const nx = (dy / len) * areaSign;
    const ny = (-dx / len) * areaSign;
    lines.push({
      px: x1 + nx * off,
      py: y1 + ny * off,
      dx: dx / len,
      dy: dy / len,
    });
  }
  const m = lines.length;
  if (m < 3) return pts.map(([x, y]) => [r1(x), r1(y)]);

  const result: [number, number][] = [];
  for (let i = 0; i < m; i++) {
    const l1 = lines[(i - 1 + m) % m];
    const l2 = lines[i];
    const denom = l1.dx * l2.dy - l1.dy * l2.dx;
    if (Math.abs(denom) < 1e-6) {
      result.push([r1(l2.px), r1(l2.py)]);
    } else {
      const t = ((l2.px - l1.px) * l2.dy - (l2.py - l1.py) * l2.dx) / denom;
      result.push([r1(l1.px + l1.dx * t), r1(l1.py + l1.dy * t)]);
    }
  }
  return result;
}

function edgeMatchesSeg(
  a: [number, number],
  b: [number, number],
  seg: { x1: number; y1: number; x2: number; y2: number } | null,
): boolean {
  if (!seg) return false;
  const tol = 2;
  const fwd =
    Math.hypot(a[0] - seg.x1, a[1] - seg.y1) < tol &&
    Math.hypot(b[0] - seg.x2, b[1] - seg.y2) < tol;
  const rev =
    Math.hypot(a[0] - seg.x2, a[1] - seg.y2) < tol &&
    Math.hypot(b[0] - seg.x1, b[1] - seg.y1) < tol;
  return fwd || rev;
}

/** Describes which door-facing edge(s) can accept the optional +20mm extension on a corner cabinet. */
export function getCornerCoverExtensionEdges(cab: Cabinet): {
  canExtendE3: boolean;
  canExtendE4: boolean;
  e3Label: string;
  e4Label: string;
} {
  const geom = resolveCornerGeometry(cab);
  if (geom.style === "diagonal") {
    return {
      canExtendE3: Boolean(geom.doorSegment),
      canExtendE4: false,
      e3Label: "e3 (diagonal door edge +20mm)",
      e4Label: "",
    };
  }
  if (geom.style === "magic" || geom.style === "lazySusan") {
    return {
      canExtendE3: Boolean(geom.doorSegment),
      canExtendE4: Boolean(geom.doorSegment2),
      e3Label: "e3 (door edge +20mm)",
      e4Label: "e4 (door edge +20mm)",
    };
  }
  return {
    canExtendE3: Boolean(geom.doorSegment),
    canExtendE4: false,
    e3Label: "e3 (front edge +20mm)",
    e4Label: "",
  };
}

/**
 * Build a shape-matched polygon outline for a Top/Bottom cover panel on a corner cabinet.
 * Applies optional independent +20mm (2 cm) outward extension on door edges e3 / e4.
 */
export function buildCornerCoverOutline(
  cab: Cabinet,
  opts: { extendE3?: boolean; extendE4?: boolean; extMm?: number } = {},
): {
  outline: [number, number][];
  w: number;
  h: number;
  offsetX: number;
  offsetZ: number;
  extendedEdges: string[];
} {
  const geom = resolveCornerGeometry(cab);
  const ext = typeof opts.extMm === "number" && Number.isFinite(opts.extMm) ? opts.extMm : CORNER_COVER_EDGE_EXT_MM;
  const extendedEdges: string[] = [];
  const offsets = geom.outline.map((p1, i) => {
    const p2 = geom.outline[(i + 1) % geom.outline.length];
    if (opts.extendE3 && edgeMatchesSeg(p1, p2, geom.doorSegment)) {
      extendedEdges.push("e3");
      return ext;
    }
    if (opts.extendE4 && edgeMatchesSeg(p1, p2, geom.doorSegment2)) {
      extendedEdges.push("e4");
      return ext;
    }
    return 0;
  });
  const expanded = offsets.some((o) => o !== 0)
    ? offsetPolygonEdgesOutwardSigned(geom.outline, offsets)
    : geom.outline.map(([x, y]): [number, number] => [r1(x), r1(y)]);
  const minX = Math.min(...expanded.map((p) => p[0]));
  const minY = Math.min(...expanded.map((p) => p[1]));
  const maxX = Math.max(...expanded.map((p) => p[0]));
  const maxY = Math.max(...expanded.map((p) => p[1]));
  const normalized: [number, number][] = expanded.map(([x, y]) => [r1(x - minX), r1(y - minY)]);
  return {
    outline: normalized,
    w: r1(Math.max(5, maxX - minX)),
    h: r1(Math.max(5, maxY - minY)),
    offsetX: r1(minX),
    offsetZ: r1(minY),
    extendedEdges,
  };
}


