import type { Cabinet, PanelItem, Settings } from "../types";
import { plyMaterialsOf } from "./defaults";
import { allPartsMerged, type CutListOverrides, type GrainOverrides, type RotationOverrides, type SizeOverrides, type SkipNestOverrides } from "./model";
import { collectProductionIssues, type ProductionIssue } from "./preflight";
import { analyzeToolpathSafety, type AnalyzeToolpathSafetyInput } from "./toolpathSafety";

export type AuditCategory = "machining" | "geometry" | "materials";

export interface UnifiedAuditIssue extends Omit<ProductionIssue, "targetTab"> {
  category: AuditCategory;
  targetTab?: "settings" | "edit" | "cut" | "nest" | "drill" | "cnc";
}

export interface UnifiedAuditReport {
  issues: UnifiedAuditIssue[];
  blocking: number;
  warnings: number;
  byCategory: Record<AuditCategory, { blocking: number; warnings: number }>;
  state: "ready" | "warning" | "blocked";
  label: string;
  checkedAtIso: string;
  exactStopG61: boolean;
}

export const MIN_ROUTER_SAFE_Z_MM = 25;
export const RECOMMENDED_SAFE_Z_MM = 70;
export const MIN_ROUTER_FEED_MM_MIN = 9000;
export const MIN_ROUTER_PLUNGE_MM_MIN = 5000;

function categorizeProductionIssue(issue: ProductionIssue): AuditCategory {
  const area = issue.area.toLowerCase();
  if (area.includes("nesting") || issue.targetTab === "settings") return "machining";
  if (area.includes("material") || area.includes("cut sizing")) return "materials";
  return "geometry";
}

export interface BuildUnifiedAuditInput {
  cabinets: Cabinet[];
  settings: Settings;
  panels?: PanelItem[];
  sizeOverride?: SizeOverrides;
  grain?: GrainOverrides;
  rotation?: RotationOverrides;
  skipNest?: SkipNestOverrides;
  cutListOverrides?: CutListOverrides;
  toolpathSafetyInputs?: AnalyzeToolpathSafetyInput[];
}

export function buildUnifiedWorkshopAudit(input: BuildUnifiedAuditInput): UnifiedAuditReport {
  const {
    cabinets,
    settings,
    panels = [],
    sizeOverride = {},
    grain = {},
    rotation = {},
    skipNest = {},
    cutListOverrides = {},
    toolpathSafetyInputs = [],
  } = input;

  const issues: UnifiedAuditIssue[] = [];

  // 1. Existing geometry, cutout, drilling, and sheet-fit checks
  for (const base of collectProductionIssues(
    cabinets,
    settings,
    panels,
    sizeOverride,
    grain,
    rotation,
    skipNest,
    cutListOverrides,
  )) {
    issues.push({ ...base, category: categorizeProductionIssue(base) });
  }

  // 2. Machining safety checks (safe Z, router min feed/plunge, toolpath collisions)
  const activeMachine = settings.machineProfiles?.find((p) => p.id === settings.activeMachineProfileId);
  const safeZ = settings.cncSimulation?.safeZ ?? RECOMMENDED_SAFE_Z_MM;
  if (safeZ < MIN_ROUTER_SAFE_Z_MM) {
    issues.push({
      level: "warning",
      category: "machining",
      area: "CNC Safe Z",
      message: `Safe Z (${safeZ}mm) is below ${MIN_ROUTER_SAFE_Z_MM}mm; recommended default is ${RECOMMENDED_SAFE_Z_MM}mm to clear clamps.`,
      targetTab: "cnc",
    });
  }
  if (activeMachine) {
    if (activeMachine.feedRate < MIN_ROUTER_FEED_MM_MIN) {
      issues.push({
        level: "warning",
        category: "machining",
        area: `Machine · ${activeMachine.name}`,
        message: `Feed rate (${activeMachine.feedRate} mm/min) is below the ${MIN_ROUTER_FEED_MM_MIN} mm/min router floor.`,
        targetTab: "cnc",
      });
    }
    if (activeMachine.plungeRate < MIN_ROUTER_PLUNGE_MM_MIN) {
      issues.push({
        level: "warning",
        category: "machining",
        area: `Machine · ${activeMachine.name}`,
        message: `Plunge rate (${activeMachine.plungeRate} mm/min) is below the ${MIN_ROUTER_PLUNGE_MM_MIN} mm/min router floor.`,
        targetTab: "cnc",
      });
    }
  }

  for (const tpInput of toolpathSafetyInputs) {
    const res = analyzeToolpathSafety(tpInput);
    for (const f of res.findings) {
      issues.push({
        level: f.severity,
        category: "machining",
        area: `Toolpath (${f.kind})`,
        message: f.message,
        targetTab: "cnc",
      });
    }
  }

  // 3. Materials & edge-banding completeness checks
  const libIds = new Set(plyMaterialsOf(settings).map((m) => m.id));
  const missingMatCabs = cabinets.filter((c) => c.matId && !libIds.has(c.matId));
  for (const cab of missingMatCabs) {
    issues.push({
      level: "warning",
      category: "materials",
      area: cab.name,
      message: `Assigned material "${cab.matId}" is not in the active material library and will fall back to default.`,
      targetTab: "edit",
      cabinetId: cab.id,
    });
  }

  const allParts = allPartsMerged(cabinets, settings, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides);
  const unbandedDoors = allParts.filter(
    (p) => !p.reference && /^door/i.test(p.name) && !p.band.top && !p.band.bottom && !p.band.left && !p.band.right,
  );
  if (unbandedDoors.length > 0) {
    issues.push({
      level: "warning",
      category: "materials",
      area: "Edge Banding",
      message: `${unbandedDoors.length} door panel${unbandedDoors.length === 1 ? " has" : "s have"} no edge banding enabled.`,
      targetTab: "cut",
    });
  }

  // Compute rollups
  const byCategory: Record<AuditCategory, { blocking: number; warnings: number }> = {
    machining: { blocking: 0, warnings: 0 },
    geometry: { blocking: 0, warnings: 0 },
    materials: { blocking: 0, warnings: 0 },
  };
  let blocking = 0;
  let warnings = 0;
  for (const issue of issues) {
    if (issue.level === "error") {
      blocking++;
      byCategory[issue.category].blocking++;
    } else {
      warnings++;
      byCategory[issue.category].warnings++;
    }
  }

  const state = blocking > 0 ? "blocked" : warnings > 0 ? "warning" : "ready";
  const label =
    blocking > 0
      ? `${blocking} blocking`
      : warnings > 0
        ? `${warnings} warning${warnings === 1 ? "" : "s"}`
        : "Audit Ready";

  return {
    issues,
    blocking,
    warnings,
    byCategory,
    state,
    label,
    checkedAtIso: new Date().toISOString(),
    exactStopG61: !!settings.cncSimulation?.exactStopG61,
  };
}
