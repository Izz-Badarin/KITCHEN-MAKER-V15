import { isCuttablePart, type Cabinet, type CabinetGroup, type DxfLabelOptions, type ManualSheetPlacementMap, type PanelItem, type PartMaterial, type Settings } from "../types";
import { applyManualPlacementsToGroups, effectiveRotDeg, grainAxisOnSheet, mapPlacedBandEdges, nestParts, placedOutline, resolveSheetCutParams, transformLocalPoint, type Sheet } from "./nesting";
import { allParts, bandStr, type CutListOverrides, type GrainOverrides, type RotationOverrides, type SizeOverrides, type SkipNestOverrides } from "./model";
import { DEFAULT_DXF_LABEL_OPTIONS, partMatName, plyMaterialsOf } from "./defaults";
import { hasGroupNamePrefix } from "./cabinetGroups";

const LAYERS: [string, number][] = [
  ["SHEET", 8],
  ["CUT", 7],
  ["BANDING", 1],
  ["CLAMP_HOLES", 6],
  ["SHELF_HOLES", 2],
  ["HINGE_HOLES", 3],
  ["HANDLE_HOLES", 1],
  ["FITTING_HOLES", 3],
  ["SLIDE_HOLES", 4],
  ["DRAWER_GROOVE", 5],
  ["SLOT", 6],
  ["CUTOUTS", 5],
  ["LABEL", 2],
];

/** sheets are tiled N columns × 5 rows when exporting (vertical strips of 5) */
export const DXF_GRID_ROWS = 5;

const holeLayer = (kind: string) =>
  kind === "shelf" || kind === "rail"
    ? "SHELF_HOLES"
    : kind === "hinge"
      ? "HINGE_HOLES"
      : kind === "handle"
        ? "HANDLE_HOLES"
        : kind === "fitting"
          ? "FITTING_HOLES"
          : "SLIDE_HOLES";

/**
 * Drawer BOX parts (sides / box front-back / bottoms — but NOT the visible MDF
 * drawer fronts, which are finished faces like doors) carry their banding data
 * on the part (so the BOM still counts every meter of tape) but get NO edge
 * markers in the DXF — the small box parts stay clean for the operator.
 */
const isDrawerBoxPart = (p: { name: string }) => /drawer/i.test(p.name) && !/front/i.test(p.name);

const esc = (s: string) => s.replace(/[^\x20-\x7E]/g, "?");

function header(): string {
  // $ACADVER = AC1009 marks the file as AutoCAD R12 (every entity used here —
  // LINE / CIRCLE / TEXT — is a core R12 entity).
  let s = "0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n";
  s += "0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n";
  LAYERS.forEach(([name, color]) => {
    s += `0\nLAYER\n2\n${name}\n70\n0\n62\n${color}\n6\nCONTINUOUS\n`;
  });
  s += "0\nENDTAB\n0\nENDSEC\n";
  return s;
}

const line = (l: string, x1: number, y1: number, x2: number, y2: number) =>
  `0\nLINE\n8\n${l}\n10\n${r(x1)}\n20\n${r(y1)}\n30\n0\n11\n${r(x2)}\n21\n${r(y2)}\n31\n0\n`;
const circle = (l: string, x: number, y: number, rad: number) =>
  `0\nCIRCLE\n8\n${l}\n10\n${r(x)}\n20\n${r(y)}\n30\n0\n40\n${r(rad)}\n`;
const text = (l: string, x: number, y: number, h: number, t: string) =>
  `0\nTEXT\n8\n${l}\n10\n${r(x)}\n20\n${r(y)}\n30\n0\n40\n${r(h)}\n1\n${esc(t)}\n`;
const r = (n: number) => (Math.round(n * 1000) / 1000).toString();

function resolveDxfLabelOptions(labels: boolean | DxfLabelOptions): DxfLabelOptions {
  if (typeof labels === "boolean") {
    return labels
      ? { ...DEFAULT_DXF_LABEL_OPTIONS, enabled: true }
      : { ...DEFAULT_DXF_LABEL_OPTIONS, enabled: false };
  }
  return { ...DEFAULT_DXF_LABEL_OPTIONS, ...labels };
}

export function buildDxfForSheet(
  sheet: Sheet,
  labels: boolean | DxfLabelOptions,
  opts?: { bandMarkers?: boolean; settings?: Settings },
): string {
  const lblOpts = resolveDxfLabelOptions(labels);
  let e = "";
  const ox = 0;
  sheet.placed.forEach((pp, placedIdx) => {
    const { x, y, part } = pp;
    // HARD GUARD (rule H): glass doors & reference parts are BOM only.
    if (!isCuttablePart(part)) return;
    const pts = placedOutline(pp);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      e += line("CUT", ox + x + a[0], y + a[1], ox + x + b[0], y + b[1]);
    }
    const deg = effectiveRotDeg(pp);
    const mirrorX = Boolean(pp.mirrorX);
    const mirrorY = Boolean(pp.mirrorY);
    const mapPoint = (px: number, py: number): [number, number] =>
      deg === 0 && !mirrorX && !mirrorY
        ? [px, py]
        : transformLocalPoint(px, py, part.w, part.h, deg, mirrorX, mirrorY);
    // holes — hinge cups & fixing screws are intentionally excluded from DXF (hardware press/drilling tab only).
    part.holes.forEach((hl) => {
      if (hl.kind === "hinge" || hl.kind === "hinge-screw") return;
      const [hx, hy] = mapPoint(hl.x, hl.y);
      e += circle(holeLayer(hl.kind), ox + x + hx, y + hy, hl.dia / 2);
    });
    // grooves — drawn as a closed RECTANGLE pocket (not a single line).
    // Slide grooves → DRAWER_GROOVE layer · full-height slots → SLOT layer.
    part.grooves.forEach((gr) => {
      const layer = gr.kind === "slot" || gr.kind === "back-groove" ? "SLOT" : "DRAWER_GROOVE";
      // rectangle pocket: (x1,y1)-(x2,y2) is the groove bounding box
      const corners: [number, number][] = [
        [gr.x1, gr.y1],
        [gr.x2, gr.y1],
        [gr.x2, gr.y2],
        [gr.x1, gr.y2],
      ].map((c) => mapPoint(c[0], c[1])) as [number, number][];
      for (let i = 0; i < 4; i++) {
        const a = corners[i];
        const b = corners[(i + 1) % 4];
        e += line(layer, ox + x + a[0], y + a[1], ox + x + b[0], y + b[1]);
      }
    });
    (part.cutouts ?? []).forEach((cutout) => {
      if (cutout.shape === "circle") {
        const dia = cutout.diameter;
        if (!Number.isFinite(cutout.x) || !Number.isFinite(cutout.y) || !Number.isFinite(dia) || !dia || dia <= 0) return;
        const [cx, cy] = mapPoint(cutout.x, cutout.y);
        e += circle("CUTOUTS", ox + x + cx, y + cy, dia / 2);
        return;
      }
      const width = cutout.width;
      const height = cutout.height;
      if (!Number.isFinite(cutout.x) || !Number.isFinite(cutout.y) || !Number.isFinite(width) || !Number.isFinite(height) || !width || !height || width <= 0 || height <= 0) return;
      const corners: [number, number][] = [
        mapPoint(cutout.x, cutout.y),
        mapPoint(cutout.x + width, cutout.y),
        mapPoint(cutout.x + width, cutout.y + height),
        mapPoint(cutout.x, cutout.y + height),
      ];
      for (let i = 0; i < corners.length; i++) {
        const a = corners[i];
        const b = corners[(i + 1) % corners.length];
        e += line("CUTOUTS", ox + x + a[0], y + a[1], ox + x + b[0], y + b[1]);
      }
    });
    // edge-banding markers — EXACTLY 3 solid triangle arrowheads (NO tail) per
    // banded edge, centered on the edge midpoint with a short fixed spacing and
    // a small inset from the cut edge. Shorter edges fall back to 1 centered
    // arrow. Band labels already match the part's dims (rotatePartOnce remaps
    // them); packer rotation + mirror transform them identically to geometry.
    if ((opts?.bandMarkers ?? true) && part.shape === "rect" && !isDrawerBoxPart(part)) {
      const phys = mapPlacedBandEdges(part.band, deg, mirrorX, mirrorY);
      const W = pp.w;
      const H = pp.h;
      const ins = 8; // arrow TIP inset from the banded (cut) edge
      const len = 25; // arrowhead length — big, no tail
      const half = 7; // half base width (14mm wide head)
      const step = 60; // short spacing between the 3 arrow centers
      // one closed triangle with its tip at (px,py), pointing (dx,dy).
      // Drawn as 3 LINEs — LWPOLYLINE does not exist in AutoCAD R12, so some
      // CAM/CAD readers rejected or dropped the banding arrows.
      const tri = (px: number, py: number, dx: number, dy: number) => {
        const bx = px - dx * len;
        const by = py - dy * len;
        const ox = -dy * half;
        const oy = dx * half;
        e += line("BANDING", px, py, bx + ox, by + oy);
        e += line("BANDING", bx + ox, by + oy, bx - ox, by - oy);
        e += line("BANDING", bx - ox, by - oy, px, py);
      };
      const arrows = (edge: "top" | "bottom" | "left" | "right") => {
        const horizontal = edge === "top" || edge === "bottom";
        const span = horizontal ? W : H;
        // 3 arrows centered on the midpoint (1 when the edge is too short)
        const n = span >= 2 * step + 40 ? 3 : 1;
        for (let i = 0; i < n; i++) {
          const p = span / 2 + (i - (n - 1) / 2) * step;
          if (edge === "top") tri(ox + x + p, y + H - ins, 0, 1);
          else if (edge === "bottom") tri(ox + x + p, y + ins, 0, -1);
          else if (edge === "left") tri(ox + x + ins, y + p, -1, 0);
          else tri(ox + x + W - ins, y + p, 1, 0);
        }
      };
      if (phys.top) arrows("top");
      if (phys.bottom) arrows("bottom");
      if (phys.left) arrows("left");
      if (phys.right) arrows("right");
    }
    if (lblOpts.enabled) {
      // small, multi-row text that always fits INSIDE the placed panel
      const pw = pp.w;
      const ph = pp.h;
      const partNoStr = lblOpts.partIndex ? `#${part.partNumber ?? placedIdx + 1}` : "";
      const bandText = bandStr(part.band);
      const grainAxis = grainAxisOnSheet(part, pp.rotated);
      const grainText = part.grain ? (grainAxis === "Y" ? "GRAIN Y" : "GRAIN X") : "";
      const matText = opts?.settings ? `${partMatName(opts.settings, part)} ${part.thickness}mm` : `${part.material} ${part.thickness}mm`;
      const xformTag = [
        deg !== 0 ? ` R${deg}` : "",
        mirrorX ? " MX" : "",
        mirrorY ? " MY" : "",
      ].join("");
      const showGrp = lblOpts.groupName !== false && Boolean(part.groupName);
      const alreadyPrefixed = showGrp && hasGroupNamePrefix(part.cabName, part.groupName!);
      const grpTag = showGrp && !alreadyPrefixed ? `[${part.groupName}] ` : "";
      const cabLine = lblOpts.cabName
        ? `${grpTag}${part.cabName}`
        : (showGrp ? (alreadyPrefixed ? part.groupName! : grpTag.trim()) : "");
      const lines = [
        cabLine ? [partNoStr, cabLine].filter(Boolean).join(" ") : partNoStr || undefined,
        lblOpts.partName ? part.name : undefined,
        lblOpts.dimensions ? `${part.w} x ${part.h}${xformTag}` : undefined,
        lblOpts.material ? matText : undefined,
        lblOpts.banding && bandText ? `Band: ${bandText}` : undefined,
        lblOpts.grain && grainText ? grainText : undefined,
      ].filter((s): s is string => Boolean(s));
      if (lines.length > 0) {
        const pad = Math.min(6, pw * 0.04, ph * 0.04);
        const avail = Math.max(4, pw - 2 * pad);
        const longest = lines.reduce((a, s) => Math.max(a, s.length), 1);
        const scale = Math.max(0.5, Math.min(1.6, lblOpts.fontScale ?? 1));
        let size = Math.min(avail / (0.62 * longest), (ph - 2 * pad) / (lines.length * 1.5), 14 * scale);
        size = Math.max(1.6, size);
        const tx = ox + x + pad;
        const top = y + ph / 2 + ((lines.length - 1) * size * 1.4) / 2;
        lines.forEach((ln, i) => {
          e += text("LABEL", tx, top - i * size * 1.4 - size / 2, size, ln);
        });
      }
    }
  });
  return e;
}

export interface DxfSheetRef {
  key: string;
  sheet: Sheet;
}

/** Build a DXF from an explicit list of nested sheets (used for "export selected boards"). */
export function buildDxfFromSheets(sel: DxfSheetRef[], S: Settings, labels: boolean | DxfLabelOptions, extra = ""): string {
  const lblOpts = resolveDxfLabelOptions(labels);
  let out = header();
  out += "0\nSECTION\n2\nENTITIES\n";
  const mx = S.nestFrom.includes("right");
  const my = S.nestFrom.includes("top");

  /* Sheets are tiled N columns × 5 rows. Column 0 holds sheets 0–4 stacked
   * vertically, column 1 holds 5–9, etc. — compact and CAM-friendly. */
  const GAP_X = 500;
  const GAP_Y = 400;
  let slot = 0;

  sel.forEach(({ sheet }) => {
    // per-sheet size: plywood/back 1220×2440 · MDF possibly 1220×3050
    const SW = sheet.sheetW || S.sheetW;
    const SH = sheet.sheetH || S.sheetH;
    const UW = SW - 2 * S.sheetMargin;
    const UH = SH - 2 * S.sheetMargin;
    const grow = slot % DXF_GRID_ROWS;
    const gcol = Math.floor(slot / DXF_GRID_ROWS);
    const xOffset = gcol * (SW + GAP_X);
    const yOffset = -grow * (SH + GAP_Y);
    slot++;

    const shifted = {
      ...sheet,
      placed: sheet.placed.map((pp) => ({
        ...pp,
        x: S.sheetMargin + (mx ? UW - pp.x - pp.w : pp.x),
        y: S.sheetMargin + (my ? UH - pp.y - pp.h : pp.y),
        ...(mx ? { mirrorX: !pp.mirrorX } : {}),
        ...(my ? { mirrorY: !pp.mirrorY } : {}),
      })),
    };

    // sheet board outline ONLY (e.g. 1220 × 2440 or 1220 × 3050) — no inner helper rectangle
    let frame = "";
    frame += line("SHEET", 0, 0, SW, 0);
    frame += line("SHEET", SW, 0, SW, SH);
    frame += line("SHEET", SW, SH, 0, SH);
    frame += line("SHEET", 0, SH, 0, 0);
    if (lblOpts.enabled) {
      const title = partMatName(S, { material: sheet.material, matId: sheet.matId }).replace("·", "-");
      const cutParams = resolveSheetCutParams(sheet, S);
      frame += text(
        "LABEL",
        0,
        SH + 40,
        46,
        `Sheet ${sheet.index + 1} - ${title} ${sheet.thickness}mm - ${SW}x${SH} - BIT ${cutParams.bitMm}mm (GAP ${cutParams.gapMm.toFixed(2)} MARGIN ${cutParams.marginMm.toFixed(2)}) - util ${(sheet.util * 100).toFixed(1)}% - ${sheet.placed.length} parts`,
      );
    }

    // CNC clamping holes in free areas (toggleable via Settings.clampHoles)
    const clamp = S.clampHoles === false ? "" : buildClampHoles(shifted, S);
    out += offsetEntities(frame, xOffset, yOffset);
    const body = buildDxfForSheet(shifted, lblOpts, { bandMarkers: S.bandMarkers !== false, settings: S });
    out += offsetEntities(body, xOffset, yOffset);
    out += offsetEntities(clamp, xOffset, yOffset);
  });
  out += extra; // e.g. glass-door reference notes (rule H)
  out += "0\nENDSEC\n0\nEOF\n";
  return out;
}

export const plyGroupMatch = (g: { matId: string | null }, matId: string | null | undefined, defId: string) =>
  g.matId === (matId ?? null) || (g.matId === null && matId === defId);

export function buildDxf(
  cabs: Cabinet[],
  S: Settings,
  material: PartMaterial | null,
  labels: boolean | DxfLabelOptions,
  ov: GrainOverrides = {},
  matId?: string | null,
  panels: PanelItem[] = [],
  rot: RotationOverrides = {},
  skip: SkipNestOverrides = {},
  size: SizeOverrides = {},
  manualPlacements?: ManualSheetPlacementMap,
  cutListOverrides: CutListOverrides = {},
  cabinetGroups?: CabinetGroup[] | null,
): string {
  const effS =
    cabinetGroups && cabinetGroups.length > 0
      ? { ...S, groupNestOrderIds: cabinetGroups.map((g) => g.id) }
      : S;
  const nested = applyManualPlacementsToGroups(
    nestParts(allParts(cabs, S, ov, panels, rot, skip, size, cutListOverrides, cabinetGroups), effS),
    manualPlacements,
    effS,
  );
  const groups = nested.filter(
    (g) =>
      (!material || g.material === material) &&
      ((material !== "plywood" && material !== "back") || plyGroupMatch(g, matId, S.defaultPlyId)),
  );
  const sel: DxfSheetRef[] = [];
  groups.forEach((g) => g.sheets.forEach((sheet) => sel.push({ key: g.key, sheet })));
  return buildDxfFromSheets(sel, S, labels, "");
}

/**
 * Generate CNC clamping holes (10mm Ø) in non-occupied areas of the sheet.
 * 5–15 holes, ≥300mm apart, placed in the largest free gaps.
 */
function buildClampHoles(sheet: Sheet, S: Settings): string {
  const SW = sheet.sheetW || S.sheetW;
  const SH = sheet.sheetH || S.sheetH;
  const placed = sheet.placed;

  /** does a circle at (cx,cy,r) overlap any placed part? */
  const isFree = (cx: number, cy: number, r: number): boolean =>
    placed.every((p) => {
      const nx = Math.max(p.x, Math.min(cx, p.x + p.w));
      const ny = Math.max(p.y, Math.min(cy, p.y + p.h));
      return Math.hypot(cx - nx, cy - ny) > r + 5;
    });

  // candidate positions on a grid — prefer edges and corners (vacuum table clamps)
  const R = 5; // 10mm hole radius
  const cands: { x: number; y: number }[] = [];
  const edges = [20, SW / 6, SW / 3, SW / 2, (2 * SW) / 3, (5 * SW) / 6, SW - 20];
  const rows = [20, SH / 4, SH / 2, (3 * SH) / 4, SH - 20];
  for (const x of edges) for (const y of rows) cands.push({ x, y });

  const holes: { x: number; y: number }[] = [];
  for (const c of cands) {
    if (holes.length >= 15) break;
    if (!isFree(c.x, c.y, R)) continue;
    // ≥300mm from every accepted hole
    if (holes.some((h) => Math.hypot(h.x - c.x, h.y - c.y) < 300)) continue;
    holes.push(c);
  }

  let e = "";
  for (const h of holes) e += circle("CLAMP_HOLES", h.x, h.y, R);
  return e;
}

/** apply a uniform XY offset to all DXF coordinates in a fragment (single-pass, code/value safe) */
function offsetEntities(fragment: string, dx: number, dy: number): string {
  if (!fragment || (dx === 0 && dy === 0)) return fragment;
  const parts: string[] = [];
  let pos = 0;
  const len = fragment.length;
  while (pos < len) {
    const codeEnd = fragment.indexOf("\n", pos);
    if (codeEnd === -1) {
      parts.push(fragment.slice(pos));
      break;
    }
    const code = fragment.slice(pos, codeEnd);
    const valStart = codeEnd + 1;
    const valEnd = fragment.indexOf("\n", valStart);
    if (valEnd === -1) {
      parts.push(fragment.slice(pos));
      break;
    }
    if (code === "10" || code === "11" || code === "20" || code === "21") {
      const val = fragment.slice(valStart, valEnd);
      const num = Number(val);
      if (Number.isFinite(num)) {
        const shifted = code === "10" || code === "11" ? num + dx : num + dy;
        parts.push(code, "\n", String(Math.round(shifted * 1000) / 1000), "\n");
      } else {
        parts.push(fragment.slice(pos, valEnd + 1));
      }
    } else {
      parts.push(fragment.slice(pos, valEnd + 1));
    }
    pos = valEnd + 1;
  }
  return parts.join("");
}

export interface DxfFileDef {
  filename: string;
  material: PartMaterial;
  /** plywood material id — for plywood defs only (undefined = default plywood) */
  matId?: string | null;
  title: string;
}

/** filesystem-friendly slug for material-based filenames */
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24) || "plywood";

/**
 * One DXF file PER PLYWOOD MATERIAL for both the carcass (plywood) and the
 * veneer back — the back follows the cabinet plywood, so it must be cut from
 * the matching back board. The PROJECT default plywood keeps the classic
 * filenames ("cabinets_plywood" / "cabinets_back") so old workflows don't
 * break; every other material gets `cabinets_plywood_<slug>` / `cabinets_back_<slug>`.
 */
export function dxfFileDefs(S: Settings): DxfFileDef[] {
  const defs: DxfFileDef[] = [];
  const defId = S.defaultPlyId;
  plyMaterialsOf(S).forEach((m) => {
    const isDef = m.id === defId;
    defs.push({
      filename: isDef ? "cabinets_plywood" : `cabinets_plywood_${slug(m.name)}`,
      material: "plywood" as PartMaterial,
      matId: m.id,
      title: m.name,
    });
    defs.push({
      filename: isDef ? "cabinets_back" : `cabinets_back_${slug(m.name)}`,
      material: "back" as PartMaterial,
      matId: m.id,
      title: `Veneer back — ${m.name}`,
    });
  });
  defs.push({ filename: "cabinets_mdf", material: "mdf", title: "MDF" });
  return defs;
}
