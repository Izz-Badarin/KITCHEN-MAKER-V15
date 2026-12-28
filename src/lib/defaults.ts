import type { Cabinet, CabinetType, ColumnSpec, CountertopEdgeProfile, DrawerSlideProfile, DrawerSpec, DoorSpec, DxfLabelOptions, LabelLanguage, LabelTemplateFields, LabelTemplateSettings, MachineToolProfile, MachineToolSlot, PanelItem, PlywoodMaterial, RowSpec, Settings, ToolpathValidationRecord } from "../types";
import {
  ATC_OPERATION_TOOLING_RULES_ID,
  ATC_T4_CUT_TOOL_NUMBER,
  ATC_T5_LINEAR_CLEAR_TOOL_NUMBER,
  ATC_T5_TOOL_NUMBER,
  ATC_TDB_TOOL_LIBRARY_ID,
  ATC_TOOL_LIBRARY,
  IZZAT_MACHINE_PROFILE_ID,
  DEFAULT_4MM_FEED_RATE,
  DEFAULT_6MM_FEED_RATE,
  QARNAWI_T6_FEED_RATE,
  MIN_CNC_FEED_RATE,
  MIN_CNC_PLUNGE_RATE,
  QARNAWI_MACHINE_PROFILE_ID,
  createAtcWithDrillUnitPreset,
  createDefaultDustHoseConfig,
  createDefaultExtensionDrillUnit,
  createFlat6mmT6Slot,
  createHinge35mmT15Slot,
  createIzzat12ToolPreset,
  createIzzatT1Back3mmSlot,
  createIzzatT5DrillSlot,
  createQarnawi20ToolPreset,
  createSyntecAtcProfile,
  createSyntecE60AtcPreset,
  createSyntecE60VerifiedPreset,
  minFeedRateForTool,
  safeMarginForCutBit,
} from "./atcTools";
export { DEFAULT_4MM_FEED_RATE, MIN_CNC_FEED_RATE, MIN_CNC_PLUNGE_RATE, minFeedRateForTool, safeMarginForCutBit };
import { ARTCAM_TDB_TOOL_LIBRARY_ID } from "./artcamTdb";
import {
  DEFAULT_KITCHEN_SLIDE_PATTERN,
  DEFAULT_METHOD_ID,
  IZZAT_KITCHEN_SLIDE_PATTERN,
  IZZAT_METHOD_ID,
  QARNAWI_METHOD_ID,
  QARNAWI_WORKSHOP_SNAPSHOT,
  WORKSHOP_METHOD_ID,
  defaultManufacturingMethods,
  migrateManufacturingMethods,
  resolveCabinetShelfSettings,
  sameSlidePattern,
} from "./polyboard";

export const DEFAULT_LABEL_FIELDS: LabelTemplateFields = {
  sheetNo: true,
  partNo: true,
  projectName: false,
  groupName: true,
  cabinetName: true,
  partName: true,
  rotation: true,
  qrCode: true,
  dimensions: true,
  cutSize: true,
  material: true,
  boardXY: true,
  grain: true,
  holeCount: true,
  frontTag: true,
  bandingText: true,
  bandingDiagram: true,
  bandingArrows: true,
  sheetMap: true,
  sheetMapMargins: true,
  sheetMapSheetNumber: true,
  customHeader: false,
  customName: false,
  customFooter: false,
};

export const DEFAULT_LABEL_TEMPLATE: LabelTemplateSettings = {
  widthMm: 80,
  heightMm: 50,
  gapMm: 2,
  paddingMm: 2.2,
  borderRadiusMm: 2,
  fontScale: 1,
  qrScale: 0.95,
  bandingScale: 1,
  sheetMapScale: 1.5,
  sideColumnPercent: 48,
  printMode: "thermal",
  includeOffcuts: true,
  showBorder: true,
  language: "en",
  customHeader: "",
  customName: "",
  customFooter: "",
  fields: { ...DEFAULT_LABEL_FIELDS },
};

export function resolveLabelTemplate(raw?: Partial<LabelTemplateSettings> | null): LabelTemplateSettings {
  const clampNum = (v: unknown, min: number, max: number, fallback: number) =>
    typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
  const lang: LabelLanguage =
    raw?.language === "ar" || raw?.language === "both" || raw?.language === "en"
      ? raw.language
      : DEFAULT_LABEL_TEMPLATE.language;
  const printMode =
    raw?.printMode === "thermal" || raw?.printMode === "grid"
      ? raw.printMode
      : DEFAULT_LABEL_TEMPLATE.printMode;
  const rawFields = raw?.fields;
  const fields: LabelTemplateFields = {
    sheetNo: rawFields?.sheetNo ?? DEFAULT_LABEL_FIELDS.sheetNo,
    partNo: rawFields?.partNo ?? DEFAULT_LABEL_FIELDS.partNo,
    projectName: rawFields?.projectName ?? DEFAULT_LABEL_FIELDS.projectName,
    groupName: rawFields?.groupName ?? DEFAULT_LABEL_FIELDS.groupName ?? true,
    cabinetName: rawFields?.cabinetName ?? DEFAULT_LABEL_FIELDS.cabinetName,
    partName: rawFields?.partName ?? DEFAULT_LABEL_FIELDS.partName,
    rotation: rawFields?.rotation ?? DEFAULT_LABEL_FIELDS.rotation,
    qrCode: rawFields?.qrCode ?? DEFAULT_LABEL_FIELDS.qrCode,
    dimensions: rawFields?.dimensions ?? DEFAULT_LABEL_FIELDS.dimensions,
    cutSize: rawFields?.cutSize ?? DEFAULT_LABEL_FIELDS.cutSize,
    material: rawFields?.material ?? DEFAULT_LABEL_FIELDS.material,
    boardXY: rawFields?.boardXY ?? DEFAULT_LABEL_FIELDS.boardXY,
    grain: rawFields?.grain ?? DEFAULT_LABEL_FIELDS.grain,
    holeCount: rawFields?.holeCount ?? DEFAULT_LABEL_FIELDS.holeCount,
    frontTag: rawFields?.frontTag ?? DEFAULT_LABEL_FIELDS.frontTag,
    bandingText: rawFields?.bandingText ?? DEFAULT_LABEL_FIELDS.bandingText,
    bandingDiagram: rawFields?.bandingDiagram ?? DEFAULT_LABEL_FIELDS.bandingDiagram,
    bandingArrows: rawFields?.bandingArrows ?? DEFAULT_LABEL_FIELDS.bandingArrows,
    sheetMap: rawFields?.sheetMap ?? DEFAULT_LABEL_FIELDS.sheetMap,
    sheetMapMargins: rawFields?.sheetMapMargins ?? DEFAULT_LABEL_FIELDS.sheetMapMargins,
    sheetMapSheetNumber: rawFields?.sheetMapSheetNumber ?? DEFAULT_LABEL_FIELDS.sheetMapSheetNumber,
    customHeader: rawFields?.customHeader ?? DEFAULT_LABEL_FIELDS.customHeader,
    customName: rawFields?.customName ?? DEFAULT_LABEL_FIELDS.customName,
    customFooter: rawFields?.customFooter ?? DEFAULT_LABEL_FIELDS.customFooter,
  };
  return {
    widthMm: clampNum(raw?.widthMm, 35, 240, DEFAULT_LABEL_TEMPLATE.widthMm),
    heightMm: clampNum(raw?.heightMm, 25, 200, DEFAULT_LABEL_TEMPLATE.heightMm),
    gapMm: clampNum(raw?.gapMm, 0, 15, DEFAULT_LABEL_TEMPLATE.gapMm),
    paddingMm: clampNum(raw?.paddingMm, 0.5, 12, DEFAULT_LABEL_TEMPLATE.paddingMm),
    borderRadiusMm: clampNum(raw?.borderRadiusMm, 0, 10, DEFAULT_LABEL_TEMPLATE.borderRadiusMm),
    fontScale: clampNum(raw?.fontScale, 0.5, 2, DEFAULT_LABEL_TEMPLATE.fontScale),
    qrScale: clampNum(raw?.qrScale, 0.5, 2.5, DEFAULT_LABEL_TEMPLATE.qrScale ?? 0.95),
    bandingScale: clampNum(raw?.bandingScale, 0.5, 2.5, DEFAULT_LABEL_TEMPLATE.bandingScale ?? 1),
    sheetMapScale: clampNum(raw?.sheetMapScale, 0.5, 3, DEFAULT_LABEL_TEMPLATE.sheetMapScale ?? 1.5),
    sideColumnPercent: clampNum(raw?.sideColumnPercent, 24, 65, DEFAULT_LABEL_TEMPLATE.sideColumnPercent ?? 48),
    printMode,
    includeOffcuts: raw?.includeOffcuts ?? DEFAULT_LABEL_TEMPLATE.includeOffcuts ?? true,
    showBorder: raw?.showBorder ?? DEFAULT_LABEL_TEMPLATE.showBorder,
    language: lang,
    customHeader: typeof raw?.customHeader === "string" ? raw.customHeader.slice(0, 120) : "",
    customName: typeof raw?.customName === "string" ? raw.customName.slice(0, 120) : "",
    customFooter: typeof raw?.customFooter === "string" ? raw.customFooter.slice(0, 160) : "",
    fields,
  };
}

export const DEFAULT_DXF_LABEL_OPTIONS: DxfLabelOptions = {
  enabled: true,
  cabName: true,
  groupName: true,
  partName: true,
  dimensions: true,
  material: true,
  banding: true,
  grain: true,
  partIndex: true,
  fontScale: 1,
};

export interface CountertopFinishPreset {
  id: string;
  name: string;
  materialName: string;
  color: string;
  edgeProfile: CountertopEdgeProfile;
  category: "quartz" | "marble" | "stone" | "wood";
}

export const COUNTERTOP_FINISH_PRESETS: CountertopFinishPreset[] = [
  { id: "ct-calacatta", name: "Calacatta Quartz", materialName: "Calacatta Gold Quartz 20mm", color: "#f1efe9", edgeProfile: "eased", category: "quartz" },
  { id: "ct-carrara", name: "Carrara Marble", materialName: "Carrara Honed Marble 20mm", color: "#e6e8ea", edgeProfile: "beveled", category: "marble" },
  { id: "ct-concrete", name: "Pietra Concrete", materialName: "Matte Pietra Concrete 30mm", color: "#9da3a8", edgeProfile: "eased", category: "stone" },
  { id: "ct-obsidian", name: "Nero Marquina", materialName: "Nero Marquina Stone 20mm", color: "#2b2f36", edgeProfile: "waterfall", category: "stone" },
  { id: "ct-walnut-slab", name: "Butcher Block Oak", materialName: "Solid White Oak Butcher Block 38mm", color: "#b68b5d", edgeProfile: "bullnose", category: "wood" },
  { id: "ct-sage-terrazzo", name: "Warm Terrazzo", materialName: "Mineral Warm Terrazzo 20mm", color: "#d5cec2", edgeProfile: "eased", category: "stone" },
];

export const uid = () => Math.random().toString(36).slice(2, 10);

/* ================= plywood materials ================= */

export const DEFAULT_PLY_ID = "ply-default";
export const DEFAULT_PLY_COLOR = "#b78a58";

/* ---- drawer slide hardware library ids (declared early: DEFAULT_SETTINGS uses them) ---- */
/** id of the built-in Universal profile (always first, tracks Settings / by-hand rules) */
export const UNIVERSAL_PROFILE_ID = "universal-standard";
/** id of the built-in Blum concealed slide profile */
export const BLUM_PROFILE_ID = "blum-tandem";
/** id of the built-in local-brand profile */
export const DOMICILE_PROFILE_ID = "domicile-standard";
export const DEFAULT_DRAWER_PROFILE_ID = UNIVERSAL_PROFILE_ID;
export const DEFAULT_MACHINE_PROFILE_ID = "generic-router-estimate";
export function defaultMachineTools(toolDiameter = 4, maxStepDown = 3, feedRate = MIN_CNC_FEED_RATE, plungeRate = MIN_CNC_PLUNGE_RATE): MachineToolSlot[] {
  return Array.from({ length: 12 }, (_, index) => {
    const toolNumber = index + 1;
    if (toolNumber === 1) return { toolNumber, name: "End mill", kind: "router", enabled: true, diameter: toolDiameter, maxStepDown, stepOverPercent: 40, spindleSpeed: 0, feedRate: Math.max(MIN_CNC_FEED_RATE, feedRate), plungeRate: Math.max(MIN_CNC_PLUNGE_RATE, plungeRate) };
    if (toolNumber === 2) return { toolNumber, name: "Drill bit", kind: "drill", enabled: true, diameter: 4.9, maxStepDown: 3, stepOverPercent: 40, spindleSpeed: 0, feedRate: MIN_CNC_FEED_RATE, plungeRate: MIN_CNC_PLUNGE_RATE };
    return { toolNumber, name: "", kind: "router", enabled: false, diameter: 4, maxStepDown: 3, stepOverPercent: 40, spindleSpeed: 0, feedRate: MIN_CNC_FEED_RATE, plungeRate: MIN_CNC_PLUNGE_RATE, passDepth: 3 };
  });
}
export const defaultMachineProfiles = (): MachineToolProfile[] => [
  createSyntecAtcProfile(DEFAULT_MACHINE_PROFILE_ID),
];
/** the stock polyboard material, before the user customizes it */
export const STOCK_PLY_NAME = "Default Polyboard";
/** white laminated board — the default look */
export const PLY_WHITE = "#f2f1ed";

/** natural warm oak — default eye-friendly realistic interior look */
export const PLY_OAK_DEFAULT = "#c29b6c";

/** Start every new project cleanly with just the 3 main materials: Plywood, MDF, and Back (veneer).
 *  MDF and Back (veneer) are built-in material classes; Plywood starts with one main entry here. */
export const defaultPlyMaterials = (): PlywoodMaterial[] => [
  { id: DEFAULT_PLY_ID, name: "Plywood", color: PLY_OAK_DEFAULT, opacity: 1, solid: false },
];

/** always returns a valid (non-empty) plywood material list */
export function plyMaterialsOf(S: Settings): PlywoodMaterial[] {
  return Array.isArray(S.plyMaterials) && S.plyMaterials.length ? S.plyMaterials : defaultPlyMaterials();
}

/** the material id a cabinet-unspecified part should use (the project default plywood) */
export function defaultPlyId(S: Settings): string {
  return plyMaterialById(S, S.defaultPlyId).id;
}

/** resolve a plywood material by id — falls back to the project default, then the built-in */
export function plyMaterialById(S: Settings, id?: string | null): PlywoodMaterial {
  const lib = plyMaterialsOf(S);
  if (id) {
    const hit = lib.find((m) => m.id === id);
    if (hit) return hit;
  }
  const def = lib.find((m) => m.id === S.defaultPlyId);
  return def ?? lib[0];
}

/** the material a cabinet is actually cut from (cabinet override → default → first) */
export const plyMaterialOf = (S: Settings, cab: Pick<Cabinet, "matId">): PlywoodMaterial => plyMaterialById(S, cab.matId);

/**
 * Human material name for a part — the single source of truth used by the cut
 * list, BOM, labels, nesting, DXF sheet names and reports:
 *  · plywood → the user plywood library NAME (never generic "Plywood")
 *  · back    → "Veneer back · <ply name>" — the veneer back follows the
 *              cabinet's plywood material (back carries the same matId)
 *  · mdf     → "MDF" · glass → "Glass (ref)"
 */
export const partMatName = (S: Settings, p: { material: string; matId?: string | null }): string => {
  if (p.material === "plywood") return plyMaterialById(S, p.matId ?? null).name;
  if (p.material === "back") {
    const ply = plyMaterialById(S, p.matId ?? null);
    return ply.id === S.defaultPlyId ? "Back (veneer)" : `Back (veneer) · ${ply.name}`;
  }
  if (p.material === "mdf") return "MDF";
  if (p.material === "glass") return "Glass (ref)";
  return p.material;
};

/**
 * Automatic part-to-part nesting clearance for a given cut bit diameter.
 * Example: 4mm bit -> 4.01mm gap, 6mm bit -> 6.01mm gap.
 */
export function gapForCutBit(bitDiameter: number): number {
  if (!Number.isFinite(bitDiameter) || bitDiameter <= 0) return 4.01;
  return Number((bitDiameter + 0.01).toFixed(2));
}

/**
 * Human sheet label with material name beside the sheet number
 * (e.g. "Plywood 16.5mm — Sheet 1", "Back (veneer) 5mm — Sheet 1").
 */
export function formatCncSheetLabel(
  S: Settings,
  sheet: { material: string; matId?: string | null; thickness?: number },
  sheetIndex: number,
): string {
  const matName = partMatName(S, { material: sheet.material, matId: sheet.matId ?? null });
  const thk = sheet.thickness ? ` ${sheet.thickness}mm` : "";
  return `${matName}${thk} — Sheet ${sheetIndex + 1}`;
}

/**
 * Shop material code for CNC output filenames:
 * S = Plywood, V = Veneer/Back, M = MDF.
 */
export function cncMaterialCode(material: string): string {
  const m = (material || "").toLowerCase();
  if (m === "plywood") return "S";
  if (m === "back" || m === "veneer") return "V";
  if (m === "mdf") return "M";
  return (material || "X").slice(0, 1).toUpperCase();
}

/**
 * Export-safe NC filename following shop convention:
 *  · Plywood (S): "S3 _ Sheet_3_16.5mm _Polyboard_WHITE_.TXT"
 *  · Veneer  (V): "V1__Sheet_1 Back_veneer_Sheet_1_5mm.TXT"
 *  · MDF     (M): "M1 _ Sheet_1_18mm _MDF_.TXT"
 */
export function formatCncSheetFilename(
  S: Settings,
  sheet: { material: string; matId?: string | null; thickness?: number; index: number; sheetW?: number; sheetH?: number },
  _controller = "syntec-atc",
  ext = ".TXT",
): string {
  const num = sheet.index + 1;
  const code = cncMaterialCode(sheet.material);
  const thk = sheet.thickness ? `${sheet.thickness}mm` : "";
  const cleanExt = !ext ? "" : ext.startsWith(".") ? ext : `.${ext}`;
  const sanitizeToken = (s: string) =>
    s.replace(/[^\w.-]+/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");

  if (code === "V") {
    const ply = plyMaterialById(S, sheet.matId ?? null);
    const matTok =
      ply.id === S.defaultPlyId
        ? "Back_veneer"
        : `Back_veneer_${sanitizeToken(ply.name)}`;
    const thkPart = thk ? `_${thk}` : "";
    return `${code}${num}__Sheet_${num} ${matTok}_Sheet_${num}${thkPart}${cleanExt}`;
  }

  const rawMat = partMatName(S, { material: sheet.material, matId: sheet.matId ?? null });
  const matTok = sanitizeToken(rawMat) || code;
  const thkPart = thk ? `_${thk}` : "";
  return `${code}${num} _ Sheet_${num}${thkPart} _${matTok}_${cleanExt}`;
}

/**
 * Guarantee unique flat ZIP filenames without changing clean names when no collision occurs.
 */
export function makeUniqueFilename(name: string, used: Set<string>): string {
  if (!used.has(name.toLowerCase())) {
    used.add(name.toLowerCase());
    return name;
  }
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : "";
  let n = 2;
  while (used.has(`${stem} - ${n}${ext}`.toLowerCase())) n++;
  const unique = `${stem} - ${n}${ext}`;
  used.add(unique.toLowerCase());
  return unique;
}

/**
 * Drawer slide lengths offered by the app (cm). Declared before DEFAULT_SETTINGS
 * because the built-in DOMICILE profile reads it while the object is built.
 */
export const AVAILABLE_DRAWER_DEPTHS = [25, 30, 35, 40, 45, 50];

/**
 * Drawer slide-hole X pattern by slide depth (cm), measured mm from the FRONT
 * edge of the side panel. These are the physical hole locations along the
 * slider rail — one key per slide depth, editable in Settings → Drilling.
 */
export const DEFAULT_SLIDE_HOLE_PATTERNS: Record<string, number[]> = {
  "25": [39, 71, 167, 231],
  "30": [39, 71, 167, 231],
  "35": [39, 71, 167, 231],
  "40": [39, 71, 167, 263],
  "45": [39, 71, 167, 263],
  "50": [39, 71, 263, 341],
  // kitchen-mode drawers use a dedicated industry pattern (always 50cm slide)
  kitchen: [38, 61, 261.5, 294.5],
};

const PREVIOUS_DEFAULT_SLIDE_HOLE_PATTERNS: Record<string, number[]> = {
  "25": [39, 71, 125, 217],
  "30": [39, 71, 150, 267],
  "35": [39, 71, 175, 317],
  "40": [39, 71, 200, 367],
  "45": [39, 71, 225, 417],
  "50": [39, 71, 250, 467],
};

const LEGACY_SHARED_SLIDE_HOLE_PATTERN = [39, 71, 167, 231];

/** make sure every slide depth (+ kitchen) has a valid pattern array */
export function normalizeSlidePatterns(p?: Record<string, number[]> | null): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const k of [...AVAILABLE_DRAWER_DEPTHS.map(String), "kitchen"]) {
    const arr = p?.[k];
    out[k] = Array.isArray(arr) && arr.length ? arr.map(Number) : [...DEFAULT_SLIDE_HOLE_PATTERNS[k]];
  }
  return out;
}

/** upgrade legacy/saved settings into the current shape (array → per-depth record) */
export function migrateSettings(raw: Partial<Settings> | undefined | null): Settings {
  const base = { ...DEFAULT_SETTINGS, ...(raw ?? {}) } as Settings;
  const savedMachineProfiles = Array.isArray(raw?.machineProfiles) ? raw.machineProfiles : defaultMachineProfiles();
  const defaultAtcProfile = createSyntecAtcProfile("atc-migration-default");
  base.machineProfiles = savedMachineProfiles
    .filter((profile) => profile && typeof profile.id === "string")
    .map((profile) => {
      if (profile.customConfigured === true || profile.toolLibraryId === "custom-cnc-v1") {
        const fallbackTools = defaultMachineTools();
        const slotCount = Math.max(
          12,
          profile.toolChangerSlots ?? 0,
          Array.isArray(profile.tools) ? profile.tools.length : 0,
        );
        const tools = Array.from({ length: slotCount }, (_, index) => {
          const toolNumber = index + 1;
          const savedTool = Array.isArray(profile.tools)
            ? profile.tools.find((tool) => tool.toolNumber === toolNumber)
            : undefined;
          const fb = fallbackTools[index] ?? {
            toolNumber,
            name: "",
            kind: "router" as const,
            enabled: false,
            diameter: 4,
            maxStepDown: 3,
            stepOverPercent: 40,
            spindleSpeed: 0,
            feedRate: MIN_CNC_FEED_RATE,
            plungeRate: MIN_CNC_PLUNGE_RATE,
            passDepth: 3,
          };
          const merged = { ...fb, ...(savedTool ?? {}), toolNumber };
          // Safe migration: upgrade unmodified legacy T6 Ball Nose preset to flat 6mm router/grooving cutter
          if (
            merged.toolNumber === 6 &&
            (merged.toolId === "TL-06-BALL6" ||
              (merged.toolShape === "ball-nose" && merged.name === "T6 Ball Nose Ø6mm"))
          ) {
            return createFlat6mmT6Slot();
          }
          // Safe migration: restore active Izzat T5 Ø4.9mm drill (F6000 / plunge F9000) for shelf & drawer slide holes.
          // Preserve custom user-edited T5 tools.
          if (
            profile.id === IZZAT_MACHINE_PROFILE_ID &&
            merged.toolNumber === 5 &&
            (merged.toolId === "TL-05-EMPTY" ||
              merged.toolId === "TL-05-UP5" ||
              merged.toolId === "TL-05-DRILL49" ||
              (merged.kind === "router" &&
                merged.toolShape === "upcut" &&
                merged.name === "T5 Upcut Groove Ø5mm" &&
                Math.abs(merged.diameter - 5) <= 0.05))
          ) {
            const savedT6 = Array.isArray(profile.tools) ? profile.tools.find((t) => t.toolNumber === 6) : undefined;
            const t6Ref = savedT6 && savedT6.enabled && Math.abs(savedT6.diameter - 6) <= 0.1
              ? savedT6
              : createFlat6mmT6Slot();
            return createIzzatT5DrillSlot(t6Ref);
          }
          // Workshop standard: محمد (Qarnawi) -> T4 = Ø4mm, T6 = Ø6mm; عزات (Izzat) -> T4 = Ø4mm, T6 = Ø6mm
          if (
            profile.id === QARNAWI_MACHINE_PROFILE_ID &&
            merged.toolNumber === 4 &&
            (!merged.enabled || merged.kind !== "router" || Math.abs(merged.diameter - 4) > 0.1)
          ) {
            return createQarnawi20ToolPreset().tools.find((t) => t.toolNumber === 4) ?? { ...fb, enabled: true, kind: "router" as const, diameter: 4 };
          }
          if (
            profile.id === IZZAT_MACHINE_PROFILE_ID &&
            merged.toolNumber === 4 &&
            (!merged.enabled || merged.kind !== "router" || Math.abs(merged.diameter - 4) > 0.1)
          ) {
            return createIzzat12ToolPreset().tools.find((t) => t.toolNumber === 4) ?? { ...fb, enabled: true, kind: "router" as const, diameter: 4 };
          }
          if (
            (profile.id === QARNAWI_MACHINE_PROFILE_ID || profile.id === IZZAT_MACHINE_PROFILE_ID) &&
            merged.toolNumber === 6 &&
            (!merged.enabled || merged.kind !== "router" || Math.abs(merged.diameter - 6) > 0.1)
          ) {
            return createFlat6mmT6Slot();
          }
          return merged;
        });
        const validControllers = new Set(["grbl", "mach3", "linuxcnc", "syntec-atc", "artcam-atc", "iso-tap"]);
        const controller = validControllers.has(profile.controller) ? profile.controller : ("syntec-atc" as const);
        const activeCutTool = tools.find((tool) =>
          tool.toolNumber === profile.activeCutToolNumber && tool.enabled && tool.kind === "router",
        ) ?? tools.find((tool) => tool.enabled && tool.kind === "router") ?? tools[0];
        const normalizedWorkAreaX =
          (profile.id === IZZAT_MACHINE_PROFILE_ID || profile.id === QARNAWI_MACHINE_PROFILE_ID) &&
          profile.workAreaX === 3050 &&
          profile.workAreaY === 3050
            ? 1220
            : profile.workAreaX;
        const isLinkedWorkshopProfile =
          profile.id === IZZAT_MACHINE_PROFILE_ID || profile.id === QARNAWI_MACHINE_PROFILE_ID;
        return {
          ...profile,
          id: profile.id || uid(),
          name: typeof profile.name === "string" && profile.name.trim() ? profile.name.trim() : "Custom CNC Machine",
          customConfigured: true,
          controller: isLinkedWorkshopProfile ? ("syntec-atc" as const) : controller,
          postDialectId: isLinkedWorkshopProfile ? "syntec-e60-atc" : profile.postDialectId,
          homeX: isLinkedWorkshopProfile ? 0 : profile.homeX,
          homeY: isLinkedWorkshopProfile ? 3050 : profile.homeY,
          parkZ: isLinkedWorkshopProfile ? 120 : profile.parkZ,
          defaultSafeZ: isLinkedWorkshopProfile ? 70 : profile.defaultSafeZ,
          workAreaX: normalizedWorkAreaX,
          toolChangerSlots: profile.toolChangerSlots ?? slotCount,
          verificationMap:
            profile.id === IZZAT_MACHINE_PROFILE_ID &&
            profile.verificationMap?.multiToolSequence !== "unverified"
              ? {
                  ...profile.verificationMap,
                  multiToolSequence: "confirmed" as const,
                }
              : profile.verificationMap,
          extensionDrillUnit: profile.extensionDrillUnit
            ? {
                ...profile.extensionDrillUnit,
                dustHose: profile.extensionDrillUnit.dustHose ?? createDefaultDustHoseConfig(),
              }
            : profile.id === QARNAWI_MACHINE_PROFILE_ID
              ? {
                  ...createDefaultExtensionDrillUnit(),
                  enabled: false,
                  unitName: "9-Spindle Drill Unit (Auto-PLC)",
                  drillToolCode: "T21",
                  dustHose: createDefaultDustHoseConfig(),
                }
              : undefined,
          tools,
          activeCutToolNumber: activeCutTool?.toolNumber ?? 1,
          activeDrillToolNumber: tools.some((tool) =>
            tool.toolNumber === profile.activeDrillToolNumber && tool.enabled && tool.kind === "drill",
          ) ? profile.activeDrillToolNumber : 0,
        };
      }
      if (profile.toolLibraryId === ARTCAM_TDB_TOOL_LIBRARY_ID) {
        const defaults = defaultMachineTools();
        const tools = Array.from({ length: 12 }, (_, index) => {
          const toolNumber = index + 1;
          const savedTool = Array.isArray(profile.tools)
            ? profile.tools.find((tool) => tool.toolNumber === toolNumber)
            : undefined;
          return { ...defaults[index]!, ...(savedTool ?? {}), toolNumber };
        });
        const activeCutTool = tools.find((tool) =>
          tool.toolNumber === profile.activeCutToolNumber && tool.enabled && tool.kind === "router",
        ) ?? tools.find((tool) => tool.enabled && tool.kind === "router");
        const hasCabinetToolMap = tools.some((tool) =>
          tool.toolNumber === ATC_T4_CUT_TOOL_NUMBER && tool.enabled && tool.toolShape === "end-mill",
        ) && tools.some((tool) =>
          tool.toolNumber === ATC_T5_LINEAR_CLEAR_TOOL_NUMBER && tool.enabled && tool.toolShape === "end-mill",
        );
        return {
          ...profile,
          id: profile.id || uid(),
          controller: "syntec-atc" as const,
          operationToolingId: hasCabinetToolMap ? ATC_OPERATION_TOOLING_RULES_ID : "",
          tools,
          activeCutToolNumber: hasCabinetToolMap ? ATC_T4_CUT_TOOL_NUMBER : activeCutTool?.toolNumber ?? 1,
          activeDrillToolNumber: tools.some((tool) =>
            tool.toolNumber === profile.activeDrillToolNumber && tool.enabled && tool.kind === "drill",
          ) ? profile.activeDrillToolNumber : 0,
          sourceTdbWarnings: Array.isArray(profile.sourceTdbWarnings) ? profile.sourceTdbWarnings : [],
        };
      }
      const legacySyntecAtcPreset = profile.controller === "syntec-atc" &&
        (profile.toolLibraryId === "atc-tools-tdb-v1" || profile.name === "Syntec ATC · ATC TOOLS.tdb");
      const importedAtcToolLibrary = profile.toolLibraryId === ATC_TDB_TOOL_LIBRARY_ID ||
        profile.toolLibraryId === "atc-tools-tdb-v1" ||
        profile.name === "Syntec ATC · ATC TOOLS.tdb" ||
        profile.name === "Syntec ATC · ATC CNC.tdb";
      const migrateToTdbTools = !importedAtcToolLibrary;
      const initializeReferenceToolData = !profile.tools?.length ||
        profile.tools.some((tool) => !Number.isFinite(tool.stepOverPercent) || !Number.isFinite(tool.spindleSpeed));
      const initializeAtcTooling = profile.operationToolingId !== ATC_OPERATION_TOOLING_RULES_ID;
      const savedProfileName = typeof profile.name === "string" && profile.name.trim() ? profile.name.trim() : "Machine profile";
      const tools = Array.from({ length: 12 }, (_, index) => {
        const toolNumber = index + 1;
        const savedTool = Array.isArray(profile.tools) ? profile.tools.find((tool) => tool.toolNumber === toolNumber) : undefined;
        const sourceTool = ATC_TOOL_LIBRARY.find((tool) => tool.toolNumber === toolNumber);
        const fallback = defaultAtcProfile.tools[index]!;
        return {
          ...fallback,
          ...(!migrateToTdbTools ? savedTool ?? {} : {}),
          toolNumber,
          name: sourceTool?.name ?? fallback.name,
          toolShape: sourceTool?.toolShape ?? fallback.toolShape,
          kind: !migrateToTdbTools && !(initializeAtcTooling && toolNumber === ATC_T5_TOOL_NUMBER &&
            savedTool?.kind === "drill" &&
            Math.abs((savedTool.diameter ?? 0) - 5) <= 0.1)
            ? savedTool?.kind === "drill" ? "drill" as const : fallback.kind
            : fallback.kind,
          enabled: legacySyntecAtcPreset
            ? fallback.enabled
            : migrateToTdbTools
            ? fallback.enabled
            : initializeAtcTooling && [
              ATC_T4_CUT_TOOL_NUMBER,
              ATC_T5_LINEAR_CLEAR_TOOL_NUMBER,
            ].includes(toolNumber)
              ? true
              : typeof savedTool?.enabled === "boolean" ? savedTool.enabled : fallback.enabled,
          diameter: sourceTool?.diameter ?? fallback.diameter,
          sourceDescription: sourceTool?.sourceDescription,
          sourceStepOverMm: sourceTool?.sourceStepOverMm,
          sourceSpindleSpeedRpm: sourceTool?.sourceSpindleSpeedRpm,
          sourceFeedRateMmPerSec: sourceTool?.sourceFeedRateMmPerSec,
          sourcePlungeRateMmPerSec: sourceTool?.sourcePlungeRateMmPerSec,
          maxStepDown: legacySyntecAtcPreset || migrateToTdbTools || initializeReferenceToolData
            ? fallback.maxStepDown
            : savedTool && Number.isFinite(savedTool.maxStepDown) && savedTool.maxStepDown > 0 ? savedTool.maxStepDown : fallback.maxStepDown,
          stepOverPercent: legacySyntecAtcPreset || initializeReferenceToolData || !savedTool || !Number.isFinite(savedTool.stepOverPercent)
            ? fallback.stepOverPercent
            : savedTool.stepOverPercent,
          spindleSpeed: legacySyntecAtcPreset || initializeReferenceToolData || !savedTool || !Number.isFinite(savedTool.spindleSpeed)
            ? fallback.spindleSpeed
            : savedTool.spindleSpeed,
          feedRate: legacySyntecAtcPreset || migrateToTdbTools || initializeReferenceToolData
            ? fallback.feedRate
            : savedTool && Number.isFinite(savedTool.feedRate) && savedTool.feedRate > 0 ? savedTool.feedRate : fallback.feedRate,
          plungeRate: legacySyntecAtcPreset || migrateToTdbTools || initializeReferenceToolData
            ? fallback.plungeRate
            : savedTool && Number.isFinite(savedTool.plungeRate) && savedTool.plungeRate > 0 ? savedTool.plungeRate : fallback.plungeRate,
          passDepth: 0,
        };
      });
      const activeCutToolNumber = tools.find((tool) => tool.toolNumber === ATC_T4_CUT_TOOL_NUMBER)?.toolNumber ??
        tools.find((tool) => tool.enabled && tool.kind === "router")?.toolNumber ?? 1;
      const requestedDrillTool = tools.find((tool) =>
        tool.toolNumber === profile.activeDrillToolNumber && tool.enabled && tool.kind === "drill",
      );
      const activeDrillToolNumber = requestedDrillTool?.toolNumber ??
        tools.find((tool) => tool.enabled && tool.kind === "drill")?.toolNumber ?? 0;
      return {
        ...profile,
        id: profile.id || uid(),
        name: legacySyntecAtcPreset || savedProfileName === "Syntec ATC · ATC TOOLS.tdb"
          ? "Syntec ATC · ATC CNC.tdb"
          : migrateToTdbTools && (savedProfileName === "GRBL router" || savedProfileName === "Generic router (estimate only)")
          ? "Syntec ATC · ATC CNC.tdb"
          : savedProfileName,
        controller: "syntec-atc" as const,
        toolLibraryId: ATC_TDB_TOOL_LIBRARY_ID,
        operationToolingId: ATC_OPERATION_TOOLING_RULES_ID,
        spindleSpeedConfigured: legacySyntecAtcPreset || initializeReferenceToolData
          ? defaultAtcProfile.spindleSpeedConfigured
          : !migrateToTdbTools && profile.spindleSpeedConfigured === true,
        spindleSpeed: legacySyntecAtcPreset || initializeReferenceToolData
          ? defaultAtcProfile.spindleSpeed
          : !migrateToTdbTools && profile.spindleSpeedConfigured === true && Number.isFinite(profile.spindleSpeed) && profile.spindleSpeed > 0
            ? profile.spindleSpeed
            : 0,
        toolDiameter: defaultAtcProfile.toolDiameter,
        maxStepDown: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile.maxStepDown) ? profile.maxStepDown : 0,
        feedRate: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile.feedRate) ? profile.feedRate : 0,
        plungeRate: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile.plungeRate) ? profile.plungeRate : 0,
        rapidRate: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile.rapidRate) ? profile.rapidRate : 0,
        tools,
        activeCutToolNumber,
        activeDrillToolNumber,
      };
    })
    .map((profile) => {
      const firstTool = profile.tools.find((tool) => tool.toolNumber === profile.activeCutToolNumber)!;
      return {
        ...profile,
        toolDiameter: firstTool.diameter,
        maxStepDown: firstTool.maxStepDown,
        feedRate: firstTool.feedRate,
        plungeRate: firstTool.plungeRate,
      };
    });
  const savedCncSimulation = raw?.cncSimulation;
  const cncDefaults = DEFAULT_SETTINGS.cncSimulation;
  const positiveCncValue = (value: number | undefined, fallback: number) =>
    typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
  const validControllers = new Set(["grbl", "mach3", "linuxcnc", "syntec-atc", "artcam-atc", "iso-tap"]);
  const validOffsets = new Set(["G54", "G55", "G56", "G57", "G58", "G59"]);
  const validHoldDown = new Set(["none", "tabs", "onion-skin", "both"]);
  const validPark = new Set(["safe-z", "g28", "g53-z0"]);
  const activeIsWorkshopLinked =
    base.activeMachineProfileId === IZZAT_MACHINE_PROFILE_ID ||
    base.activeMachineProfileId === QARNAWI_MACHINE_PROFILE_ID;
  base.cncSimulation = {
    safeZ: activeIsWorkshopLinked
      ? (savedCncSimulation?.safeZ && savedCncSimulation.safeZ >= 70 ? savedCncSimulation.safeZ : 70)
      : (savedCncSimulation?.safeZ && savedCncSimulation.safeZ !== 25 ? positiveCncValue(savedCncSimulation.safeZ, cncDefaults.safeZ) : 70),
    origin: savedCncSimulation?.origin === "bottom-right" || savedCncSimulation?.origin === "top-left" || savedCncSimulation?.origin === "top-right"
      ? savedCncSimulation.origin
      : cncDefaults.origin,
    materialZZero: "bottom",
    grooveDepth: positiveCncValue(savedCncSimulation?.grooveDepth, cncDefaults.grooveDepth),
    tabCount: typeof savedCncSimulation?.tabCount === "number" && Number.isInteger(savedCncSimulation.tabCount) && savedCncSimulation.tabCount >= 2 ? savedCncSimulation.tabCount : cncDefaults.tabCount,
    tabWidth: positiveCncValue(savedCncSimulation?.tabWidth, cncDefaults.tabWidth),
    tabThickness: positiveCncValue(savedCncSimulation?.tabThickness, cncDefaults.tabThickness),
    playbackSpeed: positiveCncValue(savedCncSimulation?.playbackSpeed, cncDefaults.playbackSpeed),
    showToolEnvelope: typeof savedCncSimulation?.showToolEnvelope === "boolean" ? savedCncSimulation.showToolEnvelope : cncDefaults.showToolEnvelope,
    showTabMarkers: !savedCncSimulation?.holdDownMigratedV2
      ? false
      : (typeof savedCncSimulation?.showTabMarkers === "boolean" ? savedCncSimulation.showTabMarkers : cncDefaults.showTabMarkers),
    controller: activeIsWorkshopLinked
      ? "syntec-atc"
      : (savedCncSimulation?.controller && validControllers.has(savedCncSimulation.controller) ? savedCncSimulation.controller : cncDefaults.controller),
    emitMetricG21: typeof savedCncSimulation?.emitMetricG21 === "boolean" ? savedCncSimulation.emitMetricG21 : cncDefaults.emitMetricG21,
    workOffset: savedCncSimulation?.workOffset && validOffsets.has(savedCncSimulation.workOffset) ? savedCncSimulation.workOffset : cncDefaults.workOffset,
    rampEnabled: typeof savedCncSimulation?.rampEnabled === "boolean" ? savedCncSimulation.rampEnabled : cncDefaults.rampEnabled,
    rampLengthMm: positiveCncValue(savedCncSimulation?.rampLengthMm, cncDefaults.rampLengthMm ?? 24),
    holdDownMode: savedCncSimulation?.holdDownMode && validHoldDown.has(savedCncSimulation.holdDownMode)
      ? (!savedCncSimulation.holdDownMigratedV2 && savedCncSimulation.holdDownMode === "tabs"
          ? "none"
          : savedCncSimulation.holdDownMode)
      : cncDefaults.holdDownMode,
    holdDownMigratedV2: true,
    onionSkinMm: positiveCncValue(savedCncSimulation?.onionSkinMm, cncDefaults.onionSkinMm ?? 0.3),
    useCannedDrill: typeof savedCncSimulation?.useCannedDrill === "boolean" ? savedCncSimulation.useCannedDrill : cncDefaults.useCannedDrill,
    vacuumControl: typeof savedCncSimulation?.vacuumControl === "boolean" ? savedCncSimulation.vacuumControl : false,
    parkMode: savedCncSimulation?.parkMode && validPark.has(savedCncSimulation.parkMode) ? savedCncSimulation.parkMode : cncDefaults.parkMode,
    optimizeRapids: typeof savedCncSimulation?.optimizeRapids === "boolean" ? savedCncSimulation.optimizeRapids : cncDefaults.optimizeRapids,
    viewMode: savedCncSimulation?.viewMode === "3d" ? "3d" : "2d",
    machineHomeX: activeIsWorkshopLinked
      ? 0
      : (typeof savedCncSimulation?.machineHomeX === "number" && Number.isFinite(savedCncSimulation.machineHomeX) ? savedCncSimulation.machineHomeX : 0),
    machineHomeY: activeIsWorkshopLinked
      ? 3050
      : (typeof savedCncSimulation?.machineHomeY === "number" && Number.isFinite(savedCncSimulation.machineHomeY) ? savedCncSimulation.machineHomeY : 3050),
    machineParkZ: activeIsWorkshopLinked
      ? 120
      : positiveCncValue(savedCncSimulation?.machineParkZ, cncDefaults.machineParkZ ?? 120),
    exactStopG61: savedCncSimulation?.exactStopMigratedV1
      ? savedCncSimulation.exactStopG61 === true
      : false,
    exactStopMigratedV1: true,
    cutBitMode:
      !savedCncSimulation?.tooling4635MigratedV1 && savedCncSimulation?.cutBitMode === "manual"
        ? "auto-from-gap"
        : savedCncSimulation?.cutBitMode === "force-4mm" ||
            savedCncSimulation?.cutBitMode === "force-6mm" ||
            savedCncSimulation?.cutBitMode === "manual" ||
            savedCncSimulation?.cutBitMode === "auto-from-gap"
          ? savedCncSimulation.cutBitMode
          : "auto-from-gap",
    tooling4635MigratedV1: true,
    holeToolNumber:
      savedCncSimulation?.tooling4635MigratedV1 &&
      typeof savedCncSimulation?.holeToolNumber === "number" &&
      savedCncSimulation.holeToolNumber > 0
        ? savedCncSimulation.holeToolNumber
        : undefined,
    drawerGrooveToolNumber:
      savedCncSimulation?.tooling4635MigratedV1 &&
      typeof savedCncSimulation?.drawerGrooveToolNumber === "number" &&
      savedCncSimulation.drawerGrooveToolNumber > 0
        ? savedCncSimulation.drawerGrooveToolNumber
        : undefined,
    linearGrooveToolNumber:
      savedCncSimulation?.tooling4635MigratedV1 &&
      typeof savedCncSimulation?.linearGrooveToolNumber === "number" &&
      savedCncSimulation.linearGrooveToolNumber > 0
        ? savedCncSimulation.linearGrooveToolNumber
        : undefined,
    cutToolNumber:
      savedCncSimulation?.tooling4635MigratedV1 &&
      typeof savedCncSimulation?.cutToolNumber === "number" &&
      savedCncSimulation.cutToolNumber > 0
        ? savedCncSimulation.cutToolNumber
        : undefined,
    shelfDrawerHoleToolChoice:
      savedCncSimulation?.shelfDrawerHoleToolChoice === "t4" ||
      savedCncSimulation?.shelfDrawerHoleToolChoice === "t5" ||
      savedCncSimulation?.shelfDrawerHoleToolChoice === "ask"
        ? savedCncSimulation.shelfDrawerHoleToolChoice
        : "t5",
    use4mmForSmallPartsOn6mmSheet:
      typeof savedCncSimulation?.use4mmForSmallPartsOn6mmSheet === "boolean"
        ? savedCncSimulation.use4mmForSmallPartsOn6mmSheet
        : true,
  };
  base.edgeBandDeductionEnabled = base.edgeBandDeductionEnabled === true;
  base.edgeBandThicknessMm =
    typeof base.edgeBandThicknessMm === "number" && Number.isFinite(base.edgeBandThicknessMm) && base.edgeBandThicknessMm >= 0 && base.edgeBandThicknessMm <= 5
      ? Math.round(base.edgeBandThicknessMm * 100) / 100
      : 1;
  for (const profile of base.machineProfiles) {
    profile.kerfOffsetMm =
      typeof profile.kerfOffsetMm === "number" && Number.isFinite(profile.kerfOffsetMm)
        ? Math.max(-0.5, Math.min(0.5, Math.round(profile.kerfOffsetMm * 100) / 100))
        : 0;
    profile.holeDiameterOffsetMm =
      typeof profile.holeDiameterOffsetMm === "number" && Number.isFinite(profile.holeDiameterOffsetMm)
        ? Math.max(-0.5, Math.min(0.5, Math.round(profile.holeDiameterOffsetMm * 100) / 100))
        : 0;
    let activeCutTool = profile.tools.find((tool) =>
      tool.toolNumber === profile.activeCutToolNumber && tool.enabled && tool.kind === "router",
    );
    if (!activeCutTool) {
      activeCutTool = profile.tools.find((tool) => tool.enabled && tool.kind === "router");
      if (!activeCutTool) {
        activeCutTool = profile.tools.find((tool) => tool.toolNumber === 1)!;
        const defaultRouter = defaultMachineTools(profile.toolDiameter, profile.maxStepDown, profile.feedRate, profile.plungeRate)[0]!;
        Object.assign(activeCutTool, defaultRouter);
      }
      profile.activeCutToolNumber = activeCutTool.toolNumber;
    }

    let activeDrillTool = profile.activeDrillToolNumber === 0 ? undefined : profile.tools.find((tool) =>
      tool.toolNumber === profile.activeDrillToolNumber && tool.enabled && tool.kind === "drill",
    );
    if (profile.activeDrillToolNumber !== 0 && !activeDrillTool) {
      activeDrillTool = profile.tools.find((tool) => tool.toolNumber === 2 && tool.toolNumber !== activeCutTool!.toolNumber);
      if (!activeDrillTool) {
        activeDrillTool = profile.tools.find((tool) => tool.toolNumber !== activeCutTool!.toolNumber)!;
      }
      const defaultDrill = defaultMachineTools()[1]!;
      Object.assign(activeDrillTool, defaultDrill);
      profile.activeDrillToolNumber = activeDrillTool.toolNumber;
    }

    if (!profile.routerPlunge4500MigratedV1) {
      profile.routerPlunge4500MigratedV1 = true;
    }

    if (profile.toolLibraryId !== ATC_TDB_TOOL_LIBRARY_ID && !profile.minFeed9000Plunge5000MigratedV1) {
      profile.tools = profile.tools.map((tool) =>
        tool.enabled &&
        tool.diameter > 0 &&
        !tool.preserveExactRates &&
        !(profile.id === IZZAT_MACHINE_PROFILE_ID && tool.toolNumber === 1 && Math.abs(tool.diameter - 3) <= 0.15)
          ? {
              ...tool,
              feedRate: Math.max(minFeedRateForTool(tool), tool.feedRate || 0),
              plungeRate: Math.max(MIN_CNC_PLUNGE_RATE, tool.plungeRate || 0),
            }
          : tool,
      );
      if (profile.extensionDrillUnit) {
        profile.extensionDrillUnit = {
          ...profile.extensionDrillUnit,
          plungeRate: Math.max(MIN_CNC_PLUNGE_RATE, profile.extensionDrillUnit.plungeRate || 0),
        };
      }
      profile.minFeed9000Plunge5000MigratedV1 = true;
    }

    if (!profile.feed6mm12000PlungeAll9000MigratedV1) {
      profile.tools = profile.tools.map((tool) => {
        if (tool.diameter <= 0 || tool.preserveExactRates) return tool;
        const is3mm = Math.abs(tool.diameter - 3) <= 0.15;
        const is4mm = Math.abs(tool.diameter - 4) <= 0.1;
        const is49mm = Math.abs(tool.diameter - 4.9) <= 0.15;
        const is6mm = Math.abs(tool.diameter - 6) <= 0.1;
        const targetFeed = is6mm
          ? DEFAULT_6MM_FEED_RATE
          : is3mm || is4mm || is49mm
            ? DEFAULT_4MM_FEED_RATE
            : (tool.feedRate > 0 ? tool.feedRate : minFeedRateForTool(tool));
        return {
          ...tool,
          feedRate: targetFeed,
          plungeRate: MIN_CNC_PLUNGE_RATE,
        };
      });
      if (profile.extensionDrillUnit) {
        profile.extensionDrillUnit = {
          ...profile.extensionDrillUnit,
          plungeRate: MIN_CNC_PLUNGE_RATE,
        };
      }
      profile.feed6mm12000PlungeAll9000MigratedV1 = true;
    }

    if (profile.id === QARNAWI_MACHINE_PROFILE_ID && !profile.qarnawiRack2026MigratedV1) {
      const qarnawiPreset = createQarnawi20ToolPreset();
      const targetSlots = new Set([1, 2, 4, 6, 11, 12, 13, 14]);
      const byNum = new Map(qarnawiPreset.tools.map((t) => [t.toolNumber, t]));
      profile.tools = profile.tools.map((tool) =>
        targetSlots.has(tool.toolNumber) && byNum.has(tool.toolNumber)
          ? { ...byNum.get(tool.toolNumber)! }
          : tool,
      );
      if (profile.activeCutToolNumber === 2) {
        profile.activeCutToolNumber = 4;
      }
      const primaryCut = profile.tools.find((t) => t.toolNumber === profile.activeCutToolNumber) ?? byNum.get(4)!;
      profile.toolDiameter = primaryCut.diameter;
      profile.maxStepDown = primaryCut.maxStepDown;
      profile.feedRate = primaryCut.feedRate;
      profile.plungeRate = primaryCut.plungeRate;
      profile.spindleSpeed = primaryCut.spindleSpeed;
      profile.machineNotes = qarnawiPreset.machineNotes;
      profile.qarnawiRack2026MigratedV1 = true;
    }

    if (profile.id === QARNAWI_MACHINE_PROFILE_ID) {
      profile.tools = profile.tools.map((tool) =>
        tool.toolNumber === 6 &&
        !tool.preserveExactRates &&
        tool.feedRate === DEFAULT_6MM_FEED_RATE &&
        Math.abs(tool.diameter - 6) <= 0.1
          ? { ...tool, feedRate: QARNAWI_T6_FEED_RATE }
          : tool,
      );
    }

    if (profile.id === IZZAT_MACHINE_PROFILE_ID || profile.id === QARNAWI_MACHINE_PROFILE_ID) {
      const target4mmSlot = 4;
      let updated4mm = false;
      profile.tools = profile.tools.map((tool) => {
        if (
          tool.toolNumber === target4mmSlot &&
          !tool.preserveExactRates &&
          tool.feedRate === MIN_CNC_FEED_RATE &&
          Math.abs(tool.diameter - 4) <= 0.1
        ) {
          updated4mm = true;
          return { ...tool, feedRate: DEFAULT_4MM_FEED_RATE };
        }
        return tool;
      });
      if (updated4mm && profile.activeCutToolNumber === target4mmSlot && profile.feedRate === MIN_CNC_FEED_RATE) {
        profile.feedRate = DEFAULT_4MM_FEED_RATE;
      }
    }

    if (profile.id === IZZAT_MACHINE_PROFILE_ID && !profile.izzatT1Back3mmMigratedV1) {
      profile.tools = profile.tools.map((tool) => {
        if (tool.toolNumber !== 1) return tool;
        const isPlaceholderT1 =
          tool.toolId === "TL-01-COMP6" ||
          (tool.kind === "router" && tool.name === "T1 Compression Ø6mm" && Math.abs(tool.diameter - 6) <= 0.1);
        return isPlaceholderT1 ? createIzzatT1Back3mmSlot() : tool;
      });
      profile.izzatT1Back3mmMigratedV1 = true;
    }

    // Ensure built-in Ø3mm/Ø4mm/Ø6mm router bits use end-mill shape (while Ø4.9mm stays drill).
    profile.tools = profile.tools.map((tool) => {
      if (
        tool.kind === "router" &&
        tool.toolShape === "slot-drill" &&
        Math.abs(tool.diameter - 4) <= 0.1 &&
        (tool.toolId === "TL-04-SLOT4" || tool.toolId === "TL-02-SLOT4" || tool.toolId === "SYN-T4-SLOT4")
      ) {
        return {
          ...tool,
          toolShape: "end-mill",
          name: tool.name === "4.000 mm dia. slot drill" ? `T${tool.toolNumber} End Mill Ø4mm` : tool.name,
        };
      }
      if (
        tool.kind === "router" &&
        tool.toolShape === "grooving-cutter" &&
        Math.abs(tool.diameter - 6) <= 0.1 &&
        (tool.toolId === "TL-06-FLAT6" || tool.toolId === "SYN-T6-GROOVE6")
      ) {
        return {
          ...tool,
          toolShape: "end-mill",
          name:
            tool.name === "T6 Flat Router Ø6mm" || tool.name === "T6 - 6 mm Groove Cutter"
              ? `T${tool.toolNumber} End Mill Ø6mm`
              : tool.name,
        };
      }
      return tool;
    });

    // Migrate unmodified default Ø3mm, Ø4mm, Ø4.9mm, and Ø6mm slots to the workshop feed/plunge standard
    // (Ø3mm F6000 / P9000, Ø4mm F6000 / P9000, Ø4.9mm drill F6000 / P9000, Ø6mm F12000 / P9000).
    // Respects preserveExactRates and custom user-edited tool IDs/rates.
    profile.tools = profile.tools.map((tool) => {
      if (tool.diameter <= 0 || tool.preserveExactRates) return tool;
      if (tool.toolId === "TL-01-BACK3" && Math.abs(tool.diameter - 3) <= 0.15) {
        if (tool.feedRate === 6000 && tool.plungeRate === 6000) {
          return { ...tool, plungeRate: MIN_CNC_PLUNGE_RATE };
        }
        return tool;
      }
      if (
        (tool.toolId === "TL-04-SLOT4" || tool.toolId === "TL-02-SLOT4" || tool.toolId === "SYN-T4-SLOT4") &&
        Math.abs(tool.diameter - 4) <= 0.1
      ) {
        if (tool.feedRate === MIN_CNC_FEED_RATE || tool.feedRate === 3600 || tool.plungeRate === 2400 || tool.plungeRate === 4500) {
          return { ...tool, feedRate: DEFAULT_4MM_FEED_RATE, plungeRate: MIN_CNC_PLUNGE_RATE };
        }
        return tool;
      }
      if (tool.toolId === "TL-05-DRILL49" && Math.abs(tool.diameter - 4.9) <= 0.15) {
        if (tool.feedRate === DEFAULT_6MM_FEED_RATE || tool.plungeRate !== MIN_CNC_PLUNGE_RATE) {
          return { ...tool, feedRate: DEFAULT_4MM_FEED_RATE, plungeRate: MIN_CNC_PLUNGE_RATE };
        }
        return tool;
      }
      if (
        (tool.toolId === "TL-06-FLAT6" || tool.toolId === "SYN-T6-GROOVE6") &&
        Math.abs(tool.diameter - 6) <= 0.1
      ) {
        if (tool.feedRate === 10000) {
          return { ...tool, feedRate: DEFAULT_6MM_FEED_RATE, plungeRate: MIN_CNC_PLUNGE_RATE };
        }
        return tool;
      }
      return tool;
    });

    if (
      profile.toolLibraryId !== ATC_TDB_TOOL_LIBRARY_ID &&
      profile.tools.length >= 15 &&
      !profile.hingeT15MigratedV1
    ) {
      profile.tools = profile.tools.map((tool) => {
        if (tool.toolNumber === 15) return createHinge35mmT15Slot();
        if (
          tool.toolNumber === 7 &&
          tool.kind === "drill" &&
          (tool.toolShape === "hinge-boring" || Math.abs(tool.diameter - 35) <= 1)
        ) {
          return {
            toolNumber: 7,
            toolId: "TL-07-SPARE",
            name: "Spare ATC Slot 7",
            kind: "router",
            toolShape: "unknown",
            holderInfo: "Empty (Hinge Ø35mm moved to T15)",
            enabled: false,
            diameter: 0,
            maxStepDown: 0,
            stepOverPercent: 30,
            spindleSpeed: 0,
            feedRate: 0,
            plungeRate: 0,
          };
        }
        return tool;
      });
      profile.hingeT15MigratedV1 = true;
    }

    const firstTool = (profile.toolLibraryId === ARTCAM_TDB_TOOL_LIBRARY_ID || profile.customConfigured === true || profile.toolLibraryId === "custom-cnc-v1")
      ? (profile.tools.find((tool) => tool.toolNumber === profile.activeCutToolNumber) ?? profile.tools.find((tool) => tool.enabled && tool.kind === "router") ?? profile.tools[0]!)
      : profile.tools.find((tool) => tool.toolNumber === 1)!;
    profile.toolDiameter = firstTool.diameter;
    profile.maxStepDown = firstTool.maxStepDown;
    profile.feedRate = firstTool.feedRate;
    profile.plungeRate = firstTool.plungeRate;
  }
  if (!base.machineProfiles.length) base.machineProfiles = defaultMachineProfiles();
  if (!base.machineProfiles.some((profile) => profile.id === base.activeMachineProfileId)) {
    base.activeMachineProfileId = base.machineProfiles[0].id;
  }
  base.toolpathValidationRecords = Array.isArray(raw?.toolpathValidationRecords)
    ? raw.toolpathValidationRecords.filter((record): record is ToolpathValidationRecord =>
      !!record &&
      typeof record.id === "string" &&
      typeof record.jobName === "string" &&
      typeof record.partKey === "string" &&
      typeof record.geometrySignature === "string" &&
      typeof record.profileId === "string" &&
      Number.isFinite(record.appCutDistanceMm) &&
      Number.isFinite(record.appEstimatedSeconds) &&
      Number.isFinite(record.referenceCutDistanceMm) &&
      Number.isFinite(record.referenceSeconds) &&
      typeof record.recordedAt === "string",
    )
    : [];
  if (raw?.drawerBottomThk == null) base.drawerBottomThk = base.backThk;
  if (raw?.kitchenDrawerBoxThk == null) base.kitchenDrawerBoxThk = base.bodyThk;
  const patArr = (raw as { slideHolePattern?: unknown } | null | undefined)?.slideHolePattern;
  const savedPatterns = raw?.slideHolePatterns;
  if ((!savedPatterns || typeof savedPatterns !== "object" || Array.isArray(savedPatterns)) && Array.isArray(patArr) && patArr.length) {
    base.slideHolePatterns = Object.fromEntries(AVAILABLE_DRAWER_DEPTHS.map((k) => [String(k), patArr.map(Number)])) as Record<string, number[]>;
  }
  base.slideHolePatterns = normalizeSlidePatterns(base.slideHolePatterns);
  const lengthKeys = AVAILABLE_DRAWER_DEPTHS.map(String);
  const legacyPatternRepeatedForEveryLength = !Array.isArray(patArr) && lengthKeys.every((key) =>
    JSON.stringify(base.slideHolePatterns[key]) === JSON.stringify(LEGACY_SHARED_SLIDE_HOLE_PATTERN),
  );
  if (legacyPatternRepeatedForEveryLength) {
    for (const key of lengthKeys) base.slideHolePatterns[key] = [...DEFAULT_SLIDE_HOLE_PATTERNS[key]];
  }
  for (const key of lengthKeys) {
    if (JSON.stringify(base.slideHolePatterns[key]) === JSON.stringify(PREVIOUS_DEFAULT_SLIDE_HOLE_PATTERNS[key])) {
      base.slideHolePatterns[key] = [...DEFAULT_SLIDE_HOLE_PATTERNS[key]];
    }
  }
  // drawer slide hardware library — always present, Universal first, Blum & DOMICILE included
  // Preserve the shop's actual saved table when introducing baseline profiles.
  base.drawerProfiles = normalizeDrawerProfiles(raw?.drawerProfiles ?? [
    {
      ...universalProfile(),
      holePatterns: Object.fromEntries(AVAILABLE_DRAWER_DEPTHS.map((cm) => [String(cm), [...base.slideHolePatterns[String(cm)]]])),
    },
    blumProfile(),
    {
      ...domicileProfile(),
      holePatterns: Object.fromEntries(AVAILABLE_DRAWER_DEPTHS.map((cm) => [String(cm), [...base.slideHolePatterns[String(cm)]]])),
    },
  ]);
  if (!base.drawerProfiles.some((p) => p.id === base.defaultDrawerProfileId && !p.archived)) {
    base.defaultDrawerProfileId = DEFAULT_DRAWER_PROFILE_ID;
  }
  const syncBaselineIds = new Set([UNIVERSAL_PROFILE_ID, DOMICILE_PROFILE_ID]);
  base.drawerProfiles = base.drawerProfiles.map((profile) => {
    if (!syncBaselineIds.has(profile.id)) return profile;
    const profilePatternsAreSame = lengthKeys.every((key) => {
      const current = profile.parametersByLength?.[key]?.holePatternX ?? profile.holePatterns[key];
      const first = profile.parametersByLength?.[lengthKeys[0]]?.holePatternX ?? profile.holePatterns[lengthKeys[0]];
      return JSON.stringify(current) === JSON.stringify(first);
    });
    let holePatterns = profile.holePatterns;
    let parametersByLength = profile.parametersByLength ?? {};
    let changed = false;
    for (const cm of AVAILABLE_DRAWER_DEPTHS) {
      const key = String(cm);
      const current = profile.parametersByLength?.[key]?.holePatternX ?? profile.holePatterns[key];
      const untouchedDefault = JSON.stringify(current) === JSON.stringify(DEFAULT_SLIDE_HOLE_PATTERNS[key]) ||
        JSON.stringify(current) === JSON.stringify(PREVIOUS_DEFAULT_SLIDE_HOLE_PATTERNS[key]);
      const duplicateLegacyPattern = profilePatternsAreSame &&
        JSON.stringify(base.slideHolePatterns[key]) !== JSON.stringify(current);
      if ((untouchedDefault && JSON.stringify(current) !== JSON.stringify(base.slideHolePatterns[key])) || duplicateLegacyPattern) {
        if (!changed) holePatterns = { ...profile.holePatterns };
        if (!changed) parametersByLength = { ...parametersByLength };
        holePatterns[key] = [...base.slideHolePatterns[key]];
        parametersByLength[key] = { ...(parametersByLength[key] ?? {}), holePatternX: [...base.slideHolePatterns[key]] };
        changed = true;
      }
    }
    return changed ? { ...profile, holePatterns, parametersByLength } : profile;
  });
  // sheet size baseline is 1220×2440 (1220 on X, 2440 on Y); per-material sheet sizes live in materialSheets
  base.sheetW = 1220;
  base.sheetH = 2440;
  // normalize legacy mdfSheet strings to portrait W×H ("1220x3050" / "1220x2440")
  if (base.mdfSheet === "3050x1220") base.mdfSheet = "1220x3050";
  else if (base.mdfSheet === "2440x1220") base.mdfSheet = "1220x2440";
  else if (base.mdfSheet !== "1220x3050" && base.mdfSheet !== "1220x2440") base.mdfSheet = "auto";
  const normDim = (v: unknown, fb: number) => (typeof v === "number" && Number.isFinite(v) && v >= 200 ? Math.round(v) : fb);
  const transposeLegacySheet = (w: number, h: number): { w: number; h: number } => {
    if ((w === 2440 && h === 1220) || (w === 3050 && h === 1220) || (w === 2400 && h === 1200) || (w === 2440 && h === 1200)) {
      return { w: h, h: w };
    }
    return { w, h };
  };
  const savedSheets = raw?.materialSheets;
  base.materialSheets = {
    plywood: transposeLegacySheet(
      normDim(savedSheets?.plywood?.w, 1220),
      normDim(savedSheets?.plywood?.h, 2440),
    ),
    back: transposeLegacySheet(
      normDim(savedSheets?.back?.w, 1220),
      normDim(savedSheets?.back?.h, 2440),
    ),
    mdf: transposeLegacySheet(
      normDim(savedSheets?.mdf?.w, 1220),
      normDim(savedSheets?.mdf?.h, base.mdfSheet === "1220x3050" ? 3050 : 2440),
    ),
  };
  base.offcutLibrary = Array.isArray(raw?.offcutLibrary)
    ? raw.offcutLibrary
        .filter((o) => o && typeof o.id === "string" && Number.isFinite(o.w) && o.w >= 100 && Number.isFinite(o.h) && o.h >= 100 && Number.isFinite(o.thickness) && o.thickness > 0)
        .map((o) => ({
          id: o.id,
          material: o.material,
          matId: o.matId ?? null,
          thickness: Number(o.thickness),
          w: Math.round(o.w),
          h: Math.round(o.h),
          ...(typeof o.label === "string" && o.label.trim() ? { label: o.label.trim() } : {}),
          ...(typeof o.createdAt === "string" ? { createdAt: o.createdAt } : {}),
        }))
    : [];
  base.useSavedOffcuts = raw?.useSavedOffcuts === true;
  // plywood material library — always a valid non-empty list with a resolvable default
  const savedLib = Array.isArray((raw ?? {}).plyMaterials) ? (raw ?? {}).plyMaterials : null;
  const lib = (savedLib && savedLib.length ? savedLib : defaultPlyMaterials()).map((m) => {
    const rawW = typeof m.sheetW === "number" && Number.isFinite(m.sheetW) && m.sheetW >= 200 ? Math.round(m.sheetW) : undefined;
    const rawH = typeof m.sheetH === "number" && Number.isFinite(m.sheetH) && m.sheetH >= 200 ? Math.round(m.sheetH) : undefined;
    const dims = rawW && rawH ? transposeLegacySheet(rawW, rawH) : { w: rawW, h: rawH };
    return {
      id: m.id || uid(),
      name: (m.name || "Plywood").trim(),
      color: /^#[0-9a-fA-F]{6}$/.test(m.color || "") ? m.color : DEFAULT_PLY_COLOR,
      opacity: Math.min(1, Math.max(0.05, Number(m.opacity) || 1)),
      solid: m.solid === true,
      grainRot: (m.grainRot === 90 ? 90 : 0) as 0 | 90,
      ...(dims.w !== undefined ? { sheetW: dims.w } : {}),
      ...(dims.h !== undefined ? { sheetH: dims.h } : {}),
    };
  });
  // Upgrade untouched legacy factory-default stock board to the clean main "Plywood" name
  for (const m of lib) {
    if (m.id === DEFAULT_PLY_ID && m.name === STOCK_PLY_NAME && m.color === DEFAULT_PLY_COLOR && !m.solid) {
      m.name = "Plywood";
      m.color = PLY_OAK_DEFAULT;
      m.solid = false;
    } else if (m.id === DEFAULT_PLY_ID && m.name === "Plywood White" && m.color.toLowerCase() === PLY_WHITE.toLowerCase() && m.solid) {
      m.name = "Plywood";
      m.color = PLY_OAK_DEFAULT;
      m.solid = false;
    } else if (m.id === DEFAULT_PLY_ID && m.name === "Natural White Oak" && m.color.toLowerCase() === PLY_OAK_DEFAULT.toLowerCase() && !m.solid) {
      m.name = "Plywood";
    }
  }
  base.plyMaterials = lib;
  base.defaultPlyId = lib.some((m) => m.id === base.defaultPlyId) ? base.defaultPlyId : lib[0].id;
  // BOM waste % — old saves predate the field
  base.bomWastePct = wastePctOf(base);
  // Polyboard manufacturing methods
  base.manufacturingMethods = migrateManufacturingMethods(raw?.manufacturingMethods);
  base.activeMethodId = base.manufacturingMethods.some((m) => m.id === raw?.activeMethodId)
    ? raw!.activeMethodId
    : DEFAULT_METHOD_ID;
  if (
    base.activeMethodId === IZZAT_METHOD_ID ||
    base.activeMethodId === QARNAWI_METHOD_ID ||
    base.activeMethodId === WORKSHOP_METHOD_ID
  ) {
    base.kickInNesting = true;
  }
  if (base.activeMethodId === IZZAT_METHOD_ID || base.activeMethodId === QARNAWI_METHOD_ID) {
    if (raw?.holeDiameter == null || !Number.isFinite(raw.holeDiameter) || raw.holeDiameter <= 0) {
      base.holeDiameter = 4.9;
    }
    if (raw?.slideHoleDiameter == null || !Number.isFinite(raw.slideHoleDiameter) || raw.slideHoleDiameter <= 0) {
      base.slideHoleDiameter = 4.9;
    }
    base.railHoleDiameter = raw?.railHoleDiameter == null || Math.abs(raw.railHoleDiameter - 4.02) < 0.005 ? 4 : raw.railHoleDiameter;
    if (raw?.kickHeight == null || raw.kickHeight === 100) base.kickHeight = 115;
    if (raw?.slotWidth == null || raw.slotWidth === 18.5) base.slotWidth = 18;
  }
  if (
    base.activeMethodId === IZZAT_METHOD_ID &&
    (!base.slideHolePatterns.kitchen?.length || sameSlidePattern(base.slideHolePatterns.kitchen, DEFAULT_KITCHEN_SLIDE_PATTERN))
  ) {
    base.slideHolePatterns = {
      ...base.slideHolePatterns,
      kitchen: [...IZZAT_KITCHEN_SLIDE_PATTERN],
    };
  }
  if (raw?.shelfPinDepth == null || !Number.isFinite(raw.shelfPinDepth) || raw.shelfPinDepth <= 0) {
    base.shelfPinDepth = 12;
  }
  if (raw?.slideHoleDepth == null || !Number.isFinite(raw.slideHoleDepth) || raw.slideHoleDepth <= 0) {
    base.slideHoleDepth = 12;
  }
  if (raw?.drawerCornerHoleDepth == null || !Number.isFinite(raw.drawerCornerHoleDepth) || raw.drawerCornerHoleDepth <= 0) {
    base.drawerCornerHoleDepth = 10;
  }
  if (raw?.linearSlotOverhangMm == null || !Number.isFinite(raw.linearSlotOverhangMm) || raw.linearSlotOverhangMm < 0) {
    base.linearSlotOverhangMm = 3;
  }
  if (raw?.drawerGrooveOverhangMm == null || !Number.isFinite(raw.drawerGrooveOverhangMm) || raw.drawerGrooveOverhangMm < 0) {
    base.drawerGrooveOverhangMm = 3;
  }
  if (raw?.drawerSideLengthMode !== "auto" && raw?.drawerSideLengthMode !== "boxDepth" && raw?.drawerSideLengthMode !== "slidePlusExtra") {
    base.drawerSideLengthMode = "auto";
  }
  if (raw?.drawerSideExtraLengthMm == null || !Number.isFinite(raw.drawerSideExtraLengthMm)) {
    base.drawerSideExtraLengthMm = 25;
  }
  if (raw?.edgeBandDeductionEnabled == null) {
    base.edgeBandDeductionEnabled = false;
  }
  if (raw?.edgeBandThicknessMm == null || !Number.isFinite(raw.edgeBandThicknessMm) || raw.edgeBandThicknessMm < 0) {
    base.edgeBandThicknessMm = 1;
  }
  if (raw?.railHoleDiameter == null || Math.abs(raw.railHoleDiameter - 4.02) < 0.005) base.railHoleDiameter = 4;
  if (raw?.railHoleTopOffset1 == null || !Number.isFinite(raw.railHoleTopOffset1) || raw.railHoleTopOffset1 < 8) {
    base.railHoleTopOffset1 = 70;
  }
  if (raw?.railHoleTopOffset2 == null || !Number.isFinite(raw.railHoleTopOffset2) || raw.railHoleTopOffset2 < 8) {
    base.railHoleTopOffset2 = 102;
  }
  if (raw?.railHoleDepth == null || !Number.isFinite(raw.railHoleDepth) || raw.railHoleDepth <= 0) {
    base.railHoleDepth = 1;
  }
  if (raw?.cncSimulation?.grooveDepth == null || raw.cncSimulation.grooveDepth === 6) {
    base.cncSimulation.grooveDepth = 10;
  }
  if (base.activeMethodId === QARNAWI_METHOD_ID) {
    const isLegacyQarnawi =
      raw?.shelfHoleCenter === 39 &&
      raw?.shelfHolesPerSide === 3 &&
      raw?.shelfFrontSetback === 5 &&
      raw?.shelfGapMin == null;
    if (isLegacyQarnawi || raw?.shelfHoleCenter == null) {
      base.shelfGapMin = QARNAWI_WORKSHOP_SNAPSHOT.shelfGapMin ?? 400;
      base.shelfGapMax = QARNAWI_WORKSHOP_SNAPSHOT.shelfGapMax ?? 450;
      base.shelfGapTarget = QARNAWI_WORKSHOP_SNAPSHOT.shelfGapTarget ?? 425;
      base.shelfFrontSetback = QARNAWI_WORKSHOP_SNAPSHOT.shelfFrontSetback ?? 20;
      base.shelfHolesPerSide = QARNAWI_WORKSHOP_SNAPSHOT.shelfHolesPerSide ?? 1;
      base.shelfHoleCenter = QARNAWI_WORKSHOP_SNAPSHOT.shelfHoleCenter ?? 59;
    }
  }
  if (!raw?.colorEdge || raw.colorEdge === "#f5b33c") base.colorEdge = "#0284c7";
  const rawDxf = raw?.dxfLabelOptions;
  base.dxfLabelOptions = {
    enabled: rawDxf?.enabled ?? DEFAULT_DXF_LABEL_OPTIONS.enabled,
    cabName: rawDxf?.cabName ?? DEFAULT_DXF_LABEL_OPTIONS.cabName,
    groupName: rawDxf?.groupName ?? DEFAULT_DXF_LABEL_OPTIONS.groupName ?? true,
    partName: rawDxf?.partName ?? DEFAULT_DXF_LABEL_OPTIONS.partName,
    dimensions: rawDxf?.dimensions ?? DEFAULT_DXF_LABEL_OPTIONS.dimensions,
    material: rawDxf?.material ?? DEFAULT_DXF_LABEL_OPTIONS.material,
    banding: rawDxf?.banding ?? DEFAULT_DXF_LABEL_OPTIONS.banding,
    grain: rawDxf?.grain ?? DEFAULT_DXF_LABEL_OPTIONS.grain,
    partIndex: rawDxf?.partIndex ?? DEFAULT_DXF_LABEL_OPTIONS.partIndex,
    fontScale: Number.isFinite(rawDxf?.fontScale) ? Math.min(2, Math.max(0.6, rawDxf!.fontScale!)) : 1,
  };
  base.labelTemplate = resolveLabelTemplate(raw?.labelTemplate);
  if (
    raw?.maxSheets == null ||
    !Number.isFinite(raw.maxSheets) ||
    raw.maxSheets <= 0 ||
    raw.maxSheets === 10 ||
    raw.maxSheets === 20 ||
    raw.maxSheets === 30 ||
    raw.maxSheets === 50 ||
    raw.maxSheets === 100 ||
    raw.maxSheets === 200
  ) {
    base.maxSheets = 0;
  }
  return base;
}

export const DEFAULT_SETTINGS: Settings = {
  bodyThk: 16.5,
  mdfThk: 19,
  backThk: 5,
  glassThk: 19, // glass / aluminum door front thickness (deducted from carcass depth)
  drawerThk: 16.5,
  drawerBottomThk: 5,
  bitDiameter: 4.0,
  holeDiameter: 4.9,
  slideHoleDiameter: 4.9,
  railHoleDiameter: 4,
  railHoleTopOffset1: 70,
  railHoleTopOffset2: 102,
  railHoleDepth: 1,
  handleHolesEnabled: false,
  handleHoleSpacingMm: 128,
  handleHoleEdgeOffsetMm: 45,
  handleHoleDiameterMm: 5,
  shelfGapMin: 300,
  shelfGapMax: 350,
  shelfGapTarget: 325,
  shelfIncrease: 0.5,
  shelfFrontSetback: 5,
  shelfHoleCenter: 39,
  shelfHoleSpacing: 32,
  shelfHolesPerSide: 3,
  kickHeight: 115,
  kickDepth: 50,
  doorGap: 3,
  dividerDeduct: 33,
  grooveWidth: 5.7,
  grooveFromBottom: 12,
  grooveShorter: 20,
  slotWidth: 18,
  slotFromFront: 80,
  sheetW: 1220, // default: 1220 on X, 2440 on Y
  sheetH: 2440,
  mdfSheet: "auto",
  bandMarkers: true,
  railSuitsH: 1100,
  railDressesH: 1750,
  railDouble1: 1000,
  railDouble2: 2000,
  railShelfGap: 60,
  railShelfMinGap: 250,
  /* ---- hinge boring (universal 35mm hinge — cups bored in the DOOR) ---- */
  hingeCupDiameter: 35, // universal hinge — 35mm cup bored in the DOOR (never the side panels)
  hingeCupDepth: 12.5, // standard cup depth
  hingeCupEdge: 21.5, // cup CENTER distance from the hinge-side door edge
  mdfFinish: "white", // MDF doors/covers default to white (no edge banding)
  glassColor: "#bcd8e8",
  glassOpacity: 0.32,
  frameColor: "#c9ccd4",
  sheetMargin: 4.01,
  partClearance: 4.01,
  maxSheets: 0,
  timeBudget: 8,
  sheetFullThreshold: 0.9,
  grainLock: false,
  nestFrom: "bottom left",
  nestDirection: "X",
  minOffcut: 300,
  colorPlywood: PLY_OAK_DEFAULT,
  colorMdf: "#d6cfc3",
  colorBack: "#9a8268",
  colorKick: "#b28a5d", // warm oak toe kick matches interior
  colorEdge: "#0284c7",
  opacityPlywood: 1,
  opacityMdf: 1,
  opacityBack: 1,
  opacityKick: 1,
  hiddenFrontDeduct: 57,
  hiddenFrontInset: 30,
  kickInNesting: true,
  kickFitExistingSheets: true,
  spareKickFillEnabled: true,
  qarnawiSpareKick115Fill: true,
  clampHoles: true,
  qarnawiBottomClampHolesEnabled: false,
  slowLastPartCutEnabled: true,
  plyMaterials: defaultPlyMaterials(),
  defaultPlyId: DEFAULT_PLY_ID,

  // drawer drilling & box (formerly hardcoded)
  slideHolePatterns: DEFAULT_SLIDE_HOLE_PATTERNS,
  drawerHoleYStart: 60,
  drawerHoleYStep: 55,
  // kitchen drawers use their own hole-height rule (industry pattern)
  kitchenHoleYStart: 75,
  kitchenHoleLastOffset: 45,
  drawerBoxFrontDeduct: 33,
  drawerBoxBackDeduct: 49,
  drawerBoxHiddenExtra: 50,
  drawerBoxDepthFix: 7,
  drawerSideHeightDeduct: 50,
  drawerFrontBackHeightDeduct: 25,
  drawerSideMinHeight: 60,
  drawerFrontBackMinHeight: 40,
  drawerBoxMinWidth: 100,
  drawerBoxMinDepth: 50,
  drawerGrooveMinLength: 20,
  drawerBottomWidthExtra: 18,
  drawerCornerHoleOffset: 7,
  drawerCornerHoleDiameter: 6,
  kitchenDrawerBottomWidthDeduct: 108,
  kitchenDrawerBackWidthDeduct: 120,
  kitchenDrawerHiddenExtra: 50,
  kitchenDrawerBottomDepthDeduct: 5,
  kitchenDrawerMinWidth: 120,
  kitchenDrawerMinDepth: 60,
  kitchenDrawerBottomThicknessRatio: 0.8,
  kitchenDrawerBoxThk: 16.5,
  kitchenDrawerBottomYOffset: 34,
  kitchenDrawerBackMaxHeight: 120,
  kitchenDrawerBackYOffset: 80,
  kitchenDrawerBackInset: 10,
  kitchenDrawerBackHeightThreshold: 200,
  kitchenDrawerBackHeightShort: 68,
  kitchenDrawerBackHeightTall: 183,
  // drawer slide HARDWARE profiles — DOMICILE ships built in (unverified/local)
  drawerProfiles: defaultDrawerProfiles(),
  defaultDrawerProfileId: DEFAULT_DRAWER_PROFILE_ID,

  // BOM waste / loss allowance — every net BOM qty gets an "order" qty on top
  bomWastePct: 10,
  machineProfiles: [
    createIzzat12ToolPreset(),
    createQarnawi20ToolPreset(),
    createSyntecAtcProfile(DEFAULT_MACHINE_PROFILE_ID),
    createSyntecE60VerifiedPreset(),
    createSyntecE60AtcPreset(),
    createAtcWithDrillUnitPreset(),
  ],
  activeMachineProfileId: IZZAT_MACHINE_PROFILE_ID,
  cncSimulation: {
    safeZ: 70,
    origin: "bottom-left",
    materialZZero: "bottom",
    grooveDepth: 10,
    tabCount: 4,
    tabWidth: 12,
    tabThickness: 2,
    playbackSpeed: 1,
    showToolEnvelope: true,
    showTabMarkers: false,
    controller: "syntec-atc",
    emitMetricG21: true,
    workOffset: "G54",
    rampEnabled: true,
    rampLengthMm: 24,
    holdDownMode: "none",
    holdDownMigratedV2: true,
    onionSkinMm: 0.3,
    useCannedDrill: false,
    vacuumControl: false,
    parkMode: "safe-z",
    optimizeRapids: true,
    viewMode: "2d",
    machineHomeX: 0,
    machineHomeY: 3050,
    machineParkZ: 120,
    exactStopG61: false,
    exactStopMigratedV1: true,
    cutBitMode: "auto-from-gap",
    tooling4635MigratedV1: true,
    use4mmForSmallPartsOn6mmSheet: true,
  },
  toolpathValidationRecords: [],
  manufacturingMethods: defaultManufacturingMethods(),
  activeMethodId: DEFAULT_METHOD_ID,
  materialSheets: {
    plywood: { w: 1220, h: 2440 },
    back: { w: 1220, h: 2440 },
    mdf: { w: 1220, h: 2440 },
  },
  offcutLibrary: [],
  useSavedOffcuts: false,
  dxfLabelOptions: { ...DEFAULT_DXF_LABEL_OPTIONS },
  labelTemplate: { ...DEFAULT_LABEL_TEMPLATE, fields: { ...DEFAULT_LABEL_FIELDS } },
  edgeBandDeductionEnabled: false,
  edgeBandThicknessMm: 1,
  shelfPinDepth: 12,
  slideHoleDepth: 12,
  drawerCornerHoleDepth: 10,
  linearSlotOverhangMm: 3,
  drawerGrooveOverhangMm: 3,
  drawerSideLengthMode: "auto",
  drawerSideExtraLengthMm: 25,
  constructionColorMode: true,
};

/**
 * Waste % used for BOM "order" quantities — clamped 0..100, defaults to 10%
 * when the saved settings predate the field or carry garbage.
 */
export function wastePctOf(S: Partial<Settings> | undefined | null): number {
  const v = Number((S as { bomWastePct?: unknown } | null | undefined)?.bomWastePct);
  return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 10;
}

/**
 * "Order" quantity = net × (1 + waste%) rounded up for safe purchasing:
 *  · sheets / pcs / pairs → whole units (ceil)
 *  · meters (edge banding) → ceil to 0.1m
 *  · anything else (m²…) → ceil to 0.01
 */
export function applyWaste(net: number, unit: string, pct: number): number {
  const gross = Math.max(0, net) * (1 + Math.max(0, pct) / 100);
  const u = (unit || "").toLowerCase();
  if (u.startsWith("sheet") || u === "pcs" || u === "pairs" || u === "pair") {
    const n = Math.ceil(gross - 1e-9);
    return net > 0 ? Math.max(1, n) : 0;
  }
  if (u === "m" || u === "meter" || u === "meters") return Math.ceil(gross * 10 - 1e-9) / 10;
  return Math.ceil(gross * 100 - 1e-9) / 100;
}

/**
 * Which BOM items keep the waste/loss allowance on their "Order" quantity.
 * Only edge banding, shelf pins and universal hinges get the +% on top —
 * everything else (sheets, glass doors, drawer slides, hanging rails, …)
 * must be ordered at the EXACT net quantity.
 */
export function bomWasteItem(item: string): boolean {
  const s = (item || "").toLowerCase();
  return s.includes("edge banding") || s.includes("shelf pin") || s.includes("hinge");
}

/**
 * "Order" quantity for a BOM row. Waste is applied ONLY to the items that
 * need it (edge banding, shelf pins, hinges — see bomWasteItem); every other
 * row is ordered at the real net quantity.
 */
export function bomOrderQty(net: number, unit: string, item: string, pct: number): number {
  return bomWasteItem(item) ? applyWaste(net, unit, pct) : net;
}




/* ================= drawer system ================= */

export const DEFAULT_SLIDE_CM = 50;

/** geometric fallback per slide depth (cm): front pair 39/71, mid-slide,
 *  rear hole 33mm from the slide's back end (depth×10−33). DISTINCT per
 *  depth — used only when the Settings → Drilling table is missing a key.
 *  Kept in sync with DEFAULT_SLIDE_HOLE_PATTERNS (tests lock both). */
export const DRAWER_HOLE_PATTERNS: Record<number, number[]> = {
  25: [39, 71, 167, 231],
  30: [39, 71, 167, 231],
  35: [39, 71, 167, 231],
  40: [39, 71, 167, 263],
  45: [39, 71, 167, 263],
  50: [39, 71, 263, 341],
};

export const FIRST_DRAWER_HOLE_HEIGHT = 60;
export const DRAWER_HEIGHT_INCREMENT = 55;

export function getDrawerHolePattern(slideDepthCm: number): number[] {
  const d = Math.round(slideDepthCm);
  if (DRAWER_HOLE_PATTERNS[d]) return DRAWER_HOLE_PATTERNS[d];
  const lower = [...AVAILABLE_DRAWER_DEPTHS].reverse().find((x) => x <= d);
  return DRAWER_HOLE_PATTERNS[lower ?? AVAILABLE_DRAWER_DEPTHS[0]];
}

export function findNearestDrawerDepth(depthMm: number): number {
  const cm = depthMm / 10;
  for (let i = AVAILABLE_DRAWER_DEPTHS.length - 1; i >= 0; i--) if (AVAILABLE_DRAWER_DEPTHS[i] <= cm) return AVAILABLE_DRAWER_DEPTHS[i];
  return AVAILABLE_DRAWER_DEPTHS[0];
}

/* ================= kitchen drawer system ================= */

export const KITCHEN_SLIDE_CM = 50;
export const KITCHEN_SLIDE_PATTERN = [38, 61, 261.5, 294.5];
export const KITCHEN_FIRST_HOLE_Y = 75;
export const KITCHEN_LAST_DRAWER_OFFSET = 45;

/* ================= drawer slide HARDWARE profiles ================= */

/**
 * The built-in DOMICILE profile — the shop's own locally-supplied ball-bearing
 * slide. It mirrors the existing per-depth drilling table so every saved project
 * drills EXACTLY as before after the upgrade.
 *
 * It is deliberately `verified: false`: the numbers are this project's own
 * working table, not a manufacturer drawing, so the app claims nothing about
 * them. Measure your slide, correct the numbers, then tick "Verified" and record
 * the source — only then does it stop being flagged as unverified.
 */
export function universalProfile(): DrawerSlideProfile {
  return {
    id: UNIVERSAL_PROFILE_ID,
    brand: "Universal",
    model: "Universal Standard (By-Hand / Settings)",
    lengthsCm: [...AVAILABLE_DRAWER_DEPTHS],
    holePatterns: Object.fromEntries(
      AVAILABLE_DRAWER_DEPTHS.map((d) => [String(d), [...(DEFAULT_SLIDE_HOLE_PATTERNS[String(d)] ?? getDrawerHolePattern(d))]]),
    ),
    verified: false,
    notes: "Universal default baseline — tracks your active Settings → Drilling & Drawer construction rules and preserves manual per-drawer overrides.",
  };
}

export function blumProfile(): DrawerSlideProfile {
  const blumPatterns: Record<string, number[]> = {
    "25": [37, 69, 165, 229],
    "30": [37, 69, 165, 229],
    "35": [37, 69, 165, 261],
    "40": [37, 69, 165, 293],
    "45": [37, 69, 261, 357],
    "50": [37, 69, 261, 389],
  };
  return {
    id: BLUM_PROFILE_ID,
    brand: "Blum",
    model: "TANDEM / MOVENTO Concealed Slide",
    lengthsCm: [...AVAILABLE_DRAWER_DEPTHS],
    holePatterns: blumPatterns,
    verified: false,
    notes: "Blum concealed runner starting pattern (37mm System-32 front setback). Verify hole positions and box deductions against your specific Blum series before CNC production.",
  };
}

export function domicileProfile(): DrawerSlideProfile {
  return {
    id: DOMICILE_PROFILE_ID,
    brand: "DOMICILE",
    model: "DOMICILE Local Ball-Bearing",
    lengthsCm: [...AVAILABLE_DRAWER_DEPTHS],
    holePatterns: Object.fromEntries(
      AVAILABLE_DRAWER_DEPTHS.map((d) => [String(d), [...(DEFAULT_SLIDE_HOLE_PATTERNS[String(d)] ?? getDrawerHolePattern(d))]]),
    ),
    verified: false,
    notes: "Local brand baseline — numbers come from the project per-depth table, NOT a manufacturer drawing. Measure the slide you actually buy, correct the patterns, then tick Verified and record the source.",
  };
}

export function defaultDrawerProfiles(): DrawerSlideProfile[] {
  return [universalProfile(), blumProfile(), domicileProfile()];
}

/** positive-integer mm/cm value or 0 when not usable */
const posInt = (v: unknown): number => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** sanitize one profile from storage / import / share link */
export function migrateDrawerProfile(p?: Partial<DrawerSlideProfile> | null, fallbackId?: string): DrawerSlideProfile {
  const lengths = Array.from(new Set((Array.isArray(p?.lengthsCm) ? p!.lengthsCm : []).map(posInt).filter((n) => n > 0))).sort((a, b) => a - b);
  const raw = p?.holePatterns && typeof p.holePatterns === "object" ? p.holePatterns : {};
  const holePatterns: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(raw)) {
    const key = posInt(k);
    const arr = Array.isArray(v) ? v.map(Number).filter((n) => Number.isFinite(n) && n > 0) : [];
    if (key > 0 && arr.length) holePatterns[String(key)] = arr;
  }
  const back = Number(p?.boxBackDeduct);
  const depthFix = Number(p?.boxDepthFix);
  const normalizeLengthValues = (values: unknown): Record<string, number> => {
    if (!values || typeof values !== "object" || Array.isArray(values)) return {};
    return Object.fromEntries(
      Object.entries(values as Record<string, unknown>)
        .map(([key, value]) => [String(posInt(key)), Number(value)] as const)
        .filter(([key, value]) => key !== "0" && Number.isFinite(value) && value >= 0),
    );
  };
  const rawParameters = p?.parametersByLength && typeof p.parametersByLength === "object" ? p.parametersByLength : {};
  const parameterKeys = [
    "drawerThk", "drawerBottomThk", "drawerSideHeightDeduct", "drawerFrontBackHeightDeduct", "drawerSideMinHeight", "drawerFrontBackMinHeight",
    "drawerBoxMinWidth", "drawerBoxMinDepth", "drawerGrooveMinLength", "drawerBottomWidthExtra", "drawerCornerHoleOffset", "drawerCornerHoleDiameter",
    "hiddenFrontDeduct", "hiddenFrontInset", "slideHoleDiameter", "grooveWidth",
    "grooveFromBottom", "grooveShorter", "drawerHoleYStart", "drawerHoleYStep", "kitchenHoleYStart",
    "kitchenHoleLastOffset", "drawerBoxFrontDeduct", "drawerBoxBackDeduct", "drawerBoxHiddenExtra", "drawerBoxDepthFix",
    "kitchenDrawerBottomWidthDeduct", "kitchenDrawerBackWidthDeduct", "kitchenDrawerHiddenExtra", "kitchenDrawerBottomDepthDeduct",
    "kitchenDrawerMinWidth", "kitchenDrawerMinDepth", "kitchenDrawerBottomThicknessRatio", "kitchenDrawerBoxThk", "kitchenDrawerBottomYOffset",
    "kitchenDrawerBackMaxHeight", "kitchenDrawerBackYOffset", "kitchenDrawerBackInset",
    "kitchenDrawerBackHeightThreshold", "kitchenDrawerBackHeightShort", "kitchenDrawerBackHeightTall",
  ] as const;
  const parametersByLength = Object.fromEntries(Object.entries(rawParameters).flatMap(([rawKey, rawValue]) => {
    const key = String(posInt(rawKey));
    if (key === "0" || !rawValue || typeof rawValue !== "object") return [];
    const values = rawValue as Record<string, unknown>;
    const params: Record<string, number | number[]> = {};
    for (const field of parameterKeys) {
      const value = Number(values[field]);
      if (values[field] != null && Number.isFinite(value) && value >= 0) params[field] = value;
    }
    const pattern = values.holePatternX;
    if (Array.isArray(pattern)) {
      const cleanPattern = pattern.map(Number).filter((value) => Number.isFinite(value) && value > 0);
      if (cleanPattern.length) params.holePatternX = cleanPattern;
    }
    return Object.keys(params).length ? [[key, params]] : [];
  })) as DrawerSlideProfile["parametersByLength"];
  return {
    id: typeof p?.id === "string" && p.id.trim() ? p.id : (fallbackId ?? uid()),
    brand: String(p?.brand ?? "").trim() || "DOMICILE",
    model: String(p?.model ?? "").trim() || "Unnamed slide",
    lengthsCm: lengths.length ? lengths : [...AVAILABLE_DRAWER_DEPTHS],
    holePatterns,
    verified: p?.verified === true,
    source: String(p?.source ?? "").trim() || undefined,
    boxBackDeduct: p?.boxBackDeduct != null && Number.isFinite(back) && back >= 0 ? back : undefined,
    boxDepthFix: p?.boxDepthFix != null && Number.isFinite(depthFix) && depthFix >= 0 ? depthFix : undefined,
    boxBackDeductByLength: normalizeLengthValues(p?.boxBackDeductByLength),
    boxDepthFixByLength: normalizeLengthValues(p?.boxDepthFixByLength),
    parametersByLength,
    notes: String(p?.notes ?? "").trim() || undefined,
    archived: p?.archived === true,
  };
}

export interface DrawerProfileIssue {
  level: "error" | "warning";
  message: string;
  lengthCm?: number;
}

/** Validate physical hole coordinates and length coverage for a slide profile. */
export function validateDrawerProfile(profile: DrawerSlideProfile): DrawerProfileIssue[] {
  const issues: DrawerProfileIssue[] = [];
  for (const lengthCm of profile.lengthsCm) {
    const key = String(lengthCm);
    const maxMm = lengthCm * 10;
    const pattern = profile.parametersByLength?.[key]?.holePatternX ?? profile.holePatterns[key];
    if (!Array.isArray(pattern) || pattern.length === 0) {
      issues.push({ level: "warning", lengthCm, message: `${maxMm}mm slide has no profile hole pattern and will use the project drilling table.` });
      continue;
    }
    const invalid = pattern.filter((position) => !Number.isFinite(position) || position <= 0 || position >= maxMm);
    if (invalid.length) {
      issues.push({ level: "error", lengthCm, message: `${maxMm}mm profile hole positions must be positive and below ${maxMm}mm (${invalid.join(", ")}mm are invalid).` });
    }
    if (new Set(pattern).size !== pattern.length) {
      issues.push({ level: "error", lengthCm, message: `${maxMm}mm profile hole pattern contains duplicate positions.` });
    }
    if (pattern.some((position, index) => index > 0 && position <= pattern[index - 1])) {
      issues.push({ level: "warning", lengthCm, message: `${maxMm}mm profile hole positions are not in increasing order.` });
    }
    const depthOffset = profile.parametersByLength?.[key]?.drawerBoxDepthFix ?? profile.boxDepthFixByLength?.[key] ?? profile.boxDepthFix;
    if (depthOffset !== undefined && depthOffset >= maxMm) {
      issues.push({ level: "warning", lengthCm, message: `${maxMm}mm box depth offset leaves no usable drawer depth.` });
    }
  }
  for (const key of Object.keys(profile.holePatterns)) {
    if (!profile.lengthsCm.includes(Number(key))) {
      issues.push({ level: "warning", message: `Hole pattern for ${Number(key) * 10}mm is stored but that slide length is not enabled in this profile.` });
    }
  }
  return issues;
}

/** always returns a usable profile list — Universal first, Blum & DOMICILE guaranteed, ids unique */
export function normalizeDrawerProfiles(list?: (Partial<DrawerSlideProfile> | null | undefined)[] | null): DrawerSlideProfile[] {
  const seen = new Set<string>();
  const out: DrawerSlideProfile[] = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const p = migrateDrawerProfile(raw);
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    out.push(p);
  }
  const univIdx = out.findIndex((p) => p.id === UNIVERSAL_PROFILE_ID);
  if (univIdx < 0) out.unshift(universalProfile());
  else if (univIdx > 0) {
    const [univ] = out.splice(univIdx, 1);
    out.unshift(univ);
  }
  if (!out.some((p) => p.id === BLUM_PROFILE_ID)) out.splice(1, 0, blumProfile());
  if (!out.some((p) => p.id === DOMICILE_PROFILE_ID)) {
    const blumIdx = out.findIndex((p) => p.id === BLUM_PROFILE_ID);
    out.splice(blumIdx >= 0 ? blumIdx + 1 : 1, 0, domicileProfile());
  }
  return out;
}

/** Update the settings drilling table and keep the built-in Universal & DOMICILE baselines synchronized. */
export function updateSlideHolePattern(settings: Settings, key: string, positions: number[]): Settings {
  const slideHolePatterns = normalizeSlidePatterns({ ...settings.slideHolePatterns, [key]: positions });
  if (key === "kitchen") return { ...settings, slideHolePatterns };
  const syncIds = new Set([UNIVERSAL_PROFILE_ID, DOMICILE_PROFILE_ID]);
  const drawerProfiles = normalizeDrawerProfiles(settings.drawerProfiles).map((profile) =>
    syncIds.has(profile.id)
      ? {
          ...profile,
          holePatterns: { ...profile.holePatterns, [key]: [...slideHolePatterns[key]] },
          parametersByLength: {
            ...(profile.parametersByLength ?? {}),
            [key]: { ...(profile.parametersByLength?.[key] ?? {}), holePatternX: [...slideHolePatterns[key]] },
          },
        }
      : profile,
  );
  return { ...settings, slideHolePatterns, drawerProfiles };
}

/**
 * The profile a drawer drills with: explicit drawer id → project default →
 * Universal → DOMICILE → first entry. Never returns undefined.
 */
export function resolveDrawerProfile(
  id: string | undefined | null,
  S: Partial<Pick<Settings, "drawerProfiles" | "defaultDrawerProfileId">> | undefined | null,
): DrawerSlideProfile {
  const list = normalizeDrawerProfiles(S?.drawerProfiles);
  return (
    list.find((p) => p.id === id) ??
    list.find((p) => p.id === S?.defaultDrawerProfileId) ??
    list.find((p) => p.id === UNIVERSAL_PROFILE_ID) ??
    list.find((p) => p.id === DOMICILE_PROFILE_ID) ??
    list[0]
  );
}

/** profiles offered in the drawer pickers (archived ones hidden unless already selected) */
export function selectableDrawerProfiles(list: DrawerSlideProfile[]): DrawerSlideProfile[] {
  const active = list.filter((p) => !p.archived);
  return active.length ? active : list;
}

/**
 * Content signature of a profile's MANUFACTURING data (hole patterns + box
 * deductions). Only those fields are included: renaming a model or editing notes
 * must not look like a dimension change. Used to detect a library edit that
 * happened AFTER a drawer was built with the profile.
 */
export function profileSignature(p: DrawerSlideProfile | undefined | null): string {
  if (!p) return "";
  const lens = [...p.lengthsCm].sort((a, b) => a - b);
  const pats = lens.map((l) => {
    const key = String(l);
    const pattern = `${l}:${(p.holePatterns[key] ?? []).join(",")}`;
    const back = p.boxBackDeductByLength?.[key];
    const depth = p.boxDepthFixByLength?.[key];
    const legacyDimensions = back === undefined && depth === undefined ? "" : `:b${back ?? "-"}:d${depth ?? "-"}`;
    const configured = p.parametersByLength?.[key];
    const parameterDimensions = configured && Object.keys(configured).length ? `:p${JSON.stringify(configured)}` : "";
    return `${pattern}${legacyDimensions}${parameterDimensions}`;
  });
  return `b${p.boxBackDeduct ?? "-"}|d${p.boxDepthFix ?? "-"}|${pats.join("|")}`;
}

/**
 * Drawer slide depth for a cabinet with usable (carcass) depth `carcassDepthMm`.
 * Rule: read the CARCASS depth (inner depth after front + back), deduct 15mm
 * (1.5cm) clearance so the slide always sits clear of the back, then pick the
 * nearest available slide that still fits — ALWAYS rounding DOWN, never up.
 *   e.g. 500mm cabinet (carcass ≈ 476) → 461mm → 45cm slide, never 50.
 * Kitchen banks use a 45cm slide for 460–500mm carcasses and a 50cm slide
 * above 500mm. Shallower carcasses use the regular safe-fit calculation.
 */
export function slideDepthForCabinet(carcassDepthMm: number, isKitchen = false): number {
  if (isKitchen) {
    if (carcassDepthMm > 500) return 50;
    if (carcassDepthMm >= 460) return 45;
  }
  return findNearestDrawerDepth(Math.max(0, carcassDepthMm - 15));
}

/* ================= doors ================= */

export const DOOR_GAP_BETWEEN_DOUBLE = 3;
export const DOOR_OVERLAY_AMOUNT = 16;
export const GLASS_RAIL = 60;
export const HINGE_BRANDS = ["Blum Clip Top", "Blum Clip Top Blumotion", "Universal 35mm"];
/**
 * Auto hinge count by LEAF HEIGHT (universal 35mm hinges):
 *   <900 → 2 · 900-1799 → 3 · 1800-2399 → 4 · 2400-2999 → 5 · ≥3000 → 6
 * Hinge cups sit 140mm from the top and bottom of the door; extras spread
 * evenly in between (see genDoor in model.ts).
 */
export const doorHingeCount = (doorH: number) =>
  doorH < 900 ? 2 : doorH < 1800 ? 3 : doorH < 2400 ? 4 : doorH < 3000 ? 5 : 6;

/** doors & drawer fronts default to MDF */
export const mkDoor = (type: DoorSpec["type"] = "single", p?: Partial<DoorSpec>): DoorSpec => ({
  type,
  style: "overlay",
  swing: "left",
  material: "mdf",
  mdfThk: DEFAULT_SETTINGS.mdfThk,
  hingeBrand: HINGE_BRANDS[0],
  hasHandle: true,
  handlePos: "top",
  ...p,
});

export const mkDrawer = (frontHeight = 200, p?: Partial<DrawerSpec>): DrawerSpec => ({
  id: uid(),
  frontHeight,
  hidden: false,
  slideDepthCm: DEFAULT_SLIDE_CM,
  frontMdf: false, // MDF fronts are opt-in for every drawer
  ...p,
});

export const mkColumn = (p?: Partial<ColumnSpec>): ColumnSpec => ({
  id: uid(),
  width: 0,
  shelves: 0,
  door: null,
  drawers: [],
  drawerAlign: "bottom", // drawer bank sits at the section bottom unless changed
  ...p,
});

/* ================= cabinet types ================= */

export const PROJECT_TYPES = [
  "Kitchen", "Wardrobe", "Bathroom", "Vanity", "Bookshelf", "TV Unit",
  "Storage", "Closet", "Laundry", "Garage", "Office", "Custom",
];

export const TYPE_META: Record<
  CabinetType,
  { label: string; desc: string; dims: [number, number, number]; kick: boolean; kitchen: boolean }
> = {
  custom: { label: "Custom", desc: "Flexible blank cabinet — build any layout", dims: [600, 720, 560], kick: true, kitchen: false },
  base: { label: "Bottom", desc: "Floor cabinet with toe kick", dims: [600, 720, 560], kick: true, kitchen: true },
  doorBase: { label: "Bottom (Doors)", desc: "Floor cabinet with double doors and shelf", dims: [600, 720, 560], kick: true, kitchen: true },
  sinkBase: { label: "Sink", desc: "Bottom sink cabinet with clear plumbing space", dims: [900, 720, 560], kick: true, kitchen: true },
  cooktopBase: { label: "Cooktop", desc: "Bottom drawer unit for stove or cooktop", dims: [800, 720, 560], kick: true, kitchen: true },
  wall: { label: "Top", desc: "Wall-hung upper cabinet (no toe kick)", dims: [600, 720, 350], kick: false, kitchen: true },
  openWall: { label: "Top (Open Shelf)", desc: "Wall-hung open shelving unit", dims: [600, 720, 350], kick: false, kitchen: true },
  tall: { label: "Tall", desc: "Full-height pantry or oven tower", dims: [600, 2100, 560], kick: true, kitchen: true },
  fridgeHousing: { label: "Fridge", desc: "Full-height fridge enclosure with top storage", dims: [900, 2100, 650], kick: true, kitchen: true },
  cornerBase: { label: "Corner Bottom", desc: "5-sided floor corner cabinet", dims: [900, 720, 900], kick: true, kitchen: true },
  cornerWall: { label: "Corner Top", desc: "5-sided wall-hung corner cabinet", dims: [700, 720, 700], kick: false, kitchen: true },
  baseDoorFixed: { label: "Bottom (Door + Fixed)", desc: "Bottom cabinet with door over fixed panel", dims: [600, 720, 560], kick: true, kitchen: false },
  L: { label: "L-Notch", desc: "Side panels notched at top-front corner", dims: [600, 720, 560], kick: true, kitchen: true },
  C: { label: "C-Notch", desc: "Side panels with top and mid notches", dims: [600, 720, 560], kick: true, kitchen: true },
};

export const DEFAULT_CUTS = {
  lCutW: 27,
  lCutH: 58,
  cCutW: 27,
  cCutTopH: 58,
  cCutMidH: 75,
  cCutOffsetFromBottom: 290,
};

/* ================= auto shelves ================= */

export function shelfGap(H: number, n: number, S: Settings): number {
  return (H - n * S.bodyThk) / (n + 1);
}

export function recommendedShelves(H: number, S: Settings): number {
  let bestN = -1;
  let bestScore = Infinity;
  for (let n = 0; n < 30; n++) {
    const gap = shelfGap(H, n, S);
    if (gap >= S.shelfGapMin && gap <= S.shelfGapMax) {
      const sc = Math.abs(gap - S.shelfGapTarget);
      if (sc < bestScore) { bestScore = sc; bestN = n; }
    }
  }
  if (bestN >= 0) return bestN;
  for (let n = 0; n < 30; n++) {
    const gap = shelfGap(H, n, S);
    if (gap >= S.shelfGapMin - 25 && gap <= S.shelfGapMax + 25) {
      const sc = Math.abs(gap - S.shelfGapTarget) * 2;
      if (sc < bestScore) { bestScore = sc; bestN = n; }
    }
  }
  if (bestN >= 0) return bestN;
  if (H >= 400) {
    let fb = 1, fbScore = Infinity;
    for (let n = 1; n < 30; n++) {
      const sc = Math.abs(shelfGap(H, n, S) - S.shelfGapTarget);
      if (sc < fbScore) { fbScore = sc; fb = n; }
    }
    return fb;
  }
  return 0;
}

/* ================= default rows ================= */

const row = (h: number, cols: ColumnSpec[]): RowSpec => ({ id: uid(), h, columns: cols });

/**
 * Default layout for a new cabinet. MDF fronts are NOT generated by default —
 * every section starts with no door, so the user adds doors explicitly.
 */
export function defaultRows(type: CabinetType, height: number, width: number, S: Settings = DEFAULT_SETTINGS): RowSpec[] {
  void width;
  const effS = resolveCabinetShelfSettings({ methodId: S.activeMethodId }, S);
  const kick = TYPE_META[type].kick ? effS.kickHeight : 0;
  const BH = height - kick;
  const shel = (H: number) => recommendedShelves(H, effS);
  if (BH < 300) return [row(Math.max(80, BH), [mkColumn()])];
  switch (type) {
    case "custom":
      return [row(BH, [mkColumn({ shelves: Math.max(1, shel(BH)) })])];
    case "doorBase":
      return [row(BH, [mkColumn({ shelves: Math.max(1, shel(BH)), door: mkDoor("double") })])];
    case "sinkBase":
      return [row(BH, [mkColumn({ door: mkDoor("double") })])];
    case "cooktopBase": {
      const top = Math.round(BH * 0.2);
      const middle = Math.round(BH * 0.34);
      const drawers = [top, middle, BH - top - middle].map((frontHeight) => mkDrawer(frontHeight, { frontMdf: false }));
      return [row(BH, [mkColumn({ drawers })])];
    }
    case "wall":
      return [row(BH, [mkColumn({ shelves: Math.max(2, shel(BH)) })])];
    case "openWall":
      return [row(BH, [mkColumn({ shelves: Math.max(2, shel(BH)) })])];
    case "base": {
      const top = Math.round(BH * 0.22);
      const middle = Math.round(BH * 0.34);
      const bottom = BH - top - middle;
      const drawers = [top, middle, bottom].map((frontHeight) => mkDrawer(frontHeight, { frontMdf: false }));
      return [row(BH, [mkColumn({ drawers })])];
    }
    case "L":
    case "C":
      return [row(BH, [mkColumn({ shelves: Math.max(1, shel(BH)) })])];
    case "tall": {
      const scale = Math.min(1, BH / 1600);
      const drawerHeights = [300, 300, 600].map((v) => Math.round(v * scale));
      const microwaveH = Math.round(1600 * scale) - drawerHeights.reduce((sum, v) => sum + v, 0);
      const zones = [
        row(drawerHeights[0], [mkColumn({ drawers: [mkDrawer(drawerHeights[0], { frontMdf: false })] })]),
        row(drawerHeights[1], [mkColumn({ drawers: [mkDrawer(drawerHeights[1], { frontMdf: false })] })]),
        row(drawerHeights[2], [mkColumn()]),
        row(microwaveH, [mkColumn()]),
      ];
      const storageH = BH - drawerHeights.reduce((sum, v) => sum + v, 0) - microwaveH;
      if (storageH > 0) zones.push(row(storageH, [mkColumn({ shelves: shel(storageH) })]));
      return zones;
    }
    case "fridgeHousing": {
      const applianceH = Math.min(1800, BH);
      const storageH = BH - applianceH;
      const zones = [row(applianceH, [mkColumn()])];
      if (storageH > 0) zones.push(row(storageH, [mkColumn({ shelves: shel(storageH) })]));
      return zones;
    }
    case "cornerBase":
    case "cornerWall":
      return [row(BH, [mkColumn({ shelves: Math.max(1, shel(BH)) })])];
    case "baseDoorFixed": {
      const fixed = Math.min(200, Math.round(BH * 0.24));
      return [row(fixed, [mkColumn()]), row(BH - fixed, [mkColumn({ shelves: Math.max(1, shel(BH - fixed)) })])];
    }
  }
}

/** system default cabinet dimensions */
export const DEFAULT_DIMS: [number, number, number] = [600, 720, 560];

export function makeCabinet(
  type: CabinetType,
  w: number,
  h: number,
  d: number,
  name: string,
  settings: Settings = DEFAULT_SETTINGS,
  opts?: { kickHeight?: number; hasToeKick?: boolean },
): Cabinet {
  const meta = TYPE_META[type];
  const W = Math.max(40, Math.round(w));
  const H = Math.max(40, Math.round(h));
  const D = Math.max(40, Math.round(d));
  const allowKick = meta.kick;
  const explicitKick = opts?.kickHeight !== undefined
    ? (Number.isFinite(opts.kickHeight) && opts.kickHeight > 0 ? Math.round(opts.kickHeight * 10) / 10 : 0)
    : undefined;
  const hasToeKick = allowKick
    ? (explicitKick !== undefined ? explicitKick > 0 && opts?.hasToeKick !== false : opts?.hasToeKick === true)
    : false;
  const effectiveKick = hasToeKick ? (explicitKick ?? settings.kickHeight) : 0;
  return {
    id: uid(),
    name: name.trim() || meta.label,
    type,
    width: W,
    height: H,
    depth: D,
    qty: 1,
    isKitchen: false, // kitchen mode is OFF until the user turns it on
    hasToeKick,
    ...(explicitKick !== undefined ? { kickHeight: hasToeKick ? effectiveKick : 0 } : !allowKick ? { kickHeight: 0 } : {}),
    hasFronts: false, // MDF fronts default OFF on new cabinets
    hasBack: true,
    // When toe kick is OFF, rows fill full cabinet height; otherwise rows fill H - kick.
    rows: defaultRows(type, H, W, { ...settings, kickHeight: effectiveKick }),
    ...DEFAULT_CUTS,
  };
}

/* ---- identity / duplication / library ---- */

const stripDraw = (d: DrawerSpec) => ({
  frontHeight: d.frontHeight,
  hidden: d.hidden,
  ...(d.hiddenDeductMode ? { hiddenDeductMode: d.hiddenDeductMode } : {}),
  slideDepthCm: d.slideDepthCm,
  ...(d.profileId ? { profileId: d.profileId } : {}),
  ...(d.isLastDrawer !== undefined ? { isLastDrawer: d.isLastDrawer } : {}),
  frontMdf: !!d.frontMdf,
  // manual Y override + per-drawer slide-hole X override survive duplication /
  // library saves (undefined / empty collapse away in JSON)
  ...(d.yOffset != null ? { yOffset: d.yOffset } : {}),
  ...(d.holePatternX?.length ? { holePatternX: [...d.holePatternX] } : {}),
});
const stripCol = (col: ColumnSpec): any => ({
  width: col.width,
  shelves: col.shelves,
  fixed: !!col.fixed,
  door: col.door
    ? {
        ...col.door,
        hingeCount: col.door.hingeCount ?? null,
        finish: col.door.finish ?? null,
      }
    : null,
  drawers: col.drawers.map(stripDraw),
  splitter: !!col.splitter,
  splitterShelves: col.splitterShelves,
  drawerAlign: col.drawerAlign ?? "bottom",
  drawerOffsetY: col.drawerOffsetY,
  shelfMode: col.shelfMode ?? "auto",
  shelfPositions: col.shelfPositions ?? null,
  rail: col.rail ?? "off",
  railHeight: col.railHeight ?? null,
  railShelf: !!col.railShelf,
  railShelfCount: col.railShelfCount ?? null,
  mdfBack: !!col.mdfBack,
  mdfBackThk: col.mdfBackThk ?? null,
  // nested geometry must be captured too, or structurally different cabinets
  // would wrongly be considered "the same config" and folded together
  rows: (col.rows ?? []).map(stripRow),
  sub: (col.sub ?? []).map(stripCol),
});
const stripRow = (r: RowSpec): any => ({ h: r.h, columns: r.columns.map(stripCol) });
const stripIds = (c: Cabinet) => ({
  type: c.type,
  width: c.width,
  height: c.height,
  depth: c.depth,
  isKitchen: c.isKitchen,
  hasToeKick: c.hasToeKick,
  kickHeight: c.hasToeKick && TYPE_META[c.type].kick && typeof c.kickHeight === "number" && Number.isFinite(c.kickHeight) && c.kickHeight > 0
    ? Math.round(c.kickHeight * 10) / 10
    : null,
  hasFronts: c.hasFronts,
  hasBack: c.hasBack,
  backMaterial: c.backMaterial ?? "veneer",
  matId: c.matId ?? null,
  lCutW: c.lCutW,
  lCutH: c.lCutH,
  cCutW: c.cCutW,
  cCutTopH: c.cCutTopH,
  cCutMidH: c.cCutMidH,
  cCutOffsetFromBottom: c.cCutOffsetFromBottom,
  stack: c.stack ?? null,
  fullDoor: c.fullDoor ?? null,
  fullDoorHinges: c.fullDoorHinges ?? null,
  slot: c.slot ?? "none",
  slotFromFront: c.slotFromFront ?? null,
  slotWidth: c.slotWidth ?? null,
  splitBack: c.splitBack ?? true,
  methodId: c.methodId ?? null,
  structureOverride: c.structureOverride ?? null,
  boxType: c.boxType ?? null,
  topPanelMode: c.topPanelMode ?? null,
  topRailDepth: c.topRailDepth ?? null,
  bottomPanelMode: c.bottomPanelMode ?? null,
  bottomRailDepth: c.bottomRailDepth ?? null,
  panelOverrides: c.panelOverrides ?? null,
  cutouts: (c.cutouts ?? []).map(({ id: _id, ...cutout }) => cutout),
  covers: (c.covers ?? []).map((cv) => ({
    side: cv.side,
    w: cv.w,
    h: cv.h,
    thk: cv.thk,
    mat: cv.mat,
    finish: cv.finish ?? null,
    matId: cv.matId ?? null,
  })),
  rows: c.rows.map(stripRow),
});

/** two cabinets are "the same" when everything except id / name / qty matches */
export const sameConfig = (a: Cabinet, b: Cabinet) => JSON.stringify(stripIds(a)) === JSON.stringify(stripIds(b));

const reId = (c: Cabinet): Cabinet => ({
  ...c,
  id: uid(),
  rows: c.rows.map((r) => ({
    ...r,
    id: uid(),
    columns: r.columns.map((col) => ({
      ...col,
      id: uid(),
      door: col.door ? { ...col.door } : null,
      drawers: col.drawers.map((d) => ({ ...d, id: uid() })),
    })),
  })),
});

export const duplicateCabinet = (c: Cabinet, name?: string): Cabinet => ({
  ...reId(c),
  name: name ?? nextCopyName(c.name),
  qty: 1,
});

/**
 * Increment the trailing unit number instead of appending "copy":
 *   "Wall Unit-07" → "Wall Unit-08"   ·   "Base 3" → "Base 4"   ·   "Pantry" → "Pantry-2"
 * Zero padding is preserved (07 → 08).
 */
export function nextCopyName(name: string, taken: string[] = []): string {
  const m = name.match(/^(.*?)(\d+)(\D*)$/);
  const build = (n: number) => {
    if (!m) return `${name}-${n}`;
    const pad = m[2].length;
    return `${m[1]}${String(n).padStart(pad, "0")}${m[3]}`;
  };
  let n = m ? parseInt(m[2], 10) + 1 : 2;
  const used = new Set(taken);
  let out = build(n);
  while (used.has(out)) out = build(++n);
  return out;
}

export interface LibraryItem {
  id: string;
  name: string;
  builtin?: boolean;
  cabinet: Cabinet;
}

/** ready-to-use starter templates */
export function builtinLibrary(settings: Settings = DEFAULT_SETTINGS): LibraryItem[] {
  const items: [string, CabinetType, number, number, number][] = [
    ["Base 600 · drawer + door", "base", 600, 720, 560],
    ["Base 900 · drawer + 2 doors", "base", 900, 720, 560],
    ["Drawer bank 600 · 4 drawers", "base", 600, 720, 560],
    ["Wall 600 · 2 doors", "wall", 600, 720, 350],
    ["Wall 800 · 2 doors", "wall", 800, 720, 350],
    ["Tall pantry 600", "tall", 600, 2100, 560],
    ["Corner base 900", "cornerBase", 900, 720, 900],
    ["L notched base 600", "L", 600, 720, 560],
    ["C notched base 600", "C", 600, 720, 560],
  ];
  return items.map(([name, type, w, h, d]) => {
    const cab = makeCabinet(type, w, h, d, name.split(" · ")[0], settings);
    if (name.startsWith("Drawer bank")) {
      const BH = h - (TYPE_META[type].kick ? settings.kickHeight : 0);
      const each = Math.round(BH / 4);
      cab.rows = [
        {
          id: uid(),
          h: BH,
          columns: [mkColumn({ drawers: [each, each, each, BH - each * 3].map((fh) => mkDrawer(fh)) })],
        },
      ];
    }
    return { id: uid(), name, builtin: true, cabinet: cab };
  });
}

/* ---- numeric sanitation (3D-blank defense) ----
 * A single NaN anywhere (drag commit, cleared input, hand-edited JSON) can
 * poison the 3D camera framing (Box3 → NaN center → NOTHING renders) or the
 * 2D viewBox. Every loaded cabinet/panel is therefore forced to finite
 * numbers at the storage boundary — and the 3D/2D layers re-guard below.
 */
const finite = (v: unknown, fb: number): number => (typeof v === "number" && Number.isFinite(v) ? v : fb);
const finiteLayout = (l: unknown): { x: number; y: number } | null =>
  l && typeof l === "object" && Number.isFinite((l as { x?: number }).x) && Number.isFinite((l as { y?: number }).y)
    ? { x: (l as { x: number }).x, y: (l as { y: number }).y }
    : null;

/* ---- migrate legacy (pre-column) saved cabinets ---- */
export function migrateCabinet(c: Cabinet): Cabinet {
  const legacy = c as unknown as {
    rows?: (RowSpec & { shelves?: number; door?: DoorSpec | null; drawers?: DrawerSpec[]; fixed?: boolean })[];
  };
  const cleanCol = (c: ColumnSpec): ColumnSpec => ({
    ...c,
    width: Number.isFinite(c.width) ? c.width : 0, // 0 = flex
    shelves: Math.max(0, Math.round(finite(c.shelves, 0))),
    drawers: (c.drawers ?? []).map((d) => ({ ...d, frontHeight: finite(d.frontHeight, 120) })),
  });
  const rows = (legacy.rows ?? []).map((r) => {
    const base: RowSpec = r.columns
      ? r
      : ({
          id: r.id ?? uid(),
          h: r.h ?? 300,
          columns: [mkColumn({ shelves: r.shelves ?? 0, door: r.door ?? null, drawers: r.drawers ?? [], fixed: r.fixed })],
        } as RowSpec);
    return { ...base, h: finite(base.h, 300), columns: (base.columns ?? []).map(cleanCol) };
  });
  const out: Cabinet = {
    ...DEFAULT_CUTS,
    ...c,
    // non-finite core dimensions → safe defaults (a NaN cabinet blanks 3D)
    width: finite(c.width, 600),
    height: finite(c.height, 720),
    depth: finite(c.depth, 560),
    qty: Math.max(1, Math.round(finite(c.qty, 1))),
    isKitchen: c.isKitchen ?? false,
    // kept inline-true only if the user explicitly enabled it — legacy cabinets
    // without the field must behave as "toe kick OFF" so nothing shows by default.
    hasToeKick:
      c.hasToeKick === true &&
      TYPE_META[c.type].kick &&
      !(typeof c.kickHeight === "number" && Number.isFinite(c.kickHeight) && c.kickHeight <= 0),
    rows,
    // drop corrupt placements — a NaN layout/plan would poison 3D camera framing
    layout: finiteLayout(c.layout),
    plan: c.plan && Number.isFinite(c.plan.x) && Number.isFinite(c.plan.z)
      ? {
          x: c.plan.x,
          z: c.plan.z,
          ...(Number.isFinite(c.plan.rotDeg) ? { rotDeg: c.plan.rotDeg } : {}),
          ...(typeof c.plan.wallId === "string" && c.plan.wallId ? { wallId: c.plan.wallId } : {}),
        }
      : null,
  };
  if (typeof out.kickHeight === "number" && Number.isFinite(out.kickHeight) && out.kickHeight >= 0) {
    out.kickHeight = TYPE_META[out.type].kick ? Math.round(out.kickHeight * 10) / 10 : 0;
  } else {
    delete out.kickHeight;
  }
  if (!Number.isFinite(out.slotFromFront)) delete out.slotFromFront;
  if (!Number.isFinite(out.slotWidth)) delete out.slotWidth;
  if (out.splitBack !== false && out.splitBack !== true) delete out.splitBack;
  if (out.stack) out.stack = out.stack.map((h) => finite(h, 400));
  return out;
}

/** sanitize a raw project panel (localStorage / JSON / share link) */
export function migratePanel(pn: PanelItem): PanelItem {
  return {
    ...pn,
    w: finite(pn.w, 600),
    h: finite(pn.h, 400),
    thk: finite(pn.thk, 0),
    layout: finiteLayout(pn.layout),
    // part number (null when unset/invalid) and pack quantity (min 1)
    number: pn.number != null && Number.isFinite(pn.number) && pn.number > 0 ? Math.round(pn.number) : null,
    pack: Math.max(1, Math.round(finite(pn.pack, 1))),
  };
}

/* ================= settings meta ================= */

export const SETTINGS_META: { key: keyof Settings; label: string; unit: string; group: string }[] = [
  { key: "bodyThk", label: "Body / box plywood thickness", unit: "mm", group: "Materials" },
  { key: "mdfThk", label: "MDF door & drawer front thickness", unit: "mm", group: "Materials" },
  { key: "backThk", label: "Back panel thickness", unit: "mm", group: "Materials" },
  { key: "glassThk", label: "Glass / aluminum front thickness", unit: "mm", group: "Materials" },
  { key: "drawerThk", label: "Drawer box side thickness", unit: "mm", group: "Materials" },

  { key: "hiddenFrontDeduct", label: "Hidden drawer front deduction (57 new / 90 legacy)", unit: "mm", group: "Construction" },
  { key: "hiddenFrontInset", label: "Hidden drawer front inlay depth", unit: "mm", group: "Construction" },
  { key: "bitDiameter", label: "Router bit diameter", unit: "mm", group: "Drilling" },
  { key: "holeDiameter", label: "Shelf pin hole diameter", unit: "mm", group: "Drilling" },
  { key: "shelfPinDepth", label: "Shelf pin hole depth", unit: "mm", group: "Drilling" },
  { key: "slideHoleDiameter", label: "Drawer slide hole diameter", unit: "mm", group: "Drilling" },
  { key: "slideHoleDepth", label: "Drawer slide hole depth", unit: "mm", group: "Drilling" },
  { key: "railHoleDiameter", label: "Hanging rail hanger hole diameter", unit: "mm", group: "Drilling" },
  { key: "railHoleTopOffset1", label: "Hanging rail hole 1 offset from top", unit: "mm", group: "Drilling" },
  { key: "railHoleTopOffset2", label: "Hanging rail hole 2 offset from top", unit: "mm", group: "Drilling" },
  { key: "railHoleDepth", label: "Hanging rail hole depth", unit: "mm", group: "Drilling" },
  { key: "grooveWidth", label: "Drawer groove width", unit: "mm", group: "Drilling" },
  { key: "grooveFromBottom", label: "Groove distance from bottom", unit: "mm", group: "Drilling" },
  { key: "grooveShorter", label: "Groove shorter than slider by", unit: "mm", group: "Drilling" },
  { key: "drawerGrooveOverhangMm", label: "Drawer bottom groove overhang (per end)", unit: "mm", group: "Drilling" },
  { key: "slotWidth", label: "Linear slot width (side panels)", unit: "mm", group: "Drilling" },
  { key: "slotFromFront", label: "Linear slot center from front edge", unit: "mm", group: "Drilling" },
  { key: "linearSlotOverhangMm", label: "Linear side slot overhang (per end)", unit: "mm", group: "Drilling" },
  { key: "drawerHoleYStart", label: "First drawer slide-hole Y (from bottom)", unit: "mm", group: "Drilling" },
  { key: "drawerHoleYStep", label: "Drawer slide-hole Y step", unit: "mm", group: "Drilling" },
  { key: "kitchenHoleYStart", label: "Kitchen drawer — first slide-hole Y (from bottom)", unit: "mm", group: "Kitchen drawer" },
  { key: "kitchenHoleLastOffset", label: "Kitchen drawer — last slide-hole offset", unit: "mm", group: "Kitchen drawer" },
  { key: "drawerBoxFrontDeduct", label: "Drawer box width − front (divider)", unit: "mm", group: "Drawer construction" },
  { key: "drawerBoxBackDeduct", label: "Drawer box width − back", unit: "mm", group: "Drawer construction" },
  { key: "drawerBoxHiddenExtra", label: "Drawer box width − extra (hidden)", unit: "mm", group: "Drawer construction" },
  { key: "drawerBoxDepthFix", label: "Drawer box depth = slide − offset", unit: "mm", group: "Drawer construction" },
  { key: "drawerSideExtraLengthMm", label: "Drawer side extra length (slide + mm)", unit: "mm", group: "Drawer construction" },
  { key: "drawerBottomThk", label: "Drawer bottom sheet thickness", unit: "mm", group: "Drawer construction" },
  { key: "drawerSideHeightDeduct", label: "Drawer side height deduction from front", unit: "mm", group: "Drawer construction" },
  { key: "drawerFrontBackHeightDeduct", label: "Drawer front/back height deduction from side", unit: "mm", group: "Drawer construction" },
  { key: "drawerSideMinHeight", label: "Minimum drawer side height", unit: "mm", group: "Drawer construction" },
  { key: "drawerFrontBackMinHeight", label: "Minimum drawer front/back height", unit: "mm", group: "Drawer construction" },
  { key: "drawerBoxMinWidth", label: "Minimum drawer box width", unit: "mm", group: "Drawer construction" },
  { key: "drawerBoxMinDepth", label: "Minimum drawer box depth", unit: "mm", group: "Drawer construction" },
  { key: "drawerGrooveMinLength", label: "Minimum drawer groove length", unit: "mm", group: "Drawer construction" },
  { key: "drawerBottomWidthExtra", label: "Drawer bottom width extra", unit: "mm", group: "Drawer construction" },
  { key: "drawerCornerHoleOffset", label: "Drawer connector hole inset", unit: "mm", group: "Drawer construction" },
  { key: "drawerCornerHoleDiameter", label: "Drawer connector hole diameter", unit: "mm", group: "Drawer construction" },
  { key: "drawerCornerHoleDepth", label: "Drawer connector hole depth", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBottomWidthDeduct", label: "Kitchen drawer bottom width deduction", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackWidthDeduct", label: "Kitchen drawer back width deduction", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerHiddenExtra", label: "Kitchen hidden drawer extra width deduction", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBottomDepthDeduct", label: "Kitchen drawer bottom depth deduction", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerMinWidth", label: "Minimum kitchen drawer width", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerMinDepth", label: "Minimum kitchen drawer depth", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBottomThicknessRatio", label: "Kitchen drawer bottom thickness ratio", unit: "ratio", group: "Drawer construction" },
  { key: "kitchenDrawerBoxThk", label: "Kitchen drawer box thickness", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBottomYOffset", label: "Kitchen drawer bottom vertical position", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackMaxHeight", label: "Maximum kitchen drawer back height", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackYOffset", label: "Kitchen drawer back vertical position", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackInset", label: "Kitchen drawer back depth inset", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackHeightThreshold", label: "Kitchen drawer back height threshold", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackHeightShort", label: "Kitchen drawer back height below threshold", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackHeightTall", label: "Kitchen drawer back height above threshold", unit: "mm", group: "Drawer construction" },
  { key: "dividerDeduct", label: "Vertical divider height deduction", unit: "mm", group: "Construction" },
  { key: "shelfGapMin", label: "Shelf gap minimum", unit: "mm", group: "Shelf system" },
  { key: "shelfGapMax", label: "Shelf gap maximum", unit: "mm", group: "Shelf system" },
  { key: "shelfGapTarget", label: "Shelf gap target", unit: "mm", group: "Shelf system" },
  { key: "shelfIncrease", label: "Shelf width shaving", unit: "mm", group: "Shelf system" },
  { key: "shelfFrontSetback", label: "Shelf front setback", unit: "mm", group: "Shelf system" },
  { key: "shelfHoleCenter", label: "Pin column offset from edges", unit: "mm", group: "Shelf system" },
  { key: "shelfHoleSpacing", label: "Pin hole spacing", unit: "mm", group: "Shelf system" },
  { key: "shelfHolesPerSide", label: "Pin holes per shelf position", unit: "n", group: "Shelf system" },
  { key: "kickHeight", label: "Toe kick height", unit: "mm", group: "Construction" },
  { key: "kickDepth", label: "Toe kick recess depth", unit: "mm", group: "Construction" },
  { key: "doorGap", label: "Front reveal gap", unit: "mm", group: "Construction" },
  { key: "sheetMargin", label: "Sheet edge margin", unit: "mm", group: "Nesting" },
  { key: "partClearance", label: "Part clearance (kerf)", unit: "mm", group: "Nesting" },
  { key: "edgeBandThicknessMm", label: "Edge-band tape thickness deduction", unit: "mm", group: "Nesting" },
  { key: "maxSheets", label: "Max sheets per material (0 = unlimited for all materials)", unit: "n", group: "Nesting" },
  { key: "timeBudget", label: "Optimizer time budget", unit: "s/group", group: "Nesting" },
  { key: "sheetFullThreshold", label: "Sheet full threshold (0–1)", unit: "ratio", group: "Nesting" },
  { key: "minOffcut", label: "Min offcut dimension", unit: "mm", group: "Nesting" },
  { key: "bomWastePct", label: "BOM waste / loss allowance (net → order qty)", unit: "%", group: "BOM" },
];

export interface SettingsIssue {
  level: "error" | "warning";
  message: string;
}

/** Validate user-editable settings before an explicit save or manufacturing export. */
export function validateSettings(settings: Settings): SettingsIssue[] {
  const issues: SettingsIssue[] = [];
  const machineProfileIds = new Set<string>();
  for (const profile of settings.machineProfiles ?? []) {
    const usesImportedTdb = profile.toolLibraryId === ATC_TDB_TOOL_LIBRARY_ID ||
      profile.toolLibraryId === ARTCAM_TDB_TOOL_LIBRARY_ID;
    let hasUnsetTdbMachineData = false;
    if (!profile.id || machineProfileIds.has(profile.id)) {
      issues.push({ level: "error", message: "Machine/tool profile ids must be present and unique." });
    }
    machineProfileIds.add(profile.id);
    if (!profile.name.trim()) issues.push({ level: "error", message: "Machine/tool profile names cannot be empty." });
    for (const [label, value] of [
      ["tool diameter", profile.toolDiameter],
      ["maximum step-down", profile.maxStepDown],
      ["cutting feed", profile.feedRate],
      ["plunge feed", profile.plungeRate],
      ["rapid feed", profile.rapidRate],
    ] as const) {
      if (!Number.isFinite(value) || value <= 0) {
        const unsetTdbValue = usesImportedTdb && label !== "tool diameter" && Number.isFinite(value) && value === 0;
        if (unsetTdbValue) hasUnsetTdbMachineData = true;
        else issues.push({ level: "error", message: `${profile.name}: ${label} must be a finite value greater than zero.` });
      }
    }
    if (!Number.isFinite(profile.spindleSpeed) || profile.spindleSpeed < 0 ||
      (profile.spindleSpeedConfigured && profile.spindleSpeed <= 0)) {
      issues.push({ level: "error", message: `${profile.name}: spindle speed must be a finite, non-negative value.` });
    }
    const slotCount = profile.toolChangerSlots === 20
      ? 20
      : profile.toolChangerSlots === 13
        ? 13
        : profile.tools.length > 12
          ? 20
          : 12;
    if (profile.tools.length !== slotCount || new Set(profile.tools.map((tool) => tool.toolNumber)).size !== slotCount) {
      issues.push({
        level: "error",
        message: slotCount === 20
          ? `${profile.name}: configure all 20 unique tool slots (T1–T20).`
          : slotCount === 13
            ? `${profile.name}: configure all 13 unique tool slots (T1–T13).`
            : `${profile.name}: configure all twelve unique tool slots (T1–T12).`,
      });
    }
    for (const tool of profile.tools) {
      if (!Number.isInteger(tool.toolNumber) || tool.toolNumber < 1 || tool.toolNumber > slotCount) {
        issues.push({ level: "error", message: `${profile.name}: tool numbers must be from T1 to T${slotCount}.` });
      }
      if (tool.enabled && !tool.name.trim()) issues.push({ level: "error", message: `${profile.name}: enabled T${tool.toolNumber} needs a name.` });
      if (tool.enabled) {
        for (const [label, value] of [
          ["diameter", tool.diameter],
          ["maximum step-down", tool.maxStepDown],
          ["spindle speed", tool.spindleSpeed],
          ["cut feed", tool.feedRate],
          ["plunge feed", tool.plungeRate],
        ] as const) {
          if (!Number.isFinite(value) || value <= 0) {
            const unsetTdbValue = usesImportedTdb && label !== "diameter" && Number.isFinite(value) && value === 0;
            if (unsetTdbValue) hasUnsetTdbMachineData = true;
            else issues.push({ level: "error", message: `${profile.name} T${tool.toolNumber}: ${label} must be a finite value greater than zero.` });
          }
        }
        if (!Number.isFinite(tool.stepOverPercent) || tool.stepOverPercent <= 0 || tool.stepOverPercent > 100) {
          issues.push({ level: "error", message: `${profile.name} T${tool.toolNumber}: stepover must be greater than zero and at most 100% of cutter diameter.` });
        }
      }
    }
    if (hasUnsetTdbMachineData) {
      issues.push({
        level: "warning",
        message: `${profile.name}: some tool feeds or the rapid rate are still unset; confirm them from the machine before CNC export.`,
      });
    }
    if (!profile.tools.some((tool) => tool.toolNumber === profile.activeCutToolNumber && tool.enabled && tool.kind === "router")) {
      issues.push({ level: "error", message: `${profile.name}: active cutting tool must be an enabled router tool.` });
    }
    if (profile.activeDrillToolNumber !== 0 &&
      !profile.tools.some((tool) => tool.toolNumber === profile.activeDrillToolNumber && tool.enabled && tool.kind === "drill")) {
      issues.push({ level: "error", message: `${profile.name}: active drill tool must be enabled and configured as a drill.` });
    }
  }
  if (!(settings.machineProfiles ?? []).some((profile) => profile.id === settings.activeMachineProfileId)) {
    issues.push({ level: "error", message: "Select a valid active machine/tool profile." });
  }
  for (const meta of SETTINGS_META) {
    const value = settings[meta.key];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      issues.push({ level: "error", message: `${meta.label} must be a finite number.` });
    } else if (value < 0) {
      issues.push({ level: "error", message: `${meta.label} cannot be negative.` });
    }
  }

  if (settings.sheetFullThreshold < 0 || settings.sheetFullThreshold > 1) {
    issues.push({ level: "error", message: "Sheet full threshold must be between 0 and 1." });
  }
  if (settings.shelfGapMin > settings.shelfGapMax) {
    issues.push({ level: "error", message: "Minimum shelf gap cannot exceed maximum shelf gap." });
  }
  if (settings.shelfGapTarget < settings.shelfGapMin || settings.shelfGapTarget > settings.shelfGapMax) {
    issues.push({ level: "warning", message: "Shelf gap target is outside the configured minimum/maximum range." });
  }

  for (const lengthCm of AVAILABLE_DRAWER_DEPTHS) {
    const key = String(lengthCm);
    const pattern = settings.slideHolePatterns?.[key];
    if (!Array.isArray(pattern) || pattern.length === 0) {
      issues.push({ level: "warning", message: `${lengthCm * 10}mm slide has no Settings hole pattern; drilling will use its geometric fallback.` });
      continue;
    }
    const invalid = pattern.filter((position) => !Number.isFinite(position) || position <= 0 || position >= lengthCm * 10);
    if (invalid.length) {
      issues.push({ level: "error", message: `${lengthCm * 10}mm slide hole positions must be positive and less than the slide length (${invalid.join(", ")}mm are invalid).` });
    }
    if (new Set(pattern).size !== pattern.length) {
      issues.push({ level: "error", message: `${lengthCm * 10}mm slide hole pattern contains duplicate positions.` });
    }
  }
  const kitchenPattern = settings.slideHolePatterns?.kitchen ?? [];
  const invalidKitchen = kitchenPattern.filter((position) => !Number.isFinite(position) || position <= 0 || position >= 500);
  if (invalidKitchen.length) {
    issues.push({ level: "error", message: `Kitchen slide hole positions must be positive and less than 500mm (${invalidKitchen.join(", ")}mm are invalid).` });
  }
  if (new Set(kitchenPattern).size !== kitchenPattern.length) {
    issues.push({ level: "error", message: "Kitchen slide hole pattern contains duplicate positions." });
  }
  return issues;
}

export const SETTINGS_VERSION = 14;
