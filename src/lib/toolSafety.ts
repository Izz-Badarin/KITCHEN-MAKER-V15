import type {
  MachineToolProfile,
  MachineToolSlot,
  PartMaterial,
  ToolPresetVerificationStatus,
} from "../types";

export interface FeedSafetyCheckItem {
  id:
    | "cutter-identity"
    | "manufacturer-max-feed"
    | "rpm-range"
    | "chip-load"
    | "material-compatibility"
    | "step-down-engagement"
    | "machine-limits"
    | "holder-runout"
    | "vacuum-workholding"
    | "test-cut";
  label: string;
  status: "pass" | "unverified" | "fail";
  detail: string;
}

export interface FeedSafetyEvaluation {
  status: ToolPresetVerificationStatus;
  canProductionExport: boolean;
  chipLoadMmPerTooth: number | null;
  fluteCount: number | null;
  checks: FeedSafetyCheckItem[];
  blockers: string[];
  unverifiedReasons: string[];
}

export interface EvaluateFeedSafetyInput {
  tool: MachineToolSlot | undefined;
  profile?: MachineToolProfile;
  feedRateMmMin?: number;
  plungeRateMmMin?: number;
  spindleRpm?: number;
  stepDownMm?: number;
  stockThicknessMm?: number;
  material?: PartMaterial;
  machineMaxFeedMmMin?: number;
  maxAllowedRunoutMm?: number;
}

/**
 * Pure chip-load per tooth calculation: f_z = Feed / (RPM * Number of Flutes).
 * Returns null if any input is missing or non-positive (never guesses flute count).
 */
export function calculateChipLoadMmPerTooth(
  feedRateMmMin: number | undefined,
  spindleRpm: number | undefined,
  fluteCount: number | undefined,
): number | null {
  if (
    typeof feedRateMmMin !== "number" ||
    !Number.isFinite(feedRateMmMin) ||
    feedRateMmMin <= 0 ||
    typeof spindleRpm !== "number" ||
    !Number.isFinite(spindleRpm) ||
    spindleRpm <= 0 ||
    typeof fluteCount !== "number" ||
    !Number.isFinite(fluteCount) ||
    fluteCount < 1
  ) {
    return null;
  }
  return feedRateMmMin / (spindleRpm * Math.round(fluteCount));
}

/**
 * Evaluates all 10 required feed-rate safety checks before allowing production-ready
 * CNC export for a cutter (e.g., Ø6 mm MDF @ 10,000 mm/min target).
 *
 * Rules:
 * - Missing required metadata => UNVERIFIED (never silently assumed safe).
 * - Any exceeded numeric limit => BLOCKED.
 * - Never mutates, clamps, or adjusts feed/plunge/RPM values.
 */
export function evaluateFeedSafetyGate(input: EvaluateFeedSafetyInput): FeedSafetyEvaluation {
  const { tool, profile } = input;
  const checks: FeedSafetyCheckItem[] = [];
  const blockers: string[] = [];
  const unverifiedReasons: string[] = [];

  if (!tool || !tool.enabled) {
    const msg = "Assigned cutter is missing or disabled in the active Tool Library.";
    return {
      status: "blocked",
      canProductionExport: false,
      chipLoadMmPerTooth: null,
      fluteCount: null,
      checks: [{ id: "cutter-identity", label: "Cutter type, diameter & flute count", status: "fail", detail: msg }],
      blockers: [msg],
      unverifiedReasons: [],
    };
  }

  const feed = input.feedRateMmMin ?? tool.feedRate;
  const plunge = input.plungeRateMmMin ?? tool.plungeRate;
  const rpm = input.spindleRpm ?? tool.spindleSpeed;
  const stepDown = input.stepDownMm ?? tool.maxStepDown;
  const flutes =
    typeof tool.fluteCount === "number" && tool.fluteCount >= 1
      ? Math.round(tool.fluteCount)
      : typeof tool.sourceFluteCount === "number" && tool.sourceFluteCount >= 1
        ? Math.round(tool.sourceFluteCount)
        : null;
  const chipLoad = calculateChipLoadMmPerTooth(feed, rpm, flutes ?? undefined);
  const maxFeedLimit = input.machineMaxFeedMmMin ?? (profile?.rapidRate && profile.rapidRate > 0 ? profile.rapidRate : undefined);
  const maxRunout = input.maxAllowedRunoutMm ?? 0.05;

  const pushCheck = (item: FeedSafetyCheckItem) => {
    checks.push(item);
    if (item.status === "fail") blockers.push(`${item.label}: ${item.detail}`);
    else if (item.status === "unverified") unverifiedReasons.push(`${item.label}: ${item.detail}`);
  };

  // 1. Cutter identity (type, diameter, flute count)
  const hasType = Boolean(tool.toolShape && tool.toolShape !== "unknown");
  if (!Number.isFinite(tool.diameter) || tool.diameter <= 0) {
    pushCheck({
      id: "cutter-identity",
      label: "Cutter type, diameter & flute count",
      status: "fail",
      detail: `Invalid cutter diameter (${tool.diameter} mm).`,
    });
  } else if (!hasType || flutes === null) {
    pushCheck({
      id: "cutter-identity",
      label: "Cutter type, diameter & flute count",
      status: "unverified",
      detail: `Missing ${!hasType ? "cutter type" : ""}${!hasType && flutes === null ? " and " : ""}${flutes === null ? "flute count" : ""} for T${tool.toolNumber}.`,
    });
  } else {
    pushCheck({
      id: "cutter-identity",
      label: "Cutter type, diameter & flute count",
      status: "pass",
      detail: `${tool.toolShape}, Ø${tool.diameter} mm, ${flutes} flute(s).`,
    });
  }

  // 2. Manufacturer max recommended feed
  if (typeof tool.maxRecommendedFeedMmMin !== "number" || tool.maxRecommendedFeedMmMin <= 0) {
    pushCheck({
      id: "manufacturer-max-feed",
      label: "Manufacturer max recommended feed",
      status: "unverified",
      detail: "Manufacturer max recommended feed rate is not recorded.",
    });
  } else if (feed > tool.maxRecommendedFeedMmMin + 1e-6) {
    pushCheck({
      id: "manufacturer-max-feed",
      label: "Manufacturer max recommended feed",
      status: "fail",
      detail: `Configured feed ${feed} mm/min exceeds manufacturer max ${tool.maxRecommendedFeedMmMin} mm/min.`,
    });
  } else {
    pushCheck({
      id: "manufacturer-max-feed",
      label: "Manufacturer max recommended feed",
      status: "pass",
      detail: `${feed} mm/min ≤ ${tool.maxRecommendedFeedMmMin} mm/min limit.`,
    });
  }

  // 3. Actual spindle RPM & permitted RPM range
  const machineMaxRpm = profile?.maxSpindleRpm && profile.maxSpindleRpm > 0 ? profile.maxSpindleRpm : undefined;
  if (!Number.isFinite(rpm) || rpm <= 0) {
    pushCheck({
      id: "rpm-range",
      label: "Spindle RPM & permitted range",
      status: "fail",
      detail: "Spindle RPM must be greater than 0.",
    });
  } else if (machineMaxRpm !== undefined && rpm > machineMaxRpm + 1e-6) {
    pushCheck({
      id: "rpm-range",
      label: "Spindle RPM & permitted range",
      status: "fail",
      detail: `${rpm} RPM exceeds machine max ${machineMaxRpm} RPM.`,
    });
  } else if (tool.minRpm === undefined || tool.maxRpm === undefined || tool.maxRpm <= 0) {
    pushCheck({
      id: "rpm-range",
      label: "Spindle RPM & permitted range",
      status: "unverified",
      detail: `${rpm} RPM configured, but cutter min/max RPM range is not recorded.`,
    });
  } else if (rpm < tool.minRpm - 1e-6 || rpm > tool.maxRpm + 1e-6) {
    pushCheck({
      id: "rpm-range",
      label: "Spindle RPM & permitted range",
      status: "fail",
      detail: `${rpm} RPM is outside permitted range ${tool.minRpm}–${tool.maxRpm} RPM.`,
    });
  } else {
    pushCheck({
      id: "rpm-range",
      label: "Spindle RPM & permitted range",
      status: "pass",
      detail: `${rpm} RPM within ${tool.minRpm}–${tool.maxRpm} RPM.`,
    });
  }

  // 4. Calculated chip load per tooth: Feed / (RPM * Flutes)
  if (chipLoad === null || tool.chipLoadMinMm === undefined || tool.chipLoadMaxMm === undefined) {
    const val = chipLoad !== null ? `${chipLoad.toFixed(4)} mm/tooth` : "cannot compute";
    pushCheck({
      id: "chip-load",
      label: "Chip load per tooth (Feed ÷ (RPM × Flutes))",
      status: "unverified",
      detail:
        chipLoad === null
          ? "Missing valid feed, RPM, or flute count."
          : `Calculated ${val}, but target chip-load window is not recorded.`,
    });
  } else if (chipLoad < tool.chipLoadMinMm - 1e-6 || chipLoad > tool.chipLoadMaxMm + 1e-6) {
    pushCheck({
      id: "chip-load",
      label: "Chip load per tooth (Feed ÷ (RPM × Flutes))",
      status: "fail",
      detail: `Chip load ${chipLoad.toFixed(4)} mm/tooth is outside ${tool.chipLoadMinMm.toFixed(4)}–${tool.chipLoadMaxMm.toFixed(4)} mm/tooth.`,
    });
  } else {
    pushCheck({
      id: "chip-load",
      label: "Chip load per tooth (Feed ÷ (RPM × Flutes))",
      status: "pass",
      detail: `${chipLoad.toFixed(4)} mm/tooth within ${tool.chipLoadMinMm.toFixed(4)}–${tool.chipLoadMaxMm.toFixed(4)} mm/tooth.`,
    });
  }

  // 5. Material compatibility & thickness
  if (!input.material || !input.stockThicknessMm || input.stockThicknessMm <= 0) {
    pushCheck({
      id: "material-compatibility",
      label: "Material & thickness properties",
      status: "unverified",
      detail: "Stock material or thickness not specified.",
    });
  } else if (
    Array.isArray(tool.compatibleMaterials) &&
    tool.compatibleMaterials.length > 0 &&
    !tool.compatibleMaterials.includes(input.material)
  ) {
    pushCheck({
      id: "material-compatibility",
      label: "Material & thickness properties",
      status: "fail",
      detail: `T${tool.toolNumber} is not marked compatible with ${input.material}.`,
    });
  } else if (
    typeof tool.cuttingLength === "number" &&
    tool.cuttingLength > 0 &&
    tool.cuttingLength + 1e-3 < input.stockThicknessMm
  ) {
    pushCheck({
      id: "material-compatibility",
      label: "Material & thickness properties",
      status: "fail",
      detail: `Flute length ${tool.cuttingLength} mm is shorter than ${input.stockThicknessMm} mm stock.`,
    });
  } else {
    pushCheck({
      id: "material-compatibility",
      label: "Material & thickness properties",
      status: "pass",
      detail: `${input.material} ${input.stockThicknessMm} mm compatible.`,
    });
  }

  // 6. Cutting depth per pass & plunge separation
  if (!Number.isFinite(stepDown) || stepDown <= 0) {
    pushCheck({
      id: "step-down-engagement",
      label: "Cutting depth per pass & plunge safety",
      status: "fail",
      detail: `Invalid step-down (${stepDown} mm).`,
    });
  } else if (tool.maxStepDown > 0 && stepDown > tool.maxStepDown + 1e-6) {
    pushCheck({
      id: "step-down-engagement",
      label: "Cutting depth per pass & plunge safety",
      status: "fail",
      detail: `Step-down ${stepDown} mm exceeds tool maxStepDown ${tool.maxStepDown} mm.`,
    });
  } else if (tool.diameter > 0 && stepDown > tool.diameter * 2 + 1e-6) {
    pushCheck({
      id: "step-down-engagement",
      label: "Cutting depth per pass & plunge safety",
      status: "fail",
      detail: `Step-down ${stepDown} mm exceeds 2× tool diameter (${tool.diameter * 2} mm).`,
    });
  } else if (feed >= 10000 && plunge >= feed) {
    pushCheck({
      id: "step-down-engagement",
      label: "Cutting depth per pass & plunge safety",
      status: "fail",
      detail: `Plunge rate (${plunge} mm/min) must be kept separate and lower than high profile feed (${feed} mm/min).`,
    });
  } else {
    pushCheck({
      id: "step-down-engagement",
      label: "Cutting depth per pass & plunge safety",
      status: "pass",
      detail: `Step-down ${stepDown} mm, plunge ${plunge} mm/min separate from profile feed ${feed} mm/min.`,
    });
  }

  // 7. Machine feed & acceleration limits
  if (maxFeedLimit === undefined || maxFeedLimit <= 0) {
    pushCheck({
      id: "machine-limits",
      label: "Machine feed & acceleration limits",
      status: "unverified",
      detail: "Machine max feed limit is not verified in the active profile.",
    });
  } else if (feed > maxFeedLimit + 1e-6) {
    pushCheck({
      id: "machine-limits",
      label: "Machine feed & acceleration limits",
      status: "fail",
      detail: `Feed ${feed} mm/min exceeds machine limit ${maxFeedLimit} mm/min.`,
    });
  } else {
    pushCheck({
      id: "machine-limits",
      label: "Machine feed & acceleration limits",
      status: "pass",
      detail: `Feed ${feed} mm/min ≤ machine limit ${maxFeedLimit} mm/min.`,
    });
  }

  // 8. Holder, tool length & runout
  if (!tool.holderInfo || !tool.toolLengthVerified || typeof tool.measuredRunoutMm !== "number") {
    pushCheck({
      id: "holder-runout",
      label: "Tool holder, tool length & runout",
      status: "unverified",
      detail: "Confirm holder info, measured tool length, and runout in Tool Library.",
    });
  } else if (tool.measuredRunoutMm > maxRunout + 1e-6) {
    pushCheck({
      id: "holder-runout",
      label: "Tool holder, tool length & runout",
      status: "fail",
      detail: `Measured runout ${tool.measuredRunoutMm} mm exceeds ${maxRunout} mm limit.`,
    });
  } else {
    pushCheck({
      id: "holder-runout",
      label: "Tool holder, tool length & runout",
      status: "pass",
      detail: `${tool.holderInfo}, runout ${tool.measuredRunoutMm} mm verified.`,
    });
  }

  // 9. Vacuum / workholding stability
  if (!tool.vacuumHoldVerified) {
    pushCheck({
      id: "vacuum-workholding",
      label: "Vacuum / workholding stability",
      status: "unverified",
      detail: "Vacuum bed hold-down has not been confirmed for this cutter/feed.",
    });
  } else {
    pushCheck({
      id: "vacuum-workholding",
      label: "Vacuum / workholding stability",
      status: "pass",
      detail: "Vacuum / workholding confirmed by operator.",
    });
  }

  // 10. Supervised test cut
  if (!tool.testCutVerifiedAt) {
    pushCheck({
      id: "test-cut",
      label: "Supervised test cut",
      status: "unverified",
      detail: "No supervised sample test cut has been recorded yet.",
    });
  } else {
    pushCheck({
      id: "test-cut",
      label: "Supervised test cut",
      status: "pass",
      detail: `Verified on ${tool.testCutVerifiedAt.slice(0, 10)}.`,
    });
  }

  const status: ToolPresetVerificationStatus =
    blockers.length > 0 ? "blocked" : unverifiedReasons.length > 0 ? "unverified" : "verified";

  return {
    status,
    canProductionExport: status === "verified",
    chipLoadMmPerTooth: chipLoad,
    fluteCount: flutes,
    checks,
    blockers,
    unverifiedReasons,
  };
}
