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
    swatchHex: "#9a6b3e",
    fillDark: "#3e2e1f",
    strokeDark: "#d4a36a",
    textDark: "#f6ebd9",
    fillLight: "#eedec8",
    strokeLight: "#8a5a2b",
    textLight: "#3b2612",
    carcass3D: "#8a6642",
    front3D: "#c69c6d",
    accent3D: "#e6cca8",
  },
  sink: {
    id: "sink",
    label: "Sink Base",
    shortLabel: "Sink",
    swatchHex: "#2c7a7b",
    fillDark: "#193a3c",
    strokeDark: "#5ec4c6",
    textDark: "#d6f5f5",
    fillLight: "#cdeaea",
    strokeLight: "#1f6264",
    textLight: "#113738",
    carcass3D: "#2b5f61",
    front3D: "#4f9a9c",
    accent3D: "#9fd6d7",
  },
  cooktop: {
    id: "cooktop",
    label: "Cooktop / Hob",
    shortLabel: "Hob",
    swatchHex: "#b45309",
    fillDark: "#4a2713",
    strokeDark: "#e69454",
    textDark: "#fde7d3",
    fillLight: "#f6dcc4",
    strokeLight: "#9a4110",
    textLight: "#431a06",
    carcass3D: "#7c3f1d",
    front3D: "#c26d35",
    accent3D: "#edb283",
  },
  wall: {
    id: "wall",
    label: "Wall / Upper",
    shortLabel: "Upper",
    swatchHex: "#5f7f6d",
    fillDark: "#24362d",
    strokeDark: "#8fb7a1",
    textDark: "#e2f0e8",
    fillLight: "#dce8e1",
    strokeLight: "#456353",
    textLight: "#1f3228",
    carcass3D: "#526d5e",
    front3D: "#89a896",
    accent3D: "#bfd4c7",
  },
  tall: {
    id: "tall",
    label: "Tall / Pantry",
    shortLabel: "Tall",
    swatchHex: "#b0843c",
    fillDark: "#443418",
    strokeDark: "#e0b66d",
    textDark: "#f9eed8",
    fillLight: "#f3e5c7",
    strokeLight: "#8c6525",
    textLight: "#3b290d",
    carcass3D: "#7c5f2c",
    front3D: "#c49a52",
    accent3D: "#e8cf9d",
  },
  fridge: {
    id: "fridge",
    label: "Fridge Housing",
    shortLabel: "Fridge",
    swatchHex: "#5a687c",
    fillDark: "#272e39",
    strokeDark: "#9db0c9",
    textDark: "#e6edf6",
    fillLight: "#dce2eb",
    strokeLight: "#435063",
    textLight: "#1f2733",
    carcass3D: "#4a5568",
    front3D: "#8594a8",
    accent3D: "#cbd5e1",
  },
  corner: {
    id: "corner",
    label: "Corner Unit",
    shortLabel: "Corner",
    swatchHex: "#7c6579",
    fillDark: "#362b35",
    strokeDark: "#bda1ba",
    textDark: "#f2e8f1",
    fillLight: "#e9dfea",
    strokeLight: "#604b5e",
    textLight: "#2e212c",
    carcass3D: "#5d4b5b",
    front3D: "#988095",
    accent3D: "#d2c2d0",
  },
  appliance: {
    id: "appliance",
    label: "Oven / Appliance",
    shortLabel: "Oven",
    swatchHex: "#9b4d48",
    fillDark: "#442321",
    strokeDark: "#d88a84",
    textDark: "#f9e3e1",
    fillLight: "#f3d8d6",
    strokeLight: "#7c3733",
    textLight: "#3c1715",
    carcass3D: "#6b3835",
    front3D: "#ad6762",
    accent3D: "#e2b2ae",
  },
  wardrobe: {
    id: "wardrobe",
    label: "Wardrobe / Closet",
    shortLabel: "Wardrobe",
    swatchHex: "#736353",
    fillDark: "#322b24",
    strokeDark: "#bfa992",
    textDark: "#f1eae2",
    fillLight: "#e8dfd5",
    strokeLight: "#594b3e",
    textLight: "#2d251d",
    carcass3D: "#665748",
    front3D: "#a6927d",
    accent3D: "#d9cbbd",
  },
  media: {
    id: "media",
    label: "Media / Bookcase",
    shortLabel: "Living",
    swatchHex: "#6e7361",
    fillDark: "#2d3028",
    strokeDark: "#b2b8a2",
    textDark: "#eceee6",
    fillLight: "#e3e5dc",
    strokeLight: "#505445",
    textLight: "#25281f",
    carcass3D: "#575b4b",
    front3D: "#939883",
    accent3D: "#cdd1c3",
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
      floorFill: "rgba(34, 30, 26, 0.78)",
      floor3D: "#24211d",
      wallStroke: "#6d6357",
      wallSelected: "#e0a458",
      wallEdge: "#9d9182",
      wall3D: "#3c3630",
      wallCap3D: "#7d7265",
      doorFill: "rgba(217, 155, 67, 0.22)",
      doorStroke: "#e0a458",
      doorSwing: "#e6ba7d",
      door3DLeaf: "#9c6d42",
      door3DFrame: "#574d42",
      windowFill: "rgba(79, 209, 197, 0.16)",
      windowStroke: "#4fd1c5",
      windowGlass: "#81e6d9",
      window3DGlass: "#76b9c2",
      window3DFrame: "#3b352f",
      archwayStroke: "#8fb7a1",
      archwayFill: "rgba(143, 183, 161, 0.14)",
      archway3DFrame: "#5f7f6d",
      countertopFill: "rgba(224, 164, 88, 0.12)",
      countertopStroke: "#e0a458",
      sinkCutoutFill: "rgba(94, 196, 198, 0.22)",
      sinkCutoutStroke: "#5ec4c6",
      hobCutoutFill: "rgba(230, 148, 84, 0.22)",
      hobCutoutStroke: "#e69454",
      fillerFill: "rgba(224, 164, 88, 0.3)",
      fillerStroke: "#e6ba7d",
      filler3D: "#c49a52",
      frontIndicator: "#e0a458",
    };
  }
  return {
    floorFill: "rgba(232, 224, 212, 0.62)",
    floor3D: "#e3dcd1",
    wallStroke: "#4a4238",
    wallSelected: "#a85b14",
    wallEdge: "#2b251f",
    wall3D: "#d8d0c4",
    wallCap3D: "#7a6f62",
    doorFill: "rgba(168, 91, 20, 0.16)",
    doorStroke: "#92400e",
    doorSwing: "#b45309",
    door3DLeaf: "#b8875a",
    door3DFrame: "#4a4238",
    windowFill: "rgba(15, 118, 110, 0.14)",
    windowStroke: "#0f766e",
    windowGlass: "#2c7a7b",
    window3DGlass: "#93c5cc",
    window3DFrame: "#3b352f",
    archwayStroke: "#456353",
    archwayFill: "rgba(95, 127, 109, 0.14)",
    archway3DFrame: "#5f7f6d",
    countertopFill: "rgba(168, 91, 20, 0.08)",
    countertopStroke: "#a85b14",
    sinkCutoutFill: "rgba(44, 122, 123, 0.18)",
    sinkCutoutStroke: "#1f6264",
    hobCutoutFill: "rgba(180, 83, 9, 0.18)",
    hobCutoutStroke: "#9a4110",
    fillerFill: "rgba(176, 132, 60, 0.25)",
    fillerStroke: "#8c6525",
    filler3D: "#b0843c",
    frontIndicator: "#a85b14",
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
