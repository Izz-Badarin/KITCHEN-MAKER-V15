import type { Cabinet, ProjectInfo, RoomConfig, Settings } from "../types";
import { migrateCabinet, migrateSettings } from "./defaults";
import { getRoomDimensions } from "./roomPlanner";

export type EasyProjectKind = "kitchen" | "dressing";
export type EasyMaterialTrack = "wood" | "alumetal";

export interface EasyWarningItem {
  id: string;
  cabinetId?: string;
  severity: "warn" | "info";
  messageEn: string;
  messageAr: string;
}

export interface EasyAlumetalPreset {
  id: string;
  nameEn: string;
  nameAr: string;
  frameColor: string;
  frontColor: string;
  glassColor: string;
  glassOpacity: number;
}

/** Clean aluminum-frame ("Alumetal") door finish presets tailored for Easy Mode. */
export const EASY_ALUMETAL_PRESETS: EasyAlumetalPreset[] = [
  {
    id: "alu-champagne",
    nameEn: "Champagne Frame",
    nameAr: "فريم شامبين",
    frameColor: "#c5b08a",
    frontColor: "#d9ccb4",
    glassColor: "#dde7ec",
    glassOpacity: 0.45,
  },
  {
    id: "alu-matte-black",
    nameEn: "Matte Black Frame",
    nameAr: "فريم أسود مط",
    frameColor: "#1e2329",
    frontColor: "#2d333b",
    glassColor: "#6e7a86",
    glassOpacity: 0.55,
  },
  {
    id: "alu-silver",
    nameEn: "Anodized Silver",
    nameAr: "فريم فضي أنودايزد",
    frameColor: "#b8c0c9",
    frontColor: "#d4dae0",
    glassColor: "#e4edf2",
    glassOpacity: 0.42,
  },
  {
    id: "alu-bronze",
    nameEn: "Smoked Bronze",
    nameAr: "فريم برونزي مدخن",
    frameColor: "#5c4a3e",
    frontColor: "#786254",
    glassColor: "#8b796c",
    glassOpacity: 0.5,
  },
  {
    id: "alu-white",
    nameEn: "Powder White",
    nameAr: "فريم أبيض بودر",
    frameColor: "#eceef0",
    frontColor: "#f7f8f9",
    glassColor: "#edf3f7",
    glassOpacity: 0.4,
  },
  {
    id: "alu-graphite",
    nameEn: "Titanium Grey",
    nameAr: "فريم رمادي تيتانيوم",
    frameColor: "#596069",
    frontColor: "#747c86",
    glassColor: "#98a4b0",
    glassOpacity: 0.48,
  },
];

function cabFootprint(cab: Cabinet): { x1: number; z1: number; x2: number; z2: number } {
  const x = cab.plan?.x ?? cab.layout?.x ?? 0;
  const z = cab.plan?.z ?? 0;
  const rotDeg = ((cab.plan?.rotDeg ?? 0) % 360 + 360) % 360;
  const swapped = Math.round(rotDeg / 90) % 2 !== 0;
  const fw = swapped ? cab.depth : cab.width;
  const fd = swapped ? cab.width : cab.depth;
  return { x1: x, z1: z, x2: x + fw, z2: z + fd };
}

/**
 * Plain-language real-time warnings for Easy Mode:
 * checks room width/depth overflow, ceiling height overflow, and base/tall floor overlaps.
 */
export function computeEasyWarnings(cabinets: Cabinet[], room: RoomConfig): EasyWarningItem[] {
  const warnings: EasyWarningItem[] = [];
  if (cabinets.length === 0) return warnings;

  const dims = getRoomDimensions(room);
  const tol = 10; // mm tolerance

  for (const cab of cabinets) {
    const fp = cabFootprint(cab);
    const topY = (cab.layout?.y ?? 0) + cab.height;
    if (fp.x1 < -tol || fp.z1 < -tol || fp.x2 > dims.width + tol || fp.z2 > dims.depth + tol) {
      warnings.push({
        id: `oob-${cab.id}`,
        cabinetId: cab.id,
        severity: "warn",
        messageEn: `${cab.name} extends outside the room walls (${dims.width}×${dims.depth} mm).`,
        messageAr: `الوحدة "${cab.name}" تتجاوز حدود الغرفة (${dims.width}×${dims.depth} مم).`,
      });
    }
    if (topY > dims.height + tol) {
      warnings.push({
        id: `ceil-${cab.id}`,
        cabinetId: cab.id,
        severity: "warn",
        messageEn: `${cab.name} is taller than the ceiling (${dims.height} mm).`,
        messageAr: `الوحدة "${cab.name}" أعلى من ارتفاع السقف (${dims.height} مم).`,
      });
    }
  }

  // Pairwise floor overlap check (skip wall-mounted vs floor-mounted collisions)
  const floorLike = cabinets.filter((c) => (c.layout?.y ?? 0) < 1000);
  for (let i = 0; i < floorLike.length; i++) {
    const a = floorLike[i];
    const fa = cabFootprint(a);
    for (let j = i + 1; j < floorLike.length; j++) {
      const b = floorLike[j];
      const fb = cabFootprint(b);
      const overlapX = Math.min(fa.x2, fb.x2) - Math.max(fa.x1, fb.x1);
      const overlapZ = Math.min(fa.z2, fb.z2) - Math.max(fa.z1, fb.z1);
      if (overlapX > 25 && overlapZ > 25) {
        warnings.push({
          id: `ovl-${a.id}-${b.id}`,
          cabinetId: b.id,
          severity: "warn",
          messageEn: `${a.name} overlaps ${b.name} by ${Math.round(overlapX)} mm.`,
          messageAr: `تداخل بين "${a.name}" و"${b.name}" بمقدار ${Math.round(overlapX)} مم.`,
        });
      }
    }
  }

  return warnings.slice(0, 6);
}

const MAX_IMPORT_CABINETS = 500;

export function parseEasyProjectJson(
  text: string,
  fallbackProject: ProjectInfo,
  fallbackSettings: Settings,
): { ok: true; cabinets: Cabinet[]; project: ProjectInfo; settings: Settings } | { ok: false; error: string } {
  try {
    const raw = JSON.parse(text) as Record<string, unknown>;
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.cabinets)) {
      return { ok: false, error: "File does not contain a valid project cabinet list." };
    }
    const cabinets = raw.cabinets
      .slice(0, MAX_IMPORT_CABINETS)
      .filter((c): c is Cabinet => Boolean(c && typeof c === "object"))
      .map((c) => migrateCabinet(c));
    const rawProj = raw.project && typeof raw.project === "object" ? (raw.project as Partial<ProjectInfo>) : {};
    const project: ProjectInfo = {
      ...fallbackProject,
      ...rawProj,
      name: typeof rawProj.name === "string" && rawProj.name.trim() ? rawProj.name.trim() : fallbackProject.name,
    };
    const settings =
      raw.settings && typeof raw.settings === "object"
        ? migrateSettings(raw.settings as Partial<Settings>)
        : fallbackSettings;
    return { ok: true, cabinets, project, settings };
  } catch {
    return { ok: false, error: "Could not read project file — please choose a valid .json export." };
  }
}

export function isKitchenCabinetChoice(presetId: string): boolean {
  return !presetId.startsWith("wardrobe-");
}

export function isDressingCabinetChoice(presetId: string): boolean {
  return (
    presetId.startsWith("wardrobe-") ||
    presetId === "tall-pantry-drawers" ||
    presetId === "base-3-drawers" ||
    presetId === "base-double-door" ||
    presetId === "base-corner"
  );
}
