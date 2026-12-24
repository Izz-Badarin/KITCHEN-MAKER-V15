import type { Cabinet, ProjectInfo, RoomConfig, Settings } from "../types";
import { findCatalogPreset, type CatalogPreviewKind } from "./catalog";
import { CABINET_FINISH_PRESETS, applyCabinetFinishColor, type CabinetFinishPreset } from "./cabinetFinishes";
import { allPartsMerged, bandingByMaterial } from "./model";
import { bomCostKey, normalizeBomCurrency } from "./bomCosting";
import { createRectangularRoom } from "./roomPlanner";
import { uid } from "./defaults";

import imgStraight from "../assets/images/easy_room_straight_1798105771511.jpg";
import imgLShape from "../assets/images/easy_room_lshape_1798105770018.jpg";
import imgUShape from "../assets/images/easy_room_ushape_1798105771123.jpg";
import imgWardrobe from "../assets/images/easy_room_wardrobe_1798105772965.jpg";
import imgSingle from "../assets/images/easy_room_single_1798105770870.jpg";

export type AppUiMode = "easy" | "pro";
export const APP_UI_MODE_KEY = "cnc_app_ui_mode_v1";

export function readStoredUiMode(): AppUiMode | null {
  try {
    const raw = localStorage.getItem(APP_UI_MODE_KEY);
    return raw === "easy" || raw === "pro" ? raw : null;
  } catch {
    return null;
  }
}

export function writeStoredUiMode(mode: AppUiMode | null) {
  try {
    if (mode === null) localStorage.removeItem(APP_UI_MODE_KEY);
    else localStorage.setItem(APP_UI_MODE_KEY, mode);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export interface ReadyMadeRoomTemplate {
  id: string;
  name: string;
  summary: string;
  dimensionsLabel: string;
  imageUrl: string;
  unitCountLabel: string;
  defaultFinishColor: string;
  build: (settings: Settings, currentRoom: RoomConfig) => {
    room: RoomConfig;
    cabinets: Cabinet[];
    projectName: string;
    groupName?: string;
  };
}

function makePresetUnit(
  presetId: string,
  settings: Settings,
  opts: {
    width?: number;
    height?: number;
    depth?: number;
    name?: string;
    x: number;
    z: number;
    rotDeg?: number;
    elevMm?: number;
    finishColor?: string;
    groupId?: string;
  },
): Cabinet | null {
  const preset = findCatalogPreset(presetId);
  if (!preset) return null;
  const cab = preset.build(
    {
      width: opts.width ?? preset.defaultDims[0],
      height: opts.height ?? preset.defaultDims[1],
      depth: opts.depth ?? preset.defaultDims[2],
      name: opts.name ?? preset.name,
      qty: 1,
      isKitchen: preset.defaultKitchen,
      hasToeKick: preset.type !== "wall",
      methodId: settings.activeMethodId,
    },
    settings,
  );
  const placed: Cabinet = {
    ...cab,
    id: uid(),
    groupId: opts.groupId,
    layout: {
      x: opts.x,
      y: opts.elevMm ?? (preset.type === "wall" ? 1460 : 0),
    },
    plan: {
      x: opts.x,
      z: opts.z,
      rotDeg: opts.rotDeg ?? 0,
      wallId: "room-front",
    },
  };
  return opts.finishColor ? applyCabinetFinishColor(placed, opts.finishColor, "fronts") : placed;
}

export const READY_MADE_ROOMS: ReadyMadeRoomTemplate[] = [
  {
    id: "straight-kitchen",
    name: "Straight Kitchen",
    summary: "Clean single-wall layout with sink base, drawers, wall units, and tall pantry.",
    dimensionsLabel: "360 × 260 cm",
    unitCountLabel: "6 units",
    imageUrl: imgStraight,
    defaultFinishColor: "#f4f3ef",
    build: (S, curRoom) => {
      const room = createRectangularRoom(curRoom, { width: 3600, depth: 2600, height: 2600 });
      const cabs = [
        makePresetUnit("base-double-door", S, { width: 600, x: 0, z: 0, name: "Base Storage Left", finishColor: "#f4f3ef" }),
        makePresetUnit("base-sink", S, { width: 800, x: 600, z: 0, name: "Sink Cabinet", finishColor: "#f4f3ef" }),
        makePresetUnit("base-3-drawers", S, { width: 800, x: 1400, z: 0, name: "Drawer Bank", finishColor: "#f4f3ef" }),
        makePresetUnit("tall-pantry-drawers", S, { width: 600, x: 2200, z: 0, name: "Tall Pantry", finishColor: "#f4f3ef" }),
        makePresetUnit("wall-double", S, { width: 800, x: 600, z: 0, elevMm: 1460, name: "Upper Cabinet Left", finishColor: "#f4f3ef" }),
        makePresetUnit("wall-glass", S, { width: 800, x: 1400, z: 0, elevMm: 1460, name: "Display Upper Cabinet", finishColor: "#f4f3ef" }),
      ].filter((c): c is Cabinet => Boolean(c));
      return { room, cabinets: cabs, projectName: "Straight Kitchen" };
    },
  },
  {
    id: "l-shape-kitchen",
    name: "L-Shaped Kitchen",
    summary: "Two connected kitchen walls with corner storage, drawers, and upper cabinets.",
    dimensionsLabel: "360 × 300 cm",
    unitCountLabel: "6 units",
    imageUrl: imgLShape,
    defaultFinishColor: "#8fa597",
    build: (S, curRoom) => {
      const room = createRectangularRoom(curRoom, { width: 3600, depth: 3000, height: 2600 });
      const cabs = [
        makePresetUnit("base-sink", S, { width: 800, x: 0, z: 0, name: "Sink Cabinet", finishColor: "#8fa597" }),
        makePresetUnit("base-3-drawers", S, { width: 800, x: 800, z: 0, name: "Wide Drawer Unit", finishColor: "#8fa597" }),
        makePresetUnit("base-double-door", S, { width: 800, x: 1600, z: 0, name: "Base Cabinet", finishColor: "#8fa597" }),
        makePresetUnit("base-drawer-door", S, { width: 600, x: 2400, z: 600, rotDeg: 90, name: "Side Run Base", finishColor: "#8fa597" }),
        makePresetUnit("wall-double", S, { width: 800, x: 0, z: 0, elevMm: 1460, name: "Wall Cabinet Left", finishColor: "#f4f3ef" }),
        makePresetUnit("wall-double", S, { width: 800, x: 800, z: 0, elevMm: 1460, name: "Wall Cabinet Center", finishColor: "#f4f3ef" }),
      ].filter((c): c is Cabinet => Boolean(c));
      return { room, cabinets: cabs, projectName: "L-Shaped Kitchen" };
    },
  },
  {
    id: "u-shape-kitchen",
    name: "U-Shaped Kitchen",
    summary: "Generous three-side layout with tall pantry storage and deep drawer banks.",
    dimensionsLabel: "380 × 320 cm",
    unitCountLabel: "7 units",
    imageUrl: imgUShape,
    defaultFinishColor: "#ddd4c8",
    build: (S, curRoom) => {
      const room = createRectangularRoom(curRoom, { width: 3800, depth: 3200, height: 2600 });
      const cabs = [
        makePresetUnit("tall-pantry-drawers", S, { width: 600, x: 0, z: 0, name: "Tall Pantry", finishColor: "#ddd4c8" }),
        makePresetUnit("base-double-door", S, { width: 800, x: 600, z: 0, name: "Back Left Base", finishColor: "#ddd4c8" }),
        makePresetUnit("base-sink", S, { width: 800, x: 1400, z: 0, name: "Sink Cabinet", finishColor: "#ddd4c8" }),
        makePresetUnit("base-3-drawers", S, { width: 800, x: 2200, z: 0, name: "Back Right Drawers", finishColor: "#ddd4c8" }),
        makePresetUnit("base-drawer-door", S, { width: 600, x: 0, z: 800, rotDeg: 270, name: "Left Wing Base", finishColor: "#ddd4c8" }),
        makePresetUnit("base-3-drawers", S, { width: 800, x: 3000, z: 800, rotDeg: 90, name: "Right Wing Drawers", finishColor: "#ddd4c8" }),
        makePresetUnit("wall-double", S, { width: 800, x: 600, z: 0, elevMm: 1460, name: "Back Upper Cabinet", finishColor: "#ddd4c8" }),
      ].filter((c): c is Cabinet => Boolean(c));
      return { room, cabinets: cabs, projectName: "U-Shaped Kitchen" };
    },
  },
  {
    id: "walk-in-wardrobe",
    name: "Walk-In Wardrobe",
    summary: "Floor-to-ceiling closet with hanging rails, inner drawers, and open shelving.",
    dimensionsLabel: "320 × 240 cm",
    unitCountLabel: "3 units",
    imageUrl: imgWardrobe,
    defaultFinishColor: "#decbb0",
    build: (S, curRoom) => {
      const room = createRectangularRoom(curRoom, { width: 3200, depth: 2400, height: 2600 });
      const cabs = [
        makePresetUnit("wardrobe-rail", S, { width: 900, height: 2200, depth: 600, x: 0, z: 0, name: "Hanging Wardrobe", finishColor: "#decbb0" }),
        makePresetUnit("wardrobe-inner-drawers", S, { width: 900, height: 2200, depth: 600, x: 900, z: 0, name: "Drawer Wardrobe", finishColor: "#decbb0" }),
        makePresetUnit("wardrobe-rail", S, { width: 900, height: 2200, depth: 600, x: 1800, z: 0, name: "Double Rail Wardrobe", finishColor: "#decbb0" }),
      ].filter((c): c is Cabinet => Boolean(c));
      return { room, cabinets: cabs, projectName: "Walk-In Wardrobe", groupName: "Master Wardrobe" };
    },
  },
  {
    id: "single-cabinet",
    name: "Single Custom Cabinet",
    summary: "Start simple with one base unit you can resize, restyle, and price right away.",
    dimensionsLabel: "220 × 200 cm",
    unitCountLabel: "1 unit",
    imageUrl: imgSingle,
    defaultFinishColor: "#333a44",
    build: (S, curRoom) => {
      const room = createRectangularRoom(curRoom, { width: 2200, depth: 2000, height: 2400 });
      const cab = makePresetUnit("base-drawer-door", S, {
        width: 900,
        height: 720,
        depth: 580,
        x: 650,
        z: 0,
        name: "Custom Base Cabinet",
        finishColor: "#333a44",
      });
      return { room, cabinets: cab ? [cab] : [], projectName: "Custom Cabinet" };
    },
  },
];

export interface EasyCabinetChoice {
  presetId: string;
  label: string;
  summary: string;
  preview: CatalogPreviewKind;
  defaultCm: string;
}

export const EASY_CABINET_CHOICES: EasyCabinetChoice[] = [
  { presetId: "base-double-door", label: "Base Cabinet", summary: "Two doors with shelf inside", preview: "double-door", defaultCm: "80 × 72 cm" },
  { presetId: "base-3-drawers", label: "3-Drawer Unit", summary: "Deep smooth-close drawers", preview: "drawers-3", defaultCm: "80 × 72 cm" },
  { presetId: "base-drawer-door", label: "Drawer & Door", summary: "Top drawer over lower storage", preview: "drawer-door", defaultCm: "60 × 72 cm" },
  { presetId: "base-sink", label: "Sink Cabinet", summary: "Open top for sink plumbing", preview: "sink", defaultCm: "80 × 72 cm" },
  { presetId: "wall-double", label: "Upper Cabinet", summary: "Wall-mounted double doors", preview: "wall-double", defaultCm: "80 × 72 cm" },
  { presetId: "wall-glass", label: "Glass Display", summary: "Framed upper display unit", preview: "wall-glass", defaultCm: "80 × 72 cm" },
  { presetId: "tall-pantry-drawers", label: "Tall Pantry", summary: "Full-height food & storage", preview: "tall-pantry", defaultCm: "60 × 210 cm" },
  { presetId: "wardrobe-rail", label: "Wardrobe Rail", summary: "Tall hanging closet unit", preview: "wardrobe-rail", defaultCm: "90 × 220 cm" },
  { presetId: "wardrobe-inner-drawers", label: "Wardrobe Drawers", summary: "Closet with inside drawers", preview: "wardrobe-inner-drawers", defaultCm: "90 × 220 cm" },
  { presetId: "base-corner", label: "Corner Unit", summary: "Smart L-corner cabinet", preview: "corner", defaultCm: "90 × 72 cm" },
];

const EASY_FINISH_IDS = [
  "matte-alpine",
  "matte-cashmere",
  "matte-greige",
  "matte-sage",
  "matte-eucalyptus",
  "matte-slate-blue",
  "matte-navy",
  "matte-graphite",
  "wood-birch",
  "wood-white-oak",
  "wood-honey-teak",
  "wood-walnut",
];

export const EASY_FINISH_SWATCHES: CabinetFinishPreset[] = EASY_FINISH_IDS.map((id) =>
  CABINET_FINISH_PRESETS.find((p) => p.id === id),
).filter((p): p is CabinetFinishPreset => Boolean(p));

export interface ShowroomLightingOption {
  id: import("../types").ShowroomLightingMood;
  label: string;
  description: string;
  swatch: string;
}

export const SHOWROOM_LIGHTING_MOODS: ShowroomLightingOption[] = [
  { id: "daylight", label: "Daylight", description: "Bright natural studio", swatch: "#edf1f5" },
  { id: "warm", label: "Warm Home", description: "Golden residential light", swatch: "#f0e2ce" },
  { id: "gallery", label: "Gallery", description: "Crisp neutral showcase", swatch: "#dcdfe5" },
  { id: "dramatic", label: "Evening", description: "Moody showroom spotlight", swatch: "#1d222b" },
];

export interface ShowroomFloorOption {
  id: import("../types").ShowroomFloorMaterial;
  label: string;
  swatch: string;
}

export const SHOWROOM_FLOOR_OPTIONS: ShowroomFloorOption[] = [
  { id: "oak", label: "Warm Oak", swatch: "#c6a37b" },
  { id: "limestone", label: "Limestone", swatch: "#dcd5c8" },
  { id: "concrete", label: "Concrete", swatch: "#b5b8bd" },
  { id: "slate", label: "Dark Slate", swatch: "#4b5058" },
];

export const HANDLE_STYLE_OPTIONS: { id: import("../types").CabinetHandleStyle; label: string }[] = [
  { id: "bar", label: "Bar" },
  { id: "knob", label: "Knob" },
  { id: "rail", label: "Edge Rail" },
  { id: "none", label: "Handleless" },
];

export const HANDLE_FINISH_OPTIONS: { id: import("../types").CabinetHandleFinish; label: string; swatch: string }[] = [
  { id: "black", label: "Matte Black", swatch: "#1f2328" },
  { id: "brass", label: "Brushed Brass", swatch: "#c8a359" },
  { id: "steel", label: "Steel", swatch: "#cfd3da" },
  { id: "champagne", label: "Champagne", swatch: "#d4c3a3" },
];

export interface EasyPriceBreakdown {
  currency: string;
  carcassBoards: number;
  doorsAndFronts: number;
  hardwareAndFittings: number;
  edgeAndAssembly: number;
  total: number;
  usesCustomPrices: boolean;
  sheetEstimate: number;
  doorCount: number;
  drawerCount: number;
  partCount: number;
}

/**
 * Friendly real-time price estimate driven directly from actual cabinet geometry,
 * board area, door/drawer counts, and edge banding meters.
 */
export function estimateEasyProjectPrice(
  cabinets: Cabinet[],
  settings: Settings,
  project: ProjectInfo,
): EasyPriceBreakdown {
  const currency = normalizeBomCurrency(project.bomCurrency);
  if (!cabinets.length) {
    return {
      currency,
      carcassBoards: 0,
      doorsAndFronts: 0,
      hardwareAndFittings: 0,
      edgeAndAssembly: 0,
      total: 0,
      usesCustomPrices: false,
      sheetEstimate: 0,
      doorCount: 0,
      drawerCount: 0,
      partCount: 0,
    };
  }

  const merged = allPartsMerged(cabinets, settings, {}, [], {}, {}, {}, {}, project.cabinetGroups);
  const sheetAreaM2 = Math.max(0.5, ((settings.sheetW || 1220) * (settings.sheetH || 2440)) / 1e6);

  let plyArea = 0;
  let mdfArea = 0;
  let backArea = 0;
  let partCount = 0;
  let doorCount = 0;
  let drawerCount = 0;
  let hingeCount = 0;

  for (const p of merged) {
    const area = (p.w * p.h * p.qty) / 1e6;
    partCount += p.qty;
    if (p.material === "mdf") mdfArea += area;
    else if (p.material === "back") backArea += area;
    else plyArea += area;
    if (/door/i.test(p.name)) doorCount += p.qty;
    if (/drawer front/i.test(p.name)) drawerCount += p.qty;
    hingeCount += p.holes.filter((h) => h.kind === "hinge").length * p.qty;
  }

  const plySheets = Math.ceil((plyArea * 1.18) / sheetAreaM2);
  const mdfSheets = mdfArea > 0 ? Math.ceil((mdfArea * 1.15) / sheetAreaM2) : 0;
  const backSheets = backArea > 0 ? Math.ceil((backArea * 1.12) / sheetAreaM2) : 0;
  const sheetEstimate = plySheets + mdfSheets + backSheets;

  const customCosts = project.bomUnitCosts ?? {};
  const hasCustom = Object.keys(customCosts).length > 0;
  const lookupRate = (category: string, item: string, unit: string, fallback: number) => {
    const val = customCosts[bomCostKey(category, item, unit)];
    return typeof val === "number" && Number.isFinite(val) && val >= 0 ? val : fallback;
  };

  const plyRate = lookupRate("Materials", `Plywood (${settings.sheetW}x${settings.sheetH})`, "sheets", 78);
  const mdfRate = lookupRate("Materials", `MDF (${settings.mdfSheet})`, "sheets", 92);
  const backRate = 28;
  const carcassBoards = Math.round(plySheets * plyRate + backSheets * backRate);
  const doorsAndFronts = Math.round(mdfSheets * mdfRate + doorCount * 18 + drawerCount * 14);

  const effectiveHinges = Math.max(hingeCount, doorCount * 2);
  const hardwareAndFittings = Math.round(
    effectiveHinges * 5 + drawerCount * 24 + (doorCount + drawerCount) * 8,
  );

  const meters = bandingByMaterial(cabinets, settings, {}, [], {}).reduce((sum, b) => sum + b.meters, 0);
  const edgeAndAssembly = Math.round(meters * 2.2 + cabinets.reduce((s, c) => s + (c.qty || 1), 0) * 65);
  const total = carcassBoards + doorsAndFronts + hardwareAndFittings + edgeAndAssembly;

  return {
    currency,
    carcassBoards,
    doorsAndFronts,
    hardwareAndFittings,
    edgeAndAssembly,
    total,
    usesCustomPrices: hasCustom,
    sheetEstimate,
    doorCount,
    drawerCount,
    partCount,
  };
}

export interface SimplePartRow {
  cabinetName: string;
  groupName?: string;
  partName: string;
  quantity: number;
  sizeCm: string;
  sizeMm: string;
  materialLabel: string;
}

function friendlyPartName(rawName: string): string {
  return rawName
    .replace(/\s*\([A-Z0-9_-]{3,}\)/g, "")
    .replace(/\bR\d+\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function friendlyMaterialLabel(material: string, thickness: number): string {
  if (material === "mdf") return `Door / Front Board (${thickness} mm)`;
  if (material === "back") return `Back Panel (${thickness} mm)`;
  return `Cabinet Board (${thickness} mm)`;
}

/**
 * Plain-language parts summary with technical CAD IDs, hole maps, and edge-band codes stripped out.
 */
export function buildSimplePartsSummary(
  cabinets: Cabinet[],
  settings: Settings,
  project: ProjectInfo,
): SimplePartRow[] {
  const merged = allPartsMerged(cabinets, settings, {}, [], {}, {}, {}, {}, project.cabinetGroups);
  return merged
    .filter((p) => !p.reference && !p.cabId.startsWith("spare:"))
    .map((p) => {
      const wCm = (p.w / 10).toFixed(p.w % 10 === 0 ? 0 : 1);
      const hCm = (p.h / 10).toFixed(p.h % 10 === 0 ? 0 : 1);
      return {
        cabinetName: p.cabName || "Cabinet",
        groupName: p.groupName || undefined,
        partName: friendlyPartName(p.name) || "Panel",
        quantity: p.qty,
        sizeCm: `${wCm} × ${hCm} cm`,
        sizeMm: `${Math.round(p.w)} × ${Math.round(p.h)} mm`,
        materialLabel: friendlyMaterialLabel(p.material, p.thickness),
      };
    });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function simplePartsSummaryHtml(
  cabinets: Cabinet[],
  settings: Settings,
  project: ProjectInfo,
  unit: "cm" | "mm" = "cm",
): string {
  const rows = buildSimplePartsSummary(cabinets, settings, project);
  const price = estimateEasyProjectPrice(cabinets, settings, project);
  const title = escapeHtml(project.name?.trim() || "Project Summary");
  const totalPieces = rows.reduce((s, r) => s + r.quantity, 0);
  const dateStr = new Date().toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const bodyRows = rows
    .map(
      (r) => `
      <tr>
        <td>${escapeHtml(r.cabinetName)}${r.groupName ? ` <span style="color:#64748b;font-size:11px;">· ${escapeHtml(r.groupName)}</span>` : ""}</td>
        <td>${escapeHtml(r.partName)}</td>
        <td style="text-align:center;font-variant-numeric:tabular-nums;">${r.quantity}</td>
        <td style="text-align:right;font-variant-numeric:tabular-nums;">${escapeHtml(unit === "cm" ? r.sizeCm : r.sizeMm)}</td>
        <td>${escapeHtml(r.materialLabel)}</td>
      </tr>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${title} — Simple Parts Summary</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 32px; line-height: 1.45; }
  h1 { margin: 0 0 4px; font-size: 22px; }
  .meta { color: #64748b; font-size: 13px; margin-bottom: 24px; }
  .summary { display: flex; gap: 28px; padding: 14px 18px; border: 1px solid #e2e8f0; border-radius: 8px; margin-bottom: 24px; background: #f8fafc; }
  .summary div span { display: block; font-size: 11px; color: #64748b; }
  .summary div strong { font-size: 16px; font-variant-numeric: tabular-nums; }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  th { text-align: left; font-size: 11px; color: #475569; border-bottom: 1.5px solid #cbd5e1; padding: 8px 6px; }
  td { border-bottom: 1px solid #e2e8f0; padding: 7px 6px; }
  @media print { body { margin: 16px; } }
</style>
</head>
<body>
  <h1>${title}</h1>
  <div class="meta">Simple Parts Summary · ${escapeHtml(dateStr)}</div>
  <div class="summary">
    <div><span>Cabinets</span><strong>${cabinets.reduce((s, c) => s + (c.qty || 1), 0)}</strong></div>
    <div><span>Total Panels</span><strong>${totalPieces}</strong></div>
    <div><span>Estimated Sheets</span><strong>${price.sheetEstimate}</strong></div>
    <div><span>Estimated Total</span><strong>${escapeHtml(price.currency)} ${price.total.toLocaleString()}</strong></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Cabinet</th>
        <th>Part</th>
        <th style="text-align:center;">Qty</th>
        <th style="text-align:right;">Size</th>
        <th>Material</th>
      </tr>
    </thead>
    <tbody>${bodyRows}</tbody>
  </table>
</body>
</html>`;
}
