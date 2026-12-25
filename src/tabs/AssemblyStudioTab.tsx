import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRightLeft,
  Box,
  Camera,
  ChevronDown,
  Columns2,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  FileText,
  FolderInput,
  Grid3x3,
  Hash,
  ImageDown,
  Layers2,
  LayoutGrid,
  Maximize2,
  Minus,
  Move3d,
  PencilRuler,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Scan,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import type {
  AssemblyDepthAlign,
  AssemblyShape,
  AssemblyWallId,
  Cabinet,
  CabinetRun,
  DepthAlignReference,
  GridColumnAlign,
  ProjectInfo,
  Settings,
  StudioCoverAlign,
  StudioCoverWidthMode,
  StudioDoorFitMode,
  StudioDoorStyle,
  StudioPresentationElement,
  StudioPresentationElementKind,
} from "../types";
import { makeCabinet, mkColumn, mkDrawer, uid } from "../lib/defaults";
import {
  autoArrangeGridCells,
  autoArrangeGroupIntoCells,
  buildPositionedMultiWallCabinets,
  findCellAtSlot,
  findSpatialNeighborCabinet,
  getActiveWallsForShape,
  getAvailableGroupsForRun,
  moveCabinetToWall,
  normalizeAssemblyCells,
  placeOrSwapAssemblyCell,
  solveMultiWallAssembly,
  solveStudioElements,
  toPersistedGridCells,
  updateAssemblyCellSpan,
  type NormalizedAssemblyCell,
  type SolvedMultiWallAssembly,
} from "../lib/assemblyModel";
import { syncRunCabinetIdsFromCells } from "../lib/cabinetGrid";
import { getCabinetGroups } from "../lib/cabinetGroups";
import { collectRunCabinetIds, resetRunShelfAlignment } from "../lib/shelfAlignment";
import { getCabinetTypeInfo } from "../lib/workshopTypes";
import { emitToast } from "../lib/toast";
import { Btn, Empty, Field, Num } from "../components/ui";
import { useContextMenu, type ContextMenuItem } from "../components/ContextMenu";
import { ThreeCanvas } from "../components/ThreeCanvas";
import type { CabinetViewer } from "../three/scene";
import {
  buildAssemblyHtmlReport,
  buildMultiWallTopPlanSvg,
  downloadAssemblyHtmlReport,
  downloadAssemblySheetPng,
  downloadAssemblySheetSvg,
  generateAssemblyDrawingPack,
  openAssemblyHtmlReport,
  printAssemblyPdfPack,
  type AssemblyDrawingCaptures,
  type AssemblyFourViewCaptures,
} from "../lib/assemblyDrawings";
import {
  CONSTRUCTION_COLORS,
  DIM_CATEGORY_LABELS,
  cabinetHasMdfDoors,
  resolveDimVisibility,
} from "../lib/constructionViz";
import {
  buildAssemblyDocPackage,
  buildWorkshopManualHtml,
  validateAssemblyDocumentation,
} from "../lib/carpenterDocs";

function wallDisplayName(w: AssemblyWallId): string {
  return w === "back" ? "Back Wall" : w === "left" ? "Left Wall" : "Right Wall";
}

function shapeDisplayLabel(s: AssemblyShape): string {
  return s === "u-shape" ? "U-Shape" : s === "l-left" ? "L-Left" : s === "l-right" ? "L-Right" : "Straight";
}

function MiniMultiWallPlan({
  multi,
  activeWall,
  onSelectWall,
}: {
  multi: SolvedMultiWallAssembly;
  activeWall: AssemblyWallId;
  onSelectWall: (w: AssemblyWallId) => void;
}) {
  const rb = multi.roomBounds;
  const W = 136;
  const H = 68;
  const pad = 8;
  const spanW = Math.max(800, rb.totalW);
  const spanD = Math.max(800, rb.totalD);
  const k = Math.min((W - pad * 2) / spanW, (H - pad * 2) / spanD);
  const ox = (W - spanW * k) / 2;
  const oy = (H - spanD * k) / 2;
  const thick = 11;

  const backW = Math.max(36, rb.backLen > 0 ? rb.backLen * k : (multi.activeWalls.includes("left") || multi.activeWalls.includes("right") ? spanW * k * 0.65 : 50));
  const backX = rb.backLen > 0 ? ox + rb.backStartX * k : ox + (spanW * k - backW) / 2;
  const leftH = Math.max(24, rb.leftLen > 0 ? rb.leftLen * k : spanD * k * 0.7);
  const rightH = Math.max(24, rb.rightLen > 0 ? rb.rightLen * k : spanD * k * 0.7);
  const legStartZ = oy + Math.max(thick + 2, rb.leftStartZ * k);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-[52px] w-[108px] shrink-0 rounded-[4px] border border-slate-300/80 dark:border-white/[0.12] bg-white dark:bg-[#08101c]"
      aria-label="Multi-wall plan selector"
    >
      {/* Back wall */}
      <g className="cursor-pointer" onClick={() => onSelectWall("back")}>
        <rect
          x={backX}
          y={oy}
          width={backW}
          height={thick}
          rx={2}
          fill={activeWall === "back" ? "#0284c7" : "#94a3b8"}
          fillOpacity={activeWall === "back" ? 0.92 : 0.35}
          stroke={activeWall === "back" ? "#0369a1" : "#64748b"}
          strokeWidth={activeWall === "back" ? 1.5 : 0.8}
        />
      </g>
      {multi.activeWalls.includes("left") && (
        <g className="cursor-pointer" onClick={() => onSelectWall("left")}>
          <rect
            x={ox}
            y={Math.min(H - pad - 18, legStartZ)}
            width={thick}
            height={Math.min(H - pad - Math.min(H - pad - 18, legStartZ), leftH)}
            rx={2}
            fill={activeWall === "left" ? "#0284c7" : "#94a3b8"}
            fillOpacity={activeWall === "left" ? 0.92 : 0.35}
            stroke={activeWall === "left" ? "#0369a1" : "#64748b"}
            strokeWidth={activeWall === "left" ? 1.5 : 0.8}
          />
        </g>
      )}
      {multi.activeWalls.includes("right") && (
        <g className="cursor-pointer" onClick={() => onSelectWall("right")}>
          <rect
            x={Math.max(ox + backW, ox + spanW * k - thick)}
            y={Math.min(H - pad - 18, legStartZ)}
            width={thick}
            height={Math.min(H - pad - Math.min(H - pad - 18, legStartZ), rightH)}
            rx={2}
            fill={activeWall === "right" ? "#0284c7" : "#94a3b8"}
            fillOpacity={activeWall === "right" ? 0.92 : 0.35}
            stroke={activeWall === "right" ? "#0369a1" : "#64748b"}
            strokeWidth={activeWall === "right" ? 1.5 : 0.8}
          />
        </g>
      )}
    </svg>
  );
}

export type AssemblyCenterMode = "grid" | "3d" | "drawings";

interface AssemblyStudioTabProps {
  cabinets: Cabinet[];
  settings: Settings;
  project: ProjectInfo;
  setProject: React.Dispatch<React.SetStateAction<ProjectInfo>>;
  setCabinets: (fn: (c: Cabinet[]) => Cabinet[]) => void;
  onEditCabinet: (id: string) => void;
  selectedCabinetId?: string | null;
  onSelectCabinet?: (id: string) => void;
}

export function AssemblyStudioTab({
  cabinets,
  settings,
  project,
  setProject,
  setCabinets,
  onEditCabinet,
  selectedCabinetId = null,
  onSelectCabinet,
}: AssemblyStudioTabProps) {
  const { openContextMenu } = useContextMenu();
  const viewerRef = useRef<CabinetViewer | null>(null);
  const runs = project.cabinetRuns ?? [];

  const [selectedRunId, setSelectedRunId] = useState<string | null>(() => runs[0]?.id ?? null);
  const effectiveRunId = runs.some((r) => r.id === selectedRunId) ? selectedRunId : runs[0]?.id ?? null;
  const activeRun = runs.find((r) => r.id === effectiveRunId) ?? null;

  const [centerMode, setCenterMode] = useState<AssemblyCenterMode>("grid");
  const [activeWall, setActiveWall] = useState<AssemblyWallId>("back");
  const [showGroupMenu, setShowGroupMenu] = useState(false);
  const [showUsedGroups, setShowUsedGroups] = useState(false);
  const [moveModalCabId, setMoveModalCabId] = useState<string | null>(null);
  const [moveTargetWall, setMoveTargetWall] = useState<AssemblyWallId>("back");
  const [moveTargetRow, setMoveTargetRow] = useState(0);
  const [moveTargetCol, setMoveTargetCol] = useState(0);
  const [newStudioElKind, setNewStudioElKind] = useState<StudioPresentationElementKind>("hinged-door");
  const [newStudioElLabel, setNewStudioElLabel] = useState("");
  const [newStudioDoorStyle, setNewStudioDoorStyle] = useState<StudioDoorStyle>("finger-pull-mdf");
  const [newStudioDoorCount, setNewStudioDoorCount] = useState<number>(0); // 0 = auto
  const [selectedStudioElId, setSelectedStudioElId] = useState<string | null>(null);
  const [extraRows, setExtraRows] = useState(0);
  const [extraCols, setExtraCols] = useState(0);
  const [dragCabId, setDragCabId] = useState<string | null>(null);
  const [armedCabId, setArmedCabId] = useState<string | null>(null);
  const [hoverSlot, setHoverSlot] = useState<{ row: number; col: number } | null>(null);
  const [activeCabId, setActiveCabId] = useState<string | null>(selectedCabinetId);
  const [confirmDeleteRunId, setConfirmDeleteRunId] = useState<string | null>(null);
  const [renamingRunId, setRenamingRunId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [drawersOpen, setDrawersOpen] = useState(false);
  const [showDims3d, setShowDims3d] = useState(true);
  const [view3dMode, setView3dMode] = useState<"solid" | "xray" | "exploded">("solid");
  const [xrayOpacity, setXrayOpacity] = useState(0.14);
  const [xrayShowDoors, setXrayShowDoors] = useState(true);
  const [xrayTransparentDoors, setXrayTransparentDoors] = useState(true);
  const [xrayTransparentOuterPanels, setXrayTransparentOuterPanels] = useState(true);
  const [xrayShowInternals, setXrayShowInternals] = useState(true);
  const [partExplode, setPartExplode] = useState(false);
  const [showExplodedLabels, setShowExplodedLabels] = useState(true);
  const [showBadges, setShowBadges] = useState(true);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [capturing, setCapturing] = useState(false);
  const [capturingHtml, setCapturingHtml] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [capturesByRun, setCapturesByRun] = useState<Record<string, AssemblyDrawingCaptures>>({});
  const [captureSigByRun, setCaptureSigByRun] = useState<Record<string, string>>({});
  const [htmlReportsByRun, setHtmlReportsByRun] = useState<Record<string, { html: string; fourViews: AssemblyFourViewCaptures; capturedAt: number }>>({});
  const pendingCaptureRef = useRef(false);
  const pendingHtmlCaptureRef = useRef(false);
  const captureTimerRef = useRef<number>(0);

  const cabById = useMemo(() => new Map(cabinets.map((c) => [c.id, c])), [cabinets]);
  const projectGroups = useMemo(() => getCabinetGroups(project), [project]);

  const updateRun = (runId: string, updater: (r: CabinetRun) => CabinetRun) => {
    setProject((prev) => ({
      ...prev,
      cabinetRuns: (prev.cabinetRuns ?? []).map((r) => (r.id === runId ? updater(r) : r)),
    }));
  };

  const commitCells = (run: CabinetRun, nextCells: NormalizedAssemblyCell[]) => {
    const persisted = toPersistedGridCells(nextCells);
    updateRun(run.id, (r) => ({
      ...r,
      gridCells: persisted,
      cabinetIds: syncRunCabinetIdsFromCells(persisted),
    }));
  };

  const multi = useMemo(
    () => (activeRun ? solveMultiWallAssembly(activeRun, cabinets, settings) : null),
    [activeRun, cabinets, settings],
  );

  const effectiveWall: AssemblyWallId =
    multi && multi.activeWalls.includes(activeWall) ? activeWall : "back";

  const assembly = multi ? multi.walls[effectiveWall] : null;
  const activeShape: AssemblyShape = activeRun?.shape ?? "straight";
  // Construction Color Mode is ON by default (presentation only — never mutates materials).
  const constructionColorMode = activeRun?.constructionColorMode ?? settings.constructionColorMode ?? true;
  const dimVisibility = useMemo(
    () => resolveDimVisibility(activeRun?.dimVisibility),
    [activeRun?.dimVisibility],
  );
  const [showDimPopover, setShowDimPopover] = useState(false);

  const solvedStudioElements = useMemo(
    () => (activeRun && multi ? solveStudioElements(activeRun, multi, settings) : []),
    [activeRun, multi, settings],
  );

  // Live Documentation Completeness Checker (auto-revalidates on every edit — TC-15)
  const docPackage = useMemo(
    () =>
      activeRun && multi
        ? buildAssemblyDocPackage(activeRun, multi, solvedStudioElements, settings, {
            projectId: project.name ? project.name.slice(0, 12).toUpperCase().replace(/[^A-Z0-9]+/g, "-") : "PRJ-001",
            projectName: project.name || "Cabinet Project",
          })
        : null,
    [activeRun, multi, solvedStudioElements, settings, project.name],
  );

  const docValidation = useMemo(
    () => (docPackage ? validateAssemblyDocumentation(docPackage) : null),
    [docPackage],
  );

  const availableGroups = useMemo(
    () => getAvailableGroupsForRun(projectGroups, runs, effectiveRunId, showUsedGroups),
    [projectGroups, runs, effectiveRunId, showUsedGroups],
  );

  const exportGroupName = useMemo(() => {
    if (!activeRun) return undefined;
    const primaryGid = activeRun.assignedGroupIds?.[0];
    if (primaryGid) {
      const grp = projectGroups.find((g) => g.id === primaryGid);
      if (grp?.name) return grp.name;
    }
    if (activeCabId) {
      const cab = cabById.get(activeCabId);
      if (cab?.groupId) {
        const grp = projectGroups.find((g) => g.id === cab.groupId);
        if (grp?.name) return grp.name;
      }
    }
    return activeRun.name;
  }, [activeRun, activeCabId, cabById, projectGroups]);

  const allNormalizedCells = useMemo(
    () => (activeRun ? normalizeAssemblyCells(activeRun, cabinets) : []),
    [activeRun, cabinets],
  );
  const otherWallCells = useMemo(
    () => allNormalizedCells.filter((c) => (c.wall ?? "back") !== effectiveWall),
    [allNormalizedCells, effectiveWall],
  );
  const activeWallSourceCells = useMemo(
    () => allNormalizedCells.filter((c) => (c.wall ?? "back") === effectiveWall).map((c) => ({ ...c, wall: undefined })),
    [allNormalizedCells, effectiveWall],
  );

  const commitActiveWallCells = (run: CabinetRun, nextWallCells: NormalizedAssemblyCell[]) => {
    const tagged = nextWallCells.map((c) => ({
      ...c,
      ...(effectiveWall !== "back" ? { wall: effectiveWall } : { wall: undefined }),
    }));
    commitCells(run, [...otherWallCells, ...tagged]);
  };

  const positioned3dCabinets = useMemo(
    () => (multi ? buildPositionedMultiWallCabinets(multi) : []),
    [multi],
  );

  const assemblyBadges = useMemo(
    () => (multi ? multi.worldUnits.map((u) => ({ cabId: u.instanceKey, label: u.tag })) : []),
    [multi],
  );

  const explodeSpread = Math.max(0.05, Math.min(1, activeRun?.explodeSpread ?? 0.4));

  const assemblySig = useMemo(() => {
    if (!multi) return "";
    return JSON.stringify({
      shape: multi.shape,
      cornerGap: multi.cornerGapMm,
      units: multi.worldUnits.map((u) => [
        u.cabinetId,
        u.wall,
        u.tag,
        u.worldX,
        u.worldY,
        u.worldZ,
        u.rotDeg,
        u.width,
        u.height,
        u.depth,
        u.geometry.shelves.length,
        u.geometry.drawers.length,
        u.geometry.verticalDividers.length,
        u.geometry.doors.length,
      ]),
    });
  }, [multi]);

  const activeCaptures = effectiveRunId ? capturesByRun[effectiveRunId] : undefined;
  const activeHtmlReport = effectiveRunId ? htmlReportsByRun[effectiveRunId] : undefined;
  const capturesStale = Boolean(
    effectiveRunId && activeCaptures && captureSigByRun[effectiveRunId] !== assemblySig,
  );

  const drawingSheets = useMemo(() => {
    if (!multi || !assembly) return [];
    const targetWallAssembly = assembly.units.length > 0 ? assembly : multi.walls.back;
    if (targetWallAssembly.units.length === 0 && multi.worldUnits.length === 0) return [];
    const base = generateAssemblyDrawingPack(targetWallAssembly, {
      projectName: project.name || "Cabinet Project",
      notes: activeRun?.drawingNotes,
      style: "cad",
      captures: activeCaptures,
      constructionColorMode,
      dimVisibility,
    });
    return base.map((s) => {
      if (s.id === "top" && multi.shape !== "straight") {
        return {
          ...s,
          title: `${shapeDisplayLabel(multi.shape)} Top Plan`,
          svg: buildMultiWallTopPlanSvg(multi, project.name || "Cabinet Project", {
            constructionColorMode,
          }),
        };
      }
      return s;
    });
  }, [multi, assembly, project.name, activeRun?.drawingNotes, activeCaptures, constructionColorMode, dimVisibility]);

  const currentSheet = drawingSheets[Math.min(activeSheetIdx, Math.max(0, drawingSheets.length - 1))] ?? null;

  useEffect(() => {
    return () => {
      if (captureTimerRef.current) window.clearTimeout(captureTimerRef.current);
    };
  }, []);

  // Active cabinet keyboard arrow navigation (strictly scoped to active cabinet group)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!activeCabId || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const t = e.target as HTMLElement | null;
      if (t) {
        const tag = t.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t.isContentEditable) return;
      }
      const dir =
        e.key === "ArrowRight"
          ? "right"
          : e.key === "ArrowLeft"
            ? "left"
            : e.key === "ArrowUp"
              ? "up"
              : e.key === "ArrowDown"
                ? "down"
                : null;
      if (!dir) return;
      const curCab = cabById.get(activeCabId);
      if (!curCab) return;
      const nextId = findSpatialNeighborCabinet(cabinets, activeCabId, curCab.groupId ?? null, dir, assembly);
      if (nextId) {
        e.preventDefault();
        setActiveCabId(nextId);
        onSelectCabinet?.(nextId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeCabId, assembly, cabById, cabinets, onSelectCabinet]);

  const performCaptureFromViewer = (viewer: CabinetViewer) => {
    if (!activeRun || !multi || multi.worldUnits.length === 0) {
      setCapturing(false);
      pendingCaptureRef.current = false;
      return;
    }
    try {
      const shot = viewer.captureAssemblyViews({
        badges: multi.worldUnits.map((u) => ({ cabId: u.cabinetId, label: u.tag })),
        explodeSpread,
        xrayOpacity,
        xrayShowDoors,
        scale: 1.35,
      });
      setCapturesByRun((prev) => ({
        ...prev,
        [activeRun.id]: { ...shot, capturedAt: Date.now() },
      }));
      setCaptureSigByRun((prev) => ({
        ...prev,
        [activeRun.id]: assemblySig,
      }));
      setCenterMode("drawings");
      emitToast("Generated 6 A3 CAD drawing sheets.", "ok");
    } catch {
      emitToast("Could not capture 3D views; 2D vector sheets are ready.", "warn");
      setCenterMode("drawings");
    } finally {
      setCapturing(false);
      pendingCaptureRef.current = false;
    }
  };

  const performHtmlCaptureFromViewer = (viewer: CabinetViewer) => {
    if (!activeRun || !multi || multi.worldUnits.length === 0) {
      setCapturingHtml(false);
      pendingHtmlCaptureRef.current = false;
      return;
    }
    try {
      const hasMdf =
        multi.worldUnits.some((u) => cabinetHasMdfDoors(u.cabinet)) ||
        solvedStudioElements.some((s) => s.isDoor && s.doorStyle !== "black-frame-glass");
      const all = viewer.captureAllViewsAndWalls({
        badges: showBadges ? multi.worldUnits.map((u) => ({ cabId: u.instanceKey, label: u.tag })) : null,
        activeWalls: multi.activeWalls,
        includeNoDoorsFront: hasMdf,
        explodeSpread,
        xrayOpacity,
        constructionColorMode,
        scale: 1.55,
      });
      const fourViews: AssemblyFourViewCaptures = {
        topPng: all.topPng,
        leftPng: all.leftPng,
        rightPng: all.rightPng,
        backPng: all.backPng,
        isoPng: all.isoPng,
        frontPng: all.frontPng,
        frontNoDoorsPng: all.frontNoDoorsPng,
        wallCaptures: all.wallCaptures,
        capturedAt: Date.now(),
      };
      const html = buildAssemblyHtmlReport(multi, {
        projectName: project.name || "Cabinet Project",
        groupName: exportGroupName,
        notes: activeRun.drawingNotes,
        fourViews,
        constructionColorMode,
        dimVisibility,
        studioElements: solvedStudioElements,
      });
      setHtmlReportsByRun((prev) => ({
        ...prev,
        [activeRun.id]: { html, fourViews, capturedAt: Date.now() },
      }));
      openAssemblyHtmlReport(html);
      emitToast("Generated CAD HTML Studio Report (6 views + wall elevations).", "ok");
    } catch {
      const html = buildAssemblyHtmlReport(multi, {
        projectName: project.name || "Cabinet Project",
        groupName: exportGroupName,
        notes: activeRun.drawingNotes,
        constructionColorMode,
        dimVisibility,
        studioElements: solvedStudioElements,
      });
      setHtmlReportsByRun((prev) => ({
        ...prev,
        [activeRun.id]: { html, fourViews: {}, capturedAt: Date.now() },
      }));
      openAssemblyHtmlReport(html);
      emitToast("Opened HTML report (3D capture skipped).", "warn");
    } finally {
      setCapturingHtml(false);
      pendingHtmlCaptureRef.current = false;
    }
  };

  const handleGenerateDrawings = () => {
    if (!multi || multi.worldUnits.length === 0) {
      emitToast("Place at least one cabinet on the grid first.", "warn");
      return;
    }
    setCapturing(true);
    if (centerMode === "3d" && viewerRef.current) {
      if (captureTimerRef.current) window.clearTimeout(captureTimerRef.current);
      captureTimerRef.current = window.setTimeout(() => {
        if (viewerRef.current) performCaptureFromViewer(viewerRef.current);
        else setCapturing(false);
      }, 90);
      return;
    }
    pendingCaptureRef.current = true;
    setCenterMode("3d");
  };

  const handleGenerateHtmlReport = () => {
    if (!multi || multi.worldUnits.length === 0) {
      emitToast("Place at least one cabinet on the grid first.", "warn");
      return;
    }
    setCapturingHtml(true);
    if (centerMode === "3d" && viewerRef.current) {
      if (captureTimerRef.current) window.clearTimeout(captureTimerRef.current);
      captureTimerRef.current = window.setTimeout(() => {
        if (viewerRef.current) performHtmlCaptureFromViewer(viewerRef.current);
        else setCapturingHtml(false);
      }, 90);
      return;
    }
    pendingHtmlCaptureRef.current = true;
    setCenterMode("3d");
  };

  const handleExportAllPngs = async () => {
    if (!activeRun || drawingSheets.length === 0 || exportingPng) return;
    setExportingPng(true);
    let okCount = 0;
    try {
      for (const s of drawingSheets) {
        const ok = await downloadAssemblySheetPng(s, activeRun.name, 2520, exportGroupName);
        if (ok) okCount++;
      }
      emitToast(`Exported ${okCount}/${drawingSheets.length} PNG sheets.`, okCount > 0 ? "ok" : "warn");
    } finally {
      setExportingPng(false);
    }
  };

  const placedIds = useMemo(
    () => new Set(allNormalizedCells.map((c) => c.cabinetId)),
    [allNormalizedCells],
  );
  const unplacedCabinets = useMemo(
    () => cabinets.filter((c) => !placedIds.has(c.id)),
    [cabinets, placedIds],
  );

  const selectedUnit = activeCabId && assembly ? assembly.unitById.get(activeCabId) ?? null : null;

  const gridRows = Math.max(2, (assembly?.rowCount ?? 0) + extraRows);
  const gridCols = Math.max(3, (assembly?.colCount ?? 0) + extraCols);

  const handleCreateRun = (starterCells: NormalizedAssemblyCell[] = [], customName?: string, assignedGroupIds?: string[]) => {
    const nextIdx = runs.length + 1;
    const persisted = toPersistedGridCells(starterCells);
    const created: CabinetRun = {
      id: uid(),
      name: customName ?? `Assembly ${nextIdx}`,
      cabinetIds: syncRunCabinetIdsFromCells(persisted),
      gridCells: persisted,
      ...(assignedGroupIds && assignedGroupIds.length > 0 ? { assignedGroupIds } : {}),
      colGapMm: 0,
      defaultRowGapMm: 0,
      columnAlign: "left",
      depthAlign: "back",
      depthAlignRef: "assembly-back",
      constructionColorMode: settings.constructionColorMode ?? true,
      expandQuantities: true,
      quantitySpacingMm: 0,
      preserveEmptyCells: true,
      emptyColWidthMm: 600,
      emptyRowHeightMm: 600,
      explodeSpread: 0.35,
      toleranceMm: 40,
      lockAnchors: true,
    };
    setProject((prev) => ({
      ...prev,
      cabinetRuns: [...(prev.cabinetRuns ?? []), created],
    }));
    setSelectedRunId(created.id);
    setExtraRows(0);
    setExtraCols(0);
    setArmedCabId(null);
    emitToast(`Created "${created.name}".`, "ok");
  };

  const handleLoadSixCabWardrobeExample = () => {
    const c1 = makeCabinet("tall", 800, 1800, 600, "Wardrobe C1", settings);
    const c2 = makeCabinet("tall", 800, 1800, 600, "Wardrobe C2", settings);
    const c3 = makeCabinet("tall", 800, 1800, 600, "Wardrobe C3", settings);
    const c4 = makeCabinet("wall", 800, 600, 600, "Top Box C4", settings);
    const c5 = makeCabinet("wall", 800, 600, 600, "Top Box C5", settings);
    const c6 = makeCabinet("wall", 800, 600, 600, "Top Box C6", settings);

    // Rich internal geometry so X-ray & 2D technical drawings read immediately
    [c1, c3].forEach((cab, idx) => {
      cab.hasToeKick = true;
      cab.kickHeight = 100;
      cab.rows = [
        {
          id: uid(),
          h: 1664,
          columns: [
            mkColumn({
              id: uid(),
              width: 0,
              shelves: idx === 0 ? 3 : 2,
              rail: idx === 1 ? "suits" : "off",
            }),
          ],
        },
      ];
    });
    c2.hasToeKick = true;
    c2.kickHeight = 100;
    c2.rows = [
      {
        id: uid(),
        h: 1664,
        columns: [
          mkColumn({
            id: uid(),
            width: 0,
            shelves: 2,
            drawers: [mkDrawer(200), mkDrawer(200), mkDrawer(200)],
            splitter: true,
            splitterShelves: 2,
          }),
        ],
      },
    ];
    [c4, c5, c6].forEach((cab) => {
      cab.hasToeKick = false;
      cab.kickHeight = 0;
      cab.rows = [{ id: uid(), h: 564, columns: [mkColumn({ id: uid(), width: 0, shelves: 1 })] }];
    });

    const newCabs = [c1, c2, c3, c4, c5, c6];
    setCabinets((prev) => [...prev, ...newCabs]);
    const cells = autoArrangeGridCells(newCabs, 3);
    handleCreateRun(cells, "6-Cabinet Wardrobe (2400×2400)");
    setActiveCabId(c1.id);
    emitToast("Added 6-cabinet wardrobe example (3×2 · 2400×2400×600 mm).", "ok");
  };

  const handleLoadGroup = (groupId: string, mode: "new" | "active") => {
    const grp = projectGroups.find((g) => g.id === groupId);
    if (!grp) return;
    const members = cabinets.filter((c) => c.groupId === groupId);
    if (members.length === 0) {
      emitToast(`Group "${grp.name}" has no cabinets yet.`, "warn");
      return;
    }
    const existingOwner = runs.find((r) => (r.assignedGroupIds ?? []).includes(groupId));
    setShowGroupMenu(false);
    if (mode === "new" || !activeRun) {
      if (existingOwner) {
        emitToast(`"${grp.name}" is already assigned to "${existingOwner.name}". Release it first to avoid duplicates.`, "warn");
        return;
      }
      const cells = autoArrangeGroupIntoCells(members, "back");
      handleCreateRun(cells, grp.name, [groupId]);
      setActiveWall("back");
      emitToast(`Loaded ${members.length} cabinet(s) from "${grp.name}".`, "ok");
      return;
    }
    if (existingOwner && existingOwner.id !== activeRun.id) {
      emitToast(`"${grp.name}" is already assigned to "${existingOwner.name}".`, "warn");
      return;
    }
    const existingIds = new Set(allNormalizedCells.map((c) => c.cabinetId));
    const toAdd = members.filter((m) => !existingIds.has(m.id));
    if (toAdd.length === 0) {
      emitToast(`All cabinets from "${grp.name}" are already placed.`, "warn");
      return;
    }
    const nextGroupIds = Array.from(new Set([...(activeRun.assignedGroupIds ?? []), groupId]));
    const nextStartCol = activeWallSourceCells.reduce((m, c) => Math.max(m, c.col + c.colSpan), 0);
    const baseCells =
      activeWallSourceCells.length === 0
        ? autoArrangeGroupIntoCells(toAdd, effectiveWall)
        : [
            ...activeWallSourceCells,
            ...autoArrangeGroupIntoCells(toAdd, effectiveWall).map((c) => ({
              ...c,
              col: c.col + nextStartCol,
            })),
          ];
    const persisted = toPersistedGridCells([
      ...otherWallCells,
      ...baseCells.map((c) => ({
        ...c,
        ...(effectiveWall !== "back" ? { wall: effectiveWall } : { wall: undefined }),
      })),
    ]);
    updateRun(activeRun.id, (r) => ({
      ...r,
      assignedGroupIds: nextGroupIds,
      gridCells: persisted,
      cabinetIds: syncRunCabinetIdsFromCells(persisted),
    }));
    emitToast(`Added ${toAdd.length} cabinet(s) from "${grp.name}" to ${wallDisplayName(effectiveWall)}.`, "ok");
  };

  const handleReleaseGroupFromRun = (runId: string, groupId: string) => {
    const grp = projectGroups.find((g) => g.id === groupId);
    const memberIds = new Set(cabinets.filter((c) => c.groupId === groupId).map((c) => c.id));
    updateRun(runId, (r) => {
      const nextCells = (r.gridCells ?? []).filter((c) => !memberIds.has(c.cabinetId));
      return {
        ...r,
        assignedGroupIds: (r.assignedGroupIds ?? []).filter((gid) => gid !== groupId),
        gridCells: nextCells,
        cabinetIds: syncRunCabinetIdsFromCells(nextCells),
      };
    });
    emitToast(`Released "${grp?.name ?? "group"}" (cabinets preserved in project).`, "ok");
  };

  const openMoveToWallModal = (cabId: string) => {
    if (!activeRun || !multi) return;
    const cell = allNormalizedCells.find((c) => c.cabinetId === cabId);
    const curWall: AssemblyWallId = cell?.wall ?? "back";
    const others = multi.activeWalls.filter((w) => w !== curWall);
    const dest = others[0] ?? (curWall === "back" ? "left" : "back");
    setMoveModalCabId(cabId);
    setMoveTargetWall(dest);
    setMoveTargetRow(cell?.row ?? 0);
    setMoveTargetCol(0);
  };

  const confirmMoveToWall = () => {
    if (!activeRun || !moveModalCabId) return;
    // Automatically expand shape to include target wall if moving straight -> L/U
    let nextShape: AssemblyShape = activeRun.shape ?? "straight";
    if (moveTargetWall === "left" && nextShape === "straight") nextShape = "l-left";
    else if (moveTargetWall === "left" && nextShape === "l-right") nextShape = "u-shape";
    else if (moveTargetWall === "right" && nextShape === "straight") nextShape = "l-right";
    else if (moveTargetWall === "right" && nextShape === "l-left") nextShape = "u-shape";

    const res = moveCabinetToWall(
      activeRun.gridCells ?? toPersistedGridCells(allNormalizedCells),
      moveModalCabId,
      moveTargetWall,
      moveTargetRow,
      moveTargetCol,
    );
    updateRun(activeRun.id, (r) => ({
      ...r,
      shape: nextShape,
      gridCells: res.cells,
      cabinetIds: syncRunCabinetIdsFromCells(res.cells),
    }));
    setActiveWall(moveTargetWall);
    setActiveCabId(moveModalCabId);
    setMoveModalCabId(null);
    emitToast(
      res.collision
        ? `${res.collision} Snapped to R${res.placedRow + 1} C${res.placedCol + 1}.`
        : `Moved cabinet to ${wallDisplayName(moveTargetWall)} (R${res.placedRow + 1} C${res.placedCol + 1}).`,
      res.collision ? "warn" : "ok",
    );
  };

  const handleAddStudioElement = (overrideKind?: StudioPresentationElementKind, overrideTargets?: string[]) => {
    if (!activeRun) return;
    const kind = overrideKind ?? newStudioElKind;
    const targets = overrideTargets ?? (activeCabId ? [activeCabId] : []);
    const isDoorEl = kind === "hinged-door" || kind === "sliding-door" || kind === "black-frame-glass";
    const kindLabels: Record<StudioPresentationElementKind, string> = {
      "hinged-door": "Fitted Door",
      "sliding-door": "Sliding Door",
      "black-frame-glass": "Black Frame Glass Door",
      "side-cover-l": "Left Side Cover",
      "side-cover-r": "Right Side Cover",
      "top-cover": "Top Cover Panel",
      "bottom-cover": "Bottom Cover Panel",
      "back-cover": "Back Cover Panel",
      filler: "Filler Strip",
      "end-panel": "End Panel",
    };
    const nextStyle: StudioDoorStyle = kind === "black-frame-glass" ? "black-frame-glass" : newStudioDoorStyle;
    const nextEl: StudioPresentationElement = {
      id: uid(),
      kind,
      name: newStudioElLabel.trim() || kindLabels[kind],
      wall: effectiveWall,
      targetCabinetIds: targets,
      thicknessMm: 18,
      doorCount: isDoorEl && newStudioDoorCount > 0 ? newStudioDoorCount : undefined,
      doorStyle: isDoorEl ? nextStyle : undefined,
      fitMode: isDoorEl ? "overlay" : undefined,
      doorGapMm: isDoorEl ? (settings.doorGap ?? 2) : undefined,
      replaceExistingDoors: isDoorEl ? true : undefined,
      coverAlign: !isDoorEl ? "flush-back-to-door" : undefined,
      revealMm: !isDoorEl ? 0 : undefined,
      overhangMm: !isDoorEl ? 0 : undefined,
      fillerSide: kind === "filler" ? "right" : undefined,
      widthOverrideMm: kind === "filler" ? 50 : undefined,
      visible: true,
      presentationOnly: true,
    };
    updateRun(activeRun.id, (r) => ({
      ...r,
      studioElements: [...(r.studioElements ?? []), nextEl],
    }));
    setSelectedStudioElId(nextEl.id);
    setNewStudioElLabel("");
    emitToast(`Added "${nextEl.name}" (${targets.length > 0 ? `${targets.length} cab` : "full wall"} · auto-fit).`, "ok");
  };

  const patchStudioEl = (id: string, patch: Partial<StudioPresentationElement>) => {
    if (!activeRun) return;
    updateRun(activeRun.id, (r) => ({
      ...r,
      studioElements: (r.studioElements ?? []).map((x) => (x.id === id ? { ...x, ...patch } : x)),
    }));
  };

  const handleDeleteRun = (runId: string) => {
    const target = runs.find((r) => r.id === runId);
    const affectedIds = target ? collectRunCabinetIds(target) : [];
    const remaining = runs.filter((r) => r.id !== runId);
    setProject((prev) => ({ ...prev, cabinetRuns: remaining }));
    if (affectedIds.length > 0) {
      setCabinets((curr) => resetRunShelfAlignment(curr, affectedIds));
    }
    setSelectedRunId(remaining[0]?.id ?? null);
    setConfirmDeleteRunId(null);
    setArmedCabId(null);
    emitToast(
      affectedIds.length > 0
        ? `Deleted assembly and reset ${affectedIds.length} cabinet(s) to Auto shelves.`
        : "Deleted assembly.",
      "warn",
    );
  };

  const handlePlaceAt = (cabId: string, row: number, col: number) => {
    if (!activeRun) return;
    const res = placeOrSwapAssemblyCell(activeWallSourceCells, cabId, row, col);
    if (res.error) {
      emitToast(res.error, "warn");
      return;
    }
    commitActiveWallCells(activeRun, res.cells);
    setActiveCabId(cabId);
    setArmedCabId(null);
    setDragCabId(null);
  };

  const handleRemoveFromGrid = (cabId: string) => {
    if (!activeRun) return;
    commitActiveWallCells(activeRun, activeWallSourceCells.filter((c) => c.cabinetId !== cabId));
    if (activeCabId === cabId) setActiveCabId(null);
    emitToast("Moved cabinet back to tray.", "ok");
  };

  const handleChangeSpan = (cabId: string, rowSpan: number, colSpan: number) => {
    if (!activeRun) return;
    const res = updateAssemblyCellSpan(activeWallSourceCells, cabId, rowSpan, colSpan);
    if (res.error) {
      emitToast(res.error, "warn");
      return;
    }
    commitActiveWallCells(activeRun, res.cells);
  };

  const handleAutoArrange3x2 = () => {
    if (!activeRun) return;
    const pool = assembly && assembly.units.length > 0
      ? [
          ...assembly.units.map((u) => u.cabinet),
          ...unplacedCabinets.slice(0, Math.max(0, 6 - assembly.units.length)),
        ]
      : unplacedCabinets.slice(0, 6);
    if (pool.length === 0) {
      emitToast("Add cabinets to your project first.", "warn");
      return;
    }
    commitActiveWallCells(activeRun, autoArrangeGridCells(pool, 3, effectiveWall));
    setExtraRows(0);
    setExtraCols(0);
    emitToast(`Arranged ${pool.length} cabinet(s) on ${wallDisplayName(effectiveWall)}.`, "ok");
  };

  const handleSyncToElevation = () => {
    if (!assembly || assembly.units.length === 0) return;
    const byId = new Map(assembly.units.map((u) => [u.cabinetId, u]));
    setCabinets((prev) =>
      prev.map((c) => {
        const u = byId.get(c.id);
        return u ? { ...c, layout: { x: u.x, y: u.y } } : c;
      }),
    );
    emitToast("Synced assembly X/Y positions to 2D Elevation (CNC & cut list unchanged).", "ok");
  };

  const openCellContextMenu = (e: React.MouseEvent, row: number, col: number, cell: NormalizedAssemblyCell | null) => {
    if (!activeRun || !assembly) return;
    e.preventDefault();
    e.stopPropagation();
    const items: ContextMenuItem[] = [];

    if (cell) {
      const unit = assembly.unitById.get(cell.cabinetId);
      if (!unit) return;
      items.push(
        {
          id: `asm-edit-${cell.cabinetId}`,
          label: `Edit ${unit.cabinet.name}`,
          icon: <PencilRuler size={13} />,
          onSelect: () => {
            onSelectCabinet?.(cell.cabinetId);
            onEditCabinet(cell.cabinetId);
          },
        },
        { kind: "separator", id: `asm-sep-span-${cell.cabinetId}` },
        {
          id: `asm-col-plus-${cell.cabinetId}`,
          label: "Expand Col Span (+1)",
          icon: <Plus size={13} />,
          onSelect: () => handleChangeSpan(cell.cabinetId, cell.rowSpan, cell.colSpan + 1),
        },
        {
          id: `asm-col-minus-${cell.cabinetId}`,
          label: "Shrink Col Span (−1)",
          icon: <Minus size={13} />,
          disabled: cell.colSpan <= 1,
          onSelect: () => handleChangeSpan(cell.cabinetId, cell.rowSpan, Math.max(1, cell.colSpan - 1)),
        },
        {
          id: `asm-row-plus-${cell.cabinetId}`,
          label: "Expand Row Span (+1)",
          icon: <Plus size={13} />,
          onSelect: () => handleChangeSpan(cell.cabinetId, cell.rowSpan + 1, cell.colSpan),
        },
        {
          id: `asm-row-minus-${cell.cabinetId}`,
          label: "Shrink Row Span (−1)",
          icon: <Minus size={13} />,
          disabled: cell.rowSpan <= 1,
          onSelect: () => handleChangeSpan(cell.cabinetId, Math.max(1, cell.rowSpan - 1), cell.colSpan),
        },
        { kind: "separator", id: `asm-sep-rm-${cell.cabinetId}` },
        {
          id: `asm-remove-${cell.cabinetId}`,
          label: "Remove from Grid",
          icon: <Trash2 size={13} />,
          danger: true,
          confirmLabel: "Remove from grid?",
          onSelect: () => handleRemoveFromGrid(cell.cabinetId),
        },
      );
      openContextMenu({
        x: e.clientX,
        y: e.clientY,
        header: {
          title: `${unit.tag} · ${unit.cabinet.name}`,
          subtitle: `${unit.width}×${unit.height}×${unit.depth} mm · Span ${cell.colSpan}×${cell.rowSpan}`,
          badge: `R${row + 1} C${col + 1}`,
          badgeTone: "info",
        },
        items,
      });
    } else if (armedCabId && cabById.has(armedCabId)) {
      const armedCab = cabById.get(armedCabId)!;
      openContextMenu({
        x: e.clientX,
        y: e.clientY,
        header: { title: `Empty Cell R${row + 1} C${col + 1}` },
        items: [
          {
            id: `asm-place-${row}-${col}`,
            label: `Place ${armedCab.name} Here`,
            icon: <Plus size={13} />,
            onSelect: () => handlePlaceAt(armedCabId, row, col),
          },
        ],
      });
    }
  };

  // Precompute display rows top → bottom so row 0 is at the floor
  const displayRows = Array.from({ length: gridRows }, (_, idx) => gridRows - 1 - idx);

  return (
    <div className="flex flex-1 min-h-0 flex-col bg-ink-900 dark:bg-[#08101c] lg:overflow-hidden">
      <div className="flex flex-1 min-h-0 flex-col lg:flex-row lg:overflow-hidden">
      {/* LEFT RAIL: Assemblies list + Unplaced cabinets tray */}
      <aside className="w-full lg:w-[252px] shrink-0 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0b121e] lg:overflow-hidden">
        <div className="relative flex items-center justify-between gap-1.5 px-3 py-2.5 border-b border-slate-200 dark:border-white/[0.08]">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-ink-100">
            <Layers2 size={14} className="text-sky-600 dark:text-sky-400" />
            Assemblies
          </div>
          <div className="flex items-center gap-1">
            {projectGroups.length > 0 && (
              <Btn
                size="sm"
                variant="default"
                onClick={() => setShowGroupMenu((v) => !v)}
                title="Load a Cabinet Group directly onto the assembly grid"
              >
                <FolderInput size={12} /> Group <ChevronDown size={11} />
              </Btn>
            )}
            <Btn size="sm" variant="primary" onClick={() => handleCreateRun()}>
              <Plus size={12} /> New
            </Btn>
          </div>
          {showGroupMenu && projectGroups.length > 0 && (
            <div
              className="absolute left-2 right-2 top-[calc(100%-2px)] z-30 rounded-[6px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#0d1626] p-1.5 shadow-xl space-y-1.5"
              onMouseLeave={() => setShowGroupMenu(false)}
            >
              <div className="flex items-center justify-between gap-2 px-1.5 py-0.5">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">
                  Cabinet Groups
                </span>
                <label className="flex items-center gap-1 text-[10px] text-ink-300 cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    className="chk"
                    checked={showUsedGroups}
                    onChange={(e) => setShowUsedGroups(e.target.checked)}
                  />
                  Show Used
                </label>
              </div>
              {availableGroups.length === 0 ? (
                <div className="px-2 py-2 text-[10.5px] text-ink-400">
                  All groups are assigned. Enable &ldquo;Show Used&rdquo; to view them.
                </div>
              ) : (
                availableGroups.map(({ group: grp, usedBy, inActiveRun }) => {
                  const count = cabinets.filter((c) => c.groupId === grp.id).length;
                  return (
                    <div
                      key={grp.id}
                      className="rounded-[4px] border border-slate-200/80 dark:border-white/[0.08] px-2 py-1.5 bg-slate-50/70 dark:bg-white/[0.02]"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11.5px]">
                        <span className="truncate font-semibold text-ink-100">{grp.name}</span>
                        <span className="font-mono text-[10px] text-ink-400 shrink-0">
                          {usedBy ? `Used` : inActiveRun ? `Active` : count}
                        </span>
                      </div>
                      {usedBy && (
                        <div className="mt-0.5 text-[10px] text-amber-700 dark:text-amber-300 truncate">
                          Assigned to {usedBy.runName}
                        </div>
                      )}
                      <div className="mt-1 flex items-center gap-1">
                        {usedBy ? (
                          <button
                            type="button"
                            onClick={() => handleReleaseGroupFromRun(usedBy.runId, grp.id)}
                            className="flex-1 rounded border border-amber-400/70 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-amber-500/10 whitespace-nowrap"
                          >
                            Release
                          </button>
                        ) : inActiveRun && activeRun ? (
                          <button
                            type="button"
                            onClick={() => handleReleaseGroupFromRun(activeRun.id, grp.id)}
                            className="flex-1 rounded border border-slate-300 dark:border-white/[0.16] px-1.5 py-0.5 text-[10.5px] font-medium text-ink-200 hover:bg-slate-200/60 dark:hover:bg-white/[0.08] whitespace-nowrap"
                          >
                            Remove from Run
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleLoadGroup(grp.id, "new")}
                              className="flex-1 rounded px-1.5 py-0.5 text-[10.5px] font-semibold bg-sky-600 text-white hover:bg-sky-700 whitespace-nowrap"
                            >
                              New Run
                            </button>
                            {activeRun && (
                              <button
                                type="button"
                                onClick={() => handleLoadGroup(grp.id, "active")}
                                className="flex-1 rounded border border-slate-300 dark:border-white/[0.16] px-1.5 py-0.5 text-[10.5px] font-medium text-ink-200 hover:bg-slate-200/60 dark:hover:bg-white/[0.08] whitespace-nowrap"
                              >
                                Add to {effectiveWall}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        <div className="max-h-[180px] overflow-y-auto px-2 py-2 space-y-1 border-b border-slate-200 dark:border-white/[0.08]">
          {runs.length === 0 ? (
            <div className="px-2 py-3 text-[11.5px] text-ink-400">
              No assemblies yet. Create one or load the 6-cabinet wardrobe example.
            </div>
          ) : (
            runs.map((r) => {
              const isAct = r.id === effectiveRunId;
              const isDel = confirmDeleteRunId === r.id;
              const isRen = renamingRunId === r.id;
              const unitCount = normalizeAssemblyCells(r, cabinets).length;
              return (
                <div
                  key={r.id}
                  onClick={() => {
                    if (!isRen) setSelectedRunId(r.id);
                  }}
                  className={`group rounded-[5px] border px-2.5 py-2 cursor-pointer transition-colors ${
                    isAct
                      ? "border-sky-500/60 bg-sky-50 dark:bg-sky-400/10"
                      : "border-slate-200 dark:border-white/[0.08] hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                  }`}
                >
                  {isRen ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const clean = renameDraft.trim();
                        if (clean) updateRun(r.id, (cur) => ({ ...cur, name: clean }));
                        setRenamingRunId(null);
                      }}
                      className="flex items-center gap-1"
                    >
                      <input
                        autoFocus
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onBlur={() => {
                          const clean = renameDraft.trim();
                          if (clean) updateRun(r.id, (cur) => ({ ...cur, name: clean }));
                          setRenamingRunId(null);
                        }}
                        className="w-full rounded border border-sky-500/60 bg-white dark:bg-[#08101c] px-1.5 py-0.5 text-[11.5px] text-ink-100 focus:outline-none"
                      />
                    </form>
                  ) : (
                    <div className="flex items-start justify-between gap-1.5">
                      <div
                        className="min-w-0 flex-1"
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          setRenamingRunId(r.id);
                          setRenameDraft(r.name);
                        }}
                      >
                        <div className="truncate text-[12px] font-semibold text-ink-100">{r.name}</div>
                        <div className="text-[10.5px] font-mono tabular-nums text-ink-400">
                          {unitCount} cabinet{unitCount === 1 ? "" : "s"}
                        </div>
                      </div>
                      {isDel ? (
                        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => handleDeleteRun(r.id)}
                            className="rounded px-1.5 py-0.5 text-[10px] font-semibold bg-red-600 text-white hover:bg-red-700"
                          >
                            Del
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRunId(null)}
                            className="rounded px-1 py-0.5 text-[10px] text-ink-400 hover:text-ink-100"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          title="Delete assembly"
                          aria-label={`Delete ${r.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteRunId(r.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 rounded p-0.5 text-ink-400 hover:text-red-600 dark:hover:text-red-400 transition-opacity"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-white/[0.06]">
          <span className="text-[11.5px] font-semibold text-ink-200">
            Unplaced Cabinets
          </span>
          <span className="text-[10.5px] font-mono tabular-nums text-ink-400">
            {unplacedCabinets.length}
          </span>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2 space-y-1.5">
          {unplacedCabinets.length === 0 ? (
            <div className="px-2 py-3 text-[11px] text-ink-400">
              {cabinets.length === 0
                ? "No cabinets in project yet."
                : "All project cabinets are placed in this assembly."}
            </div>
          ) : (
            unplacedCabinets.map((cab) => {
              const ti = getCabinetTypeInfo(cab.type);
              const isArmed = armedCabId === cab.id;
              return (
                <div
                  key={cab.id}
                  draggable={Boolean(activeRun)}
                  onDragStart={(e) => {
                    setDragCabId(cab.id);
                    e.dataTransfer.setData("text/plain", cab.id);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragEnd={() => {
                    setDragCabId(null);
                    setHoverSlot(null);
                  }}
                  onClick={() => setArmedCabId((cur) => (cur === cab.id ? null : cab.id))}
                  title="Drag onto the assembly grid, or click to select then click an empty slot"
                  className={`rounded-[5px] border px-2.5 py-2 cursor-grab active:cursor-grabbing transition-colors ${
                    isArmed
                      ? "border-sky-500 bg-sky-50 dark:bg-sky-400/15 ring-1 ring-sky-500/40"
                      : "border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.03] hover:border-sky-500/45"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11.5px] font-semibold text-ink-100">{cab.name}</span>
                    <span className="text-[10px] text-ink-400 shrink-0">{ti.label}</span>
                  </div>
                  <div className="mt-0.5 text-[10.5px] font-mono tabular-nums text-ink-400">
                    {Math.round(cab.width)} × {Math.round(cab.height)} × {Math.round(cab.depth)} mm
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* CENTER WORKSPACE: Header toolbar + Grid or Combined 3D */}
      <section className="flex flex-1 min-w-0 min-h-0 flex-col lg:overflow-hidden">
        {!activeRun || !assembly ? (
          <div className="flex flex-1 items-center justify-center p-8">
            <div className="max-w-md text-center space-y-4">
              <Empty
                title="Assembly Studio"
                sub="Arrange multiple individually designed cabinets into one wardrobe or wall run with live 3D inspection and dimensioned CAD drawings."
                icon={<Grid3x3 size={28} />}
              />
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Btn variant="primary" onClick={() => handleCreateRun()}>
                  <Plus size={13} /> New Empty Assembly
                </Btn>
                <Btn variant="default" onClick={handleLoadSixCabWardrobeExample}>
                  <LayoutGrid size={13} /> Load 6-Cabinet Wardrobe Example
                </Btn>
                {projectGroups.map((grp) => (
                  <Btn key={grp.id} variant="default" onClick={() => handleLoadGroup(grp.id, "new")}>
                    <FolderInput size={13} /> Load {grp.name}
                  </Btn>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Single-line toolbar */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/[0.08] bg-white/95 dark:bg-[#0b121e] px-3 py-2">
              <div className="flex items-center gap-3 min-w-0">
                <h2 className="truncate font-display text-[13.5px] font-bold text-ink-100">
                  {activeRun.name}
                </h2>
                {multi && (
                  <div className="hidden sm:flex items-center gap-2 text-[11.5px] font-mono tabular-nums text-ink-400 whitespace-nowrap">
                    <span>{multi.roomBounds.totalW} × {multi.roomBounds.totalH} × {multi.roomBounds.totalD} mm</span>
                    <span aria-hidden="true">·</span>
                    <span>{multi.worldUnits.length} units</span>
                    {multi.shape !== "straight" && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-sky-600 dark:text-sky-400 font-semibold">{shapeDisplayLabel(multi.shape)}</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <div className="inline-flex items-center rounded-[5px] border border-slate-300 dark:border-white/[0.12] bg-slate-100 dark:bg-[#08101c] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setCenterMode("grid")}
                    className={`inline-flex items-center gap-1 rounded-[3px] px-2.5 py-1 font-medium whitespace-nowrap transition-colors ${
                      centerMode === "grid"
                        ? "bg-white dark:bg-sky-400 text-slate-900 dark:text-slate-950 shadow-sm font-semibold"
                        : "text-ink-400 hover:text-ink-100"
                    }`}
                  >
                    <Grid3x3 size={12} /> Grid
                  </button>
                  <button
                    type="button"
                    onClick={() => setCenterMode("3d")}
                    className={`inline-flex items-center gap-1 rounded-[3px] px-2.5 py-1 font-medium whitespace-nowrap transition-colors ${
                      centerMode === "3d"
                        ? "bg-white dark:bg-sky-400 text-slate-900 dark:text-slate-950 shadow-sm font-semibold"
                        : "text-ink-400 hover:text-ink-100"
                    }`}
                  >
                    <Move3d size={12} /> 3D View
                  </button>
                  <button
                    type="button"
                    onClick={() => setCenterMode("drawings")}
                    className={`inline-flex items-center gap-1 rounded-[3px] px-2.5 py-1 font-medium whitespace-nowrap transition-colors ${
                      centerMode === "drawings"
                        ? "bg-white dark:bg-sky-400 text-slate-900 dark:text-slate-950 shadow-sm font-semibold"
                        : "text-ink-400 hover:text-ink-100"
                    }`}
                  >
                    <FileText size={12} /> Drawings
                  </button>
                </div>

                {centerMode === "grid" && (
                  <>
                    <Btn size="sm" variant="default" onClick={handleAutoArrange3x2} title="Arrange up to 6 cabinets into a 3-column × 2-row grid">
                      <Columns2 size={12} /> Auto 3×2
                    </Btn>
                    <Btn size="sm" variant="ghost" onClick={() => setExtraRows((v) => v + 1)}>
                      <Plus size={11} /> Row
                    </Btn>
                    <Btn size="sm" variant="ghost" onClick={() => setExtraCols((v) => v + 1)}>
                      <Plus size={11} /> Col
                    </Btn>
                  </>
                )}

                {centerMode === "3d" && (
                  <>
                    <div className="inline-flex items-center rounded-[5px] border border-slate-300 dark:border-white/[0.12] bg-slate-100 dark:bg-[#08101c] p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setView3dMode("solid")}
                        className={`inline-flex items-center gap-1 rounded-[3px] px-2 py-1 font-medium whitespace-nowrap transition-colors ${
                          view3dMode === "solid"
                            ? "bg-white dark:bg-sky-400 text-slate-900 dark:text-slate-950 shadow-sm font-semibold"
                            : "text-ink-400 hover:text-ink-100"
                        }`}
                      >
                        <Eye size={11} /> Solid
                      </button>
                      <button
                        type="button"
                        onClick={() => setView3dMode("xray")}
                        className={`inline-flex items-center gap-1 rounded-[3px] px-2 py-1 font-medium whitespace-nowrap transition-colors ${
                          view3dMode === "xray"
                            ? "bg-white dark:bg-sky-400 text-slate-900 dark:text-slate-950 shadow-sm font-semibold"
                            : "text-ink-400 hover:text-ink-100"
                        }`}
                      >
                        <Scan size={11} /> X-Ray
                      </button>
                      <button
                        type="button"
                        onClick={() => setView3dMode("exploded")}
                        className={`inline-flex items-center gap-1 rounded-[3px] px-2 py-1 font-medium whitespace-nowrap transition-colors ${
                          view3dMode === "exploded"
                            ? "bg-white dark:bg-sky-400 text-slate-900 dark:text-slate-950 shadow-sm font-semibold"
                            : "text-ink-400 hover:text-ink-100"
                        }`}
                      >
                        <Layers2 size={11} /> Exploded
                      </button>
                    </div>
                    <Btn size="sm" variant={showBadges ? "primary" : "ghost"} onClick={() => setShowBadges((v) => !v)} title="Show floating cabinet number badges">
                      <Hash size={11} /> Tags
                    </Btn>
                    <Btn size="sm" variant={doorsOpen ? "primary" : "ghost"} onClick={() => setDoorsOpen((v) => !v)}>
                      Doors
                    </Btn>
                    <Btn size="sm" variant={drawersOpen ? "primary" : "ghost"} onClick={() => setDrawersOpen((v) => !v)}>
                      Drawers
                    </Btn>
                    <Btn size="sm" variant={showDims3d ? "primary" : "ghost"} onClick={() => setShowDims3d((v) => !v)}>
                      Dims
                    </Btn>
                    <Btn size="sm" variant="ghost" onClick={() => viewerRef.current?.setView("top")}>
                      Top
                    </Btn>
                    <Btn size="sm" variant="ghost" onClick={() => viewerRef.current?.setView("front")}>
                      Front
                    </Btn>
                    <Btn size="sm" variant="ghost" onClick={() => viewerRef.current?.setView("back")}>
                      Back
                    </Btn>
                    <Btn size="sm" variant="ghost" onClick={() => viewerRef.current?.setView("left")}>
                      Left
                    </Btn>
                    <Btn size="sm" variant="ghost" onClick={() => viewerRef.current?.setView("right")}>
                      Right
                    </Btn>
                    <Btn size="sm" variant="ghost" onClick={() => viewerRef.current?.setView("iso")}>
                      Iso
                    </Btn>
                    <Btn size="sm" variant="ghost" onClick={() => viewerRef.current?.fitToView()} title="Fit entire assembly inside viewport">
                      <Maximize2 size={11} /> Fit
                    </Btn>
                    <Btn
                      size="sm"
                      variant={activeRun.hideStudioDoors ? "primary" : "ghost"}
                      onClick={() =>
                        updateRun(activeRun.id, (r) => ({ ...r, hideStudioDoors: !r.hideStudioDoors }))
                      }
                      title="Hide or show Studio presentation doors"
                    >
                      <EyeOff size={11} /> Doors
                    </Btn>
                    <Btn
                      size="sm"
                      variant="default"
                      onClick={handleGenerateHtmlReport}
                      disabled={!multi || multi.worldUnits.length === 0 || capturingHtml}
                      title="Capture all 6 views plus individual front elevation for every active wall"
                    >
                      <Camera size={11} /> Capture Every Wall
                    </Btn>
                  </>
                )}

                {centerMode === "drawings" && currentSheet && (
                  <>
                    <div className="relative">
                      <Btn
                        size="sm"
                        variant={showDimPopover ? "primary" : "ghost"}
                        onClick={() => setShowDimPopover((v) => !v)}
                        title="Toggle CAD technical dimension categories"
                      >
                        <SlidersHorizontal size={12} /> Dims
                      </Btn>
                      {showDimPopover && (
                        <div className="absolute right-0 top-full z-40 mt-1.5 w-[216px] rounded-[6px] border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0e1726] p-2.5 shadow-xl space-y-1.5">
                          <div className="text-[11px] font-semibold text-ink-200 pb-1 border-b border-slate-200 dark:border-white/[0.08]">
                            Dimension Categories
                          </div>
                          {DIM_CATEGORY_LABELS.map((cat) => (
                            <label key={cat.key} className="flex items-center gap-2 text-[11px] text-ink-200 cursor-pointer">
                              <input
                                type="checkbox"
                                className="chk"
                                checked={dimVisibility[cat.key]}
                                onChange={(e) =>
                                  updateRun(activeRun.id, (r) => ({
                                    ...r,
                                    dimVisibility: {
                                      ...resolveDimVisibility(r.dimVisibility),
                                      [cat.key]: e.target.checked,
                                    },
                                  }))
                                }
                              />
                              {cat.label}
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                    <Btn
                      size="sm"
                      variant="default"
                      onClick={() => printAssemblyPdfPack(drawingSheets, activeRun.name, exportGroupName)}
                      disabled={drawingSheets.length === 0}
                    >
                      <Printer size={12} /> PDF Pack (A3)
                    </Btn>
                    <Btn
                      size="sm"
                      variant="ghost"
                      disabled={exportingPng}
                      onClick={async () => {
                        setExportingPng(true);
                        try {
                          await downloadAssemblySheetPng(currentSheet, activeRun.name, 3360, exportGroupName);
                        } finally {
                          setExportingPng(false);
                        }
                      }}
                    >
                      <ImageDown size={12} /> PNG 2×
                    </Btn>
                    <Btn
                      size="sm"
                      variant="ghost"
                      disabled={exportingPng}
                      onClick={handleExportAllPngs}
                    >
                      <Download size={12} /> All 6 PNGs
                    </Btn>
                    <Btn
                      size="sm"
                      variant="ghost"
                      onClick={() => downloadAssemblySheetSvg(currentSheet, activeRun.name, exportGroupName)}
                    >
                      <Download size={12} /> SVG
                    </Btn>
                  </>
                )}

                <Btn
                  size="sm"
                  variant={constructionColorMode ? "primary" : "ghost"}
                  onClick={() =>
                    updateRun(activeRun.id, (r) => ({
                      ...r,
                      constructionColorMode: !constructionColorMode,
                    }))
                  }
                  title="Color-code overpass panels in Amber and inner/underpass panels in Slate (visualization only)"
                >
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-[2px] border border-amber-700"
                    style={{ backgroundColor: CONSTRUCTION_COLORS.overpass }}
                  />
                  Construction Colors
                </Btn>

                <Btn
                  size="sm"
                  variant="default"
                  onClick={handleGenerateHtmlReport}
                  disabled={!multi || multi.worldUnits.length === 0 || capturingHtml}
                  title="Capture high-res 3D studio views (including MDF with & without doors) and generate a clean CAD HTML report"
                >
                  {capturingHtml ? <RefreshCw size={12} className="animate-spin" /> : <FileCode2 size={12} />}
                  {capturingHtml ? "Building HTML…" : "HTML Report"}
                </Btn>

                {activeHtmlReport && (
                  <Btn
                    size="sm"
                    variant="ghost"
                    onClick={() => downloadAssemblyHtmlReport(activeHtmlReport.html, activeRun.name, exportGroupName)}
                    title="Download the latest standalone HTML studio report"
                  >
                    <Download size={11} /> .html
                  </Btn>
                )}

                <Btn
                  size="sm"
                  variant="primary"
                  onClick={handleGenerateDrawings}
                  disabled={!multi || multi.worldUnits.length === 0 || capturing}
                  title="Capture 3D Iso, X-Ray & Exploded renders and build all 6 A3 landscape CAD sheets"
                >
                  {capturing ? <RefreshCw size={12} className="animate-spin" /> : <FileText size={12} />}
                  {capturing ? "Generating…" : "Generate Drawings"}
                </Btn>

                <Btn
                  size="sm"
                  variant="default"
                  onClick={handleSyncToElevation}
                  disabled={assembly.units.length === 0}
                  title="Write solved X/Y coordinates to 2D Elevation (display only — CNC & cut list unchanged)"
                >
                  <RotateCcw size={12} /> Sync 2D
                </Btn>
              </div>
            </div>

            {centerMode === "grid" ? (
              <div className="flex-1 min-h-0 overflow-auto p-4 sm:p-6 bg-slate-100/80 dark:bg-[#070d17]">
                {armedCabId && cabById.has(armedCabId) && (
                  <div className="mb-3 rounded-[5px] border border-sky-500/40 bg-sky-50 dark:bg-sky-400/10 px-3 py-1.5 text-[11.5px] text-sky-900 dark:text-sky-200 flex items-center justify-between gap-2">
                    <span>
                      Click any empty slot below to place <strong>{cabById.get(armedCabId)!.name}</strong>.
                    </span>
                    <button
                      type="button"
                      onClick={() => setArmedCabId(null)}
                      className="text-[11px] font-semibold underline hover:opacity-80"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <div className="mx-auto max-w-[1040px]">
                  {multi && multi.shape !== "straight" && (
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#0c1523] px-3 py-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <MiniMultiWallPlan
                          multi={multi}
                          activeWall={effectiveWall}
                          onSelectWall={(w) => {
                            setActiveWall(w);
                            setActiveCabId(null);
                            setExtraRows(0);
                            setExtraCols(0);
                          }}
                        />
                        <div className="flex flex-wrap items-center gap-1.5">
                          {multi.activeWalls.map((w) => {
                            const wa = multi.walls[w];
                            const isAct = w === effectiveWall;
                            return (
                              <button
                                key={w}
                                type="button"
                                onClick={() => {
                                  setActiveWall(w);
                                  setActiveCabId(null);
                                  setExtraRows(0);
                                  setExtraCols(0);
                                }}
                                className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1.5 text-[11.5px] font-semibold whitespace-nowrap transition-colors ${
                                  isAct
                                    ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950"
                                    : "border-slate-300 dark:border-white/[0.14] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.05]"
                                }`}
                              >
                                {wallDisplayName(w)}
                                <span className={`font-mono text-[10px] ${isAct ? "opacity-85" : "text-ink-400"}`}>
                                  {wa.units.length}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-ink-400">
                        {shapeDisplayLabel(multi.shape)} · 90° corners ({multi.cornerGapMm}mm gap)
                      </div>
                    </div>
                  )}

                  <div className="mb-2 flex items-center justify-between text-[11px] text-ink-400">
                    <span>
                      {multi && multi.shape !== "straight" ? `${wallDisplayName(effectiveWall)} · ` : ""}
                      Front View · Drag cabinets onto slots · Right-click for options
                    </span>
                    <span className="font-mono tabular-nums">
                      Align: {assembly.columnAlign} · Depth: flush-{assembly.depthAlign}
                    </span>
                  </div>

                  {/* CSS Grid matching exact row/col spans with Row 0 at the floor */}
                  <div
                    className="grid gap-2.5 p-3 rounded-[6px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#0c1523]"
                    style={{
                      gridTemplateColumns: `repeat(${gridCols}, minmax(140px, 1fr))`,
                      gridTemplateRows: `repeat(${gridRows}, minmax(118px, auto))`,
                    }}
                  >
                    {/* Empty slots rendered underneath */}
                    {displayRows.flatMap((row, visualRowIdx) =>
                      Array.from({ length: gridCols }, (_, col) => {
                        const occupied = findCellAtSlot(assembly.cells, row, col);
                        if (occupied) return null;
                        const isHover = hoverSlot?.row === row && hoverSlot?.col === col;
                        const colW = assembly.colWidths[col] || (assembly.preserveEmptyCells ? activeRun.emptyColWidthMm ?? 600 : 0);
                        return (
                          <div
                            key={`empty-${row}-${col}`}
                            style={{ gridRow: visualRowIdx + 1, gridColumn: col + 1 }}
                            onDragOver={(e) => {
                              e.preventDefault();
                              setHoverSlot({ row, col });
                            }}
                            onDragLeave={() => {
                              if (hoverSlot?.row === row && hoverSlot?.col === col) setHoverSlot(null);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              const id = e.dataTransfer.getData("text/plain") || dragCabId;
                              setHoverSlot(null);
                              if (id) handlePlaceAt(id, row, col);
                            }}
                            onClick={() => {
                              if (armedCabId) handlePlaceAt(armedCabId, row, col);
                            }}
                            onContextMenu={(e) => openCellContextMenu(e, row, col, null)}
                            className={`flex flex-col items-center justify-center rounded-[5px] border border-dashed p-3 text-center transition-colors ${
                              isHover
                                ? "border-sky-500 bg-sky-50 dark:bg-sky-400/15"
                                : armedCabId
                                  ? "border-sky-400/70 bg-sky-50/40 dark:bg-sky-400/[0.06] cursor-pointer hover:bg-sky-50 dark:hover:bg-sky-400/15"
                                  : "border-slate-300 dark:border-white/[0.12] bg-slate-50/60 dark:bg-white/[0.02]"
                            }`}
                          >
                            <span className="text-[10.5px] font-mono text-ink-500">
                              R{row + 1} · C{col + 1}
                            </span>
                            <span className="mt-1 text-[11px] text-ink-400">
                              {assembly.preserveEmptyCells && colW > 0 ? `Empty (${colW}mm)` : "Empty"}
                            </span>
                          </div>
                        );
                      }),
                    )}

                    {/* Placed units (supporting full multi-row & multi-column spanning) */}
                    {assembly.units.map((unit) => {
                      const topVisualRow = gridRows - (unit.row + unit.rowSpan) + 1;
                      const isSel = activeCabId === unit.cabinetId;
                      const isSpanning = unit.rowSpan > 1 || unit.colSpan > 1;
                      return (
                        <div
                          key={unit.instanceKey}
                          draggable
                          onDragStart={(e) => {
                            setDragCabId(unit.cabinetId);
                            e.dataTransfer.setData("text/plain", unit.cabinetId);
                            e.dataTransfer.effectAllowed = "move";
                          }}
                          onDragEnd={() => {
                            setDragCabId(null);
                            setHoverSlot(null);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setHoverSlot({ row: unit.row, col: unit.col });
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const id = e.dataTransfer.getData("text/plain") || dragCabId;
                            setHoverSlot(null);
                            if (id && id !== unit.cabinetId) handlePlaceAt(id, unit.row, unit.col);
                          }}
                          onClick={() => {
                            setActiveCabId(unit.cabinetId);
                            onSelectCabinet?.(unit.cabinetId);
                          }}
                          onContextMenu={(e) =>
                            openCellContextMenu(e, unit.row, unit.col, {
                              cabinetId: unit.cabinetId,
                              row: unit.row,
                              col: unit.col,
                              rowSpan: unit.rowSpan,
                              colSpan: unit.colSpan,
                            })
                          }
                          style={{
                            gridRow: `${topVisualRow} / span ${unit.rowSpan}`,
                            gridColumn: `${unit.col + 1} / span ${unit.colSpan}`,
                          }}
                          className={`group flex flex-col justify-between rounded-[5px] border p-3 cursor-grab active:cursor-grabbing transition-colors ${
                            isSel
                              ? "border-sky-600 bg-sky-50/90 dark:border-sky-400 dark:bg-sky-400/12 ring-1 ring-sky-500/40"
                              : "border-slate-300 dark:border-white/[0.16] bg-white dark:bg-[#111c2d] hover:border-sky-500/50"
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-[11px] font-mono font-bold text-sky-700 dark:text-sky-300">
                                  {unit.tag}
                                  {isSpanning && (
                                    <span className="ml-1.5 text-[10px] font-normal text-ink-400">
                                      ({unit.colSpan}×{unit.rowSpan} span)
                                    </span>
                                  )}
                                </div>
                                <div className="truncate text-[12.5px] font-semibold text-ink-100">
                                  {unit.cabinet.name}
                                </div>
                              </div>
                              <button
                                type="button"
                                title="Edit cabinet in Studio"
                                aria-label={`Edit ${unit.cabinet.name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectCabinet?.(unit.cabinetId);
                                  onEditCabinet(unit.cabinetId);
                                }}
                                className="rounded p-1 text-ink-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] hover:text-sky-600 dark:hover:text-sky-300 shrink-0"
                              >
                                <PencilRuler size={12} />
                              </button>
                            </div>

                            <div className="mt-1.5 text-[11px] font-mono tabular-nums text-ink-200">
                              {unit.width} × {unit.height} × {unit.depth} mm
                            </div>
                            <div className="mt-0.5 text-[10.5px] font-mono tabular-nums text-ink-400">
                              X {unit.x} · Y {unit.y} · Z {unit.z}
                            </div>
                          </div>

                          <div className="mt-2 pt-2 border-t border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-2 text-[10.5px] text-ink-400">
                            <span className="truncate">
                              {unit.geometry.shelves.length} shelves · {unit.geometry.drawers.length} drawers · {unit.geometry.verticalDividers.length} div
                            </span>
                            <button
                              type="button"
                              title="Remove from grid"
                              aria-label={`Remove ${unit.cabinet.name} from grid`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveFromGrid(unit.cabinetId);
                              }}
                              className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-ink-400 hover:text-red-600 dark:hover:text-red-400 shrink-0"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Floor datum line */}
                  <div className="mt-2 flex items-center gap-2 text-[10.5px] font-mono text-ink-400">
                    <span className="h-[2px] flex-1 bg-slate-400 dark:bg-slate-600" />
                    <span>FLOOR DATUM · Y = 0 mm</span>
                    <span className="h-[2px] flex-1 bg-slate-400 dark:bg-slate-600" />
                  </div>
                </div>
              </div>
            ) : centerMode === "3d" ? (
              <div className="relative flex-1 min-h-[420px] bg-[#eef2f7] dark:bg-[#070b12]">
                {positioned3dCabinets.length === 0 ? (
                  <div className="flex h-full items-center justify-center p-6">
                    <Empty
                      title="No cabinets placed"
                      sub="Switch to Grid view and place cabinets to preview the combined 3D assembly."
                      icon={<Box size={26} />}
                    />
                  </div>
                ) : (
                  <>
                    <ThreeCanvas
                      cabinets={positioned3dCabinets}
                      settings={settings}
                      spacing={0}
                      followLayout
                      showDims={showDims3d && view3dMode !== "exploded"}
                      doorsOpen={doorsOpen}
                      drawersOpen={drawersOpen}
                      exploded={view3dMode === "exploded" && partExplode}
                      showExplodedLabels={showExplodedLabels}
                      xray={view3dMode === "xray"}
                      xrayOpacity={xrayOpacity}
                      xrayShowDoors={xrayShowDoors}
                      xrayTransparentDoors={xrayTransparentDoors}
                      xrayTransparentOuterPanels={xrayTransparentOuterPanels}
                      xrayShowInternals={xrayShowInternals}
                      constructionColorMode={constructionColorMode}
                      studioElements={solvedStudioElements}
                      studioRoomBounds={
                        multi
                          ? {
                              backStartX: multi.roomBounds.backStartX,
                              leftStartZ: multi.roomBounds.leftStartZ,
                              leftLen: multi.roomBounds.leftLen,
                              rightWallX: multi.roomBounds.rightWallX,
                              rightStartZ: multi.roomBounds.rightStartZ,
                            }
                          : null
                      }
                      hideStudioDoors={Boolean(activeRun.hideStudioDoors)}
                      assemblyExplode={view3dMode === "exploded" ? explodeSpread : 0}
                      assemblyBadges={showBadges ? assemblyBadges : null}
                      selectedCabinetId={activeCabId}
                      onCabinetClick={(cab) => {
                        if (cab) {
                          const realId = cab.id.includes("#") ? cab.id.split("#")[0] : cab.id;
                          setActiveCabId(realId);
                          onSelectCabinet?.(realId);
                        }
                      }}
                      onReady={(v) => {
                        viewerRef.current = v;
                        if (pendingHtmlCaptureRef.current) {
                          if (captureTimerRef.current) window.clearTimeout(captureTimerRef.current);
                          captureTimerRef.current = window.setTimeout(() => {
                            if (viewerRef.current) performHtmlCaptureFromViewer(viewerRef.current);
                          }, 220);
                        } else if (pendingCaptureRef.current) {
                          if (captureTimerRef.current) window.clearTimeout(captureTimerRef.current);
                          captureTimerRef.current = window.setTimeout(() => {
                            if (viewerRef.current) performCaptureFromViewer(viewerRef.current);
                          }, 220);
                        }
                      }}
                      className="h-full w-full"
                    />
                    {(capturing || capturingHtml) && (
                      <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/75 dark:bg-[#08101c]/75 backdrop-blur-sm">
                        <div className="flex items-center gap-2 rounded-[6px] border border-slate-300 dark:border-white/[0.15] bg-white dark:bg-[#0b121e] px-4 py-2.5 text-[12.5px] font-semibold text-ink-100 shadow-lg">
                          <RefreshCw size={14} className="animate-spin text-sky-600 dark:text-sky-400" />
                          {capturingHtml
                            ? "Capturing 4 studio views (Top, Left, Iso, Front) for HTML Report…"
                            : "Capturing 3D Iso, X-Ray & Exploded CAD plates…"}
                        </div>
                      </div>
                    )}
                    {(view3dMode === "xray" || view3dMode === "exploded") && (
                      <div className="absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-3 rounded-[5px] border border-slate-300/90 dark:border-white/[0.14] bg-white/95 dark:bg-[#0b121e]/95 px-3 py-1.5 text-[11px] shadow-sm backdrop-blur-sm">
                        {view3dMode === "xray" ? (
                          <>
                            <span className="font-semibold text-ink-100 whitespace-nowrap">X-Ray</span>
                            <label className="flex items-center gap-1.5 text-ink-200 cursor-pointer whitespace-nowrap">
                              <input
                                type="checkbox"
                                className="chk"
                                checked={xrayTransparentDoors}
                                onChange={(e) => setXrayTransparentDoors(e.target.checked)}
                              />
                              Transparent doors
                            </label>
                            <label className="flex items-center gap-1.5 text-ink-200 cursor-pointer whitespace-nowrap">
                              <input
                                type="checkbox"
                                className="chk"
                                checked={!xrayShowDoors}
                                onChange={(e) => setXrayShowDoors(!e.target.checked)}
                              />
                              Hide doors
                            </label>
                            <label className="flex items-center gap-1.5 text-ink-200 cursor-pointer whitespace-nowrap">
                              <input
                                type="checkbox"
                                className="chk"
                                checked={xrayTransparentOuterPanels}
                                onChange={(e) => setXrayTransparentOuterPanels(e.target.checked)}
                              />
                              Transparent shell
                            </label>
                            <label className="flex items-center gap-1.5 text-ink-200 cursor-pointer whitespace-nowrap">
                              <input
                                type="checkbox"
                                className="chk"
                                checked={xrayShowInternals}
                                onChange={(e) => setXrayShowInternals(e.target.checked)}
                              />
                              Show internals
                            </label>
                            <label className="flex items-center gap-2 text-ink-300 whitespace-nowrap">
                              <span>Opacity</span>
                              <input
                                type="range"
                                min={0.05}
                                max={0.45}
                                step={0.01}
                                value={xrayOpacity}
                                onChange={(e) => setXrayOpacity(Number(e.target.value))}
                                className="w-20 accent-sky-600 dark:accent-sky-400"
                              />
                              <span className="font-mono tabular-nums w-8 text-right">{Math.round(xrayOpacity * 100)}%</span>
                            </label>
                          </>
                        ) : (
                          <>
                            <div className="inline-flex rounded-[4px] border border-slate-300 dark:border-white/[0.15] overflow-hidden">
                              <button
                                type="button"
                                onClick={() => {
                                  setPartExplode(false);
                                  updateRun(activeRun.id, (r) => ({ ...r, explodedSettings: { ...r.explodedSettings, mode: "cabinets" } }));
                                }}
                                className={`px-2 py-0.5 text-[10.5px] font-semibold transition-colors ${!partExplode ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950" : "text-ink-300 hover:text-ink-100"}`}
                              >
                                Assembly Explode
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPartExplode(true);
                                  updateRun(activeRun.id, (r) => ({ ...r, explodedSettings: { ...r.explodedSettings, mode: "parts" } }));
                                }}
                                className={`px-2 py-0.5 text-[10.5px] font-semibold border-l border-slate-300 dark:border-white/[0.15] transition-colors ${partExplode ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950" : "text-ink-300 hover:text-ink-100"}`}
                              >
                                Component Explode
                              </button>
                            </div>
                            <label className="flex items-center gap-2 text-ink-300 whitespace-nowrap">
                              <input
                                type="range"
                                min={0.1}
                                max={1}
                                step={0.05}
                                value={explodeSpread}
                                onChange={(e) => {
                                  const val = Number(e.target.value);
                                  updateRun(activeRun.id, (r) => ({ ...r, explodeSpread: val }));
                                }}
                                className="w-20 accent-sky-600 dark:accent-sky-400"
                              />
                              <span className="font-mono tabular-nums w-8 text-right">{Math.round(explodeSpread * 100)}%</span>
                            </label>
                            <label className="flex items-center gap-1.5 text-ink-200 cursor-pointer whitespace-nowrap">
                              <input
                                type="checkbox"
                                className="chk"
                                checked={showExplodedLabels}
                                onChange={(e) => {
                                  const next = e.target.checked;
                                  setShowExplodedLabels(next);
                                  updateRun(activeRun.id, (r) => ({
                                    ...r,
                                    explodedSettings: { ...r.explodedSettings, showLabels: next, distance: explodeSpread },
                                  }));
                                }}
                              />
                              Labels
                            </label>
                            <button
                              type="button"
                              onClick={() => viewerRef.current?.fitExploded()}
                              className="rounded border border-slate-300 dark:border-white/[0.15] bg-white dark:bg-[#08101c] px-2 py-0.5 font-semibold text-ink-100 hover:border-sky-500"
                            >
                              Fit All
                            </button>
                            <button
                              type="button"
                              onClick={() => viewerRef.current?.rotateExplodedBy(Math.PI / 2)}
                              className="rounded border border-slate-300 dark:border-white/[0.15] bg-white dark:bg-[#08101c] px-2 py-0.5 font-semibold text-ink-100 hover:border-sky-500"
                            >
                              Rotate 90°
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                updateRun(activeRun.id, (r) => ({ ...r, explodeSpread: 0.35, explodedSettings: { ...r.explodedSettings, distance: 0 } }));
                                viewerRef.current?.resetExploded();
                                setView3dMode("solid");
                              }}
                              className="rounded border border-slate-300 dark:border-white/[0.15] bg-white dark:bg-[#08101c] px-2 py-0.5 font-semibold text-ink-100 hover:border-sky-500"
                            >
                              Reset
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className="flex flex-1 min-h-0 flex-col bg-slate-200/80 dark:bg-[#070d17] lg:overflow-hidden">
                {drawingSheets.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center p-6">
                    <Empty
                      title="No drawings yet"
                      sub="Place cabinets in the assembly grid, then click Generate Drawings to produce the 6-sheet A3 CAD pack."
                      icon={<FileText size={26} />}
                    />
                  </div>
                ) : (
                  <>
                    {(capturesStale || !activeCaptures?.isoPng) && (
                      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-amber-300/70 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-3 py-1.5 text-[11.5px] text-amber-900 dark:text-amber-200">
                        <span>
                          {!activeCaptures?.isoPng
                            ? "2D vector sheets (2–4) are live. Click Generate Drawings to capture real 3D renders for Sheets 1, 5 & 6."
                            : "Dimensions changed — 2D sheets (2–4) updated live. Refresh 3D renders for Sheets 1, 5 & 6."}
                        </span>
                        <Btn size="sm" variant="default" onClick={handleGenerateDrawings}>
                          <RefreshCw size={11} /> Refresh 3D Captures
                        </Btn>
                      </div>
                    )}

                    <div className="flex flex-1 min-h-0 flex-col md:flex-row lg:overflow-hidden">
                      {/* Sheet rail 1..6 */}
                      <div className="shrink-0 md:w-[196px] flex md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto border-b md:border-b-0 md:border-r border-slate-300/80 dark:border-white/[0.08] bg-white/90 dark:bg-[#0b121e] p-2">
                        {drawingSheets.map((sheet, idx) => {
                          const isAct = idx === activeSheetIdx;
                          return (
                            <button
                              key={sheet.id}
                              type="button"
                              onClick={() => setActiveSheetIdx(idx)}
                              className={`min-w-[145px] md:min-w-0 w-full text-left rounded-[5px] border px-2.5 py-2 transition-colors ${
                                isAct
                                  ? "border-sky-600 bg-sky-50 dark:border-sky-400 dark:bg-sky-400/12"
                                  : "border-slate-200 dark:border-white/[0.08] hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-mono text-[10px] font-bold text-sky-700 dark:text-sky-300">
                                  SHEET {sheet.sheetNumber}/6
                                </span>
                                <span className="font-mono text-[9.5px] text-ink-400">
                                  {sheet.scaleLabel}
                                </span>
                              </div>
                              <div className="mt-0.5 truncate text-[11.5px] font-semibold text-ink-100">
                                {sheet.title}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* A3 white paper preview stage */}
                      <div className="flex-1 min-h-0 overflow-auto p-3 sm:p-5 flex items-start justify-center">
                        {currentSheet && (
                          <div className="w-full max-w-[1220px] aspect-[1680/1188] rounded-[4px] bg-white shadow-lg border border-slate-300 overflow-hidden">
                            <img
                              alt={`${currentSheet.title} — A3 CAD sheet`}
                              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(currentSheet.svg)}`}
                              className="w-full h-full object-contain block"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {/* RIGHT INSPECTOR: Overall bounds, shape, gaps/alignment, selected unit spans & neighbor links */}
      {activeRun && assembly && multi && (
        <aside className="w-full lg:w-[276px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0b121e] overflow-y-auto p-3 space-y-4">
          {/* Overall Assembly Dimensions */}
          <div>
            <div className="text-[11.5px] font-semibold text-ink-200 mb-2">
              {multi.shape === "straight" ? "Total Assembly" : `Total Room (${shapeDisplayLabel(multi.shape)})`}
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] py-2 px-1">
                <div className="text-[10px] text-ink-400">Width</div>
                <div className="font-mono tabular-nums text-[12.5px] font-bold text-ink-100">
                  {multi.roomBounds.totalW}
                </div>
              </div>
              <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] py-2 px-1">
                <div className="text-[10px] text-ink-400">Height</div>
                <div className="font-mono tabular-nums text-[12.5px] font-bold text-ink-100">
                  {multi.roomBounds.totalH}
                </div>
              </div>
              <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] py-2 px-1">
                <div className="text-[10px] text-ink-400">Depth</div>
                <div className="font-mono tabular-nums text-[12.5px] font-bold text-ink-100">
                  {multi.roomBounds.totalD}
                </div>
              </div>
            </div>
            <div className="mt-1.5 text-[10.5px] font-mono tabular-nums text-ink-400">
              Board {multi.thicknessSummary.bodyThk} · Back {multi.thicknessSummary.backThk} · MDF {multi.thicknessSummary.mdfThk} mm
            </div>
            {multi.shape !== "straight" && (
              <div className="mt-1 text-[10.5px] font-mono tabular-nums text-ink-400">
                B {multi.roomBounds.backLen} · {multi.activeWalls.includes("left") ? `L ${multi.roomBounds.leftLen}` : ""}{multi.activeWalls.includes("left") && multi.activeWalls.includes("right") ? " · " : ""}{multi.activeWalls.includes("right") ? `R ${multi.roomBounds.rightLen}` : ""} mm
              </div>
            )}
          </div>

          {/* Room Shape (Straight / L-Shape / U-Shape) */}
          <div className="space-y-2 border-t border-slate-200 dark:border-white/[0.08] pt-3">
            <div className="text-[11.5px] font-semibold text-ink-200">Kitchen Plan Shape</div>
            <div className="grid grid-cols-2 gap-1">
              {([
                { id: "straight", label: "Straight" },
                { id: "l-left", label: "L-Shape Left" },
                { id: "l-right", label: "L-Shape Right" },
                { id: "u-shape", label: "U-Shape" },
              ] as { id: AssemblyShape; label: string }[]).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    updateRun(activeRun.id, (r) => ({ ...r, shape: opt.id }));
                    if (!getActiveWallsForShape(opt.id).includes(activeWall)) {
                      setActiveWall("back");
                    }
                  }}
                  className={`rounded-[4px] border py-1.5 px-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    activeShape === opt.id
                      ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950"
                      : "border-slate-300 dark:border-white/[0.12] text-ink-300 hover:text-ink-100"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {activeShape !== "straight" && (
              <Field label="Corner gap / filler mm">
                <Num
                  value={activeRun.cornerGapMm ?? 0}
                  min={0}
                  max={300}
                  onChange={(v) => updateRun(activeRun.id, (r) => ({ ...r, cornerGapMm: Math.max(0, v) }))}
                />
              </Field>
            )}
          </div>

          {/* Layout & Gaps */}
          <div className="space-y-2.5 border-t border-slate-200 dark:border-white/[0.08] pt-3">
            <div className="text-[11.5px] font-semibold text-ink-200">Grid & Alignment</div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Default col gap mm">
                <Num
                  value={activeRun.colGapMm ?? 0}
                  min={0}
                  max={500}
                  onChange={(v) => updateRun(activeRun.id, (r) => ({ ...r, colGapMm: Math.max(0, v) }))}
                />
              </Field>
              <Field label="Row gap mm">
                <Num
                  value={activeRun.defaultRowGapMm ?? 0}
                  min={0}
                  max={1500}
                  onChange={(v) => updateRun(activeRun.id, (r) => ({ ...r, defaultRowGapMm: Math.max(0, v) }))}
                />
              </Field>
            </div>

            {assembly.colGapsResolved.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10.5px] font-medium text-ink-300">Internal Gaps (per boundary)</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {assembly.colGapsResolved.map((gapVal, bIdx) => (
                    <Field key={bIdx} label={`Gap C${bIdx + 1}–C${bIdx + 2} mm`}>
                      <Num
                        value={activeRun.colGapsMm?.[bIdx] ?? gapVal}
                        min={0}
                        max={500}
                        onChange={(v) =>
                          updateRun(activeRun.id, (r) => ({
                            ...r,
                            colGapsMm: { ...(r.colGapsMm ?? {}), [bIdx]: Math.max(0, v) },
                          }))
                        }
                      />
                    </Field>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <Field label="Left end clear. mm">
                <Num
                  value={activeRun.leftEndClearanceMm ?? 0}
                  min={0}
                  max={1000}
                  onChange={(v) => updateRun(activeRun.id, (r) => ({ ...r, leftEndClearanceMm: Math.max(0, v) }))}
                />
              </Field>
              <Field label="Right end clear. mm">
                <Num
                  value={activeRun.rightEndClearanceMm ?? 0}
                  min={0}
                  max={1000}
                  onChange={(v) => updateRun(activeRun.id, (r) => ({ ...r, rightEndClearanceMm: Math.max(0, v) }))}
                />
              </Field>
            </div>

            <Field label="Installation opening override (mm, 0=auto)">
              <Num
                value={activeRun.installationOpeningMm ?? 0}
                min={0}
                max={20000}
                onChange={(v) =>
                  updateRun(activeRun.id, (r) => ({
                    ...r,
                    installationOpeningMm: v > 0 ? v : undefined,
                  }))
                }
              />
            </Field>

            <div className="rounded border border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#08101c] p-2 text-[10.5px] font-mono space-y-0.5 text-ink-300">
              <div className="flex justify-between"><span>Cabinet widths:</span><span className="text-ink-100">{Math.round(assembly.totalCabinetWidthsMm)} mm</span></div>
              <div className="flex justify-between"><span>Internal gaps:</span><span className="text-ink-100">{Math.round(assembly.totalInternalGapsMm)} mm</span></div>
              <div className="flex justify-between font-semibold"><span>Cabinet span:</span><span className="text-sky-700 dark:text-sky-400">{Math.round(assembly.occupiedSpanMm)} mm</span></div>
              <div className="flex justify-between font-semibold"><span>Install opening:</span><span className={assembly.hasOpeningCollision ? "text-red-600 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}>{Math.round(assembly.installationOpeningMm)} mm</span></div>
              {assembly.hasOpeningCollision && (
                <div className="pt-1 text-[10px] font-sans font-semibold text-red-700 dark:text-red-300">
                  Collision: opening is {Math.round(assembly.openingDeficitMm)} mm smaller than occupied span.
                </div>
              )}
            </div>

            <div>
              <div className="text-[11px] text-ink-300 mb-1">Column alignment</div>
              <div className="grid grid-cols-3 gap-1">
                {(["left", "center", "right"] as GridColumnAlign[]).map((align) => (
                  <button
                    key={align}
                    type="button"
                    onClick={() => updateRun(activeRun.id, (r) => ({ ...r, columnAlign: align }))}
                    className={`rounded-[4px] border py-1 text-[11px] font-medium capitalize transition-colors ${
                      (activeRun.columnAlign ?? "left") === align
                        ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950"
                        : "border-slate-300 dark:border-white/[0.12] text-ink-300 hover:text-ink-100"
                    }`}
                  >
                    {align}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] text-ink-300 mb-1">Depth alignment</div>
              <div className="grid grid-cols-2 gap-1">
                {([
                  { id: "back", label: "Flush Back" },
                  { id: "front", label: "Flush Front" },
                  { id: "door-front", label: "Align Door Fronts" },
                  { id: "offset", label: "Custom Offset" },
                ] as { id: AssemblyDepthAlign; label: string }[]).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateRun(activeRun.id, (r) => ({ ...r, depthAlign: opt.id }))}
                    className={`rounded-[4px] border py-1 text-[10.5px] font-medium whitespace-nowrap transition-colors ${
                      (activeRun.depthAlign ?? "back") === opt.id
                        ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950"
                        : "border-slate-300 dark:border-white/[0.12] text-ink-300 hover:text-ink-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="mt-2">
                <div className="text-[11px] text-ink-300 mb-1">Depth alignment reference</div>
                <select
                  value={activeRun.depthAlignRef ?? ((activeRun.depthAlign ?? "back") === "front" || (activeRun.depthAlign ?? "back") === "door-front" ? "assembly-front" : "assembly-back")}
                  onChange={(e) =>
                    updateRun(activeRun.id, (r) => ({
                      ...r,
                      depthAlignRef: e.target.value as DepthAlignReference,
                    }))
                  }
                  className="w-full rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#08101c] px-2 py-1 text-[11px] text-ink-100 focus:border-sky-500 focus:outline-none"
                >
                  <option value="assembly-back">Assembly Back (Z = 0)</option>
                  <option value="assembly-front">Assembly Front (Max Depth)</option>
                  <option value="column-bottom">Bottom Cabinet in Column</option>
                  <option value="adjacent">Adjacent Cabinet</option>
                  <option value="selected-ref">Selected Reference Cabinet</option>
                </select>
                {((activeRun.depthAlignRef ?? "assembly-back") === "adjacent" || (activeRun.depthAlignRef ?? "assembly-back") === "selected-ref") && assembly.units.length > 0 && (
                  <select
                    value={activeRun.depthAlignRefCabinetId ?? ""}
                    onChange={(e) =>
                      updateRun(activeRun.id, (r) => ({
                        ...r,
                        depthAlignRefCabinetId: e.target.value || undefined,
                      }))
                    }
                    className="mt-1.5 w-full rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#08101c] px-2 py-1 text-[11px] text-ink-100 focus:border-sky-500 focus:outline-none"
                  >
                    <option value="">Nearest Neighbor (Auto)</option>
                    {assembly.units
                      .filter((u, idx, arr) => arr.findIndex((x) => x.cabinetId === u.cabinetId) === idx)
                      .map((u) => (
                        <option key={u.cabinetId} value={u.cabinetId}>
                          {u.tag} · {u.cabinet.name} ({u.depth}mm)
                        </option>
                      ))}
                  </select>
                )}
              </div>
              {(activeRun.depthAlign ?? "back") === "offset" && (
                <div className="mt-2 space-y-2">
                  <Field label="Default depth offset (mm)">
                    <Num
                      value={activeRun.customDepthOffsetMm ?? 0}
                      min={-500}
                      max={1000}
                      onChange={(v) => updateRun(activeRun.id, (r) => ({ ...r, customDepthOffsetMm: Math.round(v) }))}
                    />
                  </Field>
                  {activeCabId && (
                    <Field label="Selected cabinet Z offset (mm)">
                      <Num
                        value={activeRun.depthOffsetsByCabinetId?.[activeCabId] ?? activeRun.customDepthOffsetMm ?? 0}
                        min={-500}
                        max={1000}
                        onChange={(v) =>
                          updateRun(activeRun.id, (r) => ({
                            ...r,
                            depthOffsetsByCabinetId: {
                              ...(r.depthOffsetsByCabinetId ?? {}),
                              [activeCabId]: Math.round(v),
                            },
                          }))
                        }
                      />
                    </Field>
                  )}
                </div>
              )}
              <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-white/[0.08] space-y-1.5">
                <label className="flex items-center gap-2 text-[11.5px] text-ink-200 cursor-pointer">
                  <input
                    type="checkbox"
                    className="chk"
                    checked={activeRun.expandQuantities !== false}
                    onChange={(e) =>
                      updateRun(activeRun.id, (r) => ({ ...r, expandQuantities: e.target.checked }))
                    }
                  />
                  Expand quantities visually
                </label>
                {activeRun.expandQuantities !== false && (
                  <Field label="Qty instance spacing (mm)">
                    <Num
                      value={activeRun.quantitySpacingMm ?? 0}
                      min={0}
                      max={300}
                      onChange={(v) =>
                        updateRun(activeRun.id, (r) => ({ ...r, quantitySpacingMm: Math.max(0, Math.round(v)) }))
                      }
                    />
                  </Field>
                )}
              </div>
              {constructionColorMode && (
                <div className="mt-2.5 rounded-[5px] border border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/[0.08] p-2 space-y-1 text-[10.5px]">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-200">
                    <span className="inline-block h-2.5 w-2.5 rounded-[2px] border border-amber-700" style={{ backgroundColor: CONSTRUCTION_COLORS.overpass }} />
                    Amber — Overpass (Full Span)
                  </div>
                  <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                    <span className="inline-block h-2.5 w-2.5 rounded-[2px] border border-slate-700" style={{ backgroundColor: CONSTRUCTION_COLORS.inner }} />
                    Slate — Inner / Underpass
                  </div>
                  <div className="text-[10px] text-ink-400">Presentation only — materials unchanged.</div>
                </div>
              )}
            </div>

            <label className="flex items-center gap-2 text-[11.5px] text-ink-200 cursor-pointer pt-0.5">
              <input
                type="checkbox"
                className="chk"
                checked={activeRun.preserveEmptyCells ?? true}
                onChange={(e) =>
                  updateRun(activeRun.id, (r) => ({ ...r, preserveEmptyCells: e.target.checked }))
                }
              />
              Preserve empty grid cells
            </label>

            {(activeRun.preserveEmptyCells ?? true) && (
              <div className="grid grid-cols-2 gap-2">
                <Field label="Empty col mm">
                  <Num
                    value={activeRun.emptyColWidthMm ?? 600}
                    min={100}
                    max={2400}
                    onChange={(v) => updateRun(activeRun.id, (r) => ({ ...r, emptyColWidthMm: Math.max(100, v) }))}
                  />
                </Field>
                <Field label="Empty row mm">
                  <Num
                    value={activeRun.emptyRowHeightMm ?? 600}
                    min={100}
                    max={2400}
                    onChange={(v) => updateRun(activeRun.id, (r) => ({ ...r, emptyRowHeightMm: Math.max(100, v) }))}
                  />
                </Field>
              </div>
            )}
          </div>

          {/* Selected Unit Inspector */}
          {selectedUnit && (
            <div className="space-y-2.5 border-t border-slate-200 dark:border-white/[0.08] pt-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11.5px] font-semibold text-ink-100 truncate">
                    {selectedUnit.tag} · {selectedUnit.cabinet.name}
                  </div>
                  <div className="text-[10.5px] font-mono tabular-nums text-ink-400">
                    {selectedUnit.width} × {selectedUnit.height} × {selectedUnit.depth} mm
                  </div>
                </div>
                <Btn
                  size="sm"
                  variant="ok"
                  onClick={() => {
                    onSelectCabinet?.(selectedUnit.cabinetId);
                    onEditCabinet(selectedUnit.cabinetId);
                  }}
                >
                  <PencilRuler size={11} /> Edit
                </Btn>
              </div>

              <Field label="Callout tag">
                <input
                  type="text"
                  value={activeRun.labelsByCabinetId?.[selectedUnit.cabinetId] ?? ""}
                  placeholder={`C${selectedUnit.index}`}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateRun(activeRun.id, (r) => {
                      const next = { ...(r.labelsByCabinetId ?? {}) };
                      if (val.trim()) next[selectedUnit.cabinetId] = val;
                      else delete next[selectedUnit.cabinetId];
                      return { ...r, labelsByCabinetId: next };
                    });
                  }}
                  className="w-full rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#08101c] px-2 py-1 text-[12px] font-mono text-ink-100 focus:border-sky-500 focus:outline-none"
                />
              </Field>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="text-[10.5px] text-ink-400 mb-1">Col span</div>
                  <div className="flex items-center justify-between rounded-[4px] border border-slate-300 dark:border-white/[0.12] px-1 py-0.5">
                    <button
                      type="button"
                      disabled={selectedUnit.colSpan <= 1}
                      onClick={() => handleChangeSpan(selectedUnit.cabinetId, selectedUnit.rowSpan, selectedUnit.colSpan - 1)}
                      className="p-1 text-ink-300 disabled:opacity-35 hover:text-ink-100"
                      aria-label="Decrease column span"
                    >
                      <Minus size={11} />
                    </button>
                    <span className="font-mono text-[12px] font-semibold text-ink-100">{selectedUnit.colSpan}</span>
                    <button
                      type="button"
                      onClick={() => handleChangeSpan(selectedUnit.cabinetId, selectedUnit.rowSpan, selectedUnit.colSpan + 1)}
                      className="p-1 text-ink-300 hover:text-ink-100"
                      aria-label="Increase column span"
                    >
                      <Plus size={11} />
                    </button>
                  </div>
                </div>
                <div>
                  <div className="text-[10.5px] text-ink-400 mb-1">Row span</div>
                  <div className="flex items-center justify-between rounded-[4px] border border-slate-300 dark:border-white/[0.12] px-1 py-0.5">
                    <button
                      type="button"
                      disabled={selectedUnit.rowSpan <= 1}
                      onClick={() => handleChangeSpan(selectedUnit.cabinetId, selectedUnit.rowSpan - 1, selectedUnit.colSpan)}
                      className="p-1 text-ink-300 disabled:opacity-35 hover:text-ink-100"
                      aria-label="Decrease row span"
                    >
                      <Minus size={11} />
                    </button>
                    <span className="font-mono text-[12px] font-semibold text-ink-100">{selectedUnit.rowSpan}</span>
                    <button
                      type="button"
                      onClick={() => handleChangeSpan(selectedUnit.cabinetId, selectedUnit.rowSpan + 1, selectedUnit.colSpan)}
                      className="p-1 text-ink-300 hover:text-ink-100"
                      aria-label="Increase row span"
                    >
                      <Plus size={11} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="text-[10.5px] font-mono tabular-nums text-ink-400 space-y-0.5">
                <div>Pos: X {selectedUnit.x} · Y {selectedUnit.y} · Z {selectedUnit.z} mm</div>
                <div>
                  Internal: {selectedUnit.geometry.shelves.length} shelves · {selectedUnit.geometry.drawers.length} drawers · {selectedUnit.geometry.verticalDividers.length} div
                </div>
                <div>
                  Kick {selectedUnit.geometry.kickHeight} · Back {selectedUnit.geometry.backThk} · Qty {Math.max(1, selectedUnit.cabinet.qty || 1)} · {selectedUnit.geometry.partCount} parts
                </div>
              </div>

              <Btn size="sm" variant="default" className="w-full justify-center" onClick={() => openMoveToWallModal(selectedUnit.cabinetId)}>
                <ArrowRightLeft size={12} /> Move to Wall…
              </Btn>

              {moveModalCabId === selectedUnit.cabinetId && (
                <div className="rounded-[5px] border border-sky-500/50 bg-sky-50/70 dark:bg-sky-500/[0.08] p-2.5 space-y-2">
                  <div className="text-[11px] font-semibold text-ink-100">Destination Wall</div>
                  <div className="grid grid-cols-3 gap-1">
                    {(["back", "left", "right"] as AssemblyWallId[]).map((wid) => (
                      <button
                        key={wid}
                        type="button"
                        onClick={() => setMoveTargetWall(wid)}
                        className={`rounded-[4px] border py-1 text-[10.5px] font-medium capitalize transition-colors ${
                          moveTargetWall === wid
                            ? "border-sky-600 bg-sky-600 text-white"
                            : "border-slate-300 dark:border-white/[0.12] text-ink-200 hover:bg-white/60 dark:hover:bg-white/[0.06]"
                        }`}
                      >
                        {wid}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Field label="Row (1=floor)">
                      <Num
                        value={moveTargetRow + 1}
                        min={1}
                        max={6}
                        onChange={(v) => setMoveTargetRow(Math.max(0, Math.round(v) - 1))}
                      />
                    </Field>
                    <Field label="Column">
                      <Num
                        value={moveTargetCol + 1}
                        min={1}
                        max={12}
                        onChange={(v) => setMoveTargetCol(Math.max(0, Math.round(v) - 1))}
                      />
                    </Field>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Btn size="sm" variant="primary" className="flex-1 justify-center" onClick={confirmMoveToWall}>
                      Confirm
                    </Btn>
                    <Btn size="sm" variant="ghost" onClick={() => setMoveModalCabId(null)}>
                      Cancel
                    </Btn>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Studio Presentation Doors & Cover Panels (Strictly Presentation-Only) */}
          <div className="space-y-2 border-t border-slate-200 dark:border-white/[0.08] pt-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11.5px] font-semibold text-ink-200">Studio Doors &amp; Covers</div>
              <span className="text-[9.5px] font-mono text-ink-400">Zero CNC edits</span>
            </div>
            <label className="flex items-center gap-2 text-[11px] text-ink-200 cursor-pointer">
              <input
                type="checkbox"
                className="chk"
                checked={Boolean(activeRun.hideStudioDoors)}
                onChange={(e) => updateRun(activeRun.id, (r) => ({ ...r, hideStudioDoors: e.target.checked }))}
              />
              Hide Studio doors (show cabinet internals)
            </label>

            {/* Quick Add Doors / Covers */}
            <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-ink-900/40 p-2 space-y-1.5">
              <div className="grid grid-cols-2 gap-1">
                <Btn
                  size="sm"
                  variant="default"
                  onClick={() =>
                    handleAddStudioElement(
                      newStudioDoorStyle === "black-frame-glass" ? "black-frame-glass" : "hinged-door",
                      activeCabId ? [activeCabId] : [],
                    )
                  }
                >
                  <Plus size={11} /> Add Doors
                </Btn>
                <select
                  value={newStudioElKind}
                  aria-label="Studio element type"
                  onChange={(e) => {
                    const k = e.target.value as StudioPresentationElementKind;
                    setNewStudioElKind(k);
                    if (k === "black-frame-glass") setNewStudioDoorStyle("black-frame-glass");
                  }}
                  className="w-full rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#08101c] px-1.5 py-1 text-[10.5px] text-ink-100 focus:border-sky-500 focus:outline-none"
                >
                  <option value="hinged-door">Hinged Door</option>
                  <option value="sliding-door">Sliding Door</option>
                  <option value="black-frame-glass">Black Frame Glass</option>
                  <option value="side-cover-l">Left Side Cover</option>
                  <option value="side-cover-r">Right Side Cover</option>
                  <option value="top-cover">Top Cover</option>
                  <option value="bottom-cover">Bottom Cover</option>
                  <option value="back-cover">Back Cover</option>
                  <option value="filler">Filler Strip</option>
                  <option value="end-panel">End Panel</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-1 text-[10px]">
                <select
                  aria-label="New door style"
                  value={newStudioDoorStyle}
                  onChange={(e) => setNewStudioDoorStyle(e.target.value as StudioDoorStyle)}
                  className="rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#08101c] px-1.5 py-1 text-[10px] text-ink-100"
                >
                  <option value="standard-mdf">Standard MDF</option>
                  <option value="black-frame-glass">Black Frame Glass</option>
                  <option value="engraved-mdf">Engraved MDF</option>
                  <option value="finger-pull-mdf">Finger Pull (C-Ch)</option>
                </select>
                <select
                  aria-label="Panel count"
                  value={newStudioDoorCount}
                  onChange={(e) => setNewStudioDoorCount(Number(e.target.value))}
                  className="rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#08101c] px-1.5 py-1 text-[10px] text-ink-100"
                >
                  <option value={0}>Panels: Auto</option>
                  <option value={1}>1 Panel</option>
                  <option value={2}>2 Panels</option>
                  <option value={3}>3 Panels</option>
                  <option value={4}>4 Panels</option>
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newStudioElLabel}
                  placeholder="Optional label"
                  onChange={(e) => setNewStudioElLabel(e.target.value)}
                  className="min-w-0 flex-1 rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#08101c] px-2 py-1 text-[10.5px] text-ink-100 focus:border-sky-500 focus:outline-none"
                />
                <Btn size="sm" variant="default" onClick={() => handleAddStudioElement()}>
                  <Plus size={11} /> Add
                </Btn>
              </div>
              <div className="text-[9.5px] text-ink-400">
                {selectedUnit ? `Targets ${selectedUnit.tag} on ${wallDisplayName(effectiveWall)} · auto-fits carcass front.` : `Spans full ${wallDisplayName(effectiveWall)} · auto-fits carcass front.`}
              </div>
            </div>

            {/* Active Studio Elements List + In-Place Editor */}
            {(activeRun.studioElements ?? []).length > 0 && (
              <div className="space-y-1.5 pt-0.5">
                <div className="space-y-1 max-h-[130px] overflow-y-auto">
                  {(activeRun.studioElements ?? []).map((el) => {
                    const solved = solvedStudioElements.find((s) => s.element.id === el.id);
                    const isSel = selectedStudioElId === el.id;
                    return (
                      <div
                        key={el.id}
                        onClick={() => setSelectedStudioElId(isSel ? null : el.id)}
                        className={`cursor-pointer rounded-[4px] border px-2 py-1 text-[10.5px] transition-colors ${
                          isSel
                            ? "border-sky-500 bg-sky-50/70 dark:bg-sky-500/10"
                            : "border-slate-200 dark:border-white/[0.08] hover:border-sky-400/60"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <label className="flex items-center gap-1.5 min-w-0 flex-1 cursor-pointer" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              className="chk"
                              checked={el.visible !== false}
                              onChange={(e) => patchStudioEl(el.id, { visible: e.target.checked })}
                            />
                            <span className="truncate font-semibold text-ink-100">{el.name}</span>
                          </label>
                          <button
                            type="button"
                            aria-label={`Remove ${el.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (selectedStudioElId === el.id) setSelectedStudioElId(null);
                              updateRun(activeRun.id, (r) => ({
                                ...r,
                                studioElements: (r.studioElements ?? []).filter((x) => x.id !== el.id),
                              }));
                            }}
                            className="text-ink-400 hover:text-red-500"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                        {solved && (
                          <div className="mt-0.5 pl-5 font-mono text-[9.5px] text-ink-400 truncate" title={solved.fitReadout}>
                            {solved.fitReadout}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Selected Element Quick-Fit & Parametric Controls */}
                {(() => {
                  const selEl = (activeRun.studioElements ?? []).find((x) => x.id === selectedStudioElId);
                  if (!selEl) return null;
                  const isDoorEl =
                    selEl.kind === "hinged-door" || selEl.kind === "sliding-door" || selEl.kind === "black-frame-glass";
                  const solvedSel = solvedStudioElements.find((s) => s.element.id === selEl.id);
                  const activeGroupCabIds = (() => {
                    if (!selectedUnit) return activeRun.cabinetIds ?? [];
                    const gid = selectedUnit.cabinet.groupId;
                    const wallUnits = multi?.walls[selEl.wall ?? effectiveWall]?.units ?? [];
                    const sameGroup = gid ? wallUnits.filter((u) => u.cabinet.groupId === gid).map((u) => u.cabinetId) : [];
                    return sameGroup.length > 0 ? sameGroup : wallUnits.map((u) => u.cabinetId);
                  })();

                  return (
                    <div className="rounded-[5px] border border-sky-500/35 bg-sky-50/40 dark:bg-sky-500/[0.06] p-2 space-y-1.5 text-[10px]">
                      <div className="font-semibold text-ink-100 truncate">Edit: {selEl.name}</div>
                      {solvedSel && (
                        <div className="rounded bg-white/80 dark:bg-ink-900/60 px-1.5 py-1 font-mono text-[9.5px] text-sky-900 dark:text-sky-200">
                          {solvedSel.fitReadout}
                        </div>
                      )}
                      {isDoorEl ? (
                        <>
                          <div className="grid grid-cols-2 gap-1">
                            <select
                              aria-label="Door style"
                              value={selEl.doorStyle ?? (selEl.kind === "black-frame-glass" ? "black-frame-glass" : "finger-pull-mdf")}
                              onChange={(e) => {
                                const st = e.target.value as StudioDoorStyle;
                                patchStudioEl(selEl.id, {
                                  doorStyle: st,
                                  kind: st === "black-frame-glass" ? "black-frame-glass" : selEl.kind === "black-frame-glass" ? "hinged-door" : selEl.kind,
                                });
                              }}
                              className="rounded border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#08101c] px-1 py-0.5 text-[10px] text-ink-100"
                            >
                              <option value="standard-mdf">Standard MDF</option>
                              <option value="black-frame-glass">Black Frame Glass</option>
                              <option value="engraved-mdf">Engraved MDF</option>
                              <option value="finger-pull-mdf">Finger Pull (C-Ch)</option>
                            </select>
                            <select
                              aria-label="Fit mode"
                              value={selEl.fitMode ?? "overlay"}
                              onChange={(e) => patchStudioEl(selEl.id, { fitMode: e.target.value as StudioDoorFitMode })}
                              className="rounded border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#08101c] px-1 py-0.5 text-[10px] text-ink-100"
                            >
                              <option value="overlay">Overlay</option>
                              <option value="inset">Inset</option>
                            </select>
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            <label className="flex flex-col gap-0.5 text-ink-300">
                              <span>Panels</span>
                              <Num className="!py-0.5 !px-1" min={1} max={8} value={selEl.doorCount ?? solvedSel?.panelCount ?? 2} onChange={(v) => patchStudioEl(selEl.id, { doorCount: Math.max(1, Math.round(v)) })} />
                            </label>
                            <label className="flex flex-col gap-0.5 text-ink-300">
                              <span>Gap mm</span>
                              <Num className="!py-0.5 !px-1" min={0} max={12} value={selEl.doorGapMm ?? settings.doorGap ?? 2} onChange={(v) => patchStudioEl(selEl.id, { doorGapMm: Math.max(0, v) })} />
                            </label>
                            <label className="flex flex-col gap-0.5 text-ink-300">
                              <span>Thk mm</span>
                              <Num className="!py-0.5 !px-1" min={4} max={40} value={selEl.thicknessMm ?? 18} onChange={(v) => patchStudioEl(selEl.id, { thicknessMm: Math.max(4, Math.round(v)) })} />
                            </label>
                            <label className="flex flex-col gap-0.5 text-ink-300">
                              <span>Width mm</span>
                              <Num className="!py-0.5 !px-1" min={20} max={6000} value={selEl.widthOverrideMm ?? Math.round(solvedSel?.width ?? 800)} onChange={(v) => patchStudioEl(selEl.id, { widthOverrideMm: Math.max(20, v), customDimensions: true })} />
                            </label>
                            <label className="flex flex-col gap-0.5 text-ink-300">
                              <span>Height mm</span>
                              <Num className="!py-0.5 !px-1" min={20} max={4000} value={selEl.heightOverrideMm ?? Math.round(solvedSel?.height ?? 2400)} onChange={(v) => patchStudioEl(selEl.id, { heightOverrideMm: Math.max(20, v), customDimensions: true })} />
                            </label>
                            <label className="flex flex-col gap-0.5 text-ink-300">
                              <span>Off Z</span>
                              <Num className="!py-0.5 !px-1" min={-200} max={200} value={selEl.offsetZMm ?? 0} onChange={(v) => patchStudioEl(selEl.id, { offsetZMm: v })} />
                            </label>
                          </div>
                          <label className="flex items-center gap-1.5 text-[10px] text-ink-200 cursor-pointer">
                            <input
                              type="checkbox"
                              className="chk"
                              checked={selEl.replaceExistingDoors !== false}
                              onChange={(e) => patchStudioEl(selEl.id, { replaceExistingDoors: e.target.checked })}
                            />
                            Replace original cabinet doors in preview
                          </label>
                          <div className="grid grid-cols-2 gap-1 pt-0.5">
                            <Btn size="sm" onClick={() => patchStudioEl(selEl.id, { offsetZMm: 0, fitMode: "overlay" })}>
                              Snap to Front
                            </Btn>
                            <Btn
                              size="sm"
                              onClick={() => {
                                if (!activeCabId) return emitToast("Select a cabinet first.", "warn");
                                patchStudioEl(selEl.id, { targetCabinetIds: [activeCabId], wall: effectiveWall, offsetXMm: 0, offsetYMm: 0, offsetZMm: 0 });
                              }}
                            >
                              Fit to Cabinet
                            </Btn>
                            <Btn
                              size="sm"
                              onClick={() =>
                                patchStudioEl(selEl.id, { targetCabinetIds: activeGroupCabIds, wall: effectiveWall, offsetXMm: 0, offsetYMm: 0, offsetZMm: 0 })
                              }
                            >
                              Fit to Group
                            </Btn>
                            <Btn
                              size="sm"
                              onClick={() =>
                                patchStudioEl(selEl.id, {
                                  offsetXMm: 0, offsetYMm: 0, offsetZMm: 0,
                                  widthOverrideMm: undefined, heightOverrideMm: undefined, depthOverrideMm: undefined,
                                  customDimensions: false,
                                  doorGapMm: settings.doorGap ?? 2, fitMode: "overlay",
                                })
                              }
                            >
                              Reset Size
                            </Btn>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="grid grid-cols-2 gap-1">
                            <select
                              aria-label="Cover width mode"
                              value={selEl.coverWidthMode ?? (selEl.customDimensions ? "custom" : "cabinet-span")}
                              onChange={(e) => {
                                const m = e.target.value as StudioCoverWidthMode;
                                patchStudioEl(selEl.id, {
                                  coverWidthMode: m,
                                  customDimensions: m === "custom" ? true : false,
                                  ...(m !== "custom" ? { widthOverrideMm: undefined } : {}),
                                });
                              }}
                              className="col-span-2 rounded border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#08101c] px-1 py-0.5 text-[10px] text-ink-100"
                            >
                              <option value="cabinet-span">Width: Cabinet Span (Auto-Fit)</option>
                              <option value="installation-opening">Width: Installation Opening</option>
                              <option value="custom">Width: Custom Locked</option>
                            </select>
                            <select
                              aria-label="Cover alignment"
                              value={selEl.coverAlign ?? "flush-back-to-door"}
                              onChange={(e) => patchStudioEl(selEl.id, { coverAlign: e.target.value as StudioCoverAlign })}
                              className="col-span-2 rounded border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#08101c] px-1 py-0.5 text-[10px] text-ink-100"
                            >
                              <option value="flush-back-to-door">Flush Back → Door Front (Default)</option>
                              <option value="flush-back-to-carcass">Flush Back → Carcass Front</option>
                              <option value="flush-front">Flush Front (Lock Front)</option>
                              <option value="flush-back">Flush Back (Lock Rear)</option>
                            </select>
                            <label className="flex flex-col gap-0.5 text-ink-300">
                              <span>Left Ovh mm</span>
                              <Num className="!py-0.5 !px-1" min={0} max={300} value={selEl.leftOverhangMm ?? selEl.overhangMm ?? 0} onChange={(v) => patchStudioEl(selEl.id, { leftOverhangMm: Math.max(0, v) })} />
                            </label>
                            <label className="flex flex-col gap-0.5 text-ink-300">
                              <span>Right Ovh mm</span>
                              <Num className="!py-0.5 !px-1" min={0} max={300} value={selEl.rightOverhangMm ?? selEl.overhangMm ?? 0} onChange={(v) => patchStudioEl(selEl.id, { rightOverhangMm: Math.max(0, v) })} />
                            </label>
                            <label className="flex flex-col gap-0.5 text-ink-300">
                              <span>Front Ovh mm</span>
                              <Num className="!py-0.5 !px-1" min={0} max={300} value={selEl.frontOverhangMm ?? selEl.overhangMm ?? 0} onChange={(v) => patchStudioEl(selEl.id, { frontOverhangMm: Math.max(0, v) })} />
                            </label>
                            <label className="flex flex-col gap-0.5 text-ink-300">
                              <span>Back Ovh mm</span>
                              <Num className="!py-0.5 !px-1" min={0} max={300} value={selEl.backOverhangMm ?? 0} onChange={(v) => patchStudioEl(selEl.id, { backOverhangMm: Math.max(0, v) })} />
                            </label>
                            <label className="flex flex-col gap-0.5 text-ink-300">
                              <span>Reveal mm</span>
                              <Num className="!py-0.5 !px-1" min={0} max={60} value={selEl.revealMm ?? 0} onChange={(v) => patchStudioEl(selEl.id, { revealMm: Math.max(0, v) })} />
                            </label>
                            <label className="flex flex-col gap-0.5 text-ink-300">
                              <span>Thk mm</span>
                              <Num className="!py-0.5 !px-1" min={8} max={60} value={selEl.thicknessMm ?? 18} onChange={(v) => patchStudioEl(selEl.id, { thicknessMm: Math.max(8, Math.round(v)) })} />
                            </label>
                            <label className="flex flex-col gap-0.5 text-ink-300">
                              <span>Width mm</span>
                              <Num className="!py-0.5 !px-1" min={4} max={6000} value={selEl.widthOverrideMm ?? Math.round(solvedSel?.width ?? 600)} onChange={(v) => patchStudioEl(selEl.id, { widthOverrideMm: Math.max(4, v), customDimensions: true, coverWidthMode: "custom" })} />
                            </label>
                            <label className="flex flex-col gap-0.5 text-ink-300">
                              <span>Depth mm</span>
                              <Num className="!py-0.5 !px-1" min={4} max={2000} value={selEl.depthOverrideMm ?? Math.round(solvedSel?.depth ?? 600)} onChange={(v) => patchStudioEl(selEl.id, { depthOverrideMm: Math.max(4, v), customDimensions: true })} />
                            </label>
                            <label className="flex flex-col gap-0.5 text-ink-300">
                              <span>Off X mm</span>
                              <Num className="!py-0.5 !px-1" min={-500} max={500} value={selEl.offsetXMm ?? 0} onChange={(v) => patchStudioEl(selEl.id, { offsetXMm: v })} />
                            </label>
                            <label className="flex flex-col gap-0.5 text-ink-300">
                              <span>Off Y / Z mm</span>
                              <div className="flex gap-1">
                                <Num className="!py-0.5 !px-1 w-1/2" min={-500} max={500} value={selEl.offsetYMm ?? 0} onChange={(v) => patchStudioEl(selEl.id, { offsetYMm: v })} />
                                <Num className="!py-0.5 !px-1 w-1/2" min={-200} max={200} value={selEl.offsetZMm ?? 0} onChange={(v) => patchStudioEl(selEl.id, { offsetZMm: v })} />
                              </div>
                            </label>
                            {selEl.kind === "filler" && (
                              <select
                                aria-label="Filler side"
                                value={selEl.fillerSide ?? "right"}
                                onChange={(e) => patchStudioEl(selEl.id, { fillerSide: e.target.value as "left" | "right" })}
                                className="col-span-2 rounded border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#08101c] px-1 py-0.5 text-[10px] text-ink-100"
                              >
                                <option value="left">Left Side</option>
                                <option value="right">Right Side</option>
                              </select>
                            )}
                          </div>
                          {solvedSel?.unselectedIntermediateTags && solvedSel.unselectedIntermediateTags.length > 0 && (
                            <div className="rounded bg-amber-100/80 dark:bg-amber-500/15 px-1.5 py-1 text-[9.5px] font-semibold text-amber-800 dark:text-amber-300">
                              Non-adjacent span crosses unselected cabinet(s): {solvedSel.unselectedIntermediateTags.join(", ")}.
                            </div>
                          )}
                          {solvedSel?.clearanceCollision?.hasCollision && (
                            <div className="rounded bg-amber-100/90 dark:bg-amber-500/20 px-1.5 py-1 text-[9.5px] font-semibold text-amber-900 dark:text-amber-200 space-y-1">
                              <div>
                                Overhang exceeds end clearance (L +{Math.round(solvedSel.clearanceCollision.leftExceedMm)}mm, R +{Math.round(solvedSel.clearanceCollision.rightExceedMm)}mm).
                              </div>
                              <label className="flex items-center gap-1 cursor-pointer font-normal">
                                <input
                                  type="checkbox"
                                  className="chk"
                                  checked={Boolean(selEl.allowExceedOpening)}
                                  onChange={(e) => patchStudioEl(selEl.id, { allowExceedOpening: e.target.checked })}
                                />
                                Allow overhang past opening
                              </label>
                            </div>
                          )}
                          {solvedSel?.isCustomDimensions && (
                            <div className="rounded bg-amber-100/80 dark:bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-800 dark:text-amber-300">
                              Custom dimensions locked — resize won&apos;t overwrite.
                            </div>
                          )}
                          <div className="grid grid-cols-3 gap-1 pt-0.5">
                            <Btn
                              size="sm"
                              onClick={() =>
                                patchStudioEl(selEl.id, {
                                  coverAlign: "flush-back-to-door",
                                  coverWidthMode: "cabinet-span",
                                  widthOverrideMm: undefined, heightOverrideMm: undefined, depthOverrideMm: undefined,
                                  customDimensions: false, revealMm: 0, overhangMm: 0,
                                  leftOverhangMm: undefined, rightOverhangMm: undefined,
                                  frontOverhangMm: undefined, backOverhangMm: undefined,
                                  allowExceedOpening: false,
                                  offsetXMm: 0, offsetYMm: 0, offsetZMm: 0,
                                })
                              }
                            >
                              Reset Auto-Fit
                            </Btn>
                            <Btn
                              size="sm"
                              onClick={() => {
                                if (!activeCabId) return emitToast("Select a cabinet first.", "warn");
                                patchStudioEl(selEl.id, { targetCabinetIds: [activeCabId], wall: effectiveWall, customDimensions: false, widthOverrideMm: undefined, heightOverrideMm: undefined, depthOverrideMm: undefined });
                              }}
                            >
                              Fit Cab
                            </Btn>
                            <Btn
                              size="sm"
                              onClick={() =>
                                patchStudioEl(selEl.id, { targetCabinetIds: [], wall: effectiveWall, customDimensions: false, widthOverrideMm: undefined, heightOverrideMm: undefined, depthOverrideMm: undefined })
                              }
                            >
                              Fit All
                            </Btn>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Drawing Notes */}
          <div className="border-t border-slate-200 dark:border-white/[0.08] pt-3">
            <Field label="Drawing notes (A3 title block)">
              <textarea
                rows={2}
                value={activeRun.drawingNotes ?? ""}
                placeholder="Site finish, scribe allowance, wall anchor notes…"
                onChange={(e) => updateRun(activeRun.id, (r) => ({ ...r, drawingNotes: e.target.value }))}
                className="w-full rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#08101c] px-2 py-1 text-[11.5px] text-ink-100 focus:border-sky-500 focus:outline-none resize-none"
              />
            </Field>
          </div>

          {/* Documentation Completeness Checker & Workshop Manual Gate */}
          {docPackage && docValidation && (
            <div className="border-t border-slate-200 dark:border-white/[0.08] pt-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11.5px] font-semibold text-ink-100">Workshop Documentation Gate</div>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    docValidation.status === "PASS"
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                      : docValidation.status === "WARNING"
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                        : "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300"
                  }`}
                >
                  {docValidation.status}
                </span>
              </div>
              <div className="text-[10px] font-mono text-ink-400">
                {docValidation.counts.panels} panels · {docValidation.counts.dimensions} dims · {docValidation.counts.sheets} A3 sheets · {docValidation.counts.fails} fail · {docValidation.counts.warnings} warn · sig {docValidation.signature.slice(0, 6)}
              </div>
              {docValidation.isOutdated && (
                <div className="rounded border border-amber-400/70 bg-amber-50 dark:bg-amber-500/15 px-2 py-1 text-[10px] font-semibold text-amber-900 dark:text-amber-200">
                  OUTDATED — Geometry changed since last Workshop-Ready export ({activeRun.lastValidatedExport?.revision}). Revalidate before exporting again.
                </div>
              )}
              <label className="flex items-center gap-1.5 text-[10.5px] text-ink-200 cursor-pointer">
                <input
                  type="checkbox"
                  className="chk"
                  checked={Boolean(activeRun.hardwareNotApplicable)}
                  onChange={(e) => updateRun(activeRun.id, (r) => ({ ...r, hardwareNotApplicable: e.target.checked }))}
                />
                No hardware required for this assembly (N/A)
              </label>
              {!activeRun.hardwareNotApplicable && docPackage.hardware.length > 0 && (
                <div className="space-y-1">
                  {docPackage.hardware.map((hw) => {
                    const existing = (activeRun.hardwareSpecs ?? []).find((x) => x.category === hw.category);
                    return (
                      <div key={hw.id} className="text-[10px] space-y-0.5">
                        <div className="flex items-center justify-between text-ink-300">
                          <span>{hw.label}</span>
                          <span className={hw.required ? "text-red-600 dark:text-red-400 font-semibold" : "text-amber-600 dark:text-amber-400"}>
                            {hw.required ? "REQ" : "OPT"}
                          </span>
                        </div>
                        <input
                          type="text"
                          value={existing?.spec ?? ""}
                          placeholder={hw.required ? "Enter spec to unlock Workshop-Ready…" : "Optional spec…"}
                          onChange={(e) => {
                            const specVal = e.target.value;
                            updateRun(activeRun.id, (r) => {
                              const prev = r.hardwareSpecs ?? [];
                              const rest = prev.filter((x) => x.category !== hw.category);
                              return {
                                ...r,
                                hardwareSpecs: specVal.trim()
                                  ? [...rest, { id: hw.id, category: hw.category, label: hw.label, spec: specVal, required: hw.required }]
                                  : rest,
                              };
                            });
                          }}
                          className="w-full rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#08101c] px-2 py-1 text-[10.5px] text-ink-100"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
              {docValidation.issues.length > 0 && (
                <ul className="max-h-[150px] overflow-y-auto space-y-1 text-[10px] border border-slate-200 dark:border-white/[0.08] rounded p-1.5 bg-slate-50 dark:bg-ink-900/50">
                  {docValidation.issues.map((iss, idx) => (
                    <li key={idx} className={iss.severity === "FAIL" ? "text-red-700 dark:text-red-300" : "text-amber-700 dark:text-amber-300"}>
                      <div><strong>[{iss.severity}{iss.nonBlocking ? " · NON-BLOCKING" : ""}]</strong> {iss.message}</div>
                      {iss.severity === "WARNING" && (
                        <label className="mt-0.5 inline-flex items-center gap-1 cursor-pointer text-[9.5px] text-ink-300">
                          <input
                            type="checkbox"
                            className="chk"
                            checked={Boolean((activeRun.nonBlockingWarningCodes ?? []).includes(iss.code))}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              updateRun(activeRun.id, (r) => {
                                const cur = new Set(r.nonBlockingWarningCodes ?? []);
                                if (checked) cur.add(iss.code);
                                else cur.delete(iss.code);
                                return { ...r, nonBlockingWarningCodes: Array.from(cur) };
                              });
                            }}
                          />
                          Classify warning as non-blocking
                        </label>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <div className="grid grid-cols-1 gap-1.5">
                <Btn
                  size="sm"
                  variant="primary"
                  disabled={!docValidation.canExportWorkshopReady}
                  onClick={() => {
                    try {
                      const html = buildWorkshopManualHtml(docPackage, "workshop", {
                        frontPng: activeHtmlReport?.fourViews.frontPng,
                        frontNoDoorsPng: activeHtmlReport?.fourViews.frontNoDoorsPng,
                        isoPng: activeHtmlReport?.fourViews.isoPng,
                        explodedPng: activeCaptures?.explodedPng,
                        xrayPng: activeCaptures?.xrayPng,
                      });
                      updateRun(activeRun.id, (r) => ({
                        ...r,
                        lastValidatedExport: {
                          signature: docValidation.signature,
                          revision: docPackage.revision,
                          validatedAtIso: new Date().toISOString(),
                          status: "PASS",
                        },
                      }));
                      openAssemblyHtmlReport(html);
                      emitToast("Opened Workshop-Ready Manual (WORKSHOP-READY - VALIDATED).", "ok");
                    } catch (err) {
                      emitToast((err as Error).message, "err");
                    }
                  }}
                >
                  Workshop-Ready Manual (A3 PDF/HTML)
                </Btn>
                <Btn
                  size="sm"
                  variant="default"
                  onClick={() => {
                    const html = buildWorkshopManualHtml(docPackage, "draft", {
                      frontPng: activeHtmlReport?.fourViews.frontPng,
                      frontNoDoorsPng: activeHtmlReport?.fourViews.frontNoDoorsPng,
                      isoPng: activeHtmlReport?.fourViews.isoPng,
                      explodedPng: activeCaptures?.explodedPng,
                      xrayPng: activeCaptures?.xrayPng,
                    });
                    openAssemblyHtmlReport(html);
                    emitToast("Opened DRAFT - INCOMPLETE DOCUMENTATION manual.", "warn");
                  }}
                >
                  Export Draft Manual (HTML / A3 PDF)
                </Btn>
              </div>
            </div>
          )}

          {/* Spatial Relationships */}
          {multi.allRelationshipLines.length > 0 && (
            <div className="border-t border-slate-200 dark:border-white/[0.08] pt-3">
              <div className="text-[11.5px] font-semibold text-ink-200 mb-1.5">Neighbor &amp; Corner Links</div>
              <ul className="space-y-1 text-[11px] font-mono text-ink-400 max-h-[160px] overflow-y-auto">
                {multi.allRelationshipLines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      )}
      </div>
      {/* Compact 3-Pane Status Bar */}
      <footer className="shrink-0 flex items-center justify-between gap-3 px-3 py-1 border-t border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#070d18] text-[10.5px] font-mono text-ink-300">
        <div className="flex items-center gap-3 truncate">
          <span className="truncate">
            <strong className="text-ink-100">Selected:</strong>{" "}
            {selectedStudioElId
              ? solvedStudioElements.find((s) => s.element.id === selectedStudioElId)?.element.name ?? "Studio element"
              : selectedUnit
                ? `${selectedUnit.tag} · ${selectedUnit.cabinet.name}`
                : activeRun
                  ? `${activeRun.name} (${multi?.worldUnits.length ?? 0} units)`
                  : "None"}
          </span>
          {selectedUnit && (
            <span className="text-sky-700 dark:text-sky-400">
              {Math.round(selectedUnit.width)}×{Math.round(selectedUnit.height)}×{Math.round(selectedUnit.depth)} mm
            </span>
          )}
          {!selectedUnit && multi && (
            <span className="text-ink-400">
              Run {multi.roomBounds.totalW}×{multi.roomBounds.totalH}×{multi.roomBounds.totalD} mm
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span>
            View: <strong className="text-ink-100 uppercase">{centerMode === "3d" ? view3dMode : centerMode}</strong>
          </span>
          <span>
            Wall: <strong className="text-ink-100 uppercase">{effectiveWall}</strong>
          </span>
          {docValidation && (
            <span
              className={`rounded px-1.5 py-0.2 font-bold ${
                docValidation.status === "PASS"
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                  : docValidation.status === "WARNING"
                    ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                    : "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300"
              }`}
            >
              DOCS: {docValidation.status}
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}
