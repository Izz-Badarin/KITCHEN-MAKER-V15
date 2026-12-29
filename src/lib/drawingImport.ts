import type {
  AssemblyWallId,
  Cabinet,
  CabinetGridCell,
  CabinetRun,
  CabinetType,
  ColumnSpec,
  DoorSpec,
  DrawingBoundingBox,
  DrawingCabinetStatus,
  DrawingDimensionChain,
  DrawingDoorKind,
  DrawingExtractedCabinet,
  DrawingFieldStatus,
  DrawingImportState,
  DrawingSourceRef,
  DrawingViewKind,
  ProjectInfo,
  RowSpec,
  Settings,
} from "../types";
import {
  DEFAULT_SETTINGS,
  TYPE_META,
  makeCabinet,
  mkColumn,
  mkDoor,
  mkDrawer,
  uid,
} from "./defaults";
import { idbGet, idbRemove, idbSet } from "./storage";

/* ================= 1. Hebrew / Arabic -> English Translation Glossary ================= */

const TERM_GLOSSARY: Array<{ pattern: RegExp; english: string }> = [
  // Hebrew cabinet & construction terms (ordered most-specific first)
  { pattern: /דלתות\s*זכוכית|דלת\s*זכוכית|ויטרינה/g, english: "Glass Doors" },
  { pattern: /ארון\s*כיור/g, english: "Sink Cabinet" },
  { pattern: /ארון\s*מזווה|מזווה/g, english: "Pantry Cabinet" },
  { pattern: /ארון\s*גבוה|יחידה\s*גבוהה/g, english: "Tall Cabinet" },
  { pattern: /ארון\s*עליון|קלפות|יחידה\s*עליונה/g, english: "Upper Cabinet" },
  { pattern: /ארון\s*תחתון|יחידה\s*תחתונה/g, english: "Base Cabinet" },
  { pattern: /ארון\s*פינתי|פינת\s*קרוסלה|פינה/g, english: "Corner Cabinet" },
  { pattern: /ארון\s*מגירות|יחידת\s*מגירות/g, english: "Drawer Cabinet" },
  { pattern: /ארון\s*כיריים|כיריים/g, english: "Cooktop Cabinet" },
  { pattern: /ארון\s*מקרר|מקרר/g, english: "Fridge Housing" },
  { pattern: /ארון\s*מדיח|מדיח(\s*כלים)?/g, english: "Dishwasher Opening" },
  { pattern: /קלפה/g, english: "Lift-Up Door" },
  { pattern: /מגירות|מגירה/g, english: "Drawers" },
  { pattern: /מדפים|מדף/g, english: "Shelves" },
  { pattern: /מדף\s*קבוע/g, english: "Fixed Shelf" },
  { pattern: /מחיצה|חלוקה/g, english: "Divider" },
  { pattern: /דלתות|דלת/g, english: "Door" },
  { pattern: /תנור(\s*בילד\s*אין)?/g, english: "Built-in Oven" },
  { pattern: /מיקרוגל|מיקרו/g, english: "Microwave" },
  { pattern: /קולט\s*אדים/g, english: "Range Hood" },
  { pattern: /צוקל|בסיס/g, english: "Toe Kick" },
  { pattern: /סגירה|פנל\s*סגירה|מילוי/g, english: "Filler / Closing Panel" },
  { pattern: /משטח\s*עבודה|שיש/g, english: "Countertop" },
  { pattern: /פורניר\s*אלון|אלון/g, english: "Oak" },
  { pattern: /לבן\s*מט|לבן/g, english: "White" },
  { pattern: /אפור/g, english: "Grey" },
  { pattern: /שחור/g, english: "Black" },
  { pattern: /סנדוויץ['׳]?/g, english: "Plywood" },
  { pattern: /סיבית|מלמין/g, english: "Melamine" },
  { pattern: /מ["״]?מ/g, english: "mm" },
  { pattern: /ס["״]?מ/g, english: "cm" },

  // Arabic cabinet & construction terms
  { pattern: /خزانة\s*مجلى|حوض/g, english: "Sink Cabinet" },
  { pattern: /خزانة\s*مؤونة|مخزن/g, english: "Pantry Cabinet" },
  { pattern: /خزانة\s*عالية|عمود/g, english: "Tall Cabinet" },
  { pattern: /خزانة\s*علوية/g, english: "Upper Cabinet" },
  { pattern: /خزانة\s*سفلية/g, english: "Base Cabinet" },
  { pattern: /خزانة\s*زاوية|زاوية/g, english: "Corner Cabinet" },
  { pattern: /أبواب\s*زجاجية|زجاج/g, english: "Glass Doors" },
  { pattern: /باب\s*قلاب|قلاب/g, english: "Lift-Up Door" },
  { pattern: /أدراج|جوارير|درج|جارور/g, english: "Drawers" },
  { pattern: /رفوف|رف/g, english: "Shelves" },
  { pattern: /قاطع|فاصل/g, english: "Divider" },
  { pattern: /أبواب|باب/g, english: "Door" },
  { pattern: /فرن/g, english: "Built-in Oven" },
  { pattern: /ميكروويف/g, english: "Microwave" },
  { pattern: /ثلاجة|براد/g, english: "Fridge Housing" },
  { pattern: /جلاية/g, english: "Dishwasher Opening" },
  { pattern: /غاز|موقد/g, english: "Cooktop Cabinet" },
  { pattern: /نعل|قاعدة/g, english: "Toe Kick" },
  { pattern: /تسكير|حشوة/g, english: "Filler / Closing Panel" },
  { pattern: /بلوط/g, english: "Oak" },
  { pattern: /أبيض/g, english: "White" },
  { pattern: /رمادي/g, english: "Grey" },
  { pattern: /أسود/g, english: "Black" },
  { pattern: /ملم|مم/g, english: "mm" },
  { pattern: /سم/g, english: "cm" },
];

export function hasNonLatinScript(text: string | undefined | null): boolean {
  if (!text) return false;
  return /[\u0590-\u05FF\u0600-\u06FF]/.test(text);
}

/**
 * Translates Hebrew / Arabic architectural cabinet annotations into clean English.
 * Preserves numeric measurements and English identifiers verbatim.
 */
export function translateDrawingTextToEnglish(raw: string | undefined | null): string {
  if (!raw) return "";
  let out = raw.trim();
  for (const rule of TERM_GLOSSARY) {
    out = out.replace(rule.pattern, rule.english);
  }
  // Collapse redundant whitespace created by replacement
  return out.replace(/\s+/g, " ").trim();
}

/**
 * Infers the best matching CabinetType from an English/translated description.
 */
export function inferCabinetTypeFromText(
  text: string,
  hintUpper = false,
  heightMm?: number | null,
): CabinetType {
  const s = translateDrawingTextToEnglish(text).toLowerCase();
  if (/fridge|refrigerator/.test(s)) return "fridgeHousing";
  if (/sink/.test(s)) return "sinkBase";
  if (/cooktop|hob|stove/.test(s)) return "cooktopBase";
  if (/corner/.test(s)) return hintUpper ? "cornerWall" : "cornerBase";
  if (/tall|pantry|oven|tower|column|wardrobe/.test(s)) return "tall";
  if (/open\s*(wall|upper|shelf)/.test(s)) return "openWall";
  if (/upper|wall|lift-up/.test(s) || hintUpper) return "wall";
  if (/drawer/.test(s)) return "base";
  if (/door/.test(s) && !/drawer/.test(s)) return "doorBase";
  if (typeof heightMm === "number" && heightMm >= 1650) return "tall";
  return "base";
}

/* ================= 2. Unit Conversion & Ambiguity Guard ================= */

export interface UnitConversionResult {
  mm: number | null;
  unit: "mm" | "cm" | "m" | "unknown";
  ambiguous: boolean;
  status: DrawingFieldStatus;
  warning?: string;
}

/**
 * Converts a raw measurement to millimeters without silently guessing ambiguous values.
 * Example: 60 with unit "cm" -> 600mm (confirmed). 60 with unit "unknown" -> 600mm (inferred + ambiguous warning).
 * Never invents a value when raw is null/undefined/NaN/<=0.
 */
export function convertMeasurementToMm(
  raw: number | null | undefined,
  unit: "mm" | "cm" | "m" | "unknown" = "unknown",
  dimensionKind: "width" | "height" | "depth" = "width",
): UnitConversionResult {
  if (raw == null || !Number.isFinite(raw) || raw <= 0) {
    return { mm: null, unit, ambiguous: false, status: "missing" };
  }

  if (unit === "mm") {
    // Catch likely mislabeled cm values (e.g., a cabinet width labeled "60 mm")
    const suspiciouslySmall =
      (dimensionKind === "width" && raw < 120) ||
      (dimensionKind === "height" && raw < 150) ||
      (dimensionKind === "depth" && raw < 120);
    if (suspiciouslySmall) {
      return {
        mm: Math.round(raw),
        unit: "mm",
        ambiguous: true,
        status: "inferred",
        warning: `${dimensionKind} value ${raw} looks like cm instead of mm — verify units before generating.`,
      };
    }
    return { mm: Math.round(raw), unit: "mm", ambiguous: false, status: "confirmed" };
  }

  if (unit === "cm") {
    const mm = Math.round(raw * 10);
    // Catch likely mislabeled mm values (e.g., "600 cm" = 6000mm for a single base cabinet)
    const suspiciouslyLarge = raw >= 280 && dimensionKind !== "height";
    if (suspiciouslyLarge) {
      return {
        mm,
        unit: "cm",
        ambiguous: true,
        status: "conflicting",
        warning: `${dimensionKind} value ${raw} cm (${mm} mm) seems unusually large — confirm whether the drawing is in mm.`,
      };
    }
    return { mm, unit: "cm", ambiguous: false, status: "confirmed" };
  }

  if (unit === "m") {
    const mm = Math.round(raw * 1000);
    return { mm, unit: "m", ambiguous: false, status: "confirmed" };
  }

  // unit === "unknown": flag values in the 15..280 range as likely cm (ambiguous!), never silently confirm
  if (raw >= 15 && raw <= 280) {
    return {
      mm: Math.round(raw * 10),
      unit: "unknown",
      ambiguous: true,
      status: "inferred",
      warning: `Unit missing for ${dimensionKind} (${raw}); interpreted as ${Math.round(raw * 10)} mm (cm assumed). Please confirm.`,
    };
  }

  if (raw > 280 && raw <= 4500) {
    return {
      mm: Math.round(raw),
      unit: "unknown",
      ambiguous: false,
      status: "inferred",
      warning: `Unit not printed on drawing for ${dimensionKind} (${raw}); assumed mm.`,
    };
  }

  return {
    mm: Math.round(raw),
    unit: "unknown",
    ambiguous: true,
    status: "inferred",
    warning: `Check unit scale for ${dimensionKind} (${raw}).`,
  };
}

/* ================= 3. Dimension Chain Math Validator ================= */

export const DIMENSION_CHAIN_TOLERANCE_MM = 5;

/**
 * Validates wall dimension chains mathematically:
 *   sum(cabinet widths * qty + fillers + gaps) === overallWidthMm (within ±5 mm).
 * Flags conflicts when sum mismatches or when any cabinet width is missing.
 */
export function validateDimensionChains(
  chains: DrawingDimensionChain[],
  cabinets: DrawingExtractedCabinet[],
  toleranceMm = DIMENSION_CHAIN_TOLERANCE_MM,
): DrawingDimensionChain[] {
  const cabById = new Map(cabinets.map((c) => [c.id, c]));
  return chains.map((chain) => {
    const linked = chain.cabinetIds
      .map((id) => cabById.get(id))
      .filter((c): c is DrawingExtractedCabinet => !!c);

    // Fallback: match cabinets sharing the same page & wall when cabinetIds not explicitly linked
    const members =
      linked.length > 0
        ? linked
        : cabinets.filter(
            (c) =>
              c.wallLabel.trim().toLowerCase() === chain.wallLabel.trim().toLowerCase() &&
              c.sourceRefs.some((ref) => ref.pageId === chain.pageId),
          );

    const hasMissing = members.some((c) => c.widthMm == null || c.widthMm <= 0);
    const cabSum = members.reduce((sum, c) => sum + (c.widthMm ?? 0) * Math.max(1, c.qty), 0);
    const fillerSum = (chain.fillerWidthsMm ?? []).reduce((sum, v) => sum + (Number.isFinite(v) ? v : 0), 0);
    const gapSum = (chain.gapWidthsMm ?? []).reduce((sum, v) => sum + (Number.isFinite(v) ? v : 0), 0);
    const computedSumMm = Math.round(cabSum + fillerSum + gapSum);

    if (chain.overallWidthMm == null || chain.overallWidthMm <= 0 || hasMissing) {
      return {
        ...chain,
        cabinetIds: members.map((m) => m.id),
        computedSumMm,
        deltaMm: null,
        status: "incomplete",
        note: hasMissing
          ? "One or more cabinets in this wall run are missing width dimensions."
          : "Overall wall dimension is missing or unreadable.",
      };
    }

    const deltaMm = Math.round(computedSumMm - chain.overallWidthMm);
    const ok = Math.abs(deltaMm) <= toleranceMm;
    return {
      ...chain,
      cabinetIds: members.map((m) => m.id),
      computedSumMm,
      deltaMm,
      status: ok ? "ok" : "conflict",
      note: ok
        ? `Matches overall width (${computedSumMm} mm vs ${chain.overallWidthMm} mm).`
        : `Dimension mismatch: parts sum to ${computedSumMm} mm vs overall ${chain.overallWidthMm} mm (delta ${deltaMm > 0 ? "+" : ""}${deltaMm} mm).`,
    };
  });
}

/* ================= 4. Multi-View Reconciliation (No Duplicates) ================= */

function normalizeDrawingId(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

function mergeFieldStatus(
  a: DrawingFieldStatus | undefined,
  b: DrawingFieldStatus | undefined,
): DrawingFieldStatus {
  const rank: Record<DrawingFieldStatus, number> = {
    conflicting: 4,
    missing: 1,
    inferred: 2,
    confirmed: 3,
  };
  if (!a) return b ?? "missing";
  if (!b) return a;
  if (a === "conflicting" || b === "conflicting") return "conflicting";
  return rank[a] >= rank[b] ? a : b;
}

function mergeDimensionValue(
  existing: number | null,
  incoming: number | null,
  existingStatus: DrawingFieldStatus | undefined,
  incomingStatus: DrawingFieldStatus | undefined,
  label: string,
  warnings: string[],
): { value: number | null; status: DrawingFieldStatus } {
  if (existing == null && incoming == null) return { value: null, status: "missing" };
  if (existing == null) return { value: incoming, status: incomingStatus ?? "inferred" };
  if (incoming == null) return { value: existing, status: existingStatus ?? "inferred" };
  if (Math.abs(existing - incoming) <= 2) {
    return { value: existing, status: mergeFieldStatus(existingStatus, incomingStatus) };
  }
  warnings.push(
    `Conflicting ${label} across drawing views: ${existing} mm vs ${incoming} mm — confirm before generating.`,
  );
  return { value: existing, status: "conflicting" };
}

/**
 * Reconciles detected cabinets across multiple drawing pages/views (e.g. Front Elevation + Floor Plan)
 * so the same physical cabinet becomes ONE record with multiple sourceRefs instead of duplicates.
 */
export function reconcileDrawingCabinets(
  existing: DrawingExtractedCabinet[],
  incoming: DrawingExtractedCabinet[],
): DrawingExtractedCabinet[] {
  const result = existing.map((item) => ({
    ...item,
    fieldStatus: { ...item.fieldStatus },
    warnings: [...item.warnings],
    sourceRefs: [...item.sourceRefs],
  }));

  for (const next of incoming) {
    const normNextId = normalizeDrawingId(next.drawingId);
    const matchIdx = result.findIndex((cand) => {
      // Primary match: identical non-empty drawing ID (e.g. C01 on elevation and C01 on plan)
      if (normNextId && normalizeDrawingId(cand.drawingId) === normNextId) {
        // Avoid merging two distinct cabinets on the exact same page/view
        const samePageSameView = cand.sourceRefs.some((r) =>
          next.sourceRefs.some((nr) => nr.pageId === r.pageId && nr.viewKind === r.viewKind),
        );
        return !samePageSameView;
      }
      // Secondary match: different view kind, same wall label, same sequence index, width within ±5mm
      const diffView = cand.sourceRefs.every((r) =>
        next.sourceRefs.every((nr) => nr.pageId !== r.pageId && nr.viewKind !== r.viewKind),
      );
      if (
        diffView &&
        cand.wallLabel.trim().toLowerCase() === next.wallLabel.trim().toLowerCase() &&
        cand.isUpper === next.isUpper &&
        cand.orderIndex === next.orderIndex &&
        cand.widthMm != null &&
        next.widthMm != null &&
        Math.abs(cand.widthMm - next.widthMm) <= 5
      ) {
        return true;
      }
      return false;
    });

    if (matchIdx === -1) {
      result.push({
        ...next,
        status: deriveInitialCabinetStatus(next),
      });
      continue;
    }

    const base = result[matchIdx];
    const mergedWarnings = Array.from(new Set([...base.warnings, ...next.warnings]));

    const wMerged = mergeDimensionValue(
      base.widthMm,
      next.widthMm,
      base.fieldStatus.widthMm,
      next.fieldStatus.widthMm,
      "width",
      mergedWarnings,
    );
    const hMerged = mergeDimensionValue(
      base.heightMm,
      next.heightMm,
      base.fieldStatus.heightMm,
      next.fieldStatus.heightMm,
      "height",
      mergedWarnings,
    );
    const dMerged = mergeDimensionValue(
      base.depthMm,
      next.depthMm,
      base.fieldStatus.depthMm,
      next.fieldStatus.depthMm,
      "depth",
      mergedWarnings,
    );

    const dedupRefs: DrawingSourceRef[] = [...base.sourceRefs];
    for (const ref of next.sourceRefs) {
      const exists = dedupRefs.some(
        (r) => r.pageId === ref.pageId && Math.abs(r.box.x - ref.box.x) < 0.02 && Math.abs(r.box.y - ref.box.y) < 0.02,
      );
      if (!exists) dedupRefs.push(ref);
    }

    const merged: DrawingExtractedCabinet = {
      ...base,
      widthMm: wMerged.value,
      heightMm: hMerged.value,
      depthMm: dMerged.value,
      drawerCount: Math.max(base.drawerCount, next.drawerCount),
      shelfCount: Math.max(base.shelfCount, next.shelfCount),
      dividerCount: Math.max(base.dividerCount, next.dividerCount),
      doorKind: base.doorKind !== "none" ? base.doorKind : next.doorKind,
      applianceNote: base.applianceNote || next.applianceNote,
      materialName: base.materialName || next.materialName,
      thicknessMm: base.thicknessMm ?? next.thicknessMm ?? null,
      elevationMm: base.elevationMm ?? next.elevationMm ?? null,
      toeKickHeightMm: base.toeKickHeightMm ?? next.toeKickHeightMm ?? null,
      originalLabel: base.originalLabel || next.originalLabel,
      notes: [base.notes, next.notes].filter(Boolean).join(" | ") || undefined,
      confidence: Math.round(((base.confidence + next.confidence) / 2) * 100) / 100,
      sourceRefs: dedupRefs,
      fieldStatus: {
        ...base.fieldStatus,
        widthMm: wMerged.status,
        heightMm: hMerged.status,
        depthMm: dMerged.status,
        drawers: mergeFieldStatus(base.fieldStatus.drawers, next.fieldStatus.drawers),
        shelves: mergeFieldStatus(base.fieldStatus.shelves, next.fieldStatus.shelves),
        doors: mergeFieldStatus(base.fieldStatus.doors, next.fieldStatus.doors),
        material: mergeFieldStatus(base.fieldStatus.material, next.fieldStatus.material),
      },
      warnings: mergedWarnings,
    };

    // Preserve generated/verified status if already built; otherwise re-evaluate review status
    if (base.status !== "generated" && base.status !== "verified") {
      merged.status = deriveInitialCabinetStatus(merged);
    }
    result[matchIdx] = merged;
  }

  return result;
}

export function deriveInitialCabinetStatus(item: DrawingExtractedCabinet): DrawingCabinetStatus {
  const missingDim = item.widthMm == null || item.heightMm == null || item.depthMm == null;
  const hasConflict =
    item.fieldStatus.widthMm === "conflicting" ||
    item.fieldStatus.heightMm === "conflicting" ||
    item.fieldStatus.depthMm === "conflicting" ||
    item.fieldStatus.unit === "conflicting";
  const hasAmbiguous = !!item.unitAmbiguous;
  if (missingDim || hasConflict || hasAmbiguous || item.warnings.length > 0 || item.confidence < 0.72) {
    return "needs-review";
  }
  return "detected";
}

export function canGenerateCabinet(item: DrawingExtractedCabinet): { ok: boolean; reason?: string } {
  if (item.widthMm == null || item.widthMm < 40) return { ok: false, reason: "Width (mm) is missing or invalid." };
  if (item.heightMm == null || item.heightMm < 40) return { ok: false, reason: "Height (mm) is missing or invalid." };
  if (item.depthMm == null || item.depthMm < 40) return { ok: false, reason: "Depth (mm) is missing or invalid." };
  return { ok: true };
}

/* ================= 5. Normalization of Server AI Output ================= */

export interface RawAiCabinetPayload {
  drawingId?: string;
  name?: string;
  originalLabel?: string;
  cabinetType?: string;
  width?: number | null;
  height?: number | null;
  depth?: number | null;
  unit?: string;
  qty?: number;
  wallLabel?: string;
  orderIndex?: number;
  gapBeforeMm?: number | null;
  elevationMm?: number | null;
  isUpper?: boolean;
  hasToeKick?: boolean;
  toeKickHeightMm?: number | null;
  drawerCount?: number;
  drawerHeightsMm?: number[];
  shelfCount?: number;
  fixedShelfCount?: number;
  shelfPositionsMm?: number[];
  dividerCount?: number;
  doorKind?: string;
  doorSwing?: string;
  applianceNote?: string;
  materialName?: string;
  thicknessMm?: number | null;
  confidence?: number;
  warnings?: string[];
  notes?: string;
  box?: { x?: number; y?: number; w?: number; h?: number };
}

export interface RawAiChainPayload {
  wallLabel?: string;
  label?: string;
  overallWidth?: number | null;
  unit?: string;
  fillerWidths?: number[];
  gapWidths?: number[];
  cabinetDrawingIds?: string[];
  note?: string;
}

const VALID_CAB_TYPES = new Set<CabinetType>([
  "custom",
  "base",
  "wall",
  "tall",
  "cornerBase",
  "cornerWall",
  "baseDoorFixed",
  "doorBase",
  "sinkBase",
  "cooktopBase",
  "openWall",
  "fridgeHousing",
  "L",
  "C",
]);

const VALID_DOOR_KINDS = new Set<DrawingDoorKind>([
  "none",
  "single",
  "double",
  "sliding",
  "glass",
  "lift-up",
]);

function clamp01(v: number | undefined, fallback: number): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(1, v));
}

function normalizeUnit(u: string | undefined): "mm" | "cm" | "m" | "unknown" {
  const s = (u ?? "").trim().toLowerCase();
  if (s === "mm" || s === "millimeter" || s === "millimeters" || s.includes("מ\"מ") || s.includes("ملم")) return "mm";
  if (s === "cm" || s === "centimeter" || s === "centimeters" || s.includes("ס\"מ") || s.includes("سم")) return "cm";
  if (s === "m" || s === "meter" || s === "meters") return "m";
  return "unknown";
}

function normalizeBox(box?: { x?: number; y?: number; w?: number; h?: number }, fallbackIdx = 0): DrawingBoundingBox {
  if (box && Number.isFinite(box.x) && Number.isFinite(box.y) && Number.isFinite(box.w) && Number.isFinite(box.h)) {
    const x = clamp01(box.x, 0.05);
    const y = clamp01(box.y, 0.15);
    const w = Math.max(0.03, Math.min(1 - x, clamp01(box.w, 0.12)));
    const h = Math.max(0.04, Math.min(1 - y, clamp01(box.h, 0.25)));
    return { x, y, w, h };
  }
  const x = Math.min(0.82, 0.06 + (fallbackIdx % 6) * 0.14);
  return { x, y: 0.25, w: 0.12, h: 0.35 };
}

export function normalizeAiAnalysisResult(args: {
  pageId: string;
  pageIndex: number;
  viewKind: DrawingViewKind;
  defaultWallLabel: string;
  detectedUnit?: string;
  rawCabinets: RawAiCabinetPayload[];
  rawChains: RawAiChainPayload[];
}): { cabinets: DrawingExtractedCabinet[]; chains: DrawingDimensionChain[] } {
  const pageUnit = normalizeUnit(args.detectedUnit);
  const idMap = new Map<string, string>();

  const cabinets: DrawingExtractedCabinet[] = args.rawCabinets.map((raw, idx) => {
    const itemId = uid();
    const rawDrawingId = (raw.drawingId?.trim() || `C${String(idx + 1).padStart(2, "0")}`).toUpperCase();
    idMap.set(rawDrawingId, itemId);

    const unit = normalizeUnit(raw.unit) !== "unknown" ? normalizeUnit(raw.unit) : pageUnit;
    const wConv = convertMeasurementToMm(raw.width, unit, "width");
    const hConv = convertMeasurementToMm(raw.height, unit, "height");
    const dConv = convertMeasurementToMm(raw.depth, unit, "depth");

    const origText = raw.originalLabel?.trim() || undefined;
    const translatedName = translateDrawingTextToEnglish(raw.name || raw.originalLabel || "");
    const rawType = raw.cabinetType as CabinetType | undefined;
    const isUpper = Boolean(raw.isUpper || rawType === "wall" || rawType === "openWall" || rawType === "cornerWall");
    const cabType: CabinetType =
      rawType && VALID_CAB_TYPES.has(rawType)
        ? rawType
        : inferCabinetTypeFromText(`${translatedName} ${raw.applianceNote ?? ""}`, isUpper, hConv.mm);

    const doorKindRaw = (raw.doorKind ?? "none").toLowerCase() as DrawingDoorKind;
    const doorKind: DrawingDoorKind = VALID_DOOR_KINDS.has(doorKindRaw) ? doorKindRaw : "none";
    const warnings = [
      ...(raw.warnings ?? []).map((w) => translateDrawingTextToEnglish(w)),
      ...[wConv.warning, hConv.warning, dConv.warning].filter((w): w is string => !!w),
    ];

    if (wConv.mm == null) warnings.push("Width not detected on drawing — enter manually.");
    if (hConv.mm == null) warnings.push("Height not detected on drawing — enter manually.");
    if (dConv.mm == null) warnings.push("Depth not shown on this view — enter or approve project default.");

    const confidence = clamp01(raw.confidence, 0.5);
    const hasToeKick =
      raw.hasToeKick !== undefined ? Boolean(raw.hasToeKick) : TYPE_META[cabType].kick && !isUpper;
    const kickConv =
      raw.toeKickHeightMm != null ? convertMeasurementToMm(raw.toeKickHeightMm, unit, "height") : null;

    const unitAmbiguous = wConv.ambiguous || hConv.ambiguous || dConv.ambiguous;

    const drawerHeightsMm = Array.isArray(raw.drawerHeightsMm)
      ? raw.drawerHeightsMm
          .map((v) => convertMeasurementToMm(v, unit, "height").mm)
          .filter((v): v is number => v != null && v > 0)
      : undefined;

    const shelfPositionsMm = Array.isArray(raw.shelfPositionsMm)
      ? raw.shelfPositionsMm
          .map((v) => convertMeasurementToMm(v, unit, "height").mm)
          .filter((v): v is number => v != null && v > 0)
      : undefined;

    const sourceRef: DrawingSourceRef = {
      pageId: args.pageId,
      pageIndex: args.pageIndex,
      viewKind: args.viewKind,
      wallLabel: (raw.wallLabel?.trim() || args.defaultWallLabel || "Wall A").trim(),
      box: normalizeBox(raw.box, idx),
      originalText: origText,
    };

    const item: DrawingExtractedCabinet = {
      id: itemId,
      drawingId: rawDrawingId,
      name: translatedName || `${TYPE_META[cabType].label} ${rawDrawingId}`,
      originalLabel: origText,
      cabinetType: cabType,
      widthMm: wConv.mm,
      heightMm: hConv.mm,
      depthMm: dConv.mm,
      sourceUnit: unit,
      unitAmbiguous,
      qty: Math.max(1, Math.round(raw.qty ?? 1)),
      wallLabel: sourceRef.wallLabel,
      orderIndex: Number.isFinite(raw.orderIndex) ? Number(raw.orderIndex) : idx,
      gapBeforeMm:
        raw.gapBeforeMm != null && Number.isFinite(raw.gapBeforeMm) && raw.gapBeforeMm >= 0
          ? Math.round(convertMeasurementToMm(raw.gapBeforeMm, unit, "width").mm ?? raw.gapBeforeMm)
          : 0,
      elevationMm:
        raw.elevationMm != null && Number.isFinite(raw.elevationMm)
          ? Math.round(convertMeasurementToMm(raw.elevationMm, unit, "height").mm ?? raw.elevationMm)
          : isUpper
            ? 1420
            : 0,
      isUpper,
      hasToeKick,
      toeKickHeightMm: kickConv?.mm ?? (hasToeKick ? null : 0),
      drawerCount: Math.max(0, Math.round(raw.drawerCount ?? 0)),
      drawerHeightsMm: drawerHeightsMm && drawerHeightsMm.length > 0 ? drawerHeightsMm : undefined,
      shelfCount: Math.max(0, Math.round(raw.shelfCount ?? 0)),
      fixedShelfCount: Math.max(0, Math.round(raw.fixedShelfCount ?? 0)),
      shelfPositionsMm: shelfPositionsMm && shelfPositionsMm.length > 0 ? shelfPositionsMm : undefined,
      dividerCount: Math.max(0, Math.round(raw.dividerCount ?? 0)),
      doorKind,
      doorSwing: raw.doorSwing === "right" ? "right" : "left",
      applianceNote: raw.applianceNote ? translateDrawingTextToEnglish(raw.applianceNote) : undefined,
      materialName: raw.materialName ? translateDrawingTextToEnglish(raw.materialName) : undefined,
      thicknessMm:
        raw.thicknessMm != null && Number.isFinite(raw.thicknessMm) && raw.thicknessMm > 0
          ? Math.round(raw.thicknessMm * 10) / 10
          : null,
      confidence,
      fieldStatus: {
        type: rawType ? "confirmed" : "inferred",
        widthMm: wConv.status,
        heightMm: hConv.status,
        depthMm: dConv.status,
        drawers: (raw.drawerCount ?? 0) > 0 ? "confirmed" : "inferred",
        shelves: (raw.shelfCount ?? 0) > 0 ? "confirmed" : "inferred",
        doors: doorKind !== "none" ? "confirmed" : "inferred",
        material: raw.materialName ? "confirmed" : "missing",
        unit: unitAmbiguous ? "inferred" : unit === "unknown" ? "missing" : "confirmed",
      },
      warnings: Array.from(new Set(warnings)),
      notes: raw.notes ? translateDrawingTextToEnglish(raw.notes) : undefined,
      sourceRefs: [sourceRef],
      status: "detected",
      selected: true,
      generatedCabinetId: null,
      verifiedAt: null,
      errorMessage: null,
    };

    item.status = deriveInitialCabinetStatus(item);
    return item;
  });

  const chains: DrawingDimensionChain[] = args.rawChains.map((raw, idx) => {
    const unit = normalizeUnit(raw.unit) !== "unknown" ? normalizeUnit(raw.unit) : pageUnit;
    const overall = convertMeasurementToMm(raw.overallWidth, unit, "width").mm;
    const linkedIds = (raw.cabinetDrawingIds ?? [])
      .map((did) => idMap.get(did.trim().toUpperCase()))
      .filter((id): id is string => !!id);
    const fillerWidthsMm = (raw.fillerWidths ?? [])
      .map((v) => convertMeasurementToMm(v, unit, "width").mm)
      .filter((v): v is number => v != null && v > 0);
    const gapWidthsMm = (raw.gapWidths ?? [])
      .map((v) => convertMeasurementToMm(v, unit, "width").mm)
      .filter((v): v is number => v != null && v > 0);

    return {
      id: uid(),
      pageId: args.pageId,
      wallLabel: (raw.wallLabel?.trim() || args.defaultWallLabel || "Wall A").trim(),
      label: translateDrawingTextToEnglish(raw.label || `Dimension Chain ${idx + 1}`),
      overallWidthMm: overall,
      computedSumMm: 0,
      deltaMm: null,
      fillerWidthsMm,
      gapWidthsMm,
      unitDetected: unit,
      status: "incomplete",
      note: raw.note ? translateDrawingTextToEnglish(raw.note) : undefined,
      cabinetIds: linkedIds,
    };
  });

  return {
    cabinets,
    chains: validateDimensionChains(chains, cabinets),
  };
}

/* ================= 6. Parametric Cabinet Generation (Uses makeCabinet) ================= */

function buildDoorSpec(item: DrawingExtractedCabinet, settings: Settings): DoorSpec | null {
  switch (item.doorKind) {
    case "none":
      return null;
    case "single":
      return mkDoor("single", {
        swing: item.doorSwing,
        material: "mdf",
        mdfThk: settings.mdfThk,
      });
    case "double":
      return mkDoor("double", {
        swing: item.doorSwing,
        material: "mdf",
        mdfThk: settings.mdfThk,
      });
    case "sliding":
      return mkDoor("sliding", {
        material: "mdf",
        mdfThk: settings.mdfThk,
      });
    case "glass":
      return mkDoor("double", {
        material: "glass",
        mdfThk: settings.mdfThk,
        blackFrameGlass: {
          enabled: true,
          frameWidthMm: 32,
          glassTint: "#1e293b",
          glassOpacity: 0.34,
        },
      });
    case "lift-up":
      return mkDoor("single", {
        style: "overlay",
        swing: "left",
        material: "mdf",
        mdfThk: settings.mdfThk,
        handlePos: "bottom",
      });
  }
}

function buildRowsFromDrawingItem(
  item: DrawingExtractedCabinet,
  bodyH: number,
  settings: Settings,
): RowSpec[] {
  const safeH = Math.max(80, Math.round(bodyH));
  const door = buildDoorSpec(item, settings);

  // Determine shelf spec (preserve explicit manual positions from drawing when provided)
  const validShelfPositions = (item.shelfPositionsMm ?? [])
    .filter((pos) => Number.isFinite(pos) && pos > 20 && pos < safeH - 20)
    .sort((a, b) => a - b);
  const shelfCount = Math.max(item.shelfCount, validShelfPositions.length);
  const useManualShelves = validShelfPositions.length > 0 && validShelfPositions.length === shelfCount;
  const fixedShelf = (item.fixedShelfCount ?? 0) > 0;

  // Build drawers when specified
  const drawerCount = Math.max(0, Math.round(item.drawerCount));
  const buildDrawers = (count: number, zoneH: number) => {
    if (count <= 0) return [];
    const explicitHeights = (item.drawerHeightsMm ?? []).filter((v) => Number.isFinite(v) && v >= 50);
    if (explicitHeights.length === count) {
      return explicitHeights.map((fh) => mkDrawer(Math.round(fh), { frontMdf: false }));
    }
    const baseEach = Math.floor(zoneH / count);
    return Array.from({ length: count }, (_, i) =>
      mkDrawer(i === count - 1 ? zoneH - baseEach * (count - 1) : baseEach, { frontMdf: false }),
    );
  };

  // Vertical dividers -> split column into sub-compartments (preserving shelves inside each compartment)
  const dividerCount = Math.max(0, Math.round(item.dividerCount));
  if (dividerCount > 0 && drawerCount === 0) {
    const colCount = dividerCount + 1;
    const cols: ColumnSpec[] = Array.from({ length: colCount }, () =>
      mkColumn({
        shelves: shelfCount,
        fixed: fixedShelf,
        shelfMode: useManualShelves ? "manual" : "auto",
        ...(useManualShelves ? { shelfPositions: [...validShelfPositions] } : {}),
        door: door ? { ...door } : null,
      }),
    );
    return [{ id: uid(), h: safeH, columns: cols }];
  }

  // Tall / oven / pantry cabinet with both drawers AND shelves or appliance opening
  if (drawerCount > 0 && shelfCount > 0) {
    const drawerZoneH = Math.min(Math.round(safeH * 0.45), Math.max(drawerCount * 160, 240));
    const upperZoneH = Math.max(120, safeH - drawerZoneH);
    return [
      {
        id: uid(),
        h: drawerZoneH,
        columns: [
          mkColumn({
            drawers: buildDrawers(drawerCount, drawerZoneH),
          }),
        ],
      },
      {
        id: uid(),
        h: upperZoneH,
        columns: [
          mkColumn({
            shelves: shelfCount,
            fixed: fixedShelf,
            shelfMode: useManualShelves ? "manual" : "auto",
            ...(useManualShelves
              ? {
                  shelfPositions: validShelfPositions
                    .filter((p) => p < upperZoneH - 20)
                    .map((p) => Math.round(p)),
                }
              : {}),
            door,
          }),
        ],
      },
    ];
  }

  // Drawer-only cabinet
  if (drawerCount > 0) {
    return [
      {
        id: uid(),
        h: safeH,
        columns: [
          mkColumn({
            drawers: buildDrawers(drawerCount, safeH),
          }),
        ],
      },
    ];
  }

  // Standard shelf / door / open cabinet
  return [
    {
      id: uid(),
      h: safeH,
      columns: [
        mkColumn({
          shelves: shelfCount,
          fixed: fixedShelf,
          shelfMode: useManualShelves ? "manual" : "auto",
          ...(useManualShelves ? { shelfPositions: [...validShelfPositions] } : {}),
          door,
        }),
      ],
    },
  ];
}

/**
 * Generates (or updates in-place if already generated from the same importId + drawingCabId)
 * a real editable parametric Cabinet using the application's native makeCabinet engine.
 */
export function generateCabinetFromDrawingItem(
  item: DrawingExtractedCabinet,
  importId: string,
  settings: Settings = DEFAULT_SETTINGS,
  existingCabinets: Cabinet[] = [],
): { cabinet: Cabinet; replacedId: string | null } {
  const ready = canGenerateCabinet(item);
  if (!ready.ok) {
    throw new Error(ready.reason || "Cabinet dimensions are incomplete.");
  }

  const width = Math.round(item.widthMm!);
  const height = Math.round(item.heightMm!);
  const depth = Math.round(item.depthMm!);
  const allowKick = TYPE_META[item.cabinetType].kick && !item.isUpper;
  const hasToeKick = allowKick && item.hasToeKick;
  const kickHeight = hasToeKick ? (item.toeKickHeightMm ?? settings.kickHeight) : 0;

  const displayName = item.name.toUpperCase().includes(item.drawingId.toUpperCase())
    ? item.name
    : `${item.drawingId} ${item.name}`.trim();

  const fresh = makeCabinet(item.cabinetType, width, height, depth, displayName, settings, {
    hasToeKick,
    kickHeight,
  });

  const bodyH = Math.max(80, height - (hasToeKick ? kickHeight : 0));
  const extraNotes: string[] = [];
  if (item.doorKind === "lift-up") extraNotes.push("Lift-up door (flap hardware)");
  if (item.applianceNote) extraNotes.push(`Appliance: ${item.applianceNote}`);
  if (item.originalLabel && hasNonLatinScript(item.originalLabel)) {
    extraNotes.push(`Source label: ${item.originalLabel}`);
  }
  if (item.notes) extraNotes.push(item.notes);

  // Deduplication check: update existing cabinet if it came from the same importId + drawingCabId
  const existing = existingCabinets.find(
    (c) =>
      (item.generatedCabinetId && c.id === item.generatedCabinetId) ||
      (c.drawingRef && c.drawingRef.importId === importId && c.drawingRef.drawingCabId === item.id),
  );

  const cabinet: Cabinet = {
    ...fresh,
    id: existing?.id ?? fresh.id,
    qty: Math.max(1, item.qty),
    matId: item.matId ?? existing?.matId ?? null,
    isKitchen: TYPE_META[item.cabinetType].kitchen,
    boxType:
      item.cabinetType === "sinkBase"
        ? "sink"
        : item.cabinetType === "wall" || item.cabinetType === "openWall"
          ? "top"
          : item.cabinetType === "base" || item.cabinetType === "doorBase" || item.cabinetType === "cooktopBase"
            ? "bottom"
            : undefined,
    rows: buildRowsFromDrawingItem(item, bodyH, settings),
    drawingRef: {
      importId,
      drawingCabId: item.id,
      pageIds: Array.from(new Set(item.sourceRefs.map((r) => r.pageId))),
      originalLabel: item.originalLabel,
      translatedNotes: extraNotes.length > 0 ? extraNotes.join(" · ") : undefined,
      generatedAt: Date.now(),
    },
  };

  return { cabinet, replacedId: existing?.id ?? null };
}

/* ================= 7. Assembly Run Builder (Integrates with AssemblyStudioTab) ================= */

function mapWallLabelToAssemblyWall(label: string, distinctWalls: string[]): AssemblyWallId {
  const s = label.trim().toLowerCase();
  if (/left|west|side\s*b|wall\s*b/.test(s)) return "left";
  if (/right|east|side\s*c|wall\s*c/.test(s)) return "right";
  const idx = distinctWalls.findIndex((w) => w.toLowerCase() === s);
  if (idx === 1) return "left";
  if (idx === 2) return "right";
  return "back";
}

/**
 * Builds or updates a CabinetRun so generated cabinets appear directly inside AssemblyStudioTab
 * with correct wall assignment, left-to-right order, upper/lower rows, and horizontal/vertical gaps.
 */
export function buildAssemblyRunFromDrawing(
  items: DrawingExtractedCabinet[],
  cabinets: Cabinet[],
  project: ProjectInfo,
  runName?: string,
): CabinetRun {
  const cabById = new Map(cabinets.map((c) => [c.id, c]));
  const eligible = items
    .filter((item) => item.generatedCabinetId && cabById.has(item.generatedCabinetId))
    .sort((a, b) => a.wallLabel.localeCompare(b.wallLabel) || a.orderIndex - b.orderIndex);

  if (eligible.length === 0) {
    throw new Error("Generate at least one cabinet before creating an assembly.");
  }

  const distinctWalls = Array.from(new Set(eligible.map((i) => i.wallLabel.trim() || "Wall A")));
  const wallNextCol = new Map<AssemblyWallId, number>();
  const gridCells: CabinetGridCell[] = [];
  const cabinetIds: string[] = [];
  const colGapsMm: Record<number, number> = {};
  const labelsByCabinetId: Record<string, string> = {};

  // Separate lower/tall (row 0) and upper (row 1) while aligning left-to-right per wall
  const byWall = new Map<AssemblyWallId, DrawingExtractedCabinet[]>();
  for (const item of eligible) {
    const wId = mapWallLabelToAssemblyWall(item.wallLabel, distinctWalls);
    const list = byWall.get(wId) ?? [];
    list.push(item);
    byWall.set(wId, list);
  }

  let maxLowerH = 720;
  let minUpperElev = 1420;
  let sawUpper = false;

  for (const [wall, wallItems] of byWall.entries()) {
    const lower = wallItems.filter((i) => !i.isUpper).sort((a, b) => a.orderIndex - b.orderIndex);
    const upper = wallItems.filter((i) => i.isUpper).sort((a, b) => a.orderIndex - b.orderIndex);

    lower.forEach((item, idx) => {
      const cabId = item.generatedCabinetId!;
      const cab = cabById.get(cabId)!;
      const col = wallNextCol.get(wall) ?? idx;
      wallNextCol.set(wall, Math.max(col + 1, idx + 1));
      if (item.cabinetType !== "tall" && item.cabinetType !== "fridgeHousing") {
        maxLowerH = Math.max(maxLowerH, cab.height);
      }
      if (idx > 0 && item.gapBeforeMm && item.gapBeforeMm > 0) {
        colGapsMm[col - 1] = item.gapBeforeMm;
      }
      gridCells.push({
        cabinetId: cabId,
        row: 0,
        col,
        rowSpan: item.cabinetType === "tall" || item.cabinetType === "fridgeHousing" ? 2 : 1,
        wall,
      });
      cabinetIds.push(cabId);
      labelsByCabinetId[cabId] = item.drawingId;
    });

    upper.forEach((item, idx) => {
      const cabId = item.generatedCabinetId!;
      sawUpper = true;
      if (item.elevationMm != null && item.elevationMm > 0) {
        minUpperElev = Math.min(minUpperElev, item.elevationMm);
      }
      // Align upper unit above matching lower column when available
      const col = Math.min(idx, Math.max(0, (wallNextCol.get(wall) ?? idx + 1) - 1));
      gridCells.push({
        cabinetId: cabId,
        row: 1,
        col,
        wall,
      });
      if (!cabinetIds.includes(cabId)) cabinetIds.push(cabId);
      labelsByCabinetId[cabId] = item.drawingId;
    });
  }

  const backsplashGap = sawUpper ? Math.max(0, Math.round(minUpperElev - maxLowerH)) : 0;
  const shape =
    byWall.size >= 3
      ? "u-shape"
      : byWall.has("left")
        ? "l-left"
        : byWall.has("right")
          ? "l-right"
          : "straight";

  const existingId = project.drawingImport?.lastAssemblyRunId;
  const existingRun = existingId
    ? (project.cabinetRuns ?? []).find((r) => r.id === existingId)
    : undefined;

  return {
    ...(existingRun ?? {}),
    id: existingRun?.id ?? uid(),
    name: runName?.trim() || existingRun?.name || "AI Drawing Kitchen Assembly",
    cabinetIds,
    gridCells,
    colGapMm: 0,
    colGapsMm,
    rowGapsMm: sawUpper ? { 1: backsplashGap } : {},
    columnAlign: "left",
    depthAlign: "back",
    shape,
    drawingStyle: "cad",
    labelsByCabinetId,
    drawingNotes: `Generated from AI Drawing Import (${eligible.length} cabinets).`,
  };
}

/* ================= 8. IndexedDB Persistence Helpers ================= */

const IMAGE_KEY_PREFIX = "ai-drawing-page-img:";

export function makeDrawingImageKey(importId: string, pageId: string): string {
  return `${IMAGE_KEY_PREFIX}${importId}:${pageId}`;
}

export async function saveDrawingPageImage(key: string, dataUrl: string): Promise<boolean> {
  return idbSet(key, dataUrl);
}

export async function loadDrawingPageImage(key: string): Promise<string | null> {
  return idbGet(key);
}

export async function deleteDrawingPageImage(key: string): Promise<boolean> {
  return idbRemove(key);
}

export function createEmptyDrawingImportState(): DrawingImportState {
  return {
    importId: `imp-${uid()}`,
    pages: [],
    cabinets: [],
    dimensionChains: [],
    lastRunAt: null,
    lastAssemblyRunId: null,
    activePageId: null,
    activeCabinetId: null,
  };
}

export function sanitizeDrawingImportState(raw: unknown): DrawingImportState | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Partial<DrawingImportState>;
  if (!obj.importId || typeof obj.importId !== "string") return undefined;
  return {
    importId: obj.importId,
    pages: Array.isArray(obj.pages) ? obj.pages : [],
    cabinets: Array.isArray(obj.cabinets) ? obj.cabinets : [],
    dimensionChains: Array.isArray(obj.dimensionChains) ? obj.dimensionChains : [],
    lastRunAt: typeof obj.lastRunAt === "number" ? obj.lastRunAt : null,
    lastAssemblyRunId: typeof obj.lastAssemblyRunId === "string" ? obj.lastAssemblyRunId : null,
    activePageId: typeof obj.activePageId === "string" ? obj.activePageId : null,
    activeCabinetId: typeof obj.activeCabinetId === "string" ? obj.activeCabinetId : null,
    approvedDefaultDepths: obj.approvedDefaultDepths,
  };
}

export function getDrawingImportCounters(items: DrawingExtractedCabinet[]) {
  return {
    total: items.length,
    approved: items.filter((c) => c.status === "approved" || c.status === "generated" || c.status === "verified").length,
    generated: items.filter((c) => c.status === "generated" || c.status === "verified").length,
    verified: items.filter((c) => c.status === "verified").length,
    needsReview: items.filter((c) => c.status === "needs-review" || c.status === "error").length,
    selected: items.filter((c) => c.selected).length,
  };
}
