export interface ViewBoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SvgZoomState {
  zoom: number;
  /** Pan offset in base SVG coordinate units (positive shifts camera right/down). */
  panX: number;
  panY: number;
}

export const SVG_ZOOM_MIN = 0.5;
export const SVG_ZOOM_MAX = 8;
export const DEFAULT_SVG_ZOOM: SvgZoomState = { zoom: 1, panX: 0, panY: 0 };

/** Compute the active vector viewBox from base drawing dimensions and zoom/pan state. */
export function computeZoomedViewBox(baseW: number, baseH: number, state: SvgZoomState): ViewBoxRect {
  const safeBaseW = Math.max(1, baseW);
  const safeBaseH = Math.max(1, baseH);
  const zoom = Math.min(SVG_ZOOM_MAX, Math.max(SVG_ZOOM_MIN, state.zoom || 1));
  const w = safeBaseW / zoom;
  const h = safeBaseH / zoom;
  const x = (safeBaseW - w) / 2 + state.panX;
  const y = (safeBaseH - h) / 2 + state.panY;
  return { x, y, w, h };
}

/**
 * Compute exact screen-px ↔ SVG-unit mapping for an <svg> with preserveAspectRatio="xMidYMid meet".
 * Ensures cursor-anchored zoom, panning, and drag-and-drop hit tests stay razor-accurate at any zoom.
 */
export function getMeetMapping(
  rect: { left: number; top: number; width: number; height: number },
  vb: ViewBoxRect,
): { offsetX: number; offsetY: number; unitsPerPx: number } {
  const rw = Math.max(1, rect.width);
  const rh = Math.max(1, rect.height);
  const scalePxPerUnit = Math.min(rw / Math.max(1e-6, vb.w), rh / Math.max(1e-6, vb.h));
  const renderedW = vb.w * scalePxPerUnit;
  const renderedH = vb.h * scalePxPerUnit;
  return {
    offsetX: rect.left + (rw - renderedW) / 2,
    offsetY: rect.top + (rh - renderedH) / 2,
    unitsPerPx: 1 / Math.max(1e-6, scalePxPerUnit),
  };
}

export function clientToSvgPoint(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  vb: ViewBoxRect,
): { x: number; y: number } {
  const m = getMeetMapping(rect, vb);
  return {
    x: vb.x + (clientX - m.offsetX) * m.unitsPerPx,
    y: vb.y + (clientY - m.offsetY) * m.unitsPerPx,
  };
}

/** Zoom around a specific client coordinate so the SVG point under the cursor stays stationary. */
export function zoomSvgAtClientPoint(
  prev: SvgZoomState,
  factor: number,
  baseW: number,
  baseH: number,
  rect?: { left: number; top: number; width: number; height: number } | null,
  clientX?: number,
  clientY?: number,
): SvgZoomState {
  const nextZoom = Math.min(SVG_ZOOM_MAX, Math.max(SVG_ZOOM_MIN, Math.round(prev.zoom * factor * 1000) / 1000));
  if (nextZoom === prev.zoom) return prev;

  const prevVb = computeZoomedViewBox(baseW, baseH, prev);
  if (!rect || clientX === undefined || clientY === undefined) {
    return { zoom: nextZoom, panX: prev.panX, panY: prev.panY };
  }

  const anchor = clientToSvgPoint(clientX, clientY, rect, prevVb);
  const fracX = (anchor.x - prevVb.x) / Math.max(1e-6, prevVb.w);
  const fracY = (anchor.y - prevVb.y) / Math.max(1e-6, prevVb.h);

  const nextW = Math.max(1, baseW) / nextZoom;
  const nextH = Math.max(1, baseH) / nextZoom;
  const nextX = anchor.x - fracX * nextW;
  const nextY = anchor.y - fracY * nextH;

  return {
    zoom: nextZoom,
    panX: nextX - (baseW - nextW) / 2,
    panY: nextY - (baseH - nextH) / 2,
  };
}

export function extractSvgBaseViewBox(svgMarkup: string): { w: number; h: number } {
  const m = svgMarkup.match(/viewBox\s*=\s*["']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  if (!m) return { w: 800, h: 600 };
  const w = Number(m[1]);
  const h = Number(m[2]);
  return {
    w: Number.isFinite(w) && w > 0 ? w : 800,
    h: Number.isFinite(h) && h > 0 ? h : 600,
  };
}

/**
 * Rewrite only the root <svg> tag's viewBox and sizing for interactive native vector zoom.
 * Never mutates exported or printed SVG strings.
 */
export function rewriteSvgViewBox(svgMarkup: string, vb: ViewBoxRect): string {
  const vbStr = `${vb.x.toFixed(2)} ${vb.y.toFixed(2)} ${vb.w.toFixed(2)} ${vb.h.toFixed(2)}`;
  return svgMarkup.replace(/<svg\b([^>]*)>/i, (_full, rawAttrs: string) => {
    let attrs = rawAttrs
      .replace(/\s+viewBox\s*=\s*["'][^"']*["']/gi, "")
      .replace(/\s+width\s*=\s*["'][^"']*["']/gi, "")
      .replace(/\s+height\s*=\s*["'][^"']*["']/gi, "")
      .replace(/\s+preserveAspectRatio\s*=\s*["'][^"']*["']/gi, "")
      .replace(/\s+style\s*=\s*["'][^"']*["']/gi, "");
    return `<svg${attrs} width="100%" height="100%" viewBox="${vbStr}" preserveAspectRatio="xMidYMid meet" style="display:block;width:100%;height:100%;">`;
  });
}

export interface ClearGapSegment {
  /** Bottom boundary of this clear opening (mm from section bottom). */
  fromMm: number;
  /** Top boundary of this clear opening (mm from section bottom). */
  toMm: number;
  /** Net usable clear height in mm. */
  gapMm: number;
}

/**
 * Compute clear vertical inner gaps inside a cabinet section after deducting
 * bottom and top panel thicknesses plus optional shelf board thicknesses.
 */
export function computeSectionClearGaps(
  sectionH: number,
  bottomDeductMm: number,
  topDeductMm: number,
  shelfCount: number,
  shelfThkMm: number,
  shelfCentersMm?: number[],
): { clearTotalMm: number; segments: ClearGapSegment[] } {
  const bot = Math.max(0, bottomDeductMm);
  const topLimit = Math.max(bot, sectionH - Math.max(0, topDeductMm));
  const clearTotalMm = Math.max(0, topLimit - bot);
  const explicitCenters =
    shelfCentersMm && shelfCentersMm.length > 0
      ? [...shelfCentersMm].filter((y) => Number.isFinite(y)).sort((a, b) => a - b)
      : null;
  const n = explicitCenters ? explicitCenters.length : Math.max(0, Math.round(shelfCount));

  if (n === 0 || clearTotalMm <= 0) {
    return {
      clearTotalMm,
      segments: clearTotalMm > 0 ? [{ fromMm: bot, toMm: topLimit, gapMm: Math.round(clearTotalMm) }] : [],
    };
  }

  const thk = Math.max(0, shelfThkMm);
  const segments: ClearGapSegment[] = [];
  let prev = bot;
  for (let i = 0; i < n; i++) {
    const center = explicitCenters ? explicitCenters[i] : (sectionH * (i + 1)) / (n + 1);
    const shelfBot = Math.min(topLimit, Math.max(prev, center - thk / 2));
    const gap = Math.round(shelfBot - prev);
    if (gap > 0) segments.push({ fromMm: prev, toMm: shelfBot, gapMm: gap });
    prev = Math.min(topLimit, Math.max(prev, center + thk / 2));
  }
  const lastGap = Math.round(topLimit - prev);
  if (lastGap > 0) segments.push({ fromMm: prev, toMm: topLimit, gapMm: lastGap });
  return { clearTotalMm, segments };
}
