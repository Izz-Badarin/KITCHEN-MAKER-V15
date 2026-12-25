import type { SolvedAssembly, SolvedAssemblyUnit, SolvedMultiWallAssembly, SolvedStudioElement } from "./assemblyModel";
import type { AssemblyDrawingStyle, DimensionVisibilityConfig } from "../types";
import {
  CONSTRUCTION_COLORS,
  cabinetHasMdfDoors,
  describeDoorStyle,
  resolveDimVisibility,
} from "./constructionViz";
import { downloadBlob, downloadRaw, nextExportFilename, openPrintWindow, sanitizeExportFilename, svgToPngDataUrl } from "./export";

/* ============================================================================
 * ISO A3 LANDSCAPE CONSTANTS (420 × 297 mm @ 4 SVG units per mm)
 * ============================================================================ */

export const A3_W = 1680;
export const A3_H = 1188;
export const A3_PX_PER_MM = 4;

const MARGIN = 20;
const INNER_X0 = MARGIN + 14;
const INNER_Y0 = MARGIN + 14;
const INNER_X1 = A3_W - MARGIN - 14;
const INNER_Y1 = A3_H - MARGIN - 14;
const TITLE_BLOCK_H = 100;

const VIEW_X0 = INNER_X0 + 10;
const VIEW_Y0 = INNER_Y0 + 10;
const VIEW_X1 = INNER_X1 - 10;
const VIEW_Y1 = INNER_Y1 - TITLE_BLOCK_H - 10;
const VIEW_W = VIEW_X1 - VIEW_X0;
const VIEW_H = VIEW_Y1 - VIEW_Y0;

const STANDARD_SCALES = [5, 10, 15, 20, 25, 30, 40, 50, 75, 100];

const FONT_SANS = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const FONT_MONO = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

export interface AssemblyDrawingSheet {
  sheetNumber: number;
  totalSheets: number;
  id: "iso" | "front" | "side" | "top" | "xray" | "exploded";
  title: string;
  subtitle: string;
  scaleLabel: string;
  svg: string;
  kind: "vector" | "capture";
}

export interface AssemblyDrawingCaptures {
  isoPng?: string;
  xrayPng?: string;
  explodedPng?: string;
  capturedAt?: number;
}

export interface AssemblyFourViewCaptures {
  topPng?: string;
  leftPng?: string;
  rightPng?: string;
  backPng?: string;
  isoPng?: string;
  frontPng?: string;
  frontNoDoorsPng?: string;
  wallCaptures?: Array<{ wallId: "back" | "left" | "right"; label: string; png: string }>;
  capturedAt?: number;
}

export interface AssemblyDrawingOptions {
  projectName: string;
  groupName?: string;
  notes?: string;
  dateStr?: string;
  style?: AssemblyDrawingStyle;
  captures?: AssemblyDrawingCaptures;
  fourViews?: AssemblyFourViewCaptures;
  constructionColorMode?: boolean;
  hideMdfDoors?: boolean;
  dimVisibility?: Partial<DimensionVisibilityConfig>;
  studioElements?: SolvedStudioElement[];
}

/* ============================================================================
 * SVG / XML HELPERS
 * ============================================================================ */

function esc(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function fmtMm(v: number): string {
  const rounded = Math.round(v * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function pickMetricScale(worldWmm: number, worldHmm: number, availWpx: number, availHpx: number): { denom: number; pxPerMm: number; label: string } {
  const safeW = Math.max(100, worldWmm);
  const safeH = Math.max(100, worldHmm);
  const availWmm = availWpx / A3_PX_PER_MM;
  const availHmm = availHpx / A3_PX_PER_MM;
  const needed = Math.max(safeW / availWmm, safeH / availHmm);
  const denom = STANDARD_SCALES.find((s) => s >= needed) ?? Math.ceil(needed / 25) * 25;
  return {
    denom,
    pxPerMm: A3_PX_PER_MM / denom,
    label: `1:${denom}`,
  };
}

function arrowDefs(): string {
  return `<defs>
    <marker id="cadArrStart" viewBox="0 0 10 10" refX="1.2" refY="5" markerWidth="10" markerHeight="10" orient="auto">
      <path d="M 9.5 1.2 L 0.8 5 L 9.5 8.8 z" fill="#0f172a"/>
    </marker>
    <marker id="cadArrEnd" viewBox="0 0 10 10" refX="8.8" refY="5" markerWidth="10" markerHeight="10" orient="auto">
      <path d="M 0.5 1.2 L 9.2 5 L 0.5 8.8 z" fill="#0f172a"/>
    </marker>
    <pattern id="hatchEmpty" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="12" stroke="#cbd5e1" stroke-width="1"/>
    </pattern>
    <pattern id="hatchWall" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
      <line x1="0" y1="0" x2="0" y2="8" stroke="#64748b" stroke-width="1.35"/>
    </pattern>
  </defs>`;
}

/* ============================================================================
 * COLLISION-AVOIDING 1D DIMENSION LANE PACKER
 * ========================================================================== */

interface DimSpanItem {
  start: number;
  end: number;
  label: string;
  bold?: boolean;
  priority?: number;
}

/**
 * Deterministic greedy interval packer assigning each dimension label to the
 * lowest non-overlapping lane so stacked CAD dimension lines remain crisp and readable.
 */
function packDimLanes(items: DimSpanItem[], minPadPx = 8): Array<DimSpanItem & { lane: number }> {
  const sorted = [...items]
    .filter((it) => Math.abs(it.end - it.start) >= 12)
    .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0) || Math.min(a.start, a.end) - Math.min(b.start, b.end));
  const laneIntervals: Array<Array<[number, number]>> = [];
  const out: Array<DimSpanItem & { lane: number }> = [];

  for (const it of sorted) {
    const lo = Math.min(it.start, it.end);
    const hi = Math.max(it.start, it.end);
    const fs = it.bold ? 16.5 : 13;
    const estW = Math.max(38, it.label.length * (fs * 0.68) + 12);
    const mid = (lo + hi) / 2;
    const spanLo = Math.min(lo, mid - estW / 2) - minPadPx;
    const spanHi = Math.max(hi, mid + estW / 2) + minPadPx;

    let chosen = 0;
    for (; chosen < laneIntervals.length; chosen++) {
      const collides = laneIntervals[chosen].some(([a, b]) => !(spanHi <= a || spanLo >= b));
      if (!collides) break;
    }
    if (!laneIntervals[chosen]) laneIntervals[chosen] = [];
    laneIntervals[chosen].push([spanLo, spanHi]);
    out.push({ ...it, lane: chosen });
  }
  return out;
}

function constructionLegendSvg(x: number, y: number, active: boolean): string {
  if (!active) return "";
  return `<g transform="translate(${x} ${y})">
    <rect x="0" y="0" width="388" height="32" rx="4" fill="#ffffff" stroke="#cbd5e1" stroke-width="1"/>
    <rect x="10" y="9" width="16" height="14" rx="2" fill="${CONSTRUCTION_COLORS.overpassFill}" stroke="${CONSTRUCTION_COLORS.overpass}" stroke-width="2"/>
    <text x="32" y="20" font-family="${FONT_MONO}" font-size="10.5" font-weight="700" fill="#0f172a">OVERPASS (FULL SPAN)</text>
    <rect x="200" y="9" width="16" height="14" rx="2" fill="${CONSTRUCTION_COLORS.innerFill}" stroke="${CONSTRUCTION_COLORS.inner}" stroke-width="1.8"/>
    <text x="222" y="20" font-family="${FONT_MONO}" font-size="10.5" font-weight="700" fill="#334155">INNER / UNDERPASS</text>
  </g>`;
}

function depthAlignLabel(align: SolvedAssembly["depthAlign"], offsetMm = 0): string {
  if (align === "front") return "FLUSH FRONT";
  if (align === "door-front") return "ALIGN DOOR FRONTS";
  if (align === "offset") return `CUSTOM OFFSET (${offsetMm >= 0 ? "+" : ""}${offsetMm}mm)`;
  return "FLUSH BACK";
}

function dimH(x1: number, x2: number, y: number, label: string, extFromY?: number, bold = false): string {
  const lx = Math.min(x1, x2);
  const rx = Math.max(x1, x2);
  if (rx - lx < 12) return "";
  const mid = (lx + rx) / 2;
  const stroke = "#0f172a";
  const sw = bold ? 3.0 : 2.1;
  const fs = bold ? 22 : 17.5;
  const tw = Math.max(48, label.length * (fs * 0.67) + 18);
  const th = fs * 1.48;
  const ext = extFromY !== undefined
    ? `<line x1="${lx}" y1="${extFromY}" x2="${lx}" y2="${y + (y >= extFromY ? 10 : -10)}" stroke="#334155" stroke-width="${bold ? 1.6 : 1.25}"/>
       <line x1="${rx}" y1="${extFromY}" x2="${rx}" y2="${y + (y >= extFromY ? 10 : -10)}" stroke="#334155" stroke-width="${bold ? 1.6 : 1.25}"/>`
    : "";
  return `<g>
    ${ext}
    <line x1="${lx}" y1="${y}" x2="${rx}" y2="${y}" stroke="${stroke}" stroke-width="${sw}" marker-start="url(#cadArrStart)" marker-end="url(#cadArrEnd)"/>
    <rect x="${mid - tw / 2}" y="${y - th / 2}" width="${tw}" height="${th}" fill="#ffffff" stroke="${bold ? "#0f172a" : "#94a3b8"}" stroke-width="${bold ? 1.5 : 0.9}" rx="3.5"/>
    <text x="${mid}" y="${y + fs * 0.35}" text-anchor="middle" font-family="${FONT_MONO}" font-size="${fs}" font-weight="800" fill="${stroke}">${esc(label)}</text>
  </g>`;
}

function dimV(y1: number, y2: number, x: number, label: string, extFromX?: number, bold = false): string {
  const ty = Math.min(y1, y2);
  const by = Math.max(y1, y2);
  if (by - ty < 12) return "";
  const mid = (ty + by) / 2;
  const stroke = "#0f172a";
  const sw = bold ? 3.0 : 2.1;
  const fs = bold ? 22 : 17.5;
  const tw = Math.max(48, label.length * (fs * 0.67) + 18);
  const th = fs * 1.48;
  const ext = extFromX !== undefined
    ? `<line x1="${extFromX}" y1="${ty}" x2="${x + (x >= extFromX ? 10 : -10)}" y2="${ty}" stroke="#334155" stroke-width="${bold ? 1.6 : 1.25}"/>
       <line x1="${extFromX}" y1="${by}" x2="${x + (x >= extFromX ? 10 : -10)}" y2="${by}" stroke="#334155" stroke-width="${bold ? 1.6 : 1.25}"/>`
    : "";
  return `<g>
    ${ext}
    <line x1="${x}" y1="${ty}" x2="${x}" y2="${by}" stroke="${stroke}" stroke-width="${sw}" marker-start="url(#cadArrStart)" marker-end="url(#cadArrEnd)"/>
    <g transform="translate(${x} ${mid}) rotate(-90)">
      <rect x="${-tw / 2}" y="${-th / 2}" width="${tw}" height="${th}" fill="#ffffff" stroke="${bold ? "#0f172a" : "#94a3b8"}" stroke-width="${bold ? 1.5 : 0.9}" rx="3.5"/>
      <text x="0" y="${fs * 0.35}" text-anchor="middle" font-family="${FONT_MONO}" font-size="${fs}" font-weight="800" fill="${stroke}">${esc(label)}</text>
    </g>
  </g>`;
}

function calloutBadge(cx: number, cy: number, tag: string, small = false): string {
  const r = small ? 11 : 14;
  const w = Math.max(r * 2, tag.length * (small ? 7 : 8.5) + 12);
  const h = small ? 18 : 22;
  return `<g>
    <rect x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="#0284c7" stroke="#ffffff" stroke-width="1.5"/>
    <text x="${cx}" y="${cy + (small ? 3.5 : 4)}" text-anchor="middle" font-family="${FONT_MONO}" font-size="${small ? 9.5 : 11}" font-weight="700" fill="#ffffff">${esc(tag)}</text>
  </g>`;
}

/* ============================================================================
 * SHARED ISO A3 LANDSCAPE DRAFTING FRAME & TITLE BLOCK
 * ============================================================================ */

function buildA3FrameSvg(params: {
  assembly: SolvedAssembly;
  projectName: string;
  title: string;
  subtitle: string;
  sheetNumber: number;
  totalSheets: number;
  scaleLabel: string;
  scaleDenom?: number;
  dateStr: string;
  notes?: string;
  bodySvg: string;
}): string {
  const { assembly, projectName, title, subtitle, sheetNumber, totalSheets, scaleLabel, scaleDenom, dateStr, notes, bodySvg } = params;

  // ISO zone ticks: 8 columns (1–8), 6 rows (A–F)
  const colStep = (A3_W - MARGIN * 2) / 8;
  const rowStep = (A3_H - MARGIN * 2) / 6;
  const zoneLabels: string[] = [];
  for (let i = 0; i < 8; i++) {
    const x = MARGIN + i * colStep;
    const cx = x + colStep / 2;
    if (i > 0) {
      zoneLabels.push(`<line x1="${x}" y1="${MARGIN}" x2="${x}" y2="${INNER_Y0}" stroke="#64748b" stroke-width="0.8"/>`);
      zoneLabels.push(`<line x1="${x}" y1="${INNER_Y1}" x2="${x}" y2="${A3_H - MARGIN}" stroke="#64748b" stroke-width="0.8"/>`);
    }
    zoneLabels.push(`<text x="${cx}" y="${MARGIN + 14}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.5" fill="#475569">${i + 1}</text>`);
    zoneLabels.push(`<text x="${cx}" y="${A3_H - MARGIN - 7}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.5" fill="#475569">${i + 1}</text>`);
  }
  const rows = ["A", "B", "C", "D", "E", "F"];
  for (let j = 0; j < 6; j++) {
    const y = MARGIN + j * rowStep;
    const cy = y + rowStep / 2;
    if (j > 0) {
      zoneLabels.push(`<line x1="${MARGIN}" y1="${y}" x2="${INNER_X0}" y2="${y}" stroke="#64748b" stroke-width="0.8"/>`);
      zoneLabels.push(`<line x1="${INNER_X1}" y1="${y}" x2="${A3_W - MARGIN}" y2="${y}" stroke="#64748b" stroke-width="0.8"/>`);
    }
    zoneLabels.push(`<text x="${MARGIN + 11}" y="${cy + 3.5}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.5" fill="#475569">${rows[j]}</text>`);
    zoneLabels.push(`<text x="${A3_W - MARGIN - 11}" y="${cy + 3.5}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.5" fill="#475569">${rows[j]}</text>`);
  }

  const tbY = INNER_Y1 - TITLE_BLOCK_H;
  const tbW = INNER_X1 - INNER_X0;
  const col1 = INNER_X0 + 310;
  const col2 = INNER_X0 + 820;
  const col3 = INNER_X0 + 1185;
  const col4 = INNER_X0 + 1385;

  // Graphical metric scale bar (e.g. 500 mm / 1000 mm)
  let scaleBarSvg = "";
  if (scaleDenom && scaleDenom > 0) {
    const barWorldMm = scaleDenom >= 40 ? 1000 : scaleDenom >= 15 ? 500 : 200;
    const barPx = (barWorldMm * A3_PX_PER_MM) / scaleDenom;
    if (barPx >= 40 && barPx <= 170) {
      const bx = col3 + 14;
      const by = tbY + 62;
      const segs = 4;
      const sw = barPx / segs;
      const rects = Array.from({ length: segs }, (_, idx) =>
        `<rect x="${bx + idx * sw}" y="${by}" width="${sw}" height="7" fill="${idx % 2 === 0 ? "#0f172a" : "#ffffff"}" stroke="#0f172a" stroke-width="0.8"/>`,
      ).join("");
      scaleBarSvg = `<g>
        ${rects}
        <text x="${bx}" y="${by + 20}" font-family="${FONT_MONO}" font-size="9" fill="#334155">0</text>
        <text x="${bx + barPx / 2}" y="${by + 20}" text-anchor="middle" font-family="${FONT_MONO}" font-size="9" fill="#334155">${barWorldMm / 2}</text>
        <text x="${bx + barPx}" y="${by + 20}" text-anchor="end" font-family="${FONT_MONO}" font-size="9" fill="#334155">${barWorldMm} mm</text>
      </g>`;
    }
  }

  const ts = assembly.thicknessSummary;
  const cleanNotes = (notes ?? "").trim();
  const safeSubtitle = subtitle.length > 74 ? `${subtitle.slice(0, 71)}…` : subtitle;
  const alignSummary = `mm · ${assembly.depthAlign} · ${assembly.columnAlign} · Gap ${assembly.colGapMm}/${assembly.defaultRowGapMm}`;
  const safeAlign = alignSummary.length > 48 ? `${alignSummary.slice(0, 45)}…` : alignSummary;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${A3_W} ${A3_H}" width="${A3_W}" height="${A3_H}">
  ${arrowDefs()}
  <rect x="0" y="0" width="${A3_W}" height="${A3_H}" fill="#ffffff"/>
  <rect x="${MARGIN}" y="${MARGIN}" width="${A3_W - MARGIN * 2}" height="${A3_H - MARGIN * 2}" fill="none" stroke="#0f172a" stroke-width="1.2"/>
  <rect x="${INNER_X0}" y="${INNER_Y0}" width="${tbW}" height="${INNER_Y1 - INNER_Y0}" fill="none" stroke="#0f172a" stroke-width="2.2"/>
  ${zoneLabels.join("\n")}

  <!-- Sheet Content Viewport -->
  <g>${bodySvg}</g>

  <!-- ISO Title Block -->
  <rect x="${INNER_X0}" y="${tbY}" width="${tbW}" height="${TITLE_BLOCK_H}" fill="#f8fafc" stroke="#0f172a" stroke-width="1.8"/>
  <line x1="${col1}" y1="${tbY}" x2="${col1}" y2="${INNER_Y1}" stroke="#0f172a" stroke-width="1.2"/>
  <line x1="${col2}" y1="${tbY}" x2="${col2}" y2="${INNER_Y1}" stroke="#0f172a" stroke-width="1.2"/>
  <line x1="${col3}" y1="${tbY}" x2="${col3}" y2="${INNER_Y1}" stroke="#0f172a" stroke-width="1.2"/>
  <line x1="${col4}" y1="${tbY}" x2="${col4}" y2="${INNER_Y1}" stroke="#0f172a" stroke-width="1.2"/>
  <line x1="${INNER_X0}" y1="${tbY + 50}" x2="${col3}" y2="${tbY + 50}" stroke="#94a3b8" stroke-width="0.9"/>

  <!-- Col 1: Project / Assembly -->
  <text x="${INNER_X0 + 14}" y="${tbY + 17}" font-family="${FONT_SANS}" font-size="9.5" font-weight="600" fill="#64748b" letter-spacing="0.8">PROJECT</text>
  <text x="${INNER_X0 + 14}" y="${tbY + 38}" font-family="${FONT_SANS}" font-size="16" font-weight="700" fill="#0f172a">${esc((projectName || "Cabinet Project").slice(0, 26))}</text>
  <text x="${INNER_X0 + 14}" y="${tbY + 66}" font-family="${FONT_SANS}" font-size="9.5" font-weight="600" fill="#64748b" letter-spacing="0.8">ASSEMBLY</text>
  <text x="${INNER_X0 + 14}" y="${tbY + 87}" font-family="${FONT_SANS}" font-size="13.5" font-weight="700" fill="#0284c7">${esc(assembly.runName.slice(0, 28))}</text>

  <!-- Col 2: Sheet Title / Subtitle -->
  <text x="${col1 + 14}" y="${tbY + 17}" font-family="${FONT_SANS}" font-size="9.5" font-weight="600" fill="#64748b" letter-spacing="0.8">DRAWING TITLE</text>
  <text x="${col1 + 14}" y="${tbY + 39}" font-family="${FONT_SANS}" font-size="18" font-weight="700" fill="#0f172a">${esc(title)}</text>
  <text x="${col1 + 14}" y="${tbY + 68}" font-family="${FONT_SANS}" font-size="11" fill="#334155">${esc(safeSubtitle)}</text>
  ${cleanNotes ? `<text x="${col1 + 14}" y="${tbY + 88}" font-family="${FONT_SANS}" font-size="10" fill="#475569">Note: ${esc(cleanNotes.slice(0, 72))}</text>` : `<text x="${col1 + 14}" y="${tbY + 88}" font-family="${FONT_MONO}" font-size="10" fill="#475569">Overall: ${assembly.bounds.totalW} × ${assembly.bounds.totalH} × ${assembly.bounds.totalD} mm · ${assembly.units.length} unit(s)</text>`}

  <!-- Col 3: Panel Thickness Legend & Units -->
  <text x="${col2 + 14}" y="${tbY + 17}" font-family="${FONT_SANS}" font-size="9.5" font-weight="600" fill="#64748b" letter-spacing="0.8">PANEL THICKNESSES (MM)</text>
  <text x="${col2 + 14}" y="${tbY + 37}" font-family="${FONT_MONO}" font-size="11" font-weight="600" fill="#0f172a">Board ${ts.bodyThk} · Back ${ts.backThk} · MDF ${ts.mdfThk} · Glass ${ts.glassThk}</text>
  <text x="${col2 + 14}" y="${tbY + 66}" font-family="${FONT_SANS}" font-size="9.5" font-weight="600" fill="#64748b" letter-spacing="0.8">UNITS &amp; ALIGNMENT</text>
  <text x="${col2 + 14}" y="${tbY + 87}" font-family="${FONT_MONO}" font-size="10" fill="#334155">${esc(safeAlign)}</text>

  <!-- Col 4: Scale & Graphic Bar -->
  <text x="${col3 + 14}" y="${tbY + 17}" font-family="${FONT_SANS}" font-size="9.5" font-weight="600" fill="#64748b" letter-spacing="0.8">SCALE (A3 LANDSCAPE)</text>
  <text x="${col3 + 14}" y="${tbY + 45}" font-family="${FONT_MONO}" font-size="22" font-weight="700" fill="#0f172a">${esc(scaleLabel)}</text>
  ${scaleBarSvg}

  <!-- Col 5: Sheet Index & Date -->
  <text x="${col4 + 14}" y="${tbY + 17}" font-family="${FONT_SANS}" font-size="9.5" font-weight="600" fill="#64748b" letter-spacing="0.8">SHEET</text>
  <text x="${col4 + 14}" y="${tbY + 51}" font-family="${FONT_MONO}" font-size="28" font-weight="700" fill="#0284c7">${sheetNumber}<tspan font-size="16" fill="#64748b"> / ${totalSheets}</tspan></text>
  <text x="${col4 + 14}" y="${tbY + 72}" font-family="${FONT_SANS}" font-size="9.5" font-weight="600" fill="#64748b" letter-spacing="0.8">DATE</text>
  <text x="${col4 + 14}" y="${tbY + 89}" font-family="${FONT_MONO}" font-size="11" fill="#334155">${esc(dateStr)}</text>
</svg>`;
}

/* ============================================================================
 * SHEET 2: 2D FRONT ELEVATION (REAL PARAMETRIC GEOMETRY)
 * ============================================================================ */

function renderUnitFrontSvg(
  unit: SolvedAssemblyUnit,
  ox: number,
  floorY: number,
  k: number,
  opts: {
    constructionColorMode?: boolean;
    hideMdfDoors?: boolean;
    dimVis: DimensionVisibilityConfig;
  },
): string {
  const g = unit.geometry;
  const x0 = ox + unit.x * k;
  const wPx = unit.width * k;
  const hPx = unit.height * k;
  const yTop = floorY - (unit.y + unit.height) * k;
  const yBot = floorY - unit.y * k;
  const out: string[] = [];
  const cc = Boolean(opts.constructionColorMode);
  const roleTop = unit.construction.roleOfPanel("top");
  const roleBot = unit.construction.roleOfPanel("bottom");
  const roleLeft = unit.construction.roleOfPanel("side-L");
  const roleRight = unit.construction.roleOfPanel("side-R");
  const kickPx = g.kickHeight * k;
  const bt = Math.max(2, g.bodyThk * k);

  // Carcass outer shell
  out.push(`<rect x="${x0}" y="${yTop}" width="${wPx}" height="${hPx}" fill="#ffffff" stroke="#0f172a" stroke-width="1.8"/>`);

  // Toe kick recess
  if (g.kickHeight > 0) {
    out.push(`<rect x="${x0 + 2}" y="${yBot - kickPx}" width="${Math.max(1, wPx - 4)}" height="${kickPx}" fill="#e2e8f0" stroke="#475569" stroke-width="1"/>`);
    if (opts.dimVis.toeKick && kickPx > 12 && wPx > 50) {
      out.push(`<text x="${x0 + wPx / 2}" y="${yBot - kickPx / 2 + 4.5}" text-anchor="middle" font-family="${FONT_MONO}" font-size="11" font-weight="800" fill="#1e293b">KICK ${fmtMm(g.kickHeight)}</text>`);
    }
  }

  // Structural panel fills (Amber overpass / Slate inner when Construction Color Mode is active)
  const bodyTop = yTop;
  const bodyBot = yBot - kickPx;
  const bodyH = Math.max(2, bodyBot - bodyTop);
  const topIsOverpass = roleTop === "overpass";
  const botIsOverpass = roleBot === "overpass";

  if (cc) {
    const overFill = CONSTRUCTION_COLORS.overpassFill;
    const overStroke = CONSTRUCTION_COLORS.overpass;
    const innerFill = CONSTRUCTION_COLORS.innerFill;
    const innerStroke = CONSTRUCTION_COLORS.inner;

    // Top panel
    const topX = topIsOverpass ? x0 : x0 + bt;
    const topW = Math.max(2, topIsOverpass ? wPx : wPx - bt * 2);
    out.push(`<rect x="${topX}" y="${bodyTop}" width="${topW}" height="${bt}" fill="${topIsOverpass ? overFill : innerFill}" stroke="${topIsOverpass ? overStroke : innerStroke}" stroke-width="1.3"/>`);
    // Bottom panel
    const botX = botIsOverpass ? x0 : x0 + bt;
    const botW = Math.max(2, botIsOverpass ? wPx : wPx - bt * 2);
    out.push(`<rect x="${botX}" y="${bodyBot - bt}" width="${botW}" height="${bt}" fill="${botIsOverpass ? overFill : innerFill}" stroke="${botIsOverpass ? overStroke : innerStroke}" stroke-width="1.3"/>`);
    // Left side panel
    const lY = topIsOverpass ? bodyTop + bt : bodyTop;
    const lH = Math.max(2, bodyH - (topIsOverpass ? bt : 0) - (botIsOverpass ? bt : 0));
    out.push(`<rect x="${x0}" y="${lY}" width="${bt}" height="${lH}" fill="${roleLeft === "overpass" ? overFill : innerFill}" stroke="${roleLeft === "overpass" ? overStroke : innerStroke}" stroke-width="1.3"/>`);
    // Right side panel
    out.push(`<rect x="${x0 + wPx - bt}" y="${lY}" width="${bt}" height="${lH}" fill="${roleRight === "overpass" ? overFill : innerFill}" stroke="${roleRight === "overpass" ? overStroke : innerStroke}" stroke-width="1.3"/>`);
  }

  // Interior cavity
  const innerTopY = floorY - (unit.y + g.innerTopY) * k;
  const innerBotY = floorY - (unit.y + g.innerBottomY) * k;
  out.push(`<rect x="${x0 + bt}" y="${innerTopY}" width="${Math.max(1, wPx - bt * 2)}" height="${Math.max(1, innerBotY - innerTopY)}" fill="#f8fafc" stroke="#334155" stroke-width="0.85"/>`);

  // Horizontal row dividers
  for (const rd of g.rowDividers) {
    const ry = floorY - (unit.y + rd.y) * k;
    const rh = Math.max(1.4, rd.thickness * k);
    out.push(`<rect x="${x0 + rd.x * k}" y="${ry - rh / 2}" width="${rd.w * k}" height="${rh}" fill="${cc ? CONSTRUCTION_COLORS.innerFill : "#cbd5e1"}" stroke="${cc ? CONSTRUCTION_COLORS.inner : "#334155"}" stroke-width="0.9"/>`);
  }

  // Vertical dividers / partitions
  for (const dv of g.verticalDividers) {
    const dx = x0 + dv.x * k;
    const dw = Math.max(1.4, dv.thickness * k);
    const dyTop = floorY - (unit.y + dv.y1) * k;
    const dyBot = floorY - (unit.y + dv.y0) * k;
    out.push(`<rect x="${dx - dw / 2}" y="${dyTop}" width="${dw}" height="${Math.max(1, dyBot - dyTop)}" fill="${cc ? CONSTRUCTION_COLORS.innerFill : "#cbd5e1"}" stroke="${cc ? CONSTRUCTION_COLORS.inner : "#334155"}" stroke-width="0.9"/>`);
  }

  // Divider spacing labels inside cavity (if toggled on)
  if (opts.dimVis.dividers && g.verticalDividers.length > 0 && wPx > 90 && hPx > 70) {
    const xs = [g.bodyThk, ...g.verticalDividers.map((d) => d.x).sort((a, b) => a - b), unit.width - g.bodyThk];
    const divDimY = innerTopY + Math.min(28, (innerBotY - innerTopY) * 0.18);
    for (let i = 0; i < xs.length - 1; i++) {
      const spanMm = Math.round(xs[i + 1] - xs[i]);
      if (spanMm >= 60 && spanMm * k >= 28) {
        const lx = x0 + xs[i] * k;
        const rx = x0 + xs[i + 1] * k;
        out.push(`<line x1="${lx + 2}" y1="${divDimY}" x2="${rx - 2}" y2="${divDimY}" stroke="#334155" stroke-width="1.2" marker-start="url(#cadArrStart)" marker-end="url(#cadArrEnd)"/>`);
        out.push(`<rect x="${(lx + rx) / 2 - 21}" y="${divDimY - 9}" width="42" height="18" rx="2.5" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.6" fill-opacity="0.96"/>`);
        out.push(`<text x="${(lx + rx) / 2}" y="${divDimY + 4}" text-anchor="middle" font-family="${FONT_MONO}" font-size="11.5" font-weight="800" fill="#0f172a">${spanMm}</text>`);
      }
    }
  }

  // Shelves
  for (const sh of g.shelves) {
    const sy = floorY - (unit.y + sh.y) * k;
    const shH = Math.max(1.4, sh.thickness * k);
    out.push(`<rect x="${x0 + sh.x * k}" y="${sy - shH / 2}" width="${sh.w * k}" height="${shH}" fill="${cc ? CONSTRUCTION_COLORS.innerFill : "#94a3b8"}" stroke="${cc ? CONSTRUCTION_COLORS.inner : "#1e293b"}" stroke-width="0.9"/>`);
  }

  // Internal compartment heights (shelf-to-shelf) inside unit
  if (opts.dimVis.compartments && g.shelves.length > 0 && wPx > 65) {
    const shYs = [g.innerBottomY, ...g.shelves.map((s) => s.y).sort((a, b) => a - b), g.innerTopY]
      .filter((v, i, arr) => i === 0 || v - arr[i - 1] > 45);
    const tx = x0 + bt + Math.min(26, (wPx - bt * 2) * 0.24);
    for (let i = 0; i < shYs.length - 1; i++) {
      const gapMm = Math.round(shYs[i + 1] - shYs[i]);
      const y1 = floorY - (unit.y + shYs[i + 1]) * k;
      const y2 = floorY - (unit.y + shYs[i]) * k;
      if (y2 - y1 >= 18) {
        out.push(`<line x1="${tx}" y1="${y1 + 2}" x2="${tx}" y2="${y2 - 2}" stroke="#0369a1" stroke-width="1.1"/>`);
        out.push(`<rect x="${tx + 2}" y="${(y1 + y2) / 2 - 8.5}" width="34" height="17" rx="2" fill="#ffffff" fill-opacity="0.94"/>`);
        out.push(`<text x="${tx + 5}" y="${(y1 + y2) / 2 + 4}" font-family="${FONT_MONO}" font-size="11" font-weight="800" fill="#0369a1">${gapMm}</text>`);
      }
    }
  }

  // Drawers (front + dashed internal box + opening dimensions)
  for (const dr of g.drawers) {
    const dx = x0 + dr.x * k;
    const dy = floorY - (unit.y + dr.y + dr.frontH) * k;
    const dw = dr.frontW * k;
    const dh = dr.frontH * k;
    out.push(`<rect x="${dx}" y="${dy}" width="${dw}" height="${dh}" fill="${dr.hidden ? "#fef3c7" : "#e0f2fe"}" fill-opacity="0.72" stroke="${dr.hidden ? "#b45309" : "#0369a1"}" stroke-width="1" ${dr.hidden ? 'stroke-dasharray="4 3"' : ""}/>`);
    const boxMarginX = Math.max(2, (dw - dr.boxW * k) / 2);
    const boxHpx = Math.min(dh - 4, dr.boxH * k);
    if (boxHpx > 6 && dw - boxMarginX * 2 > 10) {
      out.push(`<rect x="${dx + boxMarginX}" y="${dy + dh - boxHpx - 2}" width="${dw - boxMarginX * 2}" height="${boxHpx}" fill="none" stroke="#475569" stroke-width="0.7" stroke-dasharray="3 2"/>`);
    }
    if (opts.dimVis.drawers && dh > 15 && dw > 42) {
      out.push(`<text x="${dx + dw / 2}" y="${dy + dh / 2 + 4}" text-anchor="middle" font-family="${FONT_MONO}" font-size="11" font-weight="800" fill="#0f172a">${dr.hidden ? "IN-DRW" : "DRW"} ${Math.round(dr.frontW)}×${Math.round(dr.frontH)} · D${Math.round(dr.boxD)}</text>`);
    }
  }

  // Doors (hidden cleanly when rendering doorless MDF internal view)
  if (!opts.hideMdfDoors) {
    for (const door of g.doors) {
      const dx = x0 + door.x * k;
      const dy = floorY - (unit.y + door.y + door.h) * k;
      const dw = door.w * k;
      const dh = door.h * k;
      if (door.material === "glass") {
        // Black anodized aluminum frame + tinted translucent glass panel
        const fw = Math.max(2.5, Math.min(8, 22 * k));
        out.push(`<rect x="${dx}" y="${dy}" width="${dw}" height="${dh}" fill="#1f2937" fill-opacity="0.22" stroke="#14171c" stroke-width="${fw}"/>`);
        if (door.type === "double") {
          const mx = dx + dw / 2;
          out.push(`<line x1="${mx}" y1="${dy}" x2="${mx}" y2="${dy + dh}" stroke="#14171c" stroke-width="${Math.max(2, fw * 0.9)}"/>`);
          out.push(`<polyline points="${dx + fw},${dy + fw} ${mx - fw * 0.5},${dy + dh / 2} ${dx + fw},${dy + dh - fw}" fill="none" stroke="#334155" stroke-width="0.7" stroke-dasharray="4 3"/>`);
          out.push(`<polyline points="${dx + dw - fw},${dy + fw} ${mx + fw * 0.5},${dy + dh / 2} ${dx + dw - fw},${dy + dh - fw}" fill="none" stroke="#334155" stroke-width="0.7" stroke-dasharray="4 3"/>`);
        } else {
          const hingeX = door.swing === "left" ? dx + fw : dx + dw - fw;
          const openX = door.swing === "left" ? dx + dw - fw : dx + fw;
          out.push(`<polyline points="${hingeX},${dy + fw} ${openX},${dy + dh / 2} ${hingeX},${dy + dh - fw}" fill="none" stroke="#334155" stroke-width="0.7" stroke-dasharray="4 3"/>`);
        }
        // Subtle diagonal glass reflection lines
        if (dw > 26 && dh > 36) {
          out.push(`<line x1="${dx + dw * 0.2}" y1="${dy + dh * 0.14}" x2="${dx + dw * 0.42}" y2="${dy + dh * 0.04}" stroke="#ffffff" stroke-opacity="0.65" stroke-width="1.3"/>`);
          out.push(`<line x1="${dx + dw * 0.24}" y1="${dy + dh * 0.22}" x2="${dx + dw * 0.58}" y2="${dy + dh * 0.06}" stroke="#ffffff" stroke-opacity="0.4" stroke-width="1"/>`);
        }
      } else {
        out.push(`<rect x="${dx}" y="${dy}" width="${dw}" height="${dh}" fill="none" stroke="#0284c7" stroke-width="0.95" stroke-dasharray="6 4"/>`);
        if (door.type === "sliding") {
          out.push(`<line x1="${dx + dw * 0.28}" y1="${dy + dh * 0.5}" x2="${dx + dw * 0.72}" y2="${dy + dh * 0.5}" stroke="#0284c7" stroke-width="0.9" marker-end="url(#cadArrEnd)"/>`);
        } else if (door.type === "double") {
          const mx = dx + dw / 2;
          out.push(`<polyline points="${dx},${dy} ${mx},${dy + dh / 2} ${dx},${dy + dh}" fill="none" stroke="#0284c7" stroke-width="0.7" stroke-dasharray="4 3"/>`);
          out.push(`<polyline points="${dx + dw},${dy} ${mx},${dy + dh / 2} ${dx + dw},${dy + dh}" fill="none" stroke="#0284c7" stroke-width="0.7" stroke-dasharray="4 3"/>`);
        } else {
          const hingeX = door.swing === "left" ? dx : dx + dw;
          const openX = door.swing === "left" ? dx + dw : dx;
          out.push(`<polyline points="${hingeX},${dy} ${openX},${dy + dh / 2} ${hingeX},${dy + dh}" fill="none" stroke="#0284c7" stroke-width="0.7" stroke-dasharray="4 3"/>`);
        }
      }
      if (opts.dimVis.doors && dw > 44 && dh > 44) {
        const tag = door.material === "glass" ? `GLASS ${Math.round(door.w)}×${Math.round(door.h)}` : `${Math.round(door.w)}×${Math.round(door.h)}`;
        const labelY = opts.dimVis.thicknesses && dh > 72 ? dy + dh - 26 : dy + dh - 8;
        out.push(`<text x="${dx + dw / 2}" y="${labelY}" text-anchor="middle" font-family="${FONT_MONO}" font-size="11" font-weight="800" fill="${door.material === "glass" ? "#14171c" : "#0369a1"}" stroke="#ffffff" stroke-width="3" paint-order="stroke">${tag}</text>`);
      }
    }
  }

  // Panel thickness badge
  if (opts.dimVis.thicknesses && wPx > 72 && hPx > 88) {
    out.push(`<text x="${x0 + wPx / 2}" y="${bodyBot - bt - 6}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.5" font-weight="700" fill="#334155" stroke="#ffffff" stroke-width="2.5" paint-order="stroke">T=${fmtMm(g.bodyThk)} · B=${fmtMm(g.backThk)}</text>`);
  }

  // Tag badge centered in upper section
  out.push(calloutBadge(x0 + wPx / 2, yTop + Math.min(28, hPx * 0.25), unit.tag));
  if (hPx > 66 && wPx > 64) {
    out.push(`<text x="${x0 + wPx / 2}" y="${yTop + Math.min(48, hPx * 0.25 + 21)}" text-anchor="middle" font-family="${FONT_SANS}" font-size="12" font-weight="700" fill="#0f172a">${esc(unit.cabinet.name.slice(0, 18))}</text>`);
    if (opts.dimVis.panels) {
      out.push(`<text x="${x0 + wPx / 2}" y="${yTop + Math.min(63, hPx * 0.25 + 36)}" text-anchor="middle" font-family="${FONT_MONO}" font-size="11.5" font-weight="800" fill="#334155">${unit.width}×${unit.height}×${unit.depth}</text>`);
    }
    if (cc) {
      out.push(`<text x="${x0 + wPx / 2}" y="${yTop + Math.min(77, hPx * 0.25 + 50)}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.5" font-weight="700" fill="${CONSTRUCTION_COLORS.overpassStroke}">${esc(unit.construction.ruleKind === "horizontal-overpass" ? "H-33 OVERPASS" : unit.construction.ruleKind === "vertical-overpass" ? "SIDES OVERPASS" : "MIXED")}</text>`);
    }
  }

  return out.join("\n");
}

export function buildFrontElevationSheetSvg(assembly: SolvedAssembly, opts: AssemblyDrawingOptions): AssemblyDrawingSheet {
  const dimVis = resolveDimVisibility(opts.dimVisibility);
  const padL = 148;
  const padR = 135;
  const padT = 92;
  const padB = 118;
  const totalW = Math.max(100, assembly.bounds.totalW);
  const totalH = Math.max(100, assembly.bounds.totalH);
  const scale = pickMetricScale(totalW, totalH, VIEW_W - padL - padR, VIEW_H - padT - padB);
  const k = scale.pxPerMm;

  const drawW = totalW * k;
  const drawH = totalH * k;
  const ox = VIEW_X0 + padL + (VIEW_W - padL - padR - drawW) / 2;
  const floorY = VIEW_Y0 + padT + (VIEW_H - padT - padB - drawH) / 2 + drawH;

  const parts: string[] = [];

  // Construction legend if active
  if (opts.constructionColorMode) {
    parts.push(constructionLegendSvg(VIEW_X0 + 8, VIEW_Y0 + 4, true));
  }

  // Floor datum line
  parts.push(`<line x1="${ox - 36}" y1="${floorY}" x2="${ox + drawW + 36}" y2="${floorY}" stroke="#0f172a" stroke-width="2.2"/>`);
  parts.push(`<text x="${ox - 34}" y="${floorY + 14}" font-family="${FONT_MONO}" font-size="9" fill="#475569">FFL ±0.00</text>`);

  // Empty alcove slots (if preserved)
  for (const es of assembly.emptySlots) {
    const ex = ox + es.x * k;
    const ey = floorY - (es.y + es.h) * k;
    parts.push(`<rect x="${ex}" y="${ey}" width="${es.w * k}" height="${es.h * k}" fill="url(#hatchEmpty)" stroke="#94a3b8" stroke-width="1" stroke-dasharray="5 4"/>`);
    parts.push(`<text x="${ex + (es.w * k) / 2}" y="${ey + (es.h * k) / 2 + 4}" text-anchor="middle" font-family="${FONT_MONO}" font-size="9.5" fill="#64748b">EMPTY ${es.w}×${es.h}</text>`);
  }

  // Render all placed units
  for (const unit of assembly.units) {
    parts.push(
      renderUnitFrontSvg(unit, ox, floorY, k, {
        constructionColorMode: opts.constructionColorMode,
        hideMdfDoors: opts.hideMdfDoors,
        dimVis,
      }),
    );
  }

  // Collision-avoiding top horizontal dimension lanes
  const topItems: DimSpanItem[] = [];
  if (dimVis.assemblyOffsets || dimVis.panels) {
    for (let c = 0; c < assembly.colCount; c++) {
      const cw = assembly.colWidths[c];
      if (!cw || cw <= 0) continue;
      const cx1 = ox + assembly.colStarts[c] * k;
      topItems.push({ start: cx1, end: cx1 + cw * k, label: `${cw}`, priority: 1 });
    }
  }
  const packedTop = packDimLanes(topItems);
  const maxTopLane = packedTop.reduce((m, it) => Math.max(m, it.lane), -1);
  for (const it of packedTop) {
    parts.push(dimH(it.start, it.end, floorY - drawH - 28 - it.lane * 28, it.label, floorY - drawH - 4));
  }
  if (dimVis.overall) {
    const overallY = floorY - drawH - 58 - Math.max(0, maxTopLane) * 28;
    parts.push(dimH(ox, ox + drawW, overallY, `${totalW} mm`, floorY - drawH - 32, true));
  }

  // Collision-avoiding bottom unit-level dimension lanes
  if (dimVis.panels) {
    const botItems: DimSpanItem[] = assembly.units
      .filter((u) => u.row === 0)
      .map((u) => ({
        start: ox + u.x * k,
        end: ox + (u.x + u.width) * k,
        label: `${u.tag}: ${u.width}`,
        priority: 1,
      }));
    for (const it of packDimLanes(botItems)) {
      parts.push(dimH(it.start, it.end, floorY + 34 + it.lane * 26, it.label, floorY + 6));
    }
  }

  // Right chain row heights + overall height (lane-packed)
  const rightItems: DimSpanItem[] = [];
  if (dimVis.panels || dimVis.assemblyOffsets) {
    for (let r = 0; r < assembly.rowCount; r++) {
      const rh = assembly.rowHeights[r];
      if (!rh || rh <= 0) continue;
      const ryBot = floorY - assembly.rowStarts[r] * k;
      const ryTop = ryBot - rh * k;
      rightItems.push({ start: ryTop, end: ryBot, label: `${rh}`, priority: 1 });
    }
  }
  const packedRight = packDimLanes(rightItems);
  const maxRightLane = packedRight.reduce((m, it) => Math.max(m, it.lane), -1);
  for (const it of packedRight) {
    parts.push(dimV(it.start, it.end, ox + drawW + 30 + it.lane * 28, it.label, ox + drawW + 4));
  }
  if (dimVis.overall) {
    const rightOverallX = ox + drawW + 64 + Math.max(0, maxRightLane) * 28;
    parts.push(dimV(floorY - drawH, floorY, rightOverallX, `${totalH} mm`, ox + drawW + 34, true));
  }

  // Left shelf elevations for leftmost column unit(s) (lane-packed)
  if (dimVis.shelves) {
    const leftItems: DimSpanItem[] = [];
    const leftUnits = assembly.units.filter((u) => u.col === 0).sort((a, b) => a.y - b.y);
    for (const u of leftUnits) {
      const tickY = [u.geometry.innerBottomY, ...u.geometry.shelves.map((s) => s.y), u.geometry.innerTopY]
        .sort((a, b) => a - b)
        .filter((v, i, arr) => i === 0 || v - arr[i - 1] > 40);
      for (let i = 0; i < tickY.length - 1; i++) {
        const y1 = floorY - (u.y + tickY[i + 1]) * k;
        const y2 = floorY - (u.y + tickY[i]) * k;
        leftItems.push({ start: y1, end: y2, label: `${Math.round(tickY[i + 1] - tickY[i])}`, priority: 1 });
      }
    }
    for (const it of packDimLanes(leftItems)) {
      parts.push(dimV(it.start, it.end, ox - 32 - it.lane * 26, it.label, ox - 4));
    }
  }

  const modeTag = opts.hideMdfDoors ? " (WITHOUT MDF DOORS)" : "";
  const svg = buildA3FrameSvg({
    assembly,
    projectName: opts.projectName,
    title: `2D FRONT ELEVATION${modeTag}`,
    subtitle: "Overall widths, row stacks, toe kicks, shelves, dividers, drawers, doors & construction roles",
    sheetNumber: 2,
    totalSheets: 6,
    scaleLabel: scale.label,
    scaleDenom: scale.denom,
    dateStr: opts.dateStr ?? new Date().toISOString().slice(0, 10),
    notes: opts.notes,
    bodySvg: parts.join("\n"),
  });

  return {
    sheetNumber: 2,
    totalSheets: 6,
    id: "front",
    title: `2D Front Elevation${opts.hideMdfDoors ? " (No Doors)" : ""}`,
    subtitle: "Real geometry, internals & collision-free dimensions",
    scaleLabel: scale.label,
    svg,
    kind: "vector",
  };
}

/* ============================================================================
 * SHEET 3: 2D SIDE ELEVATION (DEPTH × HEIGHT SECTION PROFILE)
 * ============================================================================ */

export function buildSideElevationSheetSvg(assembly: SolvedAssembly, opts: AssemblyDrawingOptions): AssemblyDrawingSheet {
  const padL = 135;
  const padR = 130;
  const padT = 82;
  const padB = 110;
  const totalD = Math.max(100, assembly.bounds.totalD);
  const totalH = Math.max(100, assembly.bounds.totalH);

  // Pick representative column (deepest column stack)
  let bestCol = 0;
  let maxDepth = -1;
  for (let c = 0; c < assembly.colCount; c++) {
    const colUnits = assembly.units.filter((u) => c >= u.col && c < u.col + u.colSpan);
    const d = colUnits.reduce((m, u) => Math.max(m, u.depth), 0);
    if (d > maxDepth) {
      maxDepth = d;
      bestCol = c;
    }
  }
  const sideUnits = assembly.units
    .filter((u) => bestCol >= u.col && bestCol < u.col + u.colSpan)
    .sort((a, b) => a.y - b.y);

  const scale = pickMetricScale(totalD, totalH, VIEW_W - padL - padR, VIEW_H - padT - padB);
  const k = scale.pxPerMm;
  const drawW = totalD * k;
  const drawH = totalH * k;
  const ox = VIEW_X0 + padL + (VIEW_W - padL - padR - drawW) / 2;
  const floorY = VIEW_Y0 + padT + (VIEW_H - padT - padB - drawH) / 2 + drawH;

  const parts: string[] = [];

  // Rear wall datum (left side X = ox)
  parts.push(`<rect x="${ox - 16}" y="${floorY - drawH - 28}" width="16" height="${drawH + 28}" fill="url(#hatchWall)" stroke="#475569" stroke-width="1"/>`);
  parts.push(`<line x1="${ox}" y1="${floorY - drawH - 36}" x2="${ox}" y2="${floorY}" stroke="#0f172a" stroke-width="2.2"/>`);
  parts.push(`<text x="${ox - 24}" y="${floorY - drawH - 12}" text-anchor="end" font-family="${FONT_MONO}" font-size="9.5" font-weight="600" fill="#334155">REAR WALL</text>`);

  // Floor datum
  parts.push(`<line x1="${ox - 40}" y1="${floorY}" x2="${ox + drawW + 48}" y2="${floorY}" stroke="#0f172a" stroke-width="2.2"/>`);
  parts.push(`<text x="${ox + drawW + 46}" y="${floorY + 14}" text-anchor="end" font-family="${FONT_MONO}" font-size="9" fill="#475569">FFL ±0.00</text>`);

  // Section profile for each vertically stacked cabinet
  for (const u of sideUnits) {
    const g = u.geometry;
    const xRear = ox + u.z * k;
    const carcassW = g.carcassDepth * k;
    const frontThkPx = Math.max(2, g.frontThk * k);
    const yTop = floorY - (u.y + u.height) * k;
    const yBot = floorY - u.y * k;
    const kickPx = g.kickHeight * k;
    const kickSetPx = g.kickSetback * k;

    // Carcass section box
    const bodyTop = yTop;
    const bodyH = Math.max(2, yBot - yTop - kickPx);
    parts.push(`<rect x="${xRear}" y="${bodyTop}" width="${carcassW}" height="${bodyH}" fill="#ffffff" stroke="#0f172a" stroke-width="1.8"/>`);

    // Back panel thickness + inset
    if (g.hasBack) {
      const bx = xRear + g.backInsetFromRear * k;
      const bw = Math.max(1.8, g.backThk * k);
      parts.push(`<rect x="${bx}" y="${bodyTop + g.bodyThk * k}" width="${bw}" height="${Math.max(2, bodyH - g.bodyThk * 2 * k)}" fill="#94a3b8" stroke="#1e293b" stroke-width="0.7"/>`);
    }

    // Toe kick setback
    if (kickPx > 0) {
      const kx = xRear;
      const kw = Math.max(12, carcassW - kickSetPx);
      parts.push(`<rect x="${kx}" y="${yBot - kickPx}" width="${kw}" height="${kickPx}" fill="#e2e8f0" stroke="#334155" stroke-width="1.2"/>`);
      if (kickPx > 10 && kw > 55) {
        parts.push(`<text x="${kx + kw / 2}" y="${yBot - kickPx / 2 + 3.5}" text-anchor="middle" font-family="${FONT_MONO}" font-size="8.5" fill="#334155">SETBACK ${fmtMm(g.kickSetback)}</text>`);
      }
    }

    // Shelves in side section
    for (const sh of g.shelves) {
      const sy = floorY - (u.y + sh.y) * k;
      const shH = Math.max(1.5, sh.thickness * k);
      const sx = xRear + (g.hasBack ? g.backInsetFromRear + g.backThk : 0) * k;
      const sd = Math.max(12, (g.carcassDepth - sh.frontSetback - (g.hasBack ? g.backInsetFromRear + g.backThk : 0)) * k);
      parts.push(`<rect x="${sx}" y="${sy - shH / 2}" width="${sd}" height="${shH}" fill="#64748b" stroke="#0f172a" stroke-width="0.7"/>`);
    }

    // Drawers in side section (box depth)
    for (const dr of g.drawers) {
      const dyTop = floorY - (u.y + dr.y + dr.frontH) * k;
      const boxHpx = Math.max(6, dr.boxH * k);
      const boxDpx = Math.min(carcassW - 6, dr.boxD * k);
      const boxX = xRear + carcassW - boxDpx - 2;
      parts.push(`<rect x="${boxX}" y="${dyTop + (dr.frontH * k - boxHpx) / 2}" width="${boxDpx}" height="${boxHpx}" fill="#e0f2fe" fill-opacity="0.65" stroke="#0369a1" stroke-width="0.9" stroke-dasharray="4 3"/>`);
      if (boxHpx > 12 && boxDpx > 65) {
        parts.push(`<text x="${boxX + boxDpx / 2}" y="${dyTop + (dr.frontH * k) / 2 + 3}" text-anchor="middle" font-family="${FONT_MONO}" font-size="8.2" fill="#0c4a6e">BOX D${Math.round(dr.boxD)}</text>`);
      }
      // Drawer front plate
      parts.push(`<rect x="${xRear + carcassW}" y="${dyTop}" width="${frontThkPx}" height="${dr.frontH * k}" fill="#0284c7" fill-opacity="0.35" stroke="#0284c7" stroke-width="0.9"/>`);
    }

    // Door front plate
    if (g.doors.length > 0 && g.drawers.length === 0) {
      parts.push(`<rect x="${xRear + carcassW}" y="${bodyTop + 2}" width="${frontThkPx}" height="${Math.max(4, bodyH - 4)}" fill="#0284c7" fill-opacity="0.28" stroke="#0284c7" stroke-width="1"/>`);
    } else if (g.doors.length > 0) {
      parts.push(`<line x1="${xRear + carcassW + frontThkPx}" y1="${bodyTop + 2}" x2="${xRear + carcassW + frontThkPx}" y2="${bodyTop + bodyH - 2}" stroke="#0284c7" stroke-width="1" stroke-dasharray="5 3"/>`);
    }

    // Label callout
    parts.push(calloutBadge(xRear + carcassW / 2, bodyTop + Math.min(30, bodyH * 0.25), u.tag));
    if (bodyH > 70 && carcassW > 80) {
      parts.push(`<text x="${xRear + carcassW / 2}" y="${bodyTop + Math.min(48, bodyH * 0.25 + 19)}" text-anchor="middle" font-family="${FONT_MONO}" font-size="8.8" fill="#334155">Carcass ${Math.round(g.carcassDepth)} · Back ${fmtMm(g.backThk)}mm</text>`);
    }

    // Depth dim per unit
    parts.push(dimH(xRear, xRear + u.depth * k, yTop - 22, `${u.tag} D ${u.depth}`, yTop - 4));
  }

  // Overall Depth at bottom & Height at right
  parts.push(dimH(ox, ox + drawW, floorY + 38, `TOTAL DEPTH ${totalD} mm`, floorY + 6, true));
  for (let r = 0; r < assembly.rowCount; r++) {
    const rh = assembly.rowHeights[r];
    if (!rh || rh <= 0) continue;
    const ryBot = floorY - assembly.rowStarts[r] * k;
    const ryTop = ryBot - rh * k;
    parts.push(dimV(ryTop, ryBot, ox + drawW + 30, `${rh}`, ox + drawW + 6));
  }
  parts.push(dimV(floorY - drawH, floorY, ox + drawW + 68, `${totalH} mm`, ox + drawW + 34, true));

  const svg = buildA3FrameSvg({
    assembly,
    projectName: opts.projectName,
    title: "2D SIDE ELEVATION / SECTION",
    subtitle: `Section through Column ${bestCol + 1} · Depth, height, toe kick setback, back inset & drawer depths`,
    sheetNumber: 3,
    totalSheets: 6,
    scaleLabel: scale.label,
    scaleDenom: scale.denom,
    dateStr: opts.dateStr ?? new Date().toISOString().slice(0, 10),
    notes: opts.notes,
    bodySvg: parts.join("\n"),
  });

  return {
    sheetNumber: 3,
    totalSheets: 6,
    id: "side",
    title: "2D Side Elevation",
    subtitle: "Height & depth section with kick/back details",
    scaleLabel: scale.label,
    svg,
    kind: "vector",
  };
}

/* ============================================================================
 * SHEET 4: 2D TOP PLAN (FOOTPRINTS, X/Z POSITIONS & WALL DATUM)
 * ============================================================================ */

export function buildTopPlanSheetSvg(assembly: SolvedAssembly, opts: AssemblyDrawingOptions): AssemblyDrawingSheet {
  const padL = 135;
  const padR = 130;
  const padT = 110;
  const padB = 115;
  const totalW = Math.max(100, assembly.bounds.totalW);
  const totalD = Math.max(100, assembly.bounds.totalD);

  const scale = pickMetricScale(totalW, totalD, VIEW_W - padL - padR, VIEW_H - padT - padB);
  const k = scale.pxPerMm;
  const drawW = totalW * k;
  const drawD = totalD * k;
  const ox = VIEW_X0 + padL + (VIEW_W - padL - padR - drawW) / 2;
  const wallY = VIEW_Y0 + padT + (VIEW_H - padT - padB - drawD) / 2;

  const parts: string[] = [];

  // Rear wall hatching above Z = 0
  parts.push(`<rect x="${ox - 32}" y="${wallY - 22}" width="${drawW + 64}" height="22" fill="url(#hatchWall)" stroke="#475569" stroke-width="1"/>`);
  parts.push(`<line x1="${ox - 36}" y1="${wallY}" x2="${ox + drawW + 36}" y2="${wallY}" stroke="#0f172a" stroke-width="2.5"/>`);
  parts.push(`<text x="${ox - 32}" y="${wallY - 28}" font-family="${FONT_MONO}" font-size="9.5" font-weight="600" fill="#334155">REAR WALL DATUM · Z = 0 mm (${depthAlignLabel(assembly.depthAlign, assembly.customDepthOffsetMm)})</text>`);

  // Empty alcove slots in plan view
  for (const es of assembly.emptySlots) {
    if (es.row !== 0) continue;
    const ex = ox + es.x * k;
    parts.push(`<rect x="${ex}" y="${wallY}" width="${es.w * k}" height="${drawD}" fill="url(#hatchEmpty)" stroke="#94a3b8" stroke-width="1" stroke-dasharray="5 4"/>`);
    parts.push(`<text x="${ex + (es.w * k) / 2}" y="${wallY + drawD / 2 + 4}" text-anchor="middle" font-family="${FONT_MONO}" font-size="9.5" fill="#64748b">EMPTY ${es.w}</text>`);
  }

  // Draw bottom row cabinets solidly, upper row units as dashed overlays if different depth
  const sortedUnits = [...assembly.units].sort((a, b) => a.row - b.row || a.x - b.x);
  for (const u of sortedUnits) {
    const ux = ox + u.x * k;
    const uy = wallY + u.z * k;
    const uw = u.width * k;
    const ud = u.depth * k;
    const g = u.geometry;
    const isUpper = u.row > 0;
    const ft = Math.max(2, g.frontThk * k);

    parts.push(`<rect x="${ux}" y="${uy}" width="${uw}" height="${ud}" fill="${isUpper ? "none" : "#f8fafc"}" stroke="${isUpper ? "#0284c7" : "#0f172a"}" stroke-width="${isUpper ? 1.2 : 1.8}" ${isUpper ? 'stroke-dasharray="6 4"' : ""}/>`);

    if (!isUpper) {
      // Front face / door projection bar
      parts.push(`<rect x="${ux}" y="${uy + ud - ft}" width="${uw}" height="${ft}" fill="#0284c7" fill-opacity="0.28" stroke="#0284c7" stroke-width="0.9"/>`);
      // Vertical divider ticks inside plan footprint
      for (const dv of g.verticalDividers) {
        const dx = ux + dv.x * k;
        parts.push(`<line x1="${dx}" y1="${uy + 3}" x2="${dx}" y2="${uy + ud - ft - 2}" stroke="#64748b" stroke-width="0.9" stroke-dasharray="3 2"/>`);
      }
      parts.push(calloutBadge(ux + uw / 2, uy + ud * 0.44, u.tag));
      if (uw > 85 && ud > 75) {
        parts.push(`<text x="${ux + uw / 2}" y="${uy + ud * 0.44 + 21}" text-anchor="middle" font-family="${FONT_MONO}" font-size="9" fill="#334155">X:${u.x} · Z:${u.z}</text>`);
        parts.push(`<text x="${ux + uw / 2}" y="${uy + ud * 0.44 + 33}" text-anchor="middle" font-family="${FONT_MONO}" font-size="8.5" fill="#475569">${u.width} × ${u.depth}</text>`);
      }
    } else {
      // Offset tag lightly for stacked units so they don't overwrite base tag
      parts.push(calloutBadge(ux + uw / 2, uy + ud * 0.72, u.tag, true));
    }
  }

  // Front chain dims
  for (let c = 0; c < assembly.colCount; c++) {
    const cw = assembly.colWidths[c];
    if (!cw || cw <= 0) continue;
    const cx1 = ox + assembly.colStarts[c] * k;
    parts.push(dimH(cx1, cx1 + cw * k, wallY + drawD + 32, `${cw}`, wallY + drawD + 6));
  }
  parts.push(dimH(ox, ox + drawW, wallY + drawD + 66, `${totalW} mm`, wallY + drawD + 36, true));

  // Right depth dimension
  parts.push(dimV(wallY, wallY + drawD, ox + drawW + 40, `${totalD} mm`, ox + drawW + 8, true));

  // Legend below wall datum
  const legY = wallY + drawD + 100;
  parts.push(`<g>
    <rect x="${ox}" y="${legY - 8}" width="16" height="10" fill="#f8fafc" stroke="#0f172a" stroke-width="1.4"/>
    <text x="${ox + 22}" y="${legY}" font-family="${FONT_SANS}" font-size="10" fill="#334155">Base / Lower Unit Footprint</text>
    <rect x="${ox + 210}" y="${legY - 8}" width="16" height="10" fill="none" stroke="#0284c7" stroke-width="1.2" stroke-dasharray="4 3"/>
    <text x="${ox + 232}" y="${legY}" font-family="${FONT_SANS}" font-size="10" fill="#334155">Stacked Upper Unit (Row 2+)</text>
    <rect x="${ox + 420}" y="${legY - 8}" width="16" height="10" fill="#0284c7" fill-opacity="0.3" stroke="#0284c7" stroke-width="0.9"/>
    <text x="${ox + 442}" y="${legY}" font-family="${FONT_SANS}" font-size="10" fill="#334155">Front / Door Thickness</text>
  </g>`);

  const svg = buildA3FrameSvg({
    assembly,
    projectName: opts.projectName,
    title: "2D TOP PLAN",
    subtitle: "Cabinet footprints, wall datum, X/Z coordinates, depth projection & stacked overlays",
    sheetNumber: 4,
    totalSheets: 6,
    scaleLabel: scale.label,
    scaleDenom: scale.denom,
    dateStr: opts.dateStr ?? new Date().toISOString().slice(0, 10),
    notes: opts.notes,
    bodySvg: parts.join("\n"),
  });

  return {
    sheetNumber: 4,
    totalSheets: 6,
    id: "top",
    title: "2D Top Plan",
    subtitle: "Footprints, positions & wall datum",
    scaleLabel: scale.label,
    svg,
    kind: "vector",
  };
}

/* ============================================================================
 * SHEETS 1, 5, 6: HIGH-DPI 3D CAPTURE PLATES + SCHEDULES / LEGENDS
 * ============================================================================ */

function buildScheduleTableSvg(assembly: SolvedAssembly, x: number, y: number, w: number): string {
  const rowH = 24;
  const cols = [0, 56, 224, 340, 456, 560];
  const header = `<rect x="${x}" y="${y}" width="${w}" height="${rowH}" fill="#0f172a"/>
    <text x="${x + cols[0] + 8}" y="${y + 16}" font-family="${FONT_MONO}" font-size="9.5" font-weight="700" fill="#ffffff">TAG</text>
    <text x="${x + cols[1] + 8}" y="${y + 16}" font-family="${FONT_MONO}" font-size="9.5" font-weight="700" fill="#ffffff">CABINET</text>
    <text x="${x + cols[2] + 8}" y="${y + 16}" font-family="${FONT_MONO}" font-size="9.5" font-weight="700" fill="#ffffff">W×H×D (MM)</text>
    <text x="${x + cols[3] + 8}" y="${y + 16}" font-family="${FONT_MONO}" font-size="9.5" font-weight="700" fill="#ffffff">POS X/Y/Z</text>
    <text x="${x + cols[4] + 8}" y="${y + 16}" font-family="${FONT_MONO}" font-size="9.5" font-weight="700" fill="#ffffff">SHF/DRW/DIV</text>
    <text x="${x + cols[5] + 8}" y="${y + 16}" font-family="${FONT_MONO}" font-size="9.5" font-weight="700" fill="#ffffff">PARTS</text>`;

  const shown = assembly.units.slice(0, 14);
  const rows = shown.map((u, idx) => {
    const ry = y + rowH * (idx + 1);
    const fill = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
    return `<rect x="${x}" y="${ry}" width="${w}" height="${rowH}" fill="${fill}" stroke="#cbd5e1" stroke-width="0.6"/>
      <text x="${x + cols[0] + 8}" y="${ry + 16}" font-family="${FONT_MONO}" font-size="10" font-weight="700" fill="#0284c7">${esc(u.tag)}</text>
      <text x="${x + cols[1] + 8}" y="${ry + 16}" font-family="${FONT_SANS}" font-size="10" fill="#0f172a">${esc(u.cabinet.name.slice(0, 22))}</text>
      <text x="${x + cols[2] + 8}" y="${ry + 16}" font-family="${FONT_MONO}" font-size="9.5" fill="#334155">${u.width}×${u.height}×${u.depth}</text>
      <text x="${x + cols[3] + 8}" y="${ry + 16}" font-family="${FONT_MONO}" font-size="9.5" fill="#475569">${u.x}/${u.y}/${u.z}</text>
      <text x="${x + cols[4] + 8}" y="${ry + 16}" font-family="${FONT_MONO}" font-size="9.5" fill="#334155">${u.geometry.shelves.length}/${u.geometry.drawers.length}/${u.geometry.verticalDividers.length}</text>
      <text x="${x + cols[5] + 8}" y="${ry + 16}" font-family="${FONT_MONO}" font-size="9.5" fill="#0f172a">${u.geometry.partCount}</text>`;
  }).join("\n");

  return `<g>${header}${rows}</g>`;
}

function buildImagePlateSvg(params: {
  assembly: SolvedAssembly;
  opts: AssemblyDrawingOptions;
  sheetNumber: number;
  id: "iso" | "xray" | "exploded";
  title: string;
  subtitle: string;
  pngDataUrl?: string;
  sidePanelTitle: string;
  showSchedule?: boolean;
  showNeighbors?: boolean;
}): AssemblyDrawingSheet {
  const { assembly, opts, sheetNumber, id, title, subtitle, pngDataUrl, sidePanelTitle, showSchedule, showNeighbors } = params;
  const imgW = 910;
  const imgH = VIEW_H - 12;
  const imgX = VIEW_X0;
  const imgY = VIEW_Y0 + 6;
  const sideX = imgX + imgW + 22;
  const sideW = VIEW_X1 - sideX;

  const imageSvg = pngDataUrl
    ? `<rect x="${imgX}" y="${imgY}" width="${imgW}" height="${imgH}" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
       <image href="${pngDataUrl}" x="${imgX + 4}" y="${imgY + 4}" width="${imgW - 8}" height="${imgH - 8}" preserveAspectRatio="xMidYMid meet"/>`
    : `<rect x="${imgX}" y="${imgY}" width="${imgW}" height="${imgH}" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.2" stroke-dasharray="6 4"/>
       <text x="${imgX + imgW / 2}" y="${imgY + imgH / 2 - 8}" text-anchor="middle" font-family="${FONT_SANS}" font-size="16" font-weight="700" fill="#334155">3D WebGL Capture Pending</text>
       <text x="${imgX + imgW / 2}" y="${imgY + imgH / 2 + 16}" text-anchor="middle" font-family="${FONT_SANS}" font-size="12" fill="#64748b">Click "Generate Drawings" or "Refresh 3D Captures" to render live geometry.</text>`;

  const sideLines: string[] = [];
  sideLines.push(`<text x="${sideX}" y="${imgY + 18}" font-family="${FONT_SANS}" font-size="11.5" font-weight="700" fill="#0f172a" letter-spacing="0.6">${esc(sidePanelTitle)}</text>`);
  sideLines.push(`<line x1="${sideX}" y1="${imgY + 26}" x2="${sideX + sideW}" y2="${imgY + 26}" stroke="#0f172a" stroke-width="1.2"/>`);

  // Overall dimension callout boxes
  sideLines.push(`<rect x="${sideX}" y="${imgY + 38}" width="${sideW}" height="64" rx="4" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>`);
  sideLines.push(`<text x="${sideX + 12}" y="${imgY + 56}" font-family="${FONT_SANS}" font-size="9.5" font-weight="600" fill="#64748b" letter-spacing="0.8">OVERALL ASSEMBLY DIMENSIONS</text>`);
  sideLines.push(`<text x="${sideX + 12}" y="${imgY + 85}" font-family="${FONT_MONO}" font-size="22" font-weight="700" fill="#0f172a">${assembly.bounds.totalW} × ${assembly.bounds.totalH} × ${assembly.bounds.totalD} mm</text>`);

  if (showSchedule) {
    sideLines.push(buildScheduleTableSvg(assembly, sideX, imgY + 120, sideW));
  } else if (showNeighbors) {
    const items = assembly.relationshipLines.slice(0, 22);
    sideLines.push(`<text x="${sideX}" y="${imgY + 132}" font-family="${FONT_SANS}" font-size="10.5" font-weight="700" fill="#334155">INSTALLATION RELATIONSHIPS</text>`);
    items.forEach((line, idx) => {
      sideLines.push(`<text x="${sideX + 8}" y="${imgY + 158 + idx * 24}" font-family="${FONT_MONO}" font-size="11" fill="#1e293b">• ${esc(line)}</text>`);
    });
    if (items.length === 0) {
      sideLines.push(`<text x="${sideX + 8}" y="${imgY + 158}" font-family="${FONT_SANS}" font-size="11" fill="#64748b">Single standalone cabinet unit.</text>`);
    }
  } else {
    // X-Ray internal construction summary
    sideLines.push(`<text x="${sideX}" y="${imgY + 132}" font-family="${FONT_SANS}" font-size="10.5" font-weight="700" fill="#334155">INTERNAL CONSTRUCTION LEGEND</text>`);
    const legendItems = [
      "Translucent outer carcass, back, kick & door planes",
      "Solid opaque interior shelves, drawers & vertical dividers",
      "Crisp wireframe edge outlines for overlapping seams",
    ];
    legendItems.forEach((txt, idx) => {
      sideLines.push(`<text x="${sideX + 8}" y="${imgY + 156 + idx * 22}" font-family="${FONT_SANS}" font-size="11" fill="#334155">• ${esc(txt)}</text>`);
    });
    sideLines.push(buildScheduleTableSvg(assembly, sideX, imgY + 236, sideW));
  }

  const svg = buildA3FrameSvg({
    assembly,
    projectName: opts.projectName,
    title,
    subtitle,
    sheetNumber,
    totalSheets: 6,
    scaleLabel: "NTS",
    dateStr: opts.dateStr ?? new Date().toISOString().slice(0, 10),
    notes: opts.notes,
    bodySvg: `${imageSvg}\n${sideLines.join("\n")}`,
  });

  return {
    sheetNumber,
    totalSheets: 6,
    id,
    title,
    subtitle,
    scaleLabel: "NTS",
    svg,
    kind: "capture",
  };
}

/* ============================================================================
 * FULL 6-SHEET A3 LANDSCAPE CAD PACK
 * ============================================================================ */

export function generateAssemblyDrawingPack(
  assembly: SolvedAssembly,
  opts: AssemblyDrawingOptions,
): AssemblyDrawingSheet[] {
  const captures = opts.captures ?? {};
  const sheet1 = buildImagePlateSvg({
    assembly,
    opts,
    sheetNumber: 1,
    id: "iso",
    title: "3D ISOMETRIC OVERVIEW",
    subtitle: "Combined wardrobe / run perspective with overall dimensions & cabinet schedule",
    pngDataUrl: captures.isoPng,
    sidePanelTitle: "CABINET SCHEDULE & BOUNDS",
    showSchedule: true,
  });
  const sheet2 = buildFrontElevationSheetSvg(assembly, opts);
  const sheet3 = buildSideElevationSheetSvg(assembly, opts);
  const sheet4 = buildTopPlanSheetSvg(assembly, opts);
  const sheet5 = buildImagePlateSvg({
    assembly,
    opts,
    sheetNumber: 5,
    id: "xray",
    title: "3D X-RAY INTERNAL VIEW",
    subtitle: "Translucent outer carcass & doors revealing solid shelves, drawers & partitions",
    pngDataUrl: captures.xrayPng,
    sidePanelTitle: "INTERNAL CONSTRUCTION",
  });
  const sheet6 = buildImagePlateSvg({
    assembly,
    opts,
    sheetNumber: 6,
    id: "exploded",
    title: "3D EXPLODED ASSEMBLY",
    subtitle: "Separated cabinet positions with callout numbers & installation sequence",
    pngDataUrl: captures.explodedPng,
    sidePanelTitle: "ASSEMBLY SEQUENCE",
    showNeighbors: true,
  });

  return [sheet1, sheet2, sheet3, sheet4, sheet5, sheet6];
}

/* ============================================================================
 * EXPORT HELPERS: 6-PAGE A3 LANDSCAPE PDF/PRINT, SVG & HIGH-DPI PNG
 * ============================================================================ */

export function getAssemblyReportFilename(groupOrRunName: string, suffix = "Report", ext = "html"): string {
  return sanitizeExportFilename(groupOrRunName, suffix, ext);
}

export function buildAssemblyPdfPackHtml(sheets: AssemblyDrawingSheet[], docTitle: string): string {
  const pages = sheets
    .map(
      (s) => `<section class="a3-page">${s.svg}</section>`,
    )
    .join("\n");
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>${esc(docTitle)}</title>
  <style>
    @page { size: A3 landscape; margin: 0; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: #e2e8f0; }
    .a3-page {
      width: 420mm;
      height: 297mm;
      margin: 0 auto;
      background: #ffffff;
      overflow: hidden;
      page-break-after: always;
      break-after: page;
    }
    .a3-page:last-child { page-break-after: auto; break-after: auto; }
    .a3-page svg { width: 100%; height: 100%; display: block; }
    @media print {
      html, body { background: #ffffff; }
      .a3-page { margin: 0; box-shadow: none; }
    }
  </style>
</head>
<body>
  ${pages}
  <script>
    window.addEventListener("load", function () {
      setTimeout(function () { window.print(); }, 220);
    });
  </script>
</body>
</html>`;
}

export function printAssemblyPdfPack(sheets: AssemblyDrawingSheet[], runName: string, groupName?: string) {
  const baseName = groupName?.trim() || runName;
  const safeTitle = sanitizeExportFilename(baseName, "Report", "pdf").replace(/\.pdf$/i, "");
  openPrintWindow(buildAssemblyPdfPackHtml(sheets, `${safeTitle} — A3 CAD Drawing Pack`));
}

export function downloadAssemblySheetSvg(sheet: AssemblyDrawingSheet, runName: string, groupName?: string) {
  const name = nextExportFilename(groupName?.trim() || runName, `S${sheet.sheetNumber}_${sheet.id}`, "svg");
  downloadRaw(name, sheet.svg, "image/svg+xml;charset=utf-8");
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  const comma = dataUrl.indexOf(",");
  if (comma === -1) return null;
  const header = dataUrl.slice(0, comma);
  const b64 = dataUrl.slice(comma + 1);
  const mimeMatch = header.match(/data:([^;]+);/);
  const mime = mimeMatch ? mimeMatch[1] : "image/png";
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export async function downloadAssemblySheetPng(sheet: AssemblyDrawingSheet, runName: string, width = 3360, groupName?: string): Promise<boolean> {
  const pngUrl = await svgToPngDataUrl(sheet.svg, width);
  const blob = dataUrlToBlob(pngUrl);
  if (!blob) return false;
  const name = nextExportFilename(groupName?.trim() || runName, `S${sheet.sheetNumber}_${sheet.id}`, "png");
  downloadBlob(name, blob);
  return true;
}

/* ============================================================================
 * CAD TOP-DOWN FLOOR PLAN (STRAIGHT, L-LEFT, L-RIGHT, OR U-SHAPE)
 * ============================================================================ */

export function buildMultiWallTopPlanSvg(
  multi: SolvedMultiWallAssembly,
  projectName: string,
  opts?: { constructionColorMode?: boolean },
): string {
  const W = 1280;
  const H = 680;
  const padL = 120;
  const padR = 120;
  const padT = 110;
  const padB = 110;
  const rb = multi.roomBounds;
  const totalW = Math.max(400, rb.totalW);
  const totalD = Math.max(400, rb.totalD);
  const k = Math.min((W - padL - padR) / totalW, (H - padT - padB) / totalD);
  const drawW = totalW * k;
  const drawD = totalD * k;
  const ox = padL + (W - padL - padR - drawW) / 2;
  const oy = padT + (H - padT - padB - drawD) / 2;

  const out: string[] = [];
  const cc = Boolean(opts?.constructionColorMode);
  const wallFill = "url(#hatchWall)";

  if (cc) out.push(constructionLegendSvg(38, 66, true));

  // Structural room walls matching active shape
  out.push(`<rect x="${ox - 20}" y="${oy - 20}" width="${drawW + 40}" height="20" fill="${wallFill}" stroke="#334155" stroke-width="1.4"/>`);
  if (multi.activeWalls.includes("left")) {
    out.push(`<rect x="${ox - 20}" y="${oy}" width="20" height="${drawD + 16}" fill="${wallFill}" stroke="#334155" stroke-width="1.4"/>`);
  }
  if (multi.activeWalls.includes("right")) {
    out.push(`<rect x="${ox + drawW}" y="${oy}" width="20" height="${drawD + 16}" fill="${wallFill}" stroke="#334155" stroke-width="1.4"/>`);
  }

  // Draw each wall unit using its true world { worldX, worldZ, rotDeg }
  const lowerUnits = [...multi.worldUnits].filter((u) => u.row === 0);
  const upperUnits = [...multi.worldUnits].filter((u) => u.row > 0);
  const drawUnitFootprint = (u: (typeof multi.worldUnits)[number], isUpper: boolean) => {
    let minX = u.worldX;
    let maxX = u.worldX;
    let minZ = u.worldZ;
    let maxZ = u.worldZ;
    if (u.rotDeg === 0) {
      maxX = u.worldX + u.width;
      maxZ = u.worldZ + u.depth;
    } else if (u.rotDeg === -90) {
      maxX = u.worldX + u.depth;
      minZ = u.worldZ - u.width;
      maxZ = u.worldZ;
    } else {
      minX = u.worldX - u.depth;
      maxX = u.worldX;
      maxZ = u.worldZ + u.width;
    }
    const rx = ox + minX * k;
    const ry = oy + minZ * k;
    const rw = Math.max(8, (maxX - minX) * k);
    const rh = Math.max(8, (maxZ - minZ) * k);
    const baseFill = isUpper
      ? "none"
      : cc
        ? u.construction.ruleKind === "horizontal-overpass"
          ? CONSTRUCTION_COLORS.overpassFill
          : CONSTRUCTION_COLORS.innerFill
        : "#f8fafc";
    const baseStroke = isUpper
      ? "#0284c7"
      : cc
        ? u.construction.ruleKind === "horizontal-overpass"
          ? CONSTRUCTION_COLORS.overpass
          : CONSTRUCTION_COLORS.inner
        : "#0f172a";

    out.push(`<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="${baseFill}" stroke="${baseStroke}" stroke-width="${isUpper ? 1.4 : 2.1}" ${isUpper ? 'stroke-dasharray="6 4"' : ""}/>`);

    if (!isUpper) {
      const f = Math.max(3, 18 * k);
      if (u.rotDeg === 0) out.push(`<rect x="${rx}" y="${ry + rh - f}" width="${rw}" height="${f}" fill="#0284c7" fill-opacity="0.35"/>`);
      else if (u.rotDeg === -90) out.push(`<rect x="${rx + rw - f}" y="${ry}" width="${f}" height="${rh}" fill="#0284c7" fill-opacity="0.35"/>`);
      else out.push(`<rect x="${rx}" y="${ry}" width="${f}" height="${rh}" fill="#0284c7" fill-opacity="0.35"/>`);
      out.push(calloutBadge(rx + rw / 2, ry + rh / 2 - (rh > 52 ? 7 : 0), u.tag, rw < 46 || rh < 46));
      if (rw > 60 && rh > 48) {
        out.push(`<text x="${rx + rw / 2}" y="${ry + rh / 2 + 16}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.2" font-weight="700" fill="#1e293b">${u.width}×${u.depth}${u.z ? ` · Z${u.z}` : ""}</text>`);
      }
    }
  };
  lowerUnits.forEach((u) => drawUnitFootprint(u, false));
  upperUnits.forEach((u) => drawUnitFootprint(u, true));

  // Bold overall & leg dimensions
  out.push(dimH(ox, ox + drawW, oy - 48, `TOTAL WIDTH ${totalW} mm`, oy - 22, true));
  if (rb.leftLen > 0) {
    out.push(dimV(oy + rb.leftStartZ * k, oy + (rb.leftStartZ + rb.leftLen) * k, ox - 52, `LEFT ${rb.leftLen}`, ox - 22));
  }
  if (rb.rightLen > 0) {
    out.push(dimV(oy + rb.rightStartZ * k, oy + (rb.rightStartZ + rb.rightLen) * k, ox + drawW + 52, `RIGHT ${rb.rightLen}`, ox + drawW + 22));
  }
  out.push(dimV(oy, oy + drawD, ox + drawW + (rb.rightLen > 0 ? 86 : 48), `DEPTH ${totalD} mm`, ox + drawW + 22, true));
  if (rb.backLen > 0 && multi.shape !== "straight") {
    out.push(dimH(ox + rb.backStartX * k, ox + (rb.backStartX + rb.backLen) * k, oy + drawD + 44, `BACK ${rb.backLen} mm`, oy + drawD + 6));
  }

  const shapeLabel =
    multi.shape === "u-shape" ? "U-Shape Kitchen Plan"
    : multi.shape === "l-left" ? "L-Shape Plan (Back + Left)"
    : multi.shape === "l-right" ? "L-Shape Plan (Back + Right)"
    : "CAD Top Plan";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  ${arrowDefs()}
  <rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff"/>
  <rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="#0f172a" stroke-width="1.6"/>
  <text x="40" y="50" font-family="${FONT_SANS}" font-size="22" font-weight="700" fill="#0f172a">${esc(shapeLabel)}</text>
  <text x="${W - 40}" y="50" text-anchor="end" font-family="${FONT_MONO}" font-size="13" font-weight="700" fill="#334155">${esc(projectName)} · ${totalW}×${totalD} mm · ${depthAlignLabel(multi.walls.back.depthAlign, multi.walls.back.customDepthOffsetMm)}</text>
  ${out.join("\n")}
</svg>`;
}

/* ============================================================================
 * STANDALONE FULL HTML CAD STUDIO REPORT (ZERO HAND SKETCH, MDF DUAL VIEWS)
 * ============================================================================ */

export function buildAssemblyHtmlReport(
  multi: SolvedMultiWallAssembly,
  opts: AssemblyDrawingOptions,
): string {
  const dateStr = opts.dateStr ?? new Date().toISOString().slice(0, 10);
  const fv = opts.fourViews ?? {};
  const shapeText =
    multi.shape === "u-shape" ? "U-Shape (3 Walls)"
    : multi.shape === "l-left" ? "L-Shape (Back + Left)"
    : multi.shape === "l-right" ? "L-Shape (Back + Right)"
    : "Straight Wall";
  const ts = multi.thicknessSummary;
  const rb = multi.roomBounds;
  const hasMdf = multi.worldUnits.some((u) => cabinetHasMdfDoors(u.cabinet));
  const alignText = depthAlignLabel(multi.walls.back.depthAlign, multi.walls.back.customDepthOffsetMm);

  const viewCardsList = [
    { label: "01 · TOP VIEW", src: fv.topPng, sub: "Overhead footprint & depth alignment" },
    { label: "02 · LEFT VIEW", src: fv.leftPng, sub: "Side elevation & depth profile" },
    { label: "03 · ISOMETRIC VIEW", src: fv.isoPng, sub: "3/4 studio perspective" },
    { label: "04 · FRONT VIEW (WITH DOORS)", src: fv.frontPng, sub: "Primary elevation & external fronts" },
  ];
  if (fv.backPng) {
    viewCardsList.push({
      label: "05 · BACK VIEW",
      src: fv.backPng,
      sub: "Rear panel & backing construction",
    });
  }
  if (fv.rightPng) {
    viewCardsList.push({
      label: "06 · RIGHT VIEW",
      src: fv.rightPng,
      sub: "Right-side profile & return depth",
    });
  }
  if (hasMdf && fv.frontNoDoorsPng) {
    viewCardsList.push({
      label: `${String(viewCardsList.length + 1).padStart(2, "0")} · FRONT VIEW (WITHOUT MDF DOORS)`,
      src: fv.frontNoDoorsPng,
      sub: "Internal shelves, dividers & drawers exposed",
    });
  }
  const viewCards = viewCardsList
    .map(
      (v) => `<div class="view-card">
        <div class="view-head"><strong>${esc(v.label)}</strong><span>${esc(v.sub)}</span></div>
        ${v.src ? `<img src="${v.src}" alt="${esc(v.label)}"/>` : `<div class="view-empty">Re-run Generate HTML Report to capture this 3D angle.</div>`}
      </div>`,
    )
    .join("\n");

  const wallCaptureCards =
    fv.wallCaptures && fv.wallCaptures.length > 0
      ? `<section class="card page-break">
          <div class="sec-head">
            <h2>Captured Wall Front Elevations (3D Camera)</h2>
            <span>${fv.wallCaptures.length} wall(s) · True inward normal orientation</span>
          </div>
          <div class="views-grid">
            ${fv.wallCaptures
              .map(
                (wc) => `<div class="view-card">
                  <div class="view-head"><strong>${esc(wc.label.toUpperCase())}</strong><span>Wall-normal elevation</span></div>
                  <img src="${wc.png}" alt="${esc(wc.label)}"/>
                </div>`,
              )
              .join("\n")}
          </div>
        </section>`
      : "";

  const planCadSvg = buildMultiWallTopPlanSvg(multi, opts.projectName, {
    constructionColorMode: opts.constructionColorMode,
  });

  const wallSections = multi.activeWalls
    .filter((w) => multi.walls[w].units.length > 0)
    .map((w) => {
      const wa = multi.walls[w];
      const wLabel = w === "back" ? "Back Wall" : w === "left" ? "Left Wall" : "Right Wall";
      const cadSheet = buildFrontElevationSheetSvg(wa, {
        ...opts,
        hideMdfDoors: false,
        dateStr,
      });
      const wallHasMdf = wa.units.some((u) => cabinetHasMdfDoors(u.cabinet));
      const noDoorsSheet = wallHasMdf
        ? buildFrontElevationSheetSvg(wa, {
            ...opts,
            hideMdfDoors: true,
            dateStr,
          })
        : null;
      return `<section class="card page-break">
        <div class="sec-head">
          <h2>${esc(wLabel)} CAD Elevation — With Doors</h2>
          <span>${wa.bounds.totalW} × ${wa.bounds.totalH} × ${wa.bounds.totalD} mm · Scale ${esc(cadSheet.scaleLabel)}</span>
        </div>
        <div class="svg-frame">${cadSheet.svg}</div>
        ${
          noDoorsSheet
            ? `<div class="sec-head" style="margin-top:18px">
                <h2>${esc(wLabel)} CAD Elevation — Without MDF Doors (Internal Structure)</h2>
                <span>Shelves, partitions, drawers &amp; internal spacing</span>
              </div>
              <div class="svg-frame">${noDoorsSheet.svg}</div>`
            : ""
        }
      </section>`;
    })
    .join("\n");

  const scheduleRows = multi.worldUnits
    .map((u) => {
      const doorStyles = (u.cabinet.rows ?? [])
        .flatMap((r) => r.columns.map((c) => (c.door ? describeDoorStyle(c.door) : "")))
        .filter(Boolean);
      const uniqueStyles = [...new Set(doorStyles)].join(" · ") || "Open / Drawers";
      return `<tr>
        <td class="tag">${esc(u.tag)}</td>
        <td class="mono cap">${esc(u.wall)}</td>
        <td><strong>${esc(u.cabinet.name)}</strong></td>
        <td class="mono"><strong>${Math.max(1, u.cabinet.qty || 1)}</strong>${u.instanceCount > 1 ? ` <span style="color:#64748b">(${u.instanceIndex + 1}/${u.instanceCount})</span>` : ""}</td>
        <td class="mono"><strong>${u.width} × ${u.height} × ${u.depth}</strong></td>
        <td class="mono">${u.worldX} / ${u.worldY} / ${u.worldZ} / ${u.rotDeg}°</td>
        <td class="mono">${esc(uniqueStyles)}</td>
        <td class="mono">${esc(u.construction.shortLabel)}</td>
        <td class="mono">${u.geometry.shelves.length} / ${u.geometry.drawers.length} / ${u.geometry.verticalDividers.length}</td>
        <td class="mono">${u.geometry.kickHeight} / ${fmtMm(u.geometry.backThk)}</td>
        <td class="mono"><strong>${u.geometry.partCount}</strong></td>
      </tr>`;
    })
    .join("\n");

  const studioElRows = (opts.studioElements ?? [])
    .map(
      (s) => `<tr>
        <td class="mono cap"><strong>${esc(s.element.kind.replace(/-/g, " "))}</strong></td>
        <td class="mono cap">${esc(s.wall)}</td>
        <td>${esc(s.element.name)}</td>
        <td class="mono">${Math.round(s.width)} × ${Math.round(s.height)} × ${Math.round(s.depth)} mm</td>
        <td class="mono">${esc(s.fitReadout || (s.isDoor ? `${s.doorStyle ?? "door"} · ${s.fitMode}` : `${s.coverAlign}`))}</td>
        <td class="mono">${s.isDoor ? "Door Overlay" : "Cover / Filler"}</td>
        <td class="mono">Presentation Only</td>
      </tr>`,
    )
    .join("\n");

  const studioElementsSection =
    opts.studioElements && opts.studioElements.length > 0
      ? `<section class="card page-break">
          <div class="sec-head">
            <h2>Studio Doors &amp; Cover Panels Schedule (Presentation Only)</h2>
            <span>${opts.studioElements.length} element(s) · Excluded from CNC / cut list</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>TYPE</th><th>WALL</th><th>LABEL</th><th>SIZE (W × H × D)</th><th>FIT / STYLE / ALIGNMENT</th><th>CATEGORY</th><th>MANUFACTURING</th>
              </tr>
            </thead>
            <tbody>${studioElRows}</tbody>
          </table>
        </section>`
      : "";

  const relList = multi.allRelationshipLines.map((l) => `<li>${esc(l)}</li>`).join("\n");
  const reportFileBase = opts.groupName?.trim() || multi.runName;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>${esc(sanitizeExportFilename(reportFileBase, "Report", "html").replace(/\.html$/i, ""))} — CAD Studio Assembly Report</title>
  <style>
    @page { size: A3 landscape; margin: 8mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 24px; background: #e2e8f0; color: #0f172a; font-family: ${FONT_SANS}; line-height: 1.4; }
    .toolbar { max-width: 1320px; margin: 0 auto 14px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .toolbar button { background: #0284c7; color: #fff; border: 0; border-radius: 6px; padding: 9px 16px; font-weight: 700; cursor: pointer; font-size: 13px; }
    .sheet { max-width: 1320px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }
    .card { background: #fff; border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 22px; box-shadow: 0 2px 10px rgba(15,23,42,.06); }
    .hero { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; border-bottom: 3px solid #0f172a; padding-bottom: 14px; }
    .hero h1 { margin: 0; font-size: 26px; letter-spacing: -0.02em; }
    .kicker { font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: #0284c7; }
    .stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-top: 16px; }
    .stat { border: 1.5px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; background: #f8fafc; }
    .stat label { display: block; font-size: 10.5px; font-weight: 700; text-transform: uppercase; color: #64748b; letter-spacing: .06em; }
    .stat strong { font-family: ${FONT_MONO}; font-size: 18px; font-weight: 800; color: #0f172a; }
    .views-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin-top: 14px; }
    .view-card { border: 1.5px solid #cbd5e1; border-radius: 6px; overflow: hidden; background: #fff; }
    .view-head { display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: #0f172a; color: #fff; font-size: 12px; }
    .view-head span { color: #cbd5e1; font-size: 11px; }
    .view-card img { width: 100%; height: 290px; object-fit: contain; display: block; background: #fff; }
    .view-empty { height: 220px; display: flex; align-items: center; justify-content: center; color: #64748b; font-size: 13px; background: #f8fafc; }
    .sec-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; border-bottom: 2px solid #0f172a; padding-bottom: 6px; margin-bottom: 12px; }
    .sec-head h2 { margin: 0; font-size: 17px; }
    .sec-head span { font-family: ${FONT_MONO}; font-size: 12px; font-weight: 700; color: #334155; }
    .svg-frame { border: 1px solid #cbd5e1; border-radius: 4px; overflow: hidden; background: #fff; }
    .svg-frame svg { width: 100%; height: auto; display: block; }
    .legend { display: flex; gap: 18px; align-items: center; margin-top: 12px; font-family: ${FONT_MONO}; font-size: 11.5px; font-weight: 700; }
    .legend .sw { display: inline-block; width: 14px; height: 14px; border-radius: 2px; vertical-align: middle; margin-right: 6px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { text-align: left; background: #0f172a; color: #fff; padding: 8px 10px; font-family: ${FONT_MONO}; font-size: 10.5px; }
    td { padding: 7px 10px; border-bottom: 1px solid #e2e8f0; }
    tr:nth-child(even) td { background: #f8fafc; }
    .mono { font-family: ${FONT_MONO}; font-variant-numeric: tabular-nums; }
    .tag { font-family: ${FONT_MONO}; font-weight: 800; color: #0284c7; }
    .cap { text-transform: capitalize; }
    ul.rels { margin: 0; padding-left: 18px; font-family: ${FONT_MONO}; font-size: 12px; columns: 2; gap: 24px; }
    .note { margin-top: 12px; padding: 10px 12px; background: #fffbeb; border: 1px solid #fcd34d; border-radius: 6px; font-size: 12.5px; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none; }
      .card { box-shadow: none; border-radius: 0; border-color: #94a3b8; padding: 14px; }
      .page-break { break-before: page; page-break-before: always; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div style="font-size:13px;color:#334155"><strong>${esc(multi.runName)}</strong> · Professional CAD Studio Report · All dimensions in mm</div>
    <button type="button" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <main class="sheet">
    <section class="card">
      <div class="hero">
        <div>
          <div class="kicker">Assembly Studio · Technical CAD Report</div>
          <h1>${esc(opts.projectName || "Cabinet Project")} — ${esc(multi.runName)}</h1>
        </div>
        <div class="mono" style="text-align:right;font-size:12.5px;font-weight:700;color:#334155">
          <div>${esc(shapeText)} · ${esc(alignText)}</div>
          <div>${esc(dateStr)}</div>
        </div>
      </div>
      <div class="stats">
        <div class="stat"><label>Total Width × Height × Depth</label><strong>${rb.totalW} × ${rb.totalH} × ${rb.totalD} mm</strong></div>
        <div class="stat"><label>Total Displayed Units</label><strong>${multi.worldUnits.length} units</strong></div>
        <div class="stat"><label>Board / Back / MDF / Glass</label><strong>${ts.bodyThk} / ${ts.backThk} / ${ts.mdfThk} / ${ts.glassThk} mm</strong></div>
        <div class="stat"><label>Depth Alignment</label><strong>${esc(alignText)}</strong></div>
      </div>
      ${
        opts.constructionColorMode
          ? `<div class="legend">
              <span><span class="sw" style="background:${CONSTRUCTION_COLORS.overpassFill};border:2px solid ${CONSTRUCTION_COLORS.overpass}"></span>Overpass Panels (Full Span)</span>
              <span><span class="sw" style="background:${CONSTRUCTION_COLORS.innerFill};border:2px solid ${CONSTRUCTION_COLORS.inner}"></span>Inner / Underpass Panels</span>
            </div>`
          : ""
      }
      ${opts.notes?.trim() ? `<div class="note"><strong>Project Notes:</strong> ${esc(opts.notes.trim())}</div>` : ""}

      <div class="sec-head" style="margin-top:20px">
        <h2>3D Studio Views (Top · Left · Iso · Front${fv.backPng ? " · Back" : ""}${fv.rightPng ? " · Right" : ""}${hasMdf ? " · Without MDF Doors" : ""})</h2>
        <span>High-resolution geometry captures</span>
      </div>
      <div class="views-grid">${viewCards}</div>
    </section>

    ${wallCaptureCards}

    <section class="card page-break">
      <div class="sec-head">
        <h2>CAD Top-Down Layout Plan</h2>
        <span>${rb.totalW} × ${rb.totalD} mm · ${esc(shapeText)} · ${esc(alignText)}</span>
      </div>
      <div class="svg-frame">${planCadSvg}</div>
    </section>

    ${wallSections}

    <section class="card page-break">
      <div class="sec-head">
        <h2>Complete Cabinet &amp; Construction Schedule</h2>
        <span>${multi.worldUnits.length} displayed unit(s) · Source manufacturing quantities unchanged</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>TAG</th><th>WALL</th><th>CABINET</th><th>QTY</th><th>W × H × D (MM)</th><th>POS X / Y / Z / ROT</th><th>DOOR STYLE</th><th>CONSTRUCTION</th><th>SHF / DRW / DIV</th><th>KICK / BACK</th><th>PARTS</th>
          </tr>
        </thead>
        <tbody>${scheduleRows}</tbody>
      </table>
      ${multi.allRelationshipLines.length > 0 ? `<div class="sec-head" style="margin-top:20px"><h2>Layout &amp; Corner Relationships</h2><span>Auto-calculated</span></div><ul class="rels">${relList}</ul>` : ""}
    </section>

    ${studioElementsSection}
  </main>
</body>
</html>`;
}

export function openAssemblyHtmlReport(html: string) {
  openPrintWindow(html);
}

export function downloadAssemblyHtmlReport(html: string, runName: string, groupName?: string) {
  downloadRaw(nextExportFilename(groupName?.trim() || runName, "Report", "html"), html, "text/html;charset=utf-8");
}
