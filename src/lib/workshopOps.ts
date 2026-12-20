import type { Cabinet, Part, RoomConfig, Settings, WallSegment } from "../types";
import { makeCabinet, mkColumn, mkDoor, uid } from "./defaults";
import { defaultRoomConfig } from "./polyboard";
import { createLShapeRoom, createRectangularRoom, createUShapeRoom, wallLength, wallUnitAndNormal } from "./roomPlanner";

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
    const items = entries.filter((e) => e.part.cabId === c.id || e.part.cabName === c.name);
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
): FreeWallSpan[] {
  const wall = room.walls.find((w) => w.id === wallId);
  if (!wall) return [];
  const totalLen = wallLength(wall);
  const minStart = Math.max(0, cornerReserveMm);
  const maxEnd = Math.max(minStart, totalLen - cornerReserveMm);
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
    namePrefix,
    startIndex = 1,
  } = opts;
  const spans = computeWallFreeSpans(room, wall.id, cornerReserveMm);
  if (!spans.length) return [];

  const { tx, ty, nx, ny } = wallUnitAndNormal(wall, room.walls);
  const rotDeg = Math.round(((Math.atan2(ty, tx) * 180) / Math.PI + 360) % 360);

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
        layout: { x: Math.round(cx - w / 2), y: cabY },
        plan: {
          x: Math.round(cx - w / 2),
          z: Math.round(cz - cabD / 2),
          rotDeg: rotDeg % 360,
        },
      };
      out.push(cab);
      offset += w;
    }
  }
  return out;
}

export function buildRoomLayoutPreset(
  presetId: RoomLayoutPresetId,
  settings: Settings,
): { room: RoomConfig; cabinets: Cabinet[] } {
  const baseRoom = defaultRoomConfig();
  if (presetId === "l-kitchen") {
    const room = createLShapeRoom(baseRoom, { width: 3600, depth: 3000, height: 2600 });
    const north = room.walls[0];
    const cabs = north ? autoFillWallCabinets({ room, wall: north, settings, kind: "base", unitWidthMm: 600, namePrefix: "K-Base" }) : [];
    const wallCabs = north ? autoFillWallCabinets({ room, wall: north, settings, kind: "wall", unitWidthMm: 600, namePrefix: "K-Wall" }) : [];
    return { room, cabinets: [...cabs, ...wallCabs] };
  }
  if (presetId === "u-kitchen") {
    const room = createUShapeRoom(baseRoom, { width: 3600, depth: 3000, height: 2600 });
    const cabs: Cabinet[] = [];
    if (room.walls[0]) cabs.push(...autoFillWallCabinets({ room, wall: room.walls[0], settings, kind: "base", unitWidthMm: 600, namePrefix: "U-Base" }));
    return { room, cabinets: cabs };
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
