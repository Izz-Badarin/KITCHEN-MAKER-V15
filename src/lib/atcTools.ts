import type {
  CncJobToolOverrides,
  CncOperationSpec,
  CncOperationType,
  CutBitMode,
  DustHosePistonConfig,
  ExtensionDrillUnitConfig,
  MachineToolProfile,
  MachineToolSlot,
  PartMaterial,
} from "../types";

export const ATC_TDB_GROUP_NOTES = "No notes";
export const ATC_TDB_TOOL_LIBRARY_ID = "atc-tools-tdb-v2";
export const CUSTOM_CNC_TOOL_LIBRARY_ID = "custom-cnc-v1";
export const ATC_OPERATION_TOOLING_RULES_ID = "atc-t5-clear-t4-cut-configurable-clamp-v5";
export const ATC_T5_LINEAR_CLEAR_TOOL_NUMBER = 5;
export const ATC_T5_LINEAR_CLEAR_DEPTH = 8;
export const ATC_T4_CUT_TOOL_NUMBER = 4;
export const ATC_T5_TOOL_NUMBER = 5;
export const ATC_CLAMP_HOLE_DIAMETER = 10;
export const ATC_CLAMP_HOLE_DEFAULT_DEPTH = 6;
export const QARNAWI_CLAMP_PILOT_DIAMETER = 4;
export const QARNAWI_CLAMP_PILOT_DEPTH = 5;
export const QARNAWI_CLAMP_PILOT_DEPTH_BACK = 2;
export function qarnawiClampPilotDepthForMaterial(material: string | undefined): number {
  return material === "back" ? QARNAWI_CLAMP_PILOT_DEPTH_BACK : QARNAWI_CLAMP_PILOT_DEPTH;
}
/** Izzat T5 (Ø4.9mm) clamp pilot hole depth is always 3mm across all materials. */
export const IZZAT_CLAMP_PILOT_DEPTH_MM = 3;
export function clampPilotDepthForProfile(
  profile: MachineToolProfile | undefined,
  material: string | undefined,
): number {
  if (isIzzatProfile(profile)) return IZZAT_CLAMP_PILOT_DEPTH_MM;
  return qarnawiClampPilotDepthForMaterial(material);
}
export const ATC_SHELF_DRAWER_HOLE_DEPTH = 12;
export const ATC_DRAWER_SLOT_DEPTH = 10;
export const ATC_DEFAULT_STEPOVER_PERCENT = 30;
export const ATC_MM_PER_SECOND_TO_MM_PER_MINUTE = 60;
export const ATC_HINGE_CUP_PREFERRED_TOOL_NUMBER = 15;
export const MIN_CNC_FEED_RATE = 9000;
export const DEFAULT_4MM_FEED_RATE = 6000;
export const DEFAULT_6MM_FEED_RATE = 12000;
export const QARNAWI_T6_FEED_RATE = DEFAULT_6MM_FEED_RATE;
export const MIN_CNC_PLUNGE_RATE = 9000;

/** Minimum allowed cutting feed rate (mm/min) for a given tool slot (Ø3mm, Ø4mm, and Ø4.9mm tools allow 6000). */
export function minFeedRateForTool(tool: { diameter?: number | null } | null | undefined): number {
  const dia = tool?.diameter;
  if (
    typeof dia === "number" &&
    Number.isFinite(dia) &&
    (Math.abs(dia - 3) <= 0.15 || Math.abs(dia - 4) <= 0.1 || Math.abs(dia - 4.9) <= 0.15)
  ) {
    return DEFAULT_4MM_FEED_RATE;
  }
  return MIN_CNC_FEED_RATE;
}

/** Returns the exact configured feed rate without silent clamping when preserveExactRates is set. */
export function resolveEffectiveToolFeed(tool: MachineToolSlot | null | undefined, fallbackFeed: number): number {
  if (tool?.preserveExactRates && Number.isFinite(tool.feedRate) && tool.feedRate > 0) {
    return tool.feedRate;
  }
  const minFeed = minFeedRateForTool(tool);
  const raw = tool?.feedRate && tool.feedRate > 0 ? tool.feedRate : fallbackFeed || minFeed;
  return Math.max(minFeed, raw);
}

/** Returns the exact configured plunge rate without silent clamping when preserveExactRates is set. */
export function resolveEffectiveToolPlunge(tool: MachineToolSlot | null | undefined, fallbackPlunge: number): number {
  if (tool?.preserveExactRates && Number.isFinite(tool.plungeRate) && tool.plungeRate > 0) {
    return tool.plungeRate;
  }
  const raw = tool?.plungeRate && tool.plungeRate > 0 ? tool.plungeRate : fallbackPlunge || MIN_CNC_PLUNGE_RATE;
  return Math.max(MIN_CNC_PLUNGE_RATE, raw);
}

/** Minimum sheet-edge margin (mm) so the full outer cutter sweep of any bit stays inside raw stock with zero overhang and maximum sheet yield. */
export function safeMarginForCutBit(bitDiameter: number): number {
  if (!Number.isFinite(bitDiameter) || bitDiameter <= 0) return 4.01;
  return Number((bitDiameter + 0.01).toFixed(2));
}

/** Tool setup values read from the supplied ATC TOOLS.tdb records (rates are mm/sec). */
export const ATC_TOOL_LIBRARY: ReadonlyArray<Pick<MachineToolSlot,
  "toolNumber" | "name" | "diameter" | "toolShape" | "sourceDescription" |
  "sourceStepOverMm" | "sourceSpindleSpeedRpm" | "sourceFeedRateMmPerSec" | "sourcePlungeRateMmPerSec"
>> = [
  { toolNumber: 3, name: "T3 End Mill 12.7 mm", diameter: 12.7, toolShape: "end-mill", sourceStepOverMm: 3.175, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 150, sourcePlungeRateMmPerSec: 150, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 4, name: "T4 End Mill 4mm", diameter: 4, toolShape: "end-mill", sourceStepOverMm: 1.6, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 150, sourcePlungeRateMmPerSec: 150, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 5, name: "T5 End Mill 5 mm", diameter: 5, toolShape: "end-mill", sourceStepOverMm: 2, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 150, sourcePlungeRateMmPerSec: 150, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 6, name: "T6 Ball Nose 6 mm", diameter: 6, toolShape: "ball-nose", sourceStepOverMm: 0.72, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 200, sourcePlungeRateMmPerSec: 150, sourceDescription: "Ball nosed tools are generally used for 3D finish machining." },
  { toolNumber: 9, name: "T9 Roundover 9.525mm", diameter: 9.525, toolShape: "roundover", sourceStepOverMm: 0.667, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 150, sourcePlungeRateMmPerSec: 150, sourceDescription: "An example Roundover tool. Edit the parameters to suit the tool you are using." },
  { toolNumber: 10, name: "T10 End Mill 19.05 mm", diameter: 19.05, toolShape: "end-mill", sourceStepOverMm: 6.668, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 200, sourcePlungeRateMmPerSec: 150, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 11, name: "T11 V-Bit 32 mm 90 degree", diameter: 32, toolShape: "v-bit", sourceStepOverMm: 7.5, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 150, sourcePlungeRateMmPerSec: 150, sourceDescription: "V-Bit tools are generally used for engraving V-style letters." },
  { toolNumber: 12, name: "T12 HAND 38", diameter: 38, toolShape: "hand", sourceStepOverMm: 13.3, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 150, sourcePlungeRateMmPerSec: 150 },
];

export function createSyntecAtcProfile(id: string): MachineToolProfile {
  const tools: MachineToolSlot[] = Array.from({ length: 12 }, (_, index) => {
    const toolNumber = index + 1;
    const source = ATC_TOOL_LIBRARY.find((tool) => tool.toolNumber === toolNumber);
    if (!source) return {
      toolNumber, name: "", kind: "router", toolShape: "unknown", enabled: false,
      diameter: 0, maxStepDown: 0, stepOverPercent: ATC_DEFAULT_STEPOVER_PERCENT,
      spindleSpeed: 0, feedRate: 0, plungeRate: 0,
    };
    return {
      ...source,
      kind: "router",
      enabled: toolNumber === ATC_T4_CUT_TOOL_NUMBER || toolNumber === ATC_T5_TOOL_NUMBER,
      maxStepDown: 0,
      stepOverPercent: source.sourceStepOverMm != null ? source.sourceStepOverMm / source.diameter * 100 : ATC_DEFAULT_STEPOVER_PERCENT,
      spindleSpeed: source.sourceSpindleSpeedRpm ?? 0,
      feedRate: (source.sourceFeedRateMmPerSec ?? 0) * ATC_MM_PER_SECOND_TO_MM_PER_MINUTE,
      plungeRate: (source.sourcePlungeRateMmPerSec ?? 0) * ATC_MM_PER_SECOND_TO_MM_PER_MINUTE,
    };
  });
  const firstTool = tools.find((tool) => tool.toolNumber === ATC_T4_CUT_TOOL_NUMBER)!;
  return {
    id,
    name: "Syntec ATC · ATC CNC.tdb",
    manufacturer: "Syntec",
    controllerModel: "Syntec E60",
    machineCategory: "nesting",
    axisConfig: "3-Axis XYZ · 12-Tool Linear ATC",
    workAreaX: 2440,
    workAreaY: 1220,
    workAreaZ: 160,
    maxSpindleRpm: 24000,
    toolChangerSlots: 12,
    homeX: 0,
    homeY: 3050,
    parkZ: 120,
    defaultSafeZ: 70,
    defaultWorkOffset: "G54",
    postDialectId: "syntec-e60-atc",
    controller: "syntec-atc",
    toolLibraryId: ATC_TDB_TOOL_LIBRARY_ID,
    operationToolingId: ATC_OPERATION_TOOLING_RULES_ID,
    spindleSpeed: firstTool.spindleSpeed,
    spindleSpeedConfigured: firstTool.spindleSpeed > 0,
    toolDiameter: firstTool.diameter,
    maxStepDown: firstTool.maxStepDown,
    feedRate: firstTool.feedRate,
    plungeRate: firstTool.plungeRate,
    rapidRate: 0,
    tools,
    activeCutToolNumber: ATC_T4_CUT_TOOL_NUMBER,
    activeDrillToolNumber: 0,
  };
}

export function createDefaultDustHoseConfig(): DustHosePistonConfig {
  return {
    mode: "auto-plc",
    spindleOpenMCode: "",
    spindleCloseMCode: "",
    drillOpenMCode: "",
    drillCloseMCode: "",
    dwellSeconds: 0,
  };
}

/** Observed drill-bank M-codes in Merged.txt (#14: 排钻偏移1.txt). Reference only — NOT auto-emitted. */
export const MERGED_NC_OBSERVED_DRILL_MCODES = {
  sourceFile: "Merged.txt (#14: 排钻偏移1.txt)",
  toolCode: "T21",
  observedSequence: ["T21", "M63", "G43H21", "M33", "(drill)", "M35", "T1", "G43H1", "S24000M3"],
  note: "Observed on a drill-bank offset test file; verify exact PLC piston behavior on Syntec E60 Diagnostics before entering custom M-codes.",
} as const;

export function isValidMCodeToken(raw: string): boolean {
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed) return false;
  return /^M\d{1,4}$/.test(trimmed);
}

export function createFlat6mmT6Slot(): MachineToolSlot {
  return {
    toolNumber: 6,
    toolId: "TL-06-FLAT6",
    name: "T6 End Mill Ø6mm",
    kind: "router",
    toolShape: "end-mill",
    holderInfo: "ISO30-ER32 Collet 6mm",
    enabled: true,
    diameter: 6,
    cuttingLength: 24,
    overallLength: 70,
    rotationDir: "CW",
    compatibleMaterials: ["plywood", "mdf", "back"],
    maxStepDown: 9,
    stepOverPercent: 30,
    spindleSpeed: 15000,
    feedRate: DEFAULT_6MM_FEED_RATE,
    plungeRate: MIN_CNC_PLUNGE_RATE,
  };
}

export function createHinge35mmT15Slot(): MachineToolSlot {
  return {
    toolNumber: 15,
    toolId: "TL-15-HINGE35",
    name: "T15 Hinge Boring Ø35mm",
    kind: "drill",
    toolShape: "hinge-boring",
    holderInfo: "ISO30 Boring Arbor 10mm Shank",
    enabled: true,
    diameter: 35,
    cuttingLength: 20,
    overallLength: 70,
    rotationDir: "CW",
    compatibleMaterials: ["plywood", "mdf", "back"],
    maxStepDown: 15,
    stepOverPercent: 100,
    spindleSpeed: 4500,
    feedRate: 9000,
    plungeRate: 9000,
  };
}

export function createDefaultExtensionDrillUnit(): ExtensionDrillUnitConfig {
  return {
    enabled: true,
    unitName: "Extension Drill Set Unit (9V + 6H Boring Block)",
    drillToolCode: "T21",
    rpm: 4500,
    plungeRate: 9000,
    safeRetractMm: 45,
    dustHose: createDefaultDustHoseConfig(),
    verticalSpindles: [
      { id: "v1", label: "V1 Ø5mm System-32 X0", orientation: "vertical", diameter: 5, offsetX: 0, offsetY: 0, maxDepth: 45, spindleCode: "T101", enabled: true },
      { id: "v2", label: "V2 Ø5mm System-32 X32", orientation: "vertical", diameter: 5, offsetX: 32, offsetY: 0, maxDepth: 45, spindleCode: "T102", enabled: true },
      { id: "v3", label: "V3 Ø5mm System-32 X64", orientation: "vertical", diameter: 5, offsetX: 64, offsetY: 0, maxDepth: 45, spindleCode: "T103", enabled: true },
      { id: "v4", label: "V4 Ø5mm System-32 X96", orientation: "vertical", diameter: 5, offsetX: 96, offsetY: 0, maxDepth: 45, spindleCode: "T104", enabled: true },
      { id: "v5", label: "V5 Ø5mm System-32 X128", orientation: "vertical", diameter: 5, offsetX: 128, offsetY: 0, maxDepth: 45, spindleCode: "T105", enabled: true },
      { id: "v6", label: "V6 Ø8mm Dowel Y0", orientation: "vertical", diameter: 8, offsetX: 0, offsetY: 32, maxDepth: 45, spindleCode: "T106", enabled: true },
      { id: "v7", label: "V7 Ø8mm Dowel Y32", orientation: "vertical", diameter: 8, offsetX: 0, offsetY: 64, maxDepth: 45, spindleCode: "T107", enabled: true },
      { id: "v8", label: "V8 Ø15mm Cam Housing", orientation: "vertical", diameter: 15, offsetX: 32, offsetY: 64, maxDepth: 35, spindleCode: "T108", enabled: true },
      { id: "v9", label: "V9 Ø35mm Hinge Cup", orientation: "vertical", diameter: 35, offsetX: 64, offsetY: 64, maxDepth: 25, spindleCode: "T109", enabled: true },
    ],
    horizontalSpindles: [
      { id: "h1", label: "H1 Edge X+ Ø8mm Dowel", orientation: "horizontal-x+", diameter: 8, offsetX: 0, offsetY: 96, maxDepth: 40, spindleCode: "T110", enabled: true },
      { id: "h2", label: "H2 Edge X- Ø8mm Dowel", orientation: "horizontal-x-", diameter: 8, offsetX: 0, offsetY: 96, maxDepth: 40, spindleCode: "T111", enabled: true },
      { id: "h3", label: "H3 Edge Y+ Ø8mm Dowel", orientation: "horizontal-y+", diameter: 8, offsetX: 32, offsetY: 96, maxDepth: 40, spindleCode: "T112", enabled: true },
      { id: "h4", label: "H4 Edge Y- Ø8mm Dowel", orientation: "horizontal-y-", diameter: 8, offsetX: 32, offsetY: 96, maxDepth: 40, spindleCode: "T113", enabled: true },
      { id: "h5", label: "H5 Edge X+ Ø5mm Pilot", orientation: "horizontal-x+", diameter: 5, offsetX: 64, offsetY: 96, maxDepth: 35, spindleCode: "T114", enabled: true },
      { id: "h6", label: "H6 Edge X- Ø5mm Pilot", orientation: "horizontal-x-", diameter: 5, offsetX: 64, offsetY: 96, maxDepth: 35, spindleCode: "T115", enabled: true },
    ],
  };
}

export const SYNTEC_E60_VERIFIED_MACHINE_ID = "syntec-e60-atc-verified";
export const SYNTEC_E60_ATC_MACHINE_ID = "syntec-e60-atc-12";
export const ATC_DRILL_UNIT_MACHINE_ID = "atc-12-extension-drill-unit";
export const IZZAT_MACHINE_PROFILE_ID = "syntec-izzat-12";
export const IZZAT_T5_DRILL_TOOL_NUMBER = 5;
export const IZZAT_T5_DRILL_DIAMETER_MM = 4.9;
export const IZZAT_T5_DRILL_FEED_RATE = 6000;
export const IZZAT_T5_DRILL_PLUNGE_RATE = MIN_CNC_PLUNGE_RATE;
export const QARNAWI_MACHINE_PROFILE_ID = "syntec-qarnawi-20";

export type ShelfDrawerHoleToolChoice = "ask" | "t4" | "t5";

export function createIzzatEmptyT5Slot(): MachineToolSlot {
  return {
    toolNumber: IZZAT_T5_DRILL_TOOL_NUMBER,
    toolId: "TL-05-EMPTY",
    name: "Empty (Spare)",
    kind: "router",
    toolShape: "unknown",
    holderInfo: "Empty ATC slot 5",
    enabled: false,
    diameter: 0,
    maxStepDown: 0,
    stepOverPercent: 30,
    spindleSpeed: 0,
    feedRate: 0,
    plungeRate: 0,
  };
}

export function createIzzatT5DrillSlot(t6Ref?: Pick<MachineToolSlot, "spindleSpeed" | "feedRate" | "plungeRate">): MachineToolSlot {
  const allMat: PartMaterial[] = ["plywood", "mdf", "back"];
  const spindleSpeed = t6Ref?.spindleSpeed && t6Ref.spindleSpeed > 0 ? t6Ref.spindleSpeed : 15000;
  const feedRate = IZZAT_T5_DRILL_FEED_RATE;
  const plungeRate = IZZAT_T5_DRILL_PLUNGE_RATE;
  return {
    toolNumber: IZZAT_T5_DRILL_TOOL_NUMBER,
    toolId: "TL-05-DRILL49",
    name: "T5 Drill Ø4.9mm",
    kind: "drill",
    toolShape: "drill",
    holderInfo: "ISO30-ER32 Collet 4.9mm (عزات Shelf & Slide Drill)",
    enabled: true,
    diameter: IZZAT_T5_DRILL_DIAMETER_MM,
    cuttingLength: 35,
    overallLength: 70,
    rotationDir: "CW",
    compatibleMaterials: allMat,
    maxStepDown: 15,
    stepOverPercent: 100,
    spindleSpeed,
    feedRate,
    plungeRate,
  };
}

export const IZZAT_T1_BACK3_TOOL_NUMBER = 1;
export const IZZAT_T1_BACK3_DIAMETER_MM = 3;
export const IZZAT_T1_BACK3_FEED_RATE = 6000;
export const IZZAT_T1_BACK3_PLUNGE_RATE = MIN_CNC_PLUNGE_RATE;

export function createIzzatT1Back3mmSlot(): MachineToolSlot {
  const allMat: PartMaterial[] = ["back", "plywood", "mdf"];
  return {
    toolNumber: IZZAT_T1_BACK3_TOOL_NUMBER,
    toolId: "TL-01-BACK3",
    name: "T1 Tight-Back Ø3mm",
    kind: "router",
    toolShape: "end-mill",
    holderInfo: "ISO30-ER32 Collet 3mm (عزات Tight Veneer Back)",
    enabled: true,
    diameter: IZZAT_T1_BACK3_DIAMETER_MM,
    cuttingLength: 18,
    overallLength: 60,
    rotationDir: "CW",
    compatibleMaterials: allMat,
    maxStepDown: 6,
    stepOverPercent: 30,
    spindleSpeed: 15000,
    feedRate: IZZAT_T1_BACK3_FEED_RATE,
    plungeRate: IZZAT_T1_BACK3_PLUNGE_RATE,
  };
}

export function isIzzatProfile(profile: MachineToolProfile | undefined): boolean {
  return Boolean(profile && profile.id === IZZAT_MACHINE_PROFILE_ID);
}

export function isQarnawiProfile(profile: MachineToolProfile | undefined): boolean {
  return Boolean(profile && profile.id === QARNAWI_MACHINE_PROFILE_ID);
}

export function findIzzatT5DrillTool(profile: MachineToolProfile | undefined): MachineToolSlot | undefined {
  if (!isIzzatProfile(profile) || !profile) return undefined;
  return profile.tools.find(
    (t) =>
      t.toolNumber === IZZAT_T5_DRILL_TOOL_NUMBER &&
      t.enabled &&
      t.kind === "drill" &&
      Math.abs(t.diameter - IZZAT_T5_DRILL_DIAMETER_MM) <= 0.15,
  );
}

export function resolveIzzatShelfDrawerHoleTool(
  profile: MachineToolProfile | undefined,
  holeKind: string | undefined,
  choice: ShelfDrawerHoleToolChoice | undefined,
): MachineToolSlot | undefined {
  if (!isIzzatProfile(profile)) return undefined;
  if (choice === "t4") return undefined;
  if (holeKind !== "shelf" && holeKind !== "slide") return undefined;
  return findIzzatT5DrillTool(profile);
}

function buildFullCabinet12ToolRack(): MachineToolSlot[] {
  const allMat: PartMaterial[] = ["plywood", "mdf", "back"];
  return [
    { toolNumber: 1, toolId: "TL-01-COMP6", name: "T1 Compression Ø6mm", kind: "router", toolShape: "compression", holderInfo: "ISO30-ER32 Collet 6mm", enabled: true, diameter: 6, cuttingLength: 24, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 9, stepOverPercent: 30, spindleSpeed: 18000, feedRate: 12000, plungeRate: 9000 },
    { toolNumber: 2, toolId: "TL-02-COMP8", name: "T2 Compression Ø8mm", kind: "router", toolShape: "compression", holderInfo: "ISO30-ER32 Collet 8mm", enabled: true, diameter: 8, cuttingLength: 32, overallLength: 80, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 10, stepOverPercent: 30, spindleSpeed: 18000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 3, toolId: "TL-03-EM12", name: "T3 End Mill Ø12.7mm", kind: "router", toolShape: "end-mill", holderInfo: "ISO30-ER32 Collet 12.7mm", enabled: true, diameter: 12.7, cuttingLength: 35, overallLength: 85, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 12, stepOverPercent: 30, spindleSpeed: 16000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 4, toolId: "TL-04-SLOT4", name: "T4 End Mill Ø4mm", kind: "router", toolShape: "end-mill", holderInfo: "ISO30-ER32 Collet 4mm (Verified K4)", enabled: true, diameter: 4, cuttingLength: 24, overallLength: 60, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 8.25, stepOverPercent: 30, spindleSpeed: 15000, feedRate: DEFAULT_4MM_FEED_RATE, plungeRate: 9000 },
    { toolNumber: 5, toolId: "TL-05-UP5", name: "T5 Upcut Groove Ø5mm", kind: "router", toolShape: "upcut", holderInfo: "ISO30-ER32 Collet 5mm", enabled: true, diameter: 5, cuttingLength: 22, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 6, stepOverPercent: 30, spindleSpeed: 18000, feedRate: 9000, plungeRate: 9000 },
    createFlat6mmT6Slot(),
    { toolNumber: 7, toolId: "TL-07-HINGE35", name: "T7 Hinge Boring Ø35mm", kind: "drill", toolShape: "hinge-boring", holderInfo: "ISO30 Boring Arbor 10mm Shank", enabled: true, diameter: 35, cuttingLength: 20, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 15, stepOverPercent: 100, spindleSpeed: 4500, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 8, toolId: "TL-08-DRILL5", name: "T8 Brad-Point Drill Ø5mm", kind: "drill", toolShape: "drill", holderInfo: "ISO30-ER32 Collet 5mm", enabled: true, diameter: 5, cuttingLength: 35, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 15, stepOverPercent: 100, spindleSpeed: 6000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 9, toolId: "TL-09-GROOVE8", name: "T9 Grooving Cutter Ø8mm", kind: "router", toolShape: "grooving-cutter", holderInfo: "ISO30-ER32 Collet 8mm", enabled: true, diameter: 8, cuttingLength: 25, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 8, stepOverPercent: 30, spindleSpeed: 18000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 10, toolId: "TL-10-DRILL10", name: "T10 Dowel/Clamp Drill Ø10mm", kind: "drill", toolShape: "drill", holderInfo: "ISO30-ER32 Collet 10mm", enabled: true, diameter: 10, cuttingLength: 40, overallLength: 75, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 18, stepOverPercent: 100, spindleSpeed: 5000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 11, toolId: "TL-11-VBIT32", name: "T11 V-Bit 90° Ø32mm", kind: "router", toolShape: "v-bit", holderInfo: "ISO30-ER32 Collet 12mm", enabled: true, diameter: 32, cuttingLength: 16, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 4, stepOverPercent: 25, spindleSpeed: 16000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 12, toolId: "TL-12-SHAKER19", name: "T12 Pocket Clear Ø19.05mm", kind: "router", toolShape: "end-mill", holderInfo: "ISO30-ER32 Collet 12.7mm", enabled: true, diameter: 19.05, cuttingLength: 30, overallLength: 75, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 8, stepOverPercent: 30, spindleSpeed: 16000, feedRate: 9000, plungeRate: 9000 },
  ];
}

function buildFullCabinet20ToolRack(): MachineToolSlot[] {
  const allMat: PartMaterial[] = ["plywood", "mdf", "back"];
  return [
    { toolNumber: 1, toolId: "TL-01-COMP6", name: "T1 Compression Ø6mm", kind: "router", toolShape: "compression", holderInfo: "ISO30-ER32 Collet 6mm", enabled: true, diameter: 6, cuttingLength: 24, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 9, stepOverPercent: 30, spindleSpeed: 18000, feedRate: 12000, plungeRate: 9000 },
    { toolNumber: 2, toolId: "TL-02-SLOT4", name: "T2 End Mill Ø4mm", kind: "router", toolShape: "end-mill", holderInfo: "ISO30-ER32 Collet 4mm (S1-S11/V1-V6)", enabled: true, diameter: 4, cuttingLength: 24, overallLength: 60, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 8.25, stepOverPercent: 30, spindleSpeed: 15000, feedRate: DEFAULT_4MM_FEED_RATE, plungeRate: 9000 },
    { toolNumber: 3, toolId: "TL-03-COMP8", name: "T3 Compression Ø8mm", kind: "router", toolShape: "compression", holderInfo: "ISO30-ER32 Collet 8mm", enabled: true, diameter: 8, cuttingLength: 32, overallLength: 80, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 10, stepOverPercent: 30, spindleSpeed: 18000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 4, toolId: "TL-04-EM10", name: "T4 End Mill Ø10mm", kind: "router", toolShape: "end-mill", holderInfo: "ISO30-ER32 Collet 10mm", enabled: true, diameter: 10, cuttingLength: 32, overallLength: 80, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 10, stepOverPercent: 30, spindleSpeed: 18000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 5, toolId: "TL-05-UP5", name: "T5 Upcut Groove Ø5mm", kind: "router", toolShape: "upcut", holderInfo: "ISO30-ER32 Collet 5mm", enabled: true, diameter: 5, cuttingLength: 22, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 6, stepOverPercent: 30, spindleSpeed: 18000, feedRate: 9000, plungeRate: 9000 },
    createFlat6mmT6Slot(),
    { toolNumber: 7, toolId: "TL-07-SPARE", name: "Spare ATC Slot 7", kind: "router", toolShape: "unknown", holderInfo: "Empty (Hinge Ø35mm moved to T15)", enabled: false, diameter: 0, maxStepDown: 0, stepOverPercent: 30, spindleSpeed: 0, feedRate: 0, plungeRate: 0 },
    { toolNumber: 8, toolId: "TL-08-DRILL5", name: "T8 Brad-Point Drill Ø5mm", kind: "drill", toolShape: "drill", holderInfo: "ISO30-ER32 Collet 5mm", enabled: true, diameter: 5, cuttingLength: 35, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 15, stepOverPercent: 100, spindleSpeed: 6000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 9, toolId: "TL-09-GROOVE8", name: "T9 Grooving Cutter Ø8mm", kind: "router", toolShape: "grooving-cutter", holderInfo: "ISO30-ER32 Collet 8mm", enabled: true, diameter: 8, cuttingLength: 25, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 8, stepOverPercent: 30, spindleSpeed: 18000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 10, toolId: "TL-10-DRILL10", name: "T10 Dowel/Clamp Drill Ø10mm", kind: "drill", toolShape: "drill", holderInfo: "ISO30-ER32 Collet 10mm", enabled: true, diameter: 10, cuttingLength: 40, overallLength: 75, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 18, stepOverPercent: 100, spindleSpeed: 5000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 11, toolId: "TL-11-VBIT32", name: "T11 V-Bit 90° Ø32mm", kind: "router", toolShape: "v-bit", holderInfo: "ISO30-ER32 Collet 12mm", enabled: true, diameter: 32, cuttingLength: 16, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 4, stepOverPercent: 25, spindleSpeed: 16000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 12, toolId: "TL-12-SHAKER19", name: "T12 Pocket Clear Ø19.05mm", kind: "router", toolShape: "end-mill", holderInfo: "ISO30-ER32 Collet 12.7mm", enabled: true, diameter: 19.05, cuttingLength: 30, overallLength: 75, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 8, stepOverPercent: 30, spindleSpeed: 16000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 13, toolId: "TL-13-V90-40", name: "T13 V90 40mm (90° V-Bit)", kind: "router", toolShape: "v-bit", holderInfo: "ISO30-ER32 Collet 12mm", enabled: true, diameter: 40, includedAngleDeg: 90, cuttingLength: 20, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 7.5, stepOverPercent: 25, spindleSpeed: 15000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 14, toolId: "TL-14-DOWN6", name: "T14 Downcut Ø6mm", kind: "router", toolShape: "downcut", holderInfo: "ISO30-ER32 Collet 6mm", enabled: true, diameter: 6, cuttingLength: 24, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 8, stepOverPercent: 30, spindleSpeed: 18000, feedRate: 12000, plungeRate: 9000 },
    createHinge35mmT15Slot(),
    { toolNumber: 16, toolId: "TL-16-GROOVE57", name: "T16 Back Groove Ø5.7mm", kind: "router", toolShape: "grooving-cutter", holderInfo: "ISO30-ER32 Collet 6mm", enabled: true, diameter: 5.7, cuttingLength: 22, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 7, stepOverPercent: 30, spindleSpeed: 16000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 17, toolId: "TL-17-DRILL8", name: "T17 Dowel Drill Ø8mm", kind: "drill", toolShape: "drill", holderInfo: "ISO30-ER32 Collet 8mm", enabled: true, diameter: 8, cuttingLength: 35, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 16, stepOverPercent: 100, spindleSpeed: 5500, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 18, toolId: "TL-18-ROUND9", name: "T18 Roundover Ø9.525mm", kind: "router", toolShape: "roundover", holderInfo: "ISO30-ER32 Collet 9.5mm", enabled: true, diameter: 9.525, cuttingLength: 18, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 5, stepOverPercent: 30, spindleSpeed: 15000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 19, toolId: "TL-19-SURF38", name: "T19 Surfacing Mill Ø38mm", kind: "router", toolShape: "hand", holderInfo: "ISO30-ER32 Collet 12mm", enabled: true, diameter: 38, cuttingLength: 14, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 2, stepOverPercent: 30, spindleSpeed: 15000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 20, toolId: "TL-20-COMP10", name: "T20 Compression Ø10mm", kind: "router", toolShape: "compression", holderInfo: "ISO30-ER32 Collet 10mm", enabled: true, diameter: 10, cuttingLength: 35, overallLength: 85, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 11, stepOverPercent: 30, spindleSpeed: 18000, feedRate: 9000, plungeRate: 9000 },
  ];
}

/**
 * Machine 0 (Verified K4 Reference preset): Syntec E60 ATC - Verified Reference.
 * Uses confirmed controller behavior from K4.TXT (X0 Y3060 park, Z100 safe Z, G54,
 * bottom-referenced Z, modal 4-decimal output, T4 @ S15000 F3600 / Plunge F4500).
 * Unverified physical specs (max bed limits, ATC magazine size, multi-tool change hardware)
 * are explicitly flagged for operator configuration.
 */
export function createSyntecE60VerifiedPreset(id = SYNTEC_E60_VERIFIED_MACHINE_ID): MachineToolProfile {
  const allMat: PartMaterial[] = ["plywood", "mdf", "back"];
  const tools: MachineToolSlot[] = [
    { toolNumber: 1, toolId: "SYN-T1-COMP6", name: "T1 - 6 mm Compression Cutter", kind: "router", toolShape: "compression", holderInfo: "Configurable ATC Holder #1", enabled: true, diameter: 6, cuttingLength: 24, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 9, stepOverPercent: 30, spindleSpeed: 15000, feedRate: 12000, plungeRate: 9000 },
    { toolNumber: 2, toolId: "SYN-T2-COMP8", name: "T2 - 8 mm Compression Cutter", kind: "router", toolShape: "compression", holderInfo: "Configurable ATC Holder #2", enabled: true, diameter: 8, cuttingLength: 32, overallLength: 80, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 10, stepOverPercent: 30, spindleSpeed: 15000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 3, toolId: "SYN-T3-DRILL5", name: "T3 - 5 mm Drill Bit", kind: "drill", toolShape: "drill", holderInfo: "Configurable ATC Holder #3", enabled: true, diameter: 5, cuttingLength: 35, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 15, stepOverPercent: 100, spindleSpeed: 6000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 4, toolId: "SYN-T4-SLOT4", name: "T4 End Mill Ø4mm", kind: "router", toolShape: "end-mill", holderInfo: "Confirmed K4 Tool T4 (Collet ER32)", enabled: true, diameter: 4, cuttingLength: 22, overallLength: 60, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 9.5, stepOverPercent: 30, spindleSpeed: 15000, feedRate: DEFAULT_4MM_FEED_RATE, plungeRate: MIN_CNC_PLUNGE_RATE, sourceDescription: "Verified against K4.TXT reference: S15000, F3600 cut, F4500 plunge, Z9.5000 / Z0.0000" },
    { toolNumber: 5, toolId: "SYN-T5-HINGE35", name: "T5 - 35 mm Hinge Boring Tool", kind: "drill", toolShape: "hinge-boring", holderInfo: "Configurable ATC Holder #5", enabled: true, diameter: 35, cuttingLength: 20, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 15, stepOverPercent: 100, spindleSpeed: 4500, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 6, toolId: "SYN-T6-GROOVE6", name: "T6 End Mill Ø6mm", kind: "router", toolShape: "end-mill", holderInfo: "Configurable ATC Holder #6", enabled: true, diameter: 6, cuttingLength: 22, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 6, stepOverPercent: 30, spindleSpeed: 15000, feedRate: 12000, plungeRate: 9000 },
    { toolNumber: 7, toolId: "SYN-T7-DRILL8", name: "T7 - 8 mm Drill Bit", kind: "drill", toolShape: "drill", holderInfo: "Configurable ATC Holder #7", enabled: true, diameter: 8, cuttingLength: 35, overallLength: 70, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 16, stepOverPercent: 100, spindleSpeed: 5500, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 8, toolId: "SYN-T8-DRILL10", name: "T8 - 10 mm Clamp/Dowel Drill", kind: "drill", toolShape: "drill", holderInfo: "Configurable ATC Holder #8", enabled: false, diameter: 10, cuttingLength: 38, overallLength: 75, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 18, stepOverPercent: 100, spindleSpeed: 5000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 9, toolId: "SYN-T9-UP5", name: "T9 - 5 mm Groove Cutter", kind: "router", toolShape: "upcut", holderInfo: "Configurable ATC Holder #9", enabled: true, diameter: 5, cuttingLength: 22, overallLength: 65, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 6, stepOverPercent: 30, spindleSpeed: 15000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 10, toolId: "SYN-T10-EM12", name: "T10 - 12.7 mm Pocket Mill", kind: "router", toolShape: "end-mill", holderInfo: "Configurable ATC Holder #10", enabled: false, diameter: 12.7, cuttingLength: 32, overallLength: 80, rotationDir: "CW", compatibleMaterials: allMat, maxStepDown: 10, stepOverPercent: 30, spindleSpeed: 15000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 11, toolId: "SYN-T11-VBIT", name: "T11 - 90° V-Bit Engraver", kind: "router", toolShape: "v-bit", holderInfo: "Configurable ATC Holder #11", enabled: false, diameter: 22, cuttingLength: 14, overallLength: 65, rotationDir: "CW", compatibleMaterials: ["mdf", "plywood"], maxStepDown: 4, stepOverPercent: 25, spindleSpeed: 15000, feedRate: 9000, plungeRate: 9000 },
    { toolNumber: 12, toolId: "SYN-T12-SPARE", name: "Spare ATC Slot 12", kind: "router", toolShape: "unknown", holderInfo: "Empty", enabled: false, diameter: 0, maxStepDown: 0, stepOverPercent: 30, spindleSpeed: 0, feedRate: 0, plungeRate: 0 },
    { toolNumber: 13, toolId: "SYN-T13-V90-40", name: "T13 - V90 40mm (90° V-Bit)", kind: "router", toolShape: "v-bit", holderInfo: "ISO30-ER32 Collet 12mm (Miter 45°)", enabled: true, diameter: 40, includedAngleDeg: 90, cuttingLength: 20, overallLength: 70, rotationDir: "CW", compatibleMaterials: ["mdf", "plywood"], maxStepDown: 7.5, stepOverPercent: 25, spindleSpeed: 15000, feedRate: 9000, plungeRate: 9000 },
  ];
  const t4 = tools.find((t) => t.toolNumber === 4)!;
  return {
    id,
    name: "Syntec E60 ATC - Verified Reference",
    manufacturer: "Syntec",
    controllerModel: "Syntec E60 (Syntec-MM-Arcs-ATC *.TXT)",
    machineCategory: "nesting",
    axisConfig: "3-Axis XYZ · ATC (Configurable Magazine)",
    workAreaX: 2440,
    workAreaY: 3060,
    workAreaZ: 160,
    maxSpindleRpm: 24000,
    toolChangerSlots: 13,
    homeX: 0,
    homeY: 3060,
    parkZ: 100,
    defaultSafeZ: 100,
    defaultWorkOffset: "G54",
    verificationMap: {
      controllerFormat: "confirmed",
      toolChangeParkCoords: "confirmed",
      spindleRpm: "confirmed",
      safeZHeight: "confirmed",
      multiToolSequence: "configured",
      workAreaTravel: "unverified",
      toolChangerSlots: "unverified",
    },
    machineNotes:
      "Confirmed via K4.TXT: G90 G80 G54, T4 + G43 H4, G0 X0.0000 Y3060.0000 M3 S15000, bottom-referenced Z (Z100.0000 safe/park, Z9.5000 & Z0.0000 cutting), 4-decimal modal X/Y/Z/I/J, CRLF .TXT, M5/M30 end. Configured-only (unverified on hardware): multi-tool G0 Z100 / M5 / G49 / T[T] / G43 H[T] / M3 [S] sequence. Unverified physical limits: table travel, magazine slots, max RPM, vacuum M-codes.",
    postDialectId: "syntec-e60-atc",
    customConfigured: true,
    controller: "syntec-atc",
    toolLibraryId: CUSTOM_CNC_TOOL_LIBRARY_ID,
    operationToolingId: ATC_OPERATION_TOOLING_RULES_ID,
    spindleSpeed: t4.spindleSpeed,
    spindleSpeedConfigured: true,
    toolDiameter: t4.diameter,
    maxStepDown: t4.maxStepDown,
    feedRate: t4.feedRate,
    plungeRate: t4.plungeRate,
    rapidRate: 15000,
    tools,
    activeCutToolNumber: 4,
    activeDrillToolNumber: 3,
    supportedOperations: [
      "profile", "pocket", "drill-through", "drill-blind", "drill-hinge",
      "drill-shelf", "groove", "rabbet", "cutout", "engrave",
    ],
  };
}

/**
 * Machine 1 (Ready-to-run preset): Syntec E60 ATC with 12-Tool Automatic Tool Changer.
 */
export function createSyntecE60AtcPreset(id = SYNTEC_E60_ATC_MACHINE_ID): MachineToolProfile {
  const tools = buildFullCabinet12ToolRack();
  const primaryCut = tools.find((t) => t.toolNumber === 4)!;
  return {
    id,
    name: "Syntec E60 ATC (12-Tool)",
    manufacturer: "Syntec",
    controllerModel: "Syntec E60",
    machineCategory: "nesting",
    axisConfig: "3-Axis XYZ · 12-Slot Linear ATC",
    workAreaX: 2440,
    workAreaY: 1220,
    workAreaZ: 160,
    maxSpindleRpm: 24000,
    toolChangerSlots: 12,
    homeX: 0,
    homeY: 3000,
    parkZ: 100,
    defaultSafeZ: 70,
    defaultWorkOffset: "G54",
    verificationMap: {
      controllerFormat: "confirmed",
      toolChangeParkCoords: "configured",
      spindleRpm: "confirmed",
      safeZHeight: "configured",
      multiToolSequence: "configured",
      workAreaTravel: "unverified",
      toolChangerSlots: "unverified",
    },
    postDialectId: "syntec-e60-atc",
    customConfigured: true,
    controller: "syntec-atc",
    toolLibraryId: CUSTOM_CNC_TOOL_LIBRARY_ID,
    operationToolingId: ATC_OPERATION_TOOLING_RULES_ID,
    spindleSpeed: primaryCut.spindleSpeed,
    spindleSpeedConfigured: true,
    toolDiameter: primaryCut.diameter,
    maxStepDown: primaryCut.maxStepDown,
    feedRate: primaryCut.feedRate,
    plungeRate: primaryCut.plungeRate,
    rapidRate: 15000,
    tools,
    activeCutToolNumber: 4,
    activeDrillToolNumber: 8,
    supportedOperations: [
      "profile", "pocket", "drill-through", "drill-blind", "drill-hinge",
      "drill-shelf", "groove", "rabbet", "cutout", "engrave",
    ],
  };
}

/**
 * Machine 2 (Ready-to-run preset): 12-Tool ATC CNC + Extension Drill Set Unit (Boring Block).
 */
export function createAtcWithDrillUnitPreset(id = ATC_DRILL_UNIT_MACHINE_ID): MachineToolProfile {
  const tools = buildFullCabinet12ToolRack();
  const primaryCut = tools.find((t) => t.toolNumber === 2)!;
  return {
    id,
    name: "12-Tool ATC + Extension Drill Unit",
    manufacturer: "Syntec / Point-to-Point",
    controllerModel: "Syntec E60 + Boring Block",
    machineCategory: "point-to-point",
    axisConfig: "3-Axis XYZ + 12-Tool ATC + 15-Spindle Boring Block (9V/6H)",
    workAreaX: 2440,
    workAreaY: 1220,
    workAreaZ: 160,
    maxSpindleRpm: 24000,
    toolChangerSlots: 12,
    homeX: 0,
    homeY: 3000,
    parkZ: 100,
    defaultSafeZ: 70,
    defaultWorkOffset: "G54",
    verificationMap: {
      controllerFormat: "confirmed",
      toolChangeParkCoords: "configured",
      spindleRpm: "confirmed",
      safeZHeight: "configured",
      multiToolSequence: "configured",
      workAreaTravel: "unverified",
      toolChangerSlots: "unverified",
    },
    extensionDrillUnit: createDefaultExtensionDrillUnit(),
    postDialectId: "syntec-e60-atc",
    customConfigured: true,
    controller: "syntec-atc",
    toolLibraryId: CUSTOM_CNC_TOOL_LIBRARY_ID,
    operationToolingId: ATC_OPERATION_TOOLING_RULES_ID,
    spindleSpeed: primaryCut.spindleSpeed,
    spindleSpeedConfigured: true,
    toolDiameter: primaryCut.diameter,
    maxStepDown: primaryCut.maxStepDown,
    feedRate: primaryCut.feedRate,
    plungeRate: primaryCut.plungeRate,
    rapidRate: 18000,
    tools,
    activeCutToolNumber: 4,
    activeDrillToolNumber: 8,
    supportedOperations: [
      "profile", "pocket", "drill-through", "drill-blind", "drill-hinge",
      "drill-shelf", "drill-edge", "groove", "rabbet", "cutout", "engrave",
    ],
  };
}

/**
 * Shared Syntec E60 ATC profile for عزات ابو رياش (12-Tool ATC magazine, T4 = 4mm main cut & hole bit).
 */
export function createIzzat12ToolPreset(id = IZZAT_MACHINE_PROFILE_ID): MachineToolProfile {
  const baseRack = buildFullCabinet12ToolRack();
  const t6 = baseRack.find((t) => t.toolNumber === 6);
  const tools = baseRack.map((t) => {
    if (t.toolNumber === IZZAT_T1_BACK3_TOOL_NUMBER) return createIzzatT1Back3mmSlot();
    if (t.toolNumber === IZZAT_T5_DRILL_TOOL_NUMBER) return createIzzatT5DrillSlot(t6);
    return t;
  });
  const primaryCut = tools.find((t) => t.toolNumber === 4)!;
  return {
    id,
    name: "Syntec ATC · عزات (12-Tool)",
    manufacturer: "Syntec",
    controllerModel: "Syntec E60 (Syntec-MM-Arcs-ATC *.TXT)",
    machineCategory: "nesting",
    axisConfig: "3-Axis XYZ · 12-Tool Linear ATC",
    workAreaX: 1220,
    workAreaY: 3050,
    workAreaZ: 160,
    maxSpindleRpm: 24000,
    toolChangerSlots: 12,
    homeX: 0,
    homeY: 3050,
    parkZ: 120,
    defaultSafeZ: 70,
    defaultWorkOffset: "G54",
    verificationMap: {
      controllerFormat: "confirmed",
      toolChangeParkCoords: "confirmed",
      spindleRpm: "confirmed",
      safeZHeight: "confirmed",
      multiToolSequence: "confirmed",
      workAreaTravel: "configured",
      toolChangerSlots: "confirmed",
    },
    machineNotes:
      "عزات ابو رياش shared Syntec controller · 1220×3050 mm bed · 12-Tool ATC · Locked Bottom Z0 (Z0.0000 final cut) · Safe Z70 / Park Z120 / Home X0 Y3050 · Sequence: T13 miter (if any) → T5 Ø4.9mm drill (F6000/F9000) → T15/T7 Ø35mm hinge (if any) → on Ø6mm cut sheet: T4 (holes/grooves) → T6 (Ø6 holes/slots/all profiles); on Ø4mm cut sheet: T6 (Ø6 holes/wide slots) → T4 (holes/grooves/all profiles).",
    postDialectId: "syntec-e60-atc",
    customConfigured: true,
    controller: "syntec-atc",
    toolLibraryId: CUSTOM_CNC_TOOL_LIBRARY_ID,
    spindleSpeed: primaryCut.spindleSpeed,
    spindleSpeedConfigured: true,
    toolDiameter: primaryCut.diameter,
    maxStepDown: primaryCut.maxStepDown,
    feedRate: primaryCut.feedRate,
    plungeRate: primaryCut.plungeRate,
    rapidRate: 15000,
    tools,
    activeCutToolNumber: 4,
    activeDrillToolNumber: 0,
    supportedOperations: [
      "profile", "pocket", "drill-through", "drill-blind", "drill-hinge",
      "drill-shelf", "groove", "rabbet", "cutout", "engrave",
    ],
  };
}

export const QARNAWI_FINGER_BIT_IMAGE_URL = "/assets/aistudio/image_a60397e0.png";

/**
 * Exact ATC tool rack for محمد القرناوي (20-Tool magazine):
 *  T1  = Ø3mm End Mill
 *  T2  = Ø12.7mm Clearance End Mill
 *  T4  = Ø4mm End Mill (default main cutter & Ø4mm hole bit)
 *  T6  = Ø6mm End Mill
 *  T11 = V90 Ø32mm (90° V-Bit)
 *  T12 = HAND Ø31.75mm Double-Curve Finger Bit (13/16" height, R 3/16" nose, 1/2" shank)
 *  T13 = V90 Ø38mm (90° V-Bit)
 *  T14 = Ø40mm Clearance End Mill
 */
export function buildQarnawi20ToolRack(): MachineToolSlot[] {
  const allMat: PartMaterial[] = ["plywood", "mdf", "back"];
  const mdfPly: PartMaterial[] = ["mdf", "plywood"];
  const overrides = new Map<number, MachineToolSlot>([
    [
      1,
      {
        toolNumber: 1,
        toolId: "TL-01-EM3",
        name: "T1 End Mill Ø3mm",
        kind: "router",
        toolShape: "end-mill",
        holderInfo: "ISO30-ER32 Collet 3mm (محمد)",
        enabled: true,
        diameter: 3,
        cuttingLength: 18,
        overallLength: 60,
        rotationDir: "CW",
        compatibleMaterials: allMat,
        maxStepDown: 6,
        stepOverPercent: 30,
        spindleSpeed: 15000,
        feedRate: 6000,
        plungeRate: MIN_CNC_PLUNGE_RATE,
      },
    ],
    [
      2,
      {
        toolNumber: 2,
        toolId: "TL-02-CLEAR127",
        name: "T2 Clearance End Mill Ø12.7mm",
        kind: "router",
        toolShape: "end-mill",
        holderInfo: "ISO30-ER32 Collet 12.7mm (1/2\" Clearance)",
        enabled: true,
        diameter: 12.7,
        cuttingLength: 35,
        overallLength: 85,
        rotationDir: "CW",
        compatibleMaterials: allMat,
        maxStepDown: 10,
        stepOverPercent: 40,
        spindleSpeed: 16000,
        feedRate: 9000,
        plungeRate: MIN_CNC_PLUNGE_RATE,
      },
    ],
    [
      4,
      {
        toolNumber: 4,
        toolId: "TL-04-SLOT4",
        name: "T4 End Mill Ø4mm",
        kind: "router",
        toolShape: "end-mill",
        holderInfo: "ISO30-ER32 Collet 4mm (محمد Main Cut)",
        enabled: true,
        diameter: 4,
        cuttingLength: 24,
        overallLength: 60,
        rotationDir: "CW",
        compatibleMaterials: allMat,
        maxStepDown: 8.25,
        stepOverPercent: 30,
        spindleSpeed: 15000,
        feedRate: DEFAULT_4MM_FEED_RATE,
        plungeRate: MIN_CNC_PLUNGE_RATE,
      },
    ],
    [
      6,
      {
        ...createFlat6mmT6Slot(),
        feedRate: QARNAWI_T6_FEED_RATE,
      },
    ],
    [
      11,
      {
        toolNumber: 11,
        toolId: "TL-11-VBIT32",
        name: "T11 V90 32mm (90° V-Bit)",
        kind: "router",
        toolShape: "v-bit",
        holderInfo: "ISO30-ER32 Collet 12mm (V90)",
        enabled: true,
        diameter: 32,
        includedAngleDeg: 90,
        cuttingLength: 16,
        overallLength: 65,
        rotationDir: "CW",
        compatibleMaterials: mdfPly,
        maxStepDown: 7.5,
        stepOverPercent: 25,
        spindleSpeed: 16000,
        feedRate: 9000,
        plungeRate: MIN_CNC_PLUNGE_RATE,
      },
    ],
    [
      12,
      {
        toolNumber: 12,
        toolId: "TL-12-HAND3175",
        name: "T12 Hand Double-Curve Finger Bit Ø31.75mm",
        kind: "router",
        toolShape: "hand",
        holderInfo: "ISO30-ER32 Collet 12.7mm (1/2\" Shank · R 3/16\" Double-Curve Finger Bit)",
        enabled: true,
        diameter: 31.75,
        cuttingLength: 20.6,
        overallLength: 68,
        rotationDir: "CW",
        compatibleMaterials: mdfPly,
        maxStepDown: 6,
        stepOverPercent: 30,
        spindleSpeed: 15000,
        feedRate: 9000,
        plungeRate: MIN_CNC_PLUNGE_RATE,
        imageUrl: QARNAWI_FINGER_BIT_IMAGE_URL,
        sourceDescription: "Double-curve finger-pull router bit (Ø31.75mm / 1-1/4\" cutter, 13/16\" / 20.6mm height, R 3/16\" / 4.76mm upper nose, 1/2\" / 12.7mm shank).",
      },
    ],
    [
      13,
      {
        toolNumber: 13,
        toolId: "TL-13-V90-38",
        name: "T13 V90 38mm (90° V-Bit)",
        kind: "router",
        toolShape: "v-bit",
        holderInfo: "ISO30-ER32 Collet 12mm (V90)",
        enabled: true,
        diameter: 38,
        includedAngleDeg: 90,
        cuttingLength: 19,
        overallLength: 70,
        rotationDir: "CW",
        compatibleMaterials: mdfPly,
        maxStepDown: 7.5,
        stepOverPercent: 25,
        spindleSpeed: 15000,
        feedRate: 9000,
        plungeRate: MIN_CNC_PLUNGE_RATE,
      },
    ],
    [
      14,
      {
        toolNumber: 14,
        toolId: "TL-14-CLEAR40",
        name: "T14 Clearance End Mill Ø40mm",
        kind: "router",
        toolShape: "end-mill",
        holderInfo: "ISO30-ER32 Collet 12.7mm (40mm Surfacing / Clearance)",
        enabled: true,
        diameter: 40,
        cuttingLength: 18,
        overallLength: 70,
        rotationDir: "CW",
        compatibleMaterials: allMat,
        maxStepDown: 3,
        stepOverPercent: 45,
        spindleSpeed: 15000,
        feedRate: 9000,
        plungeRate: MIN_CNC_PLUNGE_RATE,
      },
    ],
  ]);

  return buildFullCabinet20ToolRack().map((t) => overrides.get(t.toolNumber) ?? t);
}

/**
 * Shared Syntec E60 ATC profile for محمد القرناوي (20-Tool ATC magazine, T4 = 4mm main cut & hole bit).
 */
export function createQarnawi20ToolPreset(id = QARNAWI_MACHINE_PROFILE_ID): MachineToolProfile {
  const tools = buildQarnawi20ToolRack();
  const primaryCut = tools.find((t) => t.toolNumber === 4)!;
  return {
    id,
    name: "Syntec ATC · محمد (20-Tool)",
    manufacturer: "Syntec",
    controllerModel: "Syntec E60 (Syntec-MM-Arcs-ATC *.TXT)",
    machineCategory: "nesting",
    axisConfig: "3-Axis XYZ · 20-Tool Linear ATC",
    workAreaX: 1220,
    workAreaY: 3050,
    workAreaZ: 160,
    maxSpindleRpm: 24000,
    toolChangerSlots: 20,
    homeX: 0,
    homeY: 3050,
    parkZ: 120,
    defaultSafeZ: 70,
    defaultWorkOffset: "G54",
    verificationMap: {
      controllerFormat: "confirmed",
      toolChangeParkCoords: "confirmed",
      spindleRpm: "confirmed",
      safeZHeight: "confirmed",
      multiToolSequence: "configured",
      workAreaTravel: "configured",
      toolChangerSlots: "confirmed",
    },
    machineNotes:
      "محمد القرناوي shared Syntec controller · 1220×3050 mm bed · 20-Tool ATC · Locked Bottom Z0 (Z0.0000 final cut) · Safe Z25 / Park Z120 / Home X0 Y3050 · T1=3mm EM, T2=12.7mm Clearance EM, T4=4mm EM (default), T6=6mm EM, T11=V90 32mm, T12=Hand Double-Curve Finger Bit 31.75mm, T13=V90 38mm, T14=40mm Clearance EM.",
    qarnawiRack2026MigratedV1: true,
    postDialectId: "syntec-e60-atc",
    customConfigured: true,
    controller: "syntec-atc",
    toolLibraryId: CUSTOM_CNC_TOOL_LIBRARY_ID,
    spindleSpeed: primaryCut.spindleSpeed,
    spindleSpeedConfigured: true,
    toolDiameter: primaryCut.diameter,
    maxStepDown: primaryCut.maxStepDown,
    feedRate: primaryCut.feedRate,
    plungeRate: primaryCut.plungeRate,
    rapidRate: 15000,
    tools,
    extensionDrillUnit: {
      ...createDefaultExtensionDrillUnit(),
      enabled: false,
      unitName: "9-Spindle Drill Unit (Auto-PLC)",
      drillToolCode: "T21",
      dustHose: createDefaultDustHoseConfig(),
    },
    activeCutToolNumber: 4,
    activeDrillToolNumber: 0,
    supportedOperations: [
      "profile", "pocket", "drill-through", "drill-blind", "drill-hinge",
      "drill-shelf", "groove", "rabbet", "cutout", "engrave",
    ],
  };
}

export const BUILTIN_MACHINE_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  subtitle: string;
  factory: () => MachineToolProfile;
}> = [
  {
    id: IZZAT_MACHINE_PROFILE_ID,
    label: "Syntec ATC · عزات (12-Tool)",
    subtitle: "1220×3050 mm Bed · 12-Slot ATC · T4 (4mm) · Safe Z70 · Park Z120 · Bottom Z0",
    factory: () => createIzzat12ToolPreset(IZZAT_MACHINE_PROFILE_ID),
  },
  {
    id: QARNAWI_MACHINE_PROFILE_ID,
    label: "Syntec ATC · محمد (20-Tool)",
    subtitle: "1220×3050 mm Bed · 20-Slot ATC · T4 (4mm) · T12 Finger 31.75mm · T13 V90 38mm · Bottom Z0",
    factory: () => createQarnawi20ToolPreset(QARNAWI_MACHINE_PROFILE_ID),
  },
  {
    id: SYNTEC_E60_VERIFIED_MACHINE_ID,
    label: "Syntec E60 ATC - Verified Reference",
    subtitle: "Grounded in K4.TXT + Syntec-MM-Arcs-ATC (*.TXT) · X0 Y3060 Park · Z100 Safe",
    factory: () => createSyntecE60VerifiedPreset(SYNTEC_E60_VERIFIED_MACHINE_ID),
  },
  {
    id: SYNTEC_E60_ATC_MACHINE_ID,
    label: "Syntec E60 ATC (12-Tool)",
    subtitle: "2440×1220mm Nesting & Routing · Syntec E60 · 12-Slot ATC",
    factory: () => createSyntecE60AtcPreset(SYNTEC_E60_ATC_MACHINE_ID),
  },
  {
    id: ATC_DRILL_UNIT_MACHINE_ID,
    label: "12-Tool ATC + Extension Drill Unit",
    subtitle: "Point-to-Point & Nesting · 12-Slot ATC + 9V/6H Multi-Spindle Boring Block",
    factory: () => createAtcWithDrillUnitPreset(ATC_DRILL_UNIT_MACHINE_ID),
  },
];

export interface AtcPlannedSequenceStep {
  sequenceIndex: number;
  toolNumber: number;
  toolName: string;
  holderInfo: string;
  spindleRpm: number;
  operations: CncOperationSpec[];
  operationTypes: CncOperationType[];
  stage: "boring" | "grooving" | "internal" | "profile";
  requiresToolChangeCommand: boolean;
  verificationStatus: "confirmed-single-tool" | "configured-unverified";
}

export interface AtcOptimizationPlan {
  orderedOperations: CncOperationSpec[];
  steps: AtcPlannedSequenceStep[];
  toolChangeCount: number;
  unoptimizedToolChangeCount: number;
  savedToolChanges: number;
  uniqueToolNumbers: number[];
}

const OP_STAGE_RANK: Record<CncOperationType, { rank: number; stage: AtcPlannedSequenceStep["stage"] }> = {
  "drill-through": { rank: 0, stage: "boring" },
  "drill-blind": { rank: 0, stage: "boring" },
  "drill-shelf": { rank: 0, stage: "boring" },
  "drill-hinge": { rank: 0, stage: "boring" },
  "drill-edge": { rank: 0, stage: "boring" },
  engrave: { rank: 1, stage: "grooving" },
  groove: { rank: 1, stage: "grooving" },
  rabbet: { rank: 1, stage: "grooving" },
  pocket: { rank: 2, stage: "internal" },
  cutout: { rank: 2, stage: "internal" },
  profile: { rank: 3, stage: "profile" },
};

/**
 * Selects the best enabled ATC tool from the active magazine for a cabinet operation type.
 */
export function recommendAtcToolForOperation(
  opType: CncOperationType,
  targetDiameterMm: number,
  profile: MachineToolProfile,
): MachineToolSlot | undefined {
  const enabled = profile.tools.filter((t) => t.enabled);
  if (opType === "drill-hinge") {
    return (
      findEnabled35mmHingeBoringTool(profile) ??
      enabled.find((t) => t.kind === "router" && t.diameter <= 10)
    );
  }
  if (opType === "drill-shelf" || opType === "drill-blind" || opType === "drill-through" || opType === "drill-edge") {
    return (
      enabled.find((t) => t.kind === "drill" && Math.abs(t.diameter - targetDiameterMm) <= 0.25) ??
      enabled.find((t) => t.kind === "router" && t.diameter > 0 && t.diameter <= targetDiameterMm)
    );
  }
  if (opType === "groove" || opType === "rabbet") {
    return (
      enabled.find((t) => (t.toolShape === "grooving-cutter" || t.toolShape === "end-mill") && t.diameter <= targetDiameterMm + 0.1 && Math.abs(t.diameter - targetDiameterMm) <= 0.1) ??
      enabled.find((t) => t.toolShape === "grooving-cutter" && t.diameter <= targetDiameterMm + 0.1) ??
      enabled.find((t) => t.toolNumber === 6 && t.kind === "router" && t.diameter > 0 && t.diameter <= targetDiameterMm + 0.1) ??
      enabled.find((t) => t.toolShape === "end-mill" && t.diameter > 0 && t.diameter <= targetDiameterMm + 0.1) ??
      enabled.find((t) => t.kind === "router" && t.diameter > 0 && t.diameter <= targetDiameterMm + 0.1)
    );
  }
  if (opType === "engrave") {
    return enabled.find((t) => t.toolShape === "v-bit") ?? enabled.find((t) => t.kind === "router" && t.diameter <= 6);
  }
  if (opType === "profile" || opType === "cutout" || opType === "pocket") {
    return (
      enabled.find((t) => t.toolNumber === profile.activeCutToolNumber && t.kind === "router") ??
      enabled.find((t) => t.toolShape === "end-mill" || t.toolShape === "compression" || t.toolShape === "slot-drill" || t.kind === "router")
    );
  }
  return enabled[0];
}

/**
 * Safely groups enabled operations by tool within each safety stage
 * (boring/drilling -> grooving -> pockets/cutouts -> outside perimeter profiles last)
 * to eliminate unnecessary ATC tool changes while keeping part hold-down safe.
 */
export function optimizeAtcOperationSequence(
  operations: CncOperationSpec[],
  profile: MachineToolProfile | undefined,
): AtcOptimizationPlan {
  const active = operations.filter((o) => o.enabled);
  if (!active.length) {
    return {
      orderedOperations: [],
      steps: [],
      toolChangeCount: 0,
      unoptimizedToolChangeCount: 0,
      savedToolChanges: 0,
      uniqueToolNumbers: [],
    };
  }

  let unoptimizedToolChangeCount = 0;
  for (let i = 1; i < active.length; i++) {
    if (active[i].toolNumber !== active[i - 1].toolNumber) {
      unoptimizedToolChangeCount += 1;
    }
  }

  // Group into safe machining stages so profiles NEVER run before internal bores/grooves.
  // On Izzat profiles, enforce strict single-pass tool order:
  // T13 miter -> T5 (Ø4.9) -> T15/T7 (Ø35) -> [T4 -> T6 on Ø6 cut | T6 -> T4 on Ø4 cut].
  if (isIzzatProfile(profile)) {
    const activeCutNum = profile!.activeCutToolNumber;
    const isMiterOp = (op: CncOperationSpec) => /miter|bevel/i.test(op.label);
    const orderedOperations = [...active].sort((a, b) => {
      const pDiff =
        izzatToolPhaseRank(profile, a.toolNumber, activeCutNum, isMiterOp(a)) -
        izzatToolPhaseRank(profile, b.toolNumber, activeCutNum, isMiterOp(b));
      if (pDiff !== 0) return pDiff;
      if (a.toolNumber !== b.toolNumber) return a.toolNumber - b.toolNumber;
      const rDiff = (OP_STAGE_RANK[a.type]?.rank ?? 2) - (OP_STAGE_RANK[b.type]?.rank ?? 2);
      if (rDiff !== 0) return rDiff;
      return 0;
    });
    const steps: AtcPlannedSequenceStep[] = [];
    for (const op of orderedOperations) {
      const prev = steps.at(-1);
      if (prev && prev.toolNumber === op.toolNumber) {
        prev.operations.push(op);
        if (!prev.operationTypes.includes(op.type)) prev.operationTypes.push(op.type);
        continue;
      }
      const toolSlot = profile?.tools.find((t) => t.toolNumber === op.toolNumber);
      const stepIndex = steps.length;
      steps.push({
        sequenceIndex: stepIndex + 1,
        toolNumber: op.toolNumber,
        toolName: toolSlot?.name || `T${op.toolNumber}`,
        holderInfo: toolSlot?.holderInfo ?? "Standard ATC Holder",
        spindleRpm: op.spindleRpm || toolSlot?.spindleSpeed || profile?.spindleSpeed || 15000,
        operations: [op],
        operationTypes: [op.type],
        stage: OP_STAGE_RANK[op.type]?.stage ?? "internal",
        requiresToolChangeCommand: stepIndex > 0,
        verificationStatus: stepIndex === 0 && op.toolNumber === 4 ? "confirmed-single-tool" : "configured-unverified",
      });
    }
    const toolChangeCount = Math.max(0, steps.length - 1);
    return {
      orderedOperations,
      steps,
      toolChangeCount,
      unoptimizedToolChangeCount,
      savedToolChanges: Math.max(0, unoptimizedToolChangeCount - toolChangeCount),
      uniqueToolNumbers: [...new Set(steps.map((s) => s.toolNumber))],
    };
  }

  const stageBuckets = new Map<number, CncOperationSpec[]>();
  for (const op of active) {
    const rank = OP_STAGE_RANK[op.type]?.rank ?? 2;
    const arr = stageBuckets.get(rank) ?? [];
    arr.push(op);
    stageBuckets.set(rank, arr);
  }

  const orderedOperations: CncOperationSpec[] = [];
  let lastToolNumber: number | null = null;

  for (const rank of [0, 1, 2, 3]) {
    const bucket = stageBuckets.get(rank);
    if (!bucket?.length) continue;

    // Preserve natural part/order tool grouping; if lastToolNumber already appears in this stage, run it first to save an ATC cycle!
    const byTool = new Map<number, CncOperationSpec[]>();
    for (const op of bucket) {
      const list = byTool.get(op.toolNumber) ?? [];
      list.push(op);
      byTool.set(op.toolNumber, list);
    }
    const toolOrder = [...byTool.keys()];
    if (lastToolNumber != null && toolOrder.includes(lastToolNumber)) {
      toolOrder.sort((a, b) => (a === lastToolNumber ? -1 : b === lastToolNumber ? 1 : 0));
    }

    for (const tn of toolOrder) {
      const opsForTool = byTool.get(tn)!;
      orderedOperations.push(...opsForTool);
      lastToolNumber = tn;
    }
  }

  const steps: AtcPlannedSequenceStep[] = [];
  for (const op of orderedOperations) {
    const prev = steps.at(-1);
    if (prev && prev.toolNumber === op.toolNumber) {
      prev.operations.push(op);
      if (!prev.operationTypes.includes(op.type)) prev.operationTypes.push(op.type);
      continue;
    }
    const toolSlot = profile?.tools.find((t) => t.toolNumber === op.toolNumber);
    const stepIndex = steps.length;
    steps.push({
      sequenceIndex: stepIndex + 1,
      toolNumber: op.toolNumber,
      toolName: toolSlot?.name || `T${op.toolNumber}`,
      holderInfo: toolSlot?.holderInfo ?? "Standard ATC Holder",
      spindleRpm: op.spindleRpm || toolSlot?.spindleSpeed || profile?.spindleSpeed || 15000,
      operations: [op],
      operationTypes: [op.type],
      stage: OP_STAGE_RANK[op.type]?.stage ?? "internal",
      requiresToolChangeCommand: stepIndex > 0,
      verificationStatus: stepIndex === 0 && op.toolNumber === 4 ? "confirmed-single-tool" : "configured-unverified",
    });
  }

  const toolChangeCount = Math.max(0, steps.length - 1);
  return {
    orderedOperations,
    steps,
    toolChangeCount,
    unoptimizedToolChangeCount,
    savedToolChanges: Math.max(0, unoptimizedToolChangeCount - toolChangeCount),
    uniqueToolNumbers: [...new Set(steps.map((s) => s.toolNumber))],
  };
}

/** Shapes suitable for flat routing / slotting / hole boring via router spindle. */
export function isFlatRouterSlot(t: MachineToolSlot): boolean {
  return (
    t.enabled &&
    t.kind === "router" &&
    t.diameter > 0 &&
    t.toolShape !== "ball-nose" &&
    t.toolShape !== "v-bit" &&
    t.toolShape !== "roundover" &&
    t.toolShape !== "hand"
  );
}

/** Dynamically locate an enabled Ø3mm flat router slot (preferring T1 on Izzat/عزات for tight veneer backs). */
export function findEnabled3mmFlatRouter(profile: MachineToolProfile | undefined): MachineToolSlot | undefined {
  if (!profile) return undefined;
  const candidates = profile.tools.filter((t) => isFlatRouterSlot(t) && Math.abs(t.diameter - 3) <= 0.15);
  if (!candidates.length) return undefined;
  return (
    candidates.find((t) => t.toolNumber === 1) ??
    candidates.find((t) => t.toolShape === "end-mill" || t.toolShape === "slot-drill") ??
    candidates[0]
  );
}

/** Dynamically locate the enabled 4mm flat router slot (T4 on both Qarnawi/محمد and Izzat/عزات; falls back to legacy T2). */
export function findEnabled4mmFlatRouter(profile: MachineToolProfile | undefined): MachineToolSlot | undefined {
  if (!profile) return undefined;
  const candidates = profile.tools.filter((t) => isFlatRouterSlot(t) && Math.abs(t.diameter - 4) <= 0.1);
  if (!candidates.length) return undefined;
  if (profile.id === QARNAWI_MACHINE_PROFILE_ID) {
    const t4 = candidates.find((t) => t.toolNumber === 4);
    if (t4) return t4;
    const legacyT2 = candidates.find((t) => t.toolNumber === 2);
    if (legacyT2) return legacyT2;
  }
  if (profile.id === IZZAT_MACHINE_PROFILE_ID) {
    const t4 = candidates.find((t) => t.toolNumber === 4);
    if (t4) return t4;
  }
  const active = candidates.find((t) => t.toolNumber === profile.activeCutToolNumber);
  if (active) return active;
  return candidates.find((t) => t.toolShape === "end-mill" || t.toolShape === "slot-drill") ?? candidates[0];
}

/** Dynamically locate an enabled 6mm flat router/end-mill slot (preferring T6 when suitable). */
export function findEnabled6mmFlatRouter(profile: MachineToolProfile | undefined): MachineToolSlot | undefined {
  if (!profile) return undefined;
  const candidates = profile.tools.filter((t) => isFlatRouterSlot(t) && Math.abs(t.diameter - 6) <= 0.1);
  if (!candidates.length) return undefined;
  return (
    candidates.find((t) => t.toolNumber === 6) ??
    candidates.find((t) => t.toolShape === "end-mill" || t.toolShape === "grooving-cutter") ??
    candidates.find((t) => t.toolShape === "compression" || t.toolShape === "slot-drill") ??
    candidates[0]
  );
}

/** Dynamically locate the enabled Ø35mm hinge-cup boring bit (prefers T15, falls back to T7/T5 or any Ø35mm hinge-boring drill). */
export function findEnabled35mmHingeBoringTool(profile: MachineToolProfile | undefined): MachineToolSlot | undefined {
  if (!profile) return undefined;
  const enabled35 = profile.tools.filter(
    (t) => t.enabled && t.kind === "drill" && (t.toolShape === "hinge-boring" || Math.abs(t.diameter - 35) <= 1),
  );
  if (!enabled35.length) return undefined;
  return (
    enabled35.find((t) => t.toolNumber === ATC_HINGE_CUP_PREFERRED_TOOL_NUMBER) ??
    enabled35.find((t) => t.toolShape === "hinge-boring") ??
    enabled35[0]
  );
}

/**
 * Strict single-pass tool phase rank for Izzat (syntec-izzat-12):
 *  -1 : Miter V-bit (T13/T11) while parts are clamped solid
 *   0 : T5 (Ø4.9mm drill) shelf & drawer-slide holes
 *   1 : T15/T7 (Ø35mm hinge-boring drill)
 *   2 : Secondary bit based on sheet cut bit diameter:
 *         - Cut Ø6mm (T6) -> T4 (Ø4mm holes & grooves) first
 *         - Cut Ø4mm (T4) -> T6 (Ø6mm holes & wide slots/cutouts) first
 *         - Cut Ø3mm (T1) -> T6 (if any) first
 *   3 : Other auxiliary internal-only tools
 *   4 : Sheet's active cutting bit (all outer profiles last)
 */
export function izzatToolPhaseRank(
  profile: MachineToolProfile | undefined,
  toolNumber: number,
  activeCutNum: number,
  hasMiterOp = false,
): number {
  if (hasMiterOp) return -1;
  const slot = profile?.tools.find((t) => t.toolNumber === toolNumber);
  if (
    toolNumber === IZZAT_T5_DRILL_TOOL_NUMBER &&
    slot?.kind === "drill" &&
    Math.abs(slot.diameter - IZZAT_T5_DRILL_DIAMETER_MM) <= 0.15
  ) {
    return 0;
  }
  if (slot?.kind === "drill" && (slot.toolShape === "hinge-boring" || Math.abs(slot.diameter - 35) <= 1)) {
    return 1;
  }
  if (toolNumber === activeCutNum) {
    return 4;
  }
  const cutSlot = profile?.tools.find((t) => t.toolNumber === activeCutNum);
  const cutDia = cutSlot?.diameter ?? profile?.toolDiameter ?? 0;
  const t4 = findEnabled4mmFlatRouter(profile)?.toolNumber;
  const t6 = findEnabled6mmFlatRouter(profile)?.toolNumber;
  if (Math.abs(cutDia - 6) <= 0.1) {
    if (toolNumber === t4) return 2;
    return 3;
  }
  if (Math.abs(cutDia - 4) <= 0.1) {
    if (toolNumber === t6) return 2;
    return 3;
  }
  if (Math.abs(cutDia - 3) <= 0.15) {
    if (toolNumber === t6) return 2;
    return 3;
  }
  return 2;
}

/**
 * Unified automatic hole bit resolver:
 * - Hinge cup (Ø35mm) -> T15 (or enabled Ø35mm hinge-boring drill)
 * - Ø6mm holes (both عزات & محمد) -> enabled 6mm flat router (T6 straight drill)
 * - عزات shelf & drawer slide holes (≤ 5.15mm) -> enabled T5 Ø4.9mm drill (unless explicitly overridden to "t4")
 * - Other holes 4mm–10mm (incl. 4mm, 1mm rail mark, 8mm, 10mm) -> enabled 4mm flat router (T4 / T2)
 * - Holes > 10mm (non-hinge) -> enabled 6mm flat router
 */
export function resolveAutoHoleTool(
  profile: MachineToolProfile | undefined,
  holeDia: number,
  holeKind?: string,
  fallbackCutTool?: MachineToolSlot,
  izzatShelfDrawerChoice?: ShelfDrawerHoleToolChoice,
): MachineToolSlot | undefined {
  if (!profile) return fallbackCutTool;
  const t4 = findEnabled4mmFlatRouter(profile);
  const t6 = findEnabled6mmFlatRouter(profile);
  const t35 = findEnabled35mmHingeBoringTool(profile);
  if (holeKind === "hinge" || Math.abs(holeDia - 35) <= 1) {
    return t35 ?? t4 ?? fallbackCutTool;
  }
  if (Math.abs(holeDia - 6) <= 0.1 && t6) {
    return t6;
  }
  if (
    isIzzatProfile(profile) &&
    (holeKind === "shelf" || holeKind === "slide") &&
    holeDia >= 4.75 &&
    holeDia <= 5.15
  ) {
    const izzatT5 = resolveIzzatShelfDrawerHoleTool(profile, holeKind, izzatShelfDrawerChoice);
    if (izzatT5) return izzatT5;
  }
  if (holeDia <= 10.05) {
    return t4 ?? fallbackCutTool;
  }
  return t6 ?? t4 ?? fallbackCutTool;
}

/**
 * Unified automatic groove / linear slot bit resolver:
 * - Linear side slots (kind === "slot", any width incl. 18-18.5mm) -> enabled 6mm flat router
 * - Grooves <= 6mm (drawer 5.7mm, back-groove <= 6mm) -> enabled 4mm flat router
 * - Grooves > 6mm -> enabled 6mm flat router
 */
export function resolveAutoGrooveTool(
  profile: MachineToolProfile | undefined,
  grooveWidth: number,
  grooveKind?: string,
  fallbackCutTool?: MachineToolSlot,
): MachineToolSlot | undefined {
  if (!profile) return fallbackCutTool;
  const t4 = findEnabled4mmFlatRouter(profile);
  const t6 = findEnabled6mmFlatRouter(profile);
  if (grooveKind === "slot") {
    return (t6 && t6.diameter <= grooveWidth + 0.01 ? t6 : undefined) ??
      (fallbackCutTool && fallbackCutTool.diameter <= grooveWidth + 0.01 ? fallbackCutTool : undefined) ??
      t4 ??
      fallbackCutTool;
  }
  if (grooveWidth <= 6.05) {
    return t4 ??
      (fallbackCutTool && fallbackCutTool.diameter <= grooveWidth + 0.01 ? fallbackCutTool : undefined) ??
      fallbackCutTool;
  }
  return (t6 && t6.diameter <= grooveWidth + 0.01 ? t6 : undefined) ??
    (fallbackCutTool && fallbackCutTool.diameter <= grooveWidth + 0.01 ? fallbackCutTool : undefined) ??
    t4 ??
    fallbackCutTool;
}

/**
 * Unified automatic internal cutout bit resolver:
 * - Cutouts > 6mm -> enabled 6mm flat router (per 4/6/35 policy)
 * - Smaller cutouts -> enabled 4mm flat router if it fits
 */
export function resolveAutoCutoutTool(
  profile: MachineToolProfile | undefined,
  minSpanMm: number,
  fallbackCutTool?: MachineToolSlot,
): MachineToolSlot | undefined {
  if (!profile) return fallbackCutTool;
  const t4 = findEnabled4mmFlatRouter(profile);
  const t6 = findEnabled6mmFlatRouter(profile);
  if (minSpanMm > 6.05 && t6) return t6;
  if (t4 && minSpanMm > t4.diameter + 0.01) return t4;
  return fallbackCutTool ?? t6 ?? t4;
}

/** Find any enabled router or drill slot by tool number. */
export function findEnabledToolByNumber(
  profile: MachineToolProfile | undefined,
  toolNumber: number | undefined,
  allowDrill = false,
): MachineToolSlot | undefined {
  if (!profile || !toolNumber || toolNumber <= 0) return undefined;
  return profile.tools.find(
    (t) =>
      t.toolNumber === toolNumber &&
      t.enabled &&
      t.diameter > 0 &&
      (allowDrill ? t.kind === "router" || t.kind === "drill" : t.kind === "router" && t.toolShape !== "ball-nose"),
  );
}

/** Infer intended cut bit diameter (3mm, 4mm, or 6mm) from nesting partClearance gap (±0.05mm). */
export function resolveCutBitFromGap(partClearance: number | undefined): 3 | 4 | 6 | null {
  if (typeof partClearance !== "number" || !Number.isFinite(partClearance)) return null;
  if (partClearance >= 2.95 && partClearance < 3.95) return 3;
  if (Math.abs(partClearance - 4.01) <= 0.05) return 4;
  if (Math.abs(partClearance - 6.01) <= 0.05) return 6;
  if (partClearance >= 4 && partClearance < 5.96) return 4;
  if (partClearance >= 5.96 && partClearance < 7.5) return 6;
  return null;
}

export interface ResolvedJobTooling {
  mode: CutBitMode;
  gapMm: number;
  inferredDiameterMm: 3 | 4 | 6 | null;
  /** Diameter explicitly required by mode/gap/override (null when unrestricted). */
  requiredBitMm: number | null;
  holeTool: MachineToolSlot | undefined;
  hingeTool: MachineToolSlot | undefined;
  drawerGrooveTool: MachineToolSlot | undefined;
  linearGrooveTool: MachineToolSlot | undefined;
  cutTool: MachineToolSlot | undefined;
  /** True when the required 4mm, 6mm, or explicit custom ATC tool is missing or disabled (NEVER silently substituted). */
  missingRequiredTool: boolean;
  /** Human-readable blocking reason naming the required diameter and active machine profile. */
  missingToolReason?: string;
  /** Real compatibility issues beyond nominal diameter (cutting length, material, tool kind). */
  incompatibleTools: string[];
  /** True when nesting gap is smaller than the resolved outer cut tool diameter. */
  gapTooSmall: boolean;
  /** Estimated ATC changes between 4mm, T15 (35mm hinge), and 6mm phases. */
  estimatedAtcChanges: number;
  warnings: string[];
}

export interface ResolveJobToolingOptions {
  stockThicknessMm?: number;
  material?: "plywood" | "mdf" | "back" | string;
}

/**
 * Resolves the exact ATC tool slots for each operation family using the 4 / 6 / T15 (35mm) rules:
 * - Holes 4mm–10mm & grooves <= 6mm -> 4mm flat router (T2 on Qarnawi, T4 on Izzat)
 * - Holes > 10mm (non-hinge), linear slots, grooves > 6mm & cutouts -> 6mm flat router (T6)
 * - Ø35mm hinge cups -> T15 hinge boring drill (fallback T7/T5 on 12-tool racks)
 * - Outer cuts -> inferred from gap (4.01 -> 4mm, 6.01 -> T6 6mm) or explicit override.
 *
 * STRICT POLICY: If a required 4mm, 6mm, or custom tool is missing or disabled, this function NEVER
 * silently substitutes another cutter. It returns cutTool = undefined with missingRequiredTool = true.
 */
export function resolveJobTooling(
  profile: MachineToolProfile | undefined,
  partClearance: number,
  mode: CutBitMode = "auto-from-gap",
  overrides?: CncJobToolOverrides,
  opts?: ResolveJobToolingOptions,
): ResolvedJobTooling {
  const warnings: string[] = [];
  const incompatibleTools: string[] = [];
  const profileLabel = profile?.name ? `"${profile.name}"` : "the active machine profile";
  const t3 = findEnabled3mmFlatRouter(profile);
  const t4 = findEnabled4mmFlatRouter(profile);
  const t6 = findEnabled6mmFlatRouter(profile);
  const t35 = findEnabled35mmHingeBoringTool(profile);
  const activeCut = profile?.tools.find(
    (t) => t.enabled && t.toolNumber === profile.activeCutToolNumber && isFlatRouterSlot(t),
  );
  const inferredDiameterMm = resolveCutBitFromGap(partClearance);

  let requiredBitMm: number | null = null;
  let missingRequiredTool = false;
  let missingToolReason: string | undefined;
  let cutTool: MachineToolSlot | undefined;

  if (overrides?.cutToolNumber != null) {
    const rawSlot = profile?.tools.find((t) => t.toolNumber === overrides.cutToolNumber);
    const enabledSlot = findEnabledToolByNumber(profile, overrides.cutToolNumber, false);
    if (!enabledSlot) {
      missingRequiredTool = true;
      requiredBitMm = rawSlot?.diameter ?? null;
      missingToolReason = rawSlot
        ? `Custom tool T${rawSlot.toolNumber} (${rawSlot.name}) is disabled or not a flat router in ${profileLabel}. Enable it in the Tool Library or pick another tool.`
        : `Custom tool T${overrides.cutToolNumber} was not found in ${profileLabel}. Open the Tool Library to configure it.`;
      warnings.push(missingToolReason);
      cutTool = undefined;
    } else {
      requiredBitMm = enabledSlot.diameter;
      cutTool = enabledSlot;
    }
  } else if (mode === "force-4mm") {
    requiredBitMm = 4;
    if (!t4) {
      missingRequiredTool = true;
      missingToolReason = `Required Ø4mm flat router is missing or disabled in ${profileLabel}. No cutter was substituted.`;
      warnings.push(missingToolReason);
      cutTool = undefined;
    } else {
      cutTool = t4;
    }
  } else if (mode === "force-6mm") {
    requiredBitMm = 6;
    if (!t6) {
      missingRequiredTool = true;
      missingToolReason = `Required Ø6mm flat router (e.g. T6) is missing or disabled in ${profileLabel}. No cutter was substituted.`;
      warnings.push(missingToolReason);
      cutTool = undefined;
    } else {
      cutTool = t6;
    }
  } else if (mode === "auto-from-gap") {
    if (inferredDiameterMm === 3 && t3) {
      requiredBitMm = 3;
      cutTool = t3;
    } else if (inferredDiameterMm === 4) {
      requiredBitMm = 4;
      if (!t4) {
        missingRequiredTool = true;
        missingToolReason = `Sheet requires Ø4mm flat router (gap ${partClearance.toFixed(2)} mm), but none is enabled in ${profileLabel}. No cutter was substituted.`;
        warnings.push(missingToolReason);
        cutTool = undefined;
      } else {
        cutTool = t4;
      }
    } else if (inferredDiameterMm === 6) {
      requiredBitMm = 6;
      if (!t6) {
        missingRequiredTool = true;
        missingToolReason = `Sheet requires Ø6mm flat router (gap ${partClearance.toFixed(2)} mm), but no enabled Ø6mm router (e.g. T6) exists in ${profileLabel}. No cutter was substituted.`;
        warnings.push(missingToolReason);
        cutTool = undefined;
      } else {
        cutTool = t6;
      }
    } else {
      cutTool = activeCut ?? t4 ?? t6;
      requiredBitMm = cutTool?.diameter ?? null;
    }
  } else {
    // Manual mode without explicit cutToolNumber override
    cutTool = activeCut ?? t4 ?? t6;
    requiredBitMm = cutTool?.diameter ?? null;
  }

  // Real physical tool compatibility checks beyond nominal diameter
  if (cutTool) {
    if (
      typeof opts?.stockThicknessMm === "number" &&
      opts.stockThicknessMm > 0 &&
      typeof cutTool.cuttingLength === "number" &&
      cutTool.cuttingLength > 0 &&
      cutTool.cuttingLength + 1e-3 < opts.stockThicknessMm
    ) {
      incompatibleTools.push(
        `T${cutTool.toolNumber} (${cutTool.name}) flute length ${cutTool.cuttingLength} mm is shorter than ${opts.stockThicknessMm} mm stock thickness.`,
      );
    }
    if (
      opts?.material &&
      Array.isArray(cutTool.compatibleMaterials) &&
      cutTool.compatibleMaterials.length > 0 &&
      !cutTool.compatibleMaterials.includes(opts.material as never)
    ) {
      incompatibleTools.push(
        `T${cutTool.toolNumber} (${cutTool.name}) is not marked compatible with ${opts.material}.`,
      );
    }
  }

  const holeTool =
    findEnabledToolByNumber(profile, overrides?.holeToolNumber, true) ??
    t4 ??
    cutTool;

  const drawerGrooveTool =
    findEnabledToolByNumber(profile, overrides?.drawerGrooveToolNumber, false) ??
    t4 ??
    cutTool;

  // Linear side slots default to T6 (6mm) per 4/6/35 policy unless explicitly overridden
  const linearGrooveTool =
    findEnabledToolByNumber(profile, overrides?.linearGrooveToolNumber, false) ??
    t6 ??
    cutTool ??
    t4;

  const gapTooSmall = Boolean(cutTool && Number.isFinite(partClearance) && partClearance + 1e-4 < cutTool.diameter);
  if (gapTooSmall && cutTool) {
    warnings.push(
      `Nesting gap (${partClearance.toFixed(2)} mm) is smaller than ${cutTool.name} (Ø${cutTool.diameter} mm). Set gap to ${(cutTool.diameter + 0.01).toFixed(2)} mm or switch cut bit.`,
    );
  }

  const used = new Set(
    [holeTool?.toolNumber, drawerGrooveTool?.toolNumber, linearGrooveTool?.toolNumber, cutTool?.toolNumber]
      .filter((n): n is number => typeof n === "number" && n > 0),
  );
  return {
    mode,
    gapMm: partClearance,
    inferredDiameterMm,
    requiredBitMm,
    holeTool,
    hingeTool: t35,
    drawerGrooveTool,
    linearGrooveTool,
    cutTool,
    missingRequiredTool,
    missingToolReason,
    incompatibleTools,
    gapTooSmall,
    estimatedAtcChanges: Math.max(0, used.size - 1),
    warnings: [...warnings, ...incompatibleTools],
  };
}

/** Returns a shallow clone of profile with activeCutToolNumber set to resolved.cutTool (keeps original immutable). */
export function applyJobToolingToProfile(
  profile: MachineToolProfile | undefined,
  resolved: ResolvedJobTooling,
): MachineToolProfile | undefined {
  if (!profile || !resolved.cutTool) return profile;
  if (profile.activeCutToolNumber === resolved.cutTool.toolNumber) return profile;
  const ct = resolved.cutTool;
  return {
    ...profile,
    activeCutToolNumber: ct.toolNumber,
    toolDiameter: ct.diameter,
    maxStepDown: ct.maxStepDown,
    spindleSpeed: ct.spindleSpeed || profile.spindleSpeed,
    feedRate: resolveEffectiveToolFeed(ct, profile.feedRate),
    plungeRate: resolveEffectiveToolPlunge(ct, profile.plungeRate),
  };
}

export interface AtcPhaseSummaryItem {
  toolNumber: number;
  toolName: string;
  diameterMm: number;
  kinds: string[];
  stages: string[];
  count: number;
}

function stageLabelFromPath(p: { stage?: string; kind: string }): string {
  const key = p.stage ?? p.kind;
  if (key === "hole") return "Holes";
  if (key === "groove") return "Grooves";
  if (key === "linear") return "Linear";
  if (key === "cutout" || key === "profile") return "Cut Parts";
  return "Ops";
}

/** Summarizes contiguous tool-number phases in a generated sheet/part toolpath array. */
export function buildAtcPhaseSummary(
  paths: ReadonlyArray<{ toolNumber?: number; toolDiameter: number; kind: string; stage?: string }>,
  profile: MachineToolProfile | undefined,
): { phases: AtcPhaseSummaryItem[]; toolChanges: number } {
  const phases: AtcPhaseSummaryItem[] = [];
  for (const p of paths) {
    const tn = p.toolNumber ?? profile?.activeCutToolNumber ?? 1;
    const stageLabel = stageLabelFromPath(p);
    const prev = phases.at(-1);
    if (prev && prev.toolNumber === tn) {
      prev.count += 1;
      if (!prev.kinds.includes(p.kind)) prev.kinds.push(p.kind);
      if (!prev.stages.includes(stageLabel)) prev.stages.push(stageLabel);
      continue;
    }
    const slot = profile?.tools.find((t) => t.toolNumber === tn);
    phases.push({
      toolNumber: tn,
      toolName: slot?.name || `T${tn}`,
      diameterMm: slot?.diameter || p.toolDiameter,
      kinds: [p.kind],
      stages: [stageLabel],
      count: 1,
    });
  }
  return {
    phases,
    toolChanges: Math.max(0, phases.length - 1),
  };
}

export function exportToolLibraryJson(tools: MachineToolSlot[], machineName = "CNC Tool Library"): string {
  return JSON.stringify({
    schema: "cnc-tool-library-v1",
    exportedAt: new Date().toISOString(),
    machineName,
    tools,
  }, null, 2);
}

export function importToolLibraryJson(jsonText: string): { tools: MachineToolSlot[]; error?: string } {
  try {
    const parsed = JSON.parse(jsonText);
    const rawList: unknown[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.tools)
        ? parsed.tools
        : [];
    if (!rawList.length) return { tools: [], error: "No tools array found in JSON." };
    const byNum = new Map<number, MachineToolSlot>();
    rawList.forEach((raw, idx) => {
      if (!raw || typeof raw !== "object") return;
      const r = raw as Partial<MachineToolSlot>;
      const num = Number.isInteger(r.toolNumber) && (r.toolNumber ?? 0) >= 1 && (r.toolNumber ?? 0) <= 20
        ? Number(r.toolNumber)
        : idx + 1;
      if (num < 1 || num > 20) return;
      byNum.set(num, {
        toolNumber: num,
        toolId: r.toolId ?? `TL-${String(num).padStart(2, "0")}`,
        name: String(r.name ?? `Tool ${num}`),
        kind: r.kind === "drill" ? "drill" : "router",
        toolShape: r.toolShape ?? (r.kind === "drill" ? "drill" : "end-mill"),
        holderInfo: r.holderInfo ? String(r.holderInfo) : undefined,
        enabled: r.enabled !== false,
        diameter: Number.isFinite(r.diameter) && Number(r.diameter) > 0 ? Number(r.diameter) : 6,
        cuttingLength: Number.isFinite(r.cuttingLength) ? Number(r.cuttingLength) : 25,
        overallLength: Number.isFinite(r.overallLength) ? Number(r.overallLength) : 70,
        rotationDir: r.rotationDir === "CCW" ? "CCW" : "CW",
        compatibleMaterials: Array.isArray(r.compatibleMaterials) ? r.compatibleMaterials : ["plywood", "mdf", "back"],
        maxStepDown: Number.isFinite(r.maxStepDown) && Number(r.maxStepDown) > 0 ? Number(r.maxStepDown) : 5,
        stepOverPercent: Number.isFinite(r.stepOverPercent) && Number(r.stepOverPercent) > 0 ? Number(r.stepOverPercent) : 30,
        spindleSpeed: Number.isFinite(r.spindleSpeed) && Number(r.spindleSpeed) >= 0 ? Number(r.spindleSpeed) : 15000,
        feedRate: r.preserveExactRates && Number.isFinite(r.feedRate) && Number(r.feedRate) > 0
          ? Number(r.feedRate)
          : Math.max(minFeedRateForTool(r), Number.isFinite(r.feedRate) && Number(r.feedRate) > 0 ? Number(r.feedRate) : minFeedRateForTool(r)),
        plungeRate: r.preserveExactRates && Number.isFinite(r.plungeRate) && Number(r.plungeRate) > 0
          ? Number(r.plungeRate)
          : Math.max(MIN_CNC_PLUNGE_RATE, Number.isFinite(r.plungeRate) && Number(r.plungeRate) > 0 ? Number(r.plungeRate) : MIN_CNC_PLUNGE_RATE),
        ...(r.preserveExactRates ? { preserveExactRates: true } : {}),
        ...(typeof r.fluteCount === "number" && r.fluteCount >= 1 ? { fluteCount: Math.round(r.fluteCount) } : {}),
        ...(typeof r.maxRecommendedFeedMmMin === "number" ? { maxRecommendedFeedMmMin: r.maxRecommendedFeedMmMin } : {}),
        ...(typeof r.minRpm === "number" ? { minRpm: r.minRpm } : {}),
        ...(typeof r.maxRpm === "number" ? { maxRpm: r.maxRpm } : {}),
        ...(typeof r.chipLoadMinMm === "number" ? { chipLoadMinMm: r.chipLoadMinMm } : {}),
        ...(typeof r.chipLoadMaxMm === "number" ? { chipLoadMaxMm: r.chipLoadMaxMm } : {}),
        ...(typeof r.measuredRunoutMm === "number" ? { measuredRunoutMm: r.measuredRunoutMm } : {}),
        ...(typeof r.toolLengthVerified === "boolean" ? { toolLengthVerified: r.toolLengthVerified } : {}),
        ...(typeof r.vacuumHoldVerified === "boolean" ? { vacuumHoldVerified: r.vacuumHoldVerified } : {}),
        ...(typeof r.testCutVerifiedAt === "string" ? { testCutVerifiedAt: r.testCutVerifiedAt } : {}),
        ...(typeof r.testCutNotes === "string" ? { testCutNotes: r.testCutNotes } : {}),
        ...(r.presetStatus ? { presetStatus: r.presetStatus } : {}),
        ...(typeof r.includedAngleDeg === "number" ? { includedAngleDeg: r.includedAngleDeg } : {}),
        ...(typeof r.tipFlatWidthMm === "number" ? { tipFlatWidthMm: r.tipFlatWidthMm } : {}),
        ...(typeof r.tipRadiusMm === "number" ? { tipRadiusMm: r.tipRadiusMm } : {}),
        ...(typeof r.calibratedOffsetMm === "number" ? { calibratedOffsetMm: r.calibratedOffsetMm } : {}),
        ...(typeof r.calibrationVerifiedAt === "string" ? { calibrationVerifiedAt: r.calibrationVerifiedAt } : {}),
      });
    });
    const maxSlot = Math.max(12, ...Array.from(byNum.keys()));
    const normalized: MachineToolSlot[] = Array.from({ length: maxSlot > 12 ? 20 : 12 }, (_, idx) => {
      const toolNumber = idx + 1;
      return byNum.get(toolNumber) ?? {
        toolNumber,
        toolId: `TL-${String(toolNumber).padStart(2, "0")}`,
        name: "",
        kind: "router",
        toolShape: "unknown",
        enabled: false,
        diameter: 0,
        maxStepDown: 0,
        stepOverPercent: 30,
        spindleSpeed: 0,
        feedRate: 0,
        plungeRate: 0,
      };
    });
    return { tools: normalized };
  } catch (err) {
    return { tools: [], error: err instanceof Error ? err.message : String(err) };
  }
}
