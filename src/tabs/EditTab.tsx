import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlignHorizontalJustifyStart,
  AlertTriangle,
  ArrowDownUp,
  Box,
  CheckCircle2,
  ChefHat,
  ClipboardPaste,
  Columns3,
  Layers,
  Library,
  Plus,
  Redo2,
  Rows3,
  SplitSquareHorizontal,
  Trash2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  FileCode2,
  Printer,
  RefreshCw,
  Check,
  Undo2,
  Wrench,
} from "lucide-react";
import type { Cabinet, CabinetRun, ColumnSpec, CoverPanel, DrawerSpec, DoorSpec, ProjectInfo, RowSpec, Settings } from "../types";
import { AVAILABLE_DRAWER_DEPTHS, duplicateCabinet, HINGE_BRANDS, mkColumn, mkDoor, mkDrawer, nextCopyName, plyMaterialById, plyMaterialsOf, recommendedShelves, resolveDrawerProfile, selectableDrawerProfiles, shelfGap, slideDepthForCabinet, TYPE_META, uid, type LibraryItem } from "../lib/defaults";
import { appliedBackThickness, appliedFrontThickness, boxHeight, carcassDepth, columnFaceWidth, columnHasDrawers, columnLayout, coverPanelDims, coverSpanWidth, DEFAULT_SINK_RAIL_DEPTH_MM, DEFAULT_STRETCHER_RAIL_DEPTH_MM, doorDims, drawerBank, drawerSettingsFor, effectiveDrawerHoleY, effectiveHingeCount, effectiveRailHeight, generateCabinetParts, isCorner, isNarrowEmptyCabinet, isNotched, kickH, kitchenHiddenDeductMm, railShelfYs, resolveCabinetBackPlan, resolveHiddenDrawerBox, resolvedBottomRailDepth, resolvedTopRailDepth, stackOn, stackedHeights, totalCabinetDepth, validateCabinet } from "../lib/model";
import { CabinetRunAlignModal } from "../components/CabinetRunAlignModal";
import { addCabinetToRunCells, normalizeRunGridCells, removeCabinetFromRunCells, syncRunCabinetIdsFromCells } from "../lib/cabinetGrid";
import { assignCabinetsToGroupWithNames } from "../lib/cabinetGroups";
import { MATERIAL_LABEL } from "../types";
import { assignDrawerProfile, isLastDrawerSelected, toggleDrawerLastRule } from "../lib/drawerHardware";
import { appendStackedBox, manualShelfPositions, remainingSectionHeight, removeStackedBox, resizeRowsToTarget, splitColumnIntoRows, splitRowsAcrossBoxes } from "../lib/editCabinet";
import { defaultManufacturingMethods, IZZAT_METHOD_ID, resolveCabinetMethod, resolveCabinetShelfSettings } from "../lib/polyboard";
import { ROUTED_DOOR_PRESETS, generateRoutedDoorToolpaths, type RoutedDoorConfig, type RoutedDoorProfileKind } from "../lib/routedDoors";
import { applyCabinetFinishColor } from "../lib/cabinetFinishes";
import { emitToast } from "../lib/toast";
import { getCornerCoverExtensionEdges } from "../lib/cornerGeometry";
import {
  CONSTRUCTION_COLORS,
  INTEGRATED_HANDLE_FINISHES,
  UNIFIED_DOOR_STYLE_OPTIONS,
  applyUnifiedDoorStyle,
  cabinetHasMdfDoors,
  describeDoorStyle,
  resolveBlackFrameGlass,
  resolveCabinetConstructionRoles,
  resolveDecorativeEngraving,
  resolveUnifiedDoorStyle,
  resolveVisualDoorHandleConfig,
} from "../lib/constructionViz";
import { findSpatialNeighborCabinet, solveAssembly } from "../lib/assemblyModel";
import {
  buildCabinetStudioReportHtml,
  downloadCabinetStudioHtml,
  printCabinetStudioPdf,
} from "../lib/cabinetStudioReport";
import type { BlackFrameGlassConfig, DecorativeEngravingConfig, IntegratedHandleFinish, VisualDoorHandleConfig } from "../types";
import { CabinetSwapper } from "../components/CabinetSwapper";
import { CornerControlsPanel } from "../components/CornerControlsPanel";
import { InfoTip } from "../components/InfoTip";
import { formatFriendlyIssue, getCabinetTypeInfo, getCabinetTypeTip, WORKSHOP_TIPS } from "../lib/workshopTypes";
import { useI18n } from "../lib/i18n";
/* English-only labels */
const L: Record<string, string> = {
  noCabinets: "No cabinets yet",
  edit: "Edit Cabinet",
  cabinetName: "Cabinet name",
  width: "Width",
  height: "Height",
  depth: "Depth",
  qty: "Qty",
  toeKick: "Toe kick",
  fronts: "MDF fronts",
  back: "Back panel",
  carcassDepth: "Carcass depth",
  rows: "Sections / Rows",
  addRow: "Add section",
  addColumn: "Add column",
  subSection: "Sub-sections",
  addSub: "Add sub-section",
  subHint: "Sub-sections support drawers, shelves and fixed panels — the door belongs to the parent section.",
  shelves: "Shelves",
  drawers: "Drawers",
  drawer: "Drawer",
  hidden: "Hidden",
  door: "Door",
  open: "No door",
  fixed: "Fixed panel",
  auto: "Auto",
  even: "Even",
  gap: "gap",
  sum: "Σ",
  kitchenMode: "Kitchen Mode",
  openDoors: "Open doors",
  closeDoors: "Close doors",
  openDrawers: "Open drawers",
  closeDrawers: "Close drawers",
  dimensions: "Dimensions",
};
const t = (_l: string, k: string) => L[k] ?? k;
import { Btn, Chip, Field, Num, PropRow, PropSection } from "../components/ui";
import { ThreeCanvas, type ThreeZoneSelection } from "../components/ThreeCanvas";
import { ViewportDock } from "../components/ViewportDock";
import { CabinetFaceSchematic } from "../components/CabinetFaceSchematic";
import { CadSplit2DCanvas } from "../components/CadSplit2DCanvas";
import { PanelInspector } from "../components/PanelInspector";
import { CATALOG_DRAG_MIME, findCatalogPreset, proportionedKitchenDrawerHeights, type CatalogDragPayload } from "../lib/catalog";
import type { CabinetViewer } from "../three/scene";



const FRONTS = [
  { v: "open", l: "No door" },
  { v: "mdf-left", l: "MDF Left" },
  { v: "mdf-right", l: "MDF Right" },
  { v: "mdf-double", l: "MDF Double" },
  { v: "glass-left", l: "Glass Left" },
  { v: "glass-right", l: "Glass Right" },
  { v: "glass-double", l: "Glass Double" },
  { v: "sliding", l: "Sliding" },
  { v: "drawers", l: "Drawers" },
  { v: "fixed", l: "Fixed panel" },
];

/** door choices available as a cover over hidden drawers */
const HIDDEN_DOORS = [
  { v: "open", l: "No door" },
  { v: "mdf-left", l: "MDF Left" },
  { v: "mdf-right", l: "MDF Right" },
  { v: "mdf-double", l: "MDF Double" },
  { v: "glass-left", l: "Glass Left" },
  { v: "glass-right", l: "Glass Right" },
  { v: "glass-double", l: "Glass Double" },
  { v: "sliding", l: "Sliding" },
];

/** map a column back to the picker value — single doors split by swing side (rule C) */
const frontOf = (c: ColumnSpec) =>
  c.fixed
    ? "fixed"
    : c.drawers.length > 0
      ? "drawers"
      : c.door
        ? c.door.type === "sliding"
          ? "sliding"
          : `${c.door.material}-${c.door.type === "double" ? "double" : c.door.swing === "right" ? "right" : "left"}`
        : "open";

/** build a door spec from a picker value (left/right = single + swing) */
const doorFromFront = (v: string, S: Settings): DoorSpec => {
  if (v === "sliding") return mkDoor("sliding", { swing: "left", material: "mdf", mdfThk: S.mdfThk });
  const parts = v.split("-");
  const mat = (parts[0] === "glass" ? "glass" : "mdf") as DoorSpec["material"];
  const kind = parts[1] ?? "left";
  const type: DoorSpec["type"] = kind === "double" ? "double" : "single";
  const swing: DoorSpec["swing"] = kind === "right" ? "right" : "left";
  return mkDoor(type, { swing, material: mat, mdfThk: S.mdfThk });
};

function updateDrawerSlides(columns: ColumnSpec[], slideDepthCm: number): ColumnSpec[] {
  return columns.map((column) => ({
    ...column,
    drawers: column.drawers.map((drawer) => ({ ...drawer, slideDepthCm })),
    ...(column.rows
      ? { rows: column.rows.map((row) => ({ ...row, columns: updateDrawerSlides(row.columns, slideDepthCm) })) }
      : {}),
    ...(column.sub ? { sub: updateDrawerSlides(column.sub, slideDepthCm) } : {}),
  }));
}

function hasDrawerSlideDepth(columns: ColumnSpec[], slideDepthCm: number): boolean {
  return columns.some((column) =>
    column.drawers.some((drawer) => drawer.slideDepthCm !== slideDepthCm) ||
    (column.rows ?? []).some((row) => hasDrawerSlideDepth(row.columns, slideDepthCm)) ||
    (column.sub ?? []).some((sub) => hasDrawerSlideDepth([sub], slideDepthCm)),
  );
}

/** divide the row height equally between n drawers (auto split until edited manually).
 *  `slideCm` — slide depth auto-picked from the cabinet's carcass depth (rounds DOWN). */
function splitDrawers(n: number, rowH: number, keep: DrawerSpec[] = [], slideCm?: number): DrawerSpec[] {
  const count = Math.max(1, Math.round(n));
  const base = Math.floor(rowH / count);
  return Array.from({ length: count }, (_, i) => {
    const h = i === count - 1 ? rowH - base * (count - 1) : base;
    const prev = keep[i];
    return prev ? { ...prev, frontHeight: h } : mkDrawer(h, slideCm ? { slideDepthCm: slideCm } : undefined);
  });
}

function Seg({ options, value, onChange }: { options: { v: string; l: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex rounded-[4px] border border-slate-300 dark:border-white/[0.1] bg-slate-100 dark:bg-[#09111e] p-0.5 gap-0.5">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          className={`rounded-[3px] px-2 py-0.5 text-[11px] font-medium transition-colors ${value === o.v ? "bg-sky-600 dark:bg-sky-400 text-white dark:text-slate-950 font-semibold" : "text-ink-300 hover:text-ink-100"}`}
        >
          {o.l}
        </button>
      ))}
    </div>
  );
}

export function EditTab({
  cabinets,
  settings,
  selectedId,
  setSelectedId,
  updateCabinet,
  clipboard,
  setClipboard,
  onDuplicate,
  setLibrary,
  focusedZone,
  onSelectZone,
  onDropCatalogPreset,
  onOpenMethods,
  onSaveCabinetAsMethod,
  viewportSplit: controlledSplit,
  onViewportSplitChange,
  doorsOpen: controlledDoors,
  onToggleDoors,
  drawersOpen: controlledDrawers,
  onToggleDrawers,
  explodeAmount: controlledExplode,
  onExplodeChange,
  showDims: controlledDims,
  onToggleDims,
  inspectorCollapsed: controlledInspectorCollapsed,
  onToggleInspector,
  project,
  setProject,
  setCabinets,
  onAssignCabinetGroup,
  izzatLocked = false,
}: {
  cabinets: Cabinet[];
  settings: Settings;
  selectedId: string | null;
  setSelectedId: (id: string) => void;
  updateCabinet: (id: string, fn: (c: Cabinet) => Cabinet) => void;
  clipboard: { kind: "column"; col: ColumnSpec } | null;
  setClipboard: (v: { kind: "column"; col: ColumnSpec } | null) => void;
  onDuplicate?: (id: string) => void;
  /** rule C2 — "Save as template" writes the cabinet into the project library */
  setLibrary?: (fn: (l: LibraryItem[]) => LibraryItem[]) => void;
  focusedZone?: { cabinetId: string; boxIdx?: number; rowId?: string; colId?: string; panelKey?: string | null } | null;
  onSelectZone?: (zone: { cabinetId: string; boxIdx?: number; rowId?: string; colId?: string; panelKey?: string | null } | null) => void;
  onDropCatalogPreset?: (payload: CatalogDragPayload) => void;
  onOpenMethods?: () => void;
  onSaveCabinetAsMethod?: (cab: Cabinet) => void;
  viewportSplit?: "split" | "2d" | "3d";
  onViewportSplitChange?: (mode: "split" | "2d" | "3d") => void;
  doorsOpen?: boolean;
  onToggleDoors?: () => void;
  drawersOpen?: boolean;
  onToggleDrawers?: () => void;
  explodeAmount?: number;
  onExplodeChange?: (value: number) => void;
  showDims?: boolean;
  onToggleDims?: () => void;
  inspectorCollapsed?: boolean;
  onToggleInspector?: () => void;
  project?: ProjectInfo;
  setProject?: React.Dispatch<React.SetStateAction<ProjectInfo>>;
  setCabinets?: (fn: (c: Cabinet[]) => Cabinet[]) => void;
  onAssignCabinetGroup?: (cabId: string, groupId: string | null) => void;
  izzatLocked?: boolean;
}) {
  const cab = cabinets.find((c) => c.id === selectedId) ?? cabinets[0] ?? null;
  const cabId = cab?.id ?? null;
  const cabIsKitchen = cab?.isKitchen ?? false;
  const cabDepth = cab?.depth ?? 0;
  useEffect(() => {
    if (!cab || !cabIsKitchen) return;
    const slideDepthCm = slideDepthForCabinet(carcassDepth(cab, settings), true);
    if (!cab.rows.some((row) => hasDrawerSlideDepth(row.columns, slideDepthCm))) return;
    updateCabinet(cab.id, (current) => ({
      ...current,
      rows: current.rows.map((row) => ({ ...row, columns: updateDrawerSlides(row.columns, slideDepthCm) })),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cabId, cabIsKitchen, cabDepth, settings.mdfThk, settings.backThk, updateCabinet]);

  const viewer = useRef<CabinetViewer | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const [internalSplit, setInternalSplit] = useState<"split" | "2d" | "3d">("split");
  const viewportSplit = controlledSplit ?? internalSplit;
  const setViewportSplit = onViewportSplitChange ?? setInternalSplit;
  const [splitRatio, setSplitRatio] = useState(0.48);

  const [internalDoors, setInternalDoors] = useState(false);
  const doorsOpen = controlledDoors ?? internalDoors;
  const toggleDoors = onToggleDoors ?? (() => setInternalDoors((v) => !v));

  const [internalDrawers, setInternalDrawers] = useState(false);
  const drawersOpen = controlledDrawers ?? internalDrawers;
  const toggleDrawers = onToggleDrawers ?? (() => setInternalDrawers((v) => !v));

  const [internalExplode, setInternalExplode] = useState(0);
  const explodeAmount = controlledExplode ?? internalExplode;
  const setExplodeAmount = onExplodeChange ?? setInternalExplode;

  const [internalDims, setInternalDims] = useState(true);
  const showDims = controlledDims ?? internalDims;
  const toggleDims = onToggleDims ?? (() => setInternalDims((v) => !v));

  const [internalInspectorCollapsed, setInternalInspectorCollapsed] = useState(false);
  const inspectorCollapsed = controlledInspectorCollapsed ?? internalInspectorCollapsed;
  const toggleInspector = onToggleInspector ?? (() => setInternalInspectorCollapsed((v) => !v));

  const [selectionLocked, setSelectionLocked] = useState(false);
  const [constructionColorMode, setConstructionColorMode] = useState(settings.constructionColorMode ?? true);
  // Spatial arrow-key navigation strictly inside the currently active cabinet group
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const t = e.target as HTMLElement | null;
      if (t) {
        const tag = t.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t.isContentEditable) return;
      }
      const dir =
        e.key === "ArrowRight" ? "right" :
        e.key === "ArrowLeft" ? "left" :
        e.key === "ArrowUp" ? "up" :
        e.key === "ArrowDown" ? "down" : null;
      if (!dir || !cab) return;
      const activeRun = (project?.cabinetRuns ?? []).find((r) => r.cabinetIds.includes(cab.id));
      const solved = activeRun ? solveAssembly(activeRun, cabinets, settings) : null;
      const nextId = findSpatialNeighborCabinet(cabinets, cab.id, cab.groupId ?? null, dir, solved);
      if (nextId) {
        e.preventDefault();
        setSelectedId(nextId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cab, cabinets, project?.cabinetRuns, settings, setSelectedId]);
  const [layers, setLayers] = useState<Record<string, boolean>>({});
  const [inspectorTab, setInspectorTab] = useState<"box" | "divisions" | "covers" | "parts">("box");
  const [inspectorMode, setInspectorMode] = useState<"simple" | "pro">("simple");
  const [showAdvancedBox, setShowAdvancedBox] = useState(false);
  const [catalogDragOver, setCatalogDragOver] = useState(false);
  const { t: ti } = useI18n();
  const [templateOpen, setTemplateOpen] = useState(false);
  const [swapOpen, setSwapOpen] = useState(false);
  const [runAlignOpen, setRunAlignOpen] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [history, setHistory] = useState<{ past: Cabinet[]; future: Cabinet[] }>({ past: [], future: [] });
  const lastHistoryPushRef = useRef<{ cabId: string; ts: number }>({ cabId: "", ts: 0 });
  /** stacked-boxes view: which box's rows are shown / targeted by Add & Even ("all" = every box) */
  const [boxSel, setBoxSel] = useState<"all" | number>("all");
  const single = useMemo(() => (cab ? [cab] : []), [cab]);
  const issues = useMemo(() => (cab ? validateCabinet(cab, settings) : []), [cab, settings]);

  useEffect(() => {
    setHistory({ past: [], future: [] });
    lastHistoryPushRef.current = { cabId: cabId ?? "", ts: 0 };
  }, [cabId]);

  useEffect(() => {
    if (focusedZone && cab && focusedZone.cabinetId === cab.id && !focusedZone.panelKey && (focusedZone.rowId || focusedZone.colId)) {
      setInspectorTab("divisions");
      if (typeof focusedZone.boxIdx === "number" && stackOn(cab)) {
        setBoxSel(focusedZone.boxIdx);
      }
    }
  }, [focusedZone, cabId]);

  const startSplitDrag = (e: React.PointerEvent) => {
    e.preventDefault();
    const wrap = splitContainerRef.current;
    if (!wrap) return;
    const move = (ev: PointerEvent) => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width < 100) return;
      const ratio = Math.max(0.28, Math.min(0.72, (ev.clientX - rect.left) / rect.width));
      setSplitRatio(ratio);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const handle3DSelectZone = (zone: ThreeZoneSelection | null) => {
    if (!cab || !zone) {
      onSelectZone?.(null);
      return;
    }
    const next = {
      cabinetId: cab.id,
      boxIdx: zone.boxIdx,
      rowId: zone.rowId,
      colId: zone.colId,
      panelKey: zone.panelKey ?? null,
    };
    onSelectZone?.(next);
    if (!zone.panelKey && (zone.rowId || zone.colId)) {
      setInspectorTab("divisions");
    }
  };
  const cloneCabinet = (source: Cabinet): Cabinet => JSON.parse(JSON.stringify(source));
  const runCabinetUpdate = (mutator: (c: Cabinet) => Cabinet) => {
    if (!cab) return;
    const now = Date.now();
    const shouldCoalesce =
      lastHistoryPushRef.current.cabId === cab.id && now - lastHistoryPushRef.current.ts < 550;
    lastHistoryPushRef.current = { cabId: cab.id, ts: now };
    if (!shouldCoalesce) {
      const before = cloneCabinet(cab);
      setHistory((prev) => ({ past: [...prev.past.slice(-39), before], future: [] }));
    } else {
      setHistory((prev) => (prev.future.length > 0 ? { ...prev, future: [] } : prev));
    }
    updateCabinet(cab.id, mutator);
  };
  const undoCabinet = () => {
    if (!cab || history.past.length === 0) return;
    const previous = history.past[history.past.length - 1];
    setHistory((prev) => ({ past: prev.past.slice(0, -1), future: [cloneCabinet(cab), ...prev.future] }));
    updateCabinet(cab.id, () => cloneCabinet(previous));
  };
  const redoCabinet = () => {
    if (!cab || history.future.length === 0) return;
    const next = history.future[0];
    setHistory((prev) => ({ past: [...prev.past, cloneCabinet(cab)], future: prev.future.slice(1) }));
    updateCabinet(cab.id, () => cloneCabinet(next));
  };
  const applyPreset = (preset: "drawers2" | "drawers3" | "drawers4" | "doubleDoor" | "glassDoor" | "wardrobeRail" | "shelves" | "tall" | "split") => {
    runCabinetUpdate((c) => {
      const BH = boxHeight(c, settings);
      const cabS = resolveCabinetShelfSettings(c, settings);
      const baseColumn = mkColumn({ shelves: preset === "shelves" ? recommendedShelves(BH, cabS) : 0 });
      const finish = settings.mdfFinish ?? "white";
      if (preset === "drawers2" || preset === "drawers3" || preset === "drawers4") {
        const count = preset === "drawers2" ? 2 : preset === "drawers3" ? 3 : 4;
        const autoSlide = slideDepthForCabinet(carcassDepth(c, settings), true);
        const hs = proportionedKitchenDrawerHeights(BH, count);
        return {
          ...c,
          isKitchen: true,
          hasFronts: false,
          rows: [
            {
              id: uid(),
              h: BH,
              columns: [{ ...baseColumn, id: uid(), drawers: hs.map((fh) => mkDrawer(fh, { slideDepthCm: autoSlide, frontMdf: false })), shelves: 0 }],
            },
          ],
        };
      }
      if (preset === "doubleDoor" || preset === "glassDoor") {
        const doorType: DoorSpec["type"] = c.width >= 550 ? "double" : "single";
        const mat: DoorSpec["material"] = preset === "glassDoor" ? "glass" : "mdf";
        return {
          ...c,
          hasFronts: true,
          rows: [
            {
              id: uid(),
              h: BH,
              columns: [mkColumn({ shelves: Math.max(1, recommendedShelves(BH, cabS)), door: mkDoor(doorType, { material: mat, finish, mdfThk: settings.mdfThk }) })],
            },
          ],
        };
      }
      if (preset === "wardrobeRail") {
        return {
          ...c,
          isKitchen: false,
          hasFronts: true,
          rows: [
            {
              id: uid(),
              h: BH,
              columns: [mkColumn({ rail: "suits", railShelf: true, railShelfMode: "auto", door: mkDoor(c.width >= 550 ? "double" : "single", { material: "mdf", finish, mdfThk: settings.mdfThk }) })],
            },
          ],
        };
      }
      if (preset === "tall") {
        const lower = Math.round(BH * 0.62);
        return {
          ...c,
          rows: [
            { id: uid(), h: lower, columns: [mkColumn({ shelves: recommendedShelves(lower, cabS) })] },
            { id: uid(), h: BH - lower, columns: [mkColumn({ shelves: recommendedShelves(BH - lower, cabS) })] },
          ],
        };
      }
      if (preset === "split") {
        const top = Math.round(BH / 2);
        return {
          ...c,
          stack: [top, BH - top],
          rows: splitRowsAcrossBoxes(c.rows, [top, BH - top]),
        };
      }
      return {
        ...c,
        rows: [{ ...c.rows[0], id: uid(), h: BH, columns: [mkColumn({ shelves: recommendedShelves(BH, cabS) })] }],
      };
    });
    const labels: Record<typeof preset, string> = {
      drawers2: "2 Drawers",
      drawers3: "3 Drawers",
      drawers4: "4 Drawers",
      doubleDoor: "Double Door",
      glassDoor: "Glass Door",
      wardrobeRail: "Wardrobe Rail",
      shelves: "Shelves",
      tall: "Tall",
      split: "Split Box",
    };
    emitToast(`Applied "${labels[preset]}" layout to ${cab?.name ?? "cabinet"}.`, "ok");
  };
  const fixRowTotals = () => {
    setRows((rs) => {
      if (!stacked) {
        const n = rs.length || 1;
        const base = Math.floor(BH / n);
        return rs.map((r, i) => ({ ...r, h: i === n - 1 ? BH - base * (n - 1) : base }));
      }
      const targets = boxView === "all" ? heights.map((_, bi) => boxTargetOf(bi)) : [boxTargetOf(boxView)];
      const next = [...rs];
      targets.forEach((target, ti) => {
        const idx = next.map((r, i) => ((r.box ?? 0) === ti ? i : -1)).filter((i) => i >= 0);
        if (!idx.length) return;
        const base = Math.floor(target / idx.length);
        idx.forEach((i, ki) => {
          next[i] = { ...next[i], h: ki === idx.length - 1 ? target - base * (idx.length - 1) : base };
        });
      });
      return next;
    });
    emitToast(`Balanced section heights to match ${BH}mm box height.`, "ok");
  };
  const autoFitShelves = () => {
    const cabS = resolveCabinetShelfSettings(cab, settings);
    setRows((rs) => rs.map((r) => ({
      ...r,
      columns: r.columns.map((col) => ({
        ...col,
        shelves: Math.max(0, Math.round(recommendedShelves(Math.max(0, r.h - (col.drawers.length ? drawerBank(col, r.h, settings).h : 0)), cabS))),
      })),
    })));
    emitToast(`Auto-fitted shelves for ${cab?.name ?? "cabinet"}.`, "ok");
  };
  const lang = "en";

  if (!cab) return <div className="card p-10 anim-rise text-center text-ink-300">{t(lang, "noCabinets")}</div>;

  const BH = boxHeight(cab, settings);
  const rowSum = cab.rows.reduce((a, r) => a + r.h, 0);
  const parts = generateCabinetParts(cab, settings);

  /* ---- stacked boxes: per-box row targets ---- */
  const stacked = stackOn(cab);
  const heights = stackedHeights(cab);
  /** the height rows of box `bi` must fill: box height minus the toe kick (box 1 only) */
  const boxTargetOf = (bi: number) => Math.max(0, (heights[bi] ?? 0) - (bi === 0 ? kickH(cab, settings) : 0));
  const boxSumOf = (bi: number) => cab.rows.filter((r) => (r.box ?? 0) === bi).reduce((a, r) => a + r.h, 0);
  /** clamped view state — falls back to "all" if the selected box no longer exists */
  const boxView: "all" | number = boxSel !== "all" && (boxSel as number) >= Math.max(1, heights.length) ? "all" : boxSel;
  const appendBoxResult = stacked ? appendStackedBox(cab) : null;
  const addRowBox = stacked ? (boxView === "all" ? 0 : boxView as number) : 0;
  const addRowTarget = stacked ? boxTargetOf(addRowBox) : BH;
  const addRowUsed = stacked ? boxSumOf(addRowBox) : rowSum;
  const addRowRemaining = remainingSectionHeight(addRowTarget, [addRowUsed]);
  const addRowDisabled = addRowRemaining < 1;
  const evenBoxes = stacked ? (boxView === "all" ? heights.map((_, boxIndex) => boxIndex) : [boxView as number]) : [0];
  const canEvenSplit = evenBoxes.every((boxIndex) => {
    const count = cab.rows.filter((row) => !stacked || (row.box ?? 0) === boxIndex).length || 1;
    return (stacked ? boxTargetOf(boxIndex) : BH) >= count;
  });

  const setRows = (fn: (rows: RowSpec[]) => RowSpec[]) => updateCabinet(cab.id, (c) => ({ ...c, rows: fn(c.rows) }));
  const patchCovers = (fn: (cs: CoverPanel[]) => CoverPanel[]) => updateCabinet(cab.id, (c) => ({ ...c, covers: fn(c.covers ?? []) }));
  const patchCol = (rid: string, cid: string, patch: Partial<ColumnSpec>) =>
    setRows((rs) => rs.map((r) => (r.id === rid ? { ...r, columns: r.columns.map((c) => (c.id === cid ? { ...c, ...patch } : c)) } : r)));
  const patchDoor = (rid: string, cid: string, patch: Partial<DoorSpec>) =>
    setRows((rs) =>
      rs.map((r) => (r.id === rid ? { ...r, columns: r.columns.map((c) => (c.id === cid && c.door ? { ...c, door: { ...c.door, ...patch } } : c)) } : r)),
    );
  const patchDrawer = (rid: string, cid: string, did: string, patch: Partial<DrawerSpec>) =>
    setRows((rs) =>
      rs.map((r) =>
        r.id === rid
          ? { ...r, columns: r.columns.map((c) => (c.id === cid ? { ...c, drawers: c.drawers.map((d) => (d.id === did ? { ...d, ...patch } : d)) } : c)) }
          : r,
      ),
    );

  const errCount = issues.filter((v) => v.level === "err").length;
  const warnCount = issues.filter((v) => v.level === "warn").length;
  const activeRowId = focusedZone?.cabinetId === cab.id ? focusedZone.rowId : undefined;
  const activeColId = focusedZone?.cabinetId === cab.id ? focusedZone.colId : undefined;
  const activePanelKey = focusedZone?.cabinetId === cab.id ? (focusedZone.panelKey ?? null) : null;
  const activeMethod = resolveCabinetMethod(cab, settings);
  const availableMethods = settings.manufacturingMethods?.length ? settings.manufacturingMethods : defaultManufacturingMethods();
  const activeRowIndex = activeRowId ? cab.rows.findIndex((r) => r.id === activeRowId) : -1;
  const activeColIndex =
    activeRowIndex >= 0 && activeColId
      ? cab.rows[activeRowIndex].columns.findIndex((c) => c.id === activeColId)
      : -1;

  return (
    <div
      className={`flex-1 min-h-0 grid grid-cols-1 lg:overflow-hidden ${
        inspectorCollapsed
          ? "lg:grid-cols-1"
          : "lg:grid-cols-[minmax(0,1fr)_390px] xl:grid-cols-[minmax(0,1fr)_410px]"
      }`}
    >
      {/* CENTER: Synchronized Side-by-Side Split 2D + 3D CAD Viewport */}
      <div className="flex min-w-0 min-h-0 flex-col lg:overflow-hidden bg-ink-900 dark:bg-[#0b121e]">
        <div className="cad-pane-header flex-wrap gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-[12px] normal-case tracking-normal">
            <span className="font-display text-[14px] font-bold text-ink-100 truncate">{cab.name}</span>
            {(() => {
              const tInfo = getCabinetTypeInfo(cab.type);
              return (
                <span
                  title={getCabinetTypeTip(cab.type)}
                  className={`cab-type-chip-lg ${tInfo.badgeClass}`}
                >
                  {tInfo.label}
                </span>
              );
            })()}
            <span className="text-ink-500">·</span>
            <span className="font-mono tabular-nums text-ink-300">
              {cab.width} × {Math.round(boxHeight(cab, settings) * 10) / 10} × {Math.round(carcassDepth(cab, settings) * 10) / 10} mm
            </span>
            {kickH(cab, settings) > 0 && (
              <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
                + kick {Math.round(kickH(cab, settings) * 10) / 10} mm
              </span>
            )}
            {(appliedBackThickness(cab, settings) > 0 || appliedFrontThickness(cab, settings) > 0) && (
              <>
                <span className="text-ink-500 hidden sm:inline">·</span>
                <span className="font-mono tabular-nums text-ink-400 hidden sm:inline">
                  {appliedBackThickness(cab, settings) > 0 ? `+${Math.round(appliedBackThickness(cab, settings) * 10) / 10} back` : ""}
                  {appliedBackThickness(cab, settings) > 0 && appliedFrontThickness(cab, settings) > 0 ? " " : ""}
                  {appliedFrontThickness(cab, settings) > 0 ? `+${Math.round(appliedFrontThickness(cab, settings) * 10) / 10} front` : ""}
                  {` = ${Math.round(totalCabinetDepth(cab, settings) * 10) / 10} mm`}
                </span>
              </>
            )}
            <span className="text-ink-500">·</span>
            <span
              className={`font-semibold ${
                errCount > 0 ? "text-red-700 dark:text-red-300" : warnCount > 0 ? "text-orange-700 dark:text-orange-300" : "text-emerald-700 dark:text-emerald-300"
              }`}
              title={errCount > 0 ? "Open the Parts tab in the right inspector to see how to fix these." : warnCount > 0 ? "Open the Parts tab for helpful workshop suggestions." : "No geometry or hardware issues found."}
            >
              {errCount > 0 ? `${errCount} fix${errCount === 1 ? "" : "es"} needed` : warnCount > 0 ? `${warnCount} tip${warnCount === 1 ? "" : "s"}` : "Ready to build"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1 normal-case tracking-normal">
            <div className="inline-flex items-center rounded-[4px] border border-slate-300 dark:border-white/[0.1] bg-slate-100 dark:bg-[#09111e] p-0.5 text-[11px]">
              {([
                { id: "split", label: "2D + 3D" },
                { id: "2d", label: "2D" },
                { id: "3d", label: "3D" },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewportSplit(m.id)}
                  className={`inline-flex items-center gap-1 rounded-[3px] px-2 py-0.5 font-medium transition-colors ${
                    viewportSplit === m.id
                      ? "bg-sky-600 dark:bg-sky-400 text-white dark:text-slate-950 font-semibold"
                      : "text-ink-300 hover:text-ink-100"
                  }`}
                >
                  {m.id === "split" && <SplitSquareHorizontal size={11} />}
                  {m.label}
                </button>
              ))}
            </div>

            <Btn size="sm" variant="ghost" disabled={history.past.length === 0} onClick={undoCabinet} title="Undo last edit">
              <Undo2 size={12} /> Undo
            </Btn>
            <Btn size="sm" variant="ghost" disabled={history.future.length === 0} onClick={redoCabinet} title="Redo edit">
              <Redo2 size={12} /> Redo
            </Btn>
            {onDuplicate && (
              <Btn
                size="sm"
                title={`Duplicate — next unit number (${nextCopyName(cab.name, cabinets.map((c) => c.name))})`}
                onClick={() => onDuplicate(cab.id)}
              >
                <Copy size={12} /> Duplicate
              </Btn>
            )}
            {setLibrary && (
              <Btn
                size="sm"
                title="Save this cabinet as a reusable template"
                onClick={() => { setTemplateName(`${cab.name} template`); setTemplateOpen(true); }}
              >
                <Library size={12} /> Template
              </Btn>
            )}
            {inspectorCollapsed && (
              <Btn size="sm" variant="primary" onClick={toggleInspector} title="Show Properties Inspector">
                Properties
              </Btn>
            )}
          </div>
        </div>

        {setLibrary && templateOpen && (
          <form
            className="flex flex-wrap items-center gap-2 border-b border-sky-500/25 dark:border-sky-400/20 bg-sky-50/70 dark:bg-sky-400/[0.05] px-3 py-1.5"
            onSubmit={(event) => {
              event.preventDefault();
              const name = templateName.trim();
              if (!name) return;
              setLibrary((items) => [...items, { id: uid(), name, cabinet: duplicateCabinet(cab, cab.name) }]);
              setTemplateOpen(false);
              setTemplateName("");
            }}
          >
            <input
              autoFocus
              className="inp min-w-[180px] flex-1 !py-1 text-[12px]"
              aria-label="Template name"
              maxLength={80}
              value={templateName}
              onChange={(event) => setTemplateName(event.target.value)}
            />
            <Btn type="submit" size="sm" variant="ok" disabled={!templateName.trim()}>
              <Check size={12} /> Save template
            </Btn>
            <button
              type="button"
              className="rounded-[4px] px-2.5 py-1 text-[11.5px] text-ink-400 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.05] hover:text-ink-100"
              onClick={() => { setTemplateOpen(false); setTemplateName(""); }}
            >
              Cancel
            </button>
          </form>
        )}

        <div
          ref={splitContainerRef}
          className="relative flex flex-1 min-h-0 flex-col lg:flex-row lg:overflow-hidden bg-[#eef2f7] dark:bg-[#070b12]"
          onDragOver={(e) => {
            if (!onDropCatalogPreset || !e.dataTransfer.types.includes(CATALOG_DRAG_MIME)) return;
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = "copy";
            if (!catalogDragOver) setCatalogDragOver(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setCatalogDragOver(false);
            }
          }}
          onDrop={(e) => {
            if (!onDropCatalogPreset) return;
            const raw = e.dataTransfer.getData(CATALOG_DRAG_MIME);
            if (!raw) return;
            e.preventDefault();
            e.stopPropagation();
            setCatalogDragOver(false);
            try {
              const payload = JSON.parse(raw) as CatalogDragPayload;
              if (payload?.presetId && findCatalogPreset(payload.presetId)) {
                onDropCatalogPreset(payload);
              }
            } catch {}
          }}
        >
          {catalogDragOver && (
            <div className="pointer-events-none absolute inset-3 z-30 flex items-center justify-center rounded-[5px] border-2 border-dashed border-sky-500 dark:border-sky-400 bg-sky-500/10">
              <span className="rounded-[4px] border border-sky-500/40 dark:border-sky-400/40 bg-white dark:bg-[#0c1523] px-3.5 py-2 text-[12px] font-semibold text-sky-800 dark:text-sky-200 shadow-lg">
                Drop preset to create & inspect in 3D
              </span>
            </div>
          )}

          {/* LEFT SPLIT: Interactive 2D Elevation & Section */}
          {viewportSplit !== "3d" && (
            <div
              className={`min-w-0 h-[300px] sm:h-[360px] lg:h-auto lg:min-h-0 lg:flex-1 overflow-hidden border-b lg:border-b-0 border-slate-200 dark:border-white/[0.08] ${
                viewportSplit === "split" ? "lg:[flex-basis:var(--split-w)] lg:grow-0 lg:shrink-0" : ""
              }`}
              style={viewportSplit === "split" ? ({ "--split-w": `${Math.round(splitRatio * 100)}%` } as React.CSSProperties) : undefined}
            >
              <CadSplit2DCanvas
                cabinet={cab}
                settings={settings}
                selectedRowId={activeRowId}
                selectedColId={activeColId}
                selectedPanelKey={activePanelKey}
                onSelectZone={(z) =>
                  onSelectZone?.({ cabinetId: cab.id, boxIdx: z.boxIdx, rowId: z.rowId, colId: z.colId, panelKey: null })
                }
                onSelectPanel={(panelKey, z) =>
                  onSelectZone?.(
                    panelKey
                      ? { cabinetId: cab.id, boxIdx: z?.boxIdx, rowId: z?.rowId, colId: z?.colId, panelKey }
                      : { cabinetId: cab.id, boxIdx: z?.boxIdx, rowId: z?.rowId, colId: z?.colId, panelKey: null },
                  )
                }
                onUpdateCabinet={(mutator) => runCabinetUpdate(mutator)}
              />
            </div>
          )}

          {/* Draggable Vertical Splitter Handle in Split Mode */}
          {viewportSplit === "split" && (
            <div
              role="separator"
              aria-orientation="vertical"
              title="Drag to resize 2D / 3D split"
              onPointerDown={startSplitDrag}
              className="hidden lg:flex w-1 shrink-0 cursor-col-resize items-center justify-center bg-slate-200 dark:bg-white/[0.08] hover:bg-sky-500 dark:hover:bg-sky-400 transition-colors"
            />
          )}

          {/* RIGHT SPLIT: Docked 3D Toolstrip + Synchronized 3D Viewport */}
          {viewportSplit !== "2d" && (
            <div className="flex min-w-0 h-[320px] sm:h-[380px] lg:h-auto lg:flex-1 lg:min-h-0 flex-col overflow-hidden bg-[#eef2f7] dark:bg-[#070b12]">
              <ViewportDock
                docked
                onPreset={(preset) => viewer.current?.setView(preset)}
                doorsOpen={doorsOpen}
                onToggleDoors={toggleDoors}
                drawersOpen={drawersOpen}
                onToggleDrawers={toggleDrawers}
                explodeAmount={explodeAmount}
                onExplodeChange={setExplodeAmount}
                showDims={showDims}
                onToggleDims={toggleDims}
                layers={layers}
                onLayerChange={(k, v) => {
                  setLayers((s) => ({ ...s, [k]: v }));
                  viewer.current?.setLayer(k, v);
                }}
                selectionLocked={selectionLocked}
                onToggleSelectionLock={() => setSelectionLocked((v) => !v)}
                compact
              />

              <div className="relative min-w-0 flex-1 min-h-0">
                {(activeRowIndex >= 0 || activePanelKey) && (
                  <div className="absolute left-2.5 top-2.5 z-20 flex items-center gap-2 rounded-[4px] border border-sky-500/40 dark:border-sky-400/30 bg-white/95 dark:bg-[#0c1523]/95 px-2 py-0.5 text-[11px] text-sky-800 dark:text-sky-200 shadow-sm">
                    <span className="font-mono tabular-nums">
                      {activePanelKey
                        ? `Panel: ${activePanelKey}`
                        : `Zone: R${activeRowIndex + 1}${activeColIndex >= 0 ? ` · C${activeColIndex + 1}` : ""}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectZone?.(null)}
                      className="text-ink-400 hover:text-ink-100"
                    >
                      Clear
                    </button>
                  </div>
                )}

                <div className="absolute right-2.5 top-2.5 z-20 flex items-center gap-1.5 flex-wrap justify-end">
                  <button
                    type="button"
                    onClick={() => setConstructionColorMode((v) => !v)}
                    title="Highlight overpass panels in Amber and inner/underpass panels in Slate (visualization only)"
                    className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-1 text-[10.5px] font-semibold whitespace-nowrap shadow-sm transition-colors ${
                      constructionColorMode
                        ? "border-amber-600 bg-amber-500/95 text-slate-950"
                        : "border-slate-300 dark:border-white/[0.14] bg-white/95 dark:bg-[#0c1523]/95 text-ink-200 hover:border-amber-500"
                    }`}
                  >
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-[2px] border border-amber-800"
                      style={{ backgroundColor: CONSTRUCTION_COLORS.overpass }}
                    />
                    Construction Colors
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        const hasMdf = cabinetHasMdfDoors(cab);
                        const captures = viewer.current?.captureStudioSixViews({
                          includeNoDoorsFront: hasMdf,
                          constructionColorMode,
                          scale: 1.55,
                        });
                        const grpName = project?.cabinetGroups?.find((g) => g.id === cab.groupId)?.name;
                        const html = buildCabinetStudioReportHtml(cab, {
                          project: project ?? { name: "Cabinet Project", type: "kitchen", customerId: null, status: "draft", notes: "" },
                          settings,
                          captures,
                          constructionColorMode,
                          groupName: grpName || cab.name,
                        });
                        printCabinetStudioPdf(html);
                        emitToast("Opened 6+ page Cabinet Studio PDF report.", "ok");
                      } catch {
                        emitToast("Could not generate PDF report.", "warn");
                      }
                    }}
                    title="Generate complete 6+ page Cabinet Studio PDF report (Overview, Elevations, Internal, Exploded, Cut List, Construction Details)"
                    className="inline-flex items-center gap-1 rounded-[4px] border border-sky-600 bg-sky-600 px-2 py-1 text-[10.5px] font-semibold text-white whitespace-nowrap shadow-sm hover:bg-sky-500"
                  >
                    <Printer size={11} /> PDF Report
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        const hasMdf = cabinetHasMdfDoors(cab);
                        const captures = viewer.current?.captureStudioSixViews({
                          includeNoDoorsFront: hasMdf,
                          constructionColorMode,
                          scale: 1.55,
                        });
                        const grpName = project?.cabinetGroups?.find((g) => g.id === cab.groupId)?.name;
                        const html = buildCabinetStudioReportHtml(cab, {
                          project: project ?? { name: "Cabinet Project", type: "kitchen", customerId: null, status: "draft", notes: "" },
                          settings,
                          captures,
                          constructionColorMode,
                          groupName: grpName || cab.name,
                        });
                        const file = downloadCabinetStudioHtml(html, grpName || cab.name);
                        emitToast(`Downloaded ${file}.`, "ok");
                      } catch {
                        emitToast("Could not export HTML report.", "warn");
                      }
                    }}
                    title="Download standalone HTML Cabinet Studio report"
                    className="inline-flex items-center gap-1 rounded-[4px] border border-slate-300 dark:border-white/[0.14] bg-white/95 dark:bg-[#0c1523]/95 px-2 py-1 text-[10.5px] font-semibold text-ink-200 whitespace-nowrap shadow-sm hover:border-sky-500"
                  >
                    <FileCode2 size={11} /> HTML
                  </button>
                </div>

                {constructionColorMode && (() => {
                  const cr = resolveCabinetConstructionRoles(cab, settings);
                  return (
                    <div className="absolute bottom-2.5 left-2.5 z-20 rounded-[5px] border border-amber-500/40 bg-white/95 dark:bg-[#0c1523]/95 px-2.5 py-1.5 text-[10px] shadow-md space-y-0.5 max-w-[270px]">
                      <div className="font-semibold text-amber-800 dark:text-amber-200">{cr.shortLabel}</div>
                      <div className="flex items-center gap-1.5 text-ink-200">
                        <span className="inline-block h-2 w-2 rounded-[2px]" style={{ backgroundColor: CONSTRUCTION_COLORS.overpass }} />
                        <span>Amber: {cr.overpassLabel}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-ink-300">
                        <span className="inline-block h-2 w-2 rounded-[2px]" style={{ backgroundColor: CONSTRUCTION_COLORS.inner }} />
                        <span>Slate: {cr.innerLabel}</span>
                      </div>
                    </div>
                  );
                })()}

                <ThreeCanvas
                  cabinets={single}
                  settings={settings}
                  quality="default"
                  showDims={showDims}
                  doorsOpen={doorsOpen}
                  drawersOpen={drawersOpen}
                  explodeAmount={explodeAmount}
                  constructionColorMode={constructionColorMode}
                  selectedCabinetId={cab.id}
                  selectedPanelKey={activePanelKey}
                  selectionLocked={selectionLocked}
                  onSelectZone={handle3DSelectZone}
                  onReady={(v) => (viewer.current = v)}
                  className="h-full w-full"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: Polyboard Docked Parametric Properties Inspector */}
      {!inspectorCollapsed && (
      <div className="flex min-w-0 min-h-0 flex-col lg:overflow-hidden border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-white/[0.08] bg-ink-900 dark:bg-[#0b121e]">
        <div className="flex items-center justify-between gap-1.5 border-b border-slate-200 dark:border-white/[0.08] bg-slate-100/90 dark:bg-[#09111e] px-2 py-1">
          <div className="flex items-center gap-0.5 flex-1 min-w-0 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
            {([
              { id: "box", label: "Box & Dims" },
              { id: "divisions", label: "Divisions" },
              { id: "covers", label: "Covers & Boxes" },
              { id: "parts", label: issues.length > 0 ? `Parts (${issues.length})` : "Parts & Checks" },
            ] as const).map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => {
                  if (activePanelKey) {
                    onSelectZone?.({ cabinetId: cab.id, boxIdx: focusedZone?.boxIdx, rowId: activeRowId, colId: activeColId, panelKey: null });
                  }
                  setInspectorTab(tabItem.id);
                }}
                className={`cad-toolbtn ${
                  !activePanelKey && inspectorTab === tabItem.id ? "active" : ""
                }`}
              >
                <span>{tabItem.label}</span>
                {tabItem.id === "parts" && errCount > 0 && (
                  <span className="h-1.5 w-1.5 rounded-[1px] bg-red-500 dark:bg-red-400" />
                )}
                {tabItem.id === "parts" && errCount === 0 && warnCount > 0 && (
                  <span className="h-1.5 w-1.5 rounded-[1px] bg-orange-500 dark:bg-orange-400" />
                )}
              </button>
            ))}
          </div>

          <div
            className="inline-flex shrink-0 items-center rounded-[4px] border border-slate-300 dark:border-white/[0.1] bg-slate-100 dark:bg-[#0b121e] p-0.5 text-[10.5px]"
            title="Switch between clean everyday carpentry controls and full CNC machining overrides"
          >
            <button
              type="button"
              onClick={() => setInspectorMode("simple")}
              className={`rounded-[3px] px-1.5 py-0.5 font-medium transition-colors ${
                inspectorMode === "simple" ? "bg-sky-600 dark:bg-sky-400 text-white dark:text-slate-950 font-semibold" : "text-ink-300 hover:text-ink-100"
              }`}
            >
              Simple
            </button>
            <button
              type="button"
              onClick={() => setInspectorMode("pro")}
              className={`rounded-[3px] px-1.5 py-0.5 font-medium transition-colors ${
                inspectorMode === "pro" ? "bg-sky-600 dark:bg-sky-400 text-white dark:text-slate-950 font-semibold" : "text-ink-300 hover:text-ink-100"
              }`}
            >
              Pro CNC
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 lg:overflow-y-auto overscroll-contain p-2.5 space-y-2.5">
          {activePanelKey ? (
            <PanelInspector
              cabinet={cab}
              settings={settings}
              panelKey={activePanelKey}
              onUpdateCabinet={(mutator) => runCabinetUpdate(mutator)}
              onClearPanel={() =>
                onSelectZone?.(
                  activeRowId || activeColId
                    ? { cabinetId: cab.id, boxIdx: focusedZone?.boxIdx, rowId: activeRowId, colId: activeColId, panelKey: null }
                    : null,
                )
              }
              onOpenMethods={onOpenMethods}
            />
          ) : (
            <>
              {inspectorTab === "box" && (
                <>
                  {viewportSplit === "3d" && (
                    <CabinetFaceSchematic
                      cabinet={cab}
                      settings={settings}
                      selectedRowId={activeRowId}
                      selectedColId={activeColId}
                      onSelectZone={(z) => {
                        onSelectZone?.(z);
                        setInspectorTab("divisions");
                      }}
                      compact
                    />
                  )}

                  {swapOpen && (
                    <CabinetSwapper
                      cabinet={cab}
                      settings={settings}
                      onClose={() => setSwapOpen(false)}
                      onSwap={(next) => {
                        runCabinetUpdate(() => next);
                        setSwapOpen(false);
                        emitToast(ti("swap.done"), "ok");
                      }}
                    />
                  )}

                  <PropSection
                    title="Unit & Method"
                    icon={<Wrench size={11} className="text-sky-600 dark:text-sky-400" />}
                    right={
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSwapOpen((v) => !v)}
                          className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-sky-700 hover:text-sky-800 dark:text-sky-300 dark:hover:text-sky-200 whitespace-nowrap shrink-0"
                          title={ti("swap.subtitle")}
                        >
                          <RefreshCw size={10} />
                          <span>{ti("action.swapConfig")}</span>
                        </button>
                        {onSaveCabinetAsMethod && (
                          <button
                            type="button"
                            onClick={() => onSaveCabinetAsMethod(cab)}
                            className="text-[10.5px] font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-300 dark:hover:text-emerald-200"
                            title="Capture this cabinet's construction & board/boring specs as a reusable Method"
                          >
                            + Save Method
                          </button>
                        )}
                        {onOpenMethods && (
                          <button
                            type="button"
                            onClick={onOpenMethods}
                            className="text-[10.5px] font-semibold text-sky-700 hover:text-sky-800 dark:text-sky-300 dark:hover:text-sky-200"
                          >
                            Rules…
                          </button>
                        )}
                      </div>
                    }
                  >
                    {(() => {
                      const groups = project?.cabinetGroups ?? [];
                      const cabIdx = cabinets.findIndex((c) => c.id === cab.id);
                      const hasPrev = cabIdx > 0;
                      const hasNext = cabIdx >= 0 && cabIdx < cabinets.length - 1;
                      const handleGroupChange = (nextGroupId: string | null) => {
                        if (onAssignCabinetGroup) {
                          onAssignCabinetGroup(cab.id, nextGroupId);
                        } else if (setCabinets) {
                          setCabinets((curr) => assignCabinetsToGroupWithNames(curr, [cab.id], nextGroupId, groups));
                        } else {
                          runCabinetUpdate((c) => ({ ...c, groupId: nextGroupId }));
                        }
                      };
                      return (
                        <>
                          <PropRow label="Group">
                            <select
                              aria-label="Cabinet group"
                              className="inp !py-1.5 text-[12.5px] w-full min-w-0"
                              value={cab.groupId ?? ""}
                              onChange={(e) => handleGroupChange(e.target.value || null)}
                            >
                              <option value="">Ungrouped</option>
                              {groups.map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.name}
                                </option>
                              ))}
                            </select>
                          </PropRow>
                          <PropRow label="Active cabinet">
                            <div className="flex items-center gap-1 min-w-0">
                              <button
                                type="button"
                                aria-label="Previous cabinet"
                                title={hasPrev ? `Previous cabinet (${cabIdx}/${cabinets.length})` : "First cabinet"}
                                disabled={!hasPrev}
                                onClick={() => {
                                  if (hasPrev) setSelectedId(cabinets[cabIdx - 1].id);
                                }}
                                className="btn-icon !h-[30px] !w-[26px] shrink-0 rounded-[4px] border border-slate-300 dark:border-white/[0.14] bg-white/80 dark:bg-[#09111e] text-ink-200 hover:border-sky-500 hover:text-sky-700 dark:hover:text-sky-300 disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center"
                              >
                                <ChevronLeft size={14} />
                              </button>
                              <select
                                aria-label="Active cabinet"
                                className="inp !py-1.5 text-[12.5px] flex-1 min-w-0"
                                value={cab.id}
                                onChange={(e) => setSelectedId(e.target.value)}
                              >
                                {cabinets.map((c) => {
                                  const ck = Math.round(kickH(c, settings) * 10) / 10;
                                  const bh = Math.round(boxHeight(c, settings) * 10) / 10;
                                  return (
                                    <option key={c.id} value={c.id}>
                                      {c.name} [{getCabinetTypeInfo(c.type).label}] — {c.width}×{bh}×{c.depth}{ck > 0 ? ` + kick ${ck}` : ""}
                                    </option>
                                  );
                                })}
                              </select>
                              <button
                                type="button"
                                aria-label="Next cabinet"
                                title={hasNext ? `Next cabinet (${cabIdx + 2}/${cabinets.length})` : "Last cabinet"}
                                disabled={!hasNext}
                                onClick={() => {
                                  if (hasNext) setSelectedId(cabinets[cabIdx + 1].id);
                                }}
                                className="btn-icon !h-[30px] !w-[26px] shrink-0 rounded-[4px] border border-slate-300 dark:border-white/[0.14] bg-white/80 dark:bg-[#09111e] text-ink-200 hover:border-sky-500 hover:text-sky-700 dark:hover:text-sky-300 disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center"
                              >
                                <ChevronRight size={14} />
                              </button>
                            </div>
                          </PropRow>
                        </>
                      );
                    })()}
                    <PropRow label="Cabinet type">
                      <div className="flex items-center justify-between gap-2 py-0.5">
                        <span className={`cab-type-chip ${getCabinetTypeInfo(cab.type).badgeClass}`}>
                          {getCabinetTypeInfo(cab.type).label}
                        </span>
                        <InfoTip text={getCabinetTypeTip(cab.type)} />
                      </div>
                    </PropRow>
                    <PropRow label="Cabinet name">
                      <input className="inp !py-1.5 text-[12.5px]" value={cab.name} onChange={(e) => runCabinetUpdate((c) => ({ ...c, name: e.target.value }))} />
                    </PropRow>
                    <PropRow label="Method">
                      <select
                        className="inp !py-1.5 text-[12.5px]"
                        disabled={izzatLocked}
                        title={izzatLocked ? "Locked to Izzat's standard (W−33 boxes / H−33 polygon corners)" : undefined}
                        value={izzatLocked ? (activeMethod.id ?? "") : (cab.methodId ?? "")}
                        onChange={(e) => {
                          if (izzatLocked) return;
                          runCabinetUpdate((c) => ({ ...c, methodId: e.target.value || undefined }));
                        }}
                      >
                        <option value="">Default ({activeMethod.name})</option>
                        {availableMethods.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} — {m.structure.topPriority}/{m.structure.bottomPriority} · {m.structure.backMode}
                          </option>
                        ))}
                      </select>
                    </PropRow>
                  </PropSection>

                  <PropSection
                    title="Dimensions"
                    right={
                      <span className={`cab-type-chip ${getCabinetTypeInfo(cab.type).badgeClass}`}>
                        {getCabinetTypeInfo(cab.type).label}
                      </span>
                    }
                  >
                    {isCorner(cab.type) && (
                      <div className="border-b border-slate-200/70 pb-2.5 mb-2 dark:border-white/[0.06]">
                        <CornerControlsPanel
                          cab={cab}
                          kickH={kickH(cab, settings)}
                          bodyThk={settings.bodyThk}
                          backThk={settings.backThk}
                          sheetW={settings.sheetW}
                          sheetH={settings.sheetH}
                          izzatCornerH33Locked={izzatLocked}
                          onUpdateCabinet={runCabinetUpdate}
                        />
                      </div>
                    )}
                    {!isCorner(cab.type) && (
                      <PropRow label={t(lang, "width") + " (mm)"}>
                        <Num className="!py-1 !text-[11.5px]" min={40} value={cab.width} onChange={(v) => runCabinetUpdate((c) => ({ ...c, width: Math.max(40, Math.round(v)) }))} />
                      </PropRow>
                    )}
                    <PropRow label="Box height (mm)">
                      <Num
                        className="!py-1 !text-[11.5px]"
                        min={80}
                        value={boxHeight(cab, settings)}
                        onChange={(v) =>
                          runCabinetUpdate((c) => {
                            const nextBH = Math.max(80, Math.round(v));
                            const curKick = kickH(c, settings);
                            const nextH = nextBH + curKick;
                            if (stackOn(c) && c.stack) {
                              const oldBH = Math.max(1, boxHeight(c, settings));
                              const ratio = nextBH / oldBH;
                              const boxCarc = c.stack.map((h, bi) => Math.max(40, Math.round((h - (bi === 0 ? curKick : 0)) * ratio)));
                              const sumCarc = boxCarc.reduce((a, x) => a + x, 0);
                              boxCarc[boxCarc.length - 1] = Math.max(40, boxCarc[boxCarc.length - 1] + (nextBH - sumCarc));
                              const nextStack = boxCarc.map((h, bi) => (bi === 0 ? h + curKick : h));
                              return {
                                ...c,
                                height: nextH,
                                stack: nextStack,
                                rows: splitRowsAcrossBoxes(c.rows, boxCarc),
                              };
                            }
                            return {
                              ...c,
                              height: nextH,
                              rows: resizeRowsToTarget(c.rows, nextBH),
                            };
                          })
                        }
                      />
                    </PropRow>
                    <PropRow label="Toe kick (mm)">
                      <div className="flex items-center gap-1.5">
                        <Num
                          className="!py-1 !text-[12px] flex-1"
                          min={0}
                          allowEmptyZero
                          placeholder="0"
                          disabled={!TYPE_META[cab.type].kick}
                          value={kickH(cab, settings)}
                          onChange={(v) =>
                            runCabinetUpdate((c) => {
                              const effKick = TYPE_META[c.type].kick ? Math.max(0, Math.round(v * 10) / 10) : 0;
                              const curBH = boxHeight(c, settings);
                              const oldKick = kickH(c, settings);
                              const nextH = curBH + effKick;
                              const nextStack =
                                stackOn(c) && c.stack
                                  ? c.stack.map((bh, bi) => (bi === 0 ? Math.max(40, bh + (effKick - oldKick)) : bh))
                                  : c.stack;
                              return {
                                ...c,
                                kickHeight: effKick,
                                hasToeKick: effKick > 0,
                                height: nextH,
                                stack: nextStack,
                              };
                            })
                          }
                        />
                        <InfoTip text={WORKSHOP_TIPS.toeKick} />
                      </div>
                    </PropRow>
                    {!isCorner(cab.type) && (
                      <PropRow label={t(lang, "depth") + " (mm)"}>
                        <Num className="!py-1 !text-[11.5px]" min={40} value={cab.depth} onChange={(v) => runCabinetUpdate((c) => {
                          const depth = Math.max(40, Math.round(v));
                          const updated = { ...c, depth };
                          if (!c.isKitchen) return updated;
                          const nextAutoSlide = slideDepthForCabinet(carcassDepth(updated, settings), true);
                          return {
                            ...updated,
                            rows: updated.rows.map((row) => ({ ...row, columns: updateDrawerSlides(row.columns, nextAutoSlide) })),
                          };
                        })} />
                      </PropRow>
                    )}
                    <PropRow label={t(lang, "qty")}>
                      <Num className="!py-1 !text-[11.5px]" value={cab.qty} onChange={(v) => runCabinetUpdate((c) => ({ ...c, qty: Math.max(1, Math.round(v)) }))} />
                    </PropRow>
                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/70 dark:border-white/[0.06] bg-slate-50/70 dark:bg-[#09111e]/70 px-2.5 py-1.5 text-[11px] font-mono tabular-nums text-ink-300">
                      <span>Total H {Math.round(cab.height)}mm</span>
                      <span className="text-ink-500">·</span>
                      <span>Box {Math.round(BH)}mm</span>
                      <span className="text-ink-500">·</span>
                      <span className={Math.abs(rowSum - BH) < 1 ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"}>Rows Σ {Math.round(rowSum)}mm</span>
                      <span className="text-ink-500">·</span>
                      <span className="text-sky-700 dark:text-sky-300">{parts.reduce((a, p) => a + p.qty, 0)} parts</span>
                    </div>
                  </PropSection>

                  <PropSection title="Construction & Material">
                    <PropRow label="Box Type">
                      {(() => {
                        const resolvedMethod = resolveCabinetMethod(cab, settings);
                        const isSink = cab.boxType === "sink";
                        const isBottomKitchen =
                          !isSink &&
                          resolvedMethod.structure.topPriority === "overpass" &&
                          resolvedMethod.structure.bottomPriority === "overpass";
                        const isTopKitchen =
                          !isSink &&
                          resolvedMethod.structure.topPriority === "underpass" &&
                          resolvedMethod.structure.bottomPriority === "underpass";
                        const setBoxType = (mode: "bottom" | "top" | "sink") => {
                          updateCabinet(cab.id, (c) => {
                            const isIzzatBase = (c.methodId ?? settings.activeMethodId) === IZZAT_METHOD_ID;
                            return {
                              ...c,
                              boxType: mode,
                              topRailDepth: mode === "sink" ? (c.topRailDepth ?? DEFAULT_SINK_RAIL_DEPTH_MM) : c.topRailDepth,
                              structureOverride: {
                                ...(c.structureOverride ?? {}),
                                topPriority: mode === "bottom" ? "overpass" : "underpass",
                                bottomPriority:
                                  mode === "top" || (mode === "sink" && isIzzatBase) ? "underpass" : "overpass",
                              },
                            };
                          });
                        };
                        return (
                          <div className="space-y-1.5">
                            <div className="grid grid-cols-3 gap-1">
                              <button
                                type="button"
                                disabled={izzatLocked}
                                onClick={() => {
                                  if (izzatLocked) return;
                                  setBoxType("bottom");
                                }}
                                title={
                                  izzatLocked
                                    ? "Izzat always uses W−33 for standard cabinets (H−33 is for polygon corners only)."
                                    : "Bottom Kitchen: Top & Bottom full width (W), Sides H − 33mm. Side-panel hole Y includes −16.5mm bottom-panel offset automatically."
                                }
                                className={`rounded-[4px] border px-1 py-1 text-[10px] font-medium transition-colors ${
                                  izzatLocked
                                    ? "cursor-not-allowed border-slate-200 dark:border-white/[0.06] bg-slate-100/60 dark:bg-white/[0.02] text-slate-400 dark:text-slate-600"
                                    : isBottomKitchen
                                      ? "border-sky-500/60 bg-sky-50 text-sky-800 dark:border-sky-400/50 dark:bg-sky-400/15 dark:text-sky-200"
                                      : "border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0b121e] text-ink-400 hover:text-ink-200"
                                }`}
                              >
                                Bottom
                                <span className="block font-mono text-[8.5px] opacity-75">H−33 · Y−16.5</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setBoxType("top")}
                                title="Top Kitchen: Sides full height (H), Top & Bottom W − 33mm. Side-panel hole Y uses 0mm offset."
                                className={`rounded-[4px] border px-1 py-1 text-[10px] font-medium transition-colors ${
                                  isTopKitchen
                                    ? "border-sky-500/60 bg-sky-50 text-sky-800 dark:border-sky-400/50 dark:bg-sky-400/15 dark:text-sky-200"
                                    : "border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0b121e] text-ink-400 hover:text-ink-200"
                                }`}
                              >
                                Top
                                <span className="block font-mono text-[8.5px] opacity-75">W−33 · Y−0</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setBoxType("sink")}
                                title={
                                  (cab.methodId ?? settings.activeMethodId) === IZZAT_METHOD_ID
                                    ? "Izzat Kitchen Sink: Sides full height (H), Bottom W − 33mm, Top = 3 parts of (W − 33) × 80mm (front flat, front vertical apron, rear flat)."
                                    : "Kitchen Sink: Bottom full width (W), Sides H − 16.5mm, Top = 3 parts of (W − 33) × 80mm (front flat, front vertical apron, rear flat)."
                                }
                                className={`rounded-[4px] border px-1 py-1 text-[10px] font-medium transition-colors ${
                                  isSink
                                    ? "border-amber-500/60 bg-amber-50 text-amber-800 dark:border-amber-400/50 dark:bg-amber-400/15 dark:text-amber-200"
                                    : "border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0b121e] text-ink-400 hover:text-ink-200"
                                }`}
                              >
                                Sink
                                <span className="block font-mono text-[8.5px] opacity-75">3×80 Top</span>
                              </button>
                            </div>
                            {izzatLocked && (
                              <div className="text-[9.5px] text-sky-700 dark:text-sky-300">
                                Izzat uses W−33 for cabinets (H−33 for polygon corners).
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </PropRow>
                    <PropRow label="Top Panel">
                      {cab.boxType === "sink" ? (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono text-amber-700 dark:text-amber-300 shrink-0">3× Sink rails</span>
                          <Num
                            className="!py-0.5 !text-[11px]"
                            min={40}
                            value={resolvedTopRailDepth(cab)}
                            onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, topRailDepth: Math.max(40, Math.round(v)) }))}
                          />
                          <span className="text-[10px] text-ink-400">mm</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateCabinet(cab.id, (c) => ({ ...c, topPanelMode: "full" }))}
                            className={`rounded-[4px] border px-2 py-0.5 text-[10.5px] font-medium ${
                              cab.topPanelMode !== "rails"
                                ? "border-sky-500/60 bg-sky-50 text-sky-800 dark:border-sky-400/50 dark:bg-sky-400/15 dark:text-sky-200"
                                : "border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0b121e] text-ink-400"
                            }`}
                          >
                            Full
                          </button>
                          <button
                            type="button"
                            onClick={() => updateCabinet(cab.id, (c) => ({ ...c, topPanelMode: "rails", topRailDepth: c.topRailDepth ?? DEFAULT_STRETCHER_RAIL_DEPTH_MM }))}
                            className={`rounded-[4px] border px-2 py-0.5 text-[10.5px] font-medium ${
                              cab.topPanelMode === "rails"
                                ? "border-sky-500/60 bg-sky-50 text-sky-800 dark:border-sky-400/50 dark:bg-sky-400/15 dark:text-sky-200"
                                : "border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0b121e] text-ink-400"
                            }`}
                          >
                            2 Rails
                          </button>
                          {cab.topPanelMode === "rails" && (
                            <div className="flex items-center gap-1 ml-1">
                              <Num
                                className="!w-[58px] !py-0.5 !text-[11px]"
                                min={40}
                                value={resolvedTopRailDepth(cab)}
                                onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, topRailDepth: Math.max(40, Math.round(v)) }))}
                              />
                              <span className="text-[10px] text-ink-400">mm</span>
                            </div>
                          )}
                        </div>
                      )}
                    </PropRow>
                    <PropRow label="Bottom Panel">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => updateCabinet(cab.id, (c) => ({ ...c, bottomPanelMode: "full" }))}
                          className={`rounded-[4px] border px-2 py-0.5 text-[10.5px] font-medium ${
                            cab.bottomPanelMode !== "rails"
                              ? "border-sky-500/60 bg-sky-50 text-sky-800 dark:border-sky-400/50 dark:bg-sky-400/15 dark:text-sky-200"
                              : "border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0b121e] text-ink-400"
                          }`}
                        >
                          Full
                        </button>
                        <button
                          type="button"
                          onClick={() => updateCabinet(cab.id, (c) => ({ ...c, bottomPanelMode: "rails", bottomRailDepth: c.bottomRailDepth ?? DEFAULT_STRETCHER_RAIL_DEPTH_MM }))}
                          className={`rounded-[4px] border px-2 py-0.5 text-[10.5px] font-medium ${
                            cab.bottomPanelMode === "rails"
                              ? "border-sky-500/60 bg-sky-50 text-sky-800 dark:border-sky-400/50 dark:bg-sky-400/15 dark:text-sky-200"
                              : "border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0b121e] text-ink-400"
                          }`}
                        >
                          2 Rails
                        </button>
                        {cab.bottomPanelMode === "rails" && (
                          <div className="flex items-center gap-1 ml-1">
                            <Num
                              className="!w-[58px] !py-0.5 !text-[11px]"
                              min={40}
                              value={resolvedBottomRailDepth(cab)}
                              onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, bottomRailDepth: Math.max(40, Math.round(v)) }))}
                            />
                            <span className="text-[10px] text-ink-400">mm</span>
                          </div>
                        )}
                      </div>
                    </PropRow>
                    {isNarrowEmptyCabinet(cab) && (
                      <div className="rounded-[4px] border border-amber-500/40 bg-amber-50 dark:bg-amber-400/10 px-2 py-1 text-[10.5px] font-medium text-amber-800 dark:text-amber-200">
                        &lt; 200mm W or D: empty cabinet, no back panel
                      </div>
                    )}
                    <PropRow label={t(lang, "kitchenMode")}>
                      <button
                        type="button"
                        onClick={() => updateCabinet(cab.id, (c) => {
                          if (c.isKitchen) return { ...c, isKitchen: false };
                          const slideDepthCm = slideDepthForCabinet(carcassDepth(c, settings), true);
                          return {
                            ...c,
                            isKitchen: true,
                            rows: c.rows.map((row) => ({ ...row, columns: updateDrawerSlides(row.columns, slideDepthCm) })),
                          };
                        })}
                        className={`flex w-full items-center justify-between rounded-[4px] border px-2 py-1 text-[11px] font-medium transition-colors ${
                          cab.isKitchen
                            ? "border-emerald-500/45 bg-emerald-50 text-emerald-800 dark:border-emerald-400/45 dark:bg-emerald-400/12 dark:text-emerald-200"
                            : "border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0b121e] text-ink-300"
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <ChefHat size={13} />
                          <span>{cab.isKitchen ? "Enabled (450/500mm)" : "Disabled"}</span>
                        </span>
                        <span className="font-mono text-[10px]">{cab.isKitchen ? "ON" : "OFF"}</span>
                      </button>
                    </PropRow>
                    <PropRow label="Shell Parts">
                      <div className="flex flex-wrap gap-2 py-0.5">
                        {([
                          ["hasFronts", t(lang, "fronts")],
                          ["hasBack", t(lang, "back")],
                        ] as const).map(([key, label]) => (
                          <label key={key} className="inline-flex items-center gap-1 cursor-pointer text-[11px] text-ink-200">
                            <input
                              type="checkbox"
                              className="chk !h-3.5 !w-3.5"
                              checked={cab[key] !== false}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                updateCabinet(cab.id, (current) => ({
                                  ...current,
                                  [key]: checked,
                                }));
                              }}
                            />
                            <span>{label}</span>
                          </label>
                        ))}
                      </div>
                    </PropRow>
                    {cab.hasBack !== false && (() => {
                      const backPlan = resolveCabinetBackPlan(cab, settings);
                      return (
                        <PropRow label="Back material">
                          <div className="space-y-1">
                            <Seg
                              options={[
                                { v: "veneer", l: `Veneer ${settings.backThk}mm` },
                                { v: "plywood", l: `Ply ${settings.bodyThk}mm` },
                              ]}
                              value={cab.backMaterial === "plywood" ? "plywood" : "veneer"}
                              onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, backMaterial: v as Cabinet["backMaterial"] }))}
                            />
                            <div className="font-mono text-[10px] tabular-nums text-ink-400">
                              {backPlan.mode === "full"
                                ? backPlan.totalDivisions > 1
                                  ? `Full back · all ${backPlan.totalDivisions} divisions`
                                  : "Full back panel"
                                : backPlan.mode === "partial"
                                  ? `Partial back · ${backPlan.enabledDivisions}/${backPlan.totalDivisions} divisions`
                                  : "No back · all divisions turned off"}
                            </div>
                            <label className="inline-flex items-center gap-1.5 pt-0.5 cursor-pointer text-[10.5px] text-ink-300">
                              <input
                                type="checkbox"
                                className="chk !h-3 !w-3"
                                checked={cab.splitBack !== false}
                                onChange={(e) => updateCabinet(cab.id, (c) => ({ ...c, splitBack: e.target.checked }))}
                              />
                              <span>Auto-split oversized back (A / B)</span>
                            </label>
                          </div>
                        </PropRow>
                      );
                    })()}
                    {project && setProject && setCabinets && (() => {
                      const runs = project.cabinetRuns ?? [];
                      const currentRun = runs.find((r) => r.cabinetIds.includes(cab.id)) ?? null;
                      return (
                        <PropRow label="Side-by-Side Run">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <select
                              aria-label="Assign cabinet to side-by-side run"
                              className="inp !w-auto min-w-[120px] flex-1 !py-1 text-[11px]"
                              value={currentRun?.id ?? ""}
                              onChange={(e) => {
                                const targetId = e.target.value;
                                if (targetId === "__new__") {
                                  const created: CabinetRun = {
                                    id: uid(),
                                    name: `Run ${runs.length + 1}`,
                                    cabinetIds: [cab.id],
                                    gridCells: [{ cabinetId: cab.id, row: 0, col: 0 }],
                                    columnAlign: "left",
                                    colGapMm: 0,
                                    defaultRowGapMm: 0,
                                    toleranceMm: 40,
                                    lockAnchors: true,
                                  };
                                  setProject((prev) => ({
                                    ...prev,
                                    cabinetRuns: [...(prev.cabinetRuns ?? []), created],
                                  }));
                                  emitToast(`Created ${created.name} with ${cab.name}.`, "ok");
                                  return;
                                }
                                setProject((prev) => ({
                                  ...prev,
                                  cabinetRuns: (prev.cabinetRuns ?? []).map((r) => {
                                    const baseCells = normalizeRunGridCells(r, cabinets);
                                    const nextCells = r.id === targetId
                                      ? addCabinetToRunCells(baseCells, cab.id)
                                      : removeCabinetFromRunCells(baseCells, cab.id);
                                    return {
                                      ...r,
                                      gridCells: nextCells,
                                      cabinetIds: syncRunCabinetIdsFromCells(nextCells),
                                    };
                                  }),
                                }));
                              }}
                            >
                              <option value="">None (unlinked)</option>
                              {runs.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name} ({r.cabinetIds.length})
                                </option>
                              ))}
                              <option value="__new__">+ New run…</option>
                            </select>
                            <Btn
                              size="sm"
                              onClick={() => setRunAlignOpen(true)}
                              title="Group neighboring cabinets and align shelves onto shared floor-datum lines"
                            >
                              <AlignHorizontalJustifyStart size={12} /> Align Shelves…
                            </Btn>
                          </div>
                        </PropRow>
                      );
                    })()}
                    <PropRow label="Material">
                      <div className="flex items-center gap-1.5">
                        <select
                          className="inp !py-1 text-[11.5px]"
                          value={cab.matId ?? ""}
                          onChange={(e) => {
                            const nextMatId = e.target.value || null;
                            const matName = plyMaterialById(settings, nextMatId).name;
                            updateCabinet(cab.id, (c) => ({
                              ...c,
                              matId: nextMatId,
                              ...(c.roomFinishScope === "all" || !c.roomFinishScope
                                ? {
                                    roomFinishColor: undefined,
                                    roomFinishScope: undefined,
                                    plan: c.plan ? { ...c.plan, finishColor: undefined } : c.plan,
                                  }
                                : {}),
                            }));
                            emitToast(`Set ${cab.name} material to ${matName}.`, "ok");
                          }}
                        >
                          <option value="">Default — {plyMaterialById(settings, null).name}</option>
                          {plyMaterialsOf(settings).map((m) => (
                            <option key={m.id} value={m.id}>{m.name}</option>
                          ))}
                        </select>
                        <span
                          className="inline-block h-3.5 w-3.5 shrink-0 rounded-[3px] border border-slate-300 dark:border-white/20"
                          style={{ background: plyMaterialById(settings, cab.matId).color }}
                        />
                      </div>
                    </PropRow>
                    <PropRow label="Cabinet color">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          aria-label="Cabinet finish color"
                          className="h-6 w-8 cursor-pointer rounded-[3px] border border-slate-300 dark:border-white/20 bg-transparent p-0"
                          value={
                            cab.roomFinishColor ||
                            cab.plan?.finishColor ||
                            plyMaterialById(settings, cab.matId).color
                          }
                          onChange={(e) => {
                            const hex = e.target.value;
                            updateCabinet(cab.id, (c) => applyCabinetFinishColor(c, hex, "all"));
                          }}
                        />
                        <span className="font-mono text-[10.5px] text-ink-300 uppercase">
                          {cab.roomFinishColor || cab.plan?.finishColor || "Material"}
                        </span>
                        {(cab.roomFinishColor || cab.plan?.finishColor) && (
                          <button
                            type="button"
                            className="ml-auto rounded-[3px] border border-slate-200 dark:border-white/[0.1] px-1.5 py-0.5 text-[10px] text-ink-300 hover:text-ink-100"
                            onClick={() => {
                              updateCabinet(cab.id, (c) => applyCabinetFinishColor(c, null));
                              emitToast(`Reset ${cab.name} to material color.`, "ok");
                            }}
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </PropRow>
                  </PropSection>

                  <PropSection title="One-Click Layouts">
                    <div className="p-2 flex flex-wrap gap-1">
                      <Btn size="sm" onClick={() => applyPreset("drawers2")}>2 Drawers</Btn>
                      <Btn size="sm" onClick={() => applyPreset("drawers3")}>3 Drawers</Btn>
                      <Btn size="sm" onClick={() => applyPreset("drawers4")}>4 Drawers</Btn>
                      <Btn size="sm" onClick={() => applyPreset("doubleDoor")}>Double Door</Btn>
                      <Btn size="sm" onClick={() => applyPreset("glassDoor")}>Glass Door</Btn>
                      <Btn size="sm" onClick={() => applyPreset("wardrobeRail")}>Wardrobe Rail</Btn>
                      <Btn size="sm" onClick={() => applyPreset("shelves")}>Shelves</Btn>
                      <Btn size="sm" onClick={() => applyPreset("tall")}>Tall</Btn>
                      <Btn size="sm" onClick={() => applyPreset("split")}>Split Box</Btn>
                      <Btn size="sm" variant="ok" onClick={fixRowTotals}>Fix Totals</Btn>
                      <Btn size="sm" onClick={autoFitShelves}>Auto Shelves</Btn>
                    </div>
                  </PropSection>

                  {(inspectorMode === "pro" || showAdvancedBox || (cab.slot ?? "none") !== "none" || isNotched(cab.type)) ? (
                    <PropSection
                      title="Advanced Carcass & CNC Slots"
                      right={
                        inspectorMode === "simple" ? (
                          <button type="button" onClick={() => setShowAdvancedBox(false)} className="text-[10.5px] text-ink-400 hover:text-ink-200">
                            Hide
                          </button>
                        ) : undefined
                      }
                    >
                      <PropRow label="Linear slot">
                        <div className="space-y-1.5">
                          <Seg
                            options={[{ v: "none", l: "Off" }, { v: "left", l: "Left" }, { v: "right", l: "Right" }, { v: "both", l: "Both" }]}
                            value={cab.slot ?? "none"}
                            onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, slot: v as Cabinet["slot"] }))}
                          />
                          {(cab.slot ?? "none") !== "none" && (
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] text-ink-400">From front</span>
                                <Num
                                  className="!w-[64px] !py-1 !px-1.5"
                                  value={cab.slotFromFront ?? settings.slotFromFront}
                                  onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, slotFromFront: Math.max(10, Math.round(v)) }))}
                                />
                                <span className="text-[10px] text-ink-400">mm · Width</span>
                                <Num
                                  className="!w-[60px] !py-1 !px-1.5"
                                  min={6}
                                  value={cab.slotWidth ?? settings.slotWidth}
                                  onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, slotWidth: Math.max(6, Math.round(v * 10) / 10) }))}
                                />
                                <span className="text-[10px] text-ink-400">mm</span>
                                {(cab.slotFromFront != null || cab.slotWidth != null) && (
                                  <Btn size="sm" variant="ghost" onClick={() => updateCabinet(cab.id, (c) => ({ ...c, slotFromFront: null, slotWidth: null }))}>Reset</Btn>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </PropRow>

                      {isNotched(cab.type) && (
                        <div className="p-2.5 space-y-2 border-t border-slate-200/70 dark:border-white/[0.06]">
                          <div className="text-[11px] font-semibold text-ink-200">{cab.type} Notch Cut-outs</div>
                          <div className="grid grid-cols-2 gap-2">
                            {cab.type === "L" ? (
                              <>
                                <Field label="Notch width lCutW (mm)"><Num value={cab.lCutW} onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, lCutW: v }))} /></Field>
                                <Field label="Notch height lCutH (mm)"><Num value={cab.lCutH} onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, lCutH: v }))} /></Field>
                              </>
                            ) : (
                              <>
                                <Field label="Notch width cCutW (mm)"><Num value={cab.cCutW} onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, cCutW: v }))} /></Field>
                                <Field label="Top notch cCutTopH (mm)"><Num value={cab.cCutTopH} onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, cCutTopH: v }))} /></Field>
                                <Field label="Mid notch cCutMidH (mm)"><Num value={cab.cCutMidH} onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, cCutMidH: v }))} /></Field>
                                <Field label="Mid floor offset (mm)"><Num value={cab.cCutOffsetFromBottom} onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, cCutOffsetFromBottom: v }))} /></Field>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </PropSection>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowAdvancedBox(true)}
                      className="flex w-full items-center justify-between rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#09111e] px-2.5 py-1.5 text-[11px] text-ink-300 hover:border-sky-500/40 dark:hover:border-sky-400/35 hover:text-ink-100"
                    >
                      <span>Advanced Carcass & CNC Slots</span>
                      <ChevronDown size={13} className="text-ink-400" />
                    </button>
                  )}
                </>
              )}

          {inspectorTab === "divisions" && (
            <div className="space-y-3">
              <CabinetFaceSchematic
                cabinet={cab}
                settings={settings}
                selectedRowId={activeRowId}
                selectedColId={activeColId}
                onSelectZone={(z) => onSelectZone?.(z)}
                onUpdateCabinet={(mutator) => runCabinetUpdate(mutator)}
              />

              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="card-h text-[13.5px]"><Rows3 size={14} className="text-sky-600 dark:text-sky-400" /> {t(lang, "rows")}</h3>
                <div className="flex gap-1.5 flex-wrap items-center">
                  {stacked && (
                    <Seg
                      options={[{ v: "all", l: "All" }, ...heights.map((_, bi) => ({ v: String(bi), l: `Box ${bi + 1}` }))]}
                      value={String(boxView)}
                      onChange={(v) => setBoxSel(v === "all" ? "all" : Number(v))}
                    />
                  )}
                  <Btn
                    size="sm"
                    disabled={!canEvenSplit}
                    title={!canEvenSplit ? "There is not enough height to give each section at least 1mm." : "Split rows evenly (per box on stacked cabinets)"}
                    onClick={() =>
                      setRows((rs) => {
                        if (!stacked) {
                          const n = rs.length || 1;
                          const base = Math.floor(BH / n);
                          return rs.map((r, i) => ({ ...r, h: i === n - 1 ? BH - base * (n - 1) : base }));
                        }
                        const next = [...rs];
                        const boxes = boxView === "all" ? heights.map((_, bi) => bi) : [boxView as number];
                        boxes.forEach((bi) => {
                          const idx = next.map((r, i) => ((r.box ?? 0) === bi ? i : -1)).filter((i) => i >= 0);
                          if (idx.length === 0) return;
                          const n = idx.length;
                          const target = boxTargetOf(bi);
                          const base = Math.floor(target / n);
                          idx.forEach((i, k) => {
                            next[i] = { ...next[i], h: k === n - 1 ? target - base * (n - 1) : base };
                          });
                        });
                        return next;
                      })
                    }
                  >
                    <ArrowDownUp size={12} /> Even
                  </Btn>
                  <Btn
                    size="sm"
                    variant="ok"
                    disabled={addRowDisabled}
                    title={addRowDisabled ? "This box has no remaining height for another section." : stacked ? `Add a section to the selected box — ${Math.round(addRowRemaining)}mm remaining` : "Add a section"}
                    onClick={() =>
                      setRows((rs) => {
                        if (!stacked) return [...rs, { id: uid(), h: addRowRemaining, columns: [mkColumn({ shelves: 1 })] }];
                        return [...rs, { id: uid(), h: addRowRemaining, box: addRowBox, columns: [mkColumn({ shelves: 1 })] }];
                      })
                    }
                  >
                    <Plus size={12} /> {t(lang, "addRow")}
                  </Btn>
                </div>
              </div>

              {stacked && (
                <div className="flex items-center gap-2 flex-wrap">
                  {heights.map((_, bi) => {
                    const sum = boxSumOf(bi);
                    const tgt = boxTargetOf(bi);
                    const ok = Math.abs(sum - tgt) < 1;
                    return (
                      <Chip key={bi} tone={ok ? "green" : "red"}>
                        Box {bi + 1} Σ {Math.round(sum)}/{Math.round(tgt)}mm
                      </Chip>
                    );
                  })}
                </div>
              )}

              <div className="space-y-2.5">
                {cab.rows.map((r, ri) => {
                  if (boxView !== "all" && (r.box ?? 0) !== boxView) return null;
                  const lays = columnLayout(cab, r, settings);
                  const rowFocused = activeRowId === r.id;
                  return (
                    <div
                      key={r.id}
                      className={`rounded-[4px] border p-2.5 transition-colors ${
                        rowFocused ? "border-sky-500/60 dark:border-sky-400/50 bg-sky-50/60 dark:bg-sky-400/[0.04]" : "border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#09111e]/70"
                      }`}
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-semibold text-ink-300 w-7">
                          {stacked ? `R${cab.rows.filter((x) => (x.box ?? 0) === (r.box ?? 0)).indexOf(r) + 1}` : `R${ri + 1}`}
                        </span>
                        <div className="w-[82px]">
                          <Num min={1} value={r.h} onChange={(v) => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, h: Math.max(1, v) } : x)))} />
                        </div>
                        <span className="text-[11px] text-ink-500">mm</span>
                        {stackOn(cab) && (
                          <select
                            className="inp !w-[74px] !py-1 !px-1.5 text-[11px]"
                            title="Which stacked box this row belongs to"
                            value={r.box ?? 0}
                            onChange={(e) => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, box: Number(e.target.value) } : x)))}
                          >
                            {stackedHeights(cab).map((_, bi) => (
                              <option key={bi} value={bi}>Box {bi + 1}</option>
                            ))}
                          </select>
                        )}
                        <Btn size="sm" onClick={() => setRows((rs) => rs.map((x) => x.id === r.id ? { ...x, columns: [...x.columns, mkColumn({ shelves: 1 })] } : x))}>
                          <Columns3 size={12} /> Col
                        </Btn>
                        <Btn
                          size="sm"
                          variant="default"
                          title="Duplicate this row"
                          onClick={() => setRows((rs) => {
                            const index = rs.findIndex((x) => x.id === r.id);
                            if (index < 0) return rs;
                            const duplicate = {
                              ...r,
                              id: uid(),
                              columns: r.columns.map((c) => ({
                                ...c,
                                id: uid(),
                                drawers: c.drawers.map((d) => ({ ...d, id: uid() })),
                                rows: c.rows ? c.rows.map((sr) => ({ ...sr, id: uid(), columns: sr.columns.map((sc) => ({ ...sc, id: uid(), drawers: sc.drawers.map((d2) => ({ ...d2, id: uid() })) })) })) : undefined,
                              })),
                            };
                            return [...rs.slice(0, index + 1), duplicate, ...rs.slice(index + 1)];
                          })}
                        >
                          <Copy size={11} />
                        </Btn>
                        <Btn size="sm" variant="danger" className="ml-auto" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}>
                          <Trash2 size={12} />
                        </Btn>
                      </div>

                      <div className="mt-2.5 space-y-2.5">
                        {r.columns.map((col, ci) => {
                          const lay = lays[ci];
                          const hasDr = columnHasDrawers(col);
                          return (
                            <div
                              key={col.id}
                              className={activeColId === col.id ? "rounded-lg ring-1 ring-sky-500/70" : undefined}
                            >
                              <ColumnEditor
                                col={col}
                                ci={ci}
                                ri={ri}
                                r={r}
                                cab={cab}
                                lay={lay}
                                settings={settings}
                                hasDr={hasDr}
                                clipboard={clipboard}
                                setClipboard={setClipboard}
                                patchCol={patchCol}
                                patchDoor={patchDoor}
                                patchDrawer={patchDrawer}
                                setRows={setRows}
                                updateCabinet={updateCabinet}
                                proMode={inspectorMode === "pro"}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
                {cab.rows.length === 0 && <div className="text-xs text-ink-400 py-3 text-center">No rows — add one above.</div>}
              </div>
            </div>
          )}

          {inspectorTab === "covers" && (
            <div className="space-y-3">
              {!isCorner(cab.type) ? (
                <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#09111e]/70 p-3">
                  <div className="flex items-center justify-between">
                    <h3 className="card-h text-[13px]"><Layers size={13} className="text-sky-600 dark:text-sky-400" /> Stacked boxes</h3>
                    <Btn
                      size="sm"
                      variant={stackOn(cab) ? "danger" : "ok"}
                      onClick={() =>
                        updateCabinet(cab.id, (c) => {
                          if (stackOn(c)) return { ...c, stack: null, rows: c.rows.map((r) => ({ ...r, box: undefined })) };
                          const kickH2 = kickH(c, settings);
                          const stack = [Math.round(c.height / 2), c.height - Math.round(c.height / 2)];
                          const boxHeights = stack.map((h, i) => (i === 0 ? Math.max(0, h - kickH2) : h));
                          const rows = splitRowsAcrossBoxes(c.rows, boxHeights);
                          return { ...c, stack, rows };
                        })
                      }
                    >
                      {stackOn(cab) ? "Turn off" : "Split into boxes"}
                    </Btn>
                  </div>
                  {stackOn(cab) ? (
                    <>
                      <p className="hint mt-2">
                        Separate bolted boxes — each box gets its own 2 side panels, top, bottom, and back.
                      </p>
                      <div className="mt-2.5 space-y-1.5">
                        {stackedHeights(cab).map((bh, bi) => {
                          const cabKick = kickH(cab, settings);
                          const target = bi === 0 ? bh - cabKick : bh;
                          const bsum = cab.rows.filter((r) => (r.box ?? 0) === bi).reduce((a, r) => a + r.h, 0);
                          const isLast = bi === stackedHeights(cab).length - 1;
                          return (
                            <div key={bi} className="flex items-center gap-2 flex-wrap rounded-[4px] border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-ink-900/60 px-2 py-1.5">
                              <span className="font-mono text-[11px] text-ink-300 w-12">Box {bi + 1}</span>
                              <Num
                                className="!w-[80px] !py-1 !px-2"
                                value={bh}
                                onChange={(v) => {
                                  const clamped = Math.max(0, Math.round(v));
                                  const arr = stackedHeights(cab).map((x, i) => (i === bi ? clamped : x));
                                  const lastIdx = arr.length - 1;
                                  if (!isLast && arr.length >= 2) {
                                    const sumOthers = arr.reduce((a, x, i) => (i === lastIdx ? a : a + x), 0);
                                    arr[lastIdx] = Math.max(0, Math.round(cab.height) - sumOthers);
                                  }
                                  updateCabinet(cab.id, (c) => ({ ...c, stack: arr }));
                                }}
                              />
                              <span className="text-[11px] text-ink-500">mm</span>
                              {bi === 0 && cabKick > 0 && <Chip>incl. kick</Chip>}
                              <Chip tone={Math.abs(bsum - target) < 1 ? "green" : "amber"}>{Math.round(bsum)}/{Math.round(target)}</Chip>
                              {stackedHeights(cab).length > 2 && (
                                <Btn
                                  size="sm"
                                  variant="danger"
                                  className="ml-auto"
                                  onClick={() => {
                                    const result = removeStackedBox(cab, bi);
                                    if (result.cabinet) {
                                      updateCabinet(cab.id, () => result.cabinet!);
                                      setBoxSel("all");
                                    }
                                  }}
                                >
                                  <Trash2 size={11} />
                                </Btn>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      {stackedHeights(cab).length < 5 && (
                        <div className="mt-2 flex items-center gap-2 flex-wrap">
                          <Btn
                            size="sm"
                            disabled={!appendBoxResult?.cabinet}
                            title={appendBoxResult?.reason ?? "Move the final section into a new top box"}
                            onClick={() => {
                              if (!appendBoxResult?.cabinet) return;
                              updateCabinet(cab.id, () => appendBoxResult.cabinet!);
                              setBoxSel("all");
                            }}
                          >
                            <Plus size={12} /> Add box
                          </Btn>
                          {appendBoxResult?.reason && <span className="text-[10.5px] text-ink-500">{appendBoxResult.reason}</span>}
                        </div>
                      )}
                      <div className="mt-3 rounded-lg border border-sky-500/30 dark:border-sky-400/25 bg-sky-50/60 dark:bg-sky-400/[0.05] px-3 py-2 space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11.5px] text-sky-800 dark:text-sky-200 font-semibold">Full height door:</span>
                          <select
                            className="inp !w-[155px] !py-1 text-[12px]"
                            value={cab.fullDoor ?? "off"}
                            onChange={(e) => updateCabinet(cab.id, (c) => ({ ...c, fullDoor: (e.target.value === "off" ? null : e.target.value) as Cabinet["fullDoor"] }))}
                          >
                            <option value="off">Per section</option>
                            <option value="mdf-left">MDF Left</option>
                            <option value="mdf-right">MDF Right</option>
                            <option value="mdf-double">MDF Double</option>
                            <option value="glass-left">Glass Left</option>
                            <option value="glass-right">Glass Right</option>
                            <option value="glass-double">Glass Double</option>
                            <option value="mdf">MDF (auto)</option>
                            <option value="glass">Glass (auto)</option>
                          </select>
                          {cab.fullDoor && cab.fullDoor !== "off" && (
                            <select
                              className="inp !w-[84px] !py-1 !px-1.5 text-[11px]"
                              value={cab.fullDoorHinges ?? ""}
                              onChange={(e) =>
                                updateCabinet(cab.id, (c) => ({ ...c, fullDoorHinges: e.target.value ? Number(e.target.value) : undefined }))
                              }
                            >
                              <option value="">Auto hinges</option>
                              {[1, 2, 3, 4, 5, 6].map((n) => (
                                <option key={n} value={n}>{n} hinges</option>
                              ))}
                            </select>
                          )}
                        </div>
                        {cab.fullDoor && cab.fullDoor !== "off" && (
                          <div className="flex items-center gap-2 flex-wrap text-[11px]">
                            <span className="text-ink-400">Override H:</span>
                            <Num className="!w-[72px] !py-1 !px-2" min={0} value={cab.fullDoorHOverride ?? 0} onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, fullDoorHOverride: v > 0 ? Math.round(v) : null }))} />
                            <span className="text-ink-400">W:</span>
                            <Num className="!w-[72px] !py-1 !px-2" min={0} value={cab.fullDoorWOverride ?? 0} onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, fullDoorWOverride: v > 0 ? Math.round(v) : null }))} />
                            <span className="text-ink-500">0 = auto</span>
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <p className="hint mt-2">
                      Off — single carcass. Split into boxes to build tall stacked wardrobes with separate carcasses.
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.06] bg-slate-50/70 dark:bg-[#09111e]/60 p-2.5 text-xs text-ink-400">
                  Stacked boxes are not used on corner cabinets.
                </div>
              )}

              <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#09111e]/70 p-3">
                <h3 className="card-h text-[13px]"><Layers size={13} className="text-sky-600 dark:text-sky-400" /> Cover panels</h3>
                <p className="hint mt-1">
                  Decorative exterior finish panels — exported to Cut List, Nesting, and DXF.
                </p>
                <div className="flex gap-1.5 mt-3 flex-wrap">
                  {(["L", "R", "T", "B"] as const).map((side) => {
                    const exists = (cab.covers ?? []).some((cv) => cv.side === side);
                    const label = side === "L" ? "⟨ Left" : side === "R" ? "Right ⟩" : side === "T" ? "⌃ Top" : "⌄ Bottom";
                    return (
                      <Btn
                        key={side}
                        size="sm"
                        disabled={exists}
                        onClick={() =>
                          patchCovers((cs) => [
                            ...cs,
                            {
                              id: uid(),
                              side,
                              w: side === "T" || side === "B" ? coverSpanWidth(cab, settings, cs) : cab.depth,
                              h: side === "T" || side === "B" ? cab.depth : cab.height,
                              thk: 0,
                              mat: "mdf",
                            },
                          ])
                        }
                      >
                        <Plus size={12} /> {label}
                      </Btn>
                    );
                  })}
                </div>
                {(cab.covers ?? []).length > 0 && (
                  <div className="mt-3 space-y-2">
                    {(cab.covers ?? []).map((cv) => (
                      <div key={cv.id} className="flex items-center gap-2 flex-wrap rounded-lg border border-slate-200 dark:border-white/[0.06] bg-white dark:bg-ink-900/60 px-2.5 py-2">
                        <Chip tone="cyan">{cv.side === "L" ? "Left" : cv.side === "R" ? "Right" : cv.side === "T" ? "Top" : "Bottom"}</Chip>
                        <Num className="!w-[70px] !py-1 !px-2" value={cv.w} onChange={(v) => patchCovers((cs) => cs.map((x) => (x.id === cv.id ? { ...x, w: Math.round(v) } : x)))} />
                        <span className="text-[10.5px] text-ink-500">×</span>
                        <Num className="!w-[70px] !py-1 !px-2" value={cv.h} onChange={(v) => patchCovers((cs) => cs.map((x) => (x.id === cv.id ? { ...x, h: Math.round(v) } : x)))} />
                        <Num className="!w-[60px] !py-1 !px-2" value={cv.thk ?? 0} onChange={(v) => patchCovers((cs) => cs.map((x) => (x.id === cv.id ? { ...x, thk: Math.round(v) } : x)))} min={0} />
                        <Seg
                          options={[{ v: "mdf", l: "MDF" }, { v: "plywood", l: "Plywood" }]}
                          value={cv.mat ?? "mdf"}
                          onChange={(v) => patchCovers((cs) => cs.map((x) => (x.id === cv.id ? { ...x, mat: v as CoverPanel["mat"] } : x)))}
                        />
                        {cv.mat === "mdf" && (
                          <Seg
                            options={[{ v: "white", l: "White" }, { v: "oak", l: "Oak" }]}
                            value={cv.finish ?? settings.mdfFinish ?? "white"}
                            onChange={(v) => patchCovers((cs) => cs.map((x) => (x.id === cv.id ? { ...x, finish: v as CoverPanel["finish"] } : x)))}
                          />
                        )}
                        {cv.mat === "plywood" && (
                          <select
                            className="inp !w-[140px] !py-1 !px-1.5 text-[11px]"
                            value={cv.matId ?? ""}
                            onChange={(e) => patchCovers((cs) => cs.map((x) => (x.id === cv.id ? { ...x, matId: e.target.value || null } : x)))}
                          >
                            <option value="">Default — {plyMaterialById(settings, null).name}</option>
                            {plyMaterialsOf(settings).map((m) => (
                              <option key={m.id} value={m.id}>{m.name}</option>
                            ))}
                          </select>
                        )}
                        <Btn size="sm" variant="danger" className="ml-auto" onClick={() => patchCovers((cs) => cs.filter((x) => x.id !== cv.id))}>
                          <Trash2 size={11} />
                        </Btn>
                        <div className="w-full text-[10.5px] font-mono tabular-nums text-ink-400">
                          {(() => {
                            const dims = coverPanelDims(cab, settings, cv);
                            return `${Math.round(dims.w * 10) / 10} × ${Math.round(dims.h * 10) / 10} × ${cv.thk > 0 ? `${cv.thk}mm` : `auto (${cv.mat === "plywood" ? settings.bodyThk : settings.mdfThk}mm)`}`;
                          })()}
                        </div>
                        {isCorner(cab.type) && (cv.side === "T" || cv.side === "B") && (() => {
                          const extEdges = getCornerCoverExtensionEdges(cab);
                          if (!extEdges.canExtendE3 && !extEdges.canExtendE4) return null;
                          return (
                            <div className="w-full flex items-center gap-3 flex-wrap pt-1 border-t border-slate-200/70 dark:border-white/[0.06] text-[10.5px] text-ink-300">
                              <span className="font-semibold text-sky-700 dark:text-sky-300">Shape-matched corner cover</span>
                              {extEdges.canExtendE3 && (
                                <label className="flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    className="chk"
                                    checked={Boolean(cv.extendE3)}
                                    onChange={(e) =>
                                      patchCovers((cs) => cs.map((x) => (x.id === cv.id ? { ...x, extendE3: e.target.checked } : x)))
                                    }
                                  />
                                  <span>{extEdges.e3Label}</span>
                                </label>
                              )}
                              {extEdges.canExtendE4 && (
                                <label className="flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    className="chk"
                                    checked={Boolean(cv.extendE4)}
                                    onChange={(e) =>
                                      patchCovers((cs) => cs.map((x) => (x.id === cv.id ? { ...x, extendE4: e.target.checked } : x)))
                                    }
                                  />
                                  <span>{extEdges.e4Label}</span>
                                </label>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {inspectorTab === "parts" && (
            <div className="space-y-3">
              {issues.length > 0 ? (
                <div className="rounded-md border border-orange-500/35 dark:border-orange-400/30 bg-orange-50/75 dark:bg-orange-500/[0.08] p-3">
                  <div className="flex items-center gap-2 text-[12.5px] font-semibold text-orange-900 dark:text-orange-200">
                    <AlertTriangle size={14} /> Helpful Checks for {cab.name} ({getCabinetTypeInfo(cab.type).label})
                  </div>
                  <ul className="mt-2 space-y-2">
                    {issues.map((v, i) => (
                      <li key={i} className="text-[12px] leading-snug flex gap-2 items-start">
                        <Chip tone={v.level === "err" ? "red" : "amber"}>{v.level === "err" ? "Fix" : "Tip"}</Chip>
                        <span className="text-ink-200 pt-0.5">{formatFriendlyIssue(v.msg)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-md border border-emerald-500/35 dark:border-emerald-400/25 bg-emerald-50/70 dark:bg-emerald-500/[0.08] px-3 py-2.5 text-[12.5px] text-emerald-900 dark:text-emerald-200">
                  <CheckCircle2 size={14} /> All good — no geometry or hardware issues found in {cab.name} ({getCabinetTypeInfo(cab.type).label}).
                </div>
              )}

              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                  <span className="flex items-center gap-1.5 font-semibold text-ink-200">
                    <Box size={12} className="text-sky-600 dark:text-sky-400" />
                    Cabinet Parts ({parts.reduce((a, p) => a + p.qty, 0)})
                  </span>
                  <span className="font-mono text-[10.5px] tabular-nums text-ink-400">
                    {parts.length} unique rows
                  </span>
                </div>
                <div className="overflow-x-auto rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#09111e]">
                  <table className="tbl w-full">
                    <thead>
                      <tr>
                        <th>Part</th>
                        <th>Material</th>
                        <th className="text-right">Size (mm)</th>
                        <th className="text-right">Qty</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parts.map((p, idx) => (
                        <tr
                          key={`${p.name}-${idx}`}
                          onClick={() => p.panelKey && onSelectZone?.({ cabinetId: cab.id, panelKey: p.panelKey })}
                          className={p.panelKey ? "cursor-pointer hover:bg-sky-50/60 dark:hover:bg-sky-400/[0.05]" : undefined}
                        >
                          <td className="text-[11.5px] text-ink-100">{p.name}</td>
                          <td className="text-[11px] text-ink-400">{MATERIAL_LABEL[p.material] ?? p.material}</td>
                          <td className="text-right font-mono text-[11px] tabular-nums">{Math.round(p.w)} × {Math.round(p.h)}</td>
                          <td className="text-right font-mono text-[11px] tabular-nums text-sky-700 dark:text-sky-300 font-medium">{p.qty}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
            </>
          )}
        </div>
      </div>
      )}
      {project && setProject && setCabinets && (
        <CabinetRunAlignModal
          open={runAlignOpen}
          onClose={() => setRunAlignOpen(false)}
          cabinets={cabinets}
          settings={settings}
          project={project}
          setProject={setProject}
          setCabinets={setCabinets}
          initialRunId={project.cabinetRuns?.find((r) => r.cabinetIds.includes(cab.id))?.id ?? null}
          activeCabinetId={cab.id}
        />
      )}
    </div>
  );
}

/* ============== column editor ============== */

function ColumnEditor({
  col,
  ci,
  r,
  cab,
  lay,
  ri,
  settings,
  hasDr,
  clipboard,
  setClipboard,
  patchCol,
  patchDoor,
  patchDrawer,
  setRows,
  updateCabinet,
  proMode = false,
}: {
  col: ColumnSpec;
  ci: number;
  ri: number;
  r: RowSpec;
  cab: Cabinet;
  lay: ReturnType<typeof columnLayout>[number] | undefined;
  settings: Settings;
  hasDr: boolean;
  clipboard: { kind: "column"; col: ColumnSpec } | null;
  setClipboard: (v: { kind: "column"; col: ColumnSpec } | null) => void;
  patchCol: (rid: string, cid: string, patch: Partial<ColumnSpec>) => void;
  patchDoor: (rid: string, cid: string, patch: Partial<DoorSpec>) => void;
  patchDrawer: (rid: string, cid: string, did: string, patch: Partial<DrawerSpec>) => void;
  setRows: (fn: (rows: RowSpec[]) => RowSpec[]) => void;
  updateCabinet: (id: string, fn: (c: Cabinet) => Cabinet) => void;
  proMode?: boolean;
}) {
  const lang = "en";
  // slide depth auto-picked from THIS cabinet's carcass depth:
  // carcass − 15mm (1.5cm) → nearest available slide that fits, rounding DOWN (never up)
  const autoSlideCm = slideDepthForCabinet(carcassDepth(cab, settings), cab.isKitchen);
  const [showSub, setShowSub] = useState(false);
  const [showCncCols, setShowCncCols] = useState(false);
  const advanced = proMode || showCncCols;
  void ri;
  // sub-sections are only relevant when the column holds a hidden (inner) drawer
  const hasHidden = col.drawers.some((d) => d.hidden);
  // when a column is split into sub-rows, the sub-rows own the content
  const isSplit = (col.rows ?? []).length > 0;
  // drawers sit at the bank position (bottom / top / custom); shelves fill the zone left over
  const bank = drawerBank(col, r.h, settings);
  const aboveBank = col.drawerAlign !== "top";
  const shelfZoneH = Math.max(0, aboveBank ? r.h - bank.y - bank.h : bank.y);
  const cabS = resolveCabinetShelfSettings(cab, settings);
  const manualShelfYs = manualShelfPositions(shelfZoneH, col.shelves, col.shelfPositions ?? []);
  const shelfGapNow = col.shelves > 0 ? Math.round(shelfGap(shelfZoneH, col.shelves, cabS)) : 0;
  // door W×H (rule F) + auto hinge count (rule E) — same math as the model
  const BH = boxHeight(cab, settings);
  const faceW = !lay || r.columns.length === 1 ? cab.width : columnFaceWidth(cab, lay, settings);
  const leafH = col.door ? (col.door.full ? BH : r.h) : 0;
  const doorDim = col.door ? doorDims(faceW, leafH, col.door, settings) : null;
  const autoHinges = col.door ? effectiveHingeCount(col.door, leafH) : 0;
  // shelves above the rail (rule D) — auto preview count / manual Y list
  const railH = effectiveRailHeight(col, settings, r.h);
  const railMode = col.railShelfMode ?? "auto";
  const autoRailYs = col.railShelf ? railShelfYs({ ...col, railShelfMode: "auto" }, cabS, r.h) : [];
  const manualRailCount = Math.max(1, Math.round(col.railShelfCount ?? (col.shelfPositions?.length || 1)));
  const manualRailYs = manualShelfPositions(Math.max(0, r.h - railH), manualRailCount, (col.shelfPositions ?? []).slice(0, manualRailCount));
  return (
    <div className="rounded-lg border border-slate-200 dark:border-white/[0.06] bg-white dark:bg-ink-850/70 p-2.5">
      <div className="flex items-center gap-2 flex-wrap">
        {r.columns.length > 1 && <Chip tone="cyan">C{ci + 1}</Chip>}
        <label className="flex items-center gap-1 text-[11px] text-ink-400">
          W
          <Num className="!w-[74px] !py-1 !px-2" value={col.width} onChange={(v) => patchCol(r.id, col.id, { width: Math.max(0, v) })} />
        </label>
        <Chip>{Math.round(lay?.w ?? 0)}mm</Chip>
        <select className="inp !w-[112px] !py-1 text-[12px]" value={frontOf(col)} disabled={isSplit} title={isSplit ? "Section contents are managed by its nested rows below" : undefined}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "fixed") {
              patchCol(r.id, col.id, { fixed: true, door: null, drawers: [] });
              updateCabinet(cab.id, (c) => ({ ...c, hasFronts: true }));
            } else if (v === "drawers") patchCol(r.id, col.id, { fixed: false, door: null, drawers: col.drawers.length ? col.drawers : splitDrawers(1, r.h, [], autoSlideCm) });
            else if (v === "open") patchCol(r.id, col.id, { fixed: false, door: null, drawers: [] });
            else {
              // adding a door explicitly enables MDF fronts on this cabinet
              // (rule C — Left / Right / Double / Sliding, material picked below)
              patchCol(r.id, col.id, { fixed: false, door: doorFromFront(v, settings), drawers: [] });
              updateCabinet(cab.id, (c) => ({ ...c, hasFronts: true }));
            }
          }}>
          {FRONTS.map((f) => <option key={f.v} value={f.v}>{f.l}</option>)}
        </select>
        {hasHidden && (
          <button className="inline-flex items-center gap-1 text-[11px] text-sky-700 dark:text-sky-300 hover:text-sky-800 dark:hover:text-sky-200" onClick={() => setShowSub((v) => !v)}>
            {showSub ? <ChevronUp size={12} /> : <ChevronDown size={12} />} {t(lang, "subSection")}{col.sub?.length ? ` (${col.sub.length})` : ""}
          </button>
        )}
        {/* single split control — pick the direction, one click */}
        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-ink-600/70 bg-slate-100 dark:bg-ink-900/90 p-0.5">
          <span className="px-1.5 text-[10.5px] text-ink-400">Split</span>
          <button
            title="Split this section into stacked rows"
            onClick={() => patchCol(r.id, col.id, (col.rows ?? []).length > 0
              ? { rows: [...(col.rows ?? []), { id: uid(), h: 100, columns: [mkColumn()] }] }
              : splitColumnIntoRows(col, uid))}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-ink-200 transition-all hover:bg-amber-glow hover:text-white dark:hover:text-slate-950"
          >
            <Rows3 size={11} /> by row{col.rows?.length ? ` (${col.rows.length})` : ""}
          </button>
          <button
            title="Split this section into side-by-side columns"
            onClick={() => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, columns: [...x.columns, mkColumn()] } : x)))}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-ink-200 transition-all hover:bg-amber-glow hover:text-white dark:hover:text-slate-950"
          >
            <Columns3 size={11} /> by column
          </button>
        </div>
        {r.columns.length > 1 && (
          <Btn size="sm" variant="danger" onClick={() => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, columns: x.columns.filter((c) => c.id !== col.id) } : x)))}>
            <Trash2 size={11} />
          </Btn>
        )}
        <Btn size="sm" title="Copy this column" onClick={() => setClipboard({ kind: "column", col: { ...col, id: uid() } })}>
          <Copy size={11} />
        </Btn>
        {cab.hasBack !== false && (r.columns.length > 1 || cab.rows.length > 1 || (col.rows?.length ?? 0) > 0) && (
          <label
            className="inline-flex items-center gap-1 cursor-pointer rounded-md border border-slate-200 dark:border-white/10 px-2 py-0.5 text-[11px]"
            title="Include structural back panel behind this division (turning off emits sized backs only for the remaining ON divisions)"
          >
            <input
              type="checkbox"
              className="chk !h-3 !w-3"
              checked={col.hasBack !== false}
              onChange={(e) => patchCol(r.id, col.id, { hasBack: e.target.checked })}
            />
            <span className={col.hasBack === false ? "text-amber-700 dark:text-amber-300 font-medium" : "text-ink-300"}>
              Back
            </span>
          </label>
        )}
        {clipboard && (
          <Btn size="sm" variant="ok" title="Paste column" onClick={() => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, columns: [...x.columns, { ...clipboard.col, id: uid() }] } : x)))}>
            <ClipboardPaste size={11} />
          </Btn>
        )}
      </div>

      {/* shelves can coexist with drawers — shelves on top, drawers below */}
      <div className={`flex items-center gap-2 mt-2 flex-wrap ${isSplit ? "hidden" : ""}`}>
        <label className="flex items-center gap-1.5 text-[11px] text-ink-300">
          {t(lang, "shelves")}
          <Num className="!w-[62px] !py-1 !px-2" value={col.shelves} onChange={(v) => patchCol(r.id, col.id, { shelves: Math.max(0, Math.round(v)) })} />
        </label>
        <Btn size="sm" onClick={() => patchCol(r.id, col.id, { shelves: recommendedShelves(shelfZoneH, cabS) })}>{t(lang, "auto")}</Btn>
        {col.shelves > 0 && shelfZoneH > 20 && (
          <Chip tone={shelfGapNow >= cabS.shelfGapMin && shelfGapNow <= cabS.shelfGapMax ? "green" : "amber"}>
            {t(lang, "gap")} {shelfGapNow}mm
          </Chip>
        )}
        {col.shelves > 0 && <Chip>{(Math.max(0, lay?.w ?? 0) - cabS.shelfIncrease).toFixed(0)}mm</Chip>}
        {hasDr && col.shelves > 0 && <Chip tone="cyan">{aboveBank ? "shelves above · drawers below" : "shelves below · drawers top"} · +splitter</Chip>}
      </div>

      {!isSplit && (cab.methodId ?? settings.activeMethodId) !== IZZAT_METHOD_ID && (() => {
        const hbMode = col.hiddenDrawerBox ?? "off";
        const hbActive = hbMode !== "off";
        const hbCount =
          hbMode === "5" ? 5 :
          hbMode === "4" ? 4 :
          hbMode === "3" ? 3 :
          hbMode === "2" ? 2 :
          Math.max(1, Math.min(12, Math.round(col.hiddenDrawerBoxCount ?? 2)));
        const hbDesiredH =
          hbMode === "5" ? 1250 :
          hbMode === "4" ? 1000 :
          hbMode === "3" ? 750 :
          hbMode === "2" ? 500 :
          Math.max(120, Math.round(col.hiddenDrawerBoxHeight ?? hbCount * 250));
        const hbHeight = Math.max(120, Math.min(r.h, hbDesiredH));
        const hbClamped = hbActive && hbDesiredH > r.h;
        const hbDepth = hbMode === "custom" ? Math.max(120, Math.min(cab.depth, Math.round(col.hiddenDrawerBoxDepth ?? 470))) : 470;
        const hbWidth = Math.max(settings.drawerBoxMinWidth, Math.round(cab.width - settings.dividerDeduct - 100));
        return (
          <div className="mt-2 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10.5px] text-ink-400">Hidden drawer box:</span>
              <Seg
                options={[
                  { v: "off", l: "Off" },
                  { v: "2", l: "2× (500×470)" },
                  { v: "3", l: "3× (750×470)" },
                  { v: "4", l: "4× (1000×470)" },
                  { v: "5", l: "5× (1250×470)" },
                  { v: "custom", l: "Custom" },
                ]}
                value={hbMode}
                onChange={(v) => {
                  const next = v as NonNullable<ColumnSpec["hiddenDrawerBox"]>;
                  if (next === "off") {
                    patchCol(r.id, col.id, { hiddenDrawerBox: "off" });
                  } else if (next === "2") {
                    patchCol(r.id, col.id, { hiddenDrawerBox: "2", hiddenDrawerBoxCount: 2, hiddenDrawerBoxHeight: 500, hiddenDrawerBoxDepth: 470 });
                  } else if (next === "3") {
                    patchCol(r.id, col.id, { hiddenDrawerBox: "3", hiddenDrawerBoxCount: 3, hiddenDrawerBoxHeight: 750, hiddenDrawerBoxDepth: 470 });
                  } else if (next === "4") {
                    patchCol(r.id, col.id, { hiddenDrawerBox: "4", hiddenDrawerBoxCount: 4, hiddenDrawerBoxHeight: 1000, hiddenDrawerBoxDepth: 470 });
                  } else if (next === "5") {
                    patchCol(r.id, col.id, { hiddenDrawerBox: "5", hiddenDrawerBoxCount: 5, hiddenDrawerBoxHeight: 1250, hiddenDrawerBoxDepth: 470 });
                  } else {
                    patchCol(r.id, col.id, {
                      hiddenDrawerBox: "custom",
                      hiddenDrawerBoxCount: hbCount,
                      hiddenDrawerBoxHeight: hbHeight,
                      hiddenDrawerBoxDepth: hbDepth,
                    });
                  }
                }}
              />
            </div>
            {hbActive && (() => {
              const hBoxResolved = resolveHiddenDrawerBox(col, cab, settings, r.h);
              const hbIsKitchen = col.hiddenDrawerBoxKitchen ?? false;
              const hbSlideOverride = col.hiddenDrawerBoxSlideDepthCm ?? 0;
              const hbEffectiveDrawers = hBoxResolved.effectiveDrawers;
              return (
                <div className="space-y-2 pl-1 rounded-[4px] border border-sky-500/20 bg-sky-500/5 p-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <label className="flex items-center gap-1 text-[10.5px] text-ink-400">
                      Drawers
                      <Num
                        className="!w-14 !py-0.5 !text-[11px]"
                        value={hbCount}
                        onChange={(v) => {
                          const nextCount = Math.max(1, Math.min(12, Math.round(v || 1)));
                          const nextHeight = Math.max(120, Math.min(r.h, nextCount * 250));
                          patchCol(r.id, col.id, {
                            hiddenDrawerBox: "custom",
                            hiddenDrawerBoxCount: nextCount,
                            hiddenDrawerBoxHeight: nextHeight,
                            hiddenDrawerBoxDepth: hbDepth,
                          });
                        }}
                      />
                    </label>
                    <label className="flex items-center gap-1 text-[10.5px] text-ink-400">
                      H (mm)
                      <Num
                        className="!w-16 !py-0.5 !text-[11px]"
                        value={hbHeight}
                        onChange={(v) =>
                          patchCol(r.id, col.id, {
                            hiddenDrawerBox: "custom",
                            hiddenDrawerBoxCount: hbCount,
                            hiddenDrawerBoxHeight: Math.max(120, Math.min(r.h, Math.round(v || hbHeight))),
                            hiddenDrawerBoxDepth: hbDepth,
                          })
                        }
                      />
                    </label>
                    <label className="flex items-center gap-1 text-[10.5px] text-ink-400">
                      D (mm)
                      <Num
                        className="!w-16 !py-0.5 !text-[11px]"
                        value={hbDepth}
                        onChange={(v) =>
                          patchCol(r.id, col.id, {
                            hiddenDrawerBox: "custom",
                            hiddenDrawerBoxCount: hbCount,
                            hiddenDrawerBoxHeight: hbHeight,
                            hiddenDrawerBoxDepth: Math.max(120, Math.min(cab.depth, Math.round(v || hbDepth))),
                          })
                        }
                      />
                    </label>
                    <Chip tone="cyan">
                      {hbWidth} × {hbHeight} × {hbDepth}mm · {hbCount} drw · + 2× 120×{hbHeight}mm aux
                    </Chip>
                    {hbClamped && (
                      <Chip tone="amber">
                        Clamped to row {Math.round(r.h)}mm
                      </Chip>
                    )}
                  </div>

                  {/* Independent Standard vs Kitchen drawer rules + slide & Y-offset overrides */}
                  <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-sky-500/15">
                    <span className="text-[10.5px] text-ink-400">Drawer rule:</span>
                    <Seg
                      options={[
                        { v: "standard", l: "Standard" },
                        { v: "kitchen", l: "Kitchen" },
                      ]}
                      value={hbIsKitchen ? "kitchen" : "standard"}
                      onChange={(v) =>
                        patchCol(r.id, col.id, {
                          hiddenDrawerBoxKitchen: v === "kitchen",
                        })
                      }
                    />
                    <label className="flex items-center gap-1 text-[10.5px] text-ink-400">
                      Slide (cm)
                      <select
                        className="inp !w-20 !py-0.5 !px-1.5 !text-[11px]"
                        value={hbSlideOverride || 0}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          patchCol(r.id, col.id, {
                            hiddenDrawerBoxSlideDepthCm: n > 0 ? n : undefined,
                          });
                        }}
                      >
                        <option value={0}>Auto ({hBoxResolved.slideDepthCm})</option>
                        {[30, 35, 40, 45, 50].map((cm) => (
                          <option key={cm} value={cm}>{cm} cm</option>
                        ))}
                      </select>
                    </label>
                    {hbIsKitchen && (
                      <>
                        <label className="flex items-center gap-1 text-[10.5px] text-ink-400">
                          Start Y
                          <input
                            type="number"
                            placeholder={`${settings.kitchenHoleYStart ?? 75}`}
                            className="inp !w-16 !py-0.5 !px-1.5 !text-[11px] font-mono tabular-nums"
                            value={col.hiddenDrawerBoxYOffset ?? ""}
                            onChange={(e) => {
                              const raw = e.target.value;
                              patchCol(r.id, col.id, {
                                hiddenDrawerBoxYOffset: raw === "" ? undefined : Number(raw),
                              });
                            }}
                          />
                        </label>
                        <label className="flex items-center gap-1 text-[10.5px] text-ink-400">
                          Last off
                          <input
                            type="number"
                            placeholder={`${settings.kitchenHoleLastOffset ?? 45}`}
                            className="inp !w-16 !py-0.5 !px-1.5 !text-[11px] font-mono tabular-nums"
                            value={col.hiddenDrawerBoxLastOffset ?? ""}
                            onChange={(e) => {
                              const raw = e.target.value;
                              patchCol(r.id, col.id, {
                                hiddenDrawerBoxLastOffset: raw === "" ? undefined : Number(raw),
                              });
                            }}
                          />
                        </label>
                      </>
                    )}
                  </div>

                  {hbIsKitchen && hbEffectiveDrawers.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {hbEffectiveDrawers.map((d, di) => {
                        const isLast = isLastDrawerSelected(hbEffectiveDrawers, di);
                        const yVal = Math.round(
                          effectiveDrawerHoleY(
                            d,
                            hbEffectiveDrawers,
                            true,
                            di,
                            hBoxResolved.effectiveSettings,
                            cab,
                            hBoxResolved.holeOverrides,
                          ),
                        );
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => {
                              if (col.drawers.length > 0) {
                                patchCol(r.id, col.id, {
                                  drawers: toggleDrawerLastRule(col.drawers, d.id),
                                });
                              } else {
                                const nextFlags = hbEffectiveDrawers.map((_, idx) =>
                                  idx === di ? !isLast : isLastDrawerSelected(hbEffectiveDrawers, idx),
                                );
                                patchCol(r.id, col.id, {
                                  hiddenDrawerBoxLastFlags: nextFlags,
                                });
                              }
                            }}
                            className={`px-2 py-0.5 rounded-[3px] border text-[10.5px] font-mono tabular-nums transition-colors ${
                              isLast
                                ? "border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                : "border-slate-300 dark:border-white/15 bg-white/70 dark:bg-ink-900/50 text-ink-400 hover:border-sky-400"
                            }`}
                            title="Toggle between Standard and Last Drawer kitchen hole rule"
                          >
                            D{di + 1}: {isLast ? "Last" : "Std"} · Y{yVal}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        );
      })()}

      {hasDr && (
        <div className="mt-2 space-y-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10.5px] text-ink-400 mr-0.5">Drawers:</span>
            {[1, 2, 3, 4, 5].map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() =>
                  patchCol(r.id, col.id, {
                    drawers: splitDrawers(cnt, r.h, col.drawers, autoSlideCm).map((d) => ({
                      ...d,
                      frontMdf: d.frontMdf ?? false,
                    })),
                  })
                }
                className={`rounded-md border px-2 py-0.5 font-mono text-[11px] tabular-nums transition-colors ${
                  col.drawers.length === cnt
                    ? "border-sky-500/70 dark:border-sky-400/60 bg-amber-glow text-white dark:text-slate-950 font-semibold"
                    : "border-slate-200 dark:border-white/[0.08] bg-slate-100 dark:bg-ink-900/80 text-ink-300 hover:border-slate-300 dark:hover:border-white/25 hover:text-ink-100"
                }`}
              >
                {cnt}
              </button>
            ))}
            <span className="ml-auto font-mono text-[10.5px] tabular-nums text-ink-400">
              {cab.isKitchen ? `Kitchen slide ${autoSlideCm * 10}mm` : `${Math.round(col.drawers[0]?.slideDepthCm ?? autoSlideCm) * 10}mm slide`}
            </span>
          </div>

          {advanced && (
            <>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10.5px] text-ink-400">Bank position:</span>
                <Seg
                  options={[{ v: "bottom", l: "Bottom" }, { v: "top", l: "Top" }, { v: "custom", l: "Custom" }]}
                  value={col.drawerAlign ?? "bottom"}
                  onChange={(v) => patchCol(r.id, col.id, { drawerAlign: v as ColumnSpec["drawerAlign"] })}
                />
                {(col.drawerAlign ?? "bottom") === "custom" && (
                  <Num
                    className="!w-[72px] !py-1 !px-2"
                    value={col.drawerOffsetY ?? 0}
                    onChange={(v) => patchCol(r.id, col.id, { drawerOffsetY: Math.max(0, Math.round(v)) })}
                  />
                )}
                <Chip tone={shelfZoneH > 20 ? "green" : "amber"}>
                  bank {Math.round(bank.y)}→{Math.round(bank.y + bank.h)}mm{col.shelves > 0 ? ` · shelf zone ${Math.round(shelfZoneH)}mm` : ""}
                </Chip>
              </div>
              <p className="text-[10.5px] text-sky-700 dark:text-sky-300/85 leading-snug">
                Slide holes are laid out <b>from the bank bottom</b> — Y offset is measured from the bottom of the drawer bank.
                {cab.isKitchen
                  ? " The checked “Last” drawer uses the final-drawer offset; uncheck it to calculate that drawer in the regular sequence."
                  : ` Auto: first ${settings.drawerHoleYStart}mm, then +${settings.drawerHoleYStep}mm. You can override it per drawer.`}
              </p>
            </>
          )}

          {col.drawers.map((d, di) => {
            const effectiveDrawerSettings = drawerSettingsFor(d, settings, cab.isKitchen, cab);
            const boxBackDeduct = d.boxBackDeductOverride ?? effectiveDrawerSettings.drawerBoxBackDeduct;
            const boxDepthFix = d.boxDepthFixOverride ?? effectiveDrawerSettings.drawerBoxDepthFix;
            const duplicateDrawer = () => patchCol(r.id, col.id, { drawers: [...col.drawers, { ...d, id: uid(), frontHeight: d.frontHeight, isLastDrawer: undefined, yOffset: d.yOffset, holePatternX: d.holePatternX ? [...d.holePatternX] : undefined }] });
            return (
            <div key={d.id} className="flex items-center gap-1.5 text-[11px] text-ink-300 flex-wrap">
              <span className="font-mono text-ink-500 w-4">{di + 1}</span>
              <Num className="!w-[72px] !py-1 !px-2" value={d.frontHeight} onChange={(v) => patchDrawer(r.id, col.id, d.id, { frontHeight: v })} />
              <span className="text-[10px] text-ink-500">mm</span>
              <label className="flex items-center gap-1 cursor-pointer rounded-md border border-slate-200 dark:border-white/[0.07] px-1.5 py-0.5" title="Hidden — inner drawer behind a door">
                <input
                  type="checkbox"
                  className="chk !h-3 !w-3"
                  checked={d.hidden}
                  onChange={(e) =>
                    patchDrawer(r.id, col.id, d.id, {
                      hidden: e.target.checked,
                      ...(e.target.checked && cab.isKitchen && !d.hiddenDeductMode ? { hiddenDeductMode: "full" } : {}),
                    })
                  }
                />
                {t(lang, "hidden")}
              </label>
              {cab.isKitchen && d.hidden && (
                <div className="inline-flex rounded-md border border-sky-500/35 overflow-hidden" title={`Kitchen bottom & back width −${kitchenHiddenDeductMm(d, effectiveDrawerSettings)}mm`}>
                  {(["full", "half"] as const).map((hm) => {
                    const active = (d.hiddenDeductMode ?? "full") === hm;
                    const mm = hm === "half" ? 25 : (effectiveDrawerSettings.kitchenDrawerHiddenExtra ?? 50);
                    return (
                      <button
                        key={hm}
                        type="button"
                        onClick={() => patchDrawer(r.id, col.id, d.id, { hiddenDeductMode: hm })}
                        className={`px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                          active
                            ? "bg-sky-600 text-white dark:bg-sky-500"
                            : "bg-white dark:bg-ink-900 text-ink-400 hover:text-ink-200"
                        }`}
                      >
                        {hm === "full" ? `FULL HIDDEN −${mm}` : `HALF HIDDEN −${mm}`}
                      </button>
                    );
                  })}
                </div>
              )}
              {advanced && cab.isKitchen && (() => {
                const isLast = isLastDrawerSelected(col.drawers, di);
                const resolvedY = Math.round(effectiveDrawerHoleY(d, col.drawers, true, di, settings, cab));
                return (
                  <button
                    type="button"
                    onClick={() => patchCol(r.id, col.id, { drawers: toggleDrawerLastRule(col.drawers, d.id) })}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                      isLast
                        ? "border-amber-500/60 dark:border-amber-400/50 bg-amber-100 dark:bg-amber-400/15 text-amber-900 dark:text-amber-200 hover:bg-amber-200/80"
                        : "border-slate-300 dark:border-white/[0.12] bg-slate-50 dark:bg-white/[0.04] text-ink-300 hover:bg-slate-100 dark:hover:bg-white/[0.08]"
                    }`}
                    title="Click to toggle whether this kitchen drawer uses the Last-Drawer Y offset or the Standard Y offset."
                  >
                    <span>{isLast ? "Last Drawer" : "Standard"}</span>
                    <span className="font-mono tabular-nums opacity-80">· Y{resolvedY}</span>
                  </button>
                );
              })()}
              {advanced && (
                <>
                  <select
                    className="inp !w-[86px] !py-1 !px-1.5 text-[11px]"
                    value={cab.isKitchen ? autoSlideCm : d.slideDepthCm}
                    onChange={(e) => patchDrawer(r.id, col.id, d.id, { slideDepthCm: parseInt(e.target.value) })}
                    disabled={cab.isKitchen}
                    title={cab.isKitchen ? "Kitchen slide length is automatic from carcass depth (460–500mm: 450mm; over 500mm: 500mm)" : "Slide depth — the X hole pattern follows this depth"}
                  >
                    {AVAILABLE_DRAWER_DEPTHS.map((cm) => <option key={cm} value={cm}>{cm * 10}mm</option>)}
                  </select>
                  {(() => {
                    const opts = selectableDrawerProfiles(settings.drawerProfiles ?? []);
                    const methodProfId = resolveCabinetMethod(cab, settings).defaultDrawerProfileId;
                    const methodProf = methodProfId ? opts.find((p) => p.id === methodProfId) : undefined;
                    const prof = d.profileId
                      ? settings.drawerProfiles?.find((profile) => profile.id === d.profileId)
                        ?? (d.profileSnapshot?.id === d.profileId ? d.profileSnapshot : resolveDrawerProfile(d.profileId, settings))
                      : methodProf;
                    const slideLength = Math.round(d.slideDepthCm);
                    const lengthKey = String(cab.isKitchen && (slideLength === 45 || slideLength === 50) ? 50 : slideLength);
                    const useProfPattern = Boolean(d.profileId || (methodProf && methodProf.id !== "universal-standard"));
                    const pat = useProfPattern && prof
                      ? prof.parametersByLength?.[lengthKey]?.holePatternX ?? prof.holePatterns[lengthKey]
                      : settings.slideHolePatterns?.[lengthKey];
                    if (d.profileId && prof && !opts.some((p) => p.id === d.profileId)) opts.push(prof);
                    const missing = !!d.profileId && (!pat || !pat.length);
                    return (
                      <select
                        className={`inp !w-[178px] !py-1 !px-1.5 text-[11px] ${missing ? "!border-amber-400/60" : ""}`}
                        value={d.profileId ?? ""}
                        onChange={(e) =>
                          patchDrawer(r.id, col.id, d.id, assignDrawerProfile(e.target.value, settings))
                        }
                        title={
                          prof
                            ? `${prof.brand} ${prof.model}${d.profileId ? "" : " (Method default)"}${prof.verified ? "" : " (UNVERIFIED)"}\n` +
                              `Hole X for ${Math.round(d.slideDepthCm * 10)}mm: ${pat?.length ? pat.join(", ") : "no pattern — falls back to Settings → Drilling"}\n` +
                              (prof.source ? `Source: ${prof.source}\n` : "") +
                              (prof.notes ?? "")
                            : `Universal / Settings drilling table\nHole X for ${Math.round(d.slideDepthCm * 10)}mm: ${pat?.length ? pat.join(", ") : "no pattern"}`
                        }
                      >
                        <option value="">
                          {methodProf ? `Method default · ${methodProf.brand}` : "Universal · By-hand / Settings table"}
                        </option>
                        {opts.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.brand} · {p.model}{p.verified ? "" : " ⚠"}
                          </option>
                        ))}
                      </select>
                    );
                  })()}
                  {cab.isKitchen && <Chip tone="green">Auto {autoSlideCm * 10}mm</Chip>}
                  <input
                    key={`${d.id}-hx`}
                    type="text"
                    className="inp !w-[150px] !py-1 !px-2 font-mono text-[11px]"
                    placeholder="auto"
                    defaultValue={(d.holePatternX ?? []).join(", ")}
                    onBlur={(e) => {
                      const vals = e.target.value.split(/[,\s]+/).map((s) => parseFloat(s)).filter((v) => Number.isFinite(v) && v > 0);
                      patchDrawer(r.id, col.id, d.id, { holePatternX: vals.length ? vals : undefined });
                      e.target.value = vals.length ? vals.join(", ") : "";
                    }}
                    title={`Custom slide-hole X positions in mm from the front edge (e.g. 39, 71, 167, 263) — empty uses the ${Math.round(d.slideDepthCm * 10)}mm slide pattern`}
                  />
                  <input
                    type="number"
                    className="inp !w-[74px] !py-1 !px-1.5 text-[11px]"
                    aria-label={`Drawer ${di + 1} box back deduction in millimeters`}
                    title={`Per-drawer override. Blank inherits ${boxBackDeduct}mm from the selected slide profile or Settings.`}
                    placeholder={String(boxBackDeduct)}
                    value={d.boxBackDeductOverride ?? ""}
                    onChange={(e) => patchDrawer(r.id, col.id, d.id, { boxBackDeductOverride: e.target.value === "" ? undefined : Math.round(Number(e.target.value)) })}
                  />
                  <input
                    type="number"
                    className="inp !w-[74px] !py-1 !px-1.5 text-[11px]"
                    aria-label={`Drawer ${di + 1} box depth offset in millimeters`}
                    title={`Per-drawer override. Blank inherits ${boxDepthFix}mm from the selected slide profile or Settings.`}
                    placeholder={String(boxDepthFix)}
                    value={d.boxDepthFixOverride ?? ""}
                    onChange={(e) => patchDrawer(r.id, col.id, d.id, { boxDepthFixOverride: e.target.value === "" ? undefined : Math.round(Number(e.target.value)) })}
                  />
                </>
              )}
              <label
                className={`flex items-center gap-1 cursor-pointer rounded-md border px-1.5 py-0.5 ${
                  d.frontMdf ? "border-amber-500/50 dark:border-amber-400/40 bg-amber-50 dark:bg-amber-400/10 text-amber-800 dark:text-amber-200" : "border-slate-200 dark:border-white/[0.07]"
                }`}
                title={`No MDF front is generated unless enabled · inlaid ${settings.hiddenFrontInset}mm inside`}
              >
                <input
                  type="checkbox"
                  className="chk !h-3 !w-3"
                  checked={!!d.frontMdf}
                  onChange={(e) => patchDrawer(r.id, col.id, d.id, { frontMdf: e.target.checked })}
                />
                Front MDF
              </label>
              <Btn size="sm" title="Duplicate this drawer" onClick={duplicateDrawer}><Copy size={11} /></Btn>
              <Btn size="sm" variant="danger" onClick={() => patchCol(r.id, col.id, { drawers: col.drawers.filter((x) => x.id !== d.id) })}><Trash2 size={11} /></Btn>
            </div>
            );
          })}
          <div className="flex items-center justify-between pt-0.5 gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <Btn size="sm" title="Add another drawer and keep the current bank balanced" onClick={() => patchCol(r.id, col.id, { drawers: splitDrawers(col.drawers.length + 1, r.h, col.drawers, autoSlideCm) })}>
                <Plus size={11} /> {t(lang, "drawer")}
              </Btn>
              {advanced && (
                <Btn
                  size="sm"
                  title="Duplicate the drawer above"
                  onClick={() => {
                    const source = col.drawers[col.drawers.length - 1];
                    if (!source) return;
                    patchCol(r.id, col.id, {
                      drawers: [
                        ...col.drawers,
                        {
                          ...source,
                          id: uid(),
                          frontHeight: source.frontHeight,
                          isLastDrawer: undefined,
                          yOffset: source.yOffset,
                          holePatternX: source.holePatternX ? [...source.holePatternX] : undefined,
                          profileSnapshot: source.profileSnapshot ? { ...source.profileSnapshot } : undefined,
                        },
                      ],
                    });
                  }}
                >
                  <Copy size={11} /> duplicate
                </Btn>
              )}
            </div>
            <Btn size="sm" title="Divide the row height equally" onClick={() => patchCol(r.id, col.id, { drawers: splitDrawers(col.drawers.length, r.h, col.drawers, autoSlideCm) })}>
              <ArrowDownUp size={11} /> {t(lang, "even")}
            </Btn>
            {advanced && (
              <Btn size="sm" title="Reset drawer heights to the current section size" onClick={() => patchCol(r.id, col.id, { drawers: col.drawers.map((d, index) => ({ ...d, frontHeight: Math.max(40, Math.round(r.h / Math.max(1, col.drawers.length || 1))), id: index === 0 ? d.id : uid() })) })}>
                <RefreshCw size={11} /> reset
              </Btn>
            )}
            <Chip tone={Math.abs(col.drawers.reduce((a, d) => a + d.frontHeight, 0) - r.h) < 20 ? "green" : "amber"}>
              {t(lang, "sum")} {Math.round(col.drawers.reduce((a, d) => a + d.frontHeight, 0))}/{Math.round(r.h)}
            </Chip>
          </div>
        </div>
      )}

      {/* ---- shelf placement (auto even gap · or manual Y) + hanging rail ---- */}
      {advanced && col.shelves > 0 && (
        <div className="mt-2 space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10.5px] text-ink-400">Shelves:</span>
            <Seg
              options={[{ v: "auto", l: "Auto" }, { v: "manual", l: "Manual Y" }]}
              value={col.shelfMode ?? "auto"}
              onChange={(v) =>
                patchCol(r.id, col.id, {
                  shelfMode: v as ColumnSpec["shelfMode"],
                  shelfPositions:
                    v === "manual"
                      ? manualShelfPositions(shelfZoneH, col.shelves, col.shelfPositions ?? [])
                      : col.shelfPositions ?? [],
                })
              }
            />
            <Chip tone="green">{col.shelves > 1 ? `${col.shelves} shelves` : "1 shelf"} · zone {Math.round(shelfZoneH)}mm</Chip>
          </div>
          {(col.shelfMode ?? "auto") === "manual" && (
            <div className="space-y-1">
              {manualShelfYs.slice(0, col.shelves).map((y, yi) => (
                <div key={yi} className="flex items-center gap-1.5 text-[11px] text-ink-300">
                  <span className="font-mono text-ink-500 w-4">{yi + 1}</span>
                  <Num
                    className="!w-[72px] !py-1 !px-2"
                    value={y}
                    onChange={(v) => {
                      const arr = manualShelfPositions(shelfZoneH, col.shelves, col.shelfPositions ?? []);
                      arr[yi] = Math.max(0, Math.min(Math.round(v), Math.round(shelfZoneH)));
                      patchCol(r.id, col.id, { shelfPositions: arr });
                    }}
                  />
                  <span className="text-ink-500">mm from bottom</span>
                  <span className="text-[9.5px] text-ink-600" title="Y is measured to the CENTER of the middle shelf-pin hole (the row of 3 holes)">(Y = middle hole center)</span>
                  <Btn size="sm" variant="ghost" title="Place at top" onClick={() => {
                    const arr = manualShelfPositions(shelfZoneH, col.shelves, col.shelfPositions ?? []);
                    arr[yi] = Math.round(shelfZoneH);
                    patchCol(r.id, col.id, { shelfPositions: arr });
                  }}>▲ top</Btn>
                  <Btn size="sm" variant="ghost" title="Place at bottom" onClick={() => {
                    const arr = manualShelfPositions(shelfZoneH, col.shelves, col.shelfPositions ?? []);
                    arr[yi] = 0;
                    patchCol(r.id, col.id, { shelfPositions: arr });
                  }}>▼ bottom</Btn>
                </div>
              ))}
              <p className="text-[10.5px] text-sky-700 dark:text-sky-300/85 leading-snug">
                Type the Y of each shelf in mm measured from the <b>bottom of this section</b>. Pin holes are drilled at each Y
                (2 columns × {Math.max(1, Math.round(cabS.shelfHolesPerSide))} pins per side{Math.round(cabS.shelfHolesPerSide) > 1 ? `, ${cabS.shelfHoleSpacing}mm apart` : ` at ${cabS.shelfHoleCenter}mm from edges`}).
              </p>
            </div>
          )}
        </div>
      )}

      {/* ---- decorative MDF back panel (niche back) ---- */}
      {advanced && (
        <div className="mt-2 flex items-center gap-2 flex-wrap">
          <span className="text-[10.5px] text-ink-400">Niche back:</span>
          <Seg
            options={[{ v: "off", l: "Off" }, { v: "on", l: "MDF back" }]}
            value={col.mdfBack ? "on" : "off"}
            onChange={(v) => patchCol(r.id, col.id, { mdfBack: v === "on" })}
          />
          {col.mdfBack && (
            <>
              <Num
                className="!w-[72px] !py-1 !px-2"
                value={col.mdfBackThk || settings.mdfThk}
                onChange={(v) => patchCol(r.id, col.id, { mdfBackThk: Math.max(6, Math.round(v)) })}
              />
              <span className="text-[10.5px] text-ink-400">mm thk</span>
              <Chip tone="amber">real MDF part · in front of the back panel</Chip>
            </>
          )}
        </div>
      )}

      {/* ---- hanging rail (suits / dresses) ---- */}
      <div className="mt-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10.5px] text-ink-400">Hanging:</span>
          <Seg
            options={[{ v: "off", l: "Off" }, { v: "suits", l: "Suits" }, { v: "dresses", l: "Dresses" }, { v: "double", l: "Double" }]}
            value={col.rail ?? "off"}
            onChange={(v) => patchCol(r.id, col.id, { rail: v as ColumnSpec["rail"] })}
          />
          {col.rail && col.rail !== "off" && (
            <>
              <Chip tone="amber">
                {col.rail === "suits" ? `suits rail` : col.rail === "dresses" ? `dresses rail` : `double rail`}
              </Chip>
              <Num
                className="!w-[86px] !py-1 !px-2"
                min={0}
                max={Math.max(0, Math.round(r.h))}
                value={Math.round(railH)}
                onChange={(v) => patchCol(r.id, col.id, { railHeight: Math.min(Math.max(0, Math.round(r.h)), Math.max(0, Math.round(v))) })}
              />
              <span className="text-[10.5px] text-ink-400">mm height (max {Math.round(r.h)})</span>
              <label className="flex items-center gap-1.5 cursor-pointer rounded-md border border-slate-200 dark:border-white/10 px-2 py-1 text-[11px]" title="Add shelves directly above the rail — Auto: max count with every gap ≥ the min gap from Settings; Manual: exact Y positions">
                <input type="checkbox" className="chk !h-3 !w-3" checked={!!col.railShelf} onChange={(e) => patchCol(r.id, col.id, { railShelf: e.target.checked })} />
                <span className={col.railShelf ? "text-amber-700 dark:text-amber-200" : "text-ink-300"}>Shelf above</span>
              </label>
              {!!col.railShelf && (
                <>
                  <Seg
                    options={[{ v: "auto", l: "Auto" }, { v: "manual", l: "Manual Y" }]}
                    value={railMode}
                    onChange={(v) => patchCol(r.id, col.id, { railShelfMode: v as "auto" | "manual" })}
                  />
                  {railMode === "auto" ? (
                    <Chip tone="green">
                      auto: {autoRailYs.length} shelf{autoRailYs.length === 1 ? "" : "s"} · gaps ≥ {settings.railShelfMinGap}mm
                    </Chip>
                  ) : (
                    <>
                      <span title="Number of shelves above the rail (manual mode)" className="inline-flex">
                        <Num
                          className="!w-[58px] !py-1 !px-2"
                          min={1}
                          max={10}
                          value={manualRailCount}
                          onChange={(v) => {
                            const n = Math.max(1, Math.round(v));
                            const prev = (col.shelfPositions ?? []).slice(0, manualRailCount);
                            const space = Math.max(0, r.h - railH);
                            patchCol(r.id, col.id, {
                              railShelfCount: n,
                              shelfPositions: Array.from({ length: n }, (_, k) => prev[k] ?? railH + (space * (k + 1)) / (n + 1)),
                            });
                          }}
                        />
                      </span>
                      <span className="text-[10.5px] text-ink-400">shelves</span>
                    </>
                  )}
                </>
              )}
              {railMode === "manual" && !!col.railShelf && (
                <div className="w-full pl-5 space-y-1">
                  {manualRailYs.map((y, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-ink-500 w-8">Y{i + 1}</span>
                      <Num
                        className="!w-[74px] !py-0.5 !px-2"
                        min={0}
                        value={Math.round(y)}
                        onChange={(v) =>
                          patchCol(r.id, col.id, {
                            shelfPositions: manualRailYs.map((yy, k) => (k === i ? Math.max(0, Math.round(v)) : yy)),
                          })
                        }
                      />
                      <span className="text-[10px] text-ink-400">
                        mm from bottom · gap {Math.round(y - (i === 0 ? railH : manualRailYs[i - 1]))}mm
                        {Math.round(y - (i === 0 ? railH : manualRailYs[i - 1])) < settings.railShelfMinGap ? (
                          <span className="text-red-700 dark:text-red-300/90"> (tight)</span>
                        ) : null}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {col.door && !hasDr && (
        <div className="mt-2 space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <Seg options={[{ v: "overlay", l: "Overlay" }, { v: "inset", l: "Inset" }]} value={col.door.style} onChange={(v) => patchDoor(r.id, col.id, { style: v as DoorSpec["style"] })} />
            {col.door.type === "single" && (
              <Seg options={[{ v: "left", l: "Hinge L" }, { v: "right", l: "Hinge R" }]} value={col.door.swing} onChange={(v) => patchDoor(r.id, col.id, { swing: v as DoorSpec["swing"] })} />
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Seg
              options={[{ v: "mdf", l: "MDF" }, { v: "poly", l: "Plywood" }, { v: "glass", l: "Glass / Alu" }]}
              value={col.door.material}
              onChange={(v) => patchDoor(r.id, col.id, { material: v as DoorSpec["material"] })}
            />
            {col.door.material === "mdf" && (
              <Seg
                options={[{ v: "white", l: "White" }, { v: "oak", l: "Oak" }]}
                value={col.door.finish ?? settings.mdfFinish ?? "white"}
                onChange={(v) => patchDoor(r.id, col.id, { finish: v as DoorSpec["finish"] })}
              />
            )}
            {/* MDF thickness comes from the system defaults — no manual override */}
            <Chip>{col.door.material === "glass" ? "Glass + aluminum — no cut part" : col.door.material === "mdf" ? `MDF ${settings.mdfThk}mm` : `Plywood ${settings.bodyThk}mm`}</Chip>
          </div>
          {advanced && (
            <>
              <div className="flex items-center gap-2 flex-wrap">
                {col.door.type !== "sliding" && (
                  <select className="inp !w-[170px] !py-1 text-[11px]" value={col.door.hingeBrand} onChange={(e) => patchDoor(r.id, col.id, { hingeBrand: e.target.value })}>
                    {HINGE_BRANDS.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                )}
                <span className="text-[10.5px] text-ink-400">Actual:</span>
                <Chip tone="amber">{doorDim ? `${Math.round(doorDim.w)} × ${Math.round(doorDim.h)}mm${(col.door.wOverride||col.door.hOverride)?" (override)":" (auto)"}` : "—"}</Chip>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10.5px] text-ink-400">Override W:</span>
                <Num className="!w-[74px] !py-1 !px-2" min={0} value={col.door.wOverride ?? 0} onChange={(v)=> patchDoor(r.id,col.id,{ wOverride: v>0? Math.round(v): undefined })} />
                <span className="text-[10.5px] text-ink-400">H:</span>
                <Num
                  className="!w-[74px] !py-1 !px-2"
                  min={0}
                  value={col.door.hOverride ?? 0}
                  onChange={(v) => patchDoor(r.id, col.id, { hOverride: v > 0 ? Math.round(v) : undefined })}
                />
                <span className="text-[10px] text-ink-500">mm · 0 = auto</span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10.5px] text-ink-400">Hinges:</span>
                <select
                  className="inp !w-[86px] !py-1 !px-1.5 text-[11px]"
                  title="Number of universal 35mm hinges — Auto: <900→2 · 900-1799→3 · 1800-2399→4 · 2400-2999→5 · ≥3000→6. Cups 140mm from top & bottom."
                  value={col.door.hingeCount ?? ""}
                  onChange={(e) => patchDoor(r.id, col.id, { hingeCount: e.target.value ? Number(e.target.value) : undefined })}
                >
                  <option value="">Auto</option>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
                <Chip tone={col.door.hingeCount ? "cyan" : "green"}>
                  {col.door.hingeCount ? `${col.door.hingeCount} hinges · manual` : `Auto — ${autoHinges} hinges`}
                </Chip>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <label
                  className="flex items-center gap-1.5 cursor-pointer rounded-md border border-slate-200 dark:border-white/15 px-2 py-1 text-[11px]"
                  title="One long door spanning the WHOLE cabinet height (all rows / all stacked boxes) instead of just this row"
                >
                  <input type="checkbox" className="chk !h-3 !w-3" checked={!!col.door.full} onChange={(e) => patchDoor(r.id, col.id, { full: e.target.checked })} />
                  <span className={col.door.full ? "text-amber-700 dark:text-amber-200" : "text-ink-300"}>Full height</span>
                </label>
                {col.door.full && (
                  <Chip tone="amber">spans the whole cabinet — one long door part{stackOn(cab) ? " across all boxes" : ""}</Chip>
                )}
              </div>
            </>
          )}

          {col.door.material !== "glass" && (() => {
            const routed = col.door.routedProfile ?? ROUTED_DOOR_PRESETS[0].defaults;
            const previewW = Math.max(120, Math.round(doorDim?.w ?? 400));
            const previewH = Math.max(120, Math.round(doorDim?.h ?? 716));
            const routedPaths = generateRoutedDoorToolpaths(previewW, previewH, settings.mdfThk, routed);
            const setRouted = (patch: Partial<RoutedDoorConfig>) =>
              patchDoor(r.id, col.id, { routedProfile: { ...routed, ...patch } });
            return (
              <div className="rounded-md border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-ink-900/50 p-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[10.5px] font-semibold text-ink-300">CNC Door Profile</span>
                  <select
                    aria-label="Routed door profile"
                    className="inp !w-[165px] !py-1 !px-1.5 text-[11px]"
                    value={routed.kind}
                    onChange={(e) => {
                      const kind = e.target.value as RoutedDoorProfileKind;
                      const preset = ROUTED_DOOR_PRESETS.find((p) => p.kind === kind);
                      patchDoor(r.id, col.id, {
                        routedProfile: preset
                          ? { ...preset.defaults }
                          : { kind, stileWidthMm: 55, railWidthMm: 55, pocketDepthMm: 5, vGroovePitchMm: 100, jPullSide: "top" },
                      });
                    }}
                  >
                    {ROUTED_DOOR_PRESETS.map((p) => (
                      <option key={p.kind} value={p.kind}>{p.name}</option>
                    ))}
                    <option value="custom">Custom Parametric Contour</option>
                  </select>
                </div>
                {routed.kind !== "flat" && (
                  <div className="flex items-center gap-2 flex-wrap pt-1">
                    <svg
                      width="52"
                      height="74"
                      viewBox={`0 0 ${previewW} ${previewH}`}
                      className="shrink-0 rounded border border-slate-300 dark:border-white/15 bg-white dark:bg-[#09111e]"
                      aria-label={`Preview of ${routed.kind} door profile`}
                    >
                      <rect x={2} y={2} width={previewW - 4} height={previewH - 4} fill="none" stroke="#64748b" strokeWidth={Math.max(4, previewW * 0.02)} />
                      {routedPaths.map((tp) => {
                        const pts = tp.points.map(([px, py]) => `${px},${previewH - py}`).join(" ");
                        return tp.closed ? (
                          <polygon key={tp.id} points={pts} fill="rgba(14,165,233,0.14)" stroke="#0284c7" strokeWidth={Math.max(4, previewW * 0.025)} />
                        ) : (
                          <polyline key={tp.id} points={pts} fill="none" stroke="#0284c7" strokeWidth={Math.max(4, previewW * 0.025)} />
                        );
                      })}
                    </svg>
                    <div className="flex-1 min-w-[160px] grid grid-cols-2 gap-1.5 text-[10px] text-ink-400">
                      <label className="flex items-center gap-1">
                        <span>Stile</span>
                        <Num className="!w-[56px] !py-0.5 !px-1.5" min={20} max={150} value={routed.stileWidthMm} onChange={(v) => setRouted({ stileWidthMm: v })} />
                      </label>
                      <label className="flex items-center gap-1">
                        <span>Rail</span>
                        <Num className="!w-[56px] !py-0.5 !px-1.5" min={20} max={150} value={routed.railWidthMm} onChange={(v) => setRouted({ railWidthMm: v })} />
                      </label>
                      <label className="flex items-center gap-1">
                        <span>Depth</span>
                        <Num className="!w-[56px] !py-0.5 !px-1.5" min={1} max={15} step={0.5} value={routed.pocketDepthMm} onChange={(v) => setRouted({ pocketDepthMm: v })} />
                      </label>
                      {routed.kind === "v_groove_vertical" && (
                        <label className="flex items-center gap-1">
                          <span>Pitch</span>
                          <Num className="!w-[56px] !py-0.5 !px-1.5" min={35} max={300} value={routed.vGroovePitchMm} onChange={(v) => setRouted({ vGroovePitchMm: v })} />
                        </label>
                      )}
                      {routed.kind === "j_pull" && (
                        <label className="flex items-center gap-1">
                          <span>Pull</span>
                          <select className="inp !w-[68px] !py-0.5 !px-1 text-[10px]" value={routed.jPullSide} onChange={(e) => setRouted({ jPullSide: e.target.value as RoutedDoorConfig["jPullSide"] })}>
                            <option value="top">Top</option>
                            <option value="bottom">Bottom</option>
                            <option value="left">Left</option>
                            <option value="right">Right</option>
                          </select>
                        </label>
                      )}
                      <span className="col-span-2 text-[9.5px] text-ink-500">
                        {routedPaths.length} CNC pass{routedPaths.length === 1 ? "" : "es"} · {Math.round(previewW)}×{Math.round(previewH)}mm
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {(() => {
            const activeDoorStyle = resolveUnifiedDoorStyle(col.door, settings);
            const vh = resolveVisualDoorHandleConfig(col.door, settings);
            const setVh = (patch: Partial<VisualDoorHandleConfig>) =>
              patchDoor(r.id, col.id, { visualHandle: { ...vh, ...patch } });
            const eng = resolveDecorativeEngraving(col.door);
            const setEng = (patch: Partial<DecorativeEngravingConfig>) =>
              patchDoor(r.id, col.id, { decorativeEngraving: { ...eng, ...patch } });
            const bfg = resolveBlackFrameGlass(col.door);
            const setBfg = (patch: Partial<BlackFrameGlassConfig>) =>
              patchDoor(r.id, col.id, { blackFrameGlass: { ...bfg, ...patch } });

            return (
              <div className="rounded-md border border-sky-500/35 bg-sky-50/50 dark:bg-sky-500/[0.06] p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-ink-100">Door Style</span>
                    <span className="text-[9.5px] font-medium text-sky-800 dark:text-sky-300/90">
                      (Presentation only — zero CNC changes)
                    </span>
                  </div>
                  <Chip tone={activeDoorStyle === "standard-mdf" ? undefined : "cyan"}>
                    {UNIFIED_DOOR_STYLE_OPTIONS.find((o) => o.id === activeDoorStyle)?.shortLabel}
                  </Chip>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
                  {UNIFIED_DOOR_STYLE_OPTIONS.map((opt) => {
                    const selected = activeDoorStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        title={opt.description}
                        aria-pressed={selected}
                        onClick={() => {
                          const next = applyUnifiedDoorStyle(col.door!, opt.id, settings);
                          patchDoor(r.id, col.id, {
                            blackFrameGlass: next.blackFrameGlass,
                            decorativeEngraving: next.decorativeEngraving,
                            visualHandle: next.visualHandle,
                          });
                        }}
                        className={`rounded-[5px] border px-2 py-1.5 text-left transition-colors ${
                          selected
                            ? "border-sky-600 bg-sky-600 text-white shadow-sm"
                            : "border-slate-300 dark:border-white/[0.14] bg-white/80 dark:bg-ink-900/50 text-ink-200 hover:border-sky-400"
                        }`}
                      >
                        <div className="text-[10.5px] font-bold leading-tight">{opt.shortLabel}</div>
                        <div className={`text-[9px] leading-tight mt-0.5 ${selected ? "text-sky-100" : "text-ink-400"}`}>
                          {opt.id === "standard-mdf"
                            ? "Clean panel"
                            : opt.id === "black-frame-glass"
                              ? "Alu frame + tint"
                              : opt.id === "engraved-mdf"
                                ? "Lines / Fluted"
                                : "C-channel pull"}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {activeDoorStyle === "standard-mdf" && (
                  <div className="rounded border border-slate-200 dark:border-white/[0.08] bg-white/70 dark:bg-ink-900/40 px-2.5 py-1.5 text-[10.5px] text-ink-300 flex items-center justify-between gap-2 flex-wrap">
                    <span>{describeDoorStyle(col.door, settings)}</span>
                    <span className="text-[9.5px] text-ink-400">No visual overlays active</span>
                  </div>
                )}

                {activeDoorStyle === "black-frame-glass" && (
                  <div className="rounded border border-slate-400/40 bg-white/80 dark:bg-ink-900/50 p-2 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold text-ink-200">
                      <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#14171c] border border-slate-500" />
                      <span>Black Aluminum Frame &amp; Tinted Glass</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 text-[10px] text-ink-300">
                      <label className="flex flex-col gap-0.5">
                        <span>Frame mm</span>
                        <Num className="!py-0.5 !px-1.5" min={12} max={80} value={bfg.frameWidthMm} onChange={(v) => setBfg({ frameWidthMm: Math.round(v) })} />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span>Opacity %</span>
                        <Num className="!py-0.5 !px-1.5" min={10} max={95} value={Math.round(bfg.glassOpacity * 100)} onChange={(v) => setBfg({ glassOpacity: Math.max(0.1, Math.min(0.95, v / 100)) })} />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span>Glass tint</span>
                        <input
                          type="color"
                          className="h-6 w-full cursor-pointer rounded border border-slate-300 dark:border-white/[0.15] bg-transparent p-0"
                          value={bfg.glassTint}
                          onChange={(e) => setBfg({ glassTint: e.target.value })}
                        />
                      </label>
                    </div>
                  </div>
                )}

                {activeDoorStyle === "engraved-mdf" && (
                  <div className="rounded border border-slate-300 dark:border-white/[0.12] bg-white/80 dark:bg-ink-900/50 p-2 space-y-1.5">
                    {col.door.material !== "mdf" && (
                      <div className="text-[10px] text-amber-700 dark:text-amber-300">
                        Switch door material to MDF to display engraved grooves on the 3D panel.
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Seg
                        options={[{ v: "lines", l: "Lines" }, { v: "fluted", l: "Fluted" }, { v: "miter-frame", l: "Miter Frame" }]}
                        value={eng.pattern}
                        onChange={(v) => setEng({ pattern: v as DecorativeEngravingConfig["pattern"] })}
                      />
                      {eng.pattern !== "miter-frame" && (
                        <Seg
                          options={[{ v: "vertical", l: "Vertical" }, { v: "horizontal", l: "Horizontal" }]}
                          value={eng.orientation}
                          onChange={(v) => setEng({ orientation: v as DecorativeEngravingConfig["orientation"] })}
                        />
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px] text-ink-300">
                      <label className="flex flex-col gap-0.5">
                        <span>Spacing mm</span>
                        <Num className="!py-0.5 !px-1.5" min={14} max={260} value={eng.spacingMm} onChange={(v) => setEng({ spacingMm: Math.round(v) })} />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span>Groove W</span>
                        <Num className="!py-0.5 !px-1.5" min={3} max={30} value={eng.grooveWidthMm} onChange={(v) => setEng({ grooveWidthMm: Math.round(v) })} />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span>Depth vis</span>
                        <Num className="!py-0.5 !px-1.5" min={1} max={12} value={eng.grooveDepthMm} onChange={(v) => setEng({ grooveDepthMm: Math.round(v) })} />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span>Edge mm</span>
                        <Num className="!py-0.5 !px-1.5" min={10} max={200} value={eng.edgeOffsetMm} onChange={(v) => setEng({ edgeOffsetMm: Math.round(v) })} />
                      </label>
                    </div>
                  </div>
                )}

                {activeDoorStyle === "finger-pull-mdf" && (
                  <div className="rounded border border-amber-500/35 bg-amber-50/60 dark:bg-amber-500/[0.08] p-2 space-y-1.5">
                    {col.door.material !== "mdf" && (
                      <div className="text-[10px] text-amber-800 dark:text-amber-300">
                        Switch door material to MDF to render the integrated finger pull.
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-1">
                      {([
                        { v: "recessed", l: "Concave C-Channel" },
                        { v: "engraved", l: "Groove Slot (12mm)" },
                      ] as const).map((opt) => (
                        <button
                          key={opt.v}
                          type="button"
                          onClick={() => setVh({ style: opt.v })}
                          className={`rounded-[4px] border py-1 px-1.5 text-[10px] font-semibold whitespace-nowrap transition-colors ${
                            vh.style === opt.v
                              ? "border-amber-600 bg-amber-500 text-slate-950"
                              : "border-slate-300 dark:border-white/[0.12] text-ink-300 hover:text-ink-100"
                          }`}
                        >
                          {opt.l}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px] text-ink-300">
                      <label className="flex flex-col gap-0.5">
                        <span>Length mm</span>
                        <Num className="!py-0.5 !px-1.5" min={80} max={1200} value={vh.lengthMm} onChange={(v) => setVh({ lengthMm: Math.round(v) })} />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span>Floor Y mm</span>
                        <Num className="!py-0.5 !px-1.5" min={0} max={2000} value={vh.bottomFromFloorMm} onChange={(v) => setVh({ bottomFromFloorMm: Math.round(v) })} />
                      </label>
                      {vh.style === "engraved" && (
                        <>
                          <label className="flex flex-col gap-0.5">
                            <span>Edge offset</span>
                            <Num className="!py-0.5 !px-1.5" min={15} max={250} value={vh.edgeOffsetMm} onChange={(v) => setVh({ edgeOffsetMm: Math.round(v) })} />
                          </label>
                          <label className="flex flex-col gap-0.5">
                            <span>Bit Ø mm</span>
                            <Num className="!py-0.5 !px-1.5" min={6} max={28} value={vh.bitDiaMm} onChange={(v) => setVh({ bitDiaMm: Math.round(v) })} />
                          </label>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap text-[10px] text-ink-300">
                      <Seg
                        options={[{ v: "vertical", l: "Vertical" }, { v: "horizontal", l: "Horizontal" }]}
                        value={vh.orientation}
                        onChange={(v) => setVh({ orientation: v as VisualDoorHandleConfig["orientation"] })}
                      />
                      {vh.style === "engraved" && (
                        <Seg
                          options={[{ v: "ball-nose", l: "Ball-nose" }, { v: "u-channel", l: "U-Channel" }]}
                          value={vh.grooveProfile}
                          onChange={(v) => setVh({ grooveProfile: v as VisualDoorHandleConfig["grooveProfile"] })}
                        />
                      )}
                    </div>
                    {vh.style === "recessed" && (
                      <div className="space-y-1">
                        <span className="text-[9.5px] text-ink-400">Handle finish</span>
                        <div className="flex flex-wrap gap-1">
                          {(Object.keys(INTEGRATED_HANDLE_FINISHES) as IntegratedHandleFinish[]).map((fk) => {
                            const meta = INTEGRATED_HANDLE_FINISHES[fk];
                            const active = (vh.finish ?? "match") === fk;
                            return (
                              <button
                                key={fk}
                                type="button"
                                onClick={() => setVh({ finish: fk })}
                                className={`inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5 text-[9.5px] font-semibold transition-colors ${
                                  active
                                    ? "border-amber-600 bg-amber-500/20 text-amber-900 dark:text-amber-100"
                                    : "border-slate-300 dark:border-white/[0.12] text-ink-300"
                                }`}
                              >
                                <span
                                  className="inline-block h-2.5 w-2.5 rounded-full border border-slate-400/60"
                                  style={{ backgroundColor: meta.color }}
                                />
                                {meta.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* column → row split: stacked sub-rows, each splittable into columns again */}
      {(col.rows ?? []).length > 0 && (
        <div className="mt-2.5 rounded-md border border-cyan-500/30 dark:border-cyan-400/25 bg-cyan-50/60 dark:bg-cyan-400/[0.05] p-2 space-y-1.5">
          <div className="flex items-center gap-2">
            <Chip tone="cyan">column → rows</Chip>
            <span className="text-[10.5px] text-ink-400">heights are relative shares of this column</span>
          </div>
          {(col.rows ?? []).map((sr, sri) => {
            const setSubRows = (fn: (rows: RowSpec[]) => RowSpec[]) => patchCol(r.id, col.id, { rows: fn(col.rows ?? []) });
            return (
              <div key={sr.id} className="rounded border border-slate-200 dark:border-white/[0.06] bg-white dark:bg-ink-850/70 p-1.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-mono text-[10.5px] text-ink-500 w-9">R{sri + 1}</span>
                  <Num
                    className="!w-[70px] !py-1 !px-2"
                    value={sr.h}
                    onChange={(v) => setSubRows((rs) => rs.map((x) => (x.id === sr.id ? { ...x, h: Math.max(1, v) } : x)))}
                  />
                  <Btn
                    size="sm"
                    title="Split this sub-row into columns"
                    onClick={() => setSubRows((rs) => rs.map((x) => (x.id === sr.id ? { ...x, columns: [...x.columns, mkColumn()] } : x)))}
                  >
                    <Columns3 size={11} /> col
                  </Btn>
                  <Chip>{sr.columns.length} col</Chip>
                  <Btn size="sm" variant="danger" className="ml-auto" onClick={() => setSubRows((rs) => rs.filter((x) => x.id !== sr.id))}>
                    <Trash2 size={10} />
                  </Btn>
                </div>
                <div className="mt-1.5 space-y-1">
                  {sr.columns.map((sc, sci) => {
                    const patchSubCol = (patch: Partial<ColumnSpec>) =>
                      setSubRows((rs) =>
                        rs.map((x) => (x.id === sr.id ? { ...x, columns: x.columns.map((y) => (y.id === sc.id ? { ...y, ...patch } : y)) } : x)),
                      );
                    const k = sc.fixed ? "fixed" : sc.drawers.length > 0 ? "drawers" : sc.door ? "door" : sc.shelves > 0 ? "shelves" : "open";
                    return (
                      <div key={sc.id} className="flex items-center gap-1.5 text-[11px] text-ink-300 flex-wrap">
                        <span className="font-mono text-ink-500 w-8">C{sci + 1}</span>
                        <Num className="!w-[62px] !py-1 !px-2" value={sc.width} onChange={(v) => patchSubCol({ width: Math.max(0, v) })} />
                        <select
                          className="inp !w-[100px] !py-1 !px-1.5 text-[11px]"
                          value={k}
                          onChange={(e) => {
                            const v = e.target.value;
                            if (v === "open") patchSubCol({ fixed: false, door: null, drawers: [], shelves: 0 });
                            else if (v === "shelves") patchSubCol({ fixed: false, door: null, drawers: [], shelves: 1 });
                            else if (v === "drawers") patchSubCol({ fixed: false, door: null, shelves: 0, drawers: [mkDrawer(180, { slideDepthCm: autoSlideCm })] });
                            else if (v === "fixed") patchSubCol({ fixed: true, door: null, drawers: [], shelves: 0 });
                            else patchSubCol({ fixed: false, drawers: [], door: mkDoor("single", { mdfThk: settings.mdfThk }) });
                          }}
                        >
                          <option value="open">None (empty)</option>
                          <option value="shelves">Shelves</option>
                          <option value="drawers">Drawer</option>
                          <option value="door">Door</option>
                          <option value="fixed">Fixed</option>
                        </select>
                        {k === "shelves" && (
                          <Num className="!w-[52px] !py-1 !px-2" value={sc.shelves} onChange={(v) => patchSubCol({ shelves: Math.max(0, Math.round(v)) })} />
                        )}
                        {sr.columns.length > 1 && (
                          <Btn
                            size="sm"
                            variant="danger"
                            onClick={() => setSubRows((rs) => rs.map((x) => (x.id === sr.id ? { ...x, columns: x.columns.filter((y) => y.id !== sc.id) } : x)))}
                          >
                            <Trash2 size={10} />
                          </Btn>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* hidden drawer → splitter above it, then empty space or shelves */}
      {hasHidden && (
        <div className="mt-2 rounded-md border border-cyan-500/30 dark:border-cyan-400/25 bg-cyan-50/60 dark:bg-cyan-400/[0.05] p-2 space-y-1.5">
          <label className="flex items-center gap-1.5 text-[11px] text-ink-200 cursor-pointer">
            <input
              type="checkbox"
              className="chk !h-3.5 !w-3.5"
              checked={!!col.splitter}
              onChange={(e) => patchCol(r.id, col.id, { splitter: e.target.checked, splitterShelves: e.target.checked ? col.splitterShelves ?? 0 : 0 })}
            />
            Splitter above the drawer
          </label>
          {col.splitter && (
            <div className="flex items-center gap-2 flex-wrap pl-5">
              <span className="text-[10.5px] text-ink-400">Space above:</span>
              <Seg
                options={[{ v: "none", l: "None (empty)" }, { v: "shelves", l: "Shelves" }]}
                value={(col.splitterShelves ?? 0) > 0 ? "shelves" : "none"}
                onChange={(v) => patchCol(r.id, col.id, { splitterShelves: v === "shelves" ? Math.max(1, col.splitterShelves ?? 1) : 0 })}
              />
              {(col.splitterShelves ?? 0) > 0 && (
                <Num
                  className="!w-[58px] !py-1 !px-2"
                  value={col.splitterShelves ?? 1}
                  onChange={(v) => patchCol(r.id, col.id, { splitterShelves: Math.max(1, Math.round(v)) })}
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* hidden drawer → the inner box sits inside the cabinet, so an MDF door can cover it */}
      {hasHidden && (
        <div className="mt-2 flex items-center gap-2 flex-wrap rounded-md border border-amber-500/30 dark:border-amber-400/25 bg-amber-50/60 dark:bg-amber-400/[0.06] p-2">
          <span className="text-[10.5px] text-amber-800 dark:text-amber-200/90">{t(lang, "hidden")} → {t(lang, "door")}</span>
          <select
            className="inp !w-[128px] !py-1 !px-1.5 text-[11px]"
            value={col.door ? frontOf(col) : "open"}
            onChange={(e) => {
              const v = e.target.value;
              patchCol(r.id, col.id, { door: v === "open" ? null : { ...doorFromFront(v, settings), material: "mdf" } });
            }}
          >
            {HIDDEN_DOORS.map((o) => (
              <option key={o.v} value={o.v}>{o.l}</option>
            ))}
          </select>
          {col.door && <Chip tone="green">MDF {settings.mdfThk}mm</Chip>}
        </div>
      )}

      {/* sub-sections — drawers / shelves / fixed panels (no doors) */}
      {showSub && (
        <div className="mt-2.5 rounded-md border border-slate-200 dark:border-white/[0.05] bg-slate-50/80 dark:bg-ink-900/60 p-2 space-y-1.5">
          <p className="text-[10.5px] text-ink-400">{t(lang, "subHint")}</p>
          {(col.sub ?? []).map((sub, si) => {
            const setSub = (patch: Partial<ColumnSpec>) =>
              patchCol(r.id, col.id, { sub: (col.sub ?? []).map((x) => (x.id === sub.id ? { ...x, ...patch } : x)) });
            const kind = sub.fixed ? "fixed" : sub.drawers.length > 0 ? "drawers" : sub.shelves > 0 ? "shelves" : "open";
            return (
              <div key={sub.id} className="rounded border border-slate-200 dark:border-white/[0.05] bg-white dark:bg-ink-850/70 p-1.5">
                <div className="flex items-center gap-1.5 text-[11px] flex-wrap">
                  <span className="font-mono text-ink-500 w-9">C{ci + 1}.{si + 1}</span>
                  <select
                    className="inp !w-[104px] !py-1 !px-1.5 text-[11px]"
                    value={kind}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === "open") setSub({ fixed: false, door: null, drawers: [], shelves: 0 });
                      else if (v === "shelves") setSub({ fixed: false, door: null, drawers: [], shelves: 1 });
                      else if (v === "drawers") setSub({ fixed: false, door: null, shelves: 0, drawers: [mkDrawer(Math.max(120, Math.round(r.h / Math.max(1, (col.sub ?? []).length))), { slideDepthCm: autoSlideCm })] });
                      else setSub({ fixed: true, door: null, drawers: [], shelves: 0 });
                    }}
                  >
                    <option value="open">{t(lang, "open")}</option>
                    <option value="shelves">{t(lang, "shelves")}</option>
                    <option value="drawers">{t(lang, "drawers")}</option>
                    <option value="fixed">{t(lang, "fixed")}</option>
                  </select>
                  {kind === "shelves" && (
                    <>
                      <Num className="!w-[58px] !py-1 !px-2" value={sub.shelves} onChange={(v) => setSub({ shelves: Math.max(0, Math.round(v)) })} />
                      <Btn
                        size="sm"
                        title="Auto shelf count for this sub-section"
                        onClick={() => setSub({ shelves: recommendedShelves(r.h / Math.max(1, (col.sub ?? []).length), cabS) })}
                      >
                        {t(lang, "auto")}
                      </Btn>
                      <Chip>
                        {t(lang, "gap")}{" "}
                        {Math.round(shelfGap(r.h / Math.max(1, (col.sub ?? []).length), Math.max(1, sub.shelves), cabS))}mm
                      </Chip>
                      <Chip>{Math.round(Math.max(0, (lay?.w ?? 0) - cabS.shelfIncrease))}mm</Chip>
                    </>
                  )}
                  <Btn size="sm" variant="danger" className="ml-auto" onClick={() => patchCol(r.id, col.id, { sub: (col.sub ?? []).filter((x) => x.id !== sub.id) })}>
                    <Trash2 size={10} />
                  </Btn>
                </div>
                {kind === "drawers" && (
                  <div className="mt-1.5 space-y-1">
                    {sub.drawers.map((d, di) => (
                      <div key={d.id} className="flex items-center gap-1.5 text-[11px] text-ink-300">
                        <span className="font-mono text-ink-500 w-4">{di + 1}</span>
                        <Num className="!w-[70px] !py-1 !px-2" value={d.frontHeight} onChange={(v) => setSub({ drawers: sub.drawers.map((x) => (x.id === d.id ? { ...x, frontHeight: v } : x)) })} />
                        <label className="flex items-center gap-1 cursor-pointer rounded-md border border-slate-200 dark:border-white/[0.07] px-1.5 py-0.5">
                          <input
                            type="checkbox"
                            className="chk !h-3 !w-3"
                            checked={d.hidden}
                            onChange={(e) =>
                              setSub({
                                drawers: sub.drawers.map((x) =>
                                  x.id === d.id
                                    ? {
                                        ...x,
                                        hidden: e.target.checked,
                                        ...(e.target.checked && cab.isKitchen && !x.hiddenDeductMode ? { hiddenDeductMode: "full" as const } : {}),
                                      }
                                    : x,
                                ),
                              })
                            }
                          />
                          {t(lang, "hidden")}
                        </label>
                        {cab.isKitchen && d.hidden && (
                          <div className="inline-flex rounded-md border border-sky-500/35 overflow-hidden">
                            {(["full", "half"] as const).map((hm) => {
                              const active = (d.hiddenDeductMode ?? "full") === hm;
                              const mm = hm === "half" ? 25 : (settings.kitchenDrawerHiddenExtra ?? 50);
                              return (
                                <button
                                  key={hm}
                                  type="button"
                                  onClick={() => setSub({ drawers: sub.drawers.map((x) => (x.id === d.id ? { ...x, hiddenDeductMode: hm } : x)) })}
                                  className={`px-1.5 py-0.5 text-[9.5px] font-semibold transition-colors ${
                                    active
                                      ? "bg-sky-600 text-white dark:bg-sky-500"
                                      : "bg-white dark:bg-ink-900 text-ink-400 hover:text-ink-200"
                                  }`}
                                >
                                  {hm === "full" ? `FULL HIDDEN −${mm}` : `HALF HIDDEN −${mm}`}
                                </button>
                              );
                            })}
                          </div>
                        )}
                        {cab.isKitchen && (() => {
                          const isLast = isLastDrawerSelected(sub.drawers, di);
                          const resolvedY = Math.round(effectiveDrawerHoleY(d, sub.drawers, true, di, settings, cab));
                          return (
                            <button
                              type="button"
                              onClick={() => setSub({ drawers: toggleDrawerLastRule(sub.drawers, d.id) })}
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                                isLast
                                  ? "border-amber-500/60 dark:border-amber-400/50 bg-amber-100 dark:bg-amber-400/15 text-amber-900 dark:text-amber-200 hover:bg-amber-200/80"
                                  : "border-slate-300 dark:border-white/[0.12] bg-slate-50 dark:bg-white/[0.04] text-ink-300 hover:bg-slate-100 dark:hover:bg-white/[0.08]"
                              }`}
                              title="Click to toggle whether this kitchen drawer uses the Last-Drawer Y offset or the Standard Y offset."
                            >
                              <span>{isLast ? "Last Drawer" : "Standard"}</span>
                              <span className="font-mono tabular-nums opacity-80">· Y{resolvedY}</span>
                            </button>
                          );
                        })()}
                        <select
                          className="inp !w-[80px] !py-1 !px-1.5 text-[11px]"
                          value={cab.isKitchen ? autoSlideCm : d.slideDepthCm}
                          onChange={(e) => setSub({ drawers: sub.drawers.map((x) => (x.id === d.id ? { ...x, slideDepthCm: parseInt(e.target.value) } : x)) })}
                          disabled={cab.isKitchen}
                          title={cab.isKitchen ? "Kitchen slide length is automatic from carcass depth (460–500mm: 450mm; over 500mm: 500mm)" : "Slide depth — the X hole pattern follows this depth"}
                        >
                          {AVAILABLE_DRAWER_DEPTHS.map((cm) => <option key={cm} value={cm}>{cm * 10}mm</option>)}
                        </select>
                        <label
                          className={`flex items-center gap-1 cursor-pointer rounded-md border px-1.5 py-0.5 ${
                            d.frontMdf ? "border-amber-500/50 dark:border-amber-400/40 bg-amber-50 dark:bg-amber-400/10 text-amber-800 dark:text-amber-200" : "border-slate-200 dark:border-white/[0.07]"
                          }`}
                          title="No MDF front unless enabled"
                        >
                          <input
                            type="checkbox"
                            className="chk !h-3 !w-3"
                            checked={!!d.frontMdf}
                            onChange={(e) => setSub({ drawers: sub.drawers.map((x) => (x.id === d.id ? { ...x, frontMdf: e.target.checked } : x)) })}
                          />
                          Front MDF
                        </label>
                        <Btn size="sm" variant="danger" onClick={() => setSub({ drawers: sub.drawers.filter((x) => x.id !== d.id) })}><Trash2 size={10} /></Btn>
                      </div>
                    ))}
                    <Btn size="sm" onClick={() => setSub({ drawers: [...sub.drawers, mkDrawer(sub.drawers.at(-1)?.frontHeight ?? 180, { slideDepthCm: autoSlideCm })] })}>
                      <Plus size={10} /> {t(lang, "drawer")}
                    </Btn>
                  </div>
                )}
              </div>
            );
          })}
          <Btn size="sm" onClick={() => patchCol(r.id, col.id, { sub: [...(col.sub ?? []), mkColumn({ shelves: 1 })] })}>
            <Plus size={11} /> {t(lang, "addSub")}
          </Btn>
        </div>
      )}

      {!proMode && (
        <div className="mt-2 border-t border-slate-200 dark:border-white/[0.05] pt-1.5 flex items-center justify-end">
          <button
            type="button"
            onClick={() => setShowCncCols((v) => !v)}
            className="inline-flex items-center gap-1 text-[10.5px] text-ink-400 hover:text-sky-700 dark:hover:text-sky-300"
          >
            {showCncCols ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            {showCncCols ? "Hide CNC & slide overrides" : "CNC, slide & manual overrides"}
          </button>
        </div>
      )}
    </div>
  );
}
