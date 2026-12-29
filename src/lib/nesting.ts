import type { ManualSheetPlacementMap, Part, PartMaterial, Settings } from "../types";
import { defaultPlyId, plyMaterialById } from "./defaults";
import {
  ATC_CLAMP_HOLE_DIAMETER,
  IZZAT_MACHINE_PROFILE_ID,
  QARNAWI_CLAMP_PILOT_DIAMETER,
  QARNAWI_MACHINE_PROFILE_ID,
  isQarnawiProfile,
  qarnawiClampPilotDepthForMaterial,
} from "./atcTools";
import {
  compactSheetsWithPolygonInterlock,
  effectiveRotDeg,
  isNonRectPolygonPart,
  partRealArea,
  placedPolyPoints,
  polyBounds,
  polygonsClear,
  polygonsMinDistance,
  realSheetBounds,
  repackGroupWithPolygons,
  rotatedDims,
  transformLocalPoint,
  verifySheetsPolygonClear,
  type RotDeg,
} from "./polygonNest";

import { normalizeSheetDrawerGrooves } from "./drawerGrooveOrientation";
import {
  DEFAULT_MITER_EDGE_SAFETY_MM,
  DEFAULT_MITER_VBIT_DIAMETER_MM,
  miterClearanceGapMm,
  partMiterSides,
  requiredMiterGapBetweenRects,
  resolveMiterVBitTool,
  rotatedMiterSides,
  type MiterRectLike,
} from "./miterDesigner";

export { effectiveRotDeg, isNonRectPolygonPart, mapPlacedBandEdges, offsetPolygonOutward, rotatedDims, rotPointDeg, transformLocalPoint, type RotDeg } from "./polygonNest";

/* ================= types ================= */

export interface PlacedPart {
  part: Part;
  x: number;
  y: number;
  w: number;
  h: number;
  rotated: boolean;
  /** Exact orthogonal rotation in degrees (0, 90, 180, 270). Falls back to rotated ? 90 : 0. */
  rotDeg?: RotDeg;
  /** Horizontal flip (left↔right) in the part's rotated bounding box. */
  mirrorX?: boolean;
  /** Vertical flip (top↔bottom) in the part's rotated bounding box. */
  mirrorY?: boolean;
  /** Deterministic per-group occurrence key shared between Nesting, DXF, and CNC */
  instanceKey?: string;
}

export function nestingPartKey(part: Pick<Part, "cabId" | "name" | "w" | "h" | "material" | "matId" | "thickness">): string {
  return [part.cabId, part.name, part.w, part.h, part.material, part.matId ?? "", part.thickness].join("|");
}

/**
 * Canonical filter for nestable/machinable parts used identically by NestingTab,
 * CncTab, and Workshop Pack so switching tabs never invalidates a valid saved nest.
 */
export function canonicalNestableParts(parts: Part[]): Part[] {
  return parts.filter((p) => !p.reference);
}

export function nestingPartsSig(parts: Part[]): string {
  let s = "";
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (i > 0) s += "|";
    const bandCount = p.band ? (p.band.top ? 1 : 0) + (p.band.bottom ? 2 : 0) + (p.band.left ? 4 : 0) + (p.band.right ? 8 : 0) : 0;
    const miterSig = p.miterEdges?.length
      ? p.miterEdges
          .filter((e) => e.mode === "miter-45")
          .map((e) => `${e.side}${e.miterAngleDeg ?? 45}`)
          .sort()
          .join(",")
      : "";
    s += `${p.cabId}:${p.name}:${p.w}x${p.h}:${p.qty}:${p.material}:${p.matId ?? ""}:${p.thickness ?? ""}:${p.grain ? 1 : 0}:${p.noRotate ? 1 : 0}:${p.skipNest ? 1 : 0}:${bandCount}:${p.holes.length}:${p.grooves.length}:${p.drawerSlideLengthMm ?? ""}:${p.drawerSlideAxis ?? ""}:${p.drawerSlideGrooveOverhangMm ?? ""}:${miterSig}`;
    if (p.sizeOverride) {
      s += `:ov${p.sizeOverride.w}x${p.sizeOverride.h}`;
    }
    if (p.holes.length) {
      s += ":h";
      for (const h of p.holes) s += `${Math.round(h.x * 100)},${Math.round(h.y * 100)},${Math.round(h.dia * 100)};`;
    }
    if (p.grooves.length) {
      s += ":g";
      for (const g of p.grooves) s += `${Math.round(g.x1 * 100)},${Math.round(g.y1 * 100)},${Math.round(g.x2 * 100)},${Math.round(g.y2 * 100)},${Math.round(g.width * 100)},${g.kind ?? ""};`;
    }
    if (p.shape && p.shape !== "rect") {
      s += `:sh${p.shape}`;
    }
    if (p.outline?.length) {
      s += ":ol";
      for (const [ox, oy] of p.outline) s += `${Math.round(ox * 10)},${Math.round(oy * 10)};`;
    }
    if (p.cutouts?.length) {
      s += ":c";
      for (const c of p.cutouts) s += `${c.id},${c.shape},${c.x},${c.y},${c.width ?? ""},${c.height ?? ""},${c.diameter ?? ""},${c.label ?? ""};`;
    }
  }
  return s;
}

/** Overhang added past each end of the cut drawer side length during CNC groove machining (mm). */
export const DRAWER_SLIDE_GROOVE_OVERHANG_MM = 3;

/** Axis and per-end overhang (mm) of a drawer slide groove extending past the part edge during CNC machining. */
export function drawerSlideGrooveGeometry(
  part: Pick<Part, "w" | "h" | "grooves" | "drawerSlideLengthMm" | "drawerSlideAxis" | "drawerSlideGrooveOverhangMm">,
): { horizontal: boolean; overhang: number } | null {
  const slideLength = part.drawerSlideLengthMm;
  if (typeof slideLength !== "number" || !Number.isFinite(slideLength) || slideLength <= 0 || !part.grooves.length) return null;
  const groove = part.grooves.find((g) => g.kind !== "slot");
  if (!groove) return null;
  const horizontal = part.drawerSlideAxis
    ? part.drawerSlideAxis === "x"
    : Math.abs(groove.x2 - groove.x1) >= Math.abs(groove.y2 - groove.y1);
  const sideLength = horizontal ? part.w : part.h;
  if (sideLength <= 0) return null;
  const overhangMm =
    typeof part.drawerSlideGrooveOverhangMm === "number" &&
    Number.isFinite(part.drawerSlideGrooveOverhangMm) &&
    part.drawerSlideGrooveOverhangMm >= 0
      ? part.drawerSlideGrooveOverhangMm
      : DRAWER_SLIDE_GROOVE_OVERHANG_MM;
  const grooveLength = sideLength + 2 * overhangMm;
  return { horizontal, overhang: Math.max(0, (grooveLength - sideLength) / 2) };
}

function padItemsForSlideGroove(items: Item[], clr: number): Item[] {
  return items.map((it) => {
    let padX = 0;
    let padY = 0;
    const geom = drawerSlideGrooveGeometry(it.part);
    if (geom && geom.overhang > 0) {
      const extraPad = Math.max(0, Math.ceil((geom.overhang - clr + 0.05) * 10) / 10);
      if (geom.horizontal) padX = Math.max(padX, extraPad);
      else padY = Math.max(padY, extraPad);
    }
    for (const g of it.part.grooves) {
      if (g.kind !== "slot") continue;
      const ohX = Math.max(0, -Math.min(g.x1, g.x2), Math.max(g.x1, g.x2) - it.part.w);
      const ohY = Math.max(0, -Math.min(g.y1, g.y2), Math.max(g.y1, g.y2) - it.part.h);
      if (ohX > 0) padX = Math.max(padX, Math.max(0, Math.ceil((ohX - clr + 0.05) * 10) / 10));
      if (ohY > 0) padY = Math.max(padY, Math.max(0, Math.ceil((ohY - clr + 0.05) * 10) / 10));
    }
    if (padX <= 0 && padY <= 0) return it;
    return { ...it, w: it.w + 2 * padX, h: it.h + 2 * padY };
  });
}

function unpadGroupSlideGrooves(g: NestGroup, S: Settings): NestGroup {
  let touched = false;
  for (const s of g.sheets) {
    let sheetTouched = false;
    for (const pp of s.placed) {
      const trueW = pp.rotated ? pp.part.h : pp.part.w;
      const trueH = pp.rotated ? pp.part.w : pp.part.h;
      if (pp.w > trueW + 1e-4 || pp.h > trueH + 1e-4) {
        pp.x += (pp.w - trueW) / 2;
        pp.y += (pp.h - trueH) / 2;
        pp.w = trueW;
        pp.h = trueH;
        sheetTouched = true;
      }
    }
    if (sheetTouched) {
      touched = true;
      const SW = s.sheetW || S.sheetW;
      const SH = s.sheetH || S.sheetH;
      const usable = usableSheetSize(SW, SH, S);
      s.usedArea = s.placed.reduce((a, p) => a + p.w * p.h, 0);
      s.util = s.usedArea / Math.max(1, usable.width * usable.height);
    }
  }
  if (!touched) return g;
  const totalArea = g.sheets.reduce((a, s) => a + s.usedArea, 0);
  const avgUtil = g.sheets.length ? g.sheets.reduce((a, s) => a + s.util, 0) / g.sheets.length : 0;
  return { ...g, totalArea, avgUtil };
}

export function nestingSettingsSig(S: Settings): string {
  const mats = (S.plyMaterials ?? [])
    .map((m) => `${m.id}:${m.name}:${m.solid ? 1 : 0}:${m.sheetW ?? ""}:${m.sheetH ?? ""}`)
    .join(",");
  const ms = S.materialSheets;
  const offcuts =
    S.useSavedOffcuts === true
      ? (S.offcutLibrary ?? []).map((o) => `${o.id}:${o.material}:${o.matId ?? ""}:${o.thickness}:${o.w}x${o.h}`).join(",")
      : "";
  return [
    S.sheetW,
    S.sheetH,
    S.sheetMargin,
    S.partClearance,
    S.bitDiameter,
    S.maxSheets,
    S.timeBudget,
    S.grainLock ? 1 : 0,
    S.nestFrom,
    S.nestDirection,
    S.autoPlaceLargestBottomLeft !== false ? 1 : 0,
    S.minOffcut,
    S.mdfSheet,
    ms?.plywood ? `${ms.plywood.w}x${ms.plywood.h}` : "",
    ms?.back ? `${ms.back.w}x${ms.back.h}` : "",
    ms?.mdf ? `${ms.mdf.w}x${ms.mdf.h}` : "",
    S.defaultPlyId,
    S.kickInNesting !== false ? 1 : 0,
    S.kickFitExistingSheets !== false ? 1 : 0,
    isSpareToeKickFillEnabled(S) ? 1 : 0,
    resolveSpareToeKickWidthMm(S),
    S.activeMethodId ?? "",
    S.ignoreNoRotate === true ? 1 : 0,
    S.useSavedOffcuts === true ? 1 : 0,
    S.cncSimulation?.origin ?? "bottom-left",
    S.nestObjective ?? "min_sheets",
    (S.spareKickMaterials ?? ["plywood"]).slice().sort().join(","),
    S.qarnawiBottomClampHolesEnabled ? 1 : 0,
    S.activeMachineProfileId ?? "",
    hasQarnawiClampPilotToolInSettings(S) ? 1 : 0,
    mats,
    offcuts,
  ].join("|");
}

function cloneNestGroups(groups: NestGroup[]): NestGroup[] {
  return groups.map((g) => ({
    ...g,
    unplacedParts: g.unplacedParts.slice(),
    deferredParts: g.deferredParts ? g.deferredParts.slice() : undefined,
    sheets: g.sheets.map((s) => ({
      ...s,
      groupNames: s.groupNames ? s.groupNames.slice() : undefined,
      placed: s.placed.map((p) => ({ ...p })),
      offcuts: s.offcuts.map((o) => ({ ...o })),
    })),
  }));
}

const NEST_RESULT_CACHE_MAX = 10;
const NEST_RESULT_CACHE = new Map<string, NestGroup[]>();

function nestCacheKey(parts: Part[], S: Settings): string {
  return `${nestingSettingsSig(S)}::${nestingPartsSig(parts)}`;
}

export function primeNestCache(parts: Part[], S: Settings, groups: NestGroup[]): void {
  if (!parts.length || !groups.length) return;
  const key = nestCacheKey(parts, S);
  if (NEST_RESULT_CACHE.has(key)) NEST_RESULT_CACHE.delete(key);
  NEST_RESULT_CACHE.set(key, cloneNestGroups(groups));
  while (NEST_RESULT_CACHE.size > NEST_RESULT_CACHE_MAX) {
    const oldest = NEST_RESULT_CACHE.keys().next().value;
    if (oldest === undefined) break;
    NEST_RESULT_CACHE.delete(oldest);
  }
}

export function nestingMaterialGroupKey(part: Pick<Part, "material" | "matId">, S?: Settings): string {
  if (part.material === "plywood" || part.material === "back") {
    if (S) {
      const list = S.plyMaterials ?? [];
      const resolved = plyMaterialById(S, part.matId ?? null);
      const normName = (resolved.name || "").trim().toLowerCase();
      if (normName) {
        const canonical = list.find((m) => (m.name || "").trim().toLowerCase() === normName);
        return `${part.material}@${canonical ? canonical.id : resolved.id}`;
      }
      return `${part.material}@${resolved.id}`;
    }
    return `${part.material}@${part.matId ?? "def"}`;
  }
  // MDF and other materials merge strictly by material + thickness
  return `${part.material}@def`;
}

/**
 * Canonical Nesting material order: Polyboard (plywood) -> MDF -> Veneer (back) -> other.
 */
export function nestingMaterialSortRank(material: PartMaterial): number {
  if (material === "plywood") return 0;
  if (material === "mdf") return 1;
  if (material === "back") return 2;
  return 3;
}

export function compareNestGroups(
  a: Pick<NestGroup, "material" | "thickness" | "key">,
  b: Pick<NestGroup, "material" | "thickness" | "key">,
): number {
  const rankDiff = nestingMaterialSortRank(a.material) - nestingMaterialSortRank(b.material);
  if (rankDiff !== 0) return rankDiff;
  const thkDiff = a.thickness - b.thickness;
  if (Math.abs(thkDiff) > 1e-4) return thkDiff;
  return a.key.localeCompare(b.key);
}

/**
 * Filter NestGroup[] strictly by the Sheet Nesting material dropdown value.
 * Supports both 2-segment keys (`material@matId`) from `nestingMaterialGroupKey`
 * and exact 3-segment `NestGroup.key` values (`material@thickness@matId`).
 */
export function filterNestGroupsByMaterial(groups: NestGroup[], matSel: string, S?: Settings): NestGroup[] {
  if (!matSel || matSel === "all") return groups;
  return groups.filter(
    (g) => g.key === matSel || nestingMaterialGroupKey({ material: g.material, matId: g.matId ?? undefined }, S) === matSel,
  );
}

export function grainAxisOnSheet(part: Pick<Part, "grain">, rotated: boolean): "X" | "Y" | "none" {
  if (!part.grain) return "none";
  return rotated ? "Y" : "X";
}

export interface Offcut {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type SheetBitDecisionReason =
  | "group-6mm"
  | "sheet-expand-6mm"
  | "sheet-repack-6mm"
  | "kept-4mm"
  | "kept-4mm-tool-invalid"
  | "tight-back-3mm"
  | "manual-override"
  | "manual-measured";

export interface Sheet {
  index: number;
  key: string;
  material: PartMaterial;
  /** plywood group: the user plywood material id this sheet is cut from (null for mdf/back) */
  matId: string | null;
  thickness: number;
  /** real sheet size for THIS sheet (per-material or saved offcut dimensions) */
  sheetW: number;
  sheetH: number;
  isOffcut?: boolean;
  offcutId?: string;
  placed: PlacedPart[];
  offcuts: Offcut[];
  util: number;
  usedArea: number;
  /** Number of bonus spare toe-kick strips salvaged from leftover plywood space. */
  spareKickCount?: number;
  /** Strip width (mm) used for bonus spare toe-kick strips on this sheet. */
  spareKickWidthMm?: number;
  /** Distinct spare toe-kick strip widths placed on this sheet (largest first). */
  spareKickWidthsUsed?: number[];
  strategy: string;
  /** Auto-selected outer profile bit diameter for THIS sheet (3, 4, or 6 mm). */
  recommendedCutBitMm?: 3 | 4 | 6;
  /** Actual verified part-to-part clearance gap on THIS sheet (mm, e.g. 3.00, 4.01, or 6.01). */
  effectiveGapMm?: number;
  /** Actual guaranteed outer edge margin on THIS sheet (mm, e.g. 0.5, 4.01, 6.01, or 10). */
  effectiveMarginMm?: number;
  /** Whether +10mm shift headroom is preserved on X and/or Y. */
  headroomX?: boolean;
  headroomY?: boolean;
  /** Reason explaining why this sheet received 3mm, 4mm, or 6mm. */
  bitDecisionReason?: SheetBitDecisionReason;
  /** True when a single cabinet back fits raw sheet bounds but violates configured edge margins. */
  tightMarginBack?: boolean;
  /** True when two back/veneer panels are paired tightly (3mm gap + 0.5mm X/Y margin on Izzat T1 Ø3mm, or 4mm gap + 0mm margin on Ø4mm). */
  zeroMarginBackPair?: boolean;
  /** True when outer edge margin was relaxed down to >=2.5mm (still strictly >=2.5mm on all 4 sides) to avoid an extra sheet or rescue unplaced parts. */
  minSheetMarginFallback?: boolean;
  /** Ordered unique cabinet group names present on this sheet (e.g. ["Group 1", "Group 2"]). */
  groupNames?: string[];
  /** Resolved ATC tool slot number assigned to this sheet (never hardcoded). */
  assignedCutToolNumber?: number;
  /** Verified diameter (mm) of the assigned tool from the active tool library. */
  assignedToolDiameterMm?: number;
  /** Optional speed/feed preset ID linked to this sheet's cutting parameters. */
  assignedPresetId?: string;
  /** Estimated total machining time (seconds) using the sheet's assigned cutter feeds. */
  estimatedCycleSec?: number;
  /** Indicates whether the cutter was auto-selected or manually overridden per sheet. */
  cutToolSource?: "auto" | "manual";
  /** Deterministic hash covering placements, cutter, tool slot, gap, and margins. */
  sheetLayoutHash?: string;
  /** Hash of the last generated/exported CNC program; invalidated on layout or tool change. */
  cncOutputHash?: string;
  /** True when this sheet is the last sheet in its material group (allows left-edge clamp holes). */
  isLastSheetInGroup?: boolean;
  /** Auto-selected clamp side when Mohammad clamp auto-fit runs during nesting. */
  qarnawiClampSide?: "bottom" | "left";
  /** Auto-selected last-cut part index when nesting reorders the last-cut part for clamp clearance. */
  qarnawiClampLastPartIndex?: number;
}

export interface ResolvedSheetCutParams {
  bitMm: number;
  gapMm: number;
  marginMm: number;
  headroomX: boolean;
  headroomY: boolean;
  reason?: SheetBitDecisionReason;
  isAutoBit: boolean;
}

/**
 * Measures the actual minimum edge-to-edge clearance between placed parts on a sheet
 * (respecting part rotations, mirroring, and non-rectangular polygon outlines).
 * Returns null when the sheet has fewer than 2 parts.
 */
export function measureSheetMinPartGapMm(placed: PlacedPart[]): number | null {
  const n = placed.length;
  if (n < 2) return null;
  let best = Infinity;
  const polys: ([number, number][] | null)[] = new Array(n).fill(null);

  const getPoly = (idx: number): [number, number][] => {
    let p = polys[idx];
    if (!p) {
      const pp = placed[idx];
      if (isNonRectPolygonPart(pp.part)) {
        p = placedPolyPoints(pp);
      } else {
        p = [
          [pp.x, pp.y],
          [pp.x + pp.w, pp.y],
          [pp.x + pp.w, pp.y + pp.h],
          [pp.x, pp.y + pp.h],
        ];
      }
      polys[idx] = p;
    }
    return p;
  };

  for (let i = 0; i < n; i++) {
    const a = placed[i];
    const aPoly = isNonRectPolygonPart(a.part);
    for (let j = i + 1; j < n; j++) {
      const b = placed[j];
      const dx = Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w));
      const dy = Math.max(0, a.y - (b.y + b.h), b.y - (a.y + a.h));
      const boxDist = dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy);
      if (boxDist >= best) continue;
      let dist = boxDist;
      if (aPoly || isNonRectPolygonPart(b.part)) {
        dist = polygonsMinDistance(getPoly(i), getPoly(j));
      }
      if (dist < best) {
        best = dist;
        if (best <= 0) return 0;
      }
    }
  }
  return Number.isFinite(best) ? Number(best.toFixed(2)) : null;
}

/** Measures the minimum actual clearance (mm) from any placed part (or polygon vertex) to all 4 outer sheet edges. */
export function measureSheetMinEdgeMarginMm(sheet: Sheet, baseMargin: number): number | null {
  if (!sheet.placed.length) return null;
  const SW = sheet.sheetW || 0;
  const SH = sheet.sheetH || 0;
  if (SW <= 0 || SH <= 0) return null;
  let best = Infinity;
  for (const pp of sheet.placed) {
    const ba = isNonRectPolygonPart(pp.part)
      ? polyBounds(placedPolyPoints(pp))
      : { minX: pp.x, minY: pp.y, maxX: pp.x + pp.w, maxY: pp.y + pp.h };
    const left = baseMargin + ba.minX;
    const bottom = baseMargin + ba.minY;
    const right = SW - (baseMargin + ba.maxX);
    const top = SH - (baseMargin + ba.maxY);
    const m = Math.min(left, right, bottom, top);
    if (m < best) best = m;
  }
  return Number.isFinite(best) ? Number(best.toFixed(2)) : null;
}

/** Returns true if a sheet holds any back panel closer than 2.5mm to a raw sheet edge (exempt oversized back -> kept on Ø4mm). */
function sheetHasExemptBackBelowMin(sheet: Sheet, baseMargin: number): boolean {
  const SW = sheet.sheetW || 0;
  const SH = sheet.sheetH || 0;
  if (SW <= 0 || SH <= 0) return false;
  for (const p of sheet.placed) {
    if (!isBackPanelPart(p.part)) continue;
    const poly = isNonRectPolygonPart(p.part) ? placedPolyPoints(p) : null;
    const b = poly ? polyBounds(poly) : { minX: p.x, minY: p.y, maxX: p.x + p.w, maxY: p.y + p.h };
    const left = baseMargin + b.minX;
    const bottom = baseMargin + b.minY;
    const right = SW - (baseMargin + b.maxX);
    const top = SH - (baseMargin + b.maxY);
    if (Math.min(left, right, bottom, top) < NEST_MIN_EDGE_MARGIN_MM - 0.05) return true;
  }
  return false;
}

/** Single source of truth for a sheet's effective cut bit, gap, and outer margin. */
export function resolveSheetCutParams(sheet: Sheet | null | undefined, S: Settings): ResolvedSheetCutParams {
  const mode = S.cncSimulation?.cutBitMode ?? "auto-from-gap";
  const baseMargin = Math.max(0, Number(S.sheetMargin ?? 4.01));
  const baseGap = Math.max(0, Number(S.partClearance || (S.bitDiameter ? S.bitDiameter + 0.01 : 4.01)));
  const baseBit = Number(S.bitDiameter || 4);
  const sheetRealMargin = sheet ? measureSheetMinEdgeMarginMm(sheet, baseMargin) : null;
  const sheetHasExemptBack = sheet ? sheetHasExemptBackBelowMin(sheet, baseMargin) : false;
  const sheetBelowMin25 = sheetHasExemptBack || (sheetRealMargin !== null && sheetRealMargin < NEST_MIN_EDGE_MARGIN_MM - 0.001);
  if (sheet?.zeroMarginBackPair && sheet.recommendedCutBitMm === 3) {
    return {
      bitMm: 3,
      gapMm: sheet.effectiveGapMm ?? EXACT_BACK_PAIR_3MM_GAP,
      marginMm: sheet.effectiveMarginMm ?? TIGHT_BACK_3MM_MARGIN_MM,
      headroomX: Boolean(sheet.headroomX),
      headroomY: Boolean(sheet.headroomY),
      reason: sheet.bitDecisionReason ?? "tight-back-3mm",
      isAutoBit: true,
    };
  }
  if (mode === "auto-from-gap" && sheet) {
    const hasTag = sheet.recommendedCutBitMm === 3 || sheet.recommendedCutBitMm === 4 || sheet.recommendedCutBitMm === 6;
    const realGap = sheet.placed.length >= 2 ? measureSheetMinPartGapMm(sheet.placed) : null;
    const realMargin = sheetRealMargin;
    const hasExemptBack = sheetHasExemptBack;
    const gapOk6 = realGap === null || realGap >= 6.01 - 0.001;
    // Allow Ø6mm down to the 2.5mm outer margin floor while keeping strict 6.01mm part gap; any sheet < 2.5mm uses Ø4mm.
    const marginOk6 = !sheetBelowMin25;
    if (!hasTag || sheet.bitDecisionReason === "manual-measured") {
      if (realGap !== null || sheetBelowMin25) {
        const bitMm: 4 | 6 = gapOk6 && marginOk6 ? 6 : 4;
        const resolvedMargin =
          bitMm === 6
            ? realMargin !== null && realMargin < SMART_BIT_6_GAP - 0.001
              ? Number(Math.max(NEST_MIN_EDGE_MARGIN_MM, realMargin).toFixed(2))
              : Math.max(SMART_BIT_6_GAP, baseMargin)
            : sheetBelowMin25
              ? Math.max(0, realMargin ?? 0)
              : baseMargin;
        return {
          bitMm,
          gapMm: bitMm === 6 ? SMART_BIT_6_GAP : realGap !== null ? Number(Math.max(0, realGap).toFixed(2)) : SMART_BIT_4_GAP,
          marginMm: resolvedMargin,
          headroomX: Boolean(sheet.headroomX),
          headroomY: Boolean(sheet.headroomY),
          reason: "manual-measured",
          isAutoBit: true,
        };
      }
    }
    if (hasTag) {
      // Safety guard: never run a 6mm outer cut if part gap dropped below 6.01mm, outer margin dropped below 2.5mm, or sheet holds an exempt back.
      if (sheet.recommendedCutBitMm === 6 && (!gapOk6 || !marginOk6)) {
        const minEdgeFloor = sheet.minSheetMarginFallback || hasExemptBack ? NEST_MIN_EDGE_MARGIN_MM : NEST_OTHER_EDGE_CLEARANCE;
        return {
          bitMm: 4,
          gapMm: realGap !== null ? Number(Math.min(Math.max(0, realGap), 5.95).toFixed(2)) : 4.01,
          marginMm: sheet.minSheetMarginFallback || sheetBelowMin25
            ? Math.max(0, realMargin ?? NEST_MIN_EDGE_MARGIN_MM)
            : Math.max(minEdgeFloor, baseMargin),
          headroomX: Boolean(sheet.headroomX),
          headroomY: Boolean(sheet.headroomY),
          reason: "manual-measured",
          isAutoBit: true,
        };
      }
      if (sheet.minSheetMarginFallback && realMargin !== null && realMargin < SMART_BIT_6_GAP - 0.001) {
        return {
          bitMm: sheet.recommendedCutBitMm!,
          gapMm: sheet.recommendedCutBitMm === 6 ? SMART_BIT_6_GAP : (sheet.effectiveGapMm ?? SMART_BIT_4_GAP),
          marginMm: Number(Math.max(NEST_MIN_EDGE_MARGIN_MM, realMargin).toFixed(2)),
          headroomX: Boolean(sheet.headroomX),
          headroomY: Boolean(sheet.headroomY),
          reason: sheet.bitDecisionReason ?? (sheet.recommendedCutBitMm === 6 ? "sheet-repack-6mm" : "kept-4mm"),
          isAutoBit: true,
        };
      }
      return {
        bitMm: sheet.recommendedCutBitMm!,
        gapMm: sheet.effectiveGapMm ?? (sheet.recommendedCutBitMm === 6 ? SMART_BIT_6_GAP : SMART_BIT_4_GAP),
        marginMm: sheet.effectiveMarginMm ?? baseMargin,
        headroomX: Boolean(sheet.headroomX),
        headroomY: Boolean(sheet.headroomY),
        reason: sheet.bitDecisionReason,
        isAutoBit: true,
      };
    }
  }
  if (sheet?.minSheetMarginFallback && (sheet.recommendedCutBitMm === 4 || sheet.recommendedCutBitMm === 6)) {
    const force4 = sheet.recommendedCutBitMm === 6 && sheetBelowMin25;
    const effBit: 4 | 6 = force4 ? 4 : sheet.recommendedCutBitMm;
    return {
      bitMm: effBit,
      gapMm: effBit === 6 ? SMART_BIT_6_GAP : (sheet.effectiveGapMm ?? SMART_BIT_4_GAP),
      marginMm: force4
        ? Math.max(0, sheetRealMargin ?? 0)
        : Number(Math.max(NEST_MIN_EDGE_MARGIN_MM, sheetRealMargin ?? sheet.effectiveMarginMm ?? NEST_MIN_EDGE_MARGIN_MM).toFixed(2)),
      headroomX: Boolean(sheet.headroomX),
      headroomY: Boolean(sheet.headroomY),
      reason: force4 ? "kept-4mm" : (sheet.bitDecisionReason ?? (effBit === 6 ? "sheet-repack-6mm" : "kept-4mm")),
      isAutoBit: mode === "auto-from-gap",
    };
  }
  if (sheet && sheetBelowMin25 && baseBit > 4) {
    return {
      bitMm: 4,
      gapMm: sheet.zeroMarginBackPair ? 4 : Math.min(baseGap, SMART_BIT_4_GAP),
      marginMm: Math.max(0, sheetRealMargin ?? 0),
      headroomX: Boolean(sheet.headroomX),
      headroomY: Boolean(sheet.headroomY),
      reason: "kept-4mm",
      isAutoBit: mode === "auto-from-gap",
    };
  }
  return {
    bitMm: baseBit,
    gapMm: baseGap,
    marginMm: baseMargin,
    headroomX: false,
    headroomY: false,
    reason: sheet?.bitDecisionReason,
    isAutoBit: false,
  };
}

export function formatSheetBitReason(reason: SheetBitDecisionReason | undefined): string {
  switch (reason) {
    case "group-6mm":
      return "Whole group fit at 6mm with no extra sheets";
    case "sheet-expand-6mm":
      return "Expanded gaps in place from 4.01mm to 6.01mm";
    case "sheet-repack-6mm":
      return "Repacked this sheet at 6.01mm (all parts fit)";
    case "kept-4mm":
      return "Kept 4mm (tight sheet — 6.01mm would not fit)";
    case "kept-4mm-tool-invalid":
      return "Kept 4mm (Ø6mm tool missing, disabled, or failed validation)";
    case "tight-back-3mm":
      return "Tight veneer back sheet — T1 Ø3mm (3mm gap, 0.5mm X/Y margin) to save a sheet";
    case "manual-override":
      return "Manually assigned cutter for this sheet";
    case "manual-measured":
      return "Measured actual spacing on sheet";
    default:
      return "Standard cut bit setting";
  }
}

export interface UnplacedPart {
  name: string;
  cabName: string;
  w: number;
  h: number;
  material: PartMaterial;
  thickness: number;
  reason: string;
}

export function isToeKickPart(part: Pick<Part, "cabId" | "name">): boolean {
  if (isSpareToeKickPart(part)) return false;
  if (part.cabId.startsWith("room:plinth:")) return true;
  const n = part.name.trim().toLowerCase();
  return (
    n.startsWith("toe kick") ||
    n.startsWith("toe-kick") ||
    n.startsWith("continuous plinth fascia") ||
    n.startsWith("plinth") ||
    n.startsWith("kickplate") ||
    n.startsWith("kick plate") ||
    n.startsWith("kick ")
  );
}

/** True for full/split cabinet back panels (both veneer/MDF "back" and plywood-back variants), excluding drawer bottoms. */
export function isBackPanelPart(part: Pick<Part, "material" | "name" | "panelKey">): boolean {
  if (part.panelKey === "back" || part.panelKey?.startsWith("back:")) return true;
  const n = part.name.trim();
  if (/^drawer\b/i.test(n)) return false;
  return /^Back(\s+[AB0-9]|\s*$)/i.test(n);
}

/** Checks whether a part fits inside the given box with optional rotation override. */
function itemFitsBox(it: Item, boxW: number, boxH: number, allowRot: boolean): boolean {
  if (it.w <= boxW + 0.01 && it.h <= boxH + 0.01) return true;
  if (allowRot && it.h <= boxW + 0.01 && it.w <= boxH + 0.01) return true;
  return false;
}

/**
 * Splits out back panels that exceed the margin-reduced usable sheet but still fit
 * inside the raw physical sheet (either orientation), so normal parts pack with full
 * margins while each tight back gets its own centered single-piece sheet.
 */
function partitionTightBackItems(
  items: Item[],
  usableW: number,
  usableH: number,
  rawW: number,
  rawH: number,
  S: Settings,
): { normalItems: Item[]; tightBackItems: Item[] } {
  const allowRot = !S.grainLock;
  const normalItems: Item[] = [];
  const tightBackItems: Item[] = [];
  for (const it of items) {
    const canRot = allowRot && it.canRotate;
    if (itemFitsBox(it, usableW, usableH, canRot)) {
      normalItems.push(it);
      continue;
    }
    if (isBackPanelPart(it.part) && itemFitsBox(it, rawW, rawH, true)) {
      tightBackItems.push(it);
      continue;
    }
    normalItems.push(it);
  }
  return { normalItems, tightBackItems };
}

interface FreeRectLike {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Subtracts a padded obstacle rectangle from a list of free rectangles (MaxRects split + prune). */
function subtractRectFromFree(rects: FreeRectLike[], ox: number, oy: number, ow: number, oh: number): FreeRectLike[] {
  const ox2 = ox + ow;
  const oy2 = oy + oh;
  const out: FreeRectLike[] = [];
  for (const r of rects) {
    const rx2 = r.x + r.w;
    const ry2 = r.y + r.h;
    if (ox >= rx2 - 0.001 || ox2 <= r.x + 0.001 || oy >= ry2 - 0.001 || oy2 <= r.y + 0.001) {
      out.push(r);
      continue;
    }
    if (ox > r.x + 0.001) {
      out.push({ x: r.x, y: r.y, w: ox - r.x, h: r.h });
    }
    if (ox2 < rx2 - 0.001) {
      out.push({ x: ox2, y: r.y, w: rx2 - ox2, h: r.h });
    }
    if (oy > r.y + 0.001) {
      out.push({ x: r.x, y: r.y, w: r.w, h: oy - r.y });
    }
    if (oy2 < ry2 - 0.001) {
      out.push({ x: r.x, y: oy2, w: r.w, h: ry2 - oy2 });
    }
  }
  const pruned: FreeRectLike[] = [];
  for (let i = 0; i < out.length; i++) {
    const a = out[i];
    if (a.w < 1 || a.h < 1) continue;
    let contained = false;
    for (let j = 0; j < out.length; j++) {
      if (i === j) continue;
      const b = out[j];
      if (
        a.x >= b.x - 0.001 &&
        a.y >= b.y - 0.001 &&
        a.x + a.w <= b.x + b.w + 0.001 &&
        a.y + a.h <= b.y + b.h + 0.001
      ) {
        contained = true;
        break;
      }
    }
    if (!contained) pruned.push(a);
  }
  return pruned;
}

/**
 * Packs tight-fitting back panels inside raw [0..rawW, 0..rawH] bounds using the
 * minimum number of sheets possible:
 * - Multiple tight backs share a single sheet whenever they fit with part clearance
 *   (keeping >= 2.5mm margin on non-tight axes, and centering tight axes; backs that
 *   physically cannot achieve >= 2.5mm per side like 1216mm on 1220mm are exempted).
 * - Compatible normal items pack into the remaining usable zone on each tight-back
 *   sheet (preferring normal configured margins, falling back to >= 2.5mm only when
 *   doing so packs items that would otherwise open an extra sheet).
 */
function buildTightBackSheets(
  tightItems: Item[],
  normalItems: Item[],
  startIndex: number,
  key: string,
  rawW: number,
  rawH: number,
  S: Settings,
): { sheets: Sheet[]; remainingNormal: Item[] } {
  const [mat, thk, mid] = key.split("@");
  const baseMargin = Math.max(0, S.sheetMargin ?? 0);
  const edges = sheetEdgeMargins(S);
  const rawArea = Math.max(1, rawW * rawH);
  const baseMinClr = Math.max(S.partClearance || 0, (S.bitDiameter || 0) * 1.05, 0);
  const baseGap = Math.ceil(baseMinClr * 100) / 100;
  const allowRotGlobal = !S.grainLock;
  const canUse4mmGap =
    Number(S.bitDiameter || 4) <= 4 ||
    resolveActiveProfileCutTool(S, 4, mat as PartMaterial, parseFloat(thk)).valid;

  const packWithNormalEdge = (
    normalEdge: { left: number; right: number; bottom: number; top: number },
    usedMinFallback: boolean,
    gapOverride?: number,
  ) => {
    const gap = gapOverride != null ? Math.ceil(Math.max(0, gapOverride) * 100) / 100 : baseGap;
    const loweredGap = gapOverride != null && gapOverride < baseGap - 0.01;
    const normMinX = normalEdge.left - baseMargin;
    const normMaxX = rawW - normalEdge.right - baseMargin;
    const normMinY = normalEdge.bottom - baseMargin;
    const normMaxY = rawH - normalEdge.top - baseMargin;
    const normW = Math.max(0, normMaxX - normMinX);
    const normH = Math.max(0, normMaxY - normMinY);

    type TightBin = {
      placed: PlacedPart[];
      usedArea: number;
      freeRects: FreeRectLike[];
      stackAxis: "x" | "y" | null;
      stackEndRaw: number;
      minEdgeFallback: boolean;
    };

    const bins: TightBin[] = [];
    // Sort tight backs largest-first so big panels anchor sheets and smaller tight backs stack beside them
    const orderedTight = tightItems
      .map((it) => {
        const fitsNatural = it.w <= rawW + 0.01 && it.h <= rawH + 0.01;
        const rot = !fitsNatural;
        const pw = rot ? it.h : it.w;
        const ph = rot ? it.w : it.h;
        return { it, rot, pw, ph, xTight: pw > normW + 0.01, yTight: ph > normH + 0.01 };
      })
      .sort((a, b) => b.pw * b.ph - a.pw * a.ph);

    for (const tb of orderedTight) {
      let placedIntoExisting = false;
      // Try stacking onto an existing tight-back sheet along its non-tight axis
      for (const bin of bins) {
        if (bin.stackAxis === "y" && !tb.yTight) {
          const nextRawY = bin.stackEndRaw + gap;
          const availNormal = rawH - normalEdge.top - nextRawY;
          const availMin = rawH - NEST_MIN_EDGE_MARGIN_MM - nextRawY;
          if (tb.ph <= availNormal + 0.01 || tb.ph <= availMin + 0.01) {
            const needFallback = tb.ph > availNormal + 0.01;
            const rawX = tb.xTight ? Math.max(0, (rawW - tb.pw) / 2) : normalEdge.left;
            const rawY = needFallback
              ? Math.max(NEST_MIN_EDGE_MARGIN_MM, nextRawY)
              : nextRawY;
            const x = roundMm2(rawX - baseMargin);
            const y = roundMm2(rawY - baseMargin);
            bin.placed.push({
              part: tb.it.part,
              x,
              y,
              w: tb.pw,
              h: tb.ph,
              rotated: Boolean(tb.it.baseRotated) !== tb.rot,
            });
            bin.usedArea += tb.it.w * tb.it.h;
            bin.stackEndRaw = rawY + tb.ph;
            if (needFallback || loweredGap) bin.minEdgeFallback = true;
            bin.freeRects = subtractRectFromFree(bin.freeRects, x - gap, y - gap, tb.pw + gap * 2, tb.ph + gap * 2);
            placedIntoExisting = true;
            break;
          }
          // Try centering all stacked backs inside [NEST_MIN_EDGE_MARGIN_MM..rawH-NEST_MIN_EDGE_MARGIN_MM]
          if (bin.placed.length >= 1) {
            const sortedStack = [...bin.placed].sort((a, b) => a.y - b.y);
            const minRawY = baseMargin + sortedStack[0].y;
            if (minRawY > NEST_MIN_EDGE_MARGIN_MM + 0.01) {
              const totalH =
                sortedStack.reduce((sum, p) => sum + p.h, 0) + gap * sortedStack.length + tb.ph;
              if (totalH <= rawH - 2 * NEST_MIN_EDGE_MARGIN_MM + 0.01) {
                let cursorY = roundMm2(Math.max(NEST_MIN_EDGE_MARGIN_MM, (rawH - totalH) / 2));
                const firstRawY = cursorY;
                for (const sp of sortedStack) {
                  sp.y = roundMm2(cursorY - baseMargin);
                  cursorY = roundMm2(cursorY + sp.h + gap);
                }
                const rawX = tb.xTight ? Math.max(0, (rawW - tb.pw) / 2) : normalEdge.left;
                const x = roundMm2(rawX - baseMargin);
                const y = roundMm2(cursorY - baseMargin);
                bin.placed.push({
                  part: tb.it.part,
                  x,
                  y,
                  w: tb.pw,
                  h: tb.ph,
                  rotated: Boolean(tb.it.baseRotated) !== tb.rot,
                });
                bin.usedArea += tb.it.w * tb.it.h;
                bin.stackEndRaw = cursorY + tb.ph;
                bin.minEdgeFallback =
                  loweredGap ||
                  firstRawY < normalEdge.bottom - 0.01 ||
                  rawH - bin.stackEndRaw < normalEdge.top - 0.01;
                bin.freeRects = normW > 1 && normH > 1 ? [{ x: normMinX, y: normMinY, w: normW, h: normH }] : [];
                for (const pp of bin.placed) {
                  bin.freeRects = subtractRectFromFree(bin.freeRects, pp.x - gap, pp.y - gap, pp.w + gap * 2, pp.h + gap * 2);
                }
                placedIntoExisting = true;
                break;
              }
            }
          }
        } else if (bin.stackAxis === "x" && !tb.xTight) {
          const nextRawX = bin.stackEndRaw + gap;
          const availNormal = rawW - normalEdge.right - nextRawX;
          const availMin = rawW - NEST_MIN_EDGE_MARGIN_MM - nextRawX;
          if (tb.pw <= availNormal + 0.01 || tb.pw <= availMin + 0.01) {
            const needFallback = tb.pw > availNormal + 0.01;
            const rawX = needFallback ? Math.max(NEST_MIN_EDGE_MARGIN_MM, nextRawX) : nextRawX;
            const rawY = tb.yTight ? Math.max(0, (rawH - tb.ph) / 2) : normalEdge.bottom;
            const x = roundMm2(rawX - baseMargin);
            const y = roundMm2(rawY - baseMargin);
            bin.placed.push({
              part: tb.it.part,
              x,
              y,
              w: tb.pw,
              h: tb.ph,
              rotated: Boolean(tb.it.baseRotated) !== tb.rot,
            });
            bin.usedArea += tb.it.w * tb.it.h;
            bin.stackEndRaw = rawX + tb.pw;
            if (needFallback || loweredGap) bin.minEdgeFallback = true;
            bin.freeRects = subtractRectFromFree(bin.freeRects, x - gap, y - gap, tb.pw + gap * 2, tb.ph + gap * 2);
            placedIntoExisting = true;
            break;
          }
          if (bin.placed.length >= 1) {
            const sortedStack = [...bin.placed].sort((a, b) => a.x - b.x);
            const minRawX = baseMargin + sortedStack[0].x;
            if (minRawX > NEST_MIN_EDGE_MARGIN_MM + 0.01) {
              const totalW =
                sortedStack.reduce((sum, p) => sum + p.w, 0) + gap * sortedStack.length + tb.pw;
              if (totalW <= rawW - 2 * NEST_MIN_EDGE_MARGIN_MM + 0.01) {
                let cursorX = roundMm2(Math.max(NEST_MIN_EDGE_MARGIN_MM, (rawW - totalW) / 2));
                const firstRawX = cursorX;
                for (const sp of sortedStack) {
                  sp.x = roundMm2(cursorX - baseMargin);
                  cursorX = roundMm2(cursorX + sp.w + gap);
                }
                const rawY = tb.yTight ? Math.max(0, (rawH - tb.ph) / 2) : normalEdge.bottom;
                const x = roundMm2(cursorX - baseMargin);
                const y = roundMm2(rawY - baseMargin);
                bin.placed.push({
                  part: tb.it.part,
                  x,
                  y,
                  w: tb.pw,
                  h: tb.ph,
                  rotated: Boolean(tb.it.baseRotated) !== tb.rot,
                });
                bin.usedArea += tb.it.w * tb.it.h;
                bin.stackEndRaw = cursorX + tb.pw;
                bin.minEdgeFallback =
                  loweredGap ||
                  firstRawX < normalEdge.left - 0.01 ||
                  rawW - bin.stackEndRaw < normalEdge.right - 0.01;
                bin.freeRects = normW > 1 && normH > 1 ? [{ x: normMinX, y: normMinY, w: normW, h: normH }] : [];
                for (const pp of bin.placed) {
                  bin.freeRects = subtractRectFromFree(bin.freeRects, pp.x - gap, pp.y - gap, pp.w + gap * 2, pp.h + gap * 2);
                }
                placedIntoExisting = true;
                break;
              }
            }
          }
        }
      }
      if (placedIntoExisting) continue;

      const rawX = tb.xTight ? Math.max(0, (rawW - tb.pw) / 2) : normalEdge.left;
      const rawY = tb.yTight ? Math.max(0, (rawH - tb.ph) / 2) : normalEdge.bottom;
      const x = roundMm2(rawX - baseMargin);
      const y = roundMm2(rawY - baseMargin);
      let freeRects: FreeRectLike[] =
        normW > 1 && normH > 1 ? [{ x: normMinX, y: normMinY, w: normW, h: normH }] : [];
      if (freeRects.length > 0) {
        freeRects = subtractRectFromFree(freeRects, x - gap, y - gap, tb.pw + gap * 2, tb.ph + gap * 2);
      }
      const stackAxis: "x" | "y" | null = tb.xTight && !tb.yTight ? "y" : tb.yTight && !tb.xTight ? "x" : null;
      bins.push({
        placed: [
          {
            part: tb.it.part,
            x,
            y,
            w: tb.pw,
            h: tb.ph,
            rotated: Boolean(tb.it.baseRotated) !== tb.rot,
          },
        ],
        usedArea: tb.it.w * tb.it.h,
        freeRects,
        stackAxis,
        stackEndRaw: stackAxis === "y" ? rawY + tb.ph : stackAxis === "x" ? rawX + tb.pw : 0,
        minEdgeFallback: usedMinFallback || loweredGap,
      });
    }

    // Track which normal items remain unpacked (largest area first packs best)
    const remainingIndices = normalItems
      .map((_, idx) => idx)
      .sort((ia, ib) => normalItems[ib].w * normalItems[ib].h - normalItems[ia].w * normalItems[ia].h);
    const usedNormalSet = new Set<number>();

    for (const bin of bins) {
      if (bin.freeRects.length === 0) continue;
      for (const idx of remainingIndices) {
        if (usedNormalSet.has(idx) || bin.freeRects.length === 0) continue;
        const nIt = normalItems[idx];
        const canRot = allowRotGlobal && nIt.canRotate;
        let bestRect: FreeRectLike | null = null;
        let bestRot = false;
        let bestShortSide = Infinity;
        let bestAreaFit = Infinity;

        for (const r of bin.freeRects) {
          const tries: { tw: number; th: number; tRot: boolean }[] = [{ tw: nIt.w, th: nIt.h, tRot: false }];
          if (canRot && Math.abs(nIt.w - nIt.h) > 0.01) {
            tries.push({ tw: nIt.h, th: nIt.w, tRot: true });
          }
          for (const t of tries) {
            if (t.tw <= r.w + 0.001 && t.th <= r.h + 0.001) {
              const shortSide = Math.min(r.w - t.tw, r.h - t.th);
              const areaFit = r.w * r.h - t.tw * t.th;
              if (shortSide < bestShortSide - 0.01 || (Math.abs(shortSide - bestShortSide) <= 0.01 && areaFit < bestAreaFit)) {
                bestRect = r;
                bestRot = t.tRot;
                bestShortSide = shortSide;
                bestAreaFit = areaFit;
              }
            }
          }
        }

        if (!bestRect) continue;
        const nw = bestRot ? nIt.h : nIt.w;
        const nh = bestRot ? nIt.w : nIt.h;
        const nx = Math.ceil(bestRect.x * 100) / 100;
        const ny = Math.ceil(bestRect.y * 100) / 100;
        if (nx + nw > bestRect.x + bestRect.w + 0.001 || ny + nh > bestRect.y + bestRect.h + 0.001) continue;
        if (nx < normMinX - 0.001 || ny < normMinY - 0.001 || nx + nw > normMaxX + 0.001 || ny + nh > normMaxY + 0.001) {
          continue;
        }

        bin.placed.push({
          part: nIt.part,
          x: nx,
          y: ny,
          w: nw,
          h: nh,
          rotated: Boolean(nIt.baseRotated) !== bestRot,
        });
        bin.usedArea += nw * nh;
        usedNormalSet.add(idx);
        bin.freeRects = subtractRectFromFree(bin.freeRects, nx - gap, ny - gap, nw + gap * 2, nh + gap * 2);
      }
    }

    const minOffcut = Math.max(0, S.minOffcut ?? 0);
    const sheets: Sheet[] = bins.map((bin, offset) => {
      const offcuts = bin.freeRects
        .filter((r) => r.w >= minOffcut && r.h >= minOffcut && Math.min(r.w, r.h) >= 50)
        .sort((a, b) => b.w * b.h - a.w * a.h)
        .slice(0, 1)
        .map((r) => ({ x: roundMm2(r.x), y: roundMm2(r.y), w: roundMm2(r.w), h: roundMm2(r.h) }));
      return {
        index: startIndex + offset,
        key,
        material: mat as PartMaterial,
        matId: mid && mid !== "def" ? mid : null,
        thickness: parseFloat(thk),
        sheetW: rawW,
        sheetH: rawH,
        placed: bin.placed,
        offcuts,
        util: Math.min(1, bin.usedArea / rawArea),
        usedArea: bin.usedArea,
        strategy: bin.placed.length > 1 ? "tight-margin-back+packed" : "tight-margin-back",
        tightMarginBack: true,
        ...(bin.minEdgeFallback
          ? {
              minSheetMarginFallback: true,
              ...(loweredGap
                ? {
                    recommendedCutBitMm: 4 as const,
                    effectiveGapMm: SMART_BIT_4_GAP,
                    bitDecisionReason: "kept-4mm" as const,
                  }
                : {}),
            }
          : {}),
      };
    });
    const remainingNormal = normalItems.filter((_, idx) => !usedNormalSet.has(idx));
    return { sheets, remainingNormal };
  };

  const normalRes = packWithNormalEdge(edges, false);
  const hasRoomierEdge =
    edges.left > NEST_MIN_EDGE_MARGIN_MM + 0.01 ||
    edges.right > NEST_MIN_EDGE_MARGIN_MM + 0.01 ||
    edges.bottom > NEST_MIN_EDGE_MARGIN_MM + 0.01 ||
    edges.top > NEST_MIN_EDGE_MARGIN_MM + 0.01;
  const hasRoomierGap = canUse4mmGap && baseGap > SMART_BIT_4_GAP + 0.01;
  if ((hasRoomierEdge || hasRoomierGap) && (normalRes.remainingNormal.length > 0 || normalRes.sheets.length > 1)) {
    const minRes = packWithNormalEdge(
      {
        left: NEST_MIN_EDGE_MARGIN_MM,
        right: NEST_MIN_EDGE_MARGIN_MM,
        bottom: NEST_MIN_EDGE_MARGIN_MM,
        top: NEST_MIN_EDGE_MARGIN_MM,
      },
      true,
      canUse4mmGap ? Math.min(baseGap, SMART_BIT_4_GAP) : undefined,
    );
    const savesSheet =
      minRes.sheets.length < normalRes.sheets.length ||
      (minRes.sheets.length === normalRes.sheets.length &&
        minRes.remainingNormal.length < normalRes.remainingNormal.length);
    if (savesSheet) return minRes;
  }
  return normalRes;
}

export interface NestGroup {
  key: string;
  material: PartMaterial;
  /** Physical sheet edge used for the origin-side clamp clearance. */
  clampAxis?: "X" | "Y";
  /** plywood group: the user plywood material id (null for mdf/back) */
  matId: string | null;
  thickness: number;
  sheets: Sheet[];
  partCount: number;
  totalArea: number;
  avgUtil: number;
  unplaced: number;
  unplacedParts: UnplacedPart[];
  /** Toe-kick & continuous plinth parts intentionally left out to avoid opening an extra sheet. */
  deferredParts?: UnplacedPart[];
  /** Number of extra stock sheets avoided by deferring toe-kick parts. */
  kickCapSheetsSaved?: number;
  /** Total bonus spare toe-kick strips salvaged from leftover plywood space. */
  spareKickCount?: number;
  /** Strip width (mm) used for bonus spare toe-kick strips in this group. */
  spareKickWidthMm?: number;
  /** Distinct spare toe-kick strip widths placed in this group (largest first). */
  spareKickWidthsUsed?: number[];
  strategy: string;
}

interface Item {
  part: Part;
  w: number;
  h: number;
  canRotate: boolean;
  /** true when item (w, h) was pre-transposed 90° so part grain/length runs along sheet Y */
  baseRotated?: boolean;
}

interface FreeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Rotate a hole coordinate if the part was rotated 90° CW: (x,y) -> (y, w - x) */
export function rotPoint(x: number, y: number, w: number): [number, number] {
  return [y, w - x];
}

/**
 * Map a part-local bottom-left feature coordinate to SVG-local coordinates,
 * mirrored consistently for the active `nestFrom` sheet origin.
 */
export function placedFeaturePoint(
  pp: PlacedPart,
  x: number,
  y: number,
  nestFrom?: Settings["nestFrom"],
): [number, number] {
  const deg = effectiveRotDeg(pp);
  const [tx, ty] = transformLocalPoint(x, y, pp.part.w, pp.part.h, deg, Boolean(pp.mirrorX), Boolean(pp.mirrorY));
  const flipX = Boolean(nestFrom?.includes("right"));
  const flipY = nestFrom === undefined || nestFrom.includes("bottom");
  return [flipX ? pp.w - tx : tx, flipY ? pp.h - ty : ty];
}

/**
 * Outline of a placed part in display SVG-local coordinates relative to the
 * mirrored bounding box origin `(cx, cy)`. Matches `mirrorForDisplay` and
 * `placedFeaturePoint` vertex-for-vertex for all four `nestFrom` corners.
 */
export function placedDisplayOutline(
  pp: PlacedPart,
  nestFrom: Settings["nestFrom"] = "bottom left",
): [number, number][] {
  const pts = placedOutline(pp);
  const flipX = nestFrom.includes("right");
  const flipY = nestFrom.includes("bottom");
  if (!flipX && !flipY) return pts;
  return pts.map(([px, py]) => [flipX ? pp.w - px : px, flipY ? pp.h - py : py]);
}

/** outline of a placed part in sheet-local coordinates */
export function placedOutline(pp: PlacedPart): [number, number][] {
  const p = pp.part;
  const base: [number, number][] =
    p.shape === "poly" && p.outline.length > 2
      ? p.outline
      : [
          [0, 0],
          [p.w, 0],
          [p.w, p.h],
          [0, p.h],
        ];
  const deg = effectiveRotDeg(pp);
  const mx = Boolean(pp.mirrorX);
  const my = Boolean(pp.mirrorY);
  if (deg === 0 && !mx && !my) return base;
  return base.map(([x, y]) => transformLocalPoint(x, y, p.w, p.h, deg, mx, my));
}

/** real sheet size for a material: honors per-plywood override, Settings.materialSheets, and Settings.mdfSheet */
export function sheetDimsFor(material: PartMaterial, S: Settings, matId?: string | null): { w: number; h: number } {
  if (material === "mdf" && (S.mdfSheet === "1220x3050" || S.mdfSheet === "3050x1220")) return { w: 1220, h: 3050 };
  if (S.sheetW !== 1220 || S.sheetH !== 2440) {
    return { w: S.sheetW, h: S.sheetH };
  }
  if (material === "plywood" && matId) {
    const pm = plyMaterialById(S, matId);
    if (pm.sheetW && pm.sheetH && Number.isFinite(pm.sheetW) && Number.isFinite(pm.sheetH) && pm.sheetW >= 200 && pm.sheetH >= 200) {
      return { w: pm.sheetW, h: pm.sheetH };
    }
  }
  const configured = material === "plywood" || material === "back" || material === "mdf"
    ? S.materialSheets?.[material]
    : undefined;
  if (configured && Number.isFinite(configured.w) && Number.isFinite(configured.h) && configured.w >= 200 && configured.h >= 200) {
    return { w: configured.w, h: configured.h };
  }
  return { w: S.sheetW, h: S.sheetH };
}

/** sheet-size tag suffix for MDF-auto groups that nest on the 1220×3050 board */
export const SHEET_3050_TAG = "@3050";

/** resolve the real board size for a nest group key (honors the MDF-auto tag and per-material dims) */
export function dimsForGroup(key: string, S: Settings): { w: number; h: number } {
  const segs = key.split("@");
  if (segs[0] === "mdf" && segs[3] === "3050") return { w: 1220, h: 3050 };
  const matId = segs[2] && segs[2] !== "def" ? segs[2] : null;
  return sheetDimsFor(segs[0] as PartMaterial, S, matId);
}

export const NEST_BOTTOM_LEFT_TARGET_MARGIN = 10;
export const NEST_ORIGIN_EDGE_CLEARANCE = NEST_BOTTOM_LEFT_TARGET_MARGIN;
export const NEST_OTHER_EDGE_CLEARANCE = 4.01;
/** Absolute minimum edge margin (mm) enforced on every side of a sheet (exempt only for oversized back panels that physically cannot fit). */
export const NEST_MIN_EDGE_MARGIN_MM = 2.5;
export const NEST_SHIFT_HEADROOM_MM = 10;

let activeMinEdgeFloor: number | null = null;

function effectiveMinEdgeForSheet(sheet: Sheet | undefined, baseMargin: number, bitSafe: number): number {
  if (activeMinEdgeFloor !== null) return Math.max(activeMinEdgeFloor, baseMargin);
  if (sheet?.minSheetMarginFallback) {
    return Math.max(NEST_MIN_EDGE_MARGIN_MM, sheet.effectiveMarginMm ?? NEST_MIN_EDGE_MARGIN_MM);
  }
  return Math.max(NEST_OTHER_EDGE_CLEARANCE, baseMargin, bitSafe);
}

export function nestSheetEdgeMargins(
  margin: number,
  _partClearance: number,
  _origin: Settings["cncSimulation"]["origin"] = "bottom-left",
  _clampAxis: "X" | "Y" = "X",
  bitDiameter?: number,
): { left: number; right: number; bottom: number; top: number } {
  if (activeMinEdgeFloor !== null) {
    const safeEdge = Math.max(NEST_MIN_EDGE_MARGIN_MM, margin, activeMinEdgeFloor);
    return {
      left: safeEdge,
      right: safeEdge,
      bottom: safeEdge,
      top: safeEdge,
    };
  }
  const bitSafe =
    typeof bitDiameter === "number" && Number.isFinite(bitDiameter) && bitDiameter > 0
      ? Number((bitDiameter + 0.01).toFixed(2))
      : 0;
  const safeEdge = Math.max(NEST_MIN_EDGE_MARGIN_MM, margin, NEST_OTHER_EDGE_CLEARANCE, bitSafe);
  return {
    left: safeEdge,
    right: safeEdge,
    bottom: safeEdge,
    top: safeEdge,
  };
}

function transposeOrigin(origin: Settings["cncSimulation"]["origin"]): Settings["cncSimulation"]["origin"] {
  if (origin === "bottom-left") return "bottom-left";
  if (origin === "bottom-right") return "top-left";
  if (origin === "top-left") return "bottom-right";
  return "top-right";
}

function sheetEdgeMargins(S?: Settings) {
  const origin = S?.cncSimulation?.origin ?? "bottom-left";
  const margin = Math.max(0, S?.sheetMargin ?? 10);
  return nestSheetEdgeMargins(margin, S?.partClearance ?? 0, origin, "X", S?.bitDiameter);
}

export function usableSheetSize(width: number, height: number, S?: Settings) {
  const edges = sheetEdgeMargins(S);
  return { width: width - edges.left - edges.right, height: height - edges.bottom - edges.top };
}

/** Area-weighted average utilization across all sheets in the given groups using usableSheetSize consistently. */
export function weightedGroupsAvgUtil(groups: Pick<NestGroup, "sheets">[], S: Settings): number {
  let used = 0;
  let usableTotal = 0;
  for (const g of groups) {
    for (const s of g.sheets) {
      const usable = usableSheetSize(s.sheetW || S.sheetW, s.sheetH || S.sheetH, S);
      used += s.usedArea;
      usableTotal += Math.max(1, usable.width * usable.height);
    }
  }
  return usableTotal > 0 ? Math.min(1, used / usableTotal) : 0;
}

function applySheetEdgeOffsets(sheets: Sheet[], S: Settings) {
  const edges = sheetEdgeMargins(S);
  sheets.forEach((sheet) => {
    const dx = edges.left - S.sheetMargin;
    const dy = edges.bottom - S.sheetMargin;
    sheet.placed = sheet.placed.map((placed) => ({ ...placed, x: placed.x + dx, y: placed.y + dy }));
    sheet.offcuts = sheet.offcuts.map((offcut) => ({ ...offcut, x: offcut.x + dx, y: offcut.y + dy }));
  });
}

function unapplySheetEdgeOffsets(sheets: Sheet[], S: Settings): Sheet[] {
  const edges = sheetEdgeMargins(S);
  const dx = edges.left - S.sheetMargin;
  const dy = edges.bottom - S.sheetMargin;
  return sheets.map((sheet) => ({
    ...sheet,
    placed: sheet.placed.map((placed) => ({ ...placed, x: placed.x - dx, y: placed.y - dy })),
    offcuts: sheet.offcuts.map((offcut) => ({ ...offcut, x: offcut.x - dx, y: offcut.y - dy })),
  }));
}

/* ================= scoring ================= */

/**
 * Lower unplaced wins, then fewer sheets. With equal sheet counts, prefer
 * the largest reusable offcut first, then fewer separate remnants and more
 * total reusable area. This favors a single useful leftover over scattered
 * scraps without sacrificing the overall sheet count.
 */
type Score = [number, number, number, number, number, number, number[]];

/**
 * Super-linear front-loaded part-size score: rewards placing bigger panels
 * (e.g. 800×800 before 780×780) on earlier sheets across all materials.
 * For single-sheet complete layouts it returns 0 so remnant consolidation wins.
 */
function placedSizeScore(unplaced: number, sheets: Sheet[]): number {
  const n = sheets.length;
  if (n <= 1 && unplaced === 0) return 0;
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const weight = n - i;
    for (const p of sheets[i].placed) {
      const area = partRealArea(p.part);
      acc += weight * area * Math.sqrt(area);
    }
  }
  return acc;
}

/**
 * utilizations straight from usedArea (Sheet.util is only finalized AFTER the
 * candidate comparison, so it must never feed the score)
 */
let activeNestObjective: NonNullable<Settings["nestObjective"]> = "min_sheets";

function scoreOf(unplaced: number, sheets: Sheet[], sheetArea: number): Score {
  const utils = sheets.map((s) => s.usedArea / sheetArea).sort((a, b) => b - a);
  const offcuts = sheets.flatMap((sheet) => sheet.offcuts);
  const maxOffcut = offcuts.reduce((area, offcut) => Math.max(area, offcut.w * offcut.h), 0);
  const totalOffcut = offcuts.reduce((area, offcut) => area + offcut.w * offcut.h, 0);
  const sizeScore = placedSizeScore(unplaced, sheets);
  if (activeNestObjective === "max_offcut") {
    return [unplaced, sheets.length, maxOffcut, totalOffcut, -offcuts.length, sizeScore, utils];
  }
  if (activeNestObjective === "max_util") {
    const avgUtilScore = utils.reduce((a, b) => a + b, 0) / Math.max(1, utils.length);
    return [unplaced, sheets.length, avgUtilScore, maxOffcut, -offcuts.length, sizeScore, utils];
  }
  return [
    unplaced,
    sheets.length,
    sizeScore,
    maxOffcut,
    -offcuts.length,
    totalOffcut,
    utils,
  ];
}

/**
 * Convert a margin-relative placed part coordinate into physical outer-sheet coordinates.
 * Single source of truth for aligning downstream verification with machine sheet bounds.
 */
export function toOuterSheetCoords(
  placed: Pick<PlacedPart, "x" | "y" | "w" | "h">,
  margin: number,
): { x: number; y: number; x2: number; y2: number } {
  const m = Math.max(0, margin);
  const x = placed.x + m;
  const y = placed.y + m;
  return { x, y, x2: x + placed.w, y2: y + placed.h };
}

/**
 * Verify every placed part on a margin-relative sheet stays within the outer physical sheet
 * dimensions respecting the specified edge margin.
 */
export function verifySheetOuterMargin(
  sheet: Pick<Sheet, "placed" | "sheetW" | "sheetH">,
  margin: number,
  tolerance = 0.05,
): { ok: boolean; minGapMm: number; violations: number } {
  const m = Math.max(0, margin);
  let minGapMm = Infinity;
  let violations = 0;
  for (const pp of sheet.placed) {
    const outer = toOuterSheetCoords(pp, m);
    const gap = Math.min(outer.x, outer.y, sheet.sheetW - outer.x2, sheet.sheetH - outer.y2);
    if (gap < minGapMm) minGapMm = gap;
    if (gap < m - tolerance) violations++;
  }
  return { ok: violations === 0, minGapMm: Number.isFinite(minGapMm) ? Number(minGapMm.toFixed(2)) : m, violations };
}

/**
 * SAFETY NET — a layout is only ever accepted if it is geometrically valid.
 * Any candidate whose parts overlap or fall outside the sheet is discarded,
 * so a buggy heuristic can never reach the user's sheet.
 */
export function layoutIsValid(sheets: Sheet[], SW: number, SH: number, clr = 0): boolean {
  const EPS = 0.01;
  for (const s of sheets) {
    const p = s.placed;
    const polyCache = p.map((pp) => (isNonRectPolygonPart(pp.part) ? placedPolyPoints(pp) : null));
    for (let i = 0; i < p.length; i++) {
      const a = p[i];
      const polyA = polyCache[i];
      if (polyA) {
        const ba = polyBounds(polyA);
        if (ba.minX < -EPS || ba.minY < -EPS || ba.maxX > SW + EPS || ba.maxY > SH + EPS) return false;
      } else if (a.x < -EPS || a.y < -EPS || a.x + a.w > SW + EPS || a.y + a.h > SH + EPS) {
        return false;
      }
      for (let j = i + 1; j < p.length; j++) {
        const b = p[j];
        // Fast AABB rejection (touching edges are fine)
        const aabbOverlap =
          a.x + a.w > b.x + EPS &&
          b.x + b.w > a.x + EPS &&
          a.y + a.h > b.y + EPS &&
          b.y + b.h > a.y + EPS;
        if (!aabbOverlap) continue;
        const polyB = polyCache[j];
        if (!polyA && !polyB) return false;
        const ptsA = polyA ?? placedPolyPoints(a);
        const ptsB = polyB ?? placedPolyPoints(b);
        if (!polygonsClear(ptsA, ptsB, Math.max(0, clr), undefined, undefined, 0.05)) return false;
      }
    }
  }
  return true;
}

function trimOffcutsToUsableSheet(sheets: Sheet[], width: number, height: number, minSide: number) {
  sheets.forEach((sheet) => {
    sheet.offcuts = sheet.offcuts.flatMap((offcut) => {
      const left = Math.max(0, offcut.x);
      const bottom = Math.max(0, offcut.y);
      const right = Math.min(width, offcut.x + offcut.w);
      const top = Math.min(height, offcut.y + offcut.h);
      const clipped = { x: left, y: bottom, w: right - left, h: top - bottom };
      return clipped.w >= minSide && clipped.h >= minSide ? [clipped] : [];
    });
  });
}

function attachLargestOffcut(sheets: Sheet[], freeFinal: FreeRect[][] | undefined, width: number, height: number, minSide: number) {
  if (!freeFinal) return;
  sheets.forEach((sheet, index) => {
    const largest = (freeFinal[index] ?? [])
      .filter((rect) => rect.w >= minSide && rect.h >= minSide)
      .reduce<FreeRect | undefined>((best, rect) => !best || rect.w * rect.h > best.w * best.h ? rect : best, undefined);
    sheet.offcuts = largest ? [{ ...largest }] : [];
  });
  trimOffcutsToUsableSheet(sheets, width, height, minSide);
}

/** a beats b: fewer unplaced → fewer sheets → larger parts on earlier sheets → best remnant → fuller sheets */
const better = (a: Score, b: Score): boolean => {
  if (a[0] !== b[0]) return a[0] < b[0];
  if (a[1] !== b[1]) return a[1] < b[1];
  if (Math.abs(a[2] - b[2]) > 1) return a[2] > b[2];
  for (const index of [3, 4, 5] as const) if (a[index] !== b[index]) return a[index] > b[index];
  const ua = a[6], ub = b[6];
  const n = Math.min(ua.length, ub.length);
  for (let i = 0; i < n; i++) if (ua[i] !== ub[i]) return ua[i] > ub[i];
  return ua.length > ub.length; // equal so far → the fuller set of sheets wins
};

function estimateStripBandArea(
  placed: PlacedPart[],
  SW: number,
  SH: number,
  clr: number,
  allowRot: boolean,
  minStripW = 80,
  minStripL = SPARE_TOE_KICK_MIN_LEN_MM,
): number {
  const free: FreeRect[] = [{ x: 0, y: 0, w: SW, h: SH }];
  for (const p of placed) {
    const ex = Math.max(0, p.x - clr);
    const ey = Math.max(0, p.y - clr);
    const er = Math.min(SW, p.x + p.w + clr);
    const et = Math.min(SH, p.y + p.h + clr);
    if (er > ex && et > ey) {
      splitFreeRects(free, er - ex, et - ey, { x: ex, y: ey, w: er - ex, h: et - ey }, minStripW);
    }
    if (!free.length || free.length > 500) break;
  }
  let totalArea = 0;
  for (let guard = 0; guard < 60 && free.length > 0; guard++) {
    let best: { fr: FreeRect; horiz: boolean; len: number; count: number; area: number } | null = null;
    for (const fr of free) {
      if (fr.w + 1e-3 < minStripW || fr.h + 1e-3 < minStripW) continue;
      if (fr.w >= minStripL && fr.h >= minStripW) {
        const len = Math.floor(fr.w);
        const count = Math.max(1, Math.floor((fr.h + clr) / (minStripW + clr)));
        const area = count * minStripW * len;
        if (!best || area > best.area) best = { fr, horiz: true, len, count, area };
      }
      if (allowRot && fr.h >= minStripL && fr.w >= minStripW) {
        const len = Math.floor(fr.h);
        const count = Math.max(1, Math.floor((fr.w + clr) / (minStripW + clr)));
        const area = count * minStripW * len;
        if (!best || area > best.area) best = { fr, horiz: false, len, count, area };
      }
    }
    if (!best) break;
    const pw = best.horiz ? best.len : best.count * minStripW + (best.count - 1) * clr;
    const ph = best.horiz ? best.count * minStripW + (best.count - 1) * clr : best.len;
    totalArea += best.area;
    const ex = Math.max(0, best.fr.x - clr);
    const ey = Math.max(0, best.fr.y - clr);
    const er = Math.min(SW, best.fr.x + pw + clr);
    const et = Math.min(SH, best.fr.y + ph + clr);
    splitFreeRects(free, er - ex, et - ey, { x: ex, y: ey, w: er - ex, h: et - ey }, minStripW);
  }
  return totalArea;
}

function refineSheetRemnants(
  sheets: Sheet[],
  itemsIn: Item[],
  SW: number,
  SH: number,
  packW: number,
  packH: number,
  clr: number,
  allowRot: boolean,
  minOffcut: number,
  enableStripBonus = false,
): boolean {
  const itemsByPart = new Map<Part, Item[]>();
  itemsIn.forEach((item) => {
    const items = itemsByPart.get(item.part) ?? [];
    items.push(item);
    itemsByPart.set(item.part, items);
  });
  let improved = false;
  const totalDeadline = Date.now() + 900;
  for (let si = 0; si < sheets.length; si++) {
    const sheet = sheets[si];
    if (sheet.placed.length === 0 || sheet.placed.length > 60) continue;
    const sheetItems = sheet.placed.map((placed) => {
      const item = itemsByPart.get(placed.part)?.shift();
      if (!item) throw new Error(`Missing nesting item for ${placed.part.name} while refining sheet remnants`);
      return item;
    });
    const isLastSheet = si === sheets.length - 1;
    const spareRoom = SW * SH - sheet.usedArea;
    const optimizeStrips = enableStripBonus && spareRoom >= 75 * SPARE_TOE_KICK_MIN_LEN_MM;
    const baseOffcut = sheet.offcuts.reduce((area, offcut) => Math.max(area, offcut.w * offcut.h), 0);
    const baseStripArea = optimizeStrips
      ? estimateStripBandArea(sheet.placed, SW, SH, clr, allowRot)
      : 0;
    let bestScore = baseOffcut + (isLastSheet ? baseStripArea * 2.5 : baseStripArea * 1.5);
    let bestOffcutArea = baseOffcut;
    let bestPlacement: PlacedPart[] | null = null;
    let bestOffcuts: Offcut[] | null = null;

    const considerCandidate = (candidate: Sheet | undefined, freeFinal: FreeRect[][] | undefined) => {
      if (!candidate) return;
      attachLargestOffcut([candidate], freeFinal, SW, SH, minOffcut);
      if (!layoutIsValid([candidate], SW, SH, clr)) return;
      const offcut = candidate.offcuts[0];
      if (
        offcut &&
        candidate.placed.some((placed) =>
          offcut.x < placed.x + placed.w && placed.x < offcut.x + offcut.w &&
          offcut.y < placed.y + placed.h && placed.y < offcut.y + offcut.h,
        )
      ) {
        candidate.offcuts = [];
      }
      const offArea = candidate.offcuts.reduce((a, o) => Math.max(a, o.w * o.h), 0);
      const stripArea = optimizeStrips
        ? estimateStripBandArea(candidate.placed, SW, SH, clr, allowRot)
        : 0;
      const sc = offArea + (isLastSheet ? stripArea * 2.5 : stripArea * 1.5);
      if (sc > bestScore + 1000 || (Math.abs(sc - bestScore) <= 1000 && offArea > bestOffcutArea + 1000)) {
        bestScore = sc;
        bestOffcutArea = offArea;
        bestPlacement = candidate.placed;
        bestOffcuts = candidate.offcuts;
        improved = true;
      }
    };

    if (Date.now() >= totalDeadline) break;
    const sheetDeadline = Math.min(totalDeadline, Date.now() + (isLastSheet ? 180 : 90));
    const trialLimit = sheetItems.length <= 24 ? randomMaxRectsTrials(sheetItems.length) : 14;
    const remHeurs = [...REMNANT_HEURISTICS, "BL"] as const;
    const remSorts = sheetItems.length <= 24 ? ["area_desc"] : ["area_desc", "height_desc", "width_desc", "max_side"];

    for (const bpMode of ["TIGHT", "AREA"] as const) {
      if (Date.now() >= sheetDeadline) break;
      const bp = bestPairSheetPack(sheetItems, packW, packH, allowRot, clr, 1, minOffcut, bpMode, 2, 71 + si);
      if (bp.unplaced.length === 0 && bp.sheets.length === 1) {
        considerCandidate(bp.sheets[0], bp.freeFinal);
      }
    }

    for (const sort of remSorts) {
      if (Date.now() >= sheetDeadline) break;
      for (const heur of remHeurs) {
        if (Date.now() >= sheetDeadline) break;
        const det = maxRectsPack(sheetItems, packW, packH, sort, heur, allowRot, clr, 1, minOffcut, 0, 10, {
          sheetFirst: true,
          rotFirst: false,
        });
        if (det.unplaced.length === 0 && det.sheets.length === 1) {
          considerCandidate(det.sheets[0], det.freeFinal);
        }
        const trials = sort === "area_desc" ? trialLimit : Math.min(4, trialLimit);
        for (let seed = 1; seed <= trials; seed++) {
          if (Date.now() >= sheetDeadline) break;
          const result = maxRectsPack(sheetItems, packW, packH, sort, heur, allowRot, clr, 1, minOffcut, seed, 10);
          if (result.unplaced.length || result.sheets.length !== 1) continue;
          considerCandidate(result.sheets[0], result.freeFinal);
        }
      }
    }

    if (bestPlacement && bestOffcuts) {
      sheet.placed = bestPlacement;
      sheet.offcuts = bestOffcuts;
    }
  }
  return improved;
}

/* ================= sort strategies ================= */

const SORTS: Record<string, (a: Item, b: Item) => number> = {
  height_desc: (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h,
  height_width: (a, b) => b.h - a.h || b.w - a.w,
  area_desc: (a, b) => b.w * b.h - a.w * a.h || Math.max(b.w, b.h) - Math.max(a.w, a.h),
  width_desc: (a, b) => b.w - a.w || b.h - a.h,
  max_side: (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h,
  min_side: (a, b) => Math.min(b.w, b.h) - Math.min(a.w, a.h) || Math.max(b.w, b.h) - Math.max(a.w, a.h),
  diff_desc: (a, b) => Math.abs(b.w - b.h) - Math.abs(a.w - a.h) || b.w * b.h - a.w * a.h,
  perimeter: (a, b) => 2 * (b.w + b.h) - 2 * (a.w + a.h) || b.w * b.h - a.w * a.h,
  strip_w: (a, b) =>
    Math.round(Math.min(b.w, b.h) / 2) - Math.round(Math.min(a.w, a.h) / 2) ||
    Math.max(b.w, b.h) - Math.max(a.w, a.h),
  strip_h: (a, b) =>
    Math.round(Math.max(b.w, b.h) / 2) - Math.round(Math.max(a.w, a.h) / 2) ||
    Math.min(b.w, b.h) - Math.min(a.w, a.h),
};

const SHELF_SORTS = ["height_desc", "height_width", "area_desc", "width_desc", "max_side", "perimeter"];
const MR_SORTS = ["area_desc", "height_desc", "width_desc", "perimeter", "strip_w"];
const CORE_MR_SORTS = ["area_desc", "height_desc", "width_desc", "perimeter", "max_side", "min_side", "diff_desc", "strip_w", "strip_h"];
const FFD_SORTS = ["area_desc", "height_desc", "max_side", "strip_w"];
const MR_HEUR = ["CP", "BL", "BAF", "BSSF", "BLSF", "WSSF"] as const;
const SMART_HEUR = ["CP", "BL", "BSSF", "BAF", "WSSF"] as const;
const REMNANT_HEURISTICS = ["BAF", "BSSF", "BLSF"] as const;
const GUILLOTINE_SPLITS = ["SAS", "SLAS"] as const;

function randomMaxRectsTrials(itemCount: number): number {
  if (itemCount <= 100) return 512;
  if (itemCount <= 250) return 256;
  return 128;
}

function seededShuffle(itemsIn: Item[], seed: number): Item[] {
  const items = [...itemsIn];
  let state = (seed * 9127 + 27) | 0;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  };
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function noisyDescendingOrder(itemsIn: Item[], sortKey: string, seed: number): Item[] {
  let state = (seed * 9127 + 131) | 0;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  };
  const amp = seed % 2 === 0 ? 0.22 : 0.42;
  const keyOf = (it: Item) => {
    if (sortKey === "max_side" || sortKey === "height_desc") return Math.max(it.w, it.h);
    if (sortKey === "min_side") return Math.min(it.w, it.h);
    if (sortKey === "perimeter") return it.w + it.h;
    if (sortKey === "width_desc") return it.w;
    if (sortKey === "diff_desc") return Math.abs(it.w - it.h);
    return it.w * it.h;
  };
  return itemsIn
    .map((it) => ({ it, key: keyOf(it) * (1 + (random() - 0.5) * amp) }))
    .sort((a, b) => b.key - a.key)
    .map((entry) => entry.it);
}

/* ================= shelf packing (OptiNest style) ================= */

function shelfPack(
  itemsIn: Item[],
  SW: number,
  SH: number,
  sortKey: string,
  allowRot: boolean,
  clr: number,
  maxSheets: number,
): { sheets: Sheet[]; unplaced: Item[] } {
  const items = [...itemsIn].sort(SORTS[sortKey]);
  const sheets: Sheet[] = [];
  let sheet = newShell(sheets.length);
  let cursorX = 0;
  let cursorY = 0;
  let shelfH = 0;
  let usedY = 0;
  const unplaced: Item[] = [];

  const newSheet = () => {
    finalizeShelfSheet(sheet, SW, SH);
    sheets.push(sheet);
    sheet = newShell(sheets.length);
    cursorX = 0;
    cursorY = 0;
    shelfH = 0;
    usedY = 0;
  };
  const flushShelf = () => {
    if (cursorX > 0) {
      cursorY += shelfH + clr;
      usedY = Math.max(usedY, cursorY);
      cursorX = 0;
      shelfH = 0;
    }
  };

  for (const it of items) {
    // a part whose grain is locked can never be rotated, regardless of the global flag
    const canRot = allowRot && it.canRotate;
    const opts: { w: number; h: number; rot: boolean }[] = [];
    if (it.w <= SW && it.h <= SH) opts.push({ w: it.w, h: it.h, rot: false });
    if (canRot && it.h <= SW && it.w <= SH && it.w !== it.h) opts.push({ w: it.h, h: it.w, rot: true });
    opts.sort((a, b) => a.h - b.h);
    let placed = false;
    const maxShelfLoops = Math.max(400, Math.ceil(SH / Math.max(1, Math.min(it.w, it.h))) + 8);
    for (let guard = 0; guard < maxShelfLoops && !placed; guard++) {
      for (const o of opts) {
        if (cursorX + o.w <= SW && (shelfH === 0 || o.h <= shelfH)) {
          sheet.placed.push({ part: it.part, x: cursorX, y: cursorY, w: o.w, h: o.h, rotated: Boolean(it.baseRotated) !== o.rot });
          sheet.usedArea += it.w * it.h;
          cursorX += o.w + clr;
          shelfH = Math.max(shelfH, o.h);
          placed = true;
          break;
        }
      }
      if (placed) break;
      flushShelf();
      if (usedY > SH || (cursorX === 0 && shelfH === 0 && sheet.placed.length > 0)) {
        if (sheets.length + 1 >= maxSheets) {
          unplaced.push(it);
          placed = true;
          break;
        }
        newSheet();
      }
    }
    if (!placed) unplaced.push(it);
  }
  // second pass: fill gaps in existing shelves with small unplaced pieces
  for (let i = unplaced.length - 1; i >= 0; i--) {
    const it = unplaced[i];
    const canRot2 = allowRot && it.canRotate;
    const opts: { w: number; h: number; rot: boolean }[] = [{ w: it.w, h: it.h, rot: false }];
    if (canRot2 && it.w !== it.h) opts.push({ w: it.h, h: it.w, rot: true });
    outer: for (const s of sheets) {
      // find shelf gaps: approximate by scanning right edge of each y-band
      const bands = new Map<number, { h: number; right: number }>();
      s.placed.forEach((p) => {
        const b = bands.get(p.y) ?? { h: 0, right: 0 };
        b.h = Math.max(b.h, p.h);
        b.right = Math.max(b.right, p.x + p.w);
        bands.set(p.y, b);
      });
      for (const [by, b] of bands) {
        for (const o of opts) {
          const nx = b.right + clr;
          if (o.h <= b.h && nx + o.w <= SW && by + o.h <= SH) {
            const overlapsAny = s.placed.some((p) => {
              const gapX = Math.max(nx - (p.x + p.w), p.x - (nx + o.w));
              const gapY = Math.max(by - (p.y + p.h), p.y - (by + o.h));
              return gapX < clr - 0.05 && gapY < clr - 0.05;
            });
            if (overlapsAny) continue;
            s.placed.push({ part: it.part, x: nx, y: by, w: o.w, h: o.h, rotated: Boolean(it.baseRotated) !== o.rot });
            s.usedArea += it.w * it.h;
            b.right = nx + o.w;
            unplaced.splice(i, 1);
            break outer;
          }
        }
      }
    }
  }
  finalizeShelfSheet(sheet, SW, SH);
  sheets.push(sheet);
  return { sheets, unplaced };
}

/**
 * Split the free-rect list after placing a w×h part at the bottom-left corner
 * of `at`. Shared by MaxRects and the FFD variant — placement keeps a
 * disjoint, complete free-rect description (with containment pruning), so the
 * geometry stays exact and can never overlap.
 */
function splitFreeRects(freeRects: FreeRect[], w: number, h: number, at: FreeRect, minSide = 30) {
  const rx = at.x;
  const ry = at.y;
  const next: FreeRect[] = [];
  for (const fr of freeRects) {
    if (fr.x >= rx + w || fr.x + fr.w <= rx || fr.y >= ry + h || fr.y + fr.h <= ry) {
      next.push(fr);
      continue;
    }
    // right
    if (fr.x + fr.w > rx + w) next.push({ x: rx + w, y: fr.y, w: fr.x + fr.w - (rx + w), h: fr.h });
    // top
    if (fr.y + fr.h > ry + h) next.push({ x: fr.x, y: ry + h, w: fr.w, h: fr.y + fr.h - (ry + h) });
    // left
    if (fr.x < rx) next.push({ x: fr.x, y: fr.y, w: rx - fr.x, h: fr.h });
    // bottom
    if (fr.y < ry) next.push({ x: fr.x, y: fr.y, w: fr.w, h: ry - fr.y });
  }
  // prune contained / too small
  const pruned: FreeRect[] = [];
  for (let i = 0; i < next.length; i++) {
    const a = next[i];
    if (a.w < minSide || a.h < minSide) continue;
    let contained = false;
    for (let j = 0; j < next.length; j++) {
      if (i === j) continue;
      const b = next[j];
      const covers =
        a.x >= b.x - 1e-6 &&
        a.y >= b.y - 1e-6 &&
        a.x + a.w <= b.x + b.w + 1e-6 &&
        a.y + a.h <= b.y + b.h + 1e-6;
      if (!covers) continue;
      const equal =
        Math.abs(a.x - b.x) < 1e-6 &&
        Math.abs(a.y - b.y) < 1e-6 &&
        Math.abs(a.w - b.w) < 1e-6 &&
        Math.abs(a.h - b.h) < 1e-6;
      // Tie-break identical rectangles by index so we keep one copy instead of deleting both.
      if (!equal || j < i) {
        contained = true;
        break;
      }
    }
    if (!contained) pruned.push(a);
  }
  freeRects.length = 0;
  freeRects.push(...pruned);
}

/* ================= MaxRects packing ================= */

interface MaxRectsOpts {
  sheetFirst?: boolean;
  rotFirst?: boolean;
  noisySeed?: number;
  customOrder?: Item[];
}

function maxRectsPack(
  itemsIn: Item[],
  SW: number,
  SH: number,
  sortKey: string,
  heur: (typeof MR_HEUR)[number],
  allowRot: boolean,
  clr: number,
  maxSheets: number,
  minOff: number,
  shuffleSeed = 0,
  minFreeSide = 30,
  optsArg?: MaxRectsOpts,
): { sheets: Sheet[]; unplaced: Item[]; freeFinal: FreeRect[][] } {
  const items = optsArg?.customOrder
    ? optsArg.customOrder
    : shuffleSeed
      ? seededShuffle(itemsIn, shuffleSeed)
      : optsArg?.noisySeed
        ? noisyDescendingOrder(itemsIn, sortKey, optsArg.noisySeed)
        : [...itemsIn].sort(SORTS[sortKey]);
  const unplaced: Item[] = [];
  /** every sheet stays OPEN so later small parts can fill earlier gaps — saves material */
  const open: { sheet: Sheet; free: FreeRect[] }[] = [{ sheet: newShell(0), free: [{ x: 0, y: 0, w: SW, h: SH }] }];
  const sheetFirst = optsArg?.sheetFirst === true;
  const rotFirst = optsArg?.rotFirst === true;

  for (const it of items) {
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate;
    const opts = canRot && it.w !== it.h ? (rotFirst ? [true, false] : [false, true]) : [false];
    let best: { si: number; rect: FreeRect; w: number; h: number; rot: boolean; score: number } | null = null;

    for (let si = 0; si < open.length; si++) {
      const sheetPlaced = heur === "CP" ? open[si].sheet.placed : null;
      for (const fr of open[si].free) {
        for (const rot of opts) {
          const w = rot ? ph : pw;
          const h = rot ? pw : ph;
          if (w > fr.w + 1e-6 || h > fr.h + 1e-6) continue;
          let score: number;
          if (heur === "CP") {
            let contact = 0;
            if (fr.x <= 0.5) contact += h;
            if (fr.x + w >= SW - 0.5) contact += h;
            if (fr.y <= 0.5) contact += w;
            if (fr.y + h >= SH - 0.5) contact += w;
            if (sheetPlaced) {
              for (let pi = 0; pi < sheetPlaced.length; pi++) {
                const p = sheetPlaced[pi];
                const px2 = p.x + p.w + clr;
                const py2 = p.y + p.h + clr;
                if (Math.abs(fr.x - px2) < 0.5 || Math.abs(fr.x + w - p.x) < 0.5) {
                  const ov = Math.min(fr.y + h, py2) - Math.max(fr.y, p.y);
                  if (ov > 0) contact += ov;
                }
                if (Math.abs(fr.y - py2) < 0.5 || Math.abs(fr.y + h - p.y) < 0.5) {
                  const ov = Math.min(fr.x + w, px2) - Math.max(fr.x, p.x);
                  if (ov > 0) contact += ov;
                }
              }
            }
            score = -contact * 1000 + Math.min(fr.w - w, fr.h - h) * 0.01 + fr.y * 0.001 + fr.x * 0.0001;
          } else if (heur === "BL") {
            score = (fr.y + h) * 10000 + fr.x;
          } else if (heur === "BAF") {
            score = fr.w * fr.h - w * h;
          } else if (heur === "BSSF") {
            score = Math.min(fr.w - w, fr.h - h);
          } else if (heur === "WSSF") {
            score = Math.min(fr.w - w, fr.h - h) * 1000 + Math.max(fr.w - w, fr.h - h);
          } else {
            score = Math.max(fr.w - w, fr.h - h);
          }
          // Flush-edge bonus reduces narrow unfillable slivers between adjacent parts.
          if (fr.w - w < 1.5) score -= 0.5;
          if (fr.h - h < 1.5) score -= 0.5;
          // Prefer filling earlier (already opened) sheets with meaningful pressure when not strict sheetFirst.
          if (!sheetFirst) score += heur === "BAF" ? si * 1500 : heur === "BL" ? si * 500 : si * 12;
          if (!best || score < best.score) best = { si, rect: fr, w, h, rot, score };
        }
      }
      if (sheetFirst && best) break;
    }

    if (!best) {
      if (open.length >= maxSheets) {
        unplaced.push(it);
        continue;
      }
      const fits = pw <= SW && ph <= SH;
      const fitsRot = canRot && ph <= SW && pw <= SH;
      if (!fits && !fitsRot) {
        unplaced.push(it);
        continue;
      }
      const rot = opts.find((r) => (r ? fitsRot : fits)) ?? (!fits && fitsRot);
      const shell = { sheet: newShell(open.length), free: [{ x: 0, y: 0, w: SW, h: SH }] };
      open.push(shell);
      const w = rot ? ph : pw;
      const h = rot ? pw : ph;
      place(it, w, h, rot, shell.free[0], shell.sheet);
      splitFree(shell.free, w, h, shell.free[0]);
      continue;
    }
    const tgt = open[best.si];
    place(it, best.w, best.h, best.rot, best.rect, tgt.sheet);
    splitFree(tgt.free, best.w, best.h, best.rect);
  }

  const sheets = open.map((o) => o.sheet);
  const freeFinal = open.map((o) => o.free.filter((f) => f.w >= minOff && f.h >= minOff));
  return { sheets, unplaced, freeFinal };

  function place(it: Item, w: number, h: number, rot: boolean, fr: FreeRect, s: Sheet) {
    s.placed.push({ part: it.part, x: fr.x, y: fr.y, w: w - clr, h: h - clr, rotated: Boolean(it.baseRotated) !== rot });
    s.usedArea += it.w * it.h;
  }
  function splitFree(freeRects: FreeRect[], w: number, h: number, at: FreeRect) {
    splitFreeRects(freeRects, w, h, at, minFreeSide);
  }
}

/**
 * Large-Neighborhood Search post-pass: try repacking the k least-filled sheets
 * into k - 1 sheets (for k = 2..4) whenever spare area across them fits on fewer boards.
 */
function consolidateSparseSheets(
  best: RunResult,
  itemsIn: Item[],
  SW: number,
  SH: number,
  packW: number,
  packH: number,
  clr: number,
  allowRot: boolean,
  minOff: number,
): boolean {
  if (best.unplaced > 0 || best.sheets.length < 3) return false;
  const sheetArea = SW * SH;
  const itemPool = new Map<Part, Item[]>();
  itemsIn.forEach((item) => {
    const arr = itemPool.get(item.part) ?? [];
    arr.push(item);
    itemPool.set(item.part, arr);
  });
  const takeItemsFor = (sheets: Sheet[]): Item[] => {
    const taken = new Map<Part, number>();
    const out: Item[] = [];
    for (const sheet of sheets) {
      for (const pp of sheet.placed) {
        const idx = taken.get(pp.part) ?? 0;
        const arr = itemPool.get(pp.part);
        const it = arr?.[idx];
        if (it) out.push(it);
        taken.set(pp.part, idx + 1);
      }
    }
    return out;
  };

  let reduced = false;
  let improvedRound = true;
  while (improvedRound && best.sheets.length >= 3) {
    improvedRound = false;
    const order = best.sheets
      .map((s, idx) => ({ idx, area: s.usedArea }))
      .sort((a, b) => a.area - b.area)
      .map((e) => e.idx);
    for (let k = 2; k <= Math.min(8, best.sheets.length); k++) {
      const targetIndices = order.slice(0, k);
      const subsetSheets = targetIndices.map((idx) => best.sheets[idx]);
      const subsetArea = subsetSheets.reduce((a, s) => a + s.usedArea, 0);
      if (subsetArea > (k - 1) * sheetArea * 0.995) continue;
      const subsetItems = takeItemsFor(subsetSheets);
      if (subsetItems.length === 0) continue;

      let replacement: Sheet[] | null = null;
      const tryCandidate = (res: { sheets: Sheet[]; unplaced: Item[]; freeFinal: FreeRect[][] }) => {
        if (res.unplaced.length > 0 || res.sheets.length >= k) return false;
        const placedCount = res.sheets.reduce((sum, sh) => sum + sh.placed.length, 0);
        if (placedCount !== subsetItems.length) return false;
        attachLargestOffcut(res.sheets, res.freeFinal, SW, SH, minOff);
        trimOffcutsToUsableSheet(res.sheets, SW, SH, minOff);
        if (!layoutIsValid(res.sheets, SW, SH, clr)) return false;
        replacement = res.sheets;
        return true;
      };

      const rotFlag = allowRot;
      outerLns: for (const minFree of [20, 10]) {
        // Try fast Skyline & FFD packers that often drop an entire trailing sheet
        for (const sort of CORE_MR_SORTS) {
          if (tryCandidate(skylinePack(subsetItems, packW, packH, sort, rotFlag, clr, k - 1, minOff))) {
            break outerLns;
          }
          if (tryCandidate(maxRectsFFD(subsetItems, packW, packH, sort, rotFlag, clr, k - 1))) {
            break outerLns;
          }
        }
        for (const sort of CORE_MR_SORTS) {
          for (const heur of SMART_HEUR) {
            for (const rf of rotFlag ? [false, true] : [false]) {
              if (tryCandidate(maxRectsPack(subsetItems, packW, packH, sort, heur, rotFlag, clr, k - 1, minOff, 0, minFree, { sheetFirst: true, rotFirst: rf }))) {
                break outerLns;
              }
            }
          }
        }
        for (const sort of CORE_MR_SORTS) {
          for (const sp of GUILLOTINE_SPLITS) {
            if (tryCandidate(guillotinePack(subsetItems, packW, packH, sort, sp, rotFlag, clr, k - 1, minOff))) {
              break outerLns;
            }
          }
        }
        const noisyLimit = k <= 4 ? 64 : 40;
        for (let seed = 1; seed <= noisyLimit; seed++) {
          const sSort = CORE_MR_SORTS[seed % CORE_MR_SORTS.length];
          const sHeur = seed % 3 === 0 ? "BSSF" : seed % 3 === 1 ? "CP" : "BAF";
          if (tryCandidate(maxRectsPack(subsetItems, packW, packH, sSort, sHeur, rotFlag, clr, k - 1, minOff, 0, minFree, { sheetFirst: true, rotFirst: seed % 2 === 1, noisySeed: seed }))) {
            break outerLns;
          }
        }
      }

      if (replacement) {
        const dropSet = new Set(targetIndices);
        best.sheets = [...best.sheets.filter((_, idx) => !dropSet.has(idx)), ...replacement];
        best.score = scoreOf(best.unplaced, best.sheets, sheetArea);
        if (!best.strategy.includes("+lns")) best.strategy = `${best.strategy}+lns`;
        improvedRound = true;
        reduced = true;
        break;
      }
    }
  }
  return reduced;
}

/**
 * Global Feasibility-Jump solver: when the best layout uses N sheets and total
 * part area can theoretically fit in N - 1 sheets, iteratively pack into N - 1
 * sheets while escalating the priority weight of any unplaced parts so they are
 * placed earlier on subsequent attempts. Drops whole sheets on tight kitchen jobs.
 */
function tryReduceSheetCount(
  best: RunResult,
  itemsIn: Item[],
  SW: number,
  SH: number,
  packW: number,
  packH: number,
  clr: number,
  allowRot: boolean,
  minOff: number,
  maxTrials = 240,
  deadlineMs?: number,
): boolean {
  if (best.unplaced > 0 || best.sheets.length < 2 || itemsIn.length < 2) return false;
  const sheetArea = SW * SH;
  const totalPackArea = itemsIn.reduce((a, it) => a + (it.w + clr) * (it.h + clr), 0);
  const minByArea = Math.max(1, Math.ceil(totalPackArea / (packW * packH)));
  if (best.sheets.length <= minByArea) return false;

  const heurs: (typeof MR_HEUR)[number][] = ["BSSF", "BAF", "BL", "WSSF", "CP", "BLSF"];
  let reduced = false;

  while (best.sheets.length > minByArea) {
    if (deadlineMs != null && Date.now() >= deadlineMs) break;
    const target = best.sheets.length - 1;
    let found = false;

    const acceptReduction = (
      res: { sheets: Sheet[]; unplaced: Item[]; freeFinal?: FreeRect[][] },
      tag: string,
    ): boolean => {
      if (res.unplaced.length !== 0 || res.sheets.length > target) return false;
      const placedCount = res.sheets.reduce((sum, sh) => sum + sh.placed.length, 0);
      if (placedCount !== itemsIn.length) return false;
      attachLargestOffcut(res.sheets, res.freeFinal, SW, SH, minOff);
      trimOffcutsToUsableSheet(res.sheets, SW, SH, minOff);
      if (!layoutIsValid(res.sheets, SW, SH, clr)) return false;
      best.sheets = res.sheets;
      best.unplaced = 0;
      best.unplacedItems = [];
      best.score = scoreOf(0, res.sheets, sheetArea);
      if (!best.strategy.includes(tag)) best.strategy = `${best.strategy}${tag}`;
      reduced = true;
      found = true;
      return true;
    };

    // Fast structural packers at exact target sheet count before randomized weight escalation.
    for (let mIdx = 0; mIdx < BEST_PAIR_MODES.length && !found; mIdx++) {
      if (deadlineMs != null && Date.now() >= deadlineMs) break;
      const bp = bestPairSheetPack(itemsIn, packW, packH, allowRot, clr, target, minOff, BEST_PAIR_MODES[mIdx], itemsIn.length <= 160 ? 4 : 2, 100 + target * 7 + mIdx, deadlineMs);
      acceptReduction(bp, "+bp-red");
    }
    if (!found) {
      const redSorts = ["area_desc", "max_side", "height_desc", "perimeter", "diff_desc"];
      for (const sort of redSorts) {
        if (found || (deadlineMs != null && Date.now() >= deadlineMs)) break;
        const sky = skylinePack(itemsIn, packW, packH, sort, allowRot, clr, target, minOff);
        if (acceptReduction(sky, "+sky-red")) break;
        for (const sp of GUILLOTINE_SPLITS) {
          const gui = guillotinePack(itemsIn, packW, packH, sort, sp, allowRot, clr, target, minOff);
          if (acceptReduction(gui, "+gui-red")) break;
        }
      }
    }
    // Second diversified noisy Best-Pair wave targeting exact N - 1 sheets with distinct anchor orders.
    if (!found) {
      for (let mIdx = 0; mIdx < BEST_PAIR_MODES.length && !found; mIdx++) {
        if (deadlineMs != null && Date.now() >= deadlineMs) break;
        const bp2 = bestPairSheetPack(itemsIn, packW, packH, allowRot, clr, target, minOff, BEST_PAIR_MODES[mIdx], itemsIn.length <= 220 ? 4 : 3, 210 + target * 13 + mIdx, deadlineMs);
        acceptReduction(bp2, "+bp-red");
      }
    }
    if (found) continue;

    const weights = new Float64Array(itemsIn.length);
    for (let i = 0; i < itemsIn.length; i++) {
      const it = itemsIn[i];
      weights[i] = it.w * it.h + Math.max(it.w, it.h) * 20;
    }
    let seed = 17 + target * 31;
    const rnd = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      return (seed >>> 0) / 4294967296;
    };

    for (let iter = 0; iter < maxTrials; iter++) {
      if (deadlineMs != null && (iter & 7) === 0 && Date.now() >= deadlineMs) break;
      const heur = heurs[iter % heurs.length];
      const rotFirst = (iter & 1) === 0;
      const sheetFirst = iter % 3 !== 2;
      const indices = itemsIn.map((_, idx) => ({ idx, key: weights[idx] * (1 + (rnd() - 0.5) * 0.08) }));
      indices.sort((a, b) => b.key - a.key);
      const customOrder = indices.map((e) => itemsIn[e.idx]);

      const res = maxRectsPack(itemsIn, packW, packH, "area_desc", heur, allowRot, clr, target, minOff, 0, 8, {
        sheetFirst,
        rotFirst,
        customOrder,
      });
      if (res.unplaced.length === 0 && res.sheets.length <= target) {
        const placedCount = res.sheets.reduce((sum, sh) => sum + sh.placed.length, 0);
        if (placedCount !== itemsIn.length) continue;
        attachLargestOffcut(res.sheets, res.freeFinal, SW, SH, minOff);
        trimOffcutsToUsableSheet(res.sheets, SW, SH, minOff);
        if (layoutIsValid(res.sheets, SW, SH, clr)) {
          best.sheets = res.sheets;
          best.unplaced = 0;
          best.unplacedItems = [];
          best.score = scoreOf(0, res.sheets, sheetArea);
          if (!best.strategy.includes("+fj")) best.strategy = `${best.strategy}+fj`;
          reduced = true;
          found = true;
          break;
        }
      }

      if (res.unplaced.length > 0) {
        const unpSet = new Set(res.unplaced);
        for (let i = 0; i < itemsIn.length; i++) {
          if (unpSet.has(itemsIn[i])) weights[i] *= 1.28 + rnd() * 0.24;
        }
      }
      if (iter % 60 === 59) {
        const mode = Math.floor(iter / 60) % 4;
        for (let i = 0; i < itemsIn.length; i++) {
          const it = itemsIn[i];
          const base =
            mode === 0
              ? Math.max(it.w, it.h) * 1000 + it.w * it.h
              : mode === 1
                ? Math.min(it.w, it.h) * 1000 + Math.max(it.w, it.h)
                : mode === 2
                  ? (it.w + it.h) * 500
                  : it.w * it.h;
          weights[i] = base * (0.85 + rnd() * 0.3);
        }
      }
    }

    if (!found) break;
  }

  return reduced;
}

/* ================= Best-Pair Sequential Sheet Packer (OptiNest-style) =================
 * Instead of placing one item at a time in a fixed list order, each sheet
 * repeatedly selects the BEST (remaining item × free rectangle × orientation)
 * tuple that yields exact edge matches, avoids unfillable slivers, and packs
 * each sheet to 95–98%+ density before opening the next sheet.
 */
type BestPairMode = "TIGHT" | "EXACT" | "AREA" | "WIDTH_MATCH";
const BEST_PAIR_MODES: BestPairMode[] = ["TIGHT", "EXACT", "AREA", "WIDTH_MATCH"];

function fillOneSheetBestPair(
  pool: Item[],
  SW: number,
  SH: number,
  clr: number,
  allowRot: boolean,
  minOff: number,
  seed: number,
  mode: BestPairMode,
  mustAnchorFirst: boolean,
  anchorMode = 0,
  noiseAmp = 25000,
): { sheet: Sheet; free: FreeRect[]; packUsedArea: number; remaining: Item[] } {
  let state = (seed * 9127 + 53) | 0;
  const rnd = () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  };
  const sheet = newShell(0);
  const free: FreeRect[] = [{ x: 0, y: 0, w: SW, h: SH }];
  const avail = [...pool].sort((a, b) => {
    const am = anchorMode & 3;
    if (am === 1) return b.w * b.h - a.w * a.h || Math.max(b.w, b.h) - Math.max(a.w, a.h);
    if (am === 2) return Math.min(b.w, b.h) - Math.min(a.w, a.h) || b.w * b.h - a.w * a.h;
    if (am === 3) return (b.w + b.h) - (a.w + a.h) || b.w * b.h - a.w * a.h;
    return Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h;
  });
  let packUsedArea = 0;

  const commit = (ai: number, fr: FreeRect, w: number, h: number, rot: boolean) => {
    const it = avail[ai];
    sheet.placed.push({
      part: it.part,
      x: fr.x,
      y: fr.y,
      w: w - clr,
      h: h - clr,
      rotated: Boolean(it.baseRotated) !== rot,
    });
    sheet.usedArea += it.w * it.h;
    packUsedArea += w * h;
    avail.splice(ai, 1);
    splitFreeRects(free, w, h, fr, 4);
  };

  if (mustAnchorFirst && avail.length > 0) {
    const it = avail[0];
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate;
    const fits0 = pw <= SW + 1e-6 && ph <= SH + 1e-6;
    const fitsR = canRot && ph <= SW + 1e-6 && pw <= SH + 1e-6;
    if (fits0 || fitsR) {
      let useRot = false;
      if (fits0 && fitsR) {
        // Align long side along the sheet's longer axis to keep the cleanest remaining strip
        useRot = (SH >= SW) ? pw > ph : ph > pw;
      } else if (!fits0 && fitsR) {
        useRot = true;
      }
      commit(0, free[0], useRot ? ph : pw, useRot ? pw : ph, useRot);
    }
  }

  while (avail.length > 0 && free.length > 0) {
    let best: { ai: number; fr: FreeRect; w: number; h: number; rot: boolean; score: number } | null = null;
    for (let ai = 0; ai < avail.length; ai++) {
      const it = avail[ai];
      const pw = it.w + clr;
      const ph = it.h + clr;
      const area = pw * ph;
      const canRot = allowRot && it.canRotate && Math.abs(it.w - it.h) > 0.1;
      const opts = canRot ? [false, true] : [false];
      for (let fi = 0; fi < free.length; fi++) {
        const fr = free[fi];
        for (const rot of opts) {
          const w = rot ? ph : pw;
          const h = rot ? pw : ph;
          if (w > fr.w + 1e-6 || h > fr.h + 1e-6) continue;
          const dw = fr.w - w;
          const dh = fr.h - h;
          const exact = (dw < 1 ? 1 : 0) + (dh < 1 ? 1 : 0);
          const tinySliver = (dw > 0.5 && dw < 45 ? 1 : 0) + (dh > 0.5 && dh < 45 ? 1 : 0);
          const maxSide = Math.max(w, h);
          let score: number;
          if (mode === "TIGHT") {
            score = exact * 5e5 - tinySliver * 6e4 + area * 3.0 + maxSide * 200 - Math.min(dw, dh) * 600 - Math.max(dw, dh) * 10;
          } else if (mode === "EXACT") {
            score = exact * 5e5 + area * 1.5 + maxSide * 150 - Math.min(dw, dh) * 1200 - Math.max(dw, dh) * 100;
          } else if (mode === "AREA") {
            score = area * 4.0 + maxSide * 400 + exact * 120000 - Math.min(dw, dh) * 300;
          } else {
            score = area * 1.5 + maxSide * 150 - Math.min(dw, dh) * 1500 + exact * 2e5 - (fr.y + h) * 15;
          }
          if (seed > 0 && noiseAmp > 0) score += (rnd() - 0.5) * noiseAmp;
          if (!best || score > best.score) best = { ai, fr, w, h, rot, score };
        }
      }
    }
    if (!best) break;
    commit(best.ai, best.fr, best.w, best.h, best.rot);
  }

  return { sheet, free: free.filter((f) => f.w >= minOff && f.h >= minOff), packUsedArea, remaining: avail };
}

function bestPairSheetPack(
  itemsIn: Item[],
  SW: number,
  SH: number,
  allowRot: boolean,
  clr: number,
  maxSheets: number,
  minOff: number,
  mode: BestPairMode,
  trialsPerSheet = 4,
  seedOffset = 0,
  deadlineMs?: number,
): { sheets: Sheet[]; unplaced: Item[]; freeFinal: FreeRect[][] } {
  const sheets: Sheet[] = [];
  const freeFinal: FreeRect[][] = [];
  let remaining = [...itemsIn];

  while (remaining.length > 0 && sheets.length < maxSheets) {
    if (deadlineMs != null && Date.now() >= deadlineMs) break;
    let best: ReturnType<typeof fillOneSheetBestPair> | null = null;
    for (let t = 0; t < trialsPerSheet; t++) {
      if (deadlineMs != null && t > 0 && Date.now() >= deadlineMs) break;
      const m = t === 0 ? mode : BEST_PAIR_MODES[(t + seedOffset) % BEST_PAIR_MODES.length];
      const anchorMode = (t + seedOffset) & 3;
      const noiseAmp = seedOffset === 0 ? (t === 0 ? 0 : 25000) : seedOffset < 4 ? 45000 : 85000;
      const cand = fillOneSheetBestPair(
        remaining,
        SW,
        SH,
        clr,
        allowRot,
        minOff,
        seedOffset * 100 + t,
        m,
        t % 2 === 0,
        anchorMode,
        noiseAmp,
      );
      const candSizeScore = placedSizeScore(cand.remaining.length, [cand.sheet]);
      const bestSizeScore = best ? placedSizeScore(best.remaining.length, [best.sheet]) : -1;
      if (
        !best ||
        cand.packUsedArea > best.packUsedArea + 1 ||
        (Math.abs(cand.packUsedArea - best.packUsedArea) <= 1 && candSizeScore > bestSizeScore + 1)
      ) {
        best = cand;
      }
    }
    if (!best || best.sheet.placed.length === 0) break;
    best.sheet.index = sheets.length;
    sheets.push(best.sheet);
    freeFinal.push(best.free);
    remaining = best.remaining;
  }

  return { sheets, unplaced: remaining, freeFinal };
}

/* ================= Ejection-Chain & Ruin-and-Recreate LNS =================
 * After global strategies produce N sheets, when area allows N - 1 sheets,
 * this pass attacks the sparsest (tail) sheet using:
 *   1. Direct insertion into any free pocket across earlier sheets
 *   2. 1-for-k ejection chains (force a tail part onto another sheet, re-home
 *      any bumped parts or swap strictly smaller leftovers onto the tail)
 *   3. Multi-sheet ruin-and-recreate repacking k = 2..6 sheets into k - 1
 *      using randomized multi-mode Best-Pair packing.
 * Every accepted state is validated with layoutIsValid(sheets, SW, SH).
 */
function fillSheetWithOptions(
  pool: Item[],
  packW: number,
  packH: number,
  clr: number,
  allowRot: boolean,
  mode: number,
  seed: number,
  noise: number,
  anchorItem: Item | null,
  forcedItems?: Item[],
): { sheet: Sheet; free: FreeRect[]; placedItems: Item[]; packUsedArea: number; remaining: Item[] } | null {
  let state = (seed * 9127 + 53) | 0;
  const rnd = () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  };
  const sheet = newShell(0);
  const placedItems: Item[] = [];
  const free: FreeRect[] = [{ x: 0, y: 0, w: packW, h: packH }];
  const forcedSet = forcedItems?.length ? new Set(forcedItems) : null;
  const avail = forcedSet ? pool.filter((it) => !forcedSet.has(it)) : [...pool];
  let packUsedArea = 0;

  const commitFrom = (arr: Item[], ai: number, fr: FreeRect, w: number, h: number, rot: boolean) => {
    const it = arr[ai];
    sheet.placed.push({
      part: it.part,
      x: fr.x,
      y: fr.y,
      w: w - clr,
      h: h - clr,
      rotated: Boolean(it.baseRotated) !== rot,
    });
    placedItems.push(it);
    sheet.usedArea += it.w * it.h;
    packUsedArea += w * h;
    arr.splice(ai, 1);
    splitFreeRects(free, w, h, fr, 4);
  };

  if (forcedItems?.length) {
    const fQueue = [...forcedItems].sort((a, b) => b.w * b.h - a.w * a.h);
    while (fQueue.length > 0) {
      let best: { ai: number; fr: FreeRect; w: number; h: number; rot: boolean; score: number } | null = null;
      for (let ai = 0; ai < fQueue.length; ai++) {
        const it = fQueue[ai];
        const pw = it.w + clr;
        const ph = it.h + clr;
        const opts = allowRot && it.canRotate && Math.abs(it.w - it.h) > 0.1 ? [false, true] : [false];
        for (let fi = 0; fi < free.length; fi++) {
          const fr = free[fi];
          for (const rot of opts) {
            const w = rot ? ph : pw;
            const h = rot ? pw : ph;
            if (w > fr.w + 1e-6 || h > fr.h + 1e-6) continue;
            const dw = fr.w - w;
            const dh = fr.h - h;
            const sc = (dw < 1 ? 1e6 : 0) + (dh < 1 ? 1e6 : 0) - Math.min(dw, dh) * 2000 - fr.x * 10 - fr.y * 10 + (rnd() - 0.5) * 2000;
            if (!best || sc > best.score) best = { ai, fr, w, h, rot, score: sc };
          }
        }
      }
      if (!best) return null;
      commitFrom(fQueue, best.ai, best.fr, best.w, best.h, best.rot);
    }
  } else if (anchorItem) {
    const ai = avail.indexOf(anchorItem);
    if (ai >= 0) {
      const it = avail[ai];
      const pw = it.w + clr;
      const ph = it.h + clr;
      const fits0 = pw <= packW + 1e-6 && ph <= packH + 1e-6;
      const fitsR = allowRot && it.canRotate && ph <= packW + 1e-6 && pw <= packH + 1e-6;
      if (fits0 || fitsR) {
        let rot = false;
        if (fits0 && fitsR) rot = packH >= packW ? pw > ph : ph > pw;
        else if (fitsR) rot = true;
        commitFrom(avail, ai, free[0], rot ? ph : pw, rot ? pw : ph, rot);
      }
    }
  }

  while (avail.length > 0 && free.length > 0) {
    let best: { ai: number; fr: FreeRect; w: number; h: number; rot: boolean; score: number } | null = null;
    for (let ai = 0; ai < avail.length; ai++) {
      const it = avail[ai];
      const pw = it.w + clr;
      const ph = it.h + clr;
      const area = pw * ph;
      const opts = allowRot && it.canRotate && Math.abs(it.w - it.h) > 0.1 ? [false, true] : [false];
      for (let fi = 0; fi < free.length; fi++) {
        const fr = free[fi];
        for (const rot of opts) {
          const w = rot ? ph : pw;
          const h = rot ? pw : ph;
          if (w > fr.w + 1e-6 || h > fr.h + 1e-6) continue;
          const dw = fr.w - w;
          const dh = fr.h - h;
          const exact = (dw < 1.5 ? 1 : 0) + (dh < 1.5 ? 1 : 0);
          const sliver = (dw > 0.5 && dw < 45 ? 1 : 0) + (dh > 0.5 && dh < 45 ? 1 : 0);
          let sc: number;
          if (mode === 0) sc = exact * 1.2e6 - sliver * 4e5 + area * 0.8 - Math.min(dw, dh) * 1800 - Math.max(dw, dh) * 10;
          else if (mode === 1) sc = exact * 9e5 - Math.min(dw, dh) * 3500 - Math.max(dw, dh) * 150 + area * 0.3;
          else if (mode === 2) sc = area * 1.2 + exact * 2.5e5 - sliver * 3.5e5 - Math.min(dw, dh) * 900;
          else if (mode === 3) sc = -Math.min(dw, dh) * 5000 + area * 0.2 + exact * 2e5 - (fr.y + h) * 12;
          else sc = -dw * 2000 - dh * 2000 + area * 0.5 + exact * 6e5;
          if (noise > 0) sc += (rnd() - 0.5) * noise;
          if (!best || sc > best.score) best = { ai, fr, w, h, rot, score: sc };
        }
      }
    }
    if (!best) break;
    commitFrom(avail, best.ai, best.fr, best.w, best.h, best.rot);
  }
  return { sheet, free, placedItems, packUsedArea, remaining: avail };
}

function bestSingleSheetForLns(
  rem: Item[],
  packW: number,
  packH: number,
  clr: number,
  allowRot: boolean,
  trials: number,
  seedBase: number,
): { sheet: Sheet; free: FreeRect[]; placedItems: Item[]; packUsedArea: number; remaining: Item[] } | null {
  if (!rem.length) return null;
  const byMaxDim = [...rem].sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h);
  const byArea = [...rem].sort((a, b) => b.w * b.h - a.w * a.h);
  let best: { sheet: Sheet; free: FreeRect[]; placedItems: Item[]; packUsedArea: number; remaining: Item[] } | null = null;
  for (let t = 0; t < trials; t++) {
    const mode = t % 5;
    const anchor = t === 0 ? byMaxDim[0] : t === 1 ? byArea[0] : null;
    const noise = t < 5 ? 0 : 70000 + (t % 3) * 90000;
    const cand = fillSheetWithOptions(rem, packW, packH, clr, allowRot, mode, seedBase + t * 13, noise, anchor);
    if (cand && (!best || cand.packUsedArea > best.packUsedArea)) best = cand;
    if (best && best.packUsedArea >= packW * packH * 0.996) break;
  }
  return best;
}

function rebuildFreeRectsForSheet(sheet: Sheet, packW: number, packH: number, clr: number): FreeRect[] {
  const free: FreeRect[] = [{ x: 0, y: 0, w: packW, h: packH }];
  for (const p of sheet.placed) {
    splitFreeRects(free, p.w + clr, p.h + clr, { x: p.x, y: p.y, w: p.w + clr, h: p.h + clr }, 4);
  }
  return free;
}

function eliminateLastSheetLNS(
  best: RunResult,
  itemsIn: Item[],
  SW: number,
  SH: number,
  packW: number,
  packH: number,
  clr: number,
  allowRot: boolean,
  minOff: number,
  budgetMs: number,
): boolean {
  if (best.unplaced > 0 || best.sheets.length < 2 || itemsIn.length < 2 || budgetMs <= 0) return false;
  const sheetArea = SW * SH;
  const totalPackArea = itemsIn.reduce((a, it) => a + (it.w + clr) * (it.h + clr), 0);
  const minByArea = Math.max(1, Math.ceil(totalPackArea / (packW * packH)));
  if (best.sheets.length <= minByArea) return false;

  // Map every placed part back to its exact Item instance (including baseRotated/canRotate)
  const itemPool = new Map<Part, Item[]>();
  itemsIn.forEach((it) => {
    const arr = itemPool.get(it.part) ?? [];
    arr.push(it);
    itemPool.set(it.part, arr);
  });
  const taken = new Map<Part, number>();
  type LnsSheet = { sheet: Sheet; items: Item[]; free: FreeRect[] };
  let work: LnsSheet[] = best.sheets.map((s) => {
    const sItems: Item[] = [];
    for (const pp of s.placed) {
      const idx = taken.get(pp.part) ?? 0;
      const it = itemPool.get(pp.part)?.[idx];
      if (!it) return { sheet: s, items: [], free: [] };
      sItems.push(it);
      taken.set(pp.part, idx + 1);
    }
    const clone: Sheet = { ...s, placed: s.placed.map((p) => ({ ...p })), offcuts: s.offcuts.map((o) => ({ ...o })) };
    return { sheet: clone, items: sItems, free: rebuildFreeRectsForSheet(clone, packW, packH, clr) };
  });
  if (work.some((w) => w.items.length !== w.sheet.placed.length)) return false;

  const start = Date.now();
  let state = 4201 + best.sheets.length * 131;
  const rnd = () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  };
  let bestSavedSheets: Sheet[] | null = null;
  let iter = 0;

  const tryDirectInsertTail = (list: LnsSheet[], tailIdx: number) => {
    const tail = list[tailIdx];
    for (let pi = tail.items.length - 1; pi >= 0; pi--) {
      const it = tail.items[pi];
      const pw = it.w + clr;
      const ph = it.h + clr;
      const opts = allowRot && it.canRotate && Math.abs(it.w - it.h) > 0.1 ? [false, true] : [false];
      let placed = false;
      for (let si = 0; si < list.length && !placed; si++) {
        if (si === tailIdx) continue;
        const sh = list[si];
        for (const fr of sh.free) {
          for (const rot of opts) {
            const w = rot ? ph : pw;
            const h = rot ? pw : ph;
            if (w <= fr.w + 1e-6 && h <= fr.h + 1e-6) {
              sh.sheet.placed.push({
                part: it.part,
                x: fr.x,
                y: fr.y,
                w: w - clr,
                h: h - clr,
                rotated: Boolean(it.baseRotated) !== rot,
              });
              sh.sheet.usedArea += it.w * it.h;
              sh.items.push(it);
              splitFreeRects(sh.free, w, h, fr, 4);
              tail.sheet.usedArea -= it.w * it.h;
              tail.items.splice(pi, 1);
              tail.sheet.placed.splice(pi, 1);
              placed = true;
              break;
            }
          }
          if (placed) break;
        }
      }
    }
  };

  const verifyExactMultiset = (candidateSheets: Sheet[]): boolean => {
    const expected = new Map<Part, number>();
    for (const it of itemsIn) expected.set(it.part, (expected.get(it.part) ?? 0) + 1);
    let total = 0;
    for (const sh of candidateSheets) {
      for (const pp of sh.placed) {
        total++;
        const remCount = expected.get(pp.part) ?? 0;
        if (remCount <= 0) return false;
        if (remCount === 1) expected.delete(pp.part);
        else expected.set(pp.part, remCount - 1);
      }
    }
    return total === itemsIn.length && expected.size === 0;
  };

  const commitSheetCountDrop = (list: LnsSheet[]) => {
    const candidateSheets = list.map((w) => ({
      ...w.sheet,
      placed: w.sheet.placed.map((p) => ({ ...p })),
      offcuts: [] as Offcut[],
    }));
    if (!verifyExactMultiset(candidateSheets)) return false;
    const freeFinal = list.map((w) => w.free.filter((f) => f.w >= minOff && f.h >= minOff));
    attachLargestOffcut(candidateSheets, freeFinal, SW, SH, minOff);
    trimOffcutsToUsableSheet(candidateSheets, SW, SH, minOff);
    if (!layoutIsValid(candidateSheets, SW, SH, clr)) return false;
    bestSavedSheets = candidateSheets;
    return true;
  };

  while (Date.now() - start < budgetMs && work.length > minByArea) {
    iter++;
    let tailIdx = 0;
    for (let i = 1; i < work.length; i++) {
      if (work[i].sheet.usedArea < work[tailIdx].sheet.usedArea) tailIdx = i;
    }
    tryDirectInsertTail(work, tailIdx);
    if (work[tailIdx].items.length === 0) {
      const nextWork = work.filter((_, idx) => idx !== tailIdx);
      if (commitSheetCountDrop(nextWork)) {
        work = nextWork;
        continue;
      }
      break;
    }

    const tail = work[tailIdx];
    const mode = iter % 3;

    const pickSparsestBiased = (skipIdx: number, count: number): number[] => {
      const others = work
        .map((w, i) => ({ i, spare: Math.max(1000, sheetArea - w.sheet.usedArea) }))
        .filter((e) => e.i !== skipIdx);
      if (iter % 3 !== 2) {
        // Focus most iterations on sheets with the largest real wasted area instead of 99%-full sheets.
        others.sort((a, b) => b.spare * (0.65 + rnd() * 0.7) - a.spare * (0.65 + rnd() * 0.7));
      } else {
        for (let i = others.length - 1; i > 0; i--) {
          const j = Math.floor(rnd() * (i + 1));
          [others[i], others[j]] = [others[j], others[i]];
        }
      }
      return others.slice(0, count).map((e) => e.i);
    };

    if (mode === 0) {
      const targetItem = tail.items[Math.floor(rnd() * tail.items.length)];
      const picks = pickSparsestBiased(tailIdx, 1);
      if (!picks.length) continue;
      const si = picks[0];
      const targetSheet = work[si];
      const pool = [...targetSheet.items, targetItem];
      const res = fillSheetWithOptions(pool, packW, packH, clr, allowRot, iter % 2, 1000 + iter * 19, 30000, null, [targetItem]);
      if (!res) continue;

      if (res.remaining.length === 0) {
        const ti = tail.items.indexOf(targetItem);
        if (ti < 0) continue;
        work[si] = { sheet: res.sheet, items: res.placedItems, free: res.free };
        tail.sheet.usedArea -= targetItem.w * targetItem.h;
        tail.items.splice(ti, 1);
        tail.sheet.placed.splice(ti, 1);
        if (tail.items.length === 0) {
          const nextWork = work.filter((_, idx) => idx !== tailIdx);
          if (commitSheetCountDrop(nextWork)) work = nextWork;
        }
        continue;
      }

      const bumpedArea = res.remaining.reduce((a, it) => a + it.w * it.h, 0);
      if (bumpedArea <= targetItem.w * targetItem.h * 1.15 || res.remaining.every((r) => r.w * r.h < targetItem.w * targetItem.h)) {
        const tempFree = work.map((w, idx) => (idx === si || idx === tailIdx ? [] : w.free.map((f) => ({ ...f }))));
        const additions: { oi: number; fr: FreeRect; it: Item; w: number; h: number; rot: boolean }[] = [];
        const remLeft: Item[] = [];
        for (const bi of res.remaining) {
          const pw = bi.w + clr;
          const ph = bi.h + clr;
          const opts = allowRot && bi.canRotate && Math.abs(bi.w - bi.h) > 0.1 ? [false, true] : [false];
          let placed = false;
          for (let oi = 0; oi < work.length && !placed; oi++) {
            if (oi === si || oi === tailIdx) continue;
            for (const fr of tempFree[oi]) {
              for (const rot of opts) {
                const w = rot ? ph : pw;
                const h = rot ? pw : ph;
                if (w <= fr.w + 1e-6 && h <= fr.h + 1e-6) {
                  additions.push({ oi, fr: { ...fr }, it: bi, w, h, rot });
                  splitFreeRects(tempFree[oi], w, h, fr, 4);
                  placed = true;
                  break;
                }
              }
              if (placed) break;
            }
          }
          if (!placed) remLeft.push(bi);
        }
        if (remLeft.length === 0) {
          const ti = tail.items.indexOf(targetItem);
          if (ti < 0) continue;
          work[si] = { sheet: res.sheet, items: res.placedItems, free: res.free };
          for (const ad of additions) {
            const os = work[ad.oi];
            os.sheet.placed.push({
              part: ad.it.part,
              x: ad.fr.x,
              y: ad.fr.y,
              w: ad.w - clr,
              h: ad.h - clr,
              rotated: Boolean(ad.it.baseRotated) !== ad.rot,
            });
            os.sheet.usedArea += ad.it.w * ad.it.h;
            os.items.push(ad.it);
            splitFreeRects(os.free, ad.w, ad.h, ad.fr, 4);
          }
          tail.sheet.usedArea -= targetItem.w * targetItem.h;
          tail.items.splice(ti, 1);
          tail.sheet.placed.splice(ti, 1);
          if (tail.items.length === 0) {
            const nextWork = work.filter((_, idx) => idx !== tailIdx);
            if (commitSheetCountDrop(nextWork)) work = nextWork;
          }
        } else if (remLeft.reduce((a, x) => a + x.w * x.h, 0) < targetItem.w * targetItem.h - 10) {
          const newTailPool = [...tail.items.filter((x) => x !== targetItem), ...remLeft];
          const tp = bestSingleSheetForLns(newTailPool, packW, packH, clr, allowRot, 2, 2000 + iter);
          if (tp && tp.remaining.length === 0) {
            work[si] = { sheet: res.sheet, items: res.placedItems, free: res.free };
            for (const ad of additions) {
              const os = work[ad.oi];
              os.sheet.placed.push({
                part: ad.it.part,
                x: ad.fr.x,
                y: ad.fr.y,
                w: ad.w - clr,
                h: ad.h - clr,
                rotated: Boolean(ad.it.baseRotated) !== ad.rot,
              });
              os.sheet.usedArea += ad.it.w * ad.it.h;
              os.items.push(ad.it);
              splitFreeRects(os.free, ad.w, ad.h, ad.fr, 4);
            }
            work[tailIdx] = { sheet: tp.sheet, items: tp.placedItems, free: tp.free };
          }
        }
      }
      continue;
    }

    const maxK = Math.min(work.length - 1, Math.max(3, Math.ceil((tail.sheet.usedArea / (packW * packH)) * 18) + 1), 8);
    const k = 1 + Math.floor(rnd() * maxK);
    const chosen = [tailIdx, ...pickSparsestBiased(tailIdx, k)];
    const pool: Item[] = [];
    let totalPack = 0;
    for (const si of chosen) {
      for (const it of work[si].items) {
        pool.push(it);
        totalPack += (it.w + clr) * (it.h + clr);
      }
    }
    const fitCount = chosen.length - 1;
    if (totalPack > fitCount * packW * packH * 0.9999) {
      if (iter % 11 === 0 && chosen.length === 2) {
        const b1 = bestSingleSheetForLns(pool, packW, packH, clr, allowRot, 3, 3000 + iter * 7);
        if (b1 && b1.remaining.length > 0) {
          const b2 = bestSingleSheetForLns(b1.remaining, packW, packH, clr, allowRot, 2, 4000 + iter * 11);
          if (b2 && b2.remaining.length === 0 && b2.sheet.usedArea < tail.sheet.usedArea + 200000) {
            work[chosen[1]] = { sheet: b1.sheet, items: b1.placedItems, free: b1.free };
            work[chosen[0]] = { sheet: b2.sheet, items: b2.placedItems, free: b2.free };
          }
        }
      }
      continue;
    }

    let rem = [...pool];
    const built: LnsSheet[] = [];
    for (let s = 0; s < fitCount && rem.length > 0; s++) {
      const res = bestSingleSheetForLns(rem, packW, packH, clr, allowRot, fitCount <= 3 ? 6 : 4, 5000 + iter * 31 + s * 7);
      if (!res || res.sheet.placed.length === 0) break;
      built.push({ sheet: res.sheet, items: res.placedItems, free: res.free });
      rem = res.remaining;
    }
    if (rem.length === 0) {
      const dropSet = new Set(chosen);
      const nextWork = [...work.filter((_, idx) => !dropSet.has(idx)), ...built];
      if (commitSheetCountDrop(nextWork)) work = nextWork;
      continue;
    }
    const remArea = rem.reduce((a, it) => a + it.w * it.h, 0);
    if (remArea < tail.sheet.usedArea - 1 || (remArea < tail.sheet.usedArea * 1.4 && rnd() < 0.25)) {
      const rp = bestSingleSheetForLns(rem, packW, packH, clr, allowRot, 2, 6000 + iter * 17);
      if (rp && rp.remaining.length === 0) {
        const dropSet = new Set(chosen);
        work = [...work.filter((_, idx) => !dropSet.has(idx)), ...built, { sheet: rp.sheet, items: rp.placedItems, free: rp.free }];
      }
    }
  }

  const saved = bestSavedSheets as Sheet[] | null;
  if (saved && saved.length < best.sheets.length) {
    best.sheets = saved;
    best.score = scoreOf(best.unplaced, best.sheets, sheetArea);
    if (!best.strategy.includes("+ec")) best.strategy = `${best.strategy}+ec`;
    return true;
  }
  return false;
}

/* ================= FFD (fill-first) MaxRects =================
 * The classic "keep every sheet full before the next one opens" behaviour the
 * shop wants: items are processed largest-first and each one is placed on the
 * OLDEST sheet where it still fits (first-fit), never jumping to sheet N+1
 * while sheet N still has a hole for it. Inside a sheet the worst-short-side-
 * fit rectangle wins (tight fits close gaps, loose ones are kept for later),
 * ties broken by the smallest long-side leftover, then top-left position.
 * Sheets stay open afterwards, so SMALL pieces still back-fill every earlier
 * gap — sheet 1 is only ever closed with nothing left that fits in it.
 */
function maxRectsFFD(
  itemsIn: Item[],
  SW: number,
  SH: number,
  sortKey: string,
  allowRot: boolean,
  clr: number,
  maxSheets: number,
): { sheets: Sheet[]; unplaced: Item[]; freeFinal: FreeRect[][] } {
  const items = [...itemsIn].sort(SORTS[sortKey]);
  const unplaced: Item[] = [];
  const open: { sheet: Sheet; free: FreeRect[] }[] = [{ sheet: newShell(0), free: [{ x: 0, y: 0, w: SW, h: SH }] }];

  for (const it of items) {
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate && it.w !== it.h;
    let best: { si: number; rect: FreeRect; w: number; h: number; rot: boolean } | null = null;
    let bestSS = Infinity; // short-side leftover (lower = tighter)
    let bestLS = Infinity; // long-side leftover (tie-break)

    // FIRST sheet that fits wins — sheets are tried in opening order
    for (let si = 0; si < open.length && !best; si++) {
      const free = open[si].free;
      for (const fr of free) {
        const opts: { w: number; h: number; rot: boolean }[] = [{ w: pw, h: ph, rot: false }];
        if (canRot) opts.push({ w: ph, h: pw, rot: true });
        for (const o of opts) {
          if (o.w > fr.w + 1e-6 || o.h > fr.h + 1e-6) continue;
          // WSSF: smallest short-side leftover, then smallest long-side
          // leftover, then top-left — keeps the sheet's perimeter tidy
          const ss = Math.min(fr.w - o.w, fr.h - o.h);
          const ls = Math.max(fr.w - o.w, fr.h - o.h);
          if (
            ss < bestSS ||
            (ss === bestSS &&
              (ls < bestLS || (ls === bestLS && (fr.x < (best?.rect.x ?? 0) || (fr.x === (best?.rect.x ?? 0) && fr.y < (best?.rect.y ?? 0))))))
          ) {
            best = { si, rect: fr, w: o.w, h: o.h, rot: o.rot };
            bestSS = ss;
            bestLS = ls;
          }
        }
      }
    }

    if (!best) {
      const fits = pw <= SW && ph <= SH;
      const fitsRot = canRot && ph <= SW && pw <= SH;
      if ((!fits && !fitsRot) || open.length >= maxSheets) {
        unplaced.push(it);
        continue;
      }
      open.push({ sheet: newShell(open.length), free: [{ x: 0, y: 0, w: SW, h: SH }] });
      const rot = !fits;
      const w = rot ? ph : pw;
      const h = rot ? pw : ph;
      open[open.length - 1].sheet.placed.push({ part: it.part, x: 0, y: 0, w: w - clr, h: h - clr, rotated: Boolean(it.baseRotated) !== rot });
      open[open.length - 1].sheet.usedArea += it.w * it.h;
      splitFreeRects(open[open.length - 1].free, w, h, { x: 0, y: 0, w: SW, h: SH }, 30);
      continue;
    }

    const tgt = open[best.si];
    tgt.sheet.placed.push({ part: it.part, x: best.rect.x, y: best.rect.y, w: best.w - clr, h: best.h - clr, rotated: Boolean(it.baseRotated) !== best.rot });
    tgt.sheet.usedArea += it.w * it.h;
    splitFreeRects(tgt.free, best.w, best.h, best.rect, 30);
  }

  return {
    sheets: open.map((o) => o.sheet),
    unplaced,
    freeFinal: open.map((o) => o.free),
  };
}

/* ================= guillotine packing (OptiNest style) =================
 * Free rectangles are kept DISJOINT by construction: placing a part splits its
 * host rectangle into exactly two non-overlapping remainders. This is both the
 * cutting model real panel saws use and structurally incapable of producing
 * overlaps, unlike MaxRects which needs careful pruning.
 *
 * Two split rules are tried:
 *   SAS  – split along the shorter axis  (keeps a wide strip above)
 *   SLAS – split along the longer axis   (keeps a tall strip beside)
 * plus a "merge free rects" pass that recombines neighbouring offcuts so long
 * thin leftovers become usable again — the main waste saver.
 */
type GuillotineSplit = "SAS" | "SLAS";

function guillotinePack(
  itemsIn: Item[],
  SW: number,
  SH: number,
  sortKey: string,
  split: GuillotineSplit,
  allowRot: boolean,
  clr: number,
  maxSheets: number,
  minOff: number,
): { sheets: Sheet[]; unplaced: Item[]; freeFinal: FreeRect[][] } {
  const items = [...itemsIn].sort(SORTS[sortKey]);
  const unplaced: Item[] = [];
  const open: { sheet: Sheet; free: FreeRect[] }[] = [{ sheet: newShell(0), free: [{ x: 0, y: 0, w: SW, h: SH }] }];

  /** recombine adjacent free rectangles that share a full edge */
  const mergeFree = (free: FreeRect[]) => {
    for (let i = 0; i < free.length; i++) {
      for (let j = i + 1; j < free.length; j++) {
        const a = free[i];
        const b = free[j];
        // side by side, same height
        if (Math.abs(a.y - b.y) < 0.01 && Math.abs(a.h - b.h) < 0.01) {
          if (Math.abs(a.x + a.w - b.x) < 0.01) { a.w += b.w; free.splice(j, 1); i = -1; break; }
          if (Math.abs(b.x + b.w - a.x) < 0.01) { a.x = b.x; a.w += b.w; free.splice(j, 1); i = -1; break; }
        }
        // stacked, same width
        if (Math.abs(a.x - b.x) < 0.01 && Math.abs(a.w - b.w) < 0.01) {
          if (Math.abs(a.y + a.h - b.y) < 0.01) { a.h += b.h; free.splice(j, 1); i = -1; break; }
          if (Math.abs(b.y + b.h - a.y) < 0.01) { a.y = b.y; a.h += b.h; free.splice(j, 1); i = -1; break; }
        }
      }
    }
  };

  for (const it of items) {
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate && it.w !== it.h;

    // best short-side fit across every open sheet (fills earlier sheets first)
    let best: { si: number; fi: number; w: number; h: number; rot: boolean; score: number } | null = null;
    for (let si = 0; si < open.length; si++) {
      const free = open[si].free;
      for (let fi = 0; fi < free.length; fi++) {
        const fr = free[fi];
        const opts: [number, number, boolean][] = [[pw, ph, false]];
        if (canRot) opts.push([ph, pw, true]);
        for (const [w, h, rot] of opts) {
          if (w > fr.w + 1e-6 || h > fr.h + 1e-6) continue;
          // best short side leftover, tie-break on area, then earlier sheet
          const score = Math.min(fr.w - w, fr.h - h) * 1000 + (fr.w * fr.h - w * h) * 0.001 + si;
          if (!best || score < best.score) best = { si, fi, w, h, rot, score };
        }
      }
    }

    if (!best) {
      const fits = pw <= SW && ph <= SH;
      const fitsRot = canRot && ph <= SW && pw <= SH;
      if ((!fits && !fitsRot) || open.length >= maxSheets) {
        unplaced.push(it);
        continue;
      }
      open.push({ sheet: newShell(open.length), free: [{ x: 0, y: 0, w: SW, h: SH }] });
      best = { si: open.length - 1, fi: 0, w: fits ? pw : ph, h: fits ? ph : pw, rot: !fits, score: 0 };
    }

    const tgt = open[best.si];
    const fr = tgt.free[best.fi];
    tgt.sheet.placed.push({ part: it.part, x: fr.x, y: fr.y, w: best.w - clr, h: best.h - clr, rotated: Boolean(it.baseRotated) !== best.rot });
    tgt.sheet.usedArea += it.w * it.h;

    // --- guillotine split into two DISJOINT remainders ---
    const restW = fr.w - best.w; // strip to the right of the part
    const restH = fr.h - best.h; // strip above the part
    const horizontal = split === "SAS" ? restW <= restH : restW > restH;
    const next: FreeRect[] = [];
    if (horizontal) {
      // right piece spans only the part's height; top piece spans full width
      if (restW > 0) next.push({ x: fr.x + best.w, y: fr.y, w: restW, h: best.h });
      if (restH > 0) next.push({ x: fr.x, y: fr.y + best.h, w: fr.w, h: restH });
    } else {
      // right piece spans full height; top piece spans only the part's width
      if (restW > 0) next.push({ x: fr.x + best.w, y: fr.y, w: restW, h: fr.h });
      if (restH > 0) next.push({ x: fr.x, y: fr.y + best.h, w: best.w, h: restH });
    }
    tgt.free.splice(best.fi, 1, ...next);
    // drop slivers that can never hold a part, then recombine neighbours
    for (let i = tgt.free.length - 1; i >= 0; i--) {
      if (tgt.free[i].w < 20 || tgt.free[i].h < 20) tgt.free.splice(i, 1);
    }
    mergeFree(tgt.free);
  }

  return {
    sheets: open.map((o) => o.sheet),
    unplaced,
    freeFinal: open.map((o) => o.free.filter((f) => f.w >= minOff && f.h >= minOff)),
  };
}

/** Skyline Bottom-Left bin-packer — packs rectangular strips densely across mixed cabinet sizes. */
function skylinePack(
  itemsIn: Item[],
  SW: number,
  SH: number,
  sort: string,
  allowRot: boolean,
  clr: number,
  maxSheets: number,
  minOff: number,
) {
  type SkyNode = { x: number; y: number; w: number };
  type SkyBin = { sheet: Sheet; sky: SkyNode[] };
  const items = [...itemsIn].sort(SORTS[sort] ?? SORTS.area_desc);
  const open: SkyBin[] = [];
  const unplaced: Item[] = [];

  const fitsOnSky = (sky: SkyNode[], idx: number, w: number, h: number): number | null => {
    const x = sky[idx].x;
    if (x + w > SW + 1e-6) return null;
    let widthLeft = w;
    let i = idx;
    let maxY = sky[idx].y;
    while (widthLeft > 1e-6) {
      if (i >= sky.length) return null;
      if (sky[i].y > maxY) maxY = sky[i].y;
      if (maxY + h > SH + 1e-6) return null;
      widthLeft -= sky[i].w;
      i++;
    }
    return maxY;
  };

  const addSkyLevel = (sky: SkyNode[], idx: number, x: number, y: number, w: number, h: number) => {
    const newNode: SkyNode = { x, y: y + h, w };
    sky.splice(idx, 0, newNode);
    for (let i = idx + 1; i < sky.length; i++) {
      const prev = sky[i - 1];
      const cur = sky[i];
      if (cur.x < prev.x + prev.w - 1e-6) {
        const shrink = prev.x + prev.w - cur.x;
        cur.x += shrink;
        cur.w -= shrink;
        if (cur.w <= 1e-6) {
          sky.splice(i, 1);
          i--;
        } else {
          break;
        }
      } else {
        break;
      }
    }
    for (let i = 0; i < sky.length - 1; i++) {
      if (Math.abs(sky[i].y - sky[i + 1].y) < 1e-6) {
        sky[i].w += sky[i + 1].w;
        sky.splice(i + 1, 1);
        i--;
      }
    }
  };

  for (const it of items) {
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate && pw !== ph;
    let best: { si: number; idx: number; y: number; w: number; h: number; rot: boolean; waste: number } | null = null;

    for (let si = 0; si < open.length; si++) {
      const sky = open[si].sky;
      for (let idx = 0; idx < sky.length; idx++) {
        const tryOrient = (w: number, h: number, rot: boolean) => {
          const y = fitsOnSky(sky, idx, w, h);
          if (y === null) return;
          // Lower top-edge Y first, then narrower horizontal footprint / smaller vertical gap
          const waste = y * SW + (sky[idx].x) * 0.01;
          if (!best || y + h < best.y + best.h - 1e-6 || (Math.abs((y + h) - (best.y + best.h)) < 1e-6 && (w * h > best.w * best.h || waste < best.waste))) {
            best = { si, idx, y, w, h, rot, waste };
          }
        };
        tryOrient(pw, ph, false);
        if (canRot) tryOrient(ph, pw, true);
      }
    }

    if (!best) {
      const fits0 = pw <= SW + 1e-6 && ph <= SH + 1e-6;
      const fitsR = canRot && ph <= SW + 1e-6 && pw <= SH + 1e-6;
      if ((!fits0 && !fitsR) || open.length >= maxSheets) {
        unplaced.push(it);
        continue;
      }
      const bin: SkyBin = { sheet: newShell(open.length), sky: [{ x: 0, y: 0, w: SW }] };
      open.push(bin);
      const useRot = !fits0 && fitsR;
      const w = useRot ? ph : pw;
      const h = useRot ? pw : ph;
      best = { si: open.length - 1, idx: 0, y: 0, w, h, rot: useRot, waste: 0 };
    }

    const tgt = open[best.si];
    const x = tgt.sky[best.idx].x;
    tgt.sheet.placed.push({
      part: it.part,
      x,
      y: best.y,
      w: best.w - clr,
      h: best.h - clr,
      rotated: Boolean(it.baseRotated) !== best.rot,
    });
    tgt.sheet.usedArea += it.w * it.h;
    addSkyLevel(tgt.sky, best.idx, x, best.y, best.w, best.h);
  }

  return {
    sheets: open.map((o) => o.sheet),
    unplaced,
    freeFinal: open.map((o) => {
      const maxTop = o.sky.reduce((m, n) => Math.max(m, n.y), 0);
      const topH = SH - maxTop;
      return topH >= minOff ? [{ x: 0, y: maxTop, w: SW, h: topH }] : [];
    }),
  };
}

/* ================= shared helpers ================= */

function newShell(index: number) {
  return { index, key: "", material: "plywood" as PartMaterial, matId: null, thickness: 0, sheetW: 0, sheetH: 0, placed: [] as PlacedPart[], offcuts: [] as Offcut[], util: 0, usedArea: 0, strategy: "" };
}

function finalizeShelfSheet(sheet: Sheet, SW: number, SH: number) {
  sheet.util = sheet.usedArea / (SW * SH);
}

/* ================= group runner (sync, best-of strategies) ================= */

interface RunResult {
  sheets: Sheet[];
  unplaced: number;
  unplacedItems?: Item[];
  freeFinal?: FreeRect[][];
  score: Score;
  strategy: string;
}

/** Effective sheet cap per material group: `<= 0` or non-finite means unlimited. */
export function effectiveMaxSheets(S: Pick<Settings, "maxSheets">): number {
  const n = S.maxSheets;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.floor(n) : Number.POSITIVE_INFINITY;
}

const toUnplaced = (items: Item[] = [], S: Settings): UnplacedPart[] => {
  const maxSheets = effectiveMaxSheets(S);
  const usable = usableSheetSize(S.sheetW, S.sheetH, S);
  const sheetMax = Math.max(usable.width, usable.height);
  const sheetMin = Math.min(usable.width, usable.height);
  return items.map((it) => {
    const maxSide = Math.max(it.w, it.h);
    const minSide = Math.min(it.w, it.h);
    const reason =
      maxSide > sheetMax || minSide > sheetMin
        ? `too large for the usable sheet (${Math.round(it.w)}×${Math.round(it.h)}mm vs ${Math.round(usable.width)}×${Math.round(usable.height)}mm)`
        : it.part.grain || S.grainLock || (it.part.noRotate && !S.ignoreNoRotate)
          ? "no space left with grain locked (rotation not allowed)"
          : Number.isFinite(maxSheets)
            ? `sheet limit reached (${maxSheets}) — set max sheets to 0 for unlimited`
            : `could not fit on usable sheet (${Math.round(it.w)}×${Math.round(it.h)}mm vs ${Math.round(usable.width)}×${Math.round(usable.height)}mm)`;
    return {
      name: it.part.name,
      cabName: it.part.cabName,
      w: it.part.w,
      h: it.part.h,
      material: it.part.material,
      thickness: it.part.thickness,
      reason,
    };
  });
};

function noValidNestGroup(items: Item[], key: string, S: Settings): NestGroup {
  const [mat, thk, mid] = key.split("@");
  return {
    key,
    material: mat as PartMaterial,
    matId: mid && mid !== "def" ? mid : null,
    thickness: parseFloat(thk),
    sheets: [],
    partCount: items.length,
    totalArea: items.reduce((area, item) => area + item.w * item.h, 0),
    avgUtil: 0,
    unplaced: items.length,
    unplacedParts: toUnplaced(items, S),
    strategy: "no-valid-layout",
  };
}

function nestGroupSync(items: Item[], key: string, S: Settings): NestGroup {
  const { width: SW, height: SH } = usableSheetSize(S.sheetW, S.sheetH, S);
  const { normalItems, tightBackItems } = partitionTightBackItems(items, SW, SH, S.sheetW, S.sheetH, S);
  if (tightBackItems.length > 0) {
    const [mat, thk, mid] = key.split("@");
    const { sheets: tightSheets, remainingNormal } = buildTightBackSheets(
      tightBackItems,
      normalItems,
      0,
      key,
      S.sheetW,
      S.sheetH,
      S,
    );
    const baseGroup =
      remainingNormal.length > 0
        ? nestGroupSync(remainingNormal, key, S)
        : {
            key,
            material: mat as PartMaterial,
            matId: mid && mid !== "def" ? mid : null,
            thickness: parseFloat(thk),
            sheets: [] as Sheet[],
            partCount: 0,
            totalArea: 0,
            avgUtil: 0,
            unplaced: 0,
            unplacedParts: [] as UnplacedPart[],
            strategy: "tight-margin-back",
          };
    const reindexedTight = tightSheets.map((s, idx) => ({ ...s, index: baseGroup.sheets.length + idx }));
    const sheets = [...baseGroup.sheets, ...reindexedTight];
    const totalArea = items.reduce((a, i) => a + i.w * i.h, 0);
    const packedExtra = tightSheets.some((s) => s.placed.length > 1);
    return {
      ...baseGroup,
      sheets,
      partCount: items.length,
      totalArea,
      avgUtil: sheets.length ? sheets.reduce((a, s) => a + s.util, 0) / sheets.length : 0,
      strategy: baseGroup.sheets.length
        ? `${baseGroup.strategy}+tight-back`
        : packedExtra
          ? "tight-margin-back+packed"
          : "tight-margin-back",
    };
  }
  const clr = S.partClearance || S.bitDiameter * 1.05;
  // Clearance separates adjacent parts, but should not also be required at the
  // outside of a sheet. The displayed cut geometry is validated against SW/SH.
  const packW = SW + clr;
  const packH = SH + clr;
  const allowRot = !S.grainLock;
  const maxSheets = effectiveMaxSheets(S);
  const sheetArea = SW * SH;

  const candidates: RunResult[] = [];
  const push = (res: { sheets: Sheet[]; unplaced: Item[]; freeFinal?: FreeRect[][] }, strategy: string) => {
    attachLargestOffcut(res.sheets, res.freeFinal, SW, SH, S.minOffcut);
    trimOffcutsToUsableSheet(res.sheets, SW, SH, S.minOffcut);
    // never accept a geometrically invalid layout (including cutter clearance)
    if (!layoutIsValid(res.sheets, SW, SH, clr)) return;
    const sc = scoreOf(res.unplaced.length, res.sheets, sheetArea);
    candidates.push({ sheets: res.sheets, unplaced: res.unplaced.length, unplacedItems: res.unplaced, score: sc, strategy });
  };

  // phase 0: OptiNest-style best-(item × freeRect × orientation) sequential sheet packer
  for (let mIdx = 0; mIdx < BEST_PAIR_MODES.length; mIdx++) {
    const mode = BEST_PAIR_MODES[mIdx];
    const res = bestPairSheetPack(items, packW, packH, allowRot, clr, maxSheets, S.minOffcut, mode, items.length <= 160 ? 6 : 3, mIdx);
    push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `bestpair/${mode}`);
  }
  const bpRestarts = items.length <= 180 ? 12 : 4;
  for (let rs = 1; rs <= bpRestarts; rs++) {
    const mode = BEST_PAIR_MODES[rs % BEST_PAIR_MODES.length];
    const res = bestPairSheetPack(items, packW, packH, allowRot, clr, maxSheets, S.minOffcut, mode, 3, 10 + rs);
    push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `bestpair/${mode}/${rs}`);
  }

  // phase 1: smart Contact-Point / Bottom-Left / Best-Fit MaxRects (sheet-first & rot tie-break)
  const rotOpts = allowRot ? [true, false] : [false];
  const smartRotOpts = allowRot ? [false, true] : [false];
  for (const rf of smartRotOpts) {
    for (const sort of CORE_MR_SORTS) {
      for (const heur of SMART_HEUR) {
        const res = maxRectsPack(items, packW, packH, sort, heur, allowRot, clr, maxSheets, S.minOffcut, 0, 10, {
          sheetFirst: true,
          rotFirst: rf,
        });
        push(
          { sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal },
          `maxrects/${sort}/${heur}+sf${rf ? "+rf" : ""}`,
        );
      }
    }
  }
  // phase 2: shelf packing — 6 sorts × rotation on/off
  for (const rot of rotOpts) {
    for (const sort of SHELF_SORTS) {
      const res = shelfPack(items, packW, packH, sort, rot, clr, maxSheets);
      push(res, `shelf/${sort}${rot ? "+rot" : ""}`);
    }
  }
  // phase 3: MaxRects global — sorts × heuristics
  for (const rot of rotOpts) {
    for (const sort of MR_SORTS) {
      for (const heur of MR_HEUR) {
        const res = maxRectsPack(items, packW, packH, sort, heur, rot, clr, maxSheets, S.minOffcut);
        push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `maxrects/${sort}/${heur}${rot ? "+rot" : ""}`);
      }
    }
  }
  // phase 4: guillotine (OptiNest-style saw patterns, with offcut merging)
  for (const rot of rotOpts) {
    for (const sort of MR_SORTS) {
      for (const sp of GUILLOTINE_SPLITS) {
        const res = guillotinePack(items, packW, packH, sort, sp, rot, clr, maxSheets, S.minOffcut);
        push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `guillotine/${sort}/${sp}${rot ? "+rot" : ""}`);
      }
    }
  }
  // phase 5: FFD — fill-first MaxRects + Skyline Bottom-Left
  for (const rot of rotOpts) {
    for (const sort of FFD_SORTS) {
      const res = maxRectsFFD(items, packW, packH, sort, rot, clr, maxSheets);
      push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `ffd/${sort}${rot ? "+rot" : ""}`);
    }
    for (const sort of CORE_MR_SORTS) {
      const res = skylinePack(items, packW, packH, sort, rot, clr, maxSheets, S.minOffcut);
      push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `skyline/${sort}${rot ? "+rot" : ""}`);
    }
  }
  const minimumSheetsByArea = Math.ceil(items.reduce((area, item) => area + item.w * item.h, 0) / sheetArea);
  if (!candidates.some((candidate) => candidate.unplaced === 0 && candidate.sheets.length === minimumSheetsByArea)) {
    const noisyTrials = items.length <= 80 ? 48 : 24;
    for (let seed = 1; seed <= noisyTrials; seed++) {
      const before = candidates.length;
      const sort = CORE_MR_SORTS[seed % CORE_MR_SORTS.length];
      const heur = seed % 3 === 0 ? "BSSF" : "CP";
      const res = maxRectsPack(items, packW, packH, sort, heur, allowRot, clr, maxSheets, S.minOffcut, 0, 20, {
        sheetFirst: true,
        rotFirst: seed % 2 === 1,
        noisySeed: seed,
      });
      push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `maxrects/noisy-${heur}/${seed}`);
      const candidate = candidates.length > before ? candidates[candidates.length - 1] : null;
      if (candidate?.unplaced === 0 && candidate.sheets.length === minimumSheetsByArea) break;
    }
  }
  if (!candidates.some((candidate) => candidate.unplaced === 0 && candidate.sheets.length === minimumSheetsByArea)) {
    const randLimit = items.length <= 100 ? randomMaxRectsTrials(items.length) : 32;
    for (let seed = 1; seed <= randLimit; seed++) {
      const before = candidates.length;
      const res = maxRectsPack(items, packW, packH, "area_desc", "WSSF", allowRot, clr, maxSheets, S.minOffcut, seed, 10);
      push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `maxrects/multistart-wssf/${seed}`);
      const candidate = candidates.length > before ? candidates[candidates.length - 1] : null;
      if (candidate?.unplaced === 0 && candidate.sheets.length === minimumSheetsByArea) break;
    }
  }
  if (!candidates.length) return noValidNestGroup(items, key, S);
  let best = candidates[0];
  candidates.forEach((c) => {
    if (better(c.score, best.score)) best = c;
  });
  consolidateSparseSheets(best, items, SW, SH, packW, packH, clr, allowRot, S.minOffcut);
  tryReduceSheetCount(best, items, SW, SH, packW, packH, clr, allowRot, S.minOffcut, items.length <= 160 ? 220 : 120);
  if (eliminateLastSheetLNS(best, items, SW, SH, packW, packH, clr, allowRot, S.minOffcut, items.length <= 160 ? 900 : 1600)) {
    consolidateSparseSheets(best, items, SW, SH, packW, packH, clr, allowRot, S.minOffcut);
  }
  if (refineSheetRemnants(best.sheets, items, SW, SH, packW, packH, clr, allowRot, S.minOffcut, isSpareToeKickFillEnabled(S) && key.startsWith("plywood@"))) {
    best.score = scoreOf(best.unplaced, best.sheets, sheetArea);
    best.strategy = `${best.strategy}+remnant`;
  }

  const [mat, thk, mid] = key.split("@");
  best.sheets.forEach((s, idx) => {
    s.key = key;
    s.material = mat as PartMaterial;
    s.matId = mid && mid !== "def" ? mid : null;
    s.thickness = parseFloat(thk);
    s.index = idx;
    s.strategy = best.strategy;
    s.util = s.usedArea / sheetArea;
  });
  applySheetEdgeOffsets(best.sheets, S);
  const totalArea = items.reduce((a, i) => a + i.w * i.h, 0);
  return {
    key,
    material: mat as PartMaterial,
    matId: mid && mid !== "def" ? mid : null,
    thickness: parseFloat(thk),
    sheets: best.sheets,
    partCount: items.length,
    totalArea,
    avgUtil: best.sheets.length ? best.sheets.reduce((a, s) => a + s.util, 0) / best.sheets.length : 0,
    unplaced: best.unplaced,
    unplacedParts: toUnplaced(best.unplacedItems, S),
    strategy: best.strategy,
  };
}

function groupParts(parts: Part[], S?: Settings): Map<string, Part[]> {
  const groups = new Map<string, Part[]>();
  // drop parts the user unchecked in the cut list ("In nesting") - they stay in
  // the cut list/BOM but skip sheet packing (covers sync + Web-Worker paths)
  const pool = parts.filter((p) => p.skipNest !== true);
  // MDF "auto" usable areas (a part that fits NEITHER board stays in the base
  // group so it is reported unplaced with a reason instead of vanishing)
  const mdfBaseDims = S ? sheetDimsFor("mdf", S) : { w: 1220, h: 2440 };
  const dims24 = usableSheetSize(mdfBaseDims.w, mdfBaseDims.h, S);
  const dims30 = usableSheetSize(1220, 3050, S);
  const uw24 = dims24.width, uh = dims24.height, uw30 = dims30.width, uh30 = dims30.height;
  const fits = (part: Part, sheetW: number, sheetH: number, UW: number, UH: number, locked: boolean) => {
    // Grain-bearing parts always store their grain length in `part.w`; on portrait
    // sheets (sheetH > sheetW, e.g. 1220×2440 / 1220×3050), sheet grain runs along Y.
    const pw = sheetH > sheetW ? part.h : part.w;
    const ph = sheetH > sheetW ? part.w : part.h;
    return (pw <= UW + 1e-6 && ph <= UH + 1e-6) || (!locked && ph <= UW + 1e-6 && pw <= UH + 1e-6);
  };
  pool.forEach((p) => {
    // Resolve plywood material ids through the library and normalize thickness
    // so extra panels with the same material/thickness always share existing sheets.
    const [, materialId] = nestingMaterialGroupKey(p, S).split("@");
    const normThk = Math.round(p.thickness * 10) / 10;
    let key = `${p.material}@${normThk}@${materialId}`;
    // MDF auto: tall parts that only fit the 1220×3050 board get their own 3050 group
    if (S && p.material === "mdf" && S.mdfSheet === "auto") {
      const locked = !!p.grain;
      if (!fits(p, mdfBaseDims.w, mdfBaseDims.h, uw24, uh, locked) && fits(p, 1220, 3050, uw30, uh30, locked)) {
        key += SHEET_3050_TAG;
      }
    }
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(p);
  });
  return groups;
}

function expand(parts: Part[], S: Settings): Item[] {
  const items: Item[] = [];
  parts.forEach((p) => {
    const solidPlywood = p.material === "plywood" && plyMaterialById(S, p.matId ?? null).solid === true;
    const allowNonGrainRot = S.ignoreNoRotate === true;
    for (let i = 0; i < p.qty; i++) {
      items.push({
        part: p,
        w: p.w,
        h: p.h,
        canRotate: !p.grain && (solidPlywood || allowNonGrainRot || !p.noRotate),
      });
    }
  });
  return items;
}

/**
 * In model.ts, grain-bearing parts always store their grain length in `part.w`
 * and width in `part.h`. When the stock sheet is taller than wide (e.g. 1220 × 2440
 * or 1220 × 3050 — 1220 on X, 3050 on Y), align items' long/grain axis along Y
 * (`w = part.h, h = part.w, baseRotated = true`).
 */
function orientItemsForSheet(items: Item[], dims: { w: number; h: number }, S?: Settings): Item[] {
  if (dims.h <= dims.w) return items;
  const maxW = S ? usableSheetSize(dims.w, dims.h, S).width : dims.w;
  const maxH = S ? usableSheetSize(dims.w, dims.h, S).height : dims.h;
  return items.map((it) => {
    // Non-rotatable parts should stay unswapped if swapping would push them past
    // the usable sheet dimensions while the unswapped orientation fits.
    if (
      !it.canRotate &&
      it.w <= maxW + 1e-6 &&
      it.h <= maxH + 1e-6 &&
      (it.h > maxW + 1e-6 || it.w > maxH + 1e-6)
    ) {
      return it;
    }
    return {
      ...it,
      w: it.h,
      h: it.w,
      baseRotated: !it.baseRotated,
    };
  });
}

/* ---- public sync API (used by DXF / cut list) ---- */

/** map one group's placements back from the transposed (nestDirection Y) frame */
function untransposeGroup(g: NestGroup) {
  g.sheets.forEach((s) => {
    s.placed = s.placed.map((p) => ({ ...p, x: p.y, y: p.x, w: p.h, h: p.w }));
    s.offcuts = s.offcuts.map((o) => ({ ...o, x: o.y, y: o.x, w: o.h, h: o.w }));
  });
}

function fitsInDirection(items: Item[], dims: { w: number; h: number }, S: Settings, direction: Settings["nestDirection"]): number {
  const transposed = direction === "Y";
  const frameSettings: Settings = transposed
    ? {
        ...S,
        sheetW: dims.h,
        sheetH: dims.w,
        cncSimulation: { ...S.cncSimulation, origin: transposeOrigin(S.cncSimulation.origin) },
      }
    : { ...S, sheetW: dims.w, sheetH: dims.h };
  const { width, height } = usableSheetSize(frameSettings.sheetW, frameSettings.sheetH, frameSettings);
  return items.reduce((count, item) => {
    const w = transposed ? item.h : item.w;
    const h = transposed ? item.w : item.h;
    const canRotate = !S.grainLock && item.canRotate && w !== h;
    const fits = w <= width && h <= height;
    const fitsRotated = canRotate && h <= width && w <= height;
    return count + (fits || fitsRotated ? 1 : 0);
  }, 0);
}

function chooseNestDirection(items: Item[], dims: { w: number; h: number }, S: Settings): Settings["nestDirection"] {
  const alternate: Settings["nestDirection"] = S.nestDirection === "X" ? "Y" : "X";
  const preferredFits = fitsInDirection(items, dims, S, S.nestDirection);
  const alternateFits = fitsInDirection(items, dims, S, alternate);
  return alternateFits > preferredFits ? alternate : S.nestDirection;
}

/** Pre-pack matching saved offcut stock items before allocating full stock sheets. */
function prepackSavedOffcuts(
  rawItems: Item[],
  key: string,
  S: Settings,
  direction: Settings["nestDirection"],
): { offcutSheets: Sheet[]; remaining: Item[] } {
  if (!S.useSavedOffcuts || !S.offcutLibrary?.length || !rawItems.length) {
    return { offcutSheets: [], remaining: rawItems };
  }
  const [matStr, thkStr, midStr] = key.split("@");
  const material = matStr as PartMaterial;
  const thickness = parseFloat(thkStr);
  const groupMatId = midStr && midStr !== "def" ? midStr : defaultPlyId(S);
  const matching = S.offcutLibrary
    .filter((o) => {
      if (o.material !== material || Math.abs(o.thickness - thickness) > 0.05) return false;
      if (material === "plywood" || material === "back") {
        const offcutMatId = o.matId ?? defaultPlyId(S);
        return offcutMatId === groupMatId;
      }
      return true;
    })
    .sort((a, b) => b.w * b.h - a.w * a.h);
  if (!matching.length) return { offcutSheets: [], remaining: rawItems };

  const clr = S.partClearance || S.bitDiameter * 1.05;
  const allowRot = !S.grainLock;
  let remaining = [...rawItems];
  const offcutSheets: Sheet[] = [];

  for (const offcut of matching) {
    if (!remaining.length) break;
    const transposed = direction === "Y";
    const oriented = orientItemsForSheet(remaining, offcut, S);
    const frameItems = transposed ? oriented.map((i) => ({ ...i, w: i.h, h: i.w })) : oriented;
    const rawW = transposed ? offcut.h : offcut.w;
    const rawH = transposed ? offcut.w : offcut.h;
    const frameS: Settings = {
      ...S,
      sheetW: rawW,
      sheetH: rawH,
      cncSimulation: transposed ? { ...S.cncSimulation, origin: transposeOrigin(S.cncSimulation.origin) } : S.cncSimulation,
    };
    const { width: oSW, height: oSH } = usableSheetSize(rawW, rawH, frameS);
    if (oSW <= 20 || oSH <= 20) continue;
    const res = maxRectsPack(frameItems, oSW + clr, oSH + clr, "area_desc", "CP", allowRot, clr, 1, S.minOffcut, 0, 20, {
      sheetFirst: true,
      rotFirst: true,
    });
    if (!res.sheets.length || !res.sheets[0].placed.length) continue;
    attachLargestOffcut(res.sheets, res.freeFinal, oSW, oSH, S.minOffcut);
    trimOffcutsToUsableSheet(res.sheets, oSW, oSH, S.minOffcut);
    if (!layoutIsValid(res.sheets, oSW, oSH)) continue;
    const sheet = res.sheets[0];
    sheet.key = key;
    sheet.material = material;
    sheet.matId = midStr && midStr !== "def" ? midStr : null;
    sheet.thickness = thickness;
    sheet.sheetW = offcut.w;
    sheet.sheetH = offcut.h;
    sheet.isOffcut = true;
    sheet.offcutId = offcut.id;
    sheet.strategy = "offcut-reuse";
    sheet.util = sheet.usedArea / (oSW * oSH);
    applySheetEdgeOffsets([sheet], frameS);
    if (transposed) {
      sheet.placed = sheet.placed.map((p) => ({ ...p, x: p.y, y: p.x, w: p.h, h: p.w }));
      sheet.offcuts = sheet.offcuts.map((o) => ({ ...o, x: o.y, y: o.x, w: o.h, h: o.w }));
    }
    optimizeSheetBottomLeftMargin(sheet, S);
    offcutSheets.push(sheet);
    remaining = res.unplaced.map((u) => ({
      part: u.part,
      w: u.part.w,
      h: u.part.h,
      canRotate: u.canRotate,
      baseRotated: false,
    }));
  }
  return { offcutSheets, remaining };
}

function finalizeGroupWithOffcuts(g: NestGroup, offcutSheets: Sheet[], allItems: Item[]): NestGroup {
  if (!offcutSheets.length) return g;
  const sheets = [...offcutSheets, ...g.sheets].map((s, idx) => ({ ...s, index: idx }));
  const offcutArea = offcutSheets.reduce((a, s) => a + s.usedArea, 0);
  const offcutCount = offcutSheets.reduce((a, s) => a + s.placed.length, 0);
  const hasDeferred = (g.deferredParts?.length ?? 0) > 0;
  const totalArea = hasDeferred ? g.totalArea + offcutArea : allItems.reduce((a, i) => a + i.w * i.h, 0);
  const partCount = hasDeferred ? g.partCount + offcutCount : allItems.length;
  const avgUtil = sheets.length ? sheets.reduce((a, s) => a + s.util, 0) / sheets.length : 0;
  return {
    ...g,
    sheets,
    partCount,
    totalArea,
    avgUtil,
    strategy: g.sheets.length ? `${offcutSheets.length} offcut + ${g.strategy}` : `${offcutSheets.length} offcut`,
  };
}

/* ================= Smart toe-kick sheet cap ================= */

const DEFERRED_KICK_REASON = "Deferred to avoid opening an extra sheet";

const toDeferredParts = (items: Item[]): UnplacedPart[] =>
  items.map((it) => ({
    name: it.part.name,
    cabName: it.part.cabName,
    w: it.part.w,
    h: it.part.h,
    material: it.part.material,
    thickness: it.part.thickness,
    reason: DEFERRED_KICK_REASON,
  }));

function layoutHasClearance(sheets: Sheet[], SW: number, SH: number, clr: number): boolean {
  if (!layoutIsValid(sheets, SW, SH)) return false;
  const EPS = 0.05;
  const minSep = Math.max(0, clr - EPS);
  if (minSep <= 0) return true;
  for (const s of sheets) {
    const p = s.placed;
    for (let i = 0; i < p.length; i++) {
      const a = p[i];
      for (let j = i + 1; j < p.length; j++) {
        const b = p[j];
        const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
        const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
        if (gapX < minSep && gapY < minSep) return false;
      }
    }
  }
  return true;
}

interface KickFitCandidate {
  sheets: Sheet[];
  freeFinal: FreeRect[][];
  packedKicks: Item[];
  deferredKicks: Item[];
  packedKickArea: number;
  maxOffcutArea: number;
  strategy: string;
}

const isBetterKickCandidate = (a: KickFitCandidate, b: KickFitCandidate | null): boolean => {
  if (!b) return true;
  if (Math.abs(a.packedKickArea - b.packedKickArea) > 0.5) return a.packedKickArea > b.packedKickArea;
  if (a.packedKicks.length !== b.packedKicks.length) return a.packedKicks.length > b.packedKicks.length;
  return a.maxOffcutArea > b.maxOffcutArea;
};

function buildKickPocketState(rawSheets: Sheet[], packW: number, packH: number, clr: number, minFreeSide: number): { sheets: Sheet[]; frees: FreeRect[][] } {
  const sheets: Sheet[] = [];
  const frees: FreeRect[][] = [];
  for (const src of rawSheets) {
    const cloned: Sheet = {
      ...src,
      placed: src.placed.map((p) => ({ ...p })),
      offcuts: [],
    };
    const free: FreeRect[] = [{ x: 0, y: 0, w: packW, h: packH }];
    for (const p of cloned.placed) {
      splitFreeRects(free, p.w + clr, p.h + clr, { x: p.x, y: p.y, w: p.w + clr, h: p.h + clr }, minFreeSide);
    }
    sheets.push(cloned);
    frees.push(free);
  }
  return { sheets, frees };
}

function finalizeKickFitCandidate(
  sheets: Sheet[],
  freeFinal: FreeRect[][],
  packedKicks: Item[],
  deferredKicks: Item[],
  SW: number,
  SH: number,
  clr: number,
  minOffcut: number,
  strategy: string,
): KickFitCandidate | null {
  attachLargestOffcut(sheets, freeFinal, SW, SH, minOffcut);
  trimOffcutsToUsableSheet(sheets, SW, SH, minOffcut);
  if (!layoutHasClearance(sheets, SW, SH, clr)) return null;
  const maxOffcutArea = sheets.reduce(
    (m, s) => s.offcuts.reduce((om, o) => Math.max(om, o.w * o.h), m),
    0,
  );
  const packedKickArea = packedKicks.reduce((sum, it) => sum + it.w * it.h, 0);
  return {
    sheets,
    freeFinal,
    packedKicks,
    deferredKicks,
    packedKickArea,
    maxOffcutArea,
    strategy,
  };
}

function pocketFillOrdered(
  rawSheets: Sheet[],
  orderedKicks: Item[],
  SW: number,
  SH: number,
  packW: number,
  packH: number,
  clr: number,
  allowRot: boolean,
  minOffcut: number,
  minFreeSide: number,
  strategy: string,
): KickFitCandidate | null {
  const { sheets, frees } = buildKickPocketState(rawSheets, packW, packH, clr, minFreeSide);
  const packedKicks: Item[] = [];
  const deferredKicks: Item[] = [];

  for (const it of orderedKicks) {
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate && Math.abs(it.w - it.h) > 0.1;
    const opts = canRot ? [false, true] : [false];
    let best: { si: number; fr: FreeRect; w: number; h: number; rot: boolean; score: number } | null = null;
    for (let si = 0; si < sheets.length; si++) {
      const free = frees[si];
      for (let fi = 0; fi < free.length; fi++) {
        const fr = free[fi];
        for (const rot of opts) {
          const w = rot ? ph : pw;
          const h = rot ? pw : ph;
          if (w > fr.w + 1e-6 || h > fr.h + 1e-6) continue;
          const dw = fr.w - w;
          const dh = fr.h - h;
          const exact = (dw < 1 ? 1 : 0) + (dh < 1 ? 1 : 0);
          const tinySliver = (dw > 0.5 && dw < 45 ? 1 : 0) + (dh > 0.5 && dh < 45 ? 1 : 0);
          const score = exact * 1e6 - tinySliver * 3e5 - Math.min(dw, dh) * 2500 - Math.max(dw, dh) * 40 - si * 200;
          if (!best || score > best.score) best = { si, fr, w, h, rot, score };
        }
      }
    }
    if (!best) {
      deferredKicks.push(it);
      continue;
    }
    const targetSheet = sheets[best.si];
    targetSheet.placed.push({
      part: it.part,
      x: best.fr.x,
      y: best.fr.y,
      w: best.w - clr,
      h: best.h - clr,
      rotated: Boolean(it.baseRotated) !== best.rot,
    });
    targetSheet.usedArea += it.w * it.h;
    splitFreeRects(frees[best.si], best.w, best.h, best.fr, minFreeSide);
    packedKicks.push(it);
  }

  return finalizeKickFitCandidate(sheets, frees, packedKicks, deferredKicks, SW, SH, clr, minOffcut, strategy);
}

function pocketFillBestPair(
  rawSheets: Sheet[],
  kickItems: Item[],
  SW: number,
  SH: number,
  packW: number,
  packH: number,
  clr: number,
  allowRot: boolean,
  minOffcut: number,
  minFreeSide: number,
  mode: BestPairMode,
  strategy: string,
): KickFitCandidate | null {
  const { sheets, frees } = buildKickPocketState(rawSheets, packW, packH, clr, minFreeSide);
  const avail = [...kickItems];
  const packedKicks: Item[] = [];

  while (avail.length > 0) {
    let best: { ai: number; si: number; fr: FreeRect; w: number; h: number; rot: boolean; score: number } | null = null;
    for (let ai = 0; ai < avail.length; ai++) {
      const it = avail[ai];
      const pw = it.w + clr;
      const ph = it.h + clr;
      const area = pw * ph;
      const canRot = allowRot && it.canRotate && Math.abs(it.w - it.h) > 0.1;
      const opts = canRot ? [false, true] : [false];
      for (let si = 0; si < sheets.length; si++) {
        const free = frees[si];
        for (let fi = 0; fi < free.length; fi++) {
          const fr = free[fi];
          for (const rot of opts) {
            const w = rot ? ph : pw;
            const h = rot ? pw : ph;
            if (w > fr.w + 1e-6 || h > fr.h + 1e-6) continue;
            const dw = fr.w - w;
            const dh = fr.h - h;
            const exact = (dw < 1 ? 1 : 0) + (dh < 1 ? 1 : 0);
            const tinySliver = (dw > 0.5 && dw < 45 ? 1 : 0) + (dh > 0.5 && dh < 45 ? 1 : 0);
            let score: number;
            if (mode === "TIGHT") {
              score = exact * 1e6 - tinySliver * 4e5 + area * 0.9 - Math.min(dw, dh) * 1800 - Math.max(dw, dh) * 10;
            } else if (mode === "EXACT") {
              score = exact * 5e5 - Math.min(dw, dh) * 3500 - Math.max(dw, dh) * 200 + area * 0.25;
            } else if (mode === "AREA") {
              score = area + exact * 150000 - Math.min(dw, dh) * 800;
            } else {
              score = -Math.min(dw, dh) * 5000 + area * 0.15 + exact * 2e5 - (fr.y + h) * 15;
            }
            if (!best || score > best.score) best = { ai, si, fr, w, h, rot, score };
          }
        }
      }
    }
    if (!best) break;
    const it = avail[best.ai];
    const targetSheet = sheets[best.si];
    targetSheet.placed.push({
      part: it.part,
      x: best.fr.x,
      y: best.fr.y,
      w: best.w - clr,
      h: best.h - clr,
      rotated: Boolean(it.baseRotated) !== best.rot,
    });
    targetSheet.usedArea += it.w * it.h;
    splitFreeRects(frees[best.si], best.w, best.h, best.fr, minFreeSide);
    packedKicks.push(it);
    avail.splice(best.ai, 1);
  }

  return finalizeKickFitCandidate(sheets, frees, packedKicks, avail, SW, SH, clr, minOffcut, strategy);
}

function fitBestToeKicksIntoMainSheets(
  mainGroup: NestGroup,
  mainItems: Item[],
  kickItems: Item[],
  S2: Settings,
  dir: Settings["nestDirection"],
  dims: { w: number; h: number },
  targetSheetCount: number,
  origS: Settings,
): { group: NestGroup; packedKickArea: number; packedKickCount: number; deferredCount: number } | null {
  if (!mainGroup.sheets.length || targetSheetCount <= 0 || !kickItems.length) return null;
  const started = Date.now();
  const { width: SW, height: SH } = usableSheetSize(S2.sheetW, S2.sheetH, S2);
  const clr = S2.partClearance || S2.bitDiameter * 1.05;
  const packW = SW + clr;
  const packH = SH + clr;
  const allowRot = !S2.grainLock;
  const sheetArea = SW * SH;
  const minKickSide = Math.min(...kickItems.map((it) => Math.min(it.w, it.h) + clr));
  const minFreeSide = Math.max(4, Math.min(30, minKickSide - 0.1));

  // Work in the un-offset usable packing coordinates [0..SW] × [0..SH]
  const rawMainSheets = unapplySheetEdgeOffsets(mainGroup.sheets, S2);

  let best: KickFitCandidate | null = null;
  const consider = (cand: KickFitCandidate | null) => {
    if (!cand || cand.sheets.length > targetSheetCount) return;
    if (isBetterKickCandidate(cand, best)) best = cand;
  };

  // 1. Free-pocket fill across anchored main sheets with multiple candidate orders
  const orders: { name: string; items: Item[] }[] = [
    { name: "area_desc", items: [...kickItems].sort((a, b) => b.w * b.h - a.w * a.h || Math.max(b.w, b.h) - Math.max(a.w, a.h)) },
    { name: "area_asc", items: [...kickItems].sort((a, b) => a.w * a.h - b.w * b.h || Math.min(a.w, a.h) - Math.min(b.w, b.h)) },
    { name: "max_side_desc", items: [...kickItems].sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h) },
    { name: "min_side_desc", items: [...kickItems].sort((a, b) => Math.min(b.w, b.h) - Math.min(a.w, a.h) || b.w * b.h - a.w * a.h) },
    { name: "perim_desc", items: [...kickItems].sort((a, b) => (b.w + b.h) - (a.w + a.h) || b.w * b.h - a.w * a.h) },
  ];
  for (const order of orders) {
    consider(pocketFillOrdered(rawMainSheets, order.items, SW, SH, packW, packH, clr, allowRot, S2.minOffcut, minFreeSide, `kick-pocket/${order.name}`));
  }

  // 2. Global Best-Pair pocket selection across all main sheets
  for (const mode of BEST_PAIR_MODES) {
    consider(pocketFillBestPair(rawMainSheets, kickItems, SW, SH, packW, packH, clr, allowRot, S2.minOffcut, minFreeSide, mode, `kick-bp/${mode}`));
  }

  // 3. Deterministic shuffled pocket orders to catch tight subset pairings
  const shuffles = kickItems.length <= 24 ? 16 : 8;
  for (let seed = 1; seed <= shuffles; seed++) {
    if (best && (best as KickFitCandidate).deferredKicks.length === 0) break;
    const shuffled = seededShuffle(kickItems, seed * 31 + 7);
    consider(pocketFillOrdered(rawMainSheets, shuffled, SW, SH, packW, packH, clr, allowRot, S2.minOffcut, minFreeSide, `kick-rand/${seed}`));
  }

  // 4. Joint repack check inside targetSheetCount sheets when any toe kicks remain deferred
  if (best && (best as KickFitCandidate).deferredKicks.length > 0 && Date.now() - started < 400) {
    const mainSet = new Set(mainItems);
    const mainSorted = [...mainItems].sort(SORTS.area_desc);
    const jointOrders = [orders[0], orders[2], orders[1]];
    for (const order of jointOrders) {
      if (Date.now() - started >= 450) break;
      const customOrder = [...mainSorted, ...order.items];
      for (const heur of ["CP", "BSSF"] as const) {
        const res = maxRectsPack(customOrder, packW, packH, "area_desc", heur, allowRot, clr, targetSheetCount, S2.minOffcut, 0, minFreeSide, {
          sheetFirst: true,
          customOrder,
        });
        if (res.sheets.length > targetSheetCount) continue;
        const unplacedSet = new Set(res.unplaced);
        if (mainItems.some((m) => !mainSet.has(m) || unplacedSet.has(m))) continue;
        const packedKicks = kickItems.filter((k) => !unplacedSet.has(k));
        const deferredKicks = kickItems.filter((k) => unplacedSet.has(k));
        consider(finalizeKickFitCandidate(res.sheets, res.freeFinal, packedKicks, deferredKicks, SW, SH, clr, S2.minOffcut, `kick-joint/${order.name}/${heur}`));
      }
    }

    // Also try adding each deferred kick into a joint Best-Pair repack on top of the current best subset
    const curBest = best as KickFitCandidate;
    if (curBest.deferredKicks.length > 0 && Date.now() - started < 450) {
      const sortedDeferred = [...curBest.deferredKicks].sort((a, b) => b.w * b.h - a.w * a.h);
      let trialPacked = [...curBest.packedKicks];
      let trialDeferred = [...sortedDeferred];
      for (const candidateKick of sortedDeferred) {
        if (Date.now() - started >= 550) break;
        const pool = [...mainItems, ...trialPacked, candidateKick];
        let fitRes: { sheets: Sheet[]; freeFinal: FreeRect[][]; strategy: string } | null = null;
        for (const mode of ["TIGHT", "EXACT", "AREA"] as const) {
          const r = bestPairSheetPack(pool, packW, packH, allowRot, clr, targetSheetCount, S2.minOffcut, mode, 2, 3);
          if (r.unplaced.length === 0 && r.sheets.length <= targetSheetCount) {
            fitRes = { sheets: r.sheets, freeFinal: r.freeFinal, strategy: `kick-joint-bp/${mode}` };
            break;
          }
        }
        if (fitRes) {
          const nextPacked = [...trialPacked, candidateKick];
          const nextDeferred = trialDeferred.filter((k) => k !== candidateKick);
          const built = finalizeKickFitCandidate(fitRes.sheets, fitRes.freeFinal, nextPacked, nextDeferred, SW, SH, clr, S2.minOffcut, fitRes.strategy);
          if (built) {
            trialPacked = nextPacked;
            trialDeferred = nextDeferred;
            consider(built);
          }
        }
      }
    }
  }

  // Reject any candidate that shortens edge margin below the main cabinet sheet's usable margin.
  const measureRawMinEdge = (s: Sheet): number => {
    if (!s.placed.length) return Infinity;
    let min = Infinity;
    for (const pp of s.placed) {
      const m = Math.min(pp.x, pp.y, SW - (pp.x + pp.w), SH - (pp.y + pp.h));
      if (m < min) min = m;
    }
    return min;
  };
  const mainMinEdge = rawMainSheets.reduce((acc, s) => Math.min(acc, measureRawMinEdge(s)), Infinity);
  const safeMainFloor = Number.isFinite(mainMinEdge) ? mainMinEdge : 0;

  if (!best) return null;
  const win = best as KickFitCandidate;
  // Verify every sheet keeps at least the main-sheet usable margin (never shrunk for toe kicks).
  for (const s of win.sheets) {
    const edge = measureRawMinEdge(s);
    if (Number.isFinite(edge) && edge < safeMainFloor - 0.05) {
      return null;
    }
  }
  const [mat, thk, mid] = mainGroup.key.split("@");
  win.sheets.forEach((s, idx) => {
    s.key = mainGroup.key;
    s.material = mat as PartMaterial;
    s.matId = mid && mid !== "def" ? mid : null;
    s.thickness = parseFloat(thk);
    s.sheetW = dims.w;
    s.sheetH = dims.h;
    s.index = idx;
    s.strategy = `${win.strategy}+kick-cap`;
    s.util = s.usedArea / sheetArea;
  });
  applySheetEdgeOffsets(win.sheets, S2);
  const deferredParts = toDeferredParts(win.deferredKicks);
  const group: NestGroup = {
    key: mainGroup.key,
    material: mat as PartMaterial,
    matId: mid && mid !== "def" ? mid : null,
    thickness: parseFloat(thk),
    sheets: win.sheets,
    partCount: mainItems.length + win.packedKicks.length,
    totalArea: mainItems.reduce((a, i) => a + i.w * i.h, 0) + win.packedKickArea,
    avgUtil: win.sheets.length ? win.sheets.reduce((a, s) => a + s.util, 0) / win.sheets.length : 0,
    unplaced: 0,
    unplacedParts: [],
    deferredParts,
    kickCapSheetsSaved: 0,
    strategy: `${mainGroup.strategy}+kick-cap [${dir}]`,
    clampAxis: dir,
  };
  if (dir === "Y") untransposeGroup(group);
  optimizeSheetsBottomLeft(group.sheets, origS);
  // Guarantee no post-pass flags a shortened 2.5mm fallback margin because of fitted toe kicks.
  group.sheets.forEach((s) => {
    if (!mainGroup.sheets.some((ms) => ms.minSheetMarginFallback)) {
      s.minSheetMarginFallback = undefined;
    }
  });
  return {
    group,
    packedKickArea: win.packedKickArea,
    packedKickCount: win.packedKicks.length,
    deferredCount: win.deferredKicks.length,
  };
}

function makeFrameSettings(S: Settings, dims: { w: number; h: number }, dir: Settings["nestDirection"]): Settings {
  const S2: Settings = { ...S, sheetW: dims.w, sheetH: dims.h };
  if (dir === "Y") {
    S2.sheetW = dims.h;
    S2.sheetH = dims.w;
    S2.cncSimulation = { ...S.cncSimulation, origin: transposeOrigin(S.cncSimulation.origin) };
  }
  return S2;
}

function pickBetterGroup(g: NestGroup, alt: NestGroup): NestGroup {
  const gSize = placedSizeScore(g.unplaced, g.sheets);
  const aSize = placedSizeScore(alt.unplaced, alt.sheets);
  const gBestOff = g.sheets.reduce((m, s) => s.offcuts.reduce((om, o) => Math.max(om, o.w * o.h), m), 0);
  const aBestOff = alt.sheets.reduce((m, s) => s.offcuts.reduce((om, o) => Math.max(om, o.w * o.h), m), 0);
  const betterAlt =
    alt.unplaced < g.unplaced ||
    (alt.unplaced === g.unplaced &&
      (alt.sheets.length < g.sheets.length ||
        (alt.sheets.length === g.sheets.length &&
          (aSize > gSize + 1 ||
            (Math.abs(aSize - gSize) <= 1 &&
              (aBestOff > gBestOff + 1 || (Math.abs(aBestOff - gBestOff) <= 1 && alt.avgUtil > g.avgUtil + 1e-4)))))));
  return betterAlt ? alt : g;
}

/**
 * Fits toe-kick items strictly into an already-locked cabinet-only `mainGroup`.
 * Guarantees:
 * - Output sheet count NEVER exceeds `mainGroup.sheets.length` (e.g. 13 stays 13).
 * - Output real minimum edge margin NEVER shrinks below `mainGroup`'s floor by more than 0.05 mm.
 * - Any toe kick that cannot fit cleanly is returned in `deferredParts` (Skipped Toe Kicks).
 */
function attachToeKicksToLockedMainGroup(
  mainGroup: NestGroup,
  kickPlist: Part[],
  mainPlist: Part[],
  dims: { w: number; h: number },
  S: Settings,
  baseMargin: number,
): NestGroup {
  if (!kickPlist.length) return mainGroup;
  const fallbackKickClr = S.partClearance || S.bitDiameter * 1.05;
  const fallbackKickItems = orientItemsForSheet(
    padItemsForSlideGroove(expand(kickPlist, S), fallbackKickClr),
    dims,
    S,
  );
  if (!mainGroup.sheets.length) {
    return {
      ...mainGroup,
      deferredParts: [...(mainGroup.deferredParts ?? []), ...toDeferredParts(fallbackKickItems)],
      kickCapSheetsSaved: Math.max(mainGroup.kickCapSheetsSaved ?? 0, 1),
    };
  }

  const baseSheetCount = mainGroup.sheets.length;
  const mainMinEdgeRaw = mainGroup.sheets.reduce((acc, s) => {
    const m = measureSheetMinEdgeMarginMm(s, baseMargin);
    return m !== null ? Math.min(acc, m) : acc;
  }, Infinity);
  const mainMinEdgeFloor = Number.isFinite(mainMinEdgeRaw) ? Math.max(0, mainMinEdgeRaw) : baseMargin;
  const fitMargin = Math.max(0, Math.floor((mainMinEdgeFloor + 1e-6) * 100) / 100);
  const fitBit = mainGroup.sheets.every((s) => s.recommendedCutBitMm === 6)
    ? 6
    : Math.min(Number(S.bitDiameter || 4), ...mainGroup.sheets.map((s) => s.recommendedCutBitMm ?? Number(S.bitDiameter || 4)));
  const maxActiveGap = mainGroup.sheets.reduce((mx, s) => {
    const g = s.effectiveGapMm ?? (fitBit === 6 ? SMART_BIT_6_GAP : (S.partClearance || S.bitDiameter * 1.05));
    return Math.max(mx, g);
  }, 0);
  const fitClr = maxActiveGap > 0 ? maxActiveGap : (S.partClearance || S.bitDiameter * 1.05);
  const Sfit: Settings = {
    ...S,
    sheetW: dims.w,
    sheetH: dims.h,
    sheetMargin: fitMargin,
    bitDiameter: Number.isFinite(fitBit) && fitBit > 0 ? fitBit : S.bitDiameter,
    partClearance: fitClr,
  };

  const mainOriented = orientItemsForSheet(padItemsForSlideGroove(expand(mainPlist, Sfit), fitClr), dims, Sfit);
  const kickOriented = orientItemsForSheet(padItemsForSlideGroove(expand(kickPlist, Sfit), fitClr), dims, Sfit);
  if (!kickOriented.length) return mainGroup;

  const dir: Settings["nestDirection"] = mainGroup.clampAxis ?? "X";
  const frameMain: NestGroup = {
    ...mainGroup,
    sheets: mainGroup.sheets.map((s) => ({
      ...s,
      placed: s.placed.map((p) => ({ ...p })),
      offcuts: s.offcuts.map((o) => ({ ...o })),
    })),
  };
  shiftGroupCoordinates(frameMain, baseMargin, fitMargin);
  if (dir === "Y") untransposeGroup(frameMain);

  const mainItemsFrame = dir === "Y" ? mainOriented.map((i) => ({ ...i, w: i.h, h: i.w })) : mainOriented;
  const kickItemsFrame = dir === "Y" ? kickOriented.map((i) => ({ ...i, w: i.h, h: i.w })) : kickOriented;
  const S2 = makeFrameSettings(Sfit, dims, dir);

  // Match the cabinet-only group's effective edge-margin floor while fitting toe kicks
  // so sheets packed below bitSafe / NEST_OTHER_EDGE_CLEARANCE (e.g. 4.1mm on a 6mm bit)
  // are not widened back out (which breaks pocket-fit checks on locked cabinet sheets).
  const fitBitSafe = Number.isFinite(fitBit) && fitBit > 0 ? Number((fitBit + 0.01).toFixed(2)) : 0;
  const prevEdgeFloor = activeMinEdgeFloor;
  let capped: ReturnType<typeof fitBestToeKicksIntoMainSheets> = null;
  try {
    activeMinEdgeFloor =
      fitMargin < Math.max(NEST_OTHER_EDGE_CLEARANCE, fitBitSafe)
        ? Math.max(NEST_MIN_EDGE_MARGIN_MM, fitMargin)
        : null;
    capped = fitBestToeKicksIntoMainSheets(
      frameMain,
      mainItemsFrame,
      kickItemsFrame,
      S2,
      dir,
      dims,
      baseSheetCount,
      Sfit,
    );
  } finally {
    activeMinEdgeFloor = prevEdgeFloor;
  }
  if (!capped || capped.group.sheets.length > baseSheetCount) {
    return {
      ...mainGroup,
      deferredParts: toDeferredParts(kickOriented),
      kickCapSheetsSaved: 1,
    };
  }

  shiftGroupCoordinates(capped.group, fitMargin, baseMargin);

  // Hard invariant check: never accept a toe-kick fit that shrinks any sheet's edge margin below the cabinet floor.
  for (const s of capped.group.sheets) {
    const edge = measureSheetMinEdgeMarginMm(s, baseMargin);
    if (edge !== null && edge < mainMinEdgeFloor - 0.05) {
      return {
        ...mainGroup,
        deferredParts: toDeferredParts(kickOriented),
        kickCapSheetsSaved: 1,
      };
    }
  }

  // Preserve cabinet-only margin fallback flags cleanly
  const mainHadFallback = mainGroup.sheets.some((ms) => ms.minSheetMarginFallback);
  if (!mainHadFallback) {
    capped.group.sheets.forEach((s) => {
      s.minSheetMarginFallback = undefined;
    });
  } else {
    tagMinSheetFallbackSheets(capped.group, baseMargin);
  }

  if (capped.deferredCount > 0) {
    const usableBase = usableSheetSize(dims.w, dims.h, S);
    const allRealArea =
      mainOriented.reduce((sum, it) => sum + it.w * it.h, 0) +
      kickOriented.reduce((sum, it) => sum + it.w * it.h, 0);
    const minExtra = Math.max(
      1,
      Math.ceil(allRealArea / Math.max(1, usableBase.width * usableBase.height) - 1e-6) - capped.group.sheets.length,
    );
    capped.group.kickCapSheetsSaved = minExtra;
  } else {
    capped.group.kickCapSheetsSaved = 0;
  }
  return capped.group;
}

export function nestParts(parts: Part[], S: Settings): NestGroup[] {
  if (parts.length > 0) {
    const cKey = nestCacheKey(parts, S);
    const cached = NEST_RESULT_CACHE.get(cKey);
    if (cached) {
      NEST_RESULT_CACHE.delete(cKey);
      NEST_RESULT_CACHE.set(cKey, cached);
      return cloneNestGroups(cached);
    }
  }
  const prevObjective = activeNestObjective;
  activeNestObjective = S.nestObjective ?? "min_sheets";
  try {
  const out: NestGroup[] = [];
  groupParts(parts, S).forEach((plist, key) => {
    const dims = dimsForGroup(key, S);
    const clr = S.partClearance || S.bitDiameter * 1.05;
    const rawItems = padItemsForSlideGroove(expand(plist, S), clr);
    const orientedForStock = orientItemsForSheet(rawItems, dims, S);
    const direction = chooseNestDirection(orientedForStock, dims, S);
    const { offcutSheets } = prepackSavedOffcuts(rawItems, key, S, direction);
    const baseMargin = Math.max(0, Number(S.sheetMargin ?? NEST_OTHER_EDGE_CLEARANCE));
    const auto6mmEnabled = shouldAutoOptimize6mm(S);
    const canCapKicks = S.kickInNesting !== false && S.kickFitExistingSheets !== false;
    const mainPlist = canCapKicks ? plist.filter((p) => !isToeKickPart(p)) : plist;
    const kickPlist = canCapKicks ? plist.filter((p) => isToeKickPart(p)) : [];
    const useCabinetFirstKickCap = canCapKicks && mainPlist.length > 0 && kickPlist.length > 0 && offcutSheets.length === 0;
    const activePlist = useCabinetFirstKickCap ? mainPlist : plist;
    const activeRawItems = useCabinetFirstKickCap ? padItemsForSlideGroove(expand(activePlist, S), clr) : rawItems;

    let g: NestGroup;
    if (canCapKicks && mainPlist.length === 0 && kickPlist.length > 0 && offcutSheets.length === 0) {
      const [mat, thk, mid] = key.split("@");
      g = {
        key,
        material: mat as PartMaterial,
        matId: mid && mid !== "def" ? mid : null,
        thickness: parseFloat(thk),
        sheets: [],
        partCount: 0,
        totalArea: 0,
        avgUtil: 0,
        unplaced: 0,
        unplacedParts: [],
        deferredParts: toDeferredParts(orientedForStock),
        kickCapSheetsSaved: 1,
        strategy: "kick-skipped-no-main",
        clampAxis: direction,
      };
    } else if (auto6mmEnabled && offcutSheets.length === 0) {
      const baseIsAuto6Margin = Math.abs(baseMargin - SMART_BIT_6_GAP) <= 0.15;
      const margin4 = baseIsAuto6Margin ? SMART_BIT_4_GAP : baseMargin;
      const prevMargin = Math.max(NEST_OTHER_EDGE_CLEARANCE, margin4);
      const newMargin = Math.max(SMART_BIT_6_GAP, prevMargin);

      // Step 1: Nest cabinet parts with Ø4 mm (4.01mm gap), relaxing outer margin down to 2.5mm only if it saves a sheet.
      const S4: Settings = { ...S, bitDiameter: 4, partClearance: SMART_BIT_4_GAP, sheetMargin: margin4 };
      const items4 = padItemsForSlideGroove(expand(activePlist, S4), S4.partClearance || S4.bitDiameter * 1.05);
      let best4 = packGroupSyncCore(items4, key, dims, S4, []);
      if (Math.abs(margin4 - baseMargin) > 1e-6) {
        shiftGroupCoordinates(best4, margin4, baseMargin);
      }
      best4 = tryMinimizeSheetCountWithFloor(best4, items4, key, dims, S4, baseMargin);

      const group6ToolValid =
        best4.sheets.length > 0 &&
        resolveActiveProfileCutTool(S, 6, best4.material, best4.thickness).valid;

      // Step 2: Nest cabinet parts with Ø6 mm (6.01mm part gap), trying roomy margin first then relaxing down to 2.5mm only to match/beat best4.
      let best6: NestGroup | null = null;
      if (group6ToolValid && best4.sheets.length > 0) {
        const S6: Settings = { ...S, bitDiameter: 6, partClearance: SMART_BIT_6_GAP, sheetMargin: newMargin };
        const items6 = padItemsForSlideGroove(expand(activePlist, S6), S6.partClearance || S6.bitDiameter * 1.05);
        const cand6 = packGroupSyncCore(items6, key, dims, S6, []);
        shiftGroupCoordinates(cand6, newMargin, baseMargin);
        best6 = cand6;
      }

      // Steps 3 & 4: Pick Ø6mm on tie/win (else Ø4mm), then try upgrading every remaining Ø4mm sheet one by one.
      g = finalize46Selection(best4, best6, activePlist, key, dims, S, baseMargin, prevMargin, newMargin, group6ToolValid);
    } else {
      g = packGroupSyncCore(activeRawItems, key, dims, S, offcutSheets);
      if (offcutSheets.length === 0) {
        g = tryMinimizeSheetCountWithFloor(g, activeRawItems, key, dims, S, baseMargin);
      }
    }
    g = tryZeroMarginBackPairFallback(g, activeRawItems, key, dims, S, baseMargin);
    if (useCabinetFirstKickCap) {
      g = attachToeKicksToLockedMainGroup(g, kickPlist, mainPlist, dims, S, baseMargin);
    }
    optimizeGroupPolygonInterlock(g, S);
    g = fillQarnawiSpareToeKicks(g, S);
    g = applyMiterV90NestProtection(g, dims, S);
    g.sheets.forEach((s) => normalizeSheetDrawerGrooves(s, S.nestFrom));
    if (S.autoPlaceLargestBottomLeft !== false) {
      g.sheets.forEach((s) => {
        if (applyLargestPartBottomLeftInPlace(s, S.sheetMargin ?? 0, S.nestFrom, S).flipped) {
          normalizeSheetDrawerGrooves(s, S.nestFrom);
        }
      });
    }
    alignSheetsAfterNest(g.sheets, S);
    autoFitQarnawiClampSpaceForGroup(g.sheets, S);
    g.sheets.forEach((s) => reverifySheetBitAfterPostPasses(s, S));
    g.sheets.forEach((s) => ensureSheetBitMeta(s, S));
    out.push(stampGroupInstanceKeys(g));
  });
  out.sort(compareNestGroups);
  primeNestCache(parts, S, out);
  return out;
  } finally {
    activeNestObjective = prevObjective;
  }
}

function activeV90DiameterForSettings(S: Settings): number {
  const activeProfile = S.machineProfiles?.find((p) => p.id === S.activeMachineProfileId) ?? S.machineProfiles?.[0];
  const vbit = resolveMiterVBitTool(activeProfile);
  return vbit && Number.isFinite(vbit.diameter) && vbit.diameter > 0
    ? vbit.diameter
    : DEFAULT_MITER_VBIT_DIAMETER_MM;
}

function placedToMiterRect(p: PlacedPart): MiterRectLike {
  const rot = effectiveRotDeg(p);
  return {
    x: p.x,
    y: p.y,
    w: p.w,
    h: p.h,
    miterSides: rotatedMiterSides(partMiterSides(p.part), rot, p.mirrorX, p.mirrorY),
  };
}

function miterRectsPairClear(
  a: MiterRectLike,
  b: MiterRectLike,
  baseGapMm: number,
  vbitRadiusMm: number,
  safetyMm: number,
): boolean {
  const safeMiterGap = Math.max(baseGapMm, vbitRadiusMm + safetyMm);
  const sepX = a.x <= b.x ? b.x - (a.x + a.w) : a.x - (b.x + b.w);
  const sepY = a.y <= b.y ? b.y - (a.y + a.h) : a.y - (b.y + b.h);
  if (sepX >= safeMiterGap - 0.01 || sepY >= safeMiterGap - 0.01) return true;
  const req = requiredMiterGapBetweenRects(a, b, baseGapMm, vbitRadiusMm, safetyMm);
  const sep = req.axis === "x" ? sepX : req.axis === "y" ? sepY : Math.hypot(Math.max(0, sepX), Math.max(0, sepY));
  return sep >= req.requiredGap - 0.01;
}

/**
 * Protects any sheet containing 45° miter parts from the wide V90 cutter sweep (default Ø40mm):
 * - Enforces `max(baseGap, vbitRadius + 2mm)` whenever a 45° miter edge faces another part.
 * - Keeps tight `baseGap` whenever two non-miter (straight) edges face each other.
 * - Rotates parts (0/90/180/270°, or 0/180° when grain-locked) to pair straight edges together
 *   and point miter edges outward toward open margins whenever possible.
 * Returns the original group untouched when no part in the group has a 45° miter edge.
 */
function applyMiterV90NestProtection(
  group: NestGroup,
  dims: { w: number; h: number },
  S: Settings,
): NestGroup {
  const hasMiter = group.sheets.some((s) =>
    s.placed.some((p) => p.part.miterEdges?.some((e) => e.mode === "miter-45")),
  );
  if (!hasMiter) return group;

  const baseGap = Math.max(0, Number(S.partClearance || S.bitDiameter * 1.05 || 6.01));
  const vbitDia = activeV90DiameterForSettings(S);
  const vbitRadius = vbitDia / 2;
  const miterGap = miterClearanceGapMm(baseGap, vbitDia, DEFAULT_MITER_EDGE_SAFETY_MM);
  const margin = Math.max(0, Number(S.sheetMargin ?? 0));
  const usableW = Math.max(50, dims.w - 2 * margin);
  const usableH = Math.max(50, dims.h - 2 * margin);

  // Check if all existing sheets already satisfy V90 clearance on every edge pair
  const allSheetsClear = group.sheets.every((sheet) => {
    const rects = sheet.placed.map(placedToMiterRect);
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        if (!miterRectsPairClear(rects[i], rects[j], baseGap, vbitRadius, DEFAULT_MITER_EDGE_SAFETY_MM)) {
          return false;
        }
      }
    }
    return true;
  });

  if (allSheetsClear) {
    // Still try harmless 180° flips that improve straight-edge pairing without moving boxes
    group.sheets.forEach((sheet) => {
      for (let i = 0; i < sheet.placed.length; i++) {
        const cur = sheet.placed[i];
        const localMit = partMiterSides(cur.part);
        if (localMit.size === 0 || cur.part.noRotate) continue;
        const curRot = effectiveRotDeg(cur);
        const flipRot = ((curRot + 180) % 360) as RotDeg;
        const scoreForRot = (rot: RotDeg) => {
          const testRect: MiterRectLike = {
            x: cur.x,
            y: cur.y,
            w: cur.w,
            h: cur.h,
            miterSides: rotatedMiterSides(localMit, rot, cur.mirrorX, cur.mirrorY),
          };
          let score = 0;
          for (let j = 0; j < sheet.placed.length; j++) {
            if (i === j) continue;
            const other = placedToMiterRect(sheet.placed[j]);
            if (!miterRectsPairClear(testRect, other, baseGap, vbitRadius, DEFAULT_MITER_EDGE_SAFETY_MM)) {
              return Number.POSITIVE_INFINITY;
            }
            const req = requiredMiterGapBetweenRects(testRect, other, baseGap, vbitRadius, DEFAULT_MITER_EDGE_SAFETY_MM);
            const sep = req.axis === "x"
              ? (testRect.x <= other.x ? other.x - (testRect.x + testRect.w) : testRect.x - (other.x + other.w))
              : (testRect.y <= other.y ? other.y - (testRect.y + testRect.h) : testRect.y - (other.y + other.h));
            if (sep <= miterGap + 15) {
              if (req.pairKind === "straight-straight") score -= 10;
              else if (req.pairKind === "miter-straight") score += 8;
              else if (req.pairKind === "miter-miter") score += 12;
            }
          }
          return score;
        };
        const flipScore = scoreForRot(flipRot);
        if (Number.isFinite(flipScore) && flipScore < scoreForRot(curRot)) {
          sheet.placed[i] = { ...cur, rotDeg: flipRot, rotated: flipRot === 90 || flipRot === 270 };
        }
      }
    });
    return group;
  }

  // Re-pack all parts in this group with exact miter-edge clearance & straight-edge rotation pairing
  const allPlaced = group.sheets.flatMap((s) => s.placed);
  const templateSheet = group.sheets[0];
  const sorted = [...allPlaced].sort((a, b) => {
    const areaDiff = b.part.w * b.part.h - a.part.w * a.part.h;
    if (Math.abs(areaDiff) > 5000) return areaDiff;
    return partMiterSides(b.part).size - partMiterSides(a.part).size;
  });

  const packedSheets: { placed: PlacedPart[]; rects: MiterRectLike[] }[] = [];

  const tryPlaceOnSheet = (
    item: PlacedPart,
    target: { placed: PlacedPart[]; rects: MiterRectLike[] },
  ): { placed: PlacedPart; rect: MiterRectLike; score: number } | null => {
    const localMit = partMiterSides(item.part);
    const canSwap = !item.part.grain && !item.part.noRotate;
    const rotOptions: RotDeg[] = item.part.noRotate
      ? [effectiveRotDeg(item)]
      : canSwap
        ? [0, 90, 180, 270]
        : [0, 180];

    const xCoords = new Set<number>([0]);
    const yCoords = new Set<number>([0]);
    for (const pr of target.rects) {
      xCoords.add(pr.x);
      xCoords.add(pr.x + pr.w + baseGap);
      xCoords.add(pr.x + pr.w + miterGap);
      yCoords.add(pr.y);
      yCoords.add(pr.y + pr.h + baseGap);
      yCoords.add(pr.y + pr.h + miterGap);
    }
    const xs = Array.from(xCoords).filter((v) => v >= -0.01 && v <= usableW).sort((a, b) => a - b);
    const ys = Array.from(yCoords).filter((v) => v >= -0.01 && v <= usableH).sort((a, b) => a - b);

    let best: { placed: PlacedPart; rect: MiterRectLike; score: number } | null = null;
    for (const rotDeg of rotOptions) {
      const swap = rotDeg === 90 || rotDeg === 270;
      const w = swap ? item.part.h : item.part.w;
      const h = swap ? item.part.w : item.part.h;
      if (w > usableW + 0.01 || h > usableH + 0.01) continue;
      const rotSides = rotatedMiterSides(localMit, rotDeg, false, false);

      for (const y of ys) {
        if (y + h > usableH + 0.01) continue;
        for (const x of xs) {
          if (x + w > usableW + 0.01) continue;
          const cand: MiterRectLike = { x, y, w, h, miterSides: rotSides };
          let ok = true;
          for (const pr of target.rects) {
            if (!miterRectsPairClear(cand, pr, baseGap, vbitRadius, DEFAULT_MITER_EDGE_SAFETY_MM)) {
              ok = false;
              break;
            }
          }
          if (!ok) continue;

          let score = x * 1.1 + y * 0.9;
          if (x <= 0.5 && rotSides.has("left")) score -= 35;
          if (y <= 0.5 && rotSides.has("bottom")) score -= 35;
          if (x + w >= usableW - 1 && rotSides.has("right")) score -= 25;
          if (y + h >= usableH - 1 && rotSides.has("top")) score -= 25;

          for (const pr of target.rects) {
            const ovY = Math.min(cand.y + cand.h, pr.y + pr.h) - Math.max(cand.y, pr.y);
            const ovX = Math.min(cand.x + cand.w, pr.x + pr.w) - Math.max(cand.x, pr.x);
            const req = requiredMiterGapBetweenRects(cand, pr, baseGap, vbitRadius, DEFAULT_MITER_EDGE_SAFETY_MM);
            const sep = req.axis === "x"
              ? (cand.x <= pr.x ? pr.x - (cand.x + cand.w) : cand.x - (pr.x + pr.w))
              : (cand.y <= pr.y ? pr.y - (cand.y + cand.h) : cand.y - (pr.y + pr.h));
            if (((req.axis === "x" && ovY > 10) || (req.axis === "y" && ovX > 10)) && sep >= -0.01 && sep <= miterGap + 8) {
              if (req.pairKind === "straight-straight" && sep <= baseGap + 2) score -= 220;
              else if (req.pairKind === "miter-straight") score += 160;
              else if (req.pairKind === "miter-miter") score += 70;
            }
          }
          if (!best || score < best.score) {
            best = {
              placed: {
                ...item,
                x: Number(x.toFixed(2)),
                y: Number(y.toFixed(2)),
                w,
                h,
                rotDeg,
                rotated: swap,
                mirrorX: false,
                mirrorY: false,
              },
              rect: cand,
              score,
            };
          }
        }
      }
    }
    return best;
  };

  const unplaced: PlacedPart[] = [];
  for (const item of sorted) {
    let fitted = false;
    for (const sh of packedSheets) {
      const hit = tryPlaceOnSheet(item, sh);
      if (hit) {
        sh.placed.push(hit.placed);
        sh.rects.push(hit.rect);
        fitted = true;
        break;
      }
    }
    if (!fitted) {
      const fresh = { placed: [] as PlacedPart[], rects: [] as MiterRectLike[] };
      const hit = tryPlaceOnSheet(item, fresh);
      if (hit) {
        fresh.placed.push(hit.placed);
        fresh.rects.push(hit.rect);
        packedSheets.push(fresh);
      } else {
        unplaced.push(item);
      }
    }
  }

  if (unplaced.length > 0) return group;

  const sheetArea = Math.max(1, dims.w * dims.h);
  const newSheets: Sheet[] = packedSheets.map((sh, idx) => {
    const used = sh.placed.reduce((s, p) => s + partRealArea(p.part), 0);
    return {
      ...(templateSheet ?? {}),
      index: idx + 1,
      material: group.material,
      matId: group.matId,
      thickness: group.thickness,
      sheetW: dims.w,
      sheetH: dims.h,
      placed: sh.placed,
      usedArea: used,
      util: used / sheetArea,
    };
  });
  const totalUsed = newSheets.reduce((s, sh) => s + sh.usedArea, 0);
  return {
    ...group,
    sheets: newSheets,
    totalArea: totalUsed,
    avgUtil: newSheets.length ? newSheets.reduce((s, sh) => s + sh.util, 0) / newSheets.length : 0,
  };
}

export const QARNAWI_SPARE_METHOD_ID = "method-mohammad-qarnawi";
export const SPARE_TOE_KICK_DEFAULT_WIDTH_MM = 100;
export const SPARE_TOE_KICK_WIDTH_MM = 115;
export const SPARE_TOE_KICK_WIDTHS_MM = [115, 110, 105, 100, 95, 90, 85, 80, 75] as const;
export const SPARE_TOE_KICK_MIN_LEN_MM = 450;

/**
 * Descending width cascade for extra toe-kick remnant filling.
 *   · Default (no custom max set): [115, 110, 105, 100, 95, 90, 85, 80, 75] for ALL users.
 *   · Explicit custom max (Settings → spareKickWidthMm): starts at the chosen
 *     width and steps down through smaller standard sizes (e.g. 100 → 100, 95, 90, 85, 80, 75;
 *     75 → 75).
 */
export function resolveSpareToeKickWidthsMm(
  S: Pick<Settings, "activeMethodId" | "spareKickWidthMm">,
): number[] {
  if (S.activeMethodId === QARNAWI_SPARE_METHOD_ID) {
    return [115];
  }
  const raw = Number(S.spareKickWidthMm);
  if (Number.isFinite(raw) && raw >= 40 && raw <= 300) {
    const cap = Math.round(raw * 10) / 10;
    return [cap, ...SPARE_TOE_KICK_WIDTHS_MM.filter((w) => w < cap)];
  }
  return [...SPARE_TOE_KICK_WIDTHS_MM];
}

export function resolveSpareToeKickWidthMm(S: Pick<Settings, "activeMethodId" | "spareKickWidthMm">): number {
  return resolveSpareToeKickWidthsMm(S)[0] ?? SPARE_TOE_KICK_WIDTH_MM;
}

export function isSpareToeKickFillEnabled(
  S: Pick<Settings, "activeMethodId" | "spareKickFillEnabled" | "qarnawiSpareKick115Fill">,
): boolean {
  if (S.spareKickFillEnabled === false) return false;
  if (
    S.spareKickFillEnabled === undefined &&
    S.activeMethodId === QARNAWI_SPARE_METHOD_ID &&
    S.qarnawiSpareKick115Fill === false
  ) {
    return false;
  }
  return true;
}

export function isSpareToeKickPart(part: Pick<Part, "cabId">): boolean {
  return part.cabId === "spare:qarnawi-kick-115" || part.cabId.startsWith("spare:toe-kick");
}

function rectsOverlapWithGap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
  gap: number,
): boolean {
  return (
    a.x < b.x + b.w + gap - 1e-3 &&
    a.x + a.w + gap > b.x + 1e-3 &&
    a.y < b.y + b.h + gap - 1e-3 &&
    a.y + a.h + gap > b.y + 1e-3
  );
}

/**
 * Post-nest spare toe-kick remnant filler (ON by default for all methods):
 * Scans every EXISTING plywood sheet's remaining usable space (including real
 * voids around non-rectangular corner polygons) and packs bonus strips of
 * `resolveSpareToeKickWidthMm(S)` × (>=450mm) strictly without adding extra sheets,
 * moving real parts, or violating edge/cutter clearances.
 */
export function resolveSpareKickMaterials(
  S: Pick<Settings, "spareKickMaterials">,
): PartMaterial[] {
  const raw = S.spareKickMaterials;
  if (!Array.isArray(raw) || raw.length === 0) return ["plywood"];
  const allowed = raw.filter((m): m is PartMaterial => m === "plywood" || m === "mdf" || m === "back");
  return allowed.length > 0 ? allowed : ["plywood"];
}

export function fillQarnawiSpareToeKicks(group: NestGroup, S: Settings): NestGroup {
  if (!isSpareToeKickFillEnabled(S)) return group;
  if (!resolveSpareKickMaterials(S).includes(group.material) || !group.sheets.length) return group;
  // Never fill optional spare strips when real cabinet parts are unplaced or deferred.
  if (group.unplaced > 0 || (group.deferredParts?.length ?? 0) > 0) return group;

  const baseClr = Math.max(0, S.partClearance || (S.bitDiameter ? S.bitDiameter * 1.05 : 4.01));
  const origin = S.cncSimulation?.origin ?? "bottom-left";
  const clampAxis = group.clampAxis ?? (S.nestDirection === "Y" ? "Y" : "X");
  const margin = Math.max(0, S.sheetMargin ?? 0);
  const widthCascade = resolveSpareToeKickWidthsMm(S);
  const smallestW = widthCascade[widthCascade.length - 1] ?? 80;
  const minLen = SPARE_TOE_KICK_MIN_LEN_MM;
  const spareCabId = S.activeMethodId === QARNAWI_SPARE_METHOD_ID ? "spare:qarnawi-kick-115" : "spare:toe-kick";

  let groupSpareCount = 0;
  const groupWidthsSet = new Set<number>();

  const nextSheets = group.sheets.map((sheet) => {
    // Respect each sheet's own promoted clearance (e.g. 6.01mm) so spare kicks never shrink a 6mm sheet's gaps.
    const clr = Math.max(
      baseClr,
      sheet.effectiveGapMm ?? (sheet.recommendedCutBitMm === 6 ? SMART_BIT_6_GAP : baseClr),
    );
    const baseEdge = sheet.minSheetMarginFallback ? NEST_MIN_EDGE_MARGIN_MM : (S.sheetMargin ?? 0);
    const prevFloor = activeMinEdgeFloor;
    let margins: { left: number; right: number; bottom: number; top: number };
    try {
      if (sheet.minSheetMarginFallback) activeMinEdgeFloor = NEST_MIN_EDGE_MARGIN_MM;
      margins = nestSheetEdgeMargins(
        baseEdge,
        clr,
        origin,
        clampAxis,
        sheet.recommendedCutBitMm ?? S.bitDiameter,
      );
    } finally {
      activeMinEdgeFloor = prevFloor;
    }
    const minX = Math.max(0, margins.left - margin);
    const minY = Math.max(0, margins.bottom - margin);
    const maxX = sheet.sheetW - margin - margins.right;
    const maxY = sheet.sheetH - margin - margins.top;
    if (maxX - minX < smallestW || maxY - minY < smallestW) return sheet;

    const allPlaced: PlacedPart[] = sheet.placed.slice();
    const added: PlacedPart[] = [];
    const sheetWidthsSet = new Set<number>();
    const polyCache = allPlaced.map((p) => (isNonRectPolygonPart(p.part) ? { placed: p, poly: placedPolyPoints(p) } : null));
    let lastFreeRects: FreeRect[] = [];

    const makeSparePlaced = (
      px: number,
      py: number,
      pw: number,
      ph: number,
      stripLen: number,
      stripW: number,
      horizontal: boolean,
    ): PlacedPart => {
      const sparePart: Part = {
        cabId: spareCabId,
        cabName: `Spare ${stripW}mm`,
        name: `Toe Kick Spare ${stripW}x${stripLen}`,
        w: stripLen,
        h: stripW,
        qty: 1,
        thickness: sheet.thickness,
        material: "plywood",
        matId: sheet.matId ?? undefined,
        band: { top: false, bottom: false, left: false, right: false },
        shape: "rect",
        outline: [],
        grain: Boolean(S.grainLock),
        holes: [],
        grooves: [],
        note: `Spare ${stripW}mm toe-kick strip filled from sheet remnant`,
      };
      return {
        part: sparePart,
        x: Number(px.toFixed(2)),
        y: Number(py.toFixed(2)),
        w: pw,
        h: ph,
        rotated: !horizontal,
      };
    };

    // Multi-strategy spare strip tournament per plywood sheet.
    // Compares longest-first cascade, exact-band max-area cascade, and per-pocket
    // best-fit width selection (e.g. choosing 2×90mm instead of 1×115mm in a 185mm band,
    // or 2×100mm instead of 115+80mm in a 205mm band) across X-first / Y-first / balanced
    // modes — keeping strictly the layout with the highest total added strip area.
    const hasPolyOnSheet = polyCache.some(Boolean);
    const pruneFreeRects = (freeRects: FreeRect[], minSide: number) => {
      if (freeRects.length <= 900) return;
      const eligible = freeRects
        .filter((r) => r.w + 1e-3 >= minSide && r.h + 1e-3 >= minSide && Math.max(r.w, r.h) + 1e-3 >= minLen)
        .sort((a, b) => b.w * b.h - a.w * a.h);
      freeRects.length = 0;
      freeRects.push(...eligible.slice(0, 450));
    };

    const buildBaseFreeRects = (placedList: PlacedPart[], minSide: number): FreeRect[] => {
      const freeRects: FreeRect[] = [{ x: minX, y: minY, w: maxX - minX, h: maxY - minY }];
      for (const p of placedList) {
        const ex = Math.max(minX, p.x - clr);
        const ey = Math.max(minY, p.y - clr);
        const er = Math.min(maxX, p.x + p.w + clr);
        const et = Math.min(maxY, p.y + p.h + clr);
        if (er > ex && et > ey) {
          splitFreeRects(freeRects, er - ex, et - ey, { x: ex, y: ey, w: er - ex, h: et - ey }, minSide);
          pruneFreeRects(freeRects, minSide);
        }
        if (!freeRects.length) break;
      }
      return freeRects;
    };

    const basePlaced = allPlaced.slice();
    const basePolyCache = polyCache.slice();
    const runPolyVoidCarve = (
      localPlaced: PlacedPart[],
      localPolyCache: ({ placed: PlacedPart; poly: [number, number][] } | null)[],
      localAdded: PlacedPart[],
      localWidths: Set<number>,
      freeRects: FreeRect[],
      stripW: number,
    ) => {
      if (!hasPolyOnSheet) return;
      const collidesLocal = (px: number, py: number, pw: number, ph: number): boolean => {
        if (px < minX - 1e-3 || py < minY - 1e-3 || px + pw > maxX + 1e-3 || py + ph > maxY + 1e-3) return true;
        const candBox = { x: px, y: py, w: pw, h: ph };
        let candPoly: [number, number][] | null = null;
        for (let i = 0; i < localPlaced.length; i++) {
          const existing = localPlaced[i];
          if (!rectsOverlapWithGap(candBox, existing, clr)) continue;
          const pc = localPolyCache[i];
          if (!pc) return true;
          if (!candPoly) {
            candPoly = [
              [px, py],
              [px + pw, py],
              [px + pw, py + ph],
              [px, py + ph],
            ];
          }
          if (!polygonsClear(candPoly, pc.poly, Math.max(0, clr), undefined, undefined, 0.02)) {
            return true;
          }
        }
        return false;
      };
      const maxPolyStripAt = (px: number, py: number, horizontal: boolean): number => {
        const maxPossible = Math.floor(horizontal ? maxX - px : maxY - py);
        if (maxPossible < minLen) return 0;
        const pw0 = horizontal ? minLen : stripW;
        const ph0 = horizontal ? stripW : minLen;
        if (collidesLocal(px, py, pw0, ph0)) return 0;
        let lo = minLen;
        let hi = maxPossible;
        for (let iter = 0; iter < 12 && hi - lo > 1; iter++) {
          const mid = Math.floor((lo + hi) / 2);
          const pw = horizontal ? mid : stripW;
          const ph = horizontal ? stripW : mid;
          if (!collidesLocal(px, py, pw, ph)) lo = mid;
          else hi = mid - 1;
        }
        return !collidesLocal(px, py, horizontal ? hi : stripW, horizontal ? stripW : hi) ? hi : lo;
      };

      for (let guard = 0; guard < 24; guard++) {
        const anchors: [number, number][] = [];
        const seenA = new Set<string>();
        const pushA = (ax: number, ay: number) => {
          const cx = Math.max(minX, Math.min(maxX - stripW, Math.round(ax)));
          const cy = Math.max(minY, Math.min(maxY - stripW, Math.round(ay)));
          const key = `${Math.round(cx / 10)},${Math.round(cy / 10)}`;
          if (seenA.has(key)) return;
          seenA.add(key);
          anchors.push([cx, cy]);
        };

        for (let i = 0; i < localPolyCache.length; i++) {
          const pc = localPolyCache[i];
          if (!pc) continue;
          const pb = polyBounds(pc.poly);
          const step = Math.max(40, Math.round(stripW * 0.65));
          for (let gx = pb.minX; gx <= pb.maxX - stripW; gx += step) {
            for (let gy = pb.minY; gy <= pb.maxY - stripW; gy += step) {
              pushA(gx, gy);
            }
          }
          for (let vi = 0; vi < pc.poly.length; vi++) {
            const [x1, y1] = pc.poly[vi];
            const [x2, y2] = pc.poly[(vi + 1) % pc.poly.length];
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = Math.hypot(dx, dy);
            if (len < 20) continue;
            const nx = dy / len;
            const ny = -dx / len;
            for (const sign of [1, -1]) {
              for (const t of [0, 0.35, 0.65, 1]) {
                const bx = x1 + dx * t + nx * (clr + 1) * sign;
                const by = y1 + dy * t + ny * (clr + 1) * sign;
                pushA(bx, by);
                pushA(bx - stripW, by);
                pushA(bx, by - stripW);
              }
            }
          }
        }
        for (const a of localAdded) {
          pushA(a.x, a.y + a.h + clr);
          pushA(a.x + a.w + clr, a.y);
          pushA(a.x, a.y - stripW - clr);
          pushA(a.x - stripW - clr, a.y);
        }

        let bestPoly: { px: number; py: number; pw: number; ph: number; len: number; horizontal: boolean } | null = null;
        for (const [ax, ay] of anchors) {
          const hLen = maxPolyStripAt(ax, ay, true);
          if (hLen >= minLen && (!bestPoly || hLen > bestPoly.len)) {
            bestPoly = { px: ax, py: ay, pw: hLen, ph: stripW, len: hLen, horizontal: true };
          }
          if (!S.grainLock) {
            const vLen = maxPolyStripAt(ax, ay, false);
            if (vLen >= minLen && (!bestPoly || vLen > bestPoly.len)) {
              bestPoly = { px: ax, py: ay, pw: stripW, ph: vLen, len: vLen, horizontal: false };
            }
          }
        }
        if (!bestPoly) break;
        const pp = makeSparePlaced(bestPoly.px, bestPoly.py, bestPoly.pw, bestPoly.ph, bestPoly.len, stripW, bestPoly.horizontal);
        localPlaced.push(pp);
        localPolyCache.push(null);
        localAdded.push(pp);
        localWidths.add(stripW);
        const ex = Math.max(minX, pp.x - clr);
        const ey = Math.max(minY, pp.y - clr);
        const er = Math.min(maxX, pp.x + pp.w + clr);
        const et = Math.min(maxY, pp.y + pp.h + clr);
        splitFreeRects(freeRects, er - ex, et - ey, { x: ex, y: ey, w: er - ex, h: et - ey }, stripW);
        pruneFreeRects(freeRects, stripW);
      }
    };

    type SpareStrategyMode = "cascade-longest" | "cascade-area" | "bestfit-area" | "bestfit-horiz" | "bestfit-vert";
    const strategies: SpareStrategyMode[] = S.grainLock
      ? ["cascade-longest", "cascade-area", "bestfit-area"]
      : ["cascade-longest", "cascade-area", "bestfit-area", "bestfit-horiz", "bestfit-vert"];

    const runStrategy = (mode: SpareStrategyMode) => {
      const localPlaced = basePlaced.slice();
      const localPolyCache = basePolyCache.slice();
      const localAdded: PlacedPart[] = [];
      const localWidths = new Set<number>();

      const collidesLocal = (px: number, py: number, pw: number, ph: number): boolean => {
        if (px < minX - 1e-3 || py < minY - 1e-3 || px + pw > maxX + 1e-3 || py + ph > maxY + 1e-3) return true;
        const candBox = { x: px, y: py, w: pw, h: ph };
        let candPoly: [number, number][] | null = null;
        for (let i = 0; i < localPlaced.length; i++) {
          const existing = localPlaced[i];
          if (!rectsOverlapWithGap(candBox, existing, clr)) continue;
          const pc = localPolyCache[i];
          if (!pc) return true;
          if (!candPoly) {
            candPoly = [
              [px, py],
              [px + pw, py],
              [px + pw, py + ph],
              [px, py + ph],
            ];
          }
          if (!polygonsClear(candPoly, pc.poly, Math.max(0, clr), undefined, undefined, 0.02)) {
            return true;
          }
        }
        return false;
      };

      const placeRect = (
        fr: FreeRect,
        stripW: number,
        stripLen: number,
        horizontal: boolean,
        count: number,
        freeRects: FreeRect[],
      ): boolean => {
        const pw = horizontal ? stripLen : stripW;
        const ph = horizontal ? stripW : stripLen;
        for (let i = 0; i < count; i++) {
          const px = horizontal ? fr.x : fr.x + i * (stripW + clr);
          const py = horizontal ? fr.y + i * (stripW + clr) : fr.y;
          if (collidesLocal(px, py, pw, ph)) continue;
          const pp = makeSparePlaced(px, py, pw, ph, stripLen, stripW, horizontal);
          localPlaced.push(pp);
          localPolyCache.push(null);
          localAdded.push(pp);
          localWidths.add(stripW);
          const ex = Math.max(minX, pp.x - clr);
          const ey = Math.max(minY, pp.y - clr);
          const er = Math.min(maxX, pp.x + pp.w + clr);
          const et = Math.min(maxY, pp.y + pp.h + clr);
          splitFreeRects(freeRects, er - ex, et - ey, { x: ex, y: ey, w: er - ex, h: et - ey }, smallestW);
          pruneFreeRects(freeRects, smallestW);
          return true;
        }
        return false;
      };

      if (mode === "cascade-longest" || mode === "cascade-area") {
        for (const stripW of widthCascade) {
          if (maxX - minX < stripW || maxY - minY < stripW) continue;
          const freeRects = buildBaseFreeRects(localPlaced, stripW);
          for (let guard = 0; guard < 240 && freeRects.length > 0; guard++) {
            let best: { rect: FreeRect; horizontal: boolean; len: number; count: number; area: number; leftover: number } | null = null;
            for (const fr of freeRects) {
              if (fr.w + 1e-3 < stripW || fr.h + 1e-3 < stripW) continue;
              const checkOrient = (horizontal: boolean) => {
                const along = horizontal ? fr.w : fr.h;
                const across = horizontal ? fr.h : fr.w;
                if (along < minLen || across < stripW) return;
                const len = Math.floor(along);
                const count = Math.max(1, Math.floor((across + clr) / (stripW + clr)));
                const area = count * stripW * len;
                const usedAcross = count * stripW + (count - 1) * clr;
                const leftover = Math.max(0, across - usedAcross);
                if (mode === "cascade-longest") {
                  if (!best || len > best.len || (len === best.len && area > best.area)) {
                    best = { rect: fr, horizontal, len, count, area, leftover };
                  }
                } else {
                  const fullFit = leftover < smallestW ? 1 : 0;
                  const bestFull = best ? (best.leftover < smallestW ? 1 : 0) : -1;
                  if (
                    !best ||
                    area > best.area + 100 ||
                    (Math.abs(area - best.area) <= 100 && fullFit > bestFull) ||
                    (Math.abs(area - best.area) <= 100 && fullFit === bestFull && len > best.len)
                  ) {
                    best = { rect: fr, horizontal, len, count, area, leftover };
                  }
                }
              };
              checkOrient(true);
              if (!S.grainLock) checkOrient(false);
            }
            if (!best) break;
            const chosen = best as { rect: FreeRect; horizontal: boolean; len: number; count: number; area: number; leftover: number };
            if (!placeRect(chosen.rect, stripW, chosen.len, chosen.horizontal, chosen.count, freeRects)) {
              const idx = freeRects.indexOf(chosen.rect);
              if (idx >= 0) freeRects.splice(idx, 1);
            }
          }
          runPolyVoidCarve(localPlaced, localPolyCache, localAdded, localWidths, freeRects, stripW);
          lastFreeRects = freeRects;
        }
      } else {
        // Best-fit width & orientation selection per open pocket:
        // tests every width in [115, 110, 105, 100, 95, 90, 85, 80, 75] and picks full parallel packs
        // that maximize actual filled strip area instead of stranding dead gaps.
        const freeRects = buildBaseFreeRects(localPlaced, smallestW);
        for (let guard = 0; guard < 300 && freeRects.length > 0; guard++) {
          let best: { rect: FreeRect; stripW: number; horizontal: boolean; len: number; count: number; score: number; rawArea: number } | null = null;
          for (const fr of freeRects) {
            if (fr.w + 1e-3 < smallestW || fr.h + 1e-3 < smallestW) continue;
            if (Math.max(fr.w, fr.h) < minLen) continue;
            for (const stripW of widthCascade) {
              const evalOrient = (horizontal: boolean) => {
                const along = horizontal ? fr.w : fr.h;
                const across = horizontal ? fr.h : fr.w;
                if (along < minLen || across < stripW) return;
                const len = Math.floor(along);
                const count = Math.max(1, Math.floor((across + clr) / (stripW + clr)));
                const rawArea = count * stripW * len;
                const usedAcross = count * stripW + (count - 1) * clr;
                const leftover = Math.max(0, across - usedAcross);
                const fillRatio = rawArea / Math.max(1, fr.w * fr.h);
                const orientBonus =
                  mode === "bestfit-horiz" ? (horizontal ? 1.08 : 1) :
                  mode === "bestfit-vert" ? (!horizontal ? 1.08 : 1) : 1;
                const deadWastePenalty = leftover >= 20 && leftover < smallestW ? leftover * len * 0.15 : 0;
                const score = (rawArea * (0.85 + 0.35 * fillRatio) - deadWastePenalty) * orientBonus;
                if (
                  !best ||
                  score > best.score + 50 ||
                  (Math.abs(score - best.score) <= 50 && stripW > best.stripW)
                ) {
                  best = { rect: fr, stripW, horizontal, len, count, score, rawArea };
                }
              };
              evalOrient(true);
              if (!S.grainLock) evalOrient(false);
            }
          }
          if (!best) break;
          const chosen = best as { rect: FreeRect; stripW: number; horizontal: boolean; len: number; count: number; score: number; rawArea: number };
          if (!placeRect(chosen.rect, chosen.stripW, chosen.len, chosen.horizontal, chosen.count, freeRects)) {
            const idx = freeRects.indexOf(chosen.rect);
            if (idx >= 0) freeRects.splice(idx, 1);
          }
        }
        // Cleanup cascade across every allowed width + polygon void carving
        for (const stripW of widthCascade) {
          const cleanFree = buildBaseFreeRects(localPlaced, stripW);
          for (let guard = 0; guard < 120 && cleanFree.length > 0; guard++) {
            let best: { rect: FreeRect; horizontal: boolean; len: number; count: number; area: number } | null = null;
            for (const fr of cleanFree) {
              const check = (horizontal: boolean) => {
                const along = horizontal ? fr.w : fr.h;
                const across = horizontal ? fr.h : fr.w;
                if (along < minLen || across < stripW) return;
                const len = Math.floor(along);
                const count = Math.max(1, Math.floor((across + clr) / (stripW + clr)));
                const area = count * stripW * len;
                if (!best || area > best.area) best = { rect: fr, horizontal, len, count, area };
              };
              check(true);
              if (!S.grainLock) check(false);
            }
            if (!best) break;
            const chosen = best as { rect: FreeRect; horizontal: boolean; len: number; count: number; area: number };
            if (!placeRect(chosen.rect, stripW, chosen.len, chosen.horizontal, chosen.count, cleanFree)) {
              const idx = cleanFree.indexOf(chosen.rect);
              if (idx >= 0) cleanFree.splice(idx, 1);
            }
          }
          runPolyVoidCarve(localPlaced, localPolyCache, localAdded, localWidths, cleanFree, stripW);
          lastFreeRects = cleanFree;
        }
      }

      const totalAddedArea = localAdded.reduce((s, p) => s + p.w * p.h, 0);
      const maxStripLen = localAdded.reduce((m, p) => Math.max(m, Math.max(p.w, p.h)), 0);
      const avgWidth = localAdded.length
        ? localAdded.reduce((s, p) => s + Math.min(p.w, p.h), 0) / localAdded.length
        : 0;
      return {
        placed: localPlaced,
        added: localAdded,
        widths: localWidths,
        freeRects: lastFreeRects,
        totalAddedArea,
        maxStripLen,
        avgWidth,
      };
    };

    const FULL_LENGTH_THRESHOLD = 2200;
    let winner = runStrategy(strategies[0]);
    for (let si = 1; si < strategies.length; si++) {
      const cand = runStrategy(strategies[si]);
      const candHasLong = cand.maxStripLen >= FULL_LENGTH_THRESHOLD;
      const winHasLong = winner.maxStripLen >= FULL_LENGTH_THRESHOLD;
      if (candHasLong && !winHasLong) {
        winner = cand;
        continue;
      }
      if (!candHasLong && winHasLong) {
        // Never chop a continuous full-length (>=2200mm) rail into shorter scraps
        continue;
      }
      if (
        cand.totalAddedArea > winner.totalAddedArea + 100 ||
        (Math.abs(cand.totalAddedArea - winner.totalAddedArea) <= 100 &&
          (cand.avgWidth > winner.avgWidth + 0.5 ||
            (Math.abs(cand.avgWidth - winner.avgWidth) <= 0.5 && cand.added.length < winner.added.length)))
      ) {
        winner = cand;
      }
    }

    added.push(...winner.added);
    allPlaced.length = 0;
    allPlaced.push(...winner.placed);
    winner.widths.forEach((w) => sheetWidthsSet.add(w));
    lastFreeRects = winner.freeRects;

    if (!added.length) return sheet;
    groupSpareCount += added.length;
    const widthsUsed = [...sheetWidthsSet].sort((a, b) => b - a);
    widthsUsed.forEach((w) => groupWidthsSet.add(w));
    const addedArea = added.reduce((sum, p) => sum + p.w * p.h, 0);
    const nextUsedArea = sheet.usedArea + addedArea;
    // Keep the exact same usableSheetSize denominator as standard sheets so adding spare strips
    // always increases reported utilization instead of dropping it by ~1%.
    const usable = usableSheetSize(sheet.sheetW || S.sheetW, sheet.sheetH || S.sheetH, S);
    const usableArea = Math.max(1, usable.width * usable.height);
    const remainingOffcuts = lastFreeRects
      .filter((r) => r.w >= S.minOffcut && r.h >= S.minOffcut)
      .sort((a, b) => b.w * b.h - a.w * a.h)
      .slice(0, 1)
      .map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h }));

    return {
      ...sheet,
      placed: allPlaced,
      usedArea: nextUsedArea,
      util: Math.min(1, nextUsedArea / usableArea),
      offcuts: remainingOffcuts.length ? remainingOffcuts : (sheet.offcuts ?? []).filter((o) => !added.some((a) => rectsOverlapWithGap(o, a, clr))),
      spareKickCount: added.length,
      spareKickWidthMm: widthsUsed[0] ?? widthCascade[0],
      spareKickWidthsUsed: widthsUsed,
    };
  });

  if (!groupSpareCount || nextSheets.length !== group.sheets.length) return group;
  const totalArea = nextSheets.reduce((s, sh) => s + sh.usedArea, 0);
  const totalUsableArea = nextSheets.reduce((s, sh) => {
    const usable = usableSheetSize(sh.sheetW || S.sheetW, sh.sheetH || S.sheetH, S);
    return s + Math.max(1, usable.width * usable.height);
  }, 0);
  const groupWidthsUsed = [...groupWidthsSet].sort((a, b) => b - a);
  return {
    ...group,
    sheets: nextSheets,
    totalArea,
    avgUtil: totalUsableArea > 0 ? Math.min(1, totalArea / totalUsableArea) : group.avgUtil,
    partCount: group.partCount + groupSpareCount,
    spareKickCount: groupSpareCount,
    spareKickWidthMm: groupWidthsUsed[0] ?? widthCascade[0],
    spareKickWidthsUsed: groupWidthsUsed,
  };
}

/** Compute largest remnant rectangle completely disjoint from placed parts inside [minX..maxX] × [minY..maxY]. */
function largestFreeRectInBounds(
  placed: PlacedPart[],
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  minSide: number,
): Offcut | null {
  const w = maxX - minX;
  const h = maxY - minY;
  if (w < minSide || h < minSide) return null;
  const freeRects: FreeRect[] = [{ x: minX, y: minY, w, h }];
  for (const p of placed) {
    splitFreeRects(freeRects, p.w, p.h, { x: p.x, y: p.y, w: p.w, h: p.h }, minSide);
    if (!freeRects.length || freeRects.length > 250) return null;
  }
  return freeRects.reduce<Offcut | null>(
    (best, rect) => (rect.w >= minSide && rect.h >= minSide && (!best || rect.w * rect.h > best.w * best.h) ? { ...rect } : best),
    null,
  );
}

function refreshSheetOffcutsInBounds(
  sheet: Sheet,
  dx: number,
  dy: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  minSide: number,
) {
  const overlapsAnyPlaced = (o: Offcut) =>
    sheet.placed.some(
      (p) => !(o.x + o.w <= p.x + 1e-4 || p.x + p.w <= o.x + 1e-4 || o.y + o.h <= p.y + 1e-4 || p.y + p.h <= o.y + 1e-4),
    );
  const shiftedClipped = sheet.offcuts.flatMap((o) => {
    const left = Math.ceil(Math.max(minX, o.x + dx) * 100 - 1e-6) / 100;
    const bottom = Math.ceil(Math.max(minY, o.y + dy) * 100 - 1e-6) / 100;
    const right = Math.floor(Math.min(maxX, o.x + o.w + dx) * 100 + 1e-6) / 100;
    const top = Math.floor(Math.min(maxY, o.y + o.h + dy) * 100 + 1e-6) / 100;
    const w = Math.round((right - left) * 100) / 100;
    const h = Math.round((top - bottom) * 100) / 100;
    if (w < minSide || h < minSide) return [];
    const cand: Offcut = { x: left, y: bottom, w, h };
    return overlapsAnyPlaced(cand) ? [] : [cand];
  });
  const shiftedArea = shiftedClipped.reduce((m, o) => Math.max(m, o.w * o.h), 0);
  const recomputed = sheet.placed.length <= 40
    ? largestFreeRectInBounds(sheet.placed, minX, minY, maxX, maxY, minSide)
    : null;
  const recomputedArea = recomputed ? recomputed.w * recomputed.h : 0;
  if (recomputed && recomputedArea > shiftedArea) {
    sheet.offcuts = [recomputed];
  } else {
    sheet.offcuts = shiftedClipped;
  }
}

function tryRepackSingleSheetWithEdges(
  sheet: Sheet,
  W: number,
  H: number,
  leftEdge: number,
  rightEdge: number,
  bottomEdge: number,
  topEdge: number,
  S: Settings,
): { placed: PlacedPart[]; offcuts: Offcut[] } | null {
  if (!sheet.placed.length) return null;
  const availW = W - leftEdge - rightEdge;
  const availH = H - bottomEdge - topEdge;
  if (availW <= 1 || availH <= 1) return null;

  const allowRot = !S.grainLock;
  const sheetItems: Item[] = sheet.placed.map((placed) => {
    const solidPlywood = placed.part.material === "plywood" && plyMaterialById(S, placed.part.matId ?? null).solid === true;
    const canRotate = !S.grainLock && !placed.part.grain && (solidPlywood || !placed.part.noRotate);
    return {
      part: placed.part,
      w: placed.w,
      h: placed.h,
      canRotate,
      baseRotated: placed.rotated,
    };
  });

  for (const it of sheetItems) {
    const rotOk = allowRot && it.canRotate && it.h <= availW + 1e-6 && it.w <= availH + 1e-6;
    const straightOk = it.w <= availW + 1e-6 && it.h <= availH + 1e-6;
    if (!straightOk && !rotOk) return null;
  }

  const clr = S.partClearance || S.bitDiameter * 1.05;
  const packW = availW + clr;
  const packH = availH + clr;
  const dx = leftEdge - S.sheetMargin;
  const dy = bottomEdge - S.sheetMargin;

  let best: { placed: PlacedPart[]; offcuts: Offcut[]; maxOffcutArea: number } | null = null;
  const consider = (res: { sheets: Sheet[]; unplaced: Item[]; freeFinal?: FreeRect[][] }) => {
    if (res.unplaced.length > 0 || res.sheets.length !== 1) return;
    attachLargestOffcut(res.sheets, res.freeFinal, availW, availH, S.minOffcut);
    trimOffcutsToUsableSheet(res.sheets, availW, availH, S.minOffcut);
    if (!layoutIsValid(res.sheets, availW, availH)) return;
    const cand = res.sheets[0];
    if (!cand || cand.placed.length !== sheetItems.length) return;
    const maxArea = cand.offcuts.reduce((m, o) => Math.max(m, o.w * o.h), 0);
    if (!best || maxArea > best.maxOffcutArea) {
      best = {
        placed: cand.placed.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
        offcuts: cand.offcuts.map((o) => ({ ...o, x: o.x + dx, y: o.y + dy })),
        maxOffcutArea: maxArea,
      };
    }
  };

  const smartRotOpts = allowRot ? [false, true] : [false];
  for (const rf of smartRotOpts) {
    for (const sort of CORE_MR_SORTS) {
      for (const heur of SMART_HEUR) {
        consider(maxRectsPack(sheetItems, packW, packH, sort, heur, allowRot, clr, 1, S.minOffcut, 0, 20, { sheetFirst: true, rotFirst: rf }));
      }
    }
  }
  for (const sort of MR_SORTS) {
    for (const sp of GUILLOTINE_SPLITS) {
      consider(guillotinePack(sheetItems, packW, packH, sort, sp, allowRot, clr, 1, S.minOffcut));
    }
  }
  if (!best) {
    for (const heur of REMNANT_HEURISTICS) {
      for (let seed = 1; seed <= 16; seed++) {
        consider(maxRectsPack(sheetItems, packW, packH, "area_desc", heur, allowRot, clr, 1, S.minOffcut, seed, 10));
        if (best) break;
      }
      if (best) break;
    }
  }
  return best;
}

export interface SheetShiftSlack {
  minEdge: number;
  minLeft: number;
  minRight: number;
  minBottom: number;
  minTop: number;
  slackRight: number;
  slackTop: number;
  canShiftX10: boolean;
  canShiftY10: boolean;
  canShiftBoth10: boolean;
}

/** Measures real physical clearance and remaining +10mm X/Y shift headroom on a nested sheet. */
export function computeSheetShiftSlack(sheet: Sheet, S: Settings): SheetShiftSlack {
  const W = sheet.sheetW || S.sheetW;
  const H = sheet.sheetH || S.sheetH;
  const cutParams = resolveSheetCutParams(sheet, S);
  const bitSafe =
    typeof cutParams.bitMm === "number" && Number.isFinite(cutParams.bitMm) && cutParams.bitMm > 0
      ? Number((cutParams.bitMm + 0.01).toFixed(2))
      : 0;
  const minEdge = sheet.minSheetMarginFallback
    ? Math.max(NEST_MIN_EDGE_MARGIN_MM, cutParams.marginMm)
    : Math.max(NEST_OTHER_EDGE_CLEARANCE, cutParams.marginMm, bitSafe);
  if (!sheet.placed.length) {
    return {
      minEdge,
      minLeft: W,
      minRight: W,
      minBottom: H,
      minTop: H,
      slackRight: Math.max(0, W - 2 * minEdge),
      slackTop: Math.max(0, H - 2 * minEdge),
      canShiftX10: W - 2 * minEdge >= NEST_SHIFT_HEADROOM_MM,
      canShiftY10: H - 2 * minEdge >= NEST_SHIFT_HEADROOM_MM,
      canShiftBoth10: W - 2 * minEdge >= NEST_SHIFT_HEADROOM_MM && H - 2 * minEdge >= NEST_SHIFT_HEADROOM_MM,
    };
  }
  const margin = S.sheetMargin ?? 0;
  let minLeft = Infinity;
  let minBottom = Infinity;
  let maxRight = -Infinity;
  let maxTop = -Infinity;
  for (const p of sheet.placed) {
    const l = margin + p.x;
    const b = margin + p.y;
    const r = l + p.w;
    const t = b + p.h;
    if (l < minLeft) minLeft = l;
    if (b < minBottom) minBottom = b;
    if (r > maxRight) maxRight = r;
    if (t > maxTop) maxTop = t;
  }
  const minRight = Math.round((W - maxRight) * 100) / 100;
  const minTop = Math.round((H - maxTop) * 100) / 100;
  const slackRight = Math.max(0, Math.floor((W - minEdge - maxRight) * 100) / 100);
  const slackTop = Math.max(0, Math.floor((H - minEdge - maxTop) * 100) / 100);
  const canShiftX10 = slackRight + 1e-4 >= NEST_SHIFT_HEADROOM_MM;
  const canShiftY10 = slackTop + 1e-4 >= NEST_SHIFT_HEADROOM_MM;
  return {
    minEdge,
    minLeft: Math.round(minLeft * 100) / 100,
    minRight,
    minBottom: Math.round(minBottom * 100) / 100,
    minTop,
    slackRight,
    slackTop,
    canShiftX10,
    canShiftY10,
    canShiftBoth10: canShiftX10 && canShiftY10,
  };
}

/** Computes a clamped +dx / +dy whole-sheet shift guaranteed never to exceed safe cut-bit margins. */
export function computeSafeWholeSheetShift(
  sheet: Sheet,
  S: Settings,
  reqDx = NEST_SHIFT_HEADROOM_MM,
  reqDy = NEST_SHIFT_HEADROOM_MM,
): { dx: number; dy: number; slack: SheetShiftSlack } {
  const slack = computeSheetShiftSlack(sheet, S);
  const dx = reqDx > 0 ? Math.max(0, Math.min(reqDx, slack.slackRight)) : 0;
  const dy = reqDy > 0 ? Math.max(0, Math.min(reqDy, slack.slackTop)) : 0;
  return {
    dx: Math.floor(dx * 100) / 100,
    dy: Math.floor(dy * 100) / 100,
    slack,
  };
}

/**
 * Per-sheet adaptive offset & +10mm shift-headroom cascade (never adds a new sheet):
 * 1. Both X & Y: 10mm Bottom/Left AND >= minEdge + 10mm Top/Right (full +10mm shift room in both X and Y).
 * 2. X only: 10mm Left AND >= minEdge + 10mm Right, tight minEdge on Y.
 * 3. Y only: 10mm Bottom AND >= minEdge + 10mm Top, tight minEdge on X.
 * 4. Tight fit: >= 10mm Bottom/Left if possible, otherwise exact minEdge (bit Ø + 0.01mm) on all edges.
 */
function optimizeSheetBottomLeftMargin(sheet: Sheet, S: Settings) {
  if (!sheet.placed.length || sheet.tightMarginBack) return;
  const W = sheet.sheetW || S.sheetW;
  const H = sheet.sheetH || S.sheetH;
  const bitSafe =
    typeof S.bitDiameter === "number" && Number.isFinite(S.bitDiameter) && S.bitDiameter > 0
      ? Number((S.bitDiameter + 0.01).toFixed(2))
      : 0;
  const minEdge = effectiveMinEdgeForSheet(sheet, S.sheetMargin, bitSafe);
  const targetEdge = Math.max(NEST_BOTTOM_LEFT_TARGET_MARGIN, minEdge);
  const shiftFarEdge = Number((minEdge + NEST_SHIFT_HEADROOM_MM).toFixed(2));
  const minBoundX = minEdge - S.sheetMargin;
  const minBoundY = minEdge - S.sheetMargin;
  const maxBoundX = W - minEdge - S.sheetMargin;
  const maxBoundY = H - minEdge - S.sheetMargin;
  const targetX = targetEdge - S.sheetMargin;
  const targetY = targetEdge - S.sheetMargin;
  const maxShiftBoundX = W - shiftFarEdge - S.sheetMargin;
  const maxShiftBoundY = H - shiftFarEdge - S.sheetMargin;
  const EPS = 1e-4;

  const shiftInPlace = (dx: number, dy: number) => {
    if (Math.abs(dx) <= 1e-6 && Math.abs(dy) <= 1e-6) return;
    sheet.placed = sheet.placed.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }));
    refreshSheetOffcutsInBounds(sheet, dx, dy, minBoundX, minBoundY, maxBoundX, maxBoundY, S.minOffcut);
  };

  let curMinX = Infinity;
  let curMaxX = -Infinity;
  let curMinY = Infinity;
  let curMaxY = -Infinity;
  for (const p of sheet.placed) {
    if (p.x < curMinX) curMinX = p.x;
    if (p.x + p.w > curMaxX) curMaxX = p.x + p.w;
    if (p.y < curMinY) curMinY = p.y;
    if (p.y + p.h > curMaxY) curMaxY = p.y + p.h;
  }

  const needDx = Math.max(0, targetX - curMinX);
  const needDy = Math.max(0, targetY - curMinY);
  const slackX = Math.max(0, maxBoundX - curMaxX);
  const slackY = Math.max(0, maxBoundY - curMaxY);

  // 1a. Direct shift achieves 10mm Bottom/Left AND leaves >= minEdge + 10mm on Top & Right
  if (
    needDx <= slackX + EPS &&
    needDy <= slackY + EPS &&
    curMaxX + Math.min(needDx, slackX) <= maxShiftBoundX + EPS &&
    curMaxY + Math.min(needDy, slackY) <= maxShiftBoundY + EPS
  ) {
    shiftInPlace(Math.min(needDx, slackX), Math.min(needDy, slackY));
    return;
  }

  // 1b. Single-sheet repack reserving BOTH +10mm shift headroom on X and Y
  const repackedHeadroomBoth = tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, shiftFarEdge, targetEdge, shiftFarEdge, S);
  if (repackedHeadroomBoth) {
    sheet.placed = repackedHeadroomBoth.placed;
    sheet.offcuts = repackedHeadroomBoth.offcuts;
    refreshSheetOffcutsInBounds(sheet, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S.minOffcut);
    return;
  }

  // 2. Try X-axis +10mm shift headroom (prefer keeping 10mm Bottom origin if it fits, else tight minEdge on Y)
  const repackedHeadroomX =
    tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, shiftFarEdge, targetEdge, minEdge, S) ??
    tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, shiftFarEdge, minEdge, minEdge, S);
  if (repackedHeadroomX) {
    sheet.placed = repackedHeadroomX.placed;
    sheet.offcuts = repackedHeadroomX.offcuts;
    refreshSheetOffcutsInBounds(sheet, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S.minOffcut);
    return;
  }

  // 3. Try Y-axis +10mm shift headroom (prefer keeping 10mm Left origin if it fits, else tight minEdge on X)
  const repackedHeadroomY =
    tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, minEdge, targetEdge, shiftFarEdge, S) ??
    tryRepackSingleSheetWithEdges(sheet, W, H, minEdge, minEdge, targetEdge, shiftFarEdge, S);
  if (repackedHeadroomY) {
    sheet.placed = repackedHeadroomY.placed;
    sheet.offcuts = repackedHeadroomY.offcuts;
    refreshSheetOffcutsInBounds(sheet, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S.minOffcut);
    return;
  }

  // 4. Tight sheet fallback: never add a sheet; achieve 10mm Bottom/Left if slack allows, else exact minEdge (4.01 / 6.01mm)
  if (needDx <= slackX + EPS && needDy <= slackY + EPS) {
    shiftInPlace(Math.min(needDx, slackX), Math.min(needDy, slackY));
    return;
  }

  const repackedTightBoth = tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, minEdge, targetEdge, minEdge, S);
  if (repackedTightBoth) {
    sheet.placed = repackedTightBoth.placed;
    sheet.offcuts = repackedTightBoth.offcuts;
    refreshSheetOffcutsInBounds(sheet, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S.minOffcut);
    return;
  }

  if (needDx > slackX + EPS && needDy > slackY + EPS) {
    const repackedX = tryRepackSingleSheetWithEdges(sheet, W, H, targetEdge, minEdge, minEdge, minEdge, S);
    const repackedY = tryRepackSingleSheetWithEdges(sheet, W, H, minEdge, minEdge, targetEdge, minEdge, S);
    const chosen = repackedY ?? repackedX;
    if (chosen) {
      sheet.placed = chosen.placed;
      sheet.offcuts = chosen.offcuts;
      refreshSheetOffcutsInBounds(sheet, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S.minOffcut);
      curMinX = Math.min(...sheet.placed.map((p) => p.x));
      curMaxX = Math.max(...sheet.placed.map((p) => p.x + p.w));
      curMinY = Math.min(...sheet.placed.map((p) => p.y));
      curMaxY = Math.max(...sheet.placed.map((p) => p.y + p.h));
      const remDx = Math.min(Math.max(0, targetX - curMinX), Math.max(0, maxBoundX - curMaxX));
      const remDy = Math.min(Math.max(0, targetY - curMinY), Math.max(0, maxBoundY - curMaxY));
      shiftInPlace(remDx, remDy);
      return;
    }
  }

  shiftInPlace(Math.min(needDx, slackX), Math.min(needDy, slackY));
}

function optimizeSheetsBottomLeft(sheets: Sheet[], S: Settings) {
  sheets.forEach((sheet) => optimizeSheetBottomLeftMargin(sheet, S));
}

function optimizeGroupPolygonInterlock(group: NestGroup, S: Settings) {
  if (!group.sheets.length) return;
  const hasPoly = group.sheets.some((s) => s.placed.some((p) => isNonRectPolygonPart(p.part)));
  if (!hasPoly) return;

  const baseMargin = Math.max(0, S.sheetMargin ?? 0);
  const clr = Math.max(0, S.partClearance || S.bitDiameter * 1.05);
  const allowRot = !S.grainLock;
  const canRotatePart = (part: Part): boolean => {
    const solidPlywood = part.material === "plywood" && plyMaterialById(S, part.matId ?? null).solid === true;
    return !S.grainLock && !part.grain && (solidPlywood || S.ignoreNoRotate === true || !part.noRotate);
  };

  const sampleSheet = group.sheets[0];
  const W = sampleSheet.sheetW || S.sheetW;
  const H = sampleSheet.sheetH || S.sheetH;
  const cutParams = resolveSheetCutParams(sampleSheet, S);
  const bitSafe =
    typeof cutParams.bitMm === "number" && Number.isFinite(cutParams.bitMm) && cutParams.bitMm > 0
      ? Number((cutParams.bitMm + 0.01).toFixed(2))
      : 0;
  const minEdge = effectiveMinEdgeForSheet(sampleSheet, cutParams.marginMm, bitSafe);
  const minBoundX = minEdge - baseMargin;
  const minBoundY = minEdge - baseMargin;
  const maxBoundX = W - minEdge - baseMargin;
  const maxBoundY = H - minEdge - baseMargin;

  const hasValidOriginal = verifySheetsPolygonClear(group.sheets, minBoundX, minBoundY, maxBoundX, maxBoundY, clr, 0.05);
  let changed = false;
  // Pass 1: pull parts from trailing sheets into real polygon voids on earlier sheets
  if (group.sheets.length >= 2) {
    const compacted = compactSheetsWithPolygonInterlock(
      group.sheets,
      minBoundX,
      minBoundY,
      maxBoundX,
      maxBoundY,
      clr,
      allowRot,
      canRotatePart,
    );
    if (
      compacted.changed &&
      compacted.sheets.length <= group.sheets.length &&
      verifySheetsPolygonClear(compacted.sheets, minBoundX, minBoundY, maxBoundX, maxBoundY, clr, 0.03)
    ) {
      group.sheets = compacted.sheets;
      changed = true;
    }
  }

  // Pass 2: fresh true polygon-first constructive repack (runs for ALL part counts)
  const repacked = repackGroupWithPolygons(
    group.sheets,
    minBoundX,
    minBoundY,
    maxBoundX,
    maxBoundY,
    clr,
    allowRot,
    canRotatePart,
    { allowExtraSheetsIfInvalid: !hasValidOriginal },
  );
  if (
    repacked &&
    repacked.length > 0 &&
    repacked.length <= group.sheets.length &&
    verifySheetsPolygonClear(repacked, minBoundX, minBoundY, maxBoundX, maxBoundY, clr, 0.03)
  ) {
    group.sheets = repacked;
    changed = true;
  } else if (!hasValidOriginal && repacked && repacked.length > 0) {
    // Only substitute if original had an overlap and repacked passes strictly
    if (verifySheetsPolygonClear(repacked, minBoundX, minBoundY, maxBoundX, maxBoundY, clr, 0.05)) {
      group.sheets = repacked;
      changed = true;
    }
  }

  if (changed) {
    group.sheets.forEach((s, idx) => {
      s.index = idx;
      s.usedArea = s.placed.reduce((sum, p) => sum + partRealArea(p.part), 0);
      const usable = usableSheetSize(s.sheetW || S.sheetW, s.sheetH || S.sheetH, S);
      const sheetArea = Math.max(1, usable.width * usable.height);
      s.util = Math.min(1, s.usedArea / sheetArea);
      refreshSheetOffcutsInBounds(s, 0, 0, minBoundX, minBoundY, maxBoundX, maxBoundY, S.minOffcut);
    });
    group.avgUtil = group.sheets.reduce((sum, s) => sum + s.util, 0) / Math.max(1, group.sheets.length);
    if (!group.strategy.includes("poly")) {
      group.strategy = `${group.strategy} + poly-interlock`;
    }
  }
}

/**
 * Determines whether a sheet is "full" (and therefore should be centered with
 * equal left/right and bottom/top gaps) vs "partial" (kept bottom-left for offcuts).
 */
export function isFullSheetForCentering(
  sheet: Sheet,
  sheetIndex: number,
  totalSheets: number,
  S: Settings,
): boolean {
  if (!sheet.placed.length) return false;
  if (totalSheets > 1 && sheetIndex < totalSheets - 1) return true;
  const W = sheet.sheetW || S.sheetW;
  const H = sheet.sheetH || S.sheetH;
  const cutParams = resolveSheetCutParams(sheet, S);
  const bitSafe =
    typeof cutParams.bitMm === "number" && Number.isFinite(cutParams.bitMm) && cutParams.bitMm > 0
      ? Number((cutParams.bitMm + 0.01).toFixed(2))
      : 0;
  const minEdge = effectiveMinEdgeForSheet(sheet, cutParams.marginMm, bitSafe);
  const usableArea = Math.max(1, (W - 2 * minEdge) * (H - 2 * minEdge));
  const usedRealArea = sheet.placed.reduce((sum, p) => sum + partRealArea(p.part), 0);
  const utilRatio = usedRealArea / usableArea;
  const maxOffcutArea = (sheet.offcuts ?? []).reduce((m, o) => Math.max(m, o.w * o.h), 0);
  const offcutRatio = maxOffcutArea / Math.max(1, W * H);
  return utilRatio >= 0.65 || offcutRatio < 0.25;
}

/**
 * Rigidly centers a full sheet's part cluster so left≈right and bottom≈top outer
 * margins are as equal as possible without changing part spacing or sheet count.
 */
export const ALIGN_TOTAL_MARGIN_THRESHOLD_MM = 65;
export const ALIGN_ORIGIN_MARGIN_MM = 10;
export const CENTER_MAX_LR_MARGIN_MM = ALIGN_TOTAL_MARGIN_THRESHOLD_MM / 2;

/**
 * Post-nest alignment across ALL materials and EVERY sheet (including partial/last sheets):
 * Evaluated independently on X (left/right) and Y (bottom/top):
 *  · If total margin (left + right, or bottom + top) > 65 mm -> place origin-side margin at 10 mm
 *    (clamped to safe minEdge bounds) so the large remnant stays together on the right/top.
 *  · If total margin <= 65 mm -> center evenly so left = right (or bottom = top).
 */
export function alignSheetsAfterNest(sheets: Sheet[], S: Settings) {
  for (let i = 0; i < sheets.length; i++) {
    const sheet = sheets[i];
    if (!sheet.placed.length) continue;
    // Keep tight T1 Ø3mm veneer back sheets pinned exactly at their 0.5mm X/Y margins.
    if (sheet.zeroMarginBackPair && sheet.recommendedCutBitMm === 3) continue;
    const W = sheet.sheetW || S.sheetW;
    const H = sheet.sheetH || S.sheetH;
    const baseMargin = S.sheetMargin ?? 0;
    const cutParams = resolveSheetCutParams(sheet, S);
    const bitSafe =
      typeof cutParams.bitMm === "number" && Number.isFinite(cutParams.bitMm) && cutParams.bitMm > 0
        ? Number((cutParams.bitMm + 0.01).toFixed(2))
        : 0;
    const minEdge = effectiveMinEdgeForSheet(sheet, cutParams.marginMm, bitSafe);
    const minBoundX = minEdge - baseMargin;
    const minBoundY = minEdge - baseMargin;
    const maxBoundX = W - minEdge - baseMargin;
    const maxBoundY = H - minEdge - baseMargin;

    const rb = realSheetBounds(sheet);
    const curMinX = baseMargin + rb.minX;
    const curMaxX = baseMargin + rb.maxX;
    const curMinY = baseMargin + rb.minY;
    const curMaxY = baseMargin + rb.maxY;
    const totalMarginX = W - (curMaxX - curMinX);
    const totalMarginY = H - (curMaxY - curMinY);

    const minAllowedDx = minEdge - curMinX;
    const maxAllowedDx = (W - minEdge) - curMaxX;
    const minAllowedDy = minEdge - curMinY;
    const maxAllowedDy = (H - minEdge) - curMaxY;

    let dx = 0;
    if (minAllowedDx <= maxAllowedDx) {
      const desiredDx = totalMarginX > ALIGN_TOTAL_MARGIN_THRESHOLD_MM + 1e-6
        ? ALIGN_ORIGIN_MARGIN_MM - curMinX
        : (W - (curMinX + curMaxX)) / 2;
      dx = Math.max(minAllowedDx, Math.min(maxAllowedDx, Math.round(desiredDx * 100) / 100));
    }

    let dy = 0;
    if (minAllowedDy <= maxAllowedDy) {
      const desiredDy = totalMarginY > ALIGN_TOTAL_MARGIN_THRESHOLD_MM + 1e-6
        ? ALIGN_ORIGIN_MARGIN_MM - curMinY
        : (H - (curMinY + curMaxY)) / 2;
      dy = Math.max(minAllowedDy, Math.min(maxAllowedDy, Math.round(desiredDy * 100) / 100));
    }

    if (Math.abs(dx) <= 1e-6 && Math.abs(dy) <= 1e-6) continue;
    sheet.placed = sheet.placed.map((p) => ({
      ...p,
      x: Math.round((p.x + dx) * 100) / 100,
      y: Math.round((p.y + dy) * 100) / 100,
    }));
    refreshSheetOffcutsInBounds(sheet, dx, dy, minBoundX, minBoundY, maxBoundX, maxBoundY, S.minOffcut);
  }
}

/* ---- Mohammad clamp-hole auto-fit pass (zero extra sheets) ---- */

const QARNAWI_CLAMP_EDGE_CLEARANCE_MM = 10;
// Minimum 12.5mm from hole center to nearest part edge (7.5mm from Ø10mm marker edge).
const QARNAWI_CLAMP_PART_GAP_MM = 7.5;
const QARNAWI_CLAMP_MIN_SPACING_MM = 30;
const QARNAWI_CLAMP_MIN_BAND_MM = QARNAWI_CLAMP_EDGE_CLEARANCE_MM + ATC_CLAMP_HOLE_DIAMETER + QARNAWI_CLAMP_PART_GAP_MM; // 27.5mm
const QARNAWI_CLAMP_TARGET_LEFT_BAND_MM = 30; // Preferred 30mm left-edge band (27.5mm minimum fallback)

function hasQarnawiClampPilotToolInSettings(S: Settings): boolean {
  const profile = getActiveProfileFromSettings(S);
  if (!profile || !isQarnawiProfile(profile)) return false;
  return profile.tools.some(
    (t) =>
      t.enabled &&
      (t.kind === "router" || t.kind === "drill") &&
      Math.abs(t.diameter - QARNAWI_CLAMP_PILOT_DIAMETER) <= 0.15,
  );
}

function defaultClampLastPartOrder(placed: PlacedPart[], margin: number): number[] {
  if (!placed.length) return [];
  const items = placed.map((p, index) => ({
    index,
    partNumber: p.part.partNumber,
    originDistance: Math.hypot(p.x + margin, p.y + margin),
    area: p.w * p.h,
    x: p.x,
    y: p.y,
  }));
  if (items.some((item) => Number.isFinite(item.partNumber))) {
    return items
      .sort((a, b) => {
        const aNum = Number.isFinite(a.partNumber) ? a.partNumber! : Number.POSITIVE_INFINITY;
        const bNum = Number.isFinite(b.partNumber) ? b.partNumber! : Number.POSITIVE_INFINITY;
        return aNum - bNum || a.index - b.index;
      })
      .map((item) => item.index);
  }
  return items
    .sort((a, b) =>
      b.originDistance - a.originDistance ||
      a.area - b.area ||
      b.y - a.y || b.x - a.x || a.index - b.index,
    )
    .map((item) => item.index);
}

function canFitClampSide(
  placed: PlacedPart[],
  sheetW: number,
  sheetH: number,
  margin: number,
  dx: number,
  dy: number,
  lastIdx: number,
  side: "bottom" | "left",
): boolean {
  const last = placed[lastIdx];
  if (!last) return false;
  const markerRadius = ATC_CLAMP_HOLE_DIAMETER / 2;
  const edgeSafe = markerRadius + QARNAWI_CLAMP_EDGE_CLEARANCE_MM;
  const minDist = markerRadius + QARNAWI_CLAMP_PART_GAP_MM;
  const lastLeft = last.x + dx + margin;
  const lastBottom = last.y + dy + margin;

  const isFree = (cx: number, cy: number, chosen: Array<[number, number]>): boolean => {
    if (cx < edgeSafe || cx > sheetW - edgeSafe || cy < edgeSafe || cy > sheetH - edgeSafe) return false;
    if (chosen.some(([hx, hy]) => Math.hypot(hx - cx, hy - cy) < QARNAWI_CLAMP_MIN_SPACING_MM)) return false;
    const partClear = placed.every((p) => {
      const pL = p.x + dx + margin;
      const pR = pL + p.w;
      const pB = p.y + dy + margin;
      const pT = pB + p.h;
      const ddx = Math.max(pL - cx, 0, cx - pR);
      const ddy = Math.max(pB - cy, 0, cy - pT);
      return Math.hypot(ddx, ddy) >= minDist;
    });
    if (!partClear) return false;
    // Direct corridor check: no other part may sit between the clamp hole and the guarded edge of `last`.
    return placed.every((p, idx) => {
      if (idx === lastIdx) return true;
      const pL = p.x + dx + margin;
      const pR = pL + p.w;
      const pB = p.y + dy + margin;
      const pT = pB + p.h;
      if (side === "bottom") {
        const cLeft = cx - markerRadius;
        const cRight = cx + markerRadius;
        const cBottom = cy + markerRadius;
        const cTop = lastBottom;
        if (cTop <= cBottom) return true;
        return !(pR > cLeft + 1e-4 && pL < cRight - 1e-4 && pT > cBottom + 1e-4 && pB < cTop - 1e-4);
      }
      const cLeft = cx + markerRadius;
      const cRight = lastLeft;
      const cBottom = cy - markerRadius;
      const cTop = cy + markerRadius;
      if (cRight <= cLeft) return true;
      return !(pR > cLeft + 1e-4 && pL < cRight - 1e-4 && pT > cBottom + 1e-4 && pB < cTop - 1e-4);
    });
  };

  const buildCentered = (lo: number, hi: number): number[] => {
    const out: number[] = [];
    const push = (val: number) => {
      const rounded = Math.round(val * 100) / 100;
      if (rounded >= lo - 1e-6 && rounded <= hi + 1e-6 && !out.some((c) => Math.abs(c - rounded) < 0.5)) {
        out.push(Math.max(lo, Math.min(hi, rounded)));
      }
    };
    const mid = (lo + hi) / 2;
    const maxOff = (hi - lo) / 2;
    push(mid);
    for (let off = 2; off <= maxOff; off += 2) {
      push(mid - off);
      push(mid + off);
    }
    push(lo);
    push(hi);
    return out;
  };

  const left = lastLeft;
  const right = left + last.w;
  const bottomY = lastBottom;
  const topY = bottomY + last.h;

  if (side === "bottom") {
    const maxY = Math.min(sheetH - edgeSafe, bottomY - minDist);
    if (maxY < edgeSafe) return false;
    const targetCount = last.w >= 260 ? 3 : 2;
    const fracs = targetCount === 3 ? [0.2, 0.5, 0.8] : [0.3, 0.7];
    const minX = Math.max(edgeSafe, left + markerRadius);
    const maxX = Math.min(sheetW - edgeSafe, right - markerRadius);
    if (maxX < minX) return false;

    const minNeeded = Math.min(2, targetCount);
    const yCands = buildCentered(edgeSafe, maxY);
    for (const y of yCands) {
      const chosen: Array<[number, number]> = [];
      for (const f of fracs) {
        const ideal = Math.max(minX, Math.min(maxX, left + last.w * f));
        for (const ox of [0, -10, 10, -20, 20, -35, 35, -50, 50]) {
          const cx = Math.round((ideal + ox) * 100) / 100;
          if (cx < minX || cx > maxX) continue;
          if (isFree(cx, y, chosen)) {
            chosen.push([cx, y]);
            break;
          }
        }
      }
      if (chosen.length >= targetCount) return true;
    }
    for (const y of yCands) {
      const chosen: Array<[number, number]> = [];
      const fallbackFracs = targetCount === 3 ? [0.3, 0.7, 0.5, 0.15, 0.85] : [0.3, 0.7, 0.5];
      for (const f of fallbackFracs) {
        const cx = Math.round(Math.max(minX, Math.min(maxX, left + last.w * f)) * 100) / 100;
        if (isFree(cx, y, chosen)) {
          chosen.push([cx, y]);
          if (chosen.length >= minNeeded) return true;
        }
      }
    }
    return false;
  }

  // Left side vertical column
  const maxX = Math.min(sheetW - edgeSafe, left - minDist);
  if (maxX < edgeSafe) return false;
  const targetCount = last.h >= 260 ? 3 : 2;
  const fracs = targetCount === 3 ? [0.2, 0.5, 0.8] : [0.3, 0.7];
  const minY = Math.max(edgeSafe, bottomY + markerRadius);
  const maxY = Math.min(sheetH - edgeSafe, topY - markerRadius);
  if (maxY < minY) return false;

  const minNeeded = Math.min(2, targetCount);
  const xCands = buildCentered(edgeSafe, maxX);
  for (const x of xCands) {
    const chosen: Array<[number, number]> = [];
    for (const f of fracs) {
      const ideal = Math.max(minY, Math.min(maxY, bottomY + last.h * f));
      for (const oy of [0, -10, 10, -20, 20, -35, 35, -50, 50]) {
        const cy = Math.round((ideal + oy) * 100) / 100;
        if (cy < minY || cy > maxY) continue;
        if (isFree(x, cy, chosen)) {
          chosen.push([x, cy]);
          break;
        }
      }
    }
    if (chosen.length >= targetCount) return true;
  }
  for (const x of xCands) {
    const chosen: Array<[number, number]> = [];
    const fallbackFracs = targetCount === 3 ? [0.3, 0.7, 0.5, 0.15, 0.85] : [0.3, 0.7, 0.5];
    for (const f of fallbackFracs) {
      const cy = Math.round(Math.max(minY, Math.min(maxY, bottomY + last.h * f)) * 100) / 100;
      if (isFree(x, cy, chosen)) {
        chosen.push([x, cy]);
        if (chosen.length >= minNeeded) return true;
      }
    }
  }
  return false;
}

function allPairsMaintainGap(placed: PlacedPart[], minGap: number, movedIndices?: Set<number>): boolean {
  const req = Math.max(0, minGap - 0.01);
  for (let i = 0; i < placed.length; i++) {
    const a = placed[i];
    for (let j = i + 1; j < placed.length; j++) {
      if (movedIndices && !movedIndices.has(i) && !movedIndices.has(j)) continue;
      const b = placed[j];
      const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
      const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
      const overlapX = gapX < -1e-4;
      const overlapY = gapY < -1e-4;
      if (overlapX && overlapY) return false;
      const dist = Math.hypot(Math.max(0, gapX), Math.max(0, gapY));
      if (dist < req) return false;
    }
  }
  return true;
}

function measureDirectLeftGap(placed: PlacedPart[], margin: number, targetIdx: number, minGap: number): number {
  const target = placed[targetIdx];
  if (!target) return 0;
  const targetLeft = target.x + margin;
  let nearestLeftRightEdge = 0;
  for (let i = 0; i < placed.length; i++) {
    if (i === targetIdx) continue;
    const p = placed[i];
    const pRight = p.x + p.w + margin;
    if (pRight > targetLeft + 0.05) continue;
    const overlapsY = p.y < target.y + target.h + minGap - 0.05 && p.y + p.h > target.y - minGap + 0.05;
    if (overlapsY && pRight > nearestLeftRightEdge) {
      nearestLeftRightEdge = pRight;
    }
  }
  return Math.max(0, targetLeft - nearestLeftRightEdge);
}

/**
 * Slides `targetIdx` and only the vertically overlapping neighbors blocking it to the right
 * to open a left-edge clamp band (30mm target, 25mm minimum fallback). Unrelated parts stay put.
 */
function tryLocalClusterRightShift(
  placed: PlacedPart[],
  sheetW: number,
  sheetH: number,
  margin: number,
  rightEdgeFloor: number,
  minGap: number,
  targetIdx: number,
): { placed: PlacedPart[]; shift: number; bandMm: number } | null {
  const target = placed[targetIdx];
  if (!target) return null;
  const currentLeftGap = measureDirectLeftGap(placed, margin, targetIdx, minGap);
  const tryBands: number[] = [];
  for (let b = QARNAWI_CLAMP_TARGET_LEFT_BAND_MM; b > QARNAWI_CLAMP_MIN_BAND_MM + 0.01; b -= 1) {
    tryBands.push(b);
  }
  tryBands.push(QARNAWI_CLAMP_MIN_BAND_MM);
  const maxRightCoord = sheetW - rightEdgeFloor;

  for (const band of tryBands) {
    const rawShift = band - currentLeftGap;
    const shift = Math.max(0, Math.ceil(rawShift * 100) / 100);
    if (shift <= 0.01) {
      if (canFitClampSide(placed, sheetW, sheetH, margin, 0, 0, targetIdx, "left")) {
        return { placed, shift: 0, bandMm: band };
      }
      continue;
    }

    // Transitive push cluster strictly in +X for neighbors that would be encroached on by `shift`.
    const cluster = new Set<number>([targetIdx]);
    let changed = true;
    let outOfBounds = false;
    while (changed && !outOfBounds) {
      changed = false;
      for (const u of cluster) {
        const pu = placed[u];
        if (pu.x + pu.w + shift + margin > maxRightCoord + 1e-4) {
          outOfBounds = true;
          break;
        }
        const newRightU = pu.x + pu.w + shift;
        for (let v = 0; v < placed.length; v++) {
          if (cluster.has(v)) continue;
          const pv = placed[v];
          if (pv.x < pu.x + pu.w - 0.05) continue;
          const overlapsY = pv.y < pu.y + pu.h + minGap - 0.05 && pv.y + pv.h > pu.y - minGap + 0.05;
          if (!overlapsY) continue;
          if (pv.x - newRightU < minGap - 0.01) {
            cluster.add(v);
            changed = true;
          }
        }
      }
    }
    if (outOfBounds) continue;

    const nextPlaced = placed.map((p, idx) =>
      cluster.has(idx) ? { ...p, x: roundMm2(p.x + shift) } : p,
    );
    if (nextPlaced.some((p) => p.x + p.w + margin > maxRightCoord + 1e-4)) continue;
    if (!allPairsMaintainGap(nextPlaced, minGap, cluster)) continue;
    if (canFitClampSide(nextPlaced, sheetW, sheetH, margin, 0, 0, targetIdx, "left")) {
      return { placed: nextPlaced, shift, bandMm: band };
    }
  }
  return null;
}

/**
 * Generates collision- and clearance-safe vertical swaps between `targetIdx`
 * and directly adjacent parts above or below it (even if heights differ).
 */
function generateVerticalSwaps(
  placed: PlacedPart[],
  sheetW: number,
  sheetH: number,
  margin: number,
  minEdgeTopBottom: number,
  minGap: number,
  targetIdx: number,
): PlacedPart[][] {
  const target = placed[targetIdx];
  if (!target) return [];

  const neighbors: Array<{ idx: number; dir: "above" | "below"; vDist: number }> = [];
  for (let i = 0; i < placed.length; i++) {
    if (i === targetIdx) continue;
    const p = placed[i];
    const overlapsX = p.x < target.x + target.w - 0.05 && p.x + p.w > target.x + 0.05;
    if (!overlapsX) continue;
    if (p.y >= target.y + target.h - 0.05) {
      neighbors.push({ idx: i, dir: "above", vDist: p.y - (target.y + target.h) });
    } else if (target.y >= p.y + p.h - 0.05) {
      neighbors.push({ idx: i, dir: "below", vDist: target.y - (p.y + p.h) });
    }
  }
  // Prefer swapping with the closest part directly above first (matching the Sheet 2 workflow), then below.
  neighbors.sort((a, b) => {
    if (a.dir !== b.dir) return a.dir === "above" ? -1 : 1;
    return a.vDist - b.vDist;
  });

  const out: PlacedPart[][] = [];
  const maxTopCoord = sheetH - minEdgeTopBottom;
  for (const nb of neighbors) {
    const other = placed[nb.idx];
    const loY = Math.min(target.y, other.y);
    const preservedGap = Math.max(minGap, nb.vDist);
    const newTargetY = nb.dir === "above" ? roundMm2(loY + other.h + preservedGap) : roundMm2(loY);
    const newOtherY = nb.dir === "above" ? roundMm2(loY) : roundMm2(loY + target.h + preservedGap);

    if (
      newTargetY + margin < minEdgeTopBottom - 1e-4 ||
      newOtherY + margin < minEdgeTopBottom - 1e-4 ||
      newTargetY + target.h + margin > maxTopCoord + 1e-4 ||
      newOtherY + other.h + margin > maxTopCoord + 1e-4
    ) {
      continue;
    }

    const candidate = placed.map((p, idx) => {
      if (idx === targetIdx) return { ...p, y: newTargetY };
      if (idx === nb.idx) return { ...p, y: newOtherY };
      return p;
    });
    if (
      candidate.some(
        (p) =>
          p.x + margin < -1e-4 ||
          p.y + margin < -1e-4 ||
          p.x + p.w + margin > sheetW + 1e-4 ||
          p.y + p.h + margin > sheetH + 1e-4,
      )
    ) {
      continue;
    }
    if (!allPairsMaintainGap(candidate, minGap, new Set([targetIdx, nb.idx]))) continue;
    out.push(candidate);
  }
  return out;
}

/**
 * Ensures every eligible sheet has a DIRECT, unobstructed band for Mohammad T2 clamp pilot holes
 * WITHOUT adding sheets:
 * 1) As-is direct check: bottom (≥25mm), then left (≥25mm) — allowed on ALL eligible sheets.
 * 2) Minimal whole-sheet shift: UP (25mm bottom band), then RIGHT (30mm target, 25mm fallback).
 * 3) Local-cluster RIGHT shift (30mm target, 25mm fallback) keeping unrelated parts locked.
 * 4) Collision-safe vertical SWAP with the part above/below (+ optional local right shift).
 * 5) Same-sheet last-cut-part reorder (only if 1–4 cannot fit).
 */
export function autoFitQarnawiClampSpaceForGroup(sheets: Sheet[], S: Settings): void {
  if (!sheets.length) return;
  const active = Boolean(S.qarnawiBottomClampHolesEnabled) && hasQarnawiClampPilotToolInSettings(S);
  const margin = Math.max(0, Number(S.sheetMargin ?? 0));

  for (let i = 0; i < sheets.length; i++) {
    const sheet = sheets[i];
    const isLastSheet = i === sheets.length - 1;
    sheet.isLastSheetInGroup = isLastSheet;
    delete sheet.qarnawiClampSide;
    delete sheet.qarnawiClampLastPartIndex;

    if (!active || !sheet.placed.length) continue;
    const pilotDepth = qarnawiClampPilotDepthForMaterial(sheet.material);
    if (sheet.thickness <= pilotDepth) continue;

    const W = sheet.sheetW || S.sheetW;
    const H = sheet.sheetH || S.sheetH;
    const baseOrder = defaultClampLastPartOrder(sheet.placed, margin);
    const defaultLastIdx = baseOrder[baseOrder.length - 1];
    const candidates = [defaultLastIdx, ...baseOrder.slice(0, -1).reverse()];

    const rb = realSheetBounds(sheet);
    const curMinX = margin + rb.minX;
    const curMaxX = margin + rb.maxX;
    const curMinY = margin + rb.minY;
    const curMaxY = margin + rb.maxY;
    const bitMm = sheet.recommendedCutBitMm ?? S.bitDiameter ?? 4;
    const measuredGap = sheet.placed.length >= 2 ? measureMinRectGapMm(sheet.placed) : 0;
    const targetCutGap = Math.max(4, sheet.effectiveGapMm ?? (S.partClearance > 0 ? S.partClearance : bitMm));
    const sheetMinGap =
      Number.isFinite(measuredGap) && measuredGap > 0.1
        ? Math.min(measuredGap, targetCutGap)
        : targetCutGap;
    const curTopEdge = H - curMaxY;
    const curRightEdge = W - curMaxX;
    const prefEdgeFloor = Math.min(margin, Math.max(0, Math.min(curTopEdge, curRightEdge, curMinX, curMinY)));
    const prefMaxDy = Math.max(0, Math.floor((curTopEdge - margin) * 100) / 100);
    const prefMaxDx = Math.max(0, Math.floor((curRightEdge - margin) * 100) / 100);
    const safeTopEdgeFloor = Math.min(curTopEdge, Math.max(2.5, bitMm / 2));
    const safeRightEdgeFloor = Math.min(curRightEdge, Math.max(2.5, bitMm / 2));
    const absMaxDy = Math.max(0, Math.floor((curTopEdge - safeTopEdgeFloor) * 100) / 100);
    const absMaxDx = Math.max(0, Math.floor((curRightEdge - safeRightEdgeFloor) * 100) / 100);

    type FitChoice = {
      lastIdx: number;
      side: "bottom" | "left";
      placed: PlacedPart[];
      shiftDx: number;
      shiftDy: number;
      wholeSheetShift: boolean;
    };

    const shiftWholePlaced = (placed: PlacedPart[], dx: number, dy: number): PlacedPart[] => {
      if (Math.abs(dx) <= 1e-6 && Math.abs(dy) <= 1e-6) return placed;
      const sdx = roundMm2(dx);
      const sdy = roundMm2(dy);
      return placed.map((p) => ({
        ...p,
        x: roundMm2(p.x + sdx),
        y: roundMm2(p.y + sdy),
      }));
    };

    const findMinimalWholeShiftFor = (
      placed: PlacedPart[],
      idx: number,
      side: "bottom" | "left",
      maxShift: number,
      targetBandMm: number,
    ): number | null => {
      const p = placed[idx];
      if (!p || maxShift <= 0) return null;
      const curBand = side === "bottom" ? p.y + margin : p.x + margin;
      const minStart = Math.max(0, Math.ceil((QARNAWI_CLAMP_MIN_BAND_MM - curBand) * 100) / 100);
      if (minStart > maxShift) return null;

      // For left side, try opening the target 30mm band first, then step down to 27.5mm minimum.
      if (side === "left" && targetBandMm > QARNAWI_CLAMP_MIN_BAND_MM) {
        const tryBands: number[] = [];
        for (let b = targetBandMm; b > QARNAWI_CLAMP_MIN_BAND_MM + 0.01; b -= 1) tryBands.push(b);
        tryBands.push(QARNAWI_CLAMP_MIN_BAND_MM);
        for (const b of tryBands) {
          const s = Math.max(0, Math.ceil((b - curBand) * 100) / 100);
          if (s <= maxShift && canFitClampSide(placed, W, H, margin, s, 0, idx, "left")) return s;
        }
      }

      const tryList: number[] = [];
      if (minStart > 0) tryList.push(minStart);
      for (let step = Math.max(1, Math.ceil(minStart)); step <= Math.floor(maxShift); step += 1) {
        if (Math.abs(step - minStart) > 0.01) tryList.push(step);
      }
      if (maxShift > Math.floor(maxShift) + 0.01 && maxShift >= minStart) {
        tryList.push(maxShift);
      }
      for (const s of tryList) {
        const dx = side === "left" ? s : 0;
        const dy = side === "bottom" ? s : 0;
        if (canFitClampSide(placed, W, H, margin, dx, dy, idx, side)) return s;
      }
      return null;
    };

    const tryCandidateWithoutReorder = (
      idx: number,
      maxDy: number,
      maxDx: number,
      rightEdgeFloor: number,
      topBottomEdgeFloor: number,
    ): FitChoice | null => {
      // 1) As-is direct bottom, then as-is direct left.
      if (canFitClampSide(sheet.placed, W, H, margin, 0, 0, idx, "bottom")) {
        return { lastIdx: idx, side: "bottom", placed: sheet.placed, shiftDx: 0, shiftDy: 0, wholeSheetShift: false };
      }
      if (canFitClampSide(sheet.placed, W, H, margin, 0, 0, idx, "left")) {
        return { lastIdx: idx, side: "left", placed: sheet.placed, shiftDx: 0, shiftDy: 0, wholeSheetShift: false };
      }
      // 2) Whole-sheet minimal UP shift for direct bottom (25mm band, max top slack).
      const dy = findMinimalWholeShiftFor(sheet.placed, idx, "bottom", maxDy, QARNAWI_CLAMP_MIN_BAND_MM);
      if (dy !== null) {
        return {
          lastIdx: idx,
          side: "bottom",
          placed: shiftWholePlaced(sheet.placed, 0, dy),
          shiftDx: 0,
          shiftDy: dy,
          wholeSheetShift: true,
        };
      }
      // 3) Whole-sheet minimal RIGHT shift for direct left (30mm target, 25mm fallback).
      const dx = findMinimalWholeShiftFor(sheet.placed, idx, "left", maxDx, QARNAWI_CLAMP_TARGET_LEFT_BAND_MM);
      if (dx !== null) {
        return {
          lastIdx: idx,
          side: "left",
          placed: shiftWholePlaced(sheet.placed, dx, 0),
          shiftDx: dx,
          shiftDy: 0,
          wholeSheetShift: true,
        };
      }
      // 4) Local-cluster RIGHT shift (30mm target, 25mm fallback) keeping unrelated parts locked.
      const localRight = tryLocalClusterRightShift(sheet.placed, W, H, margin, rightEdgeFloor, sheetMinGap, idx);
      if (localRight) {
        return {
          lastIdx: idx,
          side: "left",
          placed: localRight.placed,
          shiftDx: localRight.shift,
          shiftDy: 0,
          wholeSheetShift: false,
        };
      }
      // 5) Vertical swap with directly adjacent part above/below (+ optional local right shift).
      const swaps = generateVerticalSwaps(sheet.placed, W, H, margin, topBottomEdgeFloor, sheetMinGap, idx);
      for (const swapped of swaps) {
        if (canFitClampSide(swapped, W, H, margin, 0, 0, idx, "left")) {
          return { lastIdx: idx, side: "left", placed: swapped, shiftDx: 0, shiftDy: 0, wholeSheetShift: false };
        }
        const swappedLocal = tryLocalClusterRightShift(swapped, W, H, margin, rightEdgeFloor, sheetMinGap, idx);
        if (swappedLocal) {
          return {
            lastIdx: idx,
            side: "left",
            placed: swappedLocal.placed,
            shiftDx: swappedLocal.shift,
            shiftDy: 0,
            wholeSheetShift: false,
          };
        }
        if (canFitClampSide(swapped, W, H, margin, 0, 0, idx, "bottom")) {
          return { lastIdx: idx, side: "bottom", placed: swapped, shiftDx: 0, shiftDy: 0, wholeSheetShift: false };
        }
      }
      return null;
    };

    // Pass A: preserve preferred outer margins (default last-cut part first, then reorder only if needed).
    let chosen: FitChoice | null = tryCandidateWithoutReorder(
      defaultLastIdx,
      prefMaxDy,
      prefMaxDx,
      Math.max(prefEdgeFloor, margin),
      prefEdgeFloor,
    );
    if (!chosen) {
      for (const idx of candidates) {
        if (idx === defaultLastIdx) continue;
        chosen = tryCandidateWithoutReorder(idx, prefMaxDy, prefMaxDx, Math.max(prefEdgeFloor, margin), prefEdgeFloor);
        if (chosen) break;
      }
    }
    // Pass B: relax outer edge floor down to safe bit floor (>=2.5mm) if preferred margin had no direct solution.
    if (!chosen) {
      chosen = tryCandidateWithoutReorder(defaultLastIdx, absMaxDy, absMaxDx, safeRightEdgeFloor, safeTopEdgeFloor);
    }
    if (!chosen) {
      for (const idx of candidates) {
        if (idx === defaultLastIdx) continue;
        chosen = tryCandidateWithoutReorder(idx, absMaxDy, absMaxDx, safeRightEdgeFloor, safeTopEdgeFloor);
        if (chosen) break;
      }
    }

    if (!chosen) continue;

    if (chosen.placed !== sheet.placed) {
      sheet.placed = chosen.placed;
      if (Array.isArray(sheet.offcuts)) {
        const sdx = chosen.wholeSheetShift ? roundMm2(chosen.shiftDx) : 0;
        const sdy = chosen.wholeSheetShift ? roundMm2(chosen.shiftDy) : 0;
        const minBoundX = Math.max(0, Math.min(margin, curMinX + sdx)) - margin;
        const minBoundY = Math.max(0, Math.min(margin, curMinY + sdy)) - margin;
        const maxBoundX = W - Math.max(0, Math.min(margin, curRightEdge - sdx)) - margin;
        const maxBoundY = H - Math.max(0, Math.min(margin, curTopEdge - sdy)) - margin;
        refreshSheetOffcutsInBounds(sheet, sdx, sdy, minBoundX, minBoundY, maxBoundX, maxBoundY, S.minOffcut);
      }
    }

    sheet.qarnawiClampSide = chosen.side;
    if (chosen.lastIdx !== defaultLastIdx) {
      sheet.qarnawiClampLastPartIndex = chosen.lastIdx;
    }
  }
}

/* ---- smart automatic 6mm vs 4mm cut-bit optimization ---- */

const SMART_BIT_4_GAP = 4.01;
const SMART_BIT_6_GAP = 6.01;

function getActiveProfileFromSettings(S: Settings) {
  const profiles = S.machineProfiles;
  if (!profiles?.length) return undefined;
  return profiles.find((p) => p.id === S.activeMachineProfileId) ?? profiles[0];
}

export function resolveActiveProfileCutTool(
  S: Settings,
  targetBitMm: 3 | 4 | 6,
  material?: PartMaterial,
  thicknessMm?: number,
): { valid: boolean; toolNumber?: number; diameter?: number; feedRate?: number; plungeRate?: number; maxStepDown?: number; reason?: string } {
  const active = getActiveProfileFromSettings(S);
  if (!active?.tools?.length) {
    return { valid: true, diameter: targetBitMm };
  }
  const matches = active.tools.filter(
    (t) => t.enabled && t.kind === "router" && t.toolShape !== "ball-nose" && Math.abs(t.diameter - targetBitMm) <= 0.15,
  );
  if (!matches.length) {
    return { valid: false, reason: `No enabled Ø${targetBitMm}mm flat router in "${active.name}".` };
  }
  const compatibleList = matches.filter((t) => {
    const fluteOk =
      !thicknessMm ||
      thicknessMm <= 0 ||
      typeof t.cuttingLength !== "number" ||
      t.cuttingLength <= 0 ||
      t.cuttingLength + 1e-3 >= thicknessMm;
    const matOk =
      !material ||
      !Array.isArray(t.compatibleMaterials) ||
      t.compatibleMaterials.length === 0 ||
      t.compatibleMaterials.includes(material);
    return fluteOk && matOk;
  });
  const compatible = (() => {
    if (!compatibleList.length) return undefined;
    if (targetBitMm === 3) {
      return (
        compatibleList.find((t) => t.toolNumber === 1) ??
        compatibleList.find((t) => t.toolShape === "end-mill" || t.toolShape === "slot-drill") ??
        compatibleList[0]
      );
    }
    if (targetBitMm === 4) {
      if (active.id === QARNAWI_MACHINE_PROFILE_ID) {
        const t4 = compatibleList.find((t) => t.toolNumber === 4);
        if (t4) return t4;
        const legacyT2 = compatibleList.find((t) => t.toolNumber === 2);
        if (legacyT2) return legacyT2;
      }
      if (active.id === IZZAT_MACHINE_PROFILE_ID) {
        const t4 = compatibleList.find((t) => t.toolNumber === 4);
        if (t4) return t4;
      }
      return (
        compatibleList.find((t) => t.toolNumber === active.activeCutToolNumber) ??
        compatibleList.find((t) => t.toolShape === "end-mill" || t.toolShape === "slot-drill") ??
        compatibleList[0]
      );
    }
    // For Ø6mm, prefer T6 (for both محمد/Qarnawi and عزات/Izzat, and any rack with T6) before T1.
    return (
      compatibleList.find((t) => t.toolNumber === 6) ??
      compatibleList.find((t) => t.toolShape === "end-mill" || t.toolShape === "grooving-cutter") ??
      compatibleList.find((t) => t.toolShape === "compression" || t.toolShape === "slot-drill") ??
      compatibleList[0]
    );
  })();
  if (!compatible) {
    const first = matches[0];
    if (
      thicknessMm &&
      typeof first.cuttingLength === "number" &&
      first.cuttingLength > 0 &&
      first.cuttingLength + 1e-3 < thicknessMm
    ) {
      return {
        valid: false,
        reason: `T${first.toolNumber} (Ø${first.diameter}mm) flute length ${first.cuttingLength}mm is shorter than ${thicknessMm}mm stock.`,
      };
    }
    return {
      valid: false,
      reason: `T${first.toolNumber} (Ø${first.diameter}mm) is not compatible with ${material ?? "this material"}.`,
    };
  }
  return {
    valid: true,
    toolNumber: compatible.toolNumber,
    diameter: compatible.diameter,
    feedRate: compatible.feedRate > 0 ? compatible.feedRate : active.feedRate || undefined,
    plungeRate: compatible.plungeRate > 0 ? compatible.plungeRate : active.plungeRate || undefined,
    maxStepDown: compatible.maxStepDown > 0 ? compatible.maxStepDown : active.maxStepDown || undefined,
  };
}

function hasEnabled6mmRouterInSettings(S: Settings, material?: PartMaterial, thicknessMm?: number): boolean {
  return resolveActiveProfileCutTool(S, 6, material, thicknessMm).valid;
}

function shouldAutoOptimize6mm(S: Settings): boolean {
  const mode = S.cncSimulation?.cutBitMode ?? "auto-from-gap";
  if (mode !== "auto-from-gap") return false;
  const curGap = Number(S.partClearance || 4.01);
  // Respect explicit large custom gaps (e.g. 8mm / 10mm) and auto-optimize across the 4mm<->6.5mm range
  if (curGap > 6.5) return false;
  return hasEnabled6mmRouterInSettings(S);
}

/** Deterministic layout/tooling fingerprint for invalidating stale CNC output on any move or tool flip. */
export function computeSheetLayoutHash(sheet: Sheet): string {
  let h = 2166136261 >>> 0;
  const feedStr = (s: string) => {
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
  };
  feedStr(
    `${sheet.key}|${sheet.index}|${sheet.sheetW}x${sheet.sheetH}x${sheet.thickness}|bit:${sheet.recommendedCutBitMm ?? ""}|t:${sheet.assignedCutToolNumber ?? ""}|g:${sheet.effectiveGapMm ?? ""}|m:${sheet.effectiveMarginMm ?? ""}`,
  );
  for (let i = 0; i < sheet.placed.length; i++) {
    const p = sheet.placed[i];
    feedStr(`|${p.instanceKey ?? p.part.name}:${p.x.toFixed(2)},${p.y.toFixed(2)},${p.w.toFixed(2)},${p.h.toFixed(2)},${p.rotated ? 1 : 0}`);
  }
  return `sh-${h.toString(16).padStart(8, "0")}`;
}

/** Estimates single-sheet cutting time (seconds) from perimeter length, pass count, plunges, and rapids. */
export function estimateSheetCutTimeSec(sheet: Sheet, bitMm: 3 | 4 | 6, S: Settings): number {
  const resolved = resolveActiveProfileCutTool(S, bitMm, sheet.material, sheet.thickness);
  const feedMmMin = resolved.feedRate ?? (bitMm === 6 ? 10000 : bitMm === 3 ? 6000 : 9000);
  const plungeMmMin = resolved.plungeRate ?? (bitMm === 3 ? 6000 : 4500);
  const maxStepDown = resolved.maxStepDown ?? Math.max(4, sheet.thickness / (bitMm === 6 ? 2 : 3));
  const passes = Math.max(1, Math.ceil((sheet.thickness || 18) / Math.max(1, maxStepDown)));
  const rapidMmMin = 24000;
  let totalPerimeterMm = 0;
  let totalRapidMm = 0;
  let lastX = 0;
  let lastY = 0;
  for (const p of sheet.placed) {
    totalPerimeterMm += 2 * (p.w + p.h);
    totalRapidMm += Math.hypot(p.x - lastX, p.y - lastY);
    lastX = p.x;
    lastY = p.y;
  }
  const cutSec = ((totalPerimeterMm * passes) / Math.max(500, feedMmMin)) * 60;
  const plungeSec = ((sheet.placed.length * passes * (sheet.thickness || 18)) / Math.max(200, plungeMmMin)) * 60;
  const rapidSec = (totalRapidMm / rapidMmMin) * 60;
  const overheadSec = sheet.placed.length * 0.4;
  return Math.round((cutSec + plungeSec + rapidSec + overheadSec) * 10) / 10;
}

function estimateGroupCutTimeSec(group: NestGroup, bitMm: 4 | 6, S: Settings): number {
  return group.sheets.reduce((sum, s) => sum + estimateSheetCutTimeSec(s, bitMm, S), 0);
}

function partConservationIdentity(p: PlacedPart): string {
  if (p.instanceKey) return p.instanceKey;
  return `${p.part.cabId}::${p.part.panelKey ?? p.part.name}::${Math.round(p.part.w * 10)}x${Math.round(p.part.h * 10)}::${p.part.material}`;
}

/** Verifies exact 1:1 part conservation (zero missing, zero duplicated parts) across a sheet transform. */
export function verifySheetConservation(originalPlaced: PlacedPart[], candidatePlaced: PlacedPart[]): boolean {
  if (originalPlaced.length !== candidatePlaced.length) return false;
  const counts = new Map<string, number>();
  for (const p of originalPlaced) {
    const k = partConservationIdentity(p);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  for (const p of candidatePlaced) {
    const k = partConservationIdentity(p);
    const left = counts.get(k) ?? 0;
    if (left <= 0) return false;
    if (left === 1) counts.delete(k);
    else counts.set(k, left - 1);
  }
  return counts.size === 0;
}

function verifyGrainAndRotationPreserved(originalPlaced: PlacedPart[], candidatePlaced: PlacedPart[]): boolean {
  const byKey = new Map<string, PlacedPart[]>();
  for (const orig of originalPlaced) {
    const k = partConservationIdentity(orig);
    const arr = byKey.get(k);
    if (arr) arr.push(orig);
    else byKey.set(k, [orig]);
  }
  for (const cand of candidatePlaced) {
    const k = partConservationIdentity(cand);
    const origList = byKey.get(k);
    if (!origList?.length) return false;
    const orig = origList.shift()!;
    if ((orig.part.grain || orig.part.noRotate) && Boolean(cand.rotated) !== Boolean(orig.rotated)) {
      return false;
    }
  }
  return true;
}

/** Ensures a sheet tagged Ø6 mm still passes part-gap (>=6.01mm), outer-margin (>=2.5mm), and exempt-back checks after post-nest passes. */
function reverifySheetBitAfterPostPasses(sheet: Sheet, S: Settings): void {
  if (sheet.recommendedCutBitMm !== 6) return;
  const baseMargin = Math.max(0, Number(S.sheetMargin ?? NEST_OTHER_EDGE_CLEARANCE));
  if (!sheet.placed.length) return;
  const measuredGap = sheet.placed.length >= 2 ? measureSheetMinPartGapMm(sheet.placed) : null;
  const measuredMargin = measureSheetMinEdgeMarginMm(sheet, baseMargin);
  const hasExemptBack = sheetHasExemptBackBelowMin(sheet, baseMargin);
  const gapBad = measuredGap !== null && measuredGap < SMART_BIT_6_GAP - 0.001;
  const marginBad = hasExemptBack || (measuredMargin !== null && measuredMargin < NEST_MIN_EDGE_MARGIN_MM - 0.001);
  if (gapBad || marginBad) {
    const safeGap = measuredGap !== null ? Math.min(SMART_BIT_4_GAP, measuredGap) : SMART_BIT_4_GAP;
    const floor = sheet.minSheetMarginFallback || hasExemptBack ? NEST_MIN_EDGE_MARGIN_MM : NEST_OTHER_EDGE_CLEARANCE;
    const safeMargin = measuredMargin !== null ? Math.max(hasExemptBack ? 0 : floor, measuredMargin) : Math.max(floor, baseMargin);
    stampSheetBitMeta(sheet, baseMargin, 4, safeGap, safeMargin, "kept-4mm", S);
    sheet.cutToolSource = "auto";
    sheet.cncOutputHash = undefined;
  } else if (measuredMargin !== null && measuredMargin < SMART_BIT_6_GAP - 0.001) {
    sheet.minSheetMarginFallback = true;
    sheet.effectiveMarginMm = Number(Math.max(NEST_MIN_EDGE_MARGIN_MM, measuredMargin).toFixed(2));
  }
}

function measureClusterBounds(
  placed: PlacedPart[],
  baseMargin: number,
): { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of placed) {
    const b = isNonRectPolygonPart(p.part)
      ? polyBounds(placedPolyPoints(p))
      : { minX: p.x, minY: p.y, maxX: p.x + p.w, maxY: p.y + p.h };
    minX = Math.min(minX, baseMargin + b.minX);
    minY = Math.min(minY, baseMargin + b.minY);
    maxX = Math.max(maxX, baseMargin + b.maxX);
    maxY = Math.max(maxY, baseMargin + b.maxY);
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

function liftPlacedToPreserveAndGrowEdges(
  placed: PlacedPart[],
  origBounds: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number },
  W: number,
  H: number,
  baseMargin: number,
): PlacedPart[] {
  if (!placed.length) return placed;
  const newBounds = measureClusterBounds(placed, baseMargin);
  const origLeft = origBounds.minX;
  const origRight = W - origBounds.maxX;
  const origBottom = origBounds.minY;
  const origTop = H - origBounds.maxY;
  const origEdgeX = Math.min(origLeft, origRight);
  const origEdgeY = Math.min(origBottom, origTop);

  const savedW = Math.max(0, origBounds.width - newBounds.width);
  const savedH = Math.max(0, origBounds.height - newBounds.height);
  const maxEdgeX = Math.max(0, (W - newBounds.width) / 2);
  const maxEdgeY = Math.max(0, (H - newBounds.height) / 2);

  // Use the space saved between parts to increase the smaller outer edges (splitting saved space
  // symmetrically around the cluster) without slicing a large free offcut on one side in half.
  const targetLeft = Math.min(maxEdgeX, Math.max(origLeft, origEdgeX + savedW / 2));
  const targetBottom = Math.min(maxEdgeY, Math.max(origBottom, origEdgeY + savedH / 2));
  const shiftX = targetLeft - newBounds.minX;
  const shiftY = targetBottom - newBounds.minY;
  if (Math.abs(shiftX) < 0.005 && Math.abs(shiftY) < 0.005) return placed;

  return placed.map((p) => ({
    ...p,
    x: Number((p.x + shiftX).toFixed(2)),
    y: Number((p.y + shiftY).toFixed(2)),
  }));
}

function tryTightenSheetInPlace(
  sheet: Sheet,
  W: number,
  H: number,
  baseMargin: number,
  targetGap: number,
  minAllowedMargin: number,
): PlacedPart[] | null {
  const n = sheet.placed.length;
  if (n === 0) return [];
  const EPS = 1e-3;
  // Slightly guard spacing before 2-decimal rounding so measured gap never dips below targetGap.
  const workGap = targetGap + 0.004;
  const origBounds = measureClusterBounds(sheet.placed, baseMargin);

  const rx = sheet.placed.map((p) => baseMargin + p.x);
  const ry = sheet.placed.map((p) => baseMargin + p.y);
  const rw = sheet.placed.map((p) => p.w);
  const rh = sheet.placed.map((p) => p.h);

  const origX = rx.slice();
  const origY = ry.slice();
  const orderX = Array.from({ length: n }, (_, i) => i).sort((a, b) => origX[a] - origX[b] || origY[a] - origY[b]);
  const orderY = Array.from({ length: n }, (_, i) => i).sort((a, b) => origY[a] - origY[b] || origX[a] - origX[b]);

  for (let sweep = 0; sweep < 16; sweep++) {
    let maxMove = 0;

    // Compact inter-part gaps left-to-right toward 0; we lift edges outward after compaction.
    for (let idx = 0; idx < n; idx++) {
      const i = orderX[idx];
      let minAllowedX = 0;
      for (let jdx = 0; jdx < idx; jdx++) {
        const j = orderX[jdx];
        if (origX[j] + rw[j] > origX[i] + 0.05) continue;
        const yOverlap = !(ry[j] + rh[j] + workGap - EPS <= ry[i] || ry[i] + rh[i] + workGap - EPS <= ry[j]);
        if (yOverlap) {
          minAllowedX = Math.max(minAllowedX, rx[j] + rw[j] + workGap);
        }
      }
      const nextX = minAllowedX;
      maxMove = Math.max(maxMove, Math.abs(nextX - rx[i]));
      rx[i] = nextX;
    }

    // Compact inter-part gaps bottom-to-top toward 0; we lift edges outward after compaction.
    for (let idx = 0; idx < n; idx++) {
      const i = orderY[idx];
      let minAllowedY = 0;
      for (let jdx = 0; jdx < idx; jdx++) {
        const j = orderY[jdx];
        if (origY[j] + rh[j] > origY[i] + 0.05) continue;
        const xOverlap = !(rx[j] + rw[j] + workGap - EPS <= rx[i] || rx[i] + rw[i] + workGap - EPS <= rx[j]);
        if (xOverlap) {
          minAllowedY = Math.max(minAllowedY, ry[j] + rh[j] + workGap);
        }
      }
      const nextY = minAllowedY;
      maxMove = Math.max(maxMove, Math.abs(nextY - ry[i]));
      ry[i] = nextY;
    }

    if (maxMove < 0.005) break;
  }

  const rawCompacted: PlacedPart[] = sheet.placed.map((p, i) => ({
    ...p,
    x: Number((rx[i] - baseMargin).toFixed(2)),
    y: Number((ry[i] - baseMargin).toFixed(2)),
  }));
  // Shift the tightened cluster so saved space between parts increases outer Edge X / Edge Y.
  const candidatePlaced = liftPlacedToPreserveAndGrowEdges(rawCompacted, origBounds, W, H, baseMargin);

  const bounds = measureClusterBounds(candidatePlaced, baseMargin);
  if (
    bounds.minX < minAllowedMargin - 0.05 ||
    bounds.minY < minAllowedMargin - 0.05 ||
    W - bounds.maxX < minAllowedMargin - 0.05 ||
    H - bounds.maxY < minAllowedMargin - 0.05
  ) {
    return null;
  }

  const minGapMeasured = candidatePlaced.length >= 2 ? measureSheetMinPartGapMm(candidatePlaced) : targetGap;
  if (minGapMeasured !== null && minGapMeasured < targetGap - 0.02) {
    return null;
  }

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = candidatePlaced[i];
      const b = candidatePlaced[j];
      const sepX = a.x <= b.x ? b.x - (a.x + a.w) : a.x - (b.x + b.w);
      const sepY = a.y <= b.y ? b.y - (a.y + a.h) : a.y - (b.y + b.h);
      if (sepX < targetGap - 0.02 && sepY < targetGap - 0.02) {
        if (isNonRectPolygonPart(a.part) || isNonRectPolygonPart(b.part)) {
          if (!polygonsClear(placedPolyPoints(a), placedPolyPoints(b), Math.max(0, targetGap - 0.02))) {
            return null;
          }
        } else {
          return null;
        }
      }
    }
  }

  if (!verifySheetConservation(sheet.placed, candidatePlaced)) return null;
  if (!verifyGrainAndRotationPreserved(sheet.placed, candidatePlaced)) return null;
  return candidatePlaced;
}

function tryCompactSingleSheetTo4mm(sheet: Sheet, S: Settings, baseMargin: number): { effMargin: number; usedMinMargin: boolean } {
  const measuredMargin = measureSheetMinEdgeMarginMm(sheet, baseMargin);
  if (!sheet.placed.length || sheetHasExemptBackBelowMin(sheet, baseMargin)) {
    const kept = measuredMargin !== null ? Math.max(0, measuredMargin) : Math.max(SMART_BIT_4_GAP, baseMargin);
    return { effMargin: kept, usedMinMargin: false };
  }

  const W = sheet.sheetW || S.sheetW;
  const H = sheet.sheetH || S.sheetH;
  const origBounds = measureClusterBounds(sheet.placed, baseMargin);
  const stdThreshold = baseMargin > 6.5 ? baseMargin : SMART_BIT_4_GAP;

  // Build ordered minimum outer margin floors: prefer 4.01mm (or large configured margin >6.5mm),
  // preserve current tight margin between 2.5..4.01mm if 4.01mm won't fit, and finally floor at 2.5mm.
  // Actual outer margins are always grown using the saved inter-part space via liftPlacedToPreserveAndGrowEdges.
  const candidates: number[] = [];
  const pushUnique = (v: number) => {
    const rounded = Number(v.toFixed(2));
    if (!candidates.some((c) => Math.abs(c - rounded) < 0.01)) candidates.push(rounded);
  };
  if (baseMargin > 6.5) pushUnique(baseMargin);
  pushUnique(SMART_BIT_4_GAP);
  if (measuredMargin !== null && measuredMargin > NEST_MIN_EDGE_MARGIN_MM + 0.05 && measuredMargin < SMART_BIT_4_GAP - 0.05) {
    pushUnique(measuredMargin);
  }
  pushUnique(NEST_MIN_EDGE_MARGIN_MM);

  const finalizeEffMargin = (actualEdge: number) => {
    // Keep effectiveMarginMm at the Ø4mm minimum floor (4.01mm, or configured large margin if >6.5mm)
    // whenever actual outer margins meet/exceed it, so Shift slack reflects the true extra room gained.
    const floorTarget = baseMargin > 6.5 ? baseMargin : SMART_BIT_4_GAP;
    if (actualEdge >= floorTarget - 0.05) {
      return { effMargin: floorTarget, usedMinMargin: false };
    }
    const clamped = Number(Math.max(NEST_MIN_EDGE_MARGIN_MM, actualEdge).toFixed(2));
    return {
      effMargin: clamped,
      usedMinMargin: clamped < stdThreshold - 0.05 && clamped >= NEST_MIN_EDGE_MARGIN_MM - 0.05,
    };
  };

  for (const tryMargin of candidates) {
    // Strategy A: tighten inter-part gaps in place to 4.01mm and use saved space to increase outer Edge X / Edge Y.
    const tightened = tryTightenSheetInPlace(sheet, W, H, baseMargin, SMART_BIT_4_GAP, tryMargin);
    if (tightened) {
      sheet.placed = tightened;
      const newMargin = measureSheetMinEdgeMarginMm(sheet, baseMargin) ?? tryMargin;
      const meta = finalizeEffMargin(newMargin);
      refreshSheetOffcutsInBounds(
        sheet,
        0,
        0,
        meta.effMargin - baseMargin,
        meta.effMargin - baseMargin,
        W - meta.effMargin - baseMargin,
        H - meta.effMargin - baseMargin,
        S.minOffcut,
      );
      return meta;
    }

    // Strategy B: repack only this sheet's parts at 4.01mm gap, then lift edges using any saved space.
    const prevFloor = activeMinEdgeFloor;
    let repacked: { placed: PlacedPart[]; offcuts: Offcut[] } | null = null;
    try {
      activeMinEdgeFloor = tryMargin < NEST_OTHER_EDGE_CLEARANCE ? NEST_MIN_EDGE_MARGIN_MM : null;
      const S4: Settings = {
        ...S,
        bitDiameter: 4,
        partClearance: SMART_BIT_4_GAP,
        sheetMargin: tryMargin,
      };
      repacked = tryRepackSingleSheetWithEdges(sheet, W, H, tryMargin, tryMargin, tryMargin, tryMargin, S4);
    } finally {
      activeMinEdgeFloor = prevFloor;
    }
    if (repacked && repacked.placed.length === sheet.placed.length) {
      const marginShift = tryMargin - baseMargin;
      const shiftedRaw = repacked.placed.map((p) => ({
        ...p,
        x: Number((p.x + marginShift).toFixed(2)),
        y: Number((p.y + marginShift).toFixed(2)),
      }));
      const liftedPlaced = liftPlacedToPreserveAndGrowEdges(shiftedRaw, origBounds, W, H, baseMargin);
      const gapCheck = liftedPlaced.length >= 2 ? measureSheetMinPartGapMm(liftedPlaced) : SMART_BIT_4_GAP;
      const marginCheck = measureSheetMinEdgeMarginMm({ ...sheet, placed: liftedPlaced }, baseMargin) ?? tryMargin;
      if (
        (gapCheck !== null && gapCheck < SMART_BIT_4_GAP - 0.001) ||
        marginCheck < Math.max(NEST_MIN_EDGE_MARGIN_MM, tryMargin) - 0.05 ||
        !verifySheetConservation(sheet.placed, liftedPlaced) ||
        !verifyGrainAndRotationPreserved(sheet.placed, liftedPlaced)
      ) {
        continue;
      }
      sheet.placed = liftedPlaced;
      const meta = finalizeEffMargin(marginCheck);
      sheet.offcuts = repacked.offcuts.map((o) => ({
        ...o,
        x: Number((o.x + marginShift).toFixed(2)),
        y: Number((o.y + marginShift).toFixed(2)),
      }));
      refreshSheetOffcutsInBounds(
        sheet,
        0,
        0,
        meta.effMargin - baseMargin,
        meta.effMargin - baseMargin,
        W - meta.effMargin - baseMargin,
        H - meta.effMargin - baseMargin,
        S.minOffcut,
      );
      return meta;
    }
  }

  // Fallback: keep current layout safely while tagging Ø4mm.
  const std4Margin = Math.max(SMART_BIT_4_GAP, baseMargin);
  const safeMargin4 =
    measuredMargin !== null
      ? measuredMargin < std4Margin - 0.05
        ? Math.max(0, measuredMargin)
        : std4Margin
      : std4Margin;
  return {
    effMargin: safeMargin4,
    usedMinMargin: safeMargin4 < std4Margin - 0.05 && safeMargin4 >= NEST_MIN_EDGE_MARGIN_MM - 0.05,
  };
}

/**
 * Manually flips a single sheet between Ø4 mm and Ø6 mm.
 * - 4 -> 6: validates >=6.01mm gap, >=2.5mm outer margin, and exempt-back lock (expands/repacks if needed).
 * - 6 -> 4: physically tightens/repacks parts & outer edge margin to fit the Ø4mm bit (4.01mm gap & edge,
 *   stepping down to >=2.5mm only when needed), opening extra X/Y margin/shift room.
 */
export function applyManualSheetCutBit(
  sheet: Sheet,
  targetBitMm: 4 | 6,
  S: Settings,
): { ok: boolean; sheet: Sheet; reason?: string } {
  const toolCheck = resolveActiveProfileCutTool(S, targetBitMm, sheet.material, sheet.thickness);
  if (!toolCheck.valid) {
    return { ok: false, sheet, reason: toolCheck.reason };
  }
  const cloned: Sheet = {
    ...sheet,
    placed: sheet.placed.map((p) => ({ ...p })),
    offcuts: (sheet.offcuts ?? []).map((o) => ({ ...o })),
  };
  const baseMargin = Math.max(0, Number(S.sheetMargin ?? NEST_OTHER_EDGE_CLEARANCE));
  if (targetBitMm === 6) {
    if (sheetHasExemptBackBelowMin(cloned, baseMargin)) {
      return {
        ok: false,
        sheet,
        reason: `Cannot switch Sheet ${sheet.index + 1} to Ø6mm — exempt oversized back panel (<${NEST_MIN_EDGE_MARGIN_MM}mm edge) must remain on Ø4mm.`,
      };
    }
    const measuredGap = cloned.placed.length >= 2 ? measureSheetMinPartGapMm(cloned.placed) : SMART_BIT_6_GAP;
    const measuredMargin = measureSheetMinEdgeMarginMm(cloned, baseMargin) ?? SMART_BIT_6_GAP;
    const gapShort = measuredGap !== null && measuredGap < SMART_BIT_6_GAP - 0.001;
    const marginShort = measuredMargin < NEST_MIN_EDGE_MARGIN_MM - 0.001;
    if (gapShort || marginShort) {
      const targetMinMargin = Math.max(SMART_BIT_6_GAP, baseMargin);
      tryUpgradeSingleSheetTo6mm(cloned, S, targetMinMargin);
      if (cloned.recommendedCutBitMm !== 6) {
        const why =
          gapShort && marginShort
            ? `gap (${measuredGap!.toFixed(2)}mm) is below 6.01mm and outer margin (${measuredMargin.toFixed(2)}mm) is below ${NEST_MIN_EDGE_MARGIN_MM}mm`
            : gapShort
              ? `minimum gap (${measuredGap!.toFixed(2)}mm) is below 6.01mm`
              : `outer sheet margin (${measuredMargin.toFixed(2)}mm) is below ${NEST_MIN_EDGE_MARGIN_MM}mm`;
        return {
          ok: false,
          sheet,
          reason: `Cannot switch Sheet ${sheet.index + 1} to Ø6mm — ${why} and parts will not fit with 6.01mm gap & ≥${NEST_MIN_EDGE_MARGIN_MM}mm outer margin.`,
        };
      }
      if (!verifySheetConservation(sheet.placed, cloned.placed)) {
        return { ok: false, sheet, reason: "Part conservation check failed during Ø6mm repack." };
      }
    } else {
      const effMargin = Number(Math.max(NEST_MIN_EDGE_MARGIN_MM, measuredMargin).toFixed(2));
      cloned.minSheetMarginFallback = effMargin < Math.max(SMART_BIT_6_GAP, baseMargin) - 0.05 ? true : undefined;
      stampSheetBitMeta(cloned, baseMargin, 6, SMART_BIT_6_GAP, effMargin, "manual-override");
    }
  } else {
    const compacted = tryCompactSingleSheetTo4mm(cloned, S, baseMargin);
    cloned.minSheetMarginFallback = compacted.usedMinMargin ? true : undefined;
    stampSheetBitMeta(cloned, baseMargin, 4, SMART_BIT_4_GAP, compacted.effMargin, "manual-override", S);
  }
  cloned.bitDecisionReason = "manual-override";
  cloned.cutToolSource = "manual";
  cloned.assignedCutToolNumber = toolCheck.toolNumber;
  cloned.assignedToolDiameterMm = toolCheck.diameter ?? targetBitMm;
  cloned.estimatedCycleSec = estimateSheetCutTimeSec(cloned, targetBitMm, S);
  cloned.cncOutputHash = undefined; // explicitly invalidate previous CNC output (TC-10)
  cloned.sheetLayoutHash = computeSheetLayoutHash(cloned);
  return { ok: true, sheet: cloned };
}

function measurePlacedHeadroom(
  placed: PlacedPart[],
  W: number,
  H: number,
  baseMargin: number,
  minEdge: number,
): { headroomX: boolean; headroomY: boolean } {
  if (!placed.length) return { headroomX: true, headroomY: true };
  let minLeft = Infinity;
  let minBottom = Infinity;
  let maxRight = -Infinity;
  let maxTop = -Infinity;
  for (const p of placed) {
    const l = baseMargin + p.x;
    const b = baseMargin + p.y;
    const r = l + p.w;
    const t = b + p.h;
    if (l < minLeft) minLeft = l;
    if (b < minBottom) minBottom = b;
    if (r > maxRight) maxRight = r;
    if (t > maxTop) maxTop = t;
  }
  const slackRight = Math.max(0, W - minEdge - maxRight);
  const slackTop = Math.max(0, H - minEdge - maxTop);
  const EPS = 0.05;
  return {
    headroomX: minLeft >= minEdge - EPS && slackRight + EPS >= NEST_SHIFT_HEADROOM_MM,
    headroomY: minBottom >= minEdge - EPS && slackTop + EPS >= NEST_SHIFT_HEADROOM_MM,
  };
}

function stampSheetBitMeta(
  sheet: Sheet,
  baseMargin: number,
  bitMm: 3 | 4 | 6,
  gapMm: number,
  marginMm: number,
  reason: SheetBitDecisionReason,
  S?: Settings,
): void {
  const W = sheet.sheetW || 1220;
  const H = sheet.sheetH || 2440;
  const { headroomX, headroomY } = measurePlacedHeadroom(sheet.placed, W, H, baseMargin, marginMm);
  sheet.recommendedCutBitMm = bitMm;
  sheet.effectiveGapMm = Number(gapMm.toFixed(2));
  sheet.effectiveMarginMm = Number(marginMm.toFixed(2));
  sheet.headroomX = headroomX;
  sheet.headroomY = headroomY;
  sheet.bitDecisionReason = reason;
  if (!sheet.cutToolSource) sheet.cutToolSource = reason === "manual-override" ? "manual" : "auto";
  if (S) {
    const resolved = resolveActiveProfileCutTool(S, bitMm, sheet.material, sheet.thickness);
    if (resolved.valid) {
      sheet.assignedCutToolNumber = resolved.toolNumber;
      sheet.assignedToolDiameterMm = resolved.diameter ?? bitMm;
    }
    sheet.estimatedCycleSec = estimateSheetCutTimeSec(sheet, bitMm, S);
  }
  sheet.sheetLayoutHash = computeSheetLayoutHash(sheet);
}

/**
 * Ensures every freshly nested sheet carries complete per-sheet bit/gap/margin/headroom
 * metadata, and refreshes headroom flags after spare toe-kick fill and sheet centering.
 */
export function ensureSheetBitMeta(sheet: Sheet, S: Settings): void {
  const baseMargin = Math.max(0, Number(S.sheetMargin ?? 4.01));
  const W = sheet.sheetW || 1220;
  const H = sheet.sheetH || 2440;
  if (sheet.recommendedCutBitMm === 6) {
    reverifySheetBitAfterPostPasses(sheet, S);
  }
  if (sheet.recommendedCutBitMm === 3 || sheet.recommendedCutBitMm === 4 || sheet.recommendedCutBitMm === 6) {
    const effMargin = sheet.effectiveMarginMm ?? baseMargin;
    const { headroomX, headroomY } = measurePlacedHeadroom(sheet.placed, W, H, baseMargin, effMargin);
    sheet.headroomX = headroomX;
    sheet.headroomY = headroomY;
    if (sheet.effectiveGapMm == null) {
      sheet.effectiveGapMm =
        sheet.recommendedCutBitMm === 6
          ? SMART_BIT_6_GAP
          : sheet.recommendedCutBitMm === 3
            ? EXACT_BACK_PAIR_3MM_GAP
            : SMART_BIT_4_GAP;
    }
    if (sheet.effectiveMarginMm == null) {
      sheet.effectiveMarginMm = Number((sheet.recommendedCutBitMm === 3 ? TIGHT_BACK_3MM_MARGIN_MM : baseMargin).toFixed(2));
    }
    if (!sheet.bitDecisionReason) {
      sheet.bitDecisionReason =
        sheet.recommendedCutBitMm === 6
          ? "group-6mm"
          : sheet.recommendedCutBitMm === 3
            ? "tight-back-3mm"
            : "kept-4mm";
    }
    const resolved = resolveActiveProfileCutTool(S, sheet.recommendedCutBitMm, sheet.material, sheet.thickness);
    if (resolved.valid) {
      sheet.assignedCutToolNumber = resolved.toolNumber;
      sheet.assignedToolDiameterMm = resolved.diameter ?? sheet.recommendedCutBitMm;
    }
    sheet.estimatedCycleSec = estimateSheetCutTimeSec(sheet, sheet.recommendedCutBitMm, S);
    if (!sheet.cutToolSource) sheet.cutToolSource = sheet.bitDecisionReason === "manual-override" ? "manual" : "auto";
    sheet.sheetLayoutHash = computeSheetLayoutHash(sheet);
    return;
  }
  const measuredMargin = measureSheetMinEdgeMarginMm(sheet, baseMargin);
  const hasExemptBack = sheetHasExemptBackBelowMin(sheet, baseMargin);
  const belowMin25 = hasExemptBack || (measuredMargin !== null && measuredMargin < NEST_MIN_EDGE_MARGIN_MM - 0.001);
  if (sheet.placed.length >= 2) {
    const measuredGap = measureSheetMinPartGapMm(sheet.placed);
    if (measuredGap !== null) {
      const gapOk6 = measuredGap >= SMART_BIT_6_GAP - 0.001;
      const marginOk6 = !belowMin25;
      const bitMm: 4 | 6 = gapOk6 && marginOk6 ? 6 : 4;
      const floor = sheet.minSheetMarginFallback || belowMin25 ? NEST_MIN_EDGE_MARGIN_MM : NEST_OTHER_EDGE_CLEARANCE;
      const reqMargin =
        bitMm === 6
          ? measuredMargin !== null && measuredMargin < SMART_BIT_6_GAP - 0.001
            ? Number(Math.max(NEST_MIN_EDGE_MARGIN_MM, measuredMargin).toFixed(2))
            : Math.max(SMART_BIT_6_GAP, baseMargin)
          : Math.max(belowMin25 ? 0 : floor, measuredMargin ?? baseMargin);
      if (bitMm === 6 && reqMargin < SMART_BIT_6_GAP - 0.001) {
        sheet.minSheetMarginFallback = true;
      }
      stampSheetBitMeta(sheet, baseMargin, bitMm, measuredGap, reqMargin, "manual-measured", S);
      return;
    }
  }
  const bitMm: 4 | 6 = !belowMin25 && Number(S.bitDiameter || 4) >= 5.5 ? 6 : 4;
  const gapMm = Math.max(0, Number(S.partClearance || (bitMm === 6 ? SMART_BIT_6_GAP : SMART_BIT_4_GAP)));
  const effMargin = belowMin25 ? Math.max(0, measuredMargin ?? 0) : baseMargin;
  stampSheetBitMeta(sheet, baseMargin, bitMm, bitMm === 4 && belowMin25 ? Math.min(gapMm, SMART_BIT_4_GAP) : gapMm, effMargin, bitMm === 6 ? "group-6mm" : "kept-4mm", S);
}

/**
 * Deterministic in-place gap expansion: preserves the existing layout order and nudges
 * parts apart only as far as needed to satisfy `targetGap` within the requested outer margins.
 * Returns null if any part overlaps or overflows the sheet bounds.
 */
function tryExpandSheetInPlace(
  sheet: Sheet,
  W: number,
  H: number,
  baseMargin: number,
  targetGap: number,
  leftEdge: number,
  rightEdge: number,
  bottomEdge: number,
  topEdge: number,
): PlacedPart[] | null {
  const n = sheet.placed.length;
  if (n === 0) return [];
  const EPS = 1e-3;
  const maxX = W - rightEdge;
  const maxY = H - topEdge;

  // Real board coordinates
  const rx = sheet.placed.map((p) => Math.max(leftEdge, baseMargin + p.x));
  const ry = sheet.placed.map((p) => Math.max(bottomEdge, baseMargin + p.y));
  const rw = sheet.placed.map((p) => p.w);
  const rh = sheet.placed.map((p) => p.h);

  // Record original separation axis between each pair so we preserve rows/columns cleanly
  const origDx = sheet.placed.map((p) => baseMargin + p.x);
  const origDy = sheet.placed.map((p) => baseMargin + p.y);

  for (let sweep = 0; sweep < 32; sweep++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        // Compute current positive gap on X and Y (negative means overlapping on that axis)
        const sepX = rx[i] <= rx[j] ? rx[j] - (rx[i] + rw[i]) : rx[i] - (rx[j] + rw[j]);
        const sepY = ry[i] <= ry[j] ? ry[j] - (ry[i] + rh[i]) : ry[i] - (ry[j] + rh[j]);
        if (sepX >= targetGap - EPS || sepY >= targetGap - EPS) continue;

        // Decide whether to push apart horizontally or vertically based on original layout
        const oSepX = origDx[i] <= origDx[j] ? origDx[j] - (origDx[i] + rw[i]) : origDx[i] - (origDx[j] + rw[j]);
        const oSepY = origDy[i] <= origDy[j] ? origDy[j] - (origDy[i] + rh[i]) : origDy[i] - (origDy[j] + rh[j]);
        const pushX = oSepX >= oSepY;

        if (pushX) {
          const push = targetGap - sepX + 0.002;
          if (origDx[i] <= origDx[j]) rx[j] += push;
          else rx[i] += push;
        } else {
          const push = targetGap - sepY + 0.002;
          if (origDy[i] <= origDy[j]) ry[j] += push;
          else ry[i] += push;
        }
        moved = true;
      }
    }
    if (!moved) break;
  }

  // Bounds & strict collision verification
  for (let i = 0; i < n; i++) {
    if (rx[i] < leftEdge - EPS || ry[i] < bottomEdge - EPS) return null;
    if (rx[i] + rw[i] > maxX + EPS || ry[i] + rh[i] > maxY + EPS) return null;
  }
  const candidatePlaced: PlacedPart[] = sheet.placed.map((p, i) => ({
    ...p,
    x: Number((rx[i] - baseMargin).toFixed(2)),
    y: Number((ry[i] - baseMargin).toFixed(2)),
  }));
  // Polygon-aware clearance verification for non-rectangular / mitered parts
  const minGapMeasured = candidatePlaced.length >= 2 ? measureSheetMinPartGapMm(candidatePlaced) : targetGap;
  if (minGapMeasured !== null && minGapMeasured < targetGap - 0.02) {
    return null;
  }
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const sepX = rx[i] <= rx[j] ? rx[j] - (rx[i] + rw[i]) : rx[i] - (rx[j] + rw[j]);
      const sepY = ry[i] <= ry[j] ? ry[j] - (ry[i] + rh[i]) : ry[i] - (ry[j] + rh[j]);
      if (sepX < targetGap - 0.02 && sepY < targetGap - 0.02) {
        if (isNonRectPolygonPart(candidatePlaced[i].part) || isNonRectPolygonPart(candidatePlaced[j].part)) {
          if (!polygonsClear(placedPolyPoints(candidatePlaced[i]), placedPolyPoints(candidatePlaced[j]), Math.max(0, targetGap - 0.02))) {
            return null;
          }
        } else {
          return null;
        }
      }
    }
  }
  if (!verifySheetConservation(sheet.placed, candidatePlaced)) return null;
  return candidatePlaced;
}

interface EdgeCandidate {
  left: number;
  right: number;
  bottom: number;
  top: number;
  marginMm: number;
}

function buildMarginHeadroomCandidates(_prevMargin: number, newMargin: number, baseMargin?: number): EdgeCandidate[] {
  // Prefer roomy margins (+10mm headroom, then configured/6.01mm), relaxing down to baseMargin, 4.01mm, and 2.5mm only when needed.
  const m = Math.max(SMART_BIT_6_GAP, newMargin);
  const t = Math.max(NEST_BOTTOM_LEFT_TARGET_MARGIN, m);
  const far = Number((m + NEST_SHIFT_HEADROOM_MM).toFixed(2));
  const out: EdgeCandidate[] = [
    { left: t, right: far, bottom: t, top: far, marginMm: m },
    { left: t, right: far, bottom: t, top: m, marginMm: m },
    { left: m, right: far, bottom: m, top: m, marginMm: m },
    { left: t, right: m, bottom: t, top: far, marginMm: m },
    { left: m, right: m, bottom: m, top: far, marginMm: m },
    { left: t, right: m, bottom: t, top: m, marginMm: m },
    { left: m, right: m, bottom: m, top: m, marginMm: m },
  ];
  if (m > SMART_BIT_6_GAP + 0.01) {
    out.push({ left: SMART_BIT_6_GAP, right: SMART_BIT_6_GAP, bottom: SMART_BIT_6_GAP, top: SMART_BIT_6_GAP, marginMm: SMART_BIT_6_GAP });
  }
  if (baseMargin !== undefined && baseMargin > SMART_BIT_4_GAP + 0.01 && baseMargin < SMART_BIT_6_GAP - 0.01) {
    out.push({ left: baseMargin, right: baseMargin, bottom: baseMargin, top: baseMargin, marginMm: baseMargin });
  }
  out.push(
    { left: SMART_BIT_4_GAP, right: SMART_BIT_4_GAP, bottom: SMART_BIT_4_GAP, top: SMART_BIT_4_GAP, marginMm: SMART_BIT_4_GAP },
    { left: NEST_MIN_EDGE_MARGIN_MM, right: NEST_MIN_EDGE_MARGIN_MM, bottom: NEST_MIN_EDGE_MARGIN_MM, top: NEST_MIN_EDGE_MARGIN_MM, marginMm: NEST_MIN_EDGE_MARGIN_MM },
  );
  return out;
}

/**
 * Stage 4 per-sheet optimizer: tries upgrading a single 4mm sheet to 6.01mm part gap.
 * Pass A: Expand gaps in place (preserving arrangement) across margin ladder (roomy -> 2.5mm).
 * Pass B: If expansion overflows, repack ONLY this sheet's parts at 6.01mm across the same ladder.
 * Exempt oversized back panels (<2.5mm) stay on Ø4mm with warning. Never adds a sheet.
 */
function tryUpgradeSingleSheetTo6mm(sheet: Sheet, S: Settings, minSafeMarginOverride?: number): void {
  const baseMargin = Math.max(0, Number(S.sheetMargin ?? NEST_OTHER_EDGE_CLEARANCE));
  const rawPrevMargin = minSafeMarginOverride ?? baseMargin;
  const prevMargin = sheet.minSheetMarginFallback
    ? Math.max(NEST_MIN_EDGE_MARGIN_MM, rawPrevMargin)
    : Math.max(NEST_OTHER_EDGE_CLEARANCE, rawPrevMargin);
  const newMargin = Math.max(SMART_BIT_6_GAP, prevMargin);

  if (!sheet.placed.length) {
    stampSheetBitMeta(sheet, baseMargin, 4, SMART_BIT_4_GAP, prevMargin, "kept-4mm", S);
    return;
  }

  // Exempt oversized back panels (<2.5mm edge margin) remain locked to Ø4mm with amber warning.
  if (sheetHasExemptBackBelowMin(sheet, baseMargin)) {
    const measuredMargin = measureSheetMinEdgeMarginMm(sheet, baseMargin) ?? NEST_MIN_EDGE_MARGIN_MM;
    stampSheetBitMeta(sheet, baseMargin, 4, SMART_BIT_4_GAP, Math.max(0, measuredMargin), "kept-4mm", S);
    return;
  }

  const toolCheck6 = resolveActiveProfileCutTool(S, 6, sheet.material, sheet.thickness);
  if (!toolCheck6.valid) {
    stampSheetBitMeta(sheet, baseMargin, 4, SMART_BIT_4_GAP, prevMargin, "kept-4mm-tool-invalid", S);
    return;
  }

  const W = sheet.sheetW || S.sheetW;
  const H = sheet.sheetH || S.sheetH;
  const candidates = buildMarginHeadroomCandidates(prevMargin, newMargin, baseMargin);
  const stdMarginThreshold = Math.max(SMART_BIT_6_GAP, baseMargin);

  // Pass A: expand existing layout in place first (preferring roomier margins down to 2.5mm)
  for (const cand of candidates) {
    const expanded = tryExpandSheetInPlace(
      sheet,
      W,
      H,
      baseMargin,
      SMART_BIT_6_GAP,
      cand.left,
      cand.right,
      cand.bottom,
      cand.top,
    );
    if (expanded && verifySheetConservation(sheet.placed, expanded) && verifyGrainAndRotationPreserved(sheet.placed, expanded)) {
      const candGap = expanded.length >= 2 ? measureSheetMinPartGapMm(expanded) : SMART_BIT_6_GAP;
      const candMargin = measureSheetMinEdgeMarginMm({ ...sheet, placed: expanded }, baseMargin) ?? cand.marginMm;
      if ((candGap !== null && candGap < SMART_BIT_6_GAP - 0.001) || candMargin < NEST_MIN_EDGE_MARGIN_MM - 0.001) {
        continue;
      }
      sheet.placed = expanded;
      const usedMinMargin = candMargin < stdMarginThreshold - 0.05;
      sheet.minSheetMarginFallback = usedMinMargin ? true : undefined;
      const effMargin = Number(Math.max(NEST_MIN_EDGE_MARGIN_MM, Math.min(candMargin, cand.marginMm)).toFixed(2));
      refreshSheetOffcutsInBounds(
        sheet,
        0,
        0,
        cand.marginMm - baseMargin,
        cand.marginMm - baseMargin,
        W - cand.marginMm - baseMargin,
        H - cand.marginMm - baseMargin,
        S.minOffcut,
      );
      stampSheetBitMeta(sheet, baseMargin, 6, SMART_BIT_6_GAP, effMargin, "sheet-expand-6mm", S);
      return;
    }
  }

  // Pass B: repack ONLY this sheet's parts at 6.01mm gap (preferring roomier margins down to 2.5mm)
  for (const cand of candidates) {
    const prevFloor = activeMinEdgeFloor;
    let repacked: { placed: PlacedPart[]; offcuts: Offcut[] } | null = null;
    try {
      activeMinEdgeFloor = cand.marginMm < NEST_OTHER_EDGE_CLEARANCE ? NEST_MIN_EDGE_MARGIN_MM : null;
      const S6: Settings = {
        ...S,
        bitDiameter: 6,
        partClearance: SMART_BIT_6_GAP,
        sheetMargin: cand.marginMm,
      };
      repacked = tryRepackSingleSheetWithEdges(
        sheet,
        W,
        H,
        cand.left,
        cand.right,
        cand.bottom,
        cand.top,
        S6,
      );
    } finally {
      activeMinEdgeFloor = prevFloor;
    }
    if (repacked && repacked.placed.length === sheet.placed.length) {
      const marginShift = cand.marginMm - baseMargin;
      const shiftedPlaced = repacked.placed.map((p) => ({
        ...p,
        x: Number((p.x + marginShift).toFixed(2)),
        y: Number((p.y + marginShift).toFixed(2)),
      }));
      const gapCheck = shiftedPlaced.length >= 2 ? measureSheetMinPartGapMm(shiftedPlaced) : SMART_BIT_6_GAP;
      const marginCheck = measureSheetMinEdgeMarginMm({ ...sheet, placed: shiftedPlaced }, baseMargin) ?? cand.marginMm;
      if (
        (gapCheck !== null && gapCheck < SMART_BIT_6_GAP - 0.001) ||
        marginCheck < NEST_MIN_EDGE_MARGIN_MM - 0.001 ||
        !verifySheetConservation(sheet.placed, shiftedPlaced) ||
        !verifyGrainAndRotationPreserved(sheet.placed, shiftedPlaced)
      ) {
        continue;
      }
      sheet.placed = shiftedPlaced;
      sheet.offcuts = repacked.offcuts.map((o) => ({
        ...o,
        x: Number((o.x + marginShift).toFixed(2)),
        y: Number((o.y + marginShift).toFixed(2)),
      }));
      const usedMinMargin = marginCheck < stdMarginThreshold - 0.05;
      sheet.minSheetMarginFallback = usedMinMargin ? true : undefined;
      const effMargin = Number(Math.max(NEST_MIN_EDGE_MARGIN_MM, Math.min(marginCheck, cand.marginMm)).toFixed(2));
      refreshSheetOffcutsInBounds(
        sheet,
        0,
        0,
        cand.marginMm - baseMargin,
        cand.marginMm - baseMargin,
        W - cand.marginMm - baseMargin,
        H - cand.marginMm - baseMargin,
        S.minOffcut,
      );
      stampSheetBitMeta(sheet, baseMargin, 6, SMART_BIT_6_GAP, effMargin, "sheet-repack-6mm", S);
      return;
    }
  }

  // Fallback: stay on 4mm safely (preserving actual reduced margin if sheet was already compacted to >=2.5mm)
  const keptMargin = sheet.minSheetMarginFallback
    ? Math.max(NEST_MIN_EDGE_MARGIN_MM, measureSheetMinEdgeMarginMm(sheet, baseMargin) ?? prevMargin)
    : prevMargin;
  stampSheetBitMeta(sheet, baseMargin, 4, SMART_BIT_4_GAP, keptMargin, "kept-4mm", S);
}

function shiftGroupCoordinates(g: NestGroup, fromMargin: number, toMargin: number): void {
  const delta = fromMargin - toMargin;
  if (Math.abs(delta) <= 1e-6) return;
  for (const s of g.sheets) {
    s.placed = s.placed.map((p) => ({ ...p, x: Number((p.x + delta).toFixed(2)), y: Number((p.y + delta).toFixed(2)) }));
    s.offcuts = s.offcuts.map((o) => ({ ...o, x: Number((o.x + delta).toFixed(2)), y: Number((o.y + delta).toFixed(2)) }));
  }
}

function shouldTryMinEdgeMarginFallback(
  baseGroup: NestGroup,
  rawItems: Item[],
  dims: { w: number; h: number },
  _S: Settings,
): boolean {
  if (baseGroup.unplaced > 0) return true;
  if (baseGroup.sheets.length >= 2) {
    const usable25Area = Math.max(1, (dims.w - 2 * NEST_MIN_EDGE_MARGIN_MM) * (dims.h - 2 * NEST_MIN_EDGE_MARGIN_MM));
    const totalArea = rawItems.reduce((sum, it) => sum + it.w * it.h, 0);
    if (totalArea <= (baseGroup.sheets.length - 1) * usable25Area) return true;
  }
  return false;
}

function tagMinSheetFallbackSheets(group: NestGroup, baseMargin: number): void {
  const stdMargin = Math.max(NEST_OTHER_EDGE_CLEARANCE, baseMargin);
  for (const s of group.sheets) {
    const realMin = measureSheetMinEdgeMarginMm(s, baseMargin);
    if (realMin !== null && realMin < stdMargin - 0.05) {
      s.minSheetMarginFallback = true;
      s.recommendedCutBitMm = 4;
      s.effectiveMarginMm = Number(Math.max(NEST_MIN_EDGE_MARGIN_MM, realMin).toFixed(2));
      s.effectiveGapMm = Math.max(SMART_BIT_4_GAP, measureSheetMinPartGapMm(s.placed) ?? SMART_BIT_4_GAP);
      s.bitDecisionReason = "kept-4mm";
    }
  }
}

/**
 * When rotatable (non-grain-locked) back panels have a side fitting inside
 * (usableShort, rawShort] (e.g. two 1216×1000 white backs on a 1220×2440 sheet),
 * normal orientation puts the 1216mm side along the 2440mm axis, requiring 2 sheets.
 * Trying them oriented across the short sheet axis lets `buildTightBackSheets`
 * stack them on 1 sheet whenever it strictly reduces the sheet count.
 */
function tryTightBackCrossAxisFallback(
  current: NestGroup,
  rawItems: Item[],
  key: string,
  dims: { w: number; h: number },
  S: Settings,
): NestGroup | null {
  if (S.grainLock || current.sheets.length < 2) return null;
  const rawShort = Math.min(dims.w, dims.h);
  const usable = usableSheetSize(dims.w, dims.h, S);
  const usableShort = Math.min(usable.width, usable.height);
  const shortIsW = dims.w <= dims.h;

  let tightCount = 0;
  const tightBacks: Item[] = [];
  const others: Item[] = [];
  for (const it of rawItems) {
    const longSide = Math.max(it.w, it.h);
    const canRot = !it.part.grain && (S.ignoreNoRotate === true || !it.part.noRotate);
    if (isBackPanelPart(it.part) && canRot && longSide > usableShort + 0.01 && longSide <= rawShort + 0.01) {
      tightCount++;
      const wantSwap = shortIsW ? it.w < it.h : it.h < it.w;
      tightBacks.push(
        wantSwap ? { ...it, w: it.h, h: it.w, baseRotated: !it.baseRotated } : it,
      );
    } else {
      others.push(it);
    }
  }
  if (tightCount < 1 || (tightCount < 2 && others.length === 0)) return null;

  const { sheets: tightSheets, remainingNormal } = buildTightBackSheets(
    tightBacks,
    others,
    0,
    key,
    dims.w,
    dims.h,
    S,
  );
  const [mat, thk, mid] = key.split("@");
  const restGroup =
    remainingNormal.length > 0
      ? nestGroupSync(orientItemsForSheet(remainingNormal, dims, S), key, { ...S, sheetW: dims.w, sheetH: dims.h })
      : null;
  if (restGroup && restGroup.unplaced > current.unplaced) return null;
  const totalSheets = tightSheets.length + (restGroup?.sheets.length ?? 0);
  const totalUnplaced = restGroup?.unplaced ?? 0;
  if (
    totalUnplaced > current.unplaced ||
    (totalUnplaced === current.unplaced && totalSheets >= current.sheets.length)
  ) {
    return null;
  }
  const restSheets = restGroup?.sheets ?? [];
  const combined = [...restSheets, ...tightSheets.map((s, idx) => ({ ...s, index: restSheets.length + idx }))];
  const totalArea = rawItems.reduce((a, i) => a + i.w * i.h, 0);
  return unpadGroupSlideGrooves(
    {
      key,
      material: mat as PartMaterial,
      matId: mid && mid !== "def" ? mid : null,
      thickness: parseFloat(thk),
      sheets: combined,
      partCount: rawItems.length,
      totalArea,
      avgUtil: combined.length ? combined.reduce((a, s) => a + s.util, 0) / combined.length : 0,
      unplaced: totalUnplaced,
      unplacedParts: restGroup?.unplacedParts ?? [],
      strategy: "tight-margin-back+packed",
      clampAxis: "X",
    },
    S,
  );
}

/** Exact Ø4mm bit kerf gap for paired zero-margin back/veneer sheets (e.g. 608 + 4 + 608 = 1220mm). */
const EXACT_BACK_PAIR_4MM_GAP = 4.0;
/** Exact Ø3mm T1 bit kerf gap for paired tight back/veneer sheets on Izzat (0.5 + 608 + 3 + 608 + 0.5 = 1220mm). */
const EXACT_BACK_PAIR_3MM_GAP = 3.0;
/** Outer X/Y edge margin (mm) kept around tight T1 Ø3mm veneer back sheets. */
const TIGHT_BACK_3MM_MARGIN_MM = 0.5;

/**
 * For back/veneer sheets (`material === "back"`), tries pairing two back panels tightly
 * whenever normal >=2.5mm Ø4mm margins cannot fit them together (e.g. 2×608mm on a 1220mm sheet).
 * Uses Izzat's T1 Ø3mm router (3.0mm gap + 0.5mm X/Y margin) when available; otherwise falls back
 * to the existing Ø4mm 4.0mm-gap / 0mm-margin pairing.
 * Returns the improved group ONLY when it strictly reduces unplaced count or sheet count.
 */
function tryZeroMarginBackPairFallback(
  current: NestGroup,
  rawItems: Item[],
  key: string,
  dims: { w: number; h: number },
  S: Settings,
  baseMargin: number,
): NestGroup {
  const [mat, thkStr, mid] = key.split("@");
  if (mat !== "back") return current;
  if (current.sheets.length < 2 && current.unplaced === 0) return current;
  const thk = parseFloat(thkStr);
  const t3Tool = resolveActiveProfileCutTool(S, 3, "back", thk);
  const useT1Back3mm = t3Tool.valid && t3Tool.toolNumber === 1;
  const pairBitMm: 3 | 4 = useT1Back3mm ? 3 : 4;
  const pairGapMm = useT1Back3mm ? EXACT_BACK_PAIR_3MM_GAP : EXACT_BACK_PAIR_4MM_GAP;
  const pairEdgeMarginMm = useT1Back3mm ? TIGHT_BACK_3MM_MARGIN_MM : 0;
  const strategyName = useT1Back3mm ? "tight-back-zero-margin-3mm" : "tight-back-zero-margin-4mm";

  if (!useT1Back3mm) {
    const canUse4mm =
      Number(S.bitDiameter || 4) <= 4 ||
      resolveActiveProfileCutTool(S, 4, "back", thk).valid;
    if (!canUse4mm) return current;
  }

  const backIndices: number[] = [];
  for (let i = 0; i < rawItems.length; i++) {
    if (isBackPanelPart(rawItems[i].part)) backIndices.push(i);
  }
  if (backIndices.length < 2) return current;

  const rawW = dims.w;
  const rawH = dims.h;
  const rawArea = Math.max(1, rawW * rawH);
  const minNormalFitGap = SMART_BIT_4_GAP;
  const minNormalMargin = NEST_MIN_EDGE_MARGIN_MM;

  type Ori = { idx: number; span: number; cross: number; rot: boolean };
  type BackPair = { a: Ori; b: Ori; rowCross: number; gapUsed: number };

  const buildForAxis = (axis: "x" | "y"): NestGroup | null => {
    const rawSpan = axis === "x" ? rawW : rawH;
    const rawCross = axis === "x" ? rawH : rawW;
    const normalThreshold = rawSpan - 2 * minNormalMargin;

    const usableSpan = rawSpan - 2 * pairEdgeMarginMm;
    const usableCross = rawCross - 2 * pairEdgeMarginMm;

    const getOris = (idx: number): Ori[] => {
      const it = rawItems[idx];
      const out: Ori[] = [];
      const nSpan = axis === "x" ? it.w : it.h;
      const nCross = axis === "x" ? it.h : it.w;
      if (nSpan <= usableSpan + 0.01 && nCross <= usableCross + 0.01) {
        out.push({ idx, span: nSpan, cross: nCross, rot: false });
      }
      const canRot = !S.grainLock && it.canRotate && Math.abs(it.w - it.h) > 0.01;
      if (canRot && nCross <= usableSpan + 0.01 && nSpan <= usableCross + 0.01) {
        out.push({ idx, span: nCross, cross: nSpan, rot: true });
      }
      return out;
    };

    const used = new Set<number>();
    const pairs: BackPair[] = [];

    // Greedily pick best tight zero-margin pairs (highest span fill, then closest cross lengths).
    while (true) {
      let bestPair: BackPair | null = null;
      let bestScore = -Infinity;
      for (let ii = 0; ii < backIndices.length; ii++) {
        const idxA = backIndices[ii];
        if (used.has(idxA)) continue;
        const orisA = getOris(idxA);
        if (!orisA.length) continue;
        for (let jj = ii + 1; jj < backIndices.length; jj++) {
          const idxB = backIndices[jj];
          if (used.has(idxB)) continue;
          const orisB = getOris(idxB);
          if (!orisB.length) continue;
          for (const oa of orisA) {
            for (const ob of orisB) {
              const spanSum = oa.span + ob.span;
              // Must fit with pairGapMm gap and pairEdgeMarginMm X/Y edge margin...
              if (spanSum + pairGapMm > usableSpan + 0.01) continue;
              // ...and NOT already fit inside normal >=2.5mm margins + 4.01mm gap.
              if (spanSum + minNormalFitGap <= normalThreshold + 0.01) continue;
              const gapUsed = usableSpan - spanSum;
              const rowCross = Math.max(oa.cross, ob.cross);
              const crossDiff = Math.abs(oa.cross - ob.cross);
              const score = spanSum * 10 - crossDiff * 2 + rowCross * 0.05;
              if (score > bestScore) {
                bestScore = score;
                bestPair = { a: oa, b: ob, rowCross, gapUsed };
              }
            }
          }
        }
      }
      if (!bestPair) break;
      used.add(bestPair.a.idx);
      used.add(bestPair.b.idx);
      pairs.push(bestPair);
    }

    if (pairs.length === 0) return null;

    // Pack pair rows tightly along the cross axis (largest rowCross first, First-Fit Decreasing).
    pairs.sort((p1, p2) => p2.rowCross - p1.rowCross);
    const bins: { rows: BackPair[]; usedCross: number }[] = [];
    for (const pair of pairs) {
      let placed = false;
      for (const bin of bins) {
        const nextUsed = bin.usedCross + pairGapMm + pair.rowCross;
        if (nextUsed <= usableCross + 0.01) {
          bin.rows.push(pair);
          bin.usedCross = nextUsed;
          placed = true;
          break;
        }
      }
      if (!placed) {
        bins.push({ rows: [pair], usedCross: pair.rowCross });
      }
    }

    const pairSheets: Sheet[] = bins.map((bin, bi) => {
      const placed: PlacedPart[] = [];
      let usedArea = 0;
      const spareCross = Math.max(0, usableCross - bin.usedCross);
      // Keep tight T1 Ø3mm sheets anchored at exact 0.5mm X/Y margin; center Ø4mm sheets when slack permits.
      let cursorCross = useT1Back3mm ? pairEdgeMarginMm : roundMm2(pairEdgeMarginMm + spareCross / 2);
      for (const row of bin.rows) {
        const itA = rawItems[row.a.idx];
        const itB = rawItems[row.b.idx];
        const wA = axis === "x" ? row.a.span : row.a.cross;
        const hA = axis === "x" ? row.a.cross : row.a.span;
        const wB = axis === "x" ? row.b.span : row.b.cross;
        const hB = axis === "x" ? row.b.cross : row.b.span;

        const rawStartA = pairEdgeMarginMm;
        const rawStartB = roundMm2(rawSpan - pairEdgeMarginMm - row.b.span);
        const rawXA = axis === "x" ? rawStartA : cursorCross;
        const rawYA = axis === "x" ? cursorCross : rawStartA;
        const rawXB = axis === "x" ? rawStartB : cursorCross;
        const rawYB = axis === "x" ? cursorCross : rawStartB;

        placed.push({
          part: itA.part,
          x: roundMm2(rawXA - baseMargin),
          y: roundMm2(rawYA - baseMargin),
          w: wA,
          h: hA,
          rotated: Boolean(itA.baseRotated) !== row.a.rot,
        });
        placed.push({
          part: itB.part,
          x: roundMm2(rawXB - baseMargin),
          y: roundMm2(rawYB - baseMargin),
          w: wB,
          h: hB,
          rotated: Boolean(itB.baseRotated) !== row.b.rot,
        });
        usedArea += wA * hA + wB * hB;
        cursorCross = roundMm2(cursorCross + row.rowCross + pairGapMm);
      }
      const effGap = Number(
        Math.max(pairGapMm, measureSheetMinPartGapMm(placed) ?? pairGapMm).toFixed(2),
      );
      const sObj: Sheet = {
        index: bi,
        key,
        material: "back",
        matId: mid && mid !== "def" ? mid : null,
        thickness: thk,
        sheetW: rawW,
        sheetH: rawH,
        placed,
        offcuts: [],
        util: Math.min(1, usedArea / rawArea),
        usedArea,
        strategy: strategyName,
        tightMarginBack: true,
        zeroMarginBackPair: true,
        recommendedCutBitMm: pairBitMm,
        effectiveGapMm: effGap,
        effectiveMarginMm: pairEdgeMarginMm,
        bitDecisionReason: useT1Back3mm ? "tight-back-3mm" : "kept-4mm",
        ...(useT1Back3mm
          ? {
              assignedCutToolNumber: t3Tool.toolNumber ?? 1,
              assignedToolDiameterMm: t3Tool.diameter ?? 3,
            }
          : {}),
      };
      return sObj;
    });

    const leftoverItems = rawItems.filter((_, idx) => !used.has(idx));
    let restGroup: NestGroup | null = null;
    if (leftoverItems.length > 0) {
      const S4Rest: Settings = {
        ...S,
        bitDiameter: Math.min(Number(S.bitDiameter || 4), 4),
        partClearance: SMART_BIT_4_GAP,
        sheetMargin: baseMargin,
      };
      restGroup = packGroupSyncCore(leftoverItems, key, dims, S4Rest, []);
    }

    const totalSheets = pairSheets.length + (restGroup?.sheets.length ?? 0);
    const totalUnplaced = restGroup?.unplaced ?? 0;
    const improves =
      totalUnplaced < current.unplaced ||
      (totalUnplaced === current.unplaced && totalSheets < current.sheets.length);
    if (!improves) return null;

    const restSheets = restGroup?.sheets ?? [];
    const combined: Sheet[] = [
      ...pairSheets,
      ...restSheets.map((s, idx) => ({ ...s, index: pairSheets.length + idx })),
    ];
    const totalArea = rawItems.reduce((a, i) => a + i.w * i.h, 0);
    return unpadGroupSlideGrooves(
      {
        key,
        material: "back",
        matId: mid && mid !== "def" ? mid : null,
        thickness: thk,
        sheets: combined,
        partCount: rawItems.length,
        totalArea,
        avgUtil: combined.length ? combined.reduce((a, s) => a + s.util, 0) / combined.length : 0,
        unplaced: totalUnplaced,
        unplacedParts: restGroup?.unplacedParts ?? [],
        strategy: strategyName,
        clampAxis: axis === "y" ? "Y" : "X",
      },
      S,
    );
  };

  let best = current;
  for (const axis of ["x", "y"] as const) {
    const cand = buildForAxis(axis);
    if (!cand) continue;
    const better =
      cand.unplaced < best.unplaced ||
      (cand.unplaced === best.unplaced && cand.sheets.length < best.sheets.length);
    if (better) best = cand;
  }
  return best;
}

/**
 * Ensures the sheet count does NOT increase because of default 4.01/6.01/10mm
 * margins: tries relaxing margins down to the >=2.5mm minimum (and Ø4mm/4.01mm
 * gap when valid) across BOTH clamp axes and cross-axis tight-back packing,
 * keeping the candidate ONLY when it strictly reduces unplaced parts or sheets.
 */
function packGroupSyncCore(
  rawItems: Item[],
  key: string,
  dims: { w: number; h: number },
  SRun: Settings,
  offcutSheets: Sheet[],
): NestGroup {
  const orientedForStock = orientItemsForSheet(rawItems, dims, SRun);
  const direction = chooseNestDirection(orientedForStock, dims, SRun);
  const remainingOriented =
    offcutSheets.length > 0
      ? orientItemsForSheet(prepackSavedOffcuts(rawItems, key, SRun, direction).remaining, dims, SRun)
      : orientedForStock;
  const runRaw = (itemsList: Item[], dir: Settings["nestDirection"]): { group: NestGroup; S2: Settings } => {
    const itemsInFrame = dir === "Y" ? itemsList.map((i) => ({ ...i, w: i.h, h: i.w })) : itemsList;
    const S2 = makeFrameSettings(SRun, dims, dir);
    const res = nestGroupSync(itemsInFrame, key, S2);
    res.clampAxis = dir;
    return { group: res, S2 };
  };
  const finalizeDir = (raw: { group: NestGroup; S2: Settings }): NestGroup => {
    const res = raw.group;
    res.sheets.forEach((s) => {
      s.sheetW = dims.w;
      s.sheetH = dims.h;
    });
    if (res.clampAxis === "Y") untransposeGroup(res);
    optimizeSheetsBottomLeft(res.sheets, SRun);
    return res;
  };
  let g: NestGroup;
  if (remainingOriented.length === 0 && offcutSheets.length > 0) {
    const [mat, thk, mid] = key.split("@");
    g = {
      key,
      material: mat as PartMaterial,
      matId: mid && mid !== "def" ? mid : null,
      thickness: parseFloat(thk),
      sheets: [],
      partCount: 0,
      totalArea: 0,
      avgUtil: 0,
      unplaced: 0,
      unplacedParts: [],
      strategy: "offcut-reuse",
      clampAxis: direction,
    };
  } else {
    const altDir: Settings["nestDirection"] = direction === "X" ? "Y" : "X";
    const canCapKicks = SRun.kickInNesting !== false && SRun.kickFitExistingSheets !== false;
    const mainOriented = canCapKicks ? remainingOriented.filter((it) => !isToeKickPart(it.part)) : [];
    const kickOriented = canCapKicks ? remainingOriented.filter((it) => isToeKickPart(it.part)) : [];

    if (canCapKicks && mainOriented.length === 0 && kickOriented.length > 0 && offcutSheets.length === 0) {
      // Never open a new sheet for a toe-kick-only material group; list them as skipped toe kicks.
      const [mat, thk, mid] = key.split("@");
      g = {
        key,
        material: mat as PartMaterial,
        matId: mid && mid !== "def" ? mid : null,
        thickness: parseFloat(thk),
        sheets: [],
        partCount: 0,
        totalArea: 0,
        avgUtil: 0,
        unplaced: 0,
        unplacedParts: [],
        deferredParts: toDeferredParts(kickOriented),
        kickCapSheetsSaved: 1,
        strategy: "kick-skipped-no-main",
        clampAxis: direction,
      };
    } else if (canCapKicks && mainOriented.length > 0 && kickOriented.length > 0) {
      const dirsToTry: Settings["nestDirection"][] = [direction];
      if (fitsInDirection(mainOriented, dims, SRun, altDir) > 0) dirsToTry.push(altDir);

      let bestMainRaw: { group: NestGroup; S2: Settings; dir: Settings["nestDirection"] } | null = null;
      let bestCapped: ReturnType<typeof fitBestToeKicksIntoMainSheets> = null;
      let bestMainSheets = Infinity;

      for (const dir of dirsToTry) {
        const mainRaw = runRaw(mainOriented, dir);
        if (!mainRaw.group.sheets.length) continue;
        const mUnplaced = mainRaw.group.unplaced;
        const bestUnplaced = bestMainRaw ? bestMainRaw.group.unplaced : Infinity;
        if (mUnplaced > bestUnplaced) continue;
        if (mUnplaced === bestUnplaced && mainRaw.group.sheets.length > bestMainSheets) continue;

        if (!bestMainRaw || mUnplaced < bestUnplaced || mainRaw.group.sheets.length < bestMainSheets) {
          bestMainRaw = { group: mainRaw.group, S2: mainRaw.S2, dir };
          bestMainSheets = mainRaw.group.sheets.length;
          bestCapped = null;
        }

        const mainItemsFrame = dir === "Y" ? mainOriented.map((i) => ({ ...i, w: i.h, h: i.w })) : mainOriented;
        const kickItemsFrame = dir === "Y" ? kickOriented.map((i) => ({ ...i, w: i.h, h: i.w })) : kickOriented;
        const capped = fitBestToeKicksIntoMainSheets(
          mainRaw.group,
          mainItemsFrame,
          kickItemsFrame,
          mainRaw.S2,
          dir,
          dims,
          mainRaw.group.sheets.length,
          SRun,
        );
        if (!capped) continue;
        const betterCap =
          !bestCapped ||
          capped.packedKickArea > bestCapped.packedKickArea + 0.5 ||
          (Math.abs(capped.packedKickArea - bestCapped.packedKickArea) <= 0.5 &&
            capped.packedKickCount > bestCapped.packedKickCount);
        if (betterCap) bestCapped = capped;
      }

      if (bestCapped) {
        if (bestCapped.deferredCount > 0) {
          const usableBase = usableSheetSize(dims.w, dims.h, SRun);
          const allRealArea = remainingOriented.reduce((sum, it) => sum + it.w * it.h, 0);
          const minExtra = Math.max(
            1,
            Math.ceil(allRealArea / Math.max(1, usableBase.width * usableBase.height) - 1e-6) - bestCapped.group.sheets.length,
          );
          bestCapped.group.kickCapSheetsSaved = minExtra;
        } else {
          bestCapped.group.kickCapSheetsSaved = 0;
        }
        g = bestCapped.group;
      } else if (bestMainRaw) {
        const fallbackGroup = finalizeDir({ group: bestMainRaw.group, S2: bestMainRaw.S2 });
        fallbackGroup.deferredParts = toDeferredParts(kickOriented);
        fallbackGroup.kickCapSheetsSaved = 1;
        g = fallbackGroup;
      } else {
        g = finalizeDir(runRaw(remainingOriented, direction));
      }
    } else {
      const canRunAlt = fitsInDirection(remainingOriented, dims, SRun, altDir) > 0;
      g = finalizeDir(runRaw(remainingOriented, direction));
      if (canRunAlt) {
        const alt = finalizeDir(runRaw(remainingOriented, altDir));
        g = pickBetterGroup(g, alt);
      }
    }

    if (!g.strategy.endsWith("]")) g.strategy = `${g.strategy} [${g.clampAxis}]`;
  }
  return unpadGroupSlideGrooves(finalizeGroupWithOffcuts(g, offcutSheets, rawItems), SRun);
}

/** Stamps Ø6mm on non-exempt sheets and keeps any exempt oversized back sheet (<2.5mm) on Ø4mm. */
function stampGroup6mmRespectingExemptBacks(
  group: NestGroup,
  baseMargin: number,
  targetMargin: number,
  S: Settings,
): void {
  const stdThreshold = Math.max(SMART_BIT_6_GAP, baseMargin);
  for (const s of group.sheets) {
    const realMargin = measureSheetMinEdgeMarginMm(s, baseMargin);
    if (
      sheetHasExemptBackBelowMin(s, baseMargin) ||
      (realMargin !== null && realMargin < NEST_MIN_EDGE_MARGIN_MM - 0.001)
    ) {
      stampSheetBitMeta(s, baseMargin, 4, SMART_BIT_4_GAP, Math.max(0, realMargin ?? 0), "kept-4mm", S);
      continue;
    }
    const effMargin = Number(
      Math.max(
        NEST_MIN_EDGE_MARGIN_MM,
        realMargin !== null ? Math.min(realMargin, Math.max(SMART_BIT_6_GAP, targetMargin)) : targetMargin,
      ).toFixed(2),
    );
    s.minSheetMarginFallback = effMargin < stdThreshold - 0.05 ? true : undefined;
    stampSheetBitMeta(s, baseMargin, 6, SMART_BIT_6_GAP, effMargin, "group-6mm", S);
  }
}

/**
 * Shared Stages 2–4 resolver used identically by BOTH fast (sync) and live (async) nesting:
 *   - If best6 already ties/beats best4 -> pick best6 (or expanded best4 if faster).
 *   - Otherwise, try relaxing Ø6mm outer margin (4.01mm -> 2.5mm, keeping strict 6.01mm part gap)
 *     to match or beat best4's minimum sheet count.
 *   - If Ø6mm still needs more sheets -> pick best4 and test every non-exempt Ø4mm sheet
 *     one by one to upgrade it to Ø6mm (roomy margin first, down to 2.5mm outer margin).
 */
function finalize46Selection(
  best4: NestGroup,
  best6Initial: NestGroup | null,
  plist: Part[],
  key: string,
  dims: { w: number; h: number },
  S: Settings,
  baseMargin: number,
  prevMargin: number,
  newMargin: number,
  group6ToolValid: boolean,
): NestGroup {
  const tiesOrBeats = (cand: NestGroup, ref: NestGroup) =>
    cand.unplaced < ref.unplaced ||
    (cand.unplaced === ref.unplaced && cand.sheets.length <= ref.sheets.length);
  const strictlyBeats = (cand: NestGroup, ref: NestGroup) =>
    cand.unplaced < ref.unplaced ||
    (cand.unplaced === ref.unplaced && cand.sheets.length < ref.sheets.length);

  let best6: NestGroup | null = best6Initial;
  let chosenMargin6 = newMargin;

  // Step 2b: If roomy Ø6mm needed more sheets than best4, try relaxing Ø6mm outer margin (4.01mm -> 2.5mm)
  // while keeping strict 6.01mm gap between parts so Ø6mm gets every chance to match best4's sheet count.
  // Never relax outer margin down to 2.5mm solely to fit toe-kick parts.
  const groupHasCappedKicks =
    S.kickInNesting !== false &&
    S.kickFitExistingSheets !== false &&
    plist.some((p) => isToeKickPart(p));
  if (!groupHasCappedKicks && group6ToolValid && best4.sheets.length > 0 && (!best6 || !tiesOrBeats(best6, best4))) {
    const relaxedMargins: number[] = [];
    if (baseMargin > SMART_BIT_4_GAP + 0.01 && baseMargin < newMargin - 0.01) relaxedMargins.push(baseMargin);
    if (newMargin > SMART_BIT_4_GAP + 0.01) relaxedMargins.push(SMART_BIT_4_GAP);
    relaxedMargins.push(NEST_MIN_EDGE_MARGIN_MM);
    const items6 = padItemsForSlideGroove(expand(plist, { ...S, bitDiameter: 6, partClearance: SMART_BIT_6_GAP }), SMART_BIT_6_GAP);

    for (const tryMargin of relaxedMargins) {
      const prevFloor = activeMinEdgeFloor;
      let candRelax: NestGroup | null = null;
      try {
        activeMinEdgeFloor = NEST_MIN_EDGE_MARGIN_MM;
        const S6Rel: Settings = { ...S, bitDiameter: 6, partClearance: SMART_BIT_6_GAP, sheetMargin: tryMargin };
        candRelax = packGroupSyncCore(items6, key, dims, S6Rel, []);
      } finally {
        activeMinEdgeFloor = prevFloor;
      }
      if (candRelax && tiesOrBeats(candRelax, best4)) {
        shiftGroupCoordinates(candRelax, tryMargin, baseMargin);
        best6 = candRelax;
        chosenMargin6 = tryMargin;
        break;
      }
    }
  }

  // Step 3: If Ø6mm ties or beats Ø4mm on sheet count, choose Ø6mm (keeping any exempt oversized backs on Ø4mm).
  if (group6ToolValid && best6 && tiesOrBeats(best6, best4)) {
    stampGroup6mmRespectingExemptBacks(best6, baseMargin, chosenMargin6, S);
    let winner: NestGroup = best6;

    if (!strictlyBeats(best6, best4)) {
      const maxOffcutArea = (grp: NestGroup) =>
        grp.sheets.reduce(
          (best, sh) =>
            Math.max(
              best,
              sh.offcuts.reduce((sb, o) => Math.max(sb, o.w * o.h), 0),
            ),
          0,
        );
      const expandedBase: NestGroup = {
        ...best4,
        sheets: best4.sheets.map((s) => ({
          ...s,
          placed: s.placed.map((p) => ({ ...p })),
          offcuts: s.offcuts.map((o) => ({ ...o })),
        })),
      };
      expandedBase.sheets.forEach((s) =>
        tryUpgradeSingleSheetTo6mm(s, S, s.minSheetMarginFallback ? NEST_MIN_EDGE_MARGIN_MM : prevMargin),
      );
      const allEligibleUpgraded = expandedBase.sheets.every((s) => {
        if (s.recommendedCutBitMm === 6) return true;
        if (sheetHasExemptBackBelowMin(s, baseMargin)) return true;
        const m = measureSheetMinEdgeMarginMm(s, baseMargin);
        return m !== null && m < NEST_MIN_EDGE_MARGIN_MM - 0.001;
      });
      if (allEligibleUpgraded) {
        const expMinMargin = expandedBase.sheets.reduce(
          (m, sh) => Math.min(m, sh.effectiveMarginMm ?? baseMargin),
          Infinity,
        );
        const best6MinMargin = best6.sheets.reduce(
          (m, sh) => Math.min(m, sh.effectiveMarginMm ?? baseMargin),
          Infinity,
        );
        const expFallbacks = expandedBase.sheets.filter((sh) => sh.minSheetMarginFallback).length;
        const best6Fallbacks = best6.sheets.filter((sh) => sh.minSheetMarginFallback).length;
        if (expFallbacks <= best6Fallbacks && expMinMargin >= best6MinMargin - 0.05) {
          const expTime = estimateGroupCutTimeSec(expandedBase, 6, S);
          const candTime = estimateGroupCutTimeSec(best6, 6, S);
          const expFaster = expTime < candTime * 0.99;
          const timeClose = Math.abs(expTime - candTime) <= Math.max(expTime, candTime) * 0.01;
          if (expFaster || (timeClose && maxOffcutArea(expandedBase) > maxOffcutArea(best6))) {
            winner = expandedBase;
          }
        }
      }
    }

    const anyExempt4 = winner.sheets.some((s) => s.recommendedCutBitMm === 4);
    const anyMin25 = winner.sheets.some((s) => s.minSheetMarginFallback);
    if (!winner.strategy.includes("6mm")) {
      winner.strategy = anyExempt4 ? `${winner.strategy} · 4/6mm` : `${winner.strategy} · 6mm`;
    }
    if (anyMin25 && !winner.strategy.includes("≥2.5mm")) {
      winner.strategy = `${winner.strategy} · ≥2.5mm`;
    }
    return winner;
  }

  // Step 4: Ø4mm won on minimum sheet count — inspect every sheet one by one for a Ø6mm upgrade.
  for (const s of best4.sheets) {
    if (group6ToolValid) {
      tryUpgradeSingleSheetTo6mm(s, S, s.minSheetMarginFallback ? NEST_MIN_EDGE_MARGIN_MM : prevMargin);
    } else {
      const keptMargin = s.minSheetMarginFallback
        ? Math.max(NEST_MIN_EDGE_MARGIN_MM, measureSheetMinEdgeMarginMm(s, baseMargin) ?? NEST_MIN_EDGE_MARGIN_MM)
        : prevMargin;
      stampSheetBitMeta(s, baseMargin, 4, SMART_BIT_4_GAP, keptMargin, "kept-4mm-tool-invalid", S);
    }
  }
  const any6 = best4.sheets.some((s) => s.recommendedCutBitMm === 6);
  const anyMin25 = best4.sheets.some((s) => s.minSheetMarginFallback);
  if (!best4.strategy.includes("4mm") && !best4.strategy.includes("6mm")) {
    best4.strategy = any6 ? `${best4.strategy} · 4/6mm` : `${best4.strategy} · 4mm`;
  }
  if (anyMin25 && !best4.strategy.includes("≥2.5mm")) {
    best4.strategy = `${best4.strategy} · ≥2.5mm`;
  }
  return best4;
}

function tryMinimizeSheetCountWithFloor(
  current: NestGroup,
  rawItems: Item[],
  key: string,
  dims: { w: number; h: number },
  S: Settings,
  baseMargin: number,
): NestGroup {
  let g = current;
  const [mat, thk] = key.split("@");
  const canUse4mm =
    Number(S.bitDiameter || 4) <= 4 ||
    resolveActiveProfileCutTool(S, 4, mat as PartMaterial, parseFloat(thk)).valid;

  const groupHasCappedKicks =
    S.kickInNesting !== false &&
    S.kickFitExistingSheets !== false &&
    rawItems.some((it) => isToeKickPart(it.part));
  if (!groupHasCappedKicks && shouldTryMinEdgeMarginFallback(g, rawItems, dims, S)) {
    const prevFloor = activeMinEdgeFloor;
    try {
      activeMinEdgeFloor = NEST_MIN_EDGE_MARGIN_MM;
      const SMin: Settings = {
        ...S,
        bitDiameter: canUse4mm ? Math.min(Number(S.bitDiameter || 4), 4) : S.bitDiameter,
        partClearance: canUse4mm
          ? SMART_BIT_4_GAP
          : Math.max(SMART_BIT_4_GAP, Number(S.partClearance || SMART_BIT_4_GAP)),
        sheetMargin: NEST_MIN_EDGE_MARGIN_MM,
      };
      const minOriented = orientItemsForSheet(rawItems, dims, SMin);
      const minDir = chooseNestDirection(minOriented, dims, SMin);
      const altDir: Settings["nestDirection"] = minDir === "X" ? "Y" : "X";
      const dirsToTry: Settings["nestDirection"][] = [minDir];
      if (fitsInDirection(minOriented, dims, SMin, altDir) > 0) dirsToTry.push(altDir);

      let bestCand: NestGroup | null = null;
      for (const dir of dirsToTry) {
        const itemsInFrame = dir === "Y" ? minOriented.map((i) => ({ ...i, w: i.h, h: i.w })) : minOriented;
        const S2Min = makeFrameSettings(SMin, dims, dir);
        const minRes = nestGroupSync(itemsInFrame, key, S2Min);
        minRes.clampAxis = dir;
        minRes.sheets.forEach((s) => {
          s.sheetW = dims.w;
          s.sheetH = dims.h;
        });
        if (minRes.clampAxis === "Y") untransposeGroup(minRes);
        optimizeSheetsBottomLeft(minRes.sheets, SMin);
        const candFinal = unpadGroupSlideGrooves(finalizeGroupWithOffcuts(minRes, [], rawItems), SMin);
        bestCand = bestCand ? pickBetterGroup(bestCand, candFinal) : candFinal;
      }

      if (bestCand && bestCand.sheets.length >= 2) {
        const tightCrossMin = tryTightBackCrossAxisFallback(bestCand, rawItems, key, dims, SMin);
        if (tightCrossMin) bestCand = tightCrossMin;
      }

      if (
        bestCand &&
        (bestCand.unplaced < g.unplaced ||
          (bestCand.unplaced === g.unplaced && bestCand.sheets.length < g.sheets.length))
      ) {
        shiftGroupCoordinates(bestCand, NEST_MIN_EDGE_MARGIN_MM, baseMargin);
        tagMinSheetFallbackSheets(bestCand, baseMargin);
        if (!bestCand.strategy.includes("min-margin") && !bestCand.strategy.includes("≥2.5mm")) {
          bestCand.strategy = `${bestCand.strategy} · ≥2.5mm`;
        }
        g = bestCand;
      } else if (g.sheets.length >= 2) {
        const tightCrossMin = tryTightBackCrossAxisFallback(g, rawItems, key, dims, SMin);
        if (tightCrossMin) {
          shiftGroupCoordinates(tightCrossMin, NEST_MIN_EDGE_MARGIN_MM, baseMargin);
          tagMinSheetFallbackSheets(tightCrossMin, baseMargin);
          if (!tightCrossMin.strategy.includes("≥2.5mm")) {
            tightCrossMin.strategy = `${tightCrossMin.strategy} · ≥2.5mm`;
          }
          g = tightCrossMin;
        }
      }
    } finally {
      activeMinEdgeFloor = prevFloor;
    }
  }

  if (g.sheets.length >= 2) {
    const tightCross = tryTightBackCrossAxisFallback(g, rawItems, key, dims, S);
    if (tightCross) g = tightCross;
  }
  return g;
}

/* ---- async API with live progress/snapshots and stop support ---- */

export interface NestRunProgress {
  running: boolean;
  phase: string;
  done: number;
  total: number;
  strategyDone?: number;
  strategyTotal?: number;
  groups: NestGroup[];
}

export async function runNesting(
  parts: Part[],
  S: Settings,
  onProgress: (p: NestRunProgress) => void,
  shouldStop: () => boolean,
): Promise<NestGroup[]> {
  const prevObjective = activeNestObjective;
  activeNestObjective = S.nestObjective ?? "min_sheets";
  try {
  const groups: NestGroup[] = [];
  const entries = [...groupParts(parts, S).entries()];
  const total = entries.length;
  let done = 0;
  const auto6mmEnabled = shouldAutoOptimize6mm(S);
  const baseMargin = Math.max(0, Number(S.sheetMargin ?? NEST_OTHER_EDGE_CLEARANCE));

  const packSingleGroup = async (
    key: string,
    plist: Part[],
    runS: Settings,
    labelPrefix: string,
    budgetCapMs?: number,
  ): Promise<{ group: NestGroup; rawItems: Item[]; offcutSheets: Sheet[] }> => {
    const clr = runS.partClearance || runS.bitDiameter * 1.05;
    const rawItems = padItemsForSlideGroove(expand(plist, runS), clr);
    const dims = dimsForGroup(key, runS);
    const orientedForStock = orientItemsForSheet(rawItems, dims, runS);
    const direction = chooseNestDirection(orientedForStock, dims, runS);
    const { offcutSheets, remaining } = prepackSavedOffcuts(rawItems, key, runS, direction);
    const remainingOriented = orientItemsForSheet(remaining, dims, runS);
    const runDirRawAsync = async (
      itemsList: Item[],
      dir: Settings["nestDirection"],
      budgetOverrideMs?: number,
      phaseLabel?: string,
    ): Promise<{ group: NestGroup; S2: Settings }> => {
      const itemsInFrame = dir === "Y" ? itemsList.map((i) => ({ ...i, w: i.h, h: i.w })) : itemsList;
      const S2 = makeFrameSettings(runS, dims, dir);
      const effectiveBudget = budgetCapMs != null
        ? Math.min(budgetCapMs, budgetOverrideMs ?? Math.max(300, runS.timeBudget * 1000))
        : budgetOverrideMs;
      const res = await nestGroupBudget(
        itemsInFrame,
        key,
        S2,
        shouldStop,
        (strategyDone, strategyTotal) => {
          if (shouldStop()) return;
          onProgress({
            running: true,
            phase: `${phaseLabel ?? `${labelPrefix} ${key}`} (${dir}) — testing layout ${strategyDone}/${strategyTotal}`,
            done,
            total,
            strategyDone,
            strategyTotal,
            groups: [...groups],
          });
        },
        effectiveBudget,
      );
      res.clampAxis = dir;
      return { group: res, S2 };
    };
    const finalizeDirAsync = (raw: { group: NestGroup; S2: Settings }): NestGroup => {
      const res = raw.group;
      res.sheets.forEach((s) => {
        s.sheetW = dims.w;
        s.sheetH = dims.h;
      });
      if (res.clampAxis === "Y") untransposeGroup(res);
      optimizeSheetsBottomLeft(res.sheets, runS);
      return res;
    };
    let g: NestGroup;
    if (remainingOriented.length === 0 && offcutSheets.length > 0) {
      const [mat, thk, mid] = key.split("@");
      g = {
        key,
        material: mat as PartMaterial,
        matId: mid && mid !== "def" ? mid : null,
        thickness: parseFloat(thk),
        sheets: [],
        partCount: 0,
        totalArea: 0,
        avgUtil: 0,
        unplaced: 0,
        unplacedParts: [],
        strategy: "offcut-reuse",
        clampAxis: direction,
      };
    } else {
      const altDir: Settings["nestDirection"] = direction === "X" ? "Y" : "X";
      const canCapKicks = runS.kickInNesting !== false && runS.kickFitExistingSheets !== false;
      const mainOriented = canCapKicks ? remainingOriented.filter((it) => !isToeKickPart(it.part)) : [];
      const kickOriented = canCapKicks ? remainingOriented.filter((it) => isToeKickPart(it.part)) : [];

      if (canCapKicks && mainOriented.length === 0 && kickOriented.length > 0 && offcutSheets.length === 0) {
        // Never open a new sheet for a toe-kick-only material group; list them as skipped toe kicks.
        const [mat, thk, mid] = key.split("@");
        g = {
          key,
          material: mat as PartMaterial,
          matId: mid && mid !== "def" ? mid : null,
          thickness: parseFloat(thk),
          sheets: [],
          partCount: 0,
          totalArea: 0,
          avgUtil: 0,
          unplaced: 0,
          unplacedParts: [],
          deferredParts: toDeferredParts(kickOriented),
          kickCapSheetsSaved: 1,
          strategy: "kick-skipped-no-main",
          clampAxis: direction,
        };
      } else if (canCapKicks && mainOriented.length > 0 && kickOriented.length > 0) {
        const dirsToTry: Settings["nestDirection"][] = [direction];
        if (fitsInDirection(mainOriented, dims, runS, altDir) > 0) dirsToTry.push(altDir);
        const rawBudget = budgetCapMs ?? Math.max(300, runS.timeBudget * 1000);
        const perAxisBudgetMs = dirsToTry.length > 1 ? Math.max(250, Math.floor(rawBudget / 2)) : undefined;

        let bestMainRaw: { group: NestGroup; S2: Settings; dir: Settings["nestDirection"] } | null = null;
        let bestCapped: ReturnType<typeof fitBestToeKicksIntoMainSheets> = null;
        let bestMainSheets = Infinity;

        for (const dir of dirsToTry) {
          if (shouldStop()) break;
          const mainRaw = await runDirRawAsync(mainOriented, dir, perAxisBudgetMs, `${labelPrefix} main parts (${key})`);
          if (!mainRaw.group.sheets.length) continue;
          const mUnplaced = mainRaw.group.unplaced;
          const bestUnplaced = bestMainRaw ? bestMainRaw.group.unplaced : Infinity;
          if (mUnplaced > bestUnplaced) continue;
          if (mUnplaced === bestUnplaced && mainRaw.group.sheets.length > bestMainSheets) continue;

          if (!bestMainRaw || mUnplaced < bestUnplaced || mainRaw.group.sheets.length < bestMainSheets) {
            bestMainRaw = { group: mainRaw.group, S2: mainRaw.S2, dir };
            bestMainSheets = mainRaw.group.sheets.length;
            bestCapped = null;
          }

          onProgress({
            running: true,
            phase: `Fitting toe kicks into ${mainRaw.group.sheets.length} main sheet(s) (${key})`,
            done,
            total,
            groups: [...groups],
          });
          await yield0();

          const mainItemsFrame = dir === "Y" ? mainOriented.map((i) => ({ ...i, w: i.h, h: i.w })) : mainOriented;
          const kickItemsFrame = dir === "Y" ? kickOriented.map((i) => ({ ...i, w: i.h, h: i.w })) : kickOriented;
          const capped = fitBestToeKicksIntoMainSheets(
            mainRaw.group,
            mainItemsFrame,
            kickItemsFrame,
            mainRaw.S2,
            dir,
            dims,
            mainRaw.group.sheets.length,
            runS,
          );
          if (!capped) continue;
          const betterCap =
            !bestCapped ||
            capped.packedKickArea > bestCapped.packedKickArea + 0.5 ||
            (Math.abs(capped.packedKickArea - bestCapped.packedKickArea) <= 0.5 &&
              capped.packedKickCount > bestCapped.packedKickCount);
          if (betterCap) bestCapped = capped;
        }

        if (bestCapped) {
          if (bestCapped.deferredCount > 0) {
            const usableBase = usableSheetSize(dims.w, dims.h, runS);
            const allRealArea = remainingOriented.reduce((sum, it) => sum + it.w * it.h, 0);
            const minExtra = Math.max(
              1,
              Math.ceil(allRealArea / Math.max(1, usableBase.width * usableBase.height) - 1e-6) - bestCapped.group.sheets.length,
            );
            bestCapped.group.kickCapSheetsSaved = minExtra;
          } else {
            bestCapped.group.kickCapSheetsSaved = 0;
          }
          g = bestCapped.group;
        } else if (bestMainRaw) {
          const fallbackGroup = finalizeDirAsync({ group: bestMainRaw.group, S2: bestMainRaw.S2 });
          fallbackGroup.deferredParts = toDeferredParts(kickOriented);
          fallbackGroup.kickCapSheetsSaved = 1;
          g = fallbackGroup;
        } else {
          g = finalizeDirAsync(await runDirRawAsync(remainingOriented, direction));
        }
      } else {
        const canRunAlt = fitsInDirection(remainingOriented, dims, runS, altDir) > 0;
        const rawBudget = budgetCapMs ?? Math.max(300, runS.timeBudget * 1000);
        const perAxisBudgetMs = canRunAlt ? Math.max(250, Math.floor(rawBudget / 2)) : undefined;
        g = finalizeDirAsync(await runDirRawAsync(remainingOriented, direction, perAxisBudgetMs));
        if (!shouldStop() && canRunAlt) {
          const alt = finalizeDirAsync(await runDirRawAsync(remainingOriented, altDir, perAxisBudgetMs));
          g = pickBetterGroup(g, alt);
        }
      }

      if (!g.strategy.endsWith("]")) g.strategy = `${g.strategy} [${g.clampAxis}]`;
    }
    return { group: g, rawItems, offcutSheets };
  };

  for (const [key, plist] of entries) {
    if (shouldStop()) break;
    onProgress({ running: true, phase: `Optimizing ${key} …`, done, total, groups: [...groups] });
    await yield0();

    const canCapKicks = S.kickInNesting !== false && S.kickFitExistingSheets !== false;
    const mainPlist = canCapKicks ? plist.filter((p) => !isToeKickPart(p)) : plist;
    const kickPlist = canCapKicks ? plist.filter((p) => isToeKickPart(p)) : [];
    const dimsForKey = dimsForGroup(key, S);
    const clrForKey = S.partClearance || S.bitDiameter * 1.05;
    const rawItemsForKey = padItemsForSlideGroove(expand(plist, S), clrForKey);
    const orientForKey = orientItemsForSheet(rawItemsForKey, dimsForKey, S);
    const dirForKey = chooseNestDirection(orientForKey, dimsForKey, S);
    const { offcutSheets: offcutsForKey } = prepackSavedOffcuts(rawItemsForKey, key, S, dirForKey);
    const useCabinetFirstKickCap = canCapKicks && mainPlist.length > 0 && kickPlist.length > 0 && offcutsForKey.length === 0;
    const activePlist = useCabinetFirstKickCap ? mainPlist : plist;

    let chosenPack: { group: NestGroup; rawItems: Item[]; offcutSheets: Sheet[] };

    if (canCapKicks && mainPlist.length === 0 && kickPlist.length > 0 && offcutsForKey.length === 0) {
      const [mat, thk, mid] = key.split("@");
      chosenPack = {
        group: {
          key,
          material: mat as PartMaterial,
          matId: mid && mid !== "def" ? mid : null,
          thickness: parseFloat(thk),
          sheets: [],
          partCount: 0,
          totalArea: 0,
          avgUtil: 0,
          unplaced: 0,
          unplacedParts: [],
          deferredParts: toDeferredParts(orientForKey),
          kickCapSheetsSaved: 1,
          strategy: "kick-skipped-no-main",
          clampAxis: dirForKey,
        },
        rawItems: rawItemsForKey,
        offcutSheets: [],
      };
    } else if (auto6mmEnabled) {
      const dims = dimsForKey;
      const baseIsAuto6Margin = Math.abs(baseMargin - SMART_BIT_6_GAP) <= 0.15;
      const margin4 = baseIsAuto6Margin ? SMART_BIT_4_GAP : baseMargin;
      const prevMargin = Math.max(NEST_OTHER_EDGE_CLEARANCE, margin4);
      const newMargin = Math.max(SMART_BIT_6_GAP, prevMargin);

      // Step 1: Nest cabinet parts with Ø4 mm (4.01mm gap), relaxing outer margin down to 2.5mm only when needed to minimize sheet count.
      const S4: Settings = { ...S, bitDiameter: 4, partClearance: SMART_BIT_4_GAP, sheetMargin: margin4 };
      const basePack = await packSingleGroup(key, activePlist, S4, "Optimizing (4mm)");
      let best4 = unpadGroupSlideGrooves(
        finalizeGroupWithOffcuts(basePack.group, basePack.offcutSheets, basePack.rawItems),
        S4,
      );
      if (Math.abs(margin4 - baseMargin) > 1e-6) {
        shiftGroupCoordinates(best4, margin4, baseMargin);
      }
      if (!shouldStop() && basePack.offcutSheets.length === 0) {
        best4 = tryMinimizeSheetCountWithFloor(best4, basePack.rawItems, key, dims, S4, baseMargin);
      }

      const group6ToolValid =
        best4.sheets.length > 0 &&
        resolveActiveProfileCutTool(S, 6, best4.material, best4.thickness).valid;

      // Step 2: Nest cabinet parts with Ø6 mm (6.01mm gap between parts) using equal budget.
      let best6: NestGroup | null = null;
      if (!shouldStop() && basePack.offcutSheets.length === 0 && best4.sheets.length > 0 && group6ToolValid) {
        onProgress({ running: true, phase: `Checking 6mm fit for ${key} …`, done, total, groups: [...groups] });
        await yield0();
        const equalBudgetMs = Math.max(500, Math.floor(S.timeBudget * 1000));
        const S6: Settings = { ...S, bitDiameter: 6, partClearance: SMART_BIT_6_GAP, sheetMargin: newMargin };
        const candPack = await packSingleGroup(key, activePlist, S6, "Checking 6mm fit", equalBudgetMs);
        const candFinal = unpadGroupSlideGrooves(
          finalizeGroupWithOffcuts(candPack.group, candPack.offcutSheets, candPack.rawItems),
          S6,
        );
        shiftGroupCoordinates(candFinal, newMargin, baseMargin);
        best6 = candFinal;
      }

      // Steps 3 & 4: Pick Ø6mm on tie/win (relaxing outer margin down to 2.5mm if needed), else Ø4mm + per-sheet Ø6mm upgrade.
      let finalG: NestGroup;
      if (basePack.offcutSheets.length === 0) {
        onProgress({ running: true, phase: `Checking each sheet for 6mm upgrade (${key}) …`, done, total, groups: [...groups] });
        await yield0();
        finalG = finalize46Selection(best4, best6, activePlist, key, dims, S, baseMargin, prevMargin, newMargin, group6ToolValid);
      } else {
        finalG = best4;
      }
      chosenPack = { group: finalG, rawItems: basePack.rawItems, offcutSheets: basePack.offcutSheets };
    } else {
      const stdPack = await packSingleGroup(key, activePlist, S, "Optimizing");
      let stdFinal = unpadGroupSlideGrooves(
        finalizeGroupWithOffcuts(stdPack.group, stdPack.offcutSheets, stdPack.rawItems),
        S,
      );
      if (!shouldStop() && stdPack.offcutSheets.length === 0) {
        stdFinal = tryMinimizeSheetCountWithFloor(
          stdFinal,
          stdPack.rawItems,
          key,
          dimsForKey,
          S,
          baseMargin,
        );
      }
      chosenPack = { group: stdFinal, rawItems: stdPack.rawItems, offcutSheets: stdPack.offcutSheets };
    }

    let g = chosenPack!.group;
    g = tryZeroMarginBackPairFallback(g, chosenPack!.rawItems, key, dimsForKey, S, baseMargin);
    if (useCabinetFirstKickCap) {
      onProgress({ running: true, phase: `Fitting toe kicks into ${g.sheets.length} cabinet sheet(s) (${key})`, done, total, groups: [...groups] });
      await yield0();
      g = attachToeKicksToLockedMainGroup(g, kickPlist, mainPlist, dimsForKey, S, baseMargin);
    }
    optimizeGroupPolygonInterlock(g, S);
    g = fillQarnawiSpareToeKicks(g, S);
    g = applyMiterV90NestProtection(g, dimsForKey, S);
    g.sheets.forEach((s) => normalizeSheetDrawerGrooves(s, S.nestFrom));
    if (S.autoPlaceLargestBottomLeft !== false) {
      g.sheets.forEach((s) => {
        const hasMiterOnSheet = s.placed.some((p) => p.part.miterEdges?.some((e) => e.mode === "miter-45"));
        if (!hasMiterOnSheet && applyLargestPartBottomLeftInPlace(s, S.sheetMargin ?? 0, S.nestFrom, S).flipped) {
          normalizeSheetDrawerGrooves(s, S.nestFrom);
        }
      });
    }
    alignSheetsAfterNest(g.sheets, S);
    autoFitQarnawiClampSpaceForGroup(g.sheets, S);
    g.sheets.forEach((s) => reverifySheetBitAfterPostPasses(s, S));
    g.sheets.forEach((s) => ensureSheetBitMeta(s, S));
    groups.push(stampGroupInstanceKeys(g));
    done++;
    onProgress({ running: true, phase: `Finished ${key} — ${g.sheets.length} sheet(s), ${(g.avgUtil * 100).toFixed(1)}% util (${g.strategy})`, done, total, groups: [...groups] });
    await yield0();
  }
  if (!shouldStop()) primeNestCache(parts, S, groups);
  onProgress({ running: false, phase: "Done", done, total, groups: [...groups] });
  return groups;
  } finally {
    activeNestObjective = prevObjective;
  }
}

/** strategy-by-strategy evaluation honoring the time budget and live best */
async function nestGroupBudget(
  itemsIn: Item[],
  key: string,
  S: Settings,
  shouldStop: () => boolean,
  onStrategy: (strategyDone: number, strategyTotal: number) => void,
  budgetOverrideMs?: number,
): Promise<NestGroup> {
  const started = Date.now();
  const budgetMs = budgetOverrideMs ?? Math.max(300, S.timeBudget * 1000);
  const { width: SW, height: SH } = usableSheetSize(S.sheetW, S.sheetH, S);
  const { normalItems, tightBackItems } = partitionTightBackItems(itemsIn, SW, SH, S.sheetW, S.sheetH, S);
  if (tightBackItems.length > 0) {
    const [mat, thk, mid] = key.split("@");
    const { sheets: tightSheets, remainingNormal } = buildTightBackSheets(
      tightBackItems,
      normalItems,
      0,
      key,
      S.sheetW,
      S.sheetH,
      S,
    );
    const baseGroup =
      remainingNormal.length > 0
        ? await nestGroupBudget(remainingNormal, key, S, shouldStop, onStrategy, budgetOverrideMs)
        : {
            key,
            material: mat as PartMaterial,
            matId: mid && mid !== "def" ? mid : null,
            thickness: parseFloat(thk),
            sheets: [] as Sheet[],
            partCount: 0,
            totalArea: 0,
            avgUtil: 0,
            unplaced: 0,
            unplacedParts: [] as UnplacedPart[],
            strategy: "tight-margin-back",
          };
    const reindexedTight = tightSheets.map((s, idx) => ({ ...s, index: baseGroup.sheets.length + idx }));
    const sheets = [...baseGroup.sheets, ...reindexedTight];
    const packedExtra = tightSheets.some((s) => s.placed.length > 1);
    return {
      ...baseGroup,
      sheets,
      partCount: itemsIn.length,
      totalArea: itemsIn.reduce((a, i) => a + i.w * i.h, 0),
      avgUtil: sheets.length ? sheets.reduce((a, s) => a + s.util, 0) / sheets.length : 0,
      strategy: baseGroup.sheets.length
        ? `${baseGroup.strategy}+tight-back`
        : packedExtra
          ? "tight-margin-back+packed"
          : "tight-margin-back",
    };
  }
  const clr = S.partClearance || S.bitDiameter * 1.05;
  const packW = SW + clr;
  const packH = SH + clr;
  const allowRot = !S.grainLock;
  const maxSheets = effectiveMaxSheets(S);
  const sheetArea = SW * SH;

  const plan: (() => RunResult)[] = [];
  const toRunResult = (
    result: { sheets: Sheet[]; unplaced: Item[]; freeFinal?: FreeRect[][] },
    strategy: string,
  ): RunResult => {
    attachLargestOffcut(result.sheets, result.freeFinal, SW, SH, S.minOffcut);
    return {
      sheets: result.sheets,
      unplaced: result.unplaced.length,
      unplacedItems: result.unplaced,
      freeFinal: result.freeFinal,
      score: scoreOf(result.unplaced.length, result.sheets, sheetArea),
      strategy,
    };
  };
  const rotOpts = allowRot ? [true, false] : [false];
  const smartRotOpts = allowRot ? [true, false] : [false];
  const bpDeadline = itemsIn.length > 250
    ? started + Math.max(1200, Math.floor(budgetMs * 0.55))
    : started + Math.max(budgetMs, 1500);
  // 0. High-density deterministic MaxRects FIRST (fast, always runs before wall-clock cutoffs)
  for (const rf of smartRotOpts) {
    for (const sort of CORE_MR_SORTS) {
      for (const heur of SMART_HEUR) {
        plan.push(() => {
          const r = maxRectsPack(itemsIn, packW, packH, sort, heur, allowRot, clr, maxSheets, S.minOffcut, 0, 10, {
            sheetFirst: true,
            rotFirst: rf,
          });
          return toRunResult(r, `maxrects/${sort}/${heur}+sf${rf ? "+rf" : ""}`);
        });
      }
    }
  }
  // 1. OptiNest-style best-(item × freeRect × orientation) primary passes
  for (let mIdx = 0; mIdx < BEST_PAIR_MODES.length; mIdx++) {
    const mode = BEST_PAIR_MODES[mIdx];
    plan.push(() => {
      const r = bestPairSheetPack(itemsIn, packW, packH, allowRot, clr, maxSheets, S.minOffcut, mode, itemsIn.length <= 160 ? 6 : itemsIn.length <= 320 ? 3 : 2, mIdx, bpDeadline);
      return toRunResult(r, `bestpair/${mode}`);
    });
  }
  // 2. Classic deterministic sweeps (FFD, global MaxRects, guillotine, skyline, shelf)
  for (const rot of rotOpts) {
    for (const sort of FFD_SORTS)
      plan.push(() => {
        const r = maxRectsFFD(itemsIn, packW, packH, sort, rot, clr, maxSheets);
        return toRunResult(r, `ffd/${sort}${rot ? "+rot" : ""}`);
      });
    for (const sort of MR_SORTS)
      for (const heur of MR_HEUR)
        plan.push(() => {
          const r = maxRectsPack(itemsIn, packW, packH, sort, heur, rot, clr, maxSheets, S.minOffcut);
          return toRunResult(r, `maxrects/${sort}/${heur}${rot ? "+rot" : ""}`);
        });
    for (const sort of MR_SORTS)
      for (const sp of GUILLOTINE_SPLITS)
        plan.push(() => {
          const r = guillotinePack(itemsIn, packW, packH, sort, sp, rot, clr, maxSheets, S.minOffcut);
          return toRunResult(r, `guillotine/${sort}/${sp}${rot ? "+rot" : ""}`);
        });
    for (const sort of CORE_MR_SORTS)
      plan.push(() => {
        const r = skylinePack(itemsIn, packW, packH, sort, rot, clr, maxSheets, S.minOffcut);
        return toRunResult(r, `skyline/${sort}${rot ? "+rot" : ""}`);
      });
    for (const sort of SHELF_SORTS)
      plan.push(() => {
        const r = shelfPack(itemsIn, packW, packH, sort, rot, clr, maxSheets);
        return toRunResult(r, `shelf/${sort}${rot ? "+rot" : ""}`);
      });
  }
  // 2b. Additional Best-Pair restarts after the fast deterministic core completes
  const bpRestartsAsync = itemsIn.length <= 160 ? 16 : itemsIn.length <= 300 ? 6 : 2;
  for (let rs = 1; rs <= bpRestartsAsync; rs++) {
    const mode = BEST_PAIR_MODES[rs % BEST_PAIR_MODES.length];
    plan.push(() => {
      const r = bestPairSheetPack(itemsIn, packW, packH, allowRot, clr, maxSheets, S.minOffcut, mode, itemsIn.length <= 240 ? 3 : 2, 10 + rs, bpDeadline);
      return toRunResult(r, `bestpair/${mode}/${rs}`);
    });
  }
  // 3. Large-first noisy perturbations (keeps tall/wide panels early while exploring order variations)
  const noisyBudget = itemsIn.length <= 120 ? 96 : 64;
  for (let seed = 1; seed <= noisyBudget; seed++) {
    const sort = CORE_MR_SORTS[seed % CORE_MR_SORTS.length];
    const heur = seed % 3 === 0 ? "BSSF" : "CP";
    plan.push(() => {
      const r = maxRectsPack(itemsIn, packW, packH, sort, heur, allowRot, clr, maxSheets, S.minOffcut, 0, 20, {
        sheetFirst: true,
        rotFirst: seed % 2 === 1,
        noisySeed: seed,
      });
      return toRunResult(r, `maxrects/noisy-${heur}/${seed}`);
    });
  }
  // 4. Random multistart fallback (remnant & combinatorial edge cases)
  for (let seed = 1; seed <= randomMaxRectsTrials(itemsIn.length); seed++) {
    plan.push(() => {
      const r = maxRectsPack(itemsIn, packW, packH, "area_desc", "WSSF", allowRot, clr, maxSheets, S.minOffcut, seed, 10);
      return toRunResult(r, `maxrects/multistart-wssf/${seed}`);
    });
  }
  let best: RunResult | null = null;
  let lastYieldAt = started;
  for (let index = 0; index < plan.length; index++) {
    if (shouldStop() || Date.now() - started >= budgetMs) break;
    onStrategy(index + 1, plan.length);
    const step = plan[index];
    const res = step();
    const shouldYield = index === 0 || Date.now() - lastYieldAt >= 50;
    trimOffcutsToUsableSheet(res.sheets, SW, SH, S.minOffcut);
    // discard any layout that is not geometrically valid (including polygon clearance)
    if (!layoutIsValid(res.sheets, SW, SH, clr)) {
      if (shouldYield) {
        await yield0();
        lastYieldAt = Date.now();
      }
      continue;
    }
    if (!best || better(res.score, best.score)) best = res;
    if (shouldYield) {
      await yield0();
      lastYieldAt = Date.now();
    }
  }
  // Safety net: if the budget expired during slow Best-Pair passes on a very large job
  // leaving parts unplaced, run one fast deterministic MaxRects pass so no huge job
  // ever stops early with a partial layout when all parts fit.
  if (!shouldStop() && (!best || best.unplaced > 0)) {
    const fastMr = toRunResult(
      maxRectsPack(itemsIn, packW, packH, "area_desc", "BSSF", allowRot, clr, maxSheets, S.minOffcut, 0, 10, {
        sheetFirst: true,
        rotFirst: true,
      }),
      "maxrects/area_desc/BSSF+sf+rf-fallback",
    );
    trimOffcutsToUsableSheet(fastMr.sheets, SW, SH, S.minOffcut);
    if (layoutIsValid(fastMr.sheets, SW, SH, clr) && (!best || better(fastMr.score, best.score))) {
      best = fastMr;
    }
  }
  if (!best) return noValidNestGroup(itemsIn, key, S);
  consolidateSparseSheets(best, itemsIn, SW, SH, packW, packH, clr, allowRot, S.minOffcut);
  tryReduceSheetCount(
    best,
    itemsIn,
    SW,
    SH,
    packW,
    packH,
    clr,
    allowRot,
    S.minOffcut,
    itemsIn.length <= 160 ? 320 : 160,
    started + Math.max(budgetMs, 1200) + 1200,
  );
  if (!shouldStop()) {
    if (eliminateLastSheetLNS(best, itemsIn, SW, SH, packW, packH, clr, allowRot, S.minOffcut, itemsIn.length <= 180 ? 1200 : 2500)) {
      consolidateSparseSheets(best, itemsIn, SW, SH, packW, packH, clr, allowRot, S.minOffcut);
    }
  }
  if (refineSheetRemnants(best.sheets, itemsIn, SW, SH, packW, packH, clr, allowRot, S.minOffcut, isSpareToeKickFillEnabled(S) && key.startsWith("plywood@"))) {
    best.score = scoreOf(best.unplaced, best.sheets, sheetArea);
    best.strategy = `${best.strategy}+remnant`;
  }

  const [mat, thk, mid] = key.split("@");
  best.sheets.forEach((s, idx) => {
    s.key = key;
    s.material = mat as PartMaterial;
    s.matId = mid && mid !== "def" ? mid : null;
    s.thickness = parseFloat(thk);
    s.index = idx;
    s.strategy = best!.strategy;
    s.util = s.usedArea / sheetArea;
  });
  applySheetEdgeOffsets(best.sheets, S);
  return {
    key,
    material: mat as PartMaterial,
    matId: mid && mid !== "def" ? mid : null,
    thickness: parseFloat(thk),
    sheets: best.sheets,
    partCount: itemsIn.length,
    totalArea: itemsIn.reduce((a, i) => a + i.w * i.h, 0),
    avgUtil: best.sheets.length ? best.sheets.reduce((a, s) => a + s.util, 0) / best.sheets.length : 0,
    unplaced: best.unplaced,
    unplacedParts: toUnplaced(best.unplacedItems, S),
    strategy: best.strategy,
  };
}

export interface NestConservationReport {
  ok: boolean;
  inputCount: number;
  placedRealCount: number;
  spareCount: number;
  unplacedCount: number;
  deferredCount: number;
  missingCount: number;
  extraCount: number;
}

/** Verify exact real-part conservation across a set of nested groups against uncut input parts. */
export function verifyNestConservation(groups: NestGroup[], inputParts: Part[]): NestConservationReport {
  const uncut = inputParts.filter((p) => !p.reference && p.skipNest !== true);
  const inputCount = uncut.reduce((sum, p) => sum + p.qty, 0);
  const expected = new Map<string, number>();
  for (const p of uncut) {
    const k = nestingPartKey(p);
    expected.set(k, (expected.get(k) ?? 0) + p.qty);
  }
  const actual = new Map<string, number>();
  let placedRealCount = 0;
  let spareCount = 0;
  let unplacedCount = 0;
  let deferredCount = 0;

  for (const g of groups) {
    unplacedCount += g.unplaced;
    deferredCount += g.deferredParts?.length ?? 0;
    for (const s of g.sheets) {
      for (const pp of s.placed) {
        if (isSpareToeKickPart(pp.part)) {
          spareCount++;
          continue;
        }
        placedRealCount++;
        const k = nestingPartKey(pp.part);
        actual.set(k, (actual.get(k) ?? 0) + 1);
      }
    }
  }
  let missingCount = 0;
  let extraCount = 0;
  for (const [k, v] of expected) {
    const got = actual.get(k) ?? 0;
    if (got < v) missingCount += v - got;
  }
  for (const [k, v] of actual) {
    const want = expected.get(k) ?? 0;
    if (v > want) extraCount += v - want;
  }
  const accounted = placedRealCount + unplacedCount + deferredCount;
  const ok = accounted === inputCount && extraCount === 0 && Math.max(0, missingCount - unplacedCount - deferredCount) === 0;
  return {
    ok,
    inputCount,
    placedRealCount,
    spareCount,
    unplacedCount,
    deferredCount,
    missingCount,
    extraCount,
  };
}

const yield0 = () => new Promise<void>((r) => setTimeout(r, 0));

/* ---- category colors ---- */
export function partColor(p: Part): string {
  if (p.name.startsWith("Door") || p.name.startsWith("Drawer front") || p.name.startsWith("Kitchen drawer front") || p.name.startsWith("Fixed") || p.name.startsWith("Sliding") || p.name.startsWith("Glass")) return "#7dd3fc";
  if (p.name.includes("drawer") || p.name.includes("Drawer")) return "#a78bfa";
  if (p.name.startsWith("Back")) return "#94a3b8";
  if (p.name.toLowerCase().includes("shelf")) return "#2dd4bf";
  if (p.name.toLowerCase().includes("kick") || p.name.toLowerCase().includes("plinth") || p.name.toLowerCase().includes("filler")) return "#fb923c";
  return "#38bdf8";
}

/* ---- interactive manual placement, collision validation & snapping ---- */

export function placementInstanceKey(
  part: Pick<Part, "cabId" | "name" | "w" | "h" | "material" | "matId" | "thickness" | "canonicalId">,
  groupKey: string,
  occurrenceIndex: number,
): string {
  return `${groupKey}::${part.canonicalId ?? nestingPartKey(part)}::#${occurrenceIndex}`;
}

export function stampGroupInstanceKeys(group: NestGroup): NestGroup {
  const counts = new Map<string, number>();
  return {
    ...group,
    sheets: group.sheets.map((sheet) => ({
      ...sheet,
      placed: sheet.placed.map((pp) => {
        if (pp.instanceKey) return pp;
        const baseId = pp.part.canonicalId ?? nestingPartKey(pp.part);
        const idx = counts.get(baseId) ?? 0;
        counts.set(baseId, idx + 1);
        return { ...pp, instanceKey: placementInstanceKey(pp.part, group.key, idx) };
      }),
    })),
  };
}

export function applyManualPlacementsToGroups(
  groups: NestGroup[],
  manual: ManualSheetPlacementMap | undefined,
  S: Settings,
): NestGroup[] {
  const hasManual = !!manual && Object.keys(manual).length > 0;
  return groups.map((rawGroup) => {
    const g = stampGroupInstanceKeys(rawGroup);
    if (!hasManual) return g;
    const baseSheetCount = g.sheets.length;
    const sheets: Sheet[] = g.sheets.map((s) => ({ ...s, placed: [] as PlacedPart[] }));
    const ensureSheetIndex = (rawIdx: number): number => {
      if (!sheets.length) return 0;
      const clamped = Math.max(0, Math.min(baseSheetCount + 11, Math.round(rawIdx)));
      while (sheets.length <= clamped) {
        const tmpl = sheets[sheets.length - 1] ?? sheets[0];
        const nextIdx = sheets.length;
        sheets.push({
          ...tmpl,
          index: nextIdx,
          key: `${g.key}#${nextIdx}`,
          isOffcut: false,
          offcutId: undefined,
          placed: [],
          offcuts: [],
          util: 0,
          usedArea: 0,
          spareKickCount: 0,
          strategy: "manual-overflow",
        });
      }
      return clamped;
    };
    const removedOnSheet = new Set<number>();
    const editedSheets = new Set<number>();
    const manualUnplacedParts: UnplacedPart[] = [];
    let touched = false;
    g.sheets.forEach((srcSheet, srcIdx) => {
      srcSheet.placed.forEach((pp) => {
        const key = pp.instanceKey!;
        const ov = manual![key];
        if (!ov) {
          sheets[srcIdx].placed.push(pp);
          return;
        }
        // Only bonus spare 115mm toe-kick strips may be deleted; real cut-list parts use `unplaced` instead.
        if (ov.removed && isSpareToeKickPart(pp.part)) {
          touched = true;
          removedOnSheet.add(srcIdx);
          editedSheets.add(srcIdx);
          return;
        }
        if (ov.unplaced && !isSpareToeKickPart(pp.part)) {
          touched = true;
          removedOnSheet.add(srcIdx);
          editedSheets.add(srcIdx);
          manualUnplacedParts.push({
            name: pp.part.name,
            cabName: pp.part.cabName ?? "",
            w: pp.part.w,
            h: pp.part.h,
            material: pp.part.material,
            thickness: pp.part.thickness,
            reason: "Removed manually to Unplaced tray",
          });
          return;
        }
        if (ov.removed && !isSpareToeKickPart(pp.part)) {
          sheets[srcIdx].placed.push(pp);
          return;
        }
        touched = true;
        const tgtIdx = ensureSheetIndex(ov.sheetIndex);
        editedSheets.add(srcIdx);
        editedSheets.add(tgtIdx);
        const nextDeg: RotDeg =
          ov.rotDeg === 0 || ov.rotDeg === 90 || ov.rotDeg === 180 || ov.rotDeg === 270
            ? ov.rotDeg
            : ov.rotated === pp.rotated
              ? effectiveRotDeg(pp)
              : ov.rotated
                ? 90
                : 0;
        const nextRot = nextDeg === 90 || nextDeg === 270;
        const baseDims = rotatedDims(pp.part.w, pp.part.h, nextDeg);
        const nextMirrorX = ov.mirrorX !== undefined ? Boolean(ov.mirrorX) : Boolean(pp.mirrorX);
        const nextMirrorY = ov.mirrorY !== undefined ? Boolean(ov.mirrorY) : Boolean(pp.mirrorY);
        const hasSpareResize =
          isSpareToeKickPart(pp.part) &&
          Number.isFinite(Number(ov.overrideW)) &&
          Number(ov.overrideW) > 0 &&
          Number.isFinite(Number(ov.overrideH)) &&
          Number(ov.overrideH) > 0;
        const effW = hasSpareResize ? roundMm2(Number(ov.overrideW)) : baseDims.w;
        const effH = hasSpareResize ? roundMm2(Number(ov.overrideH)) : baseDims.h;
        const nextPart = hasSpareResize
          ? {
              ...pp.part,
              w: nextRot ? effH : effW,
              h: nextRot ? effW : effH,
              ...(ov.overrideName ? { name: ov.overrideName } : {}),
            }
          : pp.part;
        sheets[tgtIdx].placed.push({
          ...pp,
          part: nextPart,
          x: roundMm2(ov.x),
          y: roundMm2(ov.y),
          w: effW,
          h: effH,
          rotated: nextRot,
          rotDeg: nextDeg,
          ...(nextMirrorX ? { mirrorX: true } : { mirrorX: false }),
          ...(nextMirrorY ? { mirrorY: true } : { mirrorY: false }),
        });
      });
    });
    if (!touched) return g;
    // Drop trailing empty manual overflow sheets created beyond the original sheet count.
    while (sheets.length > baseSheetCount && sheets[sheets.length - 1].placed.length === 0) {
      sheets.pop();
    }
    const clr = Math.max(0, S.partClearance || (S.bitDiameter ? S.bitDiameter * 1.05 : 4.01));
    const margin = Math.max(0, S.sheetMargin ?? 0);
    const origin = S.cncSimulation?.origin ?? "bottom-left";
    const clampAxis = g.clampAxis ?? (S.nestDirection === "Y" ? "Y" : "X");
    const margins = nestSheetEdgeMargins(margin, clr, origin, clampAxis);

    let totalArea = 0;
    let totalParts = 0;
    let totalSpareKicks = 0;

    sheets.forEach((s, idx) => {
      const SW = s.sheetW || S.sheetW;
      const SH = s.sheetH || S.sheetH;
      const useW = Math.max(1, SW - 2 * margin);
      const useH = Math.max(1, SH - 2 * margin);
      s.usedArea = s.placed.reduce((a, p) => a + partRealArea(p.part), 0);
      s.util = Math.min(1, s.usedArea / (useW * useH));
      s.spareKickCount = s.placed.reduce((a, p) => a + (isSpareToeKickPart(p.part) ? 1 : 0), 0);
      totalArea += s.usedArea;
      totalParts += s.placed.length;
      totalSpareKicks += s.spareKickCount;
      if (editedSheets.has(idx)) {
        const realGap = s.placed.length >= 2 ? measureSheetMinPartGapMm(s.placed) : null;
        const realMargin = measureSheetMinEdgeMarginMm(s, margin);
        if (realGap !== null || realMargin !== null) {
          const gapOk6 = realGap === null || realGap >= SMART_BIT_6_GAP - 0.001;
          const marginOk6 = realMargin === null || realMargin >= SMART_BIT_6_GAP - 0.001;
          s.recommendedCutBitMm = gapOk6 && marginOk6 ? 6 : 4;
          s.effectiveGapMm = realGap ?? (s.recommendedCutBitMm === 6 ? SMART_BIT_6_GAP : SMART_BIT_4_GAP);
          s.effectiveMarginMm = realMargin ?? margin;
          s.bitDecisionReason = "manual-measured";
        }
      }
      if (removedOnSheet.has(idx)) {
        const minX = Math.max(0, margins.left - margin);
        const minY = Math.max(0, margins.bottom - margin);
        const maxX = SW - margin - margins.right;
        const maxY = SH - margin - margins.top;
        const minOff = Math.max(0, S.minOffcut ?? 0);
        const restored = largestFreeRectInBounds(s.placed, minX, minY, maxX, maxY, minOff);
        s.offcuts = restored ? [restored] : [];
      }
    });
    const avgUtil = sheets.length ? sheets.reduce((a, s) => a + s.util, 0) / sheets.length : 0;
    const unplacedParts = manualUnplacedParts.length > 0
      ? [...g.unplacedParts, ...manualUnplacedParts]
      : g.unplacedParts;
    return {
      ...g,
      sheets,
      totalArea,
      partCount: totalParts,
      spareKickCount: totalSpareKicks,
      avgUtil,
      unplaced: g.unplaced + manualUnplacedParts.length,
      unplacedParts,
    };
  });
}

/**
 * Finds the first clear (non-overlapping, margin-safe) placement coordinate `{ x, y }` on `sheet`
 * for a part of size `w x h`, enforcing `max(clearance, bitDiameter + 0.01 mm)`.
 */
export function findFirstClearPlacementOnSheet(
  sheet: Sheet,
  w: number,
  h: number,
  S: Settings,
  ignoreInstanceKey?: string,
  clampAxis: "X" | "Y" = S.nestDirection === "Y" ? "Y" : "X",
): { x: number; y: number } | null {
  const cutParams = resolveSheetCutParams(sheet, S);
  const gap = minCutBitSpacing(cutParams.bitMm, cutParams.gapMm);
  const margin = Math.max(0, S.sheetMargin ?? 0);
  const origin = S.cncSimulation?.origin ?? "bottom-left";
  const margins = sheet.minSheetMarginFallback
    ? { left: NEST_MIN_EDGE_MARGIN_MM, right: NEST_MIN_EDGE_MARGIN_MM, bottom: NEST_MIN_EDGE_MARGIN_MM, top: NEST_MIN_EDGE_MARGIN_MM }
    : nestSheetEdgeMargins(margin, gap, origin, clampAxis);

  const minX = roundMm2(Math.max(0, margins.left - margin));
  const minY = roundMm2(Math.max(0, margins.bottom - margin));
  const maxX = roundMm2(sheet.sheetW - margin - margins.right - w);
  const maxY = roundMm2(sheet.sheetH - margin - margins.top - h);
  if (maxX < minX - 1e-4 || maxY < minY - 1e-4) return null;

  const others = sheet.placed.filter((p) => !ignoreInstanceKey || p.instanceKey !== ignoreInstanceKey);
  const isClear = (cx: number, cy: number): boolean => {
    if (cx < minX - 1e-4 || cy < minY - 1e-4 || cx > maxX + 1e-4 || cy > maxY + 1e-4) return false;
    return others.every(
      (o) =>
        cx + w + gap <= o.x + 1e-4 ||
        o.x + o.w + gap <= cx + 1e-4 ||
        cy + h + gap <= o.y + 1e-4 ||
        o.y + o.h + gap <= cy + 1e-4,
    );
  };

  // Candidate coordinates derived from existing edges + outer bounds for tight exact fits.
  const xs = new Set<number>([minX]);
  const ys = new Set<number>([minY]);
  for (const o of others) {
    const rx = roundMm2(o.x + o.w + gap);
    const ty = roundMm2(o.y + o.h + gap);
    if (rx >= minX && rx <= maxX) xs.add(rx);
    if (ty >= minY && ty <= maxY) ys.add(ty);
  }
  const sortedXs = [...xs].sort((a, b) => a - b);
  const sortedYs = [...ys].sort((a, b) => a - b);
  for (const cy of sortedYs) {
    for (const cx of sortedXs) {
      if (isClear(cx, cy)) return { x: roundMm2(cx), y: roundMm2(cy) };
    }
  }
  // Coarse grid fallback for unusual pocket openings.
  const step = Math.max(20, Math.round(Math.min(sheet.sheetW, sheet.sheetH) / 48));
  for (let cy = minY; cy <= maxY; cy += step) {
    for (let cx = minX; cx <= maxX; cx += step) {
      const rx = roundMm2(cx);
      const ry = roundMm2(cy);
      if (isClear(rx, ry)) return { x: rx, y: ry };
    }
  }
  return null;
}

export function roundMm2(v: number): number {
  return Math.round(v * 100) / 100;
}

/**
 * Returns the minimum safe spacing between adjacent cut parts:
 * always at least (active cut bit diameter + 0.01 mm), honoring wider user clearance.
 */
export function minCutBitSpacing(bitDiameter?: number, clearance?: number): number {
  const bitFloor =
    typeof bitDiameter === "number" && Number.isFinite(bitDiameter) && bitDiameter > 0
      ? roundMm2(bitDiameter + 0.01)
      : 0;
  const configured =
    typeof clearance === "number" && Number.isFinite(clearance) ? Math.max(0, clearance) : 0;
  return roundMm2(Math.max(configured, bitFloor));
}

export function evaluateSheetPlacements(
  sheet: Sheet,
  S: Settings,
): {
  collidingIndices: Set<number>;
  outOfBoundsIndices: Set<number>;
  tightMarginIndices: Set<number>;
} {
  const cutParams = resolveSheetCutParams(sheet, S);
  const audit = auditSheetPlacementsDetailed(sheet, {
    margin: Math.max(0, S.sheetMargin ?? 0),
    clearance: cutParams.gapMm,
    origin: S.cncSimulation?.origin ?? "bottom-left",
    clampAxis: S.nestDirection === "Y" ? "Y" : "X",
    bitDiameter: cutParams.bitMm,
  });
  return {
    collidingIndices: audit.collidingIndices,
    outOfBoundsIndices: audit.outOfBoundsIndices,
    tightMarginIndices: audit.tightMarginIndices,
  };
}

export function snapPlacementPosition(
  sheet: Sheet,
  movedIdx: number,
  candX: number,
  candY: number,
  w: number,
  h: number,
  S: Settings,
  thresholdMm = 14,
): { x: number; y: number } {
  const SW = sheet.sheetW || S.sheetW;
  const SH = sheet.sheetH || S.sheetH;
  const useW = Math.max(w, SW - 2 * S.sheetMargin);
  const useH = Math.max(h, SH - 2 * S.sheetMargin);
  const cutParams = resolveSheetCutParams(sheet, S);
  const clr = minCutBitSpacing(cutParams.bitMm, cutParams.gapMm);

  const xs: number[] = [0, useW - w];
  const ys: number[] = [0, useH - h];
  sheet.placed.forEach((other, i) => {
    if (i === movedIdx) return;
    xs.push(
      other.x,
      other.x + other.w - w,
      Math.ceil((other.x + other.w + clr) * 100) / 100,
      Math.floor((other.x - w - clr) * 100) / 100,
    );
    ys.push(
      other.y,
      other.y + other.h - h,
      Math.ceil((other.y + other.h + clr) * 100) / 100,
      Math.floor((other.y - h - clr) * 100) / 100,
    );
  });

  let bestX = candX;
  let bestDx = thresholdMm;
  for (const cx of xs) {
    const d = Math.abs(candX - cx);
    if (d <= bestDx) {
      bestDx = d;
      bestX = cx;
    }
  }
  let bestY = candY;
  let bestDy = thresholdMm;
  for (const cy of ys) {
    const d = Math.abs(candY - cy);
    if (d <= bestDy) {
      bestDy = d;
      bestY = cy;
    }
  }
  return { x: roundMm2(bestX), y: roundMm2(bestY) };
}

export interface PlacementAuditParams {
  margin: number;
  clearance: number;
  origin?: Settings["cncSimulation"]["origin"];
  clampAxis?: "X" | "Y";
  bitDiameter?: number;
}

export type SheetPlacementIssueKind = "out-of-bounds" | "overlap" | "both";

export interface PartPlacementConflict {
  partIndex: number;
  partName: string;
  kind: SheetPlacementIssueKind;
  outOfBounds: boolean;
  overlapping: boolean;
  overhangMm: { left: number; right: number; bottom: number; top: number };
  collidingWith: { partIndex: number; partName: string; overlapMm: number }[];
  reasons: string[];
}

export interface TightMarginWarning {
  partIndex: number;
  partName: string;
  edgeClearanceMm: { left: number; right: number; bottom: number; top: number };
  requiredMarginMm: { left: number; right: number; bottom: number; top: number };
  shortfallMm: { left: number; right: number; bottom: number; top: number };
  minClearanceMm: number;
  message: string;
}

export interface SheetPlacementAudit {
  conflictsByIndex: Map<number, PartPlacementConflict>;
  conflictingIndices: number[];
  outOfBoundsIndices: Set<number>;
  collidingIndices: Set<number>;
  totalConflicts: number;
  tightMarginIndices: Set<number>;
  tightMarginByIndex: Map<number, TightMarginWarning>;
  tightMarginCount: number;
  hasTightMarginWarning: boolean;
  isValid: boolean;
  margins: { left: number; right: number; bottom: number; top: number };
}

function fmtMm(v: number): string {
  const r = Math.round(v * 10) / 10;
  return Number.isInteger(r) ? `${r}` : r.toFixed(1);
}

/**
 * Shared placement safety evaluator used identically by 2D red highlighting,
 * Pull-Inside quick-fix, CNC validation, and single/batch ZIP export guards.
 */
export function auditSheetPlacementsDetailed(
  sheet: Sheet,
  params: PlacementAuditParams,
): SheetPlacementAudit {
  const SW = sheet.sheetW;
  const SH = sheet.sheetH;
  const baseMargin = Math.max(0, params.margin);
  const clearance = minCutBitSpacing(params.bitDiameter, params.clearance);
  const margins = nestSheetEdgeMargins(
    baseMargin,
    clearance,
    params.origin ?? "bottom-left",
    params.clampAxis ?? "X",
    params.bitDiameter,
  );
  const EPS = 0.05;
  const clrSep = clearance > 0 ? Math.max(0, clearance - 0.001) : -0.001;

  const outOfBoundsIndices = new Set<number>();
  const collidingIndices = new Set<number>();
  const tightMarginIndices = new Set<number>();
  const tightMarginByIndex = new Map<number, TightMarginWarning>();
  const overhangByIdx = new Map<number, { left: number; right: number; bottom: number; top: number }>();
  const collisionsByIdx = new Map<number, { partIndex: number; partName: string; overlapMm: number }[]>();

  const polyCache: ([number, number][] | null)[] = [];
  const boundsCache: { minX: number; minY: number; maxX: number; maxY: number }[] = [];

  for (let i = 0; i < sheet.placed.length; i++) {
    const a = sheet.placed[i];
    const isPolyA = isNonRectPolygonPart(a.part);
    const polyA = isPolyA ? placedPolyPoints(a) : null;
    polyCache.push(polyA);
    const ba = polyA
      ? polyBounds(polyA)
      : { minX: a.x, minY: a.y, maxX: a.x + a.w, maxY: a.y + a.h };
    boundsCache.push(ba);

    const bl = baseMargin + ba.minX;
    const bb = baseMargin + ba.minY;
    const br = baseMargin + ba.maxX;
    const bt = baseMargin + ba.maxY;

    const overL = bl < margins.left - EPS ? margins.left - bl : 0;
    const overB = bb < margins.bottom - EPS ? margins.bottom - bb : 0;
    const overR = br > SW - margins.right + EPS ? br - (SW - margins.right) : 0;
    const overT = bt > SH - margins.top + EPS ? bt - (SH - margins.top) : 0;

    if (overL > 0 || overB > 0 || overR > 0 || overT > 0) {
      const fitsRawSheet = bl >= -EPS && bb >= -EPS && br <= SW + EPS && bt <= SH + EPS;
      const meetsMin25 =
        bl >= NEST_MIN_EDGE_MARGIN_MM - EPS &&
        bb >= NEST_MIN_EDGE_MARGIN_MM - EPS &&
        br <= SW - NEST_MIN_EDGE_MARGIN_MM + EPS &&
        bt <= SH - NEST_MIN_EDGE_MARGIN_MM + EPS;
      const allowMinSheetMargin = Boolean(sheet.minSheetMarginFallback && meetsMin25);
      if (fitsRawSheet && (isBackPanelPart(a.part) || allowMinSheetMargin)) {
        const edgeClearanceMm = {
          left: Math.max(0, roundMm2(bl)),
          right: Math.max(0, roundMm2(SW - br)),
          bottom: Math.max(0, roundMm2(bb)),
          top: Math.max(0, roundMm2(SH - bt)),
        };
        const shortfallMm = {
          left: Math.round(overL * 10) / 10,
          right: Math.round(overR * 10) / 10,
          bottom: Math.round(overB * 10) / 10,
          top: Math.round(overT * 10) / 10,
        };
        const minClearanceMm = Math.min(
          edgeClearanceMm.left,
          edgeClearanceMm.right,
          edgeClearanceMm.bottom,
          edgeClearanceMm.top,
        );
        const edgeNotes: string[] = [];
        if (overL > 0) edgeNotes.push(`L ${fmtMm(edgeClearanceMm.left)}mm`);
        if (overR > 0) edgeNotes.push(`R ${fmtMm(edgeClearanceMm.right)}mm`);
        if (overB > 0) edgeNotes.push(`B ${fmtMm(edgeClearanceMm.bottom)}mm`);
        if (overT > 0) edgeNotes.push(`T ${fmtMm(edgeClearanceMm.top)}mm`);
        const reqMax = Math.max(margins.left, margins.right, margins.bottom, margins.top);
        const exemptBelowMin = !meetsMin25 && isBackPanelPart(a.part);
        tightMarginIndices.add(i);
        tightMarginByIndex.set(i, {
          partIndex: i,
          partName: a.part.name,
          edgeClearanceMm,
          requiredMarginMm: margins,
          shortfallMm,
          minClearanceMm,
          message: exemptBelowMin
            ? `Exempt back margin on "${a.part.name}" (${edgeNotes.join(" · ")} vs ${NEST_MIN_EDGE_MARGIN_MM}mm min) — cannot fit with ≥2.5mm/side; verify clamps before cutting.`
            : allowMinSheetMargin
              ? `Minimum-sheet margin on "${a.part.name}" (${edgeNotes.join(" · ")} vs ${fmtMm(reqMax)}mm margin, ≥${NEST_MIN_EDGE_MARGIN_MM}mm min) — kept to minimize sheet count.`
              : `Reduced margin on "${a.part.name}" (${edgeNotes.join(" · ")} vs ${fmtMm(reqMax)}mm margin) — fits raw sheet, verify clamps before cutting.`,
        });
      } else {
        outOfBoundsIndices.add(i);
        overhangByIdx.set(i, {
          left: Math.round(overL * 10) / 10,
          right: Math.round(overR * 10) / 10,
          bottom: Math.round(overB * 10) / 10,
          top: Math.round(overT * 10) / 10,
        });
      }
    }
  }

  for (let i = 0; i < sheet.placed.length; i++) {
    const a = sheet.placed[i];
    const ba = boundsCache[i];
    const polyA = polyCache[i];
    for (let j = i + 1; j < sheet.placed.length; j++) {
      const b = sheet.placed[j];
      const bb = boundsCache[j];
      const polyB = polyCache[j];

      const isExactBackPair =
        Boolean(sheet.zeroMarginBackPair) &&
        isBackPanelPart(a.part) &&
        isBackPanelPart(b.part);
      const exactPairGap = sheet.recommendedCutBitMm === 3 ? EXACT_BACK_PAIR_3MM_GAP : EXACT_BACK_PAIR_4MM_GAP;
      const pairClrSep = isExactBackPair ? Math.min(clrSep, exactPairGap - 0.001) : clrSep;

      const gapX = Math.max(bb.minX - ba.maxX, ba.minX - bb.maxX);
      const gapY = Math.max(bb.minY - ba.maxY, ba.minY - bb.maxY);
      const aabbOverlap = gapX < pairClrSep && gapY < pairClrSep;
      if (!aabbOverlap) continue;

      if (polyA || polyB) {
        const ptsA = polyA ?? placedPolyPoints(a);
        const ptsB = polyB ?? placedPolyPoints(b);
        if (polygonsClear(ptsA, ptsB, Math.max(0, pairClrSep), undefined, undefined, 0.001)) {
          continue;
        }
      }

      const sep = Math.max(gapX, gapY);
      const shortfall = Math.max(0.01, roundMm2(clearance - sep));

      collidingIndices.add(i);
      collidingIndices.add(j);

      const listI = collisionsByIdx.get(i) ?? [];
      listI.push({ partIndex: j, partName: b.part.name, overlapMm: shortfall });
      collisionsByIdx.set(i, listI);

      const listJ = collisionsByIdx.get(j) ?? [];
      listJ.push({ partIndex: i, partName: a.part.name, overlapMm: shortfall });
      collisionsByIdx.set(j, listJ);
    }
  }

  const conflictsByIndex = new Map<number, PartPlacementConflict>();
  const conflictingIndices: number[] = [];

  for (let i = 0; i < sheet.placed.length; i++) {
    const outOfBounds = outOfBoundsIndices.has(i);
    const overlapping = collidingIndices.has(i);
    if (!outOfBounds && !overlapping) continue;
    const pp = sheet.placed[i];
    const overhangMm = overhangByIdx.get(i) ?? { left: 0, right: 0, bottom: 0, top: 0 };
    const collidingWith = collisionsByIdx.get(i) ?? [];
    const reasons: string[] = [];
    if (outOfBounds) {
      const edges: string[] = [];
      if (overhangMm.left > 0) edges.push(`${fmtMm(overhangMm.left)}mm past left margin`);
      if (overhangMm.right > 0) edges.push(`${fmtMm(overhangMm.right)}mm past right margin`);
      if (overhangMm.bottom > 0) edges.push(`${fmtMm(overhangMm.bottom)}mm past bottom margin`);
      if (overhangMm.top > 0) edges.push(`${fmtMm(overhangMm.top)}mm past top margin`);
      reasons.push(`Outside sheet margin: ${edges.join(", ")}`);
    }
    if (overlapping) {
      const names = collidingWith.slice(0, 3).map((c) => `"${c.partName}"`);
      const extra = collidingWith.length > 3 ? ` +${collidingWith.length - 3} more` : "";
      reasons.push(`Overlaps / too close to ${names.join(", ")}${extra}`);
    }
    const kind: SheetPlacementIssueKind =
      outOfBounds && overlapping ? "both" : outOfBounds ? "out-of-bounds" : "overlap";
    conflictsByIndex.set(i, {
      partIndex: i,
      partName: pp.part.name,
      kind,
      outOfBounds,
      overlapping,
      overhangMm,
      collidingWith,
      reasons,
    });
    conflictingIndices.push(i);
  }

  return {
    conflictsByIndex,
    conflictingIndices,
    outOfBoundsIndices,
    collidingIndices,
    totalConflicts: conflictingIndices.length,
    tightMarginIndices,
    tightMarginByIndex,
    tightMarginCount: tightMarginIndices.size,
    hasTightMarginWarning: tightMarginIndices.size > 0,
    isValid: conflictingIndices.length === 0,
    margins,
  };
}

/**
 * Pulls a part inside the safe sheet margins, then searches near the clamped
 * point for the closest collision-free location when possible.
 */
export function findPullInsidePosition(
  sheet: Sheet,
  partIndex: number,
  params: PlacementAuditParams,
): { x: number; y: number; clearedOverlap: boolean } | null {
  const moving = sheet.placed[partIndex];
  if (!moving) return null;
  const SW = sheet.sheetW;
  const SH = sheet.sheetH;
  const baseMargin = Math.max(0, params.margin);
  const clearance = minCutBitSpacing(params.bitDiameter, params.clearance);
  const margins = nestSheetEdgeMargins(
    baseMargin,
    clearance,
    params.origin ?? "bottom-left",
    params.clampAxis ?? "X",
    params.bitDiameter,
  );
  const minX = Math.ceil((margins.left - baseMargin) * 100) / 100;
  const minY = Math.ceil((margins.bottom - baseMargin) * 100) / 100;
  const maxX = Math.max(minX, Math.floor((SW - margins.right - baseMargin - moving.w) * 100) / 100);
  const maxY = Math.max(minY, Math.floor((SH - margins.top - baseMargin - moving.h) * 100) / 100);

  const clampedX = roundMm2(Math.min(maxX, Math.max(minX, moving.x)));
  const clampedY = roundMm2(Math.min(maxY, Math.max(minY, moving.y)));

  const isFreeAt = (tx: number, ty: number): boolean => {
    if (tx < minX - 0.001 || ty < minY - 0.001 || tx > maxX + 0.001 || ty > maxY + 0.001) return false;
    const isPolyM = isNonRectPolygonPart(moving.part);
    const candPoly = isPolyM ? placedPolyPoints({ ...moving, x: tx, y: ty }) : null;
    for (let j = 0; j < sheet.placed.length; j++) {
      if (j === partIndex) continue;
      const other = sheet.placed[j];
      const clr = Math.max(0, clearance - 0.001);
      const aabbOverlap =
        tx + moving.w + clr > other.x &&
        other.x + other.w + clr > tx &&
        ty + moving.h + clr > other.y &&
        other.y + other.h + clr > ty;
      if (!aabbOverlap) continue;
      if (isPolyM || isNonRectPolygonPart(other.part)) {
        const ptsA = candPoly ?? placedPolyPoints({ ...moving, x: tx, y: ty });
        const ptsB = placedPolyPoints(other);
        if (polygonsClear(ptsA, ptsB, clearance, undefined, undefined, 0.001)) continue;
      }
      return false;
    }
    return true;
  };

  if (isFreeAt(clampedX, clampedY)) {
    return { x: clampedX, y: clampedY, clearedOverlap: true };
  }

  // First try tight edge-snapped spots around neighbors, then coarse grid inside sheet margins
  let best: { x: number; y: number; dist: number } | null = null;
  const tryCand = (tx: number, ty: number) => {
    const rx = roundMm2(tx);
    const ry = roundMm2(ty);
    if (!isFreeAt(rx, ry)) return;
    const d = Math.hypot(rx - clampedX, ry - clampedY);
    if (!best || d < best.dist) best = { x: rx, y: ry, dist: d };
  };

  const candXs = new Set<number>([minX, maxX, clampedX]);
  const candYs = new Set<number>([minY, maxY, clampedY]);
  const pad = Math.max(0, clearance);
  for (let j = 0; j < sheet.placed.length; j++) {
    if (j === partIndex) continue;
    const o = sheet.placed[j];
    candXs.add(Math.ceil((o.x + o.w + pad) * 100) / 100);
    candXs.add(Math.floor((o.x - moving.w - pad) * 100) / 100);
    candXs.add(roundMm2(o.x));
    candYs.add(Math.ceil((o.y + o.h + pad) * 100) / 100);
    candYs.add(Math.floor((o.y - moving.h - pad) * 100) / 100);
    candYs.add(roundMm2(o.y));
  }
  for (const cx of candXs) {
    if (cx < minX - 0.001 || cx > maxX + 0.001) continue;
    for (const cy of candYs) {
      if (cy < minY - 0.001 || cy > maxY + 0.001) continue;
      tryCand(cx, cy);
    }
  }
  if (best) {
    return { x: (best as { x: number; y: number }).x, y: (best as { x: number; y: number }).y, clearedOverlap: true };
  }

  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const step = Math.max(25, Math.min(80, Math.min(moving.w, moving.h) * 0.5));
  for (let tx = minX; tx <= maxX + 0.1; tx += step) {
    for (let ty = minY; ty <= maxY + 0.1; ty += step) {
      tryCand(Math.min(maxX, tx), Math.min(maxY, ty));
    }
    if (spanX === 0) break;
  }
  if (best) {
    return { x: (best as { x: number; y: number }).x, y: (best as { x: number; y: number }).y, clearedOverlap: true };
  }
  if (spanY === 0 && isFreeAt(clampedX, minY)) {
    return { x: clampedX, y: minY, clearedOverlap: true };
  }
  return { x: clampedX, y: clampedY, clearedOverlap: false };
}

/**
 * Snaps a freely dragged part gently to safe sheet margin edges and nearby part
 * edges/clearances when within thresholdMm — never blocks or clamps movement.
 */
export function snapFreePlacementPosition(
  sheet: Sheet,
  movedIdx: number,
  candX: number,
  candY: number,
  params: PlacementAuditParams,
  thresholdMm = 14,
): { x: number; y: number } {
  const moving = sheet.placed[movedIdx];
  if (!moving) return { x: roundMm2(candX), y: roundMm2(candY) };
  const baseMargin = Math.max(0, params.margin);
  const clr = minCutBitSpacing(params.bitDiameter, params.clearance);
  const margins = nestSheetEdgeMargins(
    baseMargin,
    clr,
    params.origin ?? "bottom-left",
    params.clampAxis ?? "X",
    params.bitDiameter,
  );
  const minX = Math.ceil((margins.left - baseMargin) * 100) / 100;
  const minY = Math.ceil((margins.bottom - baseMargin) * 100) / 100;
  const maxX = Math.floor((sheet.sheetW - margins.right - baseMargin - moving.w) * 100) / 100;
  const maxY = Math.floor((sheet.sheetH - margins.top - baseMargin - moving.h) * 100) / 100;

  const xs: number[] = [minX, maxX];
  const ys: number[] = [minY, maxY];
  sheet.placed.forEach((other, i) => {
    if (i === movedIdx) return;
    xs.push(
      other.x,
      other.x + other.w - moving.w,
      Math.ceil((other.x + other.w + clr) * 100) / 100,
      Math.floor((other.x - moving.w - clr) * 100) / 100,
    );
    ys.push(
      other.y,
      other.y + other.h - moving.h,
      Math.ceil((other.y + other.h + clr) * 100) / 100,
      Math.floor((other.y - moving.h - clr) * 100) / 100,
    );
  });

  let bestX = candX;
  let bestDx = thresholdMm;
  for (const cx of xs) {
    const d = Math.abs(candX - cx);
    if (d <= bestDx) {
      bestDx = d;
      bestX = cx;
    }
  }
  let bestY = candY;
  let bestDy = thresholdMm;
  for (const cy of ys) {
    const d = Math.abs(candY - cy);
    if (d <= bestDy) {
      bestDy = d;
      bestY = cy;
    }
  }
  return { x: roundMm2(bestX), y: roundMm2(bestY) };
}

/**
 * Enforces safe sheet margins and minimum cut-bit spacing (at least bitDiameter + 0.01 mm)
 * whenever a part is manually moved, dragged, nudged, or rotated in CNC Output or Sheet Simulation.
 */
export function enforceMinCutBitPlacement(
  sheet: Sheet,
  movedIdx: number,
  candX: number,
  candY: number,
  params: PlacementAuditParams,
  opts?: {
    w?: number;
    h?: number;
    rotated?: boolean;
    rotDeg?: RotDeg;
    mirrorX?: boolean;
    mirrorY?: boolean;
    fallbackX?: number;
    fallbackY?: number;
  },
): { x: number; y: number; adjusted: boolean; blocked: boolean; minGapMm: number } {
  const moving = sheet.placed[movedIdx];
  const minGap = minCutBitSpacing(params.bitDiameter, params.clearance);
  const rawRx = roundMm2(candX);
  const rawRy = roundMm2(candY);
  if (!moving) {
    return { x: rawRx, y: rawRy, adjusted: false, blocked: false, minGapMm: minGap };
  }

  const moveW = opts?.w ?? moving.w;
  const moveH = opts?.h ?? moving.h;
  const baseMargin = Math.max(0, params.margin);
  const margins = nestSheetEdgeMargins(
    baseMargin,
    minGap,
    params.origin ?? "bottom-left",
    params.clampAxis ?? "X",
    params.bitDiameter,
  );
  const minX = Math.ceil((margins.left - baseMargin) * 100) / 100;
  const minY = Math.ceil((margins.bottom - baseMargin) * 100) / 100;
  const maxX = Math.max(minX, Math.floor((sheet.sheetW - margins.right - baseMargin - moveW) * 100) / 100);
  const maxY = Math.max(minY, Math.floor((sheet.sheetH - margins.top - baseMargin - moveH) * 100) / 100);

  const clampedX = roundMm2(Math.min(maxX, Math.max(minX, rawRx)));
  const clampedY = roundMm2(Math.min(maxY, Math.max(minY, rawRy)));
  const isPolyM = isNonRectPolygonPart(moving.part);

  const makeMovingAt = (tx: number, ty: number): PlacedPart => ({
    ...moving,
    x: tx,
    y: ty,
    w: moveW,
    h: moveH,
    rotated: opts?.rotated ?? moving.rotated,
    ...(opts?.rotDeg !== undefined ? { rotDeg: opts.rotDeg } : {}),
    ...(opts?.mirrorX !== undefined ? { mirrorX: opts.mirrorX } : {}),
    ...(opts?.mirrorY !== undefined ? { mirrorY: opts.mirrorY } : {}),
  });

  const gapCheckEps = 0.001;
  const isClearAt = (tx: number, ty: number): boolean => {
    if (tx < minX - gapCheckEps || ty < minY - gapCheckEps || tx > maxX + gapCheckEps || ty > maxY + gapCheckEps) {
      return false;
    }
    const candPoly = isPolyM ? placedPolyPoints(makeMovingAt(tx, ty)) : null;
    for (let j = 0; j < sheet.placed.length; j++) {
      if (j === movedIdx) continue;
      const other = sheet.placed[j];
      const gapX = Math.max(other.x - (tx + moveW), tx - (other.x + other.w));
      const gapY = Math.max(other.y - (ty + moveH), ty - (other.y + other.h));
      const tooClose = gapX < minGap - gapCheckEps && gapY < minGap - gapCheckEps;
      if (!tooClose) continue;
      if (isPolyM || isNonRectPolygonPart(other.part)) {
        const ptsA = candPoly ?? placedPolyPoints(makeMovingAt(tx, ty));
        const ptsB = placedPolyPoints(other);
        if (polygonsClear(ptsA, ptsB, Math.max(0, minGap - gapCheckEps), undefined, undefined, 0.001)) {
          continue;
        }
      }
      return false;
    }
    return true;
  };

  if (isClearAt(clampedX, clampedY)) {
    return {
      x: clampedX,
      y: clampedY,
      adjusted: Math.abs(clampedX - rawRx) > 0.001 || Math.abs(clampedY - rawRy) > 0.001,
      blocked: false,
      minGapMm: minGap,
    };
  }

  // Push cleanly out to the nearest valid neighbor boundary keeping >= minGap (rounded outward to 0.01 mm).
  let best: { x: number; y: number; dist: number } | null = null;
  const tryCand = (tx: number, ty: number) => {
    const rx = roundMm2(tx);
    const ry = roundMm2(ty);
    if (!isClearAt(rx, ry)) return;
    const d = Math.hypot(rx - clampedX, ry - clampedY);
    if (!best || d < best.dist) best = { x: rx, y: ry, dist: d };
  };

  const candXs: number[] = [minX, maxX, clampedX];
  const candYs: number[] = [minY, maxY, clampedY];
  for (let j = 0; j < sheet.placed.length; j++) {
    if (j === movedIdx) continue;
    const o = sheet.placed[j];
    const gapX = Math.max(o.x - (clampedX + moveW), clampedX - (o.x + o.w));
    const gapY = Math.max(o.y - (clampedY + moveH), clampedY - (o.y + o.h));
    if (gapX < minGap - gapCheckEps && gapY < minGap - gapCheckEps) {
      const pushR = Math.ceil((o.x + o.w + minGap) * 100) / 100;
      const pushL = Math.floor((o.x - moveW - minGap) * 100) / 100;
      const pushT = Math.ceil((o.y + o.h + minGap) * 100) / 100;
      const pushB = Math.floor((o.y - moveH - minGap) * 100) / 100;
      tryCand(pushR, clampedY);
      tryCand(pushL, clampedY);
      tryCand(clampedX, pushT);
      tryCand(clampedX, pushB);
      candXs.push(pushR, pushL);
      candYs.push(pushT, pushB);
    }
  }

  for (const cx of candXs) {
    if (cx < minX - gapCheckEps || cx > maxX + gapCheckEps) continue;
    for (const cy of candYs) {
      if (cy < minY - gapCheckEps || cy > maxY + gapCheckEps) continue;
      tryCand(cx, cy);
    }
  }

  // Full-sheet nearest-free-slot fallback: scan every neighbor edge/corner anchor so dragging
  // across crowded parts always drops smoothly into the closest open pocket instead of freezing.
  if (!best) {
    const allXs = new Set<number>([minX, maxX, clampedX]);
    const allYs = new Set<number>([minY, maxY, clampedY]);
    for (let j = 0; j < sheet.placed.length; j++) {
      if (j === movedIdx) continue;
      const o = sheet.placed[j];
      const pushR = Math.ceil((o.x + o.w + minGap) * 100) / 100;
      const pushL = Math.floor((o.x - moveW - minGap) * 100) / 100;
      const pushT = Math.ceil((o.y + o.h + minGap) * 100) / 100;
      const pushB = Math.floor((o.y - moveH - minGap) * 100) / 100;
      const alignL = roundMm2(o.x);
      const alignB = roundMm2(o.y);
      if (pushR >= minX - gapCheckEps && pushR <= maxX + gapCheckEps) allXs.add(pushR);
      if (pushL >= minX - gapCheckEps && pushL <= maxX + gapCheckEps) allXs.add(pushL);
      if (alignL >= minX - gapCheckEps && alignL <= maxX + gapCheckEps) allXs.add(alignL);
      if (pushT >= minY - gapCheckEps && pushT <= maxY + gapCheckEps) allYs.add(pushT);
      if (pushB >= minY - gapCheckEps && pushB <= maxY + gapCheckEps) allYs.add(pushB);
      if (alignB >= minY - gapCheckEps && alignB <= maxY + gapCheckEps) allYs.add(alignB);
    }
    const sortedXs = [...allXs].sort((a, b) => Math.abs(a - clampedX) - Math.abs(b - clampedX)).slice(0, 48);
    const sortedYs = [...allYs].sort((a, b) => Math.abs(a - clampedY) - Math.abs(b - clampedY)).slice(0, 48);
    for (const cx of sortedXs) {
      for (const cy of sortedYs) {
        const curBest = best as { x: number; y: number; dist: number } | null;
        if (curBest && Math.hypot(cx - clampedX, cy - clampedY) >= curBest.dist) continue;
        tryCand(cx, cy);
      }
    }
  }

  if (best) {
    const chosen = best as { x: number; y: number };
    return { x: chosen.x, y: chosen.y, adjusted: true, blocked: false, minGapMm: minGap };
  }

  // Fallback to previous valid spot when completely boxed in between parts.
  const fbX = roundMm2(opts?.fallbackX ?? moving.x);
  const fbY = roundMm2(opts?.fallbackY ?? moving.y);
  return { x: fbX, y: fbY, adjusted: true, blocked: true, minGapMm: minGap };
}

export interface PushedNeighborMove {
  index: number;
  instanceKey?: string;
  x: number;
  y: number;
}

export interface ManualMovePushResult {
  x: number;
  y: number;
  adjusted: boolean;
  blocked: boolean;
  minGapMm: number;
  pushed: PushedNeighborMove[];
  mode: "exact" | "pushed" | "relocated" | "blocked";
}

/**
 * Effortless manual part mover for crowded nesting sheets:
 * 1) Places directly at the clamped cursor position if clear (>= bitDiameter + 0.01 mm).
 * 2) If `allowPush` is enabled and unlocked neighbors are in the way, smoothly slides bumped
 *    neighbors outward in a chained wave while preserving exact >= minGap spacing and sheet bounds.
 * 3) Falls back to full-sheet nearest-free-slot relocation if pushing hits a wall or locked part.
 * 4) Only returns `blocked: true` when the part literally cannot fit anywhere on the sheet.
 */
export function solveManualMoveWithPush(
  sheet: Sheet,
  movedIdx: number,
  candX: number,
  candY: number,
  params: PlacementAuditParams,
  opts?: {
    w?: number;
    h?: number;
    rotated?: boolean;
    rotDeg?: RotDeg;
    mirrorX?: boolean;
    mirrorY?: boolean;
    fallbackX?: number;
    fallbackY?: number;
    lockedIndices?: Set<number>;
    allowPush?: boolean;
  },
): ManualMovePushResult {
  const moving = sheet.placed[movedIdx];
  const minGap = minCutBitSpacing(params.bitDiameter, params.clearance);
  const rawRx = roundMm2(candX);
  const rawRy = roundMm2(candY);
  if (!moving) {
    return { x: rawRx, y: rawRy, adjusted: false, blocked: false, minGapMm: minGap, pushed: [], mode: "exact" };
  }

  const moveW = opts?.w ?? moving.w;
  const moveH = opts?.h ?? moving.h;
  const baseMargin = Math.max(0, params.margin);
  const margins = nestSheetEdgeMargins(
    baseMargin,
    minGap,
    params.origin ?? "bottom-left",
    params.clampAxis ?? "X",
    params.bitDiameter,
  );
  const minX = Math.ceil((margins.left - baseMargin) * 100) / 100;
  const minY = Math.ceil((margins.bottom - baseMargin) * 100) / 100;
  const maxX = Math.max(minX, Math.floor((sheet.sheetW - margins.right - baseMargin - moveW) * 100) / 100);
  const maxY = Math.max(minY, Math.floor((sheet.sheetH - margins.top - baseMargin - moveH) * 100) / 100);

  const clampedX = roundMm2(Math.min(maxX, Math.max(minX, rawRx)));
  const clampedY = roundMm2(Math.min(maxY, Math.max(minY, rawRy)));
  const eps = 0.001;
  const locked = opts?.lockedIndices;

  const makePlaced = (idx: number, tx: number, ty: number): PlacedPart => {
    const p = sheet.placed[idx];
    if (idx !== movedIdx) return { ...p, x: tx, y: ty };
    return {
      ...p,
      x: tx,
      y: ty,
      w: moveW,
      h: moveH,
      rotated: opts?.rotated ?? p.rotated,
      ...(opts?.rotDeg !== undefined ? { rotDeg: opts.rotDeg } : {}),
      ...(opts?.mirrorX !== undefined ? { mirrorX: opts.mirrorX } : {}),
      ...(opts?.mirrorY !== undefined ? { mirrorY: opts.mirrorY } : {}),
    };
  };

  const partsClear = (a: PlacedPart, b: PlacedPart): boolean => {
    const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
    const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
    if (gapX >= minGap - eps || gapY >= minGap - eps) return true;
    if (isNonRectPolygonPart(a.part) || isNonRectPolygonPart(b.part)) {
      return polygonsClear(placedPolyPoints(a), placedPolyPoints(b), Math.max(0, minGap - eps), undefined, undefined, eps);
    }
    return false;
  };

  // Fast path: direct clamped cursor spot is completely clear.
  const movedCand = makePlaced(movedIdx, clampedX, clampedY);
  const directClear = sheet.placed.every((_, j) => {
    if (j === movedIdx) return true;
    return partsClear(movedCand, sheet.placed[j]);
  });
  if (directClear) {
    return {
      x: clampedX,
      y: clampedY,
      adjusted: Math.abs(clampedX - rawRx) > 0.001 || Math.abs(clampedY - rawRy) > 0.001,
      blocked: false,
      minGapMm: minGap,
      pushed: [],
      mode: "exact",
    };
  }

  // Try chained neighbor push wave when enabled.
  if (opts?.allowPush !== false && sheet.placed.length > 1) {
    const dx = rawRx - (opts?.fallbackX ?? moving.x);
    const dy = rawRy - (opts?.fallbackY ?? moving.y);
    type PushDir = "right" | "left" | "up" | "down";
    const dirScores: Array<{ dir: PushDir; score: number }> = [
      { dir: "right", score: dx },
      { dir: "left", score: -dx },
      { dir: "up", score: dy },
      { dir: "down", score: -dy },
    ];
    dirScores.sort((a, b) => b.score - a.score);

    let bestPush: { pushed: PushedNeighborMove[]; totalDist: number; count: number } | null = null;
    const maxIters = Math.min(48, sheet.placed.length * 3);

    for (const { dir } of dirScores) {
      const sim: PlacedPart[] = sheet.placed.map((p, idx) =>
        idx === movedIdx ? makePlaced(idx, clampedX, clampedY) : { ...p },
      );
      const waveMoved = new Set<number>([movedIdx]);
      let valid = true;

      for (let iter = 0; iter < maxIters && valid; iter++) {
        let changedAny = false;
        for (let aIdx = 0; aIdx < sim.length && valid; aIdx++) {
          if (!waveMoved.has(aIdx)) continue;
          const a = sim[aIdx];
          for (let bIdx = 0; bIdx < sim.length; bIdx++) {
            if (bIdx === aIdx || bIdx === movedIdx) continue;
            const b = sim[bIdx];
            if (partsClear(a, b)) continue;
            if (locked?.has(bIdx)) {
              valid = false;
              break;
            }
            const bMaxX = Math.floor((sheet.sheetW - margins.right - baseMargin - b.w) * 100) / 100;
            const bMaxY = Math.floor((sheet.sheetH - margins.top - baseMargin - b.h) * 100) / 100;
            let nx = b.x;
            let ny = b.y;
            if (dir === "right") nx = Math.ceil((a.x + a.w + minGap) * 100) / 100;
            else if (dir === "left") nx = Math.floor((a.x - b.w - minGap) * 100) / 100;
            else if (dir === "up") ny = Math.ceil((a.y + a.h + minGap) * 100) / 100;
            else ny = Math.floor((a.y - b.h - minGap) * 100) / 100;

            if (nx < minX - eps || nx > bMaxX + eps || ny < minY - eps || ny > bMaxY + eps) {
              valid = false;
              break;
            }
            if (Math.abs(nx - b.x) > 0.001 || Math.abs(ny - b.y) > 0.001) {
              sim[bIdx] = { ...b, x: nx, y: ny };
              waveMoved.add(bIdx);
              changedAny = true;
            }
          }
        }
        if (!changedAny) break;
      }

      if (!valid) continue;

      // Full pairwise safety audit (ensures zero accidental collisions with non-wave or locked parts).
      for (let i = 0; i < sim.length && valid; i++) {
        const pi = sim[i];
        const iMaxX = Math.floor((sheet.sheetW - margins.right - baseMargin - pi.w) * 100) / 100;
        const iMaxY = Math.floor((sheet.sheetH - margins.top - baseMargin - pi.h) * 100) / 100;
        if (pi.x < minX - eps || pi.x > iMaxX + eps || pi.y < minY - eps || pi.y > iMaxY + eps) {
          valid = false;
          break;
        }
        for (let j = i + 1; j < sim.length; j++) {
          if (!partsClear(pi, sim[j])) {
            valid = false;
            break;
          }
        }
      }
      if (!valid) continue;

      const pushed: PushedNeighborMove[] = [];
      let totalDist = 0;
      for (let idx = 0; idx < sim.length; idx++) {
        if (idx === movedIdx) continue;
        const orig = sheet.placed[idx];
        const next = sim[idx];
        const d = Math.hypot(next.x - orig.x, next.y - orig.y);
        if (d > 0.001) {
          pushed.push({ index: idx, instanceKey: orig.instanceKey, x: next.x, y: next.y });
          totalDist += d;
        }
      }
      if (
        !bestPush ||
        totalDist < bestPush.totalDist - 0.01 ||
        (Math.abs(totalDist - bestPush.totalDist) <= 0.01 && pushed.length < bestPush.count)
      ) {
        bestPush = { pushed, totalDist, count: pushed.length };
      }
    }

    if (bestPush) {
      return {
        x: clampedX,
        y: clampedY,
        adjusted: Math.abs(clampedX - rawRx) > 0.001 || Math.abs(clampedY - rawRy) > 0.001,
        blocked: false,
        minGapMm: minGap,
        pushed: bestPush.pushed,
        mode: bestPush.pushed.length > 0 ? "pushed" : "exact",
      };
    }
  }

  // Fallback: smart nearest-free-slot scan across the whole sheet without moving neighbors.
  const fallback = enforceMinCutBitPlacement(sheet, movedIdx, rawRx, rawRy, params, opts);
  return {
    ...fallback,
    pushed: [],
    mode: fallback.blocked ? "blocked" : "relocated",
  };
}

/**
 * Checks whether a placed part is locked using either its unique instanceKey
 * (preferred, prevents duplicate parts from locking each other) or a legacy
 * canonical partKey lock entry.
 */
export function isCncPlacementLocked(
  lockedPlacements: Record<string, { partKey?: string; instanceKey?: string }> | undefined,
  canonicalKey: string,
  instanceKey?: string,
): boolean {
  if (!lockedPlacements) return false;
  if (instanceKey && lockedPlacements[instanceKey]) return true;
  if (lockedPlacements[canonicalKey]) {
    const entry = lockedPlacements[canonicalKey];
    // If entry specifies a different instanceKey, do not lock sibling duplicates
    if (entry.instanceKey && instanceKey && entry.instanceKey !== instanceKey) return false;
    return true;
  }
  return false;
}

export interface AutoSpaceSheetParams {
  baseMargin: number;
  bitDiameter: number;
  clearance?: number;
  origin?: Settings["cncSimulation"]["origin"];
  clampAxis?: "X" | "Y";
  /** Indices the user just moved — kept as close to their dropped spot as possible. */
  anchorIndices?: ReadonlySet<number>;
  /** Indices that MUST NOT move (frozen / CNC-locked parts). */
  lockedIndices?: ReadonlySet<number>;
  /** If true (default), every unlocked part is kept inside sheet border margins.
   *  If false, parts completely outside the sheet stay staged outside while still being spaced apart. */
  enforceSheetBounds?: boolean;
  maxIterations?: number;
}

export interface AutoSpaceSheetResult {
  placed: PlacedPart[];
  movedIndices: number[];
  movedCount: number;
  minGapMm: number;
  marginMm: number;
  allClear: boolean;
  stillCollidingCount: number;
  stillOutOfBoundsCount: number;
}

/**
 * Resolves the intended cut bit diameter (mm), minimum gap (>= bit + 0.01 mm),
 * and safe border margin for a sheet WITHOUT letting a temporarily too-close
 * manual drop downgrade the sheet's target bit from 6mm to 4mm.
 */
export function resolveSheetTargetSpacing(
  sheet: Sheet,
  S: Settings,
  clampAxis: "X" | "Y" = "X",
): { bitMm: number; minGapMm: number; marginMm: number; baseMargin: number } {
  const mode = S.cncSimulation?.cutBitMode ?? "auto-from-gap";
  const baseMargin = Math.max(0, Number(S.sheetMargin ?? 0));
  const fallbackBit = Number(S.bitDiameter || 4);
  const cp = resolveSheetCutParams(sheet, S);
  const targetBit =
    mode === "auto-from-gap" && (sheet.recommendedCutBitMm === 4 || sheet.recommendedCutBitMm === 6)
      ? sheet.recommendedCutBitMm
      : cp.bitMm > 0
        ? cp.bitMm
        : fallbackBit;
  const configuredGap =
    mode === "auto-from-gap" && (sheet.recommendedCutBitMm === 4 || sheet.recommendedCutBitMm === 6)
      ? Math.max(sheet.effectiveGapMm ?? 0, roundMm2(targetBit + 0.01))
      : cp.gapMm;
  const minGapMm = minCutBitSpacing(targetBit, configuredGap);
  const margins = nestSheetEdgeMargins(
    baseMargin,
    minGapMm,
    S.cncSimulation?.origin ?? "bottom-left",
    clampAxis,
    targetBit,
  );
  return {
    bitMm: targetBit,
    minGapMm,
    marginMm: margins.left,
    baseMargin,
  };
}

/**
 * Gently separates overlapping / too-close parts to at least (bitDiameter + 0.01 mm)
 * and clamps parts inside the safe sheet border margins — moving parts by the
 * smallest possible distance WITHOUT re-nesting, rotating, or reordering.
 */
export function autoSpaceSheetPlacements(
  sheet: Sheet,
  params: AutoSpaceSheetParams,
): AutoSpaceSheetResult {
  const SW = sheet.sheetW;
  const SH = sheet.sheetH;
  const baseMargin = Math.max(0, params.baseMargin);
  const minGap = minCutBitSpacing(params.bitDiameter, params.clearance);
  const margins = nestSheetEdgeMargins(
    baseMargin,
    minGap,
    params.origin ?? "bottom-left",
    params.clampAxis ?? "X",
    params.bitDiameter,
  );
  const enforceBounds = params.enforceSheetBounds !== false;
  const locked = params.lockedIndices;
  const anchors = params.anchorIndices;
  const maxIters = params.maxIterations ?? Math.max(80, Math.min(200, sheet.placed.length * 4));
  const eps = 0.001;

  const minX = Math.ceil((margins.left - baseMargin) * 100) / 100;
  const minY = Math.ceil((margins.bottom - baseMargin) * 100) / 100;
  const maxXFor = (p: PlacedPart) => Math.max(minX, Math.floor((SW - margins.right - baseMargin - p.w) * 100) / 100);
  const maxYFor = (p: PlacedPart) => Math.max(minY, Math.floor((SH - margins.top - baseMargin - p.h) * 100) / 100);

  const isFullyOutsideSheet = (p: PlacedPart): boolean => {
    const rightLimit = SW - margins.right - baseMargin;
    const topLimit = SH - margins.top - baseMargin;
    return p.x + p.w <= minX - 1 || p.x >= rightLimit + 1 || p.y + p.h <= minY - 1 || p.y >= topLimit + 1;
  };

  // Determine which parts are constrained to the sheet borders.
  const sim: PlacedPart[] = sheet.placed.map((p) => ({ ...p }));
  const boundIndices = new Set<number>();
  for (let i = 0; i < sim.length; i++) {
    if (enforceBounds || !isFullyOutsideSheet(sim[i])) {
      boundIndices.add(i);
    }
  }

  const clampPart = (idx: number) => {
    if (locked?.has(idx) || !boundIndices.has(idx)) return;
    const p = sim[idx];
    const mx = maxXFor(p);
    const my = maxYFor(p);
    const nx = roundMm2(Math.min(mx, Math.max(minX, p.x)));
    const ny = roundMm2(Math.min(my, Math.max(minY, p.y)));
    if (nx !== p.x || ny !== p.y) sim[idx] = { ...p, x: nx, y: ny };
  };

  const partsClear = (a: PlacedPart, b: PlacedPart): boolean => {
    const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
    const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
    if (gapX >= minGap - eps || gapY >= minGap - eps) return true;
    if (isNonRectPolygonPart(a.part) || isNonRectPolygonPart(b.part)) {
      return polygonsClear(placedPolyPoints(a), placedPolyPoints(b), Math.max(0, minGap - eps), undefined, undefined, eps);
    }
    return false;
  };

  // Step 1: clamp all bound unlocked parts inside the safe sheet border margins.
  for (let i = 0; i < sim.length; i++) clampPart(i);

  // Step 2: iterative minimum-displacement pairwise separation (preserves user layout).
  for (let iter = 0; iter < maxIters; iter++) {
    let movedAny = false;
    for (let i = 0; i < sim.length; i++) {
      for (let j = i + 1; j < sim.length; j++) {
        const a = sim[i];
        const b = sim[j];
        if (partsClear(a, b)) continue;
        // Skip pushing a staged-outside part against an inside part (already clear or intentionally parked outside).
        if (boundIndices.has(i) !== boundIndices.has(j)) continue;
        const aLocked = Boolean(locked?.has(i));
        const bLocked = Boolean(locked?.has(j));
        if (aLocked && bLocked) continue;

        const pushRight = a.x + a.w + minGap - b.x; // push b +x / a -x
        const pushLeft = b.x + b.w + minGap - a.x;  // push b -x / a +x
        const pushUp = a.y + a.h + minGap - b.y;    // push b +y / a -y
        const pushDown = b.y + b.h + minGap - a.y;  // push b -y / a +y

        const candidates: Array<{ axis: "x" | "y"; dir: 1 | -1; amt: number }> = [
          { axis: "x", dir: 1, amt: Math.max(0, pushRight) },
          { axis: "x", dir: -1, amt: Math.max(0, pushLeft) },
          { axis: "y", dir: 1, amt: Math.max(0, pushUp) },
          { axis: "y", dir: -1, amt: Math.max(0, pushDown) },
        ];
        // Prefer pushing along the smallest overlap axis (minimal layout disturbance).
        // If that axis is pinned between sheet walls, try the other candidate directions.
        candidates.sort((c1, c2) => c1.amt - c2.amt);
        const aAnchor = Boolean(anchors?.has(i));
        const bAnchor = Boolean(anchors?.has(j));
        let bShare = 0.5;
        if (aLocked) bShare = 1;
        else if (bLocked) bShare = 0;
        else if (aAnchor && !bAnchor) bShare = 1;
        else if (bAnchor && !aAnchor) bShare = 0;

        let clearedPair = false;
        let partialBest: { a: PlacedPart; b: PlacedPart } | null = null;
        for (const pick of candidates) {
          const need = Math.ceil(Math.max(0.01, pick.amt) * 100) / 100;
          const moveB = pick.dir * Math.ceil(need * bShare * 100) / 100;
          const saveA = sim[i];
          const saveB = sim[j];

          const applyAxis = (idx: number, delta: number): number => {
            if (locked?.has(idx) || Math.abs(delta) < 0.001) return 0;
            const p = sim[idx];
            if (pick.axis === "x") {
              const raw = roundMm2(p.x + delta);
              const next = boundIndices.has(idx) ? roundMm2(Math.min(maxXFor(p), Math.max(minX, raw))) : raw;
              const actual = next - p.x;
              sim[idx] = { ...p, x: next };
              return actual;
            } else {
              const raw = roundMm2(p.y + delta);
              const next = boundIndices.has(idx) ? roundMm2(Math.min(maxYFor(p), Math.max(minY, raw))) : raw;
              const actual = next - p.y;
              sim[idx] = { ...p, y: next };
              return actual;
            }
          };

          const actualB = applyAxis(j, moveB);
          const remainingForA = -pick.dir * Math.max(0, Math.ceil((need - Math.abs(actualB)) * 100) / 100);
          const actualA = applyAxis(i, aLocked ? 0 : remainingForA);
          const covered = Math.abs(actualB) + Math.abs(actualA);
          if (!bLocked && covered < need - 0.005) {
            const extraB = pick.dir * Math.ceil((need - covered) * 100) / 100;
            applyAxis(j, extraB);
          }

          const didMove =
            Math.abs(sim[i].x - saveA.x) > 0.001 ||
            Math.abs(sim[i].y - saveA.y) > 0.001 ||
            Math.abs(sim[j].x - saveB.x) > 0.001 ||
            Math.abs(sim[j].y - saveB.y) > 0.001;

          if (partsClear(sim[i], sim[j])) {
            if (didMove) movedAny = true;
            clearedPair = true;
            break;
          }
          if (didMove && !partialBest) {
            partialBest = { a: sim[i], b: sim[j] };
          }
          sim[i] = saveA;
          sim[j] = saveB;
        }
        if (!clearedPair && partialBest) {
          sim[i] = partialBest.a;
          sim[j] = partialBest.b;
          movedAny = true;
        }
      }
    }
    if (!movedAny) break;
  }

  // Step 3: audit results and collect moved indices.
  const movedIndices: number[] = [];
  for (let i = 0; i < sim.length; i++) {
    const orig = sheet.placed[i];
    const next = sim[i];
    if (Math.abs(next.x - orig.x) > 0.005 || Math.abs(next.y - orig.y) > 0.005) {
      movedIndices.push(i);
    }
  }

  const collidingSet = new Set<number>();
  const outSet = new Set<number>();
  for (let i = 0; i < sim.length; i++) {
    const p = sim[i];
    if (p.x < minX - 0.05 || p.y < minY - 0.05 || p.x > maxXFor(p) + 0.05 || p.y > maxYFor(p) + 0.05) {
      outSet.add(i);
    }
    for (let j = i + 1; j < sim.length; j++) {
      if (!partsClear(p, sim[j])) {
        collidingSet.add(i);
        collidingSet.add(j);
      }
    }
  }

  return {
    placed: sim,
    movedIndices,
    movedCount: movedIndices.length,
    minGapMm: minGap,
    marginMm: margins.left,
    allClear: collidingSet.size === 0 && outSet.size === 0,
    stillCollidingCount: collidingSet.size,
    stillOutOfBoundsCount: outSet.size,
  };
}

export interface LargestBottomLeftPlan {
  targetIndex: number;
  targetPart: PlacedPart | null;
  flipX: boolean;
  flipY: boolean;
  rotate180?: boolean;
  beforeCornerDistMm: number;
  afterCornerDistMm: number;
  improved: boolean;
  useW: number;
  useH: number;
}

/**
 * Picks the largest real part on a sheet (falling back to spare strips only if a sheet
 * contains nothing else) and evaluates None / Flip X / Flip Y / Flip X+Y in visual screen
 * coordinates to bring that part closest to the visual bottom-left corner.
 * Rectangular parts keep un-mirrored geometry via position-only reflection; sheets with
 * interlocked non-rect polygons reject unsafe single-axis flips and use rigid 180°
 * rotation for X+Y so every polygon, hole, groove, and interlock clearance stays exact.
 */
export function planLargestPartBottomLeft(
  sheet: Sheet,
  marginMm: number,
  nestFrom: Settings["nestFrom"] = "bottom left",
): LargestBottomLeftPlan {
  const SW = sheet.sheetW;
  const SH = sheet.sheetH;
  const useW = Math.max(0, SW - 2 * marginMm);
  const useH = Math.max(0, SH - 2 * marginMm);
  if (!sheet.placed.length) {
    return {
      targetIndex: -1,
      targetPart: null,
      flipX: false,
      flipY: false,
      rotate180: false,
      beforeCornerDistMm: 0,
      afterCornerDistMm: 0,
      improved: false,
      useW,
      useH,
    };
  }

  // Prefer real cabinet panels over spare filler strips when picking the largest anchor part.
  const hasRealParts = sheet.placed.some((p) => !isSpareToeKickPart(p.part));
  let targetIndex = -1;
  let bestArea = -1;
  let bestMaxDim = -1;
  for (let i = 0; i < sheet.placed.length; i++) {
    const p = sheet.placed[i];
    if (hasRealParts && isSpareToeKickPart(p.part)) continue;
    const area = p.w * p.h;
    const maxDim = Math.max(p.w, p.h);
    if (area > bestArea + 0.01 || (Math.abs(area - bestArea) <= 0.01 && maxDim > bestMaxDim + 0.01)) {
      bestArea = area;
      bestMaxDim = maxDim;
      targetIndex = i;
    }
  }
  const target = targetIndex >= 0 ? sheet.placed[targetIndex] : null;
  if (!target) {
    return {
      targetIndex: -1,
      targetPart: null,
      flipX: false,
      flipY: false,
      rotate180: false,
      beforeCornerDistMm: 0,
      afterCornerDistMm: 0,
      improved: false,
      useW,
      useH,
    };
  }

  const hasNonRect = sheet.placed.some((p) => isNonRectPolygonPart(p.part));
  const origPolys = hasNonRect ? sheet.placed.map((p) => placedPolyPoints(p)) : null;

  const isSingleAxisFlipSafe = (flipX: boolean, flipY: boolean): boolean => {
    if (!hasNonRect || !origPolys || flipX === flipY) return true;
    const n = sheet.placed.length;
    const refl = sheet.placed.map((p) => ({
      ...p,
      x: flipX ? useW - p.x - p.w : p.x,
      y: flipY ? useH - p.y - p.h : p.y,
    }));
    const reflPolys: (ReturnType<typeof placedPolyPoints> | null)[] = new Array(n).fill(null);
    const getReflPoly = (idx: number) => {
      let poly = reflPolys[idx];
      if (!poly) {
        poly = placedPolyPoints(refl[idx]);
        reflPolys[idx] = poly;
      }
      return poly;
    };
    for (let i = 0; i < n; i++) {
      const a = refl[i];
      for (let j = i + 1; j < n; j++) {
        const b = refl[j];
        if (!isNonRectPolygonPart(a.part) && !isNonRectPolygonPart(b.part)) continue;
        // Skip pairs well beyond any cut-bit clearance; close-packed polygons can have
        // smaller BB gaps than their true diagonal polygon distance.
        const bbGapX = Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w));
        const bbGapY = Math.max(0, a.y - (b.y + b.h), b.y - (a.y + a.h));
        if (Math.hypot(bbGapX, bbGapY) > 25) continue;
        const beforeDist = polygonsMinDistance(origPolys[i], origPolys[j]);
        const afterDist = polygonsMinDistance(getReflPoly(i), getReflPoly(j));
        if (afterDist < beforeDist - 0.05) return false;
      }
    }
    return true;
  };

  const scoreCandidate = (flipX: boolean, flipY: boolean) => {
    const cx = flipX ? useW - target.x - target.w : target.x;
    const cy = flipY ? useH - target.y - target.h : target.y;
    const dispX = nestFrom.includes("right") ? useW - cx - target.w : cx;
    const dispY = nestFrom.includes("bottom") ? useH - cy - target.h : cy;
    // Visual bottom-left corner in SVG-oriented display space is (0, useH).
    const cornerDist = Math.hypot(dispX, useH - (dispY + target.h));
    const centerDist = Math.hypot(dispX + target.w / 2, useH - (dispY + target.h / 2));
    const flipCount = (flipX ? 1 : 0) + (flipY ? 1 : 0);
    const rotate180 = hasNonRect && flipX && flipY;
    return { flipX, flipY, rotate180, cornerDist, centerDist, flipCount };
  };

  const candidates = [
    scoreCandidate(false, false),
    scoreCandidate(true, false),
    scoreCandidate(false, true),
    scoreCandidate(true, true),
  ];
  const orig = candidates[0];
  let best = orig;
  const EPS = 0.5;
  for (let i = 1; i < candidates.length; i++) {
    const c = candidates[i];
    if (!isSingleAxisFlipSafe(c.flipX, c.flipY)) continue;
    if (c.cornerDist < best.cornerDist - EPS) {
      best = c;
    } else if (Math.abs(c.cornerDist - best.cornerDist) <= EPS) {
      if (c.centerDist < best.centerDist - EPS) {
        best = c;
      } else if (Math.abs(c.centerDist - best.centerDist) <= EPS && c.flipCount < best.flipCount) {
        best = c;
      }
    }
  }

  return {
    targetIndex,
    targetPart: target,
    flipX: best.flipX,
    flipY: best.flipY,
    rotate180: best.rotate180,
    beforeCornerDistMm: roundMm2(orig.cornerDist),
    afterCornerDistMm: roundMm2(best.cornerDist),
    improved: best.flipX || best.flipY,
    useW,
    useH,
  };
}

function visualLargestCornerMetrics(
  placed: PlacedPart[],
  targetIdx: number,
  useW: number,
  useH: number,
  nestFrom: Settings["nestFrom"],
): { cornerDist: number; centerDist: number } {
  const t = placed[targetIdx];
  const dispX = nestFrom.includes("right") ? useW - t.x - t.w : t.x;
  const dispY = nestFrom.includes("bottom") ? useH - t.y - t.h : t.y;
  return {
    cornerDist: Math.hypot(dispX, useH - (dispY + t.h)),
    centerDist: Math.hypot(dispX + t.w / 2, useH - (dispY + t.h / 2)),
  };
}

function findLargestRealPartIndex(placed: PlacedPart[]): number {
  const hasRealParts = placed.some((p) => !isSpareToeKickPart(p.part));
  let targetIndex = -1;
  let bestArea = -1;
  let bestMaxDim = -1;
  for (let i = 0; i < placed.length; i++) {
    const p = placed[i];
    if (hasRealParts && isSpareToeKickPart(p.part)) continue;
    const area = p.w * p.h;
    const maxDim = Math.max(p.w, p.h);
    if (area > bestArea + 0.01 || (Math.abs(area - bestArea) <= 0.01 && maxDim > bestMaxDim + 0.01)) {
      bestArea = area;
      bestMaxDim = maxDim;
      targetIndex = i;
    }
  }
  return targetIndex;
}

/**
 * Splits a subset of rectangle indices into disjoint non-overlapping guillotine bands
 * along `axis` ("x" = vertical columns, "y" = horizontal rows), keeping exact inter-band gaps.
 */
function splitGuillotineBands(
  placed: PlacedPart[],
  indices: number[],
  axis: "x" | "y",
): { items: number[]; min: number; max: number }[] {
  if (indices.length <= 1) return [];
  const startOf = (i: number) => (axis === "x" ? placed[i].x : placed[i].y);
  const endOf = (i: number) => (axis === "x" ? placed[i].x + placed[i].w : placed[i].y + placed[i].h);
  const sorted = [...indices].sort((a, b) => startOf(a) - startOf(b) || endOf(a) - endOf(b));
  const bands: { items: number[]; min: number; max: number }[] = [];
  let curItems = [sorted[0]];
  let curMin = startOf(sorted[0]);
  let curMax = endOf(sorted[0]);

  for (let k = 1; k < sorted.length; k++) {
    const idx = sorted[k];
    const s = startOf(idx);
    const e = endOf(idx);
    if (s >= curMax - 0.001) {
      bands.push({ items: curItems, min: curMin, max: curMax });
      curItems = [idx];
      curMin = s;
      curMax = e;
    } else {
      curItems.push(idx);
      if (s < curMin) curMin = s;
      if (e > curMax) curMax = e;
    }
  }
  bands.push({ items: curItems, min: curMin, max: curMax });
  return bands;
}

/**
 * Recursively reorders disjoint guillotine columns/rows so the band containing the largest
 * real part moves to the visual bottom-left corner without losing a single mm² of utilization
 * or changing any part's orientation, mirror flags, or cutter clearance.
 */
function reorderGuillotineBandsToBottomLeft(
  placedIn: PlacedPart[],
  targetIdx: number,
  nestFrom: Settings["nestFrom"],
): { placed: PlacedPart[]; changed: boolean } {
  const placed = placedIn.map((p) => ({ ...p }));
  let changed = false;
  const wantLeftMin = !nestFrom.includes("right");
  const wantBottomMin = nestFrom.includes("bottom");

  const reorderSubset = (indices: number[], depth: number) => {
    if (indices.length <= 1 || depth > 3) return;
    let targetBandPos = -1;

    for (const axis of ["x", "y"] as const) {
      const bands = splitGuillotineBands(placed, indices, axis);
      if (bands.length < 2) continue;
      targetBandPos = bands.findIndex((b) => b.items.includes(targetIdx));
      if (targetBandPos < 0) continue;

      const wantFirst = axis === "x" ? wantLeftMin : wantBottomMin;
      const desiredPos = wantFirst ? 0 : bands.length - 1;
      if (targetBandPos !== desiredPos) {
        const gaps: number[] = [];
        for (let i = 0; i < bands.length - 1; i++) {
          gaps.push(Math.max(0, bands[i + 1].min - bands[i].max));
        }
        const reordered = wantFirst
          ? [bands[targetBandPos], ...bands.slice(0, targetBandPos), ...bands.slice(targetBandPos + 1)]
          : [...bands.slice(0, targetBandPos), ...bands.slice(targetBandPos + 1), bands[targetBandPos]];
        let cursor = bands[0].min;
        for (let i = 0; i < reordered.length; i++) {
          const b = reordered[i];
          const delta = roundMm2(cursor - b.min);
          if (Math.abs(delta) > 0.005) {
            for (const pi of b.items) {
              if (axis === "x") placed[pi].x = roundMm2(placed[pi].x + delta);
              else placed[pi].y = roundMm2(placed[pi].y + delta);
            }
            changed = true;
          }
          cursor += (b.max - b.min) + (gaps[i] ?? 0);
        }
      }

      const targetBand = bands[targetBandPos];
      if (targetBand.items.length > 1) {
        reorderSubset(targetBand.items, depth + 1);
      }
    }
  };

  reorderSubset(placed.map((_, i) => i), 0);
  return { placed, changed };
}

/**
 * Finds a minimal axis-aligned sub-rectangle that cleanly separates the largest part's
 * block (`T`) from the narrow strip block (`L`) sitting between `T` and the corner edge
 * along `axis` ("x" or "y"), with zero straddling parts and zero outside overlaps.
 * Swapping `L` and `T` inside that sub-rectangle slides `T` flush to the corner edge
 * while preserving every inter-part clearance, orientation, and utilization.
 */
function tryLocalSubBoxSwapAxis(
  placed: PlacedPart[],
  targetIdx: number,
  axis: "x" | "y",
  wantMin: boolean,
): boolean {
  const n = placed.length;
  if (n < 2) return false;
  const startOf = (i: number) => (axis === "x" ? placed[i].x : placed[i].y);
  const endOf = (i: number) => (axis === "x" ? placed[i].x + placed[i].w : placed[i].y + placed[i].h);
  const oStartOf = (i: number) => (axis === "x" ? placed[i].y : placed[i].x);
  const oEndOf = (i: number) => (axis === "x" ? placed[i].y + placed[i].h : placed[i].x + placed[i].w);

  const cut = wantMin ? startOf(targetIdx) : endOf(targetIdx);
  // Find the nearest blocker strictly on the corner side overlapping target on the orthogonal axis
  let hasBlocker = false;
  let blockEdge = wantMin ? Infinity : -Infinity;
  const tO0 = oStartOf(targetIdx);
  const tO1 = oEndOf(targetIdx);
  for (let i = 0; i < n; i++) {
    if (i === targetIdx) continue;
    if (oEndOf(i) <= tO0 + 0.01 || oStartOf(i) >= tO1 - 0.01) continue;
    if (wantMin && endOf(i) <= cut + 0.01) {
      hasBlocker = true;
      if (startOf(i) < blockEdge) blockEdge = startOf(i);
    } else if (!wantMin && startOf(i) >= cut - 0.01) {
      hasBlocker = true;
      if (endOf(i) > blockEdge) blockEdge = endOf(i);
    }
  }
  if (!hasBlocker) return false;

  const side = new Int8Array(n); // 0 = outside, 1 = L (blocker side), 2 = T (target side)
  side[targetIdx] = 2;
  let rMin = wantMin ? blockEdge : startOf(targetIdx);
  let rMax = wantMin ? endOf(targetIdx) : blockEdge;
  let oMin = tO0;
  let oMax = tO1;

  // Close L ∪ T under bounding-box overlap without crossing the cut line
  let expanded = true;
  let guard = 0;
  while (expanded && guard++ < n * 2 + 4) {
    expanded = false;
    for (let i = 0; i < n; i++) {
      if (side[i] !== 0) continue;
      const s = startOf(i);
      const e = endOf(i);
      const os = oStartOf(i);
      const oe = oEndOf(i);
      if (e <= rMin + 0.005 || s >= rMax - 0.005 || oe <= oMin + 0.005 || os >= oMax - 0.005) {
        continue;
      }
      if (wantMin) {
        if (e <= cut + 0.01) {
          side[i] = 1;
        } else if (s >= cut - 0.01) {
          side[i] = 2;
        } else {
          return false; // Straddles cut line — no clean local column/row swap
        }
      } else {
        if (s >= cut - 0.01) {
          side[i] = 1;
        } else if (e <= cut + 0.01) {
          side[i] = 2;
        } else {
          return false;
        }
      }
      if (s < rMin) rMin = s;
      if (e > rMax) rMax = e;
      if (os < oMin) oMin = os;
      if (oe > oMax) oMax = oe;
      expanded = true;
    }
  }

  let lMin = Infinity, lMax = -Infinity, tMin = Infinity, tMax = -Infinity;
  let lCount = 0, tCount = 0;
  for (let i = 0; i < n; i++) {
    if (side[i] === 1) {
      lCount++;
      if (startOf(i) < lMin) lMin = startOf(i);
      if (endOf(i) > lMax) lMax = endOf(i);
    } else if (side[i] === 2) {
      tCount++;
      if (startOf(i) < tMin) tMin = startOf(i);
      if (endOf(i) > tMax) tMax = endOf(i);
    }
  }
  if (lCount === 0 || tCount === 0) return false;

  let shiftL = 0;
  let shiftT = 0;
  if (wantMin) {
    if (lMax > tMin + 0.01) return false;
    const gap = Math.max(0, tMin - lMax);
    const tSpan = tMax - tMin;
    shiftT = roundMm2(lMin - tMin);
    shiftL = roundMm2(tSpan + gap);
    if (Math.abs(shiftT) < 0.5) return false;
  } else {
    if (tMax > lMin + 0.01) return false;
    const gap = Math.max(0, lMin - tMax);
    const tSpan = tMax - tMin;
    shiftT = roundMm2(lMax - tMax);
    shiftL = roundMm2(-(tSpan + gap));
    if (Math.abs(shiftT) < 0.5) return false;
  }

  for (let i = 0; i < n; i++) {
    const delta = side[i] === 1 ? shiftL : side[i] === 2 ? shiftT : 0;
    if (delta === 0) continue;
    if (axis === "x") placed[i].x = roundMm2(placed[i].x + delta);
    else placed[i].y = roundMm2(placed[i].y + delta);
  }
  return true;
}

function tryLocalSubBoxSwapToBottomLeft(
  placedIn: PlacedPart[],
  targetIdx: number,
  nestFrom: Settings["nestFrom"],
): { placed: PlacedPart[]; changed: boolean } {
  const placed = placedIn.map((p) => ({ ...p }));
  const wantLeftMin = !nestFrom.includes("right");
  const wantBottomMin = nestFrom.includes("bottom");
  let changed = false;
  for (let pass = 0; pass < 3; pass++) {
    const cx = tryLocalSubBoxSwapAxis(placed, targetIdx, "x", wantLeftMin);
    const cy = tryLocalSubBoxSwapAxis(placed, targetIdx, "y", wantBottomMin);
    if (!cx && !cy) break;
    changed = true;
  }
  return { placed, changed };
}

function measureMinRectGapMm(placed: PlacedPart[]): number {
  let minGap = Infinity;
  for (let i = 0; i < placed.length; i++) {
    const a = placed[i];
    for (let j = i + 1; j < placed.length; j++) {
      const b = placed[j];
      const gx = Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w));
      const gy = Math.max(0, a.y - (b.y + b.h), b.y - (a.y + a.h));
      const gap = Math.max(gx, gy);
      if (gap < minGap) minGap = gap;
    }
  }
  return Number.isFinite(minGap) ? minGap : Infinity;
}

/**
 * Rebuilds a single valid offcut rectangle when guillotine band swaps move parts across the sheet.
 */
function refreshOffcutsAfterBandReorder(
  sheet: Sheet,
  placed: PlacedPart[],
  origBounds: { minX: number; minY: number; maxX: number; maxY: number },
  minOff: number,
  gap: number,
): Offcut[] {
  if (!sheet.offcuts.length) return [];
  let free: FreeRectLike[] = [
    {
      x: origBounds.minX,
      y: origBounds.minY,
      w: Math.max(0, origBounds.maxX - origBounds.minX),
      h: Math.max(0, origBounds.maxY - origBounds.minY),
    },
  ];
  const pad = Math.max(0, gap);
  for (const p of placed) {
    free = subtractRectFromFree(free, p.x - pad, p.y - pad, p.w + pad * 2, p.h + pad * 2);
  }
  const threshold = Math.max(50, minOff || 0);
  return free
    .filter((r) => r.w >= threshold && r.h >= threshold)
    .sort((a, b) => b.w * b.h - a.w * a.h)
    .slice(0, 1)
    .map((r) => ({ x: roundMm2(r.x), y: roundMm2(r.y), w: roundMm2(r.w), h: roundMm2(r.h) }));
}

/**
 * Last-resort single-sheet repack with the largest real part strictly pinned at the visual
 * bottom-left corner (0, 0). Only accepted if ALL parts fit back with valid clearance,
 * zero extra sheets, strictly better corner distance, and no meaningful offcut loss.
 */
function tryRepackSheetLargestPinnedBottomLeft(
  sheet: Sheet,
  marginMm: number,
  nestFrom: Settings["nestFrom"],
  S?: Settings,
): { placed: PlacedPart[]; offcuts: Offcut[]; improved: boolean } | null {
  if (!S || sheet.tightMarginBack || sheet.placed.length < 2) return null;
  if (sheet.placed.some((p) => isNonRectPolygonPart(p.part) || isSpareToeKickPart(p.part))) return null;
  const targetIdx = findLargestRealPartIndex(sheet.placed);
  if (targetIdx < 0) return null;

  const SW = sheet.sheetW;
  const SH = sheet.sheetH;
  const useW = Math.max(0, SW - 2 * marginMm);
  const useH = Math.max(0, SH - 2 * marginMm);
  const beforeCorner = visualLargestCornerMetrics(sheet.placed, targetIdx, useW, useH, nestFrom).cornerDist;
  if (beforeCorner <= 45) return null;

  const origGap = measureMinRectGapMm(sheet.placed);
  const clr = Math.max(sheet.effectiveGapMm ?? 0, S.partClearance || 0, S.bitDiameter ? S.bitDiameter + 0.01 : 0, Math.min(origGap, 10));
  if (!Number.isFinite(clr) || clr < 0) return null;

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of sheet.placed) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x + p.w > maxX) maxX = p.x + p.w;
    if (p.y + p.h > maxY) maxY = p.y + p.h;
  }
  const boxW = maxX - minX;
  const boxH = maxY - minY;
  const packW = boxW + clr;
  const packH = boxH + clr;
  const allowRot = !S.grainLock;
  const beforeOffcut = sheet.offcuts.reduce((m, o) => Math.max(m, o.w * o.h), 0);

  const items: Item[] = sheet.placed.map((p) => {
    const solidPlywood = p.part.material === "plywood" && plyMaterialById(S, p.part.matId ?? null).solid === true;
    const canRotate = !p.part.grain && (solidPlywood || S.ignoreNoRotate === true || !p.part.noRotate);
    return {
      part: p.part,
      w: p.w,
      h: p.h,
      canRotate,
      baseRotated: p.rotated,
    };
  });
  const anchorItem = items[targetIdx];

  for (let mode = 0; mode < 4; mode++) {
    const res = fillSheetWithOptions(items, packW, packH, clr, allowRot, mode, 700 + mode * 17, 0, anchorItem, [anchorItem]);
    if (!res || res.remaining.length > 0 || res.sheet.placed.length !== items.length) continue;

    // Reflect internal coordinates so the pinned anchor at (0,0) lands at visual bottom-left
    const flipX = nestFrom.includes("right");
    const flipY = !nestFrom.includes("bottom");
    const mapped: PlacedPart[] = res.sheet.placed.map((p) => ({
      ...p,
      x: roundMm2(minX + (flipX ? boxW - p.x - p.w : p.x)),
      y: roundMm2(minY + (flipY ? boxH - p.y - p.h : p.y)),
    }));
    const newTargetIdx = findLargestRealPartIndex(mapped);
    if (newTargetIdx < 0) continue;
    const afterCorner = visualLargestCornerMetrics(mapped, newTargetIdx, useW, useH, nestFrom).cornerDist;
    if (afterCorner > Math.min(25, beforeCorner * 0.5)) continue;

    // Strict clearance & bounds check
    const minAfterGap = measureMinRectGapMm(mapped);
    if (minAfterGap + 0.01 < origGap && minAfterGap + 0.01 < clr) continue;
    const inBounds = mapped.every(
      (p) => p.x >= minX - 0.01 && p.y >= minY - 0.01 && p.x + p.w <= maxX + 0.01 && p.y + p.h <= maxY + 0.01,
    );
    if (!inBounds) continue;

    const newOffcuts = refreshOffcutsAfterBandReorder(
      sheet,
      mapped,
      { minX: 0, minY: 0, maxX: useW, maxY: useH },
      S.minOffcut ?? 0,
      clr,
    );
    const afterOffcut = newOffcuts.reduce((m, o) => Math.max(m, o.w * o.h), 0);
    if (beforeOffcut > 0 && afterOffcut + 500 < beforeOffcut * 0.96) continue;

    return { placed: mapped, offcuts: newOffcuts, improved: true };
  }

  return null;
}

/**
 * In-place post-nesting transform:
 *  1) Reflects part coordinates and offcut rectangles across X/Y (None/FlipX/FlipY/FlipXY)
 *     so the largest real part lands closest to visual bottom-left (geometry un-mirrored).
 *  2) If the largest part is STILL blocked by narrow strips along the edge (as happens on dense
 *     sheets where every corner has a slim strip), recursively swaps disjoint guillotine X/Y
 *     bands so the largest part slides directly into the visual bottom-left corner with zero
 *     utilization loss and identical cut clearances.
 *  3) As a final safe fallback, tries a single-sheet largest-first pinned repack if the largest
 *     part is still > 45mm from bottom-left (never losing sheets or shrinking large offcuts).
 */
export function applyLargestPartBottomLeftInPlace(
  sheet: Sheet,
  marginMm: number,
  nestFrom: Settings["nestFrom"] = "bottom left",
  S?: Settings,
): { flipped: boolean; flipX: boolean; flipY: boolean; targetName: string | null } {
  const plan = planLargestPartBottomLeft(sheet, marginMm, nestFrom);
  let didChange = false;
  const { flipX, flipY, rotate180, useW, useH } = plan;

  if (plan.improved && plan.targetPart) {
    sheet.placed = sheet.placed.map((p) => {
      const nextDeg = rotate180 ? (((effectiveRotDeg(p) + 180) % 360) as RotDeg) : undefined;
      return {
        ...p,
        x: flipX ? roundMm2(useW - p.x - p.w) : p.x,
        y: flipY ? roundMm2(useH - p.y - p.h) : p.y,
        ...(nextDeg !== undefined ? { rotDeg: nextDeg, rotated: nextDeg === 90 || nextDeg === 270 } : {}),
        // Keep each part's own mirror flags unchanged so geometry/holes/grooves stay right-way-round.
      };
    });
    if (Array.isArray(sheet.offcuts) && sheet.offcuts.length > 0) {
      sheet.offcuts = sheet.offcuts.map((o) => ({
        ...o,
        x: flipX ? roundMm2(useW - o.x - o.w) : o.x,
        y: flipY ? roundMm2(useH - o.y - o.h) : o.y,
      }));
    }
    didChange = true;
  }

  // Stage 2: Guillotine column/row band reordering on rectangular sheets when narrow strips still guard the corner
  const hasNonRect = sheet.placed.some((p) => isNonRectPolygonPart(p.part));
  if (!hasNonRect && !sheet.tightMarginBack && sheet.placed.length >= 2) {
    const tIdx = findLargestRealPartIndex(sheet.placed);
    if (tIdx >= 0) {
      const before = visualLargestCornerMetrics(sheet.placed, tIdx, useW, useH, nestFrom);
      if (before.cornerDist > 2) {
        const origMinGap = measureMinRectGapMm(sheet.placed);
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const p of sheet.placed) {
          if (p.x < minX) minX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.x + p.w > maxX) maxX = p.x + p.w;
          if (p.y + p.h > maxY) maxY = p.y + p.h;
        }
        const beforeOffcut = sheet.offcuts.reduce((m, o) => Math.max(m, o.w * o.h), 0);
        const bandRes = reorderGuillotineBandsToBottomLeft(sheet.placed, tIdx, nestFrom);
        if (bandRes.changed) {
          const after = visualLargestCornerMetrics(bandRes.placed, tIdx, useW, useH, nestFrom);
          const afterMinGap = measureMinRectGapMm(bandRes.placed);
          const sameBounds = bandRes.placed.every(
            (p) => p.x >= minX - 0.05 && p.y >= minY - 0.05 && p.x + p.w <= maxX + 0.05 && p.y + p.h <= maxY + 0.05,
          );
          if (after.cornerDist < before.cornerDist - 1 && afterMinGap + 0.01 >= origMinGap && sameBounds) {
            const newOffcuts = refreshOffcutsAfterBandReorder(
              sheet,
              bandRes.placed,
              { minX: 0, minY: 0, maxX: useW, maxY: useH },
              S?.minOffcut ?? 0,
              Math.max(0, sheet.effectiveGapMm ?? origMinGap),
            );
            const afterOffcut = newOffcuts.reduce((m, o) => Math.max(m, o.w * o.h), 0);
            if (!(beforeOffcut > 0 && afterOffcut + 500 < beforeOffcut * 0.96)) {
              sheet.placed = bandRes.placed;
              sheet.offcuts = newOffcuts;
              didChange = true;
            }
          }
        }
      }
    }
  }

  // Stage 2b: Local sub-box column/row swap (handles Sheet 29–style layouts where staggered top
  // parts prevent a full-sheet guillotine cut, yet narrow strips in a clean sub-rectangle
  // directly block the largest real part from the visual bottom-left corner).
  if (!hasNonRect && !sheet.tightMarginBack && sheet.placed.length >= 2) {
    const tIdx = findLargestRealPartIndex(sheet.placed);
    if (tIdx >= 0) {
      const before = visualLargestCornerMetrics(sheet.placed, tIdx, useW, useH, nestFrom);
      if (before.cornerDist > 2) {
        const origMinGap = measureMinRectGapMm(sheet.placed);
        const beforeOffcut = sheet.offcuts.reduce((m, o) => Math.max(m, o.w * o.h), 0);
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const p of sheet.placed) {
          if (p.x < minX) minX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.x + p.w > maxX) maxX = p.x + p.w;
          if (p.y + p.h > maxY) maxY = p.y + p.h;
        }
        const subRes = tryLocalSubBoxSwapToBottomLeft(sheet.placed, tIdx, nestFrom);
        if (subRes.changed) {
          const after = visualLargestCornerMetrics(subRes.placed, tIdx, useW, useH, nestFrom);
          const afterMinGap = measureMinRectGapMm(subRes.placed);
          const sameBounds = subRes.placed.every(
            (p) => p.x >= minX - 0.05 && p.y >= minY - 0.05 && p.x + p.w <= maxX + 0.05 && p.y + p.h <= maxY + 0.05,
          );
          if (after.cornerDist < before.cornerDist - 1 && afterMinGap + 0.01 >= origMinGap && sameBounds) {
            const newOffcuts = refreshOffcutsAfterBandReorder(
              sheet,
              subRes.placed,
              { minX: 0, minY: 0, maxX: useW, maxY: useH },
              S?.minOffcut ?? 0,
              Math.max(0, sheet.effectiveGapMm ?? origMinGap),
            );
            const afterOffcut = newOffcuts.reduce((m, o) => Math.max(m, o.w * o.h), 0);
            if (!(beforeOffcut > 0 && afterOffcut + 500 < beforeOffcut * 0.96)) {
              sheet.placed = subRes.placed;
              sheet.offcuts = newOffcuts;
              didChange = true;
            }
          }
        }
      }
    }
  }

  // Stage 3: Single-sheet largest-first pinned repack fallback (only when corner is still blocked > 45mm)
  const pinned = tryRepackSheetLargestPinnedBottomLeft(sheet, marginMm, nestFrom, S);
  if (pinned && pinned.improved) {
    sheet.placed = pinned.placed;
    sheet.offcuts = pinned.offcuts;
    didChange = true;
  }

  return {
    flipped: didChange,
    flipX: plan.flipX,
    flipY: plan.flipY,
    targetName: plan.targetPart?.part.name ?? null,
  };
}



