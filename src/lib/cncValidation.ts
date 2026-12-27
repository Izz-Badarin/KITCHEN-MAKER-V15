import type {
  CncController,
  CncMaterialZZero,
  CncOperationSpec,
  CncWorkflowMode,
  MachineToolProfile,
  Part,
  Settings,
} from "../types";
import { effectiveRotDeg, transformLocalPoint, type Sheet } from "./nesting";
import { findMisorientedDrawerGroovesOnSheet } from "./drawerGrooveOrientation";
import type { ResolvedJobTooling } from "./atcTools";
import { partCanonicalKey } from "./camEngine";
import { evaluateFeedSafetyGate } from "./toolSafety";

export type ValidationSeverity = "error" | "warning" | "info";

export interface CncValidationIssue {
  id: string;
  code: string;
  severity: ValidationSeverity;
  title: string;
  message: string;
  affectedPartKey?: string;
  affectedPartName?: string;
  affectedOperationId?: string;
  stepTarget: 1 | 2 | 3 | 4 | 5 | 6;
}

export interface CncNotVerifiedCheck {
  id: string;
  label: string;
  reason: string;
}

export interface CncValidationReport {
  issues: CncValidationIssue[];
  errors: CncValidationIssue[];
  warnings: CncValidationIssue[];
  infos: CncValidationIssue[];
  /** Checks that cannot be proven digitally and MUST be shown as NOT VERIFIED (never fake green). */
  notVerifiedChecks: CncNotVerifiedCheck[];
  canExport: boolean;
  verifiedAtIso: string;
}

export interface CncValidationInput {
  mode: CncWorkflowMode;
  profile: MachineToolProfile | undefined;
  controller: CncController;
  parts: Part[];
  selectedPartKeys: Set<string>;
  operationsByPart: Map<string, CncOperationSpec[]>;
  activeSheet: Sheet | null;
  unplacedCount: number;
  safeZ: number;
  materialZZero?: CncMaterialZZero;
  machineHomeX?: number;
  machineHomeY?: number;
  machineParkZ?: number;
  spindleRpmOverride?: number;
  sheetGcodeIssues?: string[];
  /** Actual runtime ATC tool sequence (e.g. [2, 6]) so Syntec notice matches execution order. */
  plannedToolOrder?: number[];
  hasGeneratedToolpaths: boolean;
  hasSimulated: boolean;
  /** Optional strict per-sheet resolved tooling for zero-substitution blocking checks. */
  resolvedTooling?: ResolvedJobTooling;
  /** Optional emitted G-code text to scan for unsupported controller commands. */
  programText?: string;
  /** Optional flag indicating legacy project metadata missing per-sheet manufacturing records. */
  isLegacySheetMeta?: boolean;
  /** Optional flag indicating physical clamps/fixtures were modeled. */
  clampFixturesConfigured?: boolean;
  /** Optional explicit sheet edge margin (mm); defaults to activeSheet.effectiveMarginMm. */
  sheetMargin?: number;
  /** Optional sheet origin setting used to evaluate visual top/right drawer groove orientation. */
  nestFrom?: Settings["nestFrom"];
}

export function runCncValidation(input: CncValidationInput): CncValidationReport {
  const issues: CncValidationIssue[] = [];
  const {
    mode,
    profile,
    controller,
    parts,
    selectedPartKeys,
    operationsByPart,
    activeSheet,
    unplacedCount,
    safeZ,
    materialZZero,
    machineHomeX,
    machineHomeY,
    machineParkZ,
    spindleRpmOverride,
    sheetGcodeIssues = [],
    plannedToolOrder,
    hasGeneratedToolpaths,
    hasSimulated,
    resolvedTooling,
    programText,
    isLegacySheetMeta,
    clampFixturesConfigured,
    sheetMargin,
    nestFrom,
  } = input;
  const notVerifiedChecks: CncNotVerifiedCheck[] = [];

  const isBottomZ = (controller === "syntec-atc" || controller === "artcam-atc") && materialZZero !== "top";

  const activeParts = parts.filter((p) => !p.reference && (selectedPartKeys.size === 0 || selectedPartKeys.has(partCanonicalKey(p))));

  // 1. Selected Parts checks
  if (!activeParts.length) {
    issues.push({
      id: "no-parts-selected",
      code: "PARTS_EMPTY",
      severity: "error",
      title: "No machinable parts selected",
      message: "Select at least one cabinet part in Step 1 before generating toolpaths or exporting CNC code.",
      stepTarget: 1,
    });
  }

  // 2. Machine & Controller checks
  if (!profile) {
    issues.push({
      id: "no-machine-profile",
      code: "MACHINE_MISSING",
      severity: "error",
      title: "No CNC machine configured",
      message: "Select or configure a CNC machine profile in Step 2.",
      stepTarget: 2,
    });
  } else {
    const workX = profile.workAreaX ?? 1220;
    const workY = profile.workAreaY ?? 3050;
    const workZ = profile.workAreaZ ?? 160;
    const maxRpm = profile.maxSpindleRpm ?? 24000;

    if (profile.rapidRate <= 0) {
      issues.push({
        id: "machine-rapid-unset",
        code: "MACHINE_RAPID_UNSET",
        severity: "error",
        title: "Machine rapid rate is unset",
        message: `${profile.name} rapid feed rate is 0 mm/min. Open Machine Settings to set a valid rapid rate before exporting.`,
        stepTarget: 2,
      });
    }

    const effRpm = spindleRpmOverride ?? profile.spindleSpeed;
    if (!Number.isFinite(effRpm) || effRpm <= 0) {
      issues.push({
        id: "spindle-rpm-invalid",
        code: "SPINDLE_RPM_ZERO",
        severity: "error",
        title: "Spindle RPM must be greater than zero",
        message: "Configure a valid spindle speed in RPM before exporting.",
        stepTarget: 2,
      });
    } else if (effRpm > maxRpm) {
      issues.push({
        id: "spindle-rpm-exceeds-max",
        code: "SPINDLE_RPM_LIMIT",
        severity: "error",
        title: "Spindle RPM exceeds machine limit",
        message: `Commanded ${effRpm} RPM exceeds ${profile.name} maximum spindle limit of ${maxRpm} RPM.`,
        stepTarget: 2,
      });
    }

    if ((controller === "syntec-atc" || controller === "artcam-atc")) {
      const homeX = machineHomeX ?? profile.homeX ?? 0;
      const homeY = machineHomeY ?? profile.homeY ?? 3050;
      const parkZ = machineParkZ ?? profile.parkZ ?? 120;
      if (!Number.isFinite(homeX) || !Number.isFinite(homeY)) {
        issues.push({
          id: "syntec-home-invalid",
          code: "SYNTEC_HOME_INVALID",
          severity: "error",
          title: "Invalid Syntec park X/Y coordinates",
          message: "Configure finite Machine Home X and Y coordinates in Machine Setup.",
          stepTarget: 2,
        });
      }
      const stockThk = activeSheet?.thickness ?? activeParts[0]?.thickness ?? 18;
      if (isBottomZ && (!Number.isFinite(parkZ) || parkZ <= stockThk)) {
        issues.push({
          id: "syntec-park-z-low",
          code: "SYNTEC_PARK_Z_LOW",
          severity: "error",
          title: "Park Z does not clear stock",
          message: `Bottom-referenced Syntec Park Z (${parkZ}mm) must be higher than material thickness (${stockThk}mm).`,
          stepTarget: 2,
        });
      } else if (!isBottomZ && (!Number.isFinite(parkZ) || parkZ <= 0)) {
        issues.push({
          id: "syntec-park-z-low",
          code: "SYNTEC_PARK_Z_LOW",
          severity: "error",
          title: "Park Z does not clear material top",
          message: `Top-referenced Syntec Park Z (${parkZ}mm) must be positive above material top (Z=0).`,
          stepTarget: 2,
        });
      }
    }

    if (mode === "nesting" && activeSheet) {
      const fitsDirect = activeSheet.sheetW <= workX + 0.5 && activeSheet.sheetH <= workY + 0.5;
      const fitsRotated = activeSheet.sheetH <= workX + 0.5 && activeSheet.sheetW <= workY + 0.5;
      if (!fitsDirect && !fitsRotated) {
        issues.push({
          id: "sheet-exceeds-bed",
          code: "WORK_AREA_EXCEEDED",
          severity: "error",
          title: "Sheet exceeds machine working envelope",
          message: `Sheet ${activeSheet.sheetW}×${activeSheet.sheetH}mm exceeds ${profile.name} working bed (${workX}×${workY}mm).`,
          stepTarget: 2,
        });
      }
      if (isBottomZ && safeZ <= activeSheet.thickness) {
        issues.push({
          id: "safe-z-too-low-sheet",
          code: "SAFE_Z_COLLISION",
          severity: "error",
          title: "Safe Z clearance is below top of stock",
          message: `Bottom-referenced controller (${controller}) requires Safe Z (${safeZ}mm) > sheet thickness (${activeSheet.thickness}mm).`,
          stepTarget: 3,
        });
      } else if (!isBottomZ && safeZ <= 0) {
        issues.push({
          id: "safe-z-too-low-sheet",
          code: "SAFE_Z_COLLISION",
          severity: "error",
          title: "Safe Z must be above material top",
          message: `Top-referenced Material Z Zero requires Safe Z (${safeZ}mm) > 0mm.`,
          stepTarget: 3,
        });
      }
      if (safeZ > workZ) {
        issues.push({
          id: "safe-z-exceeds-z-travel",
          code: "Z_TRAVEL_EXCEEDED",
          severity: "error",
          title: "Safe Z exceeds machine Z travel",
          message: `Safe Z (${safeZ}mm) exceeds ${profile.name} maximum Z travel (${workZ}mm).`,
          stepTarget: 2,
        });
      }
    }

    if (unplacedCount > 0 && mode === "nesting") {
      issues.push({
        id: "unplaced-nested-parts",
        code: "NESTING_UNPLACED",
        severity: "error",
        title: `${unplacedCount} board${unplacedCount === 1 ? "" : "s"} could not fit on sheets`,
        message: "Increase max sheets, unlock constrained parts, or adjust sheet size so every selected part is nested.",
        stepTarget: 1,
      });
    }

    const enabledToolNumbers = new Set<number>();
    const aggressiveStepdownGroups = new Map<string, {
      toolNumber: number;
      opType: string;
      stepDown: number;
      diameter: number;
      count: number;
      sampleOp: CncOperationSpec;
      samplePartKey: string;
      samplePartName: string;
    }>();

    // 3. Per-part & per-operation tool, depth, reach, drill-unit & geometry checks
    for (const part of activeParts) {
      const pKey = partCanonicalKey(part);
      const ops = operationsByPart.get(pKey) ?? [];

      const partFitsDirect = part.w <= workX + 0.5 && part.h <= workY + 0.5;
      const partFitsAlongBed = part.h <= workX + 0.5 && part.w <= workY + 0.5;
      if (!partFitsDirect && !partFitsAlongBed) {
        issues.push({
          id: `part-oversize-${pKey}`,
          code: "PART_EXCEEDS_BED",
          severity: "error",
          title: `${part.name} exceeds machine bed`,
          message: `${part.name} (${part.w}×${part.h}mm) does not fit inside ${workX}×${workY}mm working bed.`,
          affectedPartKey: pKey,
          affectedPartName: part.name,
          stepTarget: 2,
        });
      }

      if (ops.some((o) => o.outdated)) {
        issues.push({
          id: `part-outdated-${pKey}`,
          code: "GEOMETRY_OUTDATED",
          severity: "warning",
          title: `${part.name} dimensions changed since last setup`,
          message: `Cabinet or panel geometry changed after manual CNC overrides on ${part.name}. Review and regenerate toolpaths in 2. Sequence & Simulate.`,
          affectedPartKey: pKey,
          affectedPartName: part.name,
          stepTarget: 4,
        });
      }

      if (mode === "point-to-point") {
        if (isBottomZ && safeZ <= part.thickness) {
          issues.push({
            id: `safe-z-too-low-ptp-${pKey}`,
            code: "SAFE_Z_COLLISION",
            severity: "error",
            title: "Safe Z clearance is below top of part",
            message: `Bottom-referenced controller (${controller}) requires Safe Z (${safeZ}mm) > part thickness (${part.thickness}mm).`,
            affectedPartKey: pKey,
            affectedPartName: part.name,
            stepTarget: 3,
          });
        } else if (!isBottomZ && safeZ <= 0) {
          issues.push({
            id: `safe-z-too-low-ptp-${pKey}`,
            code: "SAFE_Z_COLLISION",
            severity: "error",
            title: "Safe Z must be above material top",
            message: `Top-referenced Material Z Zero requires Safe Z (${safeZ}mm) > 0mm.`,
            affectedPartKey: pKey,
            affectedPartName: part.name,
            stepTarget: 3,
          });
        }
        if (safeZ > workZ) {
          issues.push({
            id: `safe-z-ptp-${pKey}`,
            code: "Z_TRAVEL_EXCEEDED",
            severity: "error",
            title: "Safe Z exceeds machine Z travel",
            message: `Safe Z (${safeZ}mm) exceeds ${profile.name} maximum Z travel (${workZ}mm).`,
            affectedPartKey: pKey,
            affectedPartName: part.name,
            stepTarget: 2,
          });
        }
      }

      for (const op of ops) {
        if (!op.enabled) continue;
        enabledToolNumbers.add(op.toolNumber);
        const tool = profile.tools.find((t) => t.toolNumber === op.toolNumber);

        // Edge boring vs Extension Drill Unit check
        if (op.type === "drill-edge") {
          const drillUnit = profile.extensionDrillUnit;
          if (!drillUnit?.enabled || !drillUnit.horizontalSpindles.some((s) => s.enabled)) {
            issues.push({
              id: `edge-drill-unsupported-${op.id}`,
              code: "EDGE_DRILL_UNSUPPORTED",
              severity: "error",
              title: `Horizontal edge boring unsupported on ${profile.name}`,
              message: `${part.name} → ${op.label} requires an enabled Extension Drill Set Unit with horizontal spindles. Switch to the 12-Tool ATC + Extension Drill Unit machine or disable edge boring.`,
              affectedPartKey: pKey,
              affectedPartName: part.name,
              affectedOperationId: op.id,
              stepTarget: 2,
            });
          }
        }

        if (!op.drillSpindleId) {
          if (!tool || !tool.enabled) {
            issues.push({
              id: `tool-disabled-${op.id}`,
              code: "TOOL_NOT_ENABLED",
              severity: "error",
              title: `Tool T${op.toolNumber} is disabled or missing`,
              message: `${part.name} → ${op.label} assigns T${op.toolNumber}, which is not enabled in the active Tool Library.`,
              affectedPartKey: pKey,
              affectedPartName: part.name,
              affectedOperationId: op.id,
              stepTarget: 3,
            });
          } else {
            if (!Number.isFinite(tool.diameter) || tool.diameter <= 0) {
              issues.push({
                id: `tool-dia-zero-${op.id}`,
                code: "TOOL_DIAMETER_INVALID",
                severity: "error",
                title: `Tool T${op.toolNumber} has invalid diameter`,
                message: `Configure a positive diameter for T${tool.toolNumber} (${tool.name}).`,
                affectedPartKey: pKey,
                affectedPartName: part.name,
                affectedOperationId: op.id,
                stepTarget: 3,
              });
            }
            if (!Number.isFinite(op.stepDown) || op.stepDown <= 0) {
              issues.push({
                id: `stepdown-zero-${op.id}`,
                code: "STEPDOWN_INVALID",
                severity: "error",
                title: `Invalid step-down on ${op.label}`,
                message: `Set step-down > 0 mm for T${op.toolNumber} on ${part.name}.`,
                affectedPartKey: pKey,
                affectedPartName: part.name,
                affectedOperationId: op.id,
                stepTarget: 3,
              });
            }
            if (tool.cuttingLength && op.depth > tool.cuttingLength + 0.5) {
              issues.push({
                id: `tool-reach-${op.id}`,
                code: "TOOL_CUTTING_LENGTH",
                severity: "error",
                title: `Cut depth exceeds tool flute length`,
                message: `${op.label} depth (${op.depth.toFixed(1)}mm) exceeds T${tool.toolNumber} cutting length (${tool.cuttingLength}mm).`,
                affectedPartKey: pKey,
                affectedPartName: part.name,
                affectedOperationId: op.id,
                stepTarget: 3,
              });
            }
            if (op.type === "groove" && tool.diameter > (op.grooveWidth ?? op.diameter) + 0.1) {
              issues.push({
                id: `groove-tool-too-wide-${op.id}`,
                code: "TOOL_TOO_LARGE",
                severity: "error",
                title: `Cutter wider than groove width`,
                message: `T${tool.toolNumber} (Ø${tool.diameter}mm) is wider than groove width (${op.grooveWidth ?? op.diameter}mm) on ${part.name}.`,
                affectedPartKey: pKey,
                affectedPartName: part.name,
                affectedOperationId: op.id,
                stepTarget: 3,
              });
            }
            if (tool.compatibleMaterials?.length && !tool.compatibleMaterials.includes(part.material)) {
              issues.push({
                id: `tool-mat-mismatch-${op.id}`,
                code: "MATERIAL_INCOMPATIBLE",
                severity: "warning",
                title: `Tool material compatibility warning`,
                message: `T${tool.toolNumber} (${tool.name}) is not marked compatible with ${part.material.toUpperCase()} on ${part.name}.`,
                affectedPartKey: pKey,
                affectedPartName: part.name,
                affectedOperationId: op.id,
                stepTarget: 3,
              });
            }
          }
        }

        // Excessive cutting depth vs panel thickness
        if (op.type !== "drill-edge" && op.depth > part.thickness + 1.5) {
          issues.push({
            id: `depth-excessive-${op.id}`,
            code: "DEPTH_EXCEEDS_STOCK",
            severity: "error",
            title: `Excessive cutting depth on ${part.name}`,
            message: `${op.label} cutting depth (${op.depth.toFixed(1)}mm) exceeds panel thickness (${part.thickness}mm) by more than 1.5mm spoilboard tolerance.`,
            affectedPartKey: pKey,
            affectedPartName: part.name,
            affectedOperationId: op.id,
            stepTarget: 3,
          });
        } else if (op.type !== "drill-edge" && op.type !== "profile" && op.type !== "cutout" && op.type !== "drill-through" && op.depth >= part.thickness) {
          issues.push({
            id: `blind-breakthrough-${op.id}`,
            code: "BLIND_OP_BREAKTHROUGH",
            severity: "warning",
            title: `Blind operation reaches full panel thickness`,
            message: `${op.label} depth (${op.depth.toFixed(1)}mm) will cut completely through ${part.thickness}mm ${part.name}.`,
            affectedPartKey: pKey,
            affectedPartName: part.name,
            affectedOperationId: op.id,
            stepTarget: 3,
          });
        }

        const assignedTool = profile.tools.find((t) => t.toolNumber === op.toolNumber);
        const isDrillTool = Boolean(op.drillSpindleId) || assignedTool?.kind === "drill";
        if (!isDrillTool && op.type !== "drill-edge" && op.stepDown > op.diameter * 2.5 && op.diameter > 0) {
          const gKey = `${op.toolNumber}:${op.type}:${op.stepDown}:${op.diameter}`;
          const existing = aggressiveStepdownGroups.get(gKey);
          if (existing) {
            existing.count += 1;
          } else {
            aggressiveStepdownGroups.set(gKey, {
              toolNumber: op.toolNumber,
              opType: op.type,
              stepDown: op.stepDown,
              diameter: op.diameter,
              count: 1,
              sampleOp: op,
              samplePartKey: pKey,
              samplePartName: part.name,
            });
          }
        }
      }
    }

    for (const grp of aggressiveStepdownGroups.values()) {
      issues.push({
        id: `aggressive-stepdown-T${grp.toolNumber}-${grp.opType}`,
        code: "AGGRESSIVE_STEPDOWN",
        severity: "warning",
        title: grp.count > 1
          ? `Aggressive step-down ratio (${grp.count} operations on T${grp.toolNumber})`
          : `Aggressive step-down ratio`,
        message: `${grp.sampleOp.label}${grp.count > 1 ? ` and ${grp.count - 1} similar` : ""} step-down (${grp.stepDown}mm) exceeds 2.5× cutter diameter (Ø${grp.diameter}mm). Consider smaller passes.`,
        affectedPartKey: grp.samplePartKey,
        affectedPartName: grp.samplePartName,
        affectedOperationId: grp.sampleOp.id,
        stepTarget: 3,
      });
    }

    // 3a. 10-point feed-rate safety gate for exact-rate / high-speed presets (e.g. Ø6mm @ 10,000 mm/min)
    if (resolvedTooling?.cutTool?.preserveExactRates) {
      const safety = evaluateFeedSafetyGate({
        tool: resolvedTooling.cutTool,
        profile,
        stockThicknessMm: activeSheet?.thickness,
        material: activeSheet?.material,
      });
      if (!safety.canProductionExport) {
        const isBlocked = safety.status === "blocked";
        issues.push({
          id: `feed-safety-${resolvedTooling.cutTool.toolNumber}`,
          code: isBlocked ? "FEED_SAFETY_BLOCKED" : "FEED_SAFETY_UNVERIFIED",
          severity: "error",
          title: isBlocked
            ? `T${resolvedTooling.cutTool.toolNumber} feed preset BLOCKED (limit exceeded)`
            : `T${resolvedTooling.cutTool.toolNumber} feed preset UNVERIFIED for production`,
          message: (isBlocked ? safety.blockers : safety.unverifiedReasons)[0] ?? "Complete the 10-point cutter safety checklist before production export.",
          stepTarget: 2,
        });
      }
    }
    if (
      activeSheet?.sheetLayoutHash &&
      activeSheet?.cncOutputHash &&
      activeSheet.sheetLayoutHash !== activeSheet.cncOutputHash
    ) {
      issues.push({
        id: `stale-cnc-output-${activeSheet.index}`,
        code: "STALE_CNC_OUTPUT",
        severity: "warning",
        title: "Toolpaths out of date after sheet/tool change",
        message: "This sheet's layout or assigned cutter changed after the last CNC generation. Regenerate toolpaths before exporting.",
        stepTarget: 4,
      });
    }

    // 3b. Syntec E60 truth-labeling checks (multi-tool ATC & unverified physical parameters)
    if (controller === "syntec-atc" || controller === "artcam-atc") {
      const runtimeTools =
        plannedToolOrder && plannedToolOrder.length > 0
          ? [...new Set(plannedToolOrder)]
          : Array.from(enabledToolNumbers).sort((a, b) => a - b);
      if (runtimeTools.length > 1) {
        const list = runtimeTools.map((n) => `T${n}`).join(" → ");
        const multiToolConfirmed = profile.verificationMap?.multiToolSequence === "confirmed";
        if (multiToolConfirmed) {
          issues.push({
            id: "syntec-multitool-confirmed",
            code: "SYNTEC_MULTITOOL_CONFIRMED",
            severity: "info",
            title: `Multi-tool ATC sequence (${list}) verified on ${profile.name}`,
            message: "Multi-tool tool-changes (no M6, G0 Z / M5 / G49 / T / G43 H / G0 park / M3) are confirmed on this machine profile (including live S1–S10 T4 → T6 runs on عزات). Still verify tool offsets after any tool library or ATC slot changes.",
            stepTarget: 2,
          });
        } else {
          issues.push({
            id: "syntec-multitool-unverified",
            code: "SYNTEC_MULTITOOL_UNVERIFIED",
            severity: "warning",
            title: `Multi-tool ATC sequence (${list}) is configured but unverified on ${profile.name}`,
            message: "This machine profile has not yet confirmed multi-tool tool-changes. The TOOLCHANGE block (G0 Z / M5 / G49 / T / G43 H / G0 home / M3, no M6) is proven on Syntec ATC · عزات (S1–S10 T4 → T6); dry-run above spoilboard before running unattended on this profile.",
            stepTarget: 2,
          });
        }
      }
      if (profile.verificationMap) {
        const unverifiedKeys = Object.entries(profile.verificationMap)
          .filter(([, level]) => level === "unverified")
          .map(([key]) => key);
        if (unverifiedKeys.length > 0) {
          issues.push({
            id: "syntec-specs-unverified",
            code: "SYNTEC_SPECS_UNVERIFIED",
            severity: "info",
            title: `${unverifiedKeys.length} physical Syntec E60 spec${unverifiedKeys.length === 1 ? "" : "s"} unverified`,
            message: `Parameters marked unverified (${unverifiedKeys.join(", ")}) should be confirmed against your Syntec E60 controller & table in Machine Setup Wizard.`,
            stepTarget: 2,
          });
        }
      }
    }
  }

  // 4. Existing sheet G-code issues (clamps, drawer slide interference, missing tool rates, etc.)
  sheetGcodeIssues.forEach((msg, i) => {
    issues.push({
      id: `sheet-gcode-issue-${i}`,
      code: "POST_CHECK",
      severity: "error",
      title: "Toolpath / Post-Processor Safety Blocker",
      message: msg,
      stepTarget: 5,
    });
  });

  // 4b. Strict zero-substitution required tool & compatibility checks
  if (resolvedTooling?.missingRequiredTool) {
    issues.push({
      id: "required-tool-missing",
      code: "REQUIRED_TOOL_MISSING",
      severity: "error",
      title: resolvedTooling.requiredBitMm
        ? `Required Ø${resolvedTooling.requiredBitMm}mm ATC tool unavailable`
        : "Required custom ATC tool unavailable",
      message:
        resolvedTooling.missingToolReason ??
        `The required cutter is missing or disabled in ${profile?.name ?? "the active machine profile"}. Export is blocked — no substitute bit was selected.`,
      stepTarget: 2,
    });
  }
  if (resolvedTooling?.incompatibleTools?.length) {
    resolvedTooling.incompatibleTools.forEach((msg, idx) => {
      issues.push({
        id: `required-tool-incompatible-${idx}`,
        code: "REQUIRED_TOOL_INCOMPATIBLE",
        severity: "error",
        title: "Incompatible cutting tool assigned",
        message: msg,
        stepTarget: 2,
      });
    });
  }
  if (isLegacySheetMeta) {
    issues.push({
      id: "legacy-sheet-meta",
      code: "LEGACY_SHEET_META",
      severity: "warning",
      title: "Legacy sheet metadata — review recommended",
      message:
        "This sheet was saved before per-sheet bit/margin manufacturing records existed. Re-run nesting or confirm bit, gap, and margin before cutting.",
      stepTarget: 3,
    });
  }

  // 4c. Scan emitted G-code for unsupported controller commands
  if (programText && programText.trim().length > 0) {
    const lines = programText.split(/\r?\n/);
    const unsupported: string[] = [];
    for (const raw of lines) {
      const line = raw.replace(/\(.*?\)|;.*$/g, "").trim().toUpperCase();
      if (!line || line === "%" || /^N\d+$/.test(line)) continue;
      if (controller === "grbl") {
        // GRBL does not natively support ATC tool changes (M6), canned cycles (G81-G89), or tool length comp (G43)
        if (/\b(M0?6|G43|G8[1-9])\b/.test(line)) {
          unsupported.push(line.slice(0, 48));
        }
      }
      if (/\b(G999|M999)\b/.test(line)) {
        unsupported.push(line.slice(0, 48));
      }
      if (unsupported.length >= 3) break;
    }
    if (unsupported.length > 0) {
      issues.push({
        id: "unsupported-gcode-commands",
        code: "UNSUPPORTED_GCODE_CMD",
        severity: controller === "grbl" ? "error" : "warning",
        title: `Unsupported ${controller.toUpperCase()} command${unsupported.length === 1 ? "" : "s"} detected`,
        message: `Generated program contains command(s) not verified for ${controller}: ${unsupported.join(" | ")}.`,
        stepTarget: 6,
      });
    }
  }

  // 4c-ii. Warn when +3 mm linear side slot or drawer bottom groove overhangs approach/cross sheet edges or neighboring parts
  if (activeSheet && activeSheet.placed.length > 0) {
    const margin = sheetMargin ?? activeSheet.effectiveMarginMm ?? 4.01;
    const sheetW = activeSheet.sheetW;
    const sheetH = activeSheet.sheetH;
    const EPS = 0.05;
    let overhangWarnCount = 0;

    for (let pi = 0; pi < activeSheet.placed.length; pi++) {
      const pp = activeSheet.placed[pi];
      const grooves = pp.part.grooves ?? [];
      if (!grooves.length) continue;
      const rot = effectiveRotDeg(pp);
      const mx = Boolean(pp.mirrorX);
      const my = Boolean(pp.mirrorY);

      for (let gi = 0; gi < grooves.length; gi++) {
        const g = grooves[gi];
        const isHoriz = Math.abs(g.x2 - g.x1) >= Math.abs(g.y2 - g.y1);
        const halfW = Math.max(0, (g.width || 0) / 2);

        // Collect only the exterior overhang sub-segments past the part edge.
        const tips: Array<[number, number, number, number]> = [];
        if (isHoriz) {
          const minX = Math.min(g.x1, g.x2);
          const maxX = Math.max(g.x1, g.x2);
          const yMid = (g.y1 + g.y2) / 2;
          if (minX < -EPS) tips.push([minX, yMid, 0, yMid]);
          if (maxX > pp.part.w + EPS) tips.push([pp.part.w, yMid, maxX, yMid]);
        } else {
          const minY = Math.min(g.y1, g.y2);
          const maxY = Math.max(g.y1, g.y2);
          const xMid = (g.x1 + g.x2) / 2;
          if (minY < -EPS) tips.push([xMid, minY, xMid, 0]);
          if (maxY > pp.part.h + EPS) tips.push([xMid, pp.part.h, xMid, maxY]);
        }
        if (!tips.length) continue;

        const grooveLabel = g.kind === "slot" ? "linear side slot" : "drawer groove";
        let edgeHit: string | null = null;
        let neighborHit: string | null = null;

        for (const [lx1, ly1, lx2, ly2] of tips) {
          const [rx1, ry1] = transformLocalPoint(lx1, ly1, pp.part.w, pp.part.h, rot, mx, my);
          const [rx2, ry2] = transformLocalPoint(lx2, ly2, pp.part.w, pp.part.h, rot, mx, my);
          const sx1 = pp.x + margin + rx1;
          const sy1 = pp.y + margin + ry1;
          const sx2 = pp.x + margin + rx2;
          const sy2 = pp.y + margin + ry2;
          const sheetHoriz = Math.abs(sx2 - sx1) >= Math.abs(sy2 - sy1);
          const minSX = Math.min(sx1, sx2) - (sheetHoriz ? 0 : halfW);
          const maxSX = Math.max(sx1, sx2) + (sheetHoriz ? 0 : halfW);
          const minSY = Math.min(sy1, sy2) - (sheetHoriz ? halfW : 0);
          const maxSY = Math.max(sy1, sy2) + (sheetHoriz ? halfW : 0);

          if (!edgeHit) {
            if (minSX < -EPS || minSY < -EPS || maxSX > sheetW + EPS || maxSY > sheetH + EPS) {
              edgeHit = `sheet edge (margin ${margin.toFixed(2)} mm)`;
            }
          }
          if (!neighborHit) {
            for (let oi = 0; oi < activeSheet.placed.length; oi++) {
              if (oi === pi) continue;
              const other = activeSheet.placed[oi];
              const ox0 = other.x + margin;
              const oy0 = other.y + margin;
              const ox1 = ox0 + other.w;
              const oy1 = oy0 + other.h;
              if (maxSX > ox0 + EPS && minSX < ox1 - EPS && maxSY > oy0 + EPS && minSY < oy1 - EPS) {
                neighborHit = other.part.name;
                break;
              }
            }
          }
        }

        if (edgeHit || neighborHit) {
          overhangWarnCount++;
          const detail = [
            edgeHit ? `extends past ${edgeHit}` : null,
            neighborHit ? `overlaps neighboring part "${neighborHit}"` : null,
          ]
            .filter(Boolean)
            .join(" and ");
          issues.push({
            id: `groove-overhang-${pi}-${gi}`,
            code: "GROOVE_OVERHANG_CLEARANCE",
            severity: "warning",
            title: `${pp.part.name}: ${grooveLabel} overhang clearance`,
            message: `The extended ${grooveLabel} tip on "${pp.part.name}" ${detail}. Verify sheet placement or increase margin/gap before cutting.`,
            affectedPartKey: partCanonicalKey(pp.part),
            affectedPartName: pp.part.name,
            stepTarget: 3,
          });
          if (overhangWarnCount >= 12) break;
        }
      }
      if (overhangWarnCount >= 12) break;
    }
  }

  // 4c-iii. Warn when any grooved drawer side has its groove-nearest edge facing visual bottom or left
  if (activeSheet && activeSheet.placed.length > 0) {
    const misorientedGrooves = findMisorientedDrawerGroovesOnSheet(activeSheet, nestFrom ?? "bottom left");
    if (misorientedGrooves.length > 0) {
      const previewNames = misorientedGrooves
        .slice(0, 3)
        .map((m) => `${m.partName} (${m.grooveEdge})`)
        .join(", ");
      const extra = misorientedGrooves.length > 3 ? ` +${misorientedGrooves.length - 3} more` : "";
      issues.push({
        id: "drawer-groove-orientation",
        code: "DRAWER_GROOVE_ORIENTATION",
        severity: "warning",
        title: `${misorientedGrooves.length} drawer side groove${misorientedGrooves.length === 1 ? "" : "s"} facing bottom/left`,
        message: `${previewNames}${extra}. Click Fix 180° to flip in place toward visual top or right without moving any part or affecting neighbors.`,
        affectedPartName: misorientedGrooves[0].partName,
        stepTarget: 3,
      });
    }
  }

  // 4d. Honest NOT VERIFIED disclosures (never show fake green checkmarks)
  if (!clampFixturesConfigured) {
    notVerifiedChecks.push({
      id: "nv-physical-clamps",
      label: "Physical clamp & pod collisions",
      reason: "No physical clamp/fixture geometry modeled — verify hold-down positions on the machine bed.",
    });
  }
  const activeCut = resolvedTooling?.cutTool;
  if (activeCut && (!activeCut.cuttingLength || activeCut.cuttingLength <= 0)) {
    notVerifiedChecks.push({
      id: "nv-tool-flute-length",
      label: `T${activeCut.toolNumber} cutting flute length`,
      reason: "Flute length is unset in the Tool Library — confirm bit clears full stock thickness.",
    });
  }
  notVerifiedChecks.push({
    id: "nv-controller-runtime",
    label: "Live controller motion & collet runout",
    reason: "Digital preview parses geometry/G-code only; run a controlled dry-run on the physical router before production.",
  });
  if (profile && (!profile.workAreaX || !profile.workAreaY || !profile.workAreaZ)) {
    notVerifiedChecks.push({
      id: "nv-travel-limits",
      label: "Physical machine travel envelope",
      reason: "One or more machine axis travel limits are unset in Machine Settings.",
    });
  }

  // 5. Helpful status/info notes
  if (!hasGeneratedToolpaths && activeParts.length > 0) {
    issues.push({
      id: "info-generate-pending",
      code: "TOOLPATHS_PENDING",
      severity: "info",
      title: "Toolpath generation pending",
      message: "Open 2. Sequence & Simulate to generate and inspect multi-pass toolpaths.",
      stepTarget: 4,
    });
  } else if (!hasSimulated && activeParts.length > 0) {
    issues.push({
      id: "info-sim-unrun",
      code: "SIMULATION_PENDING",
      severity: "info",
      title: "Simulation preview not yet played",
      message: "Run 2. Sequence & Simulate to visually inspect cut sequence, rapid heights, and boring operations before exporting.",
      stepTarget: 5,
    });
  }

  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");
  const infos = issues.filter((i) => i.severity === "info");

  return {
    issues,
    errors,
    warnings,
    infos,
    notVerifiedChecks,
    canExport: errors.length === 0 && activeParts.length > 0,
    verifiedAtIso: new Date().toISOString(),
  };
}

export interface SheetManufacturingRecord {
  sheetIndex: number;
  sheetNumber: number;
  material: string;
  thicknessMm: number;
  sheetW: number;
  sheetH: number;
  partCount: number;
  utilizationPct: number;
  recommendedCutBitMm: number | null;
  actualToolNumber: number | null;
  actualToolDiameterMm: number | null;
  effectiveGapMm: number | null;
  effectiveMarginMm: number | null;
  headroomX: boolean;
  headroomY: boolean;
  bitDecisionReason: string;
  missingRequiredTool: boolean;
  incompatibleTools: string[];
  validationStatus: "green" | "amber" | "red";
  errorCount: number;
  warningCount: number;
  notVerifiedCount: number;
  controller: CncController;
  machineProfileId: string | null;
  machineProfileName: string | null;
  archivePath?: string;
  revisionHash: string;
  generatedAtIso: string;
}

/**
 * Deterministic lightweight revision fingerprint (FNV-1a 32-bit hex) so the UI
 * can detect when sheet layout, tooling, machining parameters, machine profile,
 * or post-processor changed after the last validation or export.
 */
export function computeCncRevisionHash(payload: unknown): string {
  const str = JSON.stringify(payload);
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function buildSheetManufacturingRecord(params: {
  sheet: Sheet;
  controller: CncController;
  profile: MachineToolProfile | undefined;
  resolvedTooling: ResolvedJobTooling;
  effectiveGapMm: number | null;
  effectiveMarginMm: number | null;
  validationReport: CncValidationReport;
  revisionHash: string;
}): SheetManufacturingRecord {
  const {
    sheet,
    controller,
    profile,
    resolvedTooling,
    effectiveGapMm,
    effectiveMarginMm,
    validationReport,
    revisionHash,
  } = params;
  const errorCount = validationReport.errors.length;
  const warningCount = validationReport.warnings.length;
  const validationStatus: "green" | "amber" | "red" =
    errorCount > 0 ? "red" : warningCount > 0 ? "amber" : "green";
  const utilPct = Number(((sheet.util <= 1 ? sheet.util * 100 : sheet.util) || 0).toFixed(1));
  return {
    sheetIndex: sheet.index,
    sheetNumber: sheet.index + 1,
    material: sheet.material,
    thicknessMm: sheet.thickness,
    sheetW: sheet.sheetW,
    sheetH: sheet.sheetH,
    partCount: sheet.placed.length,
    utilizationPct: utilPct,
    recommendedCutBitMm: sheet.recommendedCutBitMm ?? resolvedTooling.requiredBitMm ?? null,
    actualToolNumber: resolvedTooling.cutTool?.toolNumber ?? null,
    actualToolDiameterMm: resolvedTooling.cutTool?.diameter ?? null,
    effectiveGapMm,
    effectiveMarginMm,
    headroomX: Boolean(sheet.headroomX),
    headroomY: Boolean(sheet.headroomY),
    bitDecisionReason: sheet.bitDecisionReason ?? "",
    missingRequiredTool: resolvedTooling.missingRequiredTool,
    incompatibleTools: [...resolvedTooling.incompatibleTools],
    validationStatus,
    errorCount,
    warningCount,
    notVerifiedCount: validationReport.notVerifiedChecks.length,
    controller,
    machineProfileId: profile?.id ?? null,
    machineProfileName: profile?.name ?? null,
    revisionHash,
    generatedAtIso: new Date().toISOString(),
  };
}

