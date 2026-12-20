import type { Part, Settings } from "../types";
import { nestParts, type NestGroup } from "./nesting";

export interface CostOptimizerParams {
  /** Cost of one full stock sheet (currency units) */
  sheetCost: number;
  /** CNC machine operating cost per hour */
  machineHourlyRate: number;
  /** Optional cut feed override (mm/min); defaults to active machine profile or 12000 */
  feedRateMmMin?: number;
  /** Tool change & sheet load/unload overhead per sheet (minutes) */
  overheadMinPerSheet?: number;
}

export interface CostOptimizerCandidate {
  id: string;
  label: string;
  description: string;
  patch: Partial<Settings>;
  sheetCount: number;
  avgUtilPct: number;
  totalSheetAreaSqM: number;
  usedAreaSqM: number;
  wasteAreaSqM: number;
  materialCost: number;
  wasteCost: number;
  estRunMinutes: number;
  machineCost: number;
  totalCost: number;
  unplaced: number;
  isLowestCost: boolean;
  isLowestWaste: boolean;
}

export function estimateCncMinutesFromGroups(
  groups: NestGroup[],
  feedRateMmMin: number,
  overheadMinPerSheet: number,
): number {
  const feed = Math.max(1000, feedRateMmMin || 12000);
  let cutDistMm = 0;
  let sheetCount = 0;
  let partOps = 0;
  for (const g of groups) {
    sheetCount += g.sheets.length;
    for (const s of g.sheets) {
      for (const pp of s.placed) {
        partOps += 1;
        // Outer perimeter (rough 2-pass allowance for 18mm panels, 1-pass for thin backs)
        const passes = pp.part.thickness > 10 ? 2 : 1;
        cutDistMm += 2 * (pp.w + pp.h) * passes;
        // Holes & grooves add modest dwell/travel
        cutDistMm += (pp.part.holes?.length ?? 0) * 140;
        cutDistMm += (pp.part.grooves?.length ?? 0) * 320;
      }
    }
  }
  const cuttingMin = cutDistMm / feed;
  const rapidAndDwellMin = partOps * 0.08;
  const setupMin = sheetCount * Math.max(0, overheadMinPerSheet);
  return Math.round((cuttingMin + rapidAndDwellMin + setupMin) * 10) / 10;
}

function summarizeCandidate(
  id: string,
  label: string,
  description: string,
  patch: Partial<Settings>,
  groups: NestGroup[],
  params: CostOptimizerParams,
): Omit<CostOptimizerCandidate, "isLowestCost" | "isLowestWaste"> {
  let sheetCount = 0;
  let totalSheetAreaMm2 = 0;
  let usedAreaMm2 = 0;
  let unplaced = 0;

  for (const g of groups) {
    unplaced += g.unplaced;
    for (const s of g.sheets) {
      sheetCount += 1;
      totalSheetAreaMm2 += s.sheetW * s.sheetH;
      usedAreaMm2 += s.usedArea;
    }
  }

  const totalSheetAreaSqM = totalSheetAreaMm2 / 1e6;
  const usedAreaSqM = usedAreaMm2 / 1e6;
  const wasteAreaSqM = Math.max(0, totalSheetAreaSqM - usedAreaSqM);
  const avgUtilPct = totalSheetAreaMm2 > 0 ? (usedAreaMm2 / totalSheetAreaMm2) * 100 : 0;

  const materialCost = sheetCount * Math.max(0, params.sheetCost);
  const wasteRatio = totalSheetAreaSqM > 0 ? wasteAreaSqM / totalSheetAreaSqM : 0;
  const wasteCost = materialCost * wasteRatio;

  const estRunMinutes = estimateCncMinutesFromGroups(
    groups,
    params.feedRateMmMin ?? 12000,
    params.overheadMinPerSheet ?? 2.5,
  );
  const machineCost = (estRunMinutes / 60) * Math.max(0, params.machineHourlyRate);
  const totalCost = materialCost + machineCost;

  return {
    id,
    label,
    description,
    patch,
    sheetCount,
    avgUtilPct: Math.round(avgUtilPct * 10) / 10,
    totalSheetAreaSqM: Math.round(totalSheetAreaSqM * 100) / 100,
    usedAreaSqM: Math.round(usedAreaSqM * 100) / 100,
    wasteAreaSqM: Math.round(wasteAreaSqM * 100) / 100,
    materialCost: Math.round(materialCost * 100) / 100,
    wasteCost: Math.round(wasteCost * 100) / 100,
    estRunMinutes,
    machineCost: Math.round(machineCost * 100) / 100,
    totalCost: Math.round(totalCost * 100) / 100,
    unplaced,
  };
}

export function runCostWasteOptimizer(
  parts: Part[],
  baseSettings: Settings,
  params: CostOptimizerParams,
): CostOptimizerCandidate[] {
  const nestable = parts.filter((p) => !p.reference && !p.skipNest);
  if (nestable.length === 0) return [];

  const activeProfile =
    baseSettings.machineProfiles?.find((m) => m.id === baseSettings.activeMachineProfileId) ??
    baseSettings.machineProfiles?.[0];
  const resolvedParams: CostOptimizerParams = {
    ...params,
    feedRateMmMin: params.feedRateMmMin ?? activeProfile?.feedRate ?? 12000,
    overheadMinPerSheet: params.overheadMinPerSheet ?? 2.5,
  };

  const strategies: Array<{ id: string; label: string; description: string; patch: Partial<Settings> }> = [
    {
      id: "current",
      label: "Current Setup",
      description: `${baseSettings.sheetW}×${baseSettings.sheetH}mm · ${baseSettings.nestDirection}-first · ${baseSettings.grainLock ? "grain locked" : "free grain"}`,
      patch: {},
    },
    {
      id: "flip-dir",
      label: baseSettings.nestDirection === "X" ? "Pack Y-First" : "Pack X-First",
      description: `Switch primary row direction to ${baseSettings.nestDirection === "X" ? "Y" : "X"} axis`,
      patch: { nestDirection: baseSettings.nestDirection === "X" ? "Y" : "X" },
    },
    {
      id: "use-remnants",
      label: "Remnant-First",
      description: "Prioritize saved offcut library stock before opening new full sheets",
      patch: { useSavedOffcuts: true },
    },
  ];

  // Offer alternate standard sheet size if not already active
  const is3050 = baseSettings.sheetH === 3050 || baseSettings.sheetW === 3050;
  if (!is3050) {
    strategies.push({
      id: "sheet-3050",
      label: "1220×3050mm Sheet",
      description: "Test longer board format to reduce sheet count and cross-cuts",
      patch: { sheetW: 1220, sheetH: 3050 },
    });
  } else {
    strategies.push({
      id: "sheet-2440",
      label: "1220×2440mm Sheet",
      description: "Test standard board format for lower board cost and easier handling",
      patch: { sheetW: 1220, sheetH: 2440 },
    });
  }

  // Run fast time-bounded evaluations so UI stays instant
  const rawResults = strategies.map((st) => {
    const merged: Settings = {
      ...baseSettings,
      ...st.patch,
      timeBudget: Math.min(baseSettings.timeBudget || 1200, 450),
    };
    const groups = nestParts(nestable, merged);
    return summarizeCandidate(st.id, st.label, st.description, st.patch, groups, resolvedParams);
  });

  // Only rank fully placed candidates (fallback to all if every strategy had unplaced)
  const valid = rawResults.filter((r) => r.unplaced === 0);
  const pool = valid.length > 0 ? valid : rawResults;
  const minCost = Math.min(...pool.map((r) => r.totalCost));
  const minWaste = Math.min(...pool.map((r) => r.wasteAreaSqM));

  return rawResults.map((r) => ({
    ...r,
    isLowestCost: pool.includes(r) && r.totalCost === minCost,
    isLowestWaste: pool.includes(r) && r.wasteAreaSqM === minWaste,
  }));
}
