// tests/svgZoom.regression.test.ts
import assert from "node:assert/strict";

// src/lib/svgZoom.ts
var SVG_ZOOM_MIN = 0.5;
var SVG_ZOOM_MAX = 8;
var DEFAULT_SVG_ZOOM = { zoom: 1, panX: 0, panY: 0 };
function computeZoomedViewBox(baseW, baseH, state) {
  const safeBaseW = Math.max(1, baseW);
  const safeBaseH = Math.max(1, baseH);
  const zoom = Math.min(SVG_ZOOM_MAX, Math.max(SVG_ZOOM_MIN, state.zoom || 1));
  const w = safeBaseW / zoom;
  const h = safeBaseH / zoom;
  const x = (safeBaseW - w) / 2 + state.panX;
  const y = (safeBaseH - h) / 2 + state.panY;
  return { x, y, w, h };
}
function getMeetMapping(rect2, vb) {
  const rw = Math.max(1, rect2.width);
  const rh = Math.max(1, rect2.height);
  const scalePxPerUnit = Math.min(rw / Math.max(1e-6, vb.w), rh / Math.max(1e-6, vb.h));
  const renderedW = vb.w * scalePxPerUnit;
  const renderedH = vb.h * scalePxPerUnit;
  return {
    offsetX: rect2.left + (rw - renderedW) / 2,
    offsetY: rect2.top + (rh - renderedH) / 2,
    unitsPerPx: 1 / Math.max(1e-6, scalePxPerUnit)
  };
}
function clientToSvgPoint(clientX2, clientY2, rect2, vb) {
  const m = getMeetMapping(rect2, vb);
  return {
    x: vb.x + (clientX2 - m.offsetX) * m.unitsPerPx,
    y: vb.y + (clientY2 - m.offsetY) * m.unitsPerPx
  };
}
function zoomSvgAtClientPoint(prev, factor, baseW, baseH, rect2, clientX2, clientY2) {
  const nextZoom = Math.min(SVG_ZOOM_MAX, Math.max(SVG_ZOOM_MIN, Math.round(prev.zoom * factor * 1e3) / 1e3));
  if (nextZoom === prev.zoom) return prev;
  const prevVb = computeZoomedViewBox(baseW, baseH, prev);
  if (!rect2 || clientX2 === void 0 || clientY2 === void 0) {
    return { zoom: nextZoom, panX: prev.panX, panY: prev.panY };
  }
  const anchor = clientToSvgPoint(clientX2, clientY2, rect2, prevVb);
  const fracX = (anchor.x - prevVb.x) / Math.max(1e-6, prevVb.w);
  const fracY = (anchor.y - prevVb.y) / Math.max(1e-6, prevVb.h);
  const nextW = Math.max(1, baseW) / nextZoom;
  const nextH = Math.max(1, baseH) / nextZoom;
  const nextX = anchor.x - fracX * nextW;
  const nextY = anchor.y - fracY * nextH;
  return {
    zoom: nextZoom,
    panX: nextX - (baseW - nextW) / 2,
    panY: nextY - (baseH - nextH) / 2
  };
}
function extractSvgBaseViewBox(svgMarkup) {
  const m = svgMarkup.match(/viewBox\s*=\s*["']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  if (!m) return { w: 800, h: 600 };
  const w = Number(m[1]);
  const h = Number(m[2]);
  return {
    w: Number.isFinite(w) && w > 0 ? w : 800,
    h: Number.isFinite(h) && h > 0 ? h : 600
  };
}
function rewriteSvgViewBox(svgMarkup, vb) {
  const vbStr = `${vb.x.toFixed(2)} ${vb.y.toFixed(2)} ${vb.w.toFixed(2)} ${vb.h.toFixed(2)}`;
  return svgMarkup.replace(/<svg\b([^>]*)>/i, (_full, rawAttrs) => {
    let attrs = rawAttrs.replace(/\s+viewBox\s*=\s*["'][^"']*["']/gi, "").replace(/\s+width\s*=\s*["'][^"']*["']/gi, "").replace(/\s+height\s*=\s*["'][^"']*["']/gi, "").replace(/\s+preserveAspectRatio\s*=\s*["'][^"']*["']/gi, "").replace(/\s+style\s*=\s*["'][^"']*["']/gi, "");
    return `<svg${attrs} width="100%" height="100%" viewBox="${vbStr}" preserveAspectRatio="xMidYMid meet" style="display:block;width:100%;height:100%;">`;
  });
}
function computeSectionClearGaps(sectionH, bottomDeductMm, topDeductMm, shelfCount, shelfThkMm) {
  const bot = Math.max(0, bottomDeductMm);
  const topLimit = Math.max(bot, sectionH - Math.max(0, topDeductMm));
  const clearTotalMm = Math.max(0, topLimit - bot);
  const n = Math.max(0, Math.round(shelfCount));
  if (n === 0 || clearTotalMm <= 0) {
    return {
      clearTotalMm,
      segments: clearTotalMm > 0 ? [{ fromMm: bot, toMm: topLimit, gapMm: Math.round(clearTotalMm) }] : []
    };
  }
  const thk = Math.max(0, shelfThkMm);
  const segments = [];
  let prev = bot;
  for (let i = 0; i < n; i++) {
    const center = sectionH * (i + 1) / (n + 1);
    const shelfBot = Math.min(topLimit, Math.max(prev, center - thk / 2));
    const gap = Math.round(shelfBot - prev);
    if (gap > 0) segments.push({ fromMm: prev, toMm: shelfBot, gapMm: gap });
    prev = Math.min(topLimit, Math.max(prev, center + thk / 2));
  }
  const lastGap = Math.round(topLimit - prev);
  if (lastGap > 0) segments.push({ fromMm: prev, toMm: topLimit, gapMm: lastGap });
  return { clearTotalMm, segments };
}

// tests/svgZoom.regression.test.ts
var vb1 = computeZoomedViewBox(1200, 800, DEFAULT_SVG_ZOOM);
assert.deepEqual(vb1, { x: 0, y: 0, w: 1200, h: 800 });
var rect = { left: 100, top: 50, width: 600, height: 400 };
var clientX = 460;
var clientY = 210;
var before = clientToSvgPoint(clientX, clientY, rect, vb1);
var zoomed = zoomSvgAtClientPoint(DEFAULT_SVG_ZOOM, 2.5, 1200, 800, rect, clientX, clientY);
assert.equal(zoomed.zoom, 2.5);
var vb2 = computeZoomedViewBox(1200, 800, zoomed);
var after = clientToSvgPoint(clientX, clientY, rect, vb2);
assert.ok(Math.abs(before.x - after.x) < 0.05, "anchor X must stay fixed under cursor");
assert.ok(Math.abs(before.y - after.y) < 0.05, "anchor Y must stay fixed under cursor");
var raw = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><text>720</text></svg>`;
assert.deepEqual(extractSvgBaseViewBox(raw), { w: 1200, h: 800 });
var rewritten = rewriteSvgViewBox(raw, { x: 100, y: 50, w: 480, h: 320 });
assert.ok(rewritten.includes('viewBox="100.00 50.00 480.00 320.00"'));
assert.ok(rewritten.includes('width="100%" height="100%"'));
assert.ok(rewritten.includes("<text>720</text>"));
var openNoShelf = computeSectionClearGaps(720, 18, 18, 0, 18);
assert.equal(openNoShelf.clearTotalMm, 684);
assert.deepEqual(openNoShelf.segments, [{ fromMm: 18, toMm: 702, gapMm: 684 }]);
var oneShelf = computeSectionClearGaps(720, 18, 18, 1, 18);
assert.equal(oneShelf.clearTotalMm, 684);
assert.equal(oneShelf.segments.length, 2);
assert.equal(oneShelf.segments[0].gapMm, 333);
assert.equal(oneShelf.segments[1].gapMm, 333);
assert.equal(oneShelf.segments[0].gapMm + oneShelf.segments[1].gapMm + 18, 684);
console.log("PASS svgZoom: cursor-anchored vector viewBox zoom, SVG rewriting, clear section gaps");
