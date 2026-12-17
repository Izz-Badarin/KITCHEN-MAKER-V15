import type { Cabinet, CabinetType } from "../types";
import type { CatalogPreset } from "./catalog";

export type RoomCabinetCategory =
  | "base"
  | "sink"
  | "cooktop"
  | "wall"
  | "tall"
  | "fridge"
  | "corner"
  | "appliance"
  | "wardrobe"
  | "media";

export interface CategoryPaletteEntry {
  id: RoomCabinetCategory;
  label: string;
  shortLabel: string;
  swatchHex: string;
  fillDark: string;
  strokeDark: string;
  textDark: string;
  fillLight: string;
  strokeLight: string;
  textLight: string;
  /** Distinct 3D cabinet category colors (carcass vs front door/drawer tint) */
  carcass3D: string;
  front3D: string;
  accent3D: string;
}

export const ROOM_CATEGORY_PALETTE: Record<RoomCabinetCategory, CategoryPaletteEntry> = {
  base: {
    id: "base",
    label: "Base Cabinet",
    shortLabel: "Base",
    swatchHex: "#2563eb",
    fillDark: "#173258",
    strokeDark: "#60a5fa",
    textDark: "#dbeafe",
    fillLight: "#bfd9fb",
    strokeLight: "#1d4ed8",
    textLight: "#172554",
    carcass3D: "#27476e",
    front3D: "#3b82f6",
    accent3D: "#93c5fd",
  },
  sink: {
    id: "sink",
    label: "Sink Base",
    shortLabel: "Sink",
    swatchHex: "#06b6d4",
    fillDark: "#11495c",
    strokeDark: "#22d3ee",
    textDark: "#cffafe",
    fillLight: "#a5f3fc",
    strokeLight: "#0e7490",
    textLight: "#083344",
    carcass3D: "#155e75",
    front3D: "#06b6d4",
    accent3D: "#67e8f9",
  },
  cooktop: {
    id: "cooktop",
    label: "Cooktop / Hob",
    shortLabel: "Hob",
    swatchHex: "#f97316",
    fillDark: "#5e2812",
    strokeDark: "#fb923c",
    textDark: "#ffedd5",
    fillLight: "#fed7aa",
    strokeLight: "#c2410c",
    textLight: "#431407",
    carcass3D: "#7c2d12",
    front3D: "#ea580c",
    accent3D: "#fdba74",
  },
  wall: {
    id: "wall",
    label: "Wall / Upper",
    shortLabel: "Upper",
    swatchHex: "#14b8a6",
    fillDark: "#124947",
    strokeDark: "#2dd4bf",
    textDark: "#ccfbf1",
    fillLight: "#99f6e4",
    strokeLight: "#0f766e",
    textLight: "#042f2e",
    carcass3D: "#115e59",
    front3D: "#14b8a6",
    accent3D: "#5eead4",
  },
  tall: {
    id: "tall",
    label: "Tall / Pantry",
    shortLabel: "Tall",
    swatchHex: "#f59e0b",
    fillDark: "#57370e",
    strokeDark: "#fbbf24",
    textDark: "#fef3c7",
    fillLight: "#fde68a",
    strokeLight: "#b45309",
    textLight: "#451a03",
    carcass3D: "#78350f",
    front3D: "#d97706",
    accent3D: "#fcd34d",
  },
  fridge: {
    id: "fridge",
    label: "Fridge Housing",
    shortLabel: "Fridge",
    swatchHex: "#6366f1",
    fillDark: "#282b66",
    strokeDark: "#818cf8",
    textDark: "#e0e7ff",
    fillLight: "#c7d2fe",
    strokeLight: "#4338ca",
    textLight: "#1e1b4b",
    carcass3D: "#312e81",
    front3D: "#6366f1",
    accent3D: "#a5b4fc",
  },
  corner: {
    id: "corner",
    label: "Corner Unit",
    shortLabel: "Corner",
    swatchHex: "#a855f7",
    fillDark: "#3e2262",
    strokeDark: "#c084fc",
    textDark: "#f3e8ff",
    fillLight: "#e9d5ff",
    strokeLight: "#7e22ce",
    textLight: "#3b0764",
    carcass3D: "#581c87",
    front3D: "#9333ea",
    accent3D: "#d8b4fe",
  },
  appliance: {
    id: "appliance",
    label: "Oven / Appliance",
    shortLabel: "Oven",
    swatchHex: "#f43f5e",
    fillDark: "#5b1c2d",
    strokeDark: "#fb7185",
    textDark: "#ffe4e6",
    fillLight: "#fecdd3",
    strokeLight: "#be123c",
    textLight: "#4c0519",
    carcass3D: "#881337",
    front3D: "#e11d48",
    accent3D: "#fda4af",
  },
  wardrobe: {
    id: "wardrobe",
    label: "Wardrobe / Closet",
    shortLabel: "Wardrobe",
    swatchHex: "#10b981",
    fillDark: "#104637",
    strokeDark: "#34d399",
    textDark: "#d1fae5",
    fillLight: "#a7f3d0",
    strokeLight: "#047857",
    textLight: "#022c22",
    carcass3D: "#065f46",
    front3D: "#10b981",
    accent3D: "#6ee7b7",
  },
  media: {
    id: "media",
    label: "Media / Bookcase",
    shortLabel: "Living",
    swatchHex: "#8b5cf6",
    fillDark: "#31245b",
    strokeDark: "#a78bfa",
    textDark: "#ede9fe",
    fillLight: "#ddd6fe",
    strokeLight: "#6d28d9",
    textLight: "#2e1065",
    carcass3D: "#4c1d95",
    front3D: "#7c3aed",
    accent3D: "#c4b5fd",
  },
};

export interface ArchitecturalPalette {
  floorFill: string;
  floor3D: string;
  wallStroke: string;
  wallSelected: string;
  wallEdge: string;
  wall3D: string;
  wallCap3D: string;
  doorFill: string;
  doorStroke: string;
  doorSwing: string;
  door3DLeaf: string;
  door3DFrame: string;
  windowFill: string;
  windowStroke: string;
  windowGlass: string;
  window3DGlass: string;
  window3DFrame: string;
  archwayStroke: string;
  archwayFill: string;
  archway3DFrame: string;
  countertopFill: string;
  countertopStroke: string;
  sinkCutoutFill: string;
  sinkCutoutStroke: string;
  hobCutoutFill: string;
  hobCutoutStroke: string;
  fillerFill: string;
  fillerStroke: string;
  filler3D: string;
  frontIndicator: string;
}

export function getArchitecturalPalette(isDark: boolean): ArchitecturalPalette {
  if (isDark) {
    return {
      floorFill: "rgba(18, 30, 48, 0.72)",
      floor3D: "#152033",
      wallStroke: "#4b5e7c",
      wallSelected: "#38bdf8",
      wallEdge: "#7c94b5",
      wall3D: "#33445e",
      wallCap3D: "#64748b",
      doorFill: "rgba(217, 119, 6, 0.22)",
      doorStroke: "#f59e0b",
      doorSwing: "#fbbf24",
      door3DLeaf: "#d9822b",
      door3DFrame: "#475569",
      windowFill: "rgba(14, 165, 233, 0.16)",
      windowStroke: "#38bdf8",
      windowGlass: "#7dd3fc",
      window3DGlass: "#38bdf8",
      window3DFrame: "#334155",
      archwayStroke: "#2dd4bf",
      archwayFill: "rgba(45, 212, 191, 0.14)",
      archway3DFrame: "#14b8a6",
      countertopFill: "rgba(56, 189, 248, 0.14)",
      countertopStroke: "#38bdf8",
      sinkCutoutFill: "rgba(6, 182, 212, 0.26)",
      sinkCutoutStroke: "#22d3ee",
      hobCutoutFill: "rgba(249, 115, 22, 0.26)",
      hobCutoutStroke: "#fb923c",
      fillerFill: "rgba(245, 158, 11, 0.34)",
      fillerStroke: "#fbbf24",
      filler3D: "#f59e0b",
      frontIndicator: "#38bdf8",
    };
  }
  return {
    floorFill: "rgba(226, 232, 240, 0.55)",
    floor3D: "#dce4ee",
    wallStroke: "#334155",
    wallSelected: "#0284c7",
    wallEdge: "#1e293b",
    wall3D: "#cbd5e1",
    wallCap3D: "#64748b",
    doorFill: "rgba(217, 119, 6, 0.18)",
    doorStroke: "#b45309",
    doorSwing: "#d97706",
    door3DLeaf: "#c97a2c",
    door3DFrame: "#334155",
    windowFill: "rgba(2, 132, 199, 0.15)",
    windowStroke: "#0284c7",
    windowGlass: "#0ea5e9",
    window3DGlass: "#38bdf8",
    window3DFrame: "#1e293b",
    archwayStroke: "#0f766e",
    archwayFill: "rgba(15, 118, 110, 0.14)",
    archway3DFrame: "#0f766e",
    countertopFill: "rgba(2, 132, 199, 0.12)",
    countertopStroke: "#0284c7",
    sinkCutoutFill: "rgba(6, 182, 212, 0.22)",
    sinkCutoutStroke: "#0891b2",
    hobCutoutFill: "rgba(249, 115, 22, 0.22)",
    hobCutoutStroke: "#c2410c",
    fillerFill: "rgba(245, 158, 11, 0.28)",
    fillerStroke: "#b45309",
    filler3D: "#d97706",
    frontIndicator: "#0284c7",
  };
}

function hasRailInCabinet(cab: Cabinet): boolean {
  return (cab.rows ?? []).some((r) => (r.columns ?? []).some((c) => !!c.rail && c.rail !== "off"));
}

function hasOvenTowerSignature(cab: Cabinet): boolean {
  const n = cab.name.toLowerCase();
  return n.includes("oven") || n.includes("microwave") || n.includes("appliance");
}

function hasMediaSignature(cab: Cabinet): boolean {
  const n = cab.name.toLowerCase();
  return n.includes("tv") || n.includes("media") || n.includes("bookcase") || n.includes("console") || n.includes("living");
}

function hasWardrobeSignature(cab: Cabinet): boolean {
  const n = cab.name.toLowerCase();
  return !cab.isKitchen || hasRailInCabinet(cab) || n.includes("wardrobe") || n.includes("closet") || n.includes("dressing");
}

export function resolveCabinetColorCategory(cab: Cabinet): RoomCabinetCategory {
  const t: CabinetType = cab.type;
  if (t === "sinkBase") return "sink";
  if (t === "cooktopBase") return "cooktop";
  if (t === "fridgeHousing") return "fridge";
  if (t === "cornerBase" || t === "cornerWall" || t === "L" || t === "C") return "corner";
  if (t === "wall" || t === "openWall") return "wall";
  if (hasOvenTowerSignature(cab)) return "appliance";
  if (t === "tall") return hasWardrobeSignature(cab) ? "wardrobe" : "tall";
  if (hasMediaSignature(cab)) return "media";
  if (hasWardrobeSignature(cab)) return "wardrobe";
  return "base";
}

export function resolvePresetColorCategory(preset: CatalogPreset): RoomCabinetCategory {
  if (preset.id === "base-sink") return "sink";
  if (preset.id === "base-cooktop") return "cooktop";
  if (preset.id === "tall-fridge" || preset.type === "fridgeHousing") return "fridge";
  if (preset.id === "tall-oven-microwave") return "appliance";
  if (preset.type === "cornerBase" || preset.type === "cornerWall" || preset.type === "L" || preset.type === "C") {
    return "corner";
  }
  if (preset.category === "wall" || preset.type === "wall" || preset.type === "openWall") return "wall";
  if (preset.category === "wardrobe") return "wardrobe";
  if (preset.category === "media") return "media";
  if (preset.category === "tall" || preset.type === "tall") return "tall";
  return "base";
}

export function getCabinetCategoryColors(cab: Cabinet, isDark: boolean) {
  const cat = resolveCabinetColorCategory(cab);
  const entry = ROOM_CATEGORY_PALETTE[cat];
  return {
    category: cat,
    entry,
    fill: isDark ? entry.fillDark : entry.fillLight,
    stroke: isDark ? entry.strokeDark : entry.strokeLight,
    text: isDark ? entry.textDark : entry.textLight,
    swatch: entry.swatchHex,
  };
}

export const ROOM_LEGEND_ITEMS: {
  id: string;
  label: string;
  color: string;
}[] = [
  { id: "base", label: "Base", color: ROOM_CATEGORY_PALETTE.base.swatchHex },
  { id: "wall", label: "Upper", color: ROOM_CATEGORY_PALETTE.wall.swatchHex },
  { id: "tall", label: "Tall", color: ROOM_CATEGORY_PALETTE.tall.swatchHex },
  { id: "corner", label: "Corner", color: ROOM_CATEGORY_PALETTE.corner.swatchHex },
  { id: "sink", label: "Sink", color: ROOM_CATEGORY_PALETTE.sink.swatchHex },
  { id: "cooktop", label: "Hob", color: ROOM_CATEGORY_PALETTE.cooktop.swatchHex },
  { id: "door", label: "Door", color: "#f59e0b" },
  { id: "window", label: "Window", color: "#38bdf8" },
];
