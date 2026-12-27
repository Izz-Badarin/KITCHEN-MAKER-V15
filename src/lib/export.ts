import type { Cabinet, CabinetGroup, Customer, LabelPrintMode, LabelTemplateSettings, ManualSheetPlacementMap, PanelItem, ProjectInfo, Settings } from "../types";
import { toCsv } from "./csv";
import {
  allPartsMerged,
  bandLengthMm,
  bandStr,
  drillOps,
  type CutListOverrides,
  type GrainOverrides,
  type RotationOverrides,
  type SizeOverrides,
  type SkipNestOverrides,
  bandingByMaterial,
  columnFaceWidth,
  columnLayout,
  doorDims,
  doorHingeCount,
  effectiveHingeCount,
  columnHasDrawers,
  generatePanelParts as modelPanelParts,
  kickH as modelKickH,
  boxHeight as modelBoxHeight,
  appliedBackThickness as modelAppliedBackThk,
  appliedFrontThickness as modelAppliedFrontThk,
  totalCabinetDepth as modelTotalDepth,
  stackOn as modelStackOn,
  stackedHeights as modelStackedHeights,
  drillOps as modelDrillOps,
  glassDoorRefs as modelGlassDoorRefs,
} from "./model";
import { countertopBomRows, fittingHardwareBom } from "./polyboard";
import { grainAxisOnSheet, nestParts, resolveSheetCutParams, type NestGroup, type Sheet } from "./nesting";
import { layoutCabs, panelPositions } from "./layout2d";
import { plyMaterialById, partMatName, resolveLabelTemplate, SETTINGS_VERSION, wastePctOf, applyWaste, bomOrderQty, type LibraryItem } from "./defaults";
import { bomCostKey, formatBomMoney, normalizeBomCurrency } from "./bomCosting";
import {
  buildLabelDocumentHtml,
  renderOffcutLabelCardHtml,
  renderPartLabelCardHtml,
  resolveSheetMatLabel,
} from "./labelTemplate";
import { getCabinetTypePrintLabel } from "./workshopTypes";
import { emitToast } from "./toast";
import { formatPartCabLabel } from "./cabinetGroups";

const allParts = (c: Cabinet[], S: Settings, ov: GrainOverrides = {}, panels: PanelItem[] = [], rot: RotationOverrides = {}, skip: SkipNestOverrides = {}, size: SizeOverrides = {}, cutList: CutListOverrides = {}, cabinetGroups?: CabinetGroup[] | null) =>
  allPartsMerged(c, S, ov, panels, rot, skip, size, cutList, cabinetGroups);

/** human material label honoring per-cabinet plywood materials (ply name / veneer back follows ply) */
const matLabel = (S: Settings, p: { material: string; matId?: string }) => partMatName(S, p);

/** Reliable download that works offline, file://, and in PWA standalone */
function triggerDownload(blob: Blob, filename: string) {
  try {
    // IE / legacy Edge
    const nav: any = navigator as any;
    if (nav.msSaveBlob) {
      nav.msSaveBlob(blob, filename);
      return true;
    }
  } catch {}
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.style.display = "none";
    a.rel = "noopener";
    document.body.appendChild(a);
    // file:// may block click if not in user gesture — but we are in click handler
    a.click();
    // fallback: if download attribute ignored (file:// Safari), open blob
    setTimeout(() => {
      try {
        a.remove();
      } catch {}
      URL.revokeObjectURL(url);
    }, 2500);
    return true;
  } catch (e) {
    console.warn("[download] blob URL failed", e);
    // ultimate fallback: data URL
    try {
      const reader = new FileReader();
      reader.onload = () => {
        const a = document.createElement("a");
        a.href = reader.result as string;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => a.remove(), 2000);
      };
      reader.readAsDataURL(blob);
      return true;
    } catch {
      return false;
    }
  }
}

export function download(filename: string, content: string, mime = "text/plain") {
  // BOM for CSV/HTML helps Excel and file:// viewers
  const blob = new Blob(["\ufeff" + content], { type: `${mime};charset=utf-8` });
  const ok = triggerDownload(blob, filename);
  emitToast(ok ? `Downloaded ${filename}.` : `Could not download ${filename}.`, ok ? "ok" : "err");
}

export function downloadRaw(filename: string, content: string, mime = "application/dxf") {
  const blob = new Blob([content], { type: mime });
  const ok = triggerDownload(blob, filename);
  emitToast(ok ? `Downloaded ${filename}.` : `Could not download ${filename}.`, ok ? "ok" : "err");
}

export function downloadBlob(filename: string, blob: Blob) {
  const ok = triggerDownload(blob, filename);
  emitToast(ok ? `Downloaded ${filename}.` : `Could not download ${filename}.`, ok ? "ok" : "err");
}

const _exportFilenameCounts = new Map<string, number>();

/**
 * Sanitize a group or assembly name into a filesystem-safe export filename.
 * Example: "Master Bedroom Wardrobe" + "Report" + "pdf" -> "Master_Bedroom_Wardrobe_Report.pdf"
 */
export function sanitizeExportFilename(
  rawName: string | undefined | null,
  suffix = "Report",
  ext = "html",
): string {
  const cleaned = String(rawName ?? "")
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  const base = cleaned || "Cabinet_Group";
  const cleanSuffix = suffix.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
  const cleanExt = ext.replace(/^\.+/, "").toLowerCase() || "html";
  return cleanSuffix ? `${base}_${cleanSuffix}.${cleanExt}` : `${base}.${cleanExt}`;
}

/**
 * Generate a unique group-based filename across repeated exports in the same session.
 * First call returns `Master_Bedroom_Wardrobe_Report.html`, second returns `..._2.html`, etc.
 */
export function nextExportFilename(
  rawName: string | undefined | null,
  suffix = "Report",
  ext = "html",
  registry?: Map<string, number>,
): string {
  const file = sanitizeExportFilename(rawName, suffix, ext);
  const tracker = registry ?? _exportFilenameCounts;
  const key = file.toLowerCase();
  const prev = tracker.get(key) ?? 0;
  tracker.set(key, prev + 1);
  if (prev === 0) return file;
  const dot = file.lastIndexOf(".");
  return dot > 0 ? `${file.slice(0, dot)}_${prev + 1}${file.slice(dot)}` : `${file}_${prev + 1}`;
}

const csv = (rows: (string | number)[][]) => toCsv(rows, "\r\n");

/* ================= dimensioned front elevation (rule D2) ================= */

interface ElevItem {
  x: number;
  w: number;
  h: number;
  lift: number;
  label: string;
  sub: string;
  dashed: boolean;
}

/** elevation items = cabinets (their run) + raw panels, sorted left → right */
function elevationItems(cabs: Cabinet[], panels: PanelItem[], settings?: Settings): ElevItem[] {
  const pos = layoutCabs(cabs);
  const ppos = panelPositions(cabs, panels);
  return [
    ...pos.map((p) => {
      const kick = settings ? modelKickH(p.cab, settings) : 0;
      const bh = settings ? modelBoxHeight(p.cab, settings) : p.cab.height;
      const bThk = settings ? modelAppliedBackThk(p.cab, settings) : 0;
      const fThk = settings ? modelAppliedFrontThk(p.cab, settings) : 0;
      const totalD = settings ? modelTotalDepth(p.cab, settings) : p.cab.depth;
      const extras = [
        kick > 0 ? `+kick ${kick}` : "",
        bThk > 0 || fThk > 0 ? `(${totalD} tot)` : "",
      ].filter(Boolean).join(" ");
      return {
        x: p.x,
        w: p.cab.width,
        h: p.cab.height,
        lift: p.y,
        label: p.cab.name + (p.cab.qty > 1 ? ` x${p.cab.qty}` : ""),
        sub: settings
          ? `${p.cab.width}x${bh}x${p.cab.depth}${extras ? ` ${extras}` : ""}`
          : `${p.cab.width}x${p.cab.height}x${p.cab.depth}`,
        dashed: false,
      };
    }),
    ...ppos.map((p) => ({
      x: p.x,
      w: p.pn.w,
      h: (p.y ?? 0) + p.pn.h,
      lift: p.y ?? 0,
      label: p.pn.name,
      sub: `panel ${Math.round(p.pn.w)}x${Math.round(p.pn.h)}`,
      dashed: true,
    })),
  ].sort((a, b) => a.x - b.x);
}

const eF = (n: number) => Math.round(n * 100) / 100;
const eEsc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]!));

/** one horizontal chain-dimension run: extension lines at every point,
 *  dimension segments between consecutive points, each segment labelled */
function chainDimSvg(pts: number[], X: (mm: number) => number, y: number): string {
  let s = "";
  pts.forEach((p) => {
    s += `<line x1="${eF(X(p))}" y1="${eF(y - 14)}" x2="${eF(X(p))}" y2="${eF(y + 10)}" stroke="#111" stroke-width="0.9"/>`;
  });
  for (let i = 0; i + 1 < pts.length; i++) {
    const xa = X(pts[i]), xb = X(pts[i + 1]);
    s += `<line x1="${eF(xa)}" y1="${eF(y)}" x2="${eF(xb)}" y2="${eF(y)}" stroke="#111" stroke-width="0.9"/>`;
    s += `<path d="M ${eF(xa)} ${eF(y)} l 6 -3 M ${eF(xa)} ${eF(y)} l 6 3" stroke="#111" stroke-width="0.9" fill="none"/>`;
    s += `<path d="M ${eF(xb)} ${eF(y)} l -6 -3 M ${eF(xb)} ${eF(y)} l -6 3" stroke="#111" stroke-width="0.9" fill="none"/>`;
    const lbl = `${Math.round(pts[i + 1] - pts[i])}`;
    if (xb - xa > 30) s += `<text x="${eF((xa + xb) / 2)}" y="${eF(y - 5)}" font-size="11" text-anchor="middle" fill="#111">${lbl}</text>`;
    else s += `<text x="${eF(xb + 4)}" y="${eF(y - 5)}" font-size="10" text-anchor="start" fill="#111">${lbl}</text>`;
  }
  return s;
}

/** SVG of the dimensioned front elevation: floor line + hatching, per-cabinet
 *  W×H outlines with labels, chain dimension along the floor, overall
 *  dimension and a per-item height dimension (rule D2) */
export function frontElevationSvg(cabs: Cabinet[], panels: PanelItem[] = [], settings?: Settings): string {
  const items = elevationItems(cabs, panels, settings);
  if (items.length === 0) return "";
  const minX = Math.min(...items.map((i) => i.x));
  const maxX = Math.max(...items.map((i) => i.x + i.w));
  const maxH = Math.max(...items.map((i) => i.h));
  // single cabinet, no panels → TIGHT mode: the canvas follows the cabinet's
  // aspect (portrait allowed) so the report renders the elevation BIG instead
  // of a tiny cabinet centered in a 1560×880 landscape sheet
  const spanW = Math.max(maxX - minX, 1);
  const single = cabs.length === 1 && panels.length === 0 && items.length === 1;
  const W = single ? Math.min(1560, Math.max(460, Math.round(spanW + 360))) : 1560;
  const H = single ? Math.min(2300, Math.max(680, Math.round(maxH + 340))) : 880;
  const padL = 80, padR = 110, padT = 130, padB = 200;
  const sc = Math.min((W - padL - padR) / Math.max(maxX - minX, 1), (H - padT - padB) / Math.max(maxH, 1));
  const base = H - padB;
  const ox = padL + (W - padL - padR - (maxX - minX) * sc) / 2;
  const X = (mm: number) => ox + (mm - minX) * sc;
  const Y = (mm: number) => base - mm * sc;

  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif">`;
  out += `<rect width="${W}" height="${H}" fill="#ffffff"/>`;
  out += `<text x="${W / 2}" y="36" font-size="20" font-weight="700" text-anchor="middle" fill="#111">Front Elevation — Dimensioned</text>`;
  out += `<text x="${W / 2}" y="56" font-size="12" text-anchor="middle" fill="#555">${new Date().toLocaleString()} · all dimensions in mm</text>`;

  const fx1 = X(minX - 80), fx2 = X(maxX + 80);
  out += `<line x1="${eF(fx1)}" y1="${eF(base)}" x2="${eF(fx2)}" y2="${eF(base)}" stroke="#111" stroke-width="3"/>`;
  for (let tx = fx1 + 8; tx < fx2 - 6; tx += 22) out += `<line x1="${eF(tx)}" y1="${eF(base)}" x2="${eF(tx - 12)}" y2="${eF(base + 12)}" stroke="#111" stroke-width="1"/>`;

  items.forEach((it) => {
    const x1 = X(it.x), x2 = X(it.x + it.w), yTop = Y(it.lift + it.h);
    const dash = it.dashed ? ` stroke-dasharray="8 5"` : "";
    out += `<rect x="${eF(x1)}" y="${eF(yTop)}" width="${eF(x2 - x1)}" height="${eF(base - yTop)}" fill="none" stroke="#111" stroke-width="1.8"${dash}/>`;
    out += `<text x="${eF((x1 + x2) / 2)}" y="${eF(yTop - 34)}" font-size="14" font-weight="700" text-anchor="middle" fill="#111">${eEsc(it.label)}</text>`;
    out += `<text x="${eF((x1 + x2) / 2)}" y="${eF(yTop - 16)}" font-size="11" text-anchor="middle" fill="#444">${eEsc(it.sub)}</text>`;
  });

  const edges = [...new Set(items.flatMap((i) => [i.x, i.x + i.w]).map((e) => Math.round(e)))].sort((a, b) => a - b);
  out += chainDimSvg(edges, X, base + 38);
  out += chainDimSvg([minX, maxX], X, base + 92);

  items.forEach((it) => {
    const hx = X(it.x) - 22;
    const yA = Y(it.lift), yB = Y(it.lift + it.h);
    out += `<line x1="${eF(hx + 8)}" y1="${eF(yA)}" x2="${eF(hx)}" y2="${eF(yA)}" stroke="#111" stroke-width="0.9"/>`;
    out += `<line x1="${eF(hx + 8)}" y1="${eF(yB)}" x2="${eF(hx)}" y2="${eF(yB)}" stroke="#111" stroke-width="0.9"/>`;
    out += `<line x1="${eF(hx)}" y1="${eF(yA)}" x2="${eF(hx)}" y2="${eF(yB)}" stroke="#111" stroke-width="0.9"/>`;
    out += `<path d="M ${eF(hx)} ${eF(yA)} l -3 -5 M ${eF(hx)} ${eF(yA)} l 3 -5" stroke="#111" stroke-width="0.9" fill="none"/>`;
    out += `<path d="M ${eF(hx)} ${eF(yB)} l -3 5 M ${eF(hx)} ${eF(yB)} l 3 5" stroke="#111" stroke-width="0.9" fill="none"/>`;
    out += `<text x="${eF(hx - 6)}" y="${eF((yA + yB) / 2 + 4)}" font-size="11" text-anchor="end" fill="#111">${Math.round(it.lift + it.h)}</text>`;
  });
  out += `</svg>`;
  return out;
}

/** print/HTML wrapper around the dimensioned elevation SVG */
export function frontElevationHtml(cabs: Cabinet[], panels: PanelItem[] = [], settings?: Settings): string {
  const svg = frontElevationSvg(cabs, panels, settings);
  return `<!doctype html><html><head><meta charset="utf-8"><title>Front elevation</title>
  <style>body{margin:0;padding:16px;background:#fff}</style></head>
  <body>${svg}<script>window.onload=()=>window.print()</script></body></html>`;
}

/** DXF of the dimensioned front elevation (real mm, floor at y=0, layers
 *  FLOOR / ELEVATION / DIMENSION / LABEL — for plot or CAM reference) */
export function frontElevationDxf(cabs: Cabinet[], panels: PanelItem[] = [], settings?: Settings): string {
  const items = elevationItems(cabs, panels, settings);
  if (items.length === 0) return "";
  const minX = Math.min(...items.map((i) => i.x));
  const maxX = Math.max(...items.map((i) => i.x + i.w));
  const r = (n: number) => (Math.round(n * 1000) / 1000).toString();
  const ascii = (s: string) => s.replace(/[^ -~]/g, "?");
  const line = (l: string, x1: number, y1: number, x2: number, y2: number) =>
    `0\nLINE\n8\n${l}\n10\n${r(x1)}\n20\n${r(y1)}\n30\n0\n11\n${r(x2)}\n21\n${r(y2)}\n31\n0\n`;
  const text = (l: string, x: number, y: number, h: number, t: string) =>
    `0\nTEXT\n8\n${l}\n10\n${r(x)}\n20\n${r(y)}\n30\n0\n40\n${r(h)}\n1\n${ascii(t)}\n`;

  let out = `0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n`;
  out += `0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n`;
  for (const [name, color] of [
    ["FLOOR", 7],
    ["ELEVATION", 7],
    ["DIMENSION", 3],
    ["LABEL", 1],
  ])
    out += `0\nLAYER\n2\n${name}\n70\n0\n62\n${color}\n6\nCONTINUOUS\n`;
  out += `0\nENDTAB\n0\nENDSEC\n`;
  out += `0\nSECTION\n2\nENTITIES\n`;

  out += line("FLOOR", minX - 80, 0, maxX + 80, 0);
  for (let tx = minX - 70; tx < maxX + 80; tx += 22) out += line("FLOOR", tx, 0, tx - 12, -12);

  items.forEach((it) => {
    out += line("ELEVATION", it.x, it.lift, it.x, it.lift + it.h);
    out += line("ELEVATION", it.x + it.w, it.lift, it.x + it.w, it.lift + it.h);
    out += line("ELEVATION", it.x, it.lift + it.h, it.x + it.w, it.lift + it.h);
    out += line("ELEVATION", it.x, it.lift, it.x + it.w, it.lift);
    out += text("LABEL", it.x + it.w / 2, it.lift + it.h + 60, 40, it.label);
    out += text("LABEL", it.x + it.w / 2, it.lift + it.h + 10, 24, it.sub);
    out += line("DIMENSION", it.x - 40, it.lift, it.x - 40, it.lift + it.h);
    out += text("DIMENSION", it.x - 48, it.lift + it.h / 2 - 12, 24, `${Math.round(it.lift + it.h)}`);
  });

  const edges = [...new Set(items.flatMap((i) => [i.x, i.x + i.w]).map((e) => Math.round(e)))].sort((a, b) => a - b);
  const y1 = -60;
  edges.forEach((e) => (out += line("DIMENSION", e, -16, e, y1 - 14)));
  for (let i = 0; i + 1 < edges.length; i++) {
    out += line("DIMENSION", edges[i], y1, edges[i + 1], y1);
    out += text("DIMENSION", (edges[i] + edges[i + 1]) / 2, y1 + 8, 24, `${edges[i + 1] - edges[i]}`);
  }
  const y2 = -130;
  out += line("DIMENSION", minX, -16, minX, y2 - 14);
  out += line("DIMENSION", maxX, -16, maxX, y2 - 14);
  out += line("DIMENSION", minX, y2, maxX, y2);
  out += text("DIMENSION", (minX + maxX) / 2, y2 + 8, 30, `${Math.round(maxX - minX)} OVERALL`);

  out += `0\nENDSEC\n0\nEOF\n`;
  return out;
}

/* ---------------- cut list csv ---------------- */
export function cutListCsv(cabs: Cabinet[], S: Settings, ov: GrainOverrides = {}, panels: PanelItem[] = [], rot: RotationOverrides = {}, size: SizeOverrides = {}, cutList: CutListOverrides = {}, project?: ProjectInfo | null, skip: SkipNestOverrides = {}): string {
  const rows: (string | number)[][] = [
    ["#", "Group", "Cabinet", "Part", "Material", "Grain locked", "Length mm", "Width mm", "Qty", "Edge banding", "Bend length m", "Holes", "Shape"],
  ];
  allParts(cabs, S, ov, panels, rot, skip, size, cutList, project?.cabinetGroups).filter((p) => !p.skipNest).forEach((p, index) => {
  rows.push([
    p.partNumber ?? index + 1,
    p.groupName ?? "",
    p.cabName,
    p.name,
    matLabel(S, p),
    p.grain ? "yes" : "no",
    p.w,
    p.h,
    p.qty,
    bandStr(p.band),
    Math.round(bandLengthMm(p) * p.qty) / 1000,
    p.holes.length * p.qty,
    p.shape === "poly" ? `polygon ${p.outline.length}pts` : "rect",
  ]);
  });
  return csv(rows);
}

/* ---------------- drilling csv ---------------- */
export function drillingCsv(cabs: Cabinet[], S: Settings, ov: GrainOverrides = {}, panels: PanelItem[] = [], rot: RotationOverrides = {}): string {
  const rows: (string | number)[][] = [["Cabinet", "Part", "Material", "Instance", "X mm", "Y mm", "Dia mm", "Depth mm", "Type"]];
  drillOps(cabs, S, ov, panels, rot)
    .filter((o) => o.x >= 0)
    .forEach((o) => rows.push([o.cabName, o.part, o.material, o.instance, o.x, o.y, o.dia, o.depth, o.type]));
  return csv(rows);
}



/* ---------------- nesting csv ---------------- */
export function nestingCsv(cabs: Cabinet[], S: Settings, panels: PanelItem[] = [], ov: GrainOverrides = {}, rot: RotationOverrides = {}, skip: SkipNestOverrides = {}, size: SizeOverrides = {}, cutList: CutListOverrides = {}, project?: ProjectInfo | null): string {
  const cabTypeMap = new Map<string, string>(cabs.map((c) => [c.id, getCabinetTypePrintLabel(c.type)]));
  const rows: (string | number)[][] = [["Sheet group", "Sheet #", "Cut-list #", "Group", "Cabinet", "Type", "Part", "X mm", "Y mm", "W mm", "H mm", "Rotated", "Grain axis on sheet"]];
  const uncutParts = allParts(cabs, S, ov, panels, rot, skip, size, cutList, project?.cabinetGroups).filter((p) => !p.skipNest);
  nestParts(uncutParts, S).forEach((g) =>
    g.sheets.forEach((s) =>
      s.placed.forEach((pp) =>
        rows.push([g.key, s.index + 1, pp.part.partNumber ?? "", pp.part.groupName ?? "", formatPartCabLabel(pp.part), cabTypeMap.get(pp.part.cabId) ?? "PANEL", pp.part.name, pp.x, pp.y, pp.w, pp.h, pp.rotated ? "yes" : "no", grainAxisOnSheet(pp.part, pp.rotated)]),
      ),
    ),
  );
  return csv(rows);
}

/* ---------------- cut parts log (shift handoff) ---------------- */
export function cutPartsLogCsv(cabs: Cabinet[], S: Settings, ov: GrainOverrides = {}, panels: PanelItem[] = [], rot: RotationOverrides = {}, size: SizeOverrides = {}, cutList: CutListOverrides = {}, project?: ProjectInfo | null, skip: SkipNestOverrides = {}): string {
  const rows: (string | number)[][] = [
    ["Status", "#", "Group", "Cabinet", "Part", "Material", "Thk mm", "Length mm", "Width mm", "Qty", "Edge banding"],
  ];
  const all = allParts(cabs, S, ov, panels, rot, skip, size, cutList, project?.cabinetGroups);
  const ordered = [...all.filter((p) => p.skipNest), ...all.filter((p) => !p.skipNest)];
  ordered.forEach((p, index) => {
    rows.push([
      p.skipNest ? "CUT" : "REMAINING",
      p.partNumber ?? index + 1,
      p.groupName ?? "",
      formatPartCabLabel(p),
      p.name,
      matLabel(S, p),
      p.thickness,
      p.w,
      p.h,
      p.qty,
      bandStr(p.band),
    ]);
  });
  return csv(rows);
}

export function cutPartsLogHtml(cabs: Cabinet[], S: Settings, ov: GrainOverrides = {}, panels: PanelItem[] = [], rot: RotationOverrides = {}, size: SizeOverrides = {}, cutList: CutListOverrides = {}, project?: ProjectInfo | null, skip: SkipNestOverrides = {}): string {
  const all = allParts(cabs, S, ov, panels, rot, skip, size, cutList, project?.cabinetGroups);
  const cut = all.filter((p) => p.skipNest);
  const rem = all.filter((p) => !p.skipNest);
  const cutQty = cut.reduce((s, p) => s + p.qty, 0);
  const remQty = rem.reduce((s, p) => s + p.qty, 0);
  const renderRows = (list: typeof all, statusLabel: string, cls: string) =>
    list
      .map((p, i) => `<tr><td><span class="st ${cls}">${statusLabel}</span></td><td>${p.partNumber ?? i + 1}</td><td>${escH(p.groupName || "—")}</td><td>${escH(formatPartCabLabel(p))}</td><td>${escH(p.name)}</td><td>${escH(matLabel(S, p))} ${p.thickness}mm</td><td>${p.w} × ${p.h}</td><td>${p.qty}</td></tr>`)
      .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Cut Parts Log — Shift Handoff</title>
  <style>body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;padding:24px;font-size:11.5px}
  h1{font-size:18px;margin:0 0 6px} .summary{display:flex;gap:16px;margin:10px 0 14px;font-weight:700}
  table{border-collapse:collapse;width:100%;margin-top:8px} th,td{border:1px solid #cbd5e1;padding:4px 7px;text-align:left}
  th{background:#f1f5f9} .st{font-size:9.5px;font-weight:800;padding:1px 6px;border-radius:3px}
  .cut{background:#dcfce7;color:#166534;border:1px solid #86efac} .rem{background:#e0f2fe;color:#075985;border:1px solid #7dd3fc}
  @media print{body{padding:10px}}</style></head><body>
  <h1>Cut Parts Log — Shift Handoff</h1>
  <div>Project: <b>${escH(project?.name || "Untitled Project")}</b> · Generated ${new Date().toLocaleString()}</div>
  <div class="summary"><span>Already Cut: ${cutQty} pcs (${cut.length} lines)</span><span>Remaining To Cut: ${remQty} pcs (${rem.length} lines)</span><span>Total: ${cutQty + remQty} pcs</span></div>
  <table><thead><tr><th>Status</th><th>#</th><th>Group</th><th>Cabinet</th><th>Part</th><th>Material</th><th>Size mm</th><th>Qty</th></tr></thead>
  <tbody>${renderRows(cut, "CUT", "cut")}${renderRows(rem, "REMAINING", "rem")}</tbody></table>
  <script>window.onload=()=>window.print()</script></body></html>`;
}

/* ---------------- HTML / print ---------------- */
export function cutListHtml(cabs: Cabinet[], S: Settings, ov: GrainOverrides = {}, panels: PanelItem[] = [], rot: RotationOverrides = {}, size: SizeOverrides = {}, cutList: CutListOverrides = {}, project?: ProjectInfo | null, skip: SkipNestOverrides = {}): string {
  const parts = allParts(cabs, S, ov, panels, rot, skip, size, cutList, project?.cabinetGroups).filter((p) => !p.skipNest);
  const cabTypeMap = new Map<string, string>(cabs.map((c) => [c.id, getCabinetTypePrintLabel(c.type)]));
  const trs = parts
    .map(
      (p, i) => {
        const typeLabel = cabTypeMap.get(p.cabId) ?? "PANEL";
        const groupCell = p.groupName ? `<span class="grp-pill">${escH(p.groupName)}</span>` : "—";
        return `<tr><td>${p.partNumber ?? i + 1}</td><td>${groupCell}</td><td>${escH(formatPartCabLabel(p))}</td><td><span class="type-pill">${escH(typeLabel)}</span></td><td>${escH(p.name)}</td><td>${escH(matLabel(S, p))}</td>
      <td>${p.thickness}</td><td>${p.w}</td><td>${p.h}</td><td>${p.qty}</td><td>${escH(bandStr(p.band))}</td><td>${((bandLengthMm(p) * p.qty) / 1000).toFixed(2)}</td><td>${p.holes.length * p.qty}</td></tr>`;
      },
    )
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Cut list</title>
  <style>body{font-family:Arial,Helvetica,sans-serif;color:#111;padding:28px;font-size:12px}
  h1{font-size:20px} table{border-collapse:collapse;width:100%;margin-top:12px}
  th,td{border:1px solid #999;padding:4px 8px;text-align:left} th{background:#eee}
  .type-pill{display:inline-block;background:#0f172a;color:#fff;font-size:10px;font-weight:800;letter-spacing:.04em;padding:2px 6px;border-radius:3px;white-space:nowrap}
  .grp-pill{display:inline-block;background:#e0f2fe;color:#0369a1;border:1px solid #7dd3fc;font-size:10px;font-weight:700;padding:1px 6px;border-radius:3px;white-space:nowrap}</style></head>
  <body><h1>CNC Cabinet Generator — Cut List</h1>
  <p>Generated ${new Date().toLocaleString()} · ${cabs.length} cabinets · ${parts.reduce((a, p) => a + p.qty, 0)} parts</p>
  <table><thead><tr><th>#</th><th>Group</th><th>Cabinet</th><th>Type</th><th>Part</th><th>Material</th><th>Thk</th><th>Length</th><th>Width</th><th>Qty</th><th>Banding</th><th>Bend (m)</th><th>Holes</th></tr></thead>
  <tbody>${trs}</tbody></table><script>window.onload=()=>window.print()</script></body></html>`;
}

export interface OrderedLabelSheet {
  /** Unique key across all material groups: `${group.key}::${sheet.index}` */
  sheetKey: string;
  /** 1-based global sequence number across the full job (1..totalSheets) */
  seqNo: number;
  /** 1-based sheet number within its material group */
  sheetNo: number;
  group: NestGroup;
  sheet: Sheet;
  materialLabel: string;
  partCount: number;
  offcutCount: number;
}

export interface SheetLabelPrintOptions {
  /** Selected sheetKeys (if omitted, prints all sheets) */
  selectedKeys?: Set<string> | string[];
  /** Include each sheet's reusable offcut remnant stickers right after its part labels */
  includeOffcuts?: boolean;
  /** Print layout mode override (defaults to tpl.printMode ?? "thermal") */
  printMode?: LabelPrintMode;
  /** Label template override (defaults to resolveLabelTemplate(S.labelTemplate)) */
  template?: LabelTemplateSettings;
}

/** Flatten all nested groups into strict sheet-by-sheet order (Group order → Sheet #1, #2, …). */
export function buildOrderedSheetList(groups: NestGroup[], S: Settings): OrderedLabelSheet[] {
  const out: OrderedLabelSheet[] = [];
  let seqNo = 1;
  groups.forEach((g) => {
    const materialLabel = resolveSheetMatLabel(S, g);
    const sortedSheets = [...g.sheets].sort((a, b) => a.index - b.index);
    sortedSheets.forEach((s) => {
      out.push({
        sheetKey: `${g.key}::${s.index}`,
        seqNo: seqNo++,
        sheetNo: s.index + 1,
        group: g,
        sheet: s,
        materialLabel,
        partCount: s.placed.length,
        offcutCount: s.offcuts.length,
      });
    });
  });
  return out;
}

/** Build label print HTML strictly Sheet 1 → N, Arrange #1 → K inside each sheet. */
export function buildSelectedSheetLabelsHtml(
  groups: NestGroup[],
  S: Settings,
  project?: ProjectInfo | null,
  cabs?: Cabinet[],
  opts?: SheetLabelPrintOptions,
): string {
  const tpl = resolveLabelTemplate(opts?.template ?? S.labelTemplate);
  const mode: LabelPrintMode = opts?.printMode ?? tpl.printMode ?? "thermal";
  const isThermal = mode === "thermal";
  const includeOffcuts = opts?.includeOffcuts ?? tpl.includeOffcuts ?? true;
  const lang = tpl.language;
  const projName = project?.name?.trim() || "CNC Production Batch";
  const cabTypeMap = cabs ? new Map<string, string>(cabs.map((c) => [c.id, getCabinetTypePrintLabel(c.type)])) : null;

  const allSheets = buildOrderedSheetList(groups, S);
  const filterSet = opts?.selectedKeys
    ? opts.selectedKeys instanceof Set
      ? opts.selectedKeys
      : new Set(opts.selectedKeys)
    : null;
  const selected = filterSet ? allSheets.filter((item) => filterSet.has(item.sheetKey)) : allSheets;

  let totalParts = 0;
  let totalOffcuts = 0;
  const thermalCards: string[] = [];
  const gridSections: string[] = [];

  selected.forEach((entry) => {
    const { sheet: s, group: g, materialLabel, sheetNo, seqNo } = entry;
    const bitMm = resolveSheetCutParams(s, S).bitMm;
    const sheetCards: string[] = [];

    s.placed.forEach((pp, idx) => {
      const p = pp.part;
      const partNo = idx + 1;
      const card = renderPartLabelCardHtml(
        {
          part: p,
          partNo,
          materialLabel,
          projectName: project?.name,
          sheetNo,
          rotated: pp.rotated,
          rotDeg: pp.rotDeg,
          mirrorX: pp.mirrorX,
          mirrorY: pp.mirrorY,
          boardX: S.sheetMargin + pp.x,
          boardY: S.sheetMargin + pp.y,
          cutW: pp.w,
          cutH: pp.h,
          sheet: s,
          sheetPlacedIndex: idx,
          marginMm: S.sheetMargin,
          cabinetTypeLabel: cabTypeMap?.get(p.cabId),
          cutBitLabel: `BIT Ø${bitMm}mm`,
        },
        tpl,
      );
      sheetCards.push(card);
      thermalCards.push(card);
      totalParts += 1;
    });

    if (includeOffcuts && s.offcuts.length > 0) {
      s.offcuts.forEach((o, oi) => {
        const card = renderOffcutLabelCardHtml(o, oi, s, materialLabel, g.thickness, S.sheetMargin, tpl);
        sheetCards.push(card);
        thermalCards.push(card);
        totalOffcuts += 1;
      });
    }

    if (!isThermal) {
      const heading =
        lang === "ar"
          ? `لوح ${seqNo} (#${sheetNo}) — ${escH(materialLabel)} · ${s.placed.length} قطعة${includeOffcuts && s.offcuts.length ? ` · ${s.offcuts.length} فضلة` : ""}`
          : lang === "both"
            ? `Sheet ${seqNo} (#${sheetNo}) / لوح #${sheetNo} — ${escH(materialLabel)} · ${s.placed.length} parts${includeOffcuts && s.offcuts.length ? ` · ${s.offcuts.length} offcuts` : ""}`
            : `Sheet ${seqNo} (#${sheetNo}) — ${escH(materialLabel)} · ${s.placed.length} part${s.placed.length === 1 ? "" : "s"}${includeOffcuts && s.offcuts.length ? ` · ${s.offcuts.length} offcut${s.offcuts.length === 1 ? "" : "s"}` : ""}`;
      gridSections.push(`<div class="lbl-section">${heading}</div><div class="lbl-grid">${sheetCards.join("")}</div>`);
    }
  });

  if (isThermal) {
    const body = `<div class="lbl-grid">${thermalCards.join("") || '<p style="font-size:9pt;color:#64748b">No labels selected.</p>'}</div>`;
    return buildLabelDocumentHtml(`Labels — ${projName}`, body, tpl, project, "thermal");
  }

  const headerTitle =
    lang === "ar"
      ? `${escH(projName)} — ملصقات القطع والفضلات`
      : lang === "both"
        ? `${escH(projName)} — Stickers / ملصقات القطع`
        : `${escH(projName)} — Nested Part &amp; Offcut Stickers`;

  const body = `
    <div class="lbl-hdr"><strong>${headerTitle}</strong><span dir="ltr">${selected.length} sheet${selected.length === 1 ? "" : "s"} · ${totalParts} parts${includeOffcuts ? ` · ${totalOffcuts} offcuts` : ""} · ${tpl.widthMm}×${tpl.heightMm}mm · ${escH(new Date().toLocaleDateString())}</span></div>
    ${gridSections.join("") || '<p style="font-size:9pt;color:#64748b">No nested parts yet.</p>'}
  `;
  return buildLabelDocumentHtml(`Stickers — ${projName}`, body, tpl, project, "grid");
}

export function labelsHtml(
  cabs: Cabinet[],
  S: Settings,
  ov: GrainOverrides = {},
  panels: PanelItem[] = [],
  rot: RotationOverrides = {},
  size: SizeOverrides = {},
  cutList: CutListOverrides = {},
  project?: ProjectInfo | null,
  groups?: NestGroup[],
  skip: SkipNestOverrides = {},
): string {
  const tpl = resolveLabelTemplate(S.labelTemplate);
  const parts = allParts(cabs, S, ov, panels, rot, skip, size, cutList, project?.cabinetGroups).filter((p) => !p.skipNest);
  const nestGroups =
    parts.length > 0
      ? (groups && groups.length > 0 ? groups : nestParts(parts, S))
      : [];

  // Always print strictly sheet-by-sheet in exact arrange/cut order when nested sheets exist
  if (nestGroups.length > 0 && nestGroups.some((g) => g.sheets.length > 0)) {
    return buildSelectedSheetLabelsHtml(nestGroups, S, project, cabs, {
      includeOffcuts: false,
      template: tpl,
    });
  }

  // Fallback only when no sheets exist yet
  const cabTypeMap = new Map<string, string>(cabs.map((c) => [c.id, getCabinetTypePrintLabel(c.type)]));
  const cards: string[] = [];
  parts.forEach((p, idx) => {
    const partNo = p.partNumber ?? idx + 1;
    const matNameStr = matLabel(S, p);
    for (let i = 0; i < p.qty; i++) {
      cards.push(
        renderPartLabelCardHtml(
          {
            part: p,
            partNo,
            materialLabel: `${matNameStr} ${p.thickness}mm`,
            projectName: project?.name,
            qtyTag: p.qty > 1 ? `(${i + 1}/${p.qty})` : undefined,
            cutW: p.w,
            cutH: p.h,
            marginMm: S.sheetMargin,
            cabinetTypeLabel: cabTypeMap.get(p.cabId),
          },
          tpl,
        ),
      );
    }
  });

  const body = `<div class="lbl-grid">${cards.join("") || '<p style="font-size:9pt;color:#64748b">No parts to print.</p>'}</div>`;
  return buildLabelDocumentHtml("Production Part Labels", body, tpl, project);
}

/** Grain-direction & Offcut Remnant Sticker Sheet grouped strictly by nested board in cut order. */
export function stickersHtml(
  groups: NestGroup[],
  S: Settings,
  project?: ProjectInfo | null,
  cabs?: Cabinet[],
  opts?: SheetLabelPrintOptions,
): string {
  return buildSelectedSheetLabelsHtml(groups, S, project, cabs, opts);
}

/** Workshop Shop Drawing sheet: Front Elevation + Carcass/Divider Boring Reference + Full Cut List. */
export function shopDrawingHtml(
  cabs: Cabinet[],
  S: Settings,
  project?: ProjectInfo | null,
  ov: GrainOverrides = {},
  panels: PanelItem[] = [],
  rot: RotationOverrides = {},
  size: SizeOverrides = {},
  cutList: CutListOverrides = {},
  skip: SkipNestOverrides = {},
): string {
  const projName = project?.name?.trim() || "Untitled Project";
  const dateStr = new Date().toLocaleString();
  const frontSvg = frontElevationSvg(cabs, panels);
  const parts = allParts(cabs, S, ov, panels, rot, skip, size, cutList, project?.cabinetGroups).filter((p) => !p.skipNest);
  const totalQty = parts.reduce((a, p) => a + p.qty, 0);

  const dividerRows = parts
    .filter((p) => /vertical divider|side panel L/i.test(p.name))
    .map((p) => {
      const shelfYs = [...new Set(p.holes.filter((h) => h.kind === "shelf").map((h) => Math.round(h.y * 10) / 10))].sort((a, b) => a - b);
      const frontDatum = p.band.left && !p.band.right ? "LEFT (opposite Side L)" : p.band.right ? "RIGHT" : "TOP";
      return `<tr>
        <td>${escH(p.cabName)}</td>
        <td><b>${escH(p.name)}</b></td>
        <td class="num">${p.w} × ${p.h} × ${p.thickness}</td>
        <td>${escH(frontDatum)}</td>
        <td class="num">${p.holes.length}</td>
        <td class="mono small">${shelfYs.length ? shelfYs.join(", ") : "—"}</td>
      </tr>`;
    })
    .join("");

  const cutRows = parts
    .map(
      (p, i) => `<tr>
        <td class="num">${p.partNumber ?? i + 1}</td>
        <td>${p.groupName ? escH(p.groupName) : "—"}</td>
        <td>${escH(p.cabName)}</td>
        <td>${escH(p.name)}</td>
        <td>${escH(matLabel(S, p))}</td>
        <td class="num">${p.thickness}</td>
        <td class="num">${p.w}</td>
        <td class="num">${p.h}</td>
        <td class="num">${p.qty}</td>
        <td>${escH(bandStr(p.band))}</td>
        <td class="num">${p.holes.length * p.qty}</td>
      </tr>`,
    )
    .join("");

  return `<!doctype html><html><head><meta charset="utf-8"><title>Shop Drawing — ${escH(projName)}</title>
  <style>@page{margin:10mm;size:A4 landscape}
  *{box-sizing:border-box}
  body{margin:0;padding:10mm;font-family:Arial,Helvetica,sans-serif;color:#0f172a;font-size:10.5px}
  .hdr{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0f172a;padding-bottom:6px;margin-bottom:10px}
  h1{margin:0;font-size:18px} h2{font-size:13px;margin:14px 0 6px;border-bottom:1px solid #cbd5e1;padding-bottom:3px}
  .meta{font-family:monospace;font-size:10px;color:#334155;text-align:right}
  .elev{border:1px solid #cbd5e1;border-radius:6px;padding:6px;background:#fff;margin-bottom:10px}
  .elev svg{width:100%;height:auto;max-height:290px}
  table{width:100%;border-collapse:collapse;margin-top:6px}
  th,td{border:1px solid #94a3b8;padding:4px 6px;text-align:left;font-size:9.5px}
  th{background:#f1f5f9;font-weight:700}
  .num{text-align:right;font-family:monospace} .mono{font-family:monospace} .small{font-size:8.5px}
  .page-break{page-break-before:always}
  </style></head><body>
  <div class="hdr">
    <div>
      <h1>Shop Drawing & CNC Production Sheet — ${escH(projName)}</h1>
      <div>${cabs.length} cabinets · ${totalQty} total cut pieces · Units: mm · Datum boring & banding sheet</div>
    </div>
    <div class="meta">
      Body ${S.bodyThk}mm · MDF ${S.mdfThk}mm · Back ${S.backThk}mm · Div Deduct ${S.dividerDeduct}mm<br/>
      Shelf pins: Ø${S.holeDiameter}mm · ${S.shelfHoleCenter}/${S.shelfHoleSpacing}×${S.shelfHolesPerSide} · Generated ${escH(dateStr)}
    </div>
  </div>
  <div class="elev">${frontSvg || "<p>No elevation geometry available.</p>"}</div>
  <h2>Side Panel L vs Vertical Divider Boring & Front-Edge Datum Schedule</h2>
  <table>
    <thead><tr><th>Cabinet</th><th>Panel</th><th>Size (mm)</th><th>Front Edge</th><th>Holes</th><th>Shelf Hole Y Elevations (mm from bottom)</th></tr></thead>
    <tbody>${dividerRows || '<tr><td colspan="6">No vertical dividers or Side L shelf borings in project.</td></tr>'}</tbody>
  </table>
  <div class="page-break"></div>
  <h2>Complete Workshop Cut List (${parts.length} line items · ${totalQty} pcs)</h2>
  <table>
    <thead><tr><th>#</th><th>Group</th><th>Cabinet</th><th>Part</th><th>Material</th><th>Thk</th><th>L (mm)</th><th>W (mm)</th><th>Qty</th><th>Banding</th><th>Holes</th></tr></thead>
    <tbody>${cutRows}</tbody>
  </table>
  <script>window.onload=()=>window.print()</script></body></html>`;
}

export interface ClientQuoteOpts {
  project?: ProjectInfo | null;
  customers?: Customer[] | null;
  panels?: PanelItem[];
  grain?: GrainOverrides;
  rot?: RotationOverrides;
  skip?: SkipNestOverrides;
  size?: SizeOverrides;
  cutList?: CutListOverrides;
  markupPct?: number;
  deliveryFee?: number;
  installFee?: number;
  validDays?: number;
  quoteNotes?: string;
}

/** Client-facing commercial Quote PDF (material + hardware BOM subtotal + margin + delivery/install). */
export function clientQuoteHtml(cabs: Cabinet[], S: Settings, opts: ClientQuoteOpts = {}): string {
  const project = opts.project ?? null;
  const panels = opts.panels ?? [];
  const grain = opts.grain ?? {};
  const rot = opts.rot ?? {};
  const skip = opts.skip ?? {};
  const size = opts.size ?? {};
  const cutList = opts.cutList ?? {};
  const projName = project?.name?.trim() || "Cabinetry Proposal";
  const bomCurrency = normalizeBomCurrency(project?.bomCurrency);
  const customer = opts.customers?.find((c) => c.id === project?.customerId) ?? null;
  const wastePct = wastePctOf(S);

  const partsForArea = allParts(cabs, S, grain, panels, rot, skip, size, cutList, project?.cabinetGroups);
  const nesting = nestParts(partsForArea, S);
  const sheetCount: Record<string, number> = {};
  nesting.forEach((g) => {
    const k = `${g.material}@${g.matId ?? "def"}`;
    sheetCount[k] = (sheetCount[k] ?? 0) + g.sheets.length;
  });

  const materials: Record<string, number> = {};
  const backArea: Record<string, number> = {};
  partsForArea.forEach((p) => {
    const m = p.material === "plywood" ? (p.matId ?? "plywood") : p.material === "back" ? `back:${p.matId ?? "def"}` : p.material;
    materials[m] = (materials[m] ?? 0) + (p.w / 1000) * (p.h / 1000) * p.qty;
    if (p.material === "back") backArea[m] = (backArea[m] ?? 0) + (p.w / 1000) * (p.h / 1000) * p.qty;
  });
  const banding = bandingByMaterial(cabs, S, grain, panels, rot);

  type QLine = { category: string; item: string; qty: number; unit: string; orderQty: number };
  const lines: QLine[] = [];
  (S.plyMaterials ?? []).forEach((pm) => {
    const area = materials[pm.id] ?? 0;
    if (area > 0) {
      const q = sheetCount[`plywood@${pm.id}`] ?? 0;
      const plyDims = pm.sheetW && pm.sheetH ? { w: pm.sheetW, h: pm.sheetH } : (S.materialSheets?.plywood ?? { w: S.sheetW, h: S.sheetH });
      lines.push({ category: "Materials", item: `${pm.name} (${plyDims.w}×${plyDims.h})`, qty: q, unit: "sheets", orderQty: q });
    }
  });
  if (materials["mdf"]) {
    const mdfDims = (S.mdfSheet === "1220x3050" || S.mdfSheet === "3050x1220") ? { w: 1220, h: 3050 } : (S.materialSheets?.mdf ?? { w: S.sheetW, h: S.sheetH });
    const q = sheetCount["mdf@def"] ?? Math.ceil(materials["mdf"] / ((mdfDims.w / 1000) * (mdfDims.h / 1000)));
    const mdfLabel = S.mdfSheet === "auto" ? `${mdfDims.w}×${mdfDims.h} auto` : S.mdfSheet;
    lines.push({ category: "Materials", item: `MDF (${mdfLabel})`, qty: q, unit: "sheets", orderQty: q });
  }
  Object.entries(backArea).forEach(([key, area]) => {
    const mid = key.slice("back:".length);
    const pm = plyMaterialById(S, mid === "def" ? null : mid);
    const backDims = S.materialSheets?.back ?? { w: S.sheetW, h: S.sheetH };
    const q = sheetCount[`back@${mid}`] ?? Math.ceil(area / ((backDims.w / 1000) * (backDims.h / 1000)));
    lines.push({ category: "Materials", item: `Veneer back — ${pm.name} (${backDims.w}×${backDims.h})`, qty: q, unit: "sheets", orderQty: q });
  });
  banding.forEach((b) => {
    const q = Math.round(b.meters * 10) / 10;
    const item = `Edge banding — ${b.material}`;
    lines.push({ category: "Materials", item, qty: q, unit: "m", orderQty: bomOrderQty(q, "m", item, wastePct) });
  });

  // Tally hinges, drawer slides, hanging rails, shelf pins, glass doors, and fitting hardware identically to BomTab
  let qHinges = 0;
  let qRailMm = 0;
  const qSlides: Record<number, number> = {};
  cabs.forEach((cab) => {
    const qty = cab.qty ?? 1;
    const kick = modelKickH(cab, S);
    const fullSpan = (modelStackOn(cab) ? modelStackedHeights(cab).reduce((a, h) => a + h, 0) : cab.height) - kick;
    const fullDoorActive = modelStackOn(cab) && !!cab.fullDoor && cab.fullDoor !== "off";
    cab.rows.forEach((row) => {
      const lays = columnLayout(cab, row, S);
      row.columns.forEach((col, ci) => {
        if (col.door && !col.fixed && !fullDoorActive) {
          const allHidden = col.drawers.length > 0 && col.drawers.every((dr) => dr.hidden);
          if (!columnHasDrawers(col) || allHidden) {
            const lay = lays.find((l) => l.col.id === col.id) ?? lays[ci];
            const faceW = lays.length === 1 ? cab.width : columnFaceWidth(cab, lay, S);
            const dd = doorDims(faceW, col.door.full ? fullSpan : row.h, col.door, S);
            qHinges += qty * dd.count * effectiveHingeCount(col.door, dd.h);
          }
        }
        col.drawers.forEach((dr) => {
          const cm = Math.round(dr.slideDepthCm);
          qSlides[cm] = (qSlides[cm] ?? 0) + qty;
        });
        if (col.rail && col.rail !== "off") {
          const rails = col.rail === "double" ? 2 : 1;
          qRailMm += rails * qty * (lays[ci]?.w ?? cab.width - 2 * S.bodyThk);
        }
      });
    });
    if (fullDoorActive) {
      const raw = cab.fullDoor as string;
      const fdSuffix = raw.includes("-") ? raw.split("-")[1] : "";
      const fdType = fdSuffix === "double" ? "double" : fdSuffix === "left" || fdSuffix === "right" ? "single" : cab.width > 620 ? "double" : "single";
      const fdSpec: any = { type: fdType, style: "overlay", swing: fdSuffix === "right" ? "right" : "left", material: raw.startsWith("glass") ? "glass" : raw.startsWith("poly") || raw.startsWith("ply") ? "poly" : "mdf", mdfThk: S.mdfThk, hingeBrand: "Universal 35mm", hasHandle: false, handlePos: "center", full: true, hingeCount: cab.fullDoorHinges };
      const dd = doorDims(cab.width, fullSpan, fdSpec, S);
      qHinges += qty * dd.count * effectiveHingeCount(fdSpec, dd.h);
    }
  });
  const cabQtyMap = new Map(cabs.map((c) => [c.id, c.qty ?? 1]));
  const qGlassAgg: Record<string, { qty: number; w: number; h: number }> = {};
  modelGlassDoorRefs(cabs, S).forEach((g) => {
    const key = g.name.replace(" (reference)", "");
    const cur = (qGlassAgg[key] ??= { qty: 0, w: g.w, h: g.h });
    cur.qty += cabQtyMap.get(g.cabId) ?? 1;
  });
  Object.entries(qGlassAgg).forEach(([name, { qty, w, h }]) => {
    lines.push({ category: "Hardware", item: `${name} · ${w}×${h}`, qty, unit: "pcs", orderQty: qty });
  });
  if (qHinges > 0) {
    const item = "Hinges — Universal 35mm";
    lines.push({ category: "Hardware", item, qty: qHinges, unit: "pcs", orderQty: bomOrderQty(qHinges, "pcs", item, wastePct) });
  }
  Object.keys(qSlides)
    .map(Number)
    .sort((a, b) => a - b)
    .forEach((cm) => {
      if (qSlides[cm] > 0) lines.push({ category: "Hardware", item: `Drawer slides ${cm}0mm`, qty: qSlides[cm], unit: "pairs", orderQty: qSlides[cm] });
    });
  if (qRailMm > 0) {
    const qty = Math.round((qRailMm / 1000) * 10) / 10;
    lines.push({ category: "Hardware", item: "Hanging rails", qty, unit: "m", orderQty: qty });
  }
  const shelvesCount = partsForArea.filter((p) => p.name.startsWith("Shelf")).reduce((a, p) => a + p.qty, 0);
  if (shelvesCount > 0) {
    const item = "Shelf pins (32mm)";
    lines.push({ category: "Hardware", item, qty: shelvesCount * 4, unit: "pcs", orderQty: bomOrderQty(shelvesCount * 4, "pcs", item, wastePct) });
  }
  fittingHardwareBom(cabs, S).forEach((fh) => {
    lines.push({ category: "Hardware", item: fh.item, qty: fh.qty, unit: fh.unit, orderQty: fh.qty });
  });
  const ctRows = countertopBomRows(cabs, project?.room);
  ctRows.forEach((ctRow) => {
    lines.push({ category: ctRow.category, item: ctRow.item, qty: ctRow.qty, unit: ctRow.unit, orderQty: ctRow.qty });
  });

  let directCost = 0;
  for (const row of lines) {
    const unitCost = project?.bomUnitCosts?.[bomCostKey(row.category, row.item, row.unit)];
    if (Number.isFinite(unitCost)) directCost += row.orderQty * unitCost!;
  }

  const markupPct = Math.max(0, Number.isFinite(opts.markupPct) ? opts.markupPct! : 30);
  const deliveryFee = Math.max(0, Number.isFinite(opts.deliveryFee) ? opts.deliveryFee! : 0);
  const installFee = Math.max(0, Number.isFinite(opts.installFee) ? opts.installFee! : 0);
  const validDays = Math.max(1, Math.round(opts.validDays ?? 14));
  const marginAmount = directCost * (markupPct / 100);
  const cabinetrySubtotal = directCost + marginAmount;
  const grandTotal = cabinetrySubtotal + deliveryFee + installFee;
  const frontSvg = frontElevationSvg(cabs, panels);

  const cabRows = cabs
    .map(
      (c, i) => `<tr>
        <td class="num">${i + 1}</td>
        <td><b>${escH(c.name)}</b></td>
        <td>${escH(c.type)}</td>
        <td class="num">${c.width} × ${c.height} × ${c.depth} mm</td>
        <td class="num">${c.qty}</td>
        <td>${c.hasFronts !== false ? `${S.mdfThk}mm MDF` : "Open"} · ${c.hasBack !== false ? `${S.backThk}mm Back` : "No Back"}</td>
      </tr>`,
    )
    .join("");

  return `<!doctype html><html><head><meta charset="utf-8"><title>Client Quote — ${escH(projName)}</title>
  <style>@page{margin:12mm;size:A4}
  *{box-sizing:border-box}
  body{margin:0;padding:12mm;font-family:Arial,Helvetica,sans-serif;color:#0f172a;font-size:11px;line-height:1.45}
  .banner{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #0284c7;padding-bottom:10px;margin-bottom:14px}
  h1{margin:0;font-size:22px;color:#0f172a} h2{font-size:14px;margin:16px 0 6px;color:#0369a1;border-bottom:1px solid #cbd5e1;padding-bottom:3px}
  .grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px}
  .box{border:1px solid #cbd5e1;border-radius:6px;padding:10px;background:#f8fafc}
  table{width:100%;border-collapse:collapse;margin-top:6px}
  th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left;font-size:10px}
  th{background:#f1f5f9;font-weight:700}
  .num{text-align:right;font-family:monospace}
  .totals{margin-left:auto;width:320px;margin-top:12px}
  .totals td{font-size:11px}
  .grand td{background:#0f172a;color:#fff;font-size:13px;font-weight:700}
  .elev svg{width:100%;height:auto;max-height:240px;border:1px solid #e2e8f0;border-radius:6px}
  .sig{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:22px}
  .sig .box{height:64px}
  </style></head><body>
  <div class="banner">
    <div>
      <h1>Client Cabinetry Quote</h1>
      <div>${escH(projName)} · Issue Date: ${escH(new Date().toLocaleDateString())} · Valid ${validDays} days</div>
    </div>
    <div style="text-align:right">
      <div style="font-size:10px;color:#475569;text-transform:uppercase;font-weight:700">Estimated Proposal Total</div>
      <div style="font-size:22px;font-weight:800;color:#0369a1;font-family:monospace">${escH(formatBomMoney(grandTotal, bomCurrency))}</div>
    </div>
  </div>
  <div class="grid2">
    <div class="box"><b>Prepared For</b><br/>${customer ? `${escH(customer.name)}<br/>${escH(customer.phone || "")} ${customer.email ? "· " + escH(customer.email) : ""}<br/>${escH(customer.address || "")}` : "Walk-in / Client"}</div>
    <div class="box"><b>Specification Summary</b><br/>Carcass: ${S.bodyThk}mm · Fronts: ${S.mdfThk}mm MDF · Back: ${S.backThk}mm<br/>${cabs.length} cabinet units (${cabs.reduce((a, c) => a + Math.max(1, c.qty), 0)} total pcs)</div>
  </div>
  <h2>Elevation Preview</h2>
  <div class="elev">${frontSvg || "<p>No elevation available.</p>"}</div>
  <h2>Scope of Cabinetry</h2>
  <table>
    <thead><tr><th>#</th><th>Unit</th><th>Category</th><th>Dimensions (W × H × D)</th><th>Qty</th><th>Construction</th></tr></thead>
    <tbody>${cabRows}</tbody>
  </table>
  ${ctRows.length > 0 && project?.room?.countertop ? `<h2>Countertop &amp; Architectural Specification</h2><div class="box"><b>${escH(project.room.countertop.materialName)}</b> (${project.room.countertop.thickness}mm · Edge: ${escH(project.room.countertop.edgeProfile ?? "eased")})<ul style="margin:6px 0 0 18px;padding:0">${ctRows.map((r) => `<li><b>${escH(r.item)}</b> — ${r.qty} ${escH(r.unit)} <span style="color:#475569">(${escH(r.note)})</span></li>`).join("")}</ul></div>` : ""}
  <h2>Investment Summary</h2>
  <table class="totals">
    <tbody>
      <tr><td>Materials & Hardware Base</td><td class="num">${escH(formatBomMoney(directCost, bomCurrency))}</td></tr>
      <tr><td>Fabrication & Margin (${markupPct}%)</td><td class="num">${escH(formatBomMoney(marginAmount, bomCurrency))}</td></tr>
      <tr><td>Delivery</td><td class="num">${escH(formatBomMoney(deliveryFee, bomCurrency))}</td></tr>
      <tr><td>Installation</td><td class="num">${escH(formatBomMoney(installFee, bomCurrency))}</td></tr>
      <tr class="grand"><td>Total Quote</td><td class="num">${escH(formatBomMoney(grandTotal, bomCurrency))}</td></tr>
    </tbody>
  </table>
  ${opts.quoteNotes ? `<div class="box" style="margin-top:12px"><b>Terms & Notes:</b><br/>${escH(opts.quoteNotes).replace(/\n/g, "<br/>")}</div>` : ""}
  <div class="sig">
    <div class="box"><b>Client Acceptance & Date</b></div>
    <div class="box"><b>Workshop Approval</b></div>
  </div>
  <script>window.onload=()=>window.print()</script></body></html>`;
}

/**
 * Convert an inline SVG string into a crisp high-resolution PNG data URL on white canvas.
 */
export async function svgToPngDataUrl(svgString: string, maxWidth = 1800): Promise<string> {
  if (!svgString || typeof document === "undefined") return "";
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgString, "image/svg+xml");
    const svgEl = doc.documentElement;
    const vb = (svgEl.getAttribute("viewBox") || "").split(/\s+/).map(Number);
    const vbW = vb.length === 4 && vb[2] > 0 ? vb[2] : Number(svgEl.getAttribute("width")) || 1200;
    const vbH = vb.length === 4 && vb[3] > 0 ? vb[3] : Number(svgEl.getAttribute("height")) || 520;
    const outW = Math.max(400, Math.min(maxWidth, Math.round(vbW * 1.6)));
    const outH = Math.max(200, Math.round((outW * vbH) / Math.max(1, vbW)));

    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = (err) => reject(err);
        image.src = url;
      });
      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return "";
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, outW, outH);
      ctx.drawImage(img, 0, 0, outW, outH);
      return canvas.toDataURL("image/png");
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return "";
  }
}

export interface PresentationPackOpts extends ClientQuoteOpts {
  render3dPng?: string | null;
  elevationPng?: string | null;
}

/**
 * Architectural Client Presentation & Proposal Pack:
 * Hero 3D high-resolution render + Dimensioned Front Elevation +
 * Finish & Countertop Material Schedule + Cabinetry Scope + Investment Summary.
 */
export function clientPresentationPackHtml(cabs: Cabinet[], S: Settings, opts: PresentationPackOpts = {}): string {
  const { project, panels = [], render3dPng, elevationPng } = opts;
  const customers = opts.customers ?? [];
  const projName = project?.name?.trim() || "Custom Cabinetry & Kitchen Proposal";
  const bomCurrency = normalizeBomCurrency(project?.bomCurrency);
  const customer = customers.find((c) => c.id === project?.customerId) ?? null;
  const ct = project?.room?.countertop;
  const ctRows = countertopBomRows(cabs, project?.room);
  const wastePct = wastePctOf(S);

  const parts = allParts(cabs, S, opts.grain ?? {}, panels, opts.rot ?? {}, opts.skip ?? {}, opts.size ?? {}, opts.cutList ?? {}, project?.cabinetGroups);
  const merged = allPartsMerged(cabs, S, opts.grain ?? {}, panels, opts.rot ?? {}, opts.skip ?? {}, opts.size ?? {}, opts.cutList ?? {}, project?.cabinetGroups);
  const nesting = nestParts(parts, S);
  const sheetCount: Record<string, number> = {};
  nesting.forEach((g) => {
    const k = `${g.material}@${g.matId ?? "def"}`;
    sheetCount[k] = (sheetCount[k] ?? 0) + g.sheets.length;
  });

  let directCost = 0;
  const priceLookup = (category: string, item: string, unit: string, qty: number) => {
    const ord = bomOrderQty(qty, unit, item, wastePct);
    const unitCost = project?.bomUnitCosts?.[bomCostKey(category, item, unit)];
    if (Number.isFinite(unitCost)) directCost += ord * unitCost!;
  };
  const matArea: Record<string, number> = {};
  merged.forEach((p) => {
    const k = p.material === "plywood" ? `ply:${p.matId ?? "def"}` : p.material === "back" ? `back:${p.matId ?? "def"}` : p.material;
    matArea[k] = (matArea[k] ?? 0) + (p.w * p.h * p.qty) / 1e6;
  });
  Object.entries(matArea).forEach(([k, a]) => {
    if (k.startsWith("ply:")) {
      const id = k.slice(4);
      const pm = plyMaterialById(S, id === "def" ? null : id);
      const plyDims = pm.sheetW && pm.sheetH ? { w: pm.sheetW, h: pm.sheetH } : (S.materialSheets?.plywood ?? { w: S.sheetW, h: S.sheetH });
      priceLookup("Materials", `${pm.name} (${plyDims.w}x${plyDims.h})`, "sheets", sheetCount[`plywood@${id}`] ?? 0);
    } else if (k === "mdf") {
      priceLookup("Materials", `MDF (${S.mdfSheet})`, "sheets", sheetCount["mdf@def"] ?? Math.ceil(a / 2.9768));
    } else if (k.startsWith("back:")) {
      const id = k.slice(5);
      const pm = plyMaterialById(S, id === "def" ? null : id);
      const backDims = S.materialSheets?.back ?? { w: S.sheetW, h: S.sheetH };
      priceLookup("Materials", `Veneer back — ${pm.name} (${backDims.w}x${backDims.h})`, "sheets", sheetCount[`back@${id}`] ?? 0);
    }
  });
  bandingByMaterial(cabs, S, opts.grain ?? {}, panels, opts.rot ?? {}).forEach((b) =>
    priceLookup("Materials", `Edge banding - ${b.material}`, "m", Math.round(b.meters * 10) / 10),
  );
  ctRows.forEach((r) => priceLookup(r.category, r.item, r.unit, r.qty));

  const markupPct = Math.max(0, Number.isFinite(opts.markupPct) ? opts.markupPct! : 30);
  const deliveryFee = Math.max(0, Number.isFinite(opts.deliveryFee) ? opts.deliveryFee! : 0);
  const installFee = Math.max(0, Number.isFinite(opts.installFee) ? opts.installFee! : 0);
  const validDays = Math.max(1, Math.round(opts.validDays ?? 14));
  const marginAmount = directCost * (markupPct / 100);
  const grandTotal = directCost + marginAmount + deliveryFee + installFee;

  const frontSvg = frontElevationSvg(cabs, panels);
  const usedPlyIds = [...new Set(cabs.map((c) => c.matId || S.plyMaterials?.[0]?.id || "").filter(Boolean))];
  const finishCards = usedPlyIds
    .map((id) => plyMaterialById(S, id))
    .map(
      (pm) => `<div class="swatch">
        <div class="chip" style="background:${escH(pm.color)}"></div>
        <div><b>${escH(pm.name)}</b><div class="muted">Carcass Sheet · ${pm.solid ? "Solid Matte" : "Natural Grain"}</div></div>
      </div>`,
    )
    .join("");

  const cabRows = cabs
    .map(
      (c, i) => `<tr>
        <td class="num">${i + 1}</td>
        <td><b>${escH(c.name)}</b></td>
        <td>${escH(c.type)}</td>
        <td class="num">${c.width} × ${c.height} × ${c.depth} mm</td>
        <td class="num">${c.qty}</td>
        <td>${c.hasFronts !== false ? `${S.mdfThk}mm MDF` : "Open"} · ${c.hasBack !== false ? `${S.backThk}mm Back` : "No Back"}</td>
      </tr>`,
    )
    .join("");

  return `<!doctype html><html><head><meta charset="utf-8"><title>Client Presentation — ${escH(projName)}</title>
  <style>@page{margin:12mm;size:A4}
  *{box-sizing:border-box}
  body{margin:0;padding:12mm;font-family:Arial,Helvetica,sans-serif;color:#0f172a;font-size:11px;line-height:1.45;background:#fff}
  .hero{border-bottom:3px solid #0284c7;padding-bottom:10px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:flex-end}
  h1{margin:0;font-size:24px;letter-spacing:-0.02em}
  h2{font-size:13px;margin:16px 0 6px;color:#0369a1;text-transform:uppercase;letter-spacing:.06em;border-bottom:1px solid #cbd5e1;padding-bottom:4px}
  .muted{font-size:10px;color:#475569}
  .card{border:1px solid #cbd5e1;border-radius:6px;padding:10px;background:#f8fafc}
  .grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  .render-frame{border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;background:#f8fafc;text-align:center;margin-top:8px}
  .render-frame img{width:100%;height:auto;max-height:360px;object-fit:contain;display:block;margin:0 auto}
  .render-frame svg{width:100%;height:auto;max-height:240px;display:block}
  .swatches{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:6px}
  .swatch{display:flex;align-items:center;gap:8px;border:1px solid #cbd5e1;border-radius:6px;padding:6px 8px;background:#fff}
  .chip{width:26px;height:26px;border-radius:4px;border:1px solid rgba(0,0,0,0.2);flex-shrink:0}
  table{width:100%;border-collapse:collapse;margin-top:6px}
  th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left;font-size:10px}
  th{background:#f1f5f9;font-weight:700}
  .num{text-align:right;font-family:monospace}
  .grand td{background:#0f172a;color:#fff;font-size:13px;font-weight:700}
  .sig{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:20px}
  .sig .box{border:1px solid #cbd5e1;border-radius:6px;padding:10px;height:68px;background:#f8fafc}
  </style></head><body>
  <div class="hero">
    <div>
      <div class="muted" style="font-weight:700;text-transform:uppercase;color:#0284c7">Architectural Design &amp; Cabinetry Proposal</div>
      <h1>${escH(projName)}</h1>
      <div class="muted">Prepared ${escH(new Date().toLocaleDateString())} · Valid ${validDays} days · ${cabs.length} cabinet modules</div>
    </div>
    <div style="text-align:right">
      <div class="muted" style="font-weight:700;text-transform:uppercase">Estimated Total</div>
      <div style="font-size:22px;font-weight:800;color:#0369a1;font-family:monospace">${directCost > 0 ? escH(formatBomMoney(grandTotal, bomCurrency)) : "On Request"}</div>
    </div>
  </div>

  <div class="grid2">
    <div class="card"><b>Prepared For</b><br/>${customer ? `${escH(customer.name)}<br/>${escH(customer.phone || "")} ${customer.email ? "· " + escH(customer.email) : ""}<br/>${escH(customer.address || "")}` : "Client Presentation"}</div>
    <div class="card"><b>Cabinetry Specification</b><br/>Carcass: ${S.bodyThk}mm · Fronts: ${S.mdfThk}mm MDF · Back: ${S.backThk}mm<br/>Total Units: ${cabs.reduce((a, c) => a + Math.max(1, c.qty), 0)} pcs · Raw Panels: ${panels.length}</div>
  </div>

  <h2>3D Perspective Render</h2>
  <div class="render-frame">
    ${render3dPng ? `<img src="${render3dPng}" alt="3D Render"/>` : `<div style="padding:24px" class="muted">Open 3D View or Room Planner and export PNG to embed your architectural render.</div>`}
  </div>

  <h2>Dimensioned Front Elevation</h2>
  <div class="render-frame">
    ${elevationPng ? `<img src="${elevationPng}" alt="Front Elevation"/>` : frontSvg || `<div style="padding:18px" class="muted">No cabinet elevation available.</div>`}
  </div>

  <h2>Finish &amp; Countertop Material Schedule</h2>
  <div class="swatches">
    <div class="swatch">
      <div class="chip" style="background:${escH(S.colorMdf)}"></div>
      <div><b>Fronts (${S.mdfThk}mm)</b><div class="muted">Lacquered / Routed MDF</div></div>
    </div>
    ${finishCards}
    ${
      ct?.enabled
        ? `<div class="swatch">
            <div class="chip" style="background:${escH(ct.color)}"></div>
            <div><b>${escH(ct.materialName)}</b><div class="muted">${ct.thickness}mm · Edge: ${escH(ct.edgeProfile ?? "eased")}</div></div>
          </div>`
        : ""
    }
  </div>

  <h2>Scope of Cabinetry</h2>
  <table>
    <thead><tr><th>#</th><th>Module</th><th>Type</th><th>Dimensions (W × H × D)</th><th>Qty</th><th>Construction</th></tr></thead>
    <tbody>${cabRows || '<tr><td colspan="6" class="muted">No cabinets in project.</td></tr>'}</tbody>
  </table>

  ${
    directCost > 0
      ? `<h2>Proposal Investment</h2>
         <table style="width:320px;margin-left:auto">
           <tbody>
             <tr><td>Materials &amp; Hardware</td><td class="num">${escH(formatBomMoney(directCost, bomCurrency))}</td></tr>
             <tr><td>Fabrication &amp; Finishing (${markupPct}%)</td><td class="num">${escH(formatBomMoney(marginAmount, bomCurrency))}</td></tr>
             <tr><td>Delivery</td><td class="num">${escH(formatBomMoney(deliveryFee, bomCurrency))}</td></tr>
             <tr><td>Installation</td><td class="num">${escH(formatBomMoney(installFee, bomCurrency))}</td></tr>
             <tr class="grand"><td>Proposal Total</td><td class="num">${escH(formatBomMoney(grandTotal, bomCurrency))}</td></tr>
           </tbody>
         </table>`
      : ""
  }

  <div class="sig">
    <div class="box"><b>Client Signature &amp; Approval Date</b></div>
    <div class="box"><b>Designer / Workshop Sign-off</b></div>
  </div>
  <script>window.onload=()=>window.print()</script></body></html>`;
}

export function openPrintWindow(html: string) {
  // Print cleanly via hidden frame so it always works offline and inside sandboxed iframes
  try {
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.style.visibility = "hidden";
    // Strip inline auto-print trigger so parent onload drives printing once without double-dialogs
    iframe.srcdoc = html.replace(/<script>\s*window\.onload\s*=\s*\(\)\s*=>\s*window\.print\(\)\s*<\/script>/gi, "");
    const cleanup = () => {
      try {
        iframe.remove();
      } catch {}
    };
    iframe.onload = () => {
      try {
        const win = iframe.contentWindow;
        if (!win) {
          download("print-report.html", html, "text/html");
          cleanup();
          return;
        }
        win.addEventListener("afterprint", cleanup, { once: true });
        win.focus();
        win.print();
        window.setTimeout(cleanup, 60000);
      } catch {
        download("print-report.html", html, "text/html");
        cleanup();
      }
    };
    document.body.appendChild(iframe);
  } catch {
    download("print-report.html", html, "text/html");
  }
}

/* ================= O — multi-page BOM HTML report (needs E1 screenshot) ================= */

function escH(s: string) {
  return s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]!));
}

export interface BomReportOpts {
  screenshotDataUrl?: string | null;
}

export function bomReportHtml(
  cabinets: Cabinet[],
  settings: Settings,
  panels: PanelItem[] = [],
  grain: GrainOverrides = {},
  project?: ProjectInfo | null,
  customers?: Customer[] | null,
  opts: BomReportOpts = {},
  rot: RotationOverrides = {},
  skip: SkipNestOverrides = {},
  size: SizeOverrides = {},
): string {
  const now = new Date();
  const nowStr = now.toLocaleString();
  const dateStr = now.toLocaleDateString();
  const projName = project?.name?.trim() || "Untitled Project";
  const projType = project?.type || "-";
  const projStatus = project?.status || "draft";
  const projNotes = project?.notes || "";
  const bomCurrency = normalizeBomCurrency(project?.bomCurrency);
  const customer = customers?.find((c) => c.id === project?.customerId) ?? null;

  const frontSvg = frontElevationSvg(cabinets, panels);
  const parts = allParts(cabinets, settings, grain, panels, rot, skip, size, {}, project?.cabinetGroups);
  const merged = allPartsMerged(cabinets, settings, grain, panels, rot, skip, size, {}, project?.cabinetGroups);
  const nesting = nestParts(parts, settings);
  const totalSheets = nesting.reduce((a, g) => a + g.sheets.length, 0);
  const totalParts = merged.reduce((a, p) => a + p.qty, 0);
  const totalArea = merged.reduce((a, p) => a + (p.w * p.h * p.qty) / 1e6, 0);
  const totalBend = merged.reduce((a, p) => a + (bandLengthMm(p) * p.qty) / 1000, 0);
  const totalHoles = merged.reduce((a, p) => a + p.holes.length * p.qty, 0);
  const banding = bandingByMaterial(cabinets, settings, grain, panels, rot);
  const wastePct = wastePctOf(settings);

  let hinges = 0,
    railMm = 0;
  const slides: Record<number, number> = {};
  const materials: Record<string, number> = {};
  // veneer back area tracked PER PLYWOOD MATERIAL — the back follows the
  // cabinet's plywood (matId), so the BOM gets one line per back material
  const backArea: Record<string, number> = {};
  const matKeyOf = (p: { material: string; matId?: string | null }): string =>
    p.material === "plywood" ? (p.matId ?? "plywood") : p.material === "back" ? `back:${p.matId ?? "def"}` : p.material;
  // shelf PINS are hardware: 4 per shelf (2 per side) — the hole count drilled
  // per panel stays in the Drilling tab, the BOM only cares about pins bought
  const totalShelves = parts.filter((p) => p.name.startsWith("Shelf")).reduce((a, p) => a + p.qty, 0);
  const shelfPins = totalShelves * 4;
  const addArea = (p: { material: string; matId?: string | null; w: number; h: number; qty: number }) => {
    const m = matKeyOf(p);
    materials[m] = (materials[m] ?? 0) + (p.w / 1000) * (p.h / 1000) * p.qty;
    if (p.material === "back") backArea[m] = (backArea[m] ?? 0) + (p.w / 1000) * (p.h / 1000) * p.qty;
  };
  modelPanelParts(panels, settings).forEach(addArea);
  cabinets.forEach((cab) => {
    const qty = cab.qty ?? 1;
    allParts([cab], settings).forEach(addArea);
    // mdf/plywood door hinge cups (incl. full doors) — drillOps already
    // multiplies by qty; glass doors are reference parts NOT in drillOps,
    // so they are counted separately below (also × qty).
    modelDrillOps([cab], settings).forEach((op) => {
      if (op.type === "hinge") hinges++;
    });
    const fullSpan = (modelStackOn(cab) ? modelStackedHeights(cab).reduce((a, h) => a + h, 0) : cab.height) - modelKickH(cab, settings);
    // a cabinet-level full door suppresses every per-section door in the model
    // — don't double-count the suppressed per-column glass door hinges
    const fullDoorActive = !!cab.fullDoor && cab.fullDoor !== "off";
    cab.rows.forEach((row) => {
      const lays = columnLayout(cab, row, settings);
      row.columns.forEach((col, ci) => {
        if (col.door && !fullDoorActive && col.door.material === "glass" && col.door.type !== "sliding") {
          const faceW = lays.length === 1 ? cab.width : columnFaceWidth(cab, lays[ci], settings);
          const dd = doorDims(faceW, col.door.full ? fullSpan : row.h, col.door, settings);
          // hinges are PER LEAF — a double glass door has 2 leaves (the BOM tab
          // multiplies by dd.count; the printed report used to forget it)
          hinges += qty * dd.count * Math.min(6, Math.max(1, col.door.hingeCount ?? doorHingeCount(dd.h)));
        }
        col.drawers.forEach((dr) => {
          const cm = Math.round(dr.slideDepthCm);
          slides[cm] = (slides[cm] ?? 0) + qty;
        });
        if (col.rail && col.rail !== "off") {
          // hanging rails are sold BY THE METER: each rail spans the column's
          // clear width (lays[ci].w), a "double" rail is 2 rails, × cabinet qty
          const rails = col.rail === "double" ? 2 : 1;
          railMm += rails * (cab.qty ?? 1) * (lays[ci]?.w ?? cab.width - 2 * settings.bodyThk);
        }
      });
    });
    if ((cab.fullDoor as string)?.startsWith("glass")) {
      // same variant parsing as the BOM tab: glass / glass-left / glass-right / glass-double
      const fdRaw = cab.fullDoor as string;
      const fdSuffix = fdRaw.includes("-") ? fdRaw.split("-")[1] : "";
      const fdType = fdSuffix === "double" ? "double" : fdSuffix === "left" || fdSuffix === "right" ? "single" : cab.width > 620 ? "double" : "single";
      const leafH = doorDims(
        cab.width,
        fullSpan,
        { type: fdType, style: "overlay", swing: fdSuffix === "right" ? "right" : "left", material: "glass", mdfThk: settings.mdfThk, hingeBrand: "Universal 35mm", hasHandle: false, handlePos: "center", full: true, hingeCount: cab.fullDoorHinges } as any,
        settings,
      ).h;
      hinges += qty * Math.min(6, Math.max(1, cab.fullDoorHinges ?? doorHingeCount(leafH)));
    }
  });
  const sheetCount: Record<string, number> = {};
  nesting.forEach((g) => {
    const k = `${g.material}@${g.matId ?? "def"}`;
    sheetCount[k] = (sheetCount[k] ?? 0) + g.sheets.length;
  });

  type BomRow = { category: string; item: string; qty: number; unit: string; note?: string };
  const bomRows: BomRow[] = [];
  const plyMats = settings.plyMaterials ?? [];
  if (plyMats.length > 0) {
    plyMats.forEach((pm) => {
      const area = materials[pm.id] ?? 0;
      if (area > 0) {
        const plyDims = pm.sheetW && pm.sheetH ? { w: pm.sheetW, h: pm.sheetH } : (settings.materialSheets?.plywood ?? { w: settings.sheetW, h: settings.sheetH });
        bomRows.push({ category: "Materials", item: `${pm.name} (${plyDims.w}x${plyDims.h})`, qty: sheetCount[`plywood@${pm.id}`] ?? 0, unit: "sheets", note: `${area.toFixed(2)} m2 - ${pm.solid ? "solid" : "grain"} - nesting` });
      }
    });
  }
  if (materials["plywood"] && plyMats.length === 0) {
    const a = materials["plywood"] ?? 0;
    const plyDims = settings.materialSheets?.plywood ?? { w: settings.sheetW, h: settings.sheetH };
    if (a > 0) bomRows.push({ category: "Materials", item: `Plywood (${plyDims.w}x${plyDims.h})`, qty: Math.ceil(a / ((plyDims.w / 1000) * (plyDims.h / 1000))), unit: "sheets", note: `${a.toFixed(2)} m2` });
  }
  if (materials["mdf"]) {
    const mdfDims = (settings.mdfSheet === "1220x3050" || settings.mdfSheet === "3050x1220") ? { w: 1220, h: 3050 } : (settings.materialSheets?.mdf ?? { w: settings.sheetW, h: settings.sheetH });
    bomRows.push({ category: "Materials", item: `MDF (${settings.mdfSheet})`, qty: sheetCount["mdf@def"] ?? Math.ceil(materials["mdf"] / ((mdfDims.w / 1000) * (mdfDims.h / 1000))), unit: "sheets", note: `${materials["mdf"].toFixed(2)} m2 - nesting` });
  }
  // every veneer back material gets its own BOM line, named after the plywood
  // it follows — sheet count from the actual nesting output (back@<plyId>)
  Object.entries(backArea)
    .sort((a, b) => b[1] - a[1])
    .forEach(([key, area]) => {
      const mid = key.slice("back:".length);
      const pm = plyMaterialById(settings, mid === "def" ? null : mid);
      const backDims = settings.materialSheets?.back ?? { w: settings.sheetW, h: settings.sheetH };
      bomRows.push({
        category: "Materials",
        item: `Veneer back — ${pm.name} (${backDims.w}x${backDims.h})`,
        qty: sheetCount[`back@${mid}`] ?? Math.ceil(area / ((backDims.w / 1000) * (backDims.h / 1000))),
        unit: "sheets",
        note: `${area.toFixed(2)} m2 - follows ${pm.name} - nesting`,
      });
    });
  banding.forEach((b) => bomRows.push({ category: "Materials", item: `Edge banding - ${b.material}`, qty: Math.round(b.meters * 10) / 10, unit: "m", note: `${b.mm.toFixed(0)} mm` }));
  // Glass doors — PURCHASED hardware (alu + glass): listed in the BOM ONLY.
  // They never become a cut part, so cut list / nesting / DXF stay glass-free.
  const cabQtyOf = new Map(cabinets.map((c) => [c.id, c.qty ?? 1]));
  const glassAgg: Record<string, { qty: number; w: number; h: number }> = {};
  modelGlassDoorRefs(cabinets, settings).forEach((g) => {
    const key = g.name.replace(" (reference)", "");
    const cur = (glassAgg[key] ??= { qty: 0, w: g.w, h: g.h });
    cur.qty += cabQtyOf.get(g.cabId) ?? 1;
  });
  Object.entries(glassAgg).forEach(([name, { qty, w, h }]) => {
    // name already reads "Glass door" / "Glass full door L" etc.
    bomRows.push({ category: "Hardware", item: `${name} - ${w}x${h}`, qty, unit: "pcs", note: "purchased (alu + glass) - NOT cut - NOT in DXF - drill 35mm hinge cups in the glass (positions in Drilling)" });
  });
  if (hinges > 0) bomRows.push({ category: "Hardware", item: "Hinges - Universal 35mm", qty: hinges, unit: "pcs", note: "35 cup bored in the door only - auto: <900->2 900-1799->3 1800-2399->4 2400-2999->5 >=3000->6 - 140mm from ends" });
  Object.keys(slides)
    .map(Number)
    .sort((a, b) => a - b)
    .forEach((cm) => {
      if (slides[cm] > 0) bomRows.push({ category: "Hardware", item: `Drawer slides ${cm}0mm`, qty: slides[cm], unit: "pairs", note: "1 pair per drawer, by real drawer depth" });
    });
  if (railMm > 0) bomRows.push({ category: "Hardware", item: "Hanging rails", qty: Math.round((railMm / 1000) * 10) / 10, unit: "m", note: "ordered per meter · each rail spans the column width · suits/dresses" });
  if (shelfPins > 0) bomRows.push({ category: "Hardware", item: "Shelf pins (32mm)", qty: shelfPins, unit: "pcs", note: `${totalShelves} shelves x4 - 2 pins per side` });
  countertopBomRows(cabinets, project?.room).forEach((ctRow) => {
    bomRows.push(ctRow);
  });

  const materialsByKey = new Map<string, typeof merged>();
  merged.forEach((p) => {
    const key = `${p.material}@${p.matId ?? "def"}@${p.thickness}`;
    if (!materialsByKey.has(key)) materialsByKey.set(key, []);
    materialsByKey.get(key)!.push(p);
  });

  const css = `
    @page{margin:12mm;size:A4}
    *{box-sizing:border-box}
    body{margin:0;padding:0;background:#fff;color:#111;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.45}
    .page{page-break-after:always;padding:14mm 12mm 12mm;position:relative;min-height:100vh}
    .page:last-child{page-break-after:auto}
    h1{font-size:22px;margin:0 0 6px;letter-spacing:-.02em}
    h2{font-size:16px;margin:18px 0 8px;border-bottom:2px solid #111;padding-bottom:4px}
    h3{font-size:13px;margin:14px 0 6px}
    .muted{color:#555}
    .grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    .card{border:1px solid #bbb;border-radius:6px;padding:10px 12px;background:#fafafa}
    .badge{display:inline-block;background:#111;color:#fff;font-size:9px;font-weight:700;padding:2px 8px;border-radius:999px;letter-spacing:.06em;text-transform:uppercase}
    table{border-collapse:collapse;width:100%;margin-top:8px}
    th,td{border:1px solid #bbb;padding:5px 7px;text-align:left;font-size:10.5px}
    th{background:#eee;font-weight:700}
    td.num{text-align:right;font-family:monospace}
    .cover{text-align:center;padding-top:28mm}
    .cover h1{font-size:30px;margin-bottom:6px}
    .cover .sub{font-size:13px;color:#444;margin-top:8px}
    .kpi{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:18px}
    .kpi .card{text-align:center}
    .kpi .v{font-size:22px;font-weight:800}
    .kpi .l{font-size:10px;color:#555;text-transform:uppercase;letter-spacing:.07em;margin-top:2px}
    .shot{margin-top:10px;text-align:center}
    .shot img{max-width:100%;max-height:420px;border:1px solid #bbb;border-radius:6px;box-shadow:0 2px 10px rgba(0,0,0,.12)}
    .elevation svg{width:100%;height:auto;border:1px solid #ddd;border-radius:6px;background:#fff}
    .small{font-size:10px;color:#666}
    .footer{position:absolute;bottom:8mm;left:12mm;right:12mm;display:flex;justify-content:space-between;font-size:9px;color:#777;border-top:1px solid #ddd;padding-top:4px}
    .toc a{color:#111;text-decoration:none}
    .toc li{margin:3px 0}
    @media print{.no-print{display:none}}
  `;

  const customerBlock = customer
    ? `<div class="card"><b>Customer</b><br/>${escH(customer.name)}<br/><span class="small">${escH(customer.phone || "")} ${customer.email ? " - " + escH(customer.email) : ""}</span><br/><span class="small">${escH(customer.address || "")}</span></div>`
    : `<div class="card"><b>Customer</b><br/><span class="muted">No customer linked</span></div>`;

  const projectBlock = `<div class="card"><b>Project</b><br/>${escH(projName)}<br/><span class="small">Type: ${escH(projType)} - Status: ${escH(projStatus)} - ${escH(dateStr)}</span>${projNotes ? `<br/><br/><span class="small">${escH(projNotes).replace(/\n/g, "<br/>")}</span>` : ""}</div>`;

  const kpis = `
    <div class="kpi">
      <div class="card"><div class="v">${cabinets.length}</div><div class="l">Cabinets</div><div class="small">${panels.length} panels - ${cabinets.reduce((a, c) => a + Math.max(1, c.qty), 0)} units</div></div>
      <div class="card"><div class="v">${totalParts}</div><div class="l">Parts</div><div class="small">${totalArea.toFixed(2)} m2 - ${totalBend.toFixed(1)} m band</div></div>
      <div class="card"><div class="v">${totalSheets}</div><div class="l">Sheets</div><div class="small">${nesting.length} groups - avg ${(nesting.reduce((a, g) => a + g.avgUtil, 0) / Math.max(1, nesting.length) * 100).toFixed(1)}% util</div></div>
      <div class="card"><div class="v">${totalHoles}</div><div class="l">Holes</div><div class="small">${hinges} hinges - ${Object.keys(slides).length} slide sizes</div></div>
    </div>`;

  const cabRows = cabinets
    .map((c, i) => {
      const rows = c.rows.length;
      const cols = c.rows.reduce((a, r) => a + r.columns.length, 0);
      const doors = c.rows.reduce((a, r) => a + r.columns.filter((col) => col.door).length, 0);
      const drawers = c.rows.reduce((a, r) => a + r.columns.reduce((aa, col) => aa + col.drawers.length, 0), 0);
      return `<tr><td>${i + 1}</td><td>${escH(c.name)}${c.qty > 1 ? ` x${c.qty}` : ""}</td><td>${escH(c.type)}</td><td class="num">${c.width}x${c.height}x${c.depth}</td><td class="num">${c.qty}</td><td class="num">${rows} / ${cols}</td><td class="num">${doors}</td><td class="num">${drawers}</td><td>${c.hasToeKick ? "kick" : ""} ${c.hasFronts === false ? "no-fronts" : ""} ${c.hasBack === false ? "no-back" : ""}</td></tr>`;
    })
    .join("");

  const panelRows = panels
    .map((p, i) => {
      const thk = p.thk > 0 ? p.thk : p.material === "plywood" ? settings.bodyThk : p.material === "back" ? settings.backThk : settings.mdfThk;
      return `<tr><td>${i + 1}</td><td>${escH(p.name)}</td><td>${escH(p.material)}${p.matId ? " / " + escH(p.matId) : ""} ${p.finish ? " - " + escH(p.finish) : ""}</td><td class="num">${p.w}x${p.h}x${thk}</td><td>${p.grain ? "grain locked" : ""}</td></tr>`;
    })
    .join("");

  // every BOM line shows the NET (real) quantity and the ORDER quantity. The
  // waste/loss allowance is added ONLY to edge banding, shelf pins and hinges;
  // every other line is ordered at the exact net quantity.
  const bomTable = bomRows
    .map((r) => {
      const unitCost = project?.bomUnitCosts?.[bomCostKey(r.category, r.item, r.unit)];
      const lineTotal = Number.isFinite(unitCost) ? bomOrderQty(r.qty, r.unit, r.item, wastePct) * unitCost! : null;
      return `<tr><td>${escH(r.category)}</td><td>${escH(r.item)}</td><td class="num">${r.qty}</td><td class="num"><b>${bomOrderQty(r.qty, r.unit, r.item, wastePct)}</b></td><td>${escH(r.unit)}</td><td class="num">${unitCost == null ? "" : escH(formatBomMoney(unitCost, bomCurrency))}</td><td class="num">${lineTotal == null ? "" : escH(formatBomMoney(lineTotal, bomCurrency))}</td><td class="small">${escH(r.note || "")}</td></tr>`;
    })
    .join("");
  const bomCostTotal = bomRows.reduce((sum, row) => {
    const unitCost = project?.bomUnitCosts?.[bomCostKey(row.category, row.item, row.unit)];
    return sum + (Number.isFinite(unitCost) ? bomOrderQty(row.qty, row.unit, row.item, wastePct) * unitCost! : 0);
  }, 0);

  const cutByMat = [...materialsByKey.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, list]) => {
      const [mat, mid, thk] = key.split("@");
      // one representative part supplies the human material name (plywood →
      // library name · back → "Veneer back · <ply name>" · MDF → "MDF")
      const matName = list.length ? partMatName(settings, { material: mat, matId: mid === "def" ? null : mid }) : mat;
      const area = list.reduce((a, p) => a + (p.w * p.h * p.qty) / 1e6, 0);
      const rows = list
        .map((p, i) => `<tr><td>${i + 1}</td><td>${escH(p.cabName)}</td><td>${escH(p.name)}</td><td class="num">${p.w}x${p.h}x${p.thickness}</td><td class="num">${p.qty}</td><td>${bandStr(p.band)}</td><td class="num">${((bandLengthMm(p) * p.qty) / 1000).toFixed(2)}</td><td class="num">${p.holes.length * p.qty}</td></tr>`)
        .join("");
      return `<h3>${escH(matName)} - ${thk}mm - ${list.length} types - ${area.toFixed(2)} m2</h3><table><thead><tr><th>#</th><th>Cabinet</th><th>Part</th><th>Size</th><th>Qty</th><th>Banding</th><th>Bend m</th><th>Holes</th></tr></thead><tbody>${rows}</tbody></table>`;
    })
    .join("");

  const nestingTable = nesting
    .map((g) => {
      const sheets = g.sheets.length;
      const util = (g.avgUtil * 100).toFixed(1);
      const offcuts = g.sheets.flatMap((s) => s.offcuts).length;
      return `<tr><td>${escH(g.key)}</td><td class="num">${sheets}</td><td class="num">${g.partCount}</td><td class="num">${(g.totalArea / 1e6).toFixed(2)} m2</td><td class="num">${util}%</td><td>${escH(g.strategy || "")} - ${offcuts} offcuts</td><td class="num">${g.unplaced}</td></tr>`;
    })
    .join("");

  const screenshotHtml = opts.screenshotDataUrl
    ? `<div class="shot"><img src="${opts.screenshotDataUrl}" alt="3D view"/><div class="small">3D view - ${escH(nowStr)} - ${cabinets.length} cabinets + ${panels.length} panels</div></div>`
    : `<div class="card" style="text-align:center;padding:18px"><b>3D screenshot not included</b><br/><span class="small">Go to <b>3D View</b> - click <b>PNG</b> (top bar). The app saves the last screenshot automatically (localStorage <code>cnc-last-3d-png</code>). Then return to <b>BOM / Hardware</b> - <b>Full Report</b> - the image will appear here.</span></div>`;

  return `<!doctype html><html><head><meta charset="utf-8"><title>BOM Report - ${escH(projName)}</title><style>${css}</style></head><body>
  <div class="page cover">
    <div class="badge">CNC Cabinet Designer Pro v12 - BOM Report</div>
    <h1>${escH(projName)}</h1>
    <div class="sub">${escH(projType)} - ${escH(projStatus)} - ${escH(nowStr)}<br/>${cabinets.length} cabinets - ${panels.length} panels - ${totalParts} parts - ${totalSheets} sheets</div>
    ${kpis}
    <div class="grid2" style="margin-top:18px;text-align:left">
      ${projectBlock}
      ${customerBlock}
    </div>
    <div class="card" style="margin-top:14px;text-align:left"><b>Contents</b><ol class="toc" style="margin:6px 0 0 18px">
      <li><a href="#p2">3D view + Front elevation (customer approval)</a></li>
      <li><a href="#p3">Cabinets and Panels list</a></li>
      <li><a href="#p4">BOM - Materials and Hardware</a></li>
      <li><a href="#p5">Cut list by material (bend length)</a></li>
      <li><a href="#p6">Nesting summary (sheets, util, strategy)</a></li>
      <li><a href="#p7">Edge banding and Drilling notes</a></li>
    </ol></div>
    <div class="footer"><span>${escH(projName)} - ${escH(dateStr)}</span><span>Page 1 / 7 - BOM Report</span></div>
  </div>

  <div class="page" id="p2">
    <h2>Customer Approval - 3D View and Front Elevation</h2>
    <div class="grid2">
      <div><h3>3D View (E1 screenshot)</h3>${screenshotHtml}</div>
      <div><h3>Project summary</h3><div class="card">
        <b>${escH(projName)}</b><br/>
        <span class="small">Cabinets: ${cabinets.map((c) => escH(c.name)).join(", ") || "-"}</span><br/>
        <span class="small">Panels: ${panels.map((p) => escH(p.name)).join(", ") || "-"}</span><br/><br/>
        <span class="small">Settings: body ${settings.bodyThk}mm - MDF ${settings.mdfThk}mm - back ${settings.backThk}mm - bit ${settings.bitDiameter}mm - shelf ${settings.holeDiameter}mm<br/>
        Hinge auto &lt;900-&gt;2 900-1799-&gt;3 1800-2399-&gt;4 2400-2999-&gt;5 &gt;=3000-&gt;6 - cups 140mm from ends<br/>
        Rail pilots 2x ${settings.bitDiameter}mm per rail - first shelf +${settings.railShelfGap}mm above rail, rest &gt;= ${settings.railShelfMinGap}mm<br/>
        BOM waste allowance ${wastePct}% (Net -&gt; Order columns)</span>
      </div></div>
    </div>
    <h3 style="margin-top:14px">Front Elevation - Dimensioned (D2)</h3>
    <div class="elevation">${frontSvg || '<div class="card">No elevation - add cabinets</div>'}</div>
    <div class="footer"><span>${escH(projName)} - Front elevation - mm</span><span>Page 2 / 7</span></div>
  </div>

  <div class="page" id="p3">
    <h2>Cabinets and Panels</h2>
    <h3>Cabinets (${cabinets.length})</h3>
    <table><thead><tr><th>#</th><th>Name</th><th>Type</th><th>WxHxD</th><th>Qty</th><th>Rows/Cols</th><th>Doors</th><th>Drawers</th><th>Flags</th></tr></thead><tbody>${cabRows || '<tr><td colspan="9" class="muted">No cabinets</td></tr>'}</tbody></table>
    <h3 style="margin-top:12px">Raw Panels (${panels.length})</h3>
    <table><thead><tr><th>#</th><th>Name</th><th>Material</th><th>Size</th><th>Grain</th></tr></thead><tbody>${panelRows || '<tr><td colspan="5" class="muted">No panels</td></tr>'}</tbody></table>
    ${projNotes ? `<h3>Project notes</h3><div class="card">${escH(projNotes).replace(/\n/g, "<br/>")}</div>` : ""}
    <div class="footer"><span>${escH(projName)} - Cabinets and Panels</span><span>Page 3 / 7</span></div>
  </div>

  <div class="page" id="p4">
    <h2>Bill of Materials - Materials and Hardware (M + U + L)</h2>
    <p class="small">Sheet counts from actual nesting output. Slides counted per drawer at real slide depth (pairs/drawer). Hinges from new rule incl. glass and full doors. Handles removed everywhere. Net = real quantity · Order = net + ${wastePct}% waste ONLY for edge banding, shelf pins and hinges — every other item is ordered at the exact net.</p>
    <p class="small">Price estimate: ${escH(formatBomMoney(bomCostTotal, bomCurrency))} for priced lines only. Excludes labor, tax, and overhead.</p>
    <table><thead><tr><th>Category</th><th>Item</th><th>Net</th><th>Order (+${wastePct}%)</th><th>Unit</th><th>Unit cost</th><th>Extended cost</th><th>Note</th></tr></thead><tbody>${bomTable}</tbody></table>
    <div class="footer"><span>${escH(projName)} - BOM</span><span>Page 4 / 7</span></div>
  </div>

  <div class="page" id="p5">
    <h2>Cut List by Material - Bend length (I) + Grain lock (R)</h2>
    <p class="small">Span panels (tops, bottoms, shelves, sections) and backs keep grain along the length; every other part rotated once (L-W) then grain lock applies. Bend = total banded-edge length per row (incl. qty) - edge-banding tape to buy.</p>
    ${cutByMat || '<div class="card">No parts</div>'}
    <div class="footer"><span>${escH(projName)} - Cut list - ${totalParts} parts - ${totalArea.toFixed(2)} m2</span><span>Page 5 / 7</span></div>
  </div>

  <div class="page" id="p6">
    <h2>Nesting Summary - One-material-at-a-time (N) + Strategies</h2>
    <table><thead><tr><th>Group</th><th>Sheets</th><th>Parts</th><th>Area</th><th>Avg util</th><th>Strategy / Offcuts</th><th>Unplaced</th></tr></thead><tbody>${nestingTable || '<tr><td colspan="7">No nesting</td></tr>'}</tbody></table>
    <h3>Sheet size rules</h3>
    <div class="card small">Plywood / Veneer back: ${settings.materialSheets?.plywood?.w ?? 1220}x${settings.materialSheets?.plywood?.h ?? 2440}. MDF: ${escH(settings.mdfSheet)} (auto = tall >2420 on 1220x3050 else 1220x2440). Margin ${settings.sheetMargin}mm - clearance ${settings.partClearance}mm - min offcut ${settings.minOffcut}mm - max sheets ${settings.maxSheets > 0 ? settings.maxSheets : "unlimited"} - grainLock ${settings.grainLock ? "ON" : "OFF"} - nestFrom ${escH(settings.nestFrom)} - direction ${escH(settings.nestDirection)}</div>
    <div class="footer"><span>${escH(projName)} - Nesting - ${totalSheets} sheets</span><span>Page 6 / 7</span></div>
  </div>

  <div class="page" id="p7">
    <h2>Edge Banding and Drilling Notes</h2>
    <h3>Edge banding per material</h3>
    <table><thead><tr><th>Material</th><th>Net meters</th><th>Order (+${wastePct}%)</th><th>Net mm</th><th>Note</th></tr></thead><tbody>${banding.map((b) => `<tr><td>${escH(b.material)}</td><td class="num">${b.meters.toFixed(2)}</td><td class="num"><b>${applyWaste(b.meters, "m", wastePct).toFixed(1)}</b></td><td class="num">${b.mm.toFixed(0)}</td><td class="small">real ${b.meters.toFixed(2)} m - buy ${applyWaste(b.meters, "m", wastePct).toFixed(1)} m to be safe</td></tr>`).join("") || '<tr><td colspan="5">No banding</td></tr>'}</tbody></table>
    <h3>Drilling</h3>
    <div class="card small">
      Shelf pins ${settings.holeDiameter}mm (${settings.shelfHolesPerSide}/side at ${settings.shelfHoleCenter}mm) - rail pilots ${settings.bitDiameter}mm (2 per rail)<br/>
      Drawer slides ${settings.slideHoleDiameter}mm patterns - grooves ${settings.grooveWidth}mm x (slider - ${settings.grooveShorter}mm) at ${settings.grooveFromBottom}mm<br/>
      Hinge cups ${settings.hingeCupDiameter}mm x ${settings.hingeCupDepth}mm deep at ${settings.hingeCupEdge}mm from edge - auto &lt;900-&gt;2 900-1799-&gt;3 1800-2399-&gt;4 2400-2999-&gt;5 &gt;=3000-&gt;6 - cups 140mm from top/bottom<br/>
      Glass doors: REFERENCE only (dashed, NOT DRILLED) - drill glass at those positions - 35 cups excluded from DXF
    </div>
    <h3>DXF layers</h3>
    <div class="card small">CUT - CLAMP_HOLES - SHELF_HOLES - SLIDE_HOLES - DRAWER_GROOVE - SHEET - LABEL. Units mm, R12 compatible. Glass doors are BOM-only (not in DXF).</div>
    <h3>Customer approval</h3>
    <div class="grid2">
      <div class="card" style="height:70px">Signature / Date<br/><br/><br/></div>
      <div class="card" style="height:70px">Approved / Notes<br/><br/><br/></div>
    </div>
    <div class="footer"><span>${escH(projName)} - ${escH(nowStr)} - CNC-PRO v11</span><span>Page 7 / 7 - End</span></div>
  </div>
  </body></html>`;
}

export interface ProjectFileData {
  version?: number;
  /** Optional local user ID active when the file was exported */
  savedByUserId?: string;
  /** Optional local user display name active when the file was exported */
  savedByUserName?: string;
  settings?: Settings;
  cabinets: Cabinet[];
  project?: ProjectInfo;
  customers?: Customer[];
  library?: LibraryItem[];
  grain?: GrainOverrides;
  rotation?: RotationOverrides;
  /** per-part nesting exclusions — round-tripped with the project file */
  skipNest?: SkipNestOverrides;
  /** per-part nest-only size overrides — round-tripped with the project file */
  sizeOverride?: SizeOverrides;
  /** cut-list number and quantity edits — round-tripped with the project file */
  cutListOverrides?: CutListOverrides;
  /** manual interactive nesting overrides per part instance — round-tripped with the project file */
  manualSheetPlacements?: ManualSheetPlacementMap;
}

export function projectJson(
  cabs: Cabinet[],
  S: Settings,
  project?: ProjectInfo,
  customers?: Customer[],
  library?: LibraryItem[],
  grain?: GrainOverrides,
  rotation?: RotationOverrides,
  skipNest?: SkipNestOverrides,
  sizeOverride?: SizeOverrides,
  cutListOverrides?: CutListOverrides,
  manualSheetPlacements?: ManualSheetPlacementMap,
  author?: { id?: string; name?: string } | null,
): string {
  const savedByUserId = typeof author?.id === "string" && author.id.trim() ? author.id.trim().slice(0, 120) : undefined;
  const savedByUserName = typeof author?.name === "string" && author.name.trim() ? author.name.trim().slice(0, 80) : undefined;
  return JSON.stringify(
    {
      version: SETTINGS_VERSION,
      ...(savedByUserId ? { savedByUserId } : {}),
      ...(savedByUserName ? { savedByUserName } : {}),
      settings: S,
      cabinets: cabs,
      project,
      customers,
      library,
      grain,
      rotation,
      skipNest,
      sizeOverride,
      cutListOverrides,
      manualSheetPlacements,
    },
    null,
    2,
  );
}

/**
 * Read a saved project .json. Returns EVERYTHING the Save button wrote —
 * cabinets, settings AND project (which carries the raw panels), customers,
 * library and grain. Returning only cabinets/settings is what caused panels
 * to vanish when reopening a saved file.
 */
export async function readProjectFile(file: File): Promise<ProjectFileData> {
  const text = await file.text();
  const data = JSON.parse(text);
  if (Array.isArray(data)) return { cabinets: data };
  if (data.cabinets) {
    const savedByUserId =
      typeof data.savedByUserId === "string" && data.savedByUserId.trim()
        ? data.savedByUserId.trim().slice(0, 120)
        : undefined;
    const savedByUserName =
      typeof data.savedByUserName === "string" && data.savedByUserName.trim()
        ? data.savedByUserName.trim().slice(0, 80)
        : undefined;
    return {
      ...(savedByUserId ? { savedByUserId } : {}),
      ...(savedByUserName ? { savedByUserName } : {}),
      cabinets: data.cabinets,
      settings: data.settings,
      project: data.project,
      customers: data.customers,
      library: data.library,
      grain: data.grain,
      rotation: data.rotation,
      // cut-list overrides are part of the saved project — dropping them made
      // skipped parts re-appear in nesting and size edits vanish on reopen
      skipNest: data.skipNest && typeof data.skipNest === "object" ? data.skipNest : {},
      sizeOverride: data.sizeOverride && typeof data.sizeOverride === "object" ? data.sizeOverride : {},
      cutListOverrides: data.cutListOverrides && typeof data.cutListOverrides === "object" ? data.cutListOverrides : {},
      manualSheetPlacements:
        data.manualSheetPlacements && typeof data.manualSheetPlacements === "object" ? data.manualSheetPlacements : {},
    };
  }
  throw new Error("Invalid project file");
}
