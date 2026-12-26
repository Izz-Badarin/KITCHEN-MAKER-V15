import type { Part } from "../types";
import type { PlacedPart, Sheet } from "./nesting";

export type Pt = [number, number];
export type RotDeg = 0 | 90 | 180 | 270;

export interface Bounds2D {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

const EPS = 1e-4;

export function effectiveRotDeg(pp: Pick<PlacedPart, "rotated" | "rotDeg">): RotDeg {
  if (pp.rotDeg === 0 || pp.rotDeg === 90 || pp.rotDeg === 180 || pp.rotDeg === 270) {
    return pp.rotDeg;
  }
  return pp.rotated ? 90 : 0;
}

/** Rotate a part-local point (x, y) inside a (w × h) part by 0°, 90° CW, 180°, or 270° CW. */
export function rotPointDeg(x: number, y: number, w: number, h: number, rotDeg: RotDeg): Pt {
  if (rotDeg === 90) return [y, w - x];
  if (rotDeg === 180) return [w - x, h - y];
  if (rotDeg === 270) return [h - y, x];
  return [x, y];
}

export function rotatedDims(w: number, h: number, rotDeg: RotDeg): { w: number; h: number } {
  return rotDeg === 90 || rotDeg === 270 ? { w: h, h: w } : { w, h };
}

/** Rotate a part-local point by rotDeg CW, then optionally mirror X/Y inside the rotated bounding box. */
export function transformLocalPoint(
  x: number,
  y: number,
  partW: number,
  partH: number,
  rotDeg: RotDeg,
  mirrorX = false,
  mirrorY = false,
): Pt {
  const [rx, ry] = rotDeg === 0 ? [x, y] : rotPointDeg(x, y, partW, partH, rotDeg);
  if (!mirrorX && !mirrorY) return [rx, ry];
  const dims = rotatedDims(partW, partH, rotDeg);
  return [mirrorX ? dims.w - rx : rx, mirrorY ? dims.h - ry : ry];
}

/** Map a part's edge-banding flags through orthogonal CW rotation and optional X/Y mirroring. */
export function mapPlacedBandEdges(
  band: { top?: boolean; right?: boolean; bottom?: boolean; left?: boolean },
  rotDeg: RotDeg,
  mirrorX = false,
  mirrorY = false,
): { top: boolean; right: boolean; bottom: boolean; left: boolean } {
  let top = Boolean(band.top);
  let right = Boolean(band.right);
  let bottom = Boolean(band.bottom);
  let left = Boolean(band.left);
  if (rotDeg === 90) {
    [top, right, bottom, left] = [left, top, right, bottom];
  } else if (rotDeg === 180) {
    [top, right, bottom, left] = [bottom, left, top, right];
  } else if (rotDeg === 270) {
    [top, right, bottom, left] = [right, bottom, left, top];
  }
  if (mirrorX) [left, right] = [right, left];
  if (mirrorY) [top, bottom] = [bottom, top];
  return { top, right, bottom, left };
}

export function isPolygonPart(part: Part): boolean {
  return part.shape === "poly" && Array.isArray(part.outline) && part.outline.length >= 3;
}

/**
 * Returns true only when a part has a genuinely non-rectangular outline
 * (triangle, chamfer, L-shape, pentagon, notch, angled edges, etc.).
 * Axis-aligned full rectangles tagged `shape: "poly"` return false.
 */
export function isNonRectPolygonPart(part: Part): boolean {
  if (!isPolygonPart(part)) return false;
  const pts = cleanPolygon(part.outline as Pt[]);
  if (pts.length < 3) return false;
  const b = polyBounds(pts);
  const bw = b.maxX - b.minX;
  const bh = b.maxY - b.minY;
  if (bw <= EPS || bh <= EPS) return false;
  const area = polygonArea(pts);
  if (area <= 1e-4) return false;
  if (area < bw * bh * 0.999) return true;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    if (x1 > b.minX + 0.2 && x1 < b.maxX - 0.2 && y1 > b.minY + 0.2 && y1 < b.maxY - 0.2) {
      return true;
    }
    if (Math.abs(x2 - x1) > 0.2 && Math.abs(y2 - y1) > 0.2) {
      return true;
    }
  }
  return false;
}

/**
 * Computes an outward-offset contour polygon by `offsetMm` perpendicular to each edge,
 * respecting CW/CCW winding order and clamping sharp acute miters safely.
 */
export function offsetPolygonOutward(pts: Pt[], offsetMm: number): Pt[] {
  const cleaned = cleanPolygon(pts);
  if (cleaned.length < 3 || !Number.isFinite(offsetMm) || offsetMm <= 0) {
    return cleaned.map(([x, y]) => [x, y]);
  }
  const sa = polygonSignedArea(cleaned);
  if (Math.abs(sa) < 1e-6) return cleaned.map(([x, y]) => [x, y]);
  const sign = sa > 0 ? 1 : -1;
  const n = cleaned.length;
  const maxMiter = offsetMm * 3;

  const edgeDir: Pt[] = new Array(n);
  const edgeNorm: Pt[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const [x1, y1] = cleaned[i];
    const [x2, y2] = cleaned[(i + 1) % n];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1e-8) {
      edgeDir[i] = [1, 0];
      edgeNorm[i] = [0, 0];
    } else {
      edgeDir[i] = [dx / len, dy / len];
      edgeNorm[i] = [(dy / len) * sign, (-dx / len) * sign];
    }
  }

  const out: Pt[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const prev = (i + n - 1) % n;
    const [px, py] = cleaned[i];
    const [n1x, n1y] = edgeNorm[prev];
    const [n2x, n2y] = edgeNorm[i];
    if (Math.hypot(n1x, n1y) < 0.5) {
      out[i] = [px + n2x * offsetMm, py + n2y * offsetMm];
      continue;
    }
    if (Math.hypot(n2x, n2y) < 0.5) {
      out[i] = [px + n1x * offsetMm, py + n1y * offsetMm];
      continue;
    }
    const [d1x, d1y] = edgeDir[prev];
    const [d2x, d2y] = edgeDir[i];
    const p1x = px + n1x * offsetMm;
    const p1y = py + n1y * offsetMm;
    const p2x = px + n2x * offsetMm;
    const p2y = py + n2y * offsetMm;
    const cross = d1x * d2y - d1y * d2x;
    if (Math.abs(cross) > 1e-6) {
      const rx = p2x - p1x;
      const ry = p2y - p1y;
      const t = (rx * d2y - ry * d2x) / cross;
      const ix = p1x + d1x * t;
      const iy = p1y + d1y * t;
      const dist = Math.hypot(ix - px, iy - py);
      if (Number.isFinite(dist) && dist <= maxMiter) {
        out[i] = [ix, iy];
        continue;
      }
      const scale = dist > 1e-6 ? maxMiter / dist : 1;
      out[i] = [px + (ix - px) * scale, py + (iy - py) * scale];
    } else {
      out[i] = [(p1x + p2x) / 2, (p1y + p2y) / 2];
    }
  }
  return out;
}

function cleanPolygon(pts: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 1e-6) {
      out.push([p[0], p[1]]);
    }
  }
  if (out.length >= 2) {
    const first = out[0];
    const last = out[out.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= 1e-6) out.pop();
  }
  return out;
}

export function polygonSignedArea(pts: Pt[]): number {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    sum += x1 * y2 - x2 * y1;
  }
  return sum / 2;
}

export function polygonArea(pts: Pt[]): number {
  return Math.abs(polygonSignedArea(pts));
}

export function partBaseOutline(part: Part): Pt[] {
  if (isPolygonPart(part)) {
    const cleaned = cleanPolygon(part.outline as Pt[]);
    if (cleaned.length >= 3 && polygonArea(cleaned) > 1e-4) return cleaned;
  }
  return [
    [0, 0],
    [part.w, 0],
    [part.w, part.h],
    [0, part.h],
  ];
}

export function partRealArea(part: Part): number {
  if (isPolygonPart(part)) {
    const a = polygonArea(partBaseOutline(part));
    if (a > 1e-4) return a;
  }
  return Math.max(0, part.w * part.h);
}

/** Local rotated outline (origin-relative to placement x, y). */
export function partRotatedOutline(part: Part, rotDeg: RotDeg): Pt[] {
  const base = partBaseOutline(part);
  return base.map(([x, y]) => rotPointDeg(x, y, part.w, part.h, rotDeg));
}

/** Absolute sheet-local polygon vertices for a placed part. */
export function placedPolyPoints(pp: PlacedPart): Pt[] {
  const rotDeg = effectiveRotDeg(pp);
  const mirrorX = Boolean(pp.mirrorX);
  const mirrorY = Boolean(pp.mirrorY);
  const base = partBaseOutline(pp.part);
  return base.map(([x, y]) => {
    const [lx, ly] = transformLocalPoint(x, y, pp.part.w, pp.part.h, rotDeg, mirrorX, mirrorY);
    return [pp.x + lx, pp.y + ly];
  });
}

export function polyBounds(pts: Pt[]): Bounds2D {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

export function realSheetBounds(sheet: Sheet): Bounds2D {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < sheet.placed.length; i++) {
    const pp = sheet.placed[i];
    const b = isPolygonPart(pp.part)
      ? polyBounds(placedPolyPoints(pp))
      : { minX: pp.x, minY: pp.y, maxX: pp.x + pp.w, maxY: pp.y + pp.h };
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }
  return { minX, minY, maxX, maxY };
}

export function pointInPolygon(px: number, py: number, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersects =
      (yi > py) !== (yj > py) &&
      px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-18) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

export function pointToSegmentDistSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 1e-12) {
    const dx = px - ax;
    const dy = py - ay;
    return dx * dx + dy * dy;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  const cx = ax + t * vx;
  const cy = ay + t * vy;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}

function orient2d(a: Pt, b: Pt, c: Pt): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function onSegment(a: Pt, b: Pt, p: Pt): boolean {
  return (
    p[0] >= Math.min(a[0], b[0]) - 1e-7 &&
    p[0] <= Math.max(a[0], b[0]) + 1e-7 &&
    p[1] >= Math.min(a[1], b[1]) - 1e-7 &&
    p[1] <= Math.max(a[1], b[1]) + 1e-7
  );
}

export function segmentsIntersect(a1: Pt, a2: Pt, b1: Pt, b2: Pt): boolean {
  const o1 = orient2d(a1, a2, b1);
  const o2 = orient2d(a1, a2, b2);
  const o3 = orient2d(b1, b2, a1);
  const o4 = orient2d(b1, b2, a2);
  if (((o1 > 1e-7 && o2 < -1e-7) || (o1 < -1e-7 && o2 > 1e-7)) &&
      ((o3 > 1e-7 && o4 < -1e-7) || (o3 < -1e-7 && o4 > 1e-7))) {
    return true;
  }
  if (Math.abs(o1) <= 1e-7 && onSegment(a1, a2, b1)) return true;
  if (Math.abs(o2) <= 1e-7 && onSegment(a1, a2, b2)) return true;
  if (Math.abs(o3) <= 1e-7 && onSegment(b1, b2, a1)) return true;
  if (Math.abs(o4) <= 1e-7 && onSegment(b1, b2, a2)) return true;
  return false;
}

export function polygonsMinDistance(a: Pt[], b: Pt[]): number {
  const na = a.length;
  const nb = b.length;
  if (na < 3 || nb < 3) return Infinity;
  for (let i = 0; i < na; i++) {
    const a1 = a[i];
    const a2 = a[(i + 1) % na];
    for (let j = 0; j < nb; j++) {
      if (segmentsIntersect(a1, a2, b[j], b[(j + 1) % nb])) return 0;
    }
  }
  if (pointInPolygon(a[0][0], a[0][1], b) || pointInPolygon(b[0][0], b[0][1], a)) {
    return 0;
  }
  let minSq = Infinity;
  for (let i = 0; i < na; i++) {
    const p = a[i];
    for (let j = 0; j < nb; j++) {
      const b1 = b[j];
      const b2 = b[(j + 1) % nb];
      const dSq = pointToSegmentDistSq(p[0], p[1], b1[0], b1[1], b2[0], b2[1]);
      if (dSq < minSq) minSq = dSq;
    }
  }
  for (let j = 0; j < nb; j++) {
    const p = b[j];
    for (let i = 0; i < na; i++) {
      const a1 = a[i];
      const a2 = a[(i + 1) % na];
      const dSq = pointToSegmentDistSq(p[0], p[1], a1[0], a1[1], a2[0], a2[1]);
      if (dSq < minSq) minSq = dSq;
    }
  }
  return Math.sqrt(minSq);
}

function polygonCentroid(pts: Pt[]): Pt {
  if (!pts.length) return [0, 0];
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < pts.length; i++) {
    sx += pts[i][0];
    sy += pts[i][1];
  }
  return [sx / pts.length, sy / pts.length];
}

/**
 * Checks whether a polygon outline is valid for CNC nesting:
 * >= 3 vertices, positive non-zero area, and no self-intersecting non-adjacent edges.
 */
export function validatePolygonOutline(pts: Pt[]): { valid: boolean; reason?: string } {
  if (!Array.isArray(pts) || pts.length < 3) {
    return { valid: false, reason: "Polygon needs at least 3 vertices." };
  }
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) {
      return { valid: false, reason: "Polygon contains invalid coordinates." };
    }
    const next = pts[(i + 1) % pts.length];
    if (Math.hypot(next[0] - p[0], next[1] - p[1]) < 1e-3) {
      return { valid: false, reason: "Polygon has duplicate consecutive vertices." };
    }
  }
  if (polygonArea(pts) < 1) {
    return { valid: false, reason: "Polygon area is too small." };
  }
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a1 = pts[i];
    const a2 = pts[(i + 1) % n];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue; // adjacent wrap-around edges share vertex 0
      const b1 = pts[j];
      const b2 = pts[(j + 1) % n];
      if (segmentsIntersect(a1, a2, b1, b2)) {
        return { valid: false, reason: `Edges ${i + 1} and ${j + 1} cross over each other.` };
      }
    }
  }
  return { valid: true };
}

/**
 * Exact separation test between two polygons with required outward gap offset `minGap`.
 * Returns true iff the polygons do not overlap/cross/contain each other AND their
 * minimum Euclidean boundary distance is at least `minGap` (within tolerance).
 */
export function polygonsClear(
  a: Pt[],
  b: Pt[],
  minGap: number,
  boundsA?: Bounds2D,
  boundsB?: Bounds2D,
  tol = 0.01,
): boolean {
  const req = Math.max(0, minGap - tol);
  const ba = boundsA ?? polyBounds(a);
  const bb = boundsB ?? polyBounds(b);
  if (
    ba.maxX + req <= bb.minX ||
    bb.maxX + req <= ba.minX ||
    ba.maxY + req <= bb.minY ||
    bb.maxY + req <= ba.minY
  ) {
    return true;
  }
  const na = a.length;
  const nb = b.length;
  if (na < 3 || nb < 3) return true;

  for (let i = 0; i < na; i++) {
    const a1 = a[i];
    const a2 = a[(i + 1) % na];
    for (let j = 0; j < nb; j++) {
      if (segmentsIntersect(a1, a2, b[j], b[(j + 1) % nb])) return false;
    }
  }
  for (let i = 0; i < na; i++) {
    if (pointInPolygon(a[i][0], a[i][1], b)) return false;
  }
  for (let j = 0; j < nb; j++) {
    if (pointInPolygon(b[j][0], b[j][1], a)) return false;
  }
  const ca = polygonCentroid(a);
  if (pointInPolygon(ca[0], ca[1], b)) return false;
  const cb = polygonCentroid(b);
  if (pointInPolygon(cb[0], cb[1], a)) return false;

  if (req <= EPS) return true;
  const reqSq = req * req;
  for (let i = 0; i < na; i++) {
    const [px, py] = a[i];
    for (let j = 0; j < nb; j++) {
      const b1 = b[j];
      const b2 = b[(j + 1) % nb];
      if (pointToSegmentDistSq(px, py, b1[0], b1[1], b2[0], b2[1]) < reqSq) return false;
    }
  }
  for (let j = 0; j < nb; j++) {
    const [px, py] = b[j];
    for (let i = 0; i < na; i++) {
      const a1 = a[i];
      const a2 = a[(i + 1) % na];
      if (pointToSegmentDistSq(px, py, a1[0], a1[1], a2[0], a2[1]) < reqSq) return false;
    }
  }
  return true;
}

/**
 * Strict sheet-level polygon clearance & bounds gate used to roll back any
 * optimization pass that would ever allow two parts to cross or break margins.
 */
export function verifySheetsPolygonClear(
  sheets: Sheet[],
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  clr: number,
  tol = 0.02,
): boolean {
  for (let si = 0; si < sheets.length; si++) {
    const placed = sheets[si].placed;
    const cache = placed.map((pp) => buildCacheEntry(pp));
    for (let i = 0; i < cache.length; i++) {
      const ci = cache[i];
      if (
        ci.bounds.minX < minX - tol ||
        ci.bounds.minY < minY - tol ||
        ci.bounds.maxX > maxX + tol ||
        ci.bounds.maxY > maxY + tol
      ) {
        return false;
      }
      for (let j = i + 1; j < cache.length; j++) {
        const cj = cache[j];
        if (!polygonsClear(ci.poly, cj.poly, Math.max(0, clr), ci.bounds, cj.bounds, tol)) {
          return false;
        }
      }
    }
  }
  return true;
}

interface PlacedPolyCache {
  placed: PlacedPart;
  poly: Pt[];
  bounds: Bounds2D;
  isPoly: boolean;
}

function buildCacheEntry(placed: PlacedPart): PlacedPolyCache {
  const poly = placedPolyPoints(placed);
  return {
    placed,
    poly,
    bounds: polyBounds(poly),
    isPoly: isNonRectPolygonPart(placed.part),
  };
}

function candidateClearAt(
  localPoly: Pt[],
  localW: number,
  localH: number,
  candIsPoly: boolean,
  x: number,
  y: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  clr: number,
  existing: PlacedPolyCache[],
  tol = 0.01,
): boolean {
  if (x < minX - EPS || y < minY - EPS || x + localW > maxX + EPS || y + localH > maxY + EPS) {
    return false;
  }
  const candBounds: Bounds2D = { minX: x, minY: y, maxX: x + localW, maxY: y + localH };
  const req = Math.max(0, clr - tol);
  let candPoly: Pt[] | null = null;

  for (let i = 0; i < existing.length; i++) {
    const ex = existing[i];
    const eb = ex.bounds;
    if (
      candBounds.maxX + req <= eb.minX ||
      eb.maxX + req <= candBounds.minX ||
      candBounds.maxY + req <= eb.minY ||
      eb.maxY + req <= candBounds.minY
    ) {
      continue;
    }
    if (!candIsPoly && !ex.isPoly) {
      // Fast pure rect-rect overlap check with gap offset
      return false;
    }
    if (!candPoly) {
      candPoly = localPoly.map(([lx, ly]) => [x + lx, y + ly]);
    }
    if (!polygonsClear(candPoly, ex.poly, clr, candBounds, eb, tol)) {
      return false;
    }
  }
  return true;
}

function slideToFlush(
  localPoly: Pt[],
  localW: number,
  localH: number,
  candIsPoly: boolean,
  startX: number,
  startY: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  clr: number,
  existing: PlacedPolyCache[],
): Pt {
  let x = startX;
  let y = startY;
  const maxSpan = Math.max(maxX - minX, maxY - minY);
  const dirs: [number, number][] = [
    [-1, -1],
    [-1, 0],
    [0, -1],
    [-0.5, -1],
    [-1, -0.5],
  ];
  for (let pass = 0; pass < 2; pass++) {
    for (const [dx, dy] of dirs) {
      const len = Math.hypot(dx, dy);
      const ux = dx / len;
      const uy = dy / len;
      // Only slide if a small step moves closer to lower/left bounds
      let lo = 0;
      let hi = Math.min(
        maxSpan,
        ux < -1e-6 ? Math.max(0, (x - minX) / -ux) : Infinity,
        uy < -1e-6 ? Math.max(0, (y - minY) / -uy) : Infinity,
      );
      if (!Number.isFinite(hi) || hi <= 0.1) continue;
      // Find largest valid distance using coarse exponential probe then binary search
      let step = Math.min(hi, 1);
      let lastOk = 0;
      while (step <= hi + 1e-4) {
        const d = Math.min(hi, step);
        if (candidateClearAt(localPoly, localW, localH, candIsPoly, x + ux * d, y + uy * d, minX, minY, maxX, maxY, clr, existing, 0.005)) {
          lastOk = d;
          if (d >= hi - 1e-4) {
            lo = hi;
            hi = hi;
            break;
          }
          step *= 2;
        } else {
          lo = lastOk;
          hi = d;
          break;
        }
      }
      if (hi - lo > 0.05) {
        for (let iter = 0; iter < 10; iter++) {
          const mid = (lo + hi) / 2;
          if (candidateClearAt(localPoly, localW, localH, candIsPoly, x + ux * mid, y + uy * mid, minX, minY, maxX, maxY, clr, existing, 0.005)) {
            lo = mid;
          } else {
            hi = mid;
          }
        }
      }
      if (lo > 0.05) {
        x += ux * lo;
        y += uy * lo;
      }
    }
  }
  return [x, y];
}

function allowedRotationsForPart(part: Part, canRotate: boolean): RotDeg[] {
  if (!canRotate) return [0];
  if (isNonRectPolygonPart(part)) return [0, 90, 180, 270];
  return part.w === part.h ? [0] : [0, 90];
}

interface DiagEdge {
  p1: Pt;
  p2: Pt;
  dx: number;
  dy: number;
  len: number;
  ux: number;
  uy: number;
  /** Outward unit normal pointing outside the polygon. */
  nx: number;
  ny: number;
}

function extractDiagonalEdges(poly: Pt[]): DiagEdge[] {
  const n = poly.length;
  if (n < 3) return [];
  const sa = polygonSignedArea(poly);
  const sign = sa >= 0 ? 1 : -1;
  const out: DiagEdge[] = [];
  for (let i = 0; i < n; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % n];
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const len = Math.hypot(dx, dy);
    if (len < 20 || Math.abs(dx) <= 2 || Math.abs(dy) <= 2) continue;
    const ux = dx / len;
    const uy = dy / len;
    // Outward normal for CCW polygon (sa > 0) is (uy, -ux); flip for CW
    out.push({
      p1,
      p2,
      dx,
      dy,
      len,
      ux,
      uy,
      nx: uy * sign,
      ny: -ux * sign,
    });
  }
  return out;
}

function findBestPolyPlacement(
  part: Part,
  canRotate: boolean,
  existing: PlacedPolyCache[],
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  clr: number,
  curMaxX: number,
  curMaxY: number,
): { x: number; y: number; w: number; h: number; rotDeg: RotDeg; score: number } | null {
  const rots = allowedRotationsForPart(part, canRotate);
  const candIsPoly = isNonRectPolygonPart(part);
  let best: { x: number; y: number; w: number; h: number; rotDeg: RotDeg; score: number } | null = null;
  const maxPolyAnchors = 160;
  const maxRectAnchors = 90;
  const maxPairedAnchors = 80;

  for (const rotDeg of rots) {
    const rawLocal = partRotatedOutline(part, rotDeg);
    const localBounds = polyBounds(rawLocal);
    const localW = localBounds.maxX - localBounds.minX;
    const localH = localBounds.maxY - localHZeroFix(localBounds.minY);
    if (localW > maxX - minX + EPS || localH > maxY - minY + EPS) continue;
    // Normalize localPoly so its minX/minY sits at (0, 0) in candidate placement frame
    const shiftX = -localBounds.minX;
    const shiftY = -localBounds.minY;
    const localPoly: Pt[] = rawLocal.map(([lx, ly]) => [lx + shiftX, ly + shiftY]);
    const validMaxX = maxX - localW;
    const validMaxY = maxY - localH;

    // Separate protected angled-pair anchors and polygon interlocking anchors from standard rect/sheet anchors
    // so capping on large mixed sheets never drops face-to-face diagonal pairs or concave-void candidates.
    const pairedAnchors: Pt[] = [];
    const polyAnchors: Pt[] = [];
    const rectAnchors: Pt[] = [];
    const candDiagEdges = candIsPoly ? extractDiagonalEdges(localPoly) : [];
    const seen = new Set<string>();
    const pushTo = (target: Pt[], ax: number, ay: number) => {
      if (!Number.isFinite(ax) || !Number.isFinite(ay)) return;
      const cx = Math.max(minX, Math.min(validMaxX, ax));
      const cy = Math.max(minY, Math.min(validMaxY, ay));
      const key = `${Math.round(cx * 2)},${Math.round(cy * 2)}`;
      if (seen.has(key)) return;
      seen.add(key);
      target.push([cx, cy]);
    };
    const pushAnchor = (ax: number, ay: number) => pushTo(rectAnchors, ax, ay);
    const pushPolyAnchor = (ax: number, ay: number) => pushTo(polyAnchors, ax, ay);
    const pushPairedAnchor = (ax: number, ay: number) => pushTo(pairedAnchors, ax, ay);

    // 1. Sheet corners
    pushAnchor(minX, minY);
    pushAnchor(validMaxX, minY);
    pushAnchor(minX, validMaxY);

    // 2. Adjacent AABB contacts + protected polygon edge/vertex/void contacts
    const largeSheet = existing.length > 35;
    for (let ei = 0; ei < existing.length; ei++) {
      const ex = existing[ei];
      const eb = ex.bounds;
      pushAnchor(eb.maxX + clr, eb.minY);
      pushAnchor(eb.maxX + clr, minY);
      pushAnchor(eb.minX, eb.maxY + clr);
      pushAnchor(minX, eb.maxY + clr);
      pushAnchor(eb.minX - localW - clr, eb.minY);
      pushAnchor(eb.minX, eb.minY - localH - clr);
      pushAnchor(eb.maxX - localW, eb.maxY + clr);
      pushAnchor(eb.maxX + clr, eb.maxY - localH);

      if (ex.isPoly || (candIsPoly && !largeSheet)) {
        const ep = ex.poly;
        // 2a. Align candidate vertices against existing polygon vertices with clr offsets
        if (ex.isPoly) {
          for (let vi = 0; vi < ep.length; vi++) {
            const [vx, vy] = ep[vi];
            pushPolyAnchor(vx + clr, vy + clr);
            pushPolyAnchor(vx + clr, vy - localH - clr);
            pushPolyAnchor(vx - localW - clr, vy + clr);
            pushPolyAnchor(vx - localW - clr, vy - localH - clr);
            pushPolyAnchor(vx + clr, vy);
            pushPolyAnchor(vx, vy + clr);
            pushPolyAnchor(vx - localW - clr, vy);
            pushPolyAnchor(vx, vy - localH - clr);
          }
          // 2b. Edge-normal offsets for angled/triangular/chamfered interlocking
          const tSteps = largeSheet ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1];
          for (let si = 0; si < ep.length; si++) {
            const [x1, y1] = ep[si];
            const [x2, y2] = ep[(si + 1) % ep.length];
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = Math.hypot(dx, dy);
            if (len < 1) continue;
            const nx = dy / len;
            const ny = -dx / len;
            for (const sign of [1, -1]) {
              const ox = nx * clr * sign;
              const oy = ny * clr * sign;
              for (const t of tSteps) {
                const px = x1 + dx * t + ox;
                const py = y1 + dy * t + oy;
                pushPolyAnchor(px, py);
                pushPolyAnchor(px - localW, py);
                pushPolyAnchor(px, py - localH);
                pushPolyAnchor(px - localW, py - localH);
              }
            }
          }
          // 2c. Coarse grid strictly inside existing polygon's bounding-box void
          const stepX = Math.max(24, Math.min(largeSheet ? 100 : 80, localW * 0.45));
          const stepY = Math.max(24, Math.min(largeSheet ? 100 : 80, localH * 0.45));
          if (eb.maxX - eb.minX > localW * 0.25 && eb.maxY - eb.minY > localH * 0.25) {
            for (let gx = eb.minX; gx <= eb.maxX - localW + stepX * 0.2; gx += stepX) {
              for (let gy = eb.minY; gy <= eb.maxY - localH + stepY * 0.2; gy += stepY) {
                pushPolyAnchor(gx, gy);
              }
            }
          }
        }
        // 2d. Match candidate polygon vertices against existing AABB corners (for placing triangle into corner void)
        if (candIsPoly && (ex.isPoly || !largeSheet)) {
          if (ex.isPoly && candDiagEdges.length > 0) {
            // Angled front-to-front parallel pairing (180° / complementary orthogonal orientations)
            const exDiagEdges = extractDiagonalEdges(ex.poly);
            for (const ec of candDiagEdges) {
              for (const ee of exDiagEdges) {
                // Parallel & facing each other (outward normals oppose: dot < -0.92, sin < 0.08)
                const cross = Math.abs(ec.ux * ee.uy - ec.uy * ee.ux);
                const normalDot = ec.nx * ee.nx + ec.ny * ee.ny;
                if (cross > 0.08 || normalDot > -0.92) continue;
                const cMidX = (ec.p1[0] + ec.p2[0]) / 2;
                const cMidY = (ec.p1[1] + ec.p2[1]) / 2;
                const eMidX = (ee.p1[0] + ee.p2[0]) / 2;
                const eMidY = (ee.p1[1] + ee.p2[1]) / 2;
                const gapOffsetX = ee.nx * (clr + 0.05);
                const gapOffsetY = ee.ny * (clr + 0.05);
                // Exact midpoint-to-midpoint facing pair
                pushPairedAnchor(eMidX + gapOffsetX - cMidX, eMidY + gapOffsetY - cMidY);
                // Endpoint-to-endpoint alignments along the shared diagonal direction
                pushPairedAnchor(ee.p1[0] + gapOffsetX - ec.p1[0], ee.p1[1] + gapOffsetY - ec.p1[1]);
                pushPairedAnchor(ee.p1[0] + gapOffsetX - ec.p2[0], ee.p1[1] + gapOffsetY - ec.p2[1]);
                pushPairedAnchor(ee.p2[0] + gapOffsetX - ec.p1[0], ee.p2[1] + gapOffsetY - ec.p1[1]);
                pushPairedAnchor(ee.p2[0] + gapOffsetX - ec.p2[0], ee.p2[1] + gapOffsetY - ec.p2[1]);
                // Slight tangential slides along the diagonal to nest snugly against adjacent walls
                for (const slideFrac of [-0.25, 0.25, -0.5, 0.5]) {
                  const sd = slideFrac * Math.min(ec.len, ee.len);
                  pushPairedAnchor(
                    eMidX + ee.ux * sd + gapOffsetX - cMidX,
                    eMidY + ee.uy * sd + gapOffsetY - cMidY,
                  );
                }
              }
            }
          }
          for (let ci = 0; ci < localPoly.length; ci++) {
            const [cx, cy] = localPoly[ci];
            pushPolyAnchor(eb.maxX + clr - cx, eb.minY - cy);
            pushPolyAnchor(eb.minX - clr - cx, eb.minY - cy);
            pushPolyAnchor(eb.minX - cx, eb.maxY + clr - cy);
            pushPolyAnchor(eb.minX - cx, eb.minY - clr - cy);
            // Diagonal edge-to-vertex exact touch (two complementary triangles!)
            if (ex.isPoly) {
              for (let si = 0; si < ep.length; si++) {
                const [x1, y1] = ep[si];
                const [x2, y2] = ep[(si + 1) % ep.length];
                const dx = x2 - x1;
                const dy = y2 - y1;
                const len = Math.hypot(dx, dy);
                if (len < 1) continue;
                const isDiag = Math.abs(dx) > 1 && Math.abs(dy) > 1;
                if (!isDiag) continue;
                const nx = dy / len;
                const ny = -dx / len;
                for (const sign of [1, -1]) {
                  for (const t of [0, 0.5, 1]) {
                    const px = x1 + dx * t + nx * clr * sign;
                    const py = y1 + dy * t + ny * clr * sign;
                    pushPolyAnchor(px - cx, py - cy);
                  }
                }
              }
            }
          }
        }
      }
    }

    if (pairedAnchors.length > maxPairedAnchors) {
      pairedAnchors.sort((a, b) => (a[1] + a[0] * 0.6) - (b[1] + b[0] * 0.6));
      pairedAnchors.length = maxPairedAnchors;
    }
    if (polyAnchors.length > maxPolyAnchors) {
      polyAnchors.sort((a, b) => (a[1] + a[0] * 0.6) - (b[1] + b[0] * 0.6));
      polyAnchors.length = maxPolyAnchors;
    }
    if (rectAnchors.length > maxRectAnchors) {
      rectAnchors.sort((a, b) => (a[1] + a[0] * 0.6) - (b[1] + b[0] * 0.6));
      rectAnchors.length = maxRectAnchors;
    }
    const anchors = [...pairedAnchors, ...polyAnchors, ...rectAnchors];

    for (let ai = 0; ai < anchors.length; ai++) {
      const [ax, ay] = anchors[ai];
      if (!candidateClearAt(localPoly, localW, localH, candIsPoly, ax, ay, minX, minY, maxX, maxY, clr, existing, 0.005)) {
        continue;
      }
      const [sx, sy] = slideToFlush(localPoly, localW, localH, candIsPoly, ax, ay, minX, minY, maxX, maxY, clr, existing);
      const nextMaxX = Math.max(curMaxX, sx + localW);
      const nextMaxY = Math.max(curMaxY, sy + localH);
      const bboxArea = (nextMaxX - minX) * (nextMaxY - minY);
      // Small bonus for tucking inside an existing polygon's AABB void + angled front-to-front pairing
      let inVoidBonus = 0;
      let pairBonus = 0;
      for (let ei = 0; ei < existing.length; ei++) {
        const eb = existing[ei].bounds;
        const ox = Math.min(sx + localW, eb.maxX) - Math.max(sx, eb.minX);
        const oy = Math.min(sy + localH, eb.maxY) - Math.max(sy, eb.minY);
        if (ox > 1 && oy > 1) inVoidBonus += ox * oy * 0.05;
        if (candDiagEdges.length > 0 && existing[ei].isPoly) {
          const exDiag = extractDiagonalEdges(existing[ei].poly);
          for (const ec of candDiagEdges) {
            const cMidX = sx + (ec.p1[0] + ec.p2[0]) / 2;
            const cMidY = sy + (ec.p1[1] + ec.p2[1]) / 2;
            for (const ee of exDiag) {
              const cross = Math.abs(ec.ux * ee.uy - ec.uy * ee.ux);
              const nDot = ec.nx * ee.nx + ec.ny * ee.ny;
              if (cross > 0.08 || nDot > -0.92) continue;
              const d = Math.sqrt(pointToSegmentDistSq(cMidX, cMidY, ee.p1[0], ee.p1[1], ee.p2[0], ee.p2[1]));
              if (d <= clr + 10) {
                pairBonus += Math.min(ec.len, ee.len) * 140;
              }
            }
          }
        }
      }
      const score = bboxArea * 2 + (sy + localH * 0.5) * 40 + (sx + localW * 0.5) * 18 - inVoidBonus - pairBonus;
      if (!best || score < best.score) {
        const dims = rotatedDims(part.w, part.h, rotDeg);
        best = { x: sx + shiftX, y: sy + shiftY, w: dims.w, h: dims.h, rotDeg, score };
      }
    }
  }
  return best;
}

function localHZeroFix(v: number): number {
  return v;
}

function sheetClusterBounds(entries: PlacedPolyCache[]): { maxX: number; maxY: number } {
  let maxX = 0;
  let maxY = 0;
  for (const e of entries) {
    if (e.bounds.maxX > maxX) maxX = e.bounds.maxX;
    if (e.bounds.maxY > maxY) maxY = e.bounds.maxY;
  }
  return { maxX, maxY };
}

function sheetBBoxArea(sheet: Sheet): number {
  if (!sheet.placed.length) return 0;
  const b = realSheetBounds(sheet);
  return Math.max(0, b.maxX - b.minX) * Math.max(0, b.maxY - b.minY);
}

function tryRoundPolyPlacement(
  base: PlacedPart,
  fit: { x: number; y: number; w: number; h: number; rotDeg: RotDeg },
  existing: PlacedPolyCache[],
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  clr: number,
): { placed: PlacedPart; entry: PlacedPolyCache } | null {
  const rx = Math.round(fit.x * 100) / 100;
  const ry = Math.round(fit.y * 100) / 100;
  const cx = Math.ceil(fit.x * 100) / 100;
  const cy = Math.ceil(fit.y * 100) / 100;
  const fx = Math.floor(fit.x * 100) / 100;
  const fy = Math.floor(fit.y * 100) / 100;
  const candidates: Array<[number, number]> = [
    [rx, ry],
    [cx, ry],
    [rx, cy],
    [cx, cy],
    [fx, ry],
    [rx, fy],
    [fx, fy],
  ];
  const seen = new Set<string>();
  for (const [tx, ty] of candidates) {
    const key = `${tx},${ty}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const placed: PlacedPart = {
      ...base,
      x: tx,
      y: ty,
      w: fit.w,
      h: fit.h,
      rotated: fit.rotDeg === 90 || fit.rotDeg === 270,
      rotDeg: fit.rotDeg,
    };
    const entry = buildCacheEntry(placed);
    const ok =
      entry.bounds.minX >= minX - EPS &&
      entry.bounds.minY >= minY - EPS &&
      entry.bounds.maxX <= maxX + EPS &&
      entry.bounds.maxY <= maxY + EPS &&
      existing.every((ex) => polygonsClear(entry.poly, ex.poly, clr, entry.bounds, ex.bounds, 0.001));
    if (ok) return { placed, entry };
  }
  return null;
}

/**
 * Post-pass on already-packed sheets (in real physical stock coordinates relative
 * to baseMargin): attempts to pull parts from later sheets into real polygon voids
 * on earlier sheets (checking exact polygon clearance + gap offset).
 * Never increases sheet count; drops empty trailing sheets!
 */
export function compactSheetsWithPolygonInterlock(
  sheets: Sheet[],
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  clr: number,
  allowRot: boolean,
  canRotatePart: (part: Part) => boolean,
): { sheets: Sheet[]; changed: boolean } {
  const hasAnyPoly = sheets.some((s) => s.placed.some((p) => isNonRectPolygonPart(p.part)));
  if (!hasAnyPoly || sheets.length < 2) return { sheets, changed: false };

  const cloned: Sheet[] = sheets.map((s) => ({
    ...s,
    placed: s.placed.map((p) => ({ ...p })),
    offcuts: s.offcuts.map((o) => ({ ...o })),
  }));

  const caches = cloned.map((s) => s.placed.map((p) => buildCacheEntry(p)));
  let changed = false;

  for (let srcIdx = cloned.length - 1; srcIdx >= 1; srcIdx--) {
    const src = cloned[srcIdx];
    const srcCache = caches[srcIdx];
    // Try moving smallest parts first, then larger polygons, into earlier sheets
    const indices = src.placed.map((_, i) => i).sort((a, b) => partRealArea(src.placed[b].part) - partRealArea(src.placed[a].part));
    const moved = new Set<number>();

    for (const pi of indices) {
      const pp = src.placed[pi];
      const canRot = allowRot && canRotatePart(pp.part);
      for (let dstIdx = 0; dstIdx < srcIdx; dstIdx++) {
        const dstCache = caches[dstIdx];
        const { maxX: curMaxX, maxY: curMaxY } = sheetClusterBounds(dstCache);
        const fit = findBestPolyPlacement(pp.part, canRot, dstCache, minX, minY, maxX, maxY, clr, curMaxX, curMaxY);
        if (fit) {
          // Re-verify exact safety after 0.01mm rounding (trying adjacent 0.01mm grid points if needed).
          const rounded = tryRoundPolyPlacement(pp, fit, dstCache, minX, minY, maxX, maxY, clr);
          if (rounded) {
            cloned[dstIdx].placed.push(rounded.placed);
            dstCache.push(rounded.entry);
            moved.add(pi);
            changed = true;
            break;
          }
        }
      }
    }

    if (moved.size > 0) {
      src.placed = src.placed.filter((_, i) => !moved.has(i));
      caches[srcIdx] = srcCache.filter((_, i) => !moved.has(i));
    }
  }

  const nonEmpty = cloned.filter((s) => s.placed.length > 0);
  if (changed) {
    nonEmpty.forEach((s, idx) => {
      s.index = idx;
      s.usedArea = s.placed.reduce((sum, p) => sum + partRealArea(p.part), 0);
    });
  }
  return { sheets: nonEmpty, changed };
}

/**
 * Full polygon-first constructive packer: packs all parts from scratch into
 * sheets using exact polygon contours + gap offset + 0/90/180/270 rotations.
 * Runs for all part counts whenever a group contains any true non-rectangular part.
 */
export function repackGroupWithPolygons(
  existingSheets: Sheet[],
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  clr: number,
  allowRot: boolean,
  canRotatePart: (part: Part) => boolean,
  options?: { allowExtraSheetsIfInvalid?: boolean; timeBudgetMs?: number },
): Sheet[] | null {
  const allPlaced = existingSheets.flatMap((s) => s.placed);
  if (allPlaced.length === 0) return null;
  if (!allPlaced.some((p) => isNonRectPolygonPart(p.part))) return null;

  const sample = existingSheets[0];
  const strategies: ((a: PlacedPart, b: PlacedPart) => number)[] = [
    // Diagonal/angled polygons first (largest real area), so matching corner tops/bottoms/shelves pair front-to-front
    (a, b) => {
      const da = isNonRectPolygonPart(a.part) && extractDiagonalEdges(partBaseOutline(a.part)).length > 0 ? 1 : 0;
      const db = isNonRectPolygonPart(b.part) && extractDiagonalEdges(partBaseOutline(b.part)).length > 0 ? 1 : 0;
      return db - da ||
        Number(isNonRectPolygonPart(b.part)) - Number(isNonRectPolygonPart(a.part)) ||
        partRealArea(b.part) - partRealArea(a.part);
    },
    // Pure real area descending
    (a, b) => partRealArea(b.part) - partRealArea(a.part),
    // True non-rectangular polygons first (real area desc, then bbox max side desc)
    (a, b) =>
      Number(isNonRectPolygonPart(b.part)) - Number(isNonRectPolygonPart(a.part)) ||
      Math.max(b.part.w, b.part.h) - Math.max(a.part.w, a.part.h) ||
      partRealArea(b.part) - partRealArea(a.part),
  ];

  const baseBBox = existingSheets.reduce((sum, s) => sum + sheetBBoxArea(s), 0);
  const maxAllowedSheets = options?.allowExtraSheetsIfInvalid
    ? existingSheets.length + 2
    : existingSheets.length;
  const deadline = Date.now() + (options?.timeBudgetMs ?? 2500);
  let bestSheets: Sheet[] | null = null;
  let bestCount = maxAllowedSheets;
  let bestBBox = baseBBox;

  for (let stratIdx = 0; stratIdx < strategies.length; stratIdx++) {
    // Always run strategy 0 (non-rect polygons first); run strategy 1 if within time budget
    if (stratIdx > 0 && Date.now() > deadline) break;
    const sorter = strategies[stratIdx];
    const ordered = [...allPlaced].sort(sorter);
    const openSheets: { sheet: Sheet; cache: PlacedPolyCache[] }[] = [];
    let failed = false;

    for (const orig of ordered) {
      if (stratIdx > 0 && Date.now() > deadline) {
        failed = true;
        break;
      }
      const canRot = allowRot && canRotatePart(orig.part);
      let placedOk = false;
      for (const os of openSheets) {
        const { maxX: curMaxX, maxY: curMaxY } = sheetClusterBounds(os.cache);
        const fit = findBestPolyPlacement(orig.part, canRot, os.cache, minX, minY, maxX, maxY, clr, curMaxX, curMaxY);
        if (!fit) continue;
        const rounded = tryRoundPolyPlacement(orig, fit, os.cache, minX, minY, maxX, maxY, clr);
        if (rounded) {
          os.sheet.placed.push(rounded.placed);
          os.cache.push(rounded.entry);
          placedOk = true;
          break;
        }
      }
      if (!placedOk) {
        if (openSheets.length >= bestCount) {
          failed = true;
          break;
        }
        const newSheet: Sheet = {
          index: openSheets.length,
          key: sample.key,
          material: sample.material,
          matId: sample.matId,
          sheetW: sample.sheetW,
          sheetH: sample.sheetH,
          thickness: sample.thickness,
          strategy: sample.strategy,
          placed: [],
          offcuts: [],
          usedArea: 0,
          util: 0,
        };
        const cache: PlacedPolyCache[] = [];
        const fit = findBestPolyPlacement(orig.part, canRot, cache, minX, minY, maxX, maxY, clr, minX, minY);
        if (!fit) {
          failed = true;
          break;
        }
        const pp: PlacedPart = {
          ...orig,
          x: Math.round(fit.x * 100) / 100,
          y: Math.round(fit.y * 100) / 100,
          w: fit.w,
          h: fit.h,
          rotated: fit.rotDeg === 90 || fit.rotDeg === 270,
          rotDeg: fit.rotDeg,
        };
        const entry = buildCacheEntry(pp);
        newSheet.placed.push(pp);
        cache.push(entry);
        openSheets.push({ sheet: newSheet, cache });
      }
    }

    if (failed) continue;
    const candSheets = openSheets.map((o, idx) => {
      o.sheet.index = idx;
      o.sheet.usedArea = o.sheet.placed.reduce((sum, p) => sum + partRealArea(p.part), 0);
      return o.sheet;
    });
    const candBBox = candSheets.reduce((sum, s) => sum + sheetBBoxArea(s), 0);
    const acceptInvalidOverride = Boolean(options?.allowExtraSheetsIfInvalid && !bestSheets);
    if (
      acceptInvalidOverride ||
      candSheets.length < bestCount ||
      (candSheets.length === bestCount && candBBox < bestBBox - 10)
    ) {
      bestSheets = candSheets;
      bestCount = candSheets.length;
      bestBBox = candBBox;
    }
  }

  return bestSheets;
}
