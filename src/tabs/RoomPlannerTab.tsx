import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch, DragEvent, SetStateAction } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Box,
  Camera,
  Check,
  Columns2,
  DoorOpen,
  Download,
  Eye,
  EyeOff,
  Factory,
  FileText,
  LayoutGrid,
  Magnet,
  Maximize2,
  MousePointer2,
  Palette,
  PenTool,
  Redo2,
  Ruler,
  Square,
  SquareSplitHorizontal,
  Undo2,
  View,
  X,
} from "lucide-react";
import type { Cabinet, Customer, ProjectInfo, RoomConfig, Settings } from "../types";
import { Btn, Num } from "../components/ui";
import {
  clientPresentationPackHtml,
  frontElevationSvg,
  openPrintWindow,
  svgToPngDataUrl,
} from "../lib/export";
import { wallElevationPdfHtml } from "../lib/workshopPdfs";
import { ThreeCanvas } from "../components/ThreeCanvas";
import {
  CATALOG_DRAG_MIME,
  buildFromCatalogPreset,
  findCatalogPreset,
  type CatalogDragPayload,
} from "../lib/catalog";
import { duplicateCabinet, nextCopyName } from "../lib/defaults";
import { migrateRoomConfig } from "../lib/polyboard";
import {
  autoArrangeRoomCabinets,
  cabinetFootprint,
  createLShapeRoom,
  createRectangularRoom,
  createUShapeRoom,
  detectClosedRoomLoop,
  detectRoomIssuesExtended,
  findRoomPlacement,
  getRoomDimensions,
  snapCabinetInRoom,
} from "../lib/roomPlanner";
import { emitToast } from "../lib/toast";
import {
  autoFillMultiWallKitchen,
  autoFillWallCabinets,
  buildRoomLayoutPreset,
  ROOM_LAYOUT_PRESETS,
} from "../lib/workshopOps";
import {
  applyGridArrangeToCabinets,
  filterCabinetsForView,
  getCabinetGroups,
  type GridArrangeOptions,
  type ViewGroupFilter,
} from "../lib/cabinetGroups";
import { ViewGroupFilterBar } from "../components/ViewGroupFilterBar";
import { ArrangeGridPopover } from "../components/ArrangeGridPopover";
import type { CabinetViewer } from "../three/scene";
import { RoomPlan2DCanvas } from "../components/room/RoomPlan2DCanvas";
import { RoomLeftPanel } from "../components/room/RoomLeftPanel";
import { RoomPropertiesPanel } from "../components/room/RoomPropertiesPanel";
import type {
  RoomCursorReadout,
  RoomHistorySnapshot,
  RoomLeftTab,
  RoomSelection,
  RoomTool,
  RoomViewMode,
} from "../components/room/roomTypes";

function cloneSnapshotData(room: RoomConfig, cabinets: Cabinet[]): { room: RoomConfig; cabinets: Cabinet[] } {
  return {
    room: JSON.parse(JSON.stringify(room)) as RoomConfig,
    cabinets: JSON.parse(JSON.stringify(cabinets)) as Cabinet[],
  };
}

function isWallCabinetType(type: Cabinet["type"]): boolean {
  return type === "wall" || type === "openWall" || type === "cornerWall";
}

export function RoomPlannerTab({
  cabinets,
  settings,
  setSettings,
  project,
  setProject,
  setCabinets,
  selectedId,
  onSelectCabinet,
  onEditCabinet,
  onDropCatalogPreset,
  onNavigateToManufacturing,
  customers = [],
  onToggleGroupVisible,
  onSetAllGroupsVisible,
  viewGroupFilter = "all",
  onChangeViewGroupFilter,
}: {
  cabinets: Cabinet[];
  settings: Settings;
  setSettings?: (s: Settings) => void;
  project: ProjectInfo;
  setProject: Dispatch<SetStateAction<ProjectInfo>>;
  setCabinets: (fn: (cabinets: Cabinet[]) => Cabinet[]) => void;
  selectedId: string | null;
  onSelectCabinet: (id: string | null) => void;
  onEditCabinet: (id: string) => void;
  onDropCatalogPreset: (payload: CatalogDragPayload) => void;
  onNavigateToManufacturing?: () => void;
  customers?: Customer[];
  onToggleGroupVisible?: (groupId: string) => void;
  onSetAllGroupsVisible?: (visible: boolean) => void;
  viewGroupFilter?: ViewGroupFilter;
  onChangeViewGroupFilter?: (next: ViewGroupFilter) => void;
}) {
  const viewer = useRef<CabinetViewer | null>(null);
  const room = useMemo(() => migrateRoomConfig(project.room), [project.room]);
  const revealFinishMode = useCallback(() => {
    setProject((prev) => {
      const cur = migrateRoomConfig(prev.room);
      if ((cur.roomColorMode ?? "category") === "finish") return prev;
      return { ...prev, room: { ...cur, roomColorMode: "finish" } };
    });
  }, [setProject]);
  const dims = useMemo(() => getRoomDimensions(room), [room]);

  // Workspace UI state
  const [viewMode, setViewMode] = useState<RoomViewMode>("split");
  const [tool, setTool] = useState<RoomTool>("select");
  const [leftTab, setLeftTab] = useState<RoomLeftTab>("room");
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [selection, setSelection] = useState<RoomSelection>(() =>
    selectedId ? { kind: "cabinet", id: selectedId } : { kind: "none" },
  );

  // Toggles & popovers
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [drawersOpen, setDrawersOpen] = useState(false);
  const [snapPopoverOpen, setSnapPopoverOpen] = useState(false);
  const [quickRoomOpen, setQuickRoomOpen] = useState(false);
  const [autoFillKind, setAutoFillKind] = useState<"base" | "wall" | "tall">("base");
  const [autoFillWallId, setAutoFillWallId] = useState<string>("");
  const [autoFillWidthMm, setAutoFillWidthMm] = useState<number>(600);
  const [autoFillCornerMm, setAutoFillCornerMm] = useState<number>(50);
  const [confirmAutoArrange, setConfirmAutoArrange] = useState(false);
  const [dragOver3D, setDragOver3D] = useState(false);
  const [fitTrigger, setFitTrigger] = useState(1);
  const [lightboxPng, setLightboxPng] = useState<string | null>(null);
  const [exportingPack, setExportingPack] = useState(false);

  const captureRoomRenderPng = useCallback((): string => {
    const dataUrl = viewer.current?.captureCleanPng({ scale: 1.5, hideGrid: true }) ?? "";
    if (dataUrl) {
      try {
        localStorage.setItem("cnc-last-3d-png", dataUrl);
      } catch {}
    }
    return dataUrl;
  }, []);

  const handleCapturePng = () => {
    if (viewMode === "2d") {
      setViewMode("split");
      setStatusBanner("Switched to Split view — click Hi-Res PNG again once 3D viewport finishes loading.");
      return;
    }
    const dataUrl = captureRoomRenderPng();
    if (dataUrl) setLightboxPng(dataUrl);
  };

  const handleDownloadPng = (dataUrl: string) => {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${(project.name?.trim() || "kitchen-room-3d").replace(/[^\w.-]+/g, "_")}.png`;
    a.click();
  };

  const handlePresentationPack = async () => {
    if (exportingPack) return;
    setExportingPack(true);
    try {
      let render3dPng = lightboxPng || (viewMode !== "2d" ? captureRoomRenderPng() : "");
      if (!render3dPng) {
        try {
          render3dPng = localStorage.getItem("cnc-last-3d-png") || "";
        } catch {}
      }
      const elevSvg = frontElevationSvg(cabinets, project.panels ?? []);
      const elevationPng = elevSvg ? await svgToPngDataUrl(elevSvg, 1800) : "";
      const html = clientPresentationPackHtml(cabinets, settings, {
        project,
        customers,
        panels: project.panels ?? [],
        render3dPng,
        elevationPng,
      });
      openPrintWindow(html);
    } finally {
      setExportingPack(false);
    }
  };

  // Status feedback
  const [cursorReadout, setCursorReadout] = useState<RoomCursorReadout>({ x: 0, z: 0 });
  const [measureReadout, setMeasureReadout] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Undo / Redo history stack
  const [undoStack, setUndoStack] = useState<RoomHistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<RoomHistorySnapshot[]>([]);

  const roomRef = useRef(room);
  const cabinetsRef = useRef(cabinets);
  useEffect(() => {
    roomRef.current = room;
  }, [room]);
  useEffect(() => {
    cabinetsRef.current = cabinets;
  }, [cabinets]);

  // Sync external cabinet selection -> internal RoomSelection
  useEffect(() => {
    if (selectedId) {
      setSelection((prev) => (prev.kind === "cabinet" && prev.id === selectedId ? prev : { kind: "cabinet", id: selectedId }));
    } else {
      setSelection((prev) => (prev.kind === "cabinet" ? { kind: "none" } : prev));
    }
  }, [selectedId]);

  const handleSelect = useCallback(
    (next: RoomSelection) => {
      setSelection(next);
      if (next.kind === "cabinet") {
        onSelectCabinet(next.id);
      } else {
        onSelectCabinet(null);
      }
    },
    [onSelectCabinet],
  );

  const pushHistory = useCallback((label = "Edit room") => {
    const snap = cloneSnapshotData(roomRef.current, cabinetsRef.current);
    setUndoStack((prev) => [...prev.slice(-29), { ...snap, label }]);
    setRedoStack([]);
  }, []);

  const commitRoom = useCallback(
    (nextRoom: RoomConfig, historyLabel?: string) => {
      if (historyLabel) pushHistory(historyLabel);
      setProject((prev) => ({ ...prev, room: migrateRoomConfig(nextRoom) }));
    },
    [pushHistory, setProject],
  );

  const commitCabinets = useCallback(
    (nextCabinets: Cabinet[], historyLabel?: string) => {
      if (historyLabel) pushHistory(historyLabel);
      setCabinets(() => nextCabinets);
    },
    [pushHistory, setCabinets],
  );

  const updateSingleCabinet = useCallback(
    (id: string, fn: (c: Cabinet) => Cabinet, historyLabel?: string) => {
      if (historyLabel) pushHistory(historyLabel);
      setCabinets((prev) => prev.map((c) => (c.id === id ? fn(c) : c)));
    },
    [pushHistory, setCabinets],
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const entry = undoStack[undoStack.length - 1]!;
    const currentSnap = cloneSnapshotData(roomRef.current, cabinetsRef.current);
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev.slice(-29), { ...currentSnap, label: entry.label }]);
    setProject((prev) => ({ ...prev, room: migrateRoomConfig(entry.room) }));
    setCabinets(() => entry.cabinets);
    setStatusBanner(`Undid: ${entry.label}`);
  }, [setCabinets, setProject, undoStack]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const entry = redoStack[redoStack.length - 1]!;
    const currentSnap = cloneSnapshotData(roomRef.current, cabinetsRef.current);
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev.slice(-29), { ...currentSnap, label: entry.label }]);
    setProject((prev) => ({ ...prev, room: migrateRoomConfig(entry.room) }));
    setCabinets(() => entry.cabinets);
    setStatusBanner(`Redid: ${entry.label}`);
  }, [redoStack, setCabinets, setProject]);

  const handleDeleteCabinetDirect = useCallback(
    (id: string) => {
      const target = cabinetsRef.current.find((c) => c.id === id);
      if (!target) return;
      pushHistory(`Delete ${target.name}`);
      setCabinets((prev) => prev.filter((c) => c.id !== id));
      handleSelect({ kind: "none" });
      setStatusBanner(`Removed ${target.name} (Ctrl+Z to undo)`);
    },
    [handleSelect, pushHistory, setCabinets],
  );

  const handleDuplicateCabinetLocal = useCallback(
    (id: string) => {
      const src = cabinetsRef.current.find((c) => c.id === id);
      if (!src) return;
      const dup = duplicateCabinet(
        src,
        nextCopyName(src.name, cabinetsRef.current.map((c) => c.name)),
      );
      const fp = cabinetFootprint(src);
      const tryX = fp.x + fp.width + (room.cabinetClearanceMm ?? 0);
      const snapAttempt = snapCabinetInRoom(dup, tryX, fp.z, cabinetsRef.current, room, {
        currentRotDeg: fp.rotDeg,
        autoRotateToWall: false,
      });
      const overlaps = cabinetsRef.current.some((other) => {
        const o = cabinetFootprint(other);
        const w = Math.round((snapAttempt.rotDeg / 90) % 2) !== 0 ? dup.depth : dup.width;
        const d = Math.round((snapAttempt.rotDeg / 90) % 2) !== 0 ? dup.width : dup.depth;
        return (
          snapAttempt.x < o.x + o.width &&
          snapAttempt.x + w > o.x &&
          snapAttempt.z < o.z + o.depth &&
          snapAttempt.z + d > o.z
        );
      });
      if (!overlaps && snapAttempt.x + dup.width <= dims.width + 20) {
        dup.plan = { ...src.plan, x: snapAttempt.x, z: snapAttempt.z, rotDeg: snapAttempt.rotDeg };
        dup.layout = { x: snapAttempt.x, y: src.layout?.y ?? 0 };
      } else {
        const found = findRoomPlacement(dup, cabinetsRef.current, room);
        if (found.fits) {
          dup.plan = { ...src.plan, x: found.x, z: found.z, rotDeg: 0 };
          dup.layout = { x: found.x, y: src.layout?.y ?? 0 };
        }
      }
      pushHistory(`Duplicate ${src.name}`);
      setCabinets((prev) => [...prev, dup]);
      handleSelect({ kind: "cabinet", id: dup.id });
      setStatusBanner(`Duplicated ${src.name} as ${dup.name}`);
    },
    [dims.width, handleSelect, pushHistory, room, setCabinets],
  );

  // Add catalog item at exact 2D coordinates or smart auto-placement
  const addCatalogPresetToRoom = useCallback(
    (payload: CatalogDragPayload, xMm?: number, zMm?: number) => {
      const preset = findCatalogPreset(payload.presetId);
      if (!preset) {
        onDropCatalogPreset(payload);
        return;
      }
      const cab = buildFromCatalogPreset(payload.presetId, payload, cabinetsRef.current, settings);
      if (!cab) return;
      const elevY = isWallCabinetType(cab.type) ? 1400 : 0;

      if (typeof xMm === "number" && typeof zMm === "number") {
        const targetX = xMm - cab.width / 2;
        const targetZ = zMm - cab.depth / 2;
        const snapped = snapCabinetInRoom(cab, targetX, targetZ, cabinetsRef.current, room, {
          autoRotateToWall: true,
        });
        cab.plan = {
          x: snapped.x,
          z: snapped.z,
          rotDeg: snapped.rotDeg,
          wallId: snapped.wallId,
        };
        cab.layout = { x: snapped.x, y: elevY };
        pushHistory(`Add ${cab.name}`);
        setCabinets((prev) => [...prev, cab]);
        handleSelect({ kind: "cabinet", id: cab.id });
        setStatusBanner(
          snapped.snappedTo
            ? `Placed ${cab.name} snapped to ${snapped.snappedTo}`
            : `Placed ${cab.name} at X ${snapped.x}, Z ${snapped.z} mm`,
        );
        return;
      }

      const found = findRoomPlacement(cab, cabinetsRef.current, room);
      if (!found.fits) {
        setStatusBanner(
          `Could not auto-fit ${cab.name}. Try enlarging the room or dragging directly onto a clear wall.`,
        );
        return;
      }
      cab.plan = { x: found.x, z: found.z, rotDeg: 0 };
      cab.layout = { x: found.x, y: elevY };
      pushHistory(`Add ${cab.name}`);
      setCabinets((prev) => [...prev, cab]);
      handleSelect({ kind: "cabinet", id: cab.id });
      setStatusBanner(`Added ${cab.name} at X ${found.x}, Z ${found.z} mm`);
    },
    [handleSelect, onDropCatalogPreset, pushHistory, room, setCabinets, settings],
  );

  // Global keyboard shortcuts inside Room Planner (Undo, Redo, Escape, Delete)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditingText = tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable;
      if (isEditingText) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (lightboxPng) {
          setLightboxPng(null);
        } else if (confirmAutoArrange) {
          setConfirmAutoArrange(false);
        } else if (quickRoomOpen || snapPopoverOpen) {
          setQuickRoomOpen(false);
          setSnapPopoverOpen(false);
        } else if (tool !== "select") {
          setTool("select");
          setMeasureReadout(null);
        } else if (selection.kind !== "none") {
          handleSelect({ kind: "none" });
        }
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selection.kind === "cabinet") {
          e.preventDefault();
          handleDeleteCabinetDirect(selection.id);
        } else if (selection.kind === "opening") {
          e.preventDefault();
          commitRoom(
            {
              ...roomRef.current,
              openings: (roomRef.current.openings ?? []).filter((o) => o.id !== selection.id),
            },
            "Delete opening",
          );
          handleSelect({ kind: "none" });
        } else if (selection.kind === "wall") {
          e.preventDefault();
          commitRoom(
            {
              ...roomRef.current,
              preset: "custom",
              walls: roomRef.current.walls.filter((w) => w.id !== selection.id),
              openings: (roomRef.current.openings ?? []).filter((o) => o.wallId !== selection.id),
            },
            "Delete wall",
          );
          handleSelect({ kind: "none" });
        }
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [commitRoom, confirmAutoArrange, handleDeleteCabinetDirect, handleRedo, handleSelect, handleUndo, lightboxPng, quickRoomOpen, selection, snapPopoverOpen, tool]);

  const projectGroups = useMemo(() => getCabinetGroups(project), [project]);
  const visibleCabinets = useMemo(
    () => filterCabinetsForView(cabinets, project.cabinetGroups, viewGroupFilter),
    [cabinets, project.cabinetGroups, viewGroupFilter],
  );
  const viewScopeLabel = useMemo(() => {
    if (viewGroupFilter === "all") return "visible cabinets";
    if (viewGroupFilter === "__ungrouped__") return "Ungrouped";
    return projectGroups.find((g) => g.id === viewGroupFilter)?.name ?? "selected group";
  }, [viewGroupFilter, projectGroups]);

  const handleArrangeGrid = (options: GridArrangeOptions) => {
    const targetIds = new Set(visibleCabinets.map((c) => c.id));
    if (targetIds.size === 0) return;
    const minWallX = room.walls.length ? Math.min(...room.walls.flatMap((w) => [w.x1, w.x2])) : 0;
    const minWallZ = room.walls.length ? Math.min(...room.walls.flatMap((w) => [w.y1, w.y2])) : 0;
    const res = applyGridArrangeToCabinets(cabinets, targetIds, {
      ...options,
      startX: Math.round(minWallX + 120),
      startZ: Math.round(minWallZ + 120),
    });
    commitCabinets(res.cabinets, `Arrange ${viewScopeLabel} on ${res.rows}×${res.cols} grid`);
    setStatusBanner(
      `Arranged ${res.count} cabinet${res.count === 1 ? "" : "s"} (${viewScopeLabel}) in a ${res.rows}×${res.cols} grid.`,
    );
    emitToast(
      `Arranged ${res.count} cabinet${res.count === 1 ? "" : "s"} in ${res.rows}×${res.cols} grid.`,
      "ok",
    );
  };

  // 3D Cabinets payload preserving wall elevation Y (filtered for view only)
  const roomCabinets = useMemo(
    () =>
      visibleCabinets.map((cabinet) => ({
        ...cabinet,
        layout: {
          x: cabinet.plan?.x ?? cabinet.layout?.x ?? 0,
          y: cabinet.layout?.y ?? (isWallCabinetType(cabinet.type) ? 1400 : 0),
        },
      })),
    [visibleCabinets],
  );

  const selectedCabinet = useMemo(
    () => (selection.kind === "cabinet" ? cabinets.find((c) => c.id === selection.id) ?? null : null),
    [cabinets, selection],
  );

  const issues = useMemo(() => detectRoomIssuesExtended(cabinets, room), [cabinets, room]);
  const hasClosedRoom = useMemo(() => detectClosedRoomLoop(room.walls) !== null, [room.walls]);
  const hasOpenings = (room.openings ?? []).length > 0;
  const hasCabinets = cabinets.length > 0;

  const applyAutoArrange = () => {
    const result = autoArrangeRoomCabinets(cabinets, room);
    if (result.unplacedIds.length) {
      const names = cabinets
        .filter((c) => result.unplacedIds.includes(c.id))
        .map((c) => c.name);
      setStatusBanner(
        `Could not arrange all cabinets cleanly (${names.join(", ")} did not fit). Enlarge room first.`,
      );
    } else {
      commitCabinets(result.cabinets, "Auto-arrange cabinets");
      setStatusBanner(`Arranged ${cabinets.length} cabinets cleanly along room perimeter.`);
    }
    setConfirmAutoArrange(false);
  };

  const handleDrop3D = (event: DragEvent<HTMLDivElement>) => {
    const raw = event.dataTransfer.getData(CATALOG_DRAG_MIME);
    if (!raw) return;
    event.preventDefault();
    event.stopPropagation();
    setDragOver3D(false);
    try {
      const payload = JSON.parse(raw) as CatalogDragPayload;
      if (payload?.presetId && findCatalogPreset(payload.presetId)) {
        addCatalogPresetToRoom(payload);
      }
    } catch {
      setStatusBanner("Could not read dragged catalog item.");
    }
  };

  const toolHint =
    tool === "draw-wall"
      ? "Click start & consecutive corners (or type length + Enter) · Esc to finish"
      : tool === "place-door"
      ? "Click any wall segment to insert a hinged door"
      : tool === "place-window"
      ? "Click any wall segment to insert a window"
      : tool === "place-archway"
      ? "Click any wall segment to insert an open archway"
      : tool === "measure"
      ? "Click two points to measure exact CAD distance (mm)"
      : selection.kind === "cabinet"
      ? "Drag cabinet to auto-snap to walls & neighbors · Shift+Drag locks angle · Del removes"
      : selection.kind === "wall"
      ? "Drag wall endpoints or click its blue length dimension to resize"
      : "Click a wall, opening, or cabinet to edit · Drag items from left Catalog · Scroll to zoom";

  const selectedLabel =
    selection.kind === "cabinet" && selectedCabinet
      ? `${selectedCabinet.name} · ${selectedCabinet.width}×${selectedCabinet.height}×${selectedCabinet.depth} mm · ${selectedCabinet.plan?.rotDeg ?? 0}°`
      : selection.kind === "wall"
      ? (() => {
          const w = room.walls.find((x) => x.id === selection.id);
          return w ? `${w.label || "Wall"} · ${Math.round(Math.hypot(w.x2 - w.x1, w.y2 - w.y1))} mm` : "Wall";
        })()
      : selection.kind === "opening"
      ? (() => {
          const op = (room.openings ?? []).find((x) => x.id === selection.id);
          return op ? `${op.label || op.kind} · ${op.widthMm}×${op.heightMm} mm` : "Opening";
        })()
      : `${cabinets.length} cabinets · ${(room.openings ?? []).length} openings`;

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:overflow-hidden rounded-md border border-slate-200 bg-white shadow-sm dark:border-white/[0.08] dark:bg-[#0b121e]">
      {/* ================= 1. GUIDED WORKFLOW STEP STRIP ================= */}
      <div className="flex shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] dark:border-white/[0.08] dark:bg-[#09101a]">
        <div className="flex items-center gap-1 whitespace-nowrap">
          {(
            [
              {
                num: "1",
                label: "Room",
                done: hasClosedRoom,
                active: leftTab === "room" && !leftCollapsed,
                onClick: () => {
                  setLeftCollapsed(false);
                  setLeftTab("room");
                },
              },
              {
                num: "2",
                label: "Doors & Windows",
                done: hasOpenings,
                active: leftTab === "openings" && !leftCollapsed,
                onClick: () => {
                  setLeftCollapsed(false);
                  setLeftTab("openings");
                },
              },
              {
                num: "3",
                label: "Cabinets",
                done: hasCabinets,
                active: leftTab === "cabinets" && !leftCollapsed,
                onClick: () => {
                  setLeftCollapsed(false);
                  setLeftTab("cabinets");
                },
              },
              {
                num: "4",
                label: "Fit & Check",
                done: hasCabinets && issues.length === 0,
                active: selection.kind !== "none" && issues.length > 0,
                onClick: () => {
                  setTool("select");
                  setFitTrigger((n) => n + 1);
                  if (issues.length > 0) handleSelect({ kind: "cabinet", id: issues[0]!.cabinetId });
                  else handleSelect({ kind: "none" });
                },
              },
              {
                num: "5",
                label: "3D Review",
                done: viewMode === "3d",
                active: viewMode === "3d",
                onClick: () => {
                  setViewMode("3d");
                  viewer.current?.setView("iso");
                },
              },
            ] as const
          ).map((step, idx) => (
            <div key={step.num} className="flex items-center gap-1">
              {idx > 0 && <ArrowRight size={11} className="text-ink-500 mx-0.5 shrink-0" />}
              <button
                type="button"
                onClick={step.onClick}
                className={`flex items-center gap-1.5 rounded-[4px] px-2 py-1 font-medium transition-colors ${
                  step.active
                    ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950"
                    : "text-ink-300 hover:bg-slate-200/70 hover:text-ink-100 dark:hover:bg-white/[0.06]"
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-[3px] text-[10px] font-bold ${
                    step.active
                      ? "bg-white/20 text-white dark:bg-slate-950/20 dark:text-slate-950"
                      : step.done
                      ? "bg-teal-600/15 text-teal-700 dark:bg-teal-400/20 dark:text-teal-300"
                      : "bg-slate-200 text-ink-400 dark:bg-white/[0.08]"
                  }`}
                >
                  {step.done && !step.active ? <Check size={10} /> : step.num}
                </span>
                <span>{step.label}</span>
              </button>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {issues.length > 0 ? (
            <button
              type="button"
              onClick={() => handleSelect({ kind: "cabinet", id: issues[0]!.cabinetId })}
              className="flex items-center gap-1 rounded-[4px] border border-amber-400/50 bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 dark:bg-amber-400/10 dark:text-amber-200"
            >
              <AlertTriangle size={11} />
              {issues.length} {issues.length === 1 ? "issue" : "issues"}
            </button>
          ) : (
            <span className="text-[10.5px] font-medium text-teal-700 dark:text-teal-300">
              Clear layout
            </span>
          )}
          {onNavigateToManufacturing && (
            <Btn size="sm" variant="ok" onClick={onNavigateToManufacturing}>
              <Factory size={12} /> 6. Manufacturing
            </Btn>
          )}
        </div>
      </div>

      {/* ================= 2. TOP CAD TOOLBAR ================= */}
      <div className="relative flex shrink-0 flex-wrap items-center gap-1.5 border-b border-slate-200 bg-white px-2.5 py-1.5 dark:border-white/[0.08] dark:bg-[#0d1522]">
        {/* Quick Room Popover Trigger */}
        <div className="relative">
          <button
            type="button"
            className={`cad-toolbtn ${quickRoomOpen ? "active" : ""}`}
            onClick={() => {
              setQuickRoomOpen((v) => !v);
              setSnapPopoverOpen(false);
            }}
          >
            <Square size={12} /> New Room
          </button>
          {quickRoomOpen && (
            <div className="absolute left-0 top-full z-40 mt-1 w-64 rounded-md border border-slate-300/80 bg-ink-850 p-2.5 shadow-xl dark:border-white/[0.14] dark:bg-[#0a111c] space-y-1.5">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-ink-400">
                Quick Room Templates
              </div>
              <button
                type="button"
                className="flex w-full items-center justify-between rounded-[4px] px-2 py-1.5 text-left text-[11.5px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                onClick={() => {
                  commitRoom(createRectangularRoom(room, { width: 3600, depth: 3000, height: 2400 }), "New rectangular room");
                  handleSelect({ kind: "none" });
                  setQuickRoomOpen(false);
                }}
              >
                <span>Rectangle Kitchen</span>
                <span className="font-mono text-[10px] text-ink-400">3600×3000</span>
              </button>
              <button
                type="button"
                className="flex w-full items-center justify-between rounded-[4px] px-2 py-1.5 text-left text-[11.5px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                onClick={() => {
                  commitRoom(createLShapeRoom(room, { width: 4200, depth: 3600, height: 2400 }), "New L-shape room");
                  handleSelect({ kind: "none" });
                  setQuickRoomOpen(false);
                }}
              >
                <span>L-Shape Room</span>
                <span className="font-mono text-[10px] text-ink-400">4200×3600</span>
              </button>
              <button
                type="button"
                className="flex w-full items-center justify-between rounded-[4px] px-2 py-1.5 text-left text-[11.5px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                onClick={() => {
                  commitRoom(createUShapeRoom(room, { width: 4400, depth: 3600, height: 2400 }), "New U-shape room");
                  handleSelect({ kind: "none" });
                  setQuickRoomOpen(false);
                }}
              >
                <span>U-Shape Room</span>
                <span className="font-mono text-[10px] text-ink-400">4400×3600</span>
              </button>
              <div className="border-t border-slate-200 dark:border-white/[0.08] pt-1.5 mt-1.5 space-y-1">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-ink-400">
                  Smart Furnished Presets
                </div>
                {ROOM_LAYOUT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="flex w-full flex-col rounded-[4px] px-2 py-1.5 text-left text-[11px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                    onClick={() => {
                      const built = buildRoomLayoutPreset(preset.id, settings);
                      pushHistory(`Apply ${preset.name}`);
                      commitRoom(built.room);
                      setCabinets(() => built.cabinets);
                      handleSelect({ kind: "none" });
                      setQuickRoomOpen(false);
                      emitToast(`Loaded ${preset.name} (${built.cabinets.length} units).`, "ok");
                    }}
                  >
                    <span className="font-medium text-ink-100">{preset.name}</span>
                    <span className="text-[10px] text-ink-400">{preset.description}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="flex w-full items-center gap-1.5 rounded-[4px] border-t border-slate-200 pt-2 mt-1 px-2 py-1 text-left text-[11.5px] font-semibold text-sky-700 hover:bg-sky-50 dark:border-white/[0.08] dark:text-sky-300 dark:hover:bg-sky-400/10"
                onClick={() => {
                  setTool("draw-wall");
                  setViewMode((m) => (m === "3d" ? "2d" : m));
                  setQuickRoomOpen(false);
                }}
              >
                <PenTool size={12} /> Draw Custom Walls...
              </button>
            </div>
          )}
        </div>

        <div
          id="room-autofill-bar"
          className="inline-flex flex-wrap items-center gap-1 rounded-[4px] border border-slate-200 dark:border-white/[0.1] bg-slate-50/70 dark:bg-white/[0.03] px-1.5 py-0.5"
        >
          <select
            aria-label="Target wall for auto-fill"
            title="Target wall"
            className="inp !w-auto !max-w-[110px] !py-0.5 !px-1.5 !rounded-[3px] text-[10.5px]"
            value={
              (selection.kind === "wall" ? selection.id : autoFillWallId) &&
              room.walls.some((w) => w.id === (selection.kind === "wall" ? selection.id : autoFillWallId))
                ? selection.kind === "wall"
                  ? selection.id
                  : autoFillWallId
                : room.walls[0]?.id ?? ""
            }
            onChange={(e) => {
              setAutoFillWallId(e.target.value);
              handleSelect({ kind: "wall", id: e.target.value });
            }}
          >
            {room.walls.map((w) => (
              <option key={w.id} value={w.id}>
                {w.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Auto-fill cabinet type"
            className="inp !w-auto !py-0.5 !px-1.5 !rounded-[3px] text-[10.5px]"
            value={autoFillKind}
            onChange={(e) => setAutoFillKind(e.target.value as "base" | "wall" | "tall")}
          >
            <option value="base">Base</option>
            <option value="wall">Wall</option>
            <option value="tall">Tall</option>
          </select>
          <select
            aria-label="Auto-fill unit width"
            className="inp !w-auto !py-0.5 !px-1.5 !rounded-[3px] font-mono text-[10.5px]"
            value={autoFillWidthMm}
            onChange={(e) => setAutoFillWidthMm(Number(e.target.value) || 600)}
          >
            <option value={450}>450mm</option>
            <option value={600}>600mm</option>
            <option value={800}>800mm</option>
            <option value={900}>900mm</option>
          </select>
          <input
            type="number"
            min={0}
            max={600}
            step={10}
            aria-label="Corner reserve in mm"
            title="Corner reserve clearance (mm)"
            className="inp !w-[52px] !py-0.5 !px-1.5 !rounded-[3px] font-mono text-[10.5px] text-right tabular-nums"
            value={autoFillCornerMm}
            onChange={(e) => setAutoFillCornerMm(Math.max(0, Math.min(600, Number(e.target.value) || 0)))}
          />
          <button
            type="button"
            className="cad-toolbtn"
            disabled={room.walls.length === 0}
            title="Auto-fill target wall with snapped cabinets while avoiding doors, windows, and corner reserves"
            onClick={() => {
              const targetId = selection.kind === "wall" ? selection.id : autoFillWallId || room.walls[0]?.id;
              const targetWall = room.walls.find((w) => w.id === targetId) ?? room.walls[0];
              if (!targetWall) return;
              const generated = autoFillWallCabinets({
                room,
                wall: targetWall,
                settings,
                kind: autoFillKind,
                unitWidthMm: autoFillWidthMm,
                cornerReserveMm: autoFillCornerMm,
                startIndex: cabinets.length + 1,
              });
              if (!generated.length) {
                emitToast("No free wall span left around openings to auto-fill.", "warn");
                return;
              }
              pushHistory(`Auto-fill ${autoFillKind} wall cabinets`);
              setCabinets((prev) => [...prev, ...generated]);
              emitToast(`Auto-filled ${generated.length} ${autoFillKind} cabinet${generated.length === 1 ? "" : "s"} (${autoFillWidthMm}mm) along ${targetWall.label}.`, "ok");
            }}
          >
            <LayoutGrid size={12} /> Auto-Fill Wall
          </button>
          <button
            type="button"
            className="cad-toolbtn"
            disabled={room.walls.length < 2}
            title="Fill adjacent walls with corner base cabinets first and snapped runs facing inward (L or U kitchen)"
            onClick={() => {
              const layout = room.preset === "u-shape" ? "u-kitchen" : "l-kitchen";
              const res = autoFillMultiWallKitchen({
                room,
                settings,
                layout,
                includeWallCabinets: true,
                unitWidthMm: autoFillWidthMm,
              });
              if (!res.cabinets.length) {
                emitToast("Could not auto-fill multi-wall kitchen on this room shape.", "warn");
                return;
              }
              pushHistory(`Fill ${layout === "u-kitchen" ? "U" : "L"} Kitchen`);
              setCabinets(() => res.cabinets);
              emitToast(
                `Filled ${layout === "u-kitchen" ? "U" : "L"} Kitchen: ${res.cornerCount} corner unit${res.cornerCount === 1 ? "" : "s"} + ${res.cabinets.length - res.cornerCount} run cabinets.`,
                "ok",
              );
            }}
          >
            <LayoutGrid size={12} /> Fill {room.preset === "u-shape" ? "U" : "L"} Kitchen
          </button>
        </div>

        {/* Undo / Redo */}
        <button
          type="button"
          className="cad-toolbtn"
          disabled={undoStack.length === 0}
          onClick={handleUndo}
          title={undoStack.length ? `Undo ${undoStack[undoStack.length - 1]!.label} (Ctrl+Z)` : "Nothing to undo"}
        >
          <Undo2 size={12} /> Undo
        </button>
        <button
          type="button"
          className="cad-toolbtn"
          disabled={redoStack.length === 0}
          onClick={handleRedo}
          title="Redo (Ctrl+Y)"
        >
          <Redo2 size={12} />
        </button>

        <span className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-white/[0.1]" />

        {/* CAD Tools */}
        <button
          type="button"
          className={`cad-toolbtn ${tool === "select" ? "active" : ""}`}
          onClick={() => setTool("select")}
          title="Select & Drag (Esc)"
        >
          <MousePointer2 size={12} /> Select
        </button>
        <button
          type="button"
          className={`cad-toolbtn ${tool === "draw-wall" ? "active" : ""}`}
          onClick={() => {
            setTool((t) => (t === "draw-wall" ? "select" : "draw-wall"));
            if (viewMode === "3d") setViewMode("split");
          }}
          title="Draw Wall Segments"
        >
          <PenTool size={12} /> Wall
        </button>
        <button
          type="button"
          className={`cad-toolbtn ${tool === "place-door" ? "active" : ""}`}
          onClick={() => {
            setTool((t) => (t === "place-door" ? "select" : "place-door"));
            if (viewMode === "3d") setViewMode("split");
          }}
          title="Click wall to place door"
        >
          <DoorOpen size={12} /> Door
        </button>
        <button
          type="button"
          className={`cad-toolbtn ${tool === "place-window" ? "active" : ""}`}
          onClick={() => {
            setTool((t) => (t === "place-window" ? "select" : "place-window"));
            if (viewMode === "3d") setViewMode("split");
          }}
          title="Click wall to place window"
        >
          <SquareSplitHorizontal size={12} /> Window
        </button>
        <button
          type="button"
          className={`cad-toolbtn ${tool === "measure" ? "active" : ""}`}
          onClick={() => {
            setTool((t) => (t === "measure" ? "select" : "measure"));
            setMeasureReadout(null);
            if (viewMode === "3d") setViewMode("split");
          }}
          title="Tape Measure tool"
        >
          <Ruler size={12} /> Measure
        </button>

        <span className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-white/[0.1]" />

        {/* 2D / Split / 3D Switcher */}
        <div className="flex items-center rounded-[5px] border border-slate-300/70 bg-ink-950/70 p-0.5 dark:border-white/[0.1] dark:bg-[#09101a]">
          <button
            type="button"
            onClick={() => setViewMode("2d")}
            className={`rounded-[4px] px-2 py-0.5 text-[11px] font-semibold transition-colors ${
              viewMode === "2d"
                ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950"
                : "text-ink-400 hover:text-ink-100"
            }`}
          >
            2D
          </button>
          <button
            type="button"
            onClick={() => setViewMode("split")}
            className={`flex items-center gap-1 rounded-[4px] px-2 py-0.5 text-[11px] font-semibold transition-colors ${
              viewMode === "split"
                ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950"
                : "text-ink-400 hover:text-ink-100"
            }`}
          >
            <Columns2 size={11} /> Split
          </button>
          <button
            type="button"
            onClick={() => setViewMode("3d")}
            className={`flex items-center gap-1 rounded-[4px] px-2 py-0.5 text-[11px] font-semibold transition-colors ${
              viewMode === "3d"
                ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950"
                : "text-ink-400 hover:text-ink-100"
            }`}
          >
            <Box size={11} /> 3D
          </button>
        </div>

        {/* Camera & Fit Controls */}
        <button
          type="button"
          className="cad-toolbtn"
          onClick={() => {
            setFitTrigger((n) => n + 1);
            viewer.current?.setView("reset");
          }}
          title="Fit room in viewport"
        >
          <Maximize2 size={12} /> Fit
        </button>
        {viewMode !== "2d" && (
          <>
            <button type="button" className="cad-toolbtn" onClick={() => viewer.current?.setView("iso")}>
              <View size={12} /> Iso
            </button>
            <button type="button" className="cad-toolbtn" onClick={() => viewer.current?.setView("top")}>
              Top
            </button>
            <button type="button" className="cad-toolbtn" onClick={() => viewer.current?.setView("front")}>
              Front
            </button>
          </>
        )}

        {/* Snap Settings Popover */}
        <div className="relative">
          <button
            type="button"
            className={`cad-toolbtn ${snapPopoverOpen || room.snapToWall || room.snapToNeighbor ? "active" : ""}`}
            onClick={() => {
              setSnapPopoverOpen((v) => !v);
              setQuickRoomOpen(false);
            }}
          >
            <Magnet size={12} /> Snap
          </button>
          {snapPopoverOpen && (
            <div className="absolute right-0 top-full z-40 mt-1 w-64 rounded-md border border-slate-300/80 bg-ink-850 p-3 shadow-xl dark:border-white/[0.14] dark:bg-[#0a111c] space-y-2.5 text-[11.5px]">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-ink-400">
                CAD Snapping Rules
              </div>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-ink-200">Wall snap & auto-rotate</span>
                <input
                  type="checkbox"
                  checked={room.snapToWall}
                  onChange={(e) => commitRoom({ ...room, snapToWall: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-ink-200">Neighbor cabinet snap</span>
                <input
                  type="checkbox"
                  checked={room.snapToNeighbor}
                  onChange={(e) => commitRoom({ ...room, snapToNeighbor: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-ink-200">Grid snap</span>
                <input
                  type="checkbox"
                  checked={room.snapToGrid !== false}
                  onChange={(e) => commitRoom({ ...room, snapToGrid: e.target.checked })}
                />
              </label>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-300">Grid step (mm)</span>
                <select
                  value={room.snapGridMm ?? 25}
                  onChange={(e) => commitRoom({ ...room, snapGridMm: Number(e.target.value) })}
                  className="inp !w-24 text-[11px]"
                >
                  <option value={10}>10 mm</option>
                  <option value={25}>25 mm</option>
                  <option value={50}>50 mm</option>
                  <option value={100}>100 mm</option>
                </select>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-300">Cabinet gap (mm)</span>
                <Num
                  value={room.cabinetClearanceMm ?? 0}
                  min={0}
                  max={50}
                  step={1}
                  onChange={(v) => commitRoom({ ...room, cabinetClearanceMm: Math.max(0, Math.round(v)) })}
                  className="!w-20 tabular-nums"
                />
              </div>
            </div>
          )}
        </div>

        {/* Visibility Toggles */}
        <button
          type="button"
          className={`cad-toolbtn ${room.showWallsIn3D ? "active" : ""}`}
          onClick={() => commitRoom({ ...room, showWallsIn3D: !room.showWallsIn3D })}
          title="Toggle walls in 3D"
        >
          {room.showWallsIn3D ? <Eye size={12} /> : <EyeOff size={12} />} Walls
        </button>
        <button
          type="button"
          className={`cad-toolbtn ${room.showDimensions !== false ? "active" : ""}`}
          onClick={() => commitRoom({ ...room, showDimensions: room.showDimensions === false })}
        >
          Dims
        </button>
        <button
          type="button"
          className={`cad-toolbtn ${doorsOpen ? "active" : ""}`}
          onClick={() => setDoorsOpen((v) => !v)}
        >
          Doors
        </button>
        <button
          type="button"
          className={`cad-toolbtn ${drawersOpen ? "active" : ""}`}
          onClick={() => setDrawersOpen((v) => !v)}
        >
          Drawers
        </button>
        <button
          type="button"
          className={`cad-toolbtn ${(room.roomColorMode ?? "category") === "category" ? "active" : ""}`}
          onClick={() =>
            commitRoom(
              {
                ...room,
                roomColorMode: (room.roomColorMode ?? "category") === "category" ? "finish" : "category",
              },
              "Toggle room color mode",
            )
          }
          title="Switch between cabinet-type color coding and material finishes"
        >
          <Palette size={12} />{" "}
          {(room.roomColorMode ?? "category") === "category" ? "Colors: Types" : "Colors: Finish"}
        </button>
        <button
          type="button"
          className="cad-toolbtn ml-auto"
          onClick={handleCapturePng}
          title="Capture high-resolution 3D PNG preview"
        >
          <Camera size={12} /> Hi-Res PNG
        </button>
        <button
          type="button"
          className="cad-toolbtn"
          disabled={exportingPack || cabinets.length === 0}
          onClick={() => void handlePresentationPack()}
          title="Print Client Presentation Pack (3D PNG + Front Elevation + Finishes + Quote)"
        >
          <FileText size={12} /> {exportingPack ? "Preparing..." : "Presentation Pack"}
        </button>
        <button
          type="button"
          className="cad-toolbtn"
          disabled={room.walls.length === 0}
          onClick={() => {
            openPrintWindow(wallElevationPdfHtml(room, cabinets, settings, project));
            emitToast("Opened scaled Wall Elevation PDF sheets.", "ok");
          }}
          title="Print scaled wall elevation PDF sheets with cabinet & gap dimensions"
        >
          <FileText size={12} /> Wall Elevations PDF
        </button>
        <ArrangeGridPopover
          targetCount={visibleCabinets.length}
          scopeLabel={viewScopeLabel}
          onApply={handleArrangeGrid}
        />
        <button
          type="button"
          className="cad-toolbtn"
          onClick={() => setConfirmAutoArrange(true)}
          disabled={cabinets.length === 0}
        >
          <LayoutGrid size={12} /> Auto Arrange
        </button>
      </div>

      <ViewGroupFilterBar
        cabinets={cabinets}
        visibleCount={visibleCabinets.length}
        groups={projectGroups}
        viewGroupFilter={viewGroupFilter}
        onChangeViewGroupFilter={onChangeViewGroupFilter}
        onToggleGroupVisible={onToggleGroupVisible}
        onSetAllGroupsVisible={onSetAllGroupsVisible}
      />

      {/* Confirmation bar for Auto Arrange */}
      {confirmAutoArrange && (
        <div
          role="group"
          aria-label="Confirm automatic cabinet arrangement"
          className="flex shrink-0 flex-wrap items-center gap-2 border-b border-amber-300 bg-amber-50 px-3 py-2 text-[11.5px] text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-100"
        >
          <span className="mr-auto">
            Reposition all {cabinets.length} room cabinets sequentially without overlaps (atomic if space is too small).
          </span>
          <Btn size="sm" onClick={() => setConfirmAutoArrange(false)}>
            Cancel
          </Btn>
          <Btn size="sm" variant="primary" onClick={applyAutoArrange}>
            Arrange Cabinets
          </Btn>
        </div>
      )}

      {/* ================= 3. MAIN 3-COLUMN WORKSPACE ================= */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row lg:overflow-hidden">
        <RoomLeftPanel
          collapsed={leftCollapsed}
          onToggleCollapse={() => setLeftCollapsed((v) => !v)}
          activeTab={leftTab}
          onTabChange={setLeftTab}
          room={room}
          onChangeRoom={commitRoom}
          tool={tool}
          onToolChange={setTool}
          selection={selection}
          onSelect={handleSelect}
          settings={settings}
          onChangeSettings={setSettings}
          cabinets={cabinets}
          selectedCabinet={selectedCabinet}
          onSelectCabinet={(id) => handleSelect({ kind: "cabinet", id })}
          onAddCatalogPreset={(payload) => addCatalogPresetToRoom(payload)}
          onUpdateCabinet={updateSingleCabinet}
          onUpdateAllCabinets={(fn, label) => {
            pushHistory(label ?? "Update all cabinet finishes");
            setCabinets((prev) => prev.map(fn));
            setStatusBanner(label ?? `Updated materials across ${cabinets.length} cabinets.`);
          }}
          onRevealFinishMode={revealFinishMode}
        />

        {/* CENTER VIEWPORT */}
        <div className="flex min-w-0 min-h-0 flex-1 flex-col sm:flex-row lg:overflow-hidden bg-ink-950 dark:bg-[#070c14]">
          {(viewMode === "2d" || viewMode === "split") && (
            <div
              className={`relative flex min-w-0 h-[320px] sm:h-[380px] lg:h-auto lg:flex-1 overflow-hidden ${
                viewMode === "split" ? "border-b sm:border-b-0 sm:border-r border-slate-300/70 dark:border-white/[0.1]" : ""
              }`}
            >
              <RoomPlan2DCanvas
                room={room}
                cabinets={visibleCabinets}
                settings={settings}
                tool={tool}
                selection={selection}
                showDimensions={room.showDimensions !== false}
                colorMode={room.roomColorMode ?? "category"}
                onSelect={handleSelect}
                onChangeRoom={commitRoom}
                onCommitCabinets={commitCabinets}
                onCursorMove={setCursorReadout}
                onToolChange={setTool}
                onEditCabinet={onEditCabinet}
                onDuplicateCabinet={handleDuplicateCabinetLocal}
                onDeleteCabinet={handleDeleteCabinetDirect}
                onDropCatalogAt={(payload, xMm, zMm) => addCatalogPresetToRoom(payload, xMm, zMm)}
                onMeasureReadout={setMeasureReadout}
                fitTrigger={fitTrigger}
              />
              {viewGroupFilter !== "all" && visibleCabinets.length === 0 && (
                <div className="pointer-events-auto absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-slate-50/85 dark:bg-[#09121e]/85 backdrop-blur-[1px] p-4 text-center">
                  <div className="text-[12.5px] font-semibold text-ink-200">
                    No cabinets in {viewScopeLabel}
                  </div>
                  <div className="text-[11px] text-ink-400">
                    Other groups are hidden from view only.
                  </div>
                  {onChangeViewGroupFilter && (
                    <Btn size="sm" variant="primary" onClick={() => onChangeViewGroupFilter("all")}>
                      Show All Groups
                    </Btn>
                  )}
                </div>
              )}
            </div>
          )}

          {(viewMode === "3d" || viewMode === "split") && (
            <div
              className={`relative flex min-w-0 h-[320px] sm:h-[380px] lg:h-auto lg:flex-1 overflow-hidden bg-[#eef2f7] dark:bg-[#070b12] ${
                dragOver3D ? "ring-2 ring-inset ring-sky-500" : ""
              }`}
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes(CATALOG_DRAG_MIME)) return;
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = "copy";
                setDragOver3D(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver3D(false);
              }}
              onDrop={handleDrop3D}
            >
              <ThreeCanvas
                className="absolute inset-0"
                cabinets={roomCabinets}
                settings={settings}
                room={room}
                followLayout
                showDims={room.showDimensions !== false}
                doorsOpen={doorsOpen}
                drawersOpen={drawersOpen}
                selectedCabinetId={selection.kind === "cabinet" ? selection.id : null}
                selectedWallId={selection.kind === "wall" ? selection.id : null}
                selectedOpeningId={selection.kind === "opening" ? selection.id : null}
                onReady={(instance) => {
                  viewer.current = instance;
                }}
                onCabinetClick={(cab) => {
                  if (cab) handleSelect({ kind: "cabinet", id: cab.id });
                  else handleSelect({ kind: "none" });
                }}
                onWallClick={(wallId) => handleSelect({ kind: "wall", id: wallId })}
                onOpeningClick={(openingId, wallId) =>
                  handleSelect({ kind: "opening", id: openingId, wallId })
                }
                onEmptyClick={() => handleSelect({ kind: "none" })}
              />
              <div className="pointer-events-none absolute left-2.5 top-2.5 rounded-[4px] border border-slate-300/70 bg-ink-850/90 px-2 py-0.5 text-[10px] font-semibold text-ink-300 backdrop-blur dark:border-white/[0.1] dark:bg-[#0b121e]/85">
                3D Perspective · Orbit: Drag · Pan: Right-drag · Zoom: Wheel
              </div>
              {dragOver3D && (
                <div className="pointer-events-none absolute inset-3 z-10 flex items-center justify-center rounded-md border-2 border-dashed border-sky-500 bg-sky-500/10">
                  <div className="rounded-md border border-sky-500/40 bg-ink-850/95 px-4 py-2.5 text-xs font-semibold text-sky-800 shadow-lg dark:bg-[#0c1523]/95 dark:text-sky-200">
                    Drop to auto-place cabinet into room
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <RoomPropertiesPanel
          collapsed={rightCollapsed}
          onToggleCollapse={() => setRightCollapsed((v) => !v)}
          room={room}
          onChangeRoom={commitRoom}
          cabinets={cabinets}
          settings={settings}
          selection={selection}
          onSelect={handleSelect}
          issues={issues}
          onUpdateCabinet={updateSingleCabinet}
          onDuplicateCabinet={handleDuplicateCabinetLocal}
          onDeleteCabinet={handleDeleteCabinetDirect}
          onEditCabinet={onEditCabinet}
          onAutoArrange={() => setConfirmAutoArrange(true)}
          onRevealFinishMode={revealFinishMode}
        />
      </div>

      {/* ================= 4. BOTTOM CAD STATUS BAR ================= */}
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-300/70 bg-ink-950/70 px-3 py-1.5 text-[11px] dark:border-white/[0.08] dark:bg-[#09101a]">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-ink-100 uppercase tracking-wider text-[10px]">
            {tool === "select"
              ? "Select & Edit"
              : tool === "draw-wall"
              ? "Draw Wall"
              : tool === "place-door"
              ? "Place Door"
              : tool === "place-window"
              ? "Place Window"
              : tool === "place-archway"
              ? "Place Archway"
              : "Measure"}
          </span>
          <span className="h-3.5 w-px bg-slate-300 dark:bg-white/[0.12]" />
          <span className="font-mono tabular-nums text-ink-300">
            X {cursorReadout.x} mm · Z {cursorReadout.z} mm
          </span>
          {(measureReadout || cursorReadout.hint || statusBanner) && (
            <>
              <span className="h-3.5 w-px bg-slate-300 dark:bg-white/[0.12]" />
              <span className="font-medium text-sky-700 dark:text-sky-300">
                {measureReadout || cursorReadout.hint || statusBanner}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 text-ink-400">
          <span className="font-mono text-[10.5px] tabular-nums text-ink-200">
            {selectedLabel}
          </span>
          <span className="hidden lg:inline text-[10.5px] text-ink-500">
            {toolHint}
          </span>
        </div>
      </footer>

      {lightboxPng && (
        <div
          data-esc-layer="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Room 3D High-Resolution Render Preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setLightboxPng(null)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#0c1523] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.08] px-4 py-2.5">
              <div className="text-[12.5px] font-bold text-ink-100">
                Room 3D Architectural Render Preview
              </div>
              <div className="flex items-center gap-2">
                <Btn size="sm" variant="default" onClick={() => handleDownloadPng(lightboxPng)}>
                  <Download size={12} /> Download PNG
                </Btn>
                <Btn size="sm" variant="primary" onClick={() => void handlePresentationPack()}>
                  <FileText size={12} /> Presentation Pack
                </Btn>
                <Btn size="sm" variant="ghost" onClick={() => setLightboxPng(null)} aria-label="Close Preview">
                  <X size={14} /> Close (Esc)
                </Btn>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-[#eef2f7] dark:bg-[#070b12] p-4 flex items-center justify-center">
              <img src={lightboxPng} alt="Room 3D Render Preview" className="max-h-[78vh] w-auto rounded border border-slate-300 dark:border-white/[0.1] shadow-lg" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
