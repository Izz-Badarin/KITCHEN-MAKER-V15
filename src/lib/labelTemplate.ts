import type { LabelLanguage, LabelPrintMode, LabelTemplateSettings, Part, ProjectInfo, Settings } from "../types";
import type { NestGroup, Offcut, PlacedPart, Sheet } from "./nesting";
import { grainAxisOnSheet, mapPlacedBandEdges, type RotDeg } from "./nesting";
import { partMatName, resolveLabelTemplate } from "./defaults";
import { buildQrSvgString } from "./qrCode";
import { hasGroupNamePrefix } from "./cabinetGroups";

type Band = Part["band"];

export const LABEL_FONT_STACK = '"Segoe UI", "Tahoma", "Noto Sans Arabic", "Dubai", "Arial", sans-serif';

export const LABEL_SIZE_PRESETS: { id: string; label: string; widthMm: number; heightMm: number }[] = [
  { id: "compact", label: "65 × 47 mm", widthMm: 65, heightMm: 47 },
  { id: "standard", label: "80 × 50 mm", widthMm: 80, heightMm: 50 },
  { id: "thermal", label: "100 × 60 mm", widthMm: 100, heightMm: 60 },
  { id: "wide-map", label: "105 × 70 mm", widthMm: 105, heightMm: 70 },
];

const escH = (s: string) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const fmt = (n: number) => Math.round(n * 10) / 10;
const eF = (n: number) => (Number.isFinite(n) ? n.toFixed(2) : "0.00");

type DictKey =
  | "sheet"
  | "part"
  | "cutSize"
  | "boardXY"
  | "holes"
  | "grainX"
  | "grainY"
  | "grainLocked"
  | "freeRot"
  | "rot90"
  | "noBanding"
  | "top"
  | "bot"
  | "lft"
  | "rgt"
  | "frontLeftOpp"
  | "frontRight"
  | "frontLeft"
  | "frontTop"
  | "frontBottom"
  | "offcutTitle"
  | "reusableStock"
  | "remnant"
  | "sheetOffset"
  | "storeUpright"
  | "sheetMap";

const DICT: Record<DictKey, { en: string; ar: string }> = {
  sheet: { en: "SHT", ar: "لوح" },
  part: { en: "PART", ar: "قطعة" },
  cutSize: { en: "Cut", ar: "مقاس القص" },
  boardXY: { en: "Board XY", ar: "الموقع" },
  holes: { en: "HOLES", ar: "ثقوب" },
  grainX: { en: "GRAIN X", ar: "اتجاه X" },
  grainY: { en: "GRAIN Y", ar: "اتجاه Y" },
  grainLocked: { en: "GRAIN LOCK", ar: "اتجاه مقفول" },
  freeRot: { en: "FREE ROT", ar: "دوران حر" },
  rot90: { en: "↻90°", ar: "↻90°" },
  noBanding: { en: "NO BANDING", ar: "بدون شريط" },
  top: { en: "TOP", ar: "علوي" },
  bot: { en: "BOT", ar: "سفلي" },
  lft: { en: "LFT", ar: "يسار" },
  rgt: { en: "RGT", ar: "يمين" },
  frontLeftOpp: { en: "FRONT: LEFT (opp Side L)", ar: "الأمام: يسار (مقابل الجنب)" },
  frontRight: { en: "FRONT: RIGHT", ar: "الأمام: يمين" },
  frontLeft: { en: "FRONT: LEFT", ar: "الأمام: يسار" },
  frontTop: { en: "FRONT: TOP", ar: "الأمام: علوي" },
  frontBottom: { en: "FRONT: BOT", ar: "الأمام: سفلي" },
  offcutTitle: { en: "OFFCUT REMNANT", ar: "فضلة قابلة للاستخدام" },
  reusableStock: { en: "REUSABLE STOCK", ar: "مخزون قابل لإعادة الاستخدام" },
  remnant: { en: "REMNANT", ar: "فضلة" },
  sheetOffset: { en: "Offset", ar: "الإزاحة" },
  storeUpright: { en: "Store upright · label face out", ar: "تُحفظ واقفة · الملصق للخارج" },
  sheetMap: { en: "SHEET", ar: "خريطة اللوح" },
};

export function lblText(key: DictKey, lang: LabelLanguage, sep = " / "): string {
  const entry = DICT[key];
  if (lang === "ar") return entry.ar;
  if (lang === "both") return `${entry.en}${sep}${entry.ar}`;
  return entry.en;
}

export function renderPartMatrixSvg(seed: string, size = 34): string {
  return buildQrSvgString(seed, size, 2);
}

/**
 * Edge-banding schematic with crisp inward-pointing directional arrows on every
 * edge that needs banding (monochrome thermal-printer friendly).
 */
export function renderBandingDiagramSvg(
  w: number,
  h: number,
  band: Band,
  boxW: number,
  boxH: number,
  showArrows: boolean,
  isDivOpp = false,
): string {
  const pad = showArrows ? 11 : 4;
  const maxDrawW = Math.max(12, boxW - pad * 2);
  const maxDrawH = Math.max(12, boxH - pad * 2);
  const safeW = Math.max(1, w);
  const safeH = Math.max(1, h);
  const sc = Math.min(maxDrawW / safeW, maxDrawH / safeH);
  const pw = safeW * sc;
  const ph = safeH * sc;
  const rx = (boxW - pw) / 2;
  const ry = (boxH - ph) / 2;
  const cx = rx + pw / 2;
  const cy = ry + ph / 2;

  const arrowLen = Math.min(8.5, Math.max(5.5, pad - 2));
  const head = 3.2;

  const parts: string[] = [
    `<rect x="${eF(rx)}" y="${eF(ry)}" width="${eF(pw)}" height="${eF(ph)}" fill="#f8fafc" stroke="#0f172a" stroke-width="1.15"/>`,
  ];

  // Top edge (red) + downward arrow pointing directly into top edge
  if (band.top) {
    parts.push(`<line x1="${eF(rx)}" y1="${eF(ry)}" x2="${eF(rx + pw)}" y2="${eF(ry)}" stroke="#dc2626" stroke-width="2.6" stroke-linecap="square"/>`);
    if (showArrows) {
      const tipY = ry - 1.2;
      const tailY = Math.max(1, tipY - arrowLen);
      parts.push(
        `<line x1="${eF(cx)}" y1="${eF(tailY)}" x2="${eF(cx)}" y2="${eF(tipY - 1.6)}" stroke="#dc2626" stroke-width="1.5"/>`,
        `<polygon points="${eF(cx)},${eF(tipY)} ${eF(cx - head)},${eF(tipY - head - 0.8)} ${eF(cx + head)},${eF(tipY - head - 0.8)}" fill="#dc2626"/>`,
      );
    }
  }
  // Bottom edge (red) + upward arrow pointing directly into bottom edge
  if (band.bottom) {
    parts.push(`<line x1="${eF(rx)}" y1="${eF(ry + ph)}" x2="${eF(rx + pw)}" y2="${eF(ry + ph)}" stroke="#dc2626" stroke-width="2.6" stroke-linecap="square"/>`);
    if (showArrows) {
      const tipY = ry + ph + 1.2;
      const tailY = Math.min(boxH - 1, tipY + arrowLen);
      parts.push(
        `<line x1="${eF(cx)}" y1="${eF(tailY)}" x2="${eF(cx)}" y2="${eF(tipY + 1.6)}" stroke="#dc2626" stroke-width="1.5"/>`,
        `<polygon points="${eF(cx)},${eF(tipY)} ${eF(cx - head)},${eF(tipY + head + 0.8)} ${eF(cx + head)},${eF(tipY + head + 0.8)}" fill="#dc2626"/>`,
      );
    }
  }
  // Left edge (blue or red) + rightward arrow pointing directly into left edge
  if (band.left) {
    const col = isDivOpp ? "#0284c7" : "#0284c7";
    parts.push(`<line x1="${eF(rx)}" y1="${eF(ry)}" x2="${eF(rx)}" y2="${eF(ry + ph)}" stroke="${col}" stroke-width="2.6" stroke-linecap="square"/>`);
    if (showArrows) {
      const tipX = rx - 1.2;
      const tailX = Math.max(1, tipX - arrowLen);
      parts.push(
        `<line x1="${eF(tailX)}" y1="${eF(cy)}" x2="${eF(tipX - 1.6)}" y2="${eF(cy)}" stroke="${col}" stroke-width="1.5"/>`,
        `<polygon points="${eF(tipX)},${eF(cy)} ${eF(tipX - head - 0.8)},${eF(cy - head)} ${eF(tipX - head - 0.8)},${eF(cy + head)}" fill="${col}"/>`,
      );
    }
  }
  // Right edge (blue) + leftward arrow pointing directly into right edge
  if (band.right) {
    parts.push(`<line x1="${eF(rx + pw)}" y1="${eF(ry)}" x2="${eF(rx + pw)}" y2="${eF(ry + ph)}" stroke="#0284c7" stroke-width="2.6" stroke-linecap="square"/>`);
    if (showArrows) {
      const tipX = rx + pw + 1.2;
      const tailX = Math.min(boxW - 1, tipX + arrowLen);
      parts.push(
        `<line x1="${eF(tailX)}" y1="${eF(cy)}" x2="${eF(tipX + 1.6)}" y2="${eF(cy)}" stroke="#0284c7" stroke-width="1.5"/>`,
        `<polygon points="${eF(tipX)},${eF(cy)} ${eF(tipX + head + 0.8)},${eF(cy - head)} ${eF(tipX + head + 0.8)},${eF(cy + head)}" fill="#0284c7"/>`,
      );
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${eF(boxW)}" height="${eF(boxH)}" viewBox="0 0 ${eF(boxW)} ${eF(boxH)}" class="band-svg">${parts.join("")}</svg>`;
}

/**
 * Full nested sheet mini-map showing:
 * - Outer sheet board border
 * - Optional dashed sheet margins
 * - Light gray outlines for all sibling parts
 * - Solid BLACK fill for the active/current part
 * - Optional crisp sheet number badge
 */
export function renderSheetMiniMapSvg(
  sheet: Pick<Sheet, "sheetW" | "sheetH" | "index" | "placed" | "offcuts">,
  highlightIndex: number,
  marginMm: number,
  maxBoxW: number,
  maxBoxH: number,
  opts: { showMargins: boolean; showSheetNumber: boolean; lang: LabelLanguage; highlightOffcutIndex?: number },
): string {
  const sw = Math.max(100, sheet.sheetW || 1220);
  const sh = Math.max(100, sheet.sheetH || 2440);
  const labelSpace = opts.showSheetNumber ? 9 : 0;
  const availW = Math.max(14, maxBoxW - 2);
  const availH = Math.max(14, maxBoxH - labelSpace - 2);
  const sc = Math.min(availW / sw, availH / sh);
  const drawW = sw * sc;
  const drawH = sh * sc;
  const ox = (maxBoxW - drawW) / 2;
  const oy = labelSpace + (availH - drawH) / 2;
  const m = Math.max(0, marginMm);
  const mPx = m * sc;

  const els: string[] = [];
  if (opts.showSheetNumber) {
    const shtLabel = opts.lang === "ar" ? `لوح #${sheet.index + 1}` : `#${sheet.index + 1}`;
    els.push(
      `<text x="${eF(maxBoxW / 2)}" y="6.8" text-anchor="middle" font-size="6.2" font-weight="800" fill="#0f172a" font-family="${escH(LABEL_FONT_STACK)}">${escH(shtLabel)}</text>`,
    );
  }

  // Sheet outer board rectangle
  els.push(
    `<rect x="${eF(ox)}" y="${eF(oy)}" width="${eF(drawW)}" height="${eF(drawH)}" fill="#ffffff" stroke="#0f172a" stroke-width="1"/>`,
  );

  // Dashed margin box inside sheet
  if (opts.showMargins && m > 0 && drawW > mPx * 2 + 2 && drawH > mPx * 2 + 2) {
    els.push(
      `<rect x="${eF(ox + mPx)}" y="${eF(oy + mPx)}" width="${eF(drawW - mPx * 2)}" height="${eF(drawH - mPx * 2)}" fill="none" stroke="#64748b" stroke-width="0.65" stroke-dasharray="2.4,1.8"/>`,
    );
  }

  // Sibling parts in light gray outlines first
  sheet.placed.forEach((pp, idx) => {
    if (idx === highlightIndex) return;
    const x = ox + (m + pp.x) * sc;
    const y = oy + drawH - (m + pp.y + pp.h) * sc;
    const pw = Math.max(0.8, pp.w * sc);
    const ph = Math.max(0.8, pp.h * sc);
    els.push(
      `<rect x="${eF(x)}" y="${eF(y)}" width="${eF(pw)}" height="${eF(ph)}" fill="#f1f5f9" stroke="#94a3b8" stroke-width="0.55"/>`,
    );
  });

  // Offcut highlight (when rendering remnant sticker)
  if (opts.highlightOffcutIndex != null && sheet.offcuts[opts.highlightOffcutIndex]) {
    const o = sheet.offcuts[opts.highlightOffcutIndex];
    const x = ox + (m + o.x) * sc;
    const y = oy + drawH - (m + o.y + o.h) * sc;
    const pw = Math.max(1.5, o.w * sc);
    const ph = Math.max(1.5, o.h * sc);
    els.push(
      `<rect x="${eF(x)}" y="${eF(y)}" width="${eF(pw)}" height="${eF(ph)}" fill="#000000" stroke="#000000" stroke-width="0.9"/>`,
    );
  }

  // Highlighted target part in solid BLACK on top so it's never obscured
  if (highlightIndex >= 0 && sheet.placed[highlightIndex]) {
    const pp = sheet.placed[highlightIndex];
    const x = ox + (m + pp.x) * sc;
    const y = oy + drawH - (m + pp.y + pp.h) * sc;
    const pw = Math.max(1.4, pp.w * sc);
    const ph = Math.max(1.4, pp.h * sc);
    els.push(
      `<rect x="${eF(x)}" y="${eF(y)}" width="${eF(pw)}" height="${eF(ph)}" fill="#000000" stroke="#000000" stroke-width="0.8"/>`,
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${eF(maxBoxW)}" height="${eF(maxBoxH)}" viewBox="0 0 ${eF(maxBoxW)} ${eF(maxBoxH)}" class="sheet-map-svg">${els.join("")}</svg>`;
}

export interface LabelPartCardInput {
  part: Part;
  partNo: number | string;
  materialLabel: string;
  projectName?: string;
  sheetNo?: number;
  qtyTag?: string;
  rotated?: boolean;
  rotDeg?: RotDeg;
  mirrorX?: boolean;
  mirrorY?: boolean;
  boardX?: number;
  boardY?: number;
  cutW?: number;
  cutH?: number;
  sheet?: Pick<Sheet, "sheetW" | "sheetH" | "index" | "placed" | "offcuts">;
  sheetPlacedIndex?: number;
  marginMm?: number;
  /** Optional plain workshop cabinet type label (e.g. "SINK", "TOP", "BOTTOM"). */
  cabinetTypeLabel?: string;
  /** Optional per-sheet cut bit badge (e.g. "BIT Ø6mm" or "BIT Ø4mm"). */
  cutBitLabel?: string;
}

function getCardMetrics(tpl: LabelTemplateSettings) {
  const MM_TO_PX = 3.7795;
  const innerWpx = Math.max(80, (tpl.widthMm - tpl.paddingMm * 2) * MM_TO_PX);
  const innerHpx = Math.max(60, (tpl.heightMm - tpl.paddingMm * 2) * MM_TO_PX);
  const sidePct = Math.min(65, Math.max(24, tpl.sideColumnPercent ?? 48));
  const sideWpx = Math.max(54, (innerWpx * sidePct) / 100);
  const qrScale = tpl.qrScale ?? 0.95;
  const bandScale = tpl.bandingScale ?? 1;
  const mapScale = tpl.sheetMapScale ?? 1.5;

  // Base scale derived from card dimensions relative to 80×50mm standard sticker,
  // tightening slightly on compact presets so multi-line text wraps without clipping.
  const dimRatio = Math.min(tpl.widthMm / 80, tpl.heightMm / 50);
  const wrapFactor = dimRatio < 0.9 ? 0.92 : 0.95;
  const scale = Math.min(1.55, Math.max(0.6, dimRatio * wrapFactor)) * tpl.fontScale;
  const qrSize = Math.round(Math.min(innerHpx * 0.42, Math.max(18, Math.min(44, tpl.heightMm * 0.52) * qrScale)));

  // Give the nested sheet mini-map ~70% height when paired with the banding diagram (~96% when alone)
  const hasBothSide = tpl.fields.sheetMap && tpl.fields.bandingDiagram;
  const mapBaseH = hasBothSide ? innerHpx * 0.70 : innerHpx * 0.96;
  const bandBaseH = hasBothSide ? innerHpx * 0.27 : innerHpx * 0.82;

  const mapW = Math.round(Math.min(sideWpx * 0.98, Math.max(36, sideWpx * 0.94 * Math.min(1.2, Math.max(0.75, mapScale / 1.35)))));
  const mapH = Math.round(Math.min(innerHpx * 0.96, Math.max(34, mapBaseH * Math.min(1.35, Math.max(0.7, mapScale / 1.35)))));

  const diagW = Math.round(Math.min(sideWpx * 0.96, Math.max(30, sideWpx * 0.88 * Math.min(1.3, bandScale))));
  const diagH = Math.round(Math.min(hasBothSide ? innerHpx * 0.34 : innerHpx * 0.84, Math.max(22, bandBaseH * Math.min(1.4, bandScale))));

  return { scale, qrSize, diagW, diagH, mapW, mapH, sidePct };
}

export function renderPartLabelCardHtml(input: LabelPartCardInput, tplIn?: LabelTemplateSettings): string {
  const tpl = resolveLabelTemplate(tplIn);
  const f = tpl.fields;
  const lang = tpl.language;
  const isRtl = lang === "ar";
  const dirAttr = isRtl ? ' dir="rtl"' : ' dir="ltr"';
  const { p, rotated, sheet } = { p: input.part, rotated: Boolean(input.rotated), sheet: input.sheet };
  const rotDeg: RotDeg =
    input.rotDeg === 0 || input.rotDeg === 90 || input.rotDeg === 180 || input.rotDeg === 270
      ? input.rotDeg
      : rotated
        ? 90
        : 0;
  const isQuarterTurn = rotDeg === 90 || rotDeg === 270;
  const mirrorX = Boolean(input.mirrorX);
  const mirrorY = Boolean(input.mirrorY);
  const { qrSize, diagW, diagH, mapW, mapH } = getCardMetrics(tpl);

  const physBand: Band = mapPlacedBandEdges(p.band, rotDeg, mirrorX, mirrorY);

  const isDivOpp =
    /vertical divider|sub col divider/i.test(p.name) &&
    ((!!p.band.left && !p.band.right) || (!!p.band.top && !p.band.bottom));

  // Derive the front-edge note directly from the post-rotation, post-mirror orientation
  // so the text, banding arrows, and diagram always agree with the physical sheet.
  const localFront: "top" | "bottom" | "left" | "right" | null = isDivOpp
    ? (p.band.left && !p.band.right ? "left" : p.band.top && !p.band.bottom ? "top" : null)
    : /side panel L/i.test(p.name)
      ? "right"
      : /side panel R/i.test(p.name)
        ? "left"
        : (p.band.top && !(p.band.bottom && p.band.left && p.band.right))
          ? "top"
          : null;

  const physFrontSide: "top" | "bottom" | "left" | "right" | null = localFront
    ? (() => {
        const mapped = mapPlacedBandEdges({ [localFront]: true }, rotDeg, mirrorX, mirrorY);
        if (mapped.top) return "top";
        if (mapped.bottom) return "bottom";
        if (mapped.left) return "left";
        if (mapped.right) return "right";
        return null;
      })()
    : null;

  const frontTagStr = physFrontSide
    ? isDivOpp
      ? (() => {
          const base =
            physFrontSide === "top"
              ? lblText("frontTop", lang)
              : physFrontSide === "bottom"
                ? lblText("frontBottom", lang)
                : physFrontSide === "left"
                  ? lblText("frontLeft", lang)
                  : lblText("frontRight", lang);
          return physFrontSide === "left"
            ? lblText("frontLeftOpp", lang)
            : `${base} ${lang === "ar" ? "(مقابل الجنب)" : "(opp Side L)"}`;
        })()
      : physFrontSide === "top"
        ? lblText("frontTop", lang)
        : physFrontSide === "bottom"
          ? lblText("frontBottom", lang)
          : physFrontSide === "left"
            ? lblText("frontLeft", lang)
            : lblText("frontRight", lang)
    : "";

  const headerBits: string[] = [];
  if (f.sheetNo && input.sheetNo != null) {
    headerBits.push(`${lblText("sheet", lang, "/")} #${input.sheetNo}`);
  }
  if (f.partNo) {
    headerBits.push(`#${escH(String(input.partNo))}`);
  }
  if (f.projectName && input.projectName?.trim()) {
    headerBits.push(`<span dir="auto">${escH(input.projectName.trim())}</span>`);
  }
  if (f.cabinetName && p.cabName) {
    headerBits.push(`<span dir="auto">${escH(p.cabName)}</span>`);
  }
  const groupBadgeText = (p.groupName || "").trim();
  const cabAlreadyHasGroup = Boolean(groupBadgeText && hasGroupNamePrefix(p.cabName, groupBadgeText));
  const groupBadgeHtml = (f.groupName !== false) && groupBadgeText && !(f.cabinetName && cabAlreadyHasGroup)
    ? `<span class="lbl-group-pill" dir="auto">${escH(groupBadgeText)}</span>`
    : "";
  const typeBannerText = (input.cabinetTypeLabel || "").trim();
  const typeBannerHtml = f.cabinetName && typeBannerText
    ? `<span class="lbl-type-pill" dir="ltr">${escH(typeBannerText.toUpperCase())}</span>`
    : "";
  const bitBannerText = (input.cutBitLabel || "").trim();
  const bitBannerHtml = bitBannerText
    ? `<span class="lbl-bit-pill${/6/.test(bitBannerText) ? " is-6mm" : ""}" dir="ltr">${escH(bitBannerText)}</span>`
    : "";

  const grainAxis = sheet ? grainAxisOnSheet(p, isQuarterTurn) : (p.grain ? "X" : "none");
  const grainText =
    grainAxis === "X"
      ? `→ ${lblText("grainX", lang)}`
      : grainAxis === "Y"
        ? `↑ ${lblText("grainY", lang)}`
        : p.grain
          ? lblText("grainLocked", lang)
          : lblText("freeRot", lang);

  const edgesHtml = [
    physBand.top ? `<span class="lbl-edge lbl-edge-h">↓ ${lblText("top", lang, "/")}</span>` : "",
    physBand.bottom ? `<span class="lbl-edge lbl-edge-h">↑ ${lblText("bot", lang, "/")}</span>` : "",
    physBand.left ? `<span class="lbl-edge lbl-edge-v">→ ${lblText("lft", lang, "/")}</span>` : "",
    physBand.right ? `<span class="lbl-edge lbl-edge-v">← ${lblText("rgt", lang, "/")}</span>` : "",
  ].join("");

  const qrSvg = f.qrCode
    ? `<div class="lbl-qr">${renderPartMatrixSvg(
        `S${input.sheetNo ?? 0}|#${input.partNo}|${p.cabName}|${p.name}|${input.cutW ?? p.w}x${input.cutH ?? p.h}|${input.boardX ?? 0},${input.boardY ?? 0}`,
        qrSize,
      )}</div>`
    : "";

  const metaItems: string[] = [];
  if (f.grain) metaItems.push(`<span class="lbl-tag${grainAxis !== "none" || p.grain ? " g" : ""}">${grainText}</span>`);
  if (f.holeCount && p.holes.length > 0) metaItems.push(`<span class="lbl-tag h"><span dir="ltr">${p.holes.length}</span> ${lblText("holes", lang, "/")}</span>`);
  if (f.frontTag && frontTagStr) metaItems.push(`<span class="lbl-tag f">${escH(frontTagStr)}</span>`);

  const hasSheetMap = f.sheetMap && sheet && input.sheetPlacedIndex != null && input.sheetPlacedIndex >= 0;
  const sheetMapSvg = hasSheetMap
    ? renderSheetMiniMapSvg(sheet!, input.sheetPlacedIndex!, input.marginMm ?? 10, mapW, mapH, {
        showMargins: f.sheetMapMargins,
        showSheetNumber: f.sheetMapSheetNumber,
        lang,
      })
    : "";

  const bandingSvg = f.bandingDiagram
    ? renderBandingDiagramSvg(input.cutW ?? p.w, input.cutH ?? p.h, physBand, diagW, diagH, f.bandingArrows, isDivOpp)
    : "";

  const customHeaderHtml = f.customHeader && tpl.customHeader.trim()
    ? `<div class="lbl-custom-hdr" dir="auto">${escH(tpl.customHeader.trim())}</div>`
    : "";
  const customNameHtml = f.customName && tpl.customName.trim()
    ? `<div class="lbl-custom-name" dir="auto">${escH(tpl.customName.trim())}</div>`
    : "";
  const customFooterHtml = f.customFooter && tpl.customFooter.trim()
    ? `<div class="lbl-custom-ftr" dir="auto">${escH(tpl.customFooter.trim())}</div>`
    : "";

  const coordParts: string[] = [];
  if (f.boardXY && input.boardX != null && input.boardY != null) {
    coordParts.push(`${lblText("boardXY", lang, "/")}: <b dir="ltr">${fmt(input.boardX)}, ${fmt(input.boardY)} mm</b>`);
  }
  if (f.cutSize && input.cutW != null && input.cutH != null) {
    coordParts.push(`${lblText("cutSize", lang, "/")}: <b dir="ltr">${fmt(input.cutW)}×${fmt(input.cutH)}</b>`);
  }

  const hasSideCol = Boolean(sheetMapSvg || bandingSvg);
  const sideColHtml = hasSideCol
    ? `<div class="lbl-side-col">
        ${sheetMapSvg ? `<div class="lbl-map-wrap">${sheetMapSvg}</div>` : ""}
        ${bandingSvg ? `<div class="lbl-band-wrap">${bandingSvg}</div>` : ""}
      </div>`
    : "";

  return `<div class="lbl-card${isRtl ? " is-rtl" : ""}${tpl.showBorder ? "" : " no-border"}${hasSideCol ? " has-side-col" : ""}"${dirAttr}>
  <div class="lbl-main-col">
    ${customHeaderHtml}
    <div class="lbl-top">
      <div class="lbl-head-info">
        ${headerBits.length || typeBannerHtml || bitBannerHtml || groupBadgeHtml ? `<div class="lbl-hd-row">${groupBadgeHtml}${typeBannerHtml}${bitBannerHtml}${headerBits.length ? `<div class="lbl-hd">${headerBits.join(' <span class="sep">·</span> ')}</div>` : ""}</div>` : ""}
        ${f.partName ? (() => {
          const xformBits = f.rotation
            ? [
                rotDeg !== 0 ? `↻${rotDeg}°` : "",
                mirrorX ? "MX" : "",
                mirrorY ? "MY" : "",
              ].filter(Boolean)
            : [];
          const xformHtml = xformBits.length
            ? ` <span class="lbl-rot${mirrorX || mirrorY ? " is-mirrored" : ""}" dir="ltr">${xformBits.join(" ")}</span>`
            : "";
          return `<div class="lbl-nm" dir="auto">${escH(p.name)}${input.qtyTag ? ` <span dir="ltr">${escH(input.qtyTag)}</span>` : ""}${xformHtml}</div>`;
        })() : ""}
        ${customNameHtml}
      </div>
      ${qrSvg}
    </div>
    ${(f.dimensions || f.material) ? `<div class="lbl-dm">${f.dimensions ? `<span class="lbl-num" dir="ltr">${fmt(p.w)} × ${fmt(p.h)} × ${p.thickness}mm</span>` : ""}${f.material ? ` <span class="lbl-mat" dir="auto">(${escH(input.materialLabel)})</span>` : ""}</div>` : ""}
    ${coordParts.length ? `<div class="lbl-coords">${coordParts.join(' <span class="sep">·</span> ')}</div>` : ""}
    ${metaItems.length ? `<div class="lbl-meta">${metaItems.join(' <span class="sep">·</span> ')}</div>` : ""}
    <div class="lbl-bottom">
      <div class="lbl-band-col">
        ${f.bandingText ? `<div class="lbl-edges">${edgesHtml || `<span class="lbl-edge off">${lblText("noBanding", lang)}</span>`}</div>` : ""}
        ${customFooterHtml}
      </div>
    </div>
  </div>
  ${sideColHtml}
</div>`;
}

export function renderOffcutLabelCardHtml(
  offcut: Offcut,
  offcutIdx: number,
  sheet: Pick<Sheet, "sheetW" | "sheetH" | "index" | "placed" | "offcuts">,
  materialLabel: string,
  thickness: number,
  marginMm: number,
  tplIn?: LabelTemplateSettings,
): string {
  const tpl = resolveLabelTemplate(tplIn);
  const f = tpl.fields;
  const lang = tpl.language;
  const isRtl = lang === "ar";
  const dirAttr = isRtl ? ' dir="rtl"' : ' dir="ltr"';
  const { qrSize, mapW, mapH } = getCardMetrics(tpl);
  const ox = fmt(marginMm + offcut.x);
  const oy = fmt(marginMm + offcut.y);
  const areaM2 = ((offcut.w * offcut.h) / 1e6).toFixed(2);
  const qrSvg = f.qrCode
    ? `<div class="lbl-qr">${renderPartMatrixSvg(`OFFCUT|S${sheet.index + 1}#${offcutIdx + 1}|${Math.round(offcut.w)}x${Math.round(offcut.h)}`, qrSize)}</div>`
    : "";
  const mapSvg = f.sheetMap
    ? renderSheetMiniMapSvg(sheet, -1, marginMm, mapW, mapH, {
        showMargins: f.sheetMapMargins,
        showSheetNumber: f.sheetMapSheetNumber,
        lang,
        highlightOffcutIndex: offcutIdx,
      })
    : "";

  return `<div class="lbl-card lbl-offcut${isRtl ? " is-rtl" : ""}${tpl.showBorder ? "" : " no-border"}${mapSvg ? " has-side-col" : ""}"${dirAttr}>
  <div class="lbl-main-col">
    <div class="lbl-top">
      <div class="lbl-head-info">
        <div class="lbl-hd lbl-offcut-hd">${lblText("offcutTitle", lang)} · ${lblText("sheet", lang, "/")} #${sheet.index + 1}</div>
        <div class="lbl-nm" dir="auto">${escH(materialLabel)}</div>
      </div>
      ${qrSvg}
    </div>
    <div class="lbl-dm"><span class="lbl-num" dir="ltr">${Math.round(offcut.w)} × ${Math.round(offcut.h)} × ${thickness}mm</span> <span class="lbl-mat" dir="ltr">(${areaM2} m²)</span></div>
    <div class="lbl-coords">${lblText("sheetOffset", lang, "/")}: <b dir="ltr">${ox}, ${oy} mm</b></div>
    <div class="lbl-meta"><span>${lblText("reusableStock", lang)}</span> <span class="sep">·</span> <span>${lblText("remnant", lang, "/")} #${offcutIdx + 1}</span></div>
    <div class="lbl-bottom">
      <div class="lbl-custom-ftr">${lblText("storeUpright", lang)}</div>
    </div>
  </div>
  ${mapSvg ? `<div class="lbl-side-col"><div class="lbl-map-wrap">${mapSvg}</div></div>` : ""}
</div>`;
}

export function buildLabelPrintCss(tplIn?: LabelTemplateSettings, modeOverride?: LabelPrintMode): string {
  const tpl = resolveLabelTemplate(tplIn);
  const mode: LabelPrintMode = modeOverride ?? tpl.printMode ?? "thermal";
  const isThermal = mode === "thermal";
  const { scale, sidePct } = getCardMetrics(tpl);
  const fz = (pt: number) => `${(pt * scale).toFixed(2)}pt`;
  const pageRule = isThermal
    ? `@page { size: ${tpl.widthMm}mm ${tpl.heightMm}mm; margin: 0; }`
    : `@page { size: A4 portrait; margin: 5mm; }`;
  const sideGapCss = tpl.fields.sheetMap && tpl.fields.bandingDiagram ? "gap: 0.9mm;" : "gap: 0;";
  const mapFlexCss = tpl.fields.bandingDiagram ? "flex: 7 1 0;" : "flex: 1 1 0;";
  const bandFlexCss = tpl.fields.sheetMap ? "flex: 3 1 0;" : "flex: 1 1 0;";
  return `
  ${pageRule}
  * { box-sizing: border-box; }
  body {
    font-family: ${LABEL_FONT_STACK};
    color: #0f172a;
    margin: 0;
    padding: ${isThermal ? "0" : "2.5mm"};
    background: #fff;
  }
  .lbl-hdr { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 2mm; border-bottom: 1.5px solid #0f172a; padding-bottom: 1.6mm; margin-bottom: 2.2mm; font-size: 8.2pt; }
  .lbl-section { margin: 2.8mm 0 1.4mm; font-size: 7.8pt; font-weight: 800; letter-spacing: .04em; color: #334155; border-bottom: 0.8px solid #cbd5e1; padding-bottom: 0.6mm; break-after: avoid; page-break-after: avoid; }
  .lbl-grid {
    display: ${isThermal ? "block" : "flex"};
    flex-wrap: wrap;
    gap: ${isThermal ? "0" : `${tpl.gapMm}mm`};
    align-items: flex-start;
  }
  .lbl-card {
    display: ${isThermal ? "flex" : "inline-flex"};
    flex-direction: row; align-items: stretch; gap: 1.4mm;
    width: ${tpl.widthMm}mm; height: ${tpl.heightMm}mm;
    padding: ${tpl.paddingMm}mm;
    border: 1.2px solid #0f172a; border-radius: ${tpl.borderRadiusMm}mm;
    background: #fff; color: #0f172a; overflow: hidden;
    page-break-inside: avoid; break-inside: avoid;
    ${isThermal ? "page-break-after: always; break-after: page; margin: 0;" : ""}
    font-family: ${LABEL_FONT_STACK}; line-height: 1.13; vertical-align: top;
  }
  ${isThermal ? ".lbl-card:last-child { page-break-after: auto; break-after: auto; }" : ""}
  .lbl-card.no-border { border-color: transparent; }
  .lbl-card.lbl-offcut { border-color: #059669; background: #f0fdf4; }
  .lbl-main-col { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; gap: 0.45mm; }
  .lbl-side-col {
    flex: 0 0 ${sidePct.toFixed(1)}%; width: ${sidePct.toFixed(1)}%; min-width: 0;
    display: flex; flex-direction: column; align-items: center; justify-content: space-between; ${sideGapCss}
    border-inline-start: 0.75px solid #cbd5e1; padding-inline-start: 1.1mm; overflow: hidden;
  }
  .lbl-map-wrap { ${mapFlexCss} width: 100%; min-height: 0; display: flex; align-items: center; justify-content: center; line-height: 0; overflow: hidden; }
  .lbl-band-wrap { ${bandFlexCss} width: 100%; min-height: 0; display: flex; align-items: center; justify-content: center; line-height: 0; overflow: hidden; }
  .lbl-map-wrap svg, .lbl-band-wrap svg { max-width: 100%; max-height: 100%; width: auto; height: auto; display: block; }
  .lbl-custom-hdr { font-size: ${fz(6.0)}; font-weight: 700; color: #0f172a; border-bottom: 0.7px solid #cbd5e1; padding-bottom: 0.35mm; margin-bottom: 0.25mm; white-space: normal; overflow-wrap: anywhere; word-break: break-word; line-height: 1.1; }
  .lbl-custom-name { font-size: ${fz(6.2)}; font-weight: 600; color: #0369a1; margin-top: 0.2mm; white-space: normal; overflow-wrap: anywhere; word-break: break-word; line-height: 1.1; }
  .lbl-custom-ftr { font-size: ${fz(5.4)}; color: #475569; margin-top: 0.25mm; white-space: normal; overflow-wrap: anywhere; word-break: break-word; line-height: 1.1; }
  .lbl-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 1.1mm; min-width: 0; }
  .lbl-head-info { flex: 1 1 0; min-width: 0; }
  .lbl-qr { flex: none; border: 0.7px solid #cbd5e1; padding: 0.4mm; background: #fff; line-height: 0; }
  .lbl-hd-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.7mm; min-width: 0; margin-bottom: 0.25mm; }
  .lbl-group-pill { flex: 0 1 auto; display: inline-block; padding: 0.25mm 0.95mm; border: 0.85px solid #0284c7; border-radius: 0.7mm; background: #e0f2fe; color: #075985; font-size: ${fz(5.8)}; font-weight: 800; letter-spacing: 0.02em; line-height: 1.08; max-width: 100%; white-space: normal; overflow-wrap: anywhere; }
  .lbl-type-pill { flex: none; display: inline-block; padding: 0.25mm 1.05mm; border: 0.85px solid #0f172a; border-radius: 0.7mm; background: #0f172a; color: #ffffff; font-size: ${fz(6.1)}; font-weight: 800; letter-spacing: 0.04em; line-height: 1.08; }
  .lbl-bit-pill { flex: none; display: inline-block; padding: 0.25mm 0.95mm; border: 0.85px solid #b45309; border-radius: 0.7mm; background: #fffbeb; color: #78350f; font-size: ${fz(5.8)}; font-weight: 800; letter-spacing: 0.02em; line-height: 1.08; }
  .lbl-bit-pill.is-6mm { border-color: #0f766e; background: #f0fdfa; color: #115e59; }
  .lbl-hd { flex: 1 1 auto; min-width: 0; font-size: ${fz(5.7)}; color: #475569; font-weight: 700; white-space: normal; overflow-wrap: anywhere; word-break: break-word; line-height: 1.1; }
  .lbl-offcut-hd { color: #047857; }
  .lbl-nm { font-size: ${fz(8.0)}; font-weight: 800; color: #0f172a; margin-top: 0.2mm; line-height: 1.12; white-space: normal; overflow-wrap: anywhere; word-break: break-word; }
  .lbl-rot { font-size: ${fz(6.2)}; color: #0284c7; font-weight: 800; white-space: nowrap; }
  .lbl-rot.is-mirrored { color: #b45309; }
  .lbl-dm { font-size: ${fz(7.0)}; font-weight: 700; margin-top: 0.2mm; white-space: normal; overflow-wrap: anywhere; word-break: break-word; line-height: 1.12; }
  .lbl-num { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-variant-numeric: tabular-nums; font-weight: 800; unicode-bidi: isolate; }
  .lbl-mat { font-size: ${fz(5.7)}; color: #475569; font-weight: 500; }
  .lbl-coords { font-size: ${fz(5.5)}; color: #334155; font-variant-numeric: tabular-nums; white-space: normal; overflow-wrap: anywhere; line-height: 1.12; }
  .lbl-meta { font-size: ${fz(5.3)}; font-weight: 700; color: #1e293b; display: flex; flex-wrap: wrap; align-items: center; gap: 0.55mm; margin-top: 0.15mm; line-height: 1.12; }
  .lbl-tag { white-space: normal; overflow-wrap: anywhere; }
  .lbl-tag.g { color: #92400e; }
  .lbl-tag.h { color: #075985; }
  .lbl-tag.f { color: #1d4ed8; }
  .sep { color: #94a3b8; font-weight: 400; }
  .lbl-bottom { display: flex; align-items: flex-end; justify-content: space-between; gap: 0.8mm; margin-top: auto; border-top: 0.6px dashed #cbd5e1; padding-top: 0.45mm; }
  .lbl-band-col { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: flex-end; gap: 0.2mm; }
  .lbl-edges { display: flex; flex-wrap: wrap; gap: 0.55mm 0.85mm; align-items: center; }
  .lbl-edge { font-size: ${fz(5.4)}; font-weight: 800; color: #0f172a; white-space: nowrap; }
  .lbl-edge-h { color: #b91c1c; }
  .lbl-edge-v { color: #0369a1; }
  .lbl-edge.off { color: #64748b; font-weight: 600; }
  .band-svg, .sheet-map-svg { display: block; flex: none; }
  @media print { body { padding: 0; } .lbl-hdr { break-after: avoid; } }
  `;
}

export function buildSamplePreviewSheet(): {
  sheet: Sheet;
  placedIndex: number;
  offcutIdx: number;
  materialLabel: string;
} {
  const samplePart: Part = {
    cabId: "demo-cab",
    cabName: "CUSTOM-06_800X1835",
    groupName: "Group 1",
    name: "Bottom / القاعدة",
    w: 800,
    h: 525,
    qty: 1,
    material: "plywood",
    thickness: 16.5,
    band: { top: true, right: true },
    holes: Array.from({ length: 6 }, (_, i) => ({ x: 40 + i * 32, y: 39, dia: 4.9, depth: 12, kind: "shelf" })),
    grooves: [],
    cutouts: [],
    shape: "rect",
    outline: [],
    grain: false,
    note: "",
    partNumber: 2,
  };
  const otherA: Part = { ...samplePart, name: "Side L", w: 525, h: 1835, holes: [], band: { right: true }, partNumber: 1 };
  const otherB: Part = { ...samplePart, name: "Top", w: 800, h: 525, holes: [], band: { top: true }, partNumber: 3 };
  const otherC: Part = { ...samplePart, name: "Shelf", w: 765, h: 506, holes: [], band: { top: true }, partNumber: 4 };
  const placed: PlacedPart[] = [
    { part: otherA, x: 0, y: 0, w: 525, h: 1835, rotated: false },
    { part: samplePart, x: 529, y: 0, w: 525, h: 800, rotated: true },
    { part: otherB, x: 529, y: 804, w: 525, h: 800, rotated: true },
    { part: otherC, x: 0, y: 1839, w: 765, h: 506, rotated: false },
  ];
  const offcuts: Offcut[] = [{ x: 769, y: 1839, w: 430, h: 580 }];
  const sheet: Sheet = {
    index: 5,
    key: "plywood@16.5@def",
    material: "plywood",
    matId: null,
    thickness: 16.5,
    sheetW: 1220,
    sheetH: 2440,
    placed,
    offcuts,
    util: 0.78,
    usedArea: 2.32e6,
    strategy: "skyline",
  };
  return { sheet, placedIndex: 1, offcutIdx: 0, materialLabel: "Polyboard WHITE 16.5mm" };
}

export function buildSampleLabelCardHtml(
  tplIn: LabelTemplateSettings,
  mode: "part" | "offcut" = "part",
  projectName = "Villa Kitchen",
): string {
  const { sheet, placedIndex, offcutIdx, materialLabel } = buildSamplePreviewSheet();
  const tpl = resolveLabelTemplate(tplIn);
  if (mode === "offcut") {
    return renderOffcutLabelCardHtml(sheet.offcuts[offcutIdx], offcutIdx, sheet, materialLabel, sheet.thickness, 10, tpl);
  }
  const pp = sheet.placed[placedIndex];
  const partForLang =
    tpl.language === "en"
      ? { ...pp.part, name: "Bottom" }
      : tpl.language === "ar"
        ? { ...pp.part, name: "القاعدة السفلية" }
        : { ...pp.part, name: "Bottom · القاعدة" };
  return renderPartLabelCardHtml(
    {
      part: partForLang,
      partNo: 2,
      materialLabel,
      projectName,
      sheetNo: sheet.index + 1,
      rotated: pp.rotated,
      boardX: 10 + pp.x,
      boardY: 10 + pp.y,
      cutW: pp.w,
      cutH: pp.h,
      sheet,
      sheetPlacedIndex: placedIndex,
      marginMm: 10,
      cabinetTypeLabel: "BOTTOM",
    },
    tpl,
  );
}

export function buildNestLookupByPart(groups: NestGroup[]): Map<string, { sheet: Sheet; placedIndex: number; pp: PlacedPart }[]> {
  const map = new Map<string, { sheet: Sheet; placedIndex: number; pp: PlacedPart }[]>();
  const keyOf = (p: Part) => `${p.cabId}|${p.name}|${Math.round(p.w * 10)}x${Math.round(p.h * 10)}|${p.material}`;
  groups.forEach((g) => {
    g.sheets.forEach((s) => {
      s.placed.forEach((pp, placedIndex) => {
        const k = keyOf(pp.part);
        const list = map.get(k) ?? [];
        list.push({ sheet: s, placedIndex, pp });
        map.set(k, list);
      });
    });
  });
  return map;
}

export function resolveSheetMatLabel(S: Settings, g: NestGroup): string {
  return `${partMatName(S, { material: g.material, matId: g.matId })} ${g.thickness}mm`;
}

export function buildLabelDocumentHtml(
  title: string,
  bodyHtml: string,
  tplIn?: LabelTemplateSettings,
  project?: ProjectInfo | null,
  modeOverride?: LabelPrintMode,
): string {
  const tpl = resolveLabelTemplate(tplIn);
  const mode = modeOverride ?? tpl.printMode ?? "thermal";
  const css = buildLabelPrintCss(tpl, mode);
  const dir = tpl.language === "ar" ? "rtl" : "ltr";
  const projLine = project?.name?.trim() ? ` · ${escH(project.name.trim())}` : "";
  return `<!doctype html><html dir="${dir}"><head><meta charset="utf-8"><title>${escH(title)}${projLine}</title><style>${css}</style></head><body>${bodyHtml}<script>window.onload=()=>window.print()</script></body></html>`;
}
