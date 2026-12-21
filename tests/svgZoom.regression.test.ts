import assert from "node:assert/strict";
import {
  clientToSvgPoint,
  computeSectionClearGaps,
  computeZoomedViewBox,
  DEFAULT_SVG_ZOOM,
  extractSvgBaseViewBox,
  rewriteSvgViewBox,
  zoomSvgAtClientPoint,
} from "../src/lib/svgZoom";

// 1. Default zoom matches full uncropped drawing
const vb1 = computeZoomedViewBox(1200, 800, DEFAULT_SVG_ZOOM);
assert.deepEqual(vb1, { x: 0, y: 0, w: 1200, h: 800 });

// 2. Cursor-anchored zoom keeps the exact SVG point under the mouse stationary
const rect = { left: 100, top: 50, width: 600, height: 400 };
const clientX = 460;
const clientY = 210;
const before = clientToSvgPoint(clientX, clientY, rect, vb1);
const zoomed = zoomSvgAtClientPoint(DEFAULT_SVG_ZOOM, 2.5, 1200, 800, rect, clientX, clientY);
assert.equal(zoomed.zoom, 2.5);
const vb2 = computeZoomedViewBox(1200, 800, zoomed);
const after = clientToSvgPoint(clientX, clientY, rect, vb2);
assert.ok(Math.abs(before.x - after.x) < 0.05, "anchor X must stay fixed under cursor");
assert.ok(Math.abs(before.y - after.y) < 0.05, "anchor Y must stay fixed under cursor");

// 3. Rewrite SVG viewBox preserves original markup and applies vector size
const raw = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><text>720</text></svg>`;
assert.deepEqual(extractSvgBaseViewBox(raw), { w: 1200, h: 800 });
const rewritten = rewriteSvgViewBox(raw, { x: 100, y: 50, w: 480, h: 320 });
assert.ok(rewritten.includes('viewBox="100.00 50.00 480.00 320.00"'));
assert.ok(rewritten.includes('width="100%" height="100%"'));
assert.ok(rewritten.includes("<text>720</text>"));

// 4. Clear section gap math deducts top & bottom panels and shelf thicknesses cleanly
const openNoShelf = computeSectionClearGaps(720, 18, 18, 0, 18);
assert.equal(openNoShelf.clearTotalMm, 684);
assert.deepEqual(openNoShelf.segments, [{ fromMm: 18, toMm: 702, gapMm: 684 }]);

const oneShelf = computeSectionClearGaps(720, 18, 18, 1, 18);
assert.equal(oneShelf.clearTotalMm, 684);
assert.equal(oneShelf.segments.length, 2);
assert.equal(oneShelf.segments[0].gapMm, 333);
assert.equal(oneShelf.segments[1].gapMm, 333);
assert.equal(oneShelf.segments[0].gapMm + oneShelf.segments[1].gapMm + 18, 684);

console.log("PASS svgZoom: cursor-anchored vector viewBox zoom, SVG rewriting, clear section gaps");
