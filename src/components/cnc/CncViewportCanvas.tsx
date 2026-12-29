import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as PointerEventType,
  type ReactNode,
} from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crosshair,
  Expand,
  FlipHorizontal,
  FlipVertical,
  GripHorizontal,
  ListOrdered,
  Lock,
  Magnet,
  Maximize2,
  Minimize2,
  Minus,
  Move,
  PanelLeft,
  PanelRight,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Scan,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
  Undo2,
  Unlock,
  X,
  Zap,
} from "lucide-react";
import type {
  CncController,
  CncHoldDownMode,
  CncLockedPlacement,
  CncMaterialZZero,
  CncOperationSpec,
  CncOperationType,
  CncPanelFace,
  CncWorkOffset,
  CncWorkflowMode,
  Groove,
  Hole,
  MachineToolProfile,
  Part,
} from "../../types";
import { effectiveRotDeg, isCncPlacementLocked, isSpareToeKickPart, placedOutline, transformLocalPoint, type PlacedPart, type RotDeg, type Sheet, type SheetPlacementAudit } from "../../lib/nesting";
import { cncProfileStartNodePoints, cncRestoreProfileStartNodePoints, type CncSimMove } from "../../lib/gcode";
import type { Toolpath, WorkOrigin } from "../../lib/toolpath";
import type { CncValidationReport } from "../../lib/cncValidation";
import { generateOperationToolpaths, partCanonicalKey } from "../../lib/camEngine";
import { CncCut3DCanvas } from "../CncCut3DCanvas";
import { CncCodeViewer } from "./CncCodeViewer";
import { Btn } from "../ui";
import { useContextMenu, type ContextMenuItem } from "../ContextMenu";
import {
  CUT_SWEEP_COLOR,
  PATH_COLORS,
  RAPID_COLOR,
  pathLength,
  pointAtDistance,
  resolveMachineBedLayout,
  toolpathPoints,
  type BackplotState,
  type CncBedOrientation,
  type CncSelectionTarget,
  type CncSimTimeline,
} from "./cncTypes";

export type PtpPlacementTool = "select" | "drill-blind" | "drill-edge" | "pocket";

type HoveredCadEntity =
  | {
      kind: "part";
      index: number;
      cutSequence: number;
      part: Part;
      w: number;
      h: number;
      x: number;
      y: number;
      locked: boolean;
      rotated: boolean;
      rotDeg?: RotDeg;
      mirrorX?: boolean;
      mirrorY?: boolean;
    }
  | {
      kind: "hole";
      partName: string;
      hole: Hole;
      sheetX: number;
      sheetY: number;
    }
  | {
      kind: "groove";
      partName: string;
      groove: Groove;
      lengthMm: number;
    }
  | {
      kind: "path";
      path: Toolpath;
      depthMm: number;
      partName?: string;
    }
  | null;

const SVG_W = 1400;
const SVG_H = 900;
const PAD_L = 48;
const PAD_R = 24;
const PAD_T = 22;
const PAD_B = 26;
const DRAW_W = SVG_W - PAD_L - PAD_R;
const DRAW_H = SVG_H - PAD_T - PAD_B;
const PIVOT_X = SVG_W / 2;
const PIVOT_Y = SVG_H / 2;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 12;

function clampZoom(v: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(v.toFixed(3))));
}

function formatBandSummary(part: Part): string {
  const b = part.band;
  const edges: string[] = [];
  if (b.top) edges.push("T");
  if (b.bottom) edges.push("B");
  if (b.left) edges.push("L");
  if (b.right) edges.push("R");
  return edges.length ? edges.join("/") : "None";
}

function partLocalToSheet(placed: PlacedPart, margin: number, lx: number, ly: number): [number, number] {
  const deg = effectiveRotDeg(placed);
  const mx = Boolean(placed.mirrorX);
  const my = Boolean(placed.mirrorY);
  const [rx, ry] =
    deg === 0 && !mx && !my
      ? [lx, ly]
      : transformLocalPoint(lx, ly, placed.part.w, placed.part.h, deg, mx, my);
  return [placed.x + margin + rx, placed.y + margin + ry];
}

function getSheetStockPalette(material: Sheet["material"], isDark: boolean) {
  if (material === "mdf") {
    return {
      bgStart: isDark ? "#28221c" : "#f0e7da",
      bgEnd: isDark ? "#221d18" : "#e7dccb",
      stroke: isDark ? "#b8a997" : "#6f5f4d",
      grain: isDark ? "#a89886" : "#8d7963",
      grainOpacity: isDark ? 0.04 : 0.06,
      label: "MDF",
    };
  }
  if (material === "back") {
    return {
      bgStart: isDark ? "#2d2318" : "#f2e5cd",
      bgEnd: isDark ? "#251d14" : "#e9d8ba",
      stroke: isDark ? "#c8a87f" : "#7c5c38",
      grain: isDark ? "#c4a073" : "#9c7244",
      grainOpacity: isDark ? 0.07 : 0.09,
      label: "Veneer",
    };
  }
  return {
    bgStart: isDark ? "#2b241c" : "#f6efe1",
    bgEnd: isDark ? "#241e18" : "#ede3cf",
    stroke: isDark ? "#c7b296" : "#6b5a45",
    grain: isDark ? "#bfa482" : "#9b8160",
    grainOpacity: isDark ? 0.055 : 0.075,
    label: "Plywood",
  };
}

export function CncViewportCanvas({
  mode,
  viewMode,
  onChangeViewMode,
  isDark,
  profile,
  machineHomeX,
  machineHomeY,
  // Sheet / Nesting data
  placedSheet,
  allSheets,
  activeSheetIndex,
  activeSheetLabel,
  onSheetIndexChange,
  margin,
  origin,
  focusBoard,
  onFocusBoard,
  partOrder: _partOrder,
  cutSequenceByPart,
  startNodesByPart,
  defaultStartNodes,
  onSetPartStartNode,
  onResetPartStartNode,
  onSetPartPlacement,
  onBeginPartDrag,
  onEndPartDrag,
  placementAudit,
  projectPlacementConflicts,
  snapEnabled = true,
  onToggleSnap,
  autoPushEnabled = true,
  onToggleAutoPush,
  freeDragEnabled = true,
  onToggleFreeDrag,
  focusRedNonce = 0,
  onJumpToRed,
  onPullInside,
  onUndoPlacement,
  canUndoPlacement = false,
  arrangeSequenceActive = false,
  arrangePickedOrder = [],
  onToggleArrangeSequence,
  onArrangePickPart,
  onResetPartOrder,
  lockedPlacements,
  onToggleLockPart,
  onReNestUnlocked,
  onDeleteSpareKick,
  selectedSpareKeys,
  onToggleSpareKickSelect,
  onDeleteSelectedSpareKicks,
  onClearSpareSelection,
  isSheetFrozen = false,
  hasMirroredParts = false,
  onMirrorSheet,
  onResetSheetMirror,
  onTransformPart,
  screwHoles,
  clampEditEnabled = false,
  editHolesMode = false,
  onToggleEditHolesMode,
  clampAddMode = false,
  onToggleClampAddMode,
  onMoveClampHole,
  onAddClampHole,
  onDeleteClampHole,
  onResetClampHoles,
  hasManualClampHoles = false,
  slowLastPartCutEnabled = true,
  onToggleSlowLastPartCutEnabled,
  // Point-to-Point data
  activePart,
  activePartKey,
  partOps,
  ptpFace,
  onChangePtpFace,
  onStepActivePart,
  ptpIndex,
  ptpTotal,
  onAddOperationAtPoint,
  onUpdateOperation: _onUpdateOperation,
  // Selection
  selection,
  onSelectTarget,
  // Toolpath & simulation state
  paths,
  visiblePaths,
  simulationPaths,
  toolNumbers,
  toolFilter,
  onChangeToolFilter,
  visibleKinds,
  onToggleKind,
  showToolEnvelope,
  onToggleToolEnvelope,
  showTabMarkers,
  onToggleTabMarkers,
  holdDownMode = "none",
  tabCount,
  simMoves,
  threeDMoves,
  simTimeline,
  activeSimState,
  backplot,
  useSimBackplot,
  progress,
  onChangeProgress,
  playing,
  onTogglePlay,
  onStopSimulation,
  playbackSpeed,
  onChangePlaybackSpeed,
  onStepLine,
  onJumpOperation,
  onJumpToCodeLine,
  program,
  programExtension = ".TXT",
  postController = "syntec-atc",
  workOffset = "G54",
  materialZZero = "bottom",
  safeZ = 70,
  validationReport,
  compareK4Default = false,
  estimatedCutSeconds,
  estimateUnavailableReason,
  activeOperation,
  activeOperationIdx,
  activeLineNumber,
  activeTool,
  activeToolZ,
  toolPosition,
  activePassNumber,
  activePassCount,
  totalCutLength,
  totalPasses,
  placementMessage,
  immersiveSimLayout = false,
  leftRailTop,
  rightRailExtra,
  isFullscreen: controlledFullscreen,
  onToggleFullscreen,
  onValidateProgram,
  validationBadgeStatus,
  previewTruthLabel,
}: {
  mode: CncWorkflowMode;
  viewMode: "2d" | "3d" | "gcode";
  onChangeViewMode: (v: "2d" | "3d" | "gcode") => void;
  isDark: boolean;
  profile: MachineToolProfile | undefined;
  machineHomeX?: number;
  machineHomeY?: number;
  placedSheet: Sheet | null;
  allSheets: Sheet[];
  activeSheetIndex: number;
  activeSheetLabel?: string;
  onSheetIndexChange: (idx: number) => void;
  margin: number;
  origin: WorkOrigin;
  focusBoard: number | null;
  onFocusBoard: (idx: number | null) => void;
  partOrder: number[];
  cutSequenceByPart: Map<number, number>;
  startNodesByPart: Record<number, number>;
  defaultStartNodes?: Record<number, number>;
  onSetPartStartNode: (partIndex: number, nodeIndex: number) => void;
  onResetPartStartNode?: (partIndex: number) => void;
  onSetPartPlacement: (partIndex: number, x: number, y: number, opts?: { skipSnap?: boolean }) => boolean;
  onBeginPartDrag?: (partIndex: number) => void;
  onEndPartDrag?: (partIndex: number) => void;
  placementAudit?: SheetPlacementAudit;
  projectPlacementConflicts?: { totalRedParts: number; sheetCount: number; otherSheetsCount: number };
  snapEnabled?: boolean;
  onToggleSnap?: () => void;
  autoPushEnabled?: boolean;
  onToggleAutoPush?: () => void;
  freeDragEnabled?: boolean;
  onToggleFreeDrag?: () => void;
  focusRedNonce?: number;
  onJumpToRed?: () => void;
  onPullInside?: () => void;
  onUndoPlacement?: () => void;
  canUndoPlacement?: boolean;
  arrangeSequenceActive?: boolean;
  arrangePickedOrder?: number[];
  onToggleArrangeSequence?: () => void;
  onArrangePickPart?: (partIndex: number) => void;
  onResetPartOrder?: () => void;
  lockedPlacements: Record<string, CncLockedPlacement>;
  onToggleLockPart: (partKey: string, instanceKey?: string) => void;
  onReNestUnlocked: () => void;
  onDeleteSpareKick?: (placedIndex: number) => void;
  selectedSpareKeys?: Set<string>;
  onToggleSpareKickSelect?: (placedIndex: number) => void;
  onDeleteSelectedSpareKicks?: () => void;
  onClearSpareSelection?: () => void;
  isSheetFrozen?: boolean;
  hasMirroredParts?: boolean;
  onMirrorSheet?: (axis: "x" | "y") => void;
  onResetSheetMirror?: () => void;
  onTransformPart?: (partIndex: number, next: { rotDeg?: RotDeg; mirrorX?: boolean; mirrorY?: boolean }) => void;
  screwHoles: { x: number; y: number; diameter: number; depth: number; toolNumber: number; markerDiameter?: number; pilotMode?: "t2-pilot" | "t5-pilot"; side?: "bottom" | "left"; manual?: boolean; warnCloseMm?: number }[];
  clampEditEnabled?: boolean;
  editHolesMode?: boolean;
  onToggleEditHolesMode?: () => void;
  clampAddMode?: boolean;
  onToggleClampAddMode?: () => void;
  onMoveClampHole?: (index: number, x: number, y: number) => void;
  onAddClampHole?: (x: number, y: number) => void;
  onDeleteClampHole?: (index: number) => void;
  onResetClampHoles?: () => void;
  hasManualClampHoles?: boolean;
  slowLastPartCutEnabled?: boolean;
  onToggleSlowLastPartCutEnabled?: () => void;
  activePart: Part | null;
  activePartKey: string | null;
  partOps: CncOperationSpec[];
  ptpFace: CncPanelFace;
  onChangePtpFace: (f: CncPanelFace) => void;
  onStepActivePart: (delta: -1 | 1) => void;
  ptpIndex: number;
  ptpTotal: number;
  onAddOperationAtPoint: (partKey: string, type: CncOperationType, x: number, y: number) => void;
  onUpdateOperation: (opId: string, patch: Partial<CncOperationSpec>) => void;
  selection: CncSelectionTarget;
  onSelectTarget: (target: CncSelectionTarget) => void;
  paths: Toolpath[];
  visiblePaths: Toolpath[];
  simulationPaths: Toolpath[];
  toolNumbers: number[];
  toolFilter: number | "all";
  onChangeToolFilter: (v: number | "all") => void;
  visibleKinds: Record<Toolpath["kind"], boolean>;
  onToggleKind: (kind: Toolpath["kind"]) => void;
  showToolEnvelope: boolean;
  onToggleToolEnvelope: () => void;
  showTabMarkers: boolean;
  onToggleTabMarkers: () => void;
  holdDownMode?: CncHoldDownMode;
  tabCount: number;
  simMoves: CncSimMove[];
  threeDMoves: CncSimMove[];
  simTimeline: CncSimTimeline;
  activeSimState: { moveIndex: number; frac: number; activeMove: CncSimMove; pos3d: [number, number, number] } | null;
  backplot: BackplotState;
  useSimBackplot: boolean;
  progress: number;
  onChangeProgress: (pct: number) => void;
  playing: boolean;
  onTogglePlay: () => void;
  onStopSimulation: () => void;
  playbackSpeed: number;
  onChangePlaybackSpeed: (s: number) => void;
  onStepLine: (dir: -1 | 1) => void;
  onJumpOperation: (idx: number) => void;
  onJumpToCodeLine: (ln: number) => void;
  program: string;
  programExtension?: string;
  postController?: CncController;
  workOffset?: CncWorkOffset;
  materialZZero?: CncMaterialZZero;
  safeZ?: number;
  validationReport?: CncValidationReport;
  compareK4Default?: boolean;
  estimatedCutSeconds: number | null;
  estimateUnavailableReason: string;
  activeOperation: Toolpath | null;
  activeOperationIdx: number;
  activeLineNumber: number | null;
  activeTool: MachineToolProfile["tools"][number] | undefined;
  activeToolZ: number | null;
  toolPosition: [number, number] | null;
  activePassNumber: number;
  activePassCount: number;
  totalCutLength: number;
  totalPasses: number;
  placementMessage: string;
  immersiveSimLayout?: boolean;
  leftRailTop?: ReactNode;
  rightRailExtra?: ReactNode;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onValidateProgram?: () => void;
  validationBadgeStatus?: "green" | "amber" | "red";
  previewTruthLabel?: string;
}) {
  const { openContextMenu } = useContextMenu();
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [bedOrientation, setBedOrientation] = useState<CncBedOrientation>("vertical");
  const [canvasScope, setCanvasScope] = useState<"sheet" | "bed">("sheet");
  const [ptpTool, setPtpTool] = useState<PtpPlacementTool>("select");
  const [showPods, setShowPods] = useState(true);
  const [showDirectionArrows, setShowDirectionArrows] = useState(true);
  const [showRapids, setShowRapids] = useState(true);
  const [showEntryExit, setShowEntryExit] = useState(true);
  const [internalFullscreen, setInternalFullscreen] = useState(false);
  const isFullscreen = controlledFullscreen ?? internalFullscreen;
  const setIsFullscreen = (next: boolean | ((prev: boolean) => boolean)) => {
    if (onToggleFullscreen) {
      onToggleFullscreen();
      return;
    }
    setInternalFullscreen(next);
  };
  const [hoveredEntity, setHoveredEntity] = useState<HoveredCadEntity>(null);
  const [isPanning, setIsPanning] = useState(false);

  // Movable / dockable floating status banner for Arrange Order & placement hints
  const [statusHudSide, setStatusHudSide] = useState<"left" | "right">(() => {
    try {
      return localStorage.getItem("cnc-arrange-hud-side") === "left" ? "left" : "right";
    } catch {
      return "right";
    }
  });
  const [statusHudPos, setStatusHudPos] = useState<{ x: number; y: number } | null>(null);
  const [statusHudCollapsed, setStatusHudCollapsed] = useState(false);
  const [dismissedPlacementMsg, setDismissedPlacementMsg] = useState<string>("");
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const statusHudRef = useRef<HTMLDivElement>(null);
  const statusHudDragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
  } | null>(null);

  useEffect(() => {
    setDismissedPlacementMsg("");
  }, [placementMessage]);

  useEffect(() => {
    if (!arrangeSequenceActive) {
      setStatusHudCollapsed(false);
    }
  }, [arrangeSequenceActive]);

  const setHudDockSide = useCallback((side: "left" | "right") => {
    setStatusHudSide(side);
    setStatusHudPos(null);
    try {
      localStorage.setItem("cnc-arrange-hud-side", side);
    } catch {}
  }, []);

  const beginStatusHudDrag = (e: PointerEventType<HTMLButtonElement>) => {
    e.stopPropagation();
    const wrap = canvasWrapRef.current;
    const card = statusHudRef.current;
    if (!wrap || !card) return;
    const wrapRect = wrap.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    statusHudDragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: cardRect.left - wrapRect.left,
      startY: cardRect.top - wrapRect.top,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const updateStatusHudDrag = (e: PointerEventType<HTMLButtonElement>) => {
    const drag = statusHudDragRef.current;
    const wrap = canvasWrapRef.current;
    const card = statusHudRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !wrap || !card) return;
    e.stopPropagation();
    const maxX = Math.max(8, wrap.clientWidth - card.offsetWidth - 8);
    const maxY = Math.max(8, wrap.clientHeight - card.offsetHeight - 8);
    const nextX = Math.min(maxX, Math.max(8, drag.startX + (e.clientX - drag.startClientX)));
    const nextY = Math.min(maxY, Math.max(8, drag.startY + (e.clientY - drag.startClientY)));
    setStatusHudPos({ x: nextX, y: nextY });
  };

  const endStatusHudDrag = (e: PointerEventType<HTMLButtonElement>) => {
    const drag = statusHudDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    statusHudDragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
  };

  const sheetSvgRef = useRef<SVGSVGElement>(null);
  const clampDragRef = useRef<{ index: number; pointerId: number } | null>(null);
  const [clampDragPreview, setClampDragPreview] = useState<{ index: number; x: number; y: number } | null>(null);
  const dragState = useRef<{
    index: number;
    pointerId: number;
    clientX: number;
    clientY: number;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const panState = useRef<{
    pointerId: number;
    clientX: number;
    clientY: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
  } | null>(null);

  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  zoomRef.current = zoom;
  panRef.current = pan;

  // Escape exits fullscreen workspace smoothly (only when uncontrolled; parent handles controlled fullscreen)
  useEffect(() => {
    if (controlledFullscreen !== undefined || !internalFullscreen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setInternalFullscreen(false);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [controlledFullscreen, internalFullscreen]);

  // Machine bed 1:1 coordinate layout (shared with 3D canvas)
  const resolvedHomeX = machineHomeX ?? profile?.homeX ?? 0;
  const resolvedHomeY = machineHomeY ?? profile?.homeY ?? 3050;
  const bedLayout = useMemo(
    () =>
      resolveMachineBedLayout({
        sheetW: placedSheet?.sheetW ?? 1220,
        sheetH: placedSheet?.sheetH ?? 2440,
        workAreaX: profile?.workAreaX,
        workAreaY: profile?.workAreaY,
        homeX: resolvedHomeX,
        homeY: resolvedHomeY,
        origin,
      }),
    [placedSheet?.sheetW, placedSheet?.sheetH, profile?.workAreaX, profile?.workAreaY, resolvedHomeX, resolvedHomeY, origin],
  );

  const canvasBedW = bedOrientation === "horizontal" ? bedLayout.totalLong : bedLayout.totalShort;
  const canvasBedH = bedOrientation === "horizontal" ? bedLayout.totalShort : bedLayout.totalLong;
  const baseScale = Math.min(DRAW_W / Math.max(10, canvasBedW), DRAW_H / Math.max(10, canvasBedH));
  const bedPixelW = canvasBedW * baseScale;
  const bedPixelH = canvasBedH * baseScale;
  const bedLeft = PAD_L + (DRAW_W - bedPixelW) / 2;
  const bedTop = PAD_T + (DRAW_H - bedPixelH) / 2;
  const bedBottom = bedTop + bedPixelH;

  const bedToSvg = useCallback(
    (u: number, v: number): [number, number] =>
      bedOrientation === "horizontal"
        ? [bedLeft + u * baseScale, bedBottom - v * baseScale]
        : [bedLeft + v * baseScale, bedBottom - u * baseScale],
    [bedOrientation, bedLeft, bedBottom, baseScale],
  );

  const sxy = useCallback(
    (sxMm: number, syMm: number): [number, number] => {
      const [u, v] = bedLayout.sheetToBed(sxMm, syMm);
      return bedToSvg(u, v);
    },
    [bedLayout, bedToSvg],
  );

  const clientToSheetMm = useCallback(
    (clientX: number, clientY: number): [number, number] | null => {
      const el = sheetSvgRef.current;
      if (!el || !baseScale) return null;
      const ctm = el.getScreenCTM();
      if (!ctm) return null;
      const pt = el.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const svgPt = pt.matrixTransform(ctm.inverse());
      const bx = (svgPt.x - PIVOT_X - panRef.current.x) / zoomRef.current + PIVOT_X;
      const by = (svgPt.y - PIVOT_Y - panRef.current.y) / zoomRef.current + PIVOT_Y;
      const u = bedOrientation === "horizontal" ? (bx - bedLeft) / baseScale : (bedBottom - by) / baseScale;
      const v = bedOrientation === "horizontal" ? (bedBottom - by) / baseScale : (bx - bedLeft) / baseScale;
      return bedLayout.sheetMappedAlongLong ? [u, v] : [v, u];
    },
    [baseScale, bedOrientation, bedLeft, bedBottom, bedLayout],
  );

  // Sheet bounding box in base SVG space
  const sheetCornerA = sxy(0, 0);
  const sheetCornerB = sxy(bedLayout.sheetW, bedLayout.sheetH);
  const sheetRectSvg = {
    x: Math.min(sheetCornerA[0], sheetCornerB[0]),
    y: Math.min(sheetCornerA[1], sheetCornerB[1]),
    w: Math.abs(sheetCornerB[0] - sheetCornerA[0]),
    h: Math.abs(sheetCornerB[1] - sheetCornerA[1]),
  };

  // Machine working bed (workAreaX x workAreaY) bounding box in base SVG space
  const machineCornerA = bedToSvg(0, 0);
  const machineCornerB = bedToSvg(bedLayout.bedLong, bedLayout.bedShort);
  const machineRectSvg = {
    x: Math.min(machineCornerA[0], machineCornerB[0]),
    y: Math.min(machineCornerA[1], machineCornerB[1]),
    w: Math.abs(machineCornerB[0] - machineCornerA[0]),
    h: Math.abs(machineCornerB[1] - machineCornerA[1]),
  };

  const fitSvgBox = useCallback((minX: number, minY: number, maxX: number, maxY: number, paddingRatio = 0.88) => {
    const bw = Math.max(12, maxX - minX);
    const bh = Math.max(12, maxY - minY);
    const nextZoom = clampZoom(Math.min((SVG_W * paddingRatio) / bw, (SVG_H * paddingRatio) / bh));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setZoom(nextZoom);
    setPan({
      x: -(cx - PIVOT_X) * nextZoom,
      y: -(cy - PIVOT_Y) * nextZoom,
    });
  }, []);

  const handleFitBed = useCallback(() => {
    setCanvasScope("bed");
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleFitSheet = useCallback(() => {
    setCanvasScope("sheet");
    if (mode === "point-to-point") {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    fitSvgBox(
      sheetRectSvg.x - 10,
      sheetRectSvg.y - 20,
      sheetRectSvg.x + sheetRectSvg.w + 10,
      sheetRectSvg.y + sheetRectSvg.h + 14,
      0.95,
    );
  }, [mode, fitSvgBox, sheetRectSvg.x, sheetRectSvg.y, sheetRectSvg.w, sheetRectSvg.h]);

  // Auto-fit the active sheet tightly whenever in Sheet View so the vertical board fills the viewport big & centered
  useEffect(() => {
    if (viewMode !== "2d" || mode !== "nesting" || !placedSheet) return;
    if (canvasScope !== "sheet") return;
    fitSvgBox(
      sheetRectSvg.x - 10,
      sheetRectSvg.y - 20,
      sheetRectSvg.x + sheetRectSvg.w + 10,
      sheetRectSvg.y + sheetRectSvg.h + 14,
      0.95,
    );
  }, [viewMode, mode, canvasScope, immersiveSimLayout, placedSheet?.index, placedSheet?.sheetW, placedSheet?.sheetH, bedOrientation, isFullscreen, fitSvgBox, sheetRectSvg.x, sheetRectSvg.y, sheetRectSvg.w, sheetRectSvg.h]);

  // Pan & zoom smoothly onto the focused red part (even when parked far off-sheet)
  useEffect(() => {
    if (!focusRedNonce || viewMode !== "2d" || mode !== "nesting" || !placedSheet || focusBoard === null) return;
    const placed = placedSheet.placed[focusBoard];
    if (!placed) return;
    const outline = placedOutline(placed).map(([x, y]) =>
      sxy(x + placed.x + margin, y + placed.y + margin),
    );
    if (!outline.length) return;
    const xs = outline.map(([x]) => x);
    const ys = outline.map(([, y]) => y);
    const padSvg = 46;
    fitSvgBox(
      Math.min(...xs) - padSvg,
      Math.min(...ys) - padSvg,
      Math.max(...xs) + padSvg,
      Math.max(...ys) + padSvg,
      0.75,
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRedNonce]);

  const handleZoomByStep = useCallback((factor: number) => {
    const prevZoom = zoomRef.current;
    const nextZoom = clampZoom(prevZoom * factor);
    const ratio = nextZoom / prevZoom;
    setZoom(nextZoom);
    setPan((prev) => ({
      x: prev.x * ratio,
      y: prev.y * ratio,
    }));
  }, []);

  const handleRotateOrientation = useCallback(() => {
    setBedOrientation((cur) => (cur === "horizontal" ? "vertical" : "horizontal"));
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Cursor-anchored wheel zoom on the SVG viewport
  useEffect(() => {
    const el = sheetSvgRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const ctm = el.getScreenCTM();
      if (!ctm) return;
      const pt = el.createSVGPoint();
      pt.x = event.clientX;
      pt.y = event.clientY;
      const svgPt = pt.matrixTransform(ctm.inverse());

      const prevZoom = zoomRef.current;
      const prevPan = panRef.current;
      const factor = event.deltaY < 0 ? 1.14 : 1 / 1.14;
      const nextZoom = clampZoom(prevZoom * factor);
      if (nextZoom === prevZoom) return;

      const vbPivotX = mode === "point-to-point" ? 650 : PIVOT_X;
      const vbPivotY = mode === "point-to-point" ? 450 : PIVOT_Y;
      const bx = (svgPt.x - vbPivotX - prevPan.x) / prevZoom + vbPivotX;
      const by = (svgPt.y - vbPivotY - prevPan.y) / prevZoom + vbPivotY;
      setZoom(nextZoom);
      setPan({
        x: svgPt.x - vbPivotX - (bx - vbPivotX) * nextZoom,
        y: svgPt.y - vbPivotY - (by - vbPivotY) * nextZoom,
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [viewMode, mode, isFullscreen]);

  // Panning handlers on background SVG (or middle mouse button anywhere)
  const beginCanvasPan = (event: PointerEventType<SVGSVGElement>) => {
    if (viewMode !== "2d") return;
    // Allow left button on empty canvas or middle-mouse button anywhere
    const isMiddle = event.button === 1;
    const isBackgroundLeft = event.button === 0 && event.target === event.currentTarget;
    if (!isMiddle && !isBackgroundLeft) return;
    if (mode === "point-to-point" && ptpTool !== "select" && !isMiddle) return;
    if (clampAddMode && mode === "nesting" && !isMiddle) return;
    event.preventDefault();
    panState.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      startPanX: panRef.current.x,
      startPanY: panRef.current.y,
      moved: false,
    };
    setIsPanning(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const updateCanvasPan = (event: PointerEventType<SVGSVGElement>) => {
    const p = panState.current;
    if (!p || p.pointerId !== event.pointerId) return;
    const svg = event.currentTarget;
    const bounds = svg.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const vbW = mode === "point-to-point" ? 1300 : SVG_W;
    const vbH = mode === "point-to-point" ? 900 : SVG_H;
    const dxSvg = (event.clientX - p.clientX) * (vbW / bounds.width);
    const dySvg = (event.clientY - p.clientY) * (vbH / bounds.height);
    if (!p.moved && Math.hypot(event.clientX - p.clientX, event.clientY - p.clientY) >= 3) {
      p.moved = true;
    }
    setPan({
      x: p.startPanX + dxSvg,
      y: p.startPanY + dySvg,
    });
  };

  const endCanvasPan = (event: PointerEventType<SVGSVGElement>) => {
    const p = panState.current;
    if (!p || p.pointerId !== event.pointerId) return;
    panState.current = null;
    setIsPanning(false);
    if (!p.moved && event.button === 0 && focusBoard !== null && mode === "nesting") {
      onFocusBoard(null);
    }
  };

  // Part drag in exact 1:1 mm bed coordinates
  const beginPartDrag = (event: PointerEventType<SVGGElement>, partIndex: number) => {
    if (event.button !== 0) return; // let middle-mouse pan & right-click context menu work cleanly
    if (!placedSheet) return;
    if (arrangeSequenceActive && onArrangePickPart) {
      event.stopPropagation();
      onArrangePickPart(partIndex);
      return;
    }
    const placed = placedSheet.placed[partIndex];
    if (!placed) return;
    const pKey = partCanonicalKey(placed.part);
    const locked = isCncPlacementLocked(lockedPlacements, pKey, placed.instanceKey);
    if (event.shiftKey && event.button === 0 && isSpareToeKickPart(placed.part) && onToggleSpareKickSelect && !locked) {
      event.stopPropagation();
      onToggleSpareKickSelect(partIndex);
      return;
    }
    dragState.current = {
      index: partIndex,
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      x: placed.x,
      y: placed.y,
      moved: false,
    };
    if (!locked) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const updatePartDrag = (event: PointerEventType<SVGGElement>) => {
    if (arrangeSequenceActive) return;
    const drag = dragState.current;
    if (!drag || drag.pointerId !== event.pointerId || !placedSheet) return;
    const placed = placedSheet.placed[drag.index];
    if (!placed || isCncPlacementLocked(lockedPlacements, partCanonicalKey(placed.part), placed.instanceKey)) return;
    const svg = event.currentTarget.ownerSVGElement;
    const bounds = svg?.getBoundingClientRect();
    if (!bounds || !baseScale) return;

    const dSvgX = ((event.clientX - drag.clientX) * (SVG_W / bounds.width)) / zoomRef.current;
    const dSvgY = ((event.clientY - drag.clientY) * (SVG_H / bounds.height)) / zoomRef.current;

    const du = bedOrientation === "horizontal" ? dSvgX / baseScale : -dSvgY / baseScale;
    const dv = bedOrientation === "horizontal" ? -dSvgY / baseScale : dSvgX / baseScale;
    const dxMm = bedLayout.sheetMappedAlongLong ? du : dv;
    const dyMm = bedLayout.sheetMappedAlongLong ? dv : du;

    if (!drag.moved && Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) >= 6) {
      drag.moved = true;
      onBeginPartDrag?.(drag.index);
      onFocusBoard(drag.index);
    }
    if (!drag.moved) return;
    onSetPartPlacement(drag.index, drag.x + dxMm, drag.y + dyMm, { skipSnap: event.altKey });
  };

  const endPartDrag = (event: PointerEventType<SVGGElement>) => {
    if (arrangeSequenceActive) return;
    const drag = dragState.current;
    if (drag?.pointerId !== event.pointerId || !placedSheet) return;
    dragState.current = null;
    const placed = placedSheet.placed[drag.index];
    if (drag.moved) {
      onEndPartDrag?.(drag.index);
      return;
    }
    if (!drag.moved && placed) {
      const nextFocus = focusBoard === drag.index ? null : drag.index;
      onFocusBoard(nextFocus);
      onSelectTarget({ kind: "part", partKey: partCanonicalKey(placed.part), placedIndex: drag.index });
    }
  };

  const handlePartDoubleClick = (event: ReactMouseEvent<SVGGElement>, placed: PlacedPart, index: number) => {
    event.stopPropagation();
    const outline = placedOutline(placed).map(([x, y]) =>
      sxy(x + placed.x + margin, y + placed.y + margin),
    );
    if (!outline.length) return;
    const xs = outline.map(([x]) => x);
    const ys = outline.map(([, y]) => y);
    const padSvg = 26;
    fitSvgBox(
      Math.min(...xs) - padSvg,
      Math.min(...ys) - padSvg,
      Math.max(...xs) + padSvg,
      Math.max(...ys) + padSvg,
      0.78,
    );
    onFocusBoard(index);
    onSelectTarget({ kind: "part", partKey: partCanonicalKey(placed.part), placedIndex: index });
  };

  // Virtual single-panel Sheet for Point-to-Point 3D Cut Preview
  const virtualPtpSheet: Sheet | null = useMemo(() => {
    if (!activePart) return null;
    return {
      key: `ptp-${activePart.cabId}-${activePart.name}`,
      index: 0,
      sheetW: activePart.w,
      sheetH: activePart.h,
      thickness: activePart.thickness,
      material: activePart.material,
      matId: activePart.matId ?? null,
      util: 1,
      usedArea: activePart.w * activePart.h,
      offcuts: [],
      strategy: "Point-to-Point",
      placed: [{ part: activePart, x: 0, y: 0, w: activePart.w, h: activePart.h, rotated: false }],
    };
  }, [activePart]);

  const effective3DSheet = mode === "point-to-point" ? virtualPtpSheet : placedSheet;
  const effective3DMargin = mode === "point-to-point" ? 0 : margin;

  const tabsActive = holdDownMode === "tabs" || holdDownMode === "both";
  const tabMarkers = tabsActive && showTabMarkers && tabCount > 0
    ? visiblePaths
        .filter((path) => path.closed && path.kind !== "hole")
        .flatMap((path) => {
          const points = toolpathPoints(path);
          const length = pathLength(path);
          const markerCount = Math.min(24, Math.max(0, Math.floor(tabCount)));
          return Array.from({ length: markerCount }, (_, index) => ({
            id: `${path.id}-tab-${index + 1}`,
            point: pointAtDistance(points, ((index + 0.5) * length) / markerCount),
          }));
        })
    : [];

  // Point-to-Point 1:1 SVG Coordinate projection
  const ptpW = Math.max(40, activePart?.w ?? 600);
  const ptpH = Math.max(40, activePart?.h ?? 400);
  const ptpScale = Math.min(1080 / ptpW, 740 / ptpH);
  const ptpPadX = (1300 - ptpW * ptpScale) / 2;
  const ptpPadY = (900 - ptpH * ptpScale) / 2;
  const px = (xMm: number) => ptpPadX + xMm * ptpScale;
  const py = (yMm: number) => ptpPadY + (ptpH - yMm) * ptpScale;

  // Screen-constant sizing helper (prevents labels from ballooning when zoomed in to 8x)
  const uiScale = 1 / Math.max(0.7, Math.min(MAX_ZOOM, zoom));
  const effPxPerMm = baseScale * zoom;
  const rulerStepMm = zoom >= 3.5 ? 50 : zoom >= 1.6 ? 100 : 500;
  const gridMinorStepMm = 100;
  const gridMajorStepMm = 500;

  // Build ruler tick arrays along bottom X axis & left Y axis
  const axisXMaxMm = bedOrientation === "horizontal" ? bedLayout.totalLong : bedLayout.totalShort;
  const axisYMaxMm = bedOrientation === "horizontal" ? bedLayout.totalShort : bedLayout.totalLong;
  const xTicks: number[] = [];
  for (let m = 0; m <= axisXMaxMm + 0.5; m += rulerStepMm) xTicks.push(Math.round(m));
  if (xTicks.at(-1) !== Math.round(axisXMaxMm)) xTicks.push(Math.round(axisXMaxMm));
  const yTicks: number[] = [];
  for (let m = 0; m <= axisYMaxMm + 0.5; m += rulerStepMm) yTicks.push(Math.round(m));
  if (yTicks.at(-1) !== Math.round(axisYMaxMm)) yTicks.push(Math.round(axisYMaxMm));

  const zoomTransform = `translate(${PIVOT_X + pan.x} ${PIVOT_Y + pan.y}) scale(${zoom}) translate(${-PIVOT_X} ${-PIVOT_Y})`;
  const [originSvgX, originSvgY] = bedToSvg(bedLayout.originBed[0], bedLayout.originBed[1]);
  const [parkSvgX, parkSvgY] = bedToSvg(bedLayout.parkBed[0], bedLayout.parkBed[1]);
  const totalOperations = simulationPaths.length;

  // Helper to convert simulation move endpoints (recognizing machine Park coords on program-start/end-home)
  const simPtToSvg = (pt: [number, number, number], isMachineHome: boolean): [number, number] => {
    const [u, v] = bedLayout.simPointToBed([pt[0], pt[1]], isMachineHome);
    return bedToSvg(u, v);
  };

  const sheetPalette = placedSheet ? getSheetStockPalette(placedSheet.material, isDark) : getSheetStockPalette("plywood", isDark);
  const spareKickCount = placedSheet ? placedSheet.placed.filter((p) => isSpareToeKickPart(p.part)).length : 0;
  const visibleOffcuts = placedSheet ? placedSheet.offcuts.filter((o) => o.w >= 150 && o.h >= 150) : [];
  const rulerMinorStepMm = rulerStepMm / 5;
  const xMinorTicks: number[] = [];
  if (rulerMinorStepMm >= 10) {
    for (let m = 0; m <= axisXMaxMm + 0.5; m += rulerMinorStepMm) {
      if (Math.abs(m % rulerStepMm) > 0.5) xMinorTicks.push(Math.round(m));
    }
  }
  const yMinorTicks: number[] = [];
  if (rulerMinorStepMm >= 10) {
    for (let m = 0; m <= axisYMaxMm + 0.5; m += rulerMinorStepMm) {
      if (Math.abs(m % rulerStepMm) > 0.5) yMinorTicks.push(Math.round(m));
    }
  }

  const hasSimData = useSimBackplot ? simMoves.length > 0 : simulationPaths.length > 0;
  // Never replace rich Left & Right panels with narrow side rails when fullscreen is managed by parent CncTab
  const useSideRails = immersiveSimLayout && !isFullscreen && controlledFullscreen === undefined;
  const selfFullscreenOverlay = isFullscreen && controlledFullscreen === undefined;

  return (
    <div
      className={
        selfFullscreenOverlay
          ? "fixed inset-0 z-[135] flex flex-col overflow-hidden bg-[#eae4da] dark:bg-[#12110f]"
          : useSideRails
            ? "flex flex-1 min-w-0 min-h-0 flex-col lg:flex-row overflow-hidden bg-[#eae4da] dark:bg-[#12110f]"
            : "flex flex-1 min-w-0 min-h-[340px] lg:min-h-0 flex-col overflow-hidden bg-[#eae4da] dark:bg-[#12110f]"
      }
      role={selfFullscreenOverlay ? "dialog" : undefined}
      aria-modal={selfFullscreenOverlay ? true : undefined}
      aria-label={selfFullscreenOverlay ? "Fullscreen CNC Precision Viewport" : undefined}
    >
      {/* IMMERSIVE LEFT RAIL (Replaces Top Header & Toolbar during Sequence & Simulation) */}
      {useSideRails && (
        <aside
          className="w-full lg:w-[152px] shrink-0 border-b lg:border-b-0 lg:border-r border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-[#1a1714] p-2 overflow-y-auto overscroll-contain flex flex-col gap-2"
          aria-label="Sequence and View Controls"
        >
          {leftRailTop}

          <div className="space-y-1 border-t border-stone-200/70 dark:border-white/[0.06] pt-2">
            <div className="text-[9.5px] font-semibold text-ink-400 px-0.5">View</div>
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-1 text-[10.5px]">
              <button
                type="button"
                onClick={() => {
                  onChangeViewMode("2d");
                  setCanvasScope("sheet");
                }}
                className={`rounded-[4px] px-2 py-1 text-left font-semibold whitespace-nowrap transition-colors ${
                  viewMode === "2d" && canvasScope === "sheet"
                    ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-stone-950"
                    : "border border-stone-200 dark:border-white/[0.08] text-ink-200 hover:bg-stone-100 dark:hover:bg-white/[0.05]"
                }`}
              >
                Sheet View
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeViewMode("2d");
                  setCanvasScope("bed");
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className={`rounded-[4px] px-2 py-1 text-left font-semibold whitespace-nowrap transition-colors ${
                  viewMode === "2d" && canvasScope === "bed"
                    ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-stone-950"
                    : "border border-stone-200 dark:border-white/[0.08] text-ink-200 hover:bg-stone-100 dark:hover:bg-white/[0.05]"
                }`}
              >
                Full Bed
              </button>
              <button
                type="button"
                onClick={() => onChangeViewMode("3d")}
                className={`rounded-[4px] px-2 py-1 text-left font-semibold whitespace-nowrap transition-colors ${
                  viewMode === "3d"
                    ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-stone-950"
                    : "border border-stone-200 dark:border-white/[0.08] text-ink-200 hover:bg-stone-100 dark:hover:bg-white/[0.05]"
                }`}
              >
                3D Preview
              </button>
              <button
                type="button"
                onClick={() => onChangeViewMode("gcode")}
                className={`rounded-[4px] px-2 py-1 text-left font-semibold whitespace-nowrap transition-colors ${
                  viewMode === "gcode"
                    ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-stone-950"
                    : "border border-stone-200 dark:border-white/[0.08] text-ink-200 hover:bg-stone-100 dark:hover:bg-white/[0.05]"
                }`}
              >
                NC Code
              </button>
            </div>
          </div>

          {viewMode !== "gcode" && (
            <div className="space-y-1 border-t border-stone-200/70 dark:border-white/[0.06] pt-2">
              <div className="text-[9.5px] font-semibold text-ink-400 px-0.5">Layers</div>
              <div className="flex flex-wrap lg:flex-col gap-1">
                {(["profile", "cutout", "hole", "groove"] as const).map((kind) => {
                  const count = paths.filter((p) => p.kind === kind).length;
                  if (!count && mode === "nesting") return null;
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => onToggleKind(kind)}
                      className={`inline-flex items-center justify-between gap-1 rounded-[4px] border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                        visibleKinds[kind]
                          ? "border-stone-300/90 dark:border-white/[0.14] bg-stone-50 dark:bg-[#26221e] text-ink-100"
                          : "border-transparent text-ink-400 opacity-55 hover:opacity-85"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <span className="inline-block h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: PATH_COLORS[kind] }} />
                        <span className="capitalize">{kind}</span>
                      </span>
                      <span className="font-mono text-[9.5px] tabular-nums text-ink-400">{count}</span>
                    </button>
                  );
                })}
                <div className="flex gap-1 pt-0.5">
                  <button
                    type="button"
                    onClick={onToggleToolEnvelope}
                    className={`flex-1 rounded-[4px] border px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                      showToolEnvelope
                        ? "border-teal-500/45 bg-teal-500/12 text-teal-700 dark:text-teal-300"
                        : "border-stone-200 dark:border-white/[0.08] text-ink-400"
                    }`}
                  >
                    Kerf
                  </button>
                  {mode === "nesting" && tabsActive && (
                    <button
                      type="button"
                      onClick={onToggleTabMarkers}
                      className={`flex-1 rounded-[4px] border px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                        showTabMarkers
                          ? "border-sky-500/45 bg-sky-500/12 text-sky-700 dark:text-sky-300"
                          : "border-stone-200 dark:border-white/[0.08] text-ink-400"
                      }`}
                    >
                      Tabs
                    </button>
                  )}
                </div>
                <select
                  className="inp !w-full !py-0.5 !px-2 !pr-6 text-[10px] font-mono"
                  value={toolFilter}
                  onChange={(e) => onChangeToolFilter(e.target.value === "all" ? "all" : Number(e.target.value))}
                  aria-label="Filter toolpaths by ATC tool"
                >
                  <option value="all">All Tools</option>
                  {toolNumbers.map((tn) => <option key={tn} value={tn}>T{tn}</option>)}
                </select>
              </div>
            </div>
          )}

          {mode === "nesting" && placedSheet && (
            <div className="space-y-1 border-t border-stone-200/70 dark:border-white/[0.06] pt-2">
              <div className="text-[9.5px] font-semibold text-ink-400 px-0.5">Board</div>
              {onToggleArrangeSequence && (
                <Btn
                  size="sm"
                  variant={arrangeSequenceActive ? "ok" : "default"}
                  className="w-full justify-center !py-1 text-[10px]"
                  onClick={onToggleArrangeSequence}
                  title={arrangeSequenceActive ? "Click to stop Arrange Order mode" : "Click parts in cut order across sheets — advances automatically and stops after the last sheet"}
                >
                  <ListOrdered size={11} /> {arrangeSequenceActive ? `Done (${arrangePickedOrder.length}/${placedSheet.placed.length} · ${activeSheetIndex + 1}/${allSheets.length})` : "Arrange Order"}
                </Btn>
              )}
              {arrangeSequenceActive && onResetPartOrder && (
                <Btn size="sm" variant="ghost" className="w-full justify-center !py-0.5 text-[10px]" onClick={onResetPartOrder}>
                  Reset TR→BL
                </Btn>
              )}
              {clampEditEnabled && onToggleEditHolesMode && (
                <Btn
                  size="sm"
                  variant={editHolesMode ? "ok" : "default"}
                  className="w-full justify-center !py-1 text-[10px]"
                  onClick={onToggleEditHolesMode}
                  title="Lock all parts on this sheet while adding, moving, or deleting clamp holes"
                >
                  <Lock size={11} /> {editHolesMode ? "Holes Mode (Locked)" : "Edit Holes"}
                </Btn>
              )}
              {clampEditEnabled && onToggleClampAddMode && (
                <Btn
                  size="sm"
                  variant={clampAddMode ? "ok" : "default"}
                  className="w-full justify-center !py-1 text-[10px]"
                  onClick={onToggleClampAddMode}
                  title="Click the sheet to place a manual clamp hole. Drag holes to move, right-click to delete."
                >
                  <Plus size={11} /> {clampAddMode ? "Click Sheet…" : "Clamp Hole"}
                </Btn>
              )}
              {clampEditEnabled && hasManualClampHoles && onResetClampHoles && (
                <Btn size="sm" variant="ghost" className="w-full justify-center !py-0.5 text-[10px]" onClick={onResetClampHoles} title="Restore default clamp holes">
                  <RotateCcw size={10} /> Reset Clamps
                </Btn>
              )}
              {onToggleSlowLastPartCutEnabled && (
                <Btn
                  size="sm"
                  variant={slowLastPartCutEnabled ? "ok" : "default"}
                  className="w-full justify-center !py-1 text-[10px]"
                  onClick={onToggleSlowLastPartCutEnabled}
                  title={
                    slowLastPartCutEnabled
                      ? "Slow last-part cut (1/3 feed): ON — cuts the entire outer profile of the last-cut part at 1/3 XY feed (same bit, plunge unchanged). Click to turn OFF."
                      : "Slow last-part cut (1/3 feed): OFF — click to cut the last-cut part outer profile at 1/3 XY feed."
                  }
                >
                  {slowLastPartCutEnabled ? "1/3 Last: ON" : "1/3 Last: OFF"}
                </Btn>
              )}
              <Btn size="sm" variant="default" className="w-full justify-center !py-1 text-[10px]" onClick={onReNestUnlocked}>
                <RefreshCw size={11} /> Re-nest
              </Btn>
              {viewMode === "2d" && (
                <>
                  <div className="grid grid-cols-2 gap-1">
                    <Btn size="sm" variant="ghost" className="justify-center !py-0.5 !px-1 text-[10px]" onClick={handleRotateOrientation} title="Rotate board 90°">
                      <RotateCw size={11} /> 90°
                    </Btn>
                    <Btn size="sm" variant="ghost" className="justify-center !py-0.5 !px-1 text-[10px]" onClick={handleFitSheet} title="Fit active sheet">
                      <Scan size={11} /> Fit
                    </Btn>
                  </div>
                  <div className="flex items-center justify-between rounded-[4px] border border-stone-200 dark:border-white/[0.09] bg-stone-50 dark:bg-black/20 px-1 py-0.5">
                    <Btn size="sm" variant="ghost" className="!p-0.5" disabled={zoom <= MIN_ZOOM} onClick={() => handleZoomByStep(1 / 1.25)} title="Zoom out"><Minus size={11} /></Btn>
                    <span className="font-mono text-[9.5px] text-ink-200 tabular-nums">{Math.round(zoom * 100)}%</span>
                    <Btn size="sm" variant="ghost" className="!p-0.5" disabled={zoom >= MAX_ZOOM} onClick={() => handleZoomByStep(1.25)} title="Zoom in"><Plus size={11} /></Btn>
                  </div>
                </>
              )}
              {viewMode !== "gcode" && (
                <Btn size="sm" variant="default" className="w-full justify-center !py-1 text-[10px]" onClick={() => setIsFullscreen(true)}>
                  <Expand size={11} /> Fullscreen
                </Btn>
              )}
            </div>
          )}
        </aside>
      )}

      {/* Standard Top Viewport Toolbar (Setup / Export / PTP / Fullscreen) */}
      {!useSideRails && (
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-[#1a1714] px-3 py-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* View Mode Segmented Switcher (Dedicated Sheet View + Full Bed + 3D + NC Code) */}
          <div className="inline-flex rounded-[5px] border border-stone-200 dark:border-white/[0.1] bg-stone-100/90 dark:bg-black/25 p-0.5 text-[10.5px]">
            {mode === "nesting" ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onChangeViewMode("2d");
                    setCanvasScope("sheet");
                  }}
                  className={`rounded-[3px] px-2.5 py-0.5 font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    viewMode === "2d" && canvasScope === "sheet"
                      ? "bg-sky-600 text-white shadow-xs dark:bg-sky-400 dark:text-stone-950"
                      : "text-ink-300 hover:text-ink-100"
                  }`}
                  title="Zoom tightly to the active board sheet for big, clear sequencing & simulation"
                >
                  Sheet View
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeViewMode("2d");
                    setCanvasScope("bed");
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  className={`rounded-[3px] px-2.5 py-0.5 font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    viewMode === "2d" && canvasScope === "bed"
                      ? "bg-sky-600 text-white shadow-xs dark:bg-sky-400 dark:text-stone-950"
                      : "text-ink-300 hover:text-ink-100"
                  }`}
                  title="Show the full CNC working bed including unused zone and park target"
                >
                  Full Bed
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onChangeViewMode("2d")}
                className={`rounded-[3px] px-2.5 py-0.5 font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  viewMode === "2d"
                    ? "bg-sky-600 text-white shadow-xs dark:bg-sky-400 dark:text-stone-950"
                    : "text-ink-300 hover:text-ink-100"
                }`}
              >
                2D Panel
              </button>
            )}
            {(["3d", "gcode"] as const).map((vm) => (
              <button
                key={vm}
                type="button"
                onClick={() => onChangeViewMode(vm)}
                className={`rounded-[3px] px-2.5 py-0.5 font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  viewMode === vm
                    ? "bg-sky-600 text-white shadow-xs dark:bg-sky-400 dark:text-stone-950"
                    : "text-ink-300 hover:text-ink-100"
                }`}
              >
                {vm === "3d" ? "3D Preview" : "NC Code"}
              </button>
            ))}
          </div>

          {viewMode !== "gcode" && (
            <>
              <div className="hidden sm:block h-4 w-px bg-stone-200 dark:bg-white/[0.08]" aria-hidden />
              <div className="flex flex-wrap items-center gap-1">
                {(["profile", "cutout", "hole", "groove"] as const).map((kind) => {
                  const count = paths.filter((p) => p.kind === kind).length;
                  if (!count && mode === "nesting") return null;
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => onToggleKind(kind)}
                      className={`inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                        visibleKinds[kind]
                          ? "border-stone-300/90 dark:border-white/[0.14] bg-stone-50 dark:bg-[#26221e] text-ink-100"
                          : "border-transparent text-ink-400 opacity-55 hover:opacity-85"
                      }`}
                    >
                      <span className="inline-block h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: PATH_COLORS[kind] }} />
                      <span className="capitalize">{kind}</span>
                      <span className="font-mono text-[9.5px] tabular-nums text-ink-400">{count}</span>
                    </button>
                  );
                })}
              </div>

              <select
                className="inp !w-auto !py-0.5 !px-2 !pr-6 text-[10px] font-mono"
                value={toolFilter}
                onChange={(e) => onChangeToolFilter(e.target.value === "all" ? "all" : Number(e.target.value))}
                aria-label="Filter toolpaths by ATC tool"
              >
                <option value="all">All Tools</option>
                {toolNumbers.map((tn) => <option key={tn} value={tn}>T{tn}</option>)}
              </select>

              <button
                type="button"
                onClick={onToggleToolEnvelope}
                className={`rounded-[4px] border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  showToolEnvelope
                    ? "border-teal-500/45 bg-teal-500/12 text-teal-700 dark:text-teal-300"
                    : "border-stone-200 dark:border-white/[0.08] text-ink-400 hover:text-ink-100"
                }`}
              >
                Kerf
              </button>
              {mode === "nesting" && tabsActive && (
                <button
                  type="button"
                  onClick={onToggleTabMarkers}
                  className={`rounded-[4px] border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                    showTabMarkers
                      ? "border-sky-500/45 bg-sky-500/12 text-sky-700 dark:text-sky-300"
                      : "border-stone-200 dark:border-white/[0.08] text-ink-400 hover:text-ink-100"
                  }`}
                >
                  Tabs
                </button>
              )}
              {mode === "nesting" && viewMode === "2d" && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowDirectionArrows((v) => !v)}
                    className={`rounded-[4px] border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      showDirectionArrows
                        ? "border-amber-500/45 bg-amber-500/12 text-amber-800 dark:text-amber-300"
                        : "border-stone-200 dark:border-white/[0.08] text-ink-400 hover:text-ink-100"
                    }`}
                    title="Show or hide cut direction arrows along toolpaths"
                  >
                    Arrows
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRapids((v) => !v)}
                    className={`rounded-[4px] border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      showRapids
                        ? "border-sky-500/45 bg-sky-500/12 text-sky-800 dark:text-sky-300"
                        : "border-stone-200 dark:border-white/[0.08] text-ink-400 hover:text-ink-100"
                    }`}
                    title="Show or hide dashed G0 rapid travel lines from actual simulation moves"
                  >
                    Rapids
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowEntryExit((v) => !v)}
                    className={`rounded-[4px] border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      showEntryExit
                        ? "border-emerald-500/45 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300"
                        : "border-stone-200 dark:border-white/[0.08] text-ink-400 hover:text-ink-100"
                    }`}
                    title="Show entry/exit plunge points and ATC tool-change locations"
                  >
                    Entry/Exit
                  </button>
                </>
              )}
            </>
          )}
        </div>

        {/* Right contextual viewport controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {mode === "nesting" && placedSheet && (
            <>
              {onToggleArrangeSequence && (
                <Btn
                  size="sm"
                  variant={arrangeSequenceActive ? "ok" : "default"}
                  className="!py-0.5 !px-2 text-[10px] whitespace-nowrap shrink-0"
                  onClick={onToggleArrangeSequence}
                  title={arrangeSequenceActive ? "Click to stop Arrange Order mode" : "Click parts in cut order across sheets — advances automatically and stops after the last sheet"}
                >
                  <ListOrdered size={11} /> {arrangeSequenceActive ? `Picking ${arrangePickedOrder.length}/${placedSheet.placed.length} · S${activeSheetIndex + 1}/${allSheets.length} · Done` : "Arrange Order"}
                </Btn>
              )}
              {arrangeSequenceActive && onResetPartOrder && (
                <Btn size="sm" variant="ghost" className="!py-0.5 !px-1.5 text-[10px] whitespace-nowrap shrink-0" onClick={onResetPartOrder} title="Reset to Top-Right → Bottom-Left">
                  Reset TR→BL
                </Btn>
              )}
              {clampEditEnabled && onToggleEditHolesMode && (
                <Btn
                  size="sm"
                  variant={editHolesMode ? "ok" : "default"}
                  className="!py-0.5 !px-2 text-[10px] whitespace-nowrap shrink-0"
                  onClick={onToggleEditHolesMode}
                  title="Lock all parts on this sheet while adding, moving, or deleting clamp holes"
                >
                  <Lock size={11} /> {editHolesMode ? "Holes Mode (Locked)" : "Edit Holes"}
                </Btn>
              )}
              {clampEditEnabled && onToggleClampAddMode && (
                <Btn
                  size="sm"
                  variant={clampAddMode ? "ok" : "default"}
                  className="!py-0.5 !px-2 text-[10px] whitespace-nowrap shrink-0"
                  onClick={onToggleClampAddMode}
                  title="Click the sheet to place a manual clamp hole. Drag holes to move, right-click to delete."
                >
                  <Plus size={11} /> {clampAddMode ? "Click Sheet…" : "Clamp Hole"}
                </Btn>
              )}
              {clampEditEnabled && hasManualClampHoles && onResetClampHoles && (
                <Btn size="sm" variant="ghost" className="!py-0.5 !px-1.5 text-[10px] whitespace-nowrap shrink-0" onClick={onResetClampHoles} title="Restore default clamp holes">
                  Reset Clamps
                </Btn>
              )}
              {onToggleSlowLastPartCutEnabled && (
                <Btn
                  size="sm"
                  variant={slowLastPartCutEnabled ? "ok" : "default"}
                  className="!py-0.5 !px-2 text-[10px] whitespace-nowrap shrink-0"
                  onClick={onToggleSlowLastPartCutEnabled}
                  title={
                    slowLastPartCutEnabled
                      ? "Slow last-part cut (1/3 feed): ON — cuts the entire outer profile of the last-cut part at 1/3 XY feed (same bit, plunge unchanged). Click to turn OFF."
                      : "Slow last-part cut (1/3 feed): OFF — click to cut the last-cut part outer profile at 1/3 XY feed."
                  }
                >
                  {slowLastPartCutEnabled ? "1/3 Last: ON" : "1/3 Last: OFF"}
                </Btn>
              )}
              <Btn size="sm" variant="default" className="!py-0.5 !px-2 text-[10px] whitespace-nowrap shrink-0" onClick={onReNestUnlocked} title="Keep locked parts fixed and re-pack remaining parts">
                <RefreshCw size={11} /> Re-nest
              </Btn>
              <div className="flex items-center gap-0.5 rounded-[5px] border border-stone-200 dark:border-white/[0.1] bg-stone-50 dark:bg-black/20 px-1 py-0.5 shrink-0">
                <Btn size="sm" variant="ghost" className="!p-0.5" disabled={activeSheetIndex <= 0} onClick={() => onSheetIndexChange(activeSheetIndex - 1)}><ChevronLeft size={12} /></Btn>
                <span className="px-1.5 font-mono text-[10px] font-medium text-ink-100 tabular-nums whitespace-nowrap">
                  {activeSheetLabel ? `${activeSheetLabel} · ${activeSheetIndex + 1}/${allSheets.length}` : `Sheet ${activeSheetIndex + 1}/${allSheets.length}`}
                </span>
                <Btn size="sm" variant="ghost" className="!p-0.5" disabled={activeSheetIndex >= allSheets.length - 1} onClick={() => onSheetIndexChange(activeSheetIndex + 1)}><ChevronRight size={12} /></Btn>
              </div>
            </>
          )}

          {mode === "point-to-point" && activePart && (
            <>
              <div className="flex items-center gap-0.5 rounded-[5px] border border-stone-200 dark:border-white/[0.1] bg-stone-50 dark:bg-black/20 px-1 py-0.5">
                <Btn size="sm" variant="ghost" className="!p-0.5" disabled={ptpIndex <= 0} onClick={() => onStepActivePart(-1)}><ChevronLeft size={12} /></Btn>
                <span className="px-1.5 font-mono text-[10px] text-ink-100 tabular-nums">Panel {ptpIndex + 1}/{ptpTotal}</span>
                <Btn size="sm" variant="ghost" className="!p-0.5" disabled={ptpIndex >= ptpTotal - 1} onClick={() => onStepActivePart(1)}><ChevronRight size={12} /></Btn>
              </div>
              <select
                className="inp !w-auto !py-0.5 !px-2 !pr-6 text-[10px]"
                value={ptpFace}
                onChange={(e) => onChangePtpFace(e.target.value as CncPanelFace)}
                aria-label="Active machining panel face"
              >
                <option value="top">Top Face</option>
                <option value="edge-front">Edge Front</option>
                <option value="edge-back">Edge Back</option>
                <option value="edge-left">Edge Left</option>
                <option value="edge-right">Edge Right</option>
              </select>
              <div className="inline-flex rounded-[5px] border border-stone-200 dark:border-white/[0.1] bg-stone-50 dark:bg-black/20 overflow-hidden text-[10px]">
                {([
                  { id: "select", label: "Select" },
                  { id: "drill-blind", label: "+ Bore" },
                  { id: "drill-edge", label: "+ Edge" },
                  { id: "pocket", label: "+ Pocket" },
                ] as const).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPtpTool(t.id)}
                    className={`px-2 py-0.5 font-medium whitespace-nowrap transition-colors ${ptpTool === t.id ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-stone-950" : "text-ink-300 hover:bg-stone-200/60 dark:hover:bg-white/[0.06]"}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowPods((v) => !v)}
                className={`rounded-[4px] border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${showPods ? "border-amber-500/45 bg-amber-500/12 text-amber-700 dark:text-amber-300" : "border-stone-200 dark:border-white/[0.08] text-ink-400"}`}
              >
                Pods
              </button>
            </>
          )}

          {viewMode === "2d" && (
            <div className="flex items-center gap-0.5 rounded-[5px] border border-stone-200 dark:border-white/[0.09] bg-stone-50/90 dark:bg-black/20 px-1 py-0.5">
              {mode === "nesting" && (
                <>
                  <Btn
                    size="sm"
                    variant="ghost"
                    className="!py-0.5 !px-1.5 text-[10px] whitespace-nowrap shrink-0"
                    onClick={handleRotateOrientation}
                    title={`Rotate bed view 90° (current: ${bedOrientation === "horizontal" ? "3050×1220 Horizontal" : "1220×3050 Portrait"})`}
                  >
                    <RotateCw size={11} /> 90°
                  </Btn>
                  <Btn
                    size="sm"
                    variant="ghost"
                    className="!py-0.5 !px-1.5 text-[10px] whitespace-nowrap shrink-0"
                    onClick={handleFitBed}
                    title={`Fit full machine working bed (${bedLayout.bedShort}×${bedLayout.bedLong}mm)`}
                  >
                    <Maximize2 size={11} /> Bed
                  </Btn>
                  <Btn
                    size="sm"
                    variant="ghost"
                    className="!py-0.5 !px-1.5 text-[10px] whitespace-nowrap shrink-0"
                    onClick={handleFitSheet}
                    title={`Fit active sheet (${bedLayout.sheetW}×${bedLayout.sheetH}mm)`}
                  >
                    <Scan size={11} /> Sheet
                  </Btn>
                  {onToggleSnap && (
                    <Btn
                      size="sm"
                      variant={snapEnabled ? "primary" : "ghost"}
                      className="!py-0.5 !px-1.5 text-[10px] whitespace-nowrap shrink-0"
                      onClick={onToggleSnap}
                      aria-pressed={snapEnabled}
                      title={snapEnabled ? "Snap ON: snaps gently to margins & neighbor parts (hold Alt while dragging to bypass)" : "Snap OFF: pure free-form dragging anywhere"}
                    >
                      <Magnet size={11} /> Snap
                    </Btn>
                  )}
                  {onToggleFreeDrag && (
                    <Btn
                      size="sm"
                      variant={freeDragEnabled ? "primary" : "ghost"}
                      className="!py-0.5 !px-1.5 text-[10px] whitespace-nowrap shrink-0"
                      onClick={onToggleFreeDrag}
                      aria-pressed={freeDragEnabled}
                      title={freeDragEnabled ? "Free Drag ON: drag parts outside the sheet and rearrange freely" : "Free Drag OFF: keep parts clamped inside sheet margins"}
                    >
                      <Move size={11} /> Free
                    </Btn>
                  )}
                  {onToggleAutoPush && (
                    <Btn
                      size="sm"
                      variant={autoPushEnabled ? "primary" : "ghost"}
                      className="!py-0.5 !px-1.5 text-[10px] whitespace-nowrap shrink-0"
                      disabled={freeDragEnabled}
                      onClick={onToggleAutoPush}
                      aria-pressed={autoPushEnabled}
                      title={freeDragEnabled ? "Turn off Free Drag to use Auto Push" : autoPushEnabled ? "Auto Push ON: slides unlocked neighbors aside while keeping cut-bit + 0.01mm spacing" : "Auto Push OFF: jumps to nearest free spot without pushing neighbors"}
                    >
                      <Move size={11} /> Push
                    </Btn>
                  )}
                  <div className="mx-0.5 h-3.5 w-px bg-stone-200 dark:bg-white/[0.08]" aria-hidden />
                </>
              )}
              <Btn size="sm" variant="ghost" className="!p-0.5" disabled={zoom <= MIN_ZOOM} onClick={() => handleZoomByStep(1 / 1.25)} title="Zoom out"><Minus size={12} /></Btn>
              <span className="min-w-[38px] text-center font-mono text-[10px] text-ink-200 tabular-nums">{Math.round(zoom * 100)}%</span>
              <Btn size="sm" variant="ghost" className="!p-0.5" disabled={zoom >= MAX_ZOOM} onClick={() => handleZoomByStep(1.25)} title="Zoom in"><Plus size={12} /></Btn>
            </div>
          )}

          {previewTruthLabel && (
            <span
              className="hidden xl:inline-flex items-center rounded-[4px] border border-stone-300/80 dark:border-white/[0.12] bg-stone-50/90 dark:bg-black/25 px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-ink-300 whitespace-nowrap shrink-0"
              title="Distinguishes internal CAM toolpath preview from parsed post-processed G-code verification"
            >
              {previewTruthLabel}
            </span>
          )}
          {onValidateProgram && (
            <Btn
              size="sm"
              variant={
                validationBadgeStatus === "red"
                  ? "danger"
                  : validationBadgeStatus === "amber"
                    ? "warn"
                    : "ok"
              }
              className="!py-0.5 !px-2 text-[10px] font-semibold whitespace-nowrap shrink-0"
              onClick={onValidateProgram}
              title="Run full CNC Pre-Flight validation checks"
            >
              Validate CNC
            </Btn>
          )}
          {viewMode !== "gcode" && (
            <Btn
              size="sm"
              variant={isFullscreen ? "primary" : "default"}
              className="!py-0.5 !px-2 text-[10px] whitespace-nowrap shrink-0"
              onClick={() => setIsFullscreen((f) => !f)}
              title={isFullscreen ? "Exit fullscreen (Esc)" : "Expand 3-panel CNC workspace to full screen"}
            >
              {isFullscreen ? <><Minimize2 size={11} /> Exit Full</> : <><Expand size={11} /> Full</>}
            </Btn>
          )}
        </div>
      </div>
      )}

      {/* Interactive Main Canvas Area (100% height when side rails active!) */}
      <div
        ref={canvasWrapRef}
        className="relative h-[420px] sm:h-[520px] lg:h-auto lg:flex-1 lg:min-w-0 lg:min-h-0 overflow-hidden flex flex-col items-center justify-center select-none"
        onContextMenu={(e) => {
          if (e.defaultPrevented) return;
          if (viewMode === "gcode") return;
          if ((e.target as HTMLElement)?.closest("input, textarea, select, [data-native-context-menu], button")) return;
          e.preventDefault();
          e.stopPropagation();
          const items: ContextMenuItem[] = [];
          if (viewMode === "2d") {
            items.push(
              {
                id: "cnc-fit-sheet",
                label: "Fit Active Sheet",
                icon: <Scan size={13} />,
                onSelect: handleFitSheet,
              },
              {
                id: "cnc-fit-bed",
                label: "Fit Full Bed",
                icon: <Maximize2 size={13} />,
                onSelect: handleFitBed,
              },
              {
                id: "cnc-rot-orient",
                label: "Rotate View 90°",
                icon: <RotateCw size={13} />,
                onSelect: handleRotateOrientation,
              },
            );
          }
          if (mode === "nesting" && placedSheet) {
            if (onToggleArrangeSequence) {
              items.push(
                { kind: "separator", id: "cnc-sep-seq" },
                {
                  id: "cnc-arrange-seq",
                  label: arrangeSequenceActive ? "Exit Arrange Cut Order" : "Arrange Cut Order",
                  icon: <ListOrdered size={13} />,
                  checked: arrangeSequenceActive,
                  onSelect: onToggleArrangeSequence,
                },
              );
            }
            if (onMirrorSheet || onResetSheetMirror) {
              items.push({ kind: "separator", id: "cnc-sep-mirror" });
            }
            if (onMirrorSheet) {
              items.push(
                {
                  id: "cnc-mirror-x",
                  label: "Mirror Sheet X (Left ↔ Right)",
                  icon: <FlipHorizontal size={13} />,
                  disabled: isSheetFrozen,
                  locked: isSheetFrozen,
                  disabledReason: "Frozen cut sheet is locked",
                  onSelect: () => onMirrorSheet("x"),
                },
                {
                  id: "cnc-mirror-y",
                  label: "Mirror Sheet Y (Top ↔ Bottom)",
                  icon: <FlipVertical size={13} />,
                  disabled: isSheetFrozen,
                  locked: isSheetFrozen,
                  disabledReason: "Frozen cut sheet is locked",
                  onSelect: () => onMirrorSheet("y"),
                },
              );
            }
            if (onResetSheetMirror && hasMirroredParts) {
              items.push({
                id: "cnc-reset-mirror",
                label: "Reset Sheet Mirror",
                icon: <RotateCcw size={13} />,
                danger: true,
                disabled: isSheetFrozen,
                locked: isSheetFrozen,
                disabledReason: "Frozen cut sheet is locked",
                confirmLabel: "Clear mirror flags?",
                onSelect: onResetSheetMirror,
              });
            }
            items.push(
              { kind: "separator", id: "cnc-sep-overlays" },
              {
                id: "cnc-toggle-env",
                label: "Tool Diameter Envelope",
                icon: <Crosshair size={13} />,
                checked: showToolEnvelope,
                onSelect: onToggleToolEnvelope,
              },
              {
                id: "cnc-toggle-arrows",
                label: "Direction Arrows",
                icon: <Compass size={13} />,
                checked: showDirectionArrows,
                onSelect: () => setShowDirectionArrows((v) => !v),
              },
              {
                id: "cnc-toggle-rapids",
                label: "Rapid Moves",
                icon: <Zap size={13} />,
                checked: showRapids,
                onSelect: () => setShowRapids((v) => !v),
              },
              {
                id: "cnc-toggle-entry",
                label: "Entry / Exit Markers",
                icon: <Move size={13} />,
                checked: showEntryExit,
                onSelect: () => setShowEntryExit((v) => !v),
              },
              { kind: "separator", id: "cnc-sep-renest" },
              {
                id: "cnc-renest-unlocked",
                label: "Re-nest Unlocked Parts",
                icon: <RefreshCw size={13} />,
                disabled: isSheetFrozen,
                locked: isSheetFrozen,
                disabledReason: "Frozen cut sheet is locked",
                confirmLabel: "Re-nest unlocked parts?",
                onSelect: onReNestUnlocked,
              },
            );
          }
          if (onToggleFullscreen || controlledFullscreen !== undefined) {
            items.push(
              { kind: "separator", id: "cnc-sep-fs" },
              {
                id: "cnc-fullscreen",
                label: isFullscreen ? "Exit Fullscreen" : "Fullscreen Viewport",
                icon: isFullscreen ? <Minimize2 size={13} /> : <Expand size={13} />,
                onSelect: () => setIsFullscreen((v) => !v),
              },
            );
          }
          if (!items.length) return;
          openContextMenu({
            x: e.clientX,
            y: e.clientY,
            header: {
              title: placedSheet ? `Sheet #${placedSheet.index + 1}` : "CNC Viewport",
              subtitle: viewMode === "3d" ? "3D Cut Simulation" : mode === "point-to-point" ? "Point-to-Point View" : `${bedLayout.sheetW}×${bedLayout.sheetH} mm`,
              badge: isSheetFrozen ? "Frozen" : arrangeSequenceActive ? "Order" : undefined,
              badgeTone: isSheetFrozen ? "ok" : arrangeSequenceActive ? "info" : "default",
            },
            items,
          });
        }}
      >
        {(() => {
          const activeRedCount = placementAudit?.totalConflicts ?? 0;
          const totalProjectRed = projectPlacementConflicts?.totalRedParts ?? activeRedCount;
          const otherRedSheets = projectPlacementConflicts?.otherSheetsCount ?? 0;
          const hasRed = totalProjectRed > 0 && mode === "nesting" && viewMode === "2d";
          const hasTightMargin = Boolean(placementAudit?.hasTightMarginWarning) && mode === "nesting" && viewMode === "2d";
          const tightMarginList = hasTightMargin && placementAudit ? Array.from(placementAudit.tightMarginByIndex.values()) : [];
          const showArrange = arrangeSequenceActive && mode === "nesting" && viewMode === "2d" && Boolean(placedSheet);
          const showMsg = Boolean(placementMessage) && placementMessage !== dismissedPlacementMsg && mode === "nesting" && viewMode === "2d";
          if (!showArrange && !showMsg && !hasRed && !hasTightMargin) return null;
          const posStyle = statusHudPos
            ? { left: statusHudPos.x, top: statusHudPos.y }
            : statusHudSide === "left"
              ? { left: 12, top: 12 }
              : { right: 12, top: 12 };
          if (showArrange && statusHudCollapsed && !hasRed && !hasTightMargin) {
            return (
              <div
                ref={statusHudRef}
                style={posStyle}
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute z-20 inline-flex items-center gap-1 rounded-[5px] border border-teal-500/50 bg-white/95 dark:bg-[#1a1714]/95 px-2 py-1 text-[10px] font-semibold text-teal-800 dark:text-teal-200 shadow-md backdrop-blur-xs"
              >
                <button
                  type="button"
                  onPointerDown={beginStatusHudDrag}
                  onPointerMove={updateStatusHudDrag}
                  onPointerUp={endStatusHudDrag}
                  onPointerCancel={endStatusHudDrag}
                  title="Drag to move"
                  className="cursor-grab active:cursor-grabbing text-ink-400 hover:text-ink-100 p-0.5"
                >
                  <GripHorizontal size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => setStatusHudCollapsed(false)}
                  className="hover:underline whitespace-nowrap"
                  title="Expand Arrange Order bar"
                >
                  Arrange #{arrangePickedOrder.length + 1} · S{activeSheetIndex + 1}/{allSheets.length}
                </button>
                <button
                  type="button"
                  onClick={() => setHudDockSide(statusHudSide === "left" ? "right" : "left")}
                  title={statusHudSide === "left" ? "Move to right" : "Move to left"}
                  className="text-ink-400 hover:text-ink-100 p-0.5"
                >
                  {statusHudSide === "left" ? <PanelRight size={11} /> : <PanelLeft size={11} />}
                </button>
              </div>
            );
          }
          return (
            <div
              ref={statusHudRef}
              style={posStyle}
              onPointerDown={(e) => e.stopPropagation()}
              className={`absolute z-20 w-[280px] max-w-[calc(100%-24px)] rounded-[6px] border bg-white/95 dark:bg-[#1a1714]/95 shadow-md backdrop-blur-xs text-[10.5px] ${
                hasRed
                  ? "border-red-500/70 text-red-950 dark:text-red-100"
                  : hasTightMargin
                    ? "border-amber-500/70 text-amber-950 dark:text-amber-100"
                    : showArrange
                      ? "border-teal-500/50 text-teal-900 dark:text-teal-100"
                      : "border-sky-500/40 text-sky-900 dark:text-sky-100"
              }`}
              role={hasRed ? "alert" : hasTightMargin ? "status" : undefined}
            >
              <div
                className={`flex items-center justify-between gap-1 rounded-t-[5px] px-2 py-1 border-b ${
                  hasRed
                    ? "border-red-500/30 bg-red-50/95 dark:bg-red-950/60"
                    : hasTightMargin
                      ? "border-amber-500/35 bg-amber-50/95 dark:bg-amber-950/55"
                      : showArrange
                        ? "border-teal-500/25 bg-teal-50/90 dark:bg-teal-950/40"
                        : "border-sky-500/20 bg-sky-50/90 dark:bg-sky-950/35"
                }`}
              >
                <button
                  type="button"
                  onPointerDown={beginStatusHudDrag}
                  onPointerMove={updateStatusHudDrag}
                  onPointerUp={endStatusHudDrag}
                  onPointerCancel={endStatusHudDrag}
                  title="Drag to move anywhere on the sheet"
                  className="inline-flex min-w-0 flex-1 items-center gap-1 text-left cursor-grab active:cursor-grabbing font-semibold text-[10px]"
                >
                  <GripHorizontal size={12} className="shrink-0 opacity-65" />
                  {hasRed && <AlertTriangle size={11} className="shrink-0 text-red-600 dark:text-red-400" />}
                  {!hasRed && hasTightMargin && <AlertTriangle size={11} className="shrink-0 text-amber-600 dark:text-amber-400" />}
                  <span className="truncate">
                    {hasRed
                      ? `Export Blocked · ${totalProjectRed} Red Part${totalProjectRed === 1 ? "" : "s"}`
                      : hasTightMargin
                        ? "Reduced Margin · Can Cut"
                        : showArrange
                          ? `Arrange Order · Sheet ${activeSheetIndex + 1}/${allSheets.length}`
                          : "CNC Status"}
                  </span>
                </button>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setHudDockSide("left")}
                    title="Dock to left side"
                    aria-label="Dock status box to left"
                    className={`rounded-[3px] p-0.5 transition-colors ${
                      !statusHudPos && statusHudSide === "left"
                        ? "bg-black/10 dark:bg-white/15 text-ink-100"
                        : "text-ink-400 hover:bg-black/5 dark:hover:bg-white/10 hover:text-ink-100"
                    }`}
                  >
                    <PanelLeft size={11} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setHudDockSide("right")}
                    title="Dock to right side"
                    aria-label="Dock status box to right"
                    className={`rounded-[3px] p-0.5 transition-colors ${
                      !statusHudPos && statusHudSide === "right"
                        ? "bg-black/10 dark:bg-white/15 text-ink-100"
                        : "text-ink-400 hover:bg-black/5 dark:hover:bg-white/10 hover:text-ink-100"
                    }`}
                  >
                    <PanelRight size={11} />
                  </button>
                  {!hasRed && (
                    <button
                      type="button"
                      onClick={() => {
                        if (showArrange) setStatusHudCollapsed(true);
                        else setDismissedPlacementMsg(placementMessage);
                      }}
                      title={showArrange ? "Minimize to small badge" : "Dismiss message"}
                      aria-label={showArrange ? "Minimize Arrange Order box" : "Dismiss status message"}
                      className="rounded-[3px] p-0.5 text-ink-400 hover:bg-black/5 dark:hover:bg-white/10 hover:text-ink-100"
                    >
                      {showArrange ? <Minus size={11} /> : <X size={11} />}
                    </button>
                  )}
                </div>
              </div>
              <div className="px-2.5 py-1.5 space-y-1.5 text-[10px] leading-snug">
                {hasRed && (
                  <>
                    <div className="text-[10px] text-red-800 dark:text-red-200 font-medium">
                      {activeRedCount > 0
                        ? `${activeRedCount} part${activeRedCount === 1 ? "" : "s"} outside margin or overlapping on this sheet.`
                        : `Conflicts remain on ${otherRedSheets} other sheet${otherRedSheets === 1 ? "" : "s"}.`}
                      {activeRedCount > 0 && otherRedSheets > 0 && ` (+${otherRedSheets} other sheet${otherRedSheets === 1 ? "" : "s"})`}
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {onJumpToRed && (
                        <button
                          type="button"
                          onClick={onJumpToRed}
                          className="inline-flex items-center gap-1 rounded-[4px] border border-red-500/50 bg-red-600 px-1.5 py-0.5 text-[9.5px] font-semibold text-white hover:bg-red-700 cursor-pointer"
                          title="Jump and zoom to the next red part"
                        >
                          <Crosshair size={10} /> Jump to Red
                        </button>
                      )}
                      {onPullInside && activeRedCount > 0 && (
                        <button
                          type="button"
                          onClick={onPullInside}
                          className="inline-flex items-center gap-1 rounded-[4px] border border-red-500/45 bg-white dark:bg-red-950/70 px-1.5 py-0.5 text-[9.5px] font-semibold text-red-700 dark:text-red-200 hover:bg-red-50 dark:hover:bg-red-900/60 cursor-pointer"
                          title="Pull out-of-margin or overlapping part back inside the safe sheet margins"
                        >
                          <Scan size={10} /> Pull Inside
                        </button>
                      )}
                      {onUndoPlacement && (
                        <button
                          type="button"
                          disabled={!canUndoPlacement}
                          onClick={onUndoPlacement}
                          className="inline-flex items-center gap-1 rounded-[4px] border border-stone-300 dark:border-white/20 bg-white dark:bg-black/30 px-1.5 py-0.5 text-[9.5px] font-semibold text-ink-200 hover:bg-stone-100 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                          title="Undo last part move (Ctrl+Z)"
                        >
                          <Undo2 size={10} /> Undo
                        </button>
                      )}
                    </div>
                  </>
                )}
                {hasTightMargin && (
                  <div className={`space-y-1 text-[10px] text-amber-900 dark:text-amber-200 ${hasRed ? "border-t border-amber-500/30 pt-1" : ""}`}>
                    <div className="font-semibold">Back fits sheet with smaller edge margin:</div>
                    {tightMarginList.map((w) => (
                      <div key={w.partIndex} className="font-mono text-[9.5px] tabular-nums leading-snug">
                        {w.message}
                      </div>
                    ))}
                  </div>
                )}
                {showArrange && placedSheet && (
                  <div className={`flex items-center justify-between gap-2 font-medium ${hasRed || hasTightMargin ? "border-t border-current/20 pt-1" : ""}`}>
                    <span>Click parts in cut order (next: <b>#{arrangePickedOrder.length + 1}</b>)</span>
                    <span className="font-mono text-[9.5px] tabular-nums opacity-75 shrink-0">
                      {arrangePickedOrder.length}/{placedSheet.placed.length}
                    </span>
                  </div>
                )}
                {showMsg && (
                  <div className={showArrange || hasRed ? "text-[9.5px] opacity-85 border-t border-current/15 pt-1" : "font-medium"}>
                    {placementMessage}
                  </div>
                )}
                {showArrange && (
                  <div className="text-[9.5px] opacity-65">
                    Auto-advances across sheets · click Done to stop early
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* Crisp Floating CAD Hover Inspector Card */}
        {mode === "nesting" && viewMode === "2d" && placedSheet && hoveredEntity && (
          <div
            className={`pointer-events-none absolute top-3 ${
              !statusHudPos &&
              statusHudSide === "left" &&
              (arrangeSequenceActive || (placementMessage && placementMessage !== dismissedPlacementMsg) || (projectPlacementConflicts?.totalRedParts ?? placementAudit?.totalConflicts ?? 0) > 0)
                ? "right-3"
                : "left-3"
            } z-20 w-[268px] rounded-[6px] border border-stone-300/90 dark:border-white/[0.13] bg-white/95 dark:bg-[#1a1714]/95 shadow-md backdrop-blur-xs overflow-hidden text-[10.5px]`}
            role="status"
          >
            {hoveredEntity.kind === "part" ? (
              <>
                <div className="flex items-center justify-between gap-2 border-b border-stone-200/80 dark:border-white/[0.08] bg-stone-50/90 dark:bg-[#221e19] px-2.5 py-1.5">
                  <span className="font-semibold text-ink-100 truncate">
                    <span className="font-mono text-sky-700 dark:text-sky-300 mr-1.5">#{String(hoveredEntity.cutSequence).padStart(2, "0")}</span>
                    {hoveredEntity.part.name}
                  </span>
                  <span className={`font-mono text-[9.5px] font-semibold shrink-0 ${
                    isSpareToeKickPart(hoveredEntity.part)
                      ? "text-emerald-700 dark:text-emerald-300"
                      : hoveredEntity.locked
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-ink-400"
                  }`}>
                    {isSpareToeKickPart(hoveredEntity.part)
                      ? "EXTRA"
                      : hoveredEntity.locked
                        ? "LOCKED"
                        : [
                            effectiveRotDeg(hoveredEntity) > 0 ? `ROT ${effectiveRotDeg(hoveredEntity)}°` : "",
                            hoveredEntity.mirrorX ? "MX" : "",
                            hoveredEntity.mirrorY ? "MY" : "",
                          ].filter(Boolean).join(" ") || "0°"}
                  </span>
                </div>
                <div className="grid grid-cols-[68px_minmax(0,1fr)] gap-x-2 gap-y-1 px-2.5 py-2 text-[10px] font-mono tabular-nums">
                  <span className="font-sans text-ink-400">Size</span>
                  <span className="text-ink-100">{hoveredEntity.w.toFixed(1)} × {hoveredEntity.h.toFixed(1)} × {hoveredEntity.part.thickness} mm</span>
                  <span className="font-sans text-ink-400">Origin</span>
                  <span className="text-ink-200">X {hoveredEntity.x.toFixed(1)} · Y {hoveredEntity.y.toFixed(1)}</span>
                  <span className="font-sans text-ink-400">Cabinet</span>
                  <span className="font-sans text-ink-200 truncate">{hoveredEntity.part.cabName}</span>
                  <span className="font-sans text-ink-400">Banding</span>
                  <span className="text-teal-700 dark:text-teal-300">{formatBandSummary(hoveredEntity.part)}</span>
                  <span className="font-sans text-ink-400">Features</span>
                  <span className="text-ink-200">{hoveredEntity.part.holes.length} bores · {hoveredEntity.part.grooves.length} grooves</span>
                </div>
                {(() => {
                  const conflict = placementAudit?.conflictsByIndex.get(hoveredEntity.index);
                  if (!conflict) return null;
                  return (
                    <div className="border-t border-red-500/35 bg-red-50/95 dark:bg-red-950/60 px-2.5 py-1.5 text-[10px] text-red-800 dark:text-red-200 space-y-0.5">
                      <div className="font-semibold flex items-center gap-1">
                        <AlertTriangle size={10} /> Export Blocked
                      </div>
                      {conflict.reasons.map((r, ri) => (
                        <div key={ri} className="leading-snug">{r}</div>
                      ))}
                    </div>
                  );
                })()}
              </>
            ) : hoveredEntity.kind === "hole" ? (
              <div className="px-2.5 py-2 space-y-1">
                <div className="font-semibold text-ink-100">
                  Bore ({hoveredEntity.hole.kind}) · <span className="font-normal text-ink-300">{hoveredEntity.partName}</span>
                </div>
                <div className="font-mono text-[10px] tabular-nums text-rose-600 dark:text-rose-400">
                  Ø{hoveredEntity.hole.dia} mm × D{hoveredEntity.hole.depth} mm · X{hoveredEntity.sheetX.toFixed(1)} Y{hoveredEntity.sheetY.toFixed(1)}
                </div>
              </div>
            ) : hoveredEntity.kind === "groove" ? (
              <div className="px-2.5 py-2 space-y-1">
                <div className="font-semibold text-ink-100">
                  Groove ({hoveredEntity.groove.kind ?? "drawer"}) · <span className="font-normal text-ink-300">{hoveredEntity.partName}</span>
                </div>
                <div className="font-mono text-[10px] tabular-nums text-rose-600 dark:text-rose-400">
                  W {hoveredEntity.groove.width} mm · Len {hoveredEntity.lengthMm.toFixed(1)} mm
                </div>
              </div>
            ) : (
              <div className="px-2.5 py-2 space-y-1">
                <div className="font-semibold text-ink-100 capitalize">
                  {hoveredEntity.path.kind} toolpath · <span className="font-mono text-sky-700 dark:text-sky-300">T{hoveredEntity.path.toolNumber} Ø{hoveredEntity.path.toolDiameter}</span>
                </div>
                <div className="font-mono text-[10px] tabular-nums text-ink-300">
                  Depth {hoveredEntity.depthMm.toFixed(1)} mm{hoveredEntity.partName ? ` · ${hoveredEntity.partName}` : ""}
                </div>
              </div>
            )}
          </div>
        )}

        {viewMode === "gcode" ? (
          <CncCodeViewer
            program={program}
            extension={programExtension}
            controller={postController}
            workOffset={workOffset}
            materialZZero={materialZZero}
            simTimeline={simTimeline}
            activeLineNumber={activeLineNumber}
            onJumpToCodeLine={onJumpToCodeLine}
            validationReport={validationReport}
            initialCompareOpen={compareK4Default}
          />
        ) : viewMode === "3d" ? (
          effective3DSheet ? (
            <CncCut3DCanvas
              sheet={effective3DSheet}
              margin={effective3DMargin}
              moves={threeDMoves}
              progress={progress}
              playing={playing}
              theme={isDark ? "dark" : "light"}
              screwHoles={mode === "nesting" ? screwHoles : []}
              activeToolDiameter={activeTool?.diameter ?? 6}
              activeToolShape={activeTool?.toolShape}
              tools={profile?.tools ?? []}
              originCorner={origin}
              workAreaX={profile?.workAreaX ?? 1220}
              workAreaY={profile?.workAreaY ?? 3050}
              homeX={resolvedHomeX}
              homeY={resolvedHomeY}
              bedOrientation={bedOrientation}
              safeZ={safeZ}
              exactStopG61={/\bG61\b/.test(program)}
              onChangeProgress={onChangeProgress}
            />
          ) : (
            <div className="flex min-h-[300px] w-full flex-1 items-center justify-center rounded-[5px] border border-stone-200 dark:border-white/[0.08] bg-white/80 dark:bg-[#1a1714]/80 text-xs text-ink-400">
              Select a panel or sheet to preview 3D cut simulation.
            </div>
          )
        ) : mode === "point-to-point" && activePart && activePartKey ? (
          /* POINT-TO-POINT 1:1 INTERACTIVE PANEL MACHINING EDITOR */
          <svg
            ref={sheetSvgRef}
            viewBox="0 0 1300 900"
            preserveAspectRatio="xMidYMid meet"
            onPointerDown={beginCanvasPan}
            onPointerMove={updateCanvasPan}
            onPointerUp={endCanvasPan}
            onPointerCancel={endCanvasPan}
            className={`block h-full w-full bg-[#e9e3d8] dark:bg-[#12110f] ${
              ptpTool !== "select" ? "cursor-crosshair" : isPanning ? "cursor-grabbing" : "cursor-grab"
            }`}
            onClick={(e) => {
              if (ptpTool === "select") return;
              const svg = e.currentTarget;
              const pt = svg.createSVGPoint();
              pt.x = e.clientX;
              pt.y = e.clientY;
              const ctm = svg.getScreenCTM();
              if (!ctm) return;
              const inv = pt.matrixTransform(ctm.inverse());
              const ux = (inv.x - 650 - pan.x) / zoom + 650;
              const uy = (inv.y - 450 - pan.y) / zoom + 450;
              const mmX = Math.max(0, Math.min(ptpW, (ux - ptpPadX) / ptpScale));
              const mmY = Math.max(0, Math.min(ptpH, ptpH - (uy - ptpPadY) / ptpScale));
              onAddOperationAtPoint(activePartKey, ptpTool, Number(mmX.toFixed(1)), Number(mmY.toFixed(1)));
              setPtpTool("select");
            }}
          >
            <g transform={`translate(${650 + pan.x} ${450 + pan.y}) scale(${zoom}) translate(-650 -450)`}>
              {/* Vacuum Pods / Clamps */}
              {showPods && [0.22, 0.78].map((rx) => [0.25, 0.75].map((ry) => (
                <g key={`pod-${rx}-${ry}`} opacity={0.48} pointerEvents="none">
                  <rect
                    x={px(ptpW * rx) - 24}
                    y={py(ptpH * ry) - 24}
                    width={48}
                    height={48}
                    rx={6}
                    fill={isDark ? "#26221e" : "#d9d1c3"}
                    stroke="#c47a1f"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                  <circle cx={px(ptpW * rx)} cy={py(ptpH * ry)} r={7} fill="#c47a1f" fillOpacity={0.35} />
                </g>
              )))}

              {/* Panel Stock Outline */}
              {activePart.shape === "poly" && activePart.outline.length > 2 ? (
                <polygon
                  points={activePart.outline.map(([ox, oy]) => `${px(ox)},${py(oy)}`).join(" ")}
                  fill={isDark ? "#241f1a" : "#fffcf6"}
                  stroke={isDark ? "#e1dad0" : "#29241f"}
                  strokeWidth="2"
                />
              ) : (
                <rect
                  x={px(0)}
                  y={py(ptpH)}
                  width={ptpW * ptpScale}
                  height={ptpH * ptpScale}
                  fill={isDark ? "#241f1a" : "#fffcf6"}
                  stroke={isDark ? "#e1dad0" : "#29241f"}
                  strokeWidth="2"
                />
              )}

              {/* Active Edge Highlight */}
              {ptpFace === "edge-front" && <line x1={px(0)} y1={py(0)} x2={px(ptpW)} y2={py(0)} stroke="#14b8a6" strokeWidth="5" />}
              {ptpFace === "edge-back" && <line x1={px(0)} y1={py(ptpH)} x2={px(ptpW)} y2={py(ptpH)} stroke="#14b8a6" strokeWidth="5" />}
              {ptpFace === "edge-left" && <line x1={px(0)} y1={py(0)} x2={px(0)} y2={py(ptpH)} stroke="#14b8a6" strokeWidth="5" />}
              {ptpFace === "edge-right" && <line x1={px(ptpW)} y1={py(0)} x2={px(ptpW)} y2={py(ptpH)} stroke="#14b8a6" strokeWidth="5" />}

              <text x={px(0)} y={py(ptpH) - 10} fill={isDark ? "#94a3b8" : "#475569"} fontSize="13" fontFamily="monospace">
                {activePart.cabName} · {activePart.name} · {ptpW.toFixed(1)} × {ptpH.toFixed(1)} × {activePart.thickness} mm · Face: {ptpFace.toUpperCase()}
              </text>

              {/* Operations + Toolpaths Overlay */}
              {partOps.map((op) => {
                const isSel = selection?.kind === "operation" && selection.operationId === op.id;
                const opPaths = profile ? generateOperationToolpaths(op, activePart, profile) : [];
                const col = !op.enabled
                  ? "#64748b"
                  : op.type === "drill-edge"
                    ? "#14b8a6"
                    : op.type === "pocket" || op.type === "cutout"
                      ? "#c084fc"
                      : op.type.startsWith("drill")
                        ? "#ef4444"
                        : op.type === "profile"
                          ? "#fb923c"
                          : "#38bdf8";

                return (
                  <g
                    key={op.id}
                    opacity={op.enabled ? 1 : 0.35}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectTarget({ kind: "operation", partKey: op.partKey, operationId: op.id });
                    }}
                  >
                    {opPaths.map((p) => {
                      if (p.center && p.radius === 0) {
                        const rPx = Math.max(4, (op.diameter / 2) * ptpScale);
                        return (
                          <g key={p.id}>
                            <circle
                              cx={px(p.center[0])}
                              cy={py(p.center[1])}
                              r={rPx}
                              fill={col}
                              fillOpacity={isSel ? 0.5 : 0.25}
                              stroke={isSel ? "#facc15" : col}
                              strokeWidth={isSel ? 3 : 1.5}
                            />
                            {op.type === "drill-edge" && (
                              <circle cx={px(p.center[0])} cy={py(p.center[1])} r={rPx + 4} fill="none" stroke="#14b8a6" strokeWidth="1.5" strokeDasharray="3 2" />
                            )}
                          </g>
                        );
                      }
                      const pts = toolpathPoints(p);
                      return (
                        <polyline
                          key={p.id}
                          points={pts.map(([x, y]) => `${px(x)},${py(y)}`).join(" ")}
                          fill="none"
                          stroke={isSel ? "#facc15" : col}
                          strokeWidth={isSel ? 3 : Math.max(1.5, showToolEnvelope ? p.toolDiameter * ptpScale * 0.25 : 2)}
                          strokeLinejoin="round"
                          strokeLinecap="round"
                        />
                      );
                    })}
                    {(op.type === "drill-blind" || op.type === "drill-hinge" || op.type === "drill-shelf" || op.type === "drill-through") &&
                      op.center && (
                        <title>{`${op.label} · Ø${op.diameter}mm × Z-${op.depth}mm (${op.drillSpindleId ? op.drillSpindleId.toUpperCase() : `T${op.toolNumber}`})`}</title>
                      )}
                  </g>
                );
              })}

              {/* Point-to-Point Live Simulation Backplot */}
              <g data-simulation-overlay>
                {simMoves.slice(0, activeSimState?.moveIndex ?? 0).map((m, idx) => {
                  if (Math.hypot(m.to[0] - m.from[0], m.to[1] - m.from[1]) < 1e-4) return null;
                  const isRap = m.kind === "rapid" || m.kind === "retract";
                  return (
                    <line
                      key={`ptp-done-${idx}`}
                      x1={px(m.from[0])}
                      y1={py(m.from[1])}
                      x2={px(m.to[0])}
                      y2={py(m.to[1])}
                      stroke={isRap ? RAPID_COLOR : "#facc15"}
                      strokeWidth={isRap ? 1.5 : 2.8}
                      strokeDasharray={isRap ? "4 4" : undefined}
                      opacity={0.9}
                    />
                  );
                })}
                {toolPosition && (
                  <circle
                    cx={px(toolPosition[0])}
                    cy={py(toolPosition[1])}
                    r={Math.max(5, ((activeTool?.diameter ?? 5) * ptpScale) / 2)}
                    fill="#fbbf24"
                    stroke="#0f172a"
                    strokeWidth="2"
                  />
                )}
              </g>

              <circle cx={px(0)} cy={py(0)} r="5" fill="#ef4444" />
              <text x={px(0) + 8} y={py(0) + 15} fill="#ef4444" fontSize="11" fontWeight="700" fontFamily="monospace">
                X0 Y0
              </text>
            </g>
          </svg>
        ) : placedSheet ? (
          /* NESTING 1:1 PRECISION MACHINE WORKING BED + ACTIVE STOCK SHEET */
          <svg
            ref={sheetSvgRef}
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            preserveAspectRatio="xMidYMid meet"
            onPointerDown={beginCanvasPan}
            onPointerMove={updateCanvasPan}
            onPointerUp={endCanvasPan}
            onPointerCancel={endCanvasPan}
            onClick={(event) => {
              if (!clampAddMode || !onAddClampHole || !placedSheet) return;
              if (event.button !== 0) return;
              const pt = clientToSheetMm(event.clientX, event.clientY);
              if (!pt) return;
              onAddClampHole(pt[0], pt[1]);
            }}
            onPointerLeave={() => setHoveredEntity(null)}
            className={`block h-full w-full bg-[#e9e3d8] dark:bg-[#12110f] ${
              arrangeSequenceActive || clampAddMode ? "cursor-crosshair" : isPanning ? "cursor-grabbing" : "cursor-grab"
            }`}
            role="img"
            aria-label={`1:1 CNC bed (${bedLayout.bedShort}×${bedLayout.bedLong}mm) and sheet ${placedSheet.index + 1} (${bedLayout.sheetW}×${bedLayout.sheetH}mm)`}
          >
            <defs>
              <marker id="start-arrow" markerWidth="6" markerHeight="6" refX="4.5" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6 Z" fill={PATH_COLORS.profile} />
              </marker>
              <linearGradient id="cnc-sheet-fill" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={sheetPalette.bgStart} />
                <stop offset="100%" stopColor={sheetPalette.bgEnd} />
              </linearGradient>
              <pattern id="cnc-wood-grain" width="16" height="80" patternUnits="userSpaceOnUse">
                <line x1="3" y1="0" x2="3" y2="80" stroke={sheetPalette.grain} strokeWidth="0.7" strokeOpacity={sheetPalette.grainOpacity} />
                <line x1="9" y1="0" x2="9" y2="80" stroke={sheetPalette.grain} strokeWidth="1.1" strokeOpacity={sheetPalette.grainOpacity * 0.7} />
                <line x1="14" y1="0" x2="14" y2="80" stroke={sheetPalette.grain} strokeWidth="0.6" strokeOpacity={sheetPalette.grainOpacity * 0.85} />
              </pattern>
              <pattern id="unused-bed-hatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="12"
                  stroke={isDark ? "#4b4339" : "#b5a894"}
                  strokeWidth="1"
                  strokeOpacity={isDark ? 0.3 : 0.38}
                />
              </pattern>
              <pattern id="remnant-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="10"
                  stroke="#10b981"
                  strokeWidth="0.9"
                  strokeOpacity={isDark ? 0.22 : 0.2}
                />
              </pattern>
              <filter id="cnc-sheet-shadow" x="-6%" y="-6%" width="114%" height="114%">
                <feDropShadow
                  dx="0"
                  dy="4"
                  stdDeviation="6"
                  floodColor={isDark ? "#000000" : "#29241f"}
                  floodOpacity={isDark ? 0.55 : 0.16}
                />
              </filter>
            </defs>

            <g transform={zoomTransform}>
              {/* 1. Machine Working Bed Envelope */}
              <rect
                x={machineRectSvg.x}
                y={machineRectSvg.y}
                width={machineRectSvg.w}
                height={machineRectSvg.h}
                rx={2 * uiScale}
                fill={isDark ? "#191714" : "#dfd8cb"}
                stroke={isDark ? "#5a5146" : "#8c8070"}
                strokeWidth={1.3 * uiScale}
                strokeDasharray={`${6 * uiScale} ${4 * uiScale}`}
                pointerEvents="none"
              />
              {/* Unused Bed Hatch Pattern */}
              <rect
                x={machineRectSvg.x}
                y={machineRectSvg.y}
                width={machineRectSvg.w}
                height={machineRectSvg.h}
                fill="url(#unused-bed-hatch)"
                pointerEvents="none"
              />

              {/* Subdued 100mm & 500mm Spoilboard Grid */}
              <g pointerEvents="none">
                {Array.from({ length: Math.floor(bedLayout.totalLong / gridMinorStepMm) + 1 }, (_, i) => i * gridMinorStepMm).map((u) => {
                  const [x1, y1] = bedToSvg(u, 0);
                  const [x2, y2] = bedToSvg(u, bedLayout.totalShort);
                  const isMajor = u % gridMajorStepMm === 0;
                  return (
                    <line
                      key={`gu-${u}`}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isDark ? "#453d34" : "#b0a390"}
                      strokeWidth={(isMajor ? 0.85 : 0.4) * uiScale}
                      strokeOpacity={isMajor ? (isDark ? 0.48 : 0.52) : isDark ? 0.2 : 0.26}
                    />
                  );
                })}
                {Array.from({ length: Math.floor(bedLayout.totalShort / gridMinorStepMm) + 1 }, (_, i) => i * gridMinorStepMm).map((v) => {
                  const [x1, y1] = bedToSvg(0, v);
                  const [x2, y2] = bedToSvg(bedLayout.totalLong, v);
                  const isMajor = v % gridMajorStepMm === 0;
                  return (
                    <line
                      key={`gv-${v}`}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isDark ? "#453d34" : "#b0a390"}
                      strokeWidth={(isMajor ? 0.85 : 0.4) * uiScale}
                      strokeOpacity={isMajor ? (isDark ? 0.48 : 0.52) : isDark ? 0.2 : 0.26}
                    />
                  );
                })}
              </g>

              {/* Bed & Sheet Summary Header Caption */}
              <text
                x={machineRectSvg.x + 2 * uiScale}
                y={machineRectSvg.y - 10 * uiScale}
                fill={isDark ? "#c5bcb0" : "#3d3730"}
                fontSize={10 * uiScale}
                fontFamily="monospace"
                fontWeight="600"
                pointerEvents="none"
              >
                {sheetPalette.label.toUpperCase()} SHEET {placedSheet.index + 1} · {bedLayout.sheetW}×{bedLayout.sheetH}×{placedSheet.thickness}mm · {(placedSheet.util * 100).toFixed(1)}% util · {placedSheet.placed.length} parts{spareKickCount > 0 ? ` (${spareKickCount} extra)` : ""}
              </text>
              <text
                x={machineRectSvg.x + machineRectSvg.w - 2 * uiScale}
                y={machineRectSvg.y - 10 * uiScale}
                fill={isDark ? "#80766a" : "#6f6559"}
                fontSize={9 * uiScale}
                fontFamily="monospace"
                textAnchor="end"
                pointerEvents="none"
              >
                Bed {bedLayout.bedShort}×{bedLayout.bedLong}mm
              </text>

              {/* Unused Bed Strip Label when sheet < bed (only in Full Bed view) */}
              {canvasScope === "bed" && bedLayout.totalLong - bedLayout.sheetSpanLong >= 120 && (
                <text
                  x={bedToSvg((bedLayout.sheetSpanLong + bedLayout.totalLong) / 2, bedLayout.totalShort / 2)[0]}
                  y={bedToSvg((bedLayout.sheetSpanLong + bedLayout.totalLong) / 2, bedLayout.totalShort / 2)[1]}
                  fill={isDark ? "#73695e" : "#6f6559"}
                  fontSize={9.5 * uiScale}
                  fontFamily="monospace"
                  letterSpacing="0.06em"
                  textAnchor="middle"
                  pointerEvents="none"
                >
                  UNUSED BED · {Math.round(bedLayout.totalLong - bedLayout.sheetSpanLong)}mm
                </text>
              )}

              {/* 2. Active Material Sheet Stock (Bold Border + Realistic Board Surface) */}
              <rect
                x={sheetRectSvg.x}
                y={sheetRectSvg.y}
                width={sheetRectSvg.w}
                height={sheetRectSvg.h}
                fill="url(#cnc-sheet-fill)"
                filter="url(#cnc-sheet-shadow)"
                pointerEvents="none"
              />
              {/* Crisp subtle outer halo so the board boundary stands out unmistakably */}
              <rect
                x={sheetRectSvg.x - 1.5 * uiScale}
                y={sheetRectSvg.y - 1.5 * uiScale}
                width={sheetRectSvg.w + 3 * uiScale}
                height={sheetRectSvg.h + 3 * uiScale}
                fill="none"
                stroke={isDark ? "#e0a458" : "#a85b14"}
                strokeOpacity={0.28}
                strokeWidth={3.6 * uiScale}
                pointerEvents="none"
              />
              <rect
                x={sheetRectSvg.x}
                y={sheetRectSvg.y}
                width={sheetRectSvg.w}
                height={sheetRectSvg.h}
                fill="url(#cnc-wood-grain)"
                stroke={isDark ? "#f0dfc4" : "#29241f"}
                strokeWidth={3 * uiScale}
                pointerEvents="none"
              />

              {/* Nesting Sheet Margin Safe Zone */}
              {margin > 0 && (() => {
                const [maX, maY] = sxy(margin, margin);
                const [mbX, mbY] = sxy(Math.max(margin, bedLayout.sheetW - margin), Math.max(margin, bedLayout.sheetH - margin));
                return (
                  <rect
                    x={Math.min(maX, mbX)}
                    y={Math.min(maY, mbY)}
                    width={Math.abs(mbX - maX)}
                    height={Math.abs(mbY - maY)}
                    fill="none"
                    stroke={isDark ? "#e0a458" : "#a85b14"}
                    strokeOpacity={0.28}
                    strokeWidth={0.9 * uiScale}
                    strokeDasharray={`${4 * uiScale} ${3 * uiScale}`}
                    pointerEvents="none"
                  />
                );
              })()}

              {/* Usable Offcut / Remnant Regions */}
              {visibleOffcuts.map((o, oi) => {
                const [oaX, oaY] = sxy(o.x + margin, o.y + margin);
                const [obX, obY] = sxy(o.x + margin + o.w, o.y + margin + o.h);
                const rx = Math.min(oaX, obX);
                const ry = Math.min(oaY, obY);
                const rw = Math.abs(obX - oaX);
                const rh = Math.abs(obY - oaY);
                const showOffcutLabel = rw * zoom >= 56 && rh * zoom >= 28;
                return (
                  <g key={`offcut-${oi}`} pointerEvents="none">
                    <rect
                      x={rx}
                      y={ry}
                      width={rw}
                      height={rh}
                      fill="url(#remnant-hatch)"
                      stroke="#10b981"
                      strokeOpacity={0.45}
                      strokeWidth={0.9 * uiScale}
                      strokeDasharray={`${4 * uiScale} ${3 * uiScale}`}
                    />
                    {showOffcutLabel && (
                      <text
                        x={rx + rw / 2}
                        y={ry + rh / 2 + 3 * uiScale}
                        fill={isDark ? "#6ee7b7" : "#047857"}
                        fontSize={8 * uiScale}
                        fontFamily="monospace"
                        fontWeight="600"
                        textAnchor="middle"
                        opacity={0.78}
                      >
                        {Math.round(o.w)}×{Math.round(o.h)}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* 3. Precision Graduated Millimeter Rulers (Bottom & Left Bed Edges) */}
              <g pointerEvents="none" fontFamily="monospace" fontSize={8.5 * uiScale} fill={isDark ? "#80766a" : "#564e44"}>
                <line
                  x1={bedLeft}
                  y1={bedBottom + 4 * uiScale}
                  x2={bedLeft + bedPixelW}
                  y2={bedBottom + 4 * uiScale}
                  stroke={isDark ? "#453d34" : "#9c8f7d"}
                  strokeWidth={1 * uiScale}
                />
                {xMinorTicks.map((mm) => {
                  const tx = bedLeft + mm * baseScale;
                  return (
                    <line
                      key={`xmt-${mm}`}
                      x1={tx}
                      y1={bedBottom + 4 * uiScale}
                      x2={tx}
                      y2={bedBottom + 7 * uiScale}
                      stroke={isDark ? "#3b342c" : "#b5a894"}
                      strokeWidth={0.75 * uiScale}
                    />
                  );
                })}
                {xTicks.map((mm) => {
                  const tx = bedLeft + mm * baseScale;
                  return (
                    <g key={`xt-${mm}`}>
                      <line x1={tx} y1={bedBottom + 4 * uiScale} x2={tx} y2={bedBottom + 10 * uiScale} stroke={isDark ? "#6f6559" : "#6f6559"} strokeWidth={1 * uiScale} />
                      <text x={tx} y={bedBottom + 20 * uiScale} textAnchor="middle">
                        {mm}
                      </text>
                    </g>
                  );
                })}
                <line
                  x1={bedLeft - 4 * uiScale}
                  y1={bedTop}
                  x2={bedLeft - 4 * uiScale}
                  y2={bedBottom}
                  stroke={isDark ? "#453d34" : "#9c8f7d"}
                  strokeWidth={1 * uiScale}
                />
                {yMinorTicks.map((mm) => {
                  const ty = bedBottom - mm * baseScale;
                  return (
                    <line
                      key={`ymt-${mm}`}
                      x1={bedLeft - 7 * uiScale}
                      y1={ty}
                      x2={bedLeft - 4 * uiScale}
                      y2={ty}
                      stroke={isDark ? "#3b342c" : "#b5a894"}
                      strokeWidth={0.75 * uiScale}
                    />
                  );
                })}
                {yTicks.map((mm) => {
                  const ty = bedBottom - mm * baseScale;
                  return (
                    <g key={`yt-${mm}`}>
                      <line x1={bedLeft - 10 * uiScale} y1={ty} x2={bedLeft - 4 * uiScale} y2={ty} stroke={isDark ? "#6f6559" : "#6f6559"} strokeWidth={1 * uiScale} />
                      <text x={bedLeft - 13 * uiScale} y={ty + 3 * uiScale} textAnchor="end">
                        {mm}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* 4. Nested Parts with Studio CAD Details */}
              {placedSheet.placed.map((placed, index) => {
                const outline = placedOutline(placed).map(([x, y]) => [x + placed.x + margin, y + placed.y + margin] as [number, number]);
                const svgOutline = outline.map(([x, y]) => sxy(x, y));
                const polygon = svgOutline.map(([x, y]) => `${x},${y}`).join(" ");
                const isFocused = focusBoard === null || focusBoard === index;
                const pKey = partCanonicalKey(placed.part);
                const isLocked = isCncPlacementLocked(lockedPlacements, pKey, placed.instanceKey);
                const isSpareKick = isSpareToeKickPart(placed.part);
                const isSpareMultiSelected = Boolean(
                  isSpareKick && placed.instanceKey && selectedSpareKeys?.has(placed.instanceKey),
                );
                const cutSequence = cutSequenceByPart.get(index) ?? index + 1;
                const isPickedInSequence = arrangeSequenceActive && arrangePickedOrder.includes(index);

                const [centerX, centerY] = sxy(placed.x + margin + placed.w / 2, placed.y + margin + placed.h / 2);
                const xs = svgOutline.map(([x]) => x);
                const ys = svgOutline.map(([, y]) => y);
                const minX = Math.min(...xs);
                const minY = Math.min(...ys);
                const boardSvgW = Math.max(...xs) - minX;
                const boardSvgH = Math.max(...ys) - minY;
                const boardScreenW = boardSvgW * zoom;
                const boardScreenH = boardSvgH * zoom;

                const isNarrowVertical = boardScreenH > boardScreenW * 1.45 && boardScreenW < 78 && boardScreenH >= 68;
                const labelSpan = isNarrowVertical ? boardScreenH : boardScreenW;
                const labelThick = isNarrowVertical ? boardScreenW : boardScreenH;
                const showName = labelSpan >= 50 && labelThick >= 20;
                const showDims = labelSpan >= 76 && labelThick >= 34;
                const showCab = labelSpan >= 104 && labelThick >= 58 && !isSpareKick && !isNarrowVertical;
                const showFeatureDetails = boardScreenW >= 120 || focusBoard === index || zoom >= 2.2;
                const badgeText = isLocked ? `L#${String(cutSequence).padStart(2, "0")}` : `#${String(cutSequence).padStart(2, "0")}`;
                const badgeW = Math.max(22, badgeText.length * 5.8 + 8) * uiScale;
                const badgeH = 14 * uiScale;
                const useCornerBadge = boardScreenW >= 88 && boardScreenH >= 52;

                // Edge banding segments mapped accurately through part rotation
                const bandEdges: { key: string; a: [number, number]; b: [number, number] }[] = [];
                if (placed.part.band.bottom) {
                  bandEdges.push({
                    key: "B",
                    a: sxy(...partLocalToSheet(placed, margin, 4, 2)),
                    b: sxy(...partLocalToSheet(placed, margin, placed.part.w - 4, 2)),
                  });
                }
                if (placed.part.band.top) {
                  bandEdges.push({
                    key: "T",
                    a: sxy(...partLocalToSheet(placed, margin, 4, placed.part.h - 2)),
                    b: sxy(...partLocalToSheet(placed, margin, placed.part.w - 4, placed.part.h - 2)),
                  });
                }
                if (placed.part.band.left) {
                  bandEdges.push({
                    key: "L",
                    a: sxy(...partLocalToSheet(placed, margin, 2, 4)),
                    b: sxy(...partLocalToSheet(placed, margin, 2, placed.part.h - 4)),
                  });
                }
                if (placed.part.band.right) {
                  bandEdges.push({
                    key: "R",
                    a: sxy(...partLocalToSheet(placed, margin, placed.part.w - 2, 4)),
                    b: sxy(...partLocalToSheet(placed, margin, placed.part.w - 2, placed.part.h - 4)),
                  });
                }

                const conflict = placementAudit?.conflictsByIndex.get(index);
                const isTightMargin = !conflict && Boolean(placementAudit?.tightMarginIndices.has(index));
                const partFill = conflict
                  ? isDark ? "#450a0a" : "#fee2e2"
                  : isTightMargin
                    ? isDark ? "#452a08" : "#fef3c7"
                    : isPickedInSequence
                      ? isDark ? "#134e4a" : "#ccfbf1"
                      : isSpareMultiSelected
                        ? isDark ? "#452a08" : "#fef3c7"
                        : isSpareKick
                          ? isDark ? "#0d2e24" : "#ecfdf5"
                          : focusBoard === index
                            ? isDark ? "#332b21" : "#f7ebd5"
                            : isDark ? "#201c17" : "#fffdf8";
                const partStroke = conflict
                  ? isDark ? "#f87171" : "#dc2626"
                  : isTightMargin
                    ? "#d97706"
                    : isPickedInSequence
                      ? "#14b8a6"
                      : isSpareMultiSelected
                        ? "#d97706"
                        : isSpareKick
                          ? "#10b981"
                          : isLocked
                            ? "#d97706"
                            : focusBoard === index
                              ? isDark ? "#e0a458" : "#a85b14"
                              : isDark ? "#9f9382" : "#3d3730";

                return (
                  <g
                    key={`${placed.part.name}-${index}`}
                    role={editHolesMode ? undefined : "button"}
                    tabIndex={editHolesMode ? undefined : 0}
                    pointerEvents={editHolesMode ? "none" : undefined}
                    opacity={editHolesMode ? 0.68 : undefined}
                    onPointerDown={(e) => {
                      if (editHolesMode) return;
                      beginPartDrag(e, index);
                    }}
                    onPointerMove={updatePartDrag}
                    onPointerUp={endPartDrag}
                    onPointerCancel={endPartDrag}
                    onDoubleClick={(e) => {
                      if (editHolesMode) return;
                      handlePartDoubleClick(e, placed, index);
                    }}
                    onContextMenu={(e) => {
                      if (editHolesMode) return;
                      e.preventDefault();
                      e.stopPropagation();
                      const deg = effectiveRotDeg(placed);
                      const mutLocked = isSheetFrozen || isLocked;
                      const lockReason = isSheetFrozen ? "Frozen cut sheet is locked" : "Part placement is locked";
                      const items: ContextMenuItem[] = [
                        {
                          id: `cnc-part-lock-${index}`,
                          label: isLocked ? "Unlock Part Placement" : "Lock Part Placement",
                          icon: isLocked ? <Unlock size={13} /> : <Lock size={13} />,
                          checked: isLocked,
                          disabled: isSheetFrozen,
                          locked: isSheetFrozen,
                          disabledReason: "Frozen cut sheet is locked",
                          onSelect: () => onToggleLockPart(pKey, placed.instanceKey),
                        },
                        {
                          id: `cnc-part-focus-${index}`,
                          label: focusBoard === index ? "Show All Parts" : "Focus This Part",
                          icon: <Crosshair size={13} />,
                          checked: focusBoard === index,
                          onSelect: () => {
                            const next = focusBoard === index ? null : index;
                            onFocusBoard(next);
                            onSelectTarget({ kind: "part", partKey: pKey, placedIndex: index });
                          },
                        },
                      ];
                      if (arrangeSequenceActive && onArrangePickPart) {
                        items.push({
                          id: `cnc-part-pick-${index}`,
                          label: isPickedInSequence ? "Unpick from Cut Order" : "Pick Next in Cut Order",
                          icon: <ListOrdered size={13} />,
                          onSelect: () => onArrangePickPart(index),
                        });
                      }
                      if (onTransformPart) {
                        const nextDeg = (((deg + 90) % 360) as RotDeg);
                        items.push(
                          { kind: "separator", id: `cnc-part-sep-xf-${index}` },
                          {
                            id: `cnc-part-rot-${index}`,
                            label: "Rotate Part 90°",
                            icon: <RotateCw size={13} />,
                            disabled: mutLocked,
                            locked: mutLocked,
                            disabledReason: lockReason,
                            onSelect: () => onTransformPart(index, { rotDeg: nextDeg }),
                          },
                          {
                            id: `cnc-part-mx-${index}`,
                            label: "Mirror Part X",
                            icon: <FlipHorizontal size={13} />,
                            checked: Boolean(placed.mirrorX),
                            disabled: mutLocked,
                            locked: mutLocked,
                            disabledReason: lockReason,
                            onSelect: () => onTransformPart(index, { mirrorX: !placed.mirrorX }),
                          },
                          {
                            id: `cnc-part-my-${index}`,
                            label: "Mirror Part Y",
                            icon: <FlipVertical size={13} />,
                            checked: Boolean(placed.mirrorY),
                            disabled: mutLocked,
                            locked: mutLocked,
                            disabledReason: lockReason,
                            onSelect: () => onTransformPart(index, { mirrorY: !placed.mirrorY }),
                          },
                        );
                      }
                      if (isSpareKick && onDeleteSpareKick) {
                        items.push(
                          { kind: "separator", id: `cnc-part-sep-del-${index}` },
                          {
                            id: `cnc-part-del-spare-${index}`,
                            label: "Delete Extra Toe Kick",
                            icon: <Trash2 size={13} />,
                            danger: true,
                            disabled: mutLocked,
                            locked: mutLocked,
                            disabledReason: lockReason,
                            confirmLabel: "Delete extra kick?",
                            onSelect: () => onDeleteSpareKick(index),
                          },
                        );
                      }
                      openContextMenu({
                        x: e.clientX,
                        y: e.clientY,
                        header: {
                          title: placed.part.name,
                          subtitle: `#${cutSequence} · ${Math.round(placed.w)}×${Math.round(placed.h)} mm`,
                          badge: isSheetFrozen ? "Frozen" : isLocked ? "Locked" : isSpareKick ? "Extra" : undefined,
                          badgeTone: isSheetFrozen ? "ok" : isLocked ? "warn" : isSpareKick ? "info" : "default",
                        },
                        items,
                      });
                    }}
                    onPointerEnter={() =>
                      setHoveredEntity({
                        kind: "part",
                        index,
                        cutSequence,
                        part: placed.part,
                        w: placed.w,
                        h: placed.h,
                        x: placed.x + margin,
                        y: placed.y + margin,
                        locked: isLocked,
                        rotated: placed.rotated,
                        rotDeg: effectiveRotDeg(placed),
                        mirrorX: Boolean(placed.mirrorX),
                        mirrorY: Boolean(placed.mirrorY),
                      })
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        if (arrangeSequenceActive && onArrangePickPart) {
                          onArrangePickPart(index);
                          return;
                        }
                        onFocusBoard(focusBoard === index ? null : index);
                        onSelectTarget({ kind: "part", partKey: pKey, placedIndex: index });
                      }
                    }}
                    style={{ cursor: arrangeSequenceActive ? "crosshair" : isLocked ? "pointer" : "grab", touchAction: "none" }}
                  >
                    <polygon
                      points={polygon}
                      fill={partFill}
                      fillOpacity={conflict ? (isDark ? 0.9 : 0.96) : isPickedInSequence ? 0.8 : isSpareMultiSelected ? 0.94 : isSpareKick ? 0.9 : focusBoard === index ? 0.95 : isDark ? 0.86 : 0.97}
                      stroke={partStroke}
                      strokeWidth={(conflict ? 3.5 : isPickedInSequence || isSpareMultiSelected || isLocked || focusBoard === index ? 3.2 : 1.85) * uiScale}
                      strokeDasharray={conflict?.outOfBounds && !conflict.overlapping ? `${7 * uiScale} ${3.5 * uiScale}` : isSpareKick || isLocked ? `${6 * uiScale} ${3.5 * uiScale}` : undefined}
                      opacity={conflict ? 1 : isFocused ? 1 : 0.34}
                    />
                    {conflict && (() => {
                      const errText = conflict.kind === "both" ? "OUT + OVERLAP" : conflict.outOfBounds ? "OUT" : "OVERLAP";
                      const errW = Math.max(26, errText.length * 5.2 + 8) * uiScale;
                      const errH = 13 * uiScale;
                      const bx = minX + Math.max(2 * uiScale, (boardSvgW - errW) / 2);
                      const by = minY + 4 * uiScale;
                      const showErrText = boardScreenW >= 44 && boardScreenH >= 20;
                      return showErrText ? (
                        <g pointerEvents="none">
                          <rect x={bx} y={by} width={errW} height={errH} rx={2.5 * uiScale} fill="#dc2626" stroke="#ffffff" strokeWidth={0.9 * uiScale} />
                          <text x={bx + errW / 2} y={by + 9.2 * uiScale} fill="#ffffff" fontSize={7.2 * uiScale} fontWeight={800} fontFamily="monospace" textAnchor="middle">
                            {errText}
                          </text>
                        </g>
                      ) : (
                        <circle cx={minX + boardSvgW / 2} cy={minY + boardSvgH / 2} r={4.5 * uiScale} fill="#dc2626" stroke="#ffffff" strokeWidth={0.9 * uiScale} pointerEvents="none" />
                      );
                    })()}
                    {isSpareMultiSelected && (
                      <g pointerEvents="none">
                        <circle cx={minX + Math.min(10 * uiScale, boardSvgW / 2)} cy={minY + Math.min(10 * uiScale, boardSvgH / 2)} r={7 * uiScale} fill="#d97706" stroke="#ffffff" strokeWidth={1.2 * uiScale} />
                        <text x={minX + Math.min(10 * uiScale, boardSvgW / 2)} y={minY + Math.min(10 * uiScale, boardSvgH / 2) + 2.8 * uiScale} fill="#ffffff" fontSize={8 * uiScale} fontWeight={800} textAnchor="middle">✓</text>
                      </g>
                    )}
                    <title>{(() => {
                      const deg = effectiveRotDeg(placed);
                      const xf = [deg > 0 ? `↻${deg}°` : "", placed.mirrorX ? "MX" : "", placed.mirrorY ? "MY" : ""].filter(Boolean).join(" ");
                      const xfStr = xf ? ` · ${xf}` : "";
                      const errStr = conflict ? ` · ERROR: ${conflict.reasons.join("; ")}` : "";
                      return isSpareKick
                        ? `#${cutSequence} · ${placed.part.name} · ${placed.w}×${placed.h}mm${xfStr}${errStr} (Left Shift + Click to multi-select)`
                        : `#${cutSequence} · ${placed.part.name} · ${placed.w}×${placed.h}mm${xfStr}${errStr} (Double-click to zoom)`;
                    })()}</title>

                    {/* Edge Banding Indicator Stripes */}
                    {bandEdges.map((be) => (
                      <line
                        key={be.key}
                        x1={be.a[0]}
                        y1={be.a[1]}
                        x2={be.b[0]}
                        y2={be.b[1]}
                        stroke="#0d9488"
                        strokeWidth={2.2 * uiScale}
                        strokeDasharray={`${3.5 * uiScale} ${2 * uiScale}`}
                        opacity={isFocused ? 0.88 : 0.25}
                        pointerEvents="none"
                      />
                    ))}

                    {/* Cut Sequence Badge (Top-Left Corner on spacious parts, centered pill otherwise) */}
                    {useCornerBadge ? (
                      <g pointerEvents="none" opacity={isFocused ? 1 : 0.35}>
                        <rect
                          x={minX + 5 * uiScale}
                          y={minY + 5 * uiScale}
                          width={badgeW}
                          height={badgeH}
                          rx={2.5 * uiScale}
                          fill={isPickedInSequence ? "#0d9488" : isSpareKick ? "#059669" : isDark ? "#12110f" : "#f6efe1"}
                          stroke={isPickedInSequence ? "#5eead4" : isSpareKick ? "#34d399" : isLocked ? "#f59e0b" : isDark ? "#e0a458" : "#a85b14"}
                          strokeWidth={0.85 * uiScale}
                        />
                        <text
                          x={minX + 5 * uiScale + badgeW / 2}
                          y={minY + 5 * uiScale + 10 * uiScale}
                          fill={isPickedInSequence || isSpareKick ? "#ffffff" : isDark ? "#f4d3a1" : "#8c4810"}
                          fontSize={8 * uiScale}
                          fontWeight="700"
                          fontFamily="monospace"
                          textAnchor="middle"
                        >
                          {badgeText}
                        </text>
                        {isSpareKick && (
                          <text
                            x={minX + 10 * uiScale + badgeW}
                            y={minY + 15 * uiScale}
                            fill={isDark ? "#6ee7b7" : "#047857"}
                            fontSize={7.5 * uiScale}
                            fontWeight="700"
                            fontFamily="monospace"
                          >
                            EXTRA
                          </text>
                        )}
                        {!isSpareKick && (placed.mirrorX || placed.mirrorY) && (() => {
                          const mLabel = [placed.mirrorX ? "↔X" : "", placed.mirrorY ? "↕Y" : ""].filter(Boolean).join(" ");
                          const mW = Math.max(20, mLabel.length * 5.8 + 8) * uiScale;
                          const mX = minX + 8 * uiScale + badgeW;
                          return (
                            <>
                              <rect
                                x={mX}
                                y={minY + 5 * uiScale}
                                width={mW}
                                height={badgeH}
                                rx={2.5 * uiScale}
                                fill={isDark ? "#451a03" : "#fef3c7"}
                                stroke="#d97706"
                                strokeWidth={0.85 * uiScale}
                              />
                              <text
                                x={mX + mW / 2}
                                y={minY + 5 * uiScale + 10 * uiScale}
                                fill={isDark ? "#fcd34d" : "#92400e"}
                                fontSize={7.5 * uiScale}
                                fontWeight="800"
                                fontFamily="monospace"
                                textAnchor="middle"
                              >
                                {mLabel}
                              </text>
                            </>
                          );
                        })()}
                      </g>
                    ) : !isNarrowVertical ? (
                      <g pointerEvents="none" opacity={isFocused ? 1 : 0.35}>
                        <rect
                          x={centerX - badgeW / 2}
                          y={centerY - badgeH - (showName ? 1 * uiScale : -badgeH / 2)}
                          width={badgeW}
                          height={badgeH}
                          rx={2.5 * uiScale}
                          fill={isPickedInSequence ? "#0d9488" : isSpareKick ? "#059669" : isDark ? "#12110f" : "#f6efe1"}
                          stroke={isPickedInSequence ? "#5eead4" : isSpareKick ? "#34d399" : isLocked ? "#f59e0b" : isDark ? "#e0a458" : "#a85b14"}
                          strokeWidth={0.85 * uiScale}
                        />
                        <text
                          x={centerX}
                          y={centerY - (showName ? 4.5 * uiScale : -3 * uiScale)}
                          fill={isPickedInSequence || isSpareKick ? "#ffffff" : isDark ? "#f4d3a1" : "#8c4810"}
                          fontSize={8 * uiScale}
                          fontWeight="700"
                          fontFamily="monospace"
                          textAnchor="middle"
                        >
                          {badgeText}
                        </text>
                      </g>
                    ) : null}

                    {/* Progressive Part Name, Dimensions & Cabinet Tag */}
                    {isNarrowVertical ? (
                      <g transform={`translate(${centerX} ${centerY}) rotate(-90)`} pointerEvents="none" opacity={isFocused ? 1 : 0.35}>
                        {showName && (
                          <text
                            x={0}
                            y={showDims ? -1.5 * uiScale : 3 * uiScale}
                            fill={isSpareKick ? (isDark ? "#a7f3d0" : "#065f46") : isDark ? "#f5f1eb" : "#1a1612"}
                            fontSize={8.5 * uiScale}
                            fontWeight="600"
                            textAnchor="middle"
                          >
                            {`${badgeText} ${placed.part.name}`.slice(0, Math.max(8, Math.floor(labelSpan / 6)))}
                          </text>
                        )}
                        {showDims && (
                          <text
                            x={0}
                            y={9 * uiScale}
                            fill={isSpareKick ? (isDark ? "#6ee7b7" : "#047857") : isDark ? "#a2988b" : "#564e44"}
                            fontSize={7.5 * uiScale}
                            fontFamily="monospace"
                            textAnchor="middle"
                          >
                            {Math.round(placed.w)}×{Math.round(placed.h)}
                          </text>
                        )}
                      </g>
                    ) : (
                      <>
                        {showName && (
                          <text
                            x={centerX}
                            y={centerY + (useCornerBadge ? -1 * uiScale : 10 * uiScale)}
                            fill={isFocused ? (isSpareKick ? (isDark ? "#a7f3d0" : "#065f46") : isDark ? "#f5f1eb" : "#1a1612") : "#6f6559"}
                            fontSize={9 * uiScale}
                            fontWeight="600"
                            textAnchor="middle"
                            pointerEvents="none"
                          >
                            {placed.part.name.slice(0, Math.max(5, Math.floor(boardScreenW / 6.2)))}
                          </text>
                        )}
                        {showDims && (
                          <text
                            x={centerX}
                            y={centerY + (useCornerBadge ? 10.5 * uiScale : 20.5 * uiScale)}
                            fill={isFocused ? (isSpareKick ? (isDark ? "#6ee7b7" : "#047857") : isDark ? "#b5aba0" : "#564e44") : "#6f6559"}
                            fontSize={8 * uiScale}
                            fontFamily="monospace"
                            textAnchor="middle"
                            pointerEvents="none"
                          >
                            {Math.round(placed.w)}×{Math.round(placed.h)}
                          </text>
                        )}
                        {showCab && (
                          <text
                            x={centerX}
                            y={centerY + 21 * uiScale}
                            fill={isDark ? "#80766a" : "#73685b"}
                            fontSize={7.5 * uiScale}
                            textAnchor="middle"
                            pointerEvents="none"
                          >
                            {placed.part.cabName.slice(0, Math.max(6, Math.floor(boardScreenW / 7)))}
                          </text>
                        )}
                      </>
                    )}

                    {/* Progressive Grooves & Holes Metadata Details */}
                    {showFeatureDetails && placed.part.grooves.map((g, gi) => {
                      const corners = [
                        sxy(...partLocalToSheet(placed, margin, g.x1, g.y1)),
                        sxy(...partLocalToSheet(placed, margin, g.x2, g.y1)),
                        sxy(...partLocalToSheet(placed, margin, g.x2, g.y2)),
                        sxy(...partLocalToSheet(placed, margin, g.x1, g.y2)),
                      ];
                      const gXs = corners.map((c) => c[0]);
                      const gYs = corners.map((c) => c[1]);
                      const gMinX = Math.min(...gXs);
                      const gMaxX = Math.max(...gXs);
                      const gMinY = Math.min(...gYs);
                      const gMaxY = Math.max(...gYs);
                      const gMidX = (gMinX + gMaxX) / 2;
                      const gMidY = (gMinY + gMaxY) / 2;
                      const rawW = gMaxX - gMinX;
                      const rawH = gMaxY - gMinY;
                      const svgHoriz = rawW >= rawH;
                      const minThick = 2 * uiScale;
                      const rectW = svgHoriz ? Math.max(1 * uiScale, rawW) : Math.max(minThick, rawW);
                      const rectH = svgHoriz ? Math.max(minThick, rawH) : Math.max(1 * uiScale, rawH);
                      const rectX = gMidX - rectW / 2;
                      const rectY = gMidY - rectH / 2;
                      const gLen = Math.max(Math.abs(g.x2 - g.x1), Math.abs(g.y2 - g.y1));
                      const isHoriz = Math.abs(g.x2 - g.x1) >= Math.abs(g.y2 - g.y1);
                      const tips: Array<[number, number, number, number]> = [];
                      if (isHoriz) {
                        const minX = Math.min(g.x1, g.x2);
                        const maxX = Math.max(g.x1, g.x2);
                        const ym = (g.y1 + g.y2) / 2;
                        if (minX < -0.05) tips.push([minX, ym, 0, ym]);
                        if (maxX > placed.part.w + 0.05) tips.push([placed.part.w, ym, maxX, ym]);
                      } else {
                        const minY = Math.min(g.y1, g.y2);
                        const maxY = Math.max(g.y1, g.y2);
                        const xm = (g.x1 + g.x2) / 2;
                        if (minY < -0.05) tips.push([xm, minY, xm, 0]);
                        if (maxY > placed.part.h + 0.05) tips.push([xm, placed.part.h, xm, maxY]);
                      }
                      return (
                        <g
                          key={`g-${gi}`}
                          onPointerEnter={(e) => {
                            e.stopPropagation();
                            setHoveredEntity({ kind: "groove", partName: placed.part.name, groove: g, lengthMm: gLen });
                          }}
                        >
                          <rect
                            x={rectX}
                            y={rectY}
                            width={rectW}
                            height={rectH}
                            fill="#f43f5e"
                            fillOpacity={0.28}
                            stroke="#f43f5e"
                            strokeOpacity={0.85}
                            strokeWidth={Math.max(0.8 * uiScale, 0.9 * uiScale)}
                            rx={Math.min(rectW, rectH) * 0.1}
                          />
                          {tips.map(([tx1, ty1, tx2, ty2], ti) => {
                            const [ox1, oy1] = sxy(...partLocalToSheet(placed, margin, tx1, ty1));
                            const [ox2, oy2] = sxy(...partLocalToSheet(placed, margin, tx2, ty2));
                            return (
                              <line
                                key={`oh-${ti}`}
                                x1={ox1}
                                y1={oy1}
                                x2={ox2}
                                y2={oy2}
                                stroke="#f59e0b"
                                strokeOpacity={0.95}
                                strokeWidth={Math.max(1.8 * uiScale, 2.2 * uiScale)}
                                strokeDasharray={`${3 * uiScale} ${2 * uiScale}`}
                                pointerEvents="none"
                              />
                            );
                          })}
                          {effPxPerMm >= 1.1 && (
                            <text
                              x={gMidX}
                              y={rectY - 4 * uiScale}
                              fill={isDark ? "#fda4af" : "#be123c"}
                              fontSize={7.5 * uiScale}
                              fontFamily="monospace"
                              textAnchor="middle"
                              pointerEvents="none"
                            >
                              G {g.width}mm
                            </text>
                          )}
                        </g>
                      );
                    })}

                    {showFeatureDetails && placed.part.holes.map((h, hi) => {
                      const [hxMm, hyMm] = partLocalToSheet(placed, margin, h.x, h.y);
                      const [hxSvg, hySvg] = sxy(hxMm, hyMm);
                      const rSvg = Math.max(1.8 * uiScale, (h.dia / 2) * baseScale);
                      return (
                        <g
                          key={`h-${hi}`}
                          onPointerEnter={(e) => {
                            e.stopPropagation();
                            setHoveredEntity({ kind: "hole", partName: placed.part.name, hole: h, sheetX: hxMm, sheetY: hyMm });
                          }}
                        >
                          <circle
                            cx={hxSvg}
                            cy={hySvg}
                            r={rSvg}
                            fill="#ef4444"
                            fillOpacity={0.2}
                            stroke="#ef4444"
                            strokeWidth={0.9 * uiScale}
                          />
                          {(h.dia * effPxPerMm >= 14 || zoom >= 2.6) && (
                            <text
                              x={hxSvg + rSvg + 3 * uiScale}
                              y={hySvg + 3 * uiScale}
                              fill={isDark ? "#fca5a5" : "#b91c1c"}
                              fontSize={7 * uiScale}
                              fontFamily="monospace"
                              pointerEvents="none"
                            >
                              Ø{h.dia}×{h.depth}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </g>
                );
              })}

              {/* 5. 1:1 Toolpaths (Circles are True Circles, Lines are Crisp 1:1 Polyline Segments) */}
              {visiblePaths.map((path) => {
                const isSheetClampHole = path.id.startsWith("sheet-screw-hole-");
                const color = isSheetClampHole ? "#ef4444" : PATH_COLORS[path.kind];
                const ownerIndex = Number(path.id.match(/^part-(\d+)-/)?.[1] ?? 0) - 1;
                const ownerPlaced = ownerIndex >= 0 ? placedSheet.placed[ownerIndex] : undefined;
                const dimmed = !isSheetClampHole && focusBoard !== null && focusBoard !== ownerIndex;
                const isSheetClampPilot =
                  isSheetClampHole &&
                  path.markerDiameter != null &&
                  path.markerDiameter > path.toolDiameter;
                const hoverPath = () =>
                  setHoveredEntity({
                    kind: "path",
                    path,
                    depthMm: path.depth ?? (path.kind === "groove" ? 9 : placedSheet.thickness),
                    partName:
                      ownerPlaced?.part.name ??
                      (isSheetClampPilot
                        ? `Clamp Marker Ø${path.markerDiameter}mm · Pilot Ø${path.toolDiameter}mm × ${path.depth ?? 5}mm (T${path.toolNumber})`
                        : isSheetClampHole
                          ? "Sheet Clamp Bore"
                          : undefined),
                  });

                if (path.center && path.radius === 0) {
                  const clampHoleIdx = isSheetClampHole
                    ? Number(path.id.replace("sheet-screw-hole-", "")) - 1
                    : -1;
                  const clampHoleSpec = clampHoleIdx >= 0 ? screwHoles[clampHoleIdx] : undefined;
                  const isClampWarnClose = clampHoleSpec?.warnCloseMm !== undefined;
                  const canEditThisHole = Boolean(
                    isSheetClampHole &&
                    clampEditEnabled &&
                    clampHoleIdx >= 0 &&
                    (onMoveClampHole || onDeleteClampHole),
                  );
                  const previewPt =
                    clampDragPreview && clampDragPreview.index === clampHoleIdx
                      ? clampDragPreview
                      : null;
                  const [cx, cy] = sxy(previewPt ? previewPt.x : path.center[0], previewPt ? previewPt.y : path.center[1]);
                  const rTool = (path.toolDiameter / 2) * baseScale;
                  const rMarker = isSheetClampPilot ? (path.markerDiameter! / 2) * baseScale : 0;
                  const markerColor = isClampWarnClose ? "#ea580c" : color;
                  return (
                    <g
                      key={path.id}
                      opacity={dimmed ? 0.14 : 0.95}
                      onPointerEnter={hoverPath}
                      style={canEditThisHole ? { cursor: previewPt ? "grabbing" : "grab", touchAction: "none" } : undefined}
                      onPointerDown={
                        canEditThisHole && onMoveClampHole
                          ? (e) => {
                              if (e.button !== 0 || clampAddMode) return;
                              e.stopPropagation();
                              clampDragRef.current = { index: clampHoleIdx, pointerId: e.pointerId };
                              setClampDragPreview({ index: clampHoleIdx, x: path.center![0], y: path.center![1] });
                              e.currentTarget.setPointerCapture(e.pointerId);
                            }
                          : undefined
                      }
                      onPointerMove={
                        canEditThisHole && onMoveClampHole
                          ? (e) => {
                              const drag = clampDragRef.current;
                              if (!drag || drag.index !== clampHoleIdx || drag.pointerId !== e.pointerId) return;
                              e.stopPropagation();
                              const pt = clientToSheetMm(e.clientX, e.clientY);
                              if (!pt) return;
                              setClampDragPreview({ index: clampHoleIdx, x: pt[0], y: pt[1] });
                            }
                          : undefined
                      }
                      onPointerUp={
                        canEditThisHole && onMoveClampHole
                          ? (e) => {
                              const drag = clampDragRef.current;
                              if (!drag || drag.index !== clampHoleIdx || drag.pointerId !== e.pointerId) return;
                              e.stopPropagation();
                              clampDragRef.current = null;
                              const pt = clientToSheetMm(e.clientX, e.clientY) ?? (previewPt ? [previewPt.x, previewPt.y] : null);
                              setClampDragPreview(null);
                              try {
                                e.currentTarget.releasePointerCapture(e.pointerId);
                              } catch {}
                              if (pt) onMoveClampHole(clampHoleIdx, pt[0], pt[1]);
                            }
                          : undefined
                      }
                      onPointerCancel={
                        canEditThisHole
                          ? () => {
                              clampDragRef.current = null;
                              setClampDragPreview(null);
                            }
                          : undefined
                      }
                      onContextMenu={
                        canEditThisHole && onDeleteClampHole
                          ? (e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              onDeleteClampHole(clampHoleIdx);
                            }
                          : undefined
                      }
                    >
                      {isSheetClampHole && (
                        <title>
                          {isClampWarnClose
                            ? `⚠ ${clampHoleSpec!.warnCloseMm!.toFixed(1)}mm center offset (<12.5mm — manual override allowed). Drag to move, right-click to delete.`
                            : canEditThisHole
                              ? `Clamp hole #${clampHoleIdx + 1}${clampHoleSpec?.manual ? " (MANUAL)" : ""}. Drag to move, right-click to delete.`
                              : `Clamp hole #${clampHoleIdx + 1}`}
                        </title>
                      )}
                      {isSheetClampPilot && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={Math.max(4 * uiScale, rMarker)}
                          fill={markerColor}
                          fillOpacity={isClampWarnClose ? "0.22" : "0.1"}
                          stroke={markerColor}
                          strokeWidth={(isClampWarnClose ? 1.7 : 1.15) * uiScale}
                          strokeDasharray={`${3 * uiScale} ${2 * uiScale}`}
                        />
                      )}
                      {showToolEnvelope && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={rTool + 0.8 * baseScale}
                          fill={CUT_SWEEP_COLOR}
                          fillOpacity="0.22"
                          stroke="#86efac"
                          strokeWidth={0.5 * uiScale}
                        />
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={showToolEnvelope ? rTool : Math.max(1.8 * uiScale, rTool)}
                        fill={markerColor}
                        fillOpacity="0.92"
                        stroke={isClampWarnClose ? "#7c2d12" : isSheetClampPilot ? "#7f1d1d" : markerColor}
                        strokeWidth={(showToolEnvelope ? 0.7 : 1.0) * uiScale}
                      />
                    </g>
                  );
                }

                if (path.center && path.radius != null && path.radius > 0) {
                  const [cx, cy] = sxy(path.center[0], path.center[1]);
                  const r = path.radius * baseScale;
                  return (
                    <g key={path.id} opacity={dimmed ? 0.14 : 0.92} onPointerEnter={hoverPath}>
                      {showToolEnvelope && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={r}
                          fill="none"
                          stroke={CUT_SWEEP_COLOR}
                          strokeOpacity="0.28"
                          strokeWidth={path.toolDiameter * baseScale}
                        />
                      )}
                      <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={1.35 * uiScale} />
                    </g>
                  );
                }

                const points = toolpathPoints(path);
                const svgPts = points.map(([x, y]) => sxy(x, y));
                const ptsAttr = svgPts.map(([x, y]) => `${x},${y}`).join(" ");
                return (
                  <g key={path.id} opacity={dimmed ? 0.14 : 0.92} onPointerEnter={hoverPath}>
                    {showToolEnvelope && svgPts.length > 1 && (
                      <polyline
                        points={ptsAttr}
                        fill="none"
                        stroke={CUT_SWEEP_COLOR}
                        strokeOpacity="0.22"
                        strokeWidth={path.toolDiameter * baseScale}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    )}
                    <polyline
                      points={ptsAttr}
                      fill="none"
                      stroke={color}
                      strokeWidth={1.45 * uiScale}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}

              {/* 6. Profile Start Nodes & Cut Direction Arrows */}
              {paths
                .filter((p) => visibleKinds.profile && p.kind === "profile" && p.points?.length && (toolFilter === "all" || p.toolNumber === toolFilter))
                .map((path) => {
                  const ownerIndex = Number(path.id.match(/^part-(\d+)-/)?.[1] ?? 0) - 1;
                  const requestedNode = startNodesByPart[ownerIndex] ?? 0;
                  const points = path.closed ? cncProfileStartNodePoints(cncRestoreProfileStartNodePoints(path.points!, requestedNode)) : path.points!;
                  const selectedNode = ((Math.trunc(requestedNode) % points.length) + points.length) % points.length;
                  const start = points[selectedNode];
                  const next = points[(selectedNode + 1) % points.length] ?? start;
                  const [sx0, sy0] = sxy(start[0], start[1]);
                  const [sx1, sy1] = sxy(
                    start[0] + (next[0] - start[0]) * 0.25,
                    start[1] + (next[1] - start[1]) * 0.25,
                  );
                  const showNodes = focusBoard === ownerIndex;
                  const showStart = focusBoard === null || focusBoard === ownerIndex;
                  const endPt = points[selectedNode];
                  const [ex0, ey0] = sxy(endPt[0], endPt[1]);
                  return (
                    <g key={`start-${path.id}`}>
                      {showStart && showDirectionArrows && (
                        <line
                          x1={sx0}
                          y1={sy0}
                          x2={sx1}
                          y2={sy1}
                          stroke={PATH_COLORS.profile}
                          strokeWidth={1.8 * uiScale}
                          markerEnd="url(#start-arrow)"
                          pointerEvents="none"
                        />
                      )}
                      {showStart && showEntryExit && (
                        <circle
                          cx={sx0}
                          cy={sy0}
                          r={4.2 * uiScale}
                          fill={PATH_COLORS.profile}
                          stroke={isDark ? "#fff7ed" : "#0f172a"}
                          strokeWidth={1.2 * uiScale}
                          pointerEvents="none"
                        />
                      )}
                      {showStart && showEntryExit && !path.closed && (
                        <rect
                          x={ex0 - 3 * uiScale}
                          y={ey0 - 3 * uiScale}
                          width={6 * uiScale}
                          height={6 * uiScale}
                          fill="#ef4444"
                          stroke="#ffffff"
                          strokeWidth={0.9 * uiScale}
                          pointerEvents="none"
                        />
                      )}
                      {showNodes && points.map((pt, nodeIdx) => {
                        const [nx, ny] = sxy(pt[0], pt[1]);
                        return (
                          <circle
                            key={`node-${nodeIdx}`}
                            cx={nx}
                            cy={ny}
                            r={(nodeIdx === selectedNode ? 4.5 : 3.2) * uiScale}
                            fill={nodeIdx === selectedNode ? PATH_COLORS.profile : isDark ? "#0f172a" : "#ffffff"}
                            stroke={nodeIdx === selectedNode ? "#fff7ed" : "#fbbf24"}
                            strokeWidth={1.2 * uiScale}
                            className="cursor-pointer"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSetPartStartNode(ownerIndex, nodeIdx);
                            }}
                          />
                        );
                      })}
                    </g>
                  );
                })}

              {/* Holding Tabs */}
              {tabMarkers.map(({ id, point }) => {
                const [tx, ty] = sxy(point[0], point[1]);
                return (
                  <rect
                    key={id}
                    x={tx - 2.6 * uiScale}
                    y={ty - 2.6 * uiScale}
                    width={5.2 * uiScale}
                    height={5.2 * uiScale}
                    rx={1 * uiScale}
                    fill={isDark ? "#12110f" : "#ffffff"}
                    stroke="#0284c7"
                    strokeWidth={1.4 * uiScale}
                    pointerEvents="none"
                  />
                );
              })}

              {/* 6b. Full Static G0 Rapid Travel Preview & ATC Tool-Change Markers (strictly from real simMoves) */}
              {(showRapids || showEntryExit) && simMoves.length > 0 && (
                <g pointerEvents="none">
                  {showRapids &&
                    simMoves.map((m, idx) => {
                      if (m.kind !== "rapid") return null;
                      if (Math.hypot(m.to[0] - m.from[0], m.to[1] - m.from[1]) < 1) return null;
                      const prevOp = idx > 0 ? simMoves[idx - 1].operationId : "";
                      const fromIsHome = m.operationId === "program-start" ? false : prevOp === "program-start";
                      const toIsHome = m.operationId === "program-start" || m.operationId === "program-end-home";
                      const [fx, fy] = simPtToSvg(m.from, fromIsHome);
                      const [tx, ty] = simPtToSvg(m.to, toIsHome);
                      return (
                        <line
                          key={`full-rap-${idx}`}
                          x1={fx}
                          y1={fy}
                          x2={tx}
                          y2={ty}
                          stroke={RAPID_COLOR}
                          strokeWidth={0.9 * uiScale}
                          strokeDasharray={`${4 * uiScale} ${4 * uiScale}`}
                          opacity={0.38}
                        />
                      );
                    })}
                  {showEntryExit &&
                    simMoves.map((m, idx) => {
                      if (idx === 0) return null;
                      const prev = simMoves[idx - 1];
                      if (prev.toolNumber === m.toolNumber || !m.toolNumber) return null;
                      const [tx, ty] = simPtToSvg(m.from, prev.operationId === "program-start");
                      return (
                        <g key={`atc-chg-${idx}`}>
                          <circle cx={tx} cy={ty} r={6.5 * uiScale} fill="none" stroke="#a855f7" strokeWidth={1.3 * uiScale} opacity={0.9} />
                          <text
                            x={tx + 8 * uiScale}
                            y={ty - 4 * uiScale}
                            fill={isDark ? "#d8b4fe" : "#7e22ce"}
                            fontSize={7.5 * uiScale}
                            fontFamily="monospace"
                            fontWeight="700"
                          >
                            T{m.toolNumber}
                          </text>
                        </g>
                      );
                    })}
                </g>
              )}

              {/* 7. Live Simulation Backplot (with accurate Machine Park X/Y mapping) */}
              <g data-simulation-overlay pointerEvents="none">
                {useSimBackplot && activeSimState ? (
                  <>
                    {simMoves.slice(0, activeSimState.moveIndex).map((m, idx) => {
                      if (Math.hypot(m.to[0] - m.from[0], m.to[1] - m.from[1]) < 1e-4) return null;
                      const prevOp = idx > 0 ? simMoves[idx - 1].operationId : "";
                      const fromIsHome = m.operationId === "program-start" ? false : prevOp === "program-start";
                      const toIsHome = m.operationId === "program-start" || m.operationId === "program-end-home";
                      const [fx, fy] = simPtToSvg(m.from, fromIsHome);
                      const [tx, ty] = simPtToSvg(m.to, toIsHome);
                      const isRap = m.kind === "rapid" || m.kind === "retract";
                      const stroke = isRap
                        ? RAPID_COLOR
                        : m.kind === "ramp"
                          ? "#38bdf8"
                          : m.operationKind === "system"
                            ? RAPID_COLOR
                            : PATH_COLORS[m.operationKind];
                      return (
                        <line
                          key={`sim-${idx}`}
                          x1={fx}
                          y1={fy}
                          x2={tx}
                          y2={ty}
                          stroke={stroke}
                          strokeWidth={(isRap ? 1.5 : 2.4) * uiScale}
                          strokeDasharray={isRap ? `${4 * uiScale} ${3.5 * uiScale}` : undefined}
                          strokeLinecap="round"
                          opacity={isRap ? 0.72 : 0.96}
                        />
                      );
                    })}
                    {(() => {
                      const m = activeSimState.activeMove;
                      const idx = activeSimState.moveIndex;
                      const prevOp = idx > 0 ? simMoves[idx - 1].operationId : "";
                      const fromIsHome = m.operationId === "program-start" ? false : prevOp === "program-start";
                      const toIsHome = m.operationId === "program-start" || m.operationId === "program-end-home";
                      const [fx, fy] = simPtToSvg(m.from, fromIsHome);
                      const [tx, ty] = simPtToSvg(m.to, toIsHome);
                      const lx = fx + (tx - fx) * activeSimState.frac;
                      const ly = fy + (ty - fy) * activeSimState.frac;
                      if (Math.hypot(lx - fx, ly - fy) < 1e-4) return null;
                      const isRap = m.kind === "rapid" || m.kind === "retract";
                      const stroke = isRap
                        ? RAPID_COLOR
                        : m.kind === "ramp"
                          ? "#38bdf8"
                          : m.operationKind === "system"
                            ? RAPID_COLOR
                            : PATH_COLORS[m.operationKind];
                      return (
                        <line
                          x1={fx}
                          y1={fy}
                          x2={lx}
                          y2={ly}
                          stroke={stroke}
                          strokeWidth={(isRap ? 1.9 : 3) * uiScale}
                          strokeDasharray={isRap ? `${4 * uiScale} ${3.5 * uiScale}` : undefined}
                          strokeLinecap="round"
                        />
                      );
                    })()}
                  </>
                ) : (
                  <>
                    {backplot.completed.map((move, idx) =>
                      move.points.length > 1 ? (
                        <polyline
                          key={`done-${idx}`}
                          points={move.points.map(([x, y]) => sxy(x, y).join(",")).join(" ")}
                          fill="none"
                          stroke={move.kind === "rapid" ? RAPID_COLOR : PATH_COLORS[simulationPaths[move.operationIndex]?.kind ?? "profile"]}
                          strokeWidth={(move.kind === "cut" ? 2.4 : 1.7) * uiScale}
                          strokeDasharray={move.kind === "rapid" ? `${4 * uiScale} ${3.5 * uiScale}` : undefined}
                          opacity={0.9}
                        />
                      ) : null,
                    )}
                    {backplot.activeMove && backplot.activePoints.length > 1 && (
                      <polyline
                        points={backplot.activePoints.map(([x, y]) => sxy(x, y).join(",")).join(" ")}
                        fill="none"
                        stroke={backplot.activeMove.kind === "rapid" ? RAPID_COLOR : PATH_COLORS[simulationPaths[backplot.activeMove.operationIndex]?.kind ?? "profile"]}
                        strokeWidth={2.8 * uiScale}
                        strokeDasharray={backplot.activeMove.kind === "rapid" ? `${4 * uiScale} ${3.5 * uiScale}` : undefined}
                      />
                    )}
                  </>
                )}

                {/* Active Spindle Cutter Head Marker */}
                {toolPosition && (() => {
                  const isParkMove =
                    activeSimState?.activeMove.operationId === "program-start" ||
                    activeSimState?.activeMove.operationId === "program-end-home";
                  const [tSvgX, tSvgY] = isParkMove
                    ? bedToSvg(bedLayout.parkBed[0], bedLayout.parkBed[1])
                    : sxy(toolPosition[0], toolPosition[1]);
                  const toolR = Math.max(3.5 * uiScale, ((activeTool?.diameter ?? 6) * baseScale) / 2);
                  return (
                    <g>
                      <circle cx={tSvgX} cy={tSvgY} r={toolR + 4 * uiScale} fill="none" stroke="#fbbf24" strokeOpacity={0.55} strokeWidth={1.2 * uiScale} />
                      <circle cx={tSvgX} cy={tSvgY} r={toolR} fill="#fbbf24" stroke="#0f172a" strokeWidth={1.4 * uiScale} />
                    </g>
                  );
                })()}
              </g>

              {/* 8. Machine Origin (X0 Y0) Datum & Park / Home Marker */}
              <g pointerEvents="none">
                <circle cx={originSvgX} cy={originSvgY} r={4.2 * uiScale} fill="#ef4444" stroke="#ffffff" strokeWidth={1 * uiScale} />
                <line x1={originSvgX - 10 * uiScale} y1={originSvgY} x2={originSvgX + 10 * uiScale} y2={originSvgY} stroke="#ef4444" strokeWidth={1.6 * uiScale} />
                <line x1={originSvgX} y1={originSvgY - 10 * uiScale} x2={originSvgX} y2={originSvgY + 10 * uiScale} stroke="#ef4444" strokeWidth={1.6 * uiScale} />
                <text
                  x={originSvgX + 8 * uiScale}
                  y={originSvgY - 8 * uiScale}
                  fill="#ef4444"
                  fontSize={9 * uiScale}
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  X0 Y0 ({workOffset})
                </text>

                {/* Park / Home Corner Target */}
                <rect
                  x={parkSvgX - 5 * uiScale}
                  y={parkSvgY - 5 * uiScale}
                  width={10 * uiScale}
                  height={10 * uiScale}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth={1.6 * uiScale}
                />
                <circle cx={parkSvgX} cy={parkSvgY} r={2 * uiScale} fill="#10b981" />
                <text
                  x={parkSvgX - 8 * uiScale}
                  y={parkSvgY + 13 * uiScale}
                  fill="#10b981"
                  fontSize={8.5 * uiScale}
                  fontWeight="700"
                  fontFamily="monospace"
                  textAnchor="end"
                >
                  PARK X{resolvedHomeX} Y{resolvedHomeY}
                </text>
              </g>
            </g>
          </svg>
        ) : (
          <div className="text-xs text-ink-400">Select parts or sheets to inspect toolpaths.</div>
        )}

        {/* Quick floating lock, delete-spare & start-node controls when a board is focused in Nesting Mode */}
        {mode === "nesting" && viewMode === "2d" && placedSheet && focusBoard != null && placedSheet.placed[focusBoard] && (() => {
          const focusedPlaced = placedSheet.placed[focusBoard];
          const focusedIsSpareKick = isSpareToeKickPart(focusedPlaced.part);
          return (
            <div className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-1.5 rounded-[5px] border border-stone-300 dark:border-white/[0.15] bg-white/95 dark:bg-[#1a1714]/95 px-2.5 py-1.5 shadow-md text-[10.5px]">
              <span className="font-semibold text-ink-100">{focusedPlaced.part.name}</span>
              {focusedIsSpareKick && (
                <span className="rounded-[3px] border border-emerald-500/40 bg-emerald-500/12 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                  Extra
                </span>
              )}
              {focusedIsSpareKick && onDeleteSpareKick && (
                <Btn
                  size="sm"
                  variant="danger"
                  className="!py-0.5 !px-1.5 text-[10px]"
                  onClick={() => onDeleteSpareKick(focusBoard)}
                  title="Remove this extra 115mm toe kick and restore the leftover remnant (Delete)"
                >
                  <Trash2 size={10} /> Delete Extra Kick
                </Btn>
              )}
              <Btn
                size="sm"
                variant={isCncPlacementLocked(lockedPlacements, partCanonicalKey(focusedPlaced.part), focusedPlaced.instanceKey) ? "warn" : "default"}
                className="!py-0.5 !px-1.5 text-[10px]"
                onClick={() => onToggleLockPart(partCanonicalKey(focusedPlaced.part), focusedPlaced.instanceKey)}
              >
                {isCncPlacementLocked(lockedPlacements, partCanonicalKey(focusedPlaced.part), focusedPlaced.instanceKey)
                  ? <><Lock size={10} /> Locked</>
                  : <><Unlock size={10} /> Lock Part</>}
              </Btn>
              {onResetPartStartNode && defaultStartNodes && startNodesByPart[focusBoard] !== defaultStartNodes[focusBoard] && (
                <Btn
                  size="sm"
                  variant="default"
                  className="!py-0.5 !px-1.5 text-[10px]"
                  onClick={() => onResetPartStartNode(focusBoard)}
                  title="Snap start cut point to the midpoint of the part's bottom-most edge"
                >
                  Bottom Midpoint
                </Btn>
              )}
              <Btn size="sm" variant="ghost" className="!py-0.5 !px-1 text-[10px]" onClick={() => onFocusBoard(null)}>Clear Focus</Btn>
            </div>
          );
        })()}

        {/* Floating Bulk-Remove Bar for Left-Shift Multi-Selected Extra Toe Kicks */}
        {mode === "nesting" && viewMode === "2d" && selectedSpareKeys && selectedSpareKeys.size > 0 && onDeleteSelectedSpareKicks && (
          <div className="absolute bottom-3 left-1/2 z-20 -translate-x-1/2 flex items-center gap-2 rounded-[6px] border border-amber-500/55 bg-white/96 dark:bg-[#1e1810]/96 px-3 py-1.5 shadow-xl backdrop-blur-sm text-[10.5px]">
            <span className="font-semibold text-amber-900 dark:text-amber-200 whitespace-nowrap">
              {selectedSpareKeys.size} extra kick{selectedSpareKeys.size === 1 ? "" : "s"} selected
            </span>
            <Btn
              size="sm"
              variant="danger"
              className="!py-0.5 !px-2 text-[10px]"
              onClick={onDeleteSelectedSpareKicks}
              title="Remove all selected extra toe kicks (Delete)"
            >
              <Trash2 size={10} /> Remove Selected ({selectedSpareKeys.size})
            </Btn>
            {onClearSpareSelection && (
              <Btn size="sm" variant="ghost" className="!py-0.5 !px-1.5 text-[10px]" onClick={onClearSpareSelection}>
                Clear
              </Btn>
            )}
          </div>
        )}

        {/* Unobtrusive Inline Sheet Legend (bottom-left when no part is focused) */}
        {mode === "nesting" && viewMode === "2d" && placedSheet && focusBoard == null && (
          <div className="pointer-events-none absolute bottom-2.5 left-3 z-10 hidden md:flex items-center gap-2.5 rounded-[4px] border border-stone-300/70 dark:border-white/[0.08] bg-white/88 dark:bg-[#1a1714]/88 px-2.5 py-1 text-[9.5px] text-ink-300 backdrop-blur-xs">
            <span className="inline-flex items-center gap-1"><span className="h-0.5 w-3 inline-block rounded-full" style={{ backgroundColor: PATH_COLORS.profile }} /> Profile</span>
            <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 inline-block rounded-full" style={{ backgroundColor: PATH_COLORS.hole }} /> Bore</span>
            <span className="inline-flex items-center gap-1"><span className="h-0.5 w-3 inline-block rounded-full" style={{ backgroundColor: PATH_COLORS.groove }} /> Groove</span>
            <span className="inline-flex items-center gap-1"><span className="h-0.5 w-3 inline-block border-t border-dashed border-teal-600" /> Band</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2.5 inline-block border border-dashed border-emerald-500 bg-emerald-500/15" /> {spareKickCount > 0 ? "Extra / Remnant" : "Remnant"}</span>
          </div>
        )}

        {/* 2D Bed Navigation Tip (bottom-right subtle hint) */}
        {mode === "nesting" && viewMode === "2d" && placedSheet && (
          <div className="pointer-events-none absolute bottom-2.5 right-3 z-10 hidden sm:flex items-center gap-2 rounded-[4px] border border-stone-300/60 dark:border-white/[0.08] bg-white/85 dark:bg-[#1a1714]/85 px-2.5 py-1 font-mono text-[9.5px] text-ink-400">
            <span>Wheel zoom · Drag pan · Dbl-click part focus</span>
          </div>
        )}

        {mode === "point-to-point" && ptpTool !== "select" && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 rounded-[5px] border border-sky-500/40 bg-white/95 dark:bg-[#1a1714]/95 px-3 py-1 text-[10.5px] font-medium text-sky-700 dark:text-sky-200 shadow-sm">
            <Crosshair size={12} /> Click anywhere on the panel to place a {ptpTool === "drill-edge" ? "horizontal edge bore" : ptpTool === "pocket" ? "rectangular pocket" : "vertical bore"}
          </div>
        )}
      </div>

      {/* IMMERSIVE RIGHT RAIL (Sheet Pager + Simulation Controls + Live Readouts + Quick Actions) */}
      {useSideRails && (
        <aside
          className="w-full lg:w-[168px] shrink-0 border-t lg:border-t-0 lg:border-l border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-[#1a1714] p-2 overflow-y-auto overscroll-contain flex flex-col gap-2"
          aria-label="Sheet Switcher and Simulation Controls"
        >
          {mode === "nesting" && placedSheet && (
            <div className="space-y-1">
              <div className="text-[9.5px] font-semibold text-ink-400 px-0.5">Sheet</div>
              <div className="flex items-center justify-between rounded-[4px] border border-stone-200 dark:border-white/[0.1] bg-stone-50 dark:bg-black/20 px-1 py-0.5">
                <Btn size="sm" variant="ghost" className="!p-0.5" disabled={activeSheetIndex <= 0} onClick={() => onSheetIndexChange(activeSheetIndex - 1)} title="Previous sheet"><ChevronLeft size={13} /></Btn>
                <span className="font-mono text-[10.5px] font-semibold text-ink-100 tabular-nums">
                  {activeSheetIndex + 1} / {allSheets.length}
                </span>
                <Btn size="sm" variant="ghost" className="!p-0.5" disabled={activeSheetIndex >= allSheets.length - 1} onClick={() => onSheetIndexChange(activeSheetIndex + 1)} title="Next sheet"><ChevronRight size={13} /></Btn>
              </div>
              <div className="font-mono text-[9.5px] tabular-nums text-ink-400 px-0.5 leading-snug">
                <div className="text-ink-200 font-medium truncate">{activeSheetLabel || sheetPalette.label}</div>
                <div>{bedLayout.sheetW}×{bedLayout.sheetH}×{placedSheet.thickness}mm</div>
                <div>{(placedSheet.util * 100).toFixed(1)}% · {placedSheet.placed.length}p{spareKickCount > 0 ? ` (+${spareKickCount})` : ""}</div>
              </div>
            </div>
          )}

          <div className="space-y-1.5 border-t border-stone-200/70 dark:border-white/[0.06] pt-2">
            <div className="text-[9.5px] font-semibold text-ink-400 px-0.5">Simulation</div>
            <Btn
              size="sm"
              variant="primary"
              className="w-full justify-center !py-1.5 text-[10.5px] font-semibold"
              disabled={!hasSimData && !playing}
              onClick={onTogglePlay}
            >
              {playing ? <Pause size={12} /> : <Play size={12} />} {playing ? "Pause" : "Simulate"}
            </Btn>
            <Btn
              size="sm"
              variant="ghost"
              className="w-full justify-center !py-0.5 text-[10px]"
              disabled={(!hasSimData && progress <= 0 && !playing) || (progress <= 0 && !playing)}
              onClick={onStopSimulation}
            >
              <Square size={10} /> Reset
            </Btn>
            <div className="grid grid-cols-2 gap-1">
              <Btn size="sm" variant="default" className="justify-center !py-0.5 !px-1 text-[10px]" disabled={useSimBackplot ? activeLineNumber == null || activeLineNumber <= (simTimeline.lineStops[0]?.lineNumber ?? 0) : backplot.completedLineCount <= 0} onClick={() => onStepLine(-1)}>
                <SkipBack size={10} /> Step-
              </Btn>
              <Btn size="sm" variant="default" className="justify-center !py-0.5 !px-1 text-[10px]" disabled={useSimBackplot ? progress >= 100 : backplot.completedLineCount >= backplot.lineProgress.length} onClick={() => onStepLine(1)}>
                <SkipForward size={10} /> Step+
              </Btn>
              <Btn size="sm" variant="ghost" className="justify-center !py-0.5 !px-1 text-[9.5px]" disabled={activeOperationIdx <= 0} onClick={() => onJumpOperation(Math.max(0, activeOperationIdx - 1))}>
                Prev Op
              </Btn>
              <Btn size="sm" variant="ghost" className="justify-center !py-0.5 !px-1 text-[9.5px]" disabled={activeOperationIdx >= totalOperations - 1} onClick={() => onJumpOperation(Math.min(totalOperations - 1, activeOperationIdx + 1))}>
                Next Op
              </Btn>
            </div>
            <label className="block space-y-0.5 font-mono text-[9.5px] text-ink-300 tabular-nums">
              <div className="flex items-center justify-between">
                <span className="font-sans text-ink-400">Progress</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <input
                className="w-full accent-sky-600 dark:accent-sky-400"
                type="range"
                min="0"
                max="100"
                step="0.1"
                value={progress}
                onChange={(e) => onChangeProgress(Number(e.target.value))}
                aria-label="Simulation progress scrubber"
              />
            </label>
            <select className="inp !w-full !py-0.5 !px-2 !pr-6 text-[10px] font-mono" value={playbackSpeed} onChange={(e) => onChangePlaybackSpeed(Number(e.target.value))} aria-label="Simulation speed">
              <option value="0.25">0.25× Speed</option><option value="0.5">0.5× Speed</option><option value="1">1× Speed</option><option value="2">2× Speed</option><option value="4">4× Speed</option><option value="8">8× Speed</option>
            </select>
          </div>

          <div className="space-y-1 border-t border-stone-200/70 dark:border-white/[0.06] pt-2 font-mono text-[9.5px] tabular-nums text-ink-400">
            <div className="flex justify-between gap-1">
              <span className="font-sans">Op</span>
              <b className="text-ink-100 truncate">{activeOperation ? `${activeOperationIdx + 1}/${totalOperations}` : "Idle"}</b>
            </div>
            <div className="flex justify-between gap-1">
              <span className="font-sans">Tool</span>
              <b className="text-sky-700 dark:text-sky-300">{activeOperation ? `T${activeOperation.toolNumber} Ø${activeOperation.toolDiameter}` : `T${toolNumbers.join(",") || "—"}`}</b>
            </div>
            <div className="flex justify-between gap-1">
              <span className="font-sans">Cycle</span>
              <b className="text-ink-100">{estimatedCutSeconds == null ? "—" : `${Math.floor(estimatedCutSeconds / 60)}m${Math.round(estimatedCutSeconds % 60)}s`}</b>
            </div>
            <div className="flex justify-between gap-1">
              <span className="font-sans">Length</span>
              <b className="text-ink-200">{(totalCutLength / 1000).toFixed(1)}m</b>
            </div>
            {toolPosition && (
              <div className="pt-0.5 text-[9px] text-ink-300 truncate">
                X{toolPosition[0].toFixed(0)} Y{toolPosition[1].toFixed(0)}{activeToolZ != null ? ` Z${activeToolZ.toFixed(1)}` : ""}
              </div>
            )}
          </div>

          {rightRailExtra && (
            <div className="mt-auto space-y-1.5 border-t border-stone-200/70 dark:border-white/[0.06] pt-2">
              {rightRailExtra}
            </div>
          )}
        </aside>
      )}

      {/* Standard Bottom Simulation Transport & Telemetry Bar */}
      {!useSideRails && (
      <div className="shrink-0 border-t border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-[#1a1714] px-3 py-1.5 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <Btn
            size="sm"
            variant="primary"
            className="whitespace-nowrap shrink-0"
            disabled={!hasSimData && !playing}
            title={!hasSimData && !playing ? "No toolpaths available to simulate" : undefined}
            onClick={onTogglePlay}
          >
            {playing ? <Pause size={11} /> : <Play size={11} />} {playing ? "Pause" : "Simulate"}
          </Btn>
          <Btn
            size="sm"
            variant="ghost"
            className="whitespace-nowrap shrink-0"
            disabled={(!hasSimData && progress <= 0 && !playing) || (progress <= 0 && !playing)}
            title="Stop and reset simulation"
            onClick={onStopSimulation}
          >
            <Square size={11} /> Reset
          </Btn>
          <div className="hidden sm:block h-4 w-px bg-stone-200 dark:bg-white/[0.08]" aria-hidden />
          <Btn size="sm" variant="ghost" className="whitespace-nowrap shrink-0" disabled={useSimBackplot ? activeLineNumber == null || activeLineNumber <= (simTimeline.lineStops[0]?.lineNumber ?? 0) : backplot.completedLineCount <= 0} onClick={() => onStepLine(-1)}>
            <SkipBack size={11} /> Step-
          </Btn>
          <Btn size="sm" variant="ghost" className="whitespace-nowrap shrink-0" disabled={useSimBackplot ? progress >= 100 : backplot.completedLineCount >= backplot.lineProgress.length} onClick={() => onStepLine(1)}>
            <SkipForward size={11} /> Step+
          </Btn>
          <Btn size="sm" variant="ghost" className="whitespace-nowrap shrink-0" disabled={activeOperationIdx <= 0} onClick={() => onJumpOperation(Math.max(0, activeOperationIdx - 1))}>
            Prev Op
          </Btn>
          <Btn size="sm" variant="ghost" className="whitespace-nowrap shrink-0" disabled={activeOperationIdx >= totalOperations - 1} onClick={() => onJumpOperation(Math.min(totalOperations - 1, activeOperationIdx + 1))}>
            Next Op
          </Btn>
          <select className="inp !w-auto !py-0.5 !px-2 !pr-6 text-[10px] font-mono" value={playbackSpeed} onChange={(e) => onChangePlaybackSpeed(Number(e.target.value))} aria-label="Simulation speed">
            <option value="0.25">0.25×</option><option value="0.5">0.5×</option><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option><option value="8">8×</option>
          </select>
          <label className="flex min-w-[120px] flex-1 items-center gap-2 font-mono text-[10px] text-ink-300 tabular-nums">
            <input
              className="w-full accent-sky-600 dark:accent-sky-400"
              type="range"
              min="0"
              max="100"
              step="0.1"
              value={progress}
              onChange={(e) => onChangeProgress(Number(e.target.value))}
              aria-label="Simulation progress scrubber"
            />
            <span className="w-[32px] text-right">{Math.round(progress)}%</span>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 border-t border-stone-200/70 dark:border-white/[0.06] pt-1 font-mono text-[10px] tabular-nums text-ink-400">
          {activeSimState && (
            <>
              <span
                className={`rounded-[3px] px-1.5 py-0.25 text-[9px] font-bold uppercase tracking-wide ${
                  activeSimState.activeMove.kind === "rapid" || activeSimState.activeMove.kind === "retract"
                    ? "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                    : "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                }`}
              >
                {activeSimState.activeMove.kind === "rapid" || activeSimState.activeMove.kind === "retract" ? "RAPID G0" : "CUT G1"}
              </span>
              <span className="text-stone-300 dark:text-white/[0.15]">·</span>
            </>
          )}
          <span>
            Op <b className="text-ink-100">{activeOperation ? `${activeOperationIdx + 1}/${totalOperations} ${activeOperation.kind}` : "Idle"}</b>
            {activePassCount > 0 && <span className="ml-1">p{activePassNumber}/{activePassCount}</span>}
            {activeSimState && <span className="ml-1 text-ink-400">({Math.round(activeSimState.frac * 100)}%)</span>}
          </span>
          <span className="text-stone-300 dark:text-white/[0.15]">·</span>
          <span>
            Tool <b className="text-sky-700 dark:text-sky-300">{activeOperation ? `T${activeOperation.toolNumber} Ø${activeOperation.toolDiameter}` : `T${toolNumbers.join(",") || "—"}`}</b>
            {activeSimState?.activeMove.feedRate ? <span className="ml-1">F{Math.round(activeSimState.activeMove.feedRate)}</span> : null}
          </span>
          <span className="text-stone-300 dark:text-white/[0.15]">·</span>
          <span>
            {toolPosition ? `X${toolPosition[0].toFixed(1)} Y${toolPosition[1].toFixed(1)}${activeToolZ != null ? ` Z${activeToolZ.toFixed(1)}` : ""}` : "Pos —"}
          </span>
          <span className="text-stone-300 dark:text-white/[0.15]">·</span>
          <span>
            Cycle <b className="text-ink-100">{estimatedCutSeconds == null ? estimateUnavailableReason : `${Math.floor(estimatedCutSeconds / 60)}m${Math.round(estimatedCutSeconds % 60)}s`}</b> · {(totalCutLength / 1000).toFixed(1)}m ({totalPasses}p) · {Math.round(progress)}%
          </span>
        </div>
      </div>
      )}
    </div>
  );
}
