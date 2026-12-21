import type { Cabinet, CabinetType } from "../types";

export type WorkshopTypeGroup =
  | "bottom"
  | "top"
  | "sink"
  | "tall"
  | "corner"
  | "specialty";

export interface WorkshopTypeInfo {
  type: CabinetType;
  /** Short plain workshop name shown everywhere in the UI (e.g. "Bottom", "Top", "Sink"). */
  label: string;
  /** High-visibility print/sticker label for workshop labels & PDF reports. */
  printLabel: string;
  /** Logical group used for summary bars, filtering, and Explorer grouping. */
  group: WorkshopTypeGroup;
  /** Plain-language explanation shown in tooltips and type pickers. */
  tip: string;
  /** Tonal badge classes paired with explicit text (never hue-only). */
  badgeClass: string;
  /** Subtle SVG fill/stroke pair for 2D/Plan/Export overlays. */
  canvasBg: string;
  canvasFg: string;
}

export const WORKSHOP_GROUPS: {
  id: WorkshopTypeGroup;
  label: string;
  shortLabel: string;
  tip: string;
}[] = [
  { id: "bottom", label: "Bottom Units", shortLabel: "Bottom", tip: "Floor-standing base cabinets and drawer units." },
  { id: "top", label: "Top Units", shortLabel: "Top", tip: "Wall-hung upper cabinets and open wall shelves." },
  { id: "sink", label: "Sink Units", shortLabel: "Sink", tip: "Clear-interior sink cabinets with plumbing access." },
  { id: "tall", label: "Tall Units", shortLabel: "Tall", tip: "Full-height pantry, oven, and fridge housings." },
  { id: "corner", label: "Corner Units", shortLabel: "Corner", tip: "5-sided floor and wall corner cabinets." },
  { id: "specialty", label: "Specialty & Custom", shortLabel: "Custom", tip: "L-notch, C-notch, and custom blank units." },
];

export const WORKSHOP_TYPE_MAP: Record<CabinetType, WorkshopTypeInfo> = {
  base: {
    type: "base",
    label: "Bottom",
    printLabel: "BOTTOM",
    group: "bottom",
    tip: "Standard floor-standing bottom cabinet with toe kick.",
    badgeClass: "bg-amber-100/90 text-amber-950 border-amber-300/90 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/35",
    canvasBg: "#fef3c7",
    canvasFg: "#78350f",
  },
  doorBase: {
    type: "doorBase",
    label: "Bottom (Doors)",
    printLabel: "BOTTOM · DOORS",
    group: "bottom",
    tip: "Floor-standing bottom cabinet with double doors and shelf.",
    badgeClass: "bg-amber-100/90 text-amber-950 border-amber-300/90 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/35",
    canvasBg: "#fef3c7",
    canvasFg: "#78350f",
  },
  baseDoorFixed: {
    type: "baseDoorFixed",
    label: "Bottom (Door + Fixed)",
    printLabel: "BOTTOM · FIXED",
    group: "bottom",
    tip: "Bottom cabinet with a hinged door above a fixed panel.",
    badgeClass: "bg-amber-100/90 text-amber-950 border-amber-300/90 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/35",
    canvasBg: "#fef3c7",
    canvasFg: "#78350f",
  },
  cooktopBase: {
    type: "cooktopBase",
    label: "Cooktop",
    printLabel: "COOKTOP",
    group: "bottom",
    tip: "Bottom drawer unit built to sit below a stove or cooktop.",
    badgeClass: "bg-orange-100/90 text-orange-950 border-orange-300/90 dark:bg-orange-500/20 dark:text-orange-200 dark:border-orange-400/35",
    canvasBg: "#ffedd5",
    canvasFg: "#7c2d12",
  },
  sinkBase: {
    type: "sinkBase",
    label: "Sink",
    printLabel: "SINK",
    group: "sink",
    tip: "Bottom sink cabinet with open interior for plumbing.",
    badgeClass: "bg-cyan-100/90 text-cyan-950 border-cyan-300/90 dark:bg-cyan-500/20 dark:text-cyan-200 dark:border-cyan-400/35",
    canvasBg: "#cffafe",
    canvasFg: "#164e63",
  },
  wall: {
    type: "wall",
    label: "Top",
    printLabel: "TOP",
    group: "top",
    tip: "Wall-hung upper cabinet with no toe kick.",
    badgeClass: "bg-sky-100/90 text-sky-950 border-sky-300/90 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-400/35",
    canvasBg: "#e0f2fe",
    canvasFg: "#0c4a6e",
  },
  openWall: {
    type: "openWall",
    label: "Top (Open Shelf)",
    printLabel: "TOP · OPEN",
    group: "top",
    tip: "Wall-hung top cabinet with open shelves and no doors.",
    badgeClass: "bg-sky-100/90 text-sky-950 border-sky-300/90 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-400/35",
    canvasBg: "#e0f2fe",
    canvasFg: "#0c4a6e",
  },
  tall: {
    type: "tall",
    label: "Tall",
    printLabel: "TALL",
    group: "tall",
    tip: "Full-height pantry or built-in oven tower cabinet.",
    badgeClass: "bg-violet-100/90 text-violet-950 border-violet-300/90 dark:bg-violet-500/20 dark:text-violet-200 dark:border-violet-400/35",
    canvasBg: "#ede9fe",
    canvasFg: "#4c1d95",
  },
  fridgeHousing: {
    type: "fridgeHousing",
    label: "Fridge",
    printLabel: "FRIDGE",
    group: "tall",
    tip: "Full-height refrigerator enclosure with top storage.",
    badgeClass: "bg-violet-100/90 text-violet-950 border-violet-300/90 dark:bg-violet-500/20 dark:text-violet-200 dark:border-violet-400/35",
    canvasBg: "#ede9fe",
    canvasFg: "#4c1d95",
  },
  cornerBase: {
    type: "cornerBase",
    label: "Corner Bottom",
    printLabel: "CORNER BOTTOM",
    group: "corner",
    tip: "5-sided floor-standing corner cabinet.",
    badgeClass: "bg-teal-100/90 text-teal-950 border-teal-300/90 dark:bg-teal-500/20 dark:text-teal-200 dark:border-teal-400/35",
    canvasBg: "#ccfbf1",
    canvasFg: "#134e4a",
  },
  cornerWall: {
    type: "cornerWall",
    label: "Corner Top",
    printLabel: "CORNER TOP",
    group: "corner",
    tip: "5-sided wall-hung corner cabinet.",
    badgeClass: "bg-teal-100/90 text-teal-950 border-teal-300/90 dark:bg-teal-500/20 dark:text-teal-200 dark:border-teal-400/35",
    canvasBg: "#ccfbf1",
    canvasFg: "#134e4a",
  },
  L: {
    type: "L",
    label: "L-Notch",
    printLabel: "L-NOTCH",
    group: "specialty",
    tip: "Cabinet with top-front notched sides (L-profile handle channel).",
    badgeClass: "bg-stone-200/90 text-stone-900 border-stone-300 dark:bg-stone-700/60 dark:text-stone-200 dark:border-stone-500/40",
    canvasBg: "#e7e5e4",
    canvasFg: "#292524",
  },
  C: {
    type: "C",
    label: "C-Notch",
    printLabel: "C-NOTCH",
    group: "specialty",
    tip: "Cabinet with top and mid notched sides (C-profile handle channel).",
    badgeClass: "bg-stone-200/90 text-stone-900 border-stone-300 dark:bg-stone-700/60 dark:text-stone-200 dark:border-stone-500/40",
    canvasBg: "#e7e5e4",
    canvasFg: "#292524",
  },
  custom: {
    type: "custom",
    label: "Custom",
    printLabel: "CUSTOM",
    group: "specialty",
    tip: "Flexible custom cabinet — build any layout you need.",
    badgeClass: "bg-stone-200/90 text-stone-900 border-stone-300 dark:bg-stone-700/60 dark:text-stone-200 dark:border-stone-500/40",
    canvasBg: "#f5f5f4",
    canvasFg: "#292524",
  },
};

export function getCabinetTypeInfo(type: CabinetType | string | undefined): WorkshopTypeInfo {
  if (type && type in WORKSHOP_TYPE_MAP) {
    return WORKSHOP_TYPE_MAP[type as CabinetType];
  }
  return WORKSHOP_TYPE_MAP.custom;
}

export function getCabinetTypeLabel(type: CabinetType | string | undefined): string {
  return getCabinetTypeInfo(type).label;
}

export function getCabinetTypePrintLabel(type: CabinetType | string | undefined): string {
  return getCabinetTypeInfo(type).printLabel;
}

export function getCabinetTypeGroup(type: CabinetType | string | undefined): WorkshopTypeGroup {
  return getCabinetTypeInfo(type).group;
}

export function getCabinetTypeTip(type: CabinetType | string | undefined): string {
  return getCabinetTypeInfo(type).tip;
}

/**
 * Summarize a list of cabinets into plain workshop counts, e.g. "2 Bottom, 1 Sink".
 */
export function summarizeCabinetTypes(cabs: Cabinet[]): string {
  if (cabs.length === 0) return "";
  const counts = new Map<string, number>();
  for (const cab of cabs) {
    const label = getCabinetTypeLabel(cab.type);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([label, n]) => `${n} ${label}`)
    .join(", ");
}

/**
 * Count cabinets in each workshop group (for the live Type Summary Bar).
 */
export function countByWorkshopGroup(cabs: Cabinet[]): Record<WorkshopTypeGroup, number> {
  const out: Record<WorkshopTypeGroup, number> = {
    bottom: 0,
    top: 0,
    sink: 0,
    tall: 0,
    corner: 0,
    specialty: 0,
  };
  for (const c of cabs) {
    out[getCabinetTypeGroup(c.type)] += 1;
  }
  return out;
}

/**
 * Safe bulk-convertible types shown in the Explorer Bulk Action Bar.
 */
export const BULK_CONVERT_OPTIONS: { type: CabinetType; label: string }[] = [
  { type: "base", label: "Bottom" },
  { type: "doorBase", label: "Bottom (Doors)" },
  { type: "sinkBase", label: "Sink" },
  { type: "cooktopBase", label: "Cooktop" },
  { type: "wall", label: "Top" },
  { type: "openWall", label: "Top (Open Shelf)" },
  { type: "tall", label: "Tall" },
  { type: "fridgeHousing", label: "Fridge" },
  { type: "custom", label: "Custom" },
];

/**
 * Plain-language tooltips for common cabinetmaking & CNC controls.
 */
export const WORKSHOP_TIPS = {
  toeKick: "The recessed base plinth that lifts floor cabinets off the ground so your toes fit comfortably under the door.",
  backPanel: "Adds a thin back board inside the cabinet frame to keep it square and close off the wall.",
  grainLock: "Keeps this part oriented along the wood grain direction during nesting so the grain matches across doors and sides.",
  edgeBanding: "Protective tape applied to exposed cut edges of the panel after cutting.",
  hingeBoring: "Pre-drills 35mm cup holes on the back of each door for concealed European hinges.",
  slideDeduction: "The clearance gap subtracted from the cabinet opening so drawer slides glide smoothly without rubbing.",
  density: "Switch between Comfortable (larger text, taller rows, easier to read) and Compact (tighter rows for large projects).",
  guidedMode: "Shows a simple 4-step strip walking you from designing cabinets to nesting and printing labels.",
  groupByType: "Organizes the cabinet list into collapsible sections like Bottom Units, Top Units, Sink Units, and Tall Units.",
  checkSelect: "Tick checkboxes to count units by type, duplicate or delete together, or filter the cut list to checked units only.",
} as const;

/**
 * Translate raw validation messages into calmer, friendlier plain-language guidance.
 */
export function formatFriendlyIssue(msg: string): string {
  const s = msg.trim();
  const lower = s.toLowerCase();
  if (lower.includes("slide") && lower.includes("depth")) {
    return `${s} — Try picking a shorter drawer slide or increasing the cabinet depth.`;
  }
  if (lower.includes("shelf") && (lower.includes("narrow") || lower.includes("small") || lower.includes("gap"))) {
    return `${s} — Reduce the number of shelves or increase section height so items fit easily.`;
  }
  if (lower.includes("door") && lower.includes("height")) {
    return `${s} — Adjust the row height or hinge count so the door stays aligned and strong.`;
  }
  if (lower.includes("drawer") && (lower.includes("fit") || lower.includes("height") || lower.includes("exceed"))) {
    return `${s} — Lower a drawer front height or remove one drawer so the bank fits inside this section.`;
  }
  if (lower.includes("back") && lower.includes("groove")) {
    return `${s} — Double-check back panel thickness in Shop Settings so the groove matches your board.`;
  }
  if (lower.includes("hinge")) {
    return `${s} — Check door width and thickness so hinge cups have enough clearance from the edge.`;
  }
  if (lower.includes("kick")) {
    return `${s} — Adjust toe kick height (typically 100–120 mm) or turn off toe kick for wall-hung Top units.`;
  }
  return s;
}
