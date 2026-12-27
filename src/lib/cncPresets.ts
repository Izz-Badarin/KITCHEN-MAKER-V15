export interface CncSpeedFeedPreset {
  id: string;
  name: string;
  material: string;
  operation: "cutout" | "groove" | "pocket" | "drill";
  spindleRpm: number;
  feedRate: number;
  plungeRate: number;
  stepDownMm: number;
  notes?: string;
  builtIn?: boolean;
  /** Target cutter diameter (mm) when this preset applies to a specific cutter size. */
  targetDiameterMm?: number;
  /** Keep configured feedRate and plungeRate exact without clamping to legacy 9000 mm/min floors. */
  preserveExactRates?: boolean;
  /** Safety verification status (never auto-approved for unverified high-speed targets). */
  presetStatus?: "verified" | "unverified" | "blocked";
}

export const CNC_PRESETS_STORAGE_KEY = "cnc-speed-feed-presets:v1";

export const DEFAULT_ROUTER_PLUNGE_MM_MIN = 9000;

export const BUILT_IN_CNC_PRESETS: CncSpeedFeedPreset[] = [
  {
    id: "builtin-melamine-18-cut",
    name: "18mm Melamine — Nesting Cutout",
    material: "Melamine 18mm",
    operation: "cutout",
    spindleRpm: 18000,
    feedRate: 14000,
    plungeRate: DEFAULT_ROUTER_PLUNGE_MM_MIN,
    stepDownMm: 9.5,
    notes: "Balanced edge finish with compression bit; 2-pass through-cut.",
    builtIn: true,
  },
  {
    id: "builtin-birch-18-cut",
    name: "18mm Birch Plywood — Profile Cut",
    material: "Plywood 18mm",
    operation: "cutout",
    spindleRpm: 18000,
    feedRate: 12000,
    plungeRate: DEFAULT_ROUTER_PLUNGE_MM_MIN,
    stepDownMm: 6.5,
    notes: "Reduces tear-out on cross-grain plies.",
    builtIn: true,
  },
  {
    id: "builtin-mdf-groove-6",
    name: "MDF / Plywood — 6mm Groove Slot",
    material: "MDF / Plywood",
    operation: "groove",
    spindleRpm: 16000,
    feedRate: 12000,
    plungeRate: DEFAULT_ROUTER_PLUNGE_MM_MIN,
    stepDownMm: 5.0,
    notes: "Uses 6mm flat endmill for back-panel and drawer grooves.",
    builtIn: true,
  },
  {
    id: "builtin-back-6-cut",
    name: "6mm Back Panel — Fast Single Pass",
    material: "Back 6mm",
    operation: "cutout",
    spindleRpm: 18000,
    feedRate: 15000,
    plungeRate: DEFAULT_ROUTER_PLUNGE_MM_MIN,
    stepDownMm: 6.5,
    notes: "Full-depth pass for thin HDF/plywood backs.",
    builtIn: true,
  },
  {
    id: "builtin-acrylic-cut",
    name: "Acrylic / Gloss — Clean Edge",
    material: "Acrylic / High-Gloss",
    operation: "cutout",
    spindleRpm: 14000,
    feedRate: 9000,
    plungeRate: DEFAULT_ROUTER_PLUNGE_MM_MIN,
    stepDownMm: 3.0,
    notes: "Lower RPM prevents melting; single-flute O-flute recommended.",
    builtIn: true,
  },
  {
    id: "builtin-mdf-6-10000-target",
    name: "MDF Ø6mm — 10,000 mm/min Profile Target (UNVERIFIED)",
    material: "MDF 18mm",
    operation: "cutout",
    targetDiameterMm: 6,
    spindleRpm: 18000,
    feedRate: 10000,
    plungeRate: 3000,
    stepDownMm: 9.0,
    preserveExactRates: true,
    presetStatus: "unverified",
    notes: "Target profile feed ONLY (never applied to plunging/drilling). Complete all 10 safety checks and a supervised test cut in Tool Library before production export.",
    builtIn: true,
  },
];

export interface PresetValidationIssue {
  field: "spindleRpm" | "feedRate" | "plungeRate" | "stepDownMm";
  message: string;
}

export function validateCncSpeedFeedPreset(
  preset: Pick<CncSpeedFeedPreset, "spindleRpm" | "feedRate" | "plungeRate" | "stepDownMm" | "preserveExactRates">,
  limits?: { maxRpm?: number; maxFeed?: number },
): PresetValidationIssue[] {
  const issues: PresetValidationIssue[] = [];
  const maxRpm = limits?.maxRpm ?? 24000;
  const maxFeed = limits?.maxFeed ?? 30000;
  const minFeed = preset.preserveExactRates ? 500 : 9000;
  const minPlunge = preset.preserveExactRates ? 200 : 9000;
  if (!Number.isFinite(preset.spindleRpm) || preset.spindleRpm < 3000 || preset.spindleRpm > maxRpm) {
    issues.push({ field: "spindleRpm", message: `Spindle RPM must be between 3000 and ${maxRpm}.` });
  }
  if (!Number.isFinite(preset.feedRate) || preset.feedRate < minFeed || preset.feedRate > maxFeed) {
    issues.push({ field: "feedRate", message: `Feed rate must be between ${minFeed} and ${maxFeed} mm/min.` });
  }
  if (!Number.isFinite(preset.plungeRate) || preset.plungeRate < minPlunge || preset.plungeRate > 12000) {
    issues.push({ field: "plungeRate", message: `Plunge rate must be between ${minPlunge} and 12000 mm/min.` });
  }
  if (preset.preserveExactRates && preset.feedRate >= 10000 && preset.plungeRate >= preset.feedRate) {
    issues.push({ field: "plungeRate", message: "Plunge rate must be lower than high profile feed rate (never copy 10,000 mm/min to plunging)." });
  }
  if (!Number.isFinite(preset.stepDownMm) || preset.stepDownMm < 0.5 || preset.stepDownMm > 25) {
    issues.push({ field: "stepDownMm", message: "Step-down must be between 0.5 and 25 mm." });
  }
  return issues;
}

export function loadCncSpeedFeedPresets(): CncSpeedFeedPreset[] {
  try {
    const raw = localStorage.getItem(CNC_PRESETS_STORAGE_KEY);
    if (!raw) return [...BUILT_IN_CNC_PRESETS];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [...BUILT_IN_CNC_PRESETS];
    const custom = parsed.filter(
      (x): x is CncSpeedFeedPreset =>
        Boolean(x) &&
        typeof x === "object" &&
        typeof (x as CncSpeedFeedPreset).id === "string" &&
        typeof (x as CncSpeedFeedPreset).name === "string" &&
        !(x as CncSpeedFeedPreset).builtIn,
    );
    return [...BUILT_IN_CNC_PRESETS, ...custom];
  } catch {
    return [...BUILT_IN_CNC_PRESETS];
  }
}

export function saveCustomCncSpeedFeedPresets(all: CncSpeedFeedPreset[]): void {
  const customOnly = all.filter((p) => !p.builtIn);
  try {
    localStorage.setItem(CNC_PRESETS_STORAGE_KEY, JSON.stringify(customOnly));
  } catch {
    // ignore quota errors
  }
}
