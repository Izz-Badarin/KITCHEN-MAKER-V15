import type {
  BlackFrameGlassConfig,
  Cabinet,
  DecorativeEngravingConfig,
  DimensionVisibilityConfig,
  DoorSpec,
  IntegratedHandleFinish,
  PanelItem,
  Part,
  Settings,
  VisualDoorHandleConfig,
} from "../types";
import { resolveCabinetMethod } from "./polyboard";
import { kickH } from "./model";

/* ============================================================================
 *  1. Assembly Construction Color Coding (Amber overpass / Slate inner)
 * ========================================================================== */

export type ConstructionRole = "overpass" | "inner" | "back" | "front" | "other";

export type ConstructionRuleKind =
  | "horizontal-overpass"
  | "vertical-overpass"
  | "mixed";

export const CONSTRUCTION_COLORS = {
  /** Confirmed palette: Amber for overpass (load-bearing/full-span) panels */
  overpass: "#d97706",
  overpassLight: "#f59e0b",
  overpassFill: "#fef3c7",
  overpassStroke: "#92400e",
  /** Confirmed palette: Slate neutral for inner (underpass/between) panels */
  inner: "#64748b",
  innerLight: "#94a3b8",
  innerFill: "#f1f5f9",
  innerStroke: "#334155",
  /** Subtle neutral for back panels */
  back: "#94a3b8",
  backFill: "#e2e8f0",
  backStroke: "#475569",
  /** Subtle blue-slate for doors / drawer fronts */
  front: "#0284c7",
  frontFill: "#e0f2fe",
  frontStroke: "#0369a1",
} as const;

export interface ConstructionRoleSummary {
  methodId: string;
  methodName: string;
  topPriority: "overpass" | "underpass";
  bottomPriority: "overpass" | "underpass";
  ruleKind: ConstructionRuleKind;
  shortLabel: string;
  label: string;
  description: string;
  overpassLabel: string;
  innerLabel: string;
  roleOfPanel: (panelKeyOrName: string | undefined | null) => ConstructionRole;
  roleOfPart: (part: Pick<Part, "panelKey" | "name">) => ConstructionRole;
}

/**
 * Determine panel assembly roles from the cabinet's real manufacturing method
 * construction rules (topPriority / bottomPriority), never from visual shape alone.
 */
export function resolveCabinetConstructionRoles(
  cab: Cabinet,
  S: Settings,
): ConstructionRoleSummary {
  const method = resolveCabinetMethod(cab, S);
  const topPriority: "overpass" | "underpass" =
    method.structure.topPriority === "overpass" ? "overpass" : "underpass";
  const bottomPriority: "overpass" | "underpass" =
    method.structure.bottomPriority === "overpass" ? "overpass" : "underpass";

  let ruleKind: ConstructionRuleKind;
  let shortLabel: string;
  let label: string;
  let description: string;
  let overpassLabel: string;
  let innerLabel: string;

  if (topPriority === "overpass" && bottomPriority === "overpass") {
    ruleKind = "horizontal-overpass";
    shortLabel = "Bottom/Top Overpass (H-33)";
    label = "Horizontal-Overpass Construction (H-33 / Top & Bottom)";
    description =
      "Top & Bottom panels run full cabinet width (W). Left & Right sides sit between them (H − 2T, e.g. H-33).";
    overpassLabel = "Top & Bottom (full width W)";
    innerLabel = "Sides, dividers & shelves (between)";
  } else if (topPriority === "underpass" && bottomPriority === "underpass") {
    ruleKind = "vertical-overpass";
    shortLabel = "Sides Overpass (Full H)";
    label = "Vertical-Overpass Construction (Full-Height Sides)";
    description =
      "Left & Right side panels run full box height (H). Top & Bottom sit between sides (W − 2T).";
    overpassLabel = "Left & Right Sides (full height H)";
    innerLabel = "Top, bottom, dividers & shelves (between)";
  } else {
    ruleKind = "mixed";
    shortLabel = topPriority === "overpass" ? "Top Overpass / Mixed" : "Bottom Overpass / Mixed";
    label = `Mixed Overpass (Top: ${topPriority}, Bottom: ${bottomPriority})`;
    description = `Top panel is ${topPriority}; Bottom panel is ${bottomPriority}. Overpass panels carry full span.`;
    overpassLabel =
      topPriority === "overpass"
        ? "Top (full width) & Bottom-side joints"
        : "Bottom (full width) & Top-side joints";
    innerLabel = "Underpass carcass panels";
  }

  const roleOfPanel = (panelKeyOrName: string | undefined | null): ConstructionRole => {
    const raw = (panelKeyOrName ?? "").toLowerCase().trim();
    if (!raw) return "other";

    // Explicit panelKey matching first (highest accuracy)
    if (raw === "top" || raw === "top-rail-front" || raw === "top-rail-back" || raw.startsWith("box:") && raw.endsWith(":top")) {
      return topPriority === "overpass" ? "overpass" : "inner";
    }
    if (raw === "bottom" || raw === "bottom-rail-front" || raw === "bottom-rail-back" || (raw.startsWith("box:") && raw.endsWith(":bottom"))) {
      return bottomPriority === "overpass" ? "overpass" : "inner";
    }
    if (raw === "side-left" || raw === "side-right" || raw === "side-l" || raw === "side-r" || raw.includes("side-l") || raw.includes("side-r")) {
      return ruleKind === "vertical-overpass" ? "overpass" : "inner";
    }
    if (raw.startsWith("back") || raw.includes("back panel")) return "back";
    if (raw.startsWith("door") || raw.startsWith("drawer-front")) return "front";
    if (
      raw.startsWith("shelf") ||
      raw.startsWith("upright") ||
      raw.startsWith("divider") ||
      raw.startsWith("row:") ||
      raw.includes("rail")
    ) {
      return "inner";
    }

    // Fallback: match canonical generated part names
    if (raw.includes("back panel") || raw === "back" || raw.startsWith("back ")) return "back";
    if (raw.includes("door") || raw.includes("drawer front")) return "front";
    if (raw.includes("top panel") || raw === "top" || raw.includes("box top")) {
      return topPriority === "overpass" ? "overpass" : "inner";
    }
    if (raw.includes("bottom panel") || raw === "bottom" || raw.includes("box bottom")) {
      return bottomPriority === "overpass" ? "overpass" : "inner";
    }
    if (raw.includes("side panel") || raw.startsWith("side ") || raw === "left side" || raw === "right side" || raw.includes("box left side") || raw.includes("box right side")) {
      return ruleKind === "vertical-overpass" ? "overpass" : "inner";
    }
    if (raw.includes("shelf") || raw.includes("divider") || raw.includes("upright") || raw.includes("partition") || raw.includes("stretcher") || raw.includes("rail")) {
      return "inner";
    }
    if (raw.includes("kick") || raw.includes("plinth") || raw.includes("toe")) return "inner";
    if (raw.includes("cover")) return "other";
    return "other";
  };

  const roleOfPart = (part: Pick<Part, "panelKey" | "name">): ConstructionRole => {
    if (part.panelKey) {
      const r = roleOfPanel(part.panelKey);
      if (r !== "other") return r;
    }
    return roleOfPanel(part.name);
  };

  return {
    methodId: method.id,
    methodName: method.name,
    topPriority,
    bottomPriority,
    ruleKind,
    shortLabel,
    label,
    description,
    overpassLabel,
    innerLabel,
    roleOfPanel,
    roleOfPart,
  };
}

export function constructionRoleColor(role: ConstructionRole): {
  hex: string;
  fill: string;
  stroke: string;
  label: string;
} {
  switch (role) {
    case "overpass":
      return {
        hex: CONSTRUCTION_COLORS.overpass,
        fill: CONSTRUCTION_COLORS.overpassFill,
        stroke: CONSTRUCTION_COLORS.overpassStroke,
        label: "Overpass (Main Span)",
      };
    case "inner":
      return {
        hex: CONSTRUCTION_COLORS.inner,
        fill: CONSTRUCTION_COLORS.innerFill,
        stroke: CONSTRUCTION_COLORS.innerStroke,
        label: "Inner / Underpass",
      };
    case "back":
      return {
        hex: CONSTRUCTION_COLORS.back,
        fill: CONSTRUCTION_COLORS.backFill,
        stroke: CONSTRUCTION_COLORS.backStroke,
        label: "Back Panel",
      };
    case "front":
      return {
        hex: CONSTRUCTION_COLORS.front,
        fill: CONSTRUCTION_COLORS.frontFill,
        stroke: CONSTRUCTION_COLORS.frontStroke,
        label: "Door / Drawer Front",
      };
    default:
      return {
        hex: "#cbd5e1",
        fill: "#f8fafc",
        stroke: "#64748b",
        label: "Other / Cover",
      };
  }
}

/* ============================================================================
 *  2. Visual-Only MDF Door Handle Resolver (NEVER touches CNC / Cut List!)
 * ========================================================================== */

export const INTEGRATED_HANDLE_FINISHES: Record<
  IntegratedHandleFinish,
  { label: string; color: string; pocketColor: string; roughness: number; metalness: number }
> = {
  match: { label: "Match Door", color: "#d6cfc3", pocketColor: "#9c9487", roughness: 0.5, metalness: 0.08 },
  white: { label: "White", color: "#f1f5f9", pocketColor: "#cbd5e1", roughness: 0.45, metalness: 0.06 },
  beige: { label: "Beige", color: "#d6c5b3", pocketColor: "#b5a08c", roughness: 0.52, metalness: 0.05 },
  grey: { label: "Grey", color: "#64748b", pocketColor: "#475569", roughness: 0.44, metalness: 0.2 },
  black: { label: "Black", color: "#1e293b", pocketColor: "#0f172a", roughness: 0.4, metalness: 0.35 },
  green: { label: "Green", color: "#4d6b57", pocketColor: "#354d3d", roughness: 0.48, metalness: 0.1 },
};

export function resolveIntegratedHandleFinish(
  finish: IntegratedHandleFinish | undefined,
  doorFallbackHex = "#d6cfc3",
): { color: string; pocketColor: string; roughness: number; metalness: number } {
  const key: IntegratedHandleFinish = finish && finish in INTEGRATED_HANDLE_FINISHES ? finish : "match";
  if (key === "match") {
    return {
      color: doorFallbackHex,
      pocketColor: doorFallbackHex,
      roughness: 0.48,
      metalness: 0.08,
    };
  }
  const f = INTEGRATED_HANDLE_FINISHES[key];
  return { color: f.color, pocketColor: f.pocketColor, roughness: f.roughness, metalness: f.metalness };
}

export const DEFAULT_VISUAL_HANDLE: VisualDoorHandleConfig = {
  enabled: true,
  style: "recessed",
  lengthMm: 400,
  bottomFromFloorMm: 900,
  edgeOffsetMm: 60,
  bitDiaMm: 12,
  orientation: "vertical",
  grooveProfile: "ball-nose",
  placementEdge: "auto",
  finish: "match",
};

export const DEFAULT_BLACK_FRAME_GLASS: BlackFrameGlassConfig = {
  enabled: false,
  frameWidthMm: 32,
  glassTint: "#1e293b",
  glassOpacity: 0.34,
};

export function resolveBlackFrameGlass(
  door?: Pick<DoorSpec, "blackFrameGlass"> | null,
): BlackFrameGlassConfig {
  const cfg = { ...DEFAULT_BLACK_FRAME_GLASS, ...(door?.blackFrameGlass ?? {}) };
  return {
    enabled: Boolean(cfg.enabled),
    frameWidthMm: Math.max(12, Math.min(80, Number.isFinite(cfg.frameWidthMm) ? cfg.frameWidthMm : 32)),
    glassTint: cfg.glassTint || "#1e293b",
    glassOpacity: Math.max(0.08, Math.min(0.95, Number.isFinite(cfg.glassOpacity) ? cfg.glassOpacity : 0.34)),
  };
}

export const DEFAULT_DECORATIVE_ENGRAVING: DecorativeEngravingConfig = {
  enabled: false,
  pattern: "lines",
  orientation: "vertical",
  spacingMm: 45,
  grooveWidthMm: 12,
  grooveDepthMm: 4,
  edgeOffsetMm: 60,
  bitDiaMm: 12,
};

export function resolveDecorativeEngraving(
  door?: Pick<DoorSpec, "decorativeEngraving"> | null,
): DecorativeEngravingConfig {
  const cfg = { ...DEFAULT_DECORATIVE_ENGRAVING, ...(door?.decorativeEngraving ?? {}) };
  return {
    enabled: Boolean(cfg.enabled),
    pattern: cfg.pattern === "fluted" || cfg.pattern === "miter-frame" ? cfg.pattern : "lines",
    orientation: cfg.orientation === "horizontal" ? "horizontal" : "vertical",
    spacingMm: Math.max(14, Math.min(260, Number.isFinite(cfg.spacingMm) ? cfg.spacingMm : 45)),
    grooveWidthMm: Math.max(3, Math.min(30, Number.isFinite(cfg.grooveWidthMm) ? cfg.grooveWidthMm : 12)),
    grooveDepthMm: Math.max(1, Math.min(12, Number.isFinite(cfg.grooveDepthMm) ? cfg.grooveDepthMm : 4)),
    edgeOffsetMm: Math.max(10, Math.min(200, Number.isFinite(cfg.edgeOffsetMm) ? cfg.edgeOffsetMm : 60)),
    bitDiaMm: Math.max(3, Math.min(28, Number.isFinite(cfg.bitDiaMm) ? cfg.bitDiaMm : 12)),
  };
}

/* ============================================================================
 *  2B. Unified Door Style Selector (Standard / Black Glass / Engraved / Pull)
 *      Strictly presentation-only — never changes cabinet dimensions or CNC.
 * ========================================================================== */

export type UnifiedDoorStyle =
  | "standard-mdf"
  | "black-frame-glass"
  | "engraved-mdf"
  | "finger-pull-mdf";

export const UNIFIED_DOOR_STYLE_OPTIONS: Array<{
  id: UnifiedDoorStyle;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: "standard-mdf",
    label: "Standard MDF",
    shortLabel: "Standard MDF",
    description: "Clean flat panel with no visual grooves or recessed handle overlay",
  },
  {
    id: "black-frame-glass",
    label: "Black Frame Glass",
    shortLabel: "Black Glass",
    description: "Anodized black aluminum perimeter frame with tinted translucent glass",
  },
  {
    id: "engraved-mdf",
    label: "Engraved MDF",
    shortLabel: "Engraved MDF",
    description: "Decorative linear, fluted, or miter-frame grooves (visual only)",
  },
  {
    id: "finger-pull-mdf",
    label: "MDF with Integrated Finger Pull",
    shortLabel: "Finger Pull",
    description: "Reference concave C-channel edge pull with selectable finish",
  },
];

/**
 * Determine the active unified presentation Door Style from a DoorSpec.
 * Priority: Black Frame Glass -> Engraved MDF -> Integrated Finger Pull -> Standard MDF.
 */
export function resolveUnifiedDoorStyle(
  door?: Pick<DoorSpec, "material" | "visualHandle" | "blackFrameGlass" | "decorativeEngraving"> | null,
  S?: Pick<Settings, "visualMdfHandle"> | null,
): UnifiedDoorStyle {
  if (!door) return "standard-mdf";
  if (door.blackFrameGlass?.enabled || door.material === "glass") {
    return "black-frame-glass";
  }
  if (door.decorativeEngraving?.enabled) {
    return "engraved-mdf";
  }
  const vh = resolveVisualDoorHandleConfig(door, S);
  if (door.material === "mdf" && vh.enabled) {
    return "finger-pull-mdf";
  }
  return "standard-mdf";
}

/**
 * Switch a door cleanly to one of the four unified Door Styles.
 * Preserves cabinet/door dimensions and NEVER alters cut-list material or CNC output.
 */
export function applyUnifiedDoorStyle(
  door: DoorSpec,
  style: UnifiedDoorStyle,
  S?: Pick<Settings, "visualMdfHandle"> | null,
): DoorSpec {
  const prevVh = resolveVisualDoorHandleConfig(door, S);
  const prevBfg = resolveBlackFrameGlass(door);
  const prevEng = resolveDecorativeEngraving(door);

  switch (style) {
    case "standard-mdf":
      return {
        ...door,
        blackFrameGlass: { ...prevBfg, enabled: false },
        decorativeEngraving: { ...prevEng, enabled: false },
        visualHandle: { ...prevVh, enabled: false },
      };
    case "black-frame-glass":
      return {
        ...door,
        blackFrameGlass: { ...prevBfg, enabled: true },
        decorativeEngraving: { ...prevEng, enabled: false },
        visualHandle: { ...prevVh, enabled: false },
      };
    case "engraved-mdf":
      return {
        ...door,
        blackFrameGlass: { ...prevBfg, enabled: false },
        decorativeEngraving: { ...prevEng, enabled: true },
        visualHandle: { ...prevVh, enabled: false },
      };
    case "finger-pull-mdf":
      return {
        ...door,
        blackFrameGlass: { ...prevBfg, enabled: false },
        decorativeEngraving: { ...prevEng, enabled: false },
        visualHandle: { ...prevVh, enabled: true, style: "recessed" },
      };
  }
}

/**
 * Human-readable door style summary for Cabinet Studio and Assembly Studio reports.
 */
export function describeDoorStyle(
  door?: Pick<DoorSpec, "material" | "finish" | "visualHandle" | "blackFrameGlass" | "decorativeEngraving"> | null,
  S?: Pick<Settings, "visualMdfHandle" | "mdfFinish"> | null,
): string {
  if (!door) return "None";
  const style = resolveUnifiedDoorStyle(door, S);
  if (style === "black-frame-glass") {
    const bfg = resolveBlackFrameGlass(door);
    return `Black Frame Glass (${bfg.frameWidthMm}mm frame, ${Math.round(bfg.glassOpacity * 100)}% tint)`;
  }
  if (style === "engraved-mdf") {
    const eng = resolveDecorativeEngraving(door);
    const patLabel = eng.pattern === "miter-frame" ? "Miter Frame" : eng.pattern === "fluted" ? "Fluted" : "Lines";
    return `Engraved MDF — ${patLabel}${eng.pattern !== "miter-frame" ? ` (${eng.orientation}, ${eng.spacingMm}mm pitch)` : ""} · ${eng.grooveWidthMm}mm wide`;
  }
  if (style === "finger-pull-mdf") {
    const vh = resolveVisualDoorHandleConfig(door, S);
    const fin = INTEGRATED_HANDLE_FINISHES[vh.finish ?? "match"]?.label ?? "Match Door";
    return `MDF + Integrated Finger Pull (${vh.lengthMm}mm, ${fin} finish, @ ${vh.bottomFromFloorMm}mm)`;
  }
  if (door.material === "poly") return "Standard Plywood";
  const finish = door.finish ?? S?.mdfFinish ?? "white";
  return `Standard MDF (${finish === "oak" ? "Oak" : "White"})`;
}

export interface ResolvedVisualDoorHandle {
  config: VisualDoorHandleConfig;
  /** True when the handle mesh should actually be drawn (enabled + MDF door). */
  visible: boolean;
  /** Local vertical start/end inside the door (mm from door bottom edge). */
  localY0Mm: number;
  localY1Mm: number;
  /** Effective rendered handle length (mm). Auto-fitted if door is shorter. */
  effectiveLengthMm: number;
  /** Floor-datum span (mm from cabinet floor). */
  floorY0Mm: number;
  floorY1Mm: number;
  /** True if the default 900–1300 mm window had to be clamped/centered to fit this door. */
  autoFitted: boolean;
  /** Effective horizontal edge inset (mm from hinge-opposite door edge). */
  insetFromEdgeMm: number;
  /** Effective rendered side edge ("left" | "right" | "top" | "bottom"). */
  resolvedEdge: "left" | "right" | "top" | "bottom";
}

export function resolveVisualDoorHandleConfig(
  door?: Pick<DoorSpec, "visualHandle"> | null,
  S?: Pick<Settings, "visualMdfHandle"> | null,
): VisualDoorHandleConfig {
  return {
    ...DEFAULT_VISUAL_HANDLE,
    ...(S?.visualMdfHandle ?? {}),
    ...(door?.visualHandle ?? {}),
  };
}

/**
 * Resolve presentation-only handle geometry for an MDF door leaf.
 * Uses a 900–1300 mm floor-datum window by default (400 mm recessed pull)
 * and gracefully auto-fits when the door is shorter or sits at another height.
 *
 * Strictly visualization-only: NEVER consumed by CNC, DXF, drilling, or cut lists.
 */
export function resolveVisualDoorHandle(
  door: Pick<DoorSpec, "material" | "swing" | "visualHandle">,
  S: Pick<Settings, "visualMdfHandle">,
  doorHeightMm: number,
  doorBottomFromFloorMm: number,
  leafSideOverride?: "left" | "right",
): ResolvedVisualDoorHandle {
  const config = resolveVisualDoorHandleConfig(door, S);
  const isMdf = door.material === "mdf";
  const resolvedEdge: "left" | "right" | "top" | "bottom" =
    config.placementEdge !== "auto"
      ? config.placementEdge
      : config.orientation === "horizontal"
        ? "top"
        : leafSideOverride
          ? leafSideOverride
          : door.swing === "left"
            ? "right"
            : "left";

  const minMargin = Math.min(35, Math.max(12, doorHeightMm * 0.08));
  const maxFitLen = Math.max(60, doorHeightMm - minMargin * 2);
  let effectiveLengthMm = Math.min(Math.max(60, config.lengthMm), maxFitLen);
  let autoFitted = effectiveLengthMm < config.lengthMm - 0.5;

  const doorTopFromFloorMm = doorBottomFromFloorMm + doorHeightMm;
  const targetFloorStart = config.bottomFromFloorMm;
  const targetFloorEnd = targetFloorStart + effectiveLengthMm;

  let localY0Mm: number;
  if (config.orientation === "horizontal") {
    localY0Mm = resolvedEdge === "bottom" ? Math.min(45, doorHeightMm * 0.12) : Math.max(doorHeightMm - 45, doorHeightMm * 0.88);
    autoFitted = false;
  } else if (
    doorHeightMm >= effectiveLengthMm + minMargin * 2 &&
    targetFloorStart >= doorBottomFromFloorMm + minMargin &&
    targetFloorEnd <= doorTopFromFloorMm - minMargin
  ) {
    // Desired 900–1300 mm floor datum fits comfortably inside the door.
    localY0Mm = targetFloorStart - doorBottomFromFloorMm;
  } else {
    // Auto-fit: clamp within door bounds, or center for short doors.
    const clampedFloorStart = Math.max(
      doorBottomFromFloorMm + minMargin,
      Math.min(doorTopFromFloorMm - minMargin - effectiveLengthMm, targetFloorStart),
    );
    localY0Mm =
      doorHeightMm < effectiveLengthMm + minMargin * 2 + 40
        ? (doorHeightMm - effectiveLengthMm) / 2
        : clampedFloorStart - doorBottomFromFloorMm;
    autoFitted = true;
  }

  localY0Mm = Math.max(0, Math.round(localY0Mm * 10) / 10);
  const localY1Mm = Math.min(doorHeightMm, Math.round((localY0Mm + effectiveLengthMm) * 10) / 10);
  effectiveLengthMm = Math.max(0, Math.round((localY1Mm - localY0Mm) * 10) / 10);

  const insetFromEdgeMm =
    config.style === "engraved" ? Math.max(15, config.edgeOffsetMm || 60) : 0;

  return {
    config,
    visible: Boolean(config.enabled && isMdf && doorHeightMm >= 120),
    localY0Mm,
    localY1Mm,
    effectiveLengthMm,
    floorY0Mm: Math.round((doorBottomFromFloorMm + localY0Mm) * 10) / 10,
    floorY1Mm: Math.round((doorBottomFromFloorMm + localY1Mm) * 10) / 10,
    autoFitted,
    insetFromEdgeMm,
    resolvedEdge,
  };
}

/** True when any active door on the cabinet uses MDF material. */
export function cabinetHasMdfDoors(cab: Cabinet): boolean {
  const checkCols = (cols: Cabinet["rows"][number]["columns"] | undefined): boolean => {
    for (const col of cols ?? []) {
      if (col.door && col.door.material === "mdf") return true;
      if (col.sub && checkCols(col.sub)) return true;
      for (const r of col.rows ?? []) {
        if (checkCols(r.columns)) return true;
      }
    }
    return false;
  };
  for (const row of cab.rows ?? []) {
    if (checkCols(row.columns)) return true;
  }
  return false;
}

/** Floor datum height of a cabinet's bottom edge (accounts for wall-hung elevation and toe kick). */
export function cabinetDoorFloorDatumMm(cab: Cabinet, S: Settings): number {
  const elev = cab.type === "wall" || cab.type === "cornerWall" ? (cab.layout?.y ?? 1400) : (cab.layout?.y ?? 0);
  return elev + kickH(cab, S);
}

/* ============================================================================
 *  3. Complete Technical Dimension Category Toggles
 * ========================================================================== */

export const DEFAULT_DIM_VISIBILITY: DimensionVisibilityConfig = {
  overall: true,
  panels: true,
  shelves: true,
  dividers: true,
  compartments: true,
  drawers: true,
  doors: true,
  thicknesses: true,
  toeKick: true,
  assemblyOffsets: true,
};

export function resolveDimVisibility(
  partial?: Partial<DimensionVisibilityConfig> | null,
): DimensionVisibilityConfig {
  return { ...DEFAULT_DIM_VISIBILITY, ...(partial ?? {}) };
}

export const DIM_CATEGORY_LABELS: {
  key: keyof DimensionVisibilityConfig;
  label: string;
}[] = [
  { key: "overall", label: "Overall W / H / D" },
  { key: "panels", label: "Panel sizes" },
  { key: "shelves", label: "Shelf spacing" },
  { key: "dividers", label: "Divider spacing" },
  { key: "compartments", label: "Compartments" },
  { key: "drawers", label: "Drawer openings" },
  { key: "doors", label: "Doors & clearances" },
  { key: "thicknesses", label: "Panel thicknesses" },
  { key: "toeKick", label: "Toe-kick / base" },
  { key: "assemblyOffsets", label: "Spacing & offsets" },
];

export type PanelSummaryRow = Pick<PanelItem, "name" | "w" | "h" | "thk">;
