import type { Cabinet, DoorMaterial, DoorSpec, MdfFinish, RoomConfig, Settings } from "../types";

export type FinishSurfaceKind = "matte" | "wood" | "satin";

export interface CabinetFinishPreset {
  id: string;
  name: string;
  category: FinishSurfaceKind;
  color: string;
  /** Subtle secondary grain/sheen hint shown on UI swatches */
  accentHex?: string;
  woodGrain?: boolean;
  roughness: number;
  metalness: number;
  clearcoat?: number;
  /** Best matching MDF finish when generating cut-list / CNC metadata */
  mdfFinish: MdfFinish;
}

export interface CountertopPreset {
  id: string;
  name: string;
  category: "quartz" | "stone" | "wood";
  color: string;
}

export interface KitchenStudioTheme {
  id: string;
  name: string;
  subtitle: string;
  frontColor: string;
  frontScope: "all" | "fronts";
  doorMaterial: DoorMaterial;
  mdfFinish: MdfFinish;
  carcassName: string;
  carcassColor: string;
  carcassSolid: boolean;
  countertopName: string;
  countertopColor: string;
}

export const CABINET_FINISH_PRESETS: CabinetFinishPreset[] = [
  // Architectural Mattes
  {
    id: "matte-alpine",
    name: "Alpine Matte White",
    category: "matte",
    color: "#f4f3ef",
    roughness: 0.62,
    metalness: 0.02,
    clearcoat: 0.05,
    mdfFinish: "white",
  },
  {
    id: "matte-cashmere",
    name: "Warm Cashmere",
    category: "matte",
    color: "#ddd4c8",
    roughness: 0.64,
    metalness: 0.02,
    clearcoat: 0.05,
    mdfFinish: "white",
  },
  {
    id: "matte-greige",
    name: "Pebble Greige",
    category: "matte",
    color: "#c3bcb2",
    roughness: 0.64,
    metalness: 0.02,
    clearcoat: 0.05,
    mdfFinish: "white",
  },
  {
    id: "matte-sage",
    name: "Sage Mist",
    category: "matte",
    color: "#8fa597",
    roughness: 0.65,
    metalness: 0.02,
    clearcoat: 0.05,
    mdfFinish: "white",
  },
  {
    id: "matte-eucalyptus",
    name: "Eucalyptus Olive",
    category: "matte",
    color: "#5e7461",
    roughness: 0.65,
    metalness: 0.02,
    clearcoat: 0.05,
    mdfFinish: "white",
  },
  {
    id: "matte-slate-blue",
    name: "Slate Blue",
    category: "matte",
    color: "#4b6178",
    roughness: 0.58,
    metalness: 0.03,
    clearcoat: 0.08,
    mdfFinish: "white",
  },
  {
    id: "matte-navy",
    name: "Fjord Navy",
    category: "matte",
    color: "#29435c",
    roughness: 0.58,
    metalness: 0.03,
    clearcoat: 0.08,
    mdfFinish: "white",
  },
  {
    id: "matte-graphite",
    name: "Graphite Charcoal",
    category: "matte",
    color: "#333a44",
    roughness: 0.56,
    metalness: 0.04,
    clearcoat: 0.08,
    mdfFinish: "white",
  },
  {
    id: "matte-obsidian",
    name: "Obsidian Black",
    category: "matte",
    color: "#1e242c",
    roughness: 0.54,
    metalness: 0.05,
    clearcoat: 0.08,
    mdfFinish: "white",
  },

  // Natural Woods & Veneers
  {
    id: "wood-birch",
    name: "Nordic Birch",
    category: "wood",
    color: "#decbb0",
    accentHex: "#c5ac88",
    woodGrain: true,
    roughness: 0.72,
    metalness: 0.02,
    mdfFinish: "oak",
  },
  {
    id: "wood-white-oak",
    name: "Natural White Oak",
    category: "wood",
    color: "#c29b6c",
    accentHex: "#9e7749",
    woodGrain: true,
    roughness: 0.74,
    metalness: 0.02,
    mdfFinish: "oak",
  },
  {
    id: "wood-honey-teak",
    name: "Honey Teak",
    category: "wood",
    color: "#9e6b3b",
    accentHex: "#784d25",
    woodGrain: true,
    roughness: 0.72,
    metalness: 0.02,
    mdfFinish: "oak",
  },
  {
    id: "wood-walnut",
    name: "Warm Walnut",
    category: "wood",
    color: "#6e4c36",
    accentHex: "#4d3221",
    woodGrain: true,
    roughness: 0.7,
    metalness: 0.03,
    mdfFinish: "oak",
  },
  {
    id: "wood-smoked-ash",
    name: "Smoked Ash",
    category: "wood",
    color: "#4f433b",
    accentHex: "#362c25",
    woodGrain: true,
    roughness: 0.72,
    metalness: 0.03,
    mdfFinish: "oak",
  },

  // Satin & Metallic Lacquers
  {
    id: "satin-gloss-white",
    name: "High-Gloss White",
    category: "satin",
    color: "#fafbfc",
    roughness: 0.18,
    metalness: 0.04,
    clearcoat: 0.65,
    mdfFinish: "white",
  },
  {
    id: "satin-champagne",
    name: "Satin Champagne",
    category: "satin",
    color: "#cfc5b4",
    roughness: 0.28,
    metalness: 0.16,
    clearcoat: 0.42,
    mdfFinish: "white",
  },
  {
    id: "satin-pewter",
    name: "Brushed Pewter",
    category: "satin",
    color: "#7a828c",
    roughness: 0.3,
    metalness: 0.38,
    clearcoat: 0.35,
    mdfFinish: "white",
  },
  {
    id: "satin-bronze",
    name: "Bronze Anthracite",
    category: "satin",
    color: "#5a4a3f",
    roughness: 0.28,
    metalness: 0.42,
    clearcoat: 0.38,
    mdfFinish: "white",
  },
];

export const COUNTERTOP_FINISH_PRESETS: CountertopPreset[] = [
  { id: "ct-quartz-compact", name: "Compact Quartz 38mm", category: "quartz", color: "#cbd5e1" },
  { id: "ct-calacatta", name: "Calacatta White", category: "quartz", color: "#f1f5f9" },
  { id: "ct-travertine", name: "Warm Travertine", category: "stone", color: "#e2d8c8" },
  { id: "ct-concrete", name: "Natural Concrete", category: "stone", color: "#94a3b8" },
  { id: "ct-butcher-oak", name: "Warm Butcher Oak", category: "wood", color: "#b78a58" },
  { id: "ct-pietra", name: "Pietra Grey Quartz", category: "stone", color: "#64748b" },
  { id: "ct-basalt", name: "Charcoal Basalt", category: "stone", color: "#2b3441" },
];

export const KITCHEN_STUDIO_THEMES: KitchenStudioTheme[] = [
  {
    id: "scandi-oak-white",
    name: "Scandi Oak & Alpine",
    subtitle: "Matte white fronts · Oak carcass",
    frontColor: "#f4f3ef",
    frontScope: "fronts",
    doorMaterial: "mdf",
    mdfFinish: "white",
    carcassName: "Natural White Oak",
    carcassColor: "#c29b6c",
    carcassSolid: false,
    countertopName: "Calacatta White",
    countertopColor: "#f1f5f9",
  },
  {
    id: "sage-oak",
    name: "Sage & Warm Oak",
    subtitle: "Sage mist fronts · Oak carcass",
    frontColor: "#8fa597",
    frontScope: "fronts",
    doorMaterial: "mdf",
    mdfFinish: "white",
    carcassName: "Natural White Oak",
    carcassColor: "#c29b6c",
    carcassSolid: false,
    countertopName: "Warm Travertine",
    countertopColor: "#e2d8c8",
  },
  {
    id: "cashmere-walnut",
    name: "Cashmere & Walnut",
    subtitle: "Warm cashmere · Walnut grain",
    frontColor: "#ddd4c8",
    frontScope: "fronts",
    doorMaterial: "mdf",
    mdfFinish: "white",
    carcassName: "Warm Walnut",
    carcassColor: "#6e4c36",
    carcassSolid: false,
    countertopName: "Calacatta White",
    countertopColor: "#f1f5f9",
  },
  {
    id: "navy-studio",
    name: "Fjord Navy Studio",
    subtitle: "Deep navy matte · White box",
    frontColor: "#29435c",
    frontScope: "fronts",
    doorMaterial: "mdf",
    mdfFinish: "white",
    carcassName: "Plywood White",
    carcassColor: "#f2f1ed",
    carcassSolid: true,
    countertopName: "Calacatta White",
    countertopColor: "#f1f5f9",
  },
  {
    id: "natural-timber",
    name: "Full Natural Oak",
    subtitle: "Bookmatched oak fronts & box",
    frontColor: "#c29b6c",
    frontScope: "all",
    doorMaterial: "poly",
    mdfFinish: "oak",
    carcassName: "Natural White Oak",
    carcassColor: "#c29b6c",
    carcassSolid: false,
    countertopName: "Natural Concrete",
    countertopColor: "#94a3b8",
  },
  {
    id: "graphite-architect",
    name: "Graphite Architectural",
    subtitle: "Charcoal matte · Basalt top",
    frontColor: "#333a44",
    frontScope: "all",
    doorMaterial: "mdf",
    mdfFinish: "white",
    carcassName: "Smoked Ash",
    carcassColor: "#4f433b",
    carcassSolid: false,
    countertopName: "Pietra Grey Quartz",
    countertopColor: "#64748b",
  },
];

export function findCabinetFinishPreset(color?: string | null): CabinetFinishPreset | null {
  if (!color) return null;
  const norm = color.trim().toLowerCase();
  return CABINET_FINISH_PRESETS.find((p) => p.color.toLowerCase() === norm) ?? null;
}

export function isValidHexColor(hex?: string | null): hex is string {
  return !!hex && /^#[0-9a-f]{6}$/i.test(hex.trim());
}

/** Return high-contrast dark or light ink hex for labels rendered on top of any cabinet hex fill. */
export function contrastTextForHex(hex: string, fallback = "#0f172a"): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return fallback;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return lum > 0.36 ? "#0f172a" : "#f8fafc";
}

/** Determine the primary door material present on a cabinet (for inspector display). */
export function primaryCabinetDoorMaterial(cab: Cabinet): DoorMaterial | "mixed" {
  const mats = new Set<DoorMaterial>();
  for (const r of cab.rows ?? []) {
    for (const c of r.columns ?? []) {
      if (c.door) mats.add(c.door.material);
    }
  }
  if (mats.size === 0) {
    if (cab.fullDoor && cab.fullDoor !== "off") {
      return cab.fullDoor.startsWith("glass") ? "glass" : "mdf";
    }
    return "mdf";
  }
  if (mats.size === 1) return [...mats][0]!;
  return "mixed";
}

export function primaryCabinetMdfFinish(cab: Cabinet, fallback: MdfFinish = "white"): MdfFinish {
  for (const r of cab.rows ?? []) {
    for (const c of r.columns ?? []) {
      if (c.door?.material === "mdf") return c.door.finish ?? fallback;
    }
  }
  for (const cv of cab.covers ?? []) {
    if (cv.mat === "mdf") return cv.finish ?? fallback;
  }
  return fallback;
}

export function applyCabinetFinishColor(
  cab: Cabinet,
  color: string | null | undefined,
  scope?: "all" | "fronts",
): Cabinet {
  const resolvedColor = color && isValidHexColor(color) ? color : undefined;
  const resolvedScope = scope ?? cab.roomFinishScope ?? "all";
  const preset = findCabinetFinishPreset(resolvedColor);
  const nextMdfFinish = preset?.mdfFinish;

  const updateDoor = (door: DoorSpec | null): DoorSpec | null => {
    if (!door || !nextMdfFinish || door.material !== "mdf") return door;
    return { ...door, finish: nextMdfFinish };
  };

  return {
    ...cab,
    roomFinishColor: resolvedColor,
    roomFinishScope: resolvedColor ? resolvedScope : undefined,
    plan: cab.plan ? { ...cab.plan, finishColor: undefined } : cab.plan,
    ...(nextMdfFinish
      ? {
          rows: (cab.rows ?? []).map((row) => ({
            ...row,
            columns: (row.columns ?? []).map((col) => ({
              ...col,
              door: updateDoor(col.door),
            })),
          })),
          covers: (cab.covers ?? []).map((cv) =>
            cv.mat === "mdf" ? { ...cv, finish: nextMdfFinish } : cv,
          ),
        }
      : {}),
  };
}

export function applyCabinetDoorMaterial(
  cab: Cabinet,
  material: DoorMaterial,
  S: Settings,
  mdfFinish?: MdfFinish,
): Cabinet {
  const resolvedMdfFinish = mdfFinish ?? S.mdfFinish ?? "white";
  const nextFullDoor = (() => {
    if (!cab.fullDoor || cab.fullDoor === "off") return cab.fullDoor;
    const suffix = cab.fullDoor.includes("-") ? `-${cab.fullDoor.split("-")[1]}` : "";
    if (material === "glass") return (`glass${suffix}` as Cabinet["fullDoor"]);
    return (`mdf${suffix}` as Cabinet["fullDoor"]);
  })();

  return {
    ...cab,
    fullDoor: nextFullDoor,
    rows: (cab.rows ?? []).map((row) => ({
      ...row,
      columns: (row.columns ?? []).map((col) => ({
        ...col,
        door: col.door
          ? {
              ...col.door,
              material,
              finish: material === "mdf" ? resolvedMdfFinish : col.door.finish,
            }
          : col.door,
        drawers: (col.drawers ?? []).map((dr) =>
          material === "mdf" && !dr.hidden ? { ...dr, frontMdf: dr.frontMdf } : dr,
        ),
      })),
    })),
    covers: (cab.covers ?? []).map((cv) =>
      material === "poly"
        ? { ...cv, mat: "plywood" as const, matId: cab.matId ?? S.defaultPlyId }
        : material === "mdf"
          ? { ...cv, mat: "mdf" as const, finish: resolvedMdfFinish }
          : cv,
    ),
  };
}

/**
 * Ensures a named plywood material exists in `settings.plyMaterials` (or updates
 * an existing matching entry) and returns `{ nextSettings, matId }` so layout
 * wood selections also carry real manufacturing material IDs.
 */
export function ensurePlywoodMaterialInSettings(
  settings: Settings,
  name: string,
  color: string,
  solid: boolean,
): { nextSettings: Settings; matId: string } {
  const existing = (settings.plyMaterials ?? []).find(
    (m) => m.name.trim().toLowerCase() === name.trim().toLowerCase(),
  );
  if (existing) {
    const nextMats = settings.plyMaterials.map((m) =>
      m.id === existing.id ? { ...m, color, solid } : m,
    );
    return {
      nextSettings: { ...settings, plyMaterials: nextMats },
      matId: existing.id,
    };
  }
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const matId = `ply-${slug || Date.now().toString(36)}`;
  const uniqueId = (settings.plyMaterials ?? []).some((m) => m.id === matId)
    ? `${matId}-${Date.now().toString(36)}`
    : matId;
  return {
    nextSettings: {
      ...settings,
      plyMaterials: [
        ...(settings.plyMaterials ?? []),
        { id: uniqueId, name, color, opacity: 1, solid, grainRot: solid ? undefined : 90 },
      ],
    },
    matId: uniqueId,
  };
}

export function applyStudioThemeToProject(
  theme: KitchenStudioTheme,
  cabinets: Cabinet[],
  settings: Settings,
  room: RoomConfig,
): { cabinets: Cabinet[]; settings: Settings; room: RoomConfig } {
  const matId = settings.defaultPlyId;
  const nextPlyMats = (settings.plyMaterials ?? []).map((m) =>
    m.id === matId ? { ...m, color: theme.carcassColor, solid: theme.carcassSolid } : m,
  );
  const updatedSettings: Settings = {
    ...settings,
    plyMaterials: nextPlyMats,
    colorPlywood: theme.carcassColor,
    mdfFinish: theme.mdfFinish,
    colorMdf: theme.frontColor,
  };
  const updatedCabinets = cabinets.map((c) => {
    const withMat = { ...c, matId };
    const withDoors = applyCabinetDoorMaterial(withMat, theme.doorMaterial, updatedSettings, theme.mdfFinish);
    return applyCabinetFinishColor(withDoors, theme.frontColor, theme.frontScope);
  });
  const updatedRoom: RoomConfig = {
    ...room,
    roomColorMode: "finish",
    countertop: {
      ...room.countertop,
      enabled: true,
      materialName: theme.countertopName,
      color: theme.countertopColor,
    },
  };
  return {
    cabinets: updatedCabinets,
    settings: updatedSettings,
    room: updatedRoom,
  };
}
