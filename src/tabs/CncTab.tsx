import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Download,
  FlipHorizontal2,
  FlipVertical2,
  Maximize2,
  Minimize2,
  PanelBottomClose,
  PanelBottomOpen,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Redo2,
  RotateCcw,
  Ruler,
  SlidersHorizontal,
  Undo2,
  Wand2,
  Wrench,
} from "lucide-react";
import {
  DEFAULT_CNC_LEFT_WIDTH,
  DEFAULT_CNC_RIGHT_WIDTH,
  loadCncLayoutPrefs,
  saveCncLayoutPrefs,
  shouldIgnoreCncLayoutShortcut,
  type CncLayoutPrefs,
} from "../lib/cncLayoutPrefs";
import type {
  Cabinet,
  CncController,
  CncHoldDownMode,
  CncJobToolOverrides,
  CncMaterialZZero,
  CncOperationSpec,
  CncOperationType,
  CncPanelFace,
  CncParkMode,
  CncProjectState,
  CncWorkOffset,
  CncWorkflowMode,
  CutBitMode,
  ManualSheetPlacementMap,
  PanelItem,
  PartMaterial,
  ProjectInfo,
  Settings,
} from "../types";
import {
  allProjectPartsMerged,
  type CutListOverrides,
  type GrainOverrides,
  type RotationOverrides,
  type SizeOverrides,
  type SkipNestOverrides,
} from "../lib/model";
import { applyManualPlacementsToGroups, auditSheetPlacementsDetailed, autoSpaceSheetPlacements, canonicalNestableParts, effectiveRotDeg, ensureSheetBitMeta, findPullInsidePosition, isCncPlacementLocked, isSpareToeKickPart, measureSheetMinPartGapMm, nestingPartsSig, nestingSettingsSig, primeNestCache, resolveSheetCutParams, roundMm2, runNesting, snapFreePlacementPosition, solveManualMoveWithPush, type NestGroup, type NestRunProgress, type PushedNeighborMove, type RotDeg, type Sheet, type SheetPlacementAudit } from "../lib/nesting";
import { buildDrawerGrooveFixPatch } from "../lib/drawerGrooveOrientation";
import { buildQarnawiCncArchivePath, countSheetsByMaterial, isQarnawiMethod } from "../lib/qarnawiZipLayout";
import { buildPartTransformPlacement, buildResetSheetMirrorPatch, buildSheetMirrorPatch } from "../lib/sheetMirror";
import { clearSavedNesting, getSavedNesting, hydrateSavedNesting, saveNestingSnapshot, type SavedNestingSnapshot } from "../lib/savedNesting";
import { getCabinetGroups } from "../lib/cabinetGroups";
import {
  buildCabinetCutStatusSummaries,
  buildCabinetMeasurementSignature,
  buildRenestPlan,
  computeCutSheetDiff,
  filterManualPlacementsForFrozenSheets,
  hasPendingCutStageChanges,
  isFrozenPlacedPartKey,
  isSheetKeyCut,
  isSheetKeyFrozen,
  mergeFrozenWithUncutGroups,
  normalizeCutSheetState,
  sheetKeyOf,
  skipNestSignature,
  toggleStagedCutSheet,
} from "../lib/cutSheets";
import { CutStatusSummaryPanel } from "../components/CutStatusSummaryPanel";
import { PreCncMeasurementModal } from "../components/PreCncMeasurementModal";
import NestWorker from "../lib/nesting.worker?worker&inline";
import {
  QARNAWI_CLAMP_MIN_CENTER_OFFSET,
  cncProgramExtension,
  cncSheetClampHoleLocations,
  cncSheetDefaultStartNodes,
  cncSheetPartOrder,
  clampPilotDiameterForProfile,
  findClampPilotTool,
  generateCncSheetProgram,
  generateCncSheetToolpaths,
  isClampPilotCapableProfile,
  resolveSheetClampHoles,
  type CncSheetScrewHoleSpec,
  type CncSimMove,
} from "../lib/gcode";
import {
  ATC_CLAMP_HOLE_DEFAULT_DEPTH,
  ATC_CLAMP_HOLE_DIAMETER,
  BUILTIN_MACHINE_PRESETS,
  MIN_CNC_PLUNGE_RATE,
  clampPilotDepthForProfile,
  minFeedRateForTool,
  applyJobToolingToProfile,
  buildAtcPhaseSummary,
  isIzzatProfile,
  optimizeAtcOperationSequence,
  recommendAtcToolForOperation,
  resolveJobTooling,
  resolveEffectiveToolFeed,
  resolveEffectiveToolPlunge,
  safeMarginForCutBit,
} from "../lib/atcTools";
import { evaluateFeedSafetyGate } from "../lib/toolSafety";
import { toSyntecCrlf } from "../lib/syntecPostProcessor";
import { toolpathGeometrySignature, computeEqualStepDownDepths, type Toolpath, type ToolpathSetup, type WorkOrigin } from "../lib/toolpath";
import { formatCncSheetFilename, formatCncSheetLabel, gapForCutBit, makeUniqueFilename } from "../lib/defaults";
import {
  generatePointToPointProgram,
  partCanonicalKey,
  recognizePartOperations,
  reNestUnlockedPartsOnSheet,
  selectToolForOperation,
} from "../lib/camEngine";
import {
  buildSheetManufacturingRecord,
  computeCncRevisionHash,
  runCncValidation,
  type CncValidationIssue,
  type SheetManufacturingRecord,
} from "../lib/cncValidation";
import { downloadBlob, downloadRaw, sanitizeExportFilename } from "../lib/export";
import { createZipArchive } from "../lib/zip";
import { useUiTheme } from "../lib/theme";
import { emitToast } from "../lib/toast";
import { Btn, Empty } from "../components/ui";
import {
  CNC_PRIMARY_STEPS,
  buildBackplot,
  buildGeometryPreviewMoves,
  hasRenderableToolpath,
  mapValidationStepToPrimary,
  partStartPreferenceKey,
  partStartSimilarityPreferenceKey,
  pathLength,
  toolpathPassCount,
  type CncHistorySnapshot,
  type CncPrimaryStepId,
  type CncSelectionTarget,
} from "../components/cnc/cncTypes";
import { CncLeftTreePanel } from "../components/cnc/CncLeftTreePanel";
import { CncRightInspector } from "../components/cnc/CncRightInspector";
import { CncSheetsView } from "../components/cnc/CncSheetsView";
import { CncViewportCanvas } from "../components/cnc/CncViewportCanvas";
import { CncMachineModal } from "../components/cnc/CncMachineModal";
import { CncToolLibraryModal } from "../components/cnc/CncToolLibraryModal";
import { CncSpeedPresetModal } from "../components/CncSpeedPresetModal";
import { ShopStandardsModal } from "../components/ShopStandardsModal";
import { Gauge } from "lucide-react";
import { CncBottomPanel } from "../components/cnc/CncBottomPanel";
import { WorkshopAuditModal } from "../components/WorkshopAuditModal";
import { buildUnifiedWorkshopAudit } from "../lib/workshopAudit";
import { ShieldAlert } from "lucide-react";

const EMPTY_NEST_PROGRESS: NestRunProgress = { running: false, phase: "Waiting to nest", done: 0, total: 0, groups: [] };

function createEmptyCncState(): CncProjectState {
  return {
    workflowMode: "nesting",
    basicMode: true,
    selectedPartKeys: [],
    operationOverrides: {},
    customOperations: {},
    partGeometrySignatures: {},
    lockedPlacements: {},
  };
}

/** Find the next sheet target across the current material group and subsequent non-empty groups. */
export function findNextSheetTarget(
  groups: ReadonlyArray<{ key: string; sheets: ReadonlyArray<unknown> }>,
  currentGroupKey: string,
  currentSheetIndex: number,
): { groupKey: string; sheetIndex: number; crossedGroup: boolean } | null {
  if (!groups.length) return null;
  let gi = groups.findIndex((g) => g.key === currentGroupKey);
  if (gi < 0) gi = 0;
  const curGroup = groups[gi];
  if (curGroup && currentSheetIndex + 1 < curGroup.sheets.length) {
    return { groupKey: curGroup.key, sheetIndex: currentSheetIndex + 1, crossedGroup: false };
  }
  for (let nextGi = gi + 1; nextGi < groups.length; nextGi++) {
    const g = groups[nextGi];
    if (g.sheets.length > 0) {
      return { groupKey: g.key, sheetIndex: 0, crossedGroup: true };
    }
  }
  return null;
}

export function CncTab({
  cabinets,
  settings,
  setSettings,
  grain = {},
  panels = [],
  rotation = {},
  skipNest = {},
  sizeOverride = {},
  cutListOverrides = {},
  manualSheetPlacements = {},
  setManualSheetPlacements,
  savedNestingScope = "default",
  project,
  setProject,
}: {
  cabinets: Cabinet[];
  settings: Settings;
  setSettings: (settings: Settings) => void;
  grain?: GrainOverrides;
  panels?: PanelItem[];
  rotation?: RotationOverrides;
  skipNest?: SkipNestOverrides;
  sizeOverride?: SizeOverrides;
  cutListOverrides?: CutListOverrides;
  manualSheetPlacements?: ManualSheetPlacementMap;
  setManualSheetPlacements?: (fn: (m: ManualSheetPlacementMap) => ManualSheetPlacementMap) => void;
  savedNestingScope?: string;
  project?: ProjectInfo;
  setProject?: (project: ProjectInfo) => void;
}) {
  const isDark = useUiTheme() === "dark";

  const parts = useMemo(
    () => allProjectPartsMerged(cabinets, settings, project ?? null, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides),
    [cabinets, settings, project, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides],
  );
  const projectGroups = useMemo(() => getCabinetGroups(project), [project]);
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const cabGroupMap = useMemo(() => new Map(cabinets.map((c) => [c.id, c.groupId ?? null])), [cabinets]);
  const allCanonicalParts = useMemo(() => canonicalNestableParts(parts), [parts]);
  const machinableParts = useMemo(() => {
    const uncut = allCanonicalParts.filter((p) => !p.skipNest);
    if (groupFilter === "all") return uncut;
    return uncut.filter((p) => {
      const gid = p.groupId ?? cabGroupMap.get(p.cabId) ?? null;
      return groupFilter === "__ungrouped__" ? !gid : gid === groupFilter;
    });
  }, [allCanonicalParts, groupFilter, cabGroupMap]);

  // Persistent Project CNC State (backed by project.cncState when available)
  const [localCncState, setLocalCncState] = useState<CncProjectState>(() => project?.cncState ?? createEmptyCncState());
  const cncState = project?.cncState ?? localCncState;
  const projectRef = useRef(project);
  projectRef.current = project;

  const updateCncState = useCallback(
    (updater: (prev: CncProjectState) => CncProjectState) => {
      const base = projectRef.current?.cncState ?? localCncState;
      const next = updater(base);
      setLocalCncState(next);
      if (projectRef.current && setProject) {
        setProject({ ...projectRef.current, cncState: next });
      }
    },
    [localCncState, setProject],
  );

  // Sync when project changes externally (e.g. open project JSON)
  useEffect(() => {
    if (project?.cncState) {
      setLocalCncState(project.cncState);
    }
  }, [project?.cncState]);

  // Cut-sheet tracking synced with NestingTab via project.cutSheets (NO auto re-nest!)
  const [includeCutSheets, setIncludeCutSheets] = useState(false);
  const [confirmedMeasurementSig, setConfirmedMeasurementSig] = useState<string | null>(null);
  const [measureCheckOpen, setMeasureCheckOpen] = useState(false);
  const [pendingMeasureAction, setPendingMeasureAction] = useState<{ label: string; run: () => void } | null>(null);
  const [localCutState, setLocalCutState] = useState(() => normalizeCutSheetState(project?.cutSheets));
  useEffect(() => {
    if (project?.cutSheets) {
      setLocalCutState(normalizeCutSheetState(project.cutSheets));
    }
  }, [project?.cutSheets]);
  const cutState = project ? normalizeCutSheetState(project.cutSheets) : localCutState;
  const cutStateRef = useRef(cutState);
  cutStateRef.current = cutState;
  const updateCutSheets = useCallback(
    (next: ReturnType<typeof normalizeCutSheetState>) => {
      setLocalCutState(next);
      if (projectRef.current && setProject) {
        setProject({ ...projectRef.current, cutSheets: next });
      }
    },
    [setProject],
  );
  const handleToggleSheetCut = useCallback(
    (sk: string) => {
      updateCutSheets(toggleStagedCutSheet(cutStateRef.current, sk));
    },
    [updateCutSheets],
  );
  const pendingCutChanges = useMemo(() => hasPendingCutStageChanges(cutState), [cutState]);

  // Active Machine Profile
  const profile =
    settings.machineProfiles?.find((item) => item.id === settings.activeMachineProfileId) ??
    settings.machineProfiles?.[0];

  // Step & Workspace Layout State (Board-First Collapsible Layout)
  const [step, setStep] = useState<CncPrimaryStepId>("simulate");
  const [viewMode, setViewMode] = useState<"2d" | "3d" | "gcode">(() => settings.cncSimulation.viewMode ?? "2d");
  const userChoseViewModeRef = useRef(false);
  const handleChangeViewMode = useCallback((next: "2d" | "3d" | "gcode") => {
    userChoseViewModeRef.current = true;
    setViewMode(next);
  }, []);
  const [layoutPrefs, setLayoutPrefs] = useState<CncLayoutPrefs>(() => loadCncLayoutPrefs());
  const [fullBoard, setFullBoard] = useState(false);
  const [cncFullscreen, setCncFullscreen] = useState(false);
  const [lastValidatedRevHash, setLastValidatedRevHash] = useState<string>("");
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const toolsMenuRef = useRef<HTMLDivElement>(null);
  const preFullBoardPrefsRef = useRef<CncLayoutPrefs | null>(null);

  useEffect(() => {
    if (!toolsMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!toolsMenuRef.current?.contains(e.target as Node)) setToolsMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setToolsMenuOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [toolsMenuOpen]);

  const leftOpen = layoutPrefs.leftTree;
  const rightOpen = layoutPrefs.rightInspector;
  const bottomCollapsed = !layoutPrefs.bottomPanel;
  const showSimParams = layoutPrefs.topRibbon;
  const cutBannerExpanded = layoutPrefs.cutBannerExpanded;

  const updateLayoutPref = useCallback((patch: Partial<CncLayoutPrefs>) => {
    setFullBoard(false);
    setLayoutPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveCncLayoutPrefs(next);
      return next;
    });
  }, []);

  const setLeftOpen = useCallback(
    (updater: boolean | ((v: boolean) => boolean)) => {
      setFullBoard(false);
      setLayoutPrefs((prev) => {
        const nextVal = typeof updater === "function" ? updater(prev.leftTree) : updater;
        const next = { ...prev, leftTree: nextVal };
        saveCncLayoutPrefs(next);
        return next;
      });
    },
    [],
  );

  const setRightOpen = useCallback(
    (updater: boolean | ((v: boolean) => boolean)) => {
      setFullBoard(false);
      setLayoutPrefs((prev) => {
        const nextVal = typeof updater === "function" ? updater(prev.rightInspector) : updater;
        const next = { ...prev, rightInspector: nextVal };
        saveCncLayoutPrefs(next);
        return next;
      });
    },
    [],
  );

  const setBottomCollapsed = useCallback(
    (updater: boolean | ((v: boolean) => boolean)) => {
      setFullBoard(false);
      setLayoutPrefs((prev) => {
        const prevCollapsed = !prev.bottomPanel;
        const nextCollapsed = typeof updater === "function" ? updater(prevCollapsed) : updater;
        const next = { ...prev, bottomPanel: !nextCollapsed };
        saveCncLayoutPrefs(next);
        return next;
      });
    },
    [],
  );

  const setShowSimParams = useCallback(
    (updater: boolean | ((v: boolean) => boolean)) => {
      setFullBoard(false);
      setLayoutPrefs((prev) => {
        const nextVal = typeof updater === "function" ? updater(prev.topRibbon) : updater;
        const next = { ...prev, topRibbon: nextVal };
        saveCncLayoutPrefs(next);
        return next;
      });
    },
    [],
  );

  const toggleFullBoard = useCallback(() => {
    setFullBoard((active) => {
      if (!active) {
        preFullBoardPrefsRef.current = layoutPrefs;
        const hidden: CncLayoutPrefs = {
          topRibbon: false,
          leftTree: false,
          rightInspector: false,
          bottomPanel: false,
          cutBannerExpanded: false,
        };
        setLayoutPrefs(hidden);
        return true;
      }
      const restore = preFullBoardPrefsRef.current ?? loadCncLayoutPrefs();
      preFullBoardPrefsRef.current = null;
      setLayoutPrefs(restore);
      saveCncLayoutPrefs(restore);
      return false;
    });
  }, [layoutPrefs]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (shouldIgnoreCncLayoutShortcut(e.target)) return;
      if (machineModalOpen || toolModalOpen || presetsModalOpen || standardsModalOpen || auditOpen || measureCheckOpen) return;
      const key = e.key.toLowerCase();
      if (key === "t") {
        e.preventDefault();
        setShowSimParams((v) => !v);
      } else if (e.key === "[") {
        e.preventDefault();
        setLeftOpen((v) => !v);
      } else if (e.key === "]") {
        e.preventDefault();
        setRightOpen((v) => !v);
      } else if (key === "b") {
        e.preventDefault();
        setBottomCollapsed((v) => !v);
      } else if (key === "c") {
        e.preventDefault();
        updateLayoutPref({ cutBannerExpanded: !layoutPrefs.cutBannerExpanded });
      } else if (key === "f") {
        e.preventDefault();
        toggleFullBoard();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    layoutPrefs.cutBannerExpanded,
    toggleFullBoard,
    setLeftOpen,
    setRightOpen,
    setBottomCollapsed,
    setShowSimParams,
    updateLayoutPref,
  ]);

  const [leftWidth, setLeftWidth] = useState(() => layoutPrefs.leftWidth ?? DEFAULT_CNC_LEFT_WIDTH);
  const [rightWidth, setRightWidth] = useState(() => layoutPrefs.rightWidth ?? DEFAULT_CNC_RIGHT_WIDTH);
  const [machineModalOpen, setMachineModalOpen] = useState(false);
  const [toolModalOpen, setToolModalOpen] = useState(false);
  const [presetsModalOpen, setPresetsModalOpen] = useState(false);
  const [standardsModalOpen, setStandardsModalOpen] = useState(false);
  const [bottomHeight, setBottomHeight] = useState(160);
  const [compareK4Requested, setCompareK4Requested] = useState(false);

  const workflowMode: CncWorkflowMode = cncState.workflowMode ?? "nesting";
  const basicMode = cncState.basicMode ?? true;

  // Selected Parts (Step 1)
  const selectedPartKeys = useMemo(() => {
    const keys = cncState.selectedPartKeys ?? [];
    if (!keys.length) return new Set<string>(machinableParts.map(partCanonicalKey));
    const valid = new Set(machinableParts.map(partCanonicalKey));
    return new Set(keys.filter((k) => valid.has(k)));
  }, [cncState.selectedPartKeys, machinableParts]);

  const partsForNesting = useMemo(() => {
    const filtered = machinableParts.filter((p) => selectedPartKeys.has(partCanonicalKey(p)));
    return filtered.length ? filtered : [];
  }, [machinableParts, selectedPartKeys]);

  const liveCutDiff = useMemo(
    () => computeCutSheetDiff(allCanonicalParts, cutState.frozenSheets),
    [allCanonicalParts, cutState.frozenSheets],
  );
  const cutStatusSummaries = useMemo(
    () => buildCabinetCutStatusSummaries(cabinets, panels, allCanonicalParts, cutState.frozenSheets),
    [cabinets, panels, allCanonicalParts, cutState.frozenSheets],
  );
  const measurementSig = useMemo(
    () => buildCabinetMeasurementSignature(cabinets, panels, settings, cutState),
    [cabinets, panels, settings, cutState],
  );
  const safeManualPlacements = useMemo(
    () => filterManualPlacementsForFrozenSheets(manualSheetPlacements, cutState.frozenSheets),
    [manualSheetPlacements, cutState.frozenSheets],
  );

  // Selection Target & Active Part for Point-to-Point
  const [selection, setSelection] = useState<CncSelectionTarget>(null);
  const [ptpPartKey, setPtpPartKey] = useState<string>("");
  const [ptpFace, setPtpFace] = useState<CncPanelFace>("top");

  const activePtpPart = useMemo(() => {
    const candidates = partsForNesting.length ? partsForNesting : machinableParts;
    return candidates.find((p) => partCanonicalKey(p) === ptpPartKey) ?? candidates[0] ?? null;
  }, [partsForNesting, machinableParts, ptpPartKey]);

  // Nesting State (restored instantly from shared saved snapshot — never auto-regenerates on tab switch)
  const [savedSnap, setSavedSnap] = useState<SavedNestingSnapshot | null>(() => getSavedNesting(savedNestingScope));
  const [nestProgress, setNestProgress] = useState<NestRunProgress>(() => {
    const initial = getSavedNesting(savedNestingScope);
    if (initial && initial.groups.length > 0) {
      return { running: false, phase: "Saved layout", done: initial.groups.length, total: initial.groups.length, groups: initial.groups };
    }
    return EMPTY_NEST_PROGRESS;
  });
  useEffect(() => {
    if (savedSnap) return;
    let alive = true;
    void hydrateSavedNesting(savedNestingScope).then((snap) => {
      if (!alive || !snap || !snap.groups.length) return;
      setSavedSnap((prev) => prev ?? snap);
      setNestProgress((prev) =>
        prev.running || prev.groups.length > 0
          ? prev
          : { running: false, phase: "Saved layout", done: snap.groups.length, total: snap.groups.length, groups: snap.groups },
      );
    });
    return () => {
      alive = false;
    };
  }, [savedNestingScope, savedSnap]);
  const [nestError, setNestError] = useState<string | null>(null);
  const [groupKey, setGroupKey] = useState("");
  const [sheetIndex, setSheetIndex] = useState(0);
  const [runId, setRunId] = useState(0);
  const lastCompletedRunIdRef = useRef(0);

  const cncPartsSig = useMemo(() => nestingPartsSig(partsForNesting), [partsForNesting]);
  const cncSkipSig = useMemo(() => skipNestSignature(skipNest), [skipNest]);
  const cncNestSettingsSig = useMemo(() => nestingSettingsSig(settings), [settings]);
  const partsForNestingRef = useRef(partsForNesting);
  partsForNestingRef.current = partsForNesting;
  const allCanonicalPartsRef = useRef(allCanonicalParts);
  allCanonicalPartsRef.current = allCanonicalParts;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const cncPartsSigRef = useRef(cncPartsSig);
  cncPartsSigRef.current = cncPartsSig;
  const cncSkipSigRef = useRef(cncSkipSig);
  cncSkipSigRef.current = cncSkipSig;
  const cncNestSettingsSigRef = useRef(cncNestSettingsSig);
  cncNestSettingsSigRef.current = cncNestSettingsSig;

  // Keep local state in sync when workspace/user scope changes.
  useEffect(() => {
    const snap = getSavedNesting(savedNestingScope);
    setSavedSnap(snap);
    if (snap && snap.groups.length > 0) {
      setNestProgress({ running: false, phase: "Saved layout", done: snap.groups.length, total: snap.groups.length, groups: snap.groups });
    }
  }, [savedNestingScope]);

  const isNestOutOfDate = Boolean(
    savedSnap &&
      savedSnap.groups.length > 0 &&
      (savedSnap.partsSig !== cncPartsSig ||
        savedSnap.settingsSig !== cncNestSettingsSig ||
        (savedSnap.skipNestSig !== undefined
          ? savedSnap.skipNestSig !== cncSkipSig
          : cncSkipSig.length > 0)),
  );

  const lastAutoSigRef = useRef<string>("");
  const currentCncNestSig = `${savedNestingScope}::${cncPartsSig}::${cncNestSettingsSig}::${cncSkipSig}`;
  useEffect(() => {
    const existing = getSavedNesting(savedNestingScope);
    const isExplicitRenest = runId > 0 && runId !== lastCompletedRunIdRef.current;
    const skipChanged = Boolean(
      existing &&
        (existing.skipNestSig !== undefined
          ? existing.skipNestSig !== cncSkipSig
          : cncSkipSig.length > 0),
    );
    const allCurrentParts = partsForNestingRef.current;
    const uncutCurrentParts = allCurrentParts.filter((p) => !p.skipNest);
    const activeCut = cutStateRef.current;
    const currentSettings = settingsRef.current;
    const runPartsSig = cncPartsSigRef.current;
    const runSkipSig = cncSkipSigRef.current;
    const runSettingsSig = cncNestSettingsSigRef.current;
    if (uncutCurrentParts.length === 0) {
      if (activeCut.frozenSheets.length > 0) {
        const mergedOnly = mergeFrozenWithUncutGroups(activeCut.frozenSheets, [], currentSettings);
        const snap: SavedNestingSnapshot = {
          groups: mergedOnly,
          partsSig: runPartsSig,
          settingsSig: runSettingsSig,
          matKey: "all",
          savedAt: Date.now(),
          skipNestSig: runSkipSig,
        };
        saveNestingSnapshot(savedNestingScope, snap);
        setSavedSnap(snap);
        setNestProgress({ running: false, phase: "Saved layout (all remaining parts marked cut)", done: mergedOnly.length, total: mergedOnly.length, groups: mergedOnly });
      } else {
        clearSavedNesting(savedNestingScope);
        setSavedSnap(null);
        setNestProgress({ running: false, phase: allCurrentParts.length ? "All parts marked cut" : "No parts selected", done: 0, total: 0, groups: [] });
      }
      lastAutoSigRef.current = currentCncNestSig;
      return;
    }
    const isStale = Boolean(
      existing &&
        existing.groups.length > 0 &&
        (existing.partsSig !== cncPartsSig || existing.settingsSig !== cncNestSettingsSig || skipChanged),
    );
    const matchesSaved = Boolean(existing && existing.groups.length > 0 && !isStale);
    if (!isExplicitRenest && matchesSaved) {
      lastAutoSigRef.current = currentCncNestSig;
      return;
    }
    // Keep frozen/staged cut sheets locked unless explicitly re-nesting or marking/restoring Cut in Cut List
    if (!isExplicitRenest && !skipChanged && (activeCut.frozenSheets.length > 0 || activeCut.stagedCutKeys.length > 0)) {
      lastAutoSigRef.current = currentCncNestSig;
      return;
    }
    if (!isExplicitRenest && lastAutoSigRef.current === currentCncNestSig) {
      return;
    }
    lastAutoSigRef.current = currentCncNestSig;
    const preserveFrozenOnly = !isExplicitRenest && skipChanged && activeCut.frozenSheets.length > 0;
    const useCutPlan = preserveFrozenOnly || (isExplicitRenest && (activeCut.stagedCutKeys.length > 0 || activeCut.frozenSheets.length > 0));
    const effectiveCutState = preserveFrozenOnly
      ? { ...activeCut, stagedCutKeys: activeCut.frozenSheets.map((s) => s.sheetKey) }
      : activeCut;
    const currentDisplayGroups = applyManualPlacementsToGroups(nestProgress.groups, safeManualPlacements, currentSettings);
    const cutPlan = useCutPlan
      ? buildRenestPlan({
          currentParts: allCanonicalPartsRef.current,
          currentGroups: currentDisplayGroups,
          cutState: effectiveCutState,
          labelForSheet: (g, s) => formatCncSheetLabel(currentSettings, { material: g.material, matId: g.matId, thickness: g.thickness }, s.index),
        })
      : null;
    if (cutPlan && !preserveFrozenOnly) {
      updateCutSheets(cutPlan.nextCutState);
      if (cutPlan.warnings.length > 0) {
        emitToast(`${cutPlan.warnings.length} cut part warning${cutPlan.warnings.length === 1 ? "" : "s"} — replacements queued on uncut sheets.`, "warn");
      }
    }
    const currentParts = cutPlan ? cutPlan.partsToNest : uncutCurrentParts;
    const frozenToMerge = cutPlan ? cutPlan.nextFrozenSheets : [];
    if (cutPlan && currentParts.length === 0) {
      const mergedOnly = mergeFrozenWithUncutGroups(frozenToMerge, [], currentSettings);
      const snap: SavedNestingSnapshot = {
        groups: mergedOnly,
        partsSig: runPartsSig,
        settingsSig: runSettingsSig,
        matKey: "all",
        savedAt: Date.now(),
        skipNestSig: runSkipSig,
      };
      saveNestingSnapshot(savedNestingScope, snap);
      setSavedSnap(snap);
      lastCompletedRunIdRef.current = runId;
      setNestProgress({ running: false, phase: "Saved layout (all parts cut)", done: mergedOnly.length, total: mergedOnly.length, groups: mergedOnly });
      return;
    }
    let cancelled = false;
    setNestError(null);
    setNestProgress((c) => ({ ...c, running: true, phase: frozenToMerge.length > 0 ? "Re-nesting uncut parts…" : "Preparing nested sheets…", done: 0 }));

    const commitSaved = (rawGroups: NestGroup[]) => {
      const merged = frozenToMerge.length > 0
        ? mergeFrozenWithUncutGroups(frozenToMerge, rawGroups, currentSettings)
        : rawGroups;
      if (merged.length > 0) {
        const snap: SavedNestingSnapshot = {
          groups: merged,
          partsSig: runPartsSig,
          settingsSig: runSettingsSig,
          matKey: "all",
          savedAt: Date.now(),
          skipNestSig: runSkipSig,
        };
        const saveRes = saveNestingSnapshot(savedNestingScope, snap);
        if (!saveRes.persisted) {
          const mb = (saveRes.bytes / (1024 * 1024)).toFixed(1);
          emitToast(`CNC layout too large for browser storage (${mb} MB) — kept in memory for this session.`, "warn");
        }
        setSavedSnap(snap);
      }
      lastCompletedRunIdRef.current = runId;
      return merged;
    };

    let activeWorker: Worker | null = null;
    const runFallback = () => {
      if (cancelled) return;
      let lastPush = 0;
      void runNesting(
        currentParts,
        currentSettings,
        (p) => {
          if (cancelled) return;
          const now = performance.now();
          if (!p.running || lastPush === 0 || now - lastPush >= 120) {
            lastPush = now;
            setNestProgress((c) => ({ ...p, groups: c.groups }));
          }
        },
        () => cancelled,
      )
        .then((rawGroups) => {
          if (!cancelled) {
            if (!frozenToMerge.length) primeNestCache(currentParts, currentSettings, rawGroups);
            const merged = commitSaved(rawGroups);
            setNestProgress({ running: false, phase: "Saved layout", done: merged.length, total: merged.length, groups: merged });
          }
        })
        .catch((error: unknown) => {
          if (!cancelled) {
            setNestError(`Nesting error: ${error instanceof Error ? error.message : String(error)}`);
            setNestProgress((c) => ({ ...c, running: false, phase: "Nesting failed" }));
          }
        });
    };

    try {
      const w = new NestWorker();
      activeWorker = w;
      let lastPush = 0;
      let finalGroups: NestGroup[] = [];
      w.onmessage = (e: MessageEvent) => {
        if (cancelled) return;
        const m = e.data as { type: string; p?: NestRunProgress; message?: string };
        if (m.type === "progress" && m.p) {
          if (m.p.groups.length > 0) finalGroups = m.p.groups;
          const now = performance.now();
          if (!m.p.running || lastPush === 0 || now - lastPush >= 120) {
            lastPush = now;
            setNestProgress((c) => ({ ...m.p!, groups: c.groups }));
          }
        } else if (m.type === "done") {
          w.terminate();
          if (activeWorker === w) activeWorker = null;
          if (finalGroups.length === 0 && currentParts.length > 0) {
            runFallback();
            return;
          }
          if (!frozenToMerge.length) primeNestCache(currentParts, currentSettings, finalGroups);
          const merged = commitSaved(finalGroups);
          setNestProgress({ running: false, phase: "Saved layout", done: merged.length, total: merged.length, groups: merged });
        } else if (m.type === "error") {
          w.terminate();
          if (activeWorker === w) activeWorker = null;
          runFallback();
        }
      };
      w.onerror = () => {
        w.terminate();
        if (activeWorker === w) activeWorker = null;
        runFallback();
      };
      w.postMessage({ type: "run", parts: currentParts, settings: currentSettings });
    } catch {
      runFallback();
    }

    return () => {
      cancelled = true;
      if (activeWorker) {
        activeWorker.postMessage({ type: "stop" });
        activeWorker.terminate();
        activeWorker = null;
      }
    };
  }, [savedNestingScope, runId, currentCncNestSig]);

  const groups = useMemo(
    () => applyManualPlacementsToGroups(nestProgress.groups, safeManualPlacements, settings),
    [nestProgress.groups, safeManualPlacements, settings],
  );
  const manualOverrideCount = Object.keys(manualSheetPlacements ?? {}).length;
  const removedSpareCount = useMemo(
    () => Object.values(manualSheetPlacements ?? {}).filter((entry) => entry.removed === true).length,
    [manualSheetPlacements],
  );
  const totalProjectSheets = useMemo(() => groups.reduce((sum, g) => sum + g.sheets.length, 0), [groups]);
  const activeGroup = groups.find((g) => g.key === groupKey) ?? groups[0] ?? null;
  const activeSheet = activeGroup?.sheets[sheetIndex] ?? activeGroup?.sheets[0] ?? null;
  const activeSheetIndex = activeGroup?.sheets[sheetIndex] ? sheetIndex : 0;
  const activeSheetKey = activeGroup && activeSheet ? sheetKeyOf(activeGroup.key, activeSheet.index) : null;
  const activeSheetIsCut = activeSheetKey ? isSheetKeyCut(cutState, activeSheetKey) : false;
  const activeSheetIsFrozen = activeSheetKey ? isSheetKeyFrozen(cutState, activeSheetKey) : false;
  const cutSheetCount = useMemo(
    () => groups.reduce((sum, g) => sum + g.sheets.filter((s) => isSheetKeyCut(cutState, sheetKeyOf(g.key, s.index))).length, 0),
    [groups, cutState],
  );
  const exportableMaterialCount = useMemo(
    () =>
      activeGroup
        ? activeGroup.sheets.filter((s) => includeCutSheets || !isSheetKeyCut(cutState, sheetKeyOf(activeGroup.key, s.index))).length
        : 0,
    [activeGroup, includeCutSheets, cutState],
  );
  const exportableProjectCount = useMemo(
    () =>
      groups.reduce(
        (sum, g) => sum + g.sheets.filter((s) => includeCutSheets || !isSheetKeyCut(cutState, sheetKeyOf(g.key, s.index))).length,
        0,
      ),
    [groups, includeCutSheets, cutState],
  );

  useEffect(() => {
    if (groups.some((g) => g.key === groupKey)) return;
    if (groups[0]) {
      setGroupKey(groups[0].key);
      setSheetIndex(0);
    } else {
      setGroupKey("");
      setSheetIndex(0);
    }
  }, [groups, groupKey]);

  // Sheet Layout, Cut Order & Start Node Preferences
  // Single source of truth: cut order persists in project.cncState.partOrderBySheet;
  // part positions/rotations/mirrors persist directly in manualSheetPlacements (auto-saved & shared across all tabs).
  const partOrderBySheet = useMemo(() => cncState.partOrderBySheet ?? {}, [cncState.partOrderBySheet]);
  const setPartOrderBySheet = useCallback(
    (updater: Record<string, number[]> | ((prev: Record<string, number[]>) => Record<string, number[]>)) => {
      updateCncState((prev) => {
        const current = prev.partOrderBySheet ?? {};
        const next = typeof updater === "function" ? updater(current) : updater;
        return { ...prev, partOrderBySheet: next };
      });
    },
    [updateCncState],
  );
  const [dragPreview, setDragPreview] = useState<{
    sheetKey: string;
    partIndex: number;
    x: number;
    y: number;
    pushed: PushedNeighborMove[];
  } | null>(null);
  const dragPreviewRef = useRef<{
    sheetKey: string;
    partIndex: number;
    x: number;
    y: number;
    pushed: PushedNeighborMove[];
  } | null>(null);
  useEffect(() => {
    dragPreviewRef.current = dragPreview;
  }, [dragPreview]);
  useEffect(() => {
    dragPreviewRef.current = null;
    setDragPreview(null);
  }, [activeSheetKey]);
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);
  const [autoPushEnabled, setAutoPushEnabled] = useState<boolean>(true);
  const [freeDragEnabled, setFreeDragEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem("cnc-free-drag");
      return saved === null ? true : saved === "1";
    } catch {
      return true;
    }
  });
  const [focusRedNonce, setFocusRedNonce] = useState<number>(0);
  const [startNodePreferences, setStartNodePreferences] = useState<Record<string, number>>({});
  const [applyStartNodeToSimilar, setApplyStartNodeToSimilar] = useState(false);
  const [arrangeSequenceActive, setArrangeSequenceActive] = useState(false);
  const [arrangePickedOrder, setArrangePickedOrder] = useState<number[]>([]);
  const [focusBoard, setFocusBoard] = useState<number | null>(null);
  const [placementMessage, setPlacementMessage] = useState("");

  // Undo / Redo Stacks
  const [undoStack, setUndoStack] = useState<CncHistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<CncHistorySnapshot[]>([]);

  const takeSnapshot = useCallback((): CncHistorySnapshot => ({
    selectedPartKeys: [...selectedPartKeys],
    operationOverrides: JSON.parse(JSON.stringify(cncState.operationOverrides ?? {})),
    customOperations: JSON.parse(JSON.stringify(cncState.customOperations ?? {})),
    lockedPlacements: JSON.parse(JSON.stringify(cncState.lockedPlacements ?? {})),
    partOrderBySheet: JSON.parse(JSON.stringify(partOrderBySheet)),
    ...(setManualSheetPlacements
      ? { manualSheetPlacements: JSON.parse(JSON.stringify(manualSheetPlacements ?? {})) }
      : {}),
  }), [selectedPartKeys, cncState, partOrderBySheet, setManualSheetPlacements, manualSheetPlacements]);

  const pushUndo = useCallback(() => {
    const snap = takeSnapshot();
    setUndoStack((s) => [...s.slice(-24), snap]);
    setRedoStack([]);
  }, [takeSnapshot]);

  const restoreSnapshot = useCallback((snap: CncHistorySnapshot) => {
    updateCncState((prev) => ({
      ...prev,
      selectedPartKeys: snap.selectedPartKeys,
      operationOverrides: snap.operationOverrides,
      customOperations: snap.customOperations,
      lockedPlacements: snap.lockedPlacements,
      partOrderBySheet: snap.partOrderBySheet,
    }));
    dragPreviewRef.current = null;
    setDragPreview(null);
    if (setManualSheetPlacements && snap.manualSheetPlacements !== undefined) {
      const restored = snap.manualSheetPlacements;
      setManualSheetPlacements(() => restored);
    }
  }, [updateCncState, setManualSheetPlacements]);

  const handleUndo = useCallback(() => {
    if (!undoStack.length) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, takeSnapshot()]);
    setUndoStack((u) => u.slice(0, -1));
    restoreSnapshot(prev);
  }, [undoStack, takeSnapshot, restoreSnapshot]);

  const handleRedo = useCallback(() => {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, takeSnapshot()]);
    setRedoStack((r) => r.slice(0, -1));
    restoreSnapshot(next);
  }, [redoStack, takeSnapshot, restoreSnapshot]);

  // Setup & Post-Processor Parameters
  const simCfg = settings.cncSimulation;
  const [postController, setPostController] = useState<CncController>(() => simCfg.controller ?? profile?.controller ?? "syntec-atc");
  const [workOffset, setWorkOffset] = useState<CncWorkOffset>(() => simCfg.workOffset ?? "G54");
  const [rampEnabled, setRampEnabled] = useState<boolean>(() => simCfg.rampEnabled ?? true);
  const [rampLengthMm, setRampLengthMm] = useState<number>(() => simCfg.rampLengthMm ?? 20);
  const [holdDownMode, setHoldDownMode] = useState<CncHoldDownMode>(() => simCfg.holdDownMode ?? "none");
  const [onionSkinMm, setOnionSkinMm] = useState<number>(() => simCfg.onionSkinMm ?? 0.5);
  const [useCannedDrill, setUseCannedDrill] = useState<boolean>(() => simCfg.useCannedDrill ?? false);
  const [exactStopG61, setExactStopG61] = useState<boolean>(() => simCfg.exactStopG61 ?? false);
  const [vacuumControl, setVacuumControl] = useState<boolean>(() => simCfg.vacuumControl ?? false);
  const [parkMode, setParkMode] = useState<CncParkMode>(() => simCfg.parkMode ?? "safe-z");
  const [optimizeRapids, setOptimizeRapids] = useState<boolean>(() => simCfg.optimizeRapids ?? true);
  const [machineHomeX, setMachineHomeX] = useState<number>(() => simCfg.machineHomeX ?? 0);
  const [machineHomeY, setMachineHomeY] = useState<number>(() => simCfg.machineHomeY ?? 3050);
  const [machineParkZ, setMachineParkZ] = useState<number>(() => simCfg.machineParkZ ?? 120);
  const [safeZ, setSafeZ] = useState<number>(() => simCfg.safeZ ?? 70);
  const [origin, setOrigin] = useState<WorkOrigin>(() => simCfg.origin ?? "bottom-left");
  const [materialZZero, setMaterialZZero] = useState<CncMaterialZZero>("bottom");
  const [grooveDepth, setGrooveDepth] = useState<number>(() => simCfg.grooveDepth ?? 8);
  const [tabCount, setTabCount] = useState<number>(() => simCfg.tabCount ?? 4);
  const [tabWidth, setTabWidth] = useState<number>(() => simCfg.tabWidth ?? 8);
  const [tabThickness, setTabThickness] = useState<number>(() => simCfg.tabThickness ?? 2);
  const [spindleRpm, setSpindleRpm] = useState<number>(() => profile?.spindleSpeed ?? 15000);
  const [rpmVerified, setRpmVerified] = useState<boolean>(() => Boolean(profile?.customConfigured));

  const [screwHolesEnabled, setScrewHolesEnabled] = useState(false);
  const clampDrillTools = useMemo(
    () => (profile?.tools ?? []).filter((t) => t.enabled && t.kind === "drill" && Math.abs(t.diameter - ATC_CLAMP_HOLE_DIAMETER) <= 0.1),
    [profile?.tools],
  );
  const [screwHoleToolNumber, setScrewHoleToolNumber] = useState<number>(() => clampDrillTools[0]?.toolNumber ?? 0);
  const [screwHoleDepth, setScrewHoleDepth] = useState<number>(ATC_CLAMP_HOLE_DEFAULT_DEPTH);
  const [screwDrillVerified, setScrewDrillVerified] = useState(false);

  const [acknowledged, setAcknowledged] = useState(false);
  const [batchAcknowledged, setBatchAcknowledged] = useState(false);
  const [batchExportMessage, setBatchExportMessage] = useState("");
  const [selectedSpareKeys, setSelectedSpareKeys] = useState<Set<string>>(() => new Set());
  const [hasSimulated, setHasSimulated] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [pendingAuditAction, setPendingAuditAction] = useState<(() => void) | null>(null);

  // Sync SafeZ, Home/Park & RPM when machine profile changes
  const profileId = profile?.id ?? "";
  useEffect(() => {
    if (!profile) return;
    setPostController(profile.controller);
    setMaterialZZero("bottom");
    setSpindleRpm(profile.spindleSpeed);
    setRpmVerified(Boolean(profile.customConfigured));
    setAcknowledged(false);
    setBatchAcknowledged(false);
    if (profile.homeX !== undefined) setMachineHomeX(profile.homeX);
    if (profile.homeY !== undefined) setMachineHomeY(profile.homeY);
    if (profile.parkZ !== undefined) setMachineParkZ(profile.parkZ);
    if (profile.defaultWorkOffset) setWorkOffset(profile.defaultWorkOffset);
    const thk = activeSheet?.thickness ?? 18;
    const desiredSafeZ = profile.defaultSafeZ ?? 70;
    setSafeZ(desiredSafeZ > thk ? desiredSafeZ : Math.ceil(thk + 2));
  }, [profileId]);

  useEffect(() => {
    if (clampDrillTools.length && !clampDrillTools.some((t) => t.toolNumber === screwHoleToolNumber)) {
      setScrewHoleToolNumber(clampDrillTools[0].toolNumber);
    }
  }, [clampDrillTools, screwHoleToolNumber]);

  // Per-operation bit selection state (persisted directly in settings.cncSimulation)
  const cutBitMode: CutBitMode = settings.cncSimulation.cutBitMode ?? "auto-from-gap";
  const jobToolOverrides: CncJobToolOverrides = useMemo(
    () => ({
      holeToolNumber: settings.cncSimulation.holeToolNumber,
      drawerGrooveToolNumber: settings.cncSimulation.drawerGrooveToolNumber,
      linearGrooveToolNumber: settings.cncSimulation.linearGrooveToolNumber,
      cutToolNumber: settings.cncSimulation.cutToolNumber,
      shelfDrawerHoleToolChoice: settings.cncSimulation.shelfDrawerHoleToolChoice ?? "t5",
      use4mmForSmallPartsOn6mmSheet: settings.cncSimulation.use4mmForSmallPartsOn6mmSheet !== false,
    }),
    [
      settings.cncSimulation.holeToolNumber,
      settings.cncSimulation.drawerGrooveToolNumber,
      settings.cncSimulation.linearGrooveToolNumber,
      settings.cncSimulation.cutToolNumber,
      settings.cncSimulation.shelfDrawerHoleToolChoice,
      settings.cncSimulation.use4mmForSmallPartsOn6mmSheet,
    ],
  );
  const patchCncToolSim = useCallback(
    (patch: Partial<Settings["cncSimulation"]>) => {
      setAcknowledged(false);
      setSettings({
        ...settings,
        cncSimulation: {
          ...settings.cncSimulation,
          ...patch,
        },
      });
    },
    [settings, setSettings],
  );

  const activeSheetCutParams = useMemo(
    () => resolveSheetCutParams(activeSheet, settings),
    [activeSheet, settings],
  );
  const resolvedTooling = useMemo(
    () =>
      resolveJobTooling(profile, activeSheetCutParams.gapMm, cutBitMode, jobToolOverrides, {
        stockThicknessMm: activeSheet?.thickness,
        material: activeSheet?.material,
      }),
    [profile, activeSheetCutParams.gapMm, cutBitMode, jobToolOverrides, activeSheet?.thickness, activeSheet?.material],
  );
  const effectiveBaseProfile = useMemo(() => {
    const applied = applyJobToolingToProfile(profile, resolvedTooling);
    if (!applied) return applied;
    return {
      ...applied,
      feedRate: resolveEffectiveToolFeed(resolvedTooling.cutTool, applied.feedRate),
      plungeRate: resolveEffectiveToolPlunge(resolvedTooling.cutTool, applied.plungeRate),
      ...(applied.extensionDrillUnit
        ? {
            extensionDrillUnit: {
              ...applied.extensionDrillUnit,
              plungeRate: Math.max(MIN_CNC_PLUNGE_RATE, applied.extensionDrillUnit.plungeRate || 0),
            },
          }
        : {}),
      tools: applied.tools.map((t) =>
        t.enabled && t.diameter > 0
          ? {
              ...t,
              feedRate: resolveEffectiveToolFeed(t, applied.feedRate),
              plungeRate: resolveEffectiveToolPlunge(t, applied.plungeRate),
            }
          : t,
      ),
    };
  }, [profile, resolvedTooling]);

  // Automatically heal undersized saved sheet margins for ANY active outer cut bit (e.g. T6 Ø6mm -> ≥7mm, Ø8mm -> ≥9mm, Ø12.7mm -> ≥14mm)
  const activeCutDia = resolvedTooling.cutTool?.diameter ?? 0;
  const requiredSafeMargin = activeCutDia > 0 ? safeMarginForCutBit(activeCutDia) : 0;
  const autoMarginHealRef = useRef<string>("");
  useEffect(() => {
    if (workflowMode !== "nesting" || activeCutDia <= 0 || settings.sheetMargin >= requiredSafeMargin) return;
    if (activeSheetCutParams.isAutoBit && cutBitMode === "auto-from-gap") return;
    const key = `${profile?.id ?? ""}:${activeCutDia}:${settings.sheetMargin}`;
    if (autoMarginHealRef.current === key) return;
    autoMarginHealRef.current = key;
    const nextGap = settings.partClearance + 1e-4 < activeCutDia ? gapForCutBit(activeCutDia) : settings.partClearance;
    setSettings({
      ...settings,
      bitDiameter: activeCutDia,
      partClearance: nextGap,
      sheetMargin: requiredSafeMargin,
    });
    setRunId((r) => r + 1);
    emitToast(`Sheet margin auto-set to ${requiredSafeMargin}mm for Ø${activeCutDia}mm bit — re-nesting.`, "ok");
  }, [workflowMode, profile?.id, activeCutDia, requiredSafeMargin, settings, setSettings, activeSheetCutParams.isAutoBit, cutBitMode]);

  // Canonical Operations Recognition Across All Parts (uses raw jobToolOverrides so Auto 4/6/T15 rules run per feature size)
  const operationsByPart = useMemo(() => {
    const map = new Map<string, CncOperationSpec[]>();
    if (!effectiveBaseProfile) return map;
    for (const part of machinableParts) {
      map.set(partCanonicalKey(part), recognizePartOperations(part, effectiveBaseProfile, settings, cncState, jobToolOverrides));
    }
    return map;
  }, [machinableParts, effectiveBaseProfile, settings, cncState, jobToolOverrides]);

  // Active Sheet Derived Data
  const margin = settings.sheetMargin;
  const clampAxis = activeGroup?.clampAxis ?? (settings.nestDirection === "Y" ? "Y" : "X");
  const activeLayoutKey = activeGroup && activeSheet ? sheetKeyOf(activeGroup.key, activeSheet.index) : "";
  const placedSheet: Sheet | null = useMemo(() => {
    if (!activeSheet) return null;
    if (!dragPreview || dragPreview.sheetKey !== activeLayoutKey) return activeSheet;
    const pushedMap = new Map<number, PushedNeighborMove>();
    for (const pm of dragPreview.pushed) pushedMap.set(pm.index, pm);
    return {
      ...activeSheet,
      placed: activeSheet.placed.map((placed, index) => {
        if (index === dragPreview.partIndex) return { ...placed, x: dragPreview.x, y: dragPreview.y };
        const pm = pushedMap.get(index);
        return pm ? { ...placed, x: pm.x, y: pm.y } : placed;
      }),
    };
  }, [activeSheet, dragPreview, activeLayoutKey]);

  // Project-wide real-time placement conflict audit (same rules for red canvas, Pull-Inside & export gate)
  const placementConflictsBySheetKey = useMemo(() => {
    const map = new Map<string, SheetPlacementAudit>();
    if (workflowMode !== "nesting") return map;
    for (const grp of groups) {
      const grpClampAxis = grp.clampAxis ?? (settings.nestDirection === "Y" ? "Y" : "X");
      for (const s of grp.sheets) {
        const sk = sheetKeyOf(grp.key, s.index);
        let cand: Sheet = s;
        if (dragPreview && dragPreview.sheetKey === sk) {
          const pushedMap = new Map<number, PushedNeighborMove>();
          for (const pm of dragPreview.pushed) pushedMap.set(pm.index, pm);
          cand = {
            ...s,
            placed: s.placed.map((p, idx) => {
              if (idx === dragPreview.partIndex) return { ...p, x: dragPreview.x, y: dragPreview.y };
              const pm = pushedMap.get(idx);
              return pm ? { ...p, x: pm.x, y: pm.y } : p;
            }),
          };
        }
        const cp = resolveSheetCutParams(s, settings);
        const audit = auditSheetPlacementsDetailed(cand, {
          margin,
          clearance: cp.gapMm,
          origin,
          clampAxis: grpClampAxis,
        });
        if (!audit.isValid) {
          map.set(sk, audit);
        }
      }
    }
    return map;
  }, [workflowMode, groups, dragPreview, settings, margin, origin]);

  const activePlacementAudit = activeSheetKey ? placementConflictsBySheetKey.get(activeSheetKey) : undefined;

  const projectPlacementConflicts = useMemo(() => {
    let totalRedParts = 0;
    let sheetCount = 0;
    let otherSheetsCount = 0;
    for (const [sk, audit] of placementConflictsBySheetKey.entries()) {
      totalRedParts += audit.totalConflicts;
      sheetCount++;
      if (sk !== activeSheetKey) otherSheetsCount++;
    }
    return { totalRedParts, sheetCount, otherSheetsCount };
  }, [placementConflictsBySheetKey, activeSheetKey]);

  const materialZipBlockedReason = useMemo(() => {
    if (!activeGroup) return null;
    for (const s of activeGroup.sheets) {
      const sk = sheetKeyOf(activeGroup.key, s.index);
      if (!includeCutSheets && isSheetKeyCut(cutState, sk)) continue;
      const audit = placementConflictsBySheetKey.get(sk);
      if (audit && !audit.isValid) {
        return `Fix ${audit.totalConflicts} red part${audit.totalConflicts === 1 ? "" : "s"} on ${formatCncSheetLabel(settings, s, s.index)} before exporting Material ZIP.`;
      }
    }
    return null;
  }, [activeGroup, includeCutSheets, cutState, placementConflictsBySheetKey, settings]);

  const projectZipBlockedReason = useMemo(() => {
    for (const grp of groups) {
      for (const s of grp.sheets) {
        const sk = sheetKeyOf(grp.key, s.index);
        if (!includeCutSheets && isSheetKeyCut(cutState, sk)) continue;
        const audit = placementConflictsBySheetKey.get(sk);
        if (audit && !audit.isValid) {
          return `Fix ${audit.totalConflicts} red part${audit.totalConflicts === 1 ? "" : "s"} on ${formatCncSheetLabel(settings, s, s.index)} before exporting Project ZIP.`;
        }
      }
    }
    return null;
  }, [groups, includeCutSheets, cutState, placementConflictsBySheetKey, settings]);

  const commitPartPlacementToManual = useCallback(
    (pIdx: number, x: number, y: number) => {
      if (!setManualSheetPlacements || !activeSheet) return false;
      const target = activeSheet.placed[pIdx];
      if (!target || !target.instanceKey || !Number.isFinite(x) || !Number.isFinite(y)) return false;
      if (activeSheetIsFrozen || isFrozenPlacedPartKey(cutState.frozenSheets, target.instanceKey)) {
        emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut to unlock.", "warn");
        return false;
      }
      if (isCncPlacementLocked(cncState.lockedPlacements, partCanonicalKey(target.part), target.instanceKey)) {
        return false;
      }
      const lockedIndices = new Set<number>();
      activeSheet.placed.forEach((pp, idx) => {
        if (idx === pIdx) return;
        if (
          (pp.instanceKey && isFrozenPlacedPartKey(cutState.frozenSheets, pp.instanceKey)) ||
          isCncPlacementLocked(cncState.lockedPlacements, partCanonicalKey(pp.part), pp.instanceKey)
        ) {
          lockedIndices.add(idx);
        }
      });
      let nextX = roundMm2(x);
      let nextY = roundMm2(y);
      let pushed: PushedNeighborMove[] = [];
      if (!freeDragEnabled) {
        const solved = solveManualMoveWithPush(
          activeSheet,
          pIdx,
          x,
          y,
          {
            margin,
            clearance: activeSheetCutParams.gapMm,
            origin,
            clampAxis,
            bitDiameter: activeSheetCutParams.bitMm,
          },
          { fallbackX: target.x, fallbackY: target.y, lockedIndices, allowPush: autoPushEnabled },
        );
        if (solved.blocked) {
          emitToast(`No open space fits on this sheet while keeping ${solved.minGapMm.toFixed(2)}mm cut-bit spacing.`, "warn");
          return false;
        }
        nextX = roundMm2(solved.x);
        nextY = roundMm2(solved.y);
        pushed = solved.pushed;
        if (solved.mode === "pushed" && solved.pushed.length > 0) {
          emitToast(
            `Moved & slid ${solved.pushed.length} part${solved.pushed.length === 1 ? "" : "s"} aside (${solved.minGapMm.toFixed(2)}mm gap kept).`,
            "ok",
          );
        } else if (solved.mode === "relocated") {
          emitToast(`Placed in nearest open spot (${solved.minGapMm.toFixed(2)}mm gap kept).`, "ok");
        }
      }
      if (Math.abs(target.x - nextX) < 1e-4 && Math.abs(target.y - nextY) < 1e-4 && pushed.length === 0) {
        return false;
      }
      const instanceKey = target.instanceKey;
      setManualSheetPlacements((prev) => {
        const next = {
          ...prev,
          [instanceKey]: {
            sheetIndex: activeSheet.index,
            x: nextX,
            y: nextY,
            rotated: target.rotated,
            ...(target.rotDeg !== undefined ? { rotDeg: target.rotDeg } : {}),
            ...(target.mirrorX ? { mirrorX: true } : {}),
            ...(target.mirrorY ? { mirrorY: true } : {}),
          },
        };
        for (const pm of pushed) {
          const orig = activeSheet.placed[pm.index];
          const pKey = pm.instanceKey ?? orig?.instanceKey;
          if (!pKey || !orig) continue;
          next[pKey] = {
            sheetIndex: activeSheet.index,
            x: pm.x,
            y: pm.y,
            rotated: orig.rotated,
            ...(orig.rotDeg !== undefined ? { rotDeg: orig.rotDeg } : {}),
            ...(orig.mirrorX ? { mirrorX: true } : {}),
            ...(orig.mirrorY ? { mirrorY: true } : {}),
          };
        }
        return next;
      });
      setPlacementMessage("");
      return true;
    },
    [setManualSheetPlacements, activeSheet, activeSheetIsFrozen, cutState.frozenSheets, cncState.lockedPlacements, margin, activeSheetCutParams.gapMm, activeSheetCutParams.bitMm, origin, clampAxis, autoPushEnabled, freeDragEnabled],
  );

  const handleBeginPartDrag = useCallback(
    (pIdx: number) => {
      if (!activeSheet) return;
      const target = activeSheet.placed[pIdx];
      if (!target) return;
      if (activeSheetIsFrozen || isFrozenPlacedPartKey(cutState.frozenSheets, target.instanceKey)) {
        emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut to unlock.", "warn");
        return;
      }
      if (isCncPlacementLocked(cncState.lockedPlacements, partCanonicalKey(target.part), target.instanceKey)) return;
      pushUndo();
    },
    [activeSheet, activeSheetIsFrozen, cutState.frozenSheets, cncState.lockedPlacements, pushUndo],
  );

  const handleSetPartPlacement = useCallback(
    (pIdx: number, x: number, y: number, opts?: { skipSnap?: boolean; commit?: boolean }) => {
      if (!activeSheet || !activeLayoutKey) return false;
      const target = activeSheet.placed[pIdx];
      if (!target || !Number.isFinite(x) || !Number.isFinite(y)) return false;
      if (activeSheetIsFrozen || isFrozenPlacedPartKey(cutState.frozenSheets, target.instanceKey)) return false;
      if (isCncPlacementLocked(cncState.lockedPlacements, partCanonicalKey(target.part), target.instanceKey)) return false;
      let nextX = roundMm2(x);
      let nextY = roundMm2(y);
      const auditParams = {
        margin,
        clearance: activeSheetCutParams.gapMm,
        origin,
        clampAxis,
        bitDiameter: activeSheetCutParams.bitMm,
      };
      if (snapEnabled && !opts?.skipSnap) {
        const snapped = snapFreePlacementPosition(activeSheet, pIdx, nextX, nextY, auditParams);
        nextX = snapped.x;
        nextY = snapped.y;
      }
      const lockedIndices = new Set<number>();
      activeSheet.placed.forEach((pp, idx) => {
        if (idx === pIdx) return;
        if (
          (pp.instanceKey && isFrozenPlacedPartKey(cutState.frozenSheets, pp.instanceKey)) ||
          isCncPlacementLocked(cncState.lockedPlacements, partCanonicalKey(pp.part), pp.instanceKey)
        ) {
          lockedIndices.add(idx);
        }
      });
      let pushed: PushedNeighborMove[] = [];
      if (!freeDragEnabled) {
        const solved = solveManualMoveWithPush(activeSheet, pIdx, nextX, nextY, auditParams, {
          fallbackX: target.x,
          fallbackY: target.y,
          lockedIndices,
          allowPush: autoPushEnabled,
        });
        nextX = solved.x;
        nextY = solved.y;
        pushed = solved.pushed;
      }
      if (opts?.commit) {
        dragPreviewRef.current = null;
        setDragPreview(null);
        return commitPartPlacementToManual(pIdx, nextX, nextY);
      }
      const nextPreview = { sheetKey: activeLayoutKey, partIndex: pIdx, x: nextX, y: nextY, pushed };
      dragPreviewRef.current = nextPreview;
      setDragPreview(nextPreview);
      setPlacementMessage("");
      return true;
    },
    [activeSheet, activeLayoutKey, activeSheetIsFrozen, cutState.frozenSheets, cncState.lockedPlacements, snapEnabled, autoPushEnabled, freeDragEnabled, margin, activeSheetCutParams.gapMm, activeSheetCutParams.bitMm, origin, clampAxis, commitPartPlacementToManual],
  );

  const handleEndPartDrag = useCallback(
    (pIdx: number) => {
      const preview = dragPreviewRef.current;
      dragPreviewRef.current = null;
      setDragPreview(null);
      if (!preview || preview.sheetKey !== activeLayoutKey || preview.partIndex !== pIdx) return;
      commitPartPlacementToManual(pIdx, preview.x, preview.y);
    },
    [activeLayoutKey, commitPartPlacementToManual],
  );

  const handleJumpToRed = useCallback(() => {
    const entries: { grpKey: string; sheetIdx: number; partIdx: number }[] = [];
    for (const grp of groups) {
      for (const s of grp.sheets) {
        const sk = sheetKeyOf(grp.key, s.index);
        const audit = placementConflictsBySheetKey.get(sk);
        if (!audit) continue;
        for (const pIdx of audit.conflictingIndices) {
          entries.push({ grpKey: grp.key, sheetIdx: s.index, partIdx: pIdx });
        }
      }
    }
    if (!entries.length) return;
    const curPos = entries.findIndex(
      (e) => e.grpKey === groupKey && e.sheetIdx === activeSheetIndex && e.partIdx === focusBoard,
    );
    const next = entries[(curPos + 1) % entries.length];
    setGroupKey(next.grpKey);
    setSheetIndex(next.sheetIdx);
    setFocusBoard(next.partIdx);
    setViewMode("2d");
    setStep("simulate");
    setFocusRedNonce((n) => n + 1);
  }, [groups, placementConflictsBySheetKey, groupKey, activeSheetIndex, focusBoard]);

  const handlePullInside = useCallback(() => {
    if (!setManualSheetPlacements || !placedSheet || !activePlacementAudit || activePlacementAudit.isValid) return;
    if (activeSheetIsFrozen) {
      emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut to unlock.", "warn");
      return;
    }
    pushUndo();
    const nextPlaced = placedSheet.placed.map((p) => ({ ...p }));
    const manualPatch: ManualSheetPlacementMap = {};
    const targets = activePlacementAudit.outOfBoundsIndices.size > 0
      ? [...activePlacementAudit.outOfBoundsIndices]
      : focusBoard != null && activePlacementAudit.conflictsByIndex.has(focusBoard)
        ? [focusBoard]
        : activePlacementAudit.conflictingIndices;

    let remainingOverlaps = 0;
    for (const idx of targets) {
      const part = nextPlaced[idx];
      if (!part || !part.instanceKey) continue;
      if (isFrozenPlacedPartKey(cutState.frozenSheets, part.instanceKey)) continue;
      if (isCncPlacementLocked(cncState.lockedPlacements, partCanonicalKey(part.part), part.instanceKey)) continue;
      const workingSheet: Sheet = { ...placedSheet, placed: nextPlaced };
      const solved = findPullInsidePosition(workingSheet, idx, {
        margin,
        clearance: activeSheetCutParams.gapMm,
        origin,
        clampAxis,
        bitDiameter: activeSheetCutParams.bitMm,
      });
      if (!solved) continue;
      nextPlaced[idx] = { ...part, x: solved.x, y: solved.y };
      manualPatch[part.instanceKey] = {
        sheetIndex: placedSheet.index,
        x: solved.x,
        y: solved.y,
        rotated: part.rotated,
        ...(part.rotDeg !== undefined ? { rotDeg: part.rotDeg } : {}),
        ...(part.mirrorX ? { mirrorX: true } : {}),
        ...(part.mirrorY ? { mirrorY: true } : {}),
      };
      if (!solved.clearedOverlap) remainingOverlaps++;
    }

    if (Object.keys(manualPatch).length > 0) {
      dragPreviewRef.current = null;
      setDragPreview(null);
      setManualSheetPlacements((prev) => ({ ...prev, ...manualPatch }));
    }
    if (remainingOverlaps > 0) {
      emitToast("Pulled inside margins — some parts still overlap. Move or Undo to adjust.", "warn");
    } else {
      emitToast("Pulled red part(s) safely inside sheet margins.", "ok");
    }
  }, [setManualSheetPlacements, placedSheet, activeSheetIsFrozen, cutState.frozenSheets, activePlacementAudit, pushUndo, focusBoard, cncState.lockedPlacements, margin, activeSheetCutParams.gapMm, origin, clampAxis, emitToast]);

  const sheetOrderKey = placedSheet ? `${groupKey}::${placedSheet.index}` : "";
  const isQarnawiMode = isClampPilotCapableProfile(effectiveBaseProfile);
  const isIzzatClampMode = isIzzatProfile(effectiveBaseProfile);
  const qarnawiBottomClampHolesEnabled = Boolean(settings.qarnawiBottomClampHolesEnabled);
  const slowLastPartCutEnabled = settings.slowLastPartCutEnabled !== false;
  const manualClampHolesForSheet = sheetOrderKey
    ? settings.qarnawiManualClampHolesBySheet?.[sheetOrderKey]
    : undefined;
  const hasManualClampHoles = Array.isArray(manualClampHolesForSheet);
  const isQarnawiBottomClampMode =
    isQarnawiMode &&
    (qarnawiBottomClampHolesEnabled || (hasManualClampHoles && manualClampHolesForSheet.length > 0));
  const qarnawiPilotTool = useMemo(
    () => (isQarnawiMode ? findClampPilotTool(effectiveBaseProfile) : undefined),
    [isQarnawiMode, effectiveBaseProfile],
  );
  const activeClampPilotDia = clampPilotDiameterForProfile(effectiveBaseProfile);

  const baseDefaultPartOrder = useMemo(
    () => (placedSheet ? cncSheetPartOrder(placedSheet, [], margin) : []),
    [placedSheet, margin],
  );
  const basePartOrderForClamp = placedSheet
    ? partOrderBySheet[sheetOrderKey] ?? baseDefaultPartOrder
    : [];

  const [clampAddMode, setClampAddMode] = useState(false);
  const [editHolesMode, setEditHolesMode] = useState(false);

  useEffect(() => {
    if (!isQarnawiMode) {
      setClampAddMode(false);
      setEditHolesMode(false);
    }
  }, [isQarnawiMode, sheetOrderKey]);

  const screwHoles: CncSheetScrewHoleSpec[] = useMemo(() => {
    if (!placedSheet) return [];
    if (isQarnawiBottomClampMode) {
      return resolveSheetClampHoles(
        placedSheet,
        effectiveBaseProfile,
        margin,
        basePartOrderForClamp,
        Math.max(5, activeSheetCutParams.gapMm),
        manualClampHolesForSheet,
        { autoEnabled: qarnawiBottomClampHolesEnabled },
      );
    }
    if (screwHolesEnabled && screwHoleToolNumber > 0) {
      return cncSheetClampHoleLocations(
        placedSheet,
        margin,
        ATC_CLAMP_HOLE_DIAMETER,
        Math.max(5, activeSheetCutParams.gapMm),
        origin,
        clampAxis,
      ).map(([x, y]) => ({
        x,
        y,
        diameter: ATC_CLAMP_HOLE_DIAMETER,
        depth: screwHoleDepth,
        toolNumber: screwHoleToolNumber,
      }));
    }
    return [];
  }, [
    placedSheet,
    isQarnawiBottomClampMode,
    qarnawiBottomClampHolesEnabled,
    effectiveBaseProfile,
    basePartOrderForClamp,
    manualClampHolesForSheet,
    screwHolesEnabled,
    screwHoleToolNumber,
    margin,
    activeSheetCutParams.gapMm,
    origin,
    clampAxis,
    screwHoleDepth,
  ]);

  const commitManualClampHoles = useCallback(
    (nextList: Array<{ x: number; y: number; side?: "bottom" | "left" }> | null) => {
      if (!sheetOrderKey) return;
      const curMap = settings.qarnawiManualClampHolesBySheet ?? {};
      const nextMap = { ...curMap };
      if (nextList === null) {
        delete nextMap[sheetOrderKey];
      } else {
        nextMap[sheetOrderKey] = nextList.map((h) => ({
          x: roundMm2(h.x),
          y: roundMm2(h.y),
          ...(h.side ? { side: h.side } : {}),
        }));
      }
      setSettings({ ...settings, qarnawiManualClampHolesBySheet: nextMap });
    },
    [sheetOrderKey, settings, setSettings],
  );

  const handleMoveClampHole = useCallback(
    (holeIndex: number, x: number, y: number) => {
      if (!placedSheet || !isQarnawiMode) return;
      const edgePad = ATC_CLAMP_HOLE_DIAMETER / 2;
      const cx = roundMm2(Math.max(edgePad, Math.min(placedSheet.sheetW - edgePad, x)));
      const cy = roundMm2(Math.max(edgePad, Math.min(placedSheet.sheetH - edgePad, y)));
      const baseList = screwHoles.map((h) => ({ x: h.x, y: h.y, side: h.side }));
      if (holeIndex < 0 || holeIndex >= baseList.length) return;
      baseList[holeIndex] = { ...baseList[holeIndex], x: cx, y: cy };
      commitManualClampHoles(baseList);
    },
    [placedSheet, isQarnawiMode, screwHoles, commitManualClampHoles],
  );

  const handleAddClampHole = useCallback(
    (x: number, y: number) => {
      if (!placedSheet || !isQarnawiMode) return;
      const edgePad = ATC_CLAMP_HOLE_DIAMETER / 2;
      const cx = roundMm2(Math.max(edgePad, Math.min(placedSheet.sheetW - edgePad, x)));
      const cy = roundMm2(Math.max(edgePad, Math.min(placedSheet.sheetH - edgePad, y)));
      const baseList = screwHoles.map((h) => ({ x: h.x, y: h.y, side: h.side }));
      const inferredSide: "bottom" | "left" = cx <= cy ? "left" : "bottom";
      baseList.push({ x: cx, y: cy, side: inferredSide });
      commitManualClampHoles(baseList);
      setClampAddMode(false);
    },
    [placedSheet, isQarnawiMode, screwHoles, commitManualClampHoles],
  );

  const handleDeleteClampHole = useCallback(
    (holeIndex: number) => {
      if (!isQarnawiMode) return;
      const baseList = screwHoles.map((h) => ({ x: h.x, y: h.y, side: h.side }));
      if (holeIndex < 0 || holeIndex >= baseList.length) return;
      baseList.splice(holeIndex, 1);
      commitManualClampHoles(baseList);
    },
    [isQarnawiMode, screwHoles, commitManualClampHoles],
  );

  const handleResetClampHoles = useCallback(() => {
    commitManualClampHoles(null);
    setClampAddMode(false);
  }, [commitManualClampHoles]);

  const defaultPartOrder = useMemo(
    () =>
      placedSheet
        ? isQarnawiBottomClampMode
          ? baseDefaultPartOrder
          : cncSheetPartOrder(placedSheet, screwHoles.map((h) => [h.x, h.y]), margin)
        : [],
    [placedSheet, isQarnawiBottomClampMode, baseDefaultPartOrder, screwHoles, margin],
  );
  const partOrder = placedSheet
    ? partOrderBySheet[sheetOrderKey] ?? defaultPartOrder
    : [];

  const qarnawiBottomClampStatus = useMemo(() => {
    if (!isQarnawiBottomClampMode || !placedSheet) return null;
    const pilotDepth = clampPilotDepthForProfile(effectiveBaseProfile, placedSheet.material);
    const toolLabel = isIzzatClampMode ? `T5 Ø${activeClampPilotDia}mm drill` : `T2 Ø${activeClampPilotDia}mm`;
    if (!qarnawiPilotTool) {
      return {
        tone: "warn" as const,
        text: `Enable ${toolLabel} in the tool rack to emit ${pilotDepth}mm clamp pilot plunges.`,
      };
    }
    if (placedSheet.thickness <= pilotDepth) {
      return {
        tone: "warn" as const,
        text: `Sheet thickness (${placedSheet.thickness}mm) must exceed ${pilotDepth}mm pilot depth.`,
      };
    }
    if (screwHoles.length === 0) {
      return {
        tone: "warn" as const,
        text: hasManualClampHoles
          ? "Manual clamp override: 0 holes on this sheet. Click + Clamp Hole to add or Reset Clamps."
          : `No free margin (≥${QARNAWI_CLAMP_MIN_CENTER_OFFSET}mm center offset from parts) directly below or left of the last-cut part on this sheet; no clamp pilot holes added.`,
      };
    }
    const closeWarnings = screwHoles.filter((h) => h.warnCloseMm !== undefined);
    if (closeWarnings.length > 0) {
      const closestMm = Math.min(...closeWarnings.map((h) => h.warnCloseMm!));
      return {
        tone: "warn" as const,
        text: `${screwHoles.length} clamp hole${screwHoles.length === 1 ? "" : "s"} (MANUAL) · ⚠ ${closeWarnings.length} closer than ${QARNAWI_CLAMP_MIN_CENTER_OFFSET}mm center offset (closest ${closestMm.toFixed(1)}mm — override allowed) · T${qarnawiPilotTool.toolNumber} Ø${activeClampPilotDia}mm × ${pilotDepth}mm.`,
      };
    }
    const lastIdxCandidate =
      basePartOrderForClamp.length > 0
        ? basePartOrderForClamp[basePartOrderForClamp.length - 1]
        : placedSheet.placed.length - 1;
    const lastIdx =
      Number.isInteger(lastIdxCandidate) && lastIdxCandidate >= 0 && lastIdxCandidate < placedSheet.placed.length
        ? lastIdxCandidate
        : placedSheet.placed.length - 1;
    const lastPlaced = placedSheet.placed[lastIdx];
    const markerRadius = ATC_CLAMP_HOLE_DIAMETER / 2;
    const isLeftSide = screwHoles.some((h) => h.side === "left");
    const clearanceNote = (() => {
      if (!lastPlaced || hasManualClampHoles) return "";
      if (isLeftSide) {
        const sampleX = screwHoles[0].x;
        const fromEdgeMm = Math.max(0, Math.round(sampleX - markerRadius));
        const fromPartMm = Math.max(0, Math.round(lastPlaced.x + margin - (sampleX + markerRadius)));
        return ` · ${fromPartMm}mm from part / ${fromEdgeMm}mm from left edge`;
      }
      const sampleY = screwHoles[0].y;
      const fromEdgeMm = Math.max(0, Math.round(sampleY - markerRadius));
      const fromPartMm = Math.max(0, Math.round(lastPlaced.y + margin - (sampleY + markerRadius)));
      return ` · ${fromPartMm}mm from part / ${fromEdgeMm}mm from bottom edge`;
    })();
    const manualTag = hasManualClampHoles ? " (MANUAL)" : "";
    const phaseNote = isIzzatClampMode ? "in single T5 drill phase" : "plunge first (no pause)";
    return {
      tone: "ok" as const,
      text: isLeftSide
        ? `${screwHoles.length} clamp holes${manualTag} centered left of last-cut part (≥${QARNAWI_CLAMP_MIN_CENTER_OFFSET}mm ctr, start cut snapped near holes)${clearanceNote} · Ø${ATC_CLAMP_HOLE_DIAMETER}mm marker · T${qarnawiPilotTool.toolNumber} Ø${activeClampPilotDia}mm × ${pilotDepth}mm ${phaseNote}.`
        : `${screwHoles.length} clamp holes${manualTag} centered below last-cut part (≥${QARNAWI_CLAMP_MIN_CENTER_OFFSET}mm ctr)${clearanceNote} · Ø${ATC_CLAMP_HOLE_DIAMETER}mm marker · T${qarnawiPilotTool.toolNumber} Ø${activeClampPilotDia}mm × ${pilotDepth}mm ${phaseNote}.`,
    };
  }, [isQarnawiBottomClampMode, isIzzatClampMode, activeClampPilotDia, effectiveBaseProfile, placedSheet, qarnawiPilotTool, screwHoles, basePartOrderForClamp, margin, hasManualClampHoles]);

  const handleDeleteSpareKick = useCallback(
    (partIndex: number) => {
      if (!setManualSheetPlacements || !placedSheet) return;
      const placed = placedSheet.placed[partIndex];
      if (!placed || !isSpareToeKickPart(placed.part) || !placed.instanceKey) return;
      const key = placed.instanceKey;
      const removedPartKey = partCanonicalKey(placed.part);
      setManualSheetPlacements((prev) => ({
        ...prev,
        [key]: {
          sheetIndex: placedSheet.index,
          x: placed.x,
          y: placed.y,
          rotated: placed.rotated,
          removed: true,
        },
      }));
      setFocusBoard(null);
      setSelection((cur) => {
        if (!cur) return cur;
        if (cur.kind === "part" && cur.partKey === removedPartKey) return null;
        return cur;
      });
      if (sheetOrderKey) {
        setPartOrderBySheet((cur) => {
          if (!(sheetOrderKey in cur)) return cur;
          const next = { ...cur };
          delete next[sheetOrderKey];
          return next;
        });
      }
      setPlacementMessage("");
      emitToast(`Removed ${placed.part.name} — leftover remnant restored.`, "ok");
    },
    [setManualSheetPlacements, placedSheet, sheetOrderKey, setPartOrderBySheet],
  );

  const handleFixDrawerGrooves = useCallback(() => {
    if (!setManualSheetPlacements || !placedSheet) return;
    if (isSheetKeyFrozen(cutState, sheetKeyOf(groupKey, placedSheet.index)) || placedSheet.placed.some((p) => isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey))) {
      emitToast("This board is marked Cut (Frozen) — fix drawer grooves from Nesting → Frozen Sheets.", "warn");
      return;
    }
    const { patch, fixedCount } = buildDrawerGrooveFixPatch(placedSheet, settings.nestFrom);
    if (fixedCount === 0) {
      emitToast("All drawer side grooves on this sheet already face visual top or right.", "ok");
      return;
    }
    setManualSheetPlacements((prev) => ({ ...prev, ...patch }));
    emitToast(`Flipped ${fixedCount} drawer side${fixedCount === 1 ? "" : "s"} 180° in place toward visual top/right.`, "ok");
  }, [setManualSheetPlacements, placedSheet, cutState, groupKey, settings.nestFrom]);

  const handleToggleSpareKickSelect = useCallback(
    (partIndex: number) => {
      if (!setManualSheetPlacements || !placedSheet) return;
      const placed = placedSheet.placed[partIndex];
      if (!placed || !isSpareToeKickPart(placed.part) || !placed.instanceKey) return;
      const key = placed.instanceKey;
      setFocusBoard(null);
      setSelectedSpareKeys((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      });
    },
    [setManualSheetPlacements, placedSheet],
  );

  const handleDeleteSelectedSpareKicks = useCallback(() => {
    if (!setManualSheetPlacements || !placedSheet || selectedSpareKeys.size === 0) return;
    const targets = placedSheet.placed.filter(
      (p) => p.instanceKey && selectedSpareKeys.has(p.instanceKey) && isSpareToeKickPart(p.part),
    );
    if (!targets.length) {
      setSelectedSpareKeys(new Set());
      return;
    }
    setManualSheetPlacements((prev) => {
      const next = { ...prev };
      for (const p of targets) {
        if (!p.instanceKey) continue;
        next[p.instanceKey] = {
          sheetIndex: placedSheet.index,
          x: p.x,
          y: p.y,
          rotated: p.rotated,
          removed: true,
        };
      }
      return next;
    });
    setSelectedSpareKeys(new Set());
    if (sheetOrderKey) {
      setPartOrderBySheet((cur) => {
        if (!(sheetOrderKey in cur)) return cur;
        const next = { ...cur };
        delete next[sheetOrderKey];
        return next;
      });
    }
    emitToast(
      `Removed ${targets.length} extra toe kick${targets.length === 1 ? "" : "s"} — leftover remnants restored.`,
      "ok",
    );
  }, [setManualSheetPlacements, placedSheet, selectedSpareKeys, sheetOrderKey, setPartOrderBySheet]);

  const handleClearSpareSelection = useCallback(() => setSelectedSpareKeys(new Set()), []);

  useEffect(() => {
    setSelectedSpareKeys(new Set());
  }, [activeSheetKey]);

  const handleRestoreSpareKicks = useCallback(() => {
    if (!setManualSheetPlacements) return;
    setManualSheetPlacements((prev) => {
      const next: ManualSheetPlacementMap = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!v.removed) next[k] = v;
      }
      return next;
    });
    setSelectedSpareKeys(new Set());
    if (sheetOrderKey) {
      setPartOrderBySheet((cur) => {
        if (!(sheetOrderKey in cur)) return cur;
        const next = { ...cur };
        delete next[sheetOrderKey];
        return next;
      });
    }
    emitToast("Restored removed extra toe kicks.", "ok");
  }, [setManualSheetPlacements, sheetOrderKey, setPartOrderBySheet]);

  const lockedInstanceKeysOnActiveSheet = useMemo(() => {
    const set = new Set<string>();
    if (!placedSheet) return set;
    for (const p of placedSheet.placed) {
      if (!p.instanceKey) continue;
      if (isCncPlacementLocked(cncState.lockedPlacements, partCanonicalKey(p.part), p.instanceKey)) {
        set.add(p.instanceKey);
      }
    }
    return set;
  }, [placedSheet, cncState.lockedPlacements]);

  const activeSheetHasMirroredParts = useMemo(
    () => Boolean(placedSheet?.placed.some((p) => p.mirrorX || p.mirrorY)),
    [placedSheet],
  );

  const clearSheetDerivedCaches = useCallback((_sheetIdx: number) => {
    dragPreviewRef.current = null;
    setDragPreview(null);
    if (sheetOrderKey) {
      setPartOrderBySheet((cur) => {
        if (!(sheetOrderKey in cur)) return cur;
        const next = { ...cur };
        delete next[sheetOrderKey];
        return next;
      });
    }
  }, [sheetOrderKey, setPartOrderBySheet]);

  const handleMirrorSheet = useCallback(
    (axis: "x" | "y") => {
      if (!setManualSheetPlacements || !placedSheet) return;
      const hasFrozenPart = placedSheet.placed.some(
        (p) => p.instanceKey && isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey),
      );
      if (activeSheetIsFrozen || hasFrozenPart) {
        emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut to unlock.", "warn");
        return;
      }
      const res = buildSheetMirrorPatch(placedSheet, axis, margin, {
        lockedInstanceKeys: lockedInstanceKeysOnActiveSheet,
      });
      if (res.mirroredCount === 0) {
        emitToast(
          res.skippedLockedCount > 0
            ? `All ${res.skippedLockedCount} part(s) on Sheet #${placedSheet.index + 1} are locked — unlock to mirror.`
            : `No parts found to mirror on Sheet #${placedSheet.index + 1}.`,
          "warn",
        );
        return;
      }
      pushUndo();
      setManualSheetPlacements((prev) => ({ ...prev, ...res.patch }));
      clearSheetDerivedCaches(placedSheet.index);
      const skippedNote = res.skippedLockedCount > 0 ? ` (${res.skippedLockedCount} locked skipped)` : "";
      emitToast(
        `Mirrored Sheet #${placedSheet.index + 1} ${axis === "x" ? "horizontally (X)" : "vertically (Y)"} — ${res.mirroredCount} part(s)${skippedNote}. Check L/R handedness.`,
        "ok",
      );
    },
    [setManualSheetPlacements, placedSheet, activeSheetIsFrozen, cutState.frozenSheets, margin, lockedInstanceKeysOnActiveSheet, pushUndo, clearSheetDerivedCaches],
  );

  const handleResetSheetMirror = useCallback(() => {
    if (!setManualSheetPlacements || !placedSheet) return;
    const hasFrozenPart = placedSheet.placed.some(
      (p) => p.instanceKey && isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey),
    );
    if (activeSheetIsFrozen || hasFrozenPart) {
      emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut to unlock.", "warn");
      return;
    }
    const res = buildResetSheetMirrorPatch(placedSheet, {
      lockedInstanceKeys: lockedInstanceKeysOnActiveSheet,
    });
    if (res.mirroredCount === 0) {
      emitToast("No unlocked mirrored parts to reset on this sheet.", "warn");
      return;
    }
    pushUndo();
    setManualSheetPlacements((prev) => ({ ...prev, ...res.patch }));
    clearSheetDerivedCaches(placedSheet.index);
    const skippedNote = res.skippedLockedCount > 0 ? ` (${res.skippedLockedCount} locked skipped)` : "";
    emitToast(`Cleared mirror flags on ${res.mirroredCount} part(s) on Sheet #${placedSheet.index + 1}${skippedNote}.`, "ok");
  }, [setManualSheetPlacements, placedSheet, activeSheetIsFrozen, cutState.frozenSheets, lockedInstanceKeysOnActiveSheet, pushUndo, clearSheetDerivedCaches]);

  const handleTransformPlacedPart = useCallback(
    (partIndex: number, next: { rotDeg?: RotDeg; mirrorX?: boolean; mirrorY?: boolean }) => {
      if (!setManualSheetPlacements || !placedSheet) return;
      const placed = placedSheet.placed[partIndex];
      if (!placed || !placed.instanceKey) {
        emitToast("Selected part cannot be transformed on this sheet.", "warn");
        return;
      }
      if (activeSheetIsFrozen || isFrozenPlacedPartKey(cutState.frozenSheets, placed.instanceKey)) {
        emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut to unlock.", "warn");
        return;
      }
      if (isCncPlacementLocked(cncState.lockedPlacements, partCanonicalKey(placed.part), placed.instanceKey)) {
        emitToast(`Unlock ${placed.part.name} before rotating or mirroring.`, "warn");
        return;
      }
      const entry = buildPartTransformPlacement(placed, placedSheet, margin, next);
      if (!entry) return;
      pushUndo();
      dragPreviewRef.current = null;
      setDragPreview(null);
      setManualSheetPlacements((prev) => ({ ...prev, [placed.instanceKey!]: entry }));
      if (next.mirrorX !== undefined) {
        emitToast(
          `${next.mirrorX ? "Mirrored" : "Un-mirrored"} ${placed.part.name} horizontally (X)${next.mirrorX ? " — check L/R handedness" : ""}.`,
          "ok",
        );
      } else if (next.mirrorY !== undefined) {
        emitToast(
          `${next.mirrorY ? "Mirrored" : "Un-mirrored"} ${placed.part.name} vertically (Y)${next.mirrorY ? " — check L/R handedness" : ""}.`,
          "ok",
        );
      } else if (next.rotDeg !== undefined) {
        emitToast(`Rotated ${placed.part.name} to ${next.rotDeg}°.`, "ok");
      }
    },
    [setManualSheetPlacements, placedSheet, activeSheetIsFrozen, cutState.frozenSheets, cncState.lockedPlacements, margin, pushUndo],
  );

  const handleResetPartTransform = useCallback(
    (partIndex: number) => {
      if (!placedSheet) return;
      const placed = placedSheet.placed[partIndex];
      if (!placed) return;
      handleTransformPlacedPart(partIndex, { rotDeg: 0, mirrorX: false, mirrorY: false });
    },
    [placedSheet, handleTransformPlacedPart],
  );
  const cutSequenceByPart = useMemo(() => new Map(partOrder.map((idx, order) => [idx, order + 1])), [partOrder]);

  const defaultStartNodes = useMemo(
    () => (placedSheet && profile ? cncSheetDefaultStartNodes(placedSheet, profile, margin, partOrder, screwHoles) : {}),
    [placedSheet, profile, margin, partOrder, screwHoles],
  );
  const startNodesByPart = useMemo(
    () =>
      placedSheet
        ? Object.fromEntries(
            placedSheet.placed.map((placed, idx) => [
              idx,
              startNodePreferences[`${groupKey}:${partStartPreferenceKey(placed.part)}`] ??
                startNodePreferences[`${groupKey}:similar:${partStartSimilarityPreferenceKey(placed.part)}`] ??
                defaultStartNodes[idx] ??
                0,
            ]),
          )
        : {},
    [placedSheet, groupKey, startNodePreferences, defaultStartNodes],
  );

  // Active Part Resolution for Tree / Inspector
  const focusedPlacedPart = placedSheet && focusBoard != null ? placedSheet.placed[focusBoard]?.part ?? null : null;
  const activePart = useMemo(() => {
    if (selection?.kind === "part") {
      return machinableParts.find((p) => partCanonicalKey(p) === selection.partKey) ?? activePtpPart;
    }
    if (selection?.kind === "operation") {
      return machinableParts.find((p) => partCanonicalKey(p) === selection.partKey) ?? activePtpPart;
    }
    if (workflowMode === "point-to-point") return activePtpPart;
    return focusedPlacedPart ?? activePtpPart;
  }, [selection, machinableParts, workflowMode, activePtpPart, focusedPlacedPart]);

  const activePartKey = activePart ? partCanonicalKey(activePart) : null;
  const activePlacedInstanceKey =
    placedSheet && focusBoard != null ? placedSheet.placed[focusBoard]?.instanceKey : undefined;
  const activePartOps = activePartKey ? (operationsByPart.get(activePartKey) ?? []) : [];
  const selectedOperation =
    selection?.kind === "operation"
      ? (operationsByPart.get(selection.partKey) ?? []).find((o) => o.id === selection.operationId) ?? null
      : null;

  // Toolpath Visibility & Filtering
  const [toolFilter, setToolFilter] = useState<number | "all">("all");
  const [visibleKinds, setVisibleKinds] = useState<Record<Toolpath["kind"], boolean>>({
    profile: true,
    cutout: true,
    hole: true,
    groove: true,
  });
  const [showToolEnvelope, setShowToolEnvelope] = useState(simCfg.showToolEnvelope);
  const [showTabMarkers, setShowTabMarkers] = useState(simCfg.showTabMarkers);

  // Build Toolpaths & NC Program for Active Mode
  const configuredProfile = useMemo(
    () =>
      effectiveBaseProfile
        ? {
            ...effectiveBaseProfile,
            controller: postController,
            spindleSpeed:
              resolvedTooling.cutTool?.preserveExactRates && resolvedTooling.cutTool.spindleSpeed > 0
                ? resolvedTooling.cutTool.spindleSpeed
                : spindleRpm,
            tools: effectiveBaseProfile.tools.map((t) => ({
              ...t,
              spindleSpeed:
                t.preserveExactRates && t.spindleSpeed > 0
                  ? t.spindleSpeed
                  : t.kind === "router" || t.spindleSpeed <= 0
                    ? spindleRpm > 0
                      ? spindleRpm
                      : t.spindleSpeed
                    : t.spindleSpeed,
            })),
          }
        : undefined,
    [effectiveBaseProfile, resolvedTooling.cutTool, postController, spindleRpm],
  );

  const nestingPaths = useMemo(
    () =>
      placedSheet && effectiveBaseProfile
        ? generateCncSheetToolpaths(
            placedSheet,
            effectiveBaseProfile,
            margin,
            grooveDepth,
            partOrder,
            startNodesByPart,
            screwHoles,
            jobToolOverrides,
          )
        : [],
    [placedSheet, effectiveBaseProfile, margin, grooveDepth, partOrder, startNodesByPart, screwHoles, jobToolOverrides],
  );

  const ptpProgramOut = useMemo(() => {
    if (workflowMode !== "point-to-point" || !activePart || !configuredProfile) return null;
    const key = partCanonicalKey(activePart);
    const ops = operationsByPart.get(key) ?? [];
    return generatePointToPointProgram(
      activePart,
      ops,
      configuredProfile,
      { safeZ, origin },
      { workOffset, materialZZero, useCannedDrill, exactStopG61, machineHomeX, machineHomeY, machineParkZ },
    );
  }, [workflowMode, activePart, configuredProfile, operationsByPart, safeZ, origin, workOffset, materialZZero, useCannedDrill, exactStopG61, machineHomeX, machineHomeY, machineParkZ]);

  const sheetSetup: ToolpathSetup = {
    stockWidth: placedSheet?.sheetW ?? 1220,
    stockHeight: placedSheet?.sheetH ?? 2440,
    stockThickness: placedSheet?.thickness ?? 18,
    safeZ,
    origin,
    clamps: [],
  };

  const sheetOptions = {
    grooveDepth,
    tabCount,
    tabWidth,
    tabThickness,
    sheetMargin: margin,
    partOrder,
    startNodesByPart,
    screwHoles,
    requireClampHoles: isQarnawiBottomClampMode ? false : screwHolesEnabled,
    screwHolePartClearance: Math.max(5, activeSheetCutParams.gapMm),
    toolNumber: postController === "artcam-atc" ? (effectiveBaseProfile?.activeCutToolNumber || 4) : undefined,
    emitMetricG21: true,
    workOffset,
    materialZZero,
    rampEnabled,
    rampLengthMm,
    holdDownMode,
    onionSkinMm,
    useCannedDrill,
    exactStopG61,
    vacuumControl,
    parkMode,
    optimizeRapids: postController === "syntec-atc" ? false : optimizeRapids,
    machineHomeX,
    machineHomeY,
    machineParkZ,
    toolOverrides: jobToolOverrides,
    slowLastPartCutEnabled,
  };

  const generatedSheetCnc = useMemo(() => {
    if (!placedSheet || !configuredProfile || workflowMode !== "nesting") {
      return { program: "", issues: [] as string[], moves: [] as CncSimMove[] };
    }
    return generateCncSheetProgram(placedSheet, configuredProfile, sheetSetup, sheetOptions, activeGroup?.unplaced ?? 0);
  }, [placedSheet, configuredProfile, workflowMode, sheetSetup, sheetOptions, activeGroup?.unplaced]);

  const paths = workflowMode === "point-to-point" ? (ptpProgramOut?.paths ?? []) : nestingPaths;
  const toolNumbers = useMemo(() => [...new Set(paths.map((p) => p.toolNumber))].sort((a, b) => a - b), [paths]);
  const visiblePaths = useMemo(
    () =>
      paths
        .filter((p) => hasRenderableToolpath(p))
        .filter((p) => {
          const ownerIndex = Number(p.id.match(/^part-(\d+)-/)?.[1] ?? 0) - 1;
          return (
            visibleKinds[p.kind] &&
            (workflowMode === "point-to-point" || p.id.startsWith("sheet-screw-hole-") || focusBoard === null || ownerIndex === focusBoard) &&
            (toolFilter === "all" || p.toolNumber === toolFilter)
          );
        }),
    [paths, visibleKinds, workflowMode, focusBoard, toolFilter],
  );

  // Validation Engine
  const screwToolIssues = useMemo(() => {
    if (isQarnawiBottomClampMode) {
      if (!qarnawiPilotTool) {
        return [
          isIzzatClampMode
            ? `Izzat clamp pilot holes require an enabled T5 Ø${activeClampPilotDia}mm drill bit.`
            : `Mohammad bottom clamp holes require an enabled T2 Ø${activeClampPilotDia}mm bit.`,
        ];
      }
      return [];
    }
    if (!screwHolesEnabled) return [];
    if (!clampDrillTools.some((t) => t.toolNumber === screwHoleToolNumber)) {
      return [`Choose an enabled Ø${ATC_CLAMP_HOLE_DIAMETER}mm drill before adding clamp holes.`];
    }
    if (!Number.isFinite(screwHoleDepth) || screwHoleDepth <= 0 || (placedSheet && screwHoleDepth >= placedSheet.thickness)) {
      return ["Clamp-hole depth must be > 0 and less than stock thickness."];
    }
    if (!screwDrillVerified) {
      return ["Confirm the selected Ø10mm clamp drill and shallow depth."];
    }
    return [];
  }, [isQarnawiBottomClampMode, isIzzatClampMode, activeClampPilotDia, qarnawiPilotTool, screwHolesEnabled, clampDrillTools, screwHoleToolNumber, screwHoleDepth, placedSheet, screwDrillVerified]);

  const rawSheetIssues = useMemo(() => {
    if (workflowMode !== "nesting") return ptpProgramOut?.issues ?? [];
    const list = [...generatedSheetCnc.issues, ...screwToolIssues];
    if (activePlacementAudit && !activePlacementAudit.isValid) {
      const shown = activePlacementAudit.conflictingIndices.slice(0, 4);
      for (const idx of shown) {
        const c = activePlacementAudit.conflictsByIndex.get(idx);
        if (c) list.push(`Placement conflict: "${c.partName}" — ${c.reasons.join("; ")}.`);
      }
      if (activePlacementAudit.conflictingIndices.length > shown.length) {
        list.push(`Placement conflict: +${activePlacementAudit.conflictingIndices.length - shown.length} more red part(s) on this sheet.`);
      }
    }
    if (nestProgress.running) list.push("Nesting calculation in progress…");
    if (!rpmVerified) list.push("Verify spindle RPM against physical machine before exporting.");
    return [...new Set(list)];
  }, [workflowMode, ptpProgramOut?.issues, generatedSheetCnc.issues, screwToolIssues, activePlacementAudit, nestProgress.running, rpmVerified]);

  const phaseSummary = useMemo(
    () => buildAtcPhaseSummary(paths, effectiveBaseProfile),
    [paths, effectiveBaseProfile],
  );

  const hasSheetEdgeOverhang = useMemo(
    () => workflowMode === "nesting" && generatedSheetCnc.issues.some((msg) => msg.includes("overhangs the configured stock")),
    [workflowMode, generatedSheetCnc.issues],
  );

  const validationProgramText = workflowMode === "point-to-point" ? (ptpProgramOut?.program ?? "") : generatedSheetCnc.program;
  const isLegacySheetMeta = Boolean(
    activeSheet && activeSheet.recommendedCutBitMm == null && cutBitMode === "auto-from-gap",
  );

  const validationReport = useMemo(
    () =>
      runCncValidation({
        mode: workflowMode,
        profile: configuredProfile,
        controller: postController,
        parts: machinableParts,
        selectedPartKeys,
        operationsByPart,
        activeSheet: placedSheet,
        unplacedCount: activeGroup?.unplaced ?? 0,
        safeZ,
        materialZZero,
        machineHomeX,
        machineHomeY,
        machineParkZ,
        spindleRpmOverride: spindleRpm,
        sheetGcodeIssues: rawSheetIssues,
        hasGeneratedToolpaths: paths.length > 0,
        hasSimulated,
        plannedToolOrder: phaseSummary.phases.map((ph) => ph.toolNumber),
        resolvedTooling,
        programText: validationProgramText,
        isLegacySheetMeta,
        nestFrom: settings.nestFrom,
      }),
    [workflowMode, configuredProfile, postController, machinableParts, selectedPartKeys, operationsByPart, placedSheet, activeGroup?.unplaced, safeZ, materialZZero, machineHomeX, machineHomeY, machineParkZ, spindleRpm, rawSheetIssues, paths.length, hasSimulated, phaseSummary, resolvedTooling, validationProgramText, isLegacySheetMeta, settings.nestFrom],
  );

  const exportRevisionHash = useMemo(
    () =>
      computeCncRevisionHash({
        mode: workflowMode,
        sheetIdx: placedSheet?.index ?? -1,
        mat: placedSheet?.material ?? "",
        thk: placedSheet?.thickness ?? 0,
        placed: placedSheet?.placed.map((p) => [p.x, p.y, p.w, p.h, effectiveRotDeg(p), p.mirrorX ? 1 : 0, p.mirrorY ? 1 : 0]) ?? [],
        ctrl: postController,
        profileId: profile?.id ?? "",
        cutTool: resolvedTooling.cutTool?.toolNumber ?? null,
        reqBit: resolvedTooling.requiredBitMm ?? null,
        gap: activeSheetCutParams.gapMm,
        margin,
        safeZ,
        rpm: spindleRpm,
        origin,
        workOffset,
        grooveDepth,
        holdDownMode,
      }),
    [workflowMode, placedSheet, postController, profile?.id, resolvedTooling.cutTool?.toolNumber, resolvedTooling.requiredBitMm, activeSheetCutParams.gapMm, margin, safeZ, spindleRpm, origin, workOffset, grooveDepth, holdDownMode],
  );
  const isExportStale = Boolean(lastValidatedRevHash && lastValidatedRevHash !== exportRevisionHash);
  const validationBadgeStatus: "green" | "amber" | "red" =
    validationReport.errors.length > 0
      ? "red"
      : validationReport.warnings.length > 0 || !rpmVerified
        ? "amber"
        : "green";

  const handleValidateProgram = useCallback(() => {
    setBottomCollapsed(false);
    setLastValidatedRevHash(exportRevisionHash);
    if (validationReport.errors.length > 0) {
      emitToast(
        `RED · ${validationReport.errors.length} blocking error(s), ${validationReport.warnings.length} warning(s), ${validationReport.notVerifiedChecks.length} NOT VERIFIED.`,
        "err",
      );
    } else if (validationReport.warnings.length > 0 || !rpmVerified) {
      emitToast(
        `AMBER · ${validationReport.warnings.length} warning(s)${!rpmVerified ? " · RPM unverified" : ""} · ${validationReport.notVerifiedChecks.length} NOT VERIFIED.`,
        "warn",
      );
    } else {
      emitToast(
        `GREEN · Configured checks passed · Review ${validationReport.notVerifiedChecks.length} NOT VERIFIED item(s) before cutting.`,
        "ok",
      );
    }
  }, [exportRevisionHash, validationReport, rpmVerified, setBottomCollapsed]);

  const handleToggleMultiToolVerified = useCallback(
    (confirmed: boolean) => {
      if (!profile) return;
      const nextLevel = confirmed ? ("confirmed" as const) : ("unverified" as const);
      const nextProfiles = (settings.machineProfiles ?? []).map((p) =>
        p.id === profile.id
          ? {
              ...p,
              customConfigured: true,
              verificationMap: {
                ...(p.verificationMap ?? {}),
                multiToolSequence: nextLevel,
              },
            }
          : p,
      );
      setSettings({ ...settings, machineProfiles: nextProfiles });
      emitToast(
        confirmed
          ? `Multi-tool ATC marked verified by operator for ${profile.name}.`
          : `Multi-tool ATC reset to unverified for ${profile.name}.`,
        confirmed ? "ok" : "warn",
      );
    },
    [profile, settings, setSettings],
  );

  const handleConfirmSheetMeta = useCallback(() => {
    if (!activeGroup || !activeSheet) return;
    let stamped: Sheet | null = null;
    const nextGroups = nestProgress.groups.map((g) => {
      if (g.key !== activeGroup.key) return g;
      return {
        ...g,
        sheets: g.sheets.map((s) => {
          if (s.index !== activeSheet.index) return s;
          const clone: Sheet = {
            ...s,
            placed: s.placed.map((p) => ({ ...p })),
            offcuts: s.offcuts.map((o) => ({ ...o })),
          };
          ensureSheetBitMeta(clone, settings);
          stamped = clone;
          return clone;
        }),
      };
    });
    if (!stamped) return;
    const sMeta = stamped as Sheet;
    setNestProgress((prev) => ({ ...prev, groups: nextGroups }));
    if (savedSnap) {
      const nextSnap: SavedNestingSnapshot = { ...savedSnap, groups: nextGroups, savedAt: Date.now() };
      saveNestingSnapshot(savedNestingScope, nextSnap);
      setSavedSnap(nextSnap);
    }
    emitToast(
      `Confirmed sheet metadata: Ø${sMeta.recommendedCutBitMm}mm · gap ${sMeta.effectiveGapMm}mm · margin ${sMeta.effectiveMarginMm}mm.`,
      "ok",
    );
  }, [activeGroup, activeSheet, nestProgress.groups, settings, savedSnap, savedNestingScope]);

  const activeOperationsForAtc = useMemo(() => {
    if (workflowMode === "point-to-point") return activePartOps;
    if (!placedSheet) return [];
    return placedSheet.placed.flatMap((p) => operationsByPart.get(partCanonicalKey(p.part)) ?? []);
  }, [workflowMode, activePartOps, placedSheet, operationsByPart]);

  const atcPlan = useMemo(
    () => optimizeAtcOperationSequence(activeOperationsForAtc, configuredProfile),
    [activeOperationsForAtc, configuredProfile],
  );

  const activeProgram = workflowMode === "point-to-point" ? (ptpProgramOut?.program ?? "") : generatedSheetCnc.program;
  const activeProgramExt = workflowMode === "point-to-point" ? (ptpProgramOut?.extension ?? ".TXT") : cncProgramExtension(postController);
  const rawMoves = workflowMode === "point-to-point" ? (ptpProgramOut?.moves ?? []) : (generatedSheetCnc.moves ?? []);

  // Simulation Playback State
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(() => simCfg.playbackSpeed ?? 1);

  useEffect(() => {
    if (!playing) return;
    setHasSimulated(true);
    if (progress >= 100) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setProgress((v) => Math.min(100, v + 0.5 * playbackSpeed)), 35);
    return () => window.clearTimeout(timer);
  }, [playing, progress, playbackSpeed]);

  const handlePlaySimulation = useCallback(() => {
    setStep("simulate");
    setViewMode("2d");
    setHasSimulated(true);
    setProgress((v) => (v >= 99.5 ? 0 : v));
    setPlaying(true);
  }, [setStep, setViewMode]);

  const simMoves = useMemo(
    () =>
      rawMoves.filter(
        (m) =>
          m.operationKind === "system" ||
          (visibleKinds[m.operationKind] &&
            (toolFilter === "all" || m.toolNumber === toolFilter) &&
            (workflowMode === "point-to-point" || focusBoard === null || m.operationId.startsWith("sheet-screw-hole-") || m.operationId.startsWith(`part-${focusBoard + 1}-`))),
      ),
    [rawMoves, visibleKinds, toolFilter, workflowMode, focusBoard],
  );

  const simTimeline = useMemo(() => {
    const weights = simMoves.map((m) => Math.max(0.25, m.distanceMm));
    const totalW = weights.reduce((a, b) => a + b, 0);
    const startPct: number[] = [];
    const endPct: number[] = [];
    const lineStartPct = new Map<number, number>();
    const lineStops: { lineNumber: number; pct: number }[] = [];
    let acc = 0;
    for (let i = 0; i < simMoves.length; i++) {
      const s = totalW > 0 ? (acc / totalW) * 100 : 0;
      acc += weights[i];
      const e = totalW > 0 ? (acc / totalW) * 100 : 100;
      startPct.push(s);
      endPct.push(e);
      const ln = simMoves[i].lineNumber;
      if (!lineStartPct.has(ln)) {
        lineStartPct.set(ln, s);
        lineStops.push({ lineNumber: ln, pct: e });
      } else {
        lineStops[lineStops.length - 1].pct = e;
      }
    }
    return { startPct, endPct, lineStartPct, lineStops };
  }, [simMoves]);

  const activeSimState = useMemo(() => {
    if (!simMoves.length) return null;
    const clamped = Math.max(0, Math.min(100, progress));
    let idx = simMoves.length - 1;
    for (let i = 0; i < simMoves.length; i++) {
      if (clamped <= simTimeline.endPct[i] + 1e-6 || i === simMoves.length - 1) {
        idx = i;
        break;
      }
    }
    const s = simTimeline.startPct[idx];
    const e = simTimeline.endPct[idx];
    const f = e > s ? Math.max(0, Math.min(1, (clamped - s) / (e - s))) : 1;
    const m = simMoves[idx];
    return {
      moveIndex: idx,
      frac: f,
      activeMove: m,
      pos3d: [
        m.from[0] + (m.to[0] - m.from[0]) * f,
        m.from[1] + (m.to[1] - m.from[1]) * f,
        m.from[2] + (m.to[2] - m.from[2]) * f,
      ] as [number, number, number],
    };
  }, [simMoves, simTimeline, progress]);

  const simThk = workflowMode === "point-to-point" ? (activePart?.thickness ?? 18) : (placedSheet?.thickness ?? 18);
  const simW = workflowMode === "point-to-point" ? (activePart?.w ?? 600) : (placedSheet?.sheetW ?? 1220);
  const simH = workflowMode === "point-to-point" ? (activePart?.h ?? 400) : (placedSheet?.sheetH ?? 2440);
  const startPt: [number, number] = [origin.includes("right") ? simW : 0, origin.includes("top") ? simH : 0];
  const passCounts = useMemo(
    () => (profile ? visiblePaths.map((p) => toolpathPassCount(p, simThk, grooveDepth, profile)) : []),
    [visiblePaths, simThk, grooveDepth, profile],
  );
  const backplot = buildBackplot(visiblePaths, progress, startPt, passCounts, origin);
  const geometryPreviewMoves = useMemo(
    () =>
      profile
        ? buildGeometryPreviewMoves(
            buildBackplot(visiblePaths, 0, startPt, passCounts, origin).moves,
            visiblePaths,
            simThk,
            profile,
            grooveDepth,
            passCounts,
            startPt,
          )
        : [],
    [visiblePaths, simThk, profile, grooveDepth, passCounts, startPt[0], startPt[1], origin],
  );
  const threeDMoves = activeProgram ? simMoves : geometryPreviewMoves;
  const useSimBackplot = simMoves.length > 0 && activeSimState !== null;
  const toolPosition: [number, number] | null = useSimBackplot ? [activeSimState.pos3d[0], activeSimState.pos3d[1]] : backplot.position;
  const activeToolZ: number | null = useSimBackplot ? activeSimState.pos3d[2] : null;
  const activeOperation =
    useSimBackplot && activeSimState.activeMove.operationKind !== "system"
      ? visiblePaths.find((p) => p.id === activeSimState.activeMove.operationId) ?? visiblePaths[backplot.activeOperationIndex] ?? null
      : visiblePaths[backplot.activeOperationIndex] ?? null;
  const activeOperationIdx = activeOperation ? Math.max(0, visiblePaths.indexOf(activeOperation)) : backplot.activeOperationIndex;
  const activeLineNumber = activeSimState?.activeMove.lineNumber ?? null;
  const activeTool = activeOperation
    ? profile?.tools.find((t) => t.toolNumber === activeOperation.toolNumber)
    : profile?.tools.find((t) => t.toolNumber === profile.activeCutToolNumber);
  const activePassCount = useSimBackplot ? activeSimState?.activeMove.totalPasses ?? 0 : passCounts[backplot.activeOperationIndex] ?? 0;
  const activePassNumber = useSimBackplot ? activeSimState?.activeMove.passNumber ?? 0 : backplot.activePassNumber;
  const totalCutLength = visiblePaths.reduce((s, p) => s + pathLength(p), 0);
  const totalPasses = passCounts.reduce((s, c) => s + c, 0);
  const totalRapidLengthMm = simMoves
    .filter((m) => m.kind === "rapid" || m.kind === "retract")
    .reduce((s, m) => s + m.distanceMm, 0);

  const estimatedCutSeconds = useMemo(() => {
    if (workflowMode === "point-to-point" && ptpProgramOut) return ptpProgramOut.estimatedSeconds;
    if (!profile || !visiblePaths.length) return null;
    const valid = visiblePaths.every((p, idx) => {
      const t = profile.tools.find((c) => c.toolNumber === p.toolNumber);
      return t && t.feedRate > 0 && passCounts[idx] > 0;
    });
    if (!valid) return null;
    return visiblePaths.reduce((sum, p, idx) => {
      const t = profile.tools.find((c) => c.toolNumber === p.toolNumber)!;
      return sum + (pathLength(p) * passCounts[idx] / t.feedRate) * 60;
    }, 0);
  }, [workflowMode, ptpProgramOut, profile, visiblePaths, passCounts]);

  const estimateUnavailableReason = !visiblePaths.length
    ? "No paths"
    : passCounts.some((c) => c <= 0)
      ? "Set step-down"
      : "Set feeds";

  // Simulation stepping helpers
  const stepLine = useCallback(
    (dir: -1 | 1) => {
      setPlaying(false);
      setHasSimulated(true);
      if (useSimBackplot && simTimeline.lineStops.length) {
        const curLn = activeLineNumber ?? simTimeline.lineStops[0].lineNumber;
        const curIdx = simTimeline.lineStops.findIndex((s) => s.lineNumber === curLn);
        const nextIdx = Math.max(0, Math.min(simTimeline.lineStops.length - 1, (curIdx < 0 ? 0 : curIdx) + dir));
        const targetLn = simTimeline.lineStops[nextIdx].lineNumber;
        const pct = dir > 0 && curIdx === simTimeline.lineStops.length - 1 ? 100 : (simTimeline.lineStartPct.get(targetLn) ?? 0) + 0.001;
        setProgress(Math.min(100, pct));
        return;
      }
      const targetLine = dir > 0 ? backplot.completedLineCount : backplot.completedLineCount - 2;
      setProgress(targetLine >= 0 ? backplot.lineProgress[targetLine] ?? 100 : 0);
    },
    [useSimBackplot, simTimeline, activeLineNumber, backplot],
  );

  const jumpToOperation = (index: number) => {
    const op = visiblePaths[index];
    setPlaying(false);
    setHasSimulated(true);
    if (op && useSimBackplot) {
      const mIdx = simMoves.findIndex((m) => m.operationId === op.id);
      if (mIdx >= 0) {
        setProgress(simTimeline.startPct[mIdx]);
        return;
      }
    }
    const pct = backplot.operationProgress[index];
    if (pct != null) setProgress(pct);
  };

  const jumpToCodeLine = (lineNum: number) => {
    setPlaying(false);
    setHasSimulated(true);
    const pct = simTimeline.lineStartPct.get(lineNum);
    if (pct != null) {
      setProgress(Math.min(100, pct + 0.001));
      return;
    }
    const next = simTimeline.lineStops.find((s) => s.lineNumber >= lineNum);
    if (next) setProgress(Math.min(100, (simTimeline.lineStartPct.get(next.lineNumber) ?? 0) + 0.001));
  };

  // Actions: Part Selection, Operations, Locking, Re-nesting, Presets
  const handleTogglePartSelected = (partKey: string) => {
    pushUndo();
    const next = new Set(selectedPartKeys);
    if (next.has(partKey)) next.delete(partKey);
    else next.add(partKey);
    updateCncState((prev) => ({ ...prev, selectedPartKeys: [...next] }));
  };

  const handleSetAllPartsSelected = (selectAll: boolean) => {
    pushUndo();
    updateCncState((prev) => ({
      ...prev,
      selectedPartKeys: selectAll ? machinableParts.map(partCanonicalKey) : [],
    }));
  };

  const handleToggleCabinetParts = (cabId: string, select: boolean) => {
    pushUndo();
    const cabKeys = machinableParts.filter((p) => p.cabId === cabId).map(partCanonicalKey);
    const next = new Set(selectedPartKeys);
    cabKeys.forEach((k) => (select ? next.add(k) : next.delete(k)));
    updateCncState((prev) => ({ ...prev, selectedPartKeys: [...next] }));
  };

  const handleUpdateOperation = (opId: string, patch: Partial<CncOperationSpec>) => {
    pushUndo();
    setAcknowledged(false);
    const op = [...operationsByPart.values()].flat().find((o) => o.id === opId);
    const part = op ? machinableParts.find((p) => partCanonicalKey(p) === op.partKey) : undefined;
    updateCncState((prev) => {
      const sigMap = { ...(prev.partGeometrySignatures ?? {}) };
      if (part) sigMap[partCanonicalKey(part)] = toolpathGeometrySignature(part);

      if (op?.sourceOrigin === "manual") {
        const list = prev.customOperations?.[op.partKey] ?? [];
        return {
          ...prev,
          partGeometrySignatures: sigMap,
          customOperations: {
            ...(prev.customOperations ?? {}),
            [op.partKey]: list.map((c) => (c.id === opId ? { ...c, ...patch } : c)),
          },
        };
      }
      return {
        ...prev,
        partGeometrySignatures: sigMap,
        operationOverrides: {
          ...(prev.operationOverrides ?? {}),
          [opId]: { ...(prev.operationOverrides?.[opId] ?? {}), ...patch },
        },
      };
    });
  };

  const createCustomOperation = (partKey: string, type: CncOperationType, x?: number, y?: number) => {
    const part = machinableParts.find((p) => partCanonicalKey(p) === partKey);
    if (!part || !profile) return;
    pushUndo();
    const face: CncPanelFace = type === "drill-edge" ? (ptpFace.startsWith("edge-") ? ptpFace : "edge-left") : "top";
    const dia = type === "drill-hinge" ? 35 : type === "drill-edge" ? 8 : type === "drill-shelf" || type === "drill-blind" ? 5 : type === "pocket" ? 6 : 5;
    const { tool, drillSpindle } = selectToolForOperation(profile, type, dia, face);
    const cx = x ?? Number((part.w / 2).toFixed(1));
    const cy = y ?? Number((part.h / 2).toFixed(1));
    const newId = `custom-${Date.now().toString(36)}`;
    const newOp: CncOperationSpec = {
      id: newId,
      featureId: newId,
      partKey,
      partName: part.name,
      cabId: part.cabId,
      cabName: part.cabName,
      partGeometrySignature: toolpathGeometrySignature(part),
      label:
        type === "drill-edge"
          ? `Custom Edge Bore Ø${dia}`
          : type === "pocket"
            ? `Custom Pocket`
            : type === "groove"
              ? `Custom Groove`
              : type === "engrave"
                ? `Engrave "${part.name}"`
                : `Custom Bore Ø${dia}`,
      type,
      face,
      toolNumber: tool?.toolNumber ?? profile.activeCutToolNumber,
      drillSpindleId: drillSpindle?.id,
      diameter: dia,
      depth: type === "drill-through" ? part.thickness : type === "drill-edge" ? 24 : type === "engrave" ? 1 : 12,
      stepDown: tool?.maxStepDown || 5,
      stepOverPercent: tool?.stepOverPercent || 40,
      feedRate: Math.max(minFeedRateForTool(tool), tool?.feedRate || 0),
      plungeRate: Math.max(MIN_CNC_PLUNGE_RATE, tool?.plungeRate || 0),
      spindleRpm: tool?.spindleSpeed || 15000,
      entryStrategy: type === "pocket" ? "ramp" : "plunge",
      exitStrategy: "retract",
      cutDirection: "conventional",
      compensation: type === "pocket" ? "computer-right" : "center",
      enabled: true,
      locked: false,
      sourceOrigin: "manual",
      ...(type.startsWith("drill") || type === "engrave"
        ? { center: [face === "edge-left" ? 0 : face === "edge-right" ? part.w : cx, face === "edge-front" ? 0 : face === "edge-back" ? part.h : cy] as [number, number] }
        : {}),
      ...(type === "drill-edge" ? { edgePositionMm: cy } : {}),
      ...(type === "pocket" ? { rect: { x: Math.max(10, cx - 35), y: Math.max(10, cy - 25), width: 70, height: 50 } } : {}),
      ...(type === "groove" ? { points: [[15, cy], [Math.max(30, part.w - 15), cy]] as [number, number][], grooveWidth: 5 } : {}),
      ...(type === "engrave" ? { engraveText: part.name.toUpperCase().slice(0, 12) } : {}),
    };
    updateCncState((prev) => ({
      ...prev,
      partGeometrySignatures: { ...(prev.partGeometrySignatures ?? {}), [partKey]: toolpathGeometrySignature(part) },
      customOperations: {
        ...(prev.customOperations ?? {}),
        [partKey]: [...(prev.customOperations?.[partKey] ?? []), newOp],
      },
    }));
    setSelection({ kind: "operation", partKey, operationId: newId });
  };

  const handleDeleteCustomOperation = (partKey: string, opId: string) => {
    pushUndo();
    updateCncState((prev) => ({
      ...prev,
      customOperations: {
        ...(prev.customOperations ?? {}),
        [partKey]: (prev.customOperations?.[partKey] ?? []).filter((o) => o.id !== opId),
      },
    }));
    setSelection({ kind: "part", partKey });
  };

  const handleRegenerateOutdatedForPart = (partKey: string) => {
    const part = machinableParts.find((p) => partCanonicalKey(p) === partKey);
    if (!part) return;
    pushUndo();
    const newSig = toolpathGeometrySignature(part);
    updateCncState((prev) => {
      const nextOverrides = { ...(prev.operationOverrides ?? {}) };
      Object.keys(nextOverrides).forEach((k) => {
        if (k.startsWith(`${partKey}::`)) delete nextOverrides[k];
      });
      const nextCustom = (prev.customOperations?.[partKey] ?? []).map((c) => ({ ...c, partGeometrySignature: newSig, outdated: false }));
      return {
        ...prev,
        operationOverrides: nextOverrides,
        partGeometrySignatures: { ...(prev.partGeometrySignatures ?? {}), [partKey]: newSig },
        customOperations: { ...(prev.customOperations ?? {}), [partKey]: nextCustom },
      };
    });
  };

  const handleToggleLockPart = (partKey: string, instanceKey?: string) => {
    if (!placedSheet) return;
    const placed =
      (instanceKey ? placedSheet.placed.find((p) => p.instanceKey === instanceKey) : null) ??
      placedSheet.placed.find((p) => partCanonicalKey(p.part) === partKey) ??
      null;
    const lockId = instanceKey || placed?.instanceKey || partKey;
    pushUndo();
    updateCncState((prev) => {
      const nextLocks = { ...(prev.lockedPlacements ?? {}) };
      const hadInstance = Boolean(nextLocks[lockId]);
      const hadLegacy = Boolean(
        nextLocks[partKey] && (!nextLocks[partKey].instanceKey || !instanceKey || nextLocks[partKey].instanceKey === instanceKey),
      );
      if (hadInstance || hadLegacy) {
        if (hadInstance) delete nextLocks[lockId];
        if (hadLegacy) delete nextLocks[partKey];
      } else if (placed) {
        nextLocks[lockId] = {
          partKey,
          ...(placed.instanceKey ? { instanceKey: placed.instanceKey } : {}),
          sheetIndex: placedSheet.index,
          x: placed.x,
          y: placed.y,
        };
      }
      return { ...prev, lockedPlacements: nextLocks };
    });
  };

  const handleRestoreNestLayout = useCallback(() => {
    if (!setManualSheetPlacements || !placedSheet) return;
    if (activeSheetIsFrozen) {
      emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut to unlock.", "warn");
      return;
    }
    pushUndo();
    dragPreviewRef.current = null;
    setDragPreview(null);
    setManualSheetPlacements((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const p of placedSheet.placed) {
        const key = p.instanceKey;
        if (!key || !next[key] || next[key].removed) continue;
        if (isFrozenPlacedPartKey(cutState.frozenSheets, key)) continue;
        if (isCncPlacementLocked(cncState.lockedPlacements, partCanonicalKey(p.part), key)) continue;
        delete next[key];
        changed = true;
      }
      return changed ? next : prev;
    });
    emitToast("Restored unlocked parts to their nested layout.", "ok");
  }, [setManualSheetPlacements, placedSheet, activeSheetIsFrozen, cutState.frozenSheets, cncState.lockedPlacements, pushUndo]);

  const handleReNestUnlocked = () => {
    if (!placedSheet || !setManualSheetPlacements) return;
    if (activeSheetIsFrozen) {
      emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut to unlock.", "warn");
      return;
    }
    pushUndo();
    const lockedSet = new Set<number>();
    placedSheet.placed.forEach((p, idx) => {
      if (
        isCncPlacementLocked(cncState.lockedPlacements, partCanonicalKey(p.part), p.instanceKey) ||
        isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey)
      ) {
        lockedSet.add(idx);
      }
    });
    const res = reNestUnlockedPartsOnSheet(placedSheet, lockedSet, activeSheetCutParams.gapMm, margin, origin, clampAxis);
    const patch: ManualSheetPlacementMap = {};
    res.sheet.placed.forEach((p, idx) => {
      if (lockedSet.has(idx) || !p.instanceKey) return;
      patch[p.instanceKey] = {
        sheetIndex: placedSheet.index,
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        rotated: p.rotated,
        ...(p.rotDeg !== undefined ? { rotDeg: p.rotDeg } : {}),
        ...(p.mirrorX ? { mirrorX: true } : {}),
        ...(p.mirrorY ? { mirrorY: true } : {}),
      };
    });
    dragPreviewRef.current = null;
    setDragPreview(null);
    setManualSheetPlacements((prev) => ({ ...prev, ...patch }));
    setPlacementMessage(
      res.unplacedIndices.length
        ? `Re-nested unlocked parts; ${res.unplacedIndices.length} part(s) kept at their prior position because the sheet is full.`
        : `Re-nested all unlocked parts strictly inside the sheet with zero overlaps around ${lockedSet.size} locked part(s).`,
    );
  };

  const handleSelectPresetMachine = (presetId: string) => {
    const existing = (settings.machineProfiles ?? []).find((m) => m.id === presetId);
    if (existing) {
      setSettings({ ...settings, activeMachineProfileId: existing.id });
      return;
    }
    const factory = BUILTIN_MACHINE_PRESETS.find((b) => b.id === presetId)?.factory;
    if (!factory) return;
    const created = factory();
    setSettings({
      ...settings,
      activeMachineProfileId: created.id,
      machineProfiles: [...(settings.machineProfiles ?? []), created],
    });
  };

  useEffect(() => {
    // Keep Arrange Order active continuously across sheet switches — only reset current sheet's pick counter
    setArrangePickedOrder([]);
  }, [groupKey, activeSheetIndex]);

  const handleToggleArrangeSequence = () => {
    if (!placedSheet) return;
    setArrangeSequenceActive((prev) => {
      const next = !prev;
      setArrangePickedOrder([]);
      if (next) {
        setFocusBoard(null);
        setPlacementMessage("Arrange Order ON — click parts in order. It will advance to the next sheet until you click Done.");
      } else {
        setPlacementMessage("Arrange Order stopped.");
      }
      return next;
    });
  };

  const handleArrangePickPart = (partIndex: number) => {
    if (!placedSheet || !sheetOrderKey) return;
    const isUndoLast = arrangePickedOrder.at(-1) === partIndex;
    const nextPicked = isUndoLast
      ? arrangePickedOrder.slice(0, -1)
      : [...arrangePickedOrder.filter((i) => i !== partIndex), partIndex];
    setArrangePickedOrder(nextPicked);
    if (nextPicked.length === 0) {
      setPartOrderBySheet((all) => {
        const next = { ...all };
        delete next[sheetOrderKey];
        return next;
      });
      return;
    }
    const combined = [...nextPicked, ...defaultPartOrder.filter((i) => !nextPicked.includes(i))];
    pushUndo();
    setPartOrderBySheet((all) => ({ ...all, [sheetOrderKey]: combined }));
    if (nextPicked.length >= placedSheet.placed.length) {
      setArrangePickedOrder([]);
      const finishedNum = activeSheetIndex + 1;
      const nextTarget = findNextSheetTarget(groups, activeGroup?.key ?? groupKey, activeSheetIndex);
      if (nextTarget) {
        const nextGrp = groups.find((g) => g.key === nextTarget.groupKey);
        const nextLabel = nextGrp
          ? `${formatCncSheetLabel(settings, { material: nextGrp.material, matId: nextGrp.matId, thickness: nextGrp.thickness }, nextGrp.sheets[nextTarget.sheetIndex]?.index ?? nextTarget.sheetIndex)} · Sheet ${nextTarget.sheetIndex + 1}`
          : `Sheet ${nextTarget.sheetIndex + 1}`;
        setGroupKey(nextTarget.groupKey);
        setSheetIndex(nextTarget.sheetIndex);
        setFocusBoard(null);
        setPlacementMessage(`Sheet ${finishedNum} order saved — now arranging ${nextLabel}.`);
        emitToast(`Sheet ${finishedNum} order saved — moved to ${nextLabel}`, "ok");
      } else {
        setArrangeSequenceActive(false);
        setArrangePickedOrder([]);
        setPlacementMessage("All sheets arranged — Arrange Order finished.");
        emitToast("All sheets arranged — Arrange Order stopped.", "ok");
      }
    }
  };

  const handleResetPartOrder = () => {
    if (!sheetOrderKey) return;
    pushUndo();
    setArrangePickedOrder([]);
    setPartOrderBySheet((all) => {
      const next = { ...all };
      delete next[sheetOrderKey];
      return next;
    });
  };

  const handleResetPartStartNode = (partIndex: number) => {
    if (!placedSheet) return;
    const placed = placedSheet.placed[partIndex];
    if (!placed) return;
    const simKey = `${groupKey}:similar:${partStartSimilarityPreferenceKey(placed.part)}`;
    setStartNodePreferences((cur) => {
      const next = { ...cur };
      delete next[`${groupKey}:${partStartPreferenceKey(placed.part)}`];
      if (applyStartNodeToSimilar && activeGroup) {
        delete next[simKey];
        for (const cs of activeGroup.sheets) {
          for (const c of cs.placed) {
            if (partStartSimilarityPreferenceKey(c.part) === partStartSimilarityPreferenceKey(placed.part)) {
              delete next[`${groupKey}:${partStartPreferenceKey(c.part)}`];
            }
          }
        }
      }
      return next;
    });
  };

  const handleJumpToMaterial = (mat: PartMaterial) => {
    const match = groups.find((g) => g.material === mat);
    if (match) {
      setGroupKey(match.key);
      setSheetIndex(0);
      setFocusBoard(null);
    }
  };

  const handleApplyMaterialSheetPreset = (mat: "plywood" | "mdf" | "back", w: number, h: number) => {
    const curSheets = settings.materialSheets ?? {
      plywood: { w: 1220, h: 2440 },
      back: { w: 1220, h: 2440 },
      mdf: { w: 1220, h: 2440 },
    };
    const nextPlyMaterials = mat === "plywood" && settings.plyMaterials
      ? settings.plyMaterials.map((pm) =>
          !activeGroup?.matId || pm.id === activeGroup.matId ? { ...pm, sheetW: undefined, sheetH: undefined } : pm,
        )
      : settings.plyMaterials;
    setSettings({
      ...settings,
      ...(mat === "mdf" ? { mdfSheet: h === 3050 || w === 3050 ? "1220x3050" : "1220x2440" } : {}),
      ...(nextPlyMaterials ? { plyMaterials: nextPlyMaterials } : {}),
      materialSheets: {
        ...curSheets,
        [mat]: { w, h },
      },
    });
    setRunId((r) => r + 1);
  };

  const handleQuickMainToolChange = (toolNumber: number) => {
    if (!profile) return;
    const picked = profile.tools.find((t) => t.toolNumber === toolNumber);
    if (!picked) return;
    const nextGap = picked.diameter > 0 ? gapForCutBit(picked.diameter) : settings.partClearance;
    const nextMargin = picked.diameter > 0 ? Math.max(settings.sheetMargin, safeMarginForCutBit(picked.diameter)) : settings.sheetMargin;
    const nextFeed = Math.max(minFeedRateForTool(picked), picked.feedRate || 0);
    const nextPlunge = Math.max(MIN_CNC_PLUNGE_RATE, picked.plungeRate || 0);
    const needsRenest = nextMargin !== settings.sheetMargin || nextGap !== settings.partClearance;
    setAcknowledged(false);
    setSettings({
      ...settings,
      ...(picked.diameter > 0 ? { bitDiameter: picked.diameter, partClearance: nextGap, sheetMargin: nextMargin } : {}),
      cncSimulation: {
        ...settings.cncSimulation,
        cutBitMode: "manual",
        cutToolNumber: toolNumber,
      },
      machineProfiles: (settings.machineProfiles ?? []).map((p) => {
        if (p.id !== profile.id) return p;
        return {
          ...p,
          customConfigured: true,
          activeCutToolNumber: toolNumber,
          activeDrillToolNumber: 0,
          ...(picked.diameter > 0 ? { toolDiameter: picked.diameter } : {}),
          ...(picked.maxStepDown > 0 ? { maxStepDown: picked.maxStepDown } : {}),
          feedRate: nextFeed,
          plungeRate: nextPlunge,
          ...(picked.spindleSpeed > 0 ? { spindleSpeed: picked.spindleSpeed } : {}),
          tools: p.tools.map((t) =>
            t.toolNumber === toolNumber ? { ...t, enabled: true, kind: "router", feedRate: nextFeed, plungeRate: nextPlunge } : t,
          ),
        };
      }),
    });
    if (needsRenest) setRunId((r) => r + 1);
    if (picked.spindleSpeed > 0) setSpindleRpm(picked.spindleSpeed);
    if (picked.diameter > 0) {
      emitToast(`Cut bit set to T${toolNumber} (Ø${picked.diameter}mm) — gap ${nextGap}mm, margin ${nextMargin}mm.`, "ok");
    }
  };

  const handleQuickActiveToolPatch = (patch: { maxStepDown?: number; feedRate?: number; plungeRate?: number }) => {
    if (!profile) return;
    const activeToolForPatch = profile.tools.find((t) => t.toolNumber === profile.activeCutToolNumber);
    const clampedPatch = {
      ...patch,
      ...(patch.feedRate != null ? { feedRate: Math.max(minFeedRateForTool(activeToolForPatch), patch.feedRate) } : {}),
      ...(patch.plungeRate != null ? { plungeRate: Math.max(MIN_CNC_PLUNGE_RATE, patch.plungeRate) } : {}),
    };
    setAcknowledged(false);
    setSettings({
      ...settings,
      machineProfiles: (settings.machineProfiles ?? []).map((p) => {
        if (p.id !== profile.id) return p;
        return {
          ...p,
          customConfigured: true,
          ...(clampedPatch.maxStepDown != null ? { maxStepDown: clampedPatch.maxStepDown } : {}),
          ...(clampedPatch.feedRate != null ? { feedRate: clampedPatch.feedRate } : {}),
          ...(clampedPatch.plungeRate != null ? { plungeRate: clampedPatch.plungeRate } : {}),
          tools: p.tools.map((t) =>
            t.toolNumber === p.activeCutToolNumber ? { ...t, ...clampedPatch } : t,
          ),
        };
      }),
    });
  };

  const handleAutoSelectToolsForPart = (targetPartKey?: string) => {
    if (!profile) return;
    const keys = targetPartKey ? [targetPartKey] : [...selectedPartKeys];
    if (!keys.length) return;
    pushUndo();
    setAcknowledged(false);
    updateCncState((prev) => {
      const nextOverrides = { ...(prev.operationOverrides ?? {}) };
      const nextCustom = { ...(prev.customOperations ?? {}) };
      for (const pk of keys) {
        const ops = operationsByPart.get(pk) ?? [];
        for (const op of ops) {
          const recTool = recommendAtcToolForOperation(op.type, op.diameter, profile);
          if (!recTool) continue;
          const patch: Partial<CncOperationSpec> = {
            toolNumber: recTool.toolNumber,
            ...(recTool.feedRate > 0 ? { feedRate: recTool.feedRate } : {}),
            ...(recTool.plungeRate > 0 ? { plungeRate: recTool.plungeRate } : {}),
            ...(recTool.spindleSpeed > 0 ? { spindleRpm: recTool.spindleSpeed } : {}),
            ...(recTool.maxStepDown > 0 ? { stepDown: recTool.maxStepDown } : {}),
          };
          if (op.sourceOrigin === "manual") {
            nextCustom[pk] = (nextCustom[pk] ?? []).map((c) => (c.id === op.id ? { ...c, ...patch } : c));
          } else {
            nextOverrides[op.id] = { ...(nextOverrides[op.id] ?? {}), ...patch };
          }
        }
      }
      return { ...prev, operationOverrides: nextOverrides, customOperations: nextCustom };
    });
    setPlacementMessage(`Auto-selected ATC tools for ${targetPartKey ? "selected part" : `${keys.length} part(s)`}.`);
  };

  const isSyntecOutput = postController === "syntec-atc" || postController === "artcam-atc";

  const activeSheetLabel = placedSheet ? formatCncSheetLabel(settings, placedSheet, placedSheet.index) : "Sheet 1";

  const auditReport = useMemo(() => {
    const toolpathSafetyInputs =
      placedSheet && threeDMoves.length > 0
        ? [
            {
              moves: threeDMoves,
              sheetW: placedSheet.sheetW,
              sheetH: placedSheet.sheetH,
              thickness: placedSheet.thickness,
              margin,
              safeZ,
              toolDiameter: activeTool?.diameter ?? 6,
              screwHoles,
            },
          ]
        : [];
    return buildUnifiedWorkshopAudit({
      cabinets,
      settings: {
        ...settings,
        cncSimulation: {
          ...(settings.cncSimulation ?? {}),
          safeZ,
          origin,
          materialZZero,
          grooveDepth,
          tabCount,
          tabWidth,
          tabThickness,
          playbackSpeed,
          showToolEnvelope,
          showTabMarkers,
          exactStopG61,
        },
      },
      panels,
      sizeOverride,
      grain,
      rotation,
      skipNest,
      cutListOverrides,
      toolpathSafetyInputs,
    });
  }, [
    placedSheet,
    threeDMoves,
    margin,
    safeZ,
    activeTool?.diameter,
    screwHoles,
    cabinets,
    settings,
    origin,
    materialZZero,
    grooveDepth,
    tabCount,
    tabWidth,
    tabThickness,
    playbackSpeed,
    showToolEnvelope,
    showTabMarkers,
    exactStopG61,
    panels,
    sizeOverride,
    grain,
    rotation,
    skipNest,
    cutListOverrides,
  ]);

  const hasMachiningSafetyIssue = useMemo(
    () => auditReport.issues.some((i) => i.category === "machining"),
    [auditReport.issues],
  );
  const autoOpened3dForSafetyRef = useRef(false);
  useEffect(() => {
    if (hasMachiningSafetyIssue && !userChoseViewModeRef.current && !autoOpened3dForSafetyRef.current) {
      autoOpened3dForSafetyRef.current = true;
      setViewMode("3d");
      setBottomCollapsed(false);
    }
  }, [hasMachiningSafetyIssue]);

  const executeDownloadCurrent = () => {
    if (workflowMode === "nesting" && activePlacementAudit && !activePlacementAudit.isValid) {
      emitToast("Export blocked: fix all red parts outside margins or overlapping before downloading.", "err");
      return;
    }
    if (!validationReport.canExport || !activeProgram) return;
    const programText = activeProgram;
    if (!programText) return;
    const payload = isSyntecOutput ? toSyntecCrlf(programText) : programText;
    const fname =
      workflowMode === "point-to-point" && activePart
        ? `${`${activePart.cabName}-${activePart.name}-${postController}`.replace(/[^\w.-]+/g, "_")}${activeProgramExt}`
        : placedSheet
          ? formatCncSheetFilename(settings, placedSheet, postController, activeProgramExt)
          : `sheet_1_${postController}${activeProgramExt}`;
    setLastValidatedRevHash(exportRevisionHash);
    downloadRaw(fname, payload, "text/plain");
    if (workflowMode === "nesting" && activePlacementAudit?.hasTightMarginWarning) {
      emitToast(`Downloaded ${fname} — reduced back margin detected; verify clamps before cutting.`, "warn");
    } else {
      emitToast(`Downloaded ${fname}.`, "ok");
    }
  };

  const runWithMeasurementCheck = (label: string, action: () => void) => {
    const proceed = () => {
      if (auditReport.blocking > 0) {
        setPendingAuditAction(() => action);
        setAuditOpen(true);
        return;
      }
      action();
    };
    if (confirmedMeasurementSig === measurementSig) {
      proceed();
      return;
    }
    setPendingMeasureAction({ label, run: proceed });
    setMeasureCheckOpen(true);
  };

  const handleDownloadCurrent = () => {
    if (workflowMode === "nesting" && activePlacementAudit && !activePlacementAudit.isValid) {
      emitToast("Export blocked: fix all red parts outside margins or overlapping before downloading.", "err");
      return;
    }
    if (!validationReport.canExport || !activeProgram) return;
    const label =
      workflowMode === "point-to-point" && activePart
        ? `${activePart.cabName} · ${activePart.name}`
        : placedSheet
          ? formatCncSheetLabel(settings, placedSheet, placedSheet.index)
          : "Current NC sheet";
    runWithMeasurementCheck(label, () => executeDownloadCurrent());
  };

  const executeDownloadAllSheets = (allProjectGroups = false) => {
    if (!validationReport.canExport || !configuredProfile) return;
    const targetGroups = allProjectGroups ? groups : activeGroup ? [activeGroup] : [];
    if (!targetGroups.length) return;
    const effectiveOverrides: CncJobToolOverrides = jobToolOverrides;
    const files: { name: string; content: string }[] = [];
    const manifestRecords: SheetManufacturingRecord[] = [];
    const useQarnawiFolders = isQarnawiMethod(settings);
    const sheetsToExport = targetGroups.flatMap((grp) =>
      grp.sheets.filter((s) => includeCutSheets || !isSheetKeyCut(cutState, sheetKeyOf(grp.key, s.index))),
    );
    const matTotals = countSheetsByMaterial(sheetsToExport);
    const matCounters: Record<string, number> = { plywood: 0, back: 0, mdf: 0 };
    const usedNames = new Set<string>();
    const usedLeafByFolder = new Map<string, Set<string>>();
    const ext = cncProgramExtension(postController);
    for (const grp of targetGroups) {
      const grpClampAxis = grp.clampAxis ?? (settings.nestDirection === "Y" ? "Y" : "X");
      for (const s of grp.sheets) {
        const sk = sheetKeyOf(grp.key, s.index);
        if (!includeCutSheets && isSheetKeyCut(cutState, sk)) {
          continue;
        }
        const cand: Sheet = s;
        const sCutParams = resolveSheetCutParams(s, settings);
        const sPlacementAudit = auditSheetPlacementsDetailed(cand, {
          margin,
          clearance: sCutParams.gapMm,
          origin,
          clampAxis: grpClampAxis,
          bitDiameter: sCutParams.bitMm,
        });
        if (!sPlacementAudit.isValid) {
          const msg = `Batch export blocked on ${formatCncSheetLabel(settings, s, s.index)}: ${sPlacementAudit.totalConflicts} red part(s) outside margins or overlapping.`;
          setBatchExportMessage(msg);
          emitToast(msg, "err");
          return;
        }
        const sTooling = resolveJobTooling(profile, sCutParams.gapMm, cutBitMode, effectiveOverrides, {
          stockThicknessMm: s.thickness,
          material: s.material,
        });
        if (sTooling.missingRequiredTool || sTooling.incompatibleTools.length > 0) {
          const reason = sTooling.missingToolReason || sTooling.incompatibleTools[0];
          const msg = `Batch export blocked on ${formatCncSheetLabel(settings, s, s.index)}: ${reason}`;
          setBatchExportMessage(msg);
          emitToast(msg, "err");
          return;
        }
        if (sTooling.cutTool?.preserveExactRates) {
          const sSafety = evaluateFeedSafetyGate({
            tool: sTooling.cutTool,
            profile,
            stockThicknessMm: s.thickness,
            material: s.material,
          });
          if (!sSafety.canProductionExport) {
            const firstReason = (sSafety.status === "blocked" ? sSafety.blockers : sSafety.unverifiedReasons)[0] ?? "Complete 10-point safety verification.";
            const msg = `Batch export blocked on ${formatCncSheetLabel(settings, s, s.index)} (T${sTooling.cutTool.toolNumber} ${sSafety.status.toUpperCase()}): ${firstReason}`;
            setBatchExportMessage(msg);
            emitToast(msg, "err");
            return;
          }
        }
        const sBaseProfile = applyJobToolingToProfile(profile, sTooling);
        const sProfile = sBaseProfile
          ? {
              ...sBaseProfile,
              controller: postController,
              spindleSpeed: sTooling.cutTool?.preserveExactRates && sTooling.cutTool.spindleSpeed > 0
                ? sTooling.cutTool.spindleSpeed
                : spindleRpm,
              feedRate: resolveEffectiveToolFeed(sTooling.cutTool, sBaseProfile.feedRate),
              plungeRate: resolveEffectiveToolPlunge(sTooling.cutTool, sBaseProfile.plungeRate),
              ...(sBaseProfile.extensionDrillUnit
                ? {
                    extensionDrillUnit: {
                      ...sBaseProfile.extensionDrillUnit,
                      plungeRate: Math.max(MIN_CNC_PLUNGE_RATE, sBaseProfile.extensionDrillUnit.plungeRate || 0),
                    },
                  }
                : {}),
              tools: sBaseProfile.tools.map((t) => ({
                ...t,
                spindleSpeed:
                  t.preserveExactRates && t.spindleSpeed > 0
                    ? t.spindleSpeed
                    : t.kind === "router" || t.spindleSpeed <= 0
                      ? spindleRpm > 0
                        ? spindleRpm
                        : t.spindleSpeed
                      : t.spindleSpeed,
                ...(t.enabled && t.diameter > 0
                  ? {
                      feedRate: resolveEffectiveToolFeed(t, sBaseProfile.feedRate),
                      plungeRate: resolveEffectiveToolPlunge(t, sBaseProfile.plungeRate),
                    }
                  : {}),
              })),
            }
          : configuredProfile;
        const candBaseOrder = cncSheetPartOrder(cand, [], margin);
        const candPartOrderForClamp = partOrderBySheet[`${grp.key}::${s.index}`] ?? candBaseOrder;
        const candSheetKey = `${grp.key}::${s.index}`;
        const candManualHoles = settings.qarnawiManualClampHolesBySheet?.[candSheetKey];
        const candIsQarnawiPilot =
          isClampPilotCapableProfile(sProfile) &&
          (qarnawiBottomClampHolesEnabled || (Array.isArray(candManualHoles) && candManualHoles.length > 0));
        const candScrewHoles = candIsQarnawiPilot
          ? resolveSheetClampHoles(
              cand,
              sProfile,
              margin,
              candPartOrderForClamp,
              Math.max(5, sCutParams.gapMm),
              candManualHoles,
              { autoEnabled: qarnawiBottomClampHolesEnabled },
            )
          : screwHolesEnabled && screwHoleToolNumber > 0
            ? cncSheetClampHoleLocations(cand, margin, ATC_CLAMP_HOLE_DIAMETER, Math.max(5, sCutParams.gapMm), origin, grpClampAxis).map(([x, y]) => ({
                x,
                y,
                diameter: ATC_CLAMP_HOLE_DIAMETER,
                depth: screwHoleDepth,
                toolNumber: screwHoleToolNumber,
              }))
            : [];
        const candDefaultOrder = candIsQarnawiPilot
          ? candBaseOrder
          : cncSheetPartOrder(cand, candScrewHoles.map((h) => [h.x, h.y]), margin);
        const candPartOrder = partOrderBySheet[`${grp.key}::${s.index}`] ?? candDefaultOrder;
        const candDefaultStarts = sProfile ? cncSheetDefaultStartNodes(cand, sProfile, margin, candPartOrder, candScrewHoles) : {};
        const candStartNodes = Object.fromEntries(
          cand.placed.map((placed, idx) => [
            idx,
            startNodePreferences[`${grp.key}:${partStartPreferenceKey(placed.part)}`] ??
              startNodePreferences[`${grp.key}:similar:${partStartSimilarityPreferenceKey(placed.part)}`] ??
              candDefaultStarts[idx] ??
              0,
          ]),
        );
        const res = generateCncSheetProgram(
          cand,
          sProfile,
          { ...sheetSetup, stockWidth: cand.sheetW, stockHeight: cand.sheetH, stockThickness: cand.thickness },
          {
            ...sheetOptions,
            partOrder: candPartOrder,
            startNodesByPart: candStartNodes,
            screwHoles: candScrewHoles,
            requireClampHoles: candIsQarnawiPilot ? false : sheetOptions.requireClampHoles,
            screwHolePartClearance: Math.max(5, sCutParams.gapMm),
            toolNumber: postController === "artcam-atc" ? (sProfile.activeCutToolNumber || 4) : undefined,
            toolOverrides: effectiveOverrides,
          },
          grp.unplaced,
        );
        if (res.issues.length) {
          const msg = `Export blocked on ${formatCncSheetLabel(settings, s, s.index)}: ${res.issues[0]}`;
          setBatchExportMessage(msg);
          emitToast(msg, "err");
          return;
        }
        const bitTag = sTooling.cutTool?.diameter
          ? `BIT${Number(sTooling.cutTool.diameter.toFixed(1))}`
          : `BIT${sCutParams.bitMm}`;
        const rawBaseName = formatCncSheetFilename(settings, s, `${postController}_${bitTag}`, ext);
        let archivePath: string;
        if (useQarnawiFolders) {
          matCounters[s.material] = (matCounters[s.material] ?? 0) + 1;
          const candidate = buildQarnawiCncArchivePath(
            s.material,
            matCounters[s.material],
            matTotals[s.material] ?? 0,
            rawBaseName,
          );
          const slashIdx = candidate.lastIndexOf("/");
          const folderPath = slashIdx >= 0 ? candidate.slice(0, slashIdx) : "";
          const leaf = slashIdx >= 0 ? candidate.slice(slashIdx + 1) : candidate;
          let folderSet = usedLeafByFolder.get(folderPath);
          if (!folderSet) {
            folderSet = new Set<string>();
            usedLeafByFolder.set(folderPath, folderSet);
          }
          const uniqueLeaf = makeUniqueFilename(leaf, folderSet);
          archivePath = folderPath ? `${folderPath}/${uniqueLeaf}` : uniqueLeaf;
        } else {
          archivePath = makeUniqueFilename(rawBaseName, usedNames);
        }
        files.push({
          name: archivePath,
          content: isSyntecOutput ? toSyntecCrlf(res.program) : res.program,
        });
        manifestRecords.push({
          ...buildSheetManufacturingRecord({
            sheet: cand,
            controller: postController,
            profile: sProfile,
            resolvedTooling: sTooling,
            effectiveGapMm: sCutParams.gapMm,
            effectiveMarginMm: sCutParams.marginMm ?? margin,
            validationReport,
            revisionHash: computeCncRevisionHash({
              sheetIdx: cand.index,
              mat: cand.material,
              thk: cand.thickness,
              placed: cand.placed.map((p) => [p.x, p.y, p.w, p.h, effectiveRotDeg(p), p.mirrorX ? 1 : 0, p.mirrorY ? 1 : 0]),
              tool: sTooling.cutTool?.toolNumber ?? null,
              gap: sCutParams.gapMm,
              ctrl: postController,
            }),
          }),
          archivePath,
        });
      }
    }
    if (!files.length) return;
    setLastValidatedRevHash(exportRevisionHash);
    if (files.length === 1) {
      downloadRaw(files[0].name, files[0].content, "text/plain");
      setBatchExportMessage(`Downloaded ${files[0].name}.`);
      emitToast(`Downloaded ${files[0].name}.`, "ok");
      return;
    }
    files.push({
      name: "export-manifest.json",
      content: JSON.stringify(
        {
          projectName: project?.name ?? "Cabinet Project",
          exportedAtIso: new Date().toISOString(),
          controller: postController,
          machineProfile: profile?.name ?? null,
          sheetCount: manifestRecords.length,
          disclaimer:
            "Digital checks passed for configured parameters only. Verify physical clamps, tool reach, spindle RPM, and dry-run before production cutting.",
          sheets: manifestRecords,
        },
        null,
        2,
      ),
    });
    const zipBytes = createZipArchive(files, { allowSubdirs: useQarnawiFolders });
    const projectLabel = project?.name?.trim() || "Cabinet Project";
    const zipSuffix = allProjectGroups
      ? `all-sheets-${postController}`
      : `${activeGroup?.material ?? "sheet"}-${activeGroup?.thickness ?? 18}mm-${postController}`;
    const safeZip = sanitizeExportFilename(projectLabel, zipSuffix, "zip");
    downloadBlob(safeZip, new Blob([zipBytes as unknown as BlobPart], { type: "application/zip" }));
    setBatchExportMessage(
      `Exported ${manifestRecords.length} ready NC files + export-manifest.json into ${safeZip}${useQarnawiFolders ? " (organized by polybords / vanner back / MDF)" : ""}.`,
    );
    emitToast(
      `Exported ${manifestRecords.length} NC files${useQarnawiFolders ? " into material folders" : ""} in ${safeZip}.`,
      "ok",
    );
  };

  const handleDownloadAllSheets = (allProjectGroups = false) => {
    const zipBlock = allProjectGroups ? projectZipBlockedReason : materialZipBlockedReason;
    if (zipBlock) {
      setBatchExportMessage(zipBlock);
      emitToast(zipBlock, "err");
      return;
    }
    if (!validationReport.canExport || !configuredProfile) return;
    const targetLabel = allProjectGroups
      ? `All project NC files (${exportableProjectCount} ${includeCutSheets ? "sheets" : "uncut sheets"})`
      : `${activeGroup?.material ?? "Material"} NC ZIP (${exportableMaterialCount} ${includeCutSheets ? "sheets" : "uncut sheets"})`;
    runWithMeasurementCheck(targetLabel, () => executeDownloadAllSheets(allProjectGroups));
  };

  const handleCopyNc = async (): Promise<string | null> => {
    if (!activeProgram) return null;
    await navigator.clipboard.writeText(activeProgram);
    return "NC program copied to clipboard.";
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if (e.key === " ") {
        e.preventDefault();
        setPlaying((v) => !v);
      } else if (e.key === "[") {
        e.preventDefault();
        stepLine(-1);
      } else if (e.key === "]") {
        e.preventDefault();
        stepLine(1);
      } else if (e.key === "Escape") {
        if (toolModalOpen) {
          e.preventDefault();
          e.stopPropagation();
          setToolModalOpen(false);
        } else if (machineModalOpen) {
          e.preventDefault();
          e.stopPropagation();
          setMachineModalOpen(false);
        } else if (cncFullscreen) {
          e.preventDefault();
          e.stopPropagation();
          setCncFullscreen(false);
        } else if (arrangeSequenceActive) {
          e.preventDefault();
          e.stopPropagation();
          setArrangeSequenceActive(false);
          setArrangePickedOrder([]);
        } else if (selectedSpareKeys.size > 0) {
          e.preventDefault();
          e.stopPropagation();
          setSelectedSpareKeys(new Set());
        } else if (selection || focusBoard !== null) {
          e.preventDefault();
          e.stopPropagation();
          setSelection(null);
          setFocusBoard(null);
        }
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedOperation?.sourceOrigin === "manual") {
          e.preventDefault();
          handleDeleteCustomOperation(selectedOperation.partKey, selectedOperation.id);
        } else if (setManualSheetPlacements && workflowMode === "nesting" && selectedSpareKeys.size > 0) {
          e.preventDefault();
          handleDeleteSelectedSpareKicks();
        } else if (
          setManualSheetPlacements &&
          workflowMode === "nesting" &&
          focusBoard !== null &&
          placedSheet?.placed[focusBoard] &&
          isSpareToeKickPart(placedSheet.placed[focusBoard].part)
        ) {
          e.preventDefault();
          handleDeleteSpareKick(focusBoard);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo, stepLine, selectedOperation, toolModalOpen, machineModalOpen, cncFullscreen, arrangeSequenceActive, selectedSpareKeys, handleDeleteSelectedSpareKicks, selection, focusBoard, setManualSheetPlacements, workflowMode, placedSheet, handleDeleteSpareKick]);

  // Drag resize handlers for Left & Right Sidebars (persisted in layoutPrefs)
  const startResize = (side: "left" | "right", startX: number) => {
    const initial = side === "left" ? leftWidth : rightWidth;
    let latest = initial;
    const onMove = (ev: MouseEvent) => {
      const delta = ev.clientX - startX;
      if (side === "left") {
        latest = Math.max(240, Math.min(520, initial + delta));
        setLeftWidth(latest);
      } else {
        latest = Math.max(290, Math.min(560, initial - delta));
        setRightWidth(latest);
      }
    };
    const onUp = () => {
      if (side === "left") updateLayoutPref({ leftWidth: latest });
      else updateLayoutPref({ rightWidth: latest });
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const selectPrimaryStep = useCallback((nextStep: CncPrimaryStepId) => {
    setStep(nextStep);
    setToolsMenuOpen(false);
    if (nextStep === "setup" || nextStep === "export") {
      setRightOpen(true);
    } else if (nextStep === "simulate") {
      setViewMode((cur) => (cur === "gcode" ? "2d" : cur));
    }
  }, [setRightOpen]);

  const handleJumpToIssue = (issue: CncValidationIssue) => {
    const target = mapValidationStepToPrimary(issue.stepTarget);
    setStep(target);
    setRightOpen(true);
    if (issue.affectedOperationId && issue.affectedPartKey) {
      setSelection({ kind: "operation", partKey: issue.affectedPartKey, operationId: issue.affectedOperationId });
      setPtpPartKey(issue.affectedPartKey);
    } else if (issue.affectedPartKey) {
      setSelection({ kind: "part", partKey: issue.affectedPartKey });
      setPtpPartKey(issue.affectedPartKey);
    }
    if (target === "simulate") setViewMode("2d");
  };

  if (!machinableParts.length) {
    const hasCutOnly = allCanonicalParts.length > 0;
    return (
      <div className="cad-pane flex flex-1 min-h-0 items-center justify-center p-6">
        <Empty
          title={hasCutOnly ? "All parts are marked cut" : "No project parts to machine"}
          sub={
            hasCutOnly
              ? "0 parts left to nest or machine. Restore any part from Cut List → Cut Parts to return it here."
              : "Create cabinets or add panels in Design / Room before configuring CNC operations and toolpaths."
          }
          icon={<Cpu size={28} />}
        />
      </div>
    );
  }

  const stepErrors = (s: CncPrimaryStepId) =>
    validationReport.errors.some((e) => mapValidationStepToPrimary(e.stepTarget) === s);
  const stepWarnings = (s: CncPrimaryStepId) =>
    validationReport.warnings.some((w) => mapValidationStepToPrimary(w.stepTarget) === s);
  const ptpCandidates = partsForNesting.length ? partsForNesting : machinableParts;
  const ptpIdx = activePtpPart ? Math.max(0, ptpCandidates.findIndex((p) => partCanonicalKey(p) === partCanonicalKey(activePtpPart))) : 0;
  const immersiveSimActive = fullBoard;
  const hasCutInfo =
    workflowMode === "nesting" &&
    (cutState.frozenSheets.length > 0 || cutState.stagedCutKeys.length > 0 || liveCutDiff.warnings.length > 0);

  return (
    <div
      className={
        cncFullscreen
          ? "cad-pane fixed inset-0 z-[135] flex flex-col overflow-hidden bg-[#f5f1ea] dark:bg-[#171512]"
          : "cad-pane relative flex flex-1 min-h-0 flex-col lg:overflow-hidden bg-[#f5f1ea] dark:bg-[#171512] anim-rise"
      }
      role={cncFullscreen ? "dialog" : undefined}
      aria-modal={cncFullscreen ? true : undefined}
      aria-label={cncFullscreen ? "Fullscreen CNC Output Workspace" : undefined}
    >
      {/* Floating exit button when Full Board focus mode is active */}
      {fullBoard && !cncFullscreen && (
        <div className="fixed right-4 top-16 z-40 flex items-center gap-1.5 rounded-md border border-slate-300/90 dark:border-white/[0.18] bg-white/95 dark:bg-[#1a1714]/95 px-2.5 py-1 shadow-lg backdrop-blur-sm">
          <button
            type="button"
            onClick={toggleFullBoard}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-ink-100 hover:text-sky-700 dark:hover:text-sky-300 whitespace-nowrap"
            title="Restore CNC toolbars and panels (F)"
          >
            <Minimize2 size={12} /> Show Bars (F)
          </button>
        </div>
      )}
      {/* Studio Command Header */}
      {!immersiveSimActive && (
      <div className="shrink-0 border-b border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-[#1a1714] px-3 py-2 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left: Workflow Mode + Undo/Redo */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="inline-flex rounded-[5px] border border-stone-200 dark:border-white/[0.1] bg-stone-100/90 dark:bg-black/25 p-0.5 text-[10.5px]">
              {(["nesting", "point-to-point"] as const).map((wm) => (
                <button
                  key={wm}
                  type="button"
                  onClick={() => updateCncState((p) => ({ ...p, workflowMode: wm }))}
                  className={`rounded-[3px] px-2.5 py-0.5 font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    workflowMode === wm
                      ? "bg-sky-600 text-white shadow-xs dark:bg-sky-400 dark:text-stone-950"
                      : "text-ink-300 hover:text-ink-100"
                  }`}
                >
                  {wm === "nesting" ? "Nesting" : "PTP"}
                </button>
              ))}
            </div>
            <div className="h-4 w-px bg-stone-200 dark:bg-white/[0.08]" aria-hidden />
            <Btn size="sm" variant="ghost" onClick={handleUndo} disabled={!undoStack.length} title="Undo (Ctrl+Z)"><Undo2 size={12} /></Btn>
            <Btn size="sm" variant="ghost" onClick={handleRedo} disabled={!redoStack.length} title="Redo (Ctrl+Y)"><Redo2 size={12} /></Btn>
          </div>

          {/* Center: Clean 4-Step Workflow Bar */}
          <nav className="inline-flex items-center rounded-[5px] border border-stone-200 dark:border-white/[0.09] bg-stone-50/90 dark:bg-black/20 p-0.5 gap-0.5 min-w-0 overflow-x-auto" aria-label="CNC 4-Step Workflow">
            {CNC_PRIMARY_STEPS.map((s) => {
              const active = step === s.id;
              const hasErr = stepErrors(s.id);
              const hasWarn = !hasErr && stepWarnings(s.id);
              const stepOrder = s.num;
              const currentNum = step === "setup" ? 1 : step === "simulate" ? 2 : step === "sheets" ? 3 : 4;
              const completed = stepOrder < currentNum && !hasErr;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => selectPrimaryStep(s.id)}
                  title={s.description}
                  className={`inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? "bg-white dark:bg-[#2a251f] text-sky-700 dark:text-sky-300 shadow-xs ring-1 ring-sky-500/35 dark:ring-sky-400/35"
                      : hasErr
                        ? "text-red-700 dark:text-red-300 hover:bg-red-500/10"
                        : "text-ink-400 hover:text-ink-100 hover:bg-stone-200/50 dark:hover:bg-white/[0.05]"
                  }`}
                >
                  <span>{s.shortLabel}</span>
                  {hasErr ? (
                    <AlertCircle size={12} className="text-red-500 shrink-0" />
                  ) : hasWarn ? (
                    <AlertTriangle size={12} className="text-amber-500 shrink-0" />
                  ) : completed ? (
                    <Check size={12} className="text-teal-500 shrink-0" />
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Right: Tidy Tools menu, Status, Export & Drawer Toggles */}
          <div className="flex flex-wrap items-center gap-1 shrink-0">
            {workflowMode === "nesting" && isNestOutOfDate && (
              <span
                className="inline-flex items-center gap-1 rounded-[4px] border border-amber-400/50 bg-amber-500/10 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-700 dark:text-amber-300 whitespace-nowrap shrink-0"
                title="Parts or nesting settings changed since this layout was saved"
              >
                <AlertTriangle size={11} /> Out of date
              </span>
            )}
            <div className="relative" ref={toolsMenuRef}>
              <Btn
                size="sm"
                className="whitespace-nowrap shrink-0"
                onClick={() => setToolsMenuOpen((v) => !v)}
                aria-expanded={toolsMenuOpen}
                title="Machine setup, ATC tools, presets, standards & sheet actions"
              >
                <Wrench size={12} /> Tools <ChevronDown size={11} />
              </Btn>
              {toolsMenuOpen && (
                <div className="absolute right-0 mt-1 w-60 rounded-md border border-stone-300 dark:border-white/[0.14] bg-white dark:bg-[#1e1b18] p-1.5 shadow-xl z-50 space-y-1">
                  {projectGroups.length > 0 && (
                    <div className="px-1.5 pb-1.5 border-b border-stone-200 dark:border-white/[0.08]">
                      <label className="block text-[10px] font-semibold text-ink-400 mb-1">
                        Project group
                      </label>
                      <select
                        className="inp !py-1 !px-2 text-[11px]"
                        aria-label="Filter CNC parts by project group"
                        value={groupFilter}
                        onChange={(e) => setGroupFilter(e.target.value)}
                      >
                        <option value="all">All groups</option>
                        {projectGroups.map((g) => (
                          <option key={g.id} value={g.id}>{g.name}</option>
                        ))}
                        <option value="__ungrouped__">Ungrouped</option>
                      </select>
                    </div>
                  )}
                  <button type="button" onClick={() => { setToolsMenuOpen(false); setMachineModalOpen(true); }} className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left text-[11.5px] text-ink-200 hover:bg-stone-100 dark:hover:bg-white/[0.06]">
                    <Cpu size={12} className="text-sky-600 dark:text-sky-400 shrink-0" />
                    <span className="truncate">{profile?.name ?? "Machine profile"}</span>
                  </button>
                  <button type="button" onClick={() => { setToolsMenuOpen(false); setToolModalOpen(true); }} className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left text-[11.5px] text-ink-200 hover:bg-stone-100 dark:hover:bg-white/[0.06]">
                    <Wrench size={12} className="text-ink-400 shrink-0" />
                    <span>Tool Library ({profile?.tools.filter((t) => t.enabled).length ?? 0})</span>
                  </button>
                  <button type="button" onClick={() => { setToolsMenuOpen(false); setPresetsModalOpen(true); }} className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left text-[11.5px] text-ink-200 hover:bg-stone-100 dark:hover:bg-white/[0.06]">
                    <Gauge size={12} className="text-ink-400 shrink-0" />
                    <span>Speed &amp; Feed Presets</span>
                  </button>
                  <button type="button" onClick={() => { setToolsMenuOpen(false); setStandardsModalOpen(true); }} className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left text-[11.5px] text-ink-200 hover:bg-stone-100 dark:hover:bg-white/[0.06]">
                    <Ruler size={12} className="text-ink-400 shrink-0" />
                    <span>Shop Standards</span>
                  </button>
                  <button type="button" onClick={() => { setToolsMenuOpen(false); handleAutoSelectToolsForPart(); }} className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left text-[11.5px] text-ink-200 hover:bg-stone-100 dark:hover:bg-white/[0.06]">
                    <Wand2 size={12} className="text-ink-400 shrink-0" />
                    <span>Auto-select ATC Tools</span>
                  </button>
                  {workflowMode === "nesting" && (
                    <div className="pt-1 border-t border-stone-200 dark:border-white/[0.08] space-y-0.5">
                      {activeSheetKey && (
                        <button type="button" onClick={() => { setToolsMenuOpen(false); handleToggleSheetCut(activeSheetKey); }} className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left text-[11.5px] text-ink-200 hover:bg-stone-100 dark:hover:bg-white/[0.06]">
                          <Check size={12} className={activeSheetIsCut ? "text-emerald-500" : "text-ink-400"} />
                          <span>{activeSheetIsCut ? (activeSheetIsFrozen ? "Unmark Cut (Frozen)" : "Unmark Cut") : "Mark Active Sheet Cut"}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={nestProgress.running}
                        onClick={() => {
                          setToolsMenuOpen(false);
                          dragPreviewRef.current = null;
                          setDragPreview(null);
                          setRunId((r) => r + 1);
                        }}
                        className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left text-[11.5px] text-ink-200 hover:bg-stone-100 dark:hover:bg-white/[0.06] disabled:opacity-45"
                      >
                        <RotateCcw size={12} className={nestProgress.running ? "animate-spin" : "text-ink-400"} />
                        <span>{cutState.stagedCutKeys.length > 0 || cutState.frozenSheets.length > 0 ? "Re-nest Uncut Sheets" : "Re-nest Sheets"}</span>
                      </button>
                      {setManualSheetPlacements && placedSheet && (
                        <>
                          <button type="button" disabled={activeSheetIsFrozen} onClick={() => { setToolsMenuOpen(false); handleMirrorSheet("x"); }} className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left text-[11.5px] text-ink-200 hover:bg-stone-100 dark:hover:bg-white/[0.06] disabled:opacity-40">
                            <FlipHorizontal2 size={12} className="text-ink-400" />
                            <span>Mirror Sheet X</span>
                          </button>
                          <button type="button" disabled={activeSheetIsFrozen} onClick={() => { setToolsMenuOpen(false); handleMirrorSheet("y"); }} className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left text-[11.5px] text-ink-200 hover:bg-stone-100 dark:hover:bg-white/[0.06] disabled:opacity-40">
                            <FlipVertical2 size={12} className="text-ink-400" />
                            <span>Mirror Sheet Y</span>
                          </button>
                          {activeSheetHasMirroredParts && (
                            <button type="button" disabled={activeSheetIsFrozen} onClick={() => { setToolsMenuOpen(false); handleResetSheetMirror(); }} className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left text-[11.5px] text-ink-200 hover:bg-stone-100 dark:hover:bg-white/[0.06] disabled:opacity-40">
                              <RotateCcw size={12} className="text-ink-400" />
                              <span>Reset Sheet Mirror</span>
                            </button>
                          )}
                        </>
                      )}
                      {setManualSheetPlacements && removedSpareCount > 0 && (
                        <button type="button" onClick={() => { setToolsMenuOpen(false); handleRestoreSpareKicks(); }} className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left text-[11.5px] text-ink-200 hover:bg-stone-100 dark:hover:bg-white/[0.06]">
                          <RotateCcw size={12} className="text-ink-400" />
                          <span>Restore Kicks ({removedSpareCount})</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
            <Btn
              size="sm"
              variant={validationReport.errors.length > 0 ? "warn" : "default"}
              className="whitespace-nowrap shrink-0"
              onClick={() => setBottomCollapsed(false)}
              title="Run & inspect safety diagnostics"
            >
              <CheckCircle2 size={12} /> {validationReport.errors.length > 0 ? `Check (${validationReport.errors.length}E)` : "Valid"}
            </Btn>
            {(auditReport.blocking > 0 || auditReport.warnings > 0) && (
              <Btn
                size="sm"
                variant={auditReport.blocking > 0 ? "danger" : "warn"}
                className="whitespace-nowrap shrink-0"
                onClick={() => {
                  setPendingAuditAction(null);
                  setAuditOpen(true);
                }}
                title="Review sheet-specific CNC safety audit findings"
              >
                <ShieldAlert size={12} /> {auditReport.label}
              </Btn>
            )}
            <Btn
              size="sm"
              variant="ok"
              className="whitespace-nowrap shrink-0"
              disabled={!validationReport.canExport || !activeProgram}
              onClick={() => {
                if (!acknowledged || !rpmVerified) {
                  selectPrimaryStep("export");
                  setBatchExportMessage("Confirm safety sign-off in 4. Export to download your NC file.");
                  return;
                }
                handleDownloadCurrent();
              }}
              title={
                !validationReport.canExport || !activeProgram
                  ? "Resolve validation errors to enable CNC export"
                  : !acknowledged || !rpmVerified
                    ? "Open 4. Export sign-off to download NC file"
                    : "Export NC Program"
              }
            >
              <Download size={12} /> Export {activeProgramExt}
            </Btn>
            {step !== "sheets" && (
            <div className="inline-flex items-center gap-0.5 rounded-[5px] border border-stone-200 dark:border-white/[0.1] bg-stone-100/80 dark:bg-black/25 p-0.5">
              {workflowMode === "nesting" && (
                <button
                  type="button"
                  onClick={() => setShowSimParams((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[10.5px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                    showSimParams
                      ? "bg-white dark:bg-[#23201b] text-sky-700 dark:text-sky-300 shadow-xs"
                      : "text-ink-300 hover:text-ink-100"
                  }`}
                  title="Show or hide top material & cutting parameters bar (T)"
                >
                  <SlidersHorizontal size={11} /> Top
                </button>
              )}
              <button
                type="button"
                onClick={() => setLeftOpen((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[10.5px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  leftOpen
                    ? "bg-white dark:bg-[#23201b] text-sky-700 dark:text-sky-300 shadow-xs"
                    : "text-ink-300 hover:text-ink-100"
                }`}
                title="Show or hide left Parts & Sheets drawer ([)"
              >
                {leftOpen ? <PanelLeftClose size={11} /> : <PanelLeftOpen size={11} />} Left
              </button>
              <button
                type="button"
                onClick={() => setRightOpen((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[10.5px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  rightOpen
                    ? "bg-white dark:bg-[#23201b] text-sky-700 dark:text-sky-300 shadow-xs"
                    : "text-ink-300 hover:text-ink-100"
                }`}
                title="Show or hide right Inspector drawer (])"
              >
                {rightOpen ? <PanelRightClose size={11} /> : <PanelRightOpen size={11} />} Right
              </button>
              <button
                type="button"
                onClick={() => setBottomCollapsed((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[10.5px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  !bottomCollapsed
                    ? "bg-white dark:bg-[#23201b] text-sky-700 dark:text-sky-300 shadow-xs"
                    : "text-ink-300 hover:text-ink-100"
                }`}
                title="Show or hide bottom diagnostics & NC console (B)"
              >
                {bottomCollapsed ? <PanelBottomOpen size={11} /> : <PanelBottomClose size={11} />} Bottom
              </button>
              {hasCutInfo && (
                <button
                  type="button"
                  onClick={() => updateLayoutPref({ cutBannerExpanded: !cutBannerExpanded })}
                  className={`inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[10.5px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                    cutBannerExpanded
                      ? "bg-white dark:bg-[#23201b] text-amber-800 dark:text-amber-300 shadow-xs"
                      : "text-ink-300 hover:text-ink-100"
                  }`}
                  title="Expand or collapse cut-sheet banner & per-cabinet summary (C)"
                >
                  {cutBannerExpanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />} Cut
                </button>
              )}
              <button
                type="button"
                onClick={toggleFullBoard}
                className="inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[10.5px] font-medium text-ink-300 hover:text-ink-100 whitespace-nowrap shrink-0 transition-colors"
                title="Full Board focus mode — hides all bars (F)"
              >
                <Maximize2 size={11} /> Full
              </button>
            </div>
            )}
          </div>
        </div>
        {/* Material Selector (always visible) & Cutting Parameters Ribbon (toggleable with Top / T) */}
        {workflowMode === "nesting" && (
          <div className="border-t border-stone-200/70 dark:border-white/[0.06] pt-1.5 space-y-1.5 text-[10.5px]">
            {/* Row 1: Material Output Tabs + Sheet Stock Presets (always visible) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <div className="inline-flex items-center rounded-[5px] border border-stone-200 dark:border-white/[0.09] bg-stone-50 dark:bg-black/20 p-0.5 gap-0.5">
                  {([
                    { mat: "plywood" as const, label: "Plywood", thk: settings.bodyThk },
                    { mat: "mdf" as const, label: "MDF", thk: settings.mdfThk },
                    { mat: "back" as const, label: "Veneer", thk: settings.backThk },
                  ]).map((item) => {
                    const matching = groups.filter((g) => g.material === item.mat);
                    const sheetCount = matching.reduce(
                      (sum, g) => sum + g.sheets.filter((s) => includeCutSheets || !isSheetKeyCut(cutState, sheetKeyOf(g.key, s.index))).length,
                      0,
                    );
                    const partTotal = matching.reduce(
                      (sum, g) =>
                        sum +
                        g.sheets
                          .filter((s) => includeCutSheets || !isSheetKeyCut(cutState, sheetKeyOf(g.key, s.index)))
                          .reduce((ps, s) => ps + s.placed.length, 0),
                      0,
                    );
                    const isActive = activeGroup?.material === item.mat;
                    return (
                      <button
                        key={item.mat}
                        type="button"
                        disabled={!matching.length}
                        onClick={() => handleJumpToMaterial(item.mat)}
                        className={`inline-flex items-center gap-1.5 rounded-[3px] px-2.5 py-0.5 font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          isActive
                            ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-stone-950 shadow-xs"
                            : matching.length
                              ? "text-ink-200 hover:bg-stone-200/60 dark:hover:bg-white/[0.06]"
                              : "text-ink-500 opacity-45 cursor-not-allowed"
                        }`}
                      >
                        <span>{item.label}</span>
                        <span className={`font-mono text-[9.5px] tabular-nums ${isActive ? "text-sky-50/90 dark:text-stone-900/75" : "text-ink-400"}`}>
                          {item.thk}mm · {sheetCount}sh ({partTotal}p)
                        </span>
                      </button>
                    );
                  })}
                </div>
                <span
                  className="font-mono text-[10px] tabular-nums text-ink-400 whitespace-nowrap shrink-0"
                  title="Total sheets across all cuttable materials"
                >
                  Total {totalProjectSheets} sheets
                  {manualOverrideCount > 0 && (
                    <span className="text-emerald-700 dark:text-emerald-300 font-medium" title="Manual sheet layout positions synced from Sheet Nesting">
                      {" "}· {manualOverrideCount} manual sync
                    </span>
                  )}
                </span>
              </div>

              {activeGroup && (activeGroup.material === "plywood" || activeGroup.material === "mdf" || activeGroup.material === "back") && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] text-ink-400 whitespace-nowrap">Stock</span>
                  <div className="inline-flex items-center rounded-[5px] border border-stone-200 dark:border-white/[0.09] bg-stone-50 dark:bg-black/20 p-0.5 gap-0.5">
                    {(activeGroup.material === "mdf"
                      ? [
                          { w: 1220, h: 3050, label: "1220×3050" },
                          { w: 1220, h: 2440, label: "1220×2440" },
                          { w: 1200, h: 2400, label: "1200×2400" },
                        ]
                      : [
                          { w: 1220, h: 2440, label: "1220×2440" },
                          { w: 1200, h: 2400, label: "1200×2400" },
                        ]
                    ).map((preset) => {
                      const activeMat = activeGroup.material as "plywood" | "mdf" | "back";
                      const curW = activeSheet?.sheetW ?? (settings.materialSheets?.[activeMat]?.w ?? 1220);
                      const curH = activeSheet?.sheetH ?? (activeMat === "mdf" && (settings.mdfSheet === "1220x3050" || settings.mdfSheet === "3050x1220") ? 3050 : settings.materialSheets?.[activeMat]?.h ?? 2440);
                      const isPresetActive = Math.abs(curW - preset.w) < 1 && Math.abs(curH - preset.h) < 1;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => handleApplyMaterialSheetPreset(activeMat, preset.w, preset.h)}
                          className={`rounded-[3px] px-2 py-0.5 font-mono text-[9.5px] tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                            isPresetActive
                              ? "bg-white dark:bg-[#2a251f] text-sky-700 dark:text-sky-300 font-semibold shadow-xs ring-1 ring-sky-500/30"
                              : "text-ink-400 hover:text-ink-100"
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Row 2: Inline Cutting Parameters Strip + Auto 4mm/T6 & Per-Op Bit Selection (toggleable with Top / T) */}
            {showSimParams && (
            <div className="flex flex-col gap-1 pt-0.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  {profile && (() => {
                    const activeCutTool = resolvedTooling.cutTool ?? profile.tools.find((t) => t.toolNumber === profile.activeCutToolNumber);
                    const curStepDown = activeCutTool?.maxStepDown ?? profile.maxStepDown ?? 10;
                    const curFeed = activeCutTool?.feedRate ?? profile.feedRate ?? 0;
                    const curMinFeed = minFeedRateForTool(activeCutTool);
                    const stockThk = activeSheet?.thickness ?? settings.bodyThk;
                    const passDepths = computeEqualStepDownDepths(stockThk, curStepDown);
                    const passSize = passDepths.length > 0 ? passDepths[0] : stockThk;
                    const routerSlots = profile.tools.filter((t) => t.kind === "router" && t.enabled && t.diameter > 0 && t.toolShape !== "ball-nose");
                    const holeSlots = profile.tools.filter((t) => (t.kind === "router" || t.kind === "drill") && t.enabled && t.diameter > 0 && t.toolShape !== "ball-nose");
                    return (
                      <>
                        {/* Cut-Bit Mode Toggle */}
                        <div className="inline-flex items-center rounded-[4px] border border-stone-200 dark:border-white/[0.08] bg-stone-50 dark:bg-black/25 p-0.5 text-[10px]" role="group" aria-label="Cut bit mode" title="Auto (4/6mm) nests both bits and picks the fewest sheets (6mm on a tie)">
                          {([
                            { id: "auto-from-gap", label: "Auto (4/6mm)" },
                            { id: "force-4mm", label: "4mm" },
                            { id: "force-6mm", label: "T6 (6mm)" },
                            { id: "manual", label: "Custom" },
                          ] as const).map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                if (m.id === "force-4mm" || m.id === "force-6mm" || m.id === "auto-from-gap") {
                                  const nextResolved = resolveJobTooling(profile, settings.partClearance, m.id, {
                                    ...jobToolOverrides,
                                    cutToolNumber: undefined,
                                  });
                                  const nextDia = nextResolved.cutTool?.diameter ?? settings.bitDiameter;
                                  const nextMargin = nextDia > 0 ? Math.max(settings.sheetMargin, safeMarginForCutBit(nextDia)) : settings.sheetMargin;
                                  const nextGap = nextDia > 0 && settings.partClearance + 1e-4 < nextDia ? gapForCutBit(nextDia) : settings.partClearance;
                                  const needsRenest = nextMargin !== settings.sheetMargin || nextGap !== settings.partClearance;
                                  setAcknowledged(false);
                                  setSettings({
                                    ...settings,
                                    bitDiameter: nextDia,
                                    partClearance: nextGap,
                                    sheetMargin: nextMargin,
                                    cncSimulation: {
                                      ...settings.cncSimulation,
                                      cutBitMode: m.id,
                                      cutToolNumber: undefined,
                                    },
                                  });
                                  if (needsRenest) setRunId((r) => r + 1);
                                } else {
                                  patchCncToolSim({ cutBitMode: "manual" });
                                }
                              }}
                              className={`px-1.5 py-0.5 rounded-[3px] whitespace-nowrap transition-colors ${
                                cutBitMode === m.id
                                  ? "bg-sky-600 text-white font-semibold"
                                  : "text-ink-400 hover:text-ink-100"
                              }`}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>

                        <label className="inline-flex items-center gap-1 text-[10px] text-ink-400">
                          <span className="whitespace-nowrap">Outer cut</span>
                          <select
                            className="inp !w-auto !py-0.5 !px-1.5 !pr-5 font-mono text-[10px]"
                            value={resolvedTooling.cutTool?.toolNumber ?? profile.activeCutToolNumber}
                            onChange={(e) => handleQuickMainToolChange(Number(e.target.value))}
                            aria-label="Outer Cut ATC Tool"
                          >
                            {routerSlots.map((t) => (
                              <option key={t.toolNumber} value={t.toolNumber}>
                                T{t.toolNumber} · Ø{t.diameter}mm
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="inline-flex items-center gap-1 text-[10px] text-ink-400" title={`Auto rules: ≤6mm → 4mm (T${resolvedTooling.holeTool?.toolNumber ?? 2}), >6–12mm incl. Ø8mm MDF bores → 6mm (T${resolvedTooling.linearGrooveTool?.toolNumber ?? 6}), Ø35mm hinge cup → T${resolvedTooling.hingeTool?.toolNumber ?? 15}`}>
                          <span className="whitespace-nowrap">Holes</span>
                          <select
                            className="inp !w-auto !py-0.5 !px-1.5 !pr-5 font-mono text-[10px]"
                            value={settings.cncSimulation.holeToolNumber ?? ""}
                            onChange={(e) => {
                              const v = e.target.value ? Number(e.target.value) : undefined;
                              patchCncToolSim({ holeToolNumber: v });
                            }}
                            aria-label="Holes ATC Tool"
                          >
                            <option value="">
                              Auto (4/6/T{resolvedTooling.hingeTool?.toolNumber ?? 15})
                            </option>
                            {holeSlots.map((t) => (
                              <option key={t.toolNumber} value={t.toolNumber}>
                                T{t.toolNumber} · Ø{t.diameter}mm ({t.kind})
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="inline-flex items-center gap-1 text-[10px] text-ink-400" title="Auto rules: grooves ≤6mm → 4mm, grooves >6mm → 6mm">
                          <span className="whitespace-nowrap">Groove</span>
                          <select
                            className="inp !w-auto !py-0.5 !px-1.5 !pr-5 font-mono text-[10px]"
                            value={settings.cncSimulation.drawerGrooveToolNumber ?? ""}
                            onChange={(e) => {
                              const v = e.target.value ? Number(e.target.value) : undefined;
                              patchCncToolSim({ drawerGrooveToolNumber: v });
                            }}
                            aria-label="Drawer Groove ATC Tool"
                          >
                            <option value="">
                              Auto (4mm≤6 · 6mm&gt;6)
                            </option>
                            {routerSlots.map((t) => (
                              <option key={t.toolNumber} value={t.toolNumber}>
                                T{t.toolNumber} · Ø{t.diameter}mm
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="inline-flex items-center gap-1 text-[10px] text-ink-400" title="Auto rules: linear side slots & >6mm back grooves → 6mm (T6); back grooves ≤6mm → 4mm">
                          <span className="whitespace-nowrap">Linear</span>
                          <select
                            className="inp !w-auto !py-0.5 !px-1.5 !pr-5 font-mono text-[10px]"
                            value={settings.cncSimulation.linearGrooveToolNumber ?? ""}
                            onChange={(e) => {
                              const v = e.target.value ? Number(e.target.value) : undefined;
                              patchCncToolSim({ linearGrooveToolNumber: v });
                            }}
                            aria-label="Linear & Back Groove ATC Tool"
                          >
                            <option value="">
                              Auto (T{resolvedTooling.linearGrooveTool?.toolNumber ?? 6} · Ø{resolvedTooling.linearGrooveTool?.diameter ?? 6}mm)
                            </option>
                            {routerSlots.map((t) => (
                              <option key={t.toolNumber} value={t.toolNumber}>
                                T{t.toolNumber} · Ø{t.diameter}mm
                              </option>
                            ))}
                          </select>
                        </label>
                        <label
                          className="inline-flex items-center gap-1.5 text-[10px] text-ink-300 cursor-pointer select-none px-1.5 py-0.5 rounded border border-ink-700/60 bg-surface-2/60 hover:border-cyan-500/40"
                          title="When cutting a sheet with a 6mm bit, parts with shortest side ≤ 120mm automatically switch to the 4mm flat router. Holes and grooves run first, then outer profiles follow arrange-number order (e.g., 6 → 4 → 6). The gap between parts must always exceed the largest bit diameter (> 6mm on 6mm sheets, > 4mm on 4mm sheets)."
                        >
                          <input
                            type="checkbox"
                            className="accent-cyan-500 h-3 w-3"
                            checked={settings.cncSimulation.use4mmForSmallPartsOn6mmSheet !== false}
                            onChange={(e) =>
                              patchCncToolSim({ use4mmForSmallPartsOn6mmSheet: e.target.checked })
                            }
                            aria-label="Cut parts ≤ 120 mm with 4 mm on 6 mm sheets"
                          />
                          <span className="whitespace-nowrap">≤120mm → 4mm</span>
                        </label>
                        {activeSheet && activeSheet.placed.length >= 2 && (() => {
                          const minGapMm = measureSheetMinPartGapMm(activeSheet.placed);
                          const cutDiaMm = resolvedTooling.cutTool?.diameter ?? activeSheetCutParams.bitMm;
                          if (minGapMm === null) return null;
                          const gapSafe = minGapMm >= cutDiaMm - 0.001;
                          return (
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded border whitespace-nowrap ${
                                gapSafe
                                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                                  : "border-rose-500/60 bg-rose-500/15 text-rose-300 font-semibold"
                              }`}
                              title={
                                gapSafe
                                  ? `Minimum gap between parts (${minGapMm.toFixed(2)}mm) meets or exceeds Ø${cutDiaMm}mm bit diameter.`
                                  : `UNSAFE: Minimum gap (${minGapMm.toFixed(2)}mm) must be at least Ø${cutDiaMm}mm bit diameter so no neighbor part is cut shorter.`
                              }
                            >
                              Gap {minGapMm.toFixed(2)}mm {gapSafe ? "≥" : "<"} Ø{cutDiaMm}mm
                            </span>
                          );
                        })()}
                        {(settings.cncSimulation.holeToolNumber != null ||
                          settings.cncSimulation.drawerGrooveToolNumber != null ||
                          settings.cncSimulation.linearGrooveToolNumber != null ||
                          settings.cncSimulation.cutToolNumber != null) && (
                          <button
                            type="button"
                            onClick={() =>
                              patchCncToolSim({
                                holeToolNumber: undefined,
                                drawerGrooveToolNumber: undefined,
                                linearGrooveToolNumber: undefined,
                                cutToolNumber: undefined,
                                cutBitMode: "auto-from-gap",
                              })
                            }
                            className="px-1.5 py-0.5 rounded-[3px] text-[10px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 whitespace-nowrap"
                            title="Clear manual overrides and restore automatic 4mm / 6mm / T15 (35mm) rules"
                          >
                            Reset Auto
                          </button>
                        )}

                        <span className="hidden sm:inline h-3.5 w-px bg-stone-200 dark:bg-white/[0.08]" aria-hidden />
                        <label className="inline-flex items-center gap-1 text-[10px] text-ink-400" title="Auto-set to Bit Ø + 0.01mm when cut bit changes">
                          <span className="whitespace-nowrap">Gap</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            className="inp !w-[54px] !py-0.5 !px-1.5 font-mono text-[10px] tabular-nums text-right"
                            value={settings.partClearance}
                            onChange={(e) => {
                              const v = Math.max(0, Number(e.target.value) || 0);
                              setSettings({ ...settings, partClearance: v });
                            }}
                          />
                        </label>
                        <label className="inline-flex items-center gap-1 text-[10px] text-ink-400" title={`Equal Z passes: ${stockThk}mm ÷ ${passDepths.length} = ${passSize.toFixed(2)}mm each`}>
                          <span className="whitespace-nowrap">Step</span>
                          <input
                            type="number"
                            step="0.5"
                            min="0.5"
                            className="inp !w-[48px] !py-0.5 !px-1.5 font-mono text-[10px] tabular-nums text-right"
                            value={curStepDown}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (Number.isFinite(v) && v > 0) handleQuickActiveToolPatch({ maxStepDown: v });
                            }}
                          />
                          <span className="font-mono text-[9.5px] tabular-nums text-sky-700 dark:text-sky-300 whitespace-nowrap">
                            {passDepths.length}×{passSize.toFixed(2)}
                          </span>
                        </label>
                        <label className="inline-flex items-center gap-1 text-[10px] text-ink-400" title="Groove area-clearance depth">
                          <span className="whitespace-nowrap">Groove</span>
                          <input
                            type="number"
                            step="0.5"
                            min="0.5"
                            className="inp !w-[44px] !py-0.5 !px-1.5 font-mono text-[10px] tabular-nums text-right"
                            value={grooveDepth}
                            onChange={(e) => setGrooveDepth(Math.max(0.1, Number(e.target.value) || 0.1))}
                          />
                        </label>
                        <label className="inline-flex items-center gap-1 text-[10px] text-ink-400" title="Safe rapid retract height">
                          <span className="whitespace-nowrap">SafeZ</span>
                          <input
                            type="number"
                            step="1"
                            min="1"
                            className="inp !w-[44px] !py-0.5 !px-1.5 font-mono text-[10px] tabular-nums text-right"
                            value={safeZ}
                            onChange={(e) => setSafeZ(Math.max(1, Number(e.target.value) || 1))}
                          />
                        </label>
                        <label className="inline-flex items-center gap-1 text-[10px] text-ink-400" title={`Cutting feed rate (mm/min, minimum ${curMinFeed})`}>
                          <span className="whitespace-nowrap">Feed</span>
                          <input
                            type="number"
                            step="100"
                            min={curMinFeed}
                            className="inp !w-[58px] !py-0.5 !px-1.5 font-mono text-[10px] tabular-nums text-right"
                            value={Math.max(curMinFeed, curFeed)}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (Number.isFinite(v) && v >= curMinFeed) handleQuickActiveToolPatch({ feedRate: v });
                            }}
                            onBlur={(e) => {
                              const v = Number(e.target.value);
                              if (!Number.isFinite(v) || v < curMinFeed) handleQuickActiveToolPatch({ feedRate: curMinFeed });
                            }}
                          />
                        </label>
                        <label className="inline-flex items-center gap-1 text-[10px] text-ink-400" title={`Plunge rate (mm/min, minimum ${MIN_CNC_PLUNGE_RATE})`}>
                          <span className="whitespace-nowrap">Plunge</span>
                          <input
                            type="number"
                            step="100"
                            min={MIN_CNC_PLUNGE_RATE}
                            className="inp !w-[54px] !py-0.5 !px-1.5 font-mono text-[10px] tabular-nums text-right"
                            value={Math.max(MIN_CNC_PLUNGE_RATE, activeCutTool?.plungeRate ?? profile.plungeRate ?? MIN_CNC_PLUNGE_RATE)}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (Number.isFinite(v) && v >= MIN_CNC_PLUNGE_RATE) handleQuickActiveToolPatch({ plungeRate: v });
                            }}
                            onBlur={(e) => {
                              const v = Number(e.target.value);
                              if (!Number.isFinite(v) || v < MIN_CNC_PLUNGE_RATE) handleQuickActiveToolPatch({ plungeRate: MIN_CNC_PLUNGE_RATE });
                            }}
                          />
                        </label>

                        {/* Live ATC Sequence Strip */}
                        {phaseSummary.phases.length > 0 && (
                          <span
                            className="inline-flex items-center gap-1 rounded-[4px] border border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-400/[0.08] px-2 py-0.5 font-mono text-[9.5px] text-emerald-800 dark:text-emerald-200 whitespace-nowrap"
                            title="Strict machining order: 1. Holes → 2. Drawer Grooves → 3. Linear / Back Grooves → 4. Cut Parts"
                          >
                            {phaseSummary.phases.map((ph, idx) => (
                              <span key={`${ph.toolNumber}-${idx}`} className="inline-flex items-center gap-1">
                                {idx > 0 && <span className="text-ink-400">→</span>}
                                {ph.stages.length > 0 && (
                                  <span className="font-sans text-[9.5px] opacity-85">{ph.stages.join(" → ")}</span>
                                )}
                                <strong className="font-semibold">(T{ph.toolNumber}</strong>
                                <span className="opacity-75">Ø{ph.diameterMm})</span>
                              </span>
                            ))}
                            <span className="ml-1 opacity-75">
                              ({phaseSummary.toolChanges} {phaseSummary.toolChanges === 1 ? "change" : "changes"})
                            </span>
                          </span>
                        )}
                      </>
                    );
                  })()}
                </div>
                <span
                  className="font-mono text-[10px] tabular-nums text-ink-400 whitespace-nowrap shrink-0"
                  title="Bottom Z0 (table/spoilboard) is locked so the final through-cut always lands at Z0.0000"
                >
                  Z0 Datum <strong className="font-semibold text-sky-700 dark:text-sky-300">Bottom 0.0000</strong>
                </span>
              </div>

              {/* Inline Gap < Bit Warning with 1-click fixes */}
              {resolvedTooling.gapTooSmall && resolvedTooling.cutTool && (
                <div className="flex flex-wrap items-center gap-2 rounded-[4px] border border-amber-500/50 bg-amber-50 dark:bg-amber-400/10 px-2.5 py-1 text-[10.5px] text-amber-900 dark:text-amber-200">
                  <AlertTriangle size={12} className="shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>
                    Part gap ({activeSheetCutParams.gapMm.toFixed(2)} mm) is smaller than {resolvedTooling.cutTool.name} (Ø{resolvedTooling.cutTool.diameter} mm).
                  </span>
                  <button
                    type="button"
                    className="rounded-[3px] border border-amber-600/40 bg-white/80 dark:bg-black/30 px-1.5 py-0.5 font-semibold hover:bg-white"
                    onClick={() => {
                      const targetBit = resolvedTooling.cutTool!.diameter;
                      const fixed = gapForCutBit(targetBit);
                      if (placedSheet && setManualSheetPlacements && !activeSheetIsFrozen) {
                        const lockedSet = new Set<number>();
                        placedSheet.placed.forEach((p, idx) => {
                          if (isCncPlacementLocked(cncState.lockedPlacements, partCanonicalKey(p.part), p.instanceKey)) {
                            lockedSet.add(idx);
                          }
                        });
                        const res = autoSpaceSheetPlacements(placedSheet, {
                          baseMargin: margin,
                          clearance: fixed,
                          bitDiameter: targetBit,
                          origin,
                          clampAxis,
                          lockedIndices: lockedSet,
                          enforceSheetBounds: true,
                        });
                        pushUndo();
                        setSettings({ ...settings, bitDiameter: targetBit, partClearance: fixed });
                        const manualPatch: ManualSheetPlacementMap = {};
                        for (const idx of res.movedIndices) {
                          const p = res.placed[idx];
                          if (!p?.instanceKey) continue;
                          manualPatch[p.instanceKey] = {
                            sheetIndex: placedSheet.index,
                            x: roundMm2(p.x),
                            y: roundMm2(p.y),
                            rotated: p.rotated,
                            rotDeg: effectiveRotDeg(p),
                            ...(p.mirrorX ? { mirrorX: true } : {}),
                            ...(p.mirrorY ? { mirrorY: true } : {}),
                          };
                        }
                        if (Object.keys(manualPatch).length > 0) {
                          setManualSheetPlacements((prev) => ({ ...prev, ...manualPatch }));
                        }
                        const measuredAfter = measureSheetMinPartGapMm(res.placed);
                        const achieved = res.allClear && (measuredAfter === null || measuredAfter >= targetBit - 0.001);
                        if (achieved) {
                          emitToast(
                            `Sheet auto-spaced to ${fixed.toFixed(2)}mm (${res.movedCount} part${res.movedCount === 1 ? "" : "s"} adjusted).`,
                            "ok",
                          );
                        } else {
                          emitToast(
                            `Gap target set to ${fixed.toFixed(2)}mm, but ${res.stillCollidingCount + res.stillOutOfBoundsCount} part${res.stillCollidingCount + res.stillOutOfBoundsCount === 1 ? "" : "s"} still too tight — try Re-nest or Switch to 4mm.`,
                            "warn",
                          );
                        }
                        return;
                      }
                      setSettings({ ...settings, bitDiameter: targetBit, partClearance: fixed });
                      emitToast(`Part gap updated to ${fixed}mm.`, "ok");
                    }}
                  >
                    Set gap to {gapForCutBit(resolvedTooling.cutTool.diameter)}mm
                  </button>
                  <button
                    type="button"
                    className="rounded-[3px] border border-amber-600/40 bg-white/80 dark:bg-black/30 px-1.5 py-0.5 font-semibold hover:bg-white"
                    onClick={() => patchCncToolSim({ cutBitMode: "force-4mm", cutToolNumber: undefined })}
                  >
                    Switch to 4mm
                  </button>
                </div>
              )}

              {/* Inline Sheet-Edge Overhang Quick-Fix Banner */}
              {hasSheetEdgeOverhang && resolvedTooling.cutTool && (() => {
                const safeMargin = Math.max(settings.sheetMargin, safeMarginForCutBit(resolvedTooling.cutTool!.diameter));
                return (
                  <div className="flex flex-wrap items-center gap-2 rounded-[4px] border border-red-500/45 bg-red-50 dark:bg-red-500/10 px-2.5 py-1 text-[10.5px] text-red-900 dark:text-red-200">
                    <AlertTriangle size={12} className="shrink-0 text-red-600 dark:text-red-400" />
                    <span>
                      A profile cut overhangs the raw sheet edge with {resolvedTooling.cutTool!.name} (Ø{resolvedTooling.cutTool!.diameter} mm).
                    </span>
                    <button
                      type="button"
                      className="rounded-[3px] border border-red-600/40 bg-white/80 dark:bg-black/30 px-1.5 py-0.5 font-semibold hover:bg-white"
                      onClick={() => {
                        setSettings({ ...settings, sheetMargin: safeMargin });
                        setRunId((r) => r + 1);
                        emitToast(`Re-nesting with ${safeMargin}mm safe sheet margin.`, "ok");
                      }}
                    >
                      Re-nest with safe margin ({safeMargin}mm)
                    </button>
                    <button
                      type="button"
                      className="rounded-[3px] border border-red-600/40 bg-white/80 dark:bg-black/30 px-1.5 py-0.5 font-semibold hover:bg-white"
                      onClick={() => patchCncToolSim({ cutBitMode: "force-4mm", cutToolNumber: undefined })}
                    >
                      Switch to 4mm
                    </button>
                  </div>
                );
              })()}
            </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* Nesting Status / Error Banner */}
      {(nestError || nestProgress.running) && workflowMode === "nesting" && (
        <div className={`shrink-0 border-b px-3 py-1 text-[11px] ${nestError ? "border-red-500/35 bg-red-50 text-red-800 dark:bg-red-500/10 dark:text-red-200" : "border-sky-500/30 bg-sky-50 text-sky-800 dark:bg-sky-500/10 dark:text-sky-200"}`}>
          {nestError ?? `${nestProgress.phase} · ${nestProgress.done}/${nestProgress.total || "…"} material groups`}
        </div>
      )}

      {/* Collapsible Cut-Sheet Banner & Per-Cabinet Status Summary */}
      {!fullBoard && hasCutInfo && (
        <div className="shrink-0 border-b border-amber-500/35 bg-amber-50/75 dark:bg-amber-500/[0.08]">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1 text-[11px] text-amber-950 dark:text-amber-100">
            <button
              type="button"
              onClick={() => updateLayoutPref({ cutBannerExpanded: !cutBannerExpanded })}
              className="flex flex-wrap items-center gap-2 min-w-0 text-left hover:underline"
              title="Show or hide full cut-sheet details (C)"
            >
              {cutBannerExpanded ? <ChevronUp size={12} className="shrink-0" /> : <ChevronDown size={12} className="shrink-0" />}
              <AlertTriangle size={12} className="shrink-0 text-amber-600 dark:text-amber-400" />
              <span className="font-medium truncate">
                {cutState.frozenSheets.length} frozen · {cutState.stagedCutKeys.length} staged
                {liveCutDiff.warnings.length > 0 ? ` · ${liveCutDiff.warnings.length} cut warning(s)` : ""}
              </span>
              <span className="text-[10.5px] text-ink-400 hidden sm:inline">
                {cutBannerExpanded ? "Hide details" : "Show details"}
              </span>
            </button>
            {(pendingCutChanges || liveCutDiff.warnings.length > 0) && (
              <Btn
                size="sm"
                variant="warn"
                disabled={nestProgress.running}
                onClick={() => {
                  dragPreviewRef.current = null;
                  setDragPreview(null);
                  setRunId((r) => r + 1);
                }}
              >
                <RotateCcw size={11} /> Re-nest Uncut Parts
              </Btn>
            )}
          </div>
          {cutBannerExpanded && (
            <div className="border-t border-amber-500/25 bg-slate-50/80 dark:bg-[#09101a] px-3 py-2 space-y-2">
              {(pendingCutChanges || liveCutDiff.warnings.length > 0) && (
                <div className="text-[11px] text-amber-950 dark:text-amber-100">
                  {pendingCutChanges
                    ? `${cutState.stagedCutKeys.length} sheet(s) marked Cut — finish picking cut boards, then click Re-nest Uncut Parts.`
                    : ""}
                  {liveCutDiff.warnings.length > 0
                    ? ` ${liveCutDiff.warnings.length} cut part warning(s): ${liveCutDiff.warnings
                        .slice(0, 3)
                        .map((w) => `${w.cabName} ${w.partName} (${w.oldSize}${w.newSize ? `→${w.newSize}` : ""}) on ${w.sheetLabel}`)
                        .join(" · ")}`
                    : ""}
                </div>
              )}
              <CutStatusSummaryPanel
                summaries={cutStatusSummaries}
                frozenSheetCount={cutState.frozenSheets.length}
                stagedCutCount={cutState.stagedCutKeys.length}
                defaultOpen={liveCutDiff.warnings.length > 0}
              />
            </div>
          )}
        </div>
      )}

      {/* DEDICATED SHEETS ARRANGEMENT VIEW (step === "sheets", next to Export) */}
      {step === "sheets" ? (
        <CncSheetsView
          groups={groups}
          activeGroup={activeGroup}
          activeSheetIndex={activeSheetIndex}
          placedSheet={placedSheet}
          cabinets={cabinets}
          settings={settings}
          cutState={cutState}
          includeCutSheets={includeCutSheets}
          onChangeIncludeCutSheets={setIncludeCutSheets}
          onJumpToMaterial={handleJumpToMaterial}
          onSelectSheet={(gk, idx) => {
            setGroupKey(gk);
            setSheetIndex(idx);
          }}
          placementConflictsBySheetKey={placementConflictsBySheetKey}
          onOpenSimulate={(gk, idx) => {
            if (gk != null) setGroupKey(gk);
            if (idx != null) setSheetIndex(idx);
            setStep("simulate");
          }}
          onToggleSheetCut={handleToggleSheetCut}
          onRenest={() => {
            dragPreviewRef.current = null;
            setDragPreview(null);
            setRunId((r) => r + 1);
          }}
          nestingRunning={nestProgress.running}
          isNestOutOfDate={isNestOutOfDate}
          pendingCutChanges={pendingCutChanges}
          removedSpareCount={removedSpareCount}
          onRestoreSpareKicks={setManualSheetPlacements ? handleRestoreSpareKicks : undefined}
          partOrder={partOrder}
          focusBoard={focusBoard}
          onFocusBoard={setFocusBoard}
          lockedPlacements={cncState.lockedPlacements ?? {}}
          onToggleLockPart={handleToggleLockPart}
          onMovePartOrder={(idx, delta) => {
            if (!placedSheet || !sheetOrderKey) return;
            pushUndo();
            setPartOrderBySheet((all) => {
              const cur = all[sheetOrderKey] ?? defaultPartOrder;
              const pos = cur.indexOf(idx);
              const tgt = pos + delta;
              if (pos < 0 || tgt < 0 || tgt >= cur.length) return all;
              const next = [...cur];
              [next[pos], next[tgt]] = [next[tgt], next[pos]];
              return { ...all, [sheetOrderKey]: next };
            });
          }}
          onRestoreNestOrder={handleResetPartOrder}
          onRestoreNestLayout={handleRestoreNestLayout}
          onReNestUnlocked={handleReNestUnlocked}
          onMirrorSheet={setManualSheetPlacements ? handleMirrorSheet : undefined}
          onResetSheetMirror={setManualSheetPlacements ? handleResetSheetMirror : undefined}
          onTransformPlacedPart={setManualSheetPlacements ? handleTransformPlacedPart : undefined}
          onResetPartTransform={setManualSheetPlacements ? handleResetPartTransform : undefined}
          onStartArrangeOnBed={() => {
            if (!arrangeSequenceActive) handleToggleArrangeSequence();
            setStep("simulate");
          }}
          arrangeSequenceActive={arrangeSequenceActive}
          isSheetFrozen={activeSheetIsFrozen}
          hasMirroredParts={activeSheetHasMirroredParts}
        />
      ) : (
      /* MAIN 3-COLUMN WORKSPACE: LEFT TREE | CENTER VIEWPORT | RIGHT INSPECTOR */
      <div className="flex flex-1 min-h-0 flex-col lg:flex-row lg:overflow-hidden">
        {!leftOpen && (
          <button
            type="button"
            onClick={() => setLeftOpen(true)}
            className="hidden lg:flex w-7 shrink-0 flex-col items-center justify-center gap-2 border-r border-stone-200/90 dark:border-white/[0.08] bg-[#f8f5ef] dark:bg-[#1a1714] text-[10px] font-medium tracking-wide text-ink-400 hover:bg-sky-500/[0.08] hover:text-sky-700 dark:hover:text-sky-300 transition-colors"
            title="Expand Parts & Sheets Tree"
            aria-label="Expand Parts & Sheets Tree"
          >
            <PanelLeftOpen size={12} />
            <span className="[writing-mode:vertical-rl] rotate-180 whitespace-nowrap">Parts &amp; Sheets</span>
          </button>
        )}
        {leftOpen && (
          <>
            <div
              style={{ "--cnc-left-w": `${leftWidth}px` } as React.CSSProperties}
              className="w-full max-h-[280px] lg:max-h-none lg:w-[var(--cnc-left-w)] shrink-0 flex flex-col min-h-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/[0.08]"
            >
              <CncLeftTreePanel
                mode={workflowMode}
                hideCabinets={step === "simulate"}
                cabinets={cabinets}
                parts={parts}
                selectedPartKeys={selectedPartKeys}
                onTogglePartSelected={handleTogglePartSelected}
                onSetAllPartsSelected={handleSetAllPartsSelected}
                onToggleCabinetParts={handleToggleCabinetParts}
                groups={groups}
                activeGroup={activeGroup}
                activeSheetIndex={activeSheetIndex}
                onSelectSheet={(gk, idx) => {
                  setGroupKey(gk);
                  setSheetIndex(idx);
                }}
                operationsByPart={operationsByPart}
                activePartKey={activePartKey}
                selection={selection}
                onSelectTarget={(tgt) => {
                  setSelection(tgt);
                  if (tgt?.kind === "part" || tgt?.kind === "operation") {
                    setPtpPartKey(tgt.partKey);
                    if (placedSheet && workflowMode === "nesting") {
                      const foundIdx = placedSheet.placed.findIndex((p) => partCanonicalKey(p.part) === tgt.partKey);
                      if (foundIdx >= 0) setFocusBoard(foundIdx);
                    }
                  }
                }}
                onToggleOperationEnabled={(_partKey, opId, enabled) => handleUpdateOperation(opId, { enabled })}
                onAddCustomOperation={(pk, type) => createCustomOperation(pk, type)}
                visiblePaths={visiblePaths}
                lockedPlacements={cncState.lockedPlacements ?? {}}
                onJumpToToolpath={(tpId) => {
                  const idx = visiblePaths.findIndex((p) => p.id === tpId);
                  if (idx >= 0) jumpToOperation(idx);
                }}
                onRecalculateNest={() => setRunId((r) => r + 1)}
                nestingRunning={nestProgress.running}
                settings={settings}
                programName={
                  workflowMode === "point-to-point" && activePart
                    ? `${activePart.cabName}-${activePart.name}`
                    : placedSheet
                      ? formatCncSheetFilename(settings, placedSheet, postController, "")
                      : "Sheet_1"
                }
                programLineCount={activeProgram ? activeProgram.split("\n").length : 0}
                programExtension={activeProgramExt}
                estimatedSeconds={estimatedCutSeconds}
                validationReport={validationReport}
                atcPlan={atcPlan}
                onOpenExportTab={() => {
                  setStep("export");
                  setRightOpen(true);
                }}
                onOpenNcView={() => {
                  setCompareK4Requested(true);
                  setViewMode("gcode");
                }}
                cutSheetState={cutState}
                onToggleSheetCut={handleToggleSheetCut}
                projectName={project?.name}
                profile={profile}
                placementConflictsBySheetKey={placementConflictsBySheetKey}
              />
            </div>
            <div
              className="hidden lg:block w-1 shrink-0 cursor-col-resize bg-transparent hover:bg-sky-500/40 transition-colors"
              onMouseDown={(e) => startResize("left", e.clientX)}
              title="Drag to resize project tree"
            />
          </>
        )}

        {/* CENTER VIEWPORT */}
        <CncViewportCanvas
          mode={workflowMode}
          viewMode={viewMode}
          onChangeViewMode={handleChangeViewMode}
          isDark={isDark}
          profile={profile}
          machineHomeX={machineHomeX}
          machineHomeY={machineHomeY}
          placedSheet={placedSheet}
          allSheets={activeGroup?.sheets ?? []}
          activeSheetIndex={activeSheetIndex}
          activeSheetLabel={activeSheetLabel}
          onSheetIndexChange={setSheetIndex}
          margin={margin}
          origin={origin}
          safeZ={safeZ}
          focusBoard={focusBoard}
          onFocusBoard={setFocusBoard}
          partOrder={partOrder}
          cutSequenceByPart={cutSequenceByPart}
          startNodesByPart={startNodesByPart}
          defaultStartNodes={defaultStartNodes}
          onResetPartStartNode={handleResetPartStartNode}
          arrangeSequenceActive={arrangeSequenceActive}
          arrangePickedOrder={arrangePickedOrder}
          onToggleArrangeSequence={handleToggleArrangeSequence}
          onArrangePickPart={handleArrangePickPart}
          onResetPartOrder={handleResetPartOrder}
          onSetPartStartNode={(pIdx, nIdx) => {
            if (!placedSheet) return;
            const placed = placedSheet.placed[pIdx];
            if (!placed) return;
            const updates: Record<string, number> = { [`${groupKey}:${partStartPreferenceKey(placed.part)}`]: nIdx };
            if (applyStartNodeToSimilar && activeGroup) {
              const simKey = partStartSimilarityPreferenceKey(placed.part);
              updates[`${groupKey}:similar:${simKey}`] = nIdx;
              for (const cs of activeGroup.sheets) {
                for (const c of cs.placed) {
                  if (partStartSimilarityPreferenceKey(c.part) === simKey) {
                    updates[`${groupKey}:${partStartPreferenceKey(c.part)}`] = nIdx;
                  }
                }
              }
            }
            setStartNodePreferences((cur) => ({ ...cur, ...updates }));
          }}
          onSetPartPlacement={handleSetPartPlacement}
          onBeginPartDrag={handleBeginPartDrag}
          onEndPartDrag={handleEndPartDrag}
          placementAudit={activePlacementAudit}
          projectPlacementConflicts={projectPlacementConflicts}
          snapEnabled={snapEnabled}
          onToggleSnap={() => setSnapEnabled((v) => !v)}
          autoPushEnabled={autoPushEnabled}
          onToggleAutoPush={() => setAutoPushEnabled((v) => !v)}
          freeDragEnabled={freeDragEnabled}
          onToggleFreeDrag={() => {
            setFreeDragEnabled((prev) => {
              const next = !prev;
              try { window.localStorage.setItem("cnc-free-drag", next ? "1" : "0"); } catch {}
              emitToast(
                next
                  ? "Free Drag ON — drag parts outside the sheet and rearrange freely."
                  : "Free Drag OFF — parts stay clamped inside safe sheet margins.",
                "ok",
              );
              return next;
            });
          }}
          focusRedNonce={focusRedNonce}
          onJumpToRed={handleJumpToRed}
          onPullInside={handlePullInside}
          onUndoPlacement={handleUndo}
          canUndoPlacement={undoStack.length > 0}
          lockedPlacements={cncState.lockedPlacements ?? {}}
          onToggleLockPart={handleToggleLockPart}
          onReNestUnlocked={handleReNestUnlocked}
          onDeleteSpareKick={setManualSheetPlacements ? handleDeleteSpareKick : undefined}
          selectedSpareKeys={selectedSpareKeys}
          onToggleSpareKickSelect={setManualSheetPlacements ? handleToggleSpareKickSelect : undefined}
          onDeleteSelectedSpareKicks={setManualSheetPlacements ? handleDeleteSelectedSpareKicks : undefined}
          onClearSpareSelection={handleClearSpareSelection}
          isSheetFrozen={activeSheetIsFrozen}
          hasMirroredParts={activeSheetHasMirroredParts}
          onMirrorSheet={setManualSheetPlacements ? handleMirrorSheet : undefined}
          onResetSheetMirror={setManualSheetPlacements ? handleResetSheetMirror : undefined}
          onTransformPart={setManualSheetPlacements ? handleTransformPlacedPart : undefined}
          screwHoles={screwHoles}
          clampEditEnabled={isQarnawiMode}
          editHolesMode={editHolesMode}
          onToggleEditHolesMode={() => {
            setEditHolesMode((v) => {
              const next = !v;
              if (!next) setClampAddMode(false);
              return next;
            });
          }}
          clampAddMode={clampAddMode}
          onToggleClampAddMode={() => {
            setClampAddMode((v) => {
              const next = !v;
              if (next) setEditHolesMode(true);
              return next;
            });
          }}
          onMoveClampHole={handleMoveClampHole}
          onAddClampHole={handleAddClampHole}
          onDeleteClampHole={handleDeleteClampHole}
          onResetClampHoles={handleResetClampHoles}
          hasManualClampHoles={hasManualClampHoles}
          slowLastPartCutEnabled={slowLastPartCutEnabled}
          onToggleSlowLastPartCutEnabled={() => {
            const next = !slowLastPartCutEnabled;
            setSettings({ ...settings, slowLastPartCutEnabled: next });
            emitToast(
              next
                ? "Last-part outer profile cut set to 1/3 XY feed (same bit, plunge unchanged)."
                : "Last-part outer profile cut restored to full XY feed.",
              "ok",
            );
          }}
          activePart={activePtpPart}
          activePartKey={activePtpPart ? partCanonicalKey(activePtpPart) : null}
          partOps={activePtpPart ? (operationsByPart.get(partCanonicalKey(activePtpPart)) ?? []) : []}
          ptpFace={ptpFace}
          onChangePtpFace={setPtpFace}
          onStepActivePart={(delta) => {
            const next = ptpCandidates[Math.max(0, Math.min(ptpCandidates.length - 1, ptpIdx + delta))];
            if (next) {
              const k = partCanonicalKey(next);
              setPtpPartKey(k);
              setSelection({ kind: "part", partKey: k });
            }
          }}
          ptpIndex={ptpIdx}
          ptpTotal={ptpCandidates.length}
          onAddOperationAtPoint={(pk, type, x, y) => createCustomOperation(pk, type, x, y)}
          onUpdateOperation={handleUpdateOperation}
          selection={selection}
          onSelectTarget={setSelection}
          paths={paths}
          visiblePaths={visiblePaths}
          simulationPaths={visiblePaths}
          toolNumbers={toolNumbers}
          toolFilter={toolFilter}
          onChangeToolFilter={setToolFilter}
          visibleKinds={visibleKinds}
          onToggleKind={(k) => setVisibleKinds((v) => ({ ...v, [k]: !v[k] }))}
          showToolEnvelope={showToolEnvelope}
          onToggleToolEnvelope={() => setShowToolEnvelope((v) => !v)}
          showTabMarkers={showTabMarkers}
          onToggleTabMarkers={() => setShowTabMarkers((v) => !v)}
          holdDownMode={holdDownMode}
          tabCount={tabCount}
          simMoves={simMoves}
          threeDMoves={threeDMoves}
          simTimeline={simTimeline}
          activeSimState={activeSimState}
          backplot={backplot}
          useSimBackplot={useSimBackplot}
          progress={progress}
          onChangeProgress={(pct) => {
            setPlaying(false);
            setHasSimulated(true);
            setProgress(pct);
          }}
          playing={playing}
          onTogglePlay={() => {
            if (progress >= 100) setProgress(0);
            setHasSimulated(true);
            setPlaying((v) => !v);
          }}
          onStopSimulation={() => {
            setPlaying(false);
            setProgress(0);
          }}
          playbackSpeed={playbackSpeed}
          onChangePlaybackSpeed={setPlaybackSpeed}
          onStepLine={stepLine}
          onJumpOperation={jumpToOperation}
          onJumpToCodeLine={jumpToCodeLine}
          program={activeProgram}
          programExtension={activeProgramExt}
          postController={postController}
          workOffset={workOffset}
          materialZZero={materialZZero}
          validationReport={validationReport}
          compareK4Default={compareK4Requested}
          estimatedCutSeconds={estimatedCutSeconds}
          estimateUnavailableReason={estimateUnavailableReason}
          activeOperation={activeOperation}
          activeOperationIdx={activeOperationIdx}
          activeLineNumber={activeLineNumber}
          activeTool={activeTool}
          activeToolZ={activeToolZ}
          toolPosition={toolPosition}
          activePassNumber={activePassNumber}
          activePassCount={activePassCount}
          totalCutLength={totalCutLength}
          totalPasses={totalPasses}
          placementMessage={placementMessage}
          immersiveSimLayout={false}
          isFullscreen={cncFullscreen}
          onToggleFullscreen={() => setCncFullscreen((v) => !v)}
          onValidateProgram={handleValidateProgram}
          validationBadgeStatus={validationBadgeStatus}
          previewTruthLabel={useSimBackplot ? "G-Code Verified" : "CAM Preview"}
          leftRailTop={
            <div className="space-y-1">
              <div className="text-[9.5px] font-semibold text-ink-400 px-0.5">Steps</div>
              <div className="flex flex-wrap lg:flex-col gap-1">
                {CNC_PRIMARY_STEPS.map((s) => {
                  const active = step === s.id;
                  const hasErr = stepErrors(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => selectPrimaryStep(s.id)}
                      className={`inline-flex items-center justify-between gap-1 rounded-[4px] px-2 py-1 text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
                        active
                          ? "bg-sky-600/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300 ring-1 ring-sky-500/35"
                          : hasErr
                            ? "border border-red-500/40 text-red-700 dark:text-red-300"
                            : "border border-stone-200 dark:border-white/[0.08] text-ink-300 hover:bg-stone-100 dark:hover:bg-white/[0.05]"
                      }`}
                    >
                      <span>{s.shortLabel}</span>
                      {hasErr && <AlertCircle size={11} className="text-red-500 shrink-0" />}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setShowSimParams(true)}
                className="w-full rounded-[4px] border border-stone-200 dark:border-white/[0.09] px-2 py-1 text-[10px] font-medium text-ink-300 hover:bg-stone-100 dark:hover:bg-white/[0.05] hover:text-ink-100 transition-colors"
                title="Show top header, sheet size presets & cutting parameters"
              >
                Show Top Bar
              </button>
            </div>
          }
          rightRailExtra={
            <div className="space-y-1.5">
              <div className="space-y-1">
                <div className="text-[9.5px] font-semibold text-ink-400 px-0.5">Materials</div>
                <div className="flex flex-wrap lg:flex-col gap-1">
                  {([
                    { mat: "plywood" as const, label: "Plywood" },
                    { mat: "mdf" as const, label: "MDF" },
                    { mat: "back" as const, label: "Veneer" },
                  ]).map((item) => {
                    const matching = groups.filter((g) => g.material === item.mat);
                    const sheetCount = matching.reduce((sum, g) => sum + g.sheets.length, 0);
                    const isActive = activeGroup?.material === item.mat;
                    return (
                      <button
                        key={item.mat}
                        type="button"
                        disabled={!matching.length}
                        onClick={() => handleJumpToMaterial(item.mat)}
                        className={`inline-flex items-center justify-between gap-1 rounded-[4px] px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                          isActive
                            ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-stone-950"
                            : matching.length
                              ? "border border-stone-200 dark:border-white/[0.08] text-ink-200 hover:bg-stone-100 dark:hover:bg-white/[0.05]"
                              : "border border-stone-200/50 dark:border-white/[0.04] text-ink-500 opacity-45 cursor-not-allowed"
                        }`}
                      >
                        <span>{item.label}</span>
                        <span className="font-mono text-[9px] tabular-nums opacity-80">{sheetCount}sh</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1 pt-0.5">
                <Btn size="sm" variant="ghost" className="justify-center !py-0.5 !px-1 text-[9.5px]" onClick={() => setLeftOpen(true)}>
                  Parts
                </Btn>
                <Btn size="sm" variant="ghost" className="justify-center !py-0.5 !px-1 text-[9.5px]" onClick={() => setRightOpen(true)}>
                  Inspector
                </Btn>
                <Btn size="sm" variant="ghost" className="justify-center !py-0.5 !px-1 text-[9.5px]" onClick={() => setMachineModalOpen(true)}>
                  Machine
                </Btn>
                <Btn size="sm" variant="ghost" className="justify-center !py-0.5 !px-1 text-[9.5px]" onClick={() => setToolModalOpen(true)}>
                  Tools
                </Btn>
              </div>
              {setManualSheetPlacements && removedSpareCount > 0 && (
                <Btn
                  size="sm"
                  variant="default"
                  className="w-full justify-center !py-0.5 text-[9.5px]"
                  onClick={handleRestoreSpareKicks}
                  title="Restore previously removed extra toe kicks"
                >
                  <RotateCcw size={10} /> Restore Kicks ({removedSpareCount})
                </Btn>
              )}
              <Btn
                size="sm"
                variant="ok"
                className="w-full justify-center !py-1 text-[10px]"
                disabled={!validationReport.canExport || !activeProgram}
                onClick={() => {
                  if (!acknowledged || !rpmVerified) {
                    selectPrimaryStep("export");
                    setBatchExportMessage("Confirm safety sign-off in 4. Export to download your NC file.");
                    return;
                  }
                  handleDownloadCurrent();
                }}
              >
                <Download size={11} /> Export {activeProgramExt}
              </Btn>
            </div>
          }
        />

        {!rightOpen && (
          <button
            type="button"
            onClick={() => setRightOpen(true)}
            className="hidden lg:flex w-7 shrink-0 flex-col items-center justify-center gap-2 border-l border-stone-200/90 dark:border-white/[0.08] bg-[#f8f5ef] dark:bg-[#1a1714] text-[10px] font-medium tracking-wide text-ink-400 hover:bg-sky-500/[0.08] hover:text-sky-700 dark:hover:text-sky-300 transition-colors"
            title="Expand Setup, Inspector & Export Drawer"
            aria-label="Expand Setup, Inspector & Export Drawer"
          >
            <PanelRightOpen size={12} />
            <span className="[writing-mode:vertical-rl] whitespace-nowrap">Setup &amp; Export</span>
          </button>
        )}
        {rightOpen && (
          <>
            <div
              className="hidden lg:block w-1 shrink-0 cursor-col-resize bg-transparent hover:bg-sky-500/40 transition-colors"
              onMouseDown={(e) => startResize("right", e.clientX)}
              title="Drag to resize inspector"
            />
            <div
              style={{ "--cnc-right-w": `${rightWidth}px` } as React.CSSProperties}
              className="w-full max-h-[420px] lg:max-h-none lg:w-[var(--cnc-right-w)] shrink-0 flex flex-col min-h-0 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-white/[0.08]"
            >
              <CncRightInspector
                step={step}
                mode={workflowMode}
                basicMode={basicMode}
                onToggleBasicMode={() => updateCncState((p) => ({ ...p, basicMode: !(p.basicMode ?? true) }))}
                selection={selection}
                cabinets={cabinets}
                profile={profile}
                settings={settings}
                onSelectPresetMachine={handleSelectPresetMachine}
                onOpenMachineModal={() => setMachineModalOpen(true)}
                onOpenToolLibrary={() => setToolModalOpen(true)}
                activePart={activePart}
                activePartKey={activePartKey}
                partOps={activePartOps}
                selectedOperation={selectedOperation}
                onUpdateOperation={handleUpdateOperation}
                onDeleteCustomOperation={handleDeleteCustomOperation}
                onAddCustomOperation={(pk, type) => createCustomOperation(pk, type)}
                onAutoSelectToolsForPart={(pk) => handleAutoSelectToolsForPart(pk)}
                onRegenerateOutdatedForPart={handleRegenerateOutdatedForPart}
                isPartLocked={Boolean(activePartKey && isCncPlacementLocked(cncState.lockedPlacements, activePartKey, activePlacedInstanceKey))}
                onToggleLockPart={handleToggleLockPart}
                lockedPlacements={cncState.lockedPlacements ?? {}}
                placedSheet={placedSheet}
                allSheets={activeGroup?.sheets ?? []}
                sheetLabel={activeSheetLabel}
                paths={paths}
                partOrder={partOrder}
                startNodesByPart={startNodesByPart}
                defaultStartNodes={defaultStartNodes}
                focusBoard={focusBoard}
                onFocusBoard={setFocusBoard}
                onResetPartStartNode={handleResetPartStartNode}
                arrangeSequenceActive={arrangeSequenceActive}
                onToggleArrangeSequence={handleToggleArrangeSequence}
                onMovePartOrder={(idx, delta) => {
                  if (!placedSheet || !sheetOrderKey) return;
                  pushUndo();
                  setPartOrderBySheet((all) => {
                    const cur = all[sheetOrderKey] ?? defaultPartOrder;
                    const pos = cur.indexOf(idx);
                    const tgt = pos + delta;
                    if (pos < 0 || tgt < 0 || tgt >= cur.length) return all;
                    const next = [...cur];
                    [next[pos], next[tgt]] = [next[tgt], next[pos]];
                    return { ...all, [sheetOrderKey]: next };
                  });
                }}
                onRestoreNestOrder={handleResetPartOrder}
                onRestoreNestLayout={handleRestoreNestLayout}
                onReNestUnlocked={handleReNestUnlocked}
                onSetPartPlacement={(idx, x, y) => {
                  pushUndo();
                  handleSetPartPlacement(idx, x, y, { skipSnap: true, commit: true });
                }}
                placementAudit={activePlacementAudit}
                materialZipBlockedReason={materialZipBlockedReason}
                projectZipBlockedReason={projectZipBlockedReason}
                onJumpToRed={handleJumpToRed}
                onPullInside={handlePullInside}
                onUndoPlacement={handleUndo}
                canUndoPlacement={undoStack.length > 0}
                isSheetFrozen={activeSheetIsFrozen}
                onMirrorSheet={setManualSheetPlacements ? handleMirrorSheet : undefined}
                onResetSheetMirror={setManualSheetPlacements ? handleResetSheetMirror : undefined}
                onTransformPlacedPart={setManualSheetPlacements ? handleTransformPlacedPart : undefined}
                onResetPartTransform={setManualSheetPlacements ? handleResetPartTransform : undefined}
                applyStartNodeToSimilar={applyStartNodeToSimilar}
                onToggleApplyStartNodeSimilar={setApplyStartNodeToSimilar}
                postController={postController}
                onChangePostController={setPostController}
                safeZ={safeZ}
                onChangeSafeZ={setSafeZ}
                spindleRpm={spindleRpm}
                onChangeSpindleRpm={setSpindleRpm}
                rpmVerified={rpmVerified}
                onChangeRpmVerified={setRpmVerified}
                grooveDepth={grooveDepth}
                onChangeGrooveDepth={setGrooveDepth}
                holdDownMode={holdDownMode}
                onChangeHoldDownMode={setHoldDownMode}
                onionSkinMm={onionSkinMm}
                onChangeOnionSkinMm={setOnionSkinMm}
                tabCount={tabCount}
                onChangeTabCount={setTabCount}
                tabWidth={tabWidth}
                onChangeTabWidth={setTabWidth}
                tabThickness={tabThickness}
                onChangeTabThickness={setTabThickness}
                origin={origin}
                onChangeOrigin={setOrigin}
                workOffset={workOffset}
                onChangeWorkOffset={setWorkOffset}
                materialZZero="bottom"
                parkMode={parkMode}
                onChangeParkMode={setParkMode}
                machineHomeX={machineHomeX}
                onChangeMachineHomeX={setMachineHomeX}
                machineHomeY={machineHomeY}
                onChangeMachineHomeY={setMachineHomeY}
                machineParkZ={machineParkZ}
                onChangeMachineParkZ={setMachineParkZ}
                rampEnabled={rampEnabled}
                onChangeRampEnabled={setRampEnabled}
                rampLengthMm={rampLengthMm}
                onChangeRampLengthMm={setRampLengthMm}
                useCannedDrill={useCannedDrill}
                onChangeUseCannedDrill={setUseCannedDrill}
                exactStopG61={exactStopG61}
                onChangeExactStopG61={(v) => {
                  setExactStopG61(v);
                  emitToast(`Exact stop G61 ${v ? "enabled (sharp 90° corners)" : "disabled"}.`, "ok");
                }}
                vacuumControl={vacuumControl}
                onChangeVacuumControl={setVacuumControl}
                optimizeRapids={optimizeRapids}
                onChangeOptimizeRapids={setOptimizeRapids}
                screwHolesEnabled={screwHolesEnabled}
                onChangeScrewHolesEnabled={setScrewHolesEnabled}
                clampDrillTools={clampDrillTools}
                screwHoleToolNumber={screwHoleToolNumber}
                onChangeScrewHoleToolNumber={setScrewHoleToolNumber}
                screwHoleDepth={screwHoleDepth}
                onChangeScrewHoleDepth={setScrewHoleDepth}
                screwDrillVerified={screwDrillVerified}
                onChangeScrewDrillVerified={setScrewDrillVerified}
                isQarnawiMode={isQarnawiMode}
                qarnawiBottomClampHolesEnabled={qarnawiBottomClampHolesEnabled}
                onChangeQarnawiBottomClampHolesEnabled={(v) => {
                  setSettings({ ...settings, qarnawiBottomClampHolesEnabled: v });
                  emitToast(
                    v
                      ? "Mohammad bottom clamp pilot holes enabled (Ø10mm marker · 2mm back / 5mm board · ≥5mm clear)."
                      : "Mohammad bottom clamp pilot holes disabled.",
                    "ok",
                  );
                }}
                qarnawiBottomClampStatus={qarnawiBottomClampStatus}
                slowLastPartCutEnabled={slowLastPartCutEnabled}
                onChangeSlowLastPartCutEnabled={(v) => {
                  setSettings({ ...settings, slowLastPartCutEnabled: v });
                  emitToast(
                    v
                      ? "Last-part outer profile cut set to 1/3 XY feed (same bit, plunge unchanged)."
                      : "Last-part outer profile cut restored to normal feed rate.",
                    "ok",
                  );
                }}
                slowLastPartStatus={
                  (() => {
                    const cutTool =
                      configuredProfile?.tools.find(
                        (t) => t.enabled && t.toolNumber === (configuredProfile.activeCutToolNumber || 4),
                      ) ?? activeTool;
                    if (!cutTool) return null;
                    const normal = Math.round(cutTool.feedRate);
                    const slowed = Math.max(1, Math.round(cutTool.feedRate / 3));
                    return `T${cutTool.toolNumber} · F${normal} → F${slowed} mm/min on last part · plunge unchanged`;
                  })()
                }
                onSaveTabSettings={() => {
                  setSettings({
                    ...settings,
                    cncSimulation: {
                      safeZ,
                      origin,
                      materialZZero,
                      grooveDepth,
                      tabCount,
                      tabWidth,
                      tabThickness,
                      playbackSpeed,
                      showToolEnvelope,
                      showTabMarkers,
                      controller: postController,
                      emitMetricG21: true,
                      workOffset,
                      rampEnabled,
                      rampLengthMm,
                      holdDownMode,
                      holdDownMigratedV2: true,
                      onionSkinMm,
                      useCannedDrill,
                      exactStopG61,
                      exactStopMigratedV1: true,
                      vacuumControl,
                      parkMode,
                      optimizeRapids,
                      viewMode: viewMode === "gcode" ? "2d" : viewMode,
                      machineHomeX,
                      machineHomeY,
                      machineParkZ,
                      shelfDrawerHoleToolChoice: settings.cncSimulation.shelfDrawerHoleToolChoice ?? "t5",
                      use4mmForSmallPartsOn6mmSheet: settings.cncSimulation.use4mmForSmallPartsOn6mmSheet !== false,
                    },
                  });
                  setBatchExportMessage("Saved CNC defaults.");
                  emitToast("Saved CNC defaults.", "ok");
                }}
                clampAxis={clampAxis}
                program={activeProgram}
                programExtension={activeProgramExt}
                validationReport={validationReport}
                acknowledged={acknowledged}
                setAcknowledged={setAcknowledged}
                batchAcknowledged={batchAcknowledged}
                setBatchAcknowledged={setBatchAcknowledged}
                onDownloadCurrent={handleDownloadCurrent}
                onDownloadAllSheets={() => handleDownloadAllSheets(false)}
                totalProjectSheets={totalProjectSheets}
                onDownloadAllProjectZip={() => handleDownloadAllSheets(true)}
                batchExportMessage={batchExportMessage}
                estimatedSeconds={estimatedCutSeconds}
                cutSheetCount={cutSheetCount}
                includeCutSheets={includeCutSheets}
                onChangeIncludeCutSheets={setIncludeCutSheets}
                exportableMaterialCount={exportableMaterialCount}
                exportableProjectCount={exportableProjectCount}
                resolvedTooling={resolvedTooling}
                onValidateProgram={handleValidateProgram}
                exportRevisionHash={exportRevisionHash}
                isExportStale={isExportStale}
                onCopyNc={handleCopyNc}
              />
            </div>
          </>
        )}
      </div>
      )}

      {/* RESIZABLE & COLLAPSIBLE BOTTOM DIAGNOSTICS / STATS / NC PANEL */}
      {!immersiveSimActive && (
      <CncBottomPanel
        report={validationReport}
        collapsed={bottomCollapsed}
        onToggleCollapsed={() => setBottomCollapsed((v) => !v)}
        heightPx={bottomHeight}
        onChangeHeightPx={setBottomHeight}
        onJumpToStep={(s) => selectPrimaryStep(s)}
        onJumpToIssue={handleJumpToIssue}
        mode={workflowMode}
        controller={postController}
        profile={profile}
        program={activeProgram}
        programExtension={activeProgramExt}
        activeLineNumber={activeLineNumber}
        estimatedSeconds={estimatedCutSeconds}
        totalCutLengthMm={totalCutLength}
        totalRapidLengthMm={totalRapidLengthMm}
        atcPlan={atcPlan}
        canExport={validationReport.canExport && acknowledged && rpmVerified}
        exportLabel={`Export ${activeProgramExt}`}
        onDownloadCurrent={handleDownloadCurrent}
        onOpenNcCompare={() => {
          setCompareK4Requested(true);
          setViewMode("gcode");
        }}
        onToggleMultiToolVerified={profile ? handleToggleMultiToolVerified : undefined}
        onConfirmSheetMeta={activeSheet ? handleConfirmSheetMeta : undefined}
        onRerunNesting={() => setRunId((r) => r + 1)}
        onPlaySimulation={handlePlaySimulation}
        onFixDrawerGrooves={setManualSheetPlacements && placedSheet ? handleFixDrawerGrooves : undefined}
      />
      )}

      {/* MACHINE MANAGER & TOOL LIBRARY MODALS */}
      <CncMachineModal
        open={machineModalOpen}
        onClose={() => setMachineModalOpen(false)}
        settings={settings}
        onUpdateSettings={setSettings}
        onOpenToolLibrary={() => {
          setMachineModalOpen(false);
          setToolModalOpen(true);
        }}
      />
      <CncToolLibraryModal
        open={toolModalOpen}
        onClose={() => setToolModalOpen(false)}
        profile={profile}
        settings={settings}
        onUpdateSettings={setSettings}
      />
      <ShopStandardsModal
        open={standardsModalOpen}
        onClose={() => setStandardsModalOpen(false)}
        settings={settings}
      />
      <CncSpeedPresetModal
        open={presetsModalOpen}
        onClose={() => setPresetsModalOpen(false)}
        activeRpm={profile?.spindleSpeed ?? 18000}
        activeFeed={Math.max(minFeedRateForTool(profile?.tools.find((t) => t.toolNumber === profile.activeCutToolNumber)), profile?.feedRate ?? 12000)}
        activePlunge={Math.max(MIN_CNC_PLUNGE_RATE, profile?.plungeRate ?? MIN_CNC_PLUNGE_RATE)}
        activeStepDown={profile?.maxStepDown ?? 9}
        onApply={(preset) => {
          if (!profile || !setSettings) return;
          const activeTool = profile.tools.find((t) => t.toolNumber === profile.activeCutToolNumber);
          const nextFeed = Math.max(minFeedRateForTool(activeTool), preset.feedRate);
          const nextPlunge = Math.max(MIN_CNC_PLUNGE_RATE, preset.plungeRate);
          const nextProfiles = (settings.machineProfiles ?? []).map((m) =>
            m.id === profile.id
              ? {
                  ...m,
                  customConfigured: true,
                  spindleSpeed: preset.spindleRpm,
                  spindleSpeedConfigured: true,
                  feedRate: nextFeed,
                  plungeRate: nextPlunge,
                  maxStepDown: preset.stepDownMm,
                }
              : m,
          );
          setSettings({ ...settings, machineProfiles: nextProfiles });
          emitToast(`Applied preset "${preset.name}" (${preset.spindleRpm} RPM · F${nextFeed} · Plunge F${nextPlunge}).`, "ok");
        }}
      />
      <WorkshopAuditModal
        open={auditOpen}
        onClose={() => {
          setAuditOpen(false);
          setPendingAuditAction(null);
        }}
        report={auditReport}
        onNavigate={(issue) => {
          setAuditOpen(false);
          setPendingAuditAction(null);
          if (issue.targetTab === "cnc") {
            setBottomCollapsed(false);
          } else {
            emitToast(`Inspect in ${issue.targetTab?.toUpperCase() || "design"} tab: ${issue.area}`, "warn");
          }
        }}
        onProceedExport={
          pendingAuditAction
            ? () => {
                const run = pendingAuditAction;
                setAuditOpen(false);
                setPendingAuditAction(null);
                run();
              }
            : undefined
        }
        exportLabel="Export NC Anyway"
      />
      <PreCncMeasurementModal
        open={measureCheckOpen}
        onClose={() => {
          setMeasureCheckOpen(false);
          setPendingMeasureAction(null);
        }}
        onConfirm={() => {
          setConfirmedMeasurementSig(measurementSig);
          const next = pendingMeasureAction?.run;
          setMeasureCheckOpen(false);
          setPendingMeasureAction(null);
          next?.();
        }}
        exportTargetLabel={pendingMeasureAction?.label ?? "CNC output"}
        cabinets={cabinets}
        panels={panels}
        summaries={cutStatusSummaries}
        settings={settings}
        includeCutSheets={includeCutSheets}
        exportableSheetCount={exportableProjectCount}
        cutSheetCount={cutSheetCount}
        hasPendingCutChanges={pendingCutChanges}
      />
    </div>
  );
}
