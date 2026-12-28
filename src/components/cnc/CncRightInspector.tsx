import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Cpu,
  Drill,
  FlipHorizontal2,
  FlipVertical2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  SlidersHorizontal,
  Trash2,
  Unlock,
  Wrench,
} from "lucide-react";
import type {
  Cabinet,
  CncCompensationMode,
  CncController,
  CncCutDirection,
  CncEntryStrategy,
  CncHoldDownMode,
  CncMaterialZZero,
  CncOperationSpec,
  CncOperationType,
  CncPanelFace,
  CncParkMode,
  CncWorkOffset,
  CncWorkflowMode,
  MachineToolProfile,
  Part,
  Settings,
} from "../../types";
import { effectiveRotDeg, formatSheetBitReason, isCncPlacementLocked, resolveSheetCutParams, type RotDeg, type Sheet, type SheetPlacementAudit } from "../../lib/nesting";
import { formatPlacementTransformBadge } from "../../lib/sheetMirror";
import type { Toolpath, WorkOrigin } from "../../lib/toolpath";
import type { CncValidationReport } from "../../lib/cncValidation";
import {
  ATC_CLAMP_HOLE_DIAMETER,
  ATC_DRILL_UNIT_MACHINE_ID,
  BUILTIN_MACHINE_PRESETS,
  IZZAT_MACHINE_PROFILE_ID,
  QARNAWI_MACHINE_PROFILE_ID,
  SYNTEC_E60_VERIFIED_MACHINE_ID,
  type ResolvedJobTooling,
} from "../../lib/atcTools";
import { cncProfileStartNodePoints } from "../../lib/gcode";
import { partCanonicalKey } from "../../lib/camEngine";
import { getCabinetTypeInfo } from "../../lib/workshopTypes";
import { InfoTip } from "../InfoTip";
import type { CncSelectionTarget, CncPrimaryStepId } from "./cncTypes";
import { pathLength } from "./cncTypes";
import { CncExportPanel } from "./CncExportPanel";
import { Btn } from "../ui";

function fmtDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return "—";
  const rounded = Math.round(seconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  if (mins <= 0) return `${secs}s`;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

export function CncRightInspector({
  step,
  mode,
  basicMode,
  onToggleBasicMode,
  selection: _selection,
  cabinets = [],
  profile,
  settings,
  onSelectPresetMachine,
  onOpenMachineModal,
  onOpenToolLibrary,
  activePart,
  activePartKey,
  partOps,
  selectedOperation,
  onUpdateOperation,
  onDeleteCustomOperation,
  onAddCustomOperation,
  onAutoSelectToolsForPart,
  onRegenerateOutdatedForPart,
  isPartLocked,
  onToggleLockPart,
  lockedPlacements = {},
  placedSheet,
  allSheets,
  paths,
  partOrder,
  startNodesByPart,
  defaultStartNodes,
  focusBoard,
  onFocusBoard,
  onMovePartOrder,
  onRestoreNestOrder,
  onRestoreNestLayout,
  onReNestUnlocked,
  onSetPartPlacement,
  placementAudit,
  materialZipBlockedReason,
  projectZipBlockedReason,
  onJumpToRed,
  onPullInside,
  onUndoPlacement,
  canUndoPlacement = false,
  isSheetFrozen = false,
  onMirrorSheet,
  onResetSheetMirror,
  onTransformPlacedPart,
  onResetPartTransform,
  onResetPartStartNode,
  arrangeSequenceActive = false,
  onToggleArrangeSequence,
  applyStartNodeToSimilar,
  onToggleApplyStartNodeSimilar,
  // Setup & Safety controls
  postController,
  onChangePostController,
  safeZ,
  onChangeSafeZ,
  spindleRpm,
  onChangeSpindleRpm,
  rpmVerified,
  onChangeRpmVerified,
  grooveDepth,
  onChangeGrooveDepth,
  holdDownMode,
  onChangeHoldDownMode,
  onionSkinMm,
  onChangeOnionSkinMm,
  tabCount,
  onChangeTabCount,
  tabWidth,
  onChangeTabWidth,
  tabThickness,
  onChangeTabThickness,
  origin,
  onChangeOrigin,
  workOffset,
  onChangeWorkOffset,
  materialZZero,
  parkMode,
  onChangeParkMode,
  machineHomeX,
  onChangeMachineHomeX,
  machineHomeY,
  onChangeMachineHomeY,
  machineParkZ,
  onChangeMachineParkZ,
  rampEnabled,
  onChangeRampEnabled,
  rampLengthMm,
  onChangeRampLengthMm,
  useCannedDrill,
  onChangeUseCannedDrill,
  exactStopG61,
  onChangeExactStopG61,
  vacuumControl,
  onChangeVacuumControl,
  optimizeRapids,
  onChangeOptimizeRapids,
  screwHolesEnabled,
  onChangeScrewHolesEnabled,
  clampDrillTools,
  screwHoleToolNumber,
  onChangeScrewHoleToolNumber,
  screwHoleDepth,
  onChangeScrewHoleDepth,
  screwDrillVerified,
  onChangeScrewDrillVerified,
  isQarnawiMode = false,
  qarnawiBottomClampHolesEnabled = false,
  onChangeQarnawiBottomClampHolesEnabled,
  qarnawiBottomClampStatus = null,
  slowLastPartCutEnabled = false,
  onChangeSlowLastPartCutEnabled,
  slowLastPartStatus = null,
  onSaveTabSettings,
  // Export props
  clampAxis,
  program,
  programExtension,
  validationReport,
  acknowledged,
  setAcknowledged,
  batchAcknowledged,
  setBatchAcknowledged,
  onDownloadCurrent,
  onDownloadAllSheets,
  totalProjectSheets,
  onDownloadAllProjectZip,
  batchExportMessage,
  estimatedSeconds,
  sheetLabel,
  cutSheetCount,
  includeCutSheets,
  onChangeIncludeCutSheets,
  exportableMaterialCount,
  exportableProjectCount,
  resolvedTooling,
  onValidateProgram,
  exportRevisionHash,
  isExportStale,
  onCopyNc,
}: {
  step: CncPrimaryStepId;
  mode: CncWorkflowMode;
  basicMode: boolean;
  onToggleBasicMode: () => void;
  selection: CncSelectionTarget;
  cabinets?: Cabinet[];
  profile: MachineToolProfile | undefined;
  settings: Settings;
  onSelectPresetMachine: (presetId: string) => void;
  onOpenMachineModal: () => void;
  onOpenToolLibrary: () => void;
  activePart: Part | null;
  activePartKey: string | null;
  partOps: CncOperationSpec[];
  selectedOperation: CncOperationSpec | null;
  onUpdateOperation: (opId: string, patch: Partial<CncOperationSpec>) => void;
  onDeleteCustomOperation: (partKey: string, opId: string) => void;
  onAddCustomOperation: (partKey: string, type: CncOperationType) => void;
  onAutoSelectToolsForPart?: (partKey: string) => void;
  onRegenerateOutdatedForPart: (partKey: string) => void;
  isPartLocked: boolean;
  onToggleLockPart: (partKey: string, instanceKey?: string) => void;
  lockedPlacements?: Record<string, { partKey?: string; instanceKey?: string; sheetIndex: number; x: number; y: number }>;
  placedSheet: Sheet | null;
  allSheets: Sheet[];
  paths: Toolpath[];
  partOrder: number[];
  startNodesByPart: Record<number, number>;
  defaultStartNodes?: Record<number, number>;
  focusBoard: number | null;
  onFocusBoard: (idx: number | null) => void;
  onMovePartOrder: (idx: number, delta: -1 | 1) => void;
  onRestoreNestOrder: () => void;
  onRestoreNestLayout: () => void;
  onReNestUnlocked: () => void;
  onSetPartPlacement: (idx: number, x: number, y: number) => void;
  placementAudit?: SheetPlacementAudit;
  materialZipBlockedReason?: string | null;
  projectZipBlockedReason?: string | null;
  onJumpToRed?: () => void;
  onPullInside?: () => void;
  onUndoPlacement?: () => void;
  canUndoPlacement?: boolean;
  isSheetFrozen?: boolean;
  onMirrorSheet?: (axis: "x" | "y") => void;
  onResetSheetMirror?: () => void;
  onTransformPlacedPart?: (partIndex: number, next: { rotDeg?: RotDeg; mirrorX?: boolean; mirrorY?: boolean }) => void;
  onResetPartTransform?: (partIndex: number) => void;
  onResetPartStartNode?: (partIndex: number) => void;
  arrangeSequenceActive?: boolean;
  onToggleArrangeSequence?: () => void;
  applyStartNodeToSimilar: boolean;
  onToggleApplyStartNodeSimilar: (v: boolean) => void;
  postController: CncController;
  onChangePostController: (c: CncController) => void;
  safeZ: number;
  onChangeSafeZ: (v: number) => void;
  spindleRpm: number;
  onChangeSpindleRpm: (v: number) => void;
  rpmVerified: boolean;
  onChangeRpmVerified: (v: boolean) => void;
  grooveDepth: number;
  onChangeGrooveDepth: (v: number) => void;
  holdDownMode: CncHoldDownMode;
  onChangeHoldDownMode: (m: CncHoldDownMode) => void;
  onionSkinMm: number;
  onChangeOnionSkinMm: (v: number) => void;
  tabCount: number;
  onChangeTabCount: (v: number) => void;
  tabWidth: number;
  onChangeTabWidth: (v: number) => void;
  tabThickness: number;
  onChangeTabThickness: (v: number) => void;
  origin: WorkOrigin;
  onChangeOrigin: (o: WorkOrigin) => void;
  workOffset: CncWorkOffset;
  onChangeWorkOffset: (w: CncWorkOffset) => void;
  materialZZero: CncMaterialZZero;
  parkMode: CncParkMode;
  onChangeParkMode: (p: CncParkMode) => void;
  machineHomeX: number;
  onChangeMachineHomeX: (v: number) => void;
  machineHomeY: number;
  onChangeMachineHomeY: (v: number) => void;
  machineParkZ: number;
  onChangeMachineParkZ: (v: number) => void;
  rampEnabled: boolean;
  onChangeRampEnabled: (v: boolean) => void;
  rampLengthMm: number;
  onChangeRampLengthMm: (v: number) => void;
  useCannedDrill: boolean;
  onChangeUseCannedDrill: (v: boolean) => void;
  exactStopG61: boolean;
  onChangeExactStopG61: (v: boolean) => void;
  vacuumControl: boolean;
  onChangeVacuumControl: (v: boolean) => void;
  optimizeRapids: boolean;
  onChangeOptimizeRapids: (v: boolean) => void;
  screwHolesEnabled: boolean;
  onChangeScrewHolesEnabled: (v: boolean) => void;
  clampDrillTools: MachineToolProfile["tools"];
  screwHoleToolNumber: number;
  onChangeScrewHoleToolNumber: (v: number) => void;
  screwHoleDepth: number;
  onChangeScrewHoleDepth: (v: number) => void;
  screwDrillVerified: boolean;
  onChangeScrewDrillVerified: (v: boolean) => void;
  isQarnawiMode?: boolean;
  qarnawiBottomClampHolesEnabled?: boolean;
  onChangeQarnawiBottomClampHolesEnabled?: (v: boolean) => void;
  qarnawiBottomClampStatus?: { tone: "ok" | "warn"; text: string } | null;
  slowLastPartCutEnabled?: boolean;
  onChangeSlowLastPartCutEnabled?: (v: boolean) => void;
  slowLastPartStatus?: string | null;
  onSaveTabSettings: () => void;
  clampAxis: "X" | "Y";
  program: string;
  programExtension: string;
  validationReport: CncValidationReport;
  acknowledged: boolean;
  setAcknowledged: (v: boolean) => void;
  batchAcknowledged: boolean;
  setBatchAcknowledged: (v: boolean) => void;
  onDownloadCurrent: () => void;
  onDownloadAllSheets: () => void;
  totalProjectSheets?: number;
  onDownloadAllProjectZip?: () => void;
  batchExportMessage: string;
  estimatedSeconds: number | null;
  sheetLabel?: string;
  cutSheetCount?: number;
  includeCutSheets?: boolean;
  onChangeIncludeCutSheets?: (v: boolean) => void;
  exportableMaterialCount?: number;
  exportableProjectCount?: number;
  resolvedTooling?: ResolvedJobTooling;
  onValidateProgram?: () => void;
  exportRevisionHash?: string;
  isExportStale?: boolean;
  onCopyNc?: () => Promise<string | null | void> | void;
}) {
  const [tab, setTab] = useState<"setup" | "inspect" | "export">("setup");
  const [orderSearch, setOrderSearch] = useState("");
  useEffect(() => {
    if (step === "export") setTab("export");
    else if (step === "setup") setTab("setup");
    else if (selectedOperation || focusBoard != null) setTab("inspect");
  }, [step, selectedOperation, focusBoard]);
  const effectiveTab = tab;

  const cabById = useMemo(() => new Map<string, Cabinet>(cabinets.map((c) => [c.id, c])), [cabinets]);
  const isOutdatedPart = partOps.some((o) => o.outdated);
  const outdatedPartCount = partOps.filter((o) => o.outdated).length;
  const drillUnit = profile?.extensionDrillUnit;
  const isSyntecPost = postController === "syntec-atc" || postController === "artcam-atc";
  const isSyntecBottomRef = isSyntecPost && materialZZero === "bottom";
  const activeStockThk =
    mode === "point-to-point"
      ? (activePart?.thickness ?? settings.bodyThk)
      : (placedSheet?.thickness ?? settings.bodyThk);

  const errCount = validationReport.errors.length;
  const warnCount = validationReport.warnings.length;
  const totalCutLenMm = useMemo(() => paths.reduce((sum, p) => sum + pathLength(p), 0), [paths]);
  const uniqueToolCount = useMemo(() => new Set(paths.map((p) => p.toolNumber)).size, [paths]);

  const activeCabType = activePart ? cabById.get(activePart.cabId)?.type : undefined;
  const activeCabTypeInfo = activeCabType ? getCabinetTypeInfo(activeCabType) : null;

  const filteredOrderEntries = useMemo(() => {
    if (!placedSheet) return [];
    const q = orderSearch.trim().toLowerCase();
    return partOrder
      .map((partIndex, orderIdx) => ({ partIndex, orderIdx, placed: placedSheet.placed[partIndex] }))
      .filter((row) => {
        if (!row.placed) return false;
        if (!q) return true;
        const cabType = cabById.get(row.placed.part.cabId)?.type;
        const tLabel = cabType ? getCabinetTypeInfo(cabType).label : "";
        return `${row.placed.part.name} ${row.placed.part.cabName} ${tLabel} #${row.placed.part.partNumber ?? ""}`.toLowerCase().includes(q);
      });
  }, [placedSheet, partOrder, orderSearch, cabById]);

  return (
    <aside
      className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-slate-50/80 dark:bg-[#1a1714]"
      aria-label="CNC Context Inspector"
    >
      {/* Inspector Header & Sub-Tabs with Live Status Badges */}
      <div className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-white/[0.08] bg-slate-100/90 dark:bg-[#201c18] px-2.5 py-2">
        <div className="flex items-center gap-0.5 rounded-[5px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-black/25 p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setTab("setup")}
            className={`inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1 font-semibold whitespace-nowrap shrink-0 transition-colors ${
              effectiveTab === "setup" ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950" : "text-ink-300 hover:text-ink-100"
            }`}
          >
            <span>Setup</span>
            {!rpmVerified && (
              <span
                className={`inline-block h-1.5 w-1.5 rounded-full ${effectiveTab === "setup" ? "bg-amber-200 dark:bg-amber-950" : "bg-amber-500"}`}
                title="Spindle RPM verification pending"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab("inspect")}
            className={`inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1 font-semibold whitespace-nowrap shrink-0 transition-colors ${
              effectiveTab === "inspect" ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950" : "text-ink-300 hover:text-ink-100"
            }`}
          >
            <span>Inspect</span>
            {outdatedPartCount > 0 ? (
              <span className="rounded bg-amber-500 px-1 text-[9.5px] font-bold text-white leading-tight">
                {outdatedPartCount}
              </span>
            ) : activePart && partOps.length > 0 ? (
              <span className={`font-mono text-[9.5px] tabular-nums ${effectiveTab === "inspect" ? "opacity-85" : "text-ink-400"}`}>
                {partOps.filter((o) => o.enabled).length}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            onClick={() => setTab("export")}
            className={`inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1 font-semibold whitespace-nowrap shrink-0 transition-colors ${
              effectiveTab === "export" ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950" : "text-ink-300 hover:text-ink-100"
            }`}
          >
            <span>Export</span>
            {errCount > 0 ? (
              <span className="rounded bg-red-600 px-1 text-[9.5px] font-bold text-white leading-tight">
                {errCount}
              </span>
            ) : warnCount > 0 ? (
              <span className="rounded bg-amber-500 px-1 text-[9.5px] font-bold text-white leading-tight">
                {warnCount}
              </span>
            ) : (
              <CheckCircle2 size={11} className={effectiveTab === "export" ? "text-emerald-200 dark:text-emerald-950" : "text-emerald-600 dark:text-emerald-400"} />
            )}
          </button>
        </div>
        <button
          type="button"
          onClick={onToggleBasicMode}
          className="inline-flex items-center gap-1 rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-black/30 px-2 py-1 text-[10.5px] font-medium text-ink-200 hover:border-sky-500/50 whitespace-nowrap shrink-0"
          title="Switch between Basic guided settings and full Advanced CAM parameters"
        >
          <SlidersHorizontal size={12} />
          {basicMode ? "Basic" : "Advanced"}
        </button>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        {effectiveTab === "export" ? (
          <CncExportPanel
            mode={mode}
            profile={profile}
            postController={postController}
            onChangePostController={onChangePostController}
            settings={settings}
            sheet={placedSheet}
            allSheets={allSheets}
            activePart={activePart}
            clampAxis={clampAxis}
            program={program}
            programExtension={programExtension}
            validationReport={validationReport}
            workOffset={workOffset}
            acknowledged={acknowledged}
            setAcknowledged={setAcknowledged}
            batchAcknowledged={batchAcknowledged}
            setBatchAcknowledged={setBatchAcknowledged}
            rpmVerified={rpmVerified}
            onDownloadCurrent={onDownloadCurrent}
            onDownloadAllSheets={onDownloadAllSheets}
            totalProjectSheets={totalProjectSheets}
            onDownloadAllProjectZip={onDownloadAllProjectZip}
            onUseReadySyntecPreset={() => onSelectPresetMachine("syntec-e60-atc-verified")}
            batchExportMessage={batchExportMessage}
            estimatedSeconds={estimatedSeconds}
            sheetLabel={sheetLabel}
            cutSheetCount={cutSheetCount}
            includeCutSheets={includeCutSheets}
            onChangeIncludeCutSheets={onChangeIncludeCutSheets}
            exportableMaterialCount={exportableMaterialCount}
            exportableProjectCount={exportableProjectCount}
            exportRevisionHash={exportRevisionHash}
            isExportStale={isExportStale}
            onValidateProgram={onValidateProgram}
            onCopyNc={onCopyNc}
            materialZipBlockedReason={materialZipBlockedReason}
            projectZipBlockedReason={projectZipBlockedReason}
            onJumpToRed={onJumpToRed}
            onPullInside={onPullInside}
            onUndoPlacement={onUndoPlacement}
            canUndoPlacement={canUndoPlacement}
          />
        ) : effectiveTab === "inspect" ? (
          <div className="p-3 space-y-3">
            {/* Blocking Required-Tool Alert (Zero Silent Substitution) */}
            {(resolvedTooling?.missingRequiredTool || (resolvedTooling?.incompatibleTools.length ?? 0) > 0) && (
              <div
                className="rounded-[6px] border border-red-500/60 bg-red-50 dark:bg-red-500/12 p-2.5 text-[11px] text-red-900 dark:text-red-200 space-y-2"
                role="alert"
              >
                <div className="flex items-start gap-1.5 font-semibold">
                  <AlertTriangle size={13} className="shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                  <span>
                    {resolvedTooling?.missingRequiredTool
                      ? `Required ${resolvedTooling.requiredBitMm ? `Ø${resolvedTooling.requiredBitMm}mm ` : ""}ATC Tool Unavailable — Export Blocked`
                      : "Incompatible Cutting Tool Assigned — Export Blocked"}
                  </span>
                </div>
                <p className="text-[10.5px] leading-snug">
                  {resolvedTooling?.missingToolReason || resolvedTooling?.incompatibleTools[0]}
                </p>
                <button
                  type="button"
                  onClick={onOpenToolLibrary}
                  className="inline-flex items-center gap-1 rounded-[4px] border border-red-600/50 bg-white dark:bg-black/30 px-2 py-1 text-[10.5px] font-semibold text-red-800 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-500/20"
                >
                  <Wrench size={11} /> Open Tool Library
                </button>
              </div>
            )}

            {/* Quick Sheet / Job Manufacturing Overview */}
            {mode === "nesting" && placedSheet && (() => {
              const cp = resolveSheetCutParams(placedSheet, settings);
              const cutTool = resolvedTooling?.cutTool;
              const passCount = cutTool && cutTool.maxStepDown > 0
                ? Math.max(1, Math.ceil(placedSheet.thickness / cutTool.maxStepDown))
                : null;
              return (
                <div className="rounded-[6px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#1e1b18] p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[11.5px] font-semibold text-ink-100 truncate">
                        {sheetLabel || `Sheet ${placedSheet.index + 1}`}
                      </span>
                      <span
                        className={`shrink-0 rounded-[3px] border px-1.5 py-px font-mono text-[9.5px] font-bold tabular-nums ${
                          resolvedTooling?.missingRequiredTool
                            ? "border-red-500/60 bg-red-50 text-red-700 dark:bg-red-950/75 dark:text-red-200"
                            : cp.bitMm === 6
                              ? "border-teal-600/45 bg-teal-50/90 text-teal-900 dark:border-teal-400/45 dark:bg-teal-950/80 dark:text-teal-200"
                              : "border-amber-600/45 bg-amber-50/90 text-amber-900 dark:border-amber-400/45 dark:bg-amber-950/75 dark:text-amber-200"
                        }`}
                        title={`${formatSheetBitReason(placedSheet.bitDecisionReason)} · Gap ${cp.gapMm.toFixed(2)}mm · Margin ${cp.marginMm.toFixed(2)}mm`}
                      >
                        Ø{cp.bitMm}mm{cutTool ? ` · T${cutTool.toolNumber}` : resolvedTooling?.missingRequiredTool ? " · MISSING" : ""}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-ink-300 shrink-0 tabular-nums">
                      <Clock size={11} className="text-ink-400" />
                      {fmtDuration(estimatedSeconds)}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 font-mono text-[10.5px] tabular-nums">
                    <div className="rounded-[4px] border border-slate-200/80 dark:border-white/[0.06] bg-slate-50/70 dark:bg-black/20 px-2 py-1">
                      <span className="block text-[9px] font-sans text-ink-400">Parts / Thk</span>
                      <strong className="text-ink-100">{placedSheet.placed.length}p · {placedSheet.thickness}mm</strong>
                    </div>
                    <div className="rounded-[4px] border border-slate-200/80 dark:border-white/[0.06] bg-slate-50/70 dark:bg-black/20 px-2 py-1">
                      <span className="block text-[9px] font-sans text-ink-400">Yield</span>
                      <strong className="text-ink-100">{(placedSheet.util * 100).toFixed(1)}%</strong>
                    </div>
                    <div className="rounded-[4px] border border-slate-200/80 dark:border-white/[0.06] bg-slate-50/70 dark:bg-black/20 px-2 py-1">
                      <span className="block text-[9px] font-sans text-ink-400">Cut Len</span>
                      <strong className="text-ink-100">{(totalCutLenMm / 1000).toFixed(1)}m</strong>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 border-t border-slate-200/70 dark:border-white/[0.06] pt-1.5 font-mono text-[10px] tabular-nums text-ink-300">
                    <div>Gap <strong className="text-ink-100">{cp.gapMm.toFixed(2)}mm</strong></div>
                    <div>Margin <strong className="text-ink-100">{cp.marginMm.toFixed(2)}mm</strong></div>
                    <div>Headroom <strong className="text-ink-100">{placedSheet.headroomX && placedSheet.headroomY ? "+10X / +10Y" : placedSheet.headroomX ? "+10X only" : placedSheet.headroomY ? "+10Y only" : "Tight"}</strong></div>
                    <div>Depth / Passes <strong className="text-ink-100">{placedSheet.thickness}mm / {passCount ?? "—"}</strong></div>
                    <div>Feed <strong className="text-ink-100">{cutTool?.feedRate ? `${Math.round(cutTool.feedRate)}` : "—"}</strong></div>
                    <div>Plunge <strong className="text-ink-100">{cutTool?.plungeRate ? `${Math.round(cutTool.plungeRate)}` : "—"}</strong></div>
                    <div className="col-span-2 flex items-center justify-between gap-2">
                      <span>RPM <strong className="text-ink-100">{spindleRpm || cutTool?.spindleSpeed || "—"}</strong></span>
                      <span className="font-sans text-[9.5px] text-ink-400 truncate" title={formatSheetBitReason(placedSheet.bitDecisionReason)}>
                        {cp.isAutoBit ? formatSheetBitReason(placedSheet.bitDecisionReason) : `Mode: ${settings.cncSimulation?.cutBitMode ?? "auto-from-gap"}`}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Selected Operation Inspector */}
            {selectedOperation && (
              <div className="rounded-[6px] border border-sky-500/45 dark:border-sky-400/35 bg-white dark:bg-[#1e1b18] p-3 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold text-ink-100 truncate">{selectedOperation.label}</div>
                    <div className="text-[11px] text-ink-400">
                      {selectedOperation.partName} · {selectedOperation.sourceOrigin === "manual" ? "Custom operation" : "Auto-recognized"}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <label className="flex items-center gap-1.5 text-[11px] font-medium text-ink-200 cursor-pointer">
                      <input
                        type="checkbox"
                        className="chk !h-4 !w-4"
                        checked={selectedOperation.enabled}
                        onChange={(e) => onUpdateOperation(selectedOperation.id, { enabled: e.target.checked })}
                      />
                      On
                    </label>
                    {selectedOperation.sourceOrigin === "manual" && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomOperation(selectedOperation.partKey, selectedOperation.id)}
                        className="rounded-[4px] p-1 text-ink-400 hover:bg-red-500/10 hover:text-red-500"
                        title="Delete custom operation"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {selectedOperation.outdated && (
                  <div className="rounded-[4px] border border-amber-500/45 bg-amber-50 dark:bg-amber-400/[0.08] p-2 text-[11px] text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5"><AlertTriangle size={13} /> Part size changed</span>
                    <Btn size="sm" variant="warn" className="!py-1 !px-2 text-[10.5px]" onClick={() => onRegenerateOutdatedForPart(selectedOperation.partKey)}>
                      Regenerate
                    </Btn>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="col-span-2 text-[11px] font-medium text-ink-300">
                    Assigned ATC Tool
                    <select
                      className="inp mt-1 !py-1.5 text-[11.5px]"
                      value={selectedOperation.toolNumber}
                      onChange={(e) => {
                        const tn = Number(e.target.value);
                        const tool = profile?.tools.find((t) => t.toolNumber === tn);
                        onUpdateOperation(selectedOperation.id, {
                          toolNumber: tn,
                          drillSpindleId: undefined,
                          ...(tool && tool.diameter > 0 && selectedOperation.type === "profile" ? { diameter: tool.diameter } : {}),
                          ...(tool && tool.maxStepDown > 0 ? { stepDown: tool.maxStepDown } : {}),
                          ...(tool && tool.feedRate > 0 ? { feedRate: tool.feedRate } : {}),
                          ...(tool && tool.plungeRate > 0 ? { plungeRate: tool.plungeRate } : {}),
                          ...(tool && tool.spindleSpeed > 0 ? { spindleRpm: tool.spindleSpeed } : {}),
                        });
                      }}
                    >
                      {(profile?.tools ?? []).map((t) => (
                        <option key={t.toolNumber} value={t.toolNumber}>
                          T{t.toolNumber} · {t.name || `Slot ${t.toolNumber}`} {t.diameter > 0 ? `(Ø${t.diameter}mm)` : ""} {!t.enabled ? "[DISABLED]" : ""}
                        </option>
                      ))}
                    </select>
                  </label>

                  {drillUnit?.enabled && selectedOperation.type.startsWith("drill") && (
                    <label className="col-span-2 text-[11px] font-medium text-ink-300">
                      Extension Drill Unit Spindle (Optional)
                      <select
                        className="inp mt-1 !py-1.5 text-[11.5px]"
                        value={selectedOperation.drillSpindleId ?? ""}
                        onChange={(e) => onUpdateOperation(selectedOperation.id, { drillSpindleId: e.target.value || undefined })}
                      >
                        <option value="">Main ATC Spindle (T{selectedOperation.toolNumber})</option>
                        {[...drillUnit.verticalSpindles, ...drillUnit.horizontalSpindles]
                          .filter((s) => s.enabled)
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.spindleCode} · {s.label} (Ø{s.diameter}mm)
                            </option>
                          ))}
                      </select>
                    </label>
                  )}

                  <label className="text-[11px] font-medium text-ink-300">
                    Cut Depth (mm)
                    <input
                      type="number"
                      step="0.5"
                      min="0.1"
                      className="inp mt-1 !py-1.5 font-mono text-[11.5px]"
                      value={selectedOperation.depth}
                      onChange={(e) => onUpdateOperation(selectedOperation.id, { depth: Number(e.target.value) || 0 })}
                    />
                  </label>
                  <label className="text-[11px] font-medium text-ink-300">
                    <span className="inline-flex items-center gap-1">
                      Step-Down (mm)
                      <InfoTip text="Maximum depth removed per pass. Smaller values are gentler on thin bits and give cleaner edges." />
                    </span>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      className="inp mt-1 !py-1.5 font-mono text-[11.5px]"
                      value={selectedOperation.stepDown}
                      onChange={(e) => onUpdateOperation(selectedOperation.id, { stepDown: Number(e.target.value) || 0 })}
                    />
                  </label>
                  <label className="text-[11px] font-medium text-ink-300">
                    Feed (mm/min)
                    <input
                      type="number"
                      step="100"
                      min="100"
                      className="inp mt-1 !py-1.5 font-mono text-[11.5px]"
                      value={selectedOperation.feedRate}
                      onChange={(e) => onUpdateOperation(selectedOperation.id, { feedRate: Number(e.target.value) || 0 })}
                    />
                  </label>
                  <label className="text-[11px] font-medium text-ink-300">
                    Plunge (mm/min)
                    <input
                      type="number"
                      step="100"
                      min="50"
                      className="inp mt-1 !py-1.5 font-mono text-[11.5px]"
                      value={selectedOperation.plungeRate}
                      onChange={(e) => onUpdateOperation(selectedOperation.id, { plungeRate: Number(e.target.value) || 0 })}
                    />
                  </label>
                </div>

                {(() => {
                  const assignedSlot = profile?.tools.find((t) => t.toolNumber === selectedOperation.toolNumber);
                  const passes =
                    selectedOperation.stepDown > 0
                      ? Math.max(1, Math.ceil(selectedOperation.depth / selectedOperation.stepDown))
                      : 1;
                  return (
                    <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.06] bg-slate-50/80 dark:bg-black/25 px-2.5 py-1.5 font-mono text-[10.5px] text-ink-300 flex flex-wrap items-center justify-between gap-1">
                      <span>
                        {assignedSlot ? `Ø${assignedSlot.diameter}mm · ` : ""}
                        S{selectedOperation.spindleRpm} · SafeZ {safeZ}mm
                      </span>
                      <span className="font-semibold text-sky-700 dark:text-sky-300">
                        {passes} pass{passes === 1 ? "" : "es"}
                      </span>
                    </div>
                  );
                })()}

                {/* Advanced CAM Operation Controls */}
                {!basicMode && (
                  <div className="border-t border-slate-200 dark:border-white/[0.08] pt-2.5 grid grid-cols-2 gap-2">
                    <label className="text-[11px] text-ink-300">
                      Operation Type
                      <select className="inp mt-1 !py-1.5 text-[11px]" value={selectedOperation.type} onChange={(e) => onUpdateOperation(selectedOperation.id, { type: e.target.value as CncOperationType })}>
                        <option value="profile">Profile</option>
                        <option value="pocket">Pocket</option>
                        <option value="cutout">Cutout</option>
                        <option value="groove">Groove</option>
                        <option value="rabbet">Rabbet</option>
                        <option value="drill-through">Drill Through</option>
                        <option value="drill-blind">Drill Blind</option>
                        <option value="drill-hinge">Hinge Cup</option>
                        <option value="drill-shelf">Shelf Pin</option>
                        <option value="drill-edge">Edge Drill</option>
                        <option value="engrave">Engrave</option>
                      </select>
                    </label>
                    <label className="text-[11px] text-ink-300">
                      Panel Face
                      <select className="inp mt-1 !py-1.5 text-[11px]" value={selectedOperation.face} onChange={(e) => onUpdateOperation(selectedOperation.id, { face: e.target.value as CncPanelFace })}>
                        <option value="top">Top Face</option>
                        <option value="bottom">Bottom (Flipside)</option>
                        <option value="edge-front">Edge Front (Y=0)</option>
                        <option value="edge-back">Edge Back (Y=H)</option>
                        <option value="edge-left">Edge Left (X=0)</option>
                        <option value="edge-right">Edge Right (X=W)</option>
                      </select>
                    </label>
                    <label className="text-[11px] text-ink-300">
                      Entry Strategy
                      <select className="inp mt-1 !py-1.5 text-[11px]" value={selectedOperation.entryStrategy} onChange={(e) => onUpdateOperation(selectedOperation.id, { entryStrategy: e.target.value as CncEntryStrategy })}>
                        <option value="plunge">Plunge</option>
                        <option value="ramp">Ramp Lead-In</option>
                        <option value="helix">Helical</option>
                        <option value="lead-in">Arc Lead-In</option>
                      </select>
                    </label>
                    <label className="text-[11px] text-ink-300">
                      Cut Direction
                      <select className="inp mt-1 !py-1.5 text-[11px]" value="conventional" disabled onChange={(e) => onUpdateOperation(selectedOperation.id, { cutDirection: e.target.value as CncCutDirection })}>
                        <option value="conventional">Conventional (All Cuts)</option>
                      </select>
                    </label>
                    <label className="text-[11px] text-ink-300">
                      <span className="inline-flex items-center gap-1">
                        Compensation
                        <InfoTip text="Controls whether the bit cuts outside, inside, or directly centered on the part line." />
                      </span>
                      <select className="inp mt-1 !py-1.5 text-[11px]" value={selectedOperation.compensation} onChange={(e) => onUpdateOperation(selectedOperation.id, { compensation: e.target.value as CncCompensationMode })}>
                        <option value="computer-left">Computer Outside (G41)</option>
                        <option value="computer-right">Computer Inside (G42)</option>
                        <option value="center">Center (On Line)</option>
                        <option value="controller-g41">Controller G41</option>
                        <option value="controller-g42">Controller G42</option>
                      </select>
                    </label>
                    <label className="text-[11px] text-ink-300">
                      Step-Over (%)
                      <input type="number" min="5" max="100" step="5" className="inp mt-1 !py-1.5 font-mono text-[11px]" value={selectedOperation.stepOverPercent}
                        onChange={(e) => onUpdateOperation(selectedOperation.id, { stepOverPercent: Number(e.target.value) || 40 })} />
                    </label>
                    {selectedOperation.center && (
                      <>
                        <label className="text-[11px] text-ink-300">Center X (mm)
                          <input type="number" step="0.5" className="inp mt-1 !py-1.5 font-mono text-[11px]" value={selectedOperation.center[0]}
                            onChange={(e) => onUpdateOperation(selectedOperation.id, { center: [Number(e.target.value) || 0, selectedOperation.center![1]] })} />
                        </label>
                        <label className="text-[11px] text-ink-300">Center Y (mm)
                          <input type="number" step="0.5" className="inp mt-1 !py-1.5 font-mono text-[11px]" value={selectedOperation.center[1]}
                            onChange={(e) => onUpdateOperation(selectedOperation.id, { center: [selectedOperation.center![0], Number(e.target.value) || 0] })} />
                        </label>
                      </>
                    )}
                    {selectedOperation.rect && (
                      <>
                        <label className="text-[11px] text-ink-300">Pocket Width (mm)
                          <input type="number" min="4" step="1" className="inp mt-1 !py-1.5 font-mono text-[11px]" value={selectedOperation.rect.width}
                            onChange={(e) => onUpdateOperation(selectedOperation.id, { rect: { ...selectedOperation.rect!, width: Number(e.target.value) || 20 } })} />
                        </label>
                        <label className="text-[11px] text-ink-300">Pocket Height (mm)
                          <input type="number" min="4" step="1" className="inp mt-1 !py-1.5 font-mono text-[11px]" value={selectedOperation.rect.height}
                            onChange={(e) => onUpdateOperation(selectedOperation.id, { rect: { ...selectedOperation.rect!, height: Number(e.target.value) || 20 } })} />
                        </label>
                      </>
                    )}
                    {selectedOperation.type === "engrave" && (
                      <label className="col-span-2 text-[11px] text-ink-300">Engrave Text
                        <input className="inp mt-1 !py-1.5 font-mono text-[11px]" value={selectedOperation.engraveText ?? ""}
                          onChange={(e) => onUpdateOperation(selectedOperation.id, { engraveText: e.target.value })} />
                      </label>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Selected Part Inspector */}
            {activePart && activePartKey && (
              <div className="rounded-[6px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#1e1b18] p-3 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold text-ink-100 truncate">
                      #{activePart.partNumber ?? "—"} · {activePart.name}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-400">
                      <span className="truncate">{activePart.cabName}</span>
                      {activeCabTypeInfo && (
                        <span className={`cab-type-chip ${activeCabTypeInfo.badgeClass}`}>
                          {activeCabTypeInfo.label}
                        </span>
                      )}
                      <span>· {activePart.material.toUpperCase()}</span>
                    </div>
                  </div>
                  {mode === "nesting" && (
                    <Btn size="sm" variant={isPartLocked ? "warn" : "default"} className="!py-1 !px-2 text-[11px] shrink-0" onClick={() => onToggleLockPart(activePartKey, focusBoard != null ? placedSheet?.placed[focusBoard]?.instanceKey : undefined)}>
                      {isPartLocked ? <><Lock size={11} /> Locked</> : <><Unlock size={11} /> Lock</>}
                    </Btn>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5 font-mono text-[11.5px] tabular-nums">
                  <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.06] bg-slate-50/70 dark:bg-black/20 px-2 py-1.5">
                    <span className="block text-[9.5px] font-sans text-ink-400">Width</span>
                    <strong className="text-ink-100">{activePart.w.toFixed(1)}mm</strong>
                  </div>
                  <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.06] bg-slate-50/70 dark:bg-black/20 px-2 py-1.5">
                    <span className="block text-[9.5px] font-sans text-ink-400">Height</span>
                    <strong className="text-ink-100">{activePart.h.toFixed(1)}mm</strong>
                  </div>
                  <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.06] bg-slate-50/70 dark:bg-black/20 px-2 py-1.5">
                    <span className="block text-[9.5px] font-sans text-ink-400">Thk</span>
                    <strong className="text-ink-100">{activePart.thickness}mm</strong>
                  </div>
                </div>

                {/* Feature Summary */}
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px] text-ink-300">
                  <span>{activePart.holes.length} hole{activePart.holes.length === 1 ? "" : "s"}</span>
                  <span>· {activePart.grooves.length} groove{activePart.grooves.length === 1 ? "" : "s"}</span>
                  <span>· {(activePart.cutouts?.length ?? 0)} cutout{(activePart.cutouts?.length ?? 0) === 1 ? "" : "s"}</span>
                  <span>· {partOps.filter((o) => o.enabled).length}/{partOps.length} ops on</span>
                </div>

                {isOutdatedPart && (
                  <div className="flex items-center justify-between gap-2 rounded-[4px] border border-amber-500/40 bg-amber-50 dark:bg-amber-400/[0.08] px-2.5 py-1.5 text-[11px] text-amber-900 dark:text-amber-200">
                    <span>Cabinet geometry changed</span>
                    <Btn size="sm" variant="warn" className="!py-1 !px-2 text-[10.5px]" onClick={() => onRegenerateOutdatedForPart(activePartKey)}>
                      <RefreshCw size={11} /> Regenerate Ops
                    </Btn>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <Btn size="sm" className="!px-2 !py-1 text-[10.5px]" onClick={() => onAddCustomOperation(activePartKey, "drill-blind")}><Plus size={11} /> Bore</Btn>
                  <Btn size="sm" className="!px-2 !py-1 text-[10.5px]" onClick={() => onAddCustomOperation(activePartKey, "drill-edge")}><Plus size={11} /> Edge Bore</Btn>
                  <Btn size="sm" className="!px-2 !py-1 text-[10.5px]" onClick={() => onAddCustomOperation(activePartKey, "pocket")}><Plus size={11} /> Pocket</Btn>
                  <Btn size="sm" className="!px-2 !py-1 text-[10.5px]" onClick={() => onAddCustomOperation(activePartKey, "groove")}><Plus size={11} /> Groove</Btn>
                  <Btn size="sm" className="!px-2 !py-1 text-[10.5px]" onClick={() => onAddCustomOperation(activePartKey, "engrave")}><Plus size={11} /> Engrave</Btn>
                  {onAutoSelectToolsForPart && (
                    <Btn size="sm" variant="primary" className="!px-2 !py-1 text-[10.5px]" onClick={() => onAutoSelectToolsForPart(activePartKey)}>
                      <Wrench size={11} /> Auto-Select ATC Tools
                    </Btn>
                  )}
                </div>
              </div>
            )}

            {/* Sheet Nesting & Cut Order */}
            {mode === "nesting" && placedSheet && (
              <div className="rounded-[6px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#1e1b18] p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-ink-100">Cut Order &amp; Placement</span>
                  <Btn size="sm" variant="primary" className="!py-1 !px-2 text-[10.5px] whitespace-nowrap shrink-0" onClick={onReNestUnlocked}>
                    <RefreshCw size={11} /> Re-nest Unlocked
                  </Btn>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {onToggleArrangeSequence && (
                    <Btn size="sm" variant={arrangeSequenceActive ? "ok" : "default"} className="!py-1 !px-2 text-[10.5px] whitespace-nowrap shrink-0" onClick={onToggleArrangeSequence}>
                      {arrangeSequenceActive ? "Finish Sequence" : "Arrange Sequence"}
                    </Btn>
                  )}
                  {onMirrorSheet && (
                    <>
                      <Btn
                        size="sm"
                        variant={placedSheet.placed.some((p) => p.mirrorX) ? "ok" : "default"}
                        className="!py-1 !px-2 text-[10.5px] whitespace-nowrap shrink-0"
                        disabled={isSheetFrozen}
                        title={isSheetFrozen ? "Frozen cut sheet is locked — unmark to mirror" : "Mirror entire sheet horizontally (X) — skips locked parts"}
                        onClick={() => onMirrorSheet("x")}
                      >
                        <FlipHorizontal2 size={11} /> Mirror X
                      </Btn>
                      <Btn
                        size="sm"
                        variant={placedSheet.placed.some((p) => p.mirrorY) ? "ok" : "default"}
                        className="!py-1 !px-2 text-[10.5px] whitespace-nowrap shrink-0"
                        disabled={isSheetFrozen}
                        title={isSheetFrozen ? "Frozen cut sheet is locked — unmark to mirror" : "Mirror entire sheet vertically (Y) — skips locked parts"}
                        onClick={() => onMirrorSheet("y")}
                      >
                        <FlipVertical2 size={11} /> Mirror Y
                      </Btn>
                    </>
                  )}
                  {onResetSheetMirror && placedSheet.placed.some((p) => p.mirrorX || p.mirrorY) && (
                    <Btn
                      size="sm"
                      variant="ghost"
                      className="!py-1 !px-2 text-[10.5px] whitespace-nowrap shrink-0"
                      disabled={isSheetFrozen}
                      title="Clear horizontal & vertical mirror flags on unlocked parts of this sheet"
                      onClick={onResetSheetMirror}
                    >
                      <RotateCcw size={11} /> Reset Mirror
                    </Btn>
                  )}
                  <Btn size="sm" variant="ghost" className="!py-1 !px-2 text-[10.5px] whitespace-nowrap shrink-0" onClick={onRestoreNestLayout}>Restore Layout</Btn>
                  <Btn size="sm" variant="ghost" className="!py-1 !px-2 text-[10.5px] whitespace-nowrap shrink-0" onClick={onRestoreNestOrder} title="Reset to Top-Right → Bottom-Left default order">Reset (TR→BL)</Btn>
                </div>
                <label className="flex items-center gap-2 text-[11px] text-ink-300 cursor-pointer">
                  <input type="checkbox" className="chk !h-3.5 !w-3.5" checked={applyStartNodeToSimilar} onChange={(e) => onToggleApplyStartNodeSimilar(e.target.checked)} />
                  Apply chosen start node to similar parts
                </label>

                {focusBoard != null && placedSheet.placed[focusBoard] && (() => {
                  const selPlaced = placedSheet.placed[focusBoard];
                  const selKey = partCanonicalKey(selPlaced.part);
                  const selLocked = isCncPlacementLocked(lockedPlacements, selKey, selPlaced.instanceKey);
                  const selDisabled = isSheetFrozen || selLocked;
                  const selDeg = effectiveRotDeg(selPlaced);
                  const selBadge = formatPlacementTransformBadge(selPlaced, "symbols");
                  const selMirrored = Boolean(selPlaced.mirrorX || selPlaced.mirrorY);
                  return (
                    <div className="grid grid-cols-2 gap-2 rounded-[4px] border border-sky-500/30 bg-sky-50/40 dark:bg-sky-500/[0.06] p-2">
                      <label className="text-[10.5px] font-medium text-ink-300">Placed X (mm)
                        <input type="number" step="0.5" className="inp mt-1 !py-1 font-mono text-[11px]" value={selPlaced.x}
                          onChange={(e) => onSetPartPlacement(focusBoard, Number(e.target.value), selPlaced.y)} />
                      </label>
                      <label className="text-[10.5px] font-medium text-ink-300">Placed Y (mm)
                        <input type="number" step="0.5" className="inp mt-1 !py-1 font-mono text-[11px]" value={selPlaced.y}
                          onChange={(e) => onSetPartPlacement(focusBoard, selPlaced.x, Number(e.target.value))} />
                      </label>
                      {(() => {
                        const conflict = placementAudit?.conflictsByIndex.get(focusBoard);
                        if (!conflict) return null;
                        return (
                          <div className="col-span-2 rounded-[4px] border border-red-500/50 bg-red-50/90 dark:bg-red-950/50 p-2 text-[10px] text-red-900 dark:text-red-200 space-y-1.5" role="alert">
                            <div className="font-semibold">Part Conflict — Export Blocked</div>
                            {conflict.reasons.map((r, ri) => (
                              <div key={ri} className="leading-snug">{r}</div>
                            ))}
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {onJumpToRed && (
                                <Btn size="sm" variant="danger" className="!py-0.5 !px-1.5 text-[9.5px]" onClick={onJumpToRed}>
                                  Jump to Red
                                </Btn>
                              )}
                              {onPullInside && (
                                <Btn size="sm" variant="default" className="!py-0.5 !px-1.5 text-[9.5px]" onClick={onPullInside}>
                                  Pull Inside
                                </Btn>
                              )}
                              {onUndoPlacement && (
                                <Btn size="sm" variant="ghost" className="!py-0.5 !px-1.5 text-[9.5px]" disabled={!canUndoPlacement} onClick={onUndoPlacement}>
                                  Undo
                                </Btn>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                      {onTransformPlacedPart && (
                        <div className="col-span-2 space-y-1.5 border-t border-sky-500/20 pt-2">
                          <div className="flex items-center justify-between gap-2 text-[10px]">
                            <span className="font-semibold text-ink-200">Part Transform</span>
                            {selBadge && (
                              <span className={`rounded-[3px] border px-1.5 py-px font-mono text-[9.5px] font-bold ${
                                selMirrored
                                  ? "border-amber-500/50 bg-amber-100/90 text-amber-900 dark:bg-amber-950/75 dark:text-amber-200"
                                  : "border-sky-500/40 bg-sky-100/80 text-sky-900 dark:bg-sky-950/70 dark:text-sky-200"
                              }`}>
                                {selBadge}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            <Btn
                              size="sm"
                              variant="ghost"
                              className="!py-1 !px-2 text-[10px]"
                              disabled={selDisabled}
                              title={isSheetFrozen ? "Frozen cut sheet is locked" : selLocked ? "Unlock part to rotate" : "Rotate part 90° clockwise"}
                              onClick={() => {
                                const nextDeg = (((selDeg + 90) % 360) as RotDeg);
                                onTransformPlacedPart(focusBoard, { rotDeg: nextDeg });
                              }}
                            >
                              <RotateCw size={11} /> 90°
                            </Btn>
                            <Btn
                              size="sm"
                              variant={selPlaced.mirrorX ? "ok" : "ghost"}
                              className="!py-1 !px-2 text-[10px]"
                              disabled={selDisabled}
                              title={isSheetFrozen ? "Frozen cut sheet is locked" : selLocked ? "Unlock part to mirror" : "Mirror selected part horizontally (left ↔ right)"}
                              onClick={() => onTransformPlacedPart(focusBoard, { mirrorX: !selPlaced.mirrorX })}
                            >
                              <FlipHorizontal2 size={11} /> Mirror X
                            </Btn>
                            <Btn
                              size="sm"
                              variant={selPlaced.mirrorY ? "ok" : "ghost"}
                              className="!py-1 !px-2 text-[10px]"
                              disabled={selDisabled}
                              title={isSheetFrozen ? "Frozen cut sheet is locked" : selLocked ? "Unlock part to mirror" : "Mirror selected part vertically (top ↔ bottom)"}
                              onClick={() => onTransformPlacedPart(focusBoard, { mirrorY: !selPlaced.mirrorY })}
                            >
                              <FlipVertical2 size={11} /> Mirror Y
                            </Btn>
                            {onResetPartTransform && (selDeg !== 0 || selMirrored) && (
                              <Btn
                                size="sm"
                                variant="ghost"
                                className="!py-1 !px-2 text-[10px]"
                                disabled={selDisabled}
                                title="Reset rotation to 0° and clear mirror flags"
                                onClick={() => onResetPartTransform(focusBoard)}
                              >
                                <RotateCcw size={11} /> Reset
                              </Btn>
                            )}
                          </div>
                          {selMirrored && (
                            <p className="rounded-[4px] border border-amber-500/35 bg-amber-50/90 dark:bg-amber-500/[0.08] px-2 py-1 text-[9.5px] leading-snug text-amber-900 dark:text-amber-200">
                              Mirrored part — handedness (L/R) and edge-banding sides are flipped across CNC, DXF, and labels.
                            </p>
                          )}
                        </div>
                      )}
                      {onResetPartStartNode && defaultStartNodes && startNodesByPart[focusBoard] !== defaultStartNodes[focusBoard] && (
                        <div className="col-span-2 flex items-center justify-between pt-0.5">
                          <span className="text-[10.5px] text-ink-300">Start point: N{(startNodesByPart[focusBoard] ?? 0) + 1}</span>
                          <Btn size="sm" variant="ghost" className="!py-0.5 !px-2 text-[10.5px]" onClick={() => onResetPartStartNode(focusBoard)}>
                            Reset Bottom Midpoint
                          </Btn>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {placedSheet.placed.length > 6 && (
                  <label className="relative flex items-center">
                    <Search size={12} className="pointer-events-none absolute left-2 text-ink-400" />
                    <input
                      type="search"
                      className="inp !py-1 !pl-7 text-[11px]"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Filter parts on this sheet…"
                    />
                  </label>
                )}

                <div className="max-h-64 overflow-y-auto rounded-[5px] border border-slate-200 dark:border-white/[0.08] divide-y divide-slate-200/70 dark:divide-white/[0.05]">
                  {filteredOrderEntries.map(({ partIndex, orderIdx, placed }) => {
                    const pKey = partCanonicalKey(placed.part);
                    const pLocked = isCncPlacementLocked(lockedPlacements, pKey, placed.instanceKey);
                    const cabType = cabById.get(placed.part.cabId)?.type;
                    const tInfo = cabType ? getCabinetTypeInfo(cabType) : null;
                    const profilePath = paths.find((p) => p.id.startsWith(`part-${partIndex + 1}-`) && p.kind === "profile");
                    const nodeCount = profilePath?.points?.length ? cncProfileStartNodePoints(profilePath.points).length : 0;
                    const selNode = (startNodesByPart[partIndex] ?? 0) % Math.max(1, nodeCount);
                    return (
                      <div
                        key={`${placed.part.name}-${partIndex}`}
                        className={`flex items-center justify-between gap-1.5 px-2 py-1.5 ${
                          focusBoard === partIndex ? "bg-sky-500/[0.12] dark:bg-sky-400/[0.14]" : "hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onFocusBoard(focusBoard === partIndex ? null : partIndex)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[10.5px] font-bold text-sky-700 dark:text-sky-300 tabular-nums shrink-0">
                              {String(orderIdx + 1).padStart(2, "0")}
                            </span>
                            <span className="truncate text-[11.5px] font-medium text-ink-100">{placed.part.name}</span>
                            {(() => {
                              const xf = formatPlacementTransformBadge(placed, "symbols");
                              if (!xf) return null;
                              const isMir = Boolean(placed.mirrorX || placed.mirrorY);
                              return (
                                <span
                                  className={`shrink-0 rounded-[3px] border px-1 py-px font-mono text-[9px] font-bold leading-none ${
                                    isMir
                                      ? "border-amber-500/50 bg-amber-100/90 text-amber-900 dark:bg-amber-950/75 dark:text-amber-200"
                                      : "border-sky-500/35 bg-sky-100/75 text-sky-900 dark:bg-sky-950/70 dark:text-sky-200"
                                  }`}
                                  title={isMir ? "Mirrored / rotated part (check L/R handedness)" : "Rotated part"}
                                >
                                  {xf}
                                </span>
                              );
                            })()}
                            {tInfo && (
                              <span className={`cab-type-chip shrink-0 ${tInfo.badgeClass}`}>{tInfo.label}</span>
                            )}
                          </div>
                          <div className="pl-5 font-mono text-[10px] text-ink-400 truncate tabular-nums">
                            {placed.part.cabName} · {Math.round(placed.w)}×{Math.round(placed.h)}
                            {nodeCount > 0 ? ` · N${selNode + 1}` : ""}
                          </div>
                        </button>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onToggleLockPart(pKey, placed.instanceKey)}
                            className={`rounded p-1 transition-colors ${pLocked ? "text-amber-600 dark:text-amber-400 hover:bg-amber-500/10" : "text-ink-400 hover:text-ink-100 hover:bg-slate-200/70 dark:hover:bg-white/[0.08]"}`}
                            title={pLocked ? "Unlock part position" : "Lock part position"}
                            aria-label={pLocked ? `Unlock ${placed.part.name}` : `Lock ${placed.part.name}`}
                          >
                            {pLocked ? <Lock size={12} /> : <Unlock size={12} />}
                          </button>
                          <Btn size="sm" variant="ghost" className="!px-1 !py-1" disabled={orderIdx === 0} onClick={() => onMovePartOrder(partIndex, -1)} aria-label="Move earlier">
                            <ArrowUp size={12} />
                          </Btn>
                          <Btn size="sm" variant="ghost" className="!px-1 !py-1" disabled={orderIdx === partOrder.length - 1} onClick={() => onMovePartOrder(partIndex, 1)} aria-label="Move later">
                            <ArrowDown size={12} />
                          </Btn>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {!selectedOperation && !activePart && !(mode === "nesting" && placedSheet) && (
              <div className="rounded-[6px] border border-dashed border-slate-300 dark:border-white/[0.14] bg-white/60 dark:bg-[#1e1b18]/60 p-4 text-center space-y-1.5">
                <div className="text-[12px] font-semibold text-ink-200">Nothing selected yet</div>
                <p className="text-[11px] text-ink-400 leading-relaxed">
                  Click any part or operation in the left tree (or on the canvas) to inspect its size, tool, depth, and cutting parameters.
                </p>
              </div>
            )}
          </div>
        ) : (
          /* SETUP & MACHINE CONFIGURATION TAB */
          <div className="p-3 space-y-3">
            {/* Pre-Cut Readiness Checklist */}
            <div className="rounded-[6px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#1e1b18] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-ink-100">Pre-Cut Readiness</span>
                <div className="flex items-center gap-1.5">
                  <span className={`font-mono text-[10px] font-semibold ${errCount > 0 ? "text-red-700 dark:text-red-300" : warnCount > 0 || !rpmVerified ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-300"}`}>
                    {errCount > 0 ? "RED · Blocked" : warnCount > 0 || !rpmVerified ? "AMBER · Review" : "GREEN · Checks OK"}
                  </span>
                  {onValidateProgram && (
                    <button
                      type="button"
                      onClick={onValidateProgram}
                      className="rounded-[3px] border border-sky-500/45 bg-sky-50/80 dark:bg-sky-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-sky-800 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-500/25"
                    >
                      Validate
                    </button>
                  )}
                </div>
              </div>
              {validationReport.notVerifiedChecks.length > 0 && (
                <div className="rounded-[4px] border border-slate-300/80 dark:border-white/[0.1] bg-slate-50/80 dark:bg-black/25 px-2 py-1.5 text-[10px] text-ink-300 space-y-0.5">
                  <div className="font-mono text-[9.5px] font-bold text-ink-200">NOT VERIFIED ({validationReport.notVerifiedChecks.length})</div>
                  {validationReport.notVerifiedChecks.slice(0, 3).map((nv) => (
                    <div key={nv.id} className="leading-snug" title={nv.reason}>
                      • {nv.label}
                    </div>
                  ))}
                </div>
              )}
              <div className="space-y-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={onOpenMachineModal}
                  className="flex w-full items-center justify-between gap-2 rounded-[4px] bg-slate-50 dark:bg-black/20 px-2 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-white/[0.05]"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <CheckCircle2 size={13} className={profile ? "text-emerald-600 dark:text-emerald-400 shrink-0" : "text-red-500 shrink-0"} />
                    <span className="truncate text-ink-200">{profile?.name ?? "Select a machine"}</span>
                  </span>
                  <span className="text-[10px] text-sky-700 dark:text-sky-300 shrink-0">Edit</span>
                </button>
                <div className="flex items-center justify-between gap-2 rounded-[4px] bg-slate-50 dark:bg-black/20 px-2 py-1.5">
                  <span className="flex items-center gap-1.5">
                    {rpmVerified ? (
                      <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <AlertTriangle size={13} className="text-amber-500 shrink-0" />
                    )}
                    <span className="text-ink-200">
                      Spindle RPM {rpmVerified ? `verified (${spindleRpm})` : "not verified yet"}
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTab("inspect")}
                  className="flex w-full items-center justify-between gap-2 rounded-[4px] bg-slate-50 dark:bg-black/20 px-2 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-white/[0.05]"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <CheckCircle2 size={13} className={paths.length > 0 ? "text-emerald-600 dark:text-emerald-400 shrink-0" : "text-ink-400 shrink-0"} />
                    <span className="truncate text-ink-200">
                      {paths.length} toolpaths · {uniqueToolCount} tool{uniqueToolCount === 1 ? "" : "s"} · {fmtDuration(estimatedSeconds)}
                    </span>
                  </span>
                  <span className="text-[10px] text-sky-700 dark:text-sky-300 shrink-0">Inspect</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab("export")}
                  className="flex w-full items-center justify-between gap-2 rounded-[4px] bg-slate-50 dark:bg-black/20 px-2 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-white/[0.05]"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    {errCount > 0 ? (
                      <AlertTriangle size={13} className="text-red-500 shrink-0" />
                    ) : warnCount > 0 ? (
                      <AlertTriangle size={13} className="text-amber-500 shrink-0" />
                    ) : (
                      <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                    <span className="truncate text-ink-200">
                      {errCount > 0
                        ? `${errCount} blocking check${errCount === 1 ? "" : "s"}`
                        : warnCount > 0
                          ? `${warnCount} review tip${warnCount === 1 ? "" : "s"}`
                          : "All export checks clear"}
                    </span>
                  </span>
                  <span className="text-[10px] text-sky-700 dark:text-sky-300 shrink-0">Export</span>
                </button>
              </div>
            </div>

            {/* Machine Switcher Card */}
            <div className="rounded-[6px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#1e1b18] p-3 space-y-2">
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Cpu size={14} className="text-sky-600 dark:text-sky-400 shrink-0" />
                  <span className="truncate text-[12px] font-semibold text-ink-100">{profile?.name ?? "No Machine"}</span>
                </div>
                {profile?.extensionDrillUnit?.enabled && (
                  <span className="shrink-0 font-mono text-[10px] text-teal-700 dark:text-teal-300">
                    <Drill size={10} className="inline mr-0.5" />9V+6H
                  </span>
                )}
              </div>
              <div className="font-mono text-[10.5px] text-ink-400 tabular-nums">
                {profile?.controllerModel ?? profile?.controller} · {profile?.workAreaX ?? 1220}×{profile?.workAreaY ?? 3050}×{profile?.workAreaZ ?? 160}mm · {profile?.tools.filter((t) => t.enabled).length ?? 0}/{profile?.toolChangerSlots ?? profile?.tools.length ?? 12} ATC
              </div>
              <div className="space-y-1">
                {BUILTIN_MACHINE_PRESETS.map((preset) => {
                  const isAct = profile?.id === preset.id;
                  const shortTag =
                    preset.id === IZZAT_MACHINE_PROFILE_ID
                      ? "1220×3050 · T4 4mm"
                      : preset.id === QARNAWI_MACHINE_PROFILE_ID
                        ? "1220×3050 · T2 4mm"
                        : preset.id === SYNTEC_E60_VERIFIED_MACHINE_ID
                          ? "K4.TXT Ref · Z100"
                          : preset.id === ATC_DRILL_UNIT_MACHINE_ID
                            ? "9V + 6H Edge"
                            : "12-Slot Router";
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSelectPresetMachine(preset.id)}
                      className={`w-full rounded-[4px] border px-2.5 py-1.5 text-left text-[11px] transition-colors flex items-center justify-between gap-2 ${
                        isAct
                          ? "border-sky-500 bg-sky-500/[0.1] text-ink-100 font-semibold"
                          : "border-slate-200 dark:border-white/[0.08] text-ink-300 hover:border-sky-500/40 hover:text-ink-100"
                      }`}
                    >
                      <span className="truncate">{preset.label}</span>
                      <span className="truncate font-mono text-[9.5px] text-ink-400 shrink-0">{shortTag}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 pt-0.5">
                <Btn size="sm" className="flex-1 whitespace-nowrap !py-1.5 text-[11px]" onClick={onOpenMachineModal}>Setup Wizard</Btn>
                <Btn size="sm" className="flex-1 whitespace-nowrap !py-1.5 text-[11px]" onClick={onOpenToolLibrary}><Wrench size={12} /> Tool Library</Btn>
              </div>
            </div>

            {/* Quick Safety Summary */}
            <div className="rounded-[6px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#1e1b18] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-ink-100">Spindle &amp; Clearance</span>
                <span className="font-mono text-[10px] text-sky-700 dark:text-sky-300">
                  Z0: {materialZZero === "top" ? "Top" : "Bottom (Table)"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="text-[11px] font-medium text-ink-300">
                  Spindle RPM
                  <input type="number" min="1" step="500" className="inp mt-1 !py-1.5 font-mono text-[11.5px]" value={spindleRpm}
                    onChange={(e) => { onChangeSpindleRpm(Number(e.target.value) || 0); onChangeRpmVerified(false); }} />
                </label>
                <label className="text-[11px] font-medium text-ink-300">
                  <span className="inline-flex items-center gap-1">
                    Safe Z (mm)
                    <InfoTip text="Height the spindle lifts to when travelling between cuts so the bit clears the board and clamps." />
                  </span>
                  <input type="number" min="1" step="1" className="inp mt-1 !py-1.5 font-mono text-[11.5px]" value={safeZ}
                    onChange={(e) => onChangeSafeZ(Number(e.target.value) || 0)} />
                </label>
              </div>
              <label className="flex items-start gap-2 rounded-[4px] border border-amber-500/35 bg-amber-50/70 dark:bg-amber-400/[0.07] p-2 text-[11px] leading-snug text-amber-900 dark:text-amber-200 cursor-pointer">
                <input type="checkbox" className="chk mt-0.5 !h-4 !w-4 shrink-0" checked={rpmVerified}
                  disabled={!Number.isFinite(spindleRpm) || spindleRpm <= 0}
                  onChange={(e) => onChangeRpmVerified(e.target.checked)} />
                <span>I verified {spindleRpm} RPM matches the physical machine and controller.</span>
              </label>
            </div>

            {/* Material Setup Card */}
            <div className="rounded-[6px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#1e1b18] p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-ink-100">Material Setup</span>
                <span className="font-mono text-[10.5px] text-sky-700 dark:text-sky-300">
                  {activeStockThk.toFixed(1)} mm · {materialZZero === "top" ? "Top Z0" : "Bottom Z0"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[10.5px]">
                <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-black/20 px-2.5 py-1.5">
                  <span className="block text-ink-400">Table Reference</span>
                  <strong className="font-mono text-ink-100">Z 0.000 mm</strong>
                </div>
                <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-black/20 px-2.5 py-1.5">
                  <span className="block text-ink-400">Board Thickness</span>
                  <strong className="font-mono text-ink-100">{activeStockThk.toFixed(1)} mm</strong>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-[4px] border border-slate-200 dark:border-white/[0.07] bg-slate-50/70 dark:bg-black/20 p-2.5">
                <svg viewBox="0 0 76 74" className="h-[62px] w-[64px] shrink-0" aria-hidden="true">
                  <line x1="18" y1="12" x2="36" y2="12" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
                  <line x1="18" y1="62" x2="36" y2="62" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
                  <line x1="10" y1="20" x2="10" y2="54" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
                  <circle cx="10" cy="12" r="6" fill={materialZZero === "top" ? "#0284c7" : "none"} stroke={materialZZero === "top" ? "#0284c7" : "currentColor"} strokeOpacity={materialZZero === "top" ? 1 : 0.45} strokeWidth="1.8" />
                  {materialZZero === "top" && <circle cx="10" cy="12" r="2.2" fill="#ffffff" />}
                  <circle cx="10" cy="62" r="6" fill={materialZZero === "bottom" ? "#0284c7" : "none"} stroke={materialZZero === "bottom" ? "#0284c7" : "currentColor"} strokeOpacity={materialZZero === "bottom" ? 1 : 0.45} strokeWidth="1.8" />
                  {materialZZero === "bottom" && <circle cx="10" cy="62" r="2.2" fill="#ffffff" />}
                  <polygon points="36,16 62,16 70,10 44,10" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
                  <polygon points="36,16 62,16 62,64 36,64" fill="#94a3b8" stroke="#475569" strokeWidth="1.2" />
                  <polygon points="62,16 70,10 70,58 62,64" fill="#64748b" stroke="#475569" strokeWidth="1.2" />
                  {materialZZero === "top" ? (
                    <g>
                      <circle cx="53" cy="13" r="2.2" fill="#dc2626" />
                      <line x1="53" y1="13" x2="53" y2="3" stroke="#dc2626" strokeWidth="1.8" />
                      <polygon points="53,1 50,6 56,6" fill="#dc2626" />
                    </g>
                  ) : (
                    <g>
                      <circle cx="53" cy="64" r="2.2" fill="#dc2626" />
                      <line x1="53" y1="64" x2="53" y2="53" stroke="#dc2626" strokeWidth="1.8" />
                      <polygon points="53,51 50,56 56,56" fill="#dc2626" />
                    </g>
                  )}
                </svg>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="text-[11px] font-semibold text-ink-200">Material Z Zero (Locked)</div>
                  <label className="flex items-center gap-1.5 text-[11px] text-ink-100">
                    <input type="radio" name="cnc-material-z-zero" checked readOnly />
                    <span>Bottom of Material (Table Z0)</span>
                  </label>
                  <p className="text-[10.5px] leading-snug text-ink-400">
                    Final through-cut lands cleanly at Z0.0000 with no negative Z.
                  </p>
                </div>
              </div>
            </div>

            {/* Work Setup & Hold-Down */}
            <div className="rounded-[6px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#1e1b18] p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-ink-100">Work Setup &amp; Hold-Down</span>
                <Btn size="sm" variant="ghost" className="!py-1 !px-2 text-[10.5px]" onClick={onSaveTabSettings}>Save Defaults</Btn>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] font-medium text-ink-300">
                  <span className="inline-flex items-center gap-1">
                    Hold-down Mode
                    <InfoTip text="How small parts stay anchored during final cutout: vacuum alone, tiny bridges (tabs), or a thin onion-skin layer." />
                  </span>
                  <select className="inp mt-1 !py-1.5 text-[11px]" value={holdDownMode} onChange={(e) => onChangeHoldDownMode(e.target.value as CncHoldDownMode)}>
                    <option value="none">None · Clean Full Cut</option>
                    <option value="tabs">Holding Tabs (Bridges)</option>
                    <option value="onion-skin">Onion-Skin</option>
                    <option value="both">Tabs + Onion-Skin</option>
                  </select>
                </label>
                <label className="text-[11px] font-medium text-ink-300">
                  <span className="inline-flex items-center gap-1">
                    Groove Depth (mm)
                    <InfoTip text="Depth cut into side/top/bottom panels for back-panel or drawer-bottom channels." />
                  </span>
                  <input type="number" step="0.5" min="0.5" className="inp mt-1 !py-1.5 font-mono text-[11px]" value={grooveDepth} onChange={(e) => onChangeGrooveDepth(Number(e.target.value) || 0)} />
                </label>
                {(holdDownMode === "tabs" || holdDownMode === "both") && (
                  <>
                    <label className="text-[11px] text-ink-300">Tabs / Part
                      <input type="number" min="0" step="1" className="inp mt-1 !py-1.5 font-mono text-[11px]" value={tabCount} onChange={(e) => onChangeTabCount(Number(e.target.value) || 0)} />
                    </label>
                    <label className="text-[11px] text-ink-300">Tab Width (mm)
                      <input type="number" min="2" step="1" className="inp mt-1 !py-1.5 font-mono text-[11px]" value={tabWidth} onChange={(e) => onChangeTabWidth(Number(e.target.value) || 0)} />
                    </label>
                    <label className="text-[11px] text-ink-300">Tab Thickness (mm)
                      <input type="number" min="0.5" step="0.5" className="inp mt-1 !py-1.5 font-mono text-[11px]" value={tabThickness} onChange={(e) => onChangeTabThickness(Number(e.target.value) || 0)} />
                    </label>
                  </>
                )}
                {(holdDownMode === "onion-skin" || holdDownMode === "both") && (
                  <label className="text-[11px] text-ink-300">
                    <span className="inline-flex items-center gap-1">
                      Onion Skin (mm)
                      <InfoTip text="Thin bottom film left intact on the sheet so parts do not shift until you trim them free." />
                    </span>
                    <input type="number" min="0.1" step="0.1" className="inp mt-1 !py-1.5 font-mono text-[11px]" value={onionSkinMm} onChange={(e) => onChangeOnionSkinMm(Number(e.target.value) || 0.5)} />
                  </label>
                )}
                <label className="text-[11px] font-medium text-ink-300">
                  <span className="inline-flex items-center gap-1">
                    Work Origin
                    <InfoTip text="Corner of the sheet corresponding to X0, Y0 on your CNC bed." />
                  </span>
                  <select className="inp mt-1 !py-1.5 text-[11px]" value={origin} onChange={(e) => onChangeOrigin(e.target.value as WorkOrigin)}>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="bottom-right">Bottom Right</option>
                    <option value="top-left">Top Left</option>
                    <option value="top-right">Top Right</option>
                  </select>
                </label>
                <label className="text-[11px] font-medium text-ink-300">
                  <span className="inline-flex items-center gap-1">
                    Work Offset
                    <InfoTip text="Controller coordinate slot (usually G54) where your machine's zero point is saved." />
                  </span>
                  <select className="inp mt-1 !py-1.5 text-[11px]" value={workOffset} onChange={(e) => onChangeWorkOffset(e.target.value as CncWorkOffset)}>
                    {(["G54", "G55", "G56", "G57", "G58", "G59"] as const).map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </label>
              </div>

              {!basicMode && (
                <div className="border-t border-slate-200 dark:border-white/[0.08] pt-2.5 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11px] text-ink-300">End Park
                      <select className="inp mt-1 !py-1.5 text-[11px]" value={parkMode} disabled={postController === "syntec-atc"} onChange={(e) => onChangeParkMode(e.target.value as CncParkMode)}>
                        <option value="safe-z">Safe Z</option>
                        <option value="g28">G28 Home Z</option>
                        <option value="g53-z0">G53 Z0</option>
                      </select>
                    </label>
                    <label className="text-[11px] text-ink-300">Ramp Length (mm)
                      <input type="number" min="2" max="80" step="2" disabled={!rampEnabled} className="inp mt-1 !py-1.5 font-mono text-[11px]" value={rampLengthMm}
                        onChange={(e) => onChangeRampLengthMm(Number(e.target.value) || 20)} />
                    </label>
                    {(isSyntecBottomRef || isSyntecPost) && (
                      <>
                        <label className="text-[11px] text-ink-300">Home X (mm)
                          <input type="number" className="inp mt-1 !py-1.5 font-mono text-[11px]" value={machineHomeX} onChange={(e) => onChangeMachineHomeX(Number(e.target.value) || 0)} />
                        </label>
                        <label className="text-[11px] text-ink-300">Home Y (mm)
                          <input type="number" className="inp mt-1 !py-1.5 font-mono text-[11px]" value={machineHomeY} onChange={(e) => onChangeMachineHomeY(Number(e.target.value) || 3050)} />
                        </label>
                        <label className="col-span-2 text-[11px] text-ink-300">Park Z (mm)
                          <input type="number" className="inp mt-1 !py-1.5 font-mono text-[11px]" value={machineParkZ} onChange={(e) => onChangeMachineParkZ(Number(e.target.value) || 120)} />
                        </label>
                      </>
                    )}
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-ink-200 cursor-pointer">
                    <input type="checkbox" className="chk !h-3.5 !w-3.5" checked={rampEnabled} onChange={(e) => onChangeRampEnabled(e.target.checked)} />
                    <span>Ramp lead-in &amp; helical entry</span>
                  </label>
                  <label className="flex items-center gap-2 text-[11px] text-ink-200 cursor-pointer">
                    <input type="checkbox" className="chk !h-3.5 !w-3.5" checked={useCannedDrill} onChange={(e) => onChangeUseCannedDrill(e.target.checked)} />
                    <span>Canned drill cycles (G81 / G83)</span>
                  </label>
                  <label className="flex items-center gap-2 text-[11px] text-ink-200 cursor-pointer">
                    <input type="checkbox" className="chk !h-3.5 !w-3.5" checked={exactStopG61} onChange={(e) => onChangeExactStopG61(e.target.checked)} />
                    <span>Exact stop G61 (sharp 90° corners)</span>
                  </label>
                  {postController !== "syntec-atc" && (
                    <label className="flex items-center gap-2 text-[11px] text-ink-200 cursor-pointer">
                      <input type="checkbox" className="chk !h-3.5 !w-3.5" checked={vacuumControl} onChange={(e) => onChangeVacuumControl(e.target.checked)} />
                      <span>Vacuum / dust hood output (M8/M9)</span>
                    </label>
                  )}
                  <label className="flex items-center gap-2 text-[11px] text-ink-200 cursor-pointer">
                    <input type="checkbox" className="chk !h-3.5 !w-3.5" checked={optimizeRapids} disabled={postController === "syntec-atc"} onChange={(e) => onChangeOptimizeRapids(e.target.checked)} />
                    <span>Optimize rapid travel path</span>
                  </label>
                  {onChangeSlowLastPartCutEnabled && (
                    <div className="space-y-1">
                      <label className="flex items-start gap-2 text-[11px] text-ink-200 cursor-pointer">
                        <input
                          type="checkbox"
                          className="chk mt-0.5 !h-3.5 !w-3.5"
                          checked={slowLastPartCutEnabled}
                          onChange={(e) => onChangeSlowLastPartCutEnabled(e.target.checked)}
                        />
                        <span className="inline-flex items-center gap-1 leading-snug">
                          Slow last-part cut (1/3 feed)
                          <InfoTip text="Cuts the entire outer profile (all passes & ramps) of the last-cut part at 1/3 XY cutting feed rate using the same bit. Plunge rate stays unchanged." />
                        </span>
                      </label>
                      {slowLastPartCutEnabled && slowLastPartStatus && (
                        <p className="pl-5 text-[10.5px] leading-snug text-emerald-700 dark:text-emerald-300">
                          {slowLastPartStatus}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Sheet Clamp Screw Holes */}
              {mode === "nesting" && placedSheet && (
                <div className="border-t border-slate-200 dark:border-white/[0.08] pt-2.5 space-y-2">
                  {isQarnawiMode && onChangeQarnawiBottomClampHolesEnabled ? (
                    <div className="space-y-1.5">
                      <label className="flex items-start gap-2 text-[11px] text-ink-200 cursor-pointer">
                        <input
                          type="checkbox"
                          className="chk mt-0.5 !h-3.5 !w-3.5"
                          checked={qarnawiBottomClampHolesEnabled}
                          onChange={(e) => onChangeQarnawiBottomClampHolesEnabled(e.target.checked)}
                        />
                        <span className="inline-flex items-center gap-1 leading-snug">
                          Bottom clamp holes for last-cut part (Ø10mm marker · Ø4mm T2)
                          <InfoTip text="Shows Ø10mm clamp marker circles ≥5mm clear of all parts below the last-cut part and runs only a direct vertical Ø4mm plunge on T2 first (2mm depth on veneer back >2mm, 5mm on Polyboard/MDF; no Ø10 clear, no pause)." />
                        </span>
                      </label>
                      {qarnawiBottomClampHolesEnabled && qarnawiBottomClampStatus && (
                        <p
                          className={`pl-5 text-[10.5px] leading-snug ${
                            qarnawiBottomClampStatus.tone === "warn"
                              ? "text-amber-700 dark:text-amber-300"
                              : "text-emerald-700 dark:text-emerald-300"
                          }`}
                        >
                          {qarnawiBottomClampStatus.text}
                        </p>
                      )}
                    </div>
                  ) : (
                    <>
                      <label className="flex items-start gap-2 text-[11px] text-ink-200 cursor-pointer">
                        <input type="checkbox" className="chk mt-0.5 !h-3.5 !w-3.5" checked={screwHolesEnabled} disabled={!clampDrillTools.length}
                          onChange={(e) => onChangeScrewHolesEnabled(e.target.checked)} />
                        <span className="inline-flex items-center gap-1">
                          Add Ø{ATC_CLAMP_HOLE_DIAMETER}mm clamp screw holes along sheet edge
                          <InfoTip text="Pre-drills shallow pilot holes along the sheet border so you can screw down the board before cutting." />
                        </span>
                      </label>
                      {screwHolesEnabled && clampDrillTools.length > 0 && (
                        <div className="pl-5 space-y-1.5">
                          <select className="inp !py-1 text-[11px]" value={screwHoleToolNumber} onChange={(e) => { onChangeScrewHoleToolNumber(Number(e.target.value)); onChangeScrewDrillVerified(false); }}>
                            {clampDrillTools.map((t) => <option key={t.toolNumber} value={t.toolNumber}>T{t.toolNumber} · {t.name}</option>)}
                          </select>
                          <input type="number" step="0.5" min="0.5" max={placedSheet.thickness - 0.5} className="inp !py-1 font-mono text-[11px]" value={screwHoleDepth}
                            onChange={(e) => { onChangeScrewHoleDepth(Number(e.target.value) || 0); onChangeScrewDrillVerified(false); }} />
                          <label className="flex items-start gap-2 text-[10.5px] text-amber-800 dark:text-amber-200 cursor-pointer">
                            <input type="checkbox" className="chk mt-0.5 !h-3.5 !w-3.5" checked={screwDrillVerified} onChange={(e) => onChangeScrewDrillVerified(e.target.checked)} />
                            Verified physical Ø10mm clamp drill &amp; shallow depth
                          </label>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
