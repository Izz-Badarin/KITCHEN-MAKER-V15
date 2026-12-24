import {
  isCuttablePart,
  type Cabinet,
  type OffcutStockItem,
  type Part,
  type RoomConfig,
  type Settings,
  type WallSegment,
} from "../types";
import { makeCabinet, mkColumn, mkDoor, uid } from "./defaults";
import { defaultRoomConfig } from "./polyboard";
import { createLShapeRoom, createRectangularRoom, createUShapeRoom, wallLength, wallUnitAndNormal } from "./roomPlanner";
import { resolveSheetCutParams, type NestGroup } from "./nesting";
import { bandLengthMm, canonicalPartId } from "./model";
import { renderPartMatrixSvg, resolveSheetMatLabel } from "./labelTemplate";

/* ============================================================================
   1. SHOP FLOOR PROGRESS, BULK ACTIONS, USB BARCODE SCAN & SHIFT CHECKLIST
   ============================================================================ */

export type ShopStage = "pending" | "cut" | "banded" | "drilled" | "assembled";
export const SHOP_STAGE_ORDER: ShopStage[] = ["pending", "cut", "banded", "drilled", "assembled"];

export interface ShopPartEntry {
  key: string;
  part: Part;
  index: number;
  stage: ShopStage;
  edges: string;
}

export interface ShopGroupRollup {
  id: string;
  label: string;
  total: number;
  cutOrBeyond: number;
  bandedOrBeyond: number;
  assembled: number;
  pctComplete: number;
}

export function stageRank(stage: ShopStage): number {
  return SHOP_STAGE_ORDER.indexOf(stage);
}

export function nextShopStage(stage: ShopStage): ShopStage {
  const idx = SHOP_STAGE_ORDER.indexOf(stage);
  return SHOP_STAGE_ORDER[(idx + 1) % SHOP_STAGE_ORDER.length];
}

export function applyBulkStage(
  stageMap: Record<string, ShopStage>,
  keys: string[],
  targetStage: ShopStage,
): { next: Record<string, ShopStage>; prev: Record<string, ShopStage>; changedCount: number } {
  const prev = { ...stageMap };
  const next = { ...stageMap };
  let changedCount = 0;
  for (const k of keys) {
    if ((next[k] ?? "pending") !== targetStage) {
      next[k] = targetStage;
      changedCount++;
    }
  }
  return { next, prev, changedCount };
}

export function computeCabinetShopRollups(entries: ShopPartEntry[], cabinets: Cabinet[]): ShopGroupRollup[] {
  return cabinets.map((c) => {
    const items = entries.filter((e) => (e.part.cabId ? e.part.cabId === c.id : e.part.cabName === c.name));
    const total = items.length;
    const cutOrBeyond = items.filter((e) => stageRank(e.stage) >= 1).length;
    const bandedOrBeyond = items.filter((e) => stageRank(e.stage) >= 2).length;
    const assembled = items.filter((e) => e.stage === "assembled").length;
    return {
      id: c.id,
      label: c.name,
      total,
      cutOrBeyond,
      bandedOrBeyond,
      assembled,
      pctComplete: total > 0 ? Math.round((assembled / total) * 100) : 0,
    };
  });
}

export interface SheetShopRollup {
  sheetKey: string;
  label: string;
  material: string;
  thickness: number;
  totalParts: number;
  cutOrBeyond: number;
  pctCut: number;
  pendingCount: number;
  partKeys: string[];
}

/** Group shop-floor tracking progress by nested sheet so operators can mark finished sheets cut in one click. */
export function computeSheetShopRollups(
  groups: NestGroup[],
  entries: ShopPartEntry[],
): SheetShopRollup[] {
  const entryByKey = new Map<string, ShopPartEntry>();
  for (const e of entries) entryByKey.set(e.key, e);

  const rollups: SheetShopRollup[] = [];
  for (const grp of groups) {
    for (const sheet of grp.sheets) {
      if (!sheet.placed.length) continue;
      const keySet = new Set<string>();
      for (const pl of sheet.placed) {
        const k = canonicalPartId(pl.part);
        if (k && entryByKey.has(k)) keySet.add(k);
      }
      const partKeys = [...keySet];
      if (!partKeys.length) continue;
      let cutOrBeyond = 0;
      let pendingCount = 0;
      for (const k of partKeys) {
        const st = entryByKey.get(k)?.stage ?? "pending";
        if (stageRank(st) >= 1) cutOrBeyond++;
        if (st === "pending") pendingCount++;
      }
      const totalParts = partKeys.length;
      const matName = grp.material === "mdf" ? "MDF" : grp.material === "back" ? "Back" : "Plywood";
      rollups.push({
        sheetKey: `${grp.key}#${sheet.index}`,
        label: `${matName} ${grp.thickness}mm · Sheet ${sheet.index + 1}`,
        material: grp.material,
        thickness: grp.thickness,
        totalParts,
        cutOrBeyond,
        pctCut: totalParts > 0 ? Math.round((cutOrBeyond / totalParts) * 100) : 0,
        pendingCount,
        partKeys,
      });
    }
  }
  return rollups;
}

/** Promote ONLY "pending" (Queued) parts on a sheet to "cut", never downgrading banded/drilled/assembled parts. */
export function markSheetPendingCut(
  stageMap: Record<string, ShopStage>,
  partKeys: string[],
): { next: Record<string, ShopStage>; prev: Record<string, ShopStage>; changedCount: number } {
  const prev = { ...stageMap };
  const next = { ...stageMap };
  let changedCount = 0;
  for (const k of partKeys) {
    if ((next[k] ?? "pending") === "pending") {
      next[k] = "cut";
      changedCount++;
    }
  }
  return { next, prev, changedCount };
}

/** Match a USB keyboard-wedge QR/barcode scan payload or shorthand (#12, P12, part name) to a part. */
export function matchScannedPartEntry(entries: ShopPartEntry[], rawScan: string): ShopPartEntry | null {
  const q = rawScan.trim();
  if (!q) return null;
  const upper = q.toUpperCase();

  // Exact QR format: PRJ|CabName|P12|600x400
  if (q.includes("|")) {
    const segs = q.split("|").map((s) => s.trim());
    const pToken = segs.find((s) => /^P\d+$/i.test(s));
    const cabToken = segs[1]?.toLowerCase() ?? "";
    if (pToken) {
      const num = Number(pToken.slice(1));
      const exact = entries.find(
        (e) =>
          (e.part.partNumber === num || e.index === num) &&
          (!cabToken || e.part.cabName.toLowerCase() === cabToken),
      );
      if (exact) return exact;
    }
  }

  // Shorthand part number: "#12" or "P12" or "12"
  const numMatch = upper.match(/^(?:#|P)?(\d+)$/);
  if (numMatch) {
    const num = Number(numMatch[1]);
    const byNum = entries.find((e) => e.part.partNumber === num || e.index === num);
    if (byNum) return byNum;
  }

  // Exact key match
  const byKey = entries.find((e) => e.key.toUpperCase() === upper);
  if (byKey) return byKey;

  // Unique name substring match
  const lower = q.toLowerCase();
  const matches = entries.filter((e) => `${e.part.cabName} ${e.part.name}`.toLowerCase().includes(lower));
  return matches.length === 1 ? matches[0] : null;
}

export function shiftChecklistHtml(projectName: string, entries: ShopPartEntry[]): string {
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const rows = entries
    .map((e) => {
      const r = stageRank(e.stage);
      const box = (done: boolean) => (done ? "☑" : "☐");
      return `<tr>
        <td class="mono">#${e.part.partNumber ?? e.index}</td>
        <td><strong>${esc(e.part.cabName)}</strong> — ${esc(e.part.name)}</td>
        <td class="mono">${Math.round(e.part.w)}×${Math.round(e.part.h)}×${e.part.thickness}</td>
        <td class="mono">${e.part.qty}</td>
        <td class="mono">${esc(e.edges || "—")}</td>
        <td class="chk">${box(r >= 1)}</td>
        <td class="chk">${box(r >= 2)}</td>
        <td class="chk">${box(r >= 3)}</td>
        <td class="chk">${box(r >= 4)}</td>
      </tr>`;
    })
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Shift Checklist — ${esc(projectName)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 20px; }
    h1 { font-size: 18px; margin: 0 0 4px; }
    .meta { font-size: 11px; color: #475569; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; }
    .mono { font-family: ui-monospace, monospace; white-space: nowrap; }
    .chk { text-align: center; font-size: 14px; }
    @media print { body { margin: 10px; } }
  </style></head><body>
  <h1>Workshop Shift Checklist</h1>
  <div class="meta">${esc(projectName || "Untitled Project")} · ${entries.length} parts · Generated ${new Date().toLocaleDateString()}</div>
  <table><thead><tr><th>#</th><th>Cabinet / Part</th><th>Size (mm)</th><th>Qty</th><th>Band</th><th>Cut</th><th>Band</th><th>Drill</th><th>Asm</th></tr></thead><tbody>${rows}</tbody></table>
  </body></html>`;
}

/* ============================================================================
   2. ENHANCED CLIENT QUOTE CALCULATOR (LABOR, CNC, DISCOUNT, VAT, PRIVACY)
   ============================================================================ */

export type QuoteLanguage = "en" | "ar" | "both";

export interface QuotePricingInput {
  materialCost: number;
  markupPct: number;
  laborHours: number;
  laborRate: number;
  cncHours: number;
  cncRate: number;
  deliveryFee: number;
  installFee: number;
  discountPct: number;
  vatPct: number;
}

export interface QuotePricingBreakdown {
  materialCost: number;
  laborCost: number;
  cncCost: number;
  internalCostTotal: number;
  markupAmount: number;
  subtotalBeforeExtras: number;
  extrasTotal: number;
  grossBeforeDiscount: number;
  discountAmount: number;
  taxableSubtotal: number;
  vatAmount: number;
  grandTotal: number;
  grossProfit: number;
  marginPct: number;
}

export function computeQuotePricing(input: QuotePricingInput): QuotePricingBreakdown {
  const safe = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);
  const materialCost = safe(input.materialCost);
  const laborCost = safe(input.laborHours) * safe(input.laborRate);
  const cncCost = safe(input.cncHours) * safe(input.cncRate);
  const internalCostTotal = materialCost + laborCost + cncCost;
  const markupPct = safe(input.markupPct);
  const markupAmount = internalCostTotal * (markupPct / 100);
  const subtotalBeforeExtras = internalCostTotal + markupAmount;
  const extrasTotal = safe(input.deliveryFee) + safe(input.installFee);
  const grossBeforeDiscount = subtotalBeforeExtras + extrasTotal;
  const discountPct = Math.min(100, safe(input.discountPct));
  const discountAmount = grossBeforeDiscount * (discountPct / 100);
  const taxableSubtotal = Math.max(0, grossBeforeDiscount - discountAmount);
  const vatPct = Math.min(100, safe(input.vatPct));
  const vatAmount = taxableSubtotal * (vatPct / 100);
  const grandTotal = taxableSubtotal + vatAmount;
  const revenueExVat = taxableSubtotal - extrasTotal;
  const grossProfit = revenueExVat - internalCostTotal;
  const marginPct = revenueExVat > 0 ? (grossProfit / revenueExVat) * 100 : 0;

  return {
    materialCost,
    laborCost,
    cncCost,
    internalCostTotal,
    markupAmount,
    subtotalBeforeExtras,
    extrasTotal,
    grossBeforeDiscount,
    discountAmount,
    taxableSubtotal,
    vatAmount,
    grandTotal,
    grossProfit,
    marginPct,
  };
}

export function clientQuoteExtendedHtml(opts: {
  projectName: string;
  customerName: string;
  currency: string;
  language: QuoteLanguage;
  showInternalBreakdown: boolean;
  validDays: number;
  notes: string;
  cabinets: Cabinet[];
  pricing: QuotePricingBreakdown;
  vatPct: number;
  discountPct: number;
}): string {
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const fmt = (n: number) => `${opts.currency} ${n.toFixed(2)}`;
  const isAr = opts.language === "ar";
  const isBoth = opts.language === "both";
  const L = (en: string, ar: string) => (isAr ? ar : isBoth ? `${en} / ${ar}` : en);

  const cabRows = opts.cabinets
    .map(
      (c) => `<tr>
        <td>${esc(c.name)}</td>
        <td class="mono">${c.width} × ${c.height} × ${c.depth} mm</td>
        <td class="mono" style="text-align:right">${c.qty ?? 1}</td>
      </tr>`,
    )
    .join("");

  const internalSection = opts.showInternalBreakdown
    ? `<tr class="sub"><td>${L("Materials & Hardware", "المواد والإكسسوارات")}</td><td class="mono right">${fmt(opts.pricing.materialCost)}</td></tr>
       <tr class="sub"><td>${L("Workshop Labor", "أجور العمل")}</td><td class="mono right">${fmt(opts.pricing.laborCost)}</td></tr>
       <tr class="sub"><td>${L("CNC Machining", "تشغيل السي إن سي")}</td><td class="mono right">${fmt(opts.pricing.cncCost)}</td></tr>
       <tr class="sub"><td>${L("Gross Profit", "الربح الإجمالي")} (${opts.pricing.marginPct.toFixed(1)}%)</td><td class="mono right">${fmt(opts.pricing.grossProfit)}</td></tr>`
    : `<tr><td>${L("Custom Cabinetry & Fabrication", "تصنيع وتجهيز الخزائن حسب الطلب")}</td><td class="mono right">${fmt(opts.pricing.subtotalBeforeExtras)}</td></tr>`;

  return `<!doctype html><html dir="${isAr ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${esc(L("Client Quote", "عرض سعر"))} — ${esc(opts.projectName)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; max-width: 820px; margin: 28px auto; padding: 0 20px; }
    h1 { font-size: 22px; margin: 0 0 4px; }
    .meta { font-size: 12px; color: #475569; margin-bottom: 18px; }
    table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 12.5px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 8px 6px; }
    th { text-align: ${isAr ? "right" : "left"}; background: #f8fafc; font-weight: 600; }
    .mono { font-family: ui-monospace, monospace; }
    .right { text-align: ${isAr ? "left" : "right"}; }
    .sub td { color: #475569; font-size: 11.5px; }
    .total td { font-size: 16px; font-weight: 700; border-top: 2px solid #0f172a; border-bottom: none; padding-top: 12px; }
    .notes { margin-top: 22px; padding: 12px; background: #f8fafc; border-radius: 6px; font-size: 12px; color: #334155; }
    @media print { body { margin: 12px auto; } }
  </style></head><body>
  <h1>${esc(L("Client Quotation", "عرض سعر للعميل"))}</h1>
  <div class="meta">
    ${esc(opts.projectName || "Project")} · ${esc(opts.customerName || L("Valued Client", "عميلنا الكريم"))} · ${L("Valid for", "صالح لمدة")} ${opts.validDays} ${L("days", "يوماً")} · ${new Date().toLocaleDateString()}
  </div>
  <table>
    <thead><tr><th>${L("Cabinet", "الخزانة")}</th><th>${L("Dimensions", "الأبعاد")}</th><th class="right">${L("Qty", "الكمية")}</th></tr></thead>
    <tbody>${cabRows}</tbody>
  </table>
  <table>
    <thead><tr><th>${L("Summary", "الملخص")}</th><th class="right">${L("Amount", "المبلغ")}</th></tr></thead>
    <tbody>
      ${internalSection}
      ${opts.pricing.extrasTotal > 0 ? `<tr><td>${L("Delivery & Installation", "التوصيل والتركيب")}</td><td class="mono right">${fmt(opts.pricing.extrasTotal)}</td></tr>` : ""}
      ${opts.pricing.discountAmount > 0 ? `<tr><td>${L("Discount", "خصم")} (${opts.discountPct}%)</td><td class="mono right">-${fmt(opts.pricing.discountAmount)}</td></tr>` : ""}
      ${opts.pricing.vatAmount > 0 ? `<tr><td>${L("VAT / Tax", "الضريبة")} (${opts.vatPct}%)</td><td class="mono right">${fmt(opts.pricing.vatAmount)}</td></tr>` : ""}
      <tr class="total"><td>${L("Total", "الإجمالي")}</td><td class="mono right">${fmt(opts.pricing.grandTotal)}</td></tr>
    </tbody>
  </table>
  ${opts.notes.trim() ? `<div class="notes"><strong>${L("Terms & Notes", "الشروط والملاحظات")}:</strong><br/>${esc(opts.notes)}</div>` : ""}
  </body></html>`;
}

export type QuoteRevisionStatus = "draft" | "sent" | "approved" | "declined";

export interface QuoteRevision {
  id: string;
  label: string;
  createdAtIso: string;
  status: QuoteRevisionStatus;
  currency: string;
  grandTotal: number;
  marginPct: number;
  snapshot: {
    markupPct: number;
    laborHours: number;
    laborRate: number;
    cncHours: number;
    cncRate: number;
    deliveryFee: number;
    installFee: number;
    discountPct: number;
    vatPct: number;
    validDays: number;
    language: QuoteLanguage;
    showInternal: boolean;
    notes: string;
  };
}

export function estimateCncHoursFromSeconds(totalSeconds: number): number {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return 0;
  return Math.max(0.1, Math.round((totalSeconds / 3600) * 10) / 10);
}

export function createQuoteRevision(opts: {
  existingCount: number;
  label?: string;
  status?: QuoteRevisionStatus;
  currency: string;
  pricing: QuotePricingBreakdown;
  snapshot: QuoteRevision["snapshot"];
}): QuoteRevision {
  const num = opts.existingCount + 1;
  return {
    id: `qrev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label: opts.label?.trim() || `Rev ${num}`,
    createdAtIso: new Date().toISOString(),
    status: opts.status ?? "draft",
    currency: opts.currency,
    grandTotal: Number(opts.pricing.grandTotal.toFixed(2)),
    marginPct: Number(opts.pricing.marginPct.toFixed(1)),
    snapshot: { ...opts.snapshot },
  };
}

/* ============================================================================
   3. SMART ROOM LAYOUT PRESETS & OPENING-AWARE WALL AUTO-FILL
   ============================================================================ */

export type RoomLayoutPresetId =
  | "wardrobe-wall"
  | "l-kitchen"
  | "u-kitchen"
  | "galley-kitchen"
  | "walk-in-closet";

export interface RoomLayoutPresetInfo {
  id: RoomLayoutPresetId;
  name: string;
  description: string;
  widthMm: number;
  depthMm: number;
  heightMm: number;
}

export const ROOM_LAYOUT_PRESETS: RoomLayoutPresetInfo[] = [
  { id: "wardrobe-wall", name: "Straight Wardrobe Wall", description: "3600×2400mm bedroom wall with 3 tall wardrobes", widthMm: 3600, depthMm: 2400, heightMm: 2600 },
  { id: "l-kitchen", name: "L-Shape Kitchen", description: "3600×3000mm L-layout with base & wall units", widthMm: 3600, depthMm: 3000, heightMm: 2600 },
  { id: "u-kitchen", name: "U-Shape Kitchen", description: "3600×3000mm wrap-around kitchen with work triangle", widthMm: 3600, depthMm: 3000, heightMm: 2600 },
  { id: "galley-kitchen", name: "Galley Kitchen", description: "3800×2200mm opposing parallel base runs", widthMm: 3800, depthMm: 2200, heightMm: 2600 },
  { id: "walk-in-closet", name: "Walk-In Closet", description: "3200×2400mm dual-wall dressing room", widthMm: 3200, depthMm: 2400, heightMm: 2600 },
];

export interface FreeWallSpan {
  startMm: number;
  endMm: number;
  lengthMm: number;
}

/** Subtract doors/windows and corner reserves from a wall to get usable cabinet spans. */
export function computeWallFreeSpans(
  room: RoomConfig,
  wallId: string,
  cornerReserveMm = 50,
  startReserveMm?: number,
  endReserveMm?: number,
): FreeWallSpan[] {
  const wall = room.walls.find((w) => w.id === wallId);
  if (!wall) return [];
  const totalLen = wallLength(wall);
  const minStart = Math.max(0, startReserveMm ?? cornerReserveMm);
  const maxEnd = Math.max(minStart, totalLen - Math.max(0, endReserveMm ?? cornerReserveMm));
  if (maxEnd <= minStart) return [];

  const blocked = (room.openings ?? [])
    .filter((op) => op.wallId === wallId)
    .map((op) => ({
      start: Math.max(minStart, op.offsetMm - 30),
      end: Math.min(maxEnd, op.offsetMm + op.widthMm + 30),
    }))
    .filter((b) => b.end > b.start)
    .sort((a, b) => a.start - b.start);

  const spans: FreeWallSpan[] = [];
  let cursor = minStart;
  for (const b of blocked) {
    if (b.start > cursor) {
      spans.push({ startMm: Math.round(cursor), endMm: Math.round(b.start), lengthMm: Math.round(b.start - cursor) });
    }
    cursor = Math.max(cursor, b.end);
  }
  if (cursor < maxEnd) {
    spans.push({ startMm: Math.round(cursor), endMm: Math.round(maxEnd), lengthMm: Math.round(maxEnd - cursor) });
  }
  return spans.filter((s) => s.lengthMm >= 250);
}

/** Generate snapped cabinets along a wall's free spans respecting doors, windows, and clearances. */
export function autoFillWallCabinets(opts: {
  room: RoomConfig;
  wall: WallSegment;
  settings: Settings;
  kind: "base" | "tall" | "wall";
  unitWidthMm?: number;
  cornerReserveMm?: number;
  startReserveMm?: number;
  endReserveMm?: number;
  namePrefix?: string;
  startIndex?: number;
}): Cabinet[] {
  const {
    room,
    wall,
    settings,
    kind,
    unitWidthMm = 600,
    cornerReserveMm = 50,
    startReserveMm,
    endReserveMm,
    namePrefix,
    startIndex = 1,
  } = opts;
  const spans = computeWallFreeSpans(room, wall.id, cornerReserveMm, startReserveMm, endReserveMm);
  if (!spans.length) return [];

  const { tx, ty, nx, ny } = wallUnitAndNormal(wall, room.walls);
  // Match Three.js room wall rotation (-atan2(dy, dx)) and roomPlanner.ts (front=+Z at 0°, +X at 90°, -Z at 180°, -X at 270°).
  const rotDeg = Math.round(((-Math.atan2(ty, tx) * 180) / Math.PI + 360) % 360) % 360;
  const swapped = Math.round(rotDeg / 90) % 2 !== 0;

  const cabH = kind === "tall" ? 2150 : kind === "wall" ? 720 : 850;
  const cabD = kind === "tall" ? 580 : kind === "wall" ? 340 : 580;
  const cabY = kind === "wall" ? 1450 : 0;
  const cabType = kind === "tall" ? "tall" : kind === "wall" ? "wall" : "base";
  const kick = kind === "wall" ? 0 : settings.kickHeight;
  const out: Cabinet[] = [];
  let seq = startIndex;

  for (const span of spans) {
    let offset = span.startMm;
    const remainingTotal = span.lengthMm;
    const fullCount = Math.floor(remainingTotal / unitWidthMm);
    const tail = remainingTotal - fullCount * unitWidthMm;
    const widths: number[] = [];
    for (let i = 0; i < fullCount; i++) widths.push(unitWidthMm);
    if (tail >= 300) widths.push(Math.round(tail));
    else if (widths.length > 0 && tail > 0) {
      widths[widths.length - 1] += Math.round(tail);
    }

    for (const w of widths) {
      const centerDist = offset + w / 2;
      const cx = wall.x1 + tx * centerDist + nx * (cabD / 2);
      const cz = wall.y1 + ty * centerDist + ny * (cabD / 2);
      const fpW = swapped ? cabD : w;
      const fpD = swapped ? w : cabD;
      const prefix = namePrefix ?? (kind === "tall" ? "Tall" : kind === "wall" ? "Wall" : "Base");
      const baseCab = makeCabinet(cabType, w, cabH, cabD, `${prefix} ${seq++}`, settings, {
        kickHeight: kick,
        hasToeKick: kick > 0,
      });
      const cab: Cabinet = {
        ...baseCab,
        matId: settings.defaultPlyId,
        rows: [
          {
            id: uid(),
            h: Math.max(120, cabH - kick),
            columns: [
              mkColumn({
                shelves: kind === "tall" ? 4 : kind === "wall" ? 2 : 1,
                door: mkDoor(w >= 650 ? "double" : "single", {
                  material: "mdf",
                  finish: settings.mdfFinish,
                  mdfThk: settings.mdfThk,
                }),
              }),
            ],
          },
        ],
        layout: { x: Math.round(cx - fpW / 2), y: cabY },
        plan: {
          x: Math.round(cx - fpW / 2),
          z: Math.round(cz - fpD / 2),
          rotDeg,
        },
      };
      out.push(cab);
      offset += w;
    }
  }
  return out;
}

/**
 * Corner-first multi-wall kitchen auto-fill for L-shape and U-shape rooms.
 * Places explicit corner base cabinets first, subtracts corner footprints from adjacent walls,
 * and packs remaining free spans along each wall facing strictly inward in 2D & 3D.
 */
export function autoFillMultiWallKitchen(opts: {
  room: RoomConfig;
  settings: Settings;
  layout: "l-kitchen" | "u-kitchen";
  includeWallCabinets?: boolean;
  cornerSizeMm?: number;
  unitWidthMm?: number;
}): { cabinets: Cabinet[]; cornerCount: number; wallRuns: string[] } {
  const {
    room,
    settings,
    layout,
    includeWallCabinets = true,
    cornerSizeMm = 900,
    unitWidthMm = 600,
  } = opts;
  const walls = room.walls;
  if (walls.length < 2) return { cabinets: [], cornerCount: 0, wallRuns: [] };

  const nearPt = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by) < 5;
  const north = walls[0]!;
  const right =
    walls.find((w) => w.id !== north.id && nearPt(w.x1, w.y1, north.x2, north.y2)) ??
    walls[1]!;
  const left =
    layout === "u-kitchen"
      ? walls.find((w) => w.id !== north.id && w.id !== right.id && nearPt(w.x2, w.y2, north.x1, north.y1)) ??
        walls[walls.length - 1]
      : undefined;

  const minWallLen = Math.min(
    wallLength(north),
    wallLength(right),
    left ? wallLength(left) : Number.POSITIVE_INFINITY,
  );
  const cornerSz = Math.round(Math.max(600, Math.min(cornerSizeMm, minWallLen * 0.45)));
  const kick = settings.kickHeight;
  const baseH = 850;
  const wallCabD = 340;
  const cabinets: Cabinet[] = [];
  const wallRuns: string[] = [];

  const mkCornerCab = (name: string, x: number, z: number, rotDeg: number): Cabinet => {
    const base = makeCabinet("base", cornerSz, baseH, cornerSz, name, settings, {
      kickHeight: kick,
      hasToeKick: kick > 0,
    });
    return {
      ...base,
      matId: settings.defaultPlyId,
      rows: [
        {
          id: uid(),
          h: Math.max(120, baseH - kick),
          columns: [
            mkColumn({
              shelves: 1,
              door: mkDoor("single", {
                material: "mdf",
                finish: settings.mdfFinish,
                mdfThk: settings.mdfThk,
              }),
            }),
          ],
        },
      ],
      layout: { x: Math.round(x), y: 0 },
      plan: { x: Math.round(x), z: Math.round(z), rotDeg },
    };
  };

  // Compute right corner (north.end meeting right.start) inward footprint
  const nVec = wallUnitAndNormal(north, walls);
  const rVec = wallUnitAndNormal(right, walls);
  const cornerRx = Math.min(north.x2, north.x2 + rVec.nx * cornerSz);
  const cornerRz = Math.min(north.y2, north.y2 + nVec.ny * cornerSz);
  const rightCornerRot = Math.round(((-Math.atan2(nVec.ty, nVec.tx) * 180) / Math.PI + 360) % 360) % 360;
  cabinets.push(mkCornerCab("Corner Base R", cornerRx, cornerRz, rightCornerRot));
  let cornerCount = 1;

  let leftStartReserve = 50;
  if (left && left.id !== north.id && left.id !== right.id) {
    const lVec = wallUnitAndNormal(left, walls);
    const cornerLx = Math.min(north.x1, north.x1 + lVec.nx * cornerSz);
    const cornerLz = Math.min(north.y1, north.y1 + nVec.ny * cornerSz);
    const leftCornerRot = Math.round(((-Math.atan2(lVec.ty, lVec.tx) * 180) / Math.PI + 360) % 360) % 360;
    cabinets.push(mkCornerCab("Corner Base L", cornerLx, cornerLz, leftCornerRot));
    cornerCount += 1;
    leftStartReserve = cornerSz;
  }

  // North wall base units (strictly clear of corner reserves)
  const northBases = autoFillWallCabinets({
    room,
    wall: north,
    settings,
    kind: "base",
    unitWidthMm,
    startReserveMm: leftStartReserve,
    endReserveMm: cornerSz,
    namePrefix: layout === "u-kitchen" ? "U-North" : "L-North",
    startIndex: 1,
  });
  cabinets.push(...northBases);
  wallRuns.push(north.label ?? north.id);

  // Right wall base units (starts after right corner)
  const rightBases = autoFillWallCabinets({
    room,
    wall: right,
    settings,
    kind: "base",
    unitWidthMm,
    startReserveMm: cornerSz,
    endReserveMm: 50,
    namePrefix: layout === "u-kitchen" ? "U-East" : "L-East",
    startIndex: 1,
  });
  cabinets.push(...rightBases);
  wallRuns.push(right.label ?? right.id);

  // Left wall base units (U-kitchen only, ends before left corner)
  if (left && left.id !== north.id && left.id !== right.id) {
    const leftBases = autoFillWallCabinets({
      room,
      wall: left,
      settings,
      kind: "base",
      unitWidthMm,
      startReserveMm: 50,
      endReserveMm: cornerSz,
      namePrefix: "U-West",
      startIndex: 1,
    });
    cabinets.push(...leftBases);
    wallRuns.push(left.label ?? left.id);
  }

  if (includeWallCabinets) {
    cabinets.push(
      ...autoFillWallCabinets({
        room,
        wall: north,
        settings,
        kind: "wall",
        unitWidthMm,
        startReserveMm: left ? wallCabD + 20 : 50,
        endReserveMm: wallCabD + 20,
        namePrefix: layout === "u-kitchen" ? "U-Wall-N" : "L-Wall-N",
        startIndex: 1,
      }),
    );
    cabinets.push(
      ...autoFillWallCabinets({
        room,
        wall: right,
        settings,
        kind: "wall",
        unitWidthMm,
        startReserveMm: wallCabD + 20,
        endReserveMm: 50,
        namePrefix: layout === "u-kitchen" ? "U-Wall-E" : "L-Wall-E",
        startIndex: 1,
      }),
    );
  }

  return { cabinets, cornerCount, wallRuns };
}

export function buildRoomLayoutPreset(
  presetId: RoomLayoutPresetId,
  settings: Settings,
): { room: RoomConfig; cabinets: Cabinet[] } {
  const baseRoom = defaultRoomConfig();
  if (presetId === "l-kitchen") {
    const room = createLShapeRoom(baseRoom, { width: 3600, depth: 3000, height: 2600 });
    const filled = autoFillMultiWallKitchen({ room, settings, layout: "l-kitchen", includeWallCabinets: true });
    return { room, cabinets: filled.cabinets };
  }
  if (presetId === "u-kitchen") {
    const room = createUShapeRoom(baseRoom, { width: 3600, depth: 3000, height: 2600 });
    const filled = autoFillMultiWallKitchen({ room, settings, layout: "u-kitchen", includeWallCabinets: true });
    return { room, cabinets: filled.cabinets };
  }
  if (presetId === "galley-kitchen") {
    const room = createRectangularRoom(baseRoom, { width: 3800, depth: 2200, height: 2600 });
    const top = room.walls[0];
    const bot = room.walls[2];
    const cabs: Cabinet[] = [];
    if (top) cabs.push(...autoFillWallCabinets({ room, wall: top, settings, kind: "base", unitWidthMm: 600, namePrefix: "G-North" }));
    if (bot) cabs.push(...autoFillWallCabinets({ room, wall: bot, settings, kind: "base", unitWidthMm: 600, namePrefix: "G-South", startIndex: cabs.length + 1 }));
    return { room, cabinets: cabs };
  }
  if (presetId === "walk-in-closet") {
    const room = createRectangularRoom(baseRoom, { width: 3200, depth: 2400, height: 2600 });
    const top = room.walls[0];
    const bot = room.walls[2];
    const cabs: Cabinet[] = [];
    if (top) cabs.push(...autoFillWallCabinets({ room, wall: top, settings, kind: "tall", unitWidthMm: 800, namePrefix: "Closet-A" }));
    if (bot) cabs.push(...autoFillWallCabinets({ room, wall: bot, settings, kind: "tall", unitWidthMm: 800, namePrefix: "Closet-B", startIndex: cabs.length + 1 }));
    return { room, cabinets: cabs };
  }
  const room = createRectangularRoom(baseRoom, { width: 3600, depth: 2400, height: 2600 });
  const top = room.walls[0];
  const cabs = top ? autoFillWallCabinets({ room, wall: top, settings, kind: "tall", unitWidthMm: 900, namePrefix: "Wardrobe" }) : [];
  return { room, cabinets: cabs };
}

/* ============================================================================
   4. REMNANT AUTO-SUGGEST FOR NESTING & DXF EXPORT
   ============================================================================ */

export interface RemnantSuggestion {
  remnantId: string;
  label: string;
  material: OffcutStockItem["material"];
  matId: string | null;
  thickness: number;
  w: number;
  h: number;
  qty: number;
  location?: string;
  matchedPartCount: number;
  estimatedAreaSavedSqM: number;
}

export interface RemnantSuggestionResult {
  suggestions: RemnantSuggestion[];
  totalMatchedParts: number;
  totalAreaSavedSqM: number;
}

/** Match saved offcut stock items against current cuttable parts without mutating settings. */
export function suggestSavedRemnantsForParts(
  parts: Part[],
  savedOffcuts: OffcutStockItem[] | undefined,
  settings: Settings,
): RemnantSuggestionResult {
  if (!savedOffcuts?.length || !parts.length) {
    return { suggestions: [], totalMatchedParts: 0, totalAreaSavedSqM: 0 };
  }
  const margin = Math.max(0, Number(settings.sheetMargin ?? 10));
  const kerf = Math.max(0, Number(settings.partClearance || settings.bitDiameter || 6));
  const allowRot = !settings.grainLock;
  const defPlyId = settings.defaultPlyId ?? null;

  // Expand cuttable parts into individual pieces for conservative matching
  const pool: Array<{ material: Part["material"]; matId: string | null; thickness: number; w: number; h: number; areaMm2: number; used: boolean }> = [];
  for (const p of parts) {
    if (!isCuttablePart(p)) continue;
    const qty = Math.max(1, Math.round(p.qty || 1));
    const pw = Math.max(1, Number(p.w) || 0);
    const ph = Math.max(1, Number(p.h) || 0);
    const matId = p.matId ?? (p.material === "plywood" || p.material === "back" ? defPlyId : null);
    for (let i = 0; i < qty; i++) {
      pool.push({ material: p.material, matId, thickness: p.thickness, w: pw, h: ph, areaMm2: pw * ph, used: false });
    }
  }
  pool.sort((a, b) => b.areaMm2 - a.areaMm2);

  const suggestions: RemnantSuggestion[] = [];
  const sortedOffcuts = [...savedOffcuts].sort((a, b) => b.w * b.h - a.w * a.h);

  for (const off of sortedOffcuts) {
    const qty = Math.max(1, Math.round(off.qty || 1));
    const usableW = Math.max(0, off.w - margin * 2);
    const usableH = Math.max(0, off.h - margin * 2);
    if (usableW < 50 || usableH < 50) continue;
    const offMatId = off.matId ?? (off.material === "plywood" || off.material === "back" ? defPlyId : null);

    let budgetMm2 = usableW * usableH * qty * 0.85;
    let matched = 0;
    let savedMm2 = 0;
    for (const item of pool) {
      if (item.used) continue;
      if (item.material !== off.material || Math.abs(item.thickness - off.thickness) > 0.05) continue;
      if ((off.material === "plywood" || off.material === "back") && item.matId !== offMatId) continue;
      const fitsDirect = item.w <= usableW && item.h <= usableH;
      const fitsRot = allowRot && item.h <= usableW && item.w <= usableH;
      if (!fitsDirect && !fitsRot) continue;
      const neededArea = (item.w + kerf) * (item.h + kerf);
      if (neededArea > budgetMm2) continue;
      item.used = true;
      budgetMm2 -= neededArea;
      savedMm2 += item.areaMm2;
      matched += 1;
    }

    if (matched > 0) {
      suggestions.push({
        remnantId: off.id,
        label: off.label?.trim() || `${Math.round(off.w)}×${Math.round(off.h)} ${off.material}`,
        material: off.material,
        matId: offMatId,
        thickness: off.thickness,
        w: Math.round(off.w),
        h: Math.round(off.h),
        qty,
        location: off.location,
        matchedPartCount: matched,
        estimatedAreaSavedSqM: Number((savedMm2 / 1_000_000).toFixed(2)),
      });
    }
  }

  suggestions.sort((a, b) => b.estimatedAreaSavedSqM - a.estimatedAreaSavedSqM);
  const totalMatchedParts = suggestions.reduce((s, r) => s + r.matchedPartCount, 0);
  const totalAreaSavedSqM = Number(suggestions.reduce((s, r) => s + r.estimatedAreaSavedSqM, 0).toFixed(2));
  return { suggestions, totalMatchedParts, totalAreaSavedSqM };
}

/* ============================================================================
   5. ONE-CLICK OPERATOR JOB SHEET (PRINTABLE PDF / HTML WITH INLINE QR CODES)
   ============================================================================ */

function escHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface OperatorJobSheetOptions {
  projectName: string;
  clientName?: string;
  lang?: "en" | "ar";
  parts: Part[];
  groups: NestGroup[];
  settings: Settings;
  stageMap?: Record<string, ShopStage>;
  auditSummary?: { blockerCount: number; warningCount: number };
  exportedAtIso?: string;
}

/** Generate a self-contained offline printable Operator Job Sheet with inline SVG QR codes. */
export function operatorJobSheetHtml(opts: OperatorJobSheetOptions): string {
  const isAr = opts.lang === "ar";
  const dir = isAr ? "rtl" : "ltr";
  const projName = opts.projectName.trim() || "Untitled Project";
  const clientName = opts.clientName?.trim() || "—";
  const dateStr = (opts.exportedAtIso ?? new Date().toISOString()).slice(0, 16).replace("T", " ");
  const totalSheets = opts.groups.reduce((s, g) => s + g.sheets.length, 0);
  const stageMap = opts.stageMap ?? {};
  const auditText = opts.auditSummary
    ? opts.auditSummary.blockerCount > 0
      ? `${opts.auditSummary.blockerCount} blocker(s), ${opts.auditSummary.warningCount} warning(s)`
      : opts.auditSummary.warningCount > 0
        ? `Ready (${opts.auditSummary.warningCount} warning(s))`
        : "Audit Passed"
    : "Not Run";

  // Edge-banding pick totals by band type
  const bandByKey = new Map<string, number>();
  for (const p of opts.parts) {
    const lenMm = bandLengthMm(p) * Math.max(1, p.qty || 1);
    if (lenMm <= 0) continue;
    const key = p.material === "mdf" ? `MDF ${p.thickness}mm` : `${p.material} ${p.thickness}mm`;
    bandByKey.set(key, (bandByKey.get(key) ?? 0) + lenMm);
  }
  const bandRowsHtml =
    bandByKey.size === 0
      ? `<tr><td colspan="3" style="color:#64748b">${isAr ? "لا يوجد شريط حافة" : "No edge-banding required"}</td></tr>`
      : Array.from(bandByKey.entries())
          .map(([k, mm]) => {
            const meters = mm / 1000;
            const withWaste = meters * 1.1;
            return `<tr><td>${escHtml(k)}</td><td class="num">${meters.toFixed(1)} m</td><td class="num">${withWaste.toFixed(1)} m</td></tr>`;
          })
          .join("");

  // Sheet list
  const sheetRows: string[] = [];
  for (const grp of opts.groups) {
    const matLabel = resolveSheetMatLabel(opts.settings, grp);
    for (const sh of grp.sheets) {
      const areaSheet = Math.max(1, sh.sheetW * sh.sheetH);
      const used = sh.placed.reduce((acc, pl) => acc + pl.w * pl.h, 0);
      const util = ((used / areaSheet) * 100).toFixed(1);
      const cutParams = resolveSheetCutParams(sh, opts.settings);
      sheetRows.push(
        `<tr><td class="num">#${sh.index + 1}</td><td>${escHtml(matLabel)}</td><td class="num">${grp.thickness} mm</td><td class="num">${Math.round(sh.sheetW)}×${Math.round(sh.sheetH)}</td><td class="num">${sh.placed.length}</td><td class="num">${util}%</td><td class="num"><strong>Ø${cutParams.bitMm}mm</strong> (${cutParams.gapMm.toFixed(2)} / m${cutParams.marginMm.toFixed(2)})</td></tr>`,
      );
    }
  }
  const sheetRowsHtml =
    sheetRows.length > 0
      ? sheetRows.join("")
      : `<tr><td colspan="7" style="color:#64748b">${isAr ? "لا توجد ألواح معشقة" : "No nested sheets available"}</td></tr>`;

  // Part rows with inline SVG QR matrix
  const partRowsHtml = opts.parts
    .map((p, idx) => {
      const key = canonicalPartId(p);
      const st = stageMap[key] ?? "pending";
      const edges =
        [p.band?.top ? "T" : "", p.band?.bottom ? "B" : "", p.band?.left ? "L" : "", p.band?.right ? "R" : ""]
          .filter(Boolean)
          .join(" ") || "—";
      const qrSeed = `${projName.slice(0, 12)}|${p.cabName}|P${idx + 1}|${Math.round(p.w)}x${Math.round(p.h)}`;
      const qrSvg = renderPartMatrixSvg(qrSeed, 34);
      const holeCount = p.holes?.length ?? 0;
      return `<tr>
        <td class="qr-cell">${qrSvg}</td>
        <td class="num">P${idx + 1}</td>
        <td><strong>${escHtml(p.cabName)}</strong><br/><span class="muted">${escHtml(p.name)}</span></td>
        <td class="num">${Math.round(p.w)} × ${Math.round(p.h)} × ${p.thickness}</td>
        <td class="num">${Math.max(1, p.qty || 1)}</td>
        <td>${escHtml(edges)}</td>
        <td class="num">${holeCount}</td>
        <td class="stage">${escHtml(st.toUpperCase())}</td>
        <td class="checks">☐ Cut &nbsp; ☐ Band &nbsp; ☐ Drill &nbsp; ☐ QC</td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="${isAr ? "ar" : "en"}" dir="${dir}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escHtml(projName)} — Operator Job Sheet</title>
<style>
  @page { size: A4; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: #f8fafc; margin: 0; padding: 16px; font-size: 11px; line-height: 1.35; }
  .sheet { max-width: 960px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; padding: 20px; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 12px; gap: 12px; }
  h1 { margin: 0; font-size: 18px; letter-spacing: -0.02em; }
  h2 { margin: 14px 0 6px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: #334155; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
  .meta { display: flex; flex-wrap: wrap; gap: 14px; font-size: 11px; color: #334155; margin-top: 4px; }
  .meta strong { color: #0f172a; }
  .btn-print { background: #0f172a; color: #fff; border: 0; border-radius: 6px; padding: 7px 14px; font-size: 11px; font-weight: 600; cursor: pointer; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th, td { border: 1px solid #cbd5e1; padding: 4px 6px; text-align: ${isAr ? "right" : "left"}; vertical-align: middle; }
  th { background: #f1f5f9; font-size: 10px; text-transform: uppercase; letter-spacing: 0.04em; color: #334155; }
  .num { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .qr-cell { width: 42px; text-align: center; padding: 3px; }
  .qr-cell svg { display: block; margin: 0 auto; }
  .muted { color: #64748b; font-size: 10px; }
  .stage { font-family: ui-monospace, monospace; font-size: 9px; font-weight: 700; color: #334155; white-space: nowrap; }
  .checks { font-size: 10px; white-space: nowrap; color: #334155; }
  .grid-2 { display: grid; grid-template-columns: 1.5fr 1fr; gap: 12px; }
  .signoff { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin-top: 18px; padding-top: 12px; border-top: 1px solid #94a3b8; }
  .sign-box { border-bottom: 1px solid #475569; padding-bottom: 18px; font-size: 10px; color: #475569; }
  @media print {
    body { background: #fff; padding: 0; }
    .sheet { border: 0; padding: 0; max-width: none; }
    .no-print { display: none !important; }
    tr { page-break-inside: avoid; }
  }
</style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div>
        <h1>${isAr ? "بطاقة تشغيل المصنع" : "OPERATOR JOB SHEET"}</h1>
        <div class="meta">
          <span><strong>${isAr ? "المشروع" : "Project"}:</strong> ${escHtml(projName)}</span>
          <span><strong>${isAr ? "العميل" : "Client"}:</strong> ${escHtml(clientName)}</span>
          <span><strong>${isAr ? "التاريخ" : "Date"}:</strong> ${escHtml(dateStr)}</span>
          <span><strong>${isAr ? "الألواح" : "Sheets"}:</strong> ${totalSheets}</span>
          <span><strong>${isAr ? "القطع" : "Parts"}:</strong> ${opts.parts.length}</span>
          <span><strong>${isAr ? "الفحص" : "Audit"}:</strong> ${escHtml(auditText)}</span>
        </div>
      </div>
      <button class="btn-print no-print" onclick="window.print()">${isAr ? "طباعة / PDF" : "Print / Save PDF"}</button>
    </div>

    <div class="grid-2">
      <div>
        <h2>${isAr ? "جدول الألواح المعشقة" : "Nested Sheet Schedule"}</h2>
        <table>
          <thead><tr><th>#</th><th>${isAr ? "الخامة" : "Material"}</th><th>${isAr ? "السماكة" : "Thk"}</th><th>${isAr ? "المقاس" : "Size (mm)"}</th><th>${isAr ? "قطع" : "Parts"}</th><th>${isAr ? "الكفاءة" : "Yield"}</th><th>${isAr ? "الريشة / الهامش" : "Bit / Margin"}</th></tr></thead>
          <tbody>${sheetRowsHtml}</tbody>
        </table>
      </div>
      <div>
        <h2>${isAr ? "إجمالي شريط الحافة" : "Edge-Banding Pick Totals"}</h2>
        <table>
          <thead><tr><th>${isAr ? "المجموعة" : "Group"}</th><th>${isAr ? "صافي" : "Net"}</th><th>${isAr ? "+10% هالك" : "+10% Waste"}</th></tr></thead>
          <tbody>${bandRowsHtml}</tbody>
        </table>
      </div>
    </div>

    <h2>${isAr ? "قائمة القص والتشغيل مع رمز QR" : "Cut & Machining Schedule (Scan QR to Mark Done)"}</h2>
    <table>
      <thead>
        <tr>
          <th>QR</th>
          <th>ID</th>
          <th>${isAr ? "الخزانة / القطعة" : "Cabinet / Part"}</th>
          <th>${isAr ? "المقاس (مم)" : "Size (mm)"}</th>
          <th>Qty</th>
          <th>${isAr ? "حواف" : "Bands"}</th>
          <th>${isAr ? "ثقوب" : "Holes"}</th>
          <th>${isAr ? "الحالة" : "Stage"}</th>
          <th>${isAr ? "تأكيد المشغل" : "Operator Checks"}</th>
        </tr>
      </thead>
      <tbody>${partRowsHtml}</tbody>
    </table>

    <div class="signoff">
      <div class="sign-box">${isAr ? "القص بواسطة:" : "Cut by:"}</div>
      <div class="sign-box">${isAr ? "الحواف بواسطة:" : "Banded by:"}</div>
      <div class="sign-box">${isAr ? "التخريم بواسطة:" : "Drilled by:"}</div>
      <div class="sign-box">${isAr ? "مراقبة الجودة:" : "QC by:"}</div>
      <div class="sign-box">${isAr ? "التاريخ:" : "Date:"}</div>
    </div>
  </div>
</body>
</html>`;
}
