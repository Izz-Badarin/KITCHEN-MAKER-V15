import { memo, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowLeft, ArrowLeftRight, ArrowRight, ArrowUp, Check, ChevronDown, ChevronUp, CircleStop, Download, FileSpreadsheet, FlipHorizontal2, FlipVertical2, Info, Lock, Magnet, Maximize2, Minus, Move, Package, PackageOpen, PanelLeftClose, PanelLeftOpen, Play, Plus, Printer, Recycle, Redo2, RotateCcw, RotateCw, Search, SlidersHorizontal, StickyNote, TriangleAlert, Trash2, Undo2, X, ZoomIn, ZoomOut } from "lucide-react";
import type { Cabinet, ManualSheetPlacementMap, OffcutStockItem, PanelItem, PartMaterial, ProjectInfo, Settings } from "../types";
import { HOLE_COLOR, MATERIAL_LABEL } from "../types";
import { allProjectPartsMerged, partToggleId, type CutListOverrides, type GrainOverrides, type RotationOverrides, type SizeOverrides, type SkipNestOverrides } from "../lib/model";
import { gapForCutBit, partMatName, plyMaterialById, uid } from "../lib/defaults";
import { isQarnawiProfile, qarnawiClampPilotDepthForMaterial, resolveJobTooling } from "../lib/atcTools";
import {
  clampPilotDiameterForProfile,
  cncSheetPartOrder,
  resolveQarnawiSheetClampHoles,
  validateManualClampHolePlacement,
  type ClampHolePlacementValidation,
} from "../lib/gcode";
import { emitToast } from "../lib/toast";
import { buildMergeSpareToeKicksUpdate, buildMovePartToSheetUpdate, buildSwapPlacementUpdate, consumeSavedRemnant, DEFAULT_REMNANT_MIN_H, DEFAULT_REMNANT_MIN_W, filterSavedRemnants, findSwapCandidate, mergeDetectedRemnants, remnantLabelsHtml, remnantQtyOf } from "../lib/workshopSpeed";
import { NEST_ORIGIN_EDGE_CLEARANCE, NEST_OTHER_EDGE_CLEARANCE, NEST_SHIFT_HEADROOM_MM, applyManualPlacementsToGroups, applyManualSheetCutBit, auditSheetPlacementsDetailed, autoSpaceSheetPlacements, canonicalNestableParts, compareNestGroups, computeSafeWholeSheetShift, computeSheetShiftSlack, effectiveMaxSheets, effectiveRotDeg, evaluateSheetPlacements, filterNestGroupsByMaterial, formatSheetBitReason, isCncPlacementLocked, isNonRectPolygonPart, isSpareToeKickFillEnabled, isSpareToeKickPart, offsetPolygonOutward, planLargestPartBottomLeft, resolveSheetCutParams, resolveSheetTargetSpacing, resolveSpareToeKickWidthMm, roundMm2, runNesting, nestingPartKey, nestingPartsSig, nestingSettingsSig, nestingMaterialGroupKey, nestingMaterialSortRank, partColor, placedDisplayOutline, placedFeaturePoint, grainAxisOnSheet, primeNestCache, solveManualMoveWithPush, verifyNestConservation, weightedGroupsAvgUtil, type NestGroup, type NestRunProgress, type PlacedPart, type PushedNeighborMove, type RotDeg, type Sheet } from "../lib/nesting";
import { partCanonicalKey } from "../lib/camEngine";
import { clearSavedNesting, getSavedNesting, hydrateSavedNesting, saveNestingSnapshot, type SavedNestingSnapshot } from "../lib/savedNesting";
import { buildCabinetCutStatusSummaries, buildRenestPlan, computeCutSheetDiff, emptyCutSheetState, filterGroupsForExport, filterManualPlacementsForFrozenSheets, hasPendingCutStageChanges, isFrozenPlacedPartKey, isReplacementPart, isSheetFrozen, isSheetKeyCut, isSheetKeyFrozen, mergeFrozenWithUncutGroups, normalizeCutSheetState, sheetKeyOf, skipNestSignature, toggleStagedCutSheet } from "../lib/cutSheets";
import NestWorker from "../lib/nesting.worker?worker&inline";
import { buildDxf, buildDxfFromSheets, dxfFileDefs, plyGroupMatch } from "../lib/dxf";
import { download, downloadRaw, nestingCsv, openPrintWindow } from "../lib/export";
import { csvCell } from "../lib/csv";
import { Btn, Chip, Empty, Stat } from "../components/ui";
import { useContextMenu, type ContextMenuItem } from "../components/ContextMenu";
import { LabelTemplateModal } from "../components/LabelTemplateDesigner";
import { PrintLabelsModal } from "../components/PrintLabelsModal";
import { CutStatusSummaryPanel } from "../components/CutStatusSummaryPanel";
import { CutExcludedPartsModal } from "../components/CutExcludedPartsModal";
import { UnplacedPartsModal } from "../components/UnplacedPartsModal";
import { FrozenSheetsModal } from "../components/FrozenSheetsModal";
import { buildDrawerGrooveFixPatch, findMisorientedDrawerGroovesOnSheet, fixFrozenSheetDrawerGrooves, inspectPlacedDrawerGroove } from "../lib/drawerGrooveOrientation";
import {
  buildGroupAlignPatch,
  buildGroupMirrorPatch,
  buildGroupMovePatch,
  buildGroupRotatePatch,
  buildLargestBottomLeftPatch,
  buildSheetMirrorPatch,
} from "../lib/sheetMirror";
import { getCabinetGroups } from "../lib/cabinetGroups";
import { useUiTheme } from "../lib/theme";
import { FileArchive, Tags } from "lucide-react";
import { useI18n } from "../lib/i18n";
import { operatorJobSheetHtml, suggestSavedRemnantsForParts } from "../lib/workshopOps";
import { getCabinetTypeLabel } from "../lib/workshopTypes";
import { cabinetConstructionBadge } from "../lib/polyboard";

export function NestingTab({
  cabinets,
  settings,
  grain = {},
  setSettings,
  panels = [],
  project = null,
  setProject,
  setCutListOverrides,
  rotation = {},
  skipNest = {},
  setSkipNest,
  sizeOverride = {},
  cutListOverrides = {},
  manualSheetPlacements = {},
  setManualSheetPlacements,
  savedNestingScope = "default",
  onSummaryChange,
  onOpenWorkshopPack,
  onOpenCutList,
  jumpTarget,
}: {
  cabinets: Cabinet[];
  settings: Settings;
  grain?: GrainOverrides;
  setSettings?: (s: Settings) => void;
  panels?: PanelItem[];
  project?: ProjectInfo | null;
  setProject?: (p: ProjectInfo) => void;
  setCutListOverrides?: (fn: (overrides: CutListOverrides) => CutListOverrides) => void;
  rotation?: RotationOverrides;
  skipNest?: SkipNestOverrides;
  setSkipNest?: (fn: (s: SkipNestOverrides) => SkipNestOverrides) => void;
  sizeOverride?: SizeOverrides;
  cutListOverrides?: CutListOverrides;
  manualSheetPlacements?: ManualSheetPlacementMap;
  setManualSheetPlacements?: (fn: (m: ManualSheetPlacementMap) => ManualSheetPlacementMap) => void;
  savedNestingScope?: string;
  onSummaryChange?: (summary: { sheets: number; avgUtil: number } | null) => void;
  onOpenWorkshopPack?: () => void;
  onOpenCutList?: () => void;
  jumpTarget?: { groupKey: string; sheetIndex: number; partToggleId?: string; nonce: number } | null;
}) {
  const { t: ti } = useI18n();
  // cut-list manual 90° rotations are part of the input — nesting packs the
  // rotated pieces exactly as the cut list shows them
  const parts = useMemo(
    () => allProjectPartsMerged(cabinets, settings, project, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides),
    [cabinets, settings, project, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides],
  );
  const cabTypeById = useMemo(
    () =>
      new Map<string, string>(
        cabinets.map((c) => [c.id, `${getCabinetTypeLabel(c.type)} · ${cabinetConstructionBadge(c, settings)}`]),
      ),
    [cabinets, settings],
  );
  // nesting must re-run when ANY manufacturing input changes — not just
  // name/size/qty. Holes, grooves, material ids, grain, skip flags and banding
  // all land on the sheet (DXF clamp holes are computed from placements), so a
  // drilling or material change with identical part rectangles used to leave a
  // STALE layout on screen and in the selected-sheets DXF export.
  const nestableParts = useMemo(() => canonicalNestableParts(parts), [parts]);
  const uncutNestableParts = useMemo(() => nestableParts.filter((p) => !p.skipNest), [nestableParts]);
  const partsToNestCount = useMemo(() => uncutNestableParts.reduce((a, p) => a + p.qty, 0), [uncutNestableParts]);
  const excludedParts = useMemo(() => nestableParts.filter((p) => p.skipNest), [nestableParts]);
  const cutPartsCount = useMemo(
    () => excludedParts.reduce((a, p) => a + p.qty, 0),
    [excludedParts],
  );
  const partsSig = useMemo(() => nestingPartsSig(nestableParts), [nestableParts]);
  const currentSkipSig = useMemo(() => skipNestSignature(skipNest), [skipNest]);
  const effectiveNestSettings = settings;
  const nestSettingsSig = useMemo(() => nestingSettingsSig(effectiveNestSettings), [effectiveNestSettings]);
  const [savedSnap, setSavedSnap] = useState<SavedNestingSnapshot | null>(() => getSavedNesting(savedNestingScope));
  const [prog, setProg] = useState<NestRunProgress>(() => {
    const initial = getSavedNesting(savedNestingScope);
    if (initial && initial.groups.length > 0) {
      return { running: false, phase: "Saved layout", done: initial.groups.length, total: initial.groups.length, groups: initial.groups };
    }
    return { running: false, phase: "Idle", done: 0, total: 0, groups: [] };
  });
  useEffect(() => {
    if (savedSnap) return;
    let alive = true;
    void hydrateSavedNesting(savedNestingScope).then((snap) => {
      if (!alive || !snap || !snap.groups.length) return;
      setSavedSnap((prev) => prev ?? snap);
      setProg((prev) =>
        prev.running || prev.groups.length > 0
          ? prev
          : { running: false, phase: "Saved layout", done: snap.groups.length, total: snap.groups.length, groups: snap.groups },
      );
    });
    return () => {
      alive = false;
    };
  }, [savedNestingScope, savedSnap]);
  const initialAutoRanRef = useRef(false);
  const [labelDesignerOpen, setLabelDesignerOpen] = useState(false);
  const [printLabelsOpen, setPrintLabelsOpen] = useState(false);
  const [excludedModalOpen, setExcludedModalOpen] = useState(false);
  const [unplacedModalOpen, setUnplacedModalOpen] = useState(false);
  const [frozenModalOpen, setFrozenModalOpen] = useState(false);
  const [filterGroup, setFilterGroup] = useState<string>("all");
  const [singleMatRunning, setSingleMatRunning] = useState<string | null>(null);
  const [showOptions, setShowOptions] = useState<boolean>(() => {
    try { return window.localStorage.getItem("nesting-show-options") === "1"; } catch { return false; }
  });
  const [showExportTools, setShowExportTools] = useState<boolean>(() => {
    try { return window.localStorage.getItem("nesting-show-export") === "1"; } catch { return false; }
  });
  const [summaryOpen, setSummaryOpen] = useState<boolean>(() => {
    try { return window.localStorage.getItem("nesting-batch-summary-open") !== "0"; } catch { return true; }
  });
  const toggleOptionsPanel = () => {
    setShowOptions((prev) => {
      const next = !prev;
      try { window.localStorage.setItem("nesting-show-options", next ? "1" : "0"); } catch {}
      return next;
    });
  };
  const toggleExportToolsPanel = () => {
    setShowExportTools((prev) => {
      const next = !prev;
      try { window.localStorage.setItem("nesting-show-export", next ? "1" : "0"); } catch {}
      return next;
    });
  };
  const setSummaryOpenPersist = (next: boolean) => {
    setSummaryOpen(next);
    try { window.localStorage.setItem("nesting-batch-summary-open", next ? "1" : "0"); } catch {}
  };
  const projectGroups = useMemo(() => getCabinetGroups(project), [project]);
  const cabGroupIdById = useMemo(() => {
    const m = new Map<string, string | null>();
    for (const c of cabinets) m.set(c.id, c.groupId ?? null);
    return m;
  }, [cabinets]);

  const handleRestoreExcludedSingle = (part: (typeof excludedParts)[number]) => {
    if (!setSkipNest) return;
    const id = partToggleId(part);
    setSkipNest((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    emitToast(`Restored “${part.name}” (${part.qty} pcs) to To Cut & nesting`, "ok", { actionLabel: "Undo", undoGlobal: true });
  };
  const handleRestoreExcludedMany = (list: typeof excludedParts, label: string) => {
    if (!setSkipNest || list.length === 0) return;
    const pcs = list.reduce((a, p) => a + p.qty, 0);
    setSkipNest((prev) => {
      const next = { ...prev };
      for (const p of list) delete next[partToggleId(p)];
      return next;
    });
    emitToast(`Restored ${pcs} ${label} piece(s) to To Cut & nesting`, "ok", { actionLabel: "Undo", undoGlobal: true });
  };
  const handleRestoreExcludedAll = () => {
    if (!setSkipNest) return;
    const pcs = cutPartsCount;
    setSkipNest(() => ({}));
    emitToast(`Restored all ${pcs} cut-excluded piece(s) to To Cut & nesting`, "ok", { actionLabel: "Undo", undoGlobal: true });
  };
  const [deferredOpen, setDeferredOpen] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const stopRef = useRef(false);
  const workerRef = useRef<Worker | null>(null);
  const timer = useRef<number | null>(null);
  /** per-sheet (per-board) DXF selection — declared BEFORE the early return so
   *  React hook order never changes between empty and populated projects */
  const [selSheets, setSelSheets] = useState<Set<string>>(new Set());
  const [includeCutInExport, setIncludeCutInExport] = useState(false);
  const [confirmResetCut, setConfirmResetCut] = useState(false);
  const [confirmResetAllManual, setConfirmResetAllManual] = useState(false);
  const [localCutState, setLocalCutState] = useState(() => normalizeCutSheetState(project?.cutSheets));
  useEffect(() => {
    if (project?.cutSheets) {
      setLocalCutState(normalizeCutSheetState(project.cutSheets));
    }
  }, [project?.cutSheets]);
  const cutState = project ? normalizeCutSheetState(project.cutSheets) : localCutState;
  const projectRef = useRef(project);
  projectRef.current = project;
  const updateCutSheets = (next: ReturnType<typeof normalizeCutSheetState>) => {
    setLocalCutState(next);
    if (projectRef.current && setProject) {
      setProject({ ...projectRef.current, cutSheets: next });
    }
  };
  const pendingCutChanges = useMemo(() => hasPendingCutStageChanges(cutState), [cutState]);
  const liveCutDiff = useMemo(
    () => computeCutSheetDiff(nestableParts, cutState.frozenSheets),
    [nestableParts, cutState.frozenSheets],
  );
  const cutStatusSummaries = useMemo(
    () => buildCabinetCutStatusSummaries(cabinets, panels, nestableParts, cutState.frozenSheets),
    [cabinets, panels, nestableParts, cutState.frozenSheets],
  );
  const safeManualPlacements = useMemo(
    () => filterManualPlacementsForFrozenSheets(manualSheetPlacements, cutState.frozenSheets),
    [manualSheetPlacements, cutState.frozenSheets],
  );
  const handleToggleCutSheet = (sk: string) => {
    // Strictly stage/unstage ONLY — never triggers auto re-nest!
    updateCutSheets(toggleStagedCutSheet(cutState, sk));
    setConfirmResetCut(false);
  };
  const handleResetCutMarks = () => {
    if (!confirmResetCut) {
      setConfirmResetCut(true);
      return;
    }
    setConfirmResetCut(false);
    updateCutSheets(emptyCutSheetState());
    emitToast("Cut sheet marks cleared — click Re-nest to repack all sheets.", "ok");
  };
  const [printError, setPrintError] = useState<string | null>(null);
  const [partSearch, setPartSearch] = useState("");
  const [partTarget, setPartTarget] = useState<{
    key: string;
    material: (typeof parts)[number]["material"];
    matId: string | null;
    thickness: number;
  } | null>(null);
  const [targetSheetKey, setTargetSheetKey] = useState<string | null>(null);
  const [newOffcutW, setNewOffcutW] = useState(900);
  const [newOffcutH, setNewOffcutH] = useState(600);
  const [newOffcutMat, setNewOffcutMat] = useState<PartMaterial>("plywood");
  const [selectedPlacedKey, setSelectedPlacedKey] = useState<string | null>(null);
  const [selectedGroupKeys, setSelectedGroupKeys] = useState<Set<string>>(() => new Set());
  const [selectedSpareKeys, setSelectedSpareKeys] = useState<Set<string>>(() => new Set());
  const [swapArmedKey, setSwapArmedKey] = useState<string | null>(null);
  const [zoomSheetKey, setZoomSheetKey] = useState<string | null>(null);
  const [editHolesMode, setEditHolesMode] = useState(false);
  const [manualUndoStack, setManualUndoStack] = useState<ManualSheetPlacementMap[]>([]);
  const [manualRedoStack, setManualRedoStack] = useState<ManualSheetPlacementMap[]>([]);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [autoPushEnabled, setAutoPushEnabled] = useState(true);
  const [freeDragEnabled, setFreeDragEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem("nesting-free-drag");
      return saved === null ? true : saved === "1";
    } catch {
      return true;
    }
  });
  const toggleFreeDrag = () => {
    setFreeDragEnabled((prev) => {
      const next = !prev;
      try { window.localStorage.setItem("nesting-free-drag", next ? "1" : "0"); } catch {}
      emitToast(
        next
          ? "Free Drag ON — drag parts anywhere outside the sheet and rearrange freely."
          : "Free Drag OFF — parts stay clamped inside safe sheet margins.",
        "ok",
      );
      return next;
    });
  };
  const [nudgeStep, setNudgeStep] = useState<1 | 10>(10);
  const [remnantMatFilter, setRemnantMatFilter] = useState<"all" | PartMaterial>("all");
  const [remnantQuery, setRemnantQuery] = useState("");
  const [lastConsumedRemnant, setLastConsumedRemnant] = useState<OffcutStockItem | null>(null);
  const savedOffcuts = settings.offcutLibrary ?? [];
  const remMinW = settings.remnantMinWidth ?? DEFAULT_REMNANT_MIN_W;
  const remMinH = settings.remnantMinHeight ?? DEFAULT_REMNANT_MIN_H;
  const filteredSavedOffcuts = useMemo(
    () => filterSavedRemnants(savedOffcuts, { material: remnantMatFilter, query: remnantQuery }),
    [savedOffcuts, remnantMatFilter, remnantQuery],
  );

  /* ---- rule N — nest ONE MATERIAL at a time (faster budget, cleaner DXF) ---- */
  const groupKeyOf = (p: (typeof parts)[number]) => nestingMaterialGroupKey(p, settings);
  const matGroups = useMemo(() => {
    const m = new Map<string, { material: (typeof parts)[number]["material"]; matId: string | null; count: number }>();
    uncutNestableParts.forEach((p) => {
      const k = groupKeyOf(p);
      const e = m.get(k) ?? { material: p.material, matId: p.matId ?? null, count: 0 };
      e.count += p.qty;
      m.set(k, e);
    });
    return [...m.entries()].sort((a, b) => {
      const rankDiff = nestingMaterialSortRank(a[1].material) - nestingMaterialSortRank(b[1].material);
      if (rankDiff !== 0) return rankDiff;
      return a[0].localeCompare(b[0]);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uncutNestableParts]);
  const [matSel, setMatSel] = useState("all");
  const matSelEff = matSel !== "all" && !matGroups.some(([k]) => k === matSel) ? "all" : matSel;
  const nestedParts = matSelEff === "all" ? uncutNestableParts : uncutNestableParts.filter((p) => groupKeyOf(p) === matSelEff);
  const addedPanelParts = uncutNestableParts.filter((part) => part.cabId.startsWith("panel:"));
  const partSearchResults = useMemo(() => {
    const q = partSearch.trim().toLowerCase();
    return q ? uncutNestableParts.filter((part) => `${part.groupName ?? ""} ${part.name} ${part.cabName}`.toLowerCase().includes(q)).slice(0, 10) : [];
  }, [partSearch, uncutNestableParts]);
  useEffect(() => {
    if (!partTarget || prog.running) return;
    const group = prog.groups.find((candidate) =>
      candidate.material === partTarget.material &&
      candidate.matId === partTarget.matId &&
      candidate.thickness === partTarget.thickness &&
      candidate.sheets.some((sheet) => sheet.placed.some((placed) => nestingPartKey(placed.part) === partTarget.key)),
    );
    const sheet = group?.sheets.find((candidate) => candidate.placed.some((placed) => nestingPartKey(placed.part) === partTarget.key));
    if (!group || !sheet) return;
    const key = `${group.key}#${sheet.index}`;
    setTargetSheetKey(key);
    document.getElementById(`nesting-sheet-${encodeURIComponent(key)}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [partTarget, prog.groups, prog.running]);
  useEffect(() => {
    if (!jumpTarget) return;
    setMatSel("all");
    setFilterGroup("all");
    const key = `${jumpTarget.groupKey}#${jumpTarget.sheetIndex}`;
    setTargetSheetKey(key);
    if (jumpTarget.partToggleId) {
      const grp = prog.groups.find((g) => g.key === jumpTarget.groupKey);
      const sh = grp?.sheets.find((s) => s.index === jumpTarget.sheetIndex);
      const match = sh?.placed.find((pl) => partToggleId(pl.part) === jumpTarget.partToggleId);
      if (match) {
        setPartTarget({
          key: nestingPartKey(match.part),
          material: grp!.material,
          matId: grp!.matId,
          thickness: grp!.thickness,
        });
        if (match.instanceKey) setSelectedPlacedKey(match.instanceKey);
      }
    }
    const tid = window.setTimeout(() => {
      document.getElementById(`nesting-sheet-${encodeURIComponent(key)}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
    return () => window.clearTimeout(tid);
  }, [jumpTarget, prog.groups]);
  const groupLabel = (k: string) => {
    const [mat, mid] = k.split("@");
    if (mat === "plywood") {
      const m = plyMaterialById(settings, mid === "def" ? null : mid);
      return m ? m.name : "Plywood";
    }
    if (mat === "back") {
      // veneer back follows the cabinet plywood — show its board name
      return partMatName(settings, { material: "back", matId: mid === "def" ? null : mid });
    }
    return MATERIAL_LABEL[mat as keyof typeof MATERIAL_LABEL];
  };

  const findRedPlacementBlock = (targetGroups: NestGroup[]): string | null => {
    const origin = settings.cncSimulation?.origin ?? "bottom-left";
    const margin = Math.max(0, settings.sheetMargin ?? 0);
    for (const g of targetGroups) {
      const clampAxis = g.clampAxis ?? (settings.nestDirection === "Y" ? "Y" : "X");
      for (const s of g.sheets) {
        const cp = resolveSheetCutParams(s, settings);
        const audit = auditSheetPlacementsDetailed(s, {
          margin,
          clearance: cp.gapMm,
          origin,
          clampAxis,
          bitDiameter: cp.bitMm,
        });
        if (!audit.isValid) {
          return `DXF export blocked: Sheet #${s.index + 1} (${g.material.toUpperCase()} ${g.thickness}mm) has ${audit.totalConflicts} red part${audit.totalConflicts === 1 ? "" : "s"} outside margins or overlapping.`;
        }
      }
    }
    return null;
  };

  const countTightMarginSheets = (targetGroups: NestGroup[]): number => {
    const origin = settings.cncSimulation?.origin ?? "bottom-left";
    const margin = Math.max(0, settings.sheetMargin ?? 0);
    let count = 0;
    for (const g of targetGroups) {
      const clampAxis = g.clampAxis ?? (settings.nestDirection === "Y" ? "Y" : "X");
      for (const s of g.sheets) {
        const cp = resolveSheetCutParams(s, settings);
        const audit = auditSheetPlacementsDetailed(s, {
          margin,
          clearance: cp.gapMm,
          origin,
          clampAxis,
          bitDiameter: cp.bitMm,
        });
        if (audit.hasTightMarginWarning) count++;
      }
    }
    return count;
  };

  const exportDxf = (labels: boolean, sourceGroups: NestGroup[] = prog.groups) => {
    let n = 0;
    const labelCfg = labels ? (settings.dxfLabelOptions ?? true) : false;
    const hasCutSheets = cutState.frozenSheets.length > 0 || cutState.stagedCutKeys.length > 0;
    if (hasCutSheets) {
      const filteredGroups = filterGroupsForExport(
        filterNestGroupsByMaterial(sourceGroups, matSelEff, settings),
        cutState,
        includeCutInExport,
      );
      const redErr = findRedPlacementBlock(filteredGroups);
      if (redErr) {
        emitToast(redErr, "err");
        setProg((p) => ({ ...p, phase: redErr }));
        return 0;
      }
      const tightCount = countTightMarginSheets(filteredGroups);
      for (const g of filteredGroups) {
        const refs = g.sheets.map((sheet) => ({ key: g.key, sheet }));
        if (!refs.length) continue;
        const dxf = buildDxfFromSheets(refs, settings, labelCfg);
        if (dxf.includes("LINE")) {
          const safeMat = g.key.replace(/[^\w.-]+/g, "_");
          const suffix = includeCutInExport ? "_all" : "_uncut";
          downloadRaw(`${safeMat}${suffix}${labels ? "" : "_nolabel"}.dxf`, dxf);
          n++;
        }
      }
      if (tightCount > 0) {
        emitToast(`Exported ${n} DXF file(s) — ${tightCount} back sheet(s) use reduced edge margin. Verify clamps before cutting.`, "warn");
      }
      return n;
    }
    const groupsToAudit =
      sourceGroups === prog.groups
        ? filterNestGroupsByMaterial(groups, matSelEff, settings)
        : filterNestGroupsByMaterial(applyManualPlacementsToGroups(sourceGroups, safeManualPlacements, settings), matSelEff, settings);
    const redErr = findRedPlacementBlock(groupsToAudit);
    if (redErr) {
      emitToast(redErr, "err");
      setProg((p) => ({ ...p, phase: redErr }));
      return 0;
    }
    const tightCount = countTightMarginSheets(groupsToAudit);
    if (tightCount > 0) {
      emitToast(`Note: ${tightCount} back sheet(s) use reduced edge margin. Verify clamps before cutting.`, "warn");
    }
    const defs = dxfFileDefs(settings);
    // one-material mode → export ONLY that material's file. Plywood AND
    // veneer-back map through the shared rule-J match (the "def" group
    // belongs to the project-default file — same rule as buildDxf).
    const defsToExport =
      matSelEff === "all"
        ? defs
        : defs.filter((d) => {
            const [mat, mid] = matSelEff.split("@");
            if (d.material !== mat) return false;
            if (mat === "plywood" || mat === "back") return plyGroupMatch({ matId: mid === "def" ? null : mid }, d.matId, settings.defaultPlyId);
            return true;
          });
    defsToExport.forEach((d) => {
      const dxf = buildDxf(cabinets, effectiveNestSettings, d.material, labelCfg, grain, d.matId, panels, rotation, skipNest, sizeOverride, safeManualPlacements, cutListOverrides, project?.cabinetGroups);
      if (dxf.includes("LINE")) {
        downloadRaw(`${d.filename}${labels ? "" : "_nolabel"}.dxf`, dxf);
        n++;
      }
    });
    return n;
  };

  const persistSnapshot = (nextGroups: NestGroup[], runPartsSig: string, runSettingsSig: string, runMatKey: string, runSkipSig = currentSkipSig) => {
    if (!nextGroups.length) return;
    const snap: SavedNestingSnapshot = {
      groups: nextGroups,
      partsSig: runPartsSig,
      settingsSig: runSettingsSig,
      matKey: runMatKey,
      savedAt: Date.now(),
      skipNestSig: runSkipSig,
    };
    const res = saveNestingSnapshot(savedNestingScope, snap);
    if (!res.persisted) {
      const mb = (res.bytes / (1024 * 1024)).toFixed(1);
      const msg = `Layout too large for browser storage (${mb} MB). Kept in memory for this session — export DXF/CNC before refreshing.`;
      setStorageWarning(msg);
      emitToast(msg, "warn");
    } else {
      setStorageWarning(null);
    }
    setSavedSnap(snap);
  };

  type Mode = "labels" | "nolabel" | "none";
  const finish = (
    mode: Mode,
    stopped: boolean,
    lastGroups: NestGroup[] = [],
    runPartsSig = partsSig,
    runSettingsSig = nestSettingsSig,
    runMatKey = matSelEff,
    frozenToMerge: typeof cutState.frozenSheets = [],
  ) => {
    const mergedGroups = frozenToMerge.length > 0
      ? mergeFrozenWithUncutGroups(frozenToMerge, lastGroups, settings)
      : lastGroups;
    if (mergedGroups.length > 0) {
      persistSnapshot(mergedGroups, runPartsSig, runSettingsSig, runMatKey);
    }
    if (stopped) {
      setProg((p) => ({
        ...p,
        running: false,
        groups: mergedGroups.length > 0 ? mergedGroups : p.groups,
        phase: mergedGroups.length > 0 ? "Stopped — saved current best" : "Stopped — keeping current best",
      }));
      return;
    }
    if (frozenToMerge.length > 0) {
      setProg((p) => ({
        ...p,
        running: false,
        groups: mergedGroups,
        done: mergedGroups.length,
        total: mergedGroups.length,
        phase: `Saved layout (${frozenToMerge.length} cut sheet${frozenToMerge.length === 1 ? "" : "s"} frozen)`,
      }));
    }
    if (mode !== "none") {
      const n = exportDxf(mode === "labels", mergedGroups);
      setProg((p) => ({ ...p, phase: `${p.phase} · exported ${n} DXF file(s)${mode === "nolabel" ? " (no labels)" : ""}` }));
    }
    emitToast(frozenToMerge.length > 0 ? "Re-nested uncut parts (cut sheets kept frozen)" : "Nesting saved", "ok");
  };

  const start = (mode: Mode = "none", commitCutSheets = true, preserveFrozenOnly = false, settingsOverride?: Settings) => {
    const activeSettings = settingsOverride ?? effectiveNestSettings;
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    stopRef.current = false;
    const currentDisplayGroups = applyManualPlacementsToGroups(prog.groups, safeManualPlacements, activeSettings);
    const hasCutWorkflow = preserveFrozenOnly
      ? cutState.frozenSheets.length > 0
      : commitCutSheets && (cutState.stagedCutKeys.length > 0 || cutState.frozenSheets.length > 0);
    const effectiveCutState = preserveFrozenOnly
      ? { ...cutState, stagedCutKeys: cutState.frozenSheets.map((s) => s.sheetKey) }
      : cutState;
    const plan = hasCutWorkflow
      ? buildRenestPlan({
          currentParts: nestableParts,
          currentGroups: currentDisplayGroups,
          cutState: effectiveCutState,
          labelForSheet: (g, s) => `${groupLabel(g.key)} ${g.thickness}mm · Sheet ${s.index + 1}`,
        })
      : null;

    if (plan && !preserveFrozenOnly) {
      updateCutSheets(plan.nextCutState);
      if (plan.warnings.length > 0) {
        emitToast(`${plan.warnings.length} cut part warning${plan.warnings.length === 1 ? "" : "s"} — replacements queued on uncut sheets.`, "warn");
      }
    }

    const runParts = plan ? plan.partsToNest : uncutNestableParts;
    const frozenToMerge = plan ? plan.nextFrozenSheets : [];
    const runPartsSig = partsSig;
    const runSettingsSig = nestingSettingsSig(activeSettings);
    const runMatKey = "all";

    if (plan && runParts.length === 0) {
      const mergedOnly = mergeFrozenWithUncutGroups(frozenToMerge, [], activeSettings);
      persistSnapshot(mergedOnly, runPartsSig, runSettingsSig, runMatKey);
      setProg({
        running: false,
        phase: `All parts on ${frozenToMerge.length} frozen cut sheet${frozenToMerge.length === 1 ? "" : "s"}`,
        done: mergedOnly.length,
        total: mergedOnly.length,
        groups: mergedOnly,
      });
      if (mode !== "none") {
        exportDxf(mode === "labels", mergedOnly);
      }
      emitToast("All current parts are already cut on frozen sheets.", "ok");
      return;
    }

    setProg({ running: true, phase: frozenToMerge.length > 0 ? "Re-nesting uncut parts…" : "Starting…", done: 0, total: 0, groups: frozenToMerge.length > 0 ? mergeFrozenWithUncutGroups(frozenToMerge, [], activeSettings) : [] });
    const run = (pp: typeof nestableParts) =>
      runNesting(pp, activeSettings, (p) => {
        setProg(frozenToMerge.length > 0 ? { ...p, groups: mergeFrozenWithUncutGroups(frozenToMerge, p.groups, activeSettings) } : p);
      }, () => stopRef.current).then((groups) => finish(mode, stopRef.current, groups, runPartsSig, runSettingsSig, runMatKey, frozenToMerge));
    // preferred path: Web Worker (UI never freezes — the optimizer runs off-thread)
    try {
      const w = new NestWorker();
      workerRef.current = w;
      let lastProgPush = 0;
      let lastDone = -1;
      let lastGroups: NestGroup[] = [];
      w.onmessage = (e: MessageEvent) => {
        const m = e.data as { type: string; p?: NestRunProgress; message?: string };
        if (m.type === "progress" && m.p) {
          lastGroups = m.p.groups;
          const now = performance.now();
          const important = !m.p.running || m.p.done !== lastDone || lastProgPush === 0;
          if (important || now - lastProgPush >= 110) {
            lastProgPush = now;
            lastDone = m.p.done;
            setProg(frozenToMerge.length > 0 ? { ...m.p, groups: mergeFrozenWithUncutGroups(frozenToMerge, m.p.groups, activeSettings) } : m.p);
          }
        } else if (m.type === "done") {
          w.terminate();
          workerRef.current = null;
          if (lastGroups.length > 0 && !stopRef.current && frozenToMerge.length === 0) primeNestCache(runParts, activeSettings, lastGroups);
          if (lastGroups.length === 0 && !stopRef.current && runParts.length > 0) {
            emitToast("Nesting worker returned no layouts — retrying in main thread.", "warn");
            void run(runParts);
            return;
          }
          finish(mode, stopRef.current, lastGroups, runPartsSig, runSettingsSig, runMatKey, frozenToMerge);
        } else if (m.type === "error") {
          w.terminate();
          workerRef.current = null;
          // fall back to the in-thread engine
          void run(runParts);
        }
      };
      w.onerror = () => {
        w.terminate();
        workerRef.current = null;
        void run(runParts);
      };
      w.postMessage({ type: "run", parts: runParts, settings: activeSettings });
      return;
    } catch {
      workerRef.current = null;
    }
    // fallback: in-thread async engine (yields between strategies)
    void run(runParts);
  };

  // Sync saved layout if the active user/workspace scope changes.
  useEffect(() => {
    const snap = getSavedNesting(savedNestingScope);
    setSavedSnap(snap);
    if (snap && snap.groups.length > 0) {
      setProg({ running: false, phase: "Saved layout", done: snap.groups.length, total: snap.groups.length, groups: snap.groups });
      initialAutoRanRef.current = true;
    } else {
      initialAutoRanRef.current = false;
    }
  }, [savedNestingScope]);

  // Automatically run nesting when entering with no saved layout, when
  // cabinets/parts/settings change (without frozen sheets), OR whenever parts
  // are marked Cut / Restored in Cut List (keeping frozen sheet records intact).
  // Material dropdown filtering and plain tab switches never trigger a re-run.
  const lastAutoSigRef = useRef<string>("");
  const currentNestSig = `${savedNestingScope}::${partsSig}::${nestSettingsSig}::${currentSkipSig}`;
  useEffect(() => {
    if (prog.running) {
      // If inputs (especially skipNest) changed mid-run, cancel the stale worker immediately
      if (lastAutoSigRef.current === currentNestSig) return;
      stopRef.current = true;
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    }
    if (uncutNestableParts.length === 0) {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
      if (timer.current) {
        window.clearTimeout(timer.current);
        timer.current = null;
      }
      if (cutState.frozenSheets.length > 0) {
        const mergedOnly = mergeFrozenWithUncutGroups(cutState.frozenSheets, [], settings);
        persistSnapshot(mergedOnly, partsSig, nestSettingsSig, "all", currentSkipSig);
        setProg({
          running: false,
          phase: `All remaining parts marked cut (${cutState.frozenSheets.length} frozen sheet${cutState.frozenSheets.length === 1 ? "" : "s"} kept)`,
          done: mergedOnly.length,
          total: mergedOnly.length,
          groups: mergedOnly,
        });
      } else {
        clearSavedNesting(savedNestingScope);
        setSavedSnap(null);
        setProg({ running: false, phase: "All parts marked cut", done: 0, total: 0, groups: [] });
      }
      initialAutoRanRef.current = true;
      lastAutoSigRef.current = currentNestSig;
      return;
    }
    const existing = getSavedNesting(savedNestingScope);
    const skipChanged = Boolean(
      existing &&
        (existing.skipNestSig !== undefined
          ? existing.skipNestSig !== currentSkipSig
          : currentSkipSig.length > 0),
    );
    const staleSheetLimit = Boolean(
      existing &&
        !Number.isFinite(effectiveMaxSheets(settings)) &&
        existing.groups.some((g) => (g.unplacedParts ?? []).some((u) => /sheet limit/i.test(u.reason))),
    );
    const matchesSaved = Boolean(
      existing &&
        existing.groups.length > 0 &&
        existing.partsSig === partsSig &&
        existing.settingsSig === nestSettingsSig &&
        !skipChanged &&
        !staleSheetLimit,
    );
    if (matchesSaved) {
      initialAutoRanRef.current = true;
      lastAutoSigRef.current = currentNestSig;
      return;
    }
    // Keep frozen/staged sheets locked for general edits — ONLY auto-renest when
    // parts are explicitly marked Cut or Restored in Cut List (preserving frozen records),
    // or when clearing a stale sheet-limit snapshot while maxSheets is unlimited.
    if (!skipChanged && !staleSheetLimit && (cutState.frozenSheets.length > 0 || cutState.stagedCutKeys.length > 0)) {
      initialAutoRanRef.current = true;
      lastAutoSigRef.current = currentNestSig;
      return;
    }
    if (lastAutoSigRef.current === currentNestSig) return;
    const partsChanged = Boolean(existing && existing.partsSig !== partsSig);
    if (partsChanged && setManualSheetPlacements && Object.keys(manualSheetPlacements).length > 0) {
      setManualSheetPlacements(() => ({}));
    }
    initialAutoRanRef.current = true;
    lastAutoSigRef.current = currentNestSig;
    stopRef.current = false;
    if (timer.current) window.clearTimeout(timer.current);
    const preserveFrozen = (skipChanged || staleSheetLimit) && cutState.frozenSheets.length > 0;
    timer.current = window.setTimeout(() => start("none", preserveFrozen, preserveFrozen), 180);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentNestSig, uncutNestableParts.length, cutState.frozenSheets.length, cutState.stagedCutKeys.length]);

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      const w = workerRef.current;
      if (w) {
        w.postMessage({ type: "stop" });
        w.terminate();
        workerRef.current = null;
      }
    };
  }, []);

  const isOutOfDate = Boolean(
    savedSnap &&
      savedSnap.groups.length > 0 &&
      (savedSnap.partsSig !== partsSig ||
        savedSnap.settingsSig !== nestSettingsSig ||
        savedSnap.matKey !== matSelEff ||
        (savedSnap.skipNestSig !== undefined
          ? savedSnap.skipNestSig !== currentSkipSig
          : currentSkipSig.length > 0)),
  );

  const groups = useMemo(
    () => applyManualPlacementsToGroups(prog.groups, safeManualPlacements, settings),
    [prog.groups, safeManualPlacements, settings],
  );
  const cncLockedPlacements = project?.cncState?.lockedPlacements;
  const cncLockedInstanceKeys = useMemo(() => {
    const set = new Set<string>();
    if (!cncLockedPlacements) return set;
    for (const g of groups) {
      for (const s of g.sheets) {
        for (const p of s.placed) {
          if (!p.instanceKey) continue;
          if (isCncPlacementLocked(cncLockedPlacements, partCanonicalKey(p.part), p.instanceKey)) {
            set.add(p.instanceKey);
          }
        }
      }
    }
    return set;
  }, [groups, cncLockedPlacements]);
  const visibleGroups = useMemo(
    () => [...filterNestGroupsByMaterial(groups, matSelEff, settings)].sort(compareNestGroups),
    [groups, matSelEff, settings],
  );
  const displayedGroups = useMemo(() => {
    if (filterGroup === "all") return visibleGroups;
    return visibleGroups
      .map((g) => {
        const sheets = g.sheets.filter((s) =>
          s.placed.some((pl) => {
            const gid = pl.part.groupId ?? cabGroupIdById.get(pl.part.cabId) ?? null;
            return filterGroup === "__ungrouped__" ? !gid : gid === filterGroup;
          }),
        );
        return sheets.length > 0 ? { ...g, sheets } : null;
      })
      .filter((g): g is NestGroup => g !== null);
  }, [visibleGroups, filterGroup, cabGroupIdById]);
  const renestSingleMaterial = async (targetGroupKey: string) => {
    if (prog.running || singleMatRunning) return;
    const [mat, thkStr, midRaw] = targetGroupKey.split("@");
    const matId = midRaw && midRaw !== "def" ? midRaw : null;
    const thk = Number.parseFloat(thkStr);
    const matchingParts = uncutNestableParts.filter(
      (p) => p.material === mat && (p.matId ?? null) === matId && Math.abs(p.thickness - thk) < 0.01,
    );
    if (matchingParts.length === 0) {
      emitToast("No uncut parts found for this material group.", "warn");
      return;
    }
    const frozenForGroup = cutState.frozenSheets.filter((f) => f.groupKey === targetGroupKey);
    const partsToRun = frozenForGroup.length > 0
      ? computeCutSheetDiff(matchingParts, frozenForGroup).uncutParts
      : matchingParts;
    setSingleMatRunning(targetGroupKey);
    const label = groupLabel(`${mat}@${midRaw ?? "def"}`);
    emitToast(`Re-nesting ${label} (${thk}mm)…`, "ok");
    try {
      const nextForGroup = partsToRun.length > 0
        ? await runNesting(partsToRun, effectiveNestSettings, () => {}, () => false)
        : [];
      const mergedTarget = frozenForGroup.length > 0
        ? mergeFrozenWithUncutGroups(frozenForGroup, nextForGroup, effectiveNestSettings)
        : nextForGroup;
      const updated = prog.groups.flatMap((g) => (g.key === targetGroupKey ? mergedTarget : [g]));
      // If group didn't exist in previous state (unlikely), append it
      if (!prog.groups.some((g) => g.key === targetGroupKey)) updated.push(...mergedTarget);
      persistSnapshot(updated, partsSig, nestSettingsSig, matSelEff);
      setProg((p) => ({
        ...p,
        running: false,
        groups: updated,
        done: updated.length,
        total: updated.length,
        phase: `Re-nested ${label} (${thk}mm)`,
      }));
      emitToast(`Re-nested ${label} (${thk}mm) — other materials untouched.`, "ok");
    } catch (err) {
      console.error("Single-material re-nest failed:", err);
      emitToast(`Could not re-nest ${label} (${thk}mm).`, "warn");
    } finally {
      setSingleMatRunning(null);
    }
  };
  const manualEntries = Object.values(manualSheetPlacements);
  const manualCount = manualEntries.length;
  const removedSpareCount = manualEntries.filter((entry) => entry.removed === true).length;
  const movedManualCount = manualCount - removedSpareCount;

  const selectedPlacement = useMemo(() => {
    if (!selectedPlacedKey) return null;
    for (const g of groups) {
      for (const s of g.sheets) {
        const idx = s.placed.findIndex((p) => p.instanceKey === selectedPlacedKey);
        if (idx >= 0) return { group: g, sheet: s, placed: s.placed[idx], index: idx };
      }
    }
    return null;
  }, [groups, selectedPlacedKey]);

  const selectedGroupInfo = useMemo(() => {
    if (selectedGroupKeys.size === 0) return null;
    for (const g of groups) {
      for (const s of g.sheets) {
        const partsOnSheet = s.placed.filter((p) => p.instanceKey && selectedGroupKeys.has(p.instanceKey));
        if (partsOnSheet.length > 0) {
          const isFrozen =
            isSheetFrozen(cutState, g.key, s.index) ||
            partsOnSheet.some((p) => isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey));
          const spareKeys = partsOnSheet
            .filter((p) => isSpareToeKickPart(p.part) && p.instanceKey)
            .map((p) => p.instanceKey!);
          return { group: g, sheet: s, parts: partsOnSheet, isFrozen, spareKeys };
        }
      }
    }
    return null;
  }, [groups, selectedGroupKeys, cutState]);

  useEffect(() => {
    if (selectedGroupKeys.size === 0) return;
    const valid = new Set<string>();
    for (const g of groups) {
      for (const s of g.sheets) {
        for (const p of s.placed) {
          if (p.instanceKey && selectedGroupKeys.has(p.instanceKey)) {
            valid.add(p.instanceKey);
          }
        }
      }
    }
    if (valid.size !== selectedGroupKeys.size) {
      setSelectedGroupKeys(valid);
    }
  }, [groups, selectedGroupKeys]);

  const toggleGroupPartSelection = (instanceKey: string, sheetKeyScope?: string) => {
    if (!setManualSheetPlacements) return;
    let found: { group: NestGroup; sheet: Sheet; placed: PlacedPart } | null = null;
    for (const g of groups) {
      for (const s of g.sheets) {
        const pp = s.placed.find((p) => p.instanceKey === instanceKey);
        if (pp) {
          found = { group: g, sheet: s, placed: pp };
          break;
        }
      }
      if (found) break;
    }
    if (!found) return;
    if (isSheetFrozen(cutState, found.group.key, found.sheet.index) || isFrozenPlacedPartKey(cutState.frozenSheets, instanceKey)) {
      emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut Parts to unlock.", "warn");
      return;
    }
    const targetSheetKey = sheetKeyScope ?? `${found.group.key}#${found.sheet.index}`;
    setSelectedSpareKeys(new Set());
    setSelectedGroupKeys((prev) => {
      // If switching to a different sheet, start a fresh group selection on that sheet
      const base = new Set<string>();
      for (const k of prev) {
        const onTarget = found!.sheet.placed.some((p) => p.instanceKey === k);
        if (onTarget && targetSheetKey) base.add(k);
      }
      if (base.size === 0 && selectedPlacedKey && selectedPlacedKey !== instanceKey) {
        const prevSingleOnTarget = found!.sheet.placed.some((p) => p.instanceKey === selectedPlacedKey);
        if (prevSingleOnTarget) base.add(selectedPlacedKey);
      }
      if (base.has(instanceKey)) base.delete(instanceKey);
      else base.add(instanceKey);
      if (base.size === 1) {
        setSelectedPlacedKey([...base][0]);
      } else if (base.size > 1) {
        setSelectedPlacedKey(null);
      } else {
        setSelectedPlacedKey(null);
      }
      return base;
    });
  };

  const handleSelectGroupKeys = (keys: string[]) => {
    setSelectedSpareKeys(new Set());
    const unique = new Set(keys.filter(Boolean));
    setSelectedGroupKeys(unique);
    if (unique.size === 1) {
      setSelectedPlacedKey([...unique][0]);
    } else {
      setSelectedPlacedKey(null);
    }
  };

  const handleSelectSameCabinet = (cabId: string, sheet: Sheet) => {
    const keys = sheet.placed
      .filter((p) => p.part.cabId === cabId && p.instanceKey)
      .map((p) => p.instanceKey!);
    if (keys.length === 0) return;
    handleSelectGroupKeys(keys);
    emitToast(`Selected ${keys.length} part${keys.length === 1 ? "" : "s"} from same cabinet on Sheet #${sheet.index + 1}.`, "ok");
  };

  const handleSelectAllOnSheet = (sheet: Sheet) => {
    const keys = sheet.placed.map((p) => p.instanceKey).filter((k): k is string => Boolean(k));
    if (keys.length === 0) return;
    handleSelectGroupKeys(keys);
    emitToast(`Selected all ${keys.length} parts on Sheet #${sheet.index + 1}.`, "ok");
  };

  const deleteSelectedSpareKick = () => {
    if (!setManualSheetPlacements || !selectedPlacement) return;
    const { group, sheet, placed } = selectedPlacement;
    if (isSheetFrozen(cutState, group.key, sheet.index) || isFrozenPlacedPartKey(cutState.frozenSheets, placed.instanceKey)) {
      emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut Parts to unlock.", "warn");
      return;
    }
    if (!isSpareToeKickPart(placed.part) || !placed.instanceKey) return;
    const key = placed.instanceKey;
    setManualSheetPlacements((prev) => ({
      ...prev,
      [key]: {
        sheetIndex: sheet.index,
        x: placed.x,
        y: placed.y,
        rotated: placed.rotated,
        removed: true,
      },
    }));
    setSelectedPlacedKey(null);
    emitToast(`Removed ${placed.part.name} — leftover remnant restored.`, "ok");
  };

  const toggleSpareKickSelection = (instanceKey: string) => {
    if (!setManualSheetPlacements) return;
    let found: { group: NestGroup; sheet: Sheet; placed: PlacedPart } | null = null;
    for (const g of groups) {
      for (const s of g.sheets) {
        const pp = s.placed.find((p) => p.instanceKey === instanceKey);
        if (pp) {
          found = { group: g, sheet: s, placed: pp };
          break;
        }
      }
      if (found) break;
    }
    if (!found || !isSpareToeKickPart(found.placed.part)) return;
    if (isSheetFrozen(cutState, found.group.key, found.sheet.index) || isFrozenPlacedPartKey(cutState.frozenSheets, instanceKey)) {
      emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut Parts to unlock.", "warn");
      return;
    }
    setSelectedPlacedKey(null);
    setSelectedSpareKeys((prev) => {
      const next = new Set(prev);
      if (next.has(instanceKey)) next.delete(instanceKey);
      else next.add(instanceKey);
      return next;
    });
  };

  const deleteSelectedSpareKicksBulk = () => {
    if (!setManualSheetPlacements || selectedSpareKeys.size === 0) return;
    const toRemove: { key: string; sheetIndex: number; x: number; y: number; rotated: boolean }[] = [];
    for (const g of groups) {
      for (const s of g.sheets) {
        if (isSheetFrozen(cutState, g.key, s.index)) continue;
        for (const p of s.placed) {
          if (!p.instanceKey || !selectedSpareKeys.has(p.instanceKey)) continue;
          if (!isSpareToeKickPart(p.part)) continue;
          if (isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey)) continue;
          toRemove.push({
            key: p.instanceKey,
            sheetIndex: s.index,
            x: p.x,
            y: p.y,
            rotated: p.rotated,
          });
        }
      }
    }
    if (!toRemove.length) {
      setSelectedSpareKeys(new Set());
      return;
    }
    pushUndoSnapshot();
    setManualSheetPlacements((prev) => {
      const next = { ...prev };
      for (const item of toRemove) {
        next[item.key] = {
          sheetIndex: item.sheetIndex,
          x: item.x,
          y: item.y,
          rotated: item.rotated,
          removed: true,
        };
      }
      return next;
    });
    setSelectedSpareKeys(new Set());
    setSelectedPlacedKey(null);
    emitToast(
      `Removed ${toRemove.length} extra toe kick${toRemove.length === 1 ? "" : "s"} — leftover remnants restored.`,
      "ok",
    );
  };

  const restoreRemovedSpareKicks = () => {
    if (!setManualSheetPlacements) return;
    setManualSheetPlacements((prev) => {
      const next: ManualSheetPlacementMap = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!v.removed && !(v.overrideW && v.overrideH)) next[k] = v;
      }
      return next;
    });
    setSelectedSpareKeys(new Set());
    emitToast("Restored removed extra toe kicks.", "ok");
  };

  const handleMergeSpareToeKicks = (keyA: string, keyB: string) => {
    if (!setManualSheetPlacements) return;
    if (isFrozenPlacedPartKey(cutState.frozenSheets, keyA) || isFrozenPlacedPartKey(cutState.frozenSheets, keyB)) {
      emitToast("Cannot merge extra toe kicks on a frozen Cut sheet — unmark and click Re-nest Uncut Parts to unlock.", "warn");
      return;
    }
    const res = buildMergeSpareToeKicksUpdate(groups, keyA, keyB, settings);
    if (!res.ok) {
      emitToast(res.reason, "warn");
      return;
    }
    pushUndoSnapshot();
    setManualSheetPlacements((prev) => ({ ...prev, ...res.patch }));
    setSelectedSpareKeys(new Set());
    setSelectedGroupKeys(new Set());
    setSelectedPlacedKey(res.keptKey);
    emitToast(res.message, "ok");
  };

  /** Keeps merged spare toe-kick dimensions/name intact across drag, nudge, rotate, shift, and auto-space. */
  const mergePatchPreservingSpareOverrides = (
    prev: ManualSheetPlacementMap,
    patch: ManualSheetPlacementMap,
  ): ManualSheetPlacementMap => {
    const next: ManualSheetPlacementMap = { ...prev };
    for (const [k, entry] of Object.entries(patch)) {
      const old = prev[k];
      if (
        old &&
        !entry.removed &&
        entry.overrideW === undefined &&
        old.overrideW !== undefined &&
        old.overrideH !== undefined
      ) {
        const oldDeg = old.rotDeg === 0 || old.rotDeg === 90 || old.rotDeg === 180 || old.rotDeg === 270
          ? old.rotDeg
          : old.rotated ? 90 : 0;
        const newDeg = entry.rotDeg === 0 || entry.rotDeg === 90 || entry.rotDeg === 180 || entry.rotDeg === 270
          ? entry.rotDeg
          : entry.rotated ? 90 : 0;
        const swapped = (oldDeg === 90 || oldDeg === 270) !== (newDeg === 90 || newDeg === 270);
        next[k] = {
          ...entry,
          overrideW: swapped ? old.overrideH : old.overrideW,
          overrideH: swapped ? old.overrideW : old.overrideH,
          ...(old.overrideName ? { overrideName: old.overrideName } : {}),
        };
      } else {
        next[k] = entry;
      }
    }
    return next;
  };

  useEffect(() => {
    if (selectedSpareKeys.size === 0) return;
    const valid = new Set<string>();
    for (const g of groups) {
      for (const s of g.sheets) {
        for (const p of s.placed) {
          if (p.instanceKey && selectedSpareKeys.has(p.instanceKey) && isSpareToeKickPart(p.part)) {
            valid.add(p.instanceKey);
          }
        }
      }
    }
    if (valid.size !== selectedSpareKeys.size) {
      setSelectedSpareKeys(valid);
    }
  }, [groups, selectedSpareKeys]);

  useEffect(() => {
    if (!selectedPlacedKey && selectedSpareKeys.size === 0 && selectedGroupKeys.size === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === "Escape") {
        setSelectedPlacedKey(null);
        setSelectedGroupKeys(new Set());
        setSelectedSpareKeys(new Set());
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) return;
        if (selectedSpareKeys.size > 0 && setManualSheetPlacements) {
          e.preventDefault();
          deleteSelectedSpareKicksBulk();
          return;
        }
        if (selectedGroupInfo && selectedGroupInfo.spareKeys.length > 0 && !selectedGroupInfo.isFrozen && setManualSheetPlacements) {
          e.preventDefault();
          const { sheet, spareKeys } = selectedGroupInfo;
          const byKey = new Map(sheet.placed.filter((p) => p.instanceKey).map((p) => [p.instanceKey!, p]));
          pushUndoSnapshot();
          setManualSheetPlacements((prev) => {
            const next = { ...prev };
            for (const k of spareKeys) {
              const p = byKey.get(k);
              if (!p) continue;
              next[k] = { sheetIndex: sheet.index, x: p.x, y: p.y, rotated: p.rotated, removed: true };
            }
            return next;
          });
          setSelectedGroupKeys(new Set());
          setSelectedPlacedKey(null);
          emitToast(`Removed ${spareKeys.length} extra toe kick${spareKeys.length === 1 ? "" : "s"} — leftover remnants restored.`, "ok");
          return;
        }
        if (selectedPlacement && isSpareToeKickPart(selectedPlacement.placed.part) && setManualSheetPlacements) {
          e.preventDefault();
          const { sheet, placed } = selectedPlacement;
          const key = placed.instanceKey;
          if (!key) return;
          pushUndoSnapshot();
          setManualSheetPlacements((prev) => ({
            ...prev,
            [key]: {
              sheetIndex: sheet.index,
              x: placed.x,
              y: placed.y,
              rotated: placed.rotated,
              removed: true,
            },
          }));
          setSelectedPlacedKey(null);
          emitToast(`Removed ${placed.part.name} — leftover remnant restored.`, "ok");
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedPlacedKey, selectedSpareKeys, selectedGroupKeys, selectedGroupInfo, selectedPlacement, setManualSheetPlacements, groups, cutState]);

  useEffect(() => {
    if (!onSummaryChange) return;
    if (cabinets.length === 0 && panels.length === 0) {
      onSummaryChange(null);
      return;
    }
    if (groups.length === 0) {
      if (uncutNestableParts.length === 0) onSummaryChange({ sheets: 0, avgUtil: 0 });
      return;
    }
    const sheets = groups.reduce((a, g) => a + g.sheets.length, 0);
    const avg = weightedGroupsAvgUtil(groups, settings);
    onSummaryChange({ sheets, avgUtil: avg });
  }, [cabinets.length, panels.length, groups, settings, uncutNestableParts.length, onSummaryChange]);

  const conservation = useMemo(() => {
    if (prog.running || !groups.length || cutState.frozenSheets.length > 0) return null;
    return verifyNestConservation(groups, uncutNestableParts);
  }, [prog.running, groups, cutState.frozenSheets.length, uncutNestableParts]);

  if (cabinets.length === 0 && panels.length === 0) {
    return (
      <div className="cad-pane flex flex-1 min-h-0 items-center justify-center p-6">
        <Empty title="Nothing to nest" sub="Add cabinets (or raw panels), then generate optimized sheet layouts with live progress and offcut detection." icon={<PackageOpen size={26} />} />
      </div>
    );
  }

  const sheetsTotal = visibleGroups.reduce((a, g) => a + g.sheets.length, 0);
  const frozenSheetsTotal = visibleGroups.reduce(
    (a, g) => a + g.sheets.filter((s) => isSheetFrozen(cutState, g.key, s.index)).length,
    0,
  );
  const uncutSheetsTotal = sheetsTotal - frozenSheetsTotal;
  const autoBitCounts = visibleGroups.reduce(
    (acc, g) => {
      g.sheets.forEach((s) => {
        if (s.recommendedCutBitMm === 6) {
          acc.hasAny = true;
          acc.count6 += 1;
        } else if (s.recommendedCutBitMm === 4) {
          acc.hasAny = true;
          acc.count4 += 1;
        } else if (s.recommendedCutBitMm === 3) {
          acc.hasAny = true;
          acc.count3 += 1;
        }
      });
      return acc;
    },
    { hasAny: false, count6: 0, count4: 0, count3: 0 },
  );
  const avgUtil = weightedGroupsAvgUtil(visibleGroups, settings);
  const unplaced = visibleGroups.reduce((a, g) => a + g.unplaced, 0);
  const deferredEntries = visibleGroups.flatMap((g) => (g.deferredParts ?? []).map((u) => ({ ...u, matId: g.matId })));
  const deferredTotal = deferredEntries.length;
  const deferredSheetsSaved = visibleGroups.reduce((a, g) => a + (g.kickCapSheetsSaved ?? 0), 0);
  const deferredRows = (() => {
    const map = new Map<string, { cabName: string; name: string; matLabel: string; thickness: number; w: number; h: number; qty: number }>();
    for (const u of deferredEntries) {
      const matLabel = partMatName(settings, { material: u.material, matId: u.matId });
      const key = `${u.cabName}|${u.name}|${matLabel}|${u.thickness}|${u.w}|${u.h}`;
      const existing = map.get(key);
      if (existing) existing.qty += 1;
      else map.set(key, { cabName: u.cabName, name: u.name, matLabel, thickness: u.thickness, w: u.w, h: u.h, qty: 1 });
    }
    return [...map.values()];
  })();
  const activeGap = settings.partClearance || settings.bitDiameter * 1.05;
  const minSheetsByGroup = visibleGroups.reduce((sum, g) => {
    const refSheet = g.sheets.find((s) => !s.isOffcut) ?? g.sheets[0];
    const sw = Math.max(1, (refSheet?.sheetW || settings.sheetW) - 2 * settings.sheetMargin);
    const sh = Math.max(1, (refSheet?.sheetH || settings.sheetH) - 2 * settings.sheetMargin);
    const packSheetArea = (sw + activeGap) * (sh + activeGap);
    const groupPackArea = g.sheets.reduce(
      (a, s) => a + s.placed.reduce((pa, pp) => pa + (pp.w + activeGap) * (pp.h + activeGap), 0),
      0,
    );
    return sum + groupPackArea / packSheetArea;
  }, 0);
  const rotLockedNonGrain = nestedParts.reduce((count, p) => {
    if (p.skipNest || p.grain || !p.noRotate) return count;
    const isSolid = p.material === "plywood" && plyMaterialById(settings, p.matId ?? null).solid === true;
    return isSolid || settings.ignoreNoRotate ? count : count + p.qty;
  }, 0);
  const strategyProgress = prog.strategyTotal
    ? (prog.strategyDone ?? 0) / prog.strategyTotal
    : 0;
  const pct = prog.running
    ? prog.total
      ? Math.min(99, Math.round(((prog.done + strategyProgress) / prog.total) * 100))
      : 8
    : groups.length > 0
      ? 100
      : 0;

  /* ---- per-sheet (per-board) DXF selection ---- */
  const sheetKey = (g: NestGroup, s: Sheet) => `${g.key}#${s.index}`;
  const allSheetKeys = visibleGroups.flatMap((g) => g.sheets.map((s) => sheetKey(g, s)));
  const selectedRefs = visibleGroups.flatMap((g) =>
    g.sheets.filter((s) => selSheets.has(sheetKey(g, s))).map((sheet) => ({ key: g.key, sheet })),
  );
  const previewRefs = visibleGroups.flatMap((g) =>
    g.sheets.map((sheet) => ({
      key: sheetKey(g, sheet),
      sheet,
      label: `${groupLabel(g.key)} · ${g.thickness}mm`,
    })),
  );
  const offcutInventory = visibleGroups.flatMap((group) => group.sheets.flatMap((sheet) =>
    sheet.offcuts.map((offcut) => ({ group, sheet, offcut })),
  ));
  const rankedOffcuts = [...offcutInventory].sort((a, b) => b.offcut.w * b.offcut.h - a.offcut.w * a.offcut.h);
  const reusableOffcutArea = offcutInventory.reduce((area, item) => area + item.offcut.w * item.offcut.h, 0);
  const largestOffcut = rankedOffcuts[0]?.offcut;
  const exportOffcutInventory = () => {
    const rows = [
      ["Material", "Thickness (mm)", "Source sheet", "Sheet width (mm)", "Sheet height (mm)", "Left (mm)", "Bottom (mm)", "Width (mm)", "Height (mm)", "Area (m2)"],
      ...offcutInventory.map(({ group, sheet, offcut }) => [
        groupLabel(group.key),
        group.thickness,
        sheet.index + 1,
        sheet.sheetW,
        sheet.sheetH,
        Math.round((settings.sheetMargin + offcut.x) * 10) / 10,
        Math.round((settings.sheetMargin + offcut.y) * 10) / 10,
        Math.round(offcut.w * 10) / 10,
        Math.round(offcut.h * 10) / 10,
        (offcut.w * offcut.h / 1e6).toFixed(3),
      ]),
    ];
    download("reusable_offcuts.csv", rows.map((row) => row.map(csvCell).join(",")).join("\r\n"), "text/csv");
  };
  const toggleSheet = (key: string) =>
    setSelSheets((prev) => {
      const n = new Set(prev);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });
  const setAllSheets = (on: boolean) => setSelSheets(new Set(on ? allSheetKeys : []));
  const exportSelected = (labels: boolean) => {
    if (!selectedRefs.length) return;
    const refsToExport = includeCutInExport
      ? selectedRefs
      : selectedRefs.filter((ref) => !isSheetKeyCut(cutState, sheetKeyOf(ref.key, ref.sheet.index)));
    if (!refsToExport.length) {
      emitToast("All selected sheets are marked Cut — check 'Include cut sheets' to export them.", "warn");
      return;
    }
    const origin = settings.cncSimulation?.origin ?? "bottom-left";
    const margin = Math.max(0, settings.sheetMargin ?? 0);
    let tightMarginCount = 0;
    for (const ref of refsToExport) {
      const grp = groups.find((g) => g.key === ref.key);
      const cp = resolveSheetCutParams(ref.sheet, settings);
      const audit = auditSheetPlacementsDetailed(ref.sheet, {
        margin,
        clearance: cp.gapMm,
        origin,
        clampAxis: grp?.clampAxis ?? (settings.nestDirection === "Y" ? "Y" : "X"),
        bitDiameter: cp.bitMm,
      });
      if (!audit.isValid) {
        const msg = `DXF export blocked: Sheet #${ref.sheet.index + 1} has ${audit.totalConflicts} red part${audit.totalConflicts === 1 ? "" : "s"} outside margins or overlapping.`;
        emitToast(msg, "err");
        setProg((p) => ({ ...p, phase: msg }));
        return;
      }
      if (audit.hasTightMarginWarning) tightMarginCount++;
    }
    const labelCfg = labels ? (settings.dxfLabelOptions ?? true) : false;
    const dxf = buildDxfFromSheets(refsToExport, settings, labelCfg);
    downloadRaw(`nested_selected${labels ? "" : "_nolabel"}.dxf`, dxf);
    if (tightMarginCount > 0) {
      emitToast(`Exported ${refsToExport.length} sheet(s) — ${tightMarginCount} back sheet(s) use reduced edge margin. Verify clamps before cutting.`, "warn");
    }
    setProg((p) => ({ ...p, phase: `Exported ${refsToExport.length} selected sheet(s) to DXF${labels ? "" : " (no labels)"}.` }));
  };

  const pushUndoSnapshot = () => {
    setManualUndoStack((stack) => [...stack.slice(-19), { ...manualSheetPlacements }]);
    setManualRedoStack([]);
  };

  const undoManualPlacement = () => {
    if (!setManualSheetPlacements || manualUndoStack.length === 0) return;
    const prev = manualUndoStack[manualUndoStack.length - 1];
    setManualRedoStack((stack) => [...stack.slice(-19), { ...manualSheetPlacements }]);
    setManualUndoStack((stack) => stack.slice(0, -1));
    setManualSheetPlacements(() => prev);
    emitToast("Undid last nesting change.", "ok");
  };

  const redoManualPlacement = () => {
    if (!setManualSheetPlacements || manualRedoStack.length === 0) return;
    const next = manualRedoStack[manualRedoStack.length - 1];
    setManualUndoStack((stack) => [...stack.slice(-19), { ...manualSheetPlacements }]);
    setManualRedoStack((stack) => stack.slice(0, -1));
    setManualSheetPlacements(() => next);
    emitToast("Redid nesting change.", "ok");
  };

  const commitPlacedMove = (
    instanceKey: string,
    sheetIndex: number,
    x: number,
    y: number,
    rotated: boolean,
    xform?: { rotDeg?: RotDeg; mirrorX?: boolean; mirrorY?: boolean },
  ) => {
    if (!setManualSheetPlacements) return;
    if (isFrozenPlacedPartKey(cutState.frozenSheets, instanceKey)) {
      emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut Parts to unlock.", "warn");
      return;
    }
    if (cncLockedInstanceKeys.has(instanceKey)) {
      emitToast("This part is locked in CNC Output — unlock it there before moving or rotating.", "warn");
      return;
    }
    const rotDeg: RotDeg = xform?.rotDeg ?? (rotated ? 90 : 0);
    const nextRot = rotDeg === 90 || rotDeg === 270;
    let safeX = roundMm2(x);
    let safeY = roundMm2(y);

    // Enforce safe margins and minimum cut-bit spacing (bitDiameter + 0.01 mm) on the active sheet.
    let targetSheet: Sheet | null = null;
    let targetClampAxis: "X" | "Y" = settings.nestDirection === "Y" ? "Y" : "X";
    let targetIdx = -1;
    for (const grp of groups) {
      for (const sh of grp.sheets) {
        if (sh.index !== sheetIndex) continue;
        const foundIdx = sh.placed.findIndex((p) => p.instanceKey === instanceKey);
        if (foundIdx !== -1) {
          targetSheet = sh;
          targetClampAxis = grp.clampAxis ?? (settings.nestDirection === "Y" ? "Y" : "X");
          targetIdx = foundIdx;
          break;
        }
      }
      if (targetSheet) break;
    }

    let pushedMoves: PushedNeighborMove[] = [];
    if (!freeDragEnabled && targetSheet && targetIdx !== -1) {
      const moving = targetSheet.placed[targetIdx];
      const cp = resolveSheetCutParams(targetSheet, settings);
      const dimsSwap = nextRot !== moving.rotated;
      const lockedIndices = new Set<number>();
      targetSheet.placed.forEach((pp, idx) => {
        if (idx === targetIdx) return;
        const pk = pp.instanceKey;
        if (pk && (cncLockedInstanceKeys.has(pk) || isFrozenPlacedPartKey(cutState.frozenSheets, pk))) {
          lockedIndices.add(idx);
        }
      });
      const solved = solveManualMoveWithPush(
        targetSheet,
        targetIdx,
        safeX,
        safeY,
        {
          margin: settings.sheetMargin ?? 0,
          clearance: cp.gapMm,
          origin: settings.cncSimulation?.origin ?? "bottom-left",
          clampAxis: targetClampAxis,
          bitDiameter: cp.bitMm,
        },
        {
          w: dimsSwap ? moving.h : moving.w,
          h: dimsSwap ? moving.w : moving.h,
          rotated: nextRot,
          rotDeg,
          mirrorX: xform?.mirrorX,
          mirrorY: xform?.mirrorY,
          fallbackX: moving.x,
          fallbackY: moving.y,
          lockedIndices,
          allowPush: autoPushEnabled,
        },
      );
      safeX = solved.x;
      safeY = solved.y;
      pushedMoves = solved.pushed;
      if (solved.blocked) {
        emitToast(`No open space fits on this sheet while keeping ${solved.minGapMm.toFixed(2)}mm cut-bit spacing.`, "warn");
        return;
      }
      if (solved.mode === "pushed" && pushedMoves.length > 0) {
        emitToast(
          `Moved & slid ${pushedMoves.length} part${pushedMoves.length === 1 ? "" : "s"} aside (${solved.minGapMm.toFixed(2)}mm gap kept).`,
          "ok",
        );
      } else if (solved.mode === "relocated") {
        emitToast(`Placed in nearest open spot (${solved.minGapMm.toFixed(2)}mm gap kept).`, "ok");
      }
    }

    pushUndoSnapshot();
    const basePatch: ManualSheetPlacementMap = {
      [instanceKey]: {
        sheetIndex,
        x: safeX,
        y: safeY,
        rotated: nextRot,
        rotDeg,
        ...(xform?.mirrorX ? { mirrorX: true } : {}),
        ...(xform?.mirrorY ? { mirrorY: true } : {}),
      },
    };
    if (targetSheet) {
      for (const pm of pushedMoves) {
        const orig = targetSheet.placed[pm.index];
        const pKey = pm.instanceKey ?? orig?.instanceKey;
        if (!pKey || !orig) continue;
        basePatch[pKey] = {
          sheetIndex,
          x: pm.x,
          y: pm.y,
          rotated: orig.rotated,
          ...(orig.rotDeg !== undefined ? { rotDeg: orig.rotDeg } : {}),
          ...(orig.mirrorX ? { mirrorX: true } : {}),
          ...(orig.mirrorY ? { mirrorY: true } : {}),
        };
      }
      const spaced = applyAutoSpaceToPatch(targetSheet, basePatch, new Set([instanceKey]), targetClampAxis, !freeDragEnabled);
      setManualSheetPlacements((prev) => mergePatchPreservingSpareOverrides(prev, spaced.patch));
      if (freeDragEnabled && spaced.autoMovedCount > 0) {
        emitToast(
          spaced.allClear
            ? `Auto-spaced ${spaced.autoMovedCount} part${spaced.autoMovedCount === 1 ? "" : "s"} (${spaced.minGapMm.toFixed(2)}mm gap · ${spaced.marginMm.toFixed(2)}mm border).`
            : `Moved ${spaced.autoMovedCount} part${spaced.autoMovedCount === 1 ? "" : "s"} — ${spaced.stillCollidingCount + spaced.stillOutOfBoundsCount} still tight for ${spaced.minGapMm.toFixed(2)}mm gap.`,
          spaced.allClear ? "ok" : "warn",
        );
      }
      return;
    }
    setManualSheetPlacements((prev) => mergePatchPreservingSpareOverrides(prev, basePatch));
  };

  /** Applies post-move minimum-displacement auto-spacing (>= bit + 0.01mm) & border margins without renesting. */
  const applyAutoSpaceToPatch = (
    sheet: Sheet,
    incomingPatch: ManualSheetPlacementMap,
    anchorKeys: ReadonlySet<string>,
    clampAxis: "X" | "Y" = settings.nestDirection === "Y" ? "Y" : "X",
    enforceSheetBounds = true,
  ) => {
    const normalizedSheet: Sheet = {
      ...sheet,
      sheetW: sheet.sheetW || settings.sheetW,
      sheetH: sheet.sheetH || settings.sheetH,
      placed: sheet.placed.map((p) => {
        const entry = p.instanceKey ? incomingPatch[p.instanceKey] : undefined;
        if (!entry) return p;
        const rotDeg: RotDeg = entry.rotDeg ?? (entry.rotated ? 90 : 0);
        const nextRot = rotDeg === 90 || rotDeg === 270;
        const dimsSwap = nextRot !== p.rotated;
        return {
          ...p,
          x: entry.x,
          y: entry.y,
          w: dimsSwap ? p.h : p.w,
          h: dimsSwap ? p.w : p.h,
          rotated: nextRot,
          rotDeg,
          mirrorX: entry.mirrorX ? true : undefined,
          mirrorY: entry.mirrorY ? true : undefined,
        };
      }),
    };
    const target = resolveSheetTargetSpacing(normalizedSheet, settings, clampAxis);
    const lockedIndices = new Set<number>();
    const anchorIndices = new Set<number>();
    normalizedSheet.placed.forEach((p, idx) => {
      const pk = p.instanceKey;
      if (!pk) return;
      if (cncLockedInstanceKeys.has(pk) || isFrozenPlacedPartKey(cutState.frozenSheets, pk)) {
        lockedIndices.add(idx);
      } else if (anchorKeys.has(pk)) {
        anchorIndices.add(idx);
      }
    });
    const res = autoSpaceSheetPlacements(normalizedSheet, {
      baseMargin: target.baseMargin,
      bitDiameter: target.bitMm,
      clearance: target.minGapMm,
      origin: settings.cncSimulation?.origin ?? "bottom-left",
      clampAxis,
      anchorIndices,
      lockedIndices,
      enforceSheetBounds,
    });
    const nextPatch: ManualSheetPlacementMap = { ...incomingPatch };
    let autoMovedCount = 0;
    for (const idx of res.movedIndices) {
      const np = res.placed[idx];
      if (!np?.instanceKey) continue;
      const deg = effectiveRotDeg(np);
      nextPatch[np.instanceKey] = {
        sheetIndex: sheet.index,
        x: np.x,
        y: np.y,
        rotated: deg === 90 || deg === 270,
        rotDeg: deg,
        ...(np.mirrorX ? { mirrorX: true } : {}),
        ...(np.mirrorY ? { mirrorY: true } : {}),
      };
      autoMovedCount += 1;
    }
    return {
      patch: nextPatch,
      autoMovedCount,
      minGapMm: res.minGapMm,
      marginMm: res.marginMm,
      allClear: res.allClear,
      stillCollidingCount: res.stillCollidingCount,
      stillOutOfBoundsCount: res.stillOutOfBoundsCount,
    };
  };

  const handleMirrorSheet = (sheet: Sheet, axis: "x" | "y") => {
    if (!setManualSheetPlacements) return;
    if (sheet.placed.some((p) => isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey)) || (sheet.key && isSheetFrozen(cutState, sheet.key, sheet.index))) {
      emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut Parts to unlock.", "warn");
      return;
    }
    const normalizedSheet: Sheet = {
      ...sheet,
      sheetW: sheet.sheetW || settings.sheetW,
      sheetH: sheet.sheetH || settings.sheetH,
    };
    const res = buildSheetMirrorPatch(normalizedSheet, axis, settings.sheetMargin, {
      flipPartFlags: false,
      lockedInstanceKeys: cncLockedInstanceKeys,
    });
    if (res.mirroredCount === 0) {
      emitToast(`No parts found to rearrange on Sheet #${sheet.index + 1}.`, "warn");
      return;
    }
    pushUndoSnapshot();
    const spaced = applyAutoSpaceToPatch(normalizedSheet, res.patch, new Set(), settings.nestDirection === "Y" ? "Y" : "X", true);
    setManualSheetPlacements((prev) => mergePatchPreservingSpareOverrides(prev, spaced.patch));
    emitToast(
      `Rearranged Sheet #${sheet.index + 1} ${axis === "x" ? "horizontally (X)" : "vertically (Y)"} (${res.mirroredCount} parts · ${spaced.minGapMm.toFixed(2)}mm gap).`,
      spaced.allClear ? "ok" : "warn",
    );
  };

  const handleChangeSheetCutBit = (sheet: Sheet, targetBitMm: 4 | 6) => {
    const sourceGroups = savedSnap?.groups?.length ? savedSnap.groups : prog.groups;
    if (!sourceGroups.length) return;
    if (sheet.placed.some((p) => isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey)) || (sheet.key && isSheetFrozen(cutState, sheet.key, sheet.index))) {
      emitToast("This board is marked Cut (Frozen) — unmark before changing its cutter.", "warn");
      return;
    }
    const res = applyManualSheetCutBit(sheet, targetBitMm, effectiveNestSettings);
    if (!res.ok) {
      emitToast(res.reason ?? "Cannot switch cutter on this sheet.", "err");
      return;
    }
    const nextGroups = sourceGroups.map((grp) => ({
      ...grp,
      sheets: grp.sheets.map((s) => {
        const sameGroup =
          s.key && sheet.key
            ? s.key === sheet.key
            : s.material === sheet.material && s.thickness === sheet.thickness;
        return sameGroup && s.index === sheet.index ? res.sheet : s;
      }),
    }));
    const movedKeys = new Set<string>();
    const prevByKey = new Map(sheet.placed.map((p) => [p.instanceKey, p]));
    for (const np of res.sheet.placed) {
      if (!np.instanceKey) continue;
      const pp = prevByKey.get(np.instanceKey);
      if (pp && (Math.abs(np.x - pp.x) > 0.01 || Math.abs(np.y - pp.y) > 0.01 || np.rotated !== pp.rotated)) {
        movedKeys.add(np.instanceKey);
      }
    }
    if (movedKeys.size > 0 && setManualSheetPlacements) {
      setManualSheetPlacements((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const k of movedKeys) {
          if (k in next) {
            delete next[k];
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }
    // Immediately update live UI state so the cutter badge, tool number, margins, and shift room refresh right away.
    setProg((p) => ({ ...p, groups: nextGroups }));
    if (savedSnap) {
      persistSnapshot(nextGroups, savedSnap.partsSig, savedSnap.settingsSig, savedSnap.matKey, savedSnap.skipNestSig);
    } else {
      persistSnapshot(nextGroups, partsSig, nestSettingsSig, matSelEff, currentSkipSig);
    }
    const toastNote = movedKeys.size > 0 ? ` — spacing & edge margin adjusted to Ø${targetBitMm}mm` : "";
    emitToast(
      `Sheet #${sheet.index + 1} switched to Ø${targetBitMm}mm${res.sheet.assignedCutToolNumber ? ` (T${res.sheet.assignedCutToolNumber})` : ""}${toastNote} — regenerate CNC output before cutting.`,
      "ok",
    );
  };

  const handleLargestBottomLeft = (sheet: Sheet) => {
    if (!setManualSheetPlacements) return;
    if (sheet.placed.some((p) => isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey)) || (sheet.key && isSheetFrozen(cutState, sheet.key, sheet.index))) {
      emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut Parts to unlock.", "warn");
      return;
    }
    const normalizedSheet: Sheet = {
      ...sheet,
      sheetW: sheet.sheetW || settings.sheetW,
      sheetH: sheet.sheetH || settings.sheetH,
    };
    const res = buildLargestBottomLeftPatch(normalizedSheet, settings.sheetMargin, settings.nestFrom, {
      lockedInstanceKeys: cncLockedInstanceKeys,
    });
    if (res.blockedByLockedCount > 0) {
      emitToast(
        `Cannot flip Sheet #${sheet.index + 1} — ${res.blockedByLockedCount} part${res.blockedByLockedCount === 1 ? "" : "s"} locked in CNC Output.`,
        "warn",
      );
      return;
    }
    if (!res.flipped) {
      emitToast(
        `Sheet #${sheet.index + 1}: largest part${res.targetName ? ` (${res.targetName})` : ""} is already closest to bottom-left.`,
        "ok",
      );
      return;
    }
    // Re-normalize drawer side grooves on the flipped layout so grooves keep facing visual top/right.
    const flippedSheet: Sheet = {
      ...normalizedSheet,
      placed: normalizedSheet.placed.map((p) => {
        const entry = p.instanceKey ? res.patch[p.instanceKey] : undefined;
        return entry ? { ...p, x: entry.x, y: entry.y } : p;
      }),
    };
    const grooveFix = buildDrawerGrooveFixPatch(flippedSheet, settings.nestFrom);
    const mergedPatch: ManualSheetPlacementMap = { ...res.patch, ...grooveFix.patch };
    const spaced = applyAutoSpaceToPatch(normalizedSheet, mergedPatch, new Set(), settings.nestDirection === "Y" ? "Y" : "X", true);
    pushUndoSnapshot();
    setManualSheetPlacements((prev) => mergePatchPreservingSpareOverrides(prev, spaced.patch));
    const axisLabel = res.flipX && res.flipY ? "X+Y" : res.flipX ? "X" : "Y";
    emitToast(
      `Flipped Sheet #${sheet.index + 1} (${axisLabel}, parts kept un-mirrored) to place ${res.targetName || "largest part"} bottom-left · ${spaced.minGapMm.toFixed(2)}mm gap.`,
      spaced.allClear ? "ok" : "warn",
    );
  };

  const handleGroupMove = (sheet: Sheet, keys: ReadonlySet<string>, dx: number, dy: number) => {
    if (!setManualSheetPlacements || keys.size === 0) return;
    if (sheet.placed.some((p) => p.instanceKey && keys.has(p.instanceKey) && isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey)) || (sheet.key && isSheetFrozen(cutState, sheet.key, sheet.index))) {
      emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut Parts to unlock.", "warn");
      return;
    }
    const res = buildGroupMovePatch(sheet, keys, dx, dy, { lockedInstanceKeys: cncLockedInstanceKeys });
    if (res.count === 0) return;
    pushUndoSnapshot();
    const spaced = applyAutoSpaceToPatch(sheet, res.patch, keys, settings.nestDirection === "Y" ? "Y" : "X", !freeDragEnabled);
    setManualSheetPlacements((prev) => mergePatchPreservingSpareOverrides(prev, spaced.patch));
    if (spaced.autoMovedCount > 0) {
      emitToast(
        spaced.allClear
          ? `Moved group & auto-spaced ${spaced.autoMovedCount} part${spaced.autoMovedCount === 1 ? "" : "s"} (${spaced.minGapMm.toFixed(2)}mm gap · ${spaced.marginMm.toFixed(2)}mm border).`
          : `Moved group — ${spaced.stillCollidingCount + spaced.stillOutOfBoundsCount} part${spaced.stillCollidingCount + spaced.stillOutOfBoundsCount === 1 ? "" : "s"} still need room for ${spaced.minGapMm.toFixed(2)}mm gap.`,
        spaced.allClear ? "ok" : "warn",
      );
    }
  };

  const handleGroupMirror = (sheet: Sheet, keys: ReadonlySet<string>, axis: "x" | "y", flipPartFlags: boolean) => {
    if (!setManualSheetPlacements || keys.size === 0) return;
    if (sheet.placed.some((p) => p.instanceKey && keys.has(p.instanceKey) && isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey)) || (sheet.key && isSheetFrozen(cutState, sheet.key, sheet.index))) {
      emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut Parts to unlock.", "warn");
      return;
    }
    const res = buildGroupMirrorPatch(sheet, keys, axis, { flipPartFlags, lockedInstanceKeys: cncLockedInstanceKeys });
    if (res.count === 0) {
      emitToast("No movable parts selected to mirror.", "warn");
      return;
    }
    pushUndoSnapshot();
    const spaced = applyAutoSpaceToPatch(sheet, res.patch, keys, settings.nestDirection === "Y" ? "Y" : "X", !freeDragEnabled);
    setManualSheetPlacements((prev) => mergePatchPreservingSpareOverrides(prev, spaced.patch));
    emitToast(
      `Mirrored ${res.count} selected part${res.count === 1 ? "" : "s"} ${axis === "x" ? "horizontally (X)" : "vertically (Y)"}${flipPartFlags ? " (geometry flipped)" : " (positions rearranged)"} · ${spaced.minGapMm.toFixed(2)}mm gap kept.`,
      spaced.allClear ? "ok" : "warn",
    );
  };

  const handleGroupRotate = (sheet: Sheet, keys: ReadonlySet<string>) => {
    if (!setManualSheetPlacements || keys.size === 0) return;
    if (sheet.placed.some((p) => p.instanceKey && keys.has(p.instanceKey) && isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey)) || (sheet.key && isSheetFrozen(cutState, sheet.key, sheet.index))) {
      emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut Parts to unlock.", "warn");
      return;
    }
    const res = buildGroupRotatePatch(sheet, keys, { lockedInstanceKeys: cncLockedInstanceKeys });
    if (res.count === 0) {
      emitToast("No movable parts selected to rotate.", "warn");
      return;
    }
    pushUndoSnapshot();
    const spaced = applyAutoSpaceToPatch(sheet, res.patch, keys, settings.nestDirection === "Y" ? "Y" : "X", !freeDragEnabled);
    setManualSheetPlacements((prev) => mergePatchPreservingSpareOverrides(prev, spaced.patch));
    emitToast(
      `Rotated group of ${res.count} part${res.count === 1 ? "" : "s"} 90° CW · ${spaced.minGapMm.toFixed(2)}mm gap kept.${res.skippedGrainCount > 0 ? ` (${res.skippedGrainCount} grain-locked kept upright)` : ""}`,
      res.skippedGrainCount > 0 || !spaced.allClear ? "warn" : "ok",
    );
  };

  const handleGroupAlign = (sheet: Sheet, keys: ReadonlySet<string>, edge: "left" | "right" | "top" | "bottom") => {
    if (!setManualSheetPlacements || keys.size < 2) return;
    if (sheet.placed.some((p) => p.instanceKey && keys.has(p.instanceKey) && isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey)) || (sheet.key && isSheetFrozen(cutState, sheet.key, sheet.index))) {
      emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut Parts to unlock.", "warn");
      return;
    }
    const res = buildGroupAlignPatch(sheet, keys, edge, { lockedInstanceKeys: cncLockedInstanceKeys });
    if (res.count < 2) return;
    pushUndoSnapshot();
    const spaced = applyAutoSpaceToPatch(sheet, res.patch, keys, settings.nestDirection === "Y" ? "Y" : "X", !freeDragEnabled);
    setManualSheetPlacements((prev) => mergePatchPreservingSpareOverrides(prev, spaced.patch));
    emitToast(
      `Aligned ${res.count} selected parts to group ${edge} edge · ${spaced.minGapMm.toFixed(2)}mm gap kept.`,
      spaced.allClear ? "ok" : "warn",
    );
  };

  const handleGroupReset = (sheet: Sheet, keys: ReadonlySet<string>) => {
    if (!setManualSheetPlacements || keys.size === 0) return;
    const toClear = [...keys].filter((k) => manualSheetPlacements[k] && !manualSheetPlacements[k]!.removed && !cncLockedInstanceKeys.has(k));
    if (toClear.length === 0) {
      emitToast("Selected parts are already at their nested positions.", "ok");
      return;
    }
    pushUndoSnapshot();
    setManualSheetPlacements((prev) => {
      const next = { ...prev };
      for (const k of toClear) delete next[k];
      return next;
    });
    emitToast(`Reset ${toClear.length} selected part${toClear.length === 1 ? "" : "s"} on Sheet #${sheet.index + 1}.`, "ok");
  };

  const handlePullSheetInside = (sheet: Sheet) => {
    if (!setManualSheetPlacements) return;
    if (sheet.placed.some((p) => isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey)) || (sheet.key && isSheetFrozen(cutState, sheet.key, sheet.index))) {
      emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut Parts to unlock.", "warn");
      return;
    }
    const spaced = applyAutoSpaceToPatch(sheet, {}, new Set(), settings.nestDirection === "Y" ? "Y" : "X", true);
    if (spaced.autoMovedCount === 0) {
      emitToast(
        spaced.allClear
          ? `Sheet #${sheet.index + 1} already meets ${spaced.minGapMm.toFixed(2)}mm spacing and ${spaced.marginMm.toFixed(2)}mm border margin.`
          : `Sheet #${sheet.index + 1} could not move locked or tightly packed parts further.`,
        spaced.allClear ? "ok" : "warn",
      );
      return;
    }
    pushUndoSnapshot();
    setManualSheetPlacements((prev) => mergePatchPreservingSpareOverrides(prev, spaced.patch));
    emitToast(
      spaced.allClear
        ? `Auto-spaced ${spaced.autoMovedCount} part${spaced.autoMovedCount === 1 ? "" : "s"} inside Sheet #${sheet.index + 1} (${spaced.minGapMm.toFixed(2)}mm gap · ${spaced.marginMm.toFixed(2)}mm border).`
        : `Adjusted ${spaced.autoMovedCount} part${spaced.autoMovedCount === 1 ? "" : "s"} on Sheet #${sheet.index + 1} — ${spaced.stillCollidingCount + spaced.stillOutOfBoundsCount} still need space.`,
      spaced.allClear ? "ok" : "warn",
    );
  };

  const handleResetSheet = (sheet: Sheet) => {
    if (!setManualSheetPlacements) return;
    if (sheet.placed.some((p) => isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey)) || (sheet.key && isSheetFrozen(cutState, sheet.key, sheet.index))) {
      emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut Parts to unlock.", "warn");
      return;
    }
    const sheetKeys = new Set(
      sheet.placed
        .map((p) => p.instanceKey)
        .filter((k): k is string => Boolean(k)),
    );
    let clearedCount = 0;
    for (const k of sheetKeys) {
      const entry = manualSheetPlacements[k];
      if (entry && !entry.removed) clearedCount += 1;
    }
    if (clearedCount === 0) {
      emitToast(`Sheet #${sheet.index + 1} has no manual edits to reset.`, "warn");
      return;
    }
    pushUndoSnapshot();
    setManualSheetPlacements((prev) => {
      const next: ManualSheetPlacementMap = {};
      for (const [k, v] of Object.entries(prev)) {
        if (sheetKeys.has(k) && !v.removed && !cncLockedInstanceKeys.has(k)) continue;
        next[k] = v;
      }
      return next;
    });
    if (selectedPlacedKey && sheetKeys.has(selectedPlacedKey)) {
      setSelectedPlacedKey(null);
    }
    emitToast(`Reset ${clearedCount} manual edit${clearedCount === 1 ? "" : "s"} on Sheet #${sheet.index + 1}.`, "ok");
  };

  const handleResetAllSheets = () => {
    if (!setManualSheetPlacements || movedManualCount === 0) return;
    pushUndoSnapshot();
    const count = movedManualCount;
    setManualSheetPlacements((prev) => {
      const next: ManualSheetPlacementMap = {};
      for (const [k, v] of Object.entries(prev)) {
        if (v.removed || cncLockedInstanceKeys.has(k)) next[k] = v;
      }
      return next;
    });
    setSelectedPlacedKey(null);
    setConfirmResetAllManual(false);
    emitToast(`Reset ${count} manual edit${count === 1 ? "" : "s"} across all sheets.`, "ok");
  };

  const handleSwapPlacedParts = (sourceKey: string, targetKey: string) => {
    if (!setManualSheetPlacements) return;
    if (isFrozenPlacedPartKey(cutState.frozenSheets, sourceKey) || isFrozenPlacedPartKey(cutState.frozenSheets, targetKey)) {
      emitToast("Cannot swap parts on a frozen Cut sheet — unmark and click Re-nest Uncut Parts to unlock.", "warn");
      setSwapArmedKey(null);
      return;
    }
    if (cncLockedInstanceKeys.has(sourceKey) || cncLockedInstanceKeys.has(targetKey)) {
      emitToast("Cannot swap a part locked in CNC Output — unlock it there first.", "warn");
      setSwapArmedKey(null);
      return;
    }
    const res = buildSwapPlacementUpdate(groups, sourceKey, targetKey, settings);
    if (!res.ok) {
      emitToast(res.reason, "warn");
      return;
    }
    pushUndoSnapshot();
    setManualSheetPlacements((prev) => mergePatchPreservingSpareOverrides(prev, res.patch));
    setSwapArmedKey(null);
    setSelectedPlacedKey(sourceKey);
    emitToast(res.hasWarning && res.warningDetail ? `${res.message} ${res.warningDetail}` : res.message, res.hasWarning ? "warn" : "ok");
  };

  const handleMovePartToSheet = (sourceKey: string, targetSheetIndex: number) => {
    if (!setManualSheetPlacements) return;
    if (isFrozenPlacedPartKey(cutState.frozenSheets, sourceKey)) {
      emitToast("Cannot move a part from a frozen Cut sheet — unmark and click Re-nest Uncut Parts to unlock.", "warn");
      return;
    }
    if (cncLockedInstanceKeys.has(sourceKey)) {
      emitToast("Cannot move a part locked in CNC Output — unlock it there first.", "warn");
      return;
    }
    const srcGrp = groups.find((grp) => grp.sheets.some((sh) => sh.placed.some((p) => p.instanceKey === sourceKey)));
    if (srcGrp && isSheetFrozen(cutState, srcGrp.key, targetSheetIndex)) {
      emitToast(`Sheet #${targetSheetIndex + 1} is marked Cut (Frozen) — unmark it before moving parts there.`, "warn");
      return;
    }
    const res = buildMovePartToSheetUpdate(groups, sourceKey, targetSheetIndex, settings);
    if (!res.ok) {
      emitToast(res.reason, "warn");
      return;
    }
    pushUndoSnapshot();
    setManualSheetPlacements((prev) => mergePatchPreservingSpareOverrides(prev, res.patch));
    setSwapArmedKey(null);
    setSelectedPlacedKey(sourceKey);
    if (srcGrp) {
      setTargetSheetKey(`${srcGrp.key}#${res.targetSheetIndex}`);
    }
    emitToast(
      res.hasWarning && res.warningDetail ? `${res.message} ${res.warningDetail}` : res.message,
      res.hasWarning ? "warn" : "ok",
    );
  };

  const handleShiftSheet = (sheet: Sheet) => {
    if (!setManualSheetPlacements) return;
    if (sheet.placed.some((p) => isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey)) || (sheet.key && isSheetFrozen(cutState, sheet.key, sheet.index))) {
      emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut Parts to unlock.", "warn");
      return;
    }
    const { dx, dy, slack } = computeSafeWholeSheetShift(
      sheet,
      settings,
      NEST_SHIFT_HEADROOM_MM,
      NEST_SHIFT_HEADROOM_MM,
    );
    if (dx <= 0 && dy <= 0) {
      emitToast(`Sheet #${sheet.index + 1} is already at the ${slack.minEdge}mm safe edge — 0mm shift room left.`, "warn");
      return;
    }
    const patch: ManualSheetPlacementMap = {};
    let movedCount = 0;
    for (const p of sheet.placed) {
      if (!p.instanceKey || cncLockedInstanceKeys.has(p.instanceKey)) continue;
      const deg = effectiveRotDeg(p);
      patch[p.instanceKey] = {
        sheetIndex: sheet.index,
        x: Math.floor((p.x + dx) * 100) / 100,
        y: Math.floor((p.y + dy) * 100) / 100,
        rotated: deg === 90 || deg === 270,
        rotDeg: deg,
        ...(p.mirrorX ? { mirrorX: true } : {}),
        ...(p.mirrorY ? { mirrorY: true } : {}),
      };
      movedCount += 1;
    }
    if (movedCount === 0) {
      emitToast(`No movable parts found on Sheet #${sheet.index + 1}.`, "warn");
      return;
    }
    pushUndoSnapshot();
    setManualSheetPlacements((prev) => mergePatchPreservingSpareOverrides(prev, patch));
    const partial = dx + 1e-4 < NEST_SHIFT_HEADROOM_MM || dy + 1e-4 < NEST_SHIFT_HEADROOM_MM;
    emitToast(
      `Shifted Sheet #${sheet.index + 1} by +${dx}mm X / +${dy}mm Y (${movedCount} parts, ${slack.minEdge}mm min edge).${partial ? " Clamped to safe sheet limit." : ""}`,
      partial ? "warn" : "ok",
    );
  };

  const handleFixSheetDrawerGrooves = (sheet: Sheet) => {
    if (!setManualSheetPlacements) return;
    if (sheet.placed.some((p) => isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey)) || (sheet.key && isSheetFrozen(cutState, sheet.key, sheet.index))) {
      emitToast("This board is marked Cut (Frozen) — use Frozen Sheets modal to fix drawer grooves.", "warn");
      return;
    }
    const { patch, fixedCount } = buildDrawerGrooveFixPatch(sheet, settings.nestFrom);
    if (fixedCount === 0) {
      emitToast(`Sheet #${sheet.index + 1}: all drawer side grooves already face visual top or right.`, "ok");
      return;
    }
    pushUndoSnapshot();
    setManualSheetPlacements((prev) => mergePatchPreservingSpareOverrides(prev, patch));
    emitToast(`Flipped ${fixedCount} drawer side${fixedCount === 1 ? "" : "s"} 180° in place on Sheet #${sheet.index + 1}.`, "ok");
  };

  // Fast operator keyboard shortcuts when a nested part is selected
  useEffect(() => {
    if (!setManualSheetPlacements) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        if (manualUndoStack.length > 0) {
          e.preventDefault();
          undoManualPlacement();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && ((e.key.toLowerCase() === "z" && e.shiftKey) || e.key.toLowerCase() === "y")) {
        if (manualRedoStack.length > 0) {
          e.preventDefault();
          redoManualPlacement();
        }
        return;
      }

      if (e.key === "Escape") {
        if (swapArmedKey) {
          setSwapArmedKey(null);
          emitToast("Swap mode cancelled.", "ok");
          return;
        }
        if (selectedPlacedKey) setSelectedPlacedKey(null);
        return;
      }

      const keyLower = e.key.toLowerCase();
      const plainMod = !e.ctrlKey && !e.metaKey && !e.altKey;

      if (!selectedPlacement || !selectedPlacement.placed.instanceKey) {
        if (selectedGroupInfo && selectedGroupInfo.parts.length > 1) {
          if (selectedGroupInfo.isFrozen) return;
          if (keyLower === "r" && plainMod) {
            e.preventDefault();
            handleGroupRotate(selectedGroupInfo.sheet, selectedGroupKeys);
            return;
          }
          if (keyLower === "m" && plainMod) {
            e.preventDefault();
            handleGroupMirror(selectedGroupInfo.sheet, selectedGroupKeys, e.shiftKey ? "y" : "x", false);
            return;
          }
          if (keyLower === "f" && plainMod) {
            e.preventDefault();
            handleGroupMirror(selectedGroupInfo.sheet, selectedGroupKeys, e.shiftKey ? "y" : "x", true);
            return;
          }
          if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            const step = e.shiftKey ? 10 : 1;
            const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
            const dy = e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0;
            handleGroupMove(selectedGroupInfo.sheet, selectedGroupKeys, dx, dy);
            return;
          }
        }
        return;
      }
      const { group, sheet, placed } = selectedPlacement;
      const ikey = placed.instanceKey!;
      const lockedCut = isSheetFrozen(cutState, group.key, sheet.index) || isFrozenPlacedPartKey(cutState.frozenSheets, ikey);

      if ((keyLower === "m" || keyLower === "f") && plainMod) {
        e.preventDefault();
        if (lockedCut) {
          emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut Parts to unlock.", "warn");
          return;
        }
        const curDeg = effectiveRotDeg(placed);
        if (e.shiftKey) {
          commitPlacedMove(ikey, sheet.index, placed.x, placed.y, placed.rotated, {
            rotDeg: curDeg,
            mirrorX: placed.mirrorX,
            mirrorY: !placed.mirrorY,
          });
          emitToast(`${!placed.mirrorY ? "Mirrored" : "Un-mirrored"} ${placed.part.name} vertically (Y).`, "ok");
        } else {
          commitPlacedMove(ikey, sheet.index, placed.x, placed.y, placed.rotated, {
            rotDeg: curDeg,
            mirrorX: !placed.mirrorX,
            mirrorY: placed.mirrorY,
          });
          emitToast(`${!placed.mirrorX ? "Mirrored" : "Un-mirrored"} ${placed.part.name} horizontally (X).`, "ok");
        }
        return;
      }

      if (keyLower === "r" && plainMod) {
        e.preventDefault();
        if (lockedCut) {
          emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut Parts to unlock.", "warn");
          return;
        }
        if (placed.part.grain) {
          emitToast("Grain-locked part cannot be rotated.", "warn");
          return;
        }
        const curDeg = effectiveRotDeg(placed);
        const nextDeg = ((curDeg + 90) % 360) as RotDeg;
        commitPlacedMove(ikey, sheet.index, placed.x, placed.y, nextDeg === 90 || nextDeg === 270, {
          rotDeg: nextDeg,
          mirrorX: placed.mirrorX,
          mirrorY: placed.mirrorY,
        });
        emitToast(`Rotated ${placed.part.name} to ${nextDeg}°.`, "ok");
        return;
      }

      if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        if (lockedCut) {
          emitToast("This board is marked Cut (Frozen) — unmark and click Re-nest Uncut Parts to unlock.", "warn");
          return;
        }
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0;
        const curDeg = effectiveRotDeg(placed);
        commitPlacedMove(ikey, sheet.index, placed.x + dx, placed.y + dy, placed.rotated, {
          rotDeg: curDeg,
          mirrorX: placed.mirrorX,
          mirrorY: placed.mirrorY,
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPlacement, selectedPlacedKey, selectedGroupInfo, selectedGroupKeys, swapArmedKey, manualUndoStack, manualRedoStack, manualSheetPlacements, setManualSheetPlacements, cutState, freeDragEnabled]);
  const openSheetsPdf = (refs: typeof previewRefs, title: string) => {
    const drawings = new Map(
      Array.from(document.querySelectorAll<SVGSVGElement>(".nest-sheet-card svg[data-nesting-sheet-key]"))
        .map((svg) => [svg.dataset.nestingSheetKey ?? "", svg.outerHTML] as const),
    );
    const escapeHtml = (value: string) =>
      value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
    const pages = refs.map((ref) => {
      const drawing = drawings.get(ref.key);
      if (!drawing) return null;
      const sheetW = ref.sheet.sheetW || settings.sheetW;
      const sheetH = ref.sheet.sheetH || settings.sheetH;
      return `<section class="sheet-page">
        <header><strong>${escapeHtml(ref.label)}</strong><span>Sheet ${ref.sheet.index + 1} · ${sheetW} × ${sheetH} mm · ${(ref.sheet.util * 100).toFixed(1)}% utilization · ${ref.sheet.placed.length} parts</span></header>
        <div class="drawing">${drawing}</div>
      </section>`;
    });
    if (pages.some((page) => page === null)) {
      setPrintError("Some sheet drawings are not ready yet. Wait for nesting to finish, then try again.");
      return;
    }

    const docHtml = `<!doctype html>
      <html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
      <style>
        @page { size: landscape; margin: 8mm; }
        * { box-sizing: border-box; }
        html, body { margin: 0; background: #fff; color: #172033; font: 10pt "Segoe UI", Arial, sans-serif; }
        .toolbar { position: sticky; top: 0; z-index: 1; display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 12px 18px; background: #0f172a; color: #fff; }
        .toolbar button { border: 0; border-radius: 6px; background: #0284c7; padding: 8px 14px; color: #fff; font-weight: 700; cursor: pointer; }
        .sheet-page { display: flex; flex-direction: column; width: 100%; height: calc(100vh - 16mm); break-after: page; page-break-after: always; overflow: hidden; }
        .sheet-page:last-child { break-after: auto; page-break-after: auto; }
        .sheet-page header { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 0 0 4mm; color: #172033; }
        .sheet-page header span { color: #526078; font-size: 9pt; }
        .drawing { display: flex; flex: 1; min-height: 0; align-items: center; justify-content: center; overflow: hidden; border: 1px solid #cbd5e1; }
        .drawing svg { display: block; width: 100%; height: 100%; max-width: 100%; max-height: 100%; object-fit: contain; }
        @media print {
          .toolbar { display: none; }
          .sheet-page { height: calc(100vh - 16mm); }
          .drawing { border: 0; }
          svg { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
        }
      </style></head>
      <body><div class="toolbar"><span>${escapeHtml(title)} · One sheet per page. Choose “Save as PDF” in the print dialog.</span><button onclick="window.print()">Print / Save as PDF</button></div>
      ${pages.join("")}
      <script>window.addEventListener("load",()=>setTimeout(()=>window.print(),300),{once:true});</script>
      </body></html>`;

    setPrintError(null);
    try {
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      iframe.style.visibility = "hidden";
      iframe.srcdoc = docHtml;
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          downloadRaw("nesting-sheets.html", docHtml);
        }
        window.setTimeout(() => iframe.remove(), 4000);
      };
      document.body.appendChild(iframe);
    } catch {
      downloadRaw("nesting-sheets.html", docHtml);
    }
  };
  return (
    <div className="cad-pane flex flex-1 min-h-0 flex-col lg:overflow-hidden bg-ink-900 dark:bg-[#0b121e]">
      {/* Header bar — clean & airy */}
      <div className="cad-pane-header shrink-0 flex-wrap gap-3 !px-4 !py-2.5">
        <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
          <Package size={16} className="text-sky-600 dark:text-sky-400 shrink-0" />
          <span className="font-display text-[14px] font-semibold text-ink-100 truncate">Sheet Nesting</span>
          <span className="hidden sm:inline-block text-[11.5px] font-mono tabular-nums text-ink-400">
            {partsToNestCount} part{partsToNestCount === 1 ? "" : "s"}
            {cutPartsCount > 0 && (
              <>
                {" "}
                <button
                  type="button"
                  onClick={() => setExcludedModalOpen(true)}
                  className="underline decoration-dotted underline-offset-2 text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
                  title="Click to inspect and restore cut-excluded parts"
                >
                  ({cutPartsCount} cut excluded)
                </button>
              </>
            )}
            {" "}·{" "}
            {frozenSheetsTotal > 0
              ? `${uncutSheetsTotal} uncut + ${frozenSheetsTotal} frozen`
              : `${sheetsTotal} sheet${sheetsTotal === 1 ? "" : "s"}`}
            {" "}· {(avgUtil * 100).toFixed(1)}% util · Ø{settings.bitDiameter}mm
            {deferredTotal > 0 ? ` · ${deferredTotal} skipped kick${deferredTotal === 1 ? "" : "s"}` : ""}
          </span>
          {autoBitCounts.hasAny && (
            <span
              className="inline-flex items-center gap-1 rounded-[4px] border border-teal-500/40 bg-teal-50/90 dark:bg-teal-500/15 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-teal-900 dark:text-teal-200 tabular-nums shrink-0"
              title="Auto (4/6mm): nests at 4.01mm first, re-nests at 6.01mm gap & outer margin, picks 6mm on a tie, or upgrades each qualifying 4mm sheet individually to strict 6.01mm gap & margin."
            >
              Auto: {autoBitCounts.count6}× Ø6 · {autoBitCounts.count4}× Ø4{autoBitCounts.count3 > 0 ? ` · ${autoBitCounts.count3}× Ø3` : ""}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {prog.running ? (
            <Btn size="sm" variant="danger" onClick={() => {
              stopRef.current = true;
              const w = workerRef.current;
              if (w) {
                w.postMessage({ type: "stop" });
                window.setTimeout(() => {
                  if (workerRef.current === w) {
                    w.terminate();
                    workerRef.current = null;
                    setProg((p) => ({ ...p, running: false, phase: "Stopped — keeping current best" }));
                  }
                }, 400);
              }
            }}>
              <CircleStop size={13} /> Stop (keep best)
            </Btn>
          ) : (
            <>
              {(isOutOfDate || pendingCutChanges) && (
                <span className="inline-flex items-center gap-1 rounded-[4px] border border-amber-400/50 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  <TriangleAlert size={12} /> {pendingCutChanges ? "Cut changes pending" : "Layout out of date"}
                </span>
              )}
              <Btn
                size="sm"
                variant={isOutOfDate || pendingCutChanges ? "warn" : "default"}
                onClick={() => start("none", true)}
                title={cutState.stagedCutKeys.length > 0 || cutState.frozenSheets.length > 0 ? "Freeze marked cut sheets and re-nest only uncut & revised parts" : "Run nesting and save the new layout"}
              >
                <RotateCcw size={13} /> {cutState.stagedCutKeys.length > 0 || cutState.frozenSheets.length > 0 ? "Re-nest Uncut" : "Re-nest"}
              </Btn>
              <Btn size="sm" variant="primary" onClick={() => start("labels", true)} title="Optimize sheets and save DXF output">
                <Play size={13} /> Nest + DXF
              </Btn>
            </>
          )}
          {onOpenWorkshopPack && (
            <Btn size="sm" variant="default" onClick={onOpenWorkshopPack} title={ti("pack.subtitle")}>
              <FileArchive size={13} /> {ti("action.workshopPack")}
            </Btn>
          )}
        </div>
      </div>

      {/* Relaxed primary filter bar with collapsible Options & Export/Print drawers */}
      <div className="cad-toolbar shrink-0 justify-between gap-3 !px-4 !py-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          {(matGroups.length > 1 || groups.length > 1) && (
            <div className="flex items-center gap-2">
              <span className="text-[11.5px] text-ink-400">Material</span>
              <select
                className="inp !w-[205px] !py-1.5 !px-2.5 text-[12px] rounded-[5px]"
                value={matSelEff}
                onChange={(e) => setMatSel(e.target.value)}
                title="Nest and export ONE material at a time"
              >
                <option value="all">All materials ({partsToNestCount} to nest)</option>
                {matGroups.map(([k, e]) => (
                  <option key={k} value={k}>
                    {groupLabel(k)} · {e.count} parts
                  </option>
                ))}
              </select>
              {matSelEff !== "all" && (
                <Chip tone="cobalt">
                  {nestedParts.reduce((a, p) => a + p.qty, 0)} parts
                </Chip>
              )}
            </div>
          )}

          {projectGroups.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-[11.5px] text-ink-400">Group</span>
              <select
                className="inp !w-[165px] !py-1.5 !px-2.5 text-[12px] rounded-[5px]"
                value={filterGroup}
                onChange={(e) => setFilterGroup(e.target.value)}
                aria-label="Filter nesting sheets by cabinet group"
                title="Show only sheets that contain parts from this group"
              >
                <option value="all">All groups</option>
                {projectGroups.map((grp) => (
                  <option key={grp.id} value={grp.id}>{grp.name}</option>
                ))}
                <option value="__ungrouped__">Ungrouped</option>
              </select>
              {filterGroup !== "all" && (
                <Chip tone="cobalt">
                  {displayedGroups.reduce((a, g) => a + g.sheets.length, 0)} sh
                </Chip>
              )}
            </div>
          )}

          <div className="relative w-56 sm:w-64">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sky-700 dark:text-sky-300" />
            <input
              className="inp !py-1.5 !pl-8 !pr-2.5 text-[12px] rounded-[5px]"
              value={partSearch}
              onChange={(event) => {
                setPartSearch(event.target.value);
                setPartTarget(null);
                setTargetSheetKey(null);
              }}
              placeholder="Find part or cabinet…"
              aria-label="Find a part or cabinet across all nesting sheets"
            />
            {partSearch.trim() && (
              <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-auto rounded-[5px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#090e16] p-1 shadow-xl" role="listbox" aria-label="Matching parts">
                {partSearchResults.length ? partSearchResults.map((part) => {
                  const key = nestingPartKey(part);
                  return (
                    <button
                      type="button"
                      key={key}
                      role="option"
                      aria-selected={partTarget?.key === key}
                      className="block w-full rounded-[4px] px-2.5 py-1.5 text-left text-[11px] text-ink-200 hover:bg-sky-500/10 dark:hover:bg-sky-400/[0.1]"
                      onClick={() => {
                        setPartTarget({
                          key,
                          material: part.material,
                          matId: part.matId ?? null,
                          thickness: part.thickness,
                        });
                        setMatSel(groupKeyOf(part));
                        setTargetSheetKey(null);
                      }}
                    >
                      <span className="font-semibold">{part.name}</span>
                      <span className="text-ink-400"> · {part.groupName ? `[${part.groupName}] ` : ""}{part.cabName} · {partMatName(settings, { material: part.material, matId: part.matId ?? null })} {part.thickness}mm · {part.w}×{part.h}</span>
                    </button>
                  );
                }) : <p className="px-2 py-1.5 text-[11px] text-ink-400">No matching parts.</p>}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {setSettings && (() => {
            const activeMachine =
              settings.machineProfiles?.find((m) => m.id === settings.activeMachineProfileId) ??
              settings.machineProfiles?.[0];
            const resolvedNestTool = resolveJobTooling(
              activeMachine,
              settings.partClearance,
              settings.cncSimulation?.cutBitMode ?? "auto-from-gap",
              {
                holeToolNumber: settings.cncSimulation?.holeToolNumber,
                drawerGrooveToolNumber: settings.cncSimulation?.drawerGrooveToolNumber,
                linearGrooveToolNumber: settings.cncSimulation?.linearGrooveToolNumber,
                cutToolNumber: settings.cncSimulation?.cutToolNumber,
              },
            );
            const resolvedDia = resolvedNestTool.cutTool?.diameter ?? settings.bitDiameter;
            const gapTooSmall = settings.partClearance + 1e-4 < resolvedDia;
            const marginTooSmall = settings.sheetMargin + 1e-4 < resolvedDia;
            if (!gapTooSmall && !marginTooSmall) return null;
            return (
              <div className="inline-flex items-center gap-1.5 rounded-[5px] border border-amber-500/50 bg-amber-50 dark:bg-amber-400/10 px-2.5 py-1 text-[11px] text-amber-900 dark:text-amber-200">
                <TriangleAlert size={12} className="shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  {gapTooSmall && marginTooSmall
                    ? `Margin ${settings.sheetMargin.toFixed(2)} / Gap ${settings.partClearance.toFixed(2)}mm`
                    : marginTooSmall
                      ? `Margin ${settings.sheetMargin.toFixed(2)}mm`
                      : `Gap ${settings.partClearance.toFixed(2)}mm`} &lt; Ø{resolvedDia}mm
                </span>
                <button
                  type="button"
                  className="underline font-semibold hover:text-amber-700 dark:hover:text-amber-100 whitespace-nowrap"
                  onClick={() => {
                    const fixed = gapForCutBit(resolvedDia);
                    setSettings({ ...settings, bitDiameter: resolvedDia, sheetMargin: fixed, partClearance: fixed });
                    emitToast(`Sheet margin & part gap updated to ${fixed}mm for Ø${resolvedDia}mm cutter.`, "ok");
                  }}
                >
                  Set {gapForCutBit(resolvedDia)}mm
                </button>
              </div>
            );
          })()}

          <Btn
            size="sm"
            variant={showOptions ? "primary" : "default"}
            onClick={toggleOptionsPanel}
            aria-expanded={showOptions}
            title="Show or hide cut bit, toe-kick, clamp, edge-arrow, offcut, and rotation options"
          >
            <SlidersHorizontal size={13} />
            <span>Options</span>
            {showOptions ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </Btn>

          <Btn
            size="sm"
            variant={showExportTools ? "primary" : "default"}
            onClick={toggleExportToolsPanel}
            aria-expanded={showExportTools}
            title="Show or hide DXF, PDF, sticker, label, and CSV export tools"
          >
            <Download size={13} />
            <span>Export &amp; Print{selectedRefs.length > 0 ? ` (${selectedRefs.length})` : ""}</span>
            {showExportTools ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </Btn>

          <Btn
            size="sm"
            variant={summaryOpen ? "default" : "ghost"}
            onClick={() => setSummaryOpenPersist(!summaryOpen)}
            aria-expanded={summaryOpen}
            title={summaryOpen ? "Fold Batch Summary & Offcuts panel" : "Show Batch Summary & Offcuts panel"}
          >
            {summaryOpen ? <PanelLeftClose size={13} /> : <PanelLeftOpen size={13} />}
            <span className="hidden sm:inline">{summaryOpen ? "Fold Summary" : "Summary"}</span>
          </Btn>
        </div>
      </div>

      {/* Collapsible Options drawer */}
      {showOptions && (
        <div className="shrink-0 flex flex-wrap items-center gap-2.5 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#0c1524] px-4 py-2.5">
          {setSettings && (() => {
            const activeMachine =
              settings.machineProfiles?.find((m) => m.id === settings.activeMachineProfileId) ??
              settings.machineProfiles?.[0];
            const resolvedNestTool = resolveJobTooling(
              activeMachine,
              settings.partClearance,
              settings.cncSimulation?.cutBitMode ?? "auto-from-gap",
              {
                holeToolNumber: settings.cncSimulation?.holeToolNumber,
                drawerGrooveToolNumber: settings.cncSimulation?.drawerGrooveToolNumber,
                linearGrooveToolNumber: settings.cncSimulation?.linearGrooveToolNumber,
                cutToolNumber: settings.cncSimulation?.cutToolNumber,
              },
            );
            return (
              <>
                <label className="inline-flex items-center gap-1.5 rounded-[5px] border border-sky-500/40 bg-sky-50/70 dark:bg-sky-400/10 px-2.5 py-1 text-[11.5px] text-ink-200" title="Auto (4 / 6mm) nests both bits and picks the fewest sheets (uses 6mm on a tie). Picking a fixed bit locks spacing to Bit Ø + 0.01mm.">
                  <span className="font-medium whitespace-nowrap">Cut Bit</span>
                  <select
                    className="inp !w-auto !py-0.5 !px-1.5 font-mono text-[11px]"
                    aria-label="Cut Bit"
                    value={(() => {
                      const mode = settings.cncSimulation?.cutBitMode ?? "auto-from-gap";
                      if (mode === "auto-from-gap" && settings.partClearance <= 6.5) return "auto";
                      if (mode === "force-4mm") return "4";
                      if (mode === "force-6mm") return "6";
                      return [4, 6, 8, 10, 12].includes(settings.bitDiameter) ? String(settings.bitDiameter) : "custom";
                    })()}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === "auto") {
                        setSettings({
                          ...settings,
                          bitDiameter: 4,
                          sheetMargin: 4.01,
                          partClearance: 4.01,
                          cncSimulation: {
                            ...settings.cncSimulation,
                            cutBitMode: "auto-from-gap",
                            cutToolNumber: undefined,
                          },
                        });
                        emitToast("Cut bit set to Auto (4 / 6mm) — nests both and picks fewest sheets (6mm on a tie).", "ok");
                        return;
                      }
                      const d = Number(raw);
                      if (!Number.isFinite(d) || d <= 0) return;
                      const gap = gapForCutBit(d);
                      const nextMode = d === 4 ? "force-4mm" : d === 6 ? "force-6mm" : "auto-from-gap";
                      setSettings({
                        ...settings,
                        bitDiameter: d,
                        sheetMargin: gap,
                        partClearance: gap,
                        cncSimulation: {
                          ...settings.cncSimulation,
                          cutBitMode: nextMode,
                          cutToolNumber: undefined,
                        },
                      });
                      emitToast(`Cut bit fixed to Ø${d}mm — sheet margin & part gap auto-set to ${gap}mm.`, "ok");
                    }}
                  >
                    <option value="auto">Auto (4 / 6mm best fit)</option>
                    {[4, 6, 8, 10, 12].map((d) => (
                      <option key={d} value={String(d)}>Ø{d}mm ({gapForCutBit(d)}mm)</option>
                    ))}
                    {![4, 6, 8, 10, 12].includes(settings.bitDiameter) && (
                      <option value="custom">Ø{settings.bitDiameter}mm ({settings.partClearance}mm)</option>
                    )}
                  </select>
                  {(settings.cncSimulation?.cutBitMode ?? "auto-from-gap") === "auto-from-gap" && settings.partClearance <= 6.5 ? (
                    <span
                      className="font-mono text-[10.5px] font-semibold text-sky-700 dark:text-sky-300 whitespace-nowrap"
                      title="Automatically tests 4mm and 6mm during nesting and picks whichever needs fewer sheets (6mm on a tie)"
                    >
                      → 4/6
                    </span>
                  ) : resolvedNestTool.cutTool ? (
                    <span
                      className="font-mono text-[10.5px] font-semibold text-sky-700 dark:text-sky-300 whitespace-nowrap"
                      title={`Resolved ATC outer cut tool: ${resolvedNestTool.cutTool.name} (holes/drawer grooves: T${resolvedNestTool.holeTool?.toolNumber ?? "?"})`}
                    >
                      → T{resolvedNestTool.cutTool.toolNumber}
                    </span>
                  ) : null}
                </label>

                <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-[11.5px] transition-colors ${
                  settings.kickInNesting !== false
                    ? "border-sky-500/45 bg-sky-50 text-sky-900 dark:border-sky-400/35 dark:bg-sky-400/12 dark:text-sky-100 font-medium"
                    : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900/60 text-ink-300"
                }`}>
                  <input
                    type="checkbox"
                    className="chk !h-3.5 !w-3.5"
                    checked={settings.kickInNesting !== false}
                    onChange={(e) => setSettings({ ...settings, kickInNesting: e.target.checked })}
                  />
                  Toe Kicks
                </label>

                <label
                  className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-[11.5px] transition-colors ${
                    settings.kickInNesting === false
                      ? "cursor-not-allowed opacity-50 border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900/40 text-ink-400"
                      : settings.kickFitExistingSheets !== false
                        ? "cursor-pointer border-amber-500/45 bg-amber-50 text-amber-900 dark:border-amber-400/35 dark:bg-amber-400/12 dark:text-amber-100 font-medium"
                        : "cursor-pointer border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900/60 text-ink-300"
                  }`}
                  title="Cabinet parts nest first — toe kicks only fit existing sheets at full margin (never opens a new sheet or shortens margins; extras shown in Skipped Toe Kicks)"
                >
                  <input
                    type="checkbox"
                    className="chk !h-3.5 !w-3.5"
                    disabled={settings.kickInNesting === false}
                    checked={settings.kickFitExistingSheets !== false}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setSettings({ ...settings, kickFitExistingSheets: next });
                      emitToast(
                        next
                          ? "Fit Toe Kicks ON — toe kicks never open a new sheet or shorten margins (extras shown in Skipped Toe Kicks)."
                          : "Fit Toe Kicks OFF — all toe kicks will nest even if an extra sheet is needed.",
                        "ok",
                      );
                    }}
                  />
                  Fit Toe Kicks
                </label>

                {(() => {
                  const spareOn = isSpareToeKickFillEnabled(settings);
                  const spareW = resolveSpareToeKickWidthMm(settings);
                  return (
                    <label
                      className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-[11.5px] transition-colors cursor-pointer ${
                        spareOn
                          ? "border-emerald-500/45 bg-emerald-50 text-emerald-900 dark:border-emerald-400/35 dark:bg-emerald-400/12 dark:text-emerald-100 font-medium"
                          : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900/60 text-ink-300"
                      }`}
                      title={`Automatically fill leftover space on existing plywood sheets with ${spareW}mm × ≥450mm toe-kick strips without adding extra sheets (edit width in Settings)`}
                    >
                      <input
                        type="checkbox"
                        className="chk !h-3.5 !w-3.5"
                        checked={spareOn}
                        onChange={(e) => {
                          const next = e.target.checked;
                          setSettings({
                            ...settings,
                            spareKickFillEnabled: next,
                            qarnawiSpareKick115Fill: next,
                          });
                          emitToast(
                            next
                              ? `Spare ${spareW}mm Kicks ON — leftover plywood space fills automatically with ${spareW}mm toe kicks (no extra sheets).`
                              : `Spare ${spareW}mm Kicks OFF — sheets will contain only project cut-list parts.`,
                            "ok",
                          );
                        }}
                      />
                      Spare {spareW}mm Kicks
                    </label>
                  );
                })()}

                <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-[11.5px] transition-colors ${
                  settings.clampHoles !== false
                    ? "border-sky-500/45 bg-sky-50 text-sky-900 dark:border-sky-400/35 dark:bg-sky-400/12 dark:text-sky-100 font-medium"
                    : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900/60 text-ink-300"
                }`} title="10mm vacuum clamps in sheet free areas on DXF">
                  <input
                    type="checkbox"
                    className="chk !h-3.5 !w-3.5"
                    checked={settings.clampHoles !== false}
                    onChange={(e) => setSettings({ ...settings, clampHoles: e.target.checked })}
                  />
                  Clamps
                </label>

                {isQarnawiProfile(
                  settings.machineProfiles?.find((mp) => mp.id === settings.activeMachineProfileId) ??
                    settings.machineProfiles?.[0],
                ) && (
                  <label
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-[11.5px] transition-colors ${
                      settings.qarnawiBottomClampHolesEnabled
                        ? "border-amber-500/55 bg-amber-50 text-amber-900 dark:border-amber-400/45 dark:bg-amber-400/15 dark:text-amber-100 font-medium"
                        : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900/60 text-ink-300"
                    }`}
                    title="Synced with CNC tab: 2–3 Ø10mm markers below last-cut part (≥5mm clear of all parts). T2 Ø4mm plunge first: 2mm on veneer back (>2mm), 5mm on Polyboard/MDF."
                  >
                    <input
                      type="checkbox"
                      className="chk !h-3.5 !w-3.5"
                      checked={Boolean(settings.qarnawiBottomClampHolesEnabled)}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setSettings({ ...settings, qarnawiBottomClampHolesEnabled: next });
                        emitToast(
                          next
                            ? "Bottom clamp pilot holes enabled (Ø10mm marker · 2mm back / 5mm board · ≥5mm clear)."
                            : "Bottom clamp pilot holes disabled.",
                          "ok",
                        );
                      }}
                    />
                    Bottom Clamps (T2)
                  </label>
                )}

                <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-[11.5px] transition-colors ${
                  settings.bandMarkers !== false
                    ? "border-teal-500/45 bg-teal-50 text-teal-900 dark:border-teal-400/35 dark:bg-teal-400/12 dark:text-teal-100 font-medium"
                    : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900/60 text-ink-300"
                }`} title="Edge-banding triangle arrows on the DXF BANDING layer">
                  <input
                    type="checkbox"
                    className="chk !h-3.5 !w-3.5"
                    checked={settings.bandMarkers !== false}
                    onChange={(e) => setSettings({ ...settings, bandMarkers: e.target.checked })}
                  />
                  Edge Arrows
                </label>

                <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-[11.5px] transition-colors ${
                  settings.useSavedOffcuts === true
                    ? "border-emerald-500/45 bg-emerald-50 text-emerald-900 dark:border-emerald-400/35 dark:bg-emerald-400/12 dark:text-emerald-100 font-medium"
                    : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900/60 text-ink-300"
                }`} title="Pack matching saved remnants from the Offcut Library before opening full stock sheets">
                  <input
                    type="checkbox"
                    className="chk !h-3.5 !w-3.5"
                    checked={settings.useSavedOffcuts === true}
                    onChange={(e) => setSettings({ ...settings, useSavedOffcuts: e.target.checked })}
                  />
                  Use Offcuts ({savedOffcuts.length})
                </label>

                <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-[11.5px] transition-colors ${
                  settings.ignoreNoRotate === true
                    ? "border-amber-500/45 bg-amber-50 text-amber-900 dark:border-amber-400/35 dark:bg-amber-400/12 dark:text-amber-100 font-medium"
                    : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900/60 text-ink-300"
                }`} title="Allow grain-free shelves, tops, bottoms, and stretchers to rotate 90° for tighter nesting (explicit wood-grain parts remain locked)">
                  <input
                    type="checkbox"
                    className="chk !h-3.5 !w-3.5"
                    checked={settings.ignoreNoRotate === true}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setSettings({ ...settings, ignoreNoRotate: next });
                      emitToast(
                        next
                          ? "Non-grain part rotation unlocked — wood-grain parts stay locked."
                          : "Default non-grain rotation locks restored.",
                        "ok",
                      );
                    }}
                  />
                  Rotate Non-Grain{rotLockedNonGrain > 0 && !settings.ignoreNoRotate ? ` (${rotLockedNonGrain} locked)` : ""}
                </label>

                <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-[11.5px] transition-colors ${
                  settings.autoPlaceLargestBottomLeft !== false
                    ? "border-sky-500/45 bg-sky-50 text-sky-900 dark:border-sky-400/35 dark:bg-sky-400/12 dark:text-sky-100 font-medium"
                    : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900/60 text-ink-300"
                }`} title="After nesting, mirror each sheet X/Y (positions only — keeping every part un-mirrored) so the largest part lands closest to visual bottom-left">
                  <input
                    type="checkbox"
                    className="chk !h-3.5 !w-3.5"
                    checked={settings.autoPlaceLargestBottomLeft !== false}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setSettings({ ...settings, autoPlaceLargestBottomLeft: next });
                      emitToast(
                        next
                          ? "Largest part will auto-mirror to bottom-left after nesting (parts stay un-mirrored)."
                          : "Auto largest-part bottom-left disabled.",
                        "ok",
                      );
                    }}
                  />
                  Largest → Bottom-Left
                </label>
              </>
            );
          })()}
          <span className="ml-auto font-mono text-[11px] text-ink-400 tabular-nums">
            gap {settings.partClearance}mm · margin {settings.sheetMargin}mm{minSheetsByGroup > 0 ? ` · min ${minSheetsByGroup.toFixed(2)} sh` : ""}
          </span>
        </div>
      )}

      {/* Collapsible Export & Print drawer */}
      {showExportTools && (
        <div className="shrink-0 flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#0c1524] px-4 py-2.5">
          {!prog.running && (
            <Btn size="sm" variant="ok" onClick={() => start("nolabel", true)} title="Optimize and export DXF without part text — fastest for CNC">
              <Play size={12} /> Nest (no label) + DXF
            </Btn>
          )}
          <Btn size="sm" variant="ok" disabled={selectedRefs.length === 0} onClick={() => exportSelected(true)}>
            <Package size={12} /> Selected ({selectedRefs.length}) DXF
          </Btn>
          <Btn size="sm" disabled={selectedRefs.length === 0} onClick={() => exportSelected(false)}>
            No labels
          </Btn>
          {(cutState.frozenSheets.length > 0 || cutState.stagedCutKeys.length > 0) && (
            <label
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-[11.5px] transition-colors ${
                includeCutInExport
                  ? "border-teal-500/50 bg-teal-50 text-teal-900 dark:bg-teal-400/15 dark:text-teal-100 font-medium"
                  : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900/60 text-ink-300"
              }`}
              title="By default DXF exports skip sheets marked Cut"
            >
              <input
                type="checkbox"
                className="chk !h-3.5 !w-3.5"
                checked={includeCutInExport}
                onChange={(e) => setIncludeCutInExport(e.target.checked)}
              />
              Include cut sheets
            </label>
          )}
          <Btn size="sm" disabled={allSheetKeys.length === 0 || allSheetKeys.every((k) => selSheets.has(k))} onClick={() => setAllSheets(true)}>All</Btn>
          <Btn size="sm" disabled={selSheets.size === 0} onClick={() => setAllSheets(false)}>Clear</Btn>
          <span className="h-4 w-px bg-slate-300 dark:bg-white/[0.1]" />
          <Btn size="sm" onClick={() => openSheetsPdf(previewRefs, "Nesting sheets")} disabled={previewRefs.length === 0} title="Open every sheet in a separate print-ready page">
            <Printer size={12} /> All PDF
          </Btn>
          <Btn size="sm" onClick={() => openSheetsPdf(previewRefs.filter((ref) => selSheets.has(ref.key)), "Selected nesting sheets")} disabled={selectedRefs.length === 0} title="Open only selected sheets in a separate print-ready page">
            <Printer size={12} /> Sel PDF
          </Btn>
          <Btn size="sm" onClick={() => setPrintLabelsOpen(true)} disabled={visibleGroups.length === 0} title="Choose label size, Thermal Roll vs A4 Grid, and sheets to print in cut order">
            <StickyNote size={12} /> Print Labels
          </Btn>
          {setSettings && (
            <Btn size="sm" onClick={() => setLabelDesignerOpen(true)} title="Customize label template, Arabic RTL, banding arrows, and sheet mini-map">
              <Tags size={12} /> Labels
            </Btn>
          )}
          <Btn
            size="sm"
            onClick={() =>
              openPrintWindow(
                operatorJobSheetHtml({
                  projectName: project?.name || "Untitled Project",
                  parts: nestedParts,
                  groups: visibleGroups,
                  settings,
                }),
              )
            }
            disabled={visibleGroups.length === 0 && nestedParts.length === 0}
            title="Open printable Operator Job Sheet PDF with QR codes, sheet schedule, and sign-off footer"
          >
            <Printer size={12} /> Job Sheet PDF
          </Btn>
          <Btn size="sm" onClick={() => download("nesting.csv", nestingCsv(cabinets, settings, panels, grain, rotation, skipNest, sizeOverride, cutListOverrides, project), "text/csv")}>
            <FileSpreadsheet size={12} /> Nesting CSV
          </Btn>
          <Btn size="sm" variant="ok" onClick={exportOffcutInventory} disabled={offcutInventory.length === 0} title="Download stock list of all reusable remnants">
            <FileSpreadsheet size={12} /> Offcuts CSV ({offcutInventory.length})
          </Btn>
        </div>
      )}

      {/* Remnant Auto-Suggest Strip — shown when matches exist or Options is expanded */}
      {(() => {
        const rem = suggestSavedRemnantsForParts(uncutNestableParts, settings.offcutLibrary, settings);
        const libCount = savedOffcuts.length;
        const alreadyActive = settings.useSavedOffcuts === true;
        const hasMatches = rem.suggestions.length > 0 && !alreadyActive;
        const scrollToLib = () => {
          setSummaryOpenPersist(true);
          window.setTimeout(() => {
            document.getElementById("nest-remnant-library")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }, 60);
        };
        if (hasMatches) {
          return (
            <div
              id="nest-remnant-suggest"
              className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-4 py-2 text-[11.5px] text-emerald-950 dark:text-emerald-100"
            >
              <span>
                <strong>{rem.suggestions.length}</strong> saved remnant{rem.suggestions.length === 1 ? "" : "s"} match{" "}
                <strong className="font-mono tabular-nums">{rem.totalMatchedParts}</strong> part{rem.totalMatchedParts === 1 ? "" : "s"} ·{" "}
                <strong className="font-mono tabular-nums">{rem.totalAreaSavedSqM.toFixed(2)} m²</strong> saved ·{" "}
                <span className="font-mono text-[10.5px] text-emerald-800 dark:text-emerald-200">
                  {rem.suggestions.slice(0, 3).map((s) => s.label).join(", ")}
                </span>
              </span>
              <div className="flex items-center gap-1.5">
                <Btn size="sm" variant="ghost" onClick={scrollToLib}>Library ({libCount})</Btn>
                {setSettings && (
                  <Btn
                    size="sm"
                    variant="ok"
                    onClick={() => {
                      setSettings({ ...settings, useSavedOffcuts: true });
                      emitToast(`Applied ${rem.suggestions.length} saved remnant${rem.suggestions.length === 1 ? "" : "s"} to nesting.`, "ok");
                    }}
                  >
                    Apply Remnants
                  </Btn>
                )}
              </div>
            </div>
          );
        }
        if (!showOptions) return null;
        return (
          <div
            id="nest-remnant-suggest"
            className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/[0.07] bg-slate-50/80 dark:bg-[#0b1424] px-4 py-1.5 text-[11.5px] text-ink-300"
          >
            <span className="tabular-nums">
              <strong className="text-ink-100">Remnants:</strong>{" "}
              {libCount === 0
                ? `0 saved · click any green dashed offcut on a sheet to save it (min ${remMinW}×${remMinH}mm)`
                : alreadyActive
                  ? `${libCount} saved · remnant-first packing active`
                  : `${libCount} saved · no match for current parts (min ${remMinW}×${remMinH}mm)`}
            </span>
            <div className="flex items-center gap-1.5">
              <Btn size="sm" variant="ghost" onClick={scrollToLib}>
                {libCount === 0 ? "+ Add Remnant" : `Manage Library (${libCount})`}
              </Btn>
            </div>
          </div>
        );
      })()}

      {/* Pending Cut-Sheet Changes Banner & Impact Warnings (NO auto-renest!) */}
      {(pendingCutChanges || cutState.frozenSheets.length > 0 || cutState.stagedCutKeys.length > 0) && (
        <div
          className={`shrink-0 border-b px-3 py-2 text-[11.5px] flex flex-wrap items-center justify-between gap-2 ${
            pendingCutChanges || (cutState.frozenSheets.length > 0 && isOutOfDate)
              ? "border-amber-500/45 bg-amber-50 text-amber-950 dark:border-amber-400/35 dark:bg-amber-500/10 dark:text-amber-100"
              : "border-teal-500/35 bg-teal-50 text-teal-950 dark:border-teal-400/30 dark:bg-teal-500/10 dark:text-teal-100"
          }`}
          role="region"
          aria-label="Cut sheets status"
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <Check size={14} className="shrink-0 text-teal-700 dark:text-teal-300" />
            <span>
              <strong>{cutState.stagedCutKeys.length}</strong> sheet{cutState.stagedCutKeys.length === 1 ? "" : "s"} marked cut
              {frozenSheetsTotal > 0
                ? ` — showing ${uncutSheetsTotal} active uncut + ${frozenSheetsTotal} frozen (${sheetsTotal} total)`
                : ""}
              {pendingCutChanges ? " (pending re-nest — pick all cut boards first, then click Re-nest Uncut Parts)" : ""}
              {cutState.frozenSheets.length > 0 && !pendingCutChanges
                ? ` · ${liveCutDiff.matchedCutCount} part${liveCutDiff.matchedCutCount === 1 ? "" : "s"} frozen · ${liveCutDiff.uncutCount} uncut`
                : ""}
              {liveCutDiff.replacementKeys.length > 0
                ? ` · ${liveCutDiff.replacementKeys.length} replacement${liveCutDiff.replacementKeys.length === 1 ? "" : "s"} queued`
                : ""}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Btn
              size="sm"
              variant={pendingCutChanges || isOutOfDate ? "warn" : "primary"}
              disabled={prog.running}
              onClick={() => start("none", true)}
            >
              <RotateCcw size={12} /> Re-nest Uncut Parts
            </Btn>
            <Btn
              size="sm"
              variant={confirmResetCut ? "danger" : "default"}
              onClick={handleResetCutMarks}
              title="Clear all cut marks and unfreeze all sheets"
            >
              {confirmResetCut ? "Confirm Reset?" : "Reset Cut Marks"}
            </Btn>
            {confirmResetCut && (
              <Btn size="sm" variant="ghost" onClick={() => setConfirmResetCut(false)}>Cancel</Btn>
            )}
          </div>
        </div>
      )}

      {liveCutDiff.warnings.length > 0 && (
        <div
          className="shrink-0 border-b border-red-500/40 bg-red-50 dark:bg-red-500/[0.09] px-3 py-2 text-[11px] text-red-900 dark:text-red-100 space-y-1"
          role="alert"
        >
          <div className="flex items-center gap-1.5 font-semibold">
            <TriangleAlert size={13} className="text-red-600 dark:text-red-300 shrink-0" />
            <span>
              {liveCutDiff.warnings.length} part{liveCutDiff.warnings.length === 1 ? "" : "s"} changed after being cut on a frozen sheet:
            </span>
          </div>
          <div className="max-h-28 overflow-y-auto flex flex-wrap gap-1.5">
            {liveCutDiff.warnings.map((w) => (
              <span
                key={w.id}
                className="inline-flex items-center gap-1 rounded-[3px] border border-red-500/30 bg-white/80 dark:bg-black/30 px-2 py-0.5 text-[10.5px]"
              >
                <strong>{w.cabName}</strong> · {w.partName}{" "}
                <span className="font-mono text-[10px]">
                  ({w.oldSize}{w.newSize ? ` → ${w.newSize}` : ""})
                </span>{" "}
                cut on <strong>{w.sheetLabel}</strong> —{" "}
                <span className={w.replacementQueued ? "text-amber-700 dark:text-amber-300 font-semibold" : "text-red-700 dark:text-red-300 font-semibold"}>
                  {w.replacementQueued ? "replacement queued in uncut sheets" : "deleted after cutting"}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      {(cutState.frozenSheets.length > 0 || cutState.stagedCutKeys.length > 0 || liveCutDiff.warnings.length > 0) && (
        <div className="shrink-0 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/60 dark:bg-[#09101a] px-3 py-2">
          <CutStatusSummaryPanel
            summaries={cutStatusSummaries}
            frozenSheetCount={cutState.frozenSheets.length}
            stagedCutCount={cutState.stagedCutKeys.length}
            defaultOpen={liveCutDiff.warnings.length > 0}
          />
        </div>
      )}

      {/* Live solver progress strip — visible when running, searching, printing error, or Options expanded */}
      {(prog.running || printError || Boolean(partTarget && targetSheetKey) || showOptions) && (
        <div className="shrink-0 flex items-center gap-3 border-b border-slate-200 dark:border-white/[0.07] bg-slate-50/70 dark:bg-[#09101a] px-4 py-1.5">
          <div className="h-1.5 w-36 sm:w-48 overflow-hidden rounded-[2px] bg-slate-200 dark:bg-ink-700 shrink-0">
            <div
              className={`h-full transition-all duration-300 ${prog.running ? "bg-sky-500" : "bg-teal-500"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="font-mono text-[11px] font-semibold tabular-nums text-ink-200">{pct}%</span>
          <span className="text-[11px] text-ink-300 truncate">{prog.phase}</span>
          {partTarget && targetSheetKey && (
            <span className="ml-auto text-[11px] font-medium text-sky-700 dark:text-sky-300" role="status">
              Located in {partMatName(settings, { material: partTarget.material, matId: partTarget.matId })} {partTarget.thickness}mm · Sheet {Number(targetSheetKey.split("#")[1]) + 1}
            </span>
          )}
          {printError && (
            <span role="alert" className="ml-auto text-[11px] text-red-700 dark:text-red-300">{printError}</span>
          )}
        </div>
      )}

      {deferredTotal > 0 && (
        <div
          className="shrink-0 border-b border-amber-500/35 bg-amber-50 dark:bg-amber-400/10 text-amber-900 dark:text-amber-200"
          role="region"
          aria-label="Skipped toe kicks"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-[11.5px]">
            <div className="flex items-center gap-2 min-w-0">
              <TriangleAlert size={14} className="shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                <b>{deferredTotal} toe-kick piece{deferredTotal === 1 ? "" : "s"} skipped</b>
                {deferredSheetsSaved > 0
                  ? ` (saved ${deferredSheetsSaved} sheet${deferredSheetsSaved === 1 ? "" : "s"} · full margin kept)`
                  : " (no extra sheet opened · full margin kept)"}
                {" "}— cabinet parts unaffected; CNC Output not blocked.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setDeferredOpen((o) => !o)}
              className="inline-flex items-center gap-1 rounded-[4px] border border-amber-500/40 bg-white/70 dark:bg-amber-400/10 px-2 py-0.5 text-[11px] font-medium text-amber-900 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-400/20 transition-colors cursor-pointer"
              aria-expanded={deferredOpen}
            >
              {deferredOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              {deferredOpen ? "Hide list" : "Skipped Toe Kicks"}
            </button>
          </div>
          {deferredOpen && (
            <div className="max-h-52 overflow-y-auto border-t border-amber-500/25 bg-white/60 dark:bg-[#0d1420]/70 px-3 py-2">
              <table className="tbl w-full">
                <thead>
                  <tr>
                    <th>Cabinet</th>
                    <th>Part</th>
                    <th>Material</th>
                    <th className="!text-right">Size (mm)</th>
                    <th className="!text-right">Qty</th>
                  </tr>
                </thead>
                <tbody>
                  {deferredRows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="!text-[11px]">{row.cabName}</td>
                      <td className="!text-[11px] font-medium">{row.name}</td>
                      <td className="!text-[11px] text-ink-300">{row.matLabel} {row.thickness}mm</td>
                      <td className="!text-right font-mono tabular-nums !text-[11px]">{Math.round(row.w)}×{Math.round(row.h)}</td>
                      <td className="!text-right font-mono tabular-nums !text-[11px] font-semibold">{row.qty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {parts.some((p) => p.sizeOverride) && (
        <div className="shrink-0 flex items-center gap-2 border-b border-amber-500/35 bg-amber-50 dark:bg-amber-400/10 px-3 py-1.5 text-[11.5px] text-amber-900 dark:text-amber-200">
          <TriangleAlert size={14} className="shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            <b>Nest-only size overrides active.</b> Nesting &amp; DXF use overridden dimensions while 3D model and drilling keep real geometry.
          </span>
        </div>
      )}

      {/* Interactive Part Position & 4-Corner Coordinate Bar */}
      {setManualSheetPlacements && (selectedSpareKeys.size > 0 || (selectedGroupInfo && selectedGroupInfo.parts.length > 1) || selectedPlacement || manualCount > 0) && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-sky-500/30 bg-sky-50/75 dark:bg-[#0d1726] px-3 py-1.5 text-[11px]">
          {selectedSpareKeys.size > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <div className="flex flex-wrap items-center gap-2 text-amber-900 dark:text-amber-200">
                <Chip tone="amber">{selectedSpareKeys.size} selected</Chip>
                <span>
                  <b>{selectedSpareKeys.size}</b> extra toe kick{selectedSpareKeys.size === 1 ? "" : "s"} selected · Hold <b>Left Shift</b> and click more to add, merge (2 nearby), or unselect.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedSpareKeys.size === 2 && (
                  <Btn
                    size="sm"
                    variant="ok"
                    onClick={() => {
                      const [ka, kb] = Array.from(selectedSpareKeys);
                      handleMergeSpareToeKicks(ka, kb);
                    }}
                    title="Merge both adjacent extra toe kicks into one combined strip"
                  >
                    Merge into one
                  </Btn>
                )}
                <Btn size="sm" variant="danger" onClick={deleteSelectedSpareKicksBulk} title="Remove all selected extra toe-kick strips (Delete)">
                  <Trash2 size={11} /> Remove Selected ({selectedSpareKeys.size})
                </Btn>
                <Btn size="sm" variant="ghost" onClick={() => setSelectedSpareKeys(new Set())}>
                  Clear
                </Btn>
                {removedSpareCount > 0 && (
                  <Btn size="sm" variant="ok" onClick={restoreRemovedSpareKicks}>
                    <RotateCcw size={11} /> Restore Removed ({removedSpareCount})
                  </Btn>
                )}
              </div>
            </div>
          ) : selectedGroupInfo && selectedGroupInfo.parts.length > 1 ? (() => {
            const { sheet, parts: groupParts, isFrozen: grpFrozen, spareKeys } = selectedGroupInfo;
            const grpKeys = new Set(groupParts.map((p) => p.instanceKey!).filter(Boolean));
            const uniqueCabs = new Set(groupParts.map((p) => p.part.cabId));
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <Chip tone="cobalt">{groupParts.length} parts selected</Chip>
                  <span className="font-mono text-[10.5px] text-ink-300 tabular-nums whitespace-nowrap">
                    Sht #{sheet.index + 1} · Drag any selected part to move group · <b>R</b> rotate · <b>Arrows</b> nudge
                  </span>
                  {grpFrozen && <Chip tone="green"><Lock size={10} /> Frozen</Chip>}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <div className="inline-flex items-center gap-0.5">
                    <Btn size="sm" onClick={() => setNudgeStep((s) => (s === 1 ? 10 : 1))} title="Toggle nudge increment (1mm / 10mm)">{nudgeStep}mm</Btn>
                    <Btn size="sm" disabled={grpFrozen} onClick={() => handleGroupMove(sheet, grpKeys, -nudgeStep, 0)} aria-label="Move group left"><ArrowLeft size={11} /></Btn>
                    <Btn size="sm" disabled={grpFrozen} onClick={() => handleGroupMove(sheet, grpKeys, nudgeStep, 0)} aria-label="Move group right"><ArrowRight size={11} /></Btn>
                    <Btn size="sm" disabled={grpFrozen} onClick={() => handleGroupMove(sheet, grpKeys, 0, -nudgeStep)} aria-label="Move group down"><ArrowDown size={11} /></Btn>
                    <Btn size="sm" disabled={grpFrozen} onClick={() => handleGroupMove(sheet, grpKeys, 0, nudgeStep)} aria-label="Move group up"><ArrowUp size={11} /></Btn>
                  </div>
                  <Btn size="sm" disabled={grpFrozen} onClick={() => handleGroupRotate(sheet, grpKeys)} title="Rotate entire selected group 90° CW around its center (R)">
                    <RotateCw size={11} /> 90°
                  </Btn>
                  <Btn size="sm" disabled={grpFrozen} onClick={() => handleGroupMirror(sheet, grpKeys, "x", false)} title="Rearrange selected group horizontally (left ↔ right) without flipping part geometry">
                    <FlipHorizontal2 size={11} /> Mirror X
                  </Btn>
                  <Btn size="sm" disabled={grpFrozen} onClick={() => handleGroupMirror(sheet, grpKeys, "y", false)} title="Rearrange selected group vertically (top ↔ bottom) without flipping part geometry">
                    <FlipVertical2 size={11} /> Mirror Y
                  </Btn>
                  <Btn size="sm" disabled={grpFrozen} variant="ghost" onClick={() => handleGroupMirror(sheet, grpKeys, "x", true)} title="Rigid mirror X: swap group positions AND flip each part's geometry X">
                    <FlipHorizontal2 size={11} /> Flip MX
                  </Btn>
                  <Btn size="sm" disabled={grpFrozen} variant="ghost" onClick={() => handleGroupMirror(sheet, grpKeys, "y", true)} title="Rigid mirror Y: swap group positions AND flip each part's geometry Y">
                    <FlipVertical2 size={11} /> Flip MY
                  </Btn>
                  <span className="h-4 w-px bg-slate-300 dark:bg-white/[0.1]" />
                  <Btn size="sm" disabled={grpFrozen} variant="ghost" onClick={() => handleGroupAlign(sheet, grpKeys, "left")} title="Align group left edges">L</Btn>
                  <Btn size="sm" disabled={grpFrozen} variant="ghost" onClick={() => handleGroupAlign(sheet, grpKeys, "right")} title="Align group right edges">R</Btn>
                  <Btn size="sm" disabled={grpFrozen} variant="ghost" onClick={() => handleGroupAlign(sheet, grpKeys, "top")} title="Align group top edges">T</Btn>
                  <Btn size="sm" disabled={grpFrozen} variant="ghost" onClick={() => handleGroupAlign(sheet, grpKeys, "bottom")} title="Align group bottom edges">B</Btn>
                  <Btn size="sm" variant={freeDragEnabled ? "ok" : "ghost"} onClick={toggleFreeDrag} title="Free Drag ON: drag parts outside the sheet and rearrange freely">
                    <Move size={11} /> {freeDragEnabled ? "Free Drag ON" : "Free Drag OFF"}
                  </Btn>
                  {uniqueCabs.size === 1 && groupParts.length < sheet.placed.filter((p) => p.part.cabId === groupParts[0].part.cabId).length && (
                    <Btn size="sm" variant="ghost" onClick={() => handleSelectSameCabinet(groupParts[0].part.cabId, sheet)}>
                      Same Cab
                    </Btn>
                  )}
                  <Btn size="sm" variant="ghost" disabled={grpFrozen} onClick={() => handleGroupReset(sheet, grpKeys)} title="Reset selected parts to automatic nested positions">
                    <RotateCcw size={11} /> Reset Group
                  </Btn>
                  {groupParts.length === 2 && spareKeys.length === 2 && !grpFrozen && (
                    <Btn
                      size="sm"
                      variant="ok"
                      onClick={() => handleMergeSpareToeKicks(spareKeys[0], spareKeys[1])}
                      title="Merge both adjacent extra toe kicks into one combined strip"
                    >
                      Merge into one
                    </Btn>
                  )}
                  {spareKeys.length > 0 && !grpFrozen && (
                    <Btn
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        const byKey = new Map(sheet.placed.filter((p) => p.instanceKey).map((p) => [p.instanceKey!, p]));
                        pushUndoSnapshot();
                        setManualSheetPlacements((prev) => {
                          const next = { ...prev };
                          for (const k of spareKeys) {
                            const p = byKey.get(k);
                            if (!p) continue;
                            next[k] = { sheetIndex: sheet.index, x: p.x, y: p.y, rotated: p.rotated, removed: true };
                          }
                          return next;
                        });
                        setSelectedGroupKeys(new Set());
                        emitToast(`Removed ${spareKeys.length} extra toe kick${spareKeys.length === 1 ? "" : "s"}.`, "ok");
                      }}
                    >
                      <Trash2 size={11} /> Delete Kicks ({spareKeys.length})
                    </Btn>
                  )}
                  <Btn size="sm" variant="ghost" onClick={() => { setSelectedGroupKeys(new Set()); setSelectedPlacedKey(null); }} aria-label="Clear group selection">
                    <X size={11} />
                  </Btn>
                </div>
              </div>
            );
          })() : selectedPlacement ? (() => {
            const { sheet, placed } = selectedPlacement;
            const ikey = placed.instanceKey!;
            const margin = settings.sheetMargin;
            const sw = sheet.sheetW || settings.sheetW;
            const sh = sheet.sheetH || settings.sheetH;
            const blX = Math.round((margin + placed.x) * 10) / 10;
            const blY = Math.round((margin + placed.y) * 10) / 10;
            const brX = Math.round((blX + placed.w) * 10) / 10;
            const tlY = Math.round((blY + placed.h) * 10) / 10;
            const curDeg = effectiveRotDeg(placed);
            const isLockedCut = isSheetFrozen(cutState, selectedPlacement.group.key, sheet.index) || isFrozenPlacedPartKey(cutState.frozenSheets, ikey);
            const canRotate = !placed.part.grain && !isLockedCut;
            const evalRes = evaluateSheetPlacements(sheet, settings);
            const hasIssue = evalRes.collidingIndices.has(selectedPlacement.index) || evalRes.outOfBoundsIndices.has(selectedPlacement.index);
            const partXform = { rotDeg: curDeg, mirrorX: placed.mirrorX, mirrorY: placed.mirrorY };
            const xformBadge = [
              curDeg !== 0 ? ` ↻${curDeg}°` : "",
              placed.mirrorX ? " ↔X" : "",
              placed.mirrorY ? " ↕Y" : "",
            ].join("");
            const applyBoardCorner = (nextCanonX: number, nextCanonY: number) => {
              commitPlacedMove(ikey, sheet.index, nextCanonX, nextCanonY, placed.rotated, partXform);
            };
            const nudge = (dx: number, dy: number) => applyBoardCorner(placed.x + dx, placed.y + dy);
            return (
              <>
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="inline-flex items-center gap-1 font-semibold text-sky-900 dark:text-sky-200 whitespace-nowrap">
                    <Move size={13} className="text-sky-600 dark:text-sky-400" />
                    {placed.part.name}
                  </span>
                  <span className="font-mono text-[10.5px] text-ink-300 tabular-nums whitespace-nowrap">
                    Sht #{sheet.index + 1} · {Math.round(placed.w)}×{Math.round(placed.h)}mm{xformBadge} · ({sw}×{sh})
                  </span>
                  {cncLockedInstanceKeys.has(ikey) && (
                    <Chip tone="amber"><Lock size={10} /> CNC Locked</Chip>
                  )}
                  {hasIssue && (
                    <Chip tone="red">Overlap / Margin Breach</Chip>
                  )}
                  {(() => {
                    const gCheck = inspectPlacedDrawerGroove(placed, settings.nestFrom);
                    if (!gCheck.needsFlip) return null;
                    return (
                      <>
                        <Chip tone="amber">Groove {gCheck.grooveEdge === "bottom" ? "↓" : "←"}</Chip>
                        {!isLockedCut && (
                          <Btn
                            size="sm"
                            variant="warn"
                            className="!py-0.5 !px-1.5 text-[10px]"
                            title="Flip this drawer side 180° in place (keeps size, grain, and neighbors untouched)"
                            onClick={() => {
                              const nextDeg = (((curDeg + 180) % 360) as RotDeg);
                              commitPlacedMove(ikey, sheet.index, placed.x, placed.y, nextDeg === 90 || nextDeg === 270, {
                                rotDeg: nextDeg,
                                mirrorX: placed.mirrorX,
                                mirrorY: placed.mirrorY,
                              });
                              emitToast(`Flipped ${placed.part.name} 180° so its groove faces visual top/right.`, "ok");
                            }}
                          >
                            <RotateCw size={10} /> Fix 180°
                          </Btn>
                        )}
                      </>
                    );
                  })()}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <label className="inline-flex items-center gap-1 text-[10.5px] font-mono text-ink-200">
                    <span>BL X</span>
                    <input type="number" step={1} className="inp !w-16 !py-0.5 !px-1 text-[10.5px] font-mono tabular-nums" value={blX}
                      onChange={(e) => applyBoardCorner((Number(e.target.value) || 0) - margin, placed.y)} />
                  </label>
                  <label className="inline-flex items-center gap-1 text-[10.5px] font-mono text-ink-200">
                    <span>BL Y</span>
                    <input type="number" step={1} className="inp !w-16 !py-0.5 !px-1 text-[10.5px] font-mono tabular-nums" value={blY}
                      onChange={(e) => applyBoardCorner(placed.x, (Number(e.target.value) || 0) - margin)} />
                  </label>
                  <label className="inline-flex items-center gap-1 text-[10.5px] font-mono text-ink-200">
                    <span>BR X</span>
                    <input type="number" step={1} className="inp !w-16 !py-0.5 !px-1 text-[10.5px] font-mono tabular-nums" value={brX}
                      onChange={(e) => applyBoardCorner((Number(e.target.value) || 0) - margin - placed.w, placed.y)} />
                  </label>
                  <label className="inline-flex items-center gap-1 text-[10.5px] font-mono text-ink-200">
                    <span>TL Y</span>
                    <input type="number" step={1} className="inp !w-16 !py-0.5 !px-1 text-[10.5px] font-mono tabular-nums" value={tlY}
                      onChange={(e) => applyBoardCorner(placed.x, (Number(e.target.value) || 0) - margin - placed.h)} />
                  </label>
                  <span className="hidden xl:inline text-[10px] font-mono text-ink-400 tabular-nums">
                    TR({brX}, {tlY})
                  </span>
                  <span className="h-4 w-px bg-slate-300 dark:bg-white/[0.1]" />
                  <div className="inline-flex items-center gap-0.5">
                    <Btn size="sm" onClick={() => setNudgeStep((s) => (s === 1 ? 10 : 1))} title="Toggle nudge increment (1mm / 10mm)">{nudgeStep}mm</Btn>
                    <Btn size="sm" onClick={() => nudge(-nudgeStep, 0)} aria-label="Nudge left"><ArrowLeft size={11} /></Btn>
                    <Btn size="sm" onClick={() => nudge(nudgeStep, 0)} aria-label="Nudge right"><ArrowRight size={11} /></Btn>
                    <Btn size="sm" onClick={() => nudge(0, -nudgeStep)} aria-label="Nudge down"><ArrowDown size={11} /></Btn>
                    <Btn size="sm" onClick={() => nudge(0, nudgeStep)} aria-label="Nudge up"><ArrowUp size={11} /></Btn>
                  </div>
                  <Btn size="sm" disabled={!canRotate} title={isLockedCut ? "Frozen cut sheet is locked" : placed.part.grain ? "Grain-locked part cannot rotate" : "Rotate placed part 90° clockwise (shortcut: R)"}
                    onClick={() => {
                      const nextDeg = ((curDeg + 90) % 360) as RotDeg;
                      commitPlacedMove(ikey, sheet.index, placed.x, placed.y, nextDeg === 90 || nextDeg === 270, {
                        rotDeg: nextDeg,
                        mirrorX: placed.mirrorX,
                        mirrorY: placed.mirrorY,
                      });
                      emitToast(`Rotated ${placed.part.name} to ${nextDeg}°.`, "ok");
                    }}>
                    <RotateCw size={11} /> 90°
                  </Btn>
                  <Btn
                    size="sm"
                    disabled={isLockedCut}
                    variant={placed.mirrorX ? "ok" : "ghost"}
                    title={isLockedCut ? "Frozen cut sheet is locked" : "Mirror selected part horizontally (left ↔ right)"}
                    onClick={() => {
                      const nextMX = !placed.mirrorX;
                      commitPlacedMove(ikey, sheet.index, placed.x, placed.y, placed.rotated, {
                        rotDeg: curDeg,
                        mirrorX: nextMX,
                        mirrorY: placed.mirrorY,
                      });
                      emitToast(`${nextMX ? "Mirrored" : "Un-mirrored"} ${placed.part.name} horizontally (X).`, "ok");
                    }}
                  >
                    <FlipHorizontal2 size={11} /> Mirror X
                  </Btn>
                  <Btn
                    size="sm"
                    disabled={isLockedCut}
                    variant={placed.mirrorY ? "ok" : "ghost"}
                    title={isLockedCut ? "Frozen cut sheet is locked" : "Mirror selected part vertically (top ↔ bottom)"}
                    onClick={() => {
                      const nextMY = !placed.mirrorY;
                      commitPlacedMove(ikey, sheet.index, placed.x, placed.y, placed.rotated, {
                        rotDeg: curDeg,
                        mirrorX: placed.mirrorX,
                        mirrorY: nextMY,
                      });
                      emitToast(`${nextMY ? "Mirrored" : "Un-mirrored"} ${placed.part.name} vertically (Y).`, "ok");
                    }}
                  >
                    <FlipVertical2 size={11} /> Mirror Y
                  </Btn>
                  <Btn
                    size="sm"
                    variant={swapArmedKey === ikey ? "warn" : "ghost"}
                    title={swapArmedKey === ikey ? "Click another part on any sheet of the same material to swap (Esc to cancel)" : "Arm cross-sheet swap, or drag this part directly onto another part"}
                    onClick={() => {
                      if (swapArmedKey === ikey) {
                        setSwapArmedKey(null);
                      } else {
                        setSwapArmedKey(ikey);
                        emitToast(`Click any compatible part to swap with ${placed.part.name} (Esc to cancel).`, "ok");
                      }
                    }}
                  >
                    <ArrowLeftRight size={11} /> {swapArmedKey === ikey ? "Cancel Swap" : "Swap"}
                  </Btn>
                  {selectedPlacement.group.sheets.length > 1 && (
                    <select
                      aria-label="Move selected part to another sheet"
                      title="Move this part to another sheet in the same material group"
                      className="h-[26px] rounded-[4px] border border-sky-500/40 bg-white/90 px-1.5 text-[10.5px] font-medium text-ink-200 dark:bg-white/[0.06] cursor-pointer disabled:opacity-50"
                      disabled={isLockedCut || cncLockedInstanceKeys.has(ikey)}
                      value=""
                      onChange={(e) => {
                        const idx = Number(e.target.value);
                        if (Number.isInteger(idx)) handleMovePartToSheet(ikey, idx);
                      }}
                    >
                      <option value="">Move to sheet…</option>
                      {selectedPlacement.group.sheets
                        .filter((sh) => sh.index !== sheet.index)
                        .map((sh) => {
                          const dstFrozen = isSheetFrozen(cutState, selectedPlacement.group.key, sh.index);
                          return (
                            <option key={sh.index} value={sh.index} disabled={dstFrozen}>
                              Sheet #{sh.index + 1} ({sh.placed.length} pcs{dstFrozen ? " · Frozen" : ""})
                            </option>
                          );
                        })}
                    </select>
                  )}
                  {manualUndoStack.length > 0 && (
                    <Btn size="sm" variant="ghost" title="Undo last nesting move, swap, or rotation (Ctrl+Z)" onClick={undoManualPlacement}>
                      <Undo2 size={11} /> Undo
                    </Btn>
                  )}
                  {manualRedoStack.length > 0 && (
                    <Btn size="sm" variant="ghost" title="Redo nesting move, swap, or rotation (Ctrl+Y)" onClick={redoManualPlacement}>
                      <Redo2 size={11} /> Redo
                    </Btn>
                  )}
                  <Btn size="sm" variant={freeDragEnabled ? "ok" : "ghost"} onClick={toggleFreeDrag} title="Free Drag ON: drag parts outside the sheet and rearrange freely (off = clamped inside sheet margins)">
                    <Move size={11} /> {freeDragEnabled ? "Free Drag ON" : "Free Drag OFF"}
                  </Btn>
                  <Btn size="sm" variant={snapEnabled ? "ok" : "ghost"} onClick={() => setSnapEnabled((s) => !s)} title="Toggle edge & clearance snap-assist while dragging (hold Alt to bypass)">
                    <Magnet size={11} /> {snapEnabled ? "Snap ON" : "Snap OFF"}
                  </Btn>
                  <Btn size="sm" variant={autoPushEnabled ? "ok" : "ghost"} disabled={freeDragEnabled} onClick={() => setAutoPushEnabled((s) => !s)} title={freeDragEnabled ? "Turn off Free Drag to use Auto Push" : "Automatically slide unlocked neighbor parts aside while keeping cut-bit spacing"}>
                    <Move size={11} /> {autoPushEnabled ? "Auto Push ON" : "Auto Push OFF"}
                  </Btn>
                  <Btn size="sm" variant="ghost" onClick={() => handleSelectSameCabinet(placed.part.cabId, sheet)} title="Select all parts from this cabinet on this sheet to move, rotate, or mirror as a group">
                    Same Cab
                  </Btn>
                  {manualSheetPlacements[ikey] && (
                    <Btn
                      size="sm"
                      disabled={cncLockedInstanceKeys.has(ikey)}
                      title={cncLockedInstanceKeys.has(ikey) ? "Part is locked in CNC Output — unlock it there first" : "Reset this part to its nested position"}
                      onClick={() => {
                        if (cncLockedInstanceKeys.has(ikey)) return;
                        pushUndoSnapshot();
                        setManualSheetPlacements((prev) => {
                          const next = { ...prev };
                          delete next[ikey];
                          return next;
                        });
                      }}
                    >
                      <RotateCcw size={11} /> Reset Part
                    </Btn>
                  )}
                  {isSpareToeKickPart(placed.part) && !isSheetFrozen(cutState, selectedPlacement.group.key, sheet.index) && (
                    <Btn
                      size="sm"
                      variant="danger"
                      title="Delete this extra spare toe-kick strip to keep the larger remnant (synced to DXF & CNC)"
                      onClick={deleteSelectedSpareKick}
                    >
                      <Trash2 size={11} /> Delete Extra Kick
                    </Btn>
                  )}
                  {(isSheetFrozen(cutState, selectedPlacement.group.key, sheet.index) || isFrozenPlacedPartKey(cutState.frozenSheets, ikey)) && (
                    <span className="inline-flex items-center gap-1 rounded-[4px] border border-emerald-500/40 bg-emerald-500/12 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                      <Lock size={11} /> Frozen Cut Sheet (Locked)
                    </span>
                  )}
                  <Btn size="sm" variant="ghost" onClick={() => setSelectedPlacedKey(null)} aria-label="Deselect part">
                    <X size={11} />
                  </Btn>
                </div>
              </>
            );
          })() : (
            <div className="flex items-center gap-2 text-ink-200">
              <span>
                {removedSpareCount > 0 && movedManualCount > 0 && (
                  <><b>{movedManualCount}</b> manual placement{movedManualCount === 1 ? "" : "s"} &amp; <b>{removedSpareCount}</b> removed extra kick{removedSpareCount === 1 ? "" : "s"} active (synced to DXF &amp; CNC).</>
                )}
                {removedSpareCount > 0 && movedManualCount === 0 && (
                  <><b>{removedSpareCount}</b> extra toe kick{removedSpareCount === 1 ? "" : "s"} removed to keep cleaner remnants (synced to DXF &amp; CNC).</>
                )}
                {removedSpareCount === 0 && movedManualCount > 0 && (
                  <><b>{movedManualCount}</b> manual placement{movedManualCount === 1 ? "" : "s"} active · Drag parts freely (even outside sheet) · <b>Shift+Click</b> or drag box on empty space to select a group · <b>R</b> rotate · <b>Ctrl+Z</b> undo.</>
                )}
              </span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            {removedSpareCount > 0 && (
              <Btn size="sm" variant="ok" onClick={restoreRemovedSpareKicks} title="Restore deleted extra spare toe-kick strips">
                <RotateCcw size={11} /> Restore Removed Kicks ({removedSpareCount})
              </Btn>
            )}
            {selectedPlacement && (() => {
              const selSheet = selectedPlacement.sheet;
              const selSheetManualCount = selSheet.placed.reduce(
                (n, p) => n + (p.instanceKey && manualSheetPlacements[p.instanceKey] && !manualSheetPlacements[p.instanceKey]!.removed ? 1 : 0),
                0,
              );
              const selSheetFrozen =
                isSheetFrozen(cutState, selectedPlacement.group.key, selSheet.index) ||
                selSheet.placed.some((p) => isFrozenPlacedPartKey(cutState.frozenSheets, p.instanceKey));
              if (selSheetManualCount === 0 || selSheetFrozen) return null;
              return (
                <Btn
                  size="sm"
                  onClick={() => handleResetSheet(selSheet)}
                  title={`Reset manual edits on Sheet #${selSheet.index + 1} only (keeps all other sheets unchanged)`}
                >
                  <RotateCcw size={11} /> Reset Sheet #{selSheet.index + 1} ({selSheetManualCount})
                </Btn>
              );
            })()}
            {movedManualCount > 0 && (
              confirmResetAllManual ? (
                <div className="inline-flex items-center gap-1">
                  <Btn size="sm" variant="danger" onClick={handleResetAllSheets}>
                    <RotateCcw size={11} /> Confirm Reset All ({movedManualCount})
                  </Btn>
                  <Btn size="sm" variant="ghost" onClick={() => setConfirmResetAllManual(false)}>
                    Cancel
                  </Btn>
                </div>
              ) : (
                <Btn
                  size="sm"
                  variant="danger"
                  onClick={() => setConfirmResetAllManual(true)}
                  title="Reset manual moves, rotations, and mirrors across every sheet"
                >
                  <RotateCcw size={11} /> Reset All Sheets ({movedManualCount})
                </Btn>
              )
            )}
          </div>
        </div>
      )}

      {/* Docked Workspace Split: Foldable Left Summary/Offcuts | Roomy Right Sheets Canvas */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row lg:overflow-hidden">
        {!summaryOpen ? (
          <aside className="shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#09101a] flex lg:flex-col items-center justify-between lg:justify-start gap-2 px-4 py-2 lg:w-11 lg:px-1.5 lg:py-3">
            <button
              type="button"
              onClick={() => setSummaryOpenPersist(true)}
              aria-label="Expand Batch Summary and Offcuts"
              title="Expand Batch Summary & Offcuts"
              className="inline-flex items-center gap-2 rounded-[5px] border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0f1826] px-2.5 py-1.5 lg:px-1.5 lg:py-2 text-[11.5px] font-semibold text-ink-200 hover:border-sky-500/60 hover:text-sky-700 dark:hover:text-sky-300 transition-colors cursor-pointer"
            >
              <PanelLeftOpen size={14} className="shrink-0 text-sky-600 dark:text-sky-400" />
              <span className="lg:hidden">Batch Summary &amp; Offcuts ({sheetsTotal} sh · {(avgUtil * 100).toFixed(1)}%)</span>
            </button>
            <button
              type="button"
              onClick={() => setSummaryOpenPersist(true)}
              className="hidden lg:block [writing-mode:vertical-rl] rotate-180 select-none text-[11px] font-semibold tracking-wide text-ink-400 hover:text-sky-600 dark:hover:text-sky-300 py-2 cursor-pointer"
            >
              Batch Summary · {sheetsTotal} sh
            </button>
          </aside>
        ) : (
        <aside className="lg:w-[320px] xl:w-[350px] shrink-0 lg:min-h-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#09101a] lg:overflow-y-auto overscroll-contain">
          <div className="cad-pane-header !px-3.5 !py-2.5">
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="truncate">Batch Summary &amp; Offcuts</span>
              <span
                title={`Origin ${settings.cncSimulation.origin}: ${NEST_ORIGIN_EDGE_CLEARANCE}mm Bottom & Left when room permits; ${Math.max(NEST_OTHER_EDGE_CLEARANCE, settings.sheetMargin, gapForCutBit(settings.bitDiameter))}mm min edge & gap (Bit Ø + 0.01mm). Reserves +${NEST_SHIFT_HEADROOM_MM}mm shift headroom. Direction ${settings.nestDirection}, from "${settings.nestFrom}"${settings.grainLock ? ", grain locked" : ""}.`}
                aria-label="Nesting margin and origin rules"
                className="inline-flex cursor-help text-ink-400 hover:text-sky-600 dark:hover:text-sky-400 shrink-0"
              >
                <Info size={12} />
              </span>
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {visibleGroups.length > 0 && (
                <span className="font-mono text-[10.5px] tabular-nums text-ink-400">
                  {visibleGroups.length} mat{visibleGroups.length === 1 ? "" : "s"}
                </span>
              )}
              <button
                type="button"
                onClick={() => setSummaryOpenPersist(false)}
                aria-label="Fold Batch Summary and Offcuts"
                title="Fold Batch Summary & Offcuts to give more space to sheets"
                className="inline-flex h-6 items-center gap-1 rounded-[4px] border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0f1826] px-1.5 text-[10.5px] font-medium text-ink-300 hover:border-sky-500/60 hover:text-sky-700 dark:hover:text-sky-300 transition-colors cursor-pointer"
              >
                <PanelLeftClose size={12} className="hidden lg:inline" />
                <ChevronUp size={12} className="lg:hidden" />
                <span>Fold</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 p-3.5 border-b border-slate-200 dark:border-white/[0.07]">
            <Stat label="Parts" value={String(partsToNestCount)} tone="#0284c7" />
            <Stat
              label={frozenSheetsTotal > 0 ? "Uncut / Total" : "Sheets"}
              value={frozenSheetsTotal > 0 ? `${uncutSheetsTotal}/${sheetsTotal}` : String(sheetsTotal)}
              tone="#0284c7"
            />
            <Stat label="Avg util" value={`${(avgUtil * 100).toFixed(1)}%`} tone="#2dd4bf" />
            <Stat
              label="Waste"
              value={(
                (visibleGroups.reduce((a, g) => a + g.sheets.reduce((sa, s) => sa + (s.sheetW || settings.sheetW) * (s.sheetH || settings.sheetH), 0), 0) - visibleGroups.reduce((a, g) => a + g.totalArea, 0)) / 1e6
              ).toFixed(2)}
              unit="m²"
              tone="#fb7185"
            />
            {frozenSheetsTotal > 0 && (
              <button
                type="button"
                onClick={() => setFrozenModalOpen(true)}
                aria-label={`View ${frozenSheetsTotal} frozen cut sheets`}
                title="Click to inspect frozen cut sheets, jump to a board, or reset cut marks"
                className="group col-span-2 flex items-center justify-between rounded-[5px] border border-emerald-500/30 bg-ink-850 dark:bg-ink-900/70 px-3 py-1.5 text-left transition-colors hover:border-emerald-500/70 hover:bg-emerald-50/70 dark:hover:bg-emerald-500/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
              >
                <span className="text-[11px] font-semibold text-ink-300">Frozen cut sheets</span>
                <span className="font-mono text-[12px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {frozenSheetsTotal} · View
                </span>
              </button>
            )}
            {visibleGroups.length > 0 && (() => {
              let usableTotal = 0;
              let realArea = 0;
              let spareArea = 0;
              for (const g of visibleGroups) {
                for (const s of g.sheets) {
                  const sw = Math.max(1, (s.sheetW || settings.sheetW) - 2 * settings.sheetMargin);
                  const sh = Math.max(1, (s.sheetH || settings.sheetH) - 2 * settings.sheetMargin);
                  usableTotal += sw * sh;
                  for (const pp of s.placed) {
                    const a = pp.w * pp.h;
                    if (isSpareToeKickPart(pp.part)) spareArea += a;
                    else realArea += a;
                  }
                }
              }
              if (usableTotal <= 0) return null;
              const realPct = Math.min(100, (realArea / usableTotal) * 100);
              const sparePct = Math.min(100 - realPct, (spareArea / usableTotal) * 100);
              const wastePct = Math.max(0, 100 - realPct - sparePct);
              return (
                <div className="col-span-2 pt-1">
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800" role="img" aria-label={`Real parts ${realPct.toFixed(1)}%, bonus spares ${sparePct.toFixed(1)}%, waste and kerf ${wastePct.toFixed(1)}%`}>
                    <div className="bg-teal-500" style={{ width: `${realPct}%` }} title={`Real parts: ${realPct.toFixed(1)}%`} />
                    {sparePct > 0.05 && <div className="bg-amber-400" style={{ width: `${sparePct}%` }} title={`Bonus spare strips: ${sparePct.toFixed(1)}%`} />}
                    <div className="bg-rose-400/75" style={{ width: `${wastePct}%` }} title={`Waste / kerf: ${wastePct.toFixed(1)}%`} />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono tabular-nums text-ink-400">
                    <span className="text-teal-700 dark:text-teal-400">Parts {realPct.toFixed(1)}%</span>
                    {sparePct > 0.05 && <span className="text-amber-700 dark:text-amber-300">Spares {sparePct.toFixed(1)}%</span>}
                    <span className="text-rose-700 dark:text-rose-400">Waste {wastePct.toFixed(1)}%</span>
                  </div>
                </div>
              );
            })()}
            {cutPartsCount > 0 && (
              <button
                type="button"
                onClick={() => setExcludedModalOpen(true)}
                aria-label={`View ${cutPartsCount} cut-excluded parts`}
                title="Click to inspect, filter, and restore cut-excluded parts"
                className="group rounded-[5px] border border-emerald-500/30 bg-ink-850 dark:bg-ink-900/70 px-3 py-2 min-w-[104px] text-left transition-colors hover:border-emerald-500/70 hover:bg-emerald-50/70 dark:hover:bg-emerald-500/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
              >
                <div className="flex items-center justify-between gap-1 text-[10px] tracking-[0.06em] text-ink-400 font-semibold">
                  <span>Cut excluded</span>
                  <span className="text-[9.5px] font-semibold text-emerald-700 dark:text-emerald-400 group-hover:underline">View</span>
                </div>
                <div className="font-mono text-base font-semibold mt-0.5 text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {cutPartsCount}
                </div>
              </button>
            )}
            {unplaced > 0 && (
              <button
                type="button"
                onClick={() => setUnplacedModalOpen(true)}
                aria-label={`View ${unplaced} unplaced parts`}
                title="Click to inspect unplaced parts and see why they did not fit"
                className="group rounded-[5px] border border-rose-500/35 bg-ink-850 dark:bg-ink-900/70 px-3 py-2 min-w-[104px] text-left transition-colors hover:border-rose-500/75 hover:bg-rose-50/70 dark:hover:bg-rose-500/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/50"
              >
                <div className="flex items-center justify-between gap-1 text-[10px] tracking-[0.06em] text-ink-400 font-semibold">
                  <span>Unplaced</span>
                  <span className="text-[9.5px] font-semibold text-rose-700 dark:text-rose-400 group-hover:underline">View</span>
                </div>
                <div className="font-mono text-base font-semibold mt-0.5 text-rose-700 dark:text-rose-400 tabular-nums">
                  {unplaced}
                </div>
              </button>
            )}
          </div>

          {setCutListOverrides && (
            <section className="border-b border-slate-200 dark:border-white/[0.07]" aria-label="Existing nesting part quantities">
              <div className="cad-prop-header">
                <span>Added Standalone Panels ({addedPanelParts.length})</span>
              </div>
              {addedPanelParts.length > 0 ? (
                <div className="max-h-48 overflow-y-auto divide-y divide-slate-200/70 dark:divide-white/[0.05]">
                  {addedPanelParts.map((part) => {
                    const quantity = Math.max(1, Math.round(part.qty));
                    const id = partToggleId(part);
                    return (
                      <div key={id} className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-white dark:bg-[#0b121e]">
                        <div className="min-w-0">
                          <div className="truncate text-[11px] font-medium text-ink-100">{part.name}</div>
                          <div className="truncate text-[10px] font-mono tabular-nums text-ink-400">
                            {part.w}×{part.h}mm · {partMatName(settings, { material: part.material, matId: part.matId ?? null })}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1" aria-label={`${part.name} quantity`}>
                          <button
                            type="button"
                            className="flex h-6 w-6 items-center justify-center rounded-[4px] border border-slate-300 dark:border-white/10 text-ink-200 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] disabled:opacity-40"
                            aria-label={`Decrease ${part.name} quantity`}
                            disabled={quantity <= 1}
                            onClick={() => setCutListOverrides((current) => ({ ...current, [id]: { ...current[id], qty: quantity - 1 } }))}
                          >
                            <Minus size={11} />
                          </button>
                          <span className="w-6 text-center text-[11.5px] font-semibold tabular-nums text-ink-100" aria-live="polite">{quantity}</span>
                          <button
                            type="button"
                            className="flex h-6 w-6 items-center justify-center rounded-[4px] border border-slate-300 dark:border-white/10 text-ink-200 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08]"
                            aria-label={`Increase ${part.name} quantity`}
                            onClick={() => setCutListOverrides((current) => ({ ...current, [id]: { ...current[id], qty: quantity + 1 } }))}
                          >
                            <Plus size={11} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="px-2.5 py-2 text-[10.5px] text-ink-400">No standalone panels added.</p>
              )}
            </section>
          )}

          {setSettings && (
            <section id="nest-remnant-library" className="border-b border-slate-200 dark:border-white/[0.07]" aria-label="Saved offcut stock library">
              <div className="cad-prop-header">
                <span className="flex items-center gap-1"><Recycle size={11} className="text-emerald-600 dark:text-emerald-400" /> Offcut Stock Library ({savedOffcuts.length})</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[10px] tabular-nums text-ink-400">{settings.useSavedOffcuts ? "ON" : "OFF"}</span>
                  {savedOffcuts.length > 0 && (
                    <button
                      type="button"
                      className="text-[10px] font-medium text-sky-700 dark:text-sky-300 hover:underline"
                      title="Print rack labels for filtered remnants"
                      onClick={() => openPrintWindow(remnantLabelsHtml(filteredSavedOffcuts, settings, project))}
                    >
                      Labels
                    </button>
                  )}
                </div>
              </div>
              <div className="p-2 space-y-1.5 bg-white dark:bg-[#0b121e]">
                <div className="flex items-center gap-1">
                  <select className="inp !w-auto !py-1 !px-1.5 text-[10.5px]" value={newOffcutMat} onChange={(e) => setNewOffcutMat(e.target.value as PartMaterial)} aria-label="Offcut material">
                    <option value="plywood">Ply {settings.bodyThk}mm</option>
                    <option value="back">Back {settings.backThk}mm</option>
                    <option value="mdf">MDF {settings.mdfThk}mm</option>
                  </select>
                  <input type="number" min={100} step={10} className="inp !w-16 !py-1 !px-1.5 text-[10.5px] font-mono tabular-nums" value={newOffcutW} onChange={(e) => setNewOffcutW(Math.max(100, Number(e.target.value) || 100))} aria-label="Offcut width mm" />
                  <span className="text-[10px] text-ink-400">×</span>
                  <input type="number" min={100} step={10} className="inp !w-16 !py-1 !px-1.5 text-[10.5px] font-mono tabular-nums" value={newOffcutH} onChange={(e) => setNewOffcutH(Math.max(100, Number(e.target.value) || 100))} aria-label="Offcut height mm" />
                  <Btn size="sm" onClick={() => {
                    const thk = newOffcutMat === "back" ? settings.backThk : newOffcutMat === "mdf" ? settings.mdfThk : settings.bodyThk;
                    const item: OffcutStockItem = {
                      id: uid(),
                      material: newOffcutMat,
                      matId: newOffcutMat === "mdf" ? null : settings.defaultPlyId,
                      thickness: thk,
                      w: Math.round(newOffcutW),
                      h: Math.round(newOffcutH),
                      qty: 1,
                      createdAt: new Date().toISOString().slice(0, 10),
                    };
                    setSettings({ ...settings, offcutLibrary: [...savedOffcuts, item] });
                    emitToast(`Saved ${item.w}×${item.h}mm remnant to stock library.`, "ok");
                  }} title="Add remnant stock sheet">
                    <Plus size={11} /> Add
                  </Btn>
                </div>

                {savedOffcuts.length > 0 && (
                  <div className="flex items-center gap-1">
                    <div className="flex items-center gap-0.5 rounded-[4px] bg-slate-100 dark:bg-white/[0.04] p-0.5 text-[10px]">
                      {(["all", "plywood", "mdf", "back"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setRemnantMatFilter(m)}
                          className={`rounded-[3px] px-1.5 py-0.5 font-medium transition-colors ${remnantMatFilter === m ? "bg-white dark:bg-[#1a263a] text-ink-100 shadow-xs" : "text-ink-400 hover:text-ink-200"}`}
                        >
                          {m === "all" ? "All" : m === "plywood" ? "Ply" : m === "mdf" ? "MDF" : "Back"}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      className="inp flex-1 !py-0.5 !px-1.5 text-[10.5px]"
                      placeholder="Filter rack / size…"
                      value={remnantQuery}
                      onChange={(e) => setRemnantQuery(e.target.value)}
                      aria-label="Filter saved remnants"
                    />
                  </div>
                )}

                {lastConsumedRemnant && (
                  <div className="flex items-center justify-between gap-2 rounded-[4px] border border-emerald-500/35 bg-emerald-50/80 dark:bg-emerald-500/10 px-2 py-1 text-[10px] text-emerald-900 dark:text-emerald-200">
                    <span>Marked <b>{lastConsumedRemnant.w}×{lastConsumedRemnant.h}</b> used.</span>
                    <button
                      type="button"
                      className="font-semibold underline"
                      onClick={() => {
                        const existing = savedOffcuts.find((x) => x.id === lastConsumedRemnant.id);
                        const restored = existing
                          ? savedOffcuts.map((x) => (x.id === lastConsumedRemnant.id ? lastConsumedRemnant : x))
                          : [...savedOffcuts, lastConsumedRemnant];
                        setSettings({ ...settings, offcutLibrary: restored });
                        setLastConsumedRemnant(null);
                        emitToast("Remnant restored to stock library.", "ok");
                      }}
                    >
                      Undo
                    </button>
                  </div>
                )}

                {filteredSavedOffcuts.length > 0 ? (
                  <div className="max-h-48 overflow-auto divide-y divide-slate-200/70 dark:divide-white/[0.05] rounded-[4px] border border-slate-200 dark:border-white/[0.07]">
                    {filteredSavedOffcuts.map((o) => {
                      const q = remnantQtyOf(o);
                      return (
                        <div key={o.id} className="px-2 py-1.5 space-y-1 text-[10.5px]">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="truncate text-ink-200 font-mono tabular-nums">
                              {partMatName(settings, { material: o.material, matId: o.matId })} · {o.thickness}mm · <b>{o.w}×{o.h}</b>
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                className="inline-flex items-center gap-0.5 rounded-[3px] border border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-400/10 px-1.5 py-0.5 text-[9.5px] font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                                title="Mark one piece consumed after cutting"
                                onClick={() => {
                                  const res = consumeSavedRemnant(savedOffcuts, o.id);
                                  setSettings({ ...settings, offcutLibrary: res.next });
                                  if (res.prevItem) setLastConsumedRemnant(res.prevItem);
                                  emitToast(res.removed ? `Marked ${o.w}×${o.h} remnant used & removed.` : `Decremented ${o.w}×${o.h} qty (${q - 1} left).`, "ok");
                                }}
                              >
                                <Check size={10} /> Used
                              </button>
                              <button type="button" className="text-ink-400 hover:text-red-500 p-0.5" aria-label="Remove saved offcut" onClick={() => setSettings({ ...settings, offcutLibrary: savedOffcuts.filter((x) => x.id !== o.id) })}>
                                <Trash2 size={11} />
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <label className="inline-flex items-center gap-1 text-[9.5px] text-ink-400">
                              Qty
                              <input
                                type="number"
                                min={1}
                                step={1}
                                className="inp !w-12 !py-0 !px-1 text-[10px] font-mono tabular-nums"
                                value={q}
                                onChange={(e) => {
                                  const nextQty = Math.max(1, Math.round(Number(e.target.value) || 1));
                                  setSettings({ ...settings, offcutLibrary: savedOffcuts.map((x) => (x.id === o.id ? { ...x, qty: nextQty } : x)) });
                                }}
                                aria-label="Remnant quantity"
                              />
                            </label>
                            <input
                              type="text"
                              className="inp flex-1 !py-0 !px-1.5 text-[10px]"
                              placeholder="Rack / shelf (e.g. A2)"
                              value={o.location ?? ""}
                              onChange={(e) => {
                                setSettings({ ...settings, offcutLibrary: savedOffcuts.map((x) => (x.id === o.id ? { ...x, location: e.target.value } : x)) });
                              }}
                              aria-label="Remnant rack location"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[10px] text-ink-400">
                    {savedOffcuts.length === 0 ? "Save detected remnants below or add leftover boards to reuse them first." : "No remnants match the current filter."}
                  </p>
                )}
              </div>
            </section>
          )}

          {offcutInventory.length > 0 && (
            <section className="border-b border-slate-200 dark:border-white/[0.07]" aria-label="Reusable offcut inventory">
              <div className="cad-prop-header">
                <span>Detected Remnants ({offcutInventory.length})</span>
                <span className="font-mono text-[10px] tabular-nums text-teal-700 dark:text-teal-300">{(reusableOffcutArea / 1e6).toFixed(2)} m²</span>
              </div>
              {setSettings && (
                <div className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 border-b border-slate-200/70 dark:border-white/[0.05] bg-white dark:bg-[#0b121e] text-[10px]">
                  <span className="inline-flex items-center gap-1 text-ink-400">
                    Min
                    <input
                      type="number"
                      min={100}
                      step={50}
                      className="inp !w-12 !py-0 !px-1 text-[10px] font-mono tabular-nums"
                      value={remMinW}
                      onChange={(e) => setSettings({ ...settings, remnantMinWidth: Math.max(100, Number(e.target.value) || 250) })}
                      aria-label="Minimum remnant width"
                    />
                    ×
                    <input
                      type="number"
                      min={100}
                      step={50}
                      className="inp !w-12 !py-0 !px-1 text-[10px] font-mono tabular-nums"
                      value={remMinH}
                      onChange={(e) => setSettings({ ...settings, remnantMinHeight: Math.max(100, Number(e.target.value) || 250) })}
                      aria-label="Minimum remnant height"
                    />
                  </span>
                  <button
                    type="button"
                    className="rounded-[3px] border border-emerald-500/40 bg-emerald-50/80 dark:bg-emerald-400/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                    onClick={() => {
                      const candidates = rankedOffcuts.map(({ group, sheet, offcut }) => ({
                        material: group.material,
                        matId: group.matId,
                        thickness: group.thickness,
                        w: offcut.w,
                        h: offcut.h,
                        label: `Sheet #${sheet.index + 1}`,
                      }));
                      const res = mergeDetectedRemnants(savedOffcuts, candidates, remMinW, remMinH);
                      if (res.addedCount > 0) {
                        setSettings({ ...settings, offcutLibrary: res.next });
                        emitToast(`Saved ${res.addedCount} remnant${res.addedCount === 1 ? "" : "s"} (${res.skippedSmall} small, ${res.skippedDup} already saved).`, "ok");
                      } else {
                        emitToast(`No new remnants ≥ ${remMinW}×${remMinH}mm (${res.skippedSmall} too small, ${res.skippedDup} saved).`, "warn");
                      }
                    }}
                  >
                    Save All
                  </button>
                </div>
              )}
              {largestOffcut && (
                <div className="px-2.5 py-1.5 text-[10.5px] text-ink-300 border-b border-slate-200/70 dark:border-white/[0.05] bg-white dark:bg-[#0b121e]">
                  Largest remnant: <span className="font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-300">{Math.round(largestOffcut.w)}×{Math.round(largestOffcut.h)} mm</span>
                </div>
              )}
              <div className="max-h-56 overflow-auto">
                <table className="tbl w-full">
                  <thead>
                    <tr>
                      <th>Mat / Sht</th>
                      <th className="!text-right">Size (mm)</th>
                      <th className="!text-right">Save</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankedOffcuts.map(({ group, sheet, offcut }, index) => {
                      const wMm = Math.round(offcut.w);
                      const hMm = Math.round(offcut.h);
                      const exists = savedOffcuts.some(
                        (x) => x.material === group.material && (x.matId ?? null) === (group.matId ?? null) && x.w === wMm && x.h === hMm,
                      );
                      return (
                        <tr key={`${group.key}#${sheet.index}#${index}`}>
                          <td className="!text-[11px]">
                            {groupLabel(group.key)} <span className="text-ink-400">#{sheet.index + 1}</span>
                          </td>
                          <td className="!text-right font-mono !text-[11px]">{offcut.w.toFixed(0)}×{offcut.h.toFixed(0)}</td>
                          <td className="!text-right">
                            {setSettings && (
                              <button
                                type="button"
                                disabled={exists}
                                className={`rounded-[3px] border px-1.5 py-0.5 text-[10px] font-medium ${
                                  exists
                                    ? "border-slate-300 dark:border-white/[0.1] bg-slate-100 dark:bg-white/[0.04] text-ink-400 cursor-default"
                                    : "border-emerald-500/35 bg-emerald-50/80 dark:bg-emerald-400/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                                }`}
                                title={exists ? "Already in Offcut Stock Library" : "Save this remnant to the Offcut Stock Library"}
                                onClick={() => {
                                  if (exists) return;
                                  setSettings({
                                    ...settings,
                                    offcutLibrary: [
                                      ...savedOffcuts,
                                      {
                                        id: uid(),
                                        material: group.material,
                                        matId: group.matId,
                                        thickness: group.thickness,
                                        w: wMm,
                                        h: hMm,
                                        qty: 1,
                                        label: `Sheet #${sheet.index + 1}`,
                                        createdAt: new Date().toISOString().slice(0, 10),
                                      },
                                    ],
                                  });
                                  emitToast(`Saved ${wMm}×${hMm}mm remnant.`, "ok");
                                }}
                              >
                                {exists ? "Saved" : "+ Stock"}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {storageWarning && (
            <div className="p-2.5 bg-amber-50/80 dark:bg-amber-400/[0.08] border-b border-amber-200 dark:border-amber-400/20 flex items-center gap-2 text-[11.5px] text-amber-900 dark:text-amber-200">
              <TriangleAlert size={14} className="shrink-0 text-amber-600 dark:text-amber-300" />
              <span>{storageWarning}</span>
            </div>
          )}

          {conservation && !conservation.ok && (
            <div className="p-2.5 bg-red-50/80 dark:bg-red-400/[0.08] border-b border-red-200 dark:border-red-400/20 flex items-center justify-between gap-2 text-[11.5px] text-red-900 dark:text-red-200" aria-label="Part conservation mismatch">
              <div className="flex items-center gap-2">
                <TriangleAlert size={14} className="shrink-0 text-red-600 dark:text-red-300" />
                <span>
                  Part count mismatch: <span className="font-mono tabular-nums">{conservation.placedRealCount}</span> placed +{" "}
                  <span className="font-mono tabular-nums">{conservation.unplacedCount}</span> unplaced +{" "}
                  <span className="font-mono tabular-nums">{conservation.deferredCount}</span> deferred vs{" "}
                  <span className="font-mono tabular-nums">{conservation.inputCount}</span> uncut input parts
                  {conservation.extraCount > 0 ? ` (${conservation.extraCount} extra)` : ""}. Please re-run Nesting.
                </span>
              </div>
              <Btn size="sm" variant="default" onClick={() => start("none")}>Re-nest</Btn>
            </div>
          )}

          {unplaced > 0 && (
            <div className="p-2.5 bg-red-50/70 dark:bg-red-400/[0.06]" aria-label="Unplaced parts">
              <div className="flex items-center gap-1.5 mb-2">
                <TriangleAlert size={14} className="text-red-600 dark:text-red-300 shrink-0" />
                <span className="text-[12px] font-semibold text-red-800 dark:text-red-200">Unplaced Parts ({unplaced})</span>
              </div>
              <div className="overflow-x-auto rounded-[4px] border border-red-200 dark:border-white/[0.08]">
                <table className="tbl w-full">
                  <thead>
                    <tr>
                      <th>Part</th>
                      <th className="!text-right">Size</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleGroups.flatMap((g) => g.unplacedParts.map((u) => ({ ...u, matId: g.matId }))).map((u, i) => (
                      <tr key={i}>
                        <td className="!text-[11px]">{u.cabName} · {u.name}</td>
                        <td className="!text-right font-mono !text-[11px]">{u.w}×{u.h}</td>
                        <td className="!text-[10.5px] text-red-700 dark:text-red-200/90">{u.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </aside>
        )}

        <div className="flex-1 min-h-0 lg:overflow-y-auto overscroll-contain p-4 lg:p-6 blueprint-grid">
          {visibleGroups.length === 0 && uncutNestableParts.length === 0 && cutPartsCount > 0 && (
            <div className="rounded-[5px] border border-emerald-500/40 bg-emerald-50/80 dark:bg-emerald-500/10 p-6 text-center text-[13px] text-emerald-900 dark:text-emerald-200">
              All {cutPartsCount} part{cutPartsCount === 1 ? "" : "s"} are marked Cut — <strong>0 parts left to nest</strong>. Restore any part from Cut List → Cut Parts to put it back on the board.
            </div>
          )}
          {groups.length > 0 && visibleGroups.length === 0 && (
            <div className="rounded-[5px] border border-amber-500/40 bg-amber-50/80 dark:bg-amber-500/10 p-4 text-[12px] text-amber-900 dark:text-amber-200">
              No nested sheets found for <strong>{groupLabel(matSelEff)}</strong> in the current layout. Run Nesting to pack this material, or switch back to <strong>All materials</strong>.
            </div>
          )}
          {visibleGroups.length > 0 && displayedGroups.length === 0 && filterGroup !== "all" && (
            <div className="rounded-[5px] border border-amber-500/40 bg-amber-50/80 dark:bg-amber-500/10 p-4 text-[12px] text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2 flex-wrap">
              <span>No nested sheets contain parts from the selected group.</span>
              <Btn size="sm" variant="ghost" onClick={() => setFilterGroup("all")}>Show all groups</Btn>
            </div>
          )}
          {(() => {
            const allOrderedSheetKeys = displayedGroups.flatMap((grp) => grp.sheets.map((sh) => sheetKey(grp, sh)));
            const activeZoomIdx = zoomSheetKey ? allOrderedSheetKeys.indexOf(zoomSheetKey) : -1;
            const handleNavigateZoomSheet = (delta: -1 | 1) => {
              if (activeZoomIdx < 0 || allOrderedSheetKeys.length === 0) return;
              const nextIdx = activeZoomIdx + delta;
              if (nextIdx >= 0 && nextIdx < allOrderedSheetKeys.length) {
                setZoomSheetKey(allOrderedSheetKeys[nextIdx]);
              }
            };
            return displayedGroups.map((g) => (
            <GroupView
              key={g.key}
              g={g}
              S={settings}
              cabTypeById={cabTypeById}
              selected={selSheets}
              onToggle={toggleSheet}
              onRenestGroup={prog.running || Boolean(singleMatRunning) ? undefined : () => renestSingleMaterial(g.key)}
              renestingGroup={singleMatRunning === g.key}
              sheetKey={(s) => sheetKey(g, s)}
              zoomSheetKey={zoomSheetKey}
              onSetZoomSheetKey={setZoomSheetKey}
              allOrderedSheetKeys={allOrderedSheetKeys}
              onNavigateZoomSheet={handleNavigateZoomSheet}
              editHolesMode={editHolesMode}
              onToggleEditHolesMode={() => setEditHolesMode((v) => !v)}
              onSetEditHolesMode={setEditHolesMode}
              targetSheetKey={targetSheetKey}
              targetPartKey={partTarget?.key ?? null}
              selectedPlacedKey={selectedPlacedKey}
              selectedGroupKeys={selectedGroupKeys}
              selectedSpareKeys={selectedSpareKeys}
              onToggleSpareKick={setManualSheetPlacements ? toggleSpareKickSelection : undefined}
              onToggleGroupPart={setManualSheetPlacements ? toggleGroupPartSelection : undefined}
              onSelectGroupKeys={setManualSheetPlacements ? handleSelectGroupKeys : undefined}
              onSelectSameCabinet={setManualSheetPlacements ? handleSelectSameCabinet : undefined}
              onSelectAllOnSheet={setManualSheetPlacements ? handleSelectAllOnSheet : undefined}
              onSelectPlacedPart={(k) => {
                if (k !== null && selectedSpareKeys.size > 0) setSelectedSpareKeys(new Set());
                if (k === null) setSelectedGroupKeys(new Set());
                else setSelectedGroupKeys(new Set([k]));
                setSelectedPlacedKey(k);
              }}
              snapEnabled={snapEnabled}
              autoPushEnabled={autoPushEnabled}
              freeDragEnabled={freeDragEnabled}
              lockedInstanceKeys={cncLockedInstanceKeys}
              onMovePlacedPart={setManualSheetPlacements ? commitPlacedMove : undefined}
              onMoveGroupParts={setManualSheetPlacements ? handleGroupMove : undefined}
              onMirrorGroupParts={setManualSheetPlacements ? handleGroupMirror : undefined}
              onRotateGroupParts={setManualSheetPlacements ? handleGroupRotate : undefined}
              onAlignGroupParts={setManualSheetPlacements ? handleGroupAlign : undefined}
              onResetGroupParts={setManualSheetPlacements ? handleGroupReset : undefined}
              onSwapPlacedParts={setManualSheetPlacements ? handleSwapPlacedParts : undefined}
              onMovePartToSheet={setManualSheetPlacements ? handleMovePartToSheet : undefined}
              onShiftSheet={setManualSheetPlacements ? handleShiftSheet : undefined}
              onMirrorSheet={setManualSheetPlacements ? handleMirrorSheet : undefined}
              onChangeSheetBit={handleChangeSheetCutBit}
              onLargestBottomLeft={setManualSheetPlacements ? handleLargestBottomLeft : undefined}
              onPullSheetInside={setManualSheetPlacements ? handlePullSheetInside : undefined}
              onUpdateManualClampHoles={setSettings ? (clampKey, holes) => {
                const prevMap = settings.qarnawiManualClampHolesBySheet ?? {};
                const nextMap = { ...prevMap };
                if (holes === null) {
                  delete nextMap[clampKey];
                } else {
                  nextMap[clampKey] = holes;
                }
                setSettings({ ...settings, qarnawiManualClampHolesBySheet: nextMap });
              } : undefined}
              onResetSheet={setManualSheetPlacements ? handleResetSheet : undefined}
              onResetAllManual={setManualSheetPlacements ? handleResetAllSheets : undefined}
              totalMovedManualCount={movedManualCount}
              onUndoManual={setManualSheetPlacements ? undoManualPlacement : undefined}
              onRedoManual={setManualSheetPlacements ? redoManualPlacement : undefined}
              canUndoManual={manualUndoStack.length > 0}
              canRedoManual={manualRedoStack.length > 0}
              onToggleSnap={() => setSnapEnabled((s) => !s)}
              onToggleAutoPush={() => setAutoPushEnabled((s) => !s)}
              onToggleFreeDrag={toggleFreeDrag}
              nudgeStep={nudgeStep}
              onToggleNudgeStep={() => setNudgeStep((s) => (s === 1 ? 10 : 1))}
              onFixDrawerGrooves={setManualSheetPlacements ? handleFixSheetDrawerGrooves : undefined}
              swapArmedKey={swapArmedKey}
              onArmSwap={setManualSheetPlacements ? setSwapArmedKey : undefined}
              onResetPlacedPart={
                setManualSheetPlacements
                  ? (ikey) => {
                      pushUndoSnapshot();
                      setManualSheetPlacements((prev) => {
                        const next = { ...prev };
                        delete next[ikey];
                        return next;
                      });
                      emitToast("Reset part to automatic nested position.", "ok");
                    }
                  : undefined
              }
              onMergeSpareKicks={setManualSheetPlacements ? handleMergeSpareToeKicks : undefined}
              onDeleteSpareKickByKey={
                setManualSheetPlacements
                  ? (ikey, partName) => {
                      let found: { sheet: Sheet; placed: PlacedPart } | null = null;
                      for (const grp of groups) {
                        for (const s of grp.sheets) {
                          const pp = s.placed.find((item) => item.instanceKey === ikey);
                          if (pp) {
                            found = { sheet: s, placed: pp };
                            break;
                          }
                        }
                        if (found) break;
                      }
                      pushUndoSnapshot();
                      setManualSheetPlacements((prev) => ({
                        ...prev,
                        [ikey]: {
                          ...(prev[ikey] ?? {
                            sheetIndex: found?.sheet.index ?? 0,
                            x: found?.placed.x ?? 0,
                            y: found?.placed.y ?? 0,
                            rotated: found?.placed.rotated ?? false,
                          }),
                          removed: true,
                        },
                      }));
                      setSelectedPlacedKey((cur) => (cur === ikey ? null : cur));
                      emitToast(`Removed extra toe kick ${partName}.`, "ok");
                    }
                  : undefined
              }
              onOpenRemnantLibrary={() => {
                setSummaryOpenPersist(true);
                window.setTimeout(() => {
                  document.getElementById("nest-remnant-library")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                }, 60);
              }}
              manualKeys={new Set(Object.entries(manualSheetPlacements).filter(([, v]) => !v.removed).map(([k]) => k))}
              cutState={cutState}
              onToggleCutSheet={handleToggleCutSheet}
              replacementKeys={cutState.replacementKeys}
              onQuickSaveOffcut={
                setSettings
                  ? (sheetIndex, offcut) => {
                      const wMm = Math.round(offcut.w);
                      const hMm = Math.round(offcut.h);
                      const exists = savedOffcuts.some(
                        (x) =>
                          x.material === g.material &&
                          (x.matId ?? null) === (g.matId ?? null) &&
                          x.thickness === g.thickness &&
                          x.w === wMm &&
                          x.h === hMm,
                      );
                      if (exists) {
                        emitToast(`${wMm}×${hMm}mm remnant is already in your stock library.`, "ok");
                        return;
                      }
                      setSettings({
                        ...settings,
                        offcutLibrary: [
                          ...savedOffcuts,
                          {
                            id: uid(),
                            material: g.material,
                            matId: g.matId,
                            thickness: g.thickness,
                            w: wMm,
                            h: hMm,
                            qty: 1,
                            label: `Sheet #${sheetIndex + 1}`,
                            createdAt: new Date().toISOString().slice(0, 10),
                          },
                        ],
                      });
                      emitToast(`Saved ${wMm}×${hMm}mm remnant straight from Sheet #${sheetIndex + 1}.`, "ok");
                    }
                  : undefined
              }
            />
          ));
          })()}
        </div>
      </div>
      {setSettings && (
        <LabelTemplateModal
          open={labelDesignerOpen}
          onClose={() => setLabelDesignerOpen(false)}
          settings={settings}
          setSettings={setSettings}
          projectName={project?.name}
        />
      )}
      <PrintLabelsModal
        open={printLabelsOpen}
        onClose={() => setPrintLabelsOpen(false)}
        groups={visibleGroups}
        settings={settings}
        setSettings={setSettings}
        project={project}
        cabinets={cabinets}
        initialSheetKey={selectedRefs.length === 1 ? `${selectedRefs[0].key}::${selectedRefs[0].sheet.index}` : undefined}
        onOpenTemplateDesigner={setSettings ? () => setLabelDesignerOpen(true) : undefined}
      />
      <CutExcludedPartsModal
        open={excludedModalOpen}
        onClose={() => setExcludedModalOpen(false)}
        excludedParts={excludedParts}
        settings={settings}
        initialGroupFilter={filterGroup}
        onRestoreSingle={setSkipNest ? handleRestoreExcludedSingle : undefined}
        onRestoreMany={setSkipNest ? handleRestoreExcludedMany : undefined}
        onRestoreAll={setSkipNest ? handleRestoreExcludedAll : undefined}
      />
      <UnplacedPartsModal
        open={unplacedModalOpen}
        onClose={() => setUnplacedModalOpen(false)}
        groups={visibleGroups}
        settings={settings}
        onOpenCutList={onOpenCutList}
        onSetUnlimitedAndRenest={() => {
          const nextSettings = settings.maxSheets === 0 ? settings : { ...settings, maxSheets: 0 };
          if (setSettings && settings.maxSheets !== 0) setSettings(nextSettings);
          const preserveFrozen = cutState.frozenSheets.length > 0;
          start("none", preserveFrozen, preserveFrozen, nextSettings);
        }}
      />
      <FrozenSheetsModal
        open={frozenModalOpen}
        onClose={() => setFrozenModalOpen(false)}
        frozenSheets={cutState.frozenSheets}
        settings={settings}
        onJumpToSheet={(gk, si) => {
          setMatSel("all");
          setFilterGroup("all");
          const key = `${gk}#${si}`;
          setTargetSheetKey(key);
          window.setTimeout(() => {
            document.getElementById(`nesting-sheet-${encodeURIComponent(key)}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 80);
        }}
        onResetCutMarks={() => {
          setConfirmResetCut(false);
          updateCutSheets(emptyCutSheetState());
          emitToast("Cut sheet marks cleared — click Re-nest to repack all sheets.", "ok");
        }}
        onFixDrawerGrooves={() => {
          let totalFixed = 0;
          const nextFrozen = cutState.frozenSheets.map((rec) => {
            const res = fixFrozenSheetDrawerGrooves(rec, settings.nestFrom);
            totalFixed += res.fixedCount;
            return res.record;
          });
          if (totalFixed === 0) {
            emitToast("All frozen drawer side grooves already face visual top or right.", "ok");
            return;
          }
          updateCutSheets({ ...cutState, frozenSheets: nextFrozen });
          emitToast(`Flipped ${totalFixed} frozen drawer side${totalFixed === 1 ? "" : "s"} 180° in place.`, "ok");
        }}
      />
    </div>
  );
}

function GroupView({
  g,
  S,
  cabTypeById,
  selected,
  onToggle,
  sheetKey,
  zoomSheetKey = null,
  onSetZoomSheetKey,
  allOrderedSheetKeys = [],
  onNavigateZoomSheet,
  editHolesMode = false,
  onToggleEditHolesMode,
  onSetEditHolesMode,
  targetSheetKey,
  targetPartKey,
  selectedPlacedKey,
  selectedGroupKeys,
  selectedSpareKeys,
  onToggleSpareKick,
  onToggleGroupPart,
  onSelectGroupKeys,
  onSelectSameCabinet,
  onSelectAllOnSheet,
  onSelectPlacedPart,
  snapEnabled,
  autoPushEnabled = true,
  freeDragEnabled = true,
  lockedInstanceKeys,
  onMovePlacedPart,
  onMoveGroupParts,
  onMirrorGroupParts,
  onRotateGroupParts,
  onAlignGroupParts,
  onResetGroupParts,
  onSwapPlacedParts,
  onMovePartToSheet,
  onShiftSheet,
  onMirrorSheet,
  onChangeSheetBit,
  onLargestBottomLeft,
  onPullSheetInside,
  onUpdateManualClampHoles,
  onResetSheet,
  onResetAllManual,
  totalMovedManualCount = 0,
  onUndoManual,
  onRedoManual,
  canUndoManual = false,
  canRedoManual = false,
  onToggleSnap,
  onToggleAutoPush,
  onToggleFreeDrag,
  nudgeStep = 10,
  onToggleNudgeStep,
  onFixDrawerGrooves,
  swapArmedKey,
  onArmSwap,
  onResetPlacedPart,
  onMergeSpareKicks,
  onDeleteSpareKickByKey,
  onOpenRemnantLibrary,
  manualKeys,
  onQuickSaveOffcut,
  cutState,
  onToggleCutSheet,
  replacementKeys,
  onRenestGroup,
  renestingGroup,
}: {
  g: NestGroup;
  S: Settings;
  cabTypeById: Map<string, string>;
  selected: Set<string>;
  onToggle: (k: string) => void;
  sheetKey: (s: Sheet) => string;
  zoomSheetKey?: string | null;
  onSetZoomSheetKey?: (k: string | null) => void;
  allOrderedSheetKeys?: string[];
  onNavigateZoomSheet?: (delta: -1 | 1) => void;
  editHolesMode?: boolean;
  onToggleEditHolesMode?: () => void;
  onSetEditHolesMode?: (next: boolean) => void;
  targetSheetKey: string | null;
  targetPartKey: string | null;
  selectedPlacedKey: string | null;
  selectedGroupKeys?: Set<string>;
  selectedSpareKeys?: Set<string>;
  onToggleSpareKick?: (instanceKey: string) => void;
  onToggleGroupPart?: (instanceKey: string, sheetKeyScope?: string) => void;
  onSelectGroupKeys?: (keys: string[]) => void;
  onSelectSameCabinet?: (cabId: string, sheet: Sheet) => void;
  onSelectAllOnSheet?: (sheet: Sheet) => void;
  onSelectPlacedPart: (instanceKey: string | null) => void;
  snapEnabled: boolean;
  autoPushEnabled?: boolean;
  freeDragEnabled?: boolean;
  lockedInstanceKeys?: Set<string>;
  onMovePlacedPart?: (instanceKey: string, sheetIndex: number, x: number, y: number, rotated: boolean, xform?: { rotDeg?: RotDeg; mirrorX?: boolean; mirrorY?: boolean }) => void;
  onMoveGroupParts?: (sheet: Sheet, keys: ReadonlySet<string>, dx: number, dy: number) => void;
  onMirrorGroupParts?: (sheet: Sheet, keys: ReadonlySet<string>, axis: "x" | "y", flipPartFlags: boolean) => void;
  onRotateGroupParts?: (sheet: Sheet, keys: ReadonlySet<string>) => void;
  onAlignGroupParts?: (sheet: Sheet, keys: ReadonlySet<string>, edge: "left" | "right" | "top" | "bottom") => void;
  onResetGroupParts?: (sheet: Sheet, keys: ReadonlySet<string>) => void;
  onSwapPlacedParts?: (sourceKey: string, targetKey: string) => void;
  onMovePartToSheet?: (sourceKey: string, targetSheetIndex: number) => void;
  onShiftSheet?: (sheet: Sheet) => void;
  onMirrorSheet?: (sheet: Sheet, axis: "x" | "y") => void;
  onChangeSheetBit?: (sheet: Sheet, targetBitMm: 4 | 6) => void;
  onLargestBottomLeft?: (sheet: Sheet) => void;
  onPullSheetInside?: (sheet: Sheet) => void;
  onUpdateManualClampHoles?: (clampKey: string, holes: Array<{ x: number; y: number; side?: "bottom" | "left" }> | null) => void;
  onResetSheet?: (sheet: Sheet) => void;
  onResetAllManual?: () => void;
  totalMovedManualCount?: number;
  onUndoManual?: () => void;
  onRedoManual?: () => void;
  canUndoManual?: boolean;
  canRedoManual?: boolean;
  onToggleSnap?: () => void;
  onToggleAutoPush?: () => void;
  onToggleFreeDrag?: () => void;
  nudgeStep?: 1 | 10;
  onToggleNudgeStep?: () => void;
  onFixDrawerGrooves?: (sheet: Sheet) => void;
  swapArmedKey: string | null;
  onArmSwap?: (instanceKey: string | null) => void;
  onResetPlacedPart?: (instanceKey: string) => void;
  onMergeSpareKicks?: (keyA: string, keyB: string) => void;
  onDeleteSpareKickByKey?: (instanceKey: string, partName: string) => void;
  onOpenRemnantLibrary?: () => void;
  manualKeys?: Set<string>;
  onQuickSaveOffcut?: (sheetIndex: number, offcut: { x: number; y: number; w: number; h: number }) => void;
  cutState?: ReturnType<typeof normalizeCutSheetState>;
  onToggleCutSheet?: (sheetKey: string) => void;
  replacementKeys?: string[];
  onRenestGroup?: () => void;
  renestingGroup?: boolean;
}) {
  return (
    <div className="mb-8 last:mb-0">
      <div className="flex items-center gap-2.5 mb-4 flex-wrap rounded-[6px] border border-slate-200 dark:border-white/[0.08] bg-white/95 dark:bg-[#0f1826] px-3.5 py-2.5 shadow-sm">
        {g.material === "plywood" && <span className="inline-block h-3 w-3 rounded-[2px] border border-black/15" style={{ background: plyMaterialById(S, g.matId).color }} />}
        {g.material === "back" && <span className="inline-block h-3 w-3 rounded-[2px] border border-black/15 opacity-70" style={{ background: plyMaterialById(S, g.matId).color }} />}
        <span className="font-display text-[13.5px] font-semibold text-ink-100">
          {g.material === "plywood"
            ? plyMaterialById(S, g.matId).name
            : g.material === "back"
              ? partMatName(S, { material: "back", matId: g.matId })
              : MATERIAL_LABEL[g.material]}{" "}
          — {g.thickness}mm
        </span>
        <Chip tone="cobalt">{g.sheets.length} sheet{g.sheets.length > 1 ? "s" : ""}</Chip>
        <Chip>{g.sheets.reduce((sum, s) => sum + (isSheetKeyFrozen(cutState, sheetKeyOf(g.key, s.index)) ? 0 : s.placed.length), 0)} to nest</Chip>
        {(() => {
          const frozenCount = g.sheets.reduce((sum, s) => sum + (isSheetKeyFrozen(cutState, sheetKeyOf(g.key, s.index)) ? s.placed.length : 0), 0);
          return frozenCount > 0 ? <Chip tone="green">{frozenCount} on cut sheet</Chip> : null;
        })()}
        <Chip tone="green">{(g.totalArea / 1e6).toFixed(2)} m² net</Chip>
        <Chip tone="cyan">{g.strategy}</Chip>
        {(() => {
          const c6 = g.sheets.filter((s) => s.recommendedCutBitMm === 6).length;
          const c4 = g.sheets.filter((s) => s.recommendedCutBitMm === 4).length;
          const c3 = g.sheets.filter((s) => s.recommendedCutBitMm === 3).length;
          const totalSec = g.sheets.reduce((sum, s) => sum + (s.estimatedCycleSec ?? 0), 0);
          const timeLabel =
            totalSec > 0
              ? totalSec >= 60
                ? ` · ~${Math.floor(totalSec / 60)}m ${Math.round(totalSec % 60)}s`
                : ` · ~${Math.round(totalSec)}s`
              : "";
          if (c6 === 0 && c4 === 0 && c3 === 0 && !timeLabel) return null;
          const parts: string[] = [];
          if (c6 > 0) parts.push(`${c6}× Ø6mm`);
          if (c4 > 0) parts.push(`${c4}× Ø4mm`);
          if (c3 > 0) parts.push(`${c3}× T1 Ø3mm`);
          return (
            <Chip tone={c3 > 0 ? "amber" : c6 > 0 ? "green" : "amber"}>
              {parts.length ? parts.join(" · ") : "Cycle"}
              {timeLabel}
            </Chip>
          );
        })()}
        {(g.spareKickCount ?? 0) > 0 && (
          <Chip tone="green">
            +{g.spareKickCount} spare {(g.spareKickWidthsUsed?.length ? g.spareKickWidthsUsed.join("/") : g.spareKickWidthMm ?? resolveSpareToeKickWidthMm(S))}mm
          </Chip>
        )}
        {g.unplaced > 0 && <Chip tone="red">{g.unplaced} unplaced</Chip>}
        {(onRenestGroup || renestingGroup) && (
          <div className="ml-auto">
            <Btn
              size="sm"
              variant="ghost"
              disabled={renestingGroup || !onRenestGroup}
              onClick={onRenestGroup}
              title="Re-nest only this material group (keeps other materials and frozen sheets untouched)"
            >
              <RotateCcw size={11} className={renestingGroup ? "animate-spin" : undefined} />
              {renestingGroup ? "Re-nesting…" : "Re-nest material"}
            </Btn>
          </div>
        )}
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        {g.sheets.map((s) => {
          const k = sheetKey(s);
          const globalIdx = allOrderedSheetKeys.indexOf(k);
          return (
            <SheetView
              key={s.index}
              sheet={s}
              S={S}
              cabTypeById={cabTypeById}
              selected={selected.has(k)}
              onToggle={() => onToggle(k)}
              sheetKey={k}
              zoomOpenControlled={onSetZoomSheetKey ? zoomSheetKey === k : undefined}
              onSetZoomOpenControlled={onSetZoomSheetKey ? (open) => onSetZoomSheetKey(open ? k : null) : undefined}
              globalSheetPos={globalIdx >= 0 && allOrderedSheetKeys.length > 0 ? { index: globalIdx, total: allOrderedSheetKeys.length } : undefined}
              onNavigateZoomSheet={onNavigateZoomSheet}
              editHolesMode={editHolesMode}
              onToggleEditHolesMode={onToggleEditHolesMode}
              onSetEditHolesMode={onSetEditHolesMode}
              highlighted={targetSheetKey === k}
              targetPartKey={targetSheetKey === k ? targetPartKey : null}
              selectedPlacedKey={selectedPlacedKey}
              selectedGroupKeys={selectedGroupKeys}
              selectedSpareKeys={selectedSpareKeys}
              onToggleSpareKick={onToggleSpareKick}
              onToggleGroupPart={onToggleGroupPart}
              onSelectGroupKeys={onSelectGroupKeys}
              onSelectSameCabinet={onSelectSameCabinet}
              onSelectAllOnSheet={onSelectAllOnSheet}
              onSelectPlacedPart={onSelectPlacedPart}
              snapEnabled={snapEnabled}
              onMovePlacedPart={onMovePlacedPart}
              onMoveGroupParts={onMoveGroupParts}
              onMirrorGroupParts={onMirrorGroupParts}
              onRotateGroupParts={onRotateGroupParts}
              onAlignGroupParts={onAlignGroupParts}
              onResetGroupParts={onResetGroupParts}
              onSwapPlacedParts={onSwapPlacedParts}
              onMovePartToSheet={onMovePartToSheet}
              groupSheetOptions={g.sheets.map((gs) => ({
                index: gs.index,
                partCount: gs.placed.length,
                frozen: isSheetKeyFrozen(cutState, sheetKey(gs)),
              }))}
              onShiftSheet={onShiftSheet}
              onMirrorSheet={onMirrorSheet}
              onChangeSheetBit={onChangeSheetBit}
              onLargestBottomLeft={onLargestBottomLeft}
              onPullSheetInside={onPullSheetInside}
              onUpdateManualClampHoles={onUpdateManualClampHoles}
              onResetSheet={onResetSheet}
              onResetAllManual={onResetAllManual}
              totalMovedManualCount={totalMovedManualCount}
              onUndoManual={onUndoManual}
              onRedoManual={onRedoManual}
              canUndoManual={canUndoManual}
              canRedoManual={canRedoManual}
              onToggleSnap={onToggleSnap}
              autoPushEnabled={autoPushEnabled}
              freeDragEnabled={freeDragEnabled}
              lockedInstanceKeys={lockedInstanceKeys}
              onToggleAutoPush={onToggleAutoPush}
              onToggleFreeDrag={onToggleFreeDrag}
              nudgeStep={nudgeStep}
              onToggleNudgeStep={onToggleNudgeStep}
              onFixDrawerGrooves={onFixDrawerGrooves}
              swapArmedKey={swapArmedKey}
              onArmSwap={onArmSwap}
              onResetPlacedPart={onResetPlacedPart}
              onMergeSpareKicks={onMergeSpareKicks}
              onDeleteSpareKickByKey={onDeleteSpareKickByKey}
              onOpenRemnantLibrary={onOpenRemnantLibrary}
              manualKeys={manualKeys}
              onQuickSaveOffcut={onQuickSaveOffcut}
              isCut={isSheetKeyCut(cutState, k)}
              isFrozen={isSheetKeyFrozen(cutState, k)}
              onToggleCut={onToggleCutSheet ? () => onToggleCutSheet(k) : undefined}
              replacementKeys={replacementKeys}
            />
          );
        })}
      </div>
    </div>
  );
}

/** mirror placements for the "nest from" setting (display coordinates: y grows downward like SVG) */
function mirrorForDisplay(pp: PlacedPart, useW: number, useH: number, from: Settings["nestFrom"]): PlacedPart {
  let { x, y } = pp;
  if (from.includes("right")) x = useW - x - pp.w;
  if (from.includes("bottom")) y = useH - y - pp.h;
  return { ...pp, x, y };
}

type SnapGuideLine = { axis: "x" | "y"; posCanon: number; kind: "sheet" | "part" | "center" | "lock" };

/** Smart snap against sheet edges, sheet centerlines, and neighbor edges/centers, returning visual alignment guides. */
function computeSmartSnapWithGuides(
  sheet: Sheet,
  excludeIndices: ReadonlySet<number>,
  candX: number,
  candY: number,
  w: number,
  h: number,
  S: Settings,
  thresholdMm = 12,
  lockAxis: "none" | "x" | "y" = "none",
): { x: number; y: number; guides: SnapGuideLine[] } {
  const SW = sheet.sheetW || S.sheetW;
  const SH = sheet.sheetH || S.sheetH;
  const useW = SW - 2 * S.sheetMargin;
  const useH = SH - 2 * S.sheetMargin;
  const gap = resolveSheetCutParams(sheet, S).gapMm;

  const xs: { target: number; guide: number; kind: SnapGuideLine["kind"] }[] = [
    { target: 0, guide: 0, kind: "sheet" },
    { target: useW - w, guide: useW, kind: "sheet" },
    { target: useW / 2 - w / 2, guide: useW / 2, kind: "center" },
  ];
  const ys: { target: number; guide: number; kind: SnapGuideLine["kind"] }[] = [
    { target: 0, guide: 0, kind: "sheet" },
    { target: useH - h, guide: useH, kind: "sheet" },
    { target: useH / 2 - h / 2, guide: useH / 2, kind: "center" },
  ];

  sheet.placed.forEach((o, i) => {
    if (excludeIndices.has(i)) return;
    xs.push(
      { target: o.x, guide: o.x, kind: "part" },
      { target: o.x + o.w - w, guide: o.x + o.w, kind: "part" },
      { target: o.x + o.w + gap, guide: o.x + o.w, kind: "part" },
      { target: o.x - w - gap, guide: o.x, kind: "part" },
      { target: o.x + o.w / 2 - w / 2, guide: o.x + o.w / 2, kind: "center" },
    );
    ys.push(
      { target: o.y, guide: o.y, kind: "part" },
      { target: o.y + o.h - h, guide: o.y + o.h, kind: "part" },
      { target: o.y + o.h + gap, guide: o.y + o.h, kind: "part" },
      { target: o.y - h - gap, guide: o.y, kind: "part" },
      { target: o.y + o.h / 2 - h / 2, guide: o.y + o.h / 2, kind: "center" },
    );
  });

  const guides: SnapGuideLine[] = [];
  let bestX = candX;
  if (lockAxis !== "y") {
    let bestDx = thresholdMm;
    let bestGuideX: SnapGuideLine | null = null;
    for (const c of xs) {
      const d = Math.abs(candX - c.target);
      if (d <= bestDx) {
        bestDx = d;
        bestX = c.target;
        bestGuideX = { axis: "x", posCanon: c.guide, kind: c.kind };
      }
    }
    if (bestGuideX) guides.push(bestGuideX);
  }
  let bestY = candY;
  if (lockAxis !== "x") {
    let bestDy = thresholdMm;
    let bestGuideY: SnapGuideLine | null = null;
    for (const c of ys) {
      const d = Math.abs(candY - c.target);
      if (d <= bestDy) {
        bestDy = d;
        bestY = c.target;
        bestGuideY = { axis: "y", posCanon: c.guide, kind: c.kind };
      }
    }
    if (bestGuideY) guides.push(bestGuideY);
  }
  return { x: roundMm2(bestX), y: roundMm2(bestY), guides };
}

const SheetView = memo(function SheetView({
  sheet,
  S,
  cabTypeById,
  selected,
  onToggle,
  sheetKey,
  zoomOpenControlled,
  onSetZoomOpenControlled,
  globalSheetPos,
  onNavigateZoomSheet,
  editHolesMode = false,
  onToggleEditHolesMode,
  onSetEditHolesMode,
  highlighted,
  targetPartKey,
  selectedPlacedKey,
  selectedGroupKeys,
  selectedSpareKeys,
  onToggleSpareKick,
  onToggleGroupPart,
  onSelectGroupKeys,
  onSelectSameCabinet,
  onSelectAllOnSheet,
  onSelectPlacedPart,
  snapEnabled,
  autoPushEnabled = true,
  freeDragEnabled = true,
  lockedInstanceKeys,
  onMovePlacedPart,
  onMoveGroupParts,
  onMirrorGroupParts,
  onRotateGroupParts,
  onAlignGroupParts,
  onResetGroupParts,
  onSwapPlacedParts,
  onMovePartToSheet,
  groupSheetOptions,
  onShiftSheet,
  onMirrorSheet,
  onChangeSheetBit,
  onLargestBottomLeft,
  onPullSheetInside,
  onUpdateManualClampHoles,
  onResetSheet,
  onResetAllManual,
  totalMovedManualCount = 0,
  onUndoManual,
  onRedoManual,
  canUndoManual = false,
  canRedoManual = false,
  onToggleSnap,
  onToggleAutoPush,
  onToggleFreeDrag,
  nudgeStep = 10,
  onToggleNudgeStep,
  onFixDrawerGrooves,
  swapArmedKey,
  onArmSwap,
  onResetPlacedPart,
  onMergeSpareKicks,
  onDeleteSpareKickByKey,
  onOpenRemnantLibrary,
  manualKeys,
  onQuickSaveOffcut,
  isCut = false,
  isFrozen = false,
  onToggleCut,
  replacementKeys,
}: {
  sheet: Sheet;
  S: Settings;
  cabTypeById: Map<string, string>;
  selected: boolean;
  onToggle: () => void;
  sheetKey?: string;
  zoomOpenControlled?: boolean;
  onSetZoomOpenControlled?: (open: boolean) => void;
  globalSheetPos?: { index: number; total: number };
  onNavigateZoomSheet?: (delta: -1 | 1) => void;
  editHolesMode?: boolean;
  onToggleEditHolesMode?: () => void;
  onSetEditHolesMode?: (next: boolean) => void;
  highlighted: boolean;
  targetPartKey: string | null;
  selectedPlacedKey: string | null;
  selectedGroupKeys?: Set<string>;
  selectedSpareKeys?: Set<string>;
  onToggleSpareKick?: (instanceKey: string) => void;
  onToggleGroupPart?: (instanceKey: string, sheetKeyScope?: string) => void;
  onSelectGroupKeys?: (keys: string[]) => void;
  onSelectSameCabinet?: (cabId: string, sheet: Sheet) => void;
  onSelectAllOnSheet?: (sheet: Sheet) => void;
  onSelectPlacedPart: (instanceKey: string | null) => void;
  snapEnabled: boolean;
  autoPushEnabled?: boolean;
  freeDragEnabled?: boolean;
  lockedInstanceKeys?: Set<string>;
  onMovePlacedPart?: (instanceKey: string, sheetIndex: number, x: number, y: number, rotated: boolean, xform?: { rotDeg?: RotDeg; mirrorX?: boolean; mirrorY?: boolean }) => void;
  onMoveGroupParts?: (sheet: Sheet, keys: ReadonlySet<string>, dx: number, dy: number) => void;
  onMirrorGroupParts?: (sheet: Sheet, keys: ReadonlySet<string>, axis: "x" | "y", flipPartFlags: boolean) => void;
  onRotateGroupParts?: (sheet: Sheet, keys: ReadonlySet<string>) => void;
  onAlignGroupParts?: (sheet: Sheet, keys: ReadonlySet<string>, edge: "left" | "right" | "top" | "bottom") => void;
  onResetGroupParts?: (sheet: Sheet, keys: ReadonlySet<string>) => void;
  onSwapPlacedParts?: (sourceKey: string, targetKey: string) => void;
  onMovePartToSheet?: (sourceKey: string, targetSheetIndex: number) => void;
  groupSheetOptions?: { index: number; partCount: number; frozen: boolean }[];
  onShiftSheet?: (sheet: Sheet) => void;
  onMirrorSheet?: (sheet: Sheet, axis: "x" | "y") => void;
  onChangeSheetBit?: (sheet: Sheet, targetBitMm: 4 | 6) => void;
  onLargestBottomLeft?: (sheet: Sheet) => void;
  onPullSheetInside?: (sheet: Sheet) => void;
  onUpdateManualClampHoles?: (clampKey: string, holes: Array<{ x: number; y: number; side?: "bottom" | "left" }> | null) => void;
  onResetSheet?: (sheet: Sheet) => void;
  onResetAllManual?: () => void;
  totalMovedManualCount?: number;
  onUndoManual?: () => void;
  onRedoManual?: () => void;
  canUndoManual?: boolean;
  canRedoManual?: boolean;
  onToggleSnap?: () => void;
  onToggleAutoPush?: () => void;
  onToggleFreeDrag?: () => void;
  nudgeStep?: 1 | 10;
  onToggleNudgeStep?: () => void;
  onFixDrawerGrooves?: (sheet: Sheet) => void;
  swapArmedKey: string | null;
  onArmSwap?: (instanceKey: string | null) => void;
  onResetPlacedPart?: (instanceKey: string) => void;
  onMergeSpareKicks?: (keyA: string, keyB: string) => void;
  onDeleteSpareKickByKey?: (instanceKey: string, partName: string) => void;
  onOpenRemnantLibrary?: () => void;
  manualKeys?: Set<string>;
  onQuickSaveOffcut?: (sheetIndex: number, offcut: { x: number; y: number; w: number; h: number }) => void;
  isCut?: boolean;
  isFrozen?: boolean;
  onToggleCut?: () => void;
  replacementKeys?: string[];
}) {
  const theme = useUiTheme();
  const isDark = theme === "dark";
  const { openContextMenu } = useContextMenu();
  const [zoomOpenLocal, setZoomOpenLocal] = useState(false);
  const zoomOpen = zoomOpenControlled !== undefined ? zoomOpenControlled : zoomOpenLocal;
  const setZoomOpen = (next: boolean) => {
    if (onSetZoomOpenControlled) onSetZoomOpenControlled(next);
    else setZoomOpenLocal(next);
  };
  const [zoom, setZoom] = useState(1);
  const [fitBox, setFitBox] = useState<{ w: number; h: number }>({ w: 960, h: 640 });
  const [confirmZoomResetAll, setConfirmZoomResetAll] = useState(false);
  const [mirrorPreviewAxis, setMirrorPreviewAxis] = useState<{ scope: "sheet" | "group" | "part"; axis: "x" | "y" } | null>(null);
  const [dragPreview, setDragPreview] = useState<{
    index: number;
    key: string;
    x: number;
    y: number;
    cursorX: number;
    cursorY: number;
    w: number;
    h: number;
    dx: number;
    dy: number;
    groupKeys: string[] | null;
    mode: "exact" | "pushed" | "relocated" | "blocked";
    pushed: PushedNeighborMove[];
    swapTargetIndex: number | null;
    guides: SnapGuideLine[];
    lockAxis: "none" | "x" | "y";
    snapBypassed: boolean;
  } | null>(null);
  const [marqueeBox, setMarqueeBox] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const suppressClickRef = useRef(false);
  const dragRafRef = useRef<number | null>(null);
  const pendingMoveRef = useRef<{
    pointerId: number;
    clientX: number;
    clientY: number;
    shiftKey: boolean;
    altKey: boolean;
  } | null>(null);
  const marqueeBoxRef = useRef<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const marqueeRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startSvgX: number;
    startSvgY: number;
    scaleX: number;
    scaleY: number;
    moved: boolean;
  } | null>(null);
  const dragStateRef = useRef<{
    index: number;
    key: string;
    startClientX: number;
    startClientY: number;
    origCanonX: number;
    origCanonY: number;
    scaleX: number;
    scaleY: number;
    w: number;
    h: number;
    rotated: boolean;
    rotDeg: RotDeg;
    mirrorX: boolean;
    mirrorY: boolean;
    groupKeys: string[] | null;
    groupBoundsCanon?: { minX: number; minY: number; maxX: number; maxY: number } | null;
    groupExcludeIndices?: Set<number>;
    moved: boolean;
  } | null>(null);
  const sheetSvgRef = useRef<SVGSVGElement>(null);
  const zoomViewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (dragRafRef.current !== null) {
        window.cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }
    };
  }, []);
  const m = 26;
  // per-sheet size (plywood 1220×2440 · MDF possibly 1220×3050)
  const SW = sheet.sheetW || S.sheetW;
  const SH = sheet.sheetH || S.sheetH;
  const useW = SW - 2 * S.sheetMargin;
  const useH = SH - 2 * S.sheetMargin;
  const baseVw = SW + m * 2;
  const baseVh = SH + m * 2 + 30;
  const gridX: number[] = [];
  for (let x = 200; x < SW; x += 200) gridX.push(x);
  const gridY: number[] = [];
  for (let y = 200; y < SH; y += 200) gridY.push(y);

  const liveCanonicalSheet = useMemo(() => {
    if (!dragPreview) return sheet;
    if (dragPreview.groupKeys && dragPreview.groupKeys.length > 1) {
      const grpSet = new Set(dragPreview.groupKeys);
      return {
        ...sheet,
        placed: sheet.placed.map((p) => {
          if (p.instanceKey && grpSet.has(p.instanceKey)) {
            return { ...p, x: roundMm2(p.x + dragPreview.dx), y: roundMm2(p.y + dragPreview.dy) };
          }
          return p;
        }),
      };
    }
    const pushedMap = new Map<number, PushedNeighborMove>();
    for (const pm of dragPreview.pushed) pushedMap.set(pm.index, pm);
    return {
      ...sheet,
      placed: sheet.placed.map((p, idx) => {
        if (idx === dragPreview.index) return { ...p, x: dragPreview.x, y: dragPreview.y };
        const pm = pushedMap.get(idx);
        return pm ? { ...p, x: pm.x, y: pm.y } : p;
      }),
    };
  }, [sheet, dragPreview]);
  const pushedPreviewIndices = useMemo(() => {
    const s = new Set<number>();
    if (dragPreview) {
      for (const pm of dragPreview.pushed) s.add(pm.index);
    }
    return s;
  }, [dragPreview]);

  const cutParams = useMemo(() => resolveSheetCutParams(liveCanonicalSheet, S), [liveCanonicalSheet, S]);
  const livePlacementAudit = useMemo(
    () =>
      auditSheetPlacementsDetailed(liveCanonicalSheet, {
        margin: Math.max(0, S.sheetMargin ?? 0),
        clearance: cutParams.gapMm,
        origin: S.cncSimulation?.origin ?? "bottom-left",
        clampAxis: S.nestDirection === "Y" ? "Y" : "X",
        bitDiameter: cutParams.bitMm,
      }),
    [liveCanonicalSheet, S.sheetMargin, S.cncSimulation?.origin, S.nestDirection, cutParams.gapMm, cutParams.bitMm],
  );
  const { collidingIndices, outOfBoundsIndices, tightMarginIndices, tightMarginByIndex } = livePlacementAudit;
  const tightMarginWarnings = useMemo(() => Array.from(tightMarginByIndex.values()), [tightMarginByIndex]);
  const hasTightMarginWarning = tightMarginIndices.size > 0;
  const outsideCount = outOfBoundsIndices.size;
  const sheetHasWarning = collidingIndices.size > 0 || outOfBoundsIndices.size > 0;
  const misorientedGrooves = useMemo(
    () => findMisorientedDrawerGroovesOnSheet(sheet, S.nestFrom),
    [sheet, S.nestFrom],
  );
  const misorientedGrooveByIdx = useMemo(() => {
    const m = new Map<number, "bottom" | "left">();
    for (const item of misorientedGrooves) m.set(item.index, item.grooveEdge);
    return m;
  }, [misorientedGrooves]);
  const shiftSlack = useMemo(
    () => computeSheetShiftSlack(liveCanonicalSheet, S),
    [liveCanonicalSheet, S],
  );
  const actualMinEdgeX = Math.min(shiftSlack.minLeft, shiftSlack.minRight);
  const actualMinEdgeY = Math.min(shiftSlack.minBottom, shiftSlack.minTop);
  const canShiftAny = shiftSlack.slackRight >= 0.1 || shiftSlack.slackTop >= 0.1;
  const largestPlan = useMemo(
    () => planLargestPartBottomLeft({ ...sheet, sheetW: SW, sheetH: SH }, S.sheetMargin, S.nestFrom),
    [sheet, SW, SH, S.sheetMargin, S.nestFrom],
  );
  const activeMachineProfile = useMemo(
    () =>
      S.machineProfiles?.find((mp) => mp.id === S.activeMachineProfileId) ??
      S.machineProfiles?.[0],
    [S.machineProfiles, S.activeMachineProfileId],
  );
  const clampKey = `${sheet.key}::${sheet.index}`;
  const manualClampHolesList = S.qarnawiManualClampHolesBySheet?.[clampKey];
  const hasManualClampOverride = manualClampHolesList !== undefined;
  const qarnawiClampActive = Boolean(
    isQarnawiProfile(activeMachineProfile) &&
      sheet.placed.length > 0 &&
      sheet.thickness > qarnawiClampPilotDepthForMaterial(sheet.material),
  );
  const [clampAddMode, setClampAddMode] = useState(false);
  const [localEditHolesMode, setLocalEditHolesMode] = useState(false);
  const effectiveEditHoles = onToggleEditHolesMode ? editHolesMode : localEditHolesMode;
  const toggleEditHoles = () => {
    if (onToggleEditHolesMode) onToggleEditHolesMode();
    else setLocalEditHolesMode((v) => !v);
    setClampAddMode(false);
  };
  const ensureEditHolesOn = () => {
    if (onSetEditHolesMode) onSetEditHolesMode(true);
    else if (onToggleEditHolesMode && !editHolesMode) onToggleEditHolesMode();
    else setLocalEditHolesMode(true);
  };
  const clampLockedParts = Boolean(qarnawiClampActive && effectiveEditHoles && onUpdateManualClampHoles);
  const clampDragRef = useRef<{ idx: number; pointerId: number; startX: number; startY: number } | null>(null);
  const [clampDragPreview, setClampDragPreview] = useState<{
    idx: number;
    x: number;
    y: number;
    check: ClampHolePlacementValidation;
  } | null>(null);
  const [clampHoverPreview, setClampHoverPreview] = useState<{
    x: number;
    y: number;
    check: ClampHolePlacementValidation;
  } | null>(null);
  useEffect(() => {
    if (!zoomOpen) {
      setClampAddMode(false);
      setClampHoverPreview(null);
    }
  }, [zoomOpen, clampKey]);
  const qarnawiClampHoles = useMemo(() => {
    if (!isQarnawiProfile(activeMachineProfile)) return [];
    const margin = Math.max(0, S.sheetMargin ?? 0);
    const sheetForClamp: Sheet = { ...liveCanonicalSheet, sheetW: SW, sheetH: SH };
    const order = cncSheetPartOrder(sheetForClamp, [], margin);
    return resolveQarnawiSheetClampHoles(
      sheetForClamp,
      activeMachineProfile,
      margin,
      order,
      Math.max(5, cutParams.gapMm),
      manualClampHolesList,
      { autoEnabled: Boolean(S.qarnawiBottomClampHolesEnabled) },
    );
  }, [S.qarnawiBottomClampHolesEnabled, activeMachineProfile, liveCanonicalSheet, SW, SH, S.sheetMargin, cutParams.gapMm, manualClampHolesList]);
  const validateClampPointOnSheet = (x: number, y: number): ClampHolePlacementValidation => {
    const margin = Math.max(0, S.sheetMargin ?? 0);
    const sheetForClamp: Sheet = { ...liveCanonicalSheet, sheetW: SW, sheetH: SH };
    return validateManualClampHolePlacement(sheetForClamp, margin, x, y, {
      activeCutBitDiameterMm: cutParams.bitMm,
      pilotDiameterMm: clampPilotDiameterForProfile(activeMachineProfile),
    });
  };
  const clientToCanonClampPoint = (targetSvg: SVGSVGElement | null, clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = targetSvg ?? sheetSvgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const svgPt = pt.matrixTransform(ctm.inverse());
    const dispX = svgPt.x - m;
    const dispY = svgPt.y - m;
    const cx = S.nestFrom.includes("right") ? SW - dispX : dispX;
    const cy = S.nestFrom.includes("bottom") ? SH - dispY : dispY;
    return { x: roundMm2(cx), y: roundMm2(cy) };
  };
  const commitClampHoleList = (next: Array<{ x: number; y: number; side?: "bottom" | "left" }>) => {
    onUpdateManualClampHoles?.(clampKey, next);
  };
  const handleAddClampHoleAtEvent = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!clampAddMode || !onUpdateManualClampHoles || !qarnawiClampActive) return;
    const pt = clientToCanonClampPoint(e.currentTarget, e.clientX, e.clientY);
    if (!pt) return;
    const check = validateClampPointOnSheet(pt.x, pt.y);
    if (!check.ok) {
      emitToast(check.message ?? "Blocked clamp-hole location.", "err");
      return;
    }
    const base = qarnawiClampHoles.map((ch) => ({
      x: ch.x,
      y: ch.y,
      ...(ch.side ? { side: ch.side } : {}),
    }));
    base.push({ x: pt.x, y: pt.y });
    commitClampHoleList(base);
  };

  const placed = liveCanonicalSheet.placed.map((p) => mirrorForDisplay(p, useW, useH, S.nestFrom));
  const offcuts = sheet.offcuts.map((o) => {
    let { x, y } = o;
    if (S.nestFrom.includes("right")) x = useW - x - o.w;
    if (S.nestFrom.includes("bottom")) y = useH - y - o.h;
    return { ...o, x, y };
  });

  // Dynamic viewBox expands automatically to keep any parts parked outside the sheet visible & draggable.
  // While actively dragging, freeze the viewBox to prevent coordinate-scale jitter.
  const settledPlaced = useMemo(
    () => sheet.placed.map((p) => mirrorForDisplay(p, useW, useH, S.nestFrom)),
    [sheet.placed, useW, useH, S.nestFrom],
  );
  const { minVx, minVy, vw, vh, hasOutsideParts } = useMemo(() => {
    let minX = 0;
    let minY = 0;
    let maxX = baseVw;
    let maxY = baseVh;
    let outside = false;
    const pad = 44;
    for (const pp of settledPlaced) {
      const x1 = m + S.sheetMargin + pp.x;
      const y1 = m + S.sheetMargin + pp.y;
      const x2 = x1 + pp.w;
      const y2 = y1 + pp.h;
      if (x1 < m - 1 || y1 < m - 1 || x2 > m + SW + 1 || y2 > m + SH + 1) {
        outside = true;
      }
      if (x1 - pad < minX) minX = x1 - pad;
      if (y1 - pad < minY) minY = y1 - pad;
      if (x2 + pad > maxX) maxX = x2 + pad;
      if (y2 + pad > maxY) maxY = y2 + pad;
    }
    return {
      minVx: Math.floor(minX),
      minVy: Math.floor(minY),
      vw: Math.ceil(maxX - minX),
      vh: Math.ceil(maxY - minY),
      hasOutsideParts: outside,
    };
  }, [settledPlaced, baseVw, baseVh, m, S.sheetMargin, SW, SH]);

  const sheetManualCount = useMemo(
    () =>
      sheet.placed.reduce(
        (n, p) => n + (p.instanceKey && manualKeys?.has(p.instanceKey) ? 1 : 0),
        0,
      ),
    [sheet.placed, manualKeys],
  );
  const selectedPartOnSheet = useMemo(
    () =>
      selectedPlacedKey
        ? liveCanonicalSheet.placed.find((p) => p.instanceKey === selectedPlacedKey) ?? null
        : null,
    [liveCanonicalSheet.placed, selectedPlacedKey],
  );
  const sheetGroupKeysList = useMemo(() => {
    if (!selectedGroupKeys || selectedGroupKeys.size < 2) return [] as string[];
    return sheet.placed
      .map((p) => p.instanceKey)
      .filter((k): k is string => Boolean(k) && selectedGroupKeys.has(k!));
  }, [sheet.placed, selectedGroupKeys]);
  const sheetGroupKeysSet = useMemo(() => new Set(sheetGroupKeysList), [sheetGroupKeysList]);
  const groupDispBounds = useMemo(() => {
    if (sheetGroupKeysList.length < 2) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const pp of placed) {
      if (!pp.instanceKey || !sheetGroupKeysSet.has(pp.instanceKey)) continue;
      if (pp.x < minX) minX = pp.x;
      if (pp.y < minY) minY = pp.y;
      if (pp.x + pp.w > maxX) maxX = pp.x + pp.w;
      if (pp.y + pp.h > maxY) maxY = pp.y + pp.h;
    }
    if (!Number.isFinite(minX)) return null;
    return {
      minX,
      minY,
      maxX,
      maxY,
      w: maxX - minX,
      h: maxY - minY,
      cx: (minX + maxX) / 2,
      cy: (minY + maxY) / 2,
    };
  }, [placed, sheetGroupKeysList.length, sheetGroupKeysSet]);

  useEffect(() => {
    if (!zoomOpen) return;
    setZoom(1);
    setConfirmZoomResetAll(false);
    const el = zoomViewportRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.max(120, el.clientWidth - 16);
      const h = Math.max(120, el.clientHeight - 16);
      setFitBox({ w, h });
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [zoomOpen]);

  useEffect(() => {
    if (!zoomOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inInput = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
      if (event.key === "Escape") {
        event.stopPropagation();
        if (confirmZoomResetAll) {
          setConfirmZoomResetAll(false);
        } else if (clampAddMode) {
          setClampAddMode(false);
        } else if (swapArmedKey && onArmSwap) {
          onArmSwap(null);
        } else {
          setZoomOpen(false);
        }
      } else if (!inInput && onNavigateZoomSheet && globalSheetPos) {
        if (event.key === "ArrowLeft" && globalSheetPos.index > 0) {
          event.preventDefault();
          onNavigateZoomSheet(-1);
        } else if (event.key === "ArrowRight" && globalSheetPos.index < globalSheetPos.total - 1) {
          event.preventDefault();
          onNavigateZoomSheet(1);
        }
      }
    };
    window.addEventListener("keydown", handleKey, true);
    return () => window.removeEventListener("keydown", handleKey, true);
  }, [zoomOpen, confirmZoomResetAll, clampAddMode, swapArmedKey, onArmSwap, onNavigateZoomSheet, globalSheetPos]);

  const dxSign = S.nestFrom.includes("right") ? -1 : 1;
  const dySign = S.nestFrom.includes("bottom") ? -1 : 1;

  const handleBgPointerDown = (event: React.PointerEvent<SVGRectElement>) => {
    if (clampLockedParts || clampAddMode) return;
    if (event.button !== 0 || !onSelectGroupKeys || isFrozen) return;
    const svg = event.currentTarget.ownerSVGElement;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const scaleX = vw / rect.width;
    const scaleY = vh / rect.height;
    const startSvgX = minVx + (event.clientX - rect.left) * scaleX;
    const startSvgY = minVy + (event.clientY - rect.top) * scaleY;
    marqueeRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startSvgX,
      startSvgY,
      scaleX,
      scaleY,
      moved: false,
    };
    try {
      svg.setPointerCapture?.(event.pointerId);
    } catch {}
  };

  const cancelPendingDragRaf = () => {
    if (dragRafRef.current !== null) {
      window.cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    pendingMoveRef.current = null;
  };

  const processPendingMove = () => {
    dragRafRef.current = null;
    const pm = pendingMoveRef.current;
    pendingMoveRef.current = null;
    if (!pm) return;

    const mq = marqueeRef.current;
    if (mq && mq.pointerId === pm.pointerId) {
      const dpx = pm.clientX - mq.startClientX;
      const dpy = pm.clientY - mq.startClientY;
      if (!mq.moved && Math.hypot(dpx, dpy) < 5) return;
      mq.moved = true;
      const curSvgX = mq.startSvgX + dpx * mq.scaleX;
      const curSvgY = mq.startSvgY + dpy * mq.scaleY;
      const box = {
        x1: Math.min(mq.startSvgX, curSvgX),
        y1: Math.min(mq.startSvgY, curSvgY),
        x2: Math.max(mq.startSvgX, curSvgX),
        y2: Math.max(mq.startSvgY, curSvgY),
      };
      marqueeBoxRef.current = box;
      setMarqueeBox(box);
      return;
    }

    const st = dragStateRef.current;
    if (!st) return;
    const deltaPxX = pm.clientX - st.startClientX;
    const deltaPxY = pm.clientY - st.startClientY;
    if (!st.moved && Math.hypot(deltaPxX, deltaPxY) < 3) return;
    st.moved = true;

    let dxMm = roundMm2(deltaPxX * st.scaleX * dxSign);
    let dyMm = roundMm2(deltaPxY * st.scaleY * dySign);
    let lockAxis: "none" | "x" | "y" = "none";
    if (pm.shiftKey) {
      if (Math.abs(dxMm) >= Math.abs(dyMm)) {
        lockAxis = "x";
        dyMm = 0;
      } else {
        lockAxis = "y";
        dxMm = 0;
      }
    }
    const rawCanonX = st.origCanonX + dxMm;
    const rawCanonY = st.origCanonY + dyMm;
    const skipSnap = pm.altKey;

    // Multi-part group drag moves every selected part together with smart bbox snap guides and zero clamping.
    if (st.groupKeys && st.groupKeys.length > 1) {
      let finalDx = dxMm;
      let finalDy = dyMm;
      let guides: SnapGuideLine[] = [];
      if (snapEnabled && !skipSnap && st.groupBoundsCanon && st.groupExcludeIndices) {
        const gb = st.groupBoundsCanon;
        const gw = gb.maxX - gb.minX;
        const gh = gb.maxY - gb.minY;
        const snapped = computeSmartSnapWithGuides(
          sheet,
          st.groupExcludeIndices,
          gb.minX + dxMm,
          gb.minY + dyMm,
          gw,
          gh,
          S,
          12,
          lockAxis,
        );
        finalDx = roundMm2(snapped.x - gb.minX);
        finalDy = roundMm2(snapped.y - gb.minY);
        guides = snapped.guides;
      }
      setDragPreview({
        index: st.index,
        key: st.key,
        x: roundMm2(st.origCanonX + finalDx),
        y: roundMm2(st.origCanonY + finalDy),
        cursorX: roundMm2(rawCanonX),
        cursorY: roundMm2(rawCanonY),
        w: st.w,
        h: st.h,
        dx: finalDx,
        dy: finalDy,
        groupKeys: st.groupKeys,
        mode: "exact",
        pushed: [],
        swapTargetIndex: null,
        guides,
        lockAxis,
        snapBypassed: skipSnap,
      });
      return;
    }

    const snapped = snapEnabled && !skipSnap
      ? computeSmartSnapWithGuides(sheet, new Set([st.index]), rawCanonX, rawCanonY, st.w, st.h, S, 12, lockAxis)
      : { x: roundMm2(rawCanonX), y: roundMm2(rawCanonY), guides: [] as SnapGuideLine[] };

    // Free Drag mode: place anywhere — including completely outside the sheet — with zero clamping or pushing.
    if (freeDragEnabled) {
      setDragPreview({
        index: st.index,
        key: st.key,
        x: snapped.x,
        y: snapped.y,
        cursorX: roundMm2(rawCanonX),
        cursorY: roundMm2(rawCanonY),
        w: st.w,
        h: st.h,
        dx: roundMm2(snapped.x - st.origCanonX),
        dy: roundMm2(snapped.y - st.origCanonY),
        groupKeys: null,
        mode: "exact",
        pushed: [],
        swapTargetIndex: null,
        guides: snapped.guides,
        lockAxis,
        snapBypassed: skipSnap,
      });
      return;
    }

    const lockedIndices = new Set<number>();
    if (lockedInstanceKeys && lockedInstanceKeys.size > 0) {
      sheet.placed.forEach((pp, idx) => {
        if (idx !== st.index && pp.instanceKey && lockedInstanceKeys.has(pp.instanceKey)) {
          lockedIndices.add(idx);
        }
      });
    }
    const solved = solveManualMoveWithPush(
      sheet,
      st.index,
      snapped.x,
      snapped.y,
      {
        margin: S.sheetMargin ?? 0,
        clearance: cutParams.gapMm,
        origin: S.cncSimulation?.origin ?? "bottom-left",
        clampAxis: S.nestDirection === "Y" ? "Y" : "X",
        bitDiameter: cutParams.bitMm,
      },
      {
        w: st.w,
        h: st.h,
        rotated: st.rotated,
        rotDeg: st.rotDeg,
        mirrorX: st.mirrorX,
        mirrorY: st.mirrorY,
        fallbackX: st.origCanonX,
        fallbackY: st.origCanonY,
        lockedIndices,
        allowPush: autoPushEnabled,
      },
    );
    let swapTargetIndex: number | null = null;
    if (onSwapPlacedParts) {
      const cand = findSwapCandidate(sheet, st.index, rawCanonX, rawCanonY, st.w, st.h);
      if (cand !== null) {
        const tp = sheet.placed[cand];
        const dcx = rawCanonX + st.w / 2;
        const dcy = rawCanonY + st.h / 2;
        const insetX = Math.min(tp.w * 0.25, 45);
        const insetY = Math.min(tp.h * 0.25, 45);
        const deepCenterHit =
          dcx >= tp.x + insetX &&
          dcx <= tp.x + tp.w - insetX &&
          dcy >= tp.y + insetY &&
          dcy <= tp.y + tp.h - insetY;
        if (!autoPushEnabled || deepCenterHit || solved.blocked) {
          swapTargetIndex = cand;
        }
      }
    }
    setDragPreview({
      index: st.index,
      key: st.key,
      x: solved.x,
      y: solved.y,
      cursorX: roundMm2(rawCanonX),
      cursorY: roundMm2(rawCanonY),
      w: st.w,
      h: st.h,
      dx: roundMm2(solved.x - st.origCanonX),
      dy: roundMm2(solved.y - st.origCanonY),
      groupKeys: null,
      mode: solved.mode,
      pushed: swapTargetIndex !== null ? [] : solved.pushed,
      swapTargetIndex,
      guides: swapTargetIndex !== null ? [] : snapped.guides,
      lockAxis,
      snapBypassed: skipSnap,
    });
  };

  const handleSvgPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (clampAddMode && qarnawiClampActive && !clampDragRef.current) {
      const pt = clientToCanonClampPoint(event.currentTarget, event.clientX, event.clientY);
      if (pt) {
        setClampHoverPreview({ x: pt.x, y: pt.y, check: validateClampPointOnSheet(pt.x, pt.y) });
      }
    }
    if (!marqueeRef.current && !dragStateRef.current) return;
    pendingMoveRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
    };
    if (dragRafRef.current === null) {
      dragRafRef.current = window.requestAnimationFrame(processPendingMove);
    }
  };

  const beginGroupDragFromBox = (e: React.PointerEvent<SVGElement>) => {
    e.stopPropagation();
    if (e.button !== 0 || isFrozen || !onMoveGroupParts || sheetGroupKeysList.length < 2) return;
    const anchorIdx = sheet.placed.findIndex((p) => p.instanceKey && sheetGroupKeysSet.has(p.instanceKey));
    if (anchorIdx < 0) return;
    const anchor = sheet.placed[anchorIdx];
    const svgEl = e.currentTarget.ownerSVGElement ?? sheetSvgRef.current;
    const rect = svgEl?.getBoundingClientRect();
    const scaleX = rect && rect.width ? vw / rect.width : 1;
    const scaleY = rect && rect.height ? vh / rect.height : 1;
    const exclude = new Set<number>();
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    sheet.placed.forEach((p, idx) => {
      if (p.instanceKey && sheetGroupKeysSet.has(p.instanceKey)) {
        exclude.add(idx);
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x + p.w > maxX) maxX = p.x + p.w;
        if (p.y + p.h > maxY) maxY = p.y + p.h;
      }
    });
    dragStateRef.current = {
      index: anchorIdx,
      key: anchor.instanceKey!,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origCanonX: anchor.x,
      origCanonY: anchor.y,
      scaleX,
      scaleY,
      w: anchor.w,
      h: anchor.h,
      rotated: anchor.rotated,
      rotDeg: effectiveRotDeg(anchor),
      mirrorX: Boolean(anchor.mirrorX),
      mirrorY: Boolean(anchor.mirrorY),
      groupKeys: sheetGroupKeysList,
      groupBoundsCanon: Number.isFinite(minX) ? { minX, minY, maxX, maxY } : null,
      groupExcludeIndices: exclude,
      moved: false,
    };
    try {
      svgEl?.setPointerCapture?.(e.pointerId);
    } catch {}
  };

  const handleSvgPointerUp = (event: React.PointerEvent<SVGSVGElement>) => {
    cancelPendingDragRaf();
    const mq = marqueeRef.current;
    if (mq && mq.pointerId === event.pointerId) {
      marqueeRef.current = null;
      const box = marqueeBoxRef.current ?? marqueeBox;
      marqueeBoxRef.current = null;
      try {
        (event.currentTarget as Element).releasePointerCapture?.(event.pointerId);
      } catch {}
      if (mq.moved && box && onSelectGroupKeys) {
        suppressClickRef.current = true;
        window.setTimeout(() => { suppressClickRef.current = false; }, 0);
        const hits: string[] = [];
        settledPlaced.forEach((pp) => {
          if (!pp.instanceKey) return;
          const x1 = m + S.sheetMargin + pp.x;
          const y1 = m + S.sheetMargin + pp.y;
          const x2 = x1 + pp.w;
          const y2 = y1 + pp.h;
          const intersects = x2 >= box.x1 && x1 <= box.x2 && y2 >= box.y1 && y1 <= box.y2;
          if (intersects) hits.push(pp.instanceKey);
        });
        onSelectGroupKeys(hits);
      }
      setMarqueeBox(null);
      return;
    }
    const st = dragStateRef.current;
    if (!st) return;
    dragStateRef.current = null;
    try {
      (event.currentTarget as Element).releasePointerCapture?.(event.pointerId);
    } catch {}
    if (st.moved && dragPreview) {
      suppressClickRef.current = true;
      window.setTimeout(() => { suppressClickRef.current = false; }, 0);
      if (st.groupKeys && st.groupKeys.length > 1 && onMoveGroupParts) {
        if (Math.abs(dragPreview.dx) > 0.01 || Math.abs(dragPreview.dy) > 0.01) {
          onMoveGroupParts(sheet, new Set(st.groupKeys), dragPreview.dx, dragPreview.dy);
        }
        setDragPreview(null);
        return;
      }
      if (dragPreview.swapTargetIndex !== null && onSwapPlacedParts) {
        const targetKey = sheet.placed[dragPreview.swapTargetIndex]?.instanceKey;
        if (targetKey && targetKey !== st.key) {
          onSwapPlacedParts(st.key, targetKey);
          setDragPreview(null);
          return;
        }
      }
      if (onMovePlacedPart) {
        onMovePlacedPart(st.key, sheet.index, dragPreview.x, dragPreview.y, st.rotated, {
          rotDeg: st.rotDeg,
          mirrorX: st.mirrorX,
          mirrorY: st.mirrorY,
        });
      }
    } else if (st.moved) {
      // Final fast drag released before rAF flushed — compute delta synchronously.
      let dxMm = roundMm2((event.clientX - st.startClientX) * st.scaleX * dxSign);
      let dyMm = roundMm2((event.clientY - st.startClientY) * st.scaleY * dySign);
      if (event.shiftKey) {
        if (Math.abs(dxMm) >= Math.abs(dyMm)) dyMm = 0;
        else dxMm = 0;
      }
      if (st.groupKeys && st.groupKeys.length > 1 && onMoveGroupParts) {
        if (Math.abs(dxMm) > 0.01 || Math.abs(dyMm) > 0.01) {
          onMoveGroupParts(sheet, new Set(st.groupKeys), dxMm, dyMm);
        }
      } else if (onMovePlacedPart && (Math.abs(dxMm) > 0.01 || Math.abs(dyMm) > 0.01)) {
        onMovePlacedPart(st.key, sheet.index, roundMm2(st.origCanonX + dxMm), roundMm2(st.origCanonY + dyMm), st.rotated, {
          rotDeg: st.rotDeg,
          mirrorX: st.mirrorX,
          mirrorY: st.mirrorY,
        });
      }
    } else if (swapArmedKey && swapArmedKey !== st.key && onSwapPlacedParts) {
      onSwapPlacedParts(swapArmedKey, st.key);
    } else if (!st.groupKeys || st.groupKeys.length <= 1) {
      onSelectPlacedPart(st.key);
    }
    setDragPreview(null);
  };

  const sheetSvgBody = (
    <>
        <rect
          x={minVx}
          y={minVy}
          width={vw}
          height={vh}
          fill={isDark ? (hasOutsideParts ? "#0d1522" : "#0a0f18") : (hasOutsideParts ? "#f1f5f9" : "#ffffff")}
          onPointerDown={handleBgPointerDown}
          style={{ cursor: isFrozen ? "pointer" : "crosshair" }}
        />
        {hasOutsideParts && (
          <rect
            x={m}
            y={m}
            width={SW}
            height={SH}
            fill={isDark ? "#0a0f18" : "#ffffff"}
            pointerEvents="none"
          />
        )}
        {gridX.map((x) => (
          <g key={x}>
            <line x1={m + x} y1={m} x2={m + x} y2={m + SH} stroke={isDark ? "#152238" : "#e2e8f0"} strokeWidth="1" pointerEvents="none" />
            <text x={m + x} y={m - 6} fill={isDark ? "#33465f" : "#64748b"} fontSize="9" textAnchor="middle" pointerEvents="none">{x}</text>
          </g>
        ))}
        {gridY.map((y) => (
          <g key={y}>
            <line x1={m} y1={m + y} x2={m + SW} y2={m + y} stroke={isDark ? "#152238" : "#e2e8f0"} strokeWidth="1" pointerEvents="none" />
            <text x={m - 5} y={m + y + 3} fill={isDark ? "#33465f" : "#64748b"} fontSize="9" textAnchor="end" pointerEvents="none">{y}</text>
          </g>
        ))}
        {/* sheet board outline only */}
        <rect x={m} y={m} width={SW} height={SH} fill="none" stroke={hasOutsideParts || outsideCount > 0 ? "#ef4444" : isDark ? "#3d5878" : "#475569"} strokeWidth={hasOutsideParts || outsideCount > 0 ? "3" : "1.6"} strokeDasharray={hasOutsideParts || outsideCount > 0 ? "10 6" : undefined} pointerEvents="none" />
        {/* offcuts — click any dashed remnant to quick-save into Offcut Stock Library */}
        {offcuts.map((o, i) => {
          const rx = m + S.sheetMargin + o.x;
          const ry = m + S.sheetMargin + o.y;
          const showLbl = o.w >= 180 && o.h >= 90;
          return (
            <g
              key={i}
              className={onQuickSaveOffcut ? "cursor-pointer group" : undefined}
              onClick={
                onQuickSaveOffcut
                  ? (ev) => {
                      ev.stopPropagation();
                      onQuickSaveOffcut(sheet.index, sheet.offcuts[i]);
                    }
                  : undefined
              }
              onContextMenu={(ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                const items: ContextMenuItem[] = [];
                if (onQuickSaveOffcut) {
                  items.push({
                    id: `offcut-save-${sheet.index}-${i}`,
                    label: "Save Remnant to Library",
                    icon: <Recycle size={13} />,
                    onSelect: () => onQuickSaveOffcut(sheet.index, sheet.offcuts[i]),
                  });
                }
                if (onOpenRemnantLibrary) {
                  items.push({
                    id: `offcut-lib-${sheet.index}-${i}`,
                    label: "Open Remnant Library",
                    icon: <PackageOpen size={13} />,
                    onSelect: onOpenRemnantLibrary,
                  });
                }
                openContextMenu({
                  x: ev.clientX,
                  y: ev.clientY,
                  header: {
                    title: `Offcut Remnant`,
                    subtitle: `${Math.round(o.w)}×${Math.round(o.h)} mm · Sheet #${sheet.index + 1}`,
                    badge: "Reusable",
                    badgeTone: "ok",
                  },
                  items,
                });
              }}
            >
              <title>
                {`Remnant ${Math.round(o.w)}×${Math.round(o.h)} mm${onQuickSaveOffcut ? " — click to save to Offcut Library" : ""}`}
              </title>
              <rect
                x={rx}
                y={ry}
                width={o.w}
                height={o.h}
                fill={isDark ? "rgba(52,211,153,0.06)" : "rgba(16,185,129,0.08)"}
                stroke={isDark ? "#34d399" : "#059669"}
                strokeDasharray="7 5"
                strokeWidth="1.2"
              />
              {showLbl && (
                <text
                  x={rx + o.w / 2}
                  y={ry + o.h / 2}
                  fill={isDark ? "#6ee7b7" : "#047857"}
                  fontSize="16"
                  fontFamily="monospace"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  opacity="0.82"
                  pointerEvents="none"
                >
                  {`${Math.round(o.w)}×${Math.round(o.h)}${onQuickSaveOffcut ? " + save" : ""}`}
                </text>
              )}
            </g>
          );
        })}
        {/* parts */}
        {placed.map((pp, i) => {
          const canon = liveCanonicalSheet.placed[i];
          const ikey = pp.instanceKey ?? "";
          const cx = m + S.sheetMargin + pp.x;
          const cy = m + S.sheetMargin + pp.y;
          const pts = pp.part.shape === "poly" ? placedDisplayOutline(pp, S.nestFrom) : null;
          const label = pp.part.name.replace(/ \(row.*\)/, "");
          const isTargetPart = targetPartKey !== null && nestingPartKey(pp.part) === targetPartKey;
          const isGroupSelectedPart = Boolean(selectedGroupKeys && selectedGroupKeys.size > 1 && ikey !== "" && selectedGroupKeys.has(ikey));
          const isSelectedPart = isGroupSelectedPart || (selectedPlacedKey !== null && ikey !== "" && ikey === selectedPlacedKey);
          const isSpareMultiSelected = Boolean(selectedSpareKeys && ikey !== "" && selectedSpareKeys.has(ikey));
          const isSwapTarget = dragPreview?.swapTargetIndex === i;
          const isPushedPreview = !isSwapTarget && pushedPreviewIndices.has(i);
          const isErrorPart = !isSwapTarget && (collidingIndices.has(i) || outOfBoundsIndices.has(i));
          const isTightMarginPart = !isSwapTarget && !isErrorPart && tightMarginIndices.has(i);
          const isSpareKick = isSpareToeKickPart(pp.part);
          const isRepl = !isCut && isReplacementPart(pp.part, replacementKeys);
          const strokeColor = isSwapTarget
            ? "#0284c7"
            : isGroupSelectedPart
              ? "#0284c7"
              : isErrorPart
                ? "#ef4444"
                : isTightMarginPart
                  ? "#d97706"
                  : isPushedPreview
                    ? "#f59e0b"
                    : isSpareMultiSelected
                      ? "#d97706"
                      : isSelectedPart
                        ? "#0284c7"
                        : isTargetPart
                          ? "#22d3ee"
                          : isRepl
                            ? "#d97706"
                            : isSpareKick
                              ? "#059669"
                              : partColor(pp.part);
          const fillColor = isSwapTarget
            ? "rgba(2,132,199,0.28)"
            : isGroupSelectedPart
              ? "rgba(2,132,199,0.30)"
              : isErrorPart
                ? "rgba(239,68,68,0.28)"
                : isTightMarginPart
                  ? isDark ? "rgba(245,158,11,0.22)" : "rgba(245,158,11,0.18)"
                  : isPushedPreview
                    ? isDark ? "rgba(245,158,11,0.28)" : "rgba(245,158,11,0.22)"
                    : isSpareMultiSelected
                      ? isDark ? "rgba(245,158,11,0.34)" : "rgba(245,158,11,0.28)"
                      : isSelectedPart
                        ? "rgba(2,132,199,0.24)"
                        : isTargetPart
                          ? "rgba(34,211,238,0.28)"
                          : isRepl
                            ? isDark ? "rgba(245,158,11,0.25)" : "rgba(245,158,11,0.22)"
                            : isSpareKick
                              ? isDark ? "rgba(16,185,129,0.20)" : "rgba(16,185,129,0.16)"
                              : `${partColor(pp.part)}26`;
          const strokeW = isSwapTarget || isGroupSelectedPart || isErrorPart || isTightMarginPart || isPushedPreview || isSpareMultiSelected || isSelectedPart || isTargetPart ? "4" : isRepl ? "3" : isSpareKick ? "1.8" : "1.3";
          const grainAxis = grainAxisOnSheet(pp.part, pp.rotated);
          const axisSize = grainAxis === "X" ? pp.w : pp.h;
          const arrowLength = Math.min(axisSize * 0.62, 180);
          const arrowHead = Math.min(7, arrowLength * 0.22);
          const grainX1 = grainAxis === "X" ? cx + (pp.w - arrowLength) / 2 : cx + pp.w / 2;
          const grainX2 = grainAxis === "X" ? cx + (pp.w + arrowLength) / 2 : cx + pp.w / 2;
          const grainY1 = grainAxis === "Y" ? cy + (pp.h - arrowLength) / 2 : cy + pp.h / 2;
          const grainY2 = grainAxis === "Y" ? cy + (pp.h + arrowLength) / 2 : cy + pp.h / 2;
          return (
            <g
              key={ikey || i}
              pointerEvents={clampLockedParts ? "none" : undefined}
              opacity={clampLockedParts ? 0.68 : undefined}
              style={{ cursor: clampLockedParts ? "default" : isSpareKick && !isFrozen ? "pointer" : onMovePlacedPart && !isFrozen ? "grab" : "pointer" }}
              onClick={(e) => {
                if (clampLockedParts) return;
                e.stopPropagation();
                if (suppressClickRef.current) return;
                if (!ikey) return;
                if (e.shiftKey || e.ctrlKey || e.metaKey) return;
                if (swapArmedKey && swapArmedKey !== ikey && onSwapPlacedParts && !isFrozen) {
                  onSwapPlacedParts(swapArmedKey, ikey);
                  return;
                }
                onSelectPlacedPart(ikey);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const sheetGroupKeys = selectedGroupKeys && selectedGroupKeys.size > 1 && ikey && selectedGroupKeys.has(ikey)
                  ? new Set([...selectedGroupKeys].filter((k) => sheet.placed.some((p) => p.instanceKey === k)))
                  : null;
                if (sheetGroupKeys && sheetGroupKeys.size > 1) {
                  const grpItems: ContextMenuItem[] = [];
                  if (onMirrorGroupParts) {
                    grpItems.push(
                      { id: "grp-mx", label: `Mirror Group X (Rearrange ${sheetGroupKeys.size})`, icon: <FlipHorizontal2 size={13} />, disabled: isFrozen, onSelect: () => onMirrorGroupParts(sheet, sheetGroupKeys, "x", false) },
                      { id: "grp-my", label: `Mirror Group Y (Rearrange ${sheetGroupKeys.size})`, icon: <FlipVertical2 size={13} />, disabled: isFrozen, onSelect: () => onMirrorGroupParts(sheet, sheetGroupKeys, "y", false) },
                      { id: "grp-fmx", label: `Flip Group Geometry X (MX)`, icon: <FlipHorizontal2 size={13} />, disabled: isFrozen, onSelect: () => onMirrorGroupParts(sheet, sheetGroupKeys, "x", true) },
                      { id: "grp-fmy", label: `Flip Group Geometry Y (MY)`, icon: <FlipVertical2 size={13} />, disabled: isFrozen, onSelect: () => onMirrorGroupParts(sheet, sheetGroupKeys, "y", true) },
                    );
                  }
                  if (onRotateGroupParts) {
                    grpItems.push({ id: "grp-rot", label: `Rotate Group 90° CW`, icon: <RotateCw size={13} />, shortcut: "R", disabled: isFrozen, onSelect: () => onRotateGroupParts(sheet, sheetGroupKeys) });
                  }
                  if (onAlignGroupParts) {
                    grpItems.push(
                      { kind: "separator", id: "grp-sep-align" },
                      { id: "grp-al", label: "Align Group Left", icon: <ArrowLeft size={13} />, disabled: isFrozen, onSelect: () => onAlignGroupParts(sheet, sheetGroupKeys, "left") },
                      { id: "grp-ar", label: "Align Group Right", icon: <ArrowRight size={13} />, disabled: isFrozen, onSelect: () => onAlignGroupParts(sheet, sheetGroupKeys, "right") },
                      { id: "grp-at", label: "Align Group Top", icon: <ArrowUp size={13} />, disabled: isFrozen, onSelect: () => onAlignGroupParts(sheet, sheetGroupKeys, "top") },
                      { id: "grp-ab", label: "Align Group Bottom", icon: <ArrowDown size={13} />, disabled: isFrozen, onSelect: () => onAlignGroupParts(sheet, sheetGroupKeys, "bottom") },
                    );
                  }
                  if (onResetGroupParts) {
                    grpItems.push(
                      { kind: "separator", id: "grp-sep-reset" },
                      { id: "grp-reset", label: `Reset Group Positions`, icon: <RotateCcw size={13} />, disabled: isFrozen, onSelect: () => onResetGroupParts(sheet, sheetGroupKeys) },
                    );
                  }
                  grpItems.push({ id: "grp-clear", label: "Clear Selection", icon: <X size={13} />, onSelect: () => onSelectPlacedPart(null) });
                  openContextMenu({
                    x: e.clientX,
                    y: e.clientY,
                    header: { title: `${sheetGroupKeys.size} Parts Selected`, subtitle: `Sheet #${sheet.index + 1}`, badge: "Group", badgeTone: "info" },
                    items: grpItems,
                  });
                  return;
                }
                if (ikey) onSelectPlacedPart(ikey);
                const curDeg = effectiveRotDeg(pp);
                const grainLocked = Boolean(pp.part.grain);
                const partMoved = Boolean(ikey && manualKeys?.has(ikey));
                const items: ContextMenuItem[] = [];
                if (onSelectSameCabinet) {
                  items.push({
                    id: `part-sel-cab-${ikey}`,
                    label: "Select Same Cabinet on Sheet",
                    icon: <Package size={13} />,
                    onSelect: () => onSelectSameCabinet(pp.part.cabId, sheet),
                  });
                }
                if (onSelectAllOnSheet) {
                  items.push({
                    id: `part-sel-all-${sheet.index}`,
                    label: `Select All Parts on Sheet (${sheet.placed.length})`,
                    icon: <Maximize2 size={13} />,
                    onSelect: () => onSelectAllOnSheet(sheet),
                  });
                }
                if (items.length > 0) items.push({ kind: "separator", id: `part-sep-sel-${ikey}` });
                if (ikey && onMovePlacedPart) {
                  items.push(
                    {
                      id: `part-rot90-${ikey}`,
                      label: "Rotate 90° CW",
                      icon: <RotateCw size={13} />,
                      shortcut: "R",
                      disabled: isFrozen || grainLocked,
                      locked: isFrozen || grainLocked,
                      disabledReason: isFrozen ? "Frozen cut sheet is locked" : "Grain-locked part cannot rotate",
                      onSelect: () => {
                        const nextDeg = ((curDeg + 90) % 360) as RotDeg;
                        onMovePlacedPart(ikey, sheet.index, canon.x, canon.y, nextDeg === 90 || nextDeg === 270, {
                          rotDeg: nextDeg,
                          mirrorX: pp.mirrorX,
                          mirrorY: pp.mirrorY,
                        });
                        emitToast(`Rotated ${pp.part.name} to ${nextDeg}°.`, "ok");
                      },
                    },
                    {
                      id: `part-flip180-${ikey}`,
                      label: "Flip 180° in Place",
                      icon: <RotateCw size={13} />,
                      disabled: isFrozen,
                      locked: isFrozen,
                      disabledReason: "Frozen cut sheet is locked",
                      onSelect: () => {
                        const nextDeg = ((curDeg + 180) % 360) as RotDeg;
                        onMovePlacedPart(ikey, sheet.index, canon.x, canon.y, nextDeg === 90 || nextDeg === 270, {
                          rotDeg: nextDeg,
                          mirrorX: pp.mirrorX,
                          mirrorY: pp.mirrorY,
                        });
                        emitToast(`Flipped ${pp.part.name} 180°.`, "ok");
                      },
                    },
                    { kind: "separator", id: `part-sep-mir-${ikey}` },
                    {
                      id: `part-mx-${ikey}`,
                      label: "Mirror Part X",
                      icon: <FlipHorizontal2 size={13} />,
                      checked: Boolean(pp.mirrorX),
                      disabled: isFrozen,
                      locked: isFrozen,
                      disabledReason: "Frozen cut sheet is locked",
                      onSelect: () => {
                        onMovePlacedPart(ikey, sheet.index, canon.x, canon.y, pp.rotated, {
                          rotDeg: curDeg,
                          mirrorX: !pp.mirrorX,
                          mirrorY: pp.mirrorY,
                        });
                        emitToast(`${!pp.mirrorX ? "Mirrored" : "Un-mirrored"} ${pp.part.name} horizontally (X).`, "ok");
                      },
                    },
                    {
                      id: `part-my-${ikey}`,
                      label: "Mirror Part Y",
                      icon: <FlipVertical2 size={13} />,
                      checked: Boolean(pp.mirrorY),
                      disabled: isFrozen,
                      locked: isFrozen,
                      disabledReason: "Frozen cut sheet is locked",
                      onSelect: () => {
                        onMovePlacedPart(ikey, sheet.index, canon.x, canon.y, pp.rotated, {
                          rotDeg: curDeg,
                          mirrorX: pp.mirrorX,
                          mirrorY: !pp.mirrorY,
                        });
                        emitToast(`${!pp.mirrorY ? "Mirrored" : "Un-mirrored"} ${pp.part.name} vertically (Y).`, "ok");
                      },
                    },
                  );
                }
                if (ikey && onArmSwap && !isFrozen) {
                  items.push({
                    id: `part-swap-${ikey}`,
                    label: swapArmedKey === ikey ? "Cancel Swap" : "Swap with Another Part…",
                    icon: <ArrowLeftRight size={13} />,
                    onSelect: () => {
                      if (swapArmedKey === ikey) onArmSwap(null);
                      else {
                        onArmSwap(ikey);
                        emitToast(`Click any compatible part to swap with ${pp.part.name} (Esc to cancel).`, "ok");
                      }
                    },
                  });
                }
                if (ikey && onMovePartToSheet && groupSheetOptions && groupSheetOptions.length > 1 && !isFrozen) {
                  const targets = groupSheetOptions.filter((opt) => opt.index !== sheet.index);
                  if (targets.length > 0) {
                    items.push({ kind: "label", id: `part-move-lbl-${ikey}`, label: "Move to sheet" });
                    for (const opt of targets) {
                      items.push({
                        id: `part-move-${ikey}-s${opt.index}`,
                        label: `Sheet #${opt.index + 1} (${opt.partCount} pcs)`,
                        icon: <Move size={12} />,
                        disabled: opt.frozen,
                        locked: opt.frozen,
                        disabledReason: "Target sheet is frozen",
                        onSelect: () => onMovePartToSheet(ikey, opt.index),
                      });
                    }
                  }
                }
                if (ikey && partMoved && onResetPlacedPart) {
                  items.push(
                    { kind: "separator", id: `part-sep-reset-${ikey}` },
                    {
                      id: `part-reset-${ikey}`,
                      label: "Reset Manual Position",
                      icon: <RotateCcw size={13} />,
                      disabled: isFrozen,
                      locked: isFrozen,
                      disabledReason: "Frozen cut sheet is locked",
                      onSelect: () => onResetPlacedPart(ikey),
                    },
                  );
                }
                if (ikey && isSpareKick && onMergeSpareKicks) {
                  let mergePair: [string, string] | null = null;
                  const onSheetSpareKeys = (keys: Iterable<string> | undefined) => {
                    if (!keys) return [] as string[];
                    const out: string[] = [];
                    for (const k of keys) {
                      if (sheet.placed.some((sp) => sp.instanceKey === k && isSpareToeKickPart(sp.part))) {
                        out.push(k);
                      }
                    }
                    return out;
                  };
                  const grpArr = onSheetSpareKeys(selectedGroupKeys);
                  const multiArr = onSheetSpareKeys(selectedSpareKeys);
                  if (grpArr.length === 2 && (grpArr[0] === ikey || grpArr[1] === ikey)) {
                    mergePair = [grpArr[0], grpArr[1]];
                  } else if (multiArr.length === 2 && (multiArr[0] === ikey || multiArr[1] === ikey)) {
                    mergePair = [multiArr[0], multiArr[1]];
                  } else if (grpArr.length === 1 && grpArr[0] !== ikey) {
                    mergePair = [grpArr[0], ikey];
                  } else if (multiArr.length === 1 && multiArr[0] !== ikey) {
                    mergePair = [multiArr[0], ikey];
                  } else if (selectedPlacedKey && selectedPlacedKey !== ikey) {
                    const otherOnSheet = sheet.placed.find((sp) => sp.instanceKey === selectedPlacedKey && isSpareToeKickPart(sp.part));
                    if (otherOnSheet) mergePair = [selectedPlacedKey, ikey];
                  }
                  if (mergePair) {
                    const [pairA, pairB] = mergePair;
                    items.push(
                      { kind: "separator", id: `part-sep-merge-${ikey}` },
                      {
                        id: `part-merge-spare-${ikey}`,
                        label: "Merge into one",
                        icon: <Move size={13} />,
                        disabled: isFrozen,
                        locked: isFrozen,
                        disabledReason: "Frozen cut sheet is locked",
                        onSelect: () => onMergeSpareKicks(pairA, pairB),
                      },
                    );
                  }
                }
                if (ikey && isSpareKick && onDeleteSpareKickByKey) {
                  items.push(
                    { kind: "separator", id: `part-sep-del-${ikey}` },
                    {
                      id: `part-del-spare-${ikey}`,
                      label: "Delete Extra Toe Kick",
                      icon: <Trash2 size={13} />,
                      shortcut: "Del",
                      danger: true,
                      disabled: isFrozen,
                      locked: isFrozen,
                      disabledReason: "Frozen cut sheet is locked",
                      confirmLabel: "Delete extra kick?",
                      onSelect: () => onDeleteSpareKickByKey(ikey, pp.part.name),
                    },
                  );
                }
                if (!items.length) return;
                openContextMenu({
                  x: e.clientX,
                  y: e.clientY,
                  header: {
                    title: pp.part.name,
                    subtitle: `${Math.round(pp.w)}×${Math.round(pp.h)} mm · Sheet #${sheet.index + 1}`,
                    badge: isFrozen ? "Frozen" : grainLocked ? "Grain" : isSpareKick ? "Extra" : undefined,
                    badgeTone: isFrozen ? "ok" : grainLocked ? "warn" : isSpareKick ? "info" : "default",
                  },
                  items,
                });
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (e.button !== 0) return;
                if (!ikey) return;
                if ((e.shiftKey || e.ctrlKey || e.metaKey) && !isFrozen) {
                  if (onToggleGroupPart) {
                    onToggleGroupPart(ikey, sheetKey);
                    return;
                  }
                  if (e.shiftKey && isSpareKick && onToggleSpareKick) {
                    onToggleSpareKick(ikey);
                    return;
                  }
                }
                if (swapArmedKey && swapArmedKey !== ikey && onSwapPlacedParts && !isFrozen) return;
                const activeGroupKeys =
                  selectedGroupKeys && selectedGroupKeys.size > 1 && selectedGroupKeys.has(ikey)
                    ? [...selectedGroupKeys].filter((k) => sheet.placed.some((p) => p.instanceKey === k))
                    : null;
                if (!activeGroupKeys || activeGroupKeys.length <= 1) {
                  onSelectPlacedPart(ikey);
                }
                if (!onMovePlacedPart || isFrozen) return;
                const svgEl = e.currentTarget.ownerSVGElement ?? sheetSvgRef.current;
                const rect = svgEl?.getBoundingClientRect();
                const scaleX = rect && rect.width ? vw / rect.width : 1;
                const scaleY = rect && rect.height ? vh / rect.height : 1;
                let groupBoundsCanon: { minX: number; minY: number; maxX: number; maxY: number } | null = null;
                let groupExcludeIndices: Set<number> | undefined;
                if (activeGroupKeys && activeGroupKeys.length > 1) {
                  const grpSet = new Set(activeGroupKeys);
                  const excl = new Set<number>();
                  let minX = Infinity;
                  let minY = Infinity;
                  let maxX = -Infinity;
                  let maxY = -Infinity;
                  sheet.placed.forEach((p, idx) => {
                    if (p.instanceKey && grpSet.has(p.instanceKey)) {
                      excl.add(idx);
                      if (p.x < minX) minX = p.x;
                      if (p.y < minY) minY = p.y;
                      if (p.x + p.w > maxX) maxX = p.x + p.w;
                      if (p.y + p.h > maxY) maxY = p.y + p.h;
                    }
                  });
                  if (Number.isFinite(minX)) {
                    groupBoundsCanon = { minX, minY, maxX, maxY };
                    groupExcludeIndices = excl;
                  }
                }
                dragStateRef.current = {
                  index: i,
                  key: ikey,
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  origCanonX: canon.x,
                  origCanonY: canon.y,
                  scaleX,
                  scaleY,
                  w: pp.w,
                  h: pp.h,
                  rotated: pp.rotated,
                  rotDeg: effectiveRotDeg(pp),
                  mirrorX: Boolean(pp.mirrorX),
                  mirrorY: Boolean(pp.mirrorY),
                  groupKeys: activeGroupKeys && activeGroupKeys.length > 1 ? activeGroupKeys : null,
                  groupBoundsCanon,
                  groupExcludeIndices,
                  moved: false,
                };
                try {
                  svgEl?.setPointerCapture?.(e.pointerId);
                } catch {}
              }}
            >
              {pts ? (
                <>
                  {isErrorPart && isNonRectPolygonPart(pp.part) && cutParams.gapMm > 0 && (
                    <polygon
                      points={offsetPolygonOutward(pts, cutParams.gapMm).map(([px, py]) => `${cx + px},${cy + py}`).join(" ")}
                      fill="none"
                      stroke="#ef4444"
                      strokeWidth="1.6"
                      strokeDasharray="6 4"
                      opacity="0.85"
                      pointerEvents="none"
                    />
                  )}
                  <polygon points={pts.map(([px, py]) => `${cx + px},${cy + py}`).join(" ")} fill={fillColor} stroke={strokeColor} strokeWidth={strokeW} strokeDasharray={isErrorPart && outOfBoundsIndices.has(i) ? "10 6" : isSpareKick && !isErrorPart && !isSelectedPart ? "8 4" : undefined} />
                </>
              ) : (
                <rect x={cx} y={cy} width={pp.w} height={pp.h} fill={fillColor} stroke={strokeColor} strokeWidth={strokeW} strokeDasharray={isErrorPart && outOfBoundsIndices.has(i) ? "10 6" : isSpareKick && !isErrorPart && !isSelectedPart ? "8 4" : undefined}>
                  {isSpareKick && !isFrozen && <title>{`${pp.part.name} — Hold Left Shift + Click to multi-select extra kicks for bulk delete`}</title>}
                </rect>
              )}
              {outOfBoundsIndices.has(i) && (
                <g pointerEvents="none">
                  <rect x={cx + pp.w / 2 - 26} y={cy - 24} width={52} height={20} rx={4} fill="#ef4444" />
                  <text x={cx + pp.w / 2} y={cy - 10} fill="#ffffff" fontSize="12" fontWeight="800" textAnchor="middle">
                    OUT
                  </text>
                </g>
              )}
              {isSpareMultiSelected && (
                <g pointerEvents="none">
                  <circle cx={cx + Math.min(22, pp.w / 2)} cy={cy + Math.min(22, pp.h / 2)} r="13" fill="#d97706" stroke="#ffffff" strokeWidth="2.5" />
                  <text x={cx + Math.min(22, pp.w / 2)} y={cy + Math.min(22, pp.h / 2) + 5} fill="#ffffff" fontSize="15" fontWeight="800" textAnchor="middle">✓</text>
                </g>
              )}
              {pp.part.holes.map((h, hi) => {
                const [hx, hy] = placedFeaturePoint(pp, h.x, h.y, S.nestFrom);
                const holeColor = HOLE_COLOR[h.kind] ?? "#0284c7";
                return (
                  <circle key={hi} cx={cx + hx} cy={cy + hy} r={Math.max(3.2, h.dia / 2)} fill={holeColor} fillOpacity="0.16" stroke={holeColor} strokeWidth="1.8" opacity="0.95">
                    <title>{`${h.kind} hole · Ø${h.dia} mm · ${h.depth} mm deep`}</title>
                  </circle>
                );
              })}
              {pp.part.grooves.map((groove, gi) => {
                const corners = [
                  placedFeaturePoint(pp, groove.x1, groove.y1, S.nestFrom),
                  placedFeaturePoint(pp, groove.x2, groove.y1, S.nestFrom),
                  placedFeaturePoint(pp, groove.x2, groove.y2, S.nestFrom),
                  placedFeaturePoint(pp, groove.x1, groove.y2, S.nestFrom),
                ];
                const xs = corners.map((c) => c[0]);
                const ys = corners.map((c) => c[1]);
                const minX = Math.min(...xs);
                const maxX = Math.max(...xs);
                const minY = Math.min(...ys);
                const maxY = Math.max(...ys);
                const rawW = maxX - minX;
                const rawH = maxY - minY;
                const isHoriz = rawW >= rawH;
                const drawW = isHoriz ? Math.max(1, rawW) : Math.max(2.5, rawW);
                const drawH = isHoriz ? Math.max(2.5, rawH) : Math.max(1, rawH);
                const rx = cx + (minX + maxX - drawW) / 2;
                const ry = cy + (minY + maxY - drawH) / 2;
                const isSlot = groove.kind === "slot";
                const color = isSlot ? "#e879f9" : "#38bdf8";
                return (
                  <rect
                    key={`groove-${gi}`}
                    x={rx}
                    y={ry}
                    width={drawW}
                    height={drawH}
                    fill={color}
                    fillOpacity="0.32"
                    stroke={color}
                    strokeWidth="1.2"
                    strokeDasharray={isSlot ? "6 4" : undefined}
                    opacity="0.95"
                  >
                    <title>{`${isSlot ? "Linear slot" : "Drawer groove"} · ${groove.width} mm wide`}</title>
                  </rect>
                );
              })}
              {(pp.part.cutouts ?? []).map((cutout) => {
                if (cutout.shape === "circle") {
                  const [x, y] = placedFeaturePoint(pp, cutout.x, cutout.y, S.nestFrom);
                  return <circle key={cutout.id} cx={cx + x} cy={cy + y} r={(cutout.diameter ?? 0) / 2} fill="rgba(251,146,60,0.12)" stroke="#fb923c" strokeWidth="2"><title>{cutout.label || "Panel cutout"}</title></circle>;
                }
                const width = cutout.width ?? 0;
                const height = cutout.height ?? 0;
                const points = [
                  placedFeaturePoint(pp, cutout.x, cutout.y, S.nestFrom),
                  placedFeaturePoint(pp, cutout.x + width, cutout.y, S.nestFrom),
                  placedFeaturePoint(pp, cutout.x + width, cutout.y + height, S.nestFrom),
                  placedFeaturePoint(pp, cutout.x, cutout.y + height, S.nestFrom),
                ];
                return <polygon key={cutout.id} points={points.map(([x, y]) => `${cx + x},${cy + y}`).join(" ")} fill="rgba(251,146,60,0.12)" stroke="#fb923c" strokeWidth="2"><title>{cutout.label || "Panel cutout"}</title></polygon>;
              })}
              {grainAxis !== "none" && arrowLength >= 14 && (
                <g aria-label={`Grain axis ${grainAxis} along part length`} pointerEvents="none" opacity="0.95">
                  <line x1={grainX1} y1={grainY1} x2={grainX2} y2={grainY2} stroke={isDark ? "#a3e635" : "#4d7c0f"} strokeWidth="2.4" />
                  {grainAxis === "X" ? (
                    <>
                      <path d={`M ${grainX1 + arrowHead} ${grainY1 - arrowHead / 2} L ${grainX1} ${grainY1} L ${grainX1 + arrowHead} ${grainY1 + arrowHead / 2}`} fill="none" stroke={isDark ? "#a3e635" : "#4d7c0f"} strokeWidth="2.4" />
                      <path d={`M ${grainX2 - arrowHead} ${grainY2 - arrowHead / 2} L ${grainX2} ${grainY2} L ${grainX2 - arrowHead} ${grainY2 + arrowHead / 2}`} fill="none" stroke={isDark ? "#a3e635" : "#4d7c0f"} strokeWidth="2.4" />
                    </>
                  ) : (
                    <>
                      <path d={`M ${grainX1 - arrowHead / 2} ${grainY1 + arrowHead} L ${grainX1} ${grainY1} L ${grainX1 + arrowHead / 2} ${grainY1 + arrowHead}`} fill="none" stroke={isDark ? "#a3e635" : "#4d7c0f"} strokeWidth="2.4" />
                      <path d={`M ${grainX2 - arrowHead / 2} ${grainY2 - arrowHead} L ${grainX2} ${grainY2} L ${grainX2 + arrowHead / 2} ${grainY2 - arrowHead}`} fill="none" stroke={isDark ? "#a3e635" : "#4d7c0f"} strokeWidth="2.4" />
                    </>
                  )}
                </g>
              )}
              <text x={cx + pp.w / 2} y={cy + pp.h / 2 - 5} fill={isDark ? "#dbe2ec" : "#0f172a"} fontSize={Math.min(24, Math.max(11, pp.w / 16))} textAnchor="middle" style={{ userSelect: "none" }}>
                {label}
              </text>
              <text x={cx + pp.w / 2} y={cy + pp.h / 2 + Math.min(20, Math.max(12, pp.w / 18))} fill={isDark ? "#7d8ea6" : "#475569"} fontSize={Math.min(20, Math.max(10, pp.w / 20))} textAnchor="middle" style={{ userSelect: "none" }}>
                {pp.part.w}×{pp.part.h}{(() => {
                  const d = effectiveRotDeg(pp);
                  return `${d !== 0 ? ` ↻${d}°` : ""}${pp.mirrorX ? " ↔X" : ""}${pp.mirrorY ? " ↕Y" : ""}`;
                })()} · {pp.part.groupName ? `[${pp.part.groupName}] ` : ""}{pp.part.cabName}{(() => { const t = cabTypeById.get(pp.part.cabId); return t ? ` (${t})` : ""; })()}
              </text>
              {isSwapTarget && (
                <text x={cx + pp.w / 2} y={cy + Math.max(24, pp.h / 2 - 26)} fill={isDark ? "#38bdf8" : "#0369a1"} fontSize={Math.min(26, Math.max(13, pp.w / 12))} fontWeight="700" textAnchor="middle" style={{ userSelect: "none" }}>
                  SWAP
                </text>
              )}
              {misorientedGrooveByIdx.has(i) && (
                <text
                  x={cx + pp.w / 2}
                  y={cy + Math.min(pp.h - 10, pp.h / 2 + Math.min(40, Math.max(26, pp.w / 10)))}
                  fill={isDark ? "#fbbf24" : "#b45309"}
                  fontSize={Math.min(18, Math.max(10, pp.w / 20))}
                  fontWeight="700"
                  textAnchor="middle"
                  style={{ userSelect: "none" }}
                >
                  {`⚠ Groove ${misorientedGrooveByIdx.get(i) === "bottom" ? "↓" : "←"}`}
                </text>
              )}
            </g>
          );
        })}
        {dragPreview &&
          dragPreview.swapTargetIndex === null &&
          (Math.abs(dragPreview.cursorX - dragPreview.x) > 1 || Math.abs(dragPreview.cursorY - dragPreview.y) > 1) && (() => {
            const ghostDisp = mirrorForDisplay(
              {
                ...sheet.placed[dragPreview.index],
                x: dragPreview.cursorX,
                y: dragPreview.cursorY,
                w: dragPreview.w,
                h: dragPreview.h,
              },
              useW,
              useH,
              S.nestFrom,
            );
            return (
              <rect
                x={m + S.sheetMargin + ghostDisp.x}
                y={m + S.sheetMargin + ghostDisp.y}
                width={dragPreview.w}
                height={dragPreview.h}
                fill={dragPreview.mode === "blocked" ? "rgba(239,68,68,0.08)" : "rgba(2,132,199,0.06)"}
                stroke={dragPreview.mode === "blocked" ? "#ef4444" : "#0284c7"}
                strokeWidth="2"
                strokeDasharray="10 6"
                pointerEvents="none"
              />
            );
          })()}
        {/* Draggable dashed bounding box around multi-selected parts on this sheet */}
        {groupDispBounds && !isFrozen && (() => {
          const pad = 10;
          const bx = m + S.sheetMargin + groupDispBounds.minX - pad;
          const by = m + S.sheetMargin + groupDispBounds.minY - pad;
          const bw = groupDispBounds.w + pad * 2;
          const bh = groupDispBounds.h + pad * 2;
          const pillW = Math.max(128, Math.min(260, bw));
          const pillY = by - 26;
          return (
            <g>
              <rect
                x={bx}
                y={by}
                width={bw}
                height={bh}
                rx={4}
                fill="rgba(2,132,199,0.04)"
                stroke="#0284c7"
                strokeWidth="2.6"
                strokeDasharray="12 6"
                style={{ cursor: onMoveGroupParts ? "grab" : "default" }}
                pointerEvents="none"
              />
              {onMoveGroupParts && (
                <g
                  style={{ cursor: "grab" }}
                  onPointerDown={beginGroupDragFromBox}
                >
                  <rect
                    x={bx}
                    y={pillY}
                    width={pillW}
                    height={22}
                    rx={5}
                    fill="#0284c7"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                  />
                  <text
                    x={bx + pillW / 2}
                    y={pillY + 15}
                    fill="#ffffff"
                    fontSize="11.5"
                    fontWeight="700"
                    textAnchor="middle"
                    style={{ userSelect: "none" }}
                  >
                    {`⠿ ${sheetGroupKeysList.length} parts · ${Math.round(groupDispBounds.w)}×${Math.round(groupDispBounds.h)}`}
                  </text>
                </g>
              )}
            </g>
          );
        })()}
        {/* Smart alignment snap guides during active drag */}
        {dragPreview && dragPreview.guides.length > 0 && dragPreview.guides.map((g, gi) => {
          const isX = g.axis === "x";
          const dispPos = isX
            ? (S.nestFrom.includes("right") ? useW - g.posCanon : g.posCanon) + m + S.sheetMargin
            : (S.nestFrom.includes("bottom") ? useH - g.posCanon : g.posCanon) + m + S.sheetMargin;
          const color = g.kind === "center" ? "#a855f7" : g.kind === "sheet" ? "#10b981" : "#06b6d4";
          return (
            <line
              key={`snap-guide-${gi}`}
              x1={isX ? dispPos : minVx}
              y1={isX ? minVy : dispPos}
              x2={isX ? dispPos : minVx + vw}
              y2={isX ? minVy + vh : dispPos}
              stroke={color}
              strokeWidth={g.kind === "center" ? "2.4" : "2"}
              strokeDasharray="10 6"
              opacity="0.92"
              pointerEvents="none"
            />
          );
        })}
        {/* Shift ortho-lock guide line during drag */}
        {dragPreview && dragPreview.lockAxis !== "none" && (() => {
          const anchor = sheet.placed[dragPreview.index];
          if (!anchor) return null;
          const anchorDisp = mirrorForDisplay({ ...anchor, x: dragPreview.x, y: dragPreview.y, w: dragPreview.w, h: dragPreview.h }, useW, useH, S.nestFrom);
          const cx = m + S.sheetMargin + anchorDisp.x + dragPreview.w / 2;
          const cy = m + S.sheetMargin + anchorDisp.y + dragPreview.h / 2;
          const horiz = dragPreview.lockAxis === "x";
          return (
            <line
              x1={horiz ? minVx : cx}
              y1={horiz ? cy : minVy}
              x2={horiz ? minVx + vw : cx}
              y2={horiz ? cy : minVy + vh}
              stroke="#f59e0b"
              strokeWidth="1.8"
              strokeDasharray="6 6"
              opacity="0.85"
              pointerEvents="none"
            />
          );
        })()}
        {/* Mirror axis hover preview centerline (sheet / group / part) */}
        {mirrorPreviewAxis && !isFrozen && (() => {
          if (mirrorPreviewAxis.scope === "sheet") {
            const isX = mirrorPreviewAxis.axis === "x";
            const mid = isX ? m + SW / 2 : m + SH / 2;
            return (
              <g pointerEvents="none">
                <line
                  x1={isX ? mid : m - 16}
                  y1={isX ? m - 16 : mid}
                  x2={isX ? mid : m + SW + 16}
                  y2={isX ? m + SH + 16 : mid}
                  stroke="#0ea5e9"
                  strokeWidth="4"
                  strokeDasharray="16 10"
                />
                <rect x={isX ? mid - 58 : m + SW / 2 - 58} y={isX ? m + 12 : mid - 14} width={116} height={24} rx={5} fill="#0284c7" opacity="0.94" />
                <text x={isX ? mid : m + SW / 2} y={isX ? m + 28 : mid + 2} fill="#ffffff" fontSize="11.5" fontWeight="700" textAnchor="middle">
                  {isX ? "↔ Mirror X" : "↕ Mirror Y"}
                </text>
              </g>
            );
          }
          if (mirrorPreviewAxis.scope === "group" && groupDispBounds) {
            const isX = mirrorPreviewAxis.axis === "x";
            const gx = m + S.sheetMargin + groupDispBounds.cx;
            const gy = m + S.sheetMargin + groupDispBounds.cy;
            return (
              <line
                x1={isX ? gx : m + S.sheetMargin + groupDispBounds.minX - 24}
                y1={isX ? m + S.sheetMargin + groupDispBounds.minY - 24 : gy}
                x2={isX ? gx : m + S.sheetMargin + groupDispBounds.maxX + 24}
                y2={isX ? m + S.sheetMargin + groupDispBounds.maxY + 24 : gy}
                stroke="#0ea5e9"
                strokeWidth="3.8"
                strokeDasharray="12 8"
                pointerEvents="none"
              />
            );
          }
          if (mirrorPreviewAxis.scope === "part" && selectedPartOnSheet) {
            const pd = mirrorForDisplay(selectedPartOnSheet, useW, useH, S.nestFrom);
            const isX = mirrorPreviewAxis.axis === "x";
            const px = m + S.sheetMargin + pd.x + pd.w / 2;
            const py = m + S.sheetMargin + pd.y + pd.h / 2;
            return (
              <line
                x1={isX ? px : m + S.sheetMargin + pd.x - 18}
                y1={isX ? m + S.sheetMargin + pd.y - 18 : py}
                x2={isX ? px : m + S.sheetMargin + pd.x + pd.w + 18}
                y2={isX ? m + S.sheetMargin + pd.y + pd.h + 18 : py}
                stroke="#0ea5e9"
                strokeWidth="3.5"
                strokeDasharray="10 6"
                pointerEvents="none"
              />
            );
          }
          return null;
        })()}
        {/* Live floating coordinate & delta badge during drag */}
        {dragPreview && dragPreview.swapTargetIndex === null && (() => {
          const anchor = sheet.placed[dragPreview.index];
          if (!anchor) return null;
          const ad = mirrorForDisplay({ ...anchor, x: dragPreview.x, y: dragPreview.y, w: dragPreview.w, h: dragPreview.h }, useW, useH, S.nestFrom);
          const bx = m + S.sheetMargin + ad.x + dragPreview.w / 2;
          const by = Math.max(minVy + 28, m + S.sheetMargin + ad.y - 14);
          const isGroup = Boolean(dragPreview.groupKeys && dragPreview.groupKeys.length > 1);
          const dxText = `${dragPreview.dx >= 0 ? "+" : ""}${Math.round(dragPreview.dx)}`;
          const dyText = `${dragPreview.dy >= 0 ? "+" : ""}${Math.round(dragPreview.dy)}`;
          const lockTag = dragPreview.lockAxis === "x" ? " · X-lock" : dragPreview.lockAxis === "y" ? " · Y-lock" : "";
          const snapTag = dragPreview.snapBypassed ? " · free" : dragPreview.guides.length > 0 ? " · snap" : "";
          const txt = isGroup
            ? `Δ${dxText}, Δ${dyText} mm${lockTag}${snapTag}`
            : `X ${Math.round(dragPreview.x)} · Y ${Math.round(dragPreview.y)} (Δ${dxText},${dyText})${lockTag}${snapTag}`;
          const badgeW = Math.max(150, txt.length * 7.6 + 18);
          return (
            <g pointerEvents="none">
              <rect x={bx - badgeW / 2} y={by - 20} width={badgeW} height={24} rx={5} fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" opacity="0.94" />
              <text x={bx} y={by - 4} fill="#e0f2fe" fontSize="11.5" fontWeight="700" textAnchor="middle">
                {txt}
              </text>
            </g>
          );
        })()}
        {qarnawiClampHoles.length > 0 && (() => {
          const depthMm = qarnawiClampPilotDepthForMaterial(liveCanonicalSheet.material);
          const hasWarn = qarnawiClampHoles.some((h) => h.warnCloseMm !== undefined);
          const color = hasWarn
            ? (isDark ? "#fb7185" : "#be123c")
            : (isDark ? "#fbbf24" : "#b45309");
          const effectiveHoles = qarnawiClampHoles.map((h, idx) =>
            clampDragPreview && clampDragPreview.idx === idx
              ? { ...h, x: clampDragPreview.x, y: clampDragPreview.y }
              : h,
          );
          const isLeftSide = effectiveHoles.some((h) => h.side === "left");
          const dispPoints = effectiveHoles.map((h) => ({
            hx: m + (S.nestFrom.includes("right") ? SW - h.x : h.x),
            hy: m + (S.nestFrom.includes("bottom") ? SH - h.y : h.y),
          }));
          const avgX = dispPoints.reduce((s, p) => s + p.hx, 0) / dispPoints.length;
          const avgY = dispPoints.reduce((s, p) => s + p.hy, 0) / dispPoints.length;
          const labelY = isLeftSide
            ? Math.max(m + 14, Math.min(m + SH - 8, avgY))
            : Math.min(m + SH - 4, dispPoints[0].hy + 18);
          const labelX = isLeftSide ? Math.max(m + 14, Math.min(m + SW - 14, avgX)) : avgX;
          const sideLabel = hasManualClampOverride ? "MANUAL" : isLeftSide ? "LEFT" : "BOTTOM";
          return (
            <g data-qarnawi-clamp-preview="true">
              {effectiveHoles.map((h, idx) => {
                const { hx, hy } = dispPoints[idx];
                const outerR = (h.markerDiameter ?? 10) / 2;
                const innerR = Math.max(1.5, h.diameter / 2);
                const isHoleDragging = clampDragPreview?.idx === idx;
                const dragBlocked = isHoleDragging && !clampDragPreview!.check.ok;
                const holeWarn = h.warnCloseMm !== undefined;
                const strokeCol = dragBlocked
                  ? "#ef4444"
                  : holeWarn
                    ? (isDark ? "#fb7185" : "#e11d48")
                    : (isDark ? "#fbbf24" : "#b45309");
                return (
                  <g
                    key={`qclamp-${idx}`}
                    style={{ cursor: onUpdateManualClampHoles ? (dragBlocked ? "not-allowed" : "grab") : "default" }}
                    onPointerDown={(e) => {
                      if (!onUpdateManualClampHoles || e.button !== 0 || clampAddMode) return;
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture?.(e.pointerId);
                      clampDragRef.current = { idx, pointerId: e.pointerId, startX: h.x, startY: h.y };
                      setClampDragPreview({ idx, x: h.x, y: h.y, check: validateClampPointOnSheet(h.x, h.y) });
                    }}
                    onPointerMove={(e) => {
                      const d = clampDragRef.current;
                      if (!d || d.idx !== idx || d.pointerId !== e.pointerId) return;
                      e.stopPropagation();
                      const pt = clientToCanonClampPoint(e.currentTarget.ownerSVGElement, e.clientX, e.clientY);
                      if (pt) {
                        setClampDragPreview({ idx, x: pt.x, y: pt.y, check: validateClampPointOnSheet(pt.x, pt.y) });
                      }
                    }}
                    onPointerUp={(e) => {
                      const d = clampDragRef.current;
                      if (!d || d.idx !== idx || d.pointerId !== e.pointerId) return;
                      e.stopPropagation();
                      e.currentTarget.releasePointerCapture?.(e.pointerId);
                      const pt = clientToCanonClampPoint(e.currentTarget.ownerSVGElement, e.clientX, e.clientY);
                      clampDragRef.current = null;
                      setClampDragPreview(null);
                      if (pt) {
                        const check = validateClampPointOnSheet(pt.x, pt.y);
                        if (!check.ok) {
                          emitToast(`${check.message ?? "Blocked clamp-hole location"} — reverted.`, "err");
                          return;
                        }
                        const base = qarnawiClampHoles.map((ch) => ({
                          x: ch.x,
                          y: ch.y,
                          ...(ch.side ? { side: ch.side } : {}),
                        }));
                        base[idx] = { ...base[idx], x: pt.x, y: pt.y };
                        commitClampHoleList(base);
                      }
                    }}
                    onContextMenu={(e) => {
                      if (!onUpdateManualClampHoles) return;
                      e.preventDefault();
                      e.stopPropagation();
                      const next = qarnawiClampHoles
                        .filter((_, i) => i !== idx)
                        .map((ch) => ({ x: ch.x, y: ch.y, ...(ch.side ? { side: ch.side } : {}) }));
                      commitClampHoleList(next);
                    }}
                  >
                    <title>
                      {`${holeWarn ? `⚠ ${h.warnCloseMm}mm center offset (<12.5mm) · ` : ""}${sideLabel} clamp #${idx + 1}: Ø${h.markerDiameter ?? 10}mm · T${h.toolNumber} Ø${h.diameter}mm × ${depthMm}mm (drag to move · right-click to delete)`}
                    </title>
                    <circle cx={hx} cy={hy} r={Math.max(outerR + 4, 12)} fill="transparent" />
                    <circle
                      cx={hx}
                      cy={hy}
                      r={outerR}
                      fill={dragBlocked ? "rgba(239,68,68,0.26)" : holeWarn ? "rgba(225,29,72,0.16)" : (isDark ? "rgba(251,191,36,0.12)" : "rgba(180,83,9,0.10)")}
                      stroke={strokeCol}
                      strokeWidth={dragBlocked ? "2.6" : "1.6"}
                      strokeDasharray="3 2"
                    />
                    {dragBlocked ? (
                      <g stroke="#ef4444" strokeWidth="2.4" strokeLinecap="round" pointerEvents="none">
                        <line x1={hx - 6} y1={hy - 6} x2={hx + 6} y2={hy + 6} />
                        <line x1={hx + 6} y1={hy - 6} x2={hx - 6} y2={hy + 6} />
                      </g>
                    ) : (
                      <circle cx={hx} cy={hy} r={innerR} fill={strokeCol} />
                    )}
                  </g>
                );
              })}
              <text
                x={labelX}
                y={labelY}
                fill={color}
                fontSize="11"
                fontWeight="700"
                textAnchor="middle"
                pointerEvents="none"
                transform={isLeftSide && !hasManualClampOverride ? `rotate(-90 ${labelX} ${labelY}) translate(0 -12)` : undefined}
              >
                {`CLAMP ×${effectiveHoles.length} · ${sideLabel} · Ø4×${depthMm}mm ${hasWarn ? "⚠ <12.5mm ctr" : "(≥12.5mm ctr)"}`}
              </text>
            </g>
          );
        })()}
        {qarnawiClampActive && clampAddMode && clampHoverPreview && !clampDragPreview && (() => {
          const dispX = S.nestFrom.includes("right") ? SW - clampHoverPreview.x : clampHoverPreview.x;
          const dispY = S.nestFrom.includes("bottom") ? SH - clampHoverPreview.y : clampHoverPreview.y;
          const hx = m + dispX;
          const hy = m + dispY;
          const valid = clampHoverPreview.check.ok;
          const col = valid ? "#10b981" : "#ef4444";
          const outerR = Math.max(12, clampHoverPreview.check.requiredMm);
          return (
            <g data-qarnawi-clamp-preview="true" pointerEvents="none">
              <circle
                cx={hx}
                cy={hy}
                r={outerR}
                fill={col}
                fillOpacity={valid ? 0.16 : 0.22}
                stroke={col}
                strokeWidth="2.2"
                strokeDasharray={valid ? undefined : "6 4"}
              />
              {valid ? (
                <circle cx={hx} cy={hy} r="3.5" fill={col} />
              ) : (
                <g stroke="#ef4444" strokeWidth="2.6" strokeLinecap="round">
                  <line x1={hx - 6} y1={hy - 6} x2={hx + 6} y2={hy + 6} />
                  <line x1={hx + 6} y1={hy - 6} x2={hx - 6} y2={hy + 6} />
                </g>
              )}
              {!valid && clampHoverPreview.check.message && (
                <g>
                  <rect
                    x={hx + outerR + 8}
                    y={hy - 12}
                    width={Math.max(96, clampHoverPreview.check.message.length * 7.5 + 16)}
                    height={22}
                    rx={4}
                    fill="#ef4444"
                  />
                  <text
                    x={hx + outerR + 16}
                    y={hy + 3}
                    fill="#ffffff"
                    fontSize="12"
                    fontWeight="700"
                  >
                    {clampHoverPreview.check.message}
                  </text>
                </g>
              )}
            </g>
          );
        })()}
        {marqueeBox && (
          <rect
            x={marqueeBox.x1}
            y={marqueeBox.y1}
            width={Math.max(1, marqueeBox.x2 - marqueeBox.x1)}
            height={Math.max(1, marqueeBox.y2 - marqueeBox.y1)}
            fill="rgba(2,132,199,0.14)"
            stroke="#0284c7"
            strokeWidth="2.5"
            strokeDasharray="8 5"
            pointerEvents="none"
          />
        )}
        <text x={m} y={baseVh - 10} fill={isDark ? "#38bdf8" : "#0284c7"} fontSize="13" fontWeight="700" pointerEvents="none">
          {sheet.isOffcut ? `OFFCUT #${sheet.index + 1}` : `Sheet ${sheet.index + 1}`} · {SW}×{SH}mm · util {(liveCanonicalSheet.util * 100).toFixed(1)}% · {liveCanonicalSheet.placed.length} parts
          {(sheet.spareKickCount ?? 0) > 0
            ? ` · +${sheet.spareKickCount} spare ${sheet.spareKickWidthsUsed?.length ? sheet.spareKickWidthsUsed.join("/") : sheet.spareKickWidthMm ?? resolveSpareToeKickWidthMm(S)}mm`
            : ""}
          {sheet.offcuts.length > 0 ? ` · ${sheet.offcuts.length} offcut${sheet.offcuts.length > 1 ? "s" : ""}` : ""}
          {outsideCount > 0 ? ` · ${outsideCount} outside sheet` : ""}
        </text>
        {sheet.placed.some((pp) => pp.part.grain) && (
          <text x={m + SW} y={baseVh - 10} fill={isDark ? "#a3e635" : "#4d7c0f"} fontSize="11" textAnchor="end" pointerEvents="none">
            Green arrows = grain axis along part length
          </text>
        )}
    </>
  );

  return (
    <>
      <div
        id={sheetKey ? `nesting-sheet-${encodeURIComponent(sheetKey)}` : undefined}
        className={`nest-sheet-card cursor-pointer rounded-[6px] border p-3.5 transition-colors shadow-sm ${
          sheetHasWarning
            ? "border-red-500 bg-red-50/40 dark:bg-red-950/20 ring-2 ring-red-500/40"
            : hasTightMarginWarning
              ? "border-amber-500/80 bg-amber-50/40 dark:bg-amber-950/20 ring-1 ring-amber-500/40"
              : isFrozen && isCut
                ? "border-emerald-600/80 dark:border-emerald-400/70 bg-emerald-50/35 dark:bg-emerald-950/15 ring-1 ring-emerald-500/35"
                : isCut
                  ? "border-dashed border-amber-500/80 bg-amber-50/35 dark:bg-amber-950/15"
                  : highlighted
                    ? "border-sky-500 dark:border-sky-400 bg-sky-50/70 dark:bg-sky-400/[0.08] ring-2 ring-sky-500/40"
                    : selected
                      ? "border-sky-600 dark:border-sky-400/80 bg-sky-50/50 dark:bg-sky-400/[0.06]"
                      : "border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#0a0f18] hover:border-slate-300 dark:hover:border-white/[0.18]"
        }`}
        onClick={() => {
          if (suppressClickRef.current) return;
          onToggle();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const items: ContextMenuItem[] = [
            {
              id: `sheet-toggle-sel-${sheet.index}`,
              label: selected ? "Deselect Sheet for DXF" : "Select Sheet for DXF",
              icon: <Check size={13} />,
              checked: selected,
              onSelect: onToggle,
            },
            {
              id: `sheet-zoom-${sheet.index}`,
              label: "Magnify Sheet",
              icon: <Maximize2 size={13} />,
              onSelect: () => setZoomOpen(true),
            },
          ];
          if (onMirrorSheet || onShiftSheet || (misorientedGrooves.length > 0 && onFixDrawerGrooves)) {
            items.push({ kind: "separator", id: `sheet-sep-xform-${sheet.index}` });
          }
          if (onMirrorSheet) {
            items.push(
              {
                id: `sheet-mx-${sheet.index}`,
                label: "Mirror Sheet X (Rearrange Only)",
                icon: <FlipHorizontal2 size={13} />,
                disabled: isFrozen,
                locked: isFrozen,
                disabledReason: "Frozen cut sheet is locked",
                onSelect: () => onMirrorSheet(sheet, "x"),
              },
              {
                id: `sheet-my-${sheet.index}`,
                label: "Mirror Sheet Y (Rearrange Only)",
                icon: <FlipVertical2 size={13} />,
                disabled: isFrozen,
                locked: isFrozen,
                disabledReason: "Frozen cut sheet is locked",
                onSelect: () => onMirrorSheet(sheet, "y"),
              },
            );
          }
          if (onLargestBottomLeft) {
            items.push({
              id: `sheet-lbl-${sheet.index}`,
              label: largestPlan.improved
                ? `Largest → Bottom-Left (Flip ${largestPlan.flipX && largestPlan.flipY ? "X+Y" : largestPlan.flipX ? "X" : "Y"})`
                : "Largest Already Bottom-Left",
              icon: <FlipHorizontal2 size={13} />,
              disabled: isFrozen || !largestPlan.improved,
              locked: isFrozen,
              disabledReason: isFrozen ? "Frozen cut sheet is locked" : "Largest part is already closest to bottom-left",
              onSelect: () => onLargestBottomLeft(sheet),
            });
          }
          if (onResetSheet && sheetManualCount > 0) {
            items.push({
              id: `sheet-reset-${sheet.index}`,
              label: `Reset This Sheet (${sheetManualCount})`,
              icon: <RotateCcw size={13} />,
              disabled: isFrozen,
              locked: isFrozen,
              disabledReason: "Frozen cut sheet is locked",
              onSelect: () => onResetSheet(sheet),
            });
          }
          if (onShiftSheet) {
            items.push({
              id: `sheet-shift-${sheet.index}`,
              label: "Shift +10X / +10Y mm",
              icon: <Move size={13} />,
              disabled: isFrozen || !canShiftAny,
              locked: isFrozen,
              disabledReason: isFrozen ? "Frozen cut sheet is locked" : "No safe shift room left on this sheet",
              onSelect: () => onShiftSheet(sheet),
            });
          }
          if (misorientedGrooves.length > 0 && onFixDrawerGrooves) {
            items.push({
              id: `sheet-fix-grooves-${sheet.index}`,
              label: `Fix ${misorientedGrooves.length} Drawer Groove${misorientedGrooves.length === 1 ? "" : "s"} (180°)`,
              icon: <TriangleAlert size={13} />,
              disabled: isFrozen,
              locked: isFrozen,
              disabledReason: "Frozen cut sheet is locked",
              onSelect: () => onFixDrawerGrooves(liveCanonicalSheet),
            });
          }
          if (onToggleCut) {
            items.push(
              { kind: "separator", id: `sheet-sep-cut-${sheet.index}` },
              {
                id: `sheet-cut-${sheet.index}`,
                label: isCut ? "Unmark Cut Sheet" : "Mark Sheet as Cut",
                icon: <Check size={13} />,
                danger: isFrozen && isCut,
                confirmLabel: isFrozen && isCut ? "Unmark frozen sheet?" : undefined,
                onSelect: () => onToggleCut(),
              },
            );
          }
          openContextMenu({
            x: e.clientX,
            y: e.clientY,
            header: {
              title: `Sheet #${sheet.index + 1}`,
              subtitle: `${SW}×${SH} mm · ${(sheet.util * 100).toFixed(1)}% util`,
              badge: isFrozen ? "Frozen" : isCut ? "Cut" : selected ? "DXF" : undefined,
              badgeTone: isFrozen ? "ok" : isCut ? "warn" : selected ? "info" : "default",
            },
            items,
          });
        }}
        title={selected ? "Selected for DXF — click to unmark" : "Click empty area to select this board for DXF export; drag parts to reposition"}
      >
        {/* Sheet header bar ABOVE the board border — keeps the entire sheet & rulers unobstructed */}
        <div
          className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/[0.08] pb-2.5"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onToggle}
              aria-label={selected ? `Deselect sheet ${sheet.index + 1}` : `Select sheet ${sheet.index + 1}`}
              aria-pressed={selected}
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border text-[11px] font-bold transition-colors cursor-pointer ${
                selected
                  ? "border-sky-600 bg-sky-600 dark:border-sky-400 dark:bg-sky-400 text-white dark:text-slate-950"
                  : "border-slate-400/70 dark:border-white/30 bg-white dark:bg-black/40 text-transparent hover:border-sky-500"
              }`}
            >
              ✓
            </button>
            <span className="font-display text-[12.5px] font-semibold text-ink-100 whitespace-nowrap">
              Sheet #{sheet.index + 1}
            </span>
            {sheet.groupNames && sheet.groupNames.length > 0 && (
              <span
                className="rounded-[4px] border border-indigo-500/40 bg-indigo-50 dark:bg-indigo-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800 dark:text-indigo-200 whitespace-nowrap"
                title={`Cabinet groups on this sheet: ${sheet.groupNames.join(", ")}`}
              >
                {sheet.groupNames.join(" · ")}
              </span>
            )}
            <span className="font-mono text-[10.5px] text-ink-400 tabular-nums whitespace-nowrap">
              {(sheet.util * 100).toFixed(1)}%
            </span>
            {isCut && (
              <span
                className={`rounded-[4px] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white ${
                  isFrozen ? "bg-emerald-600" : "bg-amber-600"
                }`}
              >
                {isFrozen ? "CUT ✓ (Frozen)" : "CUT (Pending Re-nest)"}
              </span>
            )}
            {sheetHasWarning && (
              <span className="rounded-[4px] border border-red-500/50 bg-red-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                {outsideCount > 0 && collidingIndices.size > 0
                  ? `${outsideCount} outside sheet — return inside before CNC export · Collision`
                  : outsideCount > 0
                    ? `${outsideCount} outside sheet — return inside before CNC export`
                    : "Collision / Margin"}
              </span>
            )}
            {!sheetHasWarning && hasTightMarginWarning && (
              <span className="rounded-[4px] border border-amber-500/60 bg-amber-500 px-2 py-0.5 text-[10px] font-semibold text-amber-950">
                Tight Margin (Can Cut)
              </span>
            )}
            {(cutParams.isAutoBit || sheet.assignedCutToolNumber != null) && (
              <span className="inline-flex items-center gap-1">
                <span
                  className={`rounded-[4px] border px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                    cutParams.bitMm === 6
                      ? "border-teal-600/50 bg-teal-50 text-teal-900 dark:border-teal-400/50 dark:bg-teal-950/80 dark:text-teal-200"
                      : "border-amber-600/45 bg-amber-50 text-amber-900 dark:border-amber-400/45 dark:bg-amber-950/75 dark:text-amber-200"
                  }`}
                  title={`${formatSheetBitReason(sheet.bitDecisionReason)} · Gap ${cutParams.gapMm.toFixed(2)}mm · Margin ${cutParams.marginMm.toFixed(2)}mm${
                    sheet.assignedCutToolNumber != null ? ` · ATC Tool T${sheet.assignedCutToolNumber}` : ""
                  }${
                    sheet.estimatedCycleSec ? ` · Est. cycle ~${Math.round(sheet.estimatedCycleSec)}s` : ""
                  }${
                    sheet.headroomX && sheet.headroomY
                      ? " · +10mm X & Y headroom"
                      : sheet.headroomX
                        ? " · +10mm X headroom"
                        : sheet.headroomY
                          ? " · +10mm Y headroom"
                          : ""
                  }`}
                >
                  {sheet.assignedCutToolNumber != null ? `T${sheet.assignedCutToolNumber} · ` : ""}
                  Ø{cutParams.bitMm}mm · G{cutParams.gapMm.toFixed(2)} · M{cutParams.marginMm.toFixed(2)}
                  {sheet.cutToolSource === "manual" ? " (manual)" : ""}
                  {sheet.estimatedCycleSec ? ` · ~${Math.round(sheet.estimatedCycleSec)}s` : ""}
                  {sheet.headroomX && sheet.headroomY ? " · +10XY" : sheet.headroomX ? " · +10X" : sheet.headroomY ? " · +10Y" : ""}
                </span>
                {onChangeSheetBit && !isFrozen && (
                  <button
                    type="button"
                    onClick={() => onChangeSheetBit(liveCanonicalSheet, cutParams.bitMm === 6 ? 4 : 6)}
                    className="rounded-[4px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#0d1626] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-ink-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] cursor-pointer"
                    title={`Switch Sheet #${sheet.index + 1} cutter to Ø${cutParams.bitMm === 6 ? 4 : 6}mm (verifies clearance & invalidates stale CNC output)`}
                  >
                    →Ø{cutParams.bitMm === 6 ? 4 : 6}
                  </button>
                )}
              </span>
            )}
            <span
              className={`rounded-[4px] border px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums ${
                actualMinEdgeX < 2.5 || actualMinEdgeY < 2.5
                  ? "border-rose-500/50 bg-rose-50 text-rose-800 dark:bg-rose-950/70 dark:text-rose-200"
                  : actualMinEdgeX >= 4.01 && actualMinEdgeY >= 4.01
                    ? "border-emerald-500/45 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200"
                    : "border-amber-500/45 bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-200"
              }`}
              title={`Actual outer margins — L ${shiftSlack.minLeft.toFixed(2)} / R ${shiftSlack.minRight.toFixed(2)} / B ${shiftSlack.minBottom.toFixed(2)} / T ${shiftSlack.minTop.toFixed(2)}mm · Extra shift room beyond ${shiftSlack.minEdge.toFixed(2)}mm safe edge: +X ${shiftSlack.slackRight.toFixed(1)} / +Y ${shiftSlack.slackTop.toFixed(1)}mm`}
            >
              Edge X {actualMinEdgeX.toFixed(1)} · Y {actualMinEdgeY.toFixed(1)}mm · Shift +{shiftSlack.slackRight.toFixed(1)}/+{shiftSlack.slackTop.toFixed(1)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {misorientedGrooves.length > 0 && !isFrozen && (
              <button
                type="button"
                onClick={() => onFixDrawerGrooves?.(liveCanonicalSheet)}
                className="flex h-7 items-center gap-1 rounded-[4px] border border-amber-500/60 bg-amber-50 dark:bg-amber-950/75 px-2 text-[10.5px] font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/70 cursor-pointer"
                title="Flip misoriented drawer sides 180° in place so grooves face visual top or right"
              >
                <TriangleAlert size={11} />
                <span>Fix {misorientedGrooves.length} groove{misorientedGrooves.length === 1 ? "" : "s"} (180°)</span>
              </button>
            )}
            {(hasOutsideParts || sheetHasWarning) && onPullSheetInside && !isFrozen && (
              <button
                type="button"
                onClick={() => onPullSheetInside(sheet)}
                className="flex h-7 items-center gap-1 rounded-[4px] border border-amber-500/70 bg-amber-500/15 px-2 text-[10.5px] font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                title={`Pull outside parts inside the border margin and separate tight parts to at least ${(cutParams.bitMm + 0.01).toFixed(2)}mm gap (no re-nest)`}
              >
                <Move size={11} />
                <span>{hasOutsideParts ? "Pull Inside & Space" : "Auto-Space"}</span>
              </button>
            )}
            {qarnawiClampActive && onUpdateManualClampHoles && (
              <>
                <button
                  type="button"
                  onClick={toggleEditHoles}
                  className={`flex h-7 items-center gap-1 rounded-[4px] border px-2 text-[10.5px] font-semibold cursor-pointer ${
                    effectiveEditHoles
                      ? "border-sky-500 bg-sky-500/20 text-sky-900 dark:text-sky-100"
                      : "border-stone-200 dark:border-white/[0.1] bg-white/80 dark:bg-ink-900/60 text-ink-300 hover:border-sky-400"
                  }`}
                  title="Lock all parts on this sheet while adding, dragging, or deleting clamp holes"
                >
                  <Lock size={10} />
                  <span>{effectiveEditHoles ? "Holes Mode (Locked)" : "Edit Holes"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !clampAddMode;
                    setClampAddMode(next);
                    if (next) ensureEditHolesOn();
                  }}
                  className={`flex h-7 items-center gap-1 rounded-[4px] border px-2 text-[10.5px] font-semibold cursor-pointer ${
                    clampAddMode
                      ? "border-amber-500 bg-amber-500/25 text-amber-900 dark:text-amber-100"
                      : "border-stone-200 dark:border-white/[0.1] bg-white/80 dark:bg-ink-900/60 text-ink-300 hover:border-amber-400"
                  }`}
                  title="Click on the sheet to place a manual T2 Ø4mm clamp hole (locks parts, drag to move, right-click to delete)"
                >
                  <span>{clampAddMode ? "Click Sheet…" : "+ Clamp Hole"}</span>
                </button>
                {hasManualClampOverride && (
                  <button
                    type="button"
                    onClick={() => {
                      setClampAddMode(false);
                      onUpdateManualClampHoles(clampKey, null);
                    }}
                    className="flex h-7 items-center gap-1 rounded-[4px] border border-stone-200 dark:border-white/[0.1] bg-white/80 dark:bg-ink-900/60 px-2 text-[10.5px] font-semibold text-ink-300 hover:border-amber-400 cursor-pointer"
                    title={S.qarnawiBottomClampHolesEnabled ? "Reset clamp holes back to automatic placement" : "Clear manual clamp holes from this sheet"}
                  >
                    <span>Reset Clamps</span>
                  </button>
                )}
              </>
            )}
            {onMirrorSheet && !isFrozen && (
              <>
                <button
                  type="button"
                  onClick={() => onMirrorSheet(sheet, "x")}
                  onMouseEnter={() => setMirrorPreviewAxis({ scope: "sheet", axis: "x" })}
                  onMouseLeave={() => setMirrorPreviewAxis(null)}
                  onFocus={() => setMirrorPreviewAxis({ scope: "sheet", axis: "x" })}
                  onBlur={() => setMirrorPreviewAxis(null)}
                  className="flex h-7 items-center gap-1 rounded-[4px] border border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-white/[0.05] px-2 text-[10.5px] font-medium text-slate-700 dark:text-ink-200 hover:border-sky-500 dark:hover:border-sky-400 hover:text-sky-700 dark:hover:text-sky-200 cursor-pointer"
                  aria-label={`Rearrange sheet ${sheet.index + 1} horizontally without mirroring parts`}
                  title={`Rearrange parts on Sheet #${sheet.index + 1} horizontally (left ↔ right) without mirroring part geometry`}
                >
                  <FlipHorizontal2 size={12} />
                  <span>Mirror X</span>
                </button>
                <button
                  type="button"
                  onClick={() => onMirrorSheet(sheet, "y")}
                  onMouseEnter={() => setMirrorPreviewAxis({ scope: "sheet", axis: "y" })}
                  onMouseLeave={() => setMirrorPreviewAxis(null)}
                  onFocus={() => setMirrorPreviewAxis({ scope: "sheet", axis: "y" })}
                  onBlur={() => setMirrorPreviewAxis(null)}
                  className="flex h-7 items-center gap-1 rounded-[4px] border border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-white/[0.05] px-2 text-[10.5px] font-medium text-slate-700 dark:text-ink-200 hover:border-sky-500 dark:hover:border-sky-400 hover:text-sky-700 dark:hover:text-sky-200 cursor-pointer"
                  aria-label={`Rearrange sheet ${sheet.index + 1} vertically without mirroring parts`}
                  title={`Rearrange parts on Sheet #${sheet.index + 1} vertically (top ↔ bottom) without mirroring part geometry`}
                >
                  <FlipVertical2 size={12} />
                  <span>Mirror Y</span>
                </button>
                {onLargestBottomLeft && (
                  <button
                    type="button"
                    disabled={!largestPlan.improved}
                    onClick={() => onLargestBottomLeft(sheet)}
                    onMouseEnter={() => {
                      if (largestPlan.improved) setMirrorPreviewAxis({ scope: "sheet", axis: largestPlan.flipX ? "x" : "y" });
                    }}
                    onMouseLeave={() => setMirrorPreviewAxis(null)}
                    className={`flex h-7 items-center gap-1 rounded-[4px] border px-2 text-[10.5px] font-medium transition-colors ${
                      largestPlan.improved
                        ? "border-sky-500/45 bg-sky-50 text-sky-800 dark:border-sky-400/40 dark:bg-sky-950/60 dark:text-sky-200 hover:border-sky-500 cursor-pointer"
                        : "border-emerald-500/35 bg-emerald-50/70 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-950/40 dark:text-emerald-300 opacity-80 cursor-default"
                    }`}
                    title={
                      largestPlan.improved
                        ? `Mirror sheet ${largestPlan.flipX && largestPlan.flipY ? "X+Y" : largestPlan.flipX ? "X" : "Y"} (positions only — keeps parts un-mirrored) so ${largestPlan.targetPart?.part.name ?? "largest part"} moves closer to bottom-left`
                        : `${largestPlan.targetPart?.part.name ?? "Largest part"} is already closest to bottom-left`
                    }
                  >
                    {largestPlan.improved ? <span>Largest → BL</span> : <><Check size={11} /><span>Largest BL</span></>}
                  </button>
                )}
              </>
            )}
            {onResetSheet && !isFrozen && sheetManualCount > 0 && (
              <button
                type="button"
                onClick={() => onResetSheet(sheet)}
                className="flex h-7 items-center gap-1 rounded-[4px] border border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-white/[0.05] px-2 text-[10.5px] font-medium text-slate-700 dark:text-ink-200 hover:border-rose-500 hover:text-rose-700 dark:hover:text-rose-300 cursor-pointer"
                aria-label={`Reset manual edits on sheet ${sheet.index + 1}`}
                title={`Reset ${sheetManualCount} manual edit${sheetManualCount === 1 ? "" : "s"} on Sheet #${sheet.index + 1} only`}
              >
                <RotateCcw size={11} />
                <span className="tabular-nums">Reset ({sheetManualCount})</span>
              </button>
            )}
            {onShiftSheet && !isFrozen && (
              <button
                type="button"
                disabled={!canShiftAny}
                onClick={() => onShiftSheet(sheet)}
                className="flex h-7 items-center gap-1 rounded-[4px] border border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-white/[0.05] px-2 text-[10.5px] font-medium text-slate-700 dark:text-ink-200 hover:border-sky-500 dark:hover:border-sky-400 hover:text-sky-700 dark:hover:text-sky-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                aria-label={`Shift sheet ${sheet.index + 1} by +10mm X and +10mm Y`}
                title={`Safely shift all parts on Sheet #${sheet.index + 1} by up to +${NEST_SHIFT_HEADROOM_MM}mm in X & Y (clamped to ${shiftSlack.minEdge}mm min edge)`}
              >
                <Move size={12} />
                <span>Shift +10X/+10Y</span>
              </button>
            )}
            {isFrozen && (
              <span
                className="flex h-7 items-center gap-1 rounded-[4px] border border-emerald-500/45 bg-emerald-50 dark:bg-emerald-950/75 px-2 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300"
                title="Frozen cut board — drag, swap, nudge, shift, and delete are locked"
              >
                <Lock size={11} />
                <span>Locked</span>
              </span>
            )}
            {onToggleCut && (
              <button
                type="button"
                onClick={() => onToggleCut()}
                className={`flex h-7 items-center gap-1 rounded-[4px] border px-2 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                  isCut
                    ? isFrozen
                      ? "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700"
                      : "border-amber-600 bg-amber-600 text-white hover:bg-amber-700"
                    : "border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-white/[0.05] text-slate-700 dark:text-ink-200 hover:border-emerald-600 hover:text-emerald-700 dark:hover:text-emerald-300"
                }`}
                title={
                  isCut
                    ? "Unmark this sheet as cut (click Re-nest Uncut Parts to apply)"
                    : "Mark this sheet as cut (pick all cut boards, then click Re-nest Uncut Parts)"
                }
              >
                <Check size={12} />
                <span>{isCut ? "Cut ✓" : "Mark Cut"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="flex h-7 w-7 items-center justify-center rounded-[4px] border border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-white/[0.05] text-slate-700 dark:text-ink-200 hover:border-sky-500 dark:hover:border-sky-400 hover:text-sky-700 dark:hover:text-sky-200 cursor-pointer"
              aria-label={`Magnify sheet ${sheet.index + 1}`}
              title="Magnify sheet"
            >
              <Maximize2 size={13} />
            </button>
          </div>
        </div>
        {hasTightMarginWarning && (
          <div
            role="status"
            onClick={(event) => event.stopPropagation()}
            className="mb-2.5 flex items-start gap-2 rounded-[5px] border border-amber-500/55 bg-amber-50/95 dark:bg-amber-950/45 px-2.5 py-2 text-[11px] leading-snug text-amber-950 dark:text-amber-100"
          >
            <TriangleAlert size={14} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0 space-y-0.5">
              <div className="font-semibold">
                {sheet.zeroMarginBackPair
                  ? sheet.recommendedCutBitMm === 3
                    ? "T1 · Ø3mm · 3mm gap · 0.5mm X/Y margin — full outer contour cut; verify clamps before cutting"
                    : "Back/veneer paired with 0mm outer edge margin & 4mm gap (Ø4mm bit) — verify clamps before cutting"
                  : sheet.minSheetMarginFallback && !sheet.tightMarginBack
                    ? "Edge margin relaxed to ≥2.5mm to keep minimum sheet count"
                    : "Margin is smaller than configured — safe to cut as 1 piece (exempt oversized back / ≥2.5mm min)"}
              </div>
              {tightMarginWarnings.map((w) => (
                <div key={w.partIndex} className="font-mono text-[10.5px] tabular-nums text-amber-900 dark:text-amber-200/95">
                  {w.message}
                </div>
              ))}
            </div>
          </div>
        )}
        {/* Inline on-sheet quick transform toolbar for selected group or single part */}
        {!isFrozen && sheetGroupKeysList.length > 1 && (
          <div
            className="mb-2.5 flex flex-wrap items-center gap-1 rounded-[5px] border border-sky-500/35 bg-sky-50/90 dark:bg-sky-950/35 px-2.5 py-1.5 text-[10.5px]"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="mr-1 font-semibold text-sky-900 dark:text-sky-200 whitespace-nowrap">
              {sheetGroupKeysList.length} selected
            </span>
            {onMirrorGroupParts && (
              <>
                <button
                  type="button"
                  onClick={() => onMirrorGroupParts(sheet, sheetGroupKeysSet, "x", false)}
                  onMouseEnter={() => setMirrorPreviewAxis({ scope: "group", axis: "x" })}
                  onMouseLeave={() => setMirrorPreviewAxis(null)}
                  className="flex h-6 items-center gap-1 rounded-[3px] border border-sky-500/30 bg-white/80 dark:bg-white/[0.06] px-1.5 font-medium text-ink-200 hover:border-sky-500 cursor-pointer"
                  title="Mirror group positions horizontally (M)"
                >
                  <FlipHorizontal2 size={11} /> Mirror X
                </button>
                <button
                  type="button"
                  onClick={() => onMirrorGroupParts(sheet, sheetGroupKeysSet, "y", false)}
                  onMouseEnter={() => setMirrorPreviewAxis({ scope: "group", axis: "y" })}
                  onMouseLeave={() => setMirrorPreviewAxis(null)}
                  className="flex h-6 items-center gap-1 rounded-[3px] border border-sky-500/30 bg-white/80 dark:bg-white/[0.06] px-1.5 font-medium text-ink-200 hover:border-sky-500 cursor-pointer"
                  title="Mirror group positions vertically (Shift+M)"
                >
                  <FlipVertical2 size={11} /> Mirror Y
                </button>
                <button
                  type="button"
                  onClick={() => onMirrorGroupParts(sheet, sheetGroupKeysSet, "x", true)}
                  onMouseEnter={() => setMirrorPreviewAxis({ scope: "group", axis: "x" })}
                  onMouseLeave={() => setMirrorPreviewAxis(null)}
                  className="flex h-6 items-center gap-1 rounded-[3px] border border-sky-500/30 bg-white/80 dark:bg-white/[0.06] px-1.5 font-medium text-ink-200 hover:border-sky-500 cursor-pointer"
                  title="Flip group positions + part geometry X (F)"
                >
                  <FlipHorizontal2 size={11} /> Flip MX
                </button>
                <button
                  type="button"
                  onClick={() => onMirrorGroupParts(sheet, sheetGroupKeysSet, "y", true)}
                  onMouseEnter={() => setMirrorPreviewAxis({ scope: "group", axis: "y" })}
                  onMouseLeave={() => setMirrorPreviewAxis(null)}
                  className="flex h-6 items-center gap-1 rounded-[3px] border border-sky-500/30 bg-white/80 dark:bg-white/[0.06] px-1.5 font-medium text-ink-200 hover:border-sky-500 cursor-pointer"
                  title="Flip group positions + part geometry Y (Shift+F)"
                >
                  <FlipVertical2 size={11} /> Flip MY
                </button>
              </>
            )}
            {onRotateGroupParts && (
              <button
                type="button"
                onClick={() => onRotateGroupParts(sheet, sheetGroupKeysSet)}
                className="flex h-6 items-center gap-1 rounded-[3px] border border-sky-500/30 bg-white/80 dark:bg-white/[0.06] px-1.5 font-medium text-ink-200 hover:border-sky-500 cursor-pointer"
                title="Rotate group 90° CW (R)"
              >
                <RotateCw size={11} /> 90°
              </button>
            )}
            {onAlignGroupParts && (
              <div className="inline-flex items-center gap-0.5 border-l border-sky-500/25 pl-1">
                {(["left", "right", "top", "bottom"] as const).map((edge) => (
                  <button
                    key={edge}
                    type="button"
                    onClick={() => onAlignGroupParts(sheet, sheetGroupKeysSet, edge)}
                    className="flex h-6 w-6 items-center justify-center rounded-[3px] border border-sky-500/25 bg-white/75 dark:bg-white/[0.05] text-ink-200 hover:border-sky-500 cursor-pointer"
                    title={`Align group ${edge}`}
                    aria-label={`Align group ${edge}`}
                  >
                    {edge === "left" ? <ArrowLeft size={10} /> : edge === "right" ? <ArrowRight size={10} /> : edge === "top" ? <ArrowUp size={10} /> : <ArrowDown size={10} />}
                  </button>
                ))}
              </div>
            )}
            {onResetGroupParts && (
              <button
                type="button"
                onClick={() => onResetGroupParts(sheet, sheetGroupKeysSet)}
                className="flex h-6 items-center gap-1 rounded-[3px] border border-slate-300 dark:border-white/15 bg-white/75 dark:bg-white/[0.05] px-1.5 font-medium text-ink-200 hover:border-rose-500 cursor-pointer"
                title="Reset selected parts to nested positions"
              >
                <RotateCcw size={10} /> Reset
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectPlacedPart(null)}
              className="ml-auto flex h-6 items-center gap-0.5 rounded-[3px] px-1.5 text-ink-400 hover:text-ink-100 cursor-pointer"
              title="Clear selection (Esc)"
            >
              <X size={11} />
            </button>
          </div>
        )}
        {!isFrozen && !clampLockedParts && sheetGroupKeysList.length <= 1 && selectedPartOnSheet && selectedPartOnSheet.instanceKey && onMovePlacedPart && (() => {
          const p = selectedPartOnSheet;
          const ikey = p.instanceKey!;
          const curDeg = effectiveRotDeg(p);
          const partMoved = Boolean(manualKeys?.has(ikey));
          return (
            <div
              className="mb-2.5 flex flex-wrap items-center gap-1 rounded-[5px] border border-sky-500/35 bg-sky-50/85 dark:bg-sky-950/30 px-2.5 py-1.5 text-[10.5px]"
              onClick={(event) => event.stopPropagation()}
            >
              <span className="mr-1 max-w-[140px] truncate font-semibold text-sky-900 dark:text-sky-200" title={p.part.name}>
                {p.part.name.replace(/ \(row.*\)/, "")}
              </span>
              <button
                type="button"
                onClick={() => {
                  onMovePlacedPart(ikey, sheet.index, p.x, p.y, p.rotated, { rotDeg: curDeg, mirrorX: !p.mirrorX, mirrorY: p.mirrorY });
                }}
                onMouseEnter={() => setMirrorPreviewAxis({ scope: "part", axis: "x" })}
                onMouseLeave={() => setMirrorPreviewAxis(null)}
                className={`flex h-6 items-center gap-1 rounded-[3px] border px-1.5 font-medium cursor-pointer ${p.mirrorX ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200" : "border-sky-500/30 bg-white/80 dark:bg-white/[0.06] text-ink-200 hover:border-sky-500"}`}
                title="Mirror part horizontally X (M or F)"
              >
                <FlipHorizontal2 size={11} /> MX
              </button>
              <button
                type="button"
                onClick={() => {
                  onMovePlacedPart(ikey, sheet.index, p.x, p.y, p.rotated, { rotDeg: curDeg, mirrorX: p.mirrorX, mirrorY: !p.mirrorY });
                }}
                onMouseEnter={() => setMirrorPreviewAxis({ scope: "part", axis: "y" })}
                onMouseLeave={() => setMirrorPreviewAxis(null)}
                className={`flex h-6 items-center gap-1 rounded-[3px] border px-1.5 font-medium cursor-pointer ${p.mirrorY ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200" : "border-sky-500/30 bg-white/80 dark:bg-white/[0.06] text-ink-200 hover:border-sky-500"}`}
                title="Mirror part vertically Y (Shift+M or Shift+F)"
              >
                <FlipVertical2 size={11} /> MY
              </button>
              <button
                type="button"
                disabled={Boolean(p.part.grain)}
                onClick={() => {
                  const nextDeg = ((curDeg + 90) % 360) as RotDeg;
                  onMovePlacedPart(ikey, sheet.index, p.x, p.y, nextDeg === 90 || nextDeg === 270, { rotDeg: nextDeg, mirrorX: p.mirrorX, mirrorY: p.mirrorY });
                }}
                className="flex h-6 items-center gap-1 rounded-[3px] border border-sky-500/30 bg-white/80 dark:bg-white/[0.06] px-1.5 font-medium text-ink-200 hover:border-sky-500 disabled:opacity-40 cursor-pointer"
                title={p.part.grain ? "Grain-locked part cannot rotate" : "Rotate 90° CW (R)"}
              >
                <RotateCw size={11} /> 90°
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextDeg = ((curDeg + 180) % 360) as RotDeg;
                  onMovePlacedPart(ikey, sheet.index, p.x, p.y, nextDeg === 90 || nextDeg === 270, { rotDeg: nextDeg, mirrorX: p.mirrorX, mirrorY: p.mirrorY });
                }}
                className="flex h-6 items-center gap-1 rounded-[3px] border border-sky-500/30 bg-white/80 dark:bg-white/[0.06] px-1.5 font-medium text-ink-200 hover:border-sky-500 cursor-pointer"
                title="Flip 180° in place"
              >
                180°
              </button>
              {onArmSwap && (
                <button
                  type="button"
                  onClick={() => onArmSwap(swapArmedKey === ikey ? null : ikey)}
                  className={`flex h-6 items-center gap-1 rounded-[3px] border px-1.5 font-medium cursor-pointer ${swapArmedKey === ikey ? "border-amber-500 bg-amber-500/20 text-amber-800 dark:text-amber-200" : "border-sky-500/30 bg-white/80 dark:bg-white/[0.06] text-ink-200 hover:border-sky-500"}`}
                  title="Swap position with another part"
                >
                  <ArrowLeftRight size={10} /> {swapArmedKey === ikey ? "Cancel" : "Swap"}
                </button>
              )}
              {onMovePartToSheet && groupSheetOptions && groupSheetOptions.length > 1 && (
                <select
                  aria-label="Move part to another sheet"
                  title="Move this part to another sheet in the same material group"
                  className="h-6 rounded-[3px] border border-sky-500/30 bg-white/80 dark:bg-white/[0.06] px-1 text-[10px] font-medium text-ink-200 hover:border-sky-500 cursor-pointer"
                  value=""
                  onChange={(e) => {
                    const idx = Number(e.target.value);
                    if (Number.isInteger(idx)) onMovePartToSheet(ikey, idx);
                  }}
                >
                  <option value="">Move to…</option>
                  {groupSheetOptions
                    .filter((opt) => opt.index !== sheet.index)
                    .map((opt) => (
                      <option key={opt.index} value={opt.index} disabled={opt.frozen}>
                        Sht #{opt.index + 1} ({opt.partCount}{opt.frozen ? " 🔒" : ""})
                      </option>
                    ))}
                </select>
              )}
              {partMoved && onResetPlacedPart && (
                <button
                  type="button"
                  onClick={() => onResetPlacedPart(ikey)}
                  className="flex h-6 items-center gap-1 rounded-[3px] border border-slate-300 dark:border-white/15 bg-white/75 dark:bg-white/[0.05] px-1.5 font-medium text-ink-200 hover:border-rose-500 cursor-pointer"
                  title="Reset part to nested position"
                >
                  <RotateCcw size={10} /> Reset
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelectPlacedPart(null)}
                className="ml-auto flex h-6 items-center gap-0.5 rounded-[3px] px-1.5 text-ink-400 hover:text-ink-100 cursor-pointer"
                title="Clear selection (Esc)"
              >
                <X size={11} />
              </button>
            </div>
          );
        })()}
        <div className={`${dragPreview ? "overflow-visible relative z-20" : "overflow-hidden"} rounded-[4px] border border-slate-200/70 dark:border-white/[0.06]`}>
        <svg
          ref={sheetSvgRef}
          viewBox={`${minVx} ${minVy} ${vw} ${vh}`}
          width={vw}
          height={vh}
          className={`block h-auto w-full touch-none ${clampAddMode ? "cursor-crosshair" : ""} ${dragPreview ? "overflow-visible" : ""}`}
          fontFamily="JetBrains Mono, monospace"
          data-nesting-sheet-key={sheetKey}
          onClick={handleAddClampHoleAtEvent}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerLeave={() => {
            if (clampHoverPreview) setClampHoverPreview(null);
          }}
          onPointerCancel={() => {
            cancelPendingDragRaf();
            dragStateRef.current = null;
            marqueeRef.current = null;
            marqueeBoxRef.current = null;
            setMarqueeBox(null);
            setDragPreview(null);
          }}
        >
          {sheetSvgBody}
        </svg>
        </div>
        {(() => {
          const usableArea = Math.max(1, useW * useH);
          let realArea = 0;
          let spareArea = 0;
          for (const pp of liveCanonicalSheet.placed) {
            const area = pp.w * pp.h;
            if (isSpareToeKickPart(pp.part)) spareArea += area;
            else realArea += area;
          }
          const realPct = Math.min(100, (realArea / usableArea) * 100);
          const sparePct = Math.min(Math.max(0, 100 - realPct), (spareArea / usableArea) * 100);
          const wastePct = Math.max(0, 100 - realPct - sparePct);
          return (
            <div className="mt-2.5 flex items-center gap-2 text-[10.5px] tabular-nums text-ink-400">
              <div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10" aria-label={`Sheet ${sheet.index + 1} yield breakdown`}>
                <div className="h-full bg-emerald-500 dark:bg-emerald-400" style={{ width: `${realPct.toFixed(2)}%` }} />
                {sparePct > 0.05 && (
                  <div className="h-full bg-amber-500 dark:bg-amber-400" style={{ width: `${sparePct.toFixed(2)}%` }} />
                )}
                <div className="h-full bg-rose-400/70 dark:bg-rose-500/50" style={{ width: `${wastePct.toFixed(2)}%` }} />
              </div>
              <span className="shrink-0 text-emerald-700 dark:text-emerald-300">Parts {realPct.toFixed(1)}%</span>
              {sparePct > 0.05 && (
                <span className="shrink-0 text-amber-700 dark:text-amber-300">Spares {sparePct.toFixed(1)}%</span>
              )}
              <span className="shrink-0 text-rose-700 dark:text-rose-300">Waste {wastePct.toFixed(1)}%</span>
            </div>
          );
        })()}
      </div>
      {zoomOpen && createPortal(
        <div
          data-esc-layer="lightbox"
          className="fixed inset-0 z-[100] flex flex-col bg-slate-900/80 dark:bg-[#060a11]/95 p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Interactive magnified sheet ${sheet.index + 1}`}
        >
          {/* Top toolbar: sheet identity, full-sheet actions, reset choices, fit/zoom controls */}
          <div className="mb-2 shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0a0f18] px-3 py-2 shadow-lg dark:shadow-none">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {globalSheetPos && onNavigateZoomSheet && globalSheetPos.total > 1 && (
                <div className="inline-flex items-center gap-0.5 rounded-[4px] border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/[0.04] p-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigateZoomSheet(-1)}
                    disabled={globalSheetPos.index <= 0}
                    className="flex h-6 w-6 items-center justify-center rounded-[3px] text-ink-200 hover:bg-white dark:hover:bg-white/[0.08] disabled:opacity-35 cursor-pointer disabled:cursor-default"
                    aria-label="Previous sheet"
                    title="Previous sheet (Left Arrow)"
                  >
                    <ArrowLeft size={13} />
                  </button>
                  <span className="px-1.5 font-mono text-[10.5px] font-semibold tabular-nums text-ink-200 whitespace-nowrap">
                    {globalSheetPos.index + 1} / {globalSheetPos.total}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigateZoomSheet(1)}
                    disabled={globalSheetPos.index >= globalSheetPos.total - 1}
                    className="flex h-6 w-6 items-center justify-center rounded-[3px] text-ink-200 hover:bg-white dark:hover:bg-white/[0.08] disabled:opacity-35 cursor-pointer disabled:cursor-default"
                    aria-label="Next sheet"
                    title="Next sheet (Right Arrow)"
                  >
                    <ArrowRight size={13} />
                  </button>
                </div>
              )}
              <span className="text-[13px] font-semibold text-ink-100 whitespace-nowrap">
                {sheet.isOffcut ? `Offcut #${sheet.index + 1}` : `Sheet ${sheet.index + 1}`} ·{" "}
                <span className="font-mono tabular-nums">{SW} × {SH} mm</span>
              </span>
              <span className="text-[11px] font-mono tabular-nums text-ink-400 whitespace-nowrap">
                {(liveCanonicalSheet.util * 100).toFixed(1)}% · {liveCanonicalSheet.placed.length} parts
                {sheetManualCount > 0 ? ` · ${sheetManualCount} manual` : ""}
                {qarnawiClampActive ? ` · ${qarnawiClampHoles.length} clamp${qarnawiClampHoles.length === 1 ? "" : "s"}` : ""}
              </span>
              {isFrozen && (
                <span className="inline-flex items-center gap-1 rounded-[4px] border border-emerald-500/45 bg-emerald-50 dark:bg-emerald-950/75 px-1.5 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <Lock size={11} /> Locked
                </span>
              )}
              {clampLockedParts && (
                <span className="inline-flex items-center gap-1 rounded-[4px] border border-sky-500/45 bg-sky-50 dark:bg-sky-950/70 px-1.5 py-0.5 text-[10.5px] font-semibold text-sky-700 dark:text-sky-200">
                  <Lock size={11} /> Parts Locked — Editing Holes
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {qarnawiClampActive && onUpdateManualClampHoles && (
                <>
                  <Btn
                    size="sm"
                    variant={effectiveEditHoles ? "ok" : "default"}
                    onClick={toggleEditHoles}
                    title="Lock all parts on this sheet so you can safely add, move, or delete clamp holes"
                  >
                    <Lock size={11} /> {effectiveEditHoles ? "Edit Holes ON" : "Edit Holes"}
                  </Btn>
                  <Btn
                    size="sm"
                    variant={clampAddMode ? "warn" : "default"}
                    onClick={() => {
                      const next = !clampAddMode;
                      setClampAddMode(next);
                      if (next) ensureEditHolesOn();
                    }}
                    title="Click anywhere on the sheet to place a clamp hole (right-click hole to delete, drag to move)"
                  >
                    <Plus size={11} /> {clampAddMode ? "Click Sheet…" : "Add Hole"}
                  </Btn>
                  {hasManualClampOverride && (
                    <Btn
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setClampAddMode(false);
                        onUpdateManualClampHoles(clampKey, null);
                      }}
                      title={S.qarnawiBottomClampHolesEnabled ? "Restore automatic clamp holes" : "Clear manual clamp holes"}
                    >
                      <RotateCcw size={11} /> Reset Clamps
                    </Btn>
                  )}
                  <span className="mx-0.5 h-5 w-px bg-slate-200 dark:bg-white/[0.12]" />
                </>
              )}
              {misorientedGrooves.length > 0 && !isFrozen && onFixDrawerGrooves && (
                <Btn size="sm" variant="warn" onClick={() => onFixDrawerGrooves(liveCanonicalSheet)}>
                  <TriangleAlert size={11} /> Fix {misorientedGrooves.length} Groove{misorientedGrooves.length === 1 ? "" : "s"}
                </Btn>
              )}
              {(hasOutsideParts || sheetHasWarning) && onPullSheetInside && !isFrozen && (
                <Btn
                  size="sm"
                  variant="warn"
                  onClick={() => onPullSheetInside(sheet)}
                  title={`Pull outside parts inside the border margin and separate tight parts to at least ${(cutParams.bitMm + 0.01).toFixed(2)}mm gap (no re-nest)`}
                >
                  <Move size={12} /> {hasOutsideParts ? "Pull Inside & Space" : "Auto-Space"}
                </Btn>
              )}
              {onMirrorSheet && !isFrozen && (
                <>
                  <Btn
                    size="sm"
                    onClick={() => onMirrorSheet(sheet, "x")}
                    title="Rearrange all parts left ↔ right without mirroring part geometry"
                  >
                    <FlipHorizontal2 size={12} /> Mirror X
                  </Btn>
                  <Btn
                    size="sm"
                    onClick={() => onMirrorSheet(sheet, "y")}
                    title="Rearrange all parts top ↔ bottom without mirroring part geometry"
                  >
                    <FlipVertical2 size={12} /> Mirror Y
                  </Btn>
                  {onLargestBottomLeft && (
                    <Btn
                      size="sm"
                      variant={largestPlan.improved ? "ghost" : "ok"}
                      disabled={!largestPlan.improved}
                      onClick={() => onLargestBottomLeft(sheet)}
                      title={
                        largestPlan.improved
                          ? `Mirror sheet ${largestPlan.flipX && largestPlan.flipY ? "X+Y" : largestPlan.flipX ? "X" : "Y"} (positions only — keeps parts un-mirrored) to move ${largestPlan.targetPart?.part.name ?? "largest part"} bottom-left`
                          : "Largest part is already closest to bottom-left"
                      }
                    >
                      {largestPlan.improved ? "Largest → BL" : <><Check size={11} /> Largest BL</>}
                    </Btn>
                  )}
                </>
              )}
              {onShiftSheet && !isFrozen && (
                <Btn
                  size="sm"
                  disabled={!canShiftAny}
                  onClick={() => onShiftSheet(sheet)}
                  title={`Shift sheet safely by up to +${NEST_SHIFT_HEADROOM_MM}mm X/Y`}
                >
                  <Move size={12} /> Shift
                </Btn>
              )}
              {onToggleSnap && !isFrozen && (
                <Btn size="sm" variant={snapEnabled ? "ok" : "ghost"} onClick={onToggleSnap}>
                  <Magnet size={11} /> {snapEnabled ? "Snap ON" : "Snap OFF"}
                </Btn>
              )}
              {onToggleFreeDrag && !isFrozen && (
                <Btn
                  size="sm"
                  variant={freeDragEnabled ? "ok" : "ghost"}
                  onClick={onToggleFreeDrag}
                  title="Free Drag ON: drag parts outside the sheet and rearrange freely"
                >
                  <Move size={11} /> {freeDragEnabled ? "Free Drag ON" : "Free Drag OFF"}
                </Btn>
              )}
              {onToggleAutoPush && !isFrozen && (
                <Btn
                  size="sm"
                  variant={autoPushEnabled ? "ok" : "ghost"}
                  disabled={freeDragEnabled}
                  onClick={onToggleAutoPush}
                  title={freeDragEnabled ? "Turn off Free Drag to use Auto Push" : "Slide unlocked neighbor parts aside automatically while keeping cut-bit spacing"}
                >
                  <Move size={11} /> {autoPushEnabled ? "Auto Push ON" : "Auto Push OFF"}
                </Btn>
              )}
              {onUndoManual && (
                <Btn size="sm" variant="ghost" disabled={!canUndoManual} onClick={onUndoManual} title="Undo (Ctrl+Z)">
                  <Undo2 size={12} />
                </Btn>
              )}
              {onRedoManual && (
                <Btn size="sm" variant="ghost" disabled={!canRedoManual} onClick={onRedoManual} title="Redo (Ctrl+Y)">
                  <Redo2 size={12} />
                </Btn>
              )}
              {onResetSheet && !isFrozen && (
                <Btn
                  size="sm"
                  disabled={sheetManualCount === 0}
                  onClick={() => onResetSheet(sheet)}
                  title="Reset manual edits on this sheet only (keeps all other sheets untouched)"
                >
                  <RotateCcw size={11} /> Reset This Sheet{sheetManualCount > 0 ? ` (${sheetManualCount})` : ""}
                </Btn>
              )}
              {onResetAllManual && totalMovedManualCount > 0 && (
                confirmZoomResetAll ? (
                  <div className="inline-flex items-center gap-1">
                    <Btn size="sm" variant="danger" onClick={() => { setConfirmZoomResetAll(false); onResetAllManual(); }}>
                      Confirm All ({totalMovedManualCount})
                    </Btn>
                    <Btn size="sm" variant="ghost" onClick={() => setConfirmZoomResetAll(false)}>
                      Cancel
                    </Btn>
                  </div>
                ) : (
                  <Btn
                    size="sm"
                    variant="danger"
                    onClick={() => setConfirmZoomResetAll(true)}
                    title="Reset manual edits across ALL sheets"
                  >
                    <RotateCcw size={11} /> Reset All ({totalMovedManualCount})
                  </Btn>
                )
              )}

              <span className="mx-0.5 h-5 w-px bg-slate-200 dark:bg-white/[0.12]" />

              <button
                type="button"
                onClick={() => setZoom((v) => Math.max(0.5, Math.round((v - 0.25) * 100) / 100))}
                disabled={zoom <= 0.5}
                className="rounded border border-slate-300 dark:border-white/15 p-1.5 text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-40 cursor-pointer"
                aria-label="Zoom out"
              >
                <ZoomOut size={14} />
              </button>
              <span className="min-w-[44px] text-center font-mono tabular-nums text-[11px] text-ink-300">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((v) => Math.min(4, Math.round((v + 0.25) * 100) / 100))}
                disabled={zoom >= 4}
                className="rounded border border-slate-300 dark:border-white/15 p-1.5 text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-40 cursor-pointer"
                aria-label="Zoom in"
              >
                <ZoomIn size={14} />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className={`rounded border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                  Math.abs(zoom - 1) < 0.01
                    ? "border-sky-500 bg-sky-50 text-sky-800 dark:border-sky-400/50 dark:bg-sky-400/15 dark:text-sky-200"
                    : "border-slate-300 dark:border-white/15 text-ink-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                }`}
              >
                Fit
              </button>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                className="rounded border border-slate-300 dark:border-white/15 p-1.5 text-ink-200 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                aria-label="Close magnified sheet"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Selected-part action bar inside the enlarged sheet modal */}
          {!clampLockedParts && selectedPartOnSheet && (() => {
            const p = selectedPartOnSheet;
            const ikey = p.instanceKey!;
            const curDeg = effectiveRotDeg(p);
            const canRotate = !isFrozen && !p.part.grain && Boolean(onMovePlacedPart);
            const isMoved = Boolean(manualKeys?.has(ikey));
            const moveBy = (dx: number, dy: number) => {
              if (!onMovePlacedPart || isFrozen) return;
              onMovePlacedPart(ikey, sheet.index, p.x + dx, p.y + dy, p.rotated, {
                rotDeg: curDeg,
                mirrorX: p.mirrorX,
                mirrorY: p.mirrorY,
              });
            };
            return (
              <div className="mb-2 shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-500/35 bg-sky-50/95 dark:bg-[#0d1929] px-3 py-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-2 text-ink-200 min-w-0">
                  <span className="font-semibold text-ink-100 truncate max-w-[260px]">{p.part.name}</span>
                  <span className="font-mono tabular-nums text-[10.5px] text-ink-400">
                    {p.part.w}×{p.part.h}mm · X {Math.round(p.x)} · Y {Math.round(p.y)}
                    {curDeg !== 0 ? ` · ${curDeg}°` : ""}
                    {p.mirrorX ? " · MX" : ""}
                    {p.mirrorY ? " · MY" : ""}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {onToggleNudgeStep && (
                    <Btn size="sm" onClick={onToggleNudgeStep} title="Toggle nudge step (1mm / 10mm)">
                      {nudgeStep}mm
                    </Btn>
                  )}
                  <Btn size="sm" disabled={isFrozen || !onMovePlacedPart} onClick={() => moveBy(-nudgeStep, 0)} aria-label="Nudge left">
                    <ArrowLeft size={11} />
                  </Btn>
                  <Btn size="sm" disabled={isFrozen || !onMovePlacedPart} onClick={() => moveBy(nudgeStep, 0)} aria-label="Nudge right">
                    <ArrowRight size={11} />
                  </Btn>
                  <Btn size="sm" disabled={isFrozen || !onMovePlacedPart} onClick={() => moveBy(0, -nudgeStep)} aria-label="Nudge down">
                    <ArrowDown size={11} />
                  </Btn>
                  <Btn size="sm" disabled={isFrozen || !onMovePlacedPart} onClick={() => moveBy(0, nudgeStep)} aria-label="Nudge up">
                    <ArrowUp size={11} />
                  </Btn>
                  <Btn
                    size="sm"
                    disabled={!canRotate}
                    title={p.part.grain ? "Grain-locked part cannot rotate" : "Rotate part 90° clockwise (R)"}
                    onClick={() => {
                      const nextDeg = ((curDeg + 90) % 360) as RotDeg;
                      onMovePlacedPart?.(ikey, sheet.index, p.x, p.y, nextDeg === 90 || nextDeg === 270, {
                        rotDeg: nextDeg,
                        mirrorX: p.mirrorX,
                        mirrorY: p.mirrorY,
                      });
                    }}
                  >
                    <RotateCw size={11} /> 90°
                  </Btn>
                  <Btn
                    size="sm"
                    disabled={isFrozen || !onMovePlacedPart}
                    variant={p.mirrorX ? "ok" : "ghost"}
                    title="Mirror only this selected part horizontally (X)"
                    onClick={() => {
                      onMovePlacedPart?.(ikey, sheet.index, p.x, p.y, p.rotated, {
                        rotDeg: curDeg,
                        mirrorX: !p.mirrorX,
                        mirrorY: p.mirrorY,
                      });
                    }}
                  >
                    <FlipHorizontal2 size={11} /> Part MX
                  </Btn>
                  <Btn
                    size="sm"
                    disabled={isFrozen || !onMovePlacedPart}
                    variant={p.mirrorY ? "ok" : "ghost"}
                    title="Mirror only this selected part vertically (Y)"
                    onClick={() => {
                      onMovePlacedPart?.(ikey, sheet.index, p.x, p.y, p.rotated, {
                        rotDeg: curDeg,
                        mirrorX: p.mirrorX,
                        mirrorY: !p.mirrorY,
                      });
                    }}
                  >
                    <FlipVertical2 size={11} /> Part MY
                  </Btn>
                  {onArmSwap && (
                    <Btn
                      size="sm"
                      disabled={isFrozen}
                      variant={swapArmedKey === ikey ? "warn" : "ghost"}
                      onClick={() => onArmSwap(swapArmedKey === ikey ? null : ikey)}
                    >
                      <ArrowLeftRight size={11} /> {swapArmedKey === ikey ? "Cancel Swap" : "Swap"}
                    </Btn>
                  )}
                  {onMovePartToSheet && groupSheetOptions && groupSheetOptions.length > 1 && (
                    <select
                      aria-label="Move part to sheet"
                      title="Move this part to another sheet in the same material group"
                      disabled={isFrozen}
                      className="h-[26px] rounded-[4px] border border-sky-500/35 bg-white/85 dark:bg-white/[0.06] px-1.5 text-[10.5px] font-medium text-ink-200 cursor-pointer disabled:opacity-50"
                      value=""
                      onChange={(e) => {
                        const idx = Number(e.target.value);
                        if (Number.isInteger(idx)) onMovePartToSheet(ikey, idx);
                      }}
                    >
                      <option value="">Move to sheet…</option>
                      {groupSheetOptions
                        .filter((opt) => opt.index !== sheet.index)
                        .map((opt) => (
                          <option key={opt.index} value={opt.index} disabled={opt.frozen}>
                            Sheet #{opt.index + 1} ({opt.partCount} pcs{opt.frozen ? " · Frozen" : ""})
                          </option>
                        ))}
                    </select>
                  )}
                  {isMoved && onResetPlacedPart && !isFrozen && (
                    <Btn size="sm" onClick={() => onResetPlacedPart(ikey)}>
                      <RotateCcw size={11} /> Reset Part
                    </Btn>
                  )}
                  {isSpareToeKickPart(p.part) && !isFrozen && onDeleteSpareKickByKey && (
                    <Btn size="sm" variant="danger" onClick={() => onDeleteSpareKickByKey(ikey, p.part.name)}>
                      <Trash2 size={11} /> Delete Kick
                    </Btn>
                  )}
                  <Btn size="sm" variant="ghost" onClick={() => onSelectPlacedPart(null)} aria-label="Deselect part">
                    <X size={11} />
                  </Btn>
                </div>
              </div>
            );
          })()}

          {/* Live fit-to-screen interactive SVG viewport */}
          <div
            ref={zoomViewportRef}
            onWheel={(e) => {
              if (!e.ctrlKey && !e.metaKey) return;
              e.preventDefault();
              setZoom((v) => {
                const next = e.deltaY < 0 ? v + 0.2 : v - 0.2;
                return Math.max(0.5, Math.min(4, Math.round(next * 100) / 100));
              });
            }}
            className="min-h-0 flex-1 overflow-auto rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100/90 dark:bg-[#070b12] p-2 flex items-center justify-center"
          >
            {(() => {
              const fitScale = Math.min(fitBox.w / vw, fitBox.h / vh);
              const dispW = Math.max(120, Math.round(vw * fitScale * zoom));
              const dispH = Math.max(120, Math.round(vh * fitScale * zoom));
              return (
                <div
                  className={`shrink-0 rounded shadow-xl ring-1 ring-slate-300/60 dark:ring-white/10 ${dragPreview ? "overflow-visible relative z-20" : "overflow-hidden"}`}
                  style={{ width: dispW, height: dispH }}
                >
                  <svg
                    viewBox={`${minVx} ${minVy} ${vw} ${vh}`}
                    width={dispW}
                    height={dispH}
                    className={`block touch-none select-none ${clampAddMode ? "cursor-crosshair" : ""} ${dragPreview ? "overflow-visible" : ""}`}
                    style={{ width: dispW, height: dispH }}
                    fontFamily="JetBrains Mono, monospace"
                    data-nesting-sheet-key={sheetKey}
                    data-enlarged-sheet="true"
                    onClick={handleAddClampHoleAtEvent}
                    onPointerMove={handleSvgPointerMove}
                    onPointerUp={handleSvgPointerUp}
                    onPointerLeave={() => {
                      if (clampHoverPreview) setClampHoverPreview(null);
                    }}
                    onPointerCancel={() => {
                      dragStateRef.current = null;
                      marqueeRef.current = null;
                      setMarqueeBox(null);
                      setDragPreview(null);
                    }}
                  >
                    {sheetSvgBody}
                  </svg>
                </div>
              );
            })()}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
});
