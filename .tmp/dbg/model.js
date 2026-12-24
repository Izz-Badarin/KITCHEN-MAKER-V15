"use strict";
import { isCuttablePart } from "../types";
import { stampPartGroups } from "./cabinetGroups";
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
  shelfGap
} from "./defaults";
import {
  QARNAWI_METHOD_ID,
  applyJointFittings,
  applyPanelOverrideToPart,
  methodDefaultBand,
  methodUsesCustomGeometry,
  resolveCabinetMethod,
  resolveCabinetShelfSettings,
  solveCarcassJoints
} from "./polyboard";
import {
  buildLazySusanTrayPath,
  normalizeOutline,
  offsetPolygonEdgesInward,
  polygonBounds,
  resolveCornerGeometry
} from "./cornerGeometry";
export { doorHingeCount } from "./defaults";
export const hasKick = (c, S) => {
  if (typeof c === "string") return TYPE_META[c].kick;
  if (c.hasToeKick !== true || !TYPE_META[c.type].kick) return false;
  if (typeof c.kickHeight === "number" && Number.isFinite(c.kickHeight)) return c.kickHeight > 0;
  return S ? S.kickHeight > 0 : true;
};
export const kickH = (c, S) => {
  if (!hasKick(c, S)) return 0;
  if (typeof c.kickHeight === "number" && Number.isFinite(c.kickHeight)) {
    return Math.max(0, Math.round(c.kickHeight * 10) / 10);
  }
  return Math.max(0, S.kickHeight);
};
export const boxHeight = (c, S) => c.height - kickH(c, S);
export const NARROW_EMPTY_CABINET_WIDTH_MM = 200;
export const DEFAULT_STRETCHER_RAIL_DEPTH_MM = 100;
export const DEFAULT_SINK_RAIL_DEPTH_MM = 80;
export const isNarrowEmptyCabinet = (c) => Number.isFinite(c.width) && c.width < NARROW_EMPTY_CABINET_WIDTH_MM || Number.isFinite(c.depth) && c.depth < NARROW_EMPTY_CABINET_WIDTH_MM;
export const effectiveHasBack = (c) => c.hasBack !== false && !isNarrowEmptyCabinet(c);
export function resolveCabinetBackPlan(cab, S, opts) {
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
  const leaves = [];
  const walkCols = (cols, areaX, areaW, areaY, areaH, prefix, parentEnabled) => {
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
          const subH = sub.h / total * areaH;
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
        enabled
      });
    });
  };
  let curY = 0;
  const rowsSum = rows.reduce((sum, rr) => sum + rr.h, 0);
  rows.forEach((row, ri) => {
    const rh = rowsSum > 0 && innerH > 0 ? row.h / rowsSum * innerH : row.h;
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
      isFullBack: true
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
        dispH: Math.max(10, b.y1 - b.y0)
      })),
      isFullBack: false
    };
  }
  const eps = 0.75;
  const panels = enabledLeaves.map((b) => {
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
      dispH: h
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
      dispH: Math.max(10, b.y1 - b.y0)
    })),
    isFullBack: false
  };
}
export const resolvedTopRailDepth = (c) => typeof c.topRailDepth === "number" && Number.isFinite(c.topRailDepth) && c.topRailDepth > 0 ? c.topRailDepth : c.boxType === "sink" ? DEFAULT_SINK_RAIL_DEPTH_MM : DEFAULT_STRETCHER_RAIL_DEPTH_MM;
export const resolvedBottomRailDepth = (c) => typeof c.bottomRailDepth === "number" && Number.isFinite(c.bottomRailDepth) && c.bottomRailDepth > 0 ? c.bottomRailDepth : DEFAULT_STRETCHER_RAIL_DEPTH_MM;
export function kitchenHiddenDeductMm(dr, drawerSettings) {
  if (!dr.hidden) return 0;
  return dr.hiddenDeductMode === "half" ? 25 : drawerSettings.kitchenDrawerHiddenExtra ?? 50;
}
export const backThkOf = (c, S) => effectiveHasBack(c) && c.backMaterial === "plywood" ? S.bodyThk : S.backThk;
export function appliedBackThickness(c, S) {
  if (!effectiveHasBack(c)) return 0;
  return resolveCabinetMethod(c, S).structure.backMode === "applied" ? backThkOf(c, S) : 0;
}
export const carcassDepth = (c, _S) => Math.max(40, c.depth);
export function effectiveCarcassDepth(c, _S) {
  return Math.max(40, c.depth);
}
export const LINEAR_SLOT_OVERHANG_MM = 3;
const resolvePositiveSetting = (v, fallback) => typeof v === "number" && Number.isFinite(v) && v > 0 ? v : fallback;
const resolveNonNegSetting = (v, fallback) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback;
export function appliedFrontThickness(c, S) {
  if (c.hasFronts === false) return 0;
  if (c.fullDoor && c.fullDoor !== "off") {
    return c.fullDoor.startsWith("glass") ? S.glassThk : S.mdfThk;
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
export function totalCabinetDepth(c, S) {
  return Math.max(40, c.depth) + appliedBackThickness(c, S) + appliedFrontThickness(c, S);
}
export function frontThk(c, S) {
  for (const r of c.rows) for (const col of r.columns) if (col.door) {
    const d = col.door;
    if (d.material === "glass") return S.glassThk;
    return d.material === "mdf" ? d.mdfThk || S.mdfThk : S.bodyThk;
  }
  return S.mdfThk;
}
export const isCorner = (t) => t === "cornerBase" || t === "cornerWall";
export const isNotched = (t) => t === "L" || t === "C";
export const stackOn = (c) => Array.isArray(c.stack) && c.stack.length >= 2 && c.stack.every((h) => h > 0);
export const stackedHeights = (c) => stackOn(c) ? c.stack : [];
export const stackTotal = (c) => stackedHeights(c).reduce((a, h) => a + h, 0);
export const bandStr = (b) => [b.top && "T", b.bottom && "B", b.left && "L", b.right && "R"].filter(Boolean).join(",") || "\u2014";
export const bandLengthMm = (p) => (p.band.top ? p.w : 0) + (p.band.bottom ? p.w : 0) + (p.band.left ? p.h : 0) + (p.band.right ? p.h : 0);
export function partId(p) {
  return `${p.cabId}|${p.name}|${Math.round(p.w * 10)}x${Math.round(p.h * 10)}|${p.material}|${p.thickness}|${cutoutSignature(p)}`;
}
export function canonicalPartId(p) {
  const a = Math.round(Math.min(p.w, p.h) * 10);
  const b = Math.round(Math.max(p.w, p.h) * 10);
  return `${p.cabId}|${p.name}|${a}x${b}|${p.material}|${p.thickness}|h${p.holes.length}g${p.grooves.length}|${cutoutSignature(p)}`;
}
export function partToggleId(p) {
  return p.canonicalId ?? canonicalPartId(p);
}
export function sidePanelOutline(cab, BH, depth) {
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
      [0, BH]
    ];
  }
  if (cab.type === "C") {
    const cw = Math.min(Math.max(0, cab.cCutW), D - 10);
    const th = Math.min(Math.max(0, cab.cCutTopH), BH - 10);
    const mh = Math.max(0, cab.cCutMidH);
    const m0 = Math.max(0, cab.cCutOffsetFromBottom);
    const m1 = Math.min(m0 + mh, BH - th - 10);
    if (cw <= 0) return rectOutline(D, BH);
    const pts = [[0, 0], [D, 0]];
    if (mh > 0 && m1 > m0) pts.push([D, m0], [D - cw, m0], [D - cw, m1], [D, m1]);
    if (th > 0) pts.push([D, BH - th], [D - cw, BH - th], [D - cw, BH]);
    else pts.push([D, BH]);
    pts.push([0, BH]);
    return pts;
  }
  return rectOutline(D, BH);
}
export const rectOutline = (w, h) => [
  [0, 0],
  [w, 0],
  [w, h],
  [0, h]
];
export const pentagonOutline = (w, h, K) => [
  [0, 0],
  [w, 0],
  [w, K],
  [K, h],
  [0, h]
];
const mirrorOutline = (pts, w) => pts.map(([x, y]) => [w - x, y]).reverse();
export function columnLayoutIn(innerW, cols, S) {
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
    const item = { col: c, x, w, first: i === 0, last: i === n - 1 };
    x += w + T;
    return item;
  });
}
export function columnLayout(cab, row, S) {
  return columnLayoutIn(cab.width - 2 * S.bodyThk, row.columns ?? [], S);
}
export function coverThk(cv, S) {
  const mat = cv.mat ?? "mdf";
  return Number.isFinite(cv.thk) && cv.thk > 0 ? cv.thk : mat === "mdf" ? S.mdfThk : S.bodyThk;
}
const coverW0 = (cab, cv) => Number.isFinite(cv.w) && cv.w > 0 ? cv.w : cv.side === "T" || cv.side === "B" ? cab.width : cab.depth;
const coverH0 = (cab, cv) => Number.isFinite(cv.h) && cv.h > 0 ? cv.h : cv.side === "T" || cv.side === "B" ? cab.depth : cab.height;
export const coverLeftThk = (cab, S, covers = cab.covers ?? []) => {
  const l = covers.find((c) => c.side === "L");
  return l ? coverThk(l, S) : 0;
};
export const coverRightThk = (cab, S, covers = cab.covers ?? []) => {
  const r = covers.find((c) => c.side === "R");
  return r ? coverThk(r, S) : 0;
};
export const coverSpanWidth = (cab, S, covers = cab.covers ?? []) => Math.round((cab.width + coverLeftThk(cab, S, covers) + coverRightThk(cab, S, covers)) * 10) / 10;
export const coverCenterX = (cab, S, covers = cab.covers ?? []) => Math.round((cab.width + coverRightThk(cab, S, covers) - coverLeftThk(cab, S, covers)) / 2 * 10) / 10;
export function coverPanelDims(cab, S, cv, covers = cab.covers ?? []) {
  const thk = coverThk(cv, S);
  const w0 = coverW0(cab, cv);
  const w = cv.side === "T" || cv.side === "B" ? Math.max(Math.max(5, w0), coverSpanWidth(cab, S, covers)) : Math.max(5, w0);
  return { w: Math.round(w * 10) / 10, h: Math.max(5, Math.round(coverH0(cab, cv) * 10) / 10), thk };
}
export function columnFaceWidth(_cab, lay, S) {
  const T = S.bodyThk;
  return lay.w + (lay.first ? T : T / 2) + (lay.last ? T : T / 2);
}
export function columnFaceX(lay, S) {
  const T = S.bodyThk;
  return T + lay.x - (lay.first ? T : T / 2);
}
function methodDefaultProfileId(dr, S, cab) {
  if (dr.profileId) return dr.profileId;
  if (!cab) return void 0;
  const methodProfId = resolveCabinetMethod(cab, S).defaultDrawerProfileId;
  if (methodProfId && methodProfId !== UNIVERSAL_PROFILE_ID) return methodProfId;
  return void 0;
}
export function drawerProfileOf(dr, S, cab) {
  const effectiveId = methodDefaultProfileId(dr, S, cab);
  if (effectiveId) {
    const liveProfile = S.drawerProfiles?.find((profile) => profile.id === effectiveId);
    if (liveProfile) return liveProfile;
    if (dr.profileSnapshot?.id === effectiveId) return dr.profileSnapshot;
  }
  return resolveDrawerProfile(effectiveId, S);
}
export function drawerSettingsFor(drawer, S, isKitchen = false, cab) {
  const effectiveId = methodDefaultProfileId(drawer, S, cab);
  const profile = drawerProfileOf(drawer, S, cab);
  const length = Math.round(drawer.slideDepthCm);
  const sharedKitchenLength = isKitchen && (length === 45 || length === 50);
  const key = String(sharedKitchenLength ? 50 : length);
  const params = sharedKitchenLength ? { ...profile.parametersByLength?.["45"], ...profile.parametersByLength?.["50"] } : profile.parametersByLength?.[key] ?? {};
  const pattern = effectiveId ? params.holePatternX : void 0;
  return {
    ...S,
    ...params,
    drawerBoxBackDeduct: params.drawerBoxBackDeduct ?? profile.boxBackDeductByLength?.[key] ?? profile.boxBackDeduct ?? S.drawerBoxBackDeduct,
    drawerBoxDepthFix: params.drawerBoxDepthFix ?? profile.boxDepthFixByLength?.[key] ?? profile.boxDepthFix ?? S.drawerBoxDepthFix,
    slideHolePatterns: pattern ? { ...S.slideHolePatterns, [key]: pattern } : S.slideHolePatterns
  };
}
export function drawerBoxDims(faceW, drawer, S, cab) {
  const drawerSettings = drawerSettingsFor(drawer, S, false, cab);
  const slideMm = drawer.slideDepthCm * 10;
  const prof = drawerProfileOf(drawer, S, cab);
  const backDeduct = drawer.boxBackDeductOverride ?? drawerSettings.drawerBoxBackDeduct;
  const depthFix = drawer.boxDepthFixOverride ?? drawerSettings.drawerBoxDepthFix;
  const boxW = Math.max(drawerSettings.drawerBoxMinWidth, faceW - S.bodyThk - backDeduct - (drawer.hidden ? drawerSettings.drawerBoxHiddenExtra : 0));
  const boxD = Math.max(drawerSettings.drawerBoxMinDepth, slideMm - depthFix);
  const sideH = Math.max(drawerSettings.drawerSideMinHeight, drawer.frontHeight - drawerSettings.drawerSideHeightDeduct);
  const fbH = Math.max(drawerSettings.drawerFrontBackMinHeight, sideH - drawerSettings.drawerFrontBackHeightDeduct);
  return { slideMm, boxW, boxD, sideH, fbH, backDeduct, profile: prof };
}
export function drawerHoleHeights(drawers, S, cab) {
  let cum = 0;
  return drawers.map((d, i) => {
    const drawerSettings = d.slideDepthCm ? drawerSettingsFor(d, S, false, cab) : S;
    const yStart = drawerSettings.drawerHoleYStart ?? FIRST_DRAWER_HOLE_HEIGHT;
    const yStep = drawerSettings.drawerHoleYStep ?? DRAWER_HEIGHT_INCREMENT;
    const y = i === 0 ? yStart : yStep + cum;
    cum += d.frontHeight;
    return y;
  });
}
function kitchenHoleHeights(drawers, S, cab, overrides) {
  const n = drawers.length;
  let cum = 0;
  return drawers.map((d, i) => {
    const drawerSettings = d.slideDepthCm ? drawerSettingsFor(d, S, true, cab) : S;
    const start = typeof overrides?.kitchenHoleYStart === "number" && Number.isFinite(overrides.kitchenHoleYStart) ? overrides.kitchenHoleYStart : drawerSettings.kitchenHoleYStart ?? KITCHEN_FIRST_HOLE_Y;
    const last = typeof overrides?.kitchenHoleLastOffset === "number" && Number.isFinite(overrides.kitchenHoleLastOffset) ? overrides.kitchenHoleLastOffset : drawerSettings.kitchenHoleLastOffset ?? KITCHEN_LAST_DRAWER_OFFSET;
    const isLast = d.isLastDrawer !== void 0 ? d.isLastDrawer === true : i === n - 1;
    const y = isLast ? cum + last : i === 0 ? start : start + cum;
    cum += d.frontHeight;
    return y;
  });
}
export function autoDrawerHoleY(drawers, isKitchen, i, S, cab, overrides) {
  const ys = isKitchen ? kitchenHoleHeights(drawers, S, cab, overrides) : drawerHoleHeights(drawers, S, cab);
  return ys[Math.min(i, Math.max(0, ys.length - 1))];
}
export function effectiveDrawerHoleY(dr, drawers, isKitchen, i, S, cab, overrides) {
  return typeof dr.yOffset === "number" && Number.isFinite(dr.yOffset) ? dr.yOffset : autoDrawerHoleY(drawers, isKitchen, i, S, cab, overrides);
}
export function drawerBank(col, rowH, S) {
  const h = col.drawers.reduce((a, d) => a + d.frontHeight, 0);
  if (h <= 0) return { y: 0, h: 0 };
  void S;
  const align = col.drawerAlign ?? "bottom";
  const maxY = Math.max(0, rowH - h);
  const y = align === "top" ? maxY : align === "custom" ? Math.min(Math.max(0, col.drawerOffsetY ?? 0), maxY) : 0;
  return { y, h };
}
export function resolveSlidePatternX(dr, isKitchen, S, cab) {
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
  if (isKitchen && (dCm === 45 || dCm === KITCHEN_SLIDE_CM)) return pats["kitchen"] ?? KITCHEN_SLIDE_PATTERN;
  return pats[String(dCm)] ?? getDrawerHolePattern(dCm);
}
export function doorDims(faceW, rowH, door, S) {
  const hAuto = door.style === "inset" ? rowH - 2 * (S.bodyThk + S.doorGap) : rowH - 2 * S.doorGap;
  const h = door.hOverride && door.hOverride > 0 ? Math.max(50, door.hOverride) : hAuto;
  const insetTotal = faceW - 2 * (S.bodyThk + S.doorGap);
  const overlayTotal = faceW - 2 * S.doorGap;
  const totalAuto = door.style === "inset" ? insetTotal : overlayTotal;
  const leafWAutoSingle = totalAuto;
  const leafWAutoDouble = (totalAuto - DOOR_GAP_BETWEEN_DOUBLE) / 2;
  const leafWAutoSliding = leafWAutoDouble + 20;
  const applyWOverride = (autoW) => door.wOverride && door.wOverride > 0 ? Math.max(50, door.wOverride) : autoW;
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
export function fullDoorAutoDims(cab, S) {
  const kick = kickH(cab, S);
  const BH = cab.height - kick;
  const wAuto = cab.width - 2 * S.doorGap;
  const hAuto = BH - 2 * S.doorGap;
  return { wAuto, hAuto };
}
export function doorMaterial(door, S) {
  if (door.material === "glass") return { mat: "mdf", thk: S.glassThk };
  return door.material === "mdf" ? { mat: "mdf", thk: S.mdfThk } : { mat: "plywood", thk: S.bodyThk };
}
export function effectiveHingeCount(door, leafH) {
  if (door.type === "sliding" || door.material === "poly") return 0;
  return Math.max(1, Math.min(6, door.hingeCount ?? doorHingeCount(leafH)));
}
export const mdfBanded = (S, finish) => (finish ?? S.mdfFinish) === "oak";
export const mdfBand = (S, finish) => mdfBanded(S, finish) ? { top: true, bottom: true, left: true, right: true } : {};
export const mdfGrainLocked = (S, finish) => mdfBanded(S, finish);
export const columnHasDrawers = (c) => c.drawers.length > 0;
export function generateCabinetParts(cab, S) {
  const T = S.bodyThk;
  const parts = [];
  const cabinetPly = plyMaterialOf(S, cab);
  const method = resolveCabinetMethod(cab, S);
  const mk = (p) => {
    const partPly = p.material === "plywood" ? plyMaterialById(S, p.matId ?? cabinetPly.id) : null;
    const part = {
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
      matId: p.matId !== void 0 ? p.matId : p.material === "plywood" ? cabinetPly.id : void 0,
      grain: p.material === "plywood" ? partPly?.solid !== true && (p.grain ?? true) : p.grain ?? false,
      w: Math.max(5, Math.round(p.w * 10) / 10),
      h: Math.max(5, Math.round(p.h * 10) / 10)
    };
    const axis = part.panelKey?.startsWith("side-") || part.panelKey?.startsWith("upright:") ? "depth-w" : part.panelKey === "top" || part.panelKey === "bottom" || part.panelKey?.startsWith("shelf:") || part.panelKey?.startsWith("row:") ? "depth-h" : "none";
    const resolved = applyPanelOverrideToPart(part, cab, method, axis);
    parts.push(resolved);
    return resolved;
  };
  if (isCorner(cab.type)) buildCorner(cab, S, mk, T);
  else if (stackOn(cab)) buildStackedBody(cab, S, mk, T);
  else buildBody(cab, S, mk, T);
  (cab.covers ?? []).forEach((cv) => {
    const mat = cv.mat ?? "mdf";
    const dims = coverPanelDims(cab, S, cv);
    const thk = dims.thk;
    const w = dims.w;
    const h = dims.h;
    const label = cv.side === "L" ? "Left" : cv.side === "R" ? "Right" : cv.side === "T" ? "Top" : "Bottom";
    const tB = cv.side === "T" || cv.side === "B";
    const finish = mat === "mdf" ? cv.finish ?? S.mdfFinish : "white";
    const matId = mat === "plywood" ? cv.matId ?? plyMaterialOf(S, cab).id : void 0;
    const matName = mat === "mdf" ? finish === "oak" ? `MDF oak ${thk}mm` : `MDF white ${thk}mm` : `plywood ${thk}mm`;
    const spanNote = tB ? ` \xB7 spans cabinet ${Math.round(cab.width)} + L/R covers \u2192 ${Math.round(w)} (centered)` : "";
    mk({
      name: `Cover panel ${label}`,
      w,
      h,
      material: mat,
      thickness: thk,
      matId,
      band: mat === "plywood" ? { top: true, bottom: true, left: true, right: true } : mdfBand(S, finish),
      grain: mat === "plywood" || finish === "oak",
      noRotate: tB,
      note: `cover ${label.toLowerCase()} \xB7 ${matName}${spanNote} \xB7 ${mat === "plywood" || finish === "oak" ? "banding: LWLW" : "white MDF \xB7 no banding"}`
    });
  });
  for (const part of parts) {
    const cutouts = (cab.cutouts ?? []).filter(
      (cutout) => cutout.partName === part.name && Math.abs(cutout.partW - part.w) < 0.05 && Math.abs(cutout.partH - part.h) < 0.05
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
        label
      }));
    }
  }
  if (cab.qty > 1) parts.forEach((p) => p.qty *= cab.qty);
  return parts;
}
function fullDoorColumns(cab) {
  const cols = /* @__PURE__ */ new Set();
  cab.rows.forEach((r) => {
    r.columns.forEach((c, ci) => {
      if (c.door && c.door.full) cols.add(ci);
    });
  });
  return cols;
}
function buildBody(cab, S, mk, T) {
  const kick = kickH(cab, S);
  const BH = cab.height - kick;
  const cabinetPly = plyMaterialOf(S, cab);
  const W = cab.width;
  const method = resolveCabinetMethod(cab, S);
  const customMethod = methodUsesCustomGeometry(method);
  const joint = solveCarcassJoints(cab, S, method, BH, frontThk(cab, S), backThkOf(cab, S));
  const D = joint.depthMm;
  const insideW = joint.insideW;
  const notch = isNotched(cab.type);
  const outline = sidePanelOutline(cab, joint.sideH, D);
  const sideL = mk({
    panelKey: "side-L",
    name: "Side panel L",
    w: D,
    h: joint.sideH,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("side-L", method, { right: true }),
    note: `${notch ? `${cab.type} notched \xB7 ` : ""}${customMethod ? `${joint.topOver || joint.bottomOver ? "underpass \xB7 " : ""}` : ""}banding: front`
  });
  const sideR = mk({
    panelKey: "side-R",
    name: "Side panel R",
    w: D,
    h: joint.sideH,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("side-R", method, { left: true }),
    note: `${notch ? `${cab.type} notched \xB7 ` : ""}mirrored \xB7 banding: front`
  });
  if (notch) {
    sideL.shape = "poly";
    sideL.outline = outline;
    sideR.shape = "poly";
    sideR.outline = mirrorOutline(outline, D);
  }
  const slot = cab.slot ?? "none";
  const slotFromFront = cab.slotFromFront != null && cab.slotFromFront > 0 ? cab.slotFromFront : S.slotFromFront;
  if (slot !== "none" && !notch) {
    const sw = Math.max(6, cab.slotWidth != null && cab.slotWidth > 0 ? cab.slotWidth : S.slotWidth);
    const cx = D - Math.max(sw, slotFromFront);
    const x1 = cx - sw / 2;
    const x2 = cx + sw / 2;
    if (x1 > 8 && x2 < D - 8) {
      const targets = slot === "left" ? [sideL] : slot === "right" ? [sideR] : [sideL, sideR];
      const slotOverhang = resolveNonNegSetting(S.linearSlotOverhangMm, LINEAR_SLOT_OVERHANG_MM);
      targets.forEach((sp) => {
        const isR = sp === sideR;
        sp.grooves.push({ x1: isR ? D - x2 : x1, y1: -slotOverhang, x2: isR ? D - x1 : x2, y2: sp.h + slotOverhang, width: sw, kind: "slot" });
        sp.note = `${sp.note} \xB7 slot ${sw}mm (+${slotOverhang}mm/end) @ ${Math.round(slotFromFront)}mm from front${isR ? " (mirrored)" : ""}`;
      });
    }
  }
  const isSinkBox = cab.boxType === "sink";
  const topRailsMode = isSinkBox || cab.topPanelMode === "rails";
  const bottomRailsMode = cab.bottomPanelMode === "rails";
  const topRailD = Math.min(D, Math.max(40, resolvedTopRailDepth(cab)));
  const bottomRailD = Math.min(D, Math.max(40, resolvedBottomRailDepth(cab)));
  const topPart = isSinkBox ? mk({
    panelKey: "top",
    name: "Top sink rail",
    w: joint.topW,
    h: topRailD,
    qty: 3,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("top", method, { top: true }),
    note: `kitchen sink \xB7 3\xD7 (W\u221233 \xD7 ${Math.round(topRailD)}mm): front flat + front vertical apron + rear flat`,
    noRotate: true
  }) : topRailsMode ? mk({
    panelKey: "top",
    name: "Top rail",
    w: joint.topW,
    h: topRailD,
    qty: 2,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("top", method, { top: true }),
    note: `2\xD7 stretcher rails (${Math.round(topRailD)}mm deep, front & rear) \xB7 banding: front`,
    noRotate: true
  }) : mk({
    panelKey: "top",
    name: "Top",
    w: joint.topW,
    h: D,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("top", method, { top: true }),
    note: joint.topOver ? "overpassing \xB7 banding: front" : "banding: front",
    noRotate: true
  });
  const bottomPart = bottomRailsMode ? mk({
    panelKey: "bottom",
    name: "Bottom rail",
    w: joint.bottomW,
    h: bottomRailD,
    qty: 2,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("bottom", method, { top: true }),
    note: `2\xD7 stretcher rails (${Math.round(bottomRailD)}mm deep, front & rear) \xB7 banding: front`,
    noRotate: true
  }) : mk({
    panelKey: "bottom",
    name: "Bottom",
    w: joint.bottomW,
    h: D,
    material: "plywood",
    thickness: T,
    band: methodDefaultBand("bottom", method, { top: true }),
    note: joint.bottomOver ? "overpassing \xB7 banding: front" : "banding: front",
    noRotate: true
  });
  const backPlan = resolveCabinetBackPlan(cab, S, { boxIndex: 0, boxRows: cab.rows, boxH: BH });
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
        const bgLabel = ` \xB7 back ${joint.backMode} ${Math.round(joint.grooveWidthMm * 10) / 10}mm @ ${Math.round(gx1)}mm from rear`;
        sideL.note += bgLabel;
        sideR.note += bgLabel;
      } else {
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
        const pNote = ` \xB7 partial back ${joint.backMode} (${backPlan.enabledDivisions}/${backPlan.totalDivisions} bays)`;
        sideL.note += pNote;
        sideR.note += pNote;
      }
    }
  }
  if (kick > 0 && S.kickInNesting !== false && joint.plinthMode === "separate-box") {
    mk({
      panelKey: "kick-front",
      name: "Toe kick front",
      w: Math.max(20, W - 10),
      h: kick,
      material: "plywood",
      thickness: T,
      matId: defaultPlyId(S),
      note: "front plinth (W - 10) \xB7 75mm front setback"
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
      note: "plinth side ((D - 75) - T)"
    });
  }
  if (backPlan.mode !== "none") {
    const plyBack = cab.backMaterial === "plywood";
    const backT = plyBack ? T : S.backThk;
    const modeNote = joint.backMode === "grooved" ? ` \xB7 grooved (+${joint.grooveDepthMm}mm dado)` : joint.backMode === "rabbeted" ? ` \xB7 rabbeted (+${joint.grooveDepthMm}mm)` : joint.backMode === "inset" ? " \xB7 inset" : "";
    if (backPlan.mode === "full") {
      const backW = joint.backW;
      const backH = joint.backH;
      const backUsable = {
        w: Math.max(100, (S.sheetW || 1220) - 2 * Math.max(0, S.sheetMargin || 0)),
        h: Math.max(100, (S.sheetH || 2440) - 2 * Math.max(0, S.sheetMargin || 0))
      };
      const maxSheetDim = Math.max(backUsable.w, backUsable.h);
      const minSheetDim = Math.min(backUsable.w, backUsable.h);
      const fitsSheet = Math.max(backW, backH) <= maxSheetDim + 0.01 && Math.min(backW, backH) <= minSheetDim + 0.01;
      const baseNote = plyBack ? `full cabinet back \xB7 PLYWOOD ${backT}mm \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}` : `full cabinet back \xB7 follows ${cabinetPly.name} \xB7 ${S.backThk}mm${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}`;
      if (!fitsSheet && cab.splitBack !== false) {
        const splitH = backH >= backW;
        const halfA = splitH ? Math.round(backH / 2 * 10) / 10 : Math.round(backW / 2 * 10) / 10;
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
          noRotate: true,
          note: `split back (1/2) \xB7 joint @ ${jointAt}mm \xB7 ${baseNote}`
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
          noRotate: true,
          note: `split back (2/2) \xB7 joint @ ${jointAt}mm \xB7 ${baseNote}`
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
          noRotate: true,
          note: baseNote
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
          note: plyBack ? `partial division back ${p.label} (${backPlan.enabledDivisions}/${backPlan.totalDivisions}) \xB7 PLYWOOD ${backT}mm \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}` : `partial division back ${p.label} (${backPlan.enabledDivisions}/${backPlan.totalDivisions}) \xB7 follows ${cabinetPly.name} \xB7 ${S.backThk}mm${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}`
        });
      }
    }
  }
  const fullDoorCols = fullDoorColumns(cab);
  let y0 = 0;
  cab.rows.forEach((row, ri) => {
    const lays = columnLayout(cab, row, S);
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
        note: isQarnawiRow && cabSRow ? `row divider (shelf size: W \u2212 ${cabSRow.shelfIncrease} \xD7 D \u2212 ${cabSRow.shelfFrontSetback}mm) \xB7 banding: front` : "row divider \xB7 banding: front",
        ...isQarnawiRow ? { grain: true } : {},
        noRotate: true
      });
    }
    const oppositeL = method.structure.dividerOppositeSideL !== false;
    const divDepth = method.id === QARNAWI_METHOD_ID ? Math.max(40, D - resolveCabinetShelfSettings(cab, S).shelfFrontSetback) : D;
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
        note: `${method.id === QARNAWI_METHOD_ID ? `shelf depth (D \u2212 ${resolveCabinetShelfSettings(cab, S).shelfFrontSetback}mm)` : "side depth"} \xD7 row \u2212 ${S.dividerDeduct}mm \xB7 banding: front${oppositeL ? " (opposite Side L)" : ""}`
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
        parentTopY: cab.rows.reduce((sum, rr) => sum + rr.h, 0)
      });
    });
    y0 += row.h;
  });
  if (!notch) {
    applyJointFittings(topPart, sideL, "left", "top", joint.topOver, method.fittings.topSide, T, false);
    applyJointFittings(topPart, sideR, "right", "top", joint.topOver, method.fittings.topSide, T, true);
    applyJointFittings(bottomPart, sideL, "left", "bottom", joint.bottomOver, method.fittings.bottomSide, T, false);
    applyJointFittings(bottomPart, sideR, "right", "bottom", joint.bottomOver, method.fittings.bottomSide, T, true);
  }
}
function buildStackedBody(cab, S, mk, T) {
  const kick = kickH(cab, S);
  const cabinetPly = plyMaterialOf(S, cab);
  const W = cab.width;
  const method = resolveCabinetMethod(cab, S);
  const heights = stackedHeights(cab);
  const fullH = heights.reduce((a, h) => a + h, 0) - kick;
  const slot = cab.slot ?? "none";
  const fullDoorCols = fullDoorColumns(cab);
  const cabDoor = cab.fullDoor && cab.fullDoor !== "off";
  heights.forEach((bh, bi) => {
    const bKick = bi === 0 ? kick : 0;
    const bH = Math.max(40, bh - bKick);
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
      note: `box ${bi + 1} \xB7 ${joint.topOver || joint.bottomOver ? "underpass \xB7 " : ""}banding: front`
    });
    const sideR = mk({
      name: `Side panel R${bTag}`,
      w: D,
      h: joint.sideH,
      material: "plywood",
      thickness: T,
      band: methodDefaultBand("side-R", method, { left: true }),
      note: `box ${bi + 1} \xB7 mirrored \xB7 banding: front`
    });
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
          sp.note = `${sp.note} \xB7 slot ${sw}mm (+${slotOverhang}mm/end) @ ${Math.round(slotFromFront2)}mm from front${isR ? " (mirrored)" : ""}`;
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
      note: `box ${bi + 1} \xB7 ${joint.topOver ? "overpassing \xB7 " : ""}banding: front`,
      noRotate: true
    });
    const bottomPart = mk({
      name: `Bottom${bTag}`,
      w: joint.bottomW,
      h: D,
      material: "plywood",
      thickness: T,
      band: methodDefaultBand("bottom", method, { top: true }),
      note: `box ${bi + 1} \xB7 ${joint.bottomOver ? "overpassing \xB7 " : ""}banding: front`,
      noRotate: true
    });
    const rows = cab.rows.map((r, i) => ({ r, i })).filter(({ r }) => (r.box ?? 0) === bi);
    const boxBackPlan = resolveCabinetBackPlan(cab, S, {
      boxIndex: bi,
      boxRows: rows.map(({ r }) => r),
      boxH: bh
    });
    if (boxBackPlan.mode !== "none" && (joint.backMode === "grooved" || joint.backMode === "rabbeted")) {
      const gx1 = joint.backInsetFromRear;
      const gx2 = gx1 + joint.grooveWidthMm;
      if (gx2 < D - 12) {
        if (boxBackPlan.mode === "full") {
          sideL.grooves.push({ x1: gx1, y1: 0, x2: gx2, y2: sideL.h, width: joint.grooveWidthMm, kind: "back-groove" });
          sideR.grooves.push({ x1: D - gx2, y1: 0, x2: D - gx1, y2: sideR.h, width: joint.grooveWidthMm, kind: "back-groove" });
          topPart.grooves.push({ x1: 0, y1: gx1, x2: topPart.w, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
          bottomPart.grooves.push({ x1: 0, y1: gx1, x2: bottomPart.w, y2: gx2, width: joint.grooveWidthMm, kind: "back-groove" });
          const bgLabel = ` \xB7 back ${joint.backMode} ${Math.round(joint.grooveWidthMm * 10) / 10}mm @ ${Math.round(gx1)}mm from rear`;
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
          const pNote = ` \xB7 partial back ${joint.backMode} (${boxBackPlan.enabledDivisions}/${boxBackPlan.totalDivisions} bays)`;
          sideL.note += pNote;
          sideR.note += pNote;
        }
      }
    }
    if (bi === 0 && bKick > 0 && S.kickInNesting !== false && joint.plinthMode === "separate-box") {
      mk({
        panelKey: "kick-front",
        name: "Toe kick front",
        w: Math.max(20, W - 10),
        h: bKick,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: "front plinth (W - 10) \xB7 75mm front setback"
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
        note: "plinth side ((D - 75) - T)"
      });
    }
    if (boxBackPlan.mode !== "none") {
      const plyBack = cab.backMaterial === "plywood";
      const backT = plyBack ? T : S.backThk;
      const modeNote = joint.backMode === "grooved" ? ` \xB7 grooved (+${joint.grooveDepthMm}mm dado)` : joint.backMode === "rabbeted" ? ` \xB7 rabbeted (+${joint.grooveDepthMm}mm)` : joint.backMode === "inset" ? " \xB7 inset" : "";
      if (boxBackPlan.mode === "full") {
        const backW = joint.backW;
        const backH = joint.backH;
        const backUsable = {
          w: Math.max(100, (S.sheetW || 1220) - 2 * Math.max(0, S.sheetMargin || 0)),
          h: Math.max(100, (S.sheetH || 2440) - 2 * Math.max(0, S.sheetMargin || 0))
        };
        const fitsSheet = Math.max(backW, backH) <= Math.max(backUsable.w, backUsable.h) + 0.01 && Math.min(backW, backH) <= Math.min(backUsable.w, backUsable.h) + 0.01;
        const baseNote = plyBack ? `box ${bi + 1} back \xB7 PLYWOOD ${backT}mm \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}` : `box ${bi + 1} back \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}`;
        if (!fitsSheet && cab.splitBack !== false) {
          const splitH = backH >= backW;
          const halfA = splitH ? Math.round(backH / 2 * 10) / 10 : Math.round(backW / 2 * 10) / 10;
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
            noRotate: true,
            note: `split back (1/2) \xB7 joint @ ${jointAt}mm \xB7 ${baseNote}`
          });
          mk({
            name: `Back B${bTag}`,
            w: splitH ? backW : halfB,
            h: splitH ? halfB : backH,
            material: plyBack ? "plywood" : "back",
            thickness: backT,
            matId: cabinetPly.id,
            grain: cabinetPly.solid !== true,
            noRotate: true,
            note: `split back (2/2) \xB7 joint @ ${jointAt}mm \xB7 ${baseNote}`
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
            noRotate: true,
            note: baseNote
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
            noRotate: true,
            note: plyBack ? `box ${bi + 1} partial back ${p.label} (${boxBackPlan.enabledDivisions}/${boxBackPlan.totalDivisions}) \xB7 PLYWOOD ${backT}mm \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}` : `box ${bi + 1} partial back ${p.label} (${boxBackPlan.enabledDivisions}/${boxBackPlan.totalDivisions}) \xB7 follows ${cabinetPly.name} \xB7 ${S.backThk}mm${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}${modeNote}`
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
          note: isQarnawiRow && cabSRow ? `box ${bi + 1} row divider (shelf size: W \u2212 ${cabSRow.shelfIncrease} \xD7 D \u2212 ${cabSRow.shelfFrontSetback}mm) \xB7 banding: front` : `box ${bi + 1} row divider \xB7 banding: front`,
          ...isQarnawiRow ? { grain: true } : {},
          noRotate: true
        });
      }
      const stackMethod = method;
      const stackOppositeL = stackMethod.structure.dividerOppositeSideL !== false;
      const stackDivDepth = stackMethod.id === QARNAWI_METHOD_ID ? Math.max(40, jointBox.depthMm - resolveCabinetShelfSettings(cab, S).shelfFrontSetback) : jointBox.depthMm;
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
          note: `${stackMethod.id === QARNAWI_METHOD_ID ? `shelf depth (D \u2212 ${resolveCabinetShelfSettings(cab, S).shelfFrontSetback}mm)` : "side depth"} \xD7 row \u2212 ${S.dividerDeduct}mm \xB7 banding: front${stackOppositeL ? " (opposite Side L)" : ""}`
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
          suppressAllDoors: cabDoor ? true : void 0,
          depthMm: jointBox.depthMm,
          sideYOffset: jointBox.sideYOffset,
          topOver: jointBox.topOver,
          centerDividerY: stackMethod.structure.dividerCenterY !== false,
          shortDividerThresholdMm: stackMethod.structure.shortDividerThresholdMm ?? 330,
          dividerRowH: r.h,
          dividerRowY: y0,
          parentTopY: rows.reduce((sum, item) => sum + item.r.h, 0)
        });
      });
      y0 += r.h;
    });
    applyJointFittings(topPart, sideL, "left", "top", joint.topOver, method.fittings.topSide, T, false);
    applyJointFittings(topPart, sideR, "right", "top", joint.topOver, method.fittings.topSide, T, true);
    applyJointFittings(bottomPart, sideL, "left", "bottom", joint.bottomOver, method.fittings.bottomSide, T, false);
    applyJointFittings(bottomPart, sideR, "right", "bottom", joint.bottomOver, method.fittings.bottomSide, T, true);
  });
  if (cabDoor) genCabinetFullDoor(S, mk, cab);
}
function buildColumn(cab, S, mk, lay, faceW, rowH, y0, tag, sides) {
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
  const outerTopY = sides.parentTopY ?? y0 + rowH;
  const nested = col.rows ?? [];
  if (nested.length > 0) {
    const total = nested.reduce((a, r) => a + r.h, 0) || 1;
    let sy = y0;
    nested.forEach((sub, si) => {
      const subH = sub.h / total * rowH;
      if (si > 0)
        mk({
          panelKey: `subrow:${col.id}:${si}`,
          name: `Sub row divider${tag}.${si}`,
          w: lay.w,
          h: D,
          material: "plywood",
          thickness: T,
          band: { top: true },
          note: "column \u2192 row divider \xB7 banding: front",
          grain: true,
          noRotate: true
        });
      const subLays = columnLayoutIn(lay.w, sub.columns, S);
      const subMethod = resolveCabinetMethod(cab, S);
      const subDivDepth = subMethod.id === QARNAWI_METHOD_ID ? Math.max(40, D - cabS.shelfFrontSetback) : D;
      const subDividers = [];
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
            note: "row \u2192 column divider \xB7 banding: front (opposite Side L)",
            grain: true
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
          parentTopY: outerTopY
        });
      });
      sy += subH;
    });
    return;
  }
  const drillLeft = (x, y, dia, kind, forcedY) => {
    const part = sides.first ? sides.L : sides.dividerL;
    if (!part) return;
    const divYOff = !sides.first && centerDivY ? Math.max(0, (divBaseHL - part.h) / 2) : 0;
    const rawY = !sides.first && forcedY !== void 0 ? forcedY : sides.first ? y - ySideOff : y - divBaseYL - divYOff;
    const flipX = !sides.first && !!part.band.left && !part.band.right;
    const holeX = flipX ? D - x : x;
    const holeDepth = kind === "slide" ? resolvePositiveSetting(S.slideHoleDepth, 12) : resolvePositiveSetting(S.shelfPinDepth, 12);
    part.holes.push({ x: holeX, y: clamp(rawY, 8, part.h - 8), dia, depth: holeDepth, kind });
    if (kind === "slide") part.drawerSlideFrontEdge = flipX ? "left" : "right";
  };
  const drillRight = (x, y, dia, kind, forcedY) => {
    const part = sides.last ? sides.R : sides.dividerR;
    if (!part) return;
    const divYOff = !sides.last && centerDivY ? Math.max(0, (divBaseHR - part.h) / 2) : 0;
    const rawY = !sides.last && forcedY !== void 0 ? forcedY : sides.last ? y - ySideOff : y - divBaseYR - divYOff;
    const flipX = sides.last || !!part.band.left && !part.band.right;
    const holeX = flipX ? D - x : x;
    const holeDepth = kind === "slide" ? resolvePositiveSetting(S.slideHoleDepth, 12) : resolvePositiveSetting(S.shelfPinDepth, 12);
    part.holes.push({ x: holeX, y: clamp(rawY, 8, part.h - 8), dia, depth: holeDepth, kind });
    if (kind === "slide") part.drawerSlideFrontEdge = flipX ? "left" : "right";
  };
  const bank = hasDr ? drawerBank(col, rowH, S) : { y: 0, h: 0 };
  const aboveBank = col.drawerAlign !== "top";
  const shelfZoneY = y0 + (aboveBank ? bank.y + bank.h : 0);
  const shelfZoneH = Math.max(0, aboveBank ? rowH - bank.y - bank.h : bank.y);
  if (!narrowEmpty && col.shelves > 0 && shelfZoneH > 20) {
    const manual = col.shelfMode === "manual" && (col.shelfPositions?.length ?? 0) > 0;
    const positions = manual ? (col.shelfPositions ?? []).slice(0, col.shelves).map((y) => clamp(y, 4, shelfZoneH - 4)) : Array.from({ length: col.shelves }, (_, k) => shelfZoneH * (k + 1) / (col.shelves + 1));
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
      note: manual ? `manual Y: ${positions.map((y) => Math.round(y)).join(", ")}mm${hasDr ? aboveBank ? " \xB7 above drawers" : " \xB7 below drawers" : ""} \xB7 banding: front` : `gap ~${Math.round(gap)}mm${hasDr ? aboveBank ? " \xB7 above drawers" : " \xB7 below drawers" : ""} \xB7 banding: front`,
      grain: true,
      noRotate: true
    });
    const n = Math.max(1, Math.round(cabS.shelfHolesPerSide));
    const leftDivShortCenter = !sides.first && !!sides.dividerL && sides.dividerL.h < shortDivThreshold && col.shelves === 1 && !hasDr && col.shelfMode !== "manual";
    const rightDivShortCenter = !sides.last && !!sides.dividerR && sides.dividerR.h < shortDivThreshold && col.shelves === 1 && !hasDr && col.shelfMode !== "manual";
    const minShelfY = ySideOff > 0 ? ySideOff + 8 : S.bodyThk + 4;
    const maxShelfY = topOver ? ySideOff + sides.L.h - 8 : ySideOff + sides.L.h - S.bodyThk - 4;
    for (let k = 0; k < col.shelves; k++) {
      const sy = shelfZoneY + positions[k];
      for (let j = 0; j < n; j++) {
        const offsetJ = (j - (n - 1) / 2) * cabS.shelfHoleSpacing;
        const yy = clamp(sy + offsetJ, minShelfY, maxShelfY);
        const yyLeftDiv = leftDivShortCenter && sides.dividerL ? sides.dividerL.h / 2 + offsetJ : void 0;
        const yyRightDiv = rightDivShortCenter && sides.dividerR ? sides.dividerR.h / 2 + offsetJ : void 0;
        [cabS.shelfHoleCenter, D - cabS.shelfHoleCenter].forEach((x) => {
          drillLeft(x, yy, cabS.holeDiameter, "shelf", yyLeftDiv);
          drillRight(x, yy, cabS.holeDiameter, "shelf", yyRightDiv);
        });
      }
    }
  }
  if (hasDr && shelfZoneH > 20 && (col.shelves > 0 || col.splitter))
    mk({
      name: `Drawer splitter${tag}`,
      w: lay.w,
      h: D,
      material: "plywood",
      thickness: T,
      band: { top: true },
      note: `${aboveBank ? "separates the drawers from the space above" : "separates the drawers from the space below"} \xB7 banding: front`,
      grain: true,
      noRotate: true
    });
  if (hasDr && col.splitter && (col.splitterShelves ?? 0) > 0 && shelfZoneH > 20) {
    const n = Math.max(1, Math.round(col.splitterShelves ?? 0));
    const manual = col.shelfMode === "manual" && (col.shelfPositions?.length ?? 0) > 0;
    const positions = manual ? (col.shelfPositions ?? []).slice(0, n).map((y) => clamp(y, 4, shelfZoneH - 4)) : Array.from({ length: n }, (_, k) => shelfZoneH * (k + 1) / (n + 1));
    mk({
      name: `Shelf above splitter${tag}`,
      w: lay.w - cabS.shelfIncrease,
      h: D - cabS.shelfFrontSetback,
      qty: n,
      material: "plywood",
      thickness: T,
      band: { top: true },
      note: manual ? `above drawer splitter \xB7 manual Y: ${positions.map((y) => Math.round(y)).join(", ")}mm \xB7 banding: front` : `above the drawer splitter \xB7 gap ~${Math.round(shelfGap(shelfZoneH, n, cabS))}mm \xB7 banding: front`,
      grain: true,
      noRotate: true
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
  const hBox = narrowEmpty ? {
    enabled: false,
    mode: "off",
    count: 0,
    boxW: 0,
    boxH: 0,
    boxD: 0,
    sideInset: 50,
    isKitchen: false,
    slideDepthCm: 0,
    holeOverrides: void 0,
    effectiveSettings: S,
    effectiveDrawers: []
  } : resolveHiddenDrawerBox(col, cab, S, rowH);
  let innerBoxL = null;
  let innerBoxR = null;
  if (hBox.enabled) {
    const { boxW: innerBoxW, boxH: innerBoxH, boxD: innerBoxD, count: boxCount } = hBox;
    const boxNote = `inner box (${boxCount} hidden drawer${boxCount > 1 ? "s" : ""} \xB7 no top/bottom) \xB7 outer box width ${Math.round(innerBoxW)}mm (W \u2212 ${S.dividerDeduct} \u2212 100) \xB7 ${Math.round(innerBoxH)}\xD7${Math.round(innerBoxD)}mm`;
    innerBoxL = mk({
      panelKey: `hidden-box-L:${col.id}`,
      name: `Hidden drawer box side L${tag}`,
      w: innerBoxD,
      h: innerBoxH,
      material: "plywood",
      thickness: T,
      band: { right: true },
      note: boxNote
    });
    innerBoxR = mk({
      panelKey: `hidden-box-R:${col.id}`,
      name: `Hidden drawer box side R${tag}`,
      w: innerBoxD,
      h: innerBoxH,
      material: "plywood",
      thickness: T,
      band: { left: true },
      note: boxNote
    });
    const auxNote = `hidden drawer box aux strip (50\xD7${Math.round(innerBoxH)}mm \xB7 ${boxCount} drawer${boxCount > 1 ? "s" : ""})`;
    for (let k = 1; k <= 4; k++) {
      mk({
        panelKey: `hidden-box-aux-${k}:${col.id}`,
        name: `Hidden drawer box aux strip ${k}${tag}`,
        w: 50,
        h: innerBoxH,
        material: "plywood",
        thickness: T,
        band: {},
        note: auxNote
      });
    }
  }
  const activeDrawers = hBox.enabled ? hBox.effectiveDrawers : hasDr ? col.drawers : [];
  if (activeDrawers.length > 0) {
    const minDrawerY = Math.max(12, ySideOff + 8);
    const maxDrawerY = ySideOff + sides.L.h - 12;
    const effectiveIsKitchen = hBox.enabled ? hBox.isKitchen : cab.isKitchen;
    const boxBaseSettings = hBox.enabled ? hBox.effectiveSettings : S;
    const boxHoleOverrides = hBox.enabled ? hBox.holeOverrides : void 0;
    const effectiveCabWForDrawers = hBox.enabled ? hBox.boxW + S.drawerBoxFrontDeduct : cab.width;
    const effectiveLayWForDrawers = hBox.enabled ? hBox.boxW : lay.w;
    activeDrawers.forEach((dr0, i) => {
      const dr = hBox.enabled ? { ...dr0, hidden: false, frontMdf: false } : dr0;
      const drawerSettings = drawerSettingsFor(dr, boxBaseSettings, effectiveIsKitchen, cab);
      const pattern = resolveSlidePatternX(dr, effectiveIsKitchen, drawerSettings, cab);
      const localHoleY = effectiveDrawerHoleY(dr, activeDrawers, effectiveIsKitchen, i, boxBaseSettings, cab, boxHoleOverrides);
      const y = clamp(y0 + bank.y + localHoleY, minDrawerY, maxDrawerY);
      if (innerBoxL && innerBoxR) {
        const yBox = clamp(localHoleY, 8, hBox.boxH - 8);
        pattern.forEach((p) => {
          const xInner = clamp(hBox.boxD - p, 8, hBox.boxD - 8);
          const innerSlideDepth = resolvePositiveSetting(drawerSettings.slideHoleDepth, 12);
          innerBoxL.holes.push({ x: xInner, y: yBox, dia: drawerSettings.slideHoleDiameter, depth: innerSlideDepth, kind: "slide" });
          innerBoxR.holes.push({ x: hBox.boxD - xInner, y: yBox, dia: drawerSettings.slideHoleDiameter, depth: innerSlideDepth, kind: "slide" });
        });
        innerBoxL.drawerSlideFrontEdge = "right";
        innerBoxR.drawerSlideFrontEdge = "left";
      } else {
        pattern.forEach((p) => {
          const xL = D - p;
          drillLeft(xL, y, drawerSettings.slideHoleDiameter, "slide");
          drillRight(xL, y, drawerSettings.slideHoleDiameter, "slide");
        });
      }
      if (effectiveIsKitchen) genKitchenDrawer(drawerSettings, mk, dr, hBox.enabled ? hBox.boxW : faceW, tag, i, cab);
      else genStandardDrawer(drawerSettings, mk, dr, hBox.enabled ? hBox.boxW : faceW, tag, i, effectiveCabWForDrawers, effectiveLayWForDrawers, cab);
    });
  }
  const subs = narrowEmpty ? [] : col.sub ?? [];
  if (subs.length > 0) {
    const subH = rowH / subs.length;
    const minSubDrawerY = Math.max(12, ySideOff + 8);
    const maxSubDrawerY = ySideOff + sides.L.h - 12;
    subs.forEach((sub, si) => {
      const stag = `${tag}.${si + 1}`;
      if (sub.drawers.length > 0) {
        const subBank = drawerBank(sub, subH, S);
        sub.drawers.forEach((dr, di) => {
          const d2 = dr;
          const drawerSettings = drawerSettingsFor(d2, S, cab.isKitchen, cab);
          const pattern = resolveSlidePatternX(d2, cab.isKitchen, drawerSettings, cab);
          const ySub = clamp(y0 + si * subH + subBank.y + effectiveDrawerHoleY(d2, sub.drawers, cab.isKitchen, di, S, cab), minSubDrawerY, maxSubDrawerY);
          pattern.forEach((p) => {
            const xL = D - p;
            drillLeft(xL, ySub, drawerSettings.slideHoleDiameter, "slide");
            drillRight(xL, ySub, drawerSettings.slideHoleDiameter, "slide");
          });
          if (cab.isKitchen) genKitchenDrawer(drawerSettings, mk, d2, lay.w, stag, di, cab);
          else genStandardDrawer(drawerSettings, mk, d2, lay.w, stag, di, void 0, void 0, cab);
        });
      } else if (sub.fixed) {
        mk({
          name: `Fixed panel${stag}`,
          w: lay.w - 2 * S.doorGap,
          h: subH - S.doorGap,
          material: "mdf",
          thickness: S.mdfThk,
          band: mdfBand(S),
          grain: false,
          note: mdfBanded(S) ? "sub-section MDF oak \xB7 banding: LWLW" : "sub-section MDF white \xB7 no banding"
        });
      } else if (sub.shelves > 0) {
        const subManual = sub.shelfMode === "manual" && (sub.shelfPositions?.length ?? 0) > 0;
        const subPositions = subManual ? (sub.shelfPositions ?? []).slice(0, sub.shelves).map((y) => clamp(y, 4, Math.max(4, subH - 4))) : Array.from({ length: sub.shelves }, (_, k) => subH * (k + 1) / (sub.shelves + 1));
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
          note: subManual ? `sub-section shelf \xB7 manual Y: ${subPositions.map((y) => Math.round(y)).join(", ")}mm \xB7 banding: front` : "sub-section shelf \xB7 banding: front"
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
      if (si < subs.length - 1)
        mk({
          name: `Sub divider${stag}`,
          w: lay.w,
          h: D,
          material: "plywood",
          thickness: T,
          band: { top: true },
          note: "sub-section divider \xB7 banding: front",
          noRotate: true
        });
    });
  }
  const allHidden = hBox.enabled || hasDr && col.drawers.every((d) => d.hidden);
  const suppressed = sides.suppressAllDoors === true || !!sides.suppressDoor && col.door && !col.door.full;
  if (col.door && !col.fixed && (!hasDr || allHidden) && !suppressed)
    genDoor(S, mk, col.door, faceW, col.door.full && sides.fullH ? sides.fullH : rowH, tag, col.id, {
      cab,
      doorStartY: col.door.full ? 0 : y0,
      spanH: col.door.full && sides.fullH ? sides.fullH : rowH,
      col,
      isFullSpan: !!col.door.full
    });
  if (col.fixed)
    mk({
      name: `Fixed panel${tag}`,
      w: faceW - 2 * S.doorGap,
      h: rowH - S.doorGap,
      material: "mdf",
      thickness: S.mdfThk,
      band: mdfBand(S),
      grain: false,
      note: mdfBanded(S) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"
    });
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
      note: `niche back \xB7 ${thk}mm \xB7 mounted in front of the back panel (no banding)`
    });
  }
  const rail = narrowEmpty ? "off" : col.rail ?? "off";
  if (rail !== "off") {
    const railDia = cabS.railHoleDiameter ?? S.railHoleDiameter ?? 4;
    const offset1 = Math.max(8, cabS.railHoleTopOffset1 ?? S.railHoleTopOffset1 ?? 70);
    const offset2 = Math.max(8, cabS.railHoleTopOffset2 ?? S.railHoleTopOffset2 ?? 102);
    const railDepth = clamp(cabS.railHoleDepth ?? S.railHoleDepth ?? 1, 0.5, Math.max(0.5, T));
    const railSpacing = Math.abs(offset2 - offset1);
    const addRailHoles = (part, isOuter, ownerRowH, ownerRowY) => {
      if (!part) return;
      const cx = part.w / 2;
      const minY = 8;
      const maxY = Math.max(8, part.h - 8);
      const sectionTopY = y0 + rowH;
      const belowParentTop = (isNestedRow || sides.parentTopY !== void 0) && sectionTopY < outerTopY - 0.5;
      const divYOff = !isOuter && centerDivY ? Math.max(0, (ownerRowH - part.h) / 2) : 0;
      const yOff = isOuter ? ySideOff : ownerRowY + divYOff;
      const topRef = isOuter ? belowParentTop ? clamp(sectionTopY - ySideOff, minY, maxY) : part.h + (topOver ? T : 0) : belowParentTop ? clamp(sectionTopY - yOff, minY, part.h) : part.h;
      const ys = [
        clamp(topRef - offset1, minY, maxY),
        clamp(topRef - offset2, minY, maxY)
      ];
      if (rail === "double") {
        ys.push(clamp(y0 + S.railDouble2 - yOff, minY, maxY));
        if (railSpacing > 0.01) {
          ys.push(clamp(y0 + S.railDouble2 - railSpacing - yOff, minY, maxY));
        }
      }
      const seen = /* @__PURE__ */ new Set();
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
        note: mode === "manual" ? `above ${rail} rail \xB7 manual Y: ${ys.map((y) => Math.round(y)).join(", ")}mm \xB7 banding: front` : `above ${rail} rail \xB7 auto ${ys.length} shelf${ys.length > 1 ? "s" : ""} (first @ rail +${Math.round(Math.max(10, Math.min(150, cabS.railShelfGap || 60)))}mm, rest \u2265 ${Math.max(50, cabS.railShelfMinGap || 250)}mm) \xB7 banding: front`,
        grain: true,
        noRotate: true
      });
      const n = Math.max(1, Math.round(cabS.shelfHolesPerSide));
      const minRailShelfY = ySideOff > 0 ? ySideOff + 8 : S.bodyThk + 4;
      const maxRailShelfY = Math.min(
        y0 + rowH - S.bodyThk - 4,
        topOver ? ySideOff + sides.L.h - 8 : ySideOff + sides.L.h - S.bodyThk - 4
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
export function railShelfYs(col, S, rowH) {
  const rail = col.rail ?? "off";
  if (rail === "off" || !col.railShelf) return [];
  const rh = col.railHeight ?? (rail === "suits" ? S.railSuitsH : rail === "dresses" ? S.railDressesH : S.railDouble1);
  const space = Math.max(0, rowH - rh);
  const lo = rh + 10;
  const hi = Math.max(lo, rowH - 10);
  if ((col.railShelfMode ?? "auto") === "manual" && (col.shelfPositions?.length ?? 0) > 0) {
    const count = Math.max(1, Math.round(col.railShelfCount ?? (col.shelfPositions?.length ?? 1)));
    return (col.shelfPositions ?? []).slice(0, count).map((y) => clamp(y, lo, hi));
  }
  const firstGap = Math.max(10, Math.min(150, S.railShelfGap || 60));
  if (space < firstGap + 40) return [];
  const firstY = Math.min(rh + firstGap, hi);
  const rest = Math.max(0, rowH - firstY);
  const minGap = Math.max(50, S.railShelfMinGap || 250);
  let extras = Math.max(0, Math.floor(rest / minGap) - 1);
  if (extras === 0 && rest >= minGap * 1.5) extras = 1;
  const n = 1 + extras;
  if (n === 1) return [firstY];
  return Array.from({ length: n }, (_, k) => k === 0 ? firstY : firstY + rest * k / n);
}
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
export function resolveHiddenDrawerBox(col, cab, S, rowH) {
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
      holeOverrides: void 0,
      effectiveSettings: S,
      effectiveDrawers: []
    };
  }
  const presetCount = mode === "5" ? 5 : mode === "4" ? 4 : mode === "3" ? 3 : 2;
  const count = mode === "custom" ? Math.max(1, Math.min(12, Math.round(col.hiddenDrawerBoxCount ?? presetCount))) : presetCount;
  const defaultH = mode === "5" ? 1250 : mode === "4" ? 1e3 : mode === "3" ? 750 : mode === "2" ? 500 : Math.max(180, count * 250);
  const rawH = mode === "custom" ? col.hiddenDrawerBoxHeight ?? defaultH : defaultH;
  const maxAllowedH = rowH && rowH > 120 ? Math.max(120, Math.round(rowH)) : 2400;
  const boxH = Math.max(120, Math.min(maxAllowedH, Math.round(rawH)));
  const maxAllowedD = Math.max(120, Math.round(cab.depth || 470));
  const rawD = mode === "custom" ? col.hiddenDrawerBoxDepth ?? 470 : 470;
  const boxD = Math.max(120, Math.min(maxAllowedD, Math.round(rawD)));
  const boxW = Math.max(S.drawerBoxMinWidth, Math.round(cab.width - S.dividerDeduct - 100));
  const sideInset = Math.max(0, Math.round((cab.width - S.dividerDeduct - boxW) / 2));
  const isKitchen = col.hiddenDrawerBoxKitchen ?? false;
  const autoSlideCm = Math.max(20, Math.round((boxD - 20) / 50) * 5);
  const overrideSlideCm = typeof col.hiddenDrawerBoxSlideDepthCm === "number" && Number.isFinite(col.hiddenDrawerBoxSlideDepthCm) && col.hiddenDrawerBoxSlideDepthCm > 0 ? Math.round(col.hiddenDrawerBoxSlideDepthCm) : void 0;
  const slideCm = overrideSlideCm ?? autoSlideCm;
  const hasYOverride = typeof col.hiddenDrawerBoxYOffset === "number" && Number.isFinite(col.hiddenDrawerBoxYOffset);
  const hasLastOverride = typeof col.hiddenDrawerBoxLastOffset === "number" && Number.isFinite(col.hiddenDrawerBoxLastOffset);
  const holeOverrides = hasYOverride || hasLastOverride ? {
    ...hasYOverride ? { kitchenHoleYStart: col.hiddenDrawerBoxYOffset } : {},
    ...hasLastOverride ? { kitchenHoleLastOffset: col.hiddenDrawerBoxLastOffset } : {}
  } : void 0;
  const effectiveSettings = holeOverrides ? {
    ...S,
    ...hasYOverride ? { kitchenHoleYStart: col.hiddenDrawerBoxYOffset } : {},
    ...hasLastOverride ? { kitchenHoleLastOffset: col.hiddenDrawerBoxLastOffset } : {}
  } : S;
  const lastFlags = col.hiddenDrawerBoxLastFlags;
  const effectiveDrawers = col.drawers.length > 0 ? col.drawers.map((d, idx) => ({
    ...d,
    hidden: false,
    frontMdf: false,
    ...overrideSlideCm ? { slideDepthCm: overrideSlideCm } : {},
    ...lastFlags && typeof lastFlags[idx] === "boolean" ? { isLastDrawer: lastFlags[idx] } : {}
  })) : Array.from({ length: count }, (_, idx) => {
    const base = Math.floor(boxH / count);
    const rem = boxH - base * count;
    const explicitLast = lastFlags && typeof lastFlags[idx] === "boolean" ? lastFlags[idx] : void 0;
    return {
      id: `hidden-box-${col.id}-${idx}`,
      frontHeight: base + (idx < rem ? 1 : 0),
      hidden: false,
      frontMdf: false,
      slideDepthCm: slideCm,
      ...explicitLast !== void 0 ? { isLastDrawer: explicitLast } : {}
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
    effectiveDrawers
  };
}
function genStandardDrawer(S, mk, dr, faceW, tag, i, cabOuterW, sectionW, cab) {
  const drawerSettings = drawerSettingsFor(dr, S, false, cab);
  const { boxD, sideH, fbH, slideMm, backDeduct } = drawerBoxDims(faceW, dr, drawerSettings, cab);
  const dt = drawerSettings.drawerThk;
  const label = dr.hidden ? "Hidden drawer" : "Drawer";
  const secW = sectionW ?? faceW;
  const outerW = cabOuterW ?? faceW;
  if (dr.frontMdf) {
    if (dr.hidden) {
      mk({
        name: `${label} front${tag} #${i + 1}`,
        w: Math.max(60, secW - drawerSettings.hiddenFrontDeduct),
        h: dr.frontHeight - S.doorGap,
        material: "mdf",
        thickness: S.mdfThk,
        band: mdfBand(S),
        grain: false,
        note: `inlaid ${drawerSettings.hiddenFrontInset}mm inside \xB7 section width \u2212 ${drawerSettings.hiddenFrontDeduct} \xB7 ${mdfBanded(S) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"}`
      });
    } else {
      mk({
        name: `${label} front${tag} #${i + 1}`,
        w: faceW - 2 * S.doorGap,
        h: dr.frontHeight - S.doorGap,
        material: "mdf",
        thickness: S.mdfThk,
        band: mdfBand(S),
        grain: false,
        note: `overlay front \xB7 ${slideMm}mm slide \xB7 ${mdfBanded(S) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"}`
      });
    }
  }
  const cabMethod = cab ? resolveCabinetMethod(cab, S) : null;
  const isQarnawi = cabMethod?.id === QARNAWI_METHOD_ID;
  const sideMode = drawerSettings.drawerSideLengthMode ?? "auto";
  const sideExtraMm = typeof drawerSettings.drawerSideExtraLengthMm === "number" && Number.isFinite(drawerSettings.drawerSideExtraLengthMm) ? drawerSettings.drawerSideExtraLengthMm : 25;
  const usesSlidePlusExtra = sideMode === "slidePlusExtra" || sideMode === "auto" && isQarnawi;
  const sideLen = usesSlidePlusExtra ? Math.max(40, slideMm + sideExtraMm) : boxD;
  const slideOverhangMm = resolveNonNegSetting(drawerSettings.drawerGrooveOverhangMm, 3);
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
    note: `groove ${drawerSettings.grooveWidth}mm \xD7 ${Math.round(grooveLen)}mm (slider ${Math.round(sideLen)}mm${usesSlidePlusExtra ? ` \xB7 slide+${sideExtraMm}` : ""} + ${2 * slideOverhangMm}mm) \xB7 overhang +${slideOverhangMm}mm/end @ ${drawerSettings.grooveFromBottom}mm from bottom`
  });
  const gy = drawerSettings.grooveFromBottom;
  side.grooves.push({ x1: gInset, y1: gy, x2: gInset + grooveLen, y2: gy + drawerSettings.grooveWidth, width: drawerSettings.grooveWidth });
  const fbW = Math.max(drawerSettings.drawerBoxMinWidth, outerW - drawerSettings.drawerBoxFrontDeduct - backDeduct - (dr.hidden ? drawerSettings.drawerBoxHiddenExtra : 0));
  const back = mk({
    name: `${label} box back${tag} #${i + 1}`,
    w: fbW,
    h: fbH,
    material: "plywood",
    thickness: dt,
    note: `outer width \u2212 ${drawerSettings.drawerBoxFrontDeduct} \u2212 ${backDeduct}${dr.hidden ? ` \u2212 ${drawerSettings.drawerBoxHiddenExtra} (hidden)` : ""}`
  });
  const cornerHoleDepth = Math.min(dt, resolvePositiveSetting(drawerSettings.drawerCornerHoleDepth, 10));
  back.holes.push({ x: drawerSettings.drawerCornerHoleOffset, y: drawerSettings.drawerCornerHoleOffset, dia: drawerSettings.drawerCornerHoleDiameter, depth: cornerHoleDepth, kind: "fitting" });
  back.holes.push({ x: fbW - drawerSettings.drawerCornerHoleOffset, y: drawerSettings.drawerCornerHoleOffset, dia: drawerSettings.drawerCornerHoleDiameter, depth: cornerHoleDepth, kind: "fitting" });
  mk({
    name: `${label} box front${tag} #${i + 1}`,
    w: fbW,
    h: fbH,
    material: "plywood",
    thickness: dt,
    note: `outer width \u2212 ${drawerSettings.drawerBoxFrontDeduct} \u2212 ${backDeduct}${dr.hidden ? ` \u2212 ${drawerSettings.drawerBoxHiddenExtra} (hidden)` : ""}`
  });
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
    note: `veneer drawer bottom \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}`
  });
}
function genKitchenDrawer(S, mk, dr, faceW, tag, i, cab) {
  const drawerSettings = drawerSettingsFor(dr, S, true, cab);
  const hiddenDeduct = kitchenHiddenDeductMm(dr, drawerSettings);
  const hiddenModeLabel = dr.hidden ? dr.hiddenDeductMode === "half" ? `HALF HIDDEN \u2212${hiddenDeduct}mm` : `FULL HIDDEN \u2212${hiddenDeduct}mm` : "";
  const label = dr.hidden ? dr.hiddenDeductMode === "half" ? "Half hidden kitchen drawer" : "Full hidden kitchen drawer" : "Kitchen drawer";
  const slideCm = Math.round(dr.slideDepthCm ?? KITCHEN_SLIDE_CM);
  if (dr.frontMdf)
    mk({
      name: `${label} front${tag} #${i + 1}`,
      w: faceW - 2 * S.doorGap,
      h: dr.frontHeight - S.doorGap,
      material: "mdf",
      thickness: S.mdfThk,
      band: mdfBand(S),
      grain: false,
      note: `${dr.hidden ? `inlaid ${drawerSettings.hiddenFrontInset}mm inside \xB7 ${hiddenModeLabel}` : "overlay front"} \xB7 kitchen \xB7 ${mdfBanded(S) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"}`
    });
  mk({
    name: `${label} bottom${tag} #${i + 1}`,
    w: Math.max(drawerSettings.kitchenDrawerMinWidth, faceW - drawerSettings.kitchenDrawerBottomWidthDeduct - hiddenDeduct),
    h: Math.max(drawerSettings.kitchenDrawerMinDepth, slideCm * 10 - drawerSettings.kitchenDrawerBottomDepthDeduct),
    material: "plywood",
    thickness: drawerSettings.kitchenDrawerBoxThk,
    grain: false,
    note: `${slideCm * 10}mm slide (by chosen depth)${hiddenModeLabel ? ` \xB7 ${hiddenModeLabel}` : ""}`
  });
  mk({
    name: `${label} back${tag} #${i + 1}`,
    w: Math.max(drawerSettings.kitchenDrawerMinWidth, faceW - drawerSettings.kitchenDrawerBackWidthDeduct - hiddenDeduct),
    h: dr.frontHeight <= drawerSettings.kitchenDrawerBackHeightThreshold ? drawerSettings.kitchenDrawerBackHeightShort : drawerSettings.kitchenDrawerBackHeightTall,
    material: "plywood",
    thickness: drawerSettings.kitchenDrawerBoxThk,
    ...hiddenModeLabel ? { note: hiddenModeLabel } : {}
  });
}
function genCabinetFullDoor(S, mk, cab) {
  const fd = cab.fullDoor;
  if (!fd || fd === "off") return;
  const kick = kickH(cab, S);
  const BH = cab.height - kick;
  const raw = fd;
  const isGlass = raw.startsWith("glass");
  const suffix = raw.includes("-") ? raw.split("-")[1] : "";
  const type = suffix === "double" ? "double" : suffix === "left" || suffix === "right" ? "single" : cab.width > 620 ? "double" : "single";
  const swing = suffix === "right" ? "right" : "left";
  const door = {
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
    hOverride: cab.fullDoorHOverride != null && cab.fullDoorHOverride > 0 ? cab.fullDoorHOverride : void 0,
    wOverride: cab.fullDoorWOverride != null && cab.fullDoorWOverride > 0 ? cab.fullDoorWOverride : void 0
  };
  genDoor(S, mk, door, cab.width, BH, " CABINET", "cab", {
    cab,
    doorStartY: 0,
    spanH: BH,
    col: null,
    isFullSpan: true
  });
}
export function hingeCupYs(dh, nHinges) {
  const ys = [];
  const cupIn = dh >= 300 ? 140 : Math.max(20, Math.round(dh * 0.25));
  for (let k = 0; k < nHinges; k++) ys.push(nHinges === 1 ? dh / 2 : cupIn + k * (dh - 2 * cupIn) / (nHinges - 1));
  return ys;
}
export function collectDoorObstacleBands(cab, S, col, doorStartY, doorSpanH, isFullSpan) {
  const T = S.bodyThk;
  const cabS = resolveCabinetShelfSettings(cab, S);
  const bands = [];
  const pushCenter = (cy) => bands.push({ lo: cy - T / 2, hi: cy + T / 2 });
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
  const scanCols = [];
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
        const subH = sub.h / total * entry.rowH;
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
      const pos = manual ? (c.shelfPositions ?? []).slice(0, c.shelves).map((y) => clamp(y, 4, shelfZoneH - 4)) : Array.from({ length: c.shelves }, (_, k) => shelfZoneH * (k + 1) / (c.shelves + 1));
      pos.forEach((py) => pushCenter(shelfZoneY + py));
    }
    if (hasDr && c.splitter && (c.splitterShelves ?? 0) > 0 && shelfZoneH > 20) {
      const n = Math.max(1, Math.round(c.splitterShelves ?? 0));
      const manual = c.shelfMode === "manual" && (c.shelfPositions?.length ?? 0) > 0;
      const pos = manual ? (c.shelfPositions ?? []).slice(0, n).map((y) => clamp(y, 4, shelfZoneH - 4)) : Array.from({ length: n }, (_, k) => shelfZoneH * (k + 1) / (n + 1));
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
            pushCenter(entry.rowY + si * subH + subH * (k + 1) / (sub.shelves + 1));
          }
        }
      });
    }
  }
  return bands;
}
export function solveMdfHingePositions(dh, baseYs, bands, cupDia, doorGap, doorStartY) {
  if (!baseYs.length || !bands.length) return { ys: baseYs, hasConflict: false };
  const clearance = Math.max(22, cupDia / 2 + 6);
  const localBands = bands.map((b) => ({
    lo: b.lo - doorStartY - doorGap - clearance,
    hi: b.hi - doorStartY - doorGap + clearance
  }));
  const minEdge = dh >= 120 ? Math.max(45, cupDia / 2 + 12) : Math.max(12, cupDia / 2 + 2);
  const loBound = Math.min(dh / 2, minEdge);
  const hiBound = Math.max(dh / 2, dh - minEdge);
  const minSep = Math.max(60, cupDia + 25);
  const hitsBand = (y) => localBands.some((b) => y > b.lo && y < b.hi);
  const minBandDist = (y) => localBands.reduce((best, b) => {
    if (y > b.lo && y < b.hi) return Math.min(best, -Math.min(y - b.lo, b.hi - y));
    const d = y <= b.lo ? b.lo - y : y - b.hi;
    return Math.min(best, d);
  }, Infinity);
  const solved = [];
  let hasConflict = false;
  for (let i = 0; i < baseYs.length; i++) {
    const y0 = baseYs[i];
    const fitsPrev = (cand) => solved.every((p) => Math.abs(p - cand) >= minSep);
    if (!hitsBand(y0) && fitsPrev(y0)) {
      solved.push(y0);
      continue;
    }
    let found = null;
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
export function glassDoorRefs(cabs, S) {
  const out = [];
  cabs.forEach((cab) => {
    const kick = kickH(cab, S);
    const stacked = stackOn(cab);
    const heights = stacked ? stackedHeights(cab) : [cab.height];
    const fullH = heights.reduce((a, h) => a + h, 0) - kick;
    const fd = cab.fullDoor;
    if (stacked && fd && fd.startsWith("glass") && fd !== "off") {
      const suffix = fd.includes("-") ? fd.split("-")[1] : "";
      const type = suffix === "double" ? "double" : suffix === "left" || suffix === "right" ? "single" : cab.width > 620 ? "double" : "single";
      const swing = suffix === "right" ? "right" : "left";
      const dims = doorDims(
        cab.width,
        fullH,
        { type, style: "overlay", swing, material: "glass", mdfThk: S.mdfThk, hingeBrand: "Universal 35mm", hasHandle: false, handlePos: "center", full: true, hingeCount: cab.fullDoorHinges },
        S
      );
      const nHinges = Math.min(6, Math.max(1, cab.fullDoorHinges ?? doorHingeCount(dims.h)));
      const cupYs = hingeCupYs(dims.h, nHinges);
      const wR = Math.max(5, Math.round(dims.w * 10) / 10);
      for (let j = 0; j < dims.count; j++) {
        const hingedLeft = dims.count === 1 ? swing === "left" : j === 0;
        out.push({
          cabId: cab.id,
          cabName: `${cab.name}_${Math.round(cab.width)}x${Math.round(cab.height)}`,
          name: `Glass full door${dims.count === 2 ? j === 0 ? " L" : " R" : ""} (reference)`,
          w: wR,
          h: Math.max(5, Math.round(dims.h * 10) / 10),
          qty: 1,
          material: "glass",
          thickness: 0,
          band: {},
          holes: cupYs.map((y) => ({ x: hingedLeft ? S.hingeCupEdge : wR - S.hingeCupEdge, y, dia: S.hingeCupDiameter, depth: S.hingeCupDepth, kind: "hinge" })),
          grooves: [],
          shape: "rect",
          outline: [],
          grain: false,
          note: `REFERENCE \u2014 full-cabinet glass door, NOT drilled here \xB7 ${nHinges} \xD7 \xD8${S.hingeCupDiameter} cups \xB7 drill the glass at these positions`,
          reference: true
        });
      }
      return;
    }
    heights.forEach((_bh, bi) => {
      const rowsForBox = stacked ? cab.rows.filter((r) => (r.box ?? 0) === bi) : cab.rows;
      rowsForBox.forEach((r) => {
        const lays = columnLayout(cab, r, S);
        lays.forEach((lay, ci) => {
          const col = lay.col;
          const door = col.door;
          const hasDr = columnHasDrawers(col);
          const allHidden = hasDr && col.drawers.every((d) => d.hidden);
          if (door && door.material === "glass" && (col.rows ?? []).length === 0 && door.type !== "sliding" && !col.fixed && (!hasDr || allHidden)) {
            const faceW = lays.length === 1 ? cab.width : columnFaceWidth(cab, lay, S);
            const leafH = door.full ? fullH : r.h;
            const tag = lays.length > 1 ? ` \xB7 ${cab.name} C${ci + 1}` : "";
            const { w: dw, h: dh, count } = doorDims(faceW, leafH, door, S);
            const nHinges = effectiveHingeCount(door, dh);
            const cupYs = hingeCupYs(dh, nHinges);
            const wR = Math.max(5, Math.round(dw * 10) / 10);
            for (let j = 0; j < count; j++) {
              const hingedLeft = count === 1 ? door.swing === "left" : j === 0;
              out.push({
                cabId: cab.id,
                cabName: `${cab.name}_${Math.round(cab.width)}x${Math.round(cab.height)}`,
                name: `Glass door${tag}${count === 2 ? j === 0 ? " L" : " R" : ""} (reference)`,
                w: wR,
                h: Math.max(5, Math.round(dh * 10) / 10),
                qty: 1,
                material: "glass",
                thickness: 0,
                band: {},
                holes: cupYs.map((y) => ({ x: hingedLeft ? S.hingeCupEdge : wR - S.hingeCupEdge, y, dia: S.hingeCupDiameter, depth: S.hingeCupDepth, kind: "hinge" })),
                grooves: [],
                shape: "rect",
                outline: [],
                grain: false,
                note: `REFERENCE \u2014 glass door, NOT drilled here \xB7 ${nHinges} \xD7 \xD8${S.hingeCupDiameter} cups \xB7 drill the glass at these positions`,
                reference: true
              });
            }
          }
        });
      });
    });
  });
  return out;
}
function genDoor(S, mk, door, faceW, rowH, tag, colId = "cab", ctx) {
  if (door.material === "glass") return;
  const { w: dw, h: dh, count } = doorDims(faceW, rowH, door, S);
  const { mat, thk } = doorMaterial(door, S);
  const matNote = door.material === "mdf" ? `MDF ${thk}mm` : `Plywood ${thk}mm`;
  const fullNote = door.full ? " \xB7 FULL HEIGHT (spans all boxes)" : "";
  const finish = door.material === "mdf" ? door.finish ?? S.mdfFinish : "white";
  const band = door.material === "mdf" ? mdfBand(S, finish) : { top: true, bottom: true, left: true, right: true };
  const finishNote = door.material === "mdf" ? finish === "oak" ? " \xB7 MDF oak \xB7 banding: LWLW" : " \xB7 MDF white \xB7 no banding" : " \xB7 banding: LWLW";
  const nHinges = effectiveHingeCount(door, dh);
  const baseCupYs = hingeCupYs(dh, nHinges);
  const bands = ctx?.cab && door.material === "mdf" && nHinges > 0 ? collectDoorObstacleBands(ctx.cab, S, ctx.col ?? null, ctx.doorStartY ?? 0, ctx.spanH ?? rowH, !!ctx.isFullSpan) : [];
  const solved = door.material === "mdf" && nHinges > 0 ? solveMdfHingePositions(dh, baseCupYs, bands, S.hingeCupDiameter, S.doorGap, ctx?.doorStartY ?? 0) : { ys: baseCupYs, hasConflict: false };
  const cupYs = solved.ys;
  const shiftedByShelf = cupYs.some((y, idx) => Math.abs(y - (baseCupYs[idx] ?? y)) > 0.5);
  const cupX = (j) => {
    const hingedLeft = count === 1 ? door.swing === "left" : j === 0;
    return hingedLeft ? S.hingeCupEdge : dw - S.hingeCupEdge;
  };
  const grain = mat === "plywood" || mat === "mdf" && finish === "oak";
  for (let j = 0; j < count; j++) {
    const nm = door.type === "sliding" ? `Sliding door${tag} #${j + 1}` : `Door${tag}${count === 2 ? j === 0 ? " L" : " R" : ""}`;
    const hingedLeft = count === 1 ? door.swing === "left" : j === 0;
    const cx = cupX(j);
    const screwX = clamp(hingedLeft ? cx + 9.5 : cx - 9.5, 4, Math.max(4, dw - 4));
    const holes = door.material === "mdf" && nHinges > 0 ? cupYs.flatMap((y) => {
      const sy1 = clamp(y - 22.5, 6, Math.max(6, dh - 6));
      const sy2 = clamp(y + 22.5, 6, Math.max(6, dh - 6));
      return [
        { x: cx, y, dia: S.hingeCupDiameter, depth: S.hingeCupDepth, kind: "hinge" },
        { x: screwX, y: sy1, dia: 8, depth: 12, kind: "hinge-screw" },
        { x: screwX, y: sy2, dia: 8, depth: 12, kind: "hinge-screw" }
      ];
    }) : [];
    const hingeNote = door.type === "sliding" ? " \xB7 sliding track" : door.material === "poly" ? " \xB7 no hinge cups" : ` \xB7 ${nHinges}\xD7 Universal 35mm hinge \xD8${S.hingeCupDiameter} cup + 2\xD7 \xD88mm bores${shiftedByShelf ? " (shelf-safe)" : ""}`;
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
      note: `${door.style} \xB7 ${matNote}${hingeNote}${finishNote}${fullNote}`
    });
  }
}
function buildCorner(cab, S, mk, T) {
  const kick = kickH(cab, S);
  const BH = cab.height - kick;
  const resolved = resolveCornerGeometry(cab);
  if (resolved.isLegacy) {
    const W2 = cab.width;
    const D2 = cab.depth;
    const K = Math.min(220, Math.round(Math.min(W2, D2) * 0.32));
    const Ld2 = Math.round(Math.hypot(W2 - K, D2 - K));
    mk({ name: "Back panel R (wall)", w: W2, h: BH, material: "plywood", thickness: T, band: { top: true } });
    mk({ name: "Back panel L (wall)", w: D2, h: BH, material: "plywood", thickness: T, band: { top: true } });
    const bot2 = mk({
      name: "Bottom (pentagon)",
      w: Math.max(40, W2 - T),
      h: Math.max(40, D2 - T),
      material: "plywood",
      thickness: T,
      grain: false,
      note: `5-sided \xB7 inset \u2212${T}mm from walls`
    });
    bot2.shape = "poly";
    bot2.outline = pentagonOutline(bot2.w, bot2.h, K);
    if (cab.type === "cornerWall") {
      const top2 = mk({
        name: "Top (pentagon)",
        w: Math.max(40, W2 - T),
        h: Math.max(40, D2 - T),
        material: "plywood",
        thickness: T,
        grain: false,
        note: `5-sided \xB7 inset \u2212${T}mm from walls`
      });
      top2.shape = "poly";
      top2.outline = pentagonOutline(top2.w, top2.h, K);
    }
    if (kick > 0 && S.kickInNesting !== false) {
      mk({
        panelKey: "kick-front",
        name: "Toe kick front",
        w: Math.max(20, Ld2 - 20),
        h: kick,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: "corner front plinth \xB7 75mm front setback"
      });
      mk({
        panelKey: "kick-side",
        name: "Toe kick side",
        w: Math.max(20, D2 - 75 - T),
        h: kick,
        qty: 2,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: "plinth side ((D - 75) - T)"
      });
    }
    cab.rows.forEach((row, ri) => {
      const col = row.columns[0];
      if (!col) return;
      if (col.shelves > 0 && !columnHasDrawers(col)) {
        const sh = mk({
          name: `Corner shelf R${ri + 1}`,
          w: Math.max(40, W2 - T - 2),
          h: Math.max(40, D2 - T - 2),
          qty: col.shelves,
          material: "plywood",
          thickness: T,
          grain: false,
          note: `5-sided \xB7 inset \u2212${T + 2}mm from walls`
        });
        sh.shape = "poly";
        sh.outline = pentagonOutline(sh.w, sh.h, K);
      }
      if (col.door) genDoor(S, mk, col.door, Ld2, row.h, ` R${ri + 1}`);
      if (columnHasDrawers(col)) col.drawers.forEach((dr, i) => genStandardDrawer(S, mk, dr, Ld2, ` R${ri + 1}`, i, void 0, void 0, cab));
    });
    return;
  }
  const { outline, w: W, d: D, sideCount, style, syncScope, blindInfo, returnEdges, wallEdges, edgeRoles } = resolved;
  const isBlind = style === "blindBase" || style === "leMans";
  const shapeNote = `${sideCount}-sided \xB7 ${style}`;
  const plyBack = cab.backMaterial === "plywood";
  const backMat = plyBack ? "plywood" : "back";
  const backT = backThkOf(cab, S);
  const cabS = resolveCabinetShelfSettings(cab, S);
  const frontSetback = Math.min(40, Math.max(4, cabS.shelfFrontSetback));
  const shelfElevations = [];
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
            const positions = manual ? (col.shelfPositions ?? []).slice(0, col.shelves).map((y) => clamp(y, 4, zoneH - 4)) : Array.from({ length: col.shelves }, (_, k) => zoneH * (k + 1) / (col.shelves + 1));
            positions.forEach((p) => shelfElevations.push(curY + zoneY + p));
          }
        }
      }
      curY += row.h;
    });
  }
  const buildShelfPinHoles = (panelW, panelH, isWallStrip = false) => {
    if (shelfElevations.length === 0 || panelW < 40 || panelH < 40) return [];
    const nPins = Math.max(1, Math.round(cabS.shelfHolesPerSide));
    const minX = 16;
    const maxX = Math.max(minX, panelW - 16);
    const edgeOff = Math.min(cabS.shelfHoleCenter, panelW / 2 - 8);
    const xs = isWallStrip && panelW < 140 ? [panelW / 2] : [clamp(edgeOff, minX, maxX), clamp(panelW - edgeOff, minX, maxX)];
    const uniqueXs = xs.length === 2 && Math.abs(xs[1] - xs[0]) < 20 ? [panelW / 2] : xs;
    const holes = [];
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
            kind: "shelf"
          });
        });
      }
    });
    return holes;
  };
  if (isBlind && blindInfo) {
    const backW = plyBack ? W : Math.max(20, Math.round((W - 2) * 10) / 10);
    const backH = plyBack ? BH : Math.max(20, Math.round((BH - 2) * 10) / 10);
    mk({
      name: "Back veneer (wall)",
      w: backW,
      h: backH,
      material: backMat,
      thickness: backT,
      grain: plyBack,
      note: plyBack ? `${style} plywood back` : `${style} applied outer back (${backT}mm veneer, \u22122mm W/H)`
    });
    mk({
      name: "Side panel L",
      w: D,
      h: BH,
      material: "plywood",
      thickness: T,
      band: { right: true },
      holes: buildShelfPinHoles(D, BH, false),
      note: `${style} full-height side`
    });
    mk({
      name: "Side panel R",
      w: D,
      h: BH,
      material: "plywood",
      thickness: T,
      band: { left: true },
      holes: buildShelfPinHoles(D, BH, false),
      note: `${style} full-height side`
    });
    mk({
      name: "Bottom",
      w: Math.max(40, W - 2 * T),
      h: Math.max(40, D - backT),
      material: "plywood",
      thickness: T,
      grain: false,
      note: `${style} inset bottom (W \u2212 2T, D \u2212 ${backT}mm back)`
    });
    mk({
      name: "Top",
      w: Math.max(40, W - 2 * T),
      h: Math.max(40, D - backT),
      material: "plywood",
      thickness: T,
      grain: false,
      note: `${style} inset top (W \u2212 2T, D \u2212 ${backT}mm back)`
    });
    mk({
      name: "Blind front panel",
      w: Math.max(60, blindInfo.blindPanelMm),
      h: BH,
      material: "plywood",
      thickness: T,
      band: { top: true, left: true, right: true },
      note: `${style} fixed blind stile`
    });
    if (blindInfo.fillerMm > 0) {
      mk({
        name: "Corner filler strip",
        w: blindInfo.fillerMm,
        h: BH,
        material: "plywood",
        thickness: T,
        band: { left: true, right: true },
        note: "corner door clearance filler"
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
        note: `${style} plinth`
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
        note: "plinth side ((D \u2212 75) \u2212 T)"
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
          grain: false,
          note: `${style} shelf \xB7 \u2212${T + 2}mm sides / \u2212${backT + 2}mm back`
        });
      }
      if (col.door) genDoor(S, mk, col.door, blindInfo.doorOpeningMm, row.h, ` R${ri + 1}`);
      if (columnHasDrawers(col)) col.drawers.forEach((dr, i) => genStandardDrawer(S, mk, dr, blindInfo.doorOpeningMm, ` R${ri + 1}`, i, void 0, void 0, cab));
    });
    return;
  }
  const isHMinus33 = cab.cornerSpec?.constructionMethod === "h-minus-33";
  const sideH = isHMinus33 ? Math.max(40, Math.round((BH - 2 * T) * 10) / 10) : BH;
  const topBotInsets = syncScope === "full" && !isHMinus33 ? edgeRoles.map((r) => r === "structural" ? T : r === "backVeneer" ? backT : 0) : outline.map(() => 0);
  const topBotRaw = offsetPolygonEdgesInward(outline, topBotInsets);
  const topBotBounds = polygonBounds(topBotRaw);
  const topBotNorm = normalizeOutline(topBotRaw);
  const spindleHole = resolved.lazySusanSpindleHole && cab.cornerSpec ? (() => {
    const tray = buildLazySusanTrayPath(W, D, cab.cornerSpec.returnDepthMm, resolved.hand);
    return [
      {
        x: Math.max(20, Math.min(topBotNorm.w - 20, Math.round((tray.cx - topBotBounds.minX) * 10) / 10)),
        y: Math.max(20, Math.min(topBotNorm.d - 20, Math.round((tray.cy - topBotBounds.minY) * 10) / 10)),
        dia: 8,
        depth: Math.min(T, 10),
        kind: "fitting"
      }
    ];
  })() : [];
  const insetNote = isHMinus33 ? `H\u2212${Math.round(2 * T * 10) / 10} method \xB7 full outer top/bottom` : edgeRoles.includes("backVeneer") ? `inset \u2212${T}mm sides / \u2212${backT}mm back` : `inset \u2212${T}mm sides`;
  const bot = mk({
    name: `Bottom (${sideCount}-sided)`,
    w: topBotNorm.w,
    h: topBotNorm.d,
    material: "plywood",
    thickness: T,
    grain: false,
    holes: spindleHole,
    note: `${shapeNote} \xB7 ${insetNote}`
  });
  bot.shape = "poly";
  bot.outline = topBotNorm.outline;
  const top = mk({
    name: `Top (${sideCount}-sided)`,
    w: topBotNorm.w,
    h: topBotNorm.d,
    material: "plywood",
    thickness: T,
    grain: false,
    note: `${shapeNote} \xB7 ${insetNote}`
  });
  top.shape = "poly";
  top.outline = topBotNorm.outline;
  if (syncScope === "full") {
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
          note: isHMinus33 ? `${shapeNote} \xB7 H\u2212${Math.round(2 * T * 10) / 10} side between full Top/Bot (${T}mm)` : `${shapeNote} \xB7 full-height side (${T}mm)`
        });
      }
    });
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
          note: plyBack ? `${shapeNote} \xB7 plywood back` : `${shapeNote} \xB7 applied outer back (${backT}mm veneer, \u22122mm W/H)`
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
          note: isHMinus33 ? edge.buttDeductT ? `${shapeNote} \xB7 H\u2212${Math.round(2 * T * 10) / 10} wall (${edge.lengthMm} \u2212 ${T} butt inside return)` : `${shapeNote} \xB7 H\u2212${Math.round(2 * T * 10) / 10} structural wall (${T}mm)` : edge.buttDeductT ? `${shapeNote} \xB7 ${edge.lengthMm} \u2212 ${T} butt inside return` : `${shapeNote} \xB7 structural wall (${T}mm)`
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
      note: `${style} front plinth`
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
        note: `return plinth ((${retA} \u2212 75) \u2212 ${T})`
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
        note: `return plinth ((${retA} \u2212 75) \u2212 ${T})`
      });
      mk({
        panelKey: "kick-side-2",
        name: "Toe kick side e4",
        w: sideB,
        h: kick,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: `return plinth ((${retB} \u2212 75) \u2212 ${T})`
      });
    }
  }
  cab.rows.forEach((row, ri) => {
    const col = row.columns[0];
    if (!col) return;
    if (syncScope === "full" && col.shelves > 0 && !columnHasDrawers(col)) {
      const shelfInsets = edgeRoles.map(
        (r) => r === "structural" ? T + 2 : r === "backVeneer" ? backT + 2 : frontSetback
      );
      const insetRaw = offsetPolygonEdgesInward(outline, shelfInsets);
      const insetBounds = polygonBounds(insetRaw);
      const insetNorm = normalizeOutline(insetRaw);
      const shelfHole = resolved.lazySusanSpindleHole && cab.cornerSpec ? (() => {
        const tray = buildLazySusanTrayPath(W, D, cab.cornerSpec.returnDepthMm, resolved.hand);
        return [
          {
            x: Math.max(20, Math.min(insetNorm.w - 20, Math.round((tray.cx - insetBounds.minX) * 10) / 10)),
            y: Math.max(20, Math.min(insetNorm.d - 20, Math.round((tray.cy - insetBounds.minY) * 10) / 10)),
            dia: 8,
            depth: Math.min(T, 10),
            kind: "fitting"
          }
        ];
      })() : [];
      const sh = mk({
        name: `Corner shelf R${ri + 1}`,
        w: Math.max(60, Math.round(insetNorm.w * 10) / 10),
        h: Math.max(60, Math.round(insetNorm.d * 10) / 10),
        qty: col.shelves,
        material: "plywood",
        thickness: T,
        grain: false,
        holes: shelfHole,
        note: `${shapeNote} \xB7 inset \u2212${T + 2}mm sides / \u2212${backT + 2}mm back`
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
    if (columnHasDrawers(col)) col.drawers.forEach((dr, i) => genStandardDrawer(S, mk, dr, Ld, ` R${ri + 1}`, i, void 0, void 0, cab));
  });
}
function partKey(p) {
  const hs = p.holes.map((h) => `${r2(h.x)},${r2(h.y)},${r2(h.dia)},${h.kind}`).join(";");
  const gs = p.grooves.map((g) => `${r2(g.x1)},${r2(g.y1)},${r2(g.x2)},${r2(g.y2)}`).join(";");
  const ol = p.outline.map(([x, y]) => `${r2(x)},${r2(y)}`).join(";");
  const cs = cutoutSignature(p);
  return [p.name, p.cabName, p.groupName ?? "", r2(p.w), r2(p.h), p.material, p.matId ?? "", p.thickness, p.shape, ol, bandStr(p.band), p.note, hs, gs, cs, p.drawerSlideLengthMm ?? "", p.drawerSlideAxis ?? "", p.drawerSlideGrooveOverhangMm ?? "", p.drawerSlideFrontEdge ?? ""].join("|");
}
const r2 = (n) => Math.round(n * 100) / 100;
const cutoutSignature = (p) => (p.cutouts ?? []).map((c) => `${c.shape},${r2(c.x)},${r2(c.y)},${r2(c.width ?? 0)},${r2(c.height ?? 0)},${r2(c.diameter ?? 0)},${c.label ?? ""}`).join(";");
export function mergePieces(parts) {
  const map = /* @__PURE__ */ new Map();
  parts.forEach((p) => {
    const k = partKey(p);
    const ex = map.get(k);
    if (ex) ex.qty += p.qty;
    else map.set(k, { ...p });
  });
  return [...map.values()];
}
function rotate90(p, noteSuffix) {
  const w = p.w;
  const rot = ([x, y]) => [y, w - x];
  const rotateCutout = (cutout) => {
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
      rot([cutout.x, cutout.y + height])
    ];
    const xs = corners.map(([x]) => x);
    const ys = corners.map(([, y]) => y);
    return {
      ...cutout,
      x: Math.min(...xs),
      y: Math.min(...ys),
      width: Math.max(...xs) - Math.min(...xs),
      height: Math.max(...ys) - Math.min(...ys)
    };
  };
  return {
    ...p,
    w: p.h,
    h: p.w,
    drawerSlideAxis: p.drawerSlideAxis ? p.drawerSlideAxis === "x" ? "y" : "x" : void 0,
    drawerSlideFrontEdge: p.drawerSlideFrontEdge ? { top: "right", right: "bottom", bottom: "left", left: "top" }[p.drawerSlideFrontEdge] : void 0,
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
    note: p.note ? `${p.note} \xB7 ${noteSuffix}` : noteSuffix
  };
}
export function rotatePartOnce(p) {
  if (p.noRotate) return p;
  return rotate90(p, "rotated 90\xB0");
}
export function rotatePartManual(p) {
  return rotate90(p, "manual 90\xB0");
}
export function applyGrain(parts, S, ov = {}) {
  return parts.map((p) => {
    const id = partId(p);
    const cid = canonicalPartId(p);
    const locked = id in ov ? ov[id] : cid in ov ? ov[cid] : S.grainLock ? true : p.grain;
    return { ...p, grain: locked };
  });
}
export function applyManualRotation(parts, rot = {}) {
  if (!rot || Object.keys(rot).length === 0) return parts;
  return parts.map((p) => rot[canonicalPartId(p)] ? rotatePartManual(p) : p);
}
export function generatePanelParts(panels, S) {
  const out = [];
  const usedNumbers = /* @__PURE__ */ new Set();
  for (const pn of panels ?? []) {
    if (!pn || !(pn.w > 0) || !(pn.h > 0)) continue;
    const mat = pn.material ?? "plywood";
    const autoThk = mat === "mdf" ? S.mdfThk : mat === "back" ? S.backThk : S.bodyThk;
    const thk = pn.thk > 0 ? Math.round(pn.thk * 10) / 10 : autoThk;
    const finish = mat === "mdf" ? pn.finish ?? S.mdfFinish : "white";
    const grain = pn.grain ?? (mat === "plywood" ? plyMaterialById(S, pn.matId ?? null).solid !== true : finish === "oak");
    const baseName = (pn.name || "Panel").trim() || "Panel";
    let numLabel = "";
    const n = Math.round(pn.number ?? 0);
    if (Number.isFinite(n) && n > 0) {
      let label = `P${n}`;
      for (let i = 0; usedNumbers.has(label); i++) label = `P${n}-${String.fromCharCode(65 + i)}`;
      usedNumbers.add(label);
      numLabel = label;
    }
    const pack = Math.max(1, Math.round(pn.pack ?? 1));
    const rawIsPoly = pn.shape === "poly" && Array.isArray(pn.outline) && pn.outline.length >= 3;
    const normPoly = rawIsPoly ? normalizeOutline(pn.outline) : null;
    const finalW = normPoly && normPoly.w > 0 ? normPoly.w : pn.w;
    const finalH = normPoly && normPoly.d > 0 ? normPoly.d : pn.h;
    const shapeNote = normPoly ? ` \xB7 custom polygon (${normPoly.outline.length} sides)` : "";
    const note = (mat === "mdf" ? `raw panel \xB7 MDF ${thk}mm \xB7 ${finish === "oak" ? "oak \xB7 banding: LWLW" : "white \xB7 no banding"}` : mat === "back" ? `raw panel \xB7 veneer ${thk}mm` : `raw panel \xB7 plywood ${thk}mm \xB7 banding: LWLW`) + shapeNote;
    out.push({
      cabId: `panel:${pn.id}`,
      cabName: "Panel",
      name: numLabel ? `${numLabel} \xB7 ${baseName}` : baseName,
      w: Math.max(5, Math.round(finalW * 10) / 10),
      h: Math.max(5, Math.round(finalH * 10) / 10),
      qty: pack,
      material: mat,
      thickness: thk,
      // Resolve plywood & back material id through the library so extra panels with
      // the same material & thickness always merge into the existing sheet pool.
      matId: mat === "plywood" || mat === "back" ? plyMaterialById(S, pn.matId ?? null).id : void 0,
      band: mat === "plywood" ? { top: true, bottom: true, left: true, right: true } : mat === "mdf" ? mdfBand(S, finish) : {},
      holes: [],
      grooves: [],
      shape: normPoly ? "poly" : "rect",
      outline: normPoly ? normPoly.outline : [],
      grain,
      note: pack > 1 ? `${note} \xB7 pack \xD7${pack}` : note
    });
  }
  return out;
}
const CUT_LIST_SLIDE_GROOVE_OVERHANG_MM = 3;
function applySizeOverrideToPart(p, so) {
  const origW = p.w;
  const origH = p.h;
  const newW = so.w;
  const newH = so.h;
  const dw = newW - origW;
  const dh = newH - origH;
  let nextGrooves = p.grooves;
  let nextSlideLen = p.drawerSlideLengthMm;
  const isDrawerSide = typeof p.drawerSlideLengthMm === "number" && p.drawerSlideLengthMm > 0 && p.grooves.some((g) => g.kind !== "slot");
  if (isDrawerSide) {
    const sampleGroove = p.grooves.find((g) => g.kind !== "slot");
    const horizontal = p.drawerSlideAxis ? p.drawerSlideAxis === "x" : Math.abs(sampleGroove.x2 - sampleGroove.x1) >= Math.abs(sampleGroove.y2 - sampleGroove.y1);
    const slideChanged = horizontal ? Math.abs(dw) > 0.01 : Math.abs(dh) > 0.01;
    if (slideChanged) {
      const targetLen = horizontal ? newW : newH;
      const overhangMm = typeof p.drawerSlideGrooveOverhangMm === "number" && Number.isFinite(p.drawerSlideGrooveOverhangMm) && p.drawerSlideGrooveOverhangMm >= 0 ? p.drawerSlideGrooveOverhangMm : CUT_LIST_SLIDE_GROOVE_OVERHANG_MM;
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
            y2: g.y2 + shiftY
          };
        }
        const shiftX = Math.abs(dw) > 0.01 && (g.x1 + g.x2) / 2 > origW / 2 ? dw : 0;
        return {
          ...g,
          x1: g.x1 + shiftX,
          x2: g.x2 + shiftX,
          y1: -overhangMm,
          y2: targetLen + overhangMm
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
    ...nextSlideLen !== void 0 ? { drawerSlideLengthMm: nextSlideLen } : {},
    sizeOverride: { w: newW, h: newH }
  };
}
export function allParts(cabs, S, ov = {}, panels = [], rot = {}, skip = {}, size = {}, cutList = {}, cabinetGroups) {
  const panelParts = generatePanelParts(panels, S).map(rotatePartOnce);
  const rotated = cabs.flatMap((c) => generateCabinetParts(c, S)).map(rotatePartOnce);
  const outRaw = applyGrain(applyManualRotation([...panelParts, ...rotated], rot), S, ov);
  const tapeThk = S.edgeBandDeductionEnabled === true && typeof S.edgeBandThicknessMm === "number" && Number.isFinite(S.edgeBandThicknessMm) && S.edgeBandThicknessMm > 0 ? Math.min(5, S.edgeBandThicknessMm) : 0;
  const outDed = tapeThk <= 0 ? outRaw : outRaw.map((p) => {
    const deductW = (p.band.left ? tapeThk : 0) + (p.band.right ? tapeThk : 0);
    const deductH = (p.band.top ? tapeThk : 0) + (p.band.bottom ? tapeThk : 0);
    if (deductW <= 0 && deductH <= 0) return p;
    const nw = Math.max(10, Math.round((p.w - deductW) * 100) / 100);
    const nh = Math.max(10, Math.round((p.h - deductH) * 100) / 100);
    const tag = ` \xB7 cut \u2212${deductW > 0 ? `${Math.round(deductW * 10) / 10}W` : ""}${deductW > 0 && deductH > 0 ? "/" : ""}${deductH > 0 ? `${Math.round(deductH * 10) / 10}H` : ""} tape`;
    return { ...p, w: nw, h: nh, note: `${p.note}${tag}` };
  });
  const out = cabinetGroups && cabinetGroups.length > 0 ? stampPartGroups(outDed, cabs, cabinetGroups) : outDed;
  if (Object.keys(skip).length === 0 && Object.keys(size).length === 0 && Object.keys(cutList).length === 0) return out;
  return out.map((p) => {
    let q = { ...p, canonicalId: canonicalPartId(p) };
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
        ...cut.number !== void 0 ? { partNumber: cut.number } : {},
        ...Number.isFinite(cut.qty) ? { qty: Math.max(1, Math.round(cut.qty)) } : {}
      };
    }
    return q;
  });
}
export function allPartsMerged(cabs, S, ov = {}, panels = [], rot = {}, skip = {}, size = {}, cutList = {}, cabinetGroups) {
  const merged = mergePieces(allParts(cabs, S, ov, panels, rot, skip, size, {}, cabinetGroups));
  if (Object.keys(skip).length === 0 && Object.keys(cutList).length === 0) return merged;
  return merged.map((p) => {
    let q = p;
    const cid = partToggleId(p);
    if (skip[cid]) q = { ...q, skipNest: true };
    const cut = cutList[cid];
    if (cut) {
      q = {
        ...q,
        ...cut.number !== void 0 ? { partNumber: cut.number } : {},
        ...Number.isFinite(cut.qty) ? { qty: Math.max(1, Math.round(cut.qty)) } : {}
      };
    }
    return q;
  });
}
export function allProjectPartsMerged(cabs, S, project, ov = {}, panels = project?.panels ?? [], rot = {}, skip = {}, size = {}, cutList = {}) {
  return allPartsMerged(cabs, S, ov, panels, rot, skip, size, cutList, project?.cabinetGroups).filter(isCuttablePart);
}
export function drillOps(cabs, S, ov = {}, panels = [], rot = {}) {
  const ops = [];
  allParts(cabs, S, ov, panels, rot).forEach((p) => {
    for (let i = 0; i < p.qty; i++) {
      p.holes.forEach(
        (h) => ops.push({ cabName: p.cabName, part: p.name, material: p.material, instance: i + 1, x: h.x, y: h.y, dia: h.dia, depth: h.depth, type: h.kind })
      );
      p.grooves.forEach(
        (g) => ops.push({ cabName: p.cabName, part: p.name, material: p.material, instance: i + 1, x: -1, y: g.y1, dia: g.width, depth: g.kind === "back-groove" ? 8 : 10, type: g.kind === "slot" ? "slot" : "groove" })
      );
    }
  });
  return ops;
}
export function totalBandingM(cabs, S, ov = {}, panels = [], rot = {}) {
  let band = 0;
  allParts(cabs, S, ov, panels, rot).forEach((p) => {
    band += ((p.band.top ? p.w : 0) + (p.band.bottom ? p.w : 0) + (p.band.left ? p.h : 0) + (p.band.right ? p.h : 0)) * p.qty;
  });
  return band / 1e3;
}
export function bandingByMaterial(cabs, S, ov = {}, panels = [], rot = {}) {
  const agg = /* @__PURE__ */ new Map();
  allParts(cabs, S, ov, panels, rot).forEach((p) => {
    const mm = ((p.band.top ? p.w : 0) + (p.band.bottom ? p.w : 0) + (p.band.left ? p.h : 0) + (p.band.right ? p.h : 0)) * p.qty;
    if (mm <= 0) return;
    let key;
    let isPlywood = false;
    let matId = null;
    if (p.material === "plywood") {
      const pm = plyMaterialById(S, p.matId ?? null);
      key = pm.name;
      isPlywood = true;
      matId = pm.id;
    } else if (p.material === "mdf") {
      const banded = p.band.top || p.band.bottom || p.band.left || p.band.right;
      if (!banded) return;
      key = "MDF Oak";
    } else {
      return;
    }
    const cur = agg.get(key) ?? { mm: 0, matId, isPlywood };
    cur.mm += mm;
    agg.set(key, cur);
  });
  return [...agg.entries()].map(([material, v]) => ({ material, mm: v.mm, meters: v.mm / 1e3, isPlywood: v.isPlywood, matId: v.matId })).sort((a, b) => b.mm - a.mm);
}
export function validateCabinet(c, S) {
  const out = [];
  const cabS = resolveCabinetShelfSettings(c, S);
  const BH = boxHeight(c, S);
  const sum = c.rows.reduce((a, r) => a + r.h, 0);
  if (stackOn(c)) {
    const heights = stackedHeights(c);
    if (Math.abs(stackTotal(c) - c.height) > 0.5)
      out.push({ level: "err", msg: `Boxes \u03A3 ${Math.round(stackTotal(c))}mm \u2260 cabinet height ${Math.round(c.height)}mm` });
    heights.forEach((bh, bi) => {
      const bsum = c.rows.filter((r) => (r.box ?? 0) === bi).reduce((a, r) => a + r.h, 0);
      const target = bi === 0 ? bh - kickH(c, S) : bh;
      if (Math.abs(bsum - target) > 0.5)
        out.push({
          level: "err",
          msg: `Box ${bi + 1}: rows \u03A3 ${Math.round(bsum)}mm \u2260 box ${Math.round(target)}mm = ${Math.round(Math.abs(target - bsum))}mm ${bsum < target ? "missing" : "over"}`
        });
    });
    if (c.rows.some((r) => (r.box ?? 0) >= heights.length))
      out.push({ level: "err", msg: "A row is assigned to a box that no longer exists" });
  } else if (Math.abs(sum - BH) > 0.5) {
    const diff = Math.round(Math.abs(BH - sum));
    const dir = sum < BH ? "missing" : "over";
    out.push({ level: "err", msg: `Row heights \u03A3 ${Math.round(sum)}mm \u2260 box height ${Math.round(BH)}mm = ${diff}mm ${dir}` });
  }
  if (c.width <= 0 || c.height <= 0) out.push({ level: "err", msg: "Dimensions must be greater than zero" });
  if (c.depth < 50) out.push({ level: "err", msg: "Cabinet depth must be at least 50mm" });
  if (c.rows.length === 0) out.push({ level: "warn", msg: "No rows defined \u2014 empty carcass" });
  if (stackOn(c) && isCorner(c.type))
    out.push({ level: "err", msg: "Stacked boxes are not supported on corner cabinets" });
  else if (stackOn(c) && isNotched(c.type))
    out.push({ level: "warn", msg: "Stacked boxes drop the L/C side notch \u2014 use one box" });
  if (isNotched(c.type)) {
    if (c.type === "L" && (c.lCutW <= 0 || c.lCutH <= 0)) out.push({ level: "warn", msg: "L notch is zero \u2014 panel will be a plain rectangle" });
    if (c.type === "C" && c.cCutOffsetFromBottom + c.cCutMidH > BH - c.cCutTopH)
      out.push({ level: "warn", msg: "C mid notch overlaps the top notch \u2014 it will be clipped" });
  }
  if ((c.slot ?? "none") !== "none" && (isCorner(c.type) || isNotched(c.type)))
    out.push({ level: "warn", msg: "Linear slot is skipped on corner / notched side panels" });
  c.rows.forEach((r, i) => {
    const lays = columnLayout(c, r, S);
    const used = lays.reduce((a, l) => a + l.w, 0) + Math.max(0, lays.length - 1) * S.bodyThk;
    if (lays.length > 1 && used > c.width - 2 * S.bodyThk + 1)
      out.push({ level: "err", msg: `Row ${i + 1}: columns \u03A3 ${Math.round(used)}mm exceed inner width ${Math.round(c.width - 2 * S.bodyThk)}mm` });
    lays.forEach((lay, ci) => {
      const col = lay.col;
      const label = lays.length > 1 ? `Row ${i + 1} col ${ci + 1}` : `Row ${i + 1}`;
      const faceW = lays.length === 1 ? c.width : columnFaceWidth(c, lay, S);
      if (isNarrowEmptyCabinet(c)) return;
      if (columnHasDrawers(col)) {
        const fh = col.drawers.reduce((a, d) => a + d.frontHeight, 0);
        if (Math.abs(fh - r.h) > 20) out.push({ level: "warn", msg: `${label}: drawer fronts \u03A3${Math.round(fh)}mm vs row ${Math.round(r.h)}mm` });
        col.drawers.forEach((d, di) => {
          if (d.slideDepthCm * 10 > c.depth) out.push({ level: "warn", msg: `${label}: ${d.slideDepthCm * 10}mm slide deeper than cabinet (${c.depth}mm)` });
          if (d.profileId) {
            const prof = drawerProfileOf(d, S);
            const lengthCm = Math.round(d.slideDepthCm);
            const profileIssues = validateDrawerProfile(prof).filter((issue) => issue.lengthCm === lengthCm);
            for (const issue of profileIssues) {
              out.push({
                level: issue.level === "error" ? "err" : "warn",
                msg: `${label}: drawer ${di + 1} \u2014 ${prof.brand} ${prof.model}: ${issue.message}`
              });
            }
            if (!prof.verified) {
              out.push({ level: "warn", msg: `${label}: drawer ${di + 1} uses UNVERIFIED profile "${prof.brand} ${prof.model}" \u2014 verify against the manufacturer drawing` });
            }
            const live = S.drawerProfiles?.find((p) => p.id === d.profileId);
            if (d.pinnedProfileSig && live && d.pinnedProfileSig !== profileSignature(live)) {
              out.push({ level: "warn", msg: `${label}: drawer ${di + 1} \u2014 library profile "${prof.brand} ${prof.model}" changed since assignment; this drawer now uses the updated configuration.` });
            }
          }
        });
        {
          const Dv = effectiveCarcassDepth(c, S);
          const bkV = drawerBank(col, r.h, S);
          col.drawers.forEach((d, di) => {
            const drawerSettings = drawerSettingsFor(d, S, c.isKitchen, c);
            const pat = resolveSlidePatternX(d, c.isKitchen, drawerSettings, c);
            const bad = pat.filter((v) => !Number.isFinite(v) || v < 0);
            if (bad.length) out.push({ level: "warn", msg: `${label}: drawer ${di + 1} slide-hole X has invalid values (${bad.join(", ")}) \u2014 check Settings \u2192 Drilling` });
            const maxX = Math.max(...pat);
            if (Number.isFinite(maxX) && maxX > Dv) out.push({ level: "warn", msg: `${label}: drawer ${di + 1} slide-hole X ${maxX}mm exceeds carcass depth ${Math.round(Dv)}mm \u2014 holes would miss the panel` });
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
            out.push({ level: "warn", msg: `${label}: MDF door ${Math.round(dw)}\xD7${Math.round(dh)}mm exceeds max MDF sheet (${Math.round(maxMdfShort)}\xD7${Math.round(maxMdfLong)}mm usable)` });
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
            out.push({ level: "warn", msg: `${label}: MDF door hinge position conflicts with internal shelf \u2014 adjust shelf height or hinge count` });
          }
        }
      }
      if (!columnHasDrawers(col) && col.shelves > 0) {
        const gap = shelfGap(r.h, col.shelves, cabS);
        if (gap < cabS.shelfGapMin - 25 || gap > cabS.shelfGapMax + 25)
          out.push({ level: "warn", msg: `${label}: shelf gap ${Math.round(gap)}mm outside ${cabS.shelfGapMin}\u2013${cabS.shelfGapMax}mm` });
      }
    });
  });
  if (effectiveHasBack(c) && !stackOn(c)) {
    const usableLong = Math.max(S.sheetW || 1220, S.sheetH || 2440) - 2 * Math.max(0, S.sheetMargin || 0);
    const usableShort = Math.min(S.sheetW || 1220, S.sheetH || 2440) - 2 * Math.max(0, S.sheetMargin || 0);
    if (Math.max(c.width, BH) > usableLong + 0.5 || Math.min(c.width, BH) > usableShort + 0.5) {
      out.push({
        level: "warn",
        msg: c.splitBack !== false ? `Oversized back (${Math.round(c.width)}\xD7${Math.round(BH)}mm) will auto-split into Back A + Back B to fit sheet` : `Oversized back (${Math.round(c.width)}\xD7${Math.round(BH)}mm) exceeds usable sheet (${Math.round(usableShort)}\xD7${Math.round(usableLong)}mm) \u2014 enable Auto-Split Back`
      });
    }
  }
  return out;
}
